// /notas y /notas/:slug: las notas que redacta MR System y Marco aprueba por
// Telegram. Se publican en el momento en que él toca "Publicar", así que no
// pueden salir del build: este módulo las pide a MR System, las renderiza con
// el mismo React del sitio (dist-server/ssr/entry-server.mjs, lo genera
// vite-plugins/seoPrerender.ts) sobre la plantilla limpia, y deja los datos en
// la página para que el navegador hidrate sin volver a pedirlos.
//
// También sirve /api/notas (para cuando se entra navegando dentro del sitio)
// y /sitemap-notas.xml (lo anuncia public/robots.txt).
//
// Nada se escribe en disco: el vigía compara los archivos publicados contra el
// manifiesto del último deploy.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { ServerResponse } from 'node:http';
import { DIRECCION_SCHEMA, HORARIOS_SCHEMA } from '../src/data/estudio';
import { META_NOTAS } from '../src/data/notas';
import type { DatosIniciales, Nota, NotaResumen } from '../src/lib/notasTipos';

const SITIO = 'https://www.marcorossi.com.ar';
const ORIGEN =
  process.env.MR_SYSTEM_NOTAS_URL?.trim() || 'https://ftxpilbvjfxfkjkrbrnl.supabase.co/functions/v1/web-notas-publicas';
const DIR_SSR = process.env.SSR_DIR || join(dirname(fileURLToPath(import.meta.url)), 'ssr');
const DIR_ESTATICO = process.env.STATIC_DIR || '/var/www/marcorossi-web/static';

const FRESCO_MS = 60_000; // una nota recién publicada aparece en menos de un minuto
const NO_EXISTE_MS = 20_000; // un 404 se recuerda poco: puede publicarse enseguida
const VIEJO_MS = 60 * 60_000; // si MR System no responde, se sirve lo último que hubo
const SLUG = /^[a-z0-9][a-z0-9-]{0,119}$/;

// ---------------------------------------------------------------------------
// Datos de MR System, con caché
// ---------------------------------------------------------------------------

type Guardado<T> = { valor: T; en: number; vence: number };
const cache = new Map<string, Guardado<unknown>>();

async function pedir<T>(clave: string, url: string, leer: (status: number, json: any) => { valor: T; ttl: number }): Promise<T> {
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
    console.error(`[notas] ${clave}: ${e?.message || e}`);
    throw e;
  }
}

export const listaNotas = () =>
  pedir<NotaResumen[]>('lista', ORIGEN, (_s, j) => ({ valor: Array.isArray(j?.notas) ? j.notas : [], ttl: FRESCO_MS }));

export const notaPorSlug = (slug: string) =>
  pedir<Nota | null>(`nota:${slug}`, `${ORIGEN}?slug=${encodeURIComponent(slug)}`, (status, j) =>
    status === 200 && j?.nota ? { valor: normalizar(j.nota), ttl: FRESCO_MS } : { valor: null, ttl: NO_EXISTE_MS },
  );

function normalizar(n: any): Nota {
  return {
    ...n,
    cuerpo: String(n.cuerpo ?? ''),
    faqs: Array.isArray(n.faqs) ? n.faqs.filter((f: any) => f?.q && f?.a) : [],
    fuentes: Array.isArray(n.fuentes) ? n.fuentes.filter((f: any) => f?.norma) : [],
  };
}

// ---------------------------------------------------------------------------
// HTML: misma plantilla y el mismo React que el build
// ---------------------------------------------------------------------------

type Render = (url: string, datos?: DatosIniciales) => string;
let renderizador: Promise<Render> | null = null;
const obtenerRender = () =>
  (renderizador ??= import(pathToFileURL(join(DIR_SSR, 'entry-server.mjs')).href).then((m) => m.render as Render));

let plantilla: string | null = null;
const obtenerPlantilla = () => (plantilla ??= readFileSync(join(DIR_SSR, 'plantilla.html'), 'utf8'));

const attr = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const jsonSeguro = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c');

function cambiar(html: string, patron: RegExp, nuevo: string): string {
  return patron.test(html) ? html.replace(patron, () => nuevo) : html;
}

function armarHtml(opciones: { path: string; titulo: string; descripcion: string; jsonLd: object[]; cuerpo: string; datos: DatosIniciales; tipo?: string }): string {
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

const PROVEEDOR = {
  '@type': 'LegalService',
  name: 'Marco Rossi Abogado',
  url: `${SITIO}/`,
  telephone: '+54-9-381-300-7791',
  email: 'estudio@marcorossi.com.ar',
  address: DIRECCION_SCHEMA,
  openingHoursSpecification: HORARIOS_SCHEMA,
};

function jsonLdNota(n: Nota): object[] {
  const url = `${SITIO}/notas/${n.slug}`;
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: n.titulo,
      description: n.meta_description || n.bajada || n.titulo,
      url,
      mainEntityOfPage: url,
      inLanguage: 'es-AR',
      datePublished: n.publicada_at,
      dateModified: n.updated_at || n.publicada_at,
      author: { '@type': 'Person', name: 'Marco Rossi', url: `${SITIO}/sobre-mi` },
      publisher: PROVEEDOR,
      ...(n.fuentes.length ? { citation: n.fuentes.map((f) => [f.norma, f.articulo].filter(Boolean).join(', ')) } : {}),
    },
    ...(n.faqs.length
      ? [
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: n.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
          },
        ]
      : []),
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${SITIO}/` },
        { '@type': 'ListItem', position: 2, name: 'Notas', item: `${SITIO}/notas` },
        { '@type': 'ListItem', position: 3, name: n.titulo, item: url },
      ],
    },
  ];
}

// ---------------------------------------------------------------------------
// Respuestas
// ---------------------------------------------------------------------------

function enviar(res: ServerResponse, status: number, tipo: string, cuerpo: string, cacheControl: string, soloCabeceras: boolean) {
  res.statusCode = status;
  res.setHeader('Content-Type', tipo);
  res.setHeader('Cache-Control', cacheControl);
  res.end(soloCabeceras ? undefined : cuerpo);
}

function noEncontrada(res: ServerResponse, soloCabeceras: boolean) {
  let html = '<!doctype html><title>Página no encontrada</title><h1>Página no encontrada</h1>';
  try {
    html = readFileSync(join(DIR_ESTATICO, '404.html'), 'utf8');
  } catch {
    /* sin 404.html: texto mínimo */
  }
  enviar(res, 404, 'text/html; charset=utf-8', html, 'public, max-age=0, must-revalidate', soloCabeceras);
}

const HTML = 'text/html; charset=utf-8';
const REVALIDAR = 'public, max-age=0, must-revalidate';

/** GET /notas y /notas/:slug (ruta ya sin barra final). */
export async function paginaNotas(res: ServerResponse, ruta: string, soloCabeceras: boolean): Promise<void> {
  const render = await obtenerRender();
  if (ruta === '/notas') {
    const notas = await listaNotas().catch(() => [] as NotaResumen[]);
    const datos: DatosIniciales = { notas };
    const html = armarHtml({
      path: '/notas',
      titulo: META_NOTAS.title,
      descripcion: META_NOTAS.description,
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'Notas del estudio',
          url: `${SITIO}/notas`,
          hasPart: notas.map((n) => ({ '@type': 'Article', headline: n.titulo, url: `${SITIO}/notas/${n.slug}` })),
        },
      ],
      cuerpo: render('/notas', datos),
      datos,
    });
    return enviar(res, 200, HTML, html, REVALIDAR, soloCabeceras);
  }

  const slug = ruta.slice('/notas/'.length);
  if (!SLUG.test(slug)) return noEncontrada(res, soloCabeceras);
  let nota: Nota | null = null;
  try {
    nota = await notaPorSlug(slug);
  } catch {
    return enviar(res, 503, HTML, '<!doctype html><title>Volvé en un rato</title><p>No pudimos cargar la nota. Probá de nuevo en unos minutos.</p>', 'no-store', soloCabeceras);
  }
  if (!nota) return noEncontrada(res, soloCabeceras);

  const datos: DatosIniciales = { nota };
  const html = armarHtml({
    path: `/notas/${nota.slug}`,
    titulo: nota.meta_title || `${nota.titulo} | Estudio Marco Rossi`,
    descripcion: nota.meta_description || nota.bajada || nota.titulo,
    jsonLd: jsonLdNota(nota),
    cuerpo: render(`/notas/${nota.slug}`, datos),
    datos,
    tipo: 'article',
  });
  enviar(res, 200, HTML, html, REVALIDAR, soloCabeceras);
}

/** GET /api/notas (lista) y /api/notas?slug=… (una nota) para la navegación dentro del sitio. */
export async function apiNotas(res: ServerResponse, slug: string | null): Promise<void> {
  const json = (status: number, cuerpo: unknown) =>
    enviar(res, status, 'application/json; charset=utf-8', JSON.stringify(cuerpo), 'public, max-age=60', false);
  try {
    if (!slug) return json(200, { notas: await listaNotas() });
    if (!SLUG.test(slug)) return json(404, { error: 'No existe' });
    const nota = await notaPorSlug(slug);
    return nota ? json(200, { nota }) : json(404, { error: 'No existe' });
  } catch {
    return json(503, { error: 'MR System no responde' });
  }
}

/** GET /sitemap-notas.xml */
export async function sitemapNotas(res: ServerResponse, soloCabeceras: boolean): Promise<void> {
  const notas = await listaNotas().catch(() => [] as NotaResumen[]);
  const urls = [
    `  <url>\n    <loc>${SITIO}/notas</loc>\n  </url>`,
    ...notas.map(
      (n) => `  <url>\n    <loc>${SITIO}/notas/${n.slug}</loc>\n    <lastmod>${(n.updated_at || n.publicada_at).slice(0, 10)}</lastmod>\n  </url>`,
    ),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
  enviar(res, 200, 'application/xml; charset=utf-8', xml, 'public, max-age=300', soloCabeceras);
}
