// Motor de la calculadora de indemnización por despido (/herramientas/indemnizacion-por-despido).
//
// Funciones puras, sin pantalla: reciben los datos que carga la persona y devuelven cada rubro
// con su monto, una explicación en lenguaje llano y el artículo. Las reglas dependen de la fecha
// del despido (Ley 27.742 desde el 9/7/2024; Ley 27.802 desde el 6/3/2026).
//
// La forma de contar sigue la de las planillas de condena de los juzgados laborales de Tucumán
// (602 planillas revisadas, 2021–2026): meses de 30 días y año de 360, la misma remuneración para
// todos los rubros, días de vacaciones redondeados a entero. Lo que todavía es decisión de Marco
// está en CRITERIOS (ver entregables/calculadora-despido/ficha-de-calculo.md). Los casos de prueba
// están en scripts/probar-despido.ts: si se cambia una regla, tienen que seguir dando lo que validó él.

/** Fecha en formato AAAA-MM-DD (sin hora ni zona: un día del calendario). */
export type Fecha = string;

export type Causa =
  | 'sin_causa' // despido sin causa
  | 'indirecto' // el trabajador se considera despedido (art. 246)
  | 'con_causa' // despido con causa invocada
  | 'renuncia' // art. 240
  | 'acuerdo'; // mutuo acuerdo, art. 241

export interface DatosDespido {
  /** Fecha de ingreso (si hubo un reingreso antes de los 2 años, la del primer ingreso: art. 18). */
  ingreso: Fecha;
  /** Fecha en que se notificó el despido o terminó la relación. */
  egreso: Fecha;
  causa: Causa;
  /** Sueldo bruto mensual actual, con el promedio de horas extra o comisiones si las hay. */
  sueldo: number;
  /**
   * Mejor sueldo bruto mensual, normal y habitual del último año, SIN aguinaldo, vacaciones ni
   * premios que no se pagan todos los meses (art. 245). Si no se carga, se usa `sueldo`.
   */
  mejorSueldo?: number;
  /** Tope del convenio colectivo, si la persona lo sabe (art. 245). */
  topeConvenio?: number;
  /** Días de preaviso que le dieron (0 o ausente: ninguno). */
  diasPreavisoDados?: number;
  /** Si ya le pagaron los días trabajados del mes del despido. */
  diasDelMesPagados?: boolean;
  /** Si ya le pagaron el aguinaldo del semestre en curso (por ejemplo, al despedirlo). */
  aguinaldoPagado?: boolean;
  /** Días de vacaciones del año en curso que ya se tomó. */
  vacacionesTomadas?: number;
  /** Empresa con convenio que extiende el período de prueba (art. 92 bis): 8 o 12 meses. */
  mesesPrueba?: 6 | 8 | 12;
  /** Días de vacaciones por año que da el convenio, si son más que los de la ley (art. 150). */
  diasVacacionesConvenio?: number;
  /** Algo que agrava la indemnización (embarazo, matrimonio, tutela gremial, discriminación). */
  agravante?: Agravante;
}

/**
 * Situaciones que suman una indemnización especial. Se calcula aparte y no entra en el total:
 * depende de una presunción o de que se pruebe el motivo (criterio prudente de la ficha, punto 12).
 * Son excluyentes entre sí (art. 245 bis, último párrafo), por eso se elige una sola.
 */
export type Agravante =
  | { tipo: 'embarazo'; /** Fecha del parto, o la probable. */ fecha: Fecha; /** Lo avisó con certificado (art. 177). */ aviso: boolean }
  | { tipo: 'matrimonio'; /** Fecha del casamiento. */ fecha: Fecha; /** Lo avisó al empleador (art. 181). */ aviso: boolean }
  | { tipo: 'gremial'; /** Fin del mandato (si ya terminó, cuándo terminó). */ fecha: Fecha }
  | { tipo: 'discriminacion' };

export interface Agravado {
  rubro: Rubro;
  /** El total con la indemnización especial sumada. */
  totalCon: number;
  /** De qué depende cobrarla, en lenguaje llano. */
  condicion: string;
  /** true: la ley la presume o la da si se cumplen los requisitos; false: hay que probar el motivo. */
  presunta: boolean;
}

export interface Rubro {
  id: string;
  nombre: string;
  monto: number;
  /** Cómo se llegó al número, en lenguaje llano. */
  detalle: string;
  norma: string;
}

export interface Resultado {
  rubros: Rubro[];
  total: number;
  /** Lo que cobraría si fuera un despido sin causa (para comparar un acuerdo o una renuncia). */
  totalSinCausa?: number;
  regimen: 'ley-27742' | 'ley-27802';
  antiguedad: { anios: number; meses: number; dias: number; aniosIndemnizables: number };
  enPeriodoDePrueba: boolean;
  avisos: string[];
  /** Rubros que pueden corresponder pero la calculadora no suma (horas extra en negro, convenio…). */
  puedeCorresponderMas: string[];
  /** La indemnización especial, si se marcó un agravante y corresponde calcularla. Fuera del total. */
  agravado?: Agravado;
}

// --- Criterios a validar por Marco -------------------------------------------------------------

export const CRITERIOS = {
  /** Preaviso de 15 días en período de prueba para despidos del 9/7/2024 al 5/3/2026 (art. 231 b anterior). */
  preavisoEnPruebaAntes2026: true,
  /** Aguinaldo sobre la integración del mes: está en 4 de cada 10 planillas (depende de que se reclame). */
  sacSobreIntegracion: true,
  /** Aguinaldo sobre vacaciones no gozadas: está en 1 de 372 planillas, así que no se suma. */
  sacSobreVacaciones: false,
  /** El mínimo de un mes del art. 245 se calcula con la base ya topeada. */
  minimoConTope: true,
  /**
   * Agravantes con aguinaldo: el «año de remuneraciones» del art. 182 como 13 sueldos (12 más el
   * aguinaldo) y los salarios de la tutela gremial con su doceavo. Pendiente de validar por Marco.
   */
  aguinaldoEnAgravados: true,
} as const;

export interface Opciones {
  /**
   * Solo para validar el motor contra planillas de despidos anteriores al 9/7/2024: los rubros de
   * la liquidación y de la indemnización se calculaban igual (cambiaban las multas, que no se suman).
   */
  aceptarDespidosAnteriores?: boolean;
}

/** Última revisión de las reglas y los criterios (se muestra en la página). */
export const REVISADA: Fecha = '2026-12-07';

/** Desde esta fecha de despido rige el texto nuevo (Ley 27.802, B.O. 6/3/2026). */
export const VIGENCIA_27802: Fecha = '2026-03-06';
/** Desde esta fecha rige la Ley 27.742 (multas derogadas, prueba de 6 meses para relaciones nuevas). */
export const VIGENCIA_27742: Fecha = '2024-07-09';

// --- Fechas --------------------------------------------------------------------------------------

interface Dia {
  a: number;
  m: number; // 1..12
  d: number;
}

function leer(f: Fecha): Dia {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f);
  if (!m) throw new Error(`Fecha inválida: ${f}`);
  return { a: +m[1]!, m: +m[2]!, d: +m[3]! };
}
const ms = (x: Dia) => Date.UTC(x.a, x.m - 1, x.d);
const diasDelMes = (a: number, m: number) => new Date(Date.UTC(a, m, 0)).getUTCDate();
const max = (x: Dia, y: Dia) => (ms(x) >= ms(y) ? x : y);
const esUltimoDelMes = (x: Dia) => x.d === diasDelMes(x.a, x.m);

/**
 * Días entre dos fechas, contando las dos puntas, con meses de 30 días (como las planillas de
 * condena): el 31 cuenta como 30 y el último día de febrero como 30. Del 1/7 al 25/10 son 115.
 */
function dias360(desde: Dia, hasta: Dia): number {
  const d1 = Math.min(desde.d, 30);
  const d2 = esUltimoDelMes(hasta) ? 30 : Math.min(hasta.d, 30);
  return (hasta.a - desde.a) * 360 + (hasta.m - desde.m) * 30 + d2 - d1 + 1;
}

/** Años, meses y días completos entre dos fechas. */
function diferencia(desde: Dia, hasta: Dia): { anios: number; meses: number; dias: number } {
  let meses = (hasta.a - desde.a) * 12 + (hasta.m - desde.m);
  let dias = hasta.d - desde.d;
  if (dias < 0) {
    meses -= 1;
    const prev = hasta.m === 1 ? { a: hasta.a - 1, m: 12 } : { a: hasta.a, m: hasta.m - 1 };
    dias += diasDelMes(prev.a, prev.m);
  }
  return { anios: Math.floor(meses / 12), meses: meses % 12, dias };
}

const sumarDias = (f: Dia, n: number): Dia => {
  const x = new Date(ms(f) + n * 86_400_000);
  return { a: x.getUTCFullYear(), m: x.getUTCMonth() + 1, d: x.getUTCDate() };
};
const dentro = (x: Dia, desde: Dia, hasta: Dia) => ms(x) >= ms(desde) && ms(x) <= ms(hasta);
const ddmmaaaa = (x: Dia) => `${String(x.d).padStart(2, '0')}/${String(x.m).padStart(2, '0')}/${x.a}`;

/** Suma meses a una fecha (el día 31 cae en el último día del mes si hace falta). */
function sumarMeses(f: Dia, n: number): Dia {
  const total = f.a * 12 + (f.m - 1) + n;
  const a = Math.floor(total / 12);
  const m = (total % 12) + 1;
  return { a, m, d: Math.min(f.d, diasDelMes(a, m)) };
}

/** «5 años y 8 meses», «3 años, 3 meses y 2 días» (sin las partes en cero). */
function duracion(x: { anios: number; meses: number; dias: number }): string {
  const partes = [
    x.anios ? `${x.anios} ${x.anios === 1 ? 'año' : 'años'}` : '',
    x.meses ? `${x.meses} ${x.meses === 1 ? 'mes' : 'meses'}` : '',
    x.dias ? `${x.dias} ${x.dias === 1 ? 'día' : 'días'}` : '',
  ].filter(Boolean);
  return partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}` : partes[0] ?? '0 días';
}

/** «11 años, 6 meses y 18 días» entre dos fechas: la antigüedad que se muestra mientras se cargan. */
export function antiguedadEntre(desde: Fecha, hasta: Fecha): string {
  return duracion(diferencia(leer(desde), leer(hasta)));
}

const redondear = (x: number) => Math.round(x * 100) / 100;
export const pesos = (x: number) =>
  `$ ${x.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// --- Cálculo -------------------------------------------------------------------------------------

export function calcular(datos: DatosDespido, opciones: Opciones = {}): Resultado {
  const ingreso = leer(datos.ingreso);
  const egreso = leer(datos.egreso);
  if (ms(egreso) < ms(ingreso)) throw new Error('La fecha de despido es anterior a la de ingreso.');
  if (datos.egreso < VIGENCIA_27742 && !opciones.aceptarDespidosAnteriores) {
    throw new Error('Para despidos anteriores al 9/7/2024 regían otras reglas y multas: la calculadora no los cubre.');
  }

  const regimen = datos.egreso >= VIGENCIA_27802 ? 'ley-27802' : 'ley-27742';
  const sueldo = datos.sueldo;
  const mejorSueldo = datos.mejorSueldo ?? sueldo;
  const avisos: string[] = [];
  const puedeCorresponderMas: string[] = [];

  // Antigüedad (art. 18) y años indemnizables: uno por año o fracción mayor de tres meses (art. 245).
  // Se cuenta hasta la fecha del despido, como en las planillas: del 1/4 al 1/7 son 3 meses justos,
  // que no alcanzan para sumar un año.
  const ant = diferencia(ingreso, egreso);
  const fraccionMayorDe3 = ant.meses > 3 || (ant.meses === 3 && ant.dias > 0);
  const aniosIndemnizables = ant.anios + (fraccionMayorDe3 ? 1 : 0);

  // Período de prueba (art. 92 bis): 6 meses (o lo que extienda el convenio) para relaciones
  // iniciadas desde el 9/7/2024; 3 meses para las anteriores (Decreto 847/2024).
  const mesesPrueba = datos.ingreso >= VIGENCIA_27742 ? (datos.mesesPrueba ?? 6) : 3;
  const enPeriodoDePrueba = ms(egreso) < ms(sumarMeses(ingreso, mesesPrueba));

  const despido = datos.causa === 'sin_causa' || datos.causa === 'indirecto';
  const rubros: Rubro[] = [];

  // --- Liquidación final (corresponde siempre) ---

  // Días trabajados del mes del despido: sueldo ÷ 30 por cada día (el 31 cuenta como 30).
  if (!datos.diasDelMesPagados) {
    const dias = Math.min(30, dias360(max({ a: egreso.a, m: egreso.m, d: 1 }, ingreso), egreso));
    const completo = dias >= 30;
    rubros.push({
      id: 'dias-trabajados',
      nombre: 'Días trabajados del mes',
      monto: redondear(completo ? sueldo : (sueldo / 30) * dias),
      detalle: completo ? 'El mes completo.' : `${dias} ${dias === 1 ? 'día' : 'días'}, a sueldo ÷ 30 cada uno.`,
      norma: 'Arts. 103 y 128 LCT',
    });
  }

  // Vacaciones no gozadas proporcionales (arts. 150, 155 y 156): los días del año según la
  // antigüedad al 31/12, en proporción a lo trabajado en el año (sobre 360), redondeados a entero.
  const antAl31 = diferencia(ingreso, { a: egreso.a + 1, m: 1, d: 1 });
  const aniosAl31 = antAl31.anios + (antAl31.meses || antAl31.dias ? 0.001 : 0);
  const diasLey = aniosAl31 <= 5 ? 14 : aniosAl31 <= 10 ? 21 : aniosAl31 <= 20 ? 28 : 35;
  // El convenio puede dar más días, nunca menos.
  const diasVacaciones = Math.max(diasLey, Math.round(datos.diasVacacionesConvenio ?? 0));
  const trabajadosEnAnio = dias360(max({ a: egreso.a, m: 1, d: 1 }, ingreso), egreso);
  const diasVacProp = Math.round((diasVacaciones * trabajadosEnAnio) / 360);
  const diasVac = Math.max(0, diasVacProp - (datos.vacacionesTomadas ?? 0));
  const vacaciones = (sueldo / 25) * diasVac;
  if (diasVac > 0) {
    rubros.push({
      id: 'vacaciones',
      nombre: 'Vacaciones no gozadas',
      monto: redondear(vacaciones),
      detalle:
        `Te correspondían ${diasVacaciones} días por año${diasVacaciones > diasLey ? ' (por tu convenio)' : ''}; por lo trabajado este año, ${diasVacProp}` +
        (datos.vacacionesTomadas ? `, menos ${datos.vacacionesTomadas} que te tomaste: ${diasVac}` : '') +
        `, a sueldo ÷ 25 cada uno.`,
      norma: 'Arts. 150, 155 y 156 LCT',
    });
    if (CRITERIOS.sacSobreVacaciones) {
      rubros.push({
        id: 'sac-vacaciones',
        nombre: 'Aguinaldo sobre vacaciones no gozadas',
        monto: redondear(vacaciones / 12),
        detalle: 'Un doceavo de las vacaciones no gozadas.',
        norma: 'Art. 121 LCT (criterio jurisprudencial)',
      });
    }
  }

  // Aguinaldo proporcional del semestre (arts. 121 a 123): sueldo ÷ 360 por día del semestre.
  if (!datos.aguinaldoPagado) {
    const inicioSem: Dia = { a: egreso.a, m: egreso.m <= 6 ? 1 : 7, d: 1 };
    const trabajados = dias360(max(inicioSem, ingreso), egreso);
    rubros.push({
      id: 'sac',
      nombre: 'Aguinaldo proporcional',
      monto: redondear((sueldo / 360) * trabajados),
      detalle: `Medio sueldo por semestre: ${trabajados} de 180 días trabajados en este semestre.`,
      norma: 'Arts. 121 a 123 LCT',
    });
  }

  // --- Rubros del despido ---

  const conIndemnizacion = (d: DatosDespido): Rubro[] => {
    const salida: Rubro[] = [];

    // Indemnización por antigüedad (art. 245): no corresponde en período de prueba.
    if (!enPeriodoDePrueba) {
      let base = mejorSueldo;
      let detalleTope = '';
      if (d.topeConvenio && d.topeConvenio > 0 && mejorSueldo > d.topeConvenio) {
        const piso = mejorSueldo * 0.67;
        base = Math.max(d.topeConvenio, piso);
        detalleTope =
          base === piso
            ? ` Tu sueldo supera el tope del convenio, pero el tope no puede dejar la base por debajo del 67 % de tu sueldo: se toma ${pesos(piso)}.`
            : ` Tu sueldo supera el tope del convenio: se toma el tope, ${pesos(base)}.`;
      }
      const minimo = CRITERIOS.minimoConTope ? base : mejorSueldo;
      const monto = Math.max(base * aniosIndemnizables, minimo);
      salida.push({
        id: 'antiguedad',
        nombre: 'Indemnización por antigüedad',
        monto: redondear(monto),
        detalle:
          `${aniosIndemnizables} ${aniosIndemnizables === 1 ? 'sueldo' : 'sueldos'}: uno por cada año trabajado o fracción de más de 3 meses ` +
          `(trabajaste ${duracion(ant)}).` +
          detalleTope,
        norma: regimen === 'ley-27802' ? 'Art. 245 LCT (texto Ley 27.802)' : 'Art. 245 LCT',
      });
    }

    // Preaviso (arts. 231 y 232): 1 mes hasta 5 años de antigüedad, 2 meses si es mayor.
    let mesesPreaviso = 0;
    let diasPlazo = 0;
    if (enPeriodoDePrueba) {
      if (regimen === 'ley-27742' && CRITERIOS.preavisoEnPruebaAntes2026) diasPlazo = 15;
    } else {
      const masDe5 = ant.anios > 5 || (ant.anios === 5 && (ant.meses > 0 || ant.dias > 0));
      mesesPreaviso = masDe5 ? 2 : 1;
    }
    const dados = d.diasPreavisoDados ?? 0;
    let preaviso = 0;
    let detallePreaviso = '';
    if (mesesPreaviso) {
      const plazoDias = mesesPreaviso * 30;
      const faltan = Math.max(0, plazoDias - dados);
      preaviso = sueldo * mesesPreaviso * (faltan / plazoDias);
      detallePreaviso =
        `Te tenían que avisar con ${mesesPreaviso} ${mesesPreaviso === 1 ? 'mes' : 'meses'} de anticipación` +
        (dados ? `; te avisaron con ${dados} días, así que se paga lo que faltó.` : ' y no lo hicieron: se paga en dinero.');
    } else if (diasPlazo) {
      const faltan = Math.max(0, diasPlazo - dados);
      preaviso = (sueldo / 30) * faltan;
      detallePreaviso = `Estabas en período de prueba: el aviso era de 15 días (texto del art. 231 vigente hasta el 5/3/2026).`;
    }
    if (preaviso > 0) {
      salida.push({
        id: 'preaviso',
        nombre: 'Preaviso no dado',
        monto: redondear(preaviso),
        detalle: detallePreaviso,
        norma: regimen === 'ley-27802' ? 'Arts. 231 (texto Ley 27.802) y 232 LCT' : 'Arts. 231 y 232 LCT',
      });
      salida.push({
        id: 'sac-preaviso',
        nombre: 'Aguinaldo sobre el preaviso',
        monto: redondear(preaviso / 12),
        detalle: 'Un doceavo del preaviso.',
        norma: 'Art. 121 LCT (criterio jurisprudencial)',
      });
    }

    // Integración del mes de despido (art. 233): sin preaviso, fuera de prueba y si no fue el
    // último día del mes. Los días que faltan hasta el 30 (como en las planillas de condena).
    const faltan = 30 - (esUltimoDelMes(egreso) ? 30 : Math.min(egreso.d, 30));
    if (!enPeriodoDePrueba && !dados && faltan > 0) {
      const integracion = (sueldo / 30) * faltan;
      salida.push({
        id: 'integracion',
        nombre: 'Integración del mes de despido',
        monto: redondear(integracion),
        detalle: `Los ${faltan} ${faltan === 1 ? 'día que faltaba' : 'días que faltaban'} para terminar el mes, a sueldo ÷ 30.`,
        norma: 'Art. 233 LCT',
      });
      if (CRITERIOS.sacSobreIntegracion) {
        salida.push({
          id: 'sac-integracion',
          nombre: 'Aguinaldo sobre la integración',
          monto: redondear(integracion / 12),
          detalle: 'Un doceavo de la integración.',
          norma: 'Art. 121 LCT (criterio jurisprudencial)',
        });
      }
    }
    return salida;
  };

  const liquidacionFinal = rubros.reduce((s, r) => s + r.monto, 0);
  const rubrosDespido = conIndemnizacion(datos);
  const totalSinCausa = redondear(liquidacionFinal + rubrosDespido.reduce((s, r) => s + r.monto, 0));

  if (despido) {
    rubros.push(...rubrosDespido);
    if (enPeriodoDePrueba) {
      avisos.push(
        `Estabas en período de prueba (los primeros ${mesesPrueba} meses): no corresponde indemnización por antigüedad.` +
          ' Si no te registraron desde el primer día, el empleador pierde el período de prueba: consultalo.',
      );
    }
    if (datos.causa === 'indirecto') {
      avisos.push('En el despido indirecto se cobra lo mismo que en el despido sin causa, pero hay que probar que el empleador incumplió.');
    }
  } else if (datos.causa === 'con_causa') {
    avisos.push(
      `Con causa solo se cobra la liquidación final. Si la causa no está bien explicada por escrito o no es cierta, corresponde lo mismo que en un despido sin causa: ${pesos(totalSinCausa)}.`,
    );
  } else if (datos.causa === 'renuncia') {
    avisos.push('Con la renuncia solo se cobra la liquidación final. Si la renuncia fue forzada o encubre un despido, puede discutirse.');
  } else if (datos.causa === 'acuerdo') {
    avisos.push(
      `En un acuerdo la suma es la que se pacte, más la liquidación final. Como referencia, un despido sin causa daría ${pesos(totalSinCausa)}.`,
      'Para que valga, el acuerdo se firma ante escribano o ante la autoridad judicial o administrativa del trabajo (art. 241 LCT).',
    );
  }

  if (datos.egreso >= '2026-03-30' && datos.egreso <= '2026-04-23') {
    avisos.push('Entre el 30/3 y el 23/4/2026 rigió una medida cautelar sobre parte de la reforma laboral: conviene revisar tu caso.');
  }
  if (!despido) {
    puedeCorresponderMas.push('Un año de sueldo más si te despidieron por embarazo o por casarte (arts. 178 y 182), si lo habías avisado.');
  } else if (!datos.agravante) {
    puedeCorresponderMas.push(
      'Una indemnización especial si te despidieron por embarazo, por casarte, por discriminación o siendo delegado gremial: se suma en «Cambiar datos».',
    );
  }
  puedeCorresponderMas.push('Horas extra, comisiones o pagos en negro que no figuran en el recibo.', 'Rubros propios de tu convenio colectivo.');

  const total = redondear(rubros.reduce((s, r) => s + r.monto, 0));

  let agravado: Agravado | undefined;
  if (despido && datos.agravante) {
    const antiguedad = rubros.find((r) => r.id === 'antiguedad')?.monto ?? 0;
    const a = calcularAgravado(datos.agravante, { egreso, sueldo, mejorSueldo, antiguedad, enPeriodoDePrueba });
    if (typeof a === 'string') avisos.push(a);
    else agravado = { ...a, totalCon: redondear(total + a.rubro.monto) };
  }

  return {
    rubros,
    total,
    totalSinCausa: despido ? undefined : totalSinCausa,
    regimen,
    antiguedad: { ...ant, aniosIndemnizables },
    enPeriodoDePrueba,
    avisos,
    puedeCorresponderMas,
    agravado,
  };
}

// --- Indemnizaciones agravadas -------------------------------------------------------------------

/** La indemnización especial, o un texto que explica por qué no se calcula. */
function calcularAgravado(
  a: Agravante,
  x: { egreso: Dia; sueldo: number; mejorSueldo: number; antiguedad: number; enPeriodoDePrueba: boolean },
): Omit<Agravado, 'totalCon'> | string {
  const conAguinaldo = CRITERIOS.aguinaldoEnAgravados;

  if (a.tipo === 'embarazo' || a.tipo === 'matrimonio') {
    if (x.enPeriodoDePrueba) {
      return 'Estabas en período de prueba: la indemnización especial por embarazo o matrimonio puede reclamarse igual, pero es un punto discutido. Consultalo.';
    }
    const f = leer(a.fecha);
    const embarazo = a.tipo === 'embarazo';
    // Art. 178: 7 meses y medio antes o después del parto. Art. 181: 3 meses antes o 6 después del casamiento.
    const desde = embarazo ? sumarDias(sumarMeses(f, -7), -15) : sumarMeses(f, -3);
    const hasta = embarazo ? sumarDias(sumarMeses(f, 7), 15) : sumarMeses(f, 6);
    const enPlazo = dentro(x.egreso, desde, hasta);
    const plazo = embarazo ? 'de los 7 meses y medio anteriores o posteriores al parto' : 'de los 3 meses anteriores o los 6 posteriores al casamiento';
    const motivo = embarazo ? 'el embarazo o la maternidad' : 'el matrimonio';
    const condicion = !enPlazo
      ? `El despido fue fuera ${plazo}: la ley no presume el motivo, y habría que probar que fue por ${motivo}.`
      : a.aviso
        ? `Te despidieron dentro ${plazo} y lo habías avisado: la ley presume que el despido fue por eso (art. ${embarazo ? 178 : 181} LCT). El empleador puede intentar probar otro motivo.`
        : embarazo
          ? 'La presunción exige haber avisado el embarazo o el nacimiento con certificado médico (art. 177 LCT). Si el empleador lo sabía por otra vía, puede reclamarse igual, pero hay que probarlo.'
          : 'La presunción exige haber avisado el casamiento al empleador por un medio que deje constancia (art. 181 LCT). Si lo sabía por otra vía, puede reclamarse igual, pero hay que probarlo.';
    const meses = conAguinaldo ? 13 : 12;
    return {
      rubro: {
        id: 'agravado',
        nombre: embarazo ? 'Indemnización especial por embarazo o maternidad' : 'Indemnización especial por matrimonio',
        monto: redondear(x.mejorSueldo * meses),
        detalle:
          `Un año de sueldos (${conAguinaldo ? '12 más el aguinaldo' : '12'}) sobre ${pesos(x.mejorSueldo)}, ` +
          'además de la indemnización común. Sin tope de convenio.',
        norma: embarazo ? 'Arts. 177, 178 y 182 LCT' : 'Arts. 180, 181 y 182 LCT',
      },
      condicion,
      presunta: enPlazo && a.aviso,
    };
  }

  if (a.tipo === 'gremial') {
    // Art. 48 Ley 23.551: la protección dura el mandato y un año más. Art. 52: si despiden sin
    // excluir antes la tutela, se deben los sueldos de ese tiempo, además de la indemnización común.
    const fin = leer(a.fecha);
    const protegidoHasta = sumarMeses(fin, 12);
    if (ms(x.egreso) >= ms(protegidoHasta)) {
      return 'Pasó más de un año desde que terminó tu mandato: la protección gremial ya no regía al despido (art. 48 Ley 23.551).';
    }
    const dias = dias360(sumarDias(x.egreso, 1), protegidoHasta);
    const meses = Math.floor(dias / 30);
    const resto = dias % 30;
    const tiempo = duracion({ anios: 0, meses, dias: resto });
    return {
      rubro: {
        id: 'agravado',
        nombre: 'Sueldos por la protección gremial',
        monto: redondear((x.sueldo / 30) * dias * (conAguinaldo ? 13 / 12 : 1)),
        detalle:
          `Los sueldos de ${tiempo} que faltaban hasta el fin de tu protección (el mandato más un año, hasta el ${ddmmaaaa(protegidoHasta)})` +
          `${conAguinaldo ? ', con el aguinaldo' : ''}, además de la indemnización común.`,
        norma: 'Arts. 48 y 52 Ley 23.551',
      },
      condicion:
        'Corresponde si eras delegado o representante gremial, con la designación comunicada al empleador, y te despidieron sin que un juez excluyera antes la tutela. En lugar de esta suma podés pedir que te reinstalen.',
      presunta: true,
    };
  }

  // Art. 245 bis (Ley 27.742): la mitad de la indemnización por antigüedad; según la gravedad, hasta el 100 %.
  if (x.enPeriodoDePrueba || !x.antiguedad) {
    return 'En período de prueba no hay indemnización por antigüedad, así que el agravamiento por despido discriminatorio no tiene sobre qué calcularse. Puede haber otros reclamos (Ley 23.592): consultalo.';
  }
  return {
    rubro: {
      id: 'agravado',
      nombre: 'Agravamiento por despido discriminatorio',
      monto: redondear(x.antiguedad * 0.5),
      detalle: `La mitad de la indemnización por antigüedad. Según la gravedad, el juez puede subirla hasta el 100 %: ${pesos(x.antiguedad)}.`,
      norma: 'Art. 245 bis LCT (Ley 27.742)',
    },
    condicion:
      'Solo si una sentencia reconoce que el despido fue por discriminación: por etnia, nacionalidad, sexo, identidad de género, orientación sexual, religión, ideología u opinión política o gremial. La prueba está a cargo de quien la invoca.',
    presunta: false,
  };
}
