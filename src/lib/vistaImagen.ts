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

export async function vistaParaInforme(archivo: File): Promise<VistaImagen | null> {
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
