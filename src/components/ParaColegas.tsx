import { BookOpen, FileText, Scale, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { GUIA_PDF } from '@/components/Toolkit';

// /herramientas: qué le sirve a un abogado del informe. La herramienta se muestra en clases y llegan colegas:
// tienen que ver de entrada qué acredita, qué no (sin prometer de más) y qué trae para el expediente.

const PUNTOS = [
  {
    icono: ShieldCheck,
    titulo: 'Qué acredita',
    texto:
      'Que el archivo existía a la hora del sello y que no cambió desde entonces: cualquier modificación cambia su ' +
      'huella SHA-256. Los sellos los emiten terceros (Sectigo y DigiCert, estándar RFC 3161) y, si se elige, la ' +
      'blockchain de Bitcoin.',
  },
  {
    icono: Scale,
    titulo: 'Qué no acredita',
    texto:
      'Quién creó el contenido ni que sea verdadero. No es firma digital ni acta notarial, así que no tiene ' +
      'presunción legal: el juez lo valora por las reglas de la sana crítica (art. 319 del Código Civil y Comercial). ' +
      'Si lo desconocen, se complementa con pericia informática, acta notarial u oficio a la plataforma.',
  },
  {
    icono: FileText,
    titulo: 'Qué trae para el expediente',
    texto:
      'El PDF incluye un texto para ofrecer la prueba, con la huella, los sellos, el número de registro y los puntos ' +
      'de pericia; también se copia con un botón. Se verifica en marcorossi.com.ar/verificar y por fuera del estudio, ' +
      'con OpenSSL u opentimestamps.org.',
  },
];

export default function ParaColegas() {
  return (
    <section className="section-container pt-10 md:pt-16 pb-4" aria-labelledby="colegas-titulo">
      <div className="max-w-3xl mb-6 md:mb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 border border-accent/20 mb-4">
          <Scale size={12} className="text-accent" aria-hidden="true" />
          <span className="text-[10px] font-bold tracking-[0.2em] text-accent uppercase font-montserrat">Para colegas</span>
        </div>
        <h2 id="colegas-titulo" className="text-2xl md:text-3xl font-black text-foreground font-montserrat leading-tight mb-3">
          Si sos abogado: qué te da el informe en un expediente.
        </h2>
        <p className="text-sm md:text-base text-foreground/70 leading-relaxed">
          Es gratis también para tus clientes y tus causas. Sirve para preservar la prueba el mismo día en que aparece,
          antes de que la borren o la editen.
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-4 md:gap-5">
        {PUNTOS.map((p) => (
          <div key={p.titulo} className="p-5 md:p-6 rounded-2xl bg-card border border-foreground/10">
            <p.icono size={20} className="text-accent mb-3" aria-hidden="true" />
            <h3 className="font-black text-foreground mb-2">{p.titulo}</h3>
            <p className="text-sm text-foreground/70 leading-relaxed">{p.texto}</p>
          </div>
        ))}
      </div>

      <div className="mt-5 md:mt-6 p-5 md:p-6 rounded-2xl bg-accent/5 border border-accent/15 flex flex-col md:flex-row md:items-center gap-4 md:gap-8">
        <p className="text-sm text-foreground/75 leading-relaxed flex-1">
          <span className="font-bold text-foreground">En la práctica:</span> que tu cliente selle el archivo original el
          mismo día, sin reenviarlo antes por WhatsApp, y que lo conserve tal cual. Una copia reenviada es otro archivo,
          con otra huella.
        </p>
        <div className="flex flex-wrap gap-x-6 gap-y-3 shrink-0">
          <a
            href={GUIA_PDF}
            target="_blank"
            rel="noopener"
            className="inline-flex items-center gap-2 text-accent hover:text-accent/80 text-xs font-bold uppercase tracking-widest transition-colors"
          >
            <BookOpen size={14} aria-hidden="true" /> Guía para tus clientes (PDF)
          </a>
          <Link
            to="/verificar"
            className="inline-flex items-center gap-2 text-accent hover:text-accent/80 text-xs font-bold uppercase tracking-widest transition-colors"
          >
            <ShieldCheck size={14} aria-hidden="true" /> Verificar un informe
          </Link>
        </div>
      </div>
    </section>
  );
}
