// «Mandar al estudio»: después de sellar, la persona puede mandar el paquete al estudio y dejar una consulta. Es lo único de la extensión que sube contenido, y solo si la persona lo
// elige: el .zip va directo al almacenamiento del estudio con una dirección firmada que da /api/estudio, y la
// consulta entra a MR System con el paquete adjunto. Hasta 50 MB; si pesa más, va solo el número de informe.

const API = 'https://www.marcorossi.com.ar/api/estudio';
const MAX = 50 * 1024 * 1024;

export interface PaqueteParaEstudio {
  zip: Uint8Array<ArrayBuffer>;
  sha256: string;
  numero: string | null;
  nombre: string;
  detalle: string;
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const tamano = (b: number) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(b / 1024)} KB`);

let paquete: PaqueteParaEstudio | null = null;
let enviado = false;

async function postear(cuerpo: unknown, ms = 20_000) {
  const ctrl = new AbortController();
  const reloj = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo),
      signal: ctrl.signal,
    });
    const d = await r.json().catch(() => null);
    if (!r.ok || !d?.ok) throw new Error(typeof d?.error === 'string' ? d.error : 'No se pudo enviar. Probá de nuevo.');
    return d;
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw new Error('El servidor tardó demasiado. Probá de nuevo.');
    throw e;
  } finally {
    clearTimeout(reloj);
  }
}

async function subirPaquete(p: PaqueteParaEstudio, avance: (t: string) => void): Promise<string> {
  const { url, ruta } = await postear({ paso: 'subida', sha256: p.sha256, bytes: p.zip.length });
  avance(`Subiendo el paquete (${tamano(p.zip.length)})…`);
  const ctrl = new AbortController();
  const reloj = setTimeout(() => ctrl.abort(), 10 * 60_000);
  try {
    const r = await fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/zip', 'x-upsert': 'false' },
      body: new Blob([p.zip], { type: 'application/zip' }),
      signal: ctrl.signal,
    });
    if (!r.ok) throw new Error('No se pudo subir el paquete. Probá de nuevo o mandalo sin adjuntar.');
  } finally {
    clearTimeout(reloj);
  }
  return ruta as string;
}

function abrir() {
  if (!paquete) return;
  $('form-estudio').hidden = false;
  $('form-titulo').textContent = 'Mandar la prueba al estudio';
  $('form-ayuda').textContent =
    'Lo ve el equipo del estudio y te contactamos para decirte qué hacer con esta prueba. La primera consulta es gratis y dura 20 minutos.';
  $('e-mensaje-rotulo').textContent = 'Qué pasó';
  if (!$<HTMLInputElement>('e-nombre').value) $<HTMLInputElement>('e-nombre').value = paquete.nombre;
  if (!$<HTMLTextAreaElement>('e-mensaje').value && paquete.detalle) $<HTMLTextAreaElement>('e-mensaje').value = paquete.detalle;
  const cabe = paquete.zip.length <= MAX;
  $<HTMLInputElement>('e-adjuntar').checked = cabe;
  $<HTMLInputElement>('e-adjuntar').disabled = !cabe;
  $('e-adjuntar-texto').textContent = `Adjuntar el paquete sellado (${tamano(paquete.zip.length)}). Lo ve solo el estudio.`;
  $('e-sin-adjunto').hidden = cabe;
  $('e-sin-adjunto').textContent = cabe
    ? ''
    : 'El paquete pesa más de 50 MB: va solo el número de informe. Guardalo y traelo a la consulta.';
  $('e-estado').textContent = enviado ? 'Ya lo mandaste. Si lo mandás de nuevo, nos llega otra vez.' : '';
  $<HTMLInputElement>('e-nombre').focus();
}

async function enviar(ev: Event) {
  ev.preventDefault();
  if (!paquete) return;
  const nombre = $<HTMLInputElement>('e-nombre').value.trim();
  const telefono = $<HTMLInputElement>('e-telefono').value.trim();
  const email = $<HTMLInputElement>('e-email').value.trim();
  const mensaje = $<HTMLTextAreaElement>('e-mensaje').value.trim();
  const estado = (t: string) => ($('e-estado').textContent = t);
  if (!nombre || !mensaje) return estado('Completá tu nombre y qué pasó.');
  if (!telefono && !email) return estado('Dejá un WhatsApp o un mail para que te contactemos.');
  const boton = $<HTMLButtonElement>('e-enviar');
  boton.disabled = true;
  try {
    let ruta: string | undefined;
    if ($<HTMLInputElement>('e-adjuntar').checked && paquete.zip.length <= MAX) {
      estado('Preparando el envío…');
      ruta = await subirPaquete(paquete, estado);
    }
    estado('Enviando…');
    await postear({
      paso: 'consulta',
      nombre,
      telefono,
      email,
      mensaje,
      motivo: 'consulta',
      numero: paquete.numero ?? undefined,
      sha256: paquete.sha256,
      ...(ruta ? { ruta, bytes: paquete.zip.length } : {}),
    });
    enviado = true;
    estado(`Listo: el estudio recibió ${ruta ? 'tu prueba' : 'tu consulta'}. Te contactamos a la brevedad.`);
  } catch (e) {
    estado(e instanceof Error ? e.message : 'No se pudo enviar. Probá de nuevo.');
  } finally {
    boton.disabled = false;
  }
}

/** Lo llama el panel al terminar de sellar (o con null al empezar otra captura). */
export function prepararEstudio(p: PaqueteParaEstudio | null) {
  paquete = p;
  enviado = false;
  $('form-estudio').hidden = true;
  $('e-estado').textContent = '';
}

$('abrir-estudio').addEventListener('click', abrir);
$('form-estudio').addEventListener('submit', (e) => void enviar(e));
