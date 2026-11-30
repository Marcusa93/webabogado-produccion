// Datos de la oficina del estudio: una sola fuente para el pie, la sección de
// contacto y el JSON-LD que genera vite-plugins/seoPrerender.ts.
// El JSON-LD de index.html (home) está escrito a mano: si cambia algo acá,
// actualizar también "address" y "openingHoursSpecification" ahí.

const DIRECCION_MAPS = '24 de Septiembre 717, San Miguel de Tucumán, Tucumán, Argentina';

export const OFICINA = {
  calle: '24 de Septiembre 717',
  unidad: 'piso 1, oficina D',
  ciudad: 'San Miguel de Tucumán',
  provincia: 'Tucumán',
  codigoPostal: 'T4000',
  horario: 'Lunes a viernes de 8 a 14 h y de 17 a 20 h',
  condicion: 'Atención con turno previo',
  mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(DIRECCION_MAPS)}`,
} as const;

/** WhatsApp del estudio, con código de país y sin signos (formato de wa.me). */
export const WHATSAPP_NUMBER = '5493813007791';

export const DIRECCION_SCHEMA = {
  '@type': 'PostalAddress',
  streetAddress: `${OFICINA.calle}, ${OFICINA.unidad}`,
  addressLocality: OFICINA.ciudad,
  addressRegion: OFICINA.provincia,
  postalCode: OFICINA.codigoPostal,
  addressCountry: 'AR',
} as const;

const DIAS_HABILES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

export const HORARIOS_SCHEMA = [
  { '@type': 'OpeningHoursSpecification', dayOfWeek: DIAS_HABILES, opens: '08:00', closes: '14:00' },
  { '@type': 'OpeningHoursSpecification', dayOfWeek: DIAS_HABILES, opens: '17:00', closes: '20:00' },
] as const;
