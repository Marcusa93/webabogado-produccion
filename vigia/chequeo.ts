// `vigia chequeo`: corre cada 2 minutos (marcorossi-vigia-chequeo.timer).
// Revisa todo, actualiza los contadores de la semana y avisa por Telegram solo
// cuando algo cambia: cuando se rompe y cuando vuelve.

import {
  type Estado,
  type Revision,
  duracion,
  esc,
  escribirLatido,
  estadoNuevo,
  guardarEstado,
  leerEstado,
  fechaCorta,
} from './base';
import { revisarAgenda, revisarCertificados, revisarIntegridad, revisarVps, revisarWeb } from './chequeos';
import { leerAccesos, leerJournal, nombresDeClaves, procesarJournal, redDe, sembrarIngresosConocidos } from './registros';
import { avisar } from './telegram';

const HORA = 3_600_000;

/**
 * Máquina de estados de una revisión: avisa cuando falla `umbral` veces
 * seguidas y cuando vuelve; mientras sigue fallando, recuerda cada `recordar`.
 */
async function evaluar(
  estado: Estado,
  id: string,
  ok: boolean,
  textos: { falla: string; vuelve?: string; umbral?: number; recordar?: number },
): Promise<void> {
  const ahora = Date.now();
  const r: Revision = (estado.revisiones[id] ??= { ok: true, desde: ahora, seguidos: 0, avisado: false });
  if (ok) {
    if (r.avisado && textos.vuelve) await avisar(`${textos.vuelve}\n<i>Estuvo así ${duracion(ahora - r.desde)}.</i>`);
    if (!r.ok) Object.assign(r, { ok: true, desde: ahora });
    Object.assign(r, { seguidos: 0, avisado: false, detalle: undefined });
    return;
  }
  if (r.ok) Object.assign(r, { ok: false, desde: ahora, seguidos: 0 });
  r.seguidos++;
  r.detalle = textos.falla;
  const toca =
    (!r.avisado && r.seguidos >= (textos.umbral ?? 2)) ||
    (r.avisado && textos.recordar && ahora - (r.ultimoAviso ?? 0) >= textos.recordar);
  if (toca) {
    const sigue = r.avisado ? `\n<i>Sigue así desde hace ${duracion(ahora - r.desde)}.</i>` : '';
    if (await avisar(textos.falla + sigue)) Object.assign(r, { avisado: true, ultimoAviso: ahora });
  }
}

/** Aviso suelto con freno: la misma clave como mucho una vez cada `cadaMs`. */
async function avisarConFreno(estado: Estado, clave: string, texto: string, cadaMs: number): Promise<void> {
  const ahora = Date.now();
  if (ahora - (estado.avisos[clave] ?? 0) < cadaMs) return;
  if (await avisar(texto)) estado.avisos[clave] = ahora;
}

export async function chequeo(): Promise<void> {
  const previo = leerEstado();
  const estado = previo ?? estadoNuevo();
  const primeraVez = !previo;
  if (primeraVez) sembrarIngresosConocidos(estado);

  // 1) Registros: journal (formulario, reservas, errores, SSH) y accesos de Caddy.
  const novedades = procesarJournal(estado, leerJournal(estado));
  const accesos = leerAccesos(estado);

  // 2) Revisiones en vivo, en paralelo.
  const [web, agenda, certificados] = await Promise.all([revisarWeb(), revisarAgenda(), revisarCertificados()]);
  const integridad = revisarIntegridad();
  const vps = revisarVps();

  // 3) Alertas por cambio de estado.
  await evaluar(estado, 'web', web.ok, {
    falla: `🔴 <b>La web no anda bien</b>\n${esc(web.detalle)}.`,
    vuelve: '✅ <b>La web volvió a responder.</b>',
    recordar: HORA,
  });
  await evaluar(estado, 'lenta', !web.lenta, {
    falla: `🐢 <b>La web está lenta</b>: ${esc(web.detalle)} (lo normal es menos de 1 s).`,
    vuelve: '✅ La web volvió a su velocidad normal.',
    umbral: 3,
  });
  await evaluar(estado, 'agenda', agenda.ok, {
    falla: `🔴 <b>Los horarios de Cal.com no cargan</b> en la web: ${esc(agenda.detalle)}. La gente no ve turnos para reservar.`,
    vuelve: '✅ Los horarios de Cal.com volvieron a cargar.',
    umbral: 3,
    recordar: 6 * HORA,
  });
  await evaluar(estado, 'turnos', !agenda.sinTurnos, {
    falla: '📅 <b>La agenda no tiene turnos libres en los próximos 7 días.</b> Si no es a propósito, revisá la disponibilidad en Cal.com.',
    vuelve: '✅ La agenda volvió a tener turnos libres esta semana.',
    umbral: 1,
    recordar: 24 * HORA,
  });
  await evaluar(estado, 'certificado', certificados.ok, {
    falla: `🔐 <b>Problema con el certificado HTTPS</b>: ${esc(certificados.detalle)}. Caddy lo renueva solo; si llega a vencer, el navegador marca el sitio como inseguro.`,
    vuelve: '✅ El certificado HTTPS se renovó.',
    umbral: 1,
    recordar: 24 * HORA,
  });
  await evaluar(estado, 'integridad', integridad.ok, {
    falla:
      `🚨 <b>Cambiaron archivos de la web sin un deploy</b>\n${integridad.cambios.slice(0, 8).map(esc).join('\n')}` +
      (integridad.cambios.length > 8 ? `\n… y ${integridad.cambios.length - 8} más` : '') +
      '\nSi nadie publicó, puede ser una intrusión: revisar la VPS.',
    vuelve: '✅ Los archivos de la web volvieron a coincidir con el último deploy.',
    recordar: 6 * HORA,
  });
  await evaluar(estado, 'vps', vps.ok, {
    falla: `⚠️ <b>La VPS necesita atención</b>: ${esc(vps.detalle)}.`,
    vuelve: '✅ La VPS volvió a estar en orden.',
    recordar: 12 * HORA,
  });
  if (vps.reinicio) {
    await avisarConFreno(estado, 'reinicio', '🔄 Hay actualizaciones de seguridad que esperan un <b>reinicio de la VPS</b>. Conviene hacerlo de noche.', 7 * 24 * HORA);
  }

  // 4) Errores del formulario, reservas, mails y Telegram (agrupados por categoría).
  const porCategoria = new Map<string, string[]>();
  for (const e of novedades.errores) porCategoria.set(e.categoria, [...(porCategoria.get(e.categoria) ?? []), e.linea]);
  for (const [categoria, lineas] of porCategoria) {
    estado.ultimosErrores.push({ en: Date.now(), categoria, linea: lineas.at(-1)!.slice(0, 300) });
    await avisarConFreno(
      estado,
      `error:${categoria}`,
      `⚠️ <b>Falla en ${esc(categoria)}</b> (${lineas.length} ${lineas.length === 1 ? 'vez' : 'veces'})\n<code>${esc(lineas.at(-1)!.slice(0, 300))}</code>`,
      30 * 60_000,
    );
  }
  if (novedades.recordatoriosFallidos) {
    await avisarConFreno(estado, 'recordatorios', '⚠️ <b>Falló el envío de recordatorios de turnos</b> de esta hora. Revisar Cal.com y Telegram.', 3 * HORA);
  }
  if (accesos.errores5xx >= 5) {
    await avisarConFreno(estado, '5xx', `⚠️ <b>${accesos.errores5xx} errores del servidor</b> en los últimos minutos.`, HORA);
  }

  // 5) Seguridad: ingresos por SSH nuevos y bloqueos de la política de contenido.
  const claves = nombresDeClaves();
  for (const i of novedades.ingresosSsh) {
    const nombre = claves[i.huella];
    const clave = `${i.huella || i.metodo}|${redDe(i.ip)}`;
    if (i.metodo === 'password') {
      await avisar(`🚨 <b>Alguien entró a la VPS con contraseña</b> como <code>${esc(i.usuario)}</code> desde <code>${esc(i.ip)}</code> (${fechaCorta(i.ms)}). Si no fue alguien del equipo, cambiar la contraseña ya.`);
    } else if (!nombre) {
      await avisar(`🚨 <b>Ingreso a la VPS con una clave desconocida</b> como <code>${esc(i.usuario)}</code> desde <code>${esc(i.ip)}</code> (${fechaCorta(i.ms)}). Huella: <code>${esc(i.huella)}</code>`);
    } else if (!estado.sshVistos[clave] && !primeraVez) {
      await avisar(`🔑 Ingreso a la VPS desde un lugar nuevo: clave <b>${esc(nombre)}</b>, usuario <code>${esc(i.usuario)}</code>, IP <code>${esc(i.ip)}</code> (${fechaCorta(i.ms)}).`);
    }
    estado.sshVistos[clave] = Date.now();
  }
  for (const [clave, visto] of Object.entries(estado.sshVistos)) if (Date.now() - visto > 60 * 24 * HORA) delete estado.sshVistos[clave];

  const scripts = novedades.csp.filter((c) => c.directiva.startsWith('script'));
  if (scripts.length) {
    await avisarConFreno(
      estado,
      'csp-script',
      `🛡️ La política de seguridad <b>bloqueó un script</b> en la web: <code>${esc(scripts[0].bloqueado)}</code>. Si es un servicio que agregamos a propósito, hay que sumarlo a la CSP; si no, alguien intentó inyectar código.`,
      6 * HORA,
    );
  }

  estado.ultimaRevision = Date.now();
  guardarEstado(estado);
  escribirLatido();

  if (primeraVez) {
    await avisar(
      '🛡️ <b>Vigía de marcorossi.com.ar activado.</b>\n' +
        'Te aviso acá si la web se cae o anda lenta, si fallan el formulario, las reservas o los mails, si la agenda se queda sin turnos, si cambian archivos sin un deploy o si alguien entra a la VPS desde un lugar nuevo.\n' +
        'Los lunes a las 9 te mando el resumen de la semana.\n\n' +
        'Comandos: /estado · /turnos · /semana',
    );
  }
}
