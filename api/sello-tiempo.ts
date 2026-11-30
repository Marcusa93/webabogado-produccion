// /api/sello-tiempo
// Sello de tiempo de un tercero (RFC 3161) para los informes del hasheador de
// /herramientas. Recibe SOLO la huella SHA-256 (64 caracteres hexadecimales):
// el archivo nunca sale del dispositivo de la persona.
//
// Pide el sello a Sectigo (HTTPS) y, si no responde, a DigiCert. Antes de
// devolverlo lo verifica con OpenSSL contra los certificados raíz del sistema
// (firma, huella y nonce del pedido), así que aunque DigiCert responda por HTTP
// un sello adulterado en el camino no pasa. Lo que se devuelve es la respuesta
// completa (.tsr), que cualquiera puede volver a verificar con:
//   openssl ts -verify -in sello.tsr -digest <SHA-256> -CAfile <certificados raíz>
//
// No guarda nada. En el log queda solo "[sello] ok Sectigo 340ms", sin la huella.

import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const ejecutar = promisify(execFile);

const SERVICIOS = [
  { nombre: 'Sectigo', url: 'https://timestamp.sectigo.com' },
  { nombre: 'DigiCert', url: 'http://timestamp.digicert.com' },
];

const OPENSSL = process.env.SELLO_OPENSSL || 'openssl';
const CA = [
  process.env.SELLO_CA_FILE,
  '/etc/ssl/certs/ca-certificates.crt', // Ubuntu (la VPS)
  '/etc/ssl/cert.pem', // Mac (desarrollo); el de Homebrew arma otra cadena para Sectigo y falla
].find((ruta): ruta is string => Boolean(ruta && existsSync(ruta)));

const TIMEOUT_MS = 8_000;

// Límites: cada persona puede sellar 20 informes por hora y el sitio 300 por
// hora en total, para que nadie use el servidor como sellador gratuito masivo.
const HORA_MS = 3_600_000;
const POR_IP = 20;
const TOTAL = 300;
const pedidosPorIp = new Map<string, number[]>();
let totales: number[] = [];

function superaLimite(ip: string): boolean {
  const desde = Date.now() - HORA_MS;
  totales = totales.filter((t) => t > desde);
  const propios = (pedidosPorIp.get(ip) || []).filter((t) => t > desde);
  if (propios.length >= POR_IP || totales.length >= TOTAL) {
    pedidosPorIp.set(ip, propios);
    return true;
  }
  propios.push(Date.now());
  totales.push(Date.now());
  pedidosPorIp.set(ip, propios);
  if (pedidosPorIp.size > 5_000) pedidosPorIp.clear();
  return false;
}

function ipDe(req: any): string {
  const xff = req.headers?.['x-forwarded-for'];
  const valor = Array.isArray(xff) ? xff[0] : xff;
  if (typeof valor === 'string' && valor) return valor.split(',')[0]!.trim();
  return req.headers?.['x-real-ip'] || req.socket?.remoteAddress || 'desconocida';
}

const MESES: Record<string, string> = {
  Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06',
  Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12',
};

/** "Nov 30 06:57:15.123 2026 GMT" (formato de openssl) → ISO 8601. */
function horaIso(texto: string): string | null {
  const m = texto.match(/^(\w{3})\s+(\d{1,2})\s+(\d{2}):(\d{2}):(\d{2})(\.\d+)?\s+(\d{4})\s+GMT$/);
  if (!m || !MESES[m[1]]) return null;
  const [, mes, dia, hh, mm, ss, fraccion = '', anio] = m;
  const iso = `${anio}-${MESES[mes]}-${dia.padStart(2, '0')}T${hh}:${mm}:${ss}${fraccion.slice(0, 4)}Z`;
  return Number.isNaN(Date.parse(iso)) ? null : iso;
}

interface Datos {
  hora: string;
  serie: string;
  politica: string;
  firmante: string;
}

/** Lee los campos del sello del texto que imprime `openssl ts -reply -text`. */
function leerSello(texto: string, servicio: string): Datos | null {
  const campo = (nombre: string) => texto.match(new RegExp(`^${nombre}:\\s*(.+)$`, 'm'))?.[1]?.trim() ?? '';
  const hora = horaIso(campo('Time stamp'));
  if (!hora) return null;
  const tsa = campo('TSA');
  const cn = tsa.match(/CN=([^/]+)/)?.[1]?.trim();
  const org = tsa.match(/O=([^/]+)/)?.[1]?.trim();
  return {
    hora,
    serie: campo('Serial number'),
    politica: campo('Policy OID'),
    firmante: cn ? (org ? `${cn} (${org})` : cn) : servicio,
  };
}

async function pedirA(servicio: (typeof SERVICIOS)[number], consulta: Buffer, dir: string) {
  const ctrl = new AbortController();
  const reloj = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let respuesta: Buffer;
  try {
    const r = await fetch(servicio.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/timestamp-query' },
      body: new Uint8Array(consulta),
      signal: ctrl.signal,
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    respuesta = Buffer.from(await r.arrayBuffer());
  } finally {
    clearTimeout(reloj);
  }
  if (respuesta.length < 100 || respuesta.length > 64 * 1024) throw new Error(`respuesta de ${respuesta.length} bytes`);

  const archivoRespuesta = join(dir, `${servicio.nombre}.tsr`);
  await writeFile(archivoRespuesta, respuesta);
  // Firma válida hasta una raíz del sistema, misma huella y mismo nonce que el pedido.
  const verificacion = await ejecutar(
    OPENSSL,
    ['ts', '-verify', '-queryfile', join(dir, 'pedido.tsq'), '-in', archivoRespuesta, '-CAfile', CA!],
    { timeout: 5_000 },
  ).catch((e) => ({ stdout: String(e?.stdout ?? ''), stderr: String(e?.stderr ?? e) }));
  if (!/Verification: OK/.test(verificacion.stdout)) throw new Error('el sello no verifica');

  // -queryfile ya comprobó que la huella y el nonce son los del pedido; acá solo se leen los datos.
  const { stdout } = await ejecutar(OPENSSL, ['ts', '-reply', '-in', archivoRespuesta, '-text'], { timeout: 5_000 });
  const datos = leerSello(stdout, servicio.nombre);
  if (!datos) throw new Error('no pude leer la hora del sello');
  return { ...datos, tsr: respuesta.toString('base64') };
}

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method Not Allowed' });

  const huella = String(req.body?.sha256 ?? '').toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(huella)) return res.status(400).json({ ok: false, error: 'Huella SHA-256 inválida' });
  if (!CA) {
    console.error('[sello] no encuentro el archivo de certificados raíz');
    return res.status(503).json({ ok: false, error: 'Sello no disponible' });
  }
  if (superaLimite(ipDe(req))) {
    return res.status(429).json({ ok: false, error: 'Demasiados sellos seguidos. Probá en un rato.' });
  }

  const dir = await mkdtemp(join(tmpdir(), 'sello-'));
  const inicio = Date.now();
  try {
    // El pedido lo arma OpenSSL: SHA-256, nonce aleatorio y certificados del sellador incluidos.
    await ejecutar(
      OPENSSL,
      ['ts', '-query', '-digest', huella, '-sha256', '-cert', '-out', join(dir, 'pedido.tsq')],
      { timeout: 5_000 },
    );
    const consulta = await readFile(join(dir, 'pedido.tsq'));
    const fallas: string[] = [];
    for (const servicio of SERVICIOS) {
      try {
        const sello = await pedirA(servicio, consulta, dir);
        console.log(`[sello] ok ${servicio.nombre} ${Date.now() - inicio}ms${fallas.length ? ` (antes: ${fallas.join('; ')})` : ''}`);
        return res.status(200).json({ ok: true, servicio: servicio.nombre, ...sello });
      } catch (e) {
        fallas.push(`${servicio.nombre}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    console.error(`[sello] falla ${fallas.join('; ')}`);
    return res.status(502).json({ ok: false, error: 'Los servicios de sellado no respondieron' });
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
