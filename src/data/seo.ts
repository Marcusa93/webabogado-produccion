// Sin imports: vite.config.ts lo lee en el build para pre-renderizar el <head> de cada página.

export const SITE_URL = 'https://www.marcorossi.com.ar';

export interface PageMeta {
  path: string;
  title: string;
  description: string;
  /** Fuera de Google y del sitemap. */
  noindex?: boolean;
}

export const pagesMeta = {
  verificar: {
    path: '/verificar',
    title: 'Verificar un informe de integridad — Estudio Dr. Marco Rossi',
    description:
      'Comprobá un informe de «Sellá tu prueba»: huella registrada, sellos de tiempo verificados y comparación del archivo sin subirlo.',
    noindex: true,
  },
  agendar: {
    path: '/agendar',
    title: 'Agendar consulta — Estudio Dr. Marco Rossi',
    description:
      'Elegí día y horario para tu consulta inicial. Recibís confirmación por mail con el link de la videollamada.',
  },
  herramientas: {
    path: '/herramientas',
    title: 'Herramientas para clientes — Estudio Dr. Marco Rossi',
    description:
      'Sellá tu prueba gratis: fotos, videos, chats de WhatsApp, páginas web y archivos con huella digital (hash SHA-256), dos sellos de tiempo e informe PDF verificable con QR. Qué hacer si te hackean una cuenta, notas de reclamo al banco y de datos personales, y guías de evidencia, contratos y estafas.',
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
