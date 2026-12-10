# Собирает пакет выкладки статики ЖелезоOS: только новые и изменённые файлы + суммы + скрипт применения.
#   python pack.py <static> <backup-static> <outdir> <label> <YYYYMMDD>
import hashlib, os, shutil, sys

static, backup, out, label, date = sys.argv[1:6]

def walk(root):
    res = {}
    for d, _, fs in os.walk(root):
        for f in fs:
            p = os.path.join(d, f)
            res[os.path.relpath(p, root).replace('\\', '/')] = p
    return res

def sha(p):
    with open(p, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()

cur, old = walk(static), walk(backup)
new = sorted(k for k in cur if k not in old)
changed = sorted(k for k in cur if k in old and sha(cur[k]) != sha(old[k]))
skip = [a.split('=', 1)[1] for a in sys.argv[6:] if a.startswith('--skip=')]
changed = [k for k in changed if k not in skip]

if os.path.exists(out):
    shutil.rmtree(out)
for k in new + changed:
    dst = os.path.join(out, 'static', k)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copyfile(cur[k], dst)

def w(name, text):
    with open(os.path.join(out, name), 'w', encoding='utf-8', newline='\n') as f:
        f.write(text)

w('new.list', ''.join(k + '\n' for k in new))
w('changed.list', ''.join(k + '\n' for k in changed))
w('old.sha256', ''.join(f'{sha(old[k])}  {k}\n' for k in changed))
w('new.sha256', ''.join(f'{sha(cur[k])}  {k}\n' for k in new + changed))

w('apply.sh', f'''#!/bin/bash
# Выкладка статики ЖелезоOS: {label}. Сверка базы -> бэкап -> новые файлы -> изменённые -> сверка. При сбое откат.
set -u
D="$HOME/deploy/{label}"; LIVE=/opt/zhelezo-os/static; COPY="$HOME/zhelezo-os/static"; BK="$HOME/backup-static-{date}-{label}"
cd "$D" || {{ echo "no deploy dir"; exit 1; }}
[ -s changed.list ] || [ -s new.list ] || {{ echo "nothing to deploy"; exit 1; }}
if [ -s changed.list ]; then ( cd "$LIVE" && sha256sum -c "$D/old.sha256" --quiet ) || {{ echo "BASE MISMATCH: live differs from the expected old version"; exit 1; }}; fi
while read -r f; do [ -e "$LIVE/$f" ] && {{ echo "NEW FILE ALREADY EXISTS on live: $f"; exit 1; }}; done < new.list
( cd "$D/static" && sha256sum -c "$D/new.sha256" --quiet ) || {{ echo "PACKAGE CORRUPT"; exit 1; }}
[ -e "$BK" ] && {{ echo "backup dir already exists: $BK"; exit 1; }}
mkdir -p "$BK" || exit 1
while read -r f; do mkdir -p "$BK/$(dirname "$f")" && cp -p "$LIVE/$f" "$BK/$f" || {{ echo "backup failed: $f"; exit 1; }}; done < changed.list
cp new.list changed.list old.sha256 new.sha256 "$BK/" || exit 1
rollback() {{
  echo "ROLLBACK: $1"
  while read -r f; do cp -p "$BK/$f" "$LIVE/$f"; cp -p "$BK/$f" "$COPY/$f"; done < changed.list
  while read -r f; do rm -f "$LIVE/$f" "$COPY/$f"; done < new.list
  exit 1
}}
for T in "$COPY" "$LIVE"; do
  while read -r f; do mkdir -p "$T/$(dirname "$f")" || rollback "mkdir $f"; cp "$D/static/$f" "$T/$f" || rollback "copy new $f"; chmod 644 "$T/$f"; done < new.list
done
for T in "$COPY" "$LIVE"; do
  while read -r f; do cp "$D/static/$f" "$T/$f" || rollback "copy changed $f"; done < changed.list
done
( cd "$LIVE" && sha256sum -c "$D/new.sha256" --quiet ) || rollback "verify live"
( cd "$COPY" && sha256sum -c "$D/new.sha256" --quiet ) || rollback "verify home copy"
echo "DEPLOY OK: $(wc -l < new.list) new, $(wc -l < changed.list) changed. Backup: $BK"
''')

print('new:', *new, sep='\n  ')
print('changed:', *changed, sep='\n  ')
