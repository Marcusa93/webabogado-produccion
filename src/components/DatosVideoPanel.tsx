import { AlertTriangle, Info, Loader2, MapPin, Video } from 'lucide-react';
import { AVISO_COPIA, textoUbicacion, urlMapa } from '@/lib/datosFoto';
import { filasVideo, type DatosVideo } from '@/lib/datosVideo';

// Lo que el video dice de sí mismo (fecha de grabación, celular, duración, GPS),
// con los avisos y la opción de sumar la ubicación al informe.

export default function DatosVideoPanel({
  datos,
  leyendo,
  incluirUbicacion,
  onIncluirUbicacion,
}: {
  datos: DatosVideo | null;
  leyendo: boolean;
  incluirUbicacion: boolean;
  onIncluirUbicacion: (v: boolean) => void;
}) {
  if (leyendo) {
    return (
      <p className="flex items-center gap-2 text-sm text-foreground/60">
        <Loader2 size={16} className="animate-spin" /> Leyendo los datos internos del video…
      </p>
    );
  }
  if (!datos) return null;
  const filas = filasVideo(datos);

  return (
    <div className="p-5 rounded-[1.5rem] bg-foreground/5 border border-foreground/10 space-y-4 animate-in fade-in duration-300">
      <div className="flex items-center gap-2">
        <Video size={18} className="text-accent" aria-hidden="true" />
        <h6 className="font-bold text-foreground">Datos internos del video</h6>
      </div>

      {filas.length > 0 && (
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
          {filas.map(([etiqueta, valor]) => (
            <div key={etiqueta}>
              <dt className="text-[10px] font-black uppercase tracking-widest text-foreground/45">{etiqueta}</dt>
              <dd className="font-bold text-foreground break-words">{valor}</dd>
            </div>
          ))}
        </dl>
      )}

      {datos.gps && (
        <div className="p-3 rounded-xl bg-background/60 border border-foreground/10 space-y-2">
          <p className="flex items-center gap-2 text-sm font-bold text-foreground">
            <MapPin size={15} className="text-accent" aria-hidden="true" /> Ubicación: {textoUbicacion(datos.gps)}
            <a
              href={urlMapa(datos.gps)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent text-xs font-black uppercase tracking-widest"
            >
              Ver mapa
            </a>
          </p>
          <label className="flex items-start gap-2 text-xs text-foreground/70 cursor-pointer">
            <input
              type="checkbox"
              checked={incluirUbicacion}
              onChange={(e) => onIncluirUbicacion(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-[hsl(var(--accent))]"
            />
            Incluir la ubicación en el informe. Si no, el informe dice que el video la tiene pero no la muestra.
          </label>
        </div>
      )}

      {datos.avisos.length > 0 && (
        <ul className="space-y-2">
          {datos.avisos.map((a) => (
            <li key={a.texto} className="flex items-start gap-2 text-xs text-foreground/70 leading-relaxed">
              {a.nivel === 'info' ? (
                <Info size={14} className="shrink-0 mt-0.5 text-accent" aria-hidden="true" />
              ) : (
                <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-500" aria-hidden="true" />
              )}{' '}
              {a.texto}
            </li>
          ))}
        </ul>
      )}

      <p className="flex items-start gap-2 text-[11px] text-foreground/50 leading-relaxed">
        <Info size={13} className="shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          Estos datos los escribe el celular y se pueden editar antes de cargar el video: suman como indicio, no prueban
          solos. Algunos celulares guardan la fecha del archivo con la hora local en lugar de UTC. Como la huella los
          incluye, desde el sello ya no se pueden cambiar sin que se note. {AVISO_COPIA}
        </span>
      </p>
    </div>
  );
}
