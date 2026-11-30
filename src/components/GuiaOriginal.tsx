import { Smartphone } from 'lucide-react';

// Cómo pedirle a otra persona (un cliente) la foto original, sin que la app que
// la manda la comprima ni le borre los datos de la cámara.

const PASOS: [string, string][] = [
  [
    'Por WhatsApp, como documento',
    'Que toque el clip (o el +), elija «Documento» y busque la foto. Como foto común, incluso en HD, WhatsApp la comprime y le borra la fecha, el celular y la ubicación.',
  ],
  [
    'Por AirDrop (iPhone)',
    'Antes de enviar, en «Opciones» arriba de la hoja de compartir, que active todos los datos de la foto. Así viaja el original completo, con la ubicación.',
  ],
  [
    'Por mail',
    'En iPhone, al adjuntar, que elija «Tamaño real»; con «Pequeña», «Mediana» o «Grande» se vuelve a comprimir. Desde Gmail se adjunta el original.',
  ],
  ['Por Google Drive', 'Que la suba a Drive y te mande el link: Drive guarda el archivo tal cual.'],
  [
    'Que no la borre ni la edite',
    'La foto en su celular es el original que puede pedir un perito o un escribano. No conviene recortarla, filtrarla ni borrarla.',
  ],
];

export default function GuiaOriginal() {
  return (
    <details className="group rounded-2xl border border-foreground/10 bg-foreground/[0.03]">
      <summary className="flex items-start gap-3 p-4 md:p-5 cursor-pointer list-none">
        <Smartphone size={18} className="text-accent shrink-0 mt-0.5" aria-hidden="true" />
        <span className="text-sm text-foreground/75 leading-relaxed">
          <span className="font-bold text-foreground">¿La foto te la mandó otra persona?</span> Cómo pedirle el original
          sin que pierda los datos.{' '}
          <span className="text-accent font-bold group-open:hidden">Ver cómo</span>
        </span>
      </summary>
      <div className="px-4 md:px-5 pb-5 space-y-3">
        <p className="text-xs text-foreground/70 leading-relaxed">
          Lo mejor es que quien sacó la foto genere el informe en su propio celular, con esta misma herramienta: es
          gratis y la foto no sale de su teléfono. Si te la tiene que mandar:
        </p>
        <ol className="space-y-2.5">
          {PASOS.map(([titulo, detalle], i) => (
            <li key={titulo} className="flex gap-3 text-xs text-foreground/70 leading-relaxed">
              <span className="shrink-0 w-5 h-5 rounded-full bg-accent/15 text-accent font-black text-[10px] flex items-center justify-center">
                {i + 1}
              </span>
              <span>
                <span className="font-bold text-foreground">{titulo}.</span> {detalle}
              </span>
            </li>
          ))}
        </ol>
        <p className="text-xs text-foreground/70 leading-relaxed">
          Si solo tenés la copia que te llegó por WhatsApp, certificala igual: deja asentado lo que recibiste y cuándo.
          En «Datos de obtención», elegí cómo te llegó.
        </p>
      </div>
    </details>
  );
}
