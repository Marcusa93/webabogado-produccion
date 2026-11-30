// /api/csp-report
// El navegador manda acá un aviso cada vez que la Content-Security-Policy
// (deploy/marcorossi.caddy) bloquea algo: un script inyectado, un servicio
// nuevo que nadie agregó a la política, una extensión del visitante.
// Solo se deja una línea en el log; el vigía (vigia/) las cuenta y las resume.
//
// Formatos: `report-uri` manda {"csp-report": {...}} (application/csp-report);
// la Reporting API manda [{type: "csp-violation", body: {...}}].

const MAX_POR_MINUTO = 60;
let ventana = { inicio: 0, cantidad: 0 };

const corto = (valor: unknown, max = 160) => String(valor ?? '').replace(/\s+/g, ' ').slice(0, max);

function informes(body: unknown): Record<string, unknown>[] {
  let datos = body;
  if (typeof datos === 'string') {
    try {
      datos = JSON.parse(datos);
    } catch {
      return [];
    }
  }
  if (Array.isArray(datos)) {
    return datos.map((d) => (d && typeof d === 'object' ? (d as any).body : null)).filter(Boolean);
  }
  const unico = (datos as any)?.['csp-report'];
  return unico && typeof unico === 'object' ? [unico] : [];
}

export default function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method Not Allowed' });

  const ahora = Date.now();
  if (ahora - ventana.inicio > 60_000) ventana = { inicio: ahora, cantidad: 0 };

  for (const informe of informes(req.body).slice(0, 5)) {
    if (++ventana.cantidad > MAX_POR_MINUTO) break;
    const directiva = corto(informe['effective-directive'] ?? informe.effectiveDirective ?? informe['violated-directive'], 40);
    const bloqueado = corto(informe['blocked-uri'] ?? informe.blockedURL, 200);
    const pagina = corto(informe['document-uri'] ?? informe.documentURL, 120).replace(/[?#].*$/, '');
    console.log(`[csp] ${directiva} ${bloqueado || '-'} en ${pagina || '-'}`);
  }
  return res.status(204).end();
}
