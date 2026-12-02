// Tipos de las guías para descargar que arma MR System (endpoint web-notas-publicas,
// ?guias=1 y ?guia=<slug>). Sin JSX: los usa también el servidor (server/guias.ts).
// La referencia es supabase/functions/_shared/guias-core.ts del repo de MR System.
//
// No confundir con las guías escritas a mano en src/data/guias.ts (tipo Guia):
// esas salen del build; estas llegan al vuelo cuando Marco las aprueba.

export type PublicoGuia = 'clientes' | 'colegas';

/** Páginas del medio de la guía (la portada y el cierre son solo imágenes). */
export type PaginaGuia =
  | { tipo: 'problema'; titulo: string; texto: string; dato: { cifra: string; texto: string } | null }
  | { tipo: 'pasos'; titulo: string; pasos: { titulo: string; texto: string; plazo: string | null }[] }
  | { tipo: 'linea_tiempo'; titulo: string; hitos: { cuando: string; que: string }[] }
  | { tipo: 'ejemplo'; titulo: string; situacion: string; que_se_hizo: string; resultado: string }
  | { tipo: 'checklist'; titulo: string; items: { texto: string; bien: boolean }[] }
  | { tipo: 'comparativa'; titulo: string; columnas: [string, string]; filas: { aspecto: string; a: string; b: string }[] }
  | { tipo: 'modelo'; titulo: string; intro: string; texto: string }
  | { tipo: 'normas'; titulo: string; items: { norma: string; articulo: string | null; que_dice: string }[] };

export interface GuiaResumen {
  slug: string;
  titulo: string;
  bajada: string;
  publico: PublicoGuia;
  area: string | null;
  palabra_clave: string;
  portada_url: string | null;
  publicada_at: string;
  updated_at: string;
  meta_title: string | null;
  meta_description: string | null;
}

export interface GuiaCompleta extends GuiaResumen {
  para_quien: string;
  paginas: PaginaGuia[];
  /** Cada página ya dibujada (JPG 1080×1350), en orden: portada, páginas del medio, cierre. */
  imagenes: string[];
  pdf_url: string | null;
  fuentes: { norma: string; articulo: string | null }[];
}
