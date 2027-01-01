// Ноутбук Сервер-тян: износ, тепло, поломки и ремонт. Чистая логика без браузера: рисуют lap-view.js и laptop.js, проверяет tools/test/laptop.test.mjs.
// Хранится одной записью store.laptop: { dust 0..100, hair 0..4, paste 0..100 (годность), fault, played — секунд игры с последней поломки, fixed — сколько раз чинили, at — когда считали износ }
export const FAULTS = ['ribbon', 'ram', 'power', 'crumb'], HOT = 90, COLD = 80, ROOM = 26, SCREWS = 6;
// первый раз ноутбук приезжает уже пожившим: поиграть можно сразу, но минуты через две он попросит пощады
export const FRESH = { dust: 55, hair: 2, paste: 35, fault: '', played: 0, fixed: 0, at: 0 };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), whole = (v, a, b, d) => (Number.isFinite(v) ? clamp(Math.round(v), a, b) : d), DAY = 864e5;
export function cleanLap(x) {
  const o = x && typeof x === 'object' && !Array.isArray(x) ? x : {};
  return { dust: whole(o.dust, 0, 100, FRESH.dust), hair: whole(o.hair, 0, 4, FRESH.hair), paste: whole(o.paste, 0, 100, FRESH.paste), fault: FAULTS.includes(o.fault) ? o.fault : '', played: whole(o.played, 0, 1e6, 0), fixed: whole(o.fixed, 0, 1e5, 0), at: whole(o.at, 0, 1e14, 0) };
}
// пока тебя не было: пыль оседает, паста сохнет, кот линяет. Часы назад — ничего не меняем
export function age(s, now) {
  const days = s.at ? Math.floor((now - s.at) / DAY) : 0; if (!s.at || days < 0) return { ...s, at: now }; if (!days) return s;
  return { ...s, dust: Math.min(100, s.dust + days * 3), paste: Math.max(0, s.paste - days), hair: Math.min(4, s.hair + Math.floor(days / 4)), at: s.at + days * DAY };
}
// поработал sec секунд
export function wear(s, sec) { return { ...s, played: s.played + sec }; }
// Сломается ли сейчас? Не раньше чем через десять минут игры после прошлого раза, и чем дольше, тем вероятнее. Вызывают раз в минуту игры
export function roll(s, rnd = Math.random) { if (s.fault || s.played < 600) return s; return rnd() < Math.min(0.5, (s.played - 540) / 3600) ? { ...s, fault: FAULTS[Math.floor(rnd() * FAULTS.length) % FAULTS.length], played: 0 } : s; }
export const dead = s => s.fault === 'ram' || s.fault === 'power';      // не включается совсем

// ------------------------------------------------------------------ тепло
// load — чем занят: 0 спит, 1 стрелялка. c — что снято: { cover, sink }
export const loadOf = mode => (mode === 2 ? 1 : mode === 8 ? 1.1 : mode === 5 || mode === 6 ? 0.55 : mode === 7 ? 0.08 : mode === 0 ? 0.12 : 0.35);
export function target(s, load, c = {}) { const bad = s.dust / 100 * 26 + s.hair * 7 + (1 - s.paste / 100) * 22; return ROOM + 4 + load * (c.sink ? 400 : 22 + bad * (c.cover ? 0.8 : 1)); }
export const warm = (t, s, load, dt, c = {}) => { const to = target(s, load, c); return to + (t - to) * Math.exp(-dt / (c.sink ? 5 : to > t ? 45 : 18)); };
export const spin = t => clamp((t - 34) / 50, 0.12, 1);

// ------------------------------------------------------------------ ремонт. Состояние ремонта живёт, пока открыта крышка:
// out — какие винты выкручены, cover — крышка снята, sink — радиатор снят, old 0..1 — сколько старой пасты осталось, drop — сколько новой выдавлено, dust и hair — что ещё не убрано
export const begin = s => ({ out: [], cover: false, sink: false, old: 1, drop: 0, dust: s.dust / 100, hair: s.hair, fault: s.fault, touched: false });
export const IDEAL = [0.3, 0.6];
export const quality = drop => (drop < 0.05 ? 0 : drop < IDEAL[0] ? Math.round(45 + 55 * (drop - 0.05) / (IDEAL[0] - 0.05)) : drop <= IDEAL[1] ? 100 : Math.round(Math.max(70, 100 - (drop - IDEAL[1]) * 75)));
// → '' — можно, или почему нельзя: 'screws' | 'cover' | 'sink' | 'refit' | 'old' | 'paste' | 'done'
export function can(c, what) {
  switch (what) {
    case 'screw': return c.cover ? 'done' : '';
    case 'cover': return c.cover ? (c.sink ? 'refit' : '') : c.out.length < SCREWS ? 'screws' : '';
    case 'crumb': return c.fault === 'crumb' ? '' : 'done';
    case 'sink': return !c.cover ? 'cover' : c.sink && c.old > 0.02 ? 'old' : c.sink && c.drop < 0.05 ? 'paste' : '';
    case 'wipe': return !c.cover ? 'cover' : !c.sink ? 'sink' : c.old > 0.02 || c.drop > 0 ? '' : 'done';
    case 'paste': return !c.cover ? 'cover' : !c.sink ? 'sink' : c.old > 0.02 ? 'old' : '';
    case 'hair': return !c.cover ? 'cover' : c.hair ? '' : 'done';
    case 'dust': return !c.cover ? 'cover' : c.dust > 0.02 ? '' : 'done';
    default: return !FAULTS.includes(what) ? 'done' : !c.cover ? 'cover' : c.fault === what ? '' : 'done';      // ribbon, ram, power
  }
}
// сделать. n — номер винта или сколько стёрли, сдули, выдавили. → новое состояние (то же самое, если нельзя)
export function act(c, what, n = 0) {
  if (can(c, what) || (what === 'screw' && !(Number.isInteger(n) && n >= 0 && n < SCREWS))) return c; n = Math.max(0, n); const q = { ...c, touched: true };
  if (what === 'screw') q.out = c.out.includes(n) ? c.out.filter(i => i !== n) : [...c.out, n];
  else if (what === 'cover') q.cover = !c.cover;
  else if (what === 'sink') q.sink = !c.sink;
  else if (what === 'wipe') { q.old = Math.max(0, c.old - n); q.drop = 0; if (q.old <= 0.021) q.old = 0; }
  else if (what === 'paste') q.drop = Math.min(1, c.drop + n);
  else if (what === 'hair') q.hair = c.hair - 1;
  else if (what === 'dust') { q.dust = Math.max(0, c.dust - n); if (q.dust <= 0.021) q.dust = 0; }
  else q.fault = '';
  return q;
}
export const shut = c => !c.cover && !c.out.length;                 // собран и закручен
// что с ноутбуком стало по ходу ремонта. Снял радиатор — прежняя паста уже не в счёт: какой след остался, такая и годность
export function apply(s, c) {
  const paste = c.sink || c.old < 1 ? (c.old > 0.02 ? Math.round(Math.min(s.paste, 20) * c.old) : quality(c.drop)) : s.paste;
  return { ...s, dust: Math.round(c.dust * 100), hair: c.hair, fault: c.fault, paste };
}
// есть ли вообще что чинить: открыть здоровый ноутбук и полюбоваться — не ремонт
export const ill = s => steps(s, begin(s)).some(x => !x.done && x.id !== 'close');
export const healthy = s => !s.fault && s.dust <= 10 && !s.hair && s.paste >= 80;
// что делать дальше: список шагов { id, done, now }
export function steps(s, c) {
  const need = { paste: s.paste < 80 || c.sink || c.old < 1, fault: s.fault || c.fault }, fix = need.fault && need.fault !== 'crumb' ? need.fault : '';
  const list = [...(need.fault === 'crumb' ? [['crumb', !c.fault]] : []), ['screw', c.out.length === SCREWS || c.cover], ['cover', c.cover], ...(fix ? [[fix, !c.fault]] : []), ['hair', !c.hair], ['dust', c.dust <= 0.021 || s.dust <= 10],      // лёгкая пыль за пару дней — ещё не повод для ремонта
   
    ...(need.paste ? [['sink', c.sink || (c.old === 0 && c.drop >= 0.05)], ['wipe', c.old <= 0.02], ['paste', c.drop >= 0.05], ['refit', !c.sink && c.old === 0 && c.drop >= 0.05]] : [])];
  const inside = list.slice(list.findIndex(x => x[0] === 'cover') + 1).every(x => x[1]); for (const x of list) if (inside && (x[0] === 'screw' || x[0] === 'cover')) x[1] = true;      // внутри всё сделано — крышка уже не шаг, её пора закрывать
  list.push(['close', inside && shut(c)]);
  let now = false; return list.map(([id, done]) => { const first = !done && !now; if (first) now = true; return { id, done: !!done, now: first }; });
}
