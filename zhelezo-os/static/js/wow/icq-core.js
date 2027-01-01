// Железо-Аська, ядро: кто в сети, кто что скажет и когда, узнавание темы, викторина, деньги, история.
// Без DOM, хранилища и часов: время и случай приходят снаружи, поэтому всё проверяется в node (tools/test/icq.test.mjs).
// Тексты — icq-lines.js, вопросы — icq-quiz.js, экран — icq.js.

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const hash = s => { let a = 2166136261; for (const ch of String(s)) { a ^= ch.codePointAt(0); a = Math.imul(a, 16777619); } return a >>> 0; };
export const pickOf = (list, rnd) => list[Math.min(list.length - 1, Math.floor(rnd() * list.length))];
export const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fillIn = (text, vars) => String(text).replace(/\{(\w+)\}/g, (all, k) => (k in vars ? String(vars[k]) : all));

// ------------------------------------------------------------------ узнавание
// строчные буквы, ё → е, десятичная запятая → точка, остальное, кроме букв и цифр, — пробел
export const norm = s => String(s).toLowerCase().replaceAll('ё', 'е').replace(/(\d),(?=\d)/g, '$1.')
  .replace(/[^\p{L}\p{N}.]+/gu, ' ').replace(/(\d\.)(?=\d)|\./g, (_, num) => num || ' ').replace(/ +/g, ' ').trim();
// key: «=слово» — точь-в-точь, иначе — начало слова (или фразы). text уже после norm
export function hits(text, key) {
  const exact = key[0] === '=', k = norm(exact ? key.slice(1) : key);
  return !!k && (exact ? ` ${text} ` : ` ${text}`).includes(exact ? ` ${k} ` : ` ${k}`);
}
export function bestKey(text, keys) {
  let best = 0;
  for (const k of keys.split('|')) if (k.length > best && hits(text, k)) best = k.length;
  return best;
}
// вежливые слова уступают делу: «привет, сколько градусов?» — это про градусы
const WEAK = new Set(['hello', 'ok', 'yes', 'no', 'lol', 'question', 'thanks', 'help', 'compliment', 'bye', 'sorry']);
// а беда — важнее железки, с которой она случилась: «не включается компьютер» — это не про компьютер
const STRONG = new Set(['noton', 'smoke', 'bsod', 'noise', 'backup', 'pass', 'build']);
const SHORT = new Set(['ok', 'yes', 'no', 'lol']);            // «да» и «нет» что-то значат, только когда кроме них почти ничего не сказано
export function findTopic(raw, topics) {
  const text = norm(raw), words = text.split(' ').length;
  if (!text) return null;
  for (const t of topics) if (t.first && bestKey(text, t.keys)) return t;
  let best = null, top = 0;
  for (const t of topics) {
    if (t.first || (SHORT.has(t.id) && words > 3)) continue;
    const n = bestKey(text, t.keys), score = n && (WEAK.has(t.id) ? n / 100 : STRONG.has(t.id) ? n * 2 : n);
    if (score > top) { top = score; best = t; }
  }
  return best;
}
export const calledBy = (raw, calls) => { const text = norm(raw); return Object.keys(calls).find(id => bestKey(text, calls[id])) || null; };

// ------------------------------------------------------------------ без повторов
// seen — { ключ: [номера] }. Берём то, чего ещё не было; кончилось — круг начинается заново, но не с последнего
export function fresh(seen, key, n, rnd, ok = () => true) {
  const was = Array.isArray(seen[key]) ? seen[key].filter(i => i < n) : [], can = [];
  for (let i = 0; i < n; i++) if (ok(i)) can.push(i);
  if (!can.length) return -1;
  let free = can.filter(i => !was.includes(i)), keep = was;
  if (!free.length) {
    const last = was[was.length - 1];
    free = can.length > 1 ? can.filter(i => i !== last) : can;
    keep = was.filter(i => !can.includes(i));
  }
  const i = pickOf(free, rnd);
  seen[key] = [...keep, i];
  return i;
}
export function cleanSeen(v) {
  const out = {};
  if (v && typeof v === 'object' && !Array.isArray(v)) for (const [k, a] of Object.entries(v).slice(0, 200)) if (Array.isArray(a) && k.length < 40) out[k] = a.filter(i => Number.isInteger(i) && i >= 0 && i < 1000).slice(-200);
  return out;
}

// ------------------------------------------------------------------ кто в сети
// Часы у каждого свои и чуть гуляют день ото дня. → { s: 'o' | 'a' | 'd' | '.', text, np }
export const SLOT = 47 * 60000;                                // столько живёт один статус
export function presence(c, date) {
  const shift = hash(c.id + dayKey(date)) % 41 - 20, d = new Date(date.getTime() + shift * 60000), day = d.getDay();
  // раз в несколько дней у каждого свои дела: днём его нет вовсе. Дома и на модерации без выходных
  const busy = d.getHours() >= 8 && c.grp !== 'home' && c.no !== '1' && hash(dayKey(d) + c.id) % 6 === 0;
  const s = busy ? '.' : (c.w && (day === 0 || day === 6) ? c.w : c.h)[d.getHours()], slot = Math.floor(date.getTime() / SLOT + (hash(c.id) % 100) / 100);
  return { s, text: c.st[hash(`${c.id}:st:${slot}`) % c.st.length], np: hash(`${c.id}:on:${slot}`) % 5 < 3 ? c.np[hash(`${c.id}:np:${slot}`) % c.np.length] : '' };
}
export const fits = (when, { hour, ny, cat }) => !when || (when === 'night' ? hour >= 23 || hour < 5 : when === 'morning' ? hour >= 6 && hour < 11 : when === 'ny' ? !!ny : when === 'cat' ? !!cat : false);

// ------------------------------------------------------------------ очередь реплик: «печатает…» → реплика → пауза
// Чаты независимы: в комнате спорят, а в личке в это время отвечают. step(now) отдаёт то, что пора показать.
export const pace = (text, v = 1) => Math.round(clamp(450 + text.length * 34 * v, 800, 6000));
export class Talk {
  constructor({ rnd = Math.random, speed = () => 1 } = {}) { this.rnd = rnd; this.speed = speed; this.chats = new Map(); }
  chat(id) { let c = this.chats.get(id); if (!c) this.chats.set(id, c = { items: [], cur: null, free: 0 }); return c; }
  // lines — [[кто, текст], …]; first — сколько молчать перед первой; front — вперёд остальных (перебить разговор)
  put(id, lines, { now, first = 600, front = false, tag = '' }) {
    const c = this.chat(id), add = lines.map(([who, text], i) => ({ who, text, tag, wait: i ? 350 + this.rnd() * 1300 : first }));
    if (front) { c.items.unshift(...add); if (!c.cur) c.free = now; } else { if (!c.cur && !c.items.length) c.free = now; c.items.push(...add); }
  }
  busy(id) { const c = this.chats.get(id); return !!c && (!!c.cur || c.items.length > 0); }
  get size() { let n = 0; for (const c of this.chats.values()) n += c.items.length + (c.cur ? 1 : 0); return n; }
  typing(id, now) { const c = this.chats.get(id); return c?.cur && now >= c.cur.from ? c.cur.who : null; }
  drop(id, tag) { const c = this.chats.get(id); if (!c) return; c.items = tag ? c.items.filter(x => x.tag !== tag) : []; if (!tag || c.cur?.tag === tag) c.cur = null; }
  step(now) {
    const out = [];
    for (const [id, c] of this.chats) {
      if (c.cur && now >= c.cur.to) { out.push({ chat: id, who: c.cur.who, text: c.cur.text }); c.cur = null; c.free = now; }
      if (!c.cur && c.items.length) {
        const x = c.items.shift(), from = Math.max(c.free, now - 500) + x.wait;      // проспали — не навёрстываем: реплики идут по одной
        c.cur = { ...x, from, to: from + pace(x.text, this.speed(x.who)) };
      }
    }
    return out;
  }
}

// ------------------------------------------------------------------ не трещать без умолку
// cool — сколько молчать про одно и то же; urgent — сказать, даже если только что говорили о другом
export const GAP = 9000;
const SEC = 1000, MIN = 60000;
export const PACE = {
  bsod: [20 * SEC, 1], kick: [40 * SEC, 1], stain: [3 * MIN, 1], degauss: [60 * SEC, 1], smoke: [60 * SEC, 1], caramel: [MIN, 1], hydra: [MIN, 1], oc_fail: [MIN, 1], oc_ok: [MIN, 1], hack: [MIN, 1], sudo: [MIN, 1],
  repair: [5 * SEC, 1], repair2: [5 * SEC, 1], build: [5 * SEC, 1], daily: [MIN, 1], buy: [10 * SEC, 1], record: [30 * SEC, 1], back: [MIN, 1], battery: [MIN, 1], plugged: [MIN, 1],
  ach: [3 * MIN, 0], feed: [3 * MIN, 0], petpet: [5 * MIN, 0], wall: [2 * MIN, 0], doc: [5 * MIN, 0], trophy: [MIN, 0], windows: [10 * MIN, 0], music: [3 * MIN, 0], radio: [3 * MIN, 0], saver: [10 * MIN, 0], catleave: [5 * MIN, 0], twotabs: [60 * MIN, 0], reboot: [MIN, 1], shutdown: [MIN, 1], bios: [MIN, 1],
};
export const paceOf = type => PACE[type] || [type.startsWith('open:') ? 4 * MIN : 90 * SEC, 0];
export class Gate {
  constructor() { this.last = new Map(); this.any = -Infinity; }
  allow(type, now) {
    const [cool, urgent] = paceOf(type);
    if (now - (this.last.get(type) ?? -Infinity) < cool || (!urgent && now - this.any < GAP)) return false;
    this.last.set(type, now); this.any = now;
    return true;
  }
}

// ------------------------------------------------------------------ история
// строка: { i — номер, t — когда, w — кто ('me', 'sys' или id), n — ник гостя на тот момент, x — текст }
export const ROOM_MAX = 200, PM_MAX = 200, TEXT_MAX = 300;
export function cleanRows(v, known, max = ROOM_MAX) {
  if (!Array.isArray(v)) return [];
  const out = [];
  let i = 0;
  for (const r of v.slice(-max)) {
    if (!r || typeof r !== 'object' || typeof r.x !== 'string' || !r.x || !(r.w === 'me' || r.w === 'sys' || known.has(r.w))) continue;
    const row = { i: Number.isInteger(r.i) && r.i > i ? r.i : i + 1, t: Number.isFinite(r.t) ? r.t : 0, w: r.w, x: r.x.slice(0, 600) };
    if (r.w === 'me') row.n = String(r.n || '').slice(0, 40);
    i = row.i; out.push(row);
  }
  return out;
}
export const nextId = rows => (rows.length ? rows[rows.length - 1].i + 1 : 1);
// личка: { id: строки }. Общий предел на всех: лишнее отрезаем у самых старых разговоров
export function trimPm(pm, max = PM_MAX) {
  let n = Object.values(pm).reduce((s, l) => s + l.length, 0);
  while (n > max) {
    const old = Object.keys(pm).filter(k => pm[k].length).sort((a, b) => pm[a][0].t - pm[b][0].t)[0];
    pm[old] = pm[old].slice(1); n--;
  }
  return pm;
}
export const cleanSay = s => String(s).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/ {3,}/g, '  ').trim().slice(0, TEXT_MAX);

// ------------------------------------------------------------------ смайлы: [id, коды, подпись]
export const SMILES = [
  ['smile', [':)', ':-)', '=)'], 'улыбка'], ['sad', [':(', ':-(', '=('], 'грусть'], ['wink', [';)', ';-)'], 'подмигивает'], ['grin', [':D', ':-D', '=D'], 'хохочет'], ['tongue', [':P', ':-P', '=P'], 'дразнится'], ['oh', [':O', ':-O', '=O'], 'удивлён'],
  ['cry', [':\'('], 'плачет'], ['cool', ['8)', '8-)'], 'в очках'], ['angry', ['>:(', '>('], 'сердится'], ['kiss', [':*', ':-*'], 'целует'], ['dizzy', ['%)', '%-)'], 'голова кругом'], ['silent', [':X', ':-X'], 'молчит'], ['hot', [':жарко:'], 'перегрелся'], ['zombie', [':ночь:'], 'не спал'],
  ['bolt', [':болт:'], 'болтик'], ['paw', [':лапа:'], 'лапа'], ['floppy', [':диск:'], 'дискета'], ['tea', [':чай:'], 'чай'], ['tape', [':лента:'], 'синяя изолента'], ['bsod', [':бсод:'], 'синий экран'], ['key', [':F:'], 'F'], ['heart', ['<3'], 'сердце'],
];
const byCode = new Map(SMILES.flatMap(([id, codes]) => codes.map(c => [c, id])));
const SMILE_RE = new RegExp([...byCode.keys()].sort((a, b) => b.length - a.length).map(c => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + (/[A-Z]$/.test(c) ? '(?![\\p{L}\\p{N}])' : '')).join('|'), 'gu');
// «8)» после буквы, цифры или скобки — не лицо: «в 2008)», «(8)». Смотрим назад сами: Safari 16.0–16.3 такое выражение не прочтёт
const STUCK = /[\p{L}\p{N}(]$/u;
// текст → куски: строка или { smile: id, code }
export function split(text) {
  const out = [];
  let at = 0, m;
  SMILE_RE.lastIndex = 0;
  while ((m = SMILE_RE.exec(text))) {
    if (/^\d/.test(m[0]) && STUCK.test(text.slice(Math.max(0, m.index - 2), m.index))) { SMILE_RE.lastIndex = m.index + 1; continue; }
    if (m.index > at) out.push(text.slice(at, m.index));
    out.push({ smile: byCode.get(m[0]), code: m[0] });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}

// ------------------------------------------------------------------ кубик: «», «20», «2к6», «3d10»
const DICE = new RegExp('^(\\d{0,2})\\s*[кkдd]\\s*(\\d{1,4})$');
export function roll(arg, rnd) {
  const s = String(arg || '').trim().toLowerCase();
  const m = s === '' ? [0, 1, 100] : /^(\d{1,4})$/.test(s) ? [0, 1, +s] : DICE.exec(s);
  if (!m) return null;
  const n = +(m[1] || 1), k = +m[2];
  if (n < 1 || n > 20 || k < 2 || k > 1000) return null;
  const list = Array.from({ length: n }, () => 1 + Math.floor(rnd() * k)), sum = list.reduce((a, b) => a + b, 0);
  return { n, k, list, sum, mark: sum === n * k ? 'max' : sum === n ? 'min' : 'mid' };
}

// ------------------------------------------------------------------ погода: код (как у Сервер-тян) → что сказать
export function skyKey(code, temp) {
  const c = +code, sky = c === 0 ? 'clear' : c <= 3 ? 'cloud' : c <= 48 ? 'fog' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'snow' : c >= 95 ? 'storm' : 'rain';
  return { sky, say: sky === 'storm' ? 'storm' : temp >= 27 ? 'hot' : temp <= -15 ? 'cold' : sky };
}

// ------------------------------------------------------------------ викторина
export const QUIZ_N = 5, ASK = 30000, HINT = [11000, 20000], BREAK = 5200, DAY_CAP = 30, PRIZE = [3, 2, 1];
const wordish = s => /\p{L}/u.test(s);
// слово ловим по началу, короткое (до двух букв) и число — только целиком
export function isRight(raw, answers) {
  const apart = s => norm(s).replace(/(\d)(?=\p{L})/gu, '$1 '), text = apart(raw);      // «8x» и «12В» — это 8 и 12
  return !!text && answers.some(a => { const k = apart(a); return hits(text, k.length < 3 || !wordish(k) || /^\d/.test(k) ? '=' + k : k); });
}
export function hintOf(answer, level) {
  const a = String(answer), low = norm(a);
  if (low === 'да' || low === 'нет') return level ? '«может быть» не зачту' : 'либо да, либо нет';
  if (/^[a-z]$/i.test(a)) return level ? 'из первой пятёрки алфавита' : 'одна латинская буква';
  if (/^\d$/.test(a)) return level ? (+a > 4 ? 'больше четырёх' : 'меньше пяти') : 'одна цифра';
  const chars = [...a], hide = level ? i => i > 0 && (chars.length < 4 || i < chars.length - 1) : i => i > 0 || !wordish(a);
  return chars.map((c, i) => (/[\p{L}\p{N}]/u.test(c) && hide(i) ? '▢' : c)).join('');
}
// qs — номера вопросов. Состояние — обычный объект: его кладут в хранилище, и игру может продолжить другое окно
export const quizStart = (now, qs) => ({ id: now, qs, n: -1, stage: 'gap', at: now + 1600, hint: 0, bots: [], score: {}, last: now });
export function cleanQuiz(v, total) {
  if (!v || typeof v !== 'object' || !Array.isArray(v.qs) || !v.qs.length || v.qs.length > 20 || !v.qs.every(i => Number.isInteger(i) && i >= 0 && i < total)) return null;
  if (!['gap', 'ask'].includes(v.stage) || !Number.isInteger(v.n) || v.n < -1 || v.n >= v.qs.length || (v.stage === 'ask' && v.n < 0) || ![v.id, v.at, v.last].every(Number.isFinite)) return null;
  const score = {};
  for (const [k, n] of Object.entries(v.score || {}).slice(0, 40)) if (Number.isInteger(n) && n > 0 && n <= 20) score[k] = n;
  const owe = (Array.isArray(v.owe) ? v.owe : []).filter(x => Array.isArray(x) && typeof x[0] === 'string' && x[0].length <= 60 && PRIZE.includes(x[1])).slice(-QUIZ_N).map(([k, n]) => [k, n]);
  return { id: v.id, qs: v.qs, n: v.n, stage: v.stage, at: v.at, hint: clamp(v.hint | 0, 0, 2), score, last: v.last, ...(owe.length ? { owe } : {}),
    bots: (Array.isArray(v.bots) ? v.bots : []).filter(b => b && typeof b.who === 'string' && typeof b.text === 'string' && Number.isFinite(b.ms)).slice(0, 6).map(b => ({ who: b.who, text: b.text.slice(0, 80), ms: b.ms, ok: !!b.ok })) };
}
// соперники: один-два отвечают невпопад, в половине случаев кто-то один знает ответ, но думает дольше подсказки
function botsFor(answer, players, wrong, rnd) {
  const pool = [...players], take = () => pool.splice(Math.floor(rnd() * pool.length), 1)[0], out = [];
  for (let k = rnd() < 0.55 ? 2 : 1; k-- && pool.length;) { const who = take(); if (wrong[who]) out.push({ who, text: pickOf(wrong[who], rnd), ms: 5000 + rnd() * 19000, ok: false }); }
  if (rnd() < 0.5 && pool.length) out.push({ who: take(), text: answer, ms: 13500 + rnd() * 14000, ok: true });
  return out.filter(b => b.ok || !isRight(b.text, [answer])).sort((a, b) => a.ms - b.ms);
}
// → что случилось: { k: 'ask' | 'hint' | 'bot' | 'nobody' | 'end', … }. st меняется на месте; после 'end' игра кончилась.
// Вкладку прятали или вела другая — часы игры на это время стоят
export function quizStep(st, now, { bank, players, wrong, rnd }) {
  const out = [], idle = now - st.last;
  if (idle > 4000 || idle < 0) st.at += idle;
  st.last = now;
  if (now < st.at && st.stage === 'gap') return out;
  if (st.stage === 'gap') {
    if (st.n + 1 >= st.qs.length) { out.push({ k: 'end' }); return out; }
    st.n++; st.stage = 'ask'; st.at = now; st.hint = 0;
    const q = bank[st.qs[st.n]];
    st.bots = botsFor(q.a[0], players, wrong, rnd);
    out.push({ k: 'ask', n: st.n + 1, of: st.qs.length, q: q.q });
    return out;
  }
  const q = bank[st.qs[st.n]], ms = now - st.at;                 // на этапе ask в at лежит начало вопроса
  while (st.bots.length && ms >= st.bots[0].ms) {
    const b = st.bots.shift();
    out.push({ k: 'bot', who: b.who, text: b.text, ok: b.ok, f: q.f });
    if (b.ok) { score(st, b.who, now); return out; }
  }
  if (st.hint < 2 && ms >= HINT[st.hint]) { out.push({ k: 'hint', h: hintOf(q.a[0], st.hint) }); st.hint++; }
  if (ms >= ASK) { out.push({ k: 'nobody', a: q.a[0], f: q.f }); rest(st, now); }
  return out;
}
const rest = (st, now) => { st.stage = 'gap'; st.at = now + BREAK; st.bots = []; };
function score(st, who, now) { st.score[who] = (st.score[who] || 0) + 1; rest(st, now); }
// гость сказал что-то во время вопроса → { key, prize, f } или null
export function quizAnswer(st, text, now, bank) {
  if (!st || st.stage !== 'ask') return null;
  const q = bank[st.qs[st.n]];
  if (!isRight(text, q.a)) return null;
  const prize = PRIZE[st.hint], key = `${st.id}:${st.n}`;
  score(st, 'me', now); st.last = now;
  return { key, prize, f: q.f };
}
export const quizTable = st => Object.entries(st.score).sort((a, b) => b[1] - a[1]);
// дневная касса. rec — { d: день, won, last: за что платили последним } из хранилища. Один ответ не оплачивается дважды
export function payQuiz(rec, day, key, prize, cap = DAY_CAP) {
  const same = rec && typeof rec === 'object' && rec.d === day, won = same ? clamp(Math.floor(+rec.won) || 0, 0, cap) : 0;
  const paid = same && rec.last === key ? 0 : Math.min(prize, cap - won);
  return { paid, rec: { d: day, won: won + paid, last: key } };
}
// Долг: ответы засчитаны, а касса их ещё не записала. owe — [[key, prize], …] по порядку, лежит в самой игре (quiz.owe), поэтому
// доплатит и окно, которое её подхватит. Всё до ключа last включительно уже оплачено: окно погибло, не успев вычеркнуть долг
export function payOwed(rec, day, owe) {
  const left = owe.slice(owe.findIndex(([k]) => k === rec?.last) + 1);
  let paid = 0;
  for (const [key, prize] of left) { const p = payQuiz(rec, day, key, prize); paid += p.paid; rec = p.rec; }
  return { paid, rec, left };
}
