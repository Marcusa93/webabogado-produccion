// /api/informes
// Sellos de tiempo y registro de los informes de integridad del hasheador de
// /herramientas, y consulta para la página /verificar.
//
// POST { sha256, tipo: 'archivo' | 'texto' | 'chat' }
//   Pide dos sellos RFC 3161 (Sectigo y DigiCert, server/sellos.ts), arma el
//   número de informe (MR-AAAAMMDD-XXXXXXXX, al azar) y lo registra en MR
//   System (ingesta-web, tipo informe_registrar).
//   → { ok, numero, registrado, sellos: [{ servicio, hora, serie, politica, firmante, tsr }] }
// GET ?n=MR-…        → { ok, informe: { numero, sha256, tipo, creado, sellos: [… + verificado] } | null }
// GET ?sha256=<hex>  → { ok, informes: [{ numero, tipo, creado }] }
//
// Solo viaja la huella SHA-256: nunca el archivo, su nombre ni la declaración
// de quien genera el informe (esa queda en el PDF). El registro guarda número,
// huella, tipo, fecha y sellos. Al consultar, cada sello se vuelve a verificar
// con OpenSSL, así la página dice "verificado hoy" y no solo "estaba guardado".
//
// ENV: MR_SYSTEM_INGEST_URL / MR_SYSTEM_INGEST_SECRET (los mismos del formulario).

import { randomBytes } from 'node:crypto';
import { HUELLA, sellar, verificarSello, type Sello } from '../server/sellos';

const NUMERO = /^MR-\d{8}-[0-9A-Z]{8}$/;
const TIPOS = new Set(['archivo', 'texto', 'chat']);
const ZONA = 'America/Argentina/Tucuman';
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // sin I, L, O ni U: no se confunden al copiarlo

// Límites por IP: 20 informes sellados por hora (y 300 en total, para que nadie
// use el servidor como sellador gratuito masivo) y 120 consultas por hora.
const HORA_MS = 3_600_000;
const limites = {
  sellar: { porIp: 20, total: 300, ips: new Map<string, number[]>(), todos: [] as number[] },
  consultar: { porIp: 120, total: 5_000, ips: new Map<string, number[]>(), todos: [] as number[] },
};

function superaLimite(tipo: keyof typeof limites, ip: string): boolean {
  const l = limites[tipo];
  const desde = Date.now() - HORA_MS;
  l.todos = l.todos.filter((t) => t > desde);
  const propios = (l.ips.get(ip) || []).filter((t) => t > desde);
  if (propios.length >= l.porIp || l.todos.length >= l.total) {
    l.ips.set(ip, propios);
    return true;
  }
  propios.push(Date.now());
  l.todos.push(Date.now());
  l.ips.set(ip, propios);
  if (l.ips.size > 5_000) l.ips.clear();
  return false;
}

function ipDe(req: any): string {
  const xff = req.headers?.['x-forwarded-for'];
  const valor = Array.isArray(xff) ? xff[0] : xff;
  if (typeof valor === 'string' && valor) return valor.split(',')[0]!.trim();
  return req.headers?.['x-real-ip'] || req.socket?.remoteAddress || 'desconocida';
}

function nuevoNumero(): string {
  const fecha = new Date().toLocaleDateString('en-CA', { timeZone: ZONA }).replace(/-/g, '');
  const azar = Array.from(randomBytes(8), (b) => CROCKFORD[b % 32]).join('');
  return `MR-${fecha}-${azar}`;
}

/** Llama al registro de MR System (ingesta-web). */
async function registro(cuerpo: Record<string, unknown>): Promise<{ status: number; datos: any }> {
  const url = process.env.MR_SYSTEM_INGEST_URL?.trim();
  const secreto = process.env.MR_SYSTEM_INGEST_SECRET?.trim();
  if (!url || !secreto) return { status: 503, datos: null };
  const ctrl = new AbortController();
  const reloj = setTimeout(() => ctrl.abort(), 10_000);
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-ingesta-secret': secreto },
      body: JSON.stringify(cuerpo),
      signal: ctrl.signal,
    });
    return { status: r.status, datos: await r.json().catch(() => null) };
  } catch {
    return { status: 502, datos: null };
  } finally {
    clearTimeout(reloj);
  }
}

async function crear(req: any, res: any) {
  const sha256 = String(req.body?.sha256 ?? '').toLowerCase();
  const tipo = String(req.body?.tipo ?? '');
  if (!HUELLA.test(sha256) || !TIPOS.has(tipo)) return res.status(400).json({ ok: false, error: 'Datos inválidos' });
  if (superaLimite('sellar', ipDe(req))) {
    return res.status(429).json({ ok: false, error: 'Demasiados informes seguidos. Probá en un rato.' });
  }

  const inicio = Date.now();
  const { sellos, fallas } = await sellar(sha256);

  let numero = '';
  let registrado = false;
  for (let intento = 0; intento < 3 && !registrado; intento++) {
    numero = nuevoNumero();
    const r = await registro({ tipo: 'informe_registrar', numero, sha256, tipo_informe: tipo, sellos });
    if (r.status === 409) continue; // número repetido: se arma otro
    registrado = r.status === 200 && r.datos?.ok === true;
    break;
  }

  console.log(
    `[informe] ${tipo} ${sellos.map((s) => s.servicio).join('+') || 'sin sellos'}` +
      ` ${registrado ? 'registrado' : 'SIN REGISTRO'} ${Date.now() - inicio}ms` +
      (fallas.length ? ` (fallas: ${fallas.join('; ')})` : ''),
  );
  return res.status(200).json({ ok: true, numero: registrado ? numero : null, registrado, sellos });
}

async function consultar(req: any, res: any) {
  if (superaLimite('consultar', ipDe(req))) {
    return res.status(429).json({ ok: false, error: 'Demasiadas consultas seguidas. Probá en un rato.' });
  }
  const numero = String(req.query?.n ?? '').trim().toUpperCase();
  const sha256 = String(req.query?.sha256 ?? '').trim().toLowerCase();

  if (NUMERO.test(numero)) {
    const r = await registro({ tipo: 'informe_consultar', numero });
    if (r.status !== 200 || !r.datos?.ok) return res.status(502).json({ ok: false, error: 'El registro no responde' });
    const informe = r.datos.informe;
    if (!informe) return res.status(200).json({ ok: true, informe: null });
    const sellos = await Promise.all(
      (Array.isArray(informe.sellos) ? (informe.sellos as Sello[]) : []).map(async (s) => ({
        ...s,
        verificado: await verificarSello(s.tsr, informe.sha256),
      })),
    );
    return res.status(200).json({ ok: true, informe: { ...informe, sellos } });
  }

  if (HUELLA.test(sha256)) {
    const r = await registro({ tipo: 'informe_consultar', sha256 });
    if (r.status !== 200 || !r.datos?.ok) return res.status(502).json({ ok: false, error: 'El registro no responde' });
    return res.status(200).json({ ok: true, informes: Array.isArray(r.datos.informes) ? r.datos.informes : [] });
  }

  return res.status(400).json({ ok: false, error: 'Falta el número de informe o la huella' });
}

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'POST') return crear(req, res);
  if (req.method === 'GET') return consultar(req, res);
  return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
}
