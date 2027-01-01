// node --test tools/test/world.test.mjs
// Сохранность мира: настоящие модули сайта запускаются в нескольких «окнах» (node:vm) над одним общим хранилищем.
// Окно можно усыпить (события не доходят), убить на N-й записи (дальше его записи не существуют) и заставить хранилище отказать.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const STATIC = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../zhelezo-os/static');
const same = (a, b, msg) => assert.deepEqual(JSON.parse(JSON.stringify(a ?? null)), b, msg);         // объекты из vm — с чужими прототипами

// ------------------------------------------------------------------ модуль ES → функция: связи модулей остаются настоящими
function compile(file) {
  const names = [], pre = [];
  const src = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
    .replace(/^import\s+(?:\{([^}]*)\}\s+from\s+)?'([^']+)';.*$/gm, (_, what, from) => {
      const list = (what || '').split(',').map(s => s.trim()).filter(Boolean).map(s => s.split(/\s+as\s+/));
      pre.push(`const $${pre.length} = require(${JSON.stringify(from)});`);
      // живые ссылки не нужны: берём значения сразу, как только модуль выполнен
      return `const { ${list.map(([a, b]) => (b ? `${a}: ${b}` : a)).join(', ')} } = $${pre.length - 1};`;
    })
    .replace(/^export\s+(const|let|function|async function|class)\s+([\w$]+)/gm, (_, kind, name) => { names.push(name); return `${kind} ${name}`; });
  assert.ok(!/^(import|export)\b/m.test(src), `не разобрал import/export: ${file}`);
  return `(function (require, exports) { ${names.map(n => `Object.defineProperty(exports, '${n}', { get: () => ${n}, enumerable: true });`).join(' ')} ${pre.join(' ')}\n${src}\n})`;
}

// ------------------------------------------------------------------ общий «компьютер»: хранилище, часы, замки, окна
class Box {
  constructor(init = {}) {
    this.data = new Map(Object.entries(init).map(([k, v]) => [k.startsWith('zos') ? k : 'zos:' + k, typeof v === 'string' && k.startsWith('zos') ? v : JSON.stringify(v)]));
    this.now = Date.UTC(2026, 11, 20, 9, 0, 0); this.wins = []; this.queue = []; this.held = null; this.writes = 0; this.quota = Infinity; this.reject = null;
  }
  read(k) { const v = this.data.get('zos:' + k); return v == null ? null : JSON.parse(v); }
  size() { let n = 0; for (const [k, v] of this.data) n += k.length + v.length; return n; }
  world() { return Object.fromEntries([...this.data].filter(([k]) => k.startsWith('zos:') && k !== 'zos:epoch' && k !== 'zos:tx').sort()); }
  clone() { const b = new Box(); b.data = new Map(this.data); b.now = this.now; b.quota = this.quota; return b; }
  // замок: один держит, остальные ждут
  pump() { while (!this.held && this.queue.length) { const q = this.queue.shift(); this.held = q; q.signal = null; const r = q.fn({}); const free = () => { if (this.held === q) { this.held = null; this.pump(); } }; if (r?.then) { q.free = free; r.then(free); } else free(); } }
  step(ms) { this.now += ms; for (const w of this.wins) if (w.alive && !w.asleep) w.tick(); }
}
class El {                       // узла страницы хватает ровно на то, чем пользуются модули
  constructor(tag) { Object.assign(this, { tagName: tag, kids: [], on: {}, dataset: {}, style: { setProperty() {} }, attrs: {}, text: '', isConnected: true, hidden: false, className: '' }); const set = this.cls = new Set(); this.classList = { add: c => set.add(c), remove: c => set.delete(c), toggle: (c, on) => (on ?? !set.has(c) ? set.add(c) : set.delete(c)), contains: c => set.has(c) }; }
  get nodeType() { return 1; }
  append(...k) { this.kids.push(...k); } prepend(...k) { this.kids.unshift(...k); } after() {} before() {} remove() {}
  replaceChildren(...k) { this.kids = k; this.text = ''; }
  addEventListener(ev, fn) { (this.on[ev] ||= []).push(fn); } removeEventListener() {}
  setAttribute(k, v) { this.attrs[k] = v; } getAttribute(k) { return this.attrs[k] ?? null; }
  get children() { return this.kids; } focus() { El.focused = this; } closest() { return null; } querySelector() { return null; } querySelectorAll() { return []; }
  set textContent(v) { this.text = String(v); this.kids = []; } get textContent() { return this.text + this.kids.map(k => k.textContent ?? String(k)).join(''); }
  get firstChild() { return this.kids[0]; }
  *all() { yield this; for (const k of this.kids) if (k instanceof El) yield* k.all(); }
  button(label) { return [...this.all()].find(e => e.tagName === 'button' && e.textContent.includes(label)); }
  click() { for (const fn of this.on.click || []) fn({ target: this, preventDefault() {} }); }
}
const BOOT = new vm.Script(fs.readFileSync(path.join(STATIC, 'js/world-boot.js'), 'utf8'), { filename: 'world-boot.js' });
class Win {
  constructor(box, { page = '/', locks = true, dieAt = Infinity, stubs = {}, tab = new Map(), hidden = false } = {}) {
    Object.assign(this, { box, page, stubs, alive: true, asleep: false, left: dieAt, on: {}, timers: [], mods: new Map(), ids: {}, reloads: 0, hiddenNow: hidden });
    const win = this;
    const storage = {
      getItem: k => box.data.get(k) ?? null,
      setItem(k, v) { win.change(k, String(v)); }, removeItem(k) { win.change(k, null); },
      key: i => [...box.data.keys()][i] ?? null, get length() { return box.data.size; },
    };
    const doc = this.doc = new El('document');
    Object.assign(doc, { documentElement: new El('html'), body: new El('body'), createElement: t => new El(t), createTextNode: t => ({ nodeType: 3, textContent: t }), createDocumentFragment: () => new El('#f'), head: new El('head'), querySelectorAll: () => [], getElementById: id => (this.ids[id] ||= new El('div')) });
    doc.documentElement.lang = 'ru';
    Object.defineProperty(doc, 'hidden', { get: () => win.hiddenNow });
    class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(box.now); } static now() { return box.now; } }
    const timer = (fn, ms, every) => win.timers.push({ fn, at: box.now + (ms || 0), every: every ? Math.max(1, ms) : 0 });
    const ctx = this.ctx = vm.createContext({
      localStorage: storage, sessionStorage: { getItem: k => tab.get(k) ?? null, setItem: (k, v) => tab.set(k, v), removeItem: k => tab.delete(k) },
      document: doc, console, TextEncoder, TextDecoder, AbortController, URL, Date: FakeDate, Math: Object.defineProperties({}, Object.getOwnPropertyDescriptors(Math)), matchMedia: () => ({ matches: false }),
      location: { pathname: page, origin: 'https://x', reload: () => { win.reloads++; } },
      addEventListener: (ev, fn) => { (win.on[ev] ||= []).push(fn); }, removeEventListener() {},
      setTimeout: (fn, ms) => timer(fn, ms, false), setInterval: (fn, ms) => timer(fn, ms, true),
      clearTimeout: id => { if (win.timers[id - 1]) win.timers[id - 1].fn = null; }, clearInterval: id => { if (win.timers[id - 1]) win.timers[id - 1].fn = null; },
      requestAnimationFrame: () => 0, cancelAnimationFrame() {},
      navigator: locks ? { locks: {
        request(name, { signal } = {}, fn) { const q = { name, fn, win }; signal?.addEventListener('abort', () => { box.queue = box.queue.filter(x => x !== q); }); box.queue.push(q); box.pump(); return new Promise(() => {}); },
        query: async () => ({ held: box.held ? [{ name: box.held.name }] : [], pending: box.queue.map(q => ({ name: q.name })) }),
      } } : {},
    });
    ctx.window = ctx.self = ctx; ctx.parent = ctx;
    box.wins.push(this);
  }
  // запись или удаление ключа. Убитое окно «пишет» в пустоту: его процесса уже нет
  change(k, v) {
    const { box } = this;
    if (!this.alive) return;
    if (v !== null && (box.reject === k || box.size() - (box.data.has(k) ? k.length + box.data.get(k).length : 0) + k.length + v.length > box.quota)) throw new DOMException('мест нет', 'QuotaExceededError');
    if (this.left-- <= 0) { this.die(); return; }
    if (v === null) { if (!box.data.delete(k)) return; } else { if (box.data.get(k) === v) return; box.data.set(k, v); }
    if (v !== null) { box.writes++; this.wrote = (this.wrote || 0) + 1; }
    for (const w of box.wins) if (w !== this && w.alive) (w.inbox ||= []).push(k);
    if (!this.holdEvents) for (const w of box.wins) if (w !== this && w.alive && !w.asleep) w.deliver();
  }
  deliver() { const q = this.inbox || []; this.inbox = []; for (const key of q) this.fire('storage', { key }); }
  fire(ev, e = {}) { for (const fn of this.on[ev] || []) fn(e); }
  tick() { for (const t of [...this.timers]) while (t.fn && t.at <= this.box.now) { const { fn } = t; if (t.every) t.at = Math.max(t.at + t.every, this.box.now - t.every + 1); else t.fn = null; fn(); } }
  die() { this.alive = false; this.box.queue = this.box.queue.filter(q => q.win !== this); if (this.box.held?.win === this) this.box.held.free(); }
  wake() { this.asleep = false; }
  boot() { BOOT.runInContext(this.ctx); return this; }
  get world() { return this.ctx.zosWorld; }
  // экран возврата показан, и скрипты страницы запрещены
  get stopped() { return !!this.world.halted && this.doc.head.kids.some(k => k.attrs.content === "script-src 'none'"); }
  load(rel) {
    const file = path.posix.normalize(rel);
    if (this.mods.has(file)) return this.mods.get(file);
    const exports = {};
    this.mods.set(file, exports);
    if (this.stubs[file]) return Object.assign(exports, typeof this.stubs[file] === 'function' ? this.stubs[file](this) : this.stubs[file]);
    vm.runInContext(compile(path.join(STATIC, file)), this.ctx, { filename: file })(s => this.load(path.posix.join(path.posix.dirname(file), s)), exports);
    return exports;
  }
}
const QUIET = { 'js/achievements.js': { unlock() {}, has: () => false }, 'js/extra.js': { needCss() {}, fill: (el, ...k) => el.replaceChildren(...k.flat(9).filter(x => x != null && x !== false)), seeded: () => () => 0.5 } };
const open = (box, opts = {}) => new Win(box, { stubs: QUIET, ...opts }).boot();
// окно с автономным «сервером»: такт раз в две секунды, как в api.js
function os(box, opts) {
  const w = open(box, opts), L = w.load('js/local.js');
  L.localStart(); w.last = L.localSnap();
  w.ctx.setInterval(() => { w.last = L.localSnap(); }, 2000);
  return Object.assign(w, { L, feed: () => L.localAction('feed', 'Тест'), pet: () => L.localAction('pet', 'Тест') });
}
const run = (box, sec) => { for (let i = 0; i < sec * 2; i++) box.step(500); };
const feeds = box => box.read('world').c.feeds;

// ------------------------------------------------------------------ 1. Мир «сервера»
test('Astra 1: окно, закрытое после чужой кормёжки, её не стирает', () => {
  const box = new Box(), a = os(box), b = os(box), before = feeds(box);
  assert.equal(a.feed().ok, true);
  assert.equal(feeds(box), before + 1);
  b.fire('pagehide');
  assert.equal(feeds(box), before + 1);
});

test('два окна гладят по очереди: не пропадает ни одного раза, даже если события storage не доходят', () => {
  for (const locks of [true, false]) {
    const box = new Box(), a = os(box, { locks }), b = os(box, { locks });
    a.ctx.Math.random = b.ctx.Math.random = () => 0.99;                // гости сегодня ничего не делают
    a.asleep = b.asleep = true;
    const was = box.read('world').c.pets;
    for (let i = 0; i < 12; i++) { box.now += 3000; assert.equal((i % 2 ? a : b).pet().ok, true); (i % 2 ? b : a).L.localSnap(); }
    assert.equal(box.read('world').c.pets, was + 12);
  }
});

test('гостей ведёт одно окно; пишет не чаще, чем раньше одно', () => {
  for (const locks of [true, false]) {
    const box = new Box(), a = os(box, { locks }), b = os(box, { locks }), c = os(box, { locks });
    run(box, 20);
    for (const w of [a, b, c]) w.wrote = 0;
    run(box, 120);
    const n = [a, b, c].map(w => w.wrote || 0);
    assert.equal(n.filter(Boolean).length, 1, `писали окна: ${n}`);
    assert.ok(n.some(x => x >= 15 && x <= 24), `записей за две минуты: ${n} (раньше одно окно делало 20)`);
    same(c.last.counters, box.read('world').c);
  }
});

test('ведущий упал посреди работы: руль берёт другой и начинает со свежего мира', () => {
  for (const locks of [true, false]) {
    const box = new Box(), a = os(box, { locks }), b = os(box, { locks });
    run(box, 30);
    box.now += 1000;
    assert.equal(b.feed().ok, true);
    const was = box.read('world');
    a.left = 0; run(box, 10);                                            // умер на первой же своей записи
    assert.equal(a.alive, false);
    b.wrote = 0; run(box, 60);
    assert.ok(b.wrote >= 7, `второе окно подхватило: ${b.wrote}`);
    const now = box.read('world');
    for (const k of Object.keys(was.c)) assert.ok(now.c[k] >= was.c[k], `${k}: ${was.c[k]} → ${now.c[k]}`);
    assert.ok(now.seen > was.seen);
  }
});

test('спрятанное окно-ведущий уступает место видимому', async () => {
  const box = new Box(), a = os(box);
  a.hiddenNow = true; a.fire('visibilitychange');
  run(box, 20);
  a.wrote = 0; run(box, 20);
  assert.ok(a.wrote >= 2, 'одно и спрятанное — работает');
  const b = os(box);
  for (let i = 0; i < 20; i++) { run(box, 1); await null; await null; await null; }
  a.wrote = b.wrote = 0; run(box, 30);
  assert.equal(a.wrote, 0); assert.ok(b.wrote >= 4);
});

test('события гостей видны во всех окнах, счётчики растут', () => {
  const box = new Box(), a = os(box), b = os(box);
  for (const w of [a, b]) w.ctx.Math.random = () => 0.001;            // каждый гость кормит
  run(box, 400);
  assert.ok(a.last.events.length >= 5, 'события копятся');
  same(b.last.events, JSON.parse(JSON.stringify(a.last.events)));
  const ids = b.last.events.map(e => e.id);
  assert.ok(ids.every((x, i) => !i || x > ids[i - 1]));
});

test('запись в гостевой и рисунок: нет места — честный отказ, и счётчик не вырос', () => {
  for (const key of ['zos:localBook', 'zos:world', 'zos:tx']) {
    const box = new Box(), a = os(box), was = box.world();
    box.reject = key;
    const r = a.L.localBookPost('Я', 'Привет, железо', 'Я');
    assert.equal(r.ok, false); assert.equal(r.status, 507);
    assert.deepEqual(box.world(), was);
    box.reject = null;
    assert.equal(a.L.localBookPost('Я', 'Привет, железо', 'Я').ok, true, 'после отказа ждать не заставляют');
    assert.equal(box.read('localBook').length, 1);
  }
});

test('хранилище закрыто совсем: «сервер» живёт в памяти', () => {
  const box = new Box(); box.quota = 0;
  const a = os(box), was = a.last.counters.feeds;
  assert.equal(a.feed().ok, true);
  run(box, 10);
  assert.ok(a.last.counters.feeds >= was + 1);
});

test('кормёжка и ласка: не записалось — не «успех»', () => {
  for (const act of ['feed', 'pet']) {
    const box = new Box(), a = os(box), b = os(box), was = box.world();
    box.reject = 'zos:world';
    const no = a[act]();
    assert.deepEqual([no.ok, no.status], [false, 507]); assert.match(no.error, /кончилось место/);
    assert.deepEqual(box.world(), was);
    box.reject = null;
    assert.equal(a[act]().ok, true, 'неудачная попытка паузы не начинает');
    assert.equal(box.read('world').c[act + 's'], JSON.parse(was['zos:world']).c[act + 's'] + 1);
    b.asleep = true;
    a.load('js/util.js').store.clear();
    const late = b[act]();
    assert.deepEqual([late.ok, late.status], [false, 409]); assert.match(late.error, /Мир сменился/);
  }
});

test('часы перевели назад: пауза не растёт, сытость второй раз не отнимают', () => {
  const box = new Box(), a = os(box), sat = () => a.L.localSnap().pet.satiety;
  assert.equal(a.feed().ok, true);
  const was = sat();
  box.now -= 3600e3;
  const again = a.feed();
  assert.ok(again.ok || again.retry <= 8, JSON.stringify(again));
  const fed = sat();
  box.now += 3600e3;
  assert.ok(sat() >= Math.min(was, fed), `сытость ${was} → ${sat()}`);
  // а если неверными были прежние часы (ушли на год вперёд), голод не останавливается на год
  box.now -= 365 * 864e5; a.pet();
  const then = sat(); box.now += 900e3;
  assert.ok(sat() < then);
});

// ------------------------------------------------------------------ 2. Касса
const shop = (box, opts) => { const w = open(box, { page: '/web/shop/index.html', ...opts }); w.load('web/shop/main.js'); return w; };
const buy = (w, name) => [...w.ids.list.all()].find(e => e.className?.startsWith?.('item') && e.textContent.includes(name)).button('Купить');
const purse = box => ({ coins: box.read('coins'), items: box.read('shop') || [], spent: box.read('spent') || 0 });
const PAID = { coins: 20, items: ['hand3'], spent: 80 }, FULL = { coins: 100, items: [], spent: 0 };

test('Astra 2: покупка — либо всё, либо ничего, что бы ни отказало', () => {
  const ok = new Box({ coins: 100 }), w = shop(ok);
  buy(w, 'Третья рука').click();
  assert.deepEqual(purse(ok), PAID);
  assert.match(w.ids.says.textContent, /^Бери/);
  for (const key of ['zos:coins', 'zos:shop', 'zos:spent', 'zos:tx']) {
    const box = new Box({ coins: 100 }), s = shop(box);
    box.reject = key;
    buy(s, 'Третья рука').click();
    assert.deepEqual(purse(box), FULL, key);
    assert.match(s.ids.says.textContent, /Не могу продать/);
    assert.equal(box.data.has('zos:tx'), false);
  }
});

test('покупка: окно погибло на любой записи — следующий запуск видит всё или ничего', () => {
  const seen = new Set();
  for (let n = 0; n < 8; n++) {
    const box = new Box({ coins: 100 }), s = shop(box);
    s.left = n;
    buy(s, 'Третья рука').click();
    open(box);
    const got = JSON.stringify(purse(box));
    assert.ok([PAID, FULL].some(x => JSON.stringify(x) === got), `обрыв на записи ${n}: ${got}`);
    assert.equal(box.data.has('zos:tx'), false);
    seen.add(got);
  }
  assert.equal(seen.size, 2);
});

test('журнал чужого поколения и чужие свежие правки не портит', () => {
  const tx = JSON.stringify({ e: '', k: { 'zos:coins': ['100', '20'], 'zos:shop': [null, '["hand3"]'] } });
  const late = new Box({ coins: 100, 'zos:tx': tx, 'zos:epoch': 'другое' });
  open(late);
  assert.deepEqual(purse(late), FULL);
  const moved = new Box({ coins: 160, 'zos:tx': tx });               // сосед успел заработать
  open(moved);
  assert.equal(moved.read('coins'), 160);
});

test('два магазина: одна вещь и одна посылка в одни руки', () => {
  const box = new Box({ coins: 200, prince: 2 }), a = shop(box), b = shop(box);
  const second = buy(b, 'Третья рука'), box2 = b.ids.extra.button('Забрать');         // кнопки с экрана, который ещё не обновился
  b.asleep = true;
  buy(a, 'Третья рука').click(); a.ids.extra.button('Забрать').click();
  const was = purse(box);
  assert.equal(box.read('prince'), 3);
  second.click(); box2.click();
  assert.deepEqual(purse(box), was);
  assert.match(b.ids.says.textContent, /уже забрал/);
  for (const key of ['zos:coins', 'zos:prince']) {
    const c = new Box({ coins: 100, prince: 2 }), s = shop(c);
    c.reject = key; s.ids.extra.button('Забрать').click();
    assert.deepEqual([c.read('coins'), c.read('prince')], [100, 2]);
  }
});

test('обрыв покупки, затем заработок в соседнем окне: списание не теряется', () => {
  const box = new Box({ coins: 200, walletInit: true }), s = shop(box), b = open(box), W = b.load('js/wallet.js');
  s.left = 1;                                                       // журнал записан, и окно погибло
  buy(s, 'Третья рука').click();
  assert.ok(box.data.has('zos:tx'));
  assert.equal(W.earn(5), 5);
  open(box);
  assert.deepEqual(purse(box), { coins: 125, items: ['hand3'], spent: 80 });
});

const wallet = (box, opts) => { const w = open(box, opts); return Object.assign(w, { $: w.load('js/wallet.js') }); };
test('Astra 3: зарплата задним числом — один раз, с флагом ни разу, и обрыв её не отнимает', () => {
  for (const [flag, want] of [[null, 160], [true, 100]]) {
    const box = new Box({ coins: 100, repairs: ['socket'], ...(flag ? { walletInit: true } : {}) });
    wallet(box).$.initWallet(); assert.equal(box.read('coins'), want);
    wallet(box).$.initWallet(); assert.equal(box.read('coins'), want);
  }
  for (let n = 0; n < 6; n++) {
    const box = new Box({ coins: 100, repairs: ['socket'] });
    wallet(box, { dieAt: n }).$.initWallet();
    wallet(box).$.initWallet();
    assert.deepEqual([box.read('coins'), box.read('walletInit')], [160, true], `обрыв на записи ${n}`);
  }
  const box = new Box({ coins: 100, repairs: ['socket'] });
  box.reject = 'zos:coins'; wallet(box).$.initWallet();
  assert.equal(box.read('walletInit'), null);
  assert.equal(wallet(box).$.earn(5), 0, 'не записалось — не заработано');
});

// Верстак: настоящая касса, ненастоящие поломки (сцена сразу сообщает «готово»)
const order = (id, rank, more) => ({ id, rank, title: id, icon: '🔧', av: '👤', client: 'Клиент', quote: 'Почините', thanks: 'Спасибо', need: 0, scene: ({ done }) => done({ cost: 60, pay: 70, steps: 1, mark: 1 }), ...more });
function bench(box, opts) {
  let app = null;
  const said = [], none = () => {};
  const w = open(box, { ...opts, stubs: { ...QUIET,
    'js/wm.js': { registerApp: a => { app = a; }, open: none, dialog: none }, 'js/sound.js': { sfx: new Proxy({}, { get: () => none }), tone: none, noise: none },
    'js/os12.js': win => ({ ...Object.fromEntries(['salute', 'ding', 'syncAch', 'applyOs12'].map(k => [k, none])), ORDER_IDS: [], KEYS: [], repairsDone: () => ['a', 'b'], keysFound: () => [], keysDone: () => false, flashed: () => false, masterRank: () => ({ n: 0, letter: 'E', title: '', text: '' }) }),
    'js/os13.js': win => ({ SHIFT_IDS: ['tea'], SHIFT_NEED: 2, shiftOpen: () => true, shiftDone: () => win.world.get('repairs2', []), syncAch13: none }),
    'js/season.js': win => ({ nySeason: () => true, seasonalDone: () => win.world.get('seasonal', []), unlockSeason: none }),
    'js/builds.js': win => ({ buildsDone: () => win.world.get('builds', []), buildOpen: () => true, syncBuilds: none, buildPay: (o, r, first) => (first ? { fee: 60, tip: 10 } : { fee: 15, tip: 0 }) }),
    'js/apps/workshop2.js': { ORDERS2: [order('tea', 'B')] }, 'js/apps/workshop3.js': { ORDERS3: [order('garland', 'B')] },
    'js/apps/buildorders.js': { BUILD_ORDERS: [order('b-one', 'B', { budget: 60 })], STAND: order('stand', '—') },
    // daily.js настоящий: серия, сутки по Москве и отметка — его; сцену диагностики подменяем
    'js/apps/daily.js': win => { const real = new Win(box, { stubs: {} }); box.wins.pop(); real.ctx = win.ctx; real.mods = win.mods; real.stubs = win.stubs; const ex = {}; vm.runInContext(compile(path.join(STATIC, 'js/apps/daily.js')), win.ctx)(s => win.load(path.posix.join('js/apps', s)), ex); return { dailyInfo: ex.dailyInfo, syncDaily: none, msToNext: ex.msToNext, dailyOrder: () => order('daily', '📅') }; },
  } });
  w.load('js/util.js').bus.on('toast', t => said.push(t));
  w.load('js/apps/workshop.js');
  const body = new El('div');
  app.render(body, {}, {});
  const go = (id, label) => { const b = [...body.all()].find(e => e.tagName === 'button' && e.textContent.includes(label) && e.className.includes('ws-order')); assert.ok(b, `нет заказа ${id}`); b.click(); };
  return Object.assign(w, { body, go });
}
const KINDS = [['repairs2', 'tea', '«tea»', 60, 15], ['seasonal', 'garland', '«garland»', 60, 15], ['builds', 'b-one', '«b-one»', 70, 15], ['daily', 'daily', 'Диагностика на стенде', 70, 0]];

test('Верстак: отметка и оплата вместе; отказ виден, чек можно пробить ещё раз', () => {
  for (const [key, id, label, first, again] of KINDS) {
    for (const bad of ['zos:coins', 'zos:' + key, 'zos:tx']) {
      const box = new Box({ coins: 5 }), w = bench(box), was = box.world();
      box.reject = bad;
      w.go(id, label);
      assert.deepEqual(box.world(), was, `${key}, отказ ${bad}`);
      assert.match(w.body.textContent, /Касса зажевала ленту/);
      box.reject = null;
      w.body.button('Пробить чек ещё раз').click();
      assert.equal(box.read('coins'), 5 + first, key);
      assert.ok(box.read(key));
    }
    const box = new Box({ coins: 5 }), a = bench(box), b = bench(box);
    b.asleep = true;                                              // второе окно ещё не знает, что заказ закрыт
    a.go(id, label); b.go(id, label);
    assert.equal(box.read('coins'), 5 + first + again, `${key}: первая оплата одна на два окна`);
  }
});

test('Верстак: обрыв на любой записи не отнимает первую оплату и не удваивает её', () => {
  for (const [key, id, label, first, again] of KINDS) for (let n = 0; n < 7; n++) {
    const box = new Box({ coins: 5 }), w = bench(box);
    w.left = n;
    w.go(id, label);
    w.alive = false;
    const next = bench(box), marked = !!box.read(key);
    assert.equal(box.read('coins'), marked ? 5 + first : 5, `${key}, обрыв на записи ${n}`);
    next.go(id, marked && key === 'daily' ? 'Сегодняшний закрыт' : label);
    assert.equal(box.read('coins'), 5 + first + (marked ? again : 0));
  }
});

// ------------------------------------------------------------------ 3. Поколение
test('«Сбросить всё»: своё окно живёт дальше, спавшее соседнее больше ничего не пишет', () => {
  const box = new Box({ coins: 100, repairs: ['socket'], walletInit: true }), a = os(box), b = os(box), s = shop(box);
  run(box, 10);
  b.asleep = s.asleep = true;
  const U = a.load('js/util.js');
  assert.equal(U.store.clear(), true); U.store.set('nick', 'Я'); U.bus.emit('reset');
  a.last = a.L.localSnap();
  run(box, 10);
  const fed = feeds(box);
  assert.equal(a.feed().ok, true);
  assert.equal(feeds(box), fed + 1, 'своё окно после сброса пишет');
  assert.equal(a.doc.documentElement.kids.length, 0);
  const was = box.world(), epoch = box.data.get('zos:epoch');
  assert.ok(epoch); assert.equal(box.read('coins'), null);
  // проснулось, событий ещё не получило, и сразу пишет
  a.alive = false;
  b.feed(); b.pet(); b.L.localSnap(); b.fire('pagehide');
  const B = b.load('js/util.js');
  assert.equal(B.store.set('coins', 9999), false);
  B.saveSettings({ theme: 'dark' });
  assert.equal(b.load('js/wallet.js').earn(50), 0);
  assert.equal(b.world.tx(() => ({ coins: 1, shop: ['cap'] })), false);
  assert.equal(B.store.clear(), false);
  b.wake(); run(box, 60);
  assert.deepEqual(box.world(), was);
  assert.equal(b.doc.documentElement.kids.length, 1, 'просьба о перезагрузке одна');
  assert.match(b.doc.documentElement.textContent, /Мир сменился в соседнем окне/);
  b.doc.documentElement.button('Перезагрузить').click();
  assert.equal(b.reloads, 1);
  // фрейм магазина перечитывает мир сам
  buy(s, 'Третья рука').click();
  assert.deepEqual(box.world(), was);
  assert.ok(s.reloads >= 1);
});

test('настройки двух окон складываются, а не затирают друг друга', () => {
  const box = new Box({ settings: { fastboot: true } }), a = open(box).load('js/util.js'), wb = open(box), b = wb.load('js/util.js');
  let heard = 0;
  b.bus.on('settings', () => heard++);
  a.saveSettings({ theme: 'dark' });
  assert.equal(b.settings.theme, 'dark'); assert.equal(heard, 1);
  wb.asleep = true;
  a.saveSettings({ petals: false }); b.saveSettings({ crt: true });
  const s = box.read('settings');
  assert.deepEqual([s.theme, s.petals, s.crt, s.fastboot], ['dark', false, true, true]);
  wb.wake(); heard = 0; wb.deliver(); assert.equal(heard, 0, 'своё эхо не слышно');
  box.reject = 'zos:settings';
  a.saveSettings({ rgb: true }); a.saveSettings({ saver: false });
  assert.deepEqual([a.settings.rgb, a.settings.saver], [true, false], 'не записалось — в этом окне всё равно действует');
});

// ------------------------------------------------------------------ 4. Замена мира
const OLD = () => new Box({ coins: 100, shop: ['cap'], nick: 'Старый', repairs: ['socket'], walletInit: true, 'deskText:1': 'Список покупок: термопаста. '.repeat(40), 'zos-lang': 'ru', чужое: 1 });
const NEW = { 'zos:coins': '7', 'zos:nick': '"Новый"', 'zos:walletInit': 'true', 'zos:note': JSON.stringify('Привет с дискеты. '.repeat(30)) };
const backupOf = box => { const w = new Win(box).boot(); box.wins.pop(); return w.world.unseal(w.world.reserve()); };
const change = (box, opts) => { const w = open(box, opts); return Object.assign(w, { $: w.load('js/wow/world.js') }); };

test('замена: новый мир на месте, старый в резерве, возврат — обмен', () => {
  const box = OLD(), old = box.world(), w = change(box);
  assert.deepEqual(w.$.applyWorld(NEW, { reason: 'disk' }).ok, true);
  assert.equal(w.reloads, 1);
  assert.deepEqual(box.world(), old, 'до перезагрузки ничего не тронуто');
  w.load('js/util.js').store.set('coins', 555);                     // уходящая страница пытается дописать своё
  w.load('js/util.js').store.set('coins', 556); w.fire('pagehide');
  assert.deepEqual(box.world(), old);
  assert.equal(w.doc.documentElement.kids.length, 0, 'своё окно тревогу не поднимает');
  const v = change(box);
  assert.deepEqual(box.world(), NEW);
  assert.equal(box.data.has('zos-next'), false);
  assert.equal(box.data.get('zos-lang'), 'ru');
  same(v.$.lastApply(), { ok: true, why: 'disk' });
  same([v.$.backupInfo().reason, v.$.backupInfo().keys], ['disk', Object.keys(old).length]);
  assert.equal(w.world.stale(), true);
  assert.notEqual(v.$.epoch, '');
  const epoch = v.$.epoch;
  assert.equal(v.$.restoreBackup().ok, true);
  const u = change(box);
  assert.deepEqual(box.world(), old);
  assert.notEqual(u.$.epoch, epoch);
  same(backupOf(box).map, NEW);
});

test('замена: окно погибло на любом шаге — следующий запуск доводит дело, резерв — старый мир', () => {
  for (let n = 0; ; n++) {
    const box = OLD(), old = box.world();
    change(box).$.applyWorld(NEW);
    const w = open(box, { dieAt: n });
    assert.ok(n < 40);
    const done = w.alive;
    for (let k = 0; k < 2; k++) if (k || !done) open(box, { dieAt: k ? Infinity : n % 5 });        // ещё одна авария при повторе
    assert.deepEqual(box.world(), NEW, `обрыв на записи ${n}`);
    same(backupOf(box).map, old, `резерв после обрыва на записи ${n}`);
    assert.equal(box.data.has('zos-next'), false);
    if (done) { assert.ok(n > 10); break; }
  }
});

test('замена: не хватило места — старый мир цел, отказ назван; обрыв и тут не страшен', () => {
  for (let n = 0; n < 60; n++) {
    const box = OLD(), old = box.world(), w = change(box), big = { ...NEW, 'zos:big': JSON.stringify('ж'.repeat(3000)) };
    assert.equal(w.$.applyWorld(big).ok, true);
    box.quota = box.size() + 700;                                  // пока перезагружались, место заняли
    const d = open(box, { dieAt: n });
    if (d.alive) { same(d.world.applied, { ok: false, why: 'load', error: 'space' }); }
    open(box);
    assert.deepEqual(box.world(), old, `обрыв на записи ${n}`);
    assert.equal(box.data.has('zos-next'), false); assert.equal(box.data.has('zos-try'), false);
  }
});

// место кончилось, пока страница перезагружалась (его делят все сайты на адресе): отказ не стоит ни прежнего резерва, ни экрана «не удалась»
test('замена: отказ до стирания оставляет прежний резерв и не оставляет отметки', () => {
  const ready = () => { const box = OLD(); change(box).$.applyWorld(NEW); open(box); const w = open(box); w.world.booted(); return box; };      // резерв уже есть: мир до первой замены
  let refused = 0, passed = 0;
  for (let k = 0; k <= 4000; k += 25) {
    const box = ready(), old = box.world(), backup = change(box).world.reserve(), w = change(box);
    assert.equal(w.$.applyWorld({ ...NEW, 'zos:big': JSON.stringify('ж'.repeat(1200)) }).ok, true);
    box.quota = box.size() + k;
    const d = open(box);
    if (d.world.applied.ok) { passed++; continue; }
    refused++;
    assert.deepEqual(box.world(), old, `запас ${k}`); assert.equal(box.data.has('zos-try'), false, `запас ${k}: отметка осталась`); assert.equal(new Win(box).boot().world.reserve(), backup, `запас ${k}: прежний резерв затёрт`);
  }
  assert.ok(refused > 5 && passed > 5, `${refused} отказов, ${passed} удач`);
  // не записалось даже поколение: нынешний мир вернуть тоже некуда, но обе посылки целы, и со свободным местом всё встаёт обратно
  const box = ready(), old = box.world(); change(box).$.applyWorld({ ...NEW, 'zos:x': '1' }); box.reject = 'zos:epoch'; open(box); box.reject = null; open(box);
  assert.deepEqual(box.world(), old); assert.equal(box.data.has('zos-try'), false);
});

// любые две аварии подряд: обрыв на записи n, потом отказ места или обрыв на записи m, потом здоровый запуск
function twice(make, good, label) {
  let n = 0;
  for (; n < 60; n++) {
    let first = null;
    for (const how of ['обрыв', 'отказ']) for (let m = 0, hit = true; hit; m++) {
      hit = false;
      const box = make();
      first = open(box, { dieAt: n });
      const second = new Win(box, how === 'обрыв' ? { dieAt: m } : {});
      if (how === 'отказ') { let k = 0; const set = second.ctx.localStorage.setItem; second.ctx.localStorage.setItem = (a, v) => { if (k++ === m) { hit = true; throw new DOMException('нет места', 'QuotaExceededError'); } set(a, v); }; }
      second.boot();
      hit ||= !second.alive;
      assert.ok(m < 60);
      const last = open(box);
      assert.ok(good(box), `${label}: обрыв на ${n}, затем ${how} на ${m}: ${Object.keys(box.world())}`);
      assert.equal(box.data.has('zos-next'), false);
      last.alive = false;
    }
    if (first.alive) break;
  }
  assert.ok(n > 3 && n < 60, `${label}: шагов ${n}`);
}
const BLANK = { 'zos:walletInit': 'true' };                        // мир сразу после сброса
const is = (...maps) => box => maps.some(m => JSON.stringify(Object.entries(m).sort()) === JSON.stringify(Object.entries(box.world()).sort()));

test('две аварии подряд при замене, возврате и сбросе: мир всегда целый', () => {
  const old = OLD().world();
  const swap = OLD(); change(swap).$.applyWorld(NEW);
  twice(() => swap.clone(), is(old, NEW), 'замена');
  const back = OLD(); change(back).$.applyWorld(NEW); open(back); back.data.set('zos-next', '=rescue:' + backupOf(back).head.id);
  twice(() => back.clone(), is(old, NEW), 'возврат');
  const wipe = OLD(); wipe.data.set('zos-next', '-');
  twice(() => wipe.clone(), is(BLANK), 'сброс');
});

test('сброс: обрыв на любом шаге — старый мир целиком или пустой новый', () => {
  const seen = new Set();
  for (let n = 0; n < 14; n++) {
    const box = OLD(), old = box.world(), w = open(box, { dieAt: n });
    w.alive = true; w.world.clear();
    open(box);
    assert.ok(is(old, BLANK)(box), `обрыв на ${n}: ${Object.keys(box.world())}`);
    seen.add(Object.keys(box.world()).length);
    if (w.alive) assert.ok(box.data.get('zos:epoch'));
  }
  assert.equal(seen.size, 2);
  // места нет даже на намерение: сброс всё равно срабатывает (ложится поверх мира Сервер-тян)
  const box = OLD(); box.data.set('zos:world', '{"born":1,"c":{}}'); box.quota = box.size();
  assert.equal(open(box).world.clear(), true);
  assert.deepEqual(box.world(), BLANK); assert.ok(box.data.get('zos:epoch'));
  // поколение не записалось: сброс не объявляют законченным, его доделывает следующий запуск
  const odd = OLD(), w = open(odd); odd.reject = 'zos:epoch';
  assert.equal(w.world.clear(), false); assert.equal(w.world.set('coins', 1), false);
  odd.reject = null; open(odd);
  assert.deepEqual(odd.world(), BLANK); assert.ok(odd.data.get('zos:epoch'));
});

// Astra A, 1: в новом мире нет заказов, сделанных до кассы, поэтому отметка о ней рождается вместе с миром
test('сброс, ремонт, перезагрузка: за один ремонт платят один раз', () => {
  for (const neighbour of [false, true]) {
    const box = new Box({ coins: 100, repairs: ['socket'], walletInit: true }), w = bench(box), by = neighbour ? open(box) : w;
    const U = by.load('js/util.js');
    assert.equal(U.store.clear(), true); U.bus.emit('reset'); box.step(10);
    const n = neighbour ? bench(box) : w;                            // сбросили рядом: здесь страницу перезагрузили
    n.go('garland', '«garland»');
    assert.equal(box.read('coins'), 60);
    wallet(box).$.initWallet();
    assert.equal(box.read('coins'), 60);
  }
  // касса и правда не заводилась: зарплата задним числом приходит, и приходит один раз
  const old = new Box({ coins: 5, repairs: ['socket'] });
  for (let i = 0; i < 2; i++) { wallet(old).$.initWallet(); assert.equal(old.read('coins'), 65); }
});

// Astra A, 2: намерение не влезает, и обрыв на любом шаге
test('сброс при забитом хранилище: обрыв не оставляет половины мира, резерв цел', () => {
  const full = () => { const box = OLD(); change(box).$.applyWorld({ ...NEW, 'zos:world': JSON.stringify({ born: 1, c: { feeds: 7 } }) }); open(box); open(box).world.booted(); box.quota = box.size(); return box; };
  const seen = new Set();
  for (let n = 0; n < 16; n++) for (let m = 0; m < 16; m++) {
    const box = full(), old = box.world(), backup = box.data.get('zos-backup'), w = open(box), near = open(box);
    w.left = n; const said = w.world.clear();
    if (w.alive) assert.equal(said, true);
    else near.world.set('nick', 'Сосед');                              // окно рядом живо и пишет в тот же миг
    const next = open(box, { dieAt: m }); if (!next.alive) open(box);
    const now = box.world(); if (now['zos:nick'] === '"Сосед"') now['zos:nick'] = old['zos:nick'];
    assert.ok([old, BLANK].some(x => JSON.stringify(x) === JSON.stringify(now)), `обрывы ${n} и ${m}: ${Object.keys(now)}`);
    assert.equal(box.data.get('zos-backup'), backup); assert.equal(box.data.has('zos-next'), false);
    seen.add(Object.keys(now).length);
  }
  assert.equal(seen.size, 2);
});

test('сброс, который некуда записать: честный отказ, ничего не стёрто', () => {
  const box = OLD(), old = box.world(), w = open(box);               // мира Сервер-тян нет, положить намерение поверх нечего
  box.quota = box.size();
  assert.equal(w.world.clear(), false); assert.deepEqual(box.world(), old);
  assert.equal(w.world.stale(), false, 'окно работает дальше');
  assert.equal(w.world.set('nick', 'Я'), true);
  assert.equal(w.world.set('deskText:1', ''), true); assert.equal(w.world.clear(), true, 'освободили место — сбросилось');
  // хранилища нет вовсе: стирать нечего, но и мешать сбросу в памяти незачем
  const none = new Box(); none.quota = 0; assert.equal(open(none).world.clear(), true);
});

test('сброс стёр старое, а новому не нашлось места: окно перезагружается, экран не врёт про резерв', () => {
  const box = OLD(), w = open(box);
  box.reject = 'zos:epoch';
  assert.equal(w.world.clear(), false); assert.equal(w.reloads, 1);
  assert.equal(w.world.stale(), true); assert.equal(w.doc.documentElement.kids.length, 0);
  const s = open(box);
  assert.equal(s.stopped, true); assert.match(s.doc.documentElement.textContent, /Сброс не закончен/); assert.doesNotMatch(s.doc.documentElement.textContent, /резерв/);
  box.reject = null; s.doc.documentElement.button('Попробовать ещё раз').click();
  assert.equal(open(box).stopped, false); assert.deepEqual(box.world(), BLANK);
});

// Панель управления: настоящая кнопка, вокруг неё заглушки
function panel(box) {
  const apps = {}, asked = [], none = () => {}, any = more => new Proxy(more || {}, { get: (t, k) => t[k] ?? none, has: () => true });
  const w = open(box, { stubs: { ...QUIET, 'js/wm.js': { registerApp: a => { apps[a.id] = a; }, open: none, dialog: async o => { asked.push(o.title); return true; } },
    'js/api.js': { live: {}, guestbookList: none, guestbookPost: none }, 'js/sound.js': { sfx: any() }, 'js/avatar.js': { avatarEl: none }, 'js/quest.js': { findPart: none, questSeen: () => false },
    'js/achievements.js': { ACH: [], has: () => false, unlock: none, tally: none, resetAch: () => asked.push('resetAch'), count: none },
    'js/os12.js': { VERSION: '', flashed: () => false, pawsDone: () => false }, 'js/secret.js': { ownedSecrets: () => [] }, 'js/os13.js': { shiftComplete: () => false },
    'js/season.js': { nySeason: () => false, SEASON_ACH: [], hasSeasonAch: none }, 'js/wallet.js': { hasItem: () => false, itemsOf: () => [] }, 'js/deskfiles.js': any({ deskFile: none, deskFiles: () => [], deskText: none, setDeskText: none }) } });
  for (const c of ['MutationObserver', 'IntersectionObserver', 'ResizeObserver']) w.ctx[c] = class { observe() {} disconnect() {} };
  w.load('js/apps/misc.js');
  const body = new El('div');
  apps.settings.render(body, { el: new El('div') }, {});
  return Object.assign(w, { asked, press: async () => { body.button('Сбросить всё').click(); for (let i = 0; i < 5; i++) await null; } });
}
test('Панель управления: сброс не удался — так и сказано, и «Всё сброшено» не показывают', async () => {
  const box = new Box({ coins: 100, nick: 'Я', walletInit: true }), old = box.world(), w = panel(box);
  let told = 0;
  w.load('js/util.js').bus.on('reset', () => told++);
  box.quota = box.size();
  await w.press();
  assert.deepEqual(box.world(), old); assert.deepEqual(w.asked, ['Сброс', 'Не сбросилось']); assert.equal(told, 0);
  box.quota = Infinity; w.asked.length = 0;
  await w.press();
  assert.deepEqual(w.asked, ['Сброс', 'resetAch']); assert.equal(told, 1); assert.equal(box.read('coins'), null); assert.deepEqual([box.read('nick'), box.read('walletInit')], ['Я', true]);
});

// Astra A, 3: сосед вклинивается перед каждым обращением к хранилищу по очереди.
// → обращения, перед которыми сосед успел, а итог не сошёлся
function wedge(make, act, near, good) {
  const bad = [];
  let n = 0;
  for (let on = true; on; n++) {
    on = false;
    const box = make(), w = act.win(box), o = near.win(box), ls = w.ctx.localStorage;
    let k = 0, busy = false;
    const hook = (name, fn) => (...a) => { if (!busy && k++ === n) { on = busy = true; bad.at = `${name} ${a[0]}`; near.go(o); busy = false; } return fn(...a); };
    for (const f of ['getItem', 'setItem', 'removeItem']) ls[f] = hook(f, ls[f]);
    act.go(w);
    if (on && !good(box, w)) bad.push(bad.at);
    assert.equal(box.data.has('zos:tx'), false, `журнал остался: ${n}`);
  }
  assert.ok(n > 8, `обращений всего ${n}`);
  return [...bad];
}
const EARN = { win: box => wallet(box), go: w => w.$.earn(20) };
test('покупка и заработок одновременно: деньги сходятся, в какой бы миг сосед ни вклинился', () => {
  const lost = wedge(() => new Box({ coins: 100 }), { win: shop, go: s => buy(s, 'Третья рука').click() }, EARN, box => {
    const p = purse(box);
    return p.items.length ? p.coins === 40 && p.spent === 80 : p.coins === 120 && !p.spent;
  });
  // одно окно остаётся: сверили кошелёк — и тут же пишем. Закрыть его без Web Locks нечем
  assert.deepEqual(lost, ['setItem zos:coins']);
});

test('ремонт, заказ дня, посылка, зарплата и заработок в соседнем окне: ни шайбы мимо', () => {
  const sum = want => box => box.read('coins') === want;
  const one = (name, lost) => assert.ok(lost.length <= 1 && lost.every(x => x === 'setItem zos:coins'), `${name}: ${lost}`);
  one('ремонт', wedge(() => new Box({ coins: 5, walletInit: true }), { win: bench, go: w => w.go('tea', '«tea»') }, EARN, sum(85)));
  one('заказ дня', wedge(() => new Box({ coins: 5, walletInit: true }), { win: bench, go: w => w.go('daily', 'Диагностика на стенде') }, EARN, sum(95)));
  one('посылка', wedge(() => new Box({ coins: 100, prince: 2 }), { win: shop, go: s => s.ids.extra.button('Забрать').click() }, EARN, sum(90)));
  one('зарплата', wedge(() => new Box({ coins: 100, repairs: ['socket'] }), { win: box => wallet(box), go: w => w.$.initWallet() }, EARN, sum(180)));
  one('заработок', wedge(() => new Box({ coins: 100 }), { win: box => wallet(box), go: w => w.$.earn(7) }, EARN, sum(127)));
});

test('две покупки разом: обе вещи куплены и обе оплачены', () => {
  const other = { win: shop, go: s => buy(s, 'Жужа').click() };
  const price = (() => { const box = new Box({ coins: 1000 }); other.go(other.win(box)); return 1000 - box.read('coins'); })();
  assert.ok(price > 0);
  const lost = wedge(() => new Box({ coins: 1000 }), { win: shop, go: s => buy(s, 'Третья рука').click() }, other,
    box => { const p = purse(box); return p.items.length === 2 && p.coins === 1000 - 80 - price && p.spent === 80 + price; });
  assert.ok(lost.every(x => x.startsWith('setItem zos:')), String(lost));
});

test('tx: сосед пишет без остановки — отказ, а не половина; расхождение посреди записи откатывает своё', () => {
  const box = new Box({ coins: 100 }), { world } = open(box);
  let runs = 0;
  assert.equal(world.tx(get => { runs++; const c = get('coins', 0); box.data.set('zos:coins', String(c + 1)); return { coins: c - 80, shop: ['hand3'] }; }), false);
  assert.ok(runs > 2 && runs < 20, `заходов: ${runs}`); assert.equal(box.read('shop'), null); assert.equal(box.read('coins'), 100 + runs);
  // «передумала» по устаревшему — тоже пересчёт
  runs = 0;
  assert.equal(world.tx(get => { const c = get('coins', 0); if (!runs++) box.data.set('zos:coins', '500'); return c < 200 ? null : { coins: c - 200 }; }), true);
  assert.equal(box.read('coins'), 300);
  // второй ключ ушёл из-под рук, когда первый уже записан
  const b2 = new Box({ coins: 100, spent: 0 }), w2 = open(b2), set = w2.ctx.localStorage.setItem;
  let once = true;
  w2.ctx.localStorage.setItem = (k, v) => { set(k, v); if (k === 'zos:coins' && once) { once = false; b2.data.set('zos:spent', '7'); } };
  assert.equal(w2.world.tx(get => ({ coins: get('coins', 0) - 80, spent: get('spent', 0) + 80 })), true);
  assert.deepEqual([b2.read('coins'), b2.read('spent')], [20, 87]);
});

test('гостевая и рисунок: сосед гладит в тот же миг, не пропадает ни записи, ни ласки', () => {
  const was = (() => { const box = new Box(), a = os(box); a.pet(); return box.read('world').c; })();
  const lost = wedge(() => { const box = new Box(); os(box).alive = false; return box; },
    { win: os, go: w => assert.equal(w.L.localBookPost('Я', 'Привет, железо', 'Я').ok, true) }, { win: os, go: w => w.pet() },
    box => box.read('world').c.pets === was.pets && box.read('world').c.messages === was.messages + 1 && box.read('localBook').length === 1);
  assert.ok(lost.every(x => x === 'setItem zos:world'), String(lost));
});

// Astra A, 4: local.js уже новый, а util.js ещё из кеша, от версии 1.7: его store.set ничего не отвечает и мир не проверяет
const OLD_UTIL = w => {
  const ls = w.ctx.localStorage, on = {};
  return { settings: {}, store: {
    get(k, d) { try { const v = ls.getItem('zos:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { ls.setItem('zos:' + k, JSON.stringify(v)); } catch { /* ничего */ } },
    clear() { for (const k of [...w.box.data.keys()]) if (k.startsWith('zos:')) ls.removeItem(k); },
  }, bus: { on(e, f) { (on[e] ||= []).push(f); }, emit(e, d) { (on[e] || []).forEach(f => f(d)); } }, plural: () => '' };
};
test('смешанный кеш: новый local.js со старым util.js не выдаёт успех за отказ', () => {
  const box = new Box(), a = os(box, { stubs: { ...QUIET, 'js/util.js': OLD_UTIL } }), was = feeds(box);
  assert.equal(a.feed().ok, true); assert.equal(feeds(box), was + 1);
  assert.equal(a.L.localScorePost('runner', 5000, 'Я').ok, true); assert.equal(box.read('localScores').runner.score, 5000);
  box.now += 9000; box.reject = 'zos:world'; assert.equal(a.feed().status, 507, 'настоящий отказ виден и здесь');
  box.reject = null;
  a.asleep = true; open(box).load('js/util.js').store.clear();
  const now = box.world();
  assert.equal(a.feed().status, 409); a.L.localScorePost('runner', 9000, 'Я'); assert.deepEqual(box.world(), now, 'старый мир в новый не пишет');
});

test('пока ждёт zos-next, в старый мир не пишет никто', () => {
  const box = new Box({ coins: 200, walletInit: true }), old = box.world(), a = change(box), b = os(box), s = shop(box), w = bench(box);
  box.data.set('zos:world', box.data.get('zos:world')); const was = box.world();
  assert.ok(old); assert.equal(a.$.applyWorld(NEW).ok, true);
  a.alive = false;                                                  // погибло, не успев перезагрузиться
  buy(s, 'Третья рука').click();
  w.go('tea', '«tea»');
  assert.equal(b.feed().status, 409); assert.equal(b.load('js/wallet.js').earn(5), 0);
  assert.equal(b.load('js/util.js').store.set('nick', 'Я'), false);
  assert.deepEqual(box.world(), was);
  assert.doesNotMatch(s.ids.says.textContent, /^Бери/); assert.match(w.body.textContent, /Касса зажевала ленту/);
  assert.equal(b.doc.documentElement.kids.length, 1);
  // магазин открыли раньше рабочего стола: сначала он доводит замену, потом торгует уже в новом мире
  const box2 = OLD(); change(box2).$.applyWorld({ ...NEW, 'zos:coins': '300' });
  open(box2, { dieAt: 4 });
  const m = shop(box2); buy(m, 'Третья рука').click();
  open(box2);
  assert.deepEqual([box2.read('coins'), box2.read('shop'), box2.read('nick')], [220, ['hand3'], 'Новый']);
  same(backupOf(box2).map, OLD().world());
});

const POWER = { target: { closest: s => (s === '#powerBtn' ? {} : null) } };
function failed(box, map) {                                         // новый мир применён, до стола не дошло, открыт экран возврата
  const tab = new Map();
  change(box).$.applyWorld(map);
  const x = open(box, { tab }); x.doc.on.click[0](POWER); for (let i = 0; i < 21; i++) box.step(3000);      // минута, а стола нет
  x.fire('pagehide'); x.alive = false;
  const w = open(box, { tab });
  assert.equal(w.stopped, true);
  return w;
}
test('возврат при тесном месте ничего не стирает; освободили — возвращает', () => {
  const tight = () => {
    const box = OLD(), w = failed(box, NEW);
    w.doc.documentElement.button('Вернуть прежний мир').click();
    box.quota = box.size() + 60;
    const t = open(box);
    assert.deepEqual(box.world(), NEW); assert.equal(box.data.has('zos-next'), false);
    assert.equal(t.stopped, true); assert.match(t.doc.documentElement.textContent, /не хватает места/);
    return [box, t];
  };
  const old = OLD().world(), [box, t] = tight();
  box.quota = Infinity;
  t.doc.documentElement.button('Вернуть прежний мир').click();
  assert.equal(open(box).stopped, false); assert.deepEqual(box.world(), old); same(backupOf(box).map, NEW);
  // места так и не нашлось: вернуть можно, но гость знает, что нынешний мир сотрётся
  const [b2, t2] = tight(); b2.quota = b2.size() + 1000; t2.doc.documentElement.button('Вернуть, а нынешний стереть').click();
  assert.equal(open(b2).stopped, false); assert.deepEqual(b2.world(), old);
});
test('вернули прежний мир с экрана возврата: нынешний лежит в резерве, и обрыв на любом шаге ничего не теряет', () => {
  const old = OLD().world();
  for (let n = 0; n < 24; n++) {
    const box = OLD(); failed(box, NEW).doc.documentElement.button('Вернуть прежний мир').click();
    open(box, { dieAt: n }); open(box, { dieAt: n >> 1 }); const w = open(box);
    assert.deepEqual(box.world(), old, `обрыв на ${n}`); same(backupOf(box).map, NEW); assert.equal(box.data.has('zos-try'), false); assert.equal(w.stopped, false);
    assert.equal(change(box).$.restoreBackup().ok, true); open(box); assert.deepEqual(box.world(), NEW, 'передумал — вернул');
  }
});
test('F5, другая вкладка или выгрузка телефоном между питанием и столом — не неудача', () => {
  const start = () => { const box = OLD(), tab = new Map(); change(box).$.applyWorld(NEW); return [box, tab, open(box, { tab })]; }, calm = (box, tab, why) => { const w = open(box, { tab }); assert.equal(w.stopped, false, why); return w; };
  for (let i = 0, [box, tab, w] = start(); i < 6; i++) { w.doc.on.click[0](POWER); box.step(4000); w.fire('pagehide'); w.alive = false; w = calm(box, tab, `F5 № ${i + 1}`); }
  { const [box, tab, w] = start(); w.doc.on.click[0](POWER); w.hiddenNow = true; w.doc.on.visibilitychange.forEach(f => f()); box.step(600e3); w.alive = false; box.now += 3600e3; calm(box, tab, 'спрятали и выгрузили'); }
  { const [box, tab, w] = start(); w.doc.on.click[0](POWER); w.doc.body.dataset.stage = 'bios'; for (let i = 0; i < 100; i++) box.step(3000); w.alive = false; box.now += 60e3; calm(box, tab, 'засиделся в BIOS'); }
  // свет моргнул один раз — пробуем ещё; второй раз подряд — это уже не свет
  const [box, tab, w] = start(); w.doc.on.click[0](POWER); w.alive = false; const again = calm(box, tab, 'первый обрыв'); again.doc.on.click[0](POWER); again.alive = false; assert.equal(open(box, { tab }).stopped, true);
  // ошибка при загрузке и двенадцать секунд без стола — ждать минуту незачем; стол показался — тревоги нет
  for (const ok of [false, true]) { const [b, t, x] = start(); x.doc.on.click[0](POWER); x.fire('error'); for (let i = 0; i < 5; i++) b.step(3000); if (ok) x.world.booted(); x.fire('pagehide'); x.alive = false; assert.equal(open(b, { tab: t }).stopped, !ok); }
});
test('напоминание о дискете: скачал — не значит сохранил навсегда', () => {
  const DAY = 864e5, due = (init, days = 14) => { const box = new Box(init), w = change(box); return w.$.diskDue(days, box.now); }, t = new Box().now;
  assert.deepEqual([due({}), due({ diskNudge: true })], [true, false], 'ни разу не сохранял: один раз за жизнь мира');
  assert.deepEqual([due({ diskSaved: t - DAY, played: [t, 1] }), due({ diskSaved: t - 20 * DAY, played: [t, 1] }), due({ diskSaved: t - 20 * DAY, played: [t - 20 * DAY, 1] }), due({ diskSaved: t - 20 * DAY, diskNudge: true, played: [t, 1] }), due({ diskSaved: t - 20 * DAY, diskAsked: t - DAY, played: [t, 1] })], [false, true, false, true, false]);
  assert.equal(due({ diskSaved: t - 6 * DAY, played: [t, 1] }, 5), true);
  const box = new Box({ diskSaved: t - 20 * DAY, played: [t, 1] }), w = change(box); w.$.diskAsked(box.now); assert.equal(w.$.diskDue(14, box.now), false); w.$.dropBackup(); assert.equal(box.data.has('zos-backup'), false);
});
test('файл, брошенный мимо модулей, страницу не уводит', () => {
  const w = open(OLD()), drop = types => { let held = false; w.fire('drop', { dataTransfer: { types }, preventDefault() { held = true; } }); return held; };
  assert.deepEqual([drop(['Files']), drop(['text/plain'])], [true, false]);
});
test('хранитель рассказывает, что записал: одиночную запись, связанную и ни одной лишней', () => {
  const box = OLD(), w = open(box), seen = []; w.world.watch(x => seen.push(JSON.parse(JSON.stringify(x))));
  w.world.set('coins', 7); w.world.set('coins', 7); w.world.tx(() => ({ coins: 9, spent: 1 })); w.world.tx(() => null); w.world.set('spent', undefined);
  assert.deepEqual(seen.map(x => x.map(y => y[0].slice(4) + ':' + y[2])), [['coins:7'], ['coins:9', 'spent:1'], ['spent:null']]);
  w.world.watch(() => { throw new Error('ой'); }); const warn = console.warn; console.warn = () => {}; try { assert.equal(w.world.set('coins', 1), true); } finally { console.warn = warn; }
});

test('новое не влезло, а старому уже тесно: мир заперт, цел в резерве, и есть выход', () => {
  const make = () => { const box = OLD(); change(box).$.applyWorld(NEW); open(box); box.data.set('zos-next', '@' + backupOf(box).head.id); box.quota = 900; return box; };
  const box = make(), old = OLD().world(), w = open(box);
  assert.equal(w.stopped, true); assert.match(w.doc.documentElement.textContent, /Твоему миру тесно/);
  assert.equal(w.world.set('coins', 1), false); assert.equal(box.read('coins') === 1, false);
  box.quota = Infinity; w.doc.documentElement.button('Попробовать ещё раз').click();
  assert.equal(open(box).stopped, false); assert.deepEqual(box.world(), old);
  const empty = make();
  open(empty).doc.documentElement.button('Начать с чистого листа').click();
  assert.equal(open(empty).stopped, false); assert.deepEqual(empty.world(), BLANK); same(backupOf(empty).map, old);
});

test('старая кнопка возврата не трогает мир, который загрузили позже', () => {
  for (const label of ['Вернуть прежний мир', 'Попробовать ещё раз']) {
    const box = OLD(), w = failed(box, NEW), third = { 'zos:coins': '3' };
    w.asleep = true;
    open(box).doc.documentElement.button('Попробовать ещё раз').click();
    const b = open(box);
    b.load('js/util.js').bus.emit('os:desktop');
    change(box).$.applyWorld(third); open(box); box.data.delete('zos-try');
    w.doc.documentElement.button(label).click();
    assert.equal(w.reloads, 1); assert.equal(box.data.has('zos-next'), false); assert.equal(box.data.has('zos-try'), false);
    open(box); assert.deepEqual(box.world(), third);
  }
});

test('пробный ключ погибшего окна убирают при запуске', () => {
  const box = OLD(); box.data.set('zos-probe', 'я'.repeat(5000));
  open(box); assert.equal(box.data.has('zos-probe'), false);
});

test('замена: битая посылка, чужая карта и тесное хранилище — мир не тронут', () => {
  const box = OLD(), old = box.world(), w = change(box);
  for (const bad of [null, [], {}, { coins: '1' }, { 'zos:coins': 1 }, { 'zos:coins': 'не json' }, { 'zos-next': '1' }, { 'zos:epoch': '1' }]) assert.equal(w.$.applyWorld(bad).code, 'shape');
  box.quota = box.size() + 5000;
  const heavy = { 'zos:a': JSON.stringify(Array.from({ length: 4000 }, (_, i) => i * 7919 % 10007).join()) };
  assert.equal(w.$.sizeBudget(heavy).ok, false);
  const no = w.$.applyWorld(heavy);
  assert.equal(no.code, 'space'); assert.ok(no.message);
  assert.equal(w.reloads, 0); assert.equal(box.data.has('zos-probe'), false); assert.equal(box.data.has('zos-next'), false);
  assert.equal(w.load('js/util.js').store.set('coins', 100), true, 'после отказа окно пишет дальше');
  assert.equal(w.$.restoreBackup().code, 'empty');
  box.quota = Infinity;
  w.$.applyWorld(NEW);
  box.data.set('zos-next', box.data.get('zos-next').slice(0, -3) + 'абв');
  assert.equal(open(box).world.applied.error, 'broken');
  assert.deepEqual(box.world(), old);
  w.world.clear(); assert.equal(change(box).$.applyWorld(NEW).ok, true);
  box.quota = 0; assert.equal(change(new Box()).$.sizeBudget().ok, true);
});

test('экран возврата: появляется после неудачи, молчит, если гость просто ушёл', () => {
  const box = OLD(), old = box.world(), tab = new Map();
  change(box).$.applyWorld(NEW);
  let w = open(box, { tab });
  assert.equal(w.stopped, false);
  box.now += 3600e3;
  w = open(box, { tab });                                           // закрыл, не включая: новый мир ни в чём не виноват
  assert.equal(w.stopped, false);
  const power = { closest: s => (s === '#powerBtn' ? {} : null) };
  w.doc.on.click[0]({ target: power });
  // соседняя вкладка открылась, пока эта грузится: не пугаем
  assert.equal(open(box).stopped, false);
  // а здесь минуту не было ни стола, ни ошибки, и страницу перезагрузили
  for (let i = 0; i < 21; i++) box.step(3000);
  w.fire('pagehide');
  w = open(box, { tab });
  assert.equal(w.stopped, true); assert.equal(w.world.halted, true);
  assert.throws(() => w.load('js/util.js'), /экран возврата/, 'модули не запускаются');
  const page = w.doc.documentElement;
  assert.match(page.textContent, /Прошлая загрузка не удалась/); assert.equal(El.focused.textContent, 'Попробовать ещё раз', 'Enter ничего не меняет');
  page.button('Попробовать ещё раз').click();
  assert.equal(w.reloads, 1);
  w = open(box, { tab }); assert.equal(w.stopped, false);
  w.doc.on.click[0]({ target: power }); for (let i = 0; i < 21; i++) box.step(3000);
  w = open(box);                                                    // другая вкладка, но минуту спустя
  assert.equal(w.stopped, true);
  w.doc.documentElement.button('Вернуть прежний мир').click();
  for (let n = 0; n < 12; n++) open(box, { dieAt: n });              // и возврат переживает обрывы
  w = open(box);
  assert.deepEqual(box.world(), old); assert.equal(w.stopped, false); assert.equal(box.data.has('zos-try'), false);
});

test('стол показан — отметка снята', () => {
  const box = OLD(), tab = new Map();
  change(box).$.applyWorld(NEW);
  const w = open(box, { tab }), U = w.load('js/util.js');
  w.doc.on.click[0]({ target: { closest: () => ({}) } });
  U.bus.emit('os:desktop');
  assert.equal(box.data.has('zos-try'), false);
  assert.equal(open(box, { tab }).stopped, false);
});

test('обычный запуск: ни одной записи и горстка чтений', () => {
  const box = OLD();
  let reads = 0;
  const w = new Win(box), get = w.ctx.localStorage.getItem;
  w.ctx.localStorage.getItem = k => { reads++; return get(k); };
  w.boot();
  assert.equal(box.writes, 0); assert.ok(reads <= 9, `чтений: ${reads}`);
  assert.equal(w.doc.on.click, undefined);
  // переезд на en/: пусть мир применит та страница
  change(box).$.applyWorld(NEW); box.data.set('zos-lang', 'en');
  open(box); assert.equal(box.data.has('zos-next'), true);
});

test('посылка: круг на случайных мирах, порча видна', () => {
  const { world } = open(new Box());
  let s = 42;
  const r = n => (s = Math.imul(s, 1103515245) + 12345 >>> 0) % n;
  for (let i = 0; i < 120; i++) {
    const len = r(i < 100 ? 400 : 40000), abc = 1 + r(200), v = i % 9 ? Array.from({ length: len }, () => String.fromCharCode(r(4) ? 97 + r(abc) : 0x400 + r(64))).join('') : 'я'.repeat(len);
    const map = { 'zos:а': JSON.stringify(v), 'zos:n': String(i) }, p = world.seal(map, 'тест');
    same(world.unseal(p)?.map, map);
    assert.ok(!/[\ud800-\udfff]/.test(p));
    const at = p.indexOf('\n') + 1 + r(p.length - p.indexOf('\n') - 2);
    const bad = world.unseal(p.slice(0, at) + String.fromCharCode((p.charCodeAt(at) - 32 ^ 64) + 32) + p.slice(at + 1));
    if (bad) same(bad.map, map);                                      // испортили лишние биты хвоста
  }
  for (const x of ['', 'x', '{}\n', '{"v":1,"id":"a","b":5}\nяяя', null]) assert.equal(world.unseal(x), null);
});

// ------------------------------------------------------------------ независимая проверка переноса (ревью/astra-перенос.md)
test('журнал погибшего окна: дописан целиком или целиком отменён, отметки без оплаты не бывает', () => {
  const tx = k => JSON.stringify({ e: '', i: 'x', k }), list = { 'zos:repairs': [null, '["power"]'], 'zos:coins': ['100', '120'], 'zos:daily': [null, '{"total":1}'] };
  // ремонт открыл журнал и погиб, а сосед за это время купил вещь: кошелёк уже не тот
  for (const [done, coins, want] of [[{}, 20, [20, null, null]], [{ 'zos:repairs': '["power"]' }, 20, [20, null, null]], [{ 'zos:repairs': '["power"]', 'zos:daily': '{"total":1}' }, 105, [105, null, null]],
    [{}, 100, [120, ['power'], { total: 1 }]], [{ 'zos:repairs': '["power"]' }, 120, [120, ['power'], { total: 1 }]]]) {
    const box = new Box({ coins, walletInit: true }); for (const [k, v] of Object.entries(done)) box.data.set(k, v); box.data.set('zos:tx', tx(list)); open(box);
    assert.deepEqual([box.read('coins'), box.read('repairs'), box.read('daily')], want, JSON.stringify([done, coins])); assert.equal(box.data.has('zos:tx'), false);
  }
});
test('в соседнем окне сбросили всё ровно в миг начисления: в новый мир старые деньги не попадают', () => {
  const reset = { win: box => open(box), go: w => { w.world.clear(); } };
  for (const act of [{ win: box => wallet(box), go: w => w.$.earn(20) }, { win: box => open(box), go: w => w.world.set('coins', 777) }, { win: shop, go: s => buy(s, 'Третья рука').click() }]) {
    let n = 0; for (let on = true; on; n++) {
      on = false; const box = new Box({ coins: 100, walletInit: true }), w = act.win(box), o = reset.win(box), ls = w.ctx.localStorage; let k = 0, busy = false;
      const hook = fn => (...a) => { if (!busy && k++ === n) { on = busy = true; reset.go(o); busy = false; } return fn(...a); }; for (const f of ['getItem', 'setItem', 'removeItem']) ls[f] = hook(ls[f]);
      act.go(w); if (on) assert.deepEqual([box.read('coins'), box.read('shop'), box.read('spent')], [null, null, null], `обращение ${n}`);
    }
    assert.ok(n > 4);
  }
});
test('обмен с резервом из окна: миры меняются местами, посылка всегда одна (обрывы и тесноту перебирает guardian.test.mjs)', () => {
  const make = () => { const box = OLD(); change(box).$.applyWorld(NEW); open(box).world.booted(); return box; }, old = OLD().world(), one = box => ['zos-backup', 'zos-backup2'].filter(k => box.data.has(k)).length;
  // передумал трижды подряд: миры меняются местами, лишних посылок не остаётся
  const box = make(); for (const want of [old, NEW, old]) { assert.equal(change(box).$.restoreBackup().ok, true); open(box).world.booted(); assert.deepEqual(box.world(), want); assert.equal(one(box), 1); }
  // где бы резерв ни лежал, его видят, а следующая загрузка вытесняет
  for (const k of ['zos-backup', 'zos-backup2']) { const away = make(), raw = new Win(away).boot().world.reserve(); away.data.delete('zos-backup'); away.data.delete('zos-backup2'); away.data.set(k, raw); const w = change(away); assert.equal(w.$.backupInfo().reason, 'load'); assert.equal(w.$.applyWorld({ 'zos:coins': '3' }).ok, true); open(away); assert.equal(one(away), 1); same(backupOf(away).map, NEW); assert.equal(w.$.dropBackup(), false, 'окно прежнего мира чужой резерв не трогает'); change(away).$.dropBackup(); assert.equal(one(away), 0); }
});
test('страница во фрейме передаёт ЖелезоOS свою запись одним списком', () => {
  const box = new Box({ coins: 100 }), os1 = open(box), seen = []; os1.world.watch(x => seen.push(JSON.parse(JSON.stringify(x)).map(y => y[0])));
  const frame = new Win(box, { page: '/web/auction/index.html' }); frame.ctx.parent = os1.ctx; frame.boot(); frame.world.tx(() => ({ coins: 150, auction: { lots: {}, news: [] }, spent: 3 })); assert.deepEqual(seen, [['zos:coins', 'zos:auction', 'zos:spent']]);
  const alone = new Win(box, { page: '/web/auction/index.html' }).boot(); Object.defineProperty(alone.ctx, 'parent', { get() { throw new Error('чужой сайт'); } }); assert.equal(alone.world.set('coins', 1), true);
});
test('мир в отъезде: спит во всех окнах, цел до байта, будится и не мешает ни загрузке, ни сбросу', () => {
  const scr = (w, label) => [...w.doc.documentElement.all()].find(e => e.attrs['aria-label'] === label), press = (w, t) => w.doc.documentElement.button(t).click(), world = w => w.ctx.zosWorld;
  for (const was of ['', 'поколение7']) {
    const box = OLD(); if (was) box.data.set('zos:epoch', was); else box.data.delete('zos:epoch'); const before = box.world(), A = open(box), B = open(box), lazy = open(box), shop = open(box, { page: '/web/shop/index.html' }); lazy.asleep = true;
    assert.equal(world(A).sleep(box.now), true); same(box.world(), before); assert.notEqual(box.data.get('zos:epoch') || '', was, 'поколение другое: замолкают и окна с прежним кодом');
    for (const [w, n] of [[A, 'своё'], [B, 'соседнее'], [lazy, 'спавшее'], [shop, 'магазин']]) { assert.equal(world(w).set('coins', 999), false, n); assert.equal(world(w).tx(() => ({ coins: 999, spent: 1 })), false, n); }
    same(box.world(), before, 'мир байт в байт'); assert.ok(scr(B, 'Мир усыпили в соседнем окне')); assert.equal([...B.doc.documentElement.all()].filter(e => e.attrs.role === 'alertdialog').length, 1); assert.equal(shop.reloads, 1); assert.equal(B.load('js/wow/world.js').applyWorld(NEW).ok, false, 'соседнее окно не заменит спящий мир'); assert.equal(B.load('js/wow/world.js').dropBackup(), false);
    const C = open(box); assert.equal(C.stopped, true); assert.ok(scr(C, 'Мир в отъезде')); const shop2 = open(box, { page: '/web/shop/index.html' }); assert.equal(shop2.stopped, true); assert.ok(shop2.doc.documentElement.button('Открыть ЖелезоOS')); assert.equal(world(shop2).set('coins', 1), false);
    const stuck = open(box); press(C, 'Разбудить мир здесь'); assert.equal(C.reloads, 1); assert.equal(box.data.has('zos-away'), false); assert.equal(box.data.get('zos:epoch') || '', was, 'поколение вернулось'); same(box.world(), before);
    const D = open(box); assert.equal(D.stopped, false); assert.equal(world(D).set('coins', 5), true); assert.equal(world(B).set('coins', 7), false, 'застигнутое сном окно само не просыпается'); assert.equal(box.read('coins'), 5);
    world(D).sleep(0); press(stuck, 'Разбудить мир здесь'); assert.equal(box.data.has('zos-away'), true, 'старая кнопка чужой сон не трогает');
    const tab = new Map(), E = open(box, { tab }); press(E, 'Мир вернулся'); assert.equal(tab.get('zos-load'), '1'); assert.equal(open(box, { tab }).stopped, false);
  }
});
test('мир в отъезде: обрыв на любой записи, нехватка места, чужая отметка', () => {
  for (const act of ['sleep', 'wake']) for (let n = 0; n < 4; n++) {
    const box = OLD(), before = box.world(); if (act === 'wake') open(box).ctx.zosWorld.sleep(1);
    const w = open(box, { dieAt: n }); try { if (act === 'sleep') w.ctx.zosWorld.sleep(1); else w.doc.documentElement.button('Разбудить мир здесь').click(); } catch { /* окно погибло */ }
    const next = open(box); same(box.world(), before, `${act} ${n}`); if (next.stopped) next.doc.documentElement.button('Разбудить мир здесь').click(); const last = open(box); assert.equal(last.stopped, false, `${act} ${n}`); assert.equal(last.ctx.zosWorld.set('coins', 3), true); assert.equal(box.data.has('zos-away'), false);
  }
  const box = OLD(), A = open(box); A.ctx.zosWorld.sleep(1); const mark = box.data.get('zos-away'), C = open(box); C.doc.documentElement.button('Разбудить').click(); change(box).$.applyWorld(NEW); box.data.set('zos-away', mark);
  const B = open(box); assert.equal(B.stopped, false); assert.equal(box.data.has('zos-away'), false); assert.equal(B.ctx.zosWorld.set('coins', 3), true);
  const full = OLD(), F = open(full); full.quota = full.size() + 5; assert.equal(F.ctx.zosWorld.sleep(1), false); assert.equal(full.data.has('zos-away'), false); full.quota = Infinity; assert.equal(F.ctx.zosWorld.set('coins', 4), true);
});
