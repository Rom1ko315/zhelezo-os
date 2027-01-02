// «Сытомер» на Верстаке: гость сам работает напоминанием. Позвать один раз и вовремя легко, промолчать, когда чешется рука, — вот работа.
// Опросы, где решать нечего, проходят одним нажатием: на кнопке написано, сколько минут молчим. Пороги, время и ответы — fix-prog-sytom-core.js, рамка — fix-prog-kit.js. Здесь стол, шкала, сонный клиент и звук.
import { frame, h, fill, btn } from './fix-prog-kit.js';
import { tone } from '../sound.js';
import { needCss } from '../extra.js';
import { blink } from './tip.js';
import * as S from './fix-prog-sytom-core.js';

const NAME = { mouse: ['🖱️', 'Мышь'], head: ['🎧', 'Наушники'], keys: ['⌨️', 'Клавиатура'], old: ['🐁', 'Старая мышь'] };
const FROM = 25, TO = 38, left = p => (Math.max(FROM + 0.6, Math.min(TO - 0.5, p)) - FROM) / (TO - FROM) * 100 + '%';      // шкала показывает только кусок вокруг порогов: весь он шириной в три процента
const YES = ['ring1', 'slow', 'ring2', 'hush', 'armed', 'out', 'wise', 'plug'], EARLY = ['first', 'early', 'exact', 'callfirst', 'noneed', 'justout', 'himself', 'short'], NO = ['again', 'charging', 'ring:head', 'ring:keys', 'pillow', 'zero'];
const kind = c => (YES.includes(c) ? 'ok' : EARLY.includes(c) ? 'early' : NO.includes(c) ? 'no' : '');
const CLIENT = {
  ring1: 'М-м? А, мышь. Кормлю, кормлю…', slow: 'М-м? Она уже почти спит. Понимаю её.', nap: 'До тридцати одного довёл! Всё, сыта. Сплю.', trap: 'Опять двадцать девять, а ты молчишь. Звонок сломался!', hush: 'Ладно… Значит, не сломался. Просто воспитанный.', wise: 'Сам воткнулся? Какой хороший шнур.',
  'ring:keys': 'А? Кто? Клавиатура? Она же ничего не сказала…', 'ring:head': 'Наушники? Они сытые. Я на них лежу.', early: 'Уже пора?.. Нет? Тогда зачем…', exact: 'Тридцать — это же ещё тридцать…', again: 'Да слышу я, слышу!', charging: 'Она же ест…', pillow: 'Пф-ф.', zero: 'Мышь не просыпается. Вот это сон!', ring2: 'О. Зовут. Значит, по делу. Встаю… почти.',
};
const NOW = s => {
  const n = S.next(s);
  if (n.startsWith('ask')) return 'Ты теперь напоминание. Сначала узнай, кто на столе умеет говорить о заряде: нажми на каждого.';
  if (n.startsWith('ring')) return s.calls ? 'Ниже тридцати, и звонок взведён. Что делает хорошее напоминание?' : 'Голодная! Зови, пока не уснула.';
  if (n === 'cable') return s.plug ? 'Звонок взведён. Вынимай шнур.' : 'Звать нельзя, а кормить можно. Воткни шнур и дотяни до 33.';
  if (s.plug) return 'Мышь ест. Шнур не трогай, пока не дойдёт до 33.';
  if (s.nap) return 'Позвали! Посмотрим, как он её накормит.';
  if (s.calls && !s.armed) return hungryNow(s) ? 'Мышь голодная, но её уже звали. Решай: звать или молчать?' : 'Звонок спит до 33. Молчим.';
  return 'Мышь понемногу голодает. Позови, когда станет ниже 30. Не раньше.';
};
const QUIET = { 1: '🤫 Молчать 2 минуты', 2: '🤫 Молчать 4 минуты', 3: '🤫 Молчать 6 минут', 4: '🤫 Молчать 8 минут' };      // один опрос — две минуты
const SOON = 'Ещё не всех спросили. Даже кто молчит: мне надо знать, что он молчит.';
const hungryNow = s => S.hungry(s.pct);

export function mount(kit, row) {
  needCss('css/wow-prog2.css');
  const P = frame(kit, row, { steps: ['Кто на столе', 'Позвать', 'Промолчать'] });
  let st = S.begin(), miss = 0, polls = 0, hint = null, mood = '';
  const at = {};
  // ---------------------------------------------------------------- стол: спросить каждого
  const words = { mouse: '34 %', head: '≈ 41 %', keys: 'Хороший', old: '…' };
  const asks = Object.fromEntries(S.DEV.map(d => [d, h('span', { class: 'sy-says' }, '?')]));
  const table = h('div', { class: 'sy-table', role: 'group', 'aria-label': 'Что лежит на столе' }, S.DEV.map(d => (at['ask:' + d] = h('button', { type: 'button', class: 'sy-dev d-' + d, onclick: () => go('ask:' + d) }, asks[d], h('span', { class: 'sy-pic', 'aria-hidden': 'true' }, NAME[d][0]), h('b', {}, NAME[d][1])))));
  const start = btn('🌙 Спи, я покараулю', 'mint', () => (S.day(st) ? night() : P.tell(start, st.asked.length ? SOON : S.SAY.first, 'early')), 'tip-early'), first = P.acts(start);
  // ---------------------------------------------------------------- список программы: кто ответил, тот и в нём
  const val = {}, rows = {};
  const list = h('ul', { class: 'sy-list', 'aria-label': 'Список в «Сытомере»' }, ['mouse', 'head', 'keys'].map(d => {
    const bell = at['ring:' + d] = h('button', { type: 'button', class: 'btn sm sy-bell', style: { '--c': 'var(--lemon)' }, 'aria-label': `Позвать: ${NAME[d][1]}`, onclick: () => go('ring:' + d) }, '🔔 Позвать');
    return (rows[d] = h('li', {}, h('span', { 'aria-hidden': 'true' }, NAME[d][0]), h('span', {}, h('small', {}, NAME[d][1]), val[d] = h('b')), bell));
  }));
  // ---------------------------------------------------------------- шкала с двумя рисками
  const who = h('div', { class: 'sy-run' }, h('b'), h('span', { 'aria-hidden': 'true' }, '🖱️')), low = h('span', { class: 'sy-flag f30', style: { left: left(S.LOW) } }, h('b', {}, '30'), h('i', { 'aria-hidden': 'true' })), arm = h('span', { class: 'sy-flag f33', style: { left: left(S.ARM) } }, h('b', {}, '33'), h('i', { 'aria-hidden': 'true' }));
  const rule = h('div', { class: 'sy-rule', role: 'img' }, h('div', { class: 'sy-zones', 'aria-hidden': 'true' }, h('span', {}, 'голодная'), h('span', {}, 'терпит'), h('span', {}, 'сытая')), low, arm, who);
  const clock = h('span', { class: 'sy-clock' }), bell = h('span', { class: 'sy-state', role: 'status' });
  const face = h('span', { class: 'sy-face', 'aria-hidden': 'true' }), zzz = h('span', { class: 'sy-zzz', 'aria-hidden': 'true' }, 'Zzz'), note = h('p', { class: 'sy-note', hidden: true }), speech = h('small', { role: 'status' });
  const bed = h('div', { class: 'sy-bed' }, h('div', { class: 'sy-head' }, face, zzz), h('div', { class: 'sy-sheet' }, h('b', {}, row.who[1]), speech), note);
  at.time = h('button', { type: 'button', class: 'btn sy-time', style: { '--c': 'var(--sky)' }, 'data-first': '', onclick: () => go('time') }); at.cable = btn('', 'peach', () => go('cable'));
  const main = h('div', { class: 'sy' }, h('div', { class: 'sy-line' }, clock, bell), rule, h('div', { class: 'sy-two' }, list, bed), P.acts(at.time, at.cable));

  function paint() {
    const min = 12 * 60 + polls * S.MIN, p = `${st.pct} %`;
    for (const d of S.DEV) { const on = st.asked.includes(d); asks[d].textContent = on ? words[d] : '?'; at['ask:' + d].classList.toggle('on', on); } start.classList.toggle('tip-early', !S.day(st));
    fill(clock, '🕛 ', `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`);
    fill(bell, st.armed ? '🔔 Звонок взведён' : `🔕 Звонок спит до ${S.ARM} %`); bell.classList.toggle('off', !st.armed);
    who.style.left = left(st.pct); who.firstChild.textContent = p; who.classList.toggle('eat', st.plug); main.classList.toggle('armed', st.armed);
    rule.setAttribute('aria-label', `Шкала: у мыши ${p}. Звать ниже ${S.LOW} %, снова можно с ${S.ARM} %`);
    val.mouse.textContent = p; val.head.textContent = `≈ ${S.headPct(st)} %`; val.keys.textContent = S.keysWord(st); rows.mouse.classList.toggle('low', hungryNow(st));
    face.textContent = st.won ? '🙂' : st.fuss > 1 ? '😣' : st.fuss ? '😒' : '😴'; zzz.hidden = st.won || st.fuss > 0;
    mood = st.won ? 'проснулся сам' : st.fuss > 1 ? 'ещё раз — и подушка' : st.fuss ? 'ворочается' : 'спит';
    at.time.textContent = st.plug ? '⏳ Ждать 2 минуты' : QUIET[S.act(st, 'time').polls] || QUIET[1]; at.cable.textContent = st.plug ? '🔌 Вынуть шнур' : '🔌 Воткнуть шнур'; at.cable.classList.toggle('tip-early', !st.plug && !st.quiet && !(st.calls && hungryNow(st)));
  }
  // слова клиента — на одеяле, рядом с кнопками: наверху телефона их закрывает липкая строка
  const speak = text => { speech.textContent = text ? `«${text}»` : mood; };
  const calmDown = () => { blink(hint, false); hint = null; };
  const ring = ok => { note.hidden = false; fill(note, ok ? `🔔 Мышь: ${st.pct} %. Покорми` : '🔔 Дзынь!'); note.classList.toggle('bad', !ok); (ok ? [1175, 1568] : [880, 880]).forEach((f, i) => tone(f, 0.16, { type: 'sine', vol: 0.16, at: i * 0.12 })); };
  function go(m) {
    if (st.won) return P.tell(at[m], S.SAY.done);           // всё уже случилось, остался лист
    const was = st, r = S.act(st, m); if (!r) return; calmDown(); st = r.s;
    const back = r.code === 'pillow', moved = st !== was && !(m.startsWith('ring') && st.calls === was.calls); if (r.code === 'zero') polls = 4; else if (m === 'time' && S.day(was)) polls += r.polls || 1;
    note.hidden = true; if (m.startsWith('ring') && r.code !== 'first') { ring(st.calls > was.calls); if (back) fill(note, '🛏️ На колонке подушка'); }
    paint();
    if (r.code === 'ring1' || r.code === 'slow') P.show(2, '', main);      // дальше заказ уже о молчании
    if (r.code === 'armed') P.chime([1319, 1760]);
    P.tell(at[m], r.ready ? r.say + ' Все опрошены.' : r.say, kind(r.code));
    speak(CLIENT[r.code]);
    if (r.ready) { P.say(S.SAY.all); if (P.root.contains(document.activeElement)) start.focus({ preventScroll: true }); return; }
    if (st.won) return victory();
    if (moved) { miss = 0; P.say(NOW(st)); } else if (++miss >= 2) { const n = S.next(st); hint = at[n]; blink(hint); }      // второй раз подряд мимо — показываем, куда
  }
  function night() { paint(); P.show(1, NOW(st), main); speak('Мышь доверяю тебе. Разбуди, когда проголодается.'); tone(330, 0.5, { type: 'sine', vol: 0.1, slide: 220 }); }
  function victory() {
    kit.won?.({ ok: true }); P.say('Оба нужных звонка дошли. А молчать, оказывается, труднее. Ты хорошее напоминание!');
    const end = btn('📋 Что в итоге', 'mint', sheet); at.time.parentElement.replaceChildren(end); if (P.root.contains(document.activeElement) || document.activeElement === document.body) end.focus({ preventScroll: true });
  }
  function sheet() {
    calmDown();
    P.sheet({
      talk: [P.talk('По делу будили два раза. Для меня это рекорд тишины.', row.who), P.talk('Звонить умеет любой будильник. Хорошее напоминание умеет ещё и молчать.')],
      did: ['Спрашивает устройства раз в две минуты.', 'Зовёт, когда заряд ниже 30 %. Ещё раз — только когда заряд дорастёт до 33 % и снова упадёт.', '«≈» — это оценка по напряжению.'],
      cant: ['Без процентов не напомнит: «Низкий» с тридцатью не сравнить.', 'Кого не слышит, того не покажет. И не выдумает.', 'Только читает: заряжать всё равно тебе.', 'Подзарядишь до 31 — второй раз не позовёт.'],
      made: ['Клиента, его стол и подушку.', 'Скорость: настоящая мышь за две минуты почти не худеет, и скучное мы промотали.', 'Шнур и слова «голодная» и «сытая».'],
      text: 'Мышь сыта, клиент выспался. Напоминание свободно.',
    });
  }
  paint(); P.show(0, NOW(st), table, first);
  return { cleanup() { calmDown(); P.cleanup(); } };
}
