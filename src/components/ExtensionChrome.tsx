import { useEffect, useState } from 'react';
import { ExternalLink, Puzzle } from 'lucide-react';
import {
  clicExtension,
  EXTENSION_PUBLICADA,
  EXTENSION_URL,
  navegadorExtension,
  type NavegadorExtension,
} from '@/lib/extension';

// Aviso de la extensión «Sellá tu prueba» dentro de los modos «Página web» y
// «Chat»: lo que esos modos no alcanzan (lo que solo se ve con la sesión
// iniciada) lo resuelve la extensión. Solo aparece en la computadora y cuando
// EXTENSION_PUBLICADA está encendido (src/lib/extension.ts).

const TEXTOS = {
  web: {
    titulo: 'Lo que solo ves con tu cuenta',
    texto:
      'La extensión «Sellá tu prueba» captura la página desde tu navegador, con tu sesión iniciada (Instagram, Facebook, ' +
      'Mercado Libre, tu home banking), y la sella igual que acá.',
  },
  chat: {
    titulo: '¿Es un chat de Instagram, Facebook o Telegram?',
    texto:
      'La extensión «Sellá tu prueba» lo captura desde tu navegador, con tu sesión iniciada: sube sola por la conversación, ' +
      'saca una captura de cada pantalla y la sella igual que acá.',
  },
} as const;

/** Se calcula después de montar, para no depender del navegador al armar el HTML. */
function useNavegadorExtension(): NavegadorExtension | null {
  const [navegador, setNavegador] = useState<NavegadorExtension | null>(null);
  useEffect(() => setNavegador(navegadorExtension(navigator)), []);
  return navegador;
}

export default function AvisoExtension({ contexto }: { contexto: keyof typeof TEXTOS }) {
  const navegador = useNavegadorExtension();
  if (!EXTENSION_PUBLICADA || !navegador || navegador === 'celular') return null;
  const { titulo, texto } = TEXTOS[contexto];

  return (
    <div className="p-5 md:p-6 rounded-2xl bg-accent/5 border border-accent/20 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
      <div className="flex items-start gap-4 flex-1 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-accent/15 flex items-center justify-center text-accent shrink-0">
          <Puzzle size={20} aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-bold text-foreground">{titulo}</p>
          <p className="text-xs text-foreground/60 leading-relaxed">
            {texto}{' '}
            {navegador === 'otro' && 'Funciona en la computadora con Chrome, Edge o Brave.'}
          </p>
        </div>
      </div>
      <a
        href={EXTENSION_URL}
        target="_blank"
        rel="noopener"
        onClick={() => clicExtension(`sellar-${contexto}`)}
        className={
          navegador === 'instalable'
            ? 'shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-accent text-white font-black text-xs uppercase tracking-widest hover:shadow-glow transition-all active:scale-95'
            : 'shrink-0 inline-flex items-center gap-2 text-accent font-bold text-xs uppercase tracking-widest hover:underline'
        }
      >
        {navegador === 'instalable' ? (
          <>
            <Puzzle size={14} aria-hidden="true" /> Agregar a Chrome
          </>
        ) : (
          <>
            Ver la extensión <ExternalLink size={14} aria-hidden="true" />
          </>
        )}
      </a>
    </div>
  );
}
