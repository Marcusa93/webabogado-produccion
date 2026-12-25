// Control de la recepción de la web (/contanos-tu-caso), cada 15 minutos desde server/conservacion.ts.
// MR System (ingesta-web/recepcion.ts) marca las que quedaron a medias, avisa por campana y push, borra los audios
// vencidos y devuelve las cortadas una sola vez; de acá sale el Telegram.

import { registro } from './registroInformes';
import { sendTelegramMessage, tgEscape } from '../src/lib/telegram.js';

export interface Cortada {
  nombre: string;
  telefono: string;
  area: string;
  urgente: boolean;
  resumen: string;
  dicho: string;
}

export function mensajeCortada(c: Cortada): string {
  const relato = c.resumen || c.dicho;
  return [
    `<b>${c.urgente ? 'URGENTE · ' : ''}Consulta web a medias</b>`,
    [c.nombre, `${c.telefono} (sin confirmar)`, c.area].filter(Boolean).map(tgEscape).join(' · '),
    'Empezó a contar su caso y se fue antes de terminar.',
    relato ? `\n<i>${tgEscape(relato)}</i>` : '',
    '\nEstá en MR System › Consultas.',
  ].filter(Boolean).join('\n');
}

export async function mantenerRecepcion(): Promise<void> {
  // Hasta 20 cortadas por vuelta: puede tardar más que los 10 segundos de siempre.
  const r = await registro({ tipo: 'recepcion_mantenimiento' }, 60_000);
  if (r.status !== 200) {
    console.log(`[recepcion] mantenimiento: HTTP ${r.status}`);
    return;
  }
  const cortadas: Cortada[] = Array.isArray(r.datos?.cortadas) ? r.datos.cortadas : [];
  for (const c of cortadas) {
    // No vuelven a venir: si Telegram falla, se prueba una vez más.
    let envio = await sendTelegramMessage(mensajeCortada(c));
    if (!envio.ok) {
      await new Promise((listo) => setTimeout(listo, 3_000));
      envio = await sendTelegramMessage(mensajeCortada(c));
    }
    console.log(`[recepcion] a medias: Telegram ${envio.ok ? 'enviado' : `falló (${envio.error})`}`);
  }
}
