#!/usr/bin/env bash
# Обновить уже установленную ЖелезоOS на сервере (запускать со своего компьютера):
#   bash deploy/deploy.sh user@server
# Данные Сервер-тян (/var/lib/zhelezo-os) не трогаются.
set -euo pipefail
HOST="${1:?Использование: bash deploy/deploy.sh user@server}"
cd "$(dirname "$0")/.."

tar czf - --exclude='__pycache__' server static deploy | ssh "$HOST" '
  set -e
  rm -rf /tmp/zhelezo-os && mkdir -p /tmp/zhelezo-os && tar xzf - -C /tmp/zhelezo-os
  sudo bash -c "rm -rf /opt/zhelezo-os/server /opt/zhelezo-os/static \
    && cp -r /tmp/zhelezo-os/server /tmp/zhelezo-os/static /opt/zhelezo-os/ \
    && chmod -R a+rX /opt/zhelezo-os \
    && systemctl restart zhelezo-os"
  rm -rf /tmp/zhelezo-os
  echo "Готово: ЖелезоOS обновлена"
'
