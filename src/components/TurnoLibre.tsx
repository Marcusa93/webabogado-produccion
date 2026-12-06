import { ArrowRight } from 'lucide-react';
import BookingButton from './BookingButton';
import { cuandoEs, useTurnosLibres } from '@/lib/turnos';

// Cartel de la portada con el próximo turno libre de la agenda real (Cal.com).
// Tocarlo abre la reserva con ese horario ya elegido. Mientras carga, o si no
// hay turnos o Cal.com no responde, el lugar queda vacío y siguen los botones
// de siempre. La altura está reservada para que la página no salte al aparecer.
export default function TurnoLibre() {
  const turnos = useTurnosLibres();
  const proximo = turnos?.[0];

  return (
    <div className="mt-4 min-h-[60px] sm:min-h-[44px] flex justify-center lg:justify-start w-full sm:w-auto">
      {proximo && (
        <BookingButton
          source="hero-turno-libre"
          slotIso={proximo.time}
          className="group w-full sm:w-auto inline-flex items-center gap-3 min-h-[60px] sm:min-h-[44px] px-4 py-2.5 sm:py-2 rounded-2xl sm:rounded-full bg-card border border-foreground/10 hover:border-accent text-sm text-foreground/80 font-semibold shadow-sm transition-colors animate-in fade-in duration-500"
        >
          <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-60 motion-safe:animate-ping" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
          </span>
          {/* En el celular, dos renglones (rótulo chico y horario); desde tablet, uno solo. */}
          <span className="flex-1 text-left leading-tight">
            <span className="block sm:inline text-[11px] sm:text-sm uppercase sm:normal-case tracking-wider sm:tracking-normal text-foreground/70 sm:text-foreground/80 font-bold sm:font-semibold">
              Próximo turno libre<span className="hidden sm:inline">:</span>
            </span>{' '}
            <span className="font-black text-foreground">{cuandoEs(proximo.time)}</span>
          </span>
          {/* Un tono más oscuro que el acento: a 14 px el acento no llega al contraste mínimo (4,5:1). */}
          <span className="inline-flex items-center gap-1 text-[hsl(199_25%_38%)] font-black shrink-0">
            Reservalo
            <ArrowRight size={14} className="group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
          </span>
        </BookingButton>
      )}
    </div>
  );
}
