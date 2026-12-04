// Verificación completa de un paquete .zip de la extensión «Sellá tu prueba» (extension/), en el navegador:
// el paquete no se sube. Abre el .zip, lee datos.json y comprueba:
//   - cada archivo listado (capturas, páginas MHTML, videos, copias del servidor) contra su huella SHA-256;
//   - cada tramo de video, por su posición de bytes dentro del archivo;
//   - la cadena de sellos de avance: cada pieza contra su archivo, y la huella de la cadena hasta cada sello
//     (SHA-256 del texto con las huellas de las piezas 1..N, cada una seguida de "\n").
// Los sellos (.tsr) los verifica el servidor con OpenSSL (POST /api/informes tipo «verificar_sello») y el registro
// se consulta por huella: eso lo hace la pantalla (src/components/VerificarPaquete.tsx).
// Tolera paquetes viejos (1.1.x, sin videos ni cadena) y campos que no conoce.

import { unzipSync } from 'fflate';
import { bytesDeTexto, huella } from '@/lib/huellas';

export type EstadoArchivo = 'coincide' | 'distinto' | 'falta';

export interface ArchivoRevisado {
  archivo: string;
  tipo: 'captura' | 'pagina' | 'video' | 'copia' | 'tramo';
  detalle: string;
  estado: EstadoArchivo;
  esperado: string;
  obtenido: string | null;
}

export interface VideoRevisado {
  archivo: string;
  estado: EstadoArchivo;
  tramos: ArchivoRevisado[];
}

export interface PiezaRevisada {
  n: number;
  tipo: string;
  archivo: string | null;
  sha256: string;
  quitada: boolean;
  /** Si la huella de la pieza coincide con la del archivo (o del tramo) que dice ser; null si no se puede comprobar. */
  coincide: boolean | null;
}

export interface SelloAvanceRevisado {
  archivo: string | null;
  cubre: number;
  servicio: string;
  hora: string;
  /** Huella que dice datos.json que se selló. */
  huella: string;
  /** Huella de la cadena recalculada hasta `cubre`. */
  calculada: string | null;
  /** .tsr en base64, si está en el paquete (para verificarlo en el servidor). */
  tsr: string | null;
}

export interface CopiaRevisada {
  archivo: string;
  url: string;
  numero: string | null;
  estado: EstadoArchivo;
  sha256: string | null;
}

export interface AnalisisPaquete {
  herramienta: string;
  version: string;
  extension: string | null;
  creado: string | null;
  sesion: string | null;
  archivos: ArchivoRevisado[];
  videos: VideoRevisado[];
  copias: CopiaRevisada[];
  cadena: { piezas: PiezaRevisada[]; sellos: SelloAvanceRevisado[] } | null;
  /** Archivos del .zip que datos.json no menciona (además de datos.json, LEEME.txt y los sellos de avance). */
  sinListar: string[];
  /** Problemas de la cadena o del paquete en general. */
  problemas: string[];
}

type Datos = Record<string, unknown>;

const lista = (v: unknown): Datos[] => (Array.isArray(v) ? v.filter((x): x is Datos => !!x && typeof x === 'object') : []);
const texto = (v: unknown): string | null => (typeof v === 'string' ? v : null);
const numero = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const hexa = (v: unknown): string | null => (typeof v === 'string' && /^[0-9a-f]{64}$/i.test(v) ? v.toLowerCase() : null);

/** Es un paquete de la extensión si trae datos.json con la herramienta «extensión para el navegador». */
export function leerDatosExtension(archivos: Record<string, Uint8Array>): Datos | null {
  const crudo = archivos['datos.json'];
  if (!crudo) return null;
  try {
    const d = JSON.parse(new TextDecoder().decode(crudo)) as Datos;
    const h = texto(d.herramienta) ?? '';
    return /extensi[oó]n para el navegador/i.test(h) ? d : null;
  } catch {
    return null;
  }
}

/** Abre el .zip. null si no es un .zip o no es un paquete de la extensión. */
export function abrirPaquete(zip: Uint8Array): { archivos: Record<string, Uint8Array>; datos: Datos } | null {
  // «PK\x03\x04»: si no empieza así, no es un .zip.
  if (zip.length < 4 || zip[0] !== 0x50 || zip[1] !== 0x4b) return null;
  let archivos: Record<string, Uint8Array>;
  try {
    archivos = unzipSync(zip);
  } catch {
    return null;
  }
  const datos = leerDatosExtension(archivos);
  return datos ? { archivos, datos } : null;
}

const sha = (b: Uint8Array) => huella('SHA-256', b as Uint8Array<ArrayBuffer>);

function base64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Huella de la cadena hasta la pieza N: SHA-256 de «huella\n» de las piezas 1..N. */
export const huellaDeCadena = (huellas: string[]) => huella('SHA-256', bytesDeTexto(huellas.map((h) => `${h}\n`).join('')));

export async function analizarPaquete(zip: Uint8Array): Promise<AnalisisPaquete | null> {
  const abierto = abrirPaquete(zip);
  if (!abierto) return null;
  const { archivos, datos } = abierto;
  const listados = new Set<string>(['datos.json', 'LEEME.txt']);
  const problemas: string[] = [];
  const calculadas = new Map<string, string>();

  const revisar = async (
    archivo: string | null,
    esperado: string | null,
    tipo: ArchivoRevisado['tipo'],
    detalle: string,
  ): Promise<ArchivoRevisado | null> => {
    if (!archivo || !esperado) return null;
    listados.add(archivo);
    const contenido = archivos[archivo];
    if (!contenido) return { archivo, tipo, detalle, estado: 'falta', esperado, obtenido: null };
    const obtenido = await sha(contenido);
    calculadas.set(archivo, obtenido);
    return { archivo, tipo, detalle, estado: obtenido === esperado ? 'coincide' : 'distinto', esperado, obtenido };
  };

  const revisados: ArchivoRevisado[] = [];
  for (const c of lista(datos.capturas)) {
    const r = await revisar(texto(c.archivo), hexa(c.sha256), 'captura', texto(c.url) ?? 'Captura');
    if (r) revisados.push(r);
  }
  for (const p of lista(datos.paginas)) {
    const r = await revisar(texto(p.archivo), hexa(p.sha256), 'pagina', texto(p.url) ?? 'Página guardada');
    if (r) revisados.push(r);
  }

  // Videos y sus tramos (por posición de bytes).
  const videos: VideoRevisado[] = [];
  const tramoPorNombre = new Map<string, ArchivoRevisado>();
  for (const v of lista(datos.videos)) {
    const r = await revisar(texto(v.archivo), hexa(v.sha256), 'video', texto(v.url) ?? 'Video');
    if (!r) continue;
    revisados.push(r);
    const contenido = archivos[r.archivo];
    const tramos: ArchivoRevisado[] = [];
    for (const [k, t] of lista(v.tramos).entries()) {
      const desde = numero(t.desde);
      const bytes = numero(t.bytes);
      const esperado = hexa(t.sha256);
      if (desde === null || bytes === null || !esperado) continue;
      const nombre = `${r.archivo} (tramo ${k + 1})`;
      let tr: ArchivoRevisado;
      if (!contenido || desde + bytes > contenido.length) {
        tr = { archivo: nombre, tipo: 'tramo', detalle: `bytes ${desde} a ${desde + bytes}`, estado: 'falta', esperado, obtenido: null };
      } else {
        const obtenido = await sha(contenido.subarray(desde, desde + bytes));
        tr = {
          archivo: nombre,
          tipo: 'tramo',
          detalle: `bytes ${desde} a ${desde + bytes}`,
          estado: obtenido === esperado ? 'coincide' : 'distinto',
          esperado,
          obtenido,
        };
      }
      tramos.push(tr);
      tramoPorNombre.set(nombre, tr);
    }
    videos.push({ archivo: r.archivo, estado: r.estado, tramos });
  }

  // Copias del servidor: su huella (el informe propio lo busca la pantalla en el registro).
  const copias: CopiaRevisada[] = [];
  for (const c of lista(datos.copiasServidor)) {
    const archivo = texto(c.archivo);
    const esperado = hexa(c.sha256);
    if (!archivo) continue;
    const r = esperado ? await revisar(archivo, esperado, 'copia', texto(c.url) ?? 'Copia del servidor') : null;
    if (r) revisados.push(r);
    copias.push({
      archivo,
      url: texto(c.url) ?? '',
      numero: texto(c.numero),
      estado: r?.estado ?? (archivos[archivo] ? 'coincide' : 'falta'),
      sha256: r?.obtenido ?? null,
    });
  }

  // Cadena de sellos de avance.
  let cadena: AnalisisPaquete['cadena'] = null;
  const piezasCrudas = lista(datos.cadena);
  const sellosCrudos = lista(datos.sellosAvance);
  if (piezasCrudas.length || sellosCrudos.length) {
    const piezas: PiezaRevisada[] = piezasCrudas.map((p, i) => {
      const archivo = texto(p.archivo);
      const quitada = p.quitada === true;
      const hp = hexa(p.sha256) ?? '';
      let coincide: boolean | null = null;
      if (!quitada && archivo) {
        const tramo = tramoPorNombre.get(archivo);
        const calc = tramo ? tramo.obtenido : calculadas.get(archivo);
        coincide = calc ? calc === hp : false;
      }
      return { n: numero(p.n) ?? i + 1, tipo: texto(p.tipo) ?? 'pieza', archivo, sha256: hp, quitada, coincide };
    });
    if (piezas.some((p, i) => p.n !== i + 1)) problemas.push('La cadena no está numerada en orden.');
    const sellos: SelloAvanceRevisado[] = [];
    for (const s of sellosCrudos) {
      const cubre = numero(s.cubre) ?? 0;
      const archivo = texto(s.archivo);
      if (archivo) listados.add(archivo);
      const tsrBytes = archivo ? archivos[archivo] : undefined;
      const calculada =
        cubre > 0 && cubre <= piezas.length && piezas.slice(0, cubre).every((p) => p.sha256)
          ? await huellaDeCadena(piezas.slice(0, cubre).map((p) => p.sha256))
          : null;
      sellos.push({
        archivo,
        cubre,
        servicio: texto(s.servicio) ?? '',
        hora: texto(s.hora) ?? '',
        huella: hexa(s.huella) ?? '',
        calculada,
        tsr: tsrBytes ? base64(tsrBytes) : null,
      });
    }
    cadena = { piezas, sellos };
  }

  const sinListar = Object.keys(archivos).filter((n) => !n.endsWith('/') && !listados.has(n));
  const entorno = (datos.entorno && typeof datos.entorno === 'object' ? datos.entorno : {}) as Datos;
  return {
    herramienta: texto(datos.herramienta) ?? '',
    version: String(datos.version ?? ''),
    extension: texto(entorno.extension),
    creado: texto(datos.creado),
    sesion: texto(datos.sesion),
    archivos: revisados,
    videos,
    copias,
    cadena,
    sinListar,
    problemas,
  };
}

/** Resumen: qué falló (vacío si todo lo que se puede comprobar en el navegador coincide). */
export function fallas(a: AnalisisPaquete): string[] {
  const f: string[] = [...a.problemas];
  const distintos = a.archivos.filter((x) => x.estado === 'distinto');
  const faltan = a.archivos.filter((x) => x.estado === 'falta');
  if (distintos.length) f.push(`${distintos.length === 1 ? 'Un archivo no coincide' : `${distintos.length} archivos no coinciden`} con su huella.`);
  if (faltan.length) f.push(`${faltan.length === 1 ? 'Falta un archivo' : `Faltan ${faltan.length} archivos`} del paquete.`);
  const tramosMal = a.videos.flatMap((v) => v.tramos).filter((t) => t.estado !== 'coincide');
  if (tramosMal.length) f.push(`${tramosMal.length === 1 ? 'Un tramo de video no coincide' : `${tramosMal.length} tramos de video no coinciden`}.`);
  if (a.cadena) {
    const piezasMal = a.cadena.piezas.filter((p) => p.coincide === false);
    if (piezasMal.length) f.push(`${piezasMal.length === 1 ? 'Una pieza de la cadena no coincide' : `${piezasMal.length} piezas de la cadena no coinciden`} con su archivo.`);
    const sellosMal = a.cadena.sellos.filter((s) => !s.calculada || s.calculada !== s.huella);
    if (sellosMal.length) f.push(`${sellosMal.length === 1 ? 'Un sello de avance no corresponde' : `${sellosMal.length} sellos de avance no corresponden`} a la cadena.`);
  }
  return f;
}
