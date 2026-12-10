// English-only helpers. This file exists only in the English build (source: i18n/en/_overlay/js/l10n.js;
// the build writes its Cyrillic as \u escapes).
// The server speaks Russian: guest nicknames, a few error messages, the default drawing title and the
// weather city arrive in Russian and are mapped here, on display. Nothing is sent back translated.

const ADJ = {
  'Дерзкий': 'Cheeky', 'Сонный': 'Sleepy', 'Горячий': 'Hot', 'Разогнанный': 'Overclocked', 'Тихий': 'Quiet',
  'Пыльный': 'Dusty', 'Блестящий': 'Shiny', 'Хитрый': 'Sneaky', 'Ламповый': 'Analog', 'Бесшумный': 'Silent',
  'Перегретый': 'Overheated', 'Квантовый': 'Quantum', 'Вежливый': 'Polite', 'Загадочный': 'Mysterious',
  'Пушистый': 'Fuzzy', 'Отважный': 'Brave', 'Бодрый': 'Peppy', 'Сияющий': 'Glowing', 'Задумчивый': 'Pensive',
  'Шустрый': 'Zippy',
};
const NOUN = {
  'Конденсатор': 'Capacitor', 'Кулер': 'Cooler', 'Радиатор': 'Heatsink', 'Болтик': 'Bolt', 'Транзистор': 'Transistor',
  'Резистор': 'Resistor', 'Дроссель': 'Choke', 'Процессор': 'CPU', 'Джампер': 'Jumper', 'Кабель': 'Cable',
  'Винчестер': 'Hard Drive', 'Модуль': 'DIMM', 'Чипсет': 'Chipset', 'Сокет': 'Socket', 'Вентилятор': 'Fan',
  'Разъём': 'Connector', 'Шлейф': 'Ribbon Cable', 'Дисковод': 'Floppy Drive', 'Пиксель': 'Pixel',
  'Термодатчик': 'Thermistor',
};
const FIXED = {
  'Ты': 'You', 'Гость': 'Guest', 'Железячница-сама': 'Iron Lady-sama', 'Без названия': 'Untitled',
  'Хельсинки': 'Helsinki', 'Неизвестный камень': 'Unknown chip',
};

// "Сонный Кулер" -> "Sleepy Cooler". Anything that is not a generated nickname is returned untouched.
export function enNick(nick) {
  if (typeof nick !== 'string' || !nick) return nick;
  if (FIXED[nick]) return FIXED[nick];
  const i = nick.indexOf(' ');
  if (i < 0) return nick;
  const a = ADJ[nick.slice(0, i)], n = NOUN[nick.slice(i + 1)];
  return a && n ? `${a} ${n}` : nick;
}
export const enWord = s => (typeof s === 'string' && FIXED[s]) || s;

// Server-side error messages (server/app.py)
const ERRORS = [
  [/^Сообщение слишком короткое$/, () => 'That message is too short'],
  [/^Ссылки тут не принимаются, сенпай$/, () => 'No links allowed here, senpai'],
  [/^Ссылки тут не принимаются$/, () => 'No links allowed here'],
  [/^Подожди (\d+) сек перед новой записью$/, m => `Wait ${m[1]} s before posting again`],
  [/^Подожди (\d+) сек перед следующим шедевром$/, m => `Wait ${m[1]} s before your next masterpiece`],
  [/^Пустой или битый рисунок$/, () => 'That drawing is empty or corrupted'],
];
export function enError(text) {
  if (typeof text !== 'string') return text;
  for (const [re, fn] of ERRORS) { const m = re.exec(text); if (m) return fn(m); }
  return text;
}

// Whole API payloads: map every nickname-like field in place and return the same object
export function enPayload(j) {
  if (!j || typeof j !== 'object') return j;
  if (typeof j.error === 'string') j.error = enError(j.error);
  if (typeof j.nick === 'string') j.nick = enNick(j.nick);
  const fix = e => {
    if (!e || typeof e !== 'object') return;
    if (typeof e.nick === 'string') e.nick = enNick(e.nick);
    if (typeof e.name === 'string') e.name = enNick(e.name);
    if (typeof e.title === 'string') e.title = enWord(e.title);
  };
  for (const k of ['entries', 'items', 'top', 'events']) if (Array.isArray(j[k])) j[k].forEach(fix);
  fix(j.entry);
  fix(j.item);
  if (j.scores && typeof j.scores === 'object') for (const g of Object.values(j.scores)) if (Array.isArray(g)) g.forEach(fix);
  if (j.sys && typeof j.sys.cpuModel === 'string') j.sys.cpuModel = enWord(j.sys.cpuModel);
  if (j.weather && typeof j.weather.city === 'string') j.weather.city = enWord(j.weather.city);
  return j;
}
