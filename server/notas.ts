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
// Lo común con las guías (caché, plantilla, respuestas) está en server/paginas.ts.

import type { ServerResponse } from 'node:http';
import { META_NOTAS } from '../src/data/notas';
import type { DatosIniciales, Nota, NotaResumen } from '../src/lib/notasTipos';
import {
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

export const listaNotas = () =>
  pedir<NotaResumen[]>('notas', ORIGEN, (_s, j) => ({ valor: Array.isArray(j?.notas) ? j.notas : [], ttl: FRESCO_MS }));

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
    return noDisponible(res, 'la nota', soloCabeceras);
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
  const json = (status: number, cuerpo: unknown) => enviarJson(res, status, cuerpo);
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
