import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ExternalLink, Gavel, KeyRound, LifeBuoy, Lock, Megaphone, Share2, Stamp } from 'lucide-react';
import { trackEvent } from '@/lib/analytics';
import { compartir } from '@/lib/compartir';
import {
  AHORA_MISMO,
  DENUNCIA,
  ENLACE_PARA_COMPARTIR,
  PLATAFORMAS,
  PRUEBA,
  avisoParaContactos,
  type PlataformaId,
} from '@/data/cuentasHackeadas';
import ConsultaPrueba from './ConsultaPrueba';

// «Me hackearon la cuenta» (/herramientas#me-hackearon): la persona elige la
// cuenta y ve qué hacer ya, cómo recuperarla con los links oficiales, cómo
// asegurarla, qué prueba guardar y cuándo denunciar. Los textos y links están en
// src/data/cuentasHackeadas.ts. No pide ni guarda ningún dato.

const ROTULO = 'text-[10px] font-black uppercase tracking-widest text-foreground/50';

function Bloque({
  numero,
  icono: Icono,
  titulo,
  children,
}: {
  numero: number;
  icono: typeof Lock;
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex gap-4">
      <div className="flex flex-col items-center">
        <span className="w-9 h-9 rounded-full bg-accent/15 text-accent flex items-center justify-center shrink-0">
          <Icono size={17} aria-hidden="true" />
        </span>
        <span className="flex-1 w-px bg-foreground/10 mt-2" />
      </div>
      <div className="flex-1 pb-8 space-y-3 min-w-0">
        <p className={ROTULO}>Paso {numero}</p>
        <h4 className="font-black text-lg text-foreground leading-tight -mt-2">{titulo}</h4>
        {children}
      </div>
    </section>
  );
}

const Lista = ({ items }: { items: string[] }) => (
  <ul className="space-y-2">
    {items.map((t) => (
      <li key={t} className="flex gap-2.5 text-sm text-foreground/75 leading-relaxed">
        <span className="mt-2 w-1.5 h-1.5 rounded-full bg-accent shrink-0" aria-hidden="true" />
        <span>{t}</span>
      </li>
    ))}
  </ul>
);

export default function CuentaHackeada({ onSellar }: { onSellar?: () => void }) {
  const [id, setId] = useState<PlataformaId | null>(null);
  const [puedoEntrar, setPuedoEntrar] = useState<boolean | null>(null);
  const pasos = useRef<HTMLDivElement>(null);
  const p = PLATAFORMAS.find((x) => x.id === id);

  useEffect(() => {
    if (p) pasos.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [p]);

  const elegir = (nueva: PlataformaId) => {
    setId(nueva);
    setPuedoEntrar(null);
    trackEvent('cuenta_hackeada', { plataforma: nueva });
  };

  let n = 0;
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <p className={ROTULO}>¿Qué cuenta te sacaron?</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5" role="radiogroup" aria-label="Qué cuenta te sacaron">
          {PLATAFORMAS.map((x) => (
            <button
              key={x.id}
              type="button"
              role="radio"
              aria-checked={id === x.id}
              onClick={() => elegir(x.id)}
              className={`px-3.5 py-3 rounded-xl border-2 text-sm font-black text-left transition-colors ${
                id === x.id ? 'border-accent bg-accent/10 text-foreground' : 'border-foreground/10 text-foreground/75 hover:border-foreground/25'
              }`}
            >
              {x.nombre}
            </button>
          ))}
        </div>
        {!p && (
          <p className="text-xs text-foreground/55 leading-relaxed">
            Elegí la cuenta y te mostramos qué hacer ya, cómo recuperarla con los links oficiales y cómo guardar la prueba.
            No pedimos ni guardamos ningún dato.
          </p>
        )}
      </div>

      {p && (
        <div ref={pasos} className="space-y-6 scroll-mt-6 animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="space-y-2.5">
            <p className={ROTULO}>¿Todavía podés entrar a la cuenta?</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(
                [
                  [true, 'Sí, pero hay algo raro'],
                  [false, 'No, me cambiaron la clave o el número'],
                ] as const
              ).map(([v, etiqueta]) => (
                <button
                  key={etiqueta}
                  type="button"
                  onClick={() => setPuedoEntrar(v)}
                  aria-pressed={puedoEntrar === v}
                  className={`p-3 rounded-xl border text-sm text-left ${
                    puedoEntrar === v ? 'border-accent bg-accent/5 text-foreground font-bold' : 'border-foreground/10 text-foreground/70'
                  }`}
                >
                  {etiqueta}
                </button>
              ))}
            </div>
          </div>

          <div>
            <Bloque numero={++n} icono={AlertTriangle} titulo="Ahora mismo">
              <Lista items={[...AHORA_MISMO, ...(p.ahora ?? [])]} />
              <div className="p-4 rounded-2xl bg-foreground/[0.04] border border-foreground/10 space-y-3">
                <p className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Megaphone size={15} className="text-accent" aria-hidden="true" /> Aviso para tus contactos
                </p>
                <p className="text-sm text-foreground/70 leading-relaxed italic">«{avisoParaContactos(p)}»</p>
                <button
                  type="button"
                  onClick={() => void compartir(avisoParaContactos(p), 'cuenta-hackeada', 'aviso-contactos')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent text-white font-black text-[11px] uppercase tracking-widest"
                >
                  <Share2 size={14} /> Mandar el aviso
                </button>
                <p className="text-[11px] text-foreground/50 leading-relaxed">
                  Mandalo desde otra cuenta o el teléfono de alguien de confianza, y publicalo en tus otras redes.
                </p>
              </div>
            </Bloque>

            {puedoEntrar !== true && (
              <Bloque numero={++n} icono={LifeBuoy} titulo={`Recuperá tu cuenta de ${p.nombre}`}>
                <Lista items={p.recuperar} />
                <div className="flex flex-wrap gap-2">
                  {p.enlaces.map((e) => (
                    <a
                      key={e.url}
                      href={e.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackEvent('cuenta_hackeada_enlace', { plataforma: p.id, enlace: e.etiqueta })}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-accent/40 text-accent font-black text-[11px] uppercase tracking-widest hover:bg-accent/10"
                    >
                      {e.etiqueta} <ExternalLink size={12} />
                    </a>
                  ))}
                </div>
                <p className="text-[11px] text-foreground/50 leading-relaxed">
                  Son las páginas oficiales de {p.nombre}. Nadie de soporte te va a pedir la clave ni un código por mensaje:
                  si alguien «de soporte» te escribe para ayudarte, es otra estafa.
                </p>
              </Bloque>
            )}

            <Bloque numero={++n} icono={KeyRound} titulo={puedoEntrar === true ? 'Echá a quien entró y asegurala' : 'Cuando la recuperes, asegurala'}>
              <Lista items={p.asegurar} />
            </Bloque>

            <Bloque numero={++n} icono={Stamp} titulo="Guardá la prueba antes de borrar nada">
              <Lista items={PRUEBA} />
              {onSellar && (
                <button
                  type="button"
                  onClick={onSellar}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[11px] uppercase tracking-widest"
                >
                  <Stamp size={14} /> Sellá tu prueba
                </button>
              )}
            </Bloque>

            <Bloque numero={++n} icono={Gavel} titulo="Si te sacaron plata, te extorsionan o se hacen pasar por vos: denunciá">
              <Lista items={DENUNCIA.texto} />
              <div className="flex flex-wrap gap-2">
                {DENUNCIA.enlaces.map((e) => (
                  <a
                    key={e.url}
                    href={e.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-foreground/20 text-foreground/80 font-black text-[11px] uppercase tracking-widest hover:bg-foreground/5"
                  >
                    {e.etiqueta} <ExternalLink size={12} />
                  </a>
                ))}
              </div>
            </Bloque>
          </div>

          <ConsultaPrueba
            origen="cuenta-hackeada"
            titulo="¿Te sacaron plata o te están extorsionando?"
            texto="Te ayudamos con la denuncia, el reclamo al banco o la billetera y la prueba para que la causa avance. La primera consulta es gratis."
            mensaje={`Hola, me hackearon la cuenta de ${p.nombre} y quiero consultar.`}
          />

          <button
            type="button"
            onClick={() =>
              void compartir(
                `Si te hackean una cuenta (WhatsApp, Instagram, Mercado Pago…), acá está qué hacer paso a paso, con los links oficiales: ${ENLACE_PARA_COMPARTIR}`,
                'cuenta-hackeada',
                'herramienta',
              )
            }
            className="inline-flex items-center gap-2 text-accent font-black text-xs uppercase tracking-widest"
          >
            <Share2 size={14} /> Pasale esta guía a alguien
          </button>
        </div>
      )}
    </div>
  );
}
