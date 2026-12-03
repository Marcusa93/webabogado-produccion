import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    ArrowRight,
    BookOpen,
    CheckCircle2,
    Database,
    Fingerprint,
    KeyRound,
    QrCode,
    Search,
    ShieldCheck,
    ShieldAlert,
    Stamp,
} from 'lucide-react';
import Hasher from './Hasher';
import AntesDeTransferir from './AntesDeTransferir';
import CuentaHackeada from './CuentaHackeada';
import DatosPersonales from './DatosPersonales';
import { DATOS_PUBLICADO } from '@/lib/datosPersonales';
import { MODOS, type Modo } from '@/lib/modosSellar';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";

// /herramientas: dos herramientas, «Sellá tu prueba» (foto, chat de WhatsApp,
// página web, archivo o texto, con informe PDF, sellos de tiempo y registro) y
// «Antes de transferir, chequeá» (CBU, CVU, CUIT, alias o link), y guías rápidas.
// Links directos (para redes, QR y la guía en PDF): #sellar, #sellar-chat,
// #sellar-web, #sellar-archivo, #sellar-texto, #sellar-foto, #sellar-video, #antes-de-transferir,
// #me-hackearon y #tus-datos (este último, solo cuando la nota esté publicada o con ?vista-previa).

type Guia = {
    id: string;
    icon: typeof Stamp;
    title: string;
    subtitle: string;
    color: string;
    content: { text: string; icon: typeof Stamp }[];
    /** Botón para seguir con «Sellá tu prueba» desde la guía. */
    sellar?: string;
};

const guias: Guia[] = [
    {
        id: 'evidence',
        icon: ShieldAlert,
        title: "Preservá la evidencia",
        subtitle: "Lo más importante para tu caso",
        color: "from-blue-500 to-indigo-600",
        content: [
            { text: "No borres nada: No elimines mensajes ni bloquees al usuario inmediatamente.", icon: CheckCircle2 },
            { text: "Captura Técnica: Anotá fecha, hora y URL completa del perfil (no solo screenshot).", icon: CheckCircle2 },
            { text: "Cadena de Custodia: Usá escribanos digitales para certificar chats y evitar impugnaciones.", icon: CheckCircle2 }
        ],
        sellar: "Mientras tanto, sellá las capturas y el chat: queda constancia de la hora, certificada por terceros.",
    },
    {
        id: 'influencer',
        icon: Fingerprint,
        title: "Revisá tu contrato",
        subtitle: "Para influencers y creadores",
        color: "from-purple-500 to-pink-600",
        content: [
            { text: "Cesión de Imagen: Verificá tiempo y países donde pueden usar tu rostro.", icon: CheckCircle2 },
            { text: "Exclusividad: ¿Te prohíben marcas competidoras o todo el rubro?", icon: CheckCircle2 },
            { text: "Propiedad Intelectual: Asegurá que el contenido siga siendo tuyo tras la campaña.", icon: CheckCircle2 }
        ]
    },
];

/** Guía con capturas para mandar a clientes y colegas (public/, se rearma desde entregables/guia-informe). */
// ?v= cambia con cada versión de la guía: el PDF tiene una semana de caché.
const GUIA_PDF = '/guia-sella-tu-prueba.pdf?v=2';

// #sellar-video abre el mismo modo que #sellar-foto («Foto o video»).
const HASH_SELLAR = /^#sellar(?:-(foto|video|chat|web|archivo|texto))?$/;
const HASH_ANTES = '#antes-de-transferir';
const HASH_HACKEO = '#me-hackearon';
const HASH_DATOS = '#tus-datos';
const HASHES_HERRAMIENTAS: Record<string, string> = { [HASH_ANTES]: 'antes', [HASH_HACKEO]: 'hackeo', [HASH_DATOS]: 'datos' };

/** Herramienta secundaria: tarjeta horizontal con ícono, texto y un botón. */
const TarjetaHerramienta = ({
    icono: Icono,
    color,
    brillo,
    boton,
    titulo,
    texto,
    accion,
    onAbrir,
}: {
    icono: typeof Search;
    color: string;
    brillo: string;
    boton: string;
    titulo: string;
    texto: string;
    accion: string;
    onAbrir: () => void;
}) => (
    <div className="mt-6 relative overflow-hidden rounded-[1.5rem] md:rounded-[2rem] bg-card border border-foreground/10 shadow-soft p-6 md:p-8">
        <div className={`absolute -top-20 -right-10 w-64 h-64 ${brillo} rounded-full blur-[80px] pointer-events-none`} />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center gap-6">
            <div className={`w-12 h-12 md:w-14 md:h-14 rounded-xl md:rounded-2xl bg-gradient-to-br ${color} flex items-center justify-center text-white shadow-lg shrink-0`}>
                <Icono size={26} />
            </div>
            <div className="flex-1">
                <h3 className="text-2xl md:text-3xl font-black font-montserrat tracking-tight text-foreground">{titulo}</h3>
                <p className="text-sm md:text-base text-foreground/60 leading-relaxed mt-1">{texto}</p>
            </div>
            <button
                type="button"
                onClick={onAbrir}
                className={`inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl ${boton} font-black text-xs uppercase tracking-widest transition-colors shrink-0`}
            >
                <ArrowRight size={16} /> {accion}
            </button>
        </div>
    </div>
);

/** Segunda herramienta: chequear un dato antes de mandar plata. */
const AntesCard = ({ onAbrir }: { onAbrir: () => void }) => (
    <div className="mt-6 relative overflow-hidden rounded-[1.5rem] md:rounded-[2rem] bg-card border border-foreground/10 shadow-soft p-6 md:p-8">
        <div className="absolute -top-20 -right-10 w-64 h-64 bg-amber-500/10 rounded-full blur-[80px] pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center gap-6">
            <div className="w-12 h-12 md:w-14 md:h-14 rounded-xl md:rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white shadow-lg shrink-0">
                <ShieldCheck size={26} />
            </div>
            <div className="flex-1">
                <h3 className="text-2xl md:text-3xl font-black font-montserrat tracking-tight text-foreground">Antes de transferir, chequeá</h3>
                <p className="text-sm md:text-base text-foreground/60 leading-relaxed mt-1">
                    Pegá el CBU, CVU, CUIT, alias o link que te pasaron: te marcamos las señales de estafa. Gratis y sin guardar nada.
                </p>
            </div>
            <button
                type="button"
                onClick={onAbrir}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0a1929] font-black text-xs uppercase tracking-widest transition-colors shrink-0"
            >
                <Search size={16} /> Chequear
            </button>
        </div>
    </div>
);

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

const GuiaCard = ({ guia, onClick }: { guia: Guia, onClick: () => void }) => {
    const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
    const cardRef = useRef<HTMLButtonElement>(null);

    const handleMouseMove = (e: React.MouseEvent) => {
        if (!cardRef.current) return;
        const rect = cardRef.current.getBoundingClientRect();
        setMousePos({
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        });
    };

    return (
        <button
            ref={cardRef}
            onClick={onClick}
            onMouseMove={handleMouseMove}
            className={`group relative p-6 md:p-8 rounded-[1.5rem] md:rounded-[2rem] bg-card border border-foreground/5 dark:border-white/10 text-left transition-all duration-500 hover:shadow-xl active:scale-[0.98] overflow-hidden shadow-soft`}
        >
            {/* Spotlight Glow */}
            <div
                className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
                style={{
                    background: `radial-gradient(400px circle at ${mousePos.x}px ${mousePos.y}px, hsl(var(--accent) / 0.1), transparent 80%)`
                }}
            />

            {/* Tool Accent Static Glow */}
            <div className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-br ${guia.color} opacity-0 group-hover:opacity-10 blur-[40px] transition-opacity duration-500`} />

            <div className="relative z-10">
                <div className={`w-12 h-12 md:w-14 md:h-14 rounded-xl md:rounded-2xl bg-gradient-to-br ${guia.color} flex items-center justify-center text-white mb-6 md:mb-8 shadow-lg group-hover:scale-110 transition-transform duration-500`}>
                    <guia.icon size={guia.id === 'phishing' ? 24 : 28} className="md:w-7 md:h-7" />
                </div>

                <h3 className="text-lg md:text-xl font-black text-foreground mb-1 font-montserrat uppercase tracking-tight">{guia.title}</h3>
                <p className="text-foreground/40 dark:text-white/40 text-xs md:text-sm font-bold uppercase tracking-widest mb-6 md:mb-8">{guia.subtitle}</p>

                <div className="flex items-center gap-2 text-accent font-black text-[10px] uppercase tracking-[0.2em] group-hover:gap-4 transition-all">
                    Ver guía <ArrowRight size={14} />
                </div>
            </div>
        </button>
    );
};

export default function Toolkit() {
    // 'sellar', 'antes', 'hackeo' y 'datos' son las herramientas; el resto, el id de una guía.
    const [abierto, setAbierto] = useState<string | null>(null);
    const [modo, setModo] = useState<Modo>('foto');
    // La nota de datos personales se muestra cuando Marco valide el texto, o con ?vista-previa.
    const [conDatos, setConDatos] = useState(DATOS_PUBLICADO);
    useEffect(() => {
        if (new URLSearchParams(window.location.search).has('vista-previa')) setConDatos(true);
    }, []);

    const abrirSellar = useCallback((m: Modo) => {
        setModo(m);
        setAbierto('sellar');
    }, []);

    // Links directos: /herramientas#sellar, #sellar-chat, #antes-de-transferir, etc.
    useEffect(() => {
        const leerHash = () => {
            const hash = window.location.hash;
            const m = hash.match(HASH_SELLAR);
            if (m) abrirSellar(m[1] === 'video' ? 'foto' : ((m[1] as Modo | undefined) ?? 'foto'));
            else if (hash === HASH_DATOS && !DATOS_PUBLICADO && !new URLSearchParams(window.location.search).has('vista-previa')) return;
            else if (HASHES_HERRAMIENTAS[hash]) setAbierto(HASHES_HERRAMIENTAS[hash]);
        };
        leerHash();
        window.addEventListener('hashchange', leerHash);
        return () => window.removeEventListener('hashchange', leerHash);
    }, [abrirSellar]);

    const cerrar = () => {
        setAbierto(null);
        // Que el link directo no vuelva a abrir la herramienta al recargar.
        if (HASH_SELLAR.test(window.location.hash) || HASHES_HERRAMIENTAS[window.location.hash]) {
            history.replaceState(null, '', window.location.pathname + window.location.search);
        }
    };

    const guia = guias.find(g => g.id === abierto);

    return (
        <section id="toolkit" className="pt-8 md:pt-12 pb-16 md:pb-24 bg-background transition-colors duration-500 relative overflow-hidden">
            {/* Dynamic Background */}
            <div className="absolute inset-0 tech-grid opacity-10 dark:opacity-20 pointer-events-none" />
            <div className="absolute -top-24 -right-24 w-96 h-96 bg-accent/10 rounded-full blur-[120px] pointer-events-none" />
            <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-blue-600/5 rounded-full blur-[120px] pointer-events-none" />

            <div className="section-container relative z-10">
                <SellarCard onAbrir={abrirSellar} />
                <AntesCard onAbrir={() => setAbierto('antes')} />
                <TarjetaHerramienta
                    icono={KeyRound}
                    color="from-rose-500 to-red-600"
                    brillo="bg-rose-500/10"
                    boton="bg-rose-600 hover:bg-rose-500 text-white"
                    titulo="Me hackearon la cuenta"
                    texto="WhatsApp, Instagram, Facebook, Mercado Pago y más: qué hacer ya, cómo recuperarla con los links oficiales y cómo guardar la prueba."
                    accion="Ver qué hacer"
                    onAbrir={() => setAbierto('hackeo')}
                />
                {conDatos && (
                    <TarjetaHerramienta
                        icono={Database}
                        color="from-sky-500 to-indigo-600"
                        brillo="bg-sky-500/10"
                        boton="bg-sky-600 hover:bg-sky-500 text-white"
                        titulo="Tus datos: que te borren de esa base"
                        texto="Pedile a una empresa qué datos tuyos tiene, que los corrija o los borre, que te saque de sus listas o que deje de informar una deuda vieja."
                        accion="Armar la nota"
                        onAbrir={() => setAbierto('datos')}
                    />
                )}

                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-foreground/45 mt-12 md:mt-16 mb-5">Guías rápidas</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-6">
                    {guias.map((g) => (
                        <GuiaCard key={g.id} guia={g} onClick={() => setAbierto(g.id)} />
                    ))}
                </div>

                <Dialog open={!!abierto} onOpenChange={(open) => !open && cerrar()}>
                    <DialogContent className="max-w-5xl w-[95vw] md:w-full max-h-[90vh] overflow-y-auto overflow-x-hidden rounded-[1.5rem] md:rounded-[2rem] border-foreground/10 bg-card/95 backdrop-blur-2xl shadow-2xl p-0">
                        {/* overflow-hidden: el adorno de fondo sobresale y, sin recortarlo, scrollIntoView corre la ventana de costado. */}
                        <div className="relative overflow-hidden">
                            {/* Background Decoration */}
                            <div className={`absolute -right-20 -bottom-20 w-80 h-80 bg-gradient-to-br ${guia?.color ?? 'from-emerald-500 to-teal-600'} opacity-10 blur-[80px] pointer-events-none`} />

                            <div className="p-6 md:p-12 relative z-10">
                                {abierto === 'sellar' ? (
                                    <div className="space-y-12">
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
                                ) : abierto === 'antes' ? (
                                    <div className="space-y-10">
                                        <div className="space-y-4">
                                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20">
                                                <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 uppercase tracking-widest">Gratis · Antes de transferir</span>
                                            </div>
                                            <DialogHeader className="text-left space-y-2">
                                                <DialogTitle className="text-3xl md:text-5xl font-black text-foreground font-montserrat leading-tight">
                                                    Antes de transferir, chequeá
                                                </DialogTitle>
                                                <DialogDescription className="text-foreground/40 text-xl font-medium italic">
                                                    Pegá el CBU, CVU, CUIT, alias o link que te pasaron.
                                                </DialogDescription>
                                            </DialogHeader>
                                        </div>
                                        <AntesDeTransferir onSellar={() => abrirSellar('foto')} />
                                    </div>
                                ) : abierto === 'hackeo' ? (
                                    <div className="space-y-10">
                                        <div className="space-y-4">
                                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/20">
                                                <span className="text-[10px] font-bold text-rose-700 dark:text-rose-300 uppercase tracking-widest">Gratis · Paso a paso</span>
                                            </div>
                                            <DialogHeader className="text-left space-y-2">
                                                <DialogTitle className="text-3xl md:text-5xl font-black text-foreground font-montserrat leading-tight">
                                                    Me hackearon la cuenta
                                                </DialogTitle>
                                                <DialogDescription className="text-foreground/40 text-xl font-medium italic">
                                                    Qué hacer ya, cómo recuperarla y cómo guardar la prueba.
                                                </DialogDescription>
                                            </DialogHeader>
                                        </div>
                                        <CuentaHackeada onSellar={() => abrirSellar('foto')} />
                                    </div>
                                ) : abierto === 'datos' ? (
                                    <div className="space-y-10">
                                        <div className="space-y-4">
                                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/10 border border-sky-500/20">
                                                <span className="text-[10px] font-bold text-sky-700 dark:text-sky-300 uppercase tracking-widest">Gratis · Ley 25.326</span>
                                            </div>
                                            <DialogHeader className="text-left space-y-2">
                                                <DialogTitle className="text-3xl md:text-5xl font-black text-foreground font-montserrat leading-tight">
                                                    Tus datos personales
                                                </DialogTitle>
                                                <DialogDescription className="text-foreground/40 text-xl font-medium italic">
                                                    Pedí qué datos tuyos tienen, que los corrijan o que los borren.
                                                </DialogDescription>
                                            </DialogHeader>
                                        </div>
                                        <DatosPersonales />
                                    </div>
                                ) : (
                                    <div className="flex flex-col md:flex-row gap-8 md:gap-12 text-left">
                                        <div className="flex-1">
                                            <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full bg-foreground/5 dark:bg-white/5 border border-foreground/10 dark:border-white/10 mb-6 md:mb-8`}>
                                                <span className="text-[10px] font-bold text-foreground/40 dark:text-white/40 uppercase tracking-widest">Guía rápida</span>
                                            </div>
                                            <DialogHeader className="text-left space-y-2 mb-8">
                                                <DialogTitle className="text-3xl md:text-4xl font-black text-foreground font-montserrat leading-tight">
                                                    {guia?.title} <br />
                                                    <span className="text-foreground/30 dark:text-white/30">{guia?.subtitle}</span>
                                                </DialogTitle>
                                            </DialogHeader>
                                            <ul className="space-y-4 md:space-y-6">
                                                {guia?.content.map((item, idx) => (
                                                    <li key={idx} className="flex items-start gap-3 md:gap-4 group">
                                                        <div className={`mt-1 p-1 rounded bg-accent/10 text-accent transition-transform group-hover:scale-110 shrink-0`}>
                                                            <item.icon size={16} className="md:w-[18px] md:h-[18px]" />
                                                        </div>
                                                        <span className="text-base md:text-lg text-foreground/70 dark:text-white/70 font-medium leading-relaxed">{item.text}</span>
                                                    </li>
                                                ))}
                                            </ul>

                                            {guia?.sellar && (
                                                <div className="mt-8 p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex flex-col sm:flex-row sm:items-center gap-4">
                                                    <p className="flex-1 text-sm md:text-base text-foreground/75 leading-relaxed">{guia.sellar}</p>
                                                    <button
                                                        type="button"
                                                        onClick={() => abrirSellar('foto')}
                                                        className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-widest transition-colors shrink-0"
                                                    >
                                                        <Stamp size={16} /> Sellá tu prueba
                                                    </button>
                                                </div>
                                            )}

                                            {/* Mobile CTA (visible only on small screens) */}
                                            <div className="mt-6 pt-6 border-t border-foreground/5 md:hidden">
                                                <a
                                                    href="#contacto"
                                                    onClick={cerrar}
                                                    className="flex items-center justify-center gap-3 w-full py-4 bg-accent text-white font-black rounded-xl text-xs uppercase tracking-widest shadow-glow"
                                                >
                                                    <ShieldAlert size={18} />
                                                    <span>Hablar con Marco</span>
                                                </a>
                                            </div>
                                        </div>

                                        {/* Desktop Sidebar */}
                                        <div className="hidden md:flex flex-col justify-center items-center p-12 rounded-[2rem] bg-foreground/5 dark:bg-white/5 border border-foreground/5 dark:border-white/5 max-w-[300px] text-center">
                                            <div className="w-16 h-16 rounded-full bg-accent/20 flex items-center justify-center text-accent mb-6">
                                                <ShieldAlert size={32} />
                                            </div>
                                            <h5 className="font-bold text-foreground mb-3 text-lg">¿Necesitás acción legal?</h5>
                                            <p className="text-sm text-foreground/40 dark:text-white/40 mb-8">Si ya ocurrió el incidente, la rapidez es vital para asegurar la prueba.</p>
                                            <a
                                                href="#contacto"
                                                onClick={cerrar}
                                                className="w-full py-4 bg-accent text-white font-black rounded-xl text-xs uppercase tracking-widest hover:shadow-glow transition-all"
                                            >
                                                Hablar con Marco
                                            </a>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </DialogContent>
                </Dialog>
            </div>
        </section>
    );
}
