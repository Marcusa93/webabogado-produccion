import { useCallback, useEffect, useRef, useState } from 'react';

// Grabadora de la recepción (/contanos-tu-caso): graba hasta el tope, corta sola y suelta el micrófono al terminar.

export const MAX_SEGUNDOS = 180;
const FORMATOS = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'];

function motivo(e: unknown): string {
  const n = e instanceof DOMException ? e.name : '';
  if (n === 'NotAllowedError') return 'No tenemos permiso para usar el micrófono. Habilitalo en el navegador o contalo por escrito.';
  if (n === 'NotFoundError') return 'No encontramos un micrófono en este equipo. Contalo por escrito.';
  return 'No pudimos abrir el micrófono. Contalo por escrito.';
}

export function useGrabadora(alTerminar: (audio: Blob) => void, alFallar: (mensaje: string) => void) {
  const [disponible, setDisponible] = useState(false);
  const [estado, setEstado] = useState<'quieta' | 'pidiendo' | 'grabando'>('quieta');
  const [segundos, setSegundos] = useState(0);
  const grabador = useRef<MediaRecorder | null>(null);
  const cancelada = useRef(false);
  const montada = useRef(true);
  const intento = useRef(0); // si se cancela mientras el navegador pide permiso, la respuesta que llegue tarde no graba
  const avisos = useRef({ alTerminar, alFallar });
  avisos.current = { alTerminar, alFallar };

  // Recién en el navegador: el HTML pre-renderizado sale sin el botón.
  useEffect(() => {
    montada.current = true;
    setDisponible(typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia);
    return () => {
      montada.current = false;
      cancelada.current = true;
      if (grabador.current?.state === 'recording') grabador.current.stop();
    };
  }, []);

  const cortar = useCallback(() => {
    if (grabador.current?.state === 'recording') grabador.current.stop();
  }, []);

  useEffect(() => {
    if (estado !== 'grabando') return;
    const desde = Date.now();
    const t = setInterval(() => {
      const s = Math.floor((Date.now() - desde) / 1000);
      setSegundos(s);
      if (s >= MAX_SEGUNDOS) cortar();
    }, 250);
    return () => clearInterval(t);
  }, [estado, cortar]);

  const grabar = useCallback(async () => {
    setEstado('pidiendo');
    setSegundos(0);
    cancelada.current = false;
    const mio = ++intento.current;
    let microfono: MediaStream | null = null;
    const soltar = () => microfono?.getTracks().forEach((p) => p.stop());
    try {
      microfono = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      if (!montada.current || mio !== intento.current) return soltar();
      const mimeType = FORMATOS.find((f) => MediaRecorder.isTypeSupported(f));
      const g = new MediaRecorder(microfono, { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: 48_000 });
      const partes: Blob[] = [];
      g.ondataavailable = (e) => { if (e.data.size) partes.push(e.data); };
      g.onstop = () => {
        soltar();
        grabador.current = null;
        if (!montada.current) return;
        setEstado('quieta');
        if (!cancelada.current) avisos.current.alTerminar(new Blob(partes, { type: g.mimeType || mimeType || 'audio/webm' }));
      };
      grabador.current = g;
      g.start(1000);
      setEstado('grabando');
    } catch (e) {
      soltar();
      if (!montada.current || mio !== intento.current) return;
      setEstado('quieta');
      avisos.current.alFallar(motivo(e));
    }
  }, []);

  const cancelar = useCallback(() => {
    cancelada.current = true;
    if (grabador.current) return cortar();
    intento.current++;
    setEstado('quieta');
  }, [cortar]);

  return { disponible, estado, segundos, grabar, cortar, cancelar };
}
