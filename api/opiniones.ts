// /api/opiniones
// Opiniones sobre el estudio. Se guardan en MR System (ingesta-web, tabla opiniones_estudio) y Marco decide en
// Contenidos › Resultados cuáles se publican. En la web sale solo lo publicado que la persona autorizó, con el
// nombre de pila y la inicial del apellido.
//
// GET  → { ok, total, promedio, opiniones: [{ nombre, estrellas, texto, fecha, origen }] }  (10 min en memoria)
// POST { estrellas, nombre, texto?, contacto?, autoriza_publicar?, origen?, website? } → { ok }
//   website es el campo trampa para bots. Avisa por Telegram aunque MR System no responda.
//
// ENV: MR_SYSTEM_INGEST_URL / MR_SYSTEM_INGEST_SECRET, TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID.

import { ipDe, limitador, registro } from '../server/registroInformes';
import { sendTelegramMessage, tgEscape } from '../src/lib/telegram.js';

const limite = limitador(3, 40);
const CACHE_MS = 10 * 60_000;
let cache: { hasta: number; datos: unknown } | null = null;

const ORIGENES = new Set(['web', 'presencial', 'herramienta', 'consulta', 'curso', 'otro']);
const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

async function publicadas(res: any) {
  if (cache && cache.hasta > Date.now()) return res.status(200).json(cache.datos);
  const r = await registro({ tipo: 'opiniones_publicadas' });
  if (r.status !== 200 || !r.datos?.ok) {
    // Sin MR System: la sección no se muestra (y se reintenta en el próximo pedido).
    return res.status(200).json(cache?.datos ?? { ok: true, total: 0, promedio: null, opiniones: [] });
  }
  cache = { hasta: Date.now() + CACHE_MS, datos: r.datos };
  return res.status(200).json(r.datos);
}

async function nueva(req: any, res: any) {
  const b = req.body ?? {};
  if (texto(b.website, 200)) return res.status(200).json({ ok: true }); // bot
  const estrellas = Number(b.estrellas);
  const nombre = texto(b.nombre, 120);
  const cuerpo = texto(b.texto, 2000);
  const contacto = texto(b.contacto, 200);
  const autoriza = b.autoriza_publicar === true;
  const origen = ORIGENES.has(String(b.origen)) ? String(b.origen) : 'web';
  if (!Number.isInteger(estrellas) || estrellas < 1 || estrellas > 5) return res.status(400).json({ ok: false, error: 'Elegí de 1 a 5 estrellas.' });
  if (nombre.length < 2) return res.status(400).json({ ok: false, error: 'Falta tu nombre.' });
  if (limite(ipDe(req))) return res.status(429).json({ ok: false, error: 'Ya recibimos tu opinión. Gracias.' });

  const r = await registro({ tipo: 'opinion', estrellas, nombre, texto: cuerpo, contacto, autoriza_publicar: autoriza, origen });
  const ok = r.status === 200 && r.datos?.ok === true;
  console.log(`[opiniones] ${estrellas}★ ${origen} ${ok ? 'cargada' : `SIN CARGAR (${r.status})`}`);

  const tg = await sendTelegramMessage(
    [
      `<b>Opinión nueva: ${'★'.repeat(estrellas)}${'☆'.repeat(5 - estrellas)}</b>`,
      `${tgEscape(nombre)}${contacto ? ` · ${tgEscape(contacto)}` : ''} · desde ${tgEscape(origen)}`,
      autoriza ? 'Autoriza publicarla en la web.' : 'No autoriza publicarla.',
      cuerpo ? `\n<i>${tgEscape(cuerpo.length > 800 ? `${cuerpo.slice(0, 800)}…` : cuerpo)}</i>` : '',
      ok ? '\nPublicar u ocultar: MR System › Contenidos › Resultados.' : '\nNo se pudo guardar en MR System.',
    ].filter(Boolean).join('\n'),
  );
  if (!ok && !tg.ok) return res.status(502).json({ ok: false, error: 'No se pudo enviar. Probá de nuevo en un rato.' });
  return res.status(200).json({ ok: true });
}

export default async function handler(req: any, res: any) {
  if (req.method === 'GET') {
    res.setHeader('Cache-Control', 'public, max-age=300');
    return publicadas(res);
  }
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'POST') return nueva(req, res);
  return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
}
