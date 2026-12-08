// Textos y agrupaciones que comparten la pantalla de resultado y el informe PDF de la calculadora
// de despido, para que los dos digan exactamente lo mismo. Los descargos (alcance y
// limitaciones) están acá: si se cambia uno, cambia en la página y en el PDF.

import { REVISADA, type Resultado, type Rubro } from './calculo';

const fecha = (iso: string) => iso.split('-').reverse().join('/');

export interface GrupoRubros {
  titulo: string;
  rubros: Rubro[];
  subtotal: number;
}

const DEL_DESPIDO = new Set(['antiguedad', 'preaviso', 'sac-preaviso', 'integracion', 'sac-integracion']);

/** Los rubros en dos grupos, con su subtotal: primero lo del despido, después la liquidación final. */
export function agruparRubros(resultado: Resultado): GrupoRubros[] {
  const suma = (rs: Rubro[]) => Math.round(rs.reduce((s, r) => s + r.monto, 0) * 100) / 100;
  const despido = resultado.rubros.filter((r) => DEL_DESPIDO.has(r.id));
  const final = resultado.rubros.filter((r) => !DEL_DESPIDO.has(r.id));
  return [
    { titulo: 'Indemnización por el despido', rubros: despido, subtotal: suma(despido) },
    { titulo: 'Liquidación final', rubros: final, subtotal: suma(final) },
  ].filter((g) => g.rubros.length > 0);
}

/**
 * Aportes que se descuentan del sueldo bruto: 11 % jubilación, 3 % PAMI y 3 % obra social
 * (leyes 24.241, 19.032 y 23.660). Sirve para estimar el bruto de quien solo sabe lo que cobra en
 * mano. No incluye la cuota sindical ni Ganancias, así que el bruto estimado puede quedar un poco bajo.
 */
export const APORTES_TRABAJADOR = 0.17;

export const brutoDesdeMano = (enMano: number) => Math.round((enMano / (1 - APORTES_TRABAJADOR)) * 100) / 100;

export const AVISO_SUELDO_ESTIMADO =
  'El sueldo bruto se estimó a partir de lo que cobrás en mano, sumando un 17 % de aportes. Con el recibo de sueldo la cuenta es más exacta.';

/** La aclaración corta que acompaña siempre al total. */
export const ACLARACION_TOTAL = 'Estimación orientativa en montos brutos, a la fecha del despido y sin intereses.';

export const REGISTRO_TEXTO: Record<'si' | 'parte' | 'no', string> = {
  si: 'Registrado (en blanco)',
  parte: 'Registrado en parte',
  no: 'No registrado (en negro)',
};

export function avisoRegistro(registro: 'si' | 'parte' | 'no'): string | null {
  if (registro === 'si') return null;
  return (
    `${registro === 'no' ? 'Si estabas en negro' : 'Si una parte estaba en negro'}, la cuenta se hace con lo que cobrabas de verdad, ` +
    'pero hay que probarlo: guardá chats, transferencias y testigos. Para despidos desde el 9/7/2024 ya no hay multas por trabajo no registrado.'
  );
}

/** Cómo cuenta la calculadora, en el orden en que se lee el detalle. */
export const METODO: string[] = [
  'Meses de 30 días y año de 360, como las planillas de condena de los juzgados laborales de Tucumán: el día 31 cuenta como 30 y el último día de febrero también.',
  'Indemnización por antigüedad: la mejor remuneración mensual, normal y habitual del último año, por cada año trabajado o fracción de más de 3 meses. Si hay tope de convenio, la base no baja del 67 % del sueldo.',
  'Preaviso: un mes de sueldo hasta 5 años de antigüedad y dos meses si es mayor, descontando los días de aviso que te hayan dado.',
  'Integración del mes: los días que faltaban hasta el 30 del mes del despido, a sueldo ÷ 30.',
  'Aguinaldo: sueldo ÷ 360 por cada día trabajado del semestre. El aguinaldo sobre el preaviso y la integración (un doceavo) es un criterio de los tribunales, no una regla escrita en la ley.',
  'Vacaciones: los días por año según la antigüedad al 31 de diciembre (14, 21, 28 o 35, o más si el convenio lo dice), en proporción a lo trabajado en el año, redondeados a días enteros y a sueldo ÷ 25 cada uno.',
  'El mismo sueldo para todos los rubros, con las sumas no remunerativas que se cobran todos los meses.',
];

/** Lo que la cuenta no suma. */
export const NO_INCLUYE: string[] = [
  'Indemnizaciones especiales: por embarazo o maternidad, por matrimonio, por representación gremial, por despido discriminatorio o durante una licencia por enfermedad.',
  'Sueldos, horas extra, comisiones o diferencias de categoría que te hayan quedado sin pagar durante la relación.',
  'Rubros propios de tu convenio colectivo, o un fondo de cese laboral si tu convenio lo adoptó en lugar de la indemnización.',
  'Intereses, actualización y costas de un juicio.',
  'Daño moral y otros reclamos civiles, y los accidentes o enfermedades del trabajo (ART).',
  'Contratos a plazo fijo, de temporada o eventuales, y los regímenes especiales: construcción, casas particulares, trabajo agrario, empleo público y estatutos profesionales.',
  'Las multas por trabajo no registrado de las leyes 24.013 y 25.323, que no rigen para despidos desde el 9/7/2024.',
];

/** Qué hacer con el resultado. */
export const PROXIMOS_PASOS: string[] = [
  'No firmes una renuncia ni un acuerdo sin que alguien revise la cuenta: un acuerdo homologado es muy difícil de revisar después.',
  'Juntá los recibos de sueldo (al menos los del último año), el contrato, los telegramas o cartas documento y el certificado de trabajo.',
  'Guardá los chats, mails y audios del despido. Podés sellarlos gratis en marcorossi.com.ar/herramientas para que no se discuta su fecha.',
  'Tenés dos años desde el despido para reclamar (art. 256 LCT), pero conviene moverse antes: algunas intimaciones tienen plazos cortos.',
];

export interface Descargo {
  titulo: string;
  texto: string;
}

/** Alcance y limitaciones: van completos al pie del resultado y del informe. */
export function descargos(): Descargo[] {
  return [
    {
      titulo: 'Es una estimación orientativa',
      texto:
        'La cuenta la hace un programa con los datos que cargaste, sin verificarlos ni ver tus recibos. No es asesoramiento legal ni un dictamen, no reemplaza la liquidación del empleador ni la revisión de tu caso por un abogado, y usarla no crea una relación profesional con el estudio.',
    },
    {
      titulo: 'Depende de los datos',
      texto:
        'Si una fecha, el sueldo o la forma en que terminó la relación no son exactos, el resultado cambia. En un reclamo vale lo que se pueda probar.',
    },
    {
      titulo: 'Son montos brutos y sin intereses',
      texto:
        'No se descuentan aportes ni impuestos: algunos rubros, como los días trabajados y el aguinaldo, llevan los descuentos de ley, y la indemnización por antigüedad no. Los montos son a la fecha del despido; si el pago se demora o hay juicio, se suman intereses que esta cuenta no incluye.',
    },
    {
      titulo: 'Los criterios pueden variar',
      texto:
        'Se sigue el método de las planillas de condena de los juzgados laborales de Tucumán. Algunos puntos dependen del criterio de cada tribunal, y otros tribunales o provincias pueden contar distinto.',
    },
    {
      titulo: 'Normas al día de la revisión',
      texto: `Se aplica la Ley de Contrato de Trabajo con las reformas de las leyes 27.742 y 27.802, según el texto vigente al ${fecha(REVISADA)}. Una reforma posterior, una medida cautelar o un fallo pueden cambiar el resultado.`,
    },
    {
      titulo: 'Tus datos no salen de tu dispositivo',
      texto:
        'La cuenta y el informe se arman en tu celular o computadora. El estudio no recibe ni guarda lo que cargás, salvo lo que decidas mandarnos.',
    },
  ];
}
