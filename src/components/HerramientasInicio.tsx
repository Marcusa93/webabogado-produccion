import { Link } from 'react-router-dom';
import { ArrowRight, Calculator, Stamp, type LucideIcon } from 'lucide-react';
import { contarUso } from '@/lib/uso';
import { RUTA_CALCULADORA } from './despido/EnlaceCalculadora';

interface Herramienta {
  to: string;
  icono: LucideIcon;
  titulo: string;
  texto: string;
  boton: string;
  contar: () => void;
}

const HERRAMIENTAS: Herramienta[] = [
  {
    to: RUTA_CALCULADORA,
    icono: Calculator,
    titulo: '¿Te despidieron? Calculá cuánto te corresponde',
    texto: 'Indemnización y liquidación final, rubro por rubro, con la reforma laboral de 2026. Y si te ofrecen un acuerdo, cuánto te falta.',
    boton: 'Calcular',
    contar: () => contarUso('despido', 'desde-inicio'),
  },
  {
    to: '/herramientas',
    icono: Stamp,
    titulo: 'Sellá tu prueba antes de que se borre',
    texto: 'Chats, fotos, videos y páginas web: queda registrada la fecha y después se puede comprobar que no se modificaron. Con informe PDF.',
    boton: 'Sellar',
    contar: () => contarUso('a_sellar', 'inicio'),
  },
];

/** Las herramientas gratuitas en el inicio, debajo de las áreas de práctica. */
export default function HerramientasInicio({ className = '' }: { className?: string }) {
  return (
    <div className={className}>
      <p className="mb-3 md:mb-4 text-[11px] md:text-xs font-black uppercase tracking-[0.15em] text-accent">
        Herramientas gratis · sin registrarte
      </p>
      <div className="grid md:grid-cols-2 gap-2.5 md:gap-6">
        {HERRAMIENTAS.map((h) => {
          const Icono = h.icono;
          return (
            <Link
              key={h.to}
              to={h.to}
              onClick={h.contar}
              className="group flex items-start gap-4 p-4 md:p-6 rounded-2xl md:rounded-[2rem] bg-card border-2 border-accent/25 hover:border-accent/60 shadow-soft transition-colors"
            >
              <div className="w-11 h-11 md:w-12 md:h-12 shrink-0 rounded-xl md:rounded-2xl bg-accent/10 text-accent flex items-center justify-center group-hover:bg-accent group-hover:text-white transition-colors">
                <Icono size={22} aria-hidden="true" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-base md:text-xl font-black text-foreground font-montserrat leading-tight">{h.titulo}</p>
                <p className="mt-1.5 text-[13px] md:text-sm text-foreground/65 leading-snug font-medium">{h.texto}</p>
                <span className="mt-3 inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest text-accent">
                  {h.boton}
                  <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" aria-hidden="true" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
