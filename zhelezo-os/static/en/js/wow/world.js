



import { bus, store } from '../util.js';
import '../world-boot.js';

const W = globalThis.zosWorld;
const TEXTS = {
  stale: 'The world changed in another window. Reload the page first.',
  shape: 'This doesn\'t look like an IronOS world.',
  space: 'This world won\'t fit: the browser is running out of space.',
  storage: 'The browser won\'t let anything be written. This happens in private windows.',
  empty: 'The backup is empty: nothing to restore.',
  broken: 'The backup is damaged and can\'t be restored.',
};
const fail = code => ({ ok: false, code, message: TEXTS[code] });


export let epoch = W.epoch();
bus.on('reset', () => { epoch = W.epoch(); });

export const isStale = () => W.stale();


export const snapshotRaw = () => W.snapshot();


const { weigh, room } = W;
const SPARE = 4000;             


export function sizeBudget(map = null, packed = null) {
  const now = W.snapshot(), used = weigh(now), backup = (W.reserve() || '').length;
  if (!map) return { used, backup, need: 0, ok: true };
  
  const need = (packed || W.seal(map, '')).length + W.seal(now, '').length + Math.max(0, weigh(map) - used) + SPARE;
  return { used, backup, need, ok: room(need) };
}


function clean(map) {
  if (!map || typeof map !== 'object' || Array.isArray(map)) return null;
  const out = {};
  for (const [k, v] of Object.entries(map)) {
    if (!/^zos:[^\u0000-\u001f]{1,200}$/.test(k) || typeof v !== 'string') return null;
    if (k === 'zos:epoch' || k === 'zos:tx') continue;         
    try { JSON.parse(v); } catch { return null; }
    out[k] = v;
  }
  return Object.keys(out).length ? out : null;
}



export function applyWorld(map, { reason = 'load', reload = true } = {}) {
  if (W.stale()) return fail('stale');
  const next = clean(map);
  if (!next) return fail('shape');
  if (!room(1)) return fail('storage');
  const packed = W.seal(next, reason);
  if (!sizeBudget(next, packed).ok || !W.write(W.NEXT, packed)) return fail('space');
  W.freeze();
  if (reload) location.reload();
  return { ok: true };
}


export const lastApply = () => W.applied;



export function backupInfo() {
  const raw = W.reserve(), h = W.headOf(raw);
  return h && { id: h.id, t: h.t, reason: h.why, keys: h.n, size: raw.length };
}

export const dropBackup = () => { if (W.stale()) return false; W.write(W.SPARE, null); return W.write(W.BACKUP, null); };


export function restoreBackup({ reload = true } = {}) {
  if (W.stale()) return fail('stale');
  const raw = W.reserve();
  if (!raw) return fail('empty');
  const old = W.unseal(raw), now = W.snapshot();
  if (!old) return fail('broken');
  if (!room(1)) return fail('storage');
  if (!room(W.seal(now, '').length + Math.max(0, weigh(old.map) - weigh(now)) + SPARE) || !W.write(W.NEXT, '=restore:' + old.head.id)) return fail('space');
  W.freeze();
  if (reload) location.reload();
  return { ok: true };
}




export function diskDue(days, now) {
  const saved = +store.get('diskSaved', 0) || 0, asked = +store.get('diskAsked', 0) || 0, played = store.get('played', null);
  if (!saved) return !store.get('diskNudge', false);
  return Math.abs(now - Math.max(saved, asked)) > days * 864e5 && Array.isArray(played) && played[0] > saved + 3600e3;
}
export function diskAsked(now) { store.set('diskNudge', true); store.set('diskAsked', now); }
