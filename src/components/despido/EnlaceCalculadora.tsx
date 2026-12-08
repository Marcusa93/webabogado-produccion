import { Link } from 'react-router-dom';
import { ArrowRight, Calculator } from 'lucide-react';
import { contarUso } from '@/lib/uso';

export const RUTA_CALCULADORA = '/herramientas/indemnizacion-por-despido';

interface Props {
  /** De dónde sale el clic, para el resumen del vigía: inicio, area, guia. */
  origen: string;
  /** Texto propio (las guías lo traen); si no, el genérico. */
  texto?: string;
  /** Recuadro navy, como el de «Sellá tu prueba» en las guías. */
  oscuro?: boolean;
  className?: string;
}

/** Lleva a la calculadora desde donde llega alguien recién despedido (inicio, área laboral, guía). */
export default function EnlaceCalculadora({ origen, texto, oscuro = false, className = '' }: Props) {
  const contar = () => contarUso('despido', `desde-${origen}`);

  if (oscuro) {
    return (
      <aside className={`p-5 md:p-6 rounded-[1.5rem] bg-[#0a1929] text-white border border-white/10 flex flex-col gap-4 ${className}`}>
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 shrink-0 rounded-xl bg-accent flex items-center justify-center">
            <Calculator size={20} aria-hidden="true" />
          </div>
          <p className="text-sm md:text-base text-white/80 leading-relaxed">
            {texto ??
              'Con la calculadora del estudio podés estimar ahora cuánto te corresponde, rubro por rubro. Es gratis y tus datos no salen de tu celular.'}
          </p>
        </div>
        <Link
          to={RUTA_CALCULADORA}
          onClick={contar}
          className="self-start inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-white/90 text-[#0a1929] font-black text-xs uppercase tracking-widest transition-colors"
        >
          Calcular ahora <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </aside>
    );
  }

  return (
    <Link
      to={RUTA_CALCULADORA}
      onClick={contar}
      className={`group flex items-center gap-4 md:gap-6 p-4 md:p-6 rounded-2xl md:rounded-[2rem] bg-card border-2 border-accent/25 hover:border-accent/60 shadow-soft transition-colors ${className}`}
    >
      <div className="w-11 h-11 md:w-12 md:h-12 shrink-0 rounded-xl md:rounded-2xl bg-accent/10 text-accent flex items-center justify-center group-hover:bg-accent group-hover:text-white transition-colors">
        <Calculator size={22} aria-hidden="true" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-base md:text-xl font-black text-foreground font-montserrat leading-tight">
          ¿Te despidieron? Calculá cuánto te corresponde
        </p>
        <p className="mt-1 text-[13px] md:text-sm text-foreground/65 leading-snug font-medium">
          {texto ?? 'Indemnización y liquidación final, rubro por rubro. Gratis, sin registrarte y sin mandar tus datos.'}
        </p>
      </div>
      <ArrowRight size={20} className="shrink-0 text-accent group-hover:translate-x-1 transition-transform" aria-hidden="true" />
    </Link>
  );
}
