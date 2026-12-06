// Lectura incremental de los registros: el journal de systemd (API del sitio,
// SSH, recordatorios) y el log de accesos de Caddy. Cada corrida sigue desde
// donde quedó la anterior (cursor del journal, posición en el archivo).

import { closeSync, openSync, readFileSync, readSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { gunzipSync } from 'node:zlib';
import { readdirSync } from 'node:fs';
import { DIR_ESTADO, LOG_ACCESOS, sumar, type Estado, type Semana, semanaDe } from './base';

// ---------------------------------------------------------------------------
// Journal
// ---------------------------------------------------------------------------

const UNIDADES_JOURNAL = ['marcorossi-web.service', 'ssh.service', 'marcorossi-recordatorios.service'];

interface Entrada {
  unidad: string;
  mensaje: string;
  ms: number;
}

/** Entradas nuevas desde el cursor guardado. Sin cursor, solo fija la posición actual. */
export function leerJournal(estado: Estado): Entrada[] {
  const args = ['--no-pager', '-o', 'json', ...UNIDADES_JOURNAL.flatMap((u) => ['-u', u])];
  if (estado.cursor) args.push(`--after-cursor=${estado.cursor}`);
  else args.push('-n', '1');
  const r = spawnSync('journalctl', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`journalctl: ${r.stderr?.slice(0, 200)}`);
  const entradas: Entrada[] = [];
  for (const linea of r.stdout.split('\n')) {
    if (!linea) continue;
    let e: any;
    try {
      e = JSON.parse(linea);
    } catch {
      continue;
    }
    estado.cursor = e.__CURSOR;
    // MESSAGE puede venir como array de bytes si tiene caracteres raros.
    const mensaje = Array.isArray(e.MESSAGE) ? Buffer.from(e.MESSAGE).toString('utf8') : String(e.MESSAGE ?? '');
    entradas.push({ unidad: e._SYSTEMD_UNIT || e.UNIT || '', mensaje, ms: Math.floor(Number(e.__REALTIME_TIMESTAMP) / 1000) });
  }
  // Sin cursor previo: la única entrada leída solo sirve para arrancar desde acá.
  return estado.cursor && args.includes('-n') ? [] : entradas;
}

// Errores de la API del sitio que merecen aviso, por categoría.
// Los horarios de Cal.com no van acá: los cubre la revisión de la agenda.
const CATEGORIAS: [RegExp, string][] = [
  [/\[contact\] (Resend|Auto-reply)/, 'mails del formulario'],
  [/\[(contact|cal-webhook)\] MR System/, 'carga de consultas en MR System'],
  [/\[(contact|cal-webhook)\] Telegram|\[cron-tg-reminders\] TG /, 'avisos por Telegram'],
  [/\[cal-webhook\] .*(send failed|exception)/i, 'mails de reservas'],
  // El resumen de cada corrida ("[cron-tg-reminders] {...}") no es una falla.
  [/\[cron-tg-reminders\] (?!\{)/, 'recordatorios de turnos'],
  [/Missing|not set|no configurad/i, 'claves faltantes en la VPS'],
  [/\[server\]|\[cal-webhook\] Failed to read body/, 'errores internos de la API'],
];

// El aviso de arranque del servidor (cada publicación) no es una falla.
const IGNORAR = /Invalid signature|Honeypot|\[cal-slots\]|^\[server\] api del sitio en /;
const INYECTADO_POR_APP = /^https:\/\/connect\.facebook\.net\/[^/]+\/pcm\.js/;

export interface Novedades {
  errores: { categoria: string; linea: string }[];
  ingresosSsh: { usuario: string; ip: string; metodo: string; huella: string; ms: number }[];
  csp: { directiva: string; bloqueado: string }[];
  recordatoriosFallidos: number;
}

export function procesarJournal(estado: Estado, entradas: Entrada[]): Novedades {
  const nov: Novedades = { errores: [], ingresosSsh: [], csp: [], recordatoriosFallidos: 0 };
  for (const { unidad, mensaje, ms } of entradas) {
    const semana = semanaDe(estado, ms);

    if (unidad.startsWith('ssh')) {
      // «… port 50405 ssh2: ED25519 SHA256:…»: el protocolo va sin los dos puntos (con \S+ se los comía y la huella
      // quedaba vacía, así que toda clave parecía desconocida).
      const ok = mensaje.match(/^Accepted (\S+) for (\S+) from (\S+) port \d+ [^\s:]+(?:: \S+ (\S+))?/);
      if (ok) {
        semana.sshIngresos++;
        nov.ingresosSsh.push({ metodo: ok[1], usuario: ok[2], ip: ok[3], huella: ok[4] ?? '', ms });
      } else if (/^Failed password/.test(mensaje)) {
        semana.sshFallidos++;
      }
      continue;
    }

    if (unidad.startsWith('marcorossi-recordatorios')) {
      if (/Failed with result/.test(mensaje)) {
        nov.recordatoriosFallidos++;
        sumar(semana.errores, 'recordatorios de turnos');
      }
      continue;
    }

    // API del sitio
    if (mensaje.startsWith('[evento] contacto')) {
      semana.contactos++;
      contarCanal(semana, mensaje);
      continue;
    }
    const reserva = mensaje.match(/^\[evento\] reserva (\S+)/);
    if (reserva) {
      sumar(semana.reservas, reserva[1]);
      if (reserva[1] === 'BOOKING_CREATED') contarCanal(semana, mensaje);
      continue;
    }
    const informe = leerInforme(mensaje);
    if (informe) {
      sumar((semana.informes ??= {}), informe.tipo, 1, 20);
      if (informe.desde === 'extension') semana.informesExtension = (semana.informesExtension ?? 0) + 1;
      if (/\bBitcoin\b/.test(informe.sellos)) semana.informesBitcoin = (semana.informesBitcoin ?? 0) + 1;
      continue;
    }
    const uso = mensaje.match(/^\[evento\] uso (\S+)(?: (\S+))?$/);
    if (uso) {
      sumar((semana.uso ??= {}), uso[2] ? `${uso[1]} ${uso[2]}` : uso[1]!, 1, 200);
      continue;
    }
    const csp = mensaje.match(/^\[csp\] (\S+) (\S+) en/);
    if (csp) {
      // Extensiones del visitante y scripts que inyecta el navegador interno de Instagram/Facebook
      // (connect.facebook.net/…/pcm.js, Private Click Measurement de Meta al abrir un link desde la app).
      if (/^(chrome|moz|safari|safari-web|ms-browser)-extension|^about|^(blob|data)$/.test(csp[2]) || INYECTADO_POR_APP.test(csp[2])) semana.cspExtensiones++;
      else {
        const origen = csp[2].replace(/^(https?:\/\/[^/]+).*$/, '$1');
        sumar(semana.csp, `${csp[1]} → ${origen}`);
        nov.csp.push({ directiva: csp[1], bloqueado: origen });
      }
      continue;
    }
    const peticion = mensaje.match(/^(GET|POST|PUT|DELETE|OPTIONS|HEAD) \S+ (\d{3}) \d+ms$/);
    if (peticion) {
      if (peticion[2].startsWith('5')) {
        semana.errores5xx++;
        sumar(semana.errores, 'errores internos de la API');
        nov.errores.push({ categoria: 'errores internos de la API', linea: mensaje });
      }
      continue;
    }
    if (IGNORAR.test(mensaje)) continue;
    const categoria = CATEGORIAS.find(([re]) => re.test(mensaje))?.[1];
    if (categoria) {
      sumar(semana.errores, categoria);
      nov.errores.push({ categoria, linea: mensaje });
    }
  }
  return nov;
}

/**
 * Un informe de «Sellá tu prueba»: «[informe] chat Sectigo+DigiCert+Bitcoin registrado desde=web 1234ms» o, del
 * modo «Página web» del sitio, «[captura] ejemplo.com 12345 bytes Sectigo+DigiCert registrado desde=web 5000ms».
 * Las líneas anteriores al 05/12/2026 no traen «desde=».
 */
export function leerInforme(mensaje: string): { tipo: string; sellos: string; desde?: string } | null {
  const m = mensaje.match(/^\[informe\] (archivo|texto|chat|web) (\S+)(?:.*?\bdesde=(\w+))?/);
  if (m) return { tipo: m[1]!, sellos: m[2]!, desde: m[3] };
  const c = mensaje.match(/^\[captura\] \S+ \d+ bytes (\S+)(?:.*?\bdesde=(\w+))?/);
  return c ? { tipo: 'web', sellos: c[1]!, desde: c[2] } : null;
}

/** "[evento] contacto fuente=Google entrada=/areas/penal" → suma por canal y por página de entrada. */
function contarCanal(semana: Semana, mensaje: string): void {
  const fuente = mensaje.match(/\bfuente=(\S+)/)?.[1]?.replace(/_/g, ' ') ?? 'sin dato';
  const entrada = mensaje.match(/\bentrada=(\S+)/)?.[1];
  sumar((semana.consultasPorFuente ??= {}), fuente, 1, 60);
  if (entrada) sumar((semana.consultasPorEntrada ??= {}), entrada, 1, 60);
}

// ---------------------------------------------------------------------------
// Claves SSH: huella → etiqueta (claves.txt lo escribe un servicio de root
// cada vez que cambia /root/.ssh/authorized_keys)
// ---------------------------------------------------------------------------

export function nombresDeClaves(): Record<string, string> {
  const nombres: Record<string, string> = {};
  try {
    for (const linea of readFileSync(`${DIR_ESTADO}/claves.txt`, 'utf8').split('\n')) {
      // 256 SHA256:abc… comentario (ED25519)
      const m = linea.match(/^\d+ (SHA256:\S+) (.*) \(\S+\)$/);
      if (m) nombres[m[1]] = m[2] || 'sin etiqueta';
    }
  } catch {
    /* todavía no existe */
  }
  return nombres;
}

export const redDe = (ip: string) => (ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip.split('.').slice(0, 2).join('.'));

/** Primera corrida: marca como conocidos los ingresos con clave del último mes (auth.log). */
export function sembrarIngresosConocidos(estado: Estado): void {
  let archivosLog: string[] = [];
  try {
    archivosLog = readdirSync('/var/log').filter((f) => /^auth\.log(\.\d+)?(\.gz)?$/.test(f));
  } catch {
    return;
  }
  for (const archivo of archivosLog) {
    let texto = '';
    try {
      const datos = readFileSync(`/var/log/${archivo}`);
      texto = (archivo.endsWith('.gz') ? gunzipSync(datos) : datos).toString('utf8');
    } catch {
      continue;
    }
    for (const m of texto.matchAll(/Accepted publickey for \S+ from (\S+) port \d+ \S+: \S+ (SHA256:\S+)/g)) {
      estado.sshVistos[`${m[2]}|${redDe(m[1])}`] = Date.now();
    }
  }
}

// ---------------------------------------------------------------------------
// Log de accesos de Caddy (JSON, sin IPs: ver deploy/marcorossi.caddy)
// ---------------------------------------------------------------------------

const BOT = /bot|crawl|spider|slurp|preview|curl|wget|python|httpx|go-http|axios|node-fetch|headless|lighthouse|uptime|monitor|scan|facebookexternalhit|whatsapp|telegram|vigia|java\/|okhttp|libwww|^node$/i;
const BUSCADORES: [RegExp, string][] = [
  [/Googlebot/i, 'Google'],
  [/bingbot/i, 'Bing'],
  [/GPTBot|OAI-SearchBot|ChatGPT-User/i, 'ChatGPT'],
  [/ClaudeBot|Claude-User|Claude-SearchBot/i, 'Claude'],
  [/PerplexityBot|Perplexity-User/i, 'Perplexity'],
  [/Google-Extended|Gemini/i, 'Gemini'],
];
const ESCANEO = /\.(php\d?|asp|aspx|jsp|cgi|env|git|sql|bak|ini|yml|yaml|xml\.gz)(\/|$|\?)|wp-|wordpress|phpmyadmin|xmlrpc|\/\.well-known\/(?!security\.txt)|\/(admin|vendor|cgi-bin|boaform|actuator|console|server-status)/i;
const ARCHIVO = /\.[a-z0-9]{2,5}$/i;

function fuente(referer: string): string | null {
  let host = '';
  try {
    host = new URL(referer).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
  if (!host || host.endsWith('marcorossi.com.ar') || host.endsWith('sslip.io')) return null;
  const nombres: [RegExp, string][] = [
    [/(^|\.)google\./, 'Google'],
    [/instagram\.com$/, 'Instagram'],
    [/facebook\.com$|fb\.me$/, 'Facebook'],
    [/linkedin\.com$|lnkd\.in$/, 'LinkedIn'],
    [/^t\.co$|x\.com$|twitter\.com$/, 'X'],
    [/whatsapp|wa\.me$/, 'WhatsApp'],
    [/bing\.com$/, 'Bing'],
    [/chatgpt\.com$|openai\.com$/, 'ChatGPT'],
    [/perplexity\.ai$/, 'Perplexity'],
    [/duckduckgo\.com$/, 'DuckDuckGo'],
    [/youtube\.com$/, 'YouTube'],
    [/cal\.com$/, 'Cal.com'],
  ];
  return nombres.find(([re]) => re.test(host))?.[1] ?? host;
}

export interface NovedadesAccesos {
  errores5xx: number;
}

export function leerAccesos(estado: Estado): NovedadesAccesos {
  const nov: NovedadesAccesos = { errores5xx: 0 };
  let st;
  try {
    st = statSync(LOG_ACCESOS);
  } catch {
    return nov; // todavía no hay log
  }
  const previo = estado.accesos;
  // Archivo nuevo (rotó) o primera vez: arrancar del principio solo si rotó.
  let posicion = previo && previo.inodo === st.ino && previo.posicion <= st.size ? previo.posicion : previo ? 0 : st.size;
  const fd = openSync(LOG_ACCESOS, 'r');
  try {
    const maximo = 32 * 1024 * 1024;
    const largo = Math.min(st.size - posicion, maximo);
    if (largo <= 0) {
      estado.accesos = { inodo: st.ino, posicion };
      return nov;
    }
    const buf = Buffer.alloc(largo);
    readSync(fd, buf, 0, largo, posicion);
    const texto = buf.toString('utf8');
    const ultimoSalto = texto.lastIndexOf('\n');
    if (ultimoSalto < 0) return nov;
    posicion += Buffer.byteLength(texto.slice(0, ultimoSalto + 1));
    for (const linea of texto.slice(0, ultimoSalto).split('\n')) contarAcceso(estado, linea, nov);
    estado.accesos = { inodo: st.ino, posicion };
  } finally {
    closeSync(fd);
  }
  return nov;
}

function contarAcceso(estado: Estado, linea: string, nov: NovedadesAccesos): void {
  let e: any;
  try {
    e = JSON.parse(linea);
  } catch {
    return;
  }
  const req = e.request ?? {};
  if (!String(req.host ?? '').endsWith('marcorossi.com.ar')) return; // el host de prueba no cuenta
  const ms = Math.round(Number(e.ts) * 1000) || Date.now();
  const semana: Semana = semanaDe(estado, ms);
  const ua = String(req.headers?.['User-Agent']?.[0] ?? '');
  const ruta = String(req.uri ?? '/').split('?')[0];
  const status = Number(e.status) || 0;

  if (status >= 500) {
    semana.errores5xx++;
    nov.errores5xx++;
  }
  if (req.method !== 'GET' || ruta.startsWith('/api/') || ruta.startsWith('/assets/')) return;

  const buscador = BUSCADORES.find(([re]) => re.test(ua))?.[1];
  if (buscador) {
    sumar(semana.buscadores, buscador);
    return;
  }
  if (status === 404) {
    if (ESCANEO.test(ruta)) semana.escaneos++;
    else if (!BOT.test(ua)) sumar(semana.noEncontradas, ruta.slice(0, 80), 1, 100);
    return;
  }
  if (status !== 200 || ARCHIVO.test(ruta.replace(/\/index\.html$/, '')) || BOT.test(ua) || !ua) return;
  // Una página abierta por una persona: navegación de documento.
  const destino = req.headers?.['Sec-Fetch-Dest']?.[0];
  if (destino && destino !== 'document') return;

  semana.visitas++;
  sumar(semana.paginas, ruta.replace(/\/index\.html$/, '/').replace(/(.)\/$/, '$1'), 1, 100);
  const desde = fuente(String(req.headers?.Referer?.[0] ?? ''));
  sumar(semana.fuentes, desde ?? 'directo o sin dato', 1, 60);
  if (Number(e.duration) > 3) semana.lentas++;
}
