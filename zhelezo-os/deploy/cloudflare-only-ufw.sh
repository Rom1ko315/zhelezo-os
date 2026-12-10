#!/usr/bin/env bash
# Пускать на 80/443 только Cloudflare: сервер нельзя будет открыть напрямую по IP.
#   sudo bash cloudflare-only-ufw.sh          применить или обновить список (и поставить еженедельное обновление)
#   sudo bash cloudflare-only-ufw.sh --undo   откат: снова открыть 80/443 для всех
# SSH (22) и прочие правила не трогаются.
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo "Нужен sudo"; exit 1; }
command -v ufw >/dev/null || { echo "ufw не установлен"; exit 1; }
ufw status | grep -q "Status: active" || { echo "ufw выключен — включи его сначала"; exit 1; }

TAG="cloudflare"

# номера правил с пометкой cloudflare, источник которых не входит в список "$1" (по убыванию)
stale_rules() {
  ufw status numbered | python3 -c '
import re, sys
keep = set(sys.argv[1].split())
nums = []
for line in sys.stdin:
    m = re.match(r"^\[\s*(\d+)\]\s+.*?ALLOW IN\s+(\S+)\s+#\s*'"$TAG"'\s*$", line.rstrip())
    if m and m.group(2) not in keep:
        nums.append(int(m.group(1)))
print(" ".join(str(n) for n in sorted(nums, reverse=True)))
' "$1"
}

if [ "${1:-}" = "--undo" ]; then
  echo "→ Открываю 80/443 для всех (Nginx Full)"
  ufw allow 'Nginx Full' >/dev/null
  for n in $(stale_rules ""); do ufw --force delete "$n" >/dev/null; done
  rm -f /etc/cron.weekly/cloudflare-ufw
  echo "✔ Откат выполнен"; ufw status | grep -E "80|443" || true
  exit 0
fi

echo "→ Скачиваю список адресов Cloudflare"
V4=$(curl -fsS --max-time 15 https://www.cloudflare.com/ips-v4 || true)
V6=$(curl -fsS --max-time 15 https://www.cloudflare.com/ips-v6 || true)
NETS=""
for n in $V4 $V6; do
  [[ "$n" =~ ^[0-9a-fA-F:.]+/[0-9]{1,3}$ ]] && NETS="$NETS $n"
done
COUNT=$(wc -w <<< "$NETS")
if [ "$COUNT" -lt 10 ]; then
  echo "✘ Список Cloudflare не скачался или подозрительно короткий ($COUNT) — ничего не меняю"; exit 1
fi
echo "   диапазонов: $COUNT"

echo "→ Разрешаю 80/443 для Cloudflare"
for n in $NETS; do
  ufw allow proto tcp from "$n" to any port 80,443 comment "$TAG" >/dev/null
done

STALE=$(stale_rules "$NETS")
if [ -n "$STALE" ]; then
  echo "→ Удаляю устаревшие адреса Cloudflare: правила $STALE"
  for n in $STALE; do ufw --force delete "$n" >/dev/null; done
fi

if ufw status | grep -q "Nginx Full"; then
  echo "→ Закрываю общий доступ к 80/443 (Nginx Full)"
  ufw --force delete allow 'Nginx Full' >/dev/null
fi
if ufw status | grep -E "^(80|443)[/ ,]" | grep -qv "$TAG"; then
  echo "⚠ Остались другие правила для 80/443 без пометки cloudflare — проверь: sudo ufw status numbered"
fi

# еженедельное обновление списка
SELF="$(readlink -f "$0")"
if [ "$SELF" != "/usr/local/sbin/cloudflare-only-ufw" ]; then
  install -m 755 "$SELF" /usr/local/sbin/cloudflare-only-ufw
fi
cat > /etc/cron.weekly/cloudflare-ufw <<'CRON'
#!/bin/sh
/usr/local/sbin/cloudflare-only-ufw >/var/log/cloudflare-ufw.log 2>&1
CRON
chmod 755 /etc/cron.weekly/cloudflare-ufw

echo
echo "✔ Готово: на 80/443 пускается только Cloudflare ($COUNT диапазонов), список обновляется раз в неделю."
echo "  Откат: sudo cloudflare-only-ufw --undo"
