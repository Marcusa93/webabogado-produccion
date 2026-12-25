// /api/recepcion
// Recepción conversacional de la web (19/12/2026). Desde el 25/12/2026 pide nombre y WhatsApp antes de empezar, y el
// caso se puede contar por escrito o por audio (api/recepcion-audio.ts).
//
// POST { accion: 'inicio', nombre, telefono, acepta: true, atribucion? } → { ok, token, codigo }
// POST { accion: 'descartar_audio', token } → { ok }
// POST { token, mensajes: [{ role: 'user'|'assistant', content }], con_audio? } → { ok, respuesta, completo }
//
// La IA del estudio (MR System, edge function `agentes`, action recepcion) escucha y ordena los hechos; ingesta-web
// guarda cada paso (tabla recepciones_web), así las conversaciones cortadas a la mitad también quedan. Al completarse
// se avisa por Telegram. La IA no da asesoramiento: un abogado lee el caso antes de contactar.
//
// ENV: MR_SYSTEM_INGEST_URL / MR_SYSTEM_INGEST_SECRET (la URL de agentes se deriva de la de ingesta-web),
//      TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID.

import { ipDe, limitador } from '../server/registroInformes';
import { crearToken, idDeToken } from '../server/recepcionToken';
import { resumenAtribucion, type AtribucionMrSystem } from '../src/lib/mrSystem.js';
import { sendTelegramMessage, tgEscape } from '../src/lib/telegram.js';

const limite = limitador(40, 600); // por hora: 40 mensajes por IP, 600 en total
const limiteInicio = limitador(10, 150); // por hora: 10 personas por IP, 150 en total

type Mensaje = { role: 'user' | 'assistant'; content: string };

function leerMensajes(v: unknown): Mensaje[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .slice(-24)
    .map((m) => ({ role: m.role, content: String(m.content).slice(0, 4000) }));
}

const SIN_SERVICIO = 'La recepción no está disponible ahora. Escribinos por WhatsApp al +54 9 381 300-7791.';

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  const b = req.body ?? {};
  const ingesta = process.env.MR_SYSTEM_INGEST_URL?.trim() ?? '';
  const secreto = process.env.MR_SYSTEM_INGEST_SECRET?.trim() ?? '';
  if (!ingesta || !secreto) return res.status(503).json({ ok: false, error: SIN_SERVICIO });

  const pedir = async (url: string, cuerpo: unknown, ms: number): Promise<{ status: number; datos: any }> => {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-ingesta-secret': secreto },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(ms),
    });
    return { status: r.status, datos: await r.json().catch(() => ({})) };
  };
  const falla = (que: string, e: unknown) => console.error(`[recepcion] ${que}:`, e instanceof Error ? e.message : e);

  if (b.accion === 'inicio') {
    // Campo trampa para robots: una persona no lo ve.
    if (typeof b.website === 'string' && b.website.trim()) return res.status(400).json({ ok: false, error: 'No pudimos empezar.' });
    if (limiteInicio(ipDe(req))) return res.status(429).json({ ok: false, error: 'Recibimos muchos pedidos seguidos. Escribinos por WhatsApp al +54 9 381 300-7791.' });
    try {
      const r = await pedir(ingesta, { tipo: 'recepcion_inicio', nombre: b.nombre, telefono: b.telefono, acepta: b.acepta === true, atribucion: b.atribucion }, 15_000);
      if (r.status === 400) return res.status(400).json({ ok: false, error: String(r.datos?.error ?? 'Revisá tus datos.') });
      if (!r.datos?.ok || !r.datos.id) throw new Error(`HTTP ${r.status}`);
      return res.status(200).json({ ok: true, token: crearToken(r.datos.id, secreto), codigo: r.datos.codigo });
    } catch (e) {
      falla('inicio', e);
      return res.status(502).json({ ok: false, error: SIN_SERVICIO });
    }
  }

  const id = idDeToken(b.token, secreto);
  if (!id) return res.status(401).json({ ok: false, error: 'Actualizá la página y dejá tus datos de nuevo.' });

  if (b.accion === 'descartar_audio') {
    try {
      const r = await pedir(ingesta, { tipo: 'recepcion_audio_descartar', id }, 15_000);
      return res.status(r.datos?.ok ? 200 : 502).json({ ok: r.datos?.ok === true });
    } catch (e) {
      falla('descartar audio', e); // si no se pudo, el mantenimiento lo borra a las 24 h
      return res.status(502).json({ ok: false });
    }
  }

  const mensajes = leerMensajes(b.mensajes);
  if (!mensajes.length || mensajes[mensajes.length - 1]!.role !== 'user') return res.status(400).json({ ok: false, error: 'Falta tu mensaje.' });
  if (limite(ipDe(req))) {
    return res.status(429).json({ ok: false, error: 'Recibimos muchos mensajes seguidos. Escribinos por WhatsApp al +54 9 381 300-7791.' });
  }

  // Primero se guarda lo que contó: si la IA falla o la persona se va, la consulta ya está en MR System.
  let persona: { nombre: string; telefono: string };
  try {
    const g = await pedir(ingesta, { tipo: 'recepcion_turno', id, mensajes, con_audio: b.con_audio === true }, 20_000);
    if (!g.datos?.ok) throw new Error(`HTTP ${g.status}`);
    persona = { nombre: String(g.datos.nombre), telefono: String(g.datos.telefono) }; // lo guardado, no lo que diga el navegador
  } catch (e) {
    falla('guardar', e);
    return res.status(502).json({ ok: false, error: 'No pudimos guardar tu mensaje. Probá de nuevo o escribinos por WhatsApp.' });
  }

  let r: any;
  try {
    const resp = await pedir(ingesta.replace(/ingesta-web\/?$/, 'agentes'), { action: 'recepcion', mensajes, contacto: persona }, 50_000);
    r = resp.datos;
    if (!r?.ok) throw new Error(r?.error || `HTTP ${resp.status}`);
  } catch (e) {
    falla('agentes', e);
    return res.status(502).json({ ok: false, guardado: true, error: 'Lo que contaste quedó guardado, pero se cortó la respuesta. Probá de nuevo o escribinos por WhatsApp.' });
  }

  const respuesta = String(r.respuesta ?? '');
  const d = r.datos ?? {};
  const cierre = {
    tipo: 'recepcion_turno', id, mensajes: [...mensajes, { role: 'assistant', content: respuesta }],
    datos: { area: d.area, resumen: d.resumen, urgente: d.urgente === true }, completo: r.completo === true,
  };
  let cargada: any = null;
  for (let i = 0; i < 2 && !cargada; i++) {
    try {
      const g = await pedir(ingesta, cierre, 20_000);
      if (!g.datos?.ok) throw new Error(`HTTP ${g.status}`);
      cargada = g.datos;
    } catch (e) { falla('guardar respuesta', e); }
  }

  if (cargada?.completada) {
    const atribucion = b.atribucion && typeof b.atribucion === 'object' ? (b.atribucion as AtribucionMrSystem) : undefined;
    console.log(`[recepcion] completa ${d.area ?? ''}${d.urgente ? ' urgente' : ''} ${resumenAtribucion(atribucion)}`);
    console.log(`[evento] uso recepcion completa-${d.urgente ? 'urgente' : 'normal'}`);
    await sendTelegramMessage([
      `<b>${d.urgente ? 'URGENTE · ' : ''}Consulta nueva por la recepción de la web</b>`,
      `${tgEscape(persona.nombre)} · ${tgEscape(persona.telefono)} (sin confirmar) · ${tgEscape(String(d.area ?? ''))}`,
      `\n<i>${tgEscape(String(d.resumen ?? '').slice(0, 900))}</i>`,
      '\nYa está en MR System › Consultas.',
    ].join('\n')).catch(() => null);
  }
  // Si no se pudo cerrar, no se le dice «ya está»: con el próximo mensaje se vuelve a intentar.
  return res.status(200).json({ ok: true, respuesta, completo: r.completo === true && cargada !== null });
}
