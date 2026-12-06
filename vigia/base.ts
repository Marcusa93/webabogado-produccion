// Configuración, estado y utilidades comunes del vigía.

import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

export const ZONA = 'America/Argentina/Tucuman';
export const SITIO = 'https://www.marcorossi.com.ar';
export const API_LOCAL = 'http://127.0.0.1:3160';
export const DIR_ESTADO = process.env.STATE_DIRECTORY || '/var/lib/marcorossi-vigia';
export const DIR_VIGIA = '/opt/marcorossi-vigia'; // vigia.mjs, manifiesto.json, enlaces.json
export const DIR_ESTATICO = '/var/www/marcorossi-web/static';
export const DIR_SERVIDOR = '/var/www/marcorossi-web/server'; // server.mjs y ssr/
export const LOG_ACCESOS = '/var/log/caddy/marcorossi-accesos.log';
export const REPO = 'Marcusa93/webabogado-produccion';
export const WORKFLOW_EXTERNO = 'vigia-externo.yml';
export const UNIDADES = ['marcorossi-web.service', 'caddy.service', 'marcorossi-recordatorios.timer', 'marcorossi-vigia-bot.service'];

// ---------------------------------------------------------------------------
// Estado: solo `vigia chequeo` lo escribe (cada 2 min). Resumen y bot lo leen.
// Escritura atómica (archivo temporal + rename): nunca se lee a medias.
// ---------------------------------------------------------------------------

export interface Revision {
  ok: boolean;
  desde: number; // desde cuándo está en este estado
  seguidos: number; // fallos seguidos
  avisado: boolean; // ya se mandó la alerta de esta caída
  ultimoAviso?: number;
  detalle?: string;
}

export interface Semana {
  contactos: number;
  reservas: Record<string, number>;
  /** Consultas del formulario y reservas nuevas, por canal de llegada (Google, Instagram…). */
  consultasPorFuente?: Record<string, number>;
  /** Página por la que entraron las personas que después consultaron o reservaron. */
  consultasPorEntrada?: Record<string, number>;
  visitas: number;
  paginas: Record<string, number>;
  fuentes: Record<string, number>;
  noEncontradas: Record<string, number>;
  escaneos: number;
  errores5xx: number;
  lentas: number;
  buscadores: Record<string, number>; // Googlebot, Bingbot, GPTBot…
  errores: Record<string, number>; // por categoría (mails, MR System…)
  sshIngresos: number;
  sshFallidos: number;
  csp: Record<string, number>;
  cspExtensiones: number;
  /** «Sellá tu prueba»: informes sellados por tipo (archivo, texto, chat, web). */
  informes?: Record<string, number>;
  /** De esos, los que llegaron desde la extensión y los que pidieron sello en Bitcoin. */
  informesExtension?: number;
  informesBitcoin?: number;
  /** Contador sin cookies (/api/evento): «evento detalle» → veces. */
  uso?: Record<string, number>;
}

export interface Estado {
  version: 1;
  iniciado: number;
  ultimaRevision: number;
  cursor?: string; // journal
  accesos?: { inodo: number; posicion: number };
  revisiones: Record<string, Revision>;
  avisos: Record<string, number>; // clave de aviso → última vez (para no repetir)
  semanas: Record<string, Semana>; // clave: lunes de la semana (AAAA-MM-DD, hora de Tucumán)
  sshVistos: Record<string, number>; // "clave|red" → última vez
  ultimosErrores: { en: number; categoria: string; linea: string }[];
}

const ARCHIVO = () => join(DIR_ESTADO, 'estado.json');

export function leerEstado(): Estado | null {
  try {
    return JSON.parse(readFileSync(ARCHIVO(), 'utf8')) as Estado;
  } catch {
    return null;
  }
}

export function estadoNuevo(): Estado {
  return {
    version: 1,
    iniciado: Date.now(),
    ultimaRevision: 0,
    revisiones: {},
    avisos: {},
    semanas: {},
    sshVistos: {},
    ultimosErrores: [],
  };
}

export function guardarEstado(estado: Estado): void {
  mkdirSync(DIR_ESTADO, { recursive: true });
  // Solo las últimas 10 semanas.
  for (const clave of Object.keys(estado.semanas).sort().slice(0, -10)) delete estado.semanas[clave];
  estado.ultimosErrores = estado.ultimosErrores.slice(-30);
  const tmp = `${ARCHIVO()}.tmp`;
  writeFileSync(tmp, JSON.stringify(estado));
  renameSync(tmp, ARCHIVO());
}

export function escribirLatido(): void {
  const tmp = join(DIR_ESTADO, 'latido.tmp');
  writeFileSync(tmp, String(Date.now()), { mode: 0o644 });
  renameSync(tmp, join(DIR_ESTADO, 'latido'));
}

export function semanaVacia(): Semana {
  return {
    contactos: 0,
    reservas: {},
    consultasPorFuente: {},
    consultasPorEntrada: {},
    visitas: 0,
    paginas: {},
    fuentes: {},
    noEncontradas: {},
    escaneos: 0,
    errores5xx: 0,
    lentas: 0,
    buscadores: {},
    errores: {},
    sshIngresos: 0,
    sshFallidos: 0,
    csp: {},
    cspExtensiones: 0,
    informes: {},
    informesExtension: 0,
    informesBitcoin: 0,
    uso: {},
  };
}

export function semanaDe(estado: Estado, ms = Date.now()): Semana {
  const clave = lunesDe(ms);
  estado.semanas[clave] ??= semanaVacia();
  return estado.semanas[clave];
}

/** Suma 1 a un contador de un mapa, con tope de claves para que no crezca sin límite. */
export function sumar(mapa: Record<string, number>, clave: string, cantidad = 1, tope = 300): void {
  if (!(clave in mapa) && Object.keys(mapa).length >= tope) clave = '(otros)';
  mapa[clave] = (mapa[clave] ?? 0) + cantidad;
}

export function top(mapa: Record<string, number> | undefined, n: number): [string, number][] {
  return Object.entries(mapa ?? {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, n);
}

// ---------------------------------------------------------------------------
// Fechas en hora de Tucumán
// ---------------------------------------------------------------------------

const partes = (ms: number) =>
  Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: ZONA,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(new Date(ms))
      .map((p) => [p.type, p.value]),
  ) as Record<string, string>;

const DIAS = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 } as Record<string, number>;
const DIA_ES = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];

/** Lunes de la semana de `ms` en Tucumán, como AAAA-MM-DD. */
export function lunesDe(ms: number): string {
  const p = partes(ms);
  const dia = DIAS[p.weekday] ?? 0;
  const base = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day)) - dia * 86_400_000;
  return new Date(base).toISOString().slice(0, 10);
}

export function fechaCorta(ms: number): string {
  const p = partes(ms);
  return `${DIA_ES[DIAS[p.weekday] ?? 0]} ${p.day}/${p.month} ${p.hour}:${p.minute}`;
}

export function diaMes(clave: string, sumarDias = 0): string {
  const d = new Date(Date.parse(`${clave}T12:00:00Z`) + sumarDias * 86_400_000);
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function duracion(ms: number): string {
  const min = Math.round(ms / 60_000);
  if (min < 60) return `${Math.max(min, 1)} min`;
  const h = Math.floor(min / 60);
  return min % 60 ? `${h} h ${min % 60} min` : `${h} h`;
}

export function hace(ms: number): string {
  return `hace ${duracion(Date.now() - ms)}`;
}

export const num = (n: number) => n.toLocaleString('es-AR');

// ---------------------------------------------------------------------------
// HTTP con timeout
// ---------------------------------------------------------------------------

export async function pedir(url: string, opciones: RequestInit & { timeoutMs?: number } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opciones.timeoutMs ?? 10_000);
  const inicio = Date.now();
  try {
    // Con nombre propio, para que sus chequeos no se cuenten como visitas (el fetch de Node manda «node»).
    const headers = new Headers(opciones.headers);
    if (!headers.has('User-Agent')) headers.set('User-Agent', 'marcorossi-vigia');
    const resp = await fetch(url, { ...opciones, headers, signal: ctrl.signal, redirect: opciones.redirect ?? 'follow' });
    const texto = opciones.method === 'HEAD' ? '' : await resp.text();
    return { ok: resp.ok, status: resp.status, texto, ms: Date.now() - inicio, error: '' };
  } catch (e: any) {
    const error = e?.name === 'AbortError' ? 'no respondió a tiempo' : e?.cause?.code || e?.message || String(e);
    return { ok: false, status: 0, texto: '', ms: Date.now() - inicio, error };
  } finally {
    clearTimeout(timer);
  }
}

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
