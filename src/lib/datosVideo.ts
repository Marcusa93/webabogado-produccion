// Datos internos de un video MP4 o MOV: cuándo se grabó según el celular, con
// qué equipo, la duración, si pasó por un editor y dónde (GPS). Se leen en el
// navegador recorriendo las «cajas» del archivo (ISO BMFF / QuickTime): solo se
// leen los encabezados y la caja moov, nunca el video entero. Nada sale del
// dispositivo.
//
// Lo que escribe cada celular:
// - iPhone: moov/meta (keys + ilst) con com.apple.quicktime.creationdate (hora
//   local con zona), .location.ISO6709, .make, .model y .software.
// - Android: moov/udta/©xyz con la ubicación y, en los más nuevos, moov/meta con
//   com.android.manufacturer, .model y .version.
// - Todos: moov/mvhd con la fecha de creación en UTC (segundos desde 1904) y la
//   duración; tkhd del video con el tamaño y la rotación.
//
// Igual que con las fotos, suman como indicio: se pueden editar con programas
// comunes, pero desde el sello ya no sin que se note.

import { canalPorNombre, type AvisoFoto } from './datosFoto';

export interface DatosVideo {
  /** true si trae algún dato de grabación (fecha, equipo o GPS). */
  tieneDatos: boolean;
  /** "MOV (QuickTime)" o "MP4". */
  formato?: string;
  /** Fecha y hora de grabación que escribió el celular, en su hora local: "15/08/2026 14:03:05". */
  grabado?: string;
  /** Zona horaria de esa fecha: "-03:00". */
  zona?: string;
  /** Fecha de creación del archivo según el video (mvhd), en UTC: "15/08/2026 17:03:05 UTC". */
  creadoUtc?: string;
  /** La misma, en hora argentina, para leerla sin hacer cuentas. */
  creadoArgentina?: string;
  /** Última modificación según el video (mvhd), si difiere de la creación. */
  modificadoUtc?: string;
  duracion?: string;
  dispositivo?: string;
  /** Versión del sistema (iOS o Android) o programa que escribió el archivo. */
  software?: string;
  pasoPorEditor: boolean;
  codec?: string;
  gps?: { lat: number; lon: number };
  ancho?: number;
  alto?: number;
  /** Por el nombre, parece una grabación de pantalla. */
  pareceGrabacionPantalla: boolean;
  /** Por el nombre del archivo, el video pasó por esta app (WhatsApp, Telegram…). */
  canal?: string;
  avisos: AvisoFoto[];
}

export const esVideo = (f: File) =>
  f.type.startsWith('video/') || /\.(mp4|m4v|mov|qt|3gp|3g2)$/i.test(f.name);

// Programas de edición o conversión que dejan su nombre en el video.
const EDITORES =
  /lavf|ffmpeg|handbrake|capcut|inshot|premiere|final ?cut|imovie|davinci|kinemaster|filmora|videoleap|splice|youcut|clipchamp|vn video|powerdirector|vllo|picsart|canva|adobe|after effects|movavi|shotcut|openshot|camtasia/i;

const PANTALLA = /screen[ _-]?record|rpreplay|grabaci[oó]n de pantalla|grabaci[oó]n_pantalla|^screen-\d{8}/i;

const SEGUNDOS_1904_A_1970 = 2_082_844_800;
// Una moov de varios GB no existe en un video de celular; si es mayor, algo está mal.
const MAX_MOOV = 64 * 1024 * 1024;

const p2 = (n: number) => String(n).padStart(2, '0');
const fechaUtc = (d: Date) =>
  `${p2(d.getUTCDate())}/${p2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}`;
const fechaArgentina = (ms: number) => fechaUtc(new Date(ms - 3 * 3600_000));

function duracionTexto(seg: number): string {
  const s = Math.round(seg);
  if (s < 60) return `${s} s`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h} h ${m} min ${s % 60} s` : `${m} min ${s % 60} s`;
}

function hace(ms: number): string {
  const min = Math.round(Math.abs(ms) / 60_000);
  if (min < 60) return `${min} minutos`;
  const h = Math.round(min / 60);
  if (h < 48) return `${h} horas`;
  return `${Math.round(h / 24)} días`;
}

// --- Lectura de cajas ----------------------------------------------------------------------

interface Caja {
  tipo: string;
  /** Inicio del contenido (después del encabezado). */
  ini: number;
  fin: number;
}

const cuatro = (v: DataView, o: number) =>
  String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));

// Cajas hijas dentro de [ini, fin) de un buffer ya leído.
function hijos(v: DataView, ini: number, fin: number): Caja[] {
  const out: Caja[] = [];
  let pos = ini;
  while (pos + 8 <= fin && out.length < 512) {
    let tam = v.getUint32(pos);
    const tipo = cuatro(v, pos + 4);
    let cab = 8;
    if (tam === 1) {
      if (pos + 16 > fin) break;
      tam = Number(v.getBigUint64(pos + 8));
      cab = 16;
    } else if (tam === 0) {
      tam = fin - pos;
    }
    if (tam < cab || pos + tam > fin) break;
    out.push({ tipo, ini: pos + cab, fin: pos + tam });
    pos += tam;
  }
  return out;
}

// Cajas de primer nivel del archivo, leyendo solo sus encabezados.
async function cajasRaiz(f: File): Promise<(Caja & { inicio: number })[]> {
  const out: (Caja & { inicio: number })[] = [];
  let pos = 0;
  while (pos + 8 <= f.size && out.length < 64) {
    const v = new DataView(await f.slice(pos, pos + 16).arrayBuffer());
    if (v.byteLength < 8) break;
    let tam = v.getUint32(0);
    const tipo = cuatro(v, 4);
    let cab = 8;
    if (tam === 1) {
      if (v.byteLength < 16) break;
      tam = Number(v.getBigUint64(8));
      cab = 16;
    } else if (tam === 0) {
      tam = f.size - pos;
    }
    if (tam < cab || !/^[\x20-\x7e]{4}$/.test(tipo)) break;
    out.push({ tipo, inicio: pos, ini: pos + cab, fin: Math.min(pos + tam, f.size) });
    pos += tam;
  }
  return out;
}

const utf8 = new TextDecoder('utf-8');
const texto = (v: DataView, ini: number, fin: number) =>
  utf8
    .decode(new Uint8Array(v.buffer, v.byteOffset + ini, Math.max(0, fin - ini)))
    .replace(/\0/g, '')
    .trim()
    .slice(0, 200);

// Valor de texto de un ítem de ilst: adentro trae una caja 'data' (tipo, idioma y valor).
function valorDeItem(v: DataView, item: Caja): string | undefined {
  const data = hijos(v, item.ini, item.fin).find((c) => c.tipo === 'data');
  if (!data || data.fin - data.ini < 8) return undefined;
  const clase = v.getUint32(data.ini) & 0xffffff;
  // 1 = UTF-8, 2 = UTF-16; los números no nos interesan.
  if (clase !== 1 && clase !== 2 && clase !== 0) return undefined;
  return texto(v, data.ini + 8, data.fin) || undefined;
}

// Texto de un átomo ©xxx de udta al estilo QuickTime: 2 bytes de largo, 2 de idioma y el texto.
function textoInternacional(v: DataView, c: Caja): string | undefined {
  if (c.fin - c.ini >= 12 && cuatro(v, c.ini + 4) === 'data') return valorDeItem(v, c);
  if (c.fin - c.ini < 4) return undefined;
  const largo = v.getUint16(c.ini);
  return texto(v, c.ini + 4, Math.min(c.fin, c.ini + 4 + largo)) || undefined;
}

// Una caja meta puede ser «completa» (MP4: 4 bytes de versión antes de los hijos) o no (QuickTime).
function hijosDeMeta(v: DataView, meta: Caja): Caja[] {
  const esQuickTime = meta.fin - meta.ini >= 8 && cuatro(v, meta.ini + 4) === 'hdlr';
  return hijos(v, esQuickTime ? meta.ini : meta.ini + 4, meta.fin);
}

// Pares clave → valor de una caja meta (keys + ilst, o ilst con nombres ©xxx).
function leerMeta(v: DataView, meta: Caja, destino: Record<string, string>) {
  const cajas = hijosDeMeta(v, meta);
  const claves: string[] = [];
  const keys = cajas.find((c) => c.tipo === 'keys');
  if (keys) {
    const n = v.getUint32(keys.ini + 4);
    let pos = keys.ini + 8;
    for (let i = 0; i < n && pos + 8 <= keys.fin; i++) {
      const tam = v.getUint32(pos);
      if (tam < 8) break;
      claves.push(texto(v, pos + 8, pos + tam));
      pos += tam;
    }
  }
  const ilst = cajas.find((c) => c.tipo === 'ilst');
  if (!ilst) return;
  for (const item of hijos(v, ilst.ini, ilst.fin)) {
    const indice = v.getUint32(item.ini - 4);
    const nombre = claves.length && indice >= 1 && indice <= claves.length ? claves[indice - 1] : item.tipo;
    const valor = valorDeItem(v, item);
    if (valor && !(nombre in destino)) destino[nombre] = valor;
  }
}

// Ubicación al estilo 3GPP (udta/loci): versión, idioma, nombre terminado en 0, rol y
// longitud, latitud y altura en punto fijo 16.16. Se devuelve en ISO 6709 para leerla igual.
function leerLoci(v: DataView, c: Caja): string | undefined {
  let pos = c.ini + 6;
  while (pos < c.fin && v.getUint8(pos) !== 0) pos++;
  pos += 2; // el 0 del nombre y el rol
  if (pos + 8 > c.fin) return undefined;
  const lon = v.getInt32(pos) / 65536;
  const lat = v.getInt32(pos + 4) / 65536;
  const signo = (n: number) => (n < 0 ? '-' : '+') + Math.abs(n).toFixed(4);
  return `${signo(lat)}${signo(lon)}/`;
}

// "+26.8241-065.2226+450.000/" → { lat, lon }
function leerIso6709(s: string | undefined): { lat: number; lon: number } | undefined {
  const m = s?.match(/^([+-]\d{1,2}(?:\.\d+)?)([+-]\d{1,3}(?:\.\d+)?)/);
  if (!m) return undefined;
  const lat = Number(m[1]);
  const lon = Number(m[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return undefined;
  if (lat === 0 && lon === 0) return undefined;
  return { lat, lon };
}

// "2026-08-15T14:03:05-0300" → partes de la hora local y la zona.
function leerFechaLocal(s: string | undefined) {
  const m = s?.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-]\d{2}:?\d{2})?/);
  if (!m) return null;
  const [, a, mes, d, h, mi, s2, z] = m;
  let zona: string | undefined;
  let minutos: number | undefined;
  if (z === 'Z') {
    zona = '+00:00';
    minutos = 0;
  } else if (z) {
    const zz = z.replace(':', '');
    zona = `${zz.slice(0, 3)}:${zz.slice(3)}`;
    minutos = (zz[0] === '-' ? -1 : 1) * (Number(zz.slice(1, 3)) * 60 + Number(zz.slice(3)));
  }
  const local = Date.UTC(+a, +mes - 1, +d, +h, +mi, +s2);
  return {
    texto: `${d}/${mes}/${a} ${h}:${mi}:${s2}`,
    zona,
    utc: minutos === undefined ? undefined : local - minutos * 60_000,
  };
}

const CODECS: Record<string, string> = {
  avc1: 'H.264',
  avc3: 'H.264',
  hvc1: 'HEVC (H.265)',
  hev1: 'HEVC (H.265)',
  mp4v: 'MPEG-4',
  av01: 'AV1',
  vp09: 'VP9',
  s263: 'H.263',
  apcn: 'ProRes',
  apch: 'ProRes',
  ap4h: 'ProRes',
};

// --- Lectura del video ---------------------------------------------------------------------

export async function leerDatosVideo(archivo: File): Promise<DatosVideo | null> {
  if (!esVideo(archivo)) return null;

  let formato: string | undefined;
  let creado: number | undefined;
  let modificado: number | undefined;
  let segundos: number | undefined;
  let ancho: number | undefined;
  let alto: number | undefined;
  let codec: string | undefined;
  const meta: Record<string, string> = {};
  const udta: Record<string, string> = {};

  try {
    const raiz = await cajasRaiz(archivo);
    const ftyp = raiz.find((c) => c.tipo === 'ftyp');
    if (ftyp) {
      const v = new DataView(await archivo.slice(ftyp.ini, ftyp.ini + 4).arrayBuffer());
      const marca = cuatro(v, 0);
      formato = marca === 'qt  ' ? 'MOV (QuickTime)' : /^3g/.test(marca) ? '3GP' : 'MP4';
    }
    const moov = raiz.find((c) => c.tipo === 'moov');
    if (moov && moov.fin - moov.inicio <= MAX_MOOV) {
      const v = new DataView(await archivo.slice(moov.inicio, moov.fin).arrayBuffer());
      const base = moov.ini - moov.inicio;

      for (const c of hijos(v, base, v.byteLength)) {
        if (c.tipo === 'mvhd') {
          const version = v.getUint8(c.ini);
          if (version === 1) {
            creado = Number(v.getBigUint64(c.ini + 4));
            modificado = Number(v.getBigUint64(c.ini + 12));
            const escala = v.getUint32(c.ini + 20);
            if (escala) segundos = Number(v.getBigUint64(c.ini + 24)) / escala;
          } else {
            creado = v.getUint32(c.ini + 4);
            modificado = v.getUint32(c.ini + 8);
            const escala = v.getUint32(c.ini + 12);
            if (escala) segundos = v.getUint32(c.ini + 16) / escala;
          }
        } else if (c.tipo === 'trak') {
          const partes = hijos(v, c.ini, c.fin);
          const mdia = partes.find((x) => x.tipo === 'mdia');
          const hdlr = mdia && hijos(v, mdia.ini, mdia.fin).find((x) => x.tipo === 'hdlr');
          if (!hdlr || cuatro(v, hdlr.ini + 8) !== 'vide' || ancho) continue;
          const tkhd = partes.find((x) => x.tipo === 'tkhd');
          if (tkhd) {
            const largo = v.getUint8(tkhd.ini) === 1 ? 32 : 20;
            const matriz = tkhd.ini + 4 + largo + 8 + 8;
            const a = v.getInt32(matriz);
            const b = v.getInt32(matriz + 4);
            const w = Math.round(v.getUint32(matriz + 36) / 65536);
            const h = Math.round(v.getUint32(matriz + 40) / 65536);
            // Video grabado con el celular vertical: el archivo es horizontal y la matriz lo gira 90°.
            const girado = a === 0 && Math.abs(b) === 65536;
            if (w && h) [ancho, alto] = girado ? [h, w] : [w, h];
          }
          const minf = mdia && hijos(v, mdia.ini, mdia.fin).find((x) => x.tipo === 'minf');
          const stbl = minf && hijos(v, minf.ini, minf.fin).find((x) => x.tipo === 'stbl');
          const stsd = stbl && hijos(v, stbl.ini, stbl.fin).find((x) => x.tipo === 'stsd');
          if (stsd && stsd.fin - stsd.ini >= 16) {
            const tipo = cuatro(v, stsd.ini + 12);
            codec = CODECS[tipo] ?? (/^[\x20-\x7e]{4}$/.test(tipo) ? tipo.trim() : undefined);
          }
        } else if (c.tipo === 'meta') {
          leerMeta(v, c, meta);
        } else if (c.tipo === 'udta') {
          for (const u of hijos(v, c.ini, c.fin)) {
            // Algunos programas (y ffmpeg) guardan las claves de Apple en udta/meta en vez de moov/meta.
            if (u.tipo === 'meta') leerMeta(v, u, meta);
            else if (u.tipo === 'loci') {
              const ubicacion = leerLoci(v, u);
              if (ubicacion) udta['loci'] = ubicacion;
            } else if (u.tipo.charCodeAt(0) === 0xa9) {
              const valor = textoInternacional(v, u);
              if (valor) udta[u.tipo] = valor;
            }
          }
        }
      }
    }
  } catch {
    // Archivo dañado o con un formato que no reconocemos: seguimos con lo que haya.
  }

  const ahora = Date.now();
  const valida = (s?: number) => {
    if (!s) return undefined;
    const ms = (s - SEGUNDOS_1904_A_1970) * 1000;
    return ms > Date.UTC(1995, 0, 1) && ms < ahora + 400 * 86_400_000 ? ms : undefined;
  };
  const creadoMs = valida(creado);
  const modificadoMs = valida(modificado);

  const local = leerFechaLocal(meta['com.apple.quicktime.creationdate'] ?? udta['©day']);
  const marca = meta['com.apple.quicktime.make'] ?? meta['com.android.manufacturer'] ?? udta['©mak'];
  const modelo = meta['com.apple.quicktime.model'] ?? meta['com.android.model'] ?? udta['©mod'];
  const dispositivo =
    modelo && marca && modelo.toLowerCase().startsWith(marca.toLowerCase())
      ? modelo
      : [marca, modelo].filter(Boolean).join(' ') || undefined;
  const versionApple = meta['com.apple.quicktime.software'];
  const sistema = versionApple
    ? `${/iphone|ipad/i.test(modelo ?? '') && /^\d/.test(versionApple) ? 'iOS ' : ''}${versionApple}`
    : meta['com.android.version']
      ? `Android ${meta['com.android.version']}`
      : undefined;
  const programa = udta['©swr'] ?? udta['©too'] ?? meta['©too'] ?? meta['encoder'];
  const software = [sistema, programa].filter(Boolean).join(' · ') || undefined;
  const gps = leerIso6709(
    meta['com.apple.quicktime.location.ISO6709'] ?? udta['©xyz'] ?? meta['©xyz'] ?? udta['loci'],
  );
  const pasoPorEditor = Boolean(programa && EDITORES.test(programa));

  const pareceGrabacionPantalla = PANTALLA.test(archivo.name);
  const canal = canalPorNombre(archivo.name);
  const tieneDatos = Boolean(local || dispositivo || gps);

  const avisos: AvisoFoto[] = [];
  const alerta = (t: string) => avisos.push({ texto: t, nivel: 'alerta' });
  const info = (t: string) => avisos.push({ texto: t, nivel: 'info' });

  if (canal) {
    alerta(
      `Por el nombre del archivo, este video pasó por ${canal}: es la copia que guardó la app, recomprimida y distinta ` +
        `del original${tieneDatos ? '' : ', y por eso no trae el celular ni la ubicación'}. Si se consigue el original, ` +
        'conviene certificar ese.',
    );
  } else if (!tieneDatos) {
    alerta(
      pareceGrabacionPantalla
        ? 'Parece una grabación de pantalla: no trae datos del celular ni ubicación.'
        : 'No trae datos del celular ni ubicación. Es normal en videos reenviados por WhatsApp, redes o mail, que los ' +
            'recomprimen. Si tenés el original en la galería, conviene usar ese.',
    );
  }
  if (pareceGrabacionPantalla) {
    alerta('Es una grabación de pantalla: la fecha es la de la grabación, no la del contenido que se ve.');
  }

  const inicio = local?.utc ?? creadoMs;
  if (inicio !== undefined) {
    const antes = ahora - inicio;
    if (antes > 60 * 60_000) info(`Según el video, se grabó hace ${hace(antes)}.`);
    if (antes < -5 * 60_000) alerta('La fecha es posterior a hoy: el reloj del celular estaba mal o la fecha se editó.');
  }
  // En el iPhone, la fecha local marca el inicio y la de mvhd, el cierre del archivo: difieren
  // como mucho en la duración. Si la diferencia es mucho mayor, una de las dos se cambió o el
  // archivo se volvió a guardar.
  const margen = ((segundos ?? 0) + 10 * 60) * 1000;
  if (local?.utc !== undefined && creadoMs !== undefined && Math.abs(creadoMs - local.utc) > margen) {
    alerta(
      `La fecha de grabación del celular y la del archivo difieren en ${hace(creadoMs - local.utc)}: el video pudo ` +
        'haberse exportado o guardado de nuevo después de grabado.',
    );
  }
  if (creadoMs !== undefined && modificadoMs !== undefined && modificadoMs - creadoMs > margen) {
    alerta(`Se volvió a guardar después de creado (${fechaUtc(new Date(modificadoMs))} UTC): puede haber pasado por una edición.`);
  }
  if (pasoPorEditor) alerta(`Indica que pasó por ${programa}: puede haber sido editado o recomprimido.`);
  if (gps) info('Tiene la ubicación donde se grabó. Si compartís el video, compartís ese lugar.');

  return {
    tieneDatos,
    formato,
    grabado: local?.texto,
    zona: local?.zona,
    creadoUtc: creadoMs !== undefined ? `${fechaUtc(new Date(creadoMs))} UTC` : undefined,
    creadoArgentina: creadoMs !== undefined ? fechaArgentina(creadoMs) : undefined,
    modificadoUtc:
      modificadoMs !== undefined && creadoMs !== undefined && modificadoMs - creadoMs > margen
        ? `${fechaUtc(new Date(modificadoMs))} UTC`
        : undefined,
    duracion: segundos ? duracionTexto(segundos) : undefined,
    dispositivo,
    software,
    pasoPorEditor,
    codec,
    gps,
    ancho,
    alto,
    pareceGrabacionPantalla,
    canal,
    avisos,
  };
}

/** Filas para mostrar en pantalla y en el informe, en el mismo orden. */
export function filasVideo(d: DatosVideo): [string, string][] {
  const filas: [string, string][] = [];
  if (d.grabado) filas.push(['Grabado (según el celular)', `${d.grabado}${d.zona ? ` (UTC${d.zona})` : ''}`]);
  if (d.creadoUtc) filas.push(['Creación del archivo', `${d.creadoUtc} · ${d.creadoArgentina} hora argentina`]);
  if (d.modificadoUtc) filas.push(['Guardado de nuevo', d.modificadoUtc]);
  if (d.duracion) filas.push(['Duración', d.duracion]);
  if (d.dispositivo) filas.push(['Celular o cámara', d.dispositivo]);
  if (d.software) filas.push(['Sistema o programa', d.software]);
  if (d.ancho && d.alto) filas.push(['Tamaño de imagen', `${d.ancho} × ${d.alto} px${d.alto > d.ancho ? ' (vertical)' : ''}`]);
  if (d.codec || d.formato) filas.push(['Formato', [d.formato, d.codec].filter(Boolean).join(' · ')]);
  return filas;
}
