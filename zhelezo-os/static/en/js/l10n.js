




const ADJ = {
  '\u0414\u0435\u0440\u0437\u043a\u0438\u0439': 'Cheeky', '\u0421\u043e\u043d\u043d\u044b\u0439': 'Sleepy', '\u0413\u043e\u0440\u044f\u0447\u0438\u0439': 'Hot', '\u0420\u0430\u0437\u043e\u0433\u043d\u0430\u043d\u043d\u044b\u0439': 'Overclocked', '\u0422\u0438\u0445\u0438\u0439': 'Quiet',
  '\u041f\u044b\u043b\u044c\u043d\u044b\u0439': 'Dusty', '\u0411\u043b\u0435\u0441\u0442\u044f\u0449\u0438\u0439': 'Shiny', '\u0425\u0438\u0442\u0440\u044b\u0439': 'Sneaky', '\u041b\u0430\u043c\u043f\u043e\u0432\u044b\u0439': 'Analog', '\u0411\u0435\u0441\u0448\u0443\u043c\u043d\u044b\u0439': 'Silent',
  '\u041f\u0435\u0440\u0435\u0433\u0440\u0435\u0442\u044b\u0439': 'Overheated', '\u041a\u0432\u0430\u043d\u0442\u043e\u0432\u044b\u0439': 'Quantum', '\u0412\u0435\u0436\u043b\u0438\u0432\u044b\u0439': 'Polite', '\u0417\u0430\u0433\u0430\u0434\u043e\u0447\u043d\u044b\u0439': 'Mysterious',
  '\u041f\u0443\u0448\u0438\u0441\u0442\u044b\u0439': 'Fuzzy', '\u041e\u0442\u0432\u0430\u0436\u043d\u044b\u0439': 'Brave', '\u0411\u043e\u0434\u0440\u044b\u0439': 'Peppy', '\u0421\u0438\u044f\u044e\u0449\u0438\u0439': 'Glowing', '\u0417\u0430\u0434\u0443\u043c\u0447\u0438\u0432\u044b\u0439': 'Pensive',
  '\u0428\u0443\u0441\u0442\u0440\u044b\u0439': 'Zippy',
};
const NOUN = {
  '\u041a\u043e\u043d\u0434\u0435\u043d\u0441\u0430\u0442\u043e\u0440': 'Capacitor', '\u041a\u0443\u043b\u0435\u0440': 'Cooler', '\u0420\u0430\u0434\u0438\u0430\u0442\u043e\u0440': 'Heatsink', '\u0411\u043e\u043b\u0442\u0438\u043a': 'Bolt', '\u0422\u0440\u0430\u043d\u0437\u0438\u0441\u0442\u043e\u0440': 'Transistor',
  '\u0420\u0435\u0437\u0438\u0441\u0442\u043e\u0440': 'Resistor', '\u0414\u0440\u043e\u0441\u0441\u0435\u043b\u044c': 'Choke', '\u041f\u0440\u043e\u0446\u0435\u0441\u0441\u043e\u0440': 'CPU', '\u0414\u0436\u0430\u043c\u043f\u0435\u0440': 'Jumper', '\u041a\u0430\u0431\u0435\u043b\u044c': 'Cable',
  '\u0412\u0438\u043d\u0447\u0435\u0441\u0442\u0435\u0440': 'Hard Drive', '\u041c\u043e\u0434\u0443\u043b\u044c': 'DIMM', '\u0427\u0438\u043f\u0441\u0435\u0442': 'Chipset', '\u0421\u043e\u043a\u0435\u0442': 'Socket', '\u0412\u0435\u043d\u0442\u0438\u043b\u044f\u0442\u043e\u0440': 'Fan',
  '\u0420\u0430\u0437\u044a\u0451\u043c': 'Connector', '\u0428\u043b\u0435\u0439\u0444': 'Ribbon Cable', '\u0414\u0438\u0441\u043a\u043e\u0432\u043e\u0434': 'Floppy Drive', '\u041f\u0438\u043a\u0441\u0435\u043b\u044c': 'Pixel',
  '\u0422\u0435\u0440\u043c\u043e\u0434\u0430\u0442\u0447\u0438\u043a': 'Thermistor',
};
const FIXED = {
  '\u0422\u044b': 'You', '\u0413\u043e\u0441\u0442\u044c': 'Guest', '\u0416\u0435\u043b\u0435\u0437\u044f\u0447\u043d\u0438\u0446\u0430-\u0441\u0430\u043c\u0430': 'Iron Lady-sama', '\u0411\u0435\u0437 \u043d\u0430\u0437\u0432\u0430\u043d\u0438\u044f': 'Untitled',
  '\u0425\u0435\u043b\u044c\u0441\u0438\u043d\u043a\u0438': 'Helsinki', '\u041d\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043d\u044b\u0439 \u043a\u0430\u043c\u0435\u043d\u044c': 'Unknown chip',
};


export function enNick(nick) {
  if (typeof nick !== 'string' || !nick) return nick;
  if (FIXED[nick]) return FIXED[nick];
  const i = nick.indexOf(' ');
  if (i < 0) return nick;
  const a = ADJ[nick.slice(0, i)], n = NOUN[nick.slice(i + 1)];
  return a && n ? `${a} ${n}` : nick;
}
export const enWord = s => (typeof s === 'string' && FIXED[s]) || s;


const ERRORS = [
  [/^\u0421\u043e\u043e\u0431\u0449\u0435\u043d\u0438\u0435 \u0441\u043b\u0438\u0448\u043a\u043e\u043c \u043a\u043e\u0440\u043e\u0442\u043a\u043e\u0435$/, () => 'That message is too short'],
  [/^\u0421\u0441\u044b\u043b\u043a\u0438 \u0442\u0443\u0442 \u043d\u0435 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u044e\u0442\u0441\u044f, \u0441\u0435\u043d\u043f\u0430\u0439$/, () => 'No links allowed here, senpai'],
  [/^\u0421\u0441\u044b\u043b\u043a\u0438 \u0442\u0443\u0442 \u043d\u0435 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u044e\u0442\u0441\u044f$/, () => 'No links allowed here'],
  [/^\u041f\u043e\u0434\u043e\u0436\u0434\u0438 (\d+) \u0441\u0435\u043a \u043f\u0435\u0440\u0435\u0434 \u043d\u043e\u0432\u043e\u0439 \u0437\u0430\u043f\u0438\u0441\u044c\u044e$/, m => `Wait ${m[1]} s before posting again`],
  [/^\u041f\u043e\u0434\u043e\u0436\u0434\u0438 (\d+) \u0441\u0435\u043a \u043f\u0435\u0440\u0435\u0434 \u0441\u043b\u0435\u0434\u0443\u044e\u0449\u0438\u043c \u0448\u0435\u0434\u0435\u0432\u0440\u043e\u043c$/, m => `Wait ${m[1]} s before your next masterpiece`],
  [/^\u041f\u0443\u0441\u0442\u043e\u0439 \u0438\u043b\u0438 \u0431\u0438\u0442\u044b\u0439 \u0440\u0438\u0441\u0443\u043d\u043e\u043a$/, () => 'That drawing is empty or corrupted'],
];
export function enError(text) {
  if (typeof text !== 'string') return text;
  for (const [re, fn] of ERRORS) { const m = re.exec(text); if (m) return fn(m); }
  return text;
}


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
