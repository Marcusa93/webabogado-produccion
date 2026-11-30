// MD5 sobre bytes (RFC 1321). Web Crypto no lo trae porque ya no es seguro
// contra ataques, pero peritos y escribanos todavía lo piden junto al SHA-256.

const S = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4,
  11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];

const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0);

export function md5(bytes: Uint8Array): string {
  const largo = bytes.length;
  // Relleno: 0x80, ceros hasta 56 mod 64, y el largo en bits (64 bits, little endian).
  const total = (((largo + 8) >>> 6) + 1) << 6;
  const datos = new Uint8Array(total);
  datos.set(bytes);
  datos[largo] = 0x80;
  const vista = new DataView(datos.buffer);
  vista.setUint32(total - 8, (largo << 3) >>> 0, true);
  vista.setUint32(total - 4, Math.floor(largo / 2 ** 29) >>> 0, true);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;
  const M = new Uint32Array(16);

  for (let bloque = 0; bloque < total; bloque += 64) {
    for (let j = 0; j < 16; j++) M[j] = vista.getUint32(bloque + j * 4, true);
    let a = a0;
    let b = b0;
    let c = c0;
    let d = d0;
    for (let i = 0; i < 64; i++) {
      let f: number;
      let g: number;
      if (i < 16) {
        f = (b & c) | (~b & d);
        g = i;
      } else if (i < 32) {
        f = (d & b) | (~d & c);
        g = (5 * i + 1) & 15;
      } else if (i < 48) {
        f = b ^ c ^ d;
        g = (3 * i + 5) & 15;
      } else {
        f = c ^ (b | ~d);
        g = (7 * i) & 15;
      }
      const suma = (a + f + K[i] + M[g]) | 0;
      a = d;
      d = c;
      c = b;
      b = (b + ((suma << S[i]) | (suma >>> (32 - S[i])))) | 0;
    }
    a0 = (a0 + a) | 0;
    b0 = (b0 + b) | 0;
    c0 = (c0 + c) | 0;
    d0 = (d0 + d) | 0;
  }

  const salida = new DataView(new ArrayBuffer(16));
  [a0, b0, c0, d0].forEach((v, i) => salida.setUint32(i * 4, v >>> 0, true));
  return Array.from(new Uint8Array(salida.buffer), (b) => b.toString(16).padStart(2, '0')).join('');
}
