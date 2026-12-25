// Resumen de la semana (lunes 9:00, marcorossi-vigia-resumen.timer) y comando /semana.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  DIR_VIGIA,
  REPO,
  SITIO,
  WORKFLOW_EXTERNO,
  type Estado,
  type Semana,
  diaMes,
  esc,
  leerEstado,
  lunesDe,
  num,
  pedir,
  semanaVacia,
  top,
} from './base';
import { revisarCertificados, revisarVps } from './chequeos';

const NOMBRE_RESERVA: Record<string, string> = {
  BOOKING_CREATED: 'nuevas',
  BOOKING_RESCHEDULED: 'reprogramadas',
  BOOKING_CANCELLED: 'canceladas',
  BOOKING_REJECTED: 'rechazadas',
  BOOKING_REQUESTED: 'pendientes de aprobar',
};

function comparar(actual: number, anterior: number | undefined): string {
  if (anterior === undefined) return '';
  if (actual === anterior) return ' (igual que la semana anterior)';
  const dif = actual - anterior;
  return ` (${dif > 0 ? '▲' : '▼'} ${Math.abs(dif)} vs. semana anterior)`;
}

function lista(pares: [string, number][], total?: number): string {
  return pares
    .map(([k, v]) => `  · ${esc(k)}: ${num(v)}${total ? ` (${Math.round((v / total) * 100)} %)` : ''}`)
    .join('\n');
}

// --- Revisiones que solo corren en el resumen ------------------------------------------------

/** Páginas del sitemap: todas tienen que dar 200. */
async function revisarSitemap(): Promise<string[]> {
  const r = await pedir(`${SITIO}/sitemap.xml`);
  if (!r.ok) return ['sitemap.xml no responde'];
  const urls = [...r.texto.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const res = await Promise.all(urls.map(async (u) => ({ u, r: await pedir(u, { timeoutMs: 15_000 }) })));
  return res.filter((x) => !x.r.ok).map((x) => `${x.u.replace(SITIO, '') || '/'} (${x.r.status || x.r.error})`);
}

/** Links a otros sitios (notas de prensa, libros, redes): solo cuenta como caído un 404/410 o un dominio que no existe. */
async function revisarEnlaces(): Promise<string[]> {
  let enlaces: string[] = [];
  try {
    enlaces = JSON.parse(readFileSync(join(DIR_VIGIA, 'enlaces.json'), 'utf8'));
  } catch {
    return [];
  }
  const caidos: string[] = [];
  const cabeceras = { 'User-Agent': 'Mozilla/5.0 (compatible; marcorossi-vigia/1.0; +https://www.marcorossi.com.ar)' };
  for (let i = 0; i < enlaces.length; i += 6) {
    const tanda = enlaces.slice(i, i + 6);
    const res = await Promise.all(
      tanda.map(async (url) => {
        let r = await pedir(url, { method: 'HEAD', headers: cabeceras, timeoutMs: 15_000 });
        if (!r.ok && r.status !== 404 && r.status !== 410) r = await pedir(url, { headers: cabeceras, timeoutMs: 20_000 });
        const caido = r.status === 404 || r.status === 410 || /ENOTFOUND|EAI_AGAIN|ECONNREFUSED|CERT/.test(r.error);
        return caido ? `${url} (${r.status || r.error})` : null;
      }),
    );
    caidos.push(...(res.filter(Boolean) as string[]));
  }
  return caidos;
}

/** El control externo (GitHub Actions) se apaga solo si el repo pasa 60 días sin actividad. */
async function revisarControlExterno(): Promise<string> {
  const r = await pedir(`https://api.github.com/repos/${REPO}/actions/workflows/${WORKFLOW_EXTERNO}`, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'marcorossi-vigia' },
  });
  if (!r.ok) return 'no pude consultarlo';
  const estado = JSON.parse(r.texto).state;
  return estado === 'active' ? 'activo ✅' : `⚠️ ${estado}: reactivarlo en GitHub → Actions → «Vigía externo» → Enable`;
}

// --- Clics de contacto ---------------------------------------------------------------------

/** «contacto whatsapp--laboral-y-art--google» → por medio, por página y por canal (api/evento.ts). */
function contactosPor(s: Semana | undefined, parte: 0 | 1 | 2, medio?: string): Record<string, number> {
  const m: Record<string, number> = {};
  if (!s) return m;
  for (const [k, v] of usoDe(s, 'contacto')) {
    const partes = k.split('--');
    if (medio && partes[0] !== medio) continue;
    const clave = partes[parte] || 'sin dato';
    m[clave] = (m[clave] ?? 0) + v;
  }
  return m;
}

/** WhatsApp y turnero: la mayoría de las consultas no pasan por el formulario. */
function lineasContacto(s: Semana, a: Semana | undefined): string {
  const medios = contactosPor(s, 0);
  const antes = a && usoDe(a, 'contacto').length ? contactosPor(a, 0) : undefined;
  const wa = medios.whatsapp ?? 0;
  const turnero = medios.agendar ?? 0;
  const otros = (medios.telefono ?? 0) + (medios.mail ?? 0);
  const detalle = (medio: string) => {
    const paginas = top(contactosPor(s, 1, medio), 4);
    const canales = top(contactosPor(s, 2, medio), 4);
    return paginas.length ? `
      desde ${enLinea(paginas)} · llegaron por ${enLinea(canales)}` : '';
  };
  return (
    `\n  · Clics a WhatsApp: ${num(wa)}${comparar(wa, antes ? antes.whatsapp ?? 0 : undefined)}${detalle('whatsapp')}` +
    `\n  · Abrieron el turnero: ${num(turnero)}${comparar(turnero, antes ? antes.agendar ?? 0 : undefined)}${detalle('agendar')}` +
    (otros ? `\n  · Teléfono o mail: ${num(otros)}` : '')
  );
}

// --- «Sellá tu prueba» -----------------------------------------------------------------------

const NOMBRE_MODO: Record<string, string> = { foto: 'foto o video', archivo: 'archivo o foto', web: 'página web' };
const nombreModo = (m: string) => NOMBRE_MODO[m] ?? m;

/** Lo que contó /api/evento para un evento: detalle → veces. */
function usoDe(s: Semana, evento: string): [string, number][] {
  return Object.entries(s.uso ?? {})
    .filter(([k]) => k === evento || k.startsWith(`${evento} `))
    .map(([k, v]): [string, number] => [k.slice(evento.length + 1) || 'sin dato', v])
    .sort((x, y) => y[1] - x[1]);
}
const total = (pares: [string, number][]) => pares.reduce((x, [, v]) => x + v, 0);
const enLinea = (pares: [string, number][]) => pares.map(([k, v]) => `${esc(k)} ${num(v)}`).join(', ');

/** Uso de la herramienta: la abrieron → sellaron → preguntaron por su caso. Sin cookies (api/evento.ts). */
function seccionSellar(s: Semana, a: Semana | undefined): string {
  const informes = top(s.informes, 6);
  const nInformes = total(informes);
  const modos = usoDe(s, 'sellar_modo').map(([k, v]): [string, number] => [nombreModo(k), v]);
  // «turno-sellar-chat» / «whatsapp-sellar-chat» → por canal.
  const consultas: Record<string, number> = {};
  for (const [k, v] of usoDe(s, 'consulta_prueba')) consultas[k.split('-')[0]!] = (consultas[k.split('-')[0]!] ?? 0) + v;
  const guias = usoDe(s, 'guia_a_sellar');
  const desdeInicio = usoDe(s, 'a_sellar').map(([k, v]): [string, number] => [k === 'hero' ? 'portada' : 'herramientas del inicio', v]);
  const compu = total(usoDe(s, 'link_compu'));
  const mails = total(usoDe(s, 'mail_informe'));
  const extension = total(usoDe(s, 'extension'));
  const preguntas = usoDe(s, 'pregunta').slice(0, 4);

  if (!nInformes && !modos.length && !Object.keys(consultas).length && !guias.length && !compu && !extension) {
    return '\n<b>Sellá tu prueba:</b> nadie la usó esta semana';
  }
  const anteriores = a ? total(top(a.informes, 6)) : undefined;
  const lineas = [
    `  · Abrieron la herramienta: ${num(total(modos))}${modos.length ? ` (${enLinea(modos)})` : ''}`,
    `  · Informes sellados: ${num(nInformes)}${comparar(nInformes, a?.informes ? anteriores : undefined)}` +
      (informes.length ? `\n      ${enLinea(informes.map(([k, v]) => [nombreModo(k), v]))}` : '') +
      (s.informesExtension ? ` · ${num(s.informesExtension)} desde la extensión` : '') +
      (s.informesBitcoin ? ` · ${num(s.informesBitcoin)} con Bitcoin` : ''),
    `  · «¿Es para un caso?»: ${Object.keys(consultas).length ? enLinea(top(consultas, 4)) : 'nadie tocó'}`,
    `  · Pidieron el informe por mail: ${num(mails)}`,
  ];
  if (guias.length) lineas.push(`  · Llegaron desde una guía: ${num(total(guias))} (${enLinea(guias.slice(0, 4))})`);
  if (desdeInicio.length) lineas.push(`  · Llegaron con un clic desde el inicio: ${enLinea(desdeInicio)}`);
  if (compu || extension) {
    lineas.push(
      `  · Extensión: ${num(extension)} ${extension === 1 ? 'clic' : 'clics'} al link · ` +
        `${num(compu)} ${compu === 1 ? 'se mandó' : 'se mandaron'} el link para la compu (desde el celular)`,
    );
  }
  if (preguntas.length) lineas.push(`  · Preguntas que más abrieron: ${enLinea(preguntas)}`);
  return `\n<b>Sellá tu prueba</b>\n${lineas.join('\n')}`;
}

// --- Opiniones (/opinar) ---------------------------------------------------------------------

const ORIGEN_OPINION: Record<string, string> = { presencial: 'QR de la oficina', consulta: 'WhatsApp después de la consulta', herramienta: 'herramientas', curso: 'cursos', web: 'web' };

/** Quién llegó a /opinar y cuántos fueron a Google. Sin cookies (api/evento.ts, detalle «<paso>-<origen>»). */
function seccionOpiniones(s: Semana): string | null {
  const uso = usoDe(s, 'opinion');
  if (!uso.length) return null;
  const porPaso: Record<string, Record<string, number>> = {};
  for (const [k, v] of uso) {
    const m = k.match(/^(visita|google-despues|google-ideas|google|directo|sin-google|enviada|ideas)-([a-z]+)/);
    if (!m) continue;
    const origen = ORIGEN_OPINION[m[2]!] ?? m[2]!;
    (porPaso[m[1]!] ??= {})[origen] = (porPaso[m[1]!]![origen] ?? 0) + v;
  }
  const linea = (paso: string, texto: string) => {
    const t = top(porPaso[paso] ?? {}, 5);
    return t.length ? `  · ${texto}: ${num(total(t))} (${enLinea(t)})` : '';
  };
  const lineas = [
    linea('visita', 'Abrieron /opinar'),
    linea('google', 'Tocaron «Dejar mi reseña en Google»'),
    linea('ideas', 'Abrieron «¿No sabés qué escribir?»'),
    linea('google-ideas', 'Copiaron el texto armado y fueron a Google'),
    linea('directo', 'Abrieron el link del WhatsApp (va directo a Google)'),
    linea('sin-google', 'Eligieron no usar Google'),
    linea('enviada', 'Dejaron su opinión en el formulario'),
    linea('google-despues', 'Después del formulario fueron a Google'),
  ].filter(Boolean);
  return lineas.length ? `\n<b>Opiniones</b>\n${lineas.join('\n')}\n  <i>Las reseñas que se publicaron las ves en la ficha de Google.</i>` : null;
}

// --- Recepción conversacional (/contanos-tu-caso) ------------------------------------------

function seccionRecepcion(s: Semana): string | null {
  const uso = usoDe(s, 'recepcion');
  if (!uso.length) return null;
  const n = (pref: string) => uso.filter(([k]) => k.startsWith(pref)).reduce((a, [, v]) => a + v, 0);
  const urg = n('completa-urgente');
  return `\n<b>Recepción de la web</b>\n  · Abrieron /contanos-tu-caso: ${num(n('visita'))}\n  · Dejaron nombre y WhatsApp: ${num(n('datos'))}\n  · Empezaron a contar su caso: ${num(n('inicio'))} (audios: ${num(n('audio'))})\n  · Dejaron la consulta completa: ${num(n('completa'))}${urg ? ` (${num(urg)} urgentes)` : ''}\n  · Tocaron «Confirmar por WhatsApp»: ${num(n('confirmar'))}`;
}

// --- Calculadora de despido ------------------------------------------------------------------

const NOMBRE_CAUSA: Record<string, string> = {
  'sin-causa': 'sin causa',
  indirecto: 'indirecto',
  'con-causa': 'con causa',
  renuncia: 'renuncia',
  acuerdo: 'acuerdo',
};

const NOMBRE_ORIGEN: Record<string, string> = {
  hero: 'portada',
  inicio: 'herramientas del inicio',
  area: 'página laboral',
  guia: 'guía del despido',
};
const NOMBRE_AGRAVANTE: Record<string, string> = {
  embarazo: 'embarazo',
  matrimonio: 'casamiento',
  gremial: 'delegado gremial',
  discriminacion: 'discriminación',
};

/**
 * El recorrido: empezaron → pasaron al paso 2 → llegaron al resultado (por cómo terminó) →
 * compararon, bajaron el PDF, escribieron o agendaron desde el resultado. Sin montos.
 */
function seccionDespido(s: Semana): string | null {
  const uso = usoDe(s, 'despido');
  if (!uso.length) return null;
  const de = (prefijo: string) =>
    uso.filter(([k]) => k.startsWith(prefijo)).map(([k, v]): [string, number] => [k.slice(prefijo.length), v]);
  const resultados = de('resultado-').map(([k, v]): [string, number] => [NOMBRE_CAUSA[k] ?? k, v]);
  const fuera = de('fuera-');
  const origenes = de('desde-').map(([k, v]): [string, number] => [NOMBRE_ORIGEN[k] ?? k, v]);
  const agravantes = de('agravante-').map(([k, v]): [string, number] => [NOMBRE_AGRAVANTE[k] ?? k, v]);
  const veces = (k: string) => uso.find(([x]) => x === k)?.[1] ?? 0;
  const lineas = [
    `  · Empezaron: ${num(veces('empezo'))} · pasaron al paso 2: ${num(veces('paso-2'))}`,
    `  · Llegaron al resultado: ${num(total(resultados))}${resultados.length ? ` (${enLinea(resultados)})` : ''}`,
    `  · Compararon una oferta: ${num(veces('comparar'))} · lo que ya les pagaron: ${num(veces('comparar-pagado'))}`,
    `  · Bajaron el informe PDF: ${num(veces('pdf'))}`,
    `  · Desde el resultado escribieron por WhatsApp: ${num(veces('whatsapp'))} · abrieron el turnero: ${num(veces('agendar'))}`,
  ];
  if (veces('compartir')) lineas.push(`  · Compartieron la calculadora: ${num(veces('compartir'))}`);
  if (agravantes.length) lineas.push(`  · Marcaron una situación especial: ${enLinea(agravantes)}`);
  if (origenes.length) lineas.push(`  · Llegaron con un clic desde: ${enLinea(origenes)}`);
  const anteriores = veces('anterior-2024');
  if (fuera.length || anteriores) {
    lineas.push(
      `  · No se pudo calcular: ${[enLinea(fuera), anteriores ? `despido anterior al 9/7/2024 ${num(anteriores)}` : ''].filter(Boolean).join(', ')}`,
    );
  }
  return `\n<b>Calculadora de despido</b>\n${lineas.join('\n')}`;
}

// --- Armado del mensaje ----------------------------------------------------------------------

/**
 * `viernes`: lo que va de la semana, de lunes a viernes (timer de los viernes). Sin comparar con
 * la semana anterior, que tiene siete días y daría «▼» engañosos.
 */
export async function armarResumen(opciones: { semanaActual: boolean; completo: boolean; viernes?: boolean }): Promise<string> {
  const estado: Estado | null = leerEstado();
  const ahora = Date.now();
  const clave = opciones.semanaActual ? lunesDe(ahora) : lunesDe(ahora - 7 * 86_400_000);
  const anteriorClave = lunesDe(Date.parse(`${clave}T12:00:00Z`) - 7 * 86_400_000);
  const s: Semana = estado?.semanas[clave] ?? semanaVacia();
  const a: Semana | undefined = opciones.viernes ? undefined : estado?.semanas[anteriorClave];
  const desdeInstalacion = estado && estado.iniciado > Date.parse(`${clave}T03:00:00Z`);

  const reservas = Object.entries(s.reservas)
    .filter(([k]) => NOMBRE_RESERVA[k])
    .map(([k, v]) => `${num(v)} ${NOMBRE_RESERVA[k]}`);
  const nuevasAnt = a?.reservas.BOOKING_CREATED;

  const titulo = opciones.viernes
    ? `📊 <b>De lunes a viernes</b> · ${diaMes(clave)} al ${diaMes(clave, 4)}`
    : opciones.semanaActual
    ? `📊 <b>Esta semana</b> (desde el lunes ${diaMes(clave)})`
    : `📊 <b>Resumen de la semana</b> · ${diaMes(clave)} al ${diaMes(clave, 6)}`;
  const partes: string[] = [titulo];
  if (desdeInstalacion) partes.push('<i>El vigía empezó a contar a mitad de semana: los números son parciales.</i>');

  partes.push(
    `\n<b>Consultas</b>\n` +
      `  · Formulario: ${num(s.contactos)}${comparar(s.contactos, a?.contactos)}\n` +
      `  · Reservas Cal.com: ${reservas.length ? reservas.join(', ') : 'ninguna'}${comparar(s.reservas.BOOKING_CREATED ?? 0, nuevasAnt)}` +
      lineasContacto(s, a) +
      (top(s.consultasPorFuente, 6).length
        ? `\nPor dónde llegaron los que consultaron o reservaron:\n${lista(top(s.consultasPorFuente, 6))}` +
          (top(s.consultasPorEntrada, 4).length ? `\nPágina por la que entraron:\n${lista(top(s.consultasPorEntrada, 4))}` : '')
        : ''),
  );

  partes.push(seccionSellar(s, a));
  const despido = seccionDespido(s);
  if (despido) partes.push(despido);
  const opiniones = seccionOpiniones(s);
  if (opiniones) partes.push(opiniones);
  const recepcionWeb = seccionRecepcion(s);
  if (recepcionWeb) partes.push(recepcionWeb);

  partes.push(
    `\n<b>Visitas que entraron al sitio:</b> ${num(s.visitas)}${comparar(s.visitas, a?.visitas)}` +
      (s.visitas ? `\nDe dónde llegan:\n${lista(top(s.fuentes, 5), s.visitas)}\nPáginas de entrada:\n${lista(top(s.paginas, 5))}` : ''),
  );

  const lectores = top(s.buscadores, 6);
  if (lectores.length) partes.push(`\n<b>Buscadores e IA que leyeron el sitio</b>\n${lista(lectores)}`);

  const noEncontradas = top(s.noEncontradas, 5);
  if (noEncontradas.length) partes.push(`\n<b>Buscaron y no existe (404)</b>\n${lista(noEncontradas)}`);

  const errores = top(s.errores, 8);
  partes.push(errores.length ? `\n<b>Fallas</b> ⚠️\n${lista(errores)}` : '\n<b>Fallas:</b> ninguna ✅');

  partes.push(
    `\n<b>Seguridad</b>\n` +
      `  · Intentos de adivinar la contraseña SSH: ${num(s.sshFallidos)}\n` +
      `  · Ingresos a la VPS (con clave): ${num(s.sshIngresos)}\n` +
      `  · Escaneos de bots buscando fallas (404 tipo /wp-admin): ${num(s.escaneos)}\n` +
      `  · Bloqueos de la política de seguridad: ${num(Object.values(s.csp).reduce((x, y) => x + y, 0))}` +
      (s.cspExtensiones ? ` (+${num(s.cspExtensiones)} de extensiones o del navegador de Instagram/Facebook, sin importancia)` : '') +
      (Object.keys(s.csp).length ? `\n${lista(top(s.csp, 3))}` : ''),
  );

  if (opciones.completo) {
    const [sitemap, enlaces, externo, cert] = await Promise.all([revisarSitemap(), revisarEnlaces(), revisarControlExterno(), revisarCertificados()]);
    const vps = revisarVps();
    partes.push(
      `\n<b>Chequeo general</b>\n` +
        `  · Páginas del sitio: ${sitemap.length ? `⚠️ ${sitemap.map(esc).join(', ')}` : 'todas responden ✅'}\n` +
        `  · Links a otros sitios: ${enlaces.length ? `⚠️ caídos:\n${enlaces.map((e) => `      ${esc(e)}`).join('\n')}` : 'ninguno caído ✅'}\n` +
        `  · Certificado HTTPS: ${esc(cert.detalle)}\n` +
        `  · VPS: ${esc(vps.detalle)}\n` +
        `  · Control externo (GitHub): ${esc(externo)}`,
    );
  }
  return partes.join('\n');
}
