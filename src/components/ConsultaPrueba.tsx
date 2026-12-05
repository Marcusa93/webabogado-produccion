import { MessageCircle } from 'lucide-react';
import { useWhatsappHref } from '@/lib/whatsapp';
import { trackWhatsAppClick } from '@/lib/analytics';
import { contarUso } from '@/lib/uso';
import BookingButton from './BookingButton';

// Aparece cuando la persona terminó de sellar una prueba: es el momento en que
// más le sirve que un abogado le diga qué hacer con ella. Cada herramienta pasa
// su origen («sellar-foto», «sellar-web»…), que llega a MR System con el turno
// (metadata[origen] del webhook de Cal.com) y a la analítica con el WhatsApp.

export default function ConsultaPrueba({
  origen,
  numero,
  titulo = '¿Es para un caso?',
  texto = 'Te decimos qué hacer con esta prueba: si alcanza así o conviene sumar una pericia, y qué plazos corren en tu caso.',
  mensaje,
}: {
  origen: string;
  numero?: string | null;
  /** Para usar la misma tarjeta con otro texto. */
  titulo?: string;
  texto?: string;
  /** Mensaje de WhatsApp; por defecto, el de «Sellá tu prueba». */
  mensaje?: string;
}) {
  const whatsapp = useWhatsappHref(
    mensaje ??
      `Hola, sellé una prueba con «Sellá tu prueba»${numero ? ` (informe ${numero})` : ''} y quiero consultar mi caso.`,
  );
  return (
    <div className="p-5 md:p-6 rounded-[1.5rem] bg-[#0a1929] border border-white/10 text-white space-y-4 animate-in fade-in slide-in-from-top-2 duration-300">
      <div className="space-y-1.5">
        <p className="font-black text-lg">{titulo}</p>
        <p className="text-sm text-white/70 leading-relaxed">{texto}</p>
      </div>
      <div className="flex flex-wrap gap-3">
        {/* display: contents, para contar el clic sin cambiar cómo se acomoda el botón. */}
        <span className="contents" onClickCapture={() => contarUso('consulta_prueba', `turno-${origen}`)}>
          <BookingButton
            source={origen}
            label="Diagnóstico inicial sin cargo"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0a1929] font-black text-xs uppercase tracking-widest"
          />
        </span>
        <a
          href={whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => {
            trackWhatsAppClick(origen);
            contarUso('consulta_prueba', `whatsapp-${origen}`);
          }}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-white/20 hover:bg-white/10 font-black text-xs uppercase tracking-widest"
        >
          <MessageCircle size={14} /> WhatsApp
        </a>
      </div>
    </div>
  );
}
