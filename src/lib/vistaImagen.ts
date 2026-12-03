// Copia reducida de una imagen para mostrarla en el informe PDF («Cómo se ve»).
// Es solo de referencia: la huella y los sellos son del archivo original, que no
// se toca. Se dibuja en un canvas (respeta la orientación de la foto) y sale en
// JPEG, que jsPDF inserta sin problemas. Si el navegador no puede abrir el
// formato (por ejemplo HEIC fuera de Safari), devuelve null y el informe sigue
// sin la imagen.

export interface VistaImagen {
  jpeg: Uint8Array;
  ancho: number;
  alto: number;
}

// Alcanza para leer una captura de celular impresa en A4 sin que el PDF pese de más.
const ANCHO_MAX = 1400;
const ALTO_MAX = 3200;

export async function vistaParaInforme(archivo: Blob): Promise<VistaImagen | null> {
  try {
    const imagen = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
    const escala = Math.min(1, ANCHO_MAX / imagen.width, ALTO_MAX / imagen.height);
    const ancho = Math.max(1, Math.round(imagen.width * escala));
    const alto = Math.max(1, Math.round(imagen.height * escala));
    const lienzo = document.createElement('canvas');
    lienzo.width = ancho;
    lienzo.height = alto;
    const ctx = lienzo.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#ffffff'; // las PNG con transparencia quedan sobre blanco
    ctx.fillRect(0, 0, ancho, alto);
    ctx.drawImage(imagen, 0, 0, ancho, alto);
    imagen.close();
    const blob = await new Promise<Blob | null>((r) => lienzo.toBlob(r, 'image/jpeg', 0.85));
    return blob ? { jpeg: new Uint8Array(await blob.arrayBuffer()), ancho, alto } : null;
  } catch {
    return null;
  }
}

/** Un cuadro del video para el informe, con el segundo del que sale. */
export interface VistaVideo extends VistaImagen {
  segundo: number;
}

// Un cuadro del video («Cómo se ve»): se abre en un <video> local (blob:, sin
// subirlo), se va al segundo 1 (o a la mitad si es más corto) y se dibuja en un
// canvas. Si el navegador no puede reproducir el formato (por ejemplo HEVC en
// algunos Chrome de Windows), devuelve null y el informe sigue sin la imagen.
export async function vistaDeVideo(archivo: Blob): Promise<VistaVideo | null> {
  const url = URL.createObjectURL(archivo);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  const esperar = (evento: string, ms = 8000) =>
    new Promise<void>((ok, mal) => {
      const t = window.setTimeout(() => mal(new Error(`sin ${evento}`)), ms);
      video.addEventListener(evento, () => (window.clearTimeout(t), ok()), { once: true });
      video.addEventListener('error', () => (window.clearTimeout(t), mal(new Error('error'))), { once: true });
    });
  try {
    const cargado = esperar('loadeddata');
    video.src = url;
    await cargado;
    const segundo = Number.isFinite(video.duration) ? Math.min(1, video.duration / 2) : 0;
    if (segundo > 0) {
      const buscado = esperar('seeked');
      video.currentTime = segundo;
      await buscado;
    }
    if (!video.videoWidth || !video.videoHeight) return null;
    const escala = Math.min(1, ANCHO_MAX / video.videoWidth, ALTO_MAX / video.videoHeight);
    const ancho = Math.max(1, Math.round(video.videoWidth * escala));
    const alto = Math.max(1, Math.round(video.videoHeight * escala));
    const lienzo = document.createElement('canvas');
    lienzo.width = ancho;
    lienzo.height = alto;
    const ctx = lienzo.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, ancho, alto);
    const blob = await new Promise<Blob | null>((r) => lienzo.toBlob(r, 'image/jpeg', 0.85));
    return blob ? { jpeg: new Uint8Array(await blob.arrayBuffer()), ancho, alto, segundo } : null;
  } catch {
    return null;
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}
