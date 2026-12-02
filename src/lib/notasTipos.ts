// Tipos de las notas de MR System (endpoint web-notas-publicas). Sin JSX: los usa
// también el servidor (server/notas.ts).

import type { GuiaCompleta, GuiaResumen } from './guiasTipos';

export interface NotaResumen {
  slug: string;
  titulo: string;
  bajada: string | null;
  area: string | null;
  meta_title: string | null;
  meta_description: string | null;
  publicada_at: string;
  updated_at: string;
}

export interface Nota extends NotaResumen {
  cuerpo: string;
  faqs: { q: string; a: string }[];
  fuentes: { norma: string; articulo?: string | null }[];
}

export interface DatosIniciales {
  notas?: NotaResumen[];
  nota?: Nota;
  /** Guías de MR System para /guias (las escritas a mano salen de src/data/guias.ts). */
  guias?: GuiaResumen[];
  guia?: GuiaCompleta;
}
