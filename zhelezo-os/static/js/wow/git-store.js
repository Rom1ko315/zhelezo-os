// Загруженные репозитории. В localStorage им тесно, поэтому живут в IndexedDB этого браузера и на дискету не переезжают.
// Терминал работает с копией в памяти (файловая система у него синхронная), а изменённое записывается одним куском.
// Запись: { id — имя папки, uid — экземпляр (удалили и создали снова — уже другой), v — версия, full, branch, from, base: { id, m, u, w, tree, list: [{ p, mode, sha, size }] },
//           work: Map(путь → текст | { lazy: отпечаток, size }), dirs: [пустые папки], b: Map(отпечаток → текст), c: [коммиты], s: { путь: отпечаток | '' } }
// Две вкладки. Запись и удаление сверяют uid и версию в той же транзакции. Разошлись — своё не теряем и чужое не затираем: наша версия ложится рядом отдельной папкой.
import { bus } from '../util.js';
import { hold } from '../unsaved.js';

export const LIM = { file: 300000, all: 4e6, files: 3000, commits: 500 };
// номер правки и то, что лежит на диске, живут отдельно от самой записи: в хранилище они не едут
const all = new Map(), meta = new WeakMap(), gone = new Map(), M = r => { let m = meta.get(r); if (!m) meta.set(r, m = { n: 0, done: 0, disk: null }); return m; };
const newUid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10), world = () => globalThis.zosWorld, WIPE = 'zos-git-wipe';
let db = null, tried = null, memory = false, era = 0;
const ask = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
// одна транзакция: fn ставит запросы; любое исключение отменяет всё
function tx(mode, fn) { return new Promise((ok, no) => { let t, out; try { t = db.transaction(['ver', 'repos'], mode); } catch (e) { no(e); return; } t.oncomplete = () => ok(out); t.onerror = t.onabort = () => no(t.error || new Error('abort')); const stop = e => { try { t.abort(); } catch { /* уже отменена */ } no(e); }; try { Promise.resolve(fn(t.objectStore('ver'), t.objectStore('repos'), t)).then(v => { out = v; }, stop); } catch (e) { stop(e); } }); }
async function opened() {
  const d = await (tried ||= new Promise(ok => { try { const r = globalThis.indexedDB.open('zos-git', 1); r.onupgradeneeded = () => { r.result.createObjectStore('repos', { keyPath: 'id' }); r.result.createObjectStore('ver'); }; r.onsuccess = () => { db = r.result; db.onversionchange = () => { db.close(); db = null; tried = null; }; ok(db); }; r.onerror = r.onblocked = () => ok(null); } catch { ok(null); } }).then(q => { memory = !q; if (!q) tried = null; return q; })); if (!d) return null;
    // «Сбросить всё» могло не дождаться нас: отметка лежит в localStorage, пока обе таблицы не опустели. Не вышло стереть — старого не показываем и нового туда не кладём
  if (world()?.read?.(WIPE)) { try { await tx('readwrite', (v, r) => { v.clear(); r.clear(); }); world().write(WIPE, null); } catch { return null; } } return d;
}
export const lasting = async () => !!await opened() && !memory;
const dirty = r => M(r).n !== M(r).done, guard = () => hold('git', [...all.values()].some(dirty));
export const unsavedRepos = () => [...all.values()].filter(dirty).map(r => r.id);
// Соседняя вкладка могла поправить, добавить или удалить репозиторий: перечитываем изменённое, в ту же самую запись: её держат открытые окна терминала. Свои незаписанные правки не трогаем: о расхождении скажет запись
export async function refresh() {
  if (!await opened()) return; const t0 = era, had = new Map([...all.values()].map(r => [r, M(r).disk])), now = await tx('readonly', async (ver) => { const [k, v] = await Promise.all([ask(ver.getAllKeys()), ask(ver.getAll())]); return new Map(k.map((id, i) => [id, v[i]])); });
  // пока читали, здесь могли сбросить мир, удалить папку или записать новую: прочитанное раньше этого уже не новость
  if (t0 !== era) return; for (const r of [...all.values()]) if (!now.has(r.id) && !dirty(r) && had.has(r) && had.get(r) === M(r).disk) all.delete(r.id);
  for (const [id, v] of now) { const r = all.get(id), d = r && M(r).disk; if (gone.has(id) || (r && (dirty(r) || (d && d.uid === v.uid && d.v === v.v)))) continue; const q = await tx('readonly', (_, s) => ask(s.get(id))), was = all.get(id), mine = was && M(was).disk; if (t0 !== era) return; if (gone.has(id) || (mine && q && mine.uid === q.uid && mine.v >= q.v)) continue; if (q && q.uid === v.uid && !(was && dirty(was))) { let r1 = q; if (was && was.uid === q.uid) { for (const k of Object.keys(was)) if (!(k in q)) delete was[k]; r1 = Object.assign(was, q); } M(r1).disk = { uid: q.uid, v: q.v }; all.set(id, r1); } }
}
let line = Promise.resolve(), soon = 0;
// → [[имя, 'space' | 'copy' | 'asleep' | 'kept', новое имя?]] — что пошло не так
export const flush = () => { clearTimeout(soon); return (line = line.then(flushNow, flushNow)); };
async function flushNow() {
  const bad = []; if (![...all.values()].some(dirty) && !gone.size) return bad; const asleep = () => !!world()?.stale(), tired = why => [...all.values()].filter(dirty).map(r => [r.id, why]); if (asleep()) return tired('asleep');
  // хранилища нет совсем — об этом сказали при загрузке; есть, но не поддалось — говорим каждый раз
  if (!await opened()) { gone.clear(); return memory ? bad : tired('space'); }
  for (const [id, r] of [...gone]) {
    if (asleep()) return tired('asleep'); const disk = M(r).disk; gone.delete(id); if (!disk) continue;
    try { const same = await tx('readwrite', async (ver, s) => { const v = await ask(ver.get(id)); if (v && (v.uid !== disk.uid || v.v !== disk.v)) return false; ver.delete(id); s.delete(id); return true; }); if (!same) bad.push([id, 'kept']); } catch { if (!all.has(id)) { all.set(id, r); bad.push([id, 'space']); } }
  }
  for (const r of [...all.values()]) for (let from = r.id, k = 2; dirty(r) && all.get(r.id) === r;) {
    // снимок целиком: пока транзакция ждёт, команда в соседнем окне может дописать коммит, и на диск легла бы смесь старого с новым
    const m = M(r), n = m.n, next = { ...r, work: new Map(r.work), b: new Map(r.b), c: [...r.c], s: { ...r.s }, dirs: [...r.dirs], v: (m.disk?.v || 0) + 1 };
    let same; try { same = await tx('readwrite', async (ver, s) => { const v = await ask(ver.get(r.id)); if (asleep()) return null; if (m.disk ? !v || v.uid !== m.disk.uid || v.v !== m.disk.v : v) return false; s.put(next); ver.put({ uid: next.uid, v: next.v }, r.id); return true; }); } catch { bad.push([from, 'space', r.id]); break; }
    if (same === null) { bad.push([from, 'asleep', r.id]); break; }
    if (same) { m.disk = { uid: next.uid, v: next.v }; r.v = next.v; m.done = n; if (from !== r.id) { bad.push([from, 'copy', r.id]); from = r.id; } continue; }
    if (all.get(r.id) !== r) break;      // папку успели удалить и здесь
    // пока мы правили, в соседней вкладке записали своё или удалили папку: наше переезжает в соседнюю папку, чужое остаётся как есть
    all.delete(r.id); while (all.has(`${from}-${k}`)) k++; r.id = `${from}-${k++}`; r.uid = newUid(); m.disk = null; all.set(r.id, r);
  }
  guard(); return bad;
}
const SAY = { space: (id, to = id) => `~/${to}: в браузере нет места, изменения пока только в этой вкладке. Не закрывай её: унеси коммиты командой git bundle`, asleep: (id, to = id) => `~/${to}: мир уснул или сменился в соседнем окне, изменения остались только в этой вкладке`, copy: (id, to) => `~/${id} изменили или удалили в соседней вкладке. Твоя версия сохранена рядом: ~/${to}`, kept: id => `~/${id} успели изменить в соседней вкладке, поэтому он не удалён` };
export const tell = ([id, why, to]) => SAY[why](id, to);
// программа на весь экран может работать часами, поэтому пишем и не дожидаясь конца команды; об отказе говорим сразу
export const touch = r => { M(r).n++; guard(); clearTimeout(soon); soon = setTimeout(() => flush().then(bad => bad.forEach(b => bus.emit('toast', { icon: '📦', title: 'git', text: tell(b), ms: 12000 }))), 700); };
export const repos = () => [...all.values()];
export const repoAt = id => all.get(id) || null;
export const isLive = r => all.get(r.id) === r;
export function add(r) { const q = { v: 0, ...r, uid: newUid() }; all.set(q.id, q); touch(q); return q; }
// удаляем ровно то, что видел гость: если в соседней вкладке с тех пор записали своё, оно останется
export function drop(id) { const r = all.get(id); if (!r) return; all.delete(id); gone.set(id, r); guard(); }
// отметку о сбросе разбирает opened(), и второй раз чистить нельзя: соседняя вкладка могла уже записать новое
bus.on('reset', () => { const marked = !!world()?.read?.(WIPE); era++; all.clear(); gone.clear(); guard(); opened().then(async d => { if (!d || marked) return; await tx('readwrite', (v, r) => { v.clear(); r.clear(); }); }).catch(() => {}); });

const weight = work => { let n = 0; for (const t of work.values()) if (typeof t === 'string') n += t.length; return n; }, odd = p => /(^|\/)(\.git[ .]*|git~1|__proto__|\.\.?)(\/|$)/i.test(p);
// годится ли такой набор файлов: имена, размер, и чтобы ни один файл не оказался заодно и папкой
function wrong(work, was) { if (work.size > LIM.files && work.size > was.size) return 'full'; const w = weight(work); if (w > LIM.all && w > weight(was)) return 'full'; const dirs = new Set(); for (const p of work.keys()) for (let i = p.indexOf('/'); i > 0; i = p.indexOf('/', i + 1)) dirs.add(p.slice(0, i)); for (const p of work.keys()) if (dirs.has(p)) return 'isdir'; return ''; }
// репозиторий как папка терминала (mounts в nyash-core.js, глубокая: со своими подпапками)
export const mountOf = r => ({
  deep: true, repo: r,
  kind(p) { if (!p) return 'dir'; if (r.work.has(p)) return 'file'; if (r.dirs.includes(p)) return 'dir'; const q = p + '/'; for (const k of r.work.keys()) if (k.startsWith(q)) return 'dir'; return r.dirs.some(d => d.startsWith(q)) ? 'dir' : null; },
  list(p) { const q = p ? p + '/' : '', out = new Set(); for (const k of [...r.work.keys(), ...r.dirs.map(d => d + '/')]) if (k.startsWith(q) && k.length > q.length) { const t = k.slice(q.length), i = t.indexOf('/'); out.add(i < 0 ? t : t.slice(0, i + 1)); } return [...out].sort((a, b) => a.localeCompare(b)); },
  read(p) { const t = r.work.get(p); return typeof t === 'string' ? t : null; },
  lazy: p => { const t = r.work.get(p); return t && typeof t === 'object' ? t : null; },
  // несколько файлов разом: { путь: текст | { lazy, size } | null — убрать }. Либо всё, либо ничего
  // папку успели удалить или заменить в другом окне — писать уже некуда
  apply(map) { if (!isLive(r)) return 'moved'; const work = new Map(r.work); for (const [p, t] of Object.entries(map)) if (t === null) work.delete(p); for (const [p, t] of Object.entries(map)) if (t !== null) { if (odd(p)) return 'denied'; if (typeof t === 'string' && t.length > LIM.file) return 'full'; work.set(p, t); } const e = wrong(work, r.work); if (e) return e; r.work = work; r.dirs = r.dirs.filter(d => ![...work.keys()].some(p => p === d || p.startsWith(d + '/') || d.startsWith(p + '/'))); touch(r); return ''; },
  write(p, text) { return this.apply({ [p]: text }); },
  // запомнить всё как есть и уметь вернуть: для операций из нескольких шагов
  backup() { const work = new Map(r.work), dirs = [...r.dirs]; return () => { r.work = work; r.dirs = dirs; touch(r); }; },
  mkdir(p) { if (!isLive(r)) return 'moved'; if (odd(p)) return 'denied'; r.dirs = [...r.dirs, p]; touch(r); return ''; },
  remove(p) { if (!isLive(r)) return 'moved'; const q = p + '/'; for (const k of [...r.work.keys()]) if (k === p || k.startsWith(q)) r.work.delete(k); r.dirs = r.dirs.filter(d => d !== p && !d.startsWith(q)); const up = p.slice(0, Math.max(0, p.lastIndexOf('/'))); if (up && this.kind(up) !== 'dir') r.dirs.push(up); touch(r); return ''; },
});
