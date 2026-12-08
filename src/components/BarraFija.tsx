import { useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import BookingButton from './BookingButton';
import { trackWhatsAppClick } from '@/lib/analytics';

type BarraFijaProps = {
  /** Origen para la medición de Cal.com y de WhatsApp (sticky, area-laboral-y-art-sticky…). */
  source: string;
  /** Link de WhatsApp ya armado, con el mensaje de la página. */
  whatsappHref: string;
  /** Slug del área (src/data/areas.ts), para que el turno llegue clasificado a MR System. */
  area?: string;
  /** Para esconderla mientras tapa algo que se está completando (por ejemplo, un formulario). */
  oculta?: boolean;
};

/**
 * Botones fijos abajo, que aparecen después de bajar una pantalla.
 * Celular y tableta: «Diagnóstico inicial sin cargo» + WhatsApp, a todo el ancho.
 * Computadora (lg): solo WhatsApp, porque el encabezado ya muestra el botón del diagnóstico.
 */
export default function BarraFija({ source, whatsappHref, area, oculta = false }: BarraFijaProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const alMover = () => setVisible(window.scrollY > window.innerHeight);
    alMover();
    window.addEventListener('scroll', alMover, { passive: true });
    return () => window.removeEventListener('scroll', alMover);
  }, []);

  return (
    <div
      className={`fixed bottom-3 left-3 right-3 sm:left-auto sm:right-6 sm:bottom-6 z-40 flex items-center gap-2 transition-all duration-300 ${
        visible && !oculta ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10 pointer-events-none'
      }`}
    >
      <BookingButton
        source={source}
        area={area}
        label="Diagnóstico inicial sin cargo"
        variant="primary"
        icon={true}
        className="lg:hidden flex-1 sm:flex-initial inline-flex items-center justify-center text-center leading-tight gap-2 px-4 py-3 sm:px-6 sm:py-3.5 bg-foreground text-background font-black rounded-2xl text-[13px] sm:text-base shadow-2xl hover:bg-accent hover:text-white transition-all duration-300 ring-1 ring-black/5 dark:ring-white/10"
      />
      <a
        href={whatsappHref}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackWhatsAppClick(source)}
        className="shrink-0 flex items-center justify-center w-[52px] h-[52px] sm:w-[54px] sm:h-[54px] rounded-2xl shadow-2xl transition-all duration-300 hover:scale-105 ring-1 ring-black/5 bg-[var(--whatsapp-green)] hover:bg-[var(--whatsapp-green-hover)]"
        aria-label="Pregunta rápida por WhatsApp"
      >
        <MessageCircle size={24} className="text-white fill-white" />
      </a>
    </div>
  );
}
