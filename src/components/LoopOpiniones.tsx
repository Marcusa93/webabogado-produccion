import { useRef, useState, type CSSProperties, type TouchEvent } from 'react';
import { Pause, Play, Star } from 'lucide-react';
import { OPINIONES_GOOGLE, RESUMEN_GOOGLE } from '@/data/opinionesGoogle';
import { trackEvento } from '@/lib/analytics';

// Lo que dicen del estudio en Google, apenas se entra a la portada (entre el menú y el título): un panel azul de marca
// con una opinión entera por vez. Las palabras se encienden una tras otra y, al completarse el avance, pasa a la que sigue.
//
// El tiempo lo lleva la animación del avance (.opinion-avance en index.css): cuando termina, `onAnimationEnd` cambia de
// opinión. Por eso frenar es solo pausar esa animación: con el mouse encima, con el teclado adentro o con el botón.
// Con «reducir movimiento» no hay animación: queda quieta y se cambia tocando las iniciales, o deslizando en el celular.

// Solo las del estudio: quien entra acá busca abogado, no el curso.
const EN_PORTADA = OPINIONES_GOOGLE.filter((o) => !o.curso).slice(0, 8);

const iniciales = (nombre: string) => nombre.split(' ').map((p) => p[0]).join('');

export default function LoopOpiniones() {
  const [actual, setActual] = useState(0);
  const [pausa, setPausa] = useState(false);
  const inicioX = useRef<number | null>(null);

  const total = EN_PORTADA.length;
  const opinion = EN_PORTADA[actual];
  const palabras = `«${(opinion.frase ?? opinion.texto).replace(/\.$/, '')}»`.split(' ');
  const mover = (pasos: number) => setActual((i) => (i + pasos + total) % total);
  const promedio = RESUMEN_GOOGLE.promedio.toFixed(1).replace('.', ',');
  const Icono = pausa ? Play : Pause;

  const alSoltar = (e: TouchEvent) => {
    if (inicioX.current === null) return;
    const corrido = e.changedTouches[0].clientX - inicioX.current;
    inicioX.current = null;
    if (Math.abs(corrido) > 40) mover(corrido < 0 ? 1 : -1);
  };

  return (
    <div className="absolute inset-x-0 top-[78px] md:top-[92px] z-20 px-4 md:px-0">
      <div className="md:section-container">
        <div
          role="region"
          aria-label="Opiniones del estudio en Google"
          data-pausa={pausa || undefined}
          onTouchStart={(e) => { inicioX.current = e.touches[0].clientX; }}
          onTouchEnd={alSoltar}
          className="opiniones-panel relative overflow-hidden rounded-2xl text-white px-4 pt-2.5 lg:px-6 lg:py-0 lg:h-[92px] lg:flex lg:items-center lg:gap-7"
        >
          <a
            href="#opiniones"
            onClick={() => trackEvento('opiniones_ver', 'loop')}
            className="group inline-flex items-center gap-2 lg:gap-3 shrink-0 lg:self-stretch lg:pr-7 lg:border-r lg:border-white/15"
          >
            <span className="text-xl lg:text-[2.5rem] font-black leading-none tabular-nums">{promedio}</span>
            <span className="text-[13px] font-semibold leading-tight text-white/75 group-hover:text-white transition-colors">
              {RESUMEN_GOOGLE.total} opiniones <br className="hidden lg:block" />en Google
            </span>
          </a>

          {/* `key`: al cambiar de opinión se vuelve a montar y las animaciones arrancan de nuevo. */}
          <figure
            key={actual}
            aria-live={pausa ? 'polite' : 'off'}
            className="mt-2 lg:mt-0 min-w-0 flex-1 flex flex-col gap-1.5 lg:gap-1"
          >
            <blockquote className="min-h-[2.5em] md:min-h-0 text-[19px] lg:text-[18px] xl:text-[22px] font-bold leading-[1.25] tracking-[-0.01em] text-balance">
              {palabras.map((palabra, i) => (
                <span key={i}>
                  <span className="opinion-palabra" style={{ '--i': i } as CSSProperties}>{palabra}</span>{' '}
                </span>
              ))}
            </blockquote>
            <figcaption className="flex items-center gap-2 text-[13px] font-semibold text-white/75">
              <span className="inline-flex gap-0.5" role="img" aria-label={`${opinion.estrellas} de 5 estrellas`}>
                {Array.from({ length: opinion.estrellas }, (_, i) => (
                  <Star
                    key={i}
                    aria-hidden="true"
                    style={{ '--i': i } as CSSProperties}
                    className="opinion-estrella w-4 h-4 fill-amber-400 text-amber-400"
                  />
                ))}
              </span>
              {opinion.nombre}
            </figcaption>
          </figure>

          {/* Quiénes opinaron: en pantallas anchas, las iniciales con un aro que se completa; en el resto, un tramo por opinión. */}
          <div className="flex lg:shrink-0 gap-1.5 -mx-0.5 lg:mx-0 lg:w-40 min-[1400px]:w-auto">
            {EN_PORTADA.map((o, i) => {
              const activa = i === actual;
              return (
                <button
                  key={o.nombre}
                  type="button"
                  onClick={() => setActual(i)}
                  aria-label={`Opinión de ${o.nombre}`}
                  aria-current={activa || undefined}
                  className="relative flex-1 min-[1400px]:flex-none h-6 min-[1400px]:h-9 min-[1400px]:w-9 flex items-center justify-center rounded-full"
                >
                  <span className="min-[1400px]:hidden w-full h-[3px] rounded-full bg-white/20 overflow-hidden">
                    {activa && (
                      <span className="opinion-avance opinion-avance-tramo block h-full rounded-full bg-white" onAnimationEnd={() => mover(1)} />
                    )}
                  </span>
                  <span
                    className={`hidden min-[1400px]:flex w-7 h-7 items-center justify-center rounded-full text-[11px] font-bold transition-colors duration-300 ${
                      activa ? 'bg-white text-[#0a1929]' : 'bg-white/10 text-white/70 hover:bg-white/20 hover:text-white'
                    }`}
                  >
                    {iniciales(o.nombre)}
                  </span>
                  {activa && (
                    <svg viewBox="0 0 36 36" aria-hidden="true" className="hidden min-[1400px]:block absolute inset-0 -rotate-90 pointer-events-none">
                      <circle
                        cx="18" cy="18" r="16.75" pathLength={100} fill="none" strokeWidth="2" strokeLinecap="round"
                        className="opinion-avance opinion-avance-aro stroke-amber-400"
                        onAnimationEnd={() => mover(1)}
                      />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setPausa((p) => !p)}
            aria-label={pausa ? 'Seguir pasando las opiniones' : 'Frenar las opiniones'}
            className="motion-reduce:hidden absolute right-2 top-1.5 lg:static lg:-ml-3 shrink-0 inline-flex items-center justify-center w-9 h-9 rounded-full text-white/60 hover:text-white hover:bg-white/10 transition-colors"
          >
            <Icono aria-hidden="true" className="w-3.5 h-3.5 fill-current" />
          </button>
        </div>
      </div>
    </div>
  );
}
