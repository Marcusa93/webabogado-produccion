#!/usr/bin/env node
// Avisa por IndexNow (Bing, Yandex, Seznam, Naver y los que se sumen) qué páginas
// cambiaron, para que las vuelvan a leer en horas y no en semanas. Bing alimenta la
// búsqueda de ChatGPT y de Copilot. Google no usa IndexNow: a Google le llega el
// sitemap desde Search Console.
//
//   npm run avisar-buscadores                    # las páginas del sitemap con fecha de hoy
//   npm run avisar-buscadores -- --desde <xml>   # las nuevas o con otra fecha que en ese sitemap
//   npm run avisar-buscadores -- --todas         # todo el sitemap
//   npm run avisar-buscadores -- /herramientas   # esas rutas
//
// Lee dist/sitemap.xml: correrlo después del build y del deploy. deploy-vps.sh baja el
// sitemap publicado antes de subir y al final corre --desde con esa copia, así se avisa
// lo que cambió aunque el commit sea de otro día. La clave es pública a propósito: public/<clave>.txt, publicado en la raíz
// del sitio, prueba que el aviso viene del dueño del dominio.
import fs from 'node:fs';
import path from 'node:path';

const SITIO = 'https://www.marcorossi.com.ar';
const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

const clave = fs
  .readdirSync(path.join(raiz, 'public'))
  .map((f) => /^([0-9a-f]{32})\.txt$/.exec(f)?.[1])
  .find(Boolean);
if (!clave) throw new Error('Falta public/<clave>.txt con la clave de IndexNow.');

const sitemap = fs.readFileSync(path.join(raiz, 'dist', 'sitemap.xml'), 'utf8');
const leerSitemap = (xml) =>
  [...xml.matchAll(/<loc>([^<]+)<\/loc>(?:\s*<lastmod>([^<]+)<\/lastmod>)?/g)].map((m) => ({ url: m[1], lastmod: m[2] }));
const entradas = leerSitemap(sitemap);

const args = process.argv.slice(2);
const iDesde = args.indexOf('--desde');
const archivoAnterior = iDesde >= 0 ? args[iDesde + 1] : undefined;
const hoy = new Date().toLocaleDateString('sv-SE'); // AAAA-MM-DD, hora local

let urls;
if (args.includes('--todas')) {
  urls = entradas.map((e) => e.url);
} else if (archivoAnterior && fs.existsSync(archivoAnterior)) {
  const antes = new Map(leerSitemap(fs.readFileSync(archivoAnterior, 'utf8')).map((e) => [e.url, e.lastmod]));
  urls = entradas.filter((e) => !antes.has(e.url) || antes.get(e.url) !== e.lastmod).map((e) => e.url);
} else if (args.length && !archivoAnterior) {
  urls = args.map((r) => (r.startsWith('http') ? r : `${SITIO}${r.startsWith('/') ? r : `/${r}`}`));
} else {
  urls = entradas.filter((e) => e.lastmod === hoy).map((e) => e.url);
}

if (!urls.length) {
  console.log('IndexNow: ninguna página del sitemap cambió; no hay nada que avisar.');
  process.exit(0);
}

// La clave tiene que estar publicada; si no, IndexNow responde 403.
const publicada = await fetch(`${SITIO}/${clave}.txt`, { cache: 'no-store' })
  .then((r) => (r.ok ? r.text() : ''))
  .catch(() => '');
if (publicada.trim() !== clave) {
  console.error(`IndexNow: ${SITIO}/${clave}.txt todavía no está publicada. Publicar el sitio y volver a correr.`);
  process.exit(1);
}

const respuesta = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({
    host: new URL(SITIO).host,
    key: clave,
    keyLocation: `${SITIO}/${clave}.txt`,
    urlList: urls,
  }),
});

if (respuesta.status === 200 || respuesta.status === 202) {
  console.log(`IndexNow: avisadas ${urls.length} páginas (HTTP ${respuesta.status}).`);
  for (const u of urls) console.log(`  · ${u.replace(SITIO, '') || '/'}`);
} else {
  console.error(`IndexNow respondió HTTP ${respuesta.status}: ${(await respuesta.text()).slice(0, 300)}`);
  process.exit(1);
}
