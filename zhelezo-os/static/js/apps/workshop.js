// Верстак ремонтника (1.2): шесть заказов от «клиентов», от ранга E до S. С 1.3 — ещё и вторая смена (workshop2.js).
// Всё происходит в браузере посетителя: поломки выдуманы, прогресс лежит в localStorage, на сервер ничего не уходит.
import { registerApp, open, dialog } from '../wm.js';
import { h, bus, store } from '../util.js';
import { sfx, tone, noise } from '../sound.js';
import { unlock } from '../achievements.js';
import { fill, needCss } from '../extra.js';
import { ORDER_IDS, repairsDone, masterRank, KEYS, keysFound, keysDone, flashed, salute, ding, syncAch, applyOs12 } from '../os12.js';
// 1.3: вторая смена. Её заказы лежат отдельно (os13.js, workshop2.js) и звание мастера не трогают.
import { allOpen } from '../wow/pass.js';
import { SHIFT_IDS, SHIFT_NEED, shiftOpen, shiftDone, syncAch13 } from '../os13.js';
import { ORDERS2 } from './workshop2.js';
// сезонные заказы: видны только в сезон, на звание и табель не влияют
import { nySeason, seasonalDone, unlockSeason } from '../season.js';
import { ORDERS3 } from './workshop3.js';
// 1.4: за ремонты платят шайбами (wallet.js), а каждый день на стенд ставят заказ дня (daily.js)
import { coins, money, payFor, hasItem, itemsOf, SHOP_URL } from '../wallet.js';
import { dailyOrder, dailyInfo, syncDaily, msToNext } from './daily.js';
import { hold } from '../unsaved.js';
// 1.6: сборка под заказ и «свой стенд» (бывший «Собери ПК»). Своё звание у сборок не растёт: заполняются накладные
import { buildsDone, buildOpen, syncBuilds, buildPay } from '../builds.js';
import { BUILD_ORDERS, STAND } from './buildorders.js';
// 2.0: своя лавка — продажа собранных ПК. Деньги и правила у неё свои, доска только показывает карточки
import { SHOP, SHOP_NEW, shopCards } from './lavka.js';
// полка «Ноутбуки»: ремонты из настоящего журнала. Списки, сцены и случаи качаются, когда её открыли
import { laptopShelf } from '../wow/fix-shelf.js';
import { loose } from '../wow/loose.js';
import '../world-boot.js';

const beep = () => tone(2300, 0.35, { type: 'square', vol: 0.07 });
const hiss = (d = 0.3) => noise(d, { vol: 0.07, hp: 2500, lp: 9000 });
const rnd = n => Math.floor(Math.random() * n);

// ------------------------------------------------------------------ заказ 1 · ранг E · «Вообще не включается»
function scenePower({ stage, say, done, later }) {
  let sw = false, hdmi = 'mb', busy = false;
  const swBtn = h('button', { class: 'ws-switch', type: 'button', 'aria-label': 'Тумблер на блоке питания', 'aria-pressed': 'false' }, h('i', {}, 'I'), h('i', {}, 'O'));
  const port = (id, label) => h('button', { class: 'ws-port hdmi', type: 'button', title: label, 'aria-label': label }, h('span', { class: 'ws-plug' }));
  const fake = (cls, label) => h('span', { class: 'ws-port ' + cls, title: label });
  const pMb = port('mb', 'HDMI на материнской плате'), pGpu = port('gpu', 'HDMI на видеокарте');
  const fan = h('div', { class: 'ws-fan' });
  const mon = h('div', { class: 'ws-mon' }, h('span', {}, 'нет сигнала'));
  const btn = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--sakura)' } }, '⏻ Включить');
  const paint = () => {
    swBtn.classList.toggle('on', sw); swBtn.setAttribute('aria-pressed', String(sw));
    pMb.classList.toggle('in', hdmi === 'mb'); pGpu.classList.toggle('in', hdmi === 'gpu');
  };
  swBtn.addEventListener('click', () => {
    sw = !sw; tone(sw ? 520 : 260, 0.05, { vol: 0.09 }); paint();
    fan.classList.remove('spin'); mon.className = 'ws-mon';
    say(sw ? 'Щёлк. Тумблер в положении «I».' : 'Щёлк. Тумблер в положении «O». Так оно точно не включится.');
  });
  const move = to => {
    if (hdmi === to) return say('Кабель монитора и так здесь.');
    hdmi = to; tone(700, 0.05, { vol: 0.08 }); paint();
    fan.classList.remove('spin'); mon.className = 'ws-mon';
    say(to === 'gpu' ? 'Кабель монитора переткнут в видеокарту.' : 'Кабель монитора снова в материнской плате.');
  };
  pMb.addEventListener('click', () => move('mb'));
  pGpu.addEventListener('click', () => move('gpu'));
  btn.addEventListener('click', () => {
    if (busy) return;
    sfx.click();
    if (!sw) { fan.classList.remove('spin'); mon.className = 'ws-mon'; return say('Нажимаешь кнопку… тишина. Даже вентилятор не дёрнулся. Осмотри блок питания.'); }
    fan.classList.add('spin');
    if (hdmi === 'mb') { mon.className = 'ws-mon nosig'; return say('Системник загудел! А монитор пишет «нет сигнала». Посмотри, куда воткнут его кабель.'); }
    busy = true; sfx.beep(); mon.className = 'ws-mon on'; mon.firstChild.textContent = '🌸 ЖелезоOS';
    say('Один короткий писк, и на мониторе появилась картинка!');
    later(done, 1100);
  });
  paint();
  stage.append(h('div', { class: 'ws-power-scene' }, h('div', { class: 'ws-rear' },
    h('div', { class: 'ws-psu' }, fan, h('div', { class: 'ws-psu-r' }, h('small', {}, 'БЛОК ПИТАНИЯ'), swBtn, h('span', { class: 'ws-inlet' }))),
    h('div', { class: 'ws-io' }, h('small', {}, 'МАТЕРИНСКАЯ ПЛАТА'), h('div', { class: 'ws-ports' }, fake('ps2', 'PS/2'), fake('usb', 'USB'), fake('usb', 'USB'), pMb, fake('lan', 'Сеть'), fake('aud', 'Звук'))),
    h('div', { class: 'ws-io gpu' }, h('small', {}, 'ВИДЕОКАРТА'), h('div', { class: 'ws-ports' }, pGpu, fake('dp', 'DisplayPort'), fake('dp', 'DisplayPort')))),
  h('div', { class: 'ws-aside' }, mon, btn, h('small', { class: 'muted' }, 'Это задняя стенка системника. Что откликается на мышь, то можно трогать.'))));
  say('Системник стоит на верстаке задней стенкой к тебе. Найди, почему он не включается.');
}

// ------------------------------------------------------------------ заказ 2 · ранг D · «Ревёт как Боинг»
function sceneFilm({ stage, say, done, every }) {
  let prog = 0, peeled = false, lastHiss = 0;
  const temp = h('b', { class: 'ws-temp hot' }, '99 °C');
  const view = h('div', { class: 'ws-coolview' });
  const act = h('div', { class: 'ws-acts' });
  stage.append(h('div', { class: 'ws-film-scene' }, view, h('div', { class: 'ws-aside' }, h('small', {}, 'Температура процессора'), temp, act)));

  function top() {
    fill(view, h('div', { class: 'ws-cooler-top' }, h('div', { class: 'ws-fan spin fast' }), h('small', {}, 'кулер ревёт')));
    fill(act, h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--lemon)' }, onclick: base }, '🔧 Снять кулер и перевернуть'));
    say('Кулер новый, паста свежая, а процессор кипит. Сними кулер и посмотри на подошву.');
  }
  function base() {
    tone(300, 0.08, { vol: 0.08 });
    const film = h('button', { class: 'ws-filmtab', type: 'button', 'aria-label': 'Защитная плёнка на подошве кулера. Потянуть' },
      h('span', {}, '⚠ REMOVE BEFORE INSTALLATION ⚠'), h('i', { class: 'ws-corner' }, 'тяни'));
    const paste = h('div', { class: 'ws-pasteblob' });
    fill(view, h('div', { class: 'ws-base' }, h('div', { class: 'ws-copper' }, h('small', {}, 'подошва')), paste, film));
    fill(act, h('small', { class: 'muted' }, 'Тяни плёнку за уголок мышкой или пальцем. Можно и кликать.'));
    say('На подошве прозрачная заводская плёнка. И паста намазана прямо поверх неё. Тяни за уголок.');
    const pull = d => {
      if (peeled) return;
      prog = Math.min(1, prog + d);
      film.style.setProperty('--p', prog);
      paste.style.opacity = String(1 - prog);
      if (performance.now() - lastHiss > 90) { lastHiss = performance.now(); noise(0.06, { vol: 0.05, hp: 1800, lp: 6000 }); }
      if (prog >= 1) {
        peeled = true; film.classList.add('off'); paste.remove();
        tone(180, 0.09, { type: 'sine', vol: 0.25, slide: 620 });
        say('Вжжж-ЧПОК! Плёнка снята. Вместе с пастой, которая на ней лежала.');
        fill(act, h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--mint)' }, onclick: mount }, '🧴 Нанести пасту и поставить кулер'));
      }
    };
    let px = null, py = 0, moved = false;
    film.addEventListener('pointerdown', e => { px = e.clientX; py = e.clientY; moved = false; try { film.setPointerCapture(e.pointerId); } catch { /* */ } });
    film.addEventListener('pointermove', e => {
      if (px == null) return;
      const d = Math.hypot(e.clientX - px, e.clientY - py);
      if (d > 2) { moved = true; pull(d / 240); px = e.clientX; py = e.clientY; }
    });
    const up = () => { px = null; };
    film.addEventListener('pointerup', up); film.addEventListener('pointercancel', up);
    film.addEventListener('click', () => { if (!moved) pull(0.2); moved = false; });
  }
  function mount() {
    fill(view, h('div', { class: 'ws-cooler-top' }, h('div', { class: 'ws-fan spin' }), h('small', {}, 'кулер шуршит')));
    fill(act, h('small', { class: 'muted' }, 'Прогоняем стресс-тест…'));
    sfx.squish();
    const t0 = performance.now();
    const stop = every(() => {
      const k = Math.min(1, (performance.now() - t0) / 2200), v = Math.round(99 - 58 * k);
      temp.textContent = v + ' °C'; temp.classList.toggle('hot', v > 70);
      if (k >= 1) { stop(); say('41 °C под нагрузкой. Тишина. Вот теперь кулер работает.'); done(); }
    }, 100);
  }
  top();
}

// ------------------------------------------------------------------ заказ 3 · ранг B · «Чистил сокет зубной щёткой»
const WAVE = 2200;                                   // период маятника, мс
const wave = t => { const x = (t % WAVE) / WAVE; return x < 0.5 ? x * 2 : 2 - x * 2; };
function sceneSocket({ stage, say, done, loop, later, restart }) {
  const N = 9, cells = [];
  let tool = 'tweezers', hair = true, strikes = 0, sel = -1, left = 4, finished = false;
  const free = [];
  for (let i = 0; i < N * N; i++) { const r = (i / N) | 0, c = i % N; if (!(r > 2 && r < 6 && c > 2 && c < 6)) free.push(i); }
  const bent = new Map();
  while (bent.size < 4) { const i = free[rnd(free.length)]; if (!bent.has(i)) bent.set(i, 25 + rnd(40) * (rnd(2) ? 1 : -1)); }
  const hairAt = [...bent.keys()][0];

  const grid = h('div', { class: 'ws-pins' });
  for (let i = 0; i < N * N; i++) {
    const r = (i / N) | 0, c = i % N, hole = r > 2 && r < 6 && c > 2 && c < 6;
    const b = hole ? h('span', { class: 'ws-pin hole' }) : h('button', { class: 'ws-pin' + (bent.has(i) ? ' bent' : ''), type: 'button', 'aria-label': bent.has(i) ? 'Погнутая ножка' : 'Ножка сокета' }, h('i'));
    if (bent.has(i)) b.style.setProperty('--a', bent.get(i) + 'deg');
    if (!hole) b.addEventListener('click', () => pin(i, b));
    cells.push(b); grid.append(b);
  }
  const hairEl = h('button', { class: 'ws-hair', type: 'button', 'aria-label': 'Что-то тонкое застряло между ножек',
    style: { left: ((hairAt % N) / N * 100 - 12) + '%', top: (((hairAt / N) | 0) / N * 100 + 2) + '%', '--r': (rnd(50) - 25) + 'deg' } });
  hairEl.addEventListener('click', () => {
    if (tool !== 'tweezers') return say('Иглой её не подцепить. Возьми пинцет.');
    hair = false; hairEl.remove(); tone(900, 0.05, { vol: 0.08 });
    say('Пинцетом вытянул… кошачью шерстинку. Чёрную. С металлическим отливом. Кто-то здесь явно ходил.');
    bus.emit('cat:hair');
    check();
  });
  const sock = h('div', { class: 'ws-socket' }, grid, hairEl);

  const mark = h('i', { class: 'ws-mark' });
  const zone = hasItem('hand3') ? 0.2 : 0.13;        // «третья рука» с радиорынка: зелёная зона шире
  const gauge = h('div', { class: 'ws-gauge' + (zone > 0.13 ? ' wide' : ''), hidden: true }, h('div', { class: 'ws-zone' }), mark);
  const press = h('button', { class: 'btn', type: 'button', hidden: true, style: { '--c': 'var(--mint)' } }, '💉 Поддеть иглой');
  const lives = h('small', { class: 'muted' }, '');
  const tools = h('div', { class: 'ws-tools' });
  const zoomBtn = h('button', { class: 'ws-tool', type: 'button', 'aria-pressed': 'false' }, '🔍 Лупа');
  zoomBtn.addEventListener('click', () => { const on = sock.classList.toggle('zoom'); zoomBtn.classList.toggle('on', on); zoomBtn.setAttribute('aria-pressed', String(on)); say(on ? 'Под лупой погнутые ножки видно сразу.' : 'Лупу убрал.'); });
  const paintTools = () => {
    fill(tools, zoomBtn, [['tweezers', '🥢 Пинцет'], ['needle', '💉 Игла от шприца']].map(([id, label]) =>
      h('button', { class: 'ws-tool' + (tool === id ? ' on' : ''), type: 'button', onclick: () => { tool = id; unselect(); paintTools(); say(id === 'needle' ? 'Игла в руке. Выбери погнутую ножку.' : 'Пинцет в руке. Им достают то, что застряло.'); } }, label)));
    lives.textContent = `Ножек погнуто: ${left} · права на ошибку: ${3 - strikes}`;
  };
  function unselect() { if (sel >= 0) cells[sel].classList.remove('sel'); sel = -1; gauge.hidden = true; press.hidden = true; }
  function pin(i, b) {
    if (finished) return;
    if (tool !== 'needle') return say('Пинцетом ножку не выпрямить: сломаешь. Возьми иглу.');
    if (!b.classList.contains('bent')) return say('Эта ножка ровная. Не трогай то, что работает.');
    if (hair && i === hairAt) return say('К этой ножке не подлезть: мешает что-то тонкое. Сначала убери это пинцетом.');
    unselect(); sel = i; b.classList.add('sel'); gauge.hidden = false; press.hidden = false;
    say('Маятник качается. Жми «Поддеть», когда метка в зелёной зоне: так рука не дрогнет.');
  }
  press.addEventListener('click', () => {
    if (sel < 0 || finished) return;
    const off = Math.abs(wave(performance.now()) - 0.5), b = cells[sel];
    if (off <= zone) {
      b.classList.remove('bent', 'sel'); b.setAttribute('aria-label', 'Ножка сокета'); left--; ding();
      sel = -1; gauge.hidden = true; press.hidden = true;
      say(left ? `Ножка встала ровно. Осталось: ${left}.` : 'Последняя ножка встала в строй.');
      check();
    } else if (off <= zone * 2) { tone(400, 0.06, { vol: 0.08 }); say('Почти. Ножка сдвинулась, но ещё кривая. Ещё раз, в зелёную зону.'); }
    else {
      strikes++; sfx.error();
      if (strikes >= 3) { finished = true; say('Хрусть. Ножка отломилась. Клиент пока не заметил… Берём сокет-донор и начинаем заново.'); later(restart, 2200); }
      else say(`Ай! Ножка опасно хрустнула. Осторожнее: права на ошибку осталось ${3 - strikes}.`);
    }
    paintTools();
  });
  function check() {
    paintTools();
    if (!left && !hair && !finished) { finished = true; unselect(); say('Сетка ровная, мусора нет. Ставим процессор: обе планки памяти на месте!'); later(done, 1000); }
    else if (!left && hair) say('Ножки ровные, но в сокете всё ещё что-то лежит.');
  }
  loop(() => { if (!gauge.hidden) mark.style.left = (wave(performance.now()) * 100) + '%'; });
  paintTools();
  stage.append(h('div', { class: 'ws-sock-scene' }, sock, h('div', { class: 'ws-aside' }, tools, gauge, press, lives)));
  say('Сокет LGA под лупой. Четыре ножки погнуты, и между ними что-то застряло.');
}

// ------------------------------------------------------------------ заказ 4 · ранг A · «Свистит и вздулось»
function sceneCaps({ stage, say, done, later }) {
  const side = () => (rnd(2) ? 'l' : 'r');
  const mk = (id, state) => { const minus = side(); return { id, type: 'cap', minus, cap: { state, stripe: minus }, known: false }; };
  const els = [mk('C1', 'ok'), mk('C2', 'swollen'), { id: 'L1', type: 'choke', whistle: false, taped: false }, mk('C3', 'ok'),
    mk('C4', 'short'), { id: 'L2', type: 'choke', whistle: true, taped: false }, mk('C5', 'swollen'), mk('C6', 'ok')];
  let tool = 'meter', hand = 'l', finished = false;
  const board = h('div', { class: 'ws-pcb' });
  const lcd = h('div', { class: 'ws-lcd' }, '—');
  const tools = h('div', { class: 'ws-tools' });
  const handBox = h('div', { class: 'ws-hand' });
  const test = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--sakura)' } }, '⚡ Включить плату');

  function paint() {
    fill(board, els.map(e => {
      let inner, cls = 'ws-el ' + e.type;
      if (e.type === 'choke') { cls += (e.whistle && !e.taped ? ' whistle' : '') + (e.taped ? ' taped' : ''); inner = h('span', { class: 'ws-choke' }, e.taped ? h('i', { class: 'ws-tape' }) : null); }
      else if (!e.cap) { cls += ' empty'; inner = h('span', { class: 'ws-pads' }); }
      else { cls += ' ' + e.cap.state + (e.known ? ' known' : ''); inner = h('span', { class: 'ws-can s-' + e.cap.stripe }); }
      return h('button', { class: cls, type: 'button', 'aria-label': e.id, onclick: () => use(e) }, inner,
        h('small', { class: 'ws-silk' + (e.type === 'cap' ? ' m-' + e.minus : '') }, e.id));
    }));
    fill(tools, [['meter', '📟 Мультиметр'], ['iron', '🔥 Паяльник'], ['tape', '🟦 Изолента']].map(([id, label]) =>
      h('button', { class: 'ws-tool' + (tool === id ? ' on' : ''), type: 'button', onclick: () => { tool = id; paint(); } }, label)));
    fill(handBox, h('small', {}, 'Новый конденсатор в руке:'), h('span', { class: 'ws-can s-' + hand }),
      h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => { hand = hand === 'l' ? 'r' : 'l'; tone(600, 0.04, { vol: 0.06 }); paint(); } }, '🔄 Повернуть'));
  }
  function use(e) {
    if (finished) return;
    if (tool === 'meter') {
      if (e.type === 'choke') { lcd.textContent = '0,1 Ом'; return say(`${e.id}: 0,1 Ом. Для катушки это норма.${e.whistle && !e.taped ? ' Но свистит так, что зубы ноют.' : ''}`); }
      if (!e.cap) { lcd.textContent = 'OL'; return say(`${e.id}: пусто. Тут должен стоять конденсатор.`); }
      const bad = ['swollen', 'short', 'blown'].includes(e.cap.state);
      if (bad) { e.known = true; lcd.textContent = '0,0 Ом ♪'; beep(); paint(); return say(`${e.id}: ПИИИП! Короткое замыкание.${e.cap.state === 'short' ? ' А с виду был как живой.' : ' Впрочем, по вздутой макушке и так видно.'} Под замену.`); }
      lcd.textContent = '∞ Ом'; return say(`${e.id}: щуп показал зарядку и ушёл в бесконечность. Живой.`);
    }
    if (tool === 'iron') {
      if (e.type === 'choke') return say('Дроссель паять не надо. Он не сломан, он просто свистит.');
      hiss();
      if (e.cap) { const was = e.cap.state; e.cap = null; e.known = false; paint(); return say(was === 'ok' || was === 'new' ? `${e.id} выпаян. Он был рабочий… Ну ничего, поставим новый.` : `${e.id} выпаян. Отверстия прочищены. На плате видна разметка: закрашенная сторона — минус.`); }
      e.cap = { state: 'new', stripe: hand }; paint();
      return say(`Новый конденсатор впаян в ${e.id}. Полоска на корпусе — это минус. Проверь, что она смотрит на закрашенную сторону разметки.`);
    }
    if (e.type !== 'choke') return say('Изолента на конденсаторе. Смело, но бесполезно.');
    if (e.taped) return say('Тут изолента уже есть. В два слоя — это уже искусство.');
    e.taped = true; tone(220, 0.07, { vol: 0.08 }); paint();
    say(e.whistle ? `${e.id} прижат синей изолентой. Свист оборвался на полуслове.` : `${e.id} и так молчал. Но с изолентой солиднее.`);
  }
  test.addEventListener('click', () => {
    if (finished) return;
    sfx.click();
    const caps = els.filter(e => e.type === 'cap');
    const hole = caps.find(e => !e.cap);
    if (hole) return say(`Плату включать рано: в ${hole.id} пусто.`);
    const wrong = caps.find(e => e.cap.state === 'new' && e.cap.stripe !== e.minus);
    if (wrong) {
      wrong.cap.state = 'blown'; sfx.boom(); salute(['🎊', '✨', '💥', '🎉'], 26); paint();
      return say(`ХЛОП! ${wrong.id} стоял наоборот и отсалютовал конфетти. Полоска — это минус. Выпаивай, ставь новый.`);
    }
    const bad = caps.find(e => ['swollen', 'short', 'blown'].includes(e.cap.state));
    if (bad) { sfx.error(); return say(bad.cap.state === 'short' ? 'Плата дёрнула вентилятором и ушла в защиту. Где-то остался пробитый конденсатор. Прозвони все мультиметром.' : `Плата не стартует: ${bad.id} всё ещё ${bad.cap.state === 'blown' ? 'взорван' : 'вздут'}.`); }
    const w = els.find(e => e.type === 'choke' && e.whistle && !e.taped);
    if (w) { tone(3900, 0.6, { type: 'sine', vol: 0.05 }); return say(`Плата завелась! Но ${w.id} свистит так, что во дворе оглядываются собаки. Нужна синяя изолента.`); }
    finished = true; sfx.beep(); say('Один короткий писк. Тишина. Плата 2008 года снова в строю.'); later(done, 1000);
  });
  paint();
  stage.append(h('div', { class: 'ws-caps-scene' }, board, h('div', { class: 'ws-aside' }, tools, lcd, handBox, test)));
  say('Кусок материнской платы. Вздутые видно глазом, но один бочонок может быть пробит и без этого. Начни с мультиметра.');
}

// ------------------------------------------------------------------ заказ 5 · ранг S · «Кирпич после грозы» (прищепка CH341A)
function sceneBrick({ stage, say, done, loop, later }) {
  let pin1 = rnd(2) ? 'l' : 'r', red = rnd(2) ? 'l' : 'r', clipped = false, hold = null, finished = false;
  const chip = h('div', { class: 'ws-soic' }, h('i', { class: 'ws-dot' }), h('span', {}, 'W25Q128'));
  const clip = h('div', { class: 'ws-clip' }, h('i', { class: 'ws-wire' }));
  const smoke = h('div', { class: 'ws-smoke', 'aria-hidden': 'true' });
  const area = h('div', { class: 'ws-flash-area' }, chip, clip, smoke);
  const act = h('div', { class: 'ws-acts' });
  const dump = h('div', { class: 'ws-dump' });
  const bar = h('i', {});
  const prog = h('div', { class: 'ws-prog', hidden: true }, bar);

  function paint() {
    chip.className = 'ws-soic p-' + pin1; clip.className = 'ws-clip r-' + red + (clipped ? ' on' : '');
    const got = keysFound();
    fill(dump, h('small', {}, 'Дамп прошивки Rev 2.0:'), KEYS.map(k => h('code', { class: got.includes(k.id) ? 'got' : '' }, got.includes(k.id) ? k.hex : '0x????')));
    if (!keysDone()) {
      fill(act, h('p', { class: 'ws-note' }, `Прошивать нечем: дамп старой прошивки собран не полностью (${got.length} из ${KEYS.length}). В мастерской его нет. Говорят, dmesg в терминале давно ворчит на такую же микросхему.`),
        h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--grape)' }, onclick: () => open('terminal') }, '⌨️ Открыть терминал'));
    } else if (!clipped) {
      fill(act, h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => { red = red === 'l' ? 'r' : 'l'; tone(600, 0.04, { vol: 0.06 }); paint(); } }, '🔄 Перевернуть прищепку'),
        h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--lemon)' }, onclick: attach }, '📎 Надеть прищепку'));
    } else {
      const w = h('button', { class: 'btn ws-write', type: 'button', style: { '--c': 'var(--danger)' } }, '✍️ WRITE (держать)');
      const start = e => { if (hold || finished) return; hold = { t0: performance.now(), x: e.clientX ?? 0, y: e.clientY ?? 0, key: e.type === 'keydown', slack: e.pointerType === 'touch' ? 18 : 6 }; prog.hidden = false; tone(880, 0.05, { vol: 0.06 }); say('Пишу… Не дыши и не шевели мышкой.'); };
      const stop = () => { if (hold && !finished) fail('Отпустил слишком рано. Запись оборвалась, микросхема в недоумении. Заново.'); };
      w.addEventListener('pointerdown', start); w.addEventListener('pointerup', stop); w.addEventListener('pointerleave', stop); w.addEventListener('pointercancel', stop);
      w.addEventListener('pointermove', e => { if (hold && !hold.key && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > hold.slack) fail('Дёрнулся! Прищепка соскочила с ножек. Поправь и начни запись заново.'); });
      w.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) start(e); } });
      w.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') stop(); });
      w.addEventListener('contextmenu', e => e.preventDefault());
      fill(act, w, prog, h('small', { class: 'muted' }, 'Нажми и держи пять секунд. Мышкой не двигать. Дальше — молитва.'));
    }
  }
  function fail(text) { hold = null; bar.style.width = '0%'; sfx.error(); say(text); }
  function attach() {
    if (red !== pin1) {
      unlock('smoke'); sfx.bsod();
      smoke.classList.remove('go'); void smoke.offsetWidth; smoke.classList.add('go');
      say('Красный провод оказался не на первой ножке. Пошёл волшебный сизый дым 💨. К счастью, сгорел программатор, а не микросхема. Берём запасной.');
      pin1 = rnd(2) ? 'l' : 'r'; red = rnd(2) ? 'l' : 'r';
      return later(paint, 900);
    }
    clipped = true; ding(); paint();
    say('Щёлк. Прищепка села на все восемь ножек, красный провод на первой. Программатор видит W25Q128.');
  }
  loop(() => {
    if (!hold || finished) return;
    const k = (performance.now() - hold.t0) / 5000;
    bar.style.width = Math.min(100, k * 100) + '%';
    if (k >= 1) {
      finished = true; hold = null;
      say('Erase… Write… Verify… OK! Контрольная сумма сошлась. С совестью тоже.');
      [660, 880, 1320].forEach((f, i) => tone(f, 0.12, { type: 'square', vol: 0.07, at: i * 0.1 }));
      later(done, 1300);
    }
  });
  paint();
  stage.append(h('div', { class: 'ws-brick-scene' }, area, h('div', { class: 'ws-aside' }, dump, act)));
  say(keysDone() ? 'Микросхема BIOS на плате-кирпиче. Точка на корпусе отмечает первую ножку. Красный провод прищепки должен прийти именно на неё.'
    : 'Плата-кирпич с микросхемой W25Q128. Прищепка готова, но прошивать пока нечем.');
  return { refresh: paint };
}

// ------------------------------------------------------------------ заказ 6 · ранг S · «Квадратики после майнера»
const RAILS = [
  ['12V', '1,4 кОм ↑', 'Растёт на глазах: заряжаются конденсаторы. Норма.'],
  ['5V', '3,2 кОм', 'Норма.'],
  ['3.3V', '410 Ом', 'Норма.'],
  ['1.8V', '760 Ом', 'Норма.'],
  ['PEX', '62 Ом', 'Норма.'],
  ['VCORE', '0,6 Ом', 'Мало? Нет: у ядра ГП сопротивление и должно быть в долях Ома. Норма.'],
  ['VMEM', '1,9 Ом', 'А вот это подозрительно. У линии памяти должны быть десятки Ом. Кто-то из банок памяти тянет линию вниз.'],
];
function sceneGpu({ stage, say, done, every, later }) {
  const bad = 1 + rnd(8);
  let step = 0, tool = 'meter', flux = false, temp = 25, inZone = 0, fixed = false, finished = false, running = false, probed = new Set();
  const lcd = h('div', { class: 'ws-lcd' }, '—');
  const log = h('pre', { class: 'ws-log' }, 'Стенд выключен.');
  const mems = Array.from({ length: 8 }, (_, i) => h('button', { class: 'ws-mem', type: 'button', 'aria-label': `Банка памяти M${i + 1}` }, 'M' + (i + 1)));
  const gpu = h('div', { class: 'ws-gpuchip' }, 'ГП');
  const card = h('div', { class: 'ws-card glitch' }, h('div', { class: 'ws-memrow' }, mems.slice(0, 3)), h('div', { class: 'ws-memmid' }, mems[7], gpu, mems[3]), h('div', { class: 'ws-memrow' }, mems.slice(4, 7).reverse()), h('div', { class: 'ws-fingers' }));
  const rails = h('div', { class: 'ws-rails' });
  const tools = h('div', { class: 'ws-tools' });
  const station = h('input', { type: 'range', min: '100', max: '500', step: '5', value: '100', 'aria-label': 'Температура фена' });
  const stLabel = h('b', {}, '100 °C');
  const chipT = h('b', { class: 'ws-temp' }, '25 °C');
  const ring = h('i', {});
  const heat = h('div', { class: 'ws-heat', hidden: true },
    h('label', {}, 'Фен: ', stLabel, station), h('div', {}, 'Чип: ', chipT, h('span', { class: 'muted' }, ' · коридор 220–235 °C')), h('div', { class: 'ws-prog' }, ring));
  const mats = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--sky)' } }, '🖥️ Стенд: запустить MATS');

  function paint() {
    fill(rails, RAILS.map(([name]) => h('button', { class: 'ws-rail' + (probed.has(name) ? ' seen' : ''), type: 'button', onclick: () => probe(name) }, name)));
    fill(tools, [['meter', '📟 Мультиметр'], ['flux', '🧴 Флюс-гель'], ['air', '🌡️ Термофен']].map(([id, label]) =>
      h('button', { class: 'ws-tool' + (tool === id ? ' on' : ''), type: 'button', onclick: () => { tool = id; heat.hidden = id !== 'air'; paint(); if (id === 'air') say(flux ? 'Фен в руке. Плавно поднимай температуру и удерживай чип в коридоре 220–235 °C пять секунд.' : 'Фен в руке. Но греть насухую нельзя: сначала флюс на нужную банку.'); } }, label)));
    mems.forEach((m, i) => { m.classList.toggle('flux', flux && i + 1 === bad); m.classList.toggle('bad', step >= 2 && i + 1 === bad && !fixed); m.classList.toggle('new', fixed && i + 1 === bad); });
    card.classList.toggle('glitch', !fixed);
  }
  function probe(name) {
    if (tool !== 'meter') return say('Линии питания прозванивают мультиметром.');
    const r = RAILS.find(x => x[0] === name);
    probed.add(name); lcd.textContent = r[1]; tone(1200, 0.04, { vol: 0.05 });
    if (name === 'VMEM') { beep(); if (step < 1) step = 1; }
    say(`${name}: ${r[1]}. ${r[2]}${name === 'VMEM' ? ' Ставь карту на стенд и запускай MATS: он покажет, какая именно.' : ''}`);
    paint();
  }
  mats.addEventListener('click', async () => {
    if (running || finished) return;
    if (step < 1) return say('Сначала прозвони линии питания. Вслепую на стенд карту не ставят: вдруг там короткое.');
    running = true; sfx.beep();
    const lines = ['ЖелезоMATS 4.5 · тест видеопамяти', 'Адаптер: ПиксельФорс 60 Ти · 8 ГБ GDDR6', ''];
    log.textContent = lines.join('\n');
    for (let i = 1; i <= 8; i++) {
      await new Promise(r => later(r, 260));
      const fail = i === bad && !fixed;
      lines.push(`M${i} (U${i})  ${fail ? 'FAIL  ' + (700 + rnd(900)) + ' ошибок' : 'OK'}`);
      log.textContent = lines.join('\n'); log.scrollTop = log.scrollHeight;
      fail ? sfx.error() : tone(900, 0.03, { vol: 0.04 });
    }
    running = false;
    if (fixed) { lines.push('', 'Ошибок: 0. Память исправна.'); log.textContent = lines.join('\n'); finished = true; say('MATS прошёл без единой ошибки. Квадратики исчезли.'); return later(done, 1100); }
    lines.push('', `Ошибки в банке M${bad}. Остальные чистые.`); log.textContent = lines.join('\n');
    if (step < 2) step = 2;
    paint(); say(`MATS ругается на банку M${bad}. Её и меняем: флюс вокруг чипа, потом термофен.`);
  });
  mems.forEach((m, i) => m.addEventListener('click', () => {
    if (finished) return;
    if (tool === 'meter') return say('Банку памяти щупом не проверить. Щуп — для линий питания, банки ищет MATS.');
    if (step < 2) return say('Какую банку трогать, пока неизвестно. Сначала диагностика: мультиметр, потом MATS.');
    if (i + 1 !== bad) return say(`M${i + 1} здорова. MATS ругался на M${bad}.`);
    if (tool === 'flux') { flux = true; sfx.squish(); paint(); return say('Флюс-гель лёг вокруг чипа. Теперь термофен.'); }
    say(flux ? 'Фен уже направлен на эту банку. Поднимай температуру ползунком.' : 'Без флюса шарики не поплывут. Сначала флюс-гель.');
  }));
  station.addEventListener('input', () => { stLabel.textContent = station.value + ' °C'; });
  let last = performance.now();
  every(() => {
    const now = performance.now(), dt = Math.min(0.6, (now - last) / 1000); last = now;
    if (fixed || finished) return;
    const on = tool === 'air' && flux;
    // фен с цифровым дисплеем (радиорынок) держит температуру ровно; обычный гуляет на несколько градусов
    const target = on ? Math.max(25, +station.value * 0.62 + (hasItem('airpro') ? 0 : Math.sin(now / 1100) * 4)) : 25;
    temp += (target - temp) * Math.min(1, dt / 1.3);
    chipT.textContent = Math.round(temp) + ' °C';
    const ok = temp >= 220 && temp <= 235;
    chipT.className = 'ws-temp' + (ok ? ' ok' : temp > 235 ? ' hot' : '');
    if (temp > 300) {
      temp = 25; inZone = 0; station.value = '100'; stLabel.textContent = '100 °C'; ring.style.width = '0%'; sfx.boom();
      return say('Текстолит пошёл пузырями! Перегрел за 300 °C. Берём карту-донора, флюс уже нанесён. Аккуратнее с ползунком.');
    }
    inZone = ok ? inZone + dt : 0;
    ring.style.width = Math.min(100, inZone / 5 * 100) + '%';
    if (inZone >= 5) {
      fixed = true; ding(); heat.hidden = true; tool = 'meter'; paint();
      say(`Шарики поплыли, старая банка снята, новая села на место и сама выровнялась. M${bad} заменена. Остуди и проверь на стенде.`);
    }
  }, 100);
  paint();
  stage.append(h('div', { class: 'ws-gpu-scene' }, h('div', {}, card, h('small', { class: 'muted ws-cap' }, 'ПиксельФорс 60 Ти без охлаждения')),
    h('div', { class: 'ws-aside' }, tools, h('small', {}, 'Точки питания:'), rails, lcd, heat, mats, log)));
  say('Видеокарта после майнинга: артефакты квадратиками. Порядок такой: прозвонить линии питания → стенд и MATS → флюс → фен → снова MATS.');
}

// ------------------------------------------------------------------ доска заказов
const ORDERS = [
  { id: 'power', rank: 'E', icon: '🔌', av: '👩', title: 'Вообще не включается', client: 'Марина Сергеевна', need: 0, scene: scenePower,
    quote: 'Вчера только пыль за ним протёрла, а сегодня не включается! Муж уже смотрит новую видеокарту за сто пятьдесят тысяч…',
    thanks: 'Ой. И всё? А муж уже хотел новую видеокарту покупать… Не говорите ему!' },
  { id: 'film', rank: 'D', icon: '✈️', av: '🥵', title: 'Ревёт как Боинг на взлёте', client: 'Горячий Парень', need: 0, scene: sceneFilm,
    quote: 'Греется до 99 градусов и воет, хотя кулер новый! Пасты я не пожалел, честно.',
    thanks: 'То есть оно всё это время было в плёнке?.. Только на форуме не рассказывай.' },
  { id: 'socket', rank: 'B', icon: '🔍', av: '👷', title: 'Чистил сокет зубной щёткой', client: 'Самоделкин', need: 2, scene: sceneSocket,
    quote: 'Теперь не видит половину памяти. Щётка была мягкая! Я проверял на себе.',
    thanks: 'Двухканал вернулся! Щётку я выбросил. Ну, почти: ей теперь чищу клавиатуру.',
    help: 'Лупа подсвечивает погнутые ножки. Пинцетом достают мусор, иглой от шприца выпрямляют ножки.\n\nИгла надевается на ножку, как трубочка. Поддевай, когда маятник в зелёной зоне. Три грубые ошибки — и ножка отломится.' },
  { id: 'caps', rank: 'A', icon: '🛢️', av: '💡', title: 'Свистит и вздулось', client: 'Ламповый Резистор', need: 2, scene: sceneCaps,
    quote: 'Материнка 2008 года. Свистит дроссель, бочонки надулись. Новую не предлагать: эта мне как родная.',
    thanks: 'Тишина… И запустилась с первого раза! Ну, со второго. Но это у неё традиция.',
    help: 'Мультиметром в режиме прозвонки касаются выводов. Пищит — короткое замыкание, под замену. Вздутая макушка — тоже под замену, даже если не пищит.\n\nУ электролита есть полярность. Полоска на корпусе — минус. На плате закрашенная половина кружка — тоже минус. Перепутаешь — хлопнет.\n\nСвист дросселя не поломка: витки вибрируют. Лечится каплей лака или синей изолентой.' },
  { id: 'brick', rank: 'S', icon: '🧱', av: '🦉', title: 'Кирпич после грозы', client: 'Красноглазик', need: 4, scene: sceneBrick,
    quote: 'Обновлял BIOS в грозу. Кот выдернул шнур. Теперь это не плата, а кирпич с подсветкой.',
    thanks: 'Она пищит! Один короткий! Ты волшебник с прищепкой. А коту я купил отдельный шнур.',
    help: 'Программатор CH341A читает и пишет микросхему BIOS прямо на плате, через прищепку на восемь ножек.\n\nПервая ножка микросхемы отмечена точкой на корпусе. Красный провод шлейфа прищепки должен прийти на неё. Наоборот — пойдёт сизый дым.\n\nДля прошивки нужен дамп: копия старой прошивки. В мастерской его нет, добывать придётся самому. Говорят, dmesg в терминале давно ворчит на такую же микросхему.' },
  { id: 'gpu', rank: 'S', icon: '🎮', av: '🧔', title: 'Квадратики после майнера', client: 'Пыльный Радиатор', need: 4, scene: sceneGpu,
    quote: 'Взял видеокарту с рук. Продавец клялся: не майнила, на ней бабушка пасьянс раскладывала. Артефачит квадратиками.',
    thanks: 'Квадратики ушли! Бабушке продавца передам привет. И её ферме тоже.',
    help: 'Ориентиры для прозвонки (карта без питания, один щуп на землю). На разных платах цифры гуляют, на живой карте сверяйся со схемой:\n\n12V — от сотен Ом до кОм, растёт (заряд ёмкостей)\n5V — единицы кОм\n3.3V — сотни Ом\n1.8V — сотни Ом\nPEX — десятки Ом\nVCORE (ядро) — доли Ома, это норма, а не КЗ\nVMEM (память) — десятки Ом; единицы Ом — подозревай память\n\nMATS — тест видеопамяти на стенде: показывает, в какой банке ошибки.\n\nЗамена чипа: флюс-гель вокруг, прогрев феном 220–235 °C около пяти секунд. Недогрел — шарики не расплавятся. За 300 °C текстолит пойдёт пузырями.' },
];
const ALL = [...ORDERS, ...ORDERS2, ...ORDERS3];
const isShift = o => SHIFT_IDS.includes(o.id);
const isSeasonal = o => ORDERS3.includes(o);
const isBuild = o => BUILD_ORDERS.includes(o);
const isShop = o => o === SHOP || o === SHOP_NEW;
const isStand = o => o === STAND || isShop(o);               // без клиента, звания и общей кассы
const unlockedAt = o => (o.fix ? !o.lock() : isStand(o) || allOpen() ? true : isBuild(o) ? buildOpen(o) : isSeasonal(o) ? nySeason() : isShift(o) ? shiftOpen() && shiftDone().length >= o.need : repairsDone().length >= o.need);
const FORUM = 'https://форум.железо';
// заказ дня каждый день новый, поэтому в общий список не входит и собирается при обращении
const isDaily = o => o.id === 'daily';
const findOrder = id => (id === 'daily' ? dailyOrder() : id === 'stand' ? STAND : id === 'shop' ? SHOP : id === 'shop-new' ? SHOP_NEW : ALL.find(x => x.id === id) || BUILD_ORDERS.find(x => x.id === id));

// Непробитые чеки: работа сделана, а записать её не вышло. Места в хранилище как раз и нет, поэтому ждут они в памяти страницы:
// закрытый Верстак, другой заказ и перезагрузка ОС их не стирают, пробить можно с доски. Ключ — заказ, у заказа дня ещё и день
const dues = new Map(), dueKey = o => o.id + (o.day || '');
const owe = (o, res) => { if (res) dues.set(dueKey(o), { o, res }); else dues.delete(dueKey(o)); hold('чек', dues.size > 0); };
bus.on('reset', () => { dues.clear(); hold('чек', false); });
const hm = ms => `${Math.floor(ms / 3600e3)} ч ${Math.floor(ms % 3600e3 / 60e3)} мин`;

registerApp({
  id: 'workshop', title: 'Верстак ремонтника', icon: '🧰', w: 940, h: 640, color: 'peach',
  render(body, win, args = {}) {
    needCss('css/os12.css');
    let cur = null, token = 0, cleanups = [], api = null;
    const board = h('div', { class: 'ws-board' });
    const bench = h('div', { class: 'ws-bench' });
    const root = h('div', { class: 'ws' }, board, bench);
    body.append(root);

    let busy = false, book = false;                            // book — справочник уже открыт: двойной щелчок второго не зовёт
    // safe — победа уже оплачена или лежит непробитым чеком, на столе доигрывает праздник; live — что сейчас в руках; gone — окно закрыли
    let safe = false, live = null, gone = false, asking = null;
    const grip = x => { busy = x; hold(win, x); win.guard = atRisk() ? leave : null; };
    // Пропадёт ли начатое, если уйти со стола. У сборки под заказ черновик переживает уход, у ремонтов и уроков его нет
    const atRisk = () => busy && !(live && isBuild(live));
    // один вопрос на все выходы: крестик, другая карточка, «К заказам»
    const leave = () => asking ||= dialog({ title: 'На верстаке начатый ремонт', icon: '🧰', text: 'Недоделанный ремонт не сохраняется: уйдёшь сейчас — придётся начинать заново.', buttons: [{ label: 'Сначала доделаю', value: false }, { label: 'Всё равно уйти', value: true }] })
      .then(v => v === true).finally(() => { asking = null; });
    const unless = fn => { if (!atRisk()) return fn(); leave().then(ok => { if (ok && !gone) fn(); }); };
    const home = () => unless(() => { stopScene(); cur = null; blank(); renderBoard(); });
    // карточка на доске. Та, что уже на столе, начатое не сбрасывает: для этого есть «Начать заново»
    const pick = id => { if (live && cur === id && !isShop(live) && (!live.day || live.day === dailyInfo().day)) return; unless(() => openOrder(id)); };
    const lap = laptopShelf({ win, body, root, board, bench, renderBoard, openOrder, pick, settled, say0: t => say0(t), cur: () => cur, busy: atRisk, cash, noCash, payLine: (...a) => payLine(...a), forumBtn: () => forumBtn(), stopScene, home });
    // по каналу на соседний экран начатое не уедет: спросит js/wow/multi.js
    win.stay = () => (atRisk() || dues.size || loose.any() ? 'На верстаке незаконченная работа, и живёт она только в этом окне. Закончи её, и он переедет.' : '');

    function stopScene() { live = null; safe = false; grip(false); token++; cleanups.forEach(f => { try { f(); } catch { /* */ } }); cleanups = []; api = null; }

    const purse = () => h('div', { class: 'ws-purse', title: 'Шайбы платят клиенты. Тратятся на радиорынке' }, h('span', {}, `💰 ${money(coins())}`),
      h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--peach)' }, onclick: () => open('browser', { url: SHOP_URL }) }, '🛒 Радиорынок'));
    function renderBoard() {
      if (lap.on()) return fill(board, lap.tabs(), dueCards(), purse(), lap.cards());
      const got = repairsDone(), got2 = shiftDone(), rank = masterRank();
      const got3 = buildsDone(), skilled = got.length + got2.length + got3.length + seasonalDone().length > 0 || dailyInfo().total > 0;
      const card = o => {
        const night = isShift(o), build = isBuild(o), mine = build ? got3 : isSeasonal(o) ? seasonalDone() : night ? got2 : got;
        const fixed = mine.includes(o.id), openOk = unlockedAt(o);
        return h('button', { type: 'button', class: 'ws-order' + (o.id === cur ? ' on' : '') + (fixed ? ' fixed' : '') + (openOk ? '' : ' locked'),
          onclick: () => (openOk ? pick(o.id) : say0(build ? `Эту сборку доверят после ${o.need} сданных. Сейчас: ${got3.length}.` : night ? `Этот заказ доверят, когда закроешь ночных: ${o.need}. Сейчас: ${got2.length}.` : `Этот заказ доверят после ${o.need} выполненных. Сейчас: ${got.length}.`)) },
        h('span', { class: 'ws-rank r-' + o.rank }, o.rank), h('span', { class: 'ws-oi' }, openOk ? o.icon : '🔒'),
        h('span', { class: 'ws-ot' }, h('b', {}, openOk ? `«${o.title}»` : build ? 'Сборка посложнее' : 'Заказ посложнее'),
          h('small', {}, openOk ? (build ? `${o.client} · ${money(o.budget)}` : o.client) : build ? `откроется после ${o.need} сборок` : night ? `нужно ночных заказов: ${o.need}` : `откроется после ${o.need} заказов`)),
        fixed ? h('span', { class: 'ws-ok' }, '✅') : null);
      };
      fill(board, lap.tabs(), dueCards(),
        h('div', { class: 'ws-me' }, h('div', { class: 'ws-badge' }, rank.letter), h('div', {}, h('small', {}, 'Твоё звание'), h('b', {}, rank.title),
          h('div', { class: 'bar' }, h('i', { style: { width: (got.length / ORDERS.length * 100) + '%', '--c': 'var(--peach)' } })))),
        purse(),
        lap.lesson(skilled, true),
        h('div', { class: 'ws-h' }, '📅 Заказ дня'),
        (() => {
          const di = dailyInfo(), dz = dailyOrder();
          return h('button', { type: 'button', class: 'ws-order daily' + (cur === 'daily' ? ' on' : '') + (di.done ? ' fixed' : ''), onclick: () => pick('daily') },
            h('span', { class: 'ws-rank' }, '📅'), h('span', { class: 'ws-oi' }, dz.icon),
            h('span', { class: 'ws-ot' }, h('b', {}, di.done ? 'Сегодняшний закрыт' : 'Диагностика на стенде'),
              h('small', {}, di.done ? `новый через ${hm(msToNext())}${di.streak > 1 ? ` · дней подряд: ${di.streak}` : ''}` : `${dz.client}${di.streak ? ` · дней подряд: ${di.streak}` : ''}`)),
            di.done ? h('span', { class: 'ws-ok' }, '✅') : null);
        })(),
        h('div', { class: 'ws-h' }, '📋 Доска заказов'),
        ORDERS.map(card),
        nySeason() || allOpen() ? [h('div', { class: 'ws-h ws-h2' }, '🎄 Сезонный заказ'), ORDERS3.map(card), h('small', { class: 'muted' }, 'Только до 10 января. Доверяют всем: праздник.')] : null,
        // вторая смена: открывается после двух заказов основной доски, до этого — одна запертая карточка без названий
        h('div', { class: 'ws-h ws-h2' }, '🌙 Вторая смена'),
        shiftOpen() || allOpen() ? [
          h('div', { class: 'ws-sheet', title: 'Табель второй смены: отметка за каждый ночной заказ' }, h('small', {}, 'Табель смены'),
            h('div', {}, ORDERS2.map(o => h('span', { class: 'ws-stamp' + (got2.includes(o.id) ? ' got' : '') }, got2.includes(o.id) ? o.icon : '·')))),
          ORDERS2.map(card),
        ] : h('button', { type: 'button', class: 'ws-order locked', onclick: () => say0(`Ночных клиентов доверят после ${SHIFT_NEED} выполненных заказов. Сейчас: ${got.length}.`) },
          h('span', { class: 'ws-rank' }, '?'), h('span', { class: 'ws-oi' }, '🔒'),
          h('span', { class: 'ws-ot' }, h('b', {}, 'Мастерская работает и ночью'), h('small', {}, `откроется после ${SHIFT_NEED} заказов`))),
        // 1.6: сборка под заказ. Детали оплачивает клиент, мастеру — плата за работу и сдача; вместо звания — накладные
        h('div', { class: 'ws-h ws-h2' }, '🖥️ Сборка под заказ'),
        h('div', { class: 'ws-sheet bsheet', title: 'Накладные: отметка за каждую сданную сборку' }, h('small', {}, 'Накладные'),
          h('div', {}, BUILD_ORDERS.map(o => h('span', { class: 'ws-stamp' + (got3.includes(o.id) ? ' got' : '') }, got3.includes(o.id) ? o.icon : '·')))),
        h('button', { type: 'button', class: 'ws-order stand' + (cur === 'stand' ? ' on' : ''), onclick: () => pick('stand') },
          h('span', { class: 'ws-rank' }, '🔧'), h('span', { class: 'ws-oi' }, '🖥️'),
          h('span', { class: 'ws-ot' }, h('b', {}, 'Свой стенд'), h('small', {}, 'без клиента и бюджета, как раньше «Собери ПК»'))),
        BUILD_ORDERS.map(card),
        shopCards(cur, pick),
        // соседние приборы: платы под щуп живут в Осциллографе, системник целиком — на 3D-стенде
        h('div', { class: 'ws-near muted' }, 'Без клиента:',
          h('button', { type: 'button', onclick: () => open('scope', { src: 'bench' }) }, '🔬 прозвонить плату'),
          h('button', { type: 'button', onclick: () => open('case3d') }, '🧊 разобрать 3D-системник')),
        lap.lesson(skilled, false),
        h('p', { class: 'ws-foot muted' }, 'Поломки выдуманы, приёмы настоящие. Коврик антистатический, изолента синяя.'));
    }
    const dueCards = () => [...dues.values()].map(({ o, res }) => h('button', { type: 'button', class: 'ws-order daily', onclick: () => unless(() => punch(o, res)) },
      h('span', { class: 'ws-rank' }, '🧾'), h('span', { class: 'ws-oi' }, o.icon), h('span', { class: 'ws-ot' }, h('b', {}, 'Чек ещё не пробит'), h('small', {}, `«${o.title}»`))));
    const say0 = text => { sfx.error(); bus.emit('toast', { icon: '🔒', title: 'Рано', text }); };

    function blank() {
      grip(false);
      root.classList.remove('working', 'night', 'fxs', 'uch');
      fill(bench, h('div', { class: 'ws-blank' }, h('div', { class: 'ws-kit' }, '🧰'),
        h('b', {}, 'Сервисный центр «У Железячницы»'),
        h('p', {}, 'На верстаке коврик для пайки, мультиметр, паяльник, фен, лупа и синяя изолента. Клиенты уже несут своё железо. Выбери заказ на доске слева.'),
        h('div', { class: 'ws-kitrow' }, '📟', '🔥', '🌡️', '🔍', '🥢', '🟦', itemsOf('tool').filter(i => hasItem(i.id)).map(i => i.icon))));
    }

    const take = o => { stopScene(); lap.turn(!!o.fix && !o.pc); cur = o.id; root.classList.add('working'); root.classList.toggle('night', isShift(o)); root.classList.toggle('fxs', !!o.fix && !o.pc); root.classList.toggle('uch', !!o.pc); };
    const punch = (o, res) => { take(o); finish(o, res); };
    // сама она ни о чём не спрашивает: гость приходит сюда через pick, а дальше — «Начать заново», ссылки и кнопки итога
    function openOrder(id) {
      const due = dues.get(id === 'daily' ? id + dailyInfo().day : id);
      if (due) return punch(due.o, due.res);               // этот заказ уже сделан, осталась касса
      const o = lap.order(id) || findOrder(id);
      if (!o || !unlockedAt(o)) return;
      take(o);
      const my = token;
      const stage = h('div', { class: 'ws-stage' });
      // руки уже в железе: закрыть вкладку молча теперь нельзя. Пара щелчков из любопытства — ещё не ремонт
      let touched = 0;
      const job = isDaily(o) ? { ...o, day: dailyInfo().day } : o;       // заказ дня открыли сегодня, а сдать могут и завтра
      live = job;
      if (!isStand(o)) for (const ev of ['pointerdown', 'keydown']) stage.addEventListener(ev, () => { if (alive() && ++touched >= 3 && !busy && !safe) grip(true); }, true);
      const line = h('div', { class: 'ws-say', 'aria-live': 'polite' });
      const say = text => { line.textContent = text; };
      const alive = () => my === token && body.isConnected;
      // Победа уже на экране, дальше только праздник: платим сейчас, а итог покажет done. Сцены говорят о победе так: later(done, пауза)
      let paid = null;
      const won = (res = {}) => { if (alive() && !paid && !o.fix && !isStand(o)) settled(job, res, paid = pay(job, res)); };
      const later = (fn, ms) => { if (fn === done) won(); const t = setTimeout(() => { if (alive()) fn(); }, ms); cleanups.push(() => clearTimeout(t)); };
      const every = (fn, ms) => { const t = setInterval(() => { if (alive()) fn(); else clearInterval(t); }, ms); const stop = () => clearInterval(t); cleanups.push(stop); return stop; };
      const loop = fn => { let raf = 0; const tick = t => { if (!alive()) return; fn(t); raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); cleanups.push(() => cancelAnimationFrame(raf)); };
      const restart = () => openOrder(id);
      const done = res => { if (alive()) finish(job, { ...res, ...(paid && { paid }) }); };
      fill(bench,
        h('div', { class: 'ws-client' }, h('span', { class: 'ws-av' }, o.av),
          h('div', { class: 'ws-quote' }, h('b', {}, o.client, ' ', h('span', { class: 'ws-rank r-' + o.rank }, o.fix ? o.pill : isDaily(o) ? 'Заказ дня' : isSeasonal(o) ? 'Сезонный' : isShop(o) ? 'Лавка' : isStand(o) ? 'Без заказа' : isBuild(o) ? 'Сборка · ' + o.rank : 'Ранг ' + o.rank)), h('p', {}, isStand(o) ? o.quote : `«${o.quote}»`))),
        stage, line,
        h('div', { class: 'ws-bar' },
          h('button', { class: 'btn sm ws-back', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: home }, '← К заказам'),
          h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: restart }, '↩ Начать заново'),
          o.help ? h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--lemon)' }, onclick: async () => { if (book) return; book = true; try { await dialog({ title: 'Справочник мастера', icon: '📖', text: o.help, w: 680 }); } finally { book = false; } } }, '📖 Справочник') : null));
      try { const kit = { stage, say, done, won, later, every, loop, restart }, play = (sid, cb) => { stage.replaceChildren(); ORDERS.find(x => x.id === sid).scene({ ...kit, won: undefined, done: () => later(cb, 1600) }); };      // гарантия чинится теми же сценами
        api = o.scene(isShop(o) ? { ...kit, play, again: () => openOrder('shop'), goShop: () => openOrder('shop'), goNew: () => openOrder('shop-new'), forum: () => open('browser', { url: FORUM }) } : o.fix ? { ...kit, alive, off: fn => cleanups.push(fn) } : kit) || null; }
      catch (e) { console.error(e); say('Инструмент упал под верстак. Попробуй начать заново.'); }
      renderBoard();
    }

    // после ремонта клиент идёт рассказывать о нём на форум (темы появляются там сами: web/forum/gossip.js)
    const forumBtn = () => h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--sky)' }, onclick: () => open('browser', { url: FORUM }) }, '💬 Что пишут на форуме');

    // Касса: отметка о заказе и деньги пишутся одной операцией, всё или ничего. Порознь авария между ними отняла бы первую
    // оплату насовсем, а второе окно получило бы её ещё раз. Первый ли это ремонт, решаем там же, по свежему хранилищу.
    // pay(first) → сколько; more(first) → что ещё записать тем же чеком. → { first, sum } или null, если не записалось ничего
    function cash(key, id, pay, more) {
      let out = null;
      const ok = globalThis.zosWorld.tx(get => {
        const v = get(key, []), had = Array.isArray(v) ? v : [], first = !had.includes(id);
        out = { first, sum: pay(first) };
        return { ...(first ? { [key]: [...had, id] } : null), ...more?.(first), coins: coins(get) + out.sum };
      });
      if (!ok) return null;
      bus.emit('coins', coins());
      return out;
    }
    // достижения раздают те же функции, что довыдают их при входе: закроют вкладку раньше — ничего не пропадёт
    const reward = fn => setTimeout(fn, 1200);
    const payLine = (r, what = 'Клиент заплатил') => h('p', { class: 'ws-pay' }, r.first ? `💰 ${what}: ${money(r.sum)}.` : `💰 Чаевые за повторный заказ: ${money(r.sum)}.`);
    // чек не пробился: работа не пропала, сдать её можно ещё раз
    function noCash(o, res) {
      stopScene();
      owe(o, res);
      sfx.error();
      fill(bench, h('div', { class: 'ws-done' },
        h('div', { class: 'ws-kit' }, '🧾'), h('b', {}, 'Касса зажевала ленту'),
        h('div', { class: 'ws-client' }, h('span', { class: 'ws-av' }, o.av), h('div', { class: 'ws-quote' }, h('b', {}, o.client), h('p', {}, '«Я подожду. Деньги вот, в кулаке. Без чека не отдам: я такое уже проходил».'))),
        h('p', { class: 'ws-why' }, 'Браузер не даёт ничего записать: скорее всего, кончилось место. Ни отметки, ни оплаты пока нет, но работа сделана. Убери с рабочего стола лишние документы и пробей чек ещё раз.'),
        h('div', { class: 'ws-bar' },
          h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => finish(o, res) }, '🧾 Пробить чек ещё раз'),
          h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: home }, '📋 К доске заказов'))));
      renderBoard();
    }
    // касса ответила в миг победы: уйти со стола теперь можно без потерь, даже если чек не пробился
    function settled(o, res, r) { safe = true; grip(false); owe(o, r ? null : res); renderBoard(); }

    // Заказ взяли вчера, а сдают после полуночи: засчитываем за вчера, сегодняшний остаётся нетронутым
    function ledger(day) {
      const d = dailyInfo();
      if (!day || day === d.day) return d;
      const s = store.get('daily', null) || {}, eve = new Date(Date.parse(day) - 864e5).toISOString().slice(0, 10);
      return { day, done: s.last >= day, streak: s.last === eve ? s.streak || 0 : 0, total: s.total || 0 };
    }
    // заказ дня: платят один раз в сутки, за серию дней подряд — надбавка
    function payDaily(o, res) {
      let was = false, bonus = 0, fee = 0;
      const ok = globalThis.zosWorld.tx(get => {
        bonus = fee = 0;
        get('daily', null);                                // dailyInfo читает сама, мимо get: пусть сверка всё же видит этот ключ
        const d = ledger(o.day);                           // соседнее окно могло закрыть этот заказ раньше
        if (was = d.done) return null;
        const streak = d.streak + 1;
        bonus = 10 * Math.min(5, streak - 1); fee = Math.max(0, Math.round(res.pay + bonus));
        return { daily: { day: d.day, done: true, pay: res.pay, last: d.day, streak, total: d.total + 1 }, coins: coins(get) + fee };
      });
      if (!ok && !was) return null;
      const info = dailyInfo();
      if (!was) { bus.emit('coins', coins()); bus.emit('daily', info.streak); reward(syncDaily); }
      return { was, bonus, fee, info };
    }
    function finishDaily(o, res, { was, bonus, fee, info }) {
      const late = !!o.day && o.day !== info.day;
      stopScene();
      sfx.achievement();
      if (!was) salute(['🩺', '✨', '🔩', '💰'], 26);
      fill(bench, h('div', { class: 'ws-done' },
        h('div', { class: 'ws-kit' }, '🩺'), h('b', {}, 'Диагноз верный'),
        h('div', { class: 'ws-client' }, h('span', { class: 'ws-av' }, o.av), h('div', { class: 'ws-quote' }, h('b', {}, o.client), h('p', {}, `«${o.thanks}»`))),
        h('p', { class: 'ws-why' }, res.why),
        h('p', { class: 'muted' }, `Шагов диагностики: ${res.steps}${res.wrong ? ` · неверных диагнозов: ${res.wrong}` : ''}.`),
        was ? h('p', { class: 'muted' }, late ? 'Этот системник уже забрали и оплатили. Но диагноз верный, приятно.' : 'Сегодняшний заказ уже оплачен. Диагноз тот же, но практика лишней не бывает.')
          : h('p', { class: 'ws-pay' }, `💰 Гонорар: ${money(fee)}${bonus ? ` (из них ${bonus} — надбавка за дни подряд: ${info.streak})` : ''}.`),
        late ? h('p', { class: 'muted' }, 'Пока ты разбирался, наступил новый день. Этот заказ засчитан за прошлый, а на стенде уже стоит свежий.')
          : h('p', { class: 'muted' }, `Следующий системник поставят на стенд через ${hm(msToNext())}. Поломка у всех гостей одна и та же: можно сравнить, кто управился быстрее.`),
        h('div', { class: 'ws-bar' },
          h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => { cur = null; blank(); renderBoard(); } }, '📋 К доске заказов'),
          h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => open('browser', { url: SHOP_URL }) }, '🛒 На радиорынок'))));
      renderBoard();
    }

    // заказ второй смены: звание не растёт, в табеле появляется отметка
    function finishShift(o, res, r) {
      const { first } = r, got2 = shiftDone();
      stopScene();
      sfx.achievement();
      if (first) salute(['🌙', '✨', '🔩', '⭐'], 30);
      fill(bench, h('div', { class: 'ws-done' },
        h('div', { class: 'ws-kit' }, '🌙'), h('b', {}, `Заказ «${o.title}» закрыт`),
        h('div', { class: 'ws-client' }, h('span', { class: 'ws-av' }, o.av), h('div', { class: 'ws-quote' }, h('b', {}, o.client), h('p', {}, `«${res.thanks || o.thanks}»`))),
        o.after ? h('p', { class: 'ws-up' }, o.after) : null,
        payLine(r, o.id === 'drill' ? 'Клиент заплатил за диагностику' : 'Клиент заплатил'),
        first ? h('p', { class: 'ws-up' }, `В табеле второй смены новая отметка: ${got2.length} из ${ORDERS2.length}.`, got2.length >= ORDERS2.length ? ' Табель закрыт. Загляни в почту.' : '')
          : h('p', { class: 'muted' }, 'Повторный заказ. Отметка в табеле уже стоит.'),
        first ? h('p', { class: 'muted' }, 'Клиент ушёл, набирая что-то в телефоне. Кажется, на форум.') : null,
        h('div', { class: 'ws-bar' },
          h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => { cur = null; blank(); renderBoard(); } }, '📋 К доске заказов'),
          h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => openOrder(o.id) }, '↩ Починить ещё раз'),
          first ? forumBtn() : null)));
      renderBoard();
    }

    // сезонный заказ: ни звания, ни табеля — только праздник и то, что клиент оставил на память
    function finishSeasonal(o, res, r) {
      const { first } = r;
      stopScene();
      sfx.achievement();
      if (first) salute(['🎄', '✨', '❄️', '💡'], 40);
      fill(bench, h('div', { class: 'ws-done' },
        h('div', { class: 'ws-kit' }, '🎄'), h('b', {}, `Заказ «${o.title}» выполнен`),
        h('div', { class: 'ws-client' }, h('span', { class: 'ws-av' }, o.av), h('div', { class: 'ws-quote' }, h('b', {}, o.client), h('p', {}, `«${o.thanks}»`))),
        first && o.after ? h('p', { class: 'ws-up' }, o.after) : h('p', { class: 'muted' }, 'Повторный заказ. Праздник тот же, лента другая.'),
        payLine(r),
        h('div', { class: 'ws-bar' },
          h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => { cur = null; blank(); renderBoard(); } }, '📋 К доске заказов'),
          h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => openOrder(o.id) }, '↩ Починить ещё раз'),
          h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--sakura)' }, onclick: () => open('pet') }, '🌸 К Сервер-тян'))));
      renderBoard();
    }

    // сборка под заказ: звание не растёт, в накладных появляется отметка; за повторную — четверть и без сдачи
    function finishBuild(o, res, r) {
      const { first, before } = r, { fee, tip } = buildPay(o, res, first), exact = res.cost === o.budget;
      const n = buildsDone().length, more = first && BUILD_ORDERS.some(x => x.need > before && x.need <= n);
      stopScene();
      sfx.achievement();
      if (first) salute(['🖥️', '✨', '🔩', '📦'], 30);
      fill(bench, h('div', { class: 'ws-done' },
        h('div', { class: 'ws-kit' }, '📦'), h('b', {}, `Сборка «${o.title}» сдана`),
        h('div', { class: 'ws-client' }, h('span', { class: 'ws-av' }, o.av), h('div', { class: 'ws-quote' }, h('b', {}, o.client), h('p', {}, `«${o.thanks}»`))),
        h('p', { class: 'muted' }, `Детали на ${money(res.cost)} из ${money(o.budget)} клиента · ЖелезоМарк ${Number(res.mark || 0).toLocaleString('ru-RU')}.`),
        h('p', { class: 'ws-pay' }, first ? `💰 За работу: ${money(fee)}.` : `💰 За повторную сборку: ${money(fee)}.`, tip ? ` Сдачу клиент оставил тебе: ${money(tip)}.` : ''),
        exact ? h('p', { class: 'ws-up' }, '🎯 Ровно в бюджет, до шайбы. Клиент дважды пересчитал на калькуляторе и не поверил.') : null,
        first ? h('p', { class: 'ws-up' }, `В накладных новая отметка: ${n} из ${BUILD_ORDERS.length}.`, n >= BUILD_ORDERS.length ? ' Все клиенты довольны. Загляни в почту.' : more ? ' На доске открылись сборки посложнее.' : '')
          : h('p', { class: 'muted' }, 'Повторная сборка. Отметка в накладных уже стоит.'),
        h('div', { class: 'ws-bar' },
          h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => { cur = null; blank(); renderBoard(); } }, '📋 К доске заказов'),
          h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => openOrder(o.id) }, '↩ Собрать ещё раз'),
          first ? forumBtn() : null)));
      renderBoard();
    }

    // Касса заказа: отметка, деньги и всё, что из них следует. Картинки здесь нет: её рисует finish, когда доиграет праздник. → чек или null
    function pay(o, res) {
      if (isDaily(o)) return payDaily(o, res);
      if (isBuild(o)) {
        const before = buildsDone().length, r = cash('builds', o.id, first => { const p = buildPay(o, res, first); return p.fee + p.tip; }, () => (res.cost === o.budget ? { buildExact: true } : null));
        if (!r) return null;
        res.sold?.();                                        // оплачено — теперь можно убрать черновик
        if (r.first) bus.emit('builds', buildsDone());
        reward(syncBuilds);
        return { ...r, before };
      }
      if (isSeasonal(o)) {
        const r = cash('seasonal', o.id, first => payFor(o.rank, first));
        if (r?.first) { bus.emit('seasonal', seasonalDone()); reward(() => unlockSeason('ny_garland')); }
        return r;
      }
      if (isShift(o)) {
        const r = cash('repairs2', o.id, first => payFor(o.rank, first));
        if (r?.first) { bus.emit('repairs2', shiftDone()); reward(syncAch13); }
        return r;
      }
      const before = masterRank();
      // «кирпич» вместе с отметкой и оплатой прошивает плату (темы, BIOS, письмо)
      let revived = false;
      const r = cash('repairs', o.id, first => payFor(o.rank, first), () => ((revived = o.id === 'brick' && !flashed()) ? { flashed: true } : null));
      if (!r) return null;
      if (r.first) bus.emit('repairs', repairsDone());
      if (revived) { bus.emit('flash'); applyOs12(); }
      reward(syncAch);
      return { ...r, before, after: masterRank(), revived };
    }
    function finish(o, res) {
      if (isStand(o)) return;
      owe(o);                                              // не пробьётся и сейчас — noCash положит чек обратно
      if (o.fix) return lap.finish(o, res);
      const r = res.paid || pay(o, res);
      if (!r) return noCash(o, res);
      if (isBuild(o)) return finishBuild(o, res, r);
      if (isDaily(o)) return finishDaily(o, res, r);
      if (isSeasonal(o)) return finishSeasonal(o, res, r);
      if (isShift(o)) return finishShift(o, res, r);
      const { first, before, after, revived } = r;
      stopScene();
      sfx.achievement();
      if (first) salute(['🔧', '✨', '🔩', '🎉'], 30);
      fill(bench, h('div', { class: 'ws-done' },
        h('div', { class: 'ws-kit' }, '✅'), h('b', {}, `Заказ «${o.title}» выполнен`),
        h('div', { class: 'ws-client' }, h('span', { class: 'ws-av' }, o.av), h('div', { class: 'ws-quote' }, h('b', {}, o.client), h('p', {}, `«${o.thanks}»`))),
        first && after.n !== before.n ? h('p', { class: 'ws-up' }, `Звание выросло: ${before.title} → `, h('b', {}, after.text)) : h('p', { class: 'muted' }, 'Повторный ремонт. Звание прежнее, удовольствие то же.'),
        payLine(r),
        revived ? h('p', { class: 'ws-up' }, '💾 Плата «Железячница-сама» ожила как Rev 2.0. Загляни в почту, в BIOS и в «Панель управления»: там кое-что открылось.')
          : o.id === 'brick' && flashed() ? h('p', { class: 'muted' }, 'Прошивка Rev 2.0 уже стоит. Но рука набита.') : null,
        first && repairsDone().length === SHIFT_NEED ? h('p', { class: 'ws-up' }, '🌙 На доске открылась вторая смена. Ночные клиенты уже в пути.') : null,
        h('div', { class: 'ws-bar' },
          h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => { cur = null; blank(); renderBoard(); } }, '📋 К доске заказов'),
          h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => openOrder(o.id) }, '↩ Починить ещё раз'),
          first ? forumBtn() : null)));
      renderBoard();
    }

    const offs = [bus.on('repairs', renderBoard), bus.on('repairs2', renderBoard), bus.on('seasonal', renderBoard), bus.on('season', renderBoard), bus.on('keys', () => api?.refresh?.()),
      bus.on('coins', renderBoard), bus.on('daily', renderBoard), bus.on('builds', renderBoard), bus.on('lavka', renderBoard), bus.on('fixes', renderBoard), lap.cleanup,
      bus.on('reset', () => setTimeout(() => { stopScene(); cur = null; blank(); renderBoard(); }, 0))];
    blank(); renderBoard();
    // вкладку не закрывали на ночь: заказ дня на доске меняем сами
    let { day } = dailyInfo();
    const clock = setInterval(() => { const now = dailyInfo().day; if (now !== day) { day = now; renderBoard(); } }, 20000);
    // «Собери ПК» на рабочем столе открывает Верстак сразу на своём стенде; можно попросить и конкретный заказ
    const jump = a => { if (a?.inspect || a?.stand || a?.order || a?.fix) { root.dataset.inspect = a.inspect || ''; bus.emit('bench:inspect', win); }      // '' — осмотр закрыть: позвали к заказу
      if (a?.fix) return lap.enter(a.fix); if (a?.shelf) { lap.turn(a.shelf === 'laptops'); renderBoard(); }
      if (a?.again) cur = null; const o = a && (a.stand ? STAND : a.order ? findOrder(a.order) : null); if (!o || !unlockedAt(o) || cur === o.id) return;
      // второй ярлык или письмо начатого не сбрасывают: остаёмся за столом, а новое откроется с доски
      if (atRisk()) return bus.emit('toast', { icon: '🧰', title: 'На верстаке начатый ремонт', text: 'Он на месте. Другой заказ можно взять с доски.' }); openOrder(o.id); };
    jump(args);
    bus.emit('ui:bench', { root, bench, win });              // объёмный вид, если он есть: js/wow/bench3d.js
    return { cleanup: () => { gone = true; clearInterval(clock); stopScene(); offs.forEach(f => f()); }, onArgs: jump };
  },
});
