import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, FileDown, Loader2, Search, ShieldCheck, Upload, XCircle } from 'lucide-react';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import { PedirOpinion } from '@/components/Opiniones';
import BookingButton from '@/components/BookingButton';
import { usePageMeta } from '@/hooks/usePageMeta';
import { pagesMeta } from '@/data/seo';
import { bytesDeTexto, huella } from '@/lib/huellas';
import { analizarPaquete, type AnalisisPaquete } from '@/lib/verificarPaquete';
import VerificarPaquete from '@/components/VerificarPaquete';
import {
  buscarPorHuella,
  consultarInforme,
  descargarOts,
  descargarTsr,
  type BitcoinRegistrado,
  type InformeRegistrado,
  type TipoInforme,
} from '@/lib/registro';

// /verificar?n=MR-… — la página a la que lleva el QR de los informes del
// hasheador. Consulta el registro (api/informes.ts), muestra la huella y los
// sellos (que el servidor vuelve a verificar con OpenSSL) y deja comprobar en
// el navegador si un archivo coincide, sin subirlo. noindex: no es para Google.

const NUMERO = /^MR-\d{8}-[0-9A-Z]{8}$/;
const ZONA = 'America/Argentina/Tucuman';

const fecha = (iso: string) =>
  new Date(iso).toLocaleString('es-AR', { timeZone: ZONA, dateStyle: 'long', timeStyle: 'medium', hourCycle: 'h23' });

const TIPOS: Record<TipoInforme, string> = {
  archivo: 'Archivo',
  texto: 'Texto',
  chat: 'Chat de WhatsApp exportado',
  web: 'Captura de una página web (paquete .zip)',
};

type Estado =
  | { tipo: 'inicio' }
  | { tipo: 'cargando' }
  | { tipo: 'encontrado'; informe: InformeRegistrado }
  | { tipo: 'no-existe'; numero: string }
  | { tipo: 'error' };

const normalizar = (s: string) => s.trim().toUpperCase().replace(/\s+/g, '');

type Paquete = { analisis: AnalisisPaquete; sha256: string };

/** Huella del archivo y, si es un paquete de la extensión «Sellá tu prueba», su revisión completa. */
async function leerArchivo(f: File): Promise<{ datos: Uint8Array<ArrayBuffer>; sha256: string; paquete: Paquete | null }> {
  const datos = new Uint8Array(await f.arrayBuffer());
  const sha256 = await huella('SHA-256', datos);
  const analisis = /\.zip$/i.test(f.name) || f.type.includes('zip') ? await analizarPaquete(datos).catch(() => null) : null;
  return { datos, sha256, paquete: analisis ? { analisis, sha256 } : null };
}

/** Comprueba en el navegador si un archivo o un texto da la huella del informe. */
function Comparar({ informe }: { informe: InformeRegistrado }) {
  const [resultado, setResultado] = useState<'coincide' | 'no' | 'calculando' | null>(null);
  const [texto, setTexto] = useState('');
  const [paquete, setPaquete] = useState<Paquete | null>(null);

  const comprobar = async (datos: Uint8Array<ArrayBuffer>) => {
    setPaquete(null);
    setResultado('calculando');
    setResultado((await huella('SHA-256', datos)) === informe.sha256 ? 'coincide' : 'no');
  };

  return (
    <div className="space-y-3">
      <h3 className="font-bold text-foreground">¿Es el mismo {informe.tipo === 'texto' ? 'texto' : 'archivo'}?</h3>
      {informe.tipo === 'texto' ? (
        <div className="space-y-2">
          <textarea
            value={texto}
            onChange={(e) => {
              setTexto(e.target.value);
              setResultado(null);
            }}
            placeholder="Pegá el texto exacto, con los mismos espacios y saltos de línea"
            className="w-full h-28 bg-foreground/5 border border-foreground/10 rounded-2xl p-4 text-sm font-mono text-foreground outline-none focus:ring-2 focus:ring-accent resize-none"
          />
          <button
            type="button"
            onClick={() => comprobar(bytesDeTexto(texto))}
            className="px-5 py-3 bg-accent text-white font-black rounded-xl text-xs uppercase tracking-widest"
          >
            Comprobar
          </button>
        </div>
      ) : (
        <label className="flex flex-col items-center justify-center gap-2 w-full min-h-[7rem] px-4 py-5 border-2 border-dashed border-foreground/15 hover:border-accent rounded-2xl cursor-pointer text-center transition-colors">
          <Upload className="w-7 h-7 text-foreground/30" aria-hidden="true" />
          <span className="text-xs text-foreground/60 font-bold uppercase tracking-widest">
            {informe.tipo === 'chat' ? 'Cargá el .zip del chat' : informe.tipo === 'web' ? 'Cargá el .zip de la captura' : 'Cargá el archivo'}
          </span>
          <span className="text-[11px] text-foreground/45">Se compara en tu dispositivo: no se sube a internet</span>
          <input
            type="file"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              setPaquete(null);
              setResultado('calculando');
              const r = await leerArchivo(f);
              setResultado(r.sha256 === informe.sha256 ? 'coincide' : 'no');
              setPaquete(r.paquete);
            }}
          />
        </label>
      )}
      {resultado === 'calculando' && (
        <p className="flex items-center gap-2 text-sm text-foreground/60">
          <Loader2 size={16} className="animate-spin" /> Calculando la huella…
        </p>
      )}
      {resultado === 'coincide' && (
        <p className="flex items-start gap-2 text-sm font-bold text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 size={18} className="shrink-0" /> Coincide: es idéntico, bit a bit, al del informe.
        </p>
      )}
      {resultado === 'no' && (
        <p className="flex items-start gap-2 text-sm font-bold text-red-600 dark:text-red-400">
          <XCircle size={18} className="shrink-0" /> No coincide: no es el mismo {informe.tipo === 'texto' ? 'texto' : 'archivo'}, o
          fue modificado.
        </p>
      )}
      {paquete && <VerificarPaquete analisis={paquete.analisis} sha256={paquete.sha256} />}
    </div>
  );
}

/** El sello en Bitcoin de un informe registrado. */
function Bitcoin({ bitcoin, nombre, pedido, conSellos }: { bitcoin?: BitcoinRegistrado | null; nombre: string; pedido: string; conSellos: boolean }) {
  if (!bitcoin) return null;
  const completo = typeof bitcoin.bloque === 'number';
  const bloque = completo ? bitcoin.bloque!.toLocaleString('es-AR') : '';
  return (
    <div className="space-y-3">
      <h3 className="font-bold text-foreground">Sello en Bitcoin</h3>
      <div className="p-4 rounded-2xl bg-foreground/5 border border-foreground/10 space-y-2 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-black text-foreground">OpenTimestamps</span>
          {completo && bitcoin.verificado ? (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 size={14} /> Escrito en Bitcoin · bloque verificado ahora
            </span>
          ) : completo ? (
            <span className="text-xs font-bold text-foreground/60">Escrito en Bitcoin (no se pudo consultar el bloque ahora)</span>
          ) : (
            <span className="text-xs font-bold text-amber-600 dark:text-amber-400">Pedido · todavía no está en un bloque</span>
          )}
        </div>
        {completo ? (
          <>
            <p className="text-foreground/80">
              La huella de este informe está escrita en el <span className="font-bold">bloque N.º {bloque}</span> de
              Bitcoin{bitcoin.hora ? `, del ${fecha(bitcoin.hora)} (hora de Argentina)` : ''}. Prueba que el contenido
              existía, tal cual, antes de ese bloque. Nadie puede cambiarlo: ni el estudio, ni OpenTimestamps.
            </p>
            <a
              href={`https://mempool.space/block/${bitcoin.bloque}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-accent text-xs font-bold underline"
            >
              Ver el bloque N.º {bloque} en mempool.space, un explorador público de Bitcoin
            </a>
          </>
        ) : (
          <p className="text-foreground/80">
            Se pidió el {fecha(pedido)}. OpenTimestamps junta muchas huellas y las escribe juntas en un bloque de
            Bitcoin: suele tardar unas horas. Volvé a entrar más tarde con este mismo número; cuando esté, acá vas a ver
            el número de bloque y su fecha.
          </p>
        )}
        <div className="text-foreground/60 text-xs leading-relaxed space-y-1.5 pt-1">
          <p>
            <span className="font-bold text-foreground/75">Cómo funciona.</span> Bitcoin es un registro público que
            copian miles de computadoras en todo el mundo. Cada diez minutos, más o menos, se le agrega un bloque con su
            fecha, y lo anterior ya no se puede cambiar. No se guarda el archivo, solo su huella, combinada con muchas
            otras: nadie puede ver qué se selló. El comprobante (.ots) es la cuenta matemática que une la huella con ese
            bloque. La hora del bloque la fija la red, con un margen de hasta dos horas
            {conSellos ? '; la hora exacta la dan los sellos de arriba.' : '.'}
          </p>
          <p>
            <span className="font-bold text-foreground/75">Verificarlo sin el estudio.</span> En{' '}
            <a href="https://opentimestamps.org" target="_blank" rel="noopener noreferrer" className="text-accent underline">
              opentimestamps.org
            </a>{' '}
            (un proyecto abierto e independiente) se cargan el comprobante (.ots) y el archivo original, y muestra el
            bloque y su fecha. Un perito puede usar el programa oficial contra su propia copia de Bitcoin:{' '}
            <span className="font-mono">ots verify archivo.ots</span>, con el archivo en la misma carpeta.
          </p>
        </div>
        <button
          type="button"
          onClick={() => descargarOts(bitcoin.ots, nombre)}
          className="inline-flex items-center gap-1 text-accent text-[11px] font-black uppercase tracking-widest pt-1"
        >
          <FileDown size={13} /> {completo ? 'Bajar comprobante completo (.ots)' : 'Bajar comprobante (.ots), todavía incompleto'}
        </button>
      </div>
    </div>
  );
}

function Resultado({ informe }: { informe: InformeRegistrado }) {
  const todosVerifican = informe.sellos.length > 0 && informe.sellos.every((s) => s.verificado);
  return (
    <div className="space-y-6 p-6 md:p-8 rounded-[2rem] bg-card border-2 border-emerald-500/40">
      <div className="flex items-start gap-3">
        <ShieldCheck size={28} className="text-emerald-500 shrink-0" aria-hidden="true" />
        <div>
          <p className="text-xl md:text-2xl font-black text-foreground font-montserrat">Informe registrado</p>
          <p className="text-sm text-foreground/60 font-mono">{informe.numero}</p>
        </div>
      </div>

      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 text-sm">
        <div>
          <dt className="text-[10px] font-black uppercase tracking-widest text-foreground/45">Emitido</dt>
          <dd className="font-bold text-foreground">{fecha(informe.creado)}</dd>
        </div>
        <div>
          <dt className="text-[10px] font-black uppercase tracking-widest text-foreground/45">Qué se analizó</dt>
          <dd className="font-bold text-foreground">{TIPOS[informe.tipo] ?? informe.tipo}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-[10px] font-black uppercase tracking-widest text-foreground/45">Huella SHA-256 registrada</dt>
          <dd className="font-mono text-sm text-foreground/85 break-all bg-foreground/5 rounded-xl p-3 mt-1">{informe.sha256}</dd>
        </div>
      </dl>

      <div className="space-y-3">
        <h3 className="font-bold text-foreground">Sellos de tiempo</h3>
        {informe.sellos.length === 0 && (
          <p className="text-sm text-foreground/60">Este informe se registró sin sellos de tiempo de terceros.</p>
        )}
        {informe.sellos.map((s) => (
          <div key={s.servicio} className="p-4 rounded-2xl bg-foreground/5 border border-foreground/10 space-y-1.5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-black text-foreground">{s.servicio}</span>
              {s.verificado ? (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 size={14} /> Firma verificada ahora
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-red-600 dark:text-red-400">
                  <XCircle size={14} /> La firma no verifica
                </span>
              )}
            </div>
            <p className="text-foreground/75">
              {fecha(s.hora)} (hora de Argentina) · {s.hora} en UTC
            </p>
            <p className="text-foreground/55 text-xs">
              {s.firmante} · N.º de serie <span className="break-all">{s.serie}</span>
            </p>
            <button
              type="button"
              onClick={() => descargarTsr(s, `${informe.numero}-${s.servicio}.tsr`)}
              className="inline-flex items-center gap-1 text-accent text-[11px] font-black uppercase tracking-widest pt-1"
            >
              <FileDown size={13} /> Bajar comprobante (.tsr)
            </button>
          </div>
        ))}
        {todosVerifican && (
          <p className="text-xs text-foreground/55 leading-relaxed">
            El servidor volvió a comprobar recién, con OpenSSL, que cada sello está firmado por su emisor y corresponde a
            esta huella. Cualquiera puede repetirlo con los comprobantes y los comandos del informe.
          </p>
        )}
      </div>

      <Bitcoin bitcoin={informe.bitcoin} nombre={`${informe.numero}.ots`} pedido={informe.creado} conSellos={informe.sellos.length > 0} />

      {(informe.resellos ?? []).length > 0 && (
        <div className="space-y-3">
          <h3 className="font-bold text-foreground">Resellado para conservarlo</h3>
          <p className="text-xs text-foreground/55 leading-relaxed">
            Antes de que venzan los certificados que firmaron los sellos, el estudio vuelve a sellar la huella del informe
            junto con todos los sellos anteriores. Así sigue siendo verificable aunque esos certificados venzan.
          </p>
          {informe.resellos!.map((r, i) => (
            <div key={r.hora + i} className="p-4 rounded-2xl bg-foreground/5 border border-foreground/10 space-y-1.5 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-black text-foreground">Resellado {i + 1} · {fecha(r.hora)}</span>
                {r.coincide && r.sellos.length > 0 && r.sellos.every((s) => s.verificado) ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 size={14} /> Verificado ahora
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-red-600 dark:text-red-400">
                    <XCircle size={14} /> No verifica
                  </span>
                )}
              </div>
              <p className="text-foreground/55 text-xs">
                {[...r.sellos.map((s) => s.servicio), ...(r.bitcoin ? ['Bitcoin'] : [])].join(', ')} · huella{' '}
                <span className="font-mono break-all">{r.huella}</span>
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                {r.sellos.map((s) => (
                  <button
                    key={s.servicio}
                    type="button"
                    onClick={() => descargarTsr(s, `${informe.numero}-resello-${i + 1}-${s.servicio}.tsr`)}
                    className="inline-flex items-center gap-1 text-accent text-[11px] font-black uppercase tracking-widest"
                  >
                    <FileDown size={13} /> {s.servicio} (.tsr)
                  </button>
                ))}
                {r.bitcoin && (
                  <button
                    type="button"
                    onClick={() => descargarOts(r.bitcoin!.ots, `${informe.numero}-resello-${i + 1}.ots`)}
                    className="inline-flex items-center gap-1 text-accent text-[11px] font-black uppercase tracking-widest"
                  >
                    <FileDown size={13} /> Bitcoin (.ots)
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Comparar informe={informe} />

      <p className="text-xs text-foreground/50 leading-relaxed border-t border-foreground/10 pt-4">
        El registro guarda solo el número, la huella, el tipo, la fecha y los sellos: ni el archivo, ni su nombre, ni
        datos de quien generó el informe. Que un informe esté registrado prueba que esa huella existía en esa fecha; no
        prueba que el contenido sea auténtico ni quién lo creó.
      </p>
    </div>
  );
}

/** Sin número: cargar el archivo y buscar informes con esa huella. */
function BuscarPorArchivo({ abrir }: { abrir: (numero: string) => void }) {
  const [estado, setEstado] = useState<
    | { tipo: 'inicio' }
    | { tipo: 'buscando' }
    | { tipo: 'listo'; informes: { numero: string; creado: string; tipo: TipoInforme }[] }
    | { tipo: 'paquete'; paquete: Paquete }
    | { tipo: 'error' }
  >({ tipo: 'inicio' });

  return (
    <div className="space-y-3">
      <label className="flex items-center gap-3 p-4 rounded-2xl border-2 border-dashed border-foreground/15 hover:border-accent cursor-pointer transition-colors">
        <Upload size={20} className="text-foreground/40 shrink-0" aria-hidden="true" />
        <span className="text-sm text-foreground/70">
          <span className="font-bold text-foreground">¿No tenés el número?</span> Cargá el archivo y buscamos informes
          con su huella. No se sube a internet: solo se consulta la huella.
        </span>
        <input
          type="file"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            setEstado({ tipo: 'buscando' });
            const { sha256: sha, paquete } = await leerArchivo(f);
            // Un paquete de la extensión se revisa entero (también busca su informe en el registro).
            if (paquete) return setEstado({ tipo: 'paquete', paquete });
            const informes = await buscarPorHuella(sha);
            setEstado(informes ? { tipo: 'listo', informes } : { tipo: 'error' });
          }}
        />
      </label>
      {estado.tipo === 'buscando' && (
        <p className="flex items-center gap-2 text-sm text-foreground/60">
          <Loader2 size={16} className="animate-spin" /> Buscando…
        </p>
      )}
      {estado.tipo === 'error' && <p className="text-sm text-red-600 dark:text-red-400">El registro no respondió. Probá en un rato.</p>}
      {estado.tipo === 'paquete' && <VerificarPaquete analisis={estado.paquete.analisis} sha256={estado.paquete.sha256} />}
      {estado.tipo === 'listo' &&
        (estado.informes.length === 0 ? (
          <p className="text-sm text-foreground/60">No hay informes registrados con la huella de ese archivo.</p>
        ) : (
          <ul className="space-y-2">
            {estado.informes.map((i) => (
              <li key={i.numero}>
                <button
                  type="button"
                  onClick={() => abrir(i.numero)}
                  className="w-full text-left p-3 rounded-xl bg-foreground/5 hover:bg-foreground/10 border border-foreground/10 text-sm"
                >
                  <span className="font-mono font-bold text-foreground">{i.numero}</span>
                  <span className="text-foreground/55"> · {fecha(i.creado)}</span>
                </button>
              </li>
            ))}
          </ul>
        ))}
    </div>
  );
}

export default function Verificar() {
  usePageMeta(pagesMeta.verificar);
  const { search } = useLocation();
  const navegar = useNavigate();
  const numeroUrl = normalizar(new URLSearchParams(search).get('n') ?? '');
  const [campo, setCampo] = useState(numeroUrl);
  const [estado, setEstado] = useState<Estado>({ tipo: 'inicio' });

  useEffect(() => {
    setCampo(numeroUrl);
    if (!numeroUrl) {
      setEstado({ tipo: 'inicio' });
      return;
    }
    if (!NUMERO.test(numeroUrl)) {
      setEstado({ tipo: 'no-existe', numero: numeroUrl });
      return;
    }
    let vigente = true;
    setEstado({ tipo: 'cargando' });
    consultarInforme(numeroUrl).then((informe) => {
      if (!vigente) return;
      if (informe === undefined) setEstado({ tipo: 'error' });
      else if (informe === null) setEstado({ tipo: 'no-existe', numero: numeroUrl });
      else setEstado({ tipo: 'encontrado', informe });
    });
    return () => {
      vigente = false;
    };
  }, [numeroUrl]);

  const abrir = (numero: string) => navegar(`/verificar?n=${encodeURIComponent(numero)}`);
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    abrir(normalizar(campo));
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navigation />
      <main className="flex-1 pt-28 md:pt-36 pb-16">
        <div className="section-container max-w-3xl space-y-8">
          <header className="space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 border border-accent/20">
              <ShieldCheck size={12} className="text-accent" />
              <span className="text-[10px] font-bold tracking-[0.2em] text-accent uppercase font-montserrat">
                Registro de informes
              </span>
            </div>
            <h1 className="text-3xl md:text-5xl font-black text-foreground font-montserrat leading-tight">
              Verificar un informe de integridad
            </h1>
            <p className="text-base md:text-lg text-foreground/70 leading-relaxed">
              Ingresá el número que figura arriba a la derecha del informe (o escaneá su código QR) para ver la huella
              registrada y comprobar sus sellos de tiempo.
            </p>
          </header>

          <form onSubmit={enviar} className="flex flex-col sm:flex-row gap-3">
            <label className="flex-1">
              <span className="sr-only">Número de informe</span>
              <input
                value={campo}
                onChange={(e) => setCampo(e.target.value)}
                placeholder="MR-20261130-XXXXXXXX"
                autoCapitalize="characters"
                spellCheck={false}
                className="w-full bg-foreground/5 border border-foreground/10 rounded-xl px-4 py-3.5 font-mono text-foreground outline-none focus:ring-2 focus:ring-accent"
              />
            </label>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-foreground text-background font-black rounded-xl text-xs uppercase tracking-widest hover:bg-accent hover:text-white transition-colors"
            >
              <Search size={14} /> Verificar
            </button>
          </form>

          {estado.tipo === 'cargando' && (
            <p className="flex items-center gap-2 text-foreground/60">
              <Loader2 size={18} className="animate-spin" /> Consultando el registro y comprobando los sellos…
            </p>
          )}
          {estado.tipo === 'error' && (
            <p className="text-red-600 dark:text-red-400 font-medium">El registro no respondió. Probá de nuevo en un rato.</p>
          )}
          {estado.tipo === 'no-existe' && (
            <div className="p-6 rounded-[1.5rem] bg-foreground/5 border border-foreground/10 space-y-2 text-sm text-foreground/75 leading-relaxed">
              <p className="font-bold text-foreground">No encontramos el informe {estado.numero} en el registro.</p>
              <p>
                Revisá que el número esté bien copiado. Los informes generados sin «Sellar y registrar», o cuando el
                registro no respondió, no aparecen acá: esos se verifican con las huellas y, si tienen, con los sellos de
                tiempo (punto «Cómo verificarlo» del PDF).
              </p>
            </div>
          )}
          {estado.tipo === 'encontrado' && <Resultado informe={estado.informe} />}

          {estado.tipo !== 'encontrado' && <BuscarPorArchivo abrir={abrir} />}

          <div className="p-6 rounded-[1.5rem] bg-foreground text-background space-y-3">
            <p className="font-black text-lg font-montserrat">¿Tenés una prueba digital para preservar?</p>
            <p className="text-sm text-background/75 leading-relaxed">
              Generá tu propio informe gratis en{' '}
              <Link to="/herramientas#sellar" className="underline font-bold">
                Herramientas
              </Link>
              , o consultanos cómo usarla en tu caso.
            </p>
            <BookingButton
              source="verificar"
              label="Diagnóstico inicial sin cargo"
              className="inline-flex items-center gap-2 px-5 py-3 bg-accent text-white font-black rounded-xl text-xs uppercase tracking-widest hover:opacity-90 transition-opacity"
            />
          </div>
        </div>
        <PedirOpinion desde="verificar" texto="La herramienta es gratis. Contanos en un minuto qué te pareció." />
      </main>
      <Footer />
    </div>
  );
}
