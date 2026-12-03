import { md5 } from './md5';
import type { PedidoHuellas, RespuestaHuellas } from './huellasWorker';

// Huellas digitales (hash) calculadas en el navegador: el archivo nunca sale
// del dispositivo. Textos y chats: SHA-* con Web Crypto y MD5 con src/lib/md5.ts.
// Archivos: por partes en Web Workers (src/lib/huellasWorker.ts), para aceptar
// videos grandes sin trabar la pantalla ni quedarse sin memoria.

export type Algoritmo = 'SHA-256' | 'SHA-512' | 'SHA-1' | 'MD5';

export const ALGORITMOS: Algoritmo[] = ['SHA-256', 'SHA-512', 'SHA-1', 'MD5'];

/** Tope de un archivo suelto. Por partes, el límite real es el tiempo: unos 20-50 MB por segundo en un celular. */
export const MAX_ARCHIVO = 2 * 1024 ** 3;
/** Sin Web Workers (navegadores muy viejos) se calcula de una vez en memoria: ahí el tope vuelve a 100 MB. */
const MAX_EN_MEMORIA = 100 * 1024 * 1024;

const hex = (buffer: ArrayBuffer) =>
  Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, '0')).join('');

export async function huella(algoritmo: Algoritmo, datos: Uint8Array<ArrayBuffer>): Promise<string> {
  if (algoritmo === 'MD5') return md5(datos);
  return hex(await crypto.subtle.digest(algoritmo, datos));
}

export async function todasLasHuellas(datos: Uint8Array<ArrayBuffer>): Promise<Record<Algoritmo, string>> {
  const [sha256, sha512, sha1] = await Promise.all([
    huella('SHA-256', datos),
    huella('SHA-512', datos),
    huella('SHA-1', datos),
  ]);
  return { 'SHA-256': sha256, 'SHA-512': sha512, 'SHA-1': sha1, MD5: md5(datos) };
}

export const bytesDeTexto = (texto: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(texto);

/**
 * Las cuatro huellas de un archivo, leyéndolo por partes. Con archivos grandes
 * reparte el trabajo en dos workers (SHA-512 es la más lenta y va sola), que
 * leen el archivo en paralelo. `onAvance` recibe de 0 a 1.
 */
export async function huellasDeArchivo(
  archivo: File,
  o: { onAvance?: (fraccion: number) => void; signal?: AbortSignal } = {},
): Promise<Record<Algoritmo, string>> {
  if (typeof Worker === 'undefined') {
    if (archivo.size > MAX_EN_MEMORIA) throw new Error('Este navegador no puede procesar archivos de más de 100 MB.');
    return todasLasHuellas(new Uint8Array(await archivo.arrayBuffer()));
  }
  const grupos: Algoritmo[][] = archivo.size < 32 * 1024 * 1024 ? [ALGORITMOS] : [['SHA-512'], ['SHA-256', 'SHA-1', 'MD5']];
  const leido = grupos.map(() => 0);
  const workers: Worker[] = [];
  const terminar = () => workers.forEach((w) => w.terminate());
  o.signal?.addEventListener('abort', terminar);

  try {
    const partes = await Promise.all(
      grupos.map(
        (algoritmos, i) =>
          new Promise<Partial<Record<Algoritmo, string>>>((resolver, rechazar) => {
            const w = new Worker(new URL('./huellasWorker.ts', import.meta.url), { type: 'module' });
            workers.push(w);
            o.signal?.addEventListener('abort', () => rechazar(new DOMException('Cancelado', 'AbortError')));
            w.onerror = (e) => rechazar(new Error(e.message || 'No se pudo calcular la huella.'));
            w.onmessage = (e: MessageEvent<RespuestaHuellas>) => {
              const r = e.data;
              if (r.tipo === 'avance') {
                leido[i] = r.leido;
                o.onAvance?.(leido.reduce((a, b) => a + b, 0) / (archivo.size * grupos.length || 1));
              } else if (r.tipo === 'listo') resolver(r.huellas);
              else rechazar(new Error(r.mensaje));
            };
            w.postMessage({ archivo, algoritmos } satisfies PedidoHuellas);
          }),
      ),
    );
    return Object.assign({}, ...partes) as Record<Algoritmo, string>;
  } finally {
    terminar();
    o.signal?.removeEventListener('abort', terminar);
  }
}
