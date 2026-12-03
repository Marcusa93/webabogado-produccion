# Marco Rossi - Abogado Digital e IA

Sitio web profesional del Dr. Marco Rossi, abogado especialista en derecho digital e inteligencia artificial.

## 🚀 Tecnologías

- **React 18** + TypeScript
- **Vite** para desarrollo y build
- **Tailwind CSS** para estilos
- **Framer Motion** para animaciones
- **Three.js** para efectos 3D
- **Funciones en `api/`** (formulario de contacto, webhook de Cal.com, recordatorios) servidas por un servidor Node propio (`server/`) en la VPS

## 📦 Instalación

```bash
# Instalar dependencias
npm install

# Iniciar servidor de desarrollo
npm run dev

# Construir para producción
npm run build
```

`npm run dev` levanta solo el frontend. Para probar las funciones de `api/` en local: `npm run build:server && PORT=3160 npm run start:server` (lee las claves del entorno).

## 🖥️ Producción (VPS)

El sitio corre en la VPS del estudio (Hostinger):

- **Caddy** sirve el estático (`/var/www/marcorossi-web/static`) y manda `/api/*` al servicio `marcorossi-web` (`127.0.0.1:3160`). Config: [deploy/marcorossi.caddy](deploy/marcorossi.caddy) → `/etc/caddy/marcorossi.caddy`.
- **Servicio**: [deploy/marcorossi-web.service](deploy/marcorossi-web.service) → `/etc/systemd/system/`. Claves en `/etc/marcorossi-web/app.env`.
- **Publicar**: `npm run deploy:vps` (build + rsync + reinicio). Necesita `.env.production.local` con las `VITE_*` y acceso SSH (`mr-vps`). Un push a `main` ya **no** publica solo.
- **Recordatorios por Telegram**: los dispara un timer de la VPS (`marcorossi-recordatorios.timer`), minuto 5 de cada hora.
- **Seguridad (CSP)**: Caddy manda una Content-Security-Policy que solo deja cargar scripts, iframes y conexiones de los servicios que usa el sitio (GA4, Clarity, Cal.com, EmbedSocial, YouTube sin cookies). Si se suma otro servicio externo, agregarlo en `(marcorossi_csp)` de [deploy/marcorossi.caddy](deploy/marcorossi.caddy) o el navegador lo bloquea.
- **Rutas nuevas**: agregarlas en `src/App.tsx`, en `vite-plugins/seoPrerender.ts` (para que tengan su `index.html`) y en el `@html` de Caddy. Lo que no tiene `index.html` responde 404 con `404.html`.
- **Datos de la oficina** (dirección, horarios): [src/data/estudio.ts](src/data/estudio.ts); el JSON-LD de la home en `index.html` se actualiza a mano.

## 📰 Notas (desde MR System)

`/notas` y `/notas/:slug` muestran las notas que redacta MR System y Marco aprueba por Telegram (endpoint público `web-notas-publicas`). Se publican en el momento: **no salen del build**.

- [server/notas.ts](server/notas.ts) las pide a MR System (caché de 1 min; si MR System no responde, sirve la última copia hasta 1 h) y las renderiza con el mismo React del sitio: `dist-server/ssr/entry-server.mjs` + `plantilla.html`, que genera [vite-plugins/seoPrerender.ts](vite-plugins/seoPrerender.ts). Los datos viajan en `<script type="application/json" id="datos-iniciales">` para que el navegador hidrate sin volver a pedirlos.
- También sirve `/api/notas` (navegación dentro del sitio) y `/sitemap-notas.xml` (anunciado en `robots.txt`). Caddy manda `/notas*` y ese sitemap al servidor.
- Nada se escribe en disco: el vigía compara `static/` y `server/` contra el manifiesto del deploy.

## 🔏 «Sellá tu prueba»: informes de integridad (/herramientas)

- Una sola herramienta ([src/components/Hasher.tsx](src/components/Hasher.tsx)) para foto o video, chat de WhatsApp, archivo o texto; la tarjeta de [src/components/Toolkit.tsx](src/components/Toolkit.tsx) y el selector comparten la lista de [src/lib/modosSellar.ts](src/lib/modosSellar.ts). Links directos: `/herramientas#sellar`, `#sellar-video`, `#sellar-chat`, `#sellar-archivo`, `#sellar-texto`.
- **Datos internos de fotos y videos**: EXIF de fotos en [src/lib/datosFoto.ts](src/lib/datosFoto.ts); de videos MP4 y MOV en [src/lib/datosVideo.ts](src/lib/datosVideo.ts) (lee solo las cajas `moov`: fecha de grabación según el celular, creación del archivo, duración, marca y modelo, programa, tamaño y giro, ubicación de Apple, Android o 3GPP `loci`). Avisa si el nombre indica WhatsApp o Telegram, si es una grabación de pantalla, si el archivo se volvió a guardar o pasó por un editor. El informe de video lleva un cuadro de referencia ([src/lib/vistaImagen.ts](src/lib/vistaImagen.ts), `<video>` sobre un `blob:`: por eso la CSP tiene `media-src 'self' https: blob:`); si el navegador no puede reproducir el formato (HEVC en algunos Windows), sale sin cuadro. Tope de 100 MB por archivo.
- **Página web** (modo `web`): [api/captura.ts](api/captura.ts) le pide al servicio aislado [captura/index.ts](captura/index.ts) (Playwright + Chromium sin interfaz, `marcorossi-captura.service` con socket Unix de systemd) que abra el link sin sesión y arme un .zip (captura.png, vista.jpg, pagina.html, pagina.mhtml, red.har, datos.json, LEEME.txt). El sitio calcula la huella del .zip, la sella y la registra con tipo `web`; el estudio no guarda la captura. El servicio solo sale a internet pública: `IPAddressDeny` de systemd le corta la propia VPS y las redes internas, y además cada pedido se filtra por IP y puerto. Instalación (una vez, o al cambiar la versión de Playwright): `bash scripts/instalar-captura.sh`; el código lo sube `npm run deploy:vps`. Límite: 6 capturas por hora por IP y 60 en total.
- Guía con capturas para clientes y colegas (9 páginas: también página web, extensión y «Antes de transferir»): [public/guia-sella-tu-prueba.pdf](public/guia-sella-tu-prueba.pdf). Al cambiarla, subir el `?v=` de `GUIA_PDF` en Toolkit.tsx. Se rearma desde `entregables/guia-informe/guia.html` (fuera de git) con Chrome headless (`--print-to-pdf`); el informe de ejemplo que muestra es el N.º MR-20261130-R452PD6J del registro, no borrarlo.
- Todo se calcula en el navegador: huellas ([src/lib/huellas.ts](src/lib/huellas.ts), MD5 propio en [src/lib/md5.ts](src/lib/md5.ts)), chats de WhatsApp exportados ([src/lib/chatWhatsapp.ts](src/lib/chatWhatsapp.ts), .zip o archivos sueltos) y el PDF con jsPDF ([src/lib/informeIntegridad.ts](src/lib/informeIntegridad.ts), se carga solo al pedir el informe).
- **Sellar y registrar** (opcional, activado por defecto): [api/informes.ts](api/informes.ts) recibe solo el SHA-256 y el tipo, pide dos sellos RFC 3161 en paralelo (Sectigo por HTTPS y DigiCert, [server/sellos.ts](server/sellos.ts)), verifica cada uno con `openssl ts -verify` y registra el informe en MR System (`ingesta-web`, tipo `informe_registrar`, tabla `informes_integridad`: número, huella, tipo, fecha y sellos; nada de nombres ni contenido). Necesita `openssl` y los certificados raíz del sistema en la VPS. Límites: 20 informes por hora por IP y 300 en total.
- **Verificación online**: el PDF lleva un QR a [/verificar](src/pages/Verificar.tsx)`?n=MR-…` (noindex, fuera del sitemap). La página consulta el registro con `GET /api/informes?n=`, vuelve a verificar los sellos con OpenSSL, deja bajar los `.tsr` y comparar un archivo en el navegador. Sin número, busca por la huella de un archivo (`?sha256=`).
- La **declaración de obtención** (quién, de qué celular, cómo) va solo al PDF; no se manda a ningún servidor.
- Al terminar de sellar (cualquier modo) aparece «¿Es para un caso?» ([src/components/ConsultaPrueba.tsx](src/components/ConsultaPrueba.tsx)): turno y WhatsApp con origen `sellar-foto`, `sellar-video`, `sellar-archivo`, `sellar-texto`, `sellar-chat` o `sellar-web`, que llega a MR System con el turno.
- El PDF trae los comandos para verificar cada sello y un anexo con los `.tsr` en base64.

## 🧩 Extensión «Sellá tu prueba» para Chrome y Edge (extension/)

- Captura con la sesión iniciada de la persona (Facebook, Instagram, mail): panel lateral, «Capturar lo que se ve» (PNG) las veces que haga falta, cada página en MHTML, y «Sellar y descargar» arma el .zip, calcula la huella en la computadora y manda SOLO la huella a `/api/informes` (tipo `web`). El PDF sale del mismo generador que la web (`generarInformeNavegador` en [src/lib/informeIntegridad.ts](src/lib/informeIntegridad.ts)).
- **Captura automática** («Subir capturando» / «Bajar capturando»): busca el panel que se desplaza en el medio de la pantalla (la conversación) o usa la página, captura, desplaza un 80 % y espera a que cargue; arriba reintenta hasta 4 veces porque los chats cargan los mensajes anteriores al llegar al borde. Tope de 60 capturas por tanda y botón «Detener». Cada captura lleva `automatica` y `contenedor` en datos.json y en el PDF.
- Al sellar muestra «¿Es para un caso?» con turno (`/agendar?utm_source=extension`) y WhatsApp.
- `captureVisibleTab` necesita el permiso `activeTab`, que da el clic en el ícono: para probarla con Playwright en páginas locales hay que darle `<all_urls>` a una copia de prueba, nunca al paquete publicado.
- La ficha de Edge no puede mencionar otros navegadores: los textos de la extensión dicen «extensión para el navegador».
- Permisos: `activeTab`, `pageCapture`, `scripting`, `sidePanel`; host solo `www.marcorossi.com.ar`. Atajo Alt+Shift+S.
- `npm run build:extension` → `dist-extension/` (para cargar descomprimida) y `dist-extension.zip` (para la Chrome Web Store). Para publicar una versión nueva, subir el número en [extension/manifest.json](extension/manifest.json).
- Política de privacidad: `/privacidad#herramientas`.

## 💸 «Antes de transferir, chequeá» (/herramientas)

- Se pega un CBU, CVU, CUIT, alias o link ([src/components/AntesDeTransferir.tsx](src/components/AntesDeTransferir.tsx), lógica en [src/lib/antesDeTransferir.ts](src/lib/antesDeTransferir.ts)). CBU, CVU y CUIT se validan en el navegador (dígitos verificadores del BCRA y módulo 11); el banco sale de [src/data/bancos.ts](src/data/bancos.ts) (listas públicas del BCRA, agosto de 2026: revisar una vez por año).
- De un link, solo el dominio va a [api/chequeo.ts](api/chequeo.ts): fecha de registro por RDAP (NIC Argentina e IANA) y si figura en las alertas de la CNV (planilla pública de «otras entidades», 12 h de caché). No devuelve datos del titular ni guarda lo consultado.
- Deliberadamente afuera: Central de Deudores del BCRA (Ley 25.326 y aviso legal del BCRA), servicios de reputación de links con términos no comerciales, y alias (no se pueden resolver).
- Link directo: `/herramientas#antes-de-transferir`.
- «Mandáselo a alguien» (resultado) y «Pasásela a tu familia» (herramienta): menú de compartir del celular o WhatsApp Web, con link `utm_source=compartido` ([src/lib/compartir.ts](src/lib/compartir.ts), que usan todas las herramientas).
- **Nota de reclamo al banco o la billetera** ([src/components/ReclamoBanco.tsx](src/components/ReclamoBanco.tsx), texto en [src/lib/reclamoBanco.ts](src/lib/reclamoBanco.ts), PDF con el armador común de notas [src/lib/notaPdf.ts](src/lib/notaPdf.ts)): se arma en el navegador y cita solo normas verificadas (TO «Protección de los usuarios de servicios financieros» del BCRA, puntos 3.1.3 y 3.1.6; Ley 24.240, art. 53). Oculta hasta que Marco valide el texto (`RECLAMO_PUBLICADO`); mientras tanto se ve con `/herramientas?vista-previa#antes-de-transferir`.

## 🔑 «Me hackearon la cuenta» (/herramientas#me-hackearon)

- [src/components/CuentaHackeada.tsx](src/components/CuentaHackeada.tsx); textos y links en [src/data/cuentasHackeadas.ts](src/data/cuentasHackeadas.ts): WhatsApp, Instagram, Facebook, Google, Mercado Pago, TikTok, Telegram, X y Outlook. Cada link es la página oficial de recuperación o seguridad de la plataforma (verificados el 03/12/2026: revisarlos una vez por año).
- Pasos: qué hacer ya (con aviso para los contactos, para compartir), recuperar (se oculta si la persona todavía entra), asegurar, guardar la prueba (lleva a «Sellá tu prueba») y denunciar (Código Penal, arts. 153 bis y 173 inc. 16; canal nacional de delitos informáticos y UFECI). Cierra con «¿Te sacaron plata o te están extorsionando?» (origen `cuenta-hackeada`).
- No pide ni guarda datos. Eventos: `cuenta_hackeada`, `cuenta_hackeada_enlace`.

## 🗂️ «Tus datos personales» (/herramientas#tus-datos, oculta)

- Nota para pedirle a una empresa, cobranza o base de datos acceso, supresión, rectificación, salir de sus listas de publicidad o dejar de informar una deuda vieja (Ley 25.326, arts. 14, 16, 26 y 27; Decreto 1558/2001). Formulario en [src/components/DatosPersonales.tsx](src/components/DatosPersonales.tsx), texto en [src/lib/datosPersonales.ts](src/lib/datosPersonales.ts), PDF con [src/lib/notaPdf.ts](src/lib/notaPdf.ts). Incluye el Registro No Llame y la denuncia ante la AAIP en las instrucciones.
- Oculta hasta que Marco valide el texto (`DATOS_PUBLICADO`); mientras tanto se ve con `/herramientas?vista-previa#tus-datos`.

## 🛡️ Vigía (monitoreo por Telegram)

Código en [vigia/](vigia/). Corre en la VPS y escribe al chat del estudio con el bot del sitio (@Estudio_Rossi_Bot). Se publica con `npm run deploy:vps`.

- **Cada 2 minutos** (`marcorossi-vigia-chequeo.timer`): revisa la web, la agenda de Cal.com, el certificado, que los archivos publicados coincidan con el último deploy (`/opt/marcorossi-vigia/manifiesto.json`), disco, servicios, errores del formulario/reservas/mails/Telegram en el journal e ingresos por SSH. Avisa solo cuando algo se rompe y cuando vuelve.
- **Lunes 9:00** (`marcorossi-vigia-resumen.timer`): resumen de la semana anterior (consultas, reservas, visitas y de dónde llegan, 404, fallas, seguridad, links externos caídos, páginas del sitemap).
- **Comandos** (`marcorossi-vigia-bot.service`, solo responde al chat del estudio): `/estado`, `/turnos`, `/semana`.
- **Datos**: journal de systemd y el log de Caddy `/var/log/caddy/marcorossi-accesos.log`, que no guarda IPs ni cookies. Estado en `/var/lib/marcorossi-vigia/`.
- **Control externo**: [.github/workflows/vigia-externo.yml](.github/workflows/vigia-externo.yml) mira la web desde GitHub cada 15 min por si se cae la VPS entera, y avisa si el vigía deja de correr (`/api/health` → `vigia`: segundos desde la última revisión). Para que avise por Telegram en vez de por mail, cargar en el repo los secrets `TELEGRAM_BOT_TOKEN` y `TELEGRAM_CHAT_ID`.
- **Probar sin mandar nada**, en la VPS: `systemd-run --pipe --wait -p User=marcorossi-vigia -p SupplementaryGroups=systemd-journal -p SupplementaryGroups=adm -p EnvironmentFile=/etc/marcorossi-web/app.env /opt/node22/bin/node /opt/marcorossi-vigia/vigia.mjs estado` (también `turnos` y `semana --completo`).
- **Instalación** (una vez, ya hecha): usuario de sistema `marcorossi-vigia`, unidades `deploy/marcorossi-vigia-*` en `/etc/systemd/system/` y el drop-in `deploy/marcorossi-vigia.conf` en `marcorossi-vigia-{chequeo,resumen,bot}.service.d/vigia.conf`.
- **Ojo con Caddy**: `caddy validate` corrido como root crea el log de accesos como root y después Caddy no puede escribirlo. Si pasa, borrar el archivo vacío (o `chown caddy:caddy`) antes del `systemctl reload caddy`.

## 💡 Agente semanal de mejora

Los lunes a las 10:00 (`marcorossi-mejora.timer`, después del resumen del vigía) [deploy/mejora/analizar.sh](deploy/mejora/analizar.sh) junta los números del vigía, el código del repo y el HTML publicado de cada página, y le pide a Claude (solo lectura: `Read`, `Grep`, `Glob`) las 3 mejoras de mayor impacto con el texto exacto a cambiar. Las manda por Telegram con el bot del sitio. No cambia la web sola: la propuesta elegida se implementa con Claude y se publica con `npm run deploy:vps`.

- Prompt: [deploy/mejora/prompt.md](deploy/mejora/prompt.md) → `/opt/marcorossi-mejora/`. Usuario `marcorossi-mejora`, estado en `/var/lib/marcorossi-mejora/` (última propuesta en `ultima-propuesta.txt`).
- Token de Claude: el de la suscripción (`CLAUDE_CODE_OAUTH_TOKEN` del bot de MR System); el script solo le pasa ese valor a `claude`.
- Correrlo a mano: `systemctl start marcorossi-mejora`.

## 🔗 URLs

- **Desarrollo**: http://localhost:8080
- **Producción**: https://www.marcorossi.com.ar (VPS)

## 📁 Estructura

```
api/                 # Funciones (contacto, Cal.com, cron de recordatorios)
server/              # Servidor Node que las sirve en la VPS
deploy/              # Caddy y systemd de la VPS
scripts/deploy-vps.sh # Publicación
src/
├── assets/          # Logos y recursos estáticos
├── components/      # Componentes reutilizables
├── data/            # Contenido estático (multimedia)
├── hooks/           # Hooks de React
├── lib/             # Utilidades, emails, analytics
└── pages/           # Páginas de la aplicación
```

## 🔐 Variables de Entorno

```env
# Frontend (públicas)
VITE_CALCOM_USERNAME=
VITE_CALCOM_INITIAL_EVENT=
VITE_GA4_MEASUREMENT_ID=
VITE_CLARITY_PROJECT_ID=

# Servidor (api/)
RESEND_API_KEY=
CONTACT_INBOX=
CAL_WEBHOOK_SECRET=
CALCOM_API_KEY=
CALCOM_EVENT_TYPE_ID=
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=
CRON_SECRET=
MR_SYSTEM_INGEST_URL=      # edge function ingesta-web de MR System
MR_SYSTEM_INGEST_SECRET=   # igual a WEB_INGEST_SECRET en Supabase
```

## 📄 Licencia

Todos los derechos reservados © Marco Rossi
