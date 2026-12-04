// /api/informes
// Sellos de tiempo y registro de los informes de integridad del hasheador de
// /herramientas, y consulta para la página /verificar.
//
// POST { sha256, tipo: 'archivo' | 'texto' | 'chat' | 'web' }
//   Pide dos sellos RFC 3161 (Sectigo y DigiCert, server/sellos.ts), arma el
//   número de informe (MR-AAAAMMDD-XXXXXXXX, al azar) y lo registra en MR
//   System (ingesta-web, tipo informe_registrar).
//   → { ok, numero, registrado, sellos: [{ servicio, hora, serie, politica, firmante, tsr }] }
// POST { sha256, tipo: 'avance' }
//   Sello de avance de la extensión: mientras la persona captura o graba, cada pocos segundos se sella la huella
//   de la cadena de lo capturado hasta ese momento, para que la hora de cada captura no dependa del reloj de la
//   computadora. Un solo servicio (DigiCert; si falla, Sectigo) y sin registro: el informe es el del paquete final.
//   → { ok, sellos: [uno] }
// POST { tipo: 'verificar_sello', sha256, tsr }
//   Verifica con OpenSSL un sello cualquiera (.tsr en base64) contra una huella: lo usa /verificar para los
//   sellos de avance que vienen dentro del paquete de la extensión. No guarda nada.
//   → { ok, verificado, servicio?, hora?, firmante? }
// GET ?n=MR-…        → { ok, informe: { numero, sha256, tipo, creado, sellos: [… + verificado] } | null }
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
  let { sellos, fallas } = await sellar(sha256, ['DigiCert']);
  if (!sellos.length) {
    const otro = await sellar(sha256, ['Sectigo']);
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
  if (!HUELLA.test(sha256) || !TIPOS.has(tipo as TipoInforme)) return res.status(400).json({ ok: false, error: 'Datos inválidos' });
  if (superaLimite('sellar', ipDe(req))) {
    return res.status(429).json({ ok: false, error: 'Demasiados informes seguidos. Probá en un rato.' });
  }

  const inicio = Date.now();
  const { sellos, fallas } = await sellar(sha256);
  const { numero, registrado } = await registrarInforme(sha256, tipo as TipoInforme, sellos);

  console.log(
    `[informe] ${tipo} ${sellos.map((s) => s.servicio).join('+') || 'sin sellos'}` +
      ` ${registrado ? 'registrado' : 'SIN REGISTRO'} ${Date.now() - inicio}ms` +
      (fallas.length ? ` (fallas: ${fallas.join('; ')})` : ''),
  );
  return res.status(200).json({ ok: true, numero, registrado, sellos });
}

async function consultar(req: any, res: any) {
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
    const sellos = await Promise.all(
      (Array.isArray(informe.sellos) ? (informe.sellos as Sello[]) : []).map(async (s) => ({
        ...s,
        verificado: await verificarSello(s.tsr, informe.sha256),
      })),
    );
    return res.status(200).json({ ok: true, informe: { ...informe, sellos } });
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
