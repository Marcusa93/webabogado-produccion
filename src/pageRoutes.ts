import type { ComponentType } from 'react';
import { matchRoutes } from 'react-router-dom';

// Tabla de rutas compartida por el navegador (src/main.tsx) y el pre-render del
// build (src/entry-server.tsx): las dos tienen que armar el mismo árbol para que
// React pueda hidratar el HTML generado sin descartarlo.

export type PageKey = 'index' | 'agendar' | 'herramientas' | 'sobreMi' | 'privacidad' | 'area' | 'guias' | 'guia' | 'notas' | 'nota' | 'verificar' | 'despido' | 'tv' | 'opinar' | 'contanos' | 'notFound';

export type Pages = Record<PageKey, ComponentType>;

// Rutas nuevas: agregarlas arriba del catch-all, darles su página en src/main.tsx
// y src/entry-server.tsx, y sumarlas en vite-plugins/seoPrerender.ts y en el
// @html de deploy/marcorossi.caddy.
export const pageRoutes: { path: string; page: PageKey }[] = [
  { path: '/', page: 'index' },
  { path: '/agendar', page: 'agendar' },
  { path: '/herramientas', page: 'herramientas' },
  { path: '/herramientas/indemnizacion-por-despido', page: 'despido' },
  { path: '/sobre-mi', page: 'sobreMi' },
  { path: '/privacidad', page: 'privacidad' },
  { path: '/areas/:slug', page: 'area' },
  // Guías: las escritas a mano (src/data/guias.ts) salen del build; las de MR System
  // las arma el servidor al vuelo (server/guias.ts), que también sirve /guias.
  { path: '/guias', page: 'guias' },
  { path: '/guias/:slug', page: 'guia' },
  // Notas de MR System: no salen del build, las arma el servidor al vuelo (server/notas.ts).
  { path: '/notas', page: 'notas' },
  { path: '/notas/:slug', page: 'nota' },
  // Adonde lleva el QR de los informes del hasheador (noindex).
  { path: '/verificar', page: 'verificar' },
  // Vidriera para el televisor de la oficina (noindex).
  { path: '/tv', page: 'tv' },
  // Para dejar una opinión sobre el estudio (link y QR de la oficina; noindex).
  { path: '/opinar', page: 'opinar' },
  { path: '/contanos-tu-caso', page: 'contanos' },
  { path: '*', page: 'notFound' },
];

/** Qué página muestra el router para esta URL (mismo criterio que <Routes>). */
export function pageForPath(pathname: string): PageKey {
  return matchRoutes(pageRoutes, pathname)?.[0]?.route.page ?? 'notFound';
}

/** "/sobre-mi/" y "/sobre-mi" son la misma página pre-renderizada. */
export const normalizePath = (pathname: string) => pathname.replace(/\/+$/, '') || '/';
