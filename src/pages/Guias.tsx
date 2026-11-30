import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import { areas } from '@/data/areas';
import { guiaPath, guiasPublicadas } from '@/data/guias';
import { pagesMeta } from '@/data/seo';
import { usePageMeta } from '@/hooks/usePageMeta';
import NotFound from './NotFound';

/** /guias — listado de guías publicadas. Sin guías publicadas, la sección no existe. */
export default function Guias() {
  const lista = guiasPublicadas();
  usePageMeta(lista.length ? pagesMeta.guias : null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  if (!lista.length) return <NotFound />;

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navigation />

      <main className="flex-1 pt-28 md:pt-36 pb-16">
        <div className="section-container">
          <header className="max-w-3xl mb-10 md:mb-14">
            <h1 className="text-3xl md:text-5xl font-black text-foreground font-montserrat leading-tight mb-5">
              Guías prácticas
            </h1>
            <p className="text-base md:text-xl text-foreground/70 leading-relaxed font-medium">
              Qué hacer, qué guardar y qué te corresponde en los problemas legales más comunes, explicado sin vueltas.
            </p>
          </header>

          <ul className="grid gap-5 md:grid-cols-2 max-w-5xl">
            {lista.map((g) => (
              <li key={g.slug}>
                <Link
                  to={guiaPath(g.slug)}
                  className="group h-full flex flex-col gap-3 p-6 md:p-8 rounded-[2rem] bg-card border border-foreground/10 hover:border-accent/40 transition-colors"
                >
                  <span className="text-xs font-bold uppercase tracking-widest text-accent">
                    {areas.find((a) => a.slug === g.area)?.title}
                  </span>
                  <h2 className="text-xl md:text-2xl font-black text-foreground font-montserrat leading-snug">{g.titulo}</h2>
                  <p className="text-foreground/70 leading-relaxed">{g.resumen}</p>
                  <span className="mt-auto inline-flex items-center gap-2 font-bold text-foreground group-hover:text-accent transition-colors">
                    Leer la guía <ArrowRight size={18} aria-hidden="true" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </main>

      <Footer />
    </div>
  );
}
