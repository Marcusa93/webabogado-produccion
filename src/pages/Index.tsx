import Navigation from '@/components/Navigation';
import Hero from '@/components/Hero';
import TrustStrip from '@/components/TrustStrip';
import QueHago from '@/components/QueHago';
import CasosEnMedios from '@/components/CasosEnMedios';
import QuienesSomos from '@/components/QuienesSomos';
import Contacto from '@/components/Contacto';
import Footer from '@/components/Footer';

export default function Index() {
  return (
    <div className="min-h-screen">
      <Navigation />
      <main>
        <Hero />
        <TrustStrip />
        <QueHago />
        <QuienesSomos />
        <CasosEnMedios />
        <Contacto />
      </main>
      <Footer />
    </div>
  );
}
