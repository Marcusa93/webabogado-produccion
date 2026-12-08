// Preguntas frecuentes de la calculadora de indemnización por despido
// (/herramientas/indemnizacion-por-despido). Sin imports de React: vite-plugins/seoPrerender.ts
// las lee en el build para el JSON-LD (FAQPage) de la página.

export interface PreguntaDespido {
  q: string;
  a: string;
}

export const preguntasDespido: PreguntaDespido[] = [
  {
    q: '¿Cómo se calcula la indemnización por despido sin causa?',
    a: 'Un sueldo por cada año trabajado o fracción de más de tres meses (art. 245 de la Ley de Contrato de Trabajo), tomando la mejor remuneración mensual, normal y habitual del último año. A eso se suman el preaviso que no te dieron (uno o dos meses, según tengas hasta cinco años de antigüedad o más), la integración del mes, el aguinaldo sobre esos dos rubros y la liquidación final: los días trabajados del mes, las vacaciones no gozadas y el aguinaldo proporcional.',
  },
  {
    q: '¿Qué cambió con la reforma laboral de 2026?',
    a: 'Para despidos desde el 6 de marzo de 2026 rige la Ley 27.802. La base de la indemnización ya no incluye el aguinaldo, las vacaciones ni los premios que no se pagan todos los meses. Lo variable (horas extra, comisiones) entra por el promedio de los últimos seis meses, o del último año si te conviene. El tope del convenio no puede bajar la base del 67 % de tu sueldo. Y si te despiden en el período de prueba, no hay preaviso.',
  },
  {
    q: '¿Siguen existiendo las multas por trabajo en negro?',
    a: 'Para despidos desde el 9 de julio de 2024, no: la Ley 27.742 derogó las multas de las leyes 24.013 y 25.323. Si no estabas registrado o te pagaban una parte en negro, igual te corresponde la indemnización calculada con tu sueldo real, pero hay que probarlo. Por eso conviene guardar chats, transferencias y todo lo que muestre cuánto cobrabas.',
  },
  {
    q: 'Estaba en período de prueba: ¿me corresponde algo?',
    a: 'No te corresponde la indemnización por antigüedad, pero sí la liquidación final. El período de prueba es de seis meses para quienes empezaron desde el 9 de julio de 2024 (algunos convenios lo extienden) y de tres meses para los anteriores. Si el empleador no te registró desde el primer día, pierde el período de prueba.',
  },
  {
    q: '¿Qué sueldo tengo que poner?',
    a: 'El sueldo bruto del recibo, antes de los descuentos, más las sumas no remunerativas que te pagan todos los meses por el convenio. Si cobrabas horas extra o comisiones, cargá el promedio en «Mi mejor sueldo del último año fue más alto». No incluyas el aguinaldo ni las vacaciones. Si solo sabés lo que cobrás en mano, elegí esa opción: la calculadora estima el bruto sumando los aportes, aunque con el recibo la cuenta es más exacta.',
  },
  {
    q: 'Me ofrecen un acuerdo: ¿lo firmo?',
    a: 'Antes de firmar, compará la oferta con lo que te corresponde: la calculadora tiene un comparador para eso. Un acuerdo firmado y homologado es muy difícil de revisar después. Si la diferencia es grande o no entendés qué rubros incluye, consultanos antes de firmar.',
  },
  {
    q: '¿Los datos que cargo quedan guardados?',
    a: 'No. La cuenta se hace en tu celular o en tu computadora y no se manda nada al estudio. Solo nos llega lo que vos decidas mandarnos por WhatsApp.',
  },
];
