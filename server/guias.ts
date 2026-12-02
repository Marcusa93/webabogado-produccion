// /guias y /guias/:slug: las guías para descargar que arma MR System y Marco
// aprueba por Telegram, junto a las escritas a mano (src/data/guias.ts). Las de
// MR System se publican cuando él toca "Publicar", así que no pueden salir del
// build: mismo camino que las notas (server/notas.ts). Este módulo las pide a MR
// System, las renderiza con el mismo React del sitio sobre la plantilla limpia y
// deja los datos en la página para que el navegador hidrate sin volver a pedirlos.
//
// Reglas:
//   - Si un slug existe en las dos (una guía escrita a mano y publicada), gana la
//     escrita a mano: se sirve el HTML que pre-renderizó el build.
//   - Si MR System no responde, /guias sigue mostrando las escritas a mano.
//
// También sirve /api/guias (para cuando se entra navegando dentro del sitio) y
// /sitemap-guias.xml (lo anuncia public/robots.txt; las escritas a mano ya
// están en el sitemap.xml del build).

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ServerResponse } from 'node:http';
import { guiaPath, guiasPublicadas } from '../src/data/guias';
import { pagesMeta } from '../src/data/seo';
import type { GuiaCompleta, GuiaResumen, PaginaGuia, PublicoGuia } from '../src/lib/guiasTipos';
import type { DatosIniciales } from '../src/lib/notasTipos';
import {
  DIR_ESTATICO,
  FRESCO_MS,
  HTML,
  NO_EXISTE_MS,
  ORIGEN,
  PROVEEDOR,
  REVALIDAR,
  SITIO,
  SLUG,
  armarHtml,
  enviar,
  enviarJson,
  noDisponible,
  noEncontrada,
  obtenerRender,
  pedir,
} from './paginas';

// ---------------------------------------------------------------------------
// Datos de MR System (con caché: server/paginas.ts)
// ---------------------------------------------------------------------------

/** Slugs de las guías escritas a mano y publicadas: esas ganan siempre. */
const slugsEstaticos = () => new Set(guiasPublicadas().map((g) => g.slug));

export const listaGuias = () =>
  pedir<GuiaResumen[]>(`guias`, `${ORIGEN}?guias=1`, (_s, j) => ({
    valor: lista(j?.guias).map(normalizarResumen).filter((g): g is GuiaResumen => !!g),
    ttl: FRESCO_MS,
  }));

export const guiaPorSlug = (slug: string) =>
  pedir<GuiaCompleta | null>(`guia:${slug}`, `${ORIGEN}?guia=${encodeURIComponent(slug)}`, (status, j) => {
    const guia = status === 200 && j?.guia ? normalizarGuia(j.guia) : null;
    return guia ? { valor: guia, ttl: FRESCO_MS } : { valor: null, ttl: NO_EXISTE_MS };
  });

/** Las de MR System que no chocan con una escrita a mano. */
async function guiasDinamicas(): Promise<GuiaResumen[]> {
  const estaticos = slugsEstaticos();
  return (await listaGuias()).filter((g) => !estaticos.has(g.slug));
}

// El contrato todavía puede cambiar: todo lo que llega se revisa antes de usarlo.
const texto = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const textoONulo = (v: unknown) => texto(v) || null;
/** Un objeto JSON que llegó de afuera: cada campo se lee con texto(), lista() o urlSegura(). */
type Crudo = Record<string, unknown>;
const objeto = (v: unknown): Crudo | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Crudo) : null);
const lista = (v: unknown): Crudo[] => (Array.isArray(v) ? v.map(objeto).filter((x): x is Crudo => !!x) : []);
/** Solo http(s): nada de javascript: ni data: en un href o un src. */
const urlSegura = (v: unknown) => (typeof v === 'string' && /^https?:\/\/\S+$/i.test(v.trim()) ? v.trim() : null);

function normalizarResumen(v: unknown): GuiaResumen | null {
  const g = objeto(v);
  if (!g) return null;
  const slug = texto(g.slug);
  const titulo = texto(g.titulo);
  if (!SLUG.test(slug) || !titulo) return null;
  const publicada = texto(g.publicada_at);
  return {
    slug,
    titulo,
    bajada: texto(g.bajada),
    publico: (g.publico === 'colegas' ? 'colegas' : 'clientes') as PublicoGuia,
    area: textoONulo(g.area),
    palabra_clave: texto(g.palabra_clave),
    portada_url: urlSegura(g.portada_url),
    publicada_at: publicada,
    updated_at: texto(g.updated_at) || publicada,
    meta_title: textoONulo(g.meta_title),
    meta_description: textoONulo(g.meta_description),
  };
}

function normalizarPagina(p: Crudo): PaginaGuia | null {
  const titulo = texto(p.titulo);
  if (!titulo) return null;
  switch (p.tipo) {
    case 'problema': {
      const t = texto(p.texto);
      const d = objeto(p.dato);
      const dato = d && texto(d.cifra) && texto(d.texto) ? { cifra: texto(d.cifra), texto: texto(d.texto) } : null;
      return t ? { tipo: 'problema', titulo, texto: t, dato } : null;
    }
    case 'pasos': {
      const pasos = lista(p.pasos)
        .map((x) => ({ titulo: texto(x.titulo), texto: texto(x.texto), plazo: textoONulo(x.plazo) }))
        .filter((x) => x.titulo || x.texto);
      return pasos.length ? { tipo: 'pasos', titulo, pasos } : null;
    }
    case 'linea_tiempo': {
      const hitos = lista(p.hitos)
        .map((x) => ({ cuando: texto(x.cuando), que: texto(x.que) }))
        .filter((x) => x.cuando && x.que);
      return hitos.length ? { tipo: 'linea_tiempo', titulo, hitos } : null;
    }
    case 'ejemplo': {
      const e = { situacion: texto(p.situacion), que_se_hizo: texto(p.que_se_hizo), resultado: texto(p.resultado) };
      return e.situacion || e.que_se_hizo || e.resultado ? { tipo: 'ejemplo', titulo, ...e } : null;
    }
    case 'checklist': {
      const items = lista(p.items)
        .map((x) => ({ texto: texto(x.texto), bien: x.bien !== false }))
        .filter((x) => x.texto);
      return items.length ? { tipo: 'checklist', titulo, items } : null;
    }
    case 'comparativa': {
      const columnas = Array.isArray(p.columnas) ? p.columnas.map(texto) : [];
      const filas = lista(p.filas)
        .map((x) => ({ aspecto: texto(x.aspecto), a: texto(x.a), b: texto(x.b) }))
        .filter((x) => x.aspecto && (x.a || x.b));
      return columnas.length === 2 && filas.length ? { tipo: 'comparativa', titulo, columnas: [columnas[0], columnas[1]] as [string, string], filas } : null;
    }
    case 'modelo': {
      // El modelo conserva los saltos de línea.
      const t = typeof p.texto === 'string' ? p.texto.replace(/\r\n?/g, '\n').trim() : '';
      return t ? { tipo: 'modelo', titulo, intro: texto(p.intro), texto: t } : null;
    }
    case 'normas': {
      const items = lista(p.items)
        .map((x) => ({ norma: texto(x.norma), articulo: textoONulo(x.articulo), que_dice: texto(x.que_dice) }))
        .filter((x) => x.norma);
      return items.length ? { tipo: 'normas', titulo, items } : null;
    }
    default:
      return null; // un tipo nuevo que la web todavía no sabe mostrar
  }
}

function normalizarGuia(v: unknown): GuiaCompleta | null {
  const g = objeto(v);
  const resumen = normalizarResumen(g);
  if (!g || !resumen) return null;
  return {
    ...resumen,
    para_quien: texto(g.para_quien),
    paginas: lista(g.paginas).map(normalizarPagina).filter((p): p is PaginaGuia => !!p),
    imagenes: (Array.isArray(g.imagenes) ? g.imagenes : []).map(urlSegura).filter((u): u is string => !!u),
    pdf_url: urlSegura(g.pdf_url),
    fuentes: lista(g.fuentes)
      .map((f) => ({ norma: texto(f.norma), articulo: textoONulo(f.articulo) }))
      .filter((f) => f.norma),
  };
}

// ---------------------------------------------------------------------------
// SEO
// ---------------------------------------------------------------------------

const tituloGuia = (g: GuiaResumen) => g.meta_title || `${g.titulo} | Estudio Marco Rossi`;
const descripcionGuia = (g: GuiaResumen) => g.meta_description || g.bajada || g.titulo;

function jsonLdGuia(g: GuiaCompleta): object[] {
  const url = `${SITIO}${guiaPath(g.slug)}`;
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: g.titulo,
      description: descripcionGuia(g),
      url,
      mainEntityOfPage: url,
      inLanguage: 'es-AR',
      ...(g.portada_url ? { image: g.portada_url } : {}),
      ...(g.publicada_at ? { datePublished: g.publicada_at, dateModified: g.updated_at || g.publicada_at } : {}),
      author: { '@type': 'Person', name: 'Marco Rossi', url: `${SITIO}/sobre-mi` },
      publisher: PROVEEDOR,
      ...(g.fuentes.length ? { citation: g.fuentes.map((f) => [f.norma, f.articulo].filter(Boolean).join(', ')) } : {}),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${SITIO}/` },
        { '@type': 'ListItem', position: 2, name: 'Guías', item: `${SITIO}/guias` },
        { '@type': 'ListItem', position: 3, name: g.titulo, item: url },
      ],
    },
  ];
}

// ---------------------------------------------------------------------------
// Respuestas
// ---------------------------------------------------------------------------

/** GET /guias y /guias/:slug (ruta ya sin barra final). */
export async function paginaGuias(res: ServerResponse, ruta: string, soloCabeceras: boolean): Promise<void> {
  const render = await obtenerRender();
  if (ruta === '/guias') {
    const estaticas = guiasPublicadas();
    let dinamicas: GuiaResumen[] = [];
    let fallo = false;
    try {
      dinamicas = await guiasDinamicas();
    } catch {
      fallo = true; // se sigue con las escritas a mano
    }
    // Sin ninguna guía, la sección no existe (como antes de MR System).
    if (!estaticas.length && !dinamicas.length) {
      return fallo ? noDisponible(res, 'las guías', soloCabeceras) : noEncontrada(res, soloCabeceras);
    }

    const datos: DatosIniciales = { guias: dinamicas };
    const html = armarHtml({
      path: '/guias',
      titulo: pagesMeta.guias.title,
      descripcion: pagesMeta.guias.description,
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'Guías prácticas',
          url: `${SITIO}/guias`,
          hasPart: [
            ...estaticas.map((g) => ({ '@type': 'Article', headline: g.titulo, url: `${SITIO}${guiaPath(g.slug)}` })),
            ...dinamicas.map((g) => ({ '@type': 'Article', headline: g.titulo, url: `${SITIO}${guiaPath(g.slug)}` })),
          ],
        },
      ],
      cuerpo: render('/guias', datos),
      datos,
    });
    return enviar(res, 200, HTML, html, REVALIDAR, soloCabeceras);
  }

  const slug = ruta.slice('/guias/'.length);
  if (!SLUG.test(slug)) return noEncontrada(res, soloCabeceras);

  // Escrita a mano: el HTML que pre-renderizó el build (head, JSON-LD y contenido).
  const estatica = guiasPublicadas().find((g) => g.slug === slug);
  if (estatica) {
    try {
      return enviar(res, 200, HTML, readFileSync(join(DIR_ESTATICO, 'guias', slug, 'index.html'), 'utf8'), REVALIDAR, soloCabeceras);
    } catch {
      // Sin el archivo del build (no debería pasar): se arma igual, sin JSON-LD.
      const html = armarHtml({
        path: guiaPath(slug),
        titulo: estatica.metaTitle,
        descripcion: estatica.metaDescription,
        jsonLd: [],
        cuerpo: render(guiaPath(slug), {}),
        datos: {},
        tipo: 'article',
      });
      return enviar(res, 200, HTML, html, REVALIDAR, soloCabeceras);
    }
  }

  let guia: GuiaCompleta | null = null;
  try {
    guia = await guiaPorSlug(slug);
  } catch {
    return noDisponible(res, 'la guía', soloCabeceras);
  }
  if (!guia) return noEncontrada(res, soloCabeceras);

  const datos: DatosIniciales = { guia };
  const html = armarHtml({
    path: guiaPath(guia.slug),
    titulo: tituloGuia(guia),
    descripcion: descripcionGuia(guia),
    jsonLd: jsonLdGuia(guia),
    cuerpo: render(guiaPath(guia.slug), datos),
    datos,
    tipo: 'article',
    ...(guia.portada_url ? { imagen: { url: guia.portada_url, alt: `Portada de la guía «${guia.titulo}»`, ancho: 1080, alto: 1350 } } : {}),
  });
  enviar(res, 200, HTML, html, REVALIDAR, soloCabeceras);
}

/** GET /api/guias (lista) y /api/guias?slug=… (una guía) para la navegación dentro del sitio. */
export async function apiGuias(res: ServerResponse, slug: string | null): Promise<void> {
  try {
    if (!slug) return enviarJson(res, 200, { guias: await guiasDinamicas() });
    if (!SLUG.test(slug) || slugsEstaticos().has(slug)) return enviarJson(res, 404, { error: 'No existe' });
    const guia = await guiaPorSlug(slug);
    return guia ? enviarJson(res, 200, { guia }) : enviarJson(res, 404, { error: 'No existe' });
  } catch {
    return enviarJson(res, 503, { error: 'MR System no responde' });
  }
}

/** GET /sitemap-guias.xml: las de MR System (las escritas a mano están en sitemap.xml). */
export async function sitemapGuias(res: ServerResponse, soloCabeceras: boolean): Promise<void> {
  const dinamicas = await guiasDinamicas().catch(() => [] as GuiaResumen[]);
  // /guias ya está en sitemap.xml cuando hay alguna escrita a mano publicada.
  const conListado = dinamicas.length > 0 && guiasPublicadas().length === 0;
  const urls = [
    ...(conListado ? [`  <url>\n    <loc>${SITIO}/guias</loc>\n  </url>`] : []),
    ...dinamicas.map((g) => {
      const fecha = (g.updated_at || g.publicada_at).slice(0, 10);
      return `  <url>\n    <loc>${SITIO}${guiaPath(g.slug)}</loc>${/^\d{4}-\d{2}-\d{2}$/.test(fecha) ? `\n    <lastmod>${fecha}</lastmod>` : ''}\n  </url>`;
    }),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
  enviar(res, 200, 'application/xml; charset=utf-8', xml, 'public, max-age=300', soloCabeceras);
}
