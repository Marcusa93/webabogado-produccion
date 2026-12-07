// Mail de «Sellá tu prueba» (07/12/2026): «Tu informe y qué hacer ahora».
//
// 1. Al terminar, la persona puede pedir que le mandemos el número del informe, el link para verificarlo y los
//    pasos para cuidar la prueba (POST /api/informes { tipo: 'pedir_mail', numero, email }). No se adjunta el PDF
//    ni nada del contenido: el informe lo descargó ella y el servidor nunca lo ve.
//    Cada pedido queda en la base del estudio (MR System, herramientas_contactos: informe_contacto_guardar), con la
//    casilla aparte y sin marcar de novedades; cada mail lleva el link de baja (GET /api/informes?baja=<token>).
// 2. Si además selló en Bitcoin, MR System guarda el mail (informe_aviso_guardar) solo para avisarle cuando se
//    confirme el bloque; al confirmarse, informe_ots_guardar lo devuelve en `aviso` y lo borra (o vence a los 30 días).
//
// Topes: 2 mails por hora por IP y 20 por día en total (el plan gratis de Resend es de 100 por día y lo comparte el
// formulario de contacto). Sin reintentos: si Resend rechaza el mail, se informa y listo.
//
// ENV: RESEND_API_KEY (la misma del formulario).

import { Resend } from 'resend';
import { limitador } from './registroInformes';

const SITE_URL = 'https://www.marcorossi.com.ar';
const BOOKING_URL = `${SITE_URL}/agendar`;
const WHATSAPP_URL = 'https://wa.me/5493813007791';
const REMITENTE = 'Estudio Marco Rossi <estudio@marcorossi.com.ar>';
const DIA_MS = 24 * 3_600_000;

export const EMAIL = /^[^\s@<>()[\],;:"]{1,64}@[A-Za-z0-9.-]{1,190}\.[A-Za-z]{2,24}$/;

const porIp = limitador(2, 10_000);
let enviadosHoy: number[] = [];

/** true si hay que frenar el pedido (por IP o por el tope del día). */
export function superaTopeMail(ip: string): boolean {
  const desde = Date.now() - DIA_MS;
  enviadosHoy = enviadosHoy.filter((t) => t > desde);
  if (enviadosHoy.length >= 20) return true;
  if (porIp(ip)) return true;
  enviadosHoy.push(Date.now());
  return false;
}

const escapar = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Qué cuidar del original según el tipo de informe. */
function cuidarOriginal(tipo: string): string {
  if (tipo === 'chat')
    return 'Guardá el chat exportado (.zip o .txt) tal cual y no borres la conversación del celular: si se pide una pericia, el celular es la mejor prueba.';
  if (tipo === 'texto') return 'Guardá el texto exacto, sin cambiar ni un espacio: cualquier cambio da otra huella.';
  if (tipo === 'web')
    return 'Guardá el .zip de la captura sin modificarlo. La página puede cambiar o desaparecer: tu captura es la foto de ese momento.';
  return 'Guardá el archivo original tal cual: no lo edites, no lo recortes ni lo reenvíes por WhatsApp (lo comprime y cambia la huella).';
}

function fechaArgentina(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('es-AR', { timeZone: 'America/Argentina/Tucuman', dateStyle: 'long', timeStyle: 'short' }) + ' h';
}

interface DatosInforme {
  numero: string;
  tipo: string;
  creado: string;
  bitcoinPendiente: boolean;
  novedades: boolean;
  /** Token para el link de baja (null si no se pudo registrar el contacto). */
  baja: string | null;
}

function pasos(d: DatosInforme): string[] {
  const verificar = `${SITE_URL}/verificar?n=${d.numero}`;
  return [
    cuidarOriginal(d.tipo),
    'Guardá el PDF del informe junto al original, en dos lugares (por ejemplo, el celular y una nube o un pendrive).',
    `Cualquiera puede verificarlo, también el juez o el perito de la otra parte: ${verificar}`,
    'Antes de usarla, no la publiques ni se la muestres a la otra parte, y tené en cuenta que los plazos para reclamar corren. Consultá qué conviene en tu caso.',
  ];
}

function marco(titulo: string, cuerpo: string, pie: string): string {
  return `<!doctype html>
<html lang="es"><body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#0a1929;background:#fff;padding:24px;line-height:1.55;">
  <div style="max-width:560px;margin:0 auto;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
    <div style="background:#0a1929;color:#fff;padding:20px 24px;">
      <div style="font-size:11px;letter-spacing:.2em;text-transform:uppercase;opacity:.7;">Sellá tu prueba · Estudio Marco Rossi</div>
      <h1 style="margin:6px 0 0;font-size:20px;font-weight:800;">${titulo}</h1>
    </div>
    <div style="padding:24px;font-size:15px;color:#0a1929;">${cuerpo}
      <table role="presentation" style="width:100%;margin:22px 0 6px;border-collapse:separate;">
        <tr><td style="background:#f6f6f6;border-radius:10px;padding:14px 16px;">
          <div style="font-size:11px;letter-spacing:.18em;text-transform:uppercase;font-weight:800;margin-bottom:4px;">¿Es para un caso?</div>
          <div style="font-size:14px;color:#374151;margin-bottom:10px;">Te decimos si la prueba alcanza así o conviene sumar una pericia, y qué plazos corren. Primera consulta sin cargo, 20 minutos por videollamada.</div>
          <a href="${BOOKING_URL}" style="display:inline-block;background:#0a1929;color:#fff;text-decoration:none;font-weight:700;font-size:13px;padding:9px 16px;border-radius:8px;margin-right:6px;">Agendar consulta →</a>
          <a href="${WHATSAPP_URL}" style="display:inline-block;background:#25d366;color:#fff;text-decoration:none;font-weight:700;font-size:13px;padding:9px 16px;border-radius:8px;">WhatsApp →</a>
        </td></tr>
      </table>
      <p style="margin:20px 0 0;">Saludos,<br/><strong>Marco Rossi</strong><br/><span style="color:#6b7280;font-size:13px;">Abogado · Prueba digital · Tucumán</span></p>
    </div>
    <div style="padding:14px 24px;font-size:11px;color:#9ca3af;background:#fafafa;border-top:1px solid #e5e7eb;">${pie}</div>
  </div>
</body></html>`;
}

function pieDe(o: { bitcoinPendiente: boolean; novedades: boolean; baja: string | null }): string {
  const para = o.novedades
    ? 'para contactarte por esta prueba y mandarte novedades del estudio, como aceptaste'
    : 'para contactarte por esta prueba. No te mandamos novedades ni promociones';
  const baja = o.baja ? ` Para darte de baja: ${SITE_URL}/api/informes?baja=${o.baja}` : '';
  return `Te escribimos porque lo pediste en marcorossi.com.ar/herramientas. El Estudio Marco Rossi guarda tu mail ${para}.${baja} Podés pedir el acceso, la corrección o la supresión de tus datos a estudio@marcorossi.com.ar (Ley 25.326). Más información: marcorossi.com.ar/privacidad#herramientas`;
}

/** El pie con el link de baja clickeable. */
function pieHtml(d: DatosInforme): string {
  const texto = escapar(pieDe(d));
  if (!d.baja) return texto;
  const url = `${SITE_URL}/api/informes?baja=${d.baja}`;
  return texto.replace(escapar(url), `<a href="${url}" style="color:#9ca3af;">${escapar(url)}</a>`);
}

export function mailInforme(d: DatosInforme): { subject: string; html: string; text: string } {
  const lista = pasos(d);
  const verificar = `${SITE_URL}/verificar?n=${d.numero}`;
  const bitcoin = d.bitcoinPendiente
    ? '<p style="margin:0 0 14px;">El sello en Bitcoin tarda unas horas en confirmarse. Cuando quede, te aviso por acá.</p>'
    : '';
  const cuerpo = `
      <p style="margin:0 0 14px;">Tu prueba quedó sellada y registrada. Este es el número del informe:</p>
      <p style="margin:0 0 6px;font-size:20px;font-weight:800;letter-spacing:.02em;">${d.numero}</p>
      <p style="margin:0 0 16px;color:#6b7280;font-size:13px;">${escapar(fechaArgentina(d.creado))} · <a href="${verificar}" style="color:#0a1929;">Verificarlo online</a></p>
      ${bitcoin}
      <p style="margin:18px 0 8px;font-weight:800;">Qué hacer ahora</p>
      <ol style="margin:0;padding-left:20px;color:#374151;font-size:14px;">
        ${lista.map((p) => `<li style="margin:0 0 8px;">${escapar(p)}</li>`).join('')}
      </ol>`;
  const text = [
    'Tu prueba quedó sellada y registrada.',
    '',
    `Informe N.º ${d.numero} (${fechaArgentina(d.creado)})`,
    `Verificarlo: ${verificar}`,
    ...(d.bitcoinPendiente ? ['', 'El sello en Bitcoin tarda unas horas en confirmarse. Cuando quede, te aviso por mail.'] : []),
    '',
    'Qué hacer ahora:',
    ...lista.map((p, i) => `${i + 1}. ${p}`),
    '',
    '¿Es para un caso? Primera consulta sin cargo, 20 minutos por videollamada:',
    `Agendar: ${BOOKING_URL}`,
    `WhatsApp: ${WHATSAPP_URL}`,
    '',
    'Marco Rossi · Abogado',
    '',
    pieDe(d),
  ].join('\n');
  return { subject: `Tu informe ${d.numero} y qué hacer ahora`, html: marco('Tu informe y qué hacer ahora', cuerpo, pieHtml(d)), text };
}

export function mailBitcoin(numero: string, bloque: number, hora: string): { subject: string; html: string; text: string } {
  const verificar = `${SITE_URL}/verificar?n=${numero}`;
  const pie = 'Este fue el aviso que pediste. Podés pedir el acceso, la corrección o la supresión de tus datos a estudio@marcorossi.com.ar (Ley 25.326). Más información: marcorossi.com.ar/privacidad#herramientas';
  const cuerpo = `
      <p style="margin:0 0 14px;">El sello en Bitcoin de tu informe <strong>${numero}</strong> quedó confirmado en el bloque <strong>${bloque}</strong>${hora ? ` (${escapar(fechaArgentina(hora))})` : ''}.</p>
      <p style="margin:0 0 14px;">Desde ahora, la fecha de tu prueba también queda respaldada por la blockchain de Bitcoin, que nadie puede modificar. Al verificar el informe se ve el bloque.</p>
      <p style="margin:0 0 4px;"><a href="${verificar}" style="color:#0a1929;font-weight:700;">Verificar el informe →</a></p>`;
  const text = [
    `El sello en Bitcoin de tu informe ${numero} quedó confirmado en el bloque ${bloque}${hora ? ` (${fechaArgentina(hora)})` : ''}.`,
    '',
    'Desde ahora, la fecha de tu prueba también queda respaldada por la blockchain de Bitcoin. Al verificar el informe se ve el bloque.',
    `Verificar: ${verificar}`,
    '',
    `¿Es para un caso? Agendar: ${BOOKING_URL} · WhatsApp: ${WHATSAPP_URL}`,
    '',
    pie,
  ].join('\n');
  return { subject: `Tu informe ${numero} quedó sellado en Bitcoin`, html: marco('Quedó sellado en Bitcoin', cuerpo, pie), text };
}

/** Manda un mail por Resend. Sin reintentos. */
export async function mandarMail(para: string, m: { subject: string; html: string; text: string }): Promise<boolean> {
  const clave = process.env.RESEND_API_KEY?.trim();
  if (!clave) {
    console.error('[informe] mail: falta RESEND_API_KEY');
    return false;
  }
  try {
    const { error } = await new Resend(clave).emails.send({
      from: REMITENTE,
      to: [para],
      replyTo: 'estudio@marcorossi.com.ar',
      subject: m.subject,
      html: m.html,
      text: m.text,
    });
    if (error) {
      console.error('[informe] mail rechazado:', error.message ?? error);
      return false;
    }
    return true;
  } catch (e) {
    console.error('[informe] mail:', e instanceof Error ? e.message : e);
    return false;
  }
}

/** Respuesta de informe_ots_guardar: si trae `aviso`, se manda el mail de Bitcoin confirmado. */
export async function avisarBitcoinSiCorresponde(datos: any, numero: string, bloque?: number, hora?: string) {
  const para = typeof datos?.aviso === 'string' ? datos.aviso : '';
  if (!para || !bloque) return;
  const ok = await mandarMail(para, mailBitcoin(numero, bloque, hora ?? ''));
  console.log(`[informe] ${numero}: aviso de Bitcoin ${ok ? 'mandado' : 'NO mandado'}`);
}
