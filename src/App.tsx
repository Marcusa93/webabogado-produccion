import { Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Routes, Route, useLocation } from "react-router-dom";
import Analytics from "./components/Analytics";
import CookieBanner from "./components/CookieBanner";
import { pageRoutes, type Pages } from "./pageRoutes";

// Fallback minimalista para navegaciones a rutas lazy mientras se descarga
// el chunk. Reusa colores de marca y queda invisible si el chunk ya estaba
// en cache (transición instantánea).
const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <div className="flex flex-col items-center gap-3">
      <div className="w-10 h-10 border-4 border-foreground/10 border-t-accent rounded-full animate-spin" />
      <span className="text-[10px] font-bold tracking-[0.2em] text-foreground/40 uppercase">
        Cargando
      </span>
    </div>
  </div>
);

// El router lo pone quien monta la app: BrowserRouter en el navegador
// (src/main.tsx) y StaticRouter en el pre-render (src/entry-server.tsx).
// Las páginas también llegan de afuera: lazy en el navegador, directas en el
// pre-render, así el HTML del build sale con el contenido de cada página.
const App = ({ pages }: { pages: Pages }) => {
  // En /tv (el televisor de la oficina) no hay visitantes: sin analítica ni banner de cookies.
  const enTv = useLocation().pathname.replace(/\/$/, "") === "/tv";
  return (
    <>
      <Toaster />
      <Sonner />
      {!enTv && <Analytics />}
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {pageRoutes.map(({ path, page }) => {
            const Page = pages[page];
            return <Route key={path} path={path} element={<Page />} />;
          })}
        </Routes>
      </Suspense>
      {!enTv && <CookieBanner />}
    </>
  );
};

export default App;
