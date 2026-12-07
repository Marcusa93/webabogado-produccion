// /api/informes
// Sellos de tiempo y registro de los informes de integridad del hasheador de
// /herramientas, y consulta para la página /verificar.
//
// POST { sha256, tipo: 'archivo' | 'texto' | 'chat' | 'web' }
//   Pide dos sellos RFC 3161 (Sectigo y DigiCert, server/sellos.ts), arma el
//   número de informe (MR-AAAAMMDD-XXXXXXXX, al azar) y lo registra en MR
//   System (ingesta-web, tipo informe_registrar).
//   `servicios` (opcional): cuáles pedir de 'Sectigo', 'DigiCert' y 'Bitcoin' (por defecto, los tres).
//   También pide el sello en Bitcoin (OpenTimestamps, server/ots.ts) y programa el resellado (server/conservacion.ts).
//   → { ok, numero, registrado, sellos: [{ servicio, hora, serie, politica, firmante, tsr }], ots: base64 | null }
// POST { sha256, tipo: 'avance' }
//   Sello de avance de la extensión: mientras la persona captura o graba, cada pocos segundos se sella la huella
//   de la cadena de lo capturado hasta ese momento, para que la hora de cada captura no dependa del reloj de la
//   computadora. Un solo servicio (DigiCert; si falla, Sectigo) y sin registro: el informe es el del paquete final.
//   → { ok, sellos: [uno] }
// POST { tipo: 'verificar_sello', sha256, tsr }
//   Verifica con OpenSSL un sello cualquiera (.tsr en base64) contra una huella: lo usa /verificar para los
//   sellos de avance que vienen dentro del paquete de la extensión. No guarda nada.
//   → { ok, verificado, servicio?, hora?, firmante? }
// POST { tipo: 'verificar_ots', sha256, ots }
//   Lee un comprobante OpenTimestamps (.ots en base64), lo completa con los calendarios si estaba pendiente y
//   comprueba el bloque de Bitcoin. → { ok, ots (actualizado), pendientes, bitcoin: { bloque, hora, verificado } | null }
// POST { tipo: 'pedir_mail', numero, email, novedades? }
//   «Tu informe y qué hacer ahora» (server/mailInforme.ts): número, link para verificar y pasos. Si el informe tiene
//   sello en Bitcoin pendiente, MR System guarda el mail hasta confirmarlo (y lo borra al avisar). → { ok, bitcoin }
//   Cada pedido queda en la base de contactos del estudio (informe_contacto_guardar), con `novedades` si tildó la casilla.
// GET ?baja=<token> → página corta: «Listo, te dimos de baja» (contacto_baja).
// GET ?n=MR-…        → { ok, informe: { numero, sha256, tipo, creado, sellos: [… + verificado],
//                        bitcoin: { ots, pendientes, bloque?, hora?, verificado } | null,
//                        resellos: [{ hora, huella, sellos: [… + verificado], bitcoin }] } | null }
// GET ?sha256=<hex>  → { ok, informes: [{ numero, tipo, creado }] }
//
// Solo viaja la huella SHA-256: nunca el archivo, su nombre ni la declaración
// de quien genera el informe (esa queda en el PDF). El registro guarda número,
// huella, tipo, fecha y sellos. Al consultar, cada sello se vuelve a verificar
// con OpenSSL, así la página dice "verificado hoy" y no solo "estaba guardado".
//
// ENV: MR_SYSTEM_INGEST_URL / MR_SYSTEM_INGEST_SECRET (los mismos del formulario).

import { HUELLA, revisarSello, sellar, verificarSello, type Sello } from '../server/sellos';
import { NUMERO, ipDe, limitador, registrarInforme, registro, type TipoInforme } from '../server/registroInformes';
import { esOts, revisarOts } from '../server/ots';
import { huellaDeResello, leerServicios, sellarCompleto, type Resello } from '../server/conservacion';
import { EMAIL, avisarBitcoinSiCorresponde, mailInforme, mandarMail, superaTopeMail } from '../server/mailInforme';

// Del navegador llegan huellas de archivos, textos y chats, y de la extensión de
// Chrome (extension/), la del paquete de capturas («web», como /api/captura).
const TIPOS = new Set<TipoInforme>(['archivo', 'texto', 'chat', 'web']);

// Límites por IP: 20 informes sellados por hora (y 300 en total, para que nadie
// use el servidor como sellador gratuito masivo) y 120 consultas por hora.
// Los de avance son livianos (una huella, un servicio) pero frecuentes: uno cada 10 s como mucho por pestaña.
const limites = { sellar: limitador(20, 300), consultar: limitador(120, 5_000), avance: limitador(360, 6_000), revisar: limitador(200, 5_000) };
const MAX_TSR_BASE64 = Math.ceil((64 * 1024 * 4) / 3) + 4;

async function revisar(req: any, res: any, sha256: string) {
  const tsr = String(req.body?.tsr ?? '');
  if (!tsr || tsr.length > MAX_TSR_BASE64 || !/^[A-Za-z0-9+/=]+$/.test(tsr)) {
    return res.status(400).json({ ok: false, error: 'Sello inválido' });
  }
  if (superaLimite('revisar', ipDe(req))) {
    return res.status(429).json({ ok: false, error: 'Demasiadas verificaciones seguidas. Probá en un rato.' });
  }
  return res.status(200).json({ ok: true, ...(await revisarSello(tsr, sha256)) });
}
const superaLimite = (tipo: keyof typeof limites, ip: string) => limites[tipo](ip);

async function avance(req: any, res: any, sha256: string) {
  if (superaLimite('avance', ipDe(req))) return res.status(429).json({ ok: false, error: 'Demasiados sellos seguidos.' });
  // Los que eligió la persona: primero DigiCert y, si falla, Sectigo.
  const elegidos = leerServicios(req.body?.servicios).filter((s) => s !== 'Bitcoin');
  if (!elegidos.length) return res.status(200).json({ ok: true, sellos: [] });
  const [primero, segundo] = elegidos.includes('DigiCert') ? ['DigiCert', elegidos.includes('Sectigo') ? 'Sectigo' : null] : ['Sectigo', null];
  let { sellos, fallas } = await sellar(sha256, [primero!]);
  if (!sellos.length && segundo) {
    const otro = await sellar(sha256, [segundo]);
    sellos = otro.sellos;
    fallas = [...fallas, ...otro.fallas];
  }
  if (!sellos.length) {
    console.log(`[informe] avance sin sello (${fallas.join('; ')})`);
    return res.status(502).json({ ok: false, error: 'No se pudo sellar.' });
  }
  return res.status(200).json({ ok: true, sellos });
}

async function crear(req: any, res: any) {
  const sha256 = String(req.body?.sha256 ?? '').toLowerCase();
  const tipo = String(req.body?.tipo ?? '');
  if (tipo === 'avance' && HUELLA.test(sha256)) return avance(req, res, sha256);
  if (tipo === 'verificar_sello' && HUELLA.test(sha256)) return revisar(req, res, sha256);
  if (tipo === 'verificar_ots' && HUELLA.test(sha256)) return revisarBitcoin(req, res, sha256);
  if (tipo === 'pedir_mail') return pedirMail(req, res);
  if (!HUELLA.test(sha256) || !TIPOS.has(tipo as TipoInforme)) return res.status(400).json({ ok: false, error: 'Datos inválidos' });
  if (superaLimite('sellar', ipDe(req))) {
    return res.status(429).json({ ok: false, error: 'Demasiados informes seguidos. Probá en un rato.' });
  }

  const inicio = Date.now();
  const { sellos, fallas, ots, proximo } = await sellarCompleto(sha256, leerServicios(req.body?.servicios));
  const { numero, registrado } = await registrarInforme(sha256, tipo as TipoInforme, sellos, { ots, proximo_resello: proximo, origen: req.body?.origen === 'extension' ? 'extension' : 'web' });

  console.log(
    `[informe] ${tipo} ${[...sellos.map((s) => s.servicio), ...(ots ? ['Bitcoin'] : [])].join('+') || 'sin sellos'}` +
      ` ${registrado ? 'registrado' : 'SIN REGISTRO'} desde=${req.body?.origen === 'extension' ? 'extension' : 'web'} ${Date.now() - inicio}ms` +
      (fallas.length ? ` (fallas: ${fallas.join('; ')})` : ''),
  );
  return res.status(200).json({ ok: true, numero, registrado, sellos, ots });
}

async function pedirMail(req: any, res: any) {
  const numero = String(req.body?.numero ?? '').trim().toUpperCase();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  if (!NUMERO.test(numero) || email.length > 254 || !EMAIL.test(email)) {
    return res.status(400).json({ ok: false, error: 'Revisá el mail.' });
  }
  if (superaTopeMail(ipDe(req))) {
    return res.status(429).json({ ok: false, error: 'Ya mandamos varios mails. Probá más tarde.' });
  }
  const r = await registro({ tipo: 'informe_consultar', numero });
  if (r.status !== 200 || !r.datos?.ok) return res.status(502).json({ ok: false, error: 'El registro no responde. Probá en un rato.' });
  const inf = r.datos.informe;
  if (!inf) return res.status(404).json({ ok: false, error: 'No encontramos ese informe.' });
  const bitcoinPendiente = !!inf.ots && !inf.ots_bloque;
  const novedades = req.body?.novedades === true;
  const origen = req.body?.origen === 'extension' ? 'extension' : 'web';
  const c = await registro({ tipo: 'informe_contacto_guardar', numero, email, novedades, origen });
  const baja = c.status === 200 && typeof c.datos?.baja === 'string' ? c.datos.baja : null;
  if (!baja) console.error(`[informe] ${numero}: no se pudo guardar el contacto (${c.status})`);
  const ok = await mandarMail(email, mailInforme({ numero, tipo: String(inf.tipo ?? ''), creado: String(inf.creado ?? ''), bitcoinPendiente, novedades, baja }));
  if (!ok) return res.status(502).json({ ok: false, error: 'No pudimos mandar el mail. Revisá la dirección.' });
  let bitcoin = false;
  if (bitcoinPendiente) {
    const g = await registro({ tipo: 'informe_aviso_guardar', numero, email });
    bitcoin = g.status === 200 && g.datos?.guardado === true;
  }
  console.log(`[informe] ${numero}: mail «qué hacer ahora» mandado${novedades ? ', con novedades' : ''}${bitcoin ? ', aviso de Bitcoin pendiente' : ''}`);
  return res.status(200).json({ ok: true, bitcoin });
}

async function revisarBitcoin(req: any, res: any, sha256: string) {
  const ots = req.body?.ots;
  if (!esOts(ots)) return res.status(400).json({ ok: false, error: 'Comprobante inválido' });
  if (superaLimite('revisar', ipDe(req))) {
    return res.status(429).json({ ok: false, error: 'Demasiadas verificaciones seguidas. Probá en un rato.' });
  }
  try {
    return res.status(200).json({ ok: true, ...(await revisarOts(ots, sha256)) });
  } catch (e) {
    return res.status(200).json({ ok: false, error: e instanceof Error ? e.message : 'Comprobante inválido' });
  }
}

/** Estado del sello en Bitcoin de un informe registrado; si se completó, lo guarda. */
async function bitcoinDe(numero: string | null, sha256: string, ots: unknown, bloque: unknown, hora: unknown) {
  if (!esOts(ots)) return null;
  try {
    const e = await revisarOts(ots, sha256);
    if (numero && (e.ots !== ots || (e.bitcoin?.verificado && !bloque))) {
      void registro({
        tipo: 'informe_ots_guardar',
        numero,
        ots: e.ots,
        ...(e.bitcoin?.verificado ? { bloque: e.bitcoin.bloque, hora: e.bitcoin.hora } : {}),
      }).then((g) => (e.bitcoin?.verificado ? avisarBitcoinSiCorresponde(g.datos, numero, e.bitcoin.bloque, e.bitcoin.hora) : undefined));
    }
    return { ots: e.ots, pendientes: e.pendientes.length, ...(e.bitcoin ?? { verificado: false }) };
  } catch {
    // Sin conexión con los calendarios: lo que dice el registro.
    return typeof bloque === 'number'
      ? { ots, pendientes: 0, bloque, hora: typeof hora === 'string' ? hora : '', verificado: false }
      : { ots, pendientes: 1, verificado: false };
  }
}

function paginaBaja(titulo: string, texto: string): string {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${titulo} · Estudio Marco Rossi</title></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#0a1929;background:#f6f6f6;margin:0;padding:48px 20px;">
<div style="max-width:480px;margin:0 auto;background:#fff;border-radius:14px;padding:28px;border:1px solid #e5e7eb;">
<h1 style="margin:0 0 10px;font-size:22px;">${titulo}</h1><p style="margin:0 0 18px;line-height:1.55;color:#374151;">${texto}</p>
<a href="https://www.marcorossi.com.ar" style="color:#0a1929;font-weight:700;">Ir a marcorossi.com.ar</a></div></body></html>`;
}

async function darDeBaja(req: any, res: any, token: string) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (!/^[0-9a-f-]{36}$/i.test(token) || superaLimite('consultar', ipDe(req))) {
    return res.status(400).send(paginaBaja('No pudimos darte de baja', 'El link no es válido. Escribinos a estudio@marcorossi.com.ar y lo hacemos a mano.'));
  }
  const r = await registro({ tipo: 'contacto_baja', token });
  if (r.status === 200 && r.datos?.ok) {
    console.log('[informe] baja de novedades');
    return res.status(200).send(paginaBaja('Listo, te dimos de baja', 'No vas a recibir más mails del estudio. Si querés que además borremos tu dirección, escribinos a estudio@marcorossi.com.ar.'));
  }
  return res.status(r.status === 404 ? 404 : 502).send(paginaBaja('No pudimos darte de baja', 'Probá de nuevo en un rato o escribinos a estudio@marcorossi.com.ar y lo hacemos a mano.'));
}

async function consultar(req: any, res: any) {
  const baja = String(req.query?.baja ?? '');
  if (baja) return darDeBaja(req, res, baja);
  if (superaLimite('consultar', ipDe(req))) {
    return res.status(429).json({ ok: false, error: 'Demasiadas consultas seguidas. Probá en un rato.' });
  }
  const numero = String(req.query?.n ?? '').trim().toUpperCase();
  const sha256 = String(req.query?.sha256 ?? '').trim().toLowerCase();

  if (NUMERO.test(numero)) {
    const r = await registro({ tipo: 'informe_consultar', numero });
    if (r.status !== 200 || !r.datos?.ok) return res.status(502).json({ ok: false, error: 'El registro no responde' });
    const informe = r.datos.informe;
    if (!informe) return res.status(200).json({ ok: true, informe: null });
    const originales = Array.isArray(informe.sellos) ? (informe.sellos as Sello[]) : [];
    const previos: Resello[] = Array.isArray(informe.resellos) ? informe.resellos : [];
    const [sellos, bitcoin, resellos] = await Promise.all([
      Promise.all(originales.map(async (s) => ({ ...s, verificado: await verificarSello(s.tsr, informe.sha256) }))),
      bitcoinDe(numero, informe.sha256, informe.ots, informe.ots_bloque, informe.ots_hora),
      // Cada resellado cubre la huella del informe y todos los sellos anteriores: se rehace y se verifica.
      Promise.all(
        previos.map(async (r, i) => {
          const huella = huellaDeResello(informe.sha256, originales, previos.slice(0, i));
          return {
            hora: r.hora,
            huella,
            coincide: huella === r.huella,
            sellos: await Promise.all((r.sellos ?? []).map(async (s) => ({ ...s, verificado: await verificarSello(s.tsr, huella) }))),
            bitcoin: await bitcoinDe(null, huella, r.ots, null, null),
          };
        }),
      ),
    ]);
    const { ots: _o, ots_bloque: _b, ots_hora: _h, resellos: _r, ...resto } = informe;
    return res.status(200).json({ ok: true, informe: { ...resto, sellos, bitcoin, resellos } });
  }

  if (HUELLA.test(sha256)) {
    const r = await registro({ tipo: 'informe_consultar', sha256 });
    if (r.status !== 200 || !r.datos?.ok) return res.status(502).json({ ok: false, error: 'El registro no responde' });
    return res.status(200).json({ ok: true, informes: Array.isArray(r.datos.informes) ? r.datos.informes : [] });
  }

  return res.status(400).json({ ok: false, error: 'Falta el número de informe o la huella' });
}

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'POST') return crear(req, res);
  if (req.method === 'GET') return consultar(req, res);
  return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
}
