#!/usr/bin/env bash
# Publica el sitio en la VPS.
#
#   npm run deploy:vps
#
# Requisitos en esta máquina:
#   - acceso SSH a la VPS con clave (alias "mr-vps" en ~/.ssh/config, o DEPLOY_HOST)
#   - .env.production.local con las VITE_* públicas del build
#
# Hace: chequeo de tipos, build del estático y del servidor, rsync a /var/www/marcorossi-web,
# reinicia el servicio y prueba /api/health. No toca claves ni Caddy.
set -euo pipefail

HOST="${DEPLOY_HOST:-mr-vps}"
DEST=/var/www/marcorossi-web
cd "$(dirname "$0")/.."

if [ ! -f .env.production.local ]; then
  echo "Falta .env.production.local con las VITE_* del build (Cal.com, Supabase)." >&2
  exit 1
fi

echo "› tipos"
npm run typecheck

echo "› build"
npm run build
npm run build:server

echo "› subiendo a $HOST"
rsync -az --delete dist/ "$HOST:$DEST/static/"
rsync -az dist-server/server.mjs "$HOST:$DEST/server/server.mjs"

echo "› reiniciando"
ssh "$HOST" "chown -R root:marcorossi-web $DEST && chmod -R u=rwX,g=rX,o=rX $DEST \
  && systemctl restart marcorossi-web && sleep 1 \
  && curl -fsS http://127.0.0.1:3160/api/health && echo"

echo "✓ publicado"
