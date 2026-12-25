// Sin imports: vite.config.ts lo lee en el build para pre-renderizar el <head> de cada página.

export const SITE_URL = 'https://www.marcorossi.com.ar';

export interface PageMeta {
  path: string;
  title: string;
  description: string;
  /** Fuera de Google y del sitemap. */
  noindex?: boolean;
  /**
   * Imagen propia al compartir el link (1200×630, en public/). Si se cambia, usar otro nombre de
   * archivo: Caddy la cachea una semana y WhatsApp guarda la vista previa por URL.
   */
  imagen?: { archivo: string; alt: string };
}

/**
 * El inicio. Su <head> sale de index.html (mantener los dos iguales); está acá para
 * que, al llegar al inicio desde otra página sin recargar, la pestaña y Analytics
 * no se queden con el título de la página anterior. Fuera de pagesMeta a propósito:
 * el pre-renderizado no lo toca.
 */
export const inicioMeta: PageMeta = {
  path: '/',
  title: 'Estudio Jurídico Marco Rossi · Abogados en Tucumán',
  description:
    'Abogados en Tucumán: laboral y ART, civil y daños, penal, previsional, salud, empresas y derecho digital. Diagnóstico inicial sin cargo, de 20 minutos.',
};

export const pagesMeta = {
  verificar: {
    path: '/verificar',
    title: 'Verificar un informe de integridad — Estudio Dr. Marco Rossi',
    description:
      'Comprobá un informe de «Sellá tu prueba»: huella registrada, sellos de tiempo verificados y comparación del archivo sin subirlo.',
    noindex: true,
  },
  tv: {
    path: '/tv',
    title: 'Estudio Jurídico Marco Rossi',
    description: 'Pantalla del estudio para el televisor de la oficina.',
    noindex: true,
  },
  opinar: {
    path: '/opinar',
    title: 'Dejanos tu opinión — Estudio Jurídico Marco Rossi',
    description: 'Contanos cómo te fue con el estudio: tu opinión nos ayuda a mejorar y a que otros nos conozcan.',
    noindex: true,
  },
  contanos: {
    path: '/contanos-tu-caso',
    title: 'Contanos tu caso — Estudio Jurídico Marco Rossi, Tucumán',
    description: 'Contá tu problema por escrito o con un audio: te hacemos un par de preguntas y un abogado del estudio te escribe por WhatsApp. Primera orientación sin cargo.',
  },
  agendar: {
    path: '/agendar',
    title: 'Agendar consulta — Estudio Dr. Marco Rossi',
    description:
      'Elegí día y horario para el diagnóstico inicial. Recibís confirmación por mail con el link de la videollamada.',
  },
  herramientas: {
    path: '/herramientas',
    title: 'Herramientas legales gratis — Estudio Dr. Marco Rossi',
    description:
      'Gratis y sin registrarte: calculadora de indemnización por despido y «Sellá tu prueba» para chats, fotos, videos y páginas web, con sellos de tiempo e informe PDF verificable.',
  },
  despido: {
    path: '/herramientas/indemnizacion-por-despido',
    title: 'Calculadora de indemnización por despido 2026 — Estudio Dr. Marco Rossi',
    description:
      'Calculá tu indemnización por despido con la reforma laboral (Ley 27.802): antigüedad, preaviso, integración, vacaciones y aguinaldo, rubro por rubro. Gratis y sin registrarte.',
    imagen: { archivo: '/og-calculadora-despido.jpg', alt: 'Calculadora de indemnización por despido del Estudio Marco Rossi' },
  },
  sobreMi: {
    path: '/sobre-mi',
    title: 'Sobre Marco Rossi — Trayectoria, libros y presencia pública',
    description:
      'Doctor Honoris Causa por la Federación Iberoamericana de Abogados. Director de DYNTEC (UNT). Trayectoria, libros publicados, entrevistas, conferencias y presencia en medios.',
  },
  guias: {
    path: '/guias',
    title: 'Guías prácticas — Estudio Dr. Marco Rossi',
    description:
      'Qué hacer, qué guardar y qué te corresponde ante un despido, un accidente de trabajo y otros problemas legales comunes en Tucumán. Guías claras del Estudio Marco Rossi.',
  },
  privacidad: {
    path: '/privacidad',
    title: 'Política de Privacidad — Estudio Dr. Marco Rossi',
    description:
      'Política de privacidad del Estudio Dr. Marco Rossi conforme a la Ley 25.326 de Protección de Datos Personales de la República Argentina. Cómo recolectamos, usamos y protegemos los datos personales de quienes interactúan con el sitio.',
  },
} satisfies Record<string, PageMeta>;
