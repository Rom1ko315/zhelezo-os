// Ося и Верстак: пока на столе открыт заказ, она не стоит поверх его окна, не берёт его клики и не говорит поверх приборов.
// Скачивается вместе с окном Верстака; своих часов нет: смотрит за окном наблюдателем, ходит по часам тела (osya-body.js).
//
//   keepOff(host, who)   host — прослойка из osya.js: её near(), far(), windows() и crowded() здесь подменяются; who() → тело Оси или null
//
// Сбоку от окна есть место — отходит туда. Нет — прячется за панель, не выше нижнего края окна. Дорога через заказ идёт позади окна,
// поэтому клики доходят до приборов и тогда, когда она мимо пробегает. Гость поставил её сам — стоит, пока окно не сдвинут или заказ не сменится.
// Развёрнутым окном занимается само тело (crowd): тут только следим, чтобы пузырь не лёг на кнопки.
import { LINES } from './osya-lines.js';
import { openWindows } from '../wm.js';

Object.assign(LINES, {
  aside: ['На столе заказ. Отошла, не стою над душой.', 'Ремонт. Посторонним за линию. Я за линией.'],
  below: ['На столе заказ. Я на складе.', 'Идёт ремонт. Меня тут нет.'],
});

const SIDE = 66, TOP = 192, LEGS = 24;                        // половина ширины, рост и свешенные ноги при размере 1
const WIDE = { rain: 82, sleet: 82, storm: 84, blizzard: 96 };      // с зонтиком, в коробке и в сугробе она шире
const cross = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1;
// из отрезков [от, до] вычесть полосу
const cut = (list, a, b) => list.flatMap(([l, r]) => [[l, Math.min(r, a)], [Math.max(l, b), r]].filter(([x, y]) => y >= x));

// окно с открытым заказом. ws — корень программы: на нём класс working
export const order = () => {
  const w = openWindows().find(x => x.app.id === 'workshop'); if (!w) return null;
  const ws = w.body.querySelector('.ws'), s = w.el.style, l = parseFloat(s.left) || 0, t = parseFloat(s.top) || 0, seen = !w.minimized && !w.el.hidden && !w.el.classList.contains('closing');
  return { w, ws, on: seen && !!ws?.classList.contains('working'), max: w.maximized, l, t, r: l + (parseFloat(s.width) || w.el.offsetWidth), b: t + (parseFloat(s.height) || w.el.offsetHeight) };
};

export function keepOff(host, who, find = order) {
  const was = { near: host.near, far: host.far, windows: host.windows, crowded: host.crowded };
  let R = null, sign = '', body = null, seen = null, mine = false, spot = null, told = false;      // R — открытый заказ; mine — её поставил гость, spot — куда
  const S = () => body.state, k = () => S().size, tall = () => (TOP + body.rig.lift) * k();
  const figure = (half = SIDE) => ({ l: S().x - half * k(), r: S().x + half * k(), t: S().y - tall(), b: S().y + (S().place === 'win' ? LEGS * k() : 0) });
  const wide = () => WIDE[S().sky] || SIDE, over = (half = SIDE - 12) => !!R && !R.max && cross(figure(half), R);      // задела окно только шнуром — не беда, не уходит

  // где на панели можно стоять: [от, до], ближний к ней кусок; null — негде
  function zone(half = wide()) {
    const s = half * k(), W = host.desk.clientWidth, c = host.cat(); let list = [[was.near(), W - 60]];
    if (R.b > host.bar() - tall()) list = cut(list, R.l - s, R.r + s);
    if (c.here && c.y > host.bar() - 60) list = cut(list, c.x - 30 - s, c.x + 30 + s);
    const gap = ([a, b]) => Math.max(a - S().x, S().x - b, 0);
    return list.sort((a, b) => gap(a) - gap(b))[0] || (half > SIDE ? zone(SIDE) : null);
  }
  const held = () => mine && over();
  const due = () => !mine && !S().peek && !['hand', 'air'].includes(S().place) && over();
  const deep = () => Math.max(84 * k(), R.b + 4 + tall() - host.bar());      // макушка не выше нижнего края окна

  host.near = () => { if (!body) look(); return !body || !R || R.max ? was.near() : held() ? S().x : zone()?.[0] ?? was.near(); };      // с этого вопроса начинается её выход
  host.far = () => (!body || !R || R.max ? was.far() : held() ? S().x : zone()?.[1] ?? was.far());
  // на заголовок, с которого она закроет заказ, сама не садится: такое окно для неё слишком высоко. Посадил гость — пусть
  host.windows = () => was.windows().map(w => (!body || !R || R.max || mine || !cross({ l: w.x, r: w.x + w.w, t: w.y - tall(), b: w.y + LEGS }, R) ? w : { ...w, y: -1, h: w.y + w.h + 1 }));
  host.crowded = () => { look(); return was.crowded() || !!body && !!R && !R.max && !mine && S().peek && !zone(); };

  // ---------------------------------------------------------------- что на столе
  const onWin = new MutationObserver(() => look()), onBody = new MutationObserver(() => stand());
  function look() {
    const o = find(), b = who()?.tools ? who() : null;        // без tools — прежнее тело из кеша браузера: живёт по-старому
    if (o?.w.el !== seen) { onWin.disconnect(); seen = o?.w.el; if (o) { onWin.observe(o.w.el, { attributes: true, attributeFilter: ['style', 'class', 'hidden'] }); if (o.ws) onWin.observe(o.ws, { attributes: true, attributeFilter: ['class'] }); } }
    if (b !== body) { onBody.disconnect(); body = b; mine = false; if (b) for (const e of [b.el, b.el.lastChild]) onBody.observe(e, { attributes: true, attributeFilter: ['style', 'hidden'], childList: true }); }
    R = o?.on ? o : null;
    const now = R ? [R.l, R.t, R.r, R.b, R.max].join() : ''; if (now !== sign) { sign = now; mine = false; }
    if (!body) return;
    const s = S();
    if (mine && !body.job && !['hand', 'air'].includes(s.place)) { const at = { id: s.win?.id, x: s.win ? s.dx : s.x }; spot ||= at; if (!over() || spot.id !== at.id || Math.abs(spot.x - at.x) > 8) mine = false; }      // ушла оттуда сама — дальше по общим правилам
    stand();
    if (body.job === 'aside') return;
    if (R && !R.max && s.place === 'peek' && !s.peek && !zone() && body.tools.act('aside', 2, hide)) s.peek = true;      // ещё не вылезла, а стоять негде
    else if (R?.max && s.peek && s.place === 'peek' && onKeys(s.x)) body.tools.act('aside', 2, shift);
  }
  // развёрнутое окно: из-за панели выглядывает там, где за ней нет кнопок; такого места нет — не выглядывает
  const peep = x => ({ l: x - SIDE * k(), r: x + SIDE * k(), t: host.bar() + 84 * k() - tall(), b: host.bar() });
  const under = () => S().y >= host.bar() + 180 * k();        // нырнула с головой
  const onKeys = x => !under() && taken().some(r => cross(peep(x), r));
  function gap() {
    const list = taken(), W = host.desk.clientWidth, { x: x0 } = S();
    for (let d = 0; d < W; d += 24) for (const x of [x0 - d, x0 + d]) if (x > 60 && x < W - 60 && !list.some(r => cross(peep(x), r))) return x;
    return null;
  }
  async function shift(ok) {
    const { tools: o } = body;
    if (!await o.slide(host.bar() + tall(), ok)) return; const x = gap(); if (x === null) return;
    S().x = x; await o.slide(host.bar() + 84 * k(), ok);
  }
  // каждый её шаг: через заказ — позади окна. Ниже окон на столе только значки
  let front = '';
  function stand() {
    if (!body) return;
    const e = body.el, s = S();
    if (s.place === 'hand' && R) { mine = true; spot = null; }
    if (R?.max && s.peek && body.job === 'crowd' && under()) { const x = gap(); if (x !== null) s.x = x; }      // нырнула — вынырнет там, где нет кнопок
    if (e.parentNode === host.desk) { const back = !mine && over((S().cover ? wide() : SIDE) - 1); if (back && e.style.zIndex !== '1') { front = e.style.zIndex; e.style.zIndex = '1'; } else if (!back && e.style.zIndex === '1') e.style.zIndex = front; }
    speech(e.lastChild);
    if (due() && body.job !== 'aside') body.tools.act('aside', 2, go);      // занята поважнее — пойдёт следом
  }

  // ---------------------------------------------------------------- отойти или спрятаться
  async function go(ok) {
    const { tools: o } = body, s = S();
    for (let n = 0; n < 4 && ok() && due(); n++) {
      await o.wait(260); if (!ok() || !due()) return;            // окно ещё могут тащить
      o.tidyUp(); if (/box|heap/.test(s.cover)) o.bare(); if (s.stance === 'nap') o.wakeUp();
      const z = zone(), x = z ? Math.max(z[0], Math.min(z[1], s.x)) : Math.max(40, Math.min(host.desk.clientWidth - 40, s.x));
      if (z && s.place === 'bar' && Math.abs(x - s.x) < 200) { if (!await o.walkTo(x)) return; }
      else if (s.place !== 'bar' || z) { o.show('crouch', { ms: 90 }); await o.wait(140); if (!ok()) return; s.held = null; if (!await o.leapTo(x, host.bar(), 50) || !ok()) return; s.place = 'bar'; o.put(); }
      if (!z) return hide(ok);
      s.stance = 'stand'; o.stand(); await o.wait(200);
    }
    if (ok() && !over()) word('aside', o); if (ok()) await o.wait(900);
    return undefined;
  }
  async function hide(ok) {
    const { tools: o } = body, s = S();
    o.bare(); s.night = false; s.resume = s.held = null; s.stance = 'stand'; s.peek = true; s.place = 'peek'; o.face({}); o.show('ledge', { front: true });
    if (!await o.slide(host.bar() + deep(), ok)) return;
    word('below', o); await o.wait(900);
  }
  function word(key, o) { if (!told) told = o.say(key); }        // объясняется один раз

  // ---------------------------------------------------------------- пузырь: где сказать, не закрыв ни окна, ни кнопок
  let busy = false;
  const box = q => { const l = S().x + (parseFloat(q.style.getPropertyValue('--dx')) || 0) - q.offsetWidth / 2, b = S().y - (parseFloat(q.style.getPropertyValue('--up')) || 0); return { l, r: l + q.offsetWidth, t: b - q.offsetHeight, b }; };
  // развёрнутое окно накрыло весь стол: там закрытыми считаются только кнопки и места, куда тыкают
  function taken() {
    if (!R.max) return [R];
    const d = host.desk.getBoundingClientRect(), z = host.desk.clientWidth / (d.width || 1);
    return [...R.ws.querySelectorAll('button, a, [data-id], .ws-say, .fix-ask')].map(e => e.getBoundingClientRect()).filter(r => r.width).map(r => ({ l: (r.left - d.left) * z, r: (r.right - d.left) * z, t: (r.top - d.top) * z, b: (r.bottom - d.top) * z }));
  }
  function speech(q) {
    if (busy) return; if (q.hidden) { if (q.style.maxWidth) q.style.maxWidth = q.style.whiteSpace = ''; return; }
    if (!R || S().place === 'hand') return;
    busy = true;
    const list = taken(), W = host.desk.clientWidth, free = () => { const b = box(q); return b.l >= 2 && b.r <= W - 2 && b.t >= 2 && b.b <= host.bar() && !list.some(r => cross(b, r)); };
    const put = (mid, bottom) => { q.style.setProperty('--dx', Math.round(mid - S().x) + 'px'); if (bottom) q.style.setProperty('--up', Math.round(S().y - bottom) + 'px'); return free(); };
    const column = () => {                                     // узкой колонкой сбоку от окна
      const [a, b] = S().x > R.r ? [R.r + 8, W - 8] : [8, R.l - 8]; if (R.max || b - a < 110 || S().x < a || S().x > b) return false;
      q.style.maxWidth = Math.min(230, b - a) + 'px'; const half = q.offsetWidth / 2; return put(Math.max(a + half, Math.min(b - half, S().x)));
    };
    const row = () => {                                        // одной строкой рядом, под окном
      q.style.maxWidth = 'none'; q.style.whiteSpace = 'nowrap'; const d = 56 * k() + q.offsetWidth / 2, low = host.bar() - 5; return put(S().x + d, low) || put(S().x - d, low);
    };
    if (!free()) { q.style.maxWidth = q.style.whiteSpace = ''; if (!free() && !column() && !row()) { q.hidden = true; q.style.maxWidth = q.style.whiteSpace = ''; } }
    onBody.takeRecords?.(); busy = false;
  }
  look();
}
