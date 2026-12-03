import { useState } from 'react';
import { ExternalLink, FileDown, Loader2, PhoneOff } from 'lucide-react';
import { toast } from 'sonner';
import { trackEvent } from '@/lib/analytics';
import { PEDIDO_VACIO, PEDIDOS, faltaEnPedido, plazos, type DatosPedido, type Pedido } from '@/lib/datosPersonales';
import ConsultaPrueba from './ConsultaPrueba';

// «Tus datos personales» (/herramientas#tus-datos): nota para pedirle a una
// empresa, cobranza o base de datos qué datos tuyos tiene, que los corrija o los
// borre, que te saque de sus listas de publicidad o que deje de informar una
// deuda vieja (Ley 25.326), más el Registro No Llame. El PDF se arma en el
// navegador con src/lib/datosPersonales.ts.

const CAMPO =
  'w-full bg-foreground/5 border border-foreground/10 rounded-xl px-3.5 py-3 text-sm font-normal normal-case tracking-normal text-foreground outline-none focus:ring-2 focus:ring-accent';
const ROTULO = 'block space-y-1.5 text-[10px] font-black uppercase tracking-widest text-foreground/50';

const SUGERIDAS = ['Equifax (Veraz)', 'Nosis', 'Experian', 'Personal', 'Movistar', 'Claro', 'DirecTV', 'Telecentro', 'Naranja X', 'Mercado Pago'];

type CampoTexto = 'entidad' | 'nombre' | 'dni' | 'cuil' | 'domicilio' | 'email' | 'telefono' | 'motivo' | 'correccion' | 'acreedor' | 'fechaDeuda' | 'ciudad';

export default function DatosPersonales() {
  const [d, setD] = useState<DatosPedido>(PEDIDO_VACIO);
  const [generando, setGenerando] = useState(false);
  const [listo, setListo] = useState(false);
  const cambiar = <K extends keyof DatosPedido>(k: K, v: DatosPedido[K]) => setD((prev) => ({ ...prev, [k]: v }));
  const texto = (k: CampoTexto) => ({
    value: d[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => cambiar(k, e.target.value),
  });
  const alternar = (p: Pedido) => cambiar('pedidos', d.pedidos.includes(p) ? d.pedidos.filter((x) => x !== p) : [...d.pedidos, p]);

  const descargar = async () => {
    const falta = faltaEnPedido(d);
    if (falta) {
      toast.error(`Falta ${falta}.`);
      return;
    }
    setGenerando(true);
    try {
      const { generarPedido, nombreDelPedido } = await import('@/lib/datosPersonales');
      const doc = await generarPedido(d);
      doc.save(nombreDelPedido(d));
      setListo(true);
      trackEvent('datos_personales_nota', { pedidos: d.pedidos.join(',') });
    } catch (e) {
      console.error(e);
      toast.error('No pudimos armar la nota. Probá de nuevo.');
    } finally {
      setGenerando(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="p-5 md:p-7 rounded-[1.5rem] border-2 border-foreground/10 space-y-6">
        <div className="space-y-1.5">
          <p className="font-black text-lg text-foreground">Nota para la empresa que tiene tus datos</p>
          <p className="text-sm text-foreground/60 leading-relaxed">
            Completá lo que sepas y bajá la nota en PDF, lista para firmar y mandar. Se arma en tu dispositivo: no recibimos
            tus datos.
          </p>
        </div>

        <fieldset className="space-y-3">
          <legend className={ROTULO}>¿Qué pedís? *</legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {PEDIDOS.map((p) => {
              const activo = d.pedidos.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => alternar(p.id)}
                  aria-pressed={activo}
                  className={`text-left p-3.5 rounded-xl border-2 transition-colors ${
                    activo ? 'border-accent bg-accent/10' : 'border-foreground/10 hover:border-foreground/25'
                  }`}
                >
                  <span className="block text-sm font-black text-foreground">{p.titulo}</span>
                  <span className="block text-[11px] text-foreground/55 leading-snug mt-0.5">{p.detalle}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {d.pedidos.includes('rectificacion') && (
          <label className={ROTULO}>
            ¿Qué dato está mal y cuál es el correcto? *
            <input {...texto('correccion')} placeholder="Ej.: figura el domicilio Laprida 100; el correcto es San Martín 123" className={CAMPO} />
          </label>
        )}

        {d.pedidos.includes('deuda') && (
          <div className="p-4 rounded-2xl bg-foreground/[0.04] border border-foreground/10 space-y-3">
            <label className={ROTULO}>
              ¿Con quién era la deuda? *
              <input {...texto('acreedor')} placeholder="Ej.: Banco X, tarjeta Y, empresa de telefonía Z" className={CAMPO} />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(
                [
                  ['pagada', 'La pagué hace más de 2 años'],
                  ['vieja', 'No la pagué, pero la última novedad tiene más de 5 años'],
                ] as const
              ).map(([v, etiqueta]) => (
                <label
                  key={v}
                  className={`flex items-center gap-2.5 p-3 rounded-xl border text-sm cursor-pointer ${
                    d.deuda === v ? 'border-accent bg-accent/5 text-foreground font-bold' : 'border-foreground/10 text-foreground/70'
                  }`}
                >
                  <input type="radio" name="deuda" checked={d.deuda === v} onChange={() => cambiar('deuda', v)} className="accent-[#567c8f]" />
                  {etiqueta}
                </label>
              ))}
            </div>
            <label className={ROTULO}>
              {d.deuda === 'pagada' ? '¿Cuándo la pagaste?' : '¿Cuándo fue la última novedad?'}
              <input {...texto('fechaDeuda')} placeholder="Ej.: marzo de 2022" className={CAMPO} />
            </label>
            <p className="text-[11px] text-foreground/55 leading-relaxed">
              La ley permite informar una deuda durante cinco años desde la última información negativa, y solo dos años
              después de pagada (art. 26 de la Ley 25.326).
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className={`${ROTULO} sm:col-span-2`}>
            Empresa o base de datos *
            <input {...texto('entidad')} list="entidades-datos" placeholder="Ej.: Equifax (Veraz), una cobranza, tu compañía de celular" className={CAMPO} />
            <datalist id="entidades-datos">
              {SUGERIDAS.map((e) => (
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
            Domicilio
            <input {...texto('domicilio')} autoComplete="street-address" className={CAMPO} />
          </label>
          <label className={ROTULO}>
            Mail para la respuesta
            <input {...texto('email')} type="email" autoComplete="email" className={CAMPO} />
          </label>
          <label className={ROTULO}>
            Teléfono
            <input {...texto('telefono')} type="tel" autoComplete="tel" className={CAMPO} />
          </label>
          <label className={`${ROTULO} sm:col-span-2`}>
            ¿Cómo sabés que tienen tus datos? (opcional)
            <input {...texto('motivo')} placeholder="Ej.: me llaman todos los días para venderme un seguro" className={CAMPO} />
          </label>
          <label className={ROTULO}>
            Ciudad
            <input {...texto('ciudad')} className={CAMPO} />
          </label>
        </div>

        {d.pedidos.length > 0 && (
          <p className="text-xs text-foreground/60 leading-relaxed">
            Tienen {plazos(d)} desde que reciben la nota. Si no responden, lo denunciás gratis ante la Agencia de Acceso a
            la Información Pública: en el PDF te explicamos cómo.
          </p>
        )}

        <button
          type="button"
          onClick={() => void descargar()}
          disabled={generando}
          className="px-6 py-3.5 bg-accent text-white font-black rounded-xl text-xs uppercase tracking-widest hover:shadow-glow transition-all active:scale-95 disabled:opacity-50 inline-flex items-center justify-center gap-2"
        >
          {generando ? <Loader2 size={14} className="animate-spin" /> : <FileDown size={14} />}
          {generando ? 'Armando la nota…' : 'Descargar la nota (PDF)'}
        </button>

        {listo && (
          <ConsultaPrueba
            origen="datos-personales"
            titulo="¿Te siguen llamando o no te responden?"
            texto="Si te reclaman una deuda que no es tuya o ya prescribió, o una empresa no cumple, podemos intimarla o iniciar un hábeas data. La primera consulta es gratis."
            mensaje="Hola, armé la nota de datos personales en la web y quiero consultar mi caso."
          />
        )}
      </div>

      <div className="p-5 md:p-6 rounded-[1.5rem] bg-foreground/[0.04] border border-foreground/10 flex flex-col sm:flex-row gap-4 sm:items-center">
        <PhoneOff size={22} className="text-accent shrink-0" aria-hidden="true" />
        <div className="flex-1 space-y-1">
          <p className="font-black text-foreground">¿Te llaman para venderte cosas? Anotate en No Llame</p>
          <p className="text-sm text-foreground/65 leading-relaxed">
            Es gratis, con tu DNI en Mi Argentina. Rige a los 30 días y no vence. Si después te siguen llamando para
            venderte algo, lo denunciás en el mismo sitio con el día, la hora y el número.
          </p>
        </div>
        <a
          href="https://nollame.aaip.gob.ar/"
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackEvent('no_llame', { herramienta: 'datos-personales' })}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl border border-accent/40 text-accent font-black text-[11px] uppercase tracking-widest hover:bg-accent/10 shrink-0"
        >
          Ir a No Llame <ExternalLink size={12} />
        </a>
      </div>
    </div>
  );
}
