// Compara el motor de la calculadora de despido con planillas de condena reales.
//
// Las planillas tienen datos de personas y no están en el repositorio. De cada una se usa solo
// fecha de ingreso, fecha de egreso, remuneración y el monto de cada rubro, en un JSON aparte:
//   [{ "ingreso": "2018-03-01", "egreso": "2024-09-20", "rem": 1200000,
//      "rubros": { "antiguedad": 8400000, "preaviso": 2400000, ... } }]
//
// Uso: npx tsx scripts/validar-planillas.ts /ruta/a/doradas.json [--detalle]

import { readFileSync } from 'node:fs';
import { calcular } from '../src/lib/despido/calculo';

interface Planilla {
  ingreso: string;
  egreso: string;
  rem: number;
  rubros: Record<string, number | string>;
}

const RUBRO_DEL_MOTOR: Record<string, string> = {
  dias_mes: 'dias-trabajados',
  vacaciones: 'vacaciones',
  sac: 'sac',
  integracion: 'integracion',
  sac_integracion: 'sac-integracion',
  antiguedad: 'antiguedad',
  preaviso: 'preaviso',
  sac_preaviso: 'sac-preaviso',
};

const ruta = process.argv[2];
if (!ruta) throw new Error('Falta la ruta del JSON de planillas.');
const detalle = process.argv.includes('--detalle');
const planillas = JSON.parse(readFileSync(ruta, 'utf8')) as Planilla[];

const cuenta: Record<string, { iguales: number; cerca: number; distintos: number; ausentes: number }> = {};
const diferencias: string[] = [];

for (const [n, p] of planillas.entries()) {
  let r;
  try {
    r = calcular(
      { ingreso: p.ingreso, egreso: p.egreso, causa: 'sin_causa', sueldo: p.rem },
      { aceptarDespidosAnteriores: true },
    );
  } catch {
    continue;
  }
  // Vacaciones: además del monto (que a veces es una diferencia por pagos a cuenta), se comparan
  // los días: los del año según antigüedad y los proporcionales (fórmula «21/360*295»).
  const f = typeof p.rubros.vac_formula === 'string' ? /(\d+)\s*\/\s*360\s*\*\s*(\d+)/.exec(p.rubros.vac_formula) : null;
  const vac = r.rubros.find((x) => x.id === 'vacaciones');
  if (f && vac) {
    const m = /correspondían (\d+) días por año; por lo trabajado este año, (\d+)/.exec(vac.detalle);
    const c = (cuenta['vacaciones (días)'] ??= { iguales: 0, cerca: 0, distintos: 0, ausentes: 0 });
    const esperados = Math.round((+f[1]! * +f[2]!) / 360);
    if (m && +m[1]! === +f[1]! && +m[2]! === esperados) c.iguales++;
    else {
      c.distintos++;
      diferencias.push(`#${n} vacaciones (días): planilla ${f[0]} = ${esperados}, motor ${m?.[1]} por año y ${m?.[2]} (${p.ingreso} → ${p.egreso})`);
    }
  }
  for (const [clave, id] of Object.entries(RUBRO_DEL_MOTOR)) {
    const esperado = p.rubros[clave];
    if (typeof esperado !== 'number') continue;
    const c = (cuenta[clave] ??= { iguales: 0, cerca: 0, distintos: 0, ausentes: 0 });
    const obtenido = r.rubros.find((x) => x.id === id)?.monto;
    if (obtenido === undefined) {
      c.ausentes++;
      diferencias.push(`#${n} ${clave}: la planilla tiene ${esperado}, el motor no lo calcula (${p.ingreso} → ${p.egreso})`);
    } else if (Math.abs(obtenido - esperado) <= 1) {
      c.iguales++;
    } else if (Math.abs(obtenido - esperado) / esperado <= 0.01) {
      c.cerca++;
    } else {
      c.distintos++;
      diferencias.push(
        `#${n} ${clave}: planilla ${esperado}, motor ${obtenido} (${p.ingreso} → ${p.egreso}, rem ${p.rem})` +
          (clave === 'vacaciones' && p.rubros.vac_formula ? ` [${p.rubros.vac_formula}]` : ''),
      );
    }
  }
}

console.log(`Planillas: ${planillas.length}\n`);
console.log('rubro              iguales  ±1 %  distintos  sin calcular');
for (const [clave, c] of Object.entries(cuenta)) {
  const total = c.iguales + c.cerca + c.distintos + c.ausentes;
  console.log(
    `${clave.padEnd(18)} ${String(c.iguales).padStart(7)} ${String(c.cerca).padStart(5)} ${String(c.distintos).padStart(10)} ${String(c.ausentes).padStart(13)}` +
      `   (${Math.round(((c.iguales + c.cerca) / total) * 100)} % de ${total})`,
  );
}
if (detalle) console.log('\n' + diferencias.join('\n'));
