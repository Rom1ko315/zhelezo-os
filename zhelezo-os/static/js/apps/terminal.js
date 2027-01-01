// Терминал nyash: шуточная оболочка с настоящими данными сервера
import { registerApp, open, openWindows, listApps } from '../wm.js';
import { h, bus, fmtBytes, fmtUptime, pct, pick, sleep, settings, saveSettings, store } from '../util.js';
import { live, action, ping } from '../api.js';
import { sfx } from '../sound.js';
import { unlock, ACH, has } from '../achievements.js';
import { bsod, reboot, shutdown } from '../boot.js';
import { findPart } from '../quest.js';
import { unread } from '../mailbox.js';
import { VERSION, boltHome, boltMod, flashed, findKey, masterRank, salute } from '../os12.js';
import { cronText, cronInstall, cronRemove, cronLog, cronTask } from '../cron.js';
import { ownedSecrets, unlockSecret } from '../secret.js';

const HOME = '/home/гость';
const DIRS = {
  '/': ['boot/', 'etc/', 'home/', 'var/'],
  '/home': ['гость/'],
  [HOME]: ['readme.txt', 'болтик.txt', 'заметки_о_разгоне.txt', 'секретная_папка/'],
  [HOME + '/секретная_папка']: ['не_открывать.txt', '.шляпка'],
  '/etc': ['motd', 'железо.conf', 'shadow', 'sudoers'],
  '/var': ['log/'],
  '/var/log': ['nginx.log', 'dmesg'],
  '/boot': ['zhelezo-os.img'],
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
// «rm -rf /», «rm -fr /*», «rm -r -f --no-preserve-root /» — всё это одна и та же беда
function isNuke(argline) {
  const flags = argline.trim().split(/\s+/), target = flags.pop();
  return (target === '/' || target === '/*') && flags.length > 0 && flags.every(f => f.startsWith('-')) &&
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
const DEMO = [1209769725, 1719429393, 3525777895, 3576140497];

const CMDS = {
  help: 'список команд', ls: 'показать файлы', cd: 'сменить папку', pwd: 'где я', cat: 'показать файл', clear: 'очистить экран',
  neofetch: 'красиво о системе', top: 'что грузит сервер', uptime: 'сколько работает сервер', free: 'память', df: 'диски', 'uname': 'ядро',
  ping: 'пинг до Сервер-тян', feed: 'покормить Сервер-тян', pet: 'погладить Сервер-тян', whoami: 'кто я', date: 'дата и время',
  echo: 'повторить текст', fortune: 'мудрость дня', nyasay: 'котик скажет', apt: 'установить пакет', open: 'открыть программу',
  theme: 'тема: light | dark | auto', matrix: 'проснись, Нео', hack: 'взломать что-нибудь', achievements: 'мои достижения', history: 'история команд',
  mail: 'проверить почту', ps: 'список процессов', kill: 'завершить процесс по PID', taskmgr: 'диспетчер задач',
  dmesg: 'сообщения ядра', strings: 'текст внутри двоичного файла', hexdump: 'файл в шестнадцатеричном виде', workshop: 'верстак ремонтника',
  sudo: 'выполнить от root (удачи)', rm: 'удалить файл', reboot: 'перезагрузка', shutdown: 'выключение', exit: 'закрыть терминал',
};
// команды новых программ (js/wow/kit.js, addCommand): имя → { help, run }. Без help команда тайная
const moreCmds = () => { const list = Object.create(null); bus.emit('term:commands', list); return list; };
const moreHelp = () => Object.fromEntries(Object.entries(moreCmds()).filter(([k, c]) => c.help && !(k in CMDS)).map(([k, c]) => [k, c.help]));

// open: прозвища программ, которых нет ни в id, ни в названии. Остальное ищем среди самих программ, так что новые сюда вписывать не надо
const NICKS = { 'сервер-тян': 'pet', 'компьютер': 'monitor', 'сапёр': 'sweeper', 'термопаста': 'paste', music: 'player', 'почта': 'mail', 'радар': 'radar', 'дневник': 'diary', 'диспетчер': 'taskmgr',
  games: 'arcade', 'приставка': 'arcade', 'верстак': 'workshop', pcbuild: 'pcbuild', build: 'pcbuild', 'браузер': 'browser', 'пейнт': 'paint', 'гостевая': 'guestbook', 'оракул': 'oracle' };
const plain = s => s.toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, '');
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
    const term = h('div', { class: 'term' });
    const out = h('div', {});
    const ps = h('span', { class: 'ps' });
    const input = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Команда' });
    const line = h('div', { class: 'prompt-line' }, ps, input);
    term.append(out, line);
    body.append(term);

    let cwd = HOME, busy = false, cancel = false, pwMode = null, editing = false;
    const hist = store.get('termHistory', []);
    let hi = hist.length;
    const nick = () => (live.nick || 'гость').toLowerCase().replace(/\s+/g, '-');
    const prompt = () => { ps.replaceChildren(h('b', {}, `${nick()}@железо`), `:${cwd === HOME ? '~' : cwd.replace(HOME, '~')}$ `); };
    const print = (text = '', cls = '') => { const p = h('pre', { class: cls ? 'l-' + cls : '' }, text); out.append(p); term.scrollTop = term.scrollHeight; return p; };
    const printNode = node => { out.append(node); term.scrollTop = term.scrollHeight; };
    const s = () => live.snap;

    function resolve(p) {
      if (!p || p === '~') return HOME;
      let path = p.startsWith('/') ? p : p.startsWith('~') ? HOME + p.slice(1) : (cwd === '/' ? '' : cwd) + '/' + p;
      const parts = [];
      for (const seg of path.split('/')) { if (!seg || seg === '.') continue; if (seg === '..') parts.pop(); else parts.push(seg); }
      return '/' + parts.join('/');
    }
    const isDir = p => p in DIRS;
    const isFile = p => p in FILES && (p !== CRON_LOG || !!cronLog());
    const pidOf = w => 1000 + (parseInt(w.id.slice(1), 10) || 0) * 4;   // как в Диспетчере задач

    function neofetch() {
      const x = s(); const y = x?.sys || {};
      const info = [
        [`${nick()}@железо`, 'pink'], ['-'.repeat(nick().length + 7), 'dim'],
        [`ОС: ЖелезоOS ${VERSION} поверх ${y.os || '?'}`], [`Ядро: ${y.kernel || '?'}`], [`Аптайм: ${x ? fmtUptime(x.uptime, true) : '?'}`],
        [boltHome() ? 'Пакеты: 1 (болтик, не лишний)' : 'Пакеты: 1 (лишний болтик)'], ['Оболочка: nyash 0.9'], [settings.theme === 'phosphor' ? 'Тема: Фосфор [P1, зелёный]' : 'Тема: Сакура [пастель]'],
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

    async function run(raw) {
      const cmdline = raw.trim();
      if (!cmdline) return;
      // конвейер в nyash ровно один, и тот для своих: echo '…' | crontab -
      const pipe = /^(.+)\|\s*crontab(\s+-)?\s*$/i.exec(cmdline);
      if (pipe) { cronPipe(pipe[1]); return; }
      const [cmd0, ...args] = cmdline.split(/\s+/);
      const cmd = cmd0.toLowerCase();
      const arg = args.join(' ');
      switch (cmd) {
        case 'help': case 'помощь': case '?':
          print('Доступные команды:', 'lemon');
          print(Object.entries({ ...CMDS, ...moreHelp() }).map(([k, v]) => `  ${k.padEnd(13)} ${v}`).join('\n'));
          print('Tab — автодополнение, ↑↓ — история, Ctrl+C — прервать, Ctrl+L — очистить.', 'dim');
          print('Это не весь список. Кое-что nyash умеет, но в справку не записывает. Такое находят сами.', 'dim');
          break;
        case 'ls': case 'dir': {
          const p = resolve(args.find(a => !a.startsWith('-')) || '.');
          const all = args.some(a => /^-[a-z]*a/i.test(a));
          if (isDir(p)) print(dirList(p).filter(n => all || !n.startsWith('.')).join('   '), 'sky');
          else if (isFile(p)) print(p.split('/').pop());
          else print(`ls: нет такого: ${arg}`, 'err');
          break;
        }
        case 'cd': {
          const p = resolve(arg || '~');
          if (isDir(p)) cwd = p; else print(`cd: ${arg}: нет такой папки`, 'err');
          break;
        }
        case 'pwd': print(cwd); break;
        case 'cat': case 'less': case 'more': {
          if (!arg) { print('cat: а что показать-то?', 'err'); break; }
          const p = resolve(arg);
          if (isFile(p)) { const f = FILES[p]; print(typeof f === 'function' ? f() : f); }
          else if (isDir(p)) print(`cat: ${arg}: это папка`, 'err');
          else print(`cat: ${arg}: нет такого файла`, 'err');
          break;
        }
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
            const f = FILES[p], text = String(typeof f === 'function' ? f() : f);
            print(cmd === 'strings' ? text : hexdump([...enc.encode(text)].slice(0, 96)));
          }
          break;
        }
        case 'clear': case 'cls': out.replaceChildren(); break;
        case 'neofetch': case 'fastfetch': neofetch(); break;
        case 'whoami': print(live.nick || 'гость'); break;
        case 'date': print(new Date().toLocaleString('ru-RU', { dateStyle: 'full', timeStyle: 'medium' })); break;
        case 'echo': print(arg); break;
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
        case 'top': case 'htop': case 'btop': {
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
        case 'nyasay': case 'cowsay': {
          const t = arg || 'Ня!';
          print(` ${'_'.repeat(t.length + 2)}\n< ${t} >\n ${'-'.repeat(t.length + 2)}\n    \\   /\\_/\\\n     \\ ( o.o )\n        > ^ <`, 'pink');
          break;
        }
        case 'apt': case 'apt-get': case 'pacman': case 'brew': {
          const pkg = args[1] || args[0];
          if (!['install', '-S'].includes(args[0]) || !args[1]) { print(`Использование: ${cmd} install <пакет>. Например: ${cmd} install rgb`, 'dim'); break; }
          if (/кофе|coffee/i.test(pkg)) { print(`E: Пакет «${pkg}» не найден. Кофе закончился (12%).`, 'err'); break; }
          print(`Чтение списков пакетов… Готово`);
          await progress(`Скачивание ${pkg}`, 1400);
          if (cancel) break;
          if (pkg.toLowerCase() === 'rgb') { saveSettings({ rgb: !settings.rgb }); print(settings.rgb ? 'RGB установлен! +30% FPS. Это наука.' : 'RGB удалён. FPS упал. Грустно.', 'pink'); }
          else if (pkg.toLowerCase() === 'crt') { saveSettings({ crt: !settings.crt }); print('Готово. Теперь у тебя монитор 2003 года.', 'pink'); }
          else print(`Установлен ${pkg} (0 байт, ничего не делает, но приятно).`, 'ok');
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
          if (['light', 'dark', 'auto'].includes(arg) || (arg === 'phosphor' && flashed())) { saveSettings({ theme: arg }); print(`Тема: ${arg}`, 'ok'); }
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
        case 'matrix': case 'cmatrix': await matrix(); break;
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
        case 'sudo': case 'su': case 'doas': {
          // даже «sudo rm -rf /» сначала спрашивает пароль: что делать дальше, решает sudoRun
          pwMode = arg;
          input.type = 'password';
          ps.replaceChildren(`[sudo] пароль для ${nick()}: `);
          return 'pw';
        }
        case 'rm': {
          // корень сносит только root: гостю отказ, а настоящая беда живёт в sudoRun
          if (isNuke(arg)) { print('rm: невозможно удалить «/»: отказано в доступе. Корень трогает только root.', 'err'); break; }
          print(`rm: невозможно удалить «${arg || '?'}»: файл в режиме «оно само заработает»`, 'err');
          break;
        }
        case 'reboot': print('Перезагрузка…', 'dim'); await sleep(500); reboot(); break;
        case 'shutdown': case 'poweroff': case 'halt': print('Выключаюсь…', 'dim'); await sleep(500); shutdown(); break;
        case 'exit': case 'logout': win.close(); break;
        case 'vim': case 'vi': case 'nano': case 'emacs':
          print(cmd === 'vim' || cmd === 'vi' ? 'Ты вошёл в vim. Выйти отсюда нельзя. Шучу: просто закрой окно. Или нет.' : `${cmd}: редактор в отпуске. Попробуй «Блокнот» на рабочем столе.`, 'lemon');
          break;
        case 'make':
          print(arg.includes('coffee') || arg.includes('кофе') ? "make: *** Нет правила для цели «coffee». Кофе закончился (12%)." : "make: *** Не заданы цели. Как и в жизни.", 'err');
          break;
        case 'git': print(args[0] === 'push' ? 'Пушу в прод в пятницу вечером… Сервер-тян нервно сглотнула.' : 'git: всё закоммичено, кроме болтика.', 'lemon'); break;
        case 'python': case 'python3': case 'node': print(`${cmd}: интерпретатор есть только на настоящем сервере. Тут только nyash 🐱`, 'dim'); break;
        case 'ssh': print('ssh: к Сервер-тян нельзя по SSH, только по любви.', 'pink'); break;
        case 'sl': print('      ====        ________\n  _D _|  |_______/        \\__I_I_____===__\n   |(_)---  |   H\\________/ |   |        =|\n   /     |  |   H  |  |     |   |  чух-чух|', 'sky'); break;
        default: {
          const more = moreCmds()[cmd];
          if (more) { await more.run(args, print, { node: printNode, clear: () => out.replaceChildren(), cancelled: () => cancel || !term.isConnected, win }); break; }
          print(`nyash: ${cmd0}: команда не найдена. Напиши help`, 'err');
        }
      }
    }

    // sudo «по-настоящему»: болтик вкручен на место — значит, гость вписан в sudoers.
    // Демо-режим — без болтика: команды те же, но квест и его награды не засчитываются.
    // ВАЖНО: это игра. Ни sudo, ни любая другая команда nyash ничего не исполняет на сервере: всё происходит
    // в браузере гостя. На сервер уходят только ping и action() из белого списка бэкенда (feed/pet/wake/bsod/visit).
    async function sudoRun(what) {
      const w = what.trim(), lw = w.toLowerCase(), demo = !boltHome();
      if (!w || /^(-i|-s|su|bash|nyash)$/.test(lw)) {
        print(demo ? 'Ты root. Демо-режим: рекомендации болтика не понадобились.' : 'Ты root. Болтик за тебя поручился.', 'gold');
        print('Попробуй: sudo overclock · sudo rgb --max · sudo feed --vip · sudo cat /etc/shadow · sudo whoami', 'dim');
      } else if (lw === 'whoami' || lw === 'id') print(demo ? 'root (демо-режим)' : 'root (по рекомендации болтика)', 'gold');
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
      else if (/^(cat|less|more)\s+\/etc\/sudoers$/.test(lw)) print(`root    ALL=(ALL) ALL\nболтик  ALL=(ALL) NOPASSWD: ALL\n${nick()}  ALL=(болтик) ALL    # ${demo ? 'демо-режим, вписан карандашом' : 'вписан за возвращение болтика на место'}`);
      else if (/^(sudo|su|doas)(\s|$)/.test(lw)) print('sudo sudo? Ты и так root. Выше только Железячница-сама.', 'lemon');
      else if (isNukeCmd(w)) { print(`[root] ${w}`, 'dim'); await nuke(); }
      else { print(`[root] ${w}`, 'dim'); await run(w); }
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

    // crontab -e: nano в отпуске, vim не выпускает, поэтому крон приносит свой редактор на одну страничку
    function cronEdit() {
      const before = cronText() || `# Расписание гостя ${nick()}. Одна строка — одна задача:\n# минута час день месяц день_недели команда\n# Пример: по понедельникам в пять утра\n# 0 5 * * 1 echo Пора делать бэкап\n`;
      return new Promise(resolve => {
        const inv = { background: '#e6dcf5', color: '#17121f' };
        const ta = h('textarea', { spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', rows: '7', 'aria-label': 'Расписание cron',
          style: { display: 'block', width: '100%', boxSizing: 'border-box', background: 'none', color: 'inherit', font: 'inherit', border: '0', outline: '0', padding: '4px 8px', resize: 'vertical', tabSize: '4', caretColor: '#ffb7d5' } });
        ta.value = before;
        const note = h('pre', { class: 'l-err', style: { padding: '0 8px' } });
        const key = (keys, label, fn) => h('button', { type: 'button', onclick: fn, style: { background: 'none', border: '0', color: 'inherit', font: 'inherit', padding: '0', cursor: 'pointer' } },
          h('span', { style: { ...inv, padding: '0 4px' } }, keys), ' ' + label);
        const box = h('div', { style: { border: '1px solid #8b80a3', margin: '4px 0 6px' } },
          h('div', { style: { ...inv, display: 'flex', justifyContent: 'space-between', gap: '12px', padding: '0 8px' } }, h('span', {}, 'nyano 0.1'), h('span', {}, `crontab: ${nick()}`)),
          ta, note,
          h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px 18px', padding: '2px 8px 4px' } }, key('^S', 'Сохранить', save), key('^X', 'Выйти без сохранения', quit)));
        const leave = say => { editing = false; box.remove(); say(); resolve(); };
        function quit() { leave(() => print('crontab: расписание не менялось', 'dim')); }
        function save() {
          if (ta.value.trim() === before.trim()) return quit();
          const r = cronInstall(ta.value);
          if (!r.errors) return leave(() => cronDone(r));
          sfx.error();
          note.textContent = r.errors.map(e => `crontab: ${e}`).join('\n') + '\nИсправь и сохрани ещё раз. Или выйди без сохранения.';
          term.scrollTop = term.scrollHeight;
          ta.focus();
        }
        ta.addEventListener('keydown', e => {
          const mod = e.ctrlKey || e.metaKey;
          if (mod && (e.code === 'KeyS' || e.code === 'KeyO')) { e.preventDefault(); save(); }
          else if (e.key === 'Escape' || (mod && e.code === 'KeyX' && ta.selectionStart === ta.selectionEnd)) { e.preventDefault(); quit(); }
          else if (e.key === 'Tab') { e.preventDefault(); ta.setRangeText('\t', ta.selectionStart, ta.selectionEnd, 'end'); }
          else if (e.key.length === 1 && !mod) sfx.key();
        });
        editing = true;
        printNode(box);
        ta.focus();
        ta.setSelectionRange(ta.value.length, ta.value.length);
      });
    }

    async function nuke() {
      for (const d of ['/boot', '/etc', '/home/гость/болтик.txt… нет, только не болтик!', '/usr', '/var', '/всё']) {
        print(`удаляю ${d}`, 'err');
        await sleep(160);
      }
      await sleep(300);
      bsod('KTO_TO_SDELAL_RM_RF');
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

    async function submit() {
      const val = input.value;
      input.value = '';
      if (pwMode !== null) {
        const what = pwMode; pwMode = null; input.type = 'text';
        print(`[sudo] пароль для ${nick()}: ********`, 'dim');
        unlock('sudo');
        const pw = val.trim().toLowerCase(), right = pw === 'болтик';
        if (DEMO.includes(mark(pw)) || (right && boltHome())) {
          if (boltHome()) unlock('root');   // достижение — за болтик, демо-режим его не даёт
          busy = true; cancel = false; line.hidden = true;
          try {
            if (DEMO.includes(mark(pw)) && tried.add(mark(pw)).size === DEMO.length) { tried.clear(); await finale(); }
            await sudoRun(what);
          } catch (e) { print('sudo: что-то сломалось: ' + e.message, 'err'); }
          busy = false; line.hidden = false;
          if (!term.isConnected) return;
        } else {
          sfx.error();
          print(right
            ? 'Пароль верный! …но гость всё равно не в списке sudoers. Говорят, туда вписывают тех, кто вернул болтик на место.'
            : `${nick()} не в списке sudoers. Этот инцидент будет записан.${what ? ` (хотел: ${what})` : ''}`, 'err');
          // гость хотел снести корень: только намёк, что права root не выдают, а заслуживают. Как именно — он ищет сам
          if (!right && isNukeCmd(what)) print('Сносить корень позволено только root. Права root здесь не раздают, но их можно заслужить.', 'lemon');
        }
        prompt(); input.focus();
        term.scrollTop = term.scrollHeight;
        return;
      }
      print(ps.textContent + val, 'dim').classList.add('cmd');
      if (val.trim()) { hist.push(val); if (hist.length > 100) hist.shift(); store.set('termHistory', hist); }
      hi = hist.length;
      busy = true; cancel = false; line.hidden = true;
      try { const r = await run(val); if (r === 'pw') { busy = false; line.hidden = false; input.focus(); return; } }
      catch (e) { print('nyash: что-то сломалось: ' + e.message, 'err'); }
      busy = false; line.hidden = false;
      if (!term.isConnected) return;
      prompt(); input.focus();
      term.scrollTop = term.scrollHeight;
    }

    function complete() {
      const v = input.value, parts = v.split(' ');
      if (parts.length === 1) {
        const m = Object.keys({ ...CMDS, ...moreHelp() }).filter(c => c.startsWith(v));
        if (m.length === 1) input.value = m[0] + ' ';
        else if (m.length > 1) print(m.join('  '), 'dim');
        return;
      }
      if (OPENERS.includes(parts[0])) {
        const typed = v.slice(parts[0].length + 1), q = plain(typed), all = listApps(), ids = all.map(a => a.id);
        // по-русски дополняем до названия, латиницей — до имени программы
        const m = q ? [...new Set([...ids, ...Object.keys(NICKS), ...all.map(a => appName(a).toLowerCase())])].filter(n => plain(n).startsWith(q)) : ids;
        if (m.length === 1) input.value = `${parts[0]} ${m[0]}`;
        else if (m.length) print(m.join('  '), 'dim');
        return;
      }
      const last = parts.pop();
      const base = last.includes('/') ? last.slice(0, last.lastIndexOf('/') + 1) : '';
      const dir = resolve(base || '.');
      const frag = last.slice(base.length);
      const m = dirList(dir).filter(n => n.startsWith(frag) && (frag.startsWith('.') || !n.startsWith('.')));
      if (m.length === 1) input.value = [...parts, base + m[0]].join(' ');
      else if (m.length > 1) print(m.join('  '), 'dim');
    }

    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); if (!busy) submit(); }
      else if (e.key === 'Tab') { e.preventDefault(); complete(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (hi > 0) input.value = hist[--hi]; }
      else if (e.key === 'ArrowDown') { e.preventDefault(); hi = Math.min(hist.length, hi + 1); input.value = hist[hi] || ''; }
      else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); out.replaceChildren(); }
      else if (e.key === 'c' && e.ctrlKey && !window.getSelection().toString()) { print(ps.textContent + input.value + '^C', 'dim'); input.value = ''; }
      else if (e.key.length === 1) sfx.key();
    });
    const onCancel = e => { if (busy && !editing && e.key === 'c' && e.ctrlKey && win.el.classList.contains('active')) { cancel = true; print('^C', 'dim'); } };
    window.addEventListener('keydown', onCancel);
    term.addEventListener('click', () => { if (!window.getSelection().toString()) input.focus(); });

    print('ЖелезоOS nyash 0.9 — добро пожаловать!', 'pink');
    print(typeof FILES['/etc/motd'] === 'string' ? FILES['/etc/motd'] : '', 'dim');
    print('Напиши help, чтобы увидеть команды. Подсказка: попробуй neofetch.', 'dim');
    prompt();
    setTimeout(() => input.focus(), 60);
    const off = bus.on('wm:focus', w => { if (w === win && !busy) input.focus(); });
    return () => { cancel = true; off(); window.removeEventListener('keydown', onCancel); };
  },
});

