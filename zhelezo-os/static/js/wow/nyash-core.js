// nyash: разбор командной строки и файловая система. Чистый модуль, проверяется в node (tools/test/nyash.test.mjs).
// Наружу не ходит и чужого кода не исполняет: строка превращается в список команд, файлы живут в хранилище гостя.

// ------------------------------------------------------------------ разбор строки
// 1) строка → слова и знаки. Слово: { t — текст, q — было ли в кавычках: тогда * не раскрываем }. Знак: { o }.
// Незакрытая кавычка — просто буква: «it's ok» в оболочке для людей не ошибка
function scan(line, vars) {
  const out = []; let word = null, i = 0;
  const put = (s, q) => { word ||= { t: '', q: false, from: i }; word.t += s; word.q ||= q; }, end = () => { if (word) out.push({ ...word, to: i }); word = null; };
  const varAt = j => { const m = /^\$(?:\{([\p{L}_][\p{L}\p{N}_]*)\}|([\p{L}_][\p{L}\p{N}_]*)|(\?))/u.exec(line.slice(j)); return m && { n: m[0].length, v: String(vars(m[1] || m[2] || m[3]) ?? '') }; };
  while (i < line.length) {
    const c = line[i];
    if (c === '\\' && i + 1 < line.length) { put(line[i + 1], true); i += 2; continue; }
    if (c === "'" || c === '"') {
      let j = i + 1, s = '';
      for (; j < line.length && line[j] !== c; j++) {
        if (c === '"' && line[j] === '\\' && '"\\$'.includes(line[j + 1] || ' ')) s += line[++j];
        else { const v = c === '"' && line[j] === '$' && varAt(j); if (v) { s += v.v; j += v.n - 1; } else s += line[j]; }
      }
      if (j < line.length) { put(s, true); i = j + 1; } else { put(c, false); i++; }
      continue;
    }
    if (c === '$') { const v = varAt(i); if (v) { const parts = v.v.split(/\s+/); parts.forEach((p, n) => { if (n) end(); if (p) put(p, false); }); i += v.n; continue; } }
    if (c === '#' && !word) break;
    if (/\s/.test(c)) { end(); i++; continue; }
    const o = /^(?:2>\s*\/dev\/null|2>&1)/.exec(!word ? line.slice(i) : '')?.[0] || ['&&', '||', '>>'].find(x => line.startsWith(x, i)) || (';|><&'.includes(c) ? c : '');
    if (o) { end(); if (!o.startsWith('2') && o !== '&') out.push({ o, from: i, to: i + o.length }); i += o.length; continue; }      // фона у нас нет: «&» просто выполнит
    put(c, false); i++;
  }
  end(); return out;
}
// 2) слова и знаки → [{ op: '' | ';' | '&&' | '||', pipe: [{ raw, words, out, app, inp }] }]. bad — почему не разобрали
export function parse(line, vars = () => '') {
  // src — кусок строки этой команды: переменные в ней раскрывают заново, когда до неё дойдёт очередь (X=1; echo $X)
  const list = []; let start = 0, op = '', pipe = [], cmd = null, want = '';
  const fail = t => ({ bad: t, list: [] }), close = at => { if (cmd) { cmd.raw = line.slice(cmd.from, at).trim(); pipe.push(cmd); cmd = null; } };
  for (const t of scan(line, vars)) {
    if (!t.o) { if (want) { if (want === '<') cmd.inp = t.t; else { cmd.out = t.t; cmd.app = want === '>>'; } want = ''; } else { cmd ||= { from: t.from, words: [], out: '', app: false, inp: '' }; cmd.words.push({ t: t.t, q: t.q }); } continue; }
    if (want) return fail('после перенаправления нужно имя файла');
    if (t.o === '>' || t.o === '>>' || t.o === '<') { if (!cmd) return fail(`перед «${t.o}» нужна команда`); want = t.o; continue; }
    if (!cmd) { if (t.o === ';' && !pipe.length && op !== '&&' && op !== '||') { op = list.length ? ';' : ''; continue; } return fail(`перед «${t.o}» нужна команда`); }
    close(t.from); if (t.o === '|') continue;
    list.push({ op, pipe, src: line.slice(start, t.from) }); pipe = []; op = t.o; start = t.to;
  }
  if (want) return fail('после перенаправления нужно имя файла');
  if (!cmd && (pipe.length || op === '&&' || op === '||')) return fail(`после «${pipe.length ? '|' : op}» нужна команда`);
  if (cmd) { close(line.length); list.push({ op, pipe, src: line.slice(start) }); }
  return { list };
}
// * и ? в имени файла
// Сопоставление идёт за один проход: сколько бы звёздочек ни было, терминал не задумается
export const globRe = mask => { const p = [...mask], any = c => c !== '/'; return { test(name) { const s = [...name]; let i = 0, j = 0, star = -1, mark = 0; while (i < s.length) { if (p[j] === '*') { star = j++; mark = i; } else if (j < p.length && (p[j] === s[i] || (p[j] === '?' && any(s[i])))) { i++; j++; } else if (star >= 0 && any(s[mark])) { j = star + 1; i = ++mark; } else return false; } while (p[j] === '*') j++; return j === p.length; } }; };

// ------------------------------------------------------------------ файлы
// Снизу — то, что было в системе с завода (base), сверху — правки гостя (over: путь → текст, { d: 1 } — папка, null — удалено).
// mounts: { '/путь': { list(), read(имя), write(имя, текст), remove(имя) } } — живые папки: рабочий стол, /proc.
// Методы, которые меняют, возвращают '' или причину: 'denied' | 'nodir' | 'isdir' | 'notdir' | 'nofile' | 'exists' | 'notempty' | 'full' | 'busy' | 'name'
// all — сколько букв займёт запись в хранилище целиком: предел сейва (save-core.js) больше, поэтому всё, что записалось, уедет и на дискете
export const FS_LIM = { files: 200, one: 20000, all: 60000, name: 60 };
export function createFs({ base, over = {}, mounts = {}, home, save = () => true, load = null, isRoot = () => false, moved = () => {}, keep = () => false, ownerOf = () => '' }) {
  const up = p => (p.lastIndexOf('/') > 0 ? p.slice(0, p.lastIndexOf('/')) : '/'), leaf = p => p.slice(p.lastIndexOf('/') + 1), join = (d, n) => (d === '/' ? '/' : d + '/') + n;
  // живая папка, в которой лежит p: { m, n — имя внутри }. Обычная держит только файлы, глубокая (deep: репозиторий) — и свои подпапки
  const mountOf = p => { const k = Object.keys(mounts).find(q => (mounts[q].deep ? p.startsWith(q + '/') : up(p) === q)); return k && { m: mounts[k], n: p.slice(k.length + 1) }; };
  const own = p => (Object.hasOwn(over, p) ? over[p] : undefined);
  function kind(p) {
    if (p === '/') return 'dir'; if (Object.hasOwn(mounts, p)) return 'dir'; const mt = mountOf(p); if (mt?.m.deep) return mt.m.kind(mt.n); if (mt?.m.has) return mt.m.has(mt.n) ? 'file' : null; if (mt) return mt.m.list().includes(mt.n) ? 'file' : mt.m.list().includes(mt.n + '/') ? 'dir' : null;
    const o = own(p); if (o !== undefined) return o === null ? null : typeof o === 'string' ? 'file' : 'dir';
    for (let d = up(p); d !== '/'; d = up(d)) if (own(d) === null) return null;      // папку удалили вместе со всем внутри
    return p in base.dirs ? 'dir' : base.has(p) ? 'file' : null;
  }
  function list(p) {
    if (Object.hasOwn(mounts, p)) return mounts[p].list('');
    const inner = mountOf(p); if (inner?.m.deep) return inner.m.list(inner.n);
    const names = new Set((kind(p) === 'dir' && own(p) === undefined ? base.list(p) : []).filter(n => kind(join(p, n.replace(/\/$/, '')))).map(n => n.replace(/\/$/, '')));
    for (const [k, v] of Object.entries(over)) if (up(k) === p && k !== '/' && v !== null) names.add(leaf(k));
    for (const k of Object.keys(mounts)) if (up(k) === p) names.add(leaf(k));
    return [...names].sort((a, b) => a.localeCompare(b)).map(n => (kind(join(p, n)) === 'dir' ? n + '/' : n));
  }
  const read = p => { const mt = mountOf(p); if (mt) return mt.m.read(mt.n) ?? ''; const o = own(p); return typeof o === 'string' ? o : String(base.read(p) ?? ''); };
  // чужое: либо за пределами дома, либо у файла (или папки над ним) другой хозяин
  const mine = p => p === home || p.startsWith(home + '/') || p === '/tmp' || p.startsWith('/tmp/'), alien = p => { for (let q = p; q.length > 1; q = up(q)) { const o = ownerOf(q); if (o) return o !== 'гость'; } return false; }, may = p => isRoot() || (mine(p) && !alien(p));
  const size = () => JSON.stringify(over).length;
  // записали — или вернули как было: браузер мог не дать места
  function set(changes, need = null) { const was = { ...over }; for (const [k, v] of Object.entries(changes)) { if (v === undefined) delete over[k]; else over[k] = v; } if (((Object.keys(over).length > FS_LIM.files || size() > FS_LIM.all) && JSON.stringify(over).length > JSON.stringify(was).length) || save(changes, need) === false) { for (const k of Object.keys(over)) delete over[k]; Object.assign(over, was); return 'full'; } return ''; }
  // соседняя вкладка тоже пишет: перед каждой командой берём свежее
  const sync = () => { if (!load) return; const now = load(); for (const k of Object.keys(over)) delete over[k]; Object.assign(over, now); };
  // несколько файлов разом: сначала проверяем всё, потом пишем одной записью. → '' | [путь, причина]
  function writeAll(map, drop = []) {
    sync(); const out = {}, made = new Set(), deep = new Map(), flat = [], cut = new Set(drop), here = p => (cut.has(p) ? null : kind(p)); const of = mt => { if (!deep.has(mt.m)) deep.set(mt.m, {}); return deep.get(mt.m); };
    for (const p of drop) { const k = kind(p), mt = mountOf(p); if (!k) continue; if (k === 'dir') return [p, 'isdir']; if (mt ? !(mt.m.apply || mt.m.remove) : !may(p)) return [p, 'denied']; if (keep(p)) return [p, 'busy']; if (mt?.m.apply) of(mt)[mt.n] = null; else if (mt) flat.push([p, null]); else out[p] = gone(p); }
    // папка, из которой убрали всё, не мешает положить на её место файл
    const empty = p => kind(p) === 'dir' && !mountOf(p) && !Object.keys(mounts).some(m => m === p || m.startsWith(p + '/')) && inside(p).every(q => cut.has(q) || kind(q) === 'dir');
    for (const [p, text] of Object.entries(map)) {
      const k = here(p), mt = mountOf(p); if (mt?.m.apply) { of(mt)[mt.n] = text; continue; } if (k === 'dir') { if (!empty(p)) return [p, 'isdir']; for (const q of inside(p)) if (kind(q) === 'dir') out[q] = gone(q); }
      if (mt ? !mt.m.write : !may(p)) return [p, 'denied']; if (k && keep(p)) return [p, 'busy']; if (!good(leaf(p))) return [p, 'name']; if (!mt && text.length > FS_LIM.one) return [p, 'full'];
      for (let d = up(p); !mt && here(d) !== 'dir' && !made.has(d); d = up(d)) { if (here(d)) return [p, 'nodir']; made.add(d); out[d] = { d: 1 }; } if (mt) flat.push([p, text]); else out[p] = text;
    }
    const back = [], undo = () => back.reverse().forEach(f => f());
    for (const [m, ch] of deep) { const restore = m.backup(), e = m.apply(ch); if (e) { undo(); return [Object.keys(ch)[0], e]; } back.push(restore); }
    for (const [p, text] of flat) { const was = kind(p) ? read(p) : null, e = text === null ? remove(p) : write(p, text); if (e) { undo(); return [p, e]; } back.push(() => (was === null ? remove(p) : write(p, was))); }
    const e = Object.keys(out).length ? set(out) : ''; if (e) { undo(); return [Object.keys(out)[0], e]; } return '';
  }
  const good = n => n && n.length <= FS_LIM.name && !/[\u0000-\u001f]/.test(n) && n !== '.' && n !== '..';
  const gone = p => (p in base.dirs || base.has(p) ? null : undefined);
  const inside = p => { const out = []; for (const n of list(p)) { const q = join(p, n.replace(/\/$/, '')); out.push(q); if (n.endsWith('/')) out.push(...inside(q)); } return out; };
  // expect — что лежало в файле, когда гость начал: в соседней вкладке успели поправить — не затираем
  function write(p, text, add = false, expect) {
    sync(); if (expect !== undefined && (kind(p) === 'file' ? read(p) : null) !== expect) return 'moved'; text = String(text); const k = kind(p); if (k === 'dir') return 'isdir'; if (kind(up(p)) !== 'dir') return 'nodir'; const mt = mountOf(p); if (!good(leaf(p)) && !(mt?.m.deep && leaf(p).length < 250)) return 'name';
    if (add && k && mt?.m.lazy?.(mt.n)) return 'lazy';
    if (mt) return mt.m.write ? mt.m.write(mt.n, (add && k ? read(p) : '') + text) || '' : 'denied';
    if (!may(p)) return 'denied'; if (k && keep(p)) return 'busy'; const all = (add && k ? read(p) : '') + text; if (all.length > FS_LIM.one) return 'full'; const e = set({ [p]: all }, expect === undefined ? null : { [p]: own(p) }); if (e && expect !== undefined) { sync(); if ((kind(p) === 'file' ? read(p) : null) !== expect) return 'moved'; } return e;
  }
  function mkdir(p, deep = false) { sync(); if (kind(p)) return deep && kind(p) === 'dir' ? '' : 'exists'; if (kind(up(p)) !== 'dir') { if (!deep || kind(up(p))) return 'nodir'; const e = mkdir(up(p), true); if (e) return e; } if (!good(leaf(p))) return 'name'; const mt = mountOf(p); if (mt?.m.mkdir) return mt.m.mkdir(mt.n); if (mt || !may(p)) return 'denied'; return set({ [p]: { d: 1 } }); }
  function remove(p, deep = false) {
    sync(); const k = kind(p); if (!k) return 'nofile'; const mt = mountOf(p); if (mt?.m.deep) return k === 'dir' && !deep && mt.m.list(mt.n).length ? 'notempty' : mt.m.remove ? mt.m.remove(mt.n) : 'denied'; if (mt) return k === 'dir' || !mt.m.remove ? 'denied' : mt.m.remove(mt.n) || '';
    if (Object.hasOwn(mounts, p) && mounts[p].drop) return deep ? mounts[p].drop() : 'notempty';
    if (p === '/' || p === home || p === '/tmp' || p === up(home) || Object.hasOwn(mounts, p)) return 'busy'; if (!may(p)) return 'denied'; if (keep(p)) return 'busy'; if (k === 'file') { const e = set({ [p]: gone(p) }); if (!e) moved(p, ''); return e; }
    const all = inside(p); if (all.length && !deep) return 'notempty'; if (!all.every(may)) return 'denied'; if (all.some(q => keep(q) || Object.hasOwn(mounts, q))) return 'busy'; const e = set(Object.fromEntries([p, ...all].map(q => [q, gone(q)]))); if (!e) moved(p, ''); return e;
  }
  const into = (from, to) => (kind(to) === 'dir' ? join(to, leaf(from)) : to);
  function copy(from, to, deep = false) {
    const k = kind(from); if (!k) return 'nofile'; to = into(from, to); if (to === from || to.startsWith(from + '/')) return 'busy'; const src = mountOf(from); if (src?.m.lazy?.(src.n)) return 'lazy'; if (k === 'file') return write(to, read(from)); if (!deep) return 'isdir';
    const all = inside(from), map = {}, dirs = [to]; for (const q of all) { const m = mountOf(q), t = to + q.slice(from.length); if (m?.m.lazy?.(m.n)) return 'lazy'; if (kind(q) === 'dir') dirs.push(t); else map[t] = read(q); } if (dirs.some(d => kind(d) === 'file')) return 'exists';
    if (kind(up(to)) !== 'dir') return 'nodir'; const e = Object.keys(map).length ? writeAll(map) : ''; if (e) return e[1]; for (const d of dirs) if (kind(d) !== 'dir') { const x = mkdir(d, true); if (x) return x; } return '';
  }
  // переезд одной записью: либо всё на новом месте, либо всё на старом
  // 'later' — место назначения записывается не сразу: скопировать, дождаться записи и только потом убрать исходник (moveLater в терминале)
  function move(from, to, now = false) {
    sync(); const k = kind(from); if (!k) return 'nofile'; to = into(from, to); if (to === from || to.startsWith(from + '/') || from === home || from === '/' || from === '/tmp' || from === up(home) || Object.hasOwn(mounts, from)) return 'busy';
    const all = [from, ...(k === 'dir' ? inside(from) : [])]; if (all.some(q => keep(q) || Object.hasOwn(mounts, q))) return 'busy'; if (!mountOf(from) && !all.every(may)) return 'denied'; const t = kind(to); if (t && (k === 'dir' || t === 'dir')) return 'exists'; if (t && keep(to)) return 'busy';
    const a = mountOf(from), b = mountOf(to); if (a && a.m === b?.m && a.m.rename) return a.m.rename(a.n, b.n); if (b?.m.repo && a?.m.repo !== b.m.repo && !now) return 'later'; if (a || b) { const e = copy(from, to, true); return e || remove(from, true); }
    if (kind(up(to)) !== 'dir') return 'nodir'; if (!good(leaf(to))) return 'name'; if (!may(to)) return 'denied'; const out = {}; for (const q of all) { out[to + q.slice(from.length)] = kind(q) === 'dir' ? { d: 1 } : read(q); } for (const q of all) out[q] = gone(q); const e = set(out); if (!e) moved(from, to); return e;
  }
  return { sync, writeAll, mountOf, may, kind, list, read, write, mkdir, remove, copy, move, inside, size, up, leaf, join, over };
}

// ------------------------------------------------------------------ обычные утилиты: текст на входе, текст на выходе
// fn({ a — слова, f — флаги (буквы), v — значения флагов, text — что пришло по конвейеру или из файлов, lines }) → текст
// need: сколько слов забрать до файлов; vals: флаги со значением. files: false — файлов не читает
const trimEnd = s => s.replace(/\n$/, ''), num = (x, d) => (/^-?\d+$/.test(x ?? '') ? parseInt(x, 10) : d), key = s => { const m = /-?\d+(?:[.,]\d+)?/.exec(s); return m ? parseFloat(m[0].replace(',', '.')) : 0; };
const fields = (spec, n) => spec.split(',').flatMap(p => { const m = /^(\d*)(-?)(\d*)$/.exec(p); if (!m) return []; const a = num(m[1], 1), b = m[2] ? num(m[3], n) : a; return Array.from({ length: Math.max(0, Math.min(b, n) - a + 1) }, (_, i) => a + i); });
const span = s => s.replace(/(.)-(.)/gu, (_, a, b) => { let o = ''; for (let i = a.codePointAt(0); i <= b.codePointAt(0) && o.length < 400; i++) o += String.fromCodePoint(i); return o; });
// Выражение гостя считает браузер, и прервать его нельзя. Поэтому: повтор внутри повтора и «или» под повтором не берём, а остальным
// меряем, во сколько шагов обойдётся самая длинная строка: каждое «сколько угодно» умножает работу на её длину
export function safeRe(src, flags = 'u', longest = 0) {
  const plain = src.replace(/\\./g, 'a').replace(/\[[^\]]*\]/g, 'a'), deep = s => { for (let q = s, n = 0; n < 40; n++) { const m = /\(([^()]*)\)(\*|\+|\{\d*,?\d*\}|\?)?/.exec(q); if (!m) return false; if (m[2] && m[2] !== '?' && /[*+|{?]/.test(m[1])) return true; q = q.slice(0, m.index) + (/[*+{]/.test(m[1]) ? 'a+' : /\|/.test(m[1]) ? 'a|' : 'a') + (m[2] || '') + q.slice(m.index + m[0].length); } return true; };
  if (src.length > 120 || deep(plain) || /\\[1-9k]/.test(src)) return null; const loops = (plain.match(/[*+]|\{\d*,?\d*\}/g) || []).length; if (loops > 1 && longest ** (loops + 1) > 3e8) return null;
  try { return new RegExp(src, flags); } catch { try { return new RegExp(src.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), flags); } catch { return null; } }
}
const longest = lines => lines.reduce((n, l) => Math.max(n, l.length), 0);
export const UTILS = {
  grep: { need: 1, run({ a, f, lines }) { const re = safeRe(f.F ? a[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : a[0], f.i ? 'iu' : 'u', longest(lines)); if (!re) return { err: 'слишком хитрое выражение' }; const hit = lines.map((l, i) => [i + 1, l]).filter(([, l]) => re.test(l) !== !!f.v); return { out: f.c ? String(hit.length) : hit.map(([n, l]) => (f.n ? `${n}:` : '') + l).join('\n'), code: hit.length ? 0 : 1 }; } },
  head: { vals: 'n', run: ({ v, f, lines }) => ({ out: lines.slice(0, num(v.n, num(Object.keys(f).filter(x => /\d/.test(x)).join(''), 10))).join('\n') }) },
  tail: { vals: 'n', run: ({ v, f, lines }) => { const n = num(v.n, num(Object.keys(f).filter(x => /\d/.test(x)).join(''), 10)); return { out: n ? lines.slice(-n).join('\n') : '' }; } },
  wc: { run({ f, text, lines }) { const r = [lines.length, text.split(/\s+/).filter(Boolean).length, [...text].length], pick = [f.l, f.w, f.c || f.m]; return { out: (pick.some(Boolean) ? r.filter((_, i) => pick[i]) : r).join('  ') }; } },
  sort: { run({ f, lines }) { let r = [...lines].sort(f.n ? (x, y) => key(x) - key(y) : (x, y) => x.localeCompare(y)); if (f.u) r = [...new Set(r)]; return { out: (f.r ? r.reverse() : r).join('\n') }; } },
  uniq: { run({ f, lines }) { const r = []; for (const l of lines) if (r.at(-1)?.[1] === l) r.at(-1)[0]++; else r.push([1, l]); return { out: r.filter(([n]) => (!f.d || n > 1) && (!f.u || n === 1)).map(([n, l]) => (f.c ? `${String(n).padStart(4)} ` : '') + l).join('\n') }; } },
  cut: { vals: 'dfc', run({ v, lines }) { const d = v.d || '\t'; if (!v.f && !v.c) return { err: 'нужен -f или -c, например: cut -d: -f1' }; return { out: lines.map(l => { const p = v.c ? [...l] : l.split(d); return fields(v.f || v.c, p.length).map(i => p[i - 1]).join(v.c ? '' : d); }).join('\n') }; } },
  tr: { need: a => (a[0]?.startsWith('-') ? 1 : 2), files: false, run({ a, f, text }) { const from = [...span(a[0] || '')], to = [...span(a[1] || '')]; if (f.d) return { out: [...text].filter(c => !from.includes(c)).join('') }; if (f.s) return { out: [...text].filter((c, i, s) => !(from.includes(c) && s[i - 1] === c)).join('') }; if (!to.length) return { err: 'на что менять? Например: tr а-я А-Я' }; return { out: [...text].map(c => { const i = from.indexOf(c); return i < 0 ? c : to[Math.min(i, to.length - 1)]; }).join('') }; } },
  sed: { need: 1, run({ a, f, lines }) { const s = a[0] || '', del = /^(\d+)(?:,(\d+))?([dp])$/.exec(s); if (del) { const x = +del[1], y = +(del[2] || del[1]), inn = i => i + 1 >= x && i + 1 <= y; return { out: lines.filter((_, i) => (del[3] === 'd' ? !inn(i) : f.n ? inn(i) : true)).join('\n') }; } const m = /^s(.)((?:\\.|(?!\1).)*)\1((?:\\.|(?!\1).)*)\1([gi]*)$/u.exec(s); if (!m) return { err: 'понимаю s/что/на что/g, 3d и -n 1,5p' }; const re = safeRe(m[2], (m[4].includes('g') ? 'g' : '') + (m[4].includes('i') ? 'i' : '') + 'u', longest(lines)); return re ? { out: lines.map(l => l.replace(re, m[3].replace(/\$/g, '$$$$').replace(/\\(\d)/g, '$$$1').replace(/&/g, '$$&'))).join('\n') } : { err: 'слишком хитрое выражение' }; } },
  rev: { run: ({ lines }) => ({ out: lines.map(l => [...l].reverse().join('')).join('\n') }) },
  tac: { run: ({ lines }) => ({ out: [...lines].reverse().join('\n') }) },
  nl: { run: ({ lines }) => ({ out: lines.map((l, i) => `${String(i + 1).padStart(4)}  ${l}`).join('\n') }) },
  fold: { vals: 'w', run({ v, lines }) { const w = Math.max(1, num(v.w, 40)); return { out: lines.flatMap(l => l.match(new RegExp(`.{1,${w}}`, 'gu')) || ['']).join('\n') }; } },
  column: { run({ lines }) { const r = lines.map(l => l.trim().split(/\s+/)), w = []; r.forEach(x => x.forEach((c, i) => { w[i] = Math.max(w[i] || 0, [...c].length); })); return { out: r.map(x => x.map((c, i) => c + ' '.repeat(w[i] - [...c].length)).join('  ').trimEnd()).join('\n') }; } },
  base64: { run({ f, text }) { try { return { out: f.d ? new TextDecoder().decode(Uint8Array.from(atob(text.replace(/\s/g, '')), c => c.charCodeAt(0))) : btoa(Array.from(new TextEncoder().encode(trimEnd(text)), c => String.fromCharCode(c)).join('')) }; } catch { return { err: 'это не base64' }; } } },
  seq: { need: 9, files: false, run({ a }) { const n = a.map(Number); if (!n.length || n.some(x => !Number.isFinite(x))) return { err: 'например: seq 5 или seq 2 2 10' }; const [from, step, to] = n.length === 1 ? [1, 1, n[0]] : n.length === 2 ? [n[0], n[0] <= n[1] ? 1 : -1, n[1]] : n, r = []; if (step) for (let x = from; (step > 0 ? x <= to : x >= to) && r.length < 1000; x += step) r.push(+x.toFixed(9)); return { out: r.join('\n') }; } },
  factor: { need: 9, files: false, run({ a }) { return { out: a.map(x => { let n = Number(x); if (!Number.isSafeInteger(n) || n < 2 || n > 1e12) return `${x}: не разложить`; const r = []; for (let d = 2; d * d <= n; d++) while (n % d === 0) { r.push(d); n /= d; } if (n > 1) r.push(n); return `${x}: ${r.join(' ')}`; }).join('\n') }; } },
  basename: { need: 1, files: false, run: ({ a }) => ({ out: (a[0] || '').replace(/\/+$/, '').split('/').pop() }) }, dirname: { need: 1, files: false, run: ({ a }) => ({ out: /\//.test(a[0] || '') ? a[0].replace(/\/[^/]*\/?$/, '') || '/' : '.' }) },
};
// Отделить флаги от слов. need и vals — из описания утилиты. → { a, f, v, files }
export function argsOf(U, words) {
  const a = [], f = {}, v = {}, files = []; let raw = false;
  for (let i = 0; i < words.length; i++) { const w = words[i]; if (!raw && w === '--') { raw = true; continue; } if (!raw && /^-\d+$/.test(w) && (U.vals || '').includes('n')) { v.n = w.slice(1); continue; } if (!raw && /^-[^-\s]/.test(w) && !(U.files === false && /^-\d/.test(w))) { let j = 1; for (; j < w.length; j++) { if ((U.vals || '').includes(w[j])) { v[w[j]] = w.slice(j + 1) || words[++i] || ''; break; } f[w[j]] = true; } continue; } a.push(w); }
  const need = typeof U.need === 'function' ? U.need(words) : U.need || 0; files.push(...a.splice(need)); return { a, f, v, files: U.files === false ? [] : files };
}
// → { out, err, code }. read(путь) → текст или { err }
export function runUtil(name, words, stdin, read) {
  const U = UTILS[name], p = argsOf(U, words); let text = stdin ?? '';
  if (typeof U.need === 'number' && U.need < 9 && p.a.length < U.need) return { err: 'не хватает слов. Справка: man ' + name, code: 2 };
  if (p.files.length) { const parts = []; for (const x of p.files) { const t = x === '-' ? stdin ?? '' : read(x); if (t && typeof t === 'object') return { err: `${x}: ${t.err}`, code: 1 }; parts.push(t); } text = parts.map((t, i) => (i < parts.length - 1 ? t.replace(/\n?$/, '\n') : t)).join(''); } else if (stdin === null && U.files !== false) return { err: 'нужен файл или конвейер: cat файл | ' + name, code: 2 };
  const t = trimEnd(text), r = U.run({ ...p, text: t, lines: t === '' ? [] : t.split('\n') }); return { code: r.err ? 2 : 0, ...r };
}
