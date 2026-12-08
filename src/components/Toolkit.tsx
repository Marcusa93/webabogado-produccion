import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Calculator, Puzzle, QrCode, Stamp } from 'lucide-react';
import Hasher from './Hasher';
import { MODOS, type Modo } from '@/lib/modosSellar';
import { clicExtension, EXTENSION_PUBLICADA, EXTENSION_URL } from '@/lib/extension';
import { contarUso } from '@/lib/uso';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";

// /herramientas: «Sellá tu prueba» (foto o video, chat de WhatsApp, página web,
// archivo o texto, con informe PDF, sellos de tiempo y registro).
// Links directos (para redes, QR y la guía en PDF): #sellar, #sellar-foto,
// #sellar-video, #sellar-chat, #sellar-web, #sellar-archivo y #sellar-texto.

/** Guía con capturas para mandar a clientes y colegas (public/, se rearma desde entregables/guia-informe). */
// ?v= cambia con cada versión de la guía: el PDF tiene una semana de caché.
const GUIA_PDF = '/guia-sella-tu-prueba.pdf?v=4';

// #sellar-video abre el mismo modo que #sellar-foto («Foto o video»).
const HASH_SELLAR = /^#sellar(?:-(foto|video|chat|web|archivo|texto))?$/;

/**
 * Tarjeta principal: la herramienta, con un botón por cada cosa que se puede
 * sellar. En el celular los botones van justo debajo del título, para que se
 * pueda empezar sin bajar; la explicación y los links quedan después.
 */
const SellarCard = ({ onAbrir }: { onAbrir: (modo: Modo) => void }) => (
    <div className="relative overflow-hidden rounded-[1.5rem] md:rounded-[2rem] bg-[#0a1929] text-white border border-white/10 shadow-xl p-5 md:p-10">
        <div className="absolute -top-24 -right-16 w-80 h-80 bg-emerald-500/15 rounded-full blur-[90px] pointer-events-none" />
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-x-12 gap-y-6 lg:items-center">
            <div className="lg:col-start-1 lg:row-start-1 lg:self-end">
                <div className="flex items-center gap-3 mb-4 md:mb-6">
                    <div className="w-11 h-11 md:w-14 md:h-14 rounded-xl md:rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg">
                        <Stamp size={24} />
                    </div>
                    <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[10px] font-bold uppercase tracking-widest text-white/80">
                        Gratis · sin registrarte
                    </span>
                </div>
                <h2 className="text-3xl md:text-5xl font-black font-montserrat tracking-tight leading-none mb-3">
                    Sellá tu prueba
                </h2>
                <p className="text-xs md:text-sm font-bold uppercase tracking-widest text-emerald-300/90">
                    Fotos, videos, chats y archivos
                </p>
            </div>

            <div className="lg:col-start-2 lg:row-start-1 lg:row-span-2">
                <p className="text-[10px] font-black uppercase tracking-widest text-white/65 mb-3">¿Qué querés sellar?</p>
                <div className="grid grid-cols-2 gap-2.5 md:gap-3">
                    {MODOS.map((m) => (
                        <button
                            key={m.id}
                            type="button"
                            onClick={() => onAbrir(m.id)}
                            className="group text-left p-3.5 md:p-4 rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 hover:border-emerald-400/50 transition-colors last:col-span-2"
                        >
                            <m.icono size={20} className="text-emerald-300 mb-2 md:mb-3" aria-hidden="true" />
                            <span className="block font-black text-sm md:text-base leading-tight">{m.titulo}</span>
                            <span className="block text-[11px] md:text-xs text-white/60 mt-1 leading-snug">{m.detalle}</span>
                        </button>
                    ))}
                </div>
            </div>

            <div className="lg:col-start-1 lg:row-start-2 lg:self-start">
                <p className="text-white/70 text-sm md:text-base leading-relaxed max-w-xl mb-6 md:mb-7">
                    Calcula la huella digital, la sella con la hora exacta de dos certificadoras internacionales
                    (Sectigo y DigiCert) y te da un informe PDF con código QR que cualquiera puede verificar. Tu
                    archivo no se sube a internet.
                </p>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
                    {/* En el celular sobra: los botones de arriba ya abren la herramienta. */}
                    <button
                        type="button"
                        onClick={() => onAbrir('foto')}
                        className="hidden lg:inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0a1929] font-black text-xs uppercase tracking-widest transition-colors"
                    >
                        Empezar <ArrowRight size={16} />
                    </button>
                    <Link
                        to="/verificar"
                        className="inline-flex items-center gap-2 text-white/75 hover:text-white text-xs font-bold uppercase tracking-widest transition-colors"
                    >
                        <QrCode size={16} /> Verificar un informe
                    </Link>
                    <a
                        href={GUIA_PDF}
                        target="_blank"
                        rel="noopener"
                        className="inline-flex items-center gap-2 text-white/75 hover:text-white text-xs font-bold uppercase tracking-widest transition-colors"
                    >
                        <BookOpen size={16} /> Guía paso a paso (PDF)
                    </a>
                    {/* Las extensiones no corren en el celular: el link solo se ve en pantallas grandes. */}
                    {EXTENSION_PUBLICADA && (
                        <a
                            href={EXTENSION_URL}
                            target="_blank"
                            rel="noopener"
                            onClick={() => clicExtension('tarjeta')}
                            className="hidden md:inline-flex items-center gap-2 text-white/75 hover:text-white text-xs font-bold uppercase tracking-widest transition-colors"
                        >
                            <Puzzle size={16} /> Extensión para Chrome
                        </a>
                    )}
                </div>
            </div>
        </div>
    </div>
);

/** Segunda herramienta: la calculadora de indemnización por despido, en su propia página. */
const CalculadoraCard = () => (
    <Link
        to="/herramientas/indemnizacion-por-despido"
        className="group mt-5 md:mt-6 flex flex-col md:flex-row md:items-center gap-5 md:gap-8 rounded-[1.5rem] md:rounded-[2rem] bg-card border border-foreground/10 hover:border-accent/60 shadow-lg p-5 md:p-8 transition-colors"
    >
        <div className="w-11 h-11 md:w-14 md:h-14 shrink-0 rounded-xl md:rounded-2xl bg-accent/15 text-accent flex items-center justify-center">
            <Calculator size={24} aria-hidden="true" />
        </div>
        <div className="flex-1">
            <h2 className="text-2xl md:text-3xl font-black font-montserrat tracking-tight text-foreground leading-tight mb-1.5">
                Calculadora de indemnización por despido
            </h2>
            <p className="text-sm md:text-base text-foreground/70 leading-relaxed max-w-2xl">
                Cuánto te corresponde, rubro por rubro, con la reforma laboral de 2026. Y si te ofrecen un acuerdo, cuánto te falta.
            </p>
        </div>
        <span className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest text-foreground group-hover:text-accent transition-colors">
            Calcular <ArrowRight size={16} aria-hidden="true" />
        </span>
    </Link>
);

export default function Toolkit() {
    const [abierto, setAbierto] = useState(false);
    const [modo, setModo] = useState<Modo>('foto');

    const abrirSellar = useCallback((m: Modo) => {
        setModo(m);
        setAbierto(true);
        contarUso('sellar_modo', m);
    }, []);

    // Links directos: /herramientas#sellar, #sellar-chat, #sellar-video, etc.
    useEffect(() => {
        const leerHash = () => {
            const m = window.location.hash.match(HASH_SELLAR);
            if (m) abrirSellar(m[1] === 'video' ? 'foto' : ((m[1] as Modo | undefined) ?? 'foto'));
        };
        leerHash();
        window.addEventListener('hashchange', leerHash);
        return () => window.removeEventListener('hashchange', leerHash);
    }, [abrirSellar]);

    const cerrar = () => {
        setAbierto(false);
        // Que el link directo no vuelva a abrir la herramienta al recargar.
        if (HASH_SELLAR.test(window.location.hash)) {
            history.replaceState(null, '', window.location.pathname + window.location.search);
        }
    };

    return (
        <section id="toolkit" className="pt-4 md:pt-12 pb-16 md:pb-24 bg-background transition-colors duration-500 relative overflow-hidden">
            {/* Dynamic Background */}
            <div className="absolute inset-0 tech-grid opacity-10 dark:opacity-20 pointer-events-none" />
            <div className="absolute -top-24 -right-24 w-96 h-96 bg-accent/10 rounded-full blur-[120px] pointer-events-none" />
            <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-blue-600/5 rounded-full blur-[120px] pointer-events-none" />

            <div className="section-container relative z-10">
                <SellarCard onAbrir={abrirSellar} />
                <CalculadoraCard />

                <Dialog open={abierto} onOpenChange={(open) => !open && cerrar()}>
                    {/* En el celular ocupa toda la pantalla; en la computadora, ventana centrada. */}
                    <DialogContent className="max-w-5xl w-[95vw] md:w-full max-h-[90vh] overflow-y-auto overflow-x-hidden rounded-[1.5rem] md:rounded-[2rem] border-foreground/10 bg-card/95 backdrop-blur-2xl shadow-2xl p-0 max-md:inset-0 max-md:left-0 max-md:top-0 max-md:translate-x-0 max-md:translate-y-0 max-md:w-full max-md:max-w-none max-md:h-[100dvh] max-md:max-h-none max-md:rounded-none max-md:border-0 max-md:bg-card max-md:backdrop-blur-none max-md:data-[state=open]:slide-in-from-left-0 max-md:data-[state=open]:slide-in-from-top-0 max-md:data-[state=closed]:slide-out-to-left-0 max-md:data-[state=closed]:slide-out-to-top-0 max-md:data-[state=open]:zoom-in-100 max-md:data-[state=closed]:zoom-out-100">
                        {/* overflow-clip: recorta el adorno de fondo (si sobresale, scrollIntoView corre la ventana de
                            costado) sin crear otro contenedor con scroll, para que el botón fijo del informe funcione. */}
                        <div className="relative min-w-0 overflow-clip">
                            <div className="absolute -right-20 -bottom-20 w-80 h-80 bg-gradient-to-br from-emerald-500 to-teal-600 opacity-10 blur-[80px] pointer-events-none" />

                            <div className="p-5 pt-6 md:p-12 relative z-10 space-y-6 md:space-y-10">
                                <div className="space-y-3 md:space-y-4 pr-12">
                                    <div className="hidden md:inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 border border-accent/20">
                                        <span className="text-[10px] font-bold text-accent uppercase tracking-widest">Gratis · Prueba digital</span>
                                    </div>
                                    <DialogHeader className="text-left space-y-1 md:space-y-2">
                                        <DialogTitle className="text-2xl md:text-5xl font-black text-foreground font-montserrat leading-tight translate-z-0">
                                            Sellá tu prueba
                                        </DialogTitle>
                                        <DialogDescription className="text-foreground/55 text-sm md:text-xl font-medium md:italic">
                                            Sale un informe de integridad en PDF, con sello de tiempo y verificable con QR.
                                        </DialogDescription>
                                    </DialogHeader>
                                </div>
                                <Hasher modoInicial={modo} />
                            </div>
                        </div>
                    </DialogContent>
                </Dialog>
            </div>
        </section>
    );
}
