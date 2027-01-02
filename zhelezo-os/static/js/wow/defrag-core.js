// «Дефрагментатор»: вся логика без DOM и хранилища. Тест: node --test tools/test/defrag.test.mjs
//   1. Что лежит на диске: обход ключей zos:* (только чтение), подписи, размер → кластеры.
//   2. Диск: раскладка кластеров по карте, план перестановок, сохранение раскладки.
//   3. Головоломка «Вручную»: поле, фигуры, генератор, решатель.
//   4. «Удалённые сектора»: шум, из которого проступает текст.

export function rng(seed) {
  let a = 2166136261;
  for (const c of String(seed)) { a ^= c.charCodeAt(0); a = Math.imul(a, 16777619); }
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const shuffle = (list, r) => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };

// ================================================================== 1. что лежит на диске
// Порядок — порядок укладки: что впереди, то и у начала диска
export const CATS = [
  { id: 'sys', name: 'Система', c: '#8fc7f7' }, { id: 'pet', name: 'Сервер-тян', c: '#ff9dc6' }, { id: 'docs', name: 'Документы', c: '#ffe169' },
  { id: 'mail', name: 'Почта и форум', c: '#ffa763' }, { id: 'shop', name: 'Мастерская', c: '#7fdcae' }, { id: 'games', name: 'Игры', c: '#b79bff' },
  { id: 'tools', name: 'Приборы и музыка', c: '#6fd3d6' }, { id: 'own', name: 'Личное дело', c: '#a98468' }, { id: 'odd', name: 'Неопознанное', c: '#b9b3c9' },
];
const CAT_N = Object.fromEntries(CATS.map((c, i) => [c.id, i]));

// Ключ → [полка, подпись, можно ли показать содержимое]. Квесты и тайное подписаны так, чтобы ничего не выдать, и опечатаны.
const L = {
  settings: ['sys', 'Настройки', 1], muted: ['sys', 'Включён ли звук', 1], booted: ['sys', 'Отметка о первом включении'], welcomed: ['sys', 'Отметка «Здрасьте»'], newsSeen: ['sys', 'Какие новинки уже показаны', 1], opened: ['sys', 'Какие окна уже открывались', 1],
  crontab: ['sys', 'Расписание cron', 1], cronLog: ['sys', 'Журнал cron', 1], cronLast: ['sys', 'Когда cron просыпался', 1], cronMinute: ['sys', 'Минута, на которой задремал cron', 1],
  termHistory: ['sys', 'История терминала', 1], fakeDate: ['sys', 'Чужой календарь'], crtMonitor: ['sys', 'Бежевый монитор', 1], crtKnobs: ['sys', 'Крутилки монитора', 1], 'multi:argue': ['sys', 'Когда поспорили две Сервер-тян', 1],
  epoch: ['sys', 'Номер мира'], worldId: ['sys', 'Паспорт мира'], deviceId: ['sys', 'Бирка этого компьютера'], replicas: ['sys', 'Родословная мира'], saverKind: ['sys', 'Заставка', 1], 'weather:on': ['sys', 'Погода за окном', 1], tx: ['sys', 'Незакрытая квитанция'],
  world: ['pet', 'Память Сервер-тян', 1], localBook: ['pet', 'Твоя запись в гостевой', 1], lastSeen: ['pet', 'Когда вы виделись', 1], lastSeenLocal: ['pet', 'Когда вы виделись', 1], 'tally:feed': ['pet', 'Сколько раз кормили', 1], trophies: ['pet', 'Полка трофеев'],
  'sense:on': ['pet', 'Чувствует ли она тебя', 1], 'sense:said': ['pet', 'Что она уже говорила', 1], 'sense:last': ['pet', 'Когда ты уходил', 1], 'sense:cats': ['pet', 'Шерсть на документе', 1],
  deskFiles: ['docs', 'Что лежит на столе', 1], paintDraft: ['docs', 'Недорисованный рисунок', 1], localPaint: ['docs', 'Рисунок из галереи', 1], dropPoster: ['docs', 'Плакат на стене', 1], dropDither: ['docs', 'Зерно для картинок', 1],
  dropFx: ['docs', 'Как испортить песню', 1], dropGrit: ['docs', 'Сколько песка в песне', 1], diskColor: ['docs', 'Цвет дискеты', 1], diskNudge: ['docs', 'Напоминание о дискете'], diskSaved: ['docs', 'Когда записана дискета', 1],
  mailbox: ['mail', 'Письмо'], mailSent: ['mail', 'Квитанции почты'], mailClock: ['mail', 'Часы почтальона'], mailBoot: ['mail', 'Почтовый штемпель'], pollLocal: ['mail', 'Голос в опросе', 1], forumSeen: ['mail', 'Прочитанное на форуме'], forumThreads: ['mail', 'Закладка на форуме'],
  coins: ['shop', 'Кошелёк с шайбами', 1], spent: ['shop', 'Чек с радиорынка', 1], shop: ['shop', 'Покупка с радиорынка'], wearOff: ['shop', 'Вещь, снятая с вешалки'], walletInit: ['shop', 'Расписка в получении'], haggle: ['shop', 'Устная договорённость'], haggled: ['shop', 'Рукопожатие'],
  repairs: ['shop', 'Закрытый наряд'], repairs2: ['shop', 'Закрытый наряд'], seasonal: ['shop', 'Наряд с инеем'], builds: ['shop', 'Сданная сборка'], fixes: ['shop', 'Наряд на ноутбук'], buildNotes: ['shop', 'Заметки сборщика'], buildDrafts: ['shop', 'Недособранный компьютер'], buildExact: ['shop', 'Пометка мастера'],
  pcBuild: ['shop', 'Компьютер на своём столе', 1], pcCables: ['shop', 'Какие провода воткнуты', 1], daily: ['shop', 'Заказ дня'], scopeBench: ['shop', 'Плата под щупом'],
  localScores: ['games', 'Рекорд', 1], arcBest: ['games', 'Рекорд ПиксельБокса', 1], arcSel: ['games', 'Картридж в приставке', 1], swBest: ['games', 'Рекорд в Конденсаторах', 1], swLevel: ['games', 'Сложность Конденсаторов', 1], pasteBest: ['games', 'Лучший мазок термопасты', 1],
  auction: ['shop', 'Ставки на аукционе', 1], auctionWon: ['shop', 'Гараж с аукциона', 1], narod: ['docs', 'Домашняя страничка', 1], narodHits: ['docs', 'Счётчик странички', 1], saveParts: ['sys', 'Часть чужого мира', 1], saveTexts: ['sys', 'Галочка про документы', 1], 'icq:room': ['mail', 'Болтовня в #zhelezo', 1], 'icq:pm': ['mail', 'Личка из Аськи', 1], 'icq:me': ['mail', 'Твой номер в Аське', 1], 'icq:new': ['mail', 'Непрочитанное в Аське', 1], 'icq:seen': ['mail', 'Какие шутки ты уже слышал', 1], 'icq:day': ['mail', 'Касса викторины', 1], 'icq:knock': ['mail', 'Кто сегодня стучался', 1], 'icq:quiz': ['mail', 'Вопрос викторины', 1], 'icq:lead': ['mail', 'Чья очередь болтать', 1], osEpoch: ['sys', 'Какой год на дворе', 1], osEpochTube: ['sys', 'Цвет старого люминофора', 1], prank: ['odd', 'Банка с жучком', 1], cartShelf: ['games', 'Свой картридж', 1], cartBest: ['games', 'Рекорд своего картриджа', 1], cartDraft: ['games', 'Недопрошитый картридж', 1], furBest: ['games', 'Рекорд Пушистого бублика', 1], furCfg: ['games', 'Сколько меха на бублике', 1], sweeps: ['games', 'Сколько раз мели снег'], nyBoom: ['games', 'Конфетти'],
  ampSel: ['tools', 'Что играло в ЧипАмпе', 1], ampVol: ['tools', 'Громкость ЧипАмпа', 1], studioDraft: ['tools', 'Черновик мелодии', 1], studioTracks: ['tools', 'Кассета из Студии', 1], studioFloppy: ['tools', 'Оркестр дисководов', 1],
  case3d: ['shop', 'Корпус с окошком', 1], scope: ['tools', 'Ручки осциллографа', 1], scopeDraw: ['tools', 'Рисунок лучом', 1], stressCfg: ['tools', 'Как мучить процессор', 1], hwBench: ['tools', 'Замер из ЖелезоИнфо', 1], hwSec: ['tools', 'Закладка в ЖелезоИнфо', 1], hwsound: ['tools', 'Кто и как громко гудит', 1],
  garlandFx: ['tools', 'Как мигает гирлянда', 1], defrag: ['tools', 'Карта этой самой карты', 1],
  nick: ['own', 'Как тебя зовут', 1], ach: ['own', 'Достижение'], 'tally:oracle': ['own', 'Вопрос оракулу'], quest: ['own', 'Мелочь из кармана'], questSeen: ['own', 'Записка самому себе'], paws: ['own', 'Пыль странной формы'], pawLaser: ['own', 'Засвеченный сектор'],
  hexkeys: ['own', 'Бумажка с цифрами'], flashed: ['own', 'Сектор под пломбой'], caramelized: ['own', 'Липкий сектор'], prince: ['own', 'Запечатанный конверт'], boltDone: ['own', 'Сектор, который держится крепко'], boltDate: ['own', 'Дата, обведённая кружком'],
  secretAch: ['own', 'Сектор без имени. Проходи мимо'], doors: ['own', 'Что-то звякнуло'], shotAt: ['sys', 'Когда мир фотографировали', 1], gitMe: ['sys', 'Подпись под коммитами'], nyash: ['sys', 'Привычки терминала', 1], nyashFs: ['docs', 'Твои файлы в терминале', 1], aptState: ['sys', 'Список пакетов', 1], seasonAch: ['own', 'Снежинка в папке'],
};
export const KNOWN_KEYS = Object.keys(L);
const REC = { runner: 'Рекорд в Беге по плате', cable: 'Рекорд в Кабеле', firewall: 'Рекорд в Файрволе', dust: 'Рекорд в Пылесосе', belt: 'Рекорд в Конвейере', sweeper1: 'Рекорд в Конденсаторах', sweeper2: 'Рекорд в Конденсаторах', sweeper3: 'Рекорд в Конденсаторах', paste: 'Лучший мазок термопасты' };
// подписи частей больших записей: в какое поле попал кластер, то он и есть
const PARTS = {
  world: { days: 'Запись дневника', book: 'Страница гостевой книги', art: 'Рисунок гостя', hall: 'Чужой рекорд', c: 'Счётчики Сервер-тян', sat: 'Сытость Сервер-тян', satT: 'Сытость Сервер-тян', love: 'Любовь Сервер-тян', loveT: 'Любовь Сервер-тян', awake: 'Сон Сервер-тян', last: 'Когда в последний раз гладили', born: 'День рождения Сервер-тян', seen: 'Когда вы виделись' },
  localScores: REC, arcBest: REC,
  settings: { theme: 'Тема', wallpaper: 'Обои', petals: 'Лепестки сакуры', crt: 'Полоски на экране', saver: 'Летающие болтики', rgb: '+30% FPS', ram: 'Мегагерцы памяти', turbo: 'Кнопка Turbo' },
};

// → { key, label, cat (номер), open (можно ли показать содержимое) }
export function describe(key, names = {}) {
  let x = L[key];
  if (!x && key.startsWith('deskText:')) { const n = names[key.slice(9)]; x = ['docs', n ? `Документ «${n}»` : 'Документ без обложки', 1]; }
  else if (!x && key.startsWith('doc:')) x = ['docs', `Твоя правка в ${key.slice(4, 44)}`, 1];
  else if (!x && key.startsWith('tally:')) x = ['own', 'Чёрточки на косяке'];
  return x ? { key, label: x[1], cat: CAT_N[x[0]], open: !!x[2], known: true } : { key, label: 'Неопознанный сектор', cat: CAT_N.odd, open: false, known: false };
}

// границы полей верхнего уровня в JSON: [[имя, доля конца], …]
function fieldsOf(key, text) {
  if (!PARTS[key]) return null;
  let v; try { v = JSON.parse(text); } catch { return null; }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const out = []; let at = 1;
  for (const [k, x] of Object.entries(v)) { const s = JSON.stringify(x); if (s === undefined) continue; at += JSON.stringify(k).length + 2 + s.length; if (PARTS[key][k]) out.push([PARTS[key][k], at]); else out.push([null, at]); }
  return out;
}

// к какому полю относится кластер i из n: номер поля или −1
export const fieldAt = (file, i, n) => (file.fields ? file.fields.findIndex(x => file.text.length * (i + 0.5) / n < x[1]) : -1);

// Обход хранилища. Только чтение: key(i), getItem(k), length. → список записей, отсортированный по полкам
export function scan(storage) {
  const keys = [], enc = new TextEncoder(), names = {};
  for (let i = 0; i < storage.length; i++) { const k = storage.key(i); if (typeof k === 'string' && k.startsWith('zos:') && k !== 'zos:defrag') keys.push(k.slice(4)); }      // своя карта растёт от самой себя: её не считаем
  try { const list = JSON.parse(storage.getItem('zos:deskFiles') || '[]'); if (Array.isArray(list)) for (const f of list) if (f && typeof f.name === 'string') names[f.id] = f.name.slice(0, 40); } catch { /* список файлов битый — останутся без имён */ }
  const files = [];
  for (const key of keys) {
    const text = storage.getItem('zos:' + key);
    if (typeof text !== 'string') continue;
    files.push({ ...describe(key, names), text, size: enc.encode(key + text).length, fields: fieldsOf(key, text) });
  }
  return files.sort((a, b) => a.cat - b.cat || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}
// что именно лежит в кластере i из n: подпись и кусок настоящего текста (или null, если запись опечатана)
export function peek(file, i, n) {
  const len = file.text.length, from = Math.floor(len * i / n), to = Math.max(from + 1, Math.floor(len * (i + 1) / n));
  let label = file.label;
  const f = file.fields?.[fieldAt(file, i, n)]; if (f?.[0]) label = f[0];
  if (!file.open) return { label, text: null, before: '', after: '' };
  const pad = Math.max(0, Math.floor((150 - (to - from)) / 2));             // кластер маленький: покажем и соседей
  return { label, text: file.text.slice(from, Math.min(to, from + 160)), before: file.text.slice(Math.max(0, from - Math.min(pad, 36)), from), after: file.text.slice(to, to + pad * 2) };
}

// ================================================================== 2. диск
export const CELLS = 960, FREE = -1, BAD = -2, BOOT = -3, BATCH = 3;
export const USED_MAX = 620;
const need = (size, c) => Math.max(1, Math.ceil(size / c));
// Кластер — степень двойки, при которой диск занят больше чем наполовину: маленькому миру — маленькие кластеры
export function clusterFor(files) {
  let c = 4;
  while (files.reduce((s, f) => s + need(f.size, c), 0) > USED_MAX && c < 1 << 20) c *= 2;
  return c;
}
const isBad = (i, seed) => { const at = Math.floor(CELLS * 0.3 + rng('bad' + seed)() * CELLS * 0.25); return i >= at && i < at + 3; };

export class Disk {
  // cells[i] — номер записи (или FREE, BAD, BOOT), idx[i] — который это её кластер
  constructor(seed, cluster, files) {
    this.seed = seed; this.cluster = cluster; this.files = files;
    this.cells = new Int16Array(CELLS).fill(FREE); this.idx = new Int16Array(CELLS);
    for (let i = 0; i < CELLS; i++) if (i < 2) this.cells[i] = BOOT; else if (isBad(i, seed)) this.cells[i] = BAD;
    this.count = files.map(f => need(f.size, cluster));
  }
  static fresh(files, seed) { const d = new Disk(seed, clusterFor(files), files); d.scatter(seed); return d; }
  clone() { const d = Object.assign(Object.create(Disk.prototype), this); d.cells = this.cells.slice(); d.idx = this.idx.slice(); return d; }
  get used() { return this.count.reduce((a, b) => a + b, 0); }

  // Как на настоящем старом диске: записи порваны на куски по 1–5 кластеров, между кусками дыры
  scatter(seed) {
    const r = rng('scatter' + seed), list = [];
    this.count.forEach((n, f) => { for (let i = 0; i < n;) { const k = Math.min(n - i, 1 + Math.floor(r() * r() * 5)); list.push([f, i, k]); i += k; } });
    shuffle(list, r);
    const room = [];
    for (let i = 0; i < CELLS; i++) { if (this.cells[i] >= 0) this.cells[i] = FREE; if (this.cells[i] === FREE) room.push(i); }
    // дыры: режем свободное место на куски и вставляем между записями
    let holes = room.length - this.used;
    const gaps = new Array(list.length + 1).fill(0);
    while (holes > 0) { const k = Math.min(holes, 1 + Math.floor(r() * 5)); gaps[Math.floor(r() * gaps.length)] += k; holes -= k; }
    let p = gaps[0];
    list.forEach(([f, i, k], n) => { for (let j = 0; j < k; j++, p++) { this.cells[room[p]] = f; this.idx[room[p]] = i + j; } p += gaps[n + 1]; });
  }

  // Мир с прошлого раза подрос или похудел: лишнее освобождаем, новое кладём в первые попавшиеся дыры — так диски и рвутся
  static resume(saved, files) {
    const d = new Disk(saved.seed, saved.c, files);
    if (d.used > USED_MAX + 140 || d.used < 130 && saved.c > 4) return null;            // кластер уже не по размеру
    const map = saved.keys.map(k => files.findIndex(f => f.key === k)), have = d.count.map(n => new Uint8Array(n));
    let p = 0, lost = 0, added = 0;
    for (let j = 0; j + 2 < saved.runs.length; j += 3) {
      const [f, i, n] = saved.runs.slice(j, j + 3);
      for (let k = 0; k < n && p < CELLS; k++, p++) {
        if (f < 0 || d.cells[p] !== FREE) continue;
        const now = map[f] ?? -1;
        if (now < 0 || i + k >= d.count[now] || have[now][i + k]) { lost++; continue; }
        d.cells[p] = now; d.idx[p] = i + k; have[now][i + k] = 1;
      }
    }
    let hole = 0;
    have.forEach((list, f) => list.forEach((ok, i) => { if (ok) return; while (d.cells[hole] !== FREE) hole++; d.cells[hole] = f; d.idx[hole] = i; added++; }));
    return { disk: d, added, lost };
  }
  save() {
    const runs = [];
    for (let p = 0; p < CELLS;) {
      const f = this.cells[p], i = this.idx[p]; let n = 1;
      while (p + n < CELLS && this.cells[p + n] === f && (f < 0 || this.idx[p + n] === i + n)) n++;
      runs.push(f, f < 0 ? 0 : i, n); p += n;
    }
    return { seed: this.seed, c: this.cluster, keys: this.files.map(f => f.key), runs };
  }

  // место t-го по счёту кластера в идеальной раскладке
  slots() { const out = []; for (let i = 0; i < CELLS; i++) if (this.cells[i] !== BAD && this.cells[i] !== BOOT) out.push(i); return out; }
  where() { const at = this.count.map(n => new Int16Array(n)); for (let i = 0; i < CELLS; i++) if (this.cells[i] >= 0) at[this.cells[i]][this.idx[i]] = i; return at; }
  // доля разрывов внутри записей, 0…1
  fragmentation() {
    const at = this.where(); let cut = 0, all = 0;
    for (const a of at) for (let i = 1; i < a.length; i++) { all++; let p = a[i - 1] + 1; while (this.cells[p] === BAD) p++; if (p !== a[i]) cut++; }
    return all ? cut / all : 0;
  }
  get tidy() { const s = this.slots(); let t = 0; for (let f = 0; f < this.count.length; f++) for (let i = 0; i < this.count[f]; i++, t++) if (this.cells[s[t]] !== f || this.idx[s[t]] !== i) return false; return true; }

  // Полный план перестановок от нынешней раскладки. Шаг: { from: [откуда], to: [куда], evict } — до BATCH кластеров одной пачкой.
  // Кто мешает на нужном месте, того сперва уносят в хвост диска (evict). Раскладку план не трогает.
  plan() {
    const d = this.clone(), s = d.slots(), at = d.where(), ops = [], want = [];
    d.count.forEach((n, f) => { for (let i = 0; i < n; i++) want.push([f, i]); });
    let tail = s.length - 1;
    const go = (from, to, evict) => {
      const load = from.map(p => [d.cells[p], d.idx[p]]);
      from.forEach(p => { d.cells[p] = FREE; });
      to.forEach((p, k) => { [d.cells[p], d.idx[p]] = load[k]; at[load[k][0]][load[k][1]] = p; });
      ops.push({ from, to, evict });
    };
    const right = t => d.cells[s[t]] === want[t][0] && d.idx[s[t]] === want[t][1];
    for (let t = 0; t < want.length;) {
      if (right(t)) { t++; continue; }
      const to = [];
      for (let k = t; k < want.length && to.length < BATCH && want[k][0] === want[t][0] && !right(k); k++) to.push(k);
      const busy = to.filter(k => d.cells[s[k]] !== FREE);
      if (busy.length) {
        const spots = [];
        tail = s.length - 1;
        while (spots.length < busy.length) { while (d.cells[s[tail]] !== FREE) tail--; spots.unshift(s[tail--]); }
        go(busy.map(k => s[k]), spots, true);
      }
      go(to.map(k => at[want[k][0]][want[k][1]]), to.map(k => s[k]), false);
    }
    return ops;
  }
  apply({ from, to }) {
    const load = from.map(p => [this.cells[p], this.idx[p]]);
    from.forEach(p => { this.cells[p] = FREE; });
    to.forEach((p, k) => { [this.cells[p], this.idx[p]] = load[k]; });
  }
}
// сколько раз головкам прыгать и сколько длится шаг на спокойной скорости
export const jumps = list => list.reduce((n, p, i) => n + (i && p === list[i - 1] + 1 ? 0 : 1), 0);
export const opMs = op => 520 + 150 * jumps(op.from) + 70 * op.from.length + 60 * jumps(op.to);
export const planMs = ops => ops.reduce((s, o) => s + opMs(o), 0);
// Темп: уютно (весь диск за 8–12 минут), бодро, «ночь перед сессией». Дольше четверти часа не сидим ни на каком диске
export const SPEEDS = [2.1, 1, 0.38];
export const paceOf = (sp, full) => Math.min(SPEEDS[sp] ?? 1, 14 * 60000 / Math.max(1, full));

// ------------------------------------------------------------------ своё сохранение: единственный ключ, который пишет программа
const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
export function cleanState(v) {
  const s = { v: 1, map: null, total: 0, moved: 0, sect: { n: 0, open: 3, got: [], bits: 0 }, lv: [], day: '', snd: true, sp: 0 };
  if (!v || typeof v !== 'object' || v.v !== 1) return s;
  const m = v.map;
  if (m && typeof m === 'object' && int(m.seed, 0, 2 ** 31) && int(m.c, 1, 1 << 20) && Number.isInteger(Math.log2(m.c)) && Array.isArray(m.keys) && m.keys.length <= 2000 && m.keys.every(k => typeof k === 'string' && k.length < 200)
    && Array.isArray(m.runs) && m.runs.length <= CELLS * 3 && m.runs.length % 3 === 0 && m.runs.every((x, i) => (i % 3 ? int(x, 0, CELLS) : int(x, -3, 2000)))) s.map = { seed: m.seed, c: m.c, keys: [...m.keys], runs: [...m.runs] };
  if (typeof v.total === 'number' && v.total > 0 && v.total < 1e9) s.total = v.total;
  if (int(v.moved, 0, 1e9)) s.moved = v.moved;
  if (v.sect && typeof v.sect === 'object') {
    if (int(v.sect.n, 0, 1e6)) s.sect.n = v.sect.n;
    if (int(v.sect.open, 0, SECT_MAX)) s.sect.open = v.sect.open;
    if (int(v.sect.bits, 0, 1e6)) s.sect.bits = v.sect.bits;
    if (Array.isArray(v.sect.got)) s.sect.got = [...new Set(v.sect.got.filter(id => FINDS.some(f => f.id === id)))];
  }
  if (Array.isArray(v.lv)) s.lv = [...new Set(v.lv.filter(n => int(n, 0, LEVELS.length - 1)))];
  if (typeof v.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(v.day)) s.day = v.day;
  s.snd = v.snd !== false; if (int(v.sp, 0, 2)) s.sp = v.sp;
  return s;
}

// ================================================================== 3. головоломка «Вручную»
// # — сюда надо уложить, x — битый сектор, точка — мимо. Ни одной пустой клетки остаться не должно.
export const LEVELS = [
  { name: 'Ярлык', lo: 3, hi: 5, mask: ['####', '####', '####', '####'] },
  { name: 'Кэш', lo: 3, hi: 5, mask: ['#####', '#####', '##x##', '#####', '#####'] },
  { name: 'Дискета', lo: 4, hi: 5, mask: ['#####.', '##xx##', '##xx##', '######', '######', '######'] },
  { name: 'Сердечко', lo: 4, hi: 5, mask: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'] },
  { name: 'Гайка', lo: 4, hi: 5, mask: ['.#####.', '#######', '##xxx##', '##xxx##', '#######', '.#####.'] },
  { name: 'Плашка памяти', lo: 4, hi: 6, mask: ['##########', '#x##xx##x#', '##########', '####.#####'] },
  { name: 'Кружка', lo: 4, hi: 6, mask: ['######...', '#########', '######..#', '######..#', '#########', '######...'] },
  { name: 'Крыльчатка', lo: 4, hi: 6, mask: ['.###..##.', '.########', '..######.', '####x####', '.######..', '########.', '.##..###.'] },
  { name: 'Кто-то с ушами', lo: 4, hi: 6, mask: ['#......#', '##.##.##', '########', '#x####x#', '########', '.######.', '..####..'] },
  { name: 'Монитор', lo: 4, hi: 6, mask: ['#########', '#########', '##xxxxx##', '##xxxxx##', '#########', '#########', '...###...', '.#######.'] },
  { name: 'Материнка', lo: 4, hi: 6, mask: ['#########', '#xx#####x', '#xx#####x', '#########', '######x##', '#x####x##', '#########', '####.####'] },
  { name: 'Последний гигабайт', lo: 4, hi: 6, mask: ['##########', '#####x####', '##########', '##x#######', '########x#', '####x#####', '##########', '#########x'] },
];
export const turn = cells => { const m = Math.max(...cells.map(c => c[1])); return norm(cells.map(([x, y]) => [m - y, x])); };
export const norm = cells => { const a = Math.min(...cells.map(c => c[0])), b = Math.min(...cells.map(c => c[1])); return cells.map(([x, y]) => [x - a, y - b]).sort((p, q) => p[1] - q[1] || p[0] - q[0]); };
export const spin = (cells, n) => { let c = norm(cells); for (let i = 0; i < (n & 3); i++) c = turn(c); return c; };
export const shapeKey = cells => norm(cells).map(c => c.join()).join(';');

export function readMask(mask) {
  const w = Math.max(...mask.map(r => r.length)), h = mask.length, room = new Set(), bad = [];
  mask.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') room.add(y * w + x); else if (c === 'x') bad.push([x, y]); }));
  return { w, h, room, bad };
}
const around = (p, w, h) => { const x = p % w, y = (p - x) / w, out = []; if (x) out.push(p - 1); if (x < w - 1) out.push(p + 1); if (y) out.push(p - w); if (y < h - 1) out.push(p + w); return out; };

// Режем поле на фигуры от lo до hi клеток: начинаем с самых зажатых углов, обрезки приклеиваем к соседям
function cut({ w, h, room }, lo, hi, r) {
  const left = new Set(room), parts = [];
  const free = p => around(p, w, h).filter(q => left.has(q));
  while (left.size) {
    const first = [...left].reduce((a, b) => (free(b).length + r() * 0.9 < free(a).length + 0.45 ? b : a)), part = [first], size = lo + Math.floor(r() * (hi - lo + 1));
    left.delete(first);
    while (part.length < size) {
      const edge = [...new Set(part.flatMap(free))];
      if (!edge.length) break;
      const next = edge.map(p => [free(p).length + r() * 2.4, p]).sort((a, b) => a[0] - b[0])[0][1];
      part.push(next); left.delete(next);
    }
    if (part.length < lo) {
      const near = parts.filter(q => q.length + part.length <= hi + 1 && q.some(p => around(p, w, h).some(z => part.includes(z))));
      if (!near.length) return null;
      near[Math.floor(r() * near.length)].push(...part);
    } else parts.push(part);
  }
  return parts;
}
const brick = s => { const d = k => Math.max(...s.map(c => c[k])) - Math.min(...s.map(c => c[k])) + 1; return d(0) * d(1) === s.length; };
// → { name, w, h, room, bad, pieces: [{ cells, home: { x, y, rot } }] }; home — как фигура лежала при нарезке (для подсказки)
export function makeLevel({ name, mask, lo, hi }, seed) {
  const b = readMask(mask);
  for (let k = 0; k < 400; k++) {
    const r = rng(`${seed}/${k}`), parts = cut(b, lo, hi, r);
    if (!parts) continue;
    const shapes = parts.map(p => p.map(q => [q % b.w, Math.floor(q / b.w)]));
    // скучное не берём: одинаковых фигур не больше двух, а каждого ровного кирпича и палки — по одной штуке
    const seen = {}; let dull = false;
    for (const s of shapes) { const key = [0, 1, 2, 3].map(n => shapeKey(spin(s, n))).sort()[0]; seen[key] = (seen[key] || 0) + 1; if (seen[key] > (brick(s) ? 1 : 2)) dull = true; }
    if (dull && k < 300) continue;
    const pieces = shapes.map(s => {
      const x = Math.min(...s.map(c => c[0])), y = Math.min(...s.map(c => c[1])), rot = Math.floor(r() * 4);
      return { cells: spin(s, rot), home: { x, y, rot: (4 - rot) & 3 } };
    });
    return { name, ...b, pieces: shuffle(pieces, r) };
  }
  throw new Error(`уровень «${name}» не нарезался`);
}
export const level = n => makeLevel(LEVELS[n], 'level' + n);
// Уровень дня: у всех одинаковый. Поле — прямоугольник, у которого обгрызены углы и побиты сектора
export function dayLevel(date) {
  for (let k = 0; ; k++) {
    const r = rng(`day${date}/${k}`), w = 7 + Math.floor(r() * 3), h = 6 + Math.floor(r() * 2), g = Array.from({ length: h }, () => Array(w).fill('#'));
    for (let i = 0; i < 4; i++) { const n = Math.floor(r() * 4), cx = i & 1 ? w - 1 : 0, cy = i & 2 ? h - 1 : 0; if (n) g[cy][cx] = '.'; if (n > 1) g[cy][Math.abs(cx - 1)] = '.'; if (n > 2) g[Math.abs(cy - 1)][cx] = '.'; }
    for (let i = 0, n = 2 + Math.floor(r() * 4); i < n; i++) g[1 + Math.floor(r() * (h - 2))][1 + Math.floor(r() * (w - 2))] = 'x';
    try { return makeLevel({ name: 'Диск дня', lo: 4, hi: 6, mask: g.map(x => x.join('')) }, `day${date}/${k}`); } catch { /* не режется — другой диск */ }
  }
}
export function dayKey(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }

// Помещается ли фигура (уже повёрнутая) левым верхним углом в x, y. busy — занятые клетки
export const fits = (lv, cells, x, y, busy) => cells.every(([a, b]) => { const cx = x + a, cy = y + b, p = cy * lv.w + cx; return cx >= 0 && cy >= 0 && cx < lv.w && cy < lv.h && lv.room.has(p) && !busy.has(p); });

// Решатель: честный перебор, о нарезке ничего не знает. → [{ piece, rot, x, y }] или null
export function solve(lv, limit = 3e6) {
  const kinds = new Map();
  lv.pieces.forEach((p, i) => {
    const key = [0, 1, 2, 3].map(n => shapeKey(spin(p.cells, n))).sort()[0];
    if (!kinds.has(key)) { const turns = new Map(); for (let n = 0; n < 4; n++) { const c = spin(p.cells, n); turns.set(shapeKey(c), [n, c]); } kinds.set(key, { turns: [...turns.values()], ids: [] }); }
    kinds.get(key).ids.push([i, p]);
  });
  const busy = new Set(), out = [], list = [...kinds.values()].map(k => ({ ...k, left: k.ids.length })), sizes = Math.min(...lv.pieces.map(p => p.cells.length));
  let steps = 0;
  // остров меньше самой маленькой фигуры — дальше можно не искать
  const stuck = () => {
    const seen = new Set(busy);
    for (const p of lv.room) { if (seen.has(p)) continue; let n = 0; const q = [p]; seen.add(p); while (q.length) { const c = q.pop(); n++; for (const z of around(c, lv.w, lv.h)) if (lv.room.has(z) && !seen.has(z)) { seen.add(z); q.push(z); } } if (n < sizes) return true; }
    return false;
  };
  const dfs = () => {
    if (++steps > limit) return false;
    let hole = -1;
    for (const p of lv.room) if (!busy.has(p) && (hole < 0 || p < hole)) hole = p;
    if (hole < 0) return list.every(k => !k.left);
    if (stuck()) return false;
    const hx = hole % lv.w, hy = Math.floor(hole / lv.w);
    for (const k of list) {
      if (!k.left) continue;
      for (const [rot, c] of k.turns) {
        const x = hx - c[0][0], y = hy - c[0][1];           // первая клетка фигуры (верхняя левая) закрывает первую дыру
        if (!fits(lv, c, x, y, busy)) continue;
        const ps = c.map(([a, b]) => (y + b) * lv.w + x + a);
        ps.forEach(p => busy.add(p)); k.left--;
        // rot посчитан от первой фигуры вида; у её двойника свой начальный поворот
        out.push({ kind: k, rot, x, y, cells: c });
        if (dfs()) return true;
        out.pop(); k.left++; ps.forEach(p => busy.delete(p));
      }
    }
    return false;
  };
  if (!dfs()) return null;
  return out.map(o => { const [i, p] = o.kind.ids.pop(), key = shapeKey(o.cells); return { piece: i, rot: [0, 1, 2, 3].find(n => shapeKey(spin(p.cells, n)) === key), x: o.x, y: o.y }; });
}

// ================================================================== 4. удалённые сектора
export const SECT_MAX = 9, SECT_EVERY = 55;          // столько секторов ждут разом; новый — за столько переставленных кластеров
// Обрывки придуманы. w — насколько часто попадаются; письмо целиком — самое редкое. kind — как выглядит бумажка
export const FINDS = [
  { id: 'irc', kind: 'chat', icon: '💬', title: 'Чат домовой сети', w: 10, text: ['#podval_net · 14.02.2004, 23:41', '<botan> народ у кого инет отвалился', '<kotovod> у всех. кот перегрыз', '<botan> чей кот??', '<kotovod> ...', '<kotovod> не могу сказать, он рядом сидит'] },
  { id: 'list', kind: 'list', icon: '🛒', title: 'Список на субботу', w: 10, text: ['НА РАДИОРЫНОК (сб, к открытию!!)', '[x] термопаста, 1 шприц', '[x] шлейф IDE 80 жил', '[ ] кулер потише', '[ ] ещё один кулер, этот тоже врёт', '[ ] маме: батарейки в пульт', '[x] НЕ покупать третий звуковой адаптер', '    (купил)'] },
  { id: 'admin', kind: 'mail', icon: '✉️', title: 'Черновик письма админу', w: 9, text: ['Кому: админу', 'Тема: интернет', '', 'Здравствуйте. У меня не работает интернет.', 'Пишу вам об этом через интернет.', '', 'Извините, разобрался.'] },
  { id: 'rig', kind: 'list', icon: '🖥️', title: 'Комп мечты, версия 7', w: 9, text: ['КОМП МЕЧТЫ v7 (финал) (точно)', 'проц ......... 2 ГГц!!!', 'память ....... 512, больше не бывает надо', 'видео ........ чтобы вода блестела', 'винт ......... 80 гигов, на всю жизнь', 'корпус ....... с окошком', 'итого ........ 4 моих зарплаты', 'зарплата ..... её пока нет'] },
  { id: 'log', kind: 'log', icon: '📜', title: 'log.txt', w: 9, text: ['03:12 поставил дрова', '03:15 ребут', '03:19 ребут', '03:26 синий экран, но какой-то новый', '03:40 снял крышку, посмотрел строго', '03:41 заработало', '03:42 крышку не закрываю'] },
  { id: 'rent', kind: 'note', icon: '📌', title: 'Объявление в подъезд', w: 8, text: ['УВАЖАЕМЫЕ ЖИЛЬЦЫ!', 'Кабель на чердаке — это НЕ бельевая верёвка.', 'Тот, кто повесил на него ковёр:', 'четвёртый подъезд из-за вас', 'не может доиграть турнир.', 'Ковёр, кстати, красивый.'] },
  { id: 'icqst', kind: 'chat', icon: '🌼', title: 'Статус на вечер', w: 9, text: ['статус: отошёл', 'статус: отошёл поесть', 'статус: ем', 'статус: всё ещё ем, вкусно', 'статус: пришёл, а тебя уже нет', 'статус: :('] },
  { id: 'disc', kind: 'note', icon: '💿', title: 'Надписи на болванках', w: 9, text: ['«Музыка 3»', '«Музыка 3 (нормальная)»', '«РАЗНОЕ»', '«Разное 2, тут есть фотки с дачи»', '«НЕ ТЕРЯТЬ»', '«Пустой?»', '«Не тереть!!! (что здесь?)»'] },
  { id: 'tower', kind: 'mail', icon: '📟', title: 'СМС, переписанные в блокнот', w: 8, text: ['переписал, а то в телефоне место на 10 штук', '', '12.05 «ты дома?»', '12.05 «спустись, я принёс видеокарту»', '12.05 «и пельмени»', '', 'ни одну не удалю'] },
  { id: 'bat', kind: 'log', icon: '⚙️', title: 'autoexec мечты', w: 7, text: ['@echo off', 'rem доброе утро', 'start музыка', 'if exist чай.txt goto ok', 'echo сходи поставь чайник', 'pause', ':ok', 'echo ну вот, теперь можно жить'] },
  { id: 'lan', kind: 'chat', icon: '🎮', title: 'Сбор на выходные', w: 8, text: ['<denzel_pc> в субботу у меня, несём системники', '<botan> моник нести?', '<denzel_pc> мой один на всех не поделим, неси', '<botan> он 17 кило', '<denzel_pc> зато хаб с меня', '<kotovod> а я без компа, я с котом', '<denzel_pc> кота берём в команду'] },
  { id: 'school', kind: 'note', icon: '🎓', title: 'Реферат. Вступление', w: 7, text: ['В наше время компьютер играет большую роль.', 'В моей жизни он играет большую роль', 'с 16:00 до прихода родителей.', '', '[тут дописать ещё 9 страниц]', '[поля сделать шире]', '[шрифт 16]'] },
  { id: 'price', kind: 'list', icon: '🧾', title: 'Прайс с салфетки', w: 7, text: ['диагностика ............ посмотрю так', 'чистка от пыли ......... чай', 'чистка от кота ......... чай с печеньем', 'вирусы ................. смотря откуда', 'соседке Вале ........... бесплатно', '«а сделай как было» .... не берусь'] },
  { id: 'dream', kind: 'note', icon: '🌙', title: 'Записал, пока не забыл', w: 6, text: ['приснилось, что место на диске не кончается.', 'хожу по нему, как по полю,', 'а вокруг ничего не надо удалять.', '', 'проснулся: свободно 212 мегабайт.', 'удалил демку, которую не прошёл.', 'стыдно перед демкой.'] },
  { id: 'dad', kind: 'mail', icon: '🧰', title: 'Инструкция для папы', w: 6, text: ['ПАПА! чтобы посмотреть фотографии:', '1. большая кнопка — включить', '2. подождать. ещё подождать', '3. папка ФОТКИ (жёлтая)', '4. щёлкать два раза, быстро', '5. если спросит «вы уверены?» — ты уверен', '6. звони в любое время'] },
  { id: 'readme', kind: 'log', icon: '📦', title: 'readme от чужой программы', w: 6, text: ['Программа написана за ночь.', 'Если она работает — автор доволен.', 'Если не работает — автор спит.', 'Денег не надо. Пришлите открытку', 'с вашим городом.', '', 'P.S. открыток пришло: 41'] },
  { id: 'cat', kind: 'note', icon: '🐈', title: 'yyyyyyyyy.txt', w: 5, text: ['ууууууууууууууууууу77777', 'ъъъъъъ', '      ', 'ппппппппппппппппппп', '', '(автор установлен: следы на пробеле тёплые)'] },
  { id: 'letter', kind: 'letter', icon: '💌', title: 'Письмо целиком', w: 1, text: ['Тому, кто найдёт этот диск.', '', 'Привет. Сейчас ноябрь 2004-го, за окном мокрый снег, на кухне остывает чай. Я продаю этот винчестер: на новый не хватает, а на старом уже не хватает места. Всё стёр, как положено. Но продавец на рынке сказал, что по-настоящему ничего не стирается, просто место помечают свободным. И я подумал: раз так, оставлю записку.',
    'Здесь два года жило всё моё. Курсовая, которую мы сдавали в последнюю ночь всем этажом. Сорок фотографий одного и того же кота. Музыка, которую я переписывал с диска на диск, пока не выучил. Письма, на которые я так и не придумал ответа. Игра, которую я не прошёл, потому что не хотел, чтобы она кончилась.',
    'Он гудит, если прижать щекой, и похрустывает, когда думает. Сначала мешало спать, а потом я без этого звука засыпать перестал. Так что если он у тебя ночью затрещит — это не поломка. Это он перебирает.',
    'Не бойся что-нибудь потерять. Самое важное почему-то всегда переписывают на следующий диск. А остальное ложится вниз, под новые файлы, и там тихо лежит. Иногда его находят.', 'Дефрагментируй его хоть раз в месяц. Ему не то чтобы надо. Просто приятно сидеть рядом и смотреть, как всё встаёт на место.', '', 'Чай остыл. Пойду отнесу диск.', 'Будь здоров. И сделай копию.', '', '— прежний владелец'] },
];
const DUDS = ['Сектор пуст. Одни нули, и те с краю стёрлись.', 'Здесь была шерсть. Форматированию не поддаётся.', 'Кусок чьей-то демки: 4 % загрузки. Дальше не сохранилось.', 'Ровно 512 букв «ы». Кто-то заснул на клавиатуре.', 'Сектор отвечает: «Занято». Вежливо отступаем.'];

// Что окажется в секторе номер n. Письмо показывается только тем, кто уже кое-что нашёл, и последним находится наверняка
export function pickFind(seed, n, got) {
  const r = rng(`sector${seed}/${n}`), left = FINDS.filter(f => !got.includes(f.id));
  if (!left.length) return null;
  const common = left.filter(f => f.id !== 'letter'), pool = got.length >= 9 || !common.length ? left : common;
  // прячем подальше от середины, где ручка стоит сначала
  const spot = () => { const d = 17 + Math.floor(r() * 30); return r() < 0.5 ? 50 - d : 50 + d; };
  const where = { shift: spot(), skew: got.length >= 3 ? spot() : null };
  if (got.length >= 2 && common.length && r() < 0.14) return { n, id: null, text: [DUDS[Math.floor(r() * DUDS.length)]], ...where };
  let x = r() * pool.reduce((s, f) => s + f.w, 0);
  const f = pool.find(p => (x -= p.w) <= 0) || pool[pool.length - 1];
  return { n, id: f.id, text: f.text, ...where };
}
// Качество сигнала 0…1: ручка — число 0…100, чем ближе к дорожке, тем чище. Широкая подошва, чтобы было куда идти на слух
const near = (v, at) => { const d = Math.abs(v - at); return d <= 1 ? 1 : 0.75 * Math.exp(-(((d - 1) / 7) ** 2)) + 0.25 * Math.exp(-(d - 1) / 26); };
export const signal = (s, shift, skew) => near(shift, s.shift) * (s.skew == null ? 1 : near(skew, s.skew));
const JUNK = '#%&§$@*+=?!/|~^<>ЯЖЩЫъэюЁ01379';
// Буква либо прочиталась, либо вместо неё мусор. Порог у каждой буквы свой, поэтому текст проступает постепенно и не мигает
export function garble(text, q, seed, tick = 0) {
  const r = rng('g' + seed), j = rng(`j${seed}/${tick}`);
  return [...text].map(c => { const lim = r() * 0.93 + 0.05, x = j(); return c === '\n' || q >= lim ? c : c === ' ' && x > 0.35 ? ' ' : JUNK[Math.floor(x * JUNK.length)]; }).join('');
}
