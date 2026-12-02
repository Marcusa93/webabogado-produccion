// Panel lateral de la extensión «Sellá tu prueba».
//
// La persona va capturando lo que ve en la pestaña (con SU sesión iniciada:
// Facebook, Instagram, el mail…), y al final se arma un paquete .zip con las
// capturas en PNG, cada página guardada en MHTML, datos.json y LEEME.txt. Se
// calcula su huella acá, se manda SOLO la huella a /api/informes para los dos
// sellos de tiempo y el registro (tipo «web»), y se descargan el .zip y el
// informe PDF (el mismo generador que la web, src/lib/informeIntegridad.ts).
// Nada de lo capturado sale de la computadora.

import { strToU8, zipSync, type Zippable } from 'fflate';
import { huella, todasLasHuellas } from '@/lib/huellas';
import { vistaParaInforme } from '@/lib/vistaImagen';
import { descargarTsr, urlDeVerificacion, type Registro, type Sello } from '@/lib/registro';
import { DECLARACION_VACIA } from '@/lib/declaracion';
import { generarInformeNavegador, type CapturaNavegador } from '@/lib/informeIntegridad';

const API = 'https://www.marcorossi.com.ar/api/informes';
const ZONA = 'America/Argentina/Tucuman';

interface Captura extends Omit<CapturaNavegador, 'archivo' | 'vista'> {
  png: Uint8Array<ArrayBuffer>;
}
interface Pagina {
  url: string;
  hora: string;
  sha256: string;
  bytes: number;
  contenido: Uint8Array<ArrayBuffer>;
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const params = new URLSearchParams(location.search);
const tabId = Number(params.get('tab'));

let capturas: Captura[] = [];
let paginas: Pagina[] = [];
let ocupado = false;
let ultimo: { zip: Uint8Array<ArrayBuffer>; pdf: Blob; base: string; sellos: Sello[] } | null = null;

// --- Utilidades ------------------------------------------------------------------------------

function desdeDataUrl(dataUrl: string): Uint8Array<ArrayBuffer> {
  const binario = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
  const bytes = new Uint8Array(new ArrayBuffer(binario.length));
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

function bajar(datos: Blob, nombre: string) {
  const url = URL.createObjectURL(datos);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-AR', { timeZone: ZONA, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
const dos = (n: number) => String(n).padStart(2, '0');

function mensajeDe(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  if (/activeTab|permission|Cannot access|cannot be scripted|Missing host permission/i.test(m)) {
    return 'La extensión no tiene permiso sobre esta pestaña (pasa cuando la página cambia). Tocá el ícono de la extensión o usá Alt+Shift+S para volver a habilitarla.';
  }
  if (/chrome:\/\/|edge:\/\/|extensions gallery|Web Store/i.test(m)) return 'Esta pestaña no se puede capturar (solo páginas web).';
  if (/MAX_CAPTURE_VISIBLE_TAB_CALLS_PER_SECOND/.test(m)) return 'Muy rápido: esperá un segundo y volvé a capturar.';
  return m || 'No se pudo capturar.';
}

function mostrarError(texto = '') {
  const e = $('error');
  e.textContent = texto;
  e.hidden = !texto;
}

function estado(texto = '') {
  const e = $('estado');
  e.textContent = texto;
  e.hidden = !texto;
}

// --- Pestaña -----------------------------------------------------------------------------------

async function mostrarPestana() {
  if (!Number.isFinite(tabId) || tabId <= 0) {
    $('sin-pestana').hidden = false;
    $('pestana').hidden = true;
    ($('capturar') as HTMLButtonElement).disabled = true;
    return;
  }
  try {
    const tab = await chrome.tabs.get(tabId);
    $('titulo').textContent = tab.title || 'Sin título';
    $('url').textContent = tab.url || '';
  } catch {
    $('titulo').textContent = 'La pestaña se cerró';
    ($('capturar') as HTMLButtonElement).disabled = true;
  }
}

chrome.tabs.onUpdated.addListener((id, cambio) => {
  if (id === tabId && (cambio.title || cambio.url)) void mostrarPestana();
});

// --- Capturar ----------------------------------------------------------------------------------

async function capturar() {
  if (ocupado || !Number.isFinite(tabId)) return;
  ocupado = true;
  mostrarError();
  const boton = $('capturar') as HTMLButtonElement;
  boton.disabled = true;
  boton.textContent = 'Capturando…';
  try {
    const tab = await chrome.tabs.get(tabId);
    if (!tab.url || !/^https?:/.test(tab.url)) throw new Error('chrome://');
    const [{ result: info }] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => ({
        url: location.href,
        titulo: document.title,
        desplazamiento: Math.round(window.scrollY),
        altoPagina: Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight ?? 0),
        ventana: `${window.innerWidth}×${window.innerHeight}`,
      }),
    });
    if (!info) throw new Error('No se pudo leer la página.');
    const png = desdeDataUrl(await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' }));
    const momento = new Date().toISOString();
    capturas.push({ ...info, hora: momento, sha256: await huella('SHA-256', png), bytes: png.length, png });

    // La página entera (con su código e imágenes), una vez por dirección.
    if (!paginas.some((p) => p.url === info.url)) {
      try {
        const blob = await chrome.pageCapture.saveAsMHTML({ tabId });
        if (blob) {
          const contenido = new Uint8Array(await blob.arrayBuffer());
          paginas.push({ url: info.url, hora: momento, sha256: await huella('SHA-256', contenido), bytes: contenido.length, contenido });
        }
      } catch {
        /* sin MHTML: quedan las capturas */
      }
    }
    dibujar();
  } catch (e) {
    mostrarError(mensajeDe(e));
  } finally {
    ocupado = false;
    boton.disabled = false;
    boton.textContent = 'Capturar lo que se ve';
  }
}

function dibujar() {
  const lista = $('lista');
  lista.querySelectorAll('img').forEach((img) => URL.revokeObjectURL(img.src));
  lista.replaceChildren(
    ...capturas.map((c, i) => {
      const li = document.createElement('li');
      const img = document.createElement('img');
      img.src = URL.createObjectURL(new Blob([c.png], { type: 'image/png' }));
      img.alt = `Captura ${i + 1}`;
      const pie = document.createElement('div');
      pie.className = 'pie';
      pie.textContent = `${i + 1} · ${hora(c.hora)} · ${new URL(c.url).hostname}`;
      const quitar = document.createElement('button');
      quitar.className = 'quitar';
      quitar.type = 'button';
      quitar.title = 'Quitar esta captura';
      quitar.textContent = '×';
      quitar.onclick = () => {
        capturas.splice(i, 1);
        paginas = paginas.filter((p) => capturas.some((c2) => c2.url === p.url));
        dibujar();
      };
      li.append(img, pie, quitar);
      return li;
    }),
  );
  const n = capturas.length;
  $('cantidad').textContent = n === 1 ? '1 captura' : `${n} capturas`;
  $('capturas').hidden = n === 0;
  $('cierre').hidden = n === 0;
  ($('sellar') as HTMLButtonElement).textContent = n === 1 ? 'Sellar y descargar (1 captura)' : `Sellar y descargar (${n} capturas)`;
}

// --- Sellar ------------------------------------------------------------------------------------

async function registrar(sha256: string): Promise<Registro | null> {
  const ctrl = new AbortController();
  const reloj = setTimeout(() => ctrl.abort(), 40_000);
  try {
    const r = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sha256, tipo: 'web' }),
      signal: ctrl.signal,
    });
    const d = await r.json().catch(() => null);
    if (!r.ok || !d?.ok) return null;
    return {
      numero: typeof d.numero === 'string' ? d.numero : null,
      registrado: d.registrado === true,
      sellos: Array.isArray(d.sellos) ? d.sellos : [],
    };
  } catch {
    return null;
  } finally {
    clearTimeout(reloj);
  }
}

const LEEME = (urls: string[], desde: string, hasta: string) => `CAPTURA DESDE EL NAVEGADOR — «Sellá tu prueba» · Estudio Marco Rossi (www.marcorossi.com.ar)

Hecha con la extensión para Chrome, en el navegador de quien la generó y con su sesión iniciada.
Páginas: ${urls.join('\n         ')}
Capturas entre ${desde} y ${hasta} (hora UTC, según el reloj de la computadora).

Qué hay en este paquete
  captura-NN.png   Lo que se veía en la pestaña en cada captura, en tamaño completo.
  pagina-NN.mhtml  Cada página con su código, imágenes y estilos en un solo archivo. Se abre con Chrome o Edge.
  datos.json       Dirección, título, hora y posición de cada captura, el navegador usado y la huella
                   SHA-256 de cada archivo de esta lista.

Cómo verificarlo
  La huella SHA-256 de este .zip figura en el informe PDF y está sellada por Sectigo y DigiCert
  (estándar RFC 3161). Si el .zip da la misma huella, es idéntico bit a bit:
    Windows:      certutil -hashfile "nombre.zip" SHA256
    Mac o Linux:  shasum -a 256 "nombre.zip"
  O cargándolo en www.marcorossi.com.ar/verificar con el número del informe.

Alcance
  Las capturas las hizo quien generó el paquete, en su navegador y con su sesión: el estudio no las vio
  ni las verificó. El sello acredita que el paquete existía a esa hora y que no cambió desde entonces.
  No acredita quién publicó el contenido ni que sea verdadero. No reemplaza un acta notarial de
  constatación ni una pericia informática.
`;

async function sellar() {
  if (ocupado || !capturas.length) return;
  ocupado = true;
  mostrarError();
  const boton = $('sellar') as HTMLButtonElement;
  boton.disabled = true;
  ($('capturar') as HTMLButtonElement).disabled = true;
  try {
    estado('Armando el paquete…');
    const lista = capturas.map((c, i) => ({ ...c, archivo: `captura-${dos(i + 1)}.png` }));
    const pags = paginas.map((p, i) => ({ ...p, archivo: `pagina-${dos(i + 1)}.mhtml` }));
    const entorno = {
      extension: chrome.runtime.getManifest().version,
      userAgent: navigator.userAgent,
      zonaHoraria: Intl.DateTimeFormat().resolvedOptions().timeZone,
      idioma: navigator.language,
    };
    const archivos: Zippable = {};
    for (const c of lista) archivos[c.archivo] = [c.png, { level: 0 }];
    for (const p of pags) archivos[p.archivo] = p.contenido;
    const datos = {
      version: 1,
      herramienta: 'Sellá tu prueba · extensión para Chrome · Estudio Marco Rossi (www.marcorossi.com.ar)',
      creado: new Date().toISOString(),
      sesion: 'La de quien hizo las capturas, en su propio navegador.',
      entorno,
      capturas: lista.map(({ png: _png, ...c }) => c),
      paginas: pags.map(({ contenido: _c, ...p }) => p),
    };
    const urls = [...new Set(lista.map((c) => c.url))];
    const zip = zipSync(
      {
        ...archivos,
        'datos.json': strToU8(JSON.stringify(datos, null, 2)),
        'LEEME.txt': strToU8(LEEME(urls, lista[0]!.hora, lista[lista.length - 1]!.hora)),
      },
      { level: 6, mtime: new Date() },
    );
    const zipBytes = new Uint8Array(zip.buffer.slice(zip.byteOffset, zip.byteOffset + zip.byteLength));
    const [sha256, huellas] = await Promise.all([huella('SHA-256', zipBytes), todasLasHuellas(zipBytes)]);

    estado('Sellando con Sectigo y DigiCert…');
    const registro = await registrar(sha256);

    estado('Armando el informe PDF…');
    const vistas = await Promise.all(lista.map((c) => vistaParaInforme(new Blob([c.png], { type: 'image/png' }))));
    let host = 'pagina';
    try {
      host = new URL(urls[0]!).hostname.replace(/^www\./, '');
    } catch {
      /* queda «pagina» */
    }
    const fecha = new Date().toLocaleDateString('en-CA', { timeZone: ZONA }).replace(/-/g, '');
    const base = `Captura-navegador-${host.replace(/[^a-z0-9]+/gi, '-').slice(0, 40)}-${fecha}`;
    const declaracion = {
      ...DECLARACION_VACIA,
      nombre: ($('nombre') as HTMLInputElement).value.trim(),
      contraparte: ($('contraparte') as HTMLInputElement).value.trim(),
      detalle: ($('detalle') as HTMLTextAreaElement).value.trim(),
    };
    const doc = await generarInformeNavegador({
      navegador: {
        sha256,
        huellas,
        bytes: zipBytes.length,
        base,
        capturas: lista.map(({ png: _png, ...c }, i) => ({ ...c, vista: vistas[i] ?? null })),
        paginas: pags.map(({ contenido: _c, ...p }) => p),
        entorno,
      },
      fecha: new Date(),
      registro,
      registroPedido: true,
      declaracion,
    });
    const pdf = doc.output('blob');

    bajar(new Blob([zipBytes], { type: 'application/zip' }), `${base}.zip`);
    bajar(pdf, `${base}.pdf`);
    ultimo = { zip: zipBytes, pdf, base, sellos: registro?.sellos ?? [] };
    estado();
    mostrarResultado(registro, base);
  } catch (e) {
    console.error(e);
    estado();
    mostrarError('No se pudo armar el paquete. Probá de nuevo.');
  } finally {
    ocupado = false;
    boton.disabled = false;
    ($('capturar') as HTMLButtonElement).disabled = false;
  }
}

function mostrarResultado(registro: Registro | null, base: string) {
  $('cierre').hidden = true;
  $('capturas').hidden = true;
  $('resultado').hidden = false;
  const sellos = registro?.sellos ?? [];
  $('resumen').textContent = registro?.numero ? `Informe N.º ${registro.numero}` : 'Paquete e informe descargados';
  $('detalle-resultado').textContent =
    (sellos.length
      ? `Sellado por ${sellos.map((s) => s.servicio).join(' y ')} a las ${hora(sellos[0]!.hora)}. `
      : 'No se pudieron pedir los sellos de tiempo: el informe vale con la hora de la computadora. ') +
    (registro?.numero ? `Verificable en ${urlDeVerificacion(registro.numero).replace('https://', '')}. ` : '') +
    `Guardá juntos ${base}.zip y el PDF: el .zip es la prueba.`;
  const tsr = $('tsr');
  tsr.replaceChildren(
    ...sellos.map((s) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'boton chico-boton';
      b.textContent = `Sello ${s.servicio} (.tsr)`;
      b.onclick = () => descargarTsr(s, `${base}-${s.servicio}.tsr`);
      return b;
    }),
  );
}

function reiniciar() {
  capturas = [];
  paginas = [];
  ultimo = null;
  $('resultado').hidden = true;
  ($('nombre') as HTMLInputElement).value = '';
  ($('contraparte') as HTMLInputElement).value = '';
  ($('detalle') as HTMLTextAreaElement).value = '';
  dibujar();
}

// --- Arranque ----------------------------------------------------------------------------------

$('capturar').addEventListener('click', () => void capturar());
$('sellar').addEventListener('click', () => void sellar());
$('nueva').addEventListener('click', reiniciar);
$('otra-vez-zip').addEventListener('click', () => ultimo && bajar(new Blob([ultimo.zip], { type: 'application/zip' }), `${ultimo.base}.zip`));
$('otra-vez-pdf').addEventListener('click', () => ultimo && bajar(ultimo.pdf, `${ultimo.base}.pdf`));
chrome.runtime.onMessage.addListener((m: { tipo?: string; tabId?: number }) => {
  if (m?.tipo === 'capturar' && m.tabId === tabId) void capturar();
});
// Que no se cierre sin querer con capturas sin sellar.
window.addEventListener('beforeunload', (e) => {
  if (capturas.length && !ultimo) e.preventDefault();
});
void mostrarPestana();
dibujar();
