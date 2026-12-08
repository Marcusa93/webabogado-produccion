// Informe PDF de la calculadora de despido: el desglose para guardar o llevar a la consulta.
// Mismo estilo que el informe de «Sellá tu prueba» (src/lib/informeIntegridad.ts). Los descargos,
// el método y lo que no incluye salen de ./presentacion, los mismos que muestra la página.
// Se arma en el navegador: no se manda nada al servidor.

import { encode } from 'uqr';
import { OFICINA, WHATSAPP_NUMBER } from '@/data/estudio';
import { pesos, type DatosDespido, type Resultado } from './calculo';
import { CAUSAS } from './causas';
import {
  ACLARACION_TOTAL,
  agruparRubros,
  AVISO_SUELDO_ESTIMADO,
  avisoRegistro,
  descargos,
  METODO,
  NO_INCLUYE,
  PROXIMOS_PASOS,
  REGISTRO_TEXTO,
} from './presentacion';

type Color = [number, number, number];
const NAVY: Color = [10, 25, 41];
const ACENTO: Color = [86, 127, 145];
const GRIS: Color = [96, 108, 122];
const FONDO: Color = [242, 244, 247];
const LINEA: Color = [222, 226, 232];
const AMBAR: Color = [217, 140, 20];
const VERDE: Color = [22, 128, 82];

const ANCHO = 210;
const ALTO = 297;
const MARGEN = 20;
const UTIL = ANCHO - MARGEN * 2;
const ARRIBA = 42;
const ABAJO = ALTO - 30;
const LOGO_PROPORCION = 9508 / 3326; // Isologo horizontal del manual de marca
const SITIO = 'www.marcorossi.com.ar';
const URL_TURNO = 'https://www.marcorossi.com.ar/agendar';

const interlinea = (puntos: number) => puntos * 0.3528 * 1.4;
const fecha = (iso: string) => iso.split('-').reverse().join('/');
const telefono = (n: string) => `+${n.slice(0, 2)} ${n.slice(2, 3)} ${n.slice(3, 6)} ${n.slice(6, 9)}-${n.slice(9)}`;

// Helvetica de PDF solo tiene caracteres latinos: lo demás (comillas tipográficas, etc.) se reemplaza.
const latino = (s: string) =>
  Array.from(s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[−–—]/g, '-').replace(/÷/g, '/').replace(/…/g, '...'), (c) =>
    c.charCodeAt(0) <= 0xff || c === '€' ? c : '?',
  ).join('');

async function cargarLogo(): Promise<Uint8Array | null> {
  try {
    const r = await fetch('/informe/logo-mr.png');
    return r.ok ? new Uint8Array(await r.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

export interface DatosInformeDespido {
  datos: DatosDespido;
  resultado: Resultado;
  /** Lo que le ofrecen o ya le pagaron, si lo cargó en el comparador. */
  oferta?: number;
  /** Si `oferta` es una oferta o lo que ya le pagaron. */
  tipoOferta?: 'oferta' | 'pagado';
  /** Lo que contestó sobre el registro (no cambia la cuenta, sí los avisos). */
  registro?: 'si' | 'parte' | 'no';
  /** Nombre para el encabezado, si lo escribió. No sale del navegador. */
  nombre?: string;
  /** Si cargó lo que cobra en mano: el sueldo bruto de `datos` es una estimación a partir de esto. */
  sueldoEnMano?: number;
}

export async function descargarInformeDespido(d: DatosInformeDespido): Promise<void> {
  const doc = await armarInformeDespido(d, await cargarLogo());
  doc.save(`calculo-indemnizacion-${d.datos.egreso}.pdf`);
}

/** El PDF armado, sin descargar (también para probarlo fuera del navegador). */
export async function armarInformeDespido(
  { datos, resultado, oferta, tipoOferta = 'oferta', registro = 'si', nombre, sueldoEnMano }: DatosInformeDespido,
  logo: Uint8Array | null,
) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  doc.setProperties({
    title: 'Cálculo de indemnización por despido',
    subject: 'Estimación orientativa. No es asesoramiento legal.',
    author: 'Estudio Dr. Marco Rossi',
    creator: SITIO,
  });
  const despido = datos.causa === 'sin_causa' || datos.causa === 'indirecto';
  let y = ARRIBA;

  const encabezado = () => {
    if (logo) {
      const alto = 13;
      doc.addImage(logo, 'PNG', MARGEN, 14, alto * LOGO_PROPORCION, alto, 'logo', 'FAST');
    } else {
      doc.setFont('helvetica', 'bold').setFontSize(14).setTextColor(...NAVY);
      doc.text('Marco Rossi · Abogado', MARGEN, 23);
    }
    const rotulo = latino('CÁLCULO DE INDEMNIZACIÓN POR DESPIDO');
    const espacio = 0.4;
    doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...ACENTO);
    const ancho = doc.getTextWidth(rotulo) + espacio * (rotulo.length - 1);
    doc.text(rotulo, ANCHO - MARGEN - ancho, 19, { charSpace: espacio });
    doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...GRIS);
    const hoy = new Date().toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Tucuman' });
    doc.text(`Hecho el ${hoy} · Estimación orientativa`, ANCHO - MARGEN, 24.5, { align: 'right' });
    doc.setDrawColor(...NAVY).setLineWidth(0.5);
    doc.line(MARGEN, 32, ANCHO - MARGEN, 32);
  };
  const lugar = (alto: number) => {
    if (y + alto > ABAJO) {
      doc.addPage();
      encabezado();
      y = ARRIBA;
    }
  };
  const lineas = (texto: string, tamano: number, ancho: number, negrita = false) => {
    doc.setFont('helvetica', negrita ? 'bold' : 'normal').setFontSize(tamano);
    return doc.splitTextToSize(latino(texto), ancho) as string[];
  };
  const parrafo = (
    texto: string,
    o: { tamano?: number; color?: Color; negrita?: boolean; italica?: boolean; despues?: number; x?: number } = {},
  ) => {
    const t = o.tamano ?? 10;
    const x = o.x ?? MARGEN;
    const ls = lineas(texto, t, UTIL - (x - MARGEN), o.negrita);
    doc.setFont('helvetica', o.negrita ? 'bold' : o.italica ? 'italic' : 'normal').setFontSize(t).setTextColor(...(o.color ?? NAVY));
    for (const linea of ls) {
      lugar(interlinea(t));
      doc.text(linea, x, y + interlinea(t) * 0.75);
      y += interlinea(t);
    }
    y += o.despues ?? 2;
  };
  /** Un ítem con viñeta (o con número), sin cortarlo entre páginas si es corto. */
  const item = (texto: string, o: { tamano?: number; numero?: number; color?: Color } = {}) => {
    const t = o.tamano ?? 9.5;
    const sangria = o.numero ? 7 : 5;
    const ls = lineas(texto, t, UTIL - sangria);
    if (ls.length <= 6) lugar(ls.length * interlinea(t));
    if (o.numero) {
      doc.setFont('helvetica', 'bold').setFontSize(t).setTextColor(...ACENTO);
      doc.text(`${o.numero}.`, MARGEN, y + interlinea(t) * 0.75);
    } else {
      doc.setFillColor(...ACENTO);
      doc.circle(MARGEN + 1.3, y + interlinea(t) * 0.5, 0.6, 'F');
    }
    doc.setFont('helvetica', 'normal').setFontSize(t).setTextColor(...(o.color ?? NAVY));
    ls.forEach((l, i) => {
      if (i > 0) lugar(interlinea(t));
      doc.text(l, MARGEN + sangria, y + interlinea(t) * 0.75);
      y += interlinea(t);
    });
    y += 1.6;
  };
  let secciones = 0;
  const seccion = (titulo: string) => {
    lugar(26);
    y += 5;
    secciones++;
    doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(...ACENTO);
    doc.text(latino(`${secciones}. ${titulo}`.toUpperCase()), MARGEN, y + 3, { charSpace: 0.5 });
    y += 8;
  };
  const fila = (etiqueta: string, valor: string) => {
    const anchoEtiqueta = 52;
    const ls = lineas(valor, 10, UTIL - anchoEtiqueta);
    const alto = ls.length * interlinea(10) + 1.5;
    lugar(alto);
    doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...GRIS);
    doc.text(latino(etiqueta), MARGEN, y + interlinea(10) * 0.75);
    doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(...NAVY);
    ls.forEach((l, i) => doc.text(l, MARGEN + anchoEtiqueta, y + interlinea(10) * (0.75 + i)));
    y += alto;
  };

  encabezado();

  // --- Título y total ---

  doc.setFont('helvetica', 'bold').setFontSize(19).setTextColor(...NAVY);
  doc.text(despido ? 'Lo que te corresponde' : 'Tu liquidación final', MARGEN, y + 6);
  y += 11;
  if (nombre) parrafo(`Preparado para ${nombre}`, { negrita: true, despues: 1.5 });
  parrafo(
    `Cuenta hecha con las reglas vigentes al ${fecha(datos.egreso)} (${
      resultado.regimen === 'ley-27802' ? 'Ley 27.802' : 'Ley 27.742'
    }) y con el método de las planillas de condena de los juzgados laborales de Tucumán.`,
    { color: GRIS, despues: 4 },
  );

  const conSinCausa = resultado.totalSinCausa !== undefined;
  const agravado = resultado.agravado;
  // Segunda línea del recuadro: lo que daría sin causa, o el total con la indemnización especial.
  const segunda: [string, number] | null = conSinCausa
    ? ['Si fuera un despido sin causa', resultado.totalSinCausa!]
    : agravado
      ? [agravado.presunta ? 'Con la indemnización especial' : 'Si se prueba el motivo', agravado.totalCon]
      : null;
  const altoTotal = segunda ? 30 : 22;
  lugar(altoTotal + 10);
  doc.setFillColor(...NAVY);
  doc.roundedRect(MARGEN, y, UTIL, altoTotal, 2, 2, 'F');
  doc.setFont('helvetica', 'bold').setFontSize(8.5).setTextColor(170, 186, 200);
  doc.text(latino(despido ? 'TOTAL ESTIMADO' : 'LIQUIDACIÓN FINAL'), MARGEN + 6, y + 9, { charSpace: 0.6 });
  doc.setFont('helvetica', 'bold').setFontSize(21).setTextColor(255, 255, 255);
  doc.text(latino(pesos(resultado.total)), ANCHO - MARGEN - 6, y + 14, { align: 'right' });
  if (segunda) {
    doc.setDrawColor(60, 78, 98).setLineWidth(0.2);
    doc.line(MARGEN + 6, y + 19.5, ANCHO - MARGEN - 6, y + 19.5);
    doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(215, 224, 232);
    doc.text(latino(segunda[0]), MARGEN + 6, y + 25.5);
    doc.setFont('helvetica', 'bold').setTextColor(255, 255, 255);
    doc.text(latino(pesos(segunda[1])), ANCHO - MARGEN - 6, y + 25.5, { align: 'right' });
  }
  y += altoTotal + 3;
  parrafo(`${ACLARACION_TOTAL} Ver «Alcance y limitaciones» al final.`, { tamano: 8.5, color: GRIS, italica: true, despues: 1 });

  // --- Datos ---

  seccion('Datos que cargaste');
  fila('Tipo de empleo', 'Privado (Ley de Contrato de Trabajo)');
  fila('Cómo terminó', CAUSAS[datos.causa]);
  fila('Ingreso', fecha(datos.ingreso));
  fila(despido || datos.causa === 'con_causa' ? 'Despido' : 'Egreso', fecha(datos.egreso));
  const a = resultado.antiguedad;
  fila(
    'Antigüedad',
    `${a.anios} ${a.anios === 1 ? 'año' : 'años'}, ${a.meses} ${a.meses === 1 ? 'mes' : 'meses'} y ${a.dias} ${a.dias === 1 ? 'día' : 'días'}` +
      (resultado.enPeriodoDePrueba ? ' (en período de prueba)' : ` (${a.aniosIndemnizables} para la indemnización)`),
  );
  fila('Registro', REGISTRO_TEXTO[registro]);
  fila(
    'Sueldo bruto mensual',
    sueldoEnMano ? `${pesos(datos.sueldo)} (estimado a partir de ${pesos(sueldoEnMano)} en mano)` : pesos(datos.sueldo),
  );
  if (datos.mejorSueldo && datos.mejorSueldo !== datos.sueldo) fila('Mejor sueldo del último año', pesos(datos.mejorSueldo));
  if (datos.topeConvenio) fila('Tope del convenio', pesos(datos.topeConvenio));
  if (datos.diasVacacionesConvenio) fila('Vacaciones del convenio', `${datos.diasVacacionesConvenio} días por año`);
  fila('Preaviso que te dieron', datos.diasPreavisoDados ? `${datos.diasPreavisoDados} días` : 'ninguno');
  if (datos.vacacionesTomadas) fila('Vacaciones ya tomadas', `${datos.vacacionesTomadas} días de ${datos.egreso.slice(0, 4)}`);
  if (datos.diasDelMesPagados) fila('Días del mes', 'ya cobrados');
  if (datos.aguinaldoPagado) fila('Aguinaldo del semestre', 'ya cobrado');
  const ag = datos.agravante;
  if (ag && despido) {
    fila(
      'Situación especial',
      ag.tipo === 'embarazo'
        ? `Embarazo o nacimiento: parto el ${fecha(ag.fecha)}, ${ag.aviso ? 'avisado' : 'no avisado'} al empleador`
        : ag.tipo === 'matrimonio'
          ? `Casamiento el ${fecha(ag.fecha)}, ${ag.aviso ? 'avisado' : 'no avisado'} al empleador`
          : ag.tipo === 'gremial'
            ? `Delegado gremial, mandato hasta el ${fecha(ag.fecha)}`
            : 'Despido discriminatorio',
    );
  }
  y += 1;
  parrafo('Los datos no se verificaron: son los que cargaste en la calculadora.', { tamano: 8.5, color: GRIS, italica: true, despues: 0 });

  // --- Detalle ---

  seccion('Detalle del cálculo');
  const grupos = agruparRubros(resultado);
  const ANCHO_MONTO = 40;
  doc.setFont('helvetica', 'bold').setFontSize(7.5).setTextColor(...GRIS);
  doc.text('CONCEPTO', MARGEN + 2.5, y + 2.5, { charSpace: 0.4 });
  doc.text('MONTO', ANCHO - MARGEN - 2.5 - doc.getTextWidth('MONTO') - 0.4 * 4, y + 2.5, { charSpace: 0.4 });
  y += 4.5;
  doc.setDrawColor(...NAVY).setLineWidth(0.3);
  doc.line(MARGEN, y, ANCHO - MARGEN, y);
  y += 1;

  for (const g of grupos) {
    if (grupos.length > 1) {
      lugar(7 + 14);
      doc.setFillColor(...FONDO);
      doc.rect(MARGEN, y, UTIL, 7, 'F');
      doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(...NAVY);
      doc.text(latino(g.titulo), MARGEN + 2.5, y + 4.8);
      y += 7;
    }
    for (const r of g.rubros) {
      const detalle = lineas(`${r.detalle} ${r.norma}.`, 8.5, UTIL - ANCHO_MONTO - 4);
      const alto = 2 + interlinea(10) + detalle.length * interlinea(8.5) + 2;
      lugar(alto);
      y += 2;
      doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...NAVY);
      doc.text(latino(r.nombre), MARGEN + 2.5, y + interlinea(10) * 0.75);
      doc.text(latino(pesos(r.monto)), ANCHO - MARGEN - 2.5, y + interlinea(10) * 0.75, { align: 'right' });
      y += interlinea(10);
      doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...GRIS);
      detalle.forEach((l, i) => doc.text(l, MARGEN + 2.5, y + interlinea(8.5) * (0.75 + i)));
      y += detalle.length * interlinea(8.5) + 2;
      doc.setDrawColor(...LINEA).setLineWidth(0.2);
      doc.line(MARGEN, y, ANCHO - MARGEN, y);
    }
    if (grupos.length > 1) {
      lugar(8);
      doc.setFont('helvetica', 'bold').setFontSize(9.5).setTextColor(...GRIS);
      doc.text(latino(`Subtotal · ${g.titulo.toLowerCase()}`), MARGEN + 2.5, y + 5);
      doc.setTextColor(...NAVY);
      doc.text(latino(pesos(g.subtotal)), ANCHO - MARGEN - 2.5, y + 5, { align: 'right' });
      y += 8;
    }
  }
  lugar(12);
  y += 1;
  doc.setFillColor(...NAVY);
  doc.rect(MARGEN, y, UTIL, 10, 'F');
  doc.setFont('helvetica', 'bold').setFontSize(10.5).setTextColor(255, 255, 255);
  doc.text('TOTAL', MARGEN + 2.5, y + 6.6, { charSpace: 0.5 });
  doc.text(latino(pesos(resultado.total)), ANCHO - MARGEN - 2.5, y + 6.6, { align: 'right' });
  y += 12;

  // --- Indemnización especial (fuera del total) ---

  if (agravado) {
    seccion(agravado.presunta ? 'Indemnización especial' : 'Indemnización especial, si se prueba');
    const r = agravado.rubro;
    const detalle = lineas(`${r.detalle} ${r.norma}.`, 8.5, UTIL - ANCHO_MONTO - 4);
    lugar(2 + interlinea(10) + detalle.length * interlinea(8.5) + 2);
    doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...NAVY);
    doc.text(latino(r.nombre), MARGEN + 2.5, y + interlinea(10) * 0.75);
    doc.text(latino(pesos(r.monto)), ANCHO - MARGEN - 2.5, y + interlinea(10) * 0.75, { align: 'right' });
    y += interlinea(10);
    doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...GRIS);
    detalle.forEach((l, i) => doc.text(l, MARGEN + 2.5, y + interlinea(8.5) * (0.75 + i)));
    y += detalle.length * interlinea(8.5) + 3;
    parrafo(`De qué depende: ${agravado.condicion}`, { tamano: 9.5, x: MARGEN + 2.5, despues: 2 });
    lugar(12);
    doc.setFillColor(...FONDO);
    doc.rect(MARGEN, y, UTIL, 10, 'F');
    doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...NAVY);
    doc.text('Total con esta indemnización', MARGEN + 2.5, y + 6.6);
    doc.text(latino(pesos(agravado.totalCon)), ANCHO - MARGEN - 2.5, y + 6.6, { align: 'right' });
    y += 12;
  }

  // --- Oferta ---

  if (oferta !== undefined && oferta > 0) {
    const pagado = tipoOferta === 'pagado';
    // Igual que en la pantalla: lo ya pagado se compara con lo que se debe (salvo en un acuerdo).
    const conDespido = conSinCausa && !(pagado && datos.causa !== 'acuerdo');
    const referencia = conDespido ? resultado.totalSinCausa! : resultado.total;
    const porcentaje = Math.round((oferta / referencia) * 100);
    const cubre = oferta >= referencia;
    seccion(pagado ? 'Lo que ya te pagaron' : 'La oferta que te hicieron');
    fila(pagado ? 'Te pagaron, en total' : 'Te ofrecen, en total', pesos(oferta));
    fila(conDespido ? 'Despido sin causa' : 'Lo que da la cuenta', pesos(referencia));
    fila('Diferencia', cubre ? (pagado ? 'lo pagado cubre lo que da la cuenta' : 'la oferta cubre lo que da la cuenta') : `${pesos(referencia - oferta)} menos`);
    lugar(12);
    y += 2;
    doc.setFillColor(...FONDO);
    doc.roundedRect(MARGEN, y, UTIL - 22, 3.2, 1.6, 1.6, 'F');
    doc.setFillColor(...(cubre ? VERDE : AMBAR));
    doc.roundedRect(MARGEN, y, Math.max(3.2, ((UTIL - 22) * Math.min(100, porcentaje)) / 100), 3.2, 1.6, 1.6, 'F');
    doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...NAVY);
    doc.text(`${porcentaje} %`, ANCHO - MARGEN, y + 3, { align: 'right' });
    y += 7;
    parrafo(
      pagado
        ? cubre
          ? 'Lo que te pagaron cubre lo que da la cuenta.'
          : datos.causa === 'acuerdo'
            ? 'Te pagaron menos de lo que daría un despido sin causa. Si el acuerdo no se firmó ante escribano o la autoridad del trabajo, o lo firmaste presionado, consultalo.'
            : 'Te pagaron menos de lo que da la cuenta. Aunque hayas firmado el recibo sin reservas, la diferencia se puede reclamar (art. 260 LCT). Consultalo.'
        : cubre
          ? 'La oferta cubre lo que da la cuenta. Antes de firmar, revisá que no te pidan renunciar a otros reclamos.'
          : 'La oferta es menor que lo que da la cuenta. No firmes sin consultarlo: un acuerdo homologado es muy difícil de revisar después.',
      { tamano: 9.5 },
    );
  }

  // --- Avisos ---

  const avisos = [sueldoEnMano ? AVISO_SUELDO_ESTIMADO : null, avisoRegistro(registro), ...resultado.avisos].filter((x): x is string =>
    Boolean(x),
  );
  if (avisos.length) {
    seccion('Tené en cuenta');
    for (const aviso of avisos) item(aviso);
  }

  seccion('Cómo se contó');
  for (const m of METODO) item(m, { tamano: 9 });

  seccion('Qué no incluye esta cuenta');
  for (const n of NO_INCLUYE) item(n, { tamano: 9 });

  // --- Qué hacer ahora ---

  seccion('Qué hacer ahora');
  PROXIMOS_PASOS.forEach((p, i) => item(p, { numero: i + 1 }));
  const altoQr = 36;
  lugar(altoQr + 4);
  y += 2;
  doc.setFillColor(...FONDO);
  doc.roundedRect(MARGEN, y, UTIL, altoQr, 2, 2, 'F');
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(MARGEN + 3, y + 3, altoQr - 6, altoQr - 6, 1, 1, 'F');
  const { data, size } = encode(URL_TURNO, { ecc: 'M', border: 0 });
  const lado = altoQr - 10;
  const modulo = lado / size;
  doc.setFillColor(...NAVY);
  data.forEach((filaQr, f) =>
    filaQr.forEach((lleno, c) => {
      if (lleno) doc.rect(MARGEN + 5 + c * modulo, y + 5 + f * modulo, modulo + 0.01, modulo + 0.01, 'F');
    }),
  );
  const xQr = MARGEN + altoQr + 2;
  doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(...NAVY);
  doc.text(latino('Diagnóstico inicial sin cargo'), xQr, y + 9);
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...GRIS);
  lineas(
    `Revisamos esta cuenta con tus recibos y te decimos cómo reclamar. Escaneá el código para elegir un horario, o escribinos por WhatsApp al ${telefono(
      WHATSAPP_NUMBER,
    )}. Traé este informe.`,
    9,
    UTIL - altoQr - 6,
  ).forEach((l, i) => doc.text(l, xQr, y + 15 + i * interlinea(9)));
  doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(...ACENTO);
  doc.textWithLink('marcorossi.com.ar/agendar', xQr, y + altoQr - 4.5, { url: URL_TURNO });
  y += altoQr + 2;

  // --- Alcance y limitaciones ---

  seccion('Alcance y limitaciones');
  for (const d of descargos()) {
    const cuerpo = lineas(d.texto, 8.5, UTIL);
    lugar(interlinea(8.5) * (cuerpo.length + 1) + 2);
    doc.setFont('helvetica', 'bold').setFontSize(8.5).setTextColor(...NAVY);
    doc.text(latino(d.titulo), MARGEN, y + interlinea(8.5) * 0.75);
    y += interlinea(8.5);
    doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...GRIS);
    cuerpo.forEach((l) => {
      doc.text(l, MARGEN, y + interlinea(8.5) * 0.75);
      y += interlinea(8.5);
    });
    y += 2.2;
  }

  // --- Pie en todas las páginas ---

  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i);
    doc.setDrawColor(...LINEA).setLineWidth(0.3);
    doc.line(MARGEN, ALTO - 22, ANCHO - MARGEN, ALTO - 22);
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...GRIS);
    doc.text(latino(`${OFICINA.calle}, ${OFICINA.unidad} · ${OFICINA.ciudad} · WhatsApp ${telefono(WHATSAPP_NUMBER)} · ${SITIO}`), MARGEN, ALTO - 16.5);
    doc.text(`${i} / ${paginas}`, ANCHO - MARGEN, ALTO - 16.5, { align: 'right' });
    doc.setFontSize(7);
    doc.text(
      latino(`Estimación orientativa hecha con la calculadora de ${SITIO} y los datos que cargó la persona. No es asesoramiento legal.`),
      MARGEN,
      ALTO - 12.5,
      { maxWidth: UTIL },
    );
  }

  return doc;
}
