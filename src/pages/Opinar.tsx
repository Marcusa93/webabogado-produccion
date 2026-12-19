import { useEffect, useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { CheckCircle2, Copy, ExternalLink, Loader2, Star } from 'lucide-react';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import { usePageMeta } from '@/hooks/usePageMeta';
import { pagesMeta } from '@/data/seo';
import { GOOGLE_OPINIONES } from '@/data/estudio';
import { trackEvento } from '@/lib/analytics';
import { contarUso } from '@/lib/uso';
import IdeasResena from '@/components/IdeasResena';

// /opinar?desde=presencial|herramienta|consulta|curso — para dejar una opinión sobre el estudio. Llega por el QR de
// la oficina, el link que se manda después de una consulta y el aviso de las herramientas gratis. La opinión va a
// MR System (api/opiniones.ts) y Marco decide si se publica en la web. Al terminar se ofrece, a todos por igual,
// publicarla también en Google (no se filtra por estrellas: las reglas de Google lo prohíben).
// Desde el 17/12/2026 (pedido de Marco: que opinen una sola vez) la página es Google primero: un botón grande que abre
// «Escribir una reseña» de la ficha. Google no deja publicar ni precargar reseñas desde otro sitio, ni mostrarse dentro de
// otra página (X-Frame-Options), así que se escribe directo ahí. Nuestro formulario queda para quien no quiere usar Google.
// Cada paso se cuenta sin cookies (contarUso → api/evento.ts → resumen semanal del vigía), porque Analytics solo anda
// si la persona acepta las cookies y desde el QR casi nadie las acepta.
// ?ideas (19/12/2026): abre «¿No sabés qué escribir?» desplegado (link directo para mandar).
// ?ir=google (19/12/2026): el link del WhatsApp de MR System pasa por acá para contarse y abre Google en el acto.

const ORIGENES = ['presencial', 'herramienta', 'consulta', 'curso'] as const;
const ETIQUETAS = ['', 'Mala', 'Regular', 'Buena', 'Muy buena', 'Excelente'];

type Estado = { tipo: 'form' } | { tipo: 'enviando' } | { tipo: 'listo'; texto: string } | { tipo: 'error'; mensaje: string };

export default function Opinar() {
  usePageMeta(pagesMeta.opinar);
  const { search } = useLocation();
  const [origen, setOrigen] = useState('web');
  const [yendo, setYendo] = useState(false);
  const [conIdeas, setConIdeas] = useState(false);
  useEffect(() => {
    const p = new URLSearchParams(search);
    const d = p.get('desde') ?? '';
    const o = (ORIGENES as readonly string[]).includes(d) ? d : 'web';
    setOrigen(o);
    setConIdeas(p.has('ideas') || window.location.hash === '#ideas');
    if (p.get('ir') === 'google') {
      setYendo(true);
      contarUso('opinion', `directo-${o}`);
      // Un instante para que salga el aviso del contador (sendBeacon) antes de dejar la página.
      const t = setTimeout(() => window.location.replace(GOOGLE_OPINIONES.escribirUrl), 150);
      return () => clearTimeout(t);
    }
    contarUso('opinion', `visita-${o}`);
  }, [search]);

  const [estrellas, setEstrellas] = useState(0);
  const [sobre, setSobre] = useState(0);
  const [nombre, setNombre] = useState('');
  const [texto, setTexto] = useState('');
  const [contacto, setContacto] = useState('');
  const [autoriza, setAutoriza] = useState(false);
  const [website, setWebsite] = useState('');
  const [estado, setEstado] = useState<Estado>({ tipo: 'form' });
  const [copiado, setCopiado] = useState(false);
  const [conFormulario, setConFormulario] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!estrellas) return setEstado({ tipo: 'error', mensaje: 'Elegí de 1 a 5 estrellas.' });
    if (nombre.trim().length < 2) return setEstado({ tipo: 'error', mensaje: 'Falta tu nombre.' });
    setEstado({ tipo: 'enviando' });
    // Se copia ya (en el toque del botón: después de esperar, el celular no deja) para pegarlo en Google.
    if (texto.trim()) navigator.clipboard?.writeText(texto.trim()).then(() => setCopiado(true)).catch(() => {});
    try {
      const r = await fetch('/api/opiniones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estrellas, nombre, texto, contacto, autoriza_publicar: autoriza, origen, website }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j?.ok) throw new Error(j?.error || 'No se pudo enviar. Probá de nuevo en un rato.');
      trackEvento('opinion_enviada', `${origen}-${estrellas}`);
      contarUso('opinion', `enviada-${origen}-${estrellas}`);
      setEstado({ tipo: 'listo', texto: texto.trim() });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setEstado({ tipo: 'error', mensaje: err instanceof Error ? err.message : 'No se pudo enviar.' });
    }
  }

  const mostrar = sobre || estrellas;

  return (
    <>
      <Navigation />
      <main className="pt-28 md:pt-36 pb-20 bg-background">
        <div className="section-container max-w-2xl">
          {yendo ? (
            <div className="text-center">
              <h1 className="text-[clamp(1.8rem,5vw,2.6rem)] font-black text-foreground leading-[1.1]">Abriendo Google…</h1>
              <p className="mt-4 text-foreground/70 font-medium">Si no se abre solo, tocá el botón.</p>
              <a href={GOOGLE_OPINIONES.escribirUrl} className="mt-6 inline-flex items-center gap-2 px-6 py-4 rounded-2xl bg-foreground text-background font-black uppercase tracking-[0.15em] text-sm">
                Dejar mi reseña en Google <ExternalLink size={16} aria-hidden="true" />
              </a>
            </div>
          ) : estado.tipo === 'listo' ? (
            <div className="p-8 md:p-10 rounded-[2rem] bg-card border-2 border-accent/30 shadow-strong flex flex-col gap-6">
              <div className="flex items-start gap-4">
                <CheckCircle2 className="text-accent shrink-0 mt-1" size={30} aria-hidden="true" />
                <div>
                  <h1 className="text-2xl md:text-3xl font-black text-foreground">Gracias por tomarte el tiempo.</h1>
                  <p className="mt-2 text-foreground/70 font-medium leading-relaxed">
                    La leemos con atención: nos sirve para mejorar.
                  </p>
                </div>
              </div>
              <div className="p-5 rounded-2xl bg-foreground/[0.04] border border-foreground/10">
                <p className="font-black text-foreground">
                  ¿La publicás también en Google?
                </p>
                <p className="mt-1 text-sm text-foreground/70 font-medium leading-relaxed">
                  Es lo primero que ve quien nos busca. Te lleva un minuto, con tu cuenta de Google.
                  {estado.texto ? (copiado
                    ? ' Ya copiamos lo que escribiste: en Google elegí las estrellas, mantené apretado el cuadro y tocá «Pegar».'
                    : ' Si querés, copiá lo que escribiste y pegalo ahí.') : ''}
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <a
                    href={GOOGLE_OPINIONES.escribirUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      trackEvento('opinion_google', origen);
                      contarUso('opinion', `google-despues-${origen}`);
                      // Se copia solo lo que escribió, para pegarlo en Google sin volver a escribir.
                      if (estado.texto) navigator.clipboard?.writeText(estado.texto).then(() => setCopiado(true)).catch(() => {});
                    }}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-foreground text-background font-bold hover:bg-accent hover:text-white transition-colors"
                  >
                    Opinar en Google <ExternalLink size={16} aria-hidden="true" />
                  </a>
                  {estado.texto && (
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(estado.texto).then(() => setCopiado(true)).catch(() => {})}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border-2 border-foreground/15 font-bold text-foreground hover:border-accent transition-colors"
                    >
                      <Copy size={16} aria-hidden="true" /> {copiado ? 'Copiado' : 'Copiar mi texto'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : !conFormulario ? (
            <div className="text-center">
              <h1 className="text-[clamp(2rem,5vw,3rem)] font-black text-foreground leading-[1.1]">¿Cómo te fue con nosotros?</h1>
              <p className="mt-4 text-lg text-foreground/75 font-medium leading-relaxed">
                Contalo en Google: es lo primero que ve quien nos busca y te lleva un minuto.
              </p>
              <a
                href={GOOGLE_OPINIONES.escribirUrl}
                onClick={() => { trackEvento('opinion_google_directo', origen); contarUso('opinion', `google-${origen}`); }}
                className="mt-8 w-full inline-flex flex-col items-center justify-center gap-2 py-6 px-6 rounded-[2rem] bg-foreground text-background hover:bg-accent hover:text-white transition-colors shadow-strong"
              >
                <span className="flex gap-1" aria-hidden="true">
                  {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={26} className="fill-current" />)}
                </span>
                <span className="font-black uppercase tracking-[0.15em] text-sm">Dejar mi reseña en Google</span>
              </a>
              <p className="mt-3 text-sm text-foreground/60 font-medium">Se abre la ficha del estudio con las estrellas listas para elegir.</p>
              <IdeasResena origen={origen} abierto={conIdeas} />
              <button
                type="button"
                onClick={() => { setConFormulario(true); trackEvento('opinion_sin_google', origen); contarUso('opinion', `sin-google-${origen}`); }}
                className="mt-10 text-sm font-bold text-foreground/70 underline underline-offset-4 decoration-foreground/30 hover:decoration-accent"
              >
                Prefiero no usar Google: dejar mi opinión acá
              </button>
            </div>
          ) : (
            <>
              <h1 className="text-[clamp(2rem,5vw,3rem)] font-black text-foreground leading-[1.1]">Tu opinión</h1>
              <p className="mt-4 text-lg text-foreground/75 font-medium leading-relaxed">
                Una consulta, una herramienta de la web o un caso: nos ayuda a mejorar.
              </p>

              <form onSubmit={enviar} noValidate className="mt-8 p-6 sm:p-10 bg-card rounded-[2rem] border border-foreground/10 shadow-strong flex flex-col gap-7">
                <fieldset>
                  <legend className="text-[11px] font-black uppercase tracking-[0.2em] text-foreground/70 mb-3">Tu calificación</legend>
                  <div className="flex items-center gap-1" onMouseLeave={() => setSobre(0)}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <label key={n} className="cursor-pointer p-1" onMouseEnter={() => setSobre(n)}>
                        <input
                          type="radio"
                          name="estrellas"
                          value={n}
                          checked={estrellas === n}
                          onChange={() => setEstrellas(n)}
                          className="sr-only peer"
                        />
                        <span className="sr-only">{n} {n === 1 ? 'estrella' : 'estrellas'}: {ETIQUETAS[n]}</span>
                        <Star
                          aria-hidden="true"
                          className={`w-10 h-10 transition-transform peer-focus-visible:scale-110 ${n <= mostrar ? 'fill-amber-400 text-amber-400' : 'text-foreground/20'}`}
                        />
                      </label>
                    ))}
                    <span className="ml-3 text-sm font-bold text-foreground/70 min-w-[6rem]">{ETIQUETAS[mostrar]}</span>
                  </div>
                </fieldset>

                <div aria-hidden="true" className="absolute left-[-9999px] w-px h-px overflow-hidden">
                  <label htmlFor="op-web">No completes este campo</label>
                  <input id="op-web" type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
                </div>

                <div className="space-y-2">
                  <label htmlFor="op-texto" className="text-[11px] font-black uppercase tracking-[0.2em] text-foreground/70">
                    Tu opinión <span className="text-foreground/40">(opcional)</span>
                  </label>
                  <textarea
                    id="op-texto"
                    rows={5}
                    maxLength={2000}
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                    placeholder="Qué te sirvió, cómo te atendimos, qué podríamos hacer mejor…"
                    className="w-full px-5 py-4 bg-foreground/5 border-2 border-foreground/10 rounded-2xl text-foreground placeholder:text-foreground/30 focus:outline-none focus:border-accent/40 resize-none font-medium"
                  />
                  <p className="text-xs text-foreground/50 font-medium">No hace falta contar detalles de tu caso.</p>
                </div>

                <div className="grid sm:grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <label htmlFor="op-nombre" className="text-[11px] font-black uppercase tracking-[0.2em] text-foreground/70">Tu nombre</label>
                    <input
                      id="op-nombre"
                      type="text"
                      autoComplete="name"
                      maxLength={120}
                      value={nombre}
                      onChange={(e) => setNombre(e.target.value)}
                      placeholder="Nombre y apellido"
                      className="w-full px-5 py-4 bg-foreground/5 border-2 border-foreground/10 rounded-2xl text-foreground placeholder:text-foreground/30 focus:outline-none focus:border-accent/40 font-medium"
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="op-contacto" className="text-[11px] font-black uppercase tracking-[0.2em] text-foreground/70">
                      Mail o teléfono <span className="text-foreground/40">(opcional)</span>
                    </label>
                    <input
                      id="op-contacto"
                      type="text"
                      autoComplete="email"
                      maxLength={200}
                      value={contacto}
                      onChange={(e) => setContacto(e.target.value)}
                      placeholder="Por si queremos responderte"
                      className="w-full px-5 py-4 bg-foreground/5 border-2 border-foreground/10 rounded-2xl text-foreground placeholder:text-foreground/30 focus:outline-none focus:border-accent/40 font-medium"
                    />
                  </div>
                </div>

                <label className="flex items-start gap-3 cursor-pointer">
                  <input type="checkbox" checked={autoriza} onChange={(e) => setAutoriza(e.target.checked)} className="mt-1 w-5 h-5 accent-[#0a1929]" />
                  <span className="text-sm text-foreground/80 font-medium leading-relaxed">
                    Pueden publicar mi opinión en la web del estudio, con mi nombre de pila y la inicial del apellido.
                    <span className="block text-foreground/50">Nunca se publica tu apellido completo ni tu contacto.</span>
                  </span>
                </label>

                {estado.tipo === 'error' && (
                  <p role="alert" className="text-sm font-bold text-red-600">{estado.mensaje}</p>
                )}

                <button
                  type="submit"
                  disabled={estado.tipo === 'enviando'}
                  className="w-full flex items-center justify-center gap-3 py-5 rounded-2xl bg-foreground text-background font-black uppercase tracking-[0.2em] text-sm hover:bg-accent hover:text-white transition-colors disabled:opacity-60"
                >
                  {estado.tipo === 'enviando' ? <><Loader2 className="animate-spin" size={18} /> Enviando…</> : 'Enviar mi opinión'}
                </button>
              </form>

            </>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
