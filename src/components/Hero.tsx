import { useState, useEffect } from 'react';
import { MessageCircle, MapPin, Scale, Award, Newspaper } from 'lucide-react';
import BookingButton from './BookingButton';
import TurnoLibre from './TurnoLibre';
import { useWhatsappHref } from '@/lib/whatsapp';
import { areas } from '@/data/areas';
import { trackWhatsAppClick } from '@/lib/analytics';
import { OFICINA } from '@/data/estudio';

// Equipo que aparece en la portada (fotos de public/team; mismos datos que QuienesSomos).
const EQUIPO = [
  { nombre: 'Facundo Castillo', foto: '/team/facundo.webp' },
  { nombre: 'Francisco Bottini', foto: '/team/bottini.webp' },
  { nombre: 'Facundo Casadey', foto: '/team/casadey.webp' },
  { nombre: 'Vancis Roda', foto: '/team/vancis.webp' },
];

// Lo que respalda al estudio, con datos reales (src/data/credentials.ts y multimedia.ts).
const RESPALDO = [
  { icon: Scale, texto: 'Experiencia como relator y funcionario judicial: conocemos cómo se decide un expediente.' },
  { icon: Award, texto: 'Especialista en Derecho Procesal Civil · Doctor Honoris Causa (Federación Iberoamericana de Abogados).' },
  { icon: Newspaper, texto: 'Entrevistado en La Gaceta, LV12 y Show Online.' },
];

export default function Hero() {
  // Sticky CTA bar aparece después de scrollear el primer viewport — combina
  // Reservar (CTA primario) + WhatsApp (acción rápida secundaria).
  const [showStickyCta, setShowStickyCta] = useState(false);
  const whatsappHref = useWhatsappHref();

  useEffect(() => {
    const handleScroll = () => {
      // Mostrar el sticky CTA bar después del primer viewport.
      setShowStickyCta(window.scrollY > window.innerHeight);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <section
      id="inicio"
      className="relative min-h-screen flex items-center justify-center overflow-hidden bg-background px-4 md:px-0 transition-colors duration-500"
    >
      {/* Sticky CTA Bar (post-scroll)
          Mobile: full-width fija al fondo, dos elementos.
          Desktop: cluster compacto bottom-right con Reservar + WhatsApp.
          La idea: que la acción dominante post-scroll sea reservar, no chatear. */}
      <div
        className={`fixed bottom-3 left-3 right-3 sm:left-auto sm:right-6 sm:bottom-6 z-40 flex items-center gap-2 transition-all duration-500 ${
          showStickyCta ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10 pointer-events-none'
        }`}
      >
        <BookingButton
          source="sticky"
          label="Diagnóstico inicial sin cargo"
          variant="primary"
          icon={true}
          className="flex-1 sm:flex-initial inline-flex items-center justify-center text-center leading-tight gap-2 px-4 py-3 sm:px-6 sm:py-3.5 bg-foreground text-background font-black rounded-2xl text-[13px] sm:text-base shadow-2xl hover:bg-accent hover:text-white transition-all duration-300 ring-1 ring-black/5 dark:ring-white/10"
        />
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackWhatsAppClick('sticky')}
          className="shrink-0 flex items-center justify-center w-[52px] h-[52px] sm:w-[54px] sm:h-[54px] rounded-2xl shadow-2xl transition-all duration-300 hover:scale-105 ring-1 ring-black/5"
          style={{ backgroundColor: 'var(--whatsapp-green)' }}
          onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--whatsapp-green-hover)')}
          onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'var(--whatsapp-green)')}
          aria-label="Pregunta rápida por WhatsApp"
        >
          <MessageCircle size={24} className="text-white fill-white" />
        </a>
      </div>

      {/* Gradient Overlays */}
      <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-transparent to-background z-[1]" />
      <div className="absolute top-0 right-0 w-3/4 h-3/4 bg-gradient-to-bl from-accent/10 via-transparent to-transparent blur-[120px] z-[1]" />

      {/* Content */}
      <div className="relative z-10 section-container pt-28 pb-20 md:py-40 lg:py-48">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20 items-center">
          {/* Left: Text Content */}
          <div className="text-center lg:text-left flex flex-col items-center lg:items-start sm:px-6 lg:px-0">
            {/* Tagline / Microcopy */}
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 border border-accent/20 mb-6 md:mb-8">
              <span className="flex h-2 w-2 rounded-full bg-accent animate-pulse" />
              <span className="text-[11px] md:text-xs font-bold tracking-[0.15em] text-accent uppercase">
                Estudio jurídico en Tucumán
              </span>
            </div>

            {/* Visible desde el primer frame: es el elemento LCP del home. */}
            <h1 className="text-[clamp(2.25rem,8vw,4.5rem)] lg:text-7xl font-black text-foreground leading-[1.1] mb-6 md:mb-10 max-w-4xl">
              Defendemos tu caso con{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-accent to-blue-400">
                estrategia y prueba sólida.
              </span>
            </h1>

            {/* Subheadline */}
            <p className="text-base md:text-lg lg:text-xl text-foreground/70 font-semibold max-w-2xl mb-8 md:mb-12 leading-relaxed">
              {areas.map((area) => area.short).join(' · ')}
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-center lg:justify-start gap-3 sm:gap-4 w-full sm:w-auto [&>*]:shrink-0 sm:[&>*]:whitespace-nowrap">
              {/* Primary Button — opens Cal.com booking modal */}
              <BookingButton
                source="hero"
                label="Diagnóstico inicial sin cargo"
                variant="primary"
              />

              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackWhatsAppClick('hero')}
                className="btn-interactive w-full sm:w-auto min-h-[52px] inline-flex items-center justify-center gap-2 px-6 sm:px-8 py-4 text-white font-bold rounded-xl shadow-lg transition-all duration-300 text-base bg-[var(--whatsapp-btn)] hover:bg-[var(--whatsapp-btn-hover)]"
              >
                <MessageCircle size={20} className="fill-white" />
                Escribinos por WhatsApp
              </a>
            </div>

            <TurnoLibre />

            <p className="mt-3 text-xs md:text-sm text-foreground/60 font-medium leading-relaxed text-center lg:text-left max-w-md mx-auto lg:mx-0">
              Sin compromiso · Por videollamada o en la oficina
            </p>

            {/* Respaldo en mobile: el equipo y la oficina, sin empujar los botones */}
            <div className="lg:hidden mt-8 flex items-center gap-3 text-left">
              <div className="flex -space-x-3 shrink-0">
                {['/team/marco-avatar.webp', ...EQUIPO.slice(0, 2).map((p) => p.foto)].map((foto) => (
                  <img
                    key={foto}
                    src={foto}
                    alt=""
                    width={40}
                    height={40}
                    className="w-10 h-10 rounded-full object-cover border-2 border-background"
                  />
                ))}
              </div>
              <p className="text-xs text-foreground/70 font-medium leading-snug">
                Equipo de 5 profesionales · experiencia judicial
                <br />
                Oficina en {OFICINA.calle}, {OFICINA.ciudad}
              </p>
            </div>
          </div>

          {/* Derecha (desktop): quiénes te van a atender, con datos reales */}
          <div className="relative hidden lg:flex justify-end">
            <figure className="w-full max-w-[520px] bg-card/90 backdrop-blur rounded-[2rem] border border-foreground/10 shadow-strong overflow-hidden">
              <div className="relative aspect-[3/2] overflow-hidden">
                <img
                  src="/team/marco.webp"
                  alt="Marco Rossi, abogado, director del estudio"
                  width={1024}
                  height={683}
                  fetchPriority="high"
                  className="w-full h-full object-cover"
                />
                <figcaption className="absolute inset-x-0 bottom-0 p-6 bg-gradient-to-t from-black/75 via-black/40 to-transparent text-white">
                  <p className="text-xl font-black leading-tight">Marco Rossi</p>
                  <p className="text-sm font-semibold text-white/85">Abogado · Director del estudio</p>
                </figcaption>
              </div>

              <div className="p-6 xl:p-7 flex flex-col gap-5">
                <ul className="flex flex-col gap-3">
                  {RESPALDO.map(({ icon: Icono, texto }) => (
                    <li key={texto} className="flex items-start gap-3 text-sm text-foreground/80 font-medium leading-snug">
                      <Icono size={18} className="text-accent shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{texto}</span>
                    </li>
                  ))}
                </ul>

                <div className="flex items-center gap-3 pt-4 border-t border-foreground/10">
                  <div className="flex -space-x-3 shrink-0">
                    {EQUIPO.map((p) => (
                      <img
                        key={p.foto}
                        src={p.foto}
                        alt={p.nombre}
                        title={p.nombre}
                        width={40}
                        height={40}
                        loading="lazy"
                        className="w-10 h-10 rounded-full object-cover border-2 border-card"
                      />
                    ))}
                  </div>
                  <p className="text-xs text-foreground/70 font-semibold leading-snug">
                    Un equipo de 5 profesionales: laboral y ART, daños, penal, sociedades y prueba digital.
                  </p>
                </div>

                <p className="flex items-center gap-2 text-xs text-foreground/70 font-semibold">
                  <MapPin size={14} className="text-accent shrink-0" aria-hidden="true" />
                  {OFICINA.calle}, {OFICINA.unidad} · {OFICINA.ciudad} · con turno previo
                </p>
              </div>
            </figure>
          </div>
        </div>

        {/* Scroll Indicator */}
        <div className="absolute bottom-10 left-1/2 -translate-x-1/2 z-20 animate-bounce hidden md:block">
          <button
            onClick={() => {
              const nextSection = document.getElementById('especialidades');
              if (nextSection) {
                const top = nextSection.getBoundingClientRect().top + window.pageYOffset - 80;
                window.scrollTo({ top, behavior: 'smooth' });
              }
            }}
            className="flex flex-col items-center gap-2 opacity-50 hover:opacity-100 transition-opacity"
            aria-label="Explorar contenido - desplazar hacia abajo"
          >
            <span className="text-[10px] font-bold tracking-[0.2em] text-foreground uppercase">Explorar</span>
            <div className="w-5 h-8 rounded-full border-2 border-foreground/30 flex justify-center p-1">
              <div className="w-1 h-3 bg-foreground/50 rounded-full animate-scroll" />
            </div>
          </button>
        </div>
      </div>
    </section>
  );
}
