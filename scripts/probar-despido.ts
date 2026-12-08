// Casos de prueba de la calculadora de despido (src/lib/despido/calculo.ts).
//   npm run probar:despido                                  la tabla de casos (corre antes de cada deploy)
//   npx tsx --tsconfig tsconfig.app.json scripts/probar-despido.ts --md   en markdown, para la ficha
// Cada caso guarda en `referencia` el total que daba el motor cuando se armó: si un cambio lo mueve
// un centavo, el script falla y frena el deploy. Cuando Marco valide un caso, su total va en
// `esperado`. Si el cambio es buscado, se actualiza la referencia a mano y se dice por qué.

import { calcular, type DatosDespido } from '../src/lib/despido/calculo';

interface Caso {
  n: number;
  titulo: string;
  datos: DatosDespido;
  /** Total que validó Marco (pendiente hasta que lo revise). */
  esperado?: number;
  /** Total que da el motor hoy (7/12/2026): frena cualquier cambio que no se haya buscado. */
  referencia: number;
}

export const CASOS: Caso[] = [
  { n: 1, titulo: 'Sin causa, 5 años y 7 meses, sin preaviso, mitad de mes', datos: { ingreso: '2021-03-01', egreso: '2026-10-15', causa: 'sin_causa', sueldo: 1_200_000 }, referencia: 12_216_000 },
  { n: 2, titulo: 'El mismo, despedido el último día del mes', datos: { ingreso: '2021-03-01', egreso: '2026-10-31', causa: 'sin_causa', sueldo: 1_200_000 }, referencia: 12_264_000 },
  { n: 3, titulo: 'Sin causa, 4 años y 2 meses (la fracción no suma un año)', datos: { ingreso: '2022-08-01', egreso: '2026-10-10', causa: 'sin_causa', sueldo: 950_000 }, referencia: 6_513_833.34 },
  { n: 4, titulo: 'Sin causa, 3 años, 3 meses y 1 día (la fracción suma un año)', datos: { ingreso: '2023-06-01', egreso: '2026-09-02', causa: 'sin_causa', sueldo: 950_000 }, referencia: 6_358_666.67 },
  { n: 5, titulo: 'Período de prueba con la ley nueva (3 meses y medio)', datos: { ingreso: '2026-08-01', egreso: '2026-11-20', causa: 'sin_causa', sueldo: 800_000 }, referencia: 905_777.77 },
  { n: 6, titulo: 'Período de prueba antes de la ley nueva (15 días de preaviso)', datos: { ingreso: '2025-10-01', egreso: '2026-01-15', causa: 'sin_causa', sueldo: 800_000 }, referencia: 898_666.66 },
  { n: 7, titulo: 'Sueldo alto con tope de convenio (rige el piso del 67 %)', datos: { ingreso: '2016-04-01', egreso: '2026-11-12', causa: 'sin_causa', sueldo: 6_000_000, topeConvenio: 3_500_000 }, referencia: 71_480_000 },
  { n: 8, titulo: 'Preaviso completo dado (2 meses), despido a fin de mes', datos: { ingreso: '2020-01-10', egreso: '2026-11-30', causa: 'sin_causa', sueldo: 1_500_000, diasPreavisoDados: 60 }, referencia: 13_765_000 },
  { n: 9, titulo: 'Renuncia, 2 años y 10 meses', datos: { ingreso: '2024-02-01', egreso: '2026-12-04', causa: 'renuncia', sueldo: 1_100_000 }, referencia: 1_189_222.23 },
  { n: 10, titulo: 'Mutuo acuerdo (compara con un despido sin causa)', datos: { ingreso: '2019-03-15', egreso: '2026-11-27', causa: 'acuerdo', sueldo: 1_300_000 }, referencia: 2_688_833.33 },
  { n: 11, titulo: 'Sin causa antes de la ley nueva (noviembre de 2025)', datos: { ingreso: '2019-05-20', egreso: '2025-11-14', causa: 'sin_causa', sueldo: 900_000 }, referencia: 10_173_000 },
  { n: 12, titulo: 'Con causa (solo liquidación final; muestra lo que daría sin causa)', datos: { ingreso: '2022-02-01', egreso: '2026-11-18', causa: 'con_causa', sueldo: 1_000_000 }, referencia: 1_463_333.33 },
  { n: 13, titulo: 'Sin causa, con horas extra: mejor sueldo mayor al último', datos: { ingreso: '2018-07-01', egreso: '2026-06-20', causa: 'sin_causa', sueldo: 1_400_000, mejorSueldo: 1_650_000 }, referencia: 18_893_333.33 },
  { n: 14, titulo: 'Sin causa, 3 años y 3 meses justos (la fracción no suma un año)', datos: { ingreso: '2023-06-01', egreso: '2026-09-01', causa: 'sin_causa', sueldo: 950_000 }, referencia: 5_408_666.67 },
  { n: 15, titulo: 'Despido el 27 de febrero: días e integración sobre 30', datos: { ingreso: '2022-05-02', egreso: '2026-02-27', causa: 'sin_causa', sueldo: 1_000_000 }, referencia: 6_329_999.99 },
];

const md = process.argv.includes('--md');
const fmt = (x: number) => x.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
let fallas = 0;

for (const c of CASOS) {
  const r = calcular(c.datos);
  const d = c.datos;
  if (md) {
    console.log(`\n### Caso ${c.n}. ${c.titulo}\n`);
    console.log(
      `Ingreso ${d.ingreso.split('-').reverse().join('/')} · egreso ${d.egreso.split('-').reverse().join('/')} · sueldo $ ${fmt(d.sueldo)}` +
        (d.mejorSueldo ? ` · mejor sueldo del año $ ${fmt(d.mejorSueldo)}` : '') +
        (d.topeConvenio ? ` · tope $ ${fmt(d.topeConvenio)}` : '') +
        (d.diasPreavisoDados ? ` · preaviso dado ${d.diasPreavisoDados} días` : '') +
        ` · régimen ${r.regimen === 'ley-27802' ? 'Ley 27.802' : 'Ley 27.742'}\n`,
    );
    console.log('| Rubro | Monto | Cómo se calculó |\n|---|---:|---|');
    for (const x of r.rubros) console.log(`| ${x.nombre} | $ ${fmt(x.monto)} | ${x.detalle} |`);
    console.log(`| **Total** | **$ ${fmt(r.total)}** | |`);
    if (r.totalSinCausa !== undefined) console.log(`\nSi fuera un despido sin causa: $ ${fmt(r.totalSinCausa)}.`);
    for (const a of r.avisos) console.log(`\n> ${a}`);
    console.log(`\nTotal validado por Marco: ${c.esperado !== undefined ? `$ ${fmt(c.esperado)}` : '________'}`);
  } else {
    const cambio = Math.abs(c.referencia - r.total) >= 0.01;
    const ok = cambio
      ? `CAMBIÓ (antes $ ${fmt(c.referencia)})`
      : c.esperado === undefined
        ? 'sin validar'
        : Math.abs(c.esperado - r.total) < 0.01
          ? 'validado'
          : 'NO DA LO VALIDADO';
    if (cambio || ok === 'NO DA LO VALIDADO') fallas++;
    console.log(`${String(c.n).padStart(2)}. ${c.titulo.padEnd(72)} $ ${fmt(r.total).padStart(16)}  ${ok}`);
  }
}
// Indemnizaciones agravadas (fuera del total): el monto de cada una sobre el caso 1.
const BASE = CASOS[0]!.datos;
const AGRAVADOS: { titulo: string; datos: DatosDespido; referencia: number }[] = [
  { titulo: 'Embarazo avisado, parto dentro del plazo', datos: { ...BASE, agravante: { tipo: 'embarazo', fecha: '2026-12-20', aviso: true } }, referencia: 15_600_000 },
  { titulo: 'Casamiento avisado, dentro del plazo', datos: { ...BASE, agravante: { tipo: 'matrimonio', fecha: '2026-06-01', aviso: true } }, referencia: 15_600_000 },
  { titulo: 'Delegado gremial, mandato hasta el 30/4/2027', datos: { ...BASE, agravante: { tipo: 'gremial', fecha: '2027-04-30' } }, referencia: 24_050_000 },
  { titulo: 'Despido discriminatorio', datos: { ...BASE, agravante: { tipo: 'discriminacion' } }, referencia: 3_600_000 },
];
if (!md) {
  console.log('\nIndemnizaciones agravadas (aparte del total):');
  for (const a of AGRAVADOS) {
    const monto = calcular(a.datos).agravado?.rubro.monto ?? 0;
    const cambio = Math.abs(a.referencia - monto) >= 0.01;
    if (cambio) fallas++;
    console.log(`    ${a.titulo.padEnd(72)} $ ${fmt(monto).padStart(16)}  ${cambio ? `CAMBIÓ (antes $ ${fmt(a.referencia)})` : 'igual'}`);
  }
}

if (fallas) {
  console.error(`\n${fallas} caso(s) cambiaron o no dan lo validado. Si el cambio es buscado, actualizá la referencia.`);
  process.exit(1);
}
