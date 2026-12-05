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
import { descargarOts, descargarTsr, guardarServicios, serviciosElegidos, urlDeVerificacion, type Servicio, type Registro, type Sello } from '@/lib/registro';
import { DECLARACION_VACIA } from '@/lib/declaracion';
import { generarInformeNavegador, type CapturaNavegador, type DatosInformeNavegador } from '@/lib/informeIntegridad';
import { WHATSAPP_NUMBER } from '@/data/estudio';
import {
  agregar,
  alCambiar,
  alGuardar,
  cadena,
  esperarSellos,
  estadoCadena,
  quitar,
  reiniciarCadena,
  restaurarCadena,
  selladaPor,
  sellosAvance,
  type Eslabon,
  type SelloAvance,
} from './cadena';
import { grabar, MAX_MS, videoDesdeTramos, type Grabacion, type InicioVideo, type Navegacion, type Tramo, type Video } from './video';
import { enLaPaginaDatos, enLaPaginaMensajes, Transcripcion, type DatosCuenta, type Mensaje } from './datos-pagina';
import {
  borrarPieza,
  borrarSesion,
  borrarTramosDe,
  guardarEstado,
  guardarPieza,
  guardarTramo,
  leerSesion,
  marcarInicio,
  type Sesion,
} from './guardado';
import { textoParaEscrito } from '@/lib/informeIntegridad';
import { pedirCopia, type CopiaServidor } from './copia';
import { prepararEstudio } from './estudio';
import { unirCapturas } from './unir';

const API = 'https://www.marcorossi.com.ar/api/informes';
// Con utm: el turno llega a MR System marcado como venido de la extensión.
const TURNO = 'https://www.marcorossi.com.ar/agendar?utm_source=extension&utm_medium=panel&utm_campaign=sella-tu-prueba';
const ZONA = 'America/Argentina/Tucuman';

interface Captura extends Omit<CapturaNavegador, 'archivo' | 'vista' | 'sellada'> {
  id: string;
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
// En el panel lateral, la pestaña que se captura es la que está a la vista: al cambiar de pestaña, el panel la
// sigue (las capturas ya hechas quedan). En la ventana chica de los navegadores sin panel, viene fija por ?tab=.
const fija = params.has('tab');
let tabId = fija ? Number(params.get('tab')) : NaN;
let ventanaId: number | undefined;
const MAC = /Mac/i.test(navigator.platform || navigator.userAgent);
const ATAJO = MAC ? 'Option+Shift+S' : 'Alt+Shift+S';

let capturas: Captura[] = [];
let paginas: Pagina[] = [];
let videos: Video[] = [];
let copias: CopiaServidor[] = [];
let grabacion: Grabacion | null = null;
let relojVideo: ReturnType<typeof setInterval> | undefined;
let pidiendoCopia = false;
let ocupado = false;
let ultimo: { zip: Uint8Array<ArrayBuffer>; pdf: Blob; base: string; sellos: Sello[]; escrito: string } | null = null;
type Cuenta = DatosCuenta & { url: string; hora: string };
let cuentas: Cuenta[] = [];
const transcripcion = new Transcripcion();
/** Pestaña recién recargada desde el sitio por «Recargar y capturar», esperando su captura. */
let recarga: { tabId: number; cargada: number } | null = null;
let ultimaHoraSitio = { host: '', t: 0 };
let inicioVideo: InicioVideo | null = null;
let navegacion: Navegacion[] = [];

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
  // Primero las páginas protegidas: Chrome responde «cannot be scripted» y no es un tema de permiso.
  if (/chrome:\/\/|edge:\/\/|extensions gallery|Web Store|protegida/i.test(m)) {
    return 'Esta página no se puede capturar: el navegador no deja que las extensiones lean sus propias páginas ni la tienda de extensiones. Probala en cualquier otra página web.';
  }
  if (/activeTab|permission|Cannot access|cannot be scripted|Missing host permission|not been invoked|cannot be captured/i.test(m)) {
    return `Para capturar esta pestaña, tocá el ícono de la extensión (o ${ATAJO}) estando en ella: el navegador solo deja leer la pestaña donde se tocó.`;
  }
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
  const valida = Number.isFinite(tabId) && tabId > 0;
  $('sin-pestana').hidden = valida;
  $('pestana').hidden = !valida;
  if (!ocupado) for (const id of ['capturar', 'subir', 'bajar']) ($(id) as HTMLButtonElement).disabled = !valida;
  if (!valida) return;
  try {
    const tab = await chrome.tabs.get(tabId);
    $('titulo').textContent = tab.title || 'Sin título';
    $('url').textContent = tab.url || '';
  } catch {
    $('titulo').textContent = 'La pestaña se cerró';
    for (const id of ['capturar', 'subir', 'bajar']) ($(id) as HTMLButtonElement).disabled = true;
  }
}

chrome.tabs.onUpdated.addListener((id, cambio, tab) => {
  if (id !== tabId || !(cambio.title || cambio.url)) return;
  void mostrarPestana();
  // Mientras se graba, cada cambio de dirección o de título queda anotado con su hora.
  if (grabacion && tab.url) {
    const previo = navegacion[navegacion.length - 1];
    const titulo = tab.title ?? '';
    if (!previo || previo.url !== tab.url || previo.titulo !== titulo) {
      navegacion.push({ hora: new Date().toISOString(), url: tab.url, titulo });
    }
  }
});

/** Pasa a capturar otra pestaña (no en medio de una captura automática). */
function usarPestana(id: number) {
  if (fija || ocupado || grabacion || id === tabId) return;
  tabId = id;
  mostrarError();
  void mostrarPestana();
}

async function seguirPestanaActiva() {
  if (fija) return;
  ventanaId = (await chrome.windows.getCurrent()).id;
  const [activa] = await chrome.tabs.query({ active: true, windowId: ventanaId });
  if (activa?.id) usarPestana(activa.id);
  chrome.tabs.onActivated.addListener(({ tabId: id, windowId }) => {
    if (windowId === ventanaId) usarPestana(id);
  });
}

// --- Capturar ----------------------------------------------------------------------------------

type Direccion = 'arriba' | 'abajo';

// Variable del mundo aislado de la extensión en la página (la comparten todas las
// llamadas a executeScript mientras la página no cambie): el panel que se va
// desplazando en la captura automática. Así no se toca el DOM de la página.
interface ConPanel {
  __sellaDesliza?: Element | null;
}

async function leerPagina(enPanel: boolean) {
  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId },
    args: [enPanel],
    func: (enPanel: boolean) => {
      const panel = enPanel ? (window as unknown as ConPanel).__sellaDesliza : null;
      const el = panel && panel.isConnected ? panel : null;
      return {
        url: location.href,
        titulo: document.title,
        desplazamiento: Math.round(el ? el.scrollTop : window.scrollY),
        altoPagina: el ? el.scrollHeight : Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight ?? 0),
        ventana: `${window.innerWidth}×${window.innerHeight}`,
        contenedor: Boolean(el),
        // Dónde está el panel en la pantalla: para unir las capturas usando solo la conversación.
        recorte: el
          ? (() => {
              const r = el.getBoundingClientRect();
              const x = Math.max(0, r.left);
              const y = Math.max(0, r.top);
              return {
                x: Math.round(x),
                y: Math.round(y),
                ancho: Math.round(Math.min(window.innerWidth, r.right) - x),
                alto: Math.round(Math.min(window.innerHeight, r.bottom) - y),
              };
            })()
          : null,
      };
    },
  });
  if (!result) throw new Error('No se pudo leer la página.');
  return result;
}

// Una captura de lo que se ve, con sus datos. La página entera (MHTML) se
// guarda una vez por dirección.
async function capturaUna(automatica?: Direccion) {
  const tab = await pestanaCapturable();
  const { contenedor, recorte, ...info } = await leerPagina(Boolean(automatica));
  const png = desdeDataUrl(await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' }));
  const momento = new Date().toISOString();
  // Si viene de «Recargar y capturar»: cuántos segundos pasaron desde que la página terminó de cargar.
  const recien =
    recarga && recarga.tabId === tabId && Date.now() - recarga.cargada < 120_000
      ? { segundos: Math.round((Date.now() - recarga.cargada) / 100) / 10 }
      : undefined;
  recarga = null;
  const id = `c${Date.now().toString(36)}${capturas.length}`;
  const sha256 = await huella('SHA-256', png);
  agregar('captura', id, sha256, momento);
  void marcarInicio();
  const extras = await leerExtras(info.url, automatica);
  const captura: Captura = {
    id,
    ...info,
    ...(contenedor ? { contenedor } : {}),
    ...(contenedor && recorte ? { recorte } : {}),
    ...(automatica ? { automatica } : {}),
    ...(recien ? { recienCargada: recien } : {}),
    ...(extras.horaSitio ? { horaSitio: extras.horaSitio } : {}),
    hora: momento,
    sha256,
    bytes: png.length,
    png,
  };
  capturas.push(captura);
  void guardarPieza(id, 'captura', captura);
  if (!paginas.some((p) => p.url === info.url)) {
    try {
      const blob = await chrome.pageCapture.saveAsMHTML({ tabId });
      if (blob) {
        const contenido = new Uint8Array(await blob.arrayBuffer());
        const pagina = { url: info.url, hora: momento, sha256: await huella('SHA-256', contenido), bytes: contenido.length, contenido };
        paginas.push(pagina);
        void guardarPieza(`p:${info.url}`, 'pagina', pagina);
      }
    } catch {
      /* sin MHTML: quedan las capturas */
    }
  }
  dibujar();
}

/** Datos de la cuenta (una vez por dirección), hora del sitio y mensajes a la vista. Si algo falla, se sigue. */
async function leerExtras(url: string, automatica?: Direccion): Promise<{ horaSitio: string | null }> {
  let horaSitio: string | null = null;
  const host = hostDe(url);
  // La hora del sitio, como mucho cada 30 s por sitio (en la captura automática serían decenas de pedidos).
  const pedirHora = !(automatica && ultimaHoraSitio.host === host && Date.now() - ultimaHoraSitio.t < 30_000);
  if (pedirHora || !cuentas.some((c) => c.url === url)) {
    try {
      const [{ result }] = await chrome.scripting.executeScript({ target: { tabId }, func: enLaPaginaDatos });
      if (result) {
        if (pedirHora && result.horaSitio) {
          horaSitio = result.horaSitio;
          ultimaHoraSitio = { host, t: Date.now() };
        }
        if (!cuentas.some((c) => c.url === url)) cuentas.push({ ...result.cuenta, url, hora: new Date().toISOString() });
      }
    } catch {
      /* sin datos de la página */
    }
  }
  try {
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId }, func: enLaPaginaMensajes });
    if (result) transcripcion.sumar(result.mensajes, result.fuente, automatica);
  } catch {
    /* sin mensajes */
  }
  guardarExtras();
  return { horaSitio };
}

const guardarExtras = () =>
  void guardarEstado('extras', { cuentas, mensajes: transcripcion.mensajes, fuente: transcripcion.fuente });

// --- Recargar y capturar -------------------------------------------------------------------------
//
// Vuelve a cargar la página desde el sitio (sin la caché) y la captura apenas termina, para mostrar que lo
// capturado es lo que manda el sitio y no algo editado en la pantalla. Si al recargar el navegador le quita el
// permiso a la extensión, pide tocar el ícono: la captura anota cuántos segundos pasaron desde la carga.

function esperarCarga(id: number): Promise<void> {
  return new Promise((resolve) => {
    const listo = () => {
      clearTimeout(tope);
      chrome.tabs.onUpdated.removeListener(oyente);
      resolve();
    };
    const oyente = (tab: number, cambio: { status?: string }) => {
      if (tab === id && cambio.status === 'complete') listo();
    };
    const tope = setTimeout(listo, 30_000);
    chrome.tabs.onUpdated.addListener(oyente);
  });
}

async function recargarYCapturar() {
  if (ocupado || grabacion || !Number.isFinite(tabId)) return;
  ocupado = true;
  mostrarError();
  bloquear(true);
  const boton = $('recargar');
  try {
    await pestanaCapturable();
    boton.textContent = 'Recargando desde el sitio…';
    const carga = esperarCarga(tabId);
    await chrome.tabs.reload(tabId, { bypassCache: true });
    await carga;
    // Un momento para que la página termine de dibujarse (imágenes, comentarios).
    await esperar(1800);
    recarga = { tabId, cargada: Date.now() - 1800 };
    boton.textContent = 'Capturando…';
    try {
      await capturaUna();
    } catch (e) {
      if (/activeTab|permission|Cannot access|not been invoked/i.test(e instanceof Error ? e.message : String(e))) {
        estado(`La página se recargó. Para capturarla, tocá el ícono de la extensión o ${ATAJO}.`);
      } else throw e;
    }
  } catch (e) {
    recarga = null;
    mostrarError(mensajeDe(e));
  } finally {
    ocupado = false;
    bloquear(false);
    boton.textContent = 'Recargar y capturar';
  }
}

function bloquear(si: boolean) {
  for (const id of ['capturar', 'recargar', 'subir', 'bajar', 'sellar', 'copia']) ($(id) as HTMLButtonElement).disabled = si;
  if (!si) {
    ($('recargar') as HTMLButtonElement).disabled = Boolean(grabacion);
    ($('sellar') as HTMLButtonElement).disabled = Boolean(grabacion);
    ($('copia') as HTMLButtonElement).disabled = pidiendoCopia;
  }
}

/** Verifica que la pestaña sea una página web capturable. */
async function pestanaCapturable() {
  const tab = await chrome.tabs.get(tabId);
  if (!tab.url || !/^https?:/.test(tab.url)) throw new Error('chrome://');
  if (/^https:\/\/(chromewebstore\.google\.com|chrome\.google\.com\/webstore|microsoftedge\.microsoft\.com\/addons)/.test(tab.url)) {
    throw new Error('Página protegida');
  }
  return tab;
}

// --- Video -------------------------------------------------------------------------------------

const minutos = (ms: number) => `${Math.floor(ms / 60_000)}:${dos(Math.floor((ms % 60_000) / 1000))}`;

async function alternarVideo() {
  if (grabacion) {
    grabacion.detener();
    ($('grabar') as HTMLButtonElement).disabled = true;
    $('grabar').textContent = 'Cerrando el video…';
    return;
  }
  if (!Number.isFinite(tabId)) return;
  mostrarError();
  try {
    const tab = await pestanaCapturable();
    navegacion = [];
    grabacion = await grabar(tabId, { url: tab.url ?? '', titulo: tab.title ?? '' }, {
      inicio: (i) => {
        inicioVideo = i;
        navegacion = [{ hora: i.inicio, url: i.url, titulo: i.titulo }];
        void marcarInicio();
        void guardarPieza(i.id, 'video', { inicio: i, final: null });
      },
      tramo: (t, datos, n) => {
        agregar('tramo', t.ref, t.sha256, t.hora);
        if (inicioVideo) void guardarTramo({ ref: t.ref, videoId: inicioVideo.id, n, datos, meta: t });
        dibujar();
      },
      fin: (v) => {
        const conNavegacion: Video = { ...v, navegacion };
        videos.push(conNavegacion);
        if (inicioVideo) {
          void guardarPieza(v.id, 'video', {
            inicio: inicioVideo,
            final: { fin: v.fin, duracionMs: v.duracionMs, navegacion },
          });
        }
        inicioVideo = null;
        terminarVideo();
      },
      error: (e) => {
        mostrarError(mensajeDe(e));
        terminarVideo();
      },
    });
    $('grabar').classList.add('grabando');
    const tic = () => {
      if (grabacion) $('grabar').textContent = `Detener video · ${minutos(Date.now() - grabacion.inicio)} de ${minutos(MAX_MS)}`;
    };
    tic();
    relojVideo = setInterval(tic, 1000);
    bloquear(false);
  } catch (e) {
    grabacion = null;
    mostrarError(mensajeDe(e));
  }
}

function terminarVideo() {
  grabacion = null;
  clearInterval(relojVideo);
  const b = $('grabar') as HTMLButtonElement;
  b.classList.remove('grabando');
  b.disabled = false;
  b.textContent = 'Grabar video';
  bloquear(ocupado);
  void mostrarPestana();
  dibujar();
}

// --- Copia del servidor ------------------------------------------------------------------------

async function copiaDelServidor() {
  if (pidiendoCopia || !Number.isFinite(tabId)) return;
  mostrarError();
  let url: string;
  try {
    url = (await pestanaCapturable()).url ?? '';
  } catch (e) {
    mostrarError(mensajeDe(e));
    return;
  }
  pidiendoCopia = true;
  const b = $('copia') as HTMLButtonElement;
  b.disabled = true;
  b.textContent = 'El servidor está abriendo la página…';
  try {
    const copia = await pedirCopia(url);
    copias.push(copia);
    void marcarInicio();
    void guardarPieza(copia.id, 'copia', copia);
    dibujar();
  } catch (e) {
    mostrarError(e instanceof Error ? e.message : 'El servidor no pudo copiar la página.');
  } finally {
    pidiendoCopia = false;
    b.disabled = ocupado;
    b.textContent = 'Pedir copia al servidor del estudio';
  }
}

async function capturar() {
  if (ocupado || !Number.isFinite(tabId)) return;
  ocupado = true;
  mostrarError();
  bloquear(true);
  const boton = $('capturar');
  boton.textContent = 'Capturando…';
  try {
    await capturaUna();
  } catch (e) {
    mostrarError(mensajeDe(e));
  } finally {
    ocupado = false;
    bloquear(false);
    boton.textContent = 'Capturar lo que se ve';
  }
}

// --- Captura automática ------------------------------------------------------------------------
//
// Para un chat largo (Messenger, WhatsApp Web, mensajes de Instagram…) o una
// página larga: busca el panel que se desplaza en el medio de la pantalla (si no
// hay, usa la página), y va capturando, desplazando un 80 % de lo visible y
// esperando a que cargue. Arriba, los chats cargan los mensajes anteriores al
// llegar al borde: por eso, si no se movió, espera y prueba de nuevo antes de
// darlo por terminado. chrome.tabs.captureVisibleTab admite dos capturas por
// segundo; acá nunca hay menos de 0,9 s entre una y otra.

const MAX_AUTOMATICAS = 60;
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));
let detener = false;

async function elegirPanel(): Promise<boolean> {
  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId },
    func: () => {
      const desplazable = (el: Element) => {
        const s = getComputedStyle(el);
        return /(auto|scroll|overlay)/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 40 && el.clientHeight > 150;
      };
      let mejor: Element | null = null;
      for (const [fx, fy] of [
        [0.5, 0.5],
        [0.65, 0.55],
        [0.5, 0.75],
        [0.35, 0.5],
      ] as const) {
        let el = document.elementFromPoint(window.innerWidth * fx, window.innerHeight * fy);
        while (el && el !== document.body && el !== document.documentElement) {
          if (desplazable(el)) {
            if (!mejor || el.clientWidth * el.clientHeight > mejor.clientWidth * mejor.clientHeight) mejor = el;
            break;
          }
          el = el.parentElement;
        }
      }
      (window as unknown as ConPanel).__sellaDesliza = mejor;
      return Boolean(mejor);
    },
  });
  return Boolean(result);
}

async function desplazar(direccion: Direccion) {
  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId },
    args: [direccion],
    func: (direccion: string) => {
      const w = window as unknown as ConPanel;
      if (w.__sellaDesliza && !w.__sellaDesliza.isConnected) return { perdido: true, antes: 0, despues: 0, alto: 0 };
      const pagina = document.scrollingElement ?? document.documentElement;
      const el = w.__sellaDesliza ?? pagina;
      const visible = el === pagina ? window.innerHeight : el.clientHeight;
      const antes = el.scrollTop;
      const paso = Math.max(100, Math.round(visible * 0.8));
      el.scrollTo({ top: antes + (direccion === 'arriba' ? -paso : paso), behavior: 'instant' as ScrollBehavior });
      return { perdido: false, antes, despues: el.scrollTop, alto: el.scrollHeight };
    },
  });
  return result ?? { perdido: true, antes: 0, despues: 0, alto: 0 };
}

async function automatica(direccion: Direccion) {
  if (ocupado || !Number.isFinite(tabId)) return;
  ocupado = true;
  detener = false;
  mostrarError();
  bloquear(true);
  $('detener').hidden = false;
  let hechas = 0;
  let final = '';
  try {
    await elegirPanel();
    for (;;) {
      if (detener) {
        final = `Detenida: ${hechas === 1 ? '1 captura' : `${hechas} capturas`}.`;
        break;
      }
      if (hechas >= MAX_AUTOMATICAS) {
        final = `Llegó al tope de ${MAX_AUTOMATICAS} capturas por tanda. Si falta, tocá de nuevo para seguir desde acá.`;
        break;
      }
      estado(`Capturando la pantalla ${hechas + 1}…`);
      await capturaUna(direccion);
      hechas++;
      let movio = false;
      for (let intento = 0; intento < 4 && !detener; intento++) {
        let m = await desplazar(direccion);
        if (m.perdido) {
          await elegirPanel();
          m = await desplazar(direccion);
        }
        await esperar(intento === 0 ? 900 : 1500);
        if (m.despues !== m.antes) {
          movio = true;
          break;
        }
        estado(direccion === 'arriba' ? 'Esperando que cargue lo anterior…' : 'Esperando que cargue lo siguiente…');
      }
      if (!movio && !detener) {
        final = `${direccion === 'arriba' ? 'Llegó al principio' : 'Llegó al final'}: ${hechas === 1 ? '1 captura' : `${hechas} capturas`}.`;
        break;
      }
    }
  } catch (e) {
    mostrarError(mensajeDe(e));
  } finally {
    ocupado = false;
    bloquear(false);
    $('detener').hidden = true;
    estado(final);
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
        quitarDeCadena(c.id);
        capturas.splice(i, 1);
        void borrarPieza(c.id);
        for (const p of paginas) if (!capturas.some((c2) => c2.url === p.url)) void borrarPieza(`p:${p.url}`);
        paginas = paginas.filter((p) => capturas.some((c2) => c2.url === p.url));
        dibujar();
      };
      li.append(img, pie, quitar);
      return li;
    }),
  );
  const otros = $('otros');
  otros.replaceChildren(
    ...videos.map((v, i) => fila(`Video ${i + 1} · ${minutos(v.duracionMs)} · ${tamanoCorto(v.bytes)} · ${hostDe(v.url)}${v.interrumpido ? ' · recuperado' : ''}`, () => {
      for (const t of v.tramos) quitarDeCadena(t.ref);
      videos.splice(i, 1);
      void borrarPieza(v.id);
      void borrarTramosDe(v.id);
      dibujar();
    })),
    ...copias.map((c, i) => fila(`Copia del servidor ${i + 1}${c.numero ? ` · ${c.numero}` : ''} · ${hostDe(c.url)}`, () => {
      copias.splice(i, 1);
      void borrarPieza(c.id);
      dibujar();
    })),
  );
  const n = capturas.length;
  const partes = [
    n ? (n === 1 ? '1 captura' : `${n} capturas`) : '',
    videos.length ? (videos.length === 1 ? '1 video' : `${videos.length} videos`) : '',
    copias.length ? (copias.length === 1 ? '1 copia del servidor' : `${copias.length} copias del servidor`) : '',
  ].filter(Boolean);
  const hay = partes.length > 0;
  $('cantidad').textContent = partes.join(' · ');
  $('capturas').hidden = !hay;
  $('lista').hidden = n === 0;
  $('cierre').hidden = !hay;
  ($('sellar') as HTMLButtonElement).textContent = `Sellar y descargar (${partes.join(', ')})`;
  const nMensajes = transcripcion.mensajes.length;
  $('mensajes').hidden = !nMensajes || !hay;
  $('mensajes').textContent =
    `Transcripción: ${nMensajes} ${nMensajes === 1 ? 'mensaje leído' : 'mensajes leídos'} de la pantalla` +
    (transcripcion.fuente === 'whatsapp' ? ', con remitente y hora.' : '.');
  const avance = sellosAvance();
  const ultimoAvance = avance[avance.length - 1];
  const piezas = cadena().length;
  $('avance').hidden = !piezas;
  $('avance').textContent = ultimoAvance
    ? `Sellado a medida que capturás: ${ultimoAvance.cubre} de ${piezas} ${piezas === 1 ? 'pieza' : 'piezas'} ` +
      `(último sello ${ultimoAvance.servicio}, ${hora(ultimoAvance.hora)}).`
    : 'Sellando lo capturado…';
}

function fila(texto: string, alQuitar: () => void) {
  const li = document.createElement('li');
  const span = document.createElement('span');
  span.textContent = texto;
  const b = document.createElement('button');
  b.className = 'quitar';
  b.type = 'button';
  b.title = 'Quitar';
  b.textContent = '×';
  b.onclick = alQuitar;
  li.append(span, b);
  return li;
}

/** Quitar no borra la huella de la cadena: los sellos de avance anteriores la incluyen. */
const quitarDeCadena = (ref: string) => quitar(ref);
const hostDe = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};
const tamanoCorto = (bytes: number) => (bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`);

// --- Sellar ------------------------------------------------------------------------------------

async function registrar(sha256: string): Promise<Registro | null> {
  const ctrl = new AbortController();
  const reloj = setTimeout(() => ctrl.abort(), 40_000);
  try {
    const r = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sha256, tipo: 'web', servicios: serviciosElegidos(), origen: 'extension' }),
      signal: ctrl.signal,
    });
    const d = await r.json().catch(() => null);
    if (!r.ok || !d?.ok) return null;
    return {
      numero: typeof d.numero === 'string' ? d.numero : null,
      registrado: d.registrado === true,
      sellos: Array.isArray(d.sellos) ? d.sellos : [],
      ots: typeof d.ots === 'string' ? d.ots : null,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(reloj);
  }
}

const TRANSCRIPCION_ENCABEZADO =
  'TRANSCRIPCIÓN AUTOMÁTICA — «Sellá tu prueba»\n' +
  'Es el texto que la página tenía en las pantallas capturadas, en orden. Puede omitir imágenes, audios, stickers o\n' +
  'mensajes que no llegaron a mostrarse. Las capturas y el video son la prueba; esto sirve para leerla y citarla.\n\n';

function textoSellos(servicios: Servicio[]): string {
  const rfc = servicios.filter((s) => s !== 'Bitcoin');
  const partes = [
    rfc.length ? ` y está sellada por ${rfc.join(' y ')} (estándar RFC 3161)` : '',
    servicios.includes('Bitcoin')
      ? `${rfc.length ? '' : ' y está'} anclada en Bitcoin con OpenTimestamps (el comprobante .ots se baja aparte,\n  desde el panel o desde www.marcorossi.com.ar/verificar; se verifica con «ots verify» o en\n  opentimestamps.org, la web oficial del proyecto)`
      : '',
  ].filter(Boolean);
  return partes.join(rfc.length && servicios.includes('Bitcoin') ? '\n  y ' : '');
}

const LEEME = (urls: string[], desde: string, hasta: string, conVideo: boolean, conCopia: boolean, conAvance: boolean, conTranscripcion: boolean, servicios: Servicio[]) => `CAPTURA DESDE EL NAVEGADOR — «Sellá tu prueba» · Estudio Marco Rossi (www.marcorossi.com.ar)

Hecha con la extensión para el navegador, en la computadora de quien la generó y con su sesión iniciada.
Páginas: ${urls.join('\n         ')}
Entre ${desde} y ${hasta} (hora UTC, según el reloj de la computadora).

Qué hay en este paquete
  captura-NN.png   Lo que se veía en la pestaña en cada captura, en tamaño completo.
  pagina-NN.mhtml  Cada página con su código, imágenes y estilos en un solo archivo. Se abre con Chrome o Edge.${
  conVideo
    ? `
  video-NN.webm    Video de la pestaña, con su sonido, mientras se navegaba. Se abre con Chrome, Edge o VLC.
                   Está grabado por tramos de 10 segundos: datos.json dice dónde empieza cada tramo y su huella.`
    : ''
}${
  conCopia
    ? `
  copia-servidor-NN.zip  Copia que hizo el servidor del estudio, por su cuenta y sin la sesión de quien capturó,
                   de una página que se ve sin iniciar sesión. Tiene su propio número de informe, sellado aparte.`
    : ''
}${
  conAvance
    ? `
  sellos-avance/   Sellos de tiempo pedidos mientras se capturaba (ver abajo).`
    : ''
}${
  conTranscripcion
    ? `
  transcripcion.txt  El texto de los mensajes que se vieron, en orden, con remitente y hora si la página los
                   mostraba. Es una ayuda para leer: la prueba son las capturas.`
    : ''
}
  datos.json       Dirección, título, hora y posición de cada pieza, el navegador usado y la huella
                   SHA-256 de cada archivo de esta lista. También: la hora que daba el servidor del sitio
                   en cada captura, si la página se recargó desde el sitio justo antes de capturarla, los
                   datos de la cuenta que la página traía (usuario e identificadores) y, en los videos,
                   cada cambio de dirección mientras se grababa.

Cómo verificarlo
  La huella SHA-256 de este .zip figura en el informe PDF${textoSellos(servicios)}.
  Si el .zip da la misma huella, es idéntico bit a bit:
    Windows:      certutil -hashfile "nombre.zip" SHA256
    Mac o Linux:  shasum -a 256 "nombre.zip"
  O cargándolo en www.marcorossi.com.ar/verificar con el número del informe.
${
  conAvance
    ? `
Sellos de avance (mientras se capturaba)
  Cada captura y cada tramo de video se sumó a una cadena con su huella SHA-256, y cada pocos segundos se selló
  la huella de la cadena hasta ese momento. Así cada pieza quedó sellada a los pocos segundos de hacerse, sin
  depender del reloj de la computadora. La huella de la cadena hasta la pieza N es la SHA-256 del texto formado
  por las huellas de las piezas 1 a N (en minúsculas, una por línea, cada una con su salto de línea):
    printf '%s\\n' <huella 1> <huella 2> … <huella N> | shasum -a 256
  datos.json tiene la lista ordenada («cadena») y qué sello cubre hasta qué pieza. Cada sello se verifica con:
    openssl ts -verify -in sellos-avance/avance-NN.tsr -digest <huella de la cadena> -CAfile <certificados raíz>
  Si quien capturó quitó una pieza antes de sellar, su huella sigue en la cadena, marcada como quitada.
`
    : ''
}
Alcance
  Las capturas y el video los hizo quien generó el paquete, en su navegador y con su sesión: el estudio no los
  vio ni los verificó. Los sellos acreditan que cada pieza existía a esa hora y que no cambió desde entonces.
  No acreditan quién publicó el contenido ni que sea verdadero. Si se discute su autenticidad, se
  complementa con una pericia informática.
`;

async function sellar() {
  if (ocupado || grabacion || (!capturas.length && !videos.length && !copias.length)) return;
  ocupado = true;
  mostrarError();
  bloquear(true);
  try {
    estado('Esperando el último sello de avance…');
    await esperarSellos();
    estado('Armando el paquete…');
    const lista = capturas.map((c, i) => ({ ...c, archivo: `captura-${dos(i + 1)}.png` }));
    const vids = videos.map((v, i) => ({ ...v, archivo: `video-${dos(i + 1)}.webm` }));
    const cops = copias.map((c, i) => ({ ...c, archivo: `copia-servidor-${dos(i + 1)}.zip` }));
    const avance = sellosAvance().map((x, i) => ({ ...x, archivo: `sellos-avance/avance-${dos(i + 1)}-${x.servicio}.tsr` }));
    const archivoDe = new Map<string, string>(lista.map((c) => [c.id, c.archivo]));
    vids.forEach((v) => v.tramos.forEach((t, k) => archivoDe.set(t.ref, `${v.archivo} (tramo ${k + 1})`)));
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
    for (const v of vids) archivos[v.archivo] = [v.datos, { level: 0 }];
    for (const c of cops) archivos[c.archivo] = [c.datos, { level: 0 }];
    for (const a of avance) archivos[a.archivo] = Uint8Array.from(atob(a.tsr), (ch) => ch.charCodeAt(0));
    const datos = {
      version: 1,
      herramienta: 'Sellá tu prueba · extensión para el navegador · Estudio Marco Rossi (www.marcorossi.com.ar)',
      creado: new Date().toISOString(),
      sesion: 'La de quien hizo las capturas, en su propio navegador.',
      entorno,
      capturas: lista.map(({ png: _png, id: _id, ...c }) => ({ ...c, selladaHasta: selladaPor(_id)?.hora ?? null })),
      paginas: pags.map(({ contenido: _c, ...p }) => p),
      videos: vids.map(({ datos: _d, id: _id, ...v }) => v),
      copiasServidor: cops.map(({ datos: _d, id: _id, sellos, ...c }) => ({
        ...c,
        sellos: sellos.map((x) => ({ servicio: x.servicio, hora: x.hora })),
      })),
      cadena: cadena().map((e) => ({
        n: e.n,
        tipo: e.tipo,
        archivo: e.quitado ? null : archivoDe.get(e.ref) ?? null,
        sha256: e.sha256,
        hora: e.hora,
        ...(e.quitado ? { quitada: true } : {}),
      })),
      sellosAvance: avance.map((x) => ({ cubre: x.cubre, huella: x.huella, servicio: x.servicio, hora: x.hora, archivo: x.archivo })),
      cuentas,
      ...(transcripcion.mensajes.length
        ? { transcripcion: { archivo: 'transcripcion.txt', fuente: transcripcion.fuente, mensajes: transcripcion.mensajes.length } }
        : {}),
    };
    const urls = [...new Set([...lista.map((c) => c.url), ...vids.map((v) => v.url), ...cops.map((c) => c.url)])];
    const horas = [...lista.map((c) => c.hora), ...vids.flatMap((v) => [v.inicio, v.fin]), ...cops.map((c) => c.hora)].sort();
    const zip = zipSync(
      {
        ...archivos,
        'datos.json': strToU8(JSON.stringify(datos, null, 2)),
        'LEEME.txt': strToU8(LEEME(urls, horas[0]!, horas[horas.length - 1]!, vids.length > 0, cops.length > 0, avance.length > 0, transcripcion.mensajes.length > 0, serviciosElegidos())),
        ...(transcripcion.mensajes.length ? { 'transcripcion.txt': strToU8(TRANSCRIPCION_ENCABEZADO + transcripcion.texto() + '\n') } : {}),
      },
      { level: 6, mtime: new Date() },
    );
    const zipBytes = new Uint8Array(zip.buffer.slice(zip.byteOffset, zip.byteOffset + zip.byteLength));
    const [sha256, huellas] = await Promise.all([huella('SHA-256', zipBytes), todasLasHuellas(zipBytes)]);

    estado(`Sellando con ${enumerar(serviciosElegidos())}…`);
    const registro = await registrar(sha256);

    estado('Armando el informe PDF…');
    const vistas = await Promise.all(lista.map((c) => vistaParaInforme(new Blob([c.png], { type: 'image/png' }))));
    const tiras = await unirCapturas(lista).catch(() => []);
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
    const datosInforme: DatosInformeNavegador = {
      navegador: {
        sha256,
        huellas,
        bytes: zipBytes.length,
        base,
        capturas: lista.map(({ png: _png, id, ...c }, i) => {
          const sello = selladaPor(id);
          return { ...c, vista: vistas[i] ?? null, sellada: sello ? { hora: sello.hora, servicio: sello.servicio } : null };
        }),
        paginas: pags.map(({ contenido: _c, ...p }) => p),
        videos: vids.map((v) => {
          const ultimo = v.tramos[v.tramos.length - 1];
          const cubiertos = v.tramos.filter((t) => selladaPor(t.ref)).length;
          const sello = ultimo ? selladaPor(ultimo.ref) : null;
          return {
            archivo: v.archivo,
            url: v.url,
            titulo: v.titulo,
            inicio: v.inicio,
            fin: v.fin,
            duracionMs: v.duracionMs,
            bytes: v.bytes,
            sha256: v.sha256,
            audio: v.audio,
            tramos: v.tramos.length,
            tramosSellados: cubiertos,
            selladoFin: sello ? { hora: sello.hora, servicio: sello.servicio } : null,
            navegacion: v.navegacion ?? [],
            interrumpido: Boolean(v.interrumpido),
          };
        }),
        copias: cops.map((c) => ({
          archivo: c.archivo,
          url: c.url,
          numero: c.numero,
          sha256: c.sha256,
          bytes: c.bytes,
          sellos: c.sellos.map((x) => ({ servicio: x.servicio, hora: x.hora })),
        })),
        avance: avance.length ? { piezas: cadena().length, sellos: avance.map((x) => ({ cubre: x.cubre, hora: x.hora, servicio: x.servicio, huella: x.huella, archivo: x.archivo })) } : undefined,
        cuentas,
        transcripcion: transcripcion.mensajes.length ? { fuente: transcripcion.fuente, mensajes: transcripcion.mensajes } : undefined,
        tiras: tiras.map((t) => ({ url: t.url, capturas: t.capturas.map((i) => i + 1), piezas: t.piezas })),
        entorno,
      },
      fecha: new Date(),
      registro,
      registroPedido: true,
      declaracion,
    };
    const doc = await generarInformeNavegador(datosInforme);
    const pdf = doc.output('blob');
    const escrito = textoParaEscrito(datosInforme);

    bajar(new Blob([zipBytes], { type: 'application/zip' }), `${base}.zip`);
    bajar(pdf, `${base}.pdf`);
    ultimo = { zip: zipBytes, pdf, base, sellos: registro?.sellos ?? [], escrito };
    // Ya está en las descargas: lo guardado para retomar se borra.
    void borrarSesion();
    prepararEstudio({ zip: zipBytes, sha256, numero: registro?.numero ?? null, nombre: declaracion.nombre, detalle: declaracion.detalle });
    estado();
    mostrarResultado(registro, base);
  } catch (e) {
    console.error(e);
    estado();
    mostrarError('No se pudo armar el paquete. Probá de nuevo.');
  } finally {
    ocupado = false;
    bloquear(false);
  }
}

function mostrarResultado(registro: Registro | null, base: string) {
  $('cierre').hidden = true;
  $('capturas').hidden = true;
  $('resultado').hidden = false;
  $('consulta').hidden = false;
  const sellos = registro?.sellos ?? [];
  $('resumen').textContent = registro?.numero ? `Informe N.º ${registro.numero}` : 'Paquete e informe descargados';
  $('detalle-resultado').textContent =
    (sellos.length
      ? `Sellado por ${sellos.map((s) => s.servicio).join(' y ')} a las ${hora(sellos[0]!.hora)}${registro?.ots ? ', y anclado en Bitcoin (se confirma en unas horas)' : ''}. `
      : registro?.ots
        ? 'Anclado en Bitcoin: queda escrito en un bloque en unas horas. '
        : 'No se pudieron pedir los sellos de tiempo: el informe vale con la hora de la computadora. ') +
    (registro?.numero ? `Verificable en ${urlDeVerificacion(registro.numero).replace('https://', '')}. ` : '') +
    `Guardá juntos ${base}.zip y el PDF: el .zip es la prueba.`;
  const texto =
    `Hola, sellé una prueba con la extensión «Sellá tu prueba»${registro?.numero ? ` (informe ${registro.numero})` : ''} ` +
    'y quiero consultar mi caso.';
  ($('whatsapp') as HTMLAnchorElement).href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(texto)}`;
  ($('turno') as HTMLAnchorElement).href = TURNO;
  ($('copiar-escrito') as HTMLButtonElement).hidden = !ultimo?.escrito;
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
    ...(registro?.ots
      ? [
          (() => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'boton chico-boton';
            b.textContent = 'Sello Bitcoin (.ots)';
            b.title = 'Baja el comprobante más completo que haya: en unas horas queda escrito en un bloque de Bitcoin.';
            const pendiente = registro.ots;
            const numero = registro.numero;
            b.onclick = () => void bajarOts(numero, pendiente, `${base}.zip.ots`, b);
            return b;
          })(),
        ]
      : []),
  );
}

/**
 * El comprobante de Bitcoin nace pendiente y se completa en unas horas. Al bajarlo se pide al registro el más
 * completo (el servidor lo completa con los calendarios); si todavía no está en un bloque, baja el pendiente y avisa.
 */
async function bajarOts(numero: string | null, pendiente: string, nombre: string, boton: HTMLButtonElement) {
  const aviso = $('ots-aviso');
  boton.disabled = true;
  try {
    let ots = pendiente;
    let bloque: number | undefined;
    let hora: string | undefined;
    if (numero) {
      const r = await fetch(`${API}?n=${encodeURIComponent(numero)}`).then((x) => x.json()).catch(() => null);
      const b = r?.informe?.bitcoin;
      if (b && typeof b.ots === 'string') {
        ots = b.ots;
        if (typeof b.bloque === 'number') {
          bloque = b.bloque;
          hora = b.hora;
        }
      }
    }
    descargarOts(ots, nombre);
    aviso.hidden = false;
    aviso.textContent = bloque
      ? `Comprobante completo: quedó en el bloque ${bloque.toLocaleString('es-AR')} de Bitcoin${hora ? ` (${new Date(hora).toLocaleString('es-AR', { timeZone: ZONA })})` : ''}. Se verifica en opentimestamps.org o con «ots verify».`
      : 'Por ahora el comprobante está pendiente: en unas horas queda escrito en Bitcoin. Volvé a bajarlo más tarde desde acá' +
        (numero ? ` o desde ${urlDeVerificacion(numero).replace('https://', '')}` : '') +
        ', y guardalo junto al .zip.';
  } finally {
    boton.disabled = false;
  }
}

function reiniciar() {
  capturas = [];
  paginas = [];
  videos = [];
  copias = [];
  cuentas = [];
  transcripcion.vaciar();
  recarga = null;
  reiniciarCadena();
  void borrarSesion();
  ultimo = null;
  prepararEstudio(null);
  $('ots-aviso').hidden = true;
  $('resultado').hidden = true;
  $('consulta').hidden = true;
  ($('nombre') as HTMLInputElement).value = '';
  ($('contraparte') as HTMLInputElement).value = '';
  ($('detalle') as HTMLTextAreaElement).value = '';
  dibujar();
}

// --- Arranque ----------------------------------------------------------------------------------

// --- Retomar lo que quedó sin sellar ------------------------------------------------------------

let sesionGuardada: Sesion | null = null;

async function ofrecerRetomar() {
  const s = await leerSesion();
  const n = s.piezas.length + (s.tramos.length && !s.piezas.some((p) => p.tipo === 'video') ? 1 : 0);
  if (!n) return;
  sesionGuardada = s;
  const cuenta = (tipo: string) => s.piezas.filter((p) => p.tipo === tipo).length;
  const partes = [
    cuenta('captura') ? `${cuenta('captura')} ${cuenta('captura') === 1 ? 'captura' : 'capturas'}` : '',
    cuenta('video') ? `${cuenta('video')} ${cuenta('video') === 1 ? 'video' : 'videos'}` : '',
    cuenta('copia') ? `${cuenta('copia')} ${cuenta('copia') === 1 ? 'copia del servidor' : 'copias del servidor'}` : '',
  ].filter(Boolean);
  const cuando = s.inicio
    ? new Date(s.inicio).toLocaleString('es-AR', { timeZone: ZONA, dateStyle: 'short', timeStyle: 'short' })
    : '';
  $('retomar-texto').textContent =
    `Quedó sin sellar ${partes.join(', ') || 'un video'}${cuando ? ` del ${cuando}` : ''}. ` +
    'Podés retomarlo y seguir, o descartarlo.';
  $('retomar').hidden = false;
}

async function retomar() {
  const s = sesionGuardada;
  $('retomar').hidden = true;
  if (!s) return;
  estado('Recuperando lo guardado…');
  try {
    for (const p of s.piezas) {
      if (p.tipo === 'captura') capturas.push(p.valor as Captura);
      else if (p.tipo === 'pagina') paginas.push(p.valor as Pagina);
      else if (p.tipo === 'copia') copias.push(p.valor as CopiaServidor);
    }
    // Videos: se rearman con sus tramos; si la grabación se cortó, hasta el último tramo guardado.
    for (const p of s.piezas.filter((x) => x.tipo === 'video')) {
      const { inicio, final } = p.valor as { inicio: InicioVideo; final: Partial<Video> | null };
      const tramos = s.tramos.filter((t) => t.videoId === inicio.id).map((t) => ({ datos: t.datos, meta: t.meta as Tramo }));
      if (tramos.length) videos.push(await videoDesdeTramos(inicio, tramos, final ?? undefined));
    }
    const c = s.cadena as { eslabones: Eslabon[]; sellos: SelloAvance[] } | null;
    if (c?.eslabones) restaurarCadena(c.eslabones, c.sellos ?? []);
    const extras = s.extras as { cuentas?: Cuenta[]; mensajes?: Mensaje[]; fuente?: 'whatsapp' | 'filas' | null } | null;
    if (extras) {
      cuentas = extras.cuentas ?? [];
      transcripcion.restaurar(extras.mensajes ?? [], extras.fuente ?? null);
    }
    estado(videos.some((v) => v.interrumpido) ? 'Recuperado. El video que se cortó quedó hasta el último tramo guardado.' : '');
  } catch {
    estado();
    mostrarError('No se pudo recuperar todo lo guardado.');
  }
  sesionGuardada = null;
  dibujar();
}

async function descartarGuardado() {
  $('retomar').hidden = true;
  sesionGuardada = null;
  await borrarSesion();
}

$('capturar').addEventListener('click', () => void capturar());
$('recargar').addEventListener('click', () => void recargarYCapturar());
$('grabar').addEventListener('click', () => void alternarVideo());
$('copia').addEventListener('click', () => void copiaDelServidor());
$('retomar-si').addEventListener('click', () => void retomar());
$('retomar-no').addEventListener('click', () => void descartarGuardado());
$('copiar-escrito').addEventListener('click', () => {
  if (!ultimo?.escrito) return;
  void navigator.clipboard.writeText(ultimo.escrito).then(
    () => estado('Texto para el escrito copiado: pegalo y adaptalo a tu caso.'),
    () => mostrarError('No se pudo copiar. Está también en el informe PDF.'),
  );
});
alCambiar(dibujar);
alGuardar(() => void guardarEstado('cadena', estadoCadena()));
$('subir').addEventListener('click', () => void automatica('arriba'));
$('bajar').addEventListener('click', () => void automatica('abajo'));
$('detener').addEventListener('click', () => {
  detener = true;
  estado('Deteniendo…');
});
$('sellar').addEventListener('click', () => void sellar());
$('nueva').addEventListener('click', reiniciar);
$('otra-vez-zip').addEventListener('click', () => ultimo && bajar(new Blob([ultimo.zip], { type: 'application/zip' }), `${ultimo.base}.zip`));
$('otra-vez-pdf').addEventListener('click', () => ultimo && bajar(ultimo.pdf, `${ultimo.base}.pdf`));
chrome.runtime.onMessage.addListener((m: { tipo?: string; tabId?: number }) => {
  if (!m?.tabId) return;
  if (m.tipo === 'pestana') {
    usarPestana(m.tabId);
    // Después de «Recargar y capturar», tocar el ícono da el permiso de nuevo y captura la página recién cargada.
    if (recarga && recarga.tabId === m.tabId && m.tabId === tabId) void capturar();
  }
  if (m.tipo === 'capturar') {
    usarPestana(m.tabId);
    if (m.tabId === tabId) void capturar();
  }
});
// Que no se cierre sin querer con capturas sin sellar.
window.addEventListener('beforeunload', (e) => {
  if ((capturas.length || videos.length || copias.length || grabacion) && !ultimo) e.preventDefault();
});
for (const k of document.querySelectorAll('.tecla-alt')) k.textContent = MAC ? 'Option' : 'Alt';
void mostrarPestana();
void seguirPestanaActiva();
void ofrecerRetomar();
dibujar();

// --- Elegir los sellos ---------------------------------------------------------------------------
// Los tres por defecto; la elección queda guardada. Al menos uno.

function enumerar(lista: readonly string[]): string {
  return lista.length > 1 ? `${lista.slice(0, -1).join(', ')} y ${lista[lista.length - 1]}` : (lista[0] ?? '');
}

function pintarServicios() {
  const elegidos = serviciosElegidos();
  for (const c of document.querySelectorAll<HTMLInputElement>('input[name="servicio"]')) {
    c.checked = elegidos.includes(c.value as Servicio);
    c.disabled = c.checked && elegidos.length === 1;
  }
  const rfc = elegidos.filter((s) => s !== 'Bitcoin');
  $('sellos-resumen').textContent = rfc.length ? `Sellos: ${enumerar(rfc)}` : 'Sellos: ninguna empresa (solo Bitcoin)';
  const btc = elegidos.includes('Bitcoin');
  $('bitcoin-opcion').classList.toggle('activo', btc);
  $('bitcoin-titulo').textContent = btc ? 'Sellado también en la blockchain de Bitcoin' : 'Sellar también en la blockchain de Bitcoin';
  $('bitcoin-pastilla').textContent = btc ? 'Activado' : 'Activar';
}
for (const c of document.querySelectorAll<HTMLInputElement>('input[name="servicio"]')) {
  c.addEventListener('change', () => {
    const marcados = [...document.querySelectorAll<HTMLInputElement>('input[name="servicio"]:checked')].map((x) => x.value as Servicio);
    if (marcados.length) guardarServicios(marcados);
    pintarServicios();
  });
}
pintarServicios();
