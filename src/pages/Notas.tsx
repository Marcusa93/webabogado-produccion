import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import { areas } from '@/data/areas';
import { fechaLarga, useDatosIniciales, type NotaResumen } from '@/lib/datosIniciales';
import { usePageMeta } from '@/hooks/usePageMeta';
import { META_NOTAS } from '@/data/notas';

/** /notas — notas publicadas desde MR System. La arma el servidor al vuelo (server/notas.ts). */
export default function Notas() {
  const iniciales = useDatosIniciales();
  const [notas, setNotas] = useState<NotaResumen[] | null>(iniciales.notas ?? null);
  usePageMeta(META_NOTAS);

  useEffect(() => {
    window.scrollTo(0, 0);
    if (iniciales.notas) return;
    fetch('/api/notas')
      .then((r) => (r.ok ? r.json() : { notas: [] }))
      .then((d) => setNotas(Array.isArray(d?.notas) ? d.notas : []))
      .catch(() => setNotas([]));
  }, [iniciales.notas]);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navigation />

      <main className="flex-1 pt-28 md:pt-36 pb-16">
        <div className="section-container">
          <header className="max-w-3xl mb-10 md:mb-14">
            <h1 className="text-3xl md:text-5xl font-black text-foreground font-montserrat leading-tight mb-5">Notas del estudio</h1>
            <p className="text-base md:text-xl text-foreground/70 leading-relaxed font-medium">
              Novedades legales, fallos y cambios de normas que te pueden afectar, explicados sin vueltas.
            </p>
          </header>

          {notas === null ? (
            <div className="grid gap-5 md:grid-cols-2 max-w-5xl" aria-busy="true">
              {[0, 1].map((i) => (
                <div key={i} className="h-48 rounded-[2rem] bg-foreground/10 animate-pulse" />
              ))}
            </div>
          ) : notas.length === 0 ? (
            <p className="max-w-3xl text-foreground/70 text-lg">
              Muy pronto vas a encontrar acá las primeras notas. Mientras tanto, podés{' '}
              <Link to="/agendar" className="font-bold text-foreground underline underline-offset-4 hover:text-accent">
                reservar el diagnóstico inicial sin cargo
              </Link>
              .
            </p>
          ) : (
            <ul className="grid gap-5 md:grid-cols-2 max-w-5xl">
              {notas.map((n) => (
                <li key={n.slug}>
                  <Link
                    to={`/notas/${n.slug}`}
                    className="group h-full flex flex-col gap-3 p-6 md:p-8 rounded-[2rem] bg-card border border-foreground/10 hover:border-accent/40 transition-colors"
                  >
                    <span className="text-xs font-bold uppercase tracking-widest text-accent">
                      {fechaLarga(n.publicada_at)}
                      {n.area ? ` · ${areas.find((a) => a.slug === n.area)?.title ?? ''}` : ''}
                    </span>
                    <h2 className="text-xl md:text-2xl font-black text-foreground font-montserrat leading-snug">{n.titulo}</h2>
                    {n.bajada && <p className="text-foreground/70 leading-relaxed">{n.bajada}</p>}
                    <span className="mt-auto inline-flex items-center gap-2 font-bold text-foreground group-hover:text-accent transition-colors">
                      Leer la nota <ArrowRight size={18} aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
