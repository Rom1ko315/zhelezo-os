# Английская версия ЖелезоOS: собирает static/en/ из русских исходников и словарей i18n/en/.
#
#   python tools/i18n.py extract [--prune]   дописать в словари строки, которых там ещё нет (en: null)
#   python tools/i18n.py build               собрать static/en/
#   python tools/i18n.py check               проверка перед выкладкой: всё переведено, static/en/ свежий,
#                                            кириллицы нет, каждый JS-файл разбирается node
#   python tools/i18n.py todo [файл]         показать непереведённые строки
#   python tools/i18n.py sheet <файл> [--todo]   пронумерованный список строк файла (и готовых переводов)
#   python tools/i18n.py merge <файл>        влить рабочий лист i18n/en/_work/<файл>.json:
#                                            [[номер, "начало русской строки", "перевод"], ...]
#   python tools/i18n.py verify <файл>       проверить один файл в памяти, ничего не записывая
#
# Как это устроено
#   * Русские файлы в static/ — единственный исходник. static/en/ руками не правится: он пересобирается.
#   * i18n/en/<путь>.json — список {"ru": ..., "en": ...} в порядке появления в файле.
#       JS:   единица — строковый литерал целиком ('…', "…" или `…`), в котором есть кириллица.
#             В шаблонной строке выражения ${…} переносятся в перевод дословно или номером: ${0}, ${1}…
#             (номер — порядковый номер выражения в русской строке). Переставлять можно, терять нельзя.
#             Экранировать кавычки в "en" не нужно, это делает сборка.
#       HTML: единица — строка файла (без отступа), в которой есть кириллица. Разметку внутри сохранять.
#       CSS:  единица — строка в кавычках (content: "…").
#     "en": null  — ещё не переведено (check не пройдёт).
#     "cyr": true — в переводе нарочно оставлена кириллица (сборка запишет её \u-кодами).
#   * i18n/en/_common.json — {"ru": "en"}: запасной словарь для коротких общих строк (JS и CSS).
#   * i18n/en/<путь>.patch — правки кода для английской сборки там, где логика завязана на русский
#     (склонения, 'ru-RU', пути, ввод с клавиатуры). Формат блока:
#         # зачем эта правка
#         <<<<<<< 1            (сколько раз должно встретиться; по умолчанию 1)
#         что искать
#         =======
#         на что заменить
#         >>>>>>>
#     Правки применяются до перевода. {{u:текст}} в замене превращается в \u-коды: так пишутся значения,
#     которые лежат в localStorage и должны совпадать с русской версией байт в байт.
#     Если блок не нашёлся ровно столько раз, сколько заявлено, сборка падает.
#   * i18n/en/_overlay/ — файлы, которые кладутся в static/en/ как есть (есть только в английской версии).
#   * Комментарии в собранные файлы не попадают (строки при этом не сдвигаются).
import hashlib, json, os, re, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', 'zhelezo-os')
STATIC = os.path.normpath(os.path.join(ROOT, 'static'))
DICT = os.path.normpath(os.path.join(ROOT, 'i18n', 'en'))
OUT = os.path.join(STATIC, 'en')
TEXT_EXT = ('.js', '.html', '.css')
SKIP_COPY = {'og.png', 'og.jpg', 'og-en.jpg'}   # картинки превью лежат в корне сайта, ссылки на них абсолютные
CYR = re.compile('[Ѐ-ӿ]')
GUIL = re.compile('[«»]')


FORBIDDEN = [
    ("'api/", 'путь к API без ../: английская версия уйдёт в демо-режим'),
    ('`api/', 'путь к API без ../: английская версия уйдёт в демо-режим'),
    ('"api/', 'путь к API без ../: английская версия уйдёт в демо-режим'),
    ("'../../api/", 'путь к API со страницы «паутины»: в en/ нужен ../../../api/'),
    ('ru-RU', 'русская локаль дат и чисел'),
    ("['ru']", 'русская локаль'),
    ('b > 1 && b < 5', 'русское склонение по числу'),
    (".replace('.', ',')", 'десятичная запятая'),
    ('«', 'кавычки-ёлочки'),
    ('»', 'кавычки-ёлочки'),
    ('<html lang="ru"', 'язык страницы'),
]


class Fail(Exception):
    pass


# ---------------------------------------------------------------- файлы
def sources():
    res = []
    for d, dirs, fs in os.walk(STATIC):
        if os.path.normpath(d) == os.path.normpath(STATIC):
            dirs[:] = [x for x in dirs if x != 'en']
        for f in fs:
            p = os.path.join(d, f)
            if f == 'stats.html' and d == STATIC:      # страница с цифрами сразу пишется на двух языках, английская лежит в _overlay
                continue
            res.append(os.path.relpath(p, STATIC).replace('\\', '/'))
    return sorted(res)


def read(path):
    with open(path, 'rb') as f:
        b = f.read()
    crlf = b.count(b'\r\n')
    lf = b.count(b'\n') - crlf
    return b.decode('utf-8').replace('\r\n', '\n'), crlf >= lf and crlf > 0


def write(path, text, crlf):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if crlf:
        text = text.replace('\n', '\r\n')
    with open(path, 'wb') as f:
        f.write(text.encode('utf-8'))


def uesc(s):
    return ''.join('\\u%04x' % ord(c) if CYR.match(c) else c for c in s)


def hesc(s):
    return ''.join('&#x%x;' % ord(c) if CYR.match(c) else c for c in s)


# ---------------------------------------------------------------- словари
def load_common():
    p = os.path.join(DICT, '_common.json')
    if not os.path.isfile(p):
        return {}
    with open(p, encoding='utf-8') as f:
        return json.load(f)


def dict_path(rel):
    return os.path.join(DICT, rel.replace('/', os.sep) + '.json')


def load_dict(rel):
    p = dict_path(rel)
    if not os.path.isfile(p):
        return []
    with open(p, encoding='utf-8') as f:
        try:
            data = json.load(f)
        except json.JSONDecodeError as e:
            raise Fail(f'{p}: битый JSON: {e}')
    if not isinstance(data, list):
        raise Fail(f'{p}: ожидался список')
    return data


def save_dict(rel, entries):
    p = dict_path(rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf-8', newline='\n') as f:
        f.write('[\n' + ',\n'.join(json.dumps(e, ensure_ascii=False) for e in entries) + '\n]\n')


def load_patches(rel):
    p = os.path.join(DICT, rel.replace('/', os.sep) + '.patch')
    if not os.path.isfile(p):
        return []
    with open(p, encoding='utf-8') as f:
        lines = f.read().replace('\r\n', '\n').split('\n')
    res, i = [], 0
    while i < len(lines):
        ln = lines[i]
        if ln.startswith('<<<<<<<'):
            cnt = int(ln[7:].strip() or 1)
            find, repl, i = [], [], i + 1
            while i < len(lines) and lines[i] != '=======':
                find.append(lines[i]); i += 1
            i += 1
            while i < len(lines) and lines[i] != '>>>>>>>':
                repl.append(lines[i]); i += 1
            if i >= len(lines):
                raise Fail(f'{p}: блок не закрыт')
            res.append(('\n'.join(find), '\n'.join(repl), cnt))
        elif ln.strip() and not ln.startswith('#'):
            raise Fail(f'{p}:{i + 1}: строка вне блока (комментарии начинаются с #)')
        i += 1
    return res


def apply_patches(rel, src):
    # сначала правки файла, потом _global.patch: общие правки для всех JS-файлов (русское склонение,
    # десятичная запятая, пути к API); счётчик у общих не проверяется
    for find, repl, cnt in load_patches(rel):
        n = src.count(find)
        if n != cnt:
            raise Fail(f'{rel}: правка нашлась {n} раз вместо {cnt}:\n    {find[:160]!r}')
        repl = re.sub(r'\{\{u:(.*?)\}\}', lambda m: uesc(m.group(1)), repl)
        src = src.replace(find, repl)
    if rel.endswith('.js'):
        for find, repl, _ in load_patches('_global'):
            src = src.replace(find, repl)
    return src


# ---------------------------------------------------------------- разбор JS
REGEX_PREV = set('(,=:[!&|?{};+-*%<>~^')
REGEX_WORDS = {'return', 'typeof', 'case', 'in', 'of', 'delete', 'void', 'throw', 'new', 'do', 'else', 'yield', 'await'}
IDENT = re.compile(r'[A-Za-z0-9_$Ѐ-ӿ]')


def scan_js(s, i=0, in_tpl=False):
    """Возвращает (токены, позиция). Токены: ('code', текст), ('comment', текст),
    ('str', кавычка, содержимое), ('tpl', [('q', текст) | ('e', токены, исходный текст)])."""
    toks, buf, depth = [], [], 0
    prev = ''          # последний значимый символ: по нему отличаем деление от регулярки

    def flush():
        if buf:
            toks.append(('code', ''.join(buf))); buf.clear()

    def prev_word():
        m = re.search(r'([A-Za-z_$][\w$]*)\s*$', ''.join(buf))
        return m.group(1) if m else ''

    n = len(s)
    while i < n:
        c = s[i]
        if c == '/' and s.startswith('//', i):
            j = s.find('\n', i)
            j = n if j < 0 else j
            flush(); toks.append(('comment', s[i:j])); i = j
        elif c == '/' and s.startswith('/*', i):
            j = s.find('*/', i + 2)
            j = n if j < 0 else j + 2
            flush(); toks.append(('comment', s[i:j])); i = j
        elif c in '\'"':
            j = i + 1
            while j < n and s[j] != c:
                if s[j] == '\\':
                    j += 1
                elif s[j] == '\n':
                    raise Fail(f'незакрытая строка около: {s[i:i + 60]!r}')
                j += 1
            flush(); toks.append(('str', c, s[i + 1:j])); i = j + 1; prev = 'x'
        elif c == '`':
            parts, j, q = [], i + 1, []
            while j < n and s[j] != '`':
                if s[j] == '\\':
                    q.append(s[j:j + 2]); j += 2
                elif s.startswith('${', j):
                    parts.append(('q', ''.join(q))); q = []
                    inner, k = scan_js(s, j + 2, True)
                    parts.append(('e', inner, s[j + 2:k]))
                    j = k + 1
                else:
                    q.append(s[j]); j += 1
            parts.append(('q', ''.join(q)))
            flush(); toks.append(('tpl', parts)); i = j + 1; prev = 'x'
        elif c == '/':
            is_re = prev == '' or prev in REGEX_PREV or (IDENT.match(prev) and prev_word() in REGEX_WORDS)
            if prev == '}':
                is_re = True
            if is_re:
                j, cls = i + 1, False
                while j < n:
                    if s[j] == '\\':
                        j += 1
                    elif s[j] == '\n':
                        raise Fail(f'незакрытая регулярка около: {s[i:i + 60]!r}')
                    elif s[j] == '[':
                        cls = True
                    elif s[j] == ']':
                        cls = False
                    elif s[j] == '/' and not cls:
                        break
                    j += 1
                j += 1
                while j < n and s[j].isalpha():
                    j += 1
                buf.append(s[i:j]); i = j; prev = 'x'
            else:
                buf.append(c); i += 1; prev = c
        else:
            if in_tpl:
                if c == '{':
                    depth += 1
                elif c == '}':
                    if depth == 0:
                        flush()
                        return toks, i
                    depth -= 1
            buf.append(c); i += 1
            if not c.isspace():
                prev = c
    if in_tpl:
        raise Fail('незакрытое ${ в шаблонной строке')
    flush()
    return toks, i


def tpl_raw(parts):
    return ''.join(p[1] if p[0] == 'q' else '${' + p[2] + '}' for p in parts)


def tpl_own(parts):
    return ''.join(p[1] for p in parts if p[0] == 'q')


def blank(comment):
    return '\n' * comment.count('\n')


def esc_quotes(s, q):
    out, i = [], 0
    while i < len(s):
        if s[i] == '\\' and i + 1 < len(s):
            out.append(s[i:i + 2]); i += 2; continue
        if s[i] == q:
            out.append('\\')
        if s[i] == '\n' and q != '`':
            raise Fail(f'перевод строки внутри перевода в кавычках {q}: {s[:60]!r} (нужно \\\\n в JSON)')
        out.append(s[i]); i += 1
    return ''.join(out)


def split_tpl(text):
    """Режет сырой текст шаблона на куски текста и исходники выражений."""
    parts, q, j, n = [], [], 0, len(text)
    while j < n:
        if text[j] == '\\':
            q.append(text[j:j + 2]); j += 2
        elif text.startswith('${', j):
            inner, k = scan_js(text, j + 2, True)
            parts.append(('q', ''.join(q))); q = []
            parts.append(('e', text[j + 2:k]))
            j = k + 1
        else:
            q.append(text[j]); j += 1
    parts.append(('q', ''.join(q)))
    return parts


class Tr:
    """Переводчик одного файла: помнит, чего не хватило."""

    def __init__(self, rel, common):
        self.rel = rel
        self.entries = load_dict(rel)
        self.map = {}
        for e in self.entries:
            if not isinstance(e, dict) or 'ru' not in e:
                raise Fail(f'{rel}: запись словаря без "ru": {e!r}')
            self.map[e['ru']] = e
        self.common = common
        self.units = []        # все единицы файла по порядку
        self.missing = []
        self.used = set()

    def lookup(self, ru, common_ok=True):
        self.units.append(ru)
        e = self.map.get(ru)
        if e is not None and e.get('en') is not None:
            self.used.add(ru)
            return e['en'], bool(e.get('cyr'))
        if common_ok and ru in self.common:
            return self.common[ru], False
        self.missing.append(ru)
        return None, False

    def check_en(self, ru, en, cyr):
        if CYR.search(en) and not cyr:
            raise Fail(f'{self.rel}: в переводе осталась кириллица (если так задумано — "cyr": true):\n    {ru[:100]!r}\n    {en[:100]!r}')


def emit_js(toks, tr):
    out = []
    for t in toks:
        if t[0] == 'code':
            out.append(t[1])
        elif t[0] == 'comment':
            out.append(blank(t[1]))
        elif t[0] == 'str':
            q, body = t[1], t[2]
            if body == 'ru-RU':                    # даты, время и числа: 24 часа, «12 November», 1,234
                body = 'en-GB'
            if CYR.search(body):
                en, cyr = tr.lookup(body)
                if en is not None:
                    tr.check_en(body, en, cyr)
                    body = esc_quotes(uesc(en) if cyr else en, q)
            elif GUIL.search(body):                # «${x}» без кириллицы — не единица перевода, но кавычки меняем
                body = esc_quotes(GUIL.sub('"', body), q)
            out.append(q + body + q)
        else:
            parts = t[1]
            exprs = [(p[2], emit_js(p[1], tr)) for p in parts if p[0] == 'e']
            raw = tpl_raw(parts)
            it = iter(exprs)
            plain = '`' + ''.join(GUIL.sub('"', p[1]) if p[0] == 'q' else '${' + next(it)[1] + '}' for p in parts) + '`'
            if CYR.search(tpl_own(parts)):
                en, cyr = tr.lookup(raw, common_ok=False)
                if en is None:
                    out.append(plain)
                    continue
                left = list(exprs)
                res = []
                for p in split_tpl(en):
                    if p[0] == 'q':
                        if CYR.search(p[1]) and not cyr:
                            raise Fail(f'{tr.rel}: в переводе осталась кириллица:\n    {raw[:100]!r}\n    {en[:100]!r}')
                        res.append(esc_quotes(uesc(p[1]) if cyr else p[1], '`'))
                        continue
                    src = p[1]
                    hit = None
                    if re.fullmatch(r'\d+', src.strip()) and int(src) < len(exprs) and not any(e[0] == src for e in exprs):
                        hit = exprs[int(src)]
                        if hit in left:
                            left.remove(hit)
                    else:
                        for e in left:
                            if e[0] == src:
                                hit = e; left.remove(e); break
                        if hit is None:
                            for e in exprs:        # одно выражение можно повторить
                                if e[0] == src:
                                    hit = e; break
                    if hit is None:
                        raise Fail(f'{tr.rel}: в переводе выражение ${{{src}}}, которого нет в исходной строке:\n    {raw[:140]!r}')
                    res.append('${' + hit[1] + '}')
                if left:
                    raise Fail(f'{tr.rel}: в переводе потеряно выражение ${{{left[0][0]}}}:\n    {raw[:140]!r}')
                out.append('`' + ''.join(res) + '`')
            else:
                out.append(plain)
    return ''.join(out)


# ---------------------------------------------------------------- CSS и HTML
def emit_css(src, tr):
    out, i, n = [], 0, len(src)
    while i < n:
        c = src[i]
        if src.startswith('/*', i):
            j = src.find('*/', i + 2)
            j = n if j < 0 else j + 2
            out.append(blank(src[i:j])); i = j
        elif c in '\'"':
            j = i + 1
            while j < n and src[j] != c:
                if src[j] == '\\':
                    j += 1
                j += 1
            body = src[i + 1:j]
            if CYR.search(body):
                en, cyr = tr.lookup(body)
                if en is not None:
                    tr.check_en(body, en, cyr)
                    body = esc_quotes(en, c)
            out.append(c + body + c); i = j + 1
        else:
            out.append(c); i += 1
    return ''.join(out)


def strip_html_comments(src):
    src = re.sub(r'<!--.*?-->', lambda m: blank(m.group(0)), src, flags=re.S)

    def style(m):
        return m.group(1) + re.sub(r'/\*.*?\*/', lambda c: blank(c.group(0)), m.group(2), flags=re.S) + m.group(3)
    return re.sub(r'(<style[^>]*>)(.*?)(</style>)', style, src, flags=re.S)


def emit_html(src, tr):
    src = src.replace('<html lang="ru">', '<html lang="en">')
    out = []
    for ln in strip_html_comments(src).split('\n'):
        key = ln.strip()
        if key and CYR.search(key):
            en, cyr = tr.lookup(key, common_ok=False)
            if en is not None:
                tr.check_en(key, en, cyr)
                ln = ln[:len(ln) - len(ln.lstrip())] + (hesc(en) if cyr else en)
        out.append(ln)
    return '\n'.join(out)


def translate(rel, common):
    src, crlf = read(os.path.join(STATIC, rel))
    src = apply_patches(rel, src)
    tr = Tr(rel, common)
    try:
        if rel.endswith('.js'):
            toks, _ = scan_js(src)
            out = emit_js(toks, tr)
        elif rel.endswith('.css'):
            out = emit_css(src, tr)
        else:
            out = emit_html(src, tr)
    except Fail as e:
        raise Fail(f'{rel}: {e}' if not str(e).startswith(rel) else str(e))
    return out, crlf, tr


# ---------------------------------------------------------------- команды
def build(out_dir=OUT, quiet=False):
    common = load_common()
    files, missing, stale_entries, leftovers = {}, {}, {}, []
    for rel in sources():
        if rel.endswith(TEXT_EXT):
            text, crlf, tr = translate(rel, common)
            files[rel] = ('text', text, crlf)
            if tr.missing:
                missing[rel] = tr.missing
            dead = [e['ru'] for e in tr.entries if e['ru'] not in set(tr.units)]
            if dead:
                stale_entries[rel] = dead
            for no, ln in enumerate(text.split('\n'), 1):
                if CYR.search(ln) and not any(m in ln for m in tr.missing):
                    leftovers.append(f'{rel}:{no}: {ln.strip()[:120]}')
        elif rel not in SKIP_COPY:
            files[rel] = ('copy', os.path.join(STATIC, rel), None)
    over = os.path.join(DICT, '_overlay')
    for d, _, fs in os.walk(over):
        for f in fs:
            p = os.path.join(d, f)
            rel = os.path.relpath(p, over).replace('\\', '/')
            if rel.endswith(TEXT_EXT):
                text, crlf = read(p)
                if rel.endswith('.js'):            # кириллица в файлах только для английской версии — \u-кодами
                    toks, _ = scan_js(text)
                    text = uesc(''.join(t[1] if t[0] == 'code' else blank(t[1]) if t[0] == 'comment' else
                                        t[1] + t[2] + t[1] if t[0] == 'str' else '`' + tpl_raw(t[1]) + '`' for t in toks))
                files[rel] = ('text', text, True)
            else:
                files[rel] = ('copy', p, None)
    if os.path.isdir(out_dir):
        shutil.rmtree(out_dir)
    for rel, (kind, a, crlf) in files.items():
        dst = os.path.join(out_dir, rel.replace('/', os.sep))
        if kind == 'text':
            write(dst, a, crlf)
        else:
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            shutil.copyfile(a, dst)
    if not quiet:
        print(f'собрано: {len(files)} файлов -> {os.path.relpath(out_dir, os.path.join(ROOT, ".."))}')
    return files, missing, stale_entries, leftovers


def cmd_extract(prune):
    common = load_common()
    added = 0
    for rel in sources():
        if not rel.endswith(TEXT_EXT):
            continue
        _, _, tr = translate(rel, common)
        have = {e['ru'] for e in tr.entries}
        seen, new = set(), []
        order = {}
        for i, u in enumerate(tr.units):
            order.setdefault(u, i)
        for u in tr.units:
            if u in seen:
                continue
            seen.add(u)
            if u not in have and u in tr.missing:
                new.append({'ru': u, 'en': None})
        entries = tr.entries
        if prune:
            entries = [e for e in entries if e['ru'] in seen]
        if new or (prune and len(entries) != len(tr.entries)):
            entries = sorted(entries + new, key=lambda e: order.get(e['ru'], 10 ** 9))
            save_dict(rel, entries)
            added += len(new)
            print(f'{rel}: +{len(new)}')
    print(f'добавлено строк без перевода: {added}')


def node_check(path, rel):
    with open(path, 'rb') as f:
        code = f.read()
    for flags in (['--input-type=module'], []):
        r = subprocess.run(['node', *flags, '--check', '-'], input=code, capture_output=True)
        if r.returncode == 0:
            return None
    return r.stderr.decode('utf-8', 'replace').strip().split('\n')


def tree_hash(root):
    res = {}
    for d, _, fs in os.walk(root):
        for f in fs:
            p = os.path.join(d, f)
            with open(p, 'rb') as fh:
                res[os.path.relpath(p, root).replace('\\', '/')] = hashlib.sha256(fh.read()).hexdigest()
    return res


def cmd_check():
    tmp = tempfile.mkdtemp(prefix='zos-en-')
    bad = 0
    try:
        files, missing, dead, leftovers = build(tmp, quiet=True)
        for rel, items in missing.items():
            bad += len(items)
            print(f'НЕТ ПЕРЕВОДА  {rel}: {len(items)}')
            for u in items[:5]:
                print(f'      {u[:110]!r}')
        for ln in leftovers:
            bad += 1
            print(f'КИРИЛЛИЦА  {ln}')
        for rel, items in dead.items():
            print(f'лишние записи словаря (python tools/i18n.py extract --prune)  {rel}: {len(items)}')
        for rel, (kind, _, _) in sorted(files.items()):
            if rel.endswith('.js'):
                err = node_check(os.path.join(tmp, rel.replace('/', os.sep)), rel)
                if err:
                    bad += 1
                    print(f'СИНТАКСИС  en/{rel}: ' + ' | '.join(err[:6]))
        # следы русской версии, которые словарём не ловятся: общие правки (_global.patch) счётчиком не проверяются,
        # поэтому новый вид вызова (например, fetch(`api/…`)) мог пройти мимо них и тихо сломать английскую версию
        for rel, (kind, text, _) in sorted(files.items()):
            if kind != 'text':
                continue
            for pat, why in FORBIDDEN:
                if pat in text:
                    no = text.count('\n', 0, text.find(pat)) + 1
                    bad += 1
                    print(f'ОСТАТОК  en/{rel}:{no}: {pat!r} — {why}')
        cur = tree_hash(OUT) if os.path.isdir(OUT) else {}
        new = tree_hash(tmp)
        diff = sorted(k for k in set(cur) | set(new) if cur.get(k) != new.get(k))
        if diff:
            bad += 1
            print(f'static/en/ устарел ({len(diff)} файлов, например {diff[:4]}): python tools/i18n.py build')
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    print('английская версия: ' + ('ОК' if not bad else f'проблем: {bad}'))
    return 1 if bad else 0


def cmd_todo(only):
    common = load_common()
    total = 0
    for rel in sources():
        if not rel.endswith(TEXT_EXT) or (only and only != rel):
            continue
        _, _, tr = translate(rel, common)
        miss = list(dict.fromkeys(tr.missing))
        if miss:
            total += len(miss)
            print(f'{rel}: {len(miss)}')
            if only:
                for u in miss:
                    print('   ', u)
    print('всего без перевода:', total)


def unit_list(rel):
    """Единицы файла по порядку, без повторов, с номером строки исходника."""
    _, _, tr = translate(rel, {})
    src, _ = read(os.path.join(STATIC, rel))
    src = apply_patches(rel, src)
    res, seen = [], set()
    for u in tr.units:
        if u in seen:
            continue
        seen.add(u)
        pos = src.find(u)
        res.append((u, src.count('\n', 0, pos) + 1 if pos >= 0 else 0))
    return res, tr


def cmd_sheet(rel, only_todo):
    units, tr = unit_list(rel)
    for i, (u, line) in enumerate(units):
        e = tr.map.get(u)
        done = e is not None and e.get('en') is not None
        if only_todo and done:
            continue
        print(f'#{i} L{line} | {u}')
        if done:
            print(f'      = {e["en"]}')
    print(f'--- {rel}: {len(units)} единиц')


def cmd_merge(rel):
    """Вливает рабочий лист i18n/en/_work/<путь>.json: [[номер, "начало русской строки", "перевод"], ...]."""
    wp = os.path.join(DICT, '_work', rel.replace('/', os.sep) + '.json')
    with open(wp, encoding='utf-8') as f:
        try:
            rows = json.load(f)
        except json.JSONDecodeError as e:
            raise Fail(f'{wp}: битый JSON: {e}')
    units, tr = unit_list(rel)
    by_ru = {e['ru']: e for e in tr.entries}
    bad = 0
    all_ru = [u for u, _ in units]
    for row in rows:
        # короткая форма без номера: ["русская строка или её однозначное начало", "перевод"]
        if isinstance(row, list) and len(row) in (2, 3) and isinstance(row[0], str) and isinstance(row[1], str):
            head = row[0]
            hits = [i for i, u in enumerate(all_ru) if u == head] or [i for i, u in enumerate(all_ru) if u.startswith(head)]
            if len(hits) != 1:
                print(f'  {head[:50]!r}: подходит строк: {len(hits)} (нужна ровно одна)'); bad += 1; continue
            row = [hits[0], all_ru[hits[0]], row[1]] + row[2:]
        if not (isinstance(row, list) and len(row) in (3, 4) and isinstance(row[0], int)):
            print(f'  строка листа не по форме: {row!r}'[:160]); bad += 1; continue
        i, head, en = row[0], row[1], row[2]
        if i < 0 or i >= len(units):
            print(f'  #{i}: такого номера нет'); bad += 1; continue
        ru = units[i][0]
        if not isinstance(head, str) or len(head) < min(8, len(ru)) or not ru.startswith(head):
            print(f'  #{i}: начало не совпадает с исходной строкой: {head!r} / {ru[:40]!r}'); bad += 1; continue
        if not isinstance(en, str):
            print(f'  #{i}: перевод не строка'); bad += 1; continue
        e = by_ru.get(ru)
        if e is None:
            e = {'ru': ru, 'en': None}
            by_ru[ru] = e
        e['en'] = en
        if len(row) == 4 and row[3] == 'cyr':
            e['cyr'] = True
    order = {u: i for i, (u, _) in enumerate(units)}
    save_dict(rel, sorted(by_ru.values(), key=lambda e: order.get(e['ru'], 10 ** 9)))
    print(f'{rel}: влито {len(rows) - bad} из {len(rows)}' + (f', отклонено {bad}' if bad else ''))
    return cmd_verify(rel) or bad


def cmd_verify(rel):
    """Проверяет один файл в памяти, ничего не записывая."""
    text, _, tr = translate(rel, load_common())
    bad = 0
    miss = list(dict.fromkeys(tr.missing))
    if miss:
        bad += len(miss)
        print(f'  без перевода: {len(miss)} (python tools/i18n.py sheet {rel} --todo)')
    else:
        for no, ln in enumerate(text.split('\n'), 1):
            if CYR.search(ln):
                bad += 1
                print(f'  кириллица в коде, строка {no}: {ln.strip()[:120]}')
    if rel.endswith('.js'):
        tmp = tempfile.NamedTemporaryFile(delete=False, suffix='.js')
        tmp.write(text.encode('utf-8')); tmp.close()
        try:
            err = node_check(tmp.name, rel)
        finally:
            os.unlink(tmp.name)
        if err:
            bad += 1
            print('  СИНТАКСИС: ' + ' | '.join(err[:8]))
    print(f'  {rel}: ' + ('ОК' if not bad else f'проблем: {bad}'))
    return bad


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    try:
        if cmd == 'sheet':
            cmd_sheet(sys.argv[2], '--todo' in sys.argv)
        elif cmd == 'merge':
            sys.exit(1 if cmd_merge(sys.argv[2]) else 0)
        elif cmd == 'verify':
            sys.exit(1 if cmd_verify(sys.argv[2]) else 0)
        elif cmd == 'extract':
            cmd_extract('--prune' in sys.argv)
        elif cmd == 'build':
            _, missing, _, leftovers = build()
            n = sum(len(v) for v in missing.values())
            if n or leftovers:
                print(f'внимание: без перевода {n}, кириллица вне словаря: {len(leftovers)} (python tools/i18n.py check)')
        elif cmd == 'check':
            sys.exit(cmd_check())
        elif cmd == 'todo':
            cmd_todo(sys.argv[2] if len(sys.argv) > 2 else None)
        else:
            print(__doc__ or 'extract | build | check | todo')
            sys.exit(2)
    except Fail as e:
        print('ОШИБКА:', e)
        sys.exit(1)


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main()
