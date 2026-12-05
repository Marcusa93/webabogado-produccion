// Informes de integridad en PDF, con la marca del estudio, para el hasheador de
// /herramientas: de un archivo, de un texto o de un chat de WhatsApp exportado.
// Se arman enteros en el navegador (jsPDF): ni los archivos, ni el texto, ni la
// declaración de quien lo genera salen del dispositivo. Si la persona pidió
// sellos y registro, solo la huella SHA-256 fue a /api/informes. Este módulo se
// carga recién al pedir el informe, así jsPDF no pesa en la carga de la página.

import { jsPDF } from 'jspdf';
import { encode } from 'uqr';
import { OFICINA, WHATSAPP_NUMBER } from '@/data/estudio';
import { ALGORITMOS, type Algoritmo } from '@/lib/huellas';
import { nombreTsr, urlDeVerificacion, type Registro, type Sello } from '@/lib/registro';
import { hayDeclaracion, type Declaracion } from '@/lib/declaracion';
import { AVISO_COPIA, etiquetaFecha, textoUbicacion, urlMapa, type DatosFoto } from '@/lib/datosFoto';
import { filasVideo, type DatosVideo } from '@/lib/datosVideo';
import type { ChatLeido } from '@/lib/chatWhatsapp';
import { avisosDeCaptura, type DatosCaptura } from '@/lib/captura';

interface Comunes {
  fecha: Date;
  /** Sellos y número de registro, si se pidieron y llegaron. */
  registro?: Registro | null;
  /** true si se pidieron sellos y registro (aunque no hayan llegado). */
  registroPedido?: boolean;
  declaracion?: Declaracion | null;
}

export interface DatosInforme extends Comunes {
  tipo: 'archivo' | 'texto';
  /** Nombre del archivo; para texto, no se usa. */
  nombre?: string;
  bytes: number;
  mime?: string;
  /** file.lastModified (ms). */
  modificado?: number;
  /** El texto analizado (solo tipo texto). */
  texto?: string;
  huellas: Record<Algoritmo, string>;
  /** Datos internos (EXIF), si el archivo es una imagen. */
  foto?: DatosFoto | null;
  /** Mostrar la ubicación GPS de la foto en el informe. */
  incluirUbicacion?: boolean;
  /** Datos internos, si el archivo es un video (src/lib/datosVideo.ts). */
  video?: DatosVideo | null;
  /**
   * Copia reducida de la imagen, o un cuadro del video (con su segundo), para mostrarla en el
   * informe (src/lib/vistaImagen.ts).
   */
  vista?: { jpeg: Uint8Array; ancho: number; alto: number; segundo?: number } | null;
}

export interface DatosInformeChat extends Comunes {
  chat: ChatLeido;
}

/** Captura de una página web hecha por el servidor del estudio (src/lib/captura.ts). */
export interface DatosInformeWeb extends Comunes {
  web: {
    datos: DatosCaptura;
    sha256: string;
    huellas: Record<Algoritmo, string>;
    bytes: number;
    vista: Uint8Array | null;
    /** Nombre base de los archivos (sin extensión): el .zip, el PDF y los .tsr. */
    base: string;
  };
}

/** Una captura hecha con la extensión para el navegador (extension/), en la computadora de la persona. */
export interface CapturaNavegador {
  archivo: string;
  hora: string;
  url: string;
  titulo: string;
  ventana: string;
  desplazamiento: number;
  altoPagina: number;
  sha256: string;
  bytes: number;
  vista: { jpeg: Uint8Array; ancho: number; alto: number } | null;
  /** El desplazamiento es el de un panel de la página (la conversación), no el de la página entera. */
  contenedor?: boolean;
  /** Hecha por la captura automática, subiendo o bajando. */
  automatica?: 'arriba' | 'abajo';
  /** Primer sello de avance que la cubre: a esa hora, a más tardar, ya existía. */
  sellada?: { hora: string; servicio: string } | null;
  /** Hecha con «Recargar y capturar»: segundos entre que la página terminó de cargar desde el sitio y la captura. */
  recienCargada?: { segundos: number };
  /** Hora que daba el servidor del sitio (encabezado Date) al capturar. */
  horaSitio?: string;
  /** Recuadro del panel desplazable en la pantalla (píxeles CSS), en la captura automática de una conversación. */
  recorte?: { x: number; y: number; ancho: number; alto: number };
}

/** Capturas automáticas unidas en una sola imagen de corrido, cortada en trozos de una hoja (extension/src/unir.ts). */
export interface TiraNavegador {
  url: string;
  /** Números de captura usados (desde 1), de arriba abajo. */
  capturas: number[];
  piezas: { jpeg: Uint8Array; ancho: number; alto: number }[];
}

/** Lo que la página traía escrito sobre la cuenta que muestra (extension/src/datos-pagina.ts). */
export interface CuentaNavegador {
  url: string;
  sitio: string;
  usuario?: string;
  idDeLaDireccion?: string;
  etiquetas: Record<string, string>;
  identificadores: { clave: string; valor: string }[];
}

/** Video de la pestaña grabado con la extensión, por tramos sellados a medida que se grababa. */
export interface VideoNavegador {
  archivo: string;
  url: string;
  titulo: string;
  inicio: string;
  fin: string;
  duracionMs: number;
  bytes: number;
  sha256: string;
  audio: boolean;
  tramos: number;
  tramosSellados: number;
  /** Sello de avance que cubre el último tramo. */
  selladoFin: { hora: string; servicio: string } | null;
  /** Cada cambio de dirección o título mientras se grababa. */
  navegacion?: { hora: string; url: string; titulo: string }[];
  /** Se cortó (se cerró el panel o el navegador) y se recuperó hasta el último tramo guardado. */
  interrumpido?: boolean;
}

/** Copia que hizo el servidor del estudio por su cuenta (sin la sesión de la persona), con su propio informe. */
export interface CopiaServidorNavegador {
  archivo: string;
  url: string;
  numero: string | null;
  sha256: string;
  bytes: number;
  sellos: { servicio: string; hora: string }[];
}

/** Paquete de capturas de la extensión «Sellá tu prueba» (sesión de quien genera el informe). */
export interface DatosInformeNavegador extends Comunes {
  navegador: {
    sha256: string;
    huellas: Record<Algoritmo, string>;
    bytes: number;
    base: string;
    capturas: CapturaNavegador[];
    paginas: { archivo: string; url: string; hora: string; sha256: string; bytes: number }[];
    videos?: VideoNavegador[];
    copias?: CopiaServidorNavegador[];
    /** Sellos pedidos mientras se capturaba, sobre la cadena de huellas de las piezas. */
    tiras?: TiraNavegador[];
    avance?: { piezas: number; sellos: { cubre: number; hora: string; servicio: string; huella: string; archivo: string }[] };
    cuentas?: CuentaNavegador[];
    /** Mensajes leídos de las pantallas capturadas (WhatsApp Web con remitente y hora; otros chats, solo texto). */
    transcripcion?: { fuente: 'whatsapp' | 'filas' | null; mensajes: { encabezado: string; texto: string }[] };
    entorno: { extension: string; userAgent: string; zonaHoraria: string; idioma: string };
  };
}

type Datos = DatosInforme | DatosInformeChat | DatosInformeWeb | DatosInformeNavegador;

const ZONA = 'America/Argentina/Tucuman';
const SITIO = 'www.marcorossi.com.ar';
const MAIL = 'estudio@marcorossi.com.ar';

// Colores de marca (navy del favicon y el gris azulado del sitio).
type Color = [number, number, number];
const NAVY: Color = [10, 25, 41];
const ACENTO: Color = [86, 127, 145];
const GRIS: Color = [96, 108, 122];
const FONDO: Color = [242, 244, 247];

// A4 en mm.
const ANCHO = 210;
const ALTO = 297;
const MARGEN = 20;
const UTIL = ANCHO - MARGEN * 2;
const ARRIBA = 42; // donde empieza el contenido, debajo del encabezado
const ABAJO = ALTO - 30; // donde termina, arriba del pie

const LOGO_PROPORCION = 9508 / 3326; // Isologo horizontal del manual de marca

// Helvetica de PDF solo tiene caracteres latinos (WinAnsi). Lo que no entra
// (emojis, otros alfabetos) se muestra como "?".
const WINANSI_EXTRA = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
const latino = (s: string) =>
  Array.from(s, (c) => (c.charCodeAt(0) <= 0xff || WINANSI_EXTRA.includes(c) ? c : '?')).join('');

const fechaLarga = (d: Date) =>
  d.toLocaleString('es-AR', { timeZone: ZONA, dateStyle: 'long', timeStyle: 'medium', hourCycle: 'h23' });

const fechaClave = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: ZONA }).replace(/-/g, '');

const miles = (n: number) => n.toLocaleString('es-AR');
const duracion = (ms: number) => {
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`;
};

/** "Sectigo", "Sectigo y DigiCert", "A, B y C". */
const enumerar = (v: string[]) => (v.length <= 1 ? v.join('') : `${v.slice(0, -1).join(', ')} y ${v[v.length - 1]}`);

function tamano(bytes: number, conBytes = true): string {
  if (bytes < 1024) return `${miles(bytes)} bytes`;
  const unidades = ['KB', 'MB', 'GB'];
  let valor = bytes / 1024;
  let i = 0;
  while (valor >= 1024 && i < unidades.length - 1) {
    valor /= 1024;
    i++;
  }
  const corto = `${valor.toLocaleString('es-AR', { maximumFractionDigits: 1 })} ${unidades[i]}`;
  return conBytes ? `${miles(bytes)} bytes (${corto})` : corto;
}

const telefonoLindo = (n: string) => `+${n.slice(0, 2)} ${n.slice(2, 3)} ${n.slice(3, 6)} ${n.slice(6, 9)}-${n.slice(9)}`;

async function cargarLogo(): Promise<Uint8Array | null> {
  try {
    const r = await fetch('/informe/logo-mr.png');
    if (!r.ok) return null;
    return new Uint8Array(await r.arrayBuffer());
  } catch {
    return null;
  }
}

const limpiarNombre = (s: string) =>
  s
    .replace(/\.[^.]+$/, '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'archivo';

/** Número local, para cuando el registro no respondió o no se pidió. */
export function numeroLocal(fecha: Date, sha256: string): string {
  return `MR-${fechaClave(fecha)}-${sha256.slice(0, 8).toUpperCase()}`;
}

/** Nombre base de los archivos que se descargan (sin extensión). */
export function nombreBase(d: Datos): string {
  if ('web' in d) return d.web.base;
  if ('navegador' in d) return d.navegador.base;
  if ('chat' in d) {
    const base = d.chat.tipo === 'zip' ? limpiarNombre(d.chat.contenedor.nombre) : 'chat-whatsapp';
    return `Informe-integridad-${base}-${fechaClave(d.fecha)}`;
  }
  const base = d.tipo === 'archivo' ? limpiarNombre(d.nombre ?? 'archivo') : 'texto';
  return `Informe-integridad-${base}-${fechaClave(d.fecha)}`;
}

/** La huella que se sella y que identifica al informe. */
export function huellaPrincipal(d: Datos): string {
  if ('web' in d) return d.web.sha256;
  if ('navegador' in d) return d.navegador.sha256;
  if ('chat' in d) return d.chat.tipo === 'zip' ? d.chat.contenedor.huellas['SHA-256'] : d.chat.huellaConjunto;
  return d.huellas['SHA-256'];
}

// --- La hoja: encabezado, pie y bloques comunes --------------------------------------------

const interlinea = (puntos: number) => puntos * 0.3528 * 1.4;

class Hoja {
  doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  y = ARRIBA;
  private secciones = 0;

  constructor(
    private numero: string,
    private logo: Uint8Array | null,
  ) {
    this.encabezado();
  }

  private encabezado() {
    const doc = this.doc;
    if (this.logo) {
      const alto = 13;
      doc.addImage(this.logo, 'PNG', MARGEN, 14, alto * LOGO_PROPORCION, alto, 'logo', 'FAST');
    } else {
      doc.setFont('helvetica', 'bold').setFontSize(14).setTextColor(...NAVY);
      doc.text('Marco Rossi · Abogado', MARGEN, 23);
    }
    // Con espaciado entre letras jsPDF no alinea bien a la derecha: se calcula a mano.
    const rotulo = 'INFORME DE INTEGRIDAD DIGITAL';
    const espacio = 0.4;
    doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...ACENTO);
    const anchoRotulo = doc.getTextWidth(rotulo) + espacio * (rotulo.length - 1);
    doc.text(rotulo, ANCHO - MARGEN - anchoRotulo, 19, { charSpace: espacio });
    doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...GRIS);
    doc.text(`N.º ${this.numero}`, ANCHO - MARGEN, 24.5, { align: 'right' });
    doc.setDrawColor(...NAVY).setLineWidth(0.5);
    doc.line(MARGEN, 32, ANCHO - MARGEN, 32);
  }

  nuevaPagina() {
    this.doc.addPage();
    this.encabezado();
    this.y = ARRIBA;
  }

  lugar(alto: number) {
    if (this.y + alto > ABAJO) this.nuevaPagina();
  }

  titulo(texto: string, bajada: string) {
    this.doc.setFont('helvetica', 'bold').setFontSize(19).setTextColor(...NAVY);
    this.doc.text(texto, MARGEN, this.y + 6);
    this.y += 11;
    this.parrafo(bajada, { color: GRIS, despues: 3 });
  }

  parrafo(texto: string, o: { tamano?: number; color?: Color; negrita?: boolean; despues?: number } = {}) {
    const t = o.tamano ?? 10;
    const doc = this.doc;
    doc.setFont('helvetica', o.negrita ? 'bold' : 'normal').setFontSize(t).setTextColor(...(o.color ?? NAVY));
    const lineas: string[] = doc.splitTextToSize(latino(texto), UTIL);
    for (const linea of lineas) {
      this.lugar(interlinea(t));
      doc.text(linea, MARGEN, this.y + interlinea(t) * 0.75);
      this.y += interlinea(t);
    }
    this.y += o.despues ?? 2;
  }

  /** `juntoCon`: alto de lo que sigue al título y no conviene separar de él. */
  seccion(titulo: string, juntoCon = 20) {
    this.lugar(11 + juntoCon);
    this.y += 4;
    this.secciones++;
    this.doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(...ACENTO);
    this.doc.text(`${this.secciones}. ${titulo}`.toUpperCase(), MARGEN, this.y + 3, { charSpace: 0.5 });
    this.y += 7;
  }

  fila(etiqueta: string, valor: string) {
    const doc = this.doc;
    const anchoEtiqueta = 46;
    doc.setFont('helvetica', 'normal').setFontSize(10);
    const lineas: string[] = doc.splitTextToSize(latino(valor), UTIL - anchoEtiqueta);
    const alto = lineas.length * interlinea(10) + 1.5;
    this.lugar(alto);
    doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...GRIS);
    doc.text(latino(etiqueta), MARGEN, this.y + interlinea(10) * 0.75);
    doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(...NAVY);
    lineas.forEach((linea, i) => doc.text(linea, MARGEN + anchoEtiqueta, this.y + interlinea(10) * (0.75 + i)));
    this.y += alto;
  }

  caja(lineas: string[], o: { tamano?: number; etiqueta?: string; destacada?: boolean } = {}) {
    const doc = this.doc;
    const t = o.tamano ?? 9.5;
    const relleno = 3;
    const altoEtiqueta = o.etiqueta ? 5 : 0;
    const alto = altoEtiqueta + lineas.length * interlinea(t) + relleno * 2;
    this.lugar(alto + 2);
    if (o.destacada) {
      doc.setFillColor(...FONDO).setDrawColor(...NAVY).setLineWidth(0.4);
      doc.roundedRect(MARGEN, this.y, UTIL, alto, 1.5, 1.5, 'FD');
    } else {
      doc.setFillColor(...FONDO);
      doc.roundedRect(MARGEN, this.y, UTIL, alto, 1.5, 1.5, 'F');
    }
    let yy = this.y + relleno;
    if (o.etiqueta) {
      doc.setFont('helvetica', 'bold').setFontSize(8.5).setTextColor(...NAVY);
      doc.text(latino(o.etiqueta), MARGEN + 4, yy + 3);
      yy += altoEtiqueta;
    }
    doc.setFont('courier', 'normal').setFontSize(t).setTextColor(...NAVY);
    lineas.forEach((linea, i) => doc.text(latino(linea), MARGEN + 4, yy + interlinea(t) * (0.75 + i)));
    this.y += alto + 2.5;
  }

  private qr(texto: string, x: number, y: number, lado: number) {
    const { data, size } = encode(texto, { ecc: 'M', border: 0 });
    const modulo = lado / size;
    this.doc.setFillColor(...NAVY);
    data.forEach((fila, f) =>
      fila.forEach((lleno, c) => {
        if (lleno) this.doc.rect(x + c * modulo, y + f * modulo, modulo + 0.01, modulo + 0.01, 'F');
      }),
    );
  }

  /** Recuadro con el QR de la verificación online, arriba de todo. */
  verificacionOnline(registro: Registro | null | undefined, pedido: boolean | undefined) {
    const doc = this.doc;
    if (registro?.registrado && registro.numero) {
      const url = urlDeVerificacion(registro.numero);
      const alto = 34;
      this.lugar(alto + 4);
      const y = this.y;
      doc.setFillColor(...FONDO);
      doc.roundedRect(MARGEN, y, UTIL, alto, 2, 2, 'F');
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(MARGEN + 3, y + 3, alto - 6, alto - 6, 1, 1, 'F');
      this.qr(url, MARGEN + 5, y + 5, alto - 10);
      const x = MARGEN + alto + 2;
      doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(...NAVY);
      doc.text('Verificá este informe online', x, y + 9);
      doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...GRIS);
      const texto: string[] = doc.splitTextToSize(
        `Escaneá el código o entrá a ${SITIO}/verificar con el número ${registro.numero}. La página muestra la ` +
          'huella registrada, vuelve a comprobar los sellos de tiempo y permite cargar el archivo para ver si coincide.',
        UTIL - alto - 6,
      );
      texto.forEach((l, i) => doc.text(l, x, y + 15 + i * interlinea(9)));
      doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(...ACENTO);
      doc.textWithLink(`${SITIO}/verificar?n=${registro.numero}`, x, y + alto - 4.5, { url });
      this.y += alto + 3;
    } else if (pedido) {
      this.parrafo(
        'Este informe no quedó en el registro online porque el servicio no respondió. Se puede verificar igual con ' +
          'las huellas y, si los tiene, con los sellos de tiempo (punto «Cómo verificarlo»).',
        { tamano: 8.5, color: GRIS, despues: 3 },
      );
    }
  }

  /** Datos internos de la foto (EXIF), con sus avisos. */
  datosFoto(f: DatosFoto, incluirUbicacion: boolean | undefined) {
    this.seccion('Datos internos de la foto', 24);
    if (f.tieneDatos) {
      if (f.captura) this.fila(etiquetaFecha(f), `${f.captura}${f.zona ? ` (UTC${f.zona})` : ' (sin zona horaria)'}`);
      if (f.horaGps) this.fila('Hora satelital (GPS)', f.horaGps);
      if (f.dispositivo) this.fila('Celular o cámara', f.dispositivo);
      if (f.software) this.fila('Software', f.software);
      if (f.modificada && f.modificada !== f.captura) this.fila('Guardada de nuevo', f.modificada);
      if (f.ancho && f.alto) this.fila('Tamaño de imagen', `${f.ancho} × ${f.alto} píxeles`);
      if (f.gps) {
        if (incluirUbicacion) {
          this.fila('Ubicación (GPS)', `${textoUbicacion(f.gps)} (latitud, longitud)`);
          this.doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...ACENTO);
          this.lugar(5);
          this.doc.textWithLink('Ver en el mapa (OpenStreetMap)', MARGEN + 46, this.y + 2.5, { url: urlMapa(f.gps) });
          this.y += 5;
        } else {
          this.fila('Ubicación (GPS)', 'La foto tiene ubicación; quien generó el informe eligió no incluirla.');
        }
      }
      this.y += 1;
    }
    const avisos = f.avisos.filter((a) => !a.texto.startsWith('Tiene la ubicación'));
    if (!f.tieneDatos && !avisos.length) this.parrafo('La imagen no trae datos de cámara.', { tamano: 9.5 });
    for (const a of avisos) this.parrafo(`• ${a.texto}`, { tamano: 9, despues: 0.8 });
    this.y += 1.5;
    this.parrafo(
      'Los datos internos los escribe el celular o la cámara y se pueden editar con programas comunes antes de generar ' +
        'el informe: suman como indicio, no prueban por sí solos. Como la huella del archivo los incluye, desde el ' +
        `sello ya no pueden cambiarse sin que se note. ${AVISO_COPIA}`,
      { tamano: 8.5, color: GRIS },
    );
  }

  /** Datos internos del video, con sus avisos. */
  datosVideo(v: DatosVideo, incluirUbicacion: boolean | undefined) {
    this.seccion('Datos internos del video', 24);
    for (const [etiqueta, valor] of filasVideo(v)) this.fila(etiqueta, valor);
    if (v.gps) {
      if (incluirUbicacion) {
        this.fila('Ubicación (GPS)', `${textoUbicacion(v.gps)} (latitud, longitud)`);
        this.doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...ACENTO);
        this.lugar(5);
        this.doc.textWithLink('Ver en el mapa (OpenStreetMap)', MARGEN + 46, this.y + 2.5, { url: urlMapa(v.gps) });
        this.y += 5;
      } else {
        this.fila('Ubicación (GPS)', 'El video tiene ubicación; quien generó el informe eligió no incluirla.');
      }
    }
    this.y += 1;
    const avisos = v.avisos.filter((a) => !a.texto.startsWith('Tiene la ubicación'));
    if (!filasVideo(v).length && !avisos.length) this.parrafo('El video no trae datos de grabación.', { tamano: 9.5 });
    for (const a of avisos) this.parrafo(`• ${a.texto}`, { tamano: 9, despues: 0.8 });
    this.y += 1.5;
    this.parrafo(
      'Los datos internos los escribe el celular o la cámara y se pueden editar con programas comunes antes de generar ' +
        'el informe: suman como indicio, no prueban por sí solos. Algunos celulares guardan la fecha del archivo con la ' +
        'hora local en lugar de UTC. Como la huella del archivo los incluye, desde el sello ya no pueden cambiarse sin ' +
        `que se note. ${AVISO_COPIA}`,
      { tamano: 8.5, color: GRIS },
    );
  }

  /** La imagen analizada, de referencia: entra en lo que queda de la hoja si alcanza, si no va a la siguiente. */
  imagenDeReferencia(v: { jpeg: Uint8Array; ancho: number; alto: number }, nombre: string, leyenda?: string) {
    const doc = this.doc;
    const ALTO_MAXIMO = ABAJO - ARRIBA - 28;
    const natural = (v.alto * UTIL) / v.ancho;
    let alto = Math.min(natural, ALTO_MAXIMO);
    const disponible = ABAJO - this.y - 30;
    if (alto > disponible && disponible >= Math.min(alto, 110)) alto = disponible;
    const ancho = (v.ancho * alto) / v.alto;
    this.seccion('Cómo se ve', alto + 10);
    const x = MARGEN + (UTIL - ancho) / 2;
    doc.addImage(v.jpeg, 'JPEG', x, this.y, ancho, alto, 'imagen-analizada', 'MEDIUM');
    doc.setDrawColor(210, 216, 224).setLineWidth(0.3);
    doc.rect(x, this.y, ancho, alto);
    this.y += alto + 2;
    this.parrafo(
      `${leyenda ?? `Reproducción reducida de ${nombre}`}, solo como referencia. La huella digital y los sellos de ` +
        'tiempo corresponden al archivo original, no a esta copia.',
      { tamano: 8.5, color: GRIS },
    );
  }

  declaracion(d: Declaracion | null | undefined) {
    if (!hayDeclaracion(d)) return;
    this.seccion('Declaración de quien genera el informe', 24);
    const filas: [string, string][] = [
      ['Nombre', d.nombre],
      ['Documento', d.documento],
      ['Dispositivo y línea', d.dispositivo],
      ['Cómo se obtuvo', d.obtencion],
      ['Conversación o cuenta', d.contraparte],
      ['Detalle', d.detalle],
    ];
    for (const [etiqueta, valor] of filas) if (valor.trim()) this.fila(etiqueta, valor.trim());
    this.parrafo(
      'Datos declarados por quien generó el informe. No fueron verificados por el estudio ni por la herramienta, y ' +
        'no salieron de su dispositivo: solo constan en este PDF.',
      { tamano: 8.5, color: GRIS },
    );
  }

  huellas(valores: Record<Algoritmo, string>) {
    for (const algoritmo of ALGORITMOS) {
      const valor = valores[algoritmo];
      const principal = algoritmo === 'SHA-256';
      this.caja(valor.match(/.{1,64}/g) ?? [valor], {
        etiqueta: principal ? 'SHA-256 (huella de referencia, la que se sella)' : algoritmo,
        destacada: principal,
      });
    }
    this.parrafo(
      'SHA-512, SHA-1 y MD5 se incluyen por compatibilidad con otras herramientas. SHA-1 y MD5 tienen debilidades ' +
        'conocidas (se pueden fabricar dos archivos distintos con la misma huella), por eso la huella de referencia ' +
        'de este informe es la SHA-256.',
      { tamano: 8.5, color: GRIS },
    );
  }

  /** Fecha del cálculo y los sellos de tiempo de terceros, si hay. */
  fecha(fecha: Date, sellos: Sello[], pedido: boolean | undefined, queSella: string, reloj = 'Hora del dispositivo') {
    this.seccion('Fecha y hora', sellos.length ? 30 : 24);
    sellos.forEach((s, i) => {
      this.lugar(22);
      this.fila(
        sellos.length > 1 ? `Sello ${i + 1}: ${s.servicio}` : `Sello de ${s.servicio}`,
        `${fechaLarga(new Date(s.hora))} (hora de Argentina, UTC-3) · ${s.hora} en UTC`,
      );
      this.fila('Emitido por', s.firmante);
      this.fila('N.º de serie', s.serie);
      this.y += 1.5;
    });
    if (sellos.length) {
      this.fila(reloj, fechaLarga(fecha));
      const quienes = enumerar(sellos.map((s) => s.servicio));
      this.parrafo(
        `${sellos.length > 1 ? 'Los sellos los emitieron' : 'El sello lo emitió'} ${quienes}, ` +
          `${sellos.length > 1 ? 'servicios independientes del estudio y entre sí' : 'un servicio independiente del estudio'}, ` +
          `con el estándar internacional RFC 3161: ${sellos.length > 1 ? 'cada uno firmó' : 'firmó'} ${queSella} junto con ` +
          'la hora. Solo se les envió la huella, nunca el contenido. Se pueden verificar sin intervención del estudio.',
        { tamano: 8.5, color: GRIS },
      );
    } else {
      this.fila('Hora de Argentina', `${fechaLarga(fecha)} (UTC-3)`);
      this.fila('Hora universal (UTC)', fecha.toISOString().replace(/\.\d{3}Z$/, 'Z'));
      this.parrafo(
        (pedido ? 'No se pudo obtener sellos de tiempo de terceros. ' : '') +
          'La fecha surge del reloj del dispositivo. No es un sello de tiempo emitido por un tercero.',
        { tamano: 8.5, color: GRIS },
      );
    }
  }

  /** El sello en Bitcoin (OpenTimestamps), si llegó. */
  bitcoin(registro: Registro | null | undefined) {
    if (!registro?.ots) return;
    this.lugar(24);
    // Al armar el PDF el sello está pendiente: no decir que «quedó anclada» todavía.
    const donde =
      registro.registrado && registro.numero
        ? `en ${SITIO.replace('https://', '')}/verificar, con el N.º ${registro.numero}, figuran`
        : 'con el comprobante (.ots) y el archivo, en opentimestamps.org figuran';
    this.fila(
      'Sello en Bitcoin',
      'Pedido a OpenTimestamps junto con este informe. En unas horas la huella queda escrita en un bloque de ' +
        'Bitcoin, un registro público que copian miles de computadoras y que nadie puede modificar, ni siquiera el ' +
        `estudio. Desde entonces, ${donde} el número de bloque y su fecha: prueba que el contenido existía antes de ` +
        'ese bloque. No depende de ninguna empresa y no vence.',
    );
    this.y += 1.5;
  }

  /** Cómo verificar el sello en Bitcoin sin el estudio. */
  verificarBitcoin(registro: Registro | null | undefined, archivo: string) {
    if (!registro?.ots) return;
    this.lugar(30);
    this.caja([`ots verify "${archivo}.ots"`], { etiqueta: 'Sello en Bitcoin (cliente oficial de OpenTimestamps)', tamano: 8 });
    this.parrafo(
      `Con «${archivo}» y su comprobante «${archivo}.ots» en la misma carpeta (el comprobante completo se baja de ` +
        `${SITIO.replace('https://', '')}/verificar). Sin el programa, en la web oficial de OpenTimestamps ` +
        '(opentimestamps.org), un proyecto abierto e independiente del estudio: se cargan el comprobante y el archivo. ' +
        'Las dos vías indican el bloque de Bitcoin y su fecha: la huella existía antes de ese bloque.',
      { tamano: 8.5, color: GRIS },
    );
  }

  verificarSellos(sellos: Sello[], sha256: string, base: string) {
    if (!sellos.length) return;
    this.lugar(50);
    this.parrafo(
      `Sellos de tiempo: con OpenSSL 3 y el archivo .tsr de cada sello (se bajan desde la herramienta o desde ` +
        `${SITIO}/verificar, y también se pueden rearmar con el anexo):`,
      { tamano: 9.5, despues: 2.5 },
    );
    for (const s of sellos) {
      const archivo = nombreTsr(base, s);
      this.caja(
        [`openssl ts -verify -in "${archivo}" \\`, `  -digest ${sha256} \\`, '  -CAfile /etc/ssl/certs/ca-certificates.crt'],
        { etiqueta: `Sello de ${s.servicio} (en Linux)`, tamano: 8 },
      );
    }
    this.parrafo(
      'En Mac, con OpenSSL 3 (por ejemplo instalado con Homebrew), es el mismo comando con «-CAfile /etc/ssl/cert.pem». ' +
        'Cada uno tiene que responder «Verification: OK».',
      { tamano: 9.5 },
    );
  }

  llamado(numero: string) {
    const doc = this.doc;
    const alto = 34;
    this.lugar(alto + 6);
    this.y += 4;
    const y = this.y;
    doc.setFillColor(...NAVY);
    doc.roundedRect(MARGEN, y, UTIL, alto, 2, 2, 'F');
    doc.setFont('helvetica', 'bold').setFontSize(12.5).setTextColor(255, 255, 255);
    doc.text('¿Necesitás que esta prueba sirva en un juicio?', MARGEN + 6, y + 9);
    doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(214, 226, 240);
    const texto: string[] = doc.splitTextToSize(
      'Te ayudamos a preservarla con acta notarial o pericia informática. El diagnóstico inicial es sin cargo y dura 20 minutos.',
      UTIL - 12,
    );
    texto.forEach((l, i) => doc.text(l, MARGEN + 6, y + 15.5 + i * interlinea(9.5)));
    doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(255, 255, 255);
    const yLinks = y + alto - 6;
    doc.textWithLink(`Reservá tu turno: ${SITIO}/agendar`, MARGEN + 6, yLinks, { url: `https://${SITIO}/agendar` });
    const wa = `WhatsApp: ${telefonoLindo(WHATSAPP_NUMBER)}`;
    const mensaje = encodeURIComponent(
      `Hola, generé el informe de integridad ${numero} en la web y quiero preservar una prueba digital.`,
    );
    doc.textWithLink(wa, ANCHO - MARGEN - 6 - doc.getTextWidth(wa), yLinks, {
      url: `https://wa.me/${WHATSAPP_NUMBER}?text=${mensaje}`,
    });
    this.y += alto + 4;
  }

  /** Anexo con cada .tsr en base64, para que el PDF solo alcance para verificar. */
  anexoSellos(sellos: Sello[], base: string) {
    if (!sellos.length) return;
    this.nuevaPagina();
    this.doc.setFont('helvetica', 'bold').setFontSize(13).setTextColor(...NAVY);
    this.doc.text('Anexo: comprobantes de los sellos de tiempo', MARGEN, this.y + 5);
    this.y += 10;
    this.parrafo(
      'Son los archivos .tsr de cada sello, en base64, para verificarlos aunque no haya conexión. Para rearmar uno, ' +
        'copiá su bloque en un archivo de texto (por ejemplo sello.b64) y convertilo: en Linux o Mac con ' +
        '«base64 -d sello.b64 > sello.tsr»; en Windows con «certutil -decode sello.b64 sello.tsr».',
      { tamano: 8.5, color: GRIS, despues: 3 },
    );
    const t = 7;
    for (const s of sellos) {
      this.lugar(30);
      this.parrafo(`${nombreTsr(base, s)} (sello de ${s.servicio})`, { tamano: 9, negrita: true, despues: 1.5 });
      // En tramos que llenen lo que queda de cada hoja.
      const lineas = s.tsr.match(/.{1,76}/g) ?? [];
      for (let i = 0; i < lineas.length; ) {
        if (ABAJO - this.y < 30) this.nuevaPagina();
        const entran = Math.max(5, Math.floor((ABAJO - this.y - 10) / interlinea(t)));
        this.caja(lineas.slice(i, i + entran), { tamano: t });
        i += entran;
      }
      this.y += 3;
    }
  }

  pies() {
    const doc = this.doc;
    const paginas = doc.getNumberOfPages();
    for (let p = 1; p <= paginas; p++) {
      doc.setPage(p);
      doc.setDrawColor(220, 224, 230).setLineWidth(0.3);
      doc.line(MARGEN, ALTO - 22, ANCHO - MARGEN, ALTO - 22);
      doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...NAVY);
      doc.text('Estudio Marco Rossi', MARGEN, ALTO - 16.5);
      doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...GRIS);
      doc.text(`${OFICINA.calle}, ${OFICINA.unidad} · ${OFICINA.ciudad} · ${MAIL} · ${SITIO}`, MARGEN, ALTO - 12.5);
      doc.text(`Página ${p} de ${paginas}`, ANCHO - MARGEN, ALTO - 16.5, { align: 'right' });
    }
  }
}

async function nuevaHoja(numero: string, propiedades: { titulo: string; asunto: string }) {
  const hoja = new Hoja(numero, await cargarLogo());
  hoja.doc.setProperties({
    title: `${propiedades.titulo} ${numero}`,
    subject: latino(propiedades.asunto),
    author: 'Estudio Marco Rossi',
    creator: `${SITIO}/herramientas`,
    keywords: 'hash, SHA-256, integridad, prueba digital, sello de tiempo',
  });
  return hoja;
}

const sellosDe = (d: Comunes) => d.registro?.sellos ?? [];
const numeroDe = (d: Comunes, sha256: string) => d.registro?.numero ?? numeroLocal(d.fecha, sha256);

// --- Informe de un archivo o un texto ------------------------------------------------------

export async function generarInforme(d: DatosInforme): Promise<jsPDF> {
  const esArchivo = d.tipo === 'archivo';
  const sha256 = d.huellas['SHA-256'];
  const numero = numeroDe(d, sha256);
  const base = nombreBase(d);
  const sellos = sellosDe(d);
  const h = await nuevaHoja(numero, {
    titulo: 'Informe de integridad digital',
    asunto: esArchivo ? d.nombre ?? '' : 'Texto',
  });

  h.titulo(
    !esArchivo
      ? 'Informe de integridad de texto'
      : d.foto
        ? 'Informe de integridad de foto'
        : d.video
          ? 'Informe de integridad de video'
          : 'Informe de integridad de archivo',
    'Huella digital (hash) calculada en el dispositivo de quien generó este informe. ' +
      (esArchivo ? 'El archivo no se subió a internet.' : 'El texto no se envió a internet.'),
  );
  h.verificacionOnline(d.registro, d.registroPedido);

  h.seccion(esArchivo ? 'Archivo analizado' : 'Texto analizado');
  if (esArchivo) {
    h.fila('Nombre', d.nombre ?? '');
    h.fila('Tamaño', tamano(d.bytes));
    h.fila('Tipo', d.mime || 'sin especificar');
    if (d.modificado) h.fila('Última modificación', `${fechaLarga(new Date(d.modificado))} (según el dispositivo)`);
  } else {
    const caracteres = Array.from(d.texto ?? '');
    h.fila('Extensión', `${miles(caracteres.length)} caracteres · ${tamano(d.bytes)} en UTF-8`);
    const MAX = 2000;
    h.doc.setFont('courier', 'normal').setFontSize(8.5);
    const lineas: string[] = h.doc.splitTextToSize(latino(caracteres.slice(0, MAX).join('')), UTIL - 8);
    h.y += 1;
    // En tramos, para que un texto largo pueda seguir en la página siguiente.
    for (let i = 0; i < lineas.length; i += 30) h.caja(lineas.slice(i, i + 30), { tamano: 8.5 });
    if (caracteres.length > MAX) {
      h.parrafo(`Se muestran los primeros ${miles(MAX)} caracteres. La huella corresponde al texto completo.`, {
        tamano: 8.5,
        color: GRIS,
      });
    }
  }

  if (esArchivo && d.foto) h.datosFoto(d.foto, d.incluirUbicacion);
  if (esArchivo && d.video) h.datosVideo(d.video, d.incluirUbicacion);
  if (esArchivo && d.vista) {
    const segundo = d.vista.segundo;
    h.imagenDeReferencia(
      d.vista,
      d.nombre ?? 'la imagen',
      segundo !== undefined
        ? `Un cuadro de ${d.nombre ?? 'el video'} (segundo ${segundo.toLocaleString('es-AR', { maximumFractionDigits: 1 })}), reducido`
        : undefined,
    );
  }
  h.declaracion(d.declaracion);
  h.fecha(d.fecha, sellos, d.registroPedido, `la huella SHA-256 ${esArchivo ? 'del archivo' : 'del texto'}`);
  h.bitcoin(d.registro);

  h.seccion('Huellas digitales', 22);
  h.huellas(d.huellas);

  h.seccion('Cómo verificarlo', esArchivo ? 62 : 26);
  h.parrafo(
    'Cualquier persona puede volver a calcular la huella y compararla con la de este informe. Si coincide, el ' +
      (esArchivo ? 'archivo' : 'texto') +
      ' es idéntico bit a bit. Si cambió aunque sea un solo carácter, la huella es completamente distinta.',
    { despues: 3 },
  );
  if (esArchivo) {
    const nombre = d.nombre ?? 'archivo';
    const nombreComando = latino(nombre) === nombre ? nombre : 'nombre-del-archivo';
    h.caja([`certutil -hashfile "${nombreComando}" SHA256`], { etiqueta: 'En Windows (símbolo del sistema)', tamano: 8.5 });
    h.caja([`shasum -a 256 "${nombreComando}"`], { etiqueta: 'En Mac o Linux (terminal)', tamano: 8.5 });
    h.parrafo(`O cargando el mismo archivo en ${SITIO}/verificar, que tampoco lo sube a internet.`, { tamano: 9.5 });
  } else {
    h.parrafo(
      `Pegando exactamente el mismo texto, con los mismos espacios y saltos de línea, en ${SITIO}/herramientas.`,
      { tamano: 9.5 },
    );
  }
  h.verificarSellos(sellos, sha256, base);
  if (esArchivo && d.nombre) h.verificarBitcoin(d.registro, d.nombre);

  seccionEscrito(h, textoParaEscritoArchivo(d));

  h.seccion('Alcance', 28);
  h.parrafo(
    `Este informe deja constancia de la huella digital del ${esArchivo ? 'archivo' : 'texto'} ` +
      (sellos.length ? 'y de que esa huella existía a la hora de los sellos de tiempo. ' : 'en el momento indicado. ') +
      'No acredita quién lo creó, cuándo se creó ni que su contenido sea verdadero. ' +
      (esArchivo
        ? 'Corresponde a este archivo exacto: una copia reenviada por WhatsApp, redes o un mail comprimido es otro ' +
          'archivo, con otra huella. '
        : '') +
      'No reemplaza un acta notarial ni una pericia informática, que son las que dan más fuerza a una prueba digital ' +
      'en un juicio. Fue generado con una herramienta gratuita y no constituye asesoramiento legal.',
    { tamano: 9.5 },
  );

  h.llamado(numero);
  h.anexoSellos(sellos, base);
  h.pies();
  return h.doc;
}

// --- Informe de un chat de WhatsApp exportado ----------------------------------------------

export async function generarInformeChat(d: DatosInformeChat): Promise<jsPDF> {
  const { chat } = d;
  const sha256 = huellaPrincipal(d);
  const numero = numeroDe(d, sha256);
  const base = nombreBase(d);
  const sellos = sellosDe(d);
  const h = await nuevaHoja(numero, {
    titulo: 'Informe de integridad de chat de WhatsApp',
    asunto: chat.tipo === 'zip' ? chat.contenedor.nombre : 'Chat de WhatsApp exportado',
  });

  h.titulo(
    'Informe de integridad de chat',
    'Chat de WhatsApp exportado. Las huellas digitales (hash) se calcularon en el dispositivo de quien generó este ' +
      'informe: el chat y sus archivos no se subieron a internet.',
  );
  h.verificacionOnline(d.registro, d.registroPedido);

  h.seccion('Qué se analizó', 30);
  if (chat.tipo === 'zip') {
    h.fila('Archivo', chat.contenedor.nombre);
    h.fila('Tamaño', tamano(chat.contenedor.bytes));
  } else {
    h.fila('Archivos', `${miles(chat.archivos.length)} archivos sueltos (sin .zip)`);
    h.fila('Tamaño total', tamano(chat.bytes));
  }
  const r = chat.resumen;
  const adjuntos = chat.archivos.length - (r ? 1 : 0);
  h.fila(
    'Contenido',
    r ? `El chat (${r.archivoChat}) y ${miles(adjuntos)} archivos adjuntos` : `${miles(chat.archivos.length)} archivos`,
  );
  if (r) {
    const nombres =
      r.participantes.slice(0, 12).join(', ') + (r.participantes.length > 12 ? ` y ${r.participantes.length - 12} más` : '');
    h.fila('Participantes', nombres || 'no se pudieron leer');
    h.fila(
      'Mensajes',
      r.mensajes ? `${miles(r.mensajes)}, del ${r.primero} al ${r.ultimo} (según el chat)` : 'no se pudieron leer',
    );
    if (r.adjuntosFaltantes.length) {
      const muestra = r.adjuntosFaltantes.slice(0, 5).join(', ') + (r.adjuntosFaltantes.length > 5 ? '…' : '');
      h.fila(
        'Adjuntos que faltan',
        `${miles(r.adjuntosFaltantes.length)} de ${miles(r.adjuntosMencionados)} mencionados en el chat no vinieron en el export: ${muestra}`,
      );
    }
    if (r.multimediaOmitida) {
      h.fila(
        'Sin archivos',
        `${miles(r.multimediaOmitida)} mensajes dicen «multimedia omitido»: el chat se exportó sin incluir los archivos.`,
      );
    }
  } else {
    h.parrafo('No se encontró el texto del chat (.txt) entre los archivos, así que no hay resumen de mensajes.', {
      tamano: 8.5,
      color: GRIS,
    });
  }

  h.declaracion(d.declaracion);
  h.fecha(d.fecha, sellos, d.registroPedido, chat.tipo === 'zip' ? 'la huella SHA-256 del .zip' : 'la huella SHA-256 del conjunto');
  h.bitcoin(d.registro);

  if (chat.tipo === 'zip') {
    h.seccion('Huellas del archivo .zip', 22);
    h.huellas(chat.contenedor.huellas);
  } else {
    h.seccion('Huella del conjunto', 40);
    h.caja([chat.huellaConjunto], { etiqueta: 'SHA-256 del conjunto (la que se sella)', destacada: true });
    h.parrafo(
      'Es la huella SHA-256 de la lista del punto siguiente, escrita como la escribe sha256sum: una línea por archivo ' +
        'con «huella», dos espacios y el nombre, ordenadas por nombre, cada una terminada en salto de línea.',
      { tamano: 8.5, color: GRIS },
    );
  }

  // Detalle: nombre y tamaño en un renglón, la huella en el de abajo.
  h.seccion('Huella de cada archivo', 24);
  const doc = h.doc;
  chat.archivos.forEach((a, i) => {
    doc.setFont('helvetica', 'normal').setFontSize(8.5);
    const nombre: string[] = doc.splitTextToSize(latino(`${i + 1}. ${a.nombre}`), UTIL - 28);
    const alto = nombre.length * interlinea(8.5) + interlinea(8) + 2.5;
    h.lugar(alto);
    doc.setTextColor(...NAVY);
    nombre.forEach((l, j) => doc.text(l, MARGEN, h.y + interlinea(8.5) * (0.75 + j)));
    doc.setFontSize(8).setTextColor(...GRIS);
    doc.text(tamano(a.bytes, false), ANCHO - MARGEN, h.y + interlinea(8.5) * 0.75, { align: 'right' });
    doc.setFont('courier', 'normal').setFontSize(8).setTextColor(...NAVY);
    doc.text(a.sha256, MARGEN + 4, h.y + nombre.length * interlinea(8.5) + interlinea(8) * 0.75);
    h.y += alto;
    doc.setDrawColor(228, 232, 238).setLineWidth(0.2);
    doc.line(MARGEN, h.y - 1, ANCHO - MARGEN, h.y - 1);
  });
  h.y += 2;

  h.seccion('Cómo verificarlo', chat.tipo === 'zip' ? 62 : 40);
  if (chat.tipo === 'zip') {
    const nombre = chat.contenedor.nombre;
    const nombreComando = latino(nombre) === nombre ? nombre : 'nombre-del-archivo.zip';
    h.parrafo(
      'Si el .zip tiene la misma huella que este informe, es idéntico bit a bit, con todo lo que contiene. ' +
        'Para revisar cada archivo por separado, se descomprime y se compara cada huella con la lista del punto anterior.',
      { despues: 3 },
    );
    h.caja([`certutil -hashfile "${nombreComando}" SHA256`], { etiqueta: 'En Windows (símbolo del sistema)', tamano: 8.5 });
    h.caja([`shasum -a 256 "${nombreComando}"`], { etiqueta: 'En Mac o Linux (terminal)', tamano: 8.5 });
  } else {
    h.parrafo(
      'En la carpeta con los archivos, se calcula la huella de cada uno y se compara con la lista del punto anterior. ' +
        'En Mac o Linux: «shasum -a 256 *». Si además la lista completa da la huella del conjunto, no falta ni sobra nada.',
      { despues: 3 },
    );
  }
  h.verificarSellos(sellos, sha256, base);
  if (chat.tipo === 'zip') h.verificarBitcoin(d.registro, chat.contenedor.nombre);

  seccionEscrito(h, textoParaEscritoChat(d));

  h.seccion('Alcance', 34);
  h.parrafo(
    'Este informe deja constancia de las huellas digitales del chat exportado y de sus archivos ' +
      (sellos.length ? 'y de que esas huellas existían a la hora de los sellos de tiempo. ' : 'en el momento indicado. ') +
      'No acredita que el chat sea auténtico ni que esté completo: WhatsApp exporta lo que hay en el celular, y el ' +
      'texto exportado puede editarse antes de cargarlo. Los nombres de los participantes son los que figuran en el ' +
      'chat. Para que un chat tenga más fuerza en un juicio, lo recomendable es un acta notarial con el celular a la ' +
      'vista o una pericia informática. Fue generado con una herramienta gratuita y no constituye asesoramiento legal.',
    { tamano: 9.5 },
  );

  h.llamado(numero);
  h.anexoSellos(sellos, base);
  h.pies();
  return h.doc;
}

// --- Informe de una captura de página web ---------------------------------------------------

export async function generarInformeWeb(d: DatosInformeWeb): Promise<jsPDF> {
  const { web } = d;
  const x = web.datos;
  const sha256 = web.sha256;
  const numero = numeroDe(d, sha256);
  const base = nombreBase(d);
  const sellos = sellosDe(d);
  const nombreZip = `${base}.zip`;
  const h = await nuevaHoja(numero, { titulo: 'Informe de captura de página web', asunto: x.final || x.pedido });
  const doc = h.doc;

  h.titulo(
    'Informe de captura de página web',
    'El servidor del Estudio Marco Rossi abrió la dirección indicada con un navegador automático, sin iniciar sesión, ' +
      'y guardó lo que recibió en un paquete .zip. La huella de ese paquete es la que se selló y registró.',
  );
  h.verificacionOnline(d.registro, true);

  h.seccion('Página capturada', 40);
  h.fila('Dirección pedida', x.pedido);
  if (x.final && x.final !== x.pedido) h.fila('Dirección final', x.final);
  if (x.redirecciones.length) h.fila('Pasó por', x.redirecciones.join(' > '));
  h.fila('Título de la página', x.titulo || '(sin título)');
  h.fila('Respuesta', `${x.respuesta.estado}${x.respuesta.texto ? ` ${x.respuesta.texto}` : ''}${x.respuesta.estado < 400 ? ' (la página cargó)' : ' (error)'}`);
  if (x.respuesta.ip) h.fila('Servidor de la página', `IP ${x.respuesta.ip}${x.respuesta.puerto ? `, puerto ${x.respuesta.puerto}` : ''}`);
  if (x.tls) {
    const vence = x.tls.hasta ? `, válido hasta ${fechaLarga(new Date(x.tls.hasta)).replace(/ a las .*/, '')}` : '';
    h.fila('Certificado de seguridad', `${x.tls.sujeto ?? '—'}, emitido por ${x.tls.emisor ?? '—'}${vence} (${x.tls.protocolo ?? 'TLS'})`);
  } else {
    h.fila('Certificado de seguridad', 'La página no usa conexión segura (http).');
  }
  h.fila('Captura', `del ${fechaLarga(new Date(x.inicio))} al ${fechaLarga(new Date(x.fin)).replace(/^.* a las /, '')} (hora de Argentina, reloj del servidor)`);
  const avisos = avisosDeCaptura(x);
  if (avisos.length) {
    h.y += 1;
    for (const a of avisos) h.parrafo(`• ${a}`, { tamano: 9, despues: 0.8 });
  }

  h.seccion('Cómo se hizo', 46);
  h.fila('Navegador', `${x.navegador.nombre}, versión ${x.navegador.version}`);
  h.fila('Se presentó como', x.navegador.userAgent);
  h.fila('Ventana', `${x.navegador.ventana} píxeles · idioma ${x.navegador.idioma} · zona ${x.navegador.zonaHoraria}`);
  h.fila('Sesión', 'Sin iniciar sesión en ningún sitio y sin cookies previas.');
  h.fila('Desde', `${x.salida.descripcion}, IP ${x.salida.ip}`);
  h.fila('Conexiones', `${miles(x.solicitudes)} pedidos de la página, registrados en red.har`);

  if (web.vista) {
    const props = doc.getImageProperties(web.vista);
    const ancho = UTIL;
    // Si en esta hoja quedan al menos 90 mm, la imagen ocupa lo que queda; si no, va a la siguiente.
    const disponible = ABAJO - h.y - 26;
    const alto = Math.min((props.height * ancho) / props.width, disponible >= 90 ? disponible : 150);
    const anchoReal = (props.width * alto) / props.height;
    h.seccion('Cómo se veía', alto + 8);
    const xImg = MARGEN + (UTIL - Math.min(ancho, anchoReal)) / 2;
    const anchoImg = Math.min(ancho, anchoReal);
    doc.addImage(web.vista, 'JPEG', xImg, h.y, anchoImg, alto, 'vista', 'MEDIUM');
    doc.setDrawColor(210, 216, 224).setLineWidth(0.3);
    doc.rect(xImg, h.y, anchoImg, alto);
    h.y += alto + 2;
    h.parrafo(
      'Principio de la página. La página completa está en captura.png, dentro del paquete, junto con su código y sus conexiones.',
      { tamano: 8.5, color: GRIS },
    );
  }

  h.declaracion(d.declaracion);
  h.fecha(new Date(x.fin), sellos, true, 'la huella SHA-256 del paquete .zip', 'Hora del servidor');
  h.bitcoin(d.registro);

  h.seccion('Contenido del paquete', 30);
  h.parrafo(`${nombreZip} · ${tamano(web.bytes)}. Además de estos archivos trae datos.json (todo lo de este informe, en datos) y LEEME.txt.`, {
    tamano: 9,
    color: GRIS,
    despues: 2.5,
  });
  const descripcion: Record<string, string> = {
    'captura.png': 'La página completa, como imagen',
    'vista.jpg': 'El principio de la página',
    'pagina.html': 'El código de la página ya cargada',
    'pagina.mhtml': 'La página con imágenes y estilos (se abre en Chrome o Edge)',
    'red.har': 'Las conexiones que hizo la página',
  };
  x.archivos.forEach((a) => {
    doc.setFont('helvetica', 'normal').setFontSize(8.5);
    const alto = interlinea(8.5) + interlinea(8) + 2.5;
    h.lugar(alto);
    doc.setTextColor(...NAVY).text(latino(`${a.nombre} · ${descripcion[a.nombre] ?? ''}`), MARGEN, h.y + interlinea(8.5) * 0.75);
    doc.setFontSize(8).setTextColor(...GRIS).text(tamano(a.bytes, false), ANCHO - MARGEN, h.y + interlinea(8.5) * 0.75, { align: 'right' });
    doc.setFont('courier', 'normal').setFontSize(8).setTextColor(...NAVY);
    doc.text(a.sha256, MARGEN + 4, h.y + interlinea(8.5) + interlinea(8) * 0.75);
    h.y += alto;
    doc.setDrawColor(228, 232, 238).setLineWidth(0.2).line(MARGEN, h.y - 1, ANCHO - MARGEN, h.y - 1);
  });
  h.y += 2;

  h.seccion('Huellas del paquete .zip', 22);
  h.huellas(web.huellas);

  h.seccion('Cómo verificarlo', 62);
  h.parrafo(
    `Si el paquete ${nombreZip} da la misma huella que este informe, es idéntico bit a bit, con todo lo que contiene. ` +
      'Cada archivo de adentro se puede comparar con las huellas del punto anterior.',
    { despues: 3 },
  );
  h.caja([`certutil -hashfile "${nombreZip}" SHA256`], { etiqueta: 'En Windows (símbolo del sistema)', tamano: 8.5 });
  h.caja([`shasum -a 256 "${nombreZip}"`], { etiqueta: 'En Mac o Linux (terminal)', tamano: 8.5 });
  h.parrafo(`O cargando el paquete en ${SITIO}/verificar, que tampoco lo sube a internet.`, { tamano: 9.5 });
  h.verificarSellos(sellos, sha256, base);
  h.verificarBitcoin(d.registro, nombreZip);

  seccionEscrito(h, textoParaEscritoWeb(d));

  h.seccion('Alcance', 40);
  h.parrafo(
    'Este informe deja constancia de lo que el servidor del estudio recibió al abrir esa dirección, de forma automática ' +
      'y sin iniciar sesión, ' +
      (sellos.length ? 'y de que el paquete existía a la hora de los sellos de tiempo. ' : 'en el momento indicado. ') +
      'El contenido de una página puede variar según quién la mire, desde dónde, con qué dispositivo o si inicia sesión. ' +
      'No acredita quién publicó el contenido ni que sea verdadero. El estudio no guarda una copia de la captura (se ' +
      'borra del servidor a los 30 minutos): la prueba es el paquete .zip. No reemplaza un acta notarial de constatación ni una pericia informática, que son las ' +
      'que dan más fuerza a una prueba digital en un juicio. Fue generado con una herramienta gratuita y no constituye ' +
      'asesoramiento legal.',
    { tamano: 9.5 },
  );

  h.llamado(numero);
  h.anexoSellos(sellos, base);
  h.pies();
  return h.doc;
}

// --- Informe de capturas hechas con la extensión, en el navegador de la persona -------------

const horaCorta = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-AR', { timeZone: ZONA, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });

/** Quién tiene los datos de cada sitio, para el oficio. */
function plataformaDe(hosts: string[]): string {
  const h = hosts.join(' ');
  if (/instagram|facebook|messenger|whatsapp|threads|fb\.com/.test(h)) return 'Meta Platforms, Inc.';
  if (/(^|\s)(x\.com|twitter\.com)/.test(h)) return 'X Corp.';
  if (/tiktok/.test(h)) return 'TikTok Pte. Ltd.';
  if (/google|gmail|youtube/.test(h)) return 'Google LLC';
  if (/linkedin/.test(h)) return 'LinkedIn Corporation';
  if (/mercadolibre|mercadopago/.test(h)) return 'Mercado Libre S.R.L.';
  return hosts.length ? `la empresa titular de ${hosts[0]}` : 'la plataforma';
}

/** Modelo de ofrecimiento de la prueba, con los datos del paquete (el PDF y el botón «Copiar» del panel). */
export function textoParaEscrito(d: DatosInformeNavegador): string {
  const x = d.navegador;
  const sellos = sellosDe(d);
  const numero = d.registro?.registrado ? d.registro.numero : null;
  const videos = x.videos ?? [];
  const copias = x.copias ?? [];
  const urls = [...new Set([...x.capturas.map((c) => c.url), ...videos.map((v) => v.url), ...copias.map((c) => c.url)])];
  const hosts = [
    ...new Set(
      urls.map((u) => {
        try {
          return new URL(u).hostname.replace(/^www\.|^web\.|^m\./, '');
        } catch {
          return u;
        }
      }),
    ),
  ];
  const horas = [...x.capturas.map((c) => c.hora), ...videos.flatMap((v) => [v.inicio, v.fin])].sort();
  const contenido = [
    x.capturas.length ? `${x.capturas.length} ${x.capturas.length === 1 ? 'captura de pantalla' : 'capturas de pantalla'}` : '',
    videos.length ? `${videos.length === 1 ? 'un video' : `${videos.length} videos`} de la navegación` : '',
    x.paginas.length ? 'la copia de las páginas en formato MHTML, con su código e imágenes' : '',
    x.transcripcion?.mensajes.length ? 'la transcripción de los mensajes' : '',
  ].filter(Boolean);
  const lista =
    contenido.length > 1 ? `${contenido.slice(0, -1).join(', ')} y ${contenido[contenido.length - 1]}` : (contenido[0] ?? 'capturas');
  const dia = (iso: string) => new Date(iso).toLocaleDateString('es-AR', { timeZone: ZONA, day: 'numeric', month: 'long', year: 'numeric' });
  const cuando = horas.length
    ? `obtenidas el ${dia(horas[0]!)}, entre las ${horaCorta(horas[0]!)} y las ${horaCorta(horas[horas.length - 1]!)} (hora de Argentina)`
    : `obtenidas el ${dia(d.fecha.toISOString())}`;
  const cuenta = (x.cuentas ?? []).find((c) => c.usuario || c.idDeLaDireccion);
  const deLaCuenta = cuenta
    ? `, correspondientes a la cuenta ${[cuenta.usuario ? `«${cuenta.usuario}»` : '', cuenta.idDeLaDireccion ? `identificador ${cuenta.idDeLaDireccion}` : '']
        .filter(Boolean)
        .join(', ')}`
    : '';
  const partes: string[] = [];
  partes.push(
    `Ofrezco como prueba documental electrónica el paquete digital «${x.base}.zip», que contiene ${lista} de ` +
      `${urls.join(', ')}, ${cuando}${deLaCuenta}.`,
  );
  partes.push(
    `Su integridad se acredita con la huella digital SHA-256 ${x.sha256}` +
      (sellos.length
        ? ` y con sellos de tiempo emitidos por ${sellos.map((s) => s.servicio).join(' y ')} conforme al estándar RFC 3161, ` +
          `a las ${horaCorta(sellos[0]!.hora)} del ${dia(sellos[0]!.hora)} (hora de Argentina)`
        : '') +
      (numero ? `, registrados con el N.º ${numero}, verificable en ${SITIO}/verificar` : '') +
      '.' +
      (x.avance?.sellos.length
        ? ' Además, cada pieza fue sellada a los pocos segundos de obtenerse, lo que acota su hora con independencia del reloj de la computadora.'
        : '') +
      (copias.length
        ? ' También contiene una copia de la página realizada de manera independiente por el servidor del Estudio Marco Rossi, ' +
          `sin la sesión de quien capturó${copias[0]!.numero ? `, registrada con el N.º ${copias[0]!.numero}` : ''}.`
        : '') +
      ' Acompaño el informe de integridad en formato PDF y el paquete en soporte digital.',
  );
  partes.push(
    'Para el caso de desconocimiento, ofrezco prueba pericial informática a fin de que el perito: a) verifique que la ' +
      'huella digital del paquete coincide con la consignada; b) compruebe la validez de los sellos de tiempo; y c) ' +
      'determine si el contenido de las capturas y del video se corresponde con las páginas y la cuenta indicadas. ' +
      `Asimismo, solicito se libre oficio a ${plataformaDe(hosts)} para que informe la titularidad de la cuenta ` +
      'y la existencia y fecha de las publicaciones o mensajes.',
  );
  partes.push('Su valoración corresponde conforme a las reglas de la sana crítica (art. 319 del Código Civil y Comercial de la Nación).');
  return partes.join('\n\n');
}

const hostCorto = (url: string) => {
  try {
    const u = new URL(url);
    return (u.hostname.replace(/^www\./, '') + u.pathname).replace(/\/$/, '').slice(0, 60);
  } catch {
    return url.slice(0, 60);
  }
};

// --- Texto para el escrito en los informes de la web (archivo, foto, video, texto, chat, página) ---
// Mismo criterio que el de la extensión (textoParaEscrito): qué se ofrece, cómo se acredita la integridad,
// la pericial para el caso de desconocimiento y el art. 319 CCyC. El colega lo revisa y lo adapta.

const diaLargo = (iso: string) =>
  new Date(iso).toLocaleDateString('es-AR', { timeZone: ZONA, day: 'numeric', month: 'long', year: 'numeric' });

const SANA_CRITICA =
  'Su valoración corresponde conforme a las reglas de la sana crítica (art. 319 del Código Civil y Comercial de la Nación).';

/** «Su integridad se acredita con…»: la huella, los sellos de tiempo y el número de registro. */
function fraseIntegridad(d: Comunes, sha256: string, de: string): string {
  const sellos = sellosDe(d);
  const numero = d.registro?.registrado ? d.registro.numero : null;
  return (
    `Su integridad se acredita con la huella digital SHA-256 ${de} ${sha256}` +
    (sellos.length
      ? ` y con sellos de tiempo emitidos por ${enumerar(sellos.map((s) => s.servicio))} conforme al estándar RFC 3161, ` +
        `a las ${horaCorta(sellos[0]!.hora)} del ${diaLargo(sellos[0]!.hora)} (hora de Argentina)`
      : '') +
    (numero ? `, registrados con el N.º ${numero}, verificable en ${SITIO}/verificar` : '') +
    '.'
  );
}

/** «Para el caso de desconocimiento, ofrezco prueba pericial…» con los puntos que correspondan. */
function frasePericial(d: Comunes, de: string, extra: string[]): string {
  const tareas = [
    `verifique que la huella digital ${de} coincide con la consignada`,
    ...(sellosDe(d).length ? ['compruebe la validez de los sellos de tiempo'] : []),
    ...extra,
  ];
  const inicio = 'Para el caso de desconocimiento, ofrezco prueba pericial informática a fin de que el perito';
  if (tareas.length === 1) return `${inicio} ${tareas[0]}.`;
  const puntos = tareas.map((t, i) => `${String.fromCharCode(97 + i)}) ${t}`);
  return `${inicio}: ${puntos.slice(0, -1).join('; ')}; y ${puntos[puntos.length - 1]}.`;
}

/** Modelo de ofrecimiento para el informe de un archivo, una foto, un video o un texto. */
export function textoParaEscritoArchivo(d: DatosInforme): string {
  const sha256 = d.huellas['SHA-256'];
  const nombre = d.nombre ? ` «${d.nombre}»` : '';
  const esTexto = d.tipo === 'texto';
  const objeto = esTexto
    ? 'el texto transcripto en el informe de integridad que acompaño'
    : d.foto
      ? `la fotografía digital${nombre}, de ${tamano(d.bytes)}`
      : d.video
        ? `el video digital${nombre}, de ${tamano(d.bytes)}`
        : `el archivo digital${nombre}, de ${tamano(d.bytes)}`;
  const de = esTexto ? 'del texto' : d.foto ? 'de la fotografía' : d.video ? 'del video' : 'del archivo';
  const soporte = esTexto ? '' : ` y ${d.foto ? 'la fotografía' : d.video ? 'el video' : 'el archivo'} en soporte digital`;
  const extra = esTexto
    ? []
    : d.foto || d.video
      ? ['analice sus metadatos y determine si presenta signos de edición o manipulación']
      : ['determine si presenta signos de alteración'];
  return [
    `Ofrezco como prueba documental electrónica ${objeto}.`,
    `${fraseIntegridad(d, sha256, de)} Acompaño el informe de integridad en formato PDF${soporte}.`,
    frasePericial(d, de, extra),
    SANA_CRITICA,
  ].join('\n\n');
}

/** Modelo de ofrecimiento para el informe de un chat de WhatsApp exportado. */
export function textoParaEscritoChat(d: DatosInformeChat): string {
  const { chat } = d;
  const r = chat.resumen;
  const sha256 = huellaPrincipal(d);
  const adjuntos = chat.archivos.length - (r ? 1 : 0);
  const participantes = r?.participantes ?? [];
  const entre = participantes.length
    ? `, entre ${enumerar(participantes.slice(0, 8))}${participantes.length > 8 ? ' y otros participantes' : ''}`
    : '';
  const periodo = r?.primero && r?.ultimo ? `, con mensajes desde el ${r.primero} hasta el ${r.ultimo}` : '';
  const contenido = enumerar([
    ...(r ? [`${miles(r.mensajes)} ${r.mensajes === 1 ? 'mensaje' : 'mensajes'}`] : []),
    ...(adjuntos > 0 ? [`${miles(adjuntos)} ${adjuntos === 1 ? 'archivo adjunto' : 'archivos adjuntos'}`] : []),
  ]);
  const objeto =
    chat.tipo === 'zip' ? `la exportación del chat de WhatsApp «${chat.contenedor.nombre}»` : 'la exportación de un chat de WhatsApp';
  const de = chat.tipo === 'zip' ? 'de la exportación' : 'del conjunto de archivos';
  return [
    `Ofrezco como prueba documental electrónica ${objeto}${entre}${periodo}${contenido ? `, que contiene ${contenido}` : ''}.`,
    `${fraseIntegridad(d, sha256, de)} Acompaño el informe de integridad en formato PDF y la exportación en soporte digital.`,
    frasePericial(d, de, [
      'constate en el dispositivo de origen la existencia de la conversación y su correspondencia con la exportación',
    ]) +
      ' Asimismo, solicito se libre oficio a las empresas de telefonía que correspondan para que informen la ' +
      'titularidad de las líneas de los participantes.',
    SANA_CRITICA,
  ].join('\n\n');
}

/** Modelo de ofrecimiento para el informe de la captura de una página hecha por el servidor del estudio. */
export function textoParaEscritoWeb(d: DatosInformeWeb): string {
  const { web } = d;
  const x = web.datos;
  const url = x.final || x.pedido;
  let host = '';
  try {
    host = new URL(url).hostname.replace(/^www\.|^web\.|^m\./, '');
  } catch {
    /* dirección rara: el oficio va genérico */
  }
  const de = 'del paquete';
  return [
    `Ofrezco como prueba documental electrónica el paquete digital «${web.base}.zip», con la copia de la página ${url}` +
      (x.titulo ? ` («${x.titulo}»)` : '') +
      `, obtenida el ${diaLargo(x.inicio)} a las ${horaCorta(x.inicio)} (hora de Argentina) por el servidor del Estudio ` +
      'Marco Rossi, sin iniciar sesión.',
    `${fraseIntegridad(d, web.sha256, de)} Acompaño el informe de integridad en formato PDF y el paquete en soporte digital.`,
    frasePericial(d, de, ['determine si el contenido del paquete se corresponde con lo publicado en esa dirección']) +
      ` Asimismo, solicito se libre oficio a ${plataformaDe(host ? [host] : [])} para que informe la existencia y ` +
      'la fecha de la publicación y, en su caso, la titularidad de la cuenta que la realizó.',
    SANA_CRITICA,
  ].join('\n\n');
}

/** La sección «Texto para el escrito» del PDF. */
function seccionEscrito(h: Hoja, texto: string) {
  h.seccion('Texto para el escrito', 40);
  h.parrafo('Modelo para ofrecer esta prueba. Revisalo y adaptalo a tu caso antes de presentarlo.', {
    tamano: 8.5,
    color: GRIS,
    despues: 2,
  });
  for (const p of texto.split('\n\n')) h.parrafo(p, { tamano: 9, despues: 2 });
}

export async function generarInformeNavegador(d: DatosInformeNavegador): Promise<jsPDF> {
  const x = d.navegador;
  const sha256 = x.sha256;
  const numero = numeroDe(d, sha256);
  const base = nombreBase(d);
  const sellos = sellosDe(d);
  const nombreZip = `${base}.zip`;
  const primera = x.capturas[0];
  const ultima = x.capturas[x.capturas.length - 1];
  const videos = x.videos ?? [];
  const copias = x.copias ?? [];
  const avance = x.avance;
  const h = await nuevaHoja(numero, {
    titulo: 'Informe de captura desde el navegador',
    asunto: primera?.url ?? videos[0]?.url ?? copias[0]?.url ?? '',
  });
  const doc = h.doc;

  h.titulo(
    'Informe de captura desde el navegador',
    'Capturas hechas con la extensión «Sellá tu prueba» en el navegador de quien genera el informe, con su sesión ' +
      'iniciada. Las capturas no salieron de su computadora: al estudio solo llegó la huella del paquete .zip, que es la ' +
      'que se selló y registró.',
  );
  h.verificacionOnline(d.registro, true);

  h.seccion('Qué se capturó', 30);
  const urls = [...new Set([...x.capturas.map((c) => c.url), ...videos.map((v) => v.url), ...copias.map((c) => c.url)])];
  h.fila(urls.length > 1 ? 'Páginas' : 'Página', urls.join('\n'));
  if (primera?.titulo) h.fila('Título', primera.titulo);
  if (primera && ultima) {
    h.fila(
      'Capturas',
      `${x.capturas.length} ${x.capturas.length === 1 ? 'captura' : 'capturas'}, ` +
        (x.capturas.length > 1
          ? `del ${fechaLarga(new Date(primera.hora))} al ${horaCorta(ultima.hora)}`
          : `el ${fechaLarga(new Date(primera.hora))}`) +
        ' (hora de Argentina, reloj de la computadora)',
    );
  }
  if (videos.length) {
    h.fila(
      videos.length > 1 ? 'Videos' : 'Video',
      videos
        .map((v) => `${duracion(v.duracionMs)} de ${horaCorta(v.inicio)} a ${horaCorta(v.fin)}${v.audio ? ', con sonido' : ''}`)
        .join('\n'),
    );
  }
  if (copias.length) {
    h.fila(
      'Copia independiente',
      `${copias.length === 1 ? 'Una copia' : `${copias.length} copias`} hecha${copias.length === 1 ? '' : 's'} por el servidor del estudio, sin la sesión de quien captura`,
    );
  }
  if (x.paginas.length) h.fila('Páginas guardadas', `${x.paginas.length} en formato MHTML, con su código e imágenes`);
  const sentidos = new Set(x.capturas.map((c) => c.automatica).filter(Boolean));
  if (sentidos.size) {
    const verbo = sentidos.size > 1 ? 'fue recorriendo' : sentidos.has('arriba') ? 'fue subiendo por' : 'fue bajando por';
    h.fila(
      'Modo',
      `Automático: la extensión ${verbo} la conversación o la página y capturó cada pantalla, con una parte ` +
        'superpuesta entre una y la siguiente para no perder nada.' +
        (sentidos.has('arriba') ? ' Al subir, cada captura muestra lo anterior a la previa: la primera es la más reciente.' : ''),
    );
  }

  h.seccion('Cómo se hizo', 36);
  h.fila('Herramienta', `Extensión «Sellá tu prueba» ${x.entorno.extension}, del Estudio Marco Rossi`);
  h.fila('Navegador', x.entorno.userAgent);
  h.fila('Zona e idioma', `${x.entorno.zonaHoraria} · ${x.entorno.idioma}`);
  h.fila('Sesión', 'La de quien genera el informe: su cuenta, en su navegador.');

  h.declaracion(d.declaracion);
  h.fecha(d.fecha, sellos, true, 'la huella SHA-256 del paquete .zip', 'Hora de la computadora');
  h.bitcoin(d.registro);

  if (avance?.sellos.length) {
    const ultimoAvance = avance.sellos[avance.sellos.length - 1]!;
    h.seccion('Sellado mientras se capturaba', 30);
    h.parrafo(
      'Además del sello del paquete final, cada captura y cada tramo de 10 segundos de video se sumó, apenas hecho, a ' +
        'una cadena con su huella SHA-256, y cada pocos segundos se selló la huella de la cadena hasta ese momento ' +
        '(sellos de tiempo RFC 3161 de terceros). Así la hora de cada pieza no depende del reloj de la computadora: ' +
        'quedó sellada a los pocos segundos de hacerse. Si alguien la hubiera cambiado después, la cadena no coincidiría.',
      { tamano: 9.5, despues: 2 },
    );
    h.fila('Sellos de avance', `${avance.sellos.length}, de ${avance.sellos[0]!.servicio === ultimoAvance.servicio ? ultimoAvance.servicio : 'DigiCert y Sectigo'}`);
    h.fila('Primero y último', `${horaCorta(avance.sellos[0]!.hora)} y ${horaCorta(ultimoAvance.hora)} (hora de Argentina, del sellador)`);
    h.fila('Piezas cubiertas', `${ultimoAvance.cubre} de ${avance.piezas}; el resto quedó cubierto por el sello del paquete`);
    h.parrafo(
      'La lista ordenada de huellas está en datos.json («cadena») y cada sello, en sellos-avance/ dentro del paquete. ' +
        'La huella de la cadena hasta la pieza N es la SHA-256 del texto con las huellas de las piezas 1 a N, una por ' +
        'línea: printf \'%s\\n\' <huella 1> … <huella N> | shasum -a 256.',
      { tamano: 8.5, color: GRIS },
    );
  }

  if (x.capturas.length) h.seccion('Capturas', 30);
  x.capturas.forEach((c, i) => {
    const v = c.vista;
    const natural = v ? (v.alto * UTIL) / v.ancho : 0;
    // Las apaisadas (lo normal en una computadora) van de a dos por hoja; las verticales, una.
    const alto = v ? Math.min(natural, v.ancho > v.alto ? 92 : ABAJO - ARRIBA - 34) : 0;
    const ancho = v ? (v.ancho * alto) / v.alto : 0;
    h.lugar(alto + 23);
    doc.setFont('helvetica', 'bold').setFontSize(9.5).setTextColor(...NAVY);
    doc.text(
      latino(
        `Captura ${i + 1} · ${horaCorta(c.hora)} · ${c.archivo}${c.automatica ? ' · automática' : ''}` +
          (c.recienCargada ? ' · recién recargada' : '') +
          (c.sellada ? ` · sellada ${horaCorta(c.sellada.hora)} (${c.sellada.servicio})` : ''),
      ),
      MARGEN,
      h.y + 3.5,
    );
    h.y += 6;
    if (v) {
      const xImg = MARGEN + (UTIL - ancho) / 2;
      doc.addImage(v.jpeg, 'JPEG', xImg, h.y, ancho, alto, `captura-${i}`, 'MEDIUM');
      doc.setDrawColor(210, 216, 224).setLineWidth(0.3).rect(xImg, h.y, ancho, alto);
      // Pie pegado a la imagen: si la captura se imprime o se recorta sola, sigue diciendo qué es y de dónde salió.
      h.y += alto;
      doc.setFillColor(...NAVY).rect(xImg, h.y, ancho, 4.6, 'F');
      doc.setFont('helvetica', 'normal').setFontSize(6.5).setTextColor(255, 255, 255);
      const pie = latino(
        `Informe N.º ${numero} · captura ${i + 1} de ${x.capturas.length} · ${horaCorta(c.hora)} · ${hostCorto(c.url)} · SHA-256 ${c.sha256.slice(0, 16)}…`,
      );
      doc.text(doc.splitTextToSize(pie, ancho - 3)[0] as string, xImg + 1.5, h.y + 3.1);
      h.y += 4.6 + 1.5;
    }
    h.parrafo(
      `${c.url} · ventana de ${c.ventana} píxeles · desplazada ${miles(c.desplazamiento)} de ${miles(c.altoPagina)} px` +
        (c.contenedor ? ' dentro del panel desplazable (la conversación)' : '') +
        (c.recienCargada
          ? ` · la página se volvió a cargar desde el sitio y se capturó ${String(c.recienCargada.segundos).replace('.', ',')} s después`
          : '') +
        (c.horaSitio ? ` · hora del servidor del sitio: ${horaCorta(c.horaSitio)}` : ''),
      { tamano: 8, color: GRIS, despues: 0.5 },
    );
    doc.setFont('courier', 'normal').setFontSize(7.5).setTextColor(...GRIS);
    h.lugar(4);
    doc.text(`SHA-256 ${c.sha256}`, MARGEN, h.y + 2.5);
    h.y += 7;
  });
  if (x.capturas.length) {
    h.parrafo(
      'Las imágenes del informe son copias reducidas, de referencia. Las originales, en tamaño completo, están en el paquete.',
      { tamano: 8.5, color: GRIS },
    );
  }

  // Las capturas automáticas unidas de corrido, para leer la conversación o la página sin saltos.
  const tiras = x.tiras ?? [];
  if (tiras.length) {
    h.seccion(tiras.length > 1 ? 'Páginas unidas' : 'Página unida', 40);
    h.parrafo(
      'La extensión unió las capturas automáticas donde se superponen, para leer la conversación o la página de ' +
        'corrido. Es una ayuda de lectura armada a partir de las capturas: la prueba son las capturas originales, ' +
        'cada una con su huella y su sello. Si dos capturas no coincidían con claridad, la unión se cortó ahí.',
      { tamano: 8.5, color: GRIS },
    );
    tiras.forEach((t, k) => {
      const rango = t.capturas.length > 1 ? `capturas ${Math.min(...t.capturas)} a ${Math.max(...t.capturas)}` : `captura ${t.capturas[0]}`;
      t.piezas.forEach((p, j) => {
        const maxAlto = ABAJO - ARRIBA - 16;
        let ancho = UTIL * 0.82;
        let alto = (p.alto * ancho) / p.ancho;
        if (alto > maxAlto) {
          alto = maxAlto;
          ancho = (p.ancho * alto) / p.alto;
        }
        h.lugar(alto + 9);
        doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(...NAVY);
        doc.text(
          latino(`${tiras.length > 1 ? `Tira ${k + 1} · ` : ''}${rango} · ${hostCorto(t.url)} · parte ${j + 1} de ${t.piezas.length}`),
          MARGEN,
          h.y + 3.5,
        );
        h.y += 5.5;
        const xImg = MARGEN + (UTIL - ancho) / 2;
        doc.addImage(p.jpeg, 'JPEG', xImg, h.y, ancho, alto, `tira-${k}-${j}`, 'MEDIUM');
        doc.setDrawColor(210, 216, 224).setLineWidth(0.3).rect(xImg, h.y, ancho, alto);
        h.y += alto + 3;
      });
    });
  }

  if (videos.length) {
    h.seccion(videos.length > 1 ? 'Videos' : 'Video', 30);
    videos.forEach((v, i) => {
      h.fila(`Video ${i + 1}`, `${v.archivo} · ${duracion(v.duracionMs)} · ${tamano(v.bytes, false)}${v.audio ? ' · con sonido' : ''}`);
      h.fila('Página', v.titulo ? `${v.titulo}\n${v.url}` : v.url);
      h.fila('Grabado', `De ${horaCorta(v.inicio)} a ${horaCorta(v.fin)} (reloj de la computadora)`);
      if (v.interrumpido) {
        h.fila('Corte', 'La grabación se cortó (se cerró el panel o el navegador) y se recuperó hasta el último tramo guardado.');
      }
      const pasos = (v.navegacion ?? []).slice(1);
      if (pasos.length) {
        h.fila(
          'Navegación',
          pasos
            .slice(0, 30)
            .map((n) => `${horaCorta(n.hora)} · ${n.titulo ? `${n.titulo.slice(0, 60)} · ` : ''}${n.url.slice(0, 90)}`)
            .join('\n') + (pasos.length > 30 ? `\n… y ${pasos.length - 30} cambios más (en datos.json)` : ''),
        );
      }
      h.fila(
        'Sellado',
        v.tramosSellados
          ? `${v.tramosSellados} de ${v.tramos} tramos de 10 s sellados mientras se grababa` +
              (v.selladoFin ? `; el último, a las ${horaCorta(v.selladoFin.hora)} (${v.selladoFin.servicio})` : '') +
              '. Los demás, con el sello del paquete.'
          : `${v.tramos} tramos de 10 s, cubiertos por el sello del paquete`,
      );
      doc.setFont('courier', 'normal').setFontSize(7.5).setTextColor(...GRIS);
      h.lugar(6);
      doc.text(`SHA-256 ${v.sha256}`, MARGEN, h.y + 2.5);
      h.y += 7;
    });
    h.parrafo(
      'El video muestra la pestaña tal como se veía mientras se navegaba, con su sonido. Está grabado por tramos de 10 ' +
        'segundos: datos.json dice en qué byte empieza cada tramo y su huella, para comprobarlos por separado.',
      { tamano: 8.5, color: GRIS },
    );
  }

  if (copias.length) {
    h.seccion('Copia independiente del servidor', 30);
    h.parrafo(
      'Para lo que se ve sin iniciar sesión, el servidor del Estudio Marco Rossi abrió la misma dirección por su cuenta, ' +
        'con un navegador automático y sin la sesión de quien captura, armó su propio paquete y lo selló y registró con ' +
        'su propio número de informe. Lo que muestra esa copia no pasó por la computadora de quien captura.',
      { tamano: 9.5, despues: 2 },
    );
    copias.forEach((c) => {
      h.fila('Copia', `${c.archivo} · ${tamano(c.bytes, false)}`);
      h.fila('Página', c.url);
      if (c.numero) h.fila('Informe propio', `N.º ${c.numero} · verificable en ${SITIO}/verificar`);
      if (c.sellos.length) h.fila('Sellada', c.sellos.map((s) => `${s.servicio}, ${horaCorta(s.hora)}`).join(' · '));
      doc.setFont('courier', 'normal').setFontSize(7.5).setTextColor(...GRIS);
      h.lugar(6);
      doc.text(`SHA-256 ${c.sha256}`, MARGEN, h.y + 2.5);
      h.y += 7;
    });
  }

  const cuentas = (x.cuentas ?? []).filter((c) => c.usuario || c.idDeLaDireccion || c.identificadores.length || c.etiquetas['og:title']);
  if (cuentas.length) {
    h.seccion('Datos de la cuenta que mostraba la página', 30);
    h.parrafo(
      'Lo que la página traía escrito por dentro sobre la cuenta o la publicación que mostraba. El identificador numérico ' +
        'no cambia aunque la cuenta cambie de nombre: es el dato que se usa para pedirle información a la plataforma. ' +
        'Se excluyen los datos de la sesión de quien captura. Los confirma un perito.',
      { tamano: 9, color: GRIS, despues: 2 },
    );
    cuentas.forEach((c) => {
      h.fila('Página', c.url);
      if (c.usuario) h.fila('Usuario', c.usuario);
      if (c.idDeLaDireccion) h.fila('Identificador', `${c.idDeLaDireccion} (de la dirección o de los enlaces de la página)`);
      if (c.etiquetas['og:title']) h.fila('Título público', c.etiquetas['og:title']);
      if (c.etiquetas['og:url'] && c.etiquetas['og:url'] !== c.url) h.fila('Dirección pública', c.etiquetas['og:url']);
      if (c.identificadores.length) {
        h.fila('Otros números', c.identificadores.map((i) => `${i.clave}: ${i.valor}`).join(' · '));
      }
    });
  }

  const mensajes = x.transcripcion?.mensajes ?? [];
  if (mensajes.length) {
    h.seccion('Transcripción', 30);
    h.parrafo(
      `${mensajes.length} ${mensajes.length === 1 ? 'mensaje' : 'mensajes'} que la página tenía en las pantallas capturadas, en orden` +
        (x.transcripcion?.fuente === 'whatsapp' ? ', con el remitente y la hora que mostraba WhatsApp Web' : '') +
        '. Puede omitir imágenes, audios o mensajes que no llegaron a mostrarse: la prueba son las capturas. ' +
        'Completa en transcripcion.txt, dentro del paquete.',
      { tamano: 9, color: GRIS, despues: 2 },
    );
    const TOPE = 400;
    mensajes.slice(0, TOPE).forEach((m) => {
      h.parrafo(m.encabezado ? `${m.encabezado}: ${m.texto}` : m.texto, { tamano: 8.5, despues: 1 });
    });
    if (mensajes.length > TOPE) h.parrafo(`… y ${mensajes.length - TOPE} mensajes más en transcripcion.txt.`, { tamano: 8.5, color: GRIS });
  }

  h.seccion('Contenido del paquete', 30);
  h.parrafo(`${nombreZip} · ${tamano(x.bytes)}. Además trae datos.json (todo lo de este informe, en datos) y LEEME.txt.`, {
    tamano: 9,
    color: GRIS,
    despues: 2.5,
  });
  const archivos = [
    ...x.capturas.map((c) => ({ nombre: c.archivo, detalle: `Captura, ${horaCorta(c.hora)}`, bytes: c.bytes, sha256: c.sha256 })),
    ...x.paginas.map((p) => ({ nombre: p.archivo, detalle: `Página guardada (${p.url.slice(0, 60)})`, bytes: p.bytes, sha256: p.sha256 })),
    ...videos.map((v) => ({ nombre: v.archivo, detalle: `Video, ${duracion(v.duracionMs)}`, bytes: v.bytes, sha256: v.sha256 })),
    ...copias.map((c) => ({ nombre: c.archivo, detalle: `Copia del servidor${c.numero ? `, informe ${c.numero}` : ''}`, bytes: c.bytes, sha256: c.sha256 })),
  ];
  archivos.forEach((a) => {
    doc.setFont('helvetica', 'normal').setFontSize(8.5);
    const alto = interlinea(8.5) + interlinea(8) + 2.5;
    h.lugar(alto);
    doc.setTextColor(...NAVY).text(latino(`${a.nombre} · ${a.detalle}`), MARGEN, h.y + interlinea(8.5) * 0.75);
    doc.setFontSize(8).setTextColor(...GRIS).text(tamano(a.bytes, false), ANCHO - MARGEN, h.y + interlinea(8.5) * 0.75, { align: 'right' });
    doc.setFont('courier', 'normal').setFontSize(8).setTextColor(...NAVY);
    doc.text(a.sha256, MARGEN + 4, h.y + interlinea(8.5) + interlinea(8) * 0.75);
    h.y += alto;
    doc.setDrawColor(228, 232, 238).setLineWidth(0.2).line(MARGEN, h.y - 1, ANCHO - MARGEN, h.y - 1);
  });
  h.y += 2;

  h.seccion('Huellas del paquete .zip', 22);
  h.huellas(x.huellas);

  h.seccion('Cómo verificarlo', 62);
  h.parrafo(
    `Si el paquete ${nombreZip} da la misma huella que este informe, es idéntico bit a bit, con todo lo que contiene. ` +
      'Cada archivo de adentro se puede comparar con las huellas del punto anterior.',
    { despues: 3 },
  );
  h.caja([`certutil -hashfile "${nombreZip}" SHA256`], { etiqueta: 'En Windows (símbolo del sistema)', tamano: 8.5 });
  h.caja([`shasum -a 256 "${nombreZip}"`], { etiqueta: 'En Mac o Linux (terminal)', tamano: 8.5 });
  h.parrafo(`O cargando el paquete en ${SITIO}/verificar, que tampoco lo sube a internet.`, { tamano: 9.5 });
  h.verificarSellos(sellos, sha256, base);
  h.verificarBitcoin(d.registro, nombreZip);

  seccionEscrito(h, textoParaEscrito(d));

  h.seccion('Alcance', 40);
  h.parrafo(
    'Este informe deja constancia de que el paquete existía ' +
      (sellos.length ? 'a la hora de los sellos de tiempo ' : 'en el momento indicado ') +
      'y de que no cambió desde entonces. Las capturas y los videos los hizo quien genera el informe, en su navegador y ' +
      'con su sesión: el estudio no los vio ni los verificó (salvo la copia independiente del servidor, si la hay). No acredita quién publicó el contenido, ni que sea verdadero, ni que no se ' +
      'haya modificado lo que se veía en la pantalla antes de capturarlo. Para que tenga más fuerza en un juicio, lo ' +
      'recomendable es un acta notarial de constatación o una pericia informática. Fue generado con una herramienta ' +
      'gratuita y no constituye asesoramiento legal.',
    { tamano: 9.5 },
  );

  h.llamado(numero);
  h.anexoSellos(sellos, base);
  h.pies();
  return h.doc;
}

/**
 * Arma el PDF y lo descarga. Devuelve el nombre base (sin extensión), para los
 * .tsr, y el PDF como archivo, para compartirlo desde el celular.
 */
export async function descargarInforme(d: Datos): Promise<{ base: string; archivo: File; escrito: string }> {
  const doc =
    'web' in d
      ? await generarInformeWeb(d)
      : 'navegador' in d
        ? await generarInformeNavegador(d)
        : 'chat' in d
          ? await generarInformeChat(d)
          : await generarInforme(d);
  const base = nombreBase(d);
  const archivo = new File([doc.output('blob')], `${base}.pdf`, { type: 'application/pdf' });
  doc.save(`${base}.pdf`);
  const escrito =
    'web' in d
      ? textoParaEscritoWeb(d)
      : 'navegador' in d
        ? textoParaEscrito(d)
        : 'chat' in d
          ? textoParaEscritoChat(d)
          : textoParaEscritoArchivo(d);
  return { base, archivo, escrito };
}
