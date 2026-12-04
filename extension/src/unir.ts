// «Página unida»: con las capturas automáticas de un chat o una página larga, arma una sola imagen de corrido
// para leerla en el informe PDF, sin saltos ni repeticiones. Es una ayuda de lectura: los archivos originales
// (captura-NN.png, con sus huellas y sellos) no se tocan y son la prueba.
//
// Cómo se unen: cada par de capturas seguidas se superpone (la automática avanza un 80 % de lo visible), y el
// punto de unión se busca comparando la imagen, fila por fila, no con la posición del desplazamiento: en los chats
// esa posición cambia cuando la página carga mensajes anteriores. Si un par no coincide con claridad, la tira se
// corta ahí: antes que una imagen mal unida, dos tiras. Si la captura fue de un panel (la conversación), se usa
// solo ese recuadro, así no se repiten la barra de arriba ni la lista de chats.

import type { VistaImagen } from '@/lib/vistaImagen';

export interface Recorte {
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

export interface CapturaParaUnir {
  png: Uint8Array<ArrayBuffer>;
  url: string;
  ventana: string;
  desplazamiento: number;
  automatica?: 'arriba' | 'abajo';
  contenedor?: boolean;
  recorte?: Recorte;
}

export interface Tira {
  /** Índices de las capturas usadas (de arriba abajo en la página). */
  capturas: number[];
  url: string;
  /** La tira cortada en trozos que entran en una hoja A4. */
  piezas: VistaImagen[];
}

const ANCHO_MAX = 1000;
const CHICO = 160;
const ERROR_MAX = 7; // diferencia media por píxel (0 a 255) que se acepta como «la misma imagen»
const MAX_TIRAS = 6;

/** Capturas automáticas seguidas de la misma página y en el mismo sentido. */
function corridas(lista: CapturaParaUnir[]): number[][] {
  const grupos: number[][] = [];
  let actual: number[] = [];
  const mismo = (a: CapturaParaUnir, b: CapturaParaUnir) =>
    a.automatica === b.automatica && a.url === b.url && Boolean(a.contenedor) === Boolean(b.contenedor) && a.ventana === b.ventana;
  lista.forEach((c, i) => {
    const previa = actual.length ? lista[actual[actual.length - 1]!] : null;
    if (c.automatica && (!previa || mismo(previa, c))) actual.push(i);
    else {
      if (actual.length >= 2) grupos.push(actual);
      actual = c.automatica ? [i] : [];
    }
  });
  if (actual.length >= 2) grupos.push(actual);
  return grupos;
}

async function cargar(c: CapturaParaUnir, ancho: number): Promise<ImageBitmap> {
  const base = await createImageBitmap(new Blob([c.png], { type: 'image/png' }));
  try {
    const vw = Number(c.ventana.split('×')[0]) || base.width;
    const dpr = base.width / vw;
    const r = c.recorte ?? { x: 0, y: 0, ancho: vw, alto: base.height / dpr };
    const sx = Math.max(0, Math.round(r.x * dpr));
    const sy = Math.max(0, Math.round(r.y * dpr));
    const sw = Math.min(base.width - sx, Math.round(r.ancho * dpr));
    const sh = Math.min(base.height - sy, Math.round(r.alto * dpr));
    if (sw < 50 || sh < 50) throw new Error('recorte vacío');
    return await createImageBitmap(base, sx, sy, sw, sh, { resizeWidth: Math.min(ancho, sw), resizeQuality: 'high' });
  } finally {
    base.close();
  }
}

/** Cada fila de la imagen en grises, achicada a CHICO de ancho (y de alto, salvo que `completa`). */
async function filas(bm: ImageBitmap, completa = false): Promise<Float32Array[]> {
  const alto = completa ? bm.height : Math.max(1, Math.round((bm.height * CHICO) / bm.width));
  const lienzo = new OffscreenCanvas(CHICO, alto);
  const ctx = lienzo.getContext('2d')!;
  ctx.drawImage(bm, 0, 0, CHICO, alto);
  const px = ctx.getImageData(0, 0, CHICO, alto).data;
  return Array.from({ length: alto }, (_, y) => {
    const f = new Float32Array(CHICO);
    for (let x = 0; x < CHICO; x++) {
      const i = (y * CHICO + x) * 4;
      f[x] = 0.299 * px[i]! + 0.587 * px[i + 1]! + 0.114 * px[i + 2]!;
    }
    return f;
  });
}

const diferencia = (a: Float32Array, b: Float32Array) => {
  let s = 0;
  for (let x = 0; x < a.length; x++) s += Math.abs(a[x]! - b[x]!);
  return s / a.length;
};
const variacion = (f: Float32Array[]) => {
  let s = 0;
  for (let y = 1; y < f.length; y++) s += diferencia(f[y]!, f[y - 1]!);
  return s / Math.max(1, f.length - 1);
};

/**
 * Cuánto más abajo empieza `b` que `a` (en filas de la imagen chica), o null si no se superponen con claridad.
 * `esperado` es lo que se movió según el desplazamiento (puede no servir en los chats).
 */
function union(
  a: Float32Array[],
  b: Float32Array[],
  esperado: number,
  { rango, guardar = 0.85, barras = true }: { rango?: [number, number]; guardar?: number; barras?: boolean } = {},
): number | null {
  const h = Math.min(a.length, b.length);
  let mejor: { d: number; puntaje: number; error: number } | null = null;
  const [desde, hasta] = rango ?? [Math.round(h * 0.03), h - Math.round(h * 0.08)];
  for (let d = Math.max(1, desde); d <= Math.min(h - 6, hasta); d++) {
    const solapa = h - d;
    // Se saltean las primeras filas de `b` (una barra fija arriba) y las últimas de `a` (una barra fija abajo).
    // Con la página entera puede haber barras fijas; en el recuadro de una conversación, no.
    const j0 = Math.min(Math.round(h * (barras ? 0.12 : 0.01)), Math.max(0, solapa - 12));
    const j1 = solapa - Math.min(Math.round(h * (barras ? 0.04 : 0.01)), Math.floor(solapa / 4));
    if (j1 - j0 < 6) continue;
    const difs: number[] = [];
    for (let j = j0; j < j1; j++) difs.push(diferencia(a[d + j]!, b[j]!));
    difs.sort((x, y) => x - y);
    // En chico se descartan las filas que peor coinciden (una barra fija o un aviso que apareció); en el ajuste
    // fino cuentan todas, porque los bordes de los mensajes son justo los que marcan el píxel exacto.
    const util = difs.slice(0, Math.max(1, Math.round(difs.length * guardar)));
    const error = util.reduce((s, x) => s + x, 0) / util.length;
    // A igual error, la unión que más se acerca a lo esperado (en una zona lisa, cualquier corrimiento «coincide»).
    const puntaje = error + (2 * Math.abs(d - esperado)) / h;
    if (!mejor || puntaje < mejor.puntaje) mejor = { d, puntaje, error };
  }
  if (!mejor || mejor.error > ERROR_MAX) return null;
  return mejor.d;
}

/** `corrimientos[k]`: cuánto más abajo empieza la imagen k que la anterior, en fracción del alto de la anterior. */
async function armarTira(imagenes: ImageBitmap[], corrimientos: number[]): Promise<VistaImagen[]> {
  // Tramos de cada imagen que se dibujan: la primera entera, de las demás solo lo nuevo (sin repetir la solapa).
  const ancho = Math.min(...imagenes.map((i) => i.width));
  const tramos: { img: ImageBitmap; desde: number; hasta: number; y: number }[] = [];
  let y = 0;
  let altoPrevio = 0;
  for (let k = 0; k < imagenes.length; k++) {
    const img = imagenes[k]!;
    const escala = ancho / img.width;
    const alto = img.height * escala;
    if (k === 0) {
      tramos.push({ img, desde: 0, hasta: img.height, y: 0 });
      y = alto;
    } else {
      // Empieza `corrimiento` más abajo que la anterior: lo nuevo es lo que queda por debajo de la anterior.
      const corrimiento = (corrimientos[k] ?? 0) * altoPrevio;
      const nuevo = Math.max(0, Math.min(alto, corrimiento + alto - altoPrevio));
      tramos.push({ img, desde: (alto - nuevo) / escala, hasta: img.height, y });
      y += nuevo;
    }
    altoPrevio = alto;
  }
  const total = Math.round(y);
  const altoPieza = Math.round(ancho * 1.38);
  const piezas: VistaImagen[] = [];
  for (let desde = 0; desde < total && piezas.length < 40; desde += altoPieza) {
    const alto = Math.min(altoPieza, total - desde);
    if (alto < 30) break;
    const lienzo = new OffscreenCanvas(ancho, alto);
    const ctx = lienzo.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, ancho, alto);
    for (const t of tramos) {
      const escala = ancho / t.img.width;
      const top = t.y;
      const bottom = t.y + (t.hasta - t.desde) * escala;
      if (bottom <= desde || top >= desde + alto) continue;
      ctx.drawImage(t.img, 0, t.desde, t.img.width, t.hasta - t.desde, 0, top - desde, ancho, (t.hasta - t.desde) * escala);
    }
    const blob = await lienzo.convertToBlob({ type: 'image/jpeg', quality: 0.82 });
    piezas.push({ jpeg: new Uint8Array(await blob.arrayBuffer()), ancho, alto });
  }
  return piezas;
}

export async function unirCapturas(lista: CapturaParaUnir[]): Promise<Tira[]> {
  const tiras: Tira[] = [];
  for (const grupo of corridas(lista)) {
    if (tiras.length >= MAX_TIRAS) break;
    // De arriba abajo en la página: subiendo, la última captura es la de más arriba.
    const orden = lista[grupo[0]!]!.automatica === 'arriba' ? [...grupo].reverse() : grupo;
    const imagenes: ImageBitmap[] = [];
    try {
      for (const i of orden) imagenes.push(await cargar(lista[i]!, ANCHO_MAX));
      const chicas = await Promise.all(imagenes.map((i) => filas(i)));
      const finas = await Promise.all(imagenes.map((i) => filas(i, true)));
      // Cortes donde un par no coincide: cada parte de dos o más capturas es una tira.
      let inicio = 0;
      const corrimientos: number[] = [];
      const cerrar = async (fin: number) => {
        if (fin - inicio >= 2 && tiras.length < MAX_TIRAS) {
          const piezas = await armarTira(imagenes.slice(inicio, fin), corrimientos.slice(inicio, fin));
          if (piezas.length) tiras.push({ capturas: orden.slice(inicio, fin), url: lista[orden[0]!]!.url, piezas });
        }
        inicio = fin;
      };
      for (let k = 1; k < orden.length; k++) {
        const a = chicas[k - 1]!;
        const b = chicas[k]!;
        const ca = lista[orden[k - 1]!]!;
        const cb = lista[orden[k]!]!;
        const escalaChica = a.length / (imagenes[k - 1]!.height || 1);
        const vw = Number(ca.ventana.split('×')[0]) || 1;
        const cssAImg = (imagenes[k - 1]!.width / ((ca.recorte?.ancho ?? vw) || 1)) * escalaChica;
        const esperado = Math.abs(cb.desplazamiento - ca.desplazamiento) * cssAImg || a.length * 0.8;
        const barras = !cb.recorte;
        const d = variacion(a) < 0.5 ? null : union(a, b, esperado, { barras });
        if (d === null) {
          await cerrar(k);
          continue;
        }
        // Ajuste fino a resolución completa, alrededor de la unión encontrada en chico.
        const fa = finas[k - 1]!;
        const aprox = Math.round((d / a.length) * fa.length);
        const margen = Math.ceil(fa.length / a.length) + 3;
        const fino = union(fa, finas[k]!, aprox, { rango: [aprox - margen, aprox + margen], guardar: 1, barras }) ?? aprox;
        corrimientos[k] = fino / fa.length;
      }
      await cerrar(orden.length);
    } catch {
      /* sin tira para este grupo: quedan las capturas sueltas */
    } finally {
      imagenes.forEach((i) => i.close());
    }
  }
  return tiras;
}
