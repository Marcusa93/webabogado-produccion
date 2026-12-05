import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  FileArchive,
  FileDown,
  Globe,
  Info,
  Loader2,
  ShieldCheck,
  Stamp,
} from 'lucide-react';
import { toast } from 'sonner';
import { avisosDeCaptura, capturarPagina, type CapturaSellada } from '@/lib/captura';
import { DECLARACION_VACIA } from '@/lib/declaracion';
import { urlDeVerificacion } from '@/lib/registro';
import { BotonesTsr, EstadoBitcoin, mensajeDeResultado } from './SelloOpcion';
import ConsultaPrueba from './ConsultaPrueba';
import CompartirInforme from './CompartirInforme';
import CopiarEscrito from './CopiarEscrito';
import DeclaracionCampos from './DeclaracionCampos';
import AvisoExtension from './ExtensionChrome';

// «Sellá tu prueba», modo «Página web»: la persona pega un link, el servidor del
// estudio abre la página (api/captura.ts → captura/index.ts), arma un paquete
// .zip con la captura, lo sella y lo registra. Acá se muestra, se comprueba la
// huella y se bajan el paquete y el informe PDF.

const ZONA = 'America/Argentina/Tucuman';
const PASOS_ESPERA = [
  'Abriendo la página…',
  'Esperando que cargue todo…',
  'Bajando hasta el final para que carguen las imágenes…',
  'Guardando la página, su código y sus conexiones…',
  'Sellando con Sectigo y DigiCert…',
];

const QUE_HACEMOS = [
  'Nuestro servidor abre la página como cualquier visitante, sin iniciar sesión.',
  'Guarda la página completa como imagen, su código y todas las conexiones que hace.',
  'Sella el paquete con la hora de Sectigo y DigiCert y lo registra con un número y un QR.',
  'Te llevás el paquete .zip (la prueba) y el informe PDF. El estudio no guarda una copia: se borra a los 30 minutos.',
];

const hora = (iso: string) =>
  new Date(iso).toLocaleString('es-AR', { timeZone: ZONA, dateStyle: 'long', timeStyle: 'medium', hourCycle: 'h23' });

function bajar(bytes: Uint8Array<ArrayBuffer>, nombre: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([bytes], { type: tipo }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export default function CapturaWeb() {
  const [url, setUrl] = useState('');
  const [capturando, setCapturando] = useState(false);
  const [paso, setPaso] = useState(0);
  const [descarga, setDescarga] = useState<{ parte: number; total: number } | null>(null);
  const [error, setError] = useState('');
  const [captura, setCaptura] = useState<CapturaSellada | null>(null);
  const [zipBajado, setZipBajado] = useState(false);
  const [pdfBajado, setPdfBajado] = useState(false);
  const [generando, setGenerando] = useState(false);
  const [declaracion, setDeclaracion] = useState(DECLARACION_VACIA);
  const [pdf, setPdf] = useState<File | null>(null);
  const [escrito, setEscrito] = useState<string | null>(null);

  useEffect(() => {
    if (!capturando) return;
    setPaso(0);
    const t = window.setInterval(() => setPaso((p) => Math.min(p + 1, PASOS_ESPERA.length - 1)), 7_000);
    return () => window.clearInterval(t);
  }, [capturando]);

  const vistaUrl = useMemo(
    () => (captura?.vista ? URL.createObjectURL(new Blob([captura.vista], { type: 'image/jpeg' })) : ''),
    [captura],
  );
  useEffect(() => () => void (vistaUrl && URL.revokeObjectURL(vistaUrl)), [vistaUrl]);

  const capturar = async () => {
    if (capturando || !url.trim()) return;
    setError('');
    setCaptura(null);
    setZipBajado(false);
    setPdfBajado(false);
    setPdf(null);
    setEscrito(null);
    setCapturando(true);
    setDescarga(null);
    try {
      const c = await capturarPagina(url.trim(), (parte, total) => setDescarga({ parte, total }));
      setCaptura(c);
      const aviso = mensajeDeResultado(c.registro, true);
      toast[aviso.tipo](aviso.texto);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo capturar la página.');
    } finally {
      setCapturando(false);
    }
  };

  const bajarZip = () => {
    if (!captura) return;
    bajar(captura.zip, `${captura.base}.zip`, 'application/zip');
    setZipBajado(true);
  };

  const bajarPdf = async () => {
    if (!captura || generando) return;
    setGenerando(true);
    try {
      const { descargarInforme } = await import('@/lib/informeIntegridad');
      const { archivo, escrito } = await descargarInforme({
        web: {
          datos: captura.datos,
          sha256: captura.sha256,
          huellas: captura.huellas,
          bytes: captura.zip.length,
          vista: captura.vista,
          base: captura.base,
        },
        fecha: new Date(captura.datos.fin),
        registro: captura.registro,
        registroPedido: true,
        declaracion,
      });
      setPdfBajado(true);
      setPdf(archivo);
      setEscrito(escrito);
      if (!zipBajado) toast.info('Bajá también el paquete .zip: es la prueba, y el estudio no se queda con una copia.');
    } catch (e) {
      console.error(e);
      toast.error('No pudimos generar el informe. Probá de nuevo.');
    } finally {
      setGenerando(false);
    }
  };

  const d = captura?.datos;
  const avisos = d ? avisosDeCaptura(d) : [];
  const sello = captura?.registro.sellos[0];

  return (
    <div className="w-full space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <Globe className="text-accent" size={20} />
            <h5 className="font-bold text-lg text-foreground uppercase tracking-tight">Pegá el link de la página</h5>
          </div>
          <form
            className="flex flex-col sm:flex-row gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void capturar();
            }}
          >
            <input
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://…"
              disabled={capturando}
              aria-label="Dirección de la página"
              className="flex-1 min-w-0 bg-foreground/5 border border-foreground/10 rounded-xl px-4 py-3.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-accent disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={capturando || !url.trim()}
              className="px-6 py-3.5 bg-accent text-white font-black rounded-xl text-xs uppercase tracking-widest hover:shadow-glow transition-all active:scale-95 disabled:opacity-50 inline-flex items-center justify-center gap-2 shrink-0"
            >
              {capturando ? <Loader2 size={14} className="animate-spin" /> : <Stamp size={14} />}
              {capturando ? 'Capturando…' : 'Capturar y sellar'}
            </button>
          </form>
          {error && (
            <p className="flex items-start gap-2 text-sm text-red-600 dark:text-red-400 font-medium">
              <AlertTriangle size={16} className="shrink-0 mt-0.5" /> {error}
            </p>
          )}
          <p className="flex items-start gap-2 text-xs text-foreground/55 leading-relaxed">
            <Info size={14} className="shrink-0 mt-0.5 text-accent" />
            <span>
              Si la página pide iniciar sesión (pasa con muchos perfiles de Instagram o Facebook), se captura lo que se ve
              sin cuenta. Lo que solo ves con tu cuenta, sacale captura de pantalla y sellala en «Foto o video».
            </span>
          </p>
        </div>

        <div className="space-y-3 lg:border-l border-foreground/5 lg:pl-12">
          <p className="text-[10px] font-black uppercase tracking-widest text-foreground/45">Qué hacemos</p>
          <ol className="space-y-2.5">
            {QUE_HACEMOS.map((t, i) => (
              <li key={t} className="flex gap-3 text-sm text-foreground/70 leading-relaxed">
                <span className="shrink-0 w-6 h-6 rounded-full bg-accent/15 text-accent font-black text-[11px] flex items-center justify-center">
                  {i + 1}
                </span>
                {t}
              </li>
            ))}
          </ol>
        </div>
      </div>

      {!captura && !capturando && <AvisoExtension contexto="web" />}

      {capturando && (
        <div className="p-6 rounded-[1.5rem] bg-foreground/5 border border-foreground/10 flex items-center gap-4 animate-in fade-in duration-300">
          <Loader2 size={22} className="text-accent animate-spin shrink-0" />
          <div>
            <p className="font-bold text-foreground text-sm">
              {descarga
                ? `Bajando el paquete sellado${descarga.total ? ` (${(descarga.total / 1024 / 1024).toLocaleString('es-AR', { maximumFractionDigits: 1 })} MB)` : ''}… ${Math.round(descarga.parte * 100)}%`
                : PASOS_ESPERA[paso]}
            </p>
            <p className="text-xs text-foreground/50">Puede tardar hasta un minuto. No cierres esta ventana.</p>
          </div>
        </div>
      )}

      {captura && d && (
        <div className="space-y-6 animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.1fr] gap-6">
            {vistaUrl && (
              <div className="rounded-2xl border border-foreground/10 overflow-hidden bg-white max-h-[26rem]">
                <img src={vistaUrl} alt={`Captura de ${d.final}`} className="w-full object-cover object-top" />
              </div>
            )}
            <div className="space-y-4">
              <dl className="grid grid-cols-1 gap-y-3 text-sm">
                <div>
                  <dt className="text-[10px] font-black uppercase tracking-widest text-foreground/45">Página</dt>
                  <dd className="font-bold text-foreground break-words">{d.titulo || 'Sin título'}</dd>
                  <dd className="text-xs text-foreground/60 break-all">{d.final}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-black uppercase tracking-widest text-foreground/45">Respuesta del servidor</dt>
                  <dd className="font-bold text-foreground">
                    {d.respuesta.estado}
                    {d.respuesta.ip && <span className="font-medium text-foreground/60"> · IP {d.respuesta.ip}</span>}
                    {d.tls?.emisor && <span className="font-medium text-foreground/60"> · certificado de {d.tls.emisor}</span>}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-black uppercase tracking-widest text-foreground/45">Sellada</dt>
                  <dd className="font-bold text-foreground">
                    {sello ? `${hora(sello.hora)} · ${captura.registro.sellos.map((s) => s.servicio).join(' y ')}` : 'Sin sellos de tiempo'}
                  </dd>
                </div>
                {captura.registro.numero && (
                  <div>
                    <dt className="text-[10px] font-black uppercase tracking-widest text-foreground/45">Informe registrado</dt>
                    <dd className="font-bold text-foreground">
                      <a
                        href={urlDeVerificacion(captura.registro.numero)}
                        target="_blank"
                        rel="noopener"
                        className="text-accent underline"
                      >
                        N.º {captura.registro.numero}
                      </a>
                    </dd>
                  </div>
                )}
              </dl>
              {avisos.length > 0 && (
                <ul className="space-y-2">
                  {avisos.map((a) => (
                    <li key={a} className="flex items-start gap-2 text-xs text-foreground/70 leading-relaxed">
                      <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-500" /> {a}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2 px-1">
              <span className="text-[10px] font-black text-accent uppercase tracking-widest">Huella SHA-256 del paquete</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(captura.sha256);
                  toast.success('Copiado al portapapeles');
                }}
                className="text-foreground/40 hover:text-accent transition-colors flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest"
              >
                <Copy size={12} /> Copiar
              </button>
            </div>
            <div className="bg-foreground/5 border border-foreground/10 rounded-2xl p-4 break-all font-mono text-sm text-foreground/80">
              {captura.sha256}
            </div>
            {captura.comprobada ? (
              <p className="flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400 mt-2 px-1">
                <CheckCircle2 size={14} /> Comprobada en tu dispositivo: el paquete que recibiste es el que se selló.
              </p>
            ) : (
              <p className="flex items-center gap-2 text-xs font-bold text-red-600 dark:text-red-400 mt-2 px-1">
                <AlertTriangle size={14} /> El paquete recibido no coincide con la huella sellada. Volvé a capturar la página.
              </p>
            )}
          </div>

          <DeclaracionCampos valor={declaracion} onChange={setDeclaracion} />

          <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 space-y-4">
            <p className="flex items-start gap-2 text-sm text-foreground/75 leading-relaxed">
              <ShieldCheck size={18} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>
                <b className="text-foreground">Bajá el paquete .zip y guardalo:</b> es la prueba. El estudio no se queda con
                una copia (del servidor se borra a los 30 minutos), y el informe PDF lo describe y trae su huella.
              </span>
            </p>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <button
                type="button"
                onClick={bajarZip}
                className="px-6 py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-xl text-xs uppercase tracking-widest transition-colors inline-flex items-center justify-center gap-2"
              >
                <FileArchive size={14} /> {zipBajado ? 'Bajar de nuevo el .zip' : 'Bajar el paquete (.zip)'}
              </button>
              <button
                type="button"
                onClick={bajarPdf}
                disabled={generando}
                className="px-6 py-3.5 bg-accent text-white font-black rounded-xl text-xs uppercase tracking-widest hover:shadow-glow transition-all active:scale-95 disabled:opacity-50 inline-flex items-center justify-center gap-2"
              >
                {generando ? <Loader2 size={14} className="animate-spin" /> : <FileDown size={14} />}
                {generando ? 'Armando el informe…' : 'Descargar informe PDF'}
              </button>
              <CompartirInforme archivo={pdf} origen="sellar-web" />
              <CopiarEscrito texto={escrito} origen="sellar-web" />
              {captura.registro.sellos.length > 0 && (
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  <BotonesTsr sellos={captura.registro.sellos} base={captura.base} ots={captura.registro.ots} nombreOts={`${captura.base}.zip.ots`} />
                </div>
              )}
            </div>
          </div>
          {(zipBajado || pdfBajado) && <EstadoBitcoin registro={captura.registro} />}
          {(zipBajado || pdfBajado) && <ConsultaPrueba origen="sellar-web" numero={captura.registro.numero} />}
        </div>
      )}

      <div className="p-6 md:p-8 rounded-[2rem] bg-foreground/5 border border-foreground/10 flex items-start gap-5">
        <div className="w-12 h-12 rounded-xl bg-foreground/10 flex items-center justify-center text-foreground/40 shrink-0">
          <AlertTriangle size={24} />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-bold text-foreground">Qué prueba y qué no</p>
          <p className="text-xs text-foreground/55 leading-relaxed">
            Deja constancia de lo que nuestro servidor recibió al abrir esa dirección, a esa hora. El contenido puede variar
            según quién lo mire o si inicia sesión, y no acredita quién lo publicó. Para un juicio, conviene sumarle un acta
            notarial de constatación o una pericia informática. Solo nos llega el link, y la captura se borra del servidor a los
            30 minutos.
          </p>
        </div>
      </div>
    </div>
  );
}
