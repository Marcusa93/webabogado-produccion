import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build, type Plugin, type ResolvedConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import { areas, areaPath } from '../src/data/areas';
import { pagesMeta, SITE_URL } from '../src/data/seo';
import { guiaPath, guiasPublicadas } from '../src/data/guias';
import { guiasIA } from '../src/data/guiasIA';
import { preguntasSellar } from '../src/data/preguntasSellar';
import { preguntasDespido } from '../src/data/preguntasDespido';
import { DIRECCION_SCHEMA, HORARIOS_SCHEMA } from '../src/data/estudio';

// La SPA sirve el mismo index.html en todas las rutas, así que Google y las redes
// verían el título y el canonical de la home en cada URL, y un <div id="root">
// vacío. Este plugin escribe un index.html por ruta con su propio <head> y con el
// HTML de la página ya renderizado (src/entry-server.tsx), para que los buscadores
// y los bots que no ejecutan JS lean el contenido. En el navegador React lo hidrata
// (src/main.tsx). También genera el sitemap con esas rutas.
//
// Sin <script> inline: la CSP del sitio (deploy/marcorossi.caddy) no los permite.

interface Route {
  path: string;
  title: string;
  description: string;
  jsonLd?: object[];
  noindex?: boolean;
  imagen?: { archivo: string; alt: string };
  /** Fecha editorial (AAAA-MM-DD); el sitemap usa la más nueva entre esta y la de git. */
  actualizada?: string;
}

const PROVIDER = {
  '@type': 'LegalService',
  name: 'Marco Rossi Abogado',
  url: `${SITE_URL}/`,
  telephone: '+54-9-381-300-7791',
  email: 'estudio@marcorossi.com.ar',
  address: DIRECCION_SCHEMA,
  openingHoursSpecification: HORARIOS_SCHEMA,
};

const escapeAttr = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const jsonLdScript = (data: object) =>
  `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

function areaRoutes(): Route[] {
  return areas.map((area) => {
    const url = `${SITE_URL}${areaPath(area.slug)}`;
    return {
      path: areaPath(area.slug),
      title: area.metaTitle,
      description: area.metaDescription,
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'Service',
          name: area.h1,
          serviceType: area.title,
          description: area.metaDescription,
          url,
          areaServed: { '@type': 'State', name: 'Tucumán' },
          provider: PROVIDER,
        },
        {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: area.faqs.map((faq) => ({
            '@type': 'Question',
            name: faq.q,
            acceptedAnswer: { '@type': 'Answer', text: faq.a },
          })),
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${SITE_URL}/` },
            { '@type': 'ListItem', position: 2, name: area.title, item: url },
          ],
        },
      ],
    };
  });
}

// Guías publicadas (src/data/guias.ts): Article + FAQPage + BreadcrumbList.
function guiaRoutes(): Route[] {
  return guiasPublicadas().map((g) => {
    const url = `${SITE_URL}${guiaPath(g.slug)}`;
    return {
      path: guiaPath(g.slug),
      title: g.metaTitle,
      description: g.metaDescription,
      actualizada: g.actualizada,
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: g.titulo,
          description: g.metaDescription,
          url,
          mainEntityOfPage: url,
          inLanguage: 'es-AR',
          dateModified: g.actualizada,
          datePublished: g.actualizada,
          author: { '@type': 'Person', name: 'Marco Rossi', url: `${SITE_URL}/sobre-mi` },
          publisher: PROVIDER,
        },
        ...(g.faqs.length
          ? [
              {
                '@context': 'https://schema.org',
                '@type': 'FAQPage',
                mainEntity: g.faqs.map((faq) => ({
                  '@type': 'Question',
                  name: faq.q,
                  acceptedAnswer: { '@type': 'Answer', text: faq.a },
                })),
              },
            ]
          : []),
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${SITE_URL}/` },
            { '@type': 'ListItem', position: 2, name: 'Guías', item: `${SITE_URL}/guias` },
            { '@type': 'ListItem', position: 3, name: g.titulo, item: url },
          ],
        },
      ],
    };
  });
}

// Preguntas frecuentes de «Sellá tu prueba», en /herramientas.
const faqSellar = () => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: preguntasSellar.map((p) => ({
    '@type': 'Question',
    name: p.q,
    acceptedAnswer: { '@type': 'Answer', text: p.a },
  })),
});

// /herramientas: «Sellá tu prueba» como aplicación web, y la ruta.
const jsonLdHerramientas = () => {
  const url = `${SITE_URL}${pagesMeta.herramientas.path}`;
  return [
    faqSellar(),
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Sellá tu prueba',
      alternateName: 'Sellado de prueba digital con fecha cierta',
      description:
        'Registra la huella digital (SHA-256) de fotos, videos, chats de WhatsApp, páginas web y archivos, con dos sellos de tiempo, y entrega un informe PDF verificable con QR. La huella se calcula en el propio dispositivo.',
      url,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'Web',
      inLanguage: 'es-AR',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'ARS' },
      featureList: [
        'Huella digital SHA-256 calculada en el propio dispositivo',
        'Dos sellos de tiempo RFC 3161 y, si se elige, un sello en Bitcoin (OpenTimestamps)',
        'Captura de páginas web con fecha y hora',
        'Informe PDF con código QR para verificar',
      ],
      provider: PROVIDER,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'Herramientas', item: url },
      ],
    },
  ];
};

// Calculadora de despido: preguntas frecuentes, ruta y la herramienta en sí.
const jsonLdDespido = () => {
  const url = `${SITE_URL}${pagesMeta.despido.path}`;
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: preguntasDespido.map((p) => ({
        '@type': 'Question',
        name: p.q,
        acceptedAnswer: { '@type': 'Answer', text: p.a },
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Calculadora de indemnización por despido',
      description: pagesMeta.despido.description,
      url,
      image: `${SITE_URL}${pagesMeta.despido.imagen.archivo}`,
      applicationCategory: 'FinanceApplication',
      operatingSystem: 'Web',
      inLanguage: 'es-AR',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'ARS' },
      featureList: [
        'Indemnización por antigüedad, preaviso e integración del mes de despido',
        'Vacaciones y aguinaldo proporcionales, rubro por rubro',
        'Reglas de la Ley 27.742 y de la reforma laboral de 2026 (Ley 27.802) según la fecha del despido',
        'Comparación con una oferta de acuerdo o con lo que ya se pagó',
        'Informe PDF descargable',
      ],
      provider: PROVIDER,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'Herramientas', item: `${SITE_URL}/herramientas` },
        { '@type': 'ListItem', position: 3, name: 'Indemnización por despido', item: url },
      ],
    },
  ];
};

// /guias existe solo si hay al menos una guía publicada.
export const prerenderRoutes = (): Route[] => [
  ...Object.values(pagesMeta)
    .filter((p) => p.path !== '/guias' || guiasPublicadas().length > 0)
    .map((p): Route =>
      p.path === pagesMeta.herramientas.path
        ? { ...p, jsonLd: jsonLdHerramientas() }
        : p.path === pagesMeta.despido.path
          ? { ...p, jsonLd: jsonLdDespido() }
          : p,
    ),
  ...areaRoutes(),
  ...guiaRoutes(),
];

function replaceTag(html: string, pattern: RegExp, replacement: string): string {
  if (!pattern.test(html)) {
    throw new Error(`[seo-prerender] No se encontró ${pattern} en index.html`);
  }
  // Con función, para que un "$" del contenido no se lea como patrón de reemplazo.
  return html.replace(pattern, () => replacement);
}

// data-prerendered le dice a src/main.tsx para qué ruta es este HTML (si no
// coincide con la URL, monta de cero en vez de hidratar).
const injectBody = (html: string, routePath: string, body: string) =>
  replaceTag(
    html,
    /<div id="root"><\/div>/,
    `<div id="root" data-prerendered="${escapeAttr(routePath)}">${body}</div>`,
  );

// Páginas que no van a Google (404, /verificar): noindex, sin canonical ni JSON-LD.
function sinIndexar(html: string): string {
  let salida = replaceTag(html, /<meta name="robots"[^>]*\/>/, '<meta name="robots" content="noindex, follow" />');
  salida = salida.replace(/<meta name="googlebot"[^>]*\/>/, '<meta name="googlebot" content="noindex, follow" />');
  salida = salida.replace(/<link rel="canonical"[^>]*\/>\n?/, '');
  return salida.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\n?/g, '');
}

type Render = (url: string) => string;
type RenderTv = () => { body: string; css: string };

// Compila src/entry-server.tsx para Node con la misma configuración que el
// cliente (alias, env, base) para que las URLs de assets y los textos coincidan,
// y lo importa. Queda en node_modules/.seo-prerender y se borra al terminar.
// Una copia va a dist-server/ssr/: el servidor de la VPS la usa para armar al
// vuelo las páginas que no salen del build (las notas de MR System). Por eso
// lleva todo adentro (noExternal): en la VPS no hay node_modules.
async function loadRenderer(config: ResolvedConfig): Promise<{ render: Render; renderTv: RenderTv; dispose: () => void }> {
  const ssrOutDir = path.join(config.root, 'node_modules', '.seo-prerender');
  await build({
    configFile: false,
    root: config.root,
    base: config.base,
    mode: config.mode,
    envDir: config.envDir,
    logLevel: 'warn',
    plugins: [react()],
    resolve: { alias: { '@': path.join(config.root, 'src') } },
    ssr: { noExternal: true, target: 'node' },
    build: {
      ssr: 'src/entry-server.tsx',
      outDir: ssrOutDir,
      emptyOutDir: true,
      copyPublicDir: false,
      minify: false,
      rollupOptions: {
        // .mjs: dentro de node_modules Node no aplica el "type": "module" del proyecto.
        output: { entryFileNames: 'entry-server.mjs', chunkFileNames: '[name]-[hash].mjs' },
      },
    },
  });

  const entry = pathToFileURL(path.join(ssrOutDir, 'entry-server.mjs')).href;
  const mod = (await import(`${entry}?t=${Date.now()}`)) as { render: Render; renderTv: RenderTv };
  return {
    render: mod.render,
    renderTv: mod.renderTv,
    dispose: () => {
      const destino = path.join(config.root, 'dist-server', 'ssr');
      fs.rmSync(destino, { recursive: true, force: true });
      fs.mkdirSync(path.dirname(destino), { recursive: true });
      fs.cpSync(ssrOutDir, destino, { recursive: true });
      fs.rmSync(ssrOutDir, { recursive: true, force: true });
    },
  };
}

function renderPage(template: string, route: Route): string {
  const url = `${SITE_URL}${route.path}`;
  const title = escapeAttr(route.title);
  const description = escapeAttr(route.description);

  let html = template;
  html = replaceTag(html, /<title>[\s\S]*?<\/title>/, `<title>${title}</title>`);
  html = replaceTag(html, /<meta name="description"[\s\S]*?\/>/, `<meta name="description" content="${description}" />`);
  html = replaceTag(html, /<link rel="canonical"[^>]*\/>/, `<link rel="canonical" href="${url}" />`);
  html = replaceTag(html, /<meta property="og:url"[^>]*\/>/, `<meta property="og:url" content="${url}" />`);
  html = replaceTag(html, /<meta property="og:title"[^>]*\/>/, `<meta property="og:title" content="${title}" />`);
  html = replaceTag(
    html,
    /<meta property="og:description"[\s\S]*?\/>/,
    `<meta property="og:description" content="${description}" />`,
  );
  html = replaceTag(html, /<meta name="twitter:url"[^>]*\/>/, `<meta name="twitter:url" content="${url}" />`);
  html = replaceTag(html, /<meta name="twitter:title"[^>]*\/>/, `<meta name="twitter:title" content="${title}" />`);
  html = replaceTag(
    html,
    /<meta name="twitter:description"[\s\S]*?\/>/,
    `<meta name="twitter:description" content="${description}" />`,
  );

  if (route.imagen) {
    const src = `${SITE_URL}${route.imagen.archivo}`;
    const alt = escapeAttr(route.imagen.alt);
    html = replaceTag(html, /<meta property="og:image" [^>]*\/>/, `<meta property="og:image" content="${src}" />`);
    html = replaceTag(html, /<meta property="og:image:alt"[^>]*\/>/, `<meta property="og:image:alt" content="${alt}" />`);
    html = replaceTag(html, /<meta name="twitter:image" [^>]*\/>/, `<meta name="twitter:image" content="${src}" />`);
    html = replaceTag(html, /<meta name="twitter:image:alt"[^>]*\/>/, `<meta name="twitter:image:alt" content="${alt}" />`);
  }

  if (route.jsonLd?.length) {
    const scripts = route.jsonLd.map(jsonLdScript).join('\n');
    html = html.replace('</head>', () => `${scripts}\n</head>`);
  }
  return html;
}

// Archivos de los que sale cada página, para fechar el sitemap con el último cambio real
// (Google deja de creerle al <lastmod> si cambia en cada deploy sin que cambie la página).
const FUENTES: Record<string, string[]> = {
  '/': ['index.html', 'src/pages/Index.tsx', 'src/components', 'src/data/estudio.ts', 'src/data/areas.ts'],
  [pagesMeta.agendar.path]: ['src/pages/Agendar.tsx'],
  [pagesMeta.herramientas.path]: [
    'src/pages/Herramientas.tsx',
    'src/components/Toolkit.tsx',
    'src/components/PreguntasSellar.tsx',
    'src/data/preguntasSellar.ts',
  ],
  [pagesMeta.despido.path]: [
    'src/pages/CalculadoraDespido.tsx',
    'src/components/despido',
    'src/lib/despido',
    'src/data/preguntasDespido.ts',
  ],
  [pagesMeta.sobreMi.path]: ['src/pages/SobreMi.tsx'],
  [pagesMeta.guias.path]: ['src/pages/Guias.tsx', 'src/data/guias.ts', 'src/data/guiasIA.ts'],
  [pagesMeta.privacidad.path]: ['src/pages/Privacidad.tsx'],
};
// Las guías para colegas (IA en el estudio) viven en su propio archivo y usan bloques propios.
const GUIAS_IA = new Set(guiasIA.map((g) => guiaPath(g.slug)));
const fuentesDe = (p: string): string[] =>
  FUENTES[p] ??
  (GUIAS_IA.has(p)
    ? ['src/data/guiasIA.ts', 'src/pages/GuiaPage.tsx', 'src/components/BloquesGuiaIA.tsx']
    : p.startsWith('/guias/')
      ? ['src/data/guias.ts', 'src/pages/GuiaPage.tsx']
      : ['src/data/areas.ts', 'src/pages/AreaPage.tsx']);

// Fecha (AAAA-MM-DD) del último commit que tocó esos archivos, u hoy si tienen cambios sin
// commitear. Sin git (o sin historia) no hay fecha y el sitemap omite <lastmod>.
function fechaGit(root: string, archivos: string[]): string | undefined {
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  try {
    // Hoy en hora local, como las fechas de git.
    if (git('status', '--porcelain', '--', ...archivos)) return new Date().toLocaleDateString('sv-SE');
    return git('log', '-1', '--format=%cs', '--', ...archivos) || undefined;
  } catch {
    return undefined;
  }
}

function renderSitemap(root: string, routes: Pick<Route, 'path' | 'actualizada'>[]): string {
  const urls = routes
    .map((r) => {
      const fechas = [r.actualizada, fechaGit(root, fuentesDe(r.path))].filter(Boolean) as string[];
      const lastmod = fechas.sort().at(-1);
      return `  <url>\n    <loc>${SITE_URL}${r.path}</loc>${lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ''}\n  </url>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

// ── Textos para asistentes de IA ───────────────────────────────────────────────
// public/llms.txt es el resumen escrito a mano. En el build se le actualiza la lista
// de guías y se arma llms-full.txt con todo el texto: herramientas y sus preguntas,
// áreas y guías, para que un asistente pueda responder y citar sin recorrer el sitio.

/** Las líneas de una sección «## titulo» de un markdown, sin el título. */
function seccionMd(md: string, titulo: string): string {
  const desde = md.indexOf(`\n## ${titulo}\n`);
  if (desde < 0) return '';
  const cuerpo = md.slice(desde + titulo.length + 5);
  const hasta = cuerpo.indexOf('\n## ');
  return (hasta < 0 ? cuerpo : cuerpo.slice(0, hasta)).trim();
}

const preguntasMd = (preguntas: { q: string; a: string }[]) =>
  preguntas.map((p) => `**${p.q}**\n${p.a}`).join('\n\n');

function listaGuiasMd(): string {
  return [
    ...guiasPublicadas().map((g) => `- [${g.titulo}](${SITE_URL}${guiaPath(g.slug)}): ${g.resumen}`),
    `- [Todas las guías](${SITE_URL}/guias)`,
    `- [Notas](${SITE_URL}/notas)`,
  ].join('\n');
}

function escribirLlms(outDir: string) {
  const archivo = path.join(outDir, 'llms.txt');
  let breve = fs.readFileSync(archivo, 'utf8');
  const guiasActual = seccionMd(breve, 'Guías');
  if (guiasActual) breve = breve.replace(guiasActual, listaGuiasMd());
  fs.writeFileSync(archivo, breve);

  const encabezado = breve.slice(0, breve.indexOf('\n## ')).trim();
  const partes: string[] = [
    encabezado,
    `Este archivo junta el texto del sitio para asistentes de IA. Versión breve: ${SITE_URL}/llms.txt`,
    `## Herramientas gratuitas\n\n${seccionMd(breve, 'Herramientas gratuitas')}`,
    `### Preguntas frecuentes: calculadora de indemnización por despido\n\n${SITE_URL}${pagesMeta.despido.path}\n\n${preguntasMd(preguntasDespido)}`,
    `### Preguntas frecuentes: Sellá tu prueba\n\n${SITE_URL}${pagesMeta.herramientas.path}\n\n${preguntasMd(preguntasSellar)}`,
    '## Áreas',
    ...areas.map((a) =>
      [
        `### ${a.title}`,
        `${SITE_URL}${areaPath(a.slug)}`,
        a.summary,
        ...a.intro,
        `Casos frecuentes:\n${a.cases.map((c) => `- ${c}`).join('\n')}`,
        a.faqs.length ? `Preguntas frecuentes:\n\n${preguntasMd(a.faqs)}` : '',
      ]
        .filter(Boolean)
        .join('\n\n'),
    ),
    '## Guías',
    ...guiasPublicadas().map((g) =>
      [
        `### ${g.titulo}`,
        `${SITE_URL}${guiaPath(g.slug)} · Actualizada el ${g.actualizada}`,
        g.resumen,
        ...g.secciones.map((s) =>
          [
            `#### ${s.titulo}`,
            ...s.parrafos,
            s.lista ? s.lista.map((l) => `- ${l}`).join('\n') : '',
            s.calculadora ? `${s.calculadora.texto} ${SITE_URL}${pagesMeta.despido.path}` : '',
            s.sellar ? `${s.sellar.texto} ${SITE_URL}${pagesMeta.herramientas.path}` : '',
          ]
            .filter(Boolean)
            .join('\n\n'),
        ),
        g.faqs.length ? `#### Preguntas frecuentes\n\n${preguntasMd(g.faqs)}` : '',
      ]
        .filter(Boolean)
        .join('\n\n'),
    ),
    `## Contacto\n\n${seccionMd(breve, 'Contacto')}`,
  ];
  fs.writeFileSync(path.join(outDir, 'llms-full.txt'), `${partes.join('\n\n')}\n`);
}

// /tv (el televisor de la oficina): documento propio, sin el JS de la SPA. El navegador del televisor es un
// Chromium viejo que no corre el bundle moderno y mostraba la pantalla en blanco. Lleva las diapositivas ya
// armadas, su CSS (inline: la CSP permite estilos inline, no scripts) y public/tv/tv.js en ES5.
function escribirTv(outDir: string, renderTv: RenderTv) {
  const { body, css } = renderTv();
  const fuente = fs.readdirSync(path.join(outDir, 'assets')).find((f) => /^montserrat-latin-wght-normal-.*\.woff2$/.test(f));
  const fontFace = fuente
    ? `@font-face { font-family: 'Montserrat Variable'; font-style: normal; font-weight: 100 900; font-display: swap; src: url('/assets/${fuente}') format('woff2'); }\n`
    : '';
  const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta name="robots" content="noindex, follow" />
<title>Estudio Jurídico Marco Rossi</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<style>${fontFace}${css}</style>
</head>
<body>
${body}
<script src="/tv/tv.js"></script>
</body>
</html>
`;
  fs.mkdirSync(path.join(outDir, 'tv'), { recursive: true });
  fs.writeFileSync(path.join(outDir, 'tv', 'index.html'), html);
}

export function seoPrerender(): Plugin {
  let resolvedConfig: ResolvedConfig;
  let outDir = 'dist';

  return {
    name: 'seo-prerender',
    apply: 'build',
    configResolved(config) {
      resolvedConfig = config;
      outDir = path.resolve(config.root, config.build.outDir);
    },
    async closeBundle() {
      const template = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8');
      const routes = prerenderRoutes();
      const { render, renderTv, dispose } = await loadRenderer(resolvedConfig);

      try {
        // La home usa el <head> de index.html tal cual; solo le falta el contenido.
        fs.writeFileSync(path.join(outDir, 'index.html'), injectBody(template, '/', render('/')));

        for (const route of routes) {
          const dir = path.join(outDir, route.path);
          fs.mkdirSync(dir, { recursive: true });
          let html = renderPage(template, route);
          if (route.noindex) html = sinIndexar(html);
          fs.writeFileSync(path.join(dir, 'index.html'), injectBody(html, route.path, render(route.path)));
        }

        escribirTv(outDir, renderTv);

        fs.writeFileSync(path.join(outDir, 'sitemap.xml'), renderSitemap(resolvedConfig.root, [{ path: '/' }, ...routes.filter((r) => !r.noindex)]));
        escribirLlms(outDir);

        // Página que Caddy devuelve con estado 404 para cualquier ruta inexistente.
        // La SPA monta igual y el router muestra NotFound; noindex para que no la indexen.
        let notFound = renderPage(template, {
          path: '/404',
          title: 'Página no encontrada — Estudio Dr. Marco Rossi',
          description: 'La página que buscás no existe o cambió de lugar.',
        });
        notFound = sinIndexar(notFound);
        notFound = injectBody(notFound, '/404', render('/404'));
        fs.writeFileSync(path.join(outDir, '404.html'), notFound);
      } finally {
        dispose();
      }
      // Después de dispose (que reemplaza dist-server/ssr): plantilla limpia, sin el
      // contenido de la home, para las páginas que el servidor arma al vuelo.
      fs.writeFileSync(path.join(resolvedConfig.root, 'dist-server', 'ssr', 'plantilla.html'), template);
    },
  };
}
