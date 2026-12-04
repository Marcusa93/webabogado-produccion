import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ChevronDown, Loader2, ShieldCheck, XCircle, AlertTriangle } from 'lucide-react';
import { buscarPorHuella, urlDeVerificacion } from '@/lib/registro';
import { fallas, type AnalisisPaquete, type EstadoArchivo } from '@/lib/verificarPaquete';

// Detalle de un paquete .zip de la extensión «Sellá tu prueba» en /verificar: cada archivo contra su huella, los
// tramos de video, la cadena de sellos de avance (con cada .tsr verificado por el servidor) y las copias del
// servidor con su informe propio. El análisis lo hace src/lib/verificarPaquete.ts, en el navegador.

const ZONA = 'America/Argentina/Tucuman';
const hora = (iso: string) =>
  iso
    ? new Date(iso).toLocaleString('es-AR', { timeZone: ZONA, dateStyle: 'short', timeStyle: 'medium', hourCycle: 'h23' })
    : '';

type Revision = { verificado: boolean; servicio?: string; hora?: string } | 'error';

async function verificarSello(sha256: string, tsr: string): Promise<Revision> {
  try {
    const r = await fetch('/api/informes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tipo: 'verificar_sello', sha256, tsr }),
    });
    const d = await r.json().catch(() => null);
    if (!r.ok || !d?.ok) return 'error';
    return { verificado: d.verificado === true, servicio: d.servicio, hora: d.hora };
  } catch {
    return 'error';
  }
}

function Marca({ estado }: { estado: EstadoArchivo | 'ok' | 'mal' | 'pendiente' | 'sin-dato' }) {
  if (estado === 'coincide' || estado === 'ok')
    return (
      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
        <CheckCircle2 size={14} /> Coincide
      </span>
    );
  if (estado === 'pendiente')
    return (
      <span className="inline-flex items-center gap-1 text-xs font-bold text-foreground/50 shrink-0">
        <Loader2 size={14} className="animate-spin" /> Comprobando
      </span>
    );
  if (estado === 'sin-dato')
    return <span className="text-xs font-bold text-foreground/45 shrink-0">Sin comprobar</span>;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-bold text-red-600 dark:text-red-400 shrink-0">
      <XCircle size={14} /> {estado === 'falta' ? 'Falta' : 'No coincide'}
    </span>
  );
}

function Plegable({ titulo, resumen, children }: { titulo: string; resumen: string; children: React.ReactNode }) {
  return (
    <details className="group rounded-2xl bg-foreground/5 border border-foreground/10">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4">
        <span>
          <span className="block font-bold text-foreground text-sm">{titulo}</span>
          <span className="block text-xs text-foreground/55">{resumen}</span>
        </span>
        <ChevronDown size={16} className="shrink-0 text-foreground/45 transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-2 px-4 pb-4">{children}</div>
    </details>
  );
}

function Fila({ nombre, detalle, estado }: { nombre: string; detalle?: string; estado: Parameters<typeof Marca>[0]['estado'] }) {
  return (
    <div className="flex items-start justify-between gap-3 border-t border-foreground/10 pt-2 text-sm">
      <div className="min-w-0">
        <p className="font-mono text-foreground break-all">{nombre}</p>
        {detalle && <p className="text-xs text-foreground/55 break-all">{detalle}</p>}
      </div>
      <Marca estado={estado} />
    </div>
  );
}

export default function VerificarPaquete({ analisis, sha256 }: { analisis: AnalisisPaquete; sha256: string }) {
  const [informes, setInformes] = useState<{ numero: string; creado: string }[] | null | undefined>(null);
  const [copias, setCopias] = useState<Record<string, { numero: string }[] | undefined>>({});
  const [sellos, setSellos] = useState<Record<number, Revision>>({});

  useEffect(() => {
    let vigente = true;
    setInformes(null);
    void buscarPorHuella(sha256).then((r) => vigente && setInformes(r));
    for (const c of analisis.copias) {
      if (c.sha256) void buscarPorHuella(c.sha256).then((r) => vigente && setCopias((x) => ({ ...x, [c.archivo]: r })));
    }
    analisis.cadena?.sellos.forEach((s, i) => {
      if (!s.tsr || !s.huella) return;
      void verificarSello(s.huella, s.tsr).then((r) => vigente && setSellos((x) => ({ ...x, [i]: r })));
    });
    return () => {
      vigente = false;
    };
  }, [analisis, sha256]);

  const problemas = fallas(analisis);
  const sellosCadena = analisis.cadena?.sellos ?? [];
  const sellosMal = sellosCadena.filter((s, i) => {
    const r = sellos[i];
    return !s.tsr || r === 'error' || (r && !r.verificado);
  }).length;
  const pendientes =
    informes === null || sellosCadena.some((s, i) => s.tsr && sellos[i] === undefined);
  const todo = problemas.length === 0 && sellosMal === 0;

  const archivosSinTramos = analisis.archivos.filter((a) => a.tipo !== 'tramo');
  const coinciden = archivosSinTramos.filter((a) => a.estado === 'coincide').length;
  const tramos = analisis.videos.flatMap((v) => v.tramos);

  return (
    <div className="space-y-4 p-6 md:p-8 rounded-[2rem] bg-card border-2 border-foreground/10">
      <div className="flex items-start gap-3">
        {todo ? (
          <ShieldCheck size={28} className="text-emerald-500 shrink-0" aria-hidden="true" />
        ) : (
          <AlertTriangle size={28} className="text-red-500 shrink-0" aria-hidden="true" />
        )}
        <div className="space-y-1">
          <p className="text-xl md:text-2xl font-black text-foreground font-montserrat">
            {todo ? (pendientes ? 'Hasta ahora, todo coincide' : 'Todo coincide') : 'Hay diferencias'}
          </p>
          <p className="text-sm text-foreground/65 leading-relaxed">
            Paquete de la extensión «Sellá tu prueba»{analisis.extension ? ` ${analisis.extension}` : ''}
            {analisis.creado ? `, armado el ${hora(analisis.creado)}` : ''}. Se revisó en tu dispositivo: no se subió a
            internet.
          </p>
          {!todo && (
            <ul className="list-disc pl-5 text-sm font-bold text-red-600 dark:text-red-400">
              {problemas.map((p) => (
                <li key={p}>{p}</li>
              ))}
              {sellosMal > 0 && (
                <li>
                  {sellosMal === 1 ? 'Un sello de avance no verifica' : `${sellosMal} sellos de avance no verifican`} (o falta
                  su comprobante).
                </li>
              )}
            </ul>
          )}
        </div>
      </div>

      <div className="space-y-2 text-sm">
        <p className="text-[10px] font-black uppercase tracking-widest text-foreground/45">Huella SHA-256 del paquete</p>
        <p className="font-mono text-foreground/85 break-all bg-foreground/5 rounded-xl p-3">{sha256}</p>
        {informes === null && (
          <p className="flex items-center gap-2 text-foreground/60">
            <Loader2 size={14} className="animate-spin" /> Buscando el informe en el registro…
          </p>
        )}
        {informes === undefined && <p className="text-foreground/60">El registro no respondió. Probá en un rato.</p>}
        {informes && informes.length === 0 && (
          <p className="text-foreground/70">
            No hay un informe registrado con esta huella. Si el paquete se selló sin conexión, se verifica con los sellos
            del PDF; si no, puede haber sido modificado después.
          </p>
        )}
        {informes && informes.length > 0 && (
          <p className="flex flex-wrap items-center gap-x-2 text-emerald-700 dark:text-emerald-400 font-bold">
            <CheckCircle2 size={16} /> Registrado:
            {informes.map((i) => (
              <Link key={i.numero} to={`/verificar?n=${encodeURIComponent(i.numero)}`} className="font-mono underline">
                {i.numero}
              </Link>
            ))}
          </p>
        )}
      </div>

      <Plegable titulo="Archivos" resumen={`${coinciden} de ${archivosSinTramos.length} coinciden con su huella`}>
        {archivosSinTramos.map((a) => (
          <Fila key={a.archivo} nombre={a.archivo} detalle={a.detalle} estado={a.estado} />
        ))}
        {analisis.sinListar.length > 0 && (
          <p className="pt-2 text-xs text-foreground/55">
            Además trae archivos que datos.json no menciona: {analisis.sinListar.join(', ')}.
          </p>
        )}
      </Plegable>

      {tramos.length > 0 && (
        <Plegable
          titulo="Tramos de video"
          resumen={`${tramos.filter((t) => t.estado === 'coincide').length} de ${tramos.length} tramos de 10 s coinciden`}
        >
          {tramos.map((t) => (
            <Fila key={t.archivo} nombre={t.archivo} detalle={t.detalle} estado={t.estado} />
          ))}
        </Plegable>
      )}

      {analisis.cadena && (
        <Plegable
          titulo="Sellos de avance"
          resumen={`${analisis.cadena.piezas.length} piezas en la cadena · ${sellosCadena.length} sellos mientras se capturaba`}
        >
          <p className="text-xs text-foreground/60 leading-relaxed">
            Cada captura y cada tramo de video se sumó a una cadena con su huella, y cada pocos segundos se selló la huella
            de la cadena hasta ese momento. Acá se recalcula esa huella con los archivos del paquete y el servidor verifica
            cada sello con OpenSSL.
          </p>
          {sellosCadena.map((s, i) => {
            const r = sellos[i];
            const corresponde = !!s.calculada && s.calculada === s.huella;
            const estado = !corresponde
              ? 'mal'
              : !s.tsr
                ? 'mal'
                : r === undefined
                  ? 'pendiente'
                  : r === 'error'
                    ? 'sin-dato'
                    : r.verificado
                      ? 'ok'
                      : 'mal';
            return (
              <Fila
                key={i}
                nombre={`Hasta la pieza ${s.cubre} · ${s.servicio} · ${hora(s.hora)}`}
                detalle={
                  !corresponde
                    ? 'La huella de la cadena no coincide con la sellada.'
                    : !s.tsr
                      ? 'Falta el comprobante (.tsr) en el paquete.'
                      : r === 'error'
                        ? 'El servidor no respondió: probá de nuevo en un rato.'
                        : r && !r.verificado
                          ? 'El sello no verifica con esta huella.'
                          : s.huella
                }
                estado={estado}
              />
            );
          })}
          {analisis.cadena.piezas.map((p) => (
            <Fila
              key={p.n}
              nombre={`Pieza ${p.n} · ${p.archivo ?? (p.quitada ? 'quitada antes de sellar' : p.tipo)}`}
              detalle={p.quitada ? 'Quien capturó la quitó antes de sellar: su huella sigue en la cadena.' : p.sha256}
              estado={p.coincide === null ? 'sin-dato' : p.coincide ? 'ok' : 'mal'}
            />
          ))}
        </Plegable>
      )}

      {analisis.copias.length > 0 && (
        <Plegable titulo="Copias del servidor" resumen="Hechas por el servidor del estudio, sin la sesión de quien capturó">
          {analisis.copias.map((c) => {
            const reg = copias[c.archivo];
            return (
              <div key={c.archivo} className="space-y-1">
                <Fila nombre={c.archivo} detalle={c.url} estado={c.estado} />
                <p className="text-xs text-foreground/60">
                  {c.estado !== 'coincide'
                    ? ''
                    : reg === undefined && c.sha256 && !(c.archivo in copias)
                      ? 'Buscando su informe propio…'
                      : reg && reg.length
                        ? (
                            <>
                              Informe propio registrado:{' '}
                              {reg.map((i) => (
                                <a key={i.numero} href={urlDeVerificacion(i.numero)} className="font-mono underline">
                                  {i.numero}
                                </a>
                              ))}
                            </>
                          )
                        : reg
                          ? 'No aparece un informe propio registrado con su huella.'
                          : 'El registro no respondió.'}
                </p>
              </div>
            );
          })}
        </Plegable>
      )}

      <p className="text-xs text-foreground/50 leading-relaxed border-t border-foreground/10 pt-4">
        Que todo coincida prueba que el paquete es el que se selló y que no cambió desde entonces. No prueba quién publicó
        el contenido ni que sea verdadero: las capturas y el video los hizo quien generó el paquete, en su navegador.
      </p>
    </div>
  );
}
