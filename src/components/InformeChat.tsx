import { useState } from 'react';
import { AlertTriangle, Copy, FileDown, Loader2, MessageCircle, ShieldCheck, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { leerChat, MAX_BYTES_CHAT, type ChatLeido } from '@/lib/chatWhatsapp';
import { registrarInforme, type Registro } from '@/lib/registro';
import { DECLARACION_VACIA } from '@/lib/declaracion';
import { BotonesTsr, EstadoBitcoin, SelloOpcion, mensajeDeResultado } from './SelloOpcion';
import ConsultaPrueba from './ConsultaPrueba';
import CompartirInforme from './CompartirInforme';
import CopiarEscrito from './CopiarEscrito';
import DeclaracionCampos from './DeclaracionCampos';
import AvisoExtension from './ExtensionChrome';

// Informe de integridad de un chat de WhatsApp exportado: la persona carga el
// .zip (o los archivos sueltos) y sale un PDF con la huella de todo, la de cada
// archivo, un resumen del chat y, si quiere, sello de tiempo de un tercero.
// Todo se calcula en el navegador (src/lib/chatWhatsapp.ts).

const PASOS = [
  {
    equipo: 'iPhone',
    pasos: 'Abrí el chat → tocá el nombre arriba → «Exportar chat» → «Adjuntar archivos» → «Guardar en Archivos».',
  },
  {
    equipo: 'Android',
    pasos: 'Abrí el chat → ⋮ → «Más» → «Exportar chat» → «Incluir archivos» → guardalo en el celular o en Drive.',
  },
];

const miles = (n: number) => n.toLocaleString('es-AR');
const mb = (bytes: number) => `${(bytes / 1024 / 1024).toLocaleString('es-AR', { maximumFractionDigits: 1 })} MB`;

export default function InformeChat() {
  const [chat, setChat] = useState<ChatLeido | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  const [avance, setAvance] = useState<[number, number] | null>(null);
  const [error, setError] = useState('');
  const [conSello, setConSello] = useState(true);
  const [generando, setGenerando] = useState(false);
  const [sellos, setSellos] = useState<{ registro: Registro; base: string } | null>(null);
  // Número del último informe descargado (null: sin registro); undefined hasta que se descarga.
  const [informe, setInforme] = useState<string | null | undefined>(undefined);
  const [declaracion, setDeclaracion] = useState(DECLARACION_VACIA);
  const [pdf, setPdf] = useState<File | null>(null);
  const [escrito, setEscrito] = useState<string | null>(null);

  const cargar = async (lista: File[]) => {
    if (!lista.length) return;
    setChat(null);
    setSellos(null);
    setInforme(undefined);
    setPdf(null);
    setEscrito(null);
    setError('');
    setLeyendo(true);
    setAvance(null);
    try {
      setChat(await leerChat(lista, (hechos, total) => setAvance([hechos, total])));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos leer los archivos.');
    } finally {
      setLeyendo(false);
    }
  };

  const huellaPrincipal = chat ? (chat.tipo === 'zip' ? chat.contenedor.huellas['SHA-256'] : chat.huellaConjunto) : '';

  const generar = async () => {
    if (!chat || generando) return;
    setGenerando(true);
    try {
      const [{ descargarInforme }, registro] = await Promise.all([
        import('@/lib/informeIntegridad'),
        conSello ? registrarInforme(huellaPrincipal, 'chat') : Promise.resolve(null),
      ]);
      const { base, archivo, escrito } = await descargarInforme({ chat, fecha: new Date(), registro, registroPedido: conSello, declaracion });
      setPdf(archivo);
      setEscrito(escrito);
      setSellos(registro?.sellos.length ? { registro, base } : null);
      setInforme(registro?.numero ?? null);
      const aviso = mensajeDeResultado(registro, conSello);
      toast[aviso.tipo](aviso.texto);
    } catch (e) {
      console.error(e);
      toast.error('No pudimos generar el informe. Probá de nuevo.');
    } finally {
      setGenerando(false);
    }
  };

  const r = chat?.resumen;

  return (
    <div className="w-full space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
        {/* Cómo exportar */}
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <MessageCircle className="text-accent" size={20} />
            <h5 className="font-bold text-lg text-foreground uppercase tracking-tight">1. Exportá el chat</h5>
          </div>
          <ul className="space-y-3">
            {PASOS.map((p) => (
              <li key={p.equipo} className="p-4 rounded-2xl bg-foreground/5 border border-foreground/10">
                <p className="text-xs font-black uppercase tracking-widest text-accent mb-1">{p.equipo}</p>
                <p className="text-sm text-foreground/75 leading-relaxed">{p.pasos}</p>
              </li>
            ))}
          </ul>
          <p className="text-xs text-foreground/55 leading-relaxed">
            Con «incluir archivos» el informe trae también las fotos, audios y videos. Si el chat es muy largo, WhatsApp
            puede dejar afuera parte de los archivos: el informe avisa cuáles faltan.
          </p>
        </div>

        {/* Carga */}
        <div className="space-y-4 lg:border-l border-foreground/5 lg:pl-12">
          <div className="flex items-center gap-3">
            <Upload className="text-accent" size={20} />
            <h5 className="font-bold text-lg text-foreground uppercase tracking-tight">2. Cargalo acá</h5>
          </div>
          <label
            className={`group flex flex-col items-center justify-center w-full min-h-[8rem] px-4 py-6 border-2 border-dashed rounded-2xl cursor-pointer transition-all duration-300 text-center ${
              chat ? 'border-accent bg-accent/5' : 'border-foreground/10 hover:border-accent hover:bg-foreground/5'
            }`}
          >
            {leyendo ? (
              <>
                <Loader2 className="w-8 h-8 text-accent animate-spin mb-2" />
                <p className="text-xs text-foreground/60 font-bold uppercase tracking-widest">
                  {avance ? `Calculando huellas: ${miles(avance[0])} de ${miles(avance[1])}` : 'Abriendo el export…'}
                </p>
              </>
            ) : chat ? (
              <>
                <ShieldCheck className="w-8 h-8 text-accent mb-2" />
                <p className="text-sm font-bold text-foreground break-all">
                  {chat.tipo === 'zip' ? chat.contenedor.nombre : `${miles(chat.archivos.length)} archivos`}
                </p>
                <p className="text-[10px] text-foreground/45 uppercase font-black mt-1">Tocá para cargar otro</p>
              </>
            ) : (
              <>
                <Upload className="w-8 h-8 text-foreground/20 group-hover:text-accent group-hover:scale-110 transition-all mb-2" />
                <p className="text-xs text-foreground/50 font-bold uppercase tracking-widest">
                  El .zip del chat, o el .txt con sus archivos
                </p>
                <p className="text-[10px] text-foreground/40 mt-1">Hasta {MAX_BYTES_CHAT / 1024 / 1024} MB · no se sube a internet</p>
              </>
            )}
            <input
              type="file"
              multiple
              className="hidden"
              disabled={leyendo}
              onChange={(e) => {
                const lista = Array.from(e.target.files ?? []);
                e.target.value = '';
                void cargar(lista);
              }}
            />
          </label>
          {error && (
            <p className="flex items-start gap-2 text-sm text-red-600 dark:text-red-400 font-medium">
              <AlertTriangle size={16} className="shrink-0 mt-0.5" /> {error}
            </p>
          )}
        </div>
      </div>

      {!chat && !leyendo && <AvisoExtension contexto="chat" />}

      {chat && (
        <div className="space-y-5 animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="p-5 md:p-6 rounded-[1.5rem] bg-foreground/5 border border-foreground/10 space-y-4">
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-sm">
              <div>
                <dt className="text-[10px] font-black uppercase tracking-widest text-foreground/45">Archivos</dt>
                <dd className="font-bold text-foreground">
                  {miles(chat.archivos.length)} ·{' '}
                  {mb(chat.tipo === 'zip' ? chat.contenedor.bytes : chat.bytes)}
                </dd>
              </div>
              {r && (
                <>
                  <div>
                    <dt className="text-[10px] font-black uppercase tracking-widest text-foreground/45">Mensajes</dt>
                    <dd className="font-bold text-foreground">
                      {miles(r.mensajes)}
                      {r.primero && <span className="font-medium text-foreground/60"> · del {r.primero} al {r.ultimo}</span>}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-[10px] font-black uppercase tracking-widest text-foreground/45">Participantes</dt>
                    <dd className="font-bold text-foreground">{r.participantes.join(', ') || '—'}</dd>
                  </div>
                </>
              )}
            </dl>

            {!r && (
              <p className="flex items-start gap-2 text-xs text-foreground/60">
                <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-500" /> No encontramos el texto del chat
                (.txt). El informe va a tener las huellas de los archivos, sin resumen de mensajes.
              </p>
            )}
            {r && r.adjuntosFaltantes.length > 0 && (
              <p className="flex items-start gap-2 text-xs text-foreground/60">
                <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-500" />
                {miles(r.adjuntosFaltantes.length)} de {miles(r.adjuntosMencionados)} adjuntos que nombra el chat no vinieron en el
                export. Queda anotado en el informe.
              </p>
            )}
            {r && r.multimediaOmitida > 0 && (
              <p className="flex items-start gap-2 text-xs text-foreground/60">
                <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-500" />
                El chat se exportó sin archivos («multimedia omitido»). Si querés que el informe incluya fotos y audios,
                exportalo de nuevo con «incluir archivos».
              </p>
            )}

            <div>
              <div className="flex items-center justify-between mb-2 px-1">
                <span className="text-[10px] font-black text-accent uppercase tracking-widest">
                  {chat.tipo === 'zip' ? 'SHA-256 del .zip' : 'SHA-256 del conjunto'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(huellaPrincipal);
                    toast.success('Copiado al portapapeles');
                  }}
                  className="text-foreground/40 hover:text-accent transition-colors flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest"
                >
                  <Copy size={12} /> Copiar
                </button>
              </div>
              <div className="bg-background/60 border border-foreground/10 rounded-2xl p-4 break-all font-mono text-sm text-foreground/80">
                {huellaPrincipal}
              </div>
            </div>
          </div>

          <SelloOpcion activo={conSello} onChange={setConSello} />
          <DeclaracionCampos valor={declaracion} onChange={setDeclaracion} />

          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <button
              type="button"
              onClick={generar}
              disabled={generando}
              className="px-6 py-3.5 bg-accent text-white font-black rounded-xl text-xs uppercase tracking-widest hover:shadow-glow transition-all active:scale-95 disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              {generando ? <Loader2 size={14} className="animate-spin" /> : <FileDown size={14} />}
              {generando ? 'Armando el informe…' : 'Descargar informe PDF'}
            </button>
            <CompartirInforme archivo={pdf} origen="sellar-chat" />
            <CopiarEscrito texto={escrito} origen="sellar-chat" />
            {sellos && (
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                <BotonesTsr sellos={sellos.registro.sellos} base={sellos.base} ots={sellos.registro.ots}
                  nombreOts={chat?.tipo === 'zip' ? `${chat.contenedor.nombre}.ots` : undefined}
                />
              </div>
            )}
          </div>
          {sellos && <EstadoBitcoin registro={sellos.registro} />}
          {informe !== undefined && <ConsultaPrueba origen="sellar-chat" numero={informe} />}
        </div>
      )}

      <div className="p-6 rounded-[1.5rem] bg-foreground/5 border border-foreground/10 flex items-start gap-4">
        <AlertTriangle size={20} className="shrink-0 text-foreground/40 mt-0.5" />
        <p className="text-xs text-foreground/55 leading-relaxed">
          El informe prueba que estos archivos no cambiaron desde que se calcularon sus huellas. No prueba que el chat sea
          auténtico ni completo: el export se puede editar. Para que un chat tenga más fuerza en un juicio, lo mejor es un
          acta notarial con el celular a la vista o una pericia informática. Podemos ayudarte con eso.
        </p>
      </div>
    </div>
  );
}
