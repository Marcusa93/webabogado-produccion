// Conservación a largo plazo de los informes registrados (los de /herramientas, la extensión y /api/captura).
//
// 1. Sello en Bitcoin (opcional, si la persona lo eligió): el informe nace con un comprobante OpenTimestamps «pendiente» (server/ots.ts). Cada
//    6 horas se completan los pendientes con los calendarios y se guarda el bloque de Bitcoin donde quedaron.
// 2. Resellado: los sellos RFC 3161 valen mientras se pueda confiar en el certificado que los firmó. Antes de que
//    venza (seis meses antes, y como mucho cada dos años) se vuelve a sellar el conjunto: la huella del informe y
//    todos sus sellos anteriores, con Sectigo y DigiCert. Así el informe sigue siendo verificable aunque
//    los certificados originales venzan o los servicios dejen de existir (el criterio de RFC 4998).
//
// Huella de cada resellado: SHA-256 del texto «MR-RESELLO-1», salto de línea, la huella del informe y luego, uno
// por línea, cada sello anterior (.tsr en base64): primero los originales y después los de cada resellado previo,
// en orden. Cada línea termina en salto de línea. /verificar la rehace y vuelve a verificar cada sello.

import { createHash } from 'node:crypto';
import { proximoResello, sellar, type Sello } from './sellos';
import { revisarOts, sellarBitcoin } from './ots';
import { registro } from './registroInformes';
import { avisarBitcoinSiCorresponde } from './mailInforme';
import { mantenerRecepcion } from './recepcionMantenimiento';

const CADA_MS = 6 * 3_600_000;

export interface Resello {
  hora: string;
  huella: string;
  sellos: Sello[];
  ots?: string;
}

export const SERVICIOS_SELLO = ['Sectigo', 'DigiCert', 'Bitcoin'] as const;
export type ServicioSello = (typeof SERVICIOS_SELLO)[number];

/** Bitcoin es opcional: por defecto, solo los dos sellos RFC 3161. */
export const SERVICIOS_POR_DEFECTO: readonly ServicioSello[] = ['Sectigo', 'DigiCert'];

/** Los servicios que pidió la persona. Sin pedido o sin ninguno válido, los de por defecto. */
export function leerServicios(v: unknown): ServicioSello[] {
  if (!Array.isArray(v)) return [...SERVICIOS_POR_DEFECTO];
  const elegidos = SERVICIOS_SELLO.filter((s) => v.includes(s));
  return elegidos.length ? elegidos : [...SERVICIOS_POR_DEFECTO];
}

/** Sellos RFC 3161 y de Bitcoin al mismo tiempo (los que se pidieron), y cuándo volver a sellar. */
export async function sellarCompleto(sha256: string, servicios: readonly ServicioSello[] = SERVICIOS_POR_DEFECTO) {
  const rfcPedidos = servicios.filter((s) => s !== 'Bitcoin');
  const [rfc, btc] = await Promise.all([
    rfcPedidos.length ? sellar(sha256, rfcPedidos) : Promise.resolve({ sellos: [], fallas: [] as string[] }),
    servicios.includes('Bitcoin') ? sellarBitcoin(sha256).catch(() => ({ ots: null, calendarios: [] })) : Promise.resolve({ ots: null, calendarios: [] }),
  ]);
  const proximo = rfc.sellos.length ? await proximoResello(rfc.sellos).catch(() => null) : null;
  return { sellos: rfc.sellos, fallas: rfc.fallas, ots: btc.ots, proximo };
}

export function huellaDeResello(sha256: string, sellos: Sello[], resellos: Resello[]): string {
  const lineas = ['MR-RESELLO-1', sha256, ...sellos.map((s) => s.tsr), ...resellos.flatMap((r) => r.sellos.map((s) => s.tsr))];
  return createHash('sha256')
    .update(lineas.map((l) => `${l}\n`).join(''))
    .digest('hex');
}

async function completarBitcoin() {
  const r = await registro({ tipo: 'informe_ots_pendientes' });
  const lista: { numero: string; ots: string }[] = Array.isArray(r.datos?.informes) ? r.datos.informes : [];
  let completos = 0;
  for (const inf of lista) {
    try {
      const e = await revisarOts(inf.ots);
      if (e.ots === inf.ots && !e.bitcoin) continue;
      const g = await registro({
        tipo: 'informe_ots_guardar',
        numero: inf.numero,
        ots: e.ots,
        ...(e.bitcoin?.verificado ? { bloque: e.bitcoin.bloque, hora: e.bitcoin.hora } : {}),
      });
      if (e.bitcoin?.verificado) {
        completos++;
        // Si la persona pidió el mail, MR System devuelve su dirección (y la borra): se le avisa.
        await avisarBitcoinSiCorresponde(g.datos, inf.numero, e.bitcoin.bloque, e.bitcoin.hora);
      }
    } catch (err) {
      console.log(`[conservacion] ${inf.numero}: ${err instanceof Error ? err.message : err}`);
    }
  }
  if (lista.length) console.log(`[conservacion] bitcoin: ${completos} de ${lista.length} pendientes quedaron completos`);
}

async function resellar() {
  const r = await registro({ tipo: 'informe_resello_pendientes' });
  const lista: { numero: string; sha256: string; sellos: Sello[]; resellos: Resello[] }[] = Array.isArray(r.datos?.informes)
    ? r.datos.informes
    : [];
  for (const inf of lista) {
    const huella = huellaDeResello(inf.sha256, inf.sellos ?? [], inf.resellos ?? []);
    // Se resella con los sellos RFC 3161, que son los que vencen; el comprobante de Bitcoin original no vence.
    const { sellos, ots, proximo } = await sellarCompleto(huella, SERVICIOS_POR_DEFECTO);
    if (!sellos.length && !ots) {
      console.log(`[conservacion] ${inf.numero}: no se pudo resellar`);
      continue;
    }
    await registro({
      tipo: 'informe_resello_guardar',
      numero: inf.numero,
      resello: { hora: sellos[0]?.hora ?? new Date().toISOString(), huella, sellos, ...(ots ? { ots } : {}) },
      proximo_resello: proximo,
    });
    console.log(`[conservacion] ${inf.numero} resellado (${sellos.map((s) => s.servicio).join('+')}${ots ? '+Bitcoin' : ''})`);
  }
}

let corriendo = false;
async function vuelta() {
  if (corriendo) return;
  corriendo = true;
  try {
    await completarBitcoin();
    await resellar();
    // Paquetes de «Mandar al estudio» que se subieron y no terminaron en consulta.
    await registro({ tipo: 'prueba_limpiar' });
  } catch (e) {
    console.log(`[conservacion] ${e instanceof Error ? e.message : e}`);
  } finally {
    corriendo = false;
  }
}

/** Lo arranca server/index.ts. CONSERVACION=no lo apaga (por ejemplo, en desarrollo). */
export function iniciarConservacion() {
  if (process.env.CONSERVACION === 'no' || !process.env.MR_SYSTEM_INGEST_URL) return;
  setTimeout(() => void vuelta(), 120_000).unref();
  setInterval(() => void vuelta(), CADA_MS).unref();
  // Recepción de la web: avisa las que quedaron a medias y borra los audios vencidos (server/recepcionMantenimiento.ts).
  setInterval(() => {
    void mantenerRecepcion().catch((e) => console.log(`[recepcion] mantenimiento: ${e instanceof Error ? e.message : e}`));
  }, 15 * 60_000).unref();
}
