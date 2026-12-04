import { useEffect, useRef, useState } from 'react';
import { Puzzle } from 'lucide-react';
import { clicExtension, EXTENSION_PUBLICADA, EXTENSION_URL, navegadorExtension, type NavegadorExtension } from '@/lib/extension';

// Sección de la extensión «Sellá tu prueba» en /herramientas: un video corto en loop (sin sonido) que muestra cómo
// se usa, y el botón para instalarla. El video (public/videos/) recién se baja cuando la sección se acerca a la
// pantalla, para no cargar la página; con «reducir movimiento» no arranca solo y queda con los controles.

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
    <section className="section-container pt-4 md:pt-8" aria-labelledby="extension-titulo">
      <div className="grid md:grid-cols-[1.35fr_1fr] gap-6 md:gap-10 items-center p-4 md:p-8 rounded-3xl bg-accent/5 border border-accent/15">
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
              <source src={`${VIDEO}.webm`} type="video/webm" />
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
          <h2 id="extension-titulo" className="text-2xl md:text-3xl font-black text-foreground font-montserrat leading-tight">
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
