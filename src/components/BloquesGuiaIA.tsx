import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Clock, Copy, ExternalLink, ListChecks, ShieldAlert, Target } from 'lucide-react';
import { guiaPath, type Guia, type IA, type PasoIA, type SeccionGuia } from '@/data/guias';
import { contarUso } from '@/lib/uso';

// Bloques de las guías para colegas (src/data/guiasIA.ts): tabla, el mismo paso en
// Claude, ChatGPT y Gemini, pedido para copiar y recuadro de cuidado.
// Todo queda en el HTML pre-renderizado (las pestañas ocultan, no quitan), para buscadores y asistentes.

const NOMBRE: Record<IA, string> = { claude: 'Claude', chatgpt: 'ChatGPT', gemini: 'Gemini' };

export function TablaGuia({ tabla }: { tabla: NonNullable<SeccionGuia['tabla']> }) {
  const [, ...columnas] = tabla.columnas;
  return (
    <div className="mt-2 flex flex-col gap-2">
      {/* En el celular, una tarjeta por fila: la tabla no entra a lo ancho. */}
      <ul className="md:hidden flex flex-col gap-3">
        {tabla.filas.map(([titulo, ...celdas]) => (
          <li key={titulo} className="rounded-2xl border border-foreground/10 bg-card p-4">
            <p className="font-black text-foreground">{titulo}</p>
            <dl className="mt-2 flex flex-col gap-2 text-sm leading-relaxed">
              {celdas.map((celda, i) => (
                <div key={i}>
                  <dt className="text-xs font-bold uppercase tracking-widest text-accent">{columnas[i]}</dt>
                  <dd className="text-foreground/80">{celda}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
      <div className="hidden md:block overflow-x-auto rounded-2xl border border-foreground/10">
        <table className="w-full min-w-[520px] text-sm md:text-base text-left">
          <thead className="bg-[#0a1929] text-white">
            <tr>
              {tabla.columnas.map((c) => (
                <th key={c} scope="col" className="px-4 py-3 font-black text-xs uppercase tracking-widest">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tabla.filas.map((fila) => (
              <tr key={fila.join('|')} className="border-t border-foreground/10 even:bg-foreground/[0.03]">
                {fila.map((celda, i) =>
                  i === 0 ? (
                    <th key={i} scope="row" className="px-4 py-3 font-bold text-foreground align-top">
                      {celda}
                    </th>
                  ) : (
                    <td key={i} className="px-4 py-3 text-foreground/80 align-top leading-relaxed">
                      {celda}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {tabla.nota && <p className="text-xs text-foreground/60 leading-relaxed">{tabla.nota}</p>}
    </div>
  );
}

// La IA que eligió el lector queda recordada para todas las guías de la serie.
const CLAVE_IA = 'mr-guia-ia';

export function PasosPorIA({ ias, guia, seccion }: { ias: PasoIA[]; guia: string; seccion: number }) {
  // Arranca con la primera (igual que el HTML pre-renderizado) y después toma la elegida antes.
  const [activa, setActivaEstado] = useState<IA>(ias[0].ia);
  useEffect(() => {
    try {
      const guardada = localStorage.getItem(CLAVE_IA) as IA | null;
      if (guardada && ias.some((p) => p.ia === guardada)) setActivaEstado(guardada);
    } catch {
      /* sin almacenamiento */
    }
  }, [ias]);
  const setActiva = (ia: IA) => {
    setActivaEstado(ia);
    try {
      localStorage.setItem(CLAVE_IA, ia);
    } catch {
      /* sin almacenamiento */
    }
  };
  const base = `${guia}-s${seccion}`;
  return (
    <div className="mt-2 rounded-[1.5rem] border border-foreground/10 bg-card overflow-hidden">
      <div role="tablist" aria-label="Elegí tu IA" className="flex border-b border-foreground/10">
        {ias.map((p) => (
          <button
            key={p.ia}
            type="button"
            role="tab"
            id={`${base}-tab-${p.ia}`}
            aria-selected={activa === p.ia}
            aria-controls={`${base}-panel-${p.ia}`}
            onClick={() => setActiva(p.ia)}
            className={`flex-1 px-3 py-3.5 text-sm md:text-base font-black transition-colors ${
              activa === p.ia ? 'bg-[#0a1929] text-white' : 'text-foreground/70 hover:bg-foreground/5'
            }`}
          >
            {NOMBRE[p.ia]}
          </button>
        ))}
      </div>
      {ias.map((p) => (
        <div
          key={p.ia}
          role="tabpanel"
          id={`${base}-panel-${p.ia}`}
          aria-labelledby={`${base}-tab-${p.ia}`}
          hidden={activa !== p.ia}
          className="p-5 md:p-6 flex flex-col gap-4"
        >
          <p className="rounded-xl bg-accent/10 px-4 py-3 text-sm text-foreground/80 leading-relaxed">
            <span className="font-black text-foreground">Plan en {NOMBRE[p.ia]}.</span> {p.plan}
          </p>
          <ol className="list-decimal pl-6 space-y-2 text-foreground/80 leading-relaxed text-base">
            {p.pasos.map((paso) => (
              <li key={paso}>{paso}</li>
            ))}
          </ol>
          {p.abrir && (
            <a
              href={p.abrir.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => contarUso('guia_ia_abrir', `${guia}-${p.ia}`)}
              className="self-start inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#0a1929] hover:bg-[#13304d] text-white font-black text-xs uppercase tracking-widest transition-colors"
            >
              {p.abrir.texto} <ExternalLink size={14} aria-hidden="true" />
            </a>
          )}
        </div>
      ))}
    </div>
  );
}

export function PedidoParaCopiar({ pedido, guia }: { pedido: NonNullable<SeccionGuia['pedido']>; guia: string }) {
  const [copiado, setCopiado] = useState(false);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(pedido.texto);
      setCopiado(true);
      contarUso('guia_ia_copiar', guia);
      window.setTimeout(() => setCopiado(false), 2500);
    } catch {
      /* sin permiso de portapapeles: el texto queda a la vista para copiarlo a mano */
    }
  };
  return (
    <figure className="mt-2 rounded-[1.5rem] bg-[#0a1929] text-white p-5 md:p-6 flex flex-col gap-3">
      <figcaption className="flex items-center justify-between gap-3">
        <span className="text-xs font-black uppercase tracking-widest text-white/70">{pedido.titulo}</span>
        <button
          type="button"
          onClick={copiar}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold transition-colors"
        >
          {copiado ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
          {copiado ? 'Copiado' : 'Copiar'}
        </button>
      </figcaption>
      <p className="whitespace-pre-line text-sm md:text-base leading-relaxed text-white/90">{pedido.texto}</p>
    </figure>
  );
}

export function RecuadroCuidado({ texto }: { texto: string }) {
  return (
    <aside className="mt-2 p-5 rounded-[1.5rem] border-2 border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 flex items-start gap-3">
      <ShieldAlert size={22} className="shrink-0 text-amber-700 dark:text-amber-300 mt-0.5" aria-hidden="true" />
      <p className="text-sm md:text-base text-foreground/85 leading-relaxed">{texto}</p>
    </aside>
  );
}

/** Antes de empezar: qué se logra, qué hace falta y cuánto lleva; y el índice de la guía. */
export function Preparacion({ guia }: { guia: Guia }) {
  const p = guia.preparacion;
  if (!p) return null;
  return (
    <div className="max-w-3xl mb-10 md:mb-14 rounded-[1.5rem] border border-foreground/10 bg-card p-5 md:p-7 flex flex-col gap-5">
      <div className="grid gap-5 md:grid-cols-[1fr_1fr_auto]">
        <div>
          <p className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-accent">
            <Target size={14} aria-hidden="true" /> Vas a lograr
          </p>
          <p className="mt-2 text-foreground/80 leading-relaxed">{p.logras}</p>
        </div>
        <div>
          <p className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-accent">
            <ListChecks size={14} aria-hidden="true" /> Necesitás
          </p>
          <ul className="mt-2 space-y-1 text-foreground/80 leading-relaxed">
            {p.necesitas.map((n) => (
              <li key={n} className="flex gap-2">
                <Check size={16} className="mt-1 shrink-0 text-accent" aria-hidden="true" />
                <span>{n}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-accent">
            <Clock size={14} aria-hidden="true" /> Tiempo
          </p>
          <p className="mt-2 text-foreground/80 font-bold whitespace-nowrap">{p.minutos} minutos</p>
        </div>
      </div>
      <nav aria-label="Contenido de la guía" className="border-t border-foreground/10 pt-4">
        <p className="text-xs font-black uppercase tracking-widest text-foreground/50">En esta guía</p>
        <ol className="mt-2 md:columns-2 gap-x-8 text-sm">
          {guia.secciones.map((s, i) => (
            <li key={s.titulo} className="break-inside-avoid py-0.5">
              <a href={`#seccion-${i + 1}`} className="text-foreground/70 hover:text-accent transition-colors">
                <span className="tabular-nums font-bold text-accent mr-1.5">{i + 1}.</span>
                {s.titulo}
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </div>
  );
}

/** Anterior y siguiente dentro de la serie de guías para colegas. */
export function NavegacionSerie({ serie, actual }: { serie: Guia[]; actual: number }) {
  const anterior = serie[actual - 1];
  const siguiente = serie[actual + 1];
  if (!anterior && !siguiente) return null;
  const sinPrefijo = (t: string) => {
    const x = t.replace(/^IA para abogados:\s*/i, '');
    return x.charAt(0).toUpperCase() + x.slice(1);
  };
  return (
    <nav aria-label="Otras guías de la serie" className="grid gap-3 md:grid-cols-2">
      {anterior ? (
        <Link to={guiaPath(anterior.slug)} className="group p-5 rounded-2xl border border-foreground/10 bg-card hover:border-accent/40 transition-colors">
          <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-foreground/50">
            <ArrowLeft size={14} aria-hidden="true" /> Guía {actual}
          </span>
          <span className="mt-1 block font-bold text-foreground group-hover:text-accent transition-colors">{sinPrefijo(anterior.titulo)}</span>
        </Link>
      ) : (
        <span className="hidden md:block" />
      )}
      {siguiente && (
        <Link to={guiaPath(siguiente.slug)} className="group p-5 rounded-2xl border-2 border-accent/30 bg-card hover:border-accent transition-colors md:text-right">
          <span className="flex items-center gap-1.5 md:justify-end text-xs font-bold uppercase tracking-widest text-accent">
            Siguiente: guía {actual + 2} <ArrowRight size={14} aria-hidden="true" />
          </span>
          <span className="mt-1 block font-bold text-foreground group-hover:text-accent transition-colors">{sinPrefijo(siguiente.titulo)}</span>
        </Link>
      )}
    </nav>
  );
}
