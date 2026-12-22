import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import { areas } from '@/data/areas';
import { guiaPath, guiasPublicadas } from '@/data/guias';
import { pagesMeta } from '@/data/seo';
import { useDatosIniciales, type GuiaResumen } from '@/lib/datosIniciales';
import { usePageMeta } from '@/hooks/usePageMeta';
import NotFound from './NotFound';

interface Tarjeta {
  slug: string;
  titulo: string;
  resumen: string;
  area: string | null;
  fecha: string;
  portada: string | null;
  paraColegas: boolean;
}

const fechaMs = (iso: string) => {
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
};

/**
 * /guias — las guías escritas a mano y publicadas (src/data/guias.ts) más las
 * guías para descargar de MR System. El servidor arma la página al vuelo
 * (server/guias.ts) y deja las de MR System en la página; si se entra navegando,
 * las pide a /api/guias. Si un slug está en las dos, gana la escrita a mano.
 * Sin ninguna guía, la sección no existe.
 */
// En la lista de la serie, sin el prefijo que repite cada título ("IA para abogados: pedir…" → "Pedir…").
const tituloEnSerie = (t: string) => {
  const sin = t.replace(/^IA para abogados:\s*/i, '');
  return sin.charAt(0).toUpperCase() + sin.slice(1);
};

export default function Guias() {
  const iniciales = useDatosIniciales();
  const [dinamicas, setDinamicas] = useState<GuiaResumen[] | null>(iniciales.guias ?? null);

  useEffect(() => {
    window.scrollTo(0, 0);
    if (iniciales.guias) return;
    let vigente = true;
    fetch('/api/guias')
      .then((r) => (r.ok ? r.json() : { guias: [] }))
      .then((d) => vigente && setDinamicas(Array.isArray(d?.guias) ? d.guias : []))
      .catch(() => vigente && setDinamicas([]));
    return () => {
      vigente = false;
    };
  }, [iniciales.guias]);

  const publicadas = guiasPublicadas();
  const slugsEstaticos = new Set(publicadas.map((g) => g.slug));
  // La serie de IA para colegas va aparte y en su orden (es el material del curso), no por fecha.
  const serieIA = publicadas.filter((g) => g.publico === 'colegas');
  const estaticas = publicadas.filter((g) => g.publico !== 'colegas');
  const lista: Tarjeta[] = [
    ...estaticas.map((g) => ({
      slug: g.slug,
      titulo: g.titulo,
      resumen: g.resumen,
      area: g.area,
      fecha: g.actualizada,
      portada: null,
      paraColegas: false,
    })),
    ...(dinamicas ?? [])
      .filter((g) => !slugsEstaticos.has(g.slug))
      .map((g) => ({
        slug: g.slug,
        titulo: g.titulo,
        resumen: g.bajada,
        area: g.area,
        fecha: g.publicada_at,
        portada: g.portada_url,
        paraColegas: g.publico === 'colegas',
      })),
  ].sort((a, b) => fechaMs(b.fecha) - fechaMs(a.fecha));

  const cargando = dinamicas === null && lista.length === 0;
  const hay = lista.length > 0 || serieIA.length > 0;
  usePageMeta(hay ? pagesMeta.guias : null);

  if (!cargando && !hay) return <NotFound />;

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

          {serieIA.length > 0 && (
            <section aria-labelledby="serie-ia" className="max-w-5xl mb-12 md:mb-16 p-6 md:p-10 rounded-[2rem] bg-[#0a1929] text-white">
              <p className="text-xs font-bold uppercase tracking-widest text-white/60">Para colegas · Material del curso</p>
              <h2 id="serie-ia" className="mt-2 text-2xl md:text-3xl font-black font-montserrat leading-tight">
                IA en el estudio jurídico, paso a paso
              </h2>
              <p className="mt-3 max-w-2xl text-white/75 leading-relaxed">
                Cómo hacer cada cosa en Claude, ChatGPT y Gemini: qué se puede gratis, qué desbloquea pagar y qué cuidar del secreto profesional.
              </p>
              <ol className="mt-6 grid gap-3 md:grid-cols-2">
                {serieIA.map((g, i) => (
                  <li key={g.slug}>
                    <Link
                      to={guiaPath(g.slug)}
                      className="group h-full flex items-start gap-4 p-4 md:p-5 rounded-2xl bg-white/[0.06] border border-white/10 hover:border-white/40 transition-colors"
                    >
                      <span className="shrink-0 w-9 h-9 rounded-xl bg-white text-[#0a1929] flex items-center justify-center font-black">{i + 1}</span>
                      <span className="flex-1 min-w-0">
                        <span className="block font-bold leading-snug">{tituloEnSerie(g.titulo)}</span>
                        <span className="mt-1 block text-sm text-white/65 leading-snug">{g.resumen}</span>
                      </span>
                      <ArrowRight size={18} aria-hidden="true" className="shrink-0 mt-1 text-white/50 group-hover:text-white transition-colors" />
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {cargando ? (
            <div className="grid gap-5 md:grid-cols-2 max-w-5xl" aria-busy="true">
              {[0, 1].map((i) => (
                <div key={i} className="h-48 rounded-[2rem] bg-foreground/10 animate-pulse" />
              ))}
            </div>
          ) : (
            <ul className="grid gap-5 md:grid-cols-2 max-w-5xl">
              {lista.map((g) => (
                <li key={g.slug}>
                  <Link
                    to={guiaPath(g.slug)}
                    className="group h-full flex gap-5 p-6 md:p-8 rounded-[2rem] bg-card border border-foreground/10 hover:border-accent/40 transition-colors"
                  >
                    {g.portada && (
                      <img
                        src={g.portada}
                        alt=""
                        width={1080}
                        height={1350}
                        loading="lazy"
                        decoding="async"
                        className="hidden sm:block w-24 md:w-28 shrink-0 self-start h-auto aspect-[4/5] object-cover rounded-xl border border-foreground/10"
                      />
                    )}
                    <div className="flex-1 flex flex-col gap-3 min-w-0">
                      <span className="text-xs font-bold uppercase tracking-widest text-accent">
                        {areas.find((a) => a.slug === g.area)?.title ?? 'Guía'}
                        {g.paraColegas && ' · Para colegas'}
                      </span>
                      <h2 className="text-xl md:text-2xl font-black text-foreground font-montserrat leading-snug">{g.titulo}</h2>
                      {g.resumen && <p className="text-foreground/70 leading-relaxed">{g.resumen}</p>}
                      <span className="mt-auto inline-flex items-center gap-2 font-bold text-foreground group-hover:text-accent transition-colors">
                        Leer la guía <ArrowRight size={18} aria-hidden="true" />
                      </span>
                    </div>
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
