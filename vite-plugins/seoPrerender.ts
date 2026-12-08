import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build, type Plugin, type ResolvedConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import { areas, areaPath } from '../src/data/areas';
import { pagesMeta, SITE_URL } from '../src/data/seo';
import { guiaPath, guiasPublicadas } from '../src/data/guias';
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
      url,
      applicationCategory: 'FinanceApplication',
      operatingSystem: 'Web',
      inLanguage: 'es-AR',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'ARS' },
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
        ? { ...p, jsonLd: [faqSellar()] }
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

// Compila src/entry-server.tsx para Node con la misma configuración que el
// cliente (alias, env, base) para que las URLs de assets y los textos coincidan,
// y lo importa. Queda en node_modules/.seo-prerender y se borra al terminar.
// Una copia va a dist-server/ssr/: el servidor de la VPS la usa para armar al
// vuelo las páginas que no salen del build (las notas de MR System). Por eso
// lleva todo adentro (noExternal): en la VPS no hay node_modules.
async function loadRenderer(config: ResolvedConfig): Promise<{ render: Render; dispose: () => void }> {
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
  const mod = (await import(`${entry}?t=${Date.now()}`)) as { render: Render };
  return {
    render: mod.render,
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

function renderSitemap(paths: string[]): string {
  const lastmod = new Date().toISOString().slice(0, 10);
  const urls = paths
    .map((p) => `  <url>\n    <loc>${SITE_URL}${p}</loc>\n    <lastmod>${lastmod}</lastmod>\n  </url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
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
      const { render, dispose } = await loadRenderer(resolvedConfig);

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

        fs.writeFileSync(path.join(outDir, 'sitemap.xml'), renderSitemap(['/', ...routes.filter((r) => !r.noindex).map((r) => r.path)]));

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
