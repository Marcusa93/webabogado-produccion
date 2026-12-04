import { Clock, FileDown } from 'lucide-react';
import { descargarOts, descargarTsr, nombreTsr, type Registro, type Sello } from '@/lib/registro';

/** Casilla para sellar y registrar los informes del hasheador. */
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
          Sellar y registrar el informe (recomendado)
        </span>{' '}
        Suma dos sellos de tiempo independientes (Sectigo y DigiCert) y un QR para verificarlo online. Solo se envía la
        huella, nunca el archivo ni tus datos.
      </span>
    </label>
  );
}

/** Botones para bajar el comprobante (.tsr) de cada sello que acompaña al PDF. */
export function BotonesTsr({ sellos, base, ots, nombreOts }: { sellos: Sello[]; base: string; ots?: string | null; nombreOts?: string }) {
  return (
    <>
      {sellos.map((s) => (
        <button
          key={s.servicio}
          type="button"
          onClick={() => descargarTsr(s, nombreTsr(base, s))}
          className="text-accent hover:text-foreground transition-colors flex items-center gap-1 text-[10px] font-black uppercase tracking-widest"
          title={`Comprobante del sello de ${s.servicio}, para verificarlo con OpenSSL`}
        >
          <FileDown size={12} /> Sello {s.servicio}
        </button>
      ))}
      {ots && (
        <button
          type="button"
          onClick={() => descargarOts(ots, nombreOts ?? `${base}.ots`)}
          className="text-accent hover:text-foreground transition-colors flex items-center gap-1 text-[10px] font-black uppercase tracking-widest"
          title="Comprobante del sello en Bitcoin (OpenTimestamps). Se completa en unas horas: el completo se baja de /verificar."
        >
          <FileDown size={12} /> Sello Bitcoin
        </button>
      )}
    </>
  );
}

/** Mensaje al terminar el informe, según lo que se pudo sellar y registrar. */
export function mensajeDeResultado(
  registro: Registro | null,
  pedido: boolean,
): { tipo: 'success' | 'warning'; texto: string } {
  if (!pedido) return { tipo: 'success', texto: 'Informe PDF descargado.' };
  if (!registro) {
    return {
      tipo: 'warning',
      texto: 'Informe descargado sin sellos ni registro: el servicio no respondió. Probá de nuevo en un rato.',
    };
  }
  const n = registro.sellos.length;
  if (!n && registro.registrado) {
    return { tipo: 'warning', texto: 'Informe descargado y registrado, pero sin sellos de tiempo: los servicios no respondieron.' };
  }
  if (!n) return { tipo: 'warning', texto: 'Informe descargado sin sellos ni registro. Probá de nuevo en un rato.' };
  if (!registro.registrado) {
    return { tipo: 'warning', texto: 'Informe descargado con sellos, pero sin registro online (no respondió). Guardá también los sellos.' };
  }
  return {
    tipo: 'success',
    texto: `Informe descargado con ${n === 1 ? 'un sello' : `${n} sellos`} y QR de verificación. Guardá también ${n === 1 ? 'el sello' : 'los sellos'} (.tsr).`,
  };
}
