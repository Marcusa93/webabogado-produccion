import { renderToStaticMarkup, renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom";
import App from "./App";
import type { Pages } from "./pageRoutes";
import Index from "./pages/Index";
import Agendar from "./pages/Agendar";
import Herramientas from "./pages/Herramientas";
import Verificar from "./pages/Verificar";
import Opinar from "./pages/Opinar";
import ContanosTuCaso from "./pages/ContanosTuCaso";
import Tv, { TvPantalla, TV_CSS } from "./pages/Tv";
import CalculadoraDespido from "./pages/CalculadoraDespido";
import SobreMi from "./pages/SobreMi";
import Privacidad from "./pages/Privacidad";
import AreaPage from "./pages/AreaPage";
import Guias from "./pages/Guias";
import GuiaPage from "./pages/GuiaPage";
import Notas from "./pages/Notas";
import NotaPage from "./pages/NotaPage";
import { DatosInicialesProvider, type DatosIniciales } from "./lib/datosIniciales";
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
  verificar: Verificar,
  tv: Tv,
  opinar: Opinar,
  contanos: ContanosTuCaso,
  despido: CalculadoraDespido,
  sobreMi: SobreMi,
  privacidad: Privacidad,
  area: AreaPage,
  guias: Guias,
  guia: GuiaPage,
  notas: Notas,
  nota: NotaPage,
  notFound: NotFound,
};

// `datos`: lo que la página necesita y no está en el código (las notas de MR
// System). El servidor (server/notas.ts) llama a render en cada pedido de /notas.
export function render(url: string, datos: DatosIniciales = {}): string {
  return renderToString(
    <StaticRouter location={url}>
      <DatosInicialesProvider datos={datos}>
        <App pages={pages} />
      </DatosInicialesProvider>
    </StaticRouter>,
  );
}

// /tv: página aparte para el televisor de la oficina, sin React en el navegador (ver src/pages/Tv.tsx).
export function renderTv(): { body: string; css: string } {
  return { body: renderToStaticMarkup(<TvPantalla />), css: TV_CSS };
}
