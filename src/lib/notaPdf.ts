// PDF de una nota que la persona firma y presenta (reclamo al banco, pedido sobre
// sus datos personales…). Se arma en el navegador: los datos no salen del
// dispositivo. La nota va sin marca del estudio; la última hoja, «Cómo
// presentar la nota», es para la persona y lleva el logo y el contacto.

import type { jsPDF } from 'jspdf';
import { WHATSAPP_NUMBER } from '@/data/estudio';

export type Bloque =
  | { tipo: 'parrafo'; texto: string; negrita?: boolean; sangria?: number; despues?: number }
  | { tipo: 'titulo'; texto: string }
  | { tipo: 'tabla'; columnas: [string, number][]; filas: string[][] }
  /** Saludo final y firma: van juntos, para que la firma no quede sola en una hoja. */
  | { tipo: 'firma'; nombre: string; dni: string; saludo: string };

const ANCHO = 210;
const ALTO = 297;
const MARGEN = 25;
export const UTIL = ANCHO - MARGEN * 2;
const LIMITE = ALTO - 22;
type Color = [number, number, number];
const NAVY: Color = [10, 25, 41];
const GRIS: Color = [96, 108, 122];
const TINTA: Color = [20, 20, 20];

// Helvetica de PDF solo tiene caracteres latinos (WinAnsi).
const WINANSI_EXTRA = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
const latino = (s: string) =>
  Array.from(s, (c) => (c.charCodeAt(0) <= 0xff || WINANSI_EXTRA.includes(c) ? c : '?')).join('');

const telefonoLindo = (n: string) => `+${n.slice(0, 2)} ${n.slice(2, 3)} ${n.slice(3, 6)} ${n.slice(6, 9)}-${n.slice(9)}`;

export const enumerar = (v: string[]) => (v.length <= 1 ? v.join('') : `${v.slice(0, -1).join(', ')} y ${v[v.length - 1]}`);
/** Sin el punto ni los espacios finales, para encadenar lo que escribió la persona. */
export const punto = (s: string) => s.trim().replace(/[.\s]+$/, '');

export const fechaDeNota = (f: Date) =>
  f.toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Tucuman', day: 'numeric', month: 'long', year: 'numeric' });

/** Nombre de archivo: «Prefijo-Entidad-2026-12-03.pdf». */
export function nombreDeNota(prefijo: string, entidad: string, fecha = new Date()): string {
  const limpio =
    entidad
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 30) || 'entidad';
  return `${prefijo}-${limpio}-${fecha.toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Tucuman' })}.pdf`;
}

async function cargarLogo(): Promise<Uint8Array | null> {
  try {
    const r = await fetch('/informe/logo-mr.png');
    return r.ok ? new Uint8Array(await r.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

export async function generarNota(o: {
  /** Propiedades del PDF. */
  titulo: string;
  asunto: string;
  bloques: Bloque[];
  /** Pasos de la hoja «Cómo presentar la nota»: [título, texto]. */
  instrucciones: [string, string][];
  /** utm_source del link de turnos. */
  origen: string;
}): Promise<jsPDF> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  doc.setProperties({ title: o.titulo, subject: o.asunto });
  let y = 28;

  const lugar = (alto: number) => {
    if (y + alto > LIMITE) {
      doc.addPage();
      y = 25;
    }
  };
  const escribir = (
    texto: string,
    e: { negrita?: boolean; tamano?: number; sangria?: number; despues?: number; color?: Color } = {},
  ) => {
    const tamano = e.tamano ?? 10.5;
    const interlinea = tamano * 0.3528 * 1.45;
    doc.setFont('helvetica', e.negrita ? 'bold' : 'normal').setFontSize(tamano).setTextColor(...(e.color ?? TINTA));
    const lineas: string[] = doc.splitTextToSize(latino(texto), UTIL - (e.sangria ?? 0));
    for (const linea of lineas) {
      lugar(interlinea);
      doc.text(linea, MARGEN + (e.sangria ?? 0), y + interlinea * 0.75);
      y += interlinea;
    }
    y += e.despues ?? 3;
  };

  // La nota, sin marca del estudio. La presenta y la firma la persona.
  for (const bloque of o.bloques) {
    if (bloque.tipo === 'parrafo') escribir(bloque.texto, bloque);
    else if (bloque.tipo === 'titulo') {
      lugar(14);
      y += 2;
      escribir(bloque.texto, { negrita: true, despues: 2 });
    } else if (bloque.tipo === 'tabla') {
      const anchos = bloque.columnas.map(([, a]) => a);
      const fila = (celdas: string[], negrita: boolean) => {
        doc.setFont('helvetica', negrita ? 'bold' : 'normal').setFontSize(9.5).setTextColor(...TINTA);
        const partes = celdas.map((c, i) => doc.splitTextToSize(latino(c || '-'), anchos[i]! - 3) as string[]);
        const alto = Math.max(...partes.map((p) => p.length)) * 4.6 + 2.5;
        lugar(alto);
        let x = MARGEN;
        partes.forEach((p, i) => {
          doc.text(p, x + 1.5, y + 4.3);
          x += anchos[i]!;
        });
        doc.setDrawColor(190, 196, 204).setLineWidth(0.2).rect(MARGEN, y, UTIL, alto);
        y += alto;
      };
      fila(bloque.columnas.map(([t]) => t), true);
      bloque.filas.forEach((f) => fila(f, false));
      y += 4;
    } else {
      lugar(44);
      escribir(bloque.saludo, { despues: 4 });
      y += 16;
      doc.setDrawColor(...TINTA).setLineWidth(0.3).line(MARGEN, y, MARGEN + 70, y);
      y += 5;
      escribir('Firma', { tamano: 9.5, despues: 1 });
      escribir(`Aclaración: ${bloque.nombre}`, { tamano: 9.5, despues: 1 });
      escribir(`DNI: ${bloque.dni}`, { tamano: 9.5, despues: 0 });
    }
  }

  // Número de hoja en la nota (la hoja de instrucciones va aparte).
  const hojas = doc.getNumberOfPages();
  if (hojas > 1) {
    for (let i = 1; i <= hojas; i++) {
      doc.setPage(i);
      doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...GRIS);
      doc.text(`Hoja ${i} de ${hojas}`, ANCHO - MARGEN, ALTO - 12, { align: 'right' });
    }
    doc.setPage(hojas);
  }

  // Última hoja: cómo presentarla. Es para la persona, no para quien recibe la nota.
  doc.addPage();
  y = 20;
  const logo = await cargarLogo();
  // Comprimido: sin 'FAST', jsPDF guarda el PNG descomprimido y la nota pesa más de 1 MB.
  if (logo) doc.addImage(logo, 'PNG', MARGEN, y, 46, 46 / (9508 / 3326), 'logo', 'FAST');
  y += 26;
  escribir('Cómo presentar la nota', { negrita: true, tamano: 16, color: NAVY, despues: 1 });
  escribir('Esta hoja es para vos: no la presentes. La nota son las hojas anteriores.', { tamano: 9.5, color: GRIS, despues: 6 });
  o.instrucciones.forEach(([titulo, texto], i) => {
    escribir(`${i + 1}. ${titulo}`, { negrita: true, color: NAVY, despues: 1 });
    escribir(texto, { tamano: 10, sangria: 5, despues: 4 });
  });

  lugar(34);
  y += 2;
  doc.setFillColor(...NAVY).roundedRect(MARGEN, y, UTIL, 28, 3, 3, 'F');
  doc.setFont('helvetica', 'bold').setFontSize(12).setTextColor(255, 255, 255);
  doc.text(latino('¿Querés que lo veamos con vos?'), MARGEN + 6, y + 9);
  doc.setFont('helvetica', 'normal').setFontSize(9.5);
  doc.text(latino('La primera consulta es gratis y dura 20 minutos.'), MARGEN + 6, y + 15);
  doc.textWithLink(latino('Turnos: www.marcorossi.com.ar/agendar'), MARGEN + 6, y + 21.5, {
    url: `https://www.marcorossi.com.ar/agendar?utm_source=${encodeURIComponent(o.origen)}`,
  });
  doc.textWithLink(latino(`WhatsApp: ${telefonoLindo(WHATSAPP_NUMBER)}`), MARGEN + 96, y + 21.5, {
    url: `https://wa.me/${WHATSAPP_NUMBER}`,
  });
  y += 36;
  escribir(
    'Modelo orientativo del Estudio Marco Rossi. Se armó en tu dispositivo: el estudio no recibió tus datos. No reemplaza ' +
      'el asesoramiento sobre tu caso.',
    { tamano: 8.5, color: GRIS },
  );
  return doc;
}
