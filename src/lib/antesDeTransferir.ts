// «Antes de transferir, chequeá» (/herramientas): revisa un CBU, CVU, CUIT o link
// antes de mandar plata. El CBU, el CVU y el CUIT se revisan acá, en el
// navegador; de un link, solo el dominio va a /api/chequeo (fecha de registro y
// lista de alertas de la CNV). Nada se guarda.
//
// Fuentes: T.O. «Sistema Nacional de Pagos – Servicios de pago» del BCRA (formato
// y dígitos verificadores del CBU y el CVU, alias); lista de entidades del BCRA
// (src/data/bancos.ts); algoritmo módulo 11 del CUIT.

import { BANCOS } from '@/data/bancos';

export type Nivel = 'alerta' | 'atencion' | 'ok' | 'info';
export interface Senal {
  nivel: Nivel;
  texto: string;
}
export interface Resultado {
  tipo: 'cbu' | 'cvu' | 'cuit' | 'link' | 'alias' | 'desconocido';
  titulo: string;
  datos: [string, string][];
  senales: Senal[];
  /** Solo para links: el dominio que hay que consultar en el servidor. */
  dominio?: string;
}

const soloDigitos = (s: string) => s.replace(/[\s.\-/]/g, '');

// --- CBU y CVU -------------------------------------------------------------------------------

function digitoVerificador(digitos: string, pesos: number[]): number {
  const suma = digitos.split('').reduce((t, d, i) => t + Number(d) * pesos[i]!, 0);
  return (10 - (suma % 10)) % 10;
}

const PESOS_BLOQUE_1 = [7, 1, 3, 9, 7, 1, 3];
const PESOS_BLOQUE_2 = [3, 9, 7, 1, 3, 9, 7, 1, 3, 9, 7, 1, 3];

export function revisarCbu(texto: string): Resultado {
  const n = soloDigitos(texto);
  const esCvu = n.startsWith('000');
  const titulo = esCvu ? 'CVU (cuenta de una billetera virtual)' : 'CBU (cuenta bancaria)';
  const bloque1 = n.slice(0, 7);
  const bloque2 = n.slice(8, 21);
  const ok1 = digitoVerificador(bloque1, PESOS_BLOQUE_1) === Number(n[7]);
  const ok2 = digitoVerificador(bloque2, PESOS_BLOQUE_2) === Number(n[21]);
  const datos: [string, string][] = [];
  const senales: Senal[] = [];

  if (!ok1 || !ok2) {
    senales.push({
      nivel: 'alerta',
      texto:
        'El número no es válido: sus dígitos de control no coinciden. Puede tener un error de tipeo. Si te lo pasaron así, ' +
        'pedilo de nuevo: una transferencia a un número inválido no debería salir.',
    });
    return { tipo: esCvu ? 'cvu' : 'cbu', titulo, datos: [['Número', n]], senales };
  }

  if (esCvu) {
    datos.push(['Número', n], ['Tipo', 'Cuenta de pago de una billetera virtual (Mercado Pago, Ualá, Naranja X, etc.)']);
    senales.push({ nivel: 'ok', texto: 'El número es válido (los dígitos de control coinciden).' });
    senales.push({
      nivel: 'info',
      texto:
        'Un CVU no dice a nombre de quién está. Antes de confirmar, la app te muestra el nombre y el CUIT del titular: ' +
        'fijate que sea la persona o empresa que esperás.',
    });
  } else {
    const codigo = n.slice(0, 3);
    const banco = BANCOS[codigo];
    datos.push(['Número', n], ['Banco', banco ?? `Código ${codigo}`], ['Sucursal', n.slice(3, 7)]);
    senales.push({ nivel: 'ok', texto: 'El número es válido (los dígitos de control coinciden).' });
    if (!banco) {
      senales.push({
        nivel: 'atencion',
        texto: `El código de banco ${codigo} no figura en la lista de entidades del BCRA (agosto de 2026). Puede ser un banco que cerró o se fusionó.`,
      });
    }
    senales.push({
      nivel: 'info',
      texto:
        'Que sea válido no dice a nombre de quién está. Antes de confirmar, tu banco te muestra el nombre y el CUIT del ' +
        'titular: fijate que coincidan con quien te dijeron.',
    });
  }
  return { tipo: esCvu ? 'cvu' : 'cbu', titulo, datos, senales };
}

// --- CUIT y CUIL ------------------------------------------------------------------------------

const PESOS_CUIT = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];

export function revisarCuit(texto: string): Resultado {
  const n = soloDigitos(texto);
  const suma = n
    .slice(0, 10)
    .split('')
    .reduce((t, d, i) => t + Number(d) * PESOS_CUIT[i]!, 0);
  let dv = 11 - (suma % 11);
  if (dv === 11) dv = 0;
  const valido = dv !== 10 && dv === Number(n[10]);
  const prefijo = n.slice(0, 2);
  const tipo = ['20', '23', '24', '25', '26', '27'].includes(prefijo)
    ? 'Persona humana'
    : ['30', '33', '34'].includes(prefijo)
      ? 'Empresa, sociedad o entidad (persona jurídica)'
      : null;
  const formateado = `${n.slice(0, 2)}-${n.slice(2, 10)}-${n.slice(10)}`;
  const senales: Senal[] = [];
  if (!valido || !tipo) {
    senales.push({
      nivel: 'alerta',
      texto: 'No es un CUIT o CUIL válido: el dígito verificador o el comienzo no corresponden. Puede ser un error de tipeo o un número inventado.',
    });
    return { tipo: 'cuit', titulo: 'CUIT o CUIL', datos: [['Número', formateado]], senales };
  }
  senales.push({ nivel: 'ok', texto: 'El número tiene un formato válido.' });
  senales.push({
    nivel: 'info',
    texto:
      'Un CUIT válido no garantiza nada: las estafas suelen usar cuentas a nombre de terceros. Si te dicen que pagás a una ' +
      'empresa y el CUIT es de una persona (o al revés), desconfiá.',
  });
  return { tipo: 'cuit', titulo: 'CUIT o CUIL', datos: [['Número', formateado], ['Corresponde a', tipo]], senales };
}

// --- Links ------------------------------------------------------------------------------------

const ACORTADORES = new Set([
  'bit.ly', 'tinyurl.com', 't.co', 'cutt.ly', 'rebrand.ly', 'is.gd', 'ow.ly', 'shorturl.at', 'acortar.link', 'rb.gy',
  't.ly', 'goo.gl', 's.id', 'tiny.cc', 'bl.ink', 'short.io', 'buff.ly', 'v.gd', 'u.to', 'linktr.ee',
]);
const EXTENSIONES_RIESGOSAS = new Set([
  'xyz', 'top', 'click', 'online', 'site', 'shop', 'store', 'live', 'icu', 'buzz', 'cfd', 'sbs', 'rest', 'cc', 'tk', 'ml',
  'ga', 'cf', 'gq', 'vip', 'work', 'support', 'fun', 'monster', 'cyou', 'quest', 'bond', 'skin', 'hair', 'lol',
]);

// Marcas que más se imitan, con sus dominios oficiales (el dominio registrable).
const MARCAS: { nombre: string; claves: RegExp; oficiales: string[] }[] = [
  { nombre: 'Mercado Pago', claves: /mercado-?pago|mpago/, oficiales: ['mercadopago.com.ar', 'mercadopago.com', 'mercadolibre.com.ar', 'mercadolibre.com'] },
  { nombre: 'Mercado Libre', claves: /mercado-?libre|mercadolivre/, oficiales: ['mercadolibre.com.ar', 'mercadolibre.com', 'mercadopago.com.ar', 'mercadopago.com', 'mercadolivre.com.br'] },
  { nombre: 'Banco Galicia', claves: /galicia/, oficiales: ['bancogalicia.com', 'bancogalicia.com.ar', 'galicia.ar'] },
  { nombre: 'Banco Santander', claves: /santander/, oficiales: ['santander.com.ar', 'santander.com'] },
  { nombre: 'BBVA', claves: /bbva/, oficiales: ['bbva.com.ar', 'bbva.com'] },
  { nombre: 'Banco Nación', claves: /banco-?nacion|\bbna\b|bna-/, oficiales: ['bna.com.ar'] },
  { nombre: 'Banco Provincia', claves: /banco-?provincia/, oficiales: ['bancoprovincia.com.ar'] },
  { nombre: 'Banco Macro', claves: /banco-?macro/, oficiales: ['macro.com.ar'] },
  { nombre: 'ICBC', claves: /icbc/, oficiales: ['icbc.com.ar', 'icbc.com.cn'] },
  { nombre: 'Banco Credicoop', claves: /credicoop/, oficiales: ['bancocredicoop.coop'] },
  { nombre: 'Banco Supervielle', claves: /supervielle/, oficiales: ['supervielle.com.ar'] },
  { nombre: 'Brubank', claves: /brubank/, oficiales: ['brubank.com'] },
  { nombre: 'Ualá', claves: /uala/, oficiales: ['uala.com.ar', 'uala.com'] },
  { nombre: 'Naranja X', claves: /naranja-?x/, oficiales: ['naranjax.com'] },
  { nombre: 'Personal Pay', claves: /personal-?pay/, oficiales: ['personalpay.com.ar'] },
  { nombre: 'ANSES', claves: /anses/, oficiales: ['anses.gob.ar'] },
  { nombre: 'ARCA (ex AFIP)', claves: /afip|arca-?gob/, oficiales: ['afip.gob.ar', 'arca.gob.ar'] },
];

const SEGUNDO_NIVEL = /\.(com|gob|gov|org|net|edu|int|mil|tur|coop|mutual)\.(ar|br|mx|uy|py|bo|co|pe|ve|ec)$|\.co\.uk$|\.com\.(au|es|cn|tr)$/;
export const registrable = (host: string) => {
  const partes = host.split('.');
  return partes.slice(SEGUNDO_NIVEL.test(host) && partes.length >= 3 ? -3 : -2).join('.');
};

const TLD_CONOCIDO =
  /\.(com|ar|net|org|io|co|info|biz|xyz|top|click|online|site|shop|store|app|dev|me|cc|link|live|vip|gob|edu|lat|tk|ml|ga|cf|gq|icu|buzz|cfd|sbs|rest|fun|work|support|club|pro|ly|gl|gd|to|tv|us|uk|es|br|mx|uy|cl|py|bo|pe|ve|ec|eu|de|fr|it|ru|cn|in|ai|so|ws|im|li|ee|be|nl|ch)$/;

export function pareceLink(texto: string): boolean {
  const t = texto.trim().toLowerCase();
  if (/^[a-z][a-z0-9+.-]*:\/\//.test(t) || t.startsWith('www.')) return true;
  const host = t.split(/[/?#]/)[0]!;
  return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(host) && TLD_CONOCIDO.test(host);
}

export function revisarLink(texto: string): Resultado {
  let t = texto.trim();
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(t)) t = `http://${t}`;
  let url: URL;
  try {
    url = new URL(t);
  } catch {
    return {
      tipo: 'desconocido',
      titulo: 'Link',
      datos: [],
      senales: [{ nivel: 'atencion', texto: 'No es un link válido.' }],
    };
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  const dominio = registrable(host);
  const senales: Senal[] = [];
  const datos: [string, string][] = [['Sitio', host]];

  if (/^\d+\.\d+\.\d+\.\d+$/.test(host) || host.startsWith('[')) {
    senales.push({ nivel: 'alerta', texto: 'El link es un número (dirección IP) y no un nombre: los bancos y las empresas serias nunca usan links así.' });
    return { tipo: 'link', titulo: 'Link', datos, senales };
  }
  if (host.split('.').some((p) => p.startsWith('xn--'))) {
    senales.push({
      nivel: 'alerta',
      texto: 'La dirección usa letras de otros alfabetos que se parecen a las nuestras: es un truco típico para imitar a un sitio conocido.',
    });
  }
  if (ACORTADORES.has(dominio) || ACORTADORES.has(host)) {
    senales.push({
      nivel: 'atencion',
      texto: 'Es un link acortado: no se ve a qué sitio lleva. Un banco o un organismo no te pide datos ni pagos con links así.',
    });
  }
  for (const marca of MARCAS) {
    if (marca.claves.test(host) && !marca.oficiales.includes(dominio)) {
      senales.push({
        nivel: 'alerta',
        texto:
          `La dirección menciona «${marca.nombre}», pero no es su sitio oficial (${marca.oficiales[0]}). ` +
          'Es la forma más común de las estafas: un sitio que se hace pasar por el de verdad.',
      });
      break;
    }
  }
  const tld = host.split('.').pop() ?? '';
  if (EXTENSIONES_RIESGOSAS.has(tld)) {
    senales.push({ nivel: 'atencion', texto: `Termina en «.${tld}», una extensión barata y muy usada en estafas. No es prueba de nada, pero sumá cuidado.` });
  }
  if (url.protocol === 'http:' && /^https?:\/\//i.test(texto.trim())) {
    senales.push({ nivel: 'atencion', texto: 'No usa conexión segura (https). Nunca cargues datos ni claves en un sitio así.' });
  }
  return { tipo: 'link', titulo: 'Link', datos, senales, dominio: host };
}

/** Qué datos del servidor se suman al resultado de un link. */
export interface Chequeo {
  registrable: string;
  creado: string | null;
  /** El registro respondió que el dominio no existe (RDAP 404). */
  inexistente?: boolean;
  dias: number | null;
  rdap: boolean;
  cnv: { fecha: string | null } | null;
  cnvDisponible: boolean;
}

export function sumarChequeo(r: Resultado, c: Chequeo): Resultado {
  const datos = [...r.datos];
  const senales = [...r.senales];
  if (c.cnv) {
    senales.unshift({
      nivel: 'alerta',
      texto: `La CNV (Comisión Nacional de Valores) advierte al público sobre este sitio${c.cnv.fecha ? ` (alerta del ${c.cnv.fecha})` : ''}: no está autorizado para ofrecer inversiones.`,
    });
  }
  if (c.creado && c.dias !== null) {
    const fecha = new Date(c.creado).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' });
    datos.push(['Registrado', `${fecha} (hace ${c.dias.toLocaleString('es-AR')} días)`]);
    if (c.dias < 30) {
      senales.unshift({ nivel: 'alerta', texto: `El sitio se registró hace ${c.dias} días. Los sitios de estafa suelen ser nuevos: viven pocas semanas.` });
    } else if (c.dias < 180) {
      senales.push({ nivel: 'atencion', texto: `El sitio es nuevo: se registró hace ${c.dias} días.` });
    } else {
      senales.push({ nivel: 'info', texto: `El sitio existe desde ${new Date(c.creado).getFullYear()}. Que sea viejo no garantiza que esta página sea legítima.` });
    }
  } else if (c.inexistente) {
    datos.push(['Registrado', 'No figura registrado']);
    senales.push({
      nivel: 'atencion',
      texto: 'Ese dominio no figura registrado: el link no abre ningún sitio o está mal copiado. Revisalo letra por letra.',
    });
  } else if (!c.rdap) {
    datos.push(['Registrado', 'No se pudo consultar']);
  }
  return { ...r, datos, senales };
}

// --- Qué pegó la persona ----------------------------------------------------------------------

const ALIAS = /^[a-z0-9.-]{6,20}$/i;

export function revisar(texto: string): Resultado {
  const t = texto.trim();
  if (/^(https?:\/\/)?\d{1,3}(\.\d{1,3}){3}([:/?#]|$)/i.test(t)) return revisarLink(t); // una IP, no un número
  const digitos = soloDigitos(t);
  if (/^\d+$/.test(digitos) && digitos.length === 22) return revisarCbu(digitos);
  if (/^\d+$/.test(digitos) && digitos.length === 11) return revisarCuit(digitos);
  if (/^\d+$/.test(digitos)) {
    return {
      tipo: 'desconocido',
      titulo: 'Número',
      datos: [['Número', digitos]],
      senales: [
        {
          nivel: 'atencion',
          texto: `Tiene ${digitos.length} dígitos. Un CBU o un CVU tienen 22, y un CUIT o CUIL, 11. Revisá que esté completo.`,
        },
      ],
    };
  }
  if (pareceLink(t)) return revisarLink(t);
  if (ALIAS.test(t)) {
    return {
      tipo: 'alias',
      titulo: 'Alias',
      datos: [['Alias', t.toLowerCase()]],
      senales: [
        {
          nivel: 'info',
          texto:
            'Un alias no se puede chequear desde afuera: solo el banco o la billetera saben de quién es. Al transferir, antes de ' +
            'confirmar, la app te muestra el nombre y el CUIT del titular. Fijate que coincidan con quien esperás, y si querés, ' +
            'pegá ese CUIT acá.',
        },
      ],
    };
  }
  return {
    tipo: 'desconocido',
    titulo: 'No lo reconocemos',
    datos: [],
    senales: [{ nivel: 'atencion', texto: 'Pegá un CBU o CVU (22 números), un CUIT o CUIL (11 números), un alias o un link.' }],
  };
}

// --- Compartir ----------------------------------------------------------------------------------

// Link con utm para saber cuántas visitas llegan por lo que comparte la gente.
export const ENLACE_PARA_COMPARTIR =
  'https://www.marcorossi.com.ar/herramientas?utm_source=compartido&utm_medium=antes-de-transferir#antes-de-transferir';

export const TEXTO_HERRAMIENTA =
  'Antes de transferir plata, chequeá el CBU, CVU, CUIT o link en esta herramienta gratis del Estudio Marco Rossi. ' +
  `Detecta números inválidos, links falsos y sitios recién creados: ${ENLACE_PARA_COMPARTIR}`;

// El mensaje que se manda por WhatsApp (o lo que elija la persona) con el resultado de un chequeo.
export function textoParaCompartir(r: Resultado, enlace = ENLACE_PARA_COMPARTIR): string {
  const lineas = [`Chequeé esto en «Antes de transferir, chequeá»: ${r.titulo}.`];
  for (const [k, v] of r.datos) lineas.push(`${k}: ${v}`);
  const alertas = r.senales.filter((s) => s.nivel === 'alerta');
  const atencion = r.senales.filter((s) => s.nivel === 'atencion');
  lineas.push('');
  if (alertas.length) {
    lineas.push(`Ojo: da ${alertas.length === 1 ? 'una alerta' : `${alertas.length} alertas`}.`);
    for (const s of [...alertas, ...atencion]) lineas.push(`- ${s.texto}`);
  } else if (atencion.length) {
    lineas.push('Hay algo para revisar:');
    for (const s of atencion) lineas.push(`- ${s.texto}`);
  } else {
    lineas.push('No da alertas, pero eso no garantiza que sea seguro: antes de confirmar, fijate a nombre de quién está la cuenta.');
  }
  lineas.push('', `Chequealo vos también, es gratis: ${enlace}`);
  return lineas.join('\n');
}
