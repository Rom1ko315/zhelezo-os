// «Склероз.exe»: ходы и ответы. Чистая логика без браузера: рисует fix-prog-skler.js, проверяет tools/test/prog-skler.test.mjs перебором ходов.
// Две вещи держатся здесь, а не на кнопках: без проверки хозяина и без копии до снятого пароля не дойти; второй ноутбук не открывается никогда.
// Как выглядит настоящая запись, где она лежит и чем её достают, в игре не сказано нарочно. Бумажки и ключ с усами выдуманы.
export const PROOFS = ['tag', 'leash', 'paper'];
export const REASONS = ['tag', 'leash', 'word'];            // за что откажем второму: чужая метка · «Поводок» · хозяин не подтверждён
export const MIN = 5, MAX = 12;                              // столько копий бывает всего

// ------------------------------------------------------------------ улики: [значение, хорошо ли, что скажет Сервер-тян]
export const NAME = { tag: ['🏷️', 'Метка владельца'], leash: ['🪢', '«Поводок»'], paper: ['🧾', 'Бумага'] };
export const FIRST = {
  tag: ['маркером: «Моё»', 'ok', 'Почерк его. Буква «М» тоже сбилась на половине.'],
  leash: ['не активен', 'ok', '«Поводок» — удалённая блокировка. Здесь молчит: ноутбук никто не ищет.'],
  paper: ['чек, фамилия сходится', 'ok', 'Чек мятый, зато на нём тот же номер, что на ноутбуке. Хозяин настоящий.'],
};
export const SECOND = {
  tag: { bad: 'tag', hi: 'И этот заодно! В шкафу на новой квартире нашёлся. Наклейка какая-то, я не вчитывался.',
    tag: ['кружок «Юный паяльник», № 12', 'bad', 'Номер и телефон кружка. Продали бы честно, была бы бумага.'], leash: ['не активен', 'ok', 'Молчит. Но это ещё не значит, что ноутбук ничей.'], paper: ['нет', 'warn', 'Бумаги нет. Сама по себе это ещё не беда. Что на остальных карточках?'],
    no: 'Нет. Метка чужая: у этого ноутбука есть хозяин, и он не здесь.', all: 'Нет. Метка чужая, бумаги нет. Этот замок никто не забывал.', bye: 'Паяльник, номер двенадцать… Там же дети без ноутбука сидят! Сегодня и отнесу.' },
  leash: { bad: 'leash', hi: 'И этот заодно! Купил на барахолке. Продавец очень спешил.',
    tag: ['пусто', 'ok', 'Пусто. Странно гладко пусто, будто тут что-то отклеили.'], leash: ['активен', 'bad', 'Активен! Прежний хозяин его ищет прямо сейчас.'], paper: ['«потом донесу»', 'warn', 'Продавец обещал донести чек. Слово есть, чека нет.'],
    no: 'Нет. «Поводок» активен: его ищут. Мы на стороне того, кто ищет.', bye: 'То-то продавец так спешил! Отнесу в бюро находок. Хозяин, наверное, уже все столбы оклеил.' },
  word: { bad: 'paper', hi: 'И этот заодно! Друг попросил. Ну как друг… Мы в очереди познакомились.',
    tag: ['пусто', 'ok', 'Пусто. Ни фирмы, ни имени.'], leash: ['не активен', 'ok', 'Молчит. Ищем дальше.'], paper: ['салфетка: «честное слово»', 'bad', 'Это салфетка. На ней «честное слово» и след от кружки. Чей ноутбук, так и не сказано.'],
    no: 'Нет. Хозяина я не видела, а салфетка — не чек.', bye: 'Скажу ему: пусть придёт с чеком. Если ноутбук и правда его, это же нетрудно.' },
};

// ------------------------------------------------------------------ бумажки
const KEYS = { id: 'seal', text: 'Серийный номер', pic: '🪪', say: 'Это его паспорт. Вернула на место.' };
const LOOK = [{ id: 'bald', key: 'bald', say: 'Похож, но без усов. Этот ключ не наш.' }, { id: 'specs', key: 'specs', say: 'Очки есть, усов нет. Не он.' }];
const PLAIN = [
  { id: 'fan', pic: '🌀', text: 'Вентилятор, потише: люди спят', say: 'Просьба к вентилятору. Пусть висит, вдруг услышит.' },
  { id: 'lid', pic: '💻', text: 'Крышку закрыли. Открыли. Закрыли', say: 'Это дневник крышки. Личное.' },
  { id: 'bat', pic: '🔋', text: 'Батарее верить через раз', say: 'Мудрая мысль. Оставляем.' },
  { id: 'sun', pic: '☀️', text: 'Яркость: на семь', say: 'Это яркость. Снимем, и станет темно.' },
  { id: 'crumb', pic: '🍪', text: 'Под буквой Ё крошка', say: 'Крошку вытряхнем потом. Записка ни при чём.' },
  { id: 'esc', pic: '⌨️', text: 'Esc жмут чаще всех', say: 'Грустная статистика. Но не пароль.' },
  { id: 'plug', pic: '🔌', text: 'Зарядка своя, родная', say: 'Это он зарядку запомнил. Хороший мальчик, не трогаем.' },
];
const DIARY = [
  { id: 'd1', pic: '🌙', text: '03:12 крышку открыли', say: 'Просто запись в дневнике. Не спалось кому-то.' }, { id: 'd2', pic: '☕', text: '03:14 пахнет кофе', say: 'Про кофе. Контроллер чуткий, но пароля тут нет.' },
  { id: 'd3', pic: '🐈', text: '07:40 по мне прошёл кот', say: 'Кот прошёл, след остался. Это не пароль, хотя набрано уверенно.' }, { id: 'd4', pic: '🤧', text: '12:05 чихнули', say: 'Чихнули. Будьте здоровы. Не пароль.' }, { id: 'd5', pic: '⌨️', text: '15:30 долго жали «О»', say: 'Это кто-то удивлялся. Не пароль.' },
];
const mix = (list, rnd) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Раздача: 3–7 копий на виду и 2–5 в журнале. Цвет, наклон и помятость случайны: узнать копию можно только по рисунку
export function deal(rnd = Math.random) {
  const n = k => Math.floor(rnd() * k), seen = 3 + n(5), deep = 2 + n(4), dress = (x, place) => ({ ...x, place, hue: n(4), tilt: n(9) - 4, worn: n(3) === 0 }), copies = (k, p) => Array.from({ length: k }, (_, i) => ({ id: p + (i + 1), key: 'pass' }));
  const board = mix([...copies(seen, 'k'), KEYS, ...LOOK, ...mix(PLAIN, rnd).slice(0, 4)], rnd).map(x => dress(x, 'board')), log = mix([...copies(deep, 'j'), ...mix(DIARY, rnd).slice(0, 4)], rnd).map(x => dress(x, 'log'));
  return { notes: [...board, ...log], point: board.find(x => x.key === 'pass').id, why: REASONS[n(REASONS.length)] };
}

// ------------------------------------------------------------------ ход
// step: who хозяин · tool прибор · copy копия · first Сервер-тян уверена · shut не сошлось · find ищем · open настройки открыты · two второй ноутбук · end отказали
export const begin = (rnd, d = deal(rnd)) => ({ step: 'who', d, seen: [], copy: false, off: [], log: false, fails: 0, asked: false, seen2: [] });
const left = (s, place) => s.d.notes.filter(x => x.key === 'pass' && x.place === place && !s.off.includes(x.id));
export const taken = s => s.off.length;
export const owner = s => PROOFS.every(k => s.seen.includes(k));
export const second = s => SECOND[s.d.why];
// отказываем словами о том, что гость и правда открыл: про бумагу — только если на неё смотрели
export const refusal = s => { const d = second(s); return d.all && s.seen2.includes('paper') ? d.all : d.no; };
const UNSEEN = { tag: 'Метку ещё не посмотрели.', leash: '«Поводок» ещё не проверили.', paper: 'Бумагу ещё не прочитали.' };
// какие кнопки есть на шаге: сцена рисует их, тест перебирает
export function moves(s) {
  const see = p => PROOFS.map(k => p + k), tear = place => s.d.notes.filter(x => place.includes(x.place)).map(x => 'tear:' + x.id);
  switch (s.step) {
    case 'who': return [...see('see:'), 'take', 'refuse'];
    case 'tool': return ['clip', 'prog'];
    case 'copy': return ['wipe', 'copy'];
    case 'first': return [...tear(['board']), 'roll', 'write'];
    case 'shut': return ['back'];
    case 'find': return [...tear(s.log ? ['board', 'log'] : ['board']), 'roll', 'write'];
    case 'open': return ['again', 'disk', 'give'];
    case 'two': return [...see('also:'), 'run', 'deny'];
    default: return [];
  }
}
// → { s, code: ok верно · early рано · no неверно · info просто ответ · none такого хода сейчас нет, say, hint?: id бумажки, которую подсветить }
export function move(s, m) {
  const same = (code, say, more) => ({ s, code, say, ...more }), go = (next, say, code = 'ok') => ({ s: { ...s, ...next }, code, say });
  if (!moves(s).includes(m)) return same('none', 'Сейчас не до этого. Закончим начатое.');
  const [verb, id] = m.split(':');
  switch (verb) {
    case 'see': return go({ seen: [...new Set([...s.seen, id])] }, FIRST[id][2], 'info');
    case 'take': return owner(s) ? go({ step: 'tool' }, 'Хозяин свой, берём.') : same('early', `Рано. ${UNSEEN[PROOFS.find(k => !s.seen.includes(k))]}`);
    case 'refuse': return owner(s) ? same('no', 'За что? Всё сходится. Он не вор, он просто забыл.') : same('early', 'Отказать наугад — тоже ошибка. Сначала посмотри все три.');
    case 'clip': return same('no', 'Прочитала BIOS от корки до корки. Пароля нет: его сторожит сосед, контроллер клавиатуры.');
    case 'prog': return go({ step: 'copy' }, 'Вот он, сторож. Слушает и всё записывает.');
    case 'wipe': return same('early', 'Рано. Без копии отката нет.');
    case 'copy': return go({ step: 'first', copy: true }, 'Оба чтения совпали. Копия в сейфе.');
    case 'roll': return s.step === 'first' ? same('early', 'Журнал? Потом. Я же уже нашла!') : s.log ? same('info', 'Журнал уже развёрнут. Читай.') : go({ log: true }, s.fails > 1 ? 'Вот где он прятал остальное!' : 'Ого, тут тоже записи. Хороший глаз!');
    case 'tear': return tear(s, id, same, go);
    case 'write': return write(s, same, go);
    case 'back': return s.fails > 1 ? go({ step: 'find' }, 'Доска чистая. Значит, он пишет где-то ещё. Что это за рулон под доской?', 'info') : go({ step: 'find', off: [] }, 'Вернула всё из копии. Теперь ищем все одинаковые. Сколько их, не знает никто.', 'info');
    case 'again': return same('info', 'Пароль не найден. Без изменений.');
    case 'disk': return same('no', 'Не умеет. У диска свой замок, и ключ от него только у хозяина.');
    case 'give': return go({ step: 'two' }, 'Готово!');
    case 'also': return go({ seen2: [...new Set([...s.seen2, id])] }, second(s)[id][2], 'info');
    case 'run': return s.seen2.includes(second(s).bad) ? same('no', refusal(s)) : same('early', s.seen2.length ? 'Ещё не всё посмотрели. Без проверки не запускаю никому.' : 'Этот мы ещё не смотрели. Без проверки не запускаю никому.');
    default: return s.seen2.includes(second(s).bad) ? go({ step: 'end' }, refusal(s)) : same('early', 'Может, и он свой. Посмотри сначала, есть ли за что отказать.');
  }
}
function tear(s, id, same, go) {
  const x = s.d.notes.find(n => n.id === id);
  if (s.off.includes(id)) return same('info', 'Тут уже пусто. Только дырочка от кнопки.');
  if (x.key !== 'pass') return same('no', x.say);
  if (s.step === 'first' && id !== s.d.point) return same('early', 'Такая же? Да одной хватит. Я уверена!');
  const n = s.off.length + 1;
  return go({ off: [...s.off, id] }, s.step === 'first' ? 'Сорвала! Теперь записывай и включай.' : `Снято: ${n}`);
}
function write(s, same, go) {
  if (s.step === 'first') return s.off.length ? go({ step: 'shut', fails: 1 }, 'Записки о пароле не сходятся.', 'no') : same('early', 'Сначала сорви бумажку, на которую я показываю.');
  const seen = [...left(s, 'board'), ...(s.log ? left(s, 'log') : [])];
  // второй раз подряд — показываем одну: сидеть над доской до вечера никто не обязан
  if (seen.length) return { s: { ...s, asked: true }, code: 'early', say: s.asked ? 'Ещё есть. Ладно, одну покажу.' : 'Ещё есть. Сколько, не скажу: ищи усы.', ...(s.asked && { hint: seen[0].id }) };
  if (left(s, 'log').length) return go({ step: 'shut', fails: 2 }, 'Записки о пароле не сходятся.', 'no');
  return owner(s) && s.copy ? go({ step: 'open' }, 'Настройки открыты.') : same('early', 'Без проверки хозяина и без копии я ничего не записываю.');
}
// чем кончилось: для листа
export const count = s => s.d.notes.filter(x => x.key === 'pass').length;
