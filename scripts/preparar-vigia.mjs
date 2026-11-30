// Prepara los datos que el vigía necesita en la VPS (lo corre deploy-vps.sh después del build):
//   dist-vigia/manifiesto.json  huella sha256 de cada archivo publicado, para detectar
//                               cambios que no vinieron de un deploy
//   dist-vigia/enlaces.json     links a otros sitios que aparecen en el código (prensa,
//                               libros, redes), para avisar si alguno se cae

import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const raiz = new URL('..', import.meta.url).pathname;
const salida = join(raiz, 'dist-vigia');
mkdirSync(salida, { recursive: true });

function archivos(dir, filtro = () => true) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const ruta = join(dir, e.name);
    if (e.isDirectory()) return archivos(ruta, filtro);
    return e.isFile() && filtro(ruta) ? [ruta] : [];
  });
}

const sha256 = (ruta) => createHash('sha256').update(readFileSync(ruta)).digest('hex');

// --- Manifiesto -------------------------------------------------------------------------------
const dist = join(raiz, 'dist');
const manifiesto = { generado: Date.now(), archivos: {} };
for (const ruta of archivos(dist)) manifiesto.archivos[`static/${relative(dist, ruta)}`] = sha256(ruta);
const distServer = join(raiz, 'dist-server');
for (const ruta of archivos(distServer)) manifiesto.archivos[`server/${relative(distServer, ruta)}`] = sha256(ruta);
writeFileSync(join(salida, 'manifiesto.json'), JSON.stringify(manifiesto));

// --- Links externos ---------------------------------------------------------------------------
// Servicios, APIs y documentación no son "links" para el visitante: no se revisan.
const NO_REVISAR =
  /(^|\.)(marcorossi\.com\.ar|schema\.org|w3\.org|cal\.com|googletagmanager\.com|google-analytics\.com|clarity\.ms|embedsocial\.com|api\.telegram\.org|youtube-nocookie\.com|img\.youtube\.com|fonts\.googleapis\.com|fonts\.gstatic\.com|wa\.me|example\.com|localhost|supabase\.co|github\.com|google\.com)$/;
const enlaces = new Set();
for (const ruta of archivos(join(raiz, 'src'), (r) => /\.(ts|tsx)$/.test(r))) {
  for (const [url] of readFileSync(ruta, 'utf8').matchAll(/https:\/\/[a-z0-9.-]+\.[a-z]{2,}[^\s"'`<>)\\]*/gi)) {
    let host;
    try {
      host = new URL(url).hostname;
    } catch {
      continue;
    }
    if (!NO_REVISAR.test(host) && !url.includes('${')) enlaces.add(url.replace(/[.,;]+$/, ''));
  }
}
writeFileSync(join(salida, 'enlaces.json'), JSON.stringify([...enlaces].sort(), null, 1));

console.log(`vigía: manifiesto de ${Object.keys(manifiesto.archivos).length} archivos, ${enlaces.size} links externos`);
