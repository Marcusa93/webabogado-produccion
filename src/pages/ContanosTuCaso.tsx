import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Loader2, Lock, Send } from 'lucide-react';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import { usePageMeta } from '@/hooks/usePageMeta';
import { pagesMeta } from '@/data/seo';
import { contarUso } from '@/lib/uso';
import { trackEvento } from '@/lib/analytics';
import { obtenerAtribucion } from '@/lib/atribucion';

// /contanos-tu-caso (19/12/2026): recepción conversacional. La IA del estudio (api/recepcion.ts → MR System, function
// agentes) escucha el caso, pregunta de a una cosa y pide nombre y WhatsApp; al completar, la consulta queda cargada
// en MR System y Marco recibe el aviso. La conversación se guarda solo en esta pestaña (sessionStorage).

type Mensaje = { role: 'user' | 'assistant'; content: string };

const SALUDO: Mensaje = {
  role: 'assistant',
  content: 'Hola, soy la recepción del Estudio Jurídico Marco Rossi. Contame con tus palabras qué te pasó y vemos cómo te podemos ayudar.',
};
const CLAVE = 'recepcion-conversacion';

export default function ContanosTuCaso() {
  usePageMeta(pagesMeta.contanos);
  const [mensajes, setMensajes] = useState<Mensaje[]>([SALUDO]);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [completo, setCompleto] = useState(false);
  const fin = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const guardado = JSON.parse(sessionStorage.getItem(CLAVE) ?? 'null');
      if (Array.isArray(guardado?.mensajes) && guardado.mensajes.length) {
        setMensajes(guardado.mensajes);
        setCompleto(guardado.completo === true);
      }
    } catch { /* sin conversación previa */ }
    contarUso('recepcion', 'visita');
  }, []);

  useEffect(() => {
    try { sessionStorage.setItem(CLAVE, JSON.stringify({ mensajes, completo })); } catch { /* modo privado */ }
    fin.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [mensajes, completo]);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const t = texto.trim();
    if (!t || enviando) return;
    const nuevos: Mensaje[] = [...mensajes, { role: 'user', content: t }];
    setMensajes(nuevos);
    setTexto('');
    setError('');
    setEnviando(true);
    if (nuevos.filter((m) => m.role === 'user').length === 1) {
      contarUso('recepcion', 'inicio');
      trackEvento('recepcion_inicio', 'web');
    }
    try {
      const r = await fetch('/api/recepcion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // El saludo inicial no viaja: lo pone la página.
        body: JSON.stringify({ mensajes: nuevos.slice(1), atribucion: obtenerAtribucion() }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j?.ok) throw new Error(j?.error || 'No pudimos responder. Probá de nuevo.');
      setMensajes([...nuevos, { role: 'assistant', content: j.respuesta }]);
      if (j.completo) {
        setCompleto(true);
        trackEvento('recepcion_completa', 'web');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos responder.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <Navigation />
      <main className="pt-28 md:pt-36 pb-20 bg-background">
        <div className="section-container max-w-2xl">
          <h1 className="text-[clamp(2rem,5vw,3rem)] font-black text-foreground leading-[1.1]">Contanos tu caso</h1>
          <p className="mt-4 text-lg text-foreground/75 font-medium leading-relaxed">
            Escribí como si le contaras a alguien de confianza. Te hacemos un par de preguntas y un abogado del estudio
            te escribe por WhatsApp. La primera orientación es sin cargo.
          </p>

          <div className="mt-8 rounded-[2rem] border border-foreground/10 bg-card shadow-strong overflow-hidden">
            <div className="max-h-[60vh] min-h-[320px] overflow-y-auto p-5 sm:p-7 flex flex-col gap-3" aria-live="polite">
              {mensajes.map((m, i) => (
                <div
                  key={i}
                  className={`max-w-[85%] whitespace-pre-line rounded-2xl px-4 py-3 text-[15px] leading-relaxed font-medium ${m.role === 'user'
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
              <div ref={fin} />
            </div>

            {completo ? (
              <div className="border-t border-foreground/10 p-5 text-sm font-bold text-foreground">
                Listo, ya tenemos tu consulta. Te vamos a escribir por WhatsApp.
              </div>
            ) : (
              <form onSubmit={enviar} className="border-t border-foreground/10 p-3 sm:p-4 flex items-end gap-2">
                <label htmlFor="rec-texto" className="sr-only">Tu mensaje</label>
                <textarea
                  id="rec-texto"
                  rows={2}
                  maxLength={2000}
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void enviar(e as unknown as FormEvent); } }}
                  placeholder="Escribí acá…"
                  className="flex-1 resize-none rounded-2xl bg-foreground/5 border-2 border-foreground/10 px-4 py-3 text-foreground placeholder:text-foreground/30 focus:outline-none focus:border-accent/40 font-medium"
                />
                <button
                  type="submit"
                  disabled={enviando || !texto.trim()}
                  aria-label="Enviar"
                  className="shrink-0 h-12 w-12 inline-flex items-center justify-center rounded-2xl bg-foreground text-background hover:bg-accent hover:text-white transition-colors disabled:opacity-40"
                >
                  <Send size={18} aria-hidden="true" />
                </button>
              </form>
            )}
          </div>

          {error && <p role="alert" className="mt-3 text-sm font-bold text-red-600">{error}</p>}

          <p className="mt-4 flex items-start gap-2 text-xs text-foreground/55 font-medium leading-relaxed">
            <Lock size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
            Te responde un asistente con inteligencia artificial del estudio: ordena tu consulta, no da asesoramiento.
            Un abogado la lee antes de contactarte. Lo que escribas queda reservado al estudio.
          </p>
        </div>
      </main>
      <Footer />
    </>
  );
}
