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
  /** Comprobante OpenTimestamps (sello en Bitcoin), en base64. Nace pendiente y se completa en unas horas. */
  ots?: string | null;
}

export type TipoInforme = 'archivo' | 'texto' | 'chat' | 'web';

/** Servicios de sellado que se pueden elegir. Bitcoin es opcional: por defecto, Sectigo y DigiCert. */
export const SERVICIOS = ['Sectigo', 'DigiCert', 'Bitcoin'] as const;
export type Servicio = (typeof SERVICIOS)[number];
export const SERVICIOS_POR_DEFECTO: Servicio[] = ['Sectigo', 'DigiCert'];
const CLAVE_SERVICIOS = 'sellos-elegidos-2';

/** Los que eligió la persona la última vez (quedan guardados en su navegador). */
export function serviciosElegidos(): Servicio[] {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE_SERVICIOS) ?? 'null');
    const elegidos = Array.isArray(v) ? SERVICIOS.filter((s) => v.includes(s)) : [];
    return elegidos.length ? elegidos : [...SERVICIOS_POR_DEFECTO];
  } catch {
    return [...SERVICIOS_POR_DEFECTO];
  }
}

export function guardarServicios(servicios: Servicio[]) {
  try {
    localStorage.setItem(CLAVE_SERVICIOS, JSON.stringify(servicios));
  } catch {
    /* sin almacenamiento: vale para esta vez */
  }
}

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
export async function registrarInforme(sha256: string, tipo: TipoInforme, servicios = serviciosElegidos()): Promise<Registro | null> {
  const { status, datos } = await pedir('/api/informes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sha256, tipo, servicios }),
  });
  if (status !== 200 || !datos?.ok) return null;
  return {
    numero: typeof datos.numero === 'string' ? datos.numero : null,
    registrado: datos.registrado === true,
    sellos: Array.isArray(datos.sellos) ? datos.sellos.filter(esSello) : [],
    ots: typeof datos.ots === 'string' ? datos.ots : null,
  };
}

/** Estado del sello en Bitcoin (OpenTimestamps), tal como lo comprobó el servidor al consultar. */
export interface BitcoinRegistrado {
  /** Comprobante .ots en base64 (el más completo que se tiene). */
  ots: string;
  /** Calendarios que todavía no lo escribieron en Bitcoin. */
  pendientes: number;
  bloque?: number;
  hora?: string;
  /** El bloque tiene esa raíz: lo comprobó contra dos exploradores públicos de Bitcoin. */
  verificado: boolean;
}

/** Resellado de conservación: vuelve a sellar la huella del informe junto con todos los sellos anteriores. */
export interface ReselloRegistrado {
  hora: string;
  huella: string;
  /** La huella rehecha coincide con la sellada. */
  coincide: boolean;
  sellos: Sello[];
  bitcoin: BitcoinRegistrado | null;
}

export interface InformeRegistrado {
  numero: string;
  sha256: string;
  tipo: TipoInforme;
  creado: string;
  sellos: Sello[];
  bitcoin?: BitcoinRegistrado | null;
  resellos?: ReselloRegistrado[];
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

export const descargarTsr = (sello: Sello, nombre: string) => descargarBase64(sello.tsr, nombre, 'application/timestamp-reply');

/** El comprobante del sello en Bitcoin: se verifica con `ots verify` o en opentimestamps.org. */
export const descargarOts = (ots: string, nombre: string) => descargarBase64(ots, nombre, 'application/vnd.opentimestamps.v1');

function descargarBase64(base64: string, nombre: string, tipo: string) {
  const binario = atob(base64);
  const bytes = Uint8Array.from(binario, (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: tipo }));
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
