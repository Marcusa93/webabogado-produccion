import { trackEvent } from './analytics';

// Compartir un texto desde una herramienta: en el celular abre el menú de
// compartir del sistema; en la computadora, WhatsApp Web. Mide qué se comparte
// (evento «compartir» con la herramienta y qué cosa).
export async function compartir(texto: string, herramienta: string, que: string) {
  trackEvent('compartir', { herramienta, que });
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ text: texto });
      return;
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return;
    }
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank', 'noopener,noreferrer');
}
