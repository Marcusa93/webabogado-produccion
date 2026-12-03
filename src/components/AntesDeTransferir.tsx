import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, FileText, Info, Loader2, MessageCircle, Search, Share2, Stamp, XCircle } from 'lucide-react';
import {
  TEXTO_HERRAMIENTA,
  revisar,
  sumarChequeo,
  textoParaCompartir,
  type Chequeo,
  type Nivel,
  type Resultado,
} from '@/lib/antesDeTransferir';
import { trackEvent } from '@/lib/analytics';
import { RECLAMO_PUBLICADO } from '@/lib/reclamoBanco';

// El formulario de la nota de reclamo se baja recién cuando alguien lo abre.
const ReclamoBanco = lazy(() => import('./ReclamoBanco'));
import { useWhatsappHref } from '@/lib/whatsapp';
import BookingButton from './BookingButton';

// «Antes de transferir, chequeá» (/herramientas): se pega un CBU, CVU, CUIT, alias
// o link y aparecen las señales de alerta. La lógica está en
// src/lib/antesDeTransferir.ts; de un link, el dominio se consulta en /api/chequeo.

const SENALES_DE_ESTAFA = [
  ['Apuro', 'Te dicen que te bloquean la cuenta, que es la última oportunidad o que te transfirieron «por error» y tenés que devolver.'],
  ['Claves y códigos', 'Te piden la clave, el token o el código que te llegó por SMS. Nadie legítimo los pide: ni el banco ni la billetera.'],
  ['Pagar para cobrar', 'Tenés que pagar algo antes para recibir un premio, un préstamo, un trabajo o una devolución.'],
  ['Otro titular', 'La cuenta está a nombre de alguien distinto de quien te vende o te cobra.'],
  ['Ganancias seguras', 'Inversiones con rendimientos fijos o muy altos. Fijate si la empresa está autorizada por la CNV.'],
  ['Links que «son del banco»', 'Te llegan por SMS, WhatsApp o mail. Entrá siempre desde la app oficial, nunca desde un link.'],
] as const;

const ICONOS: Record<Nivel, { icono: typeof Info; color: string }> = {
  alerta: { icono: XCircle, color: 'text-red-600 dark:text-red-400' },
  atencion: { icono: AlertTriangle, color: 'text-amber-500' },
  ok: { icono: CheckCircle2, color: 'text-emerald-600 dark:text-emerald-400' },
  info: { icono: Info, color: 'text-accent' },
};

async function consultarDominio(dominio: string): Promise<Chequeo | null> {
  try {
    const r = await fetch(`/api/chequeo?dominio=${encodeURIComponent(dominio)}`);
    const d = await r.json().catch(() => null);
    return r.ok && d?.ok ? (d as Chequeo) : null;
  } catch {
    return null;
  }
}

// En el celular abre el menú de compartir del sistema; en la computadora, WhatsApp Web.
async function compartir(texto: string, que: 'resultado' | 'herramienta') {
  trackEvent('compartir', { herramienta: 'antes-de-transferir', que });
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

function Tarjeta({ r }: { r: Resultado }) {
  const alertas = r.senales.filter((s) => s.nivel === 'alerta').length;
  return (
    <div
      className={`p-5 rounded-[1.5rem] border-2 space-y-4 animate-in fade-in slide-in-from-top-2 duration-300 ${
        alertas ? 'border-red-500/40 bg-red-500/[0.04]' : 'border-foreground/10 bg-foreground/[0.03]'
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="font-black text-foreground">{r.titulo}</p>
        {alertas > 0 && (
          <span className="px-2.5 py-1 rounded-full bg-red-500/15 text-red-700 dark:text-red-300 text-[10px] font-black uppercase tracking-widest">
            {alertas === 1 ? '1 alerta' : `${alertas} alertas`}
          </span>
        )}
      </div>
      {r.datos.length > 0 && (
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
          {r.datos.map(([k, v]) => (
            <div key={k}>
              <dt className="text-[10px] font-black uppercase tracking-widest text-foreground/45">{k}</dt>
              <dd className="font-bold text-foreground break-all">{v}</dd>
            </div>
          ))}
        </dl>
      )}
      <ul className="space-y-2">
        {r.senales.map((s) => {
          const { icono: Icono, color } = ICONOS[s.nivel];
          return (
            <li key={s.texto} className="flex items-start gap-2 text-sm text-foreground/75 leading-relaxed">
              <Icono size={16} className={`shrink-0 mt-0.5 ${color}`} aria-hidden="true" /> {s.texto}
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        onClick={() => void compartir(textoParaCompartir(r), 'resultado')}
        className="inline-flex items-center gap-2 text-accent hover:underline font-black text-xs uppercase tracking-widest"
      >
        <Share2 size={14} /> Mandáselo a alguien
      </button>
    </div>
  );
}

export default function AntesDeTransferir({ onSellar }: { onSellar?: () => void }) {
  const [texto, setTexto] = useState('');
  const [consultando, setConsultando] = useState(false);
  const [resultados, setResultados] = useState<Resultado[]>([]);
  const whatsapp = useWhatsappHref('Hola, usé «Antes de transferir» de la web y quiero consultar por una posible estafa.');
  // La nota de reclamo se ve publicada o, mientras el estudio revisa el texto, con ?vista-previa en la dirección.
  const [conReclamo, setConReclamo] = useState(RECLAMO_PUBLICADO);
  const [reclamoAbierto, setReclamoAbierto] = useState(false);
  const reclamoRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has('vista-previa')) setConReclamo(true);
  }, []);
  const abrirReclamo = () => {
    setReclamoAbierto(true);
    trackEvent('reclamo_banco_abierto', { herramienta: 'antes-de-transferir' });
    setTimeout(() => reclamoRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  const chequear = async () => {
    const t = texto.trim();
    if (!t || consultando) return;
    let r = revisar(t);
    if (r.dominio) {
      setConsultando(true);
      const c = await consultarDominio(r.dominio);
      setConsultando(false);
      if (c) r = sumarChequeo(r, c);
      else r = { ...r, datos: [...r.datos, ['Registrado', 'No se pudo consultar']] };
    }
    setResultados((prev) => [r, ...prev].slice(0, 6));
    setTexto('');
  };

  return (
    <div className="w-full space-y-8">
      <div className="space-y-3">
        <form
          className="flex flex-col sm:flex-row gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void chequear();
          }}
        >
          <input
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="CBU, CVU, CUIT, alias o link"
            aria-label="Dato a chequear"
            autoComplete="off"
            spellCheck={false}
            className="flex-1 min-w-0 bg-foreground/5 border border-foreground/10 rounded-xl px-4 py-3.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-accent"
          />
          <button
            type="submit"
            disabled={!texto.trim() || consultando}
            className="px-6 py-3.5 bg-accent text-white font-black rounded-xl text-xs uppercase tracking-widest hover:shadow-glow transition-all active:scale-95 disabled:opacity-50 inline-flex items-center justify-center gap-2 shrink-0"
          >
            {consultando ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
            {consultando ? 'Consultando…' : 'Chequear'}
          </button>
        </form>
        <p className="text-xs text-foreground/50 leading-relaxed">
          El CBU, el CVU y el CUIT se revisan en tu dispositivo. De un link solo consultamos el dominio. No guardamos nada.
        </p>
        <button
          type="button"
          onClick={() => void compartir(TEXTO_HERRAMIENTA, 'herramienta')}
          className="inline-flex items-center gap-2 text-xs text-foreground/60 hover:text-accent font-bold"
        >
          <Share2 size={13} className="text-accent" /> Pasásela a tu familia: las estafas les llegan sobre todo a los más grandes.
        </button>
      </div>

      {resultados.length > 0 && (
        <div className="space-y-4">
          {resultados.map((r, i) => (
            <Tarjeta key={`${resultados.length - i}-${r.titulo}`} r={r} />
          ))}
          <p className="flex items-start gap-2 text-xs text-foreground/55 leading-relaxed">
            <Info size={14} className="shrink-0 mt-0.5 text-accent" />
            Que no aparezcan alertas no significa que sea seguro: muchas estafas usan cuentas y sitios que parecen normales.
            Si algo de la lista de abajo te pasa, frená.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-3">
          <p className="text-[10px] font-black uppercase tracking-widest text-foreground/45">Señales de estafa</p>
          <ul className="space-y-2.5">
            {SENALES_DE_ESTAFA.map(([titulo, detalle]) => (
              <li key={titulo} className="flex gap-2 text-sm text-foreground/70 leading-relaxed">
                <AlertTriangle size={15} className="shrink-0 mt-0.5 text-amber-500" aria-hidden="true" />
                <span>
                  <b className="text-foreground">{titulo}.</b> {detalle}
                </span>
              </li>
            ))}
          </ul>
          <a
            href="https://www.bcra.gob.ar/como-prevenir-estafas-virtuales/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block text-xs text-accent font-bold underline"
          >
            Guía del BCRA para prevenir estafas virtuales
          </a>
        </div>

        <div className="p-5 md:p-6 rounded-[1.5rem] bg-[#0a1929] text-white space-y-4">
          <p className="font-black text-lg">¿Ya transferiste?</p>
          <ol className="space-y-3 text-sm text-white/75 leading-relaxed">
            <li>
              <b className="text-white">1. Llamá ya a tu banco o billetera</b>, al número oficial de la app o de la tarjeta, y
              pedí que frenen o reviertan la operación. Cuanto antes, mejor.
            </li>
            <li>
              <b className="text-white">2. Guardá todo:</b> comprobantes, chats, perfiles y links. Sellalo para que quede
              constancia de la hora.
              {onSellar && (
                <button
                  type="button"
                  onClick={onSellar}
                  className="mt-2 flex items-center gap-2 text-emerald-300 hover:text-emerald-200 font-black text-xs uppercase tracking-widest"
                >
                  <Stamp size={14} /> Sellá tu prueba
                </button>
              )}
            </li>
            <li>
              <b className="text-white">3. Hacé la denuncia penal</b> y el reclamo formal ante tu banco o billetera.
              {conReclamo && (
                <button
                  type="button"
                  onClick={abrirReclamo}
                  className="mt-2 flex items-center gap-2 text-emerald-300 hover:text-emerald-200 font-black text-xs uppercase tracking-widest"
                >
                  <FileText size={14} /> Armá la nota de reclamo
                </button>
              )}
            </li>
            <li>
              <b className="text-white">4. Consultanos:</b> te decimos qué conviene hacer con tu caso.
            </li>
          </ol>
          <div className="flex flex-wrap gap-3 pt-1">
            <BookingButton
              source="antes-de-transferir"
              label="Consulta gratis · 20 min"
              className="px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0a1929] font-black text-xs uppercase tracking-widest"
            />
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-white/20 hover:bg-white/10 font-black text-xs uppercase tracking-widest"
            >
              <MessageCircle size={14} /> WhatsApp
            </a>
          </div>
        </div>
      </div>

      {conReclamo && reclamoAbierto && (
        <div ref={reclamoRef} className="scroll-mt-6">
          <Suspense fallback={<Loader2 size={18} className="animate-spin text-accent" />}>
            <ReclamoBanco />
          </Suspense>
        </div>
      )}

      <p className="text-[11px] text-foreground/45 leading-relaxed">
        Fuentes: BCRA (formato del CBU y el CVU, y lista de entidades financieras de agosto de 2026), NIC Argentina e IANA
        (registro de dominios) y CNV (alertas al público inversor). Es una ayuda para detectar señales de estafa: no es
        concluyente ni constituye asesoramiento legal o financiero.
      </p>
    </div>
  );
}
