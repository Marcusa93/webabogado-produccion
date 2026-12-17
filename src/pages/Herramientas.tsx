import { useEffect } from 'react';
import { Wrench } from 'lucide-react';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import Toolkit from '@/components/Toolkit';
import VideoExtension from '@/components/VideoExtension';
import { GuiasHerramientas, PreguntasSellar } from '@/components/PreguntasSellar';
import StaggeredTitle from '@/components/StaggeredTitle';
import { pagesMeta } from '@/data/seo';
import { PedirOpinion } from '@/components/Opiniones';

const { title: PAGE_TITLE, description: PAGE_DESCRIPTION } = pagesMeta.herramientas;

export default function Herramientas() {
  useEffect(() => {
    // Al llegar desde una guía (/herramientas#sellar-chat) la página quedaba a la altura en que se leía la guía.
    window.scrollTo(0, 0);
    const previousTitle = document.title;
    document.title = PAGE_TITLE;

    let metaDescription = document.querySelector('meta[name="description"]');
    let createdMeta = false;
    if (!metaDescription) {
      metaDescription = document.createElement('meta');
      metaDescription.setAttribute('name', 'description');
      document.head.appendChild(metaDescription);
      createdMeta = true;
    }
    const previousDescription = metaDescription.getAttribute('content') || '';
    metaDescription.setAttribute('content', PAGE_DESCRIPTION);

    return () => {
      document.title = previousTitle;
      if (createdMeta) {
        metaDescription.parentNode?.removeChild(metaDescription);
      } else if (previousDescription) {
        metaDescription.setAttribute('content', previousDescription);
      }
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navigation />

      <main className="flex-1 pt-24 md:pt-32">
        {/* Cabecera corta en el celular: que la herramienta se vea sin bajar. */}
        <header className="section-container pb-0 md:pb-4">
          <div className="max-w-3xl">
            <div className="hidden md:inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 border border-accent/20 mb-6">
              <Wrench size={12} className="text-accent" />
              <span className="text-[10px] font-bold tracking-[0.2em] text-accent uppercase font-montserrat">
                Recursos para clientes
              </span>
            </div>

            <StaggeredTitle
              as="h1"
              text="Herramientas tácticas para protegerte hoy."
              highlightWords={['Herramientas', 'tácticas']}
              animar={false}
              className="text-2xl md:text-5xl lg:text-6xl font-black text-foreground mb-2 md:mb-6 font-montserrat justify-start leading-tight"
            />

            <p className="hidden md:block text-base md:text-lg text-foreground/70 leading-relaxed font-medium max-w-2xl">
              Utilidades de uso inmediato que cualquiera puede aplicar antes de llamar al
              estudio: «Sellá tu prueba», para fotos, videos, chats de WhatsApp, páginas web y archivos,
              con sello de tiempo de terceros e informe PDF verificable, y la calculadora de indemnización
              por despido.
            </p>
          </div>
        </header>

        {/* Reuse the existing Toolkit component which already has the full grid + dialogs */}
        <Toolkit />
        <VideoExtension />
        <PreguntasSellar />
        <GuiasHerramientas />
        <PedirOpinion desde="herramientas" />
      </main>

      <Footer />
    </div>
  );
}
