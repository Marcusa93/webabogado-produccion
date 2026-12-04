// Lo capturado se guarda en la computadora (IndexedDB de la extensión) a medida que se hace, para no perderlo si
// se cierra el panel o el navegador antes de sellar: al volver a abrir, el panel ofrece «Retomar». Cada tramo del
// video se guarda apenas se graba, así un video cortado a la mitad se recupera hasta el último tramo.
// Se borra todo al sellar o al descartar. Nada de esto sale de la computadora.

const DB = 'sella-sesion';
const PIEZAS = 'piezas';
const TRAMOS = 'tramos';
const ESTADO = 'estado';

export type TipoPieza = 'captura' | 'pagina' | 'video' | 'copia';

export interface PiezaGuardada {
  id: string;
  tipo: TipoPieza;
  orden: number;
  valor: unknown;
}

export interface TramoGuardado {
  ref: string;
  videoId: string;
  n: number;
  datos: Uint8Array<ArrayBuffer>;
  meta: unknown;
}

function abrir(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(PIEZAS, { keyPath: 'id' });
      req.result.createObjectStore(TRAMOS, { keyPath: 'ref' });
      req.result.createObjectStore(ESTADO);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function operar<T>(store: string, modo: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await abrir();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(store, modo);
      const req = fn(tx.objectStore(store));
      tx.oncomplete = () => resolve(req.result as T);
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

// Sin almacenamiento (disco lleno, modo privado), la captura sigue igual: solo no se puede retomar.
const seguro = <T>(p: Promise<T>) => p.catch(() => undefined);

let orden = Date.now();

export const guardarPieza = (id: string, tipo: TipoPieza, valor: unknown) =>
  seguro(operar(PIEZAS, 'readwrite', (s) => s.put({ id, tipo, orden: orden++, valor } satisfies PiezaGuardada)));

export const borrarPieza = (id: string) => seguro(operar(PIEZAS, 'readwrite', (s) => s.delete(id)));

export const guardarTramo = (t: TramoGuardado) => seguro(operar(TRAMOS, 'readwrite', (s) => s.put(t)));

export async function borrarTramosDe(videoId: string) {
  const todos = (await seguro(operar<TramoGuardado[]>(TRAMOS, 'readonly', (s) => s.getAll()))) ?? [];
  await Promise.all(todos.filter((t) => t.videoId === videoId).map((t) => seguro(operar(TRAMOS, 'readwrite', (s) => s.delete(t.ref)))));
}

export const guardarEstado = (clave: string, valor: unknown) => seguro(operar(ESTADO, 'readwrite', (s) => s.put(valor, clave)));

export interface Sesion {
  piezas: PiezaGuardada[];
  tramos: TramoGuardado[];
  cadena: unknown;
  extras: unknown;
  inicio: number | null;
}

export async function leerSesion(): Promise<Sesion> {
  const [piezas, tramos, cadena, extras, inicio] = await Promise.all([
    seguro(operar<PiezaGuardada[]>(PIEZAS, 'readonly', (s) => s.getAll())),
    seguro(operar<TramoGuardado[]>(TRAMOS, 'readonly', (s) => s.getAll())),
    seguro(operar<unknown>(ESTADO, 'readonly', (s) => s.get('cadena'))),
    seguro(operar<unknown>(ESTADO, 'readonly', (s) => s.get('extras'))),
    seguro(operar<number>(ESTADO, 'readonly', (s) => s.get('inicio'))),
  ]);
  return {
    piezas: (piezas ?? []).sort((a, b) => a.orden - b.orden),
    tramos: (tramos ?? []).sort((a, b) => a.n - b.n),
    cadena: cadena ?? null,
    extras: extras ?? null,
    inicio: typeof inicio === 'number' ? inicio : null,
  };
}

export async function borrarSesion() {
  await Promise.all([PIEZAS, TRAMOS, ESTADO].map((store) => seguro(operar(store, 'readwrite', (s) => s.clear()))));
}

/** Marca cuándo empezó lo que está sin sellar (para el aviso de «Retomar»). */
export async function marcarInicio() {
  const actual = await seguro(operar<number>(ESTADO, 'readonly', (s) => s.get('inicio')));
  if (typeof actual !== 'number') await guardarEstado('inicio', Date.now());
}
