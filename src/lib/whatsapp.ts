import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { areas } from '@/data/areas';
import { obtenerAtribucion } from '@/lib/atribucion';
import { WHATSAPP_NUMBER } from '@/data/estudio';

export { WHATSAPP_NUMBER };

const DEFAULT_MESSAGE = 'Hola, vengo de la web del estudio y quiero hacer una consulta sobre mi caso.';

export const whatsappUrl = (message: string = DEFAULT_MESSAGE) =>
  `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;

// El mensaje con el que se abre el chat, según la página donde está la persona.
// Así el estudio sabe de entrada de qué tema le escriben.
export function mensajeDePagina(pathname: string): string {
  const ruta = pathname.replace(/\/+$/, '') || '/';
  const area = ruta.match(/^\/areas\/([^/]+)$/);
  if (area) {
    const datos = areas.find((a) => a.slug === area[1]);
    if (datos) return `Hola, vengo de la página de ${datos.title} de la web y quiero hacer una consulta.`;
  }
  if (ruta.startsWith('/guias/')) return 'Hola, leí una guía en la web del estudio y quiero consultar mi caso.';
  if (ruta.startsWith('/notas/')) return 'Hola, leí una nota en la web del estudio y quiero consultar mi caso.';
  switch (ruta) {
    case '/herramientas':
      return 'Hola, usé las herramientas de la web y quiero consultar sobre una prueba digital.';
    case '/herramientas/indemnizacion-por-despido':
      return 'Hola, usé la calculadora de indemnización de la web y quiero consultar mi caso.';
    case '/sobre-mi':
      return 'Hola Marco, vi tu perfil en la web y quiero hacer una consulta.';
    case '/agendar':
      return 'Hola, quería reservar una consulta pero no encontré un horario que me sirva.';
    default:
      return DEFAULT_MESSAGE;
  }
}

// Si la persona llegó desde un buscador, una red o un asistente de IA, lo suma
// al mensaje con palabras normales ("Los encontré en Google."). La persona lo
// ve antes de mandarlo y lo puede borrar; al estudio le dice de dónde vienen
// las consultas por WhatsApp, que no pasan por el formulario.
const FRASE_CANAL: Record<string, string> = {
  Google: 'Los encontré en Google.',
  Bing: 'Los encontré en Bing.',
  DuckDuckGo: 'Los encontré buscando en internet.',
  Instagram: 'Los vi en Instagram.',
  Facebook: 'Los vi en Facebook.',
  LinkedIn: 'Los vi en LinkedIn.',
  YouTube: 'Los vi en YouTube.',
  X: 'Los vi en X.',
  ChatGPT: 'Me los recomendó ChatGPT.',
  Perplexity: 'Me los recomendó Perplexity.',
};

export function conCanal(mensaje: string): string {
  const fuente = (obtenerAtribucion()?.fuente ?? '').toLowerCase();
  const frase = Object.entries(FRASE_CANAL).find(([canal]) => canal.toLowerCase() === fuente)?.[1];
  return frase ? `${mensaje} ${frase}` : mensaje;
}

/**
 * Link de WhatsApp con el mensaje de la página actual (o el que se pase).
 * En el pre-render sale sin el canal; al montar en el navegador se le suma.
 */
export function useWhatsappHref(mensaje?: string): string {
  const { pathname } = useLocation();
  const base = mensaje ?? mensajeDePagina(pathname);
  const [href, setHref] = useState(() => whatsappUrl(base));
  useEffect(() => {
    setHref(whatsappUrl(conCanal(base)));
  }, [base]);
  return href;
}
