// Sellos de tiempo de terceros (RFC 3161) para los informes del hasheador de
// /herramientas. Los usa api/informes.ts. Solo trabajan con la huella SHA-256:
// el archivo nunca llega al servidor.
//
// Se piden a Sectigo (HTTPS) y a DigiCert al mismo tiempo, para no depender de
// una sola empresa. Cada sello se verifica con OpenSSL contra los certificados
// raíz del sistema (firma, huella y nonce del pedido) antes de aceptarlo, así
// que aunque DigiCert responda por HTTP un sello adulterado en el camino no
// pasa. Lo que se guarda es la respuesta completa (.tsr), que cualquiera puede
// volver a verificar con:
//   openssl ts -verify -in sello.tsr -digest <SHA-256> -CAfile <certificados raíz>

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

export interface Sello {
  servicio: string;
  /** ISO 8601 en UTC. */
  hora: string;
  serie: string;
  politica: string;
  firmante: string;
  /** Respuesta RFC 3161 completa (.tsr) en base64. */
  tsr: string;
}

export const HUELLA = /^[0-9a-f]{64}$/;
export const sellosDisponibles = () => Boolean(CA);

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

/** Lee los campos del sello del texto que imprime `openssl ts -reply -text`. */
function leerSello(texto: string, servicio: string): Omit<Sello, 'tsr' | 'servicio'> | null {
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
    firmante: cn ? (org ? `${cn} (${org})` : cn) : `${servicio} (servicio de sellado de tiempo)`,
  };
}

async function conDirectorio<T>(trabajo: (dir: string) => Promise<T>): Promise<T> {
  const dir = await mkdtemp(join(tmpdir(), 'sello-'));
  try {
    return await trabajo(dir);
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

const verifica = (args: string[]) =>
  ejecutar(OPENSSL, ['ts', '-verify', ...args, '-CAfile', CA!], { timeout: 5_000 })
    .then((r) => /Verification: OK/.test(r.stdout))
    .catch(() => false);

async function pedirA(servicio: (typeof SERVICIOS)[number], consulta: Buffer, dir: string): Promise<Sello> {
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

  const archivo = join(dir, `${servicio.nombre}.tsr`);
  await writeFile(archivo, respuesta);
  // Firma válida hasta una raíz del sistema, misma huella y mismo nonce que el pedido.
  if (!(await verifica(['-queryfile', join(dir, 'pedido.tsq'), '-in', archivo]))) throw new Error('el sello no verifica');
  const { stdout } = await ejecutar(OPENSSL, ['ts', '-reply', '-in', archivo, '-text'], { timeout: 5_000 });
  const datos = leerSello(stdout, servicio.nombre);
  if (!datos) throw new Error('no pude leer la hora del sello');
  // DigiCert no completa el campo TSA: el nombre sale del certificado que firmó.
  if (!/CN=/.test(stdout.match(/^TSA:.*$/m)?.[0] ?? '')) {
    datos.firmante = (await firmanteDelToken(archivo, dir, servicio.nombre)) ?? datos.firmante;
  }
  return { servicio: servicio.nombre, ...datos, tsr: respuesta.toString('base64') };
}

/** Nombre del certificado de sellado de tiempo que viene dentro del sello. */
async function firmanteDelToken(archivo: string, dir: string, servicio: string): Promise<string | null> {
  try {
    const token = join(dir, `${servicio}.token`);
    await ejecutar(OPENSSL, ['ts', '-reply', '-in', archivo, '-token_out', '-out', token], { timeout: 5_000 });
    const { stdout } = await ejecutar(OPENSSL, ['pkcs7', '-inform', 'DER', '-in', token, '-print_certs', '-noout'], {
      timeout: 5_000,
    });
    for (const linea of stdout.split('\n')) {
      if (!linea.startsWith('subject=')) continue;
      const cn = linea.match(/CN\s*=\s*([^,\n]+)/)?.[1]?.trim();
      if (!cn || !/time\s?stamp|tsa/i.test(cn) || /\bCA\b|Root/i.test(cn)) continue;
      const org = linea.match(/O\s*=\s*("[^"]+"|[^,\n]+)/)?.[1]?.replace(/"/g, '').trim();
      return org ? `${cn} (${org})` : cn;
    }
  } catch {
    /* queda el nombre genérico */
  }
  return null;
}

/**
 * Pide los sellos a todos los servicios a la vez (o solo a los de `servicios`). Devuelve los que llegaron y
 * verificaron.
 */
export async function sellar(huella: string, servicios?: string[]): Promise<{ sellos: Sello[]; fallas: string[] }> {
  if (!CA) return { sellos: [], fallas: ['no encuentro los certificados raíz'] };
  const elegidos = servicios ? SERVICIOS.filter((s) => servicios.includes(s.nombre)) : SERVICIOS;
  return conDirectorio(async (dir) => {
    // El pedido lo arma OpenSSL: SHA-256, nonce aleatorio y certificados del sellador incluidos.
    await ejecutar(OPENSSL, ['ts', '-query', '-digest', huella, '-sha256', '-cert', '-out', join(dir, 'pedido.tsq')], {
      timeout: 5_000,
    });
    const consulta = await readFile(join(dir, 'pedido.tsq'));
    const resultados = await Promise.allSettled(elegidos.map((s) => pedirA(s, consulta, dir)));
    const sellos: Sello[] = [];
    const fallas: string[] = [];
    resultados.forEach((r, i) => {
      if (r.status === 'fulfilled') sellos.push(r.value);
      else fallas.push(`${elegidos[i].nombre}: ${r.reason instanceof Error ? r.reason.message : String(r.reason)}`);
    });
    return { sellos, fallas };
  });
}

/** Vuelve a verificar un sello guardado contra la huella (para la página de verificación). */
export async function verificarSello(tsrBase64: string, huella: string): Promise<boolean> {
  if (!CA || !HUELLA.test(huella) || !/^[A-Za-z0-9+/=]+$/.test(tsrBase64)) return false;
  return conDirectorio(async (dir) => {
    const archivo = join(dir, 'sello.tsr');
    await writeFile(archivo, Buffer.from(tsrBase64, 'base64'));
    return verifica(['-digest', huella, '-in', archivo]);
  });
}

/**
 * Verifica un sello cualquiera (.tsr en base64) contra una huella y, si verifica, lee su hora, servicio y firmante.
 * Para /verificar: los sellos de avance de la extensión vienen dentro del paquete, no en el registro.
 */
export async function revisarSello(
  tsrBase64: string,
  huella: string,
): Promise<{ verificado: boolean; hora?: string; firmante?: string; servicio?: string }> {
  if (!(await verificarSello(tsrBase64, huella))) return { verificado: false };
  try {
    return await conDirectorio(async (dir) => {
      const archivo = join(dir, 'sello.tsr');
      await writeFile(archivo, Buffer.from(tsrBase64, 'base64'));
      const { stdout } = await ejecutar(OPENSSL, ['ts', '-reply', '-in', archivo, '-text'], { timeout: 5_000 });
      const datos = leerSello(stdout, 'Sello');
      let firmante = datos?.firmante;
      if (!/CN=/.test(stdout.match(/^TSA:.*$/m)?.[0] ?? '')) firmante = (await firmanteDelToken(archivo, dir, 'sello')) ?? firmante;
      const servicio = SERVICIOS.find((x) => firmante?.toLowerCase().includes(x.nombre.toLowerCase()))?.nombre;
      return { verificado: true, hora: datos?.hora, firmante, servicio };
    });
  } catch {
    return { verificado: true };
  }
}

/** Hasta cuándo vale el certificado que firmó el sello (para programar el resellado). null si no se pudo leer. */
export async function venceFirmante(tsrBase64: string): Promise<string | null> {
  if (!/^[A-Za-z0-9+/=]+$/.test(tsrBase64)) return null;
  try {
    return await conDirectorio(async (dir) => {
      const archivo = join(dir, 'sello.tsr');
      const token = join(dir, 'sello.token');
      await writeFile(archivo, Buffer.from(tsrBase64, 'base64'));
      await ejecutar(OPENSSL, ['ts', '-reply', '-in', archivo, '-token_out', '-out', token], { timeout: 5_000 });
      const { stdout } = await ejecutar(OPENSSL, ['pkcs7', '-inform', 'DER', '-in', token, '-print_certs'], { timeout: 5_000 });
      // Cada certificado viene con su «subject=» y su bloque PEM: el del sellador es el que no es CA ni raíz.
      const bloques = stdout.split(/(?=^subject=)/m);
      for (const b of bloques) {
        const subject = b.match(/^subject=(.*)$/m)?.[1] ?? '';
        const cn = subject.match(/CN\s*=\s*([^,\n]+)/)?.[1] ?? '';
        const pem = b.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/)?.[0];
        if (!pem || !/time\s?stamp|tsa/i.test(cn) || /\bCA\b|Root/i.test(cn)) continue;
        const pemArchivo = join(dir, 'firmante.pem');
        await writeFile(pemArchivo, pem);
        const { stdout: fin } = await ejecutar(OPENSSL, ['x509', '-in', pemArchivo, '-noout', '-enddate'], { timeout: 5_000 });
        const texto = fin.match(/notAfter=(.+)/)?.[1]?.trim();
        const fecha = texto ? new Date(texto) : null;
        if (fecha && !Number.isNaN(fecha.getTime())) return fecha.toISOString();
      }
      return null;
    });
  } catch {
    return null;
  }
}

const DIA_MS = 86_400_000;

/**
 * Cuándo volver a sellar: seis meses antes de que venza el primer certificado firmante, y como mucho a los dos
 * años (las recomendaciones de conservación a largo plazo piden renovar antes de que se debiliten los algoritmos).
 */
export async function proximoResello(sellos: Sello[], desde = Date.now()): Promise<string> {
  const vencen = (await Promise.all(sellos.map((s) => venceFirmante(s.tsr)))).filter((v): v is string => Boolean(v)).map(Date.parse);
  const tope = desde + 730 * DIA_MS;
  const porCertificado = vencen.length ? Math.min(...vencen) - 180 * DIA_MS : tope;
  return new Date(Math.max(desde + 30 * DIA_MS, Math.min(tope, porCertificado))).toISOString();
}
