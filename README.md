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
