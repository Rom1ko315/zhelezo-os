// «Склероз.exe» на Верстаке: хозяин забыл пароль настроек, а контроллер клавиатуры помнит его на нескольких бумажках сразу. Ходы и ответы — fix-prog-skler-core.js,
// здесь картинки и нажатия. Память контроллера — доска с бумажками; настоящая запись устроена иначе, и игра об этом говорит. Поля для пароля нет нигде: его не набирает никто.
import { frame, h, s, fill } from './fix-prog-kit.js';
import { isNarrow } from '../util.js';
import { noise, tone } from '../sound.js';
import * as K from './fix-prog-skler-core.js';

// Ключ. pass — с усами, его и ищут; bald — без усов; specs — в очках
function drawKey(kind = 'pass', cls = '') {
  const face = { pass: [s('path', { class: 'f', d: 'M20 25c-3-4-9-4-14-9 0 9 8 13 14 10 6 3 14-1 14-10-5 5-11 5-14 9z' }), s('circle', { class: 'f', cx: 15, cy: 15, r: 1.9 }), s('circle', { class: 'f', cx: 25, cy: 15, r: 1.9 })],
    bald: [s('circle', { class: 'f', cx: 15, cy: 17, r: 1.9 }), s('circle', { class: 'f', cx: 25, cy: 17, r: 1.9 }), s('path', { class: 'l', d: 'M14 25q6 5 12 0' })],
    specs: [s('circle', { class: 'l', cx: 14, cy: 18, r: 4.2 }), s('circle', { class: 'l', cx: 26, cy: 18, r: 4.2 }), s('path', { class: 'l', d: 'M18 17h4M16 28h8' })] }[kind];
  return s('svg', { viewBox: '0 0 76 44', class: 'sk-key ' + cls, 'aria-hidden': 'true' }, s('circle', { class: 'l', cx: 20, cy: 21, r: 17 }), s('path', { class: 'l', d: 'M37 21h34M71 21v11M61 21v9' }), face);
}
const KEYNAME = { pass: 'Бумажка: ключ с усами', bald: 'Бумажка: ключ без усов', specs: 'Бумажка: ключ в очках' };
const MARK = { ok: ['✓', 'в порядке'], warn: ['!', 'подозрительно'], bad: ['✕', 'плохо'] };

// Плата: слева микросхема BIOS с книжкой, справа контроллер — сторож с ключом
function drawChips() {
  const legs = (x, y) => s('path', { class: 'sk-leg', d: [0, 1, 2, 3].map(i => `M${x + 16 + i * 20} ${y - 7}v86`).join('') }), chip = (x, y, fill) => s('rect', { class: 'sk-chip', x, y, width: 92, height: 72, rx: 8, fill });
  return s('svg', { viewBox: '0 0 400 176', class: 'sk-chips', 'aria-hidden': 'true' }, s('rect', { class: 'sk-pcb', x: 4, y: 4, width: 392, height: 168, rx: 14 }), s('path', { class: 'sk-tr', d: 'M150 60h40v40h56M150 84h20v40h76M20 30h40v20M380 150h-30v-24M200 20v24h60' }),
    legs(54, 46), chip(54, 46, '#cdb8ff'), s('path', { class: 'sk-ink', d: 'M100 66c-8-6-18-6-26-3v28c8-3 18-3 26 3 8-6 18-6 26-3V63c-8-3-18-3-26 3zM100 66v28' }), legs(246, 46), chip(246, 46, '#fff3a8'),
    s('circle', { cx: 292, cy: 84, r: 18, class: 'sk-ink' }), s('path', { class: 'sk-ink', d: 'M272 74h40M278 73c0-12 28-12 28 0M285 84h.5M299 84h.5M286 93q6 4 12 0' }), s('rect', { x: 62, y: 132, width: 76, height: 20, rx: 6, fill: '#fffaf5' }), s('text', { x: 100, y: 146 }, 'BIOS'), s('rect', { x: 212, y: 132, width: 160, height: 20, rx: 6, fill: '#fffaf5' }), s('text', { x: 292, y: 146 }, 'контроллер клавиатуры'),
    s('path', { class: 'sk-wire w-clip', d: 'M100 40C100 14 60 22 40 4' }));
}

export function mount(kit, row, opts = {}) {
  const P = frame(kit, row, { steps: ['Хозяин', 'Прибор', 'Копия', 'Бумажки', 'Проверка', 'Ещё один'] }), { btn, acts } = P;
  let st = K.begin(opts.rnd || Math.random), busy = false;
  // один ход: спросить ядро, ответить у кнопки. → код ответа
  function act(m, el, quiet) { const was = st.step, r = K.move(st, m); st = r.s; if (!quiet || r.code !== 'ok') P.tell(st.step === was ? el : null, r.say, { ok: 'ok', early: 'early', no: 'no' }[r.code] || '', el?.classList.contains('sk-tool') ? { below: true } : {}); return r; }

  // ================================================================ улики: одни и те же три карточки для обоих ноутбуков
  function proofs(verb, data, seen) {
    return h('div', { class: 'sk-cards' }, K.PROOFS.map(k => {
      const [icon, name] = K.NAME[k], text = h('span'), dot = h('i', { class: 'sk-mark' }), card = h('button', { type: 'button', class: 'sk-card', onclick: () => { act(`${verb}:${k}`, card); paint(); if (verb === 'see' && st.seen.length === 1) P.client('Да мой он! Что за допрос?'); } }, h('span', { 'aria-hidden': 'true' }, icon), text, dot);
      const paint = () => { const on = seen().includes(k), [value, tone] = data[k]; card.className = 'sk-card ' + (on ? 't-' + tone : 'dim'); fill(text, h('small', {}, name), h('b', {}, on ? value : 'Посмотреть')); dot.textContent = on ? MARK[tone][0] : '?'; dot.setAttribute('aria-hidden', String(!on)); if (on) { dot.setAttribute('role', 'img'); dot.setAttribute('aria-label', MARK[tone][1]); } };
      paint(); return card;
    }));
  }
  function who() {
    const take = btn('🤝 Хозяин свой, берём', 'mint', () => { if (act('take', take).code === 'ok') { P.client(''); tool(); } }), no = btn('✋ Отказать', 'sakura', () => act('refuse', no));
    P.show(0, 'Пароль снимаю только хозяину. Открой три карточки и реши, его ли это ноутбук.', h('div', { class: 'sk-duo' }, P.laptop([h('span', { class: 'sk-zzz', 'aria-hidden': 'true' }, '🔒'), h('b', {}, 'Настройки закрыты'), 'Пароль помнит хозяин. Наполовину.']), proofs('see', K.FIRST, () => st.seen)), acts(take, no));
  }

  // ================================================================ прибор
  function tool() {
    const art = drawChips(), card = (m, icon, name, what) => { const b = h('button', { type: 'button', class: 'sk-tool', onclick: () => { const r = act(m, b); art.classList.toggle('clip', m === 'clip'); if (r.code === 'ok') copy(); } }, h('span', { 'aria-hidden': 'true' }, icon), h('b', {}, name), h('small', {}, what)); return b; };
    P.show(1, 'Хозяин свой! Теперь решай, чем читать: пароль сторожит кто-то один из этих двоих.', art, h('div', { class: 'sk-tools' }, card('clip', '🦎', 'Прищепка «Гекконыч»', 'читает BIOS'), card('prog', '🎛️', 'Программатор контроллеров', 'читает контроллер клавиатуры')));
  }

  // ================================================================ копия: два чтения сходятся
  function copy() {
    const all = st.d.notes, mini = name => { const cells = all.slice(0, 18).map(x => h('i', { class: 'sk-c' + x.hue })); return { cells, el: h('div', { class: 'sk-read' }, name, h('div', { 'aria-hidden': 'true' }, cells)) }; }, a = mini('Чтение 1'), b = mini('Чтение 2'), same = h('div', { class: 'sk-same', 'aria-hidden': 'true' }, '?'), slot = acts();
    const wipe = btn('🧽 Стереть пароль', 'sakura', () => { if (!busy) act('wipe', wipe); }), save = btn('💾 Прочитать дважды и сохранить', 'mint', () => {
      if (busy) return; busy = true; if (document.activeElement === save) P.view.focus({ preventScroll: true }); wipe.hidden = save.hidden = true; noise(0.5, { vol: 0.05, hp: 900, lp: 3000 });
      P.run({ ms: 1700, at: slot, tick: k => { const n = k * 2 * a.cells.length; [a, b].forEach((r, j) => r.cells.forEach((c, i) => c.classList.toggle('in', i < n - j * a.cells.length))); }, end: () => { same.textContent = '='; same.classList.add('ok'); P.later(() => { busy = false; act('copy', null); P.badge('💾 Копия в сейфе'); board(); }, P.calm ? 0 : 650); } });
    });
    slot.append(save, wipe);
    P.show(2, 'Вот он, сторож: контроллер клавиатуры. Что делаем первым?', h('div', { class: 'sk-reads' }, a.el, same, b.el), slot);
  }

  // ================================================================ доска с бумажками
  function board() {
    const first = st.step === 'first', els = {}, num = h('div', { class: 'sk-num' }), place = h('div');
    const note = x => {
      const el = els[x.id] = h('button', { type: 'button', class: 'sk-note sk-c' + x.hue + (x.worn ? ' worn' : ''), style: { '--r': x.tilt + 'deg' }, onclick: () => tear(x, el) }, h('span', { class: 'sk-pap' }, x.key ? drawKey(x.key) : [h('em', { 'aria-hidden': 'true' }, x.pic), h('span', {}, x.text)]));
      el.setAttribute('aria-label', x.key ? KEYNAME[x.key] : `Бумажка: ${x.text}`); if (first && x.id === st.d.point) { el.classList.add('point'); el.append(h('span', { class: 'sk-here' }, '🌸 вот она!')); }
      if (st.off.includes(x.id)) gone(x.id); return el;
    };
    const gone = id => { const el = els[id]; el.classList.add('off'); el.classList.remove('hot', 'point'); el.querySelector('.sk-here')?.remove(); el.setAttribute('aria-label', 'Пустое место'); };
    const count = () => { num.textContent = `снято: ${K.taken(st)}`; };
    function tear(x, el) {
      const r = act('tear:' + x.id, el, true);
      if (r.code === 'ok') { gone(x.id); el.classList.add('fall'); noise(0.16, { vol: 0.12, hp: 1600, lp: 9000 }); tone(500 + K.taken(st) * 45, 0.07, { type: 'triangle', vol: 0.07, at: 0.05 }); count(); P.say(first ? r.say : `${r.say}. Ищем дальше: ключи с усами.`); }
      else if (r.code === 'no') { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
    }
    const list = where => h('div', { class: 'sk-notes' }, st.d.notes.filter(x => x.place === where).map(note));
    function log(open) {
      if (open) return fill(place, h('div', { class: 'sk-log' }, h('b', {}, '📜 Журнал записей'), list('log')));
      const roll = h('button', { type: 'button', class: 'sk-roll' + (st.fails > 1 ? ' tip-blink' : ''), onclick: () => { const r = act('roll', roll); if (r.code !== 'ok') return; noise(0.3, { vol: 0.08, hp: 700, lp: 4000 }); log(true); P.say(r.say + ' Ищем те же усы.'); place.querySelector('.sk-note')?.focus({ preventScroll: true }); place.scrollIntoView({ block: 'nearest' }); } }, h('span', { 'aria-hidden': 'true' }, '📜'), h('span', {}, h('b', {}, 'Журнал записей'), h('small', {}, 'свёрнут')));
      return fill(place, roll);
    }
    const go = btn('⚡ Записать и включить', 'mint', () => {
      const r = act('write', go); if (st.step === 'shut') return shut(); if (st.step === 'open') return opened();
      if (r.hint) { els[r.hint].classList.add('hot'); els[r.hint].scrollIntoView({ block: 'center' }); } return undefined;
    });
    const want = h('div', { class: 'sk-want' }, h('b', {}, 'РАЗЫСКИВАЕТСЯ'), drawKey(), h('span', {}, 'ключ с усами'), h('small', {}, 'Все копии пароля нарисованы одинаково. Цвет бумаги ничего не значит.'));
    count(); log(st.log);
    P.show(3, first ? 'Вот память сторожа. Я уже нашла, где пароль! Бумажка одна, я уверена. Срывай её и включаем.' : st.fails > 1 ? 'На доске усов больше нет. Значит, он пишет где-то ещё. Что это за рулон под доской?' : 'Ищем все одинаковые. Срывай ключи с усами, остальное не трогаем. Сколько их, не знает никто.',
      h('div', { class: 'sk-desk' }, h('div', { class: 'sk-side' }, want, num, go), h('div', { class: 'sk-cork' }, list('board'), place)));
    if (st.fails > 1 && !st.log && isNarrow()) place.scrollIntoView({ block: 'center' });      // на телефоне рулон под доской не виден
  }

  // ================================================================ не сошлось: сначала её ошибка, потом журнал
  function shut() {
    const one = st.fails < 2, back = btn(one ? '↩ Вернуть из копии и искать все' : '🔎 Искать дальше', 'mint', () => { const r = K.move(st, 'back'); st = r.s; board(); });
    back.dataset.first = ''; tone(180, 0.22, { type: 'sawtooth', vol: 0.07 }); tone(140, 0.3, { type: 'sawtooth', vol: 0.07, at: 0.2 });
    P.show(4, one ? 'Ой. Не сошлось.' : 'Опять не сошлось! Но он уже сомневается.', P.laptop([h('div', { class: 'sk-row', 'aria-hidden': 'true' }, one ? drawKey('pass', 'gone') : h('b', {}, '📌'), h('b', {}, '≠'), drawKey()), h('b', {}, 'Записки о пароле не сходятся'), one ? 'Ошибка: тут пусто, а там ключ.' : 'Ошибка: на доске пусто, а я помню усы.'], 'bad'),
      P.talk(one ? 'Это я. Нашла одну бумажку и обрадовалась. А он записал пароль несколько раз и сверяет записи между собой. Хорошо, что копия есть: сейчас верну всё как было.' : 'Ничего не сломалось, копия на месте. Просто где-то лежит ещё. Он записывает не только на доску.'), acts(back));
  }

  // ================================================================ открылось
  function opened() {
    const again = btn('🧠 Запустить ещё раз', 'lemon', () => act('again', again)), disk = btn('💽 Открыть заодно диск', 'sky', () => act('disk', disk)), give = btn('💻 Отдать ноутбук', 'mint', () => { act('give', null); two(); });
    give.dataset.first = ''; P.chime([523, 659, 784, 1047]); P.client('Пустил! Меня! В мои же настройки!');
    P.show(4, `Открылось! Бумажек было ${K.count(st)}. Можно отдавать.`, P.laptop([h('b', {}, '⚙️ Настройки открыты'), h('ul', { class: 'sk-menu' }, [['Пароль', 'не стоит'], ['Яркость', 'на семь'], ['Диск', '🔒 свой замок']].map(([a, b]) => h('li', {}, h('span', {}, a), h('b', {}, b))))], 'good'),
      P.talk('Сам пароль так никто и не узнал. Ни ты, ни я, ни хозяин. Мы только сняли записки о нём.'), acts(give, again, disk));
  }

  // ================================================================ «и этот заодно»
  function two() {
    const d = K.second(st), deny = btn('✋ Отказать', 'sakura', () => { if (act('deny', deny).code === 'ok') end(); }), go = btn('🧠 Запустить «Склероз»', 'mint', () => act('run', go));
    P.client(d.hi);
    P.show(5, 'Ещё один ноутбук, тоже с паролем. Посмотри карточки и решай: запускаем или отказываем?', h('div', { class: 'sk-duo sk-two' }, P.laptop([h('span', { class: 'sk-zzz', 'aria-hidden': 'true' }, '🔒'), h('b', {}, 'Настройки закрыты'), 'Хозяин, это ты?'], 'off'), proofs('also', d, () => st.seen2)), acts(go, deny));
  }
  function end() {
    const d = K.second(st);
    P.sheet({ pic: h('div', { class: 'sk-pair' }, h('div', {}, h('span', { 'aria-hidden': 'true' }, '💻🔓'), 'Свой: открыт'), h('div', {}, h('span', { 'aria-hidden': 'true' }, '💻🏠'), 'Второй: ждёт хозяина')),
      talk: [P.talk(K.refusal(st) + ' А за честное «нет» в хорошей мастерской тоже платят.'), P.talk(d.bye, row.who)],
      cant: ['Не узнаёт пароль, а только стирает запись о нём.', 'Не открывает диск: шифрование и пароль диска остаются.', 'Не работает издалека: нужны плата на столе и программатор.', 'Проверена в железе на одной серии контроллеров. Вторая — пока опыт: там стирание задевает серийный номер, без копии нельзя. Остальных не знает.', 'Не знает, чей ноутбук. Это решает человек.'],
      did: ['Копий бывает разное число, и контроллер их сверяет. Программа сама ищет все, и в журнале тоже.', 'Ничего не нашла — ничего не меняет.'],
      made: ['Доска, бумажки и ключ с усами. Настоящая запись выглядит иначе, и показывать её мы не стали.', 'Сколько копий и где. Обычно их меньше: пара полных и несколько частичных, хотя встречалась и дюжина. И журнал есть не у всех.', 'Три карточки с уликами. Программа ноутбук не допрашивает, она просит брать только свой или с согласия хозяина.', 'Ошибка Сервер-тян. Но снять не все копии — обычная причина такой беды и в жизни.', 'Двойное чтение — привычка нашей мастерской. Программа просит одного: сохранить копию до записи.', 'Клиент и оба ноутбука.'],
      text: 'Сервер-тян: «Замок, который снимают всем подряд, ничего не запирает».' });
  }

  who();
  return { cleanup: P.cleanup };
}
