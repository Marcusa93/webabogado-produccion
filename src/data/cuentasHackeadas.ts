// Contenido de «Me hackearon la cuenta» (src/components/CuentaHackeada.tsx).
//
// Los pasos de cada plataforma salen de sus páginas de ayuda oficiales, abiertas
// el 03/12/2026 (parafraseados). Si una plataforma cambia su ayuda, revisar
// los links y los pasos de esa plataforma.
// Legal: Código Penal, art. 153 bis (acceso ilegítimo a un sistema o dato
// informático, Ley 26.388) y art. 173 inc. 16 (defraudación por manipulación
// informática). Denuncia: argentina.gob.ar/servicio/denunciar-un-delito-informatico
// (comisaría u oficina receptora del domicilio, que «tienen obligación de tomar tu
// denuncia», y aviso a la UFECI). No se citan direcciones del MPF de Tucumán
// porque su sitio no se pudo verificar.

export type PlataformaId =
  | 'whatsapp'
  | 'instagram'
  | 'facebook'
  | 'google'
  | 'mercadopago'
  | 'tiktok'
  | 'telegram'
  | 'x'
  | 'microsoft';

export interface Enlace {
  etiqueta: string;
  url: string;
}

export interface Plataforma {
  id: PlataformaId;
  nombre: string;
  /** Cómo se nombra en el aviso a los contactos: «Me hackearon …». */
  cuenta: string;
  /** Algo propio de esta plataforma para hacer ya (se suma a AHORA_MISMO). */
  ahora?: string[];
  /** Cómo recuperarla si ya no podés entrar. */
  recuperar: string[];
  enlaces: Enlace[];
  /** Qué hacer una vez adentro (o ya mismo, si todavía podés entrar). */
  asegurar: string[];
}

export const ENLACE_PARA_COMPARTIR =
  'https://www.marcorossi.com.ar/herramientas?utm_source=compartido&utm_medium=cuenta-hackeada#me-hackearon';

export const AHORA_MISMO: string[] = [
  'Avisá a tus contactos por otro medio: quien tiene tu cuenta puede pedirles plata o códigos haciéndose pasar por vos.',
  'Si usabas la misma contraseña en otros lados, cambiala ya en todos, empezando por tu mail: el mail es la llave de tus otras cuentas.',
  'Si tenías tarjetas, cuentas bancarias o billeteras vinculadas, llamá a la entidad para bloquearlas.',
  'No pagues ni negocies con quien te la sacó, aunque te amenace con publicar algo: guardá los mensajes y denunciá.',
];

export const PRUEBA: string[] = [
  'Los mails o SMS de la plataforma que avisan del cambio de contraseña, mail o teléfono: suelen decir la fecha, el dispositivo y el lugar.',
  'Capturas de lo que publicaron o mandaron desde tu cuenta, y de los chats de tus contactos que recibieron pedidos, con el CBU, CVU o alias al que pedían transferir.',
  'Los comprobantes de cualquier transferencia que se haya hecho.',
  'Sellalo todo antes de borrar las publicaciones: queda la hora exacta y la constancia de que no cambió.',
];

export const DENUNCIA: { texto: string[]; enlaces: Enlace[] } = {
  texto: [
    'Entrar sin permiso a una cuenta ajena es delito (art. 153 bis del Código Penal). Si con tu cuenta le sacaron plata a alguien, además puede ser una estafa.',
    'Hacé la denuncia en cualquier comisaría o fiscalía: tienen la obligación de tomártela. Llevá tu DNI y la prueba.',
    'También podés avisar a la Unidad Fiscal Especializada en Ciberdelincuencia (UFECI) de la Nación: denunciasufeci@mpf.gov.ar.',
    'Las plataformas entregan los datos de quien usó la cuenta solo cuando los pide la justicia: por eso conviene denunciar pronto.',
  ],
  enlaces: [{ etiqueta: 'Cómo denunciar un delito informático', url: 'https://www.argentina.gob.ar/servicio/denunciar-un-delito-informatico' }],
};

export const PLATAFORMAS: Plataforma[] = [
  {
    id: 'whatsapp',
    nombre: 'WhatsApp',
    cuenta: 'el WhatsApp',
    ahora: ['No denuncies tu propia cuenta ante WhatsApp antes de recuperarla: puede quedar bloqueada.'],
    recuperar: [
      'Abrí WhatsApp en tu celular, con tu chip, y volvé a registrar tu número con el código de 6 dígitos que llega por SMS o llamada. Al hacerlo se cierra la sesión en el teléfono de quien te la sacó.',
      'Ese código no se lo pases a nadie, ni a un familiar: así es como se roban las cuentas.',
      'Si te pide un PIN de verificación en dos pasos que no conocés, lo puso quien te la sacó: esperá 7 días y volvé a intentar, que después de ese plazo podés entrar sin el PIN.',
      'En WhatsApp cambiar una contraseña no alcanza: lo único que echa al intruso es volver a registrar tu número.',
    ],
    enlaces: [{ etiqueta: 'Ayuda oficial de WhatsApp', url: 'https://faq.whatsapp.com/1131652977717250/?locale=es_LA' }],
    asegurar: [
      'Activá la verificación en dos pasos, con un PIN que no sea tu fecha de nacimiento y un mail de recuperación.',
      'En «Dispositivos vinculados», cerrá cualquier sesión que no reconozcas (por ejemplo, un WhatsApp Web).',
    ],
  },
  {
    id: 'instagram',
    nombre: 'Instagram',
    cuenta: 'el Instagram',
    recuperar: [
      'Buscá en tu mail un correo de security@mail.instagram.com que avise del cambio: trae un enlace para revertirlo y proteger la cuenta.',
      'Si no lo tenés, en la pantalla de inicio pedí un enlace de inicio de sesión a tu mail o a tu teléfono.',
      'Si ya no tenés acceso a ese mail ni a ese teléfono, entrá a instagram.com/hacked: te pueden pedir un video selfie para confirmar que sos vos, o el mail o teléfono con el que te registraste.',
    ],
    enlaces: [
      { etiqueta: 'instagram.com/hacked', url: 'https://www.instagram.com/hacked/' },
      { etiqueta: 'Ayuda oficial', url: 'https://help.instagram.com/149494825257596' },
      { etiqueta: 'Denunciar un perfil falso', url: 'https://help.instagram.com/370054663112398' },
    ],
    asegurar: [
      'Cambiá la contraseña y activá la autenticación en dos pasos.',
      'Confirmá que el mail y el teléfono de la cuenta sean los tuyos.',
      'En el Centro de cuentas, cerrá las sesiones que no reconozcas y quitá las apps de terceros que no uses.',
    ],
  },
  {
    id: 'facebook',
    nombre: 'Facebook',
    cuenta: 'el Facebook',
    recuperar: [
      'Entrá a facebook.com/hacked, mejor desde un celular o una computadora donde ya hayas usado la cuenta.',
      'Si te cambiaron el mail, buscá en tu correo anterior el aviso de Facebook: trae un enlace para revertir el cambio.',
      'Si no tenés acceso ni al mail ni al teléfono, la ayuda oficial explica cómo pedir la recuperación.',
    ],
    enlaces: [
      { etiqueta: 'facebook.com/hacked', url: 'https://www.facebook.com/hacked' },
      { etiqueta: 'Ayuda oficial', url: 'https://www.facebook.com/help/203305893040179' },
      { etiqueta: 'Denunciar un perfil falso', url: 'https://www.facebook.com/help/1412710646726348' },
    ],
    asegurar: [
      'Cambiá la contraseña y activá la autenticación en dos pasos.',
      'En «Dónde iniciaste sesión», cerrá los dispositivos y lugares que no reconozcas.',
      'Revisá el mail, el teléfono y las apps conectadas a la cuenta.',
    ],
  },
  {
    id: 'google',
    nombre: 'Gmail o Google',
    cuenta: 'el mail (Gmail)',
    ahora: ['Recuperá primero el mail: con él se recuperan las demás cuentas, y quien lo tiene también puede hacerlo.'],
    recuperar: [
      'Entrá a la página de recuperación de cuentas de Google y respondé lo que te pregunte. Si podés, hacelo desde un celular o una computadora que ya usabas con esa cuenta.',
    ],
    enlaces: [
      { etiqueta: 'Recuperar la cuenta', url: 'https://accounts.google.com/signin/recovery' },
      { etiqueta: 'Ayuda oficial', url: 'https://support.google.com/accounts/answer/6294825?hl=es-419' },
    ],
    asegurar: [
      'Revisá los eventos de seguridad, marcá «No, no fui yo» en lo que no reconozcas y quitá los dispositivos desconocidos.',
      'Cambiá la contraseña, y también la de otros sitios donde usabas la misma.',
      'Corregí el teléfono y el mail de recuperación, y revisá las apps conectadas.',
      'En Gmail, revisá los filtros y el reenvío: es un truco común para seguir leyendo tus mails.',
      'Activá la verificación en dos pasos.',
    ],
  },
  {
    id: 'mercadopago',
    nombre: 'Mercado Pago',
    cuenta: 'la cuenta de Mercado Pago',
    ahora: ['Si ves movimientos que no hiciste, reportalo ya en Mercado Pago y guardá los comprobantes.'],
    recuperar: [
      'Reportá lo que pasó en el formulario de cuenta robada de Mercado Pago.',
      'Si no podés entrar ni recibir códigos, elegí «No puedo iniciar sesión» y validá tu identidad con tu DNI.',
    ],
    enlaces: [
      { etiqueta: 'Ayuda: robaron mi cuenta', url: 'https://www.mercadopago.com.ar/ayuda/Robaron-mi-cuenta_590' },
      { etiqueta: 'Seguridad', url: 'https://www.mercadopago.com.ar/seguridad' },
    ],
    asegurar: [
      'Activá todos los métodos de verificación que ofrece la app.',
      'Mercado Pago nunca te pide contraseñas ni códigos fuera de la app: no se los pases a nadie.',
      'Si salió plata de tu cuenta, hacé el reclamo por escrito y pedí el número de reclamo.',
    ],
  },
  {
    id: 'tiktok',
    nombre: 'TikTok',
    cuenta: 'el TikTok',
    recuperar: [
      'En la pantalla de inicio tocá «¿Olvidaste la contraseña?» y recuperala con tu teléfono o tu mail.',
      'Si eso no alcanza, desde la ayuda de la app pedí recuperar la cuenta: te pueden pedir que al menos dos amigos confirmen que sos vos.',
    ],
    enlaces: [
      { etiqueta: 'Ayuda oficial', url: 'https://www.tiktok.com/support/faq_detail?id=7581821084908067339' },
      { etiqueta: 'Denunciar suplantación', url: 'https://www.tiktok.com/legal/report/feedback' },
    ],
    asegurar: [
      'Cambiá la contraseña, vinculá tu teléfono y eliminá los dispositivos que no reconozcas en «Seguridad y permisos».',
      'Activá la verificación en dos pasos y revisá la actividad de la cuenta.',
    ],
  },
  {
    id: 'telegram',
    nombre: 'Telegram',
    cuenta: 'el Telegram',
    recuperar: [
      'En Telegram, quien tiene tu número tiene tu cuenta. Si todavía tenés la sesión abierta en otro dispositivo, usala para cerrar las demás en «Dispositivos».',
      'Si no, pedí a tu compañía telefónica un chip nuevo con tu mismo número, entrá con él y cerrá la sesión de quien te la sacó.',
      'Sin el número ni una sesión abierta, Telegram no puede devolverte la cuenta.',
    ],
    enlaces: [{ etiqueta: 'Ayuda oficial', url: 'https://telegram.org/faq/es#p-mi-telefono-fue-robado-que-puedo-hacer' }],
    asegurar: ['Activá la verificación en dos pasos (una contraseña adicional) y revisá «Dispositivos» cada tanto.'],
  },
  {
    id: 'x',
    nombre: 'X (Twitter)',
    cuenta: 'la cuenta de X',
    recuperar: [
      'Probá «¿Olvidaste tu contraseña?» con tu mail o tu teléfono.',
      'Si no podés, completá el formulario de cuenta hackeada de X con el mail de la cuenta, tu usuario y la fecha en que entraste por última vez.',
    ],
    enlaces: [
      { etiqueta: 'Formulario de X', url: 'https://help.x.com/es/forms/account-access/regain-access/hacked-or-compromised' },
      { etiqueta: 'Ayuda oficial', url: 'https://help.x.com/es/safety-and-security/x-account-compromised' },
      { etiqueta: 'Denunciar suplantación', url: 'https://help.x.com/es/forms/authenticity/impersonation' },
    ],
    asegurar: [
      'Cambiar la contraseña no cierra la sesión en las apps del celular: revocá las sesiones y las apps de terceros que no reconozcas.',
      'Asegurá el mail de la cuenta y activá la autenticación en dos fases.',
      'Borrá lo que hayan publicado desde tu cuenta, después de guardarlo como prueba.',
    ],
  },
  {
    id: 'microsoft',
    nombre: 'Outlook o Hotmail',
    cuenta: 'el mail (Outlook)',
    ahora: ['Recuperá primero el mail: con él se recuperan las demás cuentas, y quien lo tiene también puede hacerlo.'],
    recuperar: [
      'Usá la página oficial de Microsoft para restablecer la contraseña.',
      'Si con eso no alcanza, la ayuda oficial te guía con el asistente de inicio de sesión.',
    ],
    enlaces: [
      { etiqueta: 'Restablecer la contraseña', url: 'https://account.live.com/password/reset' },
      {
        etiqueta: 'Ayuda oficial',
        url: 'https://support.microsoft.com/es-es/accounts-billing/manage/how-to-recover-a-hacked-or-compromised-microsoft-account',
      },
    ],
    asegurar: [
      'Antes de cambiar la contraseña, pasá un antivirus completo a tu computadora.',
      'Revisá las cuentas conectadas, las reglas de reenvío y las respuestas automáticas de Outlook.',
      'Si alguien «de soporte de Microsoft» te escribe con un enlace para cambiar la contraseña, es falso.',
    ],
  },
];

export const avisoParaContactos = (p: Plataforma) =>
  `Me hackearon ${p.cuenta}. Si te llega un mensaje mío pidiendo plata, un código o que toques un link, no respondas ni ` +
  'transfieras: no soy yo. Te aviso cuando la recupere.';
