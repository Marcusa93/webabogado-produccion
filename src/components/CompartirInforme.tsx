import { useEffect, useState } from 'react';
import { Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { trackEvent } from '@/lib/analytics';

// «Compartir informe»: manda el PDF recién armado por el menú de compartir del
// celular (WhatsApp, mail, Drive…). Solo aparece donde el navegador puede
// compartir archivos (celulares y algunas computadoras); en el resto, el PDF ya
// quedó descargado.

export default function CompartirInforme({ archivo, origen }: { archivo: File | null; origen: string }) {
  const [puede, setPuede] = useState(false);
  useEffect(() => {
    setPuede(!!archivo && typeof navigator.canShare === 'function' && navigator.canShare({ files: [archivo] }));
  }, [archivo]);
  if (!archivo || !puede) return null;

  const compartir = async () => {
    try {
      await navigator.share({ files: [archivo], title: 'Informe de integridad' });
      trackEvent('informe_compartido', { origen });
    } catch (e) {
      if ((e as DOMException)?.name !== 'AbortError') toast.error('No se pudo compartir. El PDF quedó en tus descargas.');
    }
  };

  return (
    <button
      type="button"
      onClick={() => void compartir()}
      className="px-6 py-3.5 rounded-xl border border-accent/40 text-accent font-black text-xs uppercase tracking-widest hover:bg-accent/10 transition-colors inline-flex items-center justify-center gap-2"
    >
      <Share2 size={14} /> Compartir informe
    </button>
  );
}
