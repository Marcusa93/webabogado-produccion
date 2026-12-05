import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Camera, ChevronDown, Copy, FileDown, Loader2, ShieldCheck, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { ALGORITMOS, MAX_ARCHIVO, bytesDeTexto, huellasDeArchivo, todasLasHuellas, type Algoritmo } from '@/lib/huellas';
import { registrarInforme, type Registro } from '@/lib/registro';
import { DECLARACION_VACIA } from '@/lib/declaracion';
import { esImagen, leerDatosFoto, type DatosFoto } from '@/lib/datosFoto';
import { esVideo, leerDatosVideo, type DatosVideo } from '@/lib/datosVideo';
import { BotonesTsr, EstadoBitcoin, SelloOpcion, mensajeDeResultado } from './SelloOpcion';
import DeclaracionCampos from './DeclaracionCampos';
import GuiaOriginal from './GuiaOriginal';
import { MODOS, type Modo } from '@/lib/modosSellar';
import { vistaDeVideo, vistaParaInforme } from '@/lib/vistaImagen';
import DatosFotoPanel from './DatosFotoPanel';
import DatosVideoPanel from './DatosVideoPanel';
import InformeChat from './InformeChat';
import CapturaWeb from './CapturaWeb';
import ConsultaPrueba from './ConsultaPrueba';
import CompartirInforme from './CompartirInforme';
import CopiarEscrito from './CopiarEscrito';

// «Sellá tu prueba» (/herramientas): la persona elige qué quiere sellar (foto o
// video, chat de WhatsApp, página web, archivo o texto) y sale un informe PDF de
// integridad. En foto, archivo y texto va en tres pasos (cargá, revisá,
// descargá) y, en el celular, el botón del informe queda fijo abajo. Todo se
// calcula en el navegador; si pide sellar y registrar, solo sale la huella.

export type { Modo } from '@/lib/modosSellar';

type Huellas = Record<Algoritmo, string>;
type Bloque = 'text' | 'file';

const SELECT =
  'w-full bg-foreground/5 border border-foreground/10 rounded-xl p-3 text-foreground focus:ring-2 focus:ring-accent outline-none appearance-none cursor-pointer font-bold text-sm';
const ROTULO = 'text-xs font-bold text-foreground/50 uppercase tracking-widest pl-1';
const BOTON_INFORME =
  'px-6 py-3.5 bg-accent text-white font-black rounded-xl text-xs uppercase tracking-widest hover:shadow-glow transition-all active:scale-95 disabled:opacity-50 inline-flex items-center justify-center gap-2';

const mb = (bytes: number) => (bytes / 1024 / 1024).toLocaleString('es-AR', { maximumFractionDigits: 1 });
const gb = (bytes: number) => (bytes / 1024 ** 3).toLocaleString('es-AR', { maximumFractionDigits: 1 });

function Paso({
  numero,
  titulo,
  children,
  refPaso,
}: {
  numero: number;
  titulo: string;
  children: React.ReactNode;
  refPaso?: React.Ref<HTMLElement>;
}) {
  return (
    <section ref={refPaso} className="space-y-4 scroll-mt-4">
      <h3 className="flex items-center gap-3 text-base font-black text-foreground">
        <span className="w-7 h-7 rounded-full bg-accent text-white text-xs flex items-center justify-center shrink-0" aria-hidden="true">
          {numero}
        </span>
        {titulo}
      </h3>
      {children}
    </section>
  );
}

/** La huella que se muestra, con «Copiar», y las otras tres en «Opciones avanzadas». */
function HuellaVista({
  huellas,
  algoritmo,
  onAlgoritmo,
  de,
}: {
  huellas: Huellas;
  algoritmo: Algoritmo;
  onAlgoritmo: (a: Algoritmo) => void;
  de: string;
}) {
  return (
    <div className="space-y-3 animate-in fade-in duration-300">
      <div>
        <div className="flex items-center justify-between mb-2 px-1">
          <span className="text-[10px] font-black text-accent uppercase tracking-widest">
            Huella {algoritmo} {de}
          </span>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(huellas[algoritmo]);
              toast.success('Copiado al portapapeles');
            }}
            className="text-foreground/50 hover:text-accent transition-colors flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest"
          >
            <Copy size={12} /> Copiar
          </button>
        </div>
        <div className="bg-foreground/5 border border-foreground/10 rounded-2xl p-4 break-all font-mono text-sm text-foreground/80">
          {huellas[algoritmo]}
        </div>
      </div>
      <details className="group">
        <summary className="cursor-pointer list-none inline-flex items-center gap-1 text-xs font-bold text-foreground/55 hover:text-foreground">
          <ChevronDown size={14} className="transition-transform group-open:rotate-180" aria-hidden="true" /> Opciones avanzadas
        </summary>
        <div className="mt-3 space-y-2 max-w-sm">
          <label className={ROTULO} htmlFor="algoritmo-huella">
            Huella que se muestra
          </label>
          <select
            id="algoritmo-huella"
            value={algoritmo}
            onChange={(e) => onAlgoritmo(e.target.value as Algoritmo)}
            className={SELECT}
          >
            {ALGORITMOS.map((a) => (
              <option key={a} value={a}>
                {a === 'SHA-256' ? 'SHA-256 (recomendado)' : a}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-foreground/55 leading-relaxed">
            El informe trae las cuatro (SHA-256, SHA-512, SHA-1 y MD5): algunos peritos y escribanos todavía piden MD5 o
            SHA-1.
          </p>
        </div>
      </details>
    </div>
  );
}

export default function Hasher({ modoInicial = 'foto' }: { modoInicial?: Modo }) {
  const [modo, setModo] = useState<Modo>(modoInicial);
  useEffect(() => setModo(modoInicial), [modoInicial]);
  const [algoritmo, setAlgoritmo] = useState<Algoritmo>('SHA-256');

  const [text, setText] = useState('');
  const [textHuellas, setTextHuellas] = useState<Huellas | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [fileHuellas, setFileHuellas] = useState<Huellas | null>(null);
  const [avance, setAvance] = useState<number | null>(null);
  const cancelar = useRef<AbortController | null>(null);
  const paso2 = useRef<HTMLElement>(null);
  // Tras elegir un archivo hay que llevar la vista al paso 2, pero recién cuando
  // sus datos ya se leyeron: antes, la pantalla todavía es corta y no hay adónde bajar.
  const irAlPaso2 = useRef(false);

  const [foto, setFoto] = useState<DatosFoto | null>(null);
  const [leyendoFoto, setLeyendoFoto] = useState(false);
  const [video, setVideo] = useState<DatosVideo | null>(null);
  const [leyendoVideo, setLeyendoVideo] = useState(false);
  const [incluirUbicacion, setIncluirUbicacion] = useState(false);

  const [generando, setGenerando] = useState<Bloque | null>(null);
  const [conSello, setConSello] = useState(true);
  // Último informe sellado de cada bloque, para ofrecer los .tsr junto al PDF.
  const [sellos, setSellos] = useState<Partial<Record<Bloque, { registro: Registro; base: string }>>>({});
  // Número de informe de lo último descargado en cada bloque (null: sin registro), para la tarjeta de consulta.
  const [informes, setInformes] = useState<Partial<Record<Bloque, string | null>>>({});
  // El PDF de lo último descargado, para «Compartir informe».
  const [pdfs, setPdfs] = useState<Partial<Record<Bloque, File>>>({});
  // El modelo de ofrecimiento de la prueba de cada informe, para el botón «Copiar texto para el escrito».
  const [escritos, setEscritos] = useState<Partial<Record<Bloque, string>>>({});
  const [declaracion, setDeclaracion] = useState(DECLARACION_VACIA);

  useEffect(() => () => cancelar.current?.abort(), []);

  useEffect(() => {
    if (!irAlPaso2.current || !file || leyendoFoto || leyendoVideo) return;
    irAlPaso2.current = false;
    requestAnimationFrame(() => paso2.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }, [file, leyendoFoto, leyendoVideo]);

  // Texto: la huella se calcula sola mientras se escribe.
  useEffect(() => {
    setSellos((prev) => ({ ...prev, text: undefined }));
    setInformes((prev) => ({ ...prev, text: undefined }));
    setPdfs((prev) => ({ ...prev, text: undefined }));
    setEscritos((prev) => ({ ...prev, text: undefined }));
    if (!text.trim()) {
      setTextHuellas(null);
      return;
    }
    let vigente = true;
    const t = setTimeout(() => {
      todasLasHuellas(bytesDeTexto(text))
        .then((h) => vigente && setTextHuellas(h))
        .catch(console.error);
    }, 250);
    return () => {
      vigente = false;
      clearTimeout(t);
    };
  }, [text]);

  const elegirModo = (nuevo: Modo) => {
    if (nuevo === modo) return;
    // Entre foto y archivo se conserva lo cargado; si el archivo no es una imagen ni un video, se descarta.
    if (nuevo === 'foto' && file && !esImagen(file) && !esVideo(file)) cargarArchivo(null);
    setModo(nuevo);
  };

  // Las cuatro huellas, por partes y con avance: sirve para videos de hasta 2 GB.
  const calcularHuellas = async (archivo: File) => {
    cancelar.current?.abort();
    const control = new AbortController();
    cancelar.current = control;
    setAvance(0);
    try {
      const h = await huellasDeArchivo(archivo, { onAvance: setAvance, signal: control.signal });
      if (!control.signal.aborted) setFileHuellas(h);
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return;
      console.error(err);
      toast.error(err instanceof Error && err.message.includes('100 MB') ? err.message : 'Error al procesar el archivo.');
    } finally {
      if (cancelar.current === control) setAvance(null);
    }
  };

  // Al elegir un archivo: huellas enseguida y, si es una imagen o un video, sus datos internos.
  const cargarArchivo = (archivo: File | null) => {
    cancelar.current?.abort();
    setAvance(null);
    setFileHuellas(null);
    setFoto(null);
    setVideo(null);
    setIncluirUbicacion(false);
    setSellos((prev) => ({ ...prev, file: undefined }));
    setInformes((prev) => ({ ...prev, file: undefined }));
    setPdfs((prev) => ({ ...prev, file: undefined }));
    setEscritos((prev) => ({ ...prev, file: undefined }));
    if (archivo && archivo.size > MAX_ARCHIVO) {
      toast.error(`El archivo pesa ${gb(archivo.size)} GB. El máximo es ${gb(MAX_ARCHIVO)} GB.`);
      archivo = null;
    }
    setFile(archivo);
    if (!archivo) return;
    void calcularHuellas(archivo);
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
    // Que se vea el paso 2 (los datos y la huella) sin tener que buscarlo.
    irAlPaso2.current = true;
  };

  // Informe en PDF con la marca del estudio, con las cuatro huellas. jsPDF se
  // descarga recién acá, no en la carga de la página.
  const downloadReport = async (type: Bloque) => {
    if (generando) return;
    if (type === 'file' && (!file || !fileHuellas)) return;
    if (type === 'text' && !text.trim()) return;
    setGenerando(type);
    try {
      const [huellas, { descargarInforme }] = await Promise.all([
        type === 'text' ? todasLasHuellas(bytesDeTexto(text)) : Promise.resolve(fileHuellas!),
        import('@/lib/informeIntegridad'),
      ]);
      const [registro, vista] = await Promise.all([
        conSello ? registrarInforme(huellas['SHA-256'], type === 'text' ? 'texto' : 'archivo') : Promise.resolve(null),
        type !== 'file' ? null : esImagen(file!) ? vistaParaInforme(file!) : esVideo(file!) ? vistaDeVideo(file!) : null,
      ]);
      const { base, archivo, escrito } = await descargarInforme({
        tipo: type === 'text' ? 'texto' : 'archivo',
        nombre: type === 'file' ? file!.name : undefined,
        bytes: type === 'file' ? file!.size : bytesDeTexto(text).byteLength,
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
      setPdfs((prev) => ({ ...prev, [type]: archivo }));
      setEscritos((prev) => ({ ...prev, [type]: escrito }));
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
  const esArchivo = modo === 'foto' || modo === 'archivo';
  const bloque: Bloque | null = esArchivo ? 'file' : modo === 'texto' ? 'text' : null;
  const huellasListas = bloque === 'file' ? fileHuellas : bloque === 'text' ? textHuellas : null;
  const origen =
    bloque === 'text'
      ? 'sellar-texto'
      : !esFoto
        ? 'sellar-archivo'
        : file && esVideo(file)
          ? 'sellar-video'
          : 'sellar-foto';
  const de = bloque === 'text' ? 'del texto' : file && esImagen(file) ? 'de la imagen' : file && esVideo(file) ? 'del video' : 'del archivo';

  return (
    <div className="w-full space-y-8">
      {/* ¿Qué querés sellar? Fila compacta: el modo ya viene elegido desde la tarjeta. */}
      <div
        className="flex gap-2 overflow-x-auto -mx-1 px-1 pb-1 [scrollbar-width:none]"
        role="radiogroup"
        aria-label="Qué querés sellar"
      >
        {MODOS.map(({ id, icono: Icono, titulo }) => {
          const activo = modo === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={activo}
              onClick={() => elegirModo(id)}
              className={`shrink-0 inline-flex items-center gap-2 px-3.5 py-2.5 rounded-full border-2 text-sm font-black transition-colors ${
                activo ? 'border-accent bg-accent/10 text-foreground' : 'border-foreground/10 text-foreground/65 hover:border-foreground/25'
              }`}
            >
              <Icono size={16} className={activo ? 'text-accent' : 'text-foreground/45'} aria-hidden="true" />
              {titulo}
            </button>
          );
        })}
      </div>

      {modo === 'chat' && <InformeChat />}
      {modo === 'web' && <CapturaWeb />}

      {bloque && (
        <>
          <Paso numero={1} titulo={modo === 'texto' ? 'Pegá el texto' : esFoto ? 'Cargá la foto o el video' : 'Cargá el archivo'}>
            {modo === 'texto' ? (
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                aria-label="El texto a sellar"
                placeholder="Pegá el mensaje o la publicación tal cual..."
                className="w-full h-36 bg-foreground/5 border border-foreground/10 rounded-2xl p-4 text-foreground focus:ring-2 focus:ring-accent outline-none transition-all resize-none font-mono text-sm"
              />
            ) : (
              <label
                className={`group flex flex-col items-center justify-center w-full min-h-[8rem] px-4 py-6 border-2 border-dashed rounded-2xl cursor-pointer transition-all duration-300 text-center ${
                  file ? 'border-accent bg-accent/5' : 'border-foreground/15 hover:border-accent hover:bg-foreground/5'
                }`}
              >
                {file ? (
                  <>
                    <ShieldCheck className="w-8 h-8 text-accent mb-2" />
                    <p className="text-sm font-bold text-foreground break-all max-w-full">{file.name}</p>
                    <p className="text-[10px] text-foreground/50 uppercase font-black mt-1">
                      {mb(file.size)} MB · Tocá para cargar otro
                    </p>
                  </>
                ) : (
                  <>
                    {esFoto ? (
                      <Camera className="w-8 h-8 text-foreground/30 group-hover:text-accent transition-all mb-2" />
                    ) : (
                      <Upload className="w-8 h-8 text-foreground/30 group-hover:text-accent transition-all mb-2" />
                    )}
                    <p className="text-xs text-foreground/60 font-bold uppercase tracking-widest">
                      {esFoto ? 'Tocá para elegir la foto o el video' : 'Tocá para elegir el archivo'}
                    </p>
                    <p className="text-[10px] text-foreground/50 mt-1">Hasta {gb(MAX_ARCHIVO)} GB · no se sube a internet</p>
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
            )}

            {esFoto && !file && (
              <details className="group text-xs text-foreground/60 leading-relaxed">
                <summary className="cursor-pointer list-none">
                  Usá el original de la galería: si pasó por WhatsApp o redes, pierde la fecha, el celular y la ubicación.{' '}
                  <span className="text-accent font-bold group-open:hidden">Más consejos</span>
                </summary>
                <ul className="mt-2 space-y-1.5 list-disc pl-4">
                  <li>
                    En iPhone, el selector de fotos a veces convierte el archivo y le quita la ubicación. Para cargar el
                    original sin cambios, guardalo antes en Archivos y elegilo desde ahí.
                  </li>
                  <li>
                    Los videos pueden pesar hasta {gb(MAX_ARCHIVO)} GB: un minuto suele pesar entre 60 y 130 MB. Con videos
                    grandes, la huella tarda uno o dos minutos.
                  </li>
                </ul>
              </details>
            )}

            {esFoto && <GuiaOriginal />}
          </Paso>

          {(bloque === 'file' ? !!file : !!text.trim()) && (
            <Paso numero={2} titulo="Revisá" refPaso={paso2}>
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

              {bloque === 'file' && avance !== null && file && (
                <div className="space-y-2" role="status" aria-live="polite">
                  <p className="flex items-center gap-2 text-sm text-foreground/70">
                    <Loader2 size={16} className="animate-spin" /> Calculando la huella… {Math.round(avance * 100)} %
                  </p>
                  <div className="h-2 rounded-full bg-foreground/10 overflow-hidden">
                    <div className="h-full bg-accent transition-[width] duration-300" style={{ width: `${avance * 100}%` }} />
                  </div>
                  {file.size > 200 * 1024 * 1024 && (
                    <p className="text-[11px] text-foreground/55">
                      Con un archivo grande puede tardar uno o dos minutos. No cierres esta pantalla.
                    </p>
                  )}
                </div>
              )}

              {huellasListas && <HuellaVista huellas={huellasListas} algoritmo={algoritmo} onAlgoritmo={setAlgoritmo} de={de} />}
            </Paso>
          )}

          {huellasListas && (
            <Paso numero={3} titulo="Descargá el informe">
              <SelloOpcion activo={conSello} onChange={setConSello} />
              <DeclaracionCampos valor={declaracion} onChange={setDeclaracion} />
              {sellos[bloque] && (
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  <BotonesTsr
                    sellos={sellos[bloque]!.registro.sellos}
                    base={sellos[bloque]!.base}
                    ots={sellos[bloque]!.registro.ots}
                    nombreOts={bloque === 'file' && file ? `${file.name}.ots` : undefined}
                  />
                </div>
              )}
              {sellos[bloque] && <EstadoBitcoin registro={sellos[bloque]!.registro} />}
              {informes[bloque] !== undefined && <ConsultaPrueba origen={origen} numero={informes[bloque] ?? null} />}
            </Paso>
          )}

          {/* En el celular, el botón del informe queda fijo abajo de la pantalla. */}
          {huellasListas && (
            <div className="sticky bottom-0 z-20 -mx-5 px-5 py-3 bg-card/95 backdrop-blur-md border-t border-foreground/10 md:static md:mx-0 md:px-0 md:py-0 md:bg-transparent md:backdrop-blur-none md:border-0">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
                <button type="button" onClick={() => void downloadReport(bloque)} disabled={!!generando} className={BOTON_INFORME}>
                  {generando === bloque ? <Loader2 size={14} className="animate-spin" /> : <FileDown size={14} />}
                  {generando === bloque ? 'Armando el informe…' : pdfs[bloque] ? 'Descargar de nuevo' : 'Descargar informe PDF'}
                </button>
                <CompartirInforme archivo={pdfs[bloque] ?? null} origen={origen} />
                <CopiarEscrito texto={escritos[bloque] ?? null} origen={origen} />
              </div>
            </div>
          )}
        </>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
        <div className="p-5 md:p-6 rounded-[1.5rem] bg-accent/5 border border-accent/10 flex items-start gap-4">
          <ShieldCheck size={20} className="text-accent shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-sm font-bold text-foreground">Privacidad</p>
            <p className="text-xs text-foreground/60 leading-relaxed">
              Tu archivo no se sube a internet: todo se calcula en tu dispositivo. Si pedís sellar y registrar, sale solo
              la huella.
            </p>
          </div>
        </div>
        <div className="p-5 md:p-6 rounded-[1.5rem] bg-foreground/5 border border-foreground/10 flex items-start gap-4">
          <AlertTriangle size={20} className="text-foreground/45 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-sm font-bold text-foreground">Uso en un juicio</p>
            <p className="text-xs text-foreground/60 leading-relaxed">
              El informe congela la prueba y la hace verificable. Para más fuerza en un juicio, conviene sumarle un acta
              notarial o una pericia informática.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
