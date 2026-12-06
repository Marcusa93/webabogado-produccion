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
      className="fixed inset-x-3 bottom-3 sm:inset-x-auto sm:left-6 sm:bottom-6 sm:max-w-md z-50 p-4 sm:p-5 rounded-2xl bg-card border border-foreground/10 shadow-2xl"
    >
      {/* Corto a propósito: en el celular tapaba un cuarto de la primera pantalla. */}
      <p className="text-[13px] sm:text-sm text-foreground/80 leading-snug sm:leading-relaxed mb-3 sm:mb-4">
        Usamos cookies de analítica (Google Analytics y Microsoft Clarity) solo si aceptás.{' '}
        <Link to="/privacidad" className="font-bold text-[hsl(199_25%_38%)] hover:underline">
          Política de privacidad
        </Link>
        .
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => choose('denied')}
          className="flex-1 px-4 py-2 sm:py-2.5 rounded-xl border border-foreground/15 text-sm font-bold text-foreground hover:bg-foreground/5 transition-colors"
        >
          Rechazar
        </button>
        <button
          type="button"
          onClick={() => choose('granted')}
          className="flex-1 px-4 py-2 sm:py-2.5 rounded-xl bg-foreground text-background text-sm font-bold hover:bg-accent hover:text-white transition-colors"
        >
          Aceptar
        </button>
      </div>
    </section>
  );
}
