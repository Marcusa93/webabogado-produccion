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
import { enumerar, fechaDeNota, generarNota, nombreDeNota, punto, UTIL, type Bloque } from './notaPdf';

export { fechaDeNota };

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


const QUE_EN_LA_NOTA: Record<QuePaso, string> = {
  transferencias: 'transferencias desde mi cuenta',
  prestamo: 'un préstamo que no solicité',
  tarjeta: 'compras o débitos con mi tarjeta',
  dolares: 'compras de moneda extranjera',
  datos: 'cambios de mi clave o de mis datos de contacto',
};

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
  if (operaciones.length) {
    b.push({
      tipo: 'tabla',
      columnas: [
        ['Fecha y hora', 32],
        ['Monto', 34],
        ['Destino, comercio o detalle', UTIL - 66],
      ],
      filas: operaciones.map((o) => [o.fecha.trim(), o.monto.trim(), o.destino.trim()]),
    });
  }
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
  b.push({ tipo: 'firma', nombre: punto(d.nombre), dni: punto(d.dni), saludo: 'Saludo a ustedes atentamente.' });
  return b;
}

// --- PDF -------------------------------------------------------------------------------------

const INSTRUCCIONES: [string, string][] = [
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

export function generarReclamo(d: DatosReclamo, fecha = new Date()): Promise<jsPDF> {
  return generarNota({
    titulo: `Reclamo a ${d.entidad}`,
    asunto: 'Reclamo por operaciones desconocidas y fraude',
    bloques: textoDelReclamo(d, fecha),
    instrucciones: INSTRUCCIONES,
    origen: 'reclamo-banco',
  });
}

export const nombreDelReclamo = (d: DatosReclamo, fecha = new Date()) => nombreDeNota('Reclamo', d.entidad, fecha);
