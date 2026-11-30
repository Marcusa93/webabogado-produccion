// Envío por el bot del sitio (@Estudio_Rossi_Bot) al chat del estudio.
// Usa las mismas claves que la API del sitio: TELEGRAM_BOT_TOKEN y TELEGRAM_CHAT_ID.

const API = 'https://api.telegram.org';

export function credenciales() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chat = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !chat) throw new Error('Faltan TELEGRAM_BOT_TOKEN o TELEGRAM_CHAT_ID');
  return { token, chat };
}

export async function llamar(metodo: string, params: Record<string, unknown>, timeoutMs = 20_000): Promise<any> {
  const { token } = credenciales();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const resp = await fetch(`${API}/bot${token}/${metodo}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: ctrl.signal,
    });
    const datos = await resp.json().catch(() => ({}));
    if (!resp.ok || !datos.ok) throw new Error(`Telegram ${metodo} ${resp.status}: ${datos.description ?? ''}`);
    return datos.result;
  } finally {
    clearTimeout(timer);
  }
}

/** Manda un mensaje (HTML) al chat del estudio. Nunca tira: si falla, lo deja en el log. */
export async function avisar(texto: string, chatId?: string): Promise<boolean> {
  try {
    await llamar('sendMessage', {
      chat_id: chatId ?? credenciales().chat,
      text: texto.length > 4000 ? `${texto.slice(0, 3990)}…` : texto,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    });
    return true;
  } catch (e: any) {
    console.error('[vigia] no pude mandar a Telegram:', e?.message || e);
    return false;
  }
}
