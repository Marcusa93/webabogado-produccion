import { ClipboardCopy } from 'lucide-react';
import { toast } from 'sonner';
import { trackEvent } from '@/lib/analytics';

// «Copiar texto para el escrito»: el modelo de ofrecimiento de la prueba que también va en el PDF, con la
// huella, los sellos y el número del informe, listo para pegar en el escrito. Pensado para los colegas.

export default function CopiarEscrito({ texto, origen }: { texto: string | null; origen: string }) {
  if (!texto) return null;

  const copiar = async (boton: HTMLButtonElement) => {
    let copiado = false;
    try {
      await navigator.clipboard.writeText(texto);
      copiado = true;
    } catch {
      copiado = copiarConSeleccion(texto, boton);
    }
    if (copiado) {
      toast.success('Texto copiado. Revisalo y adaptalo a tu caso antes de presentarlo.');
      trackEvent('escrito_copiado', { origen });
    } else {
      toast.error('No se pudo copiar. El mismo texto está en el PDF, en «Texto para el escrito».');
    }
  };

  return (
    <button
      type="button"
      onClick={(e) => void copiar(e.currentTarget)}
      className="inline-flex items-center justify-center gap-2 px-2 py-1.5 text-accent hover:text-accent/80 text-xs font-bold uppercase tracking-widest transition-colors"
    >
      <ClipboardCopy size={14} aria-hidden="true" /> Copiar texto para el escrito
    </button>
  );
}

/**
 * Para los navegadores que no dejan usar el portapapeles moderno: un textarea temporal, seleccionado y copiado.
 * Va al lado del botón (no en el body) porque la ventana de la herramienta retiene el foco.
 */
function copiarConSeleccion(texto: string, junto: HTMLElement): boolean {
  const area = document.createElement('textarea');
  area.value = texto;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  (junto.parentElement ?? document.body).appendChild(area);
  area.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  area.remove();
  return ok;
}
