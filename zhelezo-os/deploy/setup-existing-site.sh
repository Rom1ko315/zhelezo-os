#!/usr/bin/env bash
# Установка ЖелезоOS в уже существующий сайт nginx (например, с HTTPS от certbot):
#   sudo bash deploy/setup-existing-site.sh /etc/nginx/sites-available/example.com
# Делает резервную копию конфига и сам откатывает его, если nginx -t не проходит.
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo "Нужен sudo"; exit 1; }
CONF="${1:?Укажи путь к конфигу сайта nginx}"
[ -f "$CONF" ] || { echo "Нет файла $CONF"; exit 1; }
SRC="$(cd "$(dirname "$0")/.." && pwd)"
APP=/opt/zhelezo-os
BACKUP="/etc/nginx/zhelezo-backup/$(basename "$CONF").$(date +%Y%m%d-%H%M%S)"

echo "→ Копирую сайт в $APP"
mkdir -p "$APP"
rm -rf "$APP/server" "$APP/static"
cp -r "$SRC/server" "$SRC/static" "$APP/"
find "$APP" -name '__pycache__' -prune -exec rm -rf {} +
chmod -R a+rX "$APP"

if [ ! -f /etc/zhelezo-os.env ]; then
  echo "→ Генерирую токен администратора"
  (umask 077; echo "ZHELEZO_ADMIN_TOKEN=$(openssl rand -hex 24)" > /etc/zhelezo-os.env)
fi

echo "→ Запускаю сервис zhelezo-os"
cp "$SRC/deploy/zhelezo-os.service" /etc/systemd/system/zhelezo-os.service
systemctl daemon-reload
systemctl enable zhelezo-os >/dev/null 2>&1
systemctl restart zhelezo-os
for i in 1 2 3 4 5; do curl -fsS http://127.0.0.1:8787/api/ping >/dev/null 2>&1 && break; sleep 1; done
if ! curl -fsS http://127.0.0.1:8787/api/ping >/dev/null; then
  echo "✘ Бэкенд не стартовал, nginx не трогаю:"; journalctl -u zhelezo-os -n 30 --no-pager; exit 1
fi
echo "✔ Бэкенд отвечает"

echo "→ Настраиваю nginx (резервная копия: $BACKUP)"
mkdir -p /etc/nginx/zhelezo-backup /etc/nginx/snippets
cp "$CONF" "$BACKUP"
cp "$SRC/deploy/nginx-limits.conf" /etc/nginx/conf.d/zhelezo-os-limits.conf
cp "$SRC/deploy/nginx-snippet.conf" /etc/nginx/snippets/zhelezo-os.conf
python3 "$SRC/deploy/patch_nginx.py" "$CONF"

if nginx -t; then
  systemctl reload nginx
  echo
  echo "✔ Готово! ЖелезоOS работает."
  echo "  Откат на старый сайт: sudo cp $BACKUP $CONF && sudo systemctl reload nginx"
else
  echo "✘ nginx -t не прошёл — возвращаю старый конфиг"
  cp "$BACKUP" "$CONF"
  rm -f /etc/nginx/conf.d/zhelezo-os-limits.conf
  nginx -t && systemctl reload nginx
  exit 1
fi
