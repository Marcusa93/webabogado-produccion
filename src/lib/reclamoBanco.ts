// Nota de reclamo al banco o la billetera por operaciones desconocidas o fraude
// («¿Ya transferiste?» en «Antes de transferir, chequeá»). Se arma entera en el
// navegador: los datos de la persona no salen de su dispositivo.
//
// Normas citadas (verificadas el 03/12/2026):
// - BCRA, texto ordenado «Protección de los usuarios de servicios financieros»
//   (t-pusf, al 06/05/2026): 1.1.2.6 y 1.1.2.7 incluyen a las billeteras; 3.1.3
//   número de reclamo; 3.1.6 respuesta en 10 días hábiles; 4.2.1 reclamo ante la
//   Gerencia Principal de Protección al Usuario de Servicios Financieros.
// - Ley 24.240, art. 53, tercer párrafo: el proveedor aporta la prueba que tiene.
// - Reclamo ante el BCRA por fraude: formulario «Reclamo por fraude o estafa» en
//   bcra.gob.ar, teléfono (011) 4348-3500.
// El texto lo valida el estudio antes de publicarse (RECLAMO_PUBLICADO).

import type { jsPDF } from 'jspdf';
import { WHATSAPP_NUMBER } from '@/data/estudio';

/** false hasta que Marco valide el texto: se ve solo con ?vista-previa en la dirección. */
export const RECLAMO_PUBLICADO = false;

export type QuePaso = 'transferencias' | 'prestamo' | 'tarjeta' | 'dolares' | 'datos';

export const QUE_PASO: [QuePaso, string][] = [
  ['transferencias', 'Transferencias desde mi cuenta'],
  ['prestamo', 'Un préstamo que no pedí'],
  ['tarjeta', 'Compras o débitos con tarjeta'],
  ['dolares', 'Compra de dólares'],
  ['datos', 'Cambio de clave, mail o teléfono'],
];

export interface Operacion {
  fecha: string;
  monto: string;
  destino: string;
}

export interface DatosReclamo {
  entidad: string;
  nombre: string;
  dni: string;
  cuil: string;
  domicilio: string;
  email: string;
  telefono: string;
  cuenta: string;
  que: QuePaso[];
  /** 'sin-mi': no las hizo; 'engano': las hizo engañada por terceros. */
  como: 'sin-mi' | 'engano';
  relato: string;
  operaciones: Operacion[];
  aviso: string;
  denuncia: string;
  ciudad: string;
}

export const OPERACION_VACIA: Operacion = { fecha: '', monto: '', destino: '' };

export const RECLAMO_VACIO: DatosReclamo = {
  entidad: '',
  nombre: '',
  dni: '',
  cuil: '',
  domicilio: '',
  email: '',
  telefono: '',
  cuenta: '',
  que: ['transferencias'],
  como: 'sin-mi',
  relato: '',
  operaciones: [OPERACION_VACIA],
  aviso: '',
  denuncia: '',
  ciudad: 'San Miguel de Tucumán',
};

/** Lo mínimo para que la nota tenga sentido. Devuelve el primer faltante, o null. */
export function faltaEnReclamo(d: DatosReclamo): string | null {
  if (!d.entidad.trim()) return 'el banco o la billetera';
  if (!d.nombre.trim()) return 'tu nombre';
  if (!d.dni.trim()) return 'tu DNI';
  if (!d.que.length) return 'qué pasó';
  return null;
}

// --- Texto de la nota ------------------------------------------------------------------------

type Bloque =
  | { tipo: 'parrafo'; texto: string; negrita?: boolean; sangria?: number; despues?: number }
  | { tipo: 'titulo'; texto: string }
  | { tipo: 'tabla'; filas: Operacion[] }
  | { tipo: 'firma'; nombre: string; dni: string };

const enumerar = (v: string[]) => (v.length <= 1 ? v.join('') : `${v.slice(0, -1).join(', ')} y ${v[v.length - 1]}`);
const punto = (s: string) => s.trim().replace(/[.\s]+$/, '');

const QUE_EN_LA_NOTA: Record<QuePaso, string> = {
  transferencias: 'transferencias desde mi cuenta',
  prestamo: 'un préstamo que no solicité',
  tarjeta: 'compras o débitos con mi tarjeta',
  dolares: 'compras de moneda extranjera',
  datos: 'cambios de mi clave o de mis datos de contacto',
};

export const fechaDeNota = (f: Date) =>
  f.toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Tucuman', day: 'numeric', month: 'long', year: 'numeric' });

/** El contenido de la nota, separado del dibujo (así se puede revisar el texto solo). */
export function textoDelReclamo(d: DatosReclamo, fecha: Date): Bloque[] {
  const b: Bloque[] = [];
  const operaciones = d.operaciones.filter((o) => o.fecha.trim() || o.monto.trim() || o.destino.trim());
  const tiene = (q: QuePaso) => d.que.includes(q);

  b.push({ tipo: 'parrafo', texto: `${punto(d.ciudad) || 'San Miguel de Tucumán'}, ${fechaDeNota(fecha)}`, despues: 6 });
  b.push({ tipo: 'parrafo', texto: `Señores\n${punto(d.entidad)}\nPresente`, despues: 5 });
  b.push({ tipo: 'parrafo', texto: 'Ref.: Reclamo formal por operaciones desconocidas y fraude', negrita: true, despues: 5 });

  const identidad = [
    `Quien suscribe, ${punto(d.nombre)}, DNI ${punto(d.dni)}`,
    d.cuil.trim() ? `, CUIL/CUIT ${punto(d.cuil)}` : '',
    d.domicilio.trim() ? `, con domicilio en ${punto(d.domicilio)}` : '',
    d.cuenta.trim() ? `, titular de ${punto(d.cuenta)}` : ', cliente de la entidad',
  ].join('');
  b.push({
    tipo: 'parrafo',
    texto:
      `${identidad}, presento este reclamo formal en los términos de la sección 3 del texto ordenado «Protección de ` +
      'los usuarios de servicios financieros» del Banco Central de la República Argentina y de la Ley 24.240 de ' +
      'Defensa del Consumidor.',
  });

  b.push({ tipo: 'titulo', texto: '1. Hechos' });
  const que = enumerar(QUE_PASO.filter(([q]) => tiene(q)).map(([q]) => QUE_EN_LA_NOTA[q]));
  b.push({
    tipo: 'parrafo',
    texto:
      d.como === 'sin-mi'
        ? `Desconozco las operaciones que detallo a continuación (${que}): no las realicé ni las autoricé.`
        : `Las operaciones que detallo a continuación (${que}) son consecuencia de un fraude: terceros me engañaron ` +
          'haciéndose pasar por otra persona o por una entidad, y obtuvieron mi consentimiento mediante ese engaño.',
  });
  if (d.relato.trim()) b.push({ tipo: 'parrafo', texto: `Cómo ocurrió: ${punto(d.relato)}.` });
  if (operaciones.length) b.push({ tipo: 'tabla', filas: operaciones });
  if (d.aviso.trim()) b.push({ tipo: 'parrafo', texto: `Di aviso a la entidad: ${punto(d.aviso)}.` });
  if (d.denuncia.trim()) b.push({ tipo: 'parrafo', texto: `Hice la denuncia penal: ${punto(d.denuncia)}.` });

  b.push({ tipo: 'titulo', texto: '2. Pido' });
  const pedidos = [
    'Que se registre este reclamo y se me informe su número, como prevé el punto 3.1.3 del texto ordenado citado.',
    'Que se bloqueen de inmediato los accesos y las operaciones involucrados, y que se gestione ante las entidades de ' +
      'destino el bloqueo y la recuperación de los fondos.',
  ];
  if (tiene('transferencias') || tiene('tarjeta') || tiene('dolares')) {
    pedidos.push('Que se dejen sin efecto las operaciones desconocidas y se me reintegren los importes debitados, con sus intereses.');
  }
  if (tiene('prestamo')) {
    pedidos.push(
      'Que se anule el préstamo otorgado sin mi consentimiento, que no se me cobren cuotas, intereses ni cargos ' +
        'derivados de él, y que no se me informe como deudor por esa causa.',
    );
  }
  if (tiene('datos')) {
    pedidos.push('Que se restituyan mis datos de contacto y mis medios de acceso, y se me informe qué cambios se hicieron, cuándo y desde dónde.');
  }
  pedidos.push(
    'Que se preserven y se me entreguen los registros de cada operación: fecha y hora, canal, dirección IP, ' +
      'dispositivo, ubicación, método de autenticación utilizado, alertas emitidas y cambios en mis datos de contacto ' +
      '(art. 53, tercer párrafo, de la Ley 24.240).',
    'Que se me responda por escrito dentro de los 10 días hábiles, como fija el punto 3.1.6 del texto ordenado citado.',
  );
  pedidos.forEach((p, i) => b.push({ tipo: 'parrafo', texto: `${String.fromCharCode(97 + i)}) ${p}`, sangria: 5, despues: 2 }));

  b.push({ tipo: 'titulo', texto: '3. Reserva' });
  b.push({
    tipo: 'parrafo',
    texto:
      'Hago reserva de acudir ante la Gerencia Principal de Protección al Usuario de Servicios Financieros del Banco ' +
      'Central, ante la autoridad de aplicación de la Ley 24.240 y ante la justicia, y de reclamar los daños y ' +
      'perjuicios que correspondan.',
  });

  const contacto = [d.email.trim(), d.telefono.trim()].filter(Boolean);
  if (contacto.length) b.push({ tipo: 'parrafo', texto: `Para notificaciones: ${contacto.join(' · ')}.` });
  b.push({ tipo: 'parrafo', texto: 'Saludo a ustedes atentamente.', despues: 4 });
  b.push({ tipo: 'firma', nombre: punto(d.nombre), dni: punto(d.dni) });
  return b;
}

// --- PDF -------------------------------------------------------------------------------------

const ANCHO = 210;
const ALTO = 297;
const MARGEN = 25;
const UTIL = ANCHO - MARGEN * 2;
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

async function cargarLogo(): Promise<Uint8Array | null> {
  try {
    const r = await fetch('/informe/logo-mr.png');
    return r.ok ? new Uint8Array(await r.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

export async function generarReclamo(d: DatosReclamo, fecha = new Date()): Promise<jsPDF> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  doc.setProperties({ title: `Reclamo a ${d.entidad}`, subject: 'Reclamo por operaciones desconocidas y fraude' });
  let y = 28;

  const lugar = (alto: number) => {
    if (y + alto > LIMITE) {
      doc.addPage();
      y = 25;
    }
  };
  const escribir = (texto: string, o: { negrita?: boolean; tamano?: number; sangria?: number; despues?: number; color?: Color } = {}) => {
    const tamano = o.tamano ?? 10.5;
    const interlinea = tamano * 0.3528 * 1.45;
    doc.setFont('helvetica', o.negrita ? 'bold' : 'normal').setFontSize(tamano).setTextColor(...(o.color ?? TINTA));
    const lineas: string[] = doc.splitTextToSize(latino(texto), UTIL - (o.sangria ?? 0));
    for (const linea of lineas) {
      lugar(interlinea);
      doc.text(linea, MARGEN + (o.sangria ?? 0), y + interlinea * 0.75);
      y += interlinea;
    }
    y += o.despues ?? 3;
  };

  // Hoja 1 (y las que hagan falta): la nota, sin marca del estudio. La presenta y la firma la persona.
  for (const bloque of textoDelReclamo(d, fecha)) {
    if (bloque.tipo === 'parrafo') escribir(bloque.texto, bloque);
    else if (bloque.tipo === 'titulo') {
      lugar(14);
      y += 2;
      escribir(bloque.texto, { negrita: true, despues: 2 });
    } else if (bloque.tipo === 'tabla') {
      const cols = [32, 34, UTIL - 66];
      const fila = (celdas: string[], negrita: boolean) => {
        doc.setFont('helvetica', negrita ? 'bold' : 'normal').setFontSize(9.5).setTextColor(...TINTA);
        const partes = celdas.map((c, i) => doc.splitTextToSize(latino(c || '-'), cols[i]! - 3) as string[]);
        const alto = Math.max(...partes.map((p) => p.length)) * 4.6 + 2.5;
        lugar(alto);
        let x = MARGEN;
        partes.forEach((p, i) => {
          doc.text(p, x + 1.5, y + 4.3);
          x += cols[i]!;
        });
        doc.setDrawColor(190, 196, 204).setLineWidth(0.2).rect(MARGEN, y, UTIL, alto);
        y += alto;
      };
      fila(['Fecha y hora', 'Monto', 'Destino, comercio o detalle'], true);
      bloque.filas.forEach((o) => fila([o.fecha.trim(), o.monto.trim(), o.destino.trim()], false));
      y += 4;
    } else {
      lugar(32);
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

  // Última hoja: cómo presentarla. Es para la persona, no para el banco.
  doc.addPage();
  y = 20;
  const logo = await cargarLogo();
  if (logo) doc.addImage(logo, 'PNG', MARGEN, y, 46, 46 / (9508 / 3326));
  y += 26;
  escribir('Cómo presentar la nota', { negrita: true, tamano: 16, color: NAVY, despues: 1 });
  escribir('Esta hoja es para vos: no la presentes. La nota son las hojas anteriores.', { tamano: 9.5, color: GRIS, despues: 6 });
  const pasos: [string, string][] = [
    [
      'Firmala y presentala.',
      'Imprimila en dos copias, firmalas y presentala en una sucursal: pedí que te sellen tu copia con la fecha. Si lo ' +
        'hacés por la app o la web, usá el canal de reclamos y adjuntá la nota en PDF. En los dos casos, pedí el número de reclamo.',
    ],
    [
      'Sumá la prueba.',
      'Copia de tu DNI, los comprobantes o capturas de las operaciones, los mensajes, mails o llamadas del engaño (con ' +
        'el número o la cuenta desde donde te contactaron) y la denuncia penal si ya la hiciste.',
    ],
    [
      'Si no te responden.',
      'Tienen 10 días hábiles. Si no responden o la respuesta no te conforma, reclamá ante el Banco Central con el ' +
        'formulario «Reclamo por fraude o estafa» de bcra.gob.ar, con el número de reclamo, tu DNI y el detalle de las ' +
        'operaciones. Teléfono: (011) 4348-3500.',
    ],
    [
      'Hacé la denuncia penal.',
      'En Tucumán, en una comisaría o en los Puntos de Denuncia del Ministerio Público Fiscal: Sarmiento 307 (San Miguel ' +
        'de Tucumán), Belgrano 51 (Yerba Buena) y Sarmiento 62 (Tafí Viejo), de lunes a viernes de 7 a 19.',
    ],
    [
      'Guardá todo antes de que se borre.',
      'Chats, mails, perfiles y links. Sellalos gratis con «Sellá tu prueba» en www.marcorossi.com.ar/herramientas: ' +
        'queda constancia de la hora y de que no cambiaron.',
    ],
  ];
  pasos.forEach(([titulo, texto], i) => {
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
  doc.textWithLink(latino('Turnos: www.marcorossi.com.ar/agendar'), MARGEN + 6, y + 21.5, { url: 'https://www.marcorossi.com.ar/agendar?utm_source=reclamo-banco' });
  doc.textWithLink(latino(`WhatsApp: ${telefonoLindo(WHATSAPP_NUMBER)}`), MARGEN + 96, y + 21.5, { url: `https://wa.me/${WHATSAPP_NUMBER}` });
  y += 36;
  escribir(
    'Modelo orientativo del Estudio Marco Rossi. Se armó en tu dispositivo: el estudio no recibió tus datos. No reemplaza ' +
      'el asesoramiento sobre tu caso.',
    { tamano: 8.5, color: GRIS },
  );
  return doc;
}

export function nombreDelReclamo(d: DatosReclamo, fecha = new Date()): string {
  const entidad =
    d.entidad
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 30) || 'entidad';
  return `Reclamo-${entidad}-${fecha.toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Tucuman' })}.pdf`;
}
