import { ClipboardList } from 'lucide-react';
import { FORMAS_DE_OBTENCION, type Declaracion } from '@/lib/declaracion';

const CAMPO =
  'w-full bg-foreground/5 border border-foreground/10 rounded-xl px-3 py-2.5 text-sm text-foreground focus:ring-2 focus:ring-accent outline-none';
const ROTULO = 'text-[10px] font-black uppercase tracking-widest text-foreground/45';

/**
 * Datos opcionales de cómo se obtuvo la prueba (cadena de custodia). Quedan
 * solo en el PDF: no se mandan a ningún servidor.
 */
export default function DeclaracionCampos({
  valor,
  onChange,
}: {
  valor: Declaracion;
  onChange: (valor: Declaracion) => void;
}) {
  const cambiar = (campo: keyof Declaracion) => (e: { target: { value: string } }) =>
    onChange({ ...valor, [campo]: e.target.value.slice(0, 300) });

  return (
    <details className="group rounded-2xl border border-foreground/10 bg-foreground/[0.03]">
      <summary className="flex items-start gap-3 p-4 md:p-5 cursor-pointer list-none">
        <ClipboardList size={18} className="text-accent shrink-0 mt-0.5" aria-hidden="true" />
        <span className="text-sm text-foreground/75 leading-relaxed">
          <span className="font-bold text-foreground">Datos de obtención (opcional)</span> Quién, de qué celular y cómo
          se obtuvo la prueba. Ordena la cadena de custodia para el escribano o el perito.{' '}
          <span className="text-accent font-bold group-open:hidden">Completar</span>
        </span>
      </summary>
      <div className="px-4 md:px-5 pb-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="space-y-1">
          <span className={ROTULO}>Tu nombre</span>
          <input className={CAMPO} value={valor.nombre} onChange={cambiar('nombre')} autoComplete="name" />
        </label>
        <label className="space-y-1">
          <span className={ROTULO}>Documento (opcional)</span>
          <input className={CAMPO} value={valor.documento} onChange={cambiar('documento')} inputMode="numeric" />
        </label>
        <label className="space-y-1">
          <span className={ROTULO}>Celular o dispositivo y línea</span>
          <input
            className={CAMPO}
            value={valor.dispositivo}
            onChange={cambiar('dispositivo')}
            placeholder="Ej.: Samsung A54, línea +54 9 381 …"
          />
        </label>
        <label className="space-y-1">
          <span className={ROTULO}>Cómo se obtuvo</span>
          <select className={CAMPO} value={valor.obtencion} onChange={cambiar('obtencion')}>
            <option value="">Elegí una opción</option>
            {FORMAS_DE_OBTENCION.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 sm:col-span-2">
          <span className={ROTULO}>Conversación o cuenta</span>
          <input
            className={CAMPO}
            value={valor.contraparte}
            onChange={cambiar('contraparte')}
            placeholder="Ej.: chat con Juan Pérez (+54 9 …) / perfil @usuario de Instagram"
          />
        </label>
        <label className="space-y-1 sm:col-span-2">
          <span className={ROTULO}>Detalle</span>
          <textarea
            className={`${CAMPO} h-20 resize-none`}
            value={valor.detalle}
            onChange={cambiar('detalle')}
            placeholder="Cualquier dato útil: cuándo lo recibiste, si lo reenviaste, etc."
          />
        </label>
        <p className="sm:col-span-2 text-[11px] text-foreground/50 leading-relaxed">
          Estos datos van solo al PDF, como declaración tuya: no se mandan a ningún servidor ni los verifica nadie.
        </p>
      </div>
    </details>
  );
}
