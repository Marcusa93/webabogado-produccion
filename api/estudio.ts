// /api/estudio
// «Mandar al estudio» desde la extensión «Sellá tu prueba»: la persona, si quiere, manda el paquete sellado y deja
// una consulta (o pide un acta notarial). Es lo único de la extensión que sube contenido, y solo con su OK.
//
// POST { paso: 'subida', sha256, bytes }
//   Pide a MR System (ingesta-web, tipo prueba_subida) una dirección firmada para subir el .zip directo al
//   almacenamiento del estudio (no pasa por este servidor). → { ok, ruta, url }
// POST { paso: 'consulta', nombre, telefono?, email?, mensaje, motivo: 'consulta' | 'acta', numero?, sha256?, ruta?, bytes? }
//   Crea la consulta en MR System con el paquete adjunto (ingesta-web, tipo prueba_consulta) y avisa por Telegram.
//   → { ok }
//
// ENV: MR_SYSTEM_INGEST_URL / MR_SYSTEM_INGEST_SECRET, TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID.

import { HUELLA } from '../server/sellos';
import { NUMERO, ipDe, limitador, registro } from '../server/registroInformes';
import { sendTelegramMessage, tgEscape } from '../src/lib/telegram.js';

export const MAX_PAQUETE = 50 * 1024 * 1024;
// Topes por hora: por IP y en total. La subida es lo caro (hasta 50 MB cada una): 4 por IP y 30 en total.
const limites = { subida: limitador(4, 30), consulta: limitador(5, 60) };

const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const emailValido = (v: string) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? v.toLowerCase() : '');

async function subida(req: any, res: any) {
  const sha256 = texto(req.body?.sha256, 64).toLowerCase();
  const bytes = Number(req.body?.bytes);
  if (!HUELLA.test(sha256) || !Number.isInteger(bytes) || bytes < 1) return res.status(400).json({ ok: false, error: 'Datos inválidos' });
  if (bytes > MAX_PAQUETE) return res.status(413).json({ ok: false, error: 'El paquete supera los 50 MB.' });
  if (limites.subida(ipDe(req))) return res.status(429).json({ ok: false, error: 'Demasiados envíos seguidos. Probá en un rato.' });
  const r = await registro({ tipo: 'prueba_subida', sha256, bytes });
  if (r.status !== 200 || !r.datos?.ok || typeof r.datos.url !== 'string') {
    console.log(`[estudio] subida sin dirección (${r.status})`);
    return res.status(502).json({ ok: false, error: 'No se pudo preparar el envío. Probá de nuevo.' });
  }
  return res.status(200).json({ ok: true, ruta: r.datos.ruta, url: r.datos.url });
}

async function consulta(req: any, res: any) {
  const b = req.body ?? {};
  const nombre = texto(b.nombre, 120);
  const telefono = texto(b.telefono, 40);
  const email = emailValido(texto(b.email, 200));
  const mensaje = texto(b.mensaje, 4000);
  const motivo = b.motivo === 'acta' ? 'acta' : 'consulta';
  const numero = NUMERO.test(texto(b.numero, 40).toUpperCase()) ? texto(b.numero, 40).toUpperCase() : undefined;
  const sha256 = HUELLA.test(texto(b.sha256, 64).toLowerCase()) ? texto(b.sha256, 64).toLowerCase() : undefined;
  const ruta = /^pruebas-extension\/[\w./-]+\.zip$/.test(texto(b.ruta, 300)) && !texto(b.ruta, 300).includes('..') ? texto(b.ruta, 300) : undefined;
  const bytes = Number.isInteger(b.bytes) && b.bytes > 0 && b.bytes <= MAX_PAQUETE ? b.bytes : undefined;
  if (!nombre || !mensaje) return res.status(400).json({ ok: false, error: 'Falta tu nombre o qué pasó.' });
  if (!telefono && !email) return res.status(400).json({ ok: false, error: 'Dejá un teléfono o un mail para que te contactemos.' });
  if (limites.consulta(ipDe(req))) return res.status(429).json({ ok: false, error: 'Demasiados envíos seguidos. Probá en un rato.' });

  const r = await registro({
    tipo: 'prueba_consulta',
    nombre,
    telefono,
    ...(email ? { email } : {}),
    mensaje,
    motivo,
    ...(numero ? { numero } : {}),
    ...(sha256 ? { sha256 } : {}),
    ...(ruta ? { ruta } : {}),
    ...(bytes ? { bytes } : {}),
    atribucion: { fuente: 'extension', utm_source: 'extension', boton: motivo === 'acta' ? 'acta-notarial' : 'mandar-al-estudio' },
  });
  const ok = r.status === 200 && r.datos?.ok === true;
  console.log(`[estudio] ${motivo} ${ok ? 'cargada' : `SIN CARGAR (${r.status})`}${ruta ? ' con paquete' : ''}`);

  const tg = await sendTelegramMessage(
    [
      motivo === 'acta' ? '<b>Pedido de acta notarial (extensión)</b>' : '<b>Prueba sellada desde la extensión</b>',
      '',
      `<b>${tgEscape(nombre)}</b>`,
      [telefono && tgEscape(telefono), email && tgEscape(email)].filter(Boolean).join(' · '),
      numero ? `Informe ${tgEscape(numero)}` : '',
      ruta ? `Paquete adjunto (${Math.ceil((bytes ?? 0) / 1024 / 1024)} MB)` : 'Sin paquete adjunto',
      '',
      `<i>${tgEscape(mensaje.length > 600 ? `${mensaje.slice(0, 600)}…` : mensaje)}</i>`,
      ok ? '' : '\nNo se pudo cargar en MR System: contactar a mano.',
    ]
      .filter((l, i, a) => l !== '' || a[i - 1] !== '')
      .join('\n'),
  );
  if (!ok && !tg.ok) return res.status(502).json({ ok: false, error: 'No se pudo enviar. Escribinos por WhatsApp.' });
  return res.status(200).json({ ok: true });
}

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  if (req.body?.paso === 'subida') return subida(req, res);
  if (req.body?.paso === 'consulta') return consulta(req, res);
  return res.status(400).json({ ok: false, error: 'Paso inválido' });
}
