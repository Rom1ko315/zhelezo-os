// Верстак: сезонные заказы. Зимой (с 15 декабря по 10 января) приходит один — «RGB-лента вместо гирлянды».
// Отдельный файл по правилу кеша; каркас сцены тот же, что у остальных заказов (см. workshop.js).
// Поломка выдумана, приёмы настоящие. Всё происходит в браузере посетителя.
import { h } from '../util.js';
import { sfx, tone, noise } from '../sound.js';
import { fill } from '../extra.js';
import { ding } from '../os12.js';
import { GARLAND_FX, setGarlandFx } from '../season.js';

const rnd = n => Math.floor(Math.random() * n);
const N = 12, NEED = 8, AMP = 0.9;             // сегментов на столе; сколько нужно на ёлку; ампер на сегмент при полной яркости
const PSUS = [['laptop', 'Блок от ноутбука', 19, 4.7], ['usb', 'USB-порт компьютера', 5, 0.5], ['phone', 'Зарядка от телефона', 5, 2], ['psu', 'Блок питания для лент', 5, 10]];
const TREE = [[50, 15], [37, 31], [61, 37], [29, 52], [51, 56], [73, 62], [22, 77], [47, 80]];       // лампочки на ёлке, в процентах
const num = x => x.toFixed(1).replace('.', ',');
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const rgb = c => `rgb(${c[0]},${c[1]},${c[2]})`;
const CHASE = ['#ff5a7a', '#ffd84a', '#5ad8ff', '#7dff9a'];

function sceneGarland({ stage, say, done, every, later, restart }) {
  const flow = rnd(2) ? 'r' : 'l';              // куда смотрят стрелки на ленте: сигнал бежит вправо или влево
  const leds = Array.from({ length: N }, () => ({ dead: false }));
  const burnt = rnd(2) ? [0, 1] : [N - 1, N - 2];
  burnt.forEach(i => { leds[i].dead = true; });
  let a = 0, b = N;                             // что осталось от ленты: сегменты с a по b
  let tool = 'lens', psu = '', ctrl = 'l', inject = false, bright = 100, fx = 'run', finished = false;
  let lit = null;                               // что сейчас светится: { n, sag, flick, ok }
  let phase = 0;

  const strip = h('div', { class: 'ws-strip' });
  const smoke = h('div', { class: 'ws-smoke', 'aria-hidden': 'true' });
  const tree = h('div', { class: 'ws-tree', 'aria-hidden': 'true' }, h('b', {}), TREE.map(([x, y]) => h('i', { style: { left: x + '%', top: y + '%' } })));
  const tools = h('div', { class: 'ws-tools' });
  const psus = h('div', { class: 'ws-psus' });
  const ends = h('div', { class: 'ws-tools' });
  const amps = h('small', { class: 'muted' }, '');
  const range = h('input', { type: 'range', min: '10', max: '100', step: '10', value: '100', 'aria-label': 'Яркость ленты' });
  const rangeLabel = h('b', {}, '100%');
  const go = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--sakura)' } }, '▶ Включить гирлянду');
  const after = h('div', { class: 'ws-acts' });

  const first = () => (flow === 'r' ? 'l' : 'r');                 // с какого конца в ленту входит сигнал
  const fromCtrl = () => { const seg = leds.slice(a, b); return ctrl === 'l' ? seg : seg.reverse(); };
  const demand = () => (b - a) * AMP * bright / 100;
  const off = () => { lit = null; fill(after); };

  // цвета диодов в порядке от контроллера
  function colors() {
    const len = b - a, out = Array(len).fill('');
    if (!lit) return out;
    for (let i = 0; i < lit.n; i++) {
      if (lit.flick) { out[i] = phase % 2 ? '#fffbe8' : ''; continue; }
      if (!lit.ok) { out[i] = rgb(lit.sag ? mix([255, 251, 232], [255, 130, 40], Math.pow(i / Math.max(1, len - 1), 1.4)) : [255, 251, 232]); continue; }
      out[i] = fx === 'run' ? CHASE[(i + phase) % CHASE.length] : fx === 'rainbow' ? `hsl(${(i * 42 + phase * 18) % 360} 95% 62%)` : ((i * 7 + phase) % 5 ? '#ffd9a0' : '#fff6e0');
    }
    return out;
  }
  function glow() {
    const cs = colors(), len = b - a;
    strip.querySelectorAll('.ws-led').forEach((el, k) => {
      const c = cs[ctrl === 'l' ? k : len - 1 - k];
      el.classList.toggle('on', !!c);
      el.style.setProperty('--c', c || 'transparent');
    });
    tree.querySelectorAll('i').forEach((el, k) => { const c = cs[k] || ''; el.style.background = c || ''; el.style.boxShadow = c ? `0 0 8px ${c}` : ''; });
  }

  function paint() {
    const kids = [];
    for (let i = a; i < b; i++) {
      if (i > a) kids.push(h('button', { class: 'ws-cut', type: 'button', 'aria-label': 'Линия реза', onclick: () => cut(i) }));
      kids.push(h('button', { class: 'ws-led' + (leds[i].dead ? ' dead' : ''), type: 'button', 'aria-label': leds[i].dead ? 'Сгоревший диод' : 'Диод ленты', onclick: () => led(i) }, h('i', {}), h('u', {}, flow === 'r' ? '▸' : '◂')));
    }
    fill(strip, kids);
    fill(tools, [['lens', '🔍 Лупа'], ['scissors', '✂️ Ножницы']].map(([id, label]) => h('button', { class: 'ws-tool' + (tool === id ? ' on' : ''), type: 'button', 'aria-pressed': String(tool === id),
      onclick: () => { tool = id; paint(); say(id === 'lens' ? 'Лупа. На ленте всё написано, надо только прочитать.' : 'Ножницы. Лента режется только там, где это разрешено.'); } }, label)));
    fill(psus, PSUS.map(([id, label, v, amp]) => h('button', { class: 'ws-tool' + (psu === id ? ' on' : ''), type: 'button', 'aria-pressed': String(psu === id),
      onclick: () => { psu = id; off(); paint(); } }, `${label} · ${v} В · ${num(amp).replace(',0', '')} А`)));
    fill(ends, [['l', '◀ контроллер слева'], ['r', 'контроллер справа ▶']].map(([id, label]) => h('button', { class: 'ws-tool' + (ctrl === id ? ' on' : ''), type: 'button', 'aria-pressed': String(ctrl === id),
      onclick: () => { ctrl = id; off(); paint(); } }, label)),
    h('button', { class: 'ws-tool' + (inject ? ' on' : ''), type: 'button', 'aria-pressed': String(inject), onclick: () => { inject = !inject; off(); paint(); say(inject ? 'Питание подведено к обоим концам ленты: по дороге ему больше негде просесть.' : 'Питание только с одного конца, у контроллера.'); } }, '⚡ питание с двух концов'));
    const P = PSUS.find(p => p[0] === psu);
    amps.textContent = `Сегментов: ${b - a}. Лента просит до ${num(demand())} А${P ? ` · блок даёт ${num(P[3])} А` : ''}`;
    glow();
  }
  function led(i) {
    if (finished) return;
    if (tool === 'lens') {
      return say(leds[i].dead ? 'Корпус диода потемнел и вспучился. Этот сгорел.'
        : 'У каждого диода надпись: 5V · D · GND и стрелка. Три дорожки, у каждого диода своя микросхема: лента адресная, на пять вольт. Стрелка показывает, куда бежит сигнал.');
    }
    if (leds[i].dead) return say('Этот уже мёртв. Резать надо не по нему, а по линии реза рядом.');
    leds[i].dead = true; off(); sfx.error(); paint();
    say('Хрусть. Резать по диоду — минус диод. Ленту режут по медным площадкам, где нарисованы ножницы.');
  }
  function cut(i) {
    if (finished) return;
    if (tool === 'lens') return say('Линия реза: медные площадки и значок ножниц. Только здесь ленту можно резать и паять.');
    const head = i - a <= b - i;                // отрезаем тот конец, который ближе к линии
    const piece = head ? leds.slice(a, i) : leds.slice(i, b);
    const bad = piece.filter(s => s.dead).length, good = piece.length - bad;
    if (head) a = i; else b = i;
    off(); noise(0.05, { vol: 0.1, hp: 2500, lp: 8000 }); paint();
    say(`Чик. Отрезано сегментов: ${piece.length}.${bad ? ` Горелых: ${bad}.` : ''}${good ? ` Рабочих: ${good} — в запас, пригодятся.` : ' В мусор.'} На ленте осталось: ${b - a}.`);
  }
  function run() {
    if (finished) return;
    sfx.click(); off();
    const len = b - a, P = PSUS.find(p => p[0] === psu);
    if (!P) return say('Лента сама не засветится: выбери, чем её питать.');
    if (P[2] > 5) {
      let k = 0;
      for (const s of fromCtrl()) if (!s.dead && k < 2) { s.dead = true; k++; }
      sfx.bsod(); smoke.classList.remove('go'); void smoke.offsetWidth; smoke.classList.add('go'); paint();
      return say('Девятнадцать вольт в пятивольтовую ленту. Мигнула, запахло, ещё два диода в минус. Ровно так её и убили в первый раз.');
    }
    if (ctrl !== first()) { paint(); return say('Питание есть, а лента тёмная. Сигнал по ней идёт только в одну сторону, а контроллер стоит не с того конца.'); }
    const stopAt = fromCtrl().findIndex(s => s.dead);
    if (stopAt === 0) { paint(); return say('Первый же диод мёртв и сигнал дальше не пускает: вся лента за ним молчит. Горелое отрезают.'); }
    if (demand() > P[3]) {
      lit = { n: stopAt < 0 ? len : stopAt, flick: true }; glow();
      return say(psu === 'usb' ? `USB-порт отдаёт полампера, а лента просит ${num(demand())}. Контроллер перезагружается каждые две секунды.`
        : `Блок даёт ${num(P[3])} А, а лента просит ${num(demand())}. Он греется, проседает, и лента моргает. Убавь яркость или возьми блок с запасом.`);
    }
    if (stopAt > 0) { lit = { n: stopAt }; glow(); return say('Горит до первого горелого диода, дальше темно: мёртвый диод рвёт цепочку. Его тоже под ножницы.'); }
    if (!inject && bright > 60) { lit = { n: len, sag: true }; glow(); return say('Начало ленты белое, конец рыжий: напряжение просело по дороге. Убавь яркость или подведи питание с двух концов.'); }
    if (len > NEED) { lit = { n: len }; glow(); return say(`Горит ровно. Но лента длиннее ёлки: на три витка нужно ${NEED} сегментов, а тут ${len}. Лишнее отрежь: пригодится.`); }
    if (len < NEED) { lit = { n: len }; glow(); finished = true; say(`Горит ровно, но на третий виток не хватает: осталось ${len} из ${NEED}. Берём новую катушку и начинаем заново.`); return later(restart, 2800); }
    lit = { n: len, ok: true }; ding(); glow();
    say('Горит ровно, от первого диода до последнего. Выбери клиенту режим и отдавай.');
    const pick = () => fill(after, h('small', {}, 'Режим гирлянды:'),
      h('div', { class: 'ws-tools' }, GARLAND_FX.map(([id, label]) => h('button', { class: 'ws-tool' + (fx === id ? ' on' : ''), type: 'button', 'aria-pressed': String(fx === id), onclick: () => { fx = id; tone(880, 0.05, { vol: 0.06 }); pick(); } }, label))),
      h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => { if (finished) return; finished = true; setGarlandFx(fx); say('Лента смотана в три витка и уложена в коробку из-под блока питания.'); later(done, 1200); } }, '🎁 Отдать клиенту'));
    pick();
  }
  range.addEventListener('input', () => { bright = +range.value; rangeLabel.textContent = bright + '%'; off(); paint(); });
  go.addEventListener('click', run);
  every(() => { phase++; if (lit) glow(); }, 220);
  paint();
  stage.append(h('div', { class: 'ws-garland-scene' },
    h('div', {}, h('div', { class: 'ws-strip-wrap' }, strip, smoke), h('small', { class: 'muted ws-cap' }, 'RGB-лента · 12 сегментов по 25 см'), tree),
    h('div', { class: 'ws-aside' }, tools, h('small', {}, 'Чем питать:'), psus, h('small', {}, 'Как подключить:'), ends,
      h('label', { class: 'ws-bright' }, 'Яркость: ', rangeLabel, range), amps, go, after)));
  say('Лента лежит на коврике: двенадцать сегментов, два потемнели. Рядом блок от ноутбука, которым её и убили. Для начала прочитай, что на ней написано.');
}

// need у сезонных заказов нет: они открыты всем, пока идёт сезон
export const ORDERS3 = [
  { id: 'garland', rank: '🎄', icon: '💡', av: '👨‍🌾', title: 'RGB-лента вместо гирлянды', client: 'Дачник Сисадмин', need: 0, scene: sceneGarland,
    quote: 'Гирлянда сгорела, а ёлка уже стоит. Нашёл в гараже RGB-ленту и блок от ноутбука. Вольты есть вольты, думаю. Лента мигнула, запахло, и всё. До курантов три дня, выручайте.',
    thanks: 'Горит! И не пахнет! Весной перевешу её на грядки: помидорам тоже нужен праздник.',
    after: '✂️ Остаток катушки дачник оставил тебе: «на ёлку он всё равно лишний». Кажется, ты знаешь, кому он пригодится.',
    help: 'Светодиодные ленты бывают разные. На 12 вольт с четырьмя дорожками — обычная RGB: вся лента светит одним цветом. На 5 вольт с тремя дорожками (5V, D, GND) — адресная: у каждого диода своя микросхема и свой цвет.\n\nНапряжение блока должно совпадать с тем, что написано на ленте. Лишних вольт диоды не прощают. А ток берут с запасом: на полной яркости лента просит много, и слабый блок греется, проседает или перезагружает контроллер.\n\nУ адресной ленты есть направление: сигнал идёт по стрелкам от диода к диоду. Контроллер подключают к началу. Мёртвый диод рвёт цепочку: всё, что после него, молчит.\n\nРежут ленту только по линиям реза: там медные площадки и нарисованы ножницы. Мимо — минус диод.\n\nНа длинной ленте напряжение по дороге проседает: белый к концу рыжеет. Лечится питанием с двух концов или яркостью пониже.' },
];
