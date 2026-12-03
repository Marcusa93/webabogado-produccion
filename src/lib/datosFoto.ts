// Datos internos de una foto (EXIF): cuándo se sacó según la cámara, con qué
// celular, si pasó por un editor y dónde (GPS). Se leen en el navegador con
// exifr, que se carga recién cuando se elige una imagen. Nada sale del dispositivo.
//
// Suman como indicio: los escribe el celular y se pueden editar con programas
// comunes. Como la huella del informe incluye estos datos, desde el sello no se
// pueden cambiar sin que se note.

export interface AvisoFoto {
  texto: string;
  /** 'info' es un dato útil; 'alerta', algo para revisar. */
  nivel: 'info' | 'alerta';
}

export interface DatosFoto {
  /** true si trae algún dato de cámara (fecha, celular o GPS). */
  tieneDatos: boolean;
  /**
   * Fecha y hora de la toma, como la escribió la cámara: "15/08/2026 14:03:05".
   * Si la imagen es una captura de pantalla, es la hora de la captura.
   */
  captura?: string;
  /** Zona horaria de la toma, si la trae: "-03:00". */
  zona?: string;
  /** Última vez que se guardó la foto, según la foto. */
  modificada?: string;
  dispositivo?: string;
  software?: string;
  /** El software es un editor de imágenes conocido. */
  pasoPorEditor: boolean;
  gps?: { lat: number; lon: number };
  /** Hora satelital del GPS (UTC), independiente del reloj del celular. */
  horaGps?: string;
  ancho?: number;
  alto?: number;
  /** Por los datos o el nombre, parece una captura de pantalla. */
  pareceCaptura: boolean;
  /** Por el nombre del archivo, la imagen pasó por esta app (WhatsApp, Telegram…). */
  canal?: string;
  /** Observaciones para mostrar y poner en el informe. */
  avisos: AvisoFoto[];
}

export const esImagen = (f: File) =>
  f.type.startsWith('image/') || /\.(jpe?g|heic|heif|png|webp|tiff?|avif|dng)$/i.test(f.name);

const EDITORES =
  /photoshop|lightroom|snapseed|picsart|canva|gimp|facetune|pixelmator|affinity|luminar|vsco|meitu|airbrush|photopea|paint\.net|remini|fotor|polarr|retouch/i;

// "2026:08:15 14:03:05" → { texto: "15/08/2026 14:03:05", partes }
function leerFecha(valor: unknown): { texto: string; partes: number[] } | null {
  if (typeof valor !== 'string') return null;
  const m = valor.trim().match(/^(\d{4})[:-](\d{2})[:-](\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
  if (!m || m[1] === '0000') return null;
  const [, a, mes, d, h, mi, s] = m;
  return { texto: `${d}/${mes}/${a} ${h}:${mi}:${s}`, partes: [a, mes, d, h, mi, s].map(Number) };
}

// Nombres que ponen las apps al guardar una imagen recibida. Si el archivo se
// llama así, es la copia que hizo la app (comprimida y, en general, sin datos de
// cámara), no el original de quien la sacó.
const CANALES: [RegExp, string][] = [
  [/^IMG-\d{8}-WA\d+/i, 'WhatsApp'],
  [/^(WhatsApp Image|Imagen de WhatsApp|Imagem do WhatsApp) \d{4}-\d{2}-\d{2}/i, 'WhatsApp'],
  [/^photo_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}/i, 'Telegram'],
  [/^FB_IMG_\d{10,}/i, 'Facebook'],
  [/^received_\d{10,}/i, 'Messenger'],
  [/^signal-\d{4}-\d{2}-\d{2}/i, 'Signal'],
  // Videos
  [/^VID-\d{8}-WA\d+/i, 'WhatsApp'],
  [/^(WhatsApp Video|Video de WhatsApp|Vídeo do WhatsApp) \d{4}-\d{2}-\d{2}/i, 'WhatsApp'],
  [/^video_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}/i, 'Telegram'],
];

export const canalPorNombre = (nombre: string) => CANALES.find(([re]) => re.test(nombre))?.[1];

const textoCorto = (v: unknown) => (typeof v === 'string' ? v.replace(/\0/g, '').trim().slice(0, 120) : '');

// Texto de un campo que puede venir como string, como bytes (el UserComment de
// EXIF trae 8 bytes de encabezado: "ASCII\0\0\0" o "UNICODE\0") o como valor
// de XMP ({ lang, value } o una lista).
function aTexto(v: unknown): string {
  if (typeof v === 'string') return v;
  if (v instanceof Uint8Array) {
    const encabezado = String.fromCharCode(...v.subarray(0, 8)).replace(/\0/g, '');
    const cuerpo = /^(ASCII|UNICODE|JIS)$/.test(encabezado) ? v.subarray(8) : v;
    return encabezado === 'UNICODE'
      ? String.fromCharCode(...Array.from({ length: cuerpo.length >> 1 }, (_, i) => cuerpo[2 * i] | (cuerpo[2 * i + 1] << 8)))
      : String.fromCharCode(...cuerpo.subarray(0, 500));
  }
  if (Array.isArray(v)) return v.map(aTexto).join(' ');
  if (v && typeof v === 'object') return Object.values(v).map(aTexto).join(' ');
  return '';
}

function duracion(ms: number): string {
  const min = Math.round(Math.abs(ms) / 60_000);
  if (min < 60) return `${min} minutos`;
  const h = Math.round(min / 60);
  if (h < 48) return `${h} horas`;
  return `${Math.round(h / 24)} días`;
}

export async function leerDatosFoto(archivo: File): Promise<DatosFoto | null> {
  if (!esImagen(archivo)) return null;
  let crudo: Record<string, any> | undefined;
  try {
    const { default: exifr } = await import('exifr');
    // Con los bytes (y no el File) anda igual en el navegador y en las pruebas con Node.
    crudo = await exifr.parse(new Uint8Array(await archivo.arrayBuffer()), {
      tiff: true,
      exif: true,
      gps: true,
      xmp: true,
      // exifr no lo lee si no se pide: ahí las capturas de iPhone dicen "Screenshot".
      userComment: true,
      reviveValues: false,
      translateValues: false,
      mergeOutput: true,
    });
  } catch {
    crudo = undefined;
  }
  const r = crudo ?? {};

  const captura = leerFecha(r.DateTimeOriginal) ?? leerFecha(r.CreateDate) ?? leerFecha(r.DateCreated);
  const modificada = leerFecha(r.ModifyDate);
  const zona = textoCorto(r.OffsetTimeOriginal || r.OffsetTime) || undefined;
  const marca = textoCorto(r.Make);
  const modelo = textoCorto(r.Model);
  const dispositivo =
    [marca, modelo && !modelo.toLowerCase().startsWith(marca.toLowerCase()) ? modelo : ''].filter(Boolean).join(' ') ||
    modelo ||
    undefined;
  const software = textoCorto(r.Software || r.CreatorTool) || undefined;
  const lat = typeof r.latitude === 'number' ? r.latitude : undefined;
  const lon = typeof r.longitude === 'number' ? r.longitude : undefined;
  const gps = lat !== undefined && lon !== undefined && (lat !== 0 || lon !== 0) ? { lat, lon } : undefined;

  let horaGps: string | undefined;
  let gpsUtc: number | undefined;
  const fechaGps = typeof r.GPSDateStamp === 'string' ? r.GPSDateStamp.match(/^(\d{4}):(\d{2}):(\d{2})/) : null;
  if (fechaGps && Array.isArray(r.GPSTimeStamp) && r.GPSTimeStamp.length === 3) {
    const [h, mi, s] = r.GPSTimeStamp.map(Number);
    gpsUtc = Date.UTC(+fechaGps[1], +fechaGps[2] - 1, +fechaGps[3], h, mi, Math.floor(s));
    if (Number.isFinite(gpsUtc)) {
      const p = (n: number) => String(n).padStart(2, '0');
      horaGps = `${fechaGps[3]}/${fechaGps[2]}/${fechaGps[1]} ${p(h)}:${p(mi)}:${p(Math.floor(s))} UTC`;
    }
  }

  const comentario = [r.UserComment, r.userComment, r.Description, r.ImageDescription].map(aTexto).join(' ');
  const pareceCaptura =
    /screenshot|captura de pantalla/i.test(comentario) || /screenshot|screen[ _-]?shot|captura|screen_?\d/i.test(archivo.name);
  const pasoPorEditor = Boolean(software && EDITORES.test(software));
  const tieneDatos = Boolean(captura || dispositivo || gps);

  const canal = canalPorNombre(archivo.name);
  const avisos: AvisoFoto[] = [];
  const alerta = (texto: string) => avisos.push({ texto, nivel: 'alerta' });
  const info = (texto: string) => avisos.push({ texto, nivel: 'info' });

  if (canal) {
    alerta(
      `Por el nombre del archivo, esta imagen pasó por ${canal}: es la copia que guardó la app, comprimida y distinta ` +
        `de la foto original${tieneDatos ? '' : ', y por eso no trae la fecha de la toma, el celular ni la ubicación'}. ` +
        'Si se consigue el original, conviene certificar ese.',
    );
  } else if (!tieneDatos) {
    alerta(
      pareceCaptura
        ? 'Parece una captura de pantalla: no trae datos de cámara (fecha de la toma, celular ni ubicación).'
        : 'No trae datos de cámara. Es normal en capturas de pantalla y en fotos reenviadas por WhatsApp, redes o mail comprimido, que los borran. Si tenés el original en la galería, conviene usar ese.',
    );
  }
  if (captura && pareceCaptura) {
    alerta(
      'Es una captura de pantalla: la fecha es la del momento de la captura, no la de la foto o el contenido que ' +
        'se ve en la pantalla.',
    );
  }
  if (captura) {
    // Sin zona horaria, se toma la de Argentina para calcular la antigüedad (es aproximada).
    const [a, mes, d, h, mi, s] = captura.partes;
    const desplazamiento = zona?.match(/^([+-])(\d{2}):?(\d{2})$/);
    const minutos = desplazamiento
      ? (desplazamiento[1] === '-' ? -1 : 1) * (Number(desplazamiento[2]) * 60 + Number(desplazamiento[3]))
      : -180;
    const capturaUtc = Date.UTC(a, mes - 1, d, h, mi, s) - minutos * 60_000;
    const antes = Date.now() - capturaUtc;
    if (antes > 60 * 60_000) {
      info(
        pareceCaptura
          ? `La captura se hizo hace ${duracion(antes)}, según el reloj del celular.`
          : `Según la cámara, se sacó hace ${duracion(antes)}.`,
      );
    }
    if (antes < -5 * 60_000) {
      alerta('La fecha es posterior a hoy: el reloj del celular estaba mal o la fecha se editó.');
    }
    if (gpsUtc !== undefined && desplazamiento && Math.abs(capturaUtc - gpsUtc) > 10 * 60_000) {
      alerta(
        `La hora de la cámara y la hora satelital (GPS) difieren en ${duracion(capturaUtc - gpsUtc)}: alguna de las dos pudo haberse cambiado.`,
      );
    }
  }
  if (captura && modificada && modificada.texto !== captura.texto) {
    alerta(`Se volvió a guardar después de tomada (${modificada.texto}): puede haber pasado por una edición.`);
  }
  if (pasoPorEditor) alerta(`Indica que pasó por ${software}: puede haber sido editada.`);
  if (gps) info('Tiene la ubicación donde se sacó. Si compartís la foto, compartís ese lugar.');

  return {
    tieneDatos,
    captura: captura?.texto,
    zona,
    modificada: modificada?.texto,
    dispositivo,
    software,
    pasoPorEditor,
    gps,
    horaGps,
    ancho: Number(r.ExifImageWidth || r.ImageWidth) || undefined,
    alto: Number(r.ExifImageHeight || r.ImageHeight) || undefined,
    pareceCaptura,
    canal,
    avisos,
  };
}

/** Cómo se rotula la fecha: en una captura de pantalla no es la de la foto. */
export const etiquetaFecha = (f: DatosFoto) =>
  f.pareceCaptura ? 'Captura de pantalla hecha el' : 'Se sacó (según la cámara)';

/** Lo que certifica el informe, para que no se confunda con «la foto» en abstracto. */
export const AVISO_COPIA =
  'El informe certifica este archivo exacto. Una copia que pasó por WhatsApp, redes o un mail comprimido es otro ' +
  'archivo, con otra huella y, en general, sin estos datos.';

export const textoUbicacion = (g: { lat: number; lon: number }) => `${g.lat.toFixed(6)}, ${g.lon.toFixed(6)}`;
export const urlMapa = (g: { lat: number; lon: number }) =>
  `https://www.openstreetmap.org/?mlat=${g.lat.toFixed(6)}&mlon=${g.lon.toFixed(6)}#map=17/${g.lat.toFixed(6)}/${g.lon.toFixed(6)}`;
