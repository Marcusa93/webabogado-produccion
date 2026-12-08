#!/usr/bin/env bash
# Publica el sitio y el vigía en la VPS.
#
#   npm run deploy:vps
#
# Requisitos en esta máquina:
#   - acceso SSH a la VPS con clave (alias "mr-vps" en ~/.ssh/config, o DEPLOY_HOST)
#   - .env.production.local con las VITE_* públicas del build
#
# Hace: chequeo de tipos, los casos de la calculadora de despido (frena si un total cambió), build del estático, del servidor y del vigía, rsync a
# /var/www/marcorossi-web y /opt/marcorossi-vigia, reinicia los servicios y prueba
# /api/health. También sube el servicio de captura de páginas web (/opt/marcorossi-captura/app).
# Al final avisa por IndexNow (Bing y otros) las páginas que cambiaron; si falla, no frena.
# No toca claves, Caddy ni las unidades de systemd.
set -euo pipefail

HOST="${DEPLOY_HOST:-mr-vps}"
DEST=/var/www/marcorossi-web
VIGIA=/opt/marcorossi-vigia
CAPTURA=/opt/marcorossi-captura
cd "$(dirname "$0")/.."

if [ ! -f .env.production.local ]; then
  echo "Falta .env.production.local con las VITE_* del build (Cal.com, Supabase)." >&2
  exit 1
fi

echo "› tipos"
npm run typecheck

echo "› casos de la calculadora de despido"
npm run --silent probar:despido

echo "› build"
npm run build
npm run build:server
npm run build:captura
# Después del build del sitio: el manifiesto lleva la huella de cada archivo publicado.
npm run build:vigia

# El sitemap que está en línea antes de subir: al final se avisa a los buscadores lo que cambió.
ANTERIOR=node_modules/.cache/sitemap-publicado.xml
mkdir -p node_modules/.cache
curl -fsS https://www.marcorossi.com.ar/sitemap.xml -o "$ANTERIOR" || rm -f "$ANTERIOR"

echo "› subiendo a $HOST"
rsync -az --delete dist/ "$HOST:$DEST/static/"
# server.mjs y ssr/ (el React que arma las notas al vuelo)
rsync -az --delete dist-server/ "$HOST:$DEST/server/"
# El manifiesto va justo después de los archivos: el vigía compara contra él.
ssh "$HOST" "mkdir -p $VIGIA"
rsync -az dist-vigia/ "$HOST:$VIGIA/"
# Captura de páginas web (Playwright y su Chromium los instala scripts/instalar-captura.sh).
rsync -az --delete dist-captura/ "$HOST:$CAPTURA/app/"

echo "› reiniciando"
ssh "$HOST" "chown -R root:marcorossi-web $DEST && chmod -R u=rwX,g=rX,o=rX $DEST \
  && chown -R root:root $VIGIA && chmod -R u=rwX,go=rX $VIGIA \
  && chown -R root:root $CAPTURA/app && chmod -R u=rwX,go=rX $CAPTURA/app \
  && systemctl try-restart marcorossi-captura.service \
  && systemctl restart marcorossi-web && sleep 1 \
  && (systemctl is-enabled --quiet marcorossi-vigia-bot && systemctl restart marcorossi-vigia-bot || true) \
  && curl -fsS http://127.0.0.1:3160/api/health && echo"

echo "✓ publicado"

echo "› avisando a los buscadores"
npm run --silent avisar-buscadores -- --desde "$ANTERIOR" || echo "  (no se pudo avisar por IndexNow; el sitio quedó publicado igual)"
