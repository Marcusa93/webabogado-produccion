import { Linkedin, Instagram, Mail, MessageCircle, ArrowUp, MapPin, Star } from 'lucide-react';
import { OFICINA } from '@/data/estudio';
import { Link } from 'react-router-dom';
import logo from '@/assets/logo-white.svg';
import { trackSocialClick, trackWhatsAppClick, trackEmailClick } from '@/lib/analytics';
import { useWhatsappHref } from '@/lib/whatsapp';
import { areas, areaPath } from '@/data/areas';
import { openConsentPreferences } from '@/lib/consent';

const socialLinks = [
  { icon: Linkedin, href: 'https://ar.linkedin.com/in/marcorossi9', label: 'LinkedIn' },
  { icon: Instagram, href: 'https://www.instagram.com/marquitorossi/', label: 'Instagram' },
  { icon: Mail, href: 'mailto:estudio@marcorossi.com.ar', label: 'Email' },
  { icon: MessageCircle, href: '', label: 'WhatsApp' },
];

export default function Footer() {
  const currentYear = new Date().getFullYear();
  // El de WhatsApp lleva el mensaje de la página donde está la persona.
  const whatsappHref = useWhatsappHref();

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSocialClick = (platform: string) => {
    if (platform === 'WhatsApp') {
      trackWhatsAppClick('footer');
    } else if (platform === 'Email') {
      trackEmailClick('footer');
    } else {
      trackSocialClick(platform.toLowerCase(), 'footer');
    }
  };

  return (
    <footer className="relative bg-[#020617] text-white overflow-hidden">
      <div className="section-container pt-16 pb-10 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-12 lg:gap-16 mb-20">
          {/* Brand Info */}
          <div className="lg:col-span-4 flex flex-col items-center md:items-start text-center md:text-left">
            <img src={logo} alt="Marco Rossi" className="h-12 w-auto mb-8 opacity-90 brightness-0 invert" />
            <p className="text-white/60 text-lg leading-relaxed max-w-sm mb-10 font-medium">
              Estrategia legal para la era digital. <br />
              Experiencia judicial, visión tecnológica.
            </p>
            <div className="flex gap-4">
              {socialLinks.map((social) => (
                <a
                  key={social.label}
                  href={social.label === 'WhatsApp' ? whatsappHref : social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => handleSocialClick(social.label)}
                  className="w-10 h-10 flex items-center justify-center rounded-full bg-white/5 hover:bg-white/20 text-white transition-all duration-300 border border-white/5"
                  aria-label={social.label}
                >
                  <social.icon size={18} />
                </a>
              ))}
            </div>
          </div>

          <div className="lg:col-span-4 flex flex-col items-center md:items-start">
            <h2 className="text-xs font-black text-white/60 uppercase tracking-[0.2em] mb-8">Áreas de práctica</h2>
            <ul className="flex flex-col items-center md:items-start gap-3">
              {areas.map((area) => (
                <li key={area.slug}>
                  <Link
                    to={areaPath(area.slug)}
                    className="text-white/70 hover:text-white transition-colors text-base font-bold"
                  >
                    {area.title}
                  </Link>
                </li>
              ))}
              {/* Siempre: además de las escritas a mano, están las guías de MR System (se publican sin build). */}
              <li className="mt-2">
                <Link to="/guias" className="text-accent hover:text-white transition-colors text-base font-bold">
                  Guías prácticas →
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact Info */}
          <div className="lg:col-span-4 flex flex-col items-center md:items-start text-center md:text-left">
            <h2 className="text-xs font-black text-white/60 uppercase tracking-[0.2em] mb-8">Oficina</h2>
            <address className="not-italic mb-8">
              <p className="text-white/85 text-lg font-bold leading-snug">
                {OFICINA.calle}, {OFICINA.unidad}
              </p>
              <p className="text-white/70 text-sm mb-3">
                {OFICINA.ciudad}, {OFICINA.provincia}
              </p>
              <p className="text-white/70 text-sm">{OFICINA.horario}</p>
              <p className="text-white/70 text-sm mb-3">{OFICINA.condicion} · también atendemos online</p>
              <a
                href={OFICINA.comoLlegarUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-bold text-white/85 hover:text-white underline decoration-white/30 hover:decoration-white underline-offset-4 transition-colors"
              >
                <MapPin size={14} aria-hidden="true" />
                Cómo llegar
              </a>
              <Link
                to="/opinar?desde=web"
                className="mt-2 flex items-center justify-center md:justify-start gap-1.5 text-sm font-bold text-white/85 hover:text-white underline decoration-white/30 hover:decoration-white underline-offset-4 transition-colors"
              >
                <Star size={14} aria-hidden="true" />
                ¿Te atendimos? Dejanos tu opinión
              </Link>
            </address>

            <a href="mailto:estudio@marcorossi.com.ar" className="text-accent hover:text-white transition-colors font-bold text-lg underline decoration-accent/30 hover:decoration-white/50 underline-offset-4">
              estudio@marcorossi.com.ar
            </a>
          </div>
        </div>

        {/* Divider Line */}
        <div className="border-t border-white/10 pt-8 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex flex-col md:flex-row items-center gap-3 md:gap-6 text-center md:text-left">
            {/* El año del build puede no ser el de hoy: React lo corrige sin avisar al hidratar. */}
            <p className="text-white/60 text-[11px] font-bold uppercase tracking-widest" suppressHydrationWarning>
              © {currentYear} Marco Rossi. Todos los derechos reservados.
            </p>
            <Link
              to="/privacidad"
              className="text-white/70 hover:text-white text-[11px] font-bold uppercase tracking-widest transition-colors underline-offset-4 hover:underline"
            >
              Política de privacidad
            </Link>
            <button
              type="button"
              onClick={openConsentPreferences}
              className="text-white/70 hover:text-white text-[11px] font-bold uppercase tracking-widest transition-colors underline-offset-4 hover:underline"
            >
              Preferencias de cookies
            </button>
          </div>
          <button
            onClick={scrollToTop}
            className="group flex items-center gap-2 text-white/60 hover:text-white transition-colors"
          >
            <span className="text-[11px] font-bold uppercase tracking-widest">Volver arriba</span>
            <div className="w-8 h-8 rounded-full border border-white/10 flex items-center justify-center group-hover:border-white/50 transition-colors">
              <ArrowUp size={14} />
            </div>
          </button>
        </div>
      </div>
    </footer>
  );
}
