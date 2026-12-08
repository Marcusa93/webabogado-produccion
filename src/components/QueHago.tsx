import { Link } from 'react-router-dom';
import { MessageCircle, ArrowRight, ChevronRight } from 'lucide-react';
import { useInView } from '@/hooks/useInView';
import StaggeredTitle from './StaggeredTitle';
import { areaIcons } from './areaIcons';
import { areas, areaPath, workSteps } from '@/data/areas';
import { useWhatsappHref } from '@/lib/whatsapp';
import { trackWhatsAppClick } from '@/lib/analytics';
import EnlaceCalculadora from './despido/EnlaceCalculadora';

export default function QueHago() {
  const { ref, isInView } = useInView({ threshold: 0.1 });
  const whatsappSinArea = useWhatsappHref('Hola, vengo de la web del estudio y no sé en qué área entra mi caso. Les cuento:');

  return (
    <section
      id="especialidades"
      ref={ref}
      className="py-14 md:py-28 bg-background relative overflow-hidden transition-colors duration-500"
    >
      <div className="absolute top-0 left-0 w-full h-full tech-grid opacity-5 dark:tech-grid-dark dark:opacity-10 pointer-events-none" />

      <div className="section-container relative z-10">
        <div className="max-w-3xl mb-10 md:mb-14">
          <StaggeredTitle
            text="Áreas de práctica."
            highlightWords={['práctica.']}
            className="text-4xl md:text-5xl lg:text-6xl font-black text-foreground mb-5 leading-tight font-montserrat justify-start"
          />
          <p className="text-lg md:text-xl text-foreground/70 leading-relaxed font-medium">
            Litigamos en todas las áreas, con estrategia procesal rigurosa y dominio de la prueba digital.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5 md:gap-6">
          {areas.map((area, index) => {
            const Icon = areaIcons[area.slug];
            return (
              <Link
                key={area.slug}
                to={areaPath(area.slug)}
                // Celular: fila compacta (ícono, nombre, resumen y flecha). Desde md, tarjeta con «Ver más».
                className={`group grid grid-cols-[auto_1fr_auto] md:grid-cols-[auto_1fr] md:grid-rows-[auto_1fr_auto] items-center gap-x-4 gap-y-1 md:gap-y-0 p-4 md:p-7 rounded-2xl md:rounded-[2rem] bg-card border border-foreground/10 shadow-soft hover:shadow-xl hover:-translate-y-1 hover:border-accent/30 transition-all duration-300 ${
                  isInView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'
                }`}
                style={{ transitionDelay: `${index * 40}ms` }}
              >
                <div className="col-start-1 row-start-1 row-span-2 md:row-span-1 self-center w-11 h-11 md:w-12 md:h-12 rounded-xl md:rounded-2xl bg-accent/10 flex items-center justify-center text-accent shrink-0 group-hover:bg-accent group-hover:text-white transition-colors duration-300">
                  <Icon size={22} />
                </div>
                <h3 className="col-start-2 row-start-1 self-end md:self-center text-base md:text-xl font-black text-foreground font-montserrat leading-tight">
                  {area.title}
                </h3>
                <p className="col-start-2 row-start-2 md:col-start-1 md:col-span-2 self-start md:mt-4 md:mb-5 text-foreground/65 text-[13px] md:text-sm leading-snug md:leading-relaxed font-medium line-clamp-2 md:line-clamp-none">
                  {area.summary}
                </p>
                <span className="hidden md:inline-flex md:col-span-2 md:row-start-3 items-center gap-2 text-xs font-black uppercase tracking-widest text-accent">
                  Ver más
                  <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </span>
                <ChevronRight size={20} className="col-start-3 row-start-1 row-span-2 md:hidden text-accent" aria-hidden="true" />
              </Link>
            );
          })}

          <a
            href={whatsappSinArea}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackWhatsAppClick('areas')}
            className={`group flex flex-col justify-between p-5 md:p-7 mt-2 md:mt-0 rounded-2xl md:rounded-[2rem] bg-foreground text-background shadow-xl hover:-translate-y-1 transition-all duration-300 ${
              isInView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'
            }`}
            style={{ transitionDelay: `${areas.length * 40}ms` }}
          >
            <div>
              <h3 className="text-xl font-black font-montserrat leading-tight mb-3">
                ¿No sabés en qué área entra tu caso?
              </h3>
              <p className="text-background/70 text-sm leading-relaxed font-medium mb-4 md:mb-6">
                Contanos qué pasó y te decimos cómo seguir.
              </p>
            </div>
            <span className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest text-[var(--whatsapp-green)]">
              <MessageCircle size={16} className="fill-current" />
              Escribinos por WhatsApp
            </span>
          </a>
        </div>

        <EnlaceCalculadora origen="inicio" className="mt-4 md:mt-6" />

        {/* Cómo trabajamos: información, no botones (sin recuadro ni fondo). */}
        <ol className="mt-8 md:mt-12 grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-3 md:gap-6" aria-label="Cómo trabajamos">
          {workSteps.map((step, index) => (
            <li key={step} className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-accent/10 text-accent text-[11px] font-black flex items-center justify-center shrink-0">
                {index + 1}
              </span>
              <span className="text-xs md:text-sm font-bold text-foreground/70 leading-snug">{step}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
