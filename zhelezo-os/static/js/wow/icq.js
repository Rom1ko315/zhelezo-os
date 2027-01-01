// «Железо-Аська»: мессенджер 2005 года, в котором сидят персонажи форума железячников. Всё — симуляция внутри браузера гостя:
// в сеть ничего не уходит, собеседники — скрипты и честно об этом говорят.
// Ядро (очередь реплик, узнавание темы, викторина, история) — icq-core.js, тексты — icq-lines.js, вопросы — icq-quiz.js.
//
// Пока гость не запустил программу сам, её нет: ни трея, ни таймеров, ни текстов в памяти. Запустил — она «установлена»:
// ромашка в трее, собеседники замечают, что он делает, и иногда стучатся. Выйти насовсем — в Панели управления.
//
// ДВА ОКНА. Говорит всегда одно — то, где гость последний раз что-то тронул (ключ icq:lead: чьё имя там записано, тот и ведёт).
// Остальные показывают ту же историю из хранилища. Поэтому реплики и соперники викторины не двоятся, а начатую игру подхватывает
// то окно, куда гость перешёл. Деньги — одной записью с дневной кассой (zosWorld.tx): второй раз за тот же ответ не заплатят.
//
// Хранилище: icq:me { on, st, snd, pop, pause } · icq:room (200 строк) · icq:pm { кто: строки } (200 на всех) · icq:new { чат: сколько }
//   · icq:seen { что: номера уже сказанного } · icq:day { d, won, last } — касса викторины · icq:knock { d, ids } — кто сегодня стучался
//   · icq:quiz — идущая игра · icq:lead { id, t } — кто ведёт (служебный, в другой мир не переносить).
// Слушает шину: см. listen(). Сам ничего не шлёт, кроме coins (касса викторины).
import { registerApp, open, close, openWindows } from '../wm.js';
import { $, h, bus, store, settings, toast, reducedMotion, isTouch } from '../util.js';
import { live } from '../api.js';
import { audio, tone, noise } from '../sound.js';
import { needCss, num } from '../extra.js';
import { coins, money, ownedItems } from '../wallet.js';
import { deskFiles } from '../deskfiles.js';
import { catHome, repairsDone } from '../os12.js';
import { nySeason } from '../season.js';
import { addIcon, addTray, onSettings, refreshSettings, fieldset, toggleRow, buttonRow, trophies } from './kit.js';
import { clamp, hash, pickOf, dayKey, fillIn, norm, findTopic, calledBy, fresh, cleanSeen, presence, fits, Talk, Gate, cleanRows, nextId, trimPm, cleanSay, ROOM_MAX, SMILES, split, roll, skyKey,
  QUIZ_N, DAY_CAP, quizStart, cleanQuiz, quizStep, quizAnswer, quizTable, payOwed } from './icq-core.js';

needCss('css/wow-icq.css');
const world = globalThis.zosWorld, rnd = Math.random;
const ROOM = 'room', LEASE = 12000;
const me = Math.random().toString(36).slice(2, 12);

// ------------------------------------------------------------------ рисунки: ромашка-шестерёнка, конверт, пиксельные смайлы
const PETAL = Array.from({ length: 8 }, (_, i) => `<path transform="rotate(${i * 45} 16 16)" d="M12.700 11 L12.200 2.600 Q16 .2 19.800 2.600 L19.300 11Z"/>`).join('');
const flowerSVG = `<svg viewBox="0 0 32 32" aria-hidden="true"><g class="pt">${PETAL}</g><path class="nut" d="M16 9.200 L21.900 12.600 V19.400 L16 22.800 L10.100 19.400 V12.600Z"/><circle class="hole" cx="16" cy="16" r="2.800"/></svg>`;
const MAIL = '<svg class="env" viewBox="0 0 32 32" aria-hidden="true"><rect x="2.500" y="7" width="27" height="19" rx="3"/><path d="M3.500 9 L16 18.500 L28.500 9" fill="none"/></svg>';
const flower = (st, cls = '') => h('i', { class: `iq-fl ${cls}`, 'data-st': st, html: flowerSVG });

const C = { k: '#2b2140', y: '#ffd84a', w: '#ffffff', r: '#ff5f7e', b: '#3b82f6', p: '#ffb7d5', g: '#8d90a8', o: '#ff9a4a', n: '#9a5b2c', t: '#7cc7ff', e: '#5fcf8a', s: '#d9dbe8' };
// рожица: круг 14×14, сверху точки «цвет:x,y x,y …»
function face(dots, fill = 'y') {
  const g = Array.from({ length: 14 }, (_, y) => Array.from({ length: 14 }, (_, x) => { const d = Math.hypot(x - 6.5, y - 6.5); return d > 7 ? '.' : d > 5.9 ? 'k' : fill; }));
  for (const part of dots.split(';')) { const [c, list] = part.split(':'); for (const xy of list.trim().split(' ')) { const [x, y] = xy.split(',').map(Number); g[y][x] = c; } }
  return g.map(r => r.join(''));
}
const EYES = 'k:4,4 4,5 9,4 9,5', SMILE = 'k:3,8 4,9 5,10 6,10 7,10 8,10 9,9 10,8';
const ART = {
  smile: () => face(`${EYES};${SMILE}`), sad: () => face(`${EYES};k:4,10 5,9 6,8 7,8 8,9 9,10`), wink: () => face(`k:4,4 4,5 8,5 9,5 10,5;${SMILE}`),
  grin: () => face(`${EYES};k:3,7 4,7 5,7 6,7 7,7 8,7 9,7 10,7 3,8 10,8 4,9 9,9 5,10 6,10 7,10 8,10;w:4,8 5,8 6,8 7,8 8,8 9,8;r:5,9 6,9 7,9 8,9`),
  tongue: () => face(`${EYES};k:3,8 4,8 5,8 6,8 7,8 8,8 9,8 10,8;r:7,9 8,9 9,9 7,10 8,10 9,10 8,11`), oh: () => face(`${EYES};k:6,8 7,8 5,9 8,9 5,10 8,10 6,11 7,11;r:6,9 7,9 6,10 7,10`),
  cry: () => face(`${EYES};k:4,10 5,9 6,9 7,9 8,9 9,10;t:3,6 3,7 3,8 10,6 10,7 10,8 2,8 11,8`), cool: () => face(`k:2,4 3,4 4,4 5,4 6,4 7,4 8,4 9,4 10,4 11,4 3,5 4,5 5,5 8,5 9,5 10,5 3,6 4,6 9,6 10,6;b:4,5 9,5;${SMILE}`),
  angry: () => face('k:3,3 4,4 5,5 10,3 9,4 8,5 4,6 9,6 5,9 6,9 7,9 8,9 4,10 9,10', 'o'), kiss: () => face('k:4,4 4,5 9,4 9,5 6,8 7,9 6,10;r:8,8 10,8 8,9 9,9 10,9 9,10 7,8 7,10'),
  dizzy: () => face('k:3,4 5,4 4,5 3,6 5,6 8,4 10,4 9,5 8,6 10,6 4,9 5,10 6,9 7,10 8,9 9,10', 'e'), silent: () => face(`${EYES};k:4,9 5,9 6,9 7,9 8,9 9,9 5,8 5,10 7,8 7,10 9,8 9,10`),
  hot: () => face(`${EYES};k:4,10 5,9 6,10 7,9 8,10 9,9;t:11,3 11,4 2,3 2,4`, 'r'), zombie: () => face('k:3,5 4,5 5,5 8,5 9,5 10,5 5,10 6,10 7,10 8,10;g:3,6 4,6 5,6 8,6 9,6 10,6;r:4,4 9,4', 's'),
  bolt: () => ['..kkkkkkkk..', '.kssssssssk.', '.ksggggggsk.', '.kssssssssk.', '..kkkkkkkk..', '....kssk....', '....kggk....', '....kssk....', '....kggk....', '....kssk....', '....kggk....', '.....kk.....'],
  paw: () => ['............', '...kk..kk...', '..kppkkppk..', '.kkppkkppkk.', 'kppkkkkkkppk', 'kppkkppkkppk', '.kkkppppkkk.', '..kppppppk..', '.kppppppppk.', '.kppppppppk.', '..kkppppkk..', '....kkkk....'],
  floppy: () => ['kkkkkkkkkkk.', 'kbkssssgkbkk', 'kbkssssgkbbk', 'kbkssssgkbbk', 'kbbkkkkkbbbk', 'kbbbbbbbbbbk', 'kbkkkkkkkkbk', 'kbkwwwwwwkbk', 'kbkwkkkkwkbk', 'kbkwwwwwwkbk', 'kbkwkkkwwkbk', 'kkkkkkkkkkkk'],
  tea: () => ['...g..g.....', '....g..g....', '...g..g.....', '.kkkkkkkk...', '.knnnnnnkkk.', '.kwwwwwwk.kk', '.kwwppwwk..k', '.kwppppwk.kk', '.kwwppwwkkk.', '.kwwwwwwk...', '..kwwwwk....', 'kkkkkkkkkkk.'],
  tape: () => ['...kkkkkk...', '.kkbbbbbbkk.', '.kbbtttbbbk.', 'kbbtkkkkbbbk', 'kbtkw..wkbbk', 'kbtk....kbbk', 'kbbk....kbbk', 'kbbkw..wkbbk', 'kbbbkkkkbbbk', '.kbbbbbbbbkk', '.kkbbbbbbkbk', '...kkkkkkkkk'],
  bsod: () => ['kkkkkkkkkkkk', 'kbbbbbbbbbbk', 'kbwbbwbbwbbk', 'kbbbbbbwbbbk', 'kbwbbwbwbbbk', 'kbbbbbbbwbbk', 'kbwwwwwwwbbk', 'kbbbbbbbbbbk', 'kkkkkkkkkkkk', '....kggk....', '..kkkkkkkk..', '............'],
  key: () => ['.kkkkkkkkkk.', 'kwwwwwwwwwwk', 'kwsssssssswk', 'kwskkkkssswk', 'kwsksssssswk', 'kwskkksssswk', 'kwsksssssswk', 'kwsksssssswk', 'kwsssssssswk', 'kwwwwwwwwwwk', 'kggggggggggk', '.kkkkkkkkkk.'],
  heart: () => ['............', '.kkk....kkk.', 'krrrk..krrrk', 'krwrrkkrrrrk', 'krwrrrrrrrrk', 'krrrrrrrrrrk', '.krrrrrrrrk.', '..krrrrrrk..', '...krrrrk...', '....krrk....', '.....kk.....', '............'],
};
const drawn = new Map();
function smileSVG(id) {
  if (drawn.has(id)) return drawn.get(id);
  const rows = ART[id](), w = Math.max(...rows.map(r => r.length));
  let out = '';
  rows.forEach((r, y) => { for (let x = 0; x < r.length;) { const c = r[x]; let n = 1; while (r[x + n] === c) n++; if (C[c]) out += `<path fill="${C[c]}" d="M${x} ${y}h${n}v1h-${n}z"/>`; x += n; } });
  const svg = `<svg viewBox="0 0 ${w} ${rows.length}" shape-rendering="crispEdges" aria-hidden="true">${out}</svg>`;
  drawn.set(id, svg);
  return svg;
}
const smile = (id, code) => h('i', { class: 'iq-sm', role: 'img', 'aria-label': SMILES.find(s => s[0] === id)?.[2] || code, title: code, html: smileSVG(id) });
// кто каким смайлом грешит; остальные до них не дожили или выше этого
const HABIT = { newbie: [':)', ':D', ':O'], vnuk: [':D', ':P', '8)'], hot: ['8)', ':жарко:'], prince: [';)'], pet: ['=)', '<3', ':*'], dacha: [':)'], sweet: [':)', ':чай:'], samodel: [':D', '>('], sleepy: [':ночь:'], red: ['%)', ':ночь:'], wind: ['=D'], floppy: [':диск:', ':)'], kabel: [':лента:', ';)'], mint: [':D', ':('], half: ['%)', '=)'], cat: [':лапа:'], dust: [':X', ';)'], lamp: [':)'], husband: ['8)'] };

// ------------------------------------------------------------------ звук: своё «о-оу»
// Две гласные, пропущенные через форманты: первая коротко вверх, вторая падает, в конце звякает гайка
function vowel(f0, f1, at, dur, forms, vol) {
  const { ctx, master } = audio();
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.setValueAtTime(vol, t + dur * 0.55); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  for (const [fa, fb, q, k] of forms) {
    const f = ctx.createBiquadFilter(), a = ctx.createGain();
    f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(fa, t); f.frequency.linearRampToValueAtTime(fb, t + dur);
    a.gain.value = k; o.connect(f).connect(a).connect(g);
  }
  g.connect(master);
  o.start(t); o.stop(t + dur + 0.03);
}
let rangAt = 0;
function ohoh(force) {
  const now = performance.now(), { ctx } = audio();
  if (!ctx || (!force && (!prefs.snd || prefs.st === 'dnd' || now - rangAt < 2500))) return;
  rangAt = now;
  vowel(205, 262, 0, 0.13, [[430, 470, 7, 1.6], [820, 900, 9, 0.9]], 0.34);
  vowel(330, 196, 0.19, 0.26, [[480, 330, 6, 1.6], [900, 640, 8, 0.9], [2300, 2100, 10, 0.15]], 0.38);
  tone(2093, 0.16, { type: 'sine', vol: 0.05, at: 0.42 });
}
const tick = () => { if (prefs.snd && prefs.st !== 'dnd') tone(1250, 0.02, { type: 'triangle', vol: 0.05 }); };
const clack = () => { noise(0.02, { vol: 0.06, hp: 2600 }); tone(620, 0.04, { type: 'triangle', vol: 0.05, at: 0.02, slide: 880 }); };

// ------------------------------------------------------------------ состояние
const FIRST = { on: false, st: 'on', snd: true, pop: true, pause: false };
function readPrefs() {
  const v = store.get('icq:me', null), p = { ...FIRST };
  if (v && typeof v === 'object') { for (const k of ['on', 'snd', 'pop', 'pause']) if (typeof v[k] === 'boolean') p[k] = v[k]; if (['on', 'dnd', 'off'].includes(v.st)) p.st = v.st; }
  return p;
}
let prefs = readPrefs();
function setPrefs(patch) { prefs = { ...prefs, ...patch }; store.set('icq:me', prefs); paintTray(); ui?.status(); refreshSettings(); }

let L = null, BANK = null, known = new Set(), byId = new Map(), loading = null;
const load = () => (loading ||= Promise.all([import('./icq-lines.js'), import('./icq-quiz.js')]).then(([l, q]) => {
  L = l; BANK = q.QUIZ; known = new Set(l.CONTACTS.map(c => c.id)); byId = new Map(l.CONTACTS.map(c => [c.id, c]));
}, e => { loading = null; throw e; }));
const nickOf = id => (id === 'me' ? live.nick || store.get('nick') || 'Гость' : byId.get(id)?.nick || id);

const talk = new Talk({ rnd, speed: id => byId.get(id)?.v || 1 }), gate = new Gate();
let seen = {}, quiz = null, ui = null, tray = null, running = false, timer = 0;
const quick = new Map(), guests = new Map();          // особые кнопки ответа после стука; кто зашёл в комнату вне расписания — до какого времени
const asked = new Map();                              // что гость уже спрашивал и у кого: второй раз ответ другой

const rowsOf = chat => (chat === ROOM ? cleanRows(store.get('icq:room', []), known) : cleanRows(pmAll()[chat], known));
function pmAll() { const v = store.get('icq:pm', {}); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }
function unread() { const v = store.get('icq:new', {}), out = {}; if (v && typeof v === 'object') for (const [k, n] of Object.entries(v)) if ((k === ROOM || known.has(k)) && n > 0) out[k] = Math.min(999, Math.floor(n)); return out; }
function addRow(chat, w, x) {
  const row = { t: Date.now(), w, x };
  let kept;
  if (w === 'me') row.n = nickOf('me').slice(0, 40);
  if (chat === ROOM) { const list = rowsOf(ROOM); row.i = nextId(list); kept = store.set('icq:room', [...list, row].slice(-ROOM_MAX)); }
  else { const all = {}; for (const [k, v] of Object.entries(pmAll())) if (known.has(k)) all[k] = cleanRows(v, known); const list = all[chat] || []; row.i = nextId(list); all[chat] = [...list, row]; kept = store.set('icq:pm', trimPm(all)); }
  ui?.added(chat, row, kept);
  return row;
}
function bumpNew(chat) { const n = unread(); n[chat] = (n[chat] || 0) + 1; store.set('icq:new', n); paintTray(); ui?.badges(); if (chat !== ROOM) bus.emit('icq:letter'); }
function readChat(chat) { const n = unread(); if (!n[chat]) return; delete n[chat]; store.set('icq:new', n); paintTray(); ui?.badges(); }
const letters = () => Object.entries(unread()).reduce((s, [k, n]) => s + (k === ROOM ? 0 : n), 0);

// ------------------------------------------------------------------ кто ведёт
const leadRec = () => { const v = store.get('icq:lead', null); return v && typeof v === 'object' ? v : { id: null, t: 0 }; };
const leading = () => leadRec().id === me;
function claim() {
  const r = leadRec(), now = Date.now();
  if (r.id === me) return true;
  const rival = r.id && Math.abs(now - r.t) < LEASE;
  if (!store.set('icq:lead', { id: me, t: now })) return false;
  seen = cleanSeen(store.get('icq:seen', {}));
  quiz = cleanQuiz(store.get('icq:quiz', null), BANK?.length || 0);
  for (const chat of talk.chats.keys()) talk.drop(chat);      // недосказанное здесь устарело: разговор ушёл дальше без нас
  if (rival) later(() => fire('twotabs'), 2500);
  return true;
}
const beat = () => { const r = leadRec(); if (r.id === me && Date.now() - r.t > 4000) store.set('icq:lead', { id: me, t: Date.now() }); };
const resign = () => { if (running && leading()) store.set('icq:lead', { id: null, t: Date.now() }); };
const later = (fn, ms) => setTimeout(() => { if (running) fn(); }, ms);
const onDesk = () => document.body.dataset.stage === 'desktop' && !document.hidden;

// ------------------------------------------------------------------ присутствие
function stateOf(id, now = Date.now()) {
  const c = byId.get(id), p = presence(c, new Date(now));
  if (id === 'pet') { const s = live.snap, asleep = s && s.hour >= 1 && s.hour < 7 && !s.pet.awake; return { ...p, s: asleep ? 'a' : 'o', text: asleep ? 'Сплю. Ззз… лишний… болтик…' : p.text, z: !!asleep }; }
  if (id === 'cat' && catHome()) return { ...p, s: 'o' };
  if (p.s === '.' && (guests.get(id) || 0) > now) return { ...p, s: 'o' };
  return p;
}
const isHere = id => { const p = stateOf(id); return p.s !== '.' && !p.z; };      // спящая Сервер-тян в списке есть, но сама не заговорит
const online = () => L.CONTACTS.filter(c => isHere(c.id)).map(c => c.id);
const moment = () => ({ hour: new Date().getHours(), ny: nySeason(), cat: catHome() });
// говорить будут те, кого нет: пусть войдут, как люди
function invite(ids, silent) {
  const now = Date.now();
  for (const id of new Set(ids)) {
    if (!isHere(id) && !silent) addRow(ROOM, 'sys', `→ ${nickOf(id)}: ${pickOf(L.JOINS, rnd)}`);
    if (stateOf(id).s !== 'o') guests.set(id, now + 15 * 60000);
  }
  ui?.contacts();
}
function farewell(now) {
  for (const [id, t] of guests) if (t < now) { guests.delete(id); if (!isHere(id) && ui) addRow(ROOM, 'sys', `← ${nickOf(id)}: ${pickOf(L.QUITS, rnd)}`); ui?.contacts(); }
}

// ------------------------------------------------------------------ реплики
function vars() {
  const s = live.snap, up = Math.max(0, Math.floor(s?.uptime || 0)), d = Math.floor(up / 86400), hh = Math.floor(up % 86400 / 3600);
  return { me: nickOf('me'), cpu: Math.round(s?.cpu || 0), up: d ? `${d} д ${hh} ч` : `${hh} ч` };
}
const tell = text => fillIn(text, vars());
const lines = list => list.map(([who, text]) => [who, tell(text)]);
function pickFresh(key, n, ok) { const i = fresh(seen, key, n, rnd, ok); store.set('icq:seen', seen); return i; }
// свежая реплика из списка [[кто, текст], …], по возможности от того, кто сейчас в сети
function voice(key, list, prefer) {
  const ok = list.some(([w]) => isHere(w) && (!prefer || prefer(w)));
  const i = pickFresh(key, list.length, ok ? j => isHere(list[j][0]) && (!prefer || prefer(list[j][0])) : undefined);
  return list[i];
}
// зовут ли меня по нику. В нике одни значки («!!!») — узнавать не по чему
const callsMe = text => { const nick = norm(nickOf('me')); return !!nick && norm(text).includes(nick); };
function deliver({ chat, who, text }) {
  const habit = HABIT[who];
  if (habit && rnd() < 0.13 && !text.startsWith('/me ') && !quiz && split(text).length === 1) text += ' ' + pickOf(habit, rnd);
  addRow(chat, who, text);
  const seenNow = ui && ui.chat === chat && ui.visible();
  if (chat === ROOM) { if (!seenNow) bumpNew(ROOM); else if (callsMe(text)) tick(); return; }
  if (seenNow) { tick(); return; }
  bumpNew(chat);
  ohoh();
  popup(chat, text);
}
let popAt = -Infinity;
function popup(who, text) {
  const now = performance.now();
  if (!prefs.pop || prefs.st !== 'on' || ui?.visible() || now - popAt < 15000) return;
  popAt = now;
  toast({ icon: byId.get(who).av, title: nickOf(who), ms: 9000, text: [h('span', { class: 'iq-pop' }, painted(text)), h('span', { class: 'iq-popb' },
    h('button', { type: 'button', class: 'btn sm', style: { '--c': 'var(--mint)' }, onclick: () => show(who) }, 'Ответить'),
    h('button', { type: 'button', class: 'btn sm', onclick: () => setPrefs({ st: 'dnd' }) }, 'Не беспокоить'))] });
}
const show = chat => open('icq', { chat });

// ---------------------------------------------------------------- комната сама по себе
let nextAt = 0, idleLeft = 3;
function banter(now) {
  if (quiz || prefs.pause || prefs.st === 'off' || talk.busy(ROOM) || now < nextAt) return;
  const shown = ui?.visible();
  if (!shown && idleLeft <= 0) return;                       // окно закрыто: накопят три сценки и замолчат до возвращения гостя
  if (!shown) idleLeft--;
  const m = moment(), ready = i => fits(L.DIALOGS[i].when, m);
  if (shown && rnd() < 0.24) talk.put(ROOM, lines([voice('solo', L.SINGLES)]), { now, tag: 'chat' });
  else {
    // сначала сценки, где все уже в сети; кончились — кто-нибудь зайдёт
    const was = Array.isArray(seen.talk) ? seen.talk : [], here = i => ready(i) && !was.includes(i) && L.DIALOGS[i].l.every(([w]) => isHere(w));
    const i = pickFresh('talk', L.DIALOGS.length, L.DIALOGS.some((_, k) => here(k)) ? here : ready);
    const l = L.DIALOGS[i].l;
    invite(l.map(x => x[0]));
    talk.put(ROOM, lines(l), { now, tag: 'chat' });
  }
  nextAt = now + (shown ? 9000 + rnd() * 16000 : 4 * 60000 + rnd() * 180000);
}
// первый вход: комната не должна встречать тишиной
function prehistory() {
  if (rowsOf(ROOM).length) return;
  const m = moment(), any = k => !L.DIALOGS[k].when, here = k => fits(L.DIALOGS[k].when, m) && L.DIALOGS[k].l.every(([w]) => isHere(w)),
    i = pickFresh('talk', L.DIALOGS.length, L.DIALOGS.some((_, k) => here(k)) ? here : any), l = L.DIALOGS[i].l, t = Date.now() - 200000;
  invite(l.map(x => x[0]), true);
  store.set('icq:room', lines(l).map(([w, x], k) => ({ i: k + 1, t: t + k * 21000, w, x })));
}

// ---------------------------------------------------------------- реакции на дела гостя
function fire(type) {
  if (!running || !L || prefs.st === 'off' || !claim()) return;
  const now = Date.now(), list = L.EVENTS[type];
  if (list && !quiz && gate.allow(type, now)) {
    // говорят те, кто в сети; нет таких — зайдут ради события
    const here = k => list[k].every(([w]) => isHere(w)), i = pickFresh('ev:' + type, list.length, list.some((_, k) => here(k)) ? here : undefined);
    invite(list[i].map(x => x[0]), true);
    talk.put(ROOM, lines(list[i]), { now, first: 250, front: true });
    nextAt = Math.max(nextAt, now + 12000);
  }
  knock(type, now);
}
let knockAt = -Infinity;
function knock(type, now) {
  const day = dayKey(new Date()), rec = store.get('icq:knock', null), ids = rec?.d === day && Array.isArray(rec.ids) ? rec.ids : [];
  if (now - knockAt < (type === 'start' ? 0 : 3 * 60000)) return;
  const has = k => { const v = store.get(k, []); return Array.isArray(v) ? v : []; };
  const s = { fixed: id => has('repairs').includes(id), night: id => has('repairs2').includes(id), built: id => has('builds').includes(id), reps: repairsDone().length, cat: catHome() };
  const can = L.KNOCKS.filter(k => k.on === type && !ids.includes(k.id) && (!k.when || k.when(s)) && !talk.busy(k.who));
  if (!can.length) return;
  const k = pickOf(can, rnd), v = k.v[pickFresh('kn:' + k.id, k.v.length)];
  knockAt = now;
  store.set('icq:knock', { d: day, ids: [...ids, k.id] });
  if (!isHere(k.who)) guests.set(k.who, now + 20 * 60000);
  quick.set(k.who, k.q);
  talk.put(k.who, lines([v].flat().map(x => [k.who, x])), { now, first: type === 'start' ? 900 : 2500 + rnd() * 3500 });
}

// ---------------------------------------------------------------- гость сказал
const sentAt = [];
function say(chat, raw) {
  const text = cleanSay(raw);
  if (!text || !L) return false;
  clack();
  if (prefs.st === 'off') setPrefs({ st: 'on' });
  claim();
  addRow(chat, 'me', text);
  const now = Date.now();
  sentAt.push(now); while (sentAt.length && now - sentAt[0] > 12000) sentAt.shift();
  if (/^!/.test(text)) { command(chat, text.slice(1)); return true; }
  if (sentAt.length > 6) { if (sentAt.length === 7) reply(chat, [[chat === ROOM ? 'senpai' : chat, pickOf(L.FLOOD, rnd)]]); return true; }
  if (chat === ROOM && quiz?.stage === 'ask') { guess(text, now); return true; }
  const plain = split(text).filter(x => typeof x === 'string').join(' ');        // «:диск:» — это картинка, а не разговор о дисках
  if (chat === ROOM) roomReply(plain); else pmReply(chat, text, plain);
  return true;
}
function reply(chat, list, first = 500) {
  const now = Date.now();
  talk.drop(chat, 'answer' + (chat === ROOM ? '' : '!'));      // в комнате новая реплика гостя отменяет недосказанный ответ на старую
  talk.put(chat, lines(list), { now, first, front: true, tag: 'answer' });
  nextAt = Math.max(nextAt, now + 14000);
}
function topicLine(t, who) {
  const c = byId.get(who), key = `${t.id}:${who}`, n = asked.get(key) || 0;
  asked.set(key, n + 1);
  const own = t.by[who];
  if (own && (!n || c.own || t.first)) return own;
  // поздороваться и рассказать, что играет, каждый умеет по-своему: это у него в карточке
  if (!n && (t.id === 'hello' || t.id === 'listen')) { const l = t.id === 'hello' ? c.hi : c.np; return l[pickFresh(`${t.id}:${who}`, l.length)]; }
  if (c.own) return c.no2[pickFresh('no:' + who, c.no2.length)];
  if (n > t.a.length) return pickOf(L.AGAIN, rnd);
  return t.a[pickFresh('tp:' + t.id, t.a.length)];
}
function pmReply(who, text, plain) {
  const special = quick.get(who)?.find(([label]) => label === text);
  if (special) { quick.delete(who); ui?.quick(); return reply(who, [[who, special[1]]]); }
  const t = findTopic(plain, L.TOPICS), c = byId.get(who);
  reply(who, [[who, t ? topicLine(t, who) : c.no2[pickFresh('no:' + who, c.no2.length)]]], 500 + rnd() * 900);
}
function roomReply(text) {
  if (text.startsWith('/me ')) return reply(ROOM, [voice('me', L.ROOM_ME)]);
  const t = findTopic(text, L.TOPICS), called = calledBy(text, L.CALLS);
  if (called && !(t && t.first && !t.by[called])) { invite([called]); return reply(ROOM, [[called, t && !t.id.startsWith('p-') ? topicLine(t, called) : t?.by[called] || byId.get(called).no2[pickFresh('no:' + called, byId.get(called).no2.length)]]]); }
  if (!t) return reply(ROOM, [voice('any', L.ROOM_ANY)]);
  // отвечают один-два человека, которым есть что сказать; нет таких в сети — кто-нибудь общими словами
  const own = Object.keys(t.by).filter(isHere).sort(() => rnd() - 0.5), list = [];
  const first = own.find(w => !asked.get(`${t.id}:${w}`)) || (rnd() < 0.5 ? null : own[0]);
  const plain = online().filter(w => !byId.get(w).own && !t.by[w]);
  if (first) list.push([first, topicLine(t, first)]);
  else if (plain.length) { const w = pickOf(plain, rnd); list.push([w, topicLine(t, w)]); }
  const second = own.find(w => w !== first && !asked.get(`${t.id}:${w}`));
  if (second && !t.first && rnd() < 0.45) list.push([second, topicLine(t, second)]);
  if (!list.length) list.push(voice('any', L.ROOM_ANY));
  reply(ROOM, list);
}

// ---------------------------------------------------------------- команды
// слово команды узнаём по началу, чтобы «!вик» и «!анек» тоже годились; латинские имена — для английской версии
const COMMANDS = [['quiz', ['викторина', 'quiz']], ['stop', ['стоп', 'stop']], ['joke', ['анекдот', 'joke']], ['roll', ['бросок', 'кубик', 'roll']], ['weather', ['погода', 'weather']], ['help', ['помощь', 'help']]];
function command(chat, raw) {
  const [word, ...rest] = raw.trim().toLowerCase().split(/\s+/), id = word && word.length > 1 && COMMANDS.find(([, names]) => names.some(n => n.startsWith(word)))?.[0], room = chat === ROOM;
  const by = w => (room ? w : chat);
  if (id === 'quiz') return room ? startQuiz() : addRow(chat, 'sys', L.QUIZ_IN_ROOM);
  if (id === 'stop') { if (quiz && room) { endQuiz(); addRow(ROOM, 'doubt', pickOf(L.QUIZ_HOST.stop, rnd)); } return undefined; }
  if (id === 'joke') {
    const mine = k => (room ? isHere(L.JOKES[k][0]) : L.JOKES[k][0] === chat || (!byId.get(chat).own && !byId.get(L.JOKES[k][0]).own));
    const j = L.JOKES[pickFresh('joke', L.JOKES.length, L.JOKES.some((_, k) => mine(k)) ? mine : undefined)];
    return reply(chat, j[1].map(x => [by(j[0]), x]));
  }
  if (id === 'roll') {
    const r = roll(rest.join(' '), rnd);
    if (!r) return reply(chat, room ? [voice('roll:bad', L.ROLL.bad)] : [[chat, L.ROLL.bad[0][1]]]);
    addRow(chat, 'sys', `🎲 ${nickOf('me')} → ${r.n > 1 ? `${r.list.join(' + ')} = ${r.sum}` : r.sum} (${r.n}×${r.k})`);
    return room ? reply(ROOM, [voice('roll:' + r.mark, L.ROLL[r.mark])]) : undefined;
  }
  if (id === 'weather') {
    const w = live.snap?.weather;
    if (!w) return addRow(chat, 'sys', L.WEATHER_SIM);
    const t = Math.round(w.temp), k = skyKey(w.code, t), head = fillIn(pickOf(L.WEATHER_HEAD, rnd), { t: (t > 0 ? '+' : t < 0 ? '−' : '') + Math.abs(t), sky: L.SKY[k.sky] });
    const said = voice('wx:' + k.say, L.WEATHER_SAY[k.say]);
    if (live.mode !== 'live') later(() => addRow(chat, 'sys', L.WEATHER_SIM), 120);
    if (!room && byId.get(chat).own && chat !== 'pet') return addRow(chat, 'sys', head);      // молчуны и коты прогнозов не дают
    return reply(chat, room ? [['pet', head], said] : [[chat, head]]);
  }
  if (id === 'help') { for (const x of L.HELP_LINES) addRow(chat, 'sys', x); return undefined; }
  return addRow(chat, 'sys', pickOf(L.UNKNOWN_COMMAND, rnd));
}

// ---------------------------------------------------------------- викторина: ведёт Нужны_Пруфы
const hosted = {}, host = (key, v = {}) => addRow(ROOM, 'doubt', fillIn(L.QUIZ_HOST[key][fresh(hosted, key, L.QUIZ_HOST[key].length, rnd)], v));
function startQuiz() {
  if (quiz) return host('busy');
  talk.drop(ROOM);
  invite(['doubt']);
  host('start');
  const qs = [];
  while (qs.length < QUIZ_N) { const i = pickFresh('quiz', BANK.length, k => !qs.includes(k)); qs.push(i); }
  quiz = quizStart(Date.now(), qs);
  keepQuiz(); ui?.quick();
}
const keepQuiz = () => store.set('icq:quiz', quiz);
function endQuiz() {
  const owed = quiz?.owe?.length && !settle() ? payOwed(store.get('icq:day', null), dayKey(new Date()), quiz.owe).paid : 0;
  if (owed) toast({ icon: '🏆', title: 'Приз пропал', text: `Игра кончилась, а браузер так и не дал места: ${money(owed)} записать некуда. Счёт в комнате честный, касса — нет.`, ms: 9000 });
  quiz = null; store.set('icq:quiz', null); nextAt = Date.now() + 9000; ui?.quick();
}
// Выдать призы. Не записалось — остаются долгом в игре, runQuiz попробует ещё. → false, если долг не закрыт
function settle() {
  let p = null;
  quiz.tried = Date.now();
  const ok = world.tx(get => { p = payOwed(get('icq:day', null), dayKey(new Date()), quiz.owe); return p.paid ? { 'icq:day': p.rec, coins: coins(get) + p.paid } : null; });
  if (!ok && (!p || p.paid)) return false;
  quiz.owe = []; quiz.told = false;
  if (ok) { bus.emit('coins', coins()); host('pay', { n: money(p.paid) }); tone(1560, 0.07, { type: 'triangle', vol: 0.12 }); tone(2340, 0.12, { type: 'triangle', vol: 0.1, at: 0.07 }); }
  else if (p.left.length && !quiz.capSaid) { quiz.capSaid = true; host('cap'); }
  ui?.coins();
  return true;
}
function runQuiz(now) {
  if (quiz.owe?.length && Math.abs(now - (quiz.tried || 0)) > 3000 && settle()) keepQuiz();
  const players = Object.keys(L.QUIZ_WRONG).filter(isHere), was = `${quiz.n}${quiz.stage}${quiz.hint}${quiz.bots.length}`;
  for (const e of quizStep(quiz, now, { bank: BANK, players: players.length > 2 ? players : ['hot', 'floppy', 'newbie', 'sleepy'], wrong: L.QUIZ_WRONG, rnd })) {
    if (e.k === 'ask') addRow(ROOM, 'doubt', `❓ ${e.n}/${e.of}. ${e.q}`);
    else if (e.k === 'hint') host('hint', { h: e.h });
    else if (e.k === 'bot') { addRow(ROOM, e.who, e.text); if (e.ok) { host('right', { who: nickOf(e.who) }); addRow(ROOM, 'doubt', e.f); } }
    else if (e.k === 'nobody') { host('nobody', { a: e.a }); addRow(ROOM, 'doubt', e.f); }
    else if (e.k === 'end') return finish();
    if (ui?.chat !== ROOM || !ui.visible()) bumpNew(ROOM);
  }
  if (quiz && (was !== `${quiz.n}${quiz.stage}${quiz.hint}${quiz.bots.length}` || now - (quiz.kept || 0) > 3000)) { quiz.kept = now; keepQuiz(); }
}
function guess(text, now) {
  const r = quizAnswer(quiz, text, now, BANK);
  if (!r) return;
  host('right', { who: nickOf('me') });
  addRow(ROOM, 'doubt', r.f);
  quiz.owe = [...(quiz.owe || []), [r.key, r.prize]];
  if (!settle() && !quiz.told) {
    quiz.told = true;
    toast({ icon: '🏆', title: 'Приз пока не записан', text: 'Ответ засчитан, но браузер не даёт места, и шайбы до кошелька не дошли. Освободи место: до конца игры касса попробует ещё.', ms: 9000 });
  }
  keepQuiz();
}
function finish() {
  const table = quizTable(quiz);
  if (quiz.owe?.length) settle();
  host('end');
  if (!table.length) host('none');
  else {
    addRow(ROOM, 'sys', table.map(([w, n], i) => `${['🥇', '🥈', '🥉'][i] || '▫️'} ${nickOf(w)}: ${n}`).join('   '));
    if (table.length > 1 && table[0][1] === table[1][1]) host('tie'); else host('win', { who: nickOf(table[0][0]) });
  }
  endQuiz();
}

// ------------------------------------------------------------------ такт
function step() {
  clearTimeout(timer);
  if (!running) return;
  let wait = 1000;
  if (onDesk() && L && !world.stale()) {
    const now = Date.now(), r = leadRec();
    if (r.id !== me && (!r.id || Math.abs(now - r.t) > LEASE)) claim();
    if (leading()) {
      beat();
      if (prefs.st !== 'off') {
        for (const x of talk.step(now)) deliver(x);
        if (quiz) runQuiz(now); else banter(now);
        farewell(now);
      }
      if (ui || talk.size || quiz) wait = 250;
    }
    ui?.typing();
  }
  timer = setTimeout(step, wait);
}

// ------------------------------------------------------------------ что замечают собеседники
const ACH = { smoke: 'smoke', caramel: 'caramel', hydra: 'hydra', hacker: 'hack', sudo: 'sudo', oc_fail: 'oc_fail', oc_ok: 'oc_ok', saver: 'saver' };
// у этих достижений есть своё событие, вторая реакция на то же самое ни к чему
const DOUBLE = new Set(['fix1', 'shift2', 'daily', 'shop', 'feed', 'pet', 'wake', 'bsod', 'bios', 'shutdown', 'guestbook', 'artist', 'dj', 'hall', 'diary', 'radar', 'mail', 'arcade', 'hwinfo', 'passport', 'night', 'boot', 'forum', 'surfer', 'oracle', 'trash', 'ny_eve']);
const PET = { feed: 'feed', pet: 'petpet', wake: 'wake', guestbook: 'guestbook', record: 'record', paint: 'paint' };
let offs = [];
function listen() {
  const on = (ev, fn) => offs.push(bus.on(ev, fn));
  const grew = (now, fn) => { let was = now(); return () => { const n = now(), up = n > was; was = n; if (up && leading()) fn(); }; };
  let look = { ...settings }, playing = false, power = null, rich = coins(), stained = false, mon = document.body.classList.contains('mon-on'), way = '';
  on('wm:open', w => { if (w.app.id === 'icq') return; if (L?.EVENTS['open:' + w.app.id]) fire('open:' + w.app.id); if (openWindows().length >= 7) fire('windows'); });
  on('ach', id => { if (!id) return; if (ACH[id]) fire(ACH[id]); else if (!DOUBLE.has(id)) fire('ach'); });
  on('repairs', () => fire('repair')); on('repairs2', () => fire('repair2')); on('seasonal', () => fire('repair')); on('builds', () => fire('build')); on('daily', () => fire('daily'));
  on('shop', grew(() => ownedItems().length, () => fire('buy')));
  on('coins', n => { if (n >= 500 && rich < 500 && leading()) fire('rich'); rich = n; });
  on('pet:event', e => { if (e?.nick === live.nick && PET[e.type] && leading()) fire(PET[e.type]); });
  on('pet:file', f => { if (f?.ok) fire('file'); });
  on('settings', s => {
    const was = look; look = { ...s };
    if (!leading()) return;
    if (s.theme !== was.theme && s.theme !== 'auto') fire(s.theme === 'dark' ? 'dark' : 'light');
    else if (s.wallpaper !== was.wallpaper) fire('wall');
    else if (s.crt && !was.crt) fire('crt');
    else if (s.rgb && !was.rgb) fire('rgb');
  });
  on('muted', m => { if (m) fire('mute'); });
  on('amp:state', s => { const p = !!s?.playing; if (p && !playing) fire(s.kind === 'radio' ? 'radio' : 'music'); playing = p; });
  on('studio:floppy', v => { if (v) fire('orchestra'); });
  on('os:kick', () => fire('kick'));
  on('crt:stain', v => { if (v && !stained) fire('stain'); stained = !!v; });
  on('crt:degauss', () => fire('degauss'));
  on('saver:launch', () => fire('saver'));
  on('trophies', grew(() => trophies().length, () => fire('trophy')));
  on('deskfiles', grew(() => deskFiles().length, () => fire('doc')));
  on('disk:saved', () => fire('floppy')); on('disk:read', () => fire('insert'));
  on('drop:poster', p => { if (p) fire('poster'); });
  on('cat:leave', () => fire('catleave'));
  on('sense:power', s => { const ac = s?.state === 'ac'; if (power !== null && ac !== power) fire(ac ? 'plugged' : 'battery'); power = ac; });
  // синий экран, BIOS, выключение и перезагрузку видно по сцене; монитор на столе — по классу страницы
  const mo = new MutationObserver(() => {
    const m = document.body.classList.contains('mon-on'), st = document.body.dataset.stage;
    if (m && !mon) fire('monitor');
    mon = m;
    if (st === 'bsod' && way !== 'bsod') { way = 'bsod'; fire('bsod'); }          // скажут, когда экран вернётся
    else if (st === 'shutdown') way = 'shutdown';
    else if (st === 'bios') way = way === 'bsod' ? way : 'bios';
    else if (st === 'post' && !way) way = 'reboot';
    else if (st === 'desktop' && way) { const w = way; way = ''; if (w !== 'bsod') later(() => fire(w), 900); }
  });
  mo.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-stage'] });
  const mine = () => { if (running && onDesk() && !leading()) claim(); };
  const seenTab = () => { if (document.hidden) return; if (document.hasFocus()) mine(); step(); };
  const stored = e => {
    if (!e.key?.startsWith('zos:icq:') || !L) return;
    const k = e.key.slice(8);
    if (k === 'room') ui?.sync(ROOM); else if (k === 'pm') ui?.sync(ui.chat);
    else if (k === 'new') { paintTray(); ui?.badges(); }
    else if (k === 'me') { const on0 = prefs.on; prefs = readPrefs(); if (on0 && !prefs.on) return quit(true); paintTray(); ui?.status(); refreshSettings(); }
  };
  addEventListener('pointerdown', mine, { capture: true, passive: true });
  addEventListener('keydown', mine, { capture: true, passive: true });
  addEventListener('focus', mine);
  addEventListener('pagehide', resign);
  addEventListener('storage', stored);
  document.addEventListener('visibilitychange', seenTab);
  offs.push(() => mo.disconnect(), () => { removeEventListener('pointerdown', mine, { capture: true }); removeEventListener('keydown', mine, { capture: true }); removeEventListener('focus', mine); removeEventListener('pagehide', resign); removeEventListener('storage', stored); document.removeEventListener('visibilitychange', seenTab); });
}

// ------------------------------------------------------------------ установить, запустить, выйти
let launch = 0;
async function start() {
  if (running) return;
  running = true;
  const my = ++launch;
  await load();
  if (!running || my !== launch) return;              // пока качались тексты, успели выйти, а то и запустить заново
  seen = cleanSeen(store.get('icq:seen', {}));
  const gone = Date.now() - leadRec().t, known0 = leadRec().t > 0;
  // соседнее окно уже ведёт — не вырываем: возьмём своё, когда гость здесь что-нибудь тронет
  if (document.hasFocus() || Math.abs(gone) > LEASE || !leadRec().id) claim();
  nextAt = Date.now() + 1200;
  tray = h('button', { class: 'iq-tray', type: 'button', onclick: () => { const first = Object.keys(unread()).find(k => k !== ROOM); open('icq', first ? { chat: first } : {}); } }, flower('on'), h('i', { class: 'iq-env', html: MAIL }), h('b', { hidden: true }));
  offs.push(addTray(tray));
  listen(); paintTray(); step(); refreshSettings();
  if (!leading()) return;
  const hr = new Date().getHours();
  if (known0 && gone > 10 * 3600e3) later(() => fire('back'), 4000);
  else if (known0 && hr < 5) later(() => { const r = store.get('icq:knock', null); if (!(r?.d === dayKey(new Date()) && r.ids?.includes('night'))) fire('night'); }, 6000);
}
function quit(quiet) {
  resign();
  running = false;
  clearTimeout(timer);
  offs.forEach(f => f()); offs = []; tray = null; quiz = null;
  for (const c of talk.chats.keys()) talk.drop(c);
  guests.clear(); quick.clear(); asked.clear();
  for (const w of openWindows()) if (w.app.id === 'icq') close(w);
  if (!quiet) { prefs = { ...prefs, on: false }; store.set('icq:me', prefs); }
  refreshSettings();
}
function paintTray() {
  if (!tray) return;
  const n = letters(), fl = tray.querySelector('.iq-fl'), b = tray.querySelector('b');
  fl.dataset.st = prefs.st;
  tray.classList.toggle('blink', n > 0 && prefs.st !== 'dnd');
  b.hidden = !n; b.textContent = n > 9 ? '9+' : n;
  tray.title = n ? `Железо-Аська. Непрочитанных: ${n}` : 'Железо-Аська'; tray.setAttribute('aria-label', tray.title);
}
function wipe() {
  for (const k of ['icq:room', 'icq:pm', 'icq:new']) store.set(k, k === 'icq:room' ? [] : {});
  paintTray(); ui?.sync(ui.chat, true); ui?.badges();
}
export function init() {
  onSettings(() => (prefs.on ? fieldset('🌼 Железо-Аська (симуляция)',
    toggleRow('Звук «о-оу»', () => prefs.snd, v => { setPrefs({ snd: v }); if (v) ohoh(true); }),
    toggleRow('Всплывающие сообщения', () => prefs.pop, v => setPrefs({ pop: v })),
    toggleRow('Не беспокоить', () => prefs.st === 'dnd', v => setPrefs({ st: v ? 'dnd' : 'on' })),
    buttonRow(['🧽 Стереть переписку', wipe], ['🚪 Выйти из Аськи', () => quit(), 'var(--peach)'])) : null));
  // правая кнопка по цветку в трее
  bus.on('ui:traymenu', ({ target, add }) => {
    if (!tray?.contains(target)) return;
    add('🌼 Открыть Аську', () => tray?.click());
    add(prefs.st === 'dnd' ? '🔔 Снова в сети' : '🔕 Не беспокоить', () => { setPrefs({ st: prefs.st === 'dnd' ? 'on' : 'dnd' }); refreshSettings(); });
    add(prefs.snd ? '🔇 Выключить «о-оу»' : '🔊 Включить «о-оу»', () => { setPrefs({ snd: !prefs.snd }); refreshSettings(); });
    add('🚪 Выйти из Аськи', () => { quit(); toast({ icon: '🌼', title: 'Аська закрыта', text: 'Больше не пишет и не окает. Вернуть её можно значком на рабочем столе.' }); });
  });
  bus.on('reset', () => { if (running) { quit(true); } prefs = { ...FIRST }; seen = {}; knockAt = -Infinity; refreshSettings(); });
  if (prefs.on) start().catch(e => { running = false; console.warn('icq: не загрузилась', e); });
}

// ------------------------------------------------------------------ окно
const ST = { on: 'В сети', dnd: 'Не беспокоить', off: 'Не в сети' }, SIGN = { o: ['on', 'в сети'], a: ['away', 'отошёл'], d: ['dnd', 'не беспокоить'], '.': ['off', 'не в сети'] };
const hhmm = t => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const COLORS = 9;
const painted = text => split(text).map(x => (typeof x === 'string' ? x : smile(x.smile, x.code)));
const uin = nick => { const n = 100000 + hash('uin' + nick) % 900000; return `${String(n).slice(0, 3)}-${String(n).slice(3)}`; };

registerApp({
  id: 'icq', title: 'Железо-Аська', icon: '🌼', w: 860, h: 590, color: 'lemon', noExplore: true,
  render(body, win, args) {
    const root = h('div', { class: 'iq' }, h('p', { class: 'iq-wait' }, 'Дозваниваюсь… пи-и-у-у-кх-х…'));
    body.append(root);
    body.classList.add('iq-body');                             // по её ширине окно складывается в одну колонку. Не :has() — его не знает Firefox до 121
    for (const [el, cls] of [[win.el.querySelector('.win-ico'), 'logo'], [win.tbtn.firstElementChild, 'logo']]) el?.replaceChildren(flower('logo', cls));
    let gone = false, view = null, want = args?.chat;
    (async () => {
      prefs = readPrefs();                                     // её могли запустить в соседнем окне, пока это было открыто
      const first = !prefs.on;
      if (first) { prefs.on = true; store.set('icq:me', prefs); }
      if (!running) await start(); else await load();
      if (gone) return;
      claim();
      if (first) { prehistory(); knock('start', Date.now()); }
      view = mount(root, win);
      view.go(known.has(want) ? want : ROOM, !!want);
      refreshSettings(); step();
    })().catch(e => { running = false; console.error('icq', e); root.replaceChildren(h('p', { class: 'iq-wait' }, 'Не дозвонился: линия занята. Закрой окно и попробуй ещё раз.')); });
    return { cleanup() { gone = true; view?.close(); }, onArgs(a) { want = a?.chat; if (view && known.has(want)) view.go(want, true); } };
  },
});
addIcon({ app: 'icq', label: 'Железо­Аська', icon: '🌼', c: 'mint', after: 'mail' });

function mount(root, win) {
  const el = {};
  const btn = (cls, label, title, fn) => h('button', { class: cls, type: 'button', title, 'aria-label': title, onclick: fn }, label);
  // ---------------------------------------------------------------- слева: я и контакты
  el.mefl = flower(prefs.st, 'big'); el.nick = h('b'); el.uin = h('small');
  el.st = h('select', { class: 'iq-st', 'aria-label': 'Мой статус', onchange: e => { setPrefs({ st: e.target.value }); tick(); } }, Object.entries(ST).map(([v, t]) => h('option', { value: v }, t)));
  el.coins = h('span', { class: 'iq-purse', title: 'Викторина платит не больше 30 шайб в сутки' });
  el.list = h('div', { class: 'iq-list', role: 'list', 'aria-label': 'Контакты' });
  const side = h('aside', { class: 'iq-side' }, h('div', { class: 'iq-me' }, el.mefl, h('div', {}, el.nick, el.uin), el.st),
    h('p', { class: 'iq-sim' }, h('b', {}, 'Симуляция: '), 'собеседники живут в твоём браузере'), el.list, h('div', { class: 'iq-foot' }, el.coins,
      el.snd = btn('iq-tg', '🔔', 'Звук «о-оу»', () => { setPrefs({ snd: !prefs.snd }); if (prefs.snd) ohoh(true); })));
  // ---------------------------------------------------------------- справа: разговор
  el.face = h('span', { class: 'iq-face' }); el.title = h('b'); el.sub = h('small'); el.np = h('small', { class: 'iq-np' });
  el.pause = btn('iq-tg', '⏸', 'Пусть помолчат', () => { setPrefs({ pause: !prefs.pause }); nextAt = Date.now() + 600; });
  el.log = h('div', { class: 'iq-log', role: 'log', 'aria-live': 'polite', tabindex: '0', 'aria-label': 'Разговор' });
  el.down = btn('iq-down', '↓ новое', 'К последним сообщениям', () => stick(true)); el.down.hidden = true;
  el.typing = h('div', { class: 'iq-typing', 'aria-hidden': 'true' });
  el.quick = h('div', { class: 'iq-quick', role: 'group', 'aria-label': 'Быстрые ответы' });
  el.input = h('input', { class: 'iq-in', type: 'text', maxlength: '300', autocomplete: 'off', enterkeyhint: 'send', 'aria-label': 'Сообщение' });
  el.smiles = h('div', { class: 'iq-pick', hidden: true, role: 'group', 'aria-label': 'Смайлы' }, SMILES.map(([id, codes, name]) => h('button', { type: 'button', title: `${name} ${codes[0]}`, 'aria-label': name, html: smileSVG(id), onclick: () => insert(codes[0]) })));
  const form = h('form', { class: 'iq-form', onsubmit: e => { e.preventDefault(); if (say(api.chat, el.input.value)) { el.input.value = ''; hist = -1; el.smiles.hidden = true; stick(true); } } },
    h('button', { class: 'iq-smb', type: 'button', title: 'Смайлы', 'aria-label': 'Смайлы', html: smileSVG('smile'), onclick: () => { el.smiles.hidden = !el.smiles.hidden; } }), el.input,
    h('button', { class: 'btn iq-send', type: 'submit', style: { '--c': 'var(--mint)' } }, h('span', {}, 'Отправить'), h('i', { 'aria-hidden': 'true' }, '➤')));
  const main = h('section', { class: 'iq-main' }, h('header', { class: 'iq-head' }, btn('iq-back', '‹', 'К списку контактов', () => { root.dataset.pane = 'list'; }), el.face, h('div', { class: 'iq-who' }, el.title, el.sub, el.np), el.pause),
    h('div', { class: 'iq-wrap' }, el.log, el.down), el.typing, el.quick, h('div', { class: 'iq-bottom' }, el.smiles, form));
  root.replaceChildren(side, main);
  root.dataset.pane = 'chat';

  function insert(code) {
    const i = el.input, a = i.selectionStart ?? i.value.length, b = i.selectionEnd ?? a, pad = a && i.value[a - 1] !== ' ' ? ' ' : '';
    i.value = (i.value.slice(0, a) + pad + code + ' ' + i.value.slice(b)).slice(0, 300);
    i.focus(); const p = Math.min(300, a + pad.length + code.length + 1); i.setSelectionRange(p, p); clack();
  }
  // стрелка вверх возвращает сказанное, как в терминале
  let hist = -1;
  el.input.addEventListener('keydown', e => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    const mine = rowsOf(api.chat).filter(r => r.w === 'me').map(r => r.x).reverse();
    hist = clamp(hist + (e.key === 'ArrowUp' ? 1 : -1), -1, mine.length - 1);
    el.input.value = hist < 0 ? '' : mine[hist]; e.preventDefault();
  });

  // ---------------------------------------------------------------- строки
  let last = 0, lastDay = '', freshRow = true;
  const atEnd = () => el.log.scrollHeight - el.log.scrollTop - el.log.clientHeight < 60;
  const stick = force => { if (force || !el.down.hidden) { el.log.scrollTop = el.log.scrollHeight; el.down.hidden = true; } };
  el.log.addEventListener('scroll', () => { if (atEnd()) el.down.hidden = true; }, { passive: true });
  function rowEl(r) {
    const mineRow = r.w === 'me', act = r.x.startsWith('/me '), nick = mineRow ? r.n || nickOf('me') : nickOf(r.w), time = h('time', {}, hhmm(r.t));
    if (r.w === 'sys') return h('p', { class: 'iq-row sys' }, time, h('span', {}, painted(r.x)));
    const c = { class: 'iq-nk', 'data-c': mineRow ? 'me' : String(hash(r.w) % COLORS) };
    const name = mineRow || api.chat !== ROOM ? h('b', c, nick) : h('button', { ...c, type: 'button', title: 'Обратиться', onclick: () => { insert(nick + ','); } }, nick);
    const hl = !mineRow && api.chat === ROOM && callsMe(r.x);
    return h('p', { class: `iq-row${mineRow ? ' mine' : ''}${act ? ' act' : ''}${hl ? ' hl' : ''}` }, time, act ? '* ' : null, name, act ? ' ' : ': ', h('span', {}, painted(act ? r.x.slice(4) : r.x)));
  }
  function put(r) {
    const day = dayKey(new Date(r.t));
    if (day !== lastDay) { lastDay = day; if (day !== dayKey(new Date()) || last) el.log.append(h('p', { class: 'iq-day' }, new Date(r.t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }))); }
    const e = rowEl(r);
    if (freshRow && !reducedMotion()) e.classList.add('in');
    el.log.append(e); last = r.i;
    while (el.log.childElementCount > ROOM_MAX + 20) el.log.firstElementChild.remove();
  }
  function add(rows) {
    if (!rows.length) return;
    const end = atEnd();
    rows.forEach(put);
    if (end) el.log.scrollTop = el.log.scrollHeight; else el.down.hidden = false;
  }
  function redraw() {
    last = 0; lastDay = ''; freshRow = false;
    el.log.replaceChildren();
    const rows = rowsOf(api.chat);
    if (!rows.length) el.log.append(h('p', { class: 'iq-none' }, api.chat === ROOM ? 'Пока тихо. Слышно кулер.' : byId.get(api.chat).about));
    add(rows); freshRow = true; stick(true);
  }

  // ---------------------------------------------------------------- список и шапка
  const openG = {};
  let sig = '';
  function contacts() {
    const st = L.CONTACTS.map(c => ({ c, ...stateOf(c.id) })), here = st.filter(x => x.s !== '.').length, nowSig = st.map(x => x.s + x.text).join() + here;
    if (nowSig !== sig) {
      sig = nowSig;
      const top = el.list.scrollTop, focus = document.activeElement?.closest?.('.iq-c')?.dataset.chat;
      const rank = { o: 0, a: 1, d: 2, '.': 3 };
      const line = (id, icon, name, sub, s) => h('button', { class: 'iq-c', type: 'button', role: 'listitem', 'data-chat': id, 'data-s': s, title: id === ROOM ? 'Общая комната' : `${name} · № ${byId.get(id).no} · ${SIGN[s][1]}`, onclick: () => api.go(id, true) },
        id === ROOM ? h('i', { class: 'iq-hash' }, '#') : flower(SIGN[s][0]), h('span', { class: 'iq-av' }, icon), h('span', { class: 'iq-nm' }, h('b', {}, name), h('small', {}, sub)), h('em', { hidden: true }));
      const groups = L.GROUPS.map(([g, name]) => {
        const list = st.filter(x => x.c.grp === g).sort((a, b) => rank[a.s] - rank[b.s] || a.c.nick.localeCompare(b.c.nick));
        const d = h('details', { class: 'iq-g', open: openG[g] !== false, ontoggle: e => { openG[g] = e.target.open; } }, h('summary', {}, name, h('span', {}, `${list.filter(x => x.s !== '.').length}/${list.length}`)),
          list.map(x => line(x.c.id, x.c.av, x.c.nick, x.s === '.' ? 'не в сети' : x.text, x.s)));
        return d;
      });
      el.list.replaceChildren(line(ROOM, '🔩', '#zhelezo', `в комнате: ${here + 1}`, 'o'), ...groups);
      el.list.scrollTop = top;
      if (focus) el.list.querySelector(`[data-chat="${focus}"]`)?.focus({ preventScroll: true });
      badges();
    }
    head();
  }
  function head() {
    const room = api.chat === ROOM;
    el.pause.hidden = !room;
    if (room) { el.face.textContent = '🔩'; el.title.textContent = '#zhelezo'; el.sub.textContent = prefs.st === 'off' ? 'ты не в сети' : 'курилка железячников · !помощь'; el.np.textContent = ''; }
    else {
      const c = byId.get(api.chat), s = stateOf(c.id);
      el.face.textContent = c.av; el.title.textContent = c.nick; el.sub.textContent = `№ ${c.no} · ${SIGN[s.s][1]}${s.s === '.' ? '' : ` · ${s.text}`}`;
      el.np.textContent = s.np && s.s !== '.' ? `♪ ${s.np}` : '';
    }
    for (const b of el.list.querySelectorAll('.iq-c')) { const on = b.dataset.chat === api.chat; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }
  }
  function badges() {
    const n = unread();
    for (const b of el.list.querySelectorAll('.iq-c')) { const k = n[b.dataset.chat] || 0, e = b.lastElementChild; e.hidden = !k; e.textContent = k > 99 ? '99+' : k; b.classList.toggle('news', !!k); }
    const all = letters();
    win.setTitle(all ? `Железо-Аська (${all})` : 'Железо-Аська');
  }
  function status() {
    el.mefl.dataset.st = prefs.st; el.st.value = prefs.st;
    el.nick.textContent = nickOf('me'); el.uin.textContent = `№ ${uin(nickOf('me'))}`;
    el.snd.classList.toggle('off', !prefs.snd); el.snd.textContent = prefs.snd ? '🔔' : '🔕'; el.snd.setAttribute('aria-pressed', String(prefs.snd));
    el.pause.textContent = prefs.pause ? '▶' : '⏸'; el.pause.title = prefs.pause ? 'Пусть говорят' : 'Пусть помолчат'; el.pause.setAttribute('aria-label', el.pause.title);
    el.input.placeholder = prefs.st === 'off' ? 'Ты не в сети. Напишешь — вернёшься' : api.chat === ROOM ? 'Сказать в комнату…' : 'Написать…';
    head();
  }
  function quickRow() {
    const q = quick.get(api.chat), mine = L.QUICK_OWN[api.chat] || [];
    const list = quiz && api.chat === ROOM ? ['!стоп'] : q ? q.map(x => x[0]) : api.chat === ROOM ? L.QUICK_ROOM : [...mine, ...L.QUICK].slice(0, 5);
    el.quick.replaceChildren(...list.map(t => h('button', { type: 'button', class: q ? 'hot' : '', onclick: () => { say(api.chat, t); stick(true); quickRow(); } }, t)));
  }
  let dots = '';
  const api = {
    chat: ROOM,
    visible: () => !win.minimized && !document.hidden && (root.dataset.pane === 'chat' || !narrow()),
    // kept === false: строка в хранилище не поместилась. Показываем её всё равно, но номер не считаем: следующая займёт его же
    added(chat, r, kept) { if (chat === api.chat) { const was = last; el.log.querySelector('.iq-none')?.remove(); if (kept === false || r.i === last + 1 || !last) add([r]); else api.sync(chat); if (kept === false) last = was; if (api.visible()) readChat(chat); } },
    sync(chat, force) {                                       // строки пришли из другого окна или всё стёрли
      if (chat !== api.chat) return;
      const rows = rowsOf(chat), more = rows.filter(r => r.i > last);
      if (force || !rows.length || rows[rows.length - 1].i < last || (more.length && more[0].i !== last + 1)) redraw(); else { if (more.length) el.log.querySelector('.iq-none')?.remove(); add(more); }
      if (api.visible()) readChat(chat);
    },
    contacts, badges, status, quick: quickRow,
    coins() { const d = store.get('icq:day', null), won = d?.d === dayKey(new Date()) ? Math.min(DAY_CAP, +d.won || 0) : 0; el.coins.textContent = `🏆 ${won}/${DAY_CAP} · 💰 ${num(coins())}`; },
    typing() {
      const who = leading() && !quiz ? talk.typing(api.chat, Date.now()) : null, t = who ? `${nickOf(who)} печатает` : '';
      if (t !== dots) { dots = t; el.typing.textContent = t; el.typing.classList.toggle('on', !!t); }
      if (api.visible() && unread()[api.chat]) readChat(api.chat);
    },
    go(chat, pane) {
      const was = api.chat;
      api.chat = chat;
      if (pane) root.dataset.pane = 'chat';
      idleLeft = 3; el.smiles.hidden = true; hist = -1; dots = ''; el.typing.textContent = ''; el.typing.classList.remove('on');
      redraw(); status(); quickRow(); badges();
      if (api.visible()) readChat(chat);
      if (chat !== was) tick();
      if (!isTouch()) el.input.focus({ preventScroll: true });
      // в пустой личке собеседник здоровается сам
      if (chat !== ROOM && !rowsOf(chat).length && !talk.busy(chat) && prefs.st !== 'off' && claim()) talk.put(chat, lines([[chat, byId.get(chat).hi[pickFresh('hi:' + chat, byId.get(chat).hi.length)]]]), { now: Date.now(), first: 500 });
    },
    close() { clearInterval(every); off.forEach(f => f()); ui = null; idleLeft = 3; nextAt = Date.now() + 3 * 60000; },
  };
  const narrow = () => root.clientWidth <= 600;
  const every = setInterval(() => { if (!document.hidden && !win.minimized) contacts(); }, 20000);
  const off = [bus.on('coins', () => api.coins()), bus.on('snap', () => { if (el.nick.textContent !== nickOf('me')) status(); })];
  ui = api;
  nextAt = Date.now() + 1500; idleLeft = 3;
  contacts(); status(); api.coins();
  return api;
}
