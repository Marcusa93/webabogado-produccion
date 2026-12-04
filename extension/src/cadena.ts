// Sellos de avance: mientras la persona captura o graba, cada pieza (una captura, un tramo de 10 s de video) se
// suma a una cadena con su huella SHA-256, y cada pocos segundos se sella la huella de la cadena entera hasta ese
// momento (POST /api/informes con tipo «avance»: un servicio, sin registro). Así cada pieza queda sellada a los
// pocos segundos de hacerse, y su hora no depende del reloj de la computadora.
//
// La huella de la cadena hasta la pieza N es la SHA-256 del texto formado por las huellas de las piezas 1 a N,
// en minúsculas y una por línea (cada una seguida de un salto de línea). Se puede rehacer con:
//   printf '%s\n' <huella1> <huella2> … | shasum -a 256
// Si la persona quita una captura, su huella sigue en la cadena (marcada como quitada): si no, los sellos
// anteriores dejarían de verificar.

import { bytesDeTexto, huella } from '@/lib/huellas';
import { serviciosElegidos, type Sello } from '@/lib/registro';

const API = 'https://www.marcorossi.com.ar/api/informes';
/** Como mucho un sello de avance cada tanto: alcanza para acotar la hora y no satura a los selladores. */
const ESPACIO_MS = 10_000;

export type TipoEslabon = 'captura' | 'tramo';

export interface Eslabon {
  n: number;
  tipo: TipoEslabon;
  /** Identificador interno de la pieza (la captura o el tramo de video). */
  ref: string;
  sha256: string;
  hora: string;
  quitado?: boolean;
}

export interface SelloAvance extends Sello {
  /** Cuántas piezas de la cadena cubre (las primeras N). */
  cubre: number;
  /** Huella de la cadena hasta la pieza N: lo que se selló. */
  huella: string;
}

let eslabones: Eslabon[] = [];
let sellos: SelloAvance[] = [];
let enCurso: Promise<void> | null = null;
let programado: ReturnType<typeof setTimeout> | null = null;
let ultimoPedido = 0;
let oyente: () => void = () => {};
let guardar: () => void = () => {};

export const cadena = () => eslabones;
export const sellosAvance = () => sellos;
export const alCambiar = (fn: () => void) => {
  oyente = fn;
};
/** Para guardar la cadena en la computadora cada vez que cambia (guardado.ts). */
export const alGuardar = (fn: () => void) => {
  guardar = fn;
};

export const estadoCadena = () => ({ eslabones, sellos });

/** Al retomar una sesión guardada. */
export function restaurarCadena(e: Eslabon[], s: SelloAvance[]) {
  eslabones = e;
  sellos = s;
  oyente();
  const cubierto = sellos[sellos.length - 1]?.cubre ?? 0;
  if (eslabones.length > cubierto) programar();
}

export function huellaDeCadena(hasta: number): Promise<string> {
  const texto = eslabones
    .slice(0, hasta)
    .map((e) => `${e.sha256}\n`)
    .join('');
  return huella('SHA-256', bytesDeTexto(texto));
}

/** Suma una pieza a la cadena y programa el próximo sello. */
export function agregar(tipo: TipoEslabon, ref: string, sha256: string, hora: string) {
  eslabones.push({ n: eslabones.length + 1, tipo, ref, sha256, hora });
  guardar();
  programar();
}

export function quitar(ref: string) {
  for (const e of eslabones) if (e.ref === ref) e.quitado = true;
  guardar();
}

/** El primer sello que cubre la pieza: la hora a la que, a más tardar, ya existía. */
export function selladaPor(ref: string): SelloAvance | null {
  const e = eslabones.find((x) => x.ref === ref);
  if (!e) return null;
  return sellos.find((s) => s.cubre >= e.n) ?? null;
}

function programar() {
  if (programado || enCurso) return;
  const espera = Math.max(0, ultimoPedido + ESPACIO_MS - Date.now());
  programado = setTimeout(() => {
    programado = null;
    enCurso = sellarAhora().finally(() => {
      enCurso = null;
      const cubierto = sellos[sellos.length - 1]?.cubre ?? 0;
      if (eslabones.length > cubierto) programar();
    });
  }, espera);
}

async function sellarAhora() {
  const cubre = eslabones.length;
  if (!cubre || (sellos[sellos.length - 1]?.cubre ?? 0) >= cubre) return;
  ultimoPedido = Date.now();
  // Solo con los selladores que eligió la persona (Bitcoin no sirve acá: tarda horas en completarse).
  const rfc = serviciosElegidos().filter((x) => x !== 'Bitcoin');
  if (!rfc.length) return;
  const generacion = eslabones;
  const h = await huellaDeCadena(cubre);
  const ctrl = new AbortController();
  const reloj = setTimeout(() => ctrl.abort(), 20_000);
  try {
    const r = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sha256: h, tipo: 'avance', servicios: rfc }),
      signal: ctrl.signal,
    });
    const d = await r.json().catch(() => null);
    const sello: Sello | undefined = d?.ok && Array.isArray(d.sellos) ? d.sellos[0] : undefined;
    // Si mientras tanto se empezó de nuevo, este sello ya no corresponde.
    if (sello && generacion === eslabones) {
      sellos.push({ ...sello, cubre, huella: h });
      guardar();
      oyente();
    }
  } catch {
    /* sin conexión o sin sello: el paquete final se sella igual */
  } finally {
    clearTimeout(reloj);
  }
}

/** Espera el sello que esté en camino (antes de armar el paquete). */
export async function esperarSellos() {
  if (enCurso) await enCurso;
}

export function reiniciarCadena() {
  if (programado) clearTimeout(programado);
  programado = null;
  eslabones = [];
  sellos = [];
  oyente();
}
