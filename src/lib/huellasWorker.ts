// Calcula huellas de un archivo por partes, fuera de la pantalla (Web Worker).
// Lee de a 8 MB: sirve para videos de varios GB sin cargarlos enteros en memoria.
// SHA-* y MD5 de @noble/hashes (auditada, sin WASM: no hace falta tocar la CSP).

import { sha256, sha512 } from '@noble/hashes/sha2.js';
import { md5, sha1 } from '@noble/hashes/legacy.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import type { Algoritmo } from './huellas';

export type PedidoHuellas = { archivo: File; algoritmos: Algoritmo[] };
export type RespuestaHuellas =
  | { tipo: 'avance'; leido: number }
  | { tipo: 'listo'; huellas: Partial<Record<Algoritmo, string>> }
  | { tipo: 'error'; mensaje: string };

const CREAR = {
  'SHA-256': () => sha256.create(),
  'SHA-512': () => sha512.create(),
  'SHA-1': () => sha1.create(),
  MD5: () => md5.create(),
} as const;

const PARTE = 8 * 1024 * 1024;

const responder = (r: RespuestaHuellas) => (self as unknown as Worker).postMessage(r);

self.onmessage = async (e: MessageEvent<PedidoHuellas>) => {
  const { archivo, algoritmos } = e.data;
  try {
    const hashes = algoritmos.map((a) => CREAR[a]());
    for (let desde = 0; desde < archivo.size; desde += PARTE) {
      const parte = new Uint8Array(await archivo.slice(desde, desde + PARTE).arrayBuffer());
      for (const h of hashes) h.update(parte);
      responder({ tipo: 'avance', leido: Math.min(desde + PARTE, archivo.size) });
    }
    responder({
      tipo: 'listo',
      huellas: Object.fromEntries(algoritmos.map((a, i) => [a, bytesToHex(hashes[i]!.digest())])),
    });
  } catch (err) {
    responder({ tipo: 'error', mensaje: err instanceof Error ? err.message : String(err) });
  }
};
