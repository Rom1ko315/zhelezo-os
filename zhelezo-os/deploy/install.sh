#!/usr/bin/env bash
# Первая установка ЖелезоOS на Ubuntu с nginx. Запускать на сервере:
#   sudo bash deploy/install.sh example.com www.example.com
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then echo "Нужен sudo"; exit 1; fi
DOMAINS="${*:?Использование: sudo bash install.sh example.com [www.example.com]}"
SRC="$(cd "$(dirname "$0")/.." && pwd)"
APP=/opt/zhelezo-os

command -v python3 >/dev/null || { apt-get update && apt-get install -y python3; }
command -v nginx   >/dev/null || { echo "nginx не найден"; exit 1; }

echo "→ Копирую файлы в $APP"
mkdir -p "$APP"
rm -rf "$APP/server" "$APP/static"
cp -r "$SRC/server" "$SRC/static" "$APP/"
find "$APP" -name '__pycache__' -prune -exec rm -rf {} +
chmod -R a+rX "$APP"

if [ ! -f /etc/zhelezo-os.env ]; then
  echo "→ Генерирую токен администратора (для удаления записей гостевой)"
  umask 077
  echo "ZHELEZO_ADMIN_TOKEN=$(openssl rand -hex 24)" > /etc/zhelezo-os.env
fi

echo "→ Сервис systemd"
cp "$SRC/deploy/zhelezo-os.service" /etc/systemd/system/zhelezo-os.service
systemctl daemon-reload
systemctl enable zhelezo-os >/dev/null
systemctl restart zhelezo-os

if [ -f /etc/nginx/sites-available/zhelezo-os ]; then
  echo "→ Конфиг nginx уже есть (возможно, с HTTPS от certbot) — не трогаю"
else
  echo "→ Сайт nginx для: $DOMAINS"
  sed "s/__DOMAIN__/$DOMAINS/" "$SRC/deploy/nginx.conf.template" > /etc/nginx/sites-available/zhelezo-os
fi
ln -sf /etc/nginx/sites-available/zhelezo-os /etc/nginx/sites-enabled/zhelezo-os
nginx -t
systemctl reload nginx

sleep 1
if curl -fsS http://127.0.0.1:8787/api/ping >/dev/null; then echo "✔ Бэкенд отвечает"; else echo "✘ Бэкенд не отвечает: journalctl -u zhelezo-os -n 50"; exit 1; fi

echo
echo "Готово! Осталось HTTPS (если ещё нет):"
echo "  sudo apt install -y certbot python3-certbot-nginx"
echo "  sudo certbot --nginx $(for d in $DOMAINS; do printf -- '-d %s ' "$d"; done)"
