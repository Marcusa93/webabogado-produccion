import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { preguntasSellar } from '@/data/preguntasSellar';
import { guiaPath, guiasPublicadas } from '@/data/guias';
import { contarUso } from '@/lib/uso';

// Pie de /herramientas: las preguntas frecuentes de «Sellá tu prueba» (también van
// como FAQPage en el JSON-LD, vite-plugins/seoPrerender.ts) y las guías prácticas.

export function PreguntasSellar() {
  return (
    <section className="section-container pt-12 md:pt-20" aria-labelledby="preguntas-sellar">
      <div className="max-w-3xl">
        <h2 id="preguntas-sellar" className="text-2xl md:text-3xl font-black font-montserrat text-foreground mb-6">
          Preguntas frecuentes
        </h2>
        <div className="space-y-3">
          {preguntasSellar.map((p) => (
            <details
              key={p.id}
              onToggle={(e) => e.currentTarget.open && contarUso('pregunta', p.id)}
              className="group rounded-2xl bg-card border border-foreground/10 p-5 md:p-6 [&_summary::-webkit-details-marker]:hidden"
            >
              <summary className="flex items-center justify-between gap-4 cursor-pointer list-none font-bold text-foreground text-base md:text-lg">
                {p.q}
                <ChevronDown size={20} className="shrink-0 text-foreground/40 transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="mt-4 text-foreground/70 leading-relaxed">{p.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function GuiasHerramientas() {
  const guias = guiasPublicadas();
  if (!guias.length) return null;
  return (
    <section className="section-container pt-12 md:pt-20 pb-16 md:pb-24" aria-labelledby="guias-herramientas">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 mb-6">
        <h2 id="guias-herramientas" className="text-2xl md:text-3xl font-black font-montserrat text-foreground">
          Guías prácticas
        </h2>
        <Link to="/guias" className="text-xs font-bold uppercase tracking-widest text-accent hover:underline underline-offset-4">
          Ver todas
        </Link>
      </div>
      <ul className="grid md:grid-cols-2 gap-4">
        {guias.map((g) => (
          <li key={g.slug}>
            <Link
              to={guiaPath(g.slug)}
              className="group h-full flex flex-col gap-3 p-6 rounded-[1.5rem] bg-card border border-foreground/10 hover:border-accent/40 transition-colors"
            >
              <span className="font-black text-lg md:text-xl text-foreground font-montserrat leading-snug">{g.titulo}</span>
              <span className="text-sm text-foreground/65 leading-relaxed">{g.resumen}</span>
              <span className="mt-auto inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-accent">
                Leer la guía <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
