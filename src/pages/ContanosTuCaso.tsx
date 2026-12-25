import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Lock, MessageCircle, Mic, Send, Square, Trash2, X } from 'lucide-react';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import { usePageMeta } from '@/hooks/usePageMeta';
import { MAX_SEGUNDOS, useGrabadora } from '@/hooks/useGrabadora';
import { pagesMeta } from '@/data/seo';
import { contarUso } from '@/lib/uso';
import { trackEvento } from '@/lib/analytics';
import { obtenerAtribucion } from '@/lib/atribucion';
import { whatsappUrl } from '@/lib/whatsapp';

// /contanos-tu-caso: recepción conversacional (19/12/2026). Desde el 25/12/2026 primero pide nombre y WhatsApp, así
// ningún mensaje ni audio llega sin saber de quién es; después la persona cuenta el caso por escrito o por audio. El
// audio se pasa a texto y se revisa antes de enviarlo. Al final confirma su número mandando un código por WhatsApp.
// La IA del estudio (api/recepcion.ts → MR System) pregunta lo que falta. La conversación se guarda en esta pestaña.

type Mensaje = { role: 'user' | 'assistant'; content: string };
type Persona = { nombre: string; token: string; codigo: string };

const CLAVE = 'recepcion-conversacion-2';
const saludo = (nombre: string): Mensaje => ({
  role: 'assistant',
  content: `Hola, ${nombre.split(' ')[0]}. Soy la recepción del Estudio Jurídico Marco Rossi. Contame con tus palabras qué te pasó, por escrito o con un audio.`,
});
const reloj = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const CAMPO = 'w-full px-5 py-4 bg-foreground/5 border-2 border-foreground/10 rounded-2xl text-foreground placeholder:text-foreground/30 focus:outline-none focus:border-accent/40 font-medium';

async function llamar(cuerpo: unknown) {
  const r = await fetch('/api/recepcion', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j?.ok) throw Object.assign(new Error(j?.error || 'No pudimos responder. Probá de nuevo.'), { status: r.status });
  return j;
}

function Datos({ alEmpezar }: { alEmpezar: (p: Persona) => void }) {
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [acepta, setAcepta] = useState(false);
  const [trampa, setTrampa] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  async function empezar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setError('');
    setEnviando(true);
    try {
      const j = await llamar({ accion: 'inicio', nombre, telefono, acepta, website: trampa, atribucion: obtenerAtribucion() });
      contarUso('recepcion', 'datos');
      alEmpezar({ nombre: nombre.trim(), token: j.token, codigo: j.codigo });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos empezar.');
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={empezar} className="mt-8 rounded-[2rem] border border-foreground/10 bg-card shadow-strong p-6 sm:p-8 space-y-5">
      <div>
        <label htmlFor="rec-nombre" className="block mb-2 text-sm font-bold text-foreground">Nombre y apellido</label>
        <input id="rec-nombre" required minLength={2} maxLength={120} autoComplete="name" value={nombre} onChange={(e) => setNombre(e.target.value)} className={CAMPO} />
      </div>
      <div>
        <label htmlFor="rec-telefono" className="block mb-2 text-sm font-bold text-foreground">WhatsApp, con código de área</label>
        <input id="rec-telefono" required type="tel" inputMode="tel" maxLength={40} autoComplete="tel" placeholder="381 555 1234" value={telefono} onChange={(e) => setTelefono(e.target.value)} className={CAMPO} />
        <p className="mt-2 text-xs text-foreground/55 font-medium">Es para que un abogado del estudio te responda.</p>
      </div>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={trampa} onChange={(e) => setTrampa(e.target.value)} className="hidden" />
      <label className="flex items-start gap-3 text-sm text-foreground/75 font-medium leading-relaxed cursor-pointer">
        <input type="checkbox" required checked={acepta} onChange={(e) => setAcepta(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-accent" />
        <span>
          Acepto que el estudio reciba lo que cuente, por escrito o por audio, para evaluar mi caso. Los audios se borran a
          los 30 días si no paso a ser cliente. Más detalles en la{' '}
          <Link to="/privacidad" target="_blank" className="text-accent font-bold hover:underline">política de privacidad</Link>.
        </span>
      </label>
      {error && <p role="alert" className="text-sm font-bold text-red-600">{error}</p>}
      <button type="submit" disabled={enviando} className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-foreground text-background px-6 py-4 font-bold hover:bg-accent hover:text-white transition-colors disabled:opacity-50">
        {enviando && <Loader2 size={18} className="animate-spin" aria-hidden="true" />} Contar mi caso
      </button>
    </form>
  );
}

function Conversacion({ persona, inicial, alCambiar, alVencer }: {
  persona: Persona;
  inicial: { mensajes: Mensaje[]; completo: boolean };
  alCambiar: (e: { mensajes: Mensaje[]; completo: boolean }) => void;
  alVencer: (mensaje: string) => void;
}) {
  const [mensajes, setMensajes] = useState<Mensaje[]>(inicial.mensajes);
  const [completo, setCompleto] = useState(inicial.completo);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [transcribiendo, setTranscribiendo] = useState(false);
  const [conAudio, setConAudio] = useState(false);
  const [error, setError] = useState('');
  const caja = useRef<HTMLDivElement>(null);
  const grabadora = useGrabadora((audio) => void transcribir(audio), setError);

  useEffect(() => {
    alCambiar({ mensajes, completo });
    // Se desplaza la conversación, no la página.
    caja.current?.scrollTo({ top: caja.current.scrollHeight, behavior: 'smooth' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mensajes, completo, enviando]);

  async function transcribir(audio: Blob) {
    setError('');
    setTranscribiendo(true);
    try {
      const r = await fetch('/api/recepcion/audio', { method: 'POST', headers: { 'Content-Type': audio.type, 'x-recepcion': persona.token }, body: audio });
      const j = await r.json().catch(() => ({}));
      if (r.status === 401) return alVencer(j?.error);
      if (!r.ok || !j?.ok) throw new Error(j?.error || 'No pudimos procesar el audio. Probá de nuevo o contalo por escrito.');
      setTexto((previo) => [previo.trim(), j.texto].filter(Boolean).join('\n').slice(0, 4000));
      setConAudio(true);
      contarUso('recepcion', 'audio');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos procesar el audio.');
    } finally {
      setTranscribiendo(false);
    }
  }

  function descartarAudio() {
    setTexto('');
    setConAudio(false);
    void llamar({ accion: 'descartar_audio', token: persona.token }).catch(() => undefined);
  }

  async function enviar(e?: FormEvent) {
    e?.preventDefault();
    const t = texto.trim();
    if (!t || enviando || transcribiendo || grabadora.estado !== 'quieta') return;
    const previos = mensajes;
    const nuevos: Mensaje[] = [...previos, { role: 'user', content: t }];
    setMensajes(nuevos);
    setTexto('');
    setError('');
    setEnviando(true);
    if (nuevos.filter((m) => m.role === 'user').length === 1) {
      contarUso('recepcion', 'inicio');
      trackEvento('recepcion_inicio', 'web');
    }
    try {
      // El saludo inicial no viaja: lo pone la página.
      const j = await llamar({ token: persona.token, mensajes: nuevos.slice(1), con_audio: conAudio, atribucion: obtenerAtribucion() });
      setConAudio(false);
      setMensajes([...nuevos, { role: 'assistant', content: j.respuesta }]);
      if (j.completo) {
        setCompleto(true);
        trackEvento('recepcion_completa', 'web');
      }
    } catch (err) {
      if ((err as { status?: number }).status === 401) return alVencer((err as Error).message);
      // Vuelve a quedar escrito, listo para reintentar.
      setMensajes(previos);
      setTexto(t);
      setError(err instanceof Error ? err.message : 'No pudimos responder.');
    } finally {
      setEnviando(false);
    }
  }

  const grabando = grabadora.estado === 'grabando';
  return (
    <>
      <div className="mt-8 rounded-[2rem] border border-foreground/10 bg-card shadow-strong overflow-hidden" data-clarity-mask="true">
        <div ref={caja} className="max-h-[60vh] min-h-[280px] overflow-y-auto p-5 sm:p-7 flex flex-col gap-3" aria-live="polite">
          {mensajes.map((m, i) => (
            <div
              key={i}
              className={`max-w-[85%] whitespace-pre-line break-words rounded-2xl px-4 py-3 text-[15px] leading-relaxed font-medium ${m.role === 'user'
                ? 'self-end bg-foreground text-background rounded-br-md'
                : 'self-start bg-foreground/[0.06] text-foreground rounded-bl-md'}`}
            >
              {m.content}
            </div>
          ))}
          {enviando && (
            <div className="self-start flex items-center gap-2 rounded-2xl bg-foreground/[0.06] px-4 py-3 text-sm text-foreground/60">
              <Loader2 size={16} className="animate-spin" aria-hidden="true" /> Escribiendo…
            </div>
          )}
        </div>

        {completo ? (
          <div className="border-t border-foreground/10 p-5 sm:p-6 space-y-4">
            <p className="font-bold text-foreground">Listo, {persona.nombre.split(' ')[0]}: ya tenemos tu consulta.</p>
            <p className="text-sm text-foreground/75 font-medium leading-relaxed">
              Falta un paso: confirmá que el WhatsApp es tuyo. Se abre un mensaje ya escrito con tu código{' '}
              <strong className="text-foreground">{persona.codigo}</strong>; mandalo desde el número que nos dejaste.
            </p>
            <a
              href={whatsappUrl(`Hola, soy ${persona.nombre}. Confirmo mi consulta de la web. Código ${persona.codigo}.`)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => contarUso('recepcion', 'confirmar')}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-foreground text-background px-6 py-4 font-bold hover:bg-accent hover:text-white transition-colors"
            >
              <MessageCircle size={18} aria-hidden="true" /> Confirmar por WhatsApp
            </a>
          </div>
        ) : grabando || grabadora.estado === 'pidiendo' ? (
          <div className="border-t border-foreground/10 p-4 flex items-center gap-3">
            <button type="button" onClick={grabadora.cancelar} aria-label="Cancelar la grabación" className="shrink-0 h-12 w-12 inline-flex items-center justify-center rounded-2xl border-2 border-foreground/10 text-foreground/70 hover:text-foreground">
              <X size={18} aria-hidden="true" />
            </button>
            <p className="flex-1 min-w-0 flex items-center gap-2 text-sm font-bold text-foreground tabular-nums" role="status">
              <span className="shrink-0 h-2.5 w-2.5 rounded-full bg-red-600 motion-safe:animate-pulse" aria-hidden="true" />
              {grabando ? <><span className="sr-only">Grabando</span><span aria-hidden="true" className="whitespace-nowrap">{reloj(grabadora.segundos)} / {reloj(MAX_SEGUNDOS)}</span></> : 'Esperando el permiso del micrófono…'}
            </p>
            <button type="button" onClick={grabadora.cortar} disabled={!grabando} className="shrink-0 h-12 px-4 inline-flex items-center gap-2 rounded-2xl bg-foreground text-background font-bold hover:bg-accent hover:text-white transition-colors disabled:opacity-40">
              <Square size={15} fill="currentColor" aria-hidden="true" /> Terminar
            </button>
          </div>
        ) : transcribiendo ? (
          <p className="border-t border-foreground/10 p-6 flex items-center gap-2 text-sm font-bold text-foreground/70" role="status">
            <Loader2 size={16} className="animate-spin" aria-hidden="true" /> Pasando tu audio a texto…
          </p>
        ) : (
          <form onSubmit={enviar} className="border-t border-foreground/10 p-3 sm:p-4">
            {conAudio && (
              <div className="mb-2 flex items-center justify-between gap-3 px-1 text-sm font-medium text-foreground/70">
                <span>Esto dijiste. Corregí lo que haga falta y envialo.</span>
                <button type="button" onClick={descartarAudio} className="shrink-0 inline-flex items-center gap-1.5 py-1 font-bold text-foreground/70 hover:text-foreground">
                  <Trash2 size={14} aria-hidden="true" /> Descartar
                </button>
              </div>
            )}
            <div className="flex items-end gap-2">
              <label htmlFor="rec-texto" className="sr-only">Tu mensaje</label>
              <textarea
                id="rec-texto"
                rows={conAudio ? 7 : 2}
                maxLength={4000}
                value={texto}
                disabled={enviando}
                onChange={(e) => setTexto(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !conAudio) { e.preventDefault(); void enviar(); } }}
                placeholder="Escribí acá…"
                className="flex-1 min-w-0 resize-none rounded-2xl bg-foreground/5 border-2 border-foreground/10 px-4 py-3 text-foreground placeholder:text-foreground/30 focus:outline-none focus:border-accent/40 font-medium"
              />
              {grabadora.disponible && !conAudio && !texto.trim() && (
                <button type="button" onClick={() => { setError(''); void grabadora.grabar(); }} disabled={enviando} className="shrink-0 h-12 px-4 inline-flex items-center gap-2 rounded-2xl bg-accent text-white font-bold hover:opacity-90 disabled:opacity-40">
                  <Mic size={18} aria-hidden="true" /> Audio
                </button>
              )}
              {(!grabadora.disponible || conAudio || !!texto.trim()) && (
                <button type="submit" disabled={enviando || !texto.trim()} aria-label="Enviar" className="shrink-0 h-12 w-12 inline-flex items-center justify-center rounded-2xl bg-foreground text-background hover:bg-accent hover:text-white transition-colors disabled:opacity-40">
                  <Send size={18} aria-hidden="true" />
                </button>
              )}
            </div>
          </form>
        )}
      </div>
      {error && <p role="alert" className="mt-3 text-sm font-bold text-red-600">{error}</p>}
    </>
  );
}

export default function ContanosTuCaso() {
  usePageMeta(pagesMeta.contanos);
  const [persona, setPersona] = useState<Persona | null>(null);
  const [inicial, setInicial] = useState<{ mensajes: Mensaje[]; completo: boolean }>({ mensajes: [], completo: false });
  const [aviso, setAviso] = useState('');

  useEffect(() => {
    try {
      const g = JSON.parse(sessionStorage.getItem(CLAVE) ?? 'null');
      if (g?.persona?.token && g.persona.nombre && Array.isArray(g.mensajes) && g.mensajes.length) {
        setInicial({ mensajes: g.mensajes, completo: g.completo === true });
        setPersona(g.persona);
      }
    } catch { /* sin conversación previa */ }
    contarUso('recepcion', 'visita');
  }, []);

  function empezar(p: Persona) {
    setAviso('');
    setInicial({ mensajes: [saludo(p.nombre)], completo: false });
    setPersona(p);
  }

  return (
    <>
      <Navigation />
      <main className="pt-28 md:pt-36 pb-20 bg-background">
        <div className="section-container max-w-2xl">
          <h1 className="text-[clamp(2rem,5vw,3rem)] font-black text-foreground leading-[1.1]">Contanos tu caso</h1>
          <p className="mt-4 text-lg text-foreground/75 font-medium leading-relaxed">
            Dejanos tu nombre y tu WhatsApp, y contanos qué pasó por escrito o con un audio. Te hacemos un par de preguntas y
            un abogado del estudio te responde. La primera orientación es sin cargo.
          </p>
          {aviso && <p role="alert" className="mt-6 text-sm font-bold text-red-600">{aviso}</p>}

          {persona ? (
            <Conversacion
              key={persona.token}
              persona={persona}
              inicial={inicial}
              alCambiar={(e) => { try { sessionStorage.setItem(CLAVE, JSON.stringify({ persona, ...e })); } catch { /* modo privado */ } }}
              alVencer={(m) => { try { sessionStorage.removeItem(CLAVE); } catch { /* modo privado */ } setAviso(m || 'Dejá tus datos de nuevo para seguir.'); setPersona(null); }}
            />
          ) : <Datos alEmpezar={empezar} />}

          <p className="mt-4 flex items-start gap-2 text-xs text-foreground/55 font-medium leading-relaxed">
            <Lock size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
            Te responde un asistente con inteligencia artificial del estudio: ordena tu consulta, no da asesoramiento.
            Un abogado la lee antes de contactarte. Lo que cuentes queda reservado al estudio.
          </p>
        </div>
      </main>
      <Footer />
    </>
  );
}
