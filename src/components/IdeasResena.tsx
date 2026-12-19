import { useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { GOOGLE_OPINIONES } from '@/data/estudio';
import { trackEvento } from '@/lib/analytics';
import { contarUso } from '@/lib/uso';

// «¿No sabés qué escribir?» (19/12/2026, pedido de Marco): plegado debajo del botón de Google, para quien se queda en
// blanco frente al cuadro. Se eligen las cosas que valoró, se arma un texto en primera persona (neutro, sin «o/a»), se
// puede cambiar y se copia en el mismo toque que abre Google (después de esperar, el celular no deja copiar).
// Se invita a cambiarlo: Google pide que la reseña sea propia, el texto es una ayuda, no una reseña hecha.

export const VALORES = [
  { id: 'atencion', etiqueta: 'La atención', frase: 'Me atendieron con mucha amabilidad desde el primer contacto.' },
  { id: 'compromiso', etiqueta: 'El compromiso', frase: 'Se nota el compromiso con cada caso.' },
  { id: 'claridad', etiqueta: 'La claridad', frase: 'Me explicaron todo con claridad, sin vueltas y sin palabras difíciles.' },
  { id: 'rapidez', etiqueta: 'Que respondan rápido', frase: 'Respondieron rápido cada consulta.' },
  { id: 'seguimiento', etiqueta: 'El seguimiento', frase: 'Me mantuvieron al tanto de cada paso.' },
  { id: 'trato', etiqueta: 'El trato humano', frase: 'El trato fue cálido y humano.' },
  { id: 'confianza', etiqueta: 'La tranquilidad', frase: 'Me dieron confianza y tranquilidad en un momento difícil.' },
] as const;

const POR_DEFECTO = ['atencion', 'compromiso', 'claridad'];

export function armarTexto(elegidos: string[]): string {
  const frases = VALORES.filter((v) => elegidos.includes(v.id)).map((v) => v.frase);
  return ['Muy buena experiencia con el Estudio Jurídico Marco Rossi.', ...frases, 'Lo recomiendo.'].join(' ');
}

// Link directo (19/12/2026): marcorossi.com.ar/opinar?ideas (con ?desde=… si se quiere) abre la página con este bloque
// ya desplegado y a la vista, para mandarlo a quien quiere ayuda con el texto.
export default function IdeasResena({ origen, abierto = false }: { origen: string; abierto?: boolean }) {
  const [elegidos, setElegidos] = useState<string[]>(POR_DEFECTO);
  const [texto, setTexto] = useState(() => armarTexto(POR_DEFECTO));
  const [copiado, setCopiado] = useState(false);

  function alternar(id: string) {
    const nuevos = elegidos.includes(id) ? elegidos.filter((e) => e !== id) : [...elegidos, id];
    setElegidos(nuevos);
    setTexto(armarTexto(nuevos));
    setCopiado(false);
  }

  async function copiar(): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(texto.trim());
      setCopiado(true);
      return true;
    } catch {
      return false;
    }
  }

  return (
    <details
      id="ideas"
      open={abierto || undefined}
      ref={(el) => { if (el && abierto) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }}
      className="mt-8 scroll-mt-28 text-left rounded-[2rem] border-2 border-foreground/10 bg-card open:shadow-strong"
      onToggle={(e) => { if ((e.target as HTMLDetailsElement).open) contarUso('opinion', `ideas-${origen}`); }}
    >
      <summary className="cursor-pointer list-none px-6 py-5 font-black text-foreground flex items-center justify-between gap-3">
        <span>¿No sabés qué escribir? Te damos una mano</span>
        <span aria-hidden="true" className="text-foreground/40 text-xl leading-none">+</span>
      </summary>
      <div className="px-6 pb-6 flex flex-col gap-5">
        <p className="text-sm text-foreground/70 font-medium leading-relaxed">
          Gracias de verdad por tomarte este minuto. Tocá lo que más valoraste y te armamos un texto. Cambialo todo lo que
          quieras: dicho con tus palabras vale el doble.
        </p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Lo que más valoraste">
          {VALORES.map((v) => {
            const activo = elegidos.includes(v.id);
            return (
              <button
                key={v.id}
                type="button"
                aria-pressed={activo}
                onClick={() => alternar(v.id)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold border-2 transition-colors ${activo ? 'bg-foreground text-background border-foreground' : 'border-foreground/15 text-foreground/75 hover:border-accent'}`}
              >
                {activo && <Check size={14} aria-hidden="true" />} {v.etiqueta}
              </button>
            );
          })}
        </div>
        <div className="space-y-2">
          <label htmlFor="ideas-texto" className="text-[11px] font-black uppercase tracking-[0.2em] text-foreground/70">Tu texto</label>
          <textarea
            id="ideas-texto"
            rows={7}
            maxLength={2000}
            value={texto}
            onChange={(e) => { setTexto(e.target.value); setCopiado(false); }}
            className="w-full px-5 py-4 bg-foreground/5 border-2 border-foreground/10 rounded-2xl text-foreground focus:outline-none focus:border-accent/40 resize-none font-medium leading-relaxed"
          />
          <p className="text-xs text-foreground/50 font-medium">No hace falta contar nada de tu caso.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <a
            href={GOOGLE_OPINIONES.escribirUrl}
            onClick={async (e) => {
              e.preventDefault();
              trackEvento('opinion_google_ideas', origen);
              contarUso('opinion', `google-ideas-${origen}`);
              await copiar();
              window.location.href = GOOGLE_OPINIONES.escribirUrl;
            }}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-foreground text-background font-bold hover:bg-accent hover:text-white transition-colors"
          >
            Copiar y abrir Google <ExternalLink size={16} aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={() => { void copiar(); }}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border-2 border-foreground/15 font-bold text-foreground hover:border-accent transition-colors"
          >
            <Copy size={16} aria-hidden="true" /> {copiado ? 'Copiado' : 'Solo copiar'}
          </button>
        </div>
        <p className="text-sm text-foreground/60 font-medium leading-relaxed">
          En Google elegí las estrellas, mantené apretado el cuadro de texto y tocá «Pegar».
        </p>
      </div>
    </details>
  );
}
