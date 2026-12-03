import { useState } from 'react';
import { FileDown, Loader2, Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { BANCOS } from '@/data/bancos';
import {
  OPERACION_VACIA,
  QUE_PASO,
  RECLAMO_VACIO,
  faltaEnReclamo,
  type DatosReclamo,
  type QuePaso,
} from '@/lib/reclamoBanco';
import ConsultaPrueba from './ConsultaPrueba';

// Formulario de la nota de reclamo al banco o la billetera (dentro de «Antes de
// transferir»). El PDF se arma en el navegador con src/lib/reclamoBanco.ts.

const BILLETERAS = ['Mercado Pago', 'Ualá', 'Naranja X', 'Personal Pay', 'Cuenta DNI', 'MODO', 'Prex', 'Lemon Cash', 'Brubank'];
const ENTIDADES = [...new Set([...BILLETERAS, ...Object.values(BANCOS)])].sort((a, b) => a.localeCompare(b, 'es'));

const CAMPO =
  'w-full bg-foreground/5 border border-foreground/10 rounded-xl px-3.5 py-3 text-sm font-normal normal-case tracking-normal text-foreground outline-none focus:ring-2 focus:ring-accent';
const ROTULO = 'block space-y-1.5 text-[10px] font-black uppercase tracking-widest text-foreground/50';
const MAX_OPERACIONES = 15;

export default function ReclamoBanco() {
  const [d, setD] = useState<DatosReclamo>(RECLAMO_VACIO);
  const [generando, setGenerando] = useState(false);
  const [listo, setListo] = useState(false);
  const cambiar = <K extends keyof DatosReclamo>(k: K, v: DatosReclamo[K]) => setD((prev) => ({ ...prev, [k]: v }));
  const texto = (k: 'entidad' | 'nombre' | 'dni' | 'cuil' | 'domicilio' | 'email' | 'telefono' | 'cuenta' | 'aviso' | 'denuncia' | 'ciudad') => ({
    value: d[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => cambiar(k, e.target.value),
  });
  const alternar = (q: QuePaso) => cambiar('que', d.que.includes(q) ? d.que.filter((x) => x !== q) : [...d.que, q]);
  const operacion = (i: number, k: 'fecha' | 'monto' | 'destino', v: string) =>
    cambiar('operaciones', d.operaciones.map((o, j) => (j === i ? { ...o, [k]: v } : o)));

  const descargar = async () => {
    const falta = faltaEnReclamo(d);
    if (falta) {
      toast.error(`Falta ${falta}.`);
      return;
    }
    setGenerando(true);
    try {
      const { generarReclamo, nombreDelReclamo } = await import('@/lib/reclamoBanco');
      const doc = await generarReclamo(d);
      doc.save(nombreDelReclamo(d));
      setListo(true);
    } catch (e) {
      console.error(e);
      toast.error('No pudimos armar la nota. Probá de nuevo.');
    } finally {
      setGenerando(false);
    }
  };

  return (
    <div className="p-5 md:p-7 rounded-[1.5rem] border-2 border-foreground/10 space-y-6">
      <div className="space-y-1.5">
        <p className="font-black text-lg text-foreground">Nota de reclamo para tu banco o billetera</p>
        <p className="text-sm text-foreground/60 leading-relaxed">
          Completá lo que sepas y bajá la nota en PDF, lista para firmar y presentar. Pide el número de reclamo, el bloqueo,
          el reintegro y los registros de las operaciones. Se arma en tu dispositivo: no recibimos tus datos.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className={`${ROTULO} sm:col-span-2`}>
          Banco o billetera *
          <input {...texto('entidad')} list="entidades-reclamo" placeholder="Ej.: Banco Macro, Mercado Pago" className={CAMPO} />
          <datalist id="entidades-reclamo">
            {ENTIDADES.map((e) => (
              <option key={e} value={e} />
            ))}
          </datalist>
        </label>
        <label className={ROTULO}>
          Nombre y apellido *
          <input {...texto('nombre')} autoComplete="name" className={CAMPO} />
        </label>
        <label className={ROTULO}>
          DNI *
          <input {...texto('dni')} inputMode="numeric" className={CAMPO} />
        </label>
        <label className={ROTULO}>
          CUIL o CUIT
          <input {...texto('cuil')} inputMode="numeric" className={CAMPO} />
        </label>
        <label className={ROTULO}>
          Cuenta o tarjeta afectada
          <input {...texto('cuenta')} placeholder="Ej.: caja de ahorro terminada en 4821" className={CAMPO} />
        </label>
        <label className={`${ROTULO} sm:col-span-2`}>
          Domicilio
          <input {...texto('domicilio')} autoComplete="street-address" className={CAMPO} />
        </label>
        <label className={ROTULO}>
          Mail
          <input {...texto('email')} type="email" autoComplete="email" className={CAMPO} />
        </label>
        <label className={ROTULO}>
          Teléfono
          <input {...texto('telefono')} type="tel" autoComplete="tel" className={CAMPO} />
        </label>
      </div>

      <fieldset className="space-y-3">
        <legend className={ROTULO}>¿Qué pasó? *</legend>
        <div className="flex flex-wrap gap-2">
          {QUE_PASO.map(([q, etiqueta]) => (
            <button
              key={q}
              type="button"
              onClick={() => alternar(q)}
              aria-pressed={d.que.includes(q)}
              className={`px-3.5 py-2 rounded-full text-xs font-bold border transition-colors ${
                d.que.includes(q) ? 'bg-accent text-white border-accent' : 'border-foreground/15 text-foreground/70 hover:border-accent'
              }`}
            >
              {etiqueta}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {(
            [
              ['sin-mi', 'No las hice yo'],
              ['engano', 'Las hice yo, pero engañado o engañada'],
            ] as const
          ).map(([v, etiqueta]) => (
            <label
              key={v}
              className={`flex items-center gap-2.5 p-3 rounded-xl border text-sm cursor-pointer ${
                d.como === v ? 'border-accent bg-accent/5 text-foreground font-bold' : 'border-foreground/10 text-foreground/70'
              }`}
            >
              <input type="radio" name="como-reclamo" checked={d.como === v} onChange={() => cambiar('como', v)} className="accent-[#567c8f]" />
              {etiqueta}
            </label>
          ))}
        </div>
        <label className={ROTULO}>
          Cómo fue, en pocas palabras
          <textarea
            value={d.relato}
            onChange={(e) => cambiar('relato', e.target.value)}
            rows={3}
            maxLength={700}
            placeholder="Ej.: me llamaron haciéndose pasar por el banco y me pidieron un código que me llegó por SMS"
            className={CAMPO}
          />
        </label>
      </fieldset>

      <div className="space-y-3">
        <p className={ROTULO}>Operaciones que desconocés</p>
        {d.operaciones.map((o, i) => (
          <div key={i} className="grid grid-cols-[1fr_1fr] sm:grid-cols-[1fr_1fr_2fr_auto] gap-2 items-center">
            <input value={o.fecha} onChange={(e) => operacion(i, 'fecha', e.target.value)} placeholder="Fecha y hora" aria-label={`Fecha de la operación ${i + 1}`} className={CAMPO} />
            <input value={o.monto} onChange={(e) => operacion(i, 'monto', e.target.value)} placeholder="Monto" aria-label={`Monto de la operación ${i + 1}`} className={CAMPO} />
            <input
              value={o.destino}
              onChange={(e) => operacion(i, 'destino', e.target.value)}
              placeholder="Destino (CBU, alias) o comercio"
              aria-label={`Destino de la operación ${i + 1}`}
              className={`${CAMPO} col-span-2 sm:col-span-1`}
            />
            {d.operaciones.length > 1 && (
              <button
                type="button"
                onClick={() => cambiar('operaciones', d.operaciones.filter((_, j) => j !== i))}
                aria-label={`Quitar la operación ${i + 1}`}
                className="justify-self-end p-2 text-foreground/40 hover:text-red-600"
              >
                <X size={16} />
              </button>
            )}
          </div>
        ))}
        {d.operaciones.length < MAX_OPERACIONES && (
          <button
            type="button"
            onClick={() => cambiar('operaciones', [...d.operaciones, OPERACION_VACIA])}
            className="inline-flex items-center gap-1.5 text-accent font-black text-xs uppercase tracking-widest"
          >
            <Plus size={14} /> Sumar otra operación
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className={ROTULO}>
          ¿Cuándo y cómo avisaste a la entidad?
          <input {...texto('aviso')} placeholder="Ej.: el 2/12 a las 15 h, por teléfono" className={CAMPO} />
        </label>
        <label className={ROTULO}>
          Denuncia penal (si la hiciste)
          <input {...texto('denuncia')} placeholder="Número y dónde la hiciste" className={CAMPO} />
        </label>
        <label className={ROTULO}>
          Ciudad
          <input {...texto('ciudad')} className={CAMPO} />
        </label>
      </div>

      <button
        type="button"
        onClick={() => void descargar()}
        disabled={generando}
        className="px-6 py-3.5 bg-accent text-white font-black rounded-xl text-xs uppercase tracking-widest hover:shadow-glow transition-all active:scale-95 disabled:opacity-50 inline-flex items-center justify-center gap-2"
      >
        {generando ? <Loader2 size={14} className="animate-spin" /> : <FileDown size={14} />}
        {generando ? 'Armando la nota…' : 'Descargar la nota (PDF)'}
      </button>

      {listo && <ConsultaPrueba origen="reclamo-banco" />}
    </div>
  );
}
