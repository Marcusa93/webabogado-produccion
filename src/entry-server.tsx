import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom";
import App from "./App";
import type { Pages } from "./pageRoutes";
import Index from "./pages/Index";
import Agendar from "./pages/Agendar";
import Herramientas from "./pages/Herramientas";
import SobreMi from "./pages/SobreMi";
import Privacidad from "./pages/Privacidad";
import AreaPage from "./pages/AreaPage";
import Guias from "./pages/Guias";
import GuiaPage from "./pages/GuiaPage";
import NotFound from "./pages/NotFound";

// Entrada del pre-render: vite-plugins/seoPrerender.ts la compila para Node al
// final del build y escribe el HTML de cada ruta dentro de <div id="root">.
// Las páginas van directas (sin lazy) para que el HTML salga completo de una.
// Lo que depende del navegador (window, localStorage, Cal.com, three.js...) se
// monta en useEffect, que en el servidor no corre.

const pages: Pages = {
  index: Index,
  agendar: Agendar,
  herramientas: Herramientas,
  sobreMi: SobreMi,
  privacidad: Privacidad,
  area: AreaPage,
  guias: Guias,
  guia: GuiaPage,
  notFound: NotFound,
};

export function render(url: string): string {
  return renderToString(
    <StaticRouter location={url}>
      <App pages={pages} />
    </StaticRouter>,
  );
}
