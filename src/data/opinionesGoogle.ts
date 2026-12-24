// Opiniones de la ficha de Google del estudio («Marco Rossi Estudio Jurídico»), copiadas textuales el 22/12/2026.
// Se muestran de a una arriba de la portada (LoopOpiniones: las ocho primeras que no son del curso) y completas en la
// sección Opiniones.
//
// Van con nombre de pila e inicial, igual que las que se dejan en /opinar. Es una selección de las que tienen texto.
//
// Para sumar una: copiar el texto tal cual y, si es largo, elegir para `frase` un fragmento literal, seguido y
// corto (hasta unas 50 letras: en el celular entra en dos renglones).
// Las seis primeras son las que salen en la sección Opiniones. Al actualizar, cambiar también RESUMEN_GOOGLE.

export interface OpinionGoogle {
  nombre: string;
  estrellas: 1 | 2 | 3 | 4 | 5;
  texto: string;
  /** Fragmento literal para el panel de arriba, si el texto completo es largo. */
  frase?: string;
  /** AAAA-MM */
  fecha: string;
  /** La opinión es sobre el curso de IA para abogados, no sobre un caso. */
  curso?: boolean;
}

/** Lo que muestra la ficha: promedio y cantidad de opiniones, al 22/12/2026. */
export const RESUMEN_GOOGLE = { promedio: 5, total: 21 } as const;

export const OPINIONES_GOOGLE: OpinionGoogle[] = [
  {
    nombre: 'Maximiliano P.',
    estrellas: 5,
    texto:
      'Muy buena experiencia con el Estudio Jurídico Marco Rossi. Me atendieron con mucha amabilidad desde el primer contacto. Se nota el compromiso con cada caso. Me explicaron todo con claridad, sin vueltas y sin palabras difíciles. Lo recomiendo.',
    frase: 'Me explicaron todo con claridad, sin vueltas',
    fecha: '2026-12',
  },
  {
    nombre: 'Marcelo M.',
    estrellas: 5,
    texto:
      'Excelente atención y profesionalismo. Destacó el compromiso, responsabilidad y la claridad al asesorarme. Me brindaron confianza y me acompañaron durante todo el proceso. Resolvieron favorablemente mis casos. Lo recomiendo 100%',
    frase: 'Me brindaron confianza y me acompañaron',
    fecha: '2026-12',
  },
  {
    nombre: 'Mario M.',
    estrellas: 5,
    texto: 'Fui por una consulta y despejaron todas mis dudas, un servicio excelente por parte del Dr Marco Rossi',
    frase: 'Fui por una consulta y despejaron todas mis dudas',
    fecha: '2026-12',
  },
  {
    nombre: 'Nahim E.',
    estrellas: 5,
    texto: 'Excelente atención de los profesionales. Evacuaron mis dudas rápidamente, súper recomendados',
    frase: 'Evacuaron mis dudas rápidamente',
    fecha: '2026-12',
  },
  {
    nombre: 'Jacquie R.',
    estrellas: 5,
    texto:
      'Excelente curso! Explica de manera clara y sencilla las distintas funciones de la IA, cómo aprovecharlas al máximo y qué precauciones tener en cuenta para utilizarla de forma responsable.',
    frase: 'Explica de manera clara y sencilla las distintas funciones de la IA',
    fecha: '2026-12',
    curso: true,
  },
  {
    nombre: 'Emiliano G.',
    estrellas: 5,
    texto: 'Excelente atención, muy recomendable el estudio jurídico',
    frase: 'Excelente atención, muy recomendable',
    fecha: '2026-12',
  },
  { nombre: 'Maria G.', estrellas: 5, texto: 'Excelencia, profesionalismo y ejecutividad', fecha: '2026-12' },
  { nombre: 'Ernestina L.', estrellas: 5, texto: 'Muy cracks y atentos siempre, gracias', fecha: '2026-12' },
  { nombre: 'Pablo L.', estrellas: 5, texto: 'Excelente el curso. Totalmente práctico. Súper recomendable.', fecha: '2026-12', curso: true },
  { nombre: 'Daniel F.', estrellas: 5, texto: 'Excelentes profesionales. Muy recomendable.', fecha: '2026-12' },
  { nombre: 'Joaquin L.', estrellas: 5, texto: 'Excelente atencion y asesoramiento', fecha: '2026-12' },
  { nombre: 'Alberto C.', estrellas: 5, texto: 'Estoy empezando con la IA y este curso es claro, practico y completo.', fecha: '2026-12', curso: true },
  { nombre: 'Augusto S.', estrellas: 5, texto: 'Excelente profesionales!', fecha: '2026-12' },
];
