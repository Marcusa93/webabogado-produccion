// Guías para colegas: IA en el estudio jurídico, paso a paso en Claude, ChatGPT y Gemini.
// Son el material del curso de IA para abogados (cursos.marcorossi.com.ar) y se publican en /guias.
// Sin imports de React (las lee vite-plugins/seoPrerender.ts). Publicar: revisar y poner `publicada: true`.
// Los menús, planes y límites cambian seguido: cada guía lleva la fecha en que se verificó (`actualizada`),
// contra la documentación oficial de cada empresa. Los enlaces «abrir» son solo direcciones documentadas.
import type { Guia } from './guias';

export const guiasIA: Guia[] = [
  // 1 -----------------------------------------------------------------------------------------
  {
    slug: 'ia-para-abogados-pedir-por-objetivo',
    titulo: 'IA para abogados: pedir por objetivo, del chat al agente',
    metaTitle: 'Cómo pedirle un escrito a la IA: del chat al agente | Guía para abogados',
    metaDescription:
      'Por qué ya no hace falta un prompt largo, qué cambia entre el chat y un agente como Cowork y cómo pedir un escrito por objetivo en Claude, ChatGPT y Gemini.',
    area: 'derecho-digital',
    resumen:
      'Ya no se escribe un prompt de veinte líneas: se encarga un trabajo. Qué cambia entre el chat y el agente, y cómo pedir un escrito por objetivo.',
    actualizada: '2026-12-13',
    publicada: false,
    publico: 'colegas',
    preparacion: {
      logras: 'Encargarle un escrito a la IA como se lo encargarías a un colaborador, y saber cuándo conviene el chat y cuándo el agente.',
      necesitas: ['Una cuenta en Claude, ChatGPT o Gemini (alcanza el plan gratis).', 'Una demanda de prueba, sin datos reales de clientes.'],
      minutos: 15,
    },
    secciones: [
      {
        titulo: 'Antes se escribía el prompt; ahora se encarga el trabajo',
        parrafos: [
          'Hasta hace poco, para sacar algo útil había que escribir un prompt largo: el rol ("actuá como abogado litigante"), el formato, la extensión, el tono y una lista de prohibiciones. Los modelos leían poco de una vez y había que pensar por ellos.',
          'Hoy leen expedientes completos (cuánto, depende del plan), abren los archivos que les pasás, buscan lo que les falta y preguntan antes de escribir. Lo que importa ya no es cómo está redactado el pedido, sino qué resultado pedís, con qué insumos y cómo revisás lo que devuelve.',
        ],
      },
      {
        titulo: 'El mismo escrito, pedido de dos maneras',
        parrafos: ['Supongamos que tenés que contestar una demanda por cobro de pesos. Así se pedía antes, todo en un mismo mensaje:'],
        lista: [
          '"Actuá como abogado civilista con veinte años de experiencia en Tucumán."',
          '"Redactá una contestación de demanda en tono formal, con objeto, negativas, hechos, defensas, prueba, derecho y petitorio."',
          '"No inventes jurisprudencia. Escribí en español rioplatense. Extensión: cuatro páginas."',
        ],
        pedido: {
          titulo: 'Así se pide ahora',
          texto:
            'Tengo que contestar la demanda adjunta, por cobro de pesos, en el fuero civil de Tucumán. El plazo vence el viernes. También te adjunto la documentación que me dio el cliente.\n\nNecesito el borrador de la contestación en Word, listo para revisar, y aparte una lista de lo que tengo que confirmar con el cliente.\n\nAntes de escribir, decime qué defensas ves y qué te falta saber.',
        },
      },
      {
        titulo: 'Qué tiene que tener el pedido',
        parrafos: [
          'El pedido por objetivo es más corto, pero no es vago. El de arriba no dice cómo escribir: dice qué hace falta, para cuándo y con qué. Tiene cuatro partes:',
        ],
        lista: [
          'El resultado: qué necesitás y para cuándo. "Contestar la demanda; el plazo vence el viernes."',
          'La entrega: en qué formato lo querés (un Word, una tabla, el borrador de un mail) y qué querés aparte, como la lista de dudas.',
          'Los insumos: los archivos, los datos del caso y las apps que puede usar. Lo que no le des, lo va a suponer o lo va a buscar.',
          'La consigna de preguntar, que antes casi nadie daba: "antes de escribir, decime qué te falta saber".',
        ],
      },
      {
        titulo: 'Chat y agente: qué cambia',
        parrafos: [
          'En el chat, la IA responde con texto y vos copiás. Un agente recibe el encargo, arma un plan, abre archivos, busca, escribe documentos y te muestra cada paso. En Claude se llamó Cowork y hoy está integrado al chat de los planes pagos; en ChatGPT se llama Work y en Gemini, Tareas.',
        ],
        tabla: {
          columnas: ['', 'Chat', 'Agente'],
          filas: [
            ['Qué le das', 'Una pregunta', 'Un objetivo y los insumos'],
            ['Qué hace', 'Responde con texto', 'Planifica, abre archivos, busca y arma documentos'],
            ['Cuánto tarda', 'Segundos', 'Minutos; si trabaja en la nube, sigue aunque apagues la computadora'],
            ['Qué te devuelve', 'Texto para copiar', 'Archivos terminados: Word, Excel, PDF'],
            ['Qué controlás', 'Cada respuesta', 'Los permisos y el resultado'],
          ],
          nota: 'Pedir por objetivo también funciona en el chat. La diferencia es cuánto trabajo hace la IA por su cuenta.',
        },
      },
      {
        titulo: 'Seis palabras que vas a ver en todas las guías',
        parrafos: ['Cada IA les pone nombres distintos a las mismas cosas. En estas guías usamos estos:'],
        tabla: {
          columnas: ['Palabra', 'Qué quiere decir'],
          filas: [
            ['Contexto', 'Todo lo que la IA tiene a la vista al responder: tu pedido, los archivos y lo que se habló en el chat. Tiene un límite, que depende del plan.'],
            ['Agente', 'La IA trabajando por su cuenta sobre un encargo: arma un plan, abre archivos y produce documentos, con tu aprobación en cada acción importante.'],
            ['Proyecto', 'Un espacio con instrucciones y archivos fijos, para no repetir el contexto en cada chat. En Gemini se llama cuaderno (guía 2).'],
            ['Skill', 'Un procedimiento guardado que la IA aplica cuando hace falta, como «así hacemos un pronto despacho». En Gemini y ChatGPT, habilidad (guía 3).'],
            ['Conector', 'El acceso de la IA a una app tuya, como Drive, Gmail o el calendario, con los permisos que le des (guía 4).'],
            ['MCP', 'El estándar técnico con el que funcionan la mayoría de los conectores; permite conectar también sistemas propios (guía 4).'],
          ],
        },
      },
      {
        titulo: 'Qué es gratis y qué desbloquea pagar',
        parrafos: [
          'Las tres tienen plan gratis, pero el agente no está en el mismo lugar. Con el plan gratis, Gemini ofrece el agente en la web; ChatGPT, solo en la app de escritorio, y Claude lo reserva a los planes pagos.',
        ],
        tabla: {
          columnas: ['', 'Gratis', 'Pago'],
          filas: [
            ['Claude', 'Chat con archivos; crea Word, Excel y PowerPoint. Hasta 5 proyectos.', 'Desde Pro: trabaja como agente (Cowork), tareas programadas, Claude en Chrome y Claude Duet.'],
            ['ChatGPT', 'Work (el agente) limitado y solo en la app de escritorio. Proyectos con hasta 5 archivos.', 'Desde Plus: Work también en la web y el celular, con navegador en la nube.'],
            ['Gemini', 'Tareas (el agente), con hasta 15 a la vez y 10 programaciones diarias. Lee unas 50 páginas por vez.', 'AI Plus amplía el uso; AI Pro lee hasta unas 1.500 páginas y programa tareas a hora exacta.'],
          ],
          nota: 'Verificado el 13/12/2026 en la documentación oficial de cada empresa. Planes, nombres y límites cambian seguido.',
        },
      },
      {
        titulo: 'Dónde se hace en cada IA',
        parrafos: ['Elegí la que usás. En cada una figura qué te da el plan gratis y qué agrega el pago.'],
        ias: [
          {
            ia: 'claude',
            plan: 'Gratis: chat con archivos y creación de Word y Excel. El modo agente (Cowork) es de los planes pagos, desde Pro.',
            pasos: [
              'Entrá a Claude y abrí un chat nuevo.',
              'Si abajo del cuadro de mensaje ves dos opciones, «Chat» y «Cowork», tu cuenta todavía tiene la versión anterior: para trabajar como agente elegí «Cowork». Si no las ves y tenés un plan pago, el chat ya trabaja como agente.',
              'Abajo del cuadro de mensaje, poné los permisos en «Manual»: así te pide aprobación antes de cada acción.',
              'Con el botón «+» adjuntá los archivos del caso y escribí el pedido por objetivo.',
              'Leé el plan que te propone, respondé sus preguntas y revisá el documento que entrega.',
            ],
            abrir: { texto: 'Abrir un chat nuevo en Claude', url: 'https://claude.ai/new' },
          },
          {
            ia: 'chatgpt',
            plan: 'Gratis y Go: Work limitado, solo en la app de escritorio. Plus y Pro: Work también en la web y el celular.',
            pasos: [
              'En el plan gratis, instalá la app de escritorio de ChatGPT: Work solo funciona ahí.',
              'Arriba, en el selector «Chat / Work», elegí «Work». Con plan pago, el mismo selector está en la web.',
              'En la app de escritorio podés elegir «Cloud» (trabaja en la nube) o «Local» (usa los archivos de tu computadora).',
              'Escribí el pedido por objetivo y decile dónde frenar: "no envíes ni presentes nada sin mi aprobación".',
              'Seguí el avance y revisá lo que entrega.',
            ],
            abrir: { texto: 'Descargar la app de escritorio de ChatGPT', url: 'https://chatgpt.com/download/' },
          },
          {
            ia: 'gemini',
            plan: 'Gratis: Tareas, hasta 15 a la vez. Pide cuenta personal de Google (no la del trabajo) y el Historial de Gemini activado.',
            pasos: [
              'Entrá a Gemini con tu cuenta personal de Google.',
              'Junto al cuadro de texto, en el selector «Chat / Tarea», elegí «Tarea».',
              'Describí el objetivo y adjuntá los archivos.',
              'Seguí el avance en el hilo de la tarea. Antes de enviar un mail, borrar algo o completar un formulario, te pide confirmación.',
            ],
            abrir: { texto: 'Abrir Gemini', url: 'https://gemini.google.com' },
          },
        ],
        cuidado:
          'Mientras aprendés, dejá los permisos en «Manual» o su equivalente: el agente te pide aprobación antes de mandar un mail, borrar un archivo o completar un formulario.',
      },
      {
        titulo: 'Revisá como revisarías el escrito de un pasante',
        parrafos: [
          'El borrador sale rápido y bien escrito, y por eso mismo engaña. Controlá cada norma y cada fallo citado contra la fuente. En Tucumán ya hubo una abogada multada por presentar un escrito con citas que había inventado una IA.',
          'En el estudio usamos la IA para leer las notificaciones del expediente digital y preparar los borradores de los escritos de trámite. Ningún escrito sale sin que lo lea, lo corrija y lo firme un abogado: en promedio corregimos alrededor del 12% del texto de cada borrador.',
        ],
        cuidado:
          'No subas datos que identifiquen al cliente si no hacen falta para el trabajo: reemplazá nombres y DNI por iniciales. Y revisá en la configuración de privacidad de tu cuenta que tus chats no se usen para entrenar modelos.',
      },
    ],
    faqs: [
      {
        q: '¿Hace falta aprender a escribir prompts?',
        a: 'Ya no como antes. Alcanza con decir qué resultado necesitás, en qué formato y con qué insumos, y pedirle que pregunte lo que le falte. Lo que sí hay que aprender es a revisar lo que devuelve.',
      },
      {
        q: '¿Puedo pedirle que presente el escrito?',
        a: 'Un agente con acceso al navegador puede completar formularios, pero no lo recomendamos en el portal judicial. El escrito lo revisa y lo firma el abogado, y la presentación también conviene que la haga personalmente.',
      },
      {
        q: '¿Por qué Gemini gratis no lee el expediente entero?',
        a: 'Porque en el plan gratis tiene a la vista unas 50 páginas por vez; con más, puede pasar por alto partes. Para un expediente largo conviene Gemini Notebook (antes NotebookLM), que es gratis y trabaja sobre los archivos que le cargás, o un plan pago.',
      },
    ],
  },

  // 2 -----------------------------------------------------------------------------------------
  {
    slug: 'ia-para-abogados-proyectos',
    titulo: 'IA para abogados: proyectos con las instrucciones de tu estudio',
    metaTitle: 'Proyectos de Claude y ChatGPT y cuadernos de Gemini para abogados | Guía paso a paso',
    metaDescription:
      'Cómo armar un proyecto con las instrucciones y los modelos de tu estudio, para no repetir el contexto en cada chat. Paso a paso en Claude, ChatGPT y Gemini, y qué pasó con los GPT y las Gems.',
    area: 'derecho-digital',
    resumen:
      'Un lugar donde la IA ya sabe cómo trabaja tu estudio: las instrucciones, los modelos de escritos y las normas que usás. Cómo armarlo en cada IA.',
    actualizada: '2026-12-13',
    publicada: false,
    publico: 'colegas',
    preparacion: {
      logras: 'Un proyecto con las instrucciones y los modelos de tu estudio, para no repetir el contexto en cada chat.',
      necesitas: ['Dos o tres modelos de escritos tuyos, sin datos de clientes.', 'Las instrucciones de ejemplo de esta guía, adaptadas a tu estudio.'],
      minutos: 20,
    },
    secciones: [
      {
        titulo: 'Para qué sirve',
        parrafos: [
          'Cada vez que abrís un chat nuevo, la IA no sabe nada de vos: ni el fuero en que trabajás, ni cómo encabezás un escrito, ni qué normas citás. Un proyecto (en Gemini, un cuaderno) guarda eso una sola vez.',
          'Adentro van dos cosas: las instrucciones, que la IA lee antes de cada pedido, y los archivos de referencia, como tus modelos de escritos, el código procesal o las acordadas que más usás. Todos los chats que abras ahí parten de esa base.',
        ],
      },
      {
        titulo: 'Qué poner en las instrucciones',
        parrafos: [
          'Escribilas como le explicarías el trabajo a alguien que entra al estudio. No hace falta que sean largas: lo que no cambia de un caso a otro.',
        ],
        pedido: {
          titulo: 'Instrucciones de ejemplo para el proyecto del estudio',
          texto:
            'Trabajás para un estudio jurídico de San Miguel de Tucumán, en los fueros civil, laboral y de familia.\n\nEscribí en español rioplatense formal. Los escritos siguen los modelos que están en este proyecto: mismo encabezado, mismas fórmulas y mismo orden.\n\nCitá las normas con artículo y ley. No cites fallos ni doctrina que no estén en los archivos del proyecto o que no puedas verificar con un enlace; si creés que hace falta uno, decímelo y lo busco yo.\n\nSi falta un dato del caso (fechas, montos, número de expediente), preguntá antes de suponerlo.\n\nCuando entregues un escrito, agregá al final una lista de lo que tengo que controlar antes de firmarlo.',
        },
      },
      {
        titulo: 'Qué pasó con los GPT y las Gems',
        parrafos: [
          'Si usabas un GPT personalizado o una Gem, tené en cuenta que las dos cosas se terminan. ChatGPT retiró los GPT personalizados el 11 de diciembre de 2026 y los reemplazó por complementos. Gemini elimina las Gems de las cuentas personales el 17 de diciembre de 2026: se convierten en habilidades, pero algunos archivos de conocimiento no se trasladan.',
          'Si tenés una Gem con archivos, bajalos antes del 17: en la barra lateral, «Gems» › tu Gem › «Editar». Lo que hacían los GPT y las Gems hoy se arma con un proyecto (esta guía) o con una skill (la guía siguiente).',
        ],
      },
      {
        titulo: 'Un proyecto por tipo de trabajo, no por cliente',
        parrafos: [
          'Conviene armar pocos proyectos y por tipo de trabajo: uno para escritos de trámite, otro para contestaciones, otro para contratos. Así las instrucciones y los modelos sirven para todos los casos de ese tipo.',
          'Los datos de cada cliente van en el chat de ese caso, no en las instrucciones del proyecto. Y cuando un caso termina, borrás ese chat sin tocar el resto.',
        ],
      },
      {
        titulo: 'Cómo se arma en cada IA',
        parrafos: ['El nombre cambia, la idea es la misma.'],
        ias: [
          {
            ia: 'claude',
            plan: 'Gratis: hasta 5 proyectos. Los pagos no tienen límite de proyectos y entran muchos más archivos.',
            pasos: [
              'En la barra lateral, entrá a «Projects» y tocá «+ New Project», arriba a la derecha.',
              'Poné un nombre, por ejemplo "Escritos de trámite". Claude no lee el nombre ni la descripción: son para vos.',
              'Si aparece el interruptor «Project coordinator», apagalo para crear un proyecto común.',
              'Tocá «Set project instructions», pegá tus instrucciones y guardá con «Save instructions».',
              'Con el «+» del panel de conocimiento, a la derecha, subí tus modelos de escritos y normas.',
              'Si no querés que la memoria de tus otros chats influya en este proyecto, apagá «Use account memory» en la página del proyecto.',
            ],
            abrir: { texto: 'Abrir mis proyectos en Claude', url: 'https://claude.ai/projects' },
          },
          {
            ia: 'chatgpt',
            plan: 'Gratis: hasta 5 archivos por proyecto. Go y Plus: 25. Pro: 40.',
            pasos: [
              'En la barra lateral, pasá el cursor sobre «Proyectos» y tocá «+ Nuevo proyecto».',
              'Poné el nombre y tocá «Crear proyecto». Si te ofrece elegir la memoria, marcá «Memoria exclusiva del proyecto».',
              'Adentro del proyecto, tocá «•••» › «Configuración del proyecto» y pegá tus instrucciones en «Instrucciones».',
              'Con «Agregar fuentes» subí tus modelos y normas. También acepta enlaces de Google Drive.',
            ],
            abrir: { texto: 'Abrir ChatGPT', url: 'https://chatgpt.com/' },
          },
          {
            ia: 'gemini',
            plan: 'Gratis. La cantidad de fuentes por cuaderno crece con el plan, hasta 600 en los más altos.',
            pasos: [
              'En el menú, entrá a «Cuadernos» y tocá «Nuevo cuaderno».',
              'Ponele nombre y, con «Agregar fuentes», sumá tus modelos: archivos de tu computadora o de Drive, enlaces o texto.',
              'Para las instrucciones: «Todos los cuadernos» › tu cuaderno › «Más» › «Configuración del cuaderno».',
              'Si tenías una Gem con estas instrucciones, copialas de ahí antes del 17 de diciembre.',
            ],
            abrir: { texto: 'Abrir Gemini', url: 'https://gemini.google.com' },
          },
        ],
        cuidado:
          'Los modelos que subas al proyecto tienen que estar limpios: sacales nombres, DNI y datos de clientes reales antes de subirlos.',
      },
    ],
    faqs: [
      {
        q: '¿Qué diferencia hay entre un proyecto y una skill?',
        a: 'El proyecto es un lugar: guarda instrucciones y archivos y agrupa los chats de ese trabajo. La skill es un procedimiento que la IA aplica en cualquier chat cuando hace falta. Se complementan: un proyecto de escritos de trámite puede usar la skill del pronto despacho.',
      },
      {
        q: '¿Puedo compartir el proyecto con mi socio?',
        a: 'En ChatGPT, sí, incluso en el plan gratis, con el botón «Compartir». En Claude, en los planes de equipo. Si no, lo práctico es pasarle a tu socio el texto de las instrucciones y los modelos para que arme el suyo.',
      },
    ],
  },

  // 3 -----------------------------------------------------------------------------------------
  {
    slug: 'ia-para-abogados-skills',
    titulo: 'IA para abogados: skills para enseñarle cómo hacés tus escritos',
    metaTitle: 'Skills y habilidades para abogados en Claude, ChatGPT y Gemini | Guía paso a paso',
    metaDescription:
      'Qué es una skill, en qué se diferencia de un proyecto y cómo crear una conversando, sin programar, para que la IA redacte tus escritos de trámite como los hacés vos.',
    area: 'derecho-digital',
    resumen:
      'Una skill es un procedimiento que la IA aprende una vez y aplica sola cuando hace falta. Cómo crear la de tus escritos de trámite, sin programar.',
    actualizada: '2026-12-13',
    publicada: false,
    publico: 'colegas',
    preparacion: {
      logras: 'Una skill que redacta tus pedidos de pronto despacho como los hacés vos y que la IA aplica sola cuando corresponde.',
      necesitas: ['Tres escritos tuyos del mismo tipo, sin datos de clientes.', 'En ChatGPT, plan Go o superior para crearla.'],
      minutos: 20,
    },
    secciones: [
      {
        titulo: 'Qué es una skill',
        parrafos: [
          'Una skill (Gemini y ChatGPT la llaman «habilidad») es una carpeta con instrucciones, ejemplos y, si hace falta, plantillas, que le enseñan a la IA a hacer una tarea concreta de una manera concreta. La IA la usa sola cuando tu pedido coincide con lo que la skill sabe hacer, o la llamás vos escribiendo «/».',
          'La diferencia con un proyecto: el proyecto es un lugar donde trabajás; la skill es un procedimiento que se usa en cualquier chat. "Cómo hacemos un pronto despacho en el estudio" es una skill; "los escritos del caso García" es un chat dentro de un proyecto.',
        ],
      },
      {
        titulo: 'Qué escritos conviene convertir en skill',
        parrafos: [
          'Los que se repiten y siguen siempre la misma estructura. En el estudio, los escritos de trámite que más hacemos son estos:',
        ],
        lista: [
          'Adjunta bono o acompaña comprobante de pago.',
          'Pronto despacho.',
          'Solicita libramiento de oficio.',
          'Contesta traslado de un recurso de revocatoria.',
          'Interpone apelación.',
        ],
      },
      {
        titulo: 'Crear una skill conversando',
        parrafos: [
          'No hace falta programar. En un chat nuevo, le decís qué skill querés y le pasás dos o tres escritos tuyos de ese tipo, sin datos de clientes. La IA te hace preguntas, arma la skill y te la deja lista para guardar.',
        ],
        pedido: {
          titulo: 'Pedido para crear la skill',
          texto:
            'Quiero crear una skill para redactar escritos de pronto despacho en el fuero civil de Tucumán, como los hace mi estudio.\n\nTe adjunto tres que presenté (les saqué los datos de los clientes). Fijate qué tienen en común: encabezado, fórmulas, cómo cito el expediente y cómo cierro.\n\nHaceme las preguntas que necesites y después armá la skill. Cuando la use, tiene que pedirme el número de expediente, la carátula y desde cuándo está paralizado.',
        },
      },
      {
        titulo: 'Paso a paso',
        parrafos: [
          'Claude y Gemini las tienen en el plan gratis. ChatGPT las guarda dentro de complementos, que se crean desde el plan Go.',
        ],
        ias: [
          {
            ia: 'claude',
            plan: 'Gratis y pagos. Hay que tener activada la ejecución de código.',
            pasos: [
              'Entrá a «Settings» › «Capabilities» y activá «Code execution and file creation» (en algunas cuentas se llama «Create and edit files»).',
              'En «Plugins», en la barra lateral (en algunas cuentas todavía se llama «Customize»), fijate que esté activada la skill «skill-creator»: es la que arma skills conversando.',
              'Abrí un chat nuevo y pegá el pedido para crear la skill, con tus escritos adjuntos.',
              'Respondé las preguntas. Al final, Claude te entrega la skill como archivo. Si te ofrece guardarla en tu cuenta, aceptá; si no, descargala y subila desde «Plugins» con «Add» › «Upload skill».',
              'Volvé a «Plugins» y fijate que la skill nueva esté activada.',
              'Probala en un chat nuevo: "Necesito un pronto despacho para el expediente…". Si no la usa sola, escribí «/» y elegila.',
            ],
            abrir: { texto: 'Activar la ejecución de código en Claude', url: 'https://claude.ai/settings/capabilities' },
          },
          {
            ia: 'chatgpt',
            plan: 'Gratis: usa complementos, pero no los crea. Go, Plus y Pro: crean y comparten complementos con habilidades.',
            pasos: [
              'En la barra lateral, entrá a «Complementos» (Plugins).',
              'En el directorio, buscá «Plugin Creator» (Creador de complementos) e instalalo.',
              'En un chat nuevo, escribí «@plugin-creator», pegá el pedido para crear la skill y adjuntá tus escritos.',
              'Respondé las preguntas y guardá el complemento cuando termine.',
              'Probalo en un chat nuevo. Para corregirlo: «Complementos» › el complemento › «•••» › «Edit».',
            ],
            abrir: { texto: 'Abrir los complementos de ChatGPT', url: 'https://chatgpt.com/plugins' },
          },
          {
            ia: 'gemini',
            plan: 'Gratis: hasta 100 habilidades activas. Para mayores de 18.',
            pasos: [
              'En la barra lateral, entrá a «Personalizar» (si no aparece, primero «Más») y abrí la pestaña «Habilidades».',
              'Tocá «Crear» › «Crear con Gemini».',
              'Pegá el pedido para crear la skill, adjuntá tus escritos y respondé las preguntas.',
              'Guardala. Para usarla, escribí «/» en un chat y elegila; también la aplica sola cuando corresponde.',
            ],
            abrir: { texto: 'Abrir mis habilidades en Gemini', url: 'https://gemini.google.com/agent/skills' },
          },
        ],
        cuidado:
          'Una skill copia tu manera de escribir, incluidos tus errores. Antes de guardarla, leé las instrucciones que armó y corregí lo que no harías así.',
      },
      {
        titulo: 'Skills, conectores y plugins',
        parrafos: [
          'Claude y ChatGPT reúnen todo en una página llamada «Plugins» (en ChatGPT, «Complementos»). Un plugin es un paquete que puede traer skills, conectores (el acceso a tu Drive o tu Gmail, que vemos en la guía siguiente) y comandos. Una skill sola ya es útil; con un conector, además puede leer el expediente de tu Drive.',
          'Un dato práctico: la skill que armes en Claude la podés usar en Gemini. Las dos aceptan subir el archivo SKILL.md, o un .zip con la carpeta de la skill.',
        ],
      },
    ],
    faqs: [
      {
        q: '¿Una skill sirve para cualquier escrito?',
        a: 'Sirve mejor para los que se repiten y tienen estructura fija. Para una contestación de demanda compleja, conviene trabajar en un proyecto con los archivos del caso y usar la skill solo para las partes de forma.',
      },
      {
        q: '¿La skill queda guardada en mi cuenta?',
        a: 'Sí. Queda en tu lista de skills y la podés desactivar, editar o borrar. También la podés descargar como archivo y pasársela a un colega para que la suba en su cuenta, aunque use otra IA.',
      },
    ],
  },

  // 4 -----------------------------------------------------------------------------------------
  {
    slug: 'ia-para-abogados-conectores-y-mcp',
    titulo: 'IA para abogados: conectores y MCP para usar tu Drive, Gmail y calendario',
    metaTitle: 'Conectores y MCP para abogados: Drive, Gmail y calendario | Guía paso a paso',
    metaDescription:
      'Qué es un conector, qué es MCP y cómo darle a la IA acceso a tu Drive, tu Gmail y tu calendario con permisos controlados. Paso a paso en Claude, ChatGPT y Gemini.',
    area: 'derecho-digital',
    resumen:
      'Con un conector, la IA lee el expediente en tu Drive y agenda el vencimiento en tu calendario. Qué es MCP y cómo conectar cada cosa sin perder el control.',
    actualizada: '2026-12-13',
    publicada: false,
    publico: 'colegas',
    preparacion: {
      logras: 'Que la IA lea una cédula de tu Drive, calcule el vencimiento y te proponga el evento en tu calendario, con tu aprobación.',
      necesitas: ['Una cuenta de Google con Drive, Gmail y Calendar.', 'Una carpeta de prueba en Drive con una cédula ficticia.'],
      minutos: 20,
    },
    secciones: [
      {
        titulo: 'Qué es un conector',
        parrafos: [
          'Un conector le da a la IA acceso a una app tuya: Google Drive, Gmail, Google Calendar, Outlook y muchas más. Sin conector, le tenés que subir cada archivo y copiarle cada dato. Con conector, le pedís "buscá la cédula del expediente en mi Drive y agendá el vencimiento" y lo hace, con tu aprobación.',
          'El acceso se da desde la app (iniciás sesión en Google y aceptás los permisos) y se puede quitar cuando quieras.',
        ],
      },
      {
        titulo: 'Qué es MCP',
        parrafos: [
          'MCP (Model Context Protocol) es el enchufe estándar por el que una IA se conecta con otro sistema. Lo creó Anthropic, la empresa de Claude, y hoy lo usan también ChatGPT y Gemini. La mayoría de los conectores funcionan, por dentro, con MCP.',
          'Para el abogado la consecuencia práctica es una: si un sistema tiene servidor MCP (un sistema de gestión del estudio, una base de jurisprudencia), se lo puede conectar a la IA pegando una dirección, aunque no figure en la lista de conectores. Eso se llama conector personalizado.',
        ],
      },
      {
        titulo: 'Conectar Drive, Gmail y Calendar',
        parrafos: ['Son tres conectores separados; se conectan igual.'],
        ias: [
          {
            ia: 'claude',
            plan: 'Gratis y pagos: Drive, Gmail y Calendar. En el plan gratis, además, un conector personalizado.',
            pasos: [
              'Entrá al directorio de conectores, desde «Plugins» en la barra lateral (en algunas cuentas, «Customize» › «Connectors»).',
              'Elegí Google Drive y tocá «Connect». Iniciá sesión con tu cuenta de Google y aceptá los permisos.',
              'Repetí con Gmail y con Google Calendar.',
              'En la ficha de cada conector, en «Tool permissions», dejá en «Needs approval» todo lo que modifica algo: enviar mails, crear o borrar eventos, crear archivos.',
              'En un chat, tocá «+» › «Connectors» y activá los que vas a usar en esa conversación.',
            ],
            abrir: { texto: 'Abrir los conectores de Claude', url: 'https://claude.ai/customize/connectors' },
          },
          {
            ia: 'chatgpt',
            plan: 'Desde Plus: Gmail y Calendar. Para Gratis y Go, y para Drive, OpenAI no publica en qué planes están: si no los ves, tu plan no los tiene.',
            pasos: [
              'Entrá a «Configuración» › «Complementos».',
              'Elegí Google Drive, tocá «Instalar complemento» y después «Conectar». Iniciá sesión con Google y aceptá los permisos.',
              'Repetí con Gmail y con Google Calendar.',
              'En «Complementos» › «Permisos de complementos», revisá qué puede hacer cada uno sin preguntarte.',
            ],
            abrir: { texto: 'Abrir los complementos de ChatGPT', url: 'https://chatgpt.com/plugins' },
          },
          {
            ia: 'gemini',
            plan: 'Gratis. Gmail, Calendar y Drive vienen juntos en «Google Workspace». Pide el Historial de Gemini activado.',
            pasos: [
              'En la barra lateral, entrá a «Personalizar» (si no aparece, primero «Más») › «Conectores».',
              'Buscá «Google Workspace» y tocá «Agregar».',
              'En un chat, escribí «@» y elegí la app que querés usar.',
              'Para quitar el acceso: en el conector, «Más opciones» › «Desconectar».',
            ],
            abrir: { texto: 'Abrir las apps conectadas de Gemini', url: 'https://gemini.google.com/apps' },
          },
        ],
        cuidado:
          'Nunca dejes en «Always allow» (o su equivalente) las acciones de enviar mails o borrar. Con el agente en modo automático, podría mandar un mail a un cliente o a la contraparte sin preguntarte.',
      },
      {
        titulo: 'Un pedido para probar',
        parrafos: ['Con los tres conectores activos, en un chat nuevo:'],
        pedido: {
          titulo: 'Pedido con Drive y Calendar',
          texto:
            'En mi Drive, en la carpeta "Práctica - Expediente de prueba", está la última cédula que me notificaron. Leela y decime qué se ordena, qué plazo corre y cuándo vence, contando días hábiles judiciales. Decime qué días hábiles contaste.\n\nDespués proponeme un evento en mi calendario para el vencimiento, con aviso dos días antes. No lo crees hasta que te confirme.',
        },
        cuidado:
          'La IA no conoce las ferias ni los días inhábiles que la Corte declara por acordada. Controlá vos el cómputo del plazo antes de aceptar el evento.',
      },
      {
        titulo: 'Conectar un sistema propio por MCP',
        parrafos: [
          'Si el sistema que usás tiene servidor MCP, el proveedor te da una dirección que empieza con https. En Claude se agrega desde el directorio de conectores, con «Add custom connector»: pegás la dirección, elegís cómo se identifica (normalmente, iniciando sesión) y listo. El plan gratis permite uno.',
          'En ChatGPT se agrega en la web, desde «Complementos» › «+» › «Add custom MCP server»; la documentación no es clara sobre qué planes personales lo tienen. En Gemini, por ahora, solo está disponible en Estados Unidos.',
        ],
      },
    ],
    faqs: [
      {
        q: '¿La IA entrena con mis mails si conecto Gmail?',
        a: 'Anthropic y OpenAI declaran que no entrenan con los datos que la IA lee de Gmail, Drive o Calendar a través de los conectores. Lo que pegás a mano en el chat es distinto: depende del ajuste de privacidad de tu cuenta. En Gemini con cuenta personal, además, una parte de los chats la revisan personas y no hay ajuste que lo evite.',
      },
      {
        q: '¿Puedo conectar el portal del Poder Judicial?',
        a: 'Hoy el portal no tiene conector ni servidor MCP. Lo que sí se puede es usar un agente con navegador, que lo abre como lo abrirías vos, siempre bajo tu supervisión y sin presentar nada por su cuenta.',
      },
    ],
  },
];
