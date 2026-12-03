import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Copy,
  FileDown,
  Loader2,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { bytesDeTexto, huella, todasLasHuellas, type Algoritmo } from '@/lib/huellas';
import { registrarInforme, type Registro } from '@/lib/registro';
import { DECLARACION_VACIA } from '@/lib/declaracion';
import { esImagen, leerDatosFoto, type DatosFoto } from '@/lib/datosFoto';
import { esVideo, leerDatosVideo, type DatosVideo } from '@/lib/datosVideo';
import { BotonesTsr, SelloOpcion, mensajeDeResultado } from './SelloOpcion';
import DeclaracionCampos from './DeclaracionCampos';
import GuiaOriginal from './GuiaOriginal';
import { MODOS, type Modo } from '@/lib/modosSellar';
import { vistaDeVideo, vistaParaInforme } from '@/lib/vistaImagen';
import DatosFotoPanel from './DatosFotoPanel';
import DatosVideoPanel from './DatosVideoPanel';
import InformeChat from './InformeChat';
import CapturaWeb from './CapturaWeb';
import ConsultaPrueba from './ConsultaPrueba';

// «Sellá tu prueba» (/herramientas): la persona elige qué quiere sellar (foto,
// archivo, texto o chat de WhatsApp) y sale un informe PDF de integridad. Todo
// se calcula en el navegador; si pide sellar y registrar, solo sale la huella.

export type { Modo } from '@/lib/modosSellar';

// Tope práctico: mantener la pantalla fluida en celulares y no quedarse sin memoria.
const MAX_FILE_BYTES = 100 * 1024 * 1024;

const SELECT =
  'w-full bg-foreground/5 border border-foreground/10 rounded-xl p-3 text-foreground focus:ring-2 focus:ring-accent outline-none appearance-none cursor-pointer font-bold text-sm';
const ROTULO = 'text-xs font-bold text-foreground/40 uppercase tracking-widest pl-1';

function Resultado({
  etiqueta,
  valor,
  generando,
  onInforme,
  sellos,
  informe,
  origen,
}: {
  etiqueta: string;
  valor: string;
  generando: boolean;
  onInforme: () => void;
  sellos?: { registro: Registro; base: string };
  /** Número del informe ya descargado (null si salió sin registro); undefined si todavía no se descargó. */
  informe?: string | null;
  origen: string;
}) {
  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-300">
      <div>
        <div className="flex items-center justify-between mb-2 px-1">
          <span className="text-[10px] font-black text-accent uppercase tracking-widest">{etiqueta}</span>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(valor);
              toast.success('Copiado al portapapeles');
            }}
            className="text-foreground/40 hover:text-accent transition-colors flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest"
          >
            <Copy size={12} /> Copiar
          </button>
        </div>
        <div className="bg-foreground/5 border border-foreground/10 rounded-2xl p-4 break-all font-mono text-sm text-foreground/80">
          {valor}
        </div>
      </div>
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <button
          type="button"
          onClick={onInforme}
          disabled={generando}
          className="px-6 py-3.5 bg-accent text-white font-black rounded-xl text-xs uppercase tracking-widest hover:shadow-glow transition-all active:scale-95 disabled:opacity-50 inline-flex items-center justify-center gap-2"
        >
          {generando ? <Loader2 size={14} className="animate-spin" /> : <FileDown size={14} />}
          {generando ? 'Armando el informe…' : 'Descargar informe PDF'}
        </button>
        {sellos && (
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <BotonesTsr sellos={sellos.registro.sellos} base={sellos.base} />
          </div>
        )}
      </div>
      {informe !== undefined && <ConsultaPrueba origen={origen} numero={informe} />}
    </div>
  );
}

export default function Hasher({ modoInicial = 'foto' }: { modoInicial?: Modo }) {
  const [modo, setModo] = useState<Modo>(modoInicial);
  useEffect(() => setModo(modoInicial), [modoInicial]);

  const [text, setText] = useState('');
  const [textAlgo, setTextAlgo] = useState<Algoritmo>('SHA-256');
  const [textHash, setTextHash] = useState('');

  const [file, setFile] = useState<File | null>(null);
  const [fileAlgo, setFileAlgo] = useState<Algoritmo>('SHA-256');
  const [fileHash, setFileHash] = useState('');
  const [isCalculating, setIsCalculating] = useState(false);

  const [foto, setFoto] = useState<DatosFoto | null>(null);
  const [leyendoFoto, setLeyendoFoto] = useState(false);
  const [video, setVideo] = useState<DatosVideo | null>(null);
  const [leyendoVideo, setLeyendoVideo] = useState(false);
  const [incluirUbicacion, setIncluirUbicacion] = useState(false);

  const [generando, setGenerando] = useState<'text' | 'file' | null>(null);
  const [conSello, setConSello] = useState(true);
  // Último informe sellado de cada bloque, para ofrecer los .tsr junto al PDF.
  const [sellos, setSellos] = useState<Partial<Record<'text' | 'file', { registro: Registro; base: string }>>>({});
  // Número de informe de lo último descargado en cada bloque (null: sin registro), para la tarjeta de consulta.
  const [informes, setInformes] = useState<Partial<Record<'text' | 'file', string | null>>>({});
  const [declaracion, setDeclaracion] = useState(DECLARACION_VACIA);

  const elegirModo = (nuevo: Modo) => {
    if (nuevo === modo) return;
    // Entre foto y archivo se conserva lo cargado; si el archivo no es una imagen ni un video, se descarta.
    if (nuevo === 'foto' && file && !esImagen(file) && !esVideo(file)) cargarArchivo(null);
    setModo(nuevo);
  };

  const calcularHuella = async (archivo: File, algoritmo: Algoritmo) => {
    if (archivo.size > MAX_FILE_BYTES) {
      toast.error(
        `Archivo demasiado grande (${(archivo.size / 1024 / 1024).toFixed(1)} MB). Máximo: ${MAX_FILE_BYTES / 1024 / 1024} MB.`,
      );
      return;
    }
    setIsCalculating(true);
    setFileHash('');
    try {
      setFileHash(await huella(algoritmo, new Uint8Array(await archivo.arrayBuffer())));
    } catch (err) {
      console.error(err);
      toast.error('Error al procesar el archivo.');
    } finally {
      setIsCalculating(false);
    }
  };

  // Al elegir un archivo: huella enseguida y, si es una imagen o un video, sus datos internos.
  const cargarArchivo = (archivo: File | null) => {
    setFile(archivo);
    setFileHash('');
    setFoto(null);
    setVideo(null);
    setIncluirUbicacion(false);
    setSellos((prev) => ({ ...prev, file: undefined }));
    setInformes((prev) => ({ ...prev, file: undefined }));
    if (!archivo) return;
    void calcularHuella(archivo, fileAlgo);
    if (esImagen(archivo)) {
      setLeyendoFoto(true);
      leerDatosFoto(archivo)
        .then(setFoto)
        .finally(() => setLeyendoFoto(false));
    } else if (esVideo(archivo)) {
      setLeyendoVideo(true);
      leerDatosVideo(archivo)
        .then(setVideo)
        .finally(() => setLeyendoVideo(false));
    }
  };

  const hashText = async () => {
    if (!text.trim()) {
      toast.error('Por favor, ingresá algún texto.');
      return;
    }
    try {
      setTextHash(await huella(textAlgo, bytesDeTexto(text)));
    } catch (err) {
      console.error(err);
      toast.error('Error al generar el hash.');
    }
  };

  // Informe en PDF con la marca del estudio. Recalcula las cuatro huellas
  // (SHA-256, SHA-512, SHA-1 y MD5) y arma el PDF en el navegador; jsPDF se
  // descarga recién acá, no en la carga de la página.
  const downloadReport = async (type: 'text' | 'file') => {
    if (generando) return;
    if (type === 'file' && !file) return;
    setGenerando(type);
    try {
      const datos = type === 'text' ? bytesDeTexto(text) : new Uint8Array(await file!.arrayBuffer());
      const [huellas, { descargarInforme }] = await Promise.all([
        todasLasHuellas(datos),
        import('@/lib/informeIntegridad'),
      ]);
      const [registro, vista] = await Promise.all([
        conSello ? registrarInforme(huellas['SHA-256'], type === 'text' ? 'texto' : 'archivo') : Promise.resolve(null),
        type !== 'file' ? null : esImagen(file!) ? vistaParaInforme(file!) : esVideo(file!) ? vistaDeVideo(file!) : null,
      ]);
      const base = await descargarInforme({
        tipo: type === 'text' ? 'texto' : 'archivo',
        nombre: type === 'file' ? file!.name : undefined,
        bytes: datos.byteLength,
        mime: type === 'file' ? file!.type : 'text/plain; charset=utf-8',
        modificado: type === 'file' ? file!.lastModified : undefined,
        texto: type === 'text' ? text : undefined,
        huellas,
        fecha: new Date(),
        registro,
        registroPedido: conSello,
        declaracion,
        foto: type === 'file' ? foto : null,
        video: type === 'file' ? video : null,
        incluirUbicacion,
        vista,
      });
      setSellos((prev) => ({ ...prev, [type]: registro?.sellos.length ? { registro, base } : undefined }));
      setInformes((prev) => ({ ...prev, [type]: registro?.numero ?? null }));
      const aviso = mensajeDeResultado(registro, conSello);
      toast[aviso.tipo](aviso.texto);
    } catch (err) {
      console.error(err);
      toast.error('No pudimos generar el informe. Probá de nuevo.');
    } finally {
      setGenerando(null);
    }
  };

  const esFoto = modo === 'foto';

  return (
    <div className="w-full space-y-8">
      {/* ¿Qué querés sellar? */}
      <div className="space-y-3">
        <p className={ROTULO}>¿Qué querés sellar?</p>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3" role="radiogroup" aria-label="Qué querés sellar">
          {MODOS.map(({ id, icono: Icono, titulo, detalle }) => {
            const activo = modo === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={activo}
                onClick={() => elegirModo(id)}
                className={`text-left p-4 rounded-2xl border-2 transition-all last:col-span-2 lg:last:col-span-1 ${
                  activo ? 'border-accent bg-accent/10' : 'border-foreground/10 hover:border-foreground/25 bg-foreground/[0.03]'
                }`}
              >
                <Icono size={20} className={activo ? 'text-accent' : 'text-foreground/40'} aria-hidden="true" />
                <span className="block mt-2 font-black text-sm text-foreground">{titulo}</span>
                <span className="block text-[11px] text-foreground/55 leading-snug">{detalle}</span>
              </button>
            );
          })}
        </div>
      </div>

      {modo === 'chat' && <InformeChat />}
      {modo === 'web' && <CapturaWeb />}

      {modo === 'texto' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <label className={ROTULO}>El texto a sellar</label>
            <textarea
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setTextHash('');
                setSellos((prev) => ({ ...prev, text: undefined }));
              }}
              placeholder="Pegá el mensaje o la publicación tal cual..."
              className="w-full h-36 bg-foreground/5 border border-foreground/10 rounded-2xl p-4 text-foreground focus:ring-2 focus:ring-accent outline-none transition-all resize-none font-mono text-sm"
            />
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <div className="flex-1 min-w-[150px] space-y-2">
              <label className={ROTULO}>Algoritmo</label>
              <select value={textAlgo} onChange={(e) => setTextAlgo(e.target.value as Algoritmo)} className={SELECT}>
                <option value="SHA-256">SHA-256 (recomendado)</option>
                <option value="SHA-512">SHA-512</option>
                <option value="SHA-1">SHA-1</option>
                <option value="MD5">MD5</option>
              </select>
            </div>
            <button
              type="button"
              onClick={hashText}
              className="px-6 py-3.5 bg-foreground text-background font-black rounded-xl text-xs uppercase tracking-widest hover:bg-accent hover:text-white transition-all active:scale-95"
            >
              Calcular huella
            </button>
          </div>
          {textHash && (
            <Resultado
              etiqueta={`Huella ${textAlgo} del texto`}
              valor={textHash}
              generando={generando === 'text'}
              onInforme={() => downloadReport('text')}
              sellos={sellos.text}
              informe={informes.text}
              origen="sellar-texto"
            />
          )}
        </div>
      )}

      {(modo === 'foto' || modo === 'archivo') && (
        <div className="space-y-4">
          <label
            className={`group flex flex-col items-center justify-center w-full min-h-[8rem] px-4 py-6 border-2 border-dashed rounded-2xl cursor-pointer transition-all duration-300 text-center ${
              file ? 'border-accent bg-accent/5' : 'border-foreground/10 hover:border-accent hover:bg-foreground/5'
            }`}
          >
            {file ? (
              <>
                <ShieldCheck className="w-8 h-8 text-accent mb-2" />
                <p className="text-sm font-bold text-foreground break-all max-w-full">{file.name}</p>
                <p className="text-[10px] text-foreground/40 uppercase font-black mt-1">Tocá para cargar otro</p>
              </>
            ) : (
              <>
                {esFoto ? (
                  <Camera className="w-8 h-8 text-foreground/20 group-hover:text-accent transition-all mb-2" />
                ) : (
                  <Upload className="w-8 h-8 text-foreground/20 group-hover:text-accent transition-all mb-2" />
                )}
                <p className="text-xs text-foreground/50 font-bold uppercase tracking-widest">
                  {esFoto ? 'Cargá la foto, el video o la captura' : 'Cargá el archivo'}
                </p>
                <p className="text-[10px] text-foreground/40 mt-1">Hasta 100 MB · no se sube a internet</p>
              </>
            )}
            <input
              type="file"
              className="hidden"
              accept={esFoto ? 'image/*,video/*,.heic,.heif,.mov,.mp4' : undefined}
              onChange={(e) => {
                cargarArchivo(e.target.files?.[0] || null);
                e.target.value = '';
              }}
            />
          </label>

          {esFoto && !file && (
            <p className="text-xs text-foreground/55 leading-relaxed">
              Usá la foto o el video original de la galería: los que se reenvían por WhatsApp o redes pierden la fecha, el
              celular y la ubicación. En iPhone, el selector de fotos a veces convierte el archivo y le quita la ubicación;
              para cargar el original sin cambios, guardalo antes en Archivos y elegilo desde ahí. Un video de un minuto
              suele pesar entre 60 y 130 MB: si pasa de 100 MB, recortalo en otro archivo y certificá también el original
              completo con un escribano o un perito.
            </p>
          )}

          {file && esVideo(file) && (
            <DatosVideoPanel
              datos={video}
              leyendo={leyendoVideo}
              incluirUbicacion={incluirUbicacion}
              onIncluirUbicacion={setIncluirUbicacion}
            />
          )}

          {file && !esVideo(file) && (esImagen(file) || esFoto) && (
            <DatosFotoPanel
              datos={foto}
              leyendo={leyendoFoto}
              incluirUbicacion={incluirUbicacion}
              onIncluirUbicacion={setIncluirUbicacion}
            />
          )}

          {esFoto && <GuiaOriginal />}

          {file && (
            <div className="flex flex-wrap items-end gap-4">
              <div className="flex-1 min-w-[150px] space-y-2">
                <label className={ROTULO}>Algoritmo que se muestra</label>
                <select
                  value={fileAlgo}
                  onChange={(e) => {
                    const algoritmo = e.target.value as Algoritmo;
                    setFileAlgo(algoritmo);
                    void calcularHuella(file, algoritmo);
                  }}
                  className={SELECT}
                >
                  <option value="SHA-256">SHA-256 (recomendado)</option>
                  <option value="SHA-512">SHA-512</option>
                  <option value="SHA-1">SHA-1</option>
                  <option value="MD5">MD5</option>
                </select>
              </div>
            </div>
          )}

          {isCalculating && (
            <p className="flex items-center gap-2 text-sm text-foreground/60">
              <Loader2 size={16} className="animate-spin" /> Calculando la huella…
            </p>
          )}
          {fileHash && !isCalculating && (
            <Resultado
              etiqueta={`Huella ${fileAlgo} ${esImagen(file!) ? 'de la imagen' : esVideo(file!) ? 'del video' : 'del archivo'}`}
              valor={fileHash}
              generando={generando === 'file'}
              onInforme={() => downloadReport('file')}
              sellos={sellos.file}
              informe={informes.file}
              origen={!esFoto ? 'sellar-archivo' : esVideo(file!) ? 'sellar-video' : 'sellar-foto'}
            />
          )}
        </div>
      )}

      {modo !== 'chat' && modo !== 'web' && (
        <>
          <div className="space-y-3">
            <SelloOpcion activo={conSello} onChange={setConSello} />
            <DeclaracionCampos valor={declaracion} onChange={setDeclaracion} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 md:p-8 rounded-[2rem] bg-accent/5 border border-accent/10 flex items-start gap-5">
              <div className="w-12 h-12 rounded-xl bg-accent/20 flex items-center justify-center text-accent shrink-0">
                <ShieldCheck size={24} />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-foreground">Privacidad</p>
                <p className="text-xs text-foreground/55 leading-relaxed">
                  Procesamiento <strong>100% local</strong>: tus archivos, fotos y textos no viajan por internet. Si pedís
                  sellar y registrar, sale solo la huella.
                </p>
              </div>
            </div>
            <div className="p-6 md:p-8 rounded-[2rem] bg-foreground/5 border border-foreground/10 flex items-start gap-5">
              <div className="w-12 h-12 rounded-xl bg-foreground/10 flex items-center justify-center text-foreground/40 shrink-0">
                <AlertTriangle size={24} />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-foreground">Uso en un juicio</p>
                <p className="text-xs text-foreground/55 leading-relaxed">
                  El informe congela la prueba y la hace verificable. Para que tenga más fuerza en un juicio, lo recomendable
                  es sumarle un acta notarial o una pericia informática.
                </p>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
