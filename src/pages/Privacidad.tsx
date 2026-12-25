import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Shield, Mail, ArrowLeft } from 'lucide-react';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import StaggeredTitle from '@/components/StaggeredTitle';
import { pagesMeta } from '@/data/seo';
import { openConsentPreferences } from '@/lib/consent';

const { title: PAGE_TITLE, description: PAGE_DESCRIPTION } = pagesMeta.privacidad;

const LAST_UPDATED = '25 de diciembre de 2026';

export default function Privacidad() {
  useEffect(() => {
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

      <main className="flex-1 pt-32 pb-16">
        <div className="section-container max-w-3xl">
          {/* Header */}
          <header className="mb-12 md:mb-16">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-sm font-bold text-foreground/60 hover:text-accent transition-colors mb-6"
            >
              <ArrowLeft size={16} />
              Volver al inicio
            </Link>

            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-foreground/5 border border-foreground/10 mb-6">
              <Shield size={12} className="text-accent" />
              <span className="text-[10px] font-bold tracking-[0.2em] text-accent uppercase font-montserrat">
                Datos personales
              </span>
            </div>

            <StaggeredTitle
              as="h1"
              text="Política de Privacidad."
              highlightWords={['Privacidad.']}
              className="text-3xl md:text-5xl font-black text-foreground mb-4 font-montserrat justify-start leading-tight"
            />

            <p className="text-sm text-foreground/50 font-medium">
              Última actualización: {LAST_UPDATED}
            </p>
          </header>

          {/* Body */}
          <article className="prose-content space-y-10 text-foreground/80 leading-relaxed">
            <Section title="1. Quiénes somos" number="01">
              <p>
                Esta política aplica al sitio web <strong>marcorossi.com.ar</strong> (en
                adelante, "el Sitio"), operado por el <strong>Estudio Dr. Marco Rossi</strong>{' '}
                (en adelante, "el Estudio"), con domicilio profesional en San Miguel de Tucumán,
                Provincia de Tucumán, República Argentina.
              </p>
              <p>
                Para cualquier consulta relacionada con esta política o con el tratamiento de
                tus datos personales, podés escribirnos a{' '}
                <a
                  href="mailto:estudio@marcorossi.com.ar"
                  className="text-accent font-bold hover:underline"
                >
                  estudio@marcorossi.com.ar
                </a>
                .
              </p>
            </Section>

            <Section title="2. Marco normativo" number="02">
              <p>
                El tratamiento de datos personales se rige por la <strong>Ley N° 25.326 de
                Protección de Datos Personales</strong> y su decreto reglamentario, así como
                por las disposiciones complementarias dictadas por la <strong>Agencia de Acceso
                a la Información Pública (AAIP)</strong>, autoridad de aplicación en la
                República Argentina.
              </p>
            </Section>

            <Section title="3. Qué datos recolectamos" number="03">
              <p>El Sitio puede recolectar los siguientes datos personales:</p>
              <ul className="list-disc pl-6 space-y-2">
                <li>
                  <strong>Formulario de contacto</strong>: nombre, dirección de email,
                  teléfono (opcional) y el contenido de tu mensaje.
                </li>
                <li>
                  <strong>«Contanos tu caso»</strong>: nombre, WhatsApp, lo que nos cuentes por escrito y, si elegís
                  grabarlo, el audio y su transcripción. Tu mensaje se guarda a medida que lo enviás, aunque no
                  termines la conversación.
                </li>
                <li>
                  <strong>Reservas de turnos</strong> (vía Cal.com): nombre, email, motivo de
                  consulta, urgencia y eventualmente links a documentos que vos decidas
                  compartir voluntariamente.
                </li>
                <li>
                  <strong>Datos de navegación</strong>, solo si aceptás las cookies de
                  analítica: páginas visitadas, tiempo en el sitio, dispositivo y país
                  aproximado (Google Analytics), y mapas de calor y grabaciones de cómo se
                  navega el Sitio, como clics y desplazamientos (Microsoft Clarity). No se usan
                  para identificarte.
                </li>
                <li>
                  <strong>Origen de la consulta</strong>: junto con tu mensaje o tu reserva
                  registramos desde qué sitio llegaste (por ejemplo, Google o Instagram) y la
                  página del Sitio por la que entraste, para saber qué canales sirven. No usa
                  cookies y solo viaja con la consulta que vos decidís enviar.
                </li>
                <li>
                  <strong>Dirección IP</strong>: utilizada exclusivamente, en forma transitoria
                  y en memoria del servidor, para limitar abusos del formulario de contacto.
                  No se almacena de manera persistente, y los registros de acceso del servidor
                  se guardan sin IP.
                </li>
              </ul>
              <p className="text-sm text-foreground/60 italic">
                No solicitamos datos sensibles (salud, religión, ideología política, vida
                sexual, antecedentes penales). Si por la naturaleza de tu consulta necesitás
                compartir información de ese tipo, te recomendamos hacerlo recién en el
                diagnóstico inicial, bajo secreto profesional.
              </p>
            </Section>

            <Section title="4. Para qué usamos tus datos" number="04">
              <ul className="list-disc pl-6 space-y-2">
                <li>Responder tu consulta y mantener comunicación contigo.</li>
                <li>Coordinar y confirmar turnos de consulta.</li>
                <li>
                  Cumplir con las obligaciones contractuales y profesionales que surjan si nos
                  contratás como representación legal.
                </li>
                <li>
                  Mejorar el Sitio en base a estadísticas de uso (Google Analytics y Microsoft
                  Clarity), solo si aceptaste las cookies de analítica.
                </li>
                <li>Prevenir abusos del formulario (rate limiting).</li>
              </ul>
              <p>
                <strong>No usamos tus datos para marketing</strong> sin tu consentimiento
                explícito y previo.
              </p>
            </Section>

            <Section title="5. Con quién compartimos los datos" number="05">
              <p>
                Para hacer funcionar el Sitio dependemos de proveedores de servicios externos.
                Cada uno tiene su propia política de privacidad y cumple con estándares
                internacionales de protección de datos:
              </p>
              <ul className="list-disc pl-6 space-y-2">
                <li>
                  <strong>Hostinger</strong> (servidor en Estados Unidos) — servidor privado
                  donde se aloja el Sitio y donde se procesan el formulario de contacto y los
                  avisos de turnos.
                </li>
                <li>
                  <strong>Resend</strong> (Estados Unidos) — entrega de emails: respuestas al
                  formulario de contacto, confirmaciones y recordatorios de turnos, y los informes de «Sellá tu prueba»
                  que pidas por mail.
                </li>
                <li>
                  <strong>Cal.com</strong> (Estados Unidos) — gestión de turnos y calendario.
                  Recibe tu nombre, tu email y las respuestas que completes al reservar.
                </li>
                <li>
                  <strong>Google Workspace</strong> (Estados Unidos) — recepción de emails y
                  calendario del Estudio.
                </li>
                <li>
                  <strong>Supabase</strong> (Estados Unidos) — base de datos del sistema de
                  gestión interno del Estudio, donde se registran las consultas y los turnos
                  recibidos por el Sitio (nombre, email, teléfono, mensaje, datos del turno y
                  respuestas de la reserva). Solo accede el equipo del Estudio.
                </li>
                <li>
                  <strong>Servicios de inteligencia artificial</strong> (Estados Unidos) — en «Contanos tu caso», Groq
                  (u OpenAI, como respaldo) pasa el audio a texto, y OpenRouter, con el modelo que elige el Estudio,
                  redacta las preguntas y ordena lo que contaste. No les mandamos el número que dejás.
                </li>
                <li>
                  <strong>Google Tag Manager</strong> (Estados Unidos) — carga las herramientas
                  de analítica. Solo se activa si aceptás las cookies de analítica.
                </li>
                <li>
                  <strong>Google Analytics</strong> (Estados Unidos) — estadísticas de uso.
                  Solo se activa si aceptás las cookies de analítica.
                </li>
                <li>
                  <strong>Microsoft Clarity</strong> (Estados Unidos) — mapas de calor y
                  grabaciones de navegación para mejorar el Sitio. Enmascara el texto que
                  escribís en los formularios. Solo se activa si aceptás las cookies de
                  analítica.
                </li>
                <li>
                  <strong>Telegram</strong> (Reino Unido / Emiratos Árabes Unidos) —
                  notificaciones internas privadas para el Estudio sobre nuevas consultas y
                  turnos (nombre, email, datos del turno y respuestas de la reserva). Solo el
                  Estudio accede al chat.
                </li>
              </ul>
              <p>
                <strong>No vendemos ni cedemos</strong> tus datos personales a terceros con
                fines comerciales. Solo podemos divulgarlos cuando sea exigido por una orden
                judicial, requerimiento de autoridad competente, o para proteger derechos del
                Estudio en un proceso legítimo.
              </p>
            </Section>

            <Section title="6. Tiempo de retención" number="06">
              <ul className="list-disc pl-6 space-y-2">
                <li>
                  <strong>Mensajes del formulario</strong>: permanecen en la bandeja de entrada
                  del Estudio según la política de retención de Google Workspace.
                </li>
                <li>
                  <strong>Reservas de Cal.com</strong>: según la política de retención de
                  Cal.com (consultable en su sitio).
                </li>
                <li>
                  <strong>Consultas registradas en el sistema de gestión del Estudio</strong>:
                  mientras sean necesarias para atender tu consulta y, si nos contratás, durante
                  la relación profesional y los plazos legales de conservación aplicables. Podés
                  pedir su supresión ejerciendo los derechos de la sección 7.
                </li>
                <li>
                  <strong>Audios de «Contanos tu caso»</strong>: 30 días si no pasás a ser cliente del Estudio; los que
                  grabás y no enviás, hasta 24 horas. La transcripción sigue la regla de las consultas.
                </li>
                <li>
                  <strong>Datos de Google Analytics</strong>: 26 meses (configuración por
                  defecto).
                </li>
                <li>
                  <strong>Datos de Microsoft Clarity</strong>: según la política de retención
                  de Microsoft Clarity.
                </li>
                <li>
                  <strong>Dirección IP</strong>: solo en memoria volátil del servidor, durante
                  el rate limiting (60 segundos máximo).
                </li>
              </ul>
            </Section>

            <Section title="7. Tus derechos" number="07">
              <p>
                Como titular de tus datos personales, la Ley 25.326 te reconoce los siguientes
                derechos:
              </p>
              <ul className="list-disc pl-6 space-y-2">
                <li>
                  <strong>Acceso</strong>: solicitar copia de los datos personales que tenemos
                  sobre vos.
                </li>
                <li>
                  <strong>Rectificación</strong>: corregir datos inexactos o desactualizados.
                </li>
                <li>
                  <strong>Supresión</strong>: pedir que eliminemos tus datos cuando ya no sean
                  necesarios para el fin para el que fueron recolectados.
                </li>
                <li>
                  <strong>Oposición</strong>: oponerte al tratamiento de tus datos en
                  determinados supuestos.
                </li>
              </ul>
              <p>
                Para ejercer estos derechos, escribinos a{' '}
                <a
                  href="mailto:estudio@marcorossi.com.ar"
                  className="text-accent font-bold hover:underline"
                >
                  estudio@marcorossi.com.ar
                </a>{' '}
                identificándote y especificando qué derecho querés ejercer. Te respondemos
                dentro de los plazos legales (10 días hábiles para acceso, 5 días hábiles para
                rectificación o supresión).
              </p>
            </Section>

            <Section title="8. Cookies" number="08">
              <p>El Sitio utiliza dos tipos de cookies o almacenamiento local:</p>
              <ul className="list-disc pl-6 space-y-2">
                <li>
                  <strong>Técnicas</strong>, necesarias para el funcionamiento: el tema
                  claro/oscuro y tu elección sobre cookies. Al abrir el calendario de turnos,
                  Cal.com puede usar las suyas para funcionar. No requieren consentimiento
                  previo.
                </li>
                <li>
                  <strong>De analítica</strong>: las de Google Analytics (<code>_ga</code>,{' '}
                  <code>_ga_*</code>) y Microsoft Clarity (<code>_clck</code>,{' '}
                  <code>_clsk</code>). <strong>Solo se activan si las aceptás</strong> en el
                  aviso que aparece al entrar al Sitio.
                </li>
              </ul>
              <p>
                Podés cambiar tu elección en cualquier momento. Si retirás tu consentimiento,
                borramos esas cookies y dejamos de cargar las herramientas de analítica.
              </p>
              <button
                type="button"
                onClick={openConsentPreferences}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-foreground/15 text-sm font-bold text-foreground hover:bg-foreground/5 transition-colors"
              >
                Cambiar preferencias de cookies
              </button>
            </Section>

            <Section title="9. Herramientas gratuitas y extensión para el navegador" number="09" id="herramientas">
              <p>
                <strong>Sellá tu prueba</strong> (en /herramientas) calcula la huella digital de fotos, videos, archivos,
                textos y chats en tu dispositivo: el contenido no se sube a internet. Los datos internos de la foto o el
                video (fecha, celular, ubicación) también se leen en tu dispositivo. Si pedís sellar y registrar el informe, nos
                llega solo la huella SHA-256 y el tipo de informe, que enviamos a Sectigo y DigiCert para los sellos de
                tiempo y guardamos en el registro de informes (número, huella, tipo, fecha y sellos), sin nombres de
                archivos ni datos tuyos. La declaración de obtención que completes va solo al PDF.
              </p>
              <p>
                Si lo elegís, la huella también se registra en la blockchain de Bitcoin por medio de los calendarios
                públicos de OpenTimestamps (opentimestamps.org), que reciben solo un resumen de la huella. Podés elegir
                con qué servicios sellar (Sectigo, DigiCert y, opcionalmente, Bitcoin): al menos uno. Para que el informe
                siga siendo verificable con los años,
                nuestro servidor vuelve a sellar el registro antes de que venzan los certificados de los sellos; para
                eso usa solo las huellas y los sellos anteriores.
              </p>
              <p>
                Si pedís que te mandemos el informe por mail, el Estudio Marco Rossi guarda tu dirección junto con el
                número y el tipo de informe, para enviártelo (el número, el link para verificarlo y los pasos a seguir;
                nunca el archivo ni el PDF) y para poder contactarte por esa prueba. El envío lo hace Resend. Si además
                sellaste en Bitcoin, te avisamos cuando el sello quede confirmado. Solo te mandamos novedades del estudio si
                tildás la casilla aparte, que viene sin marcar, y cada mail trae un link para darte de baja. Podés pedir el
                acceso, la corrección o la supresión de tus datos escribiendo a estudio@marcorossi.com.ar.
              </p>
              <p>
                En el modo <strong>Página web</strong>, nuestro servidor abre el link que pegás, sin iniciar sesión, y
                arma el paquete con la captura. El paquete queda en el servidor 30 minutos para que lo descargues y
                después se borra.
              </p>
              <p>
                La <strong>extensión «Sellá tu prueba»</strong> (para Chrome y Edge) captura, solo cuando vos lo pedís,
                la pestaña en la que la abriste (con el permiso «pestaña activa»): una imagen de lo que se ve y una copia
                de la página, o un video de la pestaña con su sonido mientras Chrome muestra el aviso de que se está
                compartiendo. En la captura automática, además, desplaza la conversación o la página para capturar cada
                pantalla. Todo queda en tu computadora. A nuestro servidor le manda solo huellas SHA-256: la de cada
                captura o tramo de video mientras trabajás (para sellarlos a los pocos segundos, sin registro) y la del
                paquete final, para sellarlo y registrarlo como en la web. No lee otras pestañas, no guarda historial,
                no usa cookies propias ni comparte datos con terceros, salvo las huellas con los servicios de sello.
              </p>
              <p>
                Solo si tocás un botón, la extensión manda algo más: con «Pedir copia al servidor del estudio», el link
                de la página, para que nuestro servidor la abra por su cuenta, sin tu sesión, como en el modo Página web.
                Con «Mandar la prueba al estudio», el nombre, teléfono o mail y el mensaje que escribas y, si dejás
                marcada la opción, el paquete sellado, que se guarda en el sistema del estudio junto con tu consulta. Lo
                usamos solo para responderte y atender tu caso, con el mismo resguardo que cualquier consulta (puntos
                anteriores). Si subís un paquete y no llegás a mandar la consulta, se borra a las 48 horas.
              </p>
            </Section>

            <Section title="10. Menores de edad" number="10">
              <p>
                El Sitio no está dirigido a menores de 18 años. Si sos menor, no nos envíes
                datos personales sin la autorización expresa de tu representante legal.
              </p>
            </Section>

            <Section title="11. Seguridad" number="11">
              <p>
                Implementamos medidas técnicas y organizativas razonables para proteger tus
                datos: comunicaciones cifradas (HTTPS), validación de mails (SPF, DKIM, DMARC),
                acceso restringido a las herramientas que procesan los datos, y proveedores
                con cumplimiento de estándares internacionales.
              </p>
              <p className="text-sm text-foreground/60 italic">
                Ninguna transmisión por internet es 100% segura. Si bien hacemos nuestro mejor
                esfuerzo, no podemos garantizar la seguridad absoluta de la información que
                nos transmitas.
              </p>
            </Section>

            <Section title="12. Cambios a esta política" number="12">
              <p>
                Podemos actualizar esta política periódicamente. La versión vigente es siempre
                la publicada en esta página, identificada por la fecha de "Última
                actualización" al inicio.
              </p>
              <p>
                Si los cambios son sustanciales, los anunciaremos visiblemente en el Sitio.
              </p>
            </Section>

            <Section title="13. Reclamos ante la autoridad de control" number="13">
              <p>
                Si considerás que el tratamiento de tus datos personales no se ajusta a la
                normativa, tenés derecho a presentar un reclamo ante la <strong>Agencia de
                Acceso a la Información Pública (AAIP)</strong>:
              </p>
              <ul className="list-disc pl-6 space-y-1">
                <li>
                  Sitio web:{' '}
                  <a
                    href="https://www.argentina.gob.ar/aaip"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-accent font-bold hover:underline"
                  >
                    argentina.gob.ar/aaip
                  </a>
                </li>
                <li>Dirección: Av. Pte. Julio A. Roca 710, Piso 2°, CABA</li>
              </ul>
            </Section>
          </article>

          {/* Contact callout */}
          <div className="mt-16 p-6 md:p-8 rounded-2xl bg-foreground/5 border border-foreground/10">
            <div className="flex flex-col sm:flex-row items-start gap-5">
              <div className="w-12 h-12 rounded-xl bg-accent/10 border border-accent/20 flex items-center justify-center text-accent shrink-0">
                <Mail size={22} />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-black text-foreground mb-2 font-montserrat">
                  Tenés una pregunta sobre tus datos?
                </h3>
                <p className="text-sm text-foreground/70 mb-4 leading-relaxed">
                  Escribinos directamente y te respondemos personalmente.
                </p>
                <a
                  href="mailto:estudio@marcorossi.com.ar"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-foreground text-background font-bold text-sm hover:bg-accent hover:text-white transition-colors"
                >
                  estudio@marcorossi.com.ar
                </a>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

// ---- Subcomponente: sección numerada de la política ----
function Section({
  title,
  number,
  id,
  children,
}: {
  title: string;
  number: string;
  id?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="space-y-4 scroll-mt-28">
      <header className="flex items-baseline gap-4 pb-3 border-b border-foreground/10">
        <span className="text-xs font-black tracking-[0.2em] text-accent uppercase font-montserrat">
          {number}
        </span>
        <h2 className="text-xl md:text-2xl font-black text-foreground font-montserrat leading-tight">
          {title}
        </h2>
      </header>
      <div className="space-y-3 text-sm md:text-base">{children}</div>
    </section>
  );
}
