// /api/cal-slots
// Devuelve los próximos N slots disponibles del Cal.com Event Type configurado.
// Usado por BookingPreview en home/Contacto para mostrar disponibilidad inline.
//
// ENV vars:
//   CALCOM_API_KEY            — server-only (NO prefix VITE_!)
//   CALCOM_EVENT_TYPE_ID      — id numérico del event type (ej. 5559524)
//
// Cache en memoria del servicio (corre siempre prendido en la VPS):
//   - hasta 5 min: responde lo guardado sin consultar a Cal.com;
//   - de 5 a 15 min: responde lo guardado y lo refresca en segundo plano;
//   - errores de Cal.com se guardan 1 min, para no martillarlo si se cae.
// Los slots arrancan 30 min después de "ahora", así que 15 min de atraso
// nunca muestran un turno ya pasado.

const HORIZON_DAYS = 14; // Cuánto adelante miramos
const SLOTS_TO_RETURN = 3;
const TIMEZONE = 'America/Argentina/Buenos_Aires';

type Slot = { time: string };

function setCorsHeaders(req: any, res: any) {
  const origin = req.headers?.origin || '';
  const allowed = new Set([
    'https://www.marcorossi.com.ar',
    'https://marcorossi.com.ar',
  ]);
  const isLocalhost = /^https?:\/\/localhost(:\d+)?$/.test(origin);
  if (allowed.has(origin) || isLocalhost) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

// Cal.com v2 devuelve { status: "success", data: { "YYYY-MM-DD": [{ start: "ISO" }, ...] } }
// Traducimos a { time: ISO } para mantener estable el contrato con el frontend.
function extractSlotsFromResponse(data: any): Slot[] {
  const root = data?.data ?? {};
  if (!root || typeof root !== 'object') return [];

  const out: Slot[] = [];
  const dates = Object.keys(root).sort();
  for (const date of dates) {
    const day = root[date];
    if (!Array.isArray(day)) continue;
    for (const s of day) {
      const iso = typeof s === 'string' ? s : s?.start ?? s?.time;
      if (iso) out.push({ time: iso });
      if (out.length >= SLOTS_TO_RETURN) return out;
    }
  }
  return out;
}

const FRESCO_MS = 5 * 60_000;
const VIEJO_MS = 15 * 60_000;
const ERROR_MS = 60_000;
const TIMEOUT_MS = 6_000;

type Respuesta = { ok: boolean; slots: Slot[]; error?: string };

let guardado: { valor: Respuesta; en: number; vence: number } | null = null;
let enCurso: Promise<Respuesta> | null = null;

async function consultarCalcom(apiKey: string, eventTypeId: number): Promise<Respuesta> {
  const now = new Date();
  // Buffer de 30 min para no mostrar slots "que ya casi pasaron".
  const startTime = new Date(now.getTime() + 30 * 60 * 1000).toISOString();
  const endTime = new Date(now.getTime() + HORIZON_DAYS * 24 * 60 * 60 * 1000).toISOString();

  const url = new URL('https://api.cal.com/v2/slots');
  url.searchParams.set('eventTypeId', String(eventTypeId));
  url.searchParams.set('start', startTime);
  url.searchParams.set('end', endTime);
  url.searchParams.set('timeZone', TIMEZONE);

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const resp = await fetch(url.toString(), {
      signal: ctrl.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        // Cal.com v2 exige header con la versión que querés consumir.
        // 2024-09-04 es la versión actual de /v2/slots (curl example oficial).
        'cal-api-version': '2024-09-04',
      },
    });
    if (!resp.ok) {
      const errBody = await resp.text();
      console.error(`[cal-slots] Cal.com API ${resp.status}:`, errBody.slice(0, 500));
      // Array vacío en lugar de error: el frontend esconde el preview.
      return { ok: false, slots: [], error: `cal.com ${resp.status}` };
    }
    return { ok: true, slots: extractSlotsFromResponse(await resp.json()) };
  } catch (e: any) {
    console.error('[cal-slots] Exception:', e?.message || e);
    return { ok: false, slots: [], error: 'fetch failed' };
  } finally {
    clearTimeout(timer);
  }
}

/** Una sola consulta a Cal.com a la vez, aunque lleguen muchas visitas juntas. */
function refrescar(apiKey: string, eventTypeId: number): Promise<Respuesta> {
  enCurso ??= consultarCalcom(apiKey, eventTypeId)
    .then((valor) => {
      const en = Date.now();
      guardado = { valor, en, vence: en + (valor.ok ? FRESCO_MS : ERROR_MS) };
      return valor;
    })
    .finally(() => {
      enCurso = null;
    });
  return enCurso;
}

export default async function handler(req: any, res: any) {
  setCorsHeaders(req, res);

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  const apiKey = process.env.CALCOM_API_KEY?.trim();
  const eventTypeId = parseInt(process.env.CALCOM_EVENT_TYPE_ID?.trim() || '', 10);

  if (!apiKey || !eventTypeId || isNaN(eventTypeId)) {
    console.error('[cal-slots] Missing CALCOM_API_KEY or CALCOM_EVENT_TYPE_ID');
    return res.status(500).json({ ok: false, error: 'Cal.com no configurado' });
  }

  const ahora = Date.now();
  let valor: Respuesta;
  if (guardado && ahora < guardado.vence) {
    valor = guardado.valor;
  } else if (guardado?.valor.ok && ahora - guardado.en < VIEJO_MS) {
    valor = guardado.valor;
    void refrescar(apiKey, eventTypeId);
  } else {
    valor = await refrescar(apiKey, eventTypeId);
  }

  res.setHeader('Cache-Control', 'public, max-age=60');
  return res.status(200).json(valor);
}
