import type { Causa } from './calculo';

/** Cómo terminó la relación, en palabras de la persona (pantalla e informe PDF). */
export const CAUSAS: Record<Causa, string> = {
  sin_causa: 'Despido sin causa',
  indirecto: 'Despido indirecto (me consideré despedido)',
  con_causa: 'Despido con causa',
  renuncia: 'Renuncia',
  acuerdo: 'Acuerdo de desvinculación',
};
