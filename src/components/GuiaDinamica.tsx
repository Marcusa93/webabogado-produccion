import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Check, CheckCircle2, ChevronLeft, ChevronRight, Clock, Copy, FileDown, MessageCircle, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import BookingButton from '@/components/BookingButton';
import { areas, areaPath } from '@/data/areas';
import { guiaPath } from '@/data/guias';
import { fechaLarga, useDatosIniciales, type GuiaCompleta, type PaginaGuia } from '@/lib/datosIniciales';
import { useWhatsappHref } from '@/lib/whatsapp';
import { trackResourceDownload, trackWhatsAppClick } from '@/lib/analytics';
import { trackClarityEvent, trackClarityTag } from '@/lib/clarity';
import { usePageMeta } from '@/hooks/usePageMeta';
import NotFound from '@/pages/NotFound';

type Estado = { tipo: 'cargando' } | { tipo: 'lista'; guia: GuiaCompleta } | { tipo: 'no-existe' };

/**
 * /guias/:slug de una guía para descargar armada en MR System y aprobada por Marco.
 * No sale del build: la arma el servidor al vuelo (server/guias.ts) y llega con sus
 * datos en la página. Si se entra navegando dentro del sitio, la pide a /api/guias.
 * Las guías escritas a mano (src/data/guias.ts) no pasan por acá: ver GuiaPage.
 */
export default function GuiaDinamica({ slug }: { slug: string }) {
  const iniciales = useDatosIniciales();
  const inicial = iniciales.guia?.slug === slug ? iniciales.guia : undefined;
  const [estado, setEstado] = useState<Estado>(inicial ? { tipo: 'lista', guia: inicial } : { tipo: 'cargando' });

  useEffect(() => {
    if (inicial) return;
    let vigente = true;
    setEstado({ tipo: 'cargando' });
    fetch(`/api/guias?slug=${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => vigente && setEstado(d?.guia ? { tipo: 'lista', guia: d.guia } : { tipo: 'no-existe' }))
      .catch(() => vigente && setEstado({ tipo: 'no-existe' }));
    return () => {
      vigente = false;
    };
  }, [slug, inicial]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  const guia = estado.tipo === 'lista' ? estado.guia : undefined;
  usePageMeta(
    guia
      ? {
          title: guia.meta_title || `${guia.titulo} | Estudio Marco Rossi`,
          description: guia.meta_description || guia.bajada || guia.titulo,
          path: guiaPath(guia.slug),
        }
      : null,
  );

  const whatsappHref = useWhatsappHref(guia ? `Hola, leí la guía «${guia.titulo}» y quiero consultar mi caso.` : undefined);

  if (estado.tipo === 'no-existe') return <NotFound />;

  const area = guia?.area ? areas.find((a) => a.slug === guia.area) : undefined;

  const alDescargar = () => {
    if (!guia) return;
    trackResourceDownload(`guia-${guia.slug}`);
    trackClarityEvent('descarga_guia');
    trackClarityTag('guia_descargada', guia.slug);
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navigation />

      <main className="flex-1 pt-28 md:pt-36 pb-16">
        <article className="section-container">
          <nav aria-label="Ruta de navegación" className="text-xs font-bold text-foreground/60 mb-6">
            <Link to="/" className="hover:text-accent transition-colors">
              Inicio
            </Link>
            <span className="mx-2">/</span>
            <Link to="/guias" className="hover:text-accent transition-colors">
              Guías
            </Link>
            {guia && (
              <>
                <span className="mx-2">/</span>
                <span className="text-foreground/80">{guia.titulo}</span>
              </>
            )}
          </nav>

          {!guia ? (
            <div className="max-w-3xl flex flex-col gap-4" aria-busy="true">
              <div className="h-10 w-3/4 rounded-xl bg-foreground/10 animate-pulse" />
              <div className="h-5 w-full rounded bg-foreground/10 animate-pulse" />
              <div className="h-5 w-5/6 rounded bg-foreground/10 animate-pulse" />
            </div>
          ) : (
            <>
              <header className="max-w-5xl grid gap-8 md:grid-cols-[16rem_minmax(0,1fr)] lg:grid-cols-[20rem_minmax(0,1fr)] md:items-center mb-12 md:mb-16">
                {guia.portada_url && (
                  <img
                    src={guia.portada_url}
                    alt={`Portada de la guía «${guia.titulo}»`}
                    width={1080}
                    height={1350}
                    decoding="async"
                    className="w-52 md:w-full h-auto aspect-[4/5] object-cover rounded-2xl shadow-xl border border-foreground/10 mx-auto md:mx-0"
                  />
                )}
                <div className="flex flex-col gap-4">
                  <p className="text-xs font-bold uppercase tracking-widest text-accent">
                    Guía para descargar
                    {area && (
                      <>
                        {' · '}
                        <Link to={areaPath(area.slug)} className="underline underline-offset-4 hover:text-foreground">
                          {area.title}
                        </Link>
                      </>
                    )}
                    {guia.publico === 'colegas' && ' · Para colegas'}
                  </p>
                  <h1 className="text-3xl md:text-5xl font-black text-foreground font-montserrat leading-tight">{guia.titulo}</h1>
                  {guia.bajada && <p className="text-base md:text-xl text-foreground/70 leading-relaxed font-medium">{guia.bajada}</p>}
                  {guia.para_quien && (
                    <p className="text-foreground/80 leading-relaxed">
                      <span className="font-bold text-foreground">Para quién es: </span>
                      {guia.para_quien}
                    </p>
                  )}
                  <p className="text-xs font-bold uppercase tracking-widest text-foreground/60">
                    Por Marco Rossi{guia.publicada_at && fechaLarga(guia.publicada_at) ? ` · ${fechaLarga(guia.publicada_at)}` : ''}
                  </p>
                  {guia.pdf_url && (
                    <a
                      href={guia.pdf_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      download
                      onClick={alDescargar}
                      className="btn-interactive mt-2 w-full sm:w-auto sm:self-start min-h-[52px] inline-flex items-center justify-center gap-2 px-8 py-4 bg-accent text-white font-bold rounded-xl hover:bg-foreground hover:text-background transition-all duration-300 shadow-lg text-base"
                    >
                      <FileDown size={20} aria-hidden="true" />
                      Descargar la guía (PDF)
                    </a>
                  )}
                </div>
              </header>

              <div className="max-w-3xl flex flex-col gap-12">
                {guia.paginas.map((p, i) => (
                  <PaginaContenido key={`${p.tipo}-${i}`} pagina={p} />
                ))}
              </div>

              {guia.imagenes.length > 0 && <Galeria imagenes={guia.imagenes} titulo={guia.titulo} />}

              <div className="max-w-3xl flex flex-col gap-8 mt-12">
                <section className="p-6 md:p-8 rounded-[2rem] bg-card border-2 border-accent/30 flex flex-col gap-4">
                  <h2 className="text-xl md:text-2xl font-black text-foreground font-montserrat">¿Te pasó algo parecido?</h2>
                  <p className="text-foreground/70 leading-relaxed">
                    Cada caso es distinto: esta guía es información general y no reemplaza una consulta. En el diagnóstico
                    inicial, sin cargo y de 20 minutos, vemos tu situación y te decimos cómo seguir.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <BookingButton
                      source={`guia-${guia.slug}`}
                      area={guia.area ?? undefined}
                      label="Diagnóstico inicial sin cargo"
                      variant="primary"
                    />
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackWhatsAppClick(`guia-${guia.slug}`)}
                      className="btn-interactive w-full sm:w-auto min-h-[52px] inline-flex items-center justify-center gap-2 px-6 sm:px-8 py-4 text-white font-bold rounded-xl shadow-lg transition-all duration-300 text-base bg-[var(--whatsapp-btn)] hover:bg-[var(--whatsapp-btn-hover)]"
                    >
                      <MessageCircle size={20} className="fill-white" />
                      Escribinos por WhatsApp
                    </a>
                  </div>
                </section>

                <footer className="flex flex-col gap-4">
                  {guia.fuentes.length > 0 && (
                    <aside className="p-5 rounded-2xl bg-card border border-foreground/10">
                      <h2 className="text-sm font-black uppercase tracking-widest text-foreground/70 mb-3">Normas citadas</h2>
                      <ul className="flex flex-col gap-1 text-sm text-foreground/80">
                        {guia.fuentes.map((f) => (
                          <li key={`${f.norma}-${f.articulo ?? ''}`}>
                            {f.norma}
                            {f.articulo ? `, ${f.articulo}` : ''}
                          </li>
                        ))}
                      </ul>
                    </aside>
                  )}
                  <p className="text-sm text-foreground/60 leading-relaxed">
                    Esta guía es información general sobre la normativa vigente al{' '}
                    {fechaLarga(guia.updated_at || guia.publicada_at) || 'momento de publicarla'}. No es asesoramiento
                    sobre un caso concreto ni reemplaza la consulta con un abogado.
                  </p>
                </footer>
              </div>
            </>
          )}
        </article>
      </main>

      <Footer />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Páginas del medio, en HTML real (para Google y para los lectores de pantalla)
// ---------------------------------------------------------------------------

const PARRAFO = 'text-foreground/80 leading-relaxed text-base md:text-lg';
const TARJETA = 'p-5 md:p-6 rounded-2xl bg-card border border-foreground/10';
const ETIQUETA = 'text-xs font-black uppercase tracking-widest text-accent';

function PaginaContenido({ pagina }: { pagina: PaginaGuia }) {
  return (
    <section className="flex flex-col gap-5">
      <h2 className="text-xl md:text-2xl font-black text-foreground font-montserrat">{pagina.titulo}</h2>
      <CuerpoPagina pagina={pagina} />
    </section>
  );
}

function CuerpoPagina({ pagina: p }: { pagina: PaginaGuia }) {
  switch (p.tipo) {
    case 'problema':
      return (
        <>
          <p className={PARRAFO}>{p.texto}</p>
          {p.dato && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6 p-5 md:p-6 rounded-2xl bg-card border-2 border-accent/30">
              <span className="text-4xl md:text-5xl font-black text-accent font-montserrat tabular-nums leading-none shrink-0">{p.dato.cifra}</span>
              <span className="text-foreground/80 leading-relaxed">{p.dato.texto}</span>
            </div>
          )}
        </>
      );

    case 'pasos':
      return (
        <ol role="list" className="flex flex-col gap-4">
          {p.pasos.map((paso, i) => (
            <li key={i} className={`${TARJETA} flex gap-4`}>
              <span
                aria-hidden="true"
                className="shrink-0 w-9 h-9 rounded-full bg-accent text-white font-black flex items-center justify-center tabular-nums"
              >
                {i + 1}
              </span>
              <div className="flex flex-col gap-1.5 min-w-0">
                {paso.titulo && <h3 className="font-black text-foreground text-base md:text-lg leading-snug">{paso.titulo}</h3>}
                {paso.texto && <p className="text-foreground/75 leading-relaxed">{paso.texto}</p>}
                {paso.plazo && (
                  <p className={`${ETIQUETA} inline-flex items-center gap-1.5 mt-1`}>
                    <Clock size={14} aria-hidden="true" />
                    Plazo: {paso.plazo}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ol>
      );

    case 'linea_tiempo':
      return (
        <ol role="list" className="relative ml-2 border-l-2 border-accent/30 flex flex-col gap-6">
          {p.hitos.map((h, i) => (
            <li key={i} className="relative pl-7">
              <span aria-hidden="true" className="absolute -left-[9px] top-1 w-4 h-4 rounded-full bg-accent ring-4 ring-background" />
              <p className={`${ETIQUETA} mb-1`}>{h.cuando}</p>
              <p className="text-foreground/80 leading-relaxed">{h.que}</p>
            </li>
          ))}
        </ol>
      );

    case 'ejemplo': {
      const bloques: [string, string][] = [
        ['La situación', p.situacion],
        ['Qué se hizo', p.que_se_hizo],
        ['El resultado', p.resultado],
      ];
      return (
        <div className="grid gap-4 md:grid-cols-3">
          {bloques
            .filter(([, texto]) => texto)
            .map(([etiqueta, texto], i) => (
              <div key={etiqueta} className={`${TARJETA} flex flex-col gap-2 ${i === 2 ? 'border-accent/40' : ''}`}>
                <h3 className={ETIQUETA}>{etiqueta}</h3>
                <p className="text-foreground/80 leading-relaxed">{texto}</p>
              </div>
            ))}
        </div>
      );
    }

    case 'checklist': {
      const hacer = p.items.filter((x) => x.bien);
      const evitar = p.items.filter((x) => !x.bien);
      return (
        <div className={`grid gap-4 ${hacer.length && evitar.length ? 'md:grid-cols-2' : ''}`}>
          {hacer.length > 0 && <ColumnaChecklist titulo="Hacé" items={hacer.map((x) => x.texto)} bien />}
          {evitar.length > 0 && <ColumnaChecklist titulo="Evitá" items={evitar.map((x) => x.texto)} bien={false} />}
        </div>
      );
    }

    case 'comparativa':
      return (
        <div className="overflow-x-auto rounded-2xl border border-foreground/10 bg-card">
          <table className="w-full text-left text-sm md:text-base">
            <thead className="bg-foreground/5">
              <tr>
                <th scope="col" className="p-3 md:p-4 w-[30%]">
                  <span className="sr-only">Aspecto</span>
                </th>
                <th scope="col" className="p-3 md:p-4 font-black text-foreground">
                  {p.columnas[0]}
                </th>
                <th scope="col" className="p-3 md:p-4 font-black text-foreground">
                  {p.columnas[1]}
                </th>
              </tr>
            </thead>
            <tbody>
              {p.filas.map((f, i) => (
                <tr key={i} className="border-t border-foreground/10 align-top">
                  <th scope="row" className="p-3 md:p-4 font-bold text-foreground">
                    {f.aspecto}
                  </th>
                  <td className="p-3 md:p-4 text-foreground/80 leading-relaxed">{f.a}</td>
                  <td className="p-3 md:p-4 text-foreground/80 leading-relaxed">{f.b}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );

    case 'modelo':
      return (
        <>
          {p.intro && <p className={PARRAFO}>{p.intro}</p>}
          <div className="rounded-2xl border border-foreground/10 bg-card overflow-hidden">
            <div className="flex items-center justify-between gap-4 px-5 py-3 border-b border-foreground/10 bg-foreground/[0.03]">
              <span className="text-[10px] font-black uppercase tracking-widest text-accent">Modelo para completar</span>
              <BotonCopiar texto={p.texto} />
            </div>
            <p className="p-5 md:p-6 whitespace-pre-wrap break-words text-foreground/85 leading-relaxed">{conCampos(p.texto)}</p>
          </div>
          <p className="text-sm text-foreground/60">Completá lo que está entre corchetes. Antes de mandarlo, si podés, que lo vea un abogado.</p>
        </>
      );

    case 'normas':
      return (
        <ul role="list" className="flex flex-col gap-3">
          {p.items.map((n, i) => (
            <li key={i} className={TARJETA}>
              <p className="font-black text-foreground">
                {n.norma}
                {n.articulo ? `, ${n.articulo}` : ''}
              </p>
              {n.que_dice && <p className="text-foreground/75 leading-relaxed mt-1">{n.que_dice}</p>}
            </li>
          ))}
        </ul>
      );
  }
}

function ColumnaChecklist({ titulo, items, bien }: { titulo: string; items: string[]; bien: boolean }) {
  const Icono = bien ? CheckCircle2 : XCircle;
  return (
    <div className={`${TARJETA} flex flex-col gap-3`}>
      <h3 className={`text-sm font-black uppercase tracking-widest ${bien ? 'text-accent' : 'text-destructive'}`}>{titulo}</h3>
      <ul role="list" className="flex flex-col gap-2.5">
        {items.map((texto, i) => (
          <li key={i} className="flex gap-3 text-foreground/80 leading-relaxed">
            <Icono size={20} aria-hidden="true" className={`shrink-0 mt-0.5 ${bien ? 'text-accent' : 'text-destructive'}`} />
            <span>{texto}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Resalta los [campos para completar] del modelo. El texto queda siempre escapado. */
function conCampos(texto: string): ReactNode[] {
  return texto.split(/(\[[^\]\n]{1,80}\])/g).map((parte, i) =>
    /^\[[^\]\n]{1,80}\]$/.test(parte) ? (
      <mark key={i} className="bg-accent/15 text-foreground rounded px-0.5">
        {parte}
      </mark>
    ) : (
      parte
    ),
  );
}

function BotonCopiar({ texto }: { texto: string }) {
  const [copiado, setCopiado] = useState(false);
  useEffect(() => {
    if (!copiado) return;
    const t = setTimeout(() => setCopiado(false), 2500);
    return () => clearTimeout(t);
  }, [copiado]);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      toast.success('Modelo copiado al portapapeles');
    } catch {
      toast.error('No se pudo copiar: seleccioná el texto y copialo a mano');
    }
  };

  return (
    <button
      type="button"
      onClick={copiar}
      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg text-xs font-black uppercase tracking-widest text-foreground/70 hover:text-accent hover:bg-foreground/5 transition-colors"
    >
      {copiado ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
      {copiado ? 'Copiado' : 'Copiar'}
    </button>
  );
}

// ---------------------------------------------------------------------------
// Galería: las páginas ya dibujadas, para quien prefiere verla así
// ---------------------------------------------------------------------------

function Galeria({ imagenes, titulo }: { imagenes: string[]; titulo: string }) {
  const carril = useRef<HTMLUListElement>(null);
  const mover = (sentido: 1 | -1) => {
    const el = carril.current;
    if (el) el.scrollBy({ left: sentido * el.clientWidth * 0.8, behavior: 'smooth' });
  };

  return (
    <section aria-labelledby="guia-galeria" className="mt-16">
      <div className="max-w-5xl flex items-end justify-between gap-4 mb-5">
        <div>
          <h2 id="guia-galeria" className="text-xl md:text-2xl font-black text-foreground font-montserrat">
            La guía en imágenes
          </h2>
          <p className="text-sm text-foreground/60 mt-1">Las mismas páginas del PDF. Deslizá para verlas todas.</p>
        </div>
        <div className="hidden md:flex gap-2 shrink-0">
          <button
            type="button"
            onClick={() => mover(-1)}
            aria-label="Páginas anteriores"
            className="w-11 h-11 rounded-full border border-foreground/15 flex items-center justify-center text-foreground/70 hover:text-accent hover:border-accent/40 transition-colors"
          >
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => mover(1)}
            aria-label="Páginas siguientes"
            className="w-11 h-11 rounded-full border border-foreground/15 flex items-center justify-center text-foreground/70 hover:text-accent hover:border-accent/40 transition-colors"
          >
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        </div>
      </div>
      <ul ref={carril} role="list" className="max-w-5xl flex gap-4 overflow-x-auto snap-x snap-mandatory pb-4 scroll-smooth">
        {imagenes.map((src, i) => (
          <li key={`${src}-${i}`} className="snap-start shrink-0 w-[78%] sm:w-[45%] lg:w-[31%]">
            <a
              href={src}
              target="_blank"
              rel="noopener noreferrer"
              className="block rounded-2xl overflow-hidden border border-foreground/10 bg-card hover:border-accent/40 transition-colors"
            >
              <img
                src={src}
                alt={`Página ${i + 1} de ${imagenes.length} de la guía «${titulo}»`}
                width={1080}
                height={1350}
                loading="lazy"
                decoding="async"
                className="w-full h-auto aspect-[4/5] object-cover"
              />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
