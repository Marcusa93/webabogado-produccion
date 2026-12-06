import { useState, useEffect, useRef, type ReactNode } from 'react';
import Cal, { getCalApi } from '@calcom/embed-react';
import { Calendar, X } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { trackBookingModalOpened, trackBookingCompleted } from '@/lib/analytics';
import { metadataCal } from '@/lib/atribucion';
import { contarContacto } from '@/lib/uso';

const CALCOM_USERNAME = import.meta.env.VITE_CALCOM_USERNAME?.trim() || '';
const CALCOM_INITIAL_EVENT =
  import.meta.env.VITE_CALCOM_INITIAL_EVENT?.trim() || 'consulta-inicial';

const isConfigured = Boolean(CALCOM_USERNAME);

const ZONA_CAL = 'America/Argentina/Buenos_Aires';

function parametrosDeTurno(slotIso: string): Record<string, string> {
  const fecha = new Date(slotIso);
  if (Number.isNaN(fecha.getTime())) return {};
  const dia = fecha.toLocaleDateString('en-CA', { timeZone: ZONA_CAL });
  return { month: dia.slice(0, 7), date: dia, slot: fecha.toISOString() };
}

type Variant = 'primary' | 'secondary' | 'navCompact' | 'navHero' | 'mobile';

type BookingButtonProps = {
  source: string; // 'hero' | 'contacto' | 'nav' | etc.
  label?: string;
  eventSlug?: string;
  variant?: Variant;
  className?: string;
  icon?: boolean;
  /**
   * Slot ISO 8601 (ej. "2026-05-06T10:30:00.000Z") para deep-link.
   * Si se pasa, Cal.com abre el modal directo en la confirmación de ese
   * slot (saltea el paso de elegir día y horario en el calendario).
   * Usado por BookingPreview cuando el visitante click en un slot inline.
   */
  slotIso?: string;
  /**
   * Si se pasa, ignora `label` y `icon` y renderiza children dentro del
   * <button>. Útil cuando el botón necesita layout custom (ej. cards
   * de slots con icono + fecha + flecha).
   */
  children?: ReactNode;
  /**
   * Slug del área de práctica (src/data/areas.ts) si el botón está en una
   * página de área. Viaja a Cal.com como metadata y MR System lo usa para
   * clasificar la consulta.
   */
  area?: string;
};

const variantClasses: Record<Variant, string> = {
  primary:
    'btn-interactive w-full sm:w-auto min-h-[52px] inline-flex items-center justify-center text-center gap-2 px-5 sm:px-8 py-4 bg-foreground text-background font-bold rounded-xl hover:bg-accent hover:text-white transition-all duration-300 shadow-lg group text-[15px] sm:text-base',
  secondary:
    'btn-interactive w-full sm:w-auto min-h-[52px] inline-flex items-center justify-center text-center gap-2 px-5 sm:px-8 py-4 bg-transparent text-foreground font-bold rounded-xl border-2 border-accent hover:bg-accent hover:text-white transition-all duration-300 shadow-lg group text-[15px] sm:text-base',
  navCompact:
    'btn-interactive inline-flex items-center rounded-xl text-xs font-black transition-all duration-500 px-5 py-2.5 bg-accent text-white hover:bg-accent-light',
  navHero:
    'btn-interactive inline-flex items-center rounded-xl text-xs font-black transition-all duration-500 px-6 py-3 bg-foreground text-background hover:bg-accent hover:text-white shadow-lg',
  mobile:
    'inline-flex items-center justify-center gap-2 w-full px-8 py-4 bg-accent text-white font-black rounded-xl text-lg shadow-glow active:scale-95',
};

export default function BookingButton({
  source,
  label = 'Agendar consulta',
  eventSlug,
  variant = 'primary',
  className,
  icon = true,
  slotIso,
  children,
  area,
}: BookingButtonProps) {
  const [open, setOpen] = useState(false);
  const slug = eventSlug || CALCOM_INITIAL_EVENT;
  // Con slotIso, el horario va como parámetros del calendario (month, date y
  // slot, como los usa la página de reservas de Cal.com) y se abre directo el
  // formulario de ese turno. Ponerlo en la ruta (/usuario/evento/<slot>) dejaba
  // el calendario cargando para siempre.
  const calLink = `${CALCOM_USERNAME}/${slug}`;
  const slotConfig = slotIso ? parametrosDeTurno(slotIso) : {};
  // Namespace único por fuente y por slot para que cada modal tenga su propia
  // instancia (evita que slots distintos compartan estado).
  // Solo letras, números y guiones: con los ":" de la hora el embed no terminaba de cargar.
  const calNamespace = `${source}-${slug}${slotIso ? `-${slotIso.slice(0, 16)}` : ''}`.replace(/[^a-zA-Z0-9-]/g, '-');
  const completedRef = useRef(false);

  useEffect(() => {
    if (!open || !isConfigured) return;

    let isActive = true;
    completedRef.current = false;

    (async () => {
      try {
        const cal = await getCalApi({ namespace: calNamespace });
        if (!isActive) return;

        cal('ui', {
          theme: 'light',
          cssVarsPerTheme: {
            light: { 'cal-brand': '#0a1929' },
            dark: { 'cal-brand': '#0a1929' },
          },
          hideEventTypeDetails: false,
          layout: 'month_view',
        });

        cal('on', {
          action: 'bookingSuccessful',
          callback: () => {
            if (completedRef.current) return;
            completedRef.current = true;
            trackBookingCompleted(source, slug);
          },
        });
      } catch (err) {
        console.error('[BookingButton] Cal.com embed init failed:', err);
      }
    })();

    return () => {
      isActive = false;
    };
  }, [open, calNamespace, source, slug]);

  const handleOpen = () => {
    if (!isConfigured) {
      console.warn('[BookingButton] VITE_CALCOM_USERNAME not configured.');
      return;
    }
    trackBookingModalOpened(source);
    contarContacto('agendar');
    setOpen(true);
  };

  // Sin config: el botón se renderiza pero te lleva al fallback (#contacto).
  if (!isConfigured) {
    return (
      <a
        href="#contacto"
        onClick={(e) => {
          e.preventDefault();
          const el = document.querySelector('#contacto');
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }}
        className={className || variantClasses[variant]}
      >
        {children ?? (
          <>
            {icon && <Calendar size={18} className="shrink-0 group-hover:rotate-6 transition-transform" />}
            {label}
          </>
        )}
      </a>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className={className || variantClasses[variant]}
        aria-haspopup="dialog"
      >
        {children ?? (
          <>
            {icon && <Calendar size={18} className="shrink-0 group-hover:rotate-6 transition-transform" />}
            {label}
          </>
        )}
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent sinBotonCerrar className="max-w-[960px] w-[95vw] h-[85vh] sm:h-[90vh] p-0 overflow-hidden bg-card">
          <DialogTitle className="sr-only">Agendar consulta</DialogTitle>
          <DialogDescription className="sr-only">
            Elegí día y horario para tu consulta. Recibís confirmación por mail.
          </DialogDescription>

          <button
            type="button"
            onClick={() => setOpen(false)}
            // El calendario de Cal.com es siempre claro: colores fijos, no los del tema
            // (en modo oscuro la cruz quedaba blanca sobre blanco).
            className="absolute top-3 right-3 z-50 w-9 h-9 flex items-center justify-center rounded-full bg-[#0a1929] hover:bg-[#0a1929]/80 text-white shadow-md transition-colors"
            aria-label="Cerrar"
          >
            <X size={18} />
          </button>

          <div className="w-full h-full overflow-auto bg-background">
            <Cal
              key={calNamespace}
              namespace={calNamespace}
              calLink={calLink}
              style={{ width: '100%', height: '100%', minHeight: '600px', overflow: 'auto' }}
              config={{
                layout: 'month_view',
                theme: 'light',
                // Llegan al webhook en payload.metadata (ver api/cal-webhook.ts).
                'metadata[origen]': source,
                ...(area ? { 'metadata[area]': area } : {}),
                ...slotConfig,
                ...metadataCal(),
              }}
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
