import React, { useState, useRef } from 'react';
import { ShieldAlert, Fingerprint, Search, CheckCircle2, AlertTriangle, ArrowRight, Hash, MessageCircle } from 'lucide-react';
import StaggeredTitle from './StaggeredTitle';
import Hasher from './Hasher';
import InformeChat from './InformeChat';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";

const tools = [
    {
        id: 'hasher',
        icon: Hash,
        title: "Hasheador Online",
        subtitle: "Integridad de Datos",
        color: "from-emerald-500 to-teal-600",
        isHasher: true
    },
    {
        id: 'chat',
        icon: MessageCircle,
        title: "Chat de WhatsApp",
        subtitle: "Informe de Integridad",
        color: "from-green-500 to-emerald-600",
        isChat: true
    },
    {
        id: 'evidence',
        icon: ShieldAlert,
        title: "Preservación SOS",
        subtitle: "Evidencia Digital",
        color: "from-blue-500 to-indigo-600",
        content: [
            { text: "No borres nada: No elimines mensajes ni bloquees al usuario inmediatamente.", icon: CheckCircle2 },
            { text: "Captura Técnica: Anotá fecha, hora y URL completa del perfil (no solo screenshot).", icon: CheckCircle2 },
            { text: "Cadena de Custodia: Usá escribanos digitales para certificar chats y evitar impugnaciones.", icon: CheckCircle2 }
        ]
    },
    {
        id: 'influencer',
        icon: Fingerprint,
        title: "Check Influencer",
        subtitle: "Contratos de Imagen",
        color: "from-purple-500 to-pink-600",
        content: [
            { text: "Cesión de Imagen: Verificá tiempo y países donde pueden usar tu rostro.", icon: CheckCircle2 },
            { text: "Exclusividad: ¿Te prohíben marcas competidoras o todo el rubro?", icon: CheckCircle2 },
            { text: "Propiedad Intelectual: Asegurá que el contenido siga siendo tuyo tras la campaña.", icon: CheckCircle2 }
        ]
    },
    {
        id: 'phishing',
        icon: Search,
        title: "Scam Detector",
        subtitle: "Detección de Phishing",
        color: "from-amber-500 to-orange-600",
        content: [
            { text: "Remitente: Verificá si el mail termina en @banco.com.ar o en dominios genéricos.", icon: AlertTriangle },
            { text: "Urgencia Artificial: Desconfiá de avisos de bloqueo que te piden acción inmediata.", icon: AlertTriangle },
            { text: "Links Directos: Nunca pongas claves tras un link de SMS. Usá siempre la App oficial.", icon: AlertTriangle }
        ]
    },
];

const ToolCard = ({ tool, onClick }: { tool: any, onClick: () => void }) => {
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
            <div className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-br ${tool.color} opacity-0 group-hover:opacity-10 blur-[40px] transition-opacity duration-500`} />

            <div className="relative z-10">
                <div className={`w-12 h-12 md:w-14 md:h-14 rounded-xl md:rounded-2xl bg-gradient-to-br ${tool.color} flex items-center justify-center text-white mb-6 md:mb-8 shadow-lg group-hover:scale-110 transition-transform duration-500`}>
                    <tool.icon size={tool.id === 'phishing' ? 24 : 28} className="md:w-7 md:h-7" />
                </div>

                <h3 className="text-lg md:text-xl font-black text-foreground mb-1 font-montserrat uppercase tracking-tight">{tool.title}</h3>
                <p className="text-foreground/40 dark:text-white/40 text-xs md:text-sm font-bold uppercase tracking-widest mb-6 md:mb-8">{tool.subtitle}</p>

                <div className="flex items-center gap-2 text-accent font-black text-[10px] uppercase tracking-[0.2em] group-hover:gap-4 transition-all">
                    {tool.isHasher || tool.isChat ? 'Abrir Herramienta' : 'Ver Instrucciones'} <ArrowRight size={14} />
                </div>
            </div>
        </button>
    );
};

export default function Toolkit() {
    const [activeToolId, setActiveToolId] = useState<string | null>(null);

    const activeTool = tools.find(t => t.id === activeToolId);

    return (
        <section id="toolkit" className="py-16 md:py-24 bg-background transition-colors duration-500 relative overflow-hidden">
            {/* Dynamic Background */}
            <div className="absolute inset-0 tech-grid opacity-10 dark:opacity-20 pointer-events-none" />
            <div className="absolute -top-24 -right-24 w-96 h-96 bg-accent/10 rounded-full blur-[120px] pointer-events-none" />
            <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-blue-600/5 rounded-full blur-[120px] pointer-events-none" />

            <div className="section-container relative z-10">
                <div className="max-w-4xl mb-12 md:mb-16">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/5 dark:bg-accent/10 border border-accent/10 dark:border-accent/20 mb-6">
                        <span className="text-[10px] font-bold tracking-widest text-accent uppercase font-montserrat">Recursos Útiles</span>
                    </div>
                    <StaggeredTitle
                        text="Kit de herramientas útiles para nuestros clientes."
                        highlightWords={['herramientas', 'útiles']}
                        className="text-3xl md:text-5xl lg:text-6xl font-black text-foreground mb-6 font-montserrat justify-start leading-tight"
                    />
                    <p className="text-foreground/60 dark:text-white/50 text-base md:text-xl max-w-2xl font-medium leading-relaxed">
                        Herramientas tácticas de uso inmediato para proteger tu identidad y patrimonio en entornos digitales.
                    </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 md:gap-6">
                    {tools.map((tool) => (
                        <ToolCard
                            key={tool.id}
                            tool={tool}
                            onClick={() => setActiveToolId(tool.id)}
                        />
                    ))}
                </div>

                {/* Dialog for Tool Content */}
                <Dialog open={!!activeToolId} onOpenChange={(open) => !open && setActiveToolId(null)}>
                    <DialogContent className="max-w-5xl w-[95vw] md:w-full max-h-[90vh] overflow-y-auto overflow-x-hidden rounded-[1.5rem] md:rounded-[2rem] border-foreground/10 bg-card/95 backdrop-blur-2xl shadow-2xl p-0">
                        <div className="relative">
                            {/* Background Decoration */}
                            <div className={`absolute -right-20 -bottom-20 w-80 h-80 bg-gradient-to-br ${activeTool?.color} opacity-10 blur-[80px] pointer-events-none`} />

                            <div className="p-6 md:p-12 relative z-10">
                                {activeTool?.isHasher || activeTool?.isChat ? (
                                    <div className="space-y-12">
                                        <div className="space-y-4">
                                            <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 border border-accent/20`}>
                                                <span className="text-[10px] font-bold text-accent uppercase tracking-widest">{activeTool?.isChat ? 'Prueba digital · Marco Rossi' : 'Utilidad Criptográfica de Marco Rossi'}</span>
                                            </div>
                                            <DialogHeader className="text-left space-y-2">
                                                <DialogTitle className="text-3xl md:text-5xl font-black text-foreground font-montserrat leading-tight translate-z-0">
                                                    {activeTool?.isChat ? 'Informe de chat de WhatsApp' : 'Hasheador Online'}
                                                </DialogTitle>
                                                <DialogDescription className="text-foreground/40 text-xl font-medium italic">
                                                    {activeTool?.isChat
                                                        ? 'Tu chat no sale de tu dispositivo'
                                                        : 'Privacidad 100% Client-Side'}
                                                </DialogDescription>
                                            </DialogHeader>
                                        </div>
                                        {activeTool?.isChat ? <InformeChat /> : <Hasher />}
                                    </div>
                                ) : (
                                    <div className="flex flex-col md:flex-row gap-8 md:gap-12 text-left">
                                        <div className="flex-1">
                                            <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full bg-foreground/5 dark:bg-white/5 border border-foreground/10 dark:border-white/10 mb-6 md:mb-8`}>
                                                <span className="text-[10px] font-bold text-foreground/40 dark:text-white/40 uppercase tracking-widest">Protocolo Activo</span>
                                            </div>
                                            <DialogHeader className="text-left space-y-2 mb-8">
                                                <DialogTitle className="text-3xl md:text-4xl font-black text-foreground font-montserrat leading-tight">
                                                    {activeTool?.title} <br />
                                                    <span className="text-foreground/30 dark:text-white/30">{activeTool?.subtitle}</span>
                                                </DialogTitle>
                                            </DialogHeader>
                                            <ul className="space-y-4 md:space-y-6">
                                                {activeTool?.content?.map((item: any, idx: number) => (
                                                    <li key={idx} className="flex items-start gap-3 md:gap-4 group">
                                                        <div className={`mt-1 p-1 rounded bg-accent/10 text-accent transition-transform group-hover:scale-110 shrink-0`}>
                                                            <item.icon size={16} className="md:w-[18px] md:h-[18px]" />
                                                        </div>
                                                        <span className="text-base md:text-lg text-foreground/70 dark:text-white/70 font-medium leading-relaxed">{item.text}</span>
                                                    </li>
                                                ))}
                                            </ul>

                                            {/* Mobile CTA (visible only on small screens) */}
                                            <div className="mt-6 pt-6 border-t border-foreground/5 md:hidden">
                                                <a
                                                    href="#contacto"
                                                    onClick={() => setActiveToolId(null)}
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
                                                onClick={() => setActiveToolId(null)}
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

