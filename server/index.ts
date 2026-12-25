// Servidor de las funciones de api/ en la VPS.
//
// Caddy sirve el sitio estático (dist/) y manda /api/* acá. Este archivo
// adapta Node puro a la forma que esperan los handlers (estilo Express):
//   req.body (JSON / form ya parseado), req.query,
//   res.status(n).json(obj) / .send(x) / .end().
// cal-webhook exporta config.api.bodyParser = false: a ese no se le lee el
// body, lo lee él mismo del stream (necesita el texto crudo para la firma).
//
// Se compila a un solo archivo con `npm run build:server` y corre como
// servicio systemd (deploy/marcorossi-web.service).

import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import calSlots from '../api/cal-slots';
import captura from '../api/captura';
import calWebhook, { config as calWebhookConfig } from '../api/cal-webhook';
import contact from '../api/contact';
import cronTelegramReminders from '../api/cron-telegram-reminders';
import cspReport from '../api/csp-report';
import informes from '../api/informes';
import estudio from '../api/estudio';
import evento from '../api/evento';
import opiniones from '../api/opiniones';
import recepcion from '../api/recepcion';
import recepcionAudio from '../api/recepcion-audio';
import { iniciarConservacion } from './conservacion';
import { readFileSync } from 'node:fs';
import { apiNotas, paginaNotas, sitemapNotas } from './notas';
import { apiGuias, paginaGuias, sitemapGuias } from './guias';

type Handler = (req: any, res: any) => unknown;
/** `binario`: el cuerpo llega como Buffer, con ese tope de bytes. */
interface Ruta { handler: Handler; bodyCrudo?: boolean; binario?: number }

const RUTAS: Record<string, Ruta> = {
  '/api/cal-slots': { handler: calSlots },
  '/api/captura': { handler: captura },
  '/api/cal-webhook': { handler: calWebhook, bodyCrudo: calWebhookConfig?.api?.bodyParser === false },
  '/api/contact': { handler: contact },
  '/api/cron-telegram-reminders': { handler: cronTelegramReminders },
  '/api/csp-report': { handler: cspReport },
  '/api/informes': { handler: informes },
  '/api/estudio': { handler: estudio },
  '/api/evento': { handler: evento },
  '/api/opiniones': { handler: opiniones },
  '/api/recepcion': { handler: recepcion },
  '/api/recepcion/audio': { handler: recepcionAudio, binario: 6 * 1024 * 1024 }, // mismo tope en deploy/marcorossi.caddy
};

// El vigía (vigia/) escribe acá la hora de su última revisión. /api/health la
// expone para que el control externo (GitHub Actions) sepa si el vigía corre.
const LATIDO_VIGIA = '/var/lib/marcorossi-vigia/latido';

function segundosDesdeVigia(): number | null {
  try {
    const ms = Number(readFileSync(LATIDO_VIGIA, 'utf8').trim());
    return Number.isFinite(ms) ? Math.round((Date.now() - ms) / 1000) : null;
  } catch {
    return null;
  }
}

const PUERTO = Number(process.env.PORT) || 3160;
const HOST = process.env.HOST || '127.0.0.1';
const MAX_BODY = 1024 * 1024; // 1 MB, como el límite chico de un formulario o webhook

function leerBody(req: IncomingMessage, tope = MAX_BODY): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const partes: Buffer[] = [];
    let total = 0;
    req.on('data', (c: Buffer) => {
      total += c.length;
      if (total > tope) { reject(new Error('Body demasiado grande')); req.destroy(); return; }
      partes.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(partes)));
    req.on('error', reject);
  });
}

function parsearBody(texto: string, tipo: string | undefined): unknown {
  if (!texto) return undefined;
  if (tipo?.includes('application/json')) return JSON.parse(texto);
  if (tipo?.includes('application/x-www-form-urlencoded')) return Object.fromEntries(new URLSearchParams(texto));
  return texto;
}

/** Agrega a la respuesta los métodos estilo Express que usan los handlers. */
function adaptarRespuesta(res: ServerResponse) {
  const r = res as ServerResponse & Record<string, any>;
  r.status = (codigo: number) => { res.statusCode = codigo; return r; };
  r.json = (obj: unknown) => {
    if (!res.getHeader('Content-Type')) res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(obj));
    return r;
  };
  r.send = (cuerpo: unknown) => {
    if (typeof cuerpo === 'object' && cuerpo !== null && !Buffer.isBuffer(cuerpo)) return r.json(cuerpo);
    res.end(cuerpo as string | Buffer | undefined);
    return r;
  };
  return r;
}

function responderJson(res: ServerResponse, codigo: number, obj: unknown) {
  if (res.headersSent) { res.end(); return; }
  res.statusCode = codigo;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(obj));
}

const servidor = createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');
  const ruta = url.pathname.replace(/\/+$/, '') || '/';

  if (ruta === '/api/health') return responderJson(res, 200, { ok: true, vigia: segundosDesdeVigia() });

  // Notas y guías de MR System, armadas al vuelo (server/notas.ts, server/guias.ts).
  // Caddy manda acá /notas*, /guias*, /sitemap-notas.xml y /sitemap-guias.xml.
  if (req.method === 'GET' || req.method === 'HEAD') {
    const soloCabeceras = req.method === 'HEAD';
    const esNotas = ruta === '/notas' || ruta.startsWith('/notas/') || ruta === '/api/notas' || ruta === '/sitemap-notas.xml';
    const esGuias = ruta === '/guias' || ruta.startsWith('/guias/') || ruta === '/api/guias' || ruta === '/sitemap-guias.xml';
    if (esNotas || esGuias) {
      const inicio = Date.now();
      res.on('finish', () => console.log(`${req.method} ${ruta} ${res.statusCode} ${Date.now() - inicio}ms`));
      try {
        if (ruta === '/api/notas') return await apiNotas(res, url.searchParams.get('slug'));
        if (ruta === '/sitemap-notas.xml') return await sitemapNotas(res, soloCabeceras);
        if (ruta === '/api/guias') return await apiGuias(res, url.searchParams.get('slug'));
        if (ruta === '/sitemap-guias.xml') return await sitemapGuias(res, soloCabeceras);
        if (esGuias) return await paginaGuias(res, ruta, soloCabeceras);
        return await paginaNotas(res, ruta, soloCabeceras);
      } catch (e) {
        console.error(`[server] ${ruta}:`, e);
        if (!res.headersSent) return responderJson(res, 500, { ok: false, error: 'Internal Server Error' });
        return;
      }
    }
  }

  const destino = RUTAS[ruta];
  if (!destino) return responderJson(res, 404, { ok: false, error: 'Not Found' });

  const r = req as IncomingMessage & Record<string, any>;
  r.query = Object.fromEntries(url.searchParams);

  if (!destino.bodyCrudo && req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
    try {
      const crudo = await leerBody(req, destino.binario);
      r.body = destino.binario ? crudo : parsearBody(crudo.toString('utf8'), req.headers['content-type']);
    } catch (e) {
      const grande = e instanceof Error && e.message.includes('grande');
      return responderJson(res, grande ? 413 : 400, { ok: false, error: grande ? 'Payload Too Large' : 'Invalid body' });
    }
  }

  const inicio = Date.now();
  res.on('finish', () => console.log(`${req.method} ${ruta} ${res.statusCode} ${Date.now() - inicio}ms`));
  try {
    await destino.handler(r, adaptarRespuesta(res));
  } catch (e) {
    console.error(`[server] ${ruta}:`, e);
    responderJson(res, 500, { ok: false, error: 'Internal Server Error' });
  }
});

servidor.listen(PUERTO, HOST, () => console.log(`[server] api del sitio en http://${HOST}:${PUERTO}`));
iniciarConservacion();

for (const senal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(senal, () => servidor.close(() => process.exit(0)));
}
