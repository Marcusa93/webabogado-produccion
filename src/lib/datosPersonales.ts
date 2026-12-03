// Nota para ejercer los derechos sobre los datos personales ante una empresa,
// cobranza o base de datos (acceso, rectificación, supresión, publicidad y deudas
// viejas en informes crediticios). Se arma entera en el navegador.
//
// Normas citadas (verificadas en Infoleg el 03/12/2026; la Ley 25.326 sigue vigente):
// - Ley 25.326: art. 14 (acceso; respuesta en 10 días corridos de intimado
//   fehacientemente; gratuito cada 6 meses), art. 15 (información clara, exenta de
//   codificaciones; por escrito o medios electrónicos), art. 16 (rectificación,
//   actualización o supresión en 5 días hábiles; inc. 6, bloqueo o aviso de
//   revisión), art. 19 (sin cargo), art. 26 inc. 4 (deudas: 5 años; 2 si se
//   canceló), art. 27 inc. 3 (retiro o bloqueo de bases de publicidad), art. 33
//   (hábeas data).
// - Decreto 1558/2001, art. 14: el pedido no requiere fórmulas, basta identificar
//   al titular; art. 26: los 5 años corren desde la última información adversa.
// - Órgano de control: Agencia de Acceso a la Información Pública (Decreto
//   899/2017). Denuncia gratuita, con copia del pedido y constancia de recepción.
// - Registro Nacional No Llame (Ley 26.951): nollame.aaip.gob.ar.
// El texto lo valida el estudio antes de publicarse (DATOS_PUBLICADO).

import type { jsPDF } from 'jspdf';
import { enumerar, fechaDeNota, generarNota, nombreDeNota, punto, type Bloque } from './notaPdf';

/** false hasta que Marco valide el texto: se ve solo con ?vista-previa en la dirección. */
export const DATOS_PUBLICADO = false;

export type Pedido = 'acceso' | 'supresion' | 'rectificacion' | 'publicidad' | 'deuda';

export const PEDIDOS: { id: Pedido; titulo: string; detalle: string }[] = [
  { id: 'acceso', titulo: 'Saber qué datos tienen', detalle: 'Qué datos tuyos guardan, de dónde los sacaron y a quién se los pasaron' },
  { id: 'supresion', titulo: 'Que los borren', detalle: 'Que eliminen tus datos de su base' },
  { id: 'rectificacion', titulo: 'Que corrijan un dato', detalle: 'Un dato falso, viejo o incompleto' },
  { id: 'publicidad', titulo: 'Que dejen de mandarte publicidad', detalle: 'Que te saquen de sus listas de llamadas, mensajes y mails' },
  { id: 'deuda', titulo: 'Una deuda vieja o ya pagada', detalle: 'Que figura en un informe de deudas (Veraz, Nosis…)' },
];

export interface DatosPedido {
  entidad: string;
  nombre: string;
  dni: string;
  cuil: string;
  domicilio: string;
  email: string;
  telefono: string;
  pedidos: Pedido[];
  /** Cómo sabe que tienen sus datos (opcional). */
  motivo: string;
  /** Rectificación: qué dato está mal y cuál es el correcto. */
  correccion: string;
  /** Deuda: con quién era. */
  acreedor: string;
  /** Deuda: 'pagada' (hace más de 2 años) o 'vieja' (más de 5 años desde la última información adversa). */
  deuda: 'pagada' | 'vieja';
  /** Deuda: cuándo se pagó o desde cuándo figura (texto libre, opcional). */
  fechaDeuda: string;
  ciudad: string;
}

export const PEDIDO_VACIO: DatosPedido = {
  entidad: '',
  nombre: '',
  dni: '',
  cuil: '',
  domicilio: '',
  email: '',
  telefono: '',
  pedidos: ['acceso'],
  motivo: '',
  correccion: '',
  acreedor: '',
  deuda: 'pagada',
  fechaDeuda: '',
  ciudad: 'San Miguel de Tucumán',
};

/** Lo mínimo para que la nota tenga sentido. Devuelve el primer faltante, o null. */
export function faltaEnPedido(d: DatosPedido): string | null {
  if (!d.entidad.trim()) return 'la empresa o la base de datos';
  if (!d.nombre.trim()) return 'tu nombre';
  if (!d.dni.trim()) return 'tu DNI';
  if (!d.pedidos.length) return 'qué pedís';
  if (d.pedidos.includes('rectificacion') && !d.correccion.trim()) return 'qué dato hay que corregir';
  if (d.pedidos.includes('deuda') && !d.acreedor.trim()) return 'con quién era la deuda';
  return null;
}

/** El contenido de la nota, separado del dibujo (así se puede revisar el texto solo). */
export function textoDelPedido(d: DatosPedido, fecha: Date): Bloque[] {
  const b: Bloque[] = [];
  const pide = (p: Pedido) => d.pedidos.includes(p);

  b.push({ tipo: 'parrafo', texto: `${punto(d.ciudad) || 'San Miguel de Tucumán'}, ${fechaDeNota(fecha)}`, despues: 6 });
  b.push({ tipo: 'parrafo', texto: `Señores\n${punto(d.entidad)}\nPresente`, despues: 5 });
  b.push({
    tipo: 'parrafo',
    texto: 'Ref.: Ejercicio de derechos sobre mis datos personales (Ley 25.326)',
    negrita: true,
    despues: 5,
  });

  const identidad = [
    `Quien suscribe, ${punto(d.nombre)}, DNI ${punto(d.dni)}`,
    d.cuil.trim() ? `, CUIL/CUIT ${punto(d.cuil)}` : '',
    d.domicilio.trim() ? `, con domicilio en ${punto(d.domicilio)}` : '',
  ].join('');
  b.push({
    tipo: 'parrafo',
    texto:
      `${identidad}, me dirijo a ustedes como responsables o usuarios de archivos, registros o bases de datos que ` +
      'contienen datos personales míos, para ejercer los derechos que me reconoce la Ley 25.326 de Protección de los ' +
      'Datos Personales. Adjunto copia de mi DNI para acreditar mi identidad.',
  });
  if (d.motivo.trim()) b.push({ tipo: 'parrafo', texto: `Motivo: ${punto(d.motivo)}.` });

  b.push({ tipo: 'titulo', texto: 'Pido' });
  const pedidos: string[] = [];
  if (pide('acceso')) {
    pedidos.push(
      'Acceso (arts. 14 y 15 de la Ley 25.326): que me informen, en forma clara y exenta de codificaciones, todos los ' +
        'datos personales míos que constan en sus archivos o bases de datos, su origen o la fuente de la que los ' +
        'obtuvieron, la finalidad con que los tratan y a quiénes los cedieron o comunicaron, dentro de los diez días ' +
        'corridos de recibida esta nota (art. 14, inc. 2).',
    );
  }
  if (pide('rectificacion')) {
    pedidos.push(
      `Rectificación y actualización (art. 16): que corrijan o actualicen el siguiente dato: ${punto(d.correccion)}. ` +
        'Mientras lo verifican, que bloqueen ese dato o informen, al proveerlo, que está sometido a revisión (art. 16, ' +
        'inc. 6).',
    );
  }
  if (pide('deuda')) {
    const porque =
      d.deuda === 'pagada'
        ? `la cancelé${d.fechaDeuda.trim() ? ` (${punto(d.fechaDeuda)})` : ''} y pasaron más de dos años desde entonces`
        : `pasaron más de cinco años desde la última información adversa${d.fechaDeuda.trim() ? ` (${punto(d.fechaDeuda)})` : ''}`;
    pedidos.push(
      `Supresión de la información sobre la deuda con ${punto(d.acreedor)}: ${porque}, por lo que ya no puede ` +
        'archivarse, registrarse ni cederse (art. 26, inc. 4, de la Ley 25.326 y art. 26 del Decreto 1558/2001).',
    );
  }
  if (pide('supresion')) {
    pedidos.push('Supresión (art. 16): que supriman mis datos personales de sus archivos, registros y bases de datos.');
  }
  if (pide('publicidad')) {
    pedidos.push(
      'Retiro de bases de publicidad (art. 27, inc. 3): que retiren o bloqueen mi nombre y mis datos de las bases que ' +
        'usan con fines de publicidad o venta, y que dejen de contactarme con esos fines por cualquier medio.',
    );
  }
  if (pide('rectificacion') || pide('supresion') || pide('deuda') || pide('publicidad')) {
    pedidos.push(
      `Que me confirmen por escrito lo que hicieron${pide('supresion') || pide('deuda') ? ' y que comuniquen la supresión a quienes les hayan cedido mis datos' : ''}, ` +
        'dentro de los cinco días hábiles de recibida esta nota (art. 16, inc. 2).',
    );
  }
  pedidos.forEach((p, i) => b.push({ tipo: 'parrafo', texto: `${String.fromCharCode(97 + i)}) ${p}`, sangria: 5, despues: 2 }));

  b.push({
    tipo: 'parrafo',
    texto: 'El ejercicio de estos derechos es gratuito (arts. 14, inc. 3, y 19 de la Ley 25.326).',
  });

  b.push({ tipo: 'titulo', texto: 'Reserva' });
  b.push({
    tipo: 'parrafo',
    texto:
      'Si no responden en los plazos indicados, o lo hacen de forma insuficiente, quedará expedita la acción de ' +
      'protección de los datos personales o hábeas data (arts. 14, inc. 2, 16, inc. 3, y 33) y denunciaré el ' +
      'incumplimiento ante la Agencia de Acceso a la Información Pública, órgano de control de la Ley 25.326.',
  });

  const contacto = [d.email.trim(), d.telefono.trim()].filter(Boolean);
  if (contacto.length) {
    b.push({
      tipo: 'parrafo',
      texto: `Pido que la respuesta me llegue ${d.email.trim() ? `por escrito a ${d.email.trim()}` : 'por escrito'}${
        d.telefono.trim() ? `. Teléfono: ${d.telefono.trim()}` : ''
      }.`,
    });
  }
  b.push({ tipo: 'firma', nombre: punto(d.nombre), dni: punto(d.dni), saludo: 'Saludo a ustedes atentamente.' });
  return b;
}

/** Plazos que corren según lo que se pidió, para la hoja de instrucciones y la pantalla. */
export function plazos(d: Pick<DatosPedido, 'pedidos'>): string {
  const p: string[] = [];
  if (d.pedidos.includes('acceso')) p.push('10 días corridos para informarte qué datos tienen');
  if (d.pedidos.some((x) => x !== 'acceso')) p.push('5 días hábiles para corregir, borrar o sacarte de sus listas');
  return enumerar(p);
}

export function generarPedido(d: DatosPedido, fecha = new Date()): Promise<jsPDF> {
  const instrucciones: [string, string][] = [
    [
      'Firmala y mandala de forma que quede constancia.',
      'Lo más seguro: entregala en mano con dos copias y pedí que te sellen la tuya con la fecha, o mandala por carta ' +
        'documento o correo con aviso de recibo. Por mail o por el formulario de la empresa también vale si te queda el ' +
        'acuse de recibo. Adjuntá una copia de tu DNI.',
    ],
    [
      '¿A quién se la mando?',
      'A la empresa que tiene tus datos. Si no sabés su dirección, buscala en el registro de bases de datos de la AAIP: ' +
        'argentina.gob.ar/aaip/datospersonales/reclama. Si la deuda la informó un banco a la Central de Deudores del ' +
        'BCRA, el pedido va al banco, que tiene que pedir la corrección.',
    ],
    [
      'Cuánto tienen para responder.',
      `${plazos(d).replace(/^./, (c) => c.toUpperCase())}, desde que reciben la nota. El trámite es gratis.`,
    ],
    [
      'Si no te responden.',
      'Denuncialo gratis ante la Agencia de Acceso a la Información Pública (AAIP), con copia de esta nota y la ' +
        'constancia de que la recibieron: argentina.gob.ar/servicio/denunciar-incumplimientos-de-la-ley-de-proteccion-de-' +
        'datos-personales. También queda abierta la acción judicial de hábeas data.',
    ],
    [
      'Llamadas de venta: anotate en No Llame.',
      'Inscribí tu línea gratis en nollame.aaip.gob.ar (con tu DNI en Mi Argentina). Rige a los 30 días y no vence. Si ' +
        'después te siguen llamando para venderte algo, denuncialo en el mismo sitio con el día, la hora y el número.',
    ],
  ];
  return generarNota({
    titulo: `Pedido sobre datos personales a ${d.entidad}`,
    asunto: 'Ejercicio de derechos sobre datos personales (Ley 25.326)',
    bloques: textoDelPedido(d, fecha),
    instrucciones,
    origen: 'datos-personales',
  });
}

export const nombreDelPedido = (d: DatosPedido, fecha = new Date()) => nombreDeNota('Pedido-datos', d.entidad, fecha);
