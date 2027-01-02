// Верстак, вторая смена (1.3): пять ночных заказов от форумчан.
// Сцены живут в отдельном файле по правилу кеша; каркас (доска, реплика клиента, «начать заново») — в workshop.js.
// Поломки выдуманы, приёмы настоящие. Всё происходит в браузере посетителя, на сервер ничего не уходит.
import { h } from '../util.js';
import { sfx, tone, noise } from '../sound.js';
import { fill } from '../extra.js';
import { ding } from '../os12.js';
import { markCaramel } from '../os13.js';
import { hasItem } from '../wallet.js';

const rnd = n => Math.floor(Math.random() * n);
const beep = () => tone(2300, 0.35, { type: 'square', vol: 0.07 });
const hiss = (d = 0.3) => noise(d, { vol: 0.07, hp: 2500, lp: 9000 });
const clack = () => { noise(0.03, { vol: 0.1, hp: 1800, lp: 6000 }); tone(180, 0.03, { type: 'sine', vol: 0.08 }); };
const toolRow = (list, cur, pick) => list.map(([id, label]) =>
  h('button', { class: 'ws-tool' + (cur === id ? ' on' : ''), type: 'button', 'aria-pressed': String(cur === id), onclick: () => pick(id) }, label));

// ------------------------------------------------------------------ ночной заказ · ранг C · «Чай с сахаром, две ложки»
const KB_ROWS = [['ЁЙЦУКЕНГШЩЗХЪ', 1], ['ФЫВАПРОЛДЖЭ', 4], ['ЯЧСМИТЬБЮ', 5]];     // ряд и колонка, с которой он начинается
const PANGRAM = 'съешь же ещё этих мягких французских булок да выпей чаю';
const JUNK = ['чаинка', 'крошка печенья', 'скрепка', 'шерстинка', 'семечко кунжута', 'обломок грифеля'];
function sceneTea({ stage, say, done, every, later }) {
  const keys = [];
  KB_ROWS.forEach(([str, start], row) => [...str].forEach((ch, n) => keys.push({ ch, row, col: start + n * 2, span: 2 })));
  const SPACE = keys.length;
  keys.push({ ch: ' ', row: 3, col: 8, span: 12 });
  const near = (a, b) => (a.row === b.row && Math.abs(a.col - b.col) === 2) || (Math.abs(a.row - b.row) === 1 && Math.abs(a.col - b.col) <= 1);
  const fresh = what => ({ st: 'caramel', need: 1, scrub: 0, baked: false, opened: false, junk: what });
  // лужа: пять соседних букв и всегда пробел
  const puddle = [rnd(SPACE)];
  while (puddle.length < 5) {
    const cand = keys.map((_, i) => i).filter(i => i < SPACE && !puddle.includes(i) && puddle.some(j => near(keys[i], keys[j])));
    puddle.push(cand[rnd(cand.length)]);
  }
  const junk = JUNK.slice().sort(() => Math.random() - 0.5);
  const spots = new Map(puddle.map((i, n) => [i, fresh(junk[n])]));
  spots.set(SPACE, fresh('стабилизатор в сиропе и долька лимона'));
  const cap = keys.map(k => k.ch);                 // что сейчас стоит на каждом месте (null — клавиша снята)
  let tool = 'puller', hand = null, tray = [], crumbs = 0, busy = false, finished = false, lastHiss = 0, wrong = new Set();
  const name = ch => (ch === ' ' ? 'пробел' : `«${ch}»`);

  const line = h('span', {}, '');
  const out = h('div', { class: 'ws-kbd-out', 'aria-live': 'off' }, line, h('i', {}));
  const board = h('div', { class: 'ws-kbd' });
  const btns = keys.map((k, i) => {
    const b = h('button', { class: 'ws-key', type: 'button', style: { gridColumn: `${k.col} / span ${k.span}`, gridRow: String(k.row + 1) } });
    b.dataset.i = i;
    return b;
  });
  board.append(...btns);
  const tools = h('div', { class: 'ws-tools' });
  const trayBox = h('div', { class: 'ws-tray' });
  const left = h('small', { class: 'muted' }, '');
  const testBtn = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--mint)' } }, '⌨️ Проверить печать');
  const TOOLS = [['puller', '🗜️ Съёмник'], ['water', '💧 Тёплая вода'], ['brush', '🪥 Щётка'], ['ipa', '🧪 Спирт'], ['dryer', '💨 Фен']];
  const TOOL_SAY = {
    puller: 'Съёмник в руке. Им снимают клавиши, которые залипли.',
    water: 'Тёплая вода. Сахар растворяется в воде, а не в спирте.',
    brush: 'Щётка. Та самая, зубная, от Самоделкина: после сокета она чистит клавиатуры. Три ею по размокшему: мышкой, пальцем или кликами.',
    ipa: 'Изопропиловый спирт. Вытесняет воду и испаряется за секунды.',
    dryer: 'Фен. Клиент сушил им три дня. Ты уверен?',
  };

  function paint() {
    btns.forEach((b, i) => {
      const sp = spots.get(i), on = cap[i] != null;
      b.className = 'ws-key' + (i === SPACE ? ' space' : '') + (on ? '' : ' off') + (sp && on && sp.st !== 'dry' ? ' sticky' : '')
        + (sp && !on ? ' ' + sp.st + (sp.baked && sp.st === 'caramel' ? ' baked' : '') : '') + (wrong.has(i) ? ' wob' : '');
      b.textContent = on && cap[i] !== ' ' ? cap[i] : '';
      b.style.setProperty('--p', String(sp ? sp.scrub : 0));
      b.setAttribute('aria-label', on ? `Клавиша ${name(cap[i])}${sp && sp.st !== 'dry' ? ', залипла' : ''}` : `Пустое гнездо${i === SPACE ? ' пробела' : ''}`);
    });
    board.classList.toggle('brushing', tool === 'brush' && hand == null);
    fill(tools, toolRow(TOOLS, hand == null ? tool : '', id => { tool = id; hand = null; say(TOOL_SAY[id]); paint(); }));
    const order = tray.slice().sort((a, b) => (a === ' ') - (b === ' ') || a.localeCompare(b, 'ru'));
    fill(trayBox, order.length ? order.map(ch => h('button', { class: 'ws-key in-tray' + (ch === ' ' ? ' space' : '') + (hand === ch ? ' on' : ''), type: 'button', 'aria-pressed': String(hand === ch),
      onclick: () => { if (busy || finished) return; hand = hand === ch ? null : ch; say(hand ? `В руке ${name(ch)}. Выбери пустое гнездо.` : 'Клавиша вернулась в лоток.'); paint(); } }, ch === ' ' ? 'пробел' : ch))
      : h('small', { class: 'muted' }, 'пусто'));
    const dirty = [...spots.values()].filter(s => s.st !== 'dry').length;
    left.textContent = dirty ? `Липких мест: ${dirty}` : tray.length ? 'Липких мест нет. Осталось вернуть клавиши.' : 'Всё чисто и собрано.';
  }

  function scrub(i, d) {
    const sp = spots.get(i);
    if (busy || finished || !sp || cap[i] != null || sp.st !== 'soaked') return;
    sp.scrub = Math.min(1, sp.scrub + d);
    if (performance.now() - lastHiss > 90) { lastHiss = performance.now(); noise(0.05, { vol: 0.05, hp: 1500, lp: 5000 }); }
    btns[i].style.setProperty('--p', String(sp.scrub));
    if (sp.scrub >= 1) { sp.st = 'wet'; say('Вычищено до пластика. Осталась вода: её выгоняет спирт.'); paint(); }
  }
  function bake(sp) {
    sp.st = 'caramel'; sp.need = 2; sp.baked = true; sp.scrub = 0;
    noise(0.5, { vol: 0.05, hp: 600, lp: 2400 }); markCaramel();
    say('«Ты её не высушил. Ты её карамелизовал». Пятно потемнело и стало леденцом: воды теперь нужно вдвое больше.');
  }
  function place(i) {
    const sp = spots.get(i);
    if (cap[i] != null) return say('Это место занято. Клавиши ставят в пустые гнёзда.');
    if ((hand === ' ') !== (i === SPACE)) return say(hand === ' ' ? 'Пробел не лезет никуда, кроме своего места: он длинный и сидит на стабилизаторе.' : 'Буква в гнезде пробела болтается, как болтик в пустом корпусе.');
    if (sp.st !== 'dry') return say(sp.st === 'wet' ? 'Клавиша на мокрое место не ставится: под колпачком останется болото. Сначала спирт.'
      : sp.st === 'soaked' ? 'Тут сладкая лужа. Сначала вычисти её щёткой.' : 'На карамель клавишу ставить нельзя: прилипнет обратно, и уже навсегда.');
    cap[i] = hand; tray = tray.filter(c => c !== hand); hand = null; clack();
    say(tray.length ? `Клац. В лотке осталось: ${tray.length}.` : 'Клац. Лоток пуст. Самое время проверить печать.');
    paint();
  }
  function hit(i) {
    if (busy || finished) return;
    if (hand != null) return place(i);
    const sp = spots.get(i), on = cap[i] != null, k = keys[i];
    const under = 'Сверху клавиша чистая. Липко под ней: сначала сними её съёмником.';
    if (tool === 'puller') {
      if (!on) say('Тут и так пусто: клавиша лежит в лотке.');
      else if (!sp) say('Чистую клавишу съёмник не берёт. Не трогай то, что работает.');
      else {
        tray.push(cap[i]); cap[i] = null; wrong.delete(i); tone(520, 0.04, { vol: 0.07 });
        if (!sp.opened) { sp.opened = true; say(i === SPACE ? `Пробел снят. Под ним ${sp.junk}. Чай был с лимоном.` : `Съёмник щёлкнул, ${name(k.ch)} ушла в лоток. Под ней янтарная карамель и ${sp.junk}.`); }
        else say(sp.st === 'dry' ? 'Клавиша снята. Место под ней чистое и сухое.' : 'Клавиша снята.');
      }
    } else if (tool === 'dryer') {
      if (on && (!sp || sp.st === 'dry')) say('Тёплая клавиша. Приятно, но бесполезно.');
      else if (on || sp.st === 'caramel' || sp.st === 'soaked') bake(sp);
      else say(sp.st === 'wet' ? 'Феном воду не выгонишь: она уходит глубже, под плёнки. Спирт вытеснит её сам.' : 'Тут сухо. Фен можно убрать подальше. Насовсем.');
    } else if (on) say(sp && sp.st !== 'dry' ? under : 'Эта клавиша в порядке. Ей ничего не нужно.');
    else if (tool === 'water') {
      if (sp.st === 'caramel') {
        sp.need--; tone(300, 0.08, { type: 'sine', vol: 0.08, slide: 520 });
        if (sp.need > 0) say('Леденец размок только сверху: его запекли феном. Ещё воды.');
        else { sp.st = 'soaked'; sp.baked = false; say('Тёплая вода растворила сахар: карамель стала сиропом. Теперь щётка.'); }
      } else say(sp.st === 'soaked' ? 'Уже размокло. Теперь щётка.' : sp.st === 'wet' ? 'Тут чисто, просто мокро. Лишняя вода клавиатуре ни к чему.' : 'Тут уже сухо и чисто. Не начинай сначала.');
    } else if (tool === 'brush') {
      if (sp.st === 'soaked') return scrub(i, 0.34);
      if (sp.st !== 'caramel') say('Тут уже чисто. Щётка своё отработала.');
      else {
        const nb = i === SPACE ? [] : keys.map((_, j) => j).filter(j => j < SPACE && !spots.has(j) && near(keys[j], k));
        if (crumbs < 2 && nb.length) {
          crumbs++;
          const j = nb[rnd(nb.length)];
          spots.set(j, fresh('осколки той самой карамели'));
          noise(0.12, { vol: 0.08, hp: 2200, lp: 7000 });
          say(`Щётка всухую раскрошила карамель, и осколок улетел под соседнюю клавишу ${name(keys[j].ch)}. Теперь хрустит и она. Сахар сначала размачивают.`);
        } else say('Всухую карамель только крошится. Сначала тёплая вода.');
      }
    } else if (sp.st === 'caramel') say('Спирт по карамели: она только заблестела. Сахар в спирте почти не растворяется, ему нужна вода.');
    else if (sp.st === 'soaked') say('Спирт смешался с сиропом. Получился очень плохой ликёр. Сначала вычисти щёткой.');
    else if (sp.st === 'wet') {
      let n = 0;
      for (const s of spots.values()) if (s.st === 'wet') { s.st = 'dry'; n++; }
      hiss(0.25);
      say(`Спирт вытеснил воду и испарился за секунды. Сухо везде, где было вычищено${n > 1 ? ' (мест: ' + n + ')' : ''}.`);
    } else say('Тут уже сухо.');
    paint();
  }

  function test() {
    if (busy || finished) return;
    sfx.click();
    if (cap.some(c => c == null)) return say('Печатать рано: в раскладке дыры. Верни клавиши из лотка на места.');
    const stuck = new Set([...spots].filter(([, s]) => s.st !== 'dry').map(([i]) => i));
    const bad = new Set(keys.map((_, i) => i).filter(i => cap[i] !== keys[i].ch));
    const posOf = ch => (ch === ' ' ? SPACE : keys.findIndex(k => k.ch === ch.toUpperCase()));
    let text = '', n = 0, skip = false;
    busy = true; hand = null; wrong = new Set(); line.textContent = ''; paint();
    say('Клавиатура подключена к стенду. Стенд набирает проверочную фразу…');
    const stop = every(() => {
      btns.forEach(b => b.classList.remove('hit'));
      if (n >= PANGRAM.length) {
        stop(); busy = false;
        if (stuck.size) { sfx.error(); return say(`Хрусть. ${[...stuck].map(i => name(keys[i].ch)).join(', ')}: под клавишей всё ещё карамель, нажатия проходят через раз.`); }
        if (bad.size) { wrong = bad; sfx.error(); paint(); return say('Абракадабра. Раскладку перед разборкой никто не сфотографировал… Клавиши, которые покачиваются, стоят не на своих местах: сними их съёмником и поменяй.'); }
        finished = true; ding();
        say('Каждая буква на месте, пробел срабатывает с первого раза. И пахнет бергамотом.');
        return later(done, 1500);
      }
      const p = posOf(PANGRAM[n++]);
      btns[p].classList.add('hit');
      if (stuck.has(p)) { skip = !skip; if (skip) return noise(0.04, { vol: 0.08, hp: 2500, lp: 8000 }); }
      text += cap[p].toLowerCase(); line.textContent = text; sfx.key();
    }, 36);
  }

  // щёткой можно тереть: тащить мышкой или пальцем по размокшим местам
  let rub = null, moved = false;
  board.addEventListener('pointerdown', e => { rub = { x: e.clientX, y: e.clientY }; moved = false; });
  board.addEventListener('pointermove', e => {
    if (!rub || tool !== 'brush' || hand != null) return;
    const d = Math.hypot(e.clientX - rub.x, e.clientY - rub.y);
    if (d < 3) return;
    moved = true; rub = { x: e.clientX, y: e.clientY };
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const key = el && el.closest ? el.closest('.ws-key') : null;
    if (key && board.contains(key)) scrub(+key.dataset.i, d / 150);
  });
  const up = () => { rub = null; };
  board.addEventListener('pointerup', up); board.addEventListener('pointercancel', up); board.addEventListener('pointerleave', up);
  board.addEventListener('click', e => {
    const key = e.target.closest('.ws-key');
    if (!key) return;
    if (moved) { moved = false; return; }
    hit(+key.dataset.i);
  });
  testBtn.addEventListener('click', test);
  paint();
  stage.append(h('div', { class: 'ws-tea-scene' },
    h('div', { class: 'ws-kbd-wrap' }, out, board, h('small', { class: 'muted ws-cap' }, 'Клац-104 · отключена от компьютера')),
    h('div', { class: 'ws-aside' }, tools, h('small', {}, 'Лоток для клавиш (по алфавиту):'), trayBox, left, testBtn)));
  say('Клавиатура «Клац-104» лежит на коврике. Залипшие клавиши блестят янтарём и чуть утоплены. С них и начни.');
}

// ------------------------------------------------------------------ ночной заказ · ранг D · «Две по 16, видит 16»
function sceneRam({ stage, say, done, later, restart }) {
  const SLOTS = ['A1', 'A2', 'B1', 'B2'];          // от процессора
  const sticks = [{ clean: true, flip: false, rub: 0 }, { clean: false, flip: false, rub: 0 }];
  const slots = [{ s: 0, l: true, r: true }, { s: 1, l: true, r: false }, { s: null, l: false, r: false }, { s: null, l: false, r: false }];
  let hand = null, tool = 'hand', force = 0, finished = false, lastRub = 0;
  const board = h('div', { class: 'ws-ramboard' });
  const handBox = h('div', { class: 'ws-ramhand' });
  const tools = h('div', { class: 'ws-tools' });
  const mon = h('pre', { class: 'ws-log' }, 'Монитор выключен.');
  const power = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--sakura)' } }, '⏻ Включить');
  const off = () => { mon.textContent = 'Монитор выключен.'; };
  const stickEl = (id, big) => h('span', { class: 'ws-dimm' + (sticks[id].flip ? ' flip' : '') + (sticks[id].clean ? '' : ' dull') + (big ? ' big' : '') },
    h('i', { class: 'ws-dimm-top' }, `ОЗУ 16 ГБ · №${id + 1}`), h('i', { class: 'ws-dimm-pins' }));

  function rubIt(d) {
    if (hand == null || finished) return;
    const st = sticks[hand];
    if (tool !== 'eraser') return say('Пальцем по контактам — так он их и запачкал. Возьми ластик.');
    if (st.clean) return say('Контакты чистые. Лишний раз позолоту не трут: она тонкая.');
    st.rub = Math.min(1, st.rub + d);
    if (performance.now() - lastRub > 90) { lastRub = performance.now(); noise(0.05, { vol: 0.04, hp: 900, lp: 3200 }); }
    const view = handBox.querySelector('.ws-dimm');
    if (view) view.style.setProperty('--p', String(st.rub));
    if (st.rub >= 1) { st.clean = true; ding(); say('Ластик снял налёт: контакты снова золотые. Крошки от ластика сдуй в сторону, а не в слот.'); paint(); }
  }
  function paint() {
    fill(board, h('div', { class: 'ws-ramcpu' }, h('span', {}, 'ЦП'), h('small', {}, 'сокет')),
      SLOTS.map((nm, i) => {
        const sl = slots[i], has = sl.s != null;
        const latch = side => h('button', { class: 'ws-latch' + (has && sl[side] ? ' shut' : ''), type: 'button', 'aria-label': `Слот ${nm}: ${side === 'l' ? 'левая' : 'правая'} защёлка`, onclick: () => press(i, side) });
        return h('div', { class: 'ws-ramrow' }, latch('l'),
          h('button', { class: 'ws-ramslot' + (has ? ' full' : '') + (has && !(sl.l && sl.r) ? ' loose' : ''), type: 'button', 'aria-label': `Слот ${nm}${has ? ', занят' : ', пуст'}`, onclick: () => slot(i) },
            has ? stickEl(sl.s) : h('i', { class: 'ws-ramkey' })),
          latch('r'), h('small', { class: 'ws-silk' }, `DIMM_${nm}${nm[1] === '2' ? '*' : ''}`));
      }));
    if (hand == null) fill(handBox, h('small', {}, 'В руке:'), h('small', { class: 'muted' }, 'пусто. Кликни по планке в слоте, чтобы вынуть её.'));
    else {
      const big = stickEl(hand, true);
      big.style.setProperty('--p', String(sticks[hand].rub));
      let px = null, py = 0, moved = false;
      big.addEventListener('pointerdown', e => { px = e.clientX; py = e.clientY; moved = false; });
      big.addEventListener('pointermove', e => {
        if (px == null || tool !== 'eraser') return;
        const d = Math.hypot(e.clientX - px, e.clientY - py);
        if (d > 3) { moved = true; px = e.clientX; py = e.clientY; rubIt(d / 220); }
      });
      const end = () => { px = null; };
      big.addEventListener('pointerup', end); big.addEventListener('pointercancel', end); big.addEventListener('pointerleave', end);
      big.addEventListener('click', () => { if (!moved) rubIt(0.25); moved = false; });
      fill(handBox, h('small', {}, 'В руке:'), big,
        h('small', { class: 'muted' }, sticks[hand].clean ? 'Контакты золотые, чистые.' : 'Контакты тусклые: на них жирный отпечаток пальца.'),
        h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => { sticks[hand].flip = !sticks[hand].flip; tone(600, 0.04, { vol: 0.06 }); paint(); } }, '🔄 Перевернуть'));
    }
    fill(tools, toolRow([['hand', '✋ Руки'], ['eraser', '🧽 Ластик']], tool, id => {
      tool = id; paint();
      say(id === 'eraser' ? 'Ластик. Им чистят контакты планки, которая у тебя в руке: три по золотой гребёнке.' : 'Руки. Ими вынимают, вставляют и дожимают.');
    }));
  }
  function slot(i) {
    if (finished) return;
    const sl = slots[i];
    off();
    if (hand == null) {
      if (sl.s == null) return say('Пустой слот. Сначала возьми планку: кликни по той, что стоит.');
      hand = sl.s; sl.s = null; sl.l = sl.r = false; sticks[hand].flip = rnd(2) === 1; tone(420, 0.05, { vol: 0.08 });
      say(`Защёлки отжаты, планка из ${SLOTS[i]} в руке.${sticks[hand].clean ? '' : ' Контакты у неё тусклые: кто-то протирал их пальцем.'}`);
    } else if (sl.s != null) return say('Этот слот занят.');
    else if (sticks[hand].flip) {
      force++; sfx.error();
      if (force >= 3) { finished = true; say('ХРУСТЬ. «Дави, пока не хрустнет», — советовал Самоделкин. Хрустнул слот. Берём плату-донора и начинаем заново.'); return later(restart, 2600); }
      return say(force === 1 ? 'Не лезет. Вырез на планке не совпал с перемычкой в слоте. Не дави: переверни.'
        : 'Всё ещё не лезет, а слот уже потрескивает. Вырез смещён от центра нарочно: планка входит только одной стороной.');
    } else { sl.s = hand; hand = null; tone(300, 0.05, { vol: 0.08 }); say(`Планка стоит в ${SLOTS[i]}, но пока просто вставлена. Дожми оба края до щелчка.`); }
    paint();
  }
  function press(i, side) {
    const sl = slots[i];
    if (finished) return;
    if (sl.s == null) return say('В этом слоте нечего защёлкивать.');
    off();
    if (sl[side]) return say('Этот край уже защёлкнут.');
    sl[side] = true; clack();
    say(sl.l && sl.r ? `Щёлк. ${SLOTS[i]}: оба края на месте.` : `Щёлк. Один край в ${SLOTS[i]} сел. Второй ждёт.`);
    paint();
  }
  power.addEventListener('click', () => {
    if (finished) return;
    sfx.click();
    const seen = slots.map(sl => sl.s != null && sl.l && sl.r && sticks[sl.s].clean);
    const on = SLOTS.filter((_, i) => seen[i]), n = on.length;
    const lines = ['ЖелезоBIOS · проверка памяти', ''];
    slots.forEach((sl, i) => lines.push(`DIMM_${SLOTS[i]}: ${sl.s == null ? '—' : seen[i] ? '16 ГБ' : 'не отвечает'}`));
    if (!n) {
      lines.push('', 'Память не найдена.'); mon.textContent = lines.join('\n');
      [0, 0.5, 1].forEach(at => tone(880, 0.4, { type: 'square', vol: 0.07, at }));
      return say('Три длинных гудка: плата не видит ни одной планки.');
    }
    const dual = n === 2 && on[0][0] !== on[1][0];
    lines.push('', `Итого: ${n * 16} ГБ · ${n === 1 ? 'одна планка' : dual ? 'двухканальный режим' : 'одноканальный режим'}`);
    mon.textContent = lines.join('\n');
    if (n === 1) {
      sfx.beep();
      const i = slots.findIndex((sl, j) => sl.s != null && !seen[j]);
      if (i < 0) return say(hand != null ? '16 ГБ. Вторая планка у тебя в руке, а в руке она не работает.' : '16 ГБ. Одна планка.');
      return say(slots[i].l && slots[i].r ? `16 ГБ. Планка в ${SLOTS[i]} защёлкнута, но не отвечает. Вынь её и посмотри на контакты.`
        : `16 ГБ. Планка в ${SLOTS[i]} стоит, но плата её не видит: один край не дожат. Он и в прошлый раз щёлкнул только с одной стороны.`);
    }
    if (!dual) { sfx.beep(); return say(`32 ГБ, но обе планки сидят в одном канале (${on.join(' и ')}): это одноканал. Объём есть, а скорости нет. Каналы — это буквы: одна планка в A, другая в B.`); }
    if (on.join() !== 'A2,B2') {
      sfx.beep();
      return say(on.join() === 'A1,B1' ? 'Двухканал есть, но плата ворчит: первыми занимают слоты, помеченные на плате. Когда планки стоят в ближних слотах, дальние остаются пустыми хвостами дорожек, и на высокой частоте сигнал в них звенит.'
        : 'Двухканал завёлся, но слоты заняты вразнобой: плата трижды перезапускалась, пока подбирала тайминги. Посмотри, какие слоты помечены на плате.');
    }
    finished = true; sfx.beep();
    say('Один короткий писк. 32 ГБ, двухканальный режим, слоты как в мануале.');
    later(done, 1300);
  });
  paint();
  stage.append(h('div', { class: 'ws-ram-scene' },
    h('div', {}, board, h('small', { class: 'muted ws-cap' }, 'Слоты памяти · A1 ближе всех к процессору')),
    h('div', { class: 'ws-aside' }, tools, handBox, power, mon)));
  say('Кусок платы: процессор и четыре слота памяти. Две планки по 16 ГБ уже стоят. Включи и посмотри, что видит плата.');
}

// ------------------------------------------------------------------ ночной заказ · ранг D · «Шесть вентиляторов, все на выдув»
const ARROW = { front: { in: '◀', out: '▶' }, top: { in: '▼', out: '▲' }, rear: { in: '▶', out: '◀' } };
function sceneFans({ stage, say, done, every, later }) {
  const fans = [['F1', 'front'], ['F2', 'front'], ['F3', 'front'], ['T1', 'top'], ['T2', 'top'], ['R', 'rear']].map(([id, at]) => ({ id, at, dir: 'out', known: false }));
  fans[3 + rnd(3)].dir = 'in';                     // клиент уверен, что все шесть на выдув. Одна — нет
  const keyOf = () => fans.map(f => f.dir[0]).join('');
  let power = true, glass = true, tool = 'tissue', cpu = 86, finished = false, told = false, lastKey = keyOf();
  const calc = () => {
    const nin = fans.filter(f => f.dir === 'in').length;
    const c = fans.filter(f => (f.at === 'front') === (f.dir === 'in')).length;      // сколько вертушек стоит «по классике»
    const q = Math.min(nin, 6 - nin);                                                  // сквозной поток: сколько воздуха реально проходит
    return { nin, c, q, p: nin * 2 - 6, t: 92 - 28 * (q / 3) * (0.5 + 0.5 * c / 6) };
  };

  const fanBtns = fans.map(f => {
    const b = h('button', { class: `ws-cfan at-${f.at} p-${f.id}`, type: 'button' }, h('i', { class: 'ws-fan' }), h('b', {}, '?'), h('u', {}));
    b.addEventListener('click', () => use(f, b));
    return b;
  });
  const glassEl = h('div', { class: 'ws-glass', 'aria-hidden': 'true' });
  const caseEl = h('div', { class: 'ws-case' },
    h('span', { class: 'ws-ccpu' }, 'ЦП'), h('span', { class: 'ws-cgpu' }, 'видеокарта'), h('span', { class: 'ws-cpsu' }, 'блок питания'), h('span', { class: 'ws-cfilter' }, 'фильтр'),
    fanBtns, glassEl);
  const tCpu = h('b', { class: 'ws-temp hot' }, '86 °C'), tGpu = h('b', { class: 'ws-temp hot' }, '83 °C');
  const needle = h('i', { class: 'ws-mark' });
  const pLabel = h('small', {}, '');
  const tools = h('div', { class: 'ws-tools' });
  const btnPower = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--sakura)' } }, '');
  const btnGlass = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--sky)' } }, '');

  function paint() {
    fans.forEach((f, i) => {
      const b = fanBtns[i];
      b.classList.toggle('spin', power);
      b.classList.toggle('known', f.known);
      b.children[1].textContent = f.known ? ARROW[f.at][f.dir] : '?';
      b.setAttribute('aria-label', `Вентилятор ${f.id}${f.known ? (f.dir === 'in' ? ', вдув' : ', выдув') : ', направление неизвестно'}`);
    });
    caseEl.classList.toggle('open', !glass);
    btnPower.textContent = power ? '⏻ Выключить' : '⏻ Включить';
    btnGlass.textContent = glass ? '🪟 Снять стекло' : '🪟 Поставить стекло';
    fill(tools, toolRow([['tissue', '🧻 Салфетка'], ['driver', '🪛 Отвёртка']], tool, id => {
      tool = id; paint();
      say(id === 'tissue' ? 'Полоска бумажной салфетки. Поднеси к вертушке снаружи: выдув её сдует, вдув прижмёт к решётке.' : 'Отвёртка. Вертушку откручивают, переворачивают и прикручивают обратно. На выключенном.');
    }));
  }
  function use(f, b) {
    if (finished) return;
    if (tool === 'tissue') {
      if (!power && glass) return say('Вертушки стоят, салфетка висит. А стрелки на рамке через стекло не разглядеть.');
      f.known = true;
      if (power) { b.classList.remove('puff', 'suck'); void b.offsetWidth; b.classList.add(f.dir === 'out' ? 'puff' : 'suck'); noise(0.15, { vol: 0.04, hp: 400, lp: 1800 }); }
      let text = !power ? `${f.id}: на рамке две стрелки — куда крутится и куда дует. Эта дует ${f.dir === 'out' ? 'наружу' : 'внутрь'}.`
        : f.dir === 'out' ? `${f.id}: салфетку сдувает наружу. Выдув.` : `${f.id}: салфетку прижало к решётке, тянет внутрь. Вдув.`;
      if (f.dir === 'in' && f.at !== 'front' && !told) { told = true; text += ' А клиент уверял, что все шесть на выдув.'; }
      say(text);
      return paint();
    }
    if (power) return say('На ходу вертушки не переставляют: пальцы дороже. Сначала выключи.');
    if (glass) return say('Через стекло не открутишь. Сними боковую стенку.');
    f.dir = f.dir === 'in' ? 'out' : 'in'; f.known = true;
    tone(600, 0.04, { vol: 0.06 }); tone(300, 0.05, { vol: 0.06, at: 0.09 });
    say(`${f.id} откручена, перевёрнута и прикручена обратно. Теперь ${f.dir === 'in' ? 'вдув' : 'выдув'}.`);
    paint();
  }
  btnPower.addEventListener('click', () => {
    if (finished) return;
    power = !power; sfx.click();
    say(power ? 'Загудело. Вертушки раскрутились. Подожди, пока температура устоится.' : 'Выключено. Вертушки остановились, давление выровнялось.');
    paint();
  });
  btnGlass.addEventListener('click', () => {
    if (finished) return;
    if (glass && power && calc().p < 0) {
      glassEl.classList.remove('stuck'); void glassEl.offsetWidth; glassEl.classList.add('stuck'); sfx.error();
      return say('Стекло присосалось: внутри разрежение. Выдувают почти все, а воздуху взяться неоткуда. Выключи компьютер — отпустит.');
    }
    glass = !glass; clack();
    say(glass ? 'Стекло на месте.' : power ? 'Стекло снято на ходу. Замеры теперь нечестные: открытый корпус всегда холодный.'
      : 'Стекло снято. Фильтр на морде стерильный: через него ни разу ничего не всасывалось. Зато пыль лежит везде, куда вели щели.');
    paint();
  });
  function verdict(k) {
    if (k.c === 6) {
      finished = true; ding();
      say(`Сквозняк пошёл как надо: спереди через фильтр внутрь, сзади и сверху наружу. ${Math.round(k.t)} °C, давление ровное.`);
      return later(done, 1600);
    }
    say(k.nin === 0 ? 'Все выдувают, никто не вдувает. Корпус сосёт воздух через щели, как пылесос через носок.'
      : k.nin === 6 ? 'Все шесть дуют внутрь. Корпус надут, как шарик: горячему воздуху некуда выйти.'
        : k.p < 0 ? 'Давление в минусе: выдув сильнее вдува. Горячо, а пыль лезет через все щели мимо фильтра.'
          : k.p > 0 ? 'Давление в плюсе, но выдувают слишком немногие: горячий воздух толпится внутри. Кто-то дует внутрь, хотя не должен? Проверь салфеткой каждую: клиенту на слово не верь.'
            : 'Вдув и выдув сравнялись, а толку мало: поток идёт задом наперёд или сам в себя. Холодный воздух должен входить спереди, через фильтр, а выходить сзади и сверху — туда, куда тепло поднимается и так.');
  }
  every(() => {
    if (finished) return;
    const k = calc();
    const target = !power ? 30 : glass ? k.t : 61;
    cpu += (target - cpu) * 0.16;
    const v = Math.round(cpu);
    tCpu.textContent = v + ' °C'; tGpu.textContent = (v - 3) + ' °C';
    tCpu.className = tGpu.className = 'ws-temp' + (v > 75 ? ' hot' : v <= 66 ? ' ok' : '');
    const p = power && glass ? k.p : 0;
    needle.style.left = (50 + p / 6 * 44) + '%';
    pLabel.textContent = !power ? 'компьютер выключен' : !glass ? 'корпус открыт: давления нет' : p < 0 ? 'разрежение: пыль идёт через щели' : p > 0 ? 'подпор' : 'ровно';
    if (!power || Math.abs(cpu - target) > 0.7) return;
    const key = (glass ? '' : 'open:') + keyOf();
    if (key === lastKey) return;
    lastKey = key;
    if (!glass) return say('Без стекла что угодно холодное. Закрой корпус — тогда и поговорим.');
    verdict(k);
  }, 200);
  paint();
  stage.append(h('div', { class: 'ws-fans-scene' },
    h('div', {}, caseEl, h('small', { class: 'muted ws-cap' }, 'Вид сбоку: перед корпуса справа')),
    h('div', { class: 'ws-aside' }, tools,
      h('div', { class: 'ws-meters' }, h('div', {}, h('small', {}, 'Процессор'), tCpu), h('div', {}, h('small', {}, 'Видеокарта'), tGpu)),
      h('small', {}, 'Давление в корпусе'), h('div', { class: 'ws-press' }, needle), pLabel,
      h('div', { class: 'ws-bar' }, btnPower, btnGlass))));
  say('Корпус работает под нагрузкой: внутри печка, стекло не снять. Шесть вертушек, и про каждую надо понять, куда она дует.');
}

// ------------------------------------------------------------------ ночной заказ · ранг B · «Щелчок, запах и тишина»
function sceneStandoff({ stage, say, done, later }) {
  const A = [12, 50, 88];
  const pos = [];
  A.forEach(y => A.forEach(x => pos.push({ x, y, type: 'A', post: true, screw: true })));
  [[31, 31], [69, 50], [31, 69]].forEach(([x, y]) => pos.push({ x, y, type: 'M', post: true, screw: false }));
  const [lx, ly] = [[58, 30], [78, 30], [52, 72]][rnd(3)];
  let phase = 'closed', tool = 'driver', bowl = 0, bag = 0, loose = true, shield = false, fit = false, finished = false, lifted = false;
  const view = h('div', { class: 'ws-tray-view' });
  const tools = h('div', { class: 'ws-tools' });
  const stock = h('small', { class: 'muted' }, '');
  const acts = h('div', { class: 'ws-acts' });
  const at = p => ({ left: p.x + '%', top: p.y + '%' });
  const trip = () => { tone(90, 0.09, { type: 'sine', vol: 0.3 }); noise(0.05, { vol: 0.2, hp: 1200, lp: 5000 }); };

  function paint() {
    if (phase === 'open') {
      fill(view, h('div', { class: 'ws-mbtray' },
        h('span', { class: 'ws-iocut' + (shield ? ' in' : '') }, shield ? '' : 'вырез'),
        pos.map((p, i) => h('button', { class: `ws-post t-${p.type}` + (p.post ? '' : ' empty') + (fit && p.post && p.type === 'M' ? ' warn' : ''), type: 'button', style: at(p),
          'aria-label': `Отверстие с буквой ${p.type}${p.post ? ', стойка вкручена' : ', пустое'}`, onclick: () => post(i) }, h('i', {}), h('small', {}, p.type))),
        loose ? h('button', { class: 'ws-loose', type: 'button', style: { left: lx + '%', top: ly + '%' }, 'aria-label': 'Что-то маленькое лежит на поддоне', onclick: grab }) : null,
        fit ? h('div', { class: 'ws-ghost', 'aria-hidden': 'true' }, pos.filter(p => p.type === 'A').map(p => h('i', { style: at(p) }))) : null));
    } else {
      fill(view, h('div', { class: 'ws-mb' },
        h('span', { class: 'ws-mb-cpu' }, 'ЦП'), h('span', { class: 'ws-mb-ram' }), h('span', { class: 'ws-mb-pci' }),
        h('span', { class: 'ws-iocut' + (shield ? ' in' : '') }),
        pos.filter(p => p.type === 'A').map(p => h('button', { class: 'ws-screw' + (p.screw ? ' in' : ''), type: 'button', style: at(p), 'aria-label': p.screw ? 'Винт' : 'Пустое крепёжное отверстие', onclick: () => screw(p) }))));
    }
    fill(tools, toolRow([['driver', '🪛 Отвёртка'], ['hex', '🔧 Ключ на 5'], ['magnet', '🧲 Магнит']], tool, id => {
      tool = id; paint();
      say(id === 'driver' ? 'Отвёртка. Для винтов, которыми плата притянута к стойкам.' : id === 'hex' ? 'Торцевой ключ на 5. Им выкручивают и вкручивают латунные стойки.' : 'Магнит на телескопической ручке. Достаёт железную мелочь оттуда, куда не пролезают пальцы.');
    }));
    stock.textContent = `Магнитная чашка: винтов — ${bowl} · пакетик: стоек — ${bag}`;
    const b = (label, c, fn) => h('button', { class: 'btn sm', type: 'button', style: { '--c': `var(--${c})` }, onclick: fn }, label);
    fill(acts, phase === 'open'
      ? [b(fit ? '📐 Убрать плату' : '📐 Примерить плату', 'lemon', tryFit), shield ? null : b('🧩 Поставить заглушку панели', 'sky', putShield), b('⬇️ Поставить плату', 'mint', putBoard)]
      : [b('⏻ Включить', 'sakura', powerOn), b('🤲 Поднять плату', 'ghost', lift)]);
  }
  // электроотвёртка с радиорынка: один клик — и все винты выкручены (или закручены)
  function gun(out) {
    const holes = pos.filter(q => q.type === 'A' && q.screw === out);
    tone(700, 0.3, { type: 'sawtooth', vol: 0.05, slide: 950 });
    if (out) {
      holes.forEach(q => { q.screw = false; bowl++; });
      say(`Вжжж. «Жужа» выкрутила всё разом. В чашке: ${bowl}.`);
    } else {
      let fell = false;
      for (const q of holes) { if (!bowl) break; bowl--; if (q.post) q.screw = true; else { loose = true; fell = true; } }
      say(fell ? 'Вжжж… дзынь. Один винт провалился: под отверстием нет стойки. Теперь он катается под платой. Придётся поднимать.'
        : pos.some(q => q.type === 'A' && q.post && !q.screw) ? 'Вжжж. Что смогла, закрутила. Винтов в чашке не хватило.' : 'Вжжж. Все винты на месте, без фанатизма. Можно включать.');
    }
    paint();
  }
  function screw(p) {
    if (finished) return;
    if (tool !== 'driver') return say('Винты крутят отвёрткой.');
    if (hasItem('screwgun')) return gun(p.screw);
    if (p.screw) {
      p.screw = false; bowl++; tone(520, 0.04, { vol: 0.07 });
      say(`Винт выкручен и лёг в магнитную чашку. В чашке: ${bowl}.`);
    } else {
      if (!bowl) return say('В чашке пусто. Винты так просто не кончаются: посмотри, не лежит ли где-нибудь ещё один.');
      bowl--;
      if (!p.post) { loose = true; sfx.error(); say('Винт провалился: под этим отверстием нет стойки. Теперь он катается под платой. Придётся поднимать.'); return paint(); }
      p.screw = true; tone(380, 0.05, { vol: 0.07 });
      const left = pos.filter(q => q.type === 'A' && !q.screw).length;
      say(left ? `Винт закручен. Без фанатизма: текстолит силу не любит. Пустых отверстий: ${left}.` : 'Все девять винтов на месте. Можно включать.');
    }
    paint();
  }
  function lift() {
    if (finished) return;
    if (pos.some(p => p.screw)) return say('Плата прикручена. Сначала выкрути винты: все, что видишь.');
    phase = 'open'; fit = false; clack();
    say(lifted ? 'Плата снова поднята и стоит у стенки.' : 'Плата поднята и стоит у стенки. Под ней поддон корпуса. Стоек тут подозрительно много, и у каждого отверстия выбита буква.');
    lifted = true;
    paint();
  }
  function post(i) {
    const p = pos[i];
    if (tool === 'driver') return say('Стойку отвёрткой не взять: у неё шестигранник. Нужен ключ на 5.');
    if (tool === 'magnet') return say(p.post ? 'Стойка вкручена в поддон. Магнит её не вытащит.' : 'Пустое резьбовое отверстие. Магниту тут нечего ловить.');
    if (p.post) {
      p.post = false; bag++; tone(520, 0.04, { vol: 0.07 });
      say(p.type === 'M' ? 'Стойка выкручена. У отверстия выбита буква M: это место для платы microATX. Под нашей ATX тут сплошная пайка.'
        : 'Стойка выкручена. У отверстия выбита буква A: под ним у платы ATX как раз крепёжное отверстие. Она точно лишняя?');
    } else {
      if (!bag) return say('Стоек в пакетике не осталось.');
      p.post = true; bag--; tone(380, 0.05, { vol: 0.07 });
      say('Стойка вкручена обратно.');
    }
    paint();
  }
  function grab() {
    if (tool !== 'magnet') return say('На поддоне лежит что-то маленькое и железное. Пальцами не подцепить: возьми магнит.');
    loose = false; bowl++; ding();
    say(`Магнит щёлкнул: винтик. Он катался под платой по самой пайке. В чашке: ${bowl}.`);
    paint();
  }
  function tryFit() {
    fit = !fit; clack();
    say(fit ? 'Плата приложена на просвет: девять отверстий — девять колец. Всё, что стоит под сплошным текстолитом, упирается в пайку.' : 'Плату убрал обратно к стенке.');
    paint();
  }
  function putShield() {
    shield = true; clack();
    say('Заглушка задней панели защёлкнулась в вырез. Её ставят до платы: потом не подлезть.');
    paint();
  }
  function putBoard() {
    if (!shield) { sfx.error(); return say('Стоп. Заглушка задней панели лежит в коробке, в плёнке. Её ставят ДО платы. Через это проходят все, ровно один раз.'); }
    phase = 'placed'; fit = false; clack();
    say('Плата легла на стойки. Теперь винты: наживи все, потом дотяни крест-накрест.');
    paint();
  }
  function powerOn() {
    if (finished) return;
    sfx.click();
    if (pos.some(p => p.type === 'A' && p.post && !p.screw)) return say('Не все винты на месте. Плата должна быть притянута к каждой стойке: это ещё и её земля.');
    const wrong = pos.some(p => p.type === 'M' && p.post);
    if (wrong || loose) {
      trip();
      return say(!lifted ? 'Щёлк. Запахло. Блок питания ушёл в защиту: где-то короткое замыкание. Сам блок исправен: без платы он запускается.'
        : wrong ? 'Щёлк. Опять защита. Под платой всё ещё что-то упирается в пайку.'
          : 'Щёлк. Опять защита. Стойки теперь там, где надо. Значит, под платой лежит что-то ещё. Маленькое. Железное.');
    }
    if (pos.some(p => p.type === 'A' && !p.post)) return say('Завелась… и зависла: плата прогнулась там, где под отверстием нет стойки. Верни стойку туда, где выбита буква A.');
    finished = true; sfx.beep();
    say('Один короткий писк. Завелась! А в магнитной чашке остался один винтик: тот самый, что катался под платой.');
    later(done, 1700);
  }
  paint();
  stage.append(h('div', { class: 'ws-standoff-scene' },
    h('div', {}, view, h('small', { class: 'muted ws-cap' }, 'Корпус лежит на боку · плата ATX')),
    h('div', { class: 'ws-aside' }, tools, stock, acts)));
  say('Корпус лежит на верстаке, плата прикручена. Включи и послушай, как именно он не работает.');
}

// ------------------------------------------------------------------ ночной заказ · ранг A · «Просверлил под стяжку»
const LAYERS = ['сигнал', 'земля', 'питание', 'сигнал', 'сигнал', 'питание', 'земля', 'сигнал'];
const PATCH = [
  ['weld', '🧱 Замазать холодной сваркой', 'Дырка заделана. Красиво. Электричеству всё равно: дорожек внутри как не было, так и нет.'],
  ['paste', '🧴 Залить термопастой', 'Теперь у дырки отличный тепловой контакт с воздухом. Квадратики остались.'],
  ['tape', '🟦 Заклеить синей изолентой', '«Синяя изолента помогает от всего. Но не от этого». Кабель_Менеджер предупреждал.'],
];
const FACTS = [['layers', 'плата многослойная, сверло прошло все слои'], ['short', 'слой питания замкнуло на землю'], ['inner', 'обрыв во внутренних слоях: не достать']];
function sceneDrill({ stage, say, done, won, later }) {
  const ev = { layers: false, short: false, inner: false };
  const jump = [false, false, false];
  let tool = 'lens', deburred = false, running = false, finished = false, step = '';
  const hole = h('button', { class: 'ws-hole', type: 'button', 'aria-label': 'Отверстие от сверла, 4 мм' });
  const traces = jump.map((_, i) => h('button', { class: 'ws-trace', type: 'button', style: { left: (38 + i * 12) + '%' } }, h('i', {})));
  const mems = Array.from({ length: 4 }, (_, i) => h('span', { class: 'ws-mem' }, 'M' + (i + 1)));
  const card = h('div', { class: 'ws-card ws-drillcard glitch' }, h('div', { class: 'ws-memrow' }, mems), h('div', { class: 'ws-drillzone' }, traces, hole), h('div', { class: 'ws-gpuchip' }, 'ГП'), h('div', { class: 'ws-fingers' }));
  const slice = h('div', { class: 'ws-slice', hidden: true }, h('small', {}, 'Срез под лупой:'), LAYERS.map(t => h('i', { class: t === 'сигнал' ? 'sig' : t === 'земля' ? 'gnd' : 'pwr' }, t)));
  const lcd = h('div', { class: 'ws-lcd' }, '—');
  const log = h('pre', { class: 'ws-log' }, 'Стенд выключен.');
  const tools = h('div', { class: 'ws-tools' });
  const rails = h('div', { class: 'ws-rails' });
  const facts = h('ul', { class: 'ws-facts' });
  const panel = h('div', { class: 'ws-verdict', hidden: true });
  const mats = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--sky)' } }, '🖥️ Стенд: запустить MATS');
  const concl = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--lemon)' } }, '📝 Заключение');
  const found = k => { if (!ev[k]) { ev[k] = true; ding(); } };

  function paint() {
    fill(tools, toolRow([['lens', '🔍 Лупа'], ['meter', '📟 Мультиметр'], ['knife', '🔪 Скальпель'], ['iron', '🔥 Паяльник']], tool, id => {
      tool = id; paint();
      say(id === 'lens' ? 'Лупа. Смотри туда, где сверлили.' : id === 'meter' ? 'Мультиметр в режиме прозвонки. Им проверяют точки питания и дорожки.'
        : id === 'knife' ? 'Скальпель. Срезает то, чего на плате быть не должно.' : 'Паяльник и катушка лакированной проволочки. Перебитую дорожку можно перекинуть перемычкой, если до неё можно дотянуться.');
    }));
    fill(rails, ['VMEM', '12V', '3.3V'].map(nm => h('button', { class: 'ws-rail', type: 'button', onclick: () => rail(nm) }, nm)));
    fill(facts, FACTS.map(([k, t]) => h('li', { class: ev[k] ? 'got' : '' }, ev[k] ? '☑ ' + t : '☐ ???')));
    traces.forEach((t, i) => { t.classList.toggle('fixed', jump[i]); t.setAttribute('aria-label', `Дорожка ${i + 1}: ${jump[i] ? 'перемычка' : 'перебита сверлом'}`); });
    hole.className = 'ws-hole' + (deburred ? ' clean' : '') + (step ? ' p-' + step : '');
    mems.forEach((m, i) => m.classList.toggle('new', i === 1 && jump.every(Boolean)));
    if (panel.hidden) return;
    if (panel.dataset.ask === 'advice') {
      fill(panel, h('b', {}, 'Что посоветуешь взамен ремонта?'),
        h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => bye('…Совсем? Ладно. Зато честно: в другом месте мне бы её «починили» эпоксидкой за три тысячи. Отдаю на доноров. Пусть её память послужит тому, кто не сверлит.') }, '🫀 Пустить карту на доноров: память и чип живые'),
        h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => bye('…Совсем? Ладно. Зато честно. Под новую карту я куплю подпорку. Или выточу из линейки. А сверло уберу на антресоль. Наверное.') }, '📏 Купить под следующую карту подпорку'));
    } else {
      fill(panel, h('b', {}, 'Заключение мастера:'),
        PATCH.map(([id, label, text]) => h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => { step = id; sfx.squish(); say(text); paint(); } }, label)),
        h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => { sfx.error(); say('Карта переживёт ровно один прогрев. Клиент вернётся, и не один, а с форумом. Так не делают: совесть — тоже инструмент.'); } }, '💸 Замазать, показать картинку и взять деньги'),
        h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--sakura)' }, onclick: refuse }, '✋ Честно отказать в ремонте'));
    }
  }
  function refuse() {
    const n = Object.values(ev).filter(Boolean).length;
    if (n < 3) { sfx.error(); return say(`Отказать без диагностики — это не честность, а лень. Клиенту надо объяснить, что именно сломано и почему это не чинится. Выяснено: ${n} из 3.`); }
    panel.dataset.ask = 'advice';
    say('Диагноз собран, и он окончательный. Осталось сказать это клиенту так, чтобы он ушёл не с пустыми руками.');
    paint();
  }
  function bye(thanks) {
    if (finished) return;
    finished = true;
    say('«Не починю. И никто не починит. Смотри сюда, я покажу почему».');
    won?.({ thanks }); later(() => done({ thanks }), 1500);
  }
  hole.addEventListener('click', () => {
    if (finished) return;
    if (tool === 'lens') {
      found('layers'); slice.hidden = false;
      say('Под лупой срез как слоёный торт: восемь слоёв меди. «Между дорожками» он попал только на верхнем. Остальные семь сверло прошло не глядя.' + (deburred ? '' : ' И на срезе блестит медная стружка.'));
    } else if (tool === 'meter') say('Щуп в дырку — это уже не диагностика, а хулиганство. Щупом проверяют точки питания и дорожки.');
    else if (tool === 'iron') say('Запаять дырку? Припой к текстолиту не липнет. К совести тоже.');
    else if (deburred) say('Срез уже чистый.');
    else if (!ev.short) say('Резать, не померив? Сначала мультиметр: надо знать, что именно лечишь.');
    else { deburred = true; noise(0.2, { vol: 0.06, hp: 3000, lp: 9000 }); say('Скальпелем снял со среза медную стружку: сверло размазало слои друг по другу. Проверь мультиметром, ушло ли замыкание.'); }
    paint();
  });
  traces.forEach((t, i) => t.addEventListener('click', () => {
    if (finished) return;
    if (tool === 'lens') say(`Дорожка ${i + 1} перебита сверлом. Края медные, чистые: такую можно перекинуть проволочкой.`);
    else if (tool === 'meter') { lcd.textContent = jump[i] ? '0,2 Ом ♪' : 'OL'; if (jump[i]) beep(); say(jump[i] ? `Дорожка ${i + 1}: 0,2 Ом. Перемычка держит.` : `Дорожка ${i + 1}: обрыв. Сверло перебило её пополам.`); }
    else if (tool === 'knife') say('Дорожки и так перерезаны. Сверлом.');
    else if (jump[i]) say('Перемычка тут уже стоит.');
    else {
      jump[i] = true; hiss();
      say(jump.every(Boolean) ? 'Третья перемычка легла. Все наружные дорожки восстановлены. Самое время на стенд.' : 'Перемычка из лакированной проволочки легла через обрыв. Ювелирно.');
    }
    paint();
  }));
  function rail(nm) {
    if (finished) return;
    if (tool !== 'meter') return say('Точки питания прозванивают мультиметром.');
    tone(1200, 0.04, { vol: 0.05 });
    if (nm !== 'VMEM') { lcd.textContent = nm === '12V' ? '1,2 кОм ↑' : '390 Ом'; return say(`${nm}: ${lcd.textContent}. Норма.`); }
    if (deburred) { lcd.textContent = '38 Ом'; return say('VMEM: 38 Ом. Замыкание ушло вместе со стружкой. Карту можно ставить на стенд.'); }
    lcd.textContent = '0,0 Ом ♪'; beep(); found('short');
    say('VMEM на землю: 0,0 Ом. Короткое замыкание. Снаружи ничего не коротит — значит, замкнуло на срезе: слой питания размазало по слою земли.');
    paint();
  }
  mats.addEventListener('click', async () => {
    if (running || finished) return;
    if (!deburred) {
      sfx.error(); log.textContent = 'Стенд: защита по току.';
      return say(ev.short ? 'Стенд щёлкнул и ушёл в защиту: замыкание по питанию никуда не делось. Сначала убери его.' : 'Стенд щёлкнул и ушёл в защиту: на карте короткое по питанию. Найди его мультиметром.');
    }
    running = true; sfx.beep();
    const all = jump.every(Boolean);
    const lines = ['ЖелезоMATS 4.5 · тест видеопамяти', 'Адаптер: ПиксельФорс 60 Ти · с отверстием', ''];
    log.textContent = lines.join('\n');
    for (let i = 1; i <= 4; i++) {
      await new Promise(r => later(r, 280));
      const fail = i > 2 || (i === 2 && !all);
      lines.push(`M${i} (U${i})  ${fail ? 'FAIL  шина DQ не отвечает' : 'OK'}`);
      log.textContent = lines.join('\n');
      fail ? sfx.error() : tone(900, 0.03, { vol: 0.04 });
    }
    running = false;
    if (!all) {
      lines.push('', 'Ошибки: M2, M3, M4.'); log.textContent = lines.join('\n');
      return say('Три банки из четырёх в ошибках. Но три дорожки перебиты прямо на виду: сначала почини то, до чего можно дотянуться.');
    }
    lines.push('', 'Ошибки: M3, M4. Обрыв линий данных.'); log.textContent = lines.join('\n');
    found('inner');
    say('M2 ожила: перемычки работают. А M3 и M4 молчат, хотя снаружи всё цело. Их дорожки идут во внутренних слоях. Туда не дотянуться ни паяльником, ни совестью.');
    paint();
  });
  concl.addEventListener('click', () => {
    if (finished) return;
    panel.hidden = !panel.hidden; panel.dataset.ask = '';
    say(panel.hidden ? 'Заключение отложено.' : 'Клиент ждёт ответа. Что ты ему скажешь?');
    paint();
  });
  paint();
  stage.append(h('div', { class: 'ws-drill-scene' },
    h('div', {}, card, slice, h('small', { class: 'muted ws-cap' }, 'ПиксельФорс 60 Ти · отверстие 4 мм, «между дорожками»')),
    h('div', { class: 'ws-aside' }, tools, h('small', {}, 'Точки питания:'), rails, lcd, h('small', {}, 'Что выяснено:'), facts, mats, log, concl, panel)));
  say('Видеокарта с аккуратным отверстием. Артефачит квадратиками. Прежде чем что-то обещать клиенту, выясни, что именно задело сверло.');
}

// ------------------------------------------------------------------ доска второй смены
// need — сколько ночных заказов надо закрыть, чтобы доверили этот
export const ORDERS2 = [
  { id: 'tea', rank: 'C', icon: '🍵', av: '🍵', title: 'Чай с сахаром, две ложки', client: 'Сладкий Пролив', need: 0, scene: sceneTea,
    quote: 'Залил клавиатуру чаем. С сахаром, две ложки. Сушил феном три дня — теперь клавиши хрустят, а пробел срабатывает через раз.',
    thanks: 'Печатает! И пробел с первого раза. А запах бергамота оставьте, мне с ним лучше работается.',
    help: 'Сладкое не сушат, а смывают. Сахар растворяется в воде, а в спирте почти нет: поэтому сначала тёплая вода и только потом спирт.\n\nПорядок: отключить клавиатуру → снять залипшие клавиши съёмником → размочить карамель тёплой водой → вычистить щёткой → пройтись изопропиловым спиртом. Спирт вытесняет воду и испаряется за секунды.\n\nФен запекает сахар в леденец: после него воды нужно вдвое больше. Всухую карамель тоже не трут: она крошится и летит под соседние клавиши.\n\nРаскладку перед разборкой фотографируют. Не сфотографировал — выручит любая клавиатура под руками и проверка печати.' },
  { id: 'ram', rank: 'D', icon: '🧩', av: '🧩', title: 'Две по 16, видит 16', client: 'Половина Памяти', need: 0, scene: sceneRam,
    quote: 'Помните, я дощёлкнул планку и стало 32? Я их потом вынул и протёр контакты пальцем, чтобы блестели. Вставил обратно — опять 16. И ещё говорят, что у меня «одноканал». Это заразно?',
    thanks: 'Тридцать два, и какой-то «дуал»! Продавцу написал третье письмо, с благодарностью. Он ответил, что заблокировал меня ещё после первого.',
    help: 'Планка памяти входит в слот только одной стороной: вырез (ключ) смещён от центра. Не лезет — не дави, а переверни.\n\nВставленная планка ещё не работает: её дожимают, пока не щёлкнут защёлки с обоих краёв. Один щелчок из двух — и плата её не видит.\n\nТусклые контакты чистят обычным ластиком: он снимает жир и окислы и не царапает позолоту. Пальцами за контакты не берутся.\n\nДвухканальный режим — это когда планки стоят в разных каналах: одна в A, другая в B. Две планки в одном канале дают тот же объём, но память работает заметно медленнее.\n\nКакие слоты занимать первыми, написано в мануале платы, а на самой плате они помечены. Обычно это вторые от процессора.' },
  { id: 'fans', rank: 'D', icon: '🌬️', av: '🌬️', title: 'Шесть вентиляторов, все на выдув', client: 'Шесть Вентиляторов', need: 1, scene: sceneFans,
    quote: 'Шесть вертушек, все на выдув, чтобы жар уходил быстрее. Внутри печка, а стекло присосалось так, что открываю присоской для плитки. Может, добавить седьмую?',
    thanks: 'Стекло открывается пальцем, и на двадцать градусов холоднее! Кто бы мог подумать, что воздуху надо откуда-то браться. Седьмую вертушку я всё-таки купил. Лежит на полке. На всякий случай.',
    help: 'Воздух должен идти сквозь корпус, а не из корпуса. Классика: спереди — вдув через фильтр, сзади и сверху — выдув. Тёплый воздух и сам поднимается вверх, ему надо только не мешать.\n\nКуда дует вентилятор: на рамке есть две стрелки — куда крутится и куда дует. Нет стрелок — дует в сторону наклейки и распорок. Не веришь стрелкам — поднеси снаружи полоску салфетки: выдув её сдует, вдув прижмёт к решётке.\n\nРазрежение (выдув сильнее вдува): воздух лезет через все щели мимо фильтров, внутри пыль. Ровное давление или небольшой подпор: воздух заходит только там, где ему положено.\n\nВертушки переставляют на выключенном компьютере. Замеры делают с закрытой стенкой: открытый корпус всегда холоднее и ничего не доказывает.' },
  { id: 'standoff', rank: 'B', icon: '🐣', av: '🐣', title: 'Щелчок, запах и тишина', client: 'Новичок 2026', need: 2, scene: sceneStandoff,
    quote: 'Собрал второй компьютер, сестре. Стойки вкрутил, я теперь учёный! Во все отверстия, какие нашёл. Нажимаю кнопку: щелчок, запах и тишина. Опять.',
    thanks: 'Завелось! То есть стоек надо столько же, сколько отверстий в плате?.. А этот винтик — он точно лишний?',
    after: '🔩 Остался один лишний болтик. Новичок побледнел. Ты положил болтик на дно корпуса и закрыл стенку. На удачу.',
    help: 'Блок питания уходит в защиту, когда где-то короткое замыкание. Если отдельно он запускается, а с платой щёлкает — ищи, что касается платы снизу.\n\nПлата стоит на латунных стойках. Стоек должно быть ровно столько, сколько крепёжных отверстий в плате, и только под ними. У отверстий в поддоне выбиты буквы форм-фактора: A — ATX, M — microATX. Стойка не под отверстием упирается в пайку и замыкает плату на корпус.\n\nПеред установкой плату прикладывают и смотрят на просвет: каждое отверстие должно смотреть на стойку, и ни одной стойки под сплошным текстолитом.\n\nЗаглушку задней панели ставят до платы. Винты наживляют все, а дотягивают крест-накрест и без фанатизма.\n\nУпавший винт достают сразу. Под платой он обязательно найдёт, что замкнуть.' },
  { id: 'drill', rank: 'A', icon: '🕳️', av: '👷', title: 'Просверлил под стяжку', client: 'Самоделкин', need: 3, scene: sceneDrill,
    quote: 'Видеокарта провисала, я просверлил в ней дырочку под стяжку. Аккуратно, между дорожками! Теперь квадратики. Замажьте чем-нибудь, вы же мастер. Плачу любые деньги. До пятисот рублей.',
    thanks: '…Совсем? Ладно. Зато честно: в другом месте мне бы её «починили» эпоксидкой за три тысячи.',
    help: 'Современная плата — слоёный пирог: шесть, восемь и больше слоёв меди. Снаружи видно только два. Внутри идут слои питания, земли и сигнальные дорожки. «Между дорожками» на многослойной плате не бывает.\n\nДиагностика по порядку: осмотреть под лупой → прозвонить точки питания на землю → убрать то, что коротит → восстановить то, до чего можно дотянуться → проверить на стенде.\n\nНаружную дорожку можно перекинуть проволочкой. Оборванную дорожку во внутреннем слое не достать ничем.\n\nЧестный отказ — тоже работа мастера. Но отказывают после диагностики: клиенту надо сказать, что именно сломано и почему это не чинится.\n\nПровисшую видеокарту подпирают стойкой-упором или подвязывают за кожух. Сверлить не надо. Никогда.' },
];
