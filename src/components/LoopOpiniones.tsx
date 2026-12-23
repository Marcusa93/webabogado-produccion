import { useState } from 'react';
import { Pause, Play, Star } from 'lucide-react';
import { OPINIONES_GOOGLE, RESUMEN_GOOGLE } from '@/data/opinionesGoogle';
import { trackEvento } from '@/lib/analytics';

// Lo que dicen del estudio en Google, pasando en loop apenas se entra a la portada (entre el menú y el título).
// La animación es CSS (.loop-opiniones en index.css): la lista va dos veces y se corre la mitad de su ancho, así el
// final empalma con el principio. Frena con el mouse encima o con el botón; con «reducir movimiento» queda quieta y
// se desliza con el dedo.

const SEGUNDOS_POR_OPINION = 9;

function Lista({ copia = false }: { copia?: boolean }) {
  return (
    <ul className="flex shrink-0 gap-4 pl-4" aria-hidden={copia || undefined}>
      {OPINIONES_GOOGLE.map((o) => (
        <li
          key={o.nombre}
          className="shrink-0 flex items-center gap-2.5 h-11 px-4 rounded-full bg-card border border-foreground/10 shadow-sm text-[13px] md:text-sm whitespace-nowrap"
        >
          <span className="inline-flex" role="img" aria-label={`${o.estrellas} de 5 estrellas`}>
            {Array.from({ length: o.estrellas }, (_, i) => (
              <Star key={i} aria-hidden="true" className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
            ))}
          </span>
          <span className="font-semibold text-foreground/90">«{o.frase ?? o.texto}»</span>
          <span className="font-medium text-foreground/60">
            {o.nombre}
            {o.curso && ' · curso de IA'}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function LoopOpiniones() {
  const [pausa, setPausa] = useState(false);
  const promedio = RESUMEN_GOOGLE.promedio.toFixed(1).replace('.', ',');
  const Icono = pausa ? Play : Pause;

  return (
    <div
      role="region"
      aria-label="Opiniones del estudio en Google"
      className="absolute inset-x-0 top-[84px] md:top-[92px] z-20 flex flex-col md:flex-row md:items-center gap-2 md:gap-4 md:pl-8 lg:pl-16"
    >
      <div className="flex items-center justify-center gap-2 shrink-0">
        <a
          href="#opiniones"
          onClick={() => trackEvento('opiniones_ver', 'loop')}
          className="inline-flex items-center gap-1.5 text-[13px] md:text-sm font-semibold text-foreground/70 hover:text-foreground transition-colors"
        >
          <Star aria-hidden="true" className="w-4 h-4 fill-amber-400 text-amber-400" />
          <b className="text-foreground font-black">{promedio}</b>
          <span>{RESUMEN_GOOGLE.total} opiniones en Google</span>
        </a>
        <button
          type="button"
          onClick={() => setPausa((p) => !p)}
          aria-label={pausa ? 'Seguir pasando las opiniones' : 'Frenar las opiniones'}
          className="motion-reduce:hidden inline-flex items-center justify-center w-6 h-6 rounded-full text-foreground/45 hover:text-foreground hover:bg-foreground/10 transition-colors"
        >
          <Icono aria-hidden="true" className="w-3 h-3 fill-current" />
        </button>
      </div>

      <div className="loop-opiniones min-w-0 flex-1">
        <div
          className="loop-opiniones-pista"
          style={{ animationDuration: `${OPINIONES_GOOGLE.length * SEGUNDOS_POR_OPINION}s`, animationPlayState: pausa ? 'paused' : undefined }}
        >
          <Lista />
          <Lista copia />
        </div>
      </div>
    </div>
  );
}
