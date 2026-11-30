// Informes de integridad en PDF, con la marca del estudio, para el hasheador de
// /herramientas: de un archivo, de un texto o de un chat de WhatsApp exportado.
// Se arman enteros en el navegador (jsPDF): ni los archivos ni el texto salen
// del dispositivo. Si la persona pidió sello de tiempo, solo la huella SHA-256
// fue a /api/sello-tiempo. Este módulo se carga recién al pedir el informe, así
// jsPDF no pesa en la carga de la página.

import { jsPDF } from 'jspdf';
import { OFICINA, WHATSAPP_NUMBER } from '@/data/estudio';
import { ALGORITMOS, type Algoritmo } from '@/lib/huellas';
import type { Sello } from '@/lib/sello';
import type { ChatLeido } from '@/lib/chatWhatsapp';

export interface DatosInforme {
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
  fecha: Date;
  /** Sello de tiempo de un tercero, si se pidió y llegó. */
  sello?: Sello | null;
  /** true si se pidió sello (aunque no haya llegado). */
  selloPedido?: boolean;
}

export interface DatosInformeChat {
  chat: ChatLeido;
  fecha: Date;
  sello?: Sello | null;
  selloPedido?: boolean;
}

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

export function numeroDeInforme(fecha: Date, sha256: string): string {
  return `MR-${fechaClave(fecha)}-${sha256.slice(0, 8).toUpperCase()}`;
}

/** Nombre base de los archivos que se descargan (sin extensión). */
export function nombreBase(d: DatosInforme | DatosInformeChat): string {
  if ('chat' in d) {
    const base = d.chat.tipo === 'zip' ? limpiarNombre(d.chat.contenedor.nombre) : 'chat-whatsapp';
    return `Informe-integridad-${base}-${fechaClave(d.fecha)}`;
  }
  const base = d.tipo === 'archivo' ? limpiarNombre(d.nombre ?? 'archivo') : 'texto';
  return `Informe-integridad-${base}-${fechaClave(d.fecha)}`;
}

/** La huella que se sella y que identifica al informe. */
export function huellaPrincipal(d: DatosInforme | DatosInformeChat): string {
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
    doc.text(etiqueta, MARGEN, this.y + interlinea(10) * 0.75);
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

  huellas(valores: Record<Algoritmo, string>) {
    for (const algoritmo of ALGORITMOS) {
      const valor = valores[algoritmo];
      const principal = algoritmo === 'SHA-256';
      this.caja(valor.match(/.{1,64}/g) ?? [valor], {
        etiqueta: principal ? 'SHA-256 (principal, recomendado)' : algoritmo,
        destacada: principal,
      });
    }
  }

  /** Fecha del cálculo y, si hay, el sello de tiempo de un tercero. */
  fecha(fecha: Date, sello: Sello | null | undefined, selloPedido: boolean | undefined, queSella: string) {
    this.seccion('Fecha y hora', sello ? 52 : 24);
    if (sello) {
      const hora = new Date(sello.hora);
      this.fila('Sello de tiempo', `${fechaLarga(hora)} (hora de Argentina, UTC-3)`);
      this.fila('Hora del sello (UTC)', sello.hora);
      this.fila('Emitido por', sello.firmante);
      this.fila('N.º de serie del sello', sello.serie);
      this.fila('Hora del dispositivo', fechaLarga(fecha));
      this.parrafo(
        `El sello de tiempo lo emitió ${sello.servicio}, un servicio independiente del estudio, con el estándar ` +
          `internacional RFC 3161: firmó ${queSella} junto con la hora. Solo se le envió la huella, nunca el contenido. ` +
          'Se puede verificar sin intervención del estudio (punto «Cómo verificarlo» y anexo).',
        { tamano: 8.5, color: GRIS },
      );
    } else {
      this.fila('Hora de Argentina', `${fechaLarga(fecha)} (UTC-3)`);
      this.fila('Hora universal (UTC)', fecha.toISOString().replace(/\.\d{3}Z$/, 'Z'));
      this.parrafo(
        (selloPedido ? 'No se pudo obtener el sello de tiempo de un tercero. ' : '') +
          'La fecha surge del reloj del dispositivo. No es un sello de tiempo emitido por un tercero.',
        { tamano: 8.5, color: GRIS },
      );
    }
  }

  verificarSello(sello: Sello, sha256: string, nombreTsr: string) {
    this.lugar(60);
    this.parrafo(
      `Sello de tiempo: con el archivo «${nombreTsr}» (lo da la herramienta junto con este informe y también está en el anexo) ` +
        'y OpenSSL 3, comprobando que el sello corresponde a la huella SHA-256:',
      { tamano: 9.5, despues: 2.5 },
    );
    const comando = (ca: string) => [`openssl ts -verify -in "${nombreTsr}" \\`, `  -digest ${sha256} \\`, `  -CAfile ${ca}`];
    this.caja(comando('/etc/ssl/certs/ca-certificates.crt'), { etiqueta: 'En Linux', tamano: 8 });
    this.caja(comando('/etc/ssl/cert.pem'), { etiqueta: 'En Mac (OpenSSL 3, por ejemplo instalado con Homebrew)', tamano: 8 });
    this.parrafo(`Tiene que responder «Verification: OK». Lo firmó: ${sello.firmante}.`, { tamano: 9.5 });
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
      'Te ayudamos a preservarla con acta notarial o pericia informática. La primera consulta es gratis y dura 20 minutos.',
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

  /** Anexo con el .tsr en base64, para que el PDF solo alcance para verificar. */
  anexoSello(sello: Sello, nombreTsr: string) {
    this.nuevaPagina();
    this.doc.setFont('helvetica', 'bold').setFontSize(13).setTextColor(...NAVY);
    this.doc.text('Anexo: comprobante del sello de tiempo', MARGEN, this.y + 5);
    this.y += 10;
    this.parrafo(
      `Es el mismo contenido que el archivo «${nombreTsr}», en base64. Para rearmarlo, copiá el bloque en un archivo ` +
        'de texto (por ejemplo sello.b64) y convertilo: en Linux o Mac con «base64 -d sello.b64 > sello.tsr»; en ' +
        'Windows con «certutil -decode sello.b64 sello.tsr».',
      { tamano: 8.5, color: GRIS, despues: 3 },
    );
    // En tramos que llenen lo que queda de cada hoja.
    const lineas = sello.tsr.match(/.{1,76}/g) ?? [];
    const t = 7;
    for (let i = 0; i < lineas.length; ) {
      if (ABAJO - this.y < 30) this.nuevaPagina();
      const entran = Math.max(5, Math.floor((ABAJO - this.y - 10) / interlinea(t)));
      this.caja(lineas.slice(i, i + entran), { tamano: t });
      i += entran;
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

// --- Informe de un archivo o un texto ------------------------------------------------------

export async function generarInforme(d: DatosInforme): Promise<jsPDF> {
  const esArchivo = d.tipo === 'archivo';
  const sha256 = d.huellas['SHA-256'];
  const numero = numeroDeInforme(d.fecha, sha256);
  const nombreTsr = `${nombreBase(d)}.tsr`;
  const h = await nuevaHoja(numero, {
    titulo: 'Informe de integridad digital',
    asunto: esArchivo ? d.nombre ?? '' : 'Texto',
  });

  h.titulo(
    esArchivo ? 'Informe de integridad de archivo' : 'Informe de integridad de texto',
    'Huella digital (hash) calculada en el dispositivo de quien generó este informe. ' +
      (esArchivo ? 'El archivo no se subió a internet.' : 'El texto no se envió a internet.'),
  );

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

  h.fecha(d.fecha, d.sello, d.selloPedido, `la huella SHA-256 ${esArchivo ? 'del archivo' : 'del texto'}`);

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
    h.parrafo(`O cargando el mismo archivo en ${SITIO}/herramientas, que tampoco lo sube a internet.`, { tamano: 9.5 });
  } else {
    h.parrafo(
      `Pegando exactamente el mismo texto, con los mismos espacios y saltos de línea, en ${SITIO}/herramientas.`,
      { tamano: 9.5 },
    );
  }
  if (d.sello) h.verificarSello(d.sello, sha256, nombreTsr);

  h.seccion('Alcance', 28);
  h.parrafo(
    `Este informe deja constancia de la huella digital del ${esArchivo ? 'archivo' : 'texto'} ` +
      (d.sello ? 'y de que esa huella existía a la hora del sello de tiempo. ' : 'en el momento indicado. ') +
      'No acredita quién lo creó, cuándo se creó ni que su contenido sea verdadero. ' +
      'No reemplaza un acta notarial ni una pericia informática, que son las que dan más fuerza a una prueba digital ' +
      'en un juicio. Fue generado con una herramienta gratuita y no constituye asesoramiento legal.',
    { tamano: 9.5 },
  );

  h.llamado(numero);
  if (d.sello) h.anexoSello(d.sello, nombreTsr);
  h.pies();
  return h.doc;
}

// --- Informe de un chat de WhatsApp exportado ----------------------------------------------

export async function generarInformeChat(d: DatosInformeChat): Promise<jsPDF> {
  const { chat } = d;
  const sha256 = huellaPrincipal(d);
  const numero = numeroDeInforme(d.fecha, sha256);
  const nombreTsr = `${nombreBase(d)}.tsr`;
  const h = await nuevaHoja(numero, {
    titulo: 'Informe de integridad de chat de WhatsApp',
    asunto: chat.tipo === 'zip' ? chat.contenedor.nombre : 'Chat de WhatsApp exportado',
  });

  h.titulo(
    'Informe de integridad de chat',
    'Chat de WhatsApp exportado. Las huellas digitales (hash) se calcularon en el dispositivo de quien generó este ' +
      'informe: el chat y sus archivos no se subieron a internet.',
  );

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

  h.fecha(d.fecha, d.sello, d.selloPedido, chat.tipo === 'zip' ? 'la huella SHA-256 del .zip' : 'la huella SHA-256 del conjunto');

  if (chat.tipo === 'zip') {
    h.seccion('Huellas del archivo .zip', 22);
    h.huellas(chat.contenedor.huellas);
  } else {
    h.seccion('Huella del conjunto', 40);
    h.caja([chat.huellaConjunto], { etiqueta: 'SHA-256 del conjunto', destacada: true });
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
  if (d.sello) h.verificarSello(d.sello, sha256, nombreTsr);

  h.seccion('Alcance', 34);
  h.parrafo(
    'Este informe deja constancia de las huellas digitales del chat exportado y de sus archivos ' +
      (d.sello ? 'y de que esas huellas existían a la hora del sello de tiempo. ' : 'en el momento indicado. ') +
      'No acredita que el chat sea auténtico ni que esté completo: WhatsApp exporta lo que hay en el celular, y el ' +
      'texto exportado puede editarse antes de cargarlo. Los nombres de los participantes son los que figuran en el ' +
      'chat. Para que un chat tenga más fuerza en un juicio, lo recomendable es un acta notarial con el celular a la ' +
      'vista o una pericia informática. Fue generado con una herramienta gratuita y no constituye asesoramiento legal.',
    { tamano: 9.5 },
  );

  h.llamado(numero);
  if (d.sello) h.anexoSello(d.sello, nombreTsr);
  h.pies();
  return h.doc;
}

/** Arma el PDF y lo descarga. Devuelve el nombre base (sin extensión), para el .tsr. */
export async function descargarInforme(d: DatosInforme | DatosInformeChat): Promise<string> {
  const doc = 'chat' in d ? await generarInformeChat(d) : await generarInforme(d);
  const base = nombreBase(d);
  doc.save(`${base}.pdf`);
  return base;
}
