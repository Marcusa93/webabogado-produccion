// Preguntas frecuentes de «Sellá tu prueba» (/herramientas): las dudas que frenan
// a alguien antes de usarla. Sin imports de React: vite-plugins/seoPrerender.ts las
// lee en el build para el JSON-LD (FAQPage) de /herramientas.
//
// `id` es lo que cuenta /api/evento al abrir cada una (vigía, resumen de la semana):
// corto, en minúsculas y sin espacios.

export interface PreguntaSellar {
  id: string;
  q: string;
  a: string;
}

export const preguntasSellar: PreguntaSellar[] = [
  {
    id: 'juicio',
    q: '¿El informe sirve como prueba en un juicio?',
    a: 'Sí: se presenta como prueba documental electrónica, junto con el archivo original. El Código Civil y Comercial (art. 319) le pide al juez valorar la confiabilidad de los soportes y de los procedimientos técnicos usados, y el informe sirve para eso: demuestra que el archivo existía en esa fecha y hora, y que no cambió desde entonces. No prueba por sí solo quién escribió los mensajes ni que lo que dicen sea cierto: eso se completa con el resto de la prueba del caso.',
  },
  {
    id: 'escribano',
    q: '¿Es como ir a un escribano?',
    a: 'Se le parece: deja constancia de que tu prueba existía en un momento determinado y de cómo era. La diferencia es que el sello viene del mundo informático: certificadoras internacionales firman la huella digital del archivo con la hora exacta y, si querés, queda también en la blockchain de Bitcoin. Cualquiera lo puede verificar, incluso el perito de la otra parte. Y es gratis y lo hacés en minutos, desde el celular. Si se discute que el original sea auténtico, se complementa con una pericia informática.',
  },
  {
    id: 'bitcoin',
    q: '¿Qué es el sello en la blockchain de Bitcoin?',
    a: 'Es un sello opcional y gratis, que se suma a los de Sectigo y DigiCert. La huella del archivo queda escrita en un bloque de Bitcoin, un registro público que copian miles de computadoras en todo el mundo y que nadie puede borrar ni modificar, ni siquiera el estudio. No depende de ninguna empresa y no vence. Se completa en unas horas: después ves el número de bloque y su fecha en marcorossi.com.ar/verificar, y cualquiera lo puede comprobar por su cuenta en opentimestamps.org con el comprobante .ots.',
  },
  {
    id: 'privacidad',
    q: '¿Mis fotos o chats se suben a internet?',
    a: 'No. La huella digital se calcula en tu celular o computadora, y al servidor solo viaja esa huella: una serie de letras y números que no permite reconstruir el contenido. El registro guarda la huella, el tipo, la fecha y los sellos, nunca el archivo. La única excepción es «Página web»: ahí la captura la hace nuestro servidor, que la guarda media hora para que la descargues y después la borra.',
  },
  {
    id: 'despues',
    q: '¿Qué hago con el informe?',
    a: 'Guardá juntos el informe PDF y el archivo original, tal como está. Si lo editás, lo recortás o lo reenviás por WhatsApp, cambia la huella y ya no coincide con el informe. Llevá los dos a tu abogado: cualquiera puede comprobarlo escaneando el QR o en marcorossi.com.ar/verificar.',
  },
  {
    id: 'falso',
    q: '¿Y si la otra parte dice que el chat es falso o que lo cambié?',
    a: 'El informe prueba que, desde el momento del sello, el archivo no se modificó: cualquier cambio posterior se detecta. Por eso conviene sellar cuanto antes. Que el chat original sea auténtico se prueba con el celular donde está, con testigos o con una pericia, así que no borres nada del teléfono.',
  },
  {
    id: 'vence',
    q: '¿El sello vence?',
    a: 'Los sellos de Sectigo y DigiCert dependen de certificados que vencen con los años. Mientras el informe esté registrado, el estudio lo vuelve a sellar antes de cada vencimiento para que siga siendo verificable. El sello en Bitcoin, si lo elegiste, no vence.',
  },
  {
    id: 'costo',
    q: '¿Cuesta algo? ¿Tengo que registrarme?',
    a: 'No. Es gratis y no te pide registrarte ni dejar tus datos. Si después querés que veamos tu caso, el diagnóstico inicial también es sin cargo.',
  },
];
