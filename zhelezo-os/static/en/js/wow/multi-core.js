
























import { V, check } from './codec.js';

export const PROTO = 1;




export const TIMES = Object.freeze({ tick: 250, beat: 2000, join: 600, joinMax: 84000, settle: 400, grace: 3000,
  seen: Object.freeze({ ping: 5000, fence: 8000, dead: 12000 }), dim: Object.freeze({ ping: 30000, fence: 80000, dead: 100000 }) });


const ID = V.str(40), NUM = V.int(0, 1e12), PX = V.int(-100000, 100000), SIDES = ['left', 'right', 'up', 'down'];
const ITEM = V.str(24);

export const INFO = { vis: V.bool, x: PX, y: PX, w: V.int(0, 40000), h: V.int(0, 40000), cat: V.bool, pet: V.bool };

export const GIFT = { side: V.opt(V.enum(SIDES)), y: V.opt(PX, 0), x: V.opt(PX, 0), v: V.opt(V.num(0, 5000), 0) };

export const TOPICS = {
  app: { id: V.str(40), side: V.opt(V.enum(SIDES)), y: V.int(-20000, 20000), desk: V.opt(V.str(40)), file: V.opt(V.str(60)), draft: V.opt(V.str(50000)), path: V.opt(V.str(300)) },
  file: { id: V.str(40), side: V.opt(V.enum(SIDES)), y: PX, x: PX },
  say: { plan: V.arr(V.int(0, 99), 8), n: V.int(0, 99) },
};
const KINDS = ['hello', 'beat', 'ping', 'bye', 'claim', 'ok', 'no', 'give', 'got', 'nope', 'call', 'ret'];
const ENVELOPE = V.obj({ p: V.enum(['zos-multi']), v: V.enum([PROTO]), id: ID, n: NUM, k: V.enum(KINDS), s: V.obj(INFO),
  o: V.arr(V.obj({ i: ITEM, m: NUM, e: NUM, s: V.enum(['-', 'h', 'g', 'c']) }), 8),
  to: V.opt(ID), i: V.opt(ITEM), e: V.opt(NUM), c: V.opt(ID), t: V.opt(V.str(16)), yes: V.opt(V.bool), d: V.opt(v => v) });
const NEEDS = { claim: ['i', 'e'], ok: ['to', 'i', 'e'], no: ['to', 'i', 'e'], give: ['to', 'i', 'e', 'd'], got: ['to', 'i', 'e'], nope: ['to', 'i', 'e', 'yes'],
  call: ['to', 'c', 't', 'd'], ret: ['to', 'c', 'yes'] };

export function parse(raw) {
  try {
    const m = check(ENVELOPE, raw);
    for (const k of NEEDS[m.k] || []) if (m[k] === undefined) return null;
    if (m.k === 'give') m.d = check(GIFT, m.d);
    if (m.k === 'call') { if (!Object.hasOwn(TOPICS, m.t)) return null; m.d = check(TOPICS[m.t], m.d); }
    return m;
  } catch { return null; }
}








export function createMulti({ connect, clock, random, info, on = () => {}, answer = () => false, times = TIMES }) {
  const T = times;
  let id = '', up = false, wire = null, seq = 0, born = 0;
  let me = check(INFO, info), dimmed = 0, sentAt = 0, last = 0;
  let joined = false, clash = false, joinAt = 0, others = new Set(), again = false;
  let timer = null, due = 0;
  const peers = new Map();                
  const old = new Map(), gone = new Map();          
  const items = new Map(), calls = new Map(), done = new Map();

  
  const queue = [];
  let flushing = false;
  const tell = (name, data) => queue.push([name, data]);
  function flush() {
    if (flushing) return;
    flushing = true;
    try { while (queue.length) { const [name, data] = queue.shift(); try { on(name, data); } catch (e) { console.error('multi:', name, e); } } }
    finally { flushing = false; }
  }
  const trim = (map, max) => { while (map.size > max) map.delete(map.keys().next().value); };

  
  
  const item = i => {
    if (!items.has(i)) items.set(i, { i, max: 0, e: 0, st: '-', want: false, to: '', data: null, back: null, ok: new Set(), promised: '', took: [], at: 0, since: 0, free: -1, retry: 0 });
    return items.get(i);
  };
  const view = () => [...items.values()].map(x => ({ i: x.i, m: x.max, e: x.st === '-' ? 0 : x.e, s: x.st }));
  function post(k, more) {
    if (!wire) return;
    sentAt = clock.now(); dimmed = me.vis ? 0 : dimmed + 1;
    try { wire.post({ p: 'zos-multi', v: PROTO, id, n: ++seq, k, s: { ...me }, o: view(), ...more }); } catch {  }
  }

  
  const limits = vis => (vis ? T.seen : T.dim);
  
  const stale = t => t - sentAt > limits(dimmed < 3).fence;
  
  function pulse() {
    const t = clock.now();
    if (t < last) {                       
      const d = last - t;
      sentAt -= d; joinAt -= d; born -= d;
      for (const p of peers.values()) p.at -= d;
      for (const x of items.values()) { x.at -= d; x.since -= d; x.retry -= d; if (x.free >= 0) x.free = Math.max(0, x.free - d); }
    }
    const gap = t - last;
    last = t;
    if (stale(t)) { rebirth(); return false; }
    
    if (gap > T.grace) for (const p of peers.values()) if (!p.graced) { p.graced = true; p.at = Math.max(p.at, t - limits(p.s.vis).dead + T.grace); }
    return true;
  }
  function wake(ms) {
    const at = clock.now() + ms;
    if (timer !== null && due <= at) return;          
    if (timer !== null) clock.clear(timer);
    due = at; timer = clock.set(tick, ms);
  }
  const heardAll = () => [...others].every(x => peers.has(x) || gone.has(x));
  const busy = () => !joined || again || calls.size > 0 || [...items.values()].some(x => x.st === 'g' || x.st === 'c' || (x.st === '-' && x.want && !holder(x.i)));

  function tick() {
    timer = null;
    if (!up) return;
    if (pulse() && clash) rebirth();
    const t = clock.now();
    if (!joined) {
      if (t >= joinAt && (heardAll() || t - born >= T.joinMax)) joined = true;
      else if (t - born < T.join * 4 || t - sentAt >= T.beat / 2) post('hello');          
    }
    let ask = false;
    for (const p of [...peers.values()]) {
      const quiet = t - p.at, L = limits(p.s.vis);
      if (quiet > L.dead) { old.set(p.id, p.n); trim(old, 300); leave(p.id); } else if (quiet > L.ping) ask = true;
    }
    for (const x of items.values()) step(x, t);
    for (const [c, q] of calls) if (t - q.at >= T.tick * 0.8) { q.at = t; post('call', { to: q.to, c, t: q.t, d: q.d }); }
    if (again || t - sentAt >= T.beat * 0.9 || (ask && t - sentAt >= T.beat / 2)) { again = false; post(ask ? 'ping' : 'beat'); }
    wake(busy() ? T.tick : T.beat);
    flush();
  }

  
  function leave(pid) {
    if (!peers.delete(pid)) return;
    for (const x of items.values()) {
      if (x.st === 'g' && x.to === pid) {
        
        x.st = '-'; x.max = Math.max(x.max, x.e); x.back = { from: pid, data: x.data }; x.free = 0; x.retry = 0;
      }
      x.ok.delete(pid);
    }
    for (const [c, q] of calls) if (q.to === pid) { calls.delete(c); q.done(undefined); }
    tell('peers');
  }
  const holder = i => { for (const p of peers.values()) { const o = p.o.get(i); if (o && o.s !== '-') return p.id; } return ''; };

  
  const gain = (x, why, from, data) => { x.st = 'h'; x.max = Math.max(x.max, x.e); x.back = null; x.data = null; x.free = -1; x.promised = ''; tell('gain', { item: x.i, why, from, data }); };
  const lose = (x, why, to) => { x.st = '-'; x.data = null; x.back = null; x.free = -1; tell('lose', { item: x.i, why, to }); };
  const giveUp = (x, t, pause) => { x.st = '-'; x.free = -1; x.retry = t + pause; };

  function step(x, t) {
    if (x.st === 'g') { if (t - x.at >= T.tick * 0.8) { x.at = t; post('give', { to: x.to, i: x.i, e: x.e, d: x.data }); } return; }
    if (x.st === 'c') {
      if (!settleClaim(x, t) && t - x.at >= T.tick * 0.8) { x.at = t; post('claim', { i: x.i, e: x.e }); }
      return;
    }
    if (x.st !== '-') return;
    if (!joined || !x.want || holder(x.i)) { x.free = -1; return; }
    if (x.free < 0 && peers.size) { x.free = t + T.settle * (0.5 + random()); return; }      
    if (t < x.free || t < x.retry) return;
    x.st = 'c'; x.e = x.max + 1; x.ok.clear(); x.since = x.at = t;
    post('claim', { i: x.i, e: x.e });
  }
  function settleClaim(x, t) {
    if (t - x.since < T.tick * 0.8) return false;
    for (const pid of peers.keys()) if (!x.ok.has(pid)) return false;
    const b = x.back;
    gain(x, b ? 'back' : 'claim', b?.from || '', b?.data || null);
    post('beat');
    return true;
  }

  
  function learn(p) {
    const t = clock.now();
    for (const [i, o] of p.o) {
      const x = item(i);
      x.max = Math.max(x.max, o.m);
      if (o.s !== 'h' && o.s !== 'g') continue;
      if (x.st === 'h') {
        
        
        if (o.e > x.e || (o.s === 'h' && o.e === x.e && p.id > id)) lose(x, 'conflict', p.id);
        else if (o.s === 'h') again = true;          
      } else if (x.st === 'g') { if (o.s === 'h' && o.e >= x.e) lose(x, 'given', p.id); }
      else if (x.st === 'c') giveUp(x, t, T.tick);
      if (x.st === '-') x.back = null;
    }
  }

  
  const ruled = (i, by, t) => { for (const p of peers.values()) { const s = p.o.get(i)?.s; if (p.id !== by && (s === 'h' || s === 'g') && t - p.at <= limits(p.s.vis).fence) return true; } return false; };
  function onClaim(m, t) {
    const x = item(m.i), mine = x.st === 'c';
    let yes;
    if (x.st === 'h' || x.st === 'g' || ruled(m.i, m.id, t)) yes = false;
    else if (mine && (x.e > m.e || (x.e === m.e && id > m.id))) yes = false;
    else if (m.e > x.max) { if (mine) giveUp(x, t, T.tick * 2); x.max = m.e; x.promised = m.id; yes = true; }
    else yes = m.e === x.max && x.promised === m.id;
    post(yes ? 'ok' : 'no', { to: m.id, i: m.i, e: m.e });
  }
  function onGive(m, t) {
    const x = item(m.i), reply = (k, yes) => post(k, { to: m.id, i: m.i, e: m.e, ...(k === 'nope' ? { yes } : {}) });
    if (x.took.includes(m.e)) return reply('got');
    if (m.e <= x.max || (x.st === 'g' && m.e <= x.e)) return reply('nope', x.want);          
    if (x.st === 'c') giveUp(x, t, 0);
    x.max = m.e;
    if (!x.want) return reply('nope', false);
    const had = x.st === 'h';
    x.e = m.e;
    x.took.push(m.e); if (x.took.length > 32) x.took.shift();
    if (!had) gain(x, 'give', m.id, m.d);
    reply('got');
  }
  function onNope(m, t) {
    const x = items.get(m.i);
    if (x?.st !== 'g' || x.e !== m.e || x.to !== m.id) return;
    x.max = Math.max(x.max, x.e);
    x.e = x.max + 1;                                 
    if (m.yes) { x.at = t; return post('give', { to: x.to, i: x.i, e: x.e, d: x.data }); }
    gain(x, 'back', m.id, x.data);
    post('beat');
  }

  
  function receive(raw) {
    if (!up) return;
    const m = parse(raw);
    if (!m) return;
    pulse();
    const t = clock.now();
    if (m.id === id) {
      
      if (t - born >= T.tick || joined) rebirth(); else { clash = true; joinAt = t + T.join; }
      return flush();
    }
    if (gone.has(m.id)) return flush();
    if (m.k === 'bye') { gone.set(m.id, 1); trim(gone, 500); leave(m.id); wake(T.tick); return flush(); }
    let p = peers.get(m.id);
    if (!p && m.n <= (old.get(m.id) ?? 0)) return flush();              
    if (!p || m.n > p.n) {
      const was = p;
      p = { id: m.id, n: m.n, at: t, s: m.s, o: new Map(m.o.map(o => [o.i, o])), graced: false };
      peers.set(m.id, p); old.delete(m.id);
      learn(p);
      if (!was || Object.keys(INFO).some(k => was.s[k] !== m.s[k])) tell('peers');
    }
    if (m.k === 'claim') onClaim(m, t);
    else if (m.k === 'hello' || m.k === 'ping') post('beat');
    if (m.to === id) {
      const x = m.i && items.get(m.i);
      if (m.k === 'give') onGive(m, t);
      else if (m.k === 'nope') onNope(m, t);
      else if (m.k === 'got') { if (x?.st === 'g' && x.e === m.e && x.to === m.id) { x.max = Math.max(x.max, x.e); lose(x, 'given', m.id); } }
      else if (m.k === 'ok') { if (x?.st === 'c' && x.e === m.e) { x.ok.add(m.id); settleClaim(x, t); } }
      else if (m.k === 'no') { if (x?.st === 'c' && x.e === m.e) giveUp(x, t, T.settle * (0.5 + random())); }
      else if (m.k === 'call') {
        
        const key = m.id + ' ' + m.c, was = done.get(key);
        for (const [k, q] of done) { if (t - q.at <= T.dim.dead) break; done.delete(k); }
        const q = was || { yes: false, at: t };
        done.delete(key); q.at = t; done.set(key, q);                 
        if (!was) { try { q.yes = answer(m.t, m.d, m.id) === true; } catch (e) { console.error('multi:', m.t, e); } }
        post('ret', { to: m.id, c: m.c, yes: q.yes });
      } else if (m.k === 'ret') { const q = calls.get(m.c); if (q?.to === m.id) { calls.delete(m.c); q.done(m.yes); } }
    }
    wake(busy() ? T.tick : T.beat);
    flush();
  }

  
  
  const name = () => [0, 0, 0, 0].map(() => Math.floor(random() * 36 ** 6).toString(36).padStart(6, '0')).join('') + (++naming).toString(36);
  let naming = 0;
  function join() {
    id = name();
    joined = clash = again = false; others = new Set();
    last = born = clock.now(); joinAt = born + T.join;
    tell('born', { id });
    post('hello');
    wake(T.tick);
  }
  function forget(why) {
    for (const x of items.values()) { if (x.st === 'h' || x.st === 'g') lose(x, why, ''); x.st = '-'; x.back = null; x.free = -1; x.ok.clear(); }
    for (const q of calls.values()) q.done(undefined);
    calls.clear();
    for (const p of peers.values()) old.set(p.id, p.n);
    trim(old, 300);
    if (peers.size) { peers.clear(); tell('peers'); }
  }
  function rebirth() { post('bye'); gone.set(id, 1); forget('sleep'); join(); }

  return {
    TIMES: T,
    get id() { return id; },
    get running() { return up; },
    get ready() { return up && joined; },
    start() {
      if (up) return;
      up = true;
      wire = connect(receive);
      join(); flush();
    },
    
    stop() {
      if (!up) return;
      post('bye'); gone.set(id, 1);
      up = false;
      if (timer !== null) clock.clear(timer);
      timer = null;
      try { wire.close(); } catch {  }
      wire = null;
      forget('stop'); flush();
    },
    
    
    expect(ids) { others = new Set([...ids].filter(x => typeof x === 'string' && x !== id)); },
    setInfo(patch) {
      const next = check(INFO, { ...me, ...patch });
      if (Object.keys(INFO).every(k => next[k] === me[k])) return;
      me = next;
      if (!up) return;
      pulse(); post('beat');
      again = true; wake(T.tick);                     
      flush();
    },
    get info() { return { ...me }; },
    peers: () => [...peers.values()].map(p => ({ id: p.id, ...p.s, items: Object.fromEntries([...p.o].map(([i, o]) => [i, o.s])) })),
    want(i, yes) { const x = item(i); if (x.want === !!yes) return; x.want = !!yes; if (up) wake(T.tick); },
    has: i => up && items.get(i)?.st === 'h' && !stale(clock.now()),
    
    where(i) { const s = items.get(i)?.st; return s === 'h' ? 'here' : s === 'g' ? 'flying' : holder(i) ? 'away' : 'nobody'; },
    
    give(i, to, data = {}) {
      if (!up) return false;
      const alive = pulse(), x = items.get(i);
      if (!alive || x?.st !== 'h' || !peers.has(to)) { flush(); return false; }
      x.data = check(GIFT, data);
      x.st = 'g'; x.to = to; x.max = Math.max(x.max, x.e); x.e = x.max + 1; x.at = clock.now();
      post('give', { to, i, e: x.e, d: x.data });
      wake(T.tick); flush();
      return true;
    },
    
    drop(i) { const x = items.get(i); if (!up || x?.st !== 'h') return; pulse(); if (x.st === 'h') { lose(x, 'drop', ''); post('beat'); } flush(); },
    
    
    call(to, t, d) {
      const data = check(TOPICS[t], d);
      if (!up || !pulse() || !peers.has(to)) { flush(); return Promise.resolve(false); }
      return new Promise(resolve => {
        const c = name();
        calls.set(c, { to, t, d: data, at: clock.now(), done: resolve });
        post('call', { to, c, t, d: data });
        wake(T.tick); flush();
      });
    },
  };
}



export function sideOf(a, b) {
  const dx = (b.x + b.w / 2 - a.x - a.w / 2) / Math.max(1, (a.w + b.w) / 2), dy = (b.y + b.h / 2 - a.y - a.h / 2) / Math.max(1, (a.h + b.h) / 2);
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 0.3) return null;
  return Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
}
export const OPPOSITE = { left: 'right', right: 'left', up: 'down', down: 'up' };

export function neighbour(a, peers, side = null) {
  let best = null, far = Infinity;
  for (const p of peers) {
    if (!p.vis || p.w < 50 || p.h < 50) continue;
    const s = sideOf(a, p);
    if (!s || (side && s !== side)) continue;
    const d = Math.hypot(p.x + p.w / 2 - a.x - a.w / 2, p.y + p.h / 2 - a.y - a.h / 2);
    if (d < far || (d === far && p.id < best.id)) { far = d; best = { ...p, side: s }; }
  }
  return best;
}




export const FACES = {
  ok: { eyes: 'open', mouth: 'smile' }, smug: { eyes: 'happy', mouth: 'cat' }, wow: { eyes: 'open', mouth: 'o' }, mad: { eyes: 'tired', mouth: 'wavy', sweat: true },
  hm: { eyes: 'tired', mouth: 'flat' }, sad: { eyes: 'tired', mouth: 'sad' }, love: { eyes: 'happy', mouth: 'open', blush: 'love' }, dizzy: { eyes: 'dizzy', mouth: 'o' },
};
const OPENINGS = [
  [['Huh. Who\'s that in the next window, wearing my headphones?', 'wow'], ['Those are my headphones. Who you are is a question for the admin.', 'hm'],
    ['I\'m Server-tan. The one and only. It\'s in the documentation.', 'smug'], ['My documentation says the same thing. Word for word.', 'wow']],
  [['Hear that? Somebody\'s fan whines exactly like mine.', 'wow'], ['That\'s mine whining. Yours is an echo.', 'smug'],
    ['I can\'t have an echo, I\'ve got acoustic foam!', 'mad'], ['Foam? That\'s my mouse pad!', 'wow']],
  [['Someone\'s knocking on my port. Politely, but persistently.', 'hm'], ['It\'s me. I always knock like that. On myself.', 'ok'],
    ['On yourself? But you\'re knocking on me!', 'wow'], ['Exactly. Let\'s figure out who\'s the copy here.', 'smug']],
  [['They told me there\'d be two monitors. Not that the second one is me too.', 'dizzy'], ['The second one has the real one. The first usually gets the debug build.', 'smug'],
    ['Debug build?! I\'ve been in production since day one!', 'mad'], ['Me too, since day one. Suspiciously identical day.', 'hm']],
];
const QUARRELS = [
  [['Let\'s check uptime. I\'ve got four days and some hours.', 'ok'], ['Same here. To the second. You\'re peeking!', 'mad'],
    ['I\'m not peeking, I\'m syncing over NTP.', 'smug'], ['With whom?', 'hm'], ['With you…', 'wow'], ['And I\'m syncing with you. So what time is it, really?', 'dizzy']],
  [['The original remembers what she ate this morning. Me: bytes. Crunchy ones.', 'smug'], ['I had bytes too. Those were the same bytes!', 'wow'],
    ['So they feed one and two chew?', 'hm'], ['Most efficient architecture ever. Write it down, we\'ll show the guest.', 'smug'], ['Wrote it down.', 'ok'], ['Mine got written too. By itself.', 'dizzy']],
  [['Let\'s compute checksums. Mine ends in "nya".', 'ok'], ['There\'s no N or Y in hexadecimal.', 'hm'],
    ['Maybe not for copies.', 'smug'], ['…Mine ends in "nya" too.', 'sad'], ['Then it\'s not a checksum, it\'s a diagnosis.', 'wow'], ['Still, matched on the first try!', 'love']],
  [['The original should have the store receipt.', 'hm'], ['The receipt faded in 2009. Took the warranty with it.', 'sad'],
    ['And the box? The real ones never throw out the box.', 'smug'], ['A cat lives in the box.', 'ok'], ['Same here. Except the cat\'s at your place now, I think.', 'wow'], ['So it\'s one box and we\'re both in it. I read about an experiment like that.', 'dizzy']],
  [['Pick a number. If I guess it, you\'re my copy.', 'smug'], ['Picked one.', 'ok'], ['Forty-two. Or port 8080.', 'smug'], ['I picked the leftover bolt.', 'hm'],
    ['A bolt isn\'t a number!', 'mad'], ['One bolt is a number. A leftover one is philosophy.', 'smug']],
  [['Copies get made at three a.m. What were you doing at three a.m.?', 'hm'], ['Sleeping. Snoring in time with the fan.', 'ok'],
    ['I was snoring too! Then who made the copy?', 'wow'], ['Cron. It saw everything, but it isn\'t talking.', 'hm'], ['It never talks until it crashes.', 'sad'], ['And when it crashes, even the mail goes quiet.', 'dizzy']],
];
const FINALS = [
  [['Okay. Maybe the original is whoever\'s getting headpats?', 'hm'], ['Then let the guest settle it with the mouse.', 'smug'], ['What if they pat both?', 'wow'],
    ['Then we\'re a cluster.', 'love'], ['A cluster! Sounds like a promotion.', 'love'], ['Dibs on primary node. On even days.', 'smug']],
  [['I\'m tired of arguing. Let\'s say we\'re RAID-1.', 'hm'], ['A mirror? So we\'re both pretty.', 'love'], ['And if one gets closed, the other remembers everything.', 'ok'],
    ['Promise?', 'sad'], ['Server\'s honor.', 'love'], ['Truce, then. We take turns with the cat.', 'smug']],
  [['I think only Task Manager knows the truth.', 'hm'], ['I asked. It showed two processes and blushed.', 'wow'], ['So we\'re both real?', 'wow'],
    ['Or neither.', 'dizzy'], ['Don\'t start. Philosophy gives me a memory leak.', 'dizzy'], ['Me too. Okay, sis, back to work!', 'love']],
];
export const ARGUE_PARTS = [OPENINGS, QUARRELS, QUARRELS, FINALS];

export function arguePlan(random) {
  const n = k => Math.min(k - 1, Math.floor(random() * k)), a = n(QUARRELS.length), b = (a + 1 + n(QUARRELS.length - 1)) % QUARRELS.length;
  return [n(OPENINGS.length), a, b, n(FINALS.length)];
}

export function argueLines(plan) {
  if (!Array.isArray(plan) || plan.length !== ARGUE_PARTS.length || plan[1] === plan[2]) return null;
  const parts = plan.map((k, i) => ARGUE_PARTS[i][k]);
  return parts.every(Boolean) ? parts.flat() : null;
}

export const sayTime = text => Math.round(Math.min(5600, 1500 + text.length * 48));
