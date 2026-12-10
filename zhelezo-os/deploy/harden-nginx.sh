#!/usr/bin/env bash
# Укрепление nginx для сайта за Cloudflare:
#  1) настоящий IP посетителя из CF-Connecting-IP (доверяем только адресам Cloudflare)
#  2) заголовки безопасности для ЖелезоOS (через обновлённый snippet)
#  3) server_tokens off — не показывать версию nginx
# Запуск: sudo bash ~/zhelezo-os/deploy/harden-nginx.sh
# Делает резервные копии и сам откатывается, если nginx -t не проходит.
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo "Нужен sudo"; exit 1; }
SRC="$(cd "$(dirname "$0")/.." && pwd)"
BK="/etc/nginx/zhelezo-backup/harden-$(date +%Y%m%d-%H%M%S)"
REALIP=/etc/nginx/conf.d/cloudflare-realip.conf
SNIP=/etc/nginx/snippets/zhelezo-os.conf
TOKENS_CONF=/etc/nginx/conf.d/zz-server-tokens.conf

mkdir -p "$BK"
cp /etc/nginx/nginx.conf "$BK/"
[ -f "$SNIP" ] && cp "$SNIP" "$BK/"
[ -f "$REALIP" ] && cp "$REALIP" "$BK/"
echo "→ Резервные копии: $BK"

restore() {
  echo "✘ nginx -t не прошёл — откатываю всё"
  cp "$BK/nginx.conf" /etc/nginx/nginx.conf
  if [ -f "$BK/zhelezo-os.conf" ]; then cp "$BK/zhelezo-os.conf" "$SNIP"; fi
  if [ -f "$BK/cloudflare-realip.conf" ]; then cp "$BK/cloudflare-realip.conf" "$REALIP"; else rm -f "$REALIP"; fi
  rm -f "$TOKENS_CONF"
  nginx -t && systemctl reload nginx
  exit 1
}

# ---------------------------------------------------------------- 1. Cloudflare real IP
echo "→ Получаю актуальные диапазоны IP Cloudflare"
V4=$(curl -fsS --max-time 15 https://www.cloudflare.com/ips-v4 || true)
V6=$(curl -fsS --max-time 15 https://www.cloudflare.com/ips-v6 || true)
if [ -z "$V4" ]; then
  echo "   не скачалось — использую встроенный список"
  V4="173.245.48.0/20 103.21.244.0/22 103.22.200.0/22 103.31.4.0/22 141.101.64.0/18 108.162.192.0/18 190.93.240.0/20 188.114.96.0/20 197.234.240.0/22 198.41.128.0/17 162.158.0.0/15 104.16.0.0/13 104.24.0.0/14 172.64.0.0/13 131.0.72.0/22"
  V6="2400:cb00::/32 2606:4700::/32 2803:f800::/32 2405:b500::/32 2405:8100::/32 2a06:98c0::/29 2c0f:f248::/32"
fi
{
  echo "# Cloudflare: настоящий IP посетителя. Сгенерировано $(date +%F) скриптом harden-nginx.sh"
  for n in $V4 $V6; do
    if [[ "$n" =~ ^[0-9a-fA-F:.]+/[0-9]{1,3}$ ]]; then echo "set_real_ip_from $n;"; fi
  done
  echo "real_ip_header CF-Connecting-IP;"
} > "$REALIP"
echo "   диапазонов: $(grep -c set_real_ip_from "$REALIP")"

# ---------------------------------------------------------------- 2. заголовки (snippet)
echo "→ Обновляю snippet ЖелезоOS с заголовками безопасности"
cp "$SRC/deploy/nginx-snippet.conf" "$SNIP"

# ---------------------------------------------------------------- 3. server_tokens off
echo "→ Скрываю версию nginx"
if grep -qE '^\s*server_tokens\s' /etc/nginx/nginx.conf; then
  sed -i -E 's/^(\s*)server_tokens\s+[^;]+;.*/\1server_tokens off;/' /etc/nginx/nginx.conf
else
  echo "server_tokens off;" > "$TOKENS_CONF"
fi

if nginx -t; then
  systemctl reload nginx
  echo
  echo "✔ Готово: реальные IP, заголовки безопасности, версия nginx скрыта."
  echo "  Откат: скопировать файлы из $BK обратно и sudo systemctl reload nginx"
else
  restore
fi
