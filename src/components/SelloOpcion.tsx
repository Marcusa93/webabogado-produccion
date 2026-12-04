import { useState } from "react";
import { Clock, FileDown } from "lucide-react";
import {
  SERVICIOS,
  descargarOts,
  descargarTsr,
  guardarServicios,
  nombreTsr,
  serviciosElegidos,
  type Registro,
  type Sello,
  type Servicio,
} from "@/lib/registro";

const DESCRIPCION: Record<Servicio, string> = {
  Sectigo: "empresa certificadora, hora exacta (RFC 3161)",
  DigiCert: "empresa certificadora, hora exacta (RFC 3161)",
  Bitcoin:
    "OpenTimestamps: descentralizado, no depende de ninguna empresa y no vence; precisión de alrededor de una hora",
};

/** Qué servicios sellan: los tres por defecto; se recuerda la elección. Al menos uno. */
export function ElegirServicios() {
  const [elegidos, setElegidos] = useState<Servicio[]>(serviciosElegidos);
  const cambiar = (s: Servicio, si: boolean) => {
    const nuevos = SERVICIOS.filter((x) =>
      x === s ? si : elegidos.includes(x),
    );
    if (!nuevos.length) return;
    setElegidos(nuevos);
    guardarServicios(nuevos);
  };
  return (
    <div className="flex flex-col gap-1.5 pl-7 pt-1">
      {SERVICIOS.map((s) => (
        <label
          key={s}
          className="flex items-start gap-2 text-xs text-foreground/70 cursor-pointer"
        >
          <input
            type="checkbox"
            checked={elegidos.includes(s)}
            disabled={elegidos.length === 1 && elegidos.includes(s)}
            onChange={(e) => cambiar(s, e.target.checked)}
            className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[hsl(var(--accent))]"
          />
          <span>
            <span className="font-bold text-foreground/85">{s}</span> ·{" "}
            {DESCRIPCION[s]}
          </span>
        </label>
      ))}
    </div>
  );
}

/** Casilla para sellar y registrar los informes del hasheador. */
export function SelloOpcion({
  activo,
  onChange,
}: {
  activo: boolean;
  onChange: (activo: boolean) => void;
}) {
  return (
    <div className="p-4 md:p-5 rounded-2xl bg-accent/5 border border-accent/15">
      <label className="flex items-start gap-3 cursor-pointer">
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
          </span>{" "}
          Suma sellos de tiempo independientes (Sectigo, DigiCert y Bitcoin, a
          elección) y un QR para verificarlo online. Solo se envía la huella,
          nunca el archivo ni tus datos.
        </span>
      </label>
      {activo && <ElegirServicios />}
    </div>
  );
}

/** Botones para bajar el comprobante (.tsr) de cada sello que acompaña al PDF. */
export function BotonesTsr({
  sellos,
  base,
  ots,
  nombreOts,
}: {
  sellos: Sello[];
  base: string;
  ots?: string | null;
  nombreOts?: string;
}) {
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
): { tipo: "success" | "warning"; texto: string } {
  if (!pedido) return { tipo: "success", texto: "Informe PDF descargado." };
  if (!registro) {
    return {
      tipo: "warning",
      texto:
        "Informe descargado sin sellos ni registro: el servicio no respondió. Probá de nuevo en un rato.",
    };
  }
  const n = registro.sellos.length;
  if (!n && registro.registrado) {
    return {
      tipo: "warning",
      texto:
        "Informe descargado y registrado, pero sin sellos de tiempo: los servicios no respondieron.",
    };
  }
  if (!n)
    return {
      tipo: "warning",
      texto:
        "Informe descargado sin sellos ni registro. Probá de nuevo en un rato.",
    };
  if (!registro.registrado) {
    return {
      tipo: "warning",
      texto:
        "Informe descargado con sellos, pero sin registro online (no respondió). Guardá también los sellos.",
    };
  }
  return {
    tipo: "success",
    texto: `Informe descargado con ${n === 1 ? "un sello" : `${n} sellos`} y QR de verificación. Guardá también ${n === 1 ? "el sello" : "los sellos"} (.tsr).`,
  };
}
