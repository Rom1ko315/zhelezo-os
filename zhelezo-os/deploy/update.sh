#!/usr/bin/env bash
# Обновление уже установленной ЖелезоOS на сервере из ~/zhelezo-os:
#   sudo bash ~/zhelezo-os/deploy/update.sh
# Данные Сервер-тян (/var/lib/zhelezo-os) не трогаются.
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo "Нужен sudo"; exit 1; }
SRC="$(cd "$(dirname "$0")/.." && pwd)"
APP=/opt/zhelezo-os
SNIP=/etc/nginx/snippets/zhelezo-os.conf
BK="/etc/nginx/zhelezo-backup/update-$(date +%Y%m%d-%H%M%S)"

echo "→ Обновляю файлы в $APP"
rm -rf "$APP/server.new" "$APP/static.new"
cp -r "$SRC/server" "$APP/server.new"
cp -r "$SRC/static" "$APP/static.new"
find "$APP" -name '__pycache__' -prune -exec rm -rf {} +
rm -rf "$APP/server.old" "$APP/static.old"
mv "$APP/server" "$APP/server.old" && mv "$APP/server.new" "$APP/server"
mv "$APP/static" "$APP/static.old" && mv "$APP/static.new" "$APP/static"
chmod -R a+rX "$APP"
# папка сайта остаётся за тем, кто запустил sudo (чтобы статику можно было обновлять без root)
if [ -n "${SUDO_USER:-}" ] && [ "$SUDO_USER" != "root" ]; then chown -R "$SUDO_USER:$SUDO_USER" "$APP/static"; fi

echo "→ Перезапускаю сервис"
systemctl restart zhelezo-os
for i in 1 2 3 4 5 6; do curl -fsS http://127.0.0.1:8787/api/ping >/dev/null 2>&1 && break; sleep 1; done
if ! curl -fsS http://127.0.0.1:8787/api/ping >/dev/null; then
  echo "✘ Новый бэкенд не стартовал — возвращаю старую версию"
  journalctl -u zhelezo-os -n 20 --no-pager || true
  rm -rf "$APP/server" "$APP/static"; mv "$APP/server.old" "$APP/server"; mv "$APP/static.old" "$APP/static"
  systemctl restart zhelezo-os; exit 1
fi
echo "✔ Бэкенд отвечает"

echo "→ Обновляю заголовки nginx"
mkdir -p "$BK"; cp "$SNIP" "$BK/"
cp "$SRC/deploy/nginx-snippet.conf" "$SNIP"
if nginx -t 2>/dev/null; then
  systemctl reload nginx
else
  echo "✘ nginx -t не прошёл — возвращаю старый snippet"; cp "$BK/zhelezo-os.conf" "$SNIP"; nginx -t && systemctl reload nginx
fi

rm -rf "$APP/server.old" "$APP/static.old"
echo
echo "✔ ЖелезоOS обновлена. Не забудь сбросить кеш в Cloudflare (Caching → Purge Everything)."
