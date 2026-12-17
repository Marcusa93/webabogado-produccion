import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Star } from 'lucide-react';
import { GOOGLE_OPINIONES } from '@/data/estudio';
import { trackEvento } from '@/lib/analytics';

// Opiniones sobre el estudio en la portada. Salen de /api/opiniones: solo las que Marco publicó en MR System y la
// persona autorizó, con nombre de pila e inicial. Sin opiniones publicadas queda la invitación a opinar.
// Se cargan en el navegador (no en el pre-render): así una opinión nueva aparece sin publicar la web.

interface Opinion { nombre: string; estrellas: number; texto: string | null; fecha: string; origen: string }
interface Datos { total: number; promedio: number | null; opiniones: Opinion[] }

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const mesAnio = (f: string) => `${MESES[Number(f.slice(5, 7)) - 1] ?? ''} de ${f.slice(0, 4)}`;

function Estrellas({ n, className = 'w-4 h-4' }: { n: number; className?: string }) {
  return (
    <span className="inline-flex gap-0.5" role="img" aria-label={`${n} de 5 estrellas`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} aria-hidden="true" className={`${className} ${i <= Math.round(n) ? 'fill-amber-400 text-amber-400' : 'text-foreground/20'}`} />
      ))}
    </span>
  );
}

export default function Opiniones() {
  const [datos, setDatos] = useState<Datos | null>(null);
  useEffect(() => {
    fetch('/api/opiniones')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j?.ok && setDatos({ total: j.total ?? 0, promedio: j.promedio ?? null, opiniones: j.opiniones ?? [] }))
      .catch(() => {});
  }, []);

  const conTexto = (datos?.opiniones ?? []).filter((o) => o.texto).slice(0, 6);
  const hay = !!datos && datos.total > 0;

  return (
    <section id="opiniones" className="relative py-14 md:py-24 bg-background">
      <div className="section-container">
        <div className="flex flex-wrap items-end justify-between gap-6 mb-8 md:mb-12">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/5 border border-accent/10 mb-5">
              <span className="text-[10px] font-bold tracking-[0.2em] text-accent uppercase">Opiniones</span>
            </div>
            <h2 className="text-[clamp(1.8rem,4vw,3rem)] font-black text-foreground leading-[1.1]">
              {hay ? 'Lo que dicen quienes nos consultaron.' : '¿Ya nos consultaste?'}
            </h2>
            {hay && datos.promedio != null && (
              <p className="mt-3 flex items-center gap-3 text-foreground/70 font-medium">
                <Estrellas n={datos.promedio} className="w-5 h-5" />
                <span><b className="text-foreground">{datos.promedio.toFixed(1).replace('.', ',')}</b> de 5 · {datos.total} {datos.total === 1 ? 'opinión' : 'opiniones'}</span>
              </p>
            )}
            {!hay && (
              <p className="mt-3 max-w-xl text-foreground/70 font-medium leading-relaxed">
                Contanos cómo te fue: tu opinión nos ayuda a mejorar y a que otros nos conozcan.
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/opinar"
              onClick={() => trackEvento('opinion_abrir', 'portada')}
              className="inline-flex items-center px-5 py-3 rounded-xl bg-foreground text-background font-bold hover:bg-accent hover:text-white transition-colors"
            >
              Dejá tu opinión
            </Link>
            <a
              href={GOOGLE_OPINIONES.verUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border-2 border-foreground/15 font-bold text-foreground hover:border-accent transition-colors"
            >
              Ver en Google <ExternalLink size={15} aria-hidden="true" />
            </a>
          </div>
        </div>

        {conTexto.length > 0 && (
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {conTexto.map((o, i) => (
              <li key={`${o.fecha}-${i}`} className="p-6 rounded-2xl bg-card border border-foreground/10 flex flex-col gap-3">
                <Estrellas n={o.estrellas} />
                <blockquote className="text-foreground/85 font-medium leading-relaxed">«{o.texto}»</blockquote>
                <p className="mt-auto text-sm text-foreground/55 font-semibold">{o.nombre} · {mesAnio(o.fecha)}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

/** Aviso corto para el final de las herramientas gratis: lleva a /opinar?desde=herramienta. */
export function PedirOpinion({ desde, origen = 'herramienta', titulo = '¿Te sirvió?', texto = 'Es gratis y lo seguimos mejorando. Contanos qué te pareció.' }: {
  desde: string; origen?: 'herramienta' | 'web' | 'consulta' | 'curso'; titulo?: string; texto?: string;
}) {
  return (
    <aside className="section-container my-10 md:my-14">
      <div className="max-w-3xl mx-auto p-6 md:p-8 rounded-[2rem] border-2 border-foreground/10 bg-card flex flex-col sm:flex-row sm:items-center gap-5 justify-between">
        <div>
          <p className="font-black text-foreground text-lg">{titulo}</p>
          <p className="text-foreground/70 font-medium leading-relaxed">{texto}</p>
        </div>
        <Link
          to={`/opinar?desde=${origen}`}
          onClick={() => trackEvento('opinion_abrir', desde)}
          className="shrink-0 inline-flex items-center justify-center px-5 py-3 rounded-xl bg-foreground text-background font-bold hover:bg-accent hover:text-white transition-colors"
        >
          Dejar mi opinión
        </Link>
      </div>
    </aside>
  );
}
