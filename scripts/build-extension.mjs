// Arma la extensión de Chrome «Sellá tu prueba» (extension/) en dist-extension/
// y el .zip que se sube a la Chrome Web Store (dist-extension.zip).
//
//   npm run build:extension
//
// El panel usa el mismo generador de informes PDF que la web
// (src/lib/informeIntegridad.ts), así los dos informes son iguales.

import { build } from 'esbuild';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { zipSync } from 'fflate';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const SALIDA = 'dist-extension';
await rm(SALIDA, { recursive: true, force: true });
await mkdir(SALIDA, { recursive: true });

await build({
  entryPoints: { fondo: 'extension/src/fondo.ts', panel: 'extension/src/panel.ts' },
  bundle: true,
  format: 'esm',
  target: 'chrome116',
  outdir: SALIDA,
  tsconfig: 'extension/tsconfig.json',
  minify: true,
  legalComments: 'none',
  logLevel: 'warning',
});

await cp('extension/manifest.json', join(SALIDA, 'manifest.json'));
await cp('extension/panel.html', join(SALIDA, 'panel.html'));
await cp('extension/panel.css', join(SALIDA, 'panel.css'));
await cp('extension/iconos', join(SALIDA, 'iconos'), { recursive: true });
await mkdir(join(SALIDA, 'informe'), { recursive: true });
await cp('public/informe/logo-mr.png', join(SALIDA, 'informe/logo-mr.png'));
await mkdir(join(SALIDA, 'fuentes'), { recursive: true });
await cp(
  'node_modules/@fontsource-variable/montserrat/files/montserrat-latin-wght-normal.woff2',
  join(SALIDA, 'fuentes/montserrat.woff2'),
);

// El .zip para la Chrome Web Store: los archivos en la raíz, sin carpeta.
const archivos = {};
const recorrer = (dir) => {
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) recorrer(ruta);
    else archivos[relative(SALIDA, ruta)] = new Uint8Array(readFileSync(ruta));
  }
};
recorrer(SALIDA);
await writeFile('dist-extension.zip', zipSync(archivos, { level: 9 }));
const version = JSON.parse(await readFile('extension/manifest.json', 'utf8')).version;
console.log(`extensión ${version}: ${Object.keys(archivos).length} archivos en ${SALIDA}/ y dist-extension.zip`);
