import { md5 } from './md5';

// Huellas digitales (hash) calculadas en el navegador: el archivo nunca sale
// del dispositivo. SHA-* con Web Crypto; MD5 con src/lib/md5.ts.

export type Algoritmo = 'SHA-256' | 'SHA-512' | 'SHA-1' | 'MD5';

export const ALGORITMOS: Algoritmo[] = ['SHA-256', 'SHA-512', 'SHA-1', 'MD5'];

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
