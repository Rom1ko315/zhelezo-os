// ЖелезоOS, автономный режим: «сервер», который живёт в браузере гостя.
// Проект заморожен и выложен витриной на статическом хостинге, бэкенда там нет. Чтобы сайт при этом оставался
// собой, всё, что раньше делал server/app.py, повторено здесь: Сервер-тян голодает и скучает по настоящим часам,
// счётчики копятся, «гости» заходят и кормят её, за окном меняется погода, ведётся дневник, работают гостевая,
// зал славы и галерея. Состояние лежит в localStorage (ключи zos:world, zos:localBook, zos:localScores,
// zos:localPaint) и никуда не отправляется. Гости, погода и показатели сервера имитируются, и интерфейс
// говорит об этом прямо.
// Отдельный файл по правилу кеша: api.js только вызывает то, что экспортировано отсюда.
import { bus, store, settings } from './util.js';
import './world-boot.js';

const sec = () => Date.now() / 1000;
const r1 = x => Math.round(x * 10) / 10;
const GB = 2 ** 30;
const pad = n => String(n).padStart(2, '0');
const at = (...a) => Math.floor(Date.UTC(...a) / 1000);
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function hash(str) {
  let a = 2166136261;
  for (let i = 0; i < str.length; i++) { a ^= str.charCodeAt(i); a = Math.imul(a, 16777619); }
  return a >>> 0;
}
// одна и та же строка даёт одну и ту же последовательность
function rng(str) {
  let a = hash(str);
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const int = (r, n) => Math.floor(r() * n);
function shuffled(arr, r) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = int(r, i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// ------------------------------------------------------------------ ники: те же списки, что у бэкенда
const ADJ = ['Дерзкий', 'Сонный', 'Горячий', 'Разогнанный', 'Тихий', 'Пыльный', 'Блестящий', 'Хитрый', 'Ламповый', 'Бесшумный',
  'Перегретый', 'Квантовый', 'Вежливый', 'Загадочный', 'Пушистый', 'Отважный', 'Бодрый', 'Сияющий', 'Задумчивый', 'Шустрый'];
const NOUN = ['Конденсатор', 'Кулер', 'Радиатор', 'Болтик', 'Транзистор', 'Резистор', 'Дроссель', 'Процессор', 'Джампер', 'Кабель',
  'Винчестер', 'Модуль', 'Чипсет', 'Сокет', 'Вентилятор', 'Разъём', 'Шлейф', 'Дисковод', 'Пиксель', 'Термодатчик'];
const nickOf = (a, n) => `${ADJ[a % ADJ.length]} ${NOUN[n % NOUN.length]}`;
const author = r => [int(r, ADJ.length), int(r, NOUN.length)];
const ME = 'Ты';

// «Гости» автономного режима: [прилагательное, существительное, страна]
const CROWD = [[1, 1, 'FI'], [0, 0, 'RU'], [8, 5, 'KZ'], [11, 3, 'DE'], [14, 16, 'JP'], [5, 2, 'RU'], [7, 8, 'US'], [16, 18, 'BR'], [4, 6, 'BY'], [19, 14, 'PL']];
const guest = i => nickOf(CROWD[i][0], CROWD[i][1]);

// ------------------------------------------------------------------ состояние
const KEY = 'world';
const fresh = () => ({
  born: 0, seen: 0, seed: 0, sat: 64, satT: 0, love: 40, loveT: 0, awake: 0,
  c: { visits: 1337, feeds: 4242, pets: 9001, wakes: 77, bsods: 128, messages: 0 },
  last: {}, days: {}, book: [], art: [], hall: {}, ev: [], evId: 0,
});
function load() {
  const d = fresh(), v = store.get(KEY, null), arr = x => (Array.isArray(x) ? x : []);
  if (!v || typeof v !== 'object') return d;
  return { ...d, ...v, c: { ...d.c, ...(v.c || {}) }, last: { ...(v.last || {}) }, days: { ...(v.days || {}) },
    book: arr(v.book), art: arr(v.art), hall: v.hall && typeof v.hall === 'object' ? v.hall : {},
    ev: arr(v.ev).filter(e => e && typeof e === 'object'), evId: Math.max(0, Math.floor(+v.evId || 0)) };
}
// Окон у одного мира бывает несколько, и W — не сам мир, а его последний прочитанный снимок. Правило одно:
// sync() → изменить W → save(), всё подряд, без ожиданий посередине. Незаписанного в памяти не держим, поэтому и при закрытии
// вкладки писать нечего: раньше уходящее окно клало свою старую копию поверх чужих дел.
let W = fresh(), ready = false, raw = null;
const rawNow = () => { try { return localStorage.getItem('zos:' + KEY); } catch { return null; } };
function sync() {
  const now = rawNow();
  // не изменилось — в памяти то же самое, а если запись не удалась (нет места, приватный режим), то и свежее
  if (now === raw || now == null) return;
  W = load(); raw = now;
}
// Пишем через хранителя мира, а не через store: util.js может прийти из кеша старым, а его set ничего не отвечает
// (отказ неотличим от удачи) и пишет в чужой мир
function save() {
  const ok = globalThis.zosWorld.set(KEY, W);
  if (ok) raw = rawNow();
  return ok;
}
// запись не удалась и об этом уже сказано гостю: забываем то, чего не случилось
const revert = () => { if (raw !== null) raw = ''; sync(); };
const begin = t => { sync(); if (!ready) init(t); };

// Часы перевели назад: уже прожитое второй раз не считаем. Разница больше суток — значит, неверными были прежние часы
const counted = (was, t) => (was > t && was - t < 86400 ? was : t);
// Сытость и любовь убывают по настоящим часам, как на сервере: −1 за 90 и за 60 секунд
function petNow(t) {
  W.sat = Math.max(0, W.sat - Math.max(0, t - W.satT) / 90); W.satT = counted(W.satT, t);
  W.love = Math.max(0, W.love - Math.max(0, t - W.loveT) / 60); W.loveT = counted(W.loveT, t);
}

// суточные итоги для дневника: что сделал сам гость и что «случилось» при нём
function bump(kind, n = 1) {
  const k = dayKey(), d = W.days[k] || (W.days[k] = {});
  d[kind] = (d[kind] || 0) + n;
  const keys = Object.keys(W.days).sort();
  while (keys.length > 90) delete W.days[keys.shift()];
}
export const localDay = key => { sync(); return W.days[key] || null; };
export const bornDay = () => { sync(); return dayKey(new Date((W.born || sec()) * 1000)); };

// ------------------------------------------------------------------ наполнение: гостевая, галерея, рекорды «гостей»
// Записи и рисунки других гостей не написаны заранее поимённо, а собираются из заготовок: у каждого посетителя
// получается свой набор, и пока сайт открыт, гости понемногу добавляют новое. В хранилище лежат только номера
// (кто, какая заготовка, когда), поэтому на обоих языках это одни и те же записи.
// К квестам и достижениям наполнение отношения не имеет: подсказок в нём нет, и условий оно не выполняет.
const LINES = [
  'Классный сайт! Добавил в закладки. И в автозагрузку.',
  'Сервер-тян, держись там. У меня аптайм хуже.',
  'Первый раз вижу BIOS, в котором не страшно что-то нажать.',
  'Зашёл проверить почту. Проверил термопасту. Почту так и не проверил.',
  'Привет из 2005-го! У нас тут тоже всё в разработке.',
  'Покормил. Погладил. Чувствую ответственность.',
  'У вас кабель на полу. Просто сообщаю.',
  'Раньше сайты были теплее. Этот — как раньше.',
  'Зашёл на минутку посмотреть BIOS. Через два часа чинил чужую клавиатуру. Не жалею.',
  'Покормил Сервер-тян, она сказала «ня». Лучший сайт 2005 года!',
  'Синяя изолента держит мой системник с 2011 года. Одобряю ваш форум.',
  'Вентиляторы у меня шумят громче, чем ваш чиптюн. Завидую чиптюну.',
  'Хотел уйти, но открылось ещё одно окно.',
  'Сыграл в приставку «на пять минут». Передайте начальнику, что я увольняюсь.',
  'Мой компьютер так не умеет. Мой компьютер вообще мало что умеет.',
];
// рисунки: три способа нарисовать картинку 32×32 по числу (см. ниже) и названия к каждому
const KINDS = [
  { draw: invader, titles: ['Пришелец', 'Робот', 'Автопортрет', 'Домовой из системника'] },
  { draw: rug, titles: ['Ковёр', 'Абстракция', 'Обои для рабочего стола'] },
  { draw: chip, titles: ['Микросхема', 'Просто чип'] },
];
function addLine(t, a, n, r = Math.random) {
  const recent = new Set(W.book.slice(-8).map(e => e.p));
  let p = int(r, LINES.length);
  for (let k = 0; k < LINES.length && recent.has(p); k++) p = (p + 1) % LINES.length;
  W.book = [...W.book, { t: Math.floor(t), a, n, p }].slice(-40);
  W.c.messages = (W.c.messages || 0) + 1;
}
function addArt(t, a, n, r = Math.random) {
  const k = int(r, KINDS.length), e = { t: Math.floor(t), a, n, k, s: int(r, 1e9), ti: int(r, KINDS[k].titles.length) };
  W.art = [...W.art, e].slice(-24);
  return KINDS[k].titles[e.ti];
}
// гость ставит результат в одной из игр; первые два места таблицы по умолчанию он не трогает
function addScore(t, a, n, r = Math.random) {
  const names = Object.keys(GAMES), game = names[int(r, names.length)], H = HALL[game];
  const e = { a, n, score: Math.round(H[11] + r() * (H[1] - H[11])), t: Math.floor(t) };
  W.hall[game] = [...(W.hall[game] || []).filter(x => x.a !== a || x.n !== n), e].slice(-3);
  return { game, rank: board(game).findIndex(row => row.ref === e) + 1 };
}
// первый визит: что «уже висело» в гостевой и галерее
function seedWorld(t) {
  const r = rng('world' + W.seed);
  for (let i = 0; i < 6; i++) addLine(t - (0.5 + r() * 20) * 86400, ...author(r), r);
  for (let i = 0; i < 5; i++) addArt(t - (0.3 + r() * 18) * 86400, ...author(r), r);
  W.book.sort((x, y) => x.t - y.t); W.art.sort((x, y) => x.t - y.t);
}

function init(t) {
  ready = true;
  if (!W.born) {
    // первый визит: «сервер» работает уже несколько дней
    W.born = t - (4 * 86400 + 5 * 3600); W.satT = W.loveT = W.seen = t;
    W.seed = 1 + Math.floor(Math.random() * 1e9); W.c.messages = PINNED.length;
    seedWorld(t);
    return save();
  }
  if (!W.seed) { W.seed = 1 + Math.floor(Math.random() * 1e9); W.c.messages = PINNED.length + ownBook().length; seedWorld(t); }
  // Пока гостя не было, жизнь шла: кто-то заходил, кормил, гладил, писал в гостевую и рисовал.
  // Что именно случилось, зависит только от того, когда он ушёл.
  const gap = t - W.seen;
  petNow(t);
  if (gap >= 1800) {
    const r = rng('away' + Math.floor(W.seen)), hrs = Math.min(gap / 3600, 96);
    const add = { visits: Math.round(hrs * (1.2 + r() * 1.6)), feeds: Math.round(hrs * (0.3 + r() * 0.5)), pets: Math.round(hrs * (0.8 + r() * 2)) };
    add.wakes = hrs >= 8 && r() < 0.35 ? 1 : 0;
    add.bsods = r() < 0.12 * Math.min(1, hrs / 12) ? 1 : 0;
    for (const k in add) W.c[k] = (W.c[k] || 0) + add[k];
    if (add.feeds) W.sat = Math.max(W.sat, 6 + r() * 34);
    if (add.pets) W.love = Math.max(W.love, 8 + r() * 40);
    const notes = Math.min(5, Math.round(hrs * (0.08 + r() * 0.15))), pics = Math.min(3, Math.round(hrs * (0.03 + r() * 0.07)));
    for (let i = 0; i < notes; i++) addLine(W.seen + r() * gap, ...author(r), r);
    for (let i = 0; i < pics; i++) addArt(W.seen + r() * gap, ...author(r), r);
    W.book.sort((x, y) => x.t - y.t); W.art.sort((x, y) => x.t - y.t);
  }
  W.seen = t;
  save();
}

// ------------------------------------------------------------------ гости и события
// Кто сейчас «на сайте»: у каждого гостя свой ритм, ночью заходят реже
function here(t) {
  const hr = new Date(t * 1000).getHours(), limit = hr >= 1 && hr < 7 ? 7 : 20, out = [];
  CROWD.forEach((_, i) => { if (hash(`g${i}:${Math.floor((t + i * 613) / (280 + i * 47))}`) % 100 < limit) out.push(i); });
  return out.slice(0, 5);
}
// События лежат в мире, а не в памяти окна: гостей ведёт одно окно, а видят их все. Показываем только случившиеся при нас.
let crowd = null, simCrowd = null, lastId = 0;          // crowd — кого показываем, simCrowd — кого ведущий уже посчитал
const since = Math.floor(sec());
function event(type, nick, extra) {
  W.evId = Math.max(W.evId, lastId) + 1;                 // после «Сбросить всё» номера продолжаются: api.js ждёт только растущих
  W.ev = [...W.ev, { id: W.evId, t: Math.floor(sec()), type, nick, ...extra }].slice(-12);
}
function step(t) {
  const cur = here(t);
  if (simCrowd) for (const i of cur) if (!simCrowd.includes(i)) { W.c.visits++; bump('visits'); event('visit', guest(i)); }
  simCrowd = cur;
  for (const i of cur) {
    const x = Math.random(), [a, n] = CROWD[i];
    if (x < 0.0012) { petNow(t); W.sat = Math.min(100, W.sat + 6); W.c.feeds++; bump('feeds'); event('feed', guest(i)); }
    else if (x < 0.0045) { petNow(t); W.love = Math.min(100, W.love + 3); W.c.pets++; bump('pets'); if (W.c.pets % 3 === 0) event('pet', guest(i)); }
    else if (x < 0.00465) { addLine(t, a, n); bump('messages'); event('guestbook', guest(i)); }
    else if (x < 0.00473) { const title = addArt(t, a, n); bump('paints'); event('paint', guest(i), { title }); }
    else if (x < 0.00483) { const { game, rank } = addScore(t, a, n); if (rank && rank <= 3) { bump('records'); event('record', guest(i), { game, rank }); } }
  }
}

// ------------------------------------------------------------------ ведущий: гостей и время двигает одно окно, остальные показывают
// Ведущий держит замок Web Locks. В очередь встают только видимые окна; спрятанное отдаёт замок, как только его кто-то ждёт.
// Закрылось, упало, заснуло — браузер отдаёт замок следующему сам. Где замков нет (старый браузер, http), работает отметка в самом
// мире: W.sim = { id, t }; ведущий обновляет её той же записью, что и мир, а замолчал на LEASE секунд — место свободно.
const LOCK = 'zos:world-sim', LEASE = 15, EVERY = 5, ASLEEP = 150;
const me = Math.random().toString(36).slice(2, 12);
let locks = typeof navigator !== 'undefined' && navigator.locks?.request ? navigator.locks : null;
const hidden = () => typeof document !== 'undefined' && document.hidden;
let leader = false, turn = 0, queued = null, letGo = null, simT = 0;
function join() {
  if (!locks || queued || !curTimer || hidden()) return;
  const my = ++turn, ac = queued = new AbortController();
  locks.request(LOCK, { signal: ac.signal }, () => {
    if (my !== turn) return undefined;
    leader = true; simT = 0;
    return new Promise(r => { letGo = r; });
  }).catch(e => { if (e?.name !== 'AbortError') locks = null; });          // AbortError — передумали ждать сами; иначе замков здесь не дают
}
function leave() {
  turn++; leader = false; simT = 0;
  queued?.abort(); queued = null;
  letGo?.(); letGo = null;
}
function leads(t) {
  if (locks) return leader;
  const s = W.sim;
  if (s && s.id !== me && t - s.t < LEASE && s.t - t < LEASE) return false;
  const mine = s?.id === me;
  W.sim = { id: me, t };
  if (!mine) { simT = 0; save(); }                       // занять место надо сразу, иначе до первой записи ведущих двое
  return true;
}
// Раз в пять секунд: прочитать свежее, прожить накопившиеся такты, записать. Реже, чем такт показа, зато ничего не висит в памяти
function simulate(t) {
  if (!leads(t)) return;
  // только что приняли мир или проспали: сперва осмотреться. После сна вкладки хранилище в ней может на миг отстать
  if (!simT || t - simT > ASLEEP || t < simT) { simT = t; simCrowd = here(t); return; }
  if (t - simT < EVERY) return;
  const n = Math.min(3, Math.max(1, Math.round((t - simT) / 2)));
  simT = t;
  petNow(t);
  for (let i = 0; i < n; i++) step(t);
  W.seen = t;
  save();
  if (locks && hidden()) locks.query().then(q => { if (leader && hidden() && q.pending.some(x => x.name === LOCK)) leave(); }).catch(() => {});
}

// ------------------------------------------------------------------ погода «за окном дата-центра»
// Выдуманная, но правдоподобная: средние температуры Хельсинки по месяцам, суточный ход, осадки по сезону.
// Один и тот же день у всех гостей выглядит одинаково.
const MONTH_T = [-4, -5, -1, 4, 10, 15, 18, 16, 11, 6, 1, -2];
export function weatherAt(ms = Date.now()) {
  const d = new Date(ms), r = rng('wx' + dayKey(d));
  const base = MONTH_T[d.getMonth()] + r() * 8 - 4, k = r(), wind = Math.round(2 + r() * 9);
  const hr = d.getHours() + d.getMinutes() / 60, summer = d.getMonth() >= 3 && d.getMonth() <= 8;
  const code = k < 0.22 ? 0 : k < 0.42 ? 2 : k < 0.66 ? 3 : k < 0.72 ? 45 : base < 0.5 ? (k < 0.9 ? 71 : 85) : (k < 0.9 ? 61 : k < 0.97 ? 80 : 95);
  return { city: 'Хельсинки', temp: r1(base + 3 * Math.sin((hr - 9) / 24 * 2 * Math.PI)), code, wind,
    day: summer ? hr >= 5 && hr < 22 : hr >= 9 && hr < 16, min: Math.round(base - 3), max: Math.round(base + 3), t: Math.floor(ms / 1000) };
}

// ------------------------------------------------------------------ снимок состояния (то, что отдавал /api/stream)
function metrics(t) {
  const w = Math.sin(t / 37) * 0.5 + 0.5, spike = Math.floor(t / 20) % 9 === 0 ? 45 : 0;
  return { w, cpu: r1(Math.min(100, 8 + 25 * w + Math.random() * 8 + spike)), mem: (3.1 + w) * GB,
    rx: Math.round(20000 + 90000 * w), tx: Math.round(8000 + 30000 * (1 - w)), temp: r1(41 + 12 * w + spike / 4) };
}
let ver = 0;
export function localSnap() {
  const t = sec();
  begin(t);
  simulate(t);
  crowd = here(t);
  // убыль сытости и любви для показа считаем на лету, в мир она ложится вместе с первым же настоящим делом
  const sat = Math.max(0, W.sat - Math.max(0, t - W.satT) / 90), love = Math.max(0, W.love - Math.max(0, t - W.loveT) / 60);
  const events = W.ev.filter(e => e.t >= since);
  lastId = Math.max(lastId, W.evId);
  const m = metrics(t), d = new Date(), cc = {};
  for (const i of crowd) cc[CROWD[i][2]] = (cc[CROWD[i][2]] || 0) + 1;
  return {
    v: ++ver, t: Math.floor(t), demo: true, local: true, api: 3,
    sys: { os: 'Ubuntu 24.04 LTS (демо)', kernel: '6.8.0-демо', arch: 'x86_64', cores: 4, cpuModel: 'Железячный Процессор 9000 (демо)' },
    cpu: m.cpu, load: [+(0.3 + m.w).toFixed(2), +(0.4 + m.w * 0.7).toFixed(2), 0.5], procs: 180 + Math.round(m.w * 20),
    mem: { total: 8 * GB, used: m.mem }, swap: { total: 2 * GB, used: 0.1 * GB }, disk: { total: 80 * GB, used: 31.4 * GB },
    net: { rx: m.rx, tx: m.tx }, temp: m.temp,
    uptime: Math.round(t - W.born), hour: d.getHours(), tz: -d.getTimezoneOffset(),
    online: 1 + crowd.length, countries: Object.entries(cc).sort((a, b) => b[1] - a[1]),
    weather: weatherAt(), counters: { ...W.c },
    pet: { satiety: r1(sat), love: r1(love), awake: W.awake > t && W.awake - t <= 300 }, events,
  };
}
// история за последние минуты, чтобы графики не начинались с пустоты
export function localHistory() {
  const t0 = Math.floor(sec()), out = [];
  for (let i = 89; i >= 1; i--) { const t = t0 - i * 2, m = metrics(t); out.push({ t, cpu: m.cpu, mem: m.mem / (8 * GB) * 100, rx: m.rx, tx: m.tx, temp: m.temp }); }
  return out;
}

// ------------------------------------------------------------------ действия: те же ограничения частоты, что на сервере
const COOLDOWN = { feed: 8, pet: 2, wake: 60, bsod: 30, visit: 600, guestbook: 60, paint: 60 };
function cooled(kind, t) {
  const wait = COOLDOWN[kind] - (t - (W.last[kind] || 0));
  if (wait > 0 && wait <= COOLDOWN[kind]) return Math.ceil(wait);          // больше нормы — часы перевели назад: не держим
  W.last[kind] = t;
  return 0;
}
export function localAction(type, nick) {
  if (!['feed', 'pet', 'wake', 'bsod', 'visit'].includes(type)) return { ok: false, status: 400, error: 'bad action' };
  const t = sec();
  begin(t);
  const wait = cooled(type, t);
  if (wait) return { ok: false, status: 429, error: 'cooldown', retry: wait };
  petNow(t);
  if (type === 'feed') W.sat = Math.min(100, W.sat + 6);
  if (type === 'pet') W.love = Math.min(100, W.love + 3);
  if (type === 'wake') W.awake = t + 300;
  const k = type + 's';
  W.c[k] = (W.c[k] || 0) + 1; bump(k);
  event(type, nick || ME);
  // не записалось — так и говорим. Хранилища нет вовсе (raw пуст: мир ни разу не сохранился) — играем в памяти, обещать нечего
  if (!save() && raw !== null) { revert(); return refusal('Не могу: у браузера кончилось место, и я это забуду. Убери со стола лишние документы и попробуй ещё раз'); }
  return { ok: true, status: 200, nick, visits: W.c.visits };
}

// ------------------------------------------------------------------ своё и мир — одной записью: запись в книге, рисунок
// change(get) меняет W и возвращает своё; null — передумала. Зовут её, может быть, не раз: сосед успел раньше — начинаем со свежего мира
function together(change) {
  const ok = globalThis.zosWorld.tx(get => {
    get(KEY, null); revert();
    const own = change(get);
    return own && { ...own, [KEY]: W };
  });
  if (ok) raw = rawNow(); else revert();
  return ok;
}
const refusal = error => (globalThis.zosWorld.stale()
  ? { ok: false, status: 409, error: 'Мир сменился в соседнем окне. Перезагрузи страницу' }
  : { ok: false, status: 507, error });
const NO_ROOM = () => refusal('Не сохранилось: браузер больше ничего не даёт записать. Освободи место и попробуй ещё раз');

// ------------------------------------------------------------------ гостевая книга
// одна запись постоянная: она объясняет гостю, где он оказался
const PINNED = [
  { id: -1, t: at(2026, 10, 21, 20, 30), name: 'Железячница-сама', text: 'Это витрина: сервера здесь нет, поэтому новые записи хранятся только в твоём браузере. Когда сайт жил на настоящем сервере, их видели все.' },
];
const arrOf = v => (Array.isArray(v) ? v : []), list = key => arrOf(store.get(key, []));
const ownBook = () => list('localBook');
export function localBook(nick) {
  sync();
  const gen = W.book.map((e, i) => ({ id: -(i + 10), t: e.t, name: nickOf(e.a, e.n), text: LINES[e.p % LINES.length] }));
  return [...ownBook().map(e => ({ ...e, name: e.name || nick || ME })), ...gen, ...PINNED].sort((a, b) => b.t - a.t).slice(0, 100);
}
export function localBookPost(name, text, nick) {
  text = String(text || '').trim();
  if (/https?:\/\/|www\.|\[url|<a\s/i.test(text + ' ' + name)) return { ok: false, status: 400, error: 'Ссылки тут не принимаются, сенпай' };
  if (text.length < 2) return { ok: false, status: 400, error: 'Сообщение слишком короткое' };
  const t = sec();
  begin(t);
  let wait = 0;
  const entry = { id: Date.now(), t: Math.floor(t), name: String(name || '').slice(0, 24), text: text.slice(0, 300) };
  const ok = together(get => {
    if (wait = cooled('guestbook', t)) return null;
    W.c.messages = (W.c.messages || 0) + 1;
    bump('messages'); event('guestbook', nick || ME);
    return { localBook: [entry, ...arrOf(get('localBook', []))].slice(0, 50) };
  });
  if (wait) return { ok: false, status: 429, error: `Подожди ${wait} сек перед новой записью`, retry: wait };
  if (!ok) return NO_ROOM();
  return { ok: true, status: 200, entry: { ...entry, name: entry.name || nick || ME } };
}

// ------------------------------------------------------------------ зал славы
// У каждой игры есть таблица по умолчанию, как у игрового автомата из зала: без неё место в зале ничего бы не значило.
// Поверх неё ложатся результаты «гостей» (W.hall) и самого гостя.
// [предел, порядок]: порядок −1 — меньше значит лучше (время в «Конденсаторах»)
const GAMES = { runner: [500000, 1], cable: [200000, 1], firewall: [3000000, 1], dust: [2000000, 1], belt: [1000000, 1],
  sweeper1: [9999, -1], sweeper2: [9999, -1], sweeper3: [9999, -1], paste: [100, 1] };
const HALL = {
  runner: [3180, 2540, 2110, 1760, 1420, 1150, 930, 740, 560, 410, 280, 150],
  cable: [1480, 1190, 960, 780, 610, 480, 370, 280, 200, 140, 90, 50],
  firewall: [9800, 7400, 5600, 4300, 3200, 2400, 1750, 1250, 880, 600, 380, 200],
  dust: [6900, 5300, 4100, 3200, 2500, 1900, 1400, 1000, 700, 460, 280, 150],
  belt: [3900, 3100, 2450, 1900, 1480, 1120, 840, 610, 430, 290, 180, 90],
  sweeper1: [14, 19, 25, 32, 41, 52, 66, 83, 105, 134, 172, 230],
  sweeper2: [88, 112, 139, 168, 201, 240, 286, 341, 408, 490, 590, 720],
  sweeper3: [176, 215, 259, 306, 361, 428, 509, 606, 722, 861, 1027, 1230],
  paste: [98, 96, 94, 91, 88, 84, 79, 73, 66, 58, 49, 38],
};
const ownScores = () => { const v = store.get('localScores', {}); return v && typeof v === 'object' ? v : {}; };
const plain = rows => rows.map(({ nick, score, t }) => ({ nick, score, t }));
function board(game, nick) {
  const g = Object.keys(GAMES).indexOf(game), mine = ownScores()[game];
  const rows = HALL[game].map((score, k) => ({ nick: nickOf(g * 3 + k * 7 + 2, g * 5 + k * 3 + 1), score, t: at(2026, 10, 9 + (g + k) % 12, 12 + k, (g * 17 + k * 23) % 60) }));
  for (const e of W.hall[game] || []) rows.push({ nick: nickOf(e.a, e.n), score: e.score, t: e.t, ref: e });
  if (mine) rows.push({ nick: nick || ME, score: mine.score, t: mine.t, me: true });
  return rows.sort((a, b) => (b.score - a.score) * GAMES[game][1] || a.t - b.t).slice(0, 20);
}
export function localScores(nick) {
  sync();
  const scores = {};
  for (const game in GAMES) scores[game] = plain(board(game, nick).slice(0, 10));
  return { scores };
}
export function localScorePost(game, score, nick) {
  const G = GAMES[game];
  score = Math.round(+score);
  if (!G || !(score > 0) || score > G[0]) return { ok: false, status: 400, error: 'bad score' };
  begin(sec());
  const all = ownScores(), prev = all[game];
  const better = !prev || (score - prev.score) * G[1] > 0;
  if (better) { all[game] = { score, t: Math.floor(sec()) }; if (!globalThis.zosWorld.set('localScores', all)) return NO_ROOM(); }
  const rows = board(game, nick), i = rows.findIndex(e => e.me);
  const rank = i < 0 ? null : i + 1;
  if (better && rank && rank <= 3) { bump('records'); event('record', nick || ME, { game, rank }); save(); }
  return { ok: true, status: 200, rank, top: plain(rows.slice(0, 10)) };
}

// ------------------------------------------------------------------ галерея ЖелезоПейнта
// Картинка 32×32: по символу на пиксель, цвет — номер из палитры ЖелезоПейнта (apps/paint.js)
function art(bg, draw) {
  const g = Array.from({ length: 32 }, () => Array(32).fill(bg));
  const px = (x, y, c) => { if (x >= 0 && x < 32 && y >= 0 && y < 32) g[y][x] = c; };
  const rect = (x, y, w, hgt, c) => { for (let j = y; j < y + hgt; j++) for (let i = x; i < x + w; i++) px(i, j, c); };
  const disc = (cx, cy, r, c) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + r * 0.6) px(cx + i, cy + j, c); };
  draw({ px, rect, disc });
  return g.map(row => row.map(c => c.toString(16)).join('')).join('');
}
// Рисунки «гостей» рисует код, по числу: одно и то же число всегда даёт одну и ту же картинку.
// 1) зеркальная рожица 8×8 клеток, как в старых аркадах
function invader(seed) {
  const r = rng('inv' + seed), bg = [9, 13, 6, 3, 7, 0][int(r, 6)], ink = [1, 11, 4, 10, 8, 15][int(r, 6)], eye = bg === 0 ? 6 : 0;
  return art(bg, ({ rect }) => {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) if (r() < (y === 0 || y === 7 ? 0.35 : 0.62)) { rect(4 + x * 3, 4 + y * 3, 3, 3, ink); rect(4 + (7 - x) * 3, 4 + y * 3, 3, 3, ink); }
    rect(10, 13, 3, 3, eye); rect(19, 13, 3, 3, eye);
  });
}
// 2) узор из зеркальных плиток
function rug(seed) {
  const r = rng('rug' + seed), cols = shuffled([0, 1, 4, 5, 6, 7, 9, 10, 11, 12], r).slice(0, 3), T = 4 + int(r, 3) * 2;
  const tile = Array.from({ length: T * T }, () => int(r, 3));
  return art(cols[0], ({ px }) => {
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const u = x % (2 * T), v = y % (2 * T), a = u < T ? u : 2 * T - 1 - u, b = v < T ? v : 2 * T - 1 - v;
      px(x, y, cols[tile[b * T + a]]);
    }
  });
}
// 3) микросхема с ножками и «маркировкой»
function chip(seed) {
  const r = rng('chip' + seed), bg = [8, 10, 2, 15][int(r, 4)];
  return art(bg, ({ rect, px }) => {
    for (let i = 0; i < 6; i++) { rect(4, 7 + i * 3, 3, 2, 3); rect(25, 7 + i * 3, 3, 2, 3); }
    rect(7, 5, 18, 22, 1); rect(8, 6, 16, 20, 2);
    rect(10, 8, 2, 2, 0);                                                               // метка первого вывода
    for (let y = 13; y < 23; y += 2) for (let x = 10; x < 22; x++) if (r() < 0.6) px(x, y, 3);
  });
}
const pictures = new Map();
function picture(e) {
  const key = `${e.k}:${e.s}`;
  if (!pictures.has(key)) pictures.set(key, KINDS[e.k % KINDS.length].draw(e.s));
  return pictures.get(key);
}
// три рисунка нарисованы вручную: они висят в галерее у всех
const HANDMADE = [
  { id: -1, t: at(2026, 10, 12, 1, 15), nick: nickOf(11, 3), title: 'Болт М3', data: art(9, ({ rect, px }) => {
    rect(8, 6, 16, 2, 1); rect(6, 8, 20, 5, 1); rect(8, 13, 16, 2, 1);                 // шляпка: контур
    rect(9, 7, 14, 1, 3); rect(7, 9, 18, 3, 3); rect(9, 12, 14, 2, 2);                 // шляпка: металл и тень
    rect(13, 9, 6, 1, 1);                                                               // шлиц
    rect(12, 15, 8, 13, 1); rect(13, 15, 6, 12, 3);                                     // стержень
    for (let y = 17; y < 27; y += 2) { rect(12, y, 8, 1, 2); px(11, y, 1); px(20, y, 1); }   // резьба
    rect(14, 28, 4, 1, 1);
  }) },
  { id: -2, t: at(2026, 10, 10, 16, 2), nick: nickOf(14, 16), title: 'Сакура', data: art(13, ({ disc, rect }) => {
    rect(15, 20, 2, 10, 15);                                                            // веточка
    for (const [x, y] of [[16, 8], [9, 13], [23, 13], [12, 21], [20, 21]]) { disc(x, y, 5, 1); disc(x, y, 4, 12); }
    disc(16, 15, 3, 1); disc(16, 15, 2, 6);                                             // серединка
  }) },
  { id: -3, t: at(2026, 10, 9, 22, 37), nick: nickOf(4, 6), title: 'Синий экран', data: art(10, ({ rect }) => {
    rect(6, 6, 2, 2, 0); rect(6, 11, 2, 2, 0);                                          // двоеточие
    rect(12, 5, 2, 1, 0); rect(11, 6, 2, 1, 0); rect(10, 7, 2, 5, 0); rect(11, 12, 2, 1, 0); rect(12, 13, 2, 1, 0);   // скобка
    rect(6, 18, 20, 1, 0); rect(6, 21, 14, 1, 0); rect(6, 24, 17, 1, 0);                // строчки текста
    rect(6, 27, 4, 1, 12);
  }) },
];
const ownPaint = () => list('localPaint');
export function localPaint(nick) {
  sync();
  const gen = W.art.map((e, i) => { const K = KINDS[e.k % KINDS.length]; return { id: -(i + 10), t: e.t, nick: nickOf(e.a, e.n), title: K.titles[e.ti % K.titles.length], data: picture(e) }; });
  return [...ownPaint().map(e => ({ ...e, nick: nick || ME })), ...gen, ...HANDMADE].sort((a, b) => b.t - a.t).slice(0, 60);
}
export function localPaintPost(title, data, nick) {
  title = String(title || '').trim().slice(0, 24) || 'Без названия';
  if (/https?:\/\/|www\./i.test(title)) return { ok: false, status: 400, error: 'Ссылки тут не принимаются' };
  if (!/^[0-9a-f]{1024}$/.test(data || '') || new Set(data).size < 2) return { ok: false, status: 400, error: 'Пустой или битый рисунок' };
  const t = sec();
  begin(t);
  let wait = 0;
  const item = { id: Date.now(), t: Math.floor(t), title, data };
  const ok = together(get => {
    if (wait = cooled('paint', t)) return null;
    bump('paints'); event('paint', nick || ME, { title });
    return { localPaint: [item, ...arrOf(get('localPaint', []))].slice(0, 30) };
  });
  if (wait) return { ok: false, status: 429, error: `Подожди ${wait} сек перед следующим шедевром`, retry: wait };
  if (!ok) return NO_ROOM();
  return { ok: true, status: 200, item: { ...item, nick: nick || ME } };
}

// ------------------------------------------------------------------ курсоры «гостей»
// У пары гостей из тех, кто сейчас на сайте, есть курсор: он переезжает с места на место и подолгу стоит.
// Это имитация, поэтому по умолчанию она выключена: включается в Панели управления (settings.cursorsSim).
const cur = new Map();
let curTimer = 0, shown = false;
function cursors() {
  if (!settings.cursorsSim) { if (shown) { shown = false; cur.clear(); bus.emit('cursors', []); } return; }
  if (document.hidden || document.body.dataset.stage !== 'desktop' || !crowd) return;
  const t = sec(), out = [];
  for (const i of crowd) {
    if (out.length >= 2 || hash(`c${i}:${Math.floor((t + i * 613) / (280 + i * 47))}`) % 100 >= 55) continue;
    let c = cur.get(i);
    if (!c) cur.set(i, c = { x: Math.random(), y: 0.15 + Math.random() * 0.6, tx: 0.5, ty: 0.4, until: 0 });
    if (t > c.until) { c.tx = 0.08 + Math.random() * 0.84; c.ty = 0.08 + Math.random() * 0.74; c.until = t + 1.5 + Math.random() * 7; }
    c.x += (c.tx - c.x) * 0.22; c.y += (c.ty - c.y) * 0.22;
    out.push([hash('cursor' + i).toString(16).padStart(8, '0'), guest(i), +c.x.toFixed(3), +c.y.toFixed(3), CROWD[i][2]]);
  }
  for (const i of cur.keys()) if (!crowd.includes(i)) cur.delete(i);
  if (out.length || shown) bus.emit('cursors', out);
  shown = out.length > 0;
}
export function localStart() {
  if (curTimer) return;
  curTimer = setInterval(cursors, 250);
  join();
}
export function localStop() {
  leave();
  clearInterval(curTimer); curTimer = 0; cur.clear();
  if (shown) { shown = false; bus.emit('cursors', []); }
}

// «Сбросить всё» в Панели управления: мир начинается заново
bus.on('reset', () => { W = fresh(); raw = null; ready = false; crowd = simCrowd = null; simT = 0; });
// уходим со страницы или засыпаем — отдаём руль, писать при этом нечего. Страница может вернуться из bfcache
addEventListener('pagehide', leave);
addEventListener('pageshow', join);
if (typeof document !== 'undefined') {
  document.addEventListener('freeze', leave);
  document.addEventListener('resume', join);
  document.addEventListener('visibilitychange', () => {
    if (!hidden()) join();
    else if (!leader) leave();                           // спрятанное окно в очереди не стоит
  });
}
