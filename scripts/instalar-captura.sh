#!/usr/bin/env bash
# Instala (o actualiza) el servicio de captura de páginas web en la VPS.
# Se corre una vez, y de nuevo solo si cambia la versión de Playwright:
#
#   bash scripts/instalar-captura.sh
#
# Deja Playwright y su Chromium sin interfaz en /opt/marcorossi-captura, las
# unidades de systemd y el socket activo. El código (app/captura.mjs) lo sube
# npm run deploy:vps.
set -euo pipefail

HOST="${DEPLOY_HOST:-mr-vps}"
DIR=/opt/marcorossi-captura
VERSION=$(node -p "require('./node_modules/playwright-core/package.json').version")
cd "$(dirname "$0")/.."

echo "› Playwright $VERSION en $HOST:$DIR"
ssh "$HOST" "set -e; export PATH=/opt/node22/bin:\$PATH
  mkdir -p $DIR/app $DIR/browsers
  cd $DIR
  printf '{\"name\":\"marcorossi-captura\",\"private\":true,\"type\":\"module\",\"dependencies\":{\"playwright-core\":\"$VERSION\"}}\n' > package.json
  npm install --omit=dev --no-audit --no-fund --loglevel=error
  PLAYWRIGHT_BROWSERS_PATH=$DIR/browsers node node_modules/playwright-core/cli.js install chromium-headless-shell
  chown -R root:root $DIR && chmod -R u=rwX,go=rX $DIR"

echo "› unidades de systemd"
scp deploy/marcorossi-captura.socket deploy/marcorossi-captura.service "$HOST:/etc/systemd/system/"
ssh "$HOST" "systemctl daemon-reload && systemctl enable --now marcorossi-captura.socket && systemctl status marcorossi-captura.socket --no-pager | head -5"
echo "✓ listo (el código lo sube npm run deploy:vps)"
