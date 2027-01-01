















































(function () {
  'use strict';
  if (globalThis.zosWorld) return;
  const P = 'zos:', EPOCH = 'zos:epoch', TX = 'zos:tx', NEXT = 'zos-next', PET = 'zos:world', BACKUP = 'zos-backup', SPARE = 'zos-backup2', TRY = 'zos-try', PROBE = 'zos-probe', DONE = 'zos-done', AWAY = 'zos-away';
  const own = k => k.startsWith(P) && k !== EPOCH && k !== TX;
  const page = typeof document === 'undefined' ? null : document;
  const site = /\/web\//.test(location.pathname);                 
  const parse = s => { try { return s == null ? null : JSON.parse(s); } catch { return null; } };
  const newId = () => Date.now().toString(36) + Math.floor(Math.random() * 2 ** 40).toString(36);

  
  const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const write = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch { return false; } };
  
  
  const room = n => { const ok = write(PROBE, '\u044f'.repeat(Math.max(1, n))); write(PROBE, null); return ok; };
  const weigh = map => Object.entries(map).reduce((n, [k, v]) => n + k.length + v.length, 0);
  const keys = () => { const out = []; try { for (let i = 0; i < localStorage.length; i++) out.push(localStorage.key(i)); } catch {  } return out; };

  
  const FULL = 65536, width = n => 32 - Math.clz32(n - 1);
  function squeeze(bytes) {
    const parts = [];
    let dict = new Map(), count = 256, w = -1, acc = 0, bits = 0, s = '';
    const put = code => {
      const n = width(count);
      acc = acc << n | code; bits += n;
      while (bits >= 15) { bits -= 15; s += String.fromCharCode((acc >> bits) + 32); acc &= (1 << bits) - 1; }
      if (s.length > 8000) { parts.push(s); s = ''; }
      count++;
    };
    for (const c of bytes) {
      if (w < 0) { w = c; continue; }
      const key = w * 256 + c, hit = dict.get(key);
      if (hit !== undefined) { w = hit; continue; }
      const code = count;
      put(w);
      if (count === FULL) { dict = new Map(); count = 256; } else dict.set(key, code);
      w = c;
    }
    if (w >= 0) put(w);
    if (bits) s += String.fromCharCode((acc << 15 - bits) + 32);
    return parts.join('') + s;
  }
  function unsqueeze(str, at, size) {
    const out = new Uint8Array(size), from = new Int32Array(FULL), len = new Int32Array(FULL);      
    let count = 256, prev = -1, prevLen = 0, acc = 0, bits = 0, o = 0;
    while (o < size) {
      const n = width(count);
      while (bits < n) {
        const c = str.charCodeAt(at++) - 32;
        if (!(c >= 0 && c < 32768)) return null;
        acc = acc << 15 | c; bits += 15;
      }
      bits -= n;
      const code = acc >> bits;
      acc &= (1 << bits) - 1;
      const start = o;
      if (code < 256) out[o++] = code;
      else {
        
        if (code >= count || (code === count - 1 ? prev < 0 : !len[code])) return null;
        const f = code === count - 1 ? prev : from[code], l = code === count - 1 ? prevLen + 1 : len[code];
        for (let i = 0; i < l && o < size; i++) out[o++] = out[f + i];
      }
      if (prev >= 0) { from[count - 1] = prev; len[count - 1] = prevLen + 1; }
      prev = start; prevLen = o - start;
      if (++count === FULL) { count = 256; prev = -1; len.fill(0); }
    }
    return out;
  }
  const sumOf = bytes => { let a = 2166136261; for (const c of bytes) a = Math.imul(a ^ c, 16777619); return a >>> 0; };

  function seal(map, why, of) {
    const bytes = new TextEncoder().encode(JSON.stringify(map));
    return JSON.stringify({ v: 1, id: newId(), t: Date.now(), why: String(why || '').slice(0, 40), n: Object.keys(map).length, b: bytes.length, sum: sumOf(bytes), of }) + '\n' + squeeze(bytes);
  }
  const headOf = str => { const h = str ? parse(str.slice(0, str.indexOf('\n'))) : null; return h && h.v === 1 && typeof h.id === 'string' && h.b >= 2 && h.b < 2 ** 26 ? h : null; };
  
  function unseal(str) {
    try {
      const head = headOf(str), bytes = head && unsqueeze(str, str.indexOf('\n') + 1, head.b);
      if (!bytes || sumOf(bytes) !== head.sum) return null;
      const map = JSON.parse(new TextDecoder().decode(bytes));
      return Object.entries(map).every(([k, v]) => own(k) && typeof v === 'string') ? { head, map } : null;
    } catch { return null; }
  }

  
  const epochNow = () => read(EPOCH) || '';
  let epoch = epochNow(), frozen = false, told = false, halted = false;
  const plan = () => read(NEXT) ?? (read(PET) === '-' ? '-' : null);
  const pending = () => plan() != null;
  
  const away = () => { const s = read(AWAY), a = s == null ? null : parse(s); return a && a.e && a.e === epochNow() && !pending() ? a : null; };
  function stale() {
    if (told) return true;                                       
    if (epochNow() === epoch && !pending()) return false;
    if (!frozen && !halted) { told = true; if (site) location.reload(); else alarm(); }       
    return true;
  }
  const writable = () => !frozen && !stale();
  
  let watcher = null;
  
  const host = () => { try { return site && globalThis.parent !== globalThis ? globalThis.parent.zosWorld : null; } catch { return null; } };
  const told2 = () => watcher || host()?.hear;
  const tell = list => { const fn = told2(), now = fn && list.filter(([, a, b]) => a !== b); if (now?.length) try { fn(now); } catch (e) { console.warn('world keeper: an observer tripped', e); } };

  
  
  
  
  
  function recover() {
    const s = read(TX);
    if (s == null) return;
    const j = parse(s), held = () => read(TX) === s;
    if (j && j.k && (j.e || '') === epochNow()) {
      const list = Object.entries(j.k).filter(([k, v]) => own(k) && Array.isArray(v)), i = String(j.i);
      if (!(list.every(([k, v]) => v.includes(read(k))) && held() && write(DONE, i) && lay(list, held)) && held()) { undo(list, held); if (read(DONE) === i) write(DONE, null); }
    }
    if (held()) write(TX, null);                              
  }
  
  const lay = (list, go = () => true, wrote = []) => list.every(x => { const [k, [was, will]] = x, free = go(), now = read(k); return now === will || (now === was && free && write(k, will) && wrote.push(x)); });      
  
  const undo = (list, go = () => true) => { const grow = ([, [a, b]]) => (a || '').length - (b || '').length; for (const [k, [was, will]] of [...list].sort((a, b) => grow(a) - grow(b))) if (go() && read(k) === will) write(k, was); };
  
  
  
  
  function tx(fn) {
    for (let n = 0; n < 8; n++) {
      if (!writable()) return false;
      recover();
      const seen = new Map(), look = k => { if (!seen.has(k)) seen.set(k, read(k)); return seen.get(k); };
      const want = fn((k, d) => { const v = parse(look(P + k)); return v == null ? d : v; });
      const list = Object.entries(want || {}).map(([k, v]) => [P + k, [look(P + k), v == null ? null : JSON.stringify(v)]]).filter(([, [a, b]]) => a !== b);
      const moved = () => epochNow() !== epoch || [...seen].some(([k, v]) => read(k) !== v);
      if (read(TX) != null || moved()) continue;
      if (!want) return false;
      const done = list.map(([k, [a, b]]) => [k, a, b]);
      if (list.length < 2) { const ok = list.every(([k, [, v]]) => put(k, v)); if (ok) tell(done); return ok; }
      const i = newId(), mine = JSON.stringify({ e: epoch, i, k: Object.fromEntries(list) }), held = () => read(TX) === mine;
      if (!write(TX, mine)) return false;
      const wrote = [], laid = !moved() && lay(list, held, wrote);
      
      const ours = held(), ok = ours ? laid : read(DONE) === i;
      if (epochNow() !== epoch) { for (const [k, [, v]] of wrote) landed(k, v); return false; }      
      if (!ok) undo(wrote);
      if (ours) write(TX, null);
      if (read(DONE) === i) write(DONE, null);                 
      if (ok) { tell(done); return true; }
      if (ours && !moved()) return false;                      
    }
    return false;
  }
  
  function landed(k, v) {
    const now = epochNow();
    if (now === epoch) return true;
    if (now.endsWith('_') && v !== null && read(k) === v) write(k, null);
    return false;
  }
  const put = (k, v) => write(k, v) && landed(k, v);
  function get(k, d) { const v = parse(read(P + k)); return v == null ? d : v; }
  function set(k, v) {
    if (!writable()) return false;
    const was = told2() && read(P + k), now = JSON.stringify(v) ?? null, ok = put(P + k, now);
    if (ok) tell([[P + k, was, now]]);
    return ok;
  }

  
  
  function clear() {
    if (!writable()) return false;
    
    
    
    if (!write(NEXT, '-')) {
      if (!keys().some(own)) return true;                     
      if (read(PET) == null || !write(PET, '-')) return false;
    }
    apply();
    epoch = epochNow();
    if (!pending()) return true;
    frozen = true; location.reload();                         
    return false;
  }
  function snapshot() {
    recover();
    const map = {};
    for (const k of keys().filter(own).sort()) { const v = read(k); if (v != null) map[k] = v; }
    return map;
  }

  
  
  let applied = null;                     
  const SLOTS = [BACKUP, SPARE];
  const slot = fn => SLOTS.find(k => { const h = headOf(read(k)); return h && fn(h); });
  const reserve = () => { const k = slot(() => true); return k ? read(k) : null; };
  const finish = (ok, why, error) => { write(NEXT, null); applied = { ok, why, error }; };
  
  
  function close(keep, why) {
    write(NEXT, '+' + keep + ':' + why);
    for (const k of SLOTS) if (read(k) != null && headOf(read(k))?.id !== keep) write(k, null);
    if (why) finish(true, why); else write(NEXT, null);       
  }
  
  function tidy() {
    const [a, b] = SLOTS.map(k => headOf(read(k)));
    if (a && b) write(a.of === b.id || (b.of !== a.id && a.t < b.t) ? BACKUP : SPARE, null);
  }
  
  function fill(map, id) {
    if (epochNow() !== id) write(EPOCH, id);
    for (const k of keys()) if (k.startsWith(P) && k !== EPOCH) write(k, null);
    return (epochNow() === id || write(EPOCH, id)) && Object.entries(map).every(([k, v]) => write(k, v));
  }
  function apply() {
    const raw = plan();
    if (raw == null || read(NEXT) == null && !write(NEXT, raw)) return;       
    if (raw[0] === '-') return wipe(raw.slice(1));
    if (raw[0] === '@') return unfold(raw.slice(1));
    if (raw[0] === '+') return close(...raw.slice(1).split(':'));
    
    const trade = raw[0] === '=', [cause, id] = trade ? raw.slice(1).split(':') : [], from = trade && slot(h => h.id === id), next = unseal(trade ? from && read(from) : raw);
    const key = trade ? id : next?.head.id, why = trade ? cause : next?.head.why || '';
    if (!next) { if (trade) write(TRY, null); return finish(false, why, 'broken'); }
    const kept = () => slot(h => h.of === key);                
    if (!kept()) {
      if (!trade) tidy(); else for (const k of SLOTS) if (k !== from) write(k, null);
      const now = snapshot(), packed = seal(now, why, key), free = SLOTS.find(k => read(k) == null);
      
      if (!room(packed.length + Math.max(0, weigh(next.map) - weigh(now)) + 300) || !write(free, packed) || !kept()) return finish(false, why, 'space');
    }
    if (why !== 'rescue') write(TRY, JSON.stringify({ s: 'new', t: Date.now() }));
    const mine = headOf(read(kept())).id;
    if (fill(next.map, key)) { if (why === 'rescue') write(TRY, null); return close(mine, why); }
    
    write(NEXT, '@' + mine);
    unfold(mine);
    applied = { ok: false, why, error: 'space' };
  }
  
  function unfold(id) {
    const from = unseal(read(slot(h => h.id === id)));
    if (!from) { write(TRY, null); return finish(false, 'rescue', 'broken'); }
    if (!fill(from.map, newId())) { applied = { ok: false, why: 'rescue', error: 'space' }; return; }
    write(TRY, null);
    const k = slot(h => h.id !== id);
    close(k ? headOf(read(k)).id : '', 'rescue');
  }
  
  
  function wipe(keep) {
    if (!fill({ 'zos:walletInit': 'true' }, newId() + '_')) return;      
    write(TRY, null);
    if (keep) close(keep, ''); else write(NEXT, null);
  }

  
  
  function screen(title, lines, buttons, safe = 0) {
    const el = (tag, css, text) => { const e = page.createElement(tag); e.style.cssText = css; if (text) e.textContent = text; return e; };
    const box = el('div', 'position:fixed;inset:0;z-index:2147483000;overflow:auto;padding:max(24px,6vh) max(20px,8vw);background:#0b0f1e;color:#c8d0e8;font:16px/1.6 "PT Mono",Consolas,monospace;text-align:left');
    box.setAttribute('role', 'alertdialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', title);
    box.append(el('div', 'color:#ff9ecb;margin-bottom:1.4em', '✿ IronBIOS v6.26'), el('div', 'color:#ffe27a;font-size:20px;margin-bottom:.8em', title));
    for (const t of lines) box.append(el('div', 'max-width:62ch;margin-bottom:.5em', t));
    const row = el('div', 'display:flex;flex-wrap:wrap;gap:12px;margin-top:1.6em');
    for (const [label, fn] of buttons) {
      const b = el('button', 'font:inherit;padding:10px 18px;min-height:44px;color:#0b0f1e;background:#9fe8c5;border:3px solid #fff;border-radius:4px;cursor:pointer', label);
      b.type = 'button'; b.addEventListener('click', fn); row.append(b);
    }
    box.append(row);
    page.documentElement.append(box);
    (safe ? row.children[safe] : row.firstChild).focus();
    return box;
  }
  function alarm() {
    if (!page) return;
    const show = () => (away() ? screen('The world was put to sleep in another window', ['It is safe. Nothing in it changes until you wake it up, and this window has stopped saving too.'], [['Reload', () => location.reload()]]) : screen('World changed in another window', ['Another window loaded a different world or reset everything. This window still has the old one. It will write nothing more, so the new one does not get overwritten.',
      'Reload the page to bring this window into the same world.'], [['Reload', () => location.reload()]]));
    if (page.documentElement) show(); else setTimeout(show, 0);
  }
  
  
  function halt(...what) {
    halted = true;
    const ban = page.createElement('meta');
    ban.setAttribute('http-equiv', 'Content-Security-Policy'); ban.setAttribute('content', "script-src 'none'");
    page.head.append(ban);
    return screen(...what);
  }
  function trial(due) {
    const m = parse(read(TRY)), tight = applied?.why === 'rescue' && applied.error === 'space';
    if (due == null && !m && !tight) return;
    const backup = headOf(reserve());
    
    const act = fn => () => { if (epochNow() === epoch && plan() === due && headOf(reserve())?.id === backup?.id) fn(); location.reload(); };
    
    const instead = () => { const old = unseal(reserve()); if (old && room(weigh(old.map) - weigh(snapshot()) + 200)) write(NEXT, '@' + backup.id); };
    if (due?.[0] === '-') {
      return halt('The reset isn\'t finished', ['The old world is erased, and there was no room for the new one: every site at this address shares it.', 'Free up some space in the browser and try again.'],
        [['Try again', () => location.reload()]]);
    }
    if (due != null) {
      return halt('Your world is cramped', ['It is intact and stored in the backup, but there is no room to unpack it: browser storage is full. All sites at this address share that storage.',
        'Free up some space and try again. You can also start with a clean slate: this world will stay in the backup.'],
      [['Try again', () => location.reload()], ['Start from scratch', act(() => write(NEXT, due[0] === '@' ? '-' + due.slice(1) : '-'))]]);
    }
    let here = false;
    try { here = sessionStorage.getItem(TRY) === '1'; sessionStorage.removeItem(TRY); } catch {  }
    
    if (backup && (tight || m.s === 'bad' || m.s === 'go' && m.n > 1 && (here || Date.now() - m.t > 20000))) {
      return halt('Previous boot attempt failed', [tight ? 'The previous world is intact and waiting in the backup, but there isn\'t room for it next to the current one. The current one is intact too: nothing was erased.' : 'The new world has been written, but it never made it to the desktop.',
        tight ? 'Free up some space in the browser and try bringing it back again. Or bring it back in place of the current one: then the current one is erased for good.' : 'The previous world is intact and waiting in the backup. Bring it back? The current one will then go into the backup itself.'],
      [['Restore previous world', act(() => write(NEXT, '=rescue:' + backup.id))], ['Try again', act(() => write(TRY, JSON.stringify({ s: 'new', t: Date.now() })))], ...(tight ? [['Bring it back and erase the current one', act(instead)]] : [])], 1);
    }
    
    
    let tries = 0, spent = 0, broke = false;
    const state = () => (epochNow() === epoch ? parse(read(TRY))?.s : null), put = (s, n) => write(TRY, JSON.stringify({ s, t: Date.now(), n }));
    const beat = () => { if (state() !== 'go' && state() !== 'new') return; if (!page.hidden && page.body?.dataset.stage !== 'bios') spent += 3; if (spent >= (broke ? 12 : 60)) put('bad', tries); else setTimeout(beat, 3000); };
    page.addEventListener('click', e => {
      if (!e.target.closest?.('#powerBtn') || tries || !state()) return;
      tries = (parse(read(TRY)).n || 0) + 1;
      put('go', tries);
      try { sessionStorage.setItem(TRY, '1'); } catch {  }
      setTimeout(beat, 3000);
    }, true);
    for (const ev of ['error', 'unhandledrejection']) addEventListener(ev, () => { broke = true; }, true);
    const left = () => { if (tries && state() === 'go') put('new', tries - 1); }, back = () => { if (tries && state() === 'new') put('go', tries); };
    addEventListener('pagehide', left); addEventListener('pageshow', back);
    page.addEventListener('visibilitychange', () => (page.hidden ? left() : back()));
  }
  function resting(a) {
    
    const mine = read(AWAY), act = fn => () => { if (plan() == null && read(AWAY) === mine && epochNow() === a.e && write(EPOCH, a.was || null)) { write(AWAY, null); fn?.(); } location.reload(); };
    if (site) { const home = location.pathname.replace(/web\/.*$/, ''); halt('The world is away', ['It is safe and asleep. You can wake it up or insert the floppy on the main IronOS page.'], [['Open IronOS', () => { (globalThis.top || globalThis).location.href = home; }]]); return; }
    const day = t => new Date(t).toLocaleString(page.documentElement.lang === 'en' ? 'en-GB' : 'en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
    const back = () => { try { sessionStorage.setItem('zos-load', '1'); } catch {  } };
    const box = halt('The world is away', ['A note from Server-tan: \'Left on a floppy. When I\'m back, pop me in again.\'', `${a.at ? `The copy that left is from ${day(a.at)}. ` : ''}The world here is safe and asleep: nothing in it changes until you wake it up.`,
      'Coming back from the other device? Press \'The world is back\' and insert the floppy or open the link. Floppy lost, won\'t open, or you changed your mind? Just wake the world up. Only don\'t play in two places at once.'],
    [['The world is back: insert the floppy', act(back)], ['Wake the world up here', act()]]);
    const hint = text => { if (!box.hint) { box.hint = page.createElement('div'); box.hint.style.cssText = 'margin-top:1em;color:#ffe27a'; box.append(box.hint); } box.hint.textContent = text; }, link = () => { if (/^#save=/.test(location.hash || '')) hint('The link with your world is already in the address bar. Press \'The world is back\' and I\'ll open it.'); };
    addEventListener('drop', e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) hint('I can see the floppy. Press \'The world is back\' first, then drop it again: a sleeping world can\'t read it.'); }); addEventListener('hashchange', link); link();
  }
  function booted() {
    if (read(TRY) == null || stale()) return;
    write(TRY, null);
    try { sessionStorage.removeItem(TRY); } catch {  }
  }

  
  globalThis.zosWorld = {
    epoch: () => epoch, stale, get, set, tx, clear, snapshot, booted,
    freeze(on = true) { frozen = on; },                       
    watch(fn) { watcher = fn; }, hear: list => watcher?.(list),
    get halted() { return halted; }, get applied() { return applied; },
    
    sleep(at) {
      if (!writable()) return false; recover(); const id = newId(), e = id + 'z';
      if (!write(AWAY, JSON.stringify({ e, was: epoch, id, at: at || 0 }))) return false;
      if (!write(EPOCH, e)) { write(AWAY, null); return false; }
      frozen = true; return true;
    }, away,
    seal, unseal, headOf, read, write, room, weigh, reserve, NEXT, BACKUP, SPARE,           
  };
  
  const leaving = !site && page?.documentElement?.lang !== 'en' && read('zos-lang') === 'en';
  if (!leaving) {
    write(PROBE, null);                                       
    let due = plan();
    if (due != null) { apply(); due = plan(); }
    if (due == null) { recover(); if (read(SPARE) != null && read(BACKUP) != null) tidy(); }
    epoch = epochNow();
    if (!site && page) trial(due);
    if (!halted && read(AWAY) != null) { const a = away(); if (a) { frozen = true; if (page) resting(a); } else if (due == null) write(AWAY, null); }      
  }
  
  if (!site) for (const ev of ['dragover', 'drop']) addEventListener(ev, e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); });
  const look = () => { if (epochNow() !== epoch) stale(); };
  
  for (const ev of ['dragover', 'drop']) addEventListener(ev, e => { if (told) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  
  addEventListener('storage', e => { if (e.key === EPOCH || e.key === null) look(); });
  addEventListener('pageshow', look);
  page?.addEventListener('visibilitychange', look);
})();
