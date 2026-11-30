// `vigia bot`: servicio que escucha comandos en Telegram (marcorossi-vigia-bot.service).
// Solo responde al chat del estudio (TELEGRAM_CHAT_ID); a cualquier otro lo ignora.

import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { DIR_ESTADO, esc, fechaCorta, hace, leerEstado, pedir } from './base';
import { revisarAgenda, revisarCertificados, revisarIntegridad, revisarVps, revisarWeb } from './chequeos';
import { armarResumen } from './resumen';
import { avisar, credenciales, llamar } from './telegram';

const OFFSET = join(DIR_ESTADO, 'bot-offset');
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

const COMANDOS = [
  { command: 'estado', description: 'Cómo está la web ahora' },
  { command: 'turnos', description: 'Turnos de hoy y mañana' },
  { command: 'semana', description: 'Números de esta semana' },
  { command: 'ayuda', description: 'Qué hace el vigía' },
];

export async function estadoAhora(): Promise<string> {
  const [web, agenda, cert] = await Promise.all([revisarWeb(), revisarAgenda(), revisarCertificados()]);
  const integridad = revisarIntegridad();
  const vps = revisarVps();
  const estado = leerEstado();
  const errores24h = (estado?.ultimosErrores ?? []).filter((e) => Date.now() - e.en < 86_400_000);
  const todoBien = web.ok && !web.lenta && agenda.ok && !agenda.sinTurnos && cert.ok && integridad.ok && vps.ok && !errores24h.length;
  const marca = (ok: boolean) => (ok ? '✅' : '⚠️');
  return [
    `${todoBien ? '🟢 <b>Todo en orden</b>' : '🟠 <b>Hay algo para mirar</b>'} · ${fechaCorta(Date.now())}`,
    '',
    `${marca(web.ok && !web.lenta)} Web: ${esc(web.detalle)}`,
    `${marca(!errores24h.length)} Formulario, reservas y mails: ${errores24h.length ? `${errores24h.length} fallas en 24 h (última: ${esc(errores24h.at(-1)!.categoria)})` : 'sin fallas en 24 h'}`,
    `${marca(agenda.ok && !agenda.sinTurnos)} Agenda: ${esc(agenda.detalle)}`,
    `${marca(cert.ok)} HTTPS: ${esc(cert.detalle)}`,
    `${marca(integridad.ok)} Archivos: ${esc(integridad.detalle)}`,
    `${marca(vps.ok && !vps.reinicio)} VPS: ${esc(vps.detalle)}`,
    '',
    `<i>Última revisión automática: ${estado?.ultimaRevision ? hace(estado.ultimaRevision) : 'todavía ninguna'}.</i>`,
  ].join('\n');
}

export async function turnos(): Promise<string> {
  const key = process.env.CALCOM_API_KEY?.trim();
  if (!key) return 'Falta CALCOM_API_KEY en la VPS.';
  const ahora = new Date();
  const url = new URL('https://api.cal.com/v2/bookings');
  url.searchParams.set('status', 'upcoming');
  url.searchParams.set('afterStart', ahora.toISOString());
  url.searchParams.set('beforeEnd', new Date(ahora.getTime() + 48 * 3_600_000).toISOString());
  url.searchParams.set('sortStart', 'asc');
  const r = await pedir(url.toString(), {
    headers: { Authorization: `Bearer ${key}`, 'cal-api-version': '2026-02-25', 'User-Agent': 'marcorossi-vigia' },
    timeoutMs: 15_000,
  });
  if (!r.ok) return `No pude leer Cal.com (${r.status || r.error}).`;
  const lista: any[] = JSON.parse(r.texto).data ?? [];
  if (!lista.length) return '📅 No hay turnos en las próximas 48 horas.';
  const lineas = lista
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
    .map((b) => {
      const quien = b.attendees?.[0]?.name || b.bookingFieldsResponses?.name || 'sin nombre';
      return `· ${fechaCorta(Date.parse(b.start))} · <b>${esc(quien)}</b> · ${esc(b.eventType?.slug || b.title || '')}`;
    });
  return `📅 <b>Turnos de las próximas 48 h</b> (${lista.length})\n${lineas.join('\n')}`;
}

const AYUDA =
  '🛡️ <b>Vigía de marcorossi.com.ar</b>\n' +
  'Revisa la web cada 2 minutos y te avisa solo si algo se rompe (y cuando vuelve): web caída o lenta, formulario, reservas, mails, agenda sin turnos, certificado, archivos cambiados sin deploy, ingresos nuevos a la VPS.\n\n' +
  '/estado · cómo está todo ahora\n/turnos · turnos de hoy y mañana\n/semana · números de esta semana\n\n' +
  'Los lunes a las 9 llega el resumen de la semana anterior.';

async function responder(texto: string): Promise<string> {
  const comando = texto.trim().split(/[\s@]/)[0].toLowerCase();
  switch (comando) {
    case '/estado':
      return estadoAhora();
    case '/turnos':
      return turnos();
    case '/semana':
      return armarResumen({ semanaActual: true, completo: false });
    case '/start':
    case '/ayuda':
    case '/help':
      return AYUDA;
    default:
      return '';
  }
}

export async function bot(): Promise<never> {
  const { chat } = credenciales();
  try {
    await llamar('setMyCommands', { commands: COMANDOS, scope: { type: 'chat', chat_id: Number(chat) } });
  } catch (e: any) {
    console.error('[vigia-bot] setMyCommands:', e?.message || e);
  }
  let offset = 0;
  try {
    offset = Number(readFileSync(OFFSET, 'utf8')) || 0;
  } catch {
    /* primera vez */
  }
  console.log('[vigia-bot] escuchando comandos');
  for (;;) {
    let updates: any[] = [];
    try {
      updates = await llamar('getUpdates', { offset, timeout: 50, allowed_updates: ['message'] }, 65_000);
    } catch (e: any) {
      console.error('[vigia-bot] getUpdates:', e?.message || e);
      await esperar(String(e?.message).includes('409') ? 30_000 : 5_000);
      continue;
    }
    for (const u of updates) {
      offset = u.update_id + 1;
      const msg = u.message;
      if (!msg?.text || String(msg.chat?.id) !== chat) continue;
      try {
        const respuesta = await responder(msg.text);
        if (respuesta) await avisar(respuesta);
      } catch (e: any) {
        console.error('[vigia-bot] comando:', e?.message || e);
        await avisar(`No pude responder ese comando: ${esc(String(e?.message || e)).slice(0, 200)}`);
      }
    }
    if (updates.length) {
      writeFileSync(`${OFFSET}.tmp`, String(offset));
      renameSync(`${OFFSET}.tmp`, OFFSET);
    }
  }
}
