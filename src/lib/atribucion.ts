// De dónde llegó la persona: canal (Google, Instagram…), sitio de origen y la
// página por la que entró, más los utm_* si el link los traía.
//
// Se calcula una sola vez por sesión, al abrir el sitio, y viaja con la consulta
// del formulario y con la reserva de Cal.com hasta MR System. Así cada consulta
// dice "llegó desde Google por /areas/laboral-y-art" y el vigía cuenta las
// consultas por canal. No usa cookies ni identifica a nadie: se guarda en
// sessionStorage (se borra al cerrar la pestaña) y solo sale del navegador
// junto con la consulta que la persona decide mandar.

export interface Atribucion {
  fuente: string;
  referrer?: string;
  entrada: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
}

const CLAVE = 'mr_atribucion';

const CANALES: [RegExp, string][] = [
  [/(^|\.)google\.|^google$/, 'Google'],
  [/instagram\.com$|^ig$|^instagram$/, 'Instagram'],
  [/facebook\.com$|fb\.me$|^fb$|^facebook$/, 'Facebook'],
  [/linkedin\.com$|lnkd\.in$|^linkedin$/, 'LinkedIn'],
  [/^t\.co$|x\.com$|twitter\.com$|^x$|^twitter$/, 'X'],
  [/whatsapp|wa\.me$/, 'WhatsApp'],
  [/bing\.com$|^bing$/, 'Bing'],
  [/chatgpt\.com$|openai\.com$|^chatgpt$/, 'ChatGPT'],
  [/perplexity\.ai$|^perplexity$/, 'Perplexity'],
  [/duckduckgo\.com$/, 'DuckDuckGo'],
  [/youtube\.com$|^youtube$/, 'YouTube'],
  [/^mr-system$|^email$|^mail$/, 'Mail del estudio'],
  // marcorossi.com.ar/sella (el link y el QR de las clases) llega con utm_source=clase.
  [/^clase$|^curso$/, 'Clase'],
];

const PROPIO = /(^|\.)marcorossi\.com\.ar$|sslip\.io$|^localhost$/;

const corto = (valor: string | null | undefined, max = 80) => (valor ? valor.trim().slice(0, max) : undefined);

function canal(valor: string): string {
  const v = valor.toLowerCase();
  return CANALES.find(([re]) => re.test(v))?.[1] ?? valor.slice(0, 60);
}

function calcular(): Atribucion {
  // La URL con la que se abrió el documento (no cambia con la navegación interna).
  const nav = performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined;
  let inicial: URL;
  try {
    inicial = new URL(nav?.name || window.location.href);
  } catch {
    inicial = new URL(window.location.href);
  }
  let referrer = '';
  try {
    referrer = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : '';
  } catch {
    /* referrer inválido */
  }
  const externo = referrer && !PROPIO.test(referrer) ? referrer : undefined;
  const p = inicial.searchParams;
  const utm_source = corto(p.get('utm_source'), 60);
  return {
    fuente: utm_source ? canal(utm_source) : externo ? canal(externo) : 'directo',
    referrer: externo,
    entrada: corto(inicial.pathname, 120) || '/',
    utm_source,
    utm_medium: corto(p.get('utm_medium'), 60),
    utm_campaign: corto(p.get('utm_campaign'), 80),
  };
}

let enMemoria: Atribucion | undefined;

export function obtenerAtribucion(): Atribucion | undefined {
  if (typeof window === 'undefined') return undefined;
  if (enMemoria) return enMemoria;
  try {
    const guardada = window.sessionStorage.getItem(CLAVE);
    if (guardada) return (enMemoria = JSON.parse(guardada) as Atribucion);
  } catch {
    /* sessionStorage bloqueado: se calcula igual */
  }
  enMemoria = calcular();
  try {
    window.sessionStorage.setItem(CLAVE, JSON.stringify(enMemoria));
  } catch {
    /* sin persistencia: queda en memoria */
  }
  return enMemoria;
}

/** Metadata para el embed de Cal.com: llega al webhook en payload.metadata. */
export function metadataCal(): Record<string, string> {
  const a = obtenerAtribucion();
  if (!a) return {};
  const salida: Record<string, string> = { 'metadata[fuente]': a.fuente, 'metadata[entrada]': a.entrada };
  if (a.referrer) salida['metadata[referrer]'] = a.referrer;
  if (a.utm_source) salida['metadata[utm_source]'] = a.utm_source;
  if (a.utm_medium) salida['metadata[utm_medium]'] = a.utm_medium;
  if (a.utm_campaign) salida['metadata[utm_campaign]'] = a.utm_campaign;
  return salida;
}

// Se calcula apenas carga el sitio, con la URL y el referrer de entrada.
if (typeof window !== 'undefined') obtenerAtribucion();
