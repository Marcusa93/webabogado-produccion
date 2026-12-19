// /api/recepcion
// Recepción conversacional de la web (19/12/2026): la persona cuenta su caso en /contanos-tu-caso y la IA del estudio
// (MR System, edge function `agentes`, action recepcion) la escucha, ordena los hechos y pide nombre y WhatsApp.
// Cuando la conversación está completa, la consulta se carga en MR System por ingesta-web (tipo contacto, con
// teléfono y sin mail) y se avisa por Telegram. La IA no da asesoramiento: un abogado lee el caso antes de contactar.
//
// POST { mensajes: [{ role: 'user'|'assistant', content }], atribucion?, website? }
//   → { ok, respuesta, completo }  (los datos de la persona no vuelven al navegador)
//
// ENV: MR_SYSTEM_INGEST_URL / MR_SYSTEM_INGEST_SECRET (la URL de agentes se deriva de la de ingesta-web),
//      TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID.

import { ipDe, limitador } from '../server/registroInformes';
import { enviarAMrSystem, resumenAtribucion, type AtribucionMrSystem } from '../src/lib/mrSystem.js';
import { sendTelegramMessage, tgEscape } from '../src/lib/telegram.js';

const limite = limitador(40, 600); // por hora: 40 mensajes por IP, 600 en total
const yaCargadas = new Map<string, number>(); // huella de la conversación → hora (evita cargarla dos veces)

type Mensaje = { role: 'user' | 'assistant'; content: string };

function leerMensajes(v: unknown): Mensaje[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .slice(-24)
    .map((m) => ({ role: m.role, content: String(m.content).slice(0, 2000) }));
}

function huella(ms: Mensaje[]): string {
  return ms.filter((m) => m.role === 'user').slice(0, 2).map((m) => m.content.slice(0, 120)).join('|');
}

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  const b = req.body ?? {};
  if (typeof b.website === 'string' && b.website.trim()) return res.status(200).json({ ok: true, respuesta: 'Gracias.', completo: false });
  const mensajes = leerMensajes(b.mensajes);
  if (!mensajes.length || mensajes[mensajes.length - 1]!.role !== 'user') return res.status(400).json({ ok: false, error: 'Falta tu mensaje.' });
  if (limite(ipDe(req))) {
    return res.status(429).json({ ok: false, error: 'Recibimos muchos mensajes seguidos. Escribinos por WhatsApp al +54 9 381 300-7791.' });
  }

  const ingesta = process.env.MR_SYSTEM_INGEST_URL?.trim() ?? '';
  const secret = process.env.MR_SYSTEM_INGEST_SECRET?.trim() ?? '';
  if (!ingesta || !secret) return res.status(503).json({ ok: false, error: 'La recepción no está disponible ahora. Escribinos por WhatsApp.' });

  let r: any;
  try {
    const resp = await fetch(ingesta.replace(/ingesta-web\/?$/, 'agentes'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-ingesta-secret': secret },
      body: JSON.stringify({ action: 'recepcion', mensajes }),
      signal: AbortSignal.timeout(50_000),
    });
    r = await resp.json().catch(() => ({}));
    if (!resp.ok || !r?.ok) throw new Error(r?.error || `HTTP ${resp.status}`);
  } catch (e) {
    console.error('[recepcion] agentes:', e instanceof Error ? e.message : e);
    return res.status(502).json({ ok: false, error: 'Se cortó la conexión. Probá de nuevo o escribinos por WhatsApp.' });
  }

  const completo = r.completo === true;
  if (completo) {
    const clave = huella(mensajes);
    if (!yaCargadas.has(clave)) {
      yaCargadas.set(clave, Date.now());
      const d = r.datos ?? {};
      const conversacion = mensajes.map((m) => `${m.role === 'user' ? 'Persona' : 'Recepción'}: ${m.content}`).join('\n');
      const atribucion = (b.atribucion && typeof b.atribucion === 'object') ? (b.atribucion as AtribucionMrSystem) : undefined;
      const carga = await enviarAMrSystem({
        tipo: 'contacto',
        nombre: String(d.nombre ?? '').slice(0, 120),
        email: '',
        telefono: String(d.telefono ?? '').slice(0, 40),
        mensaje: [
          'Contó su caso en la recepción conversacional de la web (IA).',
          `Área: ${d.area ?? 'sin definir'}${d.urgente ? ' · URGENTE' : ''}`,
          '', 'Resumen:', String(d.resumen ?? ''), '', 'Conversación:', conversacion,
        ].join('\n').slice(0, 3900),
        atribucion,
      });
      console.log(`[recepcion] completa ${d.area ?? ''}${d.urgente ? ' urgente' : ''} ${carga.ok ? `cargada ${carga.accion}` : `SIN CARGAR (${carga.error})`} ${resumenAtribucion(atribucion)}`);
      console.log(`[evento] uso recepcion completa-${d.urgente ? 'urgente' : 'normal'}`);
      await sendTelegramMessage([
        `<b>${d.urgente ? 'URGENTE · ' : ''}Consulta nueva por la recepción de la web</b>`,
        `${tgEscape(String(d.nombre ?? ''))} · ${tgEscape(String(d.telefono ?? ''))} · ${tgEscape(String(d.area ?? ''))}`,
        `\n<i>${tgEscape(String(d.resumen ?? '').slice(0, 900))}</i>`,
        carga.ok ? '\nYa está en MR System › Consultas.' : '\nNo se pudo cargar en MR System: cargala a mano.',
      ].join('\n')).catch(() => null);
    }
  }
  return res.status(200).json({ ok: true, respuesta: String(r.respuesta ?? ''), completo });
}
