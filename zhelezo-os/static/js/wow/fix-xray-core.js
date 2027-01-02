// «Рентген»: что у кого внутри, ручные тесты, вердикт и паспорт. Чистая логика без браузера: рисует fix-xray.js, проверяет tools/test/xray.test.mjs.
// Сюрпризы — только те, что умеет находить настоящая программа (github.com/Rom1ko315/laptop-xray-test, «Что находит само» и «Тесты по шагам»).
// Числа у пациентов выдуманы. У ноутбука Сервер-тян они настоящие: из записи laptop, по правилам lap-core.js.
import { cleanLap, age, target, healthy, dead, HOT } from './lap-core.js';

// что может найтись: пароль BIOS, «Поводок» (удалённая блокировка), корпоративная активация, ключ в BIOS, шифрование диска, устройство без драйвера,
// износ батареи, износ и наработка диска, метка владельца, матрица, слоты памяти, проверялся ли раньше; дальше — ручные тесты
export const FINDS = ['pass', 'leash', 'corp', 'oem', 'crypt', 'driver', 'bat', 'disk', 'tag', 'panel', 'slots', 'seen', 'mem', 'keys', 'screen', 'charge', 'cool'];
// в каком порядке загорается плата
export const PARTS = ['bios', 'cpu', 'ram', 'disk', 'fan', 'wifi', 'bat', 'screen', 'tag', 'os'];
export const SCAN = 6000;                                   // столько светим, мс
export const TESTS = ['screen', 'keys', 'heat'];
export const VERDICTS = ['buy', 'deal', 'no', 'back'];
export const MISS = {
  bat: 'Про батарею в сводке ещё не прочитано.', tag: 'Метка владельца в сводке ещё не прочитана.', leash: 'Строка «Поводок» в сводке ещё не прочитана.',
  screen: 'На экран ещё никто не посмотрел.', keys: 'Клавиши ещё никто не нажимал.', heat: 'Под нагрузкой его ещё не гоняли.',
};
export const GRADES = { A: 'как новый', B: 'пожил, но следил за собой', C: 'видно, что работал', D: 'страшненький' };

// facts: { id, part, find, icon, name, value, tone: ok | warn | bad, note }
// screen: glow засвет · pixel битый пиксель · speck пылинка · line полоса · none. keys: какая клавиша залипает. heat: до скольких греется и есть ли сброс частоты
// need — без чего вердикт не принимается. found — как итог теста звучит в блокноте и в паспорте
const CASES = {
  xbab: {
    device: 'Клён 15', grade: 'B', verdicts: ['buy', 'deal', 'no'], right: 'deal', need: ['bat', 'keys'],
    hello: 'Флешка вставлена, свечу. Посмотрим, какой он у бабушки новый.',
    facts: [
      { id: 'pass', part: 'bios', find: 'pass', icon: '🔑', name: 'Пароль BIOS', value: 'не стоит', tone: 'ok', note: 'Дверь открыта. Для продажи так и надо.' },
      { id: 'slots', part: 'ram', find: 'slots', icon: '🧩', name: 'Память', value: '8 ГБ, один слот свободен', tone: 'ok', note: 'Есть куда расти. Рецептам хватало и этого.' },
      { id: 'disk', part: 'disk', find: 'disk', icon: '💽', name: 'Диск', value: 'ресурс 91 %, наработка 4 100 ч', tone: 'ok', note: 'Для диска это разминка. Но «почти новый» четыре тысячи часов не работает.' },
      { id: 'leash', part: 'wifi', find: 'leash', icon: '🪢', name: '«Поводок»', value: 'не активен', tone: 'ok', note: '«Поводок» — удалённая блокировка от прежнего владельца. Тут её нет, никто за верёвочку не дёрнет.' },
      { id: 'bat', part: 'bat', find: 'bat', icon: '🔋', name: 'Батарея', value: '58 % от заводской, 612 циклов', tone: 'bad', note: 'От каждых ста минут осталось пятьдесят восемь. И шестьсот двенадцать зарядок! Бабушка читала рецепты марафонами.' },
      { id: 'panel', part: 'screen', find: 'panel', icon: '🖥️', name: 'Экран', value: '15,6 дюйма, матрица «Восход»', tone: 'ok', note: 'Марку матрицы я прочитала, а пятен так не видно. Их ищут глазами.' },
      { id: 'tag', part: 'tag', find: 'tag', icon: '🏷️', name: 'Метка владельца', value: 'пусто', tone: 'ok', note: 'Ни фирмы, ни номера. Домашний.' },
      { id: 'os', part: 'os', find: 'oem', icon: '🪟', name: 'Система', value: 'активирована, ключ зашит в BIOS', tone: 'ok', note: 'Ключ живёт в самой плате. Переставишь систему, и она узнает его сама.' },
    ],
    screen: { kind: 'glow' }, keys: { bad: 'KeyN' }, heat: { max: 97, drop: true, top: 3.6 },
    found: { screen: 'Засвет в углу, виден на чёрном', keys: 'Клавиша N залипает', heat: 'Под нагрузкой сбрасывает частоту, 97 °C' }, toneOf: { screen: 'warn', keys: 'bad', heat: 'warn' },
    wrong: { buy: 'По полной цене? Батарея держит чуть больше половины, а клавиша N пишет за троих. Это не приговор, но это скидка.',
      no: 'Зачем же сразу нет. Батарею меняют, клавиатуру тоже. Ноутбук живой, просто цену ему написали как новому.' },
    stamp: 'Торговаться', comment: 'Ноутбук хороший, сказка про рецепты так себе. Минус батарея, минус клавиатура, и можно забирать.',
  },
  xofis: {
    device: 'ДумПад 14', grade: 'A', verdicts: ['buy', 'deal', 'no', 'back'], right: 'back', need: ['tag', 'leash'],
    hello: 'Свечу. Выглядит как с витрины. За «почти даром» это странно.',
    facts: [
      { id: 'pass', part: 'bios', find: 'pass', icon: '🔑', name: 'Пароль BIOS', value: 'установлен', tone: 'bad', note: 'Продавец говорит: «Пустяк, сам снимешь». Пустяки на пароль не закрывают.' },
      { id: 'slots', part: 'ram', find: 'slots', icon: '🧩', name: 'Память', value: '16 ГБ, слоты заняты', tone: 'ok', note: 'Щедро. Кто-то покупал его для работы.' },
      { id: 'disk', part: 'disk', find: 'crypt', icon: '💽', name: 'Диск', value: 'ресурс 96 %, зашифрован', tone: 'warn', note: 'Шифрование включено, а ключа у продавца нет. Хозяин свой ключ обычно хранит.' },
      { id: 'leash', part: 'wifi', find: 'leash', icon: '🪢', name: '«Поводок»', value: 'активен', tone: 'bad', note: '«Поводок» — удалённая блокировка. Прежний хозяин может запереть ноутбук откуда угодно. Переставить систему не поможет.' },
      { id: 'bat', part: 'bat', find: 'bat', icon: '🔋', name: 'Батарея', value: '93 % от заводской, 74 цикла', tone: 'ok', note: 'Почти новая. Слишком хорошо для «почти даром».' },
      { id: 'panel', part: 'screen', find: 'panel', icon: '🖥️', name: 'Экран', value: '14 дюймов, матрица «Восход»', tone: 'ok', note: 'Хорошая матрица. Жалко, что дело не в ней.' },
      { id: 'tag', part: 'tag', find: 'tag', icon: '🏷️', name: 'Метка владельца', value: 'фирма «Три Скрепки», № 0417, есть телефон', tone: 'bad', note: 'Инвентарный номер и телефон бухгалтерии. Если бы его продали честно, была бы бумага. Бумаги нет.' },
      { id: 'os', part: 'os', find: 'corp', icon: '🪟', name: 'Система', value: 'корпоративная активация', tone: 'warn', note: 'Такая система отмечается в сети фирмы. Полгода без неё, и активация слетит.' },
    ],
    screen: { kind: 'pixel' }, keys: { bad: '' }, heat: { max: 82, drop: false, top: 4.2 },
    found: { screen: 'Один битый пиксель', keys: 'Все клавиши отвечают', heat: 'Частота ровная, 82 °C' }, toneOf: { screen: 'warn', keys: 'ok', heat: 'ok' },
    rush: ['Ну что там? За ним ещё двое едут.', 'Да чего его просвечивать, он же новый!', 'Пароль? Алло… Связь пропадает…'],
    wrong: { buy: 'Он чужой. Хозяин дёрнет за «Поводок», и вместо ноутбука останется подставка под чай.',
      deal: 'Скидка тут не поможет. Дешёвый чужой ноутбук всё равно чужой.',
      no: 'Себе не берём, это верно. Но у него есть хозяин, и хозяин его ищет. Тут нужна кнопка поточнее.' },
    stamp: 'Вернуть хозяину', comment: 'Пароль здесь никто не забывал. Его поставили нарочно, чтобы ноутбук вернулся домой. Поэтому такой замок мастерская не снимает: он сработал как надо. Звоним по телефону с метки.',
  },
  xtih: {
    device: 'Лощина 13', grade: 'D', verdicts: ['buy', 'deal', 'no', 'back'], right: 'buy', need: ['tag', 'screen', 'heat'],
    hello: 'Свечу. Ох, и потёртый. Ничего, рентгену царапины не мешают.',
    facts: [
      { id: 'pass', part: 'bios', find: 'pass', icon: '🔑', name: 'Пароль BIOS', value: 'не стоит', tone: 'ok', note: 'Сняли сами, до продажи. Вежливые люди.' },
      { id: 'slots', part: 'ram', find: 'slots', icon: '🧩', name: 'Память', value: '8 ГБ, один слот свободен', tone: 'ok', note: 'Скромно, зато есть место для второй планки.' },
      { id: 'disk', part: 'disk', find: 'disk', icon: '💽', name: 'Диск', value: 'ресурс 88 %, наработка 11 300 ч', tone: 'ok', note: 'Часов много, а ресурса почти не убыло. Спокойная жизнь: каталог, формуляры, тишина.' },
      { id: 'leash', part: 'wifi', find: 'leash', icon: '🪢', name: '«Поводок»', value: 'не активен', tone: 'ok', note: 'Библиотека отпустила его насовсем.' },
      { id: 'bat', part: 'bat', find: 'bat', icon: '🔋', name: 'Батарея', value: '81 % от заводской, 240 циклов', tone: 'ok', note: 'Для его лет очень бодро.' },
      { id: 'panel', part: 'screen', find: 'panel', icon: '🖥️', name: 'Экран', value: '13 дюймов, матрица «Восход»', tone: 'ok', note: 'На нём какая-то точка. Проверь её на заливках, прежде чем пугаться.' },
      { id: 'tag', part: 'tag', find: 'tag', icon: '🏷️', name: 'Метка владельца', value: 'библиотека № 7', tone: 'ok', note: 'Метка чужая, зато в коробке бумага с печатью: списан и продан. Без бумаги это был бы вопрос, а с ней — биография.' },
      { id: 'os', part: 'os', find: 'oem', icon: '🪟', name: 'Система', value: 'активирована, ключ зашит в BIOS', tone: 'ok', note: 'Свой ключ, родной. Ни от чьей сети не зависит.' },
    ],
    screen: { kind: 'speck' }, keys: { bad: '', worn: true }, heat: { max: 74, drop: false, top: 2.8 },
    found: { screen: 'Экран чистый, точка была пылинкой', keys: 'Буквы стёрлись, но отвечают все', heat: 'Частота ровная, 74 °C' }, toneOf: { screen: 'ok', keys: 'ok', heat: 'ok' },
    wrong: { deal: 'За что скидка? Нашлась одна пылинка, и та улетела. Царапины в цене уже сидят.',
      no: 'Страшный — это не диагноз. Экран чистый, греется в меру, бумага есть. Что ему ещё сделать, сплясать?',
      back: 'Хозяин его уже отпустил: списал и дал бумагу. Возвращать некому.' },
    stamp: 'Брать', comment: 'Царапины честные, буквы стёрты трудом. Мы искали беду и не нашли. Так бывает, и это хороший ответ.',
  },
};

// ------------------------------------------------------------------ ноутбук Сервер-тян: всё по его настоящему состоянию
const FAULT = {
  ribbon: { find: 'screen', text: 'Шлейф экрана отошёл', say: 'Экран рябит, потому что шлейф отошёл. Это чинится за минуту. Я сейчас, только отвёртку найду.' },
  ram: { find: 'mem', text: 'Память не отвечает', say: 'Он забыл, где у него память. Планка отошла, надо прижать. Мне тоже так иногда хочется.' },
  power: { find: 'charge', text: 'Не заряжается и не включается', say: 'Питание отошло. Он не умер, он отключился от новостей.' },
  crumb: { find: 'keys', text: 'Клавиша ← залипает', say: 'Под клавишей крошка. Печенье овсяное. Чьё, следствие не установило.' },
};
export function selfPatient(raw, now) {
  const s = age(cleanLap(raw), Number.isFinite(now) ? now : 0), off = dead(s), f = s.fault, max = Math.round(target(s, 1)), hot = max >= HOT, temp = `${max}\u00a0°C`;
  const grade = f ? 'D' : healthy(s) ? 'A' : hot ? 'C' : 'B';
  const fur = s.hair ? `пыль ${s.dust} %, клочков шерсти: ${s.hair}` : `пыль ${s.dust} %, шерсти нет`;
  const facts = [
    { id: 'lodger', part: 'bios', find: 'driver', icon: '👾', name: 'Устройство без драйвера', value: 'жилец в контроллере клавиатуры', tone: 'warn', note: 'Там кто-то живёт! Внутри крутится шутер, и он выигрывает. Выселять не будем, он тихий.' },
    { id: 'paste', part: 'cpu', find: 'cool', icon: '🧴', name: 'Термопаста', value: `годность ${s.paste} %`, tone: s.paste >= 80 ? 'ok' : s.paste >= 50 ? 'warn' : 'bad', note: s.paste >= 80 ? 'Свежая, ещё блестит.' : s.paste >= 50 ? 'Подсыхает. Пока терпит.' : 'Это уже не паста, это археология.' },
    { id: 'mem', part: 'ram', find: 'mem', icon: '🧩', name: 'Память', value: f === 'ram' ? 'не отвечает' : 'на месте', tone: f === 'ram' ? 'bad' : 'ok', note: f === 'ram' ? FAULT.ram.say : 'Помнит всё. Даже то, что я просила забыть.' },
    { id: 'dust', part: 'fan', find: 'cool', icon: '🌀', name: 'Вентилятор', value: fur, tone: s.dust > 40 || s.hair > 1 ? 'bad' : s.dust > 10 || s.hair ? 'warn' : 'ok', note: s.hair ? 'Барсик опять спал на решётке. Шерсть как вещественное доказательство.' : s.dust > 10 ? 'Пыль. Домашняя, выращена с любовью.' : 'Чисто! Можно дышать. Ему и мне.' },
    { id: 'charge', part: 'bat', find: 'charge', icon: '🔋', name: 'Питание', value: f === 'power' ? 'отошло' : 'в порядке', tone: f === 'power' ? 'bad' : 'ok', note: f === 'power' ? FAULT.power.say : 'Батарею не трогаем. Она хорошая.' },
    { id: 'panel', part: 'screen', find: 'screen', icon: '🖥️', name: 'Экран', value: f === 'ribbon' ? 'рябит, шлейф отошёл' : off ? 'чёрный, потому что выключен' : 'светит', tone: f === 'ribbon' ? 'bad' : 'ok', note: f === 'ribbon' ? FAULT.ribbon.say : off ? 'Экран ни при чём. Ему просто нечего показывать.' : 'Светит ровно. Отпечаток пальца мой.' },
    { id: 'tag', part: 'tag', find: 'tag', icon: '🏷️', name: 'Метка владельца', value: 'наклейки, много', tone: 'ok', note: 'Каждая что-то значит. Не скажу что.' },
    { id: 'seen', part: 'os', find: 'seen', icon: '📒', name: 'В журнале мастерской', value: s.fixed ? `починок: ${s.fixed}` : 'ещё ни одной починки', tone: 'ok', note: s.fixed ? 'Постоянный клиент. Скидку я себе уже выписала.' : 'Ни разу не чинили. Либо он крепкий, либо никто не признаётся.' },
  ];
  const list = [f && { find: FAULT[f].find, text: FAULT[f].text }, hot && { find: 'cool', text: `Под нагрузкой разогреется до ${temp} и сбросит частоту` }, (s.dust > 10 || s.hair > 0) && { find: 'cool', text: `Внутри ${fur}` }, s.paste < 80 && { find: 'cool', text: `Термопаста подсохла, годность ${s.paste} %` }, s.fixed > 0 && { find: 'seen', text: `Уже бывал в починке, раз: ${s.fixed}` },
    { find: 'driver', text: 'В контроллере клавиатуры обнаружен подозрительный жилец. Внутри крутится шутер' }].filter(Boolean);
  return {
    id: 'xself', self: true, lap: s, device: 'Ноутбук Сервер-тян', grade, verdicts: [], right: '', need: [], tests: off ? [] : TESTS, facts, list,
    hello: off ? 'Он не включается, так что свечу по старинке: фонариком. Видно даже лучше.' : 'Свечу свой. Волнуюсь. Ты ведь никому не расскажешь?',
    screen: { kind: f === 'ribbon' ? 'line' : 'none' }, keys: { bad: f === 'crumb' ? 'ArrowLeft' : '' }, heat: { max, drop: hot, top: 3.2 },
    found: { screen: f === 'ribbon' ? 'Полоса на экране' : 'Экран чистый', keys: f === 'crumb' ? 'Клавиша ← залипает' : 'Все клавиши отвечают', heat: hot ? `Сбрасывает частоту, ${temp}` : `Частота ровная, ${temp}` },
    toneOf: { screen: f === 'ribbon' ? 'bad' : 'ok', keys: f === 'crumb' ? 'bad' : 'ok', heat: hot ? 'bad' : 'ok' }, wrong: {}, stamp: 'Не продаётся',
    comment: f ? FAULT[f].say : hot ? 'Он у меня горячий. Почистить бы, да всё руки не доходят. Кстати, у тебя они есть.' : healthy(s) ? 'Чистый, холодный, довольный. Повешу паспорт в рамку.' : 'Слегка запылился, но держится. Прямо как я к вечеру.',
  };
}
export const patientOf = (id, raw, now) => (id === 'xself' ? selfPatient(raw, now) : CASES[id] ? { id, tests: TESTS, ...CASES[id] } : null);

// ------------------------------------------------------------------ экран: заливки и то, что на них видно. Координаты 0..1
export const FILLS = ['white', 'black', 'red', 'green', 'blue'];
export const seenOn = (kind, fill) => (kind === 'none' ? false : kind === 'line' ? true : kind === 'glow' ? fill === 'black' : fill !== 'black');
export function screenNew(p, rnd = Math.random) {
  const { kind } = p.screen, r = (a, b) => a + rnd() * (b - a);
  return { kind, x: kind === 'glow' ? (rnd() < 0.5 ? 0.04 : 0.96) : r(0.14, 0.86), y: kind === 'glow' ? 0.94 : r(0.16, 0.84), fill: '', seen: [], done: false };
}
export const paintScreen = (s, fill) => (FILLS.includes(fill) ? { ...s, fill, seen: s.seen.includes(fill) ? s.seen : [...s.seen, fill] } : s);
// ткнули. r — насколько широкий палец. → { s, code }: off экран выключен · miss мимо · hit нашли · dust сдули пылинку · done уже нашли
export function poke(s, x, y, r = 0.06) {
  if (s.done) return { s, code: 'done' }; if (!s.fill) return { s, code: 'off' };
  const wide = s.kind === 'glow' ? Math.max(r, 0.2) : r, near = s.kind === 'line' ? Math.abs(x - s.x) <= r : Math.hypot(x - s.x, (y - s.y) * 0.625) <= wide;
  if (!near || !seenOn(s.kind, s.fill)) return { s, code: 'miss' };
  return { s: { ...s, done: true }, code: s.kind === 'speck' ? 'dust' : 'hit' };
}
// «чисто». → left не все заливки · look что-то пропущено · ok
export function callClean(s) {
  if (s.done) return { s, code: 'done' }; if (s.seen.length < FILLS.length) return { s, code: 'left' };
  return s.kind === 'none' || s.kind === 'speck' ? { s: { ...s, done: true }, code: 'ok' } : { s, code: 'look' };
}

// ------------------------------------------------------------------ клавиши: шесть подсвеченных. Имена — как у KeyboardEvent.code
export const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'].map(r => [...r].map(c => 'Key' + c)); ROWS[2].push('ArrowLeft', 'ArrowRight');
export const capOf = code => (code === 'ArrowLeft' ? '←' : code === 'ArrowRight' ? '→' : code.slice(3));
export const WANT = 6;
export function keysNew(p, rnd = Math.random) {
  const { bad } = p.keys, all = ROWS.flat().filter(k => k !== bad), want = bad ? [bad] : [];
  while (want.length < WANT) { const k = all.splice(Math.floor(rnd() * all.length) % all.length, 1)[0]; want.splice(Math.floor(rnd() * (want.length + 1)), 0, k); }
  return { bad, want, hit: [], stuck: false, done: false };
}
// → { k, code }: ok · extra не из списка · stick залипла · free отлипла · none такой клавиши нет
export function pressKey(k, code) {
  if (!ROWS.some(r => r.includes(code))) return { k, code: 'none' };
  const hit = k.want.includes(code) && !k.hit.includes(code) ? [...k.hit, code] : k.hit, q = { ...k, hit, done: hit.length === k.want.length };
  if (code === k.bad) { q.stuck = !k.stuck; return { k: q, code: q.stuck ? 'stick' : 'free' }; }
  return { k: q, code: k.want.includes(code) ? 'ok' : 'extra' };
}

// ------------------------------------------------------------------ нагрев: запись на N отсчётов, частота в ГГц и градусы
export const N = 90, RUN = 9000;
export function heatNew(p, rnd = Math.random) {
  const { max, drop, top } = p.heat, a = drop ? Math.round(N * (0.45 + rnd() * 0.15)) : -1, b = drop ? a + 20 : -1, list = [], blink = Math.round(N * (0.5 + rnd() * 0.2));
  for (let i = 0; i < N; i++) {
    const inside = i >= a && i <= b && drop, warm = 40 + (max - 40) * (1 - Math.exp(-i / (N * 0.16)));
    list.push({ f: +Math.max(0.8, inside ? top * 0.42 : i < 3 ? 1.2 : top - (drop && i > b ? 0.5 : 0) - rnd() * 0.08 - (!drop && i === blink ? 0.22 : 0)).toFixed(2), t: Math.round(inside ? warm - 8 * Math.sin((i - a) / 20 * Math.PI) : warm) });
  }
  return { list, drop: drop ? [a, b] : null, done: false };
}
// «вот он, сброс». i — последний нарисованный отсчёт. → hit · early ещё ровно · flat сброса так и нет
export const callDrop = (q, i) => (q.done ? { q, code: 'done' } : q.drop && i >= q.drop[0] ? { q: { ...q, done: true }, code: 'hit' } : { q, code: i >= N - 1 ? 'flat' : 'early' });
export const callFlat = (q, i) => (q.done ? { q, code: 'done' } : i < N - 1 ? { q, code: 'wait' } : q.drop ? { q, code: 'look' } : { q: { ...q, done: true }, code: 'ok' });

// ------------------------------------------------------------------ вердикт. st: { read: [id строк сводки], tests: { screen, keys, heat: true } }
export const begin = () => ({ read: [], tests: {} });
export const has = (st, id) => st.read.includes(id) || !!st.tests[id];
export const missing = (p, st) => p.need.filter(id => !has(st, id));
// → { ok, code: 'miss' | 'wrong' | 'ok', miss?, say }
export function judge(p, st, verdict) {
  const miss = missing(p, st); if (miss.length) return { ok: false, code: 'miss', miss, say: MISS[miss[0]] };
  if (p.right && verdict !== p.right) return { ok: false, code: 'wrong', say: p.wrong[verdict] || '' };
  return { ok: true, code: 'ok', say: p.comment };
}
// бумага: чего не проверяли, так и написано. Сюрпризы — только найденные
export function passport(p, st) {
  const NAMES = { screen: 'Экран', keys: 'Клавиши', heat: 'Охлаждение' };
  return {
    device: p.device, grade: p.grade, look: GRADES[p.grade], stamp: p.stamp, comment: p.comment,
    surprises: p.list || [...p.facts.filter(f => f.tone !== 'ok').map(f => ({ find: f.find, text: `${f.name}: ${f.value}` })), ...TESTS.filter(t => st.tests[t] && p.toneOf[t] !== 'ok').map(t => ({ find: t === 'heat' ? 'cool' : t, text: p.found[t] }))],
    checks: TESTS.map(t => ({ id: t, name: NAMES[t], tone: st.tests[t] ? p.toneOf[t] : 'none', text: st.tests[t] ? p.found[t] : p.tests.includes(t) ? 'не проверялось' : 'не включается' })),
  };
}
