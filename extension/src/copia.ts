// Copia independiente del servidor: para una página que se ve sin iniciar sesión (una publicación o un perfil
// público), el servidor del estudio la abre por su cuenta con un navegador automático, sin la sesión de la
// persona, arma su propio paquete, lo sella y lo registra (/api/captura, el mismo modo «Página web» de
// /herramientas). La extensión baja ese paquete, comprueba que su huella sea la sellada y lo suma al suyo.
// Lo que muestra no pasó por la computadora de la persona: es la parte que no depende de ella.

import { huella } from '@/lib/huellas';
import { serviciosElegidos, type Sello } from '@/lib/registro';

const SITIO = 'https://www.marcorossi.com.ar';

export interface CopiaServidor {
  id: string;
  url: string;
  numero: string | null;
  sha256: string;
  bytes: number;
  sellos: Sello[];
  /** Hora del primer sello (o de la respuesta, si no hubo sellos). */
  hora: string;
  datos: Uint8Array<ArrayBuffer>;
}

export async function pedirCopia(url: string): Promise<CopiaServidor> {
  const ctrl = new AbortController();
  const reloj = setTimeout(() => ctrl.abort(), 150_000);
  try {
    const r = await fetch(`${SITIO}/api/captura`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, servicios: serviciosElegidos(), origen: 'extension' }),
      signal: ctrl.signal,
    });
    const d = await r.json().catch(() => null);
    if (!r.ok || !d?.ok) throw new Error(typeof d?.error === 'string' ? d.error : 'El servidor no pudo copiar la página.');
    const z = await fetch(`${SITIO}${d.descarga}`, { signal: ctrl.signal });
    if (!z.ok) throw new Error('No se pudo bajar la copia del servidor.');
    const datos = new Uint8Array(await z.arrayBuffer());
    const sha256 = await huella('SHA-256', datos);
    if (sha256 !== d.sha256) throw new Error('La copia que llegó no coincide con la sellada. Probá de nuevo.');
    const sellos: Sello[] = Array.isArray(d.sellos) ? d.sellos : [];
    return {
      id: `s${Date.now().toString(36)}`,
      url,
      numero: typeof d.numero === 'string' ? d.numero : null,
      sha256,
      bytes: datos.length,
      sellos,
      hora: sellos[0]?.hora ?? new Date().toISOString(),
      datos,
    };
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw new Error('El servidor tardó demasiado. Probá de nuevo.');
    throw e;
  } finally {
    clearTimeout(reloj);
  }
}
