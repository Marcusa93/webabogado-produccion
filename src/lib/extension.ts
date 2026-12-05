// Extensión «Sellá tu prueba» para el navegador (carpeta extension/), publicada
// solo en Chrome Web Store. Desde esa tienda también la instalan Edge, Brave y
// Opera en la computadora; en el celular ningún navegador la admite.

import { trackEvent } from '@/lib/analytics';
import { contarUso } from '@/lib/uso';

/** Publicada en Chrome Web Store (04/12/2026). En false no se muestra nada en la web. */
export const EXTENSION_PUBLICADA = true;

/** Ficha en la tienda (el número del elemento es fijo desde que se creó el borrador). */
export const EXTENSION_URL = 'https://chromewebstore.google.com/detail/lfjlhnckeebdlcpadaifgboomghmnecn';

/**
 * - `instalable`: computadora con un navegador basado en Chromium (Chrome, Edge, Brave, Opera).
 * - `otro`: computadora con Safari, Firefox u otro que no instala desde esa tienda.
 * - `celular`: teléfono o tableta, donde las extensiones no corren.
 */
export type NavegadorExtension = 'instalable' | 'otro' | 'celular';

type DatosNavegador = {
  userAgent: string;
  maxTouchPoints?: number;
  userAgentData?: { mobile?: boolean; brands?: { brand: string }[] };
};

export function navegadorExtension(nav: DatosNavegador): NavegadorExtension {
  const ua = nav.userAgent;
  const celular =
    nav.userAgentData?.mobile === true ||
    /Android|iPhone|iPad|iPod|Mobi/i.test(ua) ||
    // El iPad se anuncia como Mac: lo delata la pantalla táctil.
    (/Macintosh/.test(ua) && (nav.maxTouchPoints ?? 0) > 1);
  if (celular) return 'celular';
  const chromium =
    nav.userAgentData?.brands?.some((b) => b.brand === 'Chromium') ??
    (/Chrome\/\d/.test(ua) && !/Firefox\//.test(ua));
  return chromium ? 'instalable' : 'otro';
}

/** Clic en «Agregar a Chrome» o en el link de la extensión, para medir de dónde viene. */
export const clicExtension = (lugar: string) => {
  trackEvent('extension_click', { lugar, category: 'conversion' });
  contarUso('extension', lugar);
};
