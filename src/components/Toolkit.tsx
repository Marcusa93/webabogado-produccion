import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, QrCode, Stamp } from 'lucide-react';
import Hasher from './Hasher';
import { MODOS, type Modo } from '@/lib/modosSellar';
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
const GUIA_PDF = '/guia-sella-tu-prueba.pdf?v=3';

// #sellar-video abre el mismo modo que #sellar-foto («Foto o video»).
const HASH_SELLAR = /^#sellar(?:-(foto|video|chat|web|archivo|texto))?$/;

/** Tarjeta principal: la herramienta, con un botón por cada cosa que se puede sellar. */
const SellarCard = ({ onAbrir }: { onAbrir: (modo: Modo) => void }) => (
    <div className="relative overflow-hidden rounded-[1.5rem] md:rounded-[2rem] bg-[#0a1929] text-white border border-white/10 shadow-xl p-6 md:p-10">
        <div className="absolute -top-24 -right-16 w-80 h-80 bg-emerald-500/15 rounded-full blur-[90px] pointer-events-none" />
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-8 lg:gap-12 items-center">
            <div>
                <div className="flex items-center gap-3 mb-6">
                    <div className="w-12 h-12 md:w-14 md:h-14 rounded-xl md:rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg">
                        <Stamp size={26} />
                    </div>
                    <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[10px] font-bold uppercase tracking-widest text-white/80">
                        Gratis · sin registrarte
                    </span>
                </div>
                <h3 className="text-3xl md:text-5xl font-black font-montserrat tracking-tight leading-none mb-3">
                    Sellá tu prueba
                </h3>
                <p className="text-xs md:text-sm font-bold uppercase tracking-widest text-emerald-300/90 mb-5">
                    Fotos, videos, chats y archivos
                </p>
                <p className="text-white/70 text-sm md:text-base leading-relaxed max-w-xl mb-7">
                    Calcula la huella digital, la sella con la hora exacta de dos certificadoras internacionales
                    (Sectigo y DigiCert) y te da un informe PDF con código QR que cualquiera puede verificar. Tu
                    archivo no se sube a internet.
                </p>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
                    <button
                        type="button"
                        onClick={() => onAbrir('foto')}
                        className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0a1929] font-black text-xs uppercase tracking-widest transition-colors"
                    >
                        Empezar <ArrowRight size={16} />
                    </button>
                    <Link
                        to="/verificar"
                        className="inline-flex items-center gap-2 text-white/70 hover:text-white text-xs font-bold uppercase tracking-widest transition-colors"
                    >
                        <QrCode size={16} /> Verificar un informe
                    </Link>
                    <a
                        href={GUIA_PDF}
                        target="_blank"
                        rel="noopener"
                        className="inline-flex items-center gap-2 text-white/70 hover:text-white text-xs font-bold uppercase tracking-widest transition-colors"
                    >
                        <BookOpen size={16} /> Guía paso a paso (PDF)
                    </a>
                </div>
            </div>

            <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-white/45 mb-3">¿Qué querés sellar?</p>
                <div className="grid grid-cols-2 gap-3">
                    {MODOS.map((m) => (
                        <button
                            key={m.id}
                            type="button"
                            onClick={() => onAbrir(m.id)}
                            className="group text-left p-4 rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 hover:border-emerald-400/50 transition-colors last:col-span-2"
                        >
                            <m.icono size={20} className="text-emerald-300 mb-3" aria-hidden="true" />
                            <span className="block font-black text-sm md:text-base leading-tight">{m.titulo}</span>
                            <span className="block text-[11px] md:text-xs text-white/50 mt-1 leading-snug">{m.detalle}</span>
                        </button>
                    ))}
                </div>
            </div>
        </div>
    </div>
);

export default function Toolkit() {
    const [abierto, setAbierto] = useState(false);
    const [modo, setModo] = useState<Modo>('foto');

    const abrirSellar = useCallback((m: Modo) => {
        setModo(m);
        setAbierto(true);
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
        <section id="toolkit" className="pt-8 md:pt-12 pb-16 md:pb-24 bg-background transition-colors duration-500 relative overflow-hidden">
            {/* Dynamic Background */}
            <div className="absolute inset-0 tech-grid opacity-10 dark:opacity-20 pointer-events-none" />
            <div className="absolute -top-24 -right-24 w-96 h-96 bg-accent/10 rounded-full blur-[120px] pointer-events-none" />
            <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-blue-600/5 rounded-full blur-[120px] pointer-events-none" />

            <div className="section-container relative z-10">
                <SellarCard onAbrir={abrirSellar} />

                <Dialog open={abierto} onOpenChange={(open) => !open && cerrar()}>
                    <DialogContent className="max-w-5xl w-[95vw] md:w-full max-h-[90vh] overflow-y-auto overflow-x-hidden rounded-[1.5rem] md:rounded-[2rem] border-foreground/10 bg-card/95 backdrop-blur-2xl shadow-2xl p-0">
                        {/* overflow-hidden: el adorno de fondo sobresale y, sin recortarlo, scrollIntoView corre la ventana de costado. */}
                        <div className="relative overflow-hidden">
                            <div className="absolute -right-20 -bottom-20 w-80 h-80 bg-gradient-to-br from-emerald-500 to-teal-600 opacity-10 blur-[80px] pointer-events-none" />

                            <div className="p-6 md:p-12 relative z-10 space-y-12">
                                <div className="space-y-4">
                                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 border border-accent/20">
                                        <span className="text-[10px] font-bold text-accent uppercase tracking-widest">Gratis · Prueba digital</span>
                                    </div>
                                    <DialogHeader className="text-left space-y-2">
                                        <DialogTitle className="text-3xl md:text-5xl font-black text-foreground font-montserrat leading-tight translate-z-0">
                                            Sellá tu prueba
                                        </DialogTitle>
                                        <DialogDescription className="text-foreground/40 text-xl font-medium italic">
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
