// /api/recepcion/audio
// Audio de la recepción (/contanos-tu-caso): el navegador manda el archivo crudo y MR System (ingesta-web) lo guarda
// en privado y lo pasa a texto. La persona revisa el texto antes de enviarlo; acá no queda nada.
//
// POST cuerpo = audio (webm, mp4 u ogg, hasta 6 MB), encabezado x-recepcion = token → { ok, texto, segundos }

import { ipDe, limitador } from '../server/registroInformes';
import { idDeToken } from '../server/recepcionToken';

const limite = limitador(20, 200); // por hora: 20 audios por IP, 200 en total

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  const url = process.env.MR_SYSTEM_INGEST_URL?.trim() ?? '';
  const secreto = process.env.MR_SYSTEM_INGEST_SECRET?.trim() ?? '';
  if (!url || !secreto) return res.status(503).json({ ok: false, error: 'La recepción no está disponible ahora. Escribinos por WhatsApp.' });
  const id = idDeToken(req.headers['x-recepcion'], secreto);
  if (!id) return res.status(401).json({ ok: false, error: 'Actualizá la página y dejá tus datos de nuevo.' });
  const audio = req.body as Buffer | undefined;
  if (!audio?.length) return res.status(400).json({ ok: false, error: 'El audio llegó vacío. Grabalo de nuevo.' });
  if (limite(ipDe(req))) return res.status(429).json({ ok: false, error: 'Recibimos muchos audios seguidos. Seguí por escrito.' });

  try {
    const form = new FormData();
    form.append('id', id);
    form.append('audio', new Blob([new Uint8Array(audio)], { type: String(req.headers['content-type'] ?? '') }), 'audio');
    const r = await fetch(url, { method: 'POST', headers: { 'x-ingesta-secret': secreto }, body: form, signal: AbortSignal.timeout(90_000) });
    const j: any = await r.json().catch(() => ({}));
    if (r.ok && j?.ok) return res.status(200).json({ ok: true, texto: String(j.texto ?? ''), segundos: j.segundos ?? null });
    console.error(`[recepcion] audio: HTTP ${r.status}`);
    const conocido = r.status >= 400 && r.status < 500 && r.status !== 401 && typeof j?.error === 'string';
    return res.status(conocido ? r.status : 502).json({ ok: false, error: conocido ? j.error : 'No pudimos procesar el audio. Probá de nuevo o contalo por escrito.' });
  } catch (e) {
    console.error('[recepcion] audio:', e instanceof Error ? e.message : e);
    return res.status(502).json({ ok: false, error: 'No pudimos procesar el audio. Probá de nuevo o contalo por escrito.' });
  }
}
