import { useState } from 'react';
import { Loader2, Mail } from 'lucide-react';
import { contarUso } from '@/lib/uso';

// «Mandame el informe y qué hacer ahora» (07/12/2026): al terminar de sellar, la persona deja su mail y le llega el
// número del informe, el link para verificarlo y los pasos para cuidar la prueba (server/mailInforme.ts). Si selló
// en Bitcoin, también el aviso cuando se confirma el bloque. No viaja el PDF ni nada del contenido. El mail queda en la
// base del estudio (MR System, herramientas_contactos); las novedades, solo con la casilla aparte y sin marcar.

export default function MailInforme({ numero, origen }: { numero: string; origen: string }) {
  const [email, setEmail] = useState('');
  const [novedades, setNovedades] = useState(false);
  const [estado, setEstado] = useState<'listo' | 'enviando' | 'enviado' | 'error'>('listo');
  const [mensaje, setMensaje] = useState('');

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (estado === 'enviando') return;
    setEstado('enviando');
    try {
      const r = await fetch('/api/informes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tipo: 'pedir_mail', numero, email: email.trim(), novedades }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.ok) throw new Error(d.error || 'No pudimos mandar el mail.');
      contarUso('mail_informe', origen);
      setMensaje(
        d.bitcoin
          ? `Listo: te lo mandamos a ${email.trim()}. Cuando se confirme el sello en Bitcoin, te avisamos ahí.`
          : `Listo: te lo mandamos a ${email.trim()}.`,
      );
      setEstado('enviado');
    } catch (err) {
      setMensaje(err instanceof Error ? err.message : 'No pudimos mandar el mail.');
      setEstado('error');
    }
  }

  if (estado === 'enviado') {
    return (
      <p className="flex items-start gap-2 text-sm text-foreground/70 animate-in fade-in duration-300">
        <Mail size={16} className="text-accent shrink-0 mt-0.5" aria-hidden="true" /> {mensaje}
      </p>
    );
  }

  return (
    <form onSubmit={enviar} className="p-4 md:p-5 rounded-[1.25rem] border border-foreground/10 bg-foreground/[0.03] space-y-3">
      <div className="space-y-1">
        <p className="text-sm font-bold text-foreground">Recibí el informe y qué hacer ahora</p>
        <p className="text-xs text-foreground/60 leading-relaxed">
          Te mandamos el número, el link para verificarlo y cuatro pasos para que la prueba siga sirviendo.
        </p>
      </div>
      <div className="flex flex-col sm:flex-row gap-2">
        <label htmlFor="mail-informe" className="sr-only">Tu mail</label>
        <input
          id="mail-informe"
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          maxLength={254}
          placeholder="tu@mail.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="flex-1 min-w-0 px-4 py-2.5 rounded-xl border border-foreground/15 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-accent/40"
        />
        <button
          type="submit"
          disabled={estado === 'enviando'}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-foreground text-background font-black text-xs uppercase tracking-widest disabled:opacity-60"
        >
          {estado === 'enviando' ? <Loader2 size={14} className="animate-spin" /> : <Mail size={14} />}
          Mandámelo
        </button>
      </div>
      <label className="flex items-start gap-2 text-xs text-foreground/70 cursor-pointer">
        <input
          type="checkbox"
          checked={novedades}
          onChange={(e) => setNovedades(e.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 rounded border-foreground/30 accent-[#0a1929]"
        />
        <span>Quiero recibir novedades del estudio sobre prueba digital y mis derechos. Me puedo dar de baja cuando quiera.</span>
      </label>
      {estado === 'error' && <p className="text-xs text-red-600">{mensaje}</p>}
      <p className="text-[11px] text-foreground/50 leading-relaxed">
        Al mandarlo aceptás que el Estudio Marco Rossi guarde tu mail para enviarte el informe y contactarte por esta
        prueba; las novedades, solo si tildás la casilla. Podés pedir el acceso, la corrección o la supresión de tus
        datos cuando quieras.{' '}
        <a href="/privacidad#herramientas" className="underline">Privacidad</a>
      </p>
    </form>
  );
}
