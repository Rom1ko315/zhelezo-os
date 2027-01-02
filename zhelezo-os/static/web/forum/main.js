// Форум железячников. Страница живёт в браузере: читает прогресс гостя из того же хранилища, что и ЖелезоOS,
// и хранит там же его собственные темы. Эти темы на сервер не уходят, и никто другой их не видит.
// Единственное, что отправляется на сервер, — голос в опросе: код опроса и номер варианта (см. «общие опросы» ниже).
import { USERS, SECTIONS, HELP } from './threads.js';
// 1.3: форум реагирует на гостя. Всё новое лежит в gossip.js; разметку для него страница достраивает сама,
// потому что index.html мог остаться в кеше старым.
import { USERS2, STATUS, INNER_FROM, GOSSIP, INNER, HELP2, NEED2, DEFAULT_TEXT2, BOARD2, CSS } from './gossip.js';
// сезонное (Новый год): включается само, по дате
import { nySeason, NY_MARQUEE, NY_GOSSIP, HELP_NY, DEFAULT_TEXT_NY } from './season.js';
// 1.4: квест «Наследство принца»: его середина проходит здесь
import { PRINCE_GOSSIP, CERT, PRINCE_NEED, HELP_PRINCE, DEFAULT_TEXT_PRINCE } from './prince.js';
// 1.5: общие опросы. Единственное на форуме, что уходит на сервер: код опроса и номер варианта
import { POLLS, POLL_CSS } from './polls.js';
// 1.6: сборка под заказ на Верстаке: темы, подсказки и пункт доски
import { USERS_LAVKA, lavkaTopic } from './lavka.js';
// ноутбуки на Верстаке: темы о закрытых случаях
import { LAPTOP_TALK, USERS_LAPTOP } from './laptops.js';
import { USERS3, BUILD_GOSSIP, NEED_BUILD, HELP_BUILD, DEFAULT_TEXT_BUILD, BOARD_BUILD, BUILD_TOTAL, CSS_BUILD } from './builds.js';

import '../../js/world-boot.js';
const get = (k, d) => { try { const v = localStorage.getItem('zos:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const set = (k, v) => globalThis.zosWorld.set(k, v);       // хранитель мира: чужому поколению не пишет
const arr = k => { const v = get(k, []); return Array.isArray(v) ? v : []; };
const count = (k, ids) => ids.filter(id => arr(k).includes(id)).length;
const $ = id => document.getElementById(id);
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
const plural = (n, f) => { const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? f[2] : b > 1 && b < 5 ? f[1] : b === 1 ? f[0] : f[2]; };

const RANKS = ['Стажёр с отвёрткой', 'Ранг E · Друг розетки', 'Ранг C · Укротитель наклеек', 'Ранг B · Ювелир сокета',
  'Ранг A · Заклинатель бочонков', 'Ранг S · Повелитель флюса', 'Ранг S+ · Божество паяльника'];
const ORDERS = ['power', 'film', 'socket', 'caps', 'brick', 'gpu'];
const NEED = { power: 0, film: 0, socket: 2, caps: 2, brick: 4, gpu: 4 };      // сколько заказов надо закрыть, чтобы открылся этот
const repairs = () => count('repairs', ORDERS);
const nick = () => String(get('nick', 'Гость')).slice(0, 40);
// вторая смена Верстака: свой список заказов и свой ключ хранилища
const SHIFT = ['tea', 'ram', 'fans', 'standoff', 'drill'];
const PAWS = ['amp', 'paste', 'psu', 'laser'];
const shift = () => count('repairs2', SHIFT);
const allOpen = () => get('doors', null)?.on === true;
const shiftOpen = () => repairs() >= 2 || allOpen();
const WHO = { ...USERS, ...USERS2, ...USERS3, ...USERS_LAVKA, ...USERS_LAPTOP };
const ALL_HELP = [...HELP, HELP2, HELP_NY, HELP_PRINCE, HELP_BUILD];
const prince = () => Math.max(0, Math.floor(+get('prince', 0) || 0));
// «вторая смена» в списке «где застрял» видна только тем, кого в неё пустили, сезонный заказ — только в сезон,
// а принц — тем, кому он уже написал
const helpNow = () => [...HELP, ...(shiftOpen() ? [HELP2] : []), ...(nySeason() ? [HELP_NY] : []),
  ...(prince() || arr('mailSent').includes('spam_prince') ? [HELP_PRINCE] : []), HELP_BUILD];
const builds = () => arr('builds').filter(id => id in NEED_BUILD).length;
const tx = s => String(s).split('{me}').join(nick());

// что у гостя уже есть — чтобы тема сама закрывалась, когда он справился
const DONE = {
  paws: id => arr('paws').includes(id),
  bolt: id => (id === 'final' ? !!get('questSeen', false) : arr('quest').includes(id)),
  keys: id => (id === 'flash' ? !!get('flashed', false) : arr('hexkeys').includes(id)),
  work: id => arr('repairs').includes(id),
  work2: id => arr('repairs2').includes(id),
  season: id => arr('seasonal').includes(id),
  prince: id => prince() >= (PRINCE_NEED[id] || 9),
  build: id => arr('builds').includes(id),
};

// статус на форуме: сколько больших дел с доски квестов закрыто
const deeds = () => [count('paws', PAWS) >= PAWS.length, !!get('questSeen', false), !!get('flashed', false), repairs() >= ORDERS.length, shift() >= SHIFT.length].filter(Boolean).length;
const status = () => Math.min(STATUS.length - 1, deeds());
const progress = () => ({
  rep: id => ORDERS.includes(id) && arr('repairs').includes(id), night: id => SHIFT.includes(id) && arr('repairs2').includes(id),
  reps: repairs(), nights: shift(), paws: count('paws', PAWS) >= PAWS.length, bolt: !!get('questSeen', false), flash: !!get('flashed', false), status: status(),
  season: nySeason(), extra: (k, id) => arr(k).includes(id), fix: id => arr('fixes').includes(id), num: k => +get(k, 0) || 0,
});

// ------------------------------------------------------------------ посты и темы
function postEl(who, text) {
  const me = who === 'me';
  const [av, name, rank, posts, sig] = me ? ['🙂', nick(), STATUS[status()], String(myPosts()), repairs() ? '🧰 ' + RANKS[Math.min(RANKS.length - 1, repairs())] : ''] : WHO[who];
  const info = el('div');
  const b = el('b', who === 'senpai' ? 'mod' : me ? 'me' : '', name);
  info.append(b);
  if (rank) info.append(el('i', '', rank));
  info.append(document.createTextNode('Сообщений: ' + posts));
  const pa = el('div', 'pa'); pa.append(el('div', 'av', av), info);
  const pb = el('div', 'pb');
  for (const part of String(text).split('\n\n')) pb.append(el('p', '', part));
  if (sig) pb.append(el('div', 'sig', sig));
  const post = el('div', 'post' + (me ? ' mine' : '')); post.append(pa, pb);
  return post;
}

function threadEl({ ic, title, sub, by, replies, cls = '' }) {
  const d = el('details', 'thread ' + cls);
  const s = el('summary');
  const tt = el('span', 'tt'); tt.append(el('b', '', title), el('small', '', sub));
  const rc = el('span', 'rc'); rc.append(el('b', '', String(replies)), document.createTextNode(plural(replies, ['ответ', 'ответа', 'ответов'])));
  s.append(el('span', 'ti', ic), tt, el('span', 'au', by), rc);
  d.append(s);
  return d;
}

function renderSections() {
  const root = $('sections');
  root.replaceChildren(...SECTIONS.map(sec => {
    const box = el('section', 'cat');
    box.append(el('h2', '', sec.title));
    for (const t of sec.threads) {
      const d = threadEl({ ic: t.ic, title: t.title, sub: t.sub, by: USERS[t.posts[0][0]][1], replies: t.posts.length - 1 });
      // посты достраиваются при первом раскрытии: тем много, а читают по одной
      d.addEventListener('toggle', () => { if (d.open && d.childElementCount === 1) d.append(...t.posts.map(([who, text]) => postEl(who, text))); });
      box.append(d);
    }
    return box;
  }));
}

// ------------------------------------------------------------------ 1.3: темы о госте и закрытый раздел
// Темы появляются сами, когда гость что-то починил или прошёл. Непрочитанные помечены; что прочитано, помнит браузер.
const openG = new Set();
let sigG = '';
function section(id, cls, after) {
  let box = $(id);
  if (!box) {
    const anchor = $('sections');
    if (!anchor) return null;
    box = el('section', 'cat ' + cls); box.id = id;
    after ? anchor.after(box) : anchor.before(box);
  }
  return box;
}
// квест принца: модератор подписывает справку тому, у кого на доске закрыто хотя бы одно дело
function certBar() {
  const acts = el('div', 'acts');
  if (prince() >= 2) { acts.append(el('span', 'note', CERT.done)); return acts; }
  const b = el('button', '', CERT.label), note = el('span', 'note', '');
  b.type = 'button';
  b.addEventListener('click', () => {
    if (status() < 1) { note.textContent = CERT.deny; return; }
    if (prince() === 1) set('prince', 2);
    renderGossip(true);
  });
  acts.append(b, note);
  return acts;
}
function gossipEl(g, head) {
  const d = threadEl({ ic: g.ic, title: g.title, sub: g.sub, by: WHO[g.posts[0][0]][1], replies: g.posts.length - 1, cls: arr('forumSeen').includes(g.id) ? '' : 'fresh' });
  d.addEventListener('toggle', () => {
    if (!d.open) { openG.delete(g.id); return; }
    openG.add(g.id);
    if (d.childElementCount === 1) {
      d.append(...[...g.posts, ...(g.more ? g.more(progress()) : [])].map(([who, text]) => postEl(who, tx(text))));
      if (g.act === 'cert') d.append(certBar());
    }
    if (!arr('forumSeen').includes(g.id)) { set('forumSeen', [...arr('forumSeen'), g.id].slice(-80)); d.classList.remove('fresh'); head(); }
  });
  d.open = openG.has(g.id);
  return d;
}
function renderGossip(force) {
  const s = progress();
  const talk = [...lavkaTopic(get, nick()), ...PRINCE_GOSSIP, ...LAPTOP_TALK, ...BUILD_GOSSIP, ...NY_GOSSIP, ...GOSSIP].filter(g => g.when(s)), inner = INNER.filter(g => g.when(s));
  const sig = [talk.map(g => g.id).join(), inner.map(g => g.id).join(), nick(), s.status, prince()].join('|');
  if (!force && sig === sigG) return;
  sigG = sig;
  const fresh = list => list.filter(g => !arr('forumSeen').includes(g.id)).length;
  const build = (box, list, name) => {
    const h2 = el('h2');
    const head = () => { const n = fresh(list); h2.textContent = name + (n ? ` · новых: ${n}` : ''); };
    head();
    const seen = arr('forumSeen');
    // непрочитанные темы — наверху
    const order = [...list.filter(g => !seen.includes(g.id)), ...list.filter(g => seen.includes(g.id))];
    box.replaceChildren(h2, ...order.map(g => gossipEl(g, head)));
    return h2;
  };
  const g = section('gossip', 'gossip', false);
  if (g) { g.hidden = !talk.length; if (talk.length) build(g, talk, '📣 ПРО НАШУ МАСТЕРСКУЮ'); }
  const box = section('inner', 'inner', true);
  if (!box) return;
  if (s.status >= INNER_FROM) build(box, inner, '🔐 ДЛЯ СВОИХ');
  else {
    const row = el('div', 'lockrow'), text = el('div');
    text.append(el('b', '', 'Раздел закрыт. '), document.createTextNode(`Виден со статуса «${STATUS[INNER_FROM]}». Твой статус: «${STATUS[s.status]}». Статус растёт, когда закрываешь дела с доски квестов.`));
    row.append(el('span', 'ti', '🔒'), text);
    box.replaceChildren(el('h2', '', '🔐 ДЛЯ СВОИХ'), row);
  }
}

// ------------------------------------------------------------------ 1.5: общие опросы
// С бэкендом голоса настоящие и общие для всех гостей: сервер хранит только числа. Без бэкенда (автономный режим)
// опрос «карандашный»: голос лежит в браузере, видит его только сам гость, а остальные голоса — из polls.js (base).
const API = new URL('../../api/', location.href);
let pollData = null, pollMode = 'local';
const openP = new Set(), pollNote = {};
function localPolls() {
  const mine = get('pollLocal', {}) || {}, out = {}, who = String(get('nick', ''));
  // к голосам форумчан (base) прибавляется небольшая поправка, своя у каждого гостя: числа не выглядят отлитыми в бронзе
  const extra = (id, i) => { let a = 2166136261; for (const ch of `${who}:${id}:${i}`) { a ^= ch.codePointAt(0); a = Math.imul(a, 16777619); } return (a >>> 0) % 4; };
  for (const p of POLLS) { const m = Number.isInteger(mine[p.id]) ? mine[p.id] : null; out[p.id] = { counts: p.options.map((_, i) => ((p.base || [])[i] || 0) + extra(p.id, i) + (i === m)), mine: m }; }
  return out;
}
// Автономный режим (витрина без бэкенда): сервер не спрашиваем, опрос идёт «карандашом» поверх голосов форумчан.
// ЖелезоOS оставляет отметку о режиме в sessionStorage (js/api.js); на GitHub Pages бэкенда нет заведомо.
function standalone() {
  try { if (sessionStorage.getItem('zos:mode') === 'demo') return true; } catch { /* приватный режим */ }
  return /(^|\.)github\.io$/i.test(location.hostname);
}
async function loadPolls() {
  // раз выяснили, что сервера нет, больше его не дёргаем
  if ((pollMode === 'local' && pollData) || standalone()) { pollData = localPolls(); pollMode = 'local'; return renderPolls(); }
  try {
    const r = await fetch(new URL('polls', API), { cache: 'no-store' });
    // настоящий бэкенд на этот адрес 404 не отвечает (опросы он умеет с версии 1.5): значит, бэкенда нет вовсе
    if (r.status === 404) throw new Error('no backend');
    const j = r.ok ? await r.json() : null;
    if (!j || !j.polls) throw new Error('no polls');
    pollData = j.polls; pollMode = 'live';
  } catch { pollData = localPolls(); pollMode = 'local'; }
  renderPolls();
}
async function vote(p, i) {
  if (pollMode === 'live') {
    try {
      const r = await fetch(new URL('poll', API), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ poll: p.id, option: i }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.polls) { pollData = j.polls; pollNote[p.id] = ''; }
      else pollNote[p.id] = r.status === 429 ? 'Не так быстро: урна ещё качается. Попробуй через пару секунд.' : 'Голос не дошёл. Попробуй ещё раз.';
    } catch { pollNote[p.id] = 'Сервер опросов не отвечает. Попробуй позже.'; }
  } else { set('pollLocal', { ...(get('pollLocal', {}) || {}), [p.id]: i }); pollData = localPolls(); }
  renderPolls();
}
function renderPolls() {
  const box = section('polls', 'polls', true);
  if (!box || !pollData) return;
  box.replaceChildren(el('h2', '', '📊 ОПРОСЫ ФОРУМА'), ...POLLS.map(p => {
    const d0 = pollData[p.id] || {}, counts = p.options.map((_, i) => Math.max(0, +(d0.counts || [])[i] || 0)), total = counts.reduce((a, b) => a + b, 0);
    const mine = Number.isInteger(d0.mine) ? d0.mine : null;
    const d = threadEl({ ic: p.ic, title: p.title, sub: `${p.sub} · ${mine == null ? 'ты ещё не голосовал' : 'твой голос учтён'}`, by: WHO[p.by][1], replies: total });
    d.querySelector('.rc').lastChild.textContent = plural(total, ['голос', 'голоса', 'голосов']);
    d.open = openP.has(p.id);
    d.addEventListener('toggle', () => { d.open ? openP.add(p.id) : openP.delete(p.id); });
    const poll = el('div', 'poll');
    p.options.forEach((text, i) => {
      const b = el('button', 'opt' + (i === mine ? ' mine' : ''), (i === mine ? '✔ ' : '') + text); b.type = 'button';
      const track = el('i'), fill = el('b'); fill.style.width = (total ? counts[i] / total * 100 : 0) + '%'; track.append(fill);
      b.append(track, el('span', '', `${counts[i]} · ${total ? Math.round(counts[i] / total * 100) : 0}%`));
      b.addEventListener('click', () => vote(p, i));
      poll.append(b);
    });
    poll.append(el('span', 'note', pollNote[p.id] || (pollMode === 'live' ? 'Голосовать можно один раз, передумать — сколько угодно: выбери другой вариант. На сервер уходит только номер ответа.'
      : 'Автономный режим: остальные голоса оставили форумчане, а твой записан карандашом, и видишь его только ты. Передумать можно сколько угодно.')));
    d.append(postEl(p.by, p.intro), poll);
    return d;
  }));
}

// ------------------------------------------------------------------ доска квестов и шапка
function bar(id, n, total, done, label) {
  const box = $(id);
  if (!box) return;
  box.classList.toggle('done', !!done);
  box.querySelector('.prog b').style.width = Math.round(n / total * 100) + '%';
  box.querySelector('.prog span').textContent = label;
}
// пункт про вторую смену достраивается на доске, когда гостя в неё пустили
function boardShift() {
  let box = $('q-work2');
  if (!shiftOpen()) { if (box) box.hidden = true; return; }
  if (!box) {
    const prev = $('q-work');
    if (!prev) return;
    box = el('div', 'q n'); box.id = 'q-work2';
    const h3 = el('h3', '', BOARD2.title + ' '); h3.append(el('span', 'lvl', BOARD2.lvl));
    const track = el('i'); track.append(el('b'));
    const prog = el('div', 'prog'); prog.append(track, el('span'));
    box.append(h3, el('p', '', BOARD2.text), prog);
    prev.after(box);
  }
  box.hidden = false;
  const n = shift();
  bar('q-work2', n, SHIFT.length, n >= SHIFT.length, `отметок в табеле: ${n} из ${SHIFT.length}`);
}
// пункт про сборки под заказ: виден всем, стоит после Верстака (и второй смены, когда она есть)
function boardBuilds() {
  let box = $('q-builds');
  if (!box) {
    const prev = $('q-work');
    if (!prev) return;
    box = el('div', 'q bd'); box.id = 'q-builds';
    const h3 = el('h3', '', BOARD_BUILD.title + ' '); h3.append(el('span', 'lvl', BOARD_BUILD.lvl));
    const track = el('i'); track.append(el('b'));
    const prog = el('div', 'prog'); prog.append(track, el('span'));
    box.append(h3, el('p', '', BOARD_BUILD.text), prog);
    ($('q-work2') || prev).after(box);
  }
  const n = builds();
  bar('q-builds', n, BUILD_TOTAL, n >= BUILD_TOTAL, `сборок сдано: ${n} из ${BUILD_TOTAL}`);
}
// пункт про принца висит на доске у всех: только намёк, с чего начать. Тексты здесь, а не в prince.js:
// свежий main.js не должен импортировать то, чего нет в prince.js из кеша
const BOARD_PRINCE = { title: '👑 Наследство принца', lvl: 'для доверчивых',
  text: 'На барахолке объявился Принц_Дата_Центра. Предупреждение у него уже есть, а он всё пишет, и не только сюда. Его письма оседают там, куда нормальный человек не заглядывает. Я бы не отвечал. Но ты же ответишь.' };
const BOARD_MORE = 'И да: на доске висит не всё. Кое-какие дела сюда не вешают. На них натыкаются сами, а кто наткнулся, тот помалкивает. Я тоже помолчу.';
function boardPrince() {
  let box = $('q-prince');
  if (!box) {
    const board = document.querySelector('.board');
    if (!board) return;
    box = el('div', 'q pr'); box.id = 'q-prince';
    const h3 = el('h3', '', BOARD_PRINCE.title + ' '); h3.append(el('span', 'lvl', BOARD_PRINCE.lvl));
    const track = el('i'); track.append(el('b'));
    const prog = el('div', 'prog'); prog.append(track, el('span'));
    box.append(h3, el('p', '', BOARD_PRINCE.text), prog);
    board.append(box);                   // в самый конец: вторая смена встаёт сразу за Верстаком, то есть перед принцем
    // общая строчка «есть не всё»: без единого намёка, что именно и где
    board.after(el('p', 'more', BOARD_MORE));
  }
  const n = Math.min(3, prince());
  // сколько всего шагов, заранее не говорим
  bar('q-prince', n, 3, n >= 3, n ? `шагов пройдено: ${n}` : 'ещё не начато');
}
function renderBoard() {
  const r = repairs();
  $('who').textContent = nick();
  $('rank').textContent = RANKS[Math.min(RANKS.length - 1, r)];
  $('posts').textContent = String(myPosts());
  const who = document.querySelector('.who');
  if (who) {
    let st = $('status');
    if (!st) { st = el('b', 'st'); st.id = 'status'; who.append(document.createTextNode(' · статус на форуме: '), st); }
    st.textContent = STATUS[status()];
  }
  const paws = count('paws', PAWS);
  bar('q-paws', paws, 4, paws >= 4, `следов: ${paws} из 4`);
  const parts = count('quest', ['head', 'slot', 'rod', 'thread', 'washer']);
  const seen = !!get('questSeen', false);
  bar('q-bolt', parts, 5, seen, parts >= 5 && !seen ? 'собран — осталось донести до места' : `частей: ${parts} из 5`);
  const keys = count('hexkeys', ['cafe', 'dead', 'b017']);
  const flashed = !!get('flashed', false);
  bar('q-keys', keys, 3, flashed, keys >= 3 && !flashed ? 'все ключи есть — осталось прошить' : `ключей: ${keys} из 3`);
  bar('q-work', r, ORDERS.length, r >= ORDERS.length, `заказов: ${r} из ${ORDERS.length}`);
  boardShift();
  boardBuilds();
  boardPrince();
  const foot = document.querySelector('.foot p');
  if (foot && r) foot.replaceChildren(el('b', '', 'Кто сейчас на форуме:'), document.createTextNode(' 1 мастер (это ты), 0 пользователей, 4 000 000 болтиков.'));
}

// ------------------------------------------------------------------ темы гостя: «закопался, нужна подсказка»
const MAX_THREADS = 6;
const DEFAULT_TEXT = {
  paws: 'Ищу следы этого кота. Все программы перетыкал, а он как сквозь корпус провалился.',
  bolt: 'Не могу найти часть болтика. Всю систему перетряс, не помогло. Только не смейтесь.',
  keys: 'Закопался с этой прошивкой. Глаза уже краснее, чем у Красноглазика.',
  work: 'Клиент ждёт, а я сижу над заказом и не понимаю, чего от меня хотят.',
  work2: DEFAULT_TEXT2,
  season: DEFAULT_TEXT_NY,
  prince: DEFAULT_TEXT_PRINCE,
  build: DEFAULT_TEXT_BUILD,
};
const BUMPS = ['Ап. Не дошло. Можно то же самое, но для особо одарённых?', 'Ап ещё раз. Ладно, сдаюсь. Скажите уже нормально.'];
const threads = () => arr('forumThreads').filter(t => t && ALL_HELP.some(q => q.id === t.q && q.items.some(i => i[0] === t.item)));
const myPosts = () => threads().reduce((n, t) => n + 1 + Math.max(0, (t.lvl || 0) - 1), 0);
const typing = new Set(), openIds = new Set();
let lastSig = '';

function renderMine(force) {
  const list = threads();
  const sig = JSON.stringify(list) + '|' + list.map(t => +DONE[t.q](t.item)).join('') + '|' + [...typing].join(',') + '|' + nick() + repairs() + status();
  if (!force && sig === lastSig) return;
  lastSig = sig;
  const root = $('myThreads');
  root.replaceChildren(...list.slice().reverse().map(t => {
    const q = ALL_HELP.find(x => x.id === t.q), item = q.items.find(i => i[0] === t.item);
    const solved = DONE[t.q](t.item), lvl = Math.min(3, t.lvl || 0);
    const d = threadEl({ ic: solved ? '✅' : '🆘', cls: 'own', by: nick(), replies: lvl + (solved ? 1 : 0),
      title: `${solved ? '[РЕШЕНО] ' : ''}Помогите: ${q.title} — ${item[1]}`, sub: 'твоя тема · видна только тебе' });
    d.open = openIds.has(t.id);
    d.addEventListener('toggle', () => { d.open ? openIds.add(t.id) : openIds.delete(t.id); });
    d.append(postEl('me', t.text));
    for (let i = 0; i < lvl; i++) {
      if (i > 0) d.append(postEl('me', BUMPS[i - 1]));
      d.append(postEl(item[2][i][0], item[2][i][1]));
    }
    if (typing.has(t.id) && !solved && lvl < 3) {
      if (lvl > 0) d.append(postEl('me', BUMPS[lvl - 1]));
      d.append(el('div', 'typing', `✍️ ${WHO[item[2][lvl][0]][1]} печатает…`));
    }
    if (solved) d.append(postEl('senpai', lvl ? 'Вижу, справился. Тему закрываю. В следующий раз сначала поиск по форуму. Он, правда, сломан с 2009 года.'
      : 'Форум заглянул в твои карманы: это у тебя уже есть. Тема закрыта. Не благодари.'));
    const acts = el('div', 'acts');
    if (!solved && lvl < 3 && !typing.has(t.id)) {
      const up = el('button', '', '🙏 Ап! Всё ещё не понял'); up.type = 'button';
      up.addEventListener('click', () => answer(t.id));
      acts.append(up);
    } else if (!solved && lvl >= 3) acts.append(el('span', 'note', 'Яснее уже некуда. Дальше только идти и делать. Форум в тебя верит.'));
    const del = el('button', '', '🗑️ Удалить тему'); del.type = 'button';
    del.addEventListener('click', () => { set('forumThreads', threads().filter(x => x.id !== t.id)); openIds.delete(t.id); renderMine(true); renderBoard(); });
    acts.append(del);
    d.append(acts);
    return d;
  }));
}

// форумчанин «печатает», потом в теме появляется следующая по ясности подсказка
function answer(id) {
  if (typing.has(id)) return;
  typing.add(id); renderMine(true);
  setTimeout(() => {
    typing.delete(id);
    const list = threads(), t = list.find(x => x.id === id);
    if (t && !DONE[t.q](t.item)) { t.lvl = Math.min(3, (t.lvl || 0) + 1); set('forumThreads', list); }
    renderMine(true); renderBoard();
  }, 1400);
}

function fillQuests() {
  const qs = $('askQuest'), list = helpNow(), ids = list.map(q => q.id).join();
  if (qs.dataset.ids === ids) return false;
  qs.dataset.ids = ids;
  const prev = qs.value;
  qs.replaceChildren(...list.map(q => { const o = el('option', '', `${q.icon} ${q.title}`); o.value = q.id; return o; }));
  if (list.some(q => q.id === prev)) qs.value = prev;
  return true;
}
function fillItems(keep) {
  const q = helpNow().find(x => x.id === $('askQuest').value) || HELP[0];
  const sel = $('askItem'), prev = keep === true ? sel.value : '';
  sel.replaceChildren(...q.items.map(([id, name]) => {
    const o = el('option', '', name);
    o.value = id;
    const locked = !allOpen() && ((q.id === 'work' && repairs() < NEED[id]) || (q.id === 'work2' && shift() < NEED2[id]) || (q.id === 'build' && builds() < NEED_BUILD[id]));
    if (DONE[q.id](id)) o.textContent = name + ' — уже есть ✔';
    else if (locked) { o.textContent = name + ' — заказ ещё не открыт 🔒'; o.disabled = true; }
    return o;
  }));
  // при фоновом обновлении не сбиваем то, что гость уже выбрал
  const first = [...sel.options].find(o => !o.disabled && o.value === prev)
    || [...sel.options].find(o => !o.disabled && !DONE[q.id](o.value)) || [...sel.options].find(o => !o.disabled);
  if (first) sel.value = first.value;
}

function initAsk() {
  const qs = $('askQuest');
  fillQuests();
  qs.addEventListener('change', () => fillItems(false));
  fillItems(false);
  $('askForm').addEventListener('submit', e => {
    e.preventDefault();
    const q = qs.value, item = $('askItem').value;
    if (!helpNow().some(x => x.id === q && x.items.some(i => i[0] === item))) return;
    const text = $('askText').value.trim().slice(0, 300) || DEFAULT_TEXT[q];
    const id = 't' + Date.now().toString(36);
    set('forumThreads', [...threads(), { id, q, item, text, lvl: 0, t: Date.now() }].slice(-MAX_THREADS));
    $('askText').value = '';
    openIds.add(id);
    renderMine(true); renderBoard();
    if (!DONE[q](item)) answer(id);
    $('myThreads').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
}

// ------------------------------------------------------------------ кнопки «открыть программу» на доске квестов
// страница только просит; ЖелезоOS сама решает, можно ли (у неё белый список)
const inside = (() => { try { return parent !== window; } catch { return false; } })();
for (const b of document.querySelectorAll('[data-open]')) {
  b.addEventListener('click', () => {
    if (inside) parent.postMessage({ zos: 'open', app: b.dataset.open }, location.origin);
    else $('openNote').textContent = 'Форум открыт отдельно от ЖелезоOS: кнопкам некого попросить. Открой его в ЖелезоНавигаторе.';
  });
}
if (inside) $('openNote').hidden = true;

const style = document.createElement('style');
style.textContent = CSS + POLL_CSS + CSS_BUILD + '.q.pr{background:#f8e6f1} .board+.more{font-style:italic; color:#556}';
document.head.append(style);

// зимой бегущая строка поздравляет; обычный текст остаётся в разметке и возвращается после каникул
const marq = document.querySelector('.marq span'), marqText = marq ? marq.textContent : '';
function renderSeason() { if (marq) { const t = nySeason() ? NY_MARQUEE : marqText; if (marq.textContent !== t) marq.textContent = t; } }

function refresh() { renderBoard(); renderMine(false); renderGossip(false); renderSeason(); }
function recheck() { refresh(); fillQuests(); fillItems(true); }
renderSections();
initAsk();
refresh();
addEventListener('storage', recheck);
addEventListener('focus', recheck);
setInterval(refresh, 4000);
// опросы: цифры подтягиваются при входе и потом раз в минуту, пока страница на виду
loadPolls();
setInterval(() => { if (pollMode === 'live' && !document.hidden) loadPolls(); }, 60000);
