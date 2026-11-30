import React, { useState, useRef } from 'react';
import { Copy, FileText, FileDown, Upload, ShieldCheck, Loader2, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { bytesDeTexto, huella, todasLasHuellas, type Algoritmo } from '@/lib/huellas';
import { registrarInforme, type Registro } from '@/lib/registro';
import { DECLARACION_VACIA } from '@/lib/declaracion';
import { BotonesTsr, SelloOpcion, mensajeDeResultado } from './SelloOpcion';
import DeclaracionCampos from './DeclaracionCampos';

type Algorithm = Algoritmo;

export default function Hasher() {
    const [text, setText] = useState('');
    const [textAlgo, setTextAlgo] = useState<Algorithm>('SHA-256');
    const [textHash, setTextHash] = useState('');

    const [file, setFile] = useState<File | null>(null);
    const [fileAlgo, setFileAlgo] = useState<Algorithm>('SHA-256');
    const [fileHash, setFileHash] = useState('');
    const [isCalculating, setIsCalculating] = useState(false);
    const [generando, setGenerando] = useState<'text' | 'file' | null>(null);
    const [conSello, setConSello] = useState(true);
    // Último sello de cada bloque, para ofrecer el .tsr junto al PDF.
    const [sellos, setSellos] = useState<Partial<Record<'text' | 'file', { registro: Registro; base: string }>>>({});
    const [declaracion, setDeclaracion] = useState(DECLARACION_VACIA);

    const hashText = async () => {
        if (!text.trim()) {
            toast.error("Por favor, ingresá algún texto.");
            return;
        }

        try {
            setTextHash(await huella(textAlgo, bytesDeTexto(text)));
            toast.success("Hash de texto generado.");
        } catch (err) {
            console.error(err);
            toast.error("Error al generar el hash.");
        }
    };

    // Tope práctico: mantener UI fluida en navegadores móviles y evitar OOM.
    // crypto.subtle.digest mete el archivo entero en memoria + un buffer del hash.
    // 100 MB es suficiente para PDFs forenses, capturas y videos cortos.
    const MAX_FILE_BYTES = 100 * 1024 * 1024;

    const hashFile = async () => {
        if (!file) {
            toast.error("Por favor, seleccioná un archivo.");
            return;
        }

        if (file.size > MAX_FILE_BYTES) {
            toast.error(
                `Archivo demasiado grande (${(file.size / 1024 / 1024).toFixed(1)} MB). ` +
                `Máximo permitido: ${MAX_FILE_BYTES / 1024 / 1024} MB.`
            );
            return;
        }

        // Aviso para archivos grandes: la UI puede quedar pesada unos segundos
        // mientras crypto.subtle.digest procesa el ArrayBuffer.
        if (file.size > 20 * 1024 * 1024) {
            toast.message(
                `Procesando archivo de ${(file.size / 1024 / 1024).toFixed(1)} MB. ` +
                `Esto puede tardar unos segundos…`
            );
        }

        setIsCalculating(true);
        setFileHash('');

        try {
            const datos = new Uint8Array(await file.arrayBuffer());
            setFileHash(await huella(fileAlgo, datos));
            toast.success("Hash de archivo generado.");
        } catch (err) {
            console.error(err);
            toast.error("Error al procesar el archivo.");
        } finally {
            setIsCalculating(false);
        }
    };

    const copyToClipboard = (hash: string) => {
        if (!hash) return;
        navigator.clipboard.writeText(hash);
        toast.success("Copiado al portapapeles");
    };

    // Informe en PDF con la marca del estudio. Recalcula las cuatro huellas
    // (SHA-256, SHA-512, SHA-1 y MD5) y arma el PDF en el navegador; jsPDF se
    // descarga recién acá, no en la carga de la página.
    const downloadReport = async (type: 'text' | 'file') => {
        if (generando) return;
        if (type === 'file' && !file) return;
        setGenerando(type);
        try {
            const datos = type === 'text' ? bytesDeTexto(text) : new Uint8Array(await file!.arrayBuffer());
            const [huellas, { descargarInforme }] = await Promise.all([
                todasLasHuellas(datos),
                import('@/lib/informeIntegridad'),
            ]);
            const registro = conSello ? await registrarInforme(huellas['SHA-256'], type === 'text' ? 'texto' : 'archivo') : null;
            const base = await descargarInforme({
                tipo: type === 'text' ? 'texto' : 'archivo',
                nombre: type === 'file' ? file!.name : undefined,
                bytes: datos.byteLength,
                mime: type === 'file' ? file!.type : 'text/plain; charset=utf-8',
                modificado: type === 'file' ? file!.lastModified : undefined,
                texto: type === 'text' ? text : undefined,
                huellas,
                fecha: new Date(),
                registro,
                registroPedido: conSello,
                declaracion,
            });
            setSellos((prev) => ({ ...prev, [type]: registro?.sellos.length ? { registro, base } : undefined }));
            const aviso = mensajeDeResultado(registro, conSello);
            toast[aviso.tipo](aviso.texto);
        } catch (err) {
            console.error(err);
            toast.error("No pudimos generar el informe. Probá de nuevo.");
        } finally {
            setGenerando(null);
        }
    };

    return (
        <div className="w-full space-y-12">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                {/* Text Hashing Block */}
                <div className="space-y-6">
                    <div className="flex items-center gap-3 mb-2">
                        <FileText className="text-accent" size={20} />
                        <h5 className="font-bold text-lg text-foreground uppercase tracking-tight">Hashear Texto</h5>
                    </div>

                    <div className="space-y-4">
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-foreground/40 uppercase tracking-widest pl-1">Introduce el texto</label>
                            <textarea
                                value={text}
                                onChange={(e) => { setText(e.target.value); setTextHash(''); setSellos((prev) => ({ ...prev, text: undefined })); }}
                                placeholder="Pegá o escribí tu texto aquí..."
                                className="w-full h-32 bg-foreground/5 border border-foreground/10 rounded-2xl p-4 text-foreground focus:ring-2 focus:ring-accent outline-none transition-all resize-none font-mono text-sm"
                            />
                        </div>

                        <div className="flex flex-wrap items-end gap-4">
                            <div className="flex-1 min-w-[150px] space-y-2">
                                <label className="text-xs font-bold text-foreground/40 uppercase tracking-widest pl-1">Algoritmo</label>
                                <select
                                    value={textAlgo}
                                    onChange={(e) => setTextAlgo(e.target.value as Algorithm)}
                                    className="w-full bg-foreground/5 border border-foreground/10 rounded-xl p-3 text-foreground focus:ring-2 focus:ring-accent outline-none appearance-none cursor-pointer font-bold text-sm"
                                >
                                    <option value="SHA-256">SHA-256 (Recomendado)</option>
                                    <option value="SHA-512">SHA-512</option>
                                    <option value="SHA-1">SHA-1</option>
                                    <option value="MD5">MD5</option>
                                </select>
                            </div>
                            <button
                                onClick={hashText}
                                className="px-6 py-3.5 bg-accent text-white font-black rounded-xl text-xs uppercase tracking-widest hover:shadow-glow transition-all active:scale-95"
                            >
                                Generar Hash
                            </button>
                        </div>

                        {textHash && (
                            <div className="mt-6 animate-in fade-in slide-in-from-top-2 duration-300">
                                <div className="flex items-center justify-between mb-2 px-1">
                                    <span className="text-[10px] font-black text-accent uppercase tracking-widest">Resultado Hexadecimal:</span>
                                    <div className="flex flex-wrap justify-end gap-x-4 gap-y-1">
                                        <button
                                            onClick={() => copyToClipboard(textHash)}
                                            className="text-foreground/40 hover:text-accent transition-colors flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest"
                                        >
                                            <Copy size={12} /> Copiar
                                        </button>
                                        <button
                                            onClick={() => downloadReport('text')}
                                            disabled={generando !== null}
                                            className="text-accent hover:text-foreground transition-colors flex items-center gap-1 text-[10px] font-black uppercase tracking-widest disabled:opacity-60"
                                        >
                                            {generando === 'text' ? <Loader2 size={12} className="animate-spin" /> : <FileDown size={12} />} Informe PDF
                                        </button>
                                        {sellos.text && <BotonesTsr sellos={sellos.text.registro.sellos} base={sellos.text.base} />}
                                    </div>
                                </div>
                                <div className="bg-foreground/5 border border-foreground/10 rounded-2xl p-4 break-all font-mono text-sm text-foreground/80 relative">
                                    {textHash}
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* File Hashing Block */}
                <div className="space-y-6 lg:border-l border-foreground/5 lg:pl-12">
                    <div className="flex items-center gap-3 mb-2">
                        <Upload className="text-accent" size={20} />
                        <h5 className="font-bold text-lg text-foreground uppercase tracking-tight">Hashear Archivo</h5>
                    </div>

                    <div className="space-y-4">
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-foreground/40 uppercase tracking-widest pl-1">Cargar documento</label>
                            <label className={`
                                group flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-2xl cursor-pointer transition-all duration-300
                                ${file ? 'border-accent bg-accent/5' : 'border-foreground/10 h-32 hover:border-accent hover:bg-foreground/5'}
                            `}>
                                <div className="flex flex-col items-center justify-center pt-5 pb-6">
                                    {file ? (
                                        <div className="text-center px-4">
                                            <ShieldCheck className="w-8 h-8 text-accent mx-auto mb-2" />
                                            <p className="text-sm font-bold text-foreground truncate max-w-[200px]">{file.name}</p>
                                            <p className="text-[10px] text-foreground/40 uppercase font-black mt-1">Archivo Listo</p>
                                        </div>
                                    ) : (
                                        <>
                                            <Upload className="w-8 h-8 text-foreground/20 group-hover:text-accent group-hover:scale-110 transition-all mb-2" />
                                            <p className="text-xs text-foreground/40 font-bold uppercase tracking-widest">Arrastrá aquí o hacé clic</p>
                                        </>
                                    )}
                                </div>
                                <input
                                    type="file"
                                    className="hidden"
                                    onChange={(e) => { setFile(e.target.files?.[0] || null); setFileHash(''); setSellos((prev) => ({ ...prev, file: undefined })); }}
                                />
                            </label>
                        </div>

                        <div className="flex flex-wrap items-end gap-4">
                            <div className="flex-1 min-w-[150px] space-y-2">
                                <label className="text-xs font-bold text-foreground/40 uppercase tracking-widest pl-1">Algoritmo</label>
                                <select
                                    value={fileAlgo}
                                    onChange={(e) => setFileAlgo(e.target.value as Algorithm)}
                                    className="w-full bg-foreground/5 border border-foreground/10 rounded-xl p-3 text-foreground focus:ring-2 focus:ring-accent outline-none appearance-none cursor-pointer font-bold text-sm"
                                >
                                    <option value="SHA-256">SHA-256 (Máxima Seguridad)</option>
                                    <option value="SHA-512">SHA-512</option>
                                    <option value="SHA-1">SHA-1</option>
                                    <option value="MD5">MD5</option>
                                </select>
                            </div>
                            <button
                                onClick={hashFile}
                                disabled={isCalculating}
                                className="px-6 py-3.5 bg-accent text-white font-black rounded-xl text-xs uppercase tracking-widest hover:shadow-glow transition-all active:scale-95 disabled:opacity-50 flex items-center gap-2"
                            >
                                {isCalculating ? (
                                    <>
                                        <Loader2 size={14} className="animate-spin" />
                                        Calculando...
                                    </>
                                ) : "Generar Hash del Archivo"}
                            </button>
                        </div>

                        {fileHash && (
                            <div className="mt-6 animate-in fade-in slide-in-from-top-2 duration-300">
                                <div className="flex items-center justify-between mb-2 px-1">
                                    <span className="text-[10px] font-black text-accent uppercase tracking-widest">Hash del Archivo:</span>
                                    <div className="flex flex-wrap justify-end gap-x-4 gap-y-1">
                                        <button
                                            onClick={() => copyToClipboard(fileHash)}
                                            className="text-foreground/40 hover:text-accent transition-colors flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest"
                                        >
                                            <Copy size={12} /> Copiar
                                        </button>
                                        <button
                                            onClick={() => downloadReport('file')}
                                            disabled={generando !== null}
                                            className="text-accent hover:text-foreground transition-colors flex items-center gap-1 text-[10px] font-black uppercase tracking-widest disabled:opacity-60"
                                        >
                                            {generando === 'file' ? <Loader2 size={12} className="animate-spin" /> : <FileDown size={12} />} Informe PDF
                                        </button>
                                        {sellos.file && <BotonesTsr sellos={sellos.file.registro.sellos} base={sellos.file.base} />}
                                    </div>
                                </div>
                                <div className="bg-foreground/5 border border-foreground/10 rounded-2xl p-4 break-all font-mono text-sm text-foreground/80 relative">
                                    {fileHash}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="space-y-3">
                <SelloOpcion activo={conSello} onChange={setConSello} />
                <DeclaracionCampos valor={declaracion} onChange={setDeclaracion} />
            </div>

            {/* Disclaimer & Information */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-8 rounded-[2rem] bg-accent/5 border border-accent/10 flex items-start gap-6">
                    <div className="w-12 h-12 rounded-xl bg-accent/20 flex items-center justify-center text-accent shrink-0">
                        <ShieldCheck size={24} />
                    </div>
                    <div className="space-y-1">
                        <p className="text-sm font-bold text-foreground">Privacidad Garantizada</p>
                        <p className="text-xs text-foreground/50 leading-relaxed">
                            Procesamiento <strong>100% local</strong>: tus archivos y textos no viajan por internet. Si pedís sello de tiempo, sale solo la huella. Ideal para documentos confidenciales.
                        </p>
                    </div>
                </div>

                <div className="p-8 rounded-[2rem] bg-foreground/5 border border-foreground/10 flex items-start gap-6">
                    <div className="w-12 h-12 rounded-xl bg-foreground/10 flex items-center justify-center text-foreground/40 shrink-0">
                        <AlertTriangle size={24} />
                    </div>
                    <div className="space-y-1">
                        <p className="text-sm font-bold text-foreground">Uso Forense</p>
                        <p className="text-xs text-foreground/50 leading-relaxed">
                            Para que esta prueba sea invulnerable en juicio, se recomienda registrar el hash ante un Escribano o mediante un Perito Informático.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
