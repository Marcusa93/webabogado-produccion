// /api/chequeo — «Antes de transferir, chequeá» (/herramientas).
//
// GET ?dominio=<link o dominio>
//   → { ok, dominio, registrable, creado (ISO) | null, inexistente, dias | null, rdap: boolean,
//       cnv: { fecha } | null }
//
// Lo único que hace en el servidor es lo que el navegador no puede por la
// política de contenido del sitio: preguntar la fecha de registro del dominio
// (RDAP: NIC Argentina para .ar, y el registro de cada extensión según la lista
// oficial de IANA) y fijarse si el dominio figura en la lista de alertas de la
// CNV («otras entidades», planilla pública). El CBU, el CVU y el CUIT se revisan
// en el navegador y no llegan acá. No se guarda ni se registra qué se consultó.
//
// No devuelve datos del titular del dominio (NIC Argentina informa un número con
// formato de CUIT): solo la fecha.

import { isIP } from 'node:net';
import { ipDe, limitador } from '../server/registroInformes';

const HORA_MS = 3_600_000;
const superaLimite = limitador(60, 2_000);

// Extensiones de segundo nivel más comunes: con estas, el dominio registrable tiene 3 partes.
const SEGUNDO_NIVEL = new Set([
  'com.ar', 'gob.ar', 'gov.ar', 'org.ar', 'net.ar', 'edu.ar', 'int.ar', 'mil.ar', 'tur.ar', 'musica.ar', 'coop.ar', 'mutual.ar', 'senasa.ar',
  'com.br', 'net.br', 'org.br', 'com.mx', 'com.uy', 'com.py', 'com.bo', 'com.co', 'com.pe', 'com.ve', 'com.ec',
  'co.uk', 'org.uk', 'com.au', 'com.es', 'com.cn', 'com.tr', 'co.in', 'co.za',
]);

function normalizar(texto: string): string | null {
  let t = texto.trim().toLowerCase();
  if (!t || t.length > 300) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//.test(t)) t = `http://${t}`;
  try {
    const host = new URL(t).hostname.replace(/\.$/, '');
    if (!host.includes('.') || isIP(host.replace(/^\[|\]$/g, ''))) return null;
    if (!/^[a-z0-9.-]+$/.test(host)) return null; // los dominios con acentos ya vienen en punycode (xn--)
    return host;
  } catch {
    return null;
  }
}

function registrable(host: string): string {
  const partes = host.split('.');
  const dos = partes.slice(-2).join('.');
  return SEGUNDO_NIVEL.has(dos) && partes.length >= 3 ? partes.slice(-3).join('.') : dos;
}

async function pedirJson(url: string, ms = 8_000): Promise<any | null> {
  const ctrl = new AbortController();
  const reloj = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/rdap+json, application/json' } });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  } finally {
    clearTimeout(reloj);
  }
}

// --- RDAP ------------------------------------------------------------------------------------

// Como pedirJson, pero distingue «no existe» (404) de «no se pudo consultar».
async function pedirRdap(url: string, ms = 8_000): Promise<{ estado: number; datos: { events?: unknown } | null }> {
  const ctrl = new AbortController();
  const reloj = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/rdap+json, application/json' } });
    return { estado: r.status, datos: r.ok ? ((await r.json()) as { events?: unknown }) : null };
  } catch {
    return { estado: 0, datos: null };
  } finally {
    clearTimeout(reloj);
  }
}

let arranque: { mapa: Map<string, string>; hasta: number } | null = null;

async function baseRdap(tld: string): Promise<string | null> {
  if (tld === 'ar') return 'https://rdap.nic.ar/';
  if (!arranque || arranque.hasta < Date.now()) {
    const d = await pedirJson('https://data.iana.org/rdap/dns.json');
    if (d?.services) {
      const mapa = new Map<string, string>();
      for (const [tlds, urls] of d.services as [string[], string[]][]) {
        const https = urls.find((u) => u.startsWith('https://')) ?? urls[0];
        if (https) for (const t of tlds) mapa.set(t.toLowerCase(), https.endsWith('/') ? https : `${https}/`);
      }
      arranque = { mapa, hasta: Date.now() + 24 * HORA_MS };
    }
  }
  return arranque?.mapa.get(tld) ?? null;
}

async function fechaDeRegistro(dominio: string): Promise<{ rdap: boolean; creado: string | null; inexistente: boolean }> {
  const base = await baseRdap(dominio.split('.').pop()!);
  if (!base) return { rdap: false, creado: null, inexistente: false };
  const { estado, datos: d } = await pedirRdap(`${base}domain/${encodeURIComponent(dominio)}`);
  if (estado === 404) return { rdap: true, creado: null, inexistente: true };
  if (!d) return { rdap: false, creado: null, inexistente: false };
  const evento = (Array.isArray(d.events) ? d.events : []).find(
    (e: any) => typeof e?.eventAction === 'string' && e.eventAction.toLowerCase() === 'registration',
  );
  const fecha = evento?.eventDate && !Number.isNaN(Date.parse(evento.eventDate)) ? new Date(evento.eventDate).toISOString() : null;
  return { rdap: true, creado: fecha, inexistente: false };
}

// --- Lista de alertas de la CNV ---------------------------------------------------------------

// Planilla pública que muestra www.argentina.gob.ar/cnv/otras-entidades.
const CNV_CSV =
  'https://docs.google.com/spreadsheets/d/12p8SfrjqSkCeKcrmvoq0SJEyrm3kBjr1qxyUNzwfsp0/gviz/tq?tqx=out:csv&sheet=Hoja%201';
let cnv: { dominios: Map<string, string>; hasta: number } | null = null;

function leerCsv(texto: string): string[][] {
  const filas: string[][] = [];
  let fila: string[] = [];
  let campo = '';
  let comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i]!;
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === ',') {
      fila.push(campo);
      campo = '';
    } else if (c === '\n') {
      fila.push(campo);
      filas.push(fila);
      fila = [];
      campo = '';
    } else if (c !== '\r') campo += c;
  }
  if (campo || fila.length) filas.push([...fila, campo]);
  return filas;
}

async function alertasCnv(): Promise<Map<string, string> | null> {
  if (cnv && cnv.hasta > Date.now()) return cnv.dominios;
  const ctrl = new AbortController();
  const reloj = setTimeout(() => ctrl.abort(), 10_000);
  try {
    const r = await fetch(CNV_CSV, { signal: ctrl.signal, redirect: 'follow' });
    if (!r.ok) return cnv?.dominios ?? null;
    const dominios = new Map<string, string>();
    for (const [entidad = '', , fecha = ''] of leerCsv(await r.text()).slice(1)) {
      for (const m of entidad.toLowerCase().matchAll(/(?:https?:\/\/)?(?:www\.)?([a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)+)/g)) {
        const d = m[1]!;
        if (!/^[\d.]+$/.test(d)) dominios.set(registrable(d), fecha.trim());
      }
    }
    cnv = { dominios, hasta: Date.now() + 12 * HORA_MS };
    return dominios;
  } catch {
    return cnv?.dominios ?? null;
  } finally {
    clearTimeout(reloj);
  }
}

// --- Handler ---------------------------------------------------------------------------------

const cache = new Map<string, { hasta: number; datos: object }>();

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  const host = normalizar(String(req.query?.dominio ?? ''));
  if (!host) return res.status(400).json({ ok: false, error: 'Pegá un link o un dominio (por ejemplo banco.com.ar).' });
  if (superaLimite(ipDe(req))) return res.status(429).json({ ok: false, error: 'Demasiadas consultas seguidas. Probá en un rato.' });

  const dominio = registrable(host);
  const guardado = cache.get(dominio);
  if (guardado && guardado.hasta > Date.now()) return res.status(200).json({ ok: true, dominio: host, ...guardado.datos });

  const [registro, alertas] = await Promise.all([fechaDeRegistro(dominio), alertasCnv()]);
  const datos = {
    registrable: dominio,
    rdap: registro.rdap,
    creado: registro.creado,
    inexistente: registro.inexistente,
    dias: registro.creado ? Math.floor((Date.now() - Date.parse(registro.creado)) / 86_400_000) : null,
    cnv: alertas?.has(dominio) ? { fecha: alertas.get(dominio) || null } : null,
    cnvDisponible: alertas !== null,
  };
  if (cache.size > 2_000) cache.clear();
  cache.set(dominio, { hasta: Date.now() + 6 * HORA_MS, datos });
  return res.status(200).json({ ok: true, dominio: host, ...datos });
}
