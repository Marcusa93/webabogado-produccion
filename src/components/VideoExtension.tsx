import { useEffect, useRef, useState } from 'react';
import { Check, Puzzle, Send } from 'lucide-react';
import { clicExtension, EXTENSION_PUBLICADA, EXTENSION_URL, navegadorExtension, type NavegadorExtension } from '@/lib/extension';
import { contarUso } from '@/lib/uso';

// Sección de la extensión «Sellá tu prueba» en /herramientas: un video corto en loop (sin sonido) que muestra cómo
// se usa, y el botón para instalarla. El video (public/videos/) recién se baja cuando la sección se acerca a la
// pantalla, para no cargar la página; con «reducir movimiento» no arranca solo y queda con los controles.
// En el celular, donde las extensiones no corren, va una versión corta sin video (no se baja: la caja oculta
// nunca se acerca a la pantalla) con un botón para mandarse el link y abrirlo en la computadora.

const VIDEO = '/videos/sella-tu-prueba-web';

export default function VideoExtension() {
  const caja = useRef<HTMLDivElement>(null);
  const [cerca, setCerca] = useState(false);
  const [quieto, setQuieto] = useState(false);
  const [navegador, setNavegador] = useState<NavegadorExtension | null>(null);

  useEffect(() => {
    setNavegador(navegadorExtension(navigator));
    setQuieto(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
    const el = caja.current;
    if (!el || !('IntersectionObserver' in window)) return setCerca(true);
    const obs = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((e) => e.isIntersecting)) {
          setCerca(true);
          obs.disconnect();
        }
      },
      { rootMargin: '300px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  if (!EXTENSION_PUBLICADA) return null;
  const instalable = navegador === 'instalable';

  return (
    <section className="section-container pt-4 md:pt-8" aria-label="Extensión «Sellá tu prueba» para la computadora">
      <ExtensionCelular />
      <div className="hidden md:grid md:grid-cols-[1.35fr_1fr] gap-6 md:gap-10 items-center p-4 md:p-8 rounded-3xl bg-accent/5 border border-accent/15">
        <div ref={caja} className="relative aspect-video w-full overflow-hidden rounded-2xl border border-foreground/10 bg-foreground/5 shadow-lg">
          {cerca && (
            <video
              className="h-full w-full object-cover"
              poster={`${VIDEO}-poster.jpg`}
              autoPlay={!quieto}
              loop
              muted
              playsInline
              controls={quieto}
              preload={quieto ? 'none' : 'auto'}
              aria-label="Cómo se usa la extensión: captura de un chat, sello en la blockchain de Bitcoin, informe PDF con QR y verificación"
            >
              <source src={`${VIDEO}.mp4`} type="video/mp4" />
            </video>
          )}
        </div>
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 border border-accent/20">
            <Puzzle size={12} className="text-accent" aria-hidden="true" />
            <span className="text-[10px] font-bold tracking-[0.2em] text-accent uppercase font-montserrat">
              Extensión gratis · Chrome y Edge
            </span>
          </div>
          <h2 className="text-2xl md:text-3xl font-black text-foreground font-montserrat leading-tight">
            Congelá un chat o una página en segundos.
          </h2>
          <ul className="space-y-2 text-sm text-foreground/70 leading-relaxed">
            <li>Captura la conversación entera con tu sesión iniciada: Instagram, Facebook, Mercado Libre o tu home banking.</li>
            <li>La sella con la hora exacta de Sectigo y DigiCert y, si querés, en la blockchain de Bitcoin.</li>
            <li>Te da un informe PDF con QR que cualquiera verifica en marcorossi.com.ar/verificar.</li>
          </ul>
          <a
            href={EXTENSION_URL}
            target="_blank"
            rel="noopener"
            onClick={() => clicExtension('herramientas-video')}
            className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-accent text-white font-black text-xs uppercase tracking-widest hover:shadow-glow transition-all active:scale-95"
          >
            <Puzzle size={14} aria-hidden="true" /> {instalable ? 'Agregar a Chrome' : 'Ver la extensión'}
          </a>
          {navegador && !instalable && (
            <p className="text-xs text-foreground/50">
              {navegador === 'celular'
                ? 'Funciona en la computadora, con Chrome, Edge o Brave.'
                : 'Funciona con Chrome, Edge o Brave.'}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

/** Celular: lo justo para saber que existe y mandarse el link a la computadora. */
function ExtensionCelular() {
  const [copiado, setCopiado] = useState(false);

  const mandar = async () => {
    contarUso('link_compu');
    const texto = 'Extensión «Sellá tu prueba» para la computadora (Chrome, Edge o Brave):';
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Sellá tu prueba', text: texto, url: EXTENSION_URL });
        return;
      } catch (e) {
        if ((e as Error)?.name === 'AbortError') return; // la persona cerró el menú de compartir
      }
    }
    try {
      await navigator.clipboard.writeText(EXTENSION_URL);
      setCopiado(true);
    } catch {
      window.open(`https://wa.me/?text=${encodeURIComponent(`${texto} ${EXTENSION_URL}`)}`, '_blank', 'noopener');
    }
  };

  return (
    <div className="md:hidden p-5 rounded-3xl bg-accent/5 border border-accent/15 space-y-3">
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 border border-accent/20">
        <Puzzle size={12} className="text-accent" aria-hidden="true" />
        <span className="text-[10px] font-bold tracking-[0.2em] text-accent uppercase font-montserrat">Extensión gratis</span>
      </div>
      <h2 className="text-xl font-black text-foreground font-montserrat leading-tight">Congelá un chat o una página en segundos.</h2>
      <p className="text-sm text-foreground/70 leading-relaxed">
        Desde la computadora captura la conversación entera con tu sesión iniciada (Instagram, Facebook, Mercado Libre o tu
        home banking) y la sella igual que acá. Funciona con Chrome, Edge o Brave.
      </p>
      <button
        type="button"
        onClick={mandar}
        className="w-full inline-flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl bg-accent text-white font-black text-xs uppercase tracking-wider active:scale-95 transition-transform"
      >
        {copiado ? <Check size={14} aria-hidden="true" /> : <Send size={14} aria-hidden="true" />}
        {copiado ? 'Link copiado' : 'Mandármelo para la compu'}
      </button>
    </div>
  );
}
