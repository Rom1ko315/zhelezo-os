// «Сытомер»: чистая логика заказа, без браузера и без часов: время идёт только ходом time, один ход — один опрос, две минуты.
// Опросы, на которых решать нечего, time проматывает сам: polls в ответе — сколько их прошло.
// Ход — act(s, ход) → { s, code, say, polls? }. Правила — из описания настоящей программы: зовёт, когда заряд ниже 30, и снова сможет, только когда он дорастёт до 33;
// «≈» — оценка по напряжению; нет процента — нет и напоминания; кто о батарее молчит, того в списке нет. Сцена — fix-prog-sytom.js.
export const LOW = 30, ARM = 33, MIN = 2, CAP = 37;
export const DEV = ['mouse', 'head', 'keys', 'old'];
export const MOVES = ['ask:mouse', 'ask:head', 'ask:keys', 'ask:old', 'ring:mouse', 'ring:head', 'ring:keys', 'time', 'cable'];
export const hungry = p => p < LOW;
// Как садится мышь до первого звонка. Ровно 30 — нарочно, на нём тянет позвать раньше времени, поэтому перемотка там встаёт
const DAY = [34, 32, 31, 30, 29, 28, 27, 20, 9, 0];
// asked — кого спросили; i — место в DAY; pct — заряд мыши; armed — звонок взведён; calls — сколько раз позвали вовремя; quiet — промолчали, когда звать было нельзя;
// nap — он проснулся и сейчас сунет шнур «на минутку»; plug — шнур в мыши; fuss — сколько раз звали зря
export const begin = () => ({ asked: [], i: 0, pct: DAY[0], armed: true, calls: 0, quiet: false, nap: false, plug: false, fuss: 0, won: false });
export const day = s => DEV.every(d => s.asked.includes(d));
// клавиатура сползает с «Хорошего» на «Низкий» посреди дня, и звонить ей всё равно не по чему
export const keysWord = s => (s.calls || s.i >= 2 ? 'Низкий' : 'Хороший');
export const headPct = s => 41 - (s.pct + s.calls) % 2;

export const SAY = {
  'ask:mouse': '«34 %». Чётко и по делу. Эту и будем сторожить.',
  'ask:head': '«≈ 41 %». Волна значит «примерно»: прикинули по напряжению.',
  'ask:keys': '«Хороший». Процентов не говорит. Ну хоть не хамит.',
  'ask:old': 'Молчит. В список не пишем: чего не слышно, того не выдумываем.',
  all: 'Все опрошены, трое в списке. Он засыпает, а напоминание теперь — ты.',
  seen: 'Уже спрашивали. Ответ в списке.',
  seenold: 'Всё ещё молчит. Бывает: заряд система у неё не спросит.',
  first: 'Сначала узнаем, кто на столе живёт. Потрогай всех четверых.',
  // время
  edge: 'Ровно 30. Чешется рука? А зовём, когда НИЖЕ тридцати.',
  now: '29! Вот теперь пора: зови.',
  late: 'Мышь голодная, а он не знает. Звони!',
  zero: 'Мышь уснула голодной. Отматываю день к порогу, никто не видел.',
  // звонки
  ring1: 'Вовремя! Одного раза хватило.',
  slow: 'Поздновато, но дошло. Звать можно сразу, как станет 29.',
  ring2: 'И снова вовремя: была на 33, опустилась ниже 30 — зовём.',
  early: 'Рано: порог тридцать. Будешь звать зря — перестанет верить.',
  exact: 'Тридцать — ещё не ниже тридцати. Один опрос терпения.',
  again: 'Уже звали. Он выключит звук и будет прав.',
  charging: 'Она уже ест. Зачем звать к столу того, кто жуёт?',
  'ring:head': 'Там почти сорок один. Сытые, не трогай.',
  'ring:keys': 'Нет процента — не с чем сравнить тридцать. За ней — только глазами.',
  pillow: 'Положил на колонку подушку. Убираю. Но это был намёк.',
  // ловушка: «сыта» на 31, снова 29, а звонить нельзя
  nap: 'Подзарядил до 31 и выдернул шнур. Герой. Но звонок взведётся только на 33.',
  trap: 'Снова 29. Но мы уже звали, а 33 не было. Думай.',
  hush: 'Верно молчишь. А он решил, что звонок сломался. Покорми её как следует: воткни шнур.',
  wait: 'Тишина правильная, но мышь голодная. Воткни шнур.',
  // шнур
  plug: 'Шнур в мыши. Теперь пусть идёт время.',
  noneed: 'Пока не просит. Шнур подождёт.',
  himself: 'Он уже сам тянется к шнуру. Дай ему две минуты.',
  justout: 'Он только что выдернул. Посмотрим, надолго ли хватит.',
  wise: 'Мимо звонка и сразу за шнур. Мудро! Пусть идёт время.',
  callfirst: 'Это его шнур. Сначала позови.',
  eat: '31. В прошлый раз он тут и выдернул. Ещё чуть-чуть.',
  armed: '33! Щёлк: звонок снова взведён. Шнур можно вынуть.',
  eats: 'Ест. Можно вынимать.',
  enough: 'Хватит: шнур короткий, он на нём уже лежит. Вынимаю.',
  short: 'Рано вынули: до 33 не дошло, звонок так и спит. Воткни ещё раз.',
  out: 'Шнур вынут, звонок взведён. Живём дальше.',
  done: 'Накормлена, позвана, проснулся сам. Всё.',
};
const out = (s, code, patch) => ({ s: patch ? { ...s, ...patch } : s, code, say: SAY[code] });
// Звать зря не стоит ничего, кроме нервов: на третий раз он кладёт на колонку подушку
const fussy = (s, code) => (s.fuss >= 2 ? out(s, 'pillow', { fuss: 0 }) : out(s, code, { fuss: s.fuss + 1 }));

export function act(s, m) {
  if (!MOVES.includes(m)) return null; if (s.won) return out(s, 'done');
  const [what, id] = m.split(':');
  if (what === 'ask') {
    if (s.asked.includes(id)) return out(s, id === 'old' ? 'seenold' : 'seen');
    const t = { ...s, asked: DEV.filter(d => d === id || s.asked.includes(d)) }; return { ...out(t, m), ready: day(t) };
  }
  if (!day(s)) return out(s, 'first');
  if (what === 'ring') return ring(s, id);
  return what === 'time' ? time(s) : cable(s);
}
function ring(s, id) {
  if (id !== 'mouse') return fussy(s, 'ring:' + id);
  if (s.plug) return fussy(s, 'charging');
  if (!s.armed) return fussy(s, 'again');
  if (!hungry(s.pct)) return fussy(s, s.pct === LOW ? 'exact' : 'early');
  return s.calls ? out(s, 'ring2', { calls: 2, armed: false, won: true, fuss: 0 }) : out(s, s.pct < LOW - 1 ? 'slow' : 'ring1', { calls: 1, armed: false, nap: true, fuss: 0 });
}
function time(s) {
  if (s.plug) {
    const pct = Math.min(CAP, s.pct % 2 ? s.pct + 2 : s.pct + 1), armed = s.armed || pct >= ARM;
    if (pct >= CAP) return out(s, 'enough', { pct, armed, plug: false }); return out(s, !armed ? 'eat' : s.armed ? 'eats' : 'armed', { pct, armed });
  }
  if (!s.calls) {
    if (s.i >= DAY.length - 2) return out(s, 'zero', { i: DAY.indexOf(29), pct: 29 });
    let i = s.i + 1; while (DAY[i] > LOW) i++;
    const pct = DAY[i]; return { ...out(s, hungry(pct) ? (pct === 29 ? 'now' : 'late') : 'edge', { i, pct }), polls: i - s.i };
  }
  if (s.nap) return out(s, 'nap', { nap: false, pct: 31 });
  if (!s.armed) {
    if (!hungry(s.pct)) return { ...out(s, 'trap', { pct: 29 }), polls: s.pct - 29 };
    return s.quiet ? out(s, 'wait') : out(s, 'hush', { quiet: true });
  }
  if (hungry(s.pct)) return out(s, 'late');
  return { ...out(s, 'now', { pct: 29 }), polls: Math.ceil((s.pct - 29) / 2) };
}
function cable(s) {
  if (s.plug) return out(s, s.armed ? 'out' : 'short', { plug: false });
  if (!s.calls) return out(s, hungry(s.pct) ? 'callfirst' : 'noneed');
  if (s.nap) return out(s, 'himself');
  if (s.armed) return out(s, hungry(s.pct) ? 'callfirst' : 'noneed');
  return s.quiet ? out(s, 'plug', { plug: true }) : hungry(s.pct) ? out(s, 'wise', { plug: true, quiet: true }) : out(s, 'justout');
}
// что делать дальше: для подсветки и для того, кто долго думает
export function next(s) {
  if (s.won) return ''; if (!day(s)) return 'ask:' + DEV.find(d => !s.asked.includes(d));
  if (s.plug) return s.armed ? 'cable' : 'time'; if (s.armed) return hungry(s.pct) ? 'ring:mouse' : 'time';
  return s.quiet ? 'cable' : 'time';
}
