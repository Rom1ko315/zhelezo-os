// «ВаттВерни» на Верстаке: холодный ноутбук, большая стрелка и терпение. Первый визит гость лечит руками, во втором та же кнопка честно ничего не может.
// Что можно и в каком порядке, решает fix-prog-vatt-core.js, рамка — fix-prog-kit.js. Здесь стрелка, стол и звук.
import { frame, h, s, fill, btn } from './fix-prog-kit.js';
import { isNarrow } from '../util.js';
import { tone, noise } from '../sound.js';
import { needCss } from '../extra.js';
import { blink, tipAt } from './tip.js';
import * as V from './fix-prog-vatt-core.js';

const TOP = 130, deg = w => w / TOP * 180 - 90, C = 150;     // шкала — половина круга, от 0 до 130 ватт
const dot = (w, r) => { const a = deg(w) * Math.PI / 180; return [(C + r * Math.sin(a)).toFixed(1), (C - r * Math.cos(a)).toFixed(1)]; };
const arc = (a, b, r) => `M${dot(a, r)}A${r} ${r} 0 0 1 ${dot(b, r)}`;
const EARLY = ['none', 'yawn', 'pair', 'check', 'soft', 'order', 'soft2', 'again'], NO = ['old', 'unsaved', 'needle', 'fail', 'fail2'], YES = ['stuck', 'deli1', 'podst', 'deli2', 'saved', 'card', 'back', 'thin', 'brick', 'sharp'];
const kind = c => (YES.includes(c) ? 'ok' : EARLY.includes(c) ? 'early' : NO.includes(c) ? 'no' : '');
// верхняя строка: что делать сейчас
const NOW = {
  measure: x => (!x.n ? '68 °C для видеокарты прохладно: её цель — 87. А игра ползёт. Посмотрим, сколько ватт ей дают. Жми «Замер».' : x.n < V.NEED ? 'Он холодный, а игра ползёт. Посмотрим, сколько ватт ему дают. Жми «Замер».' : 'Помогло или нет? Скажет только стрелка. Жми «Замер».'),
  deli: x => (x.half ? '«Подстройка» уже на ногах. Разбуди «Делёжку» ещё раз.' : 'Ватты на двоих делит «Делёжка»: процессору и видеокарте. И она уснула. Буди!'),
  podst: () => 'Шаг два: «Подстройка». Она шепчет «Делёжке», кому сколько.',
  save: () => 'Остался шаг три: перезапустить видеокарту. Экран моргнёт, так что сначала сохрани замок.',
  card: () => 'Замок в безопасности. Теперь перезапусти видеокарту.',
  week: () => 'Вылечили! Отпускаем клиента. Что будет через неделю?',
  fix: () => 'Опять 30. Но теперь у нас есть программа: она делает все три шага сама. Жми кнопку.',
  brick: () => 'Программа сделала всё, что умеет. Посмотри на стол: что там не так, как в прошлый раз?',
};
const CLIENT = {
  unsaved: 'Там же башня недостроена! И дракон!', saved: 'Дракон сохранён. Можно дышать.', crash: 'Мой замок!.. Ладно. Зато будет что строить.', back: 'Потеплел! Потрогай! Ай! Горячий! Спасибо!',
  week: 'Опять холодный! А я ничего не менял. Совсем ничего.', fail: 'Как не помогло? А в рюкзаке у меня только носки и какой-то кирпич.', thin: 'Зато лёгкая! Родная весит как кирпич.', brick: 'Так кирпич — это и есть зарядка?! О, греется!', sharp: 'Погоди, этот кирпич — зарядка?! О, греется!',
};
const LOG = ['Замер 1 — 30 Вт', 'Замер 2 — 30 Вт', 'Замер 3 — 30 Вт. Залип', 'Шаг 1, «Делёжка» — 30 Вт', 'Шаг 2, «Подстройка», «Делёжка» — 30 Вт', 'Шаг 3, видеокарта — 30 Вт', 'Не помогло: всё ещё 30 Вт'];

function drawGauge() {
  const pin = s('g', { class: 'vt-pin' }, s('path', { d: `M${C - 6} ${C}L${C} 50L${C + 6} ${C}z` })), t = (w, r, text, cls = '') => { const [x, y] = dot(w, r); return s('text', { x, y, class: cls }, text); };
  const ticks = Array.from({ length: 14 }, (_, i) => `M${dot(i * 10, 118)}L${dot(i * 10, i % 5 ? 110 : 104)}`).join('');
  return { pin, svg: s('svg', { viewBox: '0 0 300 192', class: 'vt-dial', 'aria-hidden': 'true' }, s('path', { class: 'vt-face', d: `M4 188V150A146 146 0 0 1 296 150V188z` }),
    s('path', { class: 'vt-low', d: arc(0, V.FULL / 2, 111) }), s('path', { class: 'vt-good', d: arc(V.FULL / 2, TOP, 111) }), s('path', { class: 'vt-tick', d: ticks }),
    t(1, 130, '0'), t(30, 130, '30'), t(60, 130, '60'), t(90, 130, '90'), t(115, 130, '115', 'big'), s('path', { class: 'vt-mark', d: `M${dot(115, 113)}L${dot(115, 96)}` }), pin, s('circle', { cx: C, cy: C, r: 11, class: 'vt-hub' })) };
}
// замок из кубиков. Дракон летает рывками, пока видеокарте не дают ватт
function drawCastle() {
  const r = (x, y, w, hh, c) => s('rect', { x, y, width: w, height: hh, class: c }), teeth = (x, y, n) => Array.from({ length: n }, (_, i) => r(x + i * 12, y - 7, 7, 8, 'a'));
  return s('svg', { viewBox: '0 0 260 118', class: 'vt-castle', 'aria-hidden': 'true' }, s('path', { class: 'hill', d: 'M0 118V98Q70 78 140 92T260 88V118z' }),
    s('g', { class: 'up' }, r(84, 54, 84, 44, 'a'), teeth(86, 55, 7), r(66, 34, 28, 64, 'b'), teeth(66, 35, 3), r(158, 48, 28, 50, 'b dash'), r(118, 74, 18, 24, 'c'), r(75, 46, 9, 12, 'c'), s('path', { class: 'flag', d: 'M80 28V8l18 6-18 6' })),
    s('g', { class: 'heap' }, r(70, 88, 22, 14, 'a'), r(94, 92, 18, 12, 'b'), r(114, 84, 24, 16, 'a'), r(140, 92, 20, 12, 'b'), r(100, 78, 18, 12, 'b'), r(164, 94, 14, 10, 'a')),
    s('g', { class: 'vt-fly' }, s('text', { x: 0, y: 34, class: 'vt-drake' }, '🐉')));
}

export function mount(kit, row) {
  needCss('css/wow-prog2.css');
  const P = frame(kit, row, { steps: ['Замеры', 'Шаги', 'Через неделю'] });
  let st = V.begin(), busy = '', miss = 0, hint = null;
  const at = {};                                             // ход → его кнопка
  const { pin, svg } = drawGauge(), lcd = h('b', { class: 'vt-lcd' });
  const turn = w => { pin.style.transform = `rotate(${deg(w)}deg)`; lcd.textContent = `${w} Вт`; at.needle?.setAttribute('aria-label', `Ваттметр: ${w} ватт при штатных ${V.FULL}. Потянуть стрелку пальцем`); };
  const key = (m, cls, ...kids) => (at[m] = h('button', { type: 'button', class: cls, onclick: () => go(m) }, kids));
  const gauge = key('needle', 'vt-gauge', svg, lcd), slots = [0, 1, 2].map(() => h('li', {})), tape = h('ol', { class: 'vt-tape', 'aria-label': 'Лента замеров' }, slots);
  at.measure = btn('📟 Замер', 'lemon', () => go('measure')); at.measure.dataset.first = '';
  const temp = h('span', { class: 'vt-temp' }), fps = h('span', { class: 'vt-fps' }), lap = P.laptop([drawCastle(), temp, fps], 'vt-lap');
  const save = key('save', 'vt-thing', h('span', { 'aria-hidden': 'true' }, '💾'), h('b', {}, 'Сохранить')), plug = key('plug', 'vt-thing'), bag = key('brick', 'vt-thing', h('span', { 'aria-hidden': 'true' }, '🎒'), h('b', {}, 'Рюкзак'));
  const who = {};
  const step = (m, n, name, job) => { const face = h('span', { class: 'vt-who', 'aria-hidden': 'true' }), mood = h('em'); who[m] = { face, mood }; return key(m, 'vt-step', h('i', { 'aria-hidden': 'true' }, n), face, h('b', {}, name), h('small', {}, job), mood); };
  const steps = h('div', { class: 'vt-steps', role: 'group', 'aria-label': 'Три шага, от мягкого к жёсткому' }, step('deli', '1', '«Делёжка»', 'делит ватты'), step('podst', '2', '«Подстройка»', 'шепчет, кому сколько'), step('card', '3', 'Видеокарта', 'перезапуск: экран моргнёт'));
  at.week = btn('📅 Прошла неделя', 'mint', () => go('week')); const after = P.acts(at.week); after.hidden = true;
  const log = h('ol', { class: 'vt-log', 'aria-label': 'Что сделала программа' }, h('li', {}, 'Готова. Сама в фоне не сидит.')); at.fix = btn('🩹 Проверить и вылечить', 'mint', () => go('fix')); const press = P.acts(at.fix);
  const app = h('div', { class: 'vt-app', role: 'group', 'aria-label': 'Программа «ВаттВерни»' }, h('div', { class: 'vt-bar' }, '🧊 ВаттВерни'), press, log), left = h('div', { class: 'vt-left' }, gauge, tape, P.acts(at.measure));
  // слова клиента — внутри сцены, а не под шапкой: на телефоне шапку закрывает липкая строка
  const voice = h('div', { class: 'pg-client vt-voice', role: 'status' }), speak = text => fill(voice, text ? P.talk(text, row.who) : null);
  const right = h('div', { class: 'vt-right' }, lap, h('div', { class: 'vt-table' }, save, plug, bag)), foot = h('div', { class: 'vt-foot' }, voice, after), main = h('div', { class: 'vt' }, h('div', { class: 'vt-top' }, left, right), steps, foot);
  const dark = h('div', { class: 'vt-dark', 'aria-hidden': 'true' }, h('span', {}, '🥵 Кто выключил?')); P.root.append(dark);

  const mood = (m, face, text, on) => { fill(who[m].face, face); fill(who[m].mood, text); at[m].classList.toggle('on', on); };
  function paint() {
    const two = st.act === 2, warm = !V.stuck(st.w), thin = two && !st.won, up = st.step >= 2 || st.half;
    main.classList.toggle('warm', warm); main.classList.toggle('lost', st.lost && !two);
    fill(temp, warm ? '🔥 греется!' : '❄️ 68 °C'); fill(fps, warm ? 'летает' : 'слайд-шоу');
    slots.forEach((li, i) => { li.textContent = i < st.n ? `${V.LOW} Вт` : '—'; li.className = i < st.n ? 'in' : ''; }); tape.classList.toggle('full', st.n >= V.NEED); tape.hidden = two;
    fill(plug, h('span', { class: thin ? 'thin' : '', 'aria-hidden': 'true' }, '🔌'), h('b', {}, 'Зарядка')); plug.classList.toggle('thin', thin); plug.setAttribute('aria-label', thin ? 'Зарядка: маленькая, провод тоненький' : 'Зарядка: родная, провод толстый');
    save.classList.toggle('on', st.saved);
    mood('deli', st.step ? '👀' : '😴', st.half ? 'ждёт новостей' : st.step ? 'проснулась' : 'спит', st.step > 0 && !st.half); mood('podst', up ? '👀' : '😴', up ? 'проснулась' : 'спит', up); mood('card', st.step === 3 ? '✨' : '🥶', st.step === 3 ? 'перезапущена' : 'зевает', st.step === 3);
    after.hidden = two ? !st.won : !warm;
  }
  const calmDown = () => { blink(hint, false); hint = null; };
  const line = () => { const n = V.next(st); if (n) P.say(NOW[n](st)); };
  function answer(m, r, moved) {
    // над шагами — «Замер», а на телефоне над «Сохранить» — сами шаги: их сейчас и нажмут
    paint(); P.tell(at[m], r.say, kind(r.code), who[m] || m === 'save' && isNarrow() ? { below: true } : {}); if (CLIENT[r.code]) speak(CLIENT[r.code]); if (moved) { miss = 0; line(); return; }
    if (++miss >= 2 && V.next(st)) { hint = at[V.next(st)]; blink(hint); }      // второй раз подряд мимо — показываем, куда
  }
  function go(m) {
    if (busy) { P.tell(at[m], busy); return; }
    const was = st, r = V.act(st, m); if (!r) return; calmDown(); st = r.s; const moved = st !== was;
    if (m === 'measure') return swing(r, moved);
    if (r.code === 'card' || r.code === 'crash') return blackout(r);
    if (r.code === 'week') return secondVisit(r);
    if (m === 'fix' && !st.won) return program(r);
    answer(m, r, moved); if (m === 'deli' && moved || m === 'podst' && moved) tone(520, 0.12, { type: 'sine', vol: 0.12, slide: 880 });
    if (r.code === 'brick' || r.code === 'sharp') victory();
  }
  // Замер: стрелка падает, разгоняется и успокаивается. Торопить её нельзя, об этом и заказ. Последний замер сначала привычно замирает на тридцати
  function swing(r, moved) {
    const end = () => { busy = ''; main.classList.remove('run'); turn(st.w); tone(V.stuck(st.w) ? 330 : 1047, 0.09, { type: 'triangle', vol: 0.1 }); if (r.code === 'stuck') { at.measure.removeAttribute('data-first'); at.deli.dataset.first = ''; P.show(1, '', main); } answer('measure', r, moved); };
    if (P.calm) return end();
    tipAt(at.measure, ''); busy = 'Стрелка ещё идёт. Терпение.'; main.classList.add('run'); turn(0); P.later(() => turn(V.LOW), 260); for (let i = 0; i < 4; i++) tone(900, 0.02, { vol: 0.04, at: 0.2 + i * 0.17 });
    if (r.code === 'back') { P.later(() => { turn(V.FULL); noise(1.1, { vol: 0.09, hp: 200, lp: 2200 }); tone(150, 0.9, { type: 'sine', vol: 0.12, slide: 460 }); }, 1500); P.later(end, 2400); } else P.later(end, 1050);
  }
  // Гаснет один раз за весь заказ и только сцена. Кому мигание мешает, увидит пометку в шапке
  function blackout(r) {
    const back = () => { busy = ''; dark.classList.remove('on'); P.badge('🖥️ Экран моргнул'); answer('card', r, true); };
    if (P.calm) return back();
    busy = 'Тихо. Он перезапускается.'; speak(''); tipAt(at.card, ''); tone(120, 0.1, { type: 'square', vol: 0.1 }); dark.classList.add('on'); P.later(() => { paint(); tone(160, 0.08, { type: 'square', vol: 0.08 }); back(); }, 1500);
  }
  function secondVisit(r) {
    const held = P.root.contains(document.activeElement);      // кнопка с фокусом сейчас исчезнет
    P.badge(''); turn(st.w); main.classList.add('two'); left.append(app); at.measure.parentElement.remove(); steps.remove(); right.append(foot); at.fix.dataset.first = ''; paint(); P.show(2, '', main); speak(CLIENT.week); P.say(NOW.fix()); P.tell(at.fix, r.say); miss = 0; if (held) at.fix.focus({ preventScroll: true });
  }
  function program(r) {
    busy = 'Она работает. Не толкай под руку.'; fill(log); let n = 0; const end = () => { busy = ''; answer('fix', r, r.code === 'fail'); };
    P.run({ ms: st.tries > 1 ? 1600 : 4200, at: press, end, tick: k => { const from = n; for (const top = Math.ceil(k * LOG.length); n < top; n++) log.append(h('li', { class: n === LOG.length - 1 ? 'end' : '' }, LOG[n]));
      if (n > from && !P.calm) tone(n === LOG.length ? 240 : 600 + n * 20, 0.04, { vol: 0.05 }); } });      // звук один за раз: вкладку прятали — строки догоняют все вместе
  }
  function victory() {
    kit.won?.({ ok: true }); turn(st.w); noise(1.1, { vol: 0.08, hp: 200, lp: 2200 }); P.say('115 ватт, и без всякой программы. Больше лечить нечего.');
    const end = btn('📋 Что в итоге', 'mint', sheet); fill(after, end); after.hidden = false; if (P.root.contains(document.activeElement)) end.focus({ preventScroll: true });
  }
  function sheet() {
    calmDown(); P.badge('');
    P.sheet({
      talk: [P.talk(st.lost ? 'Замок строю заново. Теперь с подогревом.' : 'Замок цел, дракон цел, ноутбук горячий. Лучший день!', row.who), P.talk(st.tries ? 'Кнопка честная: сделала всё, что умеет, и призналась, что не помогло. Дальше смотрели глазами.' : 'Кнопка так и осталась ненажатой. Иногда хватает посмотреть на провод.')],
      did: ['Залип — это ниже половины штатного и три замера подряд.', 'Лечит по шагам, от мягкого к жёсткому. После каждого проверяет.', 'На третьем шаге экран моргает и 3D-программы могут упасть. Сначала сохранись.'],
      cant: ['Тонкую зарядку не вылечит: тут нужен родной блок.', 'От батареи мощность режут нарочно. Это она не трогает.', 'Датчик «на коленях» не выключит: решит ноутбук, что он у тебя на ногах, и урежет мощность сам.', 'Быстрый запуск системы тоже не её дело. А с ним залипание переживает выключение.', 'Проверена на одном ноутбуке и одной версии драйвера. Обновится драйвер — может ослепнуть.', 'В фоне не сидит: работает, только когда запустили.'],
      made: ['Клиента, замок и имена «Делёжка» и «Подстройка».', 'Что помог именно третий шаг: бывает, хватает первого.', 'Ровно 30 ватт от тонкой зарядки: у каждой по-своему.', 'Спешку: настоящие три замера идут около десяти секунд.'],
      text: 'Стрелка на 115, зарядка родная. Дальше греется без нас.',
    });
  }
  turn(st.w); paint(); P.show(0, NOW.measure(st), main);
  return { cleanup() { calmDown(); P.cleanup(); } };
}
