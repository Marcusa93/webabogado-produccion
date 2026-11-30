#!/usr/bin/env bash
# Agente semanal de mejora de www.marcorossi.com.ar (marcorossi-mejora.service, lunes 10:00).
# Junta los números del vigía, el código y el HTML publicado, le pide a Claude
# (solo lectura: Read/Grep/Glob, sin comandos ni red) las 3 mejoras de mayor
# impacto y las manda por Telegram con el bot del sitio. No cambia nada solo.
set -euo pipefail

W="${STATE_DIRECTORY:-/var/lib/marcorossi-mejora}"
SITIO=https://www.marcorossi.com.ar
cd "$W"

# 1) Código del sitio (repo público, solo lectura)
if [ -d repo/.git ]; then
  git -C repo fetch -q --depth 1 origin main && git -C repo reset -q --hard origin/main
else
  git clone -q --depth 1 https://github.com/Marcusa93/webabogado-produccion.git repo
fi

# 2) Números del vigía, sin la lista de errores (puede traer textos de logs)
rm -rf datos && mkdir -p datos/paginas
jq '{iniciado, semanas}' /var/lib/marcorossi-vigia/estado.json > datos/vigia-semanas.json

# 3) HTML publicado de cada página del sitemap
for url in $(curl -fsS --max-time 20 "$SITIO/sitemap.xml" | grep -o '<loc>[^<]*' | cut -c6-); do
  nombre=$(echo "${url#"$SITIO"}" | tr '/' '_')
  curl -fsS --max-time 20 "$url" -o "datos/paginas/${nombre:-_}.html" || true
done

# 4) Claude con solo lectura. Solo le pasamos su token: nada más del entorno.
respuesta=$(env -i HOME="$W" PATH=/usr/bin:/bin LANG=C.UTF-8 \
  CLAUDE_CODE_OAUTH_TOKEN="$CLAUDE_CODE_OAUTH_TOKEN" \
  timeout 1200 /usr/bin/claude -p "$(cat /opt/marcorossi-mejora/prompt.md)" \
    --allowedTools "Read,Grep,Glob" --max-turns 60 --output-format text 2>"$W/ultimo-error.log") || {
  echo "Claude falló: $(tail -c 500 "$W/ultimo-error.log")" >&2
  respuesta="⚠️ El agente semanal de mejora no pudo correr esta semana. Ver <code>journalctl -u marcorossi-mejora</code>."
}
echo "$respuesta" > "$W/ultima-propuesta.txt"

# 5) Telegram (HTML; si las etiquetas no validan, va como texto plano)
enviar() {
  curl -fsS --max-time 20 -o /dev/null \
    --data-urlencode "chat_id=${TELEGRAM_CHAT_ID}" \
    --data-urlencode "text=${respuesta:0:4000}" \
    --data-urlencode "disable_web_page_preview=true" \
    "$@" "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage"
}
enviar --data-urlencode "parse_mode=HTML" || enviar
