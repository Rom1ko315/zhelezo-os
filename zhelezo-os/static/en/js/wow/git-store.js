




import { bus } from '../util.js';
import { hold } from '../unsaved.js';

export const LIM = { file: 300000, all: 4e6, files: 3000, commits: 500 };

const all = new Map(), meta = new WeakMap(), gone = new Map(), M = r => { let m = meta.get(r); if (!m) meta.set(r, m = { n: 0, done: 0, disk: null }); return m; };
const newUid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10), world = () => globalThis.zosWorld, WIPE = 'zos-git-wipe';
let db = null, tried = null, memory = false, era = 0;
const ask = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

function tx(mode, fn) { return new Promise((ok, no) => { let t, out; try { t = db.transaction(['ver', 'repos'], mode); } catch (e) { no(e); return; } t.oncomplete = () => ok(out); t.onerror = t.onabort = () => no(t.error || new Error('abort')); const stop = e => { try { t.abort(); } catch {  } no(e); }; try { Promise.resolve(fn(t.objectStore('ver'), t.objectStore('repos'), t)).then(v => { out = v; }, stop); } catch (e) { stop(e); } }); }
async function opened() {
  const d = await (tried ||= new Promise(ok => { try { const r = globalThis.indexedDB.open('zos-git', 1); r.onupgradeneeded = () => { r.result.createObjectStore('repos', { keyPath: 'id' }); r.result.createObjectStore('ver'); }; r.onsuccess = () => { db = r.result; db.onversionchange = () => { db.close(); db = null; tried = null; }; ok(db); }; r.onerror = r.onblocked = () => ok(null); } catch { ok(null); } }).then(q => { memory = !q; if (!q) tried = null; return q; })); if (!d) return null;
    
  if (world()?.read?.(WIPE)) { try { await tx('readwrite', (v, r) => { v.clear(); r.clear(); }); world().write(WIPE, null); } catch { return null; } } return d;
}
export const lasting = async () => !!await opened() && !memory;
const dirty = r => M(r).n !== M(r).done, guard = () => hold('git', [...all.values()].some(dirty));
export const unsavedRepos = () => [...all.values()].filter(dirty).map(r => r.id);

export async function refresh() {
  if (!await opened()) return; const t0 = era, had = new Map([...all.values()].map(r => [r, M(r).disk])), now = await tx('readonly', async (ver) => { const [k, v] = await Promise.all([ask(ver.getAllKeys()), ask(ver.getAll())]); return new Map(k.map((id, i) => [id, v[i]])); });
  
  if (t0 !== era) return; for (const r of [...all.values()]) if (!now.has(r.id) && !dirty(r) && had.has(r) && had.get(r) === M(r).disk) all.delete(r.id);
  for (const [id, v] of now) { const r = all.get(id), d = r && M(r).disk; if (gone.has(id) || (r && (dirty(r) || (d && d.uid === v.uid && d.v === v.v)))) continue; const q = await tx('readonly', (_, s) => ask(s.get(id))), was = all.get(id), mine = was && M(was).disk; if (t0 !== era) return; if (gone.has(id) || (mine && q && mine.uid === q.uid && mine.v >= q.v)) continue; if (q && q.uid === v.uid && !(was && dirty(was))) { let r1 = q; if (was && was.uid === q.uid) { for (const k of Object.keys(was)) if (!(k in q)) delete was[k]; r1 = Object.assign(was, q); } M(r1).disk = { uid: q.uid, v: q.v }; all.set(id, r1); } }
}
let line = Promise.resolve(), soon = 0;

export const flush = () => { clearTimeout(soon); return (line = line.then(flushNow, flushNow)); };
async function flushNow() {
  const bad = []; if (![...all.values()].some(dirty) && !gone.size) return bad; const asleep = () => !!world()?.stale(), tired = why => [...all.values()].filter(dirty).map(r => [r.id, why]); if (asleep()) return tired('asleep');
  
  if (!await opened()) { gone.clear(); return memory ? bad : tired('space'); }
  for (const [id, r] of [...gone]) {
    if (asleep()) return tired('asleep'); const disk = M(r).disk; gone.delete(id); if (!disk) continue;
    try { const same = await tx('readwrite', async (ver, s) => { const v = await ask(ver.get(id)); if (v && (v.uid !== disk.uid || v.v !== disk.v)) return false; ver.delete(id); s.delete(id); return true; }); if (!same) bad.push([id, 'kept']); } catch { if (!all.has(id)) { all.set(id, r); bad.push([id, 'space']); } }
  }
  for (const r of [...all.values()]) for (let from = r.id, k = 2; dirty(r) && all.get(r.id) === r;) {
    
    const m = M(r), n = m.n, next = { ...r, work: new Map(r.work), b: new Map(r.b), c: [...r.c], s: { ...r.s }, dirs: [...r.dirs], v: (m.disk?.v || 0) + 1 };
    let same; try { same = await tx('readwrite', async (ver, s) => { const v = await ask(ver.get(r.id)); if (asleep()) return null; if (m.disk ? !v || v.uid !== m.disk.uid || v.v !== m.disk.v : v) return false; s.put(next); ver.put({ uid: next.uid, v: next.v }, r.id); return true; }); } catch { bad.push([from, 'space', r.id]); break; }
    if (same === null) { bad.push([from, 'asleep', r.id]); break; }
    if (same) { m.disk = { uid: next.uid, v: next.v }; r.v = next.v; m.done = n; if (from !== r.id) { bad.push([from, 'copy', r.id]); from = r.id; } continue; }
    if (all.get(r.id) !== r) break;      
    
    all.delete(r.id); while (all.has(`${from}-${k}`)) k++; r.id = `${from}-${k++}`; r.uid = newUid(); m.disk = null; all.set(r.id, r);
  }
  guard(); return bad;
}
const SAY = { space: (id, to = id) => `~/${to}: the browser is out of space, the changes live only in this tab. Don't close it: take your commits out with git bundle`, asleep: (id, to = id) => `~/${to}: the world fell asleep or changed in another window, the changes live only in this tab`, copy: (id, to) => `~/${id} was changed or deleted in another tab. Your version is saved next to it: ~/${to}`, kept: id => `~/${id} was changed in another tab in the meantime, so it was not deleted` };
export const tell = ([id, why, to]) => SAY[why](id, to);

export const touch = r => { M(r).n++; guard(); clearTimeout(soon); soon = setTimeout(() => flush().then(bad => bad.forEach(b => bus.emit('toast', { icon: '📦', title: 'git', text: tell(b), ms: 12000 }))), 700); };
export const repos = () => [...all.values()];
export const repoAt = id => all.get(id) || null;
export const isLive = r => all.get(r.id) === r;
export function add(r) { const q = { v: 0, ...r, uid: newUid() }; all.set(q.id, q); touch(q); return q; }

export function drop(id) { const r = all.get(id); if (!r) return; all.delete(id); gone.set(id, r); guard(); }

bus.on('reset', () => { const marked = !!world()?.read?.(WIPE); era++; all.clear(); gone.clear(); guard(); opened().then(async d => { if (!d || marked) return; await tx('readwrite', (v, r) => { v.clear(); r.clear(); }); }).catch(() => {}); });

const weight = work => { let n = 0; for (const t of work.values()) if (typeof t === 'string') n += t.length; return n; }, odd = p => /(^|\/)(\.git[ .]*|git~1|__proto__|\.\.?)(\/|$)/i.test(p);

function wrong(work, was) { if (work.size > LIM.files && work.size > was.size) return 'full'; const w = weight(work); if (w > LIM.all && w > weight(was)) return 'full'; const dirs = new Set(); for (const p of work.keys()) for (let i = p.indexOf('/'); i > 0; i = p.indexOf('/', i + 1)) dirs.add(p.slice(0, i)); for (const p of work.keys()) if (dirs.has(p)) return 'isdir'; return ''; }

export const mountOf = r => ({
  deep: true, repo: r,
  kind(p) { if (!p) return 'dir'; if (r.work.has(p)) return 'file'; if (r.dirs.includes(p)) return 'dir'; const q = p + '/'; for (const k of r.work.keys()) if (k.startsWith(q)) return 'dir'; return r.dirs.some(d => d.startsWith(q)) ? 'dir' : null; },
  list(p) { const q = p ? p + '/' : '', out = new Set(); for (const k of [...r.work.keys(), ...r.dirs.map(d => d + '/')]) if (k.startsWith(q) && k.length > q.length) { const t = k.slice(q.length), i = t.indexOf('/'); out.add(i < 0 ? t : t.slice(0, i + 1)); } return [...out].sort((a, b) => a.localeCompare(b)); },
  read(p) { const t = r.work.get(p); return typeof t === 'string' ? t : null; },
  lazy: p => { const t = r.work.get(p); return t && typeof t === 'object' ? t : null; },
  
  
  apply(map) { if (!isLive(r)) return 'moved'; const work = new Map(r.work); for (const [p, t] of Object.entries(map)) if (t === null) work.delete(p); for (const [p, t] of Object.entries(map)) if (t !== null) { if (odd(p)) return 'denied'; if (typeof t === 'string' && t.length > LIM.file) return 'full'; work.set(p, t); } const e = wrong(work, r.work); if (e) return e; r.work = work; r.dirs = r.dirs.filter(d => ![...work.keys()].some(p => p === d || p.startsWith(d + '/') || d.startsWith(p + '/'))); touch(r); return ''; },
  write(p, text) { return this.apply({ [p]: text }); },
  
  backup() { const work = new Map(r.work), dirs = [...r.dirs]; return () => { r.work = work; r.dirs = dirs; touch(r); }; },
  mkdir(p) { if (!isLive(r)) return 'moved'; if (odd(p)) return 'denied'; r.dirs = [...r.dirs, p]; touch(r); return ''; },
  remove(p) { if (!isLive(r)) return 'moved'; const q = p + '/'; for (const k of [...r.work.keys()]) if (k === p || k.startsWith(q)) r.work.delete(k); r.dirs = r.dirs.filter(d => d !== p && !d.startsWith(q)); const up = p.slice(0, Math.max(0, p.lastIndexOf('/'))); if (up && this.kind(up) !== 'dir') r.dirs.push(up); touch(r); return ''; },
});
