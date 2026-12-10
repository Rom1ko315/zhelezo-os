# Проверки перед выкладкой статики ЖелезоOS.
#   python check.py <static> <backup-static>
# 1) окончания строк: новые файлы -> CRLF; изменённые -> как в бэкапе (чистый CRLF восстанавливается, смешанные только отчёт)
# 2) правило кеша: новый/изменённый модуль не импортирует из уже существовавшего файла имя, которого там не было
# 3) новые сетевые вызовы (fetch/XHR/WebSocket/EventSource/sendBeacon) в новых и изменённых файлах
# 4) списки: новые файлы и изменённые файлы (для порядка выкладки)
# 5) английская версия (static/en/): полнота перевода и свежесть сборки — то же, что python i18n.py check
import hashlib, os, re, sys
sys.stdout.reconfigure(encoding='utf-8')

static, backup = sys.argv[1], sys.argv[2]
fix = '--fix' in sys.argv
TEXT = ('.js', '.css', '.html', '.md', '.txt', '.svg', '.json')

def walk(root):
    out = {}
    for d, _, fs in os.walk(root):
        for f in fs:
            p = os.path.join(d, f)
            out[os.path.relpath(p, root).replace('\\', '/')] = p
    return out

def sha(p):
    with open(p, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()

cur, old = walk(static), walk(backup)
new = sorted(k for k in cur if k not in old)
changed = sorted(k for k in cur if k in old and sha(cur[k]) != sha(old[k]))
gone = sorted(k for k in old if k not in cur)

def eol(b):
    crlf = b.count(b'\r\n')
    lf = b.count(b'\n') - crlf
    return crlf, lf

problems = 0
for k in new + changed:
    if not k.endswith(TEXT) or k.startswith('en/'):     # en/ собирает tools/i18n.py: окончания строк там как в исходнике
        continue
    with open(cur[k], 'rb') as f:
        b = f.read()
    crlf, lf = eol(b)
    if k in old:
        with open(old[k], 'rb') as f:
            ocrlf, olf = eol(f.read())
        want = 'crlf' if (ocrlf and not olf) else 'lf' if (olf and not ocrlf) else 'mixed'
    else:
        want = 'crlf'
    if want == 'crlf' and lf:
        if fix:
            b2 = re.sub(rb'(?<!\r)\n', b'\r\n', b)
            with open(cur[k], 'wb') as f:
                f.write(b2)
            print(f'EOL fixed  {k}: {lf} lone LF -> CRLF')
        else:
            print(f'EOL  {k}: {lf} lone LF in a CRLF file (run with --fix)'); problems += 1
    elif want == 'lf' and crlf:
        print(f'EOL  {k}: {crlf} CRLF in an LF file'); problems += 1
    elif want == 'mixed':
        print(f'EOL  {k}: backup is mixed (crlf={ocrlf}, lf={olf}); now crlf={crlf}, lf={lf} - check by hand')

# после возможной правки окончаний списки changed могли измениться
cur = walk(static)
changed = sorted(k for k in cur if k in old and sha(cur[k]) != sha(old[k]))

IMP = re.compile(r'import\s*(?:\{([^}]*)\}|(\w+))?\s*(?:from\s*)?[\'"]([^\'"]+)[\'"]', re.S)
def exports_of(text):
    names = set(re.findall(r'export\s+(?:async\s+)?(?:const|let|var|function\*?|class)\s+([A-Za-z_$][\w$]*)', text))
    # «export const W = 192, H = 160;» — несколько имён в одном объявлении
    for decl in re.findall(r'export\s+(?:const|let|var)\s+([^;\n]*)', text):
        names.update(re.findall(r'(?:^|,)\s*([A-Za-z_$][\w$]*)\s*=', decl))
    for grp in re.findall(r'export\s*\{([^}]*)\}', text):
        for part in grp.split(','):
            part = part.strip()
            if part:
                names.add(part.split(' as ')[-1].strip())
    return names

for k in new + changed:
    if not k.endswith('.js'):
        continue
    with open(cur[k], encoding='utf-8') as f:
        text = f.read()
    for names, default, target in IMP.findall(text):
        if not target.startswith('.'):
            continue
        tp = os.path.normpath(os.path.join(os.path.dirname(k), target)).replace('\\', '/')
        if tp not in cur:
            print(f'IMPORT  {k}: {target} -> {tp} does not exist'); problems += 1
            continue
        want = [n.strip().split(' as ')[0].strip() for n in (names or '').split(',') if n.strip()]
        with open(cur[tp], encoding='utf-8') as f:
            have_now = exports_of(f.read())
        for n in want:
            if n not in have_now:
                print(f'IMPORT  {k}: {n} is not exported by {tp}'); problems += 1
        if tp in old:
            with open(old[tp], encoding='utf-8') as f:
                have_old = exports_of(f.read())
            for n in want:
                if n in have_now and n not in have_old:
                    print(f'CACHE  {k}: imports NEW export "{n}" from pre-existing {tp}'); problems += 1

NET = re.compile(r'\bfetch\s*\(|XMLHttpRequest|new\s+WebSocket|new\s+EventSource|sendBeacon')
for k in new + changed:
    if not k.endswith(('.js', '.html')):
        continue
    with open(cur[k], encoding='utf-8') as f:
        now = len(NET.findall(f.read()))
    was = 0
    if k in old:
        with open(old[k], encoding='utf-8') as f:
            was = len(NET.findall(f.read()))
    elif k.startswith('en/') and k[3:] in cur:      # английская версия: сетевых вызовов должно быть столько же, сколько в исходнике
        with open(cur[k[3:]], encoding='utf-8') as f:
            was = len(NET.findall(f.read()))
    if now > was:
        # --allow-net=путь: новые сетевые вызовы в этом файле задуманы (например, опросы форума)
        if any(a == '--allow-net=' + k for a in sys.argv):
            print(f'NET (allowed)  {k}: network calls {was} -> {now}')
        else:
            print(f'NET  {k}: network calls {was} -> {now}'); problems += 1

print('--- new files (deploy first):')
for k in new: print('  ' + k)
print('--- changed files:')
for k in changed: print('  ' + k)
if gone:
    print('--- missing vs backup:')
    for k in gone: print('  ' + k)
# 5) английская версия: всё переведено, static/en/ собран из текущих исходников, кириллицы и ошибок синтаксиса нет
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import i18n
print('--- english (tools/i18n.py check):')
try:
    problems += i18n.cmd_check()
except i18n.Fail as e:
    print('ОШИБКА:', e); problems += 1
print('PROBLEMS:', problems)
sys.exit(1 if problems else 0)
