// Lo que la página trae escrito por dentro, además de la imagen: datos de la cuenta que se muestra (usuario e
// identificador numérico, que no cambia aunque cambie el nombre), la hora según el servidor del sitio y, en los
// chats, cada mensaje con su remitente y su hora, para armar la transcripción.
// Todo se lee con chrome.scripting en la pestaña donde la persona tocó la extensión. Es lo que la página
// mostraba: se presenta como tal, y lo confirma un perito.

export interface DatosCuenta {
  sitio: string;
  /** Usuario o identificador que sale de la dirección (instagram.com/usuario, facebook.com/profile.php?id=…). */
  usuario?: string;
  idDeLaDireccion?: string;
  /** Etiquetas públicas de la página (og:title, og:url, al:…) que describen lo que se muestra. */
  etiquetas: Record<string, string>;
  /** Números que el código de la página asocia a la cuenta o a la publicación mostrada. */
  identificadores: { clave: string; valor: string }[];
}

export interface Mensaje {
  /** «[10:32, 4/12/2026] Juan Pérez» tal como lo escribe WhatsApp Web, o vacío si el sitio no lo dice. */
  encabezado: string;
  texto: string;
}

// --- Funciones que corren dentro de la página (sin cierres: chrome.scripting las serializa) ----------------

/** Datos de la cuenta y hora del servidor del sitio. */
export async function enLaPaginaDatos(): Promise<{ cuenta: DatosCuenta; horaSitio: string | null }> {
  const etiquetas: Record<string, string> = {};
  for (const m of Array.from(document.querySelectorAll('meta[property],meta[name]'))) {
    const clave = m.getAttribute('property') || m.getAttribute('name') || '';
    const valor = m.getAttribute('content') || '';
    if (/^(og:(title|url|type|description|site_name)|al:(ios|android):url|twitter:(site|creator|title)|description)$/i.test(clave) && valor) {
      etiquetas[clave] = valor.slice(0, 400);
    }
  }
  const canonica = document.querySelector('link[rel="canonical"]')?.getAttribute('href');
  if (canonica) etiquetas.canonical = canonica;

  const u = new URL(location.href);
  const sitio = u.hostname.replace(/^www\.|^m\.|^web\./, '');
  const partes = u.pathname.split('/').filter(Boolean);
  const reservadas = new Set(['p', 'reel', 'reels', 'stories', 'explore', 'direct', 'messages', 't', 'watch', 'groups', 'photo', 'photos', 'posts', 'status', 'video', 'home', 'search']);
  let usuario: string | undefined;
  let idDeLaDireccion: string | undefined;
  const id = u.searchParams.get('id');
  if (/facebook\.com$/.test(sitio) && id && /^\d{5,20}$/.test(id)) idDeLaDireccion = id;
  else if (/tiktok\.com$/.test(sitio) && partes[0]?.startsWith('@')) usuario = partes[0];
  else if (/(instagram|facebook|x|twitter|threads)\.(com|net)$/.test(sitio) && partes[0] && !reservadas.has(partes[0].toLowerCase())) {
    usuario = partes[0].replace(/^@/, '');
  }
  // Instagram y Facebook ponen el número de la cuenta en las etiquetas para abrir la app.
  for (const v of [etiquetas['al:ios:url'], etiquetas['al:android:url']]) {
    const n = v?.match(/(?:profile|user|page)[/?](?:id=)?(\d{5,20})/)?.[1];
    if (n && !idDeLaDireccion) idDeLaDireccion = n;
    const nombre = v?.match(/user\?username=([\w.]+)/)?.[1];
    if (nombre && !usuario) usuario = nombre;
  }

  // Números asociados a la cuenta o a la publicación que se muestra. Se excluyen las claves que describen a quien
  // tiene la sesión iniciada (userID, actorID, viewer…): serían de la persona que captura, no de la otra parte.
  const identificadores: { clave: string; valor: string }[] = [];
  const vistos = new Set<string>();
  const claves = /"(profile_id|profileID|owner_id|page_id|pageID|target_id|instagram_user_id|post_id|media_id|story_fbid|group_id)"\s*:\s*"?(\d{5,20})"?/g;
  let leidos = 0;
  for (const s of Array.from(document.scripts)) {
    const t = s.textContent || '';
    if (!t || leidos > 3_000_000) continue;
    leidos += t.length;
    for (const m of t.matchAll(claves)) {
      const par = `${m[1]}=${m[2]}`;
      if (vistos.has(par) || identificadores.length >= 15) continue;
      vistos.add(par);
      identificadores.push({ clave: m[1]!, valor: m[2]! });
    }
  }

  // Hora según el servidor del sitio (encabezado Date de la respuesta): un reloj ajeno a la computadora.
  let horaSitio: string | null = null;
  try {
    const ctrl = new AbortController();
    const reloj = setTimeout(() => ctrl.abort(), 4000);
    const r = await fetch(location.href, { method: 'HEAD', cache: 'no-store', credentials: 'same-origin', signal: ctrl.signal });
    clearTimeout(reloj);
    const fecha = r.headers.get('date');
    if (fecha && !Number.isNaN(Date.parse(fecha))) horaSitio = new Date(fecha).toISOString();
  } catch {
    /* el sitio no responde a HEAD o lo bloquea: queda sin hora del sitio */
  }

  return { cuenta: { sitio, usuario, idDeLaDireccion, etiquetas, identificadores }, horaSitio };
}

/** Mensajes a la vista, de arriba abajo. WhatsApp Web los trae con remitente y hora; en otros chats, solo el texto. */
export function enLaPaginaMensajes(): { mensajes: { encabezado: string; texto: string }[]; fuente: 'whatsapp' | 'filas' | null } {
  const limpiar = (t: string) => t.replace(/‎|‏/g, '').replace(/\n{3,}/g, '\n\n').trim();
  const visible = (el: Element) => {
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight && r.width > 0;
  };
  if (/web\.whatsapp\.com$/.test(location.hostname)) {
    const mensajes = Array.from(document.querySelectorAll('[data-pre-plain-text]'))
      .filter(visible)
      .map((el) => ({
        encabezado: (el.getAttribute('data-pre-plain-text') || '').trim().replace(/:\s*$/, ''),
        texto: limpiar((el as HTMLElement).innerText || ''),
      }))
      .filter((m) => m.texto);
    return { mensajes, fuente: 'whatsapp' };
  }
  // Messenger, mensajes de Instagram y otros: las filas de la conversación (role="row"), sin remitente seguro.
  const filas = Array.from(document.querySelectorAll('[role="row"]')).filter(visible);
  if (filas.length >= 2) {
    const mensajes = filas
      .map((el) => ({ encabezado: '', texto: limpiar((el as HTMLElement).innerText || '').slice(0, 4000) }))
      .filter((m) => m.texto);
    return { mensajes, fuente: 'filas' };
  }
  return { mensajes: [], fuente: null };
}

// --- Del lado del panel ---------------------------------------------------------------------------------

/** Junta los mensajes de cada pantalla sin repetir, en el orden de la conversación. */
export class Transcripcion {
  private lista: Mensaje[] = [];
  private vistos = new Set<string>();
  fuente: 'whatsapp' | 'filas' | null = null;

  get mensajes() {
    return this.lista;
  }

  sumar(nuevos: Mensaje[], fuente: 'whatsapp' | 'filas' | null, direccion?: 'arriba' | 'abajo') {
    if (!fuente || !nuevos.length) return;
    this.fuente ??= fuente;
    const frescos = nuevos.filter((m) => {
      const k = `${m.encabezado}\u0000${m.texto}`;
      if (this.vistos.has(k)) return false;
      this.vistos.add(k);
      return true;
    });
    // Subiendo por el chat, cada pantalla muestra lo anterior: va adelante.
    this.lista = direccion === 'arriba' ? [...frescos, ...this.lista] : [...this.lista, ...frescos];
  }

  restaurar(mensajes: Mensaje[], fuente: 'whatsapp' | 'filas' | null) {
    this.lista = [];
    this.vistos.clear();
    this.fuente = null;
    this.sumar(mensajes, fuente);
  }

  vaciar() {
    this.restaurar([], null);
  }

  texto(): string {
    return this.lista.map((m) => (m.encabezado ? `${m.encabezado}: ${m.texto}` : m.texto)).join('\n\n');
  }
}
