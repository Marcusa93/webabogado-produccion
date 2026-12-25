// Credencial de una recepción: el id que dio MR System más una firma. El navegador la devuelve en cada paso, así
// nadie puede escribir en la recepción de otra persona probando ids.

import { createHmac, timingSafeEqual } from 'node:crypto';

const firma = (id: string, secreto: string) => createHmac('sha256', secreto).update(`recepcion:${id}`).digest('hex');

export function crearToken(id: string, secreto: string): string {
  return `${id}.${firma(id, secreto)}`;
}

/** El id si la firma es válida; null si no. */
export function idDeToken(token: unknown, secreto: string): string | null {
  if (typeof token !== 'string') return null;
  const [id, f] = token.split('.');
  if (!id || !f || !/^[0-9a-f]{64}$/.test(f)) return null;
  return timingSafeEqual(Buffer.from(f, 'hex'), Buffer.from(firma(id, secreto), 'hex')) ? id : null;
}
