import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Download,
  FileText,
  Info,
  MessageCircle,
  Plus,
  RotateCcw,
  Scale,
  Share2,
  Stamp,
} from 'lucide-react';
import BookingButton from '@/components/BookingButton';
import {
  antiguedadEntre,
  calcular,
  pesos,
  REVISADA,
  VIGENCIA_27742,
  type Agravante,
  type Causa,
  type DatosDespido,
  type Resultado,
} from '@/lib/despido/calculo';
import { CAUSAS } from '@/lib/despido/causas';
import {
  ACLARACION_TOTAL,
  agruparRubros,
  AVISO_SUELDO_ESTIMADO,
  avisoRegistro,
  brutoDesdeMano,
  descargos,
  NO_INCLUYE,
} from '@/lib/despido/presentacion';
import { conCanal, whatsappUrl } from '@/lib/whatsapp';
import { contarUso } from '@/lib/uso';
import { SITE_URL } from '@/data/seo';
import { RUTA_CALCULADORA } from './EnlaceCalculadora';

// Calculadora de indemnización por despido, en tres pasos: el despido → sueldo y pagos →
// resultado, con comparador de ofertas, informe PDF y consulta.
//
// Todo se calcula en el navegador (src/lib/despido/calculo.ts): no se manda nada al servidor.
// Lo cargado se guarda en la pestaña (sessionStorage) para que una recarga no lo borre, y cada
// paso entra en el historial para que el botón «atrás» del celular vuelva al paso anterior en vez
// de salir de la página. Se cuenta sin cookies cuántos empiezan, pasan al paso 2, llegan al
// resultado, comparan una oferta, bajan el PDF, escriben o agendan desde el resultado y comparten
// la calculadora (evento «despido», sin montos ni fechas). Los descargos salen de
// src/lib/despido/presentacion.ts, los mismos que lleva el informe PDF.

type Paso = 1 | 2 | 3;
type Regimen = 'privado' | 'construccion' | 'casas' | 'publico' | 'agrario';
type Registro = 'si' | 'parte' | 'no';
type TipoAgravante = 'ninguna' | Agravante['tipo'];

interface Campos {
  regimen: Regimen;
  causa: Causa;
  ingreso: string;
  egreso: string;
  registro: Registro;
  avisaron: 'no' | 'si';
  diasPreaviso: string;
  tipoSueldo: 'bruto' | 'mano';
  sueldo: string;
  mejorMayor: boolean;
  mejorSueldo: string;
  diasPagados: boolean;
  aguinaldoPagado: boolean;
  vacacionesTomadas: string;
  /** Si el monto a comparar es una oferta o lo que ya le pagaron. */
  tipoOferta: 'oferta' | 'pagado';
  oferta: string;
  agravante: TipoAgravante;
  /** Parto, casamiento o fin del mandato gremial, según el agravante. */
  fechaAgravante: string;
  avisoAgravante: 'si' | 'no';
  tope: string;
  diasVacConvenio: string;
  mesesPrueba: '6' | '8' | '12';
}

const INICIAL: Campos = {
  regimen: 'privado',
  causa: 'sin_causa',
  ingreso: '',
  egreso: '',
  registro: 'si',
  avisaron: 'no',
  diasPreaviso: '',
  tipoSueldo: 'bruto',
  sueldo: '',
  mejorMayor: false,
  mejorSueldo: '',
  diasPagados: false,
  aguinaldoPagado: false,
  vacacionesTomadas: '',
  tipoOferta: 'oferta',
  oferta: '',
  agravante: 'ninguna',
  fechaAgravante: '',
  avisoAgravante: 'si',
  tope: '',
  diasVacConvenio: '',
  mesesPrueba: '6',
};

// --- Lo cargado, guardado en la pestaña ----------------------------------------------------------

const CLAVE = 'calculadora-despido';

function leerGuardado(): Campos | null {
  try {
    const crudo = window.sessionStorage.getItem(CLAVE);
    if (!crudo) return null;
    const campos = { ...INICIAL, ...(JSON.parse(crudo) as Partial<Campos>) };
    return JSON.stringify(campos) === JSON.stringify(INICIAL) ? null : campos;
  } catch {
    return null;
  }
}
function guardar(campos: Campos) {
  try {
    if (JSON.stringify(campos) === JSON.stringify(INICIAL)) return;
    window.sessionStorage.setItem(CLAVE, JSON.stringify(campos));
  } catch {
    // Sin almacenamiento (navegación privada estricta): se sigue sin guardar.
  }
}
function borrarGuardado() {
  try {
    window.sessionStorage.removeItem(CLAVE);
  } catch {
    // Nada que borrar.
  }
}

/** El paso de la entrada actual del historial (el que se cargó al recargar, o al ir atrás). */
const pasoDelHistorial = (): Paso => {
  const p = (window.history.state as { pasoDespido?: number } | null)?.pasoDespido;
  return p === 2 || p === 3 ? p : 1;
};

/** El paso más avanzado al que se puede llegar con lo cargado. */
function pasoPosible(p: Paso, c: Campos): Paso {
  if (p >= 2 && (!c.ingreso || !c.egreso || c.regimen !== 'privado')) return 1;
  if (p === 3 && !(leerMonto(c.sueldo) > 0)) return 2;
  return p;
}

// --- Textos fijos --------------------------------------------------------------------------------

const REGIMENES: { id: Regimen; titulo: string }[] = [
  { id: 'privado', titulo: 'Empresa o comercio' },
  { id: 'construccion', titulo: 'Construcción' },
  { id: 'casas', titulo: 'Casas particulares' },
  { id: 'publico', titulo: 'Estado' },
  { id: 'agrario', titulo: 'Campo' },
];

const FUERA: Record<Exclude<Regimen, 'privado'>, string> = {
  construccion:
    'En la construcción no hay indemnización por antigüedad: rige el fondo de cese laboral de la Ley 22.250, con otras reglas.',
  casas: 'El personal de casas particulares tiene su propio régimen (Ley 26.844), con reglas distintas para el preaviso y la indemnización.',
  publico: 'El empleo público tiene reglas propias según el organismo y el tipo de contrato.',
  agrario: 'El trabajo rural tiene su propio régimen (Ley 26.727).',
};

const ORDEN_CAUSAS: Causa[] = ['sin_causa', 'indirecto', 'con_causa', 'renuncia', 'acuerdo'];
const DETALLE_CAUSA: Record<Causa, string> = {
  sin_causa: 'Te despidieron sin dar un motivo, o con uno que no se puede probar.',
  indirecto: 'Intimaste al empleador por un incumplimiento y te diste por despedido.',
  con_causa: 'Te despidieron invocando una falta tuya.',
  renuncia: 'Mandaste el telegrama de renuncia.',
  acuerdo: 'Te ofrecen, o ya firmaste, un acuerdo de desvinculación.',
};
const ROTULO_EGRESO: Record<Causa, { rotulo: string; ayuda: string }> = {
  sin_causa: { rotulo: 'Fecha del despido', ayuda: 'El día en que te notificaron.' },
  indirecto: { rotulo: 'Fecha del despido', ayuda: 'El día en que le llegó al empleador tu comunicación.' },
  con_causa: { rotulo: 'Fecha del despido', ayuda: 'El día en que te notificaron.' },
  renuncia: { rotulo: 'Fecha de la renuncia', ayuda: 'El día en que le llegó el telegrama al empleador.' },
  acuerdo: { rotulo: 'Fecha de egreso', ayuda: 'El último día de trabajo, o el día en que se firmaría el acuerdo.' },
};

const AGRAVANTES: { id: TipoAgravante; titulo: string }[] = [
  { id: 'ninguna', titulo: 'Nada de esto' },
  { id: 'embarazo', titulo: 'Embarazo o nacimiento' },
  { id: 'matrimonio', titulo: 'Casamiento' },
  { id: 'gremial', titulo: 'Era delegado gremial' },
  { id: 'discriminacion', titulo: 'Discriminación' },
];
const FECHA_AGRAVANTE: Record<'embarazo' | 'matrimonio' | 'gremial', { rotulo: string; ayuda: string; falta: string }> = {
  embarazo: { rotulo: 'Fecha del parto', ayuda: 'Si todavía no nació, la fecha probable.', falta: 'Cargá la fecha del parto.' },
  matrimonio: { rotulo: 'Fecha del casamiento', ayuda: 'El día del civil.', falta: 'Cargá la fecha del casamiento.' },
  gremial: {
    rotulo: 'Fin de tu mandato',
    ayuda: 'Si ya terminó, cuándo terminó: la protección sigue un año más.',
    falta: 'Cargá la fecha en que termina tu mandato.',
  },
};
/** Para el mensaje de WhatsApp: «… con lo especial por embarazo». */
const MOTIVO_AGRAVANTE: Record<Agravante['tipo'], string> = {
  embarazo: 'embarazo',
  matrimonio: 'matrimonio',
  gremial: 'tutela gremial',
  discriminacion: 'discriminación',
};

/** El agravante marcado, listo para el motor (solo en despidos, y con su fecha si la necesita). */
function agravanteDe(c: Campos): Agravante | undefined {
  if (c.causa !== 'sin_causa' && c.causa !== 'indirecto') return undefined;
  if (c.agravante === 'discriminacion') return { tipo: 'discriminacion' };
  if (!c.fechaAgravante) return undefined;
  if (c.agravante === 'gremial') return { tipo: 'gremial', fecha: c.fechaAgravante };
  if (c.agravante === 'embarazo' || c.agravante === 'matrimonio') {
    return { tipo: c.agravante, fecha: c.fechaAgravante, aviso: c.avisoAgravante === 'si' };
  }
  return undefined;
}

const CAMPO =
  'w-full min-h-[48px] bg-background border border-foreground/15 rounded-xl px-4 py-3 text-base text-foreground focus:ring-2 focus:ring-accent focus:border-accent outline-none aria-[invalid=true]:border-red-500';
const ROTULO = 'block text-sm font-bold text-foreground mb-1.5';
const AYUDA = 'block text-[13px] text-foreground/65 leading-snug mt-1.5';
const ERROR_CAMPO = 'block text-[13px] font-bold text-red-600 dark:text-red-400 leading-snug mt-1.5';
const BOTON_PRINCIPAL =
  'w-full sm:w-auto min-h-[52px] inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-foreground text-background font-bold hover:bg-accent hover:text-white transition-colors';
const SUBTITULO = 'text-lg md:text-xl font-black text-foreground font-montserrat';
const ACCION =
  'min-h-[64px] lg:min-h-[52px] flex flex-col lg:flex-row items-center justify-center lg:justify-start gap-1.5 lg:gap-3 rounded-xl border-2 border-foreground/15 bg-background px-2 py-2.5 lg:px-4 text-[13px] lg:text-[15px] font-bold text-foreground text-center leading-tight hover:border-accent transition-colors disabled:opacity-60';

const fecha = (iso: string) => iso.split('-').reverse().join('/');

/** «1.200.000», «1200000,50» o «$ 1.200.000» → 1200000. */
function leerMonto(v: string): number {
  const limpio = v.replace(/[^\d,.]/g, '');
  if (!limpio) return 0;
  // Con coma, la coma es el decimal y los puntos son miles; sin coma, los puntos son miles.
  const n = limpio.includes(',') ? Number(limpio.replace(/\./g, '').replace(',', '.')) : Number(limpio.replace(/\./g, ''));
  return Number.isFinite(n) ? n : 0;
}
const montoLindo = (v: string) => {
  const n = leerMonto(v);
  return n ? n.toLocaleString('es-AR', { maximumFractionDigits: 2 }) : '';
};

/**
 * Lo que se escribe en una fecha → «dd/mm/aaaa». Acepta «2/5/2015», «02052015» o «2-5-2015»:
 * un separador después de un solo dígito lo completa con un cero.
 */
function formatearFecha(v: string): string {
  const largos = [2, 2, 4];
  const partes = ['', '', ''];
  let i = 0;
  for (const c of v) {
    if (/\d/.test(c)) {
      if (partes[i]!.length === largos[i]) i++;
      if (i > 2) break;
      partes[i] += c;
    } else if (/[/.\-\s]/.test(c) && i < 2 && partes[i]!.length > 0) {
      if (partes[i]!.length === 1) partes[i] = `0${partes[i]}`;
      i++;
    }
  }
  return partes.filter(Boolean).join('/');
}

/** «02/05/2015» → «2015-05-02», o null si está incompleta o no existe. */
function leerFecha(t: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(t);
  if (!m) return null;
  const [d, mes, a] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (a < 1900 || a > 2100 || mes < 1 || mes > 12 || d < 1 || d > new Date(Date.UTC(a, mes, 0)).getUTCDate()) return null;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

const unAnioMas = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 1);
  return d.toISOString().slice(0, 10);
};

/** Tamaño del total según su largo, para que entre en una línea (también en la columna angosta). */
function tamanoTotal(texto: string): string {
  if (texto.length > 17) return 'text-[clamp(1.1rem,5vw,2.75rem)] lg:text-[1.3rem]';
  if (texto.length > 15) return 'text-[clamp(1.3rem,6vw,3.25rem)] lg:text-[1.6rem]';
  return 'text-[clamp(1.4rem,6.5vw,3.75rem)] lg:text-[1.85rem]';
}

// --- Piezas --------------------------------------------------------------------------------------

function Pasos({ paso, onIr }: { paso: Paso; onIr: (n: Paso) => void }) {
  const nombres = ['El despido', 'Sueldo y pagos', 'Resultado'];
  return (
    <ol className="flex items-center gap-2 md:gap-3 text-xs md:text-sm font-bold" aria-label="Pasos">
      {nombres.map((n, i) => {
        const numero = (i + 1) as Paso;
        const activo = numero === paso;
        const hecho = numero < paso;
        const contenido = (
          <>
            <span
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs shrink-0 ${
                activo ? 'bg-accent text-white' : hecho ? 'bg-accent/20 text-foreground' : 'bg-foreground/10 text-foreground/60'
              }`}
              aria-hidden="true"
            >
              {numero}
            </span>
            <span className={activo ? 'text-foreground' : 'text-foreground/60 max-sm:hidden'}>{n}</span>
          </>
        );
        return (
          <li key={n} className="flex items-center gap-2 md:gap-3" aria-current={activo ? 'step' : undefined}>
            {hecho ? (
              <button
                type="button"
                onClick={() => onIr(numero)}
                className="flex items-center gap-2 md:gap-3 rounded-full hover:text-accent focus-visible:ring-2 focus-visible:ring-accent outline-none"
                aria-label={`Volver al paso ${numero}: ${n}`}
              >
                {contenido}
              </button>
            ) : (
              contenido
            )}
            {numero < 3 && <span className="w-4 md:w-8 h-px bg-foreground/15" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}

function Opciones<T extends string>({
  nombre,
  leyenda,
  valor,
  onChange,
  opciones,
  columnas = 'sm:grid-cols-2',
  chips = false,
}: {
  nombre: string;
  leyenda: string;
  valor: T;
  onChange: (v: T) => void;
  opciones: { id: T; titulo: string; detalle?: string }[];
  columnas?: string;
  /** Opciones cortas, sin detalle: botones que se acomodan en filas. */
  chips?: boolean;
}) {
  return (
    <fieldset>
      <legend className={ROTULO}>{leyenda}</legend>
      <div className={chips ? 'flex flex-wrap gap-2' : `grid ${/(^| )grid-cols-/.test(columnas) ? '' : 'grid-cols-1 '}${columnas} gap-2.5`}>
        {opciones.map((o) => (
          <label
            key={o.id}
            className={`flex ${chips ? 'items-center gap-2.5 px-4 py-3' : 'items-start gap-3 p-3.5'} rounded-xl border border-foreground/15 bg-background cursor-pointer transition-colors hover:border-accent/60 has-[:checked]:border-accent has-[:checked]:bg-accent/10 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent`}
          >
            <input
              type="radio"
              name={nombre}
              value={o.id}
              checked={valor === o.id}
              onChange={() => onChange(o.id)}
              className={`${chips ? '' : 'mt-1 '}w-4 h-4 accent-[hsl(var(--accent))] shrink-0`}
            />
            <span>
              <span className="block font-bold text-foreground text-[15px] leading-snug">{o.titulo}</span>
              {o.detalle && !chips && <span className="block text-[13px] text-foreground/65 leading-snug mt-0.5">{o.detalle}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Monto({
  id,
  rotulo,
  ayuda,
  aviso,
  valor,
  onChange,
  autoFocus,
}: {
  id: string;
  rotulo: ReactNode;
  ayuda?: ReactNode;
  /** Advertencia que no frena (por ejemplo, un sueldo que parece bajo). */
  aviso?: ReactNode;
  valor: string;
  onChange: (v: string) => void;
  autoFocus?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className={ROTULO}>
        {rotulo}
      </label>
      <div className="relative">
        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-foreground/60 font-bold" aria-hidden="true">
          $
        </span>
        <input
          id={id}
          className={`${CAMPO} pl-9 tabular-nums`}
          inputMode="decimal"
          autoComplete="off"
          placeholder="0"
          value={valor}
          autoFocus={autoFocus}
          aria-describedby={ayuda || aviso ? `${id}-ayuda` : undefined}
          onChange={(e) => onChange(e.target.value.slice(0, 20))}
          onBlur={() => onChange(montoLindo(valor))}
        />
      </div>
      {(ayuda || aviso) && (
        <span id={`${id}-ayuda`}>
          {aviso && <span className="block text-[13px] font-bold text-amber-700 dark:text-amber-400 leading-snug mt-1.5">{aviso}</span>}
          {ayuda && <span className={AYUDA}>{ayuda}</span>}
        </span>
      )}
    </div>
  );
}

function CampoFecha({
  id,
  rotulo,
  ayuda,
  valor,
  onChange,
  mostrarError,
}: {
  id: string;
  rotulo: string;
  ayuda: string;
  valor: string;
  onChange: (iso: string) => void;
  /** Marca el error aunque todavía no se haya salido del campo (al tocar «Siguiente»). */
  mostrarError: boolean;
}) {
  const [texto, setTexto] = useState(() => (valor ? fecha(valor) : ''));
  const [salio, setSalio] = useState(false);
  const problema = !texto
    ? mostrarError
      ? 'Falta esta fecha.'
      : ''
    : texto.length < 10
      ? 'Escribila completa: día, mes y año (por ejemplo, 02/05/2015).'
      : !leerFecha(texto)
        ? 'Esa fecha no existe: revisá el día y el mes.'
        : '';
  const marcar = Boolean(problema) && (salio || mostrarError);
  return (
    <div>
      <label htmlFor={id} className={ROTULO}>
        {rotulo}
      </label>
      <input
        id={id}
        className={`${CAMPO} tabular-nums`}
        inputMode="numeric"
        autoComplete="off"
        placeholder="dd/mm/aaaa"
        maxLength={10}
        value={texto}
        aria-invalid={marcar}
        aria-describedby={`${id}-ayuda`}
        onChange={(e) => {
          const t = formatearFecha(e.target.value);
          setTexto(t);
          onChange(leerFecha(t) ?? '');
        }}
        onBlur={() => setSalio(true)}
      />
      <span id={`${id}-ayuda`} className={marcar ? ERROR_CAMPO : AYUDA} aria-live="polite">
        {marcar ? problema : ayuda}
      </span>
    </div>
  );
}

function Aviso({ children, tono = 'info' }: { children: ReactNode; tono?: 'info' | 'alerta' }) {
  return (
    <div
      className={`flex items-start gap-3 p-4 rounded-xl text-[14px] leading-relaxed ${
        tono === 'alerta'
          ? 'bg-amber-500/10 border border-amber-500/30 text-foreground'
          : 'bg-accent/5 border border-accent/20 text-foreground/85'
      }`}
    >
      <AlertTriangle size={18} className={`shrink-0 mt-0.5 ${tono === 'alerta' ? 'text-amber-600' : 'text-accent'}`} aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

// --- Calculadora ---------------------------------------------------------------------------------

export default function Calculadora({ onPaso }: { onPaso?: (paso: Paso) => void }) {
  const [version, setVersion] = useState(0);
  const [inicial, setInicial] = useState<{ campos: Campos; paso: Paso } | null>(null);

  // Después de hidratar (el HTML del build sale vacío): lo que quedó guardado en esta pestaña.
  useEffect(() => {
    const campos = leerGuardado();
    if (!campos) return;
    setInicial({ campos, paso: pasoPosible(pasoDelHistorial(), campos) });
    setVersion((v) => v + 1);
  }, []);

  const reiniciar = () => {
    borrarGuardado();
    setInicial(null);
    setVersion((v) => v + 1);
    requestAnimationFrame(() => document.getElementById('calculadora')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  return <Formulario key={version} inicial={inicial} onReiniciar={reiniciar} onPaso={onPaso} />;
}

function Formulario({
  inicial,
  onReiniciar,
  onPaso,
}: {
  inicial: { campos: Campos; paso: Paso } | null;
  onReiniciar: () => void;
  onPaso?: (paso: Paso) => void;
}) {
  const [c, setC] = useState<Campos>(inicial?.campos ?? INICIAL);
  const [paso, setPaso] = useState<Paso>(inicial?.paso ?? 1);
  const [verRegimen, setVerRegimen] = useState(false);
  const [nombre, setNombre] = useState('');
  const [error, setError] = useState('');
  const [intentoPaso1, setIntentoPaso1] = useState(false);
  const [intentoPaso2, setIntentoPaso2] = useState(false);
  const [verAgravantes, setVerAgravantes] = useState(false);
  const [verDetalle, setVerDetalle] = useState(false);
  const [generando, setGenerando] = useState(false);
  const [errorPdf, setErrorPdf] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const tituloResultado = useRef<HTMLParagraphElement>(null);
  const alcance = useRef<HTMLDetailsElement>(null);
  const contados = useRef(new Set<string>());
  const actual = useRef({ c, paso });

  const pon =
    <K extends keyof Campos>(k: K) =>
    (v: Campos[K]) => {
      // La primera vez que se toca algo (no cuenta lo que vuelve guardado de la pestaña).
      if (!inicial) contarUnaVez('empezo');
      setC((p) => ({ ...p, [k]: v }));
    };

  useEffect(() => {
    actual.current = { c, paso };
    guardar(c);
  }, [c, paso]);
  useEffect(() => {
    onPaso?.(paso);
  }, [paso, onPaso]);

  const contarUnaVez = (detalle: string) => {
    if (contados.current.has(detalle)) return;
    contados.current.add(detalle);
    contarUso('despido', detalle);
  };

  const mostrar = (n: Paso) => {
    setError('');
    setPaso(n);
    // Que el paso nuevo empiece arriba (en el celular el formulario es largo).
    requestAnimationFrame(() => {
      const top = caja.current?.getBoundingClientRect().top ?? 0;
      if (top < 0 || top > window.innerHeight * 0.4) caja.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  // Cada paso hacia adelante es una entrada del historial: «atrás» vuelve al paso anterior.
  const irA = (n: Paso) => {
    if (n === paso) return;
    if (n > paso) {
      window.history.pushState({ ...(window.history.state as object | null), pasoDespido: n }, '');
      mostrar(n);
    } else if (pasoDelHistorial() === paso) {
      window.history.go(n - paso);
    } else {
      mostrar(n);
    }
  };
  useEffect(() => {
    const alVolver = () => {
      const { c: campos, paso: ahora } = actual.current;
      const destino = pasoPosible(pasoDelHistorial(), campos);
      if (destino !== ahora) mostrar(destino);
    };
    window.addEventListener('popstate', alVolver);
    return () => window.removeEventListener('popstate', alVolver);
  }, []);

  const reiniciar = () => {
    if (paso > 1 && pasoDelHistorial() === paso) window.history.go(1 - paso);
    onReiniciar();
  };

  const preguntaPreaviso = c.causa !== 'renuncia';
  const despido = c.causa === 'sin_causa' || c.causa === 'indirecto';
  const enMano = c.tipoSueldo === 'mano' && c.registro === 'si';
  const aBruto = (v: string) => (enMano ? brutoDesdeMano(leerMonto(v)) : leerMonto(v));

  const datos: DatosDespido | null = useMemo(() => {
    const s = aBruto(c.sueldo);
    if (!c.ingreso || !c.egreso || !s) return null;
    const mejor = c.mejorMayor ? aBruto(c.mejorSueldo) : 0;
    return {
      ingreso: c.ingreso,
      egreso: c.egreso,
      causa: c.causa,
      sueldo: s,
      mejorSueldo: mejor > s ? mejor : undefined,
      topeConvenio: leerMonto(c.tope) || undefined,
      diasPreavisoDados: preguntaPreaviso && c.avisaron === 'si' ? Math.max(0, Math.round(Number(c.diasPreaviso) || 0)) : 0,
      diasDelMesPagados: c.diasPagados,
      aguinaldoPagado: c.aguinaldoPagado,
      vacacionesTomadas: Math.max(0, Math.round(Number(c.vacacionesTomadas) || 0)),
      mesesPrueba: Number(c.mesesPrueba) as 6 | 8 | 12,
      diasVacacionesConvenio: Math.round(Number(c.diasVacConvenio) || 0) || undefined,
      agravante: agravanteDe(c),
    };
    // aBruto depende de enMano, que sale de c.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c, preguntaPreaviso]);

  const resultado: Resultado | null = useMemo(() => {
    if (paso !== 3 || !datos) return null;
    try {
      return calcular(datos);
    } catch {
      return null;
    }
  }, [paso, datos]);

  const hayResultado = Boolean(resultado);
  useEffect(() => {
    if (!hayResultado) return;
    contarUnaVez(`resultado-${c.causa.replace('_', '-')}`);
    if (datos?.agravante) contarUnaVez(`agravante-${datos.agravante.tipo}`);
    tituloResultado.current?.focus({ preventScroll: true });
    // Solo al llegar al resultado, no cada vez que se recalcula.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hayResultado]);

  const fechasBien = Boolean(c.ingreso && c.egreso && c.egreso >= c.ingreso);
  const antiguedad = fechasBien ? antiguedadEntre(c.ingreso, c.egreso) : '';
  const anterior = Boolean(c.egreso) && c.egreso < VIGENCIA_27742;
  const fuera = c.regimen !== 'privado';
  const anioEgreso = c.egreso ? c.egreso.slice(0, 4) : 'este año';

  useEffect(() => {
    if (fuera) contarUnaVez(`fuera-${c.regimen}`);
  }, [fuera, c.regimen]);
  useEffect(() => {
    if (anterior) contarUnaVez('anterior-2024');
  }, [anterior]);

  const validarPaso1 = (e: FormEvent) => {
    e.preventDefault();
    setIntentoPaso1(true);
    if (fuera || anterior) return;
    const rotuloEgreso = ROTULO_EGRESO[c.causa].rotulo.toLowerCase();
    if (!c.ingreso || !c.egreso) return setError('Revisá las dos fechas.');
    if (c.ingreso < '1950-01-01') return setError('Revisá la fecha de ingreso.');
    if (c.egreso < c.ingreso) return setError(`La ${rotuloEgreso} es anterior a la de ingreso.`);
    if (c.egreso > unAnioMas()) return setError(`La ${rotuloEgreso} está muy adelante: revisala.`);
    contarUnaVez('paso-2');
    irA(2);
  };
  const validarPaso2 = (e: FormEvent) => {
    e.preventDefault();
    setIntentoPaso2(true);
    if (preguntaPreaviso && c.avisaron === 'si' && !(Number(c.diasPreaviso) > 0)) {
      return setError('Indicá con cuántos días de anticipación te avisaron.');
    }
    if (!(leerMonto(c.sueldo) > 0)) return setError(enMano ? 'Cargá lo que cobrás en mano por mes.' : 'Cargá tu sueldo bruto mensual.');
    if (c.mejorMayor && !(leerMonto(c.mejorSueldo) > leerMonto(c.sueldo))) {
      return setError('El mejor sueldo tiene que ser más alto que el último. Si no lo es, destildá la opción.');
    }
    if (despido && (c.agravante === 'embarazo' || c.agravante === 'matrimonio' || c.agravante === 'gremial') && !c.fechaAgravante) {
      return setError(FECHA_AGRAVANTE[c.agravante].falta);
    }
    irA(3);
  };

  const montoSueldo = leerMonto(c.sueldo);
  const montoOferta = leerMonto(c.oferta);
  const pagado = c.tipoOferta === 'pagado';
  // Una oferta se compara con lo que daría un despido sin causa; lo ya pagado, con lo que se debe
  // (en un acuerdo, lo que se debe es lo pactado: se sigue comparando con el despido sin causa).
  const conSinCausa = resultado?.totalSinCausa !== undefined && !(pagado && c.causa !== 'acuerdo');
  const referencia = resultado ? (conSinCausa ? resultado.totalSinCausa! : resultado.total) : 0;
  const porcentaje = referencia ? Math.round((montoOferta / referencia) * 100) : 0;
  const agravado = resultado?.agravado;
  const grupos = resultado ? agruparRubros(resultado) : [];
  const avisoNegro = avisoRegistro(c.registro);

  const mensajeWhatsapp = resultado
    ? conCanal(
        `Hola, hice la cuenta de indemnización en la web (${CAUSAS[c.causa].toLowerCase()}, ingreso ${fecha(c.ingreso)}, egreso ${fecha(c.egreso)}). ` +
          `Me da ${pesos(referencia)}` +
          (agravado && datos?.agravante
            ? ` (${pesos(agravado.totalCon)} con la indemnización especial por ${MOTIVO_AGRAVANTE[datos.agravante.tipo]})`
            : '') +
          '.' +
          (montoOferta ? ` ${pagado ? 'Me pagaron' : 'Me ofrecen'} ${pesos(montoOferta)}.` : '') +
          ' ¿Lo revisamos con mis recibos?',
      )
    : '';

  const descargar = async () => {
    if (!datos || !resultado) return;
    setGenerando(true);
    setErrorPdf(false);
    try {
      const { descargarInformeDespido } = await import('@/lib/despido/informe');
      await descargarInformeDespido({
        datos,
        resultado,
        oferta: montoOferta || undefined,
        tipoOferta: c.tipoOferta,
        registro: c.registro,
        nombre: nombre.trim() || undefined,
        sueldoEnMano: enMano ? montoSueldo : undefined,
      });
      contarUso('despido', 'pdf');
    } catch {
      setErrorPdf(true);
    } finally {
      setGenerando(false);
    }
  };

  const compartir = async () => {
    contarUnaVez('compartir');
    const url = `${SITE_URL}${RUTA_CALCULADORA}?utm_source=compartida`;
    const texto = 'Calculadora de indemnización por despido: cuánto te corresponde, rubro por rubro. Gratis y sin registrarte.';
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Calculadora de indemnización por despido', text: texto, url });
      } catch {
        // Cerró el menú de compartir.
      }
      return;
    }
    // Sin menú de compartir (algunas computadoras): WhatsApp, para elegir a quién mandarlo.
    window.open(`https://wa.me/?text=${encodeURIComponent(`${texto} ${url}`)}`, '_blank', 'noopener,noreferrer');
  };

  const abrirAlcance = () => {
    if (!alcance.current) return;
    alcance.current.open = true;
    alcance.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const irAOferta = () => {
    document.getElementById('comparar')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    document.getElementById('oferta')?.focus({ preventScroll: true });
  };

  const mensajeError = error && (
    <p role="alert" className="text-sm font-bold text-red-600 dark:text-red-400">
      {error}
    </p>
  );

  return (
    <div
      ref={caja}
      id="calculadora"
      className="scroll-mt-24 rounded-[1.5rem] md:rounded-[2rem] bg-card border border-foreground/10 shadow-xl p-5 md:p-10"
    >
      <div className="flex flex-col gap-6 md:gap-8">
        <Pasos paso={paso} onIr={irA} />

        {paso === 1 && (
          <form noValidate onSubmit={validarPaso1} className="flex flex-col gap-6">
            {fuera || verRegimen ? (
              <Opciones<Regimen>
                nombre="regimen"
                leyenda="¿Dónde trabajabas?"
                valor={c.regimen}
                onChange={pon('regimen')}
                opciones={REGIMENES}
                chips
              />
            ) : (
              <p className="text-[13px] text-foreground/70 leading-relaxed -mb-2">
                Para empleo privado: empresas, comercios, industria y servicios.{' '}
                <button
                  type="button"
                  onClick={() => setVerRegimen(true)}
                  className="text-left font-bold text-foreground underline underline-offset-4 hover:text-accent"
                >
                  ¿Construcción, casas particulares, Estado o campo?
                </button>
              </p>
            )}

            {fuera ? (
              <div className="flex flex-col gap-4">
                <Aviso tono="alerta">
                  {FUERA[c.regimen as Exclude<Regimen, 'privado'>]} Esta calculadora no lo cubre: hacemos la cuenta con tu caso en el
                  diagnóstico inicial, sin cargo.
                </Aviso>
                <div className="flex flex-col sm:flex-row gap-3">
                  <BookingButton source="calc-despido-fuera" area="laboral-y-art" label="Diagnóstico inicial sin cargo" variant="primary" />
                </div>
              </div>
            ) : (
              <>
                <Opciones<Causa>
                  nombre="causa"
                  leyenda="¿Cómo terminó la relación?"
                  valor={c.causa}
                  onChange={pon('causa')}
                  opciones={ORDEN_CAUSAS.map((x) => ({ id: x, titulo: CAUSAS[x], detalle: DETALLE_CAUSA[x] }))}
                />

                <div className="flex flex-col gap-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <CampoFecha
                      id="ingreso"
                      rotulo="Fecha de ingreso"
                      ayuda="Si volviste a entrar antes de los 2 años, la del primer ingreso."
                      valor={c.ingreso}
                      onChange={pon('ingreso')}
                      mostrarError={intentoPaso1}
                    />
                    <CampoFecha
                      id="egreso"
                      rotulo={ROTULO_EGRESO[c.causa].rotulo}
                      ayuda={ROTULO_EGRESO[c.causa].ayuda}
                      valor={c.egreso}
                      onChange={pon('egreso')}
                      mostrarError={intentoPaso1}
                    />
                  </div>
                  {antiguedad && !anterior && (
                    <p className="text-[14px] text-foreground/80" aria-live="polite">
                      Antigüedad: <strong className="text-foreground">{antiguedad}</strong>.
                    </p>
                  )}
                </div>

                {anterior && (
                  <div className="flex flex-col gap-4">
                    <Aviso tono="alerta">
                      Para despidos anteriores al 9/7/2024 regían multas que esta calculadora no suma (leyes 24.013 y 25.323). Hacemos
                      la cuenta con tu caso en el diagnóstico inicial, sin cargo.
                    </Aviso>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <BookingButton source="calc-despido-anterior" area="laboral-y-art" label="Diagnóstico inicial sin cargo" variant="primary" />
                    </div>
                  </div>
                )}
              </>
            )}

            {mensajeError}
            {!fuera && !anterior && (
              <div className="flex justify-end">
                <button type="submit" className={BOTON_PRINCIPAL}>
                  Siguiente <ArrowRight size={18} aria-hidden="true" />
                </button>
              </div>
            )}
          </form>
        )}

        {paso === 2 && (
          <form noValidate onSubmit={validarPaso2} className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-foreground/[0.04] px-4 py-3 text-[13px] text-foreground/75">
              <span className="font-bold text-foreground">{CAUSAS[c.causa]}</span>
              <span className="tabular-nums">
                {fecha(c.ingreso)} al {fecha(c.egreso)}
              </span>
              <span>{antiguedad}</span>
              <button type="button" onClick={() => irA(1)} className="ml-auto font-bold text-foreground underline underline-offset-4 hover:text-accent">
                Cambiar
              </button>
            </div>

            <Opciones<Registro>
              nombre="registro"
              leyenda="¿Estabas registrado (en blanco)?"
              valor={c.registro}
              onChange={pon('registro')}
              columnas="sm:grid-cols-3"
              opciones={[
                { id: 'si', titulo: 'Sí, todo en blanco' },
                { id: 'parte', titulo: 'En parte', detalle: 'Una parte del sueldo en negro, o con otra fecha o categoría' },
                { id: 'no', titulo: 'No, todo en negro' },
              ]}
            />

            {preguntaPreaviso && (
              <div className="flex flex-col gap-3">
                <Opciones<'no' | 'si'>
                  nombre="avisaron"
                  leyenda="¿Te avisaron con anticipación (preaviso)?"
                  valor={c.avisaron}
                  onChange={pon('avisaron')}
                  opciones={[
                    { id: 'no', titulo: 'No, fue de un día para el otro' },
                    { id: 'si', titulo: 'Sí, me avisaron antes' },
                  ]}
                />
                {c.avisaron === 'si' && (
                  <div className="max-w-xs">
                    <label htmlFor="dias-preaviso" className={ROTULO}>
                      ¿Cuántos días antes?
                    </label>
                    <input
                      id="dias-preaviso"
                      className={CAMPO}
                      inputMode="numeric"
                      value={c.diasPreaviso}
                      onChange={(e) => pon('diasPreaviso')(e.target.value.replace(/\D/g, '').slice(0, 3))}
                    />
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-col gap-3">
              {c.registro === 'si' && (
                <Opciones<'bruto' | 'mano'>
                  nombre="tipo-sueldo"
                  leyenda="¿Qué monto sabés?"
                  valor={c.tipoSueldo}
                  onChange={pon('tipoSueldo')}
                  chips
                  opciones={[
                    { id: 'bruto', titulo: 'El bruto del recibo' },
                    { id: 'mano', titulo: 'Lo que cobro en mano' },
                  ]}
                />
              )}
              <Monto
                id="sueldo"
                rotulo={enMano ? 'Lo que cobrás en mano por mes' : 'Tu sueldo bruto mensual'}
                valor={c.sueldo}
                onChange={pon('sueldo')}
                aviso={
                  montoSueldo > 0 && montoSueldo < 100000
                    ? '¿Es el sueldo de un mes completo? Revisá que no le falten ceros.'
                    : montoSueldo > 100000000
                      ? 'Es un sueldo muy alto: revisá que no le sobren ceros.'
                      : undefined
                }
                ayuda={
                  enMano ? (
                    montoSueldo > 0 ? (
                      <>
                        Bruto estimado: <strong className="text-foreground tabular-nums">{pesos(brutoDesdeMano(montoSueldo))}</strong>, sumando un 17 %
                        de aportes. Con el recibo, la cuenta es más exacta.
                      </>
                    ) : (
                      'Lo que te depositan por mes, sin aguinaldo ni vacaciones. Le sumamos los aportes para estimar el bruto.'
                    )
                  ) : c.registro === 'si' ? (
                    'El total bruto del recibo, antes de los descuentos, más las sumas no remunerativas que cobrás todos los meses. Sin aguinaldo ni vacaciones.'
                  ) : (
                    'Lo que cobrabas de verdad por mes, sumando lo que te pagaban en negro. Sin aguinaldo ni vacaciones.'
                  )
                }
              />
            </div>

            <div className="flex flex-col gap-3">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={c.mejorMayor}
                  onChange={(e) => pon('mejorMayor')(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-[hsl(var(--accent))] shrink-0"
                />
                <span className="text-[15px] text-foreground leading-snug">
                  <span className="font-bold">Mi mejor sueldo del último año fue más alto</span>
                  <span className="block text-[13px] text-foreground/65 mt-0.5">
                    Por horas extra, comisiones o un mes con más trabajo. La indemnización se calcula con el mejor.
                  </span>
                </span>
              </label>
              {c.mejorMayor && (
                <Monto
                  id="mejor-sueldo"
                  rotulo={enMano ? 'Tu mejor mes del último año, en mano' : 'Tu mejor sueldo bruto del último año'}
                  valor={c.mejorSueldo}
                  onChange={pon('mejorSueldo')}
                  ayuda="Si lo variable cambia mes a mes, el promedio de los últimos 6 meses (o del año, si te conviene)."
                />
              )}
            </div>

            <fieldset className="flex flex-col gap-3">
              <legend className={ROTULO}>¿Ya te pagaron algo de esto?</legend>
              <label className="flex items-start gap-3 cursor-pointer text-[15px] text-foreground">
                <input
                  type="checkbox"
                  checked={c.diasPagados}
                  onChange={(e) => pon('diasPagados')(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-[hsl(var(--accent))] shrink-0"
                />
                Los días que trabajé en el mes del egreso
              </label>
              <label className="flex items-start gap-3 cursor-pointer text-[15px] text-foreground">
                <input
                  type="checkbox"
                  checked={c.aguinaldoPagado}
                  onChange={(e) => pon('aguinaldoPagado')(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-[hsl(var(--accent))] shrink-0"
                />
                El aguinaldo proporcional de este semestre
              </label>
            </fieldset>

            <div className="max-w-md">
              <label htmlFor="vacaciones" className={ROTULO}>
                Días de vacaciones de {anioEgreso} que ya te tomaste
              </label>
              <input
                id="vacaciones"
                className={`${CAMPO} max-w-xs`}
                inputMode="numeric"
                placeholder="0"
                value={c.vacacionesTomadas}
                aria-describedby="vacaciones-ayuda"
                onChange={(e) => pon('vacacionesTomadas')(e.target.value.replace(/\D/g, '').slice(0, 2))}
              />
              <span id="vacaciones-ayuda" className={AYUDA}>
                Las que te tomaste en el verano suelen ser del año anterior: esas no van. Si no sabés, dejalo vacío.
              </span>
            </div>

            {despido &&
              (verAgravantes || c.agravante !== 'ninguna' ? (
                <div className="flex flex-col gap-4 rounded-xl border border-foreground/10 bg-foreground/[0.03] p-4">
                  <div>
                    <Opciones<TipoAgravante>
                      nombre="agravante"
                      leyenda="¿Pasó algo de esto cuando te despidieron?"
                      valor={c.agravante}
                      onChange={(v) => {
                        pon('agravante')(v);
                        pon('fechaAgravante')('');
                      }}
                      chips
                      opciones={AGRAVANTES}
                    />
                    <span className={AYUDA}>Pueden sumar una indemnización especial. La mostramos aparte, con lo que hace falta para cobrarla.</span>
                  </div>
                  {(c.agravante === 'embarazo' || c.agravante === 'matrimonio' || c.agravante === 'gremial') && (
                    <div className="grid sm:grid-cols-2 gap-4 sm:items-start">
                      <CampoFecha
                        key={c.agravante}
                        id="fecha-agravante"
                        rotulo={FECHA_AGRAVANTE[c.agravante].rotulo}
                        ayuda={FECHA_AGRAVANTE[c.agravante].ayuda}
                        valor={c.fechaAgravante}
                        onChange={pon('fechaAgravante')}
                        mostrarError={intentoPaso2}
                      />
                      {c.agravante !== 'gremial' && (
                        <Opciones<'si' | 'no'>
                          nombre="aviso-agravante"
                          leyenda={c.agravante === 'embarazo' ? '¿Le avisaste del embarazo al empleador?' : '¿Le avisaste del casamiento al empleador?'}
                          valor={c.avisoAgravante}
                          onChange={pon('avisoAgravante')}
                          chips
                          opciones={[
                            { id: 'si', titulo: c.agravante === 'embarazo' ? 'Sí, con certificado' : 'Sí, por escrito' },
                            { id: 'no', titulo: 'No' },
                          ]}
                        />
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setVerAgravantes(true)}
                  className="self-start inline-flex items-start gap-2 text-left text-[15px] font-bold text-foreground hover:text-accent"
                >
                  <Plus size={18} className="text-accent shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="underline underline-offset-4 decoration-foreground/30">¿Embarazo, casamiento, delegado gremial o discriminación?</span>
                </button>
              ))}

            {c.causa === 'acuerdo' && (
              <Monto
                id="oferta-paso2"
                rotulo={
                  <>
                    {pagado ? '¿Cuánto te pagaron, en total?' : '¿Cuánto te ofrecen, en total?'}{' '}
                    <span className="font-normal text-foreground/60">(opcional)</span>
                  </>
                }
                valor={c.oferta}
                onChange={pon('oferta')}
                ayuda="Todo junto: la suma del acuerdo y lo que te paguen de días, vacaciones y aguinaldo. Lo comparamos con lo que te corresponde."
              />
            )}

            <details className="group rounded-xl border border-foreground/10 bg-foreground/[0.03]">
              <summary className="flex items-center gap-2 p-4 cursor-pointer list-none text-[15px] font-bold text-foreground [&::-webkit-details-marker]:hidden">
                <Plus size={18} className="text-accent transition-transform group-open:rotate-45" aria-hidden="true" />
                Más datos, si estás en convenio
              </summary>
              <div className="px-4 pb-5 flex flex-col gap-5">
                <Monto
                  id="tope"
                  rotulo="Tope de la indemnización de tu convenio"
                  valor={c.tope}
                  onChange={pon('tope')}
                  ayuda="Solo pesa en sueldos altos. Si no lo sabés, dejalo vacío: aun con tope, la base no baja del 67 % de tu sueldo."
                />
                <div className="max-w-xs">
                  <label htmlFor="vac-convenio" className={ROTULO}>
                    Días de vacaciones por año de tu convenio
                  </label>
                  <input
                    id="vac-convenio"
                    className={CAMPO}
                    inputMode="numeric"
                    value={c.diasVacConvenio}
                    onChange={(e) => pon('diasVacConvenio')(e.target.value.replace(/\D/g, '').slice(0, 2))}
                  />
                  <span className={AYUDA}>Solo si tu convenio da más días que la ley (14, 21, 28 o 35 según la antigüedad).</span>
                </div>
                {c.ingreso >= VIGENCIA_27742 && (
                  <Opciones<'6' | '8' | '12'>
                    nombre="prueba"
                    leyenda="Período de prueba de tu convenio"
                    valor={c.mesesPrueba}
                    onChange={pon('mesesPrueba')}
                    columnas="grid-cols-3"
                    opciones={[
                      { id: '6', titulo: '6 meses' },
                      { id: '8', titulo: '8 meses' },
                      { id: '12', titulo: '12 meses' },
                    ]}
                  />
                )}
              </div>
            </details>

            {mensajeError}
            <div className="flex flex-col-reverse sm:flex-row sm:justify-between gap-3">
              <button
                type="button"
                onClick={() => irA(1)}
                className="min-h-[52px] inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl text-foreground/75 hover:text-foreground font-bold"
              >
                <ArrowLeft size={18} aria-hidden="true" /> Volver
              </button>
              <button type="submit" className={BOTON_PRINCIPAL}>
                Ver cuánto me corresponde <ArrowRight size={18} aria-hidden="true" />
              </button>
            </div>
          </form>
        )}

        {paso === 3 && resultado && datos && (
          <div className="flex flex-col gap-7 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8 lg:items-start">
            {/* Total y acciones: arriba en el celular, columna fija a la derecha en la computadora. */}
            <div className="flex flex-col gap-3 lg:col-start-2 lg:row-start-1 lg:sticky lg:top-28">
              <div className="rounded-2xl bg-[#0a1929] text-white p-4 sm:p-5 md:p-8 lg:p-6">
                <p ref={tituloResultado} tabIndex={-1} className="text-[11px] font-black uppercase tracking-widest text-white/70 mb-2 outline-none">
                  {despido ? 'Te corresponden' : 'Tu liquidación final'}
                </p>
                <p className={`${tamanoTotal(pesos(resultado.total))} font-black font-montserrat tabular-nums leading-none whitespace-nowrap`} aria-live="polite">
                  {pesos(resultado.total)}
                </p>
                {resultado.totalSinCausa !== undefined && (
                  <p className="mt-3 text-white/85 text-[15px]">
                    Si fuera un despido sin causa:{' '}
                    <strong className="text-white tabular-nums whitespace-nowrap">{pesos(resultado.totalSinCausa)}</strong>
                  </p>
                )}
                {agravado && (
                  <p className="mt-3 text-white/85 text-[15px]">
                    {agravado.presunta ? 'Con la indemnización especial' : 'Si se prueba el motivo'}:{' '}
                    <strong className="text-white tabular-nums whitespace-nowrap">{pesos(agravado.totalCon)}</strong>
                  </p>
                )}
                {montoOferta > 0 && (
                  <p className={`mt-2 text-[15px] font-bold ${montoOferta >= referencia ? 'text-emerald-300' : 'text-amber-300'}`}>
                    {pagado ? 'Te pagaron' : 'Te ofrecen'} <span className="tabular-nums whitespace-nowrap">{pesos(montoOferta)}</span>:{' '}
                    {porcentaje} %{conSinCausa ? ' de un despido sin causa' : ' de la cuenta'}.
                  </p>
                )}
                <p className="mt-4 text-[13px] text-white/70 leading-relaxed">
                  Reglas vigentes al {fecha(datos.egreso)} ({resultado.regimen === 'ley-27802' ? 'Ley 27.802' : 'Ley 27.742'}). Antigüedad:{' '}
                  {antiguedad}.
                </p>
                <p className="mt-3 pt-3 border-t border-white/15 text-[13px] text-white/80 leading-relaxed flex items-start gap-2">
                  <Info size={14} className="shrink-0 mt-[3px] text-white/70" aria-hidden="true" />
                  <span>
                    {ACLARACION_TOTAL}{' '}
                    <button type="button" onClick={abrirAlcance} className="font-bold text-white underline underline-offset-4 hover:text-white/80">
                      Alcance y limitaciones
                    </button>
                  </span>
                </p>
              </div>

              <div className="grid grid-cols-3 lg:grid-cols-1 gap-2">
                <button type="button" onClick={descargar} disabled={generando} className={ACCION}>
                  <Download size={18} className="text-accent shrink-0" aria-hidden="true" />
                  <span>
                    {generando ? 'Armando…' : 'Bajar PDF'}
                    {!generando && <span className="max-lg:hidden"> con el detalle</span>}
                  </span>
                </button>
                <a
                  href={whatsappUrl(mensajeWhatsapp)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => contarUnaVez('whatsapp')}
                  className={ACCION}
                >
                  <MessageCircle size={18} className="text-[var(--whatsapp-green)] shrink-0" aria-hidden="true" />
                  <span>
                    <span className="lg:hidden">WhatsApp</span>
                    <span className="max-lg:hidden">Mandar la cuenta por WhatsApp</span>
                  </span>
                </a>
                <button type="button" onClick={irAOferta} className={ACCION}>
                  <Scale size={18} className="text-accent shrink-0" aria-hidden="true" />
                  {montoOferta > 0 ? (pagado ? 'Ver lo pagado' : 'Ver la oferta') : 'Comparar oferta'}
                </button>
              </div>
              {errorPdf && (
                <p role="alert" className="text-sm font-bold text-red-600 dark:text-red-400">
                  No se pudo armar el informe. Probá de nuevo; si sigue, mandanos la cuenta por WhatsApp.
                </p>
              )}
            </div>

            <div className="flex flex-col gap-7 min-w-0 lg:col-start-1 lg:row-start-1">
              <div className="flex flex-col gap-5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h3 className={`${SUBTITULO} shrink-0`}>Rubro por rubro</h3>
                  <button
                    type="button"
                    onClick={() => setVerDetalle((v) => !v)}
                    aria-expanded={verDetalle}
                    className="md:hidden inline-flex items-center gap-1 text-[13px] font-bold text-foreground/75 hover:text-foreground whitespace-nowrap"
                  >
                    {verDetalle ? 'Ocultar detalle' : 'Ver detalle'}
                    <ChevronDown size={16} className={`transition-transform ${verDetalle ? 'rotate-180' : ''}`} aria-hidden="true" />
                  </button>
                </div>
                {grupos.map((g) => (
                  <div key={g.titulo}>
                    {grupos.length > 1 && <h4 className="text-[12px] font-black uppercase tracking-widest text-accent mb-1">{g.titulo}</h4>}
                    <ul className="divide-y divide-foreground/10 border-y border-foreground/10">
                      {g.rubros.map((r) => (
                        <li key={r.id} className={`flex flex-col gap-1 ${verDetalle ? 'py-4' : 'py-3 md:py-4'}`}>
                          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                            <span className="font-bold text-foreground text-[15px] md:text-base">{r.nombre}</span>
                            <span className="ml-auto font-black text-foreground tabular-nums whitespace-nowrap">{pesos(r.monto)}</span>
                          </div>
                          <p className={`text-[13px] md:text-sm text-foreground/70 leading-relaxed ${verDetalle ? '' : 'hidden md:block'}`}>
                            {r.detalle} <span className="text-foreground/60">{r.norma}.</span>
                          </p>
                        </li>
                      ))}
                    </ul>
                    {grupos.length > 1 && (
                      <div className="flex items-baseline justify-between gap-4 pt-3 text-[15px]">
                        <span className="font-bold text-foreground/75">Subtotal</span>
                        <span className="font-black text-foreground tabular-nums whitespace-nowrap">{pesos(g.subtotal)}</span>
                      </div>
                    )}
                  </div>
                ))}
                {grupos.length > 1 && (
                  <div className="flex items-baseline justify-between gap-4 rounded-xl bg-foreground/[0.05] px-4 py-3">
                    <span className="font-black text-foreground">Total</span>
                    <span className="font-black text-foreground tabular-nums whitespace-nowrap text-lg">{pesos(resultado.total)}</span>
                  </div>
                )}
              </div>

              {agravado && (
                <div className="rounded-2xl border-2 border-amber-500/40 bg-amber-500/5 p-5 md:p-6 flex flex-col gap-3">
                  <p className="text-[12px] font-black uppercase tracking-widest text-amber-700 dark:text-amber-400">
                    {agravado.presunta ? 'Además, por lo que marcaste' : 'Podría sumarse, si se prueba'}
                  </p>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <h3 className="font-black text-foreground text-[16px] md:text-lg leading-snug">{agravado.rubro.nombre}</h3>
                    <span className="ml-auto font-black text-foreground tabular-nums whitespace-nowrap text-lg">{pesos(agravado.rubro.monto)}</span>
                  </div>
                  <p className="text-[14px] text-foreground/75 leading-relaxed">
                    {agravado.rubro.detalle} <span className="text-foreground/60">{agravado.rubro.norma}.</span>
                  </p>
                  <p className="text-[14px] text-foreground/85 leading-relaxed">
                    <strong className="text-foreground">De qué depende.</strong> {agravado.condicion}
                  </p>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 rounded-xl bg-foreground/[0.05] px-4 py-3">
                    <span className="font-black text-foreground">Total con esta indemnización</span>
                    <span className="ml-auto font-black text-foreground tabular-nums whitespace-nowrap text-lg">{pesos(agravado.totalCon)}</span>
                  </div>
                </div>
              )}

              {(resultado.avisos.length > 0 || avisoNegro || enMano) && (
                <div className="flex flex-col gap-3">
                  {enMano && <Aviso>{AVISO_SUELDO_ESTIMADO}</Aviso>}
                  {avisoNegro && <Aviso tono="alerta">{avisoNegro}</Aviso>}
                  {resultado.avisos.map((a) => (
                    <Aviso key={a}>{a}</Aviso>
                  ))}
                </div>
              )}

              <div>
                <h3 className={`${SUBTITULO} mb-3`}>Puede corresponderte más si…</h3>
                <ul className="list-disc pl-5 space-y-1.5 text-[15px] text-foreground/80 leading-relaxed">
                  {resultado.puedeCorresponderMas.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                  <li>Vas a juicio: se suman intereses desde el despido.</li>
                </ul>
              </div>

              <div id="comparar" className="scroll-mt-28 rounded-2xl border-2 border-accent/30 p-5 md:p-6 flex flex-col gap-4">
                <div className="flex items-center gap-3">
                  <Scale size={22} className="text-accent shrink-0" aria-hidden="true" />
                  <h3 className={SUBTITULO}>¿Te ofrecieron algo o ya te pagaron?</h3>
                </div>
                <Opciones<'oferta' | 'pagado'>
                  nombre="tipo-oferta"
                  leyenda="¿Qué querés comparar con la cuenta?"
                  valor={c.tipoOferta}
                  onChange={pon('tipoOferta')}
                  chips
                  opciones={[
                    { id: 'oferta', titulo: 'Lo que me ofrecen' },
                    { id: 'pagado', titulo: 'Lo que ya me pagaron' },
                  ]}
                />
                <Monto
                  id="oferta"
                  rotulo={pagado ? 'Escribí el total que te pagaron' : 'Escribí el monto total que te ofrecen'}
                  ayuda={
                    pagado
                      ? 'Todo lo que cobraste por el despido y la liquidación final, sumado. Si te lo pagaron en cuotas, sumalas.'
                      : 'Todo junto: la indemnización y lo que te paguen de días, vacaciones y aguinaldo.'
                  }
                  valor={c.oferta}
                  onChange={(v) => {
                    pon('oferta')(v);
                    if (leerMonto(v) > 0) contarUnaVez(pagado ? 'comparar-pagado' : 'comparar');
                  }}
                />
                {montoOferta > 0 && (
                  <div className="flex flex-col gap-2.5" aria-live="polite">
                    <div className="flex items-center gap-3">
                      <div className="h-2.5 flex-1 rounded-full bg-foreground/10 overflow-hidden" aria-hidden="true">
                        <div
                          className={`h-full rounded-full ${montoOferta >= referencia ? 'bg-emerald-600' : 'bg-amber-500'}`}
                          style={{ width: `${Math.min(100, porcentaje)}%` }}
                        />
                      </div>
                      <span className="text-sm font-black tabular-nums text-foreground w-14 text-right">{porcentaje} %</span>
                    </div>
                    <p className="text-[15px] leading-relaxed text-foreground">
                      {pagado ? (
                        montoOferta >= referencia ? (
                          <>
                            Lo que te pagaron cubre lo que da la cuenta.
                            {c.causa === 'con_causa' && resultado.totalSinCausa !== undefined && (
                              <>
                                {' '}
                                Si la causa del despido no es cierta, podría corresponderte lo de un despido sin causa:{' '}
                                <span className="tabular-nums whitespace-nowrap">{pesos(resultado.totalSinCausa)}</span>.
                              </>
                            )}
                          </>
                        ) : c.causa === 'acuerdo' ? (
                          <>
                            Te pagaron <strong className="tabular-nums whitespace-nowrap">{pesos(referencia - montoOferta)}</strong> menos de lo
                            que daría un despido sin causa: <span className="tabular-nums whitespace-nowrap">{pesos(referencia)}</span>. Si el
                            acuerdo no se firmó ante escribano o la autoridad del trabajo, o lo firmaste presionado, consultalo.
                          </>
                        ) : (
                          <>
                            Te pagaron <strong className="tabular-nums whitespace-nowrap">{pesos(referencia - montoOferta)}</strong> menos de lo
                            que da la cuenta: <span className="tabular-nums whitespace-nowrap">{pesos(referencia)}</span>. Aunque hayas firmado
                            el recibo sin reservas, la diferencia se puede reclamar (art. 260 LCT). Consultalo.
                          </>
                        )
                      ) : montoOferta >= referencia ? (
                        <>La oferta cubre lo que da la cuenta. Antes de firmar, revisá que no te pidan renunciar a otros reclamos.</>
                      ) : (
                        <>
                          Te ofrecen <strong className="tabular-nums whitespace-nowrap">{pesos(referencia - montoOferta)}</strong> menos de lo
                          que da la cuenta{conSinCausa ? ' como despido sin causa' : ''}:{' '}
                          <span className="tabular-nums whitespace-nowrap">{pesos(referencia)}</span>. No firmes sin consultarlo.
                        </>
                      )}
                    </p>
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-foreground/[0.04] border border-foreground/10 p-5 md:p-6 flex flex-col gap-4">
                <div className="flex items-center gap-3">
                  <FileText size={22} className="text-accent shrink-0" aria-hidden="true" />
                  <h3 className={SUBTITULO}>Tu informe en PDF</h3>
                </div>
                <p className="text-[15px] text-foreground/75 leading-relaxed">
                  El detalle rubro por rubro con sus artículos, cómo se contó, qué no incluye y qué hacer ahora
                  {montoOferta > 0 ? ', con la oferta comparada' : ''}. Para guardarlo o llevarlo a la consulta.
                </p>
                <div className="max-w-sm">
                  <label htmlFor="nombre-informe" className={ROTULO}>
                    Tu nombre, para el encabezado <span className="font-normal text-foreground/60">(opcional)</span>
                  </label>
                  <input
                    id="nombre-informe"
                    className={CAMPO}
                    autoComplete="name"
                    maxLength={60}
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                  />
                  <span className={AYUDA}>Queda solo en el PDF: no se guarda ni se manda a ningún lado.</span>
                </div>
                <div>
                  <button type="button" onClick={descargar} disabled={generando} className={`${BOTON_PRINCIPAL} disabled:opacity-60`}>
                    <Download size={18} aria-hidden="true" />
                    {generando ? 'Armando el informe…' : 'Descargar informe PDF'}
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-4">
                <h3 className={SUBTITULO}>¿Lo revisamos con tus recibos?</h3>
                <p className="text-[15px] text-foreground/75 leading-relaxed">
                  La cuenta depende de que el sueldo y las fechas estén bien. En el diagnóstico inicial, sin cargo y de 20 minutos, la
                  revisamos con tus recibos y te decimos cómo reclamar.
                </p>
                <div className="flex flex-col sm:flex-row flex-wrap gap-3">
                  <span className="contents" onClickCapture={() => contarUnaVez('agendar')}>
                    <BookingButton source="calc-despido" area="laboral-y-art" label="Diagnóstico inicial sin cargo" variant="primary" />
                  </span>
                  <a
                    href={whatsappUrl(mensajeWhatsapp)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => contarUnaVez('whatsapp')}
                    className="w-full sm:w-auto min-h-[52px] inline-flex items-center justify-center gap-2 px-6 sm:px-8 py-4 text-white font-bold rounded-xl shadow-lg transition-colors text-base bg-[var(--whatsapp-btn)] hover:bg-[var(--whatsapp-btn-hover)]"
                  >
                    <MessageCircle size={20} className="fill-white" aria-hidden="true" />
                    Mandar la cuenta por WhatsApp
                  </a>
                </div>
                <p className="text-[13px] text-foreground/65 leading-relaxed">
                  ¿Tenés chats o mails del despido?{' '}
                  <Link to="/herramientas#sellar-chat" className="font-bold text-foreground underline underline-offset-4 hover:text-accent">
                    <Stamp size={13} className="inline -mt-0.5 mr-1" aria-hidden="true" />
                    Sellalos antes de que se borren
                  </Link>
                  .
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5 rounded-2xl border border-foreground/10 p-4 md:p-5">
                <p className="flex-1 text-[15px] text-foreground/80 leading-relaxed">
                  <strong className="text-foreground">¿Despidieron a más gente?</strong> Pasales la calculadora: cada uno hace su cuenta
                  en su celular. Se manda solo el link, no tus datos.
                </p>
                <button
                  type="button"
                  onClick={compartir}
                  className="shrink-0 min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border-2 border-foreground/15 bg-background font-bold text-foreground hover:border-accent transition-colors"
                >
                  <Share2 size={18} className="text-accent" aria-hidden="true" />
                  Compartir la calculadora
                </button>
              </div>

              <details ref={alcance} id="alcance" className="group scroll-mt-24 rounded-xl border border-foreground/10 bg-foreground/[0.03]">
                <summary className="flex items-center gap-2 p-4 cursor-pointer list-none text-[15px] font-bold text-foreground [&::-webkit-details-marker]:hidden">
                  <Plus size={18} className="text-accent transition-transform group-open:rotate-45" aria-hidden="true" />
                  Alcance y limitaciones de esta cuenta
                </summary>
                <div className="px-4 pb-5 flex flex-col gap-4 text-[14px] text-foreground/80 leading-relaxed">
                  {descargos().map((d) => (
                    <p key={d.titulo}>
                      <strong className="text-foreground">{d.titulo}.</strong> {d.texto}
                    </p>
                  ))}
                  <div>
                    <p className="font-bold text-foreground mb-1.5">Qué no incluye</p>
                    <ul className="list-disc pl-5 space-y-1">
                      {NO_INCLUYE.map((n) => (
                        <li key={n}>{n}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </details>

              <div className="flex flex-col gap-3 pt-2 border-t border-foreground/10">
                <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
                  <button
                    type="button"
                    onClick={() => irA(2)}
                    className="min-h-[48px] inline-flex items-center gap-2 text-foreground/75 hover:text-foreground font-bold"
                  >
                    <ArrowLeft size={18} aria-hidden="true" /> Cambiar datos
                  </button>
                  <button
                    type="button"
                    onClick={reiniciar}
                    className="min-h-[48px] inline-flex items-center gap-2 text-foreground/75 hover:text-foreground font-bold"
                  >
                    <RotateCcw size={16} aria-hidden="true" /> Hacer otra cuenta
                  </button>
                </div>
                <p className="text-[12px] text-foreground/60 leading-relaxed">
                  Estimación orientativa con los datos que cargaste. No es asesoramiento legal ni reemplaza la revisión de tu caso. Reglas
                  revisadas el {fecha(REVISADA)}.
                </p>
              </div>
            </div>
          </div>
        )}

        {paso === 3 && !resultado && (
          <Aviso tono="alerta">
            No se pudo hacer la cuenta con esos datos. Revisá las fechas y el sueldo.{' '}
            <button type="button" onClick={() => irA(1)} className="font-bold underline">
              Volver al principio
            </button>
          </Aviso>
        )}
      </div>
    </div>
  );
}
