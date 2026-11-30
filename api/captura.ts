// /api/captura — «Sellá tu prueba», modo «Página web».
//
// POST { url }
//   Pide la captura al servicio aislado (captura/index.ts, por el socket Unix
//   /run/marcorossi-captura.sock), calcula la huella SHA-256 del paquete .zip,
//   pide los dos sellos de tiempo (Sectigo y DigiCert) y registra el informe en
//   MR System con tipo «web».
//   → { ok, numero, registrado, sellos, sha256, datos, zip (base64) }
//   → { ok: false, error } con un mensaje para mostrar tal cual.
//
// El estudio no guarda la captura: el paquete viaja una sola vez al navegador de
// quien la pidió. El registro guarda lo mismo que en los demás informes: número,
// huella, tipo, fecha y sellos.

import { createHash } from 'node:crypto';
import { request } from 'node:http';
import { sellar } from '../server/sellos';
import { ipDe, limitador, registrarInforme } from '../server/registroInformes';

const SOCKET = process.env.CAPTURA_SOCKET || '/run/marcorossi-captura.sock';
const ESPERA_MS = 100_000;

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
  const { sellos, fallas } = await sellar(sha256);
  const { numero, registrado } = await registrarInforme(sha256, 'web', sellos);

  console.log(
    `[captura] ${new URL(url).hostname} ${zip.length} bytes ${sellos.map((s) => s.servicio).join('+') || 'sin sellos'}` +
      ` ${registrado ? 'registrado' : 'SIN REGISTRO'} ${Date.now() - inicio}ms` +
      (fallas.length ? ` (fallas: ${fallas.join('; ')})` : ''),
  );
  return res.status(200).json({ ok: true, numero, registrado, sellos, sha256, datos: r.cuerpo.datos, zip: r.cuerpo.zip });
}
