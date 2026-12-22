// Guías prácticas del estudio (/guias y /guias/<slug>).
//
// Sin imports de React: vite-plugins/seoPrerender.ts lo lee en el build para
// pre-renderizar cada guía, sumarla al sitemap y armar su JSON-LD.
//
// Publicar una guía: revisarla y poner `publicada: true` (y la fecha en
// `actualizada`). Las que están en false no se muestran en ningún lado: ni
// rutas, ni sitemap, ni links. La sección /guias aparece sola cuando hay al
// menos una publicada.

import { guiasIA } from './guiasIA';

export type ModoSellar = 'foto' | 'chat' | 'web' | 'archivo' | 'texto';

/** Las tres IA de las guías para colegas (src/data/guiasIA.ts). */
export type IA = 'claude' | 'chatgpt' | 'gemini';

/** Cómo se hace un paso en una IA: plan que hace falta, pasos y botón que abre la pantalla. */
export interface PasoIA {
  ia: IA;
  /** «Gratis», «Gratis (hasta 5 proyectos)», «Plan pago (Pro)»… */
  plan: string;
  pasos: string[];
  abrir?: { texto: string; url: string };
}

export interface SeccionGuia {
  titulo: string;
  parrafos: string[];
  lista?: string[];
  /** Recuadro que lleva a «Sellá tu prueba» (/herramientas#sellar-<modo>), con un botón por modo. */
  sellar?: { texto: string; modos: ModoSellar[] };
  /** Recuadro que lleva a la calculadora de indemnización por despido. */
  calculadora?: { texto: string };
  /** Tabla corta (por ejemplo, qué es gratis y qué es pago en cada IA). */
  tabla?: { columnas: string[]; filas: string[][]; nota?: string };
  /** El mismo paso en Claude, ChatGPT y Gemini, con un botón que abre cada uno. */
  ias?: PasoIA[];
  /** Pedido de ejemplo para copiar y pegar en la IA. */
  pedido?: { titulo: string; texto: string };
  /** Recuadro de cuidado: secreto profesional, verificación, datos de clientes. */
  cuidado?: string;
}

export interface Guia {
  slug: string;
  titulo: string; // h1
  metaTitle: string;
  metaDescription: string;
  area: string; // slug de src/data/areas.ts
  resumen: string; // bajada y tarjeta del listado
  actualizada: string; // AAAA-MM-DD
  publicada: boolean;
  /** Para colegas: cierra con el curso de IA en vez del diagnóstico inicial. Sin el campo, es para clientes. */
  publico?: 'clientes' | 'colegas';
  /** Guías para colegas: qué se logra, qué hace falta tener y cuánto lleva, antes de empezar. */
  preparacion?: { logras: string; necesitas: string[]; minutos: number };
  secciones: SeccionGuia[];
  faqs: { q: string; a: string }[];
}

const guiasPropias: Guia[] = [
  {
    slug: 'me-despidieron-que-hacer',
    titulo: 'Me despidieron: qué hacer en los primeros días',
    metaTitle: 'Me despidieron en Tucumán: qué hacer en los primeros días | Estudio Marco Rossi',
    metaDescription:
      'Qué firmar y qué no, qué papeles guardar, cómo responder por telegrama y qué te corresponde cobrar si te despidieron. Guía práctica para trabajadores de Tucumán.',
    area: 'laboral-y-art',
    resumen:
      'Los primeros días después de un despido son los que más pesan en el resultado. Qué firmar, qué guardar, cómo responder y qué te corresponde cobrar.',
    actualizada: '2026-12-04',
    publicada: true,
    secciones: [
      {
        titulo: 'No firmes nada en el momento',
        parrafos: [
          'Es común que el día del despido te pongan adelante una renuncia, un acuerdo o un recibo que dice "pago total" o "nada más que reclamar". No lo firmes ahí. Pedí una copia, decí que lo vas a consultar y llevalo a la consulta.',
          'Si ya firmaste algo, no está todo perdido: según qué firmaste y cómo, puede impugnarse. Traelo igual.',
        ],
      },
      {
        titulo: 'Guardá todo lo que pruebe tu trabajo',
        parrafos: ['La prueba se junta mejor ahora que dentro de unos meses. Guardá:'],
        lista: [
          'El telegrama o la carta documento del despido, con el sobre.',
          'Recibos de sueldo, aunque sean pocos.',
          'Mensajes de WhatsApp o mails con tu jefe o encargado sobre horarios, tareas o pagos.',
          'Transferencias o comprobantes de pagos.',
          'Nombres y teléfonos de compañeros que sepan cómo trabajabas.',
          'Fotos del lugar, tu uniforme o credenciales.',
        ],
        sellar: {
          texto:
            'Los chats y las fotos se pueden borrar o perder. Sellalos hoy con «Sellá tu prueba»: queda registrada la fecha y después se puede comprobar que no se modificaron. Es gratis y no tenés que registrarte.',
          modos: ['chat', 'foto'],
        },
      },
      {
        titulo: 'Fijate cómo te comunicaron el despido',
        parrafos: [
          'El despido tiene que comunicarse por escrito. Si te dijeron de palabra "no vengas más", o no te dejan entrar sin explicación, tu situación todavía no está clara y conviene aclararla por escrito con un telegrama.',
          'También importa si te despidieron "con causa" (te acusan de algo) o "sin causa". Si invocan una causa, tiene que estar escrita y explicada; si no lo está, o no es cierta, se puede discutir.',
        ],
      },
      {
        titulo: 'El telegrama laboral es gratis para el trabajador',
        parrafos: [
          'Los telegramas y cartas documento que manda el trabajador a su empleador por temas laborales son gratuitos en el Correo. Es la forma de dejar constancia de tu reclamo: pedir que aclaren tu situación, que te paguen lo que te deben o que te entreguen los certificados.',
          'Lo que dice ese telegrama queda como prueba para todo el reclamo, así que conviene redactarlo con un abogado. Un telegrama mal escrito puede complicar un caso bueno.',
        ],
      },
      {
        titulo: 'Qué te corresponde cobrar',
        parrafos: [
          'Siempre, te hayan despedido o no, te corresponde la liquidación final: los días trabajados del mes, las vacaciones no gozadas y el aguinaldo proporcional.',
          'Si el despido es sin causa, además corresponde la indemnización por antigüedad, el preaviso si no te avisaron con anticipación y la integración del mes de despido. También te tienen que entregar el certificado de trabajo.',
          'El monto depende de tu antigüedad, tu sueldo, cómo estabas registrado y los cambios recientes en la ley laboral. En el diagnóstico inicial lo calculamos con tus recibos.',
        ],
        calculadora: {
          texto:
            'Para tener una idea ahora, usá la calculadora del estudio: te muestra cuánto te corresponde, rubro por rubro, y si te ofrecen un acuerdo, cuánto te falta. Es gratis y tus datos no salen de tu celular.',
        },
      },
      {
        titulo: 'Si trabajabas en negro o mal registrado',
        parrafos: [
          'También tenés derechos. Que no estuvieras registrado, o que figuraras con menos horas o menos sueldo, no te impide reclamar: hace que la prueba (testigos, mensajes, pagos) sea todavía más importante.',
        ],
      },
      {
        titulo: 'No dejes pasar el tiempo',
        parrafos: [
          'Los reclamos laborales tienen plazos. El general para iniciar un reclamo es de dos años, pero algunos pasos, como responder un telegrama o intimar, conviene darlos en días. Cuanto antes lo veamos, más opciones tenés.',
        ],
      },
    ],
    faqs: [
      {
        q: '¿Tengo que seguir yendo a trabajar si recibí el telegrama de despido?',
        a: 'Si el despido está comunicado por escrito, la relación terminó. Si tu situación no está clara (te dijeron algo de palabra, o te suspendieron sin explicación), consultá antes de dejar de ir: hacerlo sin aclarar la situación puede jugarte en contra.',
      },
      {
        q: '¿Puedo reclamar si firmé la renuncia?',
        a: 'Depende de cómo y por qué la firmaste. Una renuncia firmada bajo presión o que en realidad encubre un despido puede discutirse. Traé una copia a la consulta.',
      },
      {
        q: '¿Cuánto cuesta el diagnóstico inicial?',
        a: 'Es sin cargo y dura 20 minutos, por videollamada o en la oficina. Ahí vemos tu caso y te decimos cómo seguir y cuánto costaría.',
      },
    ],
  },
  {
    slug: 'accidente-de-trabajo-como-reclamar-a-la-art',
    titulo: 'Accidente de trabajo: cómo reclamarle a la ART',
    metaTitle: 'Accidente de trabajo en Tucumán: cómo reclamarle a la ART | Estudio Marco Rossi',
    metaDescription:
      'Qué hacer después de un accidente o enfermedad laboral: cómo hacer la denuncia, qué te tiene que cubrir la ART, qué hacer si te dan el alta o te rechazan, y los plazos.',
    area: 'laboral-y-art',
    resumen:
      'Si te accidentaste trabajando o en el camino al trabajo, la ART te tiene que cubrir. Cómo hacer la denuncia, qué te corresponde y qué hacer si te rechazan o te dan el alta con secuelas.',
    actualizada: '2026-12-04',
    publicada: true,
    secciones: [
      {
        titulo: 'Avisá enseguida y pedí que te atienda la ART',
        parrafos: [
          'Apenas pase el accidente, avisá a tu empleador y pedí atención médica por la ART. El empleador tiene que hacer la denuncia; si no la hace, la podés hacer vos directamente ante la ART.',
          'Guardá el número de siniestro y una copia de la denuncia. Es el punto de partida de todo el reclamo.',
        ],
      },
      {
        titulo: 'Qué cubre la ART',
        parrafos: ['La ART tiene que darte, sin costo para vos:'],
        lista: [
          'Atención médica, estudios, medicamentos, prótesis y rehabilitación.',
          'Traslados para atenderte.',
          'Tu sueldo mientras no puedas trabajar (incapacidad temporaria): los primeros 10 días los paga tu empleador y desde el día 11, la ART.',
          'Una indemnización si quedan secuelas (incapacidad permanente).',
        ],
      },
      {
        titulo: 'También cubre el accidente en el camino',
        parrafos: [
          'El accidente "in itinere", en el trayecto entre tu casa y el trabajo, también está cubierto, siempre que no hayas desviado el camino por motivos personales. Conviene dejar constancia del recorrido habitual.',
        ],
      },
      {
        titulo: 'Enfermedades causadas por el trabajo',
        parrafos: [
          'No solo los accidentes: las enfermedades que te causó el trabajo (por ejemplo, problemas de columna, auditivos o respiratorios) también pueden reclamarse. Muchas veces la ART las rechaza de entrada; ese rechazo se puede discutir.',
        ],
      },
      {
        titulo: 'Si te dan el alta con secuelas o te rechazan',
        parrafos: [
          'Es habitual que la ART dé el alta aunque sigas con dolor o limitaciones, o que rechace el accidente. En esos casos el reclamo pasa por la Comisión Médica, que evalúa tu incapacidad antes de ir a juicio. Ir con abogado desde ese paso cambia mucho el resultado.',
        ],
      },
      {
        titulo: 'Guardá todo',
        parrafos: [],
        lista: [
          'La denuncia y el número de siniestro.',
          'Certificados, estudios, recetas y el alta médica.',
          'Recibos de sueldo del último año.',
          'Fotos del accidente o del lugar, y datos de testigos.',
        ],
        sellar: {
          texto:
            'Sellá hoy las fotos del accidente y los certificados con «Sellá tu prueba»: queda registrada la fecha y después se puede comprobar que no se modificaron. Es gratis y no tenés que registrarte.',
          modos: ['foto', 'archivo'],
        },
      },
    ],
    faqs: [
      {
        q: '¿Puedo atenderme con mi obra social en vez de la ART?',
        a: 'Por un accidente de trabajo te tiene que atender la ART. Si te atendiste por la obra social o en una guardia, igual hacé la denuncia y guardá los papeles: eso no te hace perder el reclamo.',
      },
      {
        q: '¿Me pueden despedir por estar con licencia por accidente?',
        a: 'Mientras dura la incapacidad temporaria, el empleador tiene que pagarte (a través de la ART) y no puede despedirte por ese motivo. Si pasa, consultá enseguida.',
      },
      {
        q: '¿Cuánto cuesta el diagnóstico inicial?',
        a: 'Es sin cargo y dura 20 minutos, por videollamada o en la oficina. En muchos reclamos contra la ART los honorarios se acuerdan sobre el resultado; lo vemos en la consulta.',
      },
    ],
  },
];

export const guias: Guia[] = [...guiasPropias, ...guiasIA];

export const guiasPublicadas = (): Guia[] => guias.filter((g) => g.publicada);
export const guiaPath = (slug: string) => `/guias/${slug}`;
export const guiasDeArea = (area: string): Guia[] => guiasPublicadas().filter((g) => g.area === area);
