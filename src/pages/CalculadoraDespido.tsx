import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Lock, MessageCircle, Scale, Stamp } from 'lucide-react';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import BookingButton from '@/components/BookingButton';
import BarraFija from '@/components/BarraFija';
import Calculadora from '@/components/despido/Calculadora';
import { pagesMeta } from '@/data/seo';
import { preguntasDespido } from '@/data/preguntasDespido';
import { guiaPath } from '@/data/guias';
import { areaPath } from '@/data/areas';
import { REVISADA } from '@/lib/despido/calculo';
import { usePageMeta } from '@/hooks/usePageMeta';
import { useWhatsappHref } from '@/lib/whatsapp';
import { trackWhatsAppClick } from '@/lib/analytics';
import { PedirOpinion } from '@/components/Opiniones';

const fechaLarga = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

const COMO_CALCULA: { titulo: string; texto: string }[] = [
  {
    titulo: 'Indemnización por antigüedad',
    texto: 'Un sueldo por cada año trabajado o fracción de más de 3 meses, con el mejor sueldo del último año (art. 245).',
  },
  {
    titulo: 'Preaviso',
    texto: 'Si no te avisaron: un mes de sueldo hasta 5 años de antigüedad y dos si tenés más, con su aguinaldo (arts. 231 y 232).',
  },
  {
    titulo: 'Integración del mes',
    texto: 'Los días que faltaban para terminar el mes del despido, con su aguinaldo (art. 233).',
  },
  {
    titulo: 'Liquidación final',
    texto: 'Los días trabajados del mes, las vacaciones no gozadas y el aguinaldo proporcional. Corresponde siempre, también si renunciaste.',
  },
];

/** /herramientas/indemnizacion-por-despido — la calculadora, cómo calcula y preguntas frecuentes. */
export default function CalculadoraDespido() {
  const { title, description, path } = pagesMeta.despido;
  usePageMeta({ title, description, path });
  const whatsappHref = useWhatsappHref();
  // La barra fija tapa campos del formulario en el celular: se esconde mientras la calculadora
  // está en pantalla y todavía se están cargando datos (pasos 1 y 2).
  const zona = useRef<HTMLDivElement>(null);
  const [pasoCalculadora, setPasoCalculadora] = useState<1 | 2 | 3>(1);
  const [calculadoraEnPantalla, setCalculadoraEnPantalla] = useState(false);
  useEffect(() => {
    const el = zona.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const observador = new IntersectionObserver(([e]) => setCalculadoraEnPantalla(Boolean(e?.isIntersecting)));
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navigation />

      <main className="flex-1 pt-24 md:pt-32 pb-16">
        <div className="section-container">
          <nav aria-label="Ruta de navegación" className="text-xs font-bold text-foreground/60 mb-4 md:mb-6 max-md:hidden">
            <Link to="/" className="hover:text-accent transition-colors">
              Inicio
            </Link>
            <span className="mx-2">/</span>
            <Link to="/herramientas" className="hover:text-accent transition-colors">
              Herramientas
            </Link>
            <span className="mx-2">/</span>
            <span className="text-foreground/80">Indemnización por despido</span>
          </nav>

          <header className="max-w-3xl mb-6 md:mb-10">
            <h1 className="text-[28px] leading-tight md:text-5xl font-black text-foreground font-montserrat mb-3 md:mb-5">
              Calculadora de indemnización por despido
            </h1>
            <p className="text-base md:text-xl text-foreground/75 leading-relaxed font-medium">
              Cuánto te corresponde, rubro por rubro y con el artículo de cada uno. Aplica la reforma laboral de 2026 (Ley 27.802) y cuenta
              como las planillas de condena de los juicios laborales de Tucumán.
            </p>
            <p className="mt-3 inline-flex items-center gap-2 text-[13px] text-foreground/65">
              <Lock size={14} className="text-accent shrink-0" aria-hidden="true" />
              Gratis y sin registrarte. La cuenta se hace en tu celular: no se manda nada.
            </p>
          </header>

          <div ref={zona} className="max-w-5xl">
            <Calculadora onPaso={setPasoCalculadora} />
          </div>

          <div className="max-w-3xl mt-14 md:mt-20 flex flex-col gap-12 md:gap-16">
            <section>
              <h2 className="text-2xl md:text-3xl font-black font-montserrat text-foreground mb-3">Qué calcula</h2>
              <p className="text-foreground/75 leading-relaxed text-base md:text-lg mb-6">
                Para un despido sin causa o un despido indirecto, estos rubros. Para una renuncia, un despido con causa o un acuerdo,
                solo la liquidación final, y te muestra cuánto daría un despido sin causa para que compares.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {COMO_CALCULA.map((c) => (
                  <div key={c.titulo} className="p-5 rounded-2xl bg-card border border-foreground/10">
                    <h3 className="font-black text-foreground mb-1.5">{c.titulo}</h3>
                    <p className="text-[15px] text-foreground/75 leading-relaxed">{c.texto}</p>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <h2 className="text-2xl md:text-3xl font-black font-montserrat text-foreground mb-3">Cómo cuenta</h2>
              <div className="flex flex-col gap-3 text-foreground/75 leading-relaxed text-base md:text-lg">
                <p>
                  Con las reglas vigentes el día del despido: la Ley 27.742 (Bases) para despidos desde el 9 de julio de 2024 y la Ley
                  27.802 desde el 6 de marzo de 2026.
                </p>
                <p>
                  Y con el método de las planillas de condena de los juicios laborales de Tucumán: meses de 30 días, el aguinaldo sobre
                  360 días, las vacaciones redondeadas a días enteros y el mismo sueldo para todos los rubros. Lo probamos contra cientos
                  de planillas reales.
                </p>
                <p className="text-sm text-foreground/60">Reglas revisadas el {fechaLarga(REVISADA)}.</p>
              </div>
            </section>

            <section className="p-6 md:p-8 rounded-[2rem] bg-card border-2 border-accent/30 flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <Scale size={24} className="text-accent shrink-0" aria-hidden="true" />
                <h2 className="text-xl md:text-2xl font-black text-foreground font-montserrat">Antes de firmar, consultá</h2>
              </div>
              <p className="text-foreground/75 leading-relaxed">
                Un acuerdo firmado es muy difícil de revisar después. En el diagnóstico inicial, sin cargo y de 20 minutos, revisamos la
                cuenta con tus recibos y te decimos cómo seguir.
              </p>
              <div className="flex flex-col sm:flex-row gap-3">
                <BookingButton source="calc-despido-pie" area="laboral-y-art" label="Diagnóstico inicial sin cargo" variant="primary" />
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackWhatsAppClick('calc-despido-pie')}
                  className="btn-interactive w-full sm:w-auto min-h-[52px] inline-flex items-center justify-center gap-2 px-6 sm:px-8 py-4 text-white font-bold rounded-xl shadow-lg transition-all duration-300 text-base bg-[var(--whatsapp-btn)] hover:bg-[var(--whatsapp-btn-hover)]"
                >
                  <MessageCircle size={20} className="fill-white" />
                  Escribinos por WhatsApp
                </a>
              </div>
              <p className="text-sm text-foreground/70 leading-relaxed">
                ¿Recién te despidieron? Leé{' '}
                <Link to={guiaPath('me-despidieron-que-hacer')} className="font-bold text-foreground underline underline-offset-4 hover:text-accent">
                  qué hacer en los primeros días
                </Link>{' '}
                y{' '}
                <Link to="/herramientas#sellar-chat" className="font-bold text-foreground underline underline-offset-4 hover:text-accent">
                  <Stamp size={13} className="inline -mt-0.5 mr-1" aria-hidden="true" />
                  sellá los chats del despido
                </Link>
                . Más sobre <Link to={areaPath('laboral-y-art')} className="font-bold text-foreground underline underline-offset-4 hover:text-accent">laboral y ART</Link>.
              </p>
            </section>

            <section>
              <h2 className="text-2xl md:text-3xl font-black font-montserrat text-foreground mb-6">Preguntas frecuentes</h2>
              <div className="space-y-3">
                {preguntasDespido.map((faq) => (
                  <details
                    key={faq.q}
                    className="group rounded-2xl bg-card border border-foreground/10 p-5 md:p-6 [&_summary::-webkit-details-marker]:hidden"
                  >
                    <summary className="flex items-center justify-between gap-4 cursor-pointer list-none font-bold text-foreground text-base md:text-lg">
                      {faq.q}
                      <ChevronDown size={20} className="shrink-0 text-foreground/40 transition-transform group-open:rotate-180" />
                    </summary>
                    <p className="mt-4 text-foreground/75 leading-relaxed">{faq.a}</p>
                  </details>
                ))}
              </div>
            </section>
          </div>
        </div>
        <PedirOpinion desde="despido" />
      </main>

      <BarraFija
        source="calc-despido-sticky"
        area="laboral-y-art"
        whatsappHref={whatsappHref}
        oculta={calculadoraEnPantalla && pasoCalculadora < 3}
      />
      <Footer />
    </div>
  );
}
