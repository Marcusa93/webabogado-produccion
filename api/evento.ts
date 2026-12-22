// /api/evento
// Contador de uso sin cookies (src/lib/uso.ts): el navegador manda el nombre del
// evento y un detalle corto, y acá solo queda una línea en el log
// («[evento] uso sellar_modo chat»). El vigía (vigia/registros.ts) las suma para
// el resumen de la semana. No se guarda la IP ni nada de la persona.

import { ipDe, limitador } from '../server/registroInformes';

const EVENTOS = new Set(['sellar_modo', 'consulta_prueba', 'guia_a_sellar', 'guia_ia_abrir', 'guia_ia_copiar', 'guia_a_curso', 'link_compu', 'mail_informe', 'extension', 'pregunta', 'contacto', 'despido', 'a_sellar', 'opinion', 'recepcion']);
const DETALLE = /^[a-z0-9-]{0,60}$/;

// Generoso para una persona (abre y cierra la herramienta varias veces), corto para un script.
const limite = limitador(60, 3_000);

function leer(body: unknown): { e?: unknown; d?: unknown } {
  if (typeof body === 'string') {
    try {
      return JSON.parse(body);
    } catch {
      return {};
    }
  }
  return body && typeof body === 'object' ? (body as { e?: unknown; d?: unknown }) : {};
}

export default function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  const { e, d = '' } = leer(req.body);
  if (typeof e !== 'string' || !EVENTOS.has(e) || typeof d !== 'string' || !DETALLE.test(d)) {
    return res.status(400).json({ ok: false, error: 'Evento inválido' });
  }
  if (!limite(ipDe(req))) console.log(`[evento] uso ${e}${d ? ` ${d}` : ''}`);
  return res.status(204).end();
}
