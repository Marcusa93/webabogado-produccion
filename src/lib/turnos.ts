import { useEffect, useState } from 'react';

// Turnos libres de Cal.com, desde /api/cal-slots (el servidor los guarda 5 min).
// Una sola consulta por visita aunque haya varios componentes que los muestren
// (el cartel de la portada y la lista de Contacto). Si la pestaña queda abierta,
// se vuelve a pedir cada 5 minutos para no ofrecer un horario que ya se ocupó.

export type Turno = { time: string };

const ZONA = 'America/Argentina/Tucuman';
const REFRESCO_MS = 5 * 60_000;

let pedido: { promesa: Promise<Turno[]>; en: number } | null = null;

function pedirTurnos(): Promise<Turno[]> {
  if (pedido && Date.now() - pedido.en < REFRESCO_MS) return pedido.promesa;
  const promesa = fetch('/api/cal-slots')
    .then((r) => r.json())
    .then((d) => (d?.ok && Array.isArray(d.slots) ? (d.slots as Turno[]) : []))
    .catch(() => [] as Turno[]);
  pedido = { promesa, en: Date.now() };
  return promesa;
}

/** null mientras carga; [] si no hay turnos o falló. */
export function useTurnosLibres(): Turno[] | null {
  const [turnos, setTurnos] = useState<Turno[] | null>(null);
  useEffect(() => {
    let vigente = true;
    const cargar = () =>
      pedirTurnos().then((t) => {
        // Por si la pestaña estuvo abierta mucho: nunca un horario ya pasado.
        if (vigente) setTurnos(t.filter((x) => Date.parse(x.time) > Date.now()));
      });
    cargar();
    const intervalo = window.setInterval(() => {
      if (document.visibilityState === 'visible') cargar();
    }, REFRESCO_MS);
    return () => {
      vigente = false;
      window.clearInterval(intervalo);
    };
  }, []);
  return turnos;
}

const diaEnZona = (fecha: Date) => fecha.toLocaleDateString('en-CA', { timeZone: ZONA });

/** "hoy a las 17:30", "mañana a las 9:00" o "el jueves 3 a las 10:00". */
export function cuandoEs(iso: string, ahora = new Date()): string {
  const fecha = new Date(iso);
  const hora = fecha.toLocaleTimeString('es-AR', { timeZone: ZONA, hour: 'numeric', minute: '2-digit', hourCycle: 'h23' }).replace(/^0(?=\d:)/, '');
  const dia = diaEnZona(fecha);
  if (dia === diaEnZona(ahora)) return `hoy a las ${hora}`;
  if (dia === diaEnZona(new Date(ahora.getTime() + 86_400_000))) return `mañana a las ${hora}`;
  const nombre = fecha.toLocaleDateString('es-AR', { timeZone: ZONA, weekday: 'long', day: 'numeric' });
  return `el ${nombre} a las ${hora}`;
}
