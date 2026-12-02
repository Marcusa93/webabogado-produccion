// Lo que comparten las páginas que el servidor arma al vuelo con datos de MR
// System (las notas, server/notas.ts, y las guías para descargar, server/guias.ts):
// el pedido a MR System con caché, el HTML sobre la plantilla limpia del build con
// el mismo React del sitio (dist-server/ssr/entry-server.mjs, lo genera
// vite-plugins/seoPrerender.ts) y las respuestas.
//
// Nada se escribe en disco: el vigía compara los archivos publicados contra el
// manifiesto del último deploy.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { ServerResponse } from 'node:http';
import { DIRECCION_SCHEMA, HORARIOS_SCHEMA } from '../src/data/estudio';
import type { DatosIniciales } from '../src/lib/notasTipos';

export const SITIO = 'https://www.marcorossi.com.ar';
/** Function de MR System que publica las notas y las guías (web-notas-publicas). */
export const ORIGEN =
  process.env.MR_SYSTEM_NOTAS_URL?.trim() || 'https://ftxpilbvjfxfkjkrbrnl.supabase.co/functions/v1/web-notas-publicas';
const DIR_SSR = process.env.SSR_DIR || join(dirname(fileURLToPath(import.meta.url)), 'ssr');
export const DIR_ESTATICO = process.env.STATIC_DIR || '/var/www/marcorossi-web/static';

export const FRESCO_MS = 60_000; // lo recién publicado aparece en menos de un minuto
export const NO_EXISTE_MS = 20_000; // un 404 se recuerda poco: puede publicarse enseguida
const VIEJO_MS = 60 * 60_000; // si MR System no responde, se sirve lo último que hubo
export const SLUG = /^[a-z0-9][a-z0-9-]{0,119}$/;

// ---------------------------------------------------------------------------
// Datos de MR System, con caché
// ---------------------------------------------------------------------------

type Guardado<T> = { valor: T; en: number; vence: number };
const cache = new Map<string, Guardado<unknown>>();

/**
 * Pide a MR System y guarda la respuesta `ttl` ms. Si MR System falla (red, 5xx),
 * devuelve lo último que hubo (hasta una hora) o lanza el error.
 */
export async function pedir<T>(clave: string, url: string, leer: (status: number, json: any) => { valor: T; ttl: number }): Promise<T> {
  const previo = cache.get(clave) as Guardado<T> | undefined;
  if (previo && Date.now() < previo.vence) return previo.valor;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    const r = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } }).finally(() => clearTimeout(timer));
    if (r.status >= 500) throw new Error(`MR System ${r.status}`);
    const { valor, ttl } = leer(r.status, await r.json().catch(() => ({})));
    cache.set(clave, { valor, en: Date.now(), vence: Date.now() + ttl });
    return valor;
  } catch (e: any) {
    if (previo && Date.now() - previo.en < VIEJO_MS) return previo.valor;
    console.error(`[mr-system] ${clave}: ${e?.message || e}`);
    throw e;
  }
}

// ---------------------------------------------------------------------------
// HTML: misma plantilla y el mismo React que el build
// ---------------------------------------------------------------------------

type Render = (url: string, datos?: DatosIniciales) => string;
let renderizador: Promise<Render> | null = null;
export const obtenerRender = () =>
  (renderizador ??= import(pathToFileURL(join(DIR_SSR, 'entry-server.mjs')).href).then((m) => m.render as Render));

let plantilla: string | null = null;
const obtenerPlantilla = () => (plantilla ??= readFileSync(join(DIR_SSR, 'plantilla.html'), 'utf8'));

const attr = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const jsonSeguro = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c');

function cambiar(html: string, patron: RegExp, nuevo: string): string {
  return patron.test(html) ? html.replace(patron, () => nuevo) : html;
}

/** Imagen para compartir en redes (og:image y twitter:image) en lugar de la del sitio. */
export interface ImagenSocial {
  url: string;
  alt: string;
  ancho: number;
  alto: number;
}

function tipoImagen(url: string): string {
  const ext = url.split('?')[0].split('.').pop()?.toLowerCase();
  return ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
}

export function armarHtml(opciones: {
  path: string;
  titulo: string;
  descripcion: string;
  jsonLd: object[];
  cuerpo: string;
  datos: DatosIniciales;
  tipo?: string;
  imagen?: ImagenSocial;
}): string {
  const url = `${SITIO}${opciones.path}`;
  const t = attr(opciones.titulo);
  const d = attr(opciones.descripcion);
  let html = obtenerPlantilla();
  html = cambiar(html, /<title>[\s\S]*?<\/title>/, `<title>${t}</title>`);
  html = cambiar(html, /<meta name="description"[\s\S]*?\/>/, `<meta name="description" content="${d}" />`);
  html = cambiar(html, /<link rel="canonical"[^>]*\/>/, `<link rel="canonical" href="${url}" />`);
  html = cambiar(html, /<meta property="og:type"[^>]*\/>/, `<meta property="og:type" content="${opciones.tipo ?? 'website'}" />`);
  html = cambiar(html, /<meta property="og:url"[^>]*\/>/, `<meta property="og:url" content="${url}" />`);
  html = cambiar(html, /<meta property="og:title"[^>]*\/>/, `<meta property="og:title" content="${t}" />`);
  html = cambiar(html, /<meta property="og:description"[\s\S]*?\/>/, `<meta property="og:description" content="${d}" />`);
  html = cambiar(html, /<meta name="twitter:url"[^>]*\/>/, `<meta name="twitter:url" content="${url}" />`);
  html = cambiar(html, /<meta name="twitter:title"[^>]*\/>/, `<meta name="twitter:title" content="${t}" />`);
  html = cambiar(html, /<meta name="twitter:description"[\s\S]*?\/>/, `<meta name="twitter:description" content="${d}" />`);
  if (opciones.imagen) {
    const img = opciones.imagen;
    const src = attr(img.url);
    const alt = attr(img.alt);
    html = cambiar(html, /<meta property="og:image"[^>]*\/>/, `<meta property="og:image" content="${src}" />`);
    html = cambiar(html, /<meta property="og:image:type"[^>]*\/>/, `<meta property="og:image:type" content="${tipoImagen(img.url)}" />`);
    html = cambiar(html, /<meta property="og:image:width"[^>]*\/>/, `<meta property="og:image:width" content="${img.ancho}" />`);
    html = cambiar(html, /<meta property="og:image:height"[^>]*\/>/, `<meta property="og:image:height" content="${img.alto}" />`);
    html = cambiar(html, /<meta property="og:image:alt"[^>]*\/>/, `<meta property="og:image:alt" content="${alt}" />`);
    html = cambiar(html, /<meta name="twitter:image"[^>]*\/>/, `<meta name="twitter:image" content="${src}" />`);
    html = cambiar(html, /<meta name="twitter:image:alt"[^>]*\/>/, `<meta name="twitter:image:alt" content="${alt}" />`);
  }
  const ld = opciones.jsonLd.map((o) => `<script type="application/ld+json">${jsonSeguro(o)}</script>`).join('\n');
  html = html.replace('</head>', () => `${ld}\n</head>`);
  // data-prerendered: src/main.tsx hidrata este HTML en vez de montar de cero.
  return html.replace(
    /<div id="root"><\/div>/,
    () =>
      `<div id="root" data-prerendered="${attr(opciones.path)}">${opciones.cuerpo}</div>` +
      `<script type="application/json" id="datos-iniciales">${jsonSeguro(opciones.datos)}</script>`,
  );
}

export const PROVEEDOR = {
  '@type': 'LegalService',
  name: 'Marco Rossi Abogado',
  url: `${SITIO}/`,
  telephone: '+54-9-381-300-7791',
  email: 'estudio@marcorossi.com.ar',
  address: DIRECCION_SCHEMA,
  openingHoursSpecification: HORARIOS_SCHEMA,
};

// ---------------------------------------------------------------------------
// Respuestas
// ---------------------------------------------------------------------------

export const HTML = 'text/html; charset=utf-8';
export const REVALIDAR = 'public, max-age=0, must-revalidate';

export function enviar(res: ServerResponse, status: number, tipo: string, cuerpo: string, cacheControl: string, soloCabeceras: boolean) {
  res.statusCode = status;
  res.setHeader('Content-Type', tipo);
  res.setHeader('Cache-Control', cacheControl);
  res.end(soloCabeceras ? undefined : cuerpo);
}

export function noEncontrada(res: ServerResponse, soloCabeceras: boolean) {
  let html = '<!doctype html><title>Página no encontrada</title><h1>Página no encontrada</h1>';
  try {
    html = readFileSync(join(DIR_ESTATICO, '404.html'), 'utf8');
  } catch {
    /* sin 404.html: texto mínimo */
  }
  enviar(res, 404, HTML, html, REVALIDAR, soloCabeceras);
}

/** MR System no responde y no hay nada guardado: 503 para que Google vuelva más tarde. */
export function noDisponible(res: ServerResponse, que: string, soloCabeceras: boolean) {
  enviar(
    res,
    503,
    HTML,
    `<!doctype html><title>Volvé en un rato</title><p>No pudimos cargar ${que}. Probá de nuevo en unos minutos.</p>`,
    'no-store',
    soloCabeceras,
  );
}

/** Respuesta JSON de /api/notas y /api/guias. */
export function enviarJson(res: ServerResponse, status: number, cuerpo: unknown) {
  enviar(res, status, 'application/json; charset=utf-8', JSON.stringify(cuerpo), 'public, max-age=60', false);
}
