// Captura de páginas web para «Sellá tu prueba» (/herramientas, modo «Página web»).
//
// Servicio aparte del sitio (deploy/marcorossi-captura.service): abre la página
// con un Chromium sin interfaz, como cualquier visitante y sin iniciar sesión, y
// arma un paquete .zip con:
//   captura.png   la página completa (hasta ALTO_MAX píxeles de alto)
//   vista.jpg     el principio de la página, para el PDF
//   pagina.html   el código de la página ya cargada
//   pagina.mhtml  la página con sus imágenes y estilos en un solo archivo (se abre en Chrome)
//   red.har       todas las conexiones que hizo la página (sin contenidos)
//   datos.json    qué se pidió, qué respondió el servidor y la huella de cada archivo
//   LEEME.txt     qué es cada cosa y cómo verificarlo
// El sitio (api/captura.ts) calcula la huella del .zip, la sella y la registra.
//
// Seguridad: el servicio solo sale a internet pública. systemd le prohíbe hablar
// con la propia VPS y con redes internas (IPAddressDeny, también contra trucos de
// DNS), y además cada pedido del navegador se revisa acá (BlockList) y solo puede
// ir a los puertos 80 y 443. Escucha en un socket Unix que abre systemd y que solo
// puede usar el sitio. Una captura por vez, con tiempo máximo.
//
// Prueba a mano en la VPS:
//   PLAYWRIGHT_BROWSERS_PATH=/opt/marcorossi-captura/browsers \
//     node /opt/marcorossi-captura/app/captura.mjs --probar https://ejemplo.com /tmp/prueba.zip

import { createServer, type IncomingMessage } from 'node:http';
import { createHash } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { strToU8, zipSync, type Zippable } from 'fflate';
import { chromium } from 'playwright-core';

const ANCHO = 1366;
const ALTO_VENTANA = 900;
const ALTO_MAX = 16_000; // más alto que esto, la captura se corta (y se avisa)
const MAX_MHTML = 15 * 1024 * 1024;
const MAX_ZIP = 25 * 1024 * 1024;
const TIEMPO_TOTAL_MS = 75_000;
const IP_SALIDA = process.env.CAPTURA_IP_SALIDA || '2.25.185.242';
const ZONA = 'America/Argentina/Tucuman';

// --- Qué direcciones se pueden visitar ----------------------------------------------------

const bloqueadas = new BlockList();
for (const [red, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15],
  ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) bloqueadas.addSubnet(red, bits, 'ipv4');
for (const [red, bits] of [
  ['::', 128], ['::1', 128], ['64:ff9b::', 96], ['100::', 64], ['2001:db8::', 32],
  ['fc00::', 7], ['fe80::', 10], ['ff00::', 8],
] as const) bloqueadas.addSubnet(red, bits, 'ipv6');
// La propia VPS (también por su IP pública): ni el sitio, ni SSH, ni nada de lo que corre acá.
for (const propia of (process.env.CAPTURA_IPS_PROPIAS || `${IP_SALIDA}/32,2a02:4780:75:d4b2::/64`).split(',')) {
  const [red, bits] = propia.trim().split('/');
  if (red && isIP(red)) bloqueadas.addSubnet(red, Number(bits), isIP(red) === 4 ? 'ipv4' : 'ipv6');
}

function ipPublica(ip: string): boolean {
  const tipo = isIP(ip);
  if (!tipo) return false;
  const mapeada = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (mapeada) return ipPublica(mapeada[1]!);
  return !bloqueadas.check(ip, tipo === 4 ? 'ipv4' : 'ipv6');
}

type Cache = Map<string, Promise<boolean>>;

/** true si el navegador puede pedir esta dirección. */
async function permitida(url: URL, cache: Cache): Promise<boolean> {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
  if (url.username || url.password) return false;
  if (url.port && url.port !== '80' && url.port !== '443') return false;
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!host || host === 'localhost' || /\.(localhost|local|internal|lan|home|arpa)$/.test(host)) return false;
  if (isIP(host)) return ipPublica(host);
  let r = cache.get(host);
  if (!r) {
    r = lookup(host, { all: true, verbatim: true })
      .then((ips) => ips.length > 0 && ips.every((a) => ipPublica(a.address)))
      .catch(() => false);
    cache.set(host, r);
  }
  return r;
}

// --- La captura ----------------------------------------------------------------------------

export class ErrorCaptura extends Error {}

const sha256 = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');

function mensajeDeError(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  if (/ERR_NAME_NOT_RESOLVED|ENOTFOUND/.test(m)) return 'Esa dirección no existe o no responde (el dominio no se encuentra).';
  if (/ERR_CERT|SSL|certificate/i.test(m)) return 'La página tiene un certificado de seguridad inválido, así que no se puede capturar como prueba.';
  if (/Timeout|timed out|ERR_TIMED_OUT/i.test(m)) return 'La página tardó demasiado en cargar. Probá de nuevo en un rato.';
  if (/ERR_BLOCKED_BY_CLIENT/.test(m)) return 'Esa dirección no se puede capturar.';
  if (/ERR_CONNECTION_REFUSED|ERR_CONNECTION_RESET|ERR_EMPTY_RESPONSE/.test(m)) return 'El servidor de esa página no respondió.';
  if (/ERR_ABORTED|download/i.test(m)) return 'Ese link no abre una página sino que descarga un archivo. Bajalo y sellalo como «Archivo».';
  return 'No se pudo abrir la página.';
}

export interface Resultado {
  datos: Record<string, unknown>;
  zip: Uint8Array;
}

const LEEME = (d: { pedido: string; final: string; inicio: string; fin: string }) => `CAPTURA DE PÁGINA WEB — «Sellá tu prueba» · Estudio Marco Rossi (www.marcorossi.com.ar)

Dirección pedida: ${d.pedido}
Dirección final:  ${d.final}
Captura hecha entre ${d.inicio} y ${d.fin} (hora UTC), por el servidor del estudio,
con un navegador Chromium automático, sin iniciar sesión en ningún sitio.

Qué hay en este paquete
  captura.png   La página completa, como se veía en una ventana de ${ANCHO} píxeles de ancho.
  vista.jpg     El principio de la página (la misma imagen, más liviana).
  pagina.html   El código de la página ya cargada.
  pagina.mhtml  La página con sus imágenes y estilos en un solo archivo. Se abre con Chrome o Edge.
  red.har       Todas las conexiones que hizo la página, con sus encabezados (sin el contenido).
                Se puede abrir en las herramientas de desarrollo de Chrome (pestaña Red, «Importar HAR»).
  datos.json    Qué se pidió, qué respondió el servidor (estado, dirección IP, certificado),
                con qué navegador, y la huella SHA-256 de cada archivo de esta lista.

Cómo verificarlo
  La huella SHA-256 de este .zip figura en el informe PDF y está sellada por Sectigo y DigiCert
  (estándar RFC 3161). Si el .zip da la misma huella, es idéntico bit a bit:
    Windows:      certutil -hashfile "nombre.zip" SHA256
    Mac o Linux:  shasum -a 256 "nombre.zip"
  O cargándolo en www.marcorossi.com.ar/verificar con el número del informe.
  Cada archivo de adentro se puede comparar con las huellas de datos.json.

Alcance
  Muestra lo que el servidor del estudio recibió al abrir esa dirección en ese momento. El contenido
  puede variar según quién lo mire, desde dónde o si inicia sesión. No acredita quién publicó el
  contenido ni que sea verdadero. No reemplaza un acta notarial de constatación ni una pericia informática.
`;

export async function capturar(pedido: string): Promise<Resultado> {
  let url: URL;
  try {
    url = new URL(pedido);
  } catch {
    throw new ErrorCaptura('Esa dirección no es válida.');
  }
  const cache: Cache = new Map();
  if (!(await permitida(url, cache))) throw new ErrorCaptura('Esa dirección no se puede capturar.');

  const dir = await mkdtemp(join(tmpdir(), 'captura-'));
  const navegador = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--mute-audio', '--no-first-run',
      '--disable-background-networking', '--disable-component-update', '--disable-sync', '--disable-default-apps'],
  });
  const reloj = setTimeout(() => void navegador.close().catch(() => {}), TIEMPO_TOTAL_MS);
  const bloqueados: string[] = [];
  try {
    const version = navegador.version();
    const userAgent = `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${version.split('.')[0]}.0.0.0 Safari/537.36`;
    const contexto = await navegador.newContext({
      viewport: { width: ANCHO, height: ALTO_VENTANA },
      deviceScaleFactor: 1,
      locale: 'es-AR',
      timezoneId: ZONA,
      userAgent,
      acceptDownloads: false,
      serviceWorkers: 'block',
      recordHar: { path: join(dir, 'red.har'), content: 'omit', mode: 'full' },
    });
    await contexto.route('**/*', async (ruta) => {
      const u = ruta.request().url();
      if (u.startsWith('data:') || u.startsWith('blob:')) return ruta.continue();
      let ok = false;
      try {
        ok = await permitida(new URL(u), cache);
      } catch {
        ok = false;
      }
      if (ok) return ruta.continue();
      if (bloqueados.length < 50) bloqueados.push(u.slice(0, 300));
      return ruta.abort('blockedbyclient');
    });

    const page = await contexto.newPage();
    const inicio = new Date();
    let respuesta;
    try {
      respuesta = await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    } catch (e) {
      throw new ErrorCaptura(mensajeDeError(e));
    }
    if (!respuesta) throw new ErrorCaptura('No se pudo abrir la página.');
    await page.waitForLoadState('load', { timeout: 15_000 }).catch(() => {});
    await page.waitForLoadState('networkidle', { timeout: 6_000 }).catch(() => {});

    // Bajar de a poco hasta el final, para que carguen las imágenes que esperan al scroll, y volver arriba.
    await page
      .evaluate(async () => {
        const paso = Math.max(300, window.innerHeight * 0.8);
        for (let y = paso, i = 0; i < 40 && y < document.documentElement.scrollHeight; y += paso, i++) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 180));
        }
        window.scrollTo(0, 0);
      })
      .catch(() => {});
    await page.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => {});
    await page.waitForTimeout(600);

    const alto = await page
      .evaluate(() => Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight ?? 0))
      .catch(() => ALTO_VENTANA);
    const recortada = alto > ALTO_MAX;
    const altoCaptura = Math.min(Math.max(alto, ALTO_VENTANA), ALTO_MAX);
    const png = await page.screenshot({
      type: 'png',
      fullPage: true,
      clip: { x: 0, y: 0, width: ANCHO, height: altoCaptura },
      timeout: 30_000,
      animations: 'disabled',
    });
    const jpg = await page.screenshot({
      type: 'jpeg',
      quality: 72,
      fullPage: true,
      clip: { x: 0, y: 0, width: ANCHO, height: Math.min(altoCaptura, 1700) },
      timeout: 20_000,
      animations: 'disabled',
    });
    const titulo = (await page.title().catch(() => '')).slice(0, 500);
    const html = await page.content();
    let mhtml: string | null = null;
    try {
      const cdp = await contexto.newCDPSession(page);
      const { data } = (await cdp.send('Page.captureSnapshot', { format: 'mhtml' })) as { data: string };
      mhtml = data.length <= MAX_MHTML ? data : null;
    } catch {
      mhtml = null;
    }
    const final = page.url();
    const fin = new Date();

    const redirecciones: string[] = [];
    for (let r = respuesta.request().redirectedFrom(); r; r = r.redirectedFrom()) redirecciones.unshift(r.url());
    const servidor = await respuesta.serverAddr().catch(() => null);
    const tls = await respuesta.securityDetails().catch(() => null);
    const encabezados = await respuesta.allHeaders().catch(() => ({}));

    await contexto.close(); // escribe red.har
    let har: Uint8Array | null = null;
    let solicitudes = 0;
    try {
      const texto = await readFile(join(dir, 'red.har'), 'utf8');
      solicitudes = (JSON.parse(texto)?.log?.entries ?? []).length;
      har = strToU8(texto);
    } catch {
      har = null;
    }

    const archivos: Zippable = {
      'captura.png': [new Uint8Array(png), { level: 0 }],
      'vista.jpg': [new Uint8Array(jpg), { level: 0 }],
      'pagina.html': strToU8(html),
    };
    if (mhtml) archivos['pagina.mhtml'] = strToU8(mhtml);
    if (har) archivos['red.har'] = har;
    const huellas = Object.entries(archivos).map(([nombre, v]) => {
      const bytes = (Array.isArray(v) ? v[0] : v) as Uint8Array;
      return { nombre, bytes: bytes.length, sha256: sha256(bytes) };
    });

    const datos = {
      version: 1,
      herramienta: 'Sellá tu prueba · captura de página web · Estudio Marco Rossi (www.marcorossi.com.ar)',
      pedido: url.href,
      final,
      titulo,
      inicio: inicio.toISOString(),
      fin: fin.toISOString(),
      respuesta: {
        estado: respuesta.status(),
        texto: respuesta.statusText(),
        ip: servidor?.ipAddress ?? null,
        puerto: servidor?.port ?? null,
        encabezados,
      },
      tls: tls
        ? {
            protocolo: tls.protocol ?? null,
            sujeto: tls.subjectName ?? null,
            emisor: tls.issuer ?? null,
            desde: tls.validFrom ? new Date(tls.validFrom * 1000).toISOString() : null,
            hasta: tls.validTo ? new Date(tls.validTo * 1000).toISOString() : null,
          }
        : null,
      redirecciones,
      navegador: {
        nombre: 'Chromium sin interfaz (Playwright)',
        version,
        userAgent,
        ventana: `${ANCHO}×${ALTO_VENTANA}`,
        idioma: 'es-AR',
        zonaHoraria: ZONA,
        sesion: 'sin iniciar sesión, sin cookies previas',
      },
      salida: { ip: IP_SALIDA, descripcion: 'Servidor del Estudio Marco Rossi (VPS)' },
      pagina: { alto, altoCapturado: altoCaptura, recortada },
      solicitudes,
      bloqueadas: bloqueados,
      archivos: huellas,
    };

    const zip = zipSync(
      {
        ...archivos,
        'datos.json': strToU8(JSON.stringify(datos, null, 2)),
        'LEEME.txt': strToU8(LEEME({ pedido: url.href, final, inicio: datos.inicio, fin: datos.fin })),
      },
      { level: 6, mtime: fin },
    );
    if (zip.length > MAX_ZIP) throw new ErrorCaptura('La página es demasiado pesada para capturarla entera.');
    return { datos, zip };
  } catch (e) {
    if (e instanceof ErrorCaptura) throw e;
    throw new ErrorCaptura(mensajeDeError(e));
  } finally {
    clearTimeout(reloj);
    await navegador.close().catch(() => {});
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

// --- Servicio: un socket Unix (de systemd) y una captura por vez -----------------------------

let ocupado: Promise<unknown> = Promise.resolve();
let enEspera = 0;

function leerCuerpo(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let texto = '';
    req.setEncoding('utf8');
    req.on('data', (c: string) => {
      texto += c;
      if (texto.length > 8192) {
        reject(new Error('grande'));
        req.destroy();
      }
    });
    req.on('end', () => resolve(texto));
    req.on('error', reject);
  });
}

function servir() {
  const servidor = createServer(async (req, res) => {
    const responder = (codigo: number, obj: unknown) => {
      res.statusCode = codigo;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify(obj));
    };
    if (req.method === 'GET' && req.url === '/salud') return responder(200, { ok: true, enEspera });
    if (req.method !== 'POST' || req.url !== '/capturar') return responder(404, { ok: false, error: 'Not Found' });

    let pedido = '';
    try {
      pedido = String(JSON.parse(await leerCuerpo(req))?.url ?? '');
    } catch {
      return responder(400, { ok: false, error: 'Pedido inválido' });
    }
    if (enEspera >= 3) return responder(503, { ok: false, error: 'Hay varias capturas en curso. Probá en un minuto.' });

    enEspera++;
    const turno = ocupado.then(async () => {
      const t0 = Date.now();
      try {
        const r = await capturar(pedido);
        console.log(`[captura] ok ${new URL(pedido).hostname} ${r.zip.length} bytes ${Date.now() - t0}ms`);
        return { codigo: 200, obj: { ok: true, datos: r.datos, zip: Buffer.from(r.zip).toString('base64') } };
      } catch (e) {
        const error = e instanceof ErrorCaptura ? e.message : 'No se pudo abrir la página.';
        console.log(`[captura] falla ${Date.now() - t0}ms: ${e instanceof Error ? e.message : e}`);
        return { codigo: 422, obj: { ok: false, error } };
      }
    });
    ocupado = turno.catch(() => {});
    const { codigo, obj } = await turno;
    enEspera--;
    responder(codigo, obj);
  });
  servidor.requestTimeout = 120_000;
  const conSystemd = Number(process.env.LISTEN_FDS || 0) >= 1;
  if (conSystemd) servidor.listen({ fd: 3 }, () => console.log('[captura] escuchando en el socket de systemd'));
  else {
    const ruta = process.env.CAPTURA_SOCKET || join(tmpdir(), 'captura.sock');
    servidor.listen(ruta, () => console.log(`[captura] escuchando en ${ruta}`));
  }
  for (const senal of ['SIGTERM', 'SIGINT'] as const) process.on(senal, () => servidor.close(() => process.exit(0)));
}

if (process.argv[2] === '--probar') {
  const [, , , pedido, salida = join(tmpdir(), 'captura-prueba.zip')] = process.argv;
  capturar(String(pedido))
    .then(async (r) => {
      await writeFile(salida, r.zip);
      const { archivos, respuesta, ...resto } = r.datos as any;
      console.log(JSON.stringify({ ...resto, respuesta: { ...respuesta, encabezados: '…' }, archivos }, null, 2));
      console.log(`zip: ${salida} (${r.zip.length} bytes, sha256 ${sha256(r.zip)})`);
    })
    .catch((e) => {
      console.error('ERROR:', e instanceof Error ? e.message : e);
      process.exit(1);
    });
} else {
  servir();
}
