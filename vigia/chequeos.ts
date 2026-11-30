// Revisiones en vivo: las usa `vigia chequeo` (cada 2 min) y el comando /estado.
// Cada una devuelve { ok, detalle } y no tira nunca.

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statfsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { connect } from 'node:tls';
import { spawnSync } from 'node:child_process';
import { API_LOCAL, DIR_ESTATICO, DIR_SERVIDOR, DIR_VIGIA, SITIO, UNIDADES, fechaCorta, pedir } from './base';

export interface Resultado {
  ok: boolean;
  detalle: string;
  extra?: Record<string, unknown>;
}

const LENTO_MS = 3000;

// --- La web, vista como un visitante --------------------------------------------------------

export async function revisarWeb(): Promise<Resultado & { lenta: boolean; ms: number }> {
  const [home, area, salud] = await Promise.all([
    pedir(`${SITIO}/`),
    pedir(`${SITIO}/areas/laboral-y-art`),
    pedir(`${SITIO}/api/health`),
  ]);
  const fallas: string[] = [];
  if (!home.ok || !home.texto.includes('id="root"')) fallas.push(`la portada (${home.status || home.error})`);
  if (!area.ok) fallas.push(`las páginas de áreas (${area.status || area.error})`);
  if (!salud.ok) fallas.push(`la API del formulario y reservas (${salud.status || salud.error})`);
  const ms = Math.max(home.ms, area.ms);
  return {
    ok: fallas.length === 0,
    lenta: fallas.length === 0 && ms > LENTO_MS,
    ms,
    detalle: fallas.length ? `No responde ${fallas.join(', ')}` : `responde en ${(ms / 1000).toFixed(1).replace('.', ',')} s`,
  };
}

// --- Agenda de Cal.com (usa el mismo endpoint que la web, con su caché) -----------------------

export async function revisarAgenda(): Promise<Resultado & { sinTurnos: boolean }> {
  const r = await pedir(`${API_LOCAL}/api/cal-slots`, { timeoutMs: 15_000 });
  let datos: any = {};
  try {
    datos = JSON.parse(r.texto);
  } catch {
    /* sigue abajo */
  }
  if (!r.ok || !datos.ok) {
    return { ok: false, sinTurnos: false, detalle: `Cal.com no responde (${datos.error || r.status || r.error})` };
  }
  const primero = datos.slots?.[0]?.time ? Date.parse(datos.slots[0].time) : NaN;
  if (!Number.isFinite(primero) || primero - Date.now() > 7 * 86_400_000) {
    return { ok: true, sinTurnos: true, detalle: 'no hay turnos libres en los próximos 7 días' };
  }
  return { ok: true, sinTurnos: false, detalle: `próximo turno libre: ${fechaCorta(primero)}` };
}

// --- Certificados HTTPS ----------------------------------------------------------------------

function diasDeCertificado(host: string): Promise<number> {
  return new Promise((resolve) => {
    const socket = connect({ host, port: 443, servername: host, timeout: 10_000 }, () => {
      const vence = Date.parse(socket.getPeerCertificate().valid_to);
      socket.end();
      resolve(Number.isFinite(vence) ? Math.floor((vence - Date.now()) / 86_400_000) : -1);
    });
    socket.on('error', () => resolve(-1));
    socket.on('timeout', () => {
      socket.destroy();
      resolve(-1);
    });
  });
}

export async function revisarCertificados(): Promise<Resultado & { dias: number }> {
  const dias = Math.min(...(await Promise.all(['www.marcorossi.com.ar', 'marcorossi.com.ar'].map(diasDeCertificado))));
  if (dias < 0) return { ok: false, dias, detalle: 'no pude leer el certificado HTTPS' };
  // Caddy renueva solo unos 30 días antes; si quedan menos de 14 es que la renovación falla.
  return { ok: dias >= 14, dias, detalle: `el certificado vence en ${dias} días` };
}

// --- Archivos de la web iguales a los del último deploy -------------------------------------

function archivos(dir: string): string[] {
  const salida: string[] = [];
  for (const entrada of readdirSync(dir, { withFileTypes: true })) {
    const ruta = join(dir, entrada.name);
    if (entrada.isDirectory()) salida.push(...archivos(ruta));
    else if (entrada.isFile()) salida.push(ruta);
  }
  return salida;
}

const sha256 = (ruta: string) => createHash('sha256').update(readFileSync(ruta)).digest('hex');

export function revisarIntegridad(): Resultado & { cambios: string[] } {
  let manifiesto: { generado: number; archivos: Record<string, string> };
  try {
    manifiesto = JSON.parse(readFileSync(join(DIR_VIGIA, 'manifiesto.json'), 'utf8'));
  } catch {
    return { ok: true, cambios: [], detalle: 'sin manifiesto (se crea en el próximo deploy)' };
  }
  const esperado = manifiesto.archivos;
  const actual: Record<string, string> = {};
  for (const ruta of archivos(DIR_ESTATICO)) actual[`static/${relative(DIR_ESTATICO, ruta)}`] = sha256(ruta);
  if (existsSync(DIR_SERVIDOR)) for (const ruta of archivos(DIR_SERVIDOR)) actual[`server/${relative(DIR_SERVIDOR, ruta)}`] = sha256(ruta);

  const cambios: string[] = [];
  for (const [ruta, hash] of Object.entries(actual)) {
    if (!(ruta in esperado)) cambios.push(`nuevo: ${ruta}`);
    else if (esperado[ruta] !== hash) cambios.push(`modificado: ${ruta}`);
  }
  for (const ruta of Object.keys(esperado)) if (!(ruta in actual)) cambios.push(`borrado: ${ruta}`);

  return cambios.length
    ? { ok: false, cambios, detalle: `${cambios.length} archivos distintos al último deploy` }
    : { ok: true, cambios, detalle: `iguales al último deploy (${fechaCorta(manifiesto.generado)})` };
}

// --- La VPS ----------------------------------------------------------------------------------

export function revisarVps(): Resultado & { disco: number; reinicio: boolean; caidas: string[] } {
  let disco = 0;
  try {
    const s = statfsSync('/');
    disco = Math.round((1 - s.bavail / s.blocks) * 100);
  } catch {
    /* sin dato */
  }
  const reinicio = existsSync('/var/run/reboot-required');
  const caidas = UNIDADES.filter((u) => {
    const r = spawnSync('systemctl', ['is-active', '--quiet', u]);
    return r.status !== 0;
  });
  const partes = [`disco ${disco} %`];
  if (reinicio) partes.push('reinicio pendiente por actualizaciones');
  if (caidas.length) partes.push(`servicios caídos: ${caidas.join(', ')}`);
  return { ok: disco < 85 && caidas.length === 0, disco, reinicio, caidas, detalle: partes.join(' · ') };
}
