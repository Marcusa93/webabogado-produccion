// Lo común a /api/informes y /api/captura: número de informe, límites por IP y el
// registro en MR System (ingesta-web, tabla informes_integridad).
//
// ENV: MR_SYSTEM_INGEST_URL / MR_SYSTEM_INGEST_SECRET (los mismos del formulario).

import { randomBytes } from 'node:crypto';
import type { Sello } from './sellos';

const ZONA = 'America/Argentina/Tucuman';
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // sin I, L, O ni U: no se confunden al copiarlo
const HORA_MS = 3_600_000;

export const NUMERO = /^MR-\d{8}-[0-9A-Z]{8}$/;

/** Tipos que acepta el registro. «web» solo lo usa /api/captura (la huella la calcula el servidor). */
export type TipoInforme = 'archivo' | 'texto' | 'chat' | 'web';

/** Límite de pedidos por hora: por IP y en total. */
export function limitador(porIp: number, total: number) {
  const ips = new Map<string, number[]>();
  let todos: number[] = [];
  return (ip: string): boolean => {
    const desde = Date.now() - HORA_MS;
    todos = todos.filter((t) => t > desde);
    const propios = (ips.get(ip) || []).filter((t) => t > desde);
    if (propios.length >= porIp || todos.length >= total) {
      ips.set(ip, propios);
      return true;
    }
    propios.push(Date.now());
    todos.push(Date.now());
    ips.set(ip, propios);
    if (ips.size > 5_000) ips.clear();
    return false;
  };
}

export function ipDe(req: any): string {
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
export async function registro(cuerpo: Record<string, unknown>, esperaMs = 10_000): Promise<{ status: number; datos: any }> {
  const url = process.env.MR_SYSTEM_INGEST_URL?.trim();
  const secreto = process.env.MR_SYSTEM_INGEST_SECRET?.trim();
  if (!url || !secreto) return { status: 503, datos: null };
  const ctrl = new AbortController();
  const reloj = setTimeout(() => ctrl.abort(), esperaMs);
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

/** Registra un informe con un número nuevo (reintenta si el número ya existía). */
export async function registrarInforme(
  sha256: string,
  tipo: TipoInforme,
  sellos: Sello[],
  extra: { ots?: string | null; proximo_resello?: string | null; origen?: 'web' | 'extension' } = {},
): Promise<{ numero: string | null; registrado: boolean }> {
  for (let intento = 0; intento < 3; intento++) {
    const numero = nuevoNumero();
    const r = await registro({
      tipo: 'informe_registrar',
      numero,
      sha256,
      tipo_informe: tipo,
      sellos,
      ...(extra.ots ? { ots: extra.ots } : {}),
      ...(extra.proximo_resello ? { proximo_resello: extra.proximo_resello } : {}),
      ...(extra.origen ? { origen: extra.origen } : {}),
    });
    if (r.status === 409) continue; // número repetido: se arma otro
    const registrado = r.status === 200 && r.datos?.ok === true;
    return { numero: registrado ? numero : null, registrado };
  }
  return { numero: null, registrado: false };
}
