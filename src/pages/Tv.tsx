import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { encode } from 'uqr';
import { Award, BookOpen, Calculator, Clock, GraduationCap, Lightbulb, MapPin, MessageCircle, Scale, Stamp, Terminal } from 'lucide-react';
import logoBlanco from '@/assets/logo-white.svg';
import { areas } from '@/data/areas';
import { credentials } from '@/data/credentials';
import { guiasPublicadas } from '@/data/guias';
import { books, multimedia } from '@/data/multimedia';
import { OFICINA, WHATSAPP_NUMBER } from '@/data/estudio';
import type { GuiaResumen } from '@/lib/guiasTipos';
import { pagesMeta } from '@/data/seo';
import { usePageMeta } from '@/hooks/usePageMeta';

/**
 * /tv — la web en modo vidriera para el televisor de la oficina: diapositivas a pantalla completa que pasan solas,
 * con el equipo, la trayectoria, las áreas, las guías, los libros, los medios y el contacto. Todo sale de los mismos
 * datos del sitio (src/data) y las guías de MR System, de /api/guias. Sin Google (noindex) y sin banner de cookies.
 * Teclas: flechas para pasar, espacio para pausar, F para pantalla completa. Se recarga sola cada 3 horas.
 */

const SEGUNDOS = 14;
const RECARGA_MS = 3 * 60 * 60 * 1000;

const ICONOS_TRAYECTORIA = [Award, Scale, Lightbulb, Terminal, GraduationCap, BookOpen, BookOpen];

const EQUIPO = [
  { nombre: 'Francisco Bottini', rol: 'Abogado asociado', foto: '/team/bottini.webp', bio: 'Experiencia en la Defensoría Oficial Penal. Se especializa en Derecho de Daños (UNT).' },
  { nombre: 'Facundo Casadey', rol: 'Abogado asociado', foto: '/team/casadey.webp', bio: 'Experiencia en Sociedades y Fundaciones.' },
  { nombre: 'Vancis Roda', rol: 'Asesor y perito de parte', foto: '/team/vancis.webp', bio: 'Evidencia informática y peritajes técnicos para la prueba digital.' },
];

interface GuiaTv {
  titulo: string;
  bajada: string;
  portada: string | null;
}

function Qr({ texto, className }: { texto: string; className?: string }) {
  const { data, size } = useMemo(() => encode(texto, { ecc: 'M', border: 1 }), [texto]);
  const d = data.flatMap((fila, y) => fila.map((v, x) => (v ? `M${x} ${y}h1v1h-1z` : ''))).join('');
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={className} shapeRendering="crispEdges" aria-label="Código QR">
      <rect width={size} height={size} fill="#fff" />
      <path d={d} fill="#01101e" />
    </svg>
  );
}

function Rotulo({ children }: { children: ReactNode }) {
  return <p className="tv-rotulo">{children}</p>;
}

export default function Tv() {
  const [guiasMr, setGuiasMr] = useState<GuiaResumen[]>([]);
  const [actual, setActual] = useState(0);
  const [pausa, setPausa] = useState(false);
  const [hora, setHora] = useState<string | null>(null);
  const [cursor, setCursor] = useState(true);
  const inicio = useRef(Date.now());
  usePageMeta(pagesMeta.tv);

  // Guías de MR System (las escritas a mano salen del build)
  useEffect(() => {
    fetch('/api/guias')
      .then((r) => (r.ok ? r.json() : { guias: [] }))
      .then((d) => setGuiasMr(Array.isArray(d?.guias) ? d.guias.filter((g: GuiaResumen) => g.publico !== 'colegas') : []))
      .catch(() => setGuiasMr([]));
  }, []);

  const guias: GuiaTv[] = useMemo(() => {
    const estaticas = guiasPublicadas().map((g) => ({ titulo: g.titulo, bajada: g.resumen, portada: null }));
    const vistas = new Set(estaticas.map((g) => g.titulo));
    const dinamicas = guiasMr.filter((g) => !vistas.has(g.titulo)).map((g) => ({ titulo: g.titulo, bajada: g.bajada, portada: g.portada_url }));
    return [...dinamicas, ...estaticas].slice(0, 6);
  }, [guiasMr]);

  const medios = useMemo(() => multimedia.interviews.filter((m) => m.image).slice(0, 6), []);

  const diapositivas = useMemo(() => {
    const lista: { id: string; nodo: ReactNode }[] = [
      {
        id: 'portada',
        nodo: (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <img src={logoBlanco} alt="Estudio Jurídico Marco Rossi" className="tv-entra w-[34vw] max-w-[640px]" />
            <p className="tv-entra tv-d1 mt-[4vh] text-[2.2vw] font-semibold text-white/80">Abogados en Tucumán · Derecho y tecnología</p>
            <div className="tv-entra tv-d2 mt-[6vh] flex max-w-[80vw] flex-wrap justify-center gap-[1vw]">
              {areas.map((a) => <span key={a.slug} className="tv-chip">{a.title}</span>)}
            </div>
          </div>
        ),
      },
      {
        id: 'marco',
        nodo: (
          <div className="grid h-full grid-cols-[38%_1fr] items-center gap-[5vw]">
            <div className="tv-entra relative">
              <div className="absolute -inset-[1.2vw] rounded-[3vw] bg-gradient-to-br from-[#66accc]/40 to-transparent blur-2xl" />
              <img src="/team/marco.webp" alt="Marco Rossi" className="relative aspect-[4/5] w-full rounded-[2.4vw] object-cover shadow-2xl" />
            </div>
            <div>
              <Rotulo>Director del estudio</Rotulo>
              <h2 className="tv-entra tv-d1 tv-titulo">Dr. Marco Rossi</h2>
              <ul className="mt-[4vh] space-y-[1.8vh]">
                {credentials.map((c, i) => {
                  const Icono = ICONOS_TRAYECTORIA[i] ?? Award;
                  return (
                    <li key={c.text} className="tv-entra flex items-center gap-[1.2vw] text-[1.55vw] leading-snug text-white/90" style={{ animationDelay: `${300 + i * 140}ms` }}>
                      <span className="tv-icono"><Icono className="h-[1.5vw] w-[1.5vw]" /></span>
                      {c.text}
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        ),
      },
      {
        id: 'socio',
        nodo: (
          <div className="grid h-full grid-cols-[1fr_34%] items-center gap-[5vw]">
            <div>
              <Rotulo>Socio</Rotulo>
              <h2 className="tv-entra tv-d1 tv-titulo">Dr. Facundo Castillo</h2>
              <p className="tv-entra tv-d2 mt-[2vh] text-[2vw] font-bold text-[#66accc]">Derecho Laboral · Litigación contra ART</p>
              <p className="tv-entra tv-d3 mt-[4vh] max-w-[46vw] text-[1.8vw] leading-relaxed text-white/80">
                Litigación estratégica en el fuero laboral. Conduce la gestión de expedientes y la defensa de trabajadores y empresas.
              </p>
              <img src="/team/castillo/logo-blanco.webp" alt="" className="tv-entra tv-d3 mt-[6vh] h-[7vh] w-auto opacity-80" />
            </div>
            <div className="tv-entra relative">
              <div className="absolute -inset-[1.2vw] rounded-[3vw] bg-gradient-to-bl from-[#66accc]/40 to-transparent blur-2xl" />
              <img src="/team/facundo.webp" alt="Facundo Castillo" className="relative aspect-[4/5] w-full rounded-[2.4vw] object-cover shadow-2xl" />
            </div>
          </div>
        ),
      },
      {
        id: 'equipo',
        nodo: (
          <div className="flex h-full flex-col justify-center">
            <Rotulo>El equipo</Rotulo>
            <h2 className="tv-entra tv-d1 tv-titulo">Asociados y peritos</h2>
            <div className="mt-[6vh] grid grid-cols-3 gap-[2.4vw]">
              {EQUIPO.map((m, i) => (
                <div key={m.nombre} className="tv-entra tv-tarjeta" style={{ animationDelay: `${300 + i * 180}ms` }}>
                  <img src={m.foto} alt={m.nombre} className="aspect-square w-[9vw] rounded-[1.4vw] object-cover" />
                  <p className="mt-[2.4vh] text-[2vw] font-extrabold leading-tight">{m.nombre}</p>
                  <p className="mt-[0.6vh] text-[1.15vw] font-bold uppercase tracking-wider text-[#66accc]">{m.rol}</p>
                  <p className="mt-[2vh] text-[1.35vw] leading-relaxed text-white/75">{m.bio}</p>
                </div>
              ))}
            </div>
          </div>
        ),
      },
      {
        id: 'areas',
        nodo: (
          <div className="flex h-full flex-col justify-center">
            <Rotulo>Qué hacemos</Rotulo>
            <h2 className="tv-entra tv-d1 tv-titulo">Áreas de práctica</h2>
            <div className="mt-[5vh] grid grid-cols-3 gap-[1.6vw]">
              {areas.slice(0, 6).map((a, i) => (
                <div key={a.slug} className="tv-entra tv-tarjeta" style={{ animationDelay: `${250 + i * 120}ms` }}>
                  <p className="text-[1.9vw] font-extrabold">{a.title}</p>
                  <p className="mt-[1.4vh] line-clamp-3 text-[1.25vw] leading-relaxed text-white/75">{a.summary}</p>
                </div>
              ))}
            </div>
            {areas.length > 6 && (
              <p className="tv-entra mt-[3vh] text-[1.4vw] text-white/60" style={{ animationDelay: '1100ms' }}>
                Y también: {areas.slice(6).map((a) => a.title).join(' · ')}
              </p>
            )}
          </div>
        ),
      },
    ];

    if (guias.length) {
      lista.push({
        id: 'guias',
        nodo: (
          <div className="flex h-full flex-col justify-center">
            <Rotulo>Gratis en marcorossi.com.ar/guias</Rotulo>
            <h2 className="tv-entra tv-d1 tv-titulo">Guías prácticas</h2>
            <div className={`mt-[5vh] grid gap-[1.6vw] ${guias.length <= 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
              {guias.map((g, i) => (
                <div key={g.titulo} className="tv-entra tv-tarjeta flex gap-[1.2vw]" style={{ animationDelay: `${250 + i * 120}ms` }}>
                  {g.portada && <img src={g.portada} alt="" className="aspect-[4/5] w-[6vw] shrink-0 rounded-[0.8vw] object-cover" />}
                  <div className="min-w-0">
                    <p className={`line-clamp-3 font-extrabold leading-snug ${guias.length <= 2 ? 'text-[2.2vw]' : 'text-[1.55vw]'}`}>{g.titulo}</p>
                    <p className={`mt-[1.6vh] line-clamp-4 leading-relaxed text-white/70 ${guias.length <= 2 ? 'text-[1.5vw]' : 'text-[1.1vw]'}`}>{g.bajada}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ),
      });
    }

    lista.push(
      {
        id: 'libros',
        nodo: (
          <div className="flex h-full flex-col justify-center">
            <Rotulo>Publicaciones</Rotulo>
            <h2 className="tv-entra tv-d1 tv-titulo">Libros publicados</h2>
            <div className="mt-[5vh] grid grid-cols-4 gap-[2.6vw]">
              {books.map((b, i) => (
                <div key={b.title} className="tv-entra" style={{ animationDelay: `${300 + i * 160}ms` }}>
                  <img src={b.image} alt={b.title} className="mx-auto h-[42vh] w-auto max-w-full rounded-[1vw] object-cover shadow-2xl ring-1 ring-white/10" />
                  <p className="mt-[2vh] line-clamp-2 text-[1.3vw] font-bold leading-snug">{b.title}</p>
                  <p className="mt-[0.6vh] text-[1.05vw] text-white/60">{b.publisher} · {b.year}</p>
                </div>
              ))}
            </div>
          </div>
        ),
      },
      {
        id: 'medios',
        nodo: (
          <div className="flex h-full flex-col justify-center">
            <Rotulo>En los medios</Rotulo>
            <h2 className="tv-entra tv-d1 tv-titulo">Entrevistas y conferencias</h2>
            <div className="mt-[5vh] grid grid-cols-3 gap-[1.6vw]">
              {medios.map((m, i) => (
                <div key={m.title} className="tv-entra overflow-hidden rounded-[1.4vw] bg-white/[0.06] ring-1 ring-white/10" style={{ animationDelay: `${250 + i * 120}ms` }}>
                  <img src={m.image} alt="" className="h-[16vh] w-full object-cover" />
                  <div className="p-[1.2vw]">
                    <p className="text-[0.95vw] font-bold uppercase tracking-wider text-[#66accc]">{m.source}</p>
                    <p className="mt-[0.6vh] line-clamp-2 text-[1.3vw] font-bold leading-snug">{m.shortTitle ?? m.title}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ),
      },
      {
        id: 'herramientas',
        nodo: (
          <div className="flex h-full flex-col justify-center">
            <Rotulo>Gratis y sin registrarse</Rotulo>
            <h2 className="tv-entra tv-d1 tv-titulo">Herramientas del estudio</h2>
            <div className="mt-[6vh] grid grid-cols-2 gap-[2.4vw]">
              <div className="tv-entra tv-d2 tv-tarjeta">
                <span className="tv-icono tv-icono-grande"><Stamp className="h-[2.6vw] w-[2.6vw]" /></span>
                <p className="mt-[3vh] text-[2.6vw] font-extrabold">Sellá tu prueba</p>
                <p className="mt-[2vh] text-[1.55vw] leading-relaxed text-white/75">
                  Chats, fotos, videos y páginas web con sello de tiempo e informe PDF verificable, para que la prueba digital no se discuta.
                </p>
              </div>
              <div className="tv-entra tv-d3 tv-tarjeta">
                <span className="tv-icono tv-icono-grande"><Calculator className="h-[2.6vw] w-[2.6vw]" /></span>
                <p className="mt-[3vh] text-[2.6vw] font-extrabold">Calculadora de despido</p>
                <p className="mt-[2vh] text-[1.55vw] leading-relaxed text-white/75">
                  Indemnización con la reforma laboral, rubro por rubro: antigüedad, preaviso, integración, vacaciones y aguinaldo.
                </p>
              </div>
            </div>
            <p className="tv-entra mt-[4vh] text-[1.6vw] font-bold text-white/70" style={{ animationDelay: '900ms' }}>marcorossi.com.ar/herramientas</p>
          </div>
        ),
      },
      {
        id: 'contacto',
        nodo: (
          <div className="grid h-full grid-cols-[1fr_auto] items-center gap-[6vw]">
            <div>
              <Rotulo>Hablemos</Rotulo>
              <h2 className="tv-entra tv-d1 tv-titulo">Diagnóstico inicial sin cargo</h2>
              <ul className="mt-[5vh] space-y-[2.6vh] text-[1.8vw] text-white/85">
                <li className="tv-entra tv-d2 flex items-center gap-[1.2vw]"><span className="tv-icono"><MapPin className="h-[1.6vw] w-[1.6vw]" /></span>{OFICINA.calle}, {OFICINA.unidad} · {OFICINA.ciudad}</li>
                <li className="tv-entra tv-d3 flex items-center gap-[1.2vw]"><span className="tv-icono"><Clock className="h-[1.6vw] w-[1.6vw]" /></span>{OFICINA.horario}</li>
                <li className="tv-entra tv-d4 flex items-center gap-[1.2vw]"><span className="tv-icono"><MessageCircle className="h-[1.6vw] w-[1.6vw]" /></span>WhatsApp +54 9 381 300-7791</li>
              </ul>
              <p className="tv-entra tv-d4 mt-[6vh] text-[2.4vw] font-extrabold tracking-tight text-[#66accc]">www.marcorossi.com.ar</p>
            </div>
            <div className="tv-entra tv-d2 flex flex-col items-center">
              <div className="rounded-[1.6vw] bg-white p-[1.2vw] shadow-2xl">
                <Qr texto={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent('Hola, los vi en la oficina del estudio.')}`} className="h-[22vw] w-[22vw]" />
              </div>
              <p className="mt-[2.4vh] text-[1.4vw] font-bold text-white/80">Escaneá y escribinos</p>
            </div>
          </div>
        ),
      },
    );
    return lista;
  }, [guias, medios]);

  const total = diapositivas.length;
  const ir = useCallback((n: number) => setActual(((n % total) + total) % total), [total]);

  // Avance automático (y recarga cada 3 horas, al volver a la portada, para traer lo nuevo de la web)
  useEffect(() => {
    if (pausa) return;
    const t = window.setTimeout(() => {
      const siguiente = (actual + 1) % total;
      if (siguiente === 0 && Date.now() - inicio.current > RECARGA_MS) window.location.reload();
      else setActual(siguiente);
    }, SEGUNDOS * 1000);
    return () => window.clearTimeout(t);
  }, [actual, pausa, total]);

  // Reloj
  useEffect(() => {
    const poner = () => setHora(new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Argentina/Buenos_Aires' }));
    poner();
    const t = window.setInterval(poner, 15000);
    return () => window.clearInterval(t);
  }, []);

  // Teclado, cursor oculto y pantalla siempre encendida
  useEffect(() => {
    let oculto: number | undefined;
    const mover = () => {
      setCursor(true);
      window.clearTimeout(oculto);
      oculto = window.setTimeout(() => setCursor(false), 2500);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'PageDown') ir(actual + 1);
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') ir(actual - 1);
      else if (e.key === ' ' || e.key === 'Enter' || e.key === 'MediaPlayPause') setPausa((p) => !p);
      else if (e.key.toLowerCase() === 'f') {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen?.().catch(() => undefined);
      } else return;
      e.preventDefault();
    };
    mover();
    window.addEventListener('mousemove', mover);
    window.addEventListener('keydown', tecla);
    return () => {
      window.removeEventListener('mousemove', mover);
      window.removeEventListener('keydown', tecla);
      window.clearTimeout(oculto);
    };
  }, [actual, ir]);

  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const pedir = () => {
      const wl = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock;
      wl?.request('screen').then((l) => { lock = l; }).catch(() => undefined);
    };
    pedir();
    const visible = () => document.visibilityState === 'visible' && pedir();
    document.addEventListener('visibilitychange', visible);
    return () => {
      document.removeEventListener('visibilitychange', visible);
      void lock?.release().catch(() => undefined);
    };
  }, []);

  return (
    <main className={`tv-pantalla ${cursor ? '' : 'cursor-none'}`}>
      <style>{CSS}</style>
      <div className="tv-fondo" />

      <header className="absolute inset-x-0 top-0 z-10 flex items-center justify-between px-[4vw] pt-[3.2vh]">
        <img src={logoBlanco} alt="" className={`h-[4.6vh] w-auto transition-opacity duration-700 ${actual === 0 ? 'opacity-0' : 'opacity-90'}`} />
        <div className="flex items-center gap-[1.4vw] text-[1.3vw] font-bold text-white/70">
          {pausa && <span className="rounded-full bg-white/10 px-[1vw] py-[0.3vh] text-[1vw] uppercase tracking-wider">En pausa</span>}
          {hora && <span className="tabular-nums">{hora}</span>}
        </div>
      </header>

      {diapositivas.map((d, i) => (
        <section
          key={d.id}
          aria-hidden={i !== actual}
          className={`absolute inset-0 px-[6vw] pb-[10vh] pt-[11vh] transition-opacity duration-700 ${i === actual ? 'tv-activa opacity-100' : 'pointer-events-none opacity-0'}`}
        >
          {i === actual && d.nodo}
        </section>
      ))}

      <footer className="absolute inset-x-0 bottom-0 z-10 px-[4vw] pb-[3.4vh]">
        <div className="flex gap-[0.6vw]">
          {diapositivas.map((d, i) => (
            <button key={d.id} type="button" onClick={() => ir(i)} className="h-[0.5vh] min-h-[3px] flex-1 overflow-hidden rounded-full bg-white/15" aria-label={`Ir a ${d.id}`}>
              {i < actual && <span className="block h-full w-full bg-white/60" />}
              {i === actual && (
                <span
                  key={`${actual}-${pausa}`}
                  className="tv-progreso block h-full bg-[#66accc]"
                  style={{ animationDuration: `${SEGUNDOS}s`, animationPlayState: pausa ? 'paused' : 'running' }}
                />
              )}
            </button>
          ))}
        </div>
      </footer>
    </main>
  );
}

const CSS = `
.tv-pantalla { position: fixed; inset: 0; overflow: hidden; background: #01101e; color: #fff; font-family: 'Montserrat Variable', Montserrat, system-ui, sans-serif; }
.tv-fondo { position: absolute; inset: -10%; background:
  radial-gradient(60% 50% at 15% 20%, rgba(102,172,204,0.18), transparent 70%),
  radial-gradient(50% 45% at 85% 80%, rgba(63,127,203,0.16), transparent 70%),
  linear-gradient(160deg, #01101e 0%, #0a1f3d 60%, #01101e 100%);
  animation: tv-deriva 40s ease-in-out infinite alternate; }
@keyframes tv-deriva { from { transform: translate3d(-2%, -1%, 0) scale(1); } to { transform: translate3d(2%, 1%, 0) scale(1.06); } }
.tv-rotulo { font-size: 1.15vw; font-weight: 800; letter-spacing: 0.22em; text-transform: uppercase; color: #66accc; animation: tv-entra 700ms cubic-bezier(.2,.8,.2,1) both; }
.tv-titulo { margin-top: 1.2vh; font-size: 4.2vw; font-weight: 900; line-height: 1.05; letter-spacing: -0.02em; }
.tv-chip { border: 1px solid rgba(255,255,255,0.18); background: rgba(255,255,255,0.06); border-radius: 999px; padding: 1.1vh 1.6vw; font-size: 1.45vw; font-weight: 700; color: rgba(255,255,255,0.9); }
.tv-tarjeta { border-radius: 1.6vw; background: rgba(255,255,255,0.06); box-shadow: inset 0 0 0 1px rgba(255,255,255,0.1); padding: 2vw; }
.tv-icono { display: inline-flex; flex-shrink: 0; align-items: center; justify-content: center; width: 3.2vw; height: 3.2vw; border-radius: 0.9vw; background: rgba(102,172,204,0.15); color: #66accc; }
.tv-icono-grande { width: 5.4vw; height: 5.4vw; border-radius: 1.4vw; }
.tv-entra { animation: tv-entra 800ms cubic-bezier(.2,.8,.2,1) both; }
.tv-d1 { animation-delay: 120ms; } .tv-d2 { animation-delay: 280ms; } .tv-d3 { animation-delay: 440ms; } .tv-d4 { animation-delay: 600ms; }
@keyframes tv-entra { from { opacity: 0; transform: translate3d(0, 3vh, 0); } to { opacity: 1; transform: none; } }
.tv-progreso { width: 0; animation-name: tv-progreso; animation-timing-function: linear; animation-fill-mode: forwards; }
@keyframes tv-progreso { to { width: 100%; } }
@media (prefers-reduced-motion: reduce) { .tv-fondo, .tv-entra, .tv-rotulo { animation: none; } }
`;
