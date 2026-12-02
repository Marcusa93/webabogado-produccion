import { createContext, useContext, type ReactNode } from 'react';

// Datos que el servidor ya consiguió al armar la página (por ejemplo, la nota
// de /notas/:slug o la guía de /guias/:slug). Viajan en <script type="application/json" id="datos-iniciales">
// —un bloque de datos, no código: la CSP no lo bloquea— para que el navegador
// arranque con lo mismo que renderizó el servidor y React pueda hidratar sin
// volver a pedirlos.

export type { NotaResumen, Nota, DatosIniciales } from './notasTipos';
export type { GuiaResumen, GuiaCompleta, PaginaGuia, PublicoGuia } from './guiasTipos';
import type { DatosIniciales } from './notasTipos';

const Contexto = createContext<DatosIniciales>({});

export function DatosInicialesProvider({ datos, children }: { datos: DatosIniciales; children: ReactNode }) {
  return <Contexto.Provider value={datos}>{children}</Contexto.Provider>;
}

export const useDatosIniciales = () => useContext(Contexto);

export const ID_DATOS = 'datos-iniciales';

/** En el navegador: los datos que dejó el servidor en la página (o {} si no hay). */
export function leerDatosIniciales(): DatosIniciales {
  if (typeof document === 'undefined') return {};
  try {
    const el = document.getElementById(ID_DATOS);
    return el?.textContent ? (JSON.parse(el.textContent) as DatosIniciales) : {};
  } catch {
    return {};
  }
}

/** Fecha "30 de noviembre de 2026" igual en el servidor y en el navegador (sin depender del ICU de cada uno). */
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export function fechaLarga(iso: string): string {
  // Hora de Tucumán (UTC-3, sin horario de verano).
  const d = new Date(Date.parse(iso) - 3 * 3_600_000);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getUTCDate()} de ${MESES[d.getUTCMonth()]} de ${d.getUTCFullYear()}`;
}
