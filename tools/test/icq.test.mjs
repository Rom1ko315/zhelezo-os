// Железо-Аська: ядро на выдуманных часах и проверка текстов — повторы, подсказки к квестам, честность, викторина.
// Запуск: node --test tools/test/icq.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as C from '../../zhelezo-os/static/js/wow/icq-core.js';
import * as L from '../../zhelezo-os/static/js/wow/icq-lines.js';
import { QUIZ } from '../../zhelezo-os/static/js/wow/icq-quiz.js';
import { USERS } from '../../zhelezo-os/static/web/forum/threads.js';
import { USERS2 } from '../../zhelezo-os/static/web/forum/gossip.js';
import { USERS3 } from '../../zhelezo-os/static/web/forum/builds.js';

const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const ids = new Set(L.CONTACTS.map(c => c.id));
const topic = s => C.findTopic(s, L.TOPICS)?.id ?? null;
// всё, что собеседники могут сказать, одним списком
const said = [
  ...L.DIALOGS.flatMap(d => d.l), ...L.SINGLES, ...Object.values(L.EVENTS).flat(2), ...L.TOPICS.flatMap(t => [...t.a.map(x => ['*', x]), ...Object.entries(t.by)]),
  ...L.KNOCKS.flatMap(k => [...k.v.flat().map(x => [k.who, x]), ...k.q.map(q => [k.who, q[1]])]), ...L.JOKES.flatMap(([w, l]) => l.map(x => [w, x])), ...Object.values(L.WEATHER_SAY).flat(), ...Object.values(L.ROLL).flat(), ...L.ROOM_ANY, ...L.ROOM_ME,
  ...L.CONTACTS.flatMap(c => [...c.hi, ...c.no2, ...c.st, ...c.np, c.about].map(x => [c.id, x])), ...QUIZ.map(q => ['doubt', q.f]),
];

// ------------------------------------------------------------------ тексты
test('объёмы из задания', () => {
  assert.ok(L.DIALOGS.length >= 60, `сценок ${L.DIALOGS.length}`);
  for (const d of L.DIALOGS) assert.ok(d.l.length >= 3 && d.l.length <= 8, JSON.stringify(d.l[0]));
  assert.ok(Object.keys(L.EVENTS).length >= 40);
  for (const [k, v] of Object.entries(L.EVENTS)) assert.ok(v.length >= 3 && v.length <= 6, `${k}: ${v.length}`);
  assert.ok(L.TOPICS.length >= 120, `тем ${L.TOPICS.length}`);
  assert.ok(QUIZ.length >= 80, `вопросов ${QUIZ.length}`);
});
test('все персонажи форума на месте, лица и ники те же', () => {
  for (const [id, [av, nick]] of Object.entries({ ...USERS, ...USERS2, ...USERS3 })) {
    const c = L.CONTACTS.find(x => x.id === id);
    assert.ok(c, `нет ${id}`);
    assert.equal(c.nick, nick); assert.equal(c.av, av);
  }
  for (const id of ['palych', 'pet', 'cat']) assert.ok(ids.has(id));
});
test('говорят только знакомые, пустых и слишком длинных реплик нет', () => {
  for (const [who, x] of said) { assert.ok(who === '*' || ids.has(who), `кто такой ${who}: ${x}`); assert.ok(x.length && x.length <= 300, x); }
  for (const id of Object.keys(L.CALLS)) assert.ok(ids.has(id));
  for (const id of ids) assert.ok(L.CALLS[id], `не окликнуть ${id}`);
});
test('ни одна реплика не повторяется', () => {
  const was = new Map(), short = x => x.length < 14;      // «F», «…», «мяу» — можно
  for (const [who, x] of said) { if (short(x)) continue; assert.ok(!was.has(x), `дважды: «${x}» (${was.get(x)}, ${who})`); was.set(x, who); }
});
test('подстановки — только известные', () => {
  for (const [, x] of said) for (const [, k] of x.matchAll(/\{(\w+)\}/g)) assert.ok(['me', 'cpu', 'up'].includes(k), x);
});
test('подсказок к квестам и заказам нет', () => {
  const spoil = [/ls -a/i, /hexdump/i, /\bstrings\b/i, /dmesg/i, /dead\b/i, /0x0000/i, /\.шляпка/i, /секретн\S* папк/i, /лишний\.болт/i, /пл[её]нк\S* (с|на) (кулер|подошв)/i, /тумблер\S* на блок/i, /технокот/i, /лазерн/i, /под стойк/i, /потряс\S* файл/i, /lishn/i, /370/, /MATS/i, /(?<!п)ластик/i, /салфеткой/i, /BM?ESG/];
  for (const [who, x] of said) for (const re of spoil) assert.ok(!re.test(x), `${who}: «${x}» похоже на подсказку (${re})`);
});
test('на вопрос о квесте все отправляют на форум', () => {
  const q = L.TOPICS.find(t => t.id === 'quest');
  for (const s of ['где найти части болтика?', 'подскажи где шляпка', 'как пройти квест с BIOS', 'привет, помоги с hex ключами', 'застрял на заказе, что делать?', 'какая доска квестов?', 'где болтик', 'какой пароль от sudo']) assert.equal(topic(s), 'quest', s);
  for (const x of q.a) assert.match(x, /форум/i);
  for (const [who, x] of Object.entries(q.by)) assert.match(x, /форум/i, who);
  for (const c of L.CONTACTS.filter(c => c.own)) for (const id of ['quest', 'rude', 'bot']) assert.ok(L.TOPICS.find(t => t.id === id).by[c.id], `${c.id} не знает, что сказать про ${id}`);
});
test('на «ты кто» отвечают честно', () => {
  for (const s of ['ты кто?', 'а ты бот?', 'Ты настоящий?', 'вы живые?', 'с кем я говорю']) assert.equal(topic(s), 'bot', s);
  const t = L.TOPICS.find(t => t.id === 'bot');
  for (const x of [...t.a, ...Object.values(t.by)]) assert.match(x, /скрипт|симуляц|строч/i, x);
});
test('поводы для лички: персонаж и событие существуют, у каждого есть кнопки', () => {
  for (const k of L.KNOCKS) { assert.ok(ids.has(k.who), k.id); assert.ok(k.on === 'start' || L.EVENTS[k.on], k.on); assert.ok(k.q.length >= 2 && k.q.every(q => q.length === 2), k.id); }
  assert.equal(new Set(L.KNOCKS.map(k => k.id)).size, L.KNOCKS.length);
});

test('на кнопки быстрых ответов у каждого есть своё слово', () => {
  for (const c of L.CONTACTS) for (const x of [...L.QUICK, ...(L.QUICK_OWN[c.id] || [])]) {
    const t = C.findTopic(x, L.TOPICS);
    assert.ok(t && (t.by[c.id] || t.id === 'hello' || t.id === 'listen'), `${c.id}: «${x}» → ${t?.id}`);
  }
});

// ------------------------------------------------------------------ узнавание темы
test('темы узнаются по-человечески', () => {
  const cases = { 'Привет!': 'hello', 'привет, сколько градусов?': 'temp', 'У меня ПРОЦЕССОРОМ пахнет': 'cpu', 'купить видеокарту': 'gpu', 'как дела': 'how', 'чай будешь?': 'tea', 'синий экран опять': 'bsod', 'не включается компьютер': 'noton', 'синяя изолента': 'tape',
    'спасибо': 'thanks', 'мне грустно': 'sad', 'дурак ты': 'rude', 'да': 'yes', 'ёлка': 'holiday', 'дискета!': 'floppy', 'Вай-фай не ловит': 'net', 'какой SSD взять': 'ssd', 'посоветуй что купить': 'build', 'что слушаешь?': 'listen', 'расскажи анекдот': 'joke', 'сколько стоит 9000': 'bolt9000', 'куда уходит то, что я пишу?': 'sim' };
  for (const [s, id] of Object.entries(cases)) assert.equal(topic(s), id, s);
  for (const s of ['', '   ', '???', 'ываыва', 'достал новую лампочку с полки']) assert.equal(topic(s), null, s);
  assert.notEqual(topic('народ, всем добра'), 'rude');
  assert.notEqual(topic('да я вчера целый вечер думал про это'), 'yes');
});
test('каждая тема достижима хотя бы одним своим ключом', () => {
  for (const t of L.TOPICS) assert.ok(t.keys.split('|').some(k => topic(k.replace('=', '')) === t.id), `тема ${t.id} всегда проигрывает другим`);
});
test('окликнуть по имени', () => {
  assert.equal(C.calledBy('Палыч, почём?', L.CALLS), 'palych'); assert.equal(C.calledBy('Бывалый_Сенпай, здравствуй', L.CALLS), 'senpai'); assert.equal(C.calledBy('внутри пыльно', L.CALLS), null);
  for (const c of L.CONTACTS) assert.equal(C.calledBy(c.nick + ', привет', L.CALLS), c.id, c.nick);
});

// ------------------------------------------------------------------ без повторов
test('сценки не повторяются, пока не кончатся, и не идут дважды подряд на стыке', () => {
  const seen = {}, r = rng(5), n = 20, a = [];
  for (let k = 0; k < n * 3; k++) a.push(C.fresh(seen, 'x', n, r));
  for (let c = 0; c < 3; c++) assert.equal(new Set(a.slice(c * n, c * n + n)).size, n, `круг ${c}`);
  for (let k = 1; k < a.length; k++) assert.notEqual(a[k], a[k - 1]);
  assert.ok(seen.x.length <= n);
});
test('условные сценки: круг недоступных не сбрасывает остальные', () => {
  const seen = { x: [0, 1, 2] }, even = i => i % 2 === 0;
  const i = C.fresh(seen, 'x', 4, rng(1), even);
  assert.equal(i, 0); assert.ok(seen.x.includes(1), 'чужая отметка потерялась');
  assert.equal(C.fresh({}, 'x', 3, rng(1), () => false), -1);
});
test('испорченные отметки не роняют', () => {
  assert.deepEqual(C.cleanSeen(null), {}); assert.deepEqual(C.cleanSeen([1]), {}); assert.deepEqual(C.cleanSeen({ a: [1, 'x', -1, 2.5, 3], b: 'нет' }), { a: [1, 3] });
});

// ------------------------------------------------------------------ присутствие
test('в любой час любого дня в сети есть с кем поговорить, но не все сразу', () => {
  for (const c of L.CONTACTS) { assert.match(c.h, /^[.oad]{24}$/, c.id); if (c.w) assert.match(c.w, /^[.oad]{24}$/, c.id); }
  let min = 99, max = 0;
  for (let hr = 0; hr < 24 * 14; hr++) {
    const d = new Date(2027, 0, 1, hr, 30), n = L.CONTACTS.filter(c => C.presence(c, d).s !== '.').length;
    min = Math.min(min, n); max = Math.max(max, n);
  }
  assert.ok(min >= 5, `ночью всего ${min}`); assert.ok(max < L.CONTACTS.length, 'ушёл бы хоть кто-нибудь');
});
test('бухгалтерия по выходным не работает, статус держится и меняется', () => {
  const z = L.CONTACTS.find(c => c.id === 'zina');
  assert.equal(C.presence(z, new Date(2027, 0, 2, 12)).s, '.'); assert.ok([4, 5, 6, 7, 8].some(d => C.presence(z, new Date(2027, 0, d, 11, 30)).s !== '.'));
  const s = L.CONTACTS[0], a = C.presence(s, new Date(2027, 0, 5, 12, 0)), b = C.presence(s, new Date(2027, 0, 5, 12, 0, 20));
  assert.equal(a.text, b.text);
  assert.ok(new Set(Array.from({ length: 40 }, (_, k) => C.presence(s, new Date(2027, 0, 5, k)).text)).size > 2);
});

// ------------------------------------------------------------------ очередь реплик
function play(t, from, ms, dt = 100) { const out = []; for (let now = from; now <= from + ms; now += dt) for (const x of t.step(now)) out.push({ ...x, now }); return out; }
test('реплики идут по порядку и по одной, между ними печатают', () => {
  const t = new C.Talk({ rnd: rng(3) });
  t.put('room', [['a', 'раз'], ['b', 'два'], ['c', 'три']], { now: 0, first: 500 });
  t.step(0);
  assert.equal(t.typing('room', 100), null); assert.equal(t.typing('room', 700), 'a');
  const out = play(t, 100, 20000);
  assert.deepEqual(out.map(x => x.text), ['раз', 'два', 'три']);
  for (let i = 1; i < 3; i++) assert.ok(out[i].now - out[i - 1].now >= 1000, 'слишком быстро');
  assert.equal(t.busy('room'), false); assert.equal(t.size, 0);
});
test('реакция перебивает разговор, разговор потом продолжается', () => {
  const t = new C.Talk({ rnd: rng(3) });
  t.put('room', [['a', 'один'], ['a', 'два'], ['a', 'три']], { now: 0, tag: 'chat' });
  const head = play(t, 0, 2200);
  t.put('room', [['x', 'F']], { now: 2300, first: 100, front: true });
  const all = [...head, ...play(t, 2300, 20000)].map(x => x.text);
  assert.ok(all.indexOf('F') < all.indexOf('три')); assert.deepEqual(all.filter(x => x !== 'F'), ['один', 'два', 'три']);
});
test('проспали час — реплики не сыплются разом', () => {
  const t = new C.Talk({ rnd: rng(3) });
  t.put('room', [['a', '1'], ['a', '2'], ['a', '3']], { now: 0 });
  t.step(0);
  assert.equal(t.step(3600000).length, 1); assert.equal(t.step(3600100).length, 0);
});
test('снять ответ по метке: чужое остаётся', () => {
  const t = new C.Talk({ rnd: rng(3) });
  t.put('room', [['a', 'сценка']], { now: 0, tag: 'chat' }); t.put('room', [['b', 'старый ответ']], { now: 0, tag: 'answer' });
  t.drop('room', 'answer');
  assert.deepEqual(play(t, 0, 9000).map(x => x.text), ['сценка']);
});
test('частота реакций: про одно и то же молчат, авария важнее тишины', () => {
  const g = new C.Gate();
  assert.ok(g.allow('open:pet', 0)); assert.ok(!g.allow('open:mail', 2000), 'слишком часто'); assert.ok(g.allow('bsod', 2500), 'BSOD не ждёт');
  assert.ok(!g.allow('bsod', 9000)); assert.ok(!g.allow('open:pet', 60000)); assert.ok(g.allow('open:pet', 5 * 60000));
  for (const k of Object.keys(C.PACE)) assert.ok(L.EVENTS[k], `частота для несуществующего ${k}`);
});

// ------------------------------------------------------------------ викторина
test('ответы: правильные узнаются, неправильные — нет', () => {
  const ok = [['1,44', ['1,44 МБ', '1.44', 'думаю 1,44мб']], ['8', ['8', 'восемь', '8!']], ['синий', ['Синий', 'синего цвета']], ['12,5', ['12.5', '12,5 мегабайт']]];
  for (const [a, list] of ok) { const q = QUIZ.find(q => q.a[0] === a); for (const s of list) assert.ok(C.isRight(s, q.a), `${q.q} ← ${s}`); }
  const eight = QUIZ.find(q => q.q.startsWith('Сколько бит в байте')); for (const s of ['18', '80', '1,8', '', 'не знаю']) assert.ok(!C.isRight(s, eight.a), s);
  const om = QUIZ.find(q => q.a[0] === 'в омах'); assert.ok(C.isRight('ом', om.a)); assert.ok(!C.isRight('омлет', om.a));
});
test('каждый вопрос: свой показанный ответ засчитан, подсказка его не выдаёт', () => {
  const qs = new Set();
  for (const q of QUIZ) {
    assert.ok(q.q.length > 10 && q.q.length < 220 && q.f.length > 3, q.q); assert.ok(!qs.has(q.q), q.q); qs.add(q.q);
    assert.ok(C.isRight(q.a[0], q.a), q.q);
    for (const lv of [0, 1]) { const h = C.hintOf(q.a[0], lv); assert.ok(h && (h.includes('либо') || !C.isRight(h, [q.a[0]])), `${q.q}: подсказка «${h}»`); }
  }
});
const play1 = (seed, answer) => {
  const r = rng(seed), st = C.quizStart(1000, [0, 1, 2, 3, 4]), log = [];
  for (let now = 1000; now < 400000; now += 250) {
    for (const e of C.quizStep(st, now, { bank: QUIZ, players: ['hot', 'half', 'red', 'lamp'], wrong: L.QUIZ_WRONG, rnd: r })) { log.push({ ...e, now }); if (e.k === 'end') return { st, log }; }
    const a = answer?.(st, now); if (a) { const g = C.quizAnswer(st, a, now, QUIZ); if (g) log.push({ k: 'me', now, ...g }); }
  }
  throw new Error('игра не кончилась');
};
test('игра без гостя доходит до конца, соперники то знают, то нет', () => {
  let right = 0, total = 0;
  for (let s = 1; s < 60; s++) { const { log } = play1(s); assert.equal(log.filter(e => e.k === 'ask').length, 5); right += log.filter(e => e.k === 'bot' && e.ok).length; total += 5; }
  assert.ok(right / total > 0.3 && right / total < 0.7, `${right}/${total}`);
});
test('быстрый гость успевает раньше соперников и получает больше, чем после подсказки', () => {
  let asked = 0;
  const { st, log } = play1(7, (s, now) => (s.stage === 'ask' && now - s.at > 3000 ? QUIZ[s.qs[s.n]].a[0] : null));
  asked = log.filter(e => e.k === 'me'); assert.equal(asked.length, 5); assert.ok(asked.every(e => e.prize === 3)); assert.equal(st.score.me, 5); assert.equal(new Set(asked.map(e => e.key)).size, 5);
  const slow = play1(7, (s, now) => (s.stage === 'ask' && now - s.at > 12500 ? QUIZ[s.qs[s.n]].a[0] : null)).log.filter(e => e.k === 'me');
  assert.ok(slow.length && slow.every(e => e.prize === 2));
});
test('вкладку спрятали посреди вопроса — время не уходит', () => {
  const env = { bank: QUIZ, players: [], wrong: {}, rnd: rng(1) }, st = C.quizStart(0, [0]);
  for (let t = 0; t <= 5000; t += 250) C.quizStep(st, t, env);
  assert.equal(st.stage, 'ask');
  assert.deepEqual(C.quizStep(st, 3600000, env), []); assert.equal(st.stage, 'ask');
});
test('игру можно положить в хранилище и продолжить; мусор — нет', () => {
  const st = C.quizStart(0, [4, 5]); C.quizStep(st, 2000, { bank: QUIZ, players: ['hot'], wrong: L.QUIZ_WRONG, rnd: rng(1) });
  const back = C.cleanQuiz(JSON.parse(JSON.stringify(st)), QUIZ.length);
  assert.equal(back.n, 0); assert.ok(C.quizAnswer(back, QUIZ[4].a[0], 2500, QUIZ));
  for (const bad of [null, 1, {}, { ...st, qs: [9999] }, { ...st, n: 7 }, { ...st, stage: 'x' }, { ...st, at: 'завтра' }]) assert.equal(C.cleanQuiz(bad, QUIZ.length), null);
});
test('касса: 30 в сутки, за один ответ не платят дважды, назавтра — заново', () => {
  let rec = null, sum = 0;
  for (let i = 0; i < 20; i++) { const p = C.payQuiz(rec, '2027-01-01', 'a:' + i, 3); rec = p.rec; sum += p.paid; assert.equal(C.payQuiz(rec, '2027-01-01', 'a:' + i, 3).paid, 0); }
  assert.equal(sum, 30);
  assert.equal(C.payQuiz(rec, '2027-01-02', 'b', 3).paid, 3);
  assert.equal(C.payQuiz({ d: '2027-01-01', won: 29, last: 'x' }, '2027-01-01', 'y', 3).paid, 1);
  assert.equal(C.payQuiz({ d: '2027-01-01', won: 'много', last: 1 }, '2027-01-01', 'y', 3).paid, 3);
});
test('долг: касса не записала — заплатит потом, по порядку и один раз', () => {
  const day = '2027-01-01', owe = [['g:0', 3], ['g:1', 2]];
  const p = C.payOwed(null, day, owe); assert.equal(p.paid, 5); assert.deepEqual(p.rec, { d: day, won: 5, last: 'g:1' });
  assert.equal(C.payOwed(p.rec, day, owe).paid, 0, 'окно погибло, не вычеркнув долг'); assert.equal(C.payOwed(p.rec, '2027-01-02', owe).paid, 0, 'и назавтра тоже');
  assert.equal(C.payOwed({ d: day, won: 3, last: 'g:0' }, day, owe).paid, 2); assert.equal(C.payOwed({ d: day, won: 29, last: 'x' }, day, owe).paid, 1);
  const st = { ...C.quizStart(5, [4, 5]), owe }, back = o => C.cleanQuiz(JSON.parse(JSON.stringify({ ...st, owe: o })), QUIZ.length);
  assert.deepEqual(back(owe).owe, owe);
  for (const bad of [undefined, 'x', [['a', 500]], [[1, 3]], [null], [['x'.repeat(61), 3]]]) assert.equal('owe' in back(bad), false);
});
test('верный ответ при полном хранилище: приз не пропадает молча, место появилось — доплатили', () => {
  const src = fs.readFileSync(new URL('../../zhelezo-os/static/js/wow/icq.js', import.meta.url), 'utf8'), a = src.indexOf('function endQuiz('), b = src.indexOf('// ------------------------------------------------------------------ такт');
  assert.ok(a > 0 && b > a);
  const S = { full: true, data: { coins: 10 }, said: [], toasts: [] }, get = k => S.data[k] ?? null, noop = () => {};
  const env = { ...C, L: { QUIZ_WRONG: {} }, BANK: QUIZ, ROOM: 'room', isHere: () => true, rnd: () => 0.5, addRow: noop, nickOf: w => w, ui: null, bumpNew: noop, coins: () => S.data.coins, money: n => n + ' шайб', tone: noop, bus: { emit: noop },
    store: { get, set: (k, v) => { S.data[k] = structuredClone(v); return true; } }, host: k => S.said.push(k), toast: o => S.toasts.push(o.title), world: { tx: fn => { const w = fn(get); if (!w || S.full) return false; Object.assign(S.data, w); return true; } } };
  const g = new Function(...Object.keys(env), 'let quiz = null, nextAt = 0;\nconst keepQuiz = () => store.set("icq:quiz", quiz);\n' + src.slice(a, b) + '\nreturn { guess, runQuiz, endQuiz, set quiz(q) { quiz = q; }, get quiz() { return quiz; } };')(...Object.values(env));
  let games = 0;
  const ask = () => { const q = C.quizStart(Date.now() - 2000, [4, 5]); q.id = ++games; C.quizStep(q, Date.now(), { bank: QUIZ, players: [], wrong: {}, rnd: () => 0.5 }); g.quiz = q; };
  ask(); g.guess(QUIZ[4].a[0], Date.now());
  assert.deepEqual(S.said, ['right']); assert.deepEqual(S.toasts, ['Приз пока не записан']); assert.equal(S.data['icq:quiz'].owe.length, 1, 'долг переживёт и смену окна');
  S.full = false; g.quiz.tried = 0; g.runQuiz(Date.now());
  assert.equal(S.data.coins, 13); assert.deepEqual(S.said, ['right', 'pay']); assert.deepEqual(S.data['icq:quiz'].owe, []);
  S.full = true; ask(); g.guess(QUIZ[4].a[0], Date.now()); g.endQuiz();
  assert.equal(S.toasts.at(-1), 'Приз пропал'); assert.equal(S.data.coins, 13); assert.equal(g.quiz, null);
  S.full = false; ask(); g.guess(QUIZ[4].a[0], Date.now()); assert.equal(S.data.coins, 16); assert.equal(S.toasts.length, 3);
});

// ------------------------------------------------------------------ мелочи
test('кубик', () => {
  const r = rng(9), x = C.roll('2к6', r);
  assert.equal(x.list.length, 2); assert.equal(x.sum, x.list[0] + x.list[1]);
  assert.equal(C.roll('', r).k, 100); assert.equal(C.roll('3d10', r).n, 3);
  for (const bad of ['0', '1', '99к6', 'кот', '2к1001', '-5', '1e9']) assert.equal(C.roll(bad, r), null, bad);
  assert.equal(C.roll('20', () => 0.9999).mark, 'max'); assert.equal(C.roll('20', () => 0).mark, 'min');
});
test('смайлы: лицо в тексте, а не в адресе и не в годе', () => {
  const f = s => C.split(s).filter(x => x.smile).map(x => x.smile);
  assert.deepEqual(f('привет:) как сам >:( 8)'), ['smile', 'angry', 'cool']);
  assert.deepEqual(f('в 1998) году, http://x и :Ded'), []);
  assert.equal(C.split('a :) b').map(x => x.smile ? x.code : x).join(''), 'a :) b');
  for (const [id, codes] of C.SMILES) for (const c of codes) assert.deepEqual(f(c), [id], c);
});
test('без «взгляда назад» — то же, что с ним: точки в norm и смайлы с цифры', () => {
  const was = s => String(s).toLowerCase().replaceAll('ё', 'е').replace(/(\d),(?=\d)/g, '$1.').replace(/[^\p{L}\p{N}.]+/gu, ' ').replace(/(?<!\d)\.|\.(?!\d)/g, ' ').replace(/ +/g, ' ').trim();
  const by = new Map(C.SMILES.flatMap(([id, list]) => list.map(c => [c, id])));
  const re = new RegExp([...by.keys()].sort((a, b) => b.length - a.length).map(c => (/^\d/.test(c) ? '(?<![\\p{L}\\p{N}(])' : '') + c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + (/[A-Z]$/.test(c) ? '(?![\\p{L}\\p{N}])' : '')).join('|'), 'gu');
  const cut = text => { const out = []; let at = 0; for (const m of text.matchAll(re)) { if (m.index > at) out.push(text.slice(at, m.index)); out.push({ smile: by.get(m[0]), code: m[0] }); at = m.index + m[0].length; } if (at < text.length) out.push(text.slice(at)); return out; };
  const bits = [...by.keys(), '8)', '8-)', '8', '8', '(', ')', '-', '.', '.', '.', ',', '1', '20', 'я', 'Ё', 'x', ' ', '😀', '𝟠', '\ud83d'];
  let n = 7, faces = 0;
  const r = () => (n = n * 48271 % 2147483647) / 2147483647;
  for (let i = 0; i < 50000; i++) {
    const s = Array.from({ length: 1 + Math.floor(r() * 9) }, () => bits[Math.floor(r() * bits.length)]).join(''), got = C.split(s);
    assert.equal(C.norm(s), was(s), JSON.stringify(s));
    assert.deepEqual(got, cut(s), JSON.stringify(s));
    if (got.some(x => x.smile === 'cool')) faces++;
  }
  assert.ok(faces > 2000, String(faces));
});
test('история: чужие и битые строки отбрасываются, личка общая на 200 строк', () => {
  const rows = C.cleanRows([{ i: 1, t: 1, w: 'kabel', x: 'а' }, { w: 'чужой', x: 'б' }, null, { i: 1, w: 'me', n: 'Я', x: 'в' }, { w: 'sys', x: 5 }], ids);
  assert.deepEqual(rows.map(r => r.x), ['а', 'в']); assert.deepEqual(rows.map(r => r.i), [1, 2]);
  const pm = { a: Array.from({ length: 150 }, (_, i) => ({ i, t: i })), b: Array.from({ length: 100 }, (_, i) => ({ i, t: 1000 + i })) };
  C.trimPm(pm); assert.equal(pm.a.length, 100); assert.equal(pm.b.length, 100);
});
test('слова гостя: без управляющих знаков и не длиннее 300', () => { assert.equal(C.cleanSay(' а\u0000\u202eб\n'), 'а  б'); assert.equal(C.cleanSay('я'.repeat(999)).length, 300); });
test('погода: на любой код есть что сказать', () => {
  for (let c = 0; c < 100; c++) for (const t of [-20, 0, 30]) { const k = C.skyKey(c, t); assert.ok(L.SKY[k.sky] && L.WEATHER_SAY[k.say]); }
});
