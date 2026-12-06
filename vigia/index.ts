// Vigía de marcorossi.com.ar: corre en la VPS y avisa por Telegram.
//
//   node vigia.mjs chequeo   revisa todo y avisa si algo cambió (timer cada 2 min)
//   node vigia.mjs resumen   manda el resumen de la semana anterior (timer, lunes 9:00)
//   node vigia.mjs viernes   manda lo que va de la semana, de lunes a viernes (timer, viernes 18:00)
//   node vigia.mjs bot       escucha /estado, /turnos, /semana (servicio siempre prendido)
//   node vigia.mjs semana    imprime el resumen de esta semana (para probar, no manda nada)
//   node vigia.mjs estado    imprime lo mismo que /estado (no manda nada)
//   node vigia.mjs turnos    imprime lo mismo que /turnos (no manda nada)
//
// Se compila con `npm run build:vigia` y lo publica `npm run deploy:vps`.
// Instalación de los servicios: deploy/marcorossi-vigia-*.{service,timer,path}.

import { bot, estadoAhora, turnos } from './bot';
import { chequeo } from './chequeo';
import { armarResumen } from './resumen';
import { avisar } from './telegram';

const comando = process.argv[2];

async function main(): Promise<void> {
  switch (comando) {
    case 'chequeo':
      return chequeo();
    case 'resumen':
      await avisar(await armarResumen({ semanaActual: false, completo: true }));
      return;
    case 'viernes':
      await avisar(await armarResumen({ semanaActual: true, completo: false, viernes: true }));
      return;
    case 'semana':
      console.log(await armarResumen({ semanaActual: true, completo: process.argv.includes('--completo') }));
      return;
    case 'estado':
      console.log(await estadoAhora());
      return;
    case 'turnos':
      console.log(await turnos());
      return;
    case 'bot':
      await bot();
      return;
    default:
      console.error('Uso: vigia.mjs chequeo | resumen | viernes | bot | semana [--completo] | estado | turnos');
      process.exit(2);
  }
}

main().catch((e) => {
  console.error('[vigia]', e?.stack || e);
  process.exit(1);
});
