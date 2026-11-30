// Declaración de quien genera un informe de integridad: de dónde sale la prueba
// y cómo se obtuvo. Ordena la cadena de custodia desde el primer día. Va solo
// al PDF: no se manda a ningún servidor.

export interface Declaracion {
  /** Quién genera el informe. */
  nombre: string;
  /** DNI u otro documento (opcional). */
  documento: string;
  /** Dispositivo y línea de donde sale la prueba ("Samsung A54, línea +54 9 381 …"). */
  dispositivo: string;
  /** Cómo se obtuvo ("Captura de pantalla", "Exportación de WhatsApp"…). */
  obtencion: string;
  /** Con quién era la conversación o de quién es la publicación. */
  contraparte: string;
  /** Cualquier otro dato útil. */
  detalle: string;
}

export const DECLARACION_VACIA: Declaracion = {
  nombre: '',
  documento: '',
  dispositivo: '',
  obtencion: '',
  contraparte: '',
  detalle: '',
};

export const FORMAS_DE_OBTENCION = [
  'Foto o video tomado con mi celular',
  'Captura de pantalla de mi celular',
  'Captura de pantalla de otra foto o imagen',
  'Exportación de un chat de WhatsApp',
  'Recibida por WhatsApp como foto (copia comprimida)',
  'Recibida por WhatsApp como documento',
  'Recibida por AirDrop',
  'Recibida por mail',
  'Recibida por Telegram, Drive u otro medio',
  'Descarga de una página o red social',
  'Otra',
];

export const hayDeclaracion = (d: Declaracion | null | undefined): d is Declaracion =>
  Boolean(d && Object.values(d).some((v) => v.trim()));
