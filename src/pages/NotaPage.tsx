import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronDown, MessageCircle } from 'lucide-react';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import { PedirOpinion } from '@/components/Opiniones';
import BookingButton from '@/components/BookingButton';
import { areas, areaPath } from '@/data/areas';
import { MarkdownSimple } from '@/lib/markdownSimple';
import { fechaLarga, useDatosIniciales, type Nota } from '@/lib/datosIniciales';
import { useWhatsappHref } from '@/lib/whatsapp';
import { trackWhatsAppClick } from '@/lib/analytics';
import { usePageMeta } from '@/hooks/usePageMeta';
import NotFound from './NotFound';

type Estado = { tipo: 'cargando' } | { tipo: 'lista'; nota: Nota } | { tipo: 'no-existe' };

/**
 * /notas/:slug — nota del estudio redactada en MR System y aprobada por Marco.
 * No sale del build: la arma el servidor al vuelo (server/notas.ts) y llega con
 * sus datos en la página. Si se entra navegando dentro del sitio, la pide a /api/notas.
 */
export default function NotaPage() {
  const { slug = '' } = useParams();
  const iniciales = useDatosIniciales();
  const inicial = iniciales.nota?.slug === slug ? iniciales.nota : undefined;
  const [estado, setEstado] = useState<Estado>(inicial ? { tipo: 'lista', nota: inicial } : { tipo: 'cargando' });

  useEffect(() => {
    if (inicial) return;
    let vigente = true;
    setEstado({ tipo: 'cargando' });
    fetch(`/api/notas?slug=${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => vigente && setEstado(d?.nota ? { tipo: 'lista', nota: d.nota } : { tipo: 'no-existe' }))
      .catch(() => vigente && setEstado({ tipo: 'no-existe' }));
    return () => {
      vigente = false;
    };
  }, [slug, inicial]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  const nota = estado.tipo === 'lista' ? estado.nota : undefined;
  usePageMeta(
    nota
      ? {
          title: nota.meta_title || `${nota.titulo} | Estudio Marco Rossi`,
          description: nota.meta_description || nota.bajada || nota.titulo,
          path: `/notas/${nota.slug}`,
        }
      : null,
  );

  const whatsappHref = useWhatsappHref(nota ? `Hola, leí la nota «${nota.titulo}» y quiero consultar mi caso.` : undefined);

  if (estado.tipo === 'no-existe') return <NotFound />;

  const area = nota?.area ? areas.find((a) => a.slug === nota.area) : undefined;

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navigation />

      <main className="flex-1 pt-28 md:pt-36 pb-16">
        <article className="section-container">
          <nav aria-label="Ruta de navegación" className="text-xs font-bold text-foreground/60 mb-6">
            <Link to="/" className="hover:text-accent transition-colors">
              Inicio
            </Link>
            <span className="mx-2">/</span>
            <Link to="/notas" className="hover:text-accent transition-colors">
              Notas
            </Link>
            {nota && (
              <>
                <span className="mx-2">/</span>
                <span className="text-foreground/80">{nota.titulo}</span>
              </>
            )}
          </nav>

          {!nota ? (
            <div className="max-w-3xl flex flex-col gap-4" aria-busy="true">
              <div className="h-10 w-3/4 rounded-xl bg-foreground/10 animate-pulse" />
              <div className="h-5 w-full rounded bg-foreground/10 animate-pulse" />
              <div className="h-5 w-5/6 rounded bg-foreground/10 animate-pulse" />
            </div>
          ) : (
            <>
              <header className="max-w-3xl mb-10 md:mb-12">
                <h1 className="text-3xl md:text-5xl font-black text-foreground font-montserrat leading-tight mb-5">{nota.titulo}</h1>
                {nota.bajada && <p className="text-base md:text-xl text-foreground/70 leading-relaxed font-medium mb-4">{nota.bajada}</p>}
                <p className="text-xs font-bold uppercase tracking-widest text-foreground/60">
                  Por Marco Rossi · {fechaLarga(nota.publicada_at)}
                  {area && (
                    <>
                      {' · '}
                      <Link to={areaPath(area.slug)} className="underline underline-offset-4 hover:text-accent">
                        {area.title}
                      </Link>
                    </>
                  )}
                </p>
              </header>

              <div className="max-w-3xl flex flex-col gap-4">
                <MarkdownSimple texto={nota.cuerpo} />

                {nota.fuentes.length > 0 && (
                  <aside className="mt-6 p-5 rounded-2xl bg-card border border-foreground/10">
                    <h2 className="text-sm font-black uppercase tracking-widest text-foreground/70 mb-3">Normas citadas</h2>
                    <ul className="flex flex-col gap-1 text-sm text-foreground/80">
                      {nota.fuentes.map((f) => (
                        <li key={`${f.norma}-${f.articulo ?? ''}`}>
                          {f.norma}
                          {f.articulo ? `, ${f.articulo}` : ''}
                        </li>
                      ))}
                    </ul>
                  </aside>
                )}

                <section className="mt-8 p-6 md:p-8 rounded-[2rem] bg-card border-2 border-accent/30 flex flex-col gap-4">
                  <h2 className="text-xl md:text-2xl font-black text-foreground font-montserrat">¿Tenés un caso así?</h2>
                  <p className="text-foreground/70 leading-relaxed">
                    Esta nota es información general y no reemplaza una consulta. En el diagnóstico inicial, sin cargo y de 20
                    minutos, vemos tu situación y te decimos cómo seguir.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <BookingButton source={`nota-${nota.slug}`} area={nota.area ?? undefined} label="Diagnóstico inicial sin cargo" variant="primary" />
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackWhatsAppClick(`nota-${nota.slug}`)}
                      className="btn-interactive w-full sm:w-auto min-h-[52px] inline-flex items-center justify-center gap-2 px-6 sm:px-8 py-4 text-white font-bold rounded-xl shadow-lg transition-all duration-300 text-base bg-[var(--whatsapp-btn)] hover:bg-[var(--whatsapp-btn-hover)]"
                    >
                      <MessageCircle size={20} className="fill-white" />
                      Escribinos por WhatsApp
                    </a>
                  </div>
                </section>

                {nota.faqs.length > 0 && (
                  <section className="mt-8">
                    <h2 className="text-2xl md:text-3xl font-black font-montserrat text-foreground mb-6">Preguntas frecuentes</h2>
                    <div className="space-y-3">
                      {nota.faqs.map((faq) => (
                        <details
                          key={faq.q}
                          className="group rounded-2xl bg-card border border-foreground/10 p-5 md:p-6 [&_summary::-webkit-details-marker]:hidden"
                        >
                          <summary className="flex items-center justify-between gap-4 cursor-pointer list-none font-bold text-foreground text-base md:text-lg">
                            {faq.q}
                            <ChevronDown size={20} className="shrink-0 text-foreground/40 transition-transform group-open:rotate-180" />
                          </summary>
                          <p className="mt-4 text-foreground/70 leading-relaxed">{faq.a}</p>
                        </details>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            </>
          )}
        </article>
        <PedirOpinion desde="nota" origen="web" titulo="¿Te sirvió esta nota?" texto="Contanos en un minuto qué te pareció el estudio. Nos ayuda a seguir escribiendo." />
      </main>

      <Footer />
    </div>
  );
}
