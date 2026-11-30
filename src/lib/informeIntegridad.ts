// Informe de integridad en PDF, con la marca del estudio, para el hasheador de
// /herramientas. Se arma entero en el navegador (jsPDF): ni el archivo ni el
// texto salen del dispositivo. Este módulo se carga recién cuando la persona
// pide el informe, así jsPDF no pesa en la carga de la página.

import { jsPDF } from 'jspdf';
import { OFICINA, WHATSAPP_NUMBER } from '@/data/estudio';
import { ALGORITMOS, type Algoritmo } from '@/lib/huellas';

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
}

const ZONA = 'America/Argentina/Tucuman';
const SITIO = 'www.marcorossi.com.ar';
const MAIL = 'estudio@marcorossi.com.ar';

// Colores de marca (navy del favicon y el gris azulado del sitio).
const NAVY: [number, number, number] = [10, 25, 41];
const ACENTO: [number, number, number] = [86, 127, 145];
const GRIS: [number, number, number] = [96, 108, 122];
const FONDO: [number, number, number] = [242, 244, 247];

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

function tamano(bytes: number): string {
  if (bytes < 1024) return `${miles(bytes)} bytes`;
  const unidades = ['KB', 'MB', 'GB'];
  let valor = bytes / 1024;
  let i = 0;
  while (valor >= 1024 && i < unidades.length - 1) {
    valor /= 1024;
    i++;
  }
  return `${miles(bytes)} bytes (${valor.toLocaleString('es-AR', { maximumFractionDigits: 1 })} ${unidades[i]})`;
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

export function numeroDeInforme(d: Pick<DatosInforme, 'fecha' | 'huellas'>): string {
  return `MR-${fechaClave(d.fecha)}-${d.huellas['SHA-256'].slice(0, 8).toUpperCase()}`;
}

export function nombreDelPdf(d: DatosInforme): string {
  const base = (d.tipo === 'archivo' ? d.nombre ?? 'archivo' : 'texto')
    .replace(/\.[^.]+$/, '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'archivo';
  return `Informe-integridad-${base}-${fechaClave(d.fecha)}.pdf`;
}

export async function generarInforme(d: DatosInforme): Promise<jsPDF> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const logo = await cargarLogo();
  const numero = numeroDeInforme(d);
  const esArchivo = d.tipo === 'archivo';

  doc.setProperties({
    title: `Informe de integridad digital ${numero}`,
    subject: esArchivo ? latino(d.nombre ?? '') : 'Texto',
    author: 'Estudio Marco Rossi',
    creator: `${SITIO}/herramientas`,
    keywords: 'hash, SHA-256, integridad, prueba digital',
  });

  let y = ARRIBA;

  const encabezado = () => {
    if (logo) {
      const alto = 13;
      doc.addImage(logo, 'PNG', MARGEN, 14, alto * LOGO_PROPORCION, alto, 'logo', 'FAST');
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
    doc.text(`N.º ${numero}`, ANCHO - MARGEN, 24.5, { align: 'right' });
    doc.setDrawColor(...NAVY).setLineWidth(0.5);
    doc.line(MARGEN, 32, ANCHO - MARGEN, 32);
  };

  const nuevaPagina = () => {
    doc.addPage();
    encabezado();
    y = ARRIBA;
  };

  const lugar = (alto: number) => {
    if (y + alto > ABAJO) nuevaPagina();
  };

  const interlinea = (puntos: number) => puntos * 0.3528 * 1.4;

  const parrafo = (texto: string, opciones: { tamano?: number; color?: [number, number, number]; negrita?: boolean; despues?: number } = {}) => {
    const t = opciones.tamano ?? 10;
    doc.setFont('helvetica', opciones.negrita ? 'bold' : 'normal').setFontSize(t).setTextColor(...(opciones.color ?? NAVY));
    const lineas: string[] = doc.splitTextToSize(latino(texto), UTIL);
    for (const linea of lineas) {
      lugar(interlinea(t));
      doc.text(linea, MARGEN, y + interlinea(t) * 0.75);
      y += interlinea(t);
    }
    y += opciones.despues ?? 2;
  };

  // `juntoCon`: alto de lo que sigue al título y no conviene separar de él
  // (si no entra en lo que queda de la página, la sección arranca en la siguiente).
  const seccion = (titulo: string, juntoCon = 20) => {
    lugar(11 + juntoCon);
    y += 4;
    doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(...ACENTO);
    doc.text(titulo.toUpperCase(), MARGEN, y + 3, { charSpace: 0.5 });
    y += 7;
  };

  const fila = (etiqueta: string, valor: string) => {
    const anchoEtiqueta = 46;
    doc.setFont('helvetica', 'normal').setFontSize(10);
    const lineas: string[] = doc.splitTextToSize(latino(valor), UTIL - anchoEtiqueta);
    const alto = lineas.length * interlinea(10) + 1.5;
    lugar(alto);
    doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...GRIS);
    doc.text(etiqueta, MARGEN, y + interlinea(10) * 0.75);
    doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(...NAVY);
    lineas.forEach((linea, i) => doc.text(linea, MARGEN + anchoEtiqueta, y + interlinea(10) * (0.75 + i)));
    y += alto;
  };

  const caja = (lineas: string[], opciones: { tamano?: number; etiqueta?: string; destacada?: boolean } = {}) => {
    const t = opciones.tamano ?? 9.5;
    const relleno = 3;
    const altoEtiqueta = opciones.etiqueta ? 5 : 0;
    const alto = altoEtiqueta + lineas.length * interlinea(t) + relleno * 2;
    lugar(alto + 2);
    if (opciones.destacada) {
      doc.setFillColor(...FONDO).setDrawColor(...NAVY).setLineWidth(0.4);
      doc.roundedRect(MARGEN, y, UTIL, alto, 1.5, 1.5, 'FD');
    } else {
      doc.setFillColor(...FONDO);
      doc.roundedRect(MARGEN, y, UTIL, alto, 1.5, 1.5, 'F');
    }
    let yy = y + relleno;
    if (opciones.etiqueta) {
      doc.setFont('helvetica', 'bold').setFontSize(8.5).setTextColor(...NAVY);
      doc.text(opciones.etiqueta, MARGEN + 4, yy + 3);
      yy += altoEtiqueta;
    }
    doc.setFont('courier', 'normal').setFontSize(t).setTextColor(...NAVY);
    lineas.forEach((linea, i) => doc.text(linea, MARGEN + 4, yy + interlinea(t) * (0.75 + i)));
    y += alto + 2.5;
  };

  // --- Página 1 ---------------------------------------------------------------------------
  encabezado();

  doc.setFont('helvetica', 'bold').setFontSize(19).setTextColor(...NAVY);
  doc.text(esArchivo ? 'Informe de integridad de archivo' : 'Informe de integridad de texto', MARGEN, y + 6);
  y += 11;
  parrafo(
    'Huella digital (hash) calculada en el dispositivo de quien generó este informe. ' +
      (esArchivo ? 'El archivo no se subió a internet.' : 'El texto no se envió a internet.'),
    { tamano: 10, color: GRIS, despues: 3 },
  );

  seccion(esArchivo ? '1. Archivo analizado' : '1. Texto analizado');
  if (esArchivo) {
    fila('Nombre', d.nombre ?? '');
    fila('Tamaño', tamano(d.bytes));
    fila('Tipo', d.mime || 'sin especificar');
    if (d.modificado) fila('Última modificación', `${fechaLarga(new Date(d.modificado))} (según el dispositivo)`);
  } else {
    const texto = d.texto ?? '';
    fila('Extensión', `${miles(Array.from(texto).length)} caracteres · ${tamano(d.bytes)} en UTF-8`);
    const MAX = 2000;
    const muestra = Array.from(texto).slice(0, MAX).join('');
    doc.setFont('courier', 'normal').setFontSize(8.5);
    const lineas: string[] = doc.splitTextToSize(latino(muestra), UTIL - 8);
    y += 1;
    // En tramos, para que un texto largo pueda seguir en la página siguiente.
    for (let i = 0; i < lineas.length; i += 30) caja(lineas.slice(i, i + 30), { tamano: 8.5 });
    if (Array.from(texto).length > MAX) {
      parrafo(`Se muestran los primeros ${miles(MAX)} caracteres. La huella corresponde al texto completo.`, {
        tamano: 8.5,
        color: GRIS,
      });
    }
  }

  seccion('2. Fecha y hora del cálculo');
  fila('Hora de Argentina', `${fechaLarga(d.fecha)} (UTC-3)`);
  fila('Hora universal (UTC)', d.fecha.toISOString().replace('.000Z', 'Z'));
  parrafo('La fecha surge del reloj del dispositivo. No es un sello de tiempo emitido por un tercero.', {
    tamano: 8.5,
    color: GRIS,
  });

  seccion('3. Huellas digitales', 86);
  for (const algoritmo of ALGORITMOS) {
    const valor = d.huellas[algoritmo];
    const lineas = valor.match(/.{1,64}/g) ?? [valor];
    const principal = algoritmo === 'SHA-256';
    caja(lineas, {
      etiqueta: principal ? 'SHA-256 (principal, recomendado)' : algoritmo,
      destacada: principal,
      tamano: 9.5,
    });
  }

  seccion('4. Cómo verificarlo', esArchivo ? 62 : 26);
  parrafo(
    'Cualquier persona puede volver a calcular la huella y compararla con la de este informe. Si coincide, el ' +
      (esArchivo ? 'archivo' : 'texto') +
      ' es idéntico bit a bit. Si cambió aunque sea un solo carácter, la huella es completamente distinta.',
    { despues: 3 },
  );
  if (esArchivo) {
    const nombre = d.nombre ?? 'archivo';
    const nombreComando = latino(nombre) === nombre ? nombre : 'nombre-del-archivo';
    caja([`certutil -hashfile "${nombreComando}" SHA256`], { etiqueta: 'En Windows (símbolo del sistema)', tamano: 8.5 });
    caja([`shasum -a 256 "${nombreComando}"`], { etiqueta: 'En Mac o Linux (terminal)', tamano: 8.5 });
    parrafo(`O cargando el mismo archivo en ${SITIO}/herramientas, que tampoco lo sube a internet.`, { tamano: 9.5 });
  } else {
    parrafo(
      `Pegando exactamente el mismo texto, con los mismos espacios y saltos de línea, en ${SITIO}/herramientas.`,
      { tamano: 9.5 },
    );
  }

  seccion('5. Alcance', 28);
  parrafo(
    'Este informe deja constancia de la huella digital del ' +
      (esArchivo ? 'archivo' : 'texto') +
      ' en el momento indicado. No acredita quién lo creó, cuándo se creó ni que su contenido sea verdadero. ' +
      'No reemplaza un acta notarial ni una pericia informática, que son las que dan más fuerza a una prueba digital ' +
      'en un juicio. Fue generado con una herramienta gratuita y no constituye asesoramiento legal.',
    { tamano: 9.5 },
  );

  // Llamado a la acción: recuadro navy.
  const altoCta = 34;
  lugar(altoCta + 6);
  y += 4;
  doc.setFillColor(...NAVY);
  doc.roundedRect(MARGEN, y, UTIL, altoCta, 2, 2, 'F');
  doc.setFont('helvetica', 'bold').setFontSize(12.5).setTextColor(255, 255, 255);
  doc.text('¿Necesitás que esta prueba sirva en un juicio?', MARGEN + 6, y + 9);
  doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(214, 226, 240);
  const textoCta: string[] = doc.splitTextToSize(
    'Te ayudamos a preservarla con acta notarial o pericia informática. La primera consulta es gratis y dura 20 minutos.',
    UTIL - 12,
  );
  textoCta.forEach((l, i) => doc.text(l, MARGEN + 6, y + 15.5 + i * interlinea(9.5)));
  doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(255, 255, 255);
  const yLinks = y + altoCta - 6;
  const turno = `Reservá tu turno: ${SITIO}/agendar`;
  doc.textWithLink(turno, MARGEN + 6, yLinks, { url: `https://${SITIO}/agendar` });
  const wa = `WhatsApp: ${telefonoLindo(WHATSAPP_NUMBER)}`;
  const mensaje = encodeURIComponent(`Hola, generé el informe de integridad ${numero} en la web y quiero preservar una prueba digital.`);
  doc.textWithLink(wa, ANCHO - MARGEN - 6 - doc.getTextWidth(wa), yLinks, {
    url: `https://wa.me/${WHATSAPP_NUMBER}?text=${mensaje}`,
  });
  y += altoCta + 4;

  // --- Pie en todas las páginas -----------------------------------------------------------
  const paginas = doc.getNumberOfPages();
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p);
    doc.setDrawColor(220, 224, 230).setLineWidth(0.3);
    doc.line(MARGEN, ALTO - 22, ANCHO - MARGEN, ALTO - 22);
    doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...NAVY);
    doc.text('Estudio Marco Rossi', MARGEN, ALTO - 16.5);
    doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...GRIS);
    doc.text(
      `${OFICINA.calle}, ${OFICINA.unidad} · ${OFICINA.ciudad} · ${MAIL} · ${SITIO}`,
      MARGEN,
      ALTO - 12.5,
    );
    doc.text(`Página ${p} de ${paginas}`, ANCHO - MARGEN, ALTO - 16.5, { align: 'right' });
  }

  return doc;
}

export async function descargarInforme(d: DatosInforme): Promise<string> {
  const doc = await generarInforme(d);
  const nombre = nombreDelPdf(d);
  doc.save(nombre);
  return nombre;
}
