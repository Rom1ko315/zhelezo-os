// Терминал nyash: шуточная оболочка с настоящими данными сервера
import { registerApp, open, openWindows, listApps, dialog } from '../wm.js';
import { hold } from '../unsaved.js';
import { allOpen } from '../wow/pass.js';
import { h, bus, fmtBytes, fmtUptime, pct, pick, sleep, settings, saveSettings, store, reducedMotion } from '../util.js';
import { live, action, ping } from '../api.js';
import { sfx } from '../sound.js';
import { unlock, ACH, has } from '../achievements.js';
import { bsod, reboot, shutdown } from '../boot.js';
import { findPart } from '../quest.js';
import { unread } from '../mailbox.js';
import { questSeen as boltHome } from '../quest.js';
import { VERSION, boltMod, flashed, findKey, masterRank, salute } from '../os12.js';
import { cronText, cronInstall, cronRemove, cronLog, cronTask, parseTab } from '../cron.js';
import { ownedSecrets, unlockSecret } from '../secret.js';
import { parse, createFs, globRe, UTILS, runUtil } from '../wow/nyash-core.js';
import { desk } from '../wow/nyash-desk.js';
import { makeApt } from '../wow/apt.js';
import { makeOwn, MAN, helpText } from '../wow/nyash-cmds.js';
import { makeRoot, ROOT_MAN } from '../wow/nyash-root.js';
import { needCss } from '../extra.js';
import * as gits from '../wow/git-store.js';

const HOME = '/home/гость';
const DIRS = {
  '/': ['boot/', 'etc/', 'home/', 'mnt/', 'proc/', 'root/', 'tmp/', 'var/'],
  '/mnt': ['дискета/'],
  '/mnt/дискета': [],
  '/root': ['список_дел.txt', '.nyash_history'],
  '/home': ['гость/'],
  [HOME]: ['readme.txt', 'болтик.txt', 'заметки_о_разгоне.txt', 'секретная_папка/'],
  [HOME + '/секретная_папка']: ['не_открывать.txt', '.шляпка'],
  '/etc': ['fstab', 'hostname', 'hosts', 'motd', 'железо.conf', 'passwd', 'shadow', 'sudoers'],
  '/var': ['log/'],
  '/var/log': ['nginx.log', 'dmesg'],
  '/boot': ['zhelezo-os.img'],
  '/tmp': [],
};
const FILES = {
  [HOME + '/readme.txt']: 'Привет! Это ЖелезоOS — операционка, которая живёт в браузере.\nСервер-тян внутри неё чувствует свой сервер: процессор, память, аптайм.\nВ автономном режиме сервер ей снится.\nНапиши help, чтобы узнать команды. Удачи, и не трогай rm -rf /.',
  [HOME + '/болтик.txt']: 'Это лишний болтик. Он остался после сборки.\nОткуда он — неизвестно. Выбрасывать нельзя: вдруг пригодится.',
  [HOME + '/заметки_о_разгоне.txt']: '1. Поднять частоту на 200 МГц.\n2. Синий экран.\n3. Вернуть как было.\n4. Повторить пункт 1.\n\nP.S. В BIOS есть 9000 МГц. Не пробуй. (Попробуй.)',
  [HOME + '/секретная_папка/не_открывать.txt']: 'Ну вот, открыл. Тут секрет: ↑ ↑ ↓ ↓ ← → ← → B A. Только никому.\nP.S. Обычный ls показывает не всё. Настоящие админы пишут ls -a.',
  [HOME + '/секретная_папка/.шляпка']: () => findPart('head')
    ? 'Тут лежит что-то маленькое, плоское и шестигранное.\nЭто шляпка от болтика! Ты кладёшь её в карман.'
    : 'Здесь лежала шляпка от болтика. Теперь она у тебя.',
  '/etc/motd': 'Добро пожаловать в ЖелезоOS! Сегодня отличный день, чтобы ничего не обновлять.',
  '/root/список_дел.txt': '1. Сменить пароль root. Он всё ещё «root».\n2. Найти, кто поставил пароль «root».\n3. Это был я.',
  '/root/.nyash_history': 'passwd\npasswd\nкак выйти из vim\nreboot',
  '/etc/hostname': 'железо\n',
  '/etc/hosts': '127.0.0.1   железо\n127.0.1.1   сервер-тян\n0.0.0.0     обновления.окна   # спи спокойно\n',
  '/etc/fstab': '# что куда подключено\n/dev/sda1   /              ext4   defaults            0 1\n/dev/fd0    /mnt/дискета   vfat   noauto,user         0 0\n/dev/кот    /home/клавиатура  fur  auto,nosuid,тёплый  0 0\n',
  '/etc/passwd': () => `root:x:0:0:root:/root:/bin/nyash\nсервер-тян:x:777:777:Сервер-тян:/home/стойка:/bin/кушать\nбарсик:x:1001:1001::/home/клавиатура:/bin/спать\nгость:x:1000:1000::${HOME}:/bin/nyash`,
  '/etc/железо.conf': '[система]\nкофе = 12%\nтерпение_bios = 34%\nвера_что_само_заработает = 77%\nrgb = обязательно\n',
  '/var/log/nginx.log': () => {
    const t = new Date().toLocaleString('ru-RU');
    return [`[${t}] GET / 200 — гость зашёл`, `[${t}] GET /болтик 404 — болтик не найден`, `[${t}] POST /api/action 200 — кто-то покормил Сервер-тян`,
      `[${t}] GET /wp-admin 404 — это не WordPress, бот`, `[${t}] GET /api/stream 200 — Сервер-тян машет рукой`,
      `[${t}] kernel: SPI flash опять жалуется, подробности в dmesg`].join('\n');
  },
  '/var/log/dmesg': () => dmesgText(),
  '/etc/shadow': 'cat: /etc/shadow: отказано в доступе. Это читает только root.',
  '/etc/sudoers': 'cat: /etc/sudoers: отказано в доступе. Но ходят слухи, что туда вписывают тех, кто вернул болтик на место.',
  '/boot/zhelezo-os.img': () => Array.from({ length: 6 }, () => Array.from({ length: 48 }, () => String.fromCharCode(0x2591 + Math.floor(Math.random() * 3))).join('')).join('\n'),
  '/var/log/cron.log': () => cronLog(),
};
// Журнал крона существует, только когда крону есть что рассказать. Пока гость сам не нашёл crontab,
// файла нет ни в ls, ни в cat: команда нигде не подсказана нарочно (её нет и в CMDS — значит, в help и Tab тоже).
const CRON_LOG = '/var/log/cron.log';
const dirList = p => (p === '/var/log' && cronLog() ? [...DIRS[p], 'cron.log'] : DIRS[p] || []);
// «rm -rf /», «rm -fr /» со звёздочкой, «rm -r -f --no-preserve-root /» — всё это одна и та же беда
function isNuke(argline) {
  const flags = argline.trim().split(/\s+/), target = flags.pop();
  return (target === '/' || target === '/' + '*') && flags.length > 0 && flags.every(f => f.startsWith('-')) &&
    flags.some(f => /^-[a-z]*[rf]/i.test(f) || /^--(recursive|force|no-preserve-root)$/.test(f));
}
const isNukeCmd = line => /^rm\s/i.test(line.trim()) && isNuke(line.trim().replace(/^\S+\s+/, ''));
// Квест «Призрак старого BIOS»: ядро жалуется на битую микросхему, первый ключ спрятан в образе системы.
// dmesg только намекает (в образе есть строки → команда strings). Прямые подсказки — на форуме.
function dmesgText() {
  const spi = flashed()
    ? ['[    2.718281] SPI flash W25Q128 @ 0xFF00: прошивка Rev 2.0, контрольная сумма сошлась. С совестью тоже.']
    : ['[    2.718281] WARN: SPI flash W25Q128 @ 0xFF00 corrupted: контрольная сумма не сходится с совестью',
      '[    2.718300] WARN: резервная прошивка заперта, ключа у ядра нет',
      '[    2.718310] WARN: в загрузочном образе среди шума попадаются читаемые строки. Не мои'];
  return ['[    0.000000] ЖелезоOS: ядро проснулось и потянулось',
    `[    0.004200] BIOS: Sakura Megatrends, плата «Железячница-сама» Rev ${flashed() ? '2.0' : '1.0'}`,
    '[    0.133700] кулер0: кручусь', '[    0.420000] usb 1-1: обнаружен кабель непонятного назначения',
    `[    1.000001] болтик: ${boltHome() ? 'на месте, держит радиатор памяти' : 'устройство не определено (и не надо)'}`,
    ...spi, '[    3.141592] сервер-тян: запущена, хочет кушать'].join('\n');
}
const IMG = '/boot/zhelezo-os.img';
// файлы, которые гость создал или поменял сам: { путь: текст | { d: 1 } | null }. Личное: в узор, QR и ссылку не попадает
const fsLoad = () => { const v = store.get('nyashFs', {}), o = {}; if (v && typeof v === 'object' && !Array.isArray(v)) for (const [k0, x] of Object.entries(v)) { const k = k0.startsWith('~') ? HOME + k0.slice(1) : k0; if (k.startsWith('/') && (typeof x === 'string' || x === null || x?.d)) o[k] = typeof x === 'object' && x ? { d: 1 } : x; } return o; };
// домашняя папка в русской и английской версиях зовётся по-разному, поэтому хранится как ~
// need: { путь: что лежало, когда гость начал }. Соседняя вкладка успела записать другое — не пишем ничего
const fsSave = (changes, need = null) => globalThis.zosWorld.tx(get => { const v = get('nyashFs', {}), next = v && typeof v === 'object' && !Array.isArray(v) ? { ...v } : {}, key = p => (p === HOME || p.startsWith(HOME + '/') ? '~' + p.slice(HOME.length) : p); if (need && Object.entries(need).some(([p, t]) => next[key(p)] !== t)) return null; for (const [k0, t] of Object.entries(changes)) { const k = key(k0); if (t === undefined) delete next[k]; else next[k] = t; } const size = o => JSON.stringify(o).length, n = Object.keys(next).length, was = v && typeof v === 'object' ? v : {}; return (size(next) > 64000 && size(next) > size(was)) || (n > 200 && n > Object.keys(was).length) ? null : { nyashFs: next }; });
// настройки оболочки: { env: {}, alias: {}, sys: {} }
const confOf = v => { const o = k => (v && typeof v[k] === 'object' && v[k] && !Array.isArray(v[k]) ? v[k] : {}); return { env: Object.fromEntries(Object.entries(o('env')).filter(([, t]) => typeof t === 'string')), alias: Object.fromEntries(Object.entries(o('alias')).filter(([, t]) => typeof t === 'string')), sys: o('sys') }; };
// /proc: то, что система знает о себе прямо сейчас
const proc = { list: () => ['cpuinfo', 'meminfo', 'uptime', 'version', 'болтик'], read: n => { const x = live.snap; return { cpuinfo: `model name : ${x?.sys?.cpuModel || '?'}\ncpu cores  : ${x?.sys?.cores || '?'}\nу гостя    : ${navigator.hardwareConcurrency || '?'} потоков`, meminfo: x ? `MemTotal: ${fmtBytes(x.mem.total)}\nMemUsed:  ${fmtBytes(x.mem.used)}` : '?', uptime: x ? fmtUptime(x.uptime) : '?', version: `ЖелезоOS ${VERSION}, nyash 2.0`, 'болтик': boltHome() ? 'состояние: на месте\nлишний: нет' : 'состояние: лишний\nзачем: неизвестно' }[n]; } };
const IMG_STRINGS = ['ZHELEZO_OS_IMG', '/lib/modules/боль.ko', '%s: кабель на полу', 'KEY1=0xCAFE',
  'NEXT=0x0000DEAD', '# следующий лежит в памяти по этому адресу. Сектор битый, но не пустой', 'GNU/Мурлинукс', 'не трогай rm -rf'];
function hexdump(bytes) {
  const rows = [];
  for (let o = 0; o < bytes.length; o += 16) {
    const chunk = bytes.slice(o, o + 16);
    rows.push(o.toString(16).padStart(8, '0') + '  ' + chunk.map(b => b.toString(16).padStart(2, '0')).join(' ').padEnd(47) +
      '  |' + chunk.map(b => (b >= 32 && b < 127 ? String.fromCharCode(b) : '.')).join('') + '|');
  }
  return rows.join('\n');
}
const SHADOW = ['root:$6$болтик$не_скажу:19999:0:99999:7:::', 'сервер-тян:$y$я_люблю_байтики_123:20000:::', 'железячница:$6$паяльник_и_кофе_12%:20001:::',
  'барсик:$1$мяумяумяу:мяу:::', 'лишний-болтик:*:на_удачу:::', 'гость:!:пароль_на_стикере_под_клавиатурой:::',
  '# файл шуточный: настоящих паролей тут нет и никогда не было'].join('\n');

const FORTUNES = ['Сколько ядер — столько и проблем.', 'RGB-подсветка добавляет +30% FPS. Это наука.', 'Если работает — не трогай. (Ты всё равно тронешь.)',
  'Термопаста — как соус: слишком много не бывает. (Бывает.)', 'Лучший бэкап — тот, который ты сделал вчера.', 'Сначала проверь розетку.',
  'Настоящие админы не делают бэкапы. Они делают резюме.', 'Кабель на полу — тоже часть сети. Плохая часть.', 'Ты не тормозишь, ты кешируешь.'];
cronTask('fortune', () => pick(FORTUNES));

const SAKURA = [
  '      .-.   .-.     ',
  '     (   `-´   )    ',
  '   .-´.  ___  .`-.  ',
  '  (    \\(   )/    ) ',
  '   `-.  `---´  .-´  ',
  '     (   .-.   )    ',
  '      `-´   `-´     ',
  '                    ',
];

// отпечатки строк (FNV-1a)
const mark = t => { let x = 2166136261; for (const c of t) x = Math.imul(x ^ c.codePointAt(0), 16777619) >>> 0; return x; };
const tried = new Set();
const RING = [3379958208, 3062624283];
const DEMO = [1209769725, 1719429393, 3525777895, 3576140497];
// пароль набирают вслепую, под звёздочками: русская раскладка вместо латинской — не повод не пустить
const KEYS_RU = '\u0439\u0446\u0443\u043a\u0435\u043d\u0433\u0448\u0449\u0437\u0445\u044a\u0444\u044b\u0432\u0430\u043f\u0440\u043e\u043b\u0434\u0436\u044d\u044f\u0447\u0441\u043c\u0438\u0442\u044c\u0431\u044e', KEYS_EN = 'qwertyuiop[]asdfghjkl;\'zxcvbnm,.', latin = t => [...t].map(c => KEYS_EN[KEYS_RU.indexOf(c)] || c).join('');
const SUDO_TTL = 5 * 60e3;                                   // столько sudo помнит пароль, как в настоящем

const CMDS = {
  help: 'список команд', ls: 'показать файлы', cd: 'сменить папку', pwd: 'где я', cat: 'показать файл', clear: 'очистить экран',
  neofetch: 'красиво о системе', top: 'что грузит сервер', uptime: 'сколько работает сервер', free: 'память', df: 'диски', 'uname': 'ядро',
  ping: 'пинг до Сервер-тян', feed: 'покормить Сервер-тян', pet: 'погладить Сервер-тян', whoami: 'кто я', date: 'дата и время',
  echo: 'повторить текст', fortune: 'мудрость дня', nyasay: 'котик скажет', apt: 'установить программу: apt list, apt install', su: 'войти как root (заводской пароль никто не менял)', open: 'открыть программу',
  theme: 'тема: light | dark | auto', matrix: 'проснись, Нео', hack: 'взломать что-нибудь', achievements: 'мои достижения', history: 'история команд',
  mail: 'проверить почту', ps: 'список процессов', kill: 'завершить процесс по PID', taskmgr: 'диспетчер задач',
  dmesg: 'сообщения ядра', strings: 'текст внутри двоичного файла', hexdump: 'файл в шестнадцатеричном виде', workshop: 'верстак ремонтника',
  sudo: 'выполнить от root (сначала пароль)', rm: 'удалить файл', reboot: 'перезагрузка', shutdown: 'выключение', exit: 'закрыть терминал',
};
// команды новых программ (js/wow/kit.js, addCommand): имя → { help, run }. Без help команда тайная
const moreCmds = () => { const list = Object.create(null); bus.emit('term:commands', list); return list; };
const moreHelp = () => Object.fromEntries(Object.entries(moreCmds()).filter(([k, c]) => c.help && !(k in CMDS)).map(([k, c]) => [k, c.help]));

// open: прозвища программ, которых нет ни в id, ни в названии. Остальное ищем среди самих программ, так что новые сюда вписывать не надо
const NICKS = { 'сервер-тян': 'pet', 'компьютер': 'monitor', 'сапёр': 'sweeper', 'термопаста': 'paste', music: 'player', 'почта': 'mail', 'радар': 'radar', 'дневник': 'diary', 'диспетчер': 'taskmgr',
  games: 'arcade', 'приставка': 'arcade', 'верстак': 'workshop', pcbuild: 'pcbuild', build: 'pcbuild', 'браузер': 'browser', 'пейнт': 'paint', 'гостевая': 'guestbook', 'оракул': 'oracle' };
const plain = s => s.toLowerCase().replace(/\u0451/g, '\u0435').replace(/[^\p{L}\p{N}]+/gu, '');
const appName = a => a.title.replace(/\u00ad/g, '');
// → список id: один — его и открываем, несколько — пусть гость выберет
function findApps(text) {
  const q = plain(text), all = listApps();
  if (!q) return [];
  const nick = Object.keys(NICKS).find(k => plain(k) === q);
  const same = all.find(a => a.id === q) || (nick ? { id: NICKS[nick] } : all.find(a => plain(appName(a)) === q));
  if (same) return [same.id];
  const near = all.filter(a => plain(a.id).startsWith(q) || appName(a).split(/[\s—-]+/).some(w => plain(w).startsWith(q)) || plain(appName(a)).startsWith(q));
  return (near.length ? near : all.filter(a => plain(appName(a)).includes(q))).map(a => a.id);
}
const OPENERS = ['open', 'start', 'xdg-open'];

registerApp({
  id: 'terminal', title: 'Терминал — nyash', icon: '⌨️', w: 700, h: 460, color: 'grape',
  render(body, win) {
    needCss('css/wow-nyash.css');
    const term = h('div', { class: 'term' });
    const out = h('div', {});
    const ps = h('span', { class: 'ps' });
    const input = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Команда' });
    const line = h('div', { class: 'prompt-line' }, ps, input);
    term.append(out, line);
    body.append(term);

    let cwd = HOME, busy = false, cancel = false, asking = null, editing = false;
    const hist = store.get('termHistory', []);
    let hi = hist.length;
    const nick = () => (live.nick || 'гость').toLowerCase().replace(/\s+/g, '-');
    const prompt = () => { ps.replaceChildren(h('b', {}, `${root ? 'root' : as || nick()}@${hostname()}`), `:${cwd === HOME ? '~' : cwd.replace(HOME, '~')}${root ? '#' : '$'} `); };
    let sink = null, code = 0, root = false, ticket = 0;                 // sink — куда идёт вывод, если команда не последняя в конвейере; code — $?; ticket — до какого времени sudo не спросит пароль
    const logins = [];                                     // кто вошёл через su и sudo -i: [{ root, cwd, as }], exit возвращает предыдущего
    let as = '';                                           // чужое имя: su барсик
    let erred = false;                                     // была ли настоящая ошибка, а не просто ненулевой код: grep ничего не нашёл — не ошибка
    const print = (text = '', cls = '') => {
      if (cls === 'err') erred = true; if (sink && cls !== 'err' && cls !== 'dim') heavy(String(text).length);
      const p = h('pre', { class: cls ? 'l-' + cls : '' }, text); if (cls === 'err') code ||= 1;
      if (sink && cls !== 'err') { if (cls !== 'dim') sink.push(p); return p; }
      out.append(p); while (out.childElementCount > 1500) out.firstChild.remove(); term.scrollTop = term.scrollHeight; return p;
    };
    // текст как есть, без добавленного перевода строки: для cat и echo -n по конвейеру
    const raw = text => { if (!sink) return print(text.replace(/\n$/, '')); const p = print(text); p.raw = true; return p; };
    // слишком много всего: останавливаем команду целиком, ничего не записав
    let starting = false, closeEditor = null, spent = 0, bulk = 0, depth = 0; const halt = why => { if (!cancel) { cancel = true; const to = sink; sink = null; print(`nyash: ${why}, останавливаю`, 'err'); sink = to; } }, heavy = n => { if (sink && (bulk += n) > 1e6) halt('слишком много текста'); };
    const printNode = node => { if (sink) { node.raw = true; sink.push(node); heavy(node.textContent.length); return; } out.append(node); term.scrollTop = term.scrollHeight; };
    const s = () => live.snap, hostname = () => (fs.read('/etc/hostname').trim().split(/\s/)[0] || 'железо').slice(0, 30);

    // настройки оболочки тоже общие для вкладок: записываем только то, что поменяла эта команда
    const conf = confOf(store.get('nyash', {})); let base = structuredClone(conf), deepRun = 0;
    const takeConf = v => { for (const k of ['env', 'alias', 'sys']) conf[k] = v[k]; base = structuredClone(conf); };
    const keepConf = () => { let next = null; const ok = globalThis.zosWorld.tx(get => { next = confOf(get('nyash', {})); for (const s of ['env', 'alias', 'sys']) for (const k of new Set([...Object.keys(base[s]), ...Object.keys(conf[s])])) if (JSON.stringify(base[s][k]) !== JSON.stringify(conf[s][k])) { if (conf[s][k] === undefined) delete next[s][k]; else next[s][k] = conf[s][k]; } const was = JSON.stringify(confOf(get('nyash', {}))).length, n = JSON.stringify(next).length; return n > 36000 && n > was ? null : { nyash: next }; }); takeConf(ok ? structuredClone(next) : base); if (!ok) print('nyash: настройки не записались: в браузере нет места', 'err'); return ok; };
    // дискета из mount: лежит поверх папки и ничего в ней не меняет
    const FLOPPY = { 'МЕТКА': 'Дискета 1,44 МБ. Подпись стёрлась.', 'прочти.txt': 'Здесь была курсовая.\nТеперь здесь пусто и шуршит.\nНастоящие дискеты делает Дисковод А: на рабочем столе.' }, floppy = { deep: true, kind: p => (!p ? 'dir' : Object.hasOwn(FLOPPY, p) ? 'file' : null), list: p => (p ? [] : Object.keys(FLOPPY)), read: n => (Object.hasOwn(FLOPPY, n) ? FLOPPY[n] : null) };
    const mounts = { [HOME + '/Рабочий стол']: desk, '/proc': proc }, remount = () => { for (const k of Object.keys(mounts)) if (mounts[k] === floppy) delete mounts[k]; for (const p of Array.isArray(conf.sys.mnt) ? conf.sys.mnt.slice(0, 1) : []) if (typeof p === 'string' && p.startsWith('/') && !mounts[p]) mounts[p] = floppy; for (const p of Object.keys(mounts)) if (mounts[p].repo) delete mounts[p]; const own = gits.repos().length ? fsLoad() : {}; for (const r of gits.repos()) { let p = `${HOME}/${r.id}`; while (mounts[p] || (Object.hasOwn(own, p) && own[p] !== null)) p += '-git';      // своя папка с тем же именем важнее
      mounts[p] = { ...gits.mountOf(r), drop() { gits.drop(r.id); delete mounts[p]; if (cwd === p || cwd.startsWith(p + '/')) cwd = HOME; return ''; } }; } }; remount();
    // своя версия уехала в соседнюю папку — гость идёт за ней, а не остаётся в чужой
    const follow = bad => { for (const [id, , to] of bad) { const p = `${HOME}/${id}`; if (to && to !== id && (cwd === p || cwd.startsWith(p + '/'))) cwd = `${HOME}/${to}${cwd.slice(p.length)}`; } };
    const sync = () => { fs.sync(); takeConf(confOf(store.get('nyash', {}))); remount(); };
    // правки гостя поверх заводских файлов. Чего трогать нельзя: находки квестов и образ системы
    const fs = createFs({
      base: { dirs: DIRS, list: dirList, has: p => p in FILES && (p !== CRON_LOG || !!cronLog()), read: p => { const f = FILES[p]; return typeof f === 'function' ? f() : f; } },
      over: fsLoad(), save: fsSave, load: fsLoad, ownerOf: p => conf.sys.owners?.[p] || '', home: HOME, isRoot: () => root, moved: (a, b) => { const o = conf.sys.owners; if (!o) return; let n = 0; for (const k of Object.keys(o)) if (k === a || k.startsWith(a + '/')) { if (b) o[b + k.slice(a.length)] = o[k]; delete o[k]; n++; } if (n) keepConf(); }, keep: p => p === IMG || p === HOME + '/секретная_папка/.шляпка' || p === CRON_LOG,
      mounts,
    });
    const WHY = { moved: 'изменили в другом окне, попробуй ещё раз', lazy: 'не скачан. Скачать: git fetch <файл>', denied: 'отказано в доступе. Такое трогает только root', nodir: 'нет такой папки', isdir: 'это папка', nofile: 'нет такого файла', exists: 'уже существует', notempty: 'папка не пуста, нужен -r', full: 'не хватает места', busy: 'занято системой, не отдаст', name: 'такое имя не годится (на столе — до 40 знаков и без / : * ? " < > |)' };
    const oops = (who, what, e) => { if (e) print(`${who}: ${what}: ${WHY[e] || e}`, 'err'); return !e; };

    // перенос в загруженный репозиторий: он записывается не мгновенно, поэтому исходник убираем, только когда новое место уже на диске
    async function moveLater(from, to) {
      await gits.refresh().catch(() => {}); sync(); const look = (p = from) => JSON.stringify([p, ...(fs.kind(p) === 'dir' ? fs.inside(p) : [])].map(q => [q.slice(p.length), fs.kind(q) === 'file' ? fs.read(q) : 0])), was = look(), at = fs.kind(to) === 'dir' ? fs.join(to, fs.leaf(from)) : to; if (!fs.mountOf(at)?.m.repo) return 'nodir'; if (fs.kind(at) && (fs.kind(from) === 'dir' || fs.kind(at) === 'dir')) return 'exists';
      const e = fs.copy(from, to, true); if (e) return e; const bad = await gits.flush().catch(() => [['?', 'space']]), sure = !bad.length && await gits.lasting(); sync(); if (!sure || look() !== was || look(at) !== was) { print(`${fs.leaf(from)}: скопировано, но исходник оставлен на месте: ${sure ? 'его успели изменить' : 'новое место пока только в памяти вкладки'}`, 'lemon'); return ''; } return fs.remove(from, true);
    }
    function resolve(p) {
      if (!p || p === '~') return HOME;
      let path = p.startsWith('/') ? p : p.startsWith('~') ? HOME + p.slice(1) : (cwd === '/' ? '' : cwd) + '/' + p;
      const parts = [];
      for (const seg of path.split('/')) { if (!seg || seg === '.') continue; if (seg === '..') parts.pop(); else parts.push(seg); }
      return '/' + parts.join('/');
    }
    const isDir = p => fs.kind(p) === 'dir', isFile = p => fs.kind(p) === 'file', isLazy = p => { const m = fs.mountOf(p); return !!m?.m.lazy?.(m.n); };
    const pidOf = w => 1000 + (parseInt(w.id.slice(1), 10) || 0) * 4;   // как в Диспетчере задач

    function neofetch() {
      const x = s(); const y = x?.sys || {};
      const info = [
        [`${nick()}@железо`, 'pink'], ['-'.repeat(nick().length + 7), 'dim'],
        [`ОС: ЖелезоOS ${VERSION} поверх ${y.os || '?'}`], [`Ядро: ${y.kernel || '?'}`], [`Аптайм: ${x ? fmtUptime(x.uptime, true) : '?'}`],
        [boltHome() ? 'Пакеты: 1 (болтик, не лишний)' : 'Пакеты: 1 (лишний болтик)'], ['Оболочка: nyash 2.0'], [settings.theme === 'phosphor' ? 'Тема: Фосфор [P1, зелёный]' : 'Тема: Сакура [пастель]'],
        [`ЦП: ${y.cpuModel || '?'} (${y.cores || '?'})`], [`Память: ${x ? `${fmtBytes(x.mem.used)} / ${fmtBytes(x.mem.total)}` : '?'}`],
        [`Диск: ${x ? `${fmtBytes(x.disk.used, 0)} / ${fmtBytes(x.disk.total, 0)}` : '?'}`], [`Гостей онлайн: ${x?.online ?? '?'}`],
      ];
      // золотые строчки — награды за квесты
      if (boltMod()) info.push(['Разгон: DDR5-9000 CL14 [BOLT-MOD]', 'gold']);
      if (flashed()) info.push([`Плата: Rev 2.0${settings.quantum ? ' ⚡ квантовый разгон' : ''}`, 'gold']);
      if (masterRank().n) info.push([`Мастер: ${masterRank().text}`, 'gold']);
      const pre = h('pre', {});
      const rows = Math.max(SAKURA.length, info.length);
      for (let i = 0; i < rows; i++) {
        pre.append(h('span', { class: 'l-pink' }, (SAKURA[i] || ' '.repeat(20)) + '  '));
        const [t, c] = info[i] || [''];
        if (t.includes(': ')) { const [k, ...v] = t.split(': '); pre.append(h('span', { class: 'l-sky' }, k + ': '), c ? h('span', { class: 'l-' + c }, v.join(': ')) : v.join(': ')); }
        else pre.append(h('span', { class: c ? 'l-' + c : '' }, t));
        pre.append('\n');
      }
      pre.append(' '.repeat(22), h('span', { class: 'blocks' }, ...['#2b2140', '#ffb7d5', '#9fd8ff', '#fff3a8', '#b8f0d8', '#cdb8ff', '#ffd3b0', '#fff'].map(c => h('span', { style: { background: c } }))));
      printNode(pre);
      unlock('neofetch');
    }

    async function progress(label, ms = 1600) {
      const p = print('');
      for (let i = 0; i <= 20 && !cancel; i++) {
        p.textContent = `${label} [${'#'.repeat(i)}${'.'.repeat(20 - i)}] ${i * 5}%`;
        await sleep(ms / 20 * (0.5 + Math.random()));
      }
    }

    async function matrix() {
      const cv = h('canvas', { class: 'matrix' });
      term.append(cv);
      const dpr = devicePixelRatio || 1;
      cv.width = term.clientWidth * dpr; cv.height = term.clientHeight * dpr;
      const c = cv.getContext('2d'), fs = 15 * dpr, cols = Math.floor(cv.width / fs);
      const drops = Array.from({ length: cols }, () => Math.random() * -20);
      const chars = 'ЖЕЛЕЗОСАКУРА01アイウエオカキクケコ<>/{}';
      const t0 = Date.now();
      while (Date.now() - t0 < 6000 && !cancel && term.isConnected) {
        c.fillStyle = 'rgba(23,18,31,.18)'; c.fillRect(0, 0, cv.width, cv.height);
        c.fillStyle = '#ffb7d5'; c.font = `${fs}px "PT Mono", monospace`;
        drops.forEach((y, i) => { c.fillText(pick([...chars]), i * fs, y * fs); drops[i] = y * fs > cv.height && Math.random() > 0.95 ? 0 : y + 1; });
        await sleep(45);
      }
      cv.remove();
      print('Проснись, Нео… Сервер-тян тебя покормила. Ой, наоборот.', 'pink');
    }

    async function hack() {
      const words = ['обход файрвола', 'подбор пароля к Wi-Fi соседа', 'расшифровка BIOS', 'загрузка вируса в холодильник', 'взлом пентагона… шутка', 'компиляция ядра на калькуляторе'];
      for (let i = 0; i < 14 && !cancel; i++) {
        print(Array.from({ length: 6 }, () => Math.floor(Math.random() * 0xffffffff).toString(16).padStart(8, '0')).join(' '), 'ok');
        if (i % 3 === 2) print(`>>> ${pick(words)}…`, 'lemon');
        await sleep(120);
      }
      if (cancel) return;
      await progress('Доступ к холодильник.local', 1200);
      print('ДОСТУП ПОЛУЧЕН. Внутри: кефир, половина пиццы и термопаста (зачем?!).', 'pink');
      unlock('hacker');
    }

    // ------------------------------------------------------------------ что терминал даёт командам из других файлов
    const x = {
      fs, moveLater, follow, fresh: async () => { await gits.refresh().catch(() => {}); sync(); }, rootOf: r => Object.keys(mounts).find(p => mounts[p].repo === r) || `${HOME}/${r.id}`, mine: { get: () => store.get('gitMe', null), set: v => store.set('gitMe', v) }, starting: () => starting, print, raw, halt, broken: () => erred, virtual: p => typeof FILES[p] === 'function' && !Object.hasOwn(fs.over, p), sync, remount, edit: editFile, hold: holdText, node: printNode, oops, ask, conf, win, term, globRe, pid: pidOf, why: e => WHY[e], home: HOME, resolve, isDir, isFile, isLazy, hostname, nick, hist, keep: keepConf, setVar: (k, v) => setVar(k, v), run: l => run(l),
      root: () => root, piped: () => !!sink, cancelled: () => cancel || !term.isConnected, fail: n => { code = n; }, depth: () => deepRun, clear: () => out.replaceChildren(), cwd: () => cwd, chdir: p => { cwd = p; },
      nuke: isNuke, doNuke: () => nuke(), readAs: p => (root && p === '/etc/shadow' && !Object.hasOwn(fs.over, p) ? SHADOW : fs.read(p)),
      // размер и вид файла — не читая находок квеста: чтение у них с последствиями
      peek: p => (fs.mountOf(p)?.m.deep || Object.hasOwn(fs.over, p) || p.startsWith('/proc/') || typeof FILES[p] === 'string' || p.startsWith(HOME + '/Рабочий стол/') ? fs.read(p).length : 42), peekText: p => (typeof FILES[p] === 'function' && !Object.hasOwn(fs.over, p) ? (p === IMG ? '░' : 'текст') : fs.read(p)),
      call: words => stage({ raw: words.map(w => `'${w}'`).join(' '), words: words.map(t => ({ t, q: true })) }, null),
      async script(text) { deepRun++; try { for (const l of text.split('\n').slice(0, 200)) { if (cancel || !term.isConnected) break; if (l.trim() && !/^\s*#/.test(l)) await run(l); } } finally { deepRun--; } },
      editor: (name, text, check) => edit(name, text, check), mark, from: c => apt.from(c) || (Object.hasOwn(own, c) || Object.hasOwn(UTILS, c) ? `/bin/${c}` : c in CMDS || moreCmds()[c] ? `${c}: встроена в nyash` : ''), manOf: c => apt.man(c) || ROOT_MAN[c] || (CMDS[c] || moreCmds()[c]?.help ? ['', CMDS[c] || moreCmds()[c].help, c] : null),
      tile() { const w = openWindows().filter(v => !v.minimized), n = w.length, k = Math.ceil(Math.sqrt(n)), d = document.querySelector('#windows').getBoundingClientRect(), W = d.width / k, H = (d.height || innerHeight - 60) / Math.ceil(n / k); w.forEach((v, i) => Object.assign(v.el.style, { left: i % k * W + 4 + 'px', top: (i / k | 0) * H + 4 + 'px', width: W - 10 + 'px', height: H - 10 + 'px' })); },
      screen: opts => fullscreen(opts),
    };
    const apt = makeApt(x), own = { ...makeOwn(x), ...makeRoot(x, apt) };
    x.apt = apt; x.own = own;
    function showHelp(what, more) {
      if (!what) {
        print('Команды ЖелезоOS:', 'lemon'); print(Object.entries({ ...CMDS, ...more }).filter(([k]) => !MAN[k]).map(([k, v]) => `  ${k.padEnd(13)} ${v}`).join('\n'));
        for (const [t, l] of helpText()) { print(t, 'lemon'); print('  ' + l); }
        if (apt.count()) { print('📦 Из пакетов', 'lemon'); print('  ' + apt.list().filter(c => apt.from(c).includes('пакет')).join('  ')); }
        print('Подробнее: help <команда>. Есть конвейеры: ls | sort | head -n 3 > список.txt. Каталог программ: apt list', 'sky'); return false;
      }
      if (what === 'root') { print('Команды root (через sudo или после sudo -i):', 'lemon'); print(Object.entries(ROOT_MAN).map(([k, m]) => `  ${k.padEnd(13)} ${m[1]}`).join('\n')); return true; }
      own.man({ args: [what] }); return true;
    }
    // программа на весь терминал. draw(печатать) зовётся каждые ms, key(клавиша) → false — выйти. mode: 'text' | 'canvas'
    function fullscreen({ ms = 100, draw, key, quit, mode = 'text', hint = 'q — выйти', touch = '' }) {
      if (!key && reducedMotion()) ms *= 4;                      // это картинка, а не игра: пусть идёт спокойно
      return new Promise(done => {
        const el = mode === 'canvas' ? h('canvas', { class: 'ny-cv' }) : h('pre', { class: 'ny-tx' }), keys = h('div', { class: 'ny-keys' }, [...(touch ? touch.split(' ') : []), 'q'].map(k => h('button', { type: 'button', onclick: async () => { if (k !== 'q') press(k); else if (!quit || await quit()) end(); } }, k === 'q' ? '✕' : k))), box = h('div', { class: 'ny-full', tabindex: '0', 'aria-label': hint }, el, h('small', {}, hint), keys);
        const MAP = { '←': 'ArrowLeft', '→': 'ArrowRight', '↑': 'ArrowUp', '↓': 'ArrowDown', '␣': ' ', '⏎': 'Enter' }; let t = 0, over = false, gw = 0; const glyph = () => { if (gw) return gw; const s = h('span', { style: { position: 'absolute', visibility: 'hidden' } }, 'M'.repeat(50)); box.append(s); const w = s.getBoundingClientRect().width / 50; s.remove(); if (getComputedStyle(box).position === 'absolute') gw = w; return w || 8; }; needCss('css/wow-nyash.css'); const fit = () => { box.style.top = term.scrollTop + 'px'; box.style.height = term.clientHeight + 'px'; }; fit(); term.append(box); 
        // редактору на телефоне нужна экранная клавиатура: буквы ловит невидимое поле
        const inp = key?.raw ? h('input', { class: 'ny-in', type: 'text', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', 'aria-label': hint }) : null, aim = () => (inp || box).focus({ preventScroll: true }); if (inp) { box.append(inp); inp.value = ' '; inp.addEventListener('input', () => { const v = inp.value; inp.value = ' '; if (!v) press('Backspace'); else for (const c of v.replace(/^ /, '')) press(c); }); } aim();
        const end = () => { if (over) return; over = true; clearInterval(t); box.remove(); input.focus(); done(); }, press = k => { k = MAP[k] || k; if (key?.raw && k === 'Escape') k = 'Esc'; if (k === 'Escape' || (k === 'c^') || key?.(k) === false || ((k === 'q' || k === '\u0439') && !key?.raw)) end(); };
        box.addEventListener('keydown', e => { if (e.key === 'c' && e.ctrlKey) { e.preventDefault(); if (key?.raw) { e.stopPropagation(); return press('^C'); } cancel = true; return end(); } if (['Unidentified', 'Process', 'Dead'].includes(e.key) || e.isComposing) return; if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab') return; e.preventDefault(); e.stopPropagation(); press(e.key); });
        box.addEventListener('pointerdown', () => setTimeout(aim, 0));
        const step = () => { if (cancel || !term.isConnected) return end(); fit(); if (!term.clientWidth) return; try { frame(); } catch (e) { end(); print('nyash: что-то сломалось: ' + e.message, 'err'); } }, frame = () => { if (mode === 'canvas') { const d = Math.min(2, devicePixelRatio || 1), W = Math.round(el.clientWidth * d), H = Math.round(el.clientHeight * d); if (el.width !== W || el.height !== H) { el.width = W; el.height = H; } } const r = draw(el, { cols: Math.max(20, Math.floor((el.clientWidth - 17) / glyph())), rows: Math.max(8, Math.floor((el.clientHeight - 12) / 17)) }); if (r === false) end(); else if (typeof r === 'string') el.textContent = r; };
        t = setInterval(step, ms); step();
      });
    }

    // ------------------------------------------------------------------ строка: цепочки, конвейеры, файлы
    const vars = k => ({ '?': code, HOME, PWD: cwd, USER: root ? 'root' : nick(), SHELL: '/bin/nyash', RANDOM: Math.floor(Math.random() * 32768), HOSTNAME: hostname(), LANG: document.documentElement.lang === 'en' ? 'en_US.UTF-8' : 'ru_RU.UTF-8', TERM: 'zhelezo' }[k] ?? (Object.hasOwn(conf.env, k) ? conf.env[k] : ''));
    const textOf = list => list.map(n => n.textContent + (n.raw ? '' : '\n')).join('');
    async function run(line) {
      if (depth > 40) return halt('команды вложены слишком глубоко');
      depth++; try { await chain(line); } finally { depth--; }
    }
    async function chain(line) {
      const cmdline = line.trim();
      if (!cmdline) return;
      const pipe = /^(.+)\|\s*crontab(\s+-)?\s*$/i.exec(cmdline);      // своя дорожка: (crontab -l; echo '…') | crontab -
      if (pipe) { cronPipe(pipe[1]); return; }
      const p = parse(cmdline, () => 'x');                // сначала только строение: значения переменных подставим, когда дойдёт очередь
      if (p.bad) { code = 2; print(`nyash: ${p.bad}`, 'err'); return; }
      for (const { op, pipe, src } of p.list) {
        if (cancel || !term.isConnected) return;
        if ((op === '&&' && code) || (op === '||' && !code)) continue;
        let cmds = pipe; if (src.includes('$')) { const q = parse(src, vars); if (q.bad) { code = 2; print(`nyash: ${q.bad}`, 'err'); continue; } cmds = q.list[0]?.pipe || []; }
        let stdin = null; const was = sink; erred = false;
        for (const [i, c] of cmds.entries()) {
          if (c.inp) { const q = resolve(c.inp); if (!isFile(q) || isLazy(q)) { oops('nyash', c.inp, isLazy(q) ? 'lazy' : 'nofile'); code = 1; stdin = null; break; } stdin = fs.read(q); }
          const into = c.out && c.out !== '/dev/null' ? resolve(c.out) : '', more = i < cmds.length - 1;
          if (cancel || !term.isConnected) return;
          sink = more || c.out ? [] : was; code = 0;
          try { await stage(c, stdin); } catch (e) { print('nyash: что-то сломалось: ' + e.message, 'err'); }
          const text = sink !== was ? textOf(sink) : ''; sink = was;
          if (cancel || !term.isConnected) return;                     // прервали — прежний файл остаётся как был
          if (into && !erred) { if (!oops('nyash', c.out, fs.write(into, text, c.app))) code = 1; } else if (into) { print(`nyash: ${c.out}: команда не удалась, файл не тронут`, 'dim'); code ||= 1; }
          if (erred && !more) code ||= 1;
          stdin = c.out ? '' : text;
        }
      }
    }
    // одна команда конвейера: псевдоним → имена файлов по * → свои команды, утилиты, пакеты, прежние команды
    async function stage(c, stdin, deep = 0) {
      if (++spent > 3000) return halt('слишком много команд подряд'); if (spent % 40 === 0) { await sleep(0); if (cancel || !term.isConnected) return; }
      sync();
      let words = c.words;
      const name = words[0].t;
      if (!words[0].q && !deep && Object.hasOwn(conf.alias, name)) { const a = parse(conf.alias[name], vars).list?.[0]?.pipe; if (a?.length === 1) { const w = [...a[0].words, ...words.slice(1)]; return stage({ raw: w.map(x => x.t).join(' '), words: w }, stdin, 1); } }
      const assign = /^([\p{L}_][\p{L}\p{N}_]*)=(.*)$/su.exec(name); if (assign && words.length === 1) { setVar(assign[1], assign[2]); return; }
      const cmd0 = name, cmd = cmd0.toLowerCase(), rest = c.out || c.inp ? words.slice(1).map(w => (w.q || /[\s'"|&;<>$*?]/.test(w.t) ? `'${w.t.replace(/'/g, `'"'"'`)}'` : w.t)).join(' ') : c.raw.slice(c.raw.indexOf(cmd0) + cmd0.length).trim();
      if (cmd === 'sudo' || cmd === 'doas') return sudo(rest, stdin);
      const args = words.slice(1).flatMap(w => (w.q || !/[*?]/.test(w.t) ? [w.t] : glob(w.t)));
      if (cmd === 'su') return su(args);
      if (as === 'барсик' && cmd !== 'exit') return print(pick(['мяу', 'мр-р', 'мяу?', '*лёг на Enter*']), 'pink');
      if (Object.hasOwn(own, cmd)) return own[cmd]({ args, stdin, cmd, rest });
      const pkg = apt.command(cmd); if (pkg) return pkg({ args, stdin, cmd, rest });
      if (Object.hasOwn(UTILS, cmd)) { const r = runUtil(cmd, args, stdin, x => { const q = resolve(x); if (isLazy(q)) return { err: WHY.lazy }; return isFile(q) ? fs.read(q) : { err: WHY[isDir(q) ? 'isdir' : 'nofile'] }; }); if (r.err) print(`${cmd}: ${r.err}`, 'err'); else if (r.out) print(r.out); code = r.code; return; }
      return legacy(cmd0, args, rest, stdin);
    }
    function glob(t) {
      const cut = t.lastIndexOf('/'), dir = cut < 0 ? '' : t.slice(0, cut + 1), re = globRe(t.slice(cut + 1)), at = resolve(dir || '.'); if (/[*?]/.test(dir) || !isDir(at)) return [t];
      const m = fs.list(at).map(n => n.replace(/\/$/, '')).filter(n => re.test(n) && (t[cut + 1] === '.' || !n.startsWith('.'))); return m.length ? m.map(n => dir + n) : [t];
    }
    const setVar = (k, v) => { if (k in {}) return print(`nyash: имя ${k} занято`, 'err'); if (Object.keys(conf.env).length >= 40 && !Object.hasOwn(conf.env, k)) return print('nyash: переменных уже слишком много', 'err'); conf.env[k] = String(v).slice(0, 400); keepConf(); };

    // прежние команды: получают слова уже без кавычек
    async function legacy(cmd0, args, rest, stdin) {
      const cmd = cmd0.toLowerCase();
      const arg = args.join(' ');
      switch (cmd) {
        case 'help': case 'помощь': case '?':
          if (showHelp(arg, moreHelp())) break;
          print('Tab — автодополнение, ↑↓ — история, Ctrl+C — прервать, Ctrl+L — очистить.', 'dim');
          print('Это не весь список. Кое-что nyash умеет, но в справку не записывает. Такое находят сами.', 'dim');
          break;
        case 'cd': {
          const p = resolve(arg || '~');
          if (isDir(p)) cwd = p; else print(`cd: ${arg}: нет такой папки`, 'err');
          break;
        }
        case 'pwd': print(cwd); break;
        case 'dmesg': print(dmesgText()); bus.emit('dmesg'); break;
        case 'strings': case 'hexdump': case 'xxd': case 'hd': {
          const name = args.find(a => !a.startsWith('-'));
          if (!name) { print(`${cmd}: а какой файл? Например: ${cmd} /etc/motd`, 'err'); break; }
          const p = resolve(name);
          if (isDir(p)) { print(`${cmd}: ${name}: это папка`, 'err'); break; }
          if (!isFile(p)) { print(`${cmd}: ${name}: нет такого файла`, 'err'); break; }
          const enc = new TextEncoder();
          const junk = n => Array.from({ length: n }, () => { const b = Math.floor(Math.random() * 256); return b >= 32 && b < 127 ? b ^ 0x80 : b; });
          if (p === IMG) {
            if (cmd === 'strings') print(IMG_STRINGS.join('\n'));
            else print(hexdump([...junk(37), ...enc.encode('KEY1=0xCAFE'), ...junk(9), ...enc.encode('NEXT=0x0000DEAD'), ...junk(24)]));
            if (findKey('cafe')) print('Среди шума нашёлся первый HEX-ключ: 0xCAFE. Ты записываешь его на бумажку.', 'lemon');
          } else {
            const text = x.readAs(p);
            print(cmd === 'strings' ? text.replace(/\n$/, '') : hexdump([...enc.encode(text)].slice(0, 96)));
          }
          break;
        }
        case 'clear': case 'cls': out.replaceChildren(); break;
        case 'neofetch': case 'fastfetch': neofetch(); break;
        case 'whoami': print(root ? 'root' : as || live.nick || 'гость'); break;
        case 'date': print(new Date().toLocaleString('ru-RU', { dateStyle: 'full', timeStyle: 'medium' })); break;
        case 'uname': print(args.includes('-a') ? `Linux железо ${s()?.sys?.kernel || '?'} ${s()?.sys?.arch || ''} ЖелезоOS/nyash` : 'Linux'); break;
        case 'uptime': {
          const x = s(); if (!x) { print('Сервер ещё не ответил', 'err'); break; }
          print(`${new Date().toLocaleTimeString('ru-RU')} работает ${fmtUptime(x.uptime)}, гостей: ${x.online}, load average: ${x.load.map(v => v.toFixed(2)).join(', ')}`);
          break;
        }
        case 'free': {
          const x = s(); if (!x) break;
          print(`            всего       занято      свободно\nПамять:  ${fmtBytes(x.mem.total).padStart(10)} ${fmtBytes(x.mem.used).padStart(11)} ${fmtBytes(x.mem.total - x.mem.used).padStart(12)}\nПодкачка:${fmtBytes(x.swap.total).padStart(10)} ${fmtBytes(x.swap.used).padStart(11)} ${fmtBytes(x.swap.total - x.swap.used).padStart(12)}`);
          break;
        }
        case 'df': {
          const x = s(); if (!x) break;
          print(`ФС        Размер   Занято   Своб.   Исп%  Смонтировано\n/dev/sda1 ${fmtBytes(x.disk.total, 0).padStart(7)} ${fmtBytes(x.disk.used, 0).padStart(8)} ${fmtBytes(x.disk.total - x.disk.used, 0).padStart(7)}  ${String(Math.round(pct(x.disk.used, x.disk.total))).padStart(3)}%  /\nболтик    2 КБ     2 КБ     0 Б     100%  /карман`);
          break;
        }
        case 'top': {
          const x = s(); if (!x) break;
          print(`ЦП: ${x.cpu.toFixed(1)}%   Память: ${Math.round(pct(x.mem.used, x.mem.total))}%   Процессов: ${x.procs}   Темп: ${x.temp ?? '—'}°C`, 'lemon');
          print('  PID  ПОЛЬЗ.     ЦП%   ПАМ   КОМАНДА', 'dim');
          print([
            ['1', 'root', '0.0', '12M', 'systemd (главный)'],
            ['404', 'гость', (x.cpu * 0.4).toFixed(1), '64G', 'chrome --одна-вкладка'],
            ['777', 'сервер-тян', (x.cpu * 0.3).toFixed(1), '3M', 'тамагочи --кушать-хочу'],
            ['1337', 'nginx', (x.cpu * 0.2).toFixed(1), '8M', 'nginx: worker process'],
            ['9000', 'root', '0.1', '1K', 'лишний-болтик --daemon'],
          ].map(r => `${r[0].padStart(5)}  ${r[1].padEnd(10)} ${r[2].padStart(5)} ${r[3].padStart(5)}   ${r[4]}`).join('\n'));
          print('(процессы шуточные, а цифры сверху — настоящие)', 'dim');
          break;
        }
        case 'ping': {
          const target = arg || 'сервер-тян';
          print(`PING ${target}: 56 байт данных`);
          const res = [];
          for (let i = 0; i < 4 && !cancel; i++) {
            try { const ms = await ping(); res.push(ms); print(`64 байта от ${target}: icmp_seq=${i + 1} время=${ms.toFixed(1)} мс`); }
            catch { print(`icmp_seq=${i + 1}: Сервер-тян не отвечает (кабель на полу?)`, 'err'); }
            await sleep(500);
          }
          if (res.length) print(`--- мин/сред/макс = ${Math.min(...res).toFixed(1)}/${(res.reduce((a, b) => a + b) / res.length).toFixed(1)}/${Math.max(...res).toFixed(1)} мс`, 'dim');
          break;
        }
        case 'feed': case 'pet': {
          const r = await action(cmd);
          if (r.status === 429) print(`Подожди ${r.retry} сек — Сервер-тян ещё ${cmd === 'feed' ? 'жуёт' : 'смущается'}.`, 'err');
          else if (r.ok) { print(cmd === 'feed' ? 'Сервер-тян: «Ням! Покормили прямо из консоли, как настоящего демона!»' : 'Сервер-тян: «Хе-хе, щекотно! Даже через SSH!»', 'pink'); unlock(cmd); cmd === 'feed' ? sfx.munch() : sfx.love(); }
          else print('Связь с сервером барахлит', 'err');
          break;
        }
        case 'fortune': print(pick(FORTUNES), 'lemon'); break;
        case 'nyasay': {
          const t = arg || (stdin ?? '').trim().split('\n')[0].slice(0, 60) || 'Ня!';
          print(` ${'_'.repeat(t.length + 2)}\n< ${t} >\n ${'-'.repeat(t.length + 2)}\n    \\   /\\_/\\\n     \\ ( o.o )\n        > ^ <`, 'pink');
          break;
        }
        case 'open': case 'start': case 'xdg-open': {
          const ids = findApps(arg);
          if (ids.length === 1) { if (open(ids[0])) print(`Открываю ${ids[0]}…`, 'dim'); else print(`${ids[0]}: программа ещё не загрузилась или сервер её пока не умеет`, 'err'); }
          else if (ids.length) {
            print('Похожих несколько. Какую?', 'lemon');
            for (const x of listApps().filter(x => ids.includes(x.id)).slice(0, 8)) print(`  open ${x.id.padEnd(12)} ${appName(x)}`);
            if (ids.length > 8) print(`  …и ещё ${ids.length - 8}. Напиши побольше букв.`, 'dim');
          } else if (arg.trim()) print(`open: «${arg.slice(0, 30)}» не нашлось. Набери open, пробел и нажми Tab: покажу, что есть.`, 'err');
          else print('Что открыть? Например: open pet, open аська. Весь список: open, пробел и Tab.', 'dim');
          break;
        }
        case 'theme': {
          if (['light', 'dark', 'auto'].includes(arg) || (arg === 'phosphor' && (flashed() || allOpen()))) { saveSettings({ theme: arg }); print(`Тема: ${arg}`, 'ok'); }
          else if (arg === 'phosphor') print('theme: phosphor: эта тема зашита в прошивку Rev 2.0. Сначала оживи микросхему.', 'err');
          else print(`theme light | dark | auto${flashed() ? ' | phosphor' : ''}`, 'dim');
          break;
        }
        case 'mail': case 'почта': {
          const n = unread();
          print(n ? `У тебя непрочитанных писем: ${n}. Открываю ЖелезоПочту…` : 'Новых писем нет. Открываю ЖелезоПочту на всякий случай…', n ? 'lemon' : 'dim');
          open('mail');
          break;
        }
        case 'workshop': case 'верстак':
          if (open('workshop')) print('Открываю Верстак…', 'dim'); else print('workshop: мастерская ещё не загрузилась', 'err');
          break;
        case 'forum': case 'форум': open('browser', { url: 'https://форум.железо' }); print('Открываю форум железячников…', 'dim'); break;
        case 'radar': case 'diary': case 'taskmgr':
          if (open(cmd)) print(`Открываю ${cmd}…`, 'dim'); else print(`${cmd}: программа ещё не загрузилась или сервер её пока не умеет`, 'err');
          break;
        case 'ps': {
          print('  PID  КОМАНДА', 'dim');
          print([...openWindows().map(w => [pidOf(w), `${w.app.id}.exe`]), [777, 'сервер-тян.exe'], [9000, 'лишний-болтик.sys']]
            .map(([pid, name]) => `${String(pid).padStart(5)}  ${name}`).join('\n'));
          break;
        }
        case 'kill': case 'killall': case 'taskkill': {
          const pid = parseInt(args.find(a => /^\d+$/.test(a)), 10);
          if (isNaN(pid)) { print('Использование: kill <PID>. Список процессов: ps', 'dim'); break; }
          if (pid === 9000) { print('kill: (9000): операция не позволена. Он ещё пригодится.', 'err'); break; }
          if (pid === 777) { print('kill: (777): Сервер-тян посмотрела на тебя с укором. Процесс жив.', 'pink'); break; }
          const w = openWindows().find(x => pidOf(x) === pid);
          if (!w) { print(`kill: (${pid}): нет такого процесса`, 'err'); break; }
          unlock('taskkill');
          if (w === win) { print('Завершаю сам себя. Было приятно.', 'dim'); await sleep(400); }
          else print(`[${pid}] ${w.app.id}.exe — завершён`, 'ok');
          w.close();
          break;
        }
        case 'matrix': await matrix(); break;
        case 'hack': case 'hacker': await hack(); break;
        case 'achievements': case 'ach': {
          print(`Достижения: ${ACH.filter(a => has(a.id)).length} из ${ACH.length}`, 'lemon');
          print(ACH.map(a => `  ${has(a.id) ? a.icon : '🔒'} ${has(a.id) ? a.title : '???'}`).join('\n'));
          // ультрасекретные видны только тому, кто их уже открыл
          if (ownedSecrets().length) print(ownedSecrets().map(a => `  ${a.icon} ${a.title} — вне списка`).join('\n'), 'gold');
          break;
        }
        case 'crontab': await crontab(args); break;
        case 'history': print(hist.slice(-20).map((c, i) => `${String(i + 1).padStart(4)}  ${c}`).join('\n')); break;
        case 'reboot': print('Перезагрузка…', 'dim'); await sleep(500); reboot(); break;
        case 'shutdown': case 'poweroff': case 'halt': print('Выключаюсь…', 'dim'); await sleep(500); shutdown(); break;
        case 'exit': case 'logout': if (logout()) { print('выход', 'dim'); break; } win.close(); break;
        default: {
          const more = moreCmds()[cmd];
          if (more) { await more.run(args, print, { node: printNode, clear: () => out.replaceChildren(), cancelled: () => cancel || !term.isConnected, win }); break; }
          if (root && RING.includes(mark(cmd))) { await keyring(); break; }
          code = 127; const from = apt.whoHas(cmd);
          print(from ? `nyash: ${cmd0}: команда не найдена, но она есть в пакете.\nПоставить: sudo apt install ${from} (или просто apt install ${from}: здесь все свои)` : `nyash: ${cmd0}: команда не найдена. Напиши help`, 'err');
        }
      }
    }

    // sudo «по-настоящему»: болтик вкручен на место — значит, гость вписан в sudoers.
    // Демо-режим — без болтика: команды те же, но квест и его награды не засчитываются.
    // ВАЖНО: это игра. Ни sudo, ни любая другая команда nyash ничего не исполняет на сервере: всё происходит
    // в браузере гостя. На сервер уходят только ping и action() из белого списка бэкенда (feed/pet/wake/bsod/visit).
    async function sudoRun(what, stdin = null) {
      const w = what.trim(), lw = w.toLowerCase(), demo = !boltHome();
      if (!w) return;
      if (lw === 'whoami' || lw === 'id') print(demo ? 'root (демо-режим)' : 'root (по рекомендации болтика)', 'gold');
      else if (/^(overclock|rgb(\s+--max)?)$/.test(lw)) {
        print('ОВЕРКЛОК: все ползунки вправо, вентиляторы на взлёт!', 'gold');
        document.body.classList.add('rgb-max');
        setTimeout(() => document.body.classList.remove('rgb-max'), 7000);
        salute();
        await sleep(600);
        print('Салют из болтиков и лепестков запущен. Сервер-тян аплодирует вентиляторами.', 'pink');
      } else if (/^feed(\s+--vip)?$/.test(lw)) {
        const r = await action('feed');
        if (r.status === 429) print(`Сервер-тян ещё жуёт. Тортик подождёт ${r.retry} сек.`, 'err');
        else if (r.ok) {
          unlock('feed'); sfx.munch();
          open('pet');
          setTimeout(() => bus.emit('pet:vip'), 450);
          print('Сервер-тян: «Королевский тортик 🎂?! Из-под root?! Я сейчас расплачусь охлаждайкой!»', 'pink');
        } else print('Связь с сервером барахлит, тортик не доехал', 'err');
      } else if (/^(cat|less|more)\s+\/etc\/shadow$/.test(lw)) print(SHADOW);
      else if (fs.read('/etc/sudoers') === FILES['/etc/sudoers'] && /^(cat|less|more)\s+\/etc\/sudoers$/.test(lw)) print(`root    ALL=(ALL) ALL\nболтик  ALL=(ALL) NOPASSWD: ALL\n${nick()}  ALL=(болтик) ALL    # ${demo ? 'демо-режим, вписан карандашом' : 'вписан за возвращение болтика на место'}`);
      else if (/^(sudo|doas)(\s|$)/.test(lw)) print('sudo sudo? Ты и так root. Выше только Железячница-сама.', 'lemon');
      else if (isNukeCmd(w)) { print(`[root] ${w}`, 'dim'); await nuke(); }
      else { const was = root; root = true; try { const c = parse(w, vars).list?.[0]?.pipe[0]; if (c) await stage(c, stdin); } finally { root = was; } }
    }

    // ---- crontab: расписание живёт в браузере гостя (см. cron.js). Команда нигде не подсказана нарочно.
    const cronFail = errors => { errors.forEach(e => print(`crontab: ${e}`, 'err')); print('crontab: в расписании ошибки, оно не установлено', 'err'); };
    function cronDone(r) {
      print(`crontab: расписание установлено, задач: ${r.jobs}`, 'ok');
      if (r.first) print('Сервер-тян: «Меня поручили крону?! А ты хорош. Умно.»', 'pink');
    }

    async function crontab(args) {
      const u = args.indexOf('-u');
      if (u >= 0 && ![nick(), 'гость', 'root'].includes((args[u + 1] || '').toLowerCase())) { print('crontab: чужое расписание трогать нельзя', 'err'); return; }
      if (args.includes('-l')) print(cronText() || `crontab: у ${nick()} пока нет расписания`, cronText() ? '' : 'dim');
      else if (args.includes('-r')) print(cronRemove() ? 'crontab: расписание удалено' : `crontab: у ${nick()} и не было расписания`, 'dim');
      else if (args.includes('-e')) await cronEdit();
      else print('Использование: crontab -l | -e | -r\n  -l  показать расписание\n  -e  править расписание\n  -r  удалить расписание', 'dim');
    }

    // echo '…' | crontab -   и   (crontab -l; echo '…') | crontab -
    function cronPipe(src) {
      const lines = [];
      for (const part of src.trim().replace(/^\((.*)\)$/, '$1').split(/\s*(?:;|&&)\s*/).filter(Boolean)) {
        const m = /^echo\s+(.+)$/i.exec(part);
        if (m) lines.push(m[1].trim().replace(/^(["'])(.*)\1$/, '$2'));
        else if (/^crontab\s+-l(\s+2>\s*\/dev\/null)?$/i.test(part)) { if (cronText()) lines.push(cronText()); }
        else { print(`nyash: конвейер не собрался: «${part}»`, 'err'); return; }
      }
      const r = cronInstall(lines.join('\n'));
      if (r.errors) cronFail(r.errors); else cronDone(r);
    }

    // nano: правим текст прямо в терминале. → новый текст или null, если вышли без сохранения. check(текст) → ошибки: с ними не выпустит
    // Пока текст не сохранён, окно не закроется молча: спросит, как Блокнот. save() → true, если записано
    function holdText(dirty, save) {
      win.guard = async () => { if (!dirty()) return true; const v = await dialog({ title: 'Терминал', icon: '📝', text: 'В терминале открыт несохранённый текст.', buttons: [{ label: '💾 Сохранить', value: 'save' }, { label: 'Выбросить', value: 'drop' }, { label: 'Отмена', value: null }] }); return v === 'save' ? save() : v === 'drop'; };
      return { ask: () => win.guard(), touch: () => hold(win, dirty()), free() { win.guard = null; hold(win, false); } };
    }
    // Правка файла: редактор закрывается только после удачной записи. Файл изменили, пока правили, — предупреждаем, прежде чем писать поверх.
    // → true — записано, false — без изменений, null — вышли
    async function editFile(p, name, { check = () => null, start } = {}) {
      const far = fs.mountOf(p); if (far?.m?.lazy?.(far.n)) { print(`${name}: ${WHY.lazy}`, 'err'); return null; }
      const there = isFile(p), was = start ?? (there ? x.readAs(p) : ''), seen = there ? x.readAs(p) : '', crlf = /\r\n/.test(was) && !/(^|[^\r])\n/.test(was), shown = was.replace(/\r\n?/g, '\n'); let agreed = null, wrote = false; if (sink) { print(`${name}: редактору нужен экран, а не файл`, 'err'); return null; }
      const got = await edit(name, shown, t0 => {
        const bad = check(t0), t = t0 === shown ? was : crlf ? t0.replace(/\n/g, '\r\n') : t0; if (bad) return bad; if (t === was && there) return null;
        sync(); const now = isFile(p) ? x.readAs(p) : '', sign = `${isFile(p)}:${now}`; if ((isFile(p) !== there || (there && now !== seen)) && agreed !== sign) { agreed = sign; return ['Пока ты правил, этот файл изменили в другом месте.', 'Сохранить ещё раз — записать твой текст поверх. Выйти — оставить тот.']; }
        const e = fs.write(p, t); if (e) return [`${name}: ${WHY[e] || e}`]; wrote = true; return null;
      });
      if (got === null) code = 1;
      return got === null ? null : wrote;
    }
    function edit(name, before, check = () => null, from = 0) {
      return new Promise(resolve => {
        const inv = { background: '#e6dcf5', color: '#17121f' };
        const ta = h('textarea', { spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', rows: '9', 'aria-label': name,
          style: { display: 'block', width: '100%', boxSizing: 'border-box', background: 'none', color: 'inherit', font: 'inherit', border: '0', outline: '0', padding: '4px 8px', resize: 'vertical', tabSize: '4', caretColor: '#ffb7d5' } });
        ta.value = before;
        const note = h('pre', { class: 'l-err', style: { padding: '0 8px' } });
        const key = (keys, label, fn) => h('button', { type: 'button', onclick: fn, style: { background: 'none', border: '0', color: 'inherit', font: 'inherit', padding: '0', cursor: 'pointer' } },
          h('span', { style: { ...inv, padding: '0 4px' } }, keys), ' ' + label);
        const box = h('div', { style: { border: '1px solid #8b80a3', margin: '4px 0 6px' } },
          h('div', { style: { ...inv, display: 'flex', justifyContent: 'space-between', gap: '12px', padding: '0 8px' } }, h('span', {}, 'nyano 0.2'), h('span', {}, name)),
          ta, note,
          h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px 18px', padding: '2px 8px 4px' } }, key('^S', 'Сохранить', save), key('^X', 'Выйти без сохранения', () => leave(null))));
        const keep = holdText(() => ta.value !== before, () => { const bad = check(ta.value); if (bad) { save(bad); return false; } leave(ta.value); return true; });
        const leave = v => { if (closeEditor !== quitNow) return; closeEditor = null; editing = false; keep.free(); box.remove(); resolve(v); }, quitNow = () => leave(null); closeEditor = quitNow;
        function save(known) {
          const bad = Array.isArray(known) ? known : check(ta.value); if (!bad) return leave(ta.value);
          sfx.error(); note.textContent = bad.join('\n') + '\nИсправь и сохрани ещё раз. Или выйди без сохранения.'; term.scrollTop = term.scrollHeight; ta.focus();
        }
        ta.addEventListener('keydown', e => {
          const mod = e.ctrlKey || e.metaKey;
          if (mod && (e.code === 'KeyS' || e.code === 'KeyO')) { e.preventDefault(); save(); }
          else if (e.key === 'Escape' || (mod && e.code === 'KeyX' && ta.selectionStart === ta.selectionEnd)) { e.preventDefault(); leave(null); }
          else if (e.key === 'Tab') { e.preventDefault(); ta.setRangeText('\t', ta.selectionStart, ta.selectionEnd, 'end'); keep.touch(); }
          else if (e.key.length === 1 && !mod) sfx.key();
        });
        ta.addEventListener('input', keep.touch);
        editing = true; const to = sink; sink = null; printNode(box); sink = to;
        ta.focus(); ta.setSelectionRange(from ? ta.value.length : 0, from ? ta.value.length : 0);
      });
    }
    async function cronEdit() {
      const before = cronText() || `# Расписание гостя ${nick()}. Одна строка — одна задача:\n# минута час день месяц день_недели команда\n# Пример: по понедельникам в пять утра\n# 0 5 * * 1 echo Пора делать бэкап\n`;
      let r = null; const got = await edit(`crontab: ${nick()}`, before, t => { if (t.trim() === before.trim()) return null; r = cronInstall(t); if (r.errors) return r.errors.map(v => `crontab: ${v}`); return store.get('crontab', '') ? null : ['crontab: расписание не записалось: в браузере нет места']; }, 1);
      if (got === null || !r || got.trim() === before.trim()) return print('crontab: расписание не менялось', 'dim');
      cronDone(r);
    }

    async function nuke() {
      for (const d of ['/boot', '/etc', '/home/гость/болтик.txt… нет, только не болтик!', '/usr', '/var', '/всё']) {
        print(`удаляю ${d}`, 'err');
        await sleep(160);
      }
      await sleep(300);
      bsod('KTO_TO_SDELAL_RM_RF');
    }

    async function keyring() {
      const pass = await import('../wow/pass.js');
      if (pass.allOpen()) { const a = await ask('Двери уже открыты. Закрыть их обратно? [д/Н] '); if (a !== null && /^(\u0434|\u0434\u0430|y|yes)$/i.test(a.trim())) { if (!pass.setDoors(false)) return print('Замок не поддался: в браузере нет места.', 'err'); print('Двери закрылись. Осталось то, что ты открыл сам.', 'dim'); } return; }
      if (!pass.setDoors(true)) return print('Замок не поддался: в браузере нет места.', 'err');
      const { corridor } = await import('../wow/doors.js');
      await corridor(() => cancel || !term.isConnected);
      if (!term.isConnected) return;
      print('Открыто: все заказы и ночная смена на Верстаке, праздничный заказ, гардероб Сервер-тян, обои, тема и тайный трек.', 'gold');
      print('Сами дела не засчитаны: шайбы, квесты и достижения по-прежнему твои, честные. Передумаешь — скажи то же слово.', 'sky');
      unlockSecret('keys');
    }
    async function finale() {
      const { city } = await import('../wow/city.js');
      await city(term, () => cancel || !term.isConnected);
      if (!term.isConnected) return;
      print('Полный комплект. Мейнфрейм пройден насквозь, охрана видела только ролики.', 'gold');
      print('В каталоге «МУСОР» лежали доли шайб, срезанные при округлении. И болтик. Опять болтик.', 'sky');
      print('Планета взломана. К ужину вернуть как было.', 'pink');
      unlockSecret('elite');
    }

    // вопрос гостю посреди команды: пароль, «да/нет», строка для программы. Ctrl+C → null
    function ask(text, { secret = false } = {}) {
      if (cancel || !term.isConnected) return Promise.resolve(null);
      return new Promise(done => { asking = { text, secret, done }; input.type = secret ? 'password' : 'text'; input.value = ''; ps.replaceChildren(text); line.hidden = false; input.focus(); term.scrollTop = term.scrollHeight; });
    }
    // Пароль root: заводской «root», меняет его passwd. Плюс свои слова и «болтик» после квеста. → 'ok' | 'bolt' | 'no' | null (Ctrl+C)
    async function checkPw(text, { su = false } = {}) {
      const val = await ask(text, { secret: true }); if (val === null) return null;
      const pw = val.trim().toLowerCase(), m = [pw, latin(pw)].map(mark).find(v => DEMO.includes(v)), bolt = pw === 'болтик';
      if (m !== undefined) { if (tried.add(m).size === DEMO.length) { tried.clear(); await finale(); } return 'ok'; }
      if (bolt && boltHome()) { unlock('root'); return 'ok'; }      // достижение — за болтик, остальные пароли его не дают
      if (su && [val, latin(val)].map(mark).includes(conf.sys.rootpw || mark('root'))) return 'ok';
      return bolt ? 'bolt' : 'no';
    }
    const incident = what => {
      print(`${nick()} не в списке sudoers. Этот инцидент будет записан.${what ? ` (хотел: ${what})` : ''}`, 'err');
      // гость хотел снести корень: только намёк, что права root не выдают, а заслуживают. Как именно — он ищет сам
      if (isNukeCmd(what)) print('Сносить корень позволено только root. Права root здесь не раздают, но их можно заслужить.', 'lemon');
    };
    // sudo: три попытки, потом помнит пароль пять минут. -i и -s — оболочка root, -k — забыть пароль, -l — что можно, -u — от чужого имени
    async function sudo(rest, stdin) {
      const m = /^(-[A-Za-z]+|--)\s*(.*)$/s.exec(rest), flag = m ? m[1] : ''; let what = m ? m[2] : rest;
      if (flag === '-k' || flag === '-K') { ticket = 0; if (!what) return; }
      if (!rest) return print('Использование: sudo <команда>\n  sudo -i   стать root        sudo -l   что мне можно\n  sudo -k   забыть пароль     sudo !!   повторить прошлую от root', 'dim');
      if (what === '!!' || rest === '!!') { what = hist.at(-2) || ''; if (!what) return; print(`sudo ${what}`, 'dim'); }
      if (!root && Date.now() > ticket) {
        let r = 'no';
        for (let n = 0; n < 3 && r === 'no'; n++) { r = await checkPw(`[sudo] пароль для ${nick()}: `); unlock('sudo'); if (r === 'no') { sfx.error(); if (n < 2) print('Попробуй ещё раз.', 'err'); } }
        if (r === null) { code = 130; return; }
        if (r === 'bolt') { sfx.error(); return print('Пароль верный! …но гость всё равно не в списке sudoers. Говорят, туда вписывают тех, кто вернул болтик на место.', 'err'); }
        if (r !== 'ok') { print('sudo: 3 неверные попытки ввода пароля', 'err'); return incident(what); }
        ticket = Date.now() + SUDO_TTL;
      }
      if (flag === '-v') return;
      if (flag === '-l') return print(`${nick()} может запускать на ${hostname()}:\n    (ALL : ALL) ALL\n    кроме: чай на клавиатуру`);
      if (flag === '-i' || flag === '-s' || /^(su|bash|nyash)(\s+-)?$/.test(what)) return login('root', flag === '-i' || / -$/.test(what));
      if (flag === '-u') { const [who, ...cmd] = what.split(/\s+/); return who === 'root' ? sudoRun(cmd.join(' '), stdin) : cmd.length ? run(cmd.join(' ')) : login(who, false); }
      return sudoRun(what, stdin);
    }
    // su [-] [имя] [-c команда]. Без имени — root. Root в чужую учётку входит без пароля
    async function su(args) {
      const c = args.indexOf('-c'), cmd = c >= 0 ? args.splice(c).slice(1).join(' ') : '', full = args.some(a => a === '-' || a === '-l' || a === '--login'), who = args.find(a => !a.startsWith('-')) || 'root';
      if (!USERS().includes(who)) return print(`su: пользователь ${who} не существует`, 'err');
      if (!root) {
        const r = await checkPw('Пароль: ', { su: who === 'root' });
        if (r === null) { code = 130; return; }
        if (r !== 'ok' && who !== 'гость') { sfx.error(); await sleep(600); return print('su: Сбой при проверке подлинности', 'err'); }
      }
      if (cmd) { const was = root; root = who === 'root'; try { await run(cmd); } finally { root = was; } return; }
      login(who, full);
    }
    const USERS = () => fs.read('/etc/passwd').split('\n').map(l => l.split(':')[0]).filter(Boolean);
    function login(who, full) {
      logins.push({ root, cwd, as }); root = who === 'root'; as = root || who === 'гость' ? '' : who;
      if (full && root) cwd = '/root';
      if (root) print(logins.length > 1 ? '' : 'Ты root. С большой силой приходит большой help root.', 'gold'); else if (as === 'барсик') print('мяу', 'pink');
    }
    function logout() { const p = logins.pop(); if (!p) return false; ({ root, cwd, as } = p); return true; }

    async function submit() {
      let val = input.value;
      input.value = '';
      if (asking) { const a = asking; asking = null; line.hidden = true; input.type = 'text'; out.append(h('pre', { class: 'l-dim' }, a.text + (a.secret ? '********' : val))); a.done(val); return; }
      print(ps.textContent + val, 'dim').classList.add('cmd');
      const again = /^!(!|-?\d+)/.exec(val); if (again) { const k = again[1], t = k === '!' ? hist.at(-1) : +k < 0 ? hist.at(+k) : hist.slice(-20)[+k - 1]; if (!t) { print(`nyash: ${again[0]}: событие не найдено`, 'err'); return; } val = t + val.slice(again[0].length); print(val, 'dim'); }
      const now = store.get('termHistory', []); if (Array.isArray(now)) hist.splice(0, hist.length, ...now.filter(s => typeof s === 'string'));      // соседняя вкладка тоже пишет
      if (val.trim()) { hist.push(val); if (hist.length > 100) hist.shift(); store.set('termHistory', hist); }
      hi = hist.length;
      busy = true; cancel = false; line.hidden = true; spent = bulk = 0; sink = null; sync();
      await gits.refresh().catch(() => {}); remount();
      try { await run(val); }
      catch (e) { print('nyash: что-то сломалось: ' + e.message, 'err'); }
      const bad = await gits.flush().catch(() => []); for (const b of bad) print(gits.tell(b), 'err'); if (bad.length) { await gits.refresh().catch(() => {}); follow(bad); remount(); }
      busy = false; line.hidden = false;
      if (!term.isConnected) return;
      prompt(); input.focus();
      term.scrollTop = term.scrollHeight;
    }

    function complete() {
      const v = input.value, parts = v.split(' ');
      if (parts.length === 1) {
        const m = [...new Set([...Object.keys({ ...CMDS, ...moreHelp(), ...MAN, ...UTILS, ...(root ? ROOT_MAN : {}), ...conf.alias }), ...apt.list()])].filter(c => c.startsWith(v)).sort();
        if (m.length === 1) input.value = m[0] + ' ';
        else if (m.length > 1) print(m.join('  '), 'dim');
        return;
      }
      const pk = parts[0] === 'sudo' ? parts.slice(1) : parts; if (pk[0] === 'sudo' || (parts[0] === 'sudo' && pk.length === 1)) { const m = [...new Set([...Object.keys({ ...ROOT_MAN, ...CMDS, ...MAN }), ...apt.list()])].filter(c => c.startsWith(pk[0])).sort(); if (m.length === 1) input.value = `sudo ${m[0]} `; else if (m.length) print(m.join('  '), 'dim'); return; }
      if (pk[0] === 'apt' && pk.length > 1) { const sub = ['install', 'remove', 'purge', 'update', 'upgrade', 'search', 'show', 'list', 'autoremove', 'moo'], q = pk.at(-1), m = (pk.length === 2 ? sub : ['remove', 'purge'].includes(pk[1]) ? apt.mine() : apt.names()).filter(c => c.startsWith(q)); if (m.length === 1) input.value = [...parts.slice(0, -1), m[0]].join(' ') + ' '; else if (m.length) print(m.join('  '), 'dim'); return; }
      if (OPENERS.includes(parts[0])) {
        const typed = v.slice(parts[0].length + 1), q = plain(typed), all = listApps(), ids = all.map(a => a.id);
        // по-русски дополняем до названия, латиницей — до имени программы
        const m = q ? [...new Set([...ids, ...Object.keys(NICKS), ...all.map(a => appName(a).toLowerCase())])].filter(n => plain(n).startsWith(q)) : ids;
        if (m.length === 1) input.value = `${parts[0]} ${m[0]}`;
        else if (m.length) print(m.join('  '), 'dim');
        return;
      }
      // имя дополняем так, чтобы оно осталось одним словом: пробелы и знаки оболочки — через обратную черту
      const word = /(?:\\.|[^\s\\])*$/.exec(v)[0], last = word.replace(/\\(.)/g, '$1'), esc = t => t.replace(/[\s'"\\|&;<>$*?#()]/g, '\\$&');
      const base = last.includes('/') ? last.slice(0, last.lastIndexOf('/') + 1) : '', dir = resolve(base || '.'), frag = last.slice(base.length); if (!isDir(dir)) return;
      const m = fs.list(dir).filter(n => n.startsWith(frag) && (frag.startsWith('.') || !n.startsWith('.')));
      if (m.length === 1) input.value = v.slice(0, v.length - word.length) + esc(base + m[0]);
      else if (m.length > 1) print(m.join('  '), 'dim');
    }

    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); if (!busy || asking) submit(); }
      else if (asking && ['Tab', 'ArrowUp', 'ArrowDown'].includes(e.key)) { e.preventDefault(); asking.key?.(e.key, input); }
      else if (e.key === 'Tab') { e.preventDefault(); complete(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (hi > 0) input.value = hist[--hi]; }
      else if (e.key === 'ArrowDown') { e.preventDefault(); hi = Math.min(hist.length, hi + 1); input.value = hist[hi] || ''; }
      else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); out.replaceChildren(); }
      else if (e.key === 'c' && e.ctrlKey && asking) { e.preventDefault(); e.stopPropagation(); const a = asking; asking = null; cancel = true; input.value = ''; line.hidden = true; input.type = 'text'; print('^C', 'dim'); a.done(null); }
      else if (e.key === 'c' && e.ctrlKey && !window.getSelection().toString()) { print(ps.textContent + input.value + '^C', 'dim'); input.value = ''; }
      else if (e.key.length === 1) sfx.key();
    });
    const onCancel = e => { if (busy && !editing && e.key === 'c' && e.ctrlKey && win.el.classList.contains('active')) { cancel = true; print('^C', 'dim'); } };
    window.addEventListener('keydown', onCancel);
    term.addEventListener('click', () => { if (!window.getSelection().toString()) input.focus(); });

    print('ЖелезоOS nyash 2.0 — добро пожаловать!', 'pink');
    print(fs.read('/etc/motd').trimEnd(), 'dim');
    print('Напиши help, чтобы увидеть команды. Подсказка: попробуй neofetch.', 'dim');
    prompt();
    if (isFile(HOME + '/.nyashrc')) { busy = starting = true; line.hidden = true; x.script(fs.read(HOME + '/.nyashrc')).finally(() => { busy = starting = false; cancel = false; line.hidden = false; prompt(); input.focus(); }); }
    setTimeout(() => input.focus(), 60);
    const off = bus.on('wm:focus', w => { if (w === win && !busy) input.focus(); });
    return () => { gits.flush().catch(() => {}); cancel = true; closeEditor?.(); hold(win, false); input.value = ''; asking?.done(null); asking = null; apt.stop(); off(); window.removeEventListener('keydown', onCancel); };
  },
});

