// Sello de tiempo de un tercero (RFC 3161) para los informes del hasheador.
// Se manda SOLO la huella SHA-256 a /api/sello-tiempo (api/sello-tiempo.ts),
// que lo pide a Sectigo o DigiCert y lo verifica antes de devolverlo.

export interface Sello {
  /** Quién respondió: "Sectigo" o "DigiCert". */
  servicio: string;
  /** Hora del sello, ISO 8601 en UTC. */
  hora: string;
  serie: string;
  politica: string;
  /** Certificado que firmó el sello, p. ej. "Sectigo Public Time Stamping Signer R37 (Sectigo Limited)". */
  firmante: string;
  /** Respuesta RFC 3161 completa (.tsr) en base64. */
  tsr: string;
}

export async function pedirSello(sha256: string): Promise<Sello | null> {
  const ctrl = new AbortController();
  const reloj = window.setTimeout(() => ctrl.abort(), 25_000);
  try {
    const r = await fetch('/api/sello-tiempo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sha256 }),
      signal: ctrl.signal,
    });
    const d = await r.json().catch(() => null);
    if (!r.ok || !d?.ok || typeof d.tsr !== 'string' || typeof d.hora !== 'string') return null;
    return {
      servicio: String(d.servicio),
      hora: d.hora,
      serie: String(d.serie ?? ''),
      politica: String(d.politica ?? ''),
      firmante: String(d.firmante ?? d.servicio),
      tsr: d.tsr,
    };
  } catch {
    return null;
  } finally {
    window.clearTimeout(reloj);
  }
}

export function descargarTsr(sello: Sello, nombre: string) {
  const binario = atob(sello.tsr);
  const bytes = Uint8Array.from(binario, (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/timestamp-reply' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
