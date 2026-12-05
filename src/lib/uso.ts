// Contador de uso sin cookies: cuántas veces se abre «Sellá tu prueba», se toca
// «¿Es para un caso?», se llega desde una guía, etc. Manda solo el nombre del
// evento y un detalle corto (modo, origen); el servidor lo deja en su registro
// (api/evento.ts) y el vigía lo suma en el resumen de la semana. Sin cookies ni
// datos de la persona, así que no depende del aviso de cookies como Analytics.

/** Los mismos nombres que acepta api/evento.ts. */
export type EventoUso =
  | 'sellar_modo' // se abrió la herramienta (detalle: modo)
  | 'consulta_prueba' // «¿Es para un caso?» (detalle: turno-<origen> o whatsapp-<origen>)
  | 'guia_a_sellar' // botón de una guía que abre la herramienta (detalle: <guía>-<modo>)
  | 'link_compu' // «Mandarme el link para la compu» en el celular
  | 'extension' // clic al link de la extensión (detalle: lugar)
  | 'pregunta'; // se abrió una pregunta frecuente de /herramientas (detalle: id)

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
