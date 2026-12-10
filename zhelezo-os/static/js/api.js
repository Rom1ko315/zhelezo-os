// Связь с сервером (SSE) и автономный режим, если бэкенда нет.
// Автономный режим — это «сервер» в браузере гостя (js/local.js): в нём сайт работает на статическом хостинге.
import { bus, store, pick } from './util.js';
import { localSnap, localHistory, localAction, localBook, localBookPost, localScores, localScorePost, localPaint, localPaintPost, localStart, localStop } from './local.js';

// wasLive: настоящий сервер отвечал хотя бы раз. Пока нет — режим demo означает «автономный», а не «связь пропала»
export const live = { snap: null, history: [], mode: 'connecting', nick: null, lastEventId: null, wasLive: false };
const HIST = 90;
let es = null, demoTimer = null, retryTimer = null, fails = 0;

function push(d) {
  live.snap = d;
  live.history.push({ t: d.t, cpu: d.cpu, mem: d.mem.total ? d.mem.used / d.mem.total * 100 : 0, rx: d.net.rx, tx: d.net.tx, temp: d.temp });
  if (live.history.length > HIST) live.history.shift();
  const evs = d.events || [];
  if (live.lastEventId != null) {
    for (const ev of evs) if (ev.id > live.lastEventId) bus.emit('pet:event', ev);
  }
  if (evs.length) live.lastEventId = Math.max(live.lastEventId ?? 0, evs[evs.length - 1].id);
  else if (live.lastEventId == null) live.lastEventId = 0;
  bus.emit('snap', d);
}

// Режим становится известен не сразу: hello() ждёт его, чтобы не стучаться на сервер, которого нет
let settle;
const settled = new Promise(r => { settle = r; });
function setMode(m) {
  if (live.mode === m) return;
  live.mode = m;
  live.lastEventId = null;      // у сервера и у автономного режима свои номера событий
  // сайты «паутины» открываются во фрейме и по этой отметке понимают, есть ли смысл спрашивать сервер
  try { sessionStorage.setItem('zos:mode', m); } catch { /* приватный режим */ }
  bus.emit('mode', m);
  settle();
}

// На GitHub Pages бэкенда нет и не будет: туда даже не стучимся
const NO_BACKEND = location.protocol === 'file:' || !window.EventSource || /(^|\.)github\.io$/i.test(location.hostname);

export function connect() {
  if (NO_BACKEND) return startDemo();
  openStream();
}

function openStream() {
  try { es = new EventSource('api/stream'); } catch { return startDemo(); }
  es.onmessage = e => {
    let d; try { d = JSON.parse(e.data); } catch { return; }
    fails = 0;
    if (live.mode !== 'live') { stopDemo(); live.wasLive = true; setMode('live'); live.history = []; loadHistory(); }
    push(d);
  };
  es.onerror = () => {
    fails++;
    if (es.readyState === EventSource.CLOSED || fails >= 3) {
      es.close(); es = null;
      if (live.mode !== 'demo') startDemo();
      clearTimeout(retryTimer);
      // Сервер ни разу не ответил — значит, его здесь нет, и стучаться дальше незачем.
      // Если связь была и пропала, пробуем снова, как раньше.
      if (live.wasLive) retryTimer = setTimeout(() => { fails = 0; openStream(); }, 20000);
    }
  };
}

// история за последние минуты, чтобы графики не начинались с нуля
async function loadHistory() {
  try {
    const r = await fetch('api/history', { cache: 'no-store' });
    const { history = [] } = await r.json();
    const known = new Set(live.history.map(p => p.t));
    live.history = [...history.filter(p => !known.has(p.t)), ...live.history].sort((a, b) => a.t - b.t).slice(-HIST);
    if (live.snap) bus.emit('snap', live.snap);
  } catch { /* не страшно */ }
}

// ------------------------------------------------------------------ автономный режим
function startDemo() {
  setMode('demo');
  if (demoTimer) return;
  if (!live.history.length) live.history = localHistory();
  localStart();
  push(localSnap());
  demoTimer = setInterval(() => push(localSnap()), 2000);
}
function stopDemo() { clearInterval(demoTimer); demoTimer = null; localStop(); }
// после своего действия не ждём следующего такта: показатели обновляются сразу
const soon = r => { if (r.ok) setTimeout(() => { if (live.mode !== 'live') push(localSnap()); }, 50); return r; };

// ------------------------------------------------------------------ API
async function post(path, body) {
  const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, ...j };
}

export async function action(type) {
  if (live.mode !== 'live') return soon(localAction(type, live.nick));
  try { return await post('api/action', { type }); }
  catch { return { ok: false, status: 0, error: 'offline' }; }
}

export async function hello() {
  const localNick = store.get('nick') || `${pick(['Сонный', 'Дерзкий', 'Ламповый', 'Пыльный', 'Хитрый'])} ${pick(['Кулер', 'Болтик', 'Шлейф', 'Сокет', 'Джампер'])}`;
  store.set('nick', localNick);
  live.nick = localNick;
  await Promise.race([settled, new Promise(r => setTimeout(r, 6000))]);
  if (live.mode === 'demo') { localAction('visit', live.nick); return live.nick; }
  try {
    const r = await post('api/hello', {});
    live.nick = r.nick || localNick;
  } catch { live.nick = localNick; }
  if (live.nick) store.set('nick', live.nick);
  return live.nick;
}

export async function ping() {
  if (live.mode !== 'live') { await new Promise(r => setTimeout(r, 15 + Math.random() * 20)); return 15 + Math.random() * 20; }
  const t0 = performance.now();
  await fetch('api/ping', { cache: 'no-store' });
  return performance.now() - t0;
}

export async function guestbookList() {
  if (live.mode !== 'live') return { entries: localBook(live.nick) };
  try { const r = await fetch('api/guestbook', { cache: 'no-store' }); return await r.json(); }
  catch { return { entries: [], error: 'Сервер не отвечает' }; }
}
export async function guestbookPost(name, text, website) {
  if (live.mode !== 'live') return soon(localBookPost(name, text, live.nick));
  try { return await post('api/guestbook', { name, text, website }); }
  catch { return { ok: false, error: 'Сервер не отвечает' }; }
}

// ------------------------------------------------------------------ рекорды
export async function scoresGet() {
  if (live.mode !== 'live') return localScores(live.nick);
  try { const r = await fetch('api/scores', { cache: 'no-store' }); return await r.json(); }
  catch { return { scores: {} }; }
}
export async function scorePost(game, score) {
  if (live.mode !== 'live') return soon(localScorePost(game, score, live.nick));
  try { return await post('api/score', { game, score }); }
  catch { return { ok: false }; }
}

// ------------------------------------------------------------------ ЖелезоПейнт
export async function paintList() {
  if (live.mode !== 'live') return { items: localPaint(live.nick) };
  try { const r = await fetch('api/paint', { cache: 'no-store' }); return await r.json(); }
  catch { return { items: [], error: 'Сервер не отвечает' }; }
}
export async function paintPost(title, data) {
  if (live.mode !== 'live') return soon(localPaintPost(title, data, live.nick));
  try { return await post('api/paint', { title, data }); }
  catch { return { ok: false, error: 'Сервер не отвечает' }; }
}

// ------------------------------------------------------------------ курсоры гостей
let curES = null, lastCur = 0, pendingCur = null, curTimer = 0;
export function cursorsConnect() {
  if (curES || live.mode !== 'live' || !window.EventSource) return;
  curES = new EventSource('api/stream?c=1');
  curES.onmessage = e => { try { bus.emit('cursors', JSON.parse(e.data)); } catch { /* */ } };
  curES.onerror = () => { if (curES.readyState === EventSource.CLOSED) { curES = null; setTimeout(cursorsConnect, 15000); } };
}
export function cursorSend(x, y) {
  if (live.mode !== 'live') return;
  pendingCur = { x: +x.toFixed(3), y: +y.toFixed(3) };
  const flush = () => {
    curTimer = 0;
    if (!pendingCur) return;
    lastCur = Date.now();
    const body = JSON.stringify(pendingCur); pendingCur = null;
    fetch('api/cursor', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
  };
  const wait = 250 - (Date.now() - lastCur);
  if (wait <= 0) flush(); else if (!curTimer) curTimer = setTimeout(flush, wait);
}
