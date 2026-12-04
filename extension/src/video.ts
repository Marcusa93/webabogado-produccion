// Video de la pestaña (chrome.tabCapture), con su sonido: la persona navega, se desplaza o reproduce un audio y
// queda grabado. Se graba por tramos de TRAMO_MS: cada tramo lleva su huella SHA-256 y se suma a la cadena de
// sellos de avance (cadena.ts), así lo grabado queda sellado a los pocos segundos. El video final es la unión de
// los tramos en orden (WebM), y datos.json dice dónde empieza cada uno, para comprobar su huella por separado.
// Mientras se graba, Chrome muestra el aviso de que la pestaña se está compartiendo.

import { huella } from '@/lib/huellas';

const TRAMO_MS = 10_000;
export const MAX_MS = 15 * 60_000;
const MAX_BYTES = 400 * 1024 * 1024;

export interface Tramo {
  ref: string;
  /** Posición del tramo dentro del archivo de video, en bytes. */
  desde: number;
  bytes: number;
  sha256: string;
  /** Hora en que terminó de grabarse el tramo (reloj de la computadora). */
  hora: string;
}

export interface Video {
  id: string;
  url: string;
  titulo: string;
  inicio: string;
  fin: string;
  duracionMs: number;
  mime: string;
  audio: boolean;
  bytes: number;
  sha256: string;
  tramos: Tramo[];
  datos: Uint8Array<ArrayBuffer>;
  /** Cada cambio de dirección o de título de la pestaña mientras se grababa (el video no muestra la barra). */
  navegacion?: Navegacion[];
  /** Se cortó antes de detenerlo (se cerró el panel o el navegador) y se recuperó hasta el último tramo guardado. */
  interrumpido?: boolean;
}

export interface Navegacion {
  hora: string;
  url: string;
  titulo: string;
}

/** Datos del video que se conocen al empezar (se guardan para poder recuperarlo si se corta). */
export interface InicioVideo {
  id: string;
  url: string;
  titulo: string;
  inicio: string;
  mime: string;
  audio: boolean;
}

export interface Grabacion {
  detener: () => void;
  inicio: number;
}

function idDeStream(tabId: number): Promise<string> {
  return new Promise((resolve, reject) => {
    chrome.tabCapture.getMediaStreamId({ targetTabId: tabId }, (id) => {
      const error = chrome.runtime.lastError;
      if (error || !id) reject(new Error(error?.message || 'No se pudo grabar la pestaña.'));
      else resolve(id);
    });
  });
}

const TIPOS = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];

export async function grabar(
  tabId: number,
  pagina: { url: string; titulo: string },
  avisos: {
    inicio: (i: InicioVideo) => void;
    tramo: (t: Tramo, datos: Uint8Array<ArrayBuffer>, n: number) => void;
    fin: (v: Video) => void;
    error: (e: unknown) => void;
  },
): Promise<Grabacion> {
  const fuente = { chromeMediaSource: 'tab', chromeMediaSourceId: await idDeStream(tabId) };
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { mandatory: fuente },
    video: { mandatory: { ...fuente, maxWidth: 1920, maxHeight: 1080, maxFrameRate: 30 } },
  } as unknown as MediaStreamConstraints);

  // Al grabarla, la pestaña deja de sonar: se vuelve a mandar el sonido a los parlantes.
  const audio = new AudioContext();
  audio.createMediaStreamSource(stream).connect(audio.destination);

  const mime = TIPOS.find((t) => MediaRecorder.isTypeSupported(t)) ?? '';
  const grabador = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: 1_500_000 });
  const id = `v${Date.now().toString(36)}`;
  const inicio = Date.now();
  const partes: Uint8Array<ArrayBuffer>[] = [];
  const tramos: Tramo[] = [];
  let total = 0;
  let cola = Promise.resolve();
  let detenido = false;

  const detener = () => {
    if (detenido) return;
    detenido = true;
    clearTimeout(tope);
    if (grabador.state !== 'inactive') grabador.stop();
  };
  const tope = setTimeout(detener, MAX_MS);

  grabador.ondataavailable = (e) => {
    if (!e.data.size) return;
    const hora = new Date().toISOString();
    // En orden: cada tramo se procesa después del anterior.
    cola = cola.then(async () => {
      const datos = new Uint8Array(await e.data.arrayBuffer());
      const t: Tramo = { ref: `${id}-t${tramos.length + 1}`, desde: total, bytes: datos.length, sha256: await huella('SHA-256', datos), hora };
      partes.push(datos);
      tramos.push(t);
      total += datos.length;
      avisos.tramo(t, datos, tramos.length);
      if (total > MAX_BYTES) detener();
    });
  };
  grabador.onstop = () => {
    stream.getTracks().forEach((t) => t.stop());
    void audio.close();
    void cola
      .then(async () => {
        const datos = new Uint8Array(new ArrayBuffer(total));
        let pos = 0;
        for (const p of partes) {
          datos.set(p, pos);
          pos += p.length;
        }
        const fin = new Date();
        avisos.fin({
          id,
          url: pagina.url,
          titulo: pagina.titulo,
          inicio: new Date(inicio).toISOString(),
          fin: fin.toISOString(),
          duracionMs: fin.getTime() - inicio,
          mime: grabador.mimeType || 'video/webm',
          audio: stream.getAudioTracks().length > 0,
          bytes: total,
          sha256: await huella('SHA-256', datos),
          tramos,
          datos,
        });
      })
      .catch(avisos.error);
  };
  grabador.onerror = (e) => {
    avisos.error(e);
    detener();
  };
  // Si la pestaña se cierra o Chrome corta la grabación («Dejar de compartir»), se cierra el video.
  stream.getVideoTracks()[0]?.addEventListener('ended', detener);

  grabador.start(TRAMO_MS);
  avisos.inicio({
    id,
    url: pagina.url,
    titulo: pagina.titulo,
    inicio: new Date(inicio).toISOString(),
    mime: grabador.mimeType || mime || 'video/webm',
    audio: stream.getAudioTracks().length > 0,
  });
  return { detener, inicio };
}

/** Rearma un video con sus tramos guardados (al retomar una sesión, o si la grabación se cortó). */
export async function videoDesdeTramos(
  inicio: InicioVideo,
  tramos: { datos: Uint8Array<ArrayBuffer>; meta: Tramo }[],
  final?: Partial<Video>,
): Promise<Video> {
  const total = tramos.reduce((n, t) => n + t.datos.length, 0);
  const datos = new Uint8Array(new ArrayBuffer(total));
  let pos = 0;
  const lista: Tramo[] = [];
  for (const t of tramos) {
    datos.set(t.datos, pos);
    lista.push({ ...t.meta, desde: pos, bytes: t.datos.length });
    pos += t.datos.length;
  }
  const fin = final?.fin ?? lista[lista.length - 1]?.hora ?? inicio.inicio;
  return {
    ...inicio,
    fin,
    duracionMs: final?.duracionMs ?? Math.max(0, Date.parse(fin) - Date.parse(inicio.inicio)),
    bytes: total,
    sha256: await huella('SHA-256', datos),
    tramos: lista,
    datos,
    ...(final?.navegacion ? { navegacion: final.navegacion } : {}),
    ...(final ? {} : { interrumpido: true }),
  };
}
