// Datos de la oficina del estudio: una sola fuente para el pie, la sección de
// contacto y el JSON-LD que genera vite-plugins/seoPrerender.ts.
// El JSON-LD de index.html (home) está escrito a mano: si cambia algo acá,
// actualizar también "address" y "openingHoursSpecification" ahí.

const DIRECCION_MAPS = '24 de Septiembre 717, San Miguel de Tucumán, Tucumán, Argentina';
// Ficha del estudio en Google Maps (perfil de empresa «Marco Rossi Estudio Jurídico»). El cid y el id del lugar
// salen de la ficha (17/12/2026); si la ficha se recrea, cambian.
const GOOGLE_CID = '3907262096779999400';
const GOOGLE_LUGAR = '0x94225d4000c0dbd9:0x3639622ceaeb78a8';
/** Place ID de la ficha (codifica el mismo GOOGLE_LUGAR). Lo usan los enlaces oficiales de reseñas. */
const GOOGLE_PLACE_ID = 'ChIJ2dvAAEBdIpQRqHjr6ixiOTY';
const NOMBRE_EN_GOOGLE = 'Marco Rossi Estudio Jurídico';

export const OFICINA = {
  calle: '24 de Septiembre 717',
  unidad: 'piso 1, oficina D',
  ciudad: 'San Miguel de Tucumán',
  provincia: 'Tucumán',
  codigoPostal: 'T4000',
  horario: 'Lunes a viernes de 8 a 14 h y de 17 a 20 h',
  condicion: 'Atención con turno previo',
  edificio: 'Edificio Diplomatic',
  /** Coordenadas de la ficha de Google (para el plano de public/plano-oficina.png). */
  lat: -26.8301581,
  lng: -65.208007,
  /** La ficha del estudio en Google Maps (fotos, horario, opiniones). */
  mapsUrl: `https://maps.google.com/?cid=${GOOGLE_CID}`,
  /** Abre el recorrido hasta la oficina (en el celular, la app de Maps con «Iniciar»). */
  comoLlegarUrl: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${NOMBRE_EN_GOOGLE}, ${DIRECCION_MAPS}`)}`,
} as const;

/** Opiniones del estudio en Google: verlas y escribir una (abre el cuadro «Escribir una opinión»). */
export const GOOGLE_OPINIONES = {
  verUrl: `https://search.google.com/local/reviews?placeid=${GOOGLE_PLACE_ID}`,
  // El #lrd=… de la búsqueda no abría el cuadro en el celular (17/12/2026): este es el enlace oficial de Google.
  escribirUrl: `https://search.google.com/local/writereview?placeid=${GOOGLE_PLACE_ID}`,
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
