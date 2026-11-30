import { Clock } from 'lucide-react';
import { FileDown } from 'lucide-react';
import { descargarTsr, type Sello } from '@/lib/sello';

/** Casilla para sumar el sello de tiempo de un tercero a los informes del hasheador. */
export function SelloOpcion({ activo, onChange }: { activo: boolean; onChange: (activo: boolean) => void }) {
  return (
    <label className="flex items-start gap-3 p-4 md:p-5 rounded-2xl bg-accent/5 border border-accent/15 cursor-pointer">
      <input
        type="checkbox"
        checked={activo}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-4 w-4 shrink-0 accent-[hsl(var(--accent))]"
      />
      <span className="text-sm text-foreground/75 leading-relaxed">
        <span className="inline-flex items-center gap-1.5 font-bold text-foreground">
          <Clock size={14} className="text-accent" aria-hidden="true" />
          Sumar sello de tiempo de un tercero
        </span>{' '}
        (estándar RFC 3161, de Sectigo o DigiCert). Prueba que la huella existía a esa hora, sin depender del reloj de
        tu dispositivo. Se envía solo la huella SHA-256, nunca el archivo.
      </span>
    </label>
  );
}

/** Botón para bajar el comprobante del sello (.tsr) que acompaña al PDF. */
export function BotonTsr({ sello, nombre }: { sello: Sello; nombre: string }) {
  return (
    <button
      type="button"
      onClick={() => descargarTsr(sello, nombre)}
      className="text-accent hover:text-foreground transition-colors flex items-center gap-1 text-[10px] font-black uppercase tracking-widest"
      title="Comprobante del sello de tiempo, para verificarlo con OpenSSL"
    >
      <FileDown size={12} /> Sello .tsr
    </button>
  );
}
