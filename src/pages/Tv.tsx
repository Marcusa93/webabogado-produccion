import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { encode } from 'uqr';
import { Award, BookOpen, Calculator, Clock, GraduationCap, Lightbulb, MapPin, MessageCircle, Scale, Stamp, Terminal } from 'lucide-react';
import logoBlanco from '@/assets/logo-white.svg';
import { areas } from '@/data/areas';
import { credentials } from '@/data/credentials';
import { guiasPublicadas } from '@/data/guias';
import { books, multimedia } from '@/data/multimedia';
import { OFICINA, WHATSAPP_NUMBER } from '@/data/estudio';
import { pagesMeta } from '@/data/seo';
import { usePageMeta } from '@/hooks/usePageMeta';

/**
 * /tv — la web en modo vidriera para el televisor de la oficina: diapositivas a pantalla completa que pasan solas,
 * con el equipo, la trayectoria, las áreas, las guías, los libros, los medios y el contacto.
 *
 * El navegador del televisor (LG webOS) es un Chromium viejo: no corre el JavaScript moderno de la SPA ni entiende
 * grid, `inset`, `gap` en flex ni `aspect-ratio` (con la versión en React se veía la pantalla en blanco). Por eso /tv
 * es una página aparte, sin React en el navegador: vite-plugins/seoPrerender.ts escribe dist/tv/index.html con estas
 * diapositivas ya armadas (TvPantalla, renderizada en el build), el CSS de abajo (flexbox con prefijos, posiciones
 * explícitas) y public/tv/tv.js (ES5), que las pasa, pone la hora, suma las guías de MR System (/api/guias) y recarga
 * cada 3 horas. Control remoto o teclado: flechas para pasar, OK o espacio para pausar.
 */

const ICONOS_TRAYECTORIA = [Award, Scale, Lightbulb, Terminal, GraduationCap, BookOpen, BookOpen];

const EQUIPO = [
  { nombre: 'Francisco Bottini', rol: 'Abogado asociado', foto: '/team/bottini.webp', bio: 'Experiencia en la Defensoría Oficial Penal. Se especializa en Derecho de Daños (UNT).' },
  { nombre: 'Facundo Casadey', rol: 'Abogado asociado', foto: '/team/casadey.webp', bio: 'Experiencia en Sociedades y Fundaciones.' },
  { nombre: 'Vancis Roda', rol: 'Asesor y perito de parte', foto: '/team/vancis.webp', bio: 'Evidencia informática y peritajes técnicos para la prueba digital.' },
];

const demora = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms`, WebkitAnimationDelay: `${ms}ms` });

function Qr({ texto }: { texto: string }) {
  const { data, size } = encode(texto, { ecc: 'M', border: 1 });
  const d = data.flatMap((fila, y) => fila.map((v, x) => (v ? `M${x} ${y}h1v1h-1z` : ''))).join('');
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="tv-qr" shapeRendering="crispEdges" aria-label="Código QR">
      <rect width={size} height={size} fill="#fff" />
      <path d={d} fill="#01101e" />
    </svg>
  );
}

function Diapo({ id, children }: { id: string; children: ReactNode }) {
  // La portada ya sale visible desde el HTML: si tv.js no llegara a correr, el televisor muestra al menos eso.
  return (
    <section className={id === 'portada' ? 'tv-diapo tv-activa' : 'tv-diapo'} data-id={id}>
      <div className="tv-col">{children}</div>
    </section>
  );
}

function Rotulo({ children }: { children: ReactNode }) {
  return <p className="tv-rotulo tv-entra">{children}</p>;
}

function Titulo({ children }: { children: ReactNode }) {
  return <h2 className="tv-titulo tv-entra" style={demora(120)}>{children}</h2>;
}

/** Todas las diapositivas, ya armadas. Es lo que se renderiza en el build para dist/tv/index.html. */
export function TvPantalla() {
  const guias = guiasPublicadas().slice(0, 6).map((g) => ({ titulo: g.titulo, bajada: g.resumen }));
  const medios = multimedia.interviews.filter((m) => m.image).slice(0, 6);
  const wa = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent('Hola, los vi en la oficina del estudio.')}`;

  return (
    <main className="tv-pantalla tv-en-portada" id="tv">
      <div className="tv-fondo" />

      <header className="tv-cabecera">
        <img src={logoBlanco} alt="" className="tv-logo-chico" />
        <div className="tv-derecha">
          <span className="tv-pausa">En pausa</span>
          <span className="tv-hora" id="tv-hora" />
        </div>
      </header>

      <Diapo id="portada">
        <div className="tv-centrado">
          <img src={logoBlanco} alt="Estudio Jurídico Marco Rossi" className="tv-logo-grande tv-entra" />
          <p className="tv-lema tv-entra" style={demora(120)}>Abogados en Tucumán · Derecho y tecnología</p>
          <div className="tv-chips tv-entra" style={demora(280)}>
            {areas.map((a) => <span key={a.slug} className="tv-chip">{a.title}</span>)}
          </div>
        </div>
      </Diapo>

      <Diapo id="marco">
        <div className="tv-fila tv-medio">
          <div className="tv-foto-col tv-entra"><img src="/team/marco.webp" alt="Marco Rossi" className="tv-retrato" /></div>
          <div className="tv-flex1 tv-pl">
            <Rotulo>Director del estudio</Rotulo>
            <Titulo>Dr. Marco Rossi</Titulo>
            <ul className="tv-lista">
              {credentials.map((c, i) => {
                const Icono = ICONOS_TRAYECTORIA[i] ?? Award;
                return (
                  <li key={c.text} className="tv-item tv-entra" style={demora(300 + i * 140)}>
                    <span className="tv-icono"><Icono className="tv-svg" /></span>
                    <span className="tv-flex1">{c.text}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </Diapo>

      <Diapo id="socio">
        <div className="tv-fila tv-medio">
          <div className="tv-flex1 tv-pr">
            <Rotulo>Socio</Rotulo>
            <Titulo>Dr. Facundo Castillo</Titulo>
            <p className="tv-acento tv-entra" style={demora(280)}>Derecho Laboral · Litigación contra ART</p>
            <p className="tv-parrafo tv-entra" style={demora(440)}>
              Litigación estratégica en el fuero laboral. Conduce la gestión de expedientes y la defensa de trabajadores y empresas.
            </p>
            <img src="/team/castillo/logo-blanco.webp" alt="" className="tv-logo-socio tv-entra" style={demora(440)} />
          </div>
          <div className="tv-foto-col tv-entra"><img src="/team/facundo.webp" alt="Facundo Castillo" className="tv-retrato" /></div>
        </div>
      </Diapo>

      <Diapo id="equipo">
        <Rotulo>El equipo</Rotulo>
        <Titulo>Asociados y peritos</Titulo>
        <div className="tv-grilla tv-mt6">
          {EQUIPO.map((m, i) => (
            <div key={m.nombre} className="tv-tarjeta tv-c3 tv-entra" style={demora(300 + i * 180)}>
              <img src={m.foto} alt={m.nombre} className="tv-avatar" />
              <p className="tv-nombre">{m.nombre}</p>
              <p className="tv-rol">{m.rol}</p>
              <p className="tv-texto">{m.bio}</p>
            </div>
          ))}
        </div>
      </Diapo>

      <Diapo id="areas">
        <Rotulo>Qué hacemos</Rotulo>
        <Titulo>Áreas de práctica</Titulo>
        <div className="tv-grilla tv-mt5">
          {areas.slice(0, 6).map((a, i) => (
            <div key={a.slug} className="tv-tarjeta tv-c3 tv-entra" style={demora(250 + i * 120)}>
              <p className="tv-subtitulo">{a.title}</p>
              <p className="tv-texto tv-corta3">{a.summary}</p>
            </div>
          ))}
        </div>
        {areas.length > 6 && (
          <p className="tv-nota tv-entra" style={demora(1100)}>Y también: {areas.slice(6).map((a) => a.title).join(' · ')}</p>
        )}
      </Diapo>

      <Diapo id="guias">
        <Rotulo>Gratis en marcorossi.com.ar/guias</Rotulo>
        <Titulo>Guías prácticas</Titulo>
        <div className="tv-grilla tv-mt5" id="tv-guias">
          {guias.map((g, i) => (
            <div key={g.titulo} className="tv-tarjeta tv-c3 tv-entra" data-titulo={g.titulo} style={demora(250 + i * 120)}>
              <p className="tv-subtitulo tv-corta3">{g.titulo}</p>
              <p className="tv-texto tv-corta4">{g.bajada}</p>
            </div>
          ))}
        </div>
      </Diapo>

      <Diapo id="libros">
        <Rotulo>Publicaciones</Rotulo>
        <Titulo>Libros publicados</Titulo>
        <div className="tv-grilla tv-mt5">
          {books.map((b, i) => (
            <div key={b.title} className="tv-c4 tv-entra" style={demora(300 + i * 160)}>
              <img src={b.image} alt={b.title} className="tv-libro" />
              <p className="tv-libro-titulo tv-corta2">{b.title}</p>
              <p className="tv-libro-dato">{b.publisher} · {b.year}</p>
            </div>
          ))}
        </div>
      </Diapo>

      <Diapo id="medios">
        <Rotulo>En los medios</Rotulo>
        <Titulo>Entrevistas y conferencias</Titulo>
        <div className="tv-grilla tv-mt5">
          {medios.map((m, i) => (
            <div key={m.title} className="tv-medio-tarjeta tv-c3 tv-entra" style={demora(250 + i * 120)}>
              <img src={m.image} alt="" className="tv-medio-img" />
              <div className="tv-medio-cuerpo">
                <p className="tv-rol">{m.source}</p>
                <p className="tv-medio-titulo tv-corta2">{m.shortTitle ?? m.title}</p>
              </div>
            </div>
          ))}
        </div>
      </Diapo>

      <Diapo id="herramientas">
        <Rotulo>Gratis y sin registrarse</Rotulo>
        <Titulo>Herramientas del estudio</Titulo>
        <div className="tv-grilla tv-mt6">
          <div className="tv-tarjeta tv-c2 tv-entra" style={demora(280)}>
            <span className="tv-icono tv-icono-grande"><Stamp className="tv-svg-grande" /></span>
            <p className="tv-herr-titulo">Sellá tu prueba</p>
            <p className="tv-herr-texto">Chats, fotos, videos y páginas web con sello de tiempo e informe PDF verificable, para que la prueba digital no se discuta.</p>
          </div>
          <div className="tv-tarjeta tv-c2 tv-entra" style={demora(440)}>
            <span className="tv-icono tv-icono-grande"><Calculator className="tv-svg-grande" /></span>
            <p className="tv-herr-titulo">Calculadora de despido</p>
            <p className="tv-herr-texto">Indemnización con la reforma laboral, rubro por rubro: antigüedad, preaviso, integración, vacaciones y aguinaldo.</p>
          </div>
        </div>
        <p className="tv-nota tv-negrita tv-entra" style={demora(900)}>marcorossi.com.ar/herramientas</p>
      </Diapo>

      <Diapo id="opinar">
        <div className="tv-fila tv-medio">
          <div className="tv-flex1">
            <Rotulo>Tu opinión nos importa</Rotulo>
            <Titulo>¿Cómo te atendimos?</Titulo>
            <p className="tv-parrafo tv-entra" style={demora(280)}>
              Escaneá el código y contanos en un minuto cómo te fue en la consulta. Nos ayuda a mejorar y a que otras personas nos encuentren.
            </p>
            <p className="tv-web tv-entra" style={demora(440)}>marcorossi.com.ar/opinar</p>
          </div>
          <div className="tv-qr-col tv-entra" style={demora(280)}>
            <div className="tv-qr-marco"><Qr texto="https://www.marcorossi.com.ar/opinar?desde=presencial" /></div>
            <p className="tv-qr-texto">Escaneá y opiná</p>
          </div>
        </div>
      </Diapo>

      <Diapo id="contacto">
        <div className="tv-fila tv-medio">
          <div className="tv-flex1">
            <Rotulo>Hablemos</Rotulo>
            <Titulo>Diagnóstico inicial sin cargo</Titulo>
            <ul className="tv-lista tv-contacto">
              <li className="tv-item tv-entra" style={demora(280)}><span className="tv-icono"><MapPin className="tv-svg" /></span><span className="tv-flex1">{OFICINA.calle}, {OFICINA.unidad} · {OFICINA.ciudad}</span></li>
              <li className="tv-item tv-entra" style={demora(440)}><span className="tv-icono"><Clock className="tv-svg" /></span><span className="tv-flex1">{OFICINA.horario}</span></li>
              <li className="tv-item tv-entra" style={demora(600)}><span className="tv-icono"><MessageCircle className="tv-svg" /></span><span className="tv-flex1">WhatsApp +54 9 381 300-7791</span></li>
            </ul>
            <p className="tv-web tv-entra" style={demora(600)}>www.marcorossi.com.ar</p>
          </div>
          <div className="tv-qr-col tv-entra" style={demora(280)}>
            <div className="tv-qr-marco"><Qr texto={wa} /></div>
            <p className="tv-qr-texto">Escaneá y escribinos</p>
          </div>
        </div>
      </Diapo>

      <footer className="tv-pie">
        <div className="tv-barras" id="tv-barras" />
      </footer>
    </main>
  );
}

/** Para la SPA (navegación interna o `npm run dev`): las mismas diapositivas con el mismo tv.js. */
export default function Tv() {
  usePageMeta(pagesMeta.tv);
  useEffect(() => {
    const s = document.createElement('script');
    s.src = '/tv/tv.js';
    document.body.appendChild(s);
    return () => s.remove();
  }, []);
  return (
    <>
      <style>{TV_CSS}</style>
      <TvPantalla />
    </>
  );
}

// CSS para el Chromium viejo del televisor: flexbox con prefijos -webkit-, posiciones con top/left/right/bottom,
// márgenes en lugar de gap, alturas fijas en lugar de aspect-ratio. Todo en vw/vh para que escale a la pantalla.
export const TV_CSS = `
html, body { margin: 0; padding: 0; height: 100%; background: #01101e; }
.tv-pantalla, .tv-pantalla * { -webkit-box-sizing: border-box; box-sizing: border-box; }
.tv-pantalla { position: fixed; top: 0; left: 0; right: 0; bottom: 0; width: 100%; height: 100%; overflow: hidden; background: #01101e; color: #fff; font-family: 'Montserrat Variable', Montserrat, 'Helvetica Neue', Arial, sans-serif; cursor: none; }
.tv-pantalla p, .tv-pantalla h2, .tv-pantalla ul { margin: 0; padding: 0; }
.tv-pantalla ul { list-style: none; }
.tv-fondo { position: absolute; top: -10%; left: -10%; right: -10%; bottom: -10%; background-color: #01101e;
  background-image: radial-gradient(ellipse at 15% 20%, rgba(102,172,204,0.20) 0%, rgba(102,172,204,0) 45%), radial-gradient(ellipse at 85% 80%, rgba(63,127,203,0.18) 0%, rgba(63,127,203,0) 45%), linear-gradient(160deg, #01101e 0%, #0a1f3d 60%, #01101e 100%);
  -webkit-animation: tv-deriva 40s ease-in-out infinite alternate; animation: tv-deriva 40s ease-in-out infinite alternate; }
@-webkit-keyframes tv-deriva { from { -webkit-transform: translate(-2%, -1%) scale(1); } to { -webkit-transform: translate(2%, 1%) scale(1.06); } }
@keyframes tv-deriva { from { transform: translate(-2%, -1%) scale(1); } to { transform: translate(2%, 1%) scale(1.06); } }

.tv-cabecera { position: absolute; top: 0; left: 0; right: 0; z-index: 10; padding: 3.2vh 4vw 0; display: -webkit-box; display: -webkit-flex; display: flex; -webkit-box-align: center; -webkit-align-items: center; align-items: center; -webkit-box-pack: justify; -webkit-justify-content: space-between; justify-content: space-between; }
.tv-logo-chico { height: 4.6vh; width: auto; opacity: 0.9; -webkit-transition: opacity 0.7s; transition: opacity 0.7s; }
.tv-en-portada .tv-logo-chico { opacity: 0; }
.tv-derecha { font-size: 1.3vw; font-weight: 700; color: rgba(255,255,255,0.7); }
.tv-pausa { display: none; margin-right: 1.4vw; border-radius: 999px; background: rgba(255,255,255,0.1); padding: 0.3vh 1vw; font-size: 1vw; text-transform: uppercase; letter-spacing: 0.1em; }
.tv-pausada .tv-pausa { display: inline-block; }

/* Solo display: con opacity, visibility o animaciones de entrada, el navegador del televisor dejaba la diapositiva
   nueva en blanco (todo azul) desde la segunda. Lo único animado es un fundido del contenido, que si no corre
   igual deja todo visible. */
.tv-diapo { position: absolute; top: 0; left: 0; right: 0; bottom: 0; padding: 11vh 6vw 10vh; display: none; }
.tv-diapo.tv-activa { display: block; -webkit-animation: tv-funde 0.6s ease-out; animation: tv-funde 0.6s ease-out; }
@-webkit-keyframes tv-funde { from { opacity: 0.2; } to { opacity: 1; } }
@keyframes tv-funde { from { opacity: 0.2; } to { opacity: 1; } }
.tv-col { height: 100%; display: -webkit-box; display: -webkit-flex; display: flex; -webkit-box-orient: vertical; -webkit-flex-direction: column; flex-direction: column; -webkit-box-pack: center; -webkit-justify-content: center; justify-content: center; }
.tv-centrado { text-align: center; display: -webkit-box; display: -webkit-flex; display: flex; -webkit-box-orient: vertical; -webkit-flex-direction: column; flex-direction: column; -webkit-box-align: center; -webkit-align-items: center; align-items: center; }
.tv-fila { display: -webkit-box; display: -webkit-flex; display: flex; width: 100%; }
.tv-medio { -webkit-box-align: center; -webkit-align-items: center; align-items: center; }
.tv-flex1 { -webkit-box-flex: 1; -webkit-flex: 1 1 0%; flex: 1 1 0%; min-width: 0; }
.tv-pl { padding-left: 5vw; } .tv-pr { padding-right: 5vw; }
.tv-grilla { display: -webkit-box; display: -webkit-flex; display: flex; -webkit-flex-wrap: wrap; flex-wrap: wrap; margin: 0 -1%; }
.tv-c2 { width: 47.6%; margin: 0 1.2% 2.4vh; }
.tv-c3 { width: 31.3%; margin: 0 1% 2.4vh; }
.tv-c4 { width: 23%; margin: 0 1% 2vh; }
.tv-mt5 { margin-top: 5vh; } .tv-mt6 { margin-top: 6vh; }


.tv-logo-grande { width: 34vw; max-width: 640px; height: auto; }
.tv-lema { margin-top: 4vh !important; font-size: 2.2vw; font-weight: 600; color: rgba(255,255,255,0.8); }
.tv-chips { margin-top: 6vh !important; max-width: 80vw; text-align: center; }
.tv-chip { display: inline-block; margin: 0.5vw; border: 1px solid rgba(255,255,255,0.18); background: rgba(255,255,255,0.06); border-radius: 999px; padding: 1.1vh 1.6vw; font-size: 1.45vw; font-weight: 700; color: rgba(255,255,255,0.9); }

.tv-rotulo { font-size: 1.15vw; font-weight: 800; letter-spacing: 0.22em; text-transform: uppercase; color: #66accc; }
.tv-titulo { margin-top: 1.2vh !important; font-size: 4.2vw; font-weight: 900; line-height: 1.05; letter-spacing: -0.02em; }
.tv-foto-col { width: 36%; -webkit-flex-shrink: 0; flex-shrink: 0; }
.tv-retrato { display: block; width: 100%; height: 66vh; object-fit: cover; border-radius: 2.4vw; box-shadow: 0 2vw 5vw rgba(0,0,0,0.5), 0 0 6vw rgba(102,172,204,0.25); }
.tv-lista { margin-top: 4vh !important; }
.tv-item { display: -webkit-box; display: -webkit-flex; display: flex; -webkit-box-align: center; -webkit-align-items: center; align-items: center; margin-bottom: 1.8vh; font-size: 1.55vw; line-height: 1.35; color: rgba(255,255,255,0.9); }
.tv-contacto .tv-item { font-size: 1.8vw; margin-bottom: 2.6vh; }
.tv-icono { display: -webkit-inline-box; display: -webkit-inline-flex; display: inline-flex; -webkit-flex-shrink: 0; flex-shrink: 0; -webkit-box-align: center; -webkit-align-items: center; align-items: center; -webkit-box-pack: center; -webkit-justify-content: center; justify-content: center; width: 3.2vw; height: 3.2vw; margin-right: 1.2vw; border-radius: 0.9vw; background: rgba(102,172,204,0.15); color: #66accc; }
.tv-svg { width: 1.5vw; height: 1.5vw; }
.tv-icono-grande { width: 5.4vw; height: 5.4vw; border-radius: 1.4vw; margin-right: 0; }
.tv-svg-grande { width: 2.6vw; height: 2.6vw; }
.tv-acento { margin-top: 2vh !important; font-size: 2vw; font-weight: 700; color: #66accc; }
.tv-parrafo { margin-top: 4vh !important; max-width: 46vw; font-size: 1.8vw; line-height: 1.6; color: rgba(255,255,255,0.8); }
.tv-logo-socio { display: block; margin-top: 6vh; height: 7vh; width: auto; opacity: 0.8; }

.tv-tarjeta { border-radius: 1.6vw; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1); padding: 2vw; }
.tv-avatar { display: block; width: 9vw; height: 9vw; border-radius: 1.4vw; object-fit: cover; }
.tv-nombre { margin-top: 2.4vh !important; font-size: 2vw; font-weight: 800; line-height: 1.15; }
.tv-rol { margin-top: 0.6vh !important; font-size: 1.1vw; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #66accc; }
.tv-texto { margin-top: 1.6vh !important; font-size: 1.3vw; line-height: 1.55; color: rgba(255,255,255,0.75); }
.tv-subtitulo { font-size: 1.75vw; font-weight: 800; line-height: 1.25; }
.tv-nota { margin-top: 3vh !important; font-size: 1.4vw; color: rgba(255,255,255,0.6); }
.tv-negrita { font-size: 1.6vw; font-weight: 700; color: rgba(255,255,255,0.7); }
.tv-corta2, .tv-corta3, .tv-corta4 { display: -webkit-box; -webkit-box-orient: vertical; overflow: hidden; }
.tv-corta2 { -webkit-line-clamp: 2; } .tv-corta3 { -webkit-line-clamp: 3; } .tv-corta4 { -webkit-line-clamp: 4; }

.tv-libro { display: block; margin: 0 auto; height: 42vh; width: auto; max-width: 100%; border-radius: 1vw; box-shadow: 0 2vw 4vw rgba(0,0,0,0.5); }
.tv-libro-titulo { margin-top: 2vh !important; font-size: 1.3vw; font-weight: 700; line-height: 1.3; }
.tv-libro-dato { margin-top: 0.6vh !important; font-size: 1.05vw; color: rgba(255,255,255,0.6); }

.tv-medio-tarjeta { overflow: hidden; border-radius: 1.4vw; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1); }
.tv-medio-img { display: block; width: 100%; height: 16vh; object-fit: cover; }
.tv-medio-cuerpo { padding: 1.2vw; }
.tv-medio-titulo { margin-top: 0.6vh !important; font-size: 1.3vw; font-weight: 700; line-height: 1.3; }

.tv-herr-titulo { margin-top: 3vh !important; font-size: 2.6vw; font-weight: 800; }
.tv-herr-texto { margin-top: 2vh !important; font-size: 1.55vw; line-height: 1.55; color: rgba(255,255,255,0.75); }

.tv-web { margin-top: 6vh !important; font-size: 2.4vw; font-weight: 800; color: #66accc; }
.tv-qr-col { margin-left: 6vw; text-align: center; }
.tv-qr-marco { display: inline-block; border-radius: 1.6vw; background: #fff; padding: 1.2vw; }
.tv-qr { display: block; width: 22vw; height: 22vw; }
.tv-qr-texto { margin-top: 2.4vh !important; font-size: 1.4vw; font-weight: 700; color: rgba(255,255,255,0.8); }

.tv-pie { position: absolute; left: 0; right: 0; bottom: 0; z-index: 10; padding: 0 4vw 3.4vh; }
.tv-barras { display: -webkit-box; display: -webkit-flex; display: flex; }
.tv-barra { -webkit-box-flex: 1; -webkit-flex: 1 1 0%; flex: 1 1 0%; height: 0.5vh; min-height: 3px; margin: 0 0.3vw; overflow: hidden; border-radius: 999px; background: rgba(255,255,255,0.15); }
.tv-barra span { display: block; height: 100%; width: 0; background: #66accc; }
.tv-barra.tv-vista span { width: 100%; background: rgba(255,255,255,0.6); }
`;
