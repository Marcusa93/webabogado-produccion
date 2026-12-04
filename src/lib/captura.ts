// «Sellá tu prueba», modo «Página web»: le pide a /api/captura que el servidor
// del estudio abra la página, arme el paquete .zip y lo selle. Acá se recibe el
// paquete, se vuelve a calcular su huella en el dispositivo (tiene que dar la
// misma que se selló) y se saca la vista previa para la pantalla y el PDF.

import { unzipSync } from 'fflate';
import { huella, todasLasHuellas, type Algoritmo } from '@/lib/huellas';
import { serviciosElegidos, type Registro, type Sello } from '@/lib/registro';

export interface DatosCaptura {
  pedido: string;
  final: string;
  titulo: string;
  inicio: string;
  fin: string;
  respuesta: { estado: number; texto: string; ip: string | null; puerto: number | null };
  tls: { protocolo: string | null; sujeto: string | null; emisor: string | null; desde: string | null; hasta: string | null } | null;
  redirecciones: string[];
  navegador: { nombre: string; version: string; userAgent: string; ventana: string; idioma: string; zonaHoraria: string; sesion: string };
  salida: { ip: string; descripcion: string };
  pagina: { alto: number; altoCapturado: number; recortada: boolean };
  solicitudes: number;
  bloqueadas: string[];
  archivos: { nombre: string; bytes: number; sha256: string }[];
}

export interface CapturaSellada {
  registro: Registro;
  sha256: string;
  /** La huella del paquete, recalculada acá, coincide con la sellada. */
  comprobada: boolean;
  huellas: Record<Algoritmo, string>;
  datos: DatosCaptura;
  zip: Uint8Array<ArrayBuffer>;
  /** El principio de la página (vista.jpg del paquete). */
  vista: Uint8Array<ArrayBuffer> | null;
  /** Nombre para el .zip, el PDF y los .tsr (sin extensión). */
  base: string;
}

const esSello = (s: unknown): s is Sello => {
  const v = s as Partial<Sello> | null;
  return !!v && typeof v.servicio === 'string' && typeof v.hora === 'string' && typeof v.tsr === 'string';
};

interface RespuestaCaptura {
  ok?: boolean;
  error?: unknown;
  numero?: unknown;
  registrado?: unknown;
  sellos?: unknown;
  ots?: unknown;
  sha256?: string;
  datos?: DatosCaptura;
  bytes?: unknown;
  descarga?: unknown;
}

/** Baja el paquete binario, avisando el avance (0 a 1). */
async function bajarPaquete(ruta: string, total: number, avance?: (parte: number) => void): Promise<Uint8Array<ArrayBuffer>> {
  const resp = await fetch(ruta);
  if (!resp.ok || !resp.body) throw new Error('No se pudo bajar el paquete. Volvé a capturar la página.');
  const lector = resp.body.getReader();
  const partes: Uint8Array[] = [];
  let recibidos = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    partes.push(value);
    recibidos += value.length;
    if (total) avance?.(Math.min(1, recibidos / total));
  }
  const zip = new Uint8Array(new ArrayBuffer(recibidos));
  let i = 0;
  for (const p of partes) {
    zip.set(p, i);
    i += p.length;
  }
  return zip;
}

export function nombreDeCaptura(url: string, fin: string): string {
  let host = 'pagina';
  try {
    host = new URL(url).hostname.replace(/^www\./, '');
  } catch {
    /* queda «pagina» */
  }
  const fecha = new Date(fin).toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Tucuman' }).replace(/-/g, '');
  return `Captura-web-${host.replace(/[^a-z0-9]+/gi, '-').slice(0, 40)}-${fecha}`;
}

export async function capturarPagina(
  url: string,
  enDescarga?: (parte: number, total: number) => void,
): Promise<CapturaSellada> {
  const ctrl = new AbortController();
  const reloj = window.setTimeout(() => ctrl.abort(), 150_000);
  let status = 0;
  let r: RespuestaCaptura | null = null;
  try {
    const resp = await fetch('/api/captura', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, servicios: serviciosElegidos() }),
      signal: ctrl.signal,
    });
    status = resp.status;
    r = (await resp.json().catch(() => null)) as RespuestaCaptura | null;
  } catch {
    throw new Error('No hubo respuesta del servidor. Revisá la conexión y probá de nuevo.');
  } finally {
    window.clearTimeout(reloj);
  }
  if (status !== 200 || !r?.ok || typeof r.descarga !== 'string' || !r.descarga.startsWith('/api/captura?t=')) {
    throw new Error(typeof r?.error === 'string' ? r.error : 'No se pudo capturar la página. Probá de nuevo en un rato.');
  }

  const total = Number(r.bytes) || 0;
  enDescarga?.(0, total);
  const zip = await bajarPaquete(r.descarga, total, (parte) => enDescarga?.(parte, total));
  const sha256 = String(r.sha256 ?? '');
  const huellas = await todasLasHuellas(zip);
  const comprobada = (await huella('SHA-256', zip)) === sha256;
  let vista: Uint8Array<ArrayBuffer> | null = null;
  try {
    const v = unzipSync(zip, { filter: (f) => f.name === 'vista.jpg' })['vista.jpg'];
    if (v) vista = new Uint8Array(v);
  } catch {
    vista = null;
  }
  const datos = r.datos as DatosCaptura;
  return {
    registro: {
      numero: typeof r.numero === 'string' ? r.numero : null,
      registrado: r.registrado === true,
      sellos: Array.isArray(r.sellos) ? r.sellos.filter(esSello) : [],
      ots: typeof r.ots === 'string' ? r.ots : null,
    },
    sha256,
    comprobada,
    huellas,
    datos,
    zip,
    vista,
    base: nombreDeCaptura(datos.final || url, datos.fin),
  };
}

/** Avisos sobre la captura, para la pantalla y el PDF. */
export function avisosDeCaptura(d: DatosCaptura): string[] {
  const avisos: string[] = [];
  if (d.respuesta.estado >= 400) {
    avisos.push(`La página respondió con un error (estado ${d.respuesta.estado}): la captura muestra esa respuesta.`);
  }
  let pedido = '';
  let final = '';
  try {
    pedido = new URL(d.pedido).hostname.replace(/^www\./, '');
    final = new URL(d.final).hostname.replace(/^www\./, '');
  } catch {
    /* sin comparar */
  }
  if (pedido && final && pedido !== final) avisos.push(`La dirección pedida llevó a otro sitio: ${final}.`);
  if (/login|signin|sign_in|accounts\.|iniciar|ingresar/i.test(d.final) && !/login|signin|iniciar|ingresar/i.test(d.pedido)) {
    avisos.push('La página pidió iniciar sesión: la captura muestra lo que se ve sin cuenta.');
  }
  if (d.pagina.recortada) {
    avisos.push(
      `La página medía ${d.pagina.alto.toLocaleString('es-AR')} píxeles de alto: la imagen se cortó en ` +
        `${d.pagina.altoCapturado.toLocaleString('es-AR')}. El código completo está en pagina.html y pagina.mhtml.`,
    );
  }
  if (d.bloqueadas.length) {
    avisos.push(`La página intentó ${d.bloqueadas.length} conexiones a direcciones no permitidas, que se bloquearon (detalle en datos.json).`);
  }
  return avisos;
}
