import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getConsent, setConsent, onConsentPreferencesOpen, type Consent } from '@/lib/consent';

export default function CookieBanner() {
  // Arranca cerrado y se abre después de montar: la elección vive en localStorage,
  // que no existe en el pre-render, y el primer render tiene que ser igual al HTML del build.
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (getConsent() === null) setOpen(true);
    return onConsentPreferencesOpen(() => setOpen(true));
  }, []);

  if (!open) return null;

  const choose = (value: Consent) => {
    setOpen(false);
    setConsent(value);
  };

  return (
    <section
      aria-label="Preferencias de cookies"
      className="fixed inset-x-3 bottom-3 sm:inset-x-auto sm:left-6 sm:bottom-6 sm:max-w-md lg:left-auto lg:right-24 z-50 flex items-center gap-2 sm:block p-2.5 pl-3.5 sm:p-5 rounded-2xl bg-card border border-foreground/10 shadow-2xl"
    >
      {/* En el celular va en una sola fila y en computadora a la derecha: así no tapa los botones de la portada. */}
      <p className="flex-1 text-xs sm:text-sm text-foreground/80 leading-snug sm:leading-relaxed sm:mb-4">
        <span className="sm:hidden">Cookies de analítica, solo si aceptás.</span>
        <span className="hidden sm:inline">
          Usamos cookies de analítica (Google Analytics y Microsoft Clarity) solo si aceptás.
        </span>{' '}
        <Link to="/privacidad" className="font-bold text-[hsl(199_25%_38%)] dark:text-accent hover:underline">
          <span className="sm:hidden">Ver más</span>
          <span className="hidden sm:inline">Política de privacidad</span>
        </Link>
      </p>
      <div className="flex gap-2 shrink-0">
        <button
          type="button"
          onClick={() => choose('denied')}
          className="sm:flex-1 min-h-[44px] sm:min-h-0 px-3 sm:px-4 sm:py-2.5 rounded-xl border border-foreground/15 text-[13px] sm:text-sm font-bold text-foreground hover:bg-foreground/5 transition-colors"
        >
          Rechazar
        </button>
        <button
          type="button"
          onClick={() => choose('granted')}
          className="sm:flex-1 min-h-[44px] sm:min-h-0 px-3 sm:px-4 sm:py-2.5 rounded-xl bg-foreground text-background text-[13px] sm:text-sm font-bold hover:bg-accent hover:text-white transition-colors"
        >
          Aceptar
        </button>
      </div>
    </section>
  );
}
