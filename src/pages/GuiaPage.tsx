import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, ChevronDown, GraduationCap, MessageCircle, Stamp } from 'lucide-react';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import BookingButton from '@/components/BookingButton';
import BarraFija from '@/components/BarraFija';
import GuiaDinamica from '@/components/GuiaDinamica';
import { areas, areaPath } from '@/data/areas';
import { guiaPath, guiasPublicadas, type Guia, type ModoSellar, type SeccionGuia } from '@/data/guias';
import { useWhatsappHref } from '@/lib/whatsapp';
import { trackWhatsAppClick } from '@/lib/analytics';
import { usePageMeta } from '@/hooks/usePageMeta';
import { contarUso } from '@/lib/uso';
import EnlaceCalculadora from '@/components/despido/EnlaceCalculadora';
import { NavegacionSerie, PasosPorIA, PedidoParaCopiar, Preparacion, RecuadroCuidado, TablaGuia } from '@/components/BloquesGuiaIA';

/** Cursos de IA para abogados (plataforma de cursos del estudio). */
const CURSOS_URL = 'https://cursos.marcorossi.com.ar/';

const fechaLarga = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/**
 * /guias/:slug — una guía práctica. Primero las escritas a mano y publicadas
 * (src/data/guias.ts, salen del build); si el slug no es de ninguna, la guía para
 * descargar de MR System (components/GuiaDinamica.tsx, la arma el servidor al vuelo).
 * Si el slug existe en las dos, gana la escrita a mano.
 */
export default function GuiaPage() {
  const { slug = '' } = useParams();
  const estatica = guiasPublicadas().find((g) => g.slug === slug);
  return estatica ? <GuiaEstatica guia={estatica} /> : <GuiaDinamica slug={slug} />;
}

const BOTON_MODO: Record<ModoSellar, string> = {
  foto: 'Sellar fotos o videos',
  chat: 'Sellar un chat de WhatsApp',
  web: 'Sellar una página web',
  archivo: 'Sellar un PDF o documento',
  texto: 'Sellar un texto',
};

/** Lleva de la guía a «Sellá tu prueba», abierta en el modo que corresponde. */
function RecuadroSellar({ sellar, guia }: { sellar: NonNullable<SeccionGuia['sellar']>; guia: string }) {
  return (
    <aside className="mt-2 p-5 md:p-6 rounded-[1.5rem] bg-[#0a1929] text-white border border-white/10 flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 shrink-0 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center">
          <Stamp size={20} aria-hidden="true" />
        </div>
        <p className="text-sm md:text-base text-white/80 leading-relaxed">{sellar.texto}</p>
      </div>
      <div className="flex flex-col sm:flex-row flex-wrap gap-2.5">
        {sellar.modos.map((modo) => (
          <Link
            key={modo}
            to={`/herramientas#sellar-${modo}`}
            onClick={() => contarUso('guia_a_sellar', `${guia}-${modo}`)}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0a1929] font-black text-xs uppercase tracking-widest transition-colors"
          >
            {BOTON_MODO[modo]} <ArrowRight size={14} aria-hidden="true" />
          </Link>
        ))}
      </div>
    </aside>
  );
}

function GuiaEstatica({ guia }: { guia: Guia }) {
  const area = areas.find((a) => a.slug === guia.area);
  // Serie «IA en el estudio jurídico»: las guías para colegas, en el orden en que se publican.
  const serie = guia.publico === 'colegas' ? guiasPublicadas().filter((g) => g.publico === 'colegas') : [];
  const enSerie = serie.findIndex((g) => g.slug === guia.slug);

  usePageMeta({ title: guia.metaTitle, description: guia.metaDescription, path: guiaPath(guia.slug) });

  const whatsappHref = useWhatsappHref(`Hola, leí la guía «${guia.titulo}» y quiero consultar mi caso.`);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [guia.slug]);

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
            <Link to="/guias" className="hover:text-accent transition-colors">
              Guías
            </Link>
            <span className="mx-2">/</span>
            <span className="text-foreground/80">{guia.titulo}</span>
          </nav>

          <header className="max-w-3xl mb-10 md:mb-14">
            {enSerie >= 0 && (
              <p className="text-xs font-bold uppercase tracking-widest text-accent mb-3">
                <Link to="/guias" className="hover:underline underline-offset-4">IA en el estudio jurídico</Link> · Guía {enSerie + 1} de {serie.length}
              </p>
            )}
            <h1 className="text-3xl md:text-5xl font-black text-foreground font-montserrat leading-tight mb-5">{guia.titulo}</h1>
            <p className="text-base md:text-xl text-foreground/70 leading-relaxed font-medium mb-4">{guia.resumen}</p>
            <p className="text-xs font-bold uppercase tracking-widest text-foreground/60">
              Actualizada el {fechaLarga(guia.actualizada)}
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

          <Preparacion guia={guia} />

          <div className="max-w-3xl flex flex-col gap-10">
            {guia.secciones.map((s, i) => (
              <section key={s.titulo} id={`seccion-${i + 1}`} className="flex flex-col gap-3 scroll-mt-28">
                <h2 className="text-xl md:text-2xl font-black text-foreground font-montserrat">
                  <span className="text-accent mr-2 tabular-nums">{i + 1}.</span>
                  {s.titulo}
                </h2>
                {s.parrafos.map((p) => (
                  <p key={p} className="text-foreground/80 leading-relaxed text-base md:text-lg">
                    {p}
                  </p>
                ))}
                {s.lista && (
                  <ul className="list-disc pl-6 space-y-1.5 text-foreground/80 leading-relaxed text-base md:text-lg">
                    {s.lista.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                )}
                {s.sellar && <RecuadroSellar sellar={s.sellar} guia={guia.slug} />}
                {s.calculadora && <EnlaceCalculadora origen="guia" texto={s.calculadora.texto} oscuro className="mt-2" />}
                {s.tabla && <TablaGuia tabla={s.tabla} />}
                {s.ias && <PasosPorIA ias={s.ias} guia={guia.slug} seccion={i + 1} />}
                {s.pedido && <PedidoParaCopiar pedido={s.pedido} guia={guia.slug} />}
                {s.cuidado && <RecuadroCuidado texto={s.cuidado} />}
              </section>
            ))}

            {enSerie >= 0 && <NavegacionSerie serie={serie} actual={enSerie} />}

            {guia.publico === 'colegas' ? (
              <section className="p-6 md:p-8 rounded-[2rem] bg-card border-2 border-accent/30 flex flex-col gap-4">
                <h2 className="text-xl md:text-2xl font-black text-foreground font-montserrat">Aprendelo en vivo, con casos reales</h2>
                <p className="text-foreground/70 leading-relaxed">
                  En los cursos del estudio lo hacemos paso a paso con tu propia cuenta: proyectos, skills, conectores y
                  agentes, con ejemplos del ejercicio profesional en Argentina y cuidando el secreto profesional.
                </p>
                <a
                  href={CURSOS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => contarUso('guia_a_curso', guia.slug)}
                  className="btn-interactive self-start min-h-[52px] inline-flex items-center justify-center gap-2 px-6 sm:px-8 py-4 rounded-xl bg-[#0a1929] hover:bg-[#13304d] text-white font-bold text-base transition-colors"
                >
                  <GraduationCap size={20} aria-hidden="true" />
                  Ver los cursos de IA para abogados
                </a>
              </section>
            ) : (
            <section className="p-6 md:p-8 rounded-[2rem] bg-card border-2 border-accent/30 flex flex-col gap-4">
              <h2 className="text-xl md:text-2xl font-black text-foreground font-montserrat">¿Te pasó algo parecido?</h2>
              <p className="text-foreground/70 leading-relaxed">
                Cada caso es distinto: esta guía es información general y no reemplaza una consulta. En el diagnóstico
                inicial, sin cargo y de 20 minutos, vemos tu situación y te decimos cómo seguir.
              </p>
              <div className="flex flex-col sm:flex-row gap-3">
                <BookingButton source={`guia-${guia.slug}`} area={guia.area} label="Diagnóstico inicial sin cargo" variant="primary" />
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackWhatsAppClick(`guia-${guia.slug}`)}
                  className="btn-interactive w-full sm:w-auto min-h-[52px] inline-flex items-center justify-center gap-2 px-6 sm:px-8 py-4 text-white font-bold rounded-xl shadow-lg transition-all duration-300 text-base bg-[var(--whatsapp-btn)] hover:bg-[var(--whatsapp-btn-hover)]"
                >
                  <MessageCircle size={20} className="fill-white" />
                  Escribinos por WhatsApp
                </a>
              </div>
            </section>
            )}

            {guia.faqs.length > 0 && (
              <section>
                <h2 className="text-2xl md:text-3xl font-black font-montserrat text-foreground mb-6">Preguntas frecuentes</h2>
                <div className="space-y-3">
                  {guia.faqs.map((faq) => (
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
        </article>
      </main>

      {guia.publico !== 'colegas' && <BarraFija source={`guia-${guia.slug}-sticky`} area={guia.area} whatsappHref={whatsappHref} />}
      <Footer />
    </div>
  );
}
