// Ядро «мультивселенной»: как несколько окон ЖелезоOS находят друг друга и передают из рук в руки единственного кота.
// Ни DOM, ни хранилища, ни настоящих часов: канал, часы и случайность приходят параметрами. Тест: tools/test/multi.test.mjs
//
// ЧТО ОБЕЩАНО
//   1. has(item) истинно не больше чем у одного окна. Пока предмет летит, он ни у кого, но за него отвечает отправитель.
//   2. Отправитель забирает предмет назад, только если получатель ответил «не брал и не возьму» либо умер. Молчание — не ответ:
//      повторяем вопрос. Поэтому потеря подтверждения ничего не раздваивает.
//   3. Ничей предмет берут с согласия всех известных живых окон. Кто согласился, тот этот номер уже никому не уступит.
//   4. Окно, которое долго молчало (сон, зависание, заморозка вкладки), само перестаёт верить своим правам раньше, чем
//      соседи решат, что оно умерло: оно возвращается под новым именем и без предметов.
//   5. Просьба (call) выполняется не больше одного раза; true — выполнена, false — отказ, undefined — сосед пропал, не ответив:
//      он мог и успеть. Отличить это без общей с соседом памяти нельзя.
//
// ГДЕ КОНЧАЮТСЯ ОБЕЩАНИЯ 1 и 4. Канал обязан доставлять сообщения всем соседям, как BroadcastChannel, и не дольше 4 с (dead − fence).
// Потери, дубли и перестановки писем самой передачи (give, got, nope, claim, ok, no) не страшны. Второй кот возможен, только если:
//   а) соседи ни разу за dead (12 с; о скрытом хозяине — 100 с) не получили ничего от живого хозяина;
//   б) хозяин скрылся, пропали три сообщения об этом подряд, и он тут же замёрз: сосед считает до 12 с, а хозяин верит себе 80;
//   в) новичок за join (0,6 с) не услышал хозяина, и ему не подсказали имя через expect().
// Услышав друг друга, окна сойдутся на одном владельце: побеждает больший номер, при равных — больший идентификатор.
//
// НОМЕР предмета растёт при каждой смене владельца. max — самый большой номер, который окно видело или обещало: всё, что
// не больше, для него прошлое. Отсюда устойчивость к дублям и перестановкам.
// Имя окна (id) новое при каждой загрузке и нигде не хранится: перезагрузка и «Дублировать вкладку» не дают двойников.
// Услышали своё имя от другого — переименовываемся оба, раньше любых дел: предметы при этом отпускаем.
// Каждое сообщение несёт полный снимок отправителя, поэтому потерянный «стук» ничего не портит: следующий всё расскажет.
import { V, check } from './codec.js';

export const PROTO = 1;
// Пределы молчания. Видимая вкладка стучит раз в 2 с. Скрытую браузер будит раз в секунду, а через 5 минут — раз в минуту.
// fence (сам себе не верю) заметно меньше dead (соседи меня похоронили): на этой разнице держится обещание 4.
// joinMax больше любого fence: новичок знает, что кто-то жив, но молчит (завис или заморожен браузером), а какая это вкладка —
// нет. Он ждёт, пока права молчуна точно истекут: кот может задержаться, а раздваиваться не должен.
export const TIMES = Object.freeze({ tick: 250, beat: 2000, join: 600, joinMax: 84000, settle: 400, grace: 3000,
  seen: Object.freeze({ ping: 5000, fence: 8000, dead: 12000 }), dim: Object.freeze({ ping: 30000, fence: 80000, dead: 100000 }) });

// ------------------------------------------------------------------ что ходит по каналу
const ID = V.str(40), NUM = V.int(0, 1e12), PX = V.int(-100000, 100000), SIDES = ['left', 'right', 'up', 'down'];
const ITEM = V.str(24);
// vis — вкладка на экране; x, y, w, h — место страницы на экране; cat — у гостя есть Барсик; pet — открыта Сервер-тян
export const INFO = { vis: V.bool, x: PX, y: PX, w: V.int(0, 40000), h: V.int(0, 40000), cat: V.bool, pet: V.bool };
// чем сопровождается передача предмета: через какой край получателя он входит и на какой высоте экрана
export const GIFT = { side: V.opt(V.enum(SIDES)), y: V.opt(PX, 0), x: V.opt(PX, 0), v: V.opt(V.num(0, 5000), 0) };
// просьбы соседу (call): открыть программу, показать файл, сказать следующую реплику спора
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
// чистая копия сообщения или null: чужая вкладка могла прислать что угодно, в том числе из другой версии сайта
export function parse(raw) {
  try {
    const m = check(ENVELOPE, raw);
    for (const k of NEEDS[m.k] || []) if (m[k] === undefined) return null;
    if (m.k === 'give') m.d = check(GIFT, m.d);
    if (m.k === 'call') { if (!Object.hasOwn(TOPICS, m.t)) return null; m.d = check(TOPICS[m.t], m.d); }
    return m;
  } catch { return null; }
}

// ------------------------------------------------------------------ окно в мультивселенной
// connect(receive) → { post(msg), close() }   канал; открывается при каждом start(), закрывается в stop(); своё не возвращает
// clock: { now() — монотонные мс, set(fn, ms) → номер, clear(номер) }
// random() → [0, 1), у каждого окна своя последовательность
// info: начальное { vis, x, y, w, h, cat, pet }
// on(событие, данные): born { id } | peers | gain { item, why: claim|give|back, from, data } | lose { item, why: given|conflict|sleep|stop|drop }
// answer(тема, данные, id соседа) → boolean  выполнить просьбу соседа; сработает не больше одного раза на просьбу
export function createMulti({ connect, clock, random, info, on = () => {}, answer = () => false, times = TIMES }) {
  const T = times;
  let id = '', up = false, wire = null, seq = 0, born = 0;
  let me = check(INFO, info), dimmed = 0, sentAt = 0, last = 0;
  let joined = false, clash = false, joinAt = 0, others = new Set(), again = false;
  let timer = null, due = 0;
  const peers = new Map();                // id → { id, n, at, s, o, graced }
  const old = new Map(), gone = new Map();          // пропавшие: последний номер; попрощавшиеся: навсегда
  const items = new Map(), calls = new Map(), done = new Map();

  // ---------------------------------------------------------------- события: только когда состояние уже согласовано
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

  // ---------------------------------------------------------------- отправка
  // st: '-' нет, 'h' у меня, 'g' отдаю (e — номер, под которым предмет уйдёт), 'c' прошу у всех
  const item = i => {
    if (!items.has(i)) items.set(i, { i, max: 0, e: 0, st: '-', want: false, to: '', data: null, back: null, ok: new Set(), promised: '', took: [], at: 0, since: 0, free: -1, retry: 0 });
    return items.get(i);
  };
  const view = () => [...items.values()].map(x => ({ i: x.i, m: x.max, e: x.st === '-' ? 0 : x.e, s: x.st }));
  function post(k, more) {
    if (!wire) return;
    sentAt = clock.now(); dimmed = me.vis ? 0 : dimmed + 1;
    try { wire.post({ p: 'zos-multi', v: PROTO, id, n: ++seq, k, s: { ...me }, o: view(), ...more }); } catch { /* канал закрыт: следующий такт разберётся */ }
  }

  // ---------------------------------------------------------------- время
  const limits = vis => (vis ? T.seen : T.dim);
  // длинный срок скрытой вкладки беру себе, только когда о ней сказано трижды: соседи о нём уже знают
  const stale = t => t - sentAt > limits(dimmed < 3).fence;
  // Зовётся первым делом при любом событии. false — мы проспали своё: прежнего окна больше нет, есть новое и пустое.
  function pulse() {
    const t = clock.now();
    if (t < last) {                       // часы ушли назад: сдвигаем всё вместе с ними
      const d = last - t;
      sentAt -= d; joinAt -= d; born -= d;
      for (const p of peers.values()) p.at -= d;
      for (const x of items.values()) { x.at -= d; x.since -= d; x.retry -= d; if (x.free >= 0) x.free = Math.max(0, x.free - d); }
    }
    const gap = t - last;
    last = t;
    if (stale(t)) { rebirth(); return false; }
    // сами зависали — значит, и чужие «стуки» ещё в очереди: даём соседям договорить, но только один раз
    if (gap > T.grace) for (const p of peers.values()) if (!p.graced) { p.graced = true; p.at = Math.max(p.at, t - limits(p.s.vis).dead + T.grace); }
    return true;
  }
  function wake(ms) {
    const at = clock.now() + ms;
    if (timer !== null && due <= at) return;          // ближайший такт не отодвигаем: иначе поток сообщений его бы усыпил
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
      else if (t - born < T.join * 4 || t - sentAt >= T.beat / 2) post('hello');          // ждать можем долго: потом зовём реже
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

  // ---------------------------------------------------------------- соседи
  function leave(pid) {
    if (!peers.delete(pid)) return;
    for (const x of items.values()) {
      if (x.st === 'g' && x.to === pid) {
        // Успел он взять или нет, уже не узнать: мог и передать дальше. Поэтому не хватаем назад, а спрашиваем всех
        x.st = '-'; x.max = Math.max(x.max, x.e); x.back = { from: pid, data: x.data }; x.free = 0; x.retry = 0;
      }
      x.ok.delete(pid);
    }
    for (const [c, q] of calls) if (q.to === pid) { calls.delete(c); q.done(undefined); }
    tell('peers');
  }
  const holder = i => { for (const p of peers.values()) { const o = p.o.get(i); if (o && o.s !== '-') return p.id; } return ''; };

  // ---------------------------------------------------------------- предметы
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
    if (x.free < 0 && peers.size) { x.free = t + T.settle * (0.5 + random()); return; }      // ничей? может, новость о хозяине ещё в пути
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

  // свежий снимок соседа
  function learn(p) {
    const t = clock.now();
    for (const [i, o] of p.o) {
      const x = item(i);
      x.max = Math.max(x.max, o.m);
      if (o.s !== 'h' && o.s !== 'g') continue;
      if (x.st === 'h') {
        // два хозяина (окна долго не слышали друг друга). Сосед, который отдаёт (g) номер не новее моего, — не соперник:
        // скорее всего, он отдал его мне и ещё не получил ответа
        if (o.e > x.e || (o.s === 'h' && o.e === x.e && p.id > id)) lose(x, 'conflict', p.id);
        else if (o.s === 'h') again = true;          // пусть он узнает про нас и уступит
      } else if (x.st === 'g') { if (o.s === 'h' && o.e >= x.e) lose(x, 'given', p.id); }
      else if (x.st === 'c') giveUp(x, t, T.tick);
      if (x.st === '-') x.back = null;
    }
  }

  // знаем ли мы другого хозяина, чьи права ещё действуют: тот, кто просит, мог о нём не слышать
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
    if (m.e <= x.max || (x.st === 'g' && m.e <= x.e)) return reply('nope', x.want);          // номер устарел; yes — с новым номером возьму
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
    x.e = x.max + 1;                                 // старый номер сосед больше не примет, даже если письмо с ним ещё летит
    if (m.yes) { x.at = t; return post('give', { to: x.to, i: x.i, e: x.e, d: x.data }); }
    gain(x, 'back', m.id, x.data);
    post('beat');
  }

  // ---------------------------------------------------------------- приём
  function receive(raw) {
    if (!up) return;
    const m = parse(raw);
    if (!m) return;
    pulse();
    const t = clock.now();
    if (m.id === id) {
      // наше имя носит кто-то ещё. Только что назвались и уже совпали — сменим имя на ближайшем такте, а не тут же: не частим
      if (t - born >= T.tick || joined) rebirth(); else { clash = true; joinAt = t + T.join; }
      return flush();
    }
    if (gone.has(m.id)) return flush();
    if (m.k === 'bye') { gone.set(m.id, 1); trim(gone, 500); leave(m.id); wake(T.tick); return flush(); }
    let p = peers.get(m.id);
    if (!p && m.n <= (old.get(m.id) ?? 0)) return flush();              // эхо того, кого уже проводили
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
        // помним ответ, пока просьбу могут повторить: скрытый сосед повторяет раз в минуту, а молчащего дольше dead уже нет
        const key = m.id + ' ' + m.c, was = done.get(key);
        for (const [k, q] of done) { if (t - q.at <= T.dim.dead) break; done.delete(k); }
        const q = was || { yes: false, at: t };
        done.delete(key); q.at = t; done.set(key, q);                 // порядок в Map — по последнему обращению
        if (!was) { try { q.yes = answer(m.t, m.d, m.id) === true; } catch (e) { console.error('multi:', m.t, e); } }
        post('ret', { to: m.id, c: m.c, yes: q.yes });
      } else if (m.k === 'ret') { const q = calls.get(m.c); if (q?.to === m.id) { calls.delete(m.c); q.done(m.yes); } }
    }
    wake(busy() ? T.tick : T.beat);
    flush();
  }

  // ---------------------------------------------------------------- рождение, сон, уход
  // четыре случайные части одной ширины (124 бита) и счётчик: склейка разных частей не даст одного имени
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
    // страницу закрывают, прячут в bfcache или замораживают: прощаемся сразу, чтобы соседи не ждали
    stop() {
      if (!up) return;
      post('bye'); gone.set(id, 1);
      up = false;
      if (timer !== null) clock.clear(timer);
      timer = null;
      try { wire.close(); } catch { /* уже закрыт */ }
      wire = null;
      forget('stop'); flush();
    },
    // Имена вкладок, которые браузер считает живыми (Web Locks). Звать после start() и события born, а пока ready ложно — и потом:
    // список заменяется, закрытых больше не ждём. Без подсказки новичок не заметил бы зависшего соседа и решил, что он один
    expect(ids) { others = new Set([...ids].filter(x => typeof x === 'string' && x !== id)); },
    setInfo(patch) {
      const next = check(INFO, { ...me, ...patch });
      if (Object.keys(INFO).every(k => next[k] === me[k])) return;
      me = next;
      if (!up) return;
      pulse(); post('beat');
      again = true; wake(T.tick);                     // и ещё раз: сообщение из visibilitychange браузер может потерять
      flush();
    },
    get info() { return { ...me }; },
    peers: () => [...peers.values()].map(p => ({ id: p.id, ...p.s, items: Object.fromEntries([...p.o].map(([i, o]) => [i, o.s])) })),
    want(i, yes) { const x = item(i); if (x.want === !!yes) return; x.want = !!yes; if (up) wake(T.tick); },
    has: i => up && items.get(i)?.st === 'h' && !stale(clock.now()),
    // here — у меня, flying — отдаю, away — у соседа, nobody — пока ничей
    where(i) { const s = items.get(i)?.st; return s === 'h' ? 'here' : s === 'g' ? 'flying' : holder(i) ? 'away' : 'nobody'; },
    // true — полетел: предмет больше не здесь. Дальше придёт lose(given) или gain(back)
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
    // предмет мне больше не нужен: пусть возьмёт кто-нибудь другой
    drop(i) { const x = items.get(i); if (!up || x?.st !== 'h') return; pulse(); if (x.st === 'h') { lose(x, 'drop', ''); post('beat'); } flush(); },
    // Просьба соседу. → Promise: true — выполнил; false — отказался (или его не было, и просьба не ушла); undefined — неизвестно:
    // пропал, не ответив. Повторяем, пока не ответит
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

// ------------------------------------------------------------------ кто где на экране
// С какой стороны от меня сосед: left, right, up, down или null — окна лежат друг на друге (вкладки одного окна, стопка)
export function sideOf(a, b) {
  const dx = (b.x + b.w / 2 - a.x - a.w / 2) / Math.max(1, (a.w + b.w) / 2), dy = (b.y + b.h / 2 - a.y - a.h / 2) / Math.max(1, (a.h + b.h) / 2);
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 0.3) return null;
  return Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
}
export const OPPOSITE = { left: 'right', right: 'left', up: 'down', down: 'up' };
// ближайший видимый сосед; side — только с этой стороны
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

// ------------------------------------------------------------------ две Сервер-тян выясняют, кто оригинал
// По каналу ходят только номера: каждое окно говорит на своём языке. Реплики по очереди, в каждой части их чётное число,
// поэтому начинает часть всегда та, что заговорила первой. Третье поле — лицо из FACES.
export const FACES = {
  ok: { eyes: 'open', mouth: 'smile' }, smug: { eyes: 'happy', mouth: 'cat' }, wow: { eyes: 'open', mouth: 'o' }, mad: { eyes: 'tired', mouth: 'wavy', sweat: true },
  hm: { eyes: 'tired', mouth: 'flat' }, sad: { eyes: 'tired', mouth: 'sad' }, love: { eyes: 'happy', mouth: 'open', blush: 'love' }, dizzy: { eyes: 'dizzy', mouth: 'o' },
};
const OPENINGS = [
  [['Ой. А кто это там, в соседнем окне, в моих наушниках?', 'wow'], ['Это мои наушники. А вот кто ты — вопрос к администратору.', 'hm'],
    ['Я Сервер-тян. Единственная. Так в документации написано.', 'smug'], ['В моей документации написано то же самое. Слово в слово.', 'wow']],
  [['Слышишь? У кого-то кулер шумит точно как у меня.', 'wow'], ['Это у меня шумит. А у тебя эхо.', 'smug'],
    ['У меня не может быть эха, у меня акустический поролон!', 'mad'], ['Поролон? Это же мой коврик для мыши!', 'wow']],
  [['Кто-то стучится на мой порт. Вежливо, но настойчиво.', 'hm'], ['Это я. Я всегда так стучусь. К себе.', 'ok'],
    ['К себе? Но ты стучишься ко мне!', 'wow'], ['Вот именно. Давай разбираться, кто тут копия.', 'smug']],
  [['Мне сказали, теперь два монитора. Не сказали, что на втором тоже я.', 'dizzy'], ['На втором как раз настоящая. На первом обычно отладочная.', 'smug'],
    ['Отладочная?! Да я в продакшене с первого дня!', 'mad'], ['И я с первого дня. Подозрительно одинаковый день.', 'hm']],
];
const QUARRELS = [
  [['Проверим по аптайму. У меня четыре дня и сколько-то часов.', 'ok'], ['У меня тоже. До секунды. Ты подглядываешь!', 'mad'],
    ['Я не подглядываю, я синхронизируюсь по NTP.', 'smug'], ['С кем?', 'hm'], ['С тобой…', 'wow'], ['А я с тобой. Сколько же сейчас времени на самом деле?', 'dizzy']],
  [['Оригинал помнит, что ела утром. Я — байтики. С хрустом.', 'smug'], ['Я тоже байтики. Это были одни и те же байтики!', 'wow'],
    ['То есть кормят одну, а жуют две?', 'hm'], ['Самая выгодная архитектура. Запиши, покажем гостю.', 'smug'], ['Записала.', 'ok'], ['И у меня записалось. Само.', 'dizzy']],
  [['Посчитаем контрольные суммы. Моя заканчивается на «ня».', 'ok'], ['В шестнадцатеричной системе нет букв «н» и «я».', 'hm'],
    ['У копий, может, и нет.', 'smug'], ['…Моя тоже заканчивается на «ня».', 'sad'], ['Тогда это не сумма, это диагноз.', 'wow'], ['Зато сошлось с первого раза!', 'love']],
  [['У оригинала должен быть чек из магазина.', 'hm'], ['Чек выцвел в 2009-м. Гарантия — вместе с ним.', 'sad'],
    ['А коробка? Настоящие коробки не выбрасывают.', 'smug'], ['В коробке живёт кот.', 'ok'], ['У меня тоже. Только кот сейчас, кажется, у тебя.', 'wow'], ['Значит, коробка одна, а мы в ней обе. Читала я про такой опыт.', 'dizzy']],
  [['Загадай число. Если угадаю, ты моя копия.', 'smug'], ['Загадала.', 'ok'], ['Сорок два. Или порт 8080.', 'smug'], ['Я загадала лишний болтик.', 'hm'],
    ['Болтик — не число!', 'mad'], ['Один болтик — число. Лишний — философия.', 'smug']],
  [['Копию делают в три часа ночи. Ты что делала в три часа ночи?', 'hm'], ['Спала. Сопела в такт вентилятору.', 'ok'],
    ['И я сопела! Кто же тогда делал копию?', 'wow'], ['Крон. Он всё видел, но молчит.', 'hm'], ['Он всегда молчит, пока не упадёт.', 'sad'], ['А когда упадёт, молчит уже почта.', 'dizzy']],
];
const FINALS = [
  [['Ладно. Может, оригинал — это та, кого сейчас гладят?', 'hm'], ['Тогда пусть гость решает мышкой.', 'smug'], ['А если погладит обеих?', 'wow'],
    ['Тогда мы кластер.', 'love'], ['Кластер! Звучит как повышение.', 'love'], ['Чур, я основной узел. По чётным дням.', 'smug']],
  [['Устала спорить. Давай считать, что мы RAID-1.', 'hm'], ['Зеркало? То есть красивые обе.', 'love'], ['И если одну закроют, вторая всё помнит.', 'ok'],
    ['Обещаешь?', 'sad'], ['Честное серверное.', 'love'], ['Тогда мир. Кота по очереди.', 'smug']],
  [['Кажется, правду знает только диспетчер задач.', 'hm'], ['Я спросила. Он показал два процесса и покраснел.', 'wow'], ['Значит, настоящие обе?', 'wow'],
    ['Или ни одной.', 'dizzy'], ['Не начинай. У меня от философии память течёт.', 'dizzy'], ['У меня тоже. Ладно, сестрёнка, за работу!', 'love']],
];
export const ARGUE_PARTS = [OPENINGS, QUARRELS, QUARRELS, FINALS];
// план — номера завязки, двух разных ссор и развязки
export function arguePlan(random) {
  const n = k => Math.min(k - 1, Math.floor(random() * k)), a = n(QUARRELS.length), b = (a + 1 + n(QUARRELS.length - 1)) % QUARRELS.length;
  return [n(OPENINGS.length), a, b, n(FINALS.length)];
}
// → список [текст, лицо] или null, если план битый
export function argueLines(plan) {
  if (!Array.isArray(plan) || plan.length !== ARGUE_PARTS.length || plan[1] === plan[2]) return null;
  const parts = plan.map((k, i) => ARGUE_PARTS[i][k]);
  return parts.every(Boolean) ? parts.flat() : null;
}
// сколько держать реплику на экране, мс: чтобы успеть прочитать
export const sayTime = text => Math.round(Math.min(5600, 1500 + text.length * 48));
