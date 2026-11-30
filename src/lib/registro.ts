// Sellos de tiempo y registro de los informes del hasheador (api/informes.ts).
// Se manda SOLO la huella SHA-256 y el tipo de informe: nunca el archivo, su
// nombre ni la declaración de quien lo genera.

export interface Sello {
  /** Quién lo emitió: "Sectigo" o "DigiCert". */
  servicio: string;
  /** Hora del sello, ISO 8601 en UTC. */
  hora: string;
  serie: string;
  politica: string;
  /** Certificado que firmó, p. ej. "Sectigo Public Time Stamping Signer R37 (Sectigo Limited)". */
  firmante: string;
  /** Respuesta RFC 3161 completa (.tsr) en base64. */
  tsr: string;
  /** Solo en la consulta: si el servidor lo volvió a verificar con OpenSSL. */
  verificado?: boolean;
}

export interface Registro {
  /** Número de informe del registro (null si el registro no respondió). */
  numero: string | null;
  registrado: boolean;
  sellos: Sello[];
}

export type TipoInforme = 'archivo' | 'texto' | 'chat' | 'web';

export const URL_VERIFICAR = 'https://www.marcorossi.com.ar/verificar';
export const urlDeVerificacion = (numero: string) => `${URL_VERIFICAR}?n=${encodeURIComponent(numero)}`;

async function pedir(url: string, opciones: RequestInit = {}, ms = 25_000) {
  const ctrl = new AbortController();
  const reloj = window.setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { ...opciones, signal: ctrl.signal });
    return { status: r.status, datos: await r.json().catch(() => null) };
  } catch {
    return { status: 0, datos: null };
  } finally {
    window.clearTimeout(reloj);
  }
}

const esSello = (s: any): s is Sello =>
  s && typeof s.servicio === 'string' && typeof s.hora === 'string' && typeof s.tsr === 'string';

/** Pide los dos sellos y registra el informe. null si el servidor no respondió. */
export async function registrarInforme(sha256: string, tipo: TipoInforme): Promise<Registro | null> {
  const { status, datos } = await pedir('/api/informes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sha256, tipo }),
  });
  if (status !== 200 || !datos?.ok) return null;
  return {
    numero: typeof datos.numero === 'string' ? datos.numero : null,
    registrado: datos.registrado === true,
    sellos: Array.isArray(datos.sellos) ? datos.sellos.filter(esSello) : [],
  };
}

export interface InformeRegistrado {
  numero: string;
  sha256: string;
  tipo: TipoInforme;
  creado: string;
  sellos: Sello[];
}

/** undefined: el registro no respondió; null: no existe ese número. */
export async function consultarInforme(numero: string): Promise<InformeRegistrado | null | undefined> {
  const { status, datos } = await pedir(`/api/informes?n=${encodeURIComponent(numero)}`, {}, 20_000);
  if (status !== 200 || !datos?.ok) return undefined;
  return datos.informe ?? null;
}

export async function buscarPorHuella(
  sha256: string,
): Promise<{ numero: string; tipo: TipoInforme; creado: string }[] | undefined> {
  const { status, datos } = await pedir(`/api/informes?sha256=${encodeURIComponent(sha256)}`, {}, 20_000);
  if (status !== 200 || !datos?.ok) return undefined;
  return Array.isArray(datos.informes) ? datos.informes : [];
}

export function descargarTsr(sello: Sello, nombre: string) {
  const binario = atob(sello.tsr);
  const bytes = Uint8Array.from(binario, (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/timestamp-reply' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Nombre del .tsr de cada sello: "<base>-Sectigo.tsr". */
export const nombreTsr = (base: string, sello: Pick<Sello, 'servicio'>) => `${base}-${sello.servicio}.tsr`;
