// Contador de uso sin cookies: cuántas veces se abre «Sellá tu prueba», se toca
// «¿Es para un caso?», se llega desde una guía, etc. Manda solo el nombre del
// evento y un detalle corto (modo, origen); el servidor lo deja en su registro
// (api/evento.ts) y el vigía lo suma en el resumen de la semana. Sin cookies ni
// datos de la persona, así que no depende del aviso de cookies como Analytics.

import { obtenerAtribucion } from '@/lib/atribucion';

/** Los mismos nombres que acepta api/evento.ts. */
export type EventoUso =
  | 'sellar_modo' // se abrió la herramienta (detalle: modo)
  | 'consulta_prueba' // «¿Es para un caso?» (detalle: turno-<origen> o whatsapp-<origen>)
  | 'guia_a_sellar' // botón de una guía que abre la herramienta (detalle: <guía>-<modo>)
  | 'guia_ia_abrir' // guía para colegas: botón que abre Claude, ChatGPT o Gemini (detalle: <guía>-<ia>)
  | 'guia_ia_copiar' // guía para colegas: se copió el pedido de ejemplo (detalle: guía)
  | 'guia_a_curso' // guía para colegas: clic al curso de IA (detalle: guía)
  | 'a_sellar' // clic a «Sellá tu prueba» desde el inicio (detalle: hero, inicio)
  | 'link_compu' // «Mandarme el link para la compu» en el celular
  | 'mail_informe' // se mandó «Tu informe y qué hacer ahora» (detalle: origen)
  | 'extension' // clic al link de la extensión (detalle: lugar)
  | 'pregunta' // se abrió una pregunta frecuente de /herramientas (detalle: id)
  | 'contacto' // clic a WhatsApp, teléfono o mail, o se abrió el turnero (detalle: medio--página--fuente)
  | 'recepcion' // /contanos-tu-caso: visita, datos (dejó nombre y WhatsApp), inicio (primer mensaje), audio, confirmar (tocó «Confirmar por WhatsApp»), desde-hero; completa-<normal|urgente> lo anota api/recepcion.ts
  | 'opinion' // /opinar: visita-<origen>, google-<origen>, directo-<origen> (link que abre Google solo), ideas-<origen> y google-ideas-<origen> (texto armado para copiar), sin-google-<origen>, enviada-<origen>-<estrellas>
  | 'despido'; // calculadora de despido: empezo, paso-2, resultado-<causa>, comparar(-pagado), pdf, whatsapp, agendar,
// compartir, agravante-<tipo>, desde-<inicio|area|guia>, fuera-<régimen>, anterior-2024 (sin montos ni fechas)

const DETALLE = /[^a-z0-9-]/g;

export function contarUso(evento: EventoUso, detalle = ''): void {
  if (typeof navigator === 'undefined') return;
  const cuerpo = JSON.stringify({ e: evento, d: detalle.toLowerCase().replace(DETALLE, '-').slice(0, 60) });
  try {
    // sendBeacon sobrevive a que la pestaña cambie de página (los links a WhatsApp o a la tienda).
    if (navigator.sendBeacon?.('/api/evento', new Blob([cuerpo], { type: 'text/plain' }))) return;
  } catch {
    /* sigue con fetch */
  }
  void fetch('/api/evento', { method: 'POST', body: cuerpo, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(
    () => undefined,
  );
}

// --- Contactos -------------------------------------------------------------------------------
// Las consultas por WhatsApp no pasan por el formulario ni por Cal.com, así que sin esto
// la web no sabe si vende. Se cuenta el clic (no lo que se escribe), con la página y el
// canal de llegada: «contacto whatsapp--laboral-y-art--google».

type MedioContacto = 'whatsapp' | 'agendar' | 'telefono' | 'mail';

function paginaActual(): string {
  const ruta = window.location.pathname.replace(/\/+$/, '') || '/';
  if (ruta === '/') return 'inicio';
  const area = ruta.match(/^\/areas\/([^/]+)/);
  if (area) return area[1]!;
  if (ruta.startsWith('/guias/')) return 'guia';
  if (ruta.startsWith('/notas/')) return 'nota';
  if (ruta === '/herramientas/indemnizacion-por-despido') return 'calc-despido';
  return ruta.split('/')[1] || 'otra';
}

export function contarContacto(medio: MedioContacto): void {
  if (typeof window === 'undefined') return;
  const fuente = (obtenerAtribucion()?.fuente ?? 'directo').toLowerCase();
  const limpio = (v: string) => v.toLowerCase().replace(DETALLE, '-').replace(/-{2,}/g, '-').slice(0, 24);
  contarUso('contacto', `${medio}--${limpio(paginaActual())}--${limpio(fuente)}`);
}

const MEDIO_DE_LINK: [RegExp, MedioContacto][] = [
  [/^https:\/\/(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com)\//i, 'whatsapp'],
  [/^tel:/i, 'telefono'],
  [/^mailto:/i, 'mail'],
];

/** Un solo escuchador para todo el sitio: cuenta los clics a links de WhatsApp, teléfono y mail. */
export function medirContactos(): void {
  document.addEventListener(
    'click',
    (ev) => {
      const link = (ev.target as Element | null)?.closest?.('a[href]');
      const href = link?.getAttribute('href') ?? '';
      const medio = MEDIO_DE_LINK.find(([re]) => re.test(href))?.[1];
      if (medio) contarContacto(medio);
    },
    { capture: true },
  );
}
