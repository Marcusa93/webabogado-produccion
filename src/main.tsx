import { lazy, type ComponentType } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.tsx";
import { normalizePath, pageForPath, type PageKey, type Pages } from "./pageRoutes";
// Montserrat servida desde el propio sitio (sin Google Fonts: más rápido y
// sin pasar la IP del visitante a Google antes del consentimiento).
import "@fontsource-variable/montserrat";
import "./index.css";

// Index queda eager: es la página de entrada más común y los visitantes
// llegan ahí en la mayoría de los casos. Lazy-loadearla solo agregaría
// flicker innecesario en la home.
import Index from "./pages/Index";
import { DatosInicialesProvider, leerDatosIniciales } from "./lib/datosIniciales";
import { medirContactos } from "./lib/uso";

type LazyPageKey = Exclude<PageKey, "index">;

// Resto de las pages: se descargan en chunks separados solo cuando el
// router las pide. Vite genera un .js por cada lazy import, así el bundle
// del home no carga el código de /sobre-mi, /herramientas, etc.
const loaders: Record<LazyPageKey, () => Promise<{ default: ComponentType }>> = {
  agendar: () => import("./pages/Agendar"),
  herramientas: () => import("./pages/Herramientas"),
  verificar: () => import("./pages/Verificar"),
  tv: () => import("./pages/Tv"),
  opinar: () => import("./pages/Opinar"),
  contanos: () => import("./pages/ContanosTuCaso"),
  despido: () => import("./pages/CalculadoraDespido"),
  sobreMi: () => import("./pages/SobreMi"),
  privacidad: () => import("./pages/Privacidad"),
  area: () => import("./pages/AreaPage"),
  guias: () => import("./pages/Guias"),
  guia: () => import("./pages/GuiaPage"),
  notas: () => import("./pages/Notas"),
  nota: () => import("./pages/NotaPage"),
  notFound: () => import("./pages/NotFound"),
};

const lazyPages = {} as Record<LazyPageKey, ComponentType>;
for (const page of Object.keys(loaders) as LazyPageKey[]) {
  lazyPages[page] = lazy(loaders[page]);
}

// Lo que el servidor ya buscó para esta página (hoy, las notas de MR System).
const datosIniciales = leerDatosIniciales();

const app = (preloaded: Partial<Pages> = {}) => (
  <BrowserRouter>
    <DatosInicialesProvider datos={datosIniciales}>
      <App pages={{ index: Index, ...lazyPages, ...preloaded }} />
    </DatosInicialesProvider>
  </BrowserRouter>
);

const container = document.getElementById("root")!;

// El build pre-renderiza cada ruta (vite-plugins/seoPrerender.ts) y marca en
// data-prerendered para qué ruta es ese HTML. Si coincide con la URL, React lo
// hidrata; si no (ruta inexistente que cayó en otro HTML), lo reemplaza.
const prerendered = container.firstElementChild ? container.dataset.prerendered : undefined;

// "/herramientas/" recibe el mismo HTML que "/herramientas", pero el router vería
// otra URL (y por ejemplo el menú marcaría distinto el link activo). Se pasa a la
// forma canónica antes de hidratar, sin recargar.
if (prerendered && prerendered !== window.location.pathname && prerendered === normalizePath(window.location.pathname)) {
  const { search, hash } = window.location;
  window.history.replaceState(window.history.state, "", `${prerendered}${search}${hash}`);
}

function servedHtmlMatches(page: PageKey): boolean {
  if (!prerendered) return false;
  if (prerendered === window.location.pathname) return true;
  return prerendered === "/404" && page === "notFound";
}

// Descarga la página de esta URL antes del primer render: así el cliente arranca
// con el mismo HTML del build y no con el fallback del Suspense.
async function preload(page: PageKey): Promise<Partial<Pages>> {
  if (page === "index") return {};
  try {
    return { [page]: (await loaders[page]()).default };
  } catch {
    // Sin el chunk se sigue igual: el Suspense conserva el HTML del build.
    return {};
  }
}

async function start() {
  const page = pageForPath(window.location.pathname);

  if (!prerendered) {
    createRoot(container).render(app());
    return;
  }

  const preloaded = await preload(page);
  if (servedHtmlMatches(page)) {
    hydrateRoot(container, app(preloaded));
  } else {
    createRoot(container).render(app(preloaded));
  }
}

// Clics a WhatsApp, teléfono y mail, sin cookies (resumen semanal del vigía).
medirContactos();

void start();
