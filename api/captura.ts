// /api/captura — «Sellá tu prueba», modo «Página web».
//
// POST { url }
//   Pide la captura al servicio aislado (captura/index.ts, por el socket Unix
//   /run/marcorossi-captura.sock), calcula la huella SHA-256 del paquete .zip,
//   pide los dos sellos de tiempo (Sectigo y DigiCert) y registra el informe en
//   MR System con tipo «web».
//   → { ok, numero, registrado, sellos, sha256, datos, bytes, descarga }
//   → { ok: false, error } con un mensaje para mostrar tal cual.
// GET ?t=<código>  → el paquete .zip (binario), para bajarlo.
//
// El estudio no guarda la captura: el .zip queda en el /tmp privado del servicio
// solo ESPERA_DESCARGA_MS para que quien la pidió lo baje (con un código al azar
// que solo recibe esa persona) y después se borra. El registro guarda lo mismo
// que en los demás informes: número, huella, tipo, fecha y sellos.

import { createHash, randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request } from 'node:http';
import { leerServicios, sellarCompleto } from '../server/conservacion';
import { ipDe, limitador, registrarInforme } from '../server/registroInformes';

const SOCKET = process.env.CAPTURA_SOCKET || '/run/marcorossi-captura.sock';
const ESPERA_MS = 100_000;
const ESPERA_DESCARGA_MS = 30 * 60_000;
const CARPETA = join(tmpdir(), 'capturas');
const CODIGO = /^[A-Za-z0-9_-]{24}$/;

/** Borra los paquetes que ya pasaron su tiempo de descarga. */
async function limpiar() {
  const archivos = await readdir(CARPETA).catch(() => [] as string[]);
  const limite = Date.now() - ESPERA_DESCARGA_MS;
  await Promise.all(
    archivos.map(async (a) => {
      const ruta = join(CARPETA, a);
      const info = await stat(ruta).catch(() => null);
      if (info && info.mtimeMs < limite) await rm(ruta, { force: true }).catch(() => {});
    }),
  );
}
setInterval(() => void limpiar(), 5 * 60_000).unref();

async function bajar(req: any, res: any) {
  const codigo = String(req.query?.t ?? '');
  if (!CODIGO.test(codigo)) return res.status(400).json({ ok: false, error: 'Código inválido' });
  const ruta = join(CARPETA, `${codigo}.zip`);
  const info = await stat(ruta).catch(() => null);
  if (!info || info.mtimeMs < Date.now() - ESPERA_DESCARGA_MS) {
    return res.status(404).json({ ok: false, error: 'El paquete ya no está disponible. Volvé a capturar la página.' });
  }
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Length', String(info.size));
  res.setHeader('Content-Disposition', 'attachment; filename="captura.zip"');
  createReadStream(ruta).on('error', () => res.destroy()).pipe(res);
}

// Cada captura abre un navegador en la VPS: 6 por hora por IP y 60 en total.
const superaLimite = limitador(6, 60);

function normalizar(texto: string): string | null {
  let t = texto.trim();
  if (!t || t.length > 2048 || /\s/.test(t)) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(t)) t = `https://${t}`;
  try {
    const u = new URL(t);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    if (!u.hostname.includes('.')) return null;
    return u.href;
  } catch {
    return null;
  }
}

function pedirCaptura(url: string): Promise<{ status: number; cuerpo: any }> {
  return new Promise((resolve) => {
    const cuerpo = JSON.stringify({ url });
    const req = request(
      {
        socketPath: SOCKET,
        path: '/capturar',
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(cuerpo) },
        timeout: ESPERA_MS,
      },
      (res) => {
        const partes: Buffer[] = [];
        res.on('data', (c: Buffer) => partes.push(c));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode ?? 502, cuerpo: JSON.parse(Buffer.concat(partes).toString('utf8')) });
          } catch {
            resolve({ status: 502, cuerpo: null });
          }
        });
      },
    );
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', () => resolve({ status: 503, cuerpo: null }));
    req.end(cuerpo);
  });
}

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return bajar(req, res);
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method Not Allowed' });

  const url = normalizar(String(req.body?.url ?? ''));
  if (!url) return res.status(400).json({ ok: false, error: 'Pegá la dirección completa de la página (por ejemplo https://…).' });
  if (superaLimite(ipDe(req))) {
    return res.status(429).json({ ok: false, error: 'Hiciste varias capturas seguidas. Probá de nuevo en un rato.' });
  }

  const inicio = Date.now();
  const r = await pedirCaptura(url);
  if (r.status !== 200 || !r.cuerpo?.ok || typeof r.cuerpo.zip !== 'string') {
    const error =
      typeof r.cuerpo?.error === 'string' ? r.cuerpo.error : 'El servicio de captura no está disponible. Probá en un rato.';
    console.log(`[captura] ${new URL(url).hostname} falla ${Date.now() - inicio}ms: ${error}`);
    return res.status(r.status === 503 ? 503 : 422).json({ ok: false, error });
  }

  const zip = Buffer.from(r.cuerpo.zip, 'base64');
  const sha256 = createHash('sha256').update(zip).digest('hex');
  const { sellos, fallas, ots, proximo } = await sellarCompleto(sha256, leerServicios(req.body?.servicios));
  const { numero, registrado } = await registrarInforme(sha256, 'web', sellos, { ots, proximo_resello: proximo, origen: req.body?.origen === 'extension' ? 'extension' : 'web' });

  const codigo = randomBytes(18).toString('base64url');
  await mkdir(CARPETA, { recursive: true, mode: 0o700 });
  await writeFile(join(CARPETA, `${codigo}.zip`), zip, { mode: 0o600 });
  void limpiar();

  console.log(
    `[captura] ${new URL(url).hostname} ${zip.length} bytes ${[...sellos.map((s) => s.servicio), ...(ots ? ['Bitcoin'] : [])].join('+') || 'sin sellos'}` +
      ` ${registrado ? 'registrado' : 'SIN REGISTRO'} desde=${req.body?.origen === 'extension' ? 'extension' : 'web'} ${Date.now() - inicio}ms` +
      (fallas.length ? ` (fallas: ${fallas.join('; ')})` : ''),
  );
  return res.status(200).json({
    ok: true,
    numero,
    registrado,
    sellos,
    ots,
    sha256,
    datos: r.cuerpo.datos,
    bytes: zip.length,
    descarga: `/api/captura?t=${codigo}`,
  });
}
