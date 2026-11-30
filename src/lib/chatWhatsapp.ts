// Lectura de un chat de WhatsApp exportado ("Exportar chat" → "Incluir archivos"),
// todo en el navegador: el .zip (iPhone y Android nuevos) o los archivos sueltos
// (el .txt del chat más fotos, audios y videos). Calcula la huella SHA-256 de
// cada archivo y arma un resumen del chat para el informe.

import { unzipSync } from 'fflate';
import { huella, todasLasHuellas, type Algoritmo } from '@/lib/huellas';

export interface ArchivoDelChat {
  nombre: string;
  bytes: number;
  sha256: string;
}

export interface ResumenChat {
  /** Nombre del .txt del chat dentro del export. */
  archivoChat: string;
  mensajes: number;
  participantes: string[];
  /** Fecha y hora del primer y del último mensaje, tal como figuran en el chat. */
  primero?: string;
  ultimo?: string;
  adjuntosMencionados: number;
  /** Adjuntos que el chat nombra pero no vinieron en el export. */
  adjuntosFaltantes: string[];
  /** Mensajes con "<Multimedia omitido>": el chat se exportó sin archivos. */
  multimediaOmitida: number;
}

export type ChatLeido =
  | {
      tipo: 'zip';
      contenedor: { nombre: string; bytes: number; huellas: Record<Algoritmo, string> };
      archivos: ArchivoDelChat[];
      resumen: ResumenChat | null;
    }
  | {
      tipo: 'sueltos';
      /** SHA-256 de `lista` (formato de sha256sum: "huella  nombre", ordenado por nombre). */
      huellaConjunto: string;
      lista: string;
      bytes: number;
      archivos: ArchivoDelChat[];
      resumen: ResumenChat | null;
    };

export const MAX_BYTES_CHAT = 250 * 1024 * 1024;

const base = (ruta: string) => ruta.split('/').pop() ?? ruta;
const sinMarcas = (s: string) => s.replace(/[‎‏‪-‮﻿]/g, '');

// "[28/11/26, 14:03:05] Nombre: …" (iPhone) o "28/11/26, 14:03 - Nombre: …" (Android),
// con hora de 24 h o con "p. m.".
const INICIO =
  /^\s*\[?(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4},?\s+\d{1,2}:\d{2}(?::\d{2})?(?:[\s  ]*[ap]\.?\s?m\.?)?)\]?\s*(?:-\s+)?(.*)$/i;
const AUTOR = /^([^:]{1,60}?):\s/;
// Avisos de WhatsApp que el export pone como si fueran mensajes de alguien.
const AVISO = /^(?:los mensajes y las llamadas est[aá]n cifrados|messages and calls are end-to-end encrypted|cre[oó] (?:el )?grupo|created group)/i;
const ADJUNTO_IPHONE = /<(?:adjunto|attached|anexo):\s*([^>]+?)\s*>/gi;
const ADJUNTO_ANDROID = /([\w\-.() ]+\.[a-z0-9]{2,5})\s+\((?:archivo adjunto|file attached|arquivo anexado)\)/gi;
const OMITIDO = /<(?:multimedia omitid[oa]|media omitted|archivo omitido|imagen omitida|audio omitido|video omitido|sticker omitido)>/gi;

export function resumirChat(texto: string, archivoChat: string, presentes: Set<string>): ResumenChat {
  let mensajes = 0;
  let primero: string | undefined;
  let ultimo: string | undefined;
  const participantes = new Set<string>();
  for (const cruda of texto.split(/\r?\n/)) {
    const linea = sinMarcas(cruda);
    const m = linea.match(INICIO);
    if (!m) continue;
    const autor = m[2].match(AUTOR);
    if (!autor) continue; // avisos del sistema sin autor
    if (AVISO.test(m[2].slice(autor[0].length).trim())) continue;
    mensajes++;
    primero ??= m[1].trim();
    ultimo = m[1].trim();
    participantes.add(autor[1].replace(/^~\s*/, '').trim());
  }
  const mencionados = new Set<string>();
  const limpio = sinMarcas(texto);
  for (const m of limpio.matchAll(ADJUNTO_IPHONE)) mencionados.add(m[1].trim());
  for (const m of limpio.matchAll(ADJUNTO_ANDROID)) mencionados.add(m[1].trim());
  return {
    archivoChat,
    mensajes,
    participantes: [...participantes],
    primero,
    ultimo,
    adjuntosMencionados: mencionados.size,
    adjuntosFaltantes: [...mencionados].filter((n) => !presentes.has(n)),
    multimediaOmitida: limpio.match(OMITIDO)?.length ?? 0,
  };
}

function elegirChat(nombres: string[]): string | undefined {
  const txt = nombres.filter((n) => n.toLowerCase().endsWith('.txt'));
  return (
    txt.find((n) => base(n).toLowerCase() === '_chat.txt') ??
    txt.find((n) => /whatsapp|chat/i.test(base(n))) ??
    (txt.length === 1 ? txt[0] : undefined)
  );
}

const sha256 = (datos: Uint8Array) => huella('SHA-256', datos as Uint8Array<ArrayBuffer>);

// Deja respirar a la pantalla entre archivo y archivo (un export puede tener cientos).
const respirar = () => new Promise((r) => setTimeout(r, 0));

export async function leerChat(entrada: File[], avance?: (hechos: number, total: number) => void): Promise<ChatLeido> {
  const total = entrada.reduce((s, f) => s + f.size, 0);
  if (total > MAX_BYTES_CHAT) {
    throw new Error(`El export pesa ${(total / 1024 / 1024).toFixed(0)} MB. El máximo es ${MAX_BYTES_CHAT / 1024 / 1024} MB.`);
  }

  const esZip = entrada.length === 1 && /\.zip$/i.test(entrada[0].name);
  if (esZip) {
    const zip = new Uint8Array(await entrada[0].arrayBuffer());
    let contenido: Record<string, Uint8Array>;
    try {
      contenido = unzipSync(zip, {
        filter: (f) => !f.name.endsWith('/') && !f.name.startsWith('__MACOSX/') && !base(f.name).startsWith('._'),
      });
    } catch {
      throw new Error('No pudimos abrir el .zip. Probá exportar el chat de nuevo.');
    }
    const nombres = Object.keys(contenido).sort((a, b) => a.localeCompare(b));
    if (nombres.length === 0) throw new Error('El .zip está vacío.');
    const archivos: ArchivoDelChat[] = [];
    for (const [i, nombre] of nombres.entries()) {
      archivos.push({ nombre, bytes: contenido[nombre].length, sha256: await sha256(contenido[nombre]) });
      avance?.(i + 1, nombres.length);
      if (i % 20 === 19) await respirar();
    }
    const chat = elegirChat(nombres);
    const resumen = chat
      ? resumirChat(new TextDecoder().decode(contenido[chat]), chat, new Set(nombres.map(base)))
      : null;
    return {
      tipo: 'zip',
      contenedor: { nombre: entrada[0].name, bytes: zip.length, huellas: await todasLasHuellas(zip) },
      archivos,
      resumen,
    };
  }

  const ordenados = [...entrada].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const archivos: ArchivoDelChat[] = [];
  let textoChat: string | undefined;
  const chat = elegirChat(ordenados.map((f) => f.name));
  for (const [i, f] of ordenados.entries()) {
    const datos = new Uint8Array(await f.arrayBuffer());
    archivos.push({ nombre: f.name, bytes: datos.length, sha256: await sha256(datos) });
    if (f.name === chat) textoChat = new TextDecoder().decode(datos);
    avance?.(i + 1, ordenados.length);
    if (i % 20 === 19) await respirar();
  }
  // La lista en el formato de sha256sum: se puede rehacer con las huellas del informe.
  const lista = archivos.map((a) => `${a.sha256}  ${a.nombre}\n`).join('');
  return {
    tipo: 'sueltos',
    huellaConjunto: await sha256(new TextEncoder().encode(lista)),
    lista,
    bytes: total,
    archivos,
    resumen: chat && textoChat !== undefined ? resumirChat(textoChat, chat, new Set(archivos.map((a) => a.nombre))) : null,
  };
}
