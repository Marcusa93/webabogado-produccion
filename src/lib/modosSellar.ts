import { Camera, File as IconoArchivo, Globe, MessageCircle, Type } from 'lucide-react';

// Lo que se puede sellar en «Sellá tu prueba». Lo usan el selector de la
// herramienta (Hasher) y los botones de la tarjeta en /herramientas (Toolkit),
// así los dos muestran lo mismo y en el mismo orden.

export type Modo = 'foto' | 'archivo' | 'texto' | 'chat' | 'web';

export const MODOS: { id: Modo; icono: typeof Camera; titulo: string; detalle: string }[] = [
  { id: 'foto', icono: Camera, titulo: 'Foto o captura', detalle: 'Con fecha, celular y ubicación' },
  { id: 'chat', icono: MessageCircle, titulo: 'Chat de WhatsApp', detalle: 'Completo, con fotos y audios' },
  { id: 'web', icono: Globe, titulo: 'Página web', detalle: 'Pegás el link y la capturamos' },
  { id: 'archivo', icono: IconoArchivo, titulo: 'Archivo', detalle: 'PDF, audio, video, documento' },
  { id: 'texto', icono: Type, titulo: 'Texto', detalle: 'Un mensaje o publicación' },
];
