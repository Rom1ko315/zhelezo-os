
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

const HOME = '/home/guest';
const DIRS = {
  '/': ['boot/', 'etc/', 'home/', 'var/'],
  '/home': ['guest/'],
  [HOME]: ['readme.txt', 'bolt.txt', 'overclocking_notes.txt', 'secret_folder/'],
  [HOME + '/secret_folder']: ['do_not_open.txt', '.head'],
  '/etc': ['motd', 'iron.conf', 'shadow', 'sudoers'],
  '/var': ['log/'],
  '/var/log': ['nginx.log', 'dmesg'],
  '/boot': ['zhelezo-os.img'],
};
const FILES = {
  [HOME + '/readme.txt']: 'Hi! This is IronOS, an operating system that lives in your browser.\nServer-tan, who lives inside it, can feel her server: CPU, memory, uptime.\nIn standalone mode she dreams the server up.\nType help to see the commands. Good luck, and keep your hands off rm -rf /.',
  [HOME + '/bolt.txt']: 'This is the leftover bolt. It was left over after the build.\nNobody knows where it came from. Can\'t throw it out: it might come in handy.',
  [HOME + '/overclocking_notes.txt']: '1. Bump the frequency by 200 MHz.\n2. Blue screen.\n3. Put it back the way it was.\n4. Go to step 1.\n\nP.S. The BIOS goes up to 9000 MHz. Don\'t try it. (Try it.)',
  [HOME + '/secret_folder/do_not_open.txt']: 'Well, you opened it. Here\'s the secret: ↑ ↑ ↓ ↓ ← → ← → B A. Don\'t tell anyone.\nP.S. A plain ls doesn\'t show everything. Real admins type ls -a.',
  [HOME + '/secret_folder/.head']: () => findPart('head')
    ? 'There\'s something small, flat and hexagonal in here.\nIt\'s the head of the bolt! You put it in your pocket.'
    : 'The head of the bolt used to be here. You have it now.',
  '/etc/motd': 'Welcome to IronOS! Today is a great day to not update anything.',
  '/etc/iron.conf': '[system]\ncoffee = 12%\nbios_patience = 34%\nfaith_it_fixes_itself = 77%\nrgb = mandatory\n',
  '/var/log/nginx.log': () => {
    const t = new Date().toLocaleString('en-GB');
    return [`[${t}] GET / 200 - a guest dropped in`, `[${t}] GET /bolt 404 - bolt not found`, `[${t}] POST /api/action 200 - somebody fed Server-tan`,
      `[${t}] GET /wp-admin 404 - this is not WordPress, bot`, `[${t}] GET /api/stream 200 - Server-tan waves hello`,
      `[${t}] kernel: SPI flash is complaining again, details in dmesg`].join('\n');
  },
  '/var/log/dmesg': () => dmesgText(),
  '/etc/shadow': 'cat: /etc/shadow: Permission denied. For root\'s eyes only.',
  '/etc/sudoers': 'cat: /etc/sudoers: Permission denied. But rumor has it the file lists those who put the bolt back where it belongs.',
  '/boot/zhelezo-os.img': () => Array.from({ length: 6 }, () => Array.from({ length: 48 }, () => String.fromCharCode(0x2591 + Math.floor(Math.random() * 3))).join('')).join('\n'),
  '/var/log/cron.log': () => cronLog(),
};


const CRON_LOG = '/var/log/cron.log';
const dirList = p => (p === '/var/log' && cronLog() ? [...DIRS[p], 'cron.log'] : DIRS[p] || []);

function isNuke(argline) {
  const flags = argline.trim().split(/\s+/), target = flags.pop();
  return (target === '/' || target === '/*') && flags.length > 0 && flags.every(f => f.startsWith('-')) &&
    flags.some(f => /^-[a-z]*[rf]/i.test(f) || /^--(recursive|force|no-preserve-root)$/.test(f));
}
const isNukeCmd = line => /^rm\s/i.test(line.trim()) && isNuke(line.trim().replace(/^\S+\s+/, ''));


function dmesgText() {
  const spi = flashed()
    ? ['[    2.718281] SPI flash W25Q128 @ 0xFF00: Rev 2.0 firmware, checksum OK. Conscience clear, too.']
    : ['[    2.718281] WARN: SPI flash W25Q128 @ 0xFF00 corrupted: bad checksum, guilty conscience',
      '[    2.718300] WARN: backup firmware is locked, kernel has no key',
      '[    2.718310] WARN: readable text turns up among the noise in the boot image. Not mine'];
  return ['[    0.000000] IronOS: kernel woke up and stretched',
    `[    0.004200] BIOS: Sakura Megatrends, board "Iron Lady-sama" Rev ${flashed() ? '2.0' : '1.0'}`,
    '[    0.133700] fan0: spinning', '[    0.420000] usb 1-1: new cable of unknown purpose found',
    `[    1.000001] bolt: ${boltHome() ? 'in place, holding down the RAM heatspreader' : 'device not recognized (just as well)'}`,
    ...spi, '[    3.141592] server-tan: started, wants a snack'].join('\n');
}
const IMG = '/boot/zhelezo-os.img';
const IMG_STRINGS = ['ZHELEZO_OS_IMG', '/lib/modules/pain.ko', '%s: cable\'s on the floor', 'KEY1=0xCAFE',
  'NEXT=0x0000DEAD', '# the next one is in memory at this address. The sector is bad, but not empty', 'GNU/Purrnux', 'do not touch rm -rf'];
function hexdump(bytes) {
  const rows = [];
  for (let o = 0; o < bytes.length; o += 16) {
    const chunk = bytes.slice(o, o + 16);
    rows.push(o.toString(16).padStart(8, '0') + '  ' + chunk.map(b => b.toString(16).padStart(2, '0')).join(' ').padEnd(47) +
      '  |' + chunk.map(b => (b >= 32 && b < 127 ? String.fromCharCode(b) : '.')).join('') + '|');
  }
  return rows.join('\n');
}
const SHADOW = ['root:$6$bolt$not_telling:19999:0:99999:7:::', 'server-tan:$y$i_love_bytes_123:20000:::', 'ironlady:$6$soldering_iron_and_coffee_12%:20001:::',
  'barsik:$1$meowmeowmeow:meow:::', 'leftover-bolt:*:for_luck:::', 'guest:!:password_on_a_sticky_note_under_the_keyboard:::',
  '# this file is a joke: there are no real passwords here and there never were'].join('\n');

const FORTUNES = ['Mo cores, mo problems.', 'RGB lighting adds +30% FPS. It\'s science.', 'If it works, don\'t touch it. (You\'ll touch it anyway.)',
  'Thermal paste is like hot sauce: there\'s no such thing as too much. (There is.)', 'The best backup is the one you made yesterday.', 'First, check that it\'s plugged in.',
  'Real admins don\'t keep backups. They keep their résumé up to date.', 'A cable on the floor is still part of the network. The bad part.', 'You\'re not slow. You\'re caching.'];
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


const mark = t => { let x = 2166136261; for (const c of t) x = Math.imul(x ^ c.codePointAt(0), 16777619) >>> 0; return x; };
const tried = new Set();
const DEMO = [1209769725, 1719429393, 3525777895, 3576140497];

const CMDS = {
  help: 'list the commands', ls: 'list directory contents', cd: 'change directory', pwd: 'where am I', cat: 'print a file', clear: 'clear the screen',
  neofetch: 'system info, but pretty', top: 'what\'s hogging the server', uptime: 'how long the server has been up', free: 'free and used memory', df: 'disk space', 'uname': 'kernel',
  ping: 'ping Server-tan', feed: 'feed Server-tan', pet: 'give Server-tan a headpat', whoami: 'who am I', date: 'date and time',
  echo: 'repeat the text', fortune: 'wisdom of the day', nyasay: 'a kitty says it', apt: 'install a package', open: 'open a program',
  theme: 'theme: light | dark | auto', matrix: 'wake up, Neo', hack: 'hack something', achievements: 'my achievements', history: 'command history',
  mail: 'check mail', ps: 'list processes', kill: 'kill a process by PID', taskmgr: 'Task Manager',
  dmesg: 'kernel messages', strings: 'text inside a binary file', hexdump: 'a file in hex', workshop: 'Repair Bench',
  sudo: 'run as root (good luck)', rm: 'remove a file', reboot: 'restart', shutdown: 'shut down', exit: 'close the terminal',
};

const moreCmds = () => { const list = Object.create(null); bus.emit('term:commands', list); return list; };
const moreHelp = () => Object.fromEntries(Object.entries(moreCmds()).filter(([k, c]) => c.help && !(k in CMDS)).map(([k, c]) => [k, c.help]));


const NICKS = { 'server-tan': 'pet', 'computer': 'monitor', 'minesweeper': 'sweeper', 'thermal paste': 'paste', music: 'player', 'inbox': 'mail', 'guest radar': 'radar', 'journal': 'diary', 'task manager': 'taskmgr',
  games: 'arcade', 'pixelbox': 'arcade', 'bench': 'workshop', pcbuild: 'pcbuild', build: 'pcbuild', 'navigator': 'browser', 'ironpaint': 'paint', 'guest book': 'guestbook', 'driver oracle': 'oracle' };
const plain = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const appName = a => a.title.replace(/\u00ad/g, '');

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
  id: 'terminal', title: 'Terminal — nyash', icon: '⌨️', w: 700, h: 460, color: 'grape',
  render(body, win) {
    const term = h('div', { class: 'term' });
    const out = h('div', {});
    const ps = h('span', { class: 'ps' });
    const input = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Command' });
    const line = h('div', { class: 'prompt-line' }, ps, input);
    term.append(out, line);
    body.append(term);

    let cwd = HOME, busy = false, cancel = false, pwMode = null, editing = false;
    const hist = store.get('termHistory', []);
    let hi = hist.length;
    const nick = () => (live.nick || 'guest').toLowerCase().replace(/\s+/g, '-');
    const prompt = () => { ps.replaceChildren(h('b', {}, `${nick()}@ironos`), `:${cwd === HOME ? '~' : cwd.replace(HOME, '~')}$ `); };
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
    const pidOf = w => 1000 + (parseInt(w.id.slice(1), 10) || 0) * 4;   

    function neofetch() {
      const x = s(); const y = x?.sys || {};
      const info = [
        [`${nick()}@ironos`, 'pink'], ['-'.repeat(nick().length + 7), 'dim'],
        [`OS: IronOS ${VERSION} on top of ${y.os || '?'}`], [`Kernel: ${y.kernel || '?'}`], [`Uptime: ${x ? fmtUptime(x.uptime, true) : '?'}`],
        [boltHome() ? 'Packages: 1 (bolt, not a leftover)' : 'Packages: 1 (leftover bolt)'], ['Shell: nyash 0.9'], [settings.theme === 'phosphor' ? 'Theme: Phosphor [P1, green]' : 'Theme: Sakura [pastel]'],
        [`CPU: ${y.cpuModel || '?'} (${y.cores || '?'})`], [`Memory: ${x ? `${fmtBytes(x.mem.used)} / ${fmtBytes(x.mem.total)}` : '?'}`],
        [`Disk: ${x ? `${fmtBytes(x.disk.used, 0)} / ${fmtBytes(x.disk.total, 0)}` : '?'}`], [`Guests online: ${x?.online ?? '?'}`],
      ];
      
      if (boltMod()) info.push(['Overclock: DDR5-9000 CL14 [BOLT-MOD]', 'gold']);
      if (flashed()) info.push([`Board: Rev 2.0${settings.quantum ? ' ⚡ quantum overclock' : ''}`, 'gold']);
      if (masterRank().n) info.push([`Tech: ${masterRank().text}`, 'gold']);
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
      const chars = 'IRONOSSAKURA01アイウエオカキクケコ<>/{}';
      const t0 = Date.now();
      while (Date.now() - t0 < 6000 && !cancel && term.isConnected) {
        c.fillStyle = 'rgba(23,18,31,.18)'; c.fillRect(0, 0, cv.width, cv.height);
        c.fillStyle = '#ffb7d5'; c.font = `${fs}px "PT Mono", monospace`;
        drops.forEach((y, i) => { c.fillText(pick([...chars]), i * fs, y * fs); drops[i] = y * fs > cv.height && Math.random() > 0.95 ? 0 : y + 1; });
        await sleep(45);
      }
      cv.remove();
      print('Wake up, Neo... Server-tan has fed you. Oops, other way around.', 'pink');
    }

    async function hack() {
      const words = ['bypassing the firewall', 'brute-forcing the neighbor\'s Wi-Fi password', 'decrypting the BIOS', 'uploading a virus to the fridge', 'hacking the Pentagon... just kidding', 'compiling the kernel on a calculator'];
      for (let i = 0; i < 14 && !cancel; i++) {
        print(Array.from({ length: 6 }, () => Math.floor(Math.random() * 0xffffffff).toString(16).padStart(8, '0')).join(' '), 'ok');
        if (i % 3 === 2) print(`>>> ${pick(words)}…`, 'lemon');
        await sleep(120);
      }
      if (cancel) return;
      await progress('Accessing fridge.local', 1200);
      print('ACCESS GRANTED. Inside: an energy drink, half a pizza and thermal paste (why?!).', 'pink');
      unlock('hacker');
    }

    async function run(raw) {
      const cmdline = raw.trim();
      if (!cmdline) return;
      
      const pipe = /^(.+)\|\s*crontab(\s+-)?\s*$/i.exec(cmdline);
      if (pipe) { cronPipe(pipe[1]); return; }
      const [cmd0, ...args] = cmdline.split(/\s+/);
      const cmd = cmd0.toLowerCase();
      const arg = args.join(' ');
      switch (cmd) {
        case 'help': case 'man': case '?':
          print('Available commands:', 'lemon');
          print(Object.entries({ ...CMDS, ...moreHelp() }).map(([k, v]) => `  ${k.padEnd(13)} ${v}`).join('\n'));
          print('Tab: completion, ↑↓: history, Ctrl+C: interrupt, Ctrl+L: clear.', 'dim');
          print('This is not the whole list. nyash knows a few things it keeps out of the help. Those you find on your own.', 'dim');
          break;
        case 'ls': case 'dir': {
          const p = resolve(args.find(a => !a.startsWith('-')) || '.');
          const all = args.some(a => /^-[a-z]*a/i.test(a));
          if (isDir(p)) print(dirList(p).filter(n => all || !n.startsWith('.')).join('   '), 'sky');
          else if (isFile(p)) print(p.split('/').pop());
          else print(`ls: cannot access '${arg}': No such file or directory`, 'err');
          break;
        }
        case 'cd': {
          const p = resolve(arg || '~');
          if (isDir(p)) cwd = p; else print(`cd: ${arg}: No such file or directory`, 'err');
          break;
        }
        case 'pwd': print(cwd); break;
        case 'cat': case 'less': case 'more': {
          if (!arg) { print('cat: cat what, exactly?', 'err'); break; }
          const p = resolve(arg);
          if (isFile(p)) { const f = FILES[p]; print(typeof f === 'function' ? f() : f); }
          else if (isDir(p)) print(`cat: ${arg}: Is a directory`, 'err');
          else print(`cat: ${arg}: No such file or directory`, 'err');
          break;
        }
        case 'dmesg': print(dmesgText()); bus.emit('dmesg'); break;
        case 'strings': case 'hexdump': case 'xxd': case 'hd': {
          const name = args.find(a => !a.startsWith('-'));
          if (!name) { print(`${cmd}: which file? For example: ${cmd} /etc/motd`, 'err'); break; }
          const p = resolve(name);
          if (isDir(p)) { print(`${cmd}: ${name}: Is a directory`, 'err'); break; }
          if (!isFile(p)) { print(`${cmd}: ${name}: No such file or directory`, 'err'); break; }
          const enc = new TextEncoder();
          const junk = n => Array.from({ length: n }, () => { const b = Math.floor(Math.random() * 256); return b >= 32 && b < 127 ? b ^ 0x80 : b; });
          if (p === IMG) {
            if (cmd === 'strings') print(IMG_STRINGS.join('\n'));
            else print(hexdump([...junk(37), ...enc.encode('KEY1=0xCAFE'), ...junk(9), ...enc.encode('NEXT=0x0000DEAD'), ...junk(24)]));
            if (findKey('cafe')) print('There in the noise is the first hex key: 0xCAFE. You jot it down on a scrap of paper.', 'lemon');
          } else {
            const f = FILES[p], text = String(typeof f === 'function' ? f() : f);
            print(cmd === 'strings' ? text : hexdump([...enc.encode(text)].slice(0, 96)));
          }
          break;
        }
        case 'clear': case 'cls': out.replaceChildren(); break;
        case 'neofetch': case 'fastfetch': neofetch(); break;
        case 'whoami': print(live.nick || 'guest'); break;
        case 'date': print(new Date().toLocaleString('en-GB', { dateStyle: 'full', timeStyle: 'medium' })); break;
        case 'echo': print(arg); break;
        case 'uname': print(args.includes('-a') ? `Linux ironos ${s()?.sys?.kernel || '?'} ${s()?.sys?.arch || ''} IronOS/nyash` : 'Linux'); break;
        case 'uptime': {
          const x = s(); if (!x) { print('The server hasn\'t answered yet', 'err'); break; }
          print(`${new Date().toLocaleTimeString('en-GB')} up ${fmtUptime(x.uptime)},  guests: ${x.online},  load average: ${x.load.map(v => v.toFixed(2)).join(', ')}`);
          break;
        }
        case 'free': {
          const x = s(); if (!x) break;
          print(`              total        used         free\nMem:     ${fmtBytes(x.mem.total).padStart(10)} ${fmtBytes(x.mem.used).padStart(11)} ${fmtBytes(x.mem.total - x.mem.used).padStart(12)}\nSwap:    ${fmtBytes(x.swap.total).padStart(10)} ${fmtBytes(x.swap.used).padStart(11)} ${fmtBytes(x.swap.total - x.swap.used).padStart(12)}`);
          break;
        }
        case 'df': {
          const x = s(); if (!x) break;
          print(`Filesystem   Size     Used   Avail  Use%  Mounted on\n/dev/sda1 ${fmtBytes(x.disk.total, 0).padStart(7)} ${fmtBytes(x.disk.used, 0).padStart(8)} ${fmtBytes(x.disk.total - x.disk.used, 0).padStart(7)}  ${String(Math.round(pct(x.disk.used, x.disk.total))).padStart(3)}%  /\nbolt         2 KB     2 KB     0 B  100%  /pocket`);
          break;
        }
        case 'top': case 'htop': case 'btop': {
          const x = s(); if (!x) break;
          print(`CPU: ${x.cpu.toFixed(1)}%   Mem: ${Math.round(pct(x.mem.used, x.mem.total))}%   Tasks: ${x.procs}   Temp: ${x.temp ?? '—'}°C`, 'lemon');
          print('  PID  USER        %CPU   MEM   COMMAND', 'dim');
          print([
            ['1', 'root', '0.0', '12M', 'systemd (the boss)'],
            ['404', 'guest', (x.cpu * 0.4).toFixed(1), '64G', 'chrome --just-one-tab'],
            ['777', 'server-tan', (x.cpu * 0.3).toFixed(1), '3M', 'tamagotchi --feed-me'],
            ['1337', 'nginx', (x.cpu * 0.2).toFixed(1), '8M', 'nginx: worker process'],
            ['9000', 'root', '0.1', '1K', 'leftover-bolt --daemon'],
          ].map(r => `${r[0].padStart(5)}  ${r[1].padEnd(10)} ${r[2].padStart(5)} ${r[3].padStart(5)}   ${r[4]}`).join('\n'));
          print('(the processes are jokes, but the numbers up top are real)', 'dim');
          break;
        }
        case 'ping': {
          const target = arg || 'server-tan';
          print(`PING ${target}: 56 data bytes`);
          const res = [];
          for (let i = 0; i < 4 && !cancel; i++) {
            try { const ms = await ping(); res.push(ms); print(`64 bytes from ${target}: icmp_seq=${i + 1} time=${ms.toFixed(1)} ms`); }
            catch { print(`icmp_seq=${i + 1}: no answer from Server-tan (cable on the floor?)`, 'err'); }
            await sleep(500);
          }
          if (res.length) print(`--- round-trip min/avg/max = ${Math.min(...res).toFixed(1)}/${(res.reduce((a, b) => a + b) / res.length).toFixed(1)}/${Math.max(...res).toFixed(1)} ms`, 'dim');
          break;
        }
        case 'feed': case 'pet': {
          const r = await action(cmd);
          if (r.status === 429) print(`Wait ${r.retry} s: Server-tan is still ${cmd === 'feed' ? 'chewing' : 'blushing'}.`, 'err');
          else if (r.ok) { print(cmd === 'feed' ? 'Server-tan: "Nom! Fed straight from the console, like a real daemon!"' : 'Server-tan: "Hee-hee, that tickles! Even over SSH!"', 'pink'); unlock(cmd); cmd === 'feed' ? sfx.munch() : sfx.love(); }
          else print('Server link is flaky', 'err');
          break;
        }
        case 'fortune': print(pick(FORTUNES), 'lemon'); break;
        case 'nyasay': case 'cowsay': {
          const t = arg || 'Nya!';
          print(` ${'_'.repeat(t.length + 2)}\n< ${t} >\n ${'-'.repeat(t.length + 2)}\n    \\   /\\_/\\\n     \\ ( o.o )\n        > ^ <`, 'pink');
          break;
        }
        case 'apt': case 'apt-get': case 'pacman': case 'brew': {
          const pkg = args[1] || args[0];
          if (!['install', '-S'].includes(args[0]) || !args[1]) { print(`Usage: ${cmd} install <package>. For example: ${cmd} install rgb`, 'dim'); break; }
          if (/coffee/i.test(pkg)) { print(`E: Unable to locate package ${pkg}. Out of coffee (12%).`, 'err'); break; }
          print(`Reading package lists... Done`);
          await progress(`Downloading ${pkg}`, 1400);
          if (cancel) break;
          if (pkg.toLowerCase() === 'rgb') { saveSettings({ rgb: !settings.rgb }); print(settings.rgb ? 'RGB installed! +30% FPS. It\'s science.' : 'RGB removed. FPS dropped. Sad.', 'pink'); }
          else if (pkg.toLowerCase() === 'crt') { saveSettings({ crt: !settings.crt }); print('Done. You now have a monitor from 2003.', 'pink'); }
          else print(`Setting up ${pkg} (0 bytes) ... Does nothing, but it feels nice.`, 'ok');
          break;
        }
        case 'open': case 'start': case 'xdg-open': {
          const ids = findApps(arg);
          if (ids.length === 1) { if (open(ids[0])) print(`Opening ${ids[0]}…`, 'dim'); else print(`${ids[0]}: the program hasn't loaded yet, or the server can't do it yet`, 'err'); }
          else if (ids.length) {
            print('Several look alike. Which one?', 'lemon');
            for (const x of listApps().filter(x => ids.includes(x.id)).slice(0, 8)) print(`  open ${x.id.padEnd(12)} ${appName(x)}`);
            if (ids.length > 8) print(`  …and ${ids.length - 8} more. Type a few more letters.`, 'dim');
          } else if (arg.trim()) print(`open: no "${arg.slice(0, 30)}" here. Type open, a space and press Tab: I'll show you what there is.`, 'err');
          else print('Open what? For example: open pet, open chat. The whole list: open, a space and Tab.', 'dim');
          break;
        }
        case 'theme': {
          if (['light', 'dark', 'auto'].includes(arg) || (arg === 'phosphor' && flashed())) { saveSettings({ theme: arg }); print(`Theme: ${arg}`, 'ok'); }
          else if (arg === 'phosphor') print('theme: phosphor: this theme is baked into the Rev 2.0 firmware. Bring the chip back to life first.', 'err');
          else print(`theme light | dark | auto${flashed() ? ' | phosphor' : ''}`, 'dim');
          break;
        }
        case 'mail': case 'inbox': {
          const n = unread();
          print(n ? `You have unread mail: ${n}. Opening IronMail...` : 'No new mail. Opening IronMail just in case...', n ? 'lemon' : 'dim');
          open('mail');
          break;
        }
        case 'workshop': case 'bench':
          if (open('workshop')) print('Opening the Repair Bench...', 'dim'); else print('workshop: the shop hasn\'t loaded yet', 'err');
          break;
        case 'forum': case 'forums': open('browser', { url: 'https://forum.iron' }); print('Opening the Ironheads Forum...', 'dim'); break;
        case 'radar': case 'diary': case 'taskmgr':
          if (open(cmd)) print(`Opening ${cmd}...`, 'dim'); else print(`${cmd}: the program hasn't loaded yet, or the server doesn't support it yet`, 'err');
          break;
        case 'ps': {
          print('  PID  CMD', 'dim');
          print([...openWindows().map(w => [pidOf(w), `${w.app.id}.exe`]), [777, 'server-tan.exe'], [9000, 'leftover-bolt.sys']]
            .map(([pid, name]) => `${String(pid).padStart(5)}  ${name}`).join('\n'));
          break;
        }
        case 'kill': case 'killall': case 'taskkill': {
          const pid = parseInt(args.find(a => /^\d+$/.test(a)), 10);
          if (isNaN(pid)) { print('Usage: kill <PID>. To list processes: ps', 'dim'); break; }
          if (pid === 9000) { print('kill: (9000) - Operation not permitted. It\'ll come in handy yet.', 'err'); break; }
          if (pid === 777) { print('kill: (777) - Server-tan gave you a reproachful look. The process lives.', 'pink'); break; }
          const w = openWindows().find(x => pidOf(x) === pid);
          if (!w) { print(`kill: (${pid}) - No such process`, 'err'); break; }
          unlock('taskkill');
          if (w === win) { print('Terminating myself. It\'s been a pleasure.', 'dim'); await sleep(400); }
          else print(`[${pid}]+  Terminated  ${w.app.id}.exe`, 'ok');
          w.close();
          break;
        }
        case 'matrix': case 'cmatrix': await matrix(); break;
        case 'hack': case 'hacker': await hack(); break;
        case 'achievements': case 'ach': {
          print(`Achievements: ${ACH.filter(a => has(a.id)).length} of ${ACH.length}`, 'lemon');
          print(ACH.map(a => `  ${has(a.id) ? a.icon : '🔒'} ${has(a.id) ? a.title : '???'}`).join('\n'));
          
          if (ownedSecrets().length) print(ownedSecrets().map(a => `  ${a.icon} ${a.title} — unlisted`).join('\n'), 'gold');
          break;
        }
        case 'crontab': await crontab(args); break;
        case 'history': print(hist.slice(-20).map((c, i) => `${String(i + 1).padStart(4)}  ${c}`).join('\n')); break;
        case 'sudo': case 'su': case 'doas': {
          
          pwMode = arg;
          input.type = 'password';
          ps.replaceChildren(`[sudo] password for ${nick()}: `);
          return 'pw';
        }
        case 'rm': {
          
          if (isNuke(arg)) { print('rm: it is dangerous to operate recursively on \'/\'. Permission denied: only root touches the root.', 'err'); break; }
          print(`rm: cannot remove '${arg || '?'}': file is in "it'll fix itself" mode`, 'err');
          break;
        }
        case 'reboot': print('Rebooting...', 'dim'); await sleep(500); reboot(); break;
        case 'shutdown': case 'poweroff': case 'halt': print('Shutting down...', 'dim'); await sleep(500); shutdown(); break;
        case 'exit': case 'logout': win.close(); break;
        case 'vim': case 'vi': case 'nano': case 'emacs':
          print(cmd === 'vim' || cmd === 'vi' ? 'You have entered vim. There is no way out. Kidding: just close the window. Or not.' : `${cmd}: the editor is on vacation. Try Notepad on the desktop.`, 'lemon');
          break;
        case 'make':
          print(arg.includes('coffee') || arg.includes('coffee') ? "make: *** No rule to make target 'coffee'. Out of coffee (12%)." : "make: *** No targets specified. Just like in life.", 'err');
          break;
        case 'git': print(args[0] === 'push' ? 'Pushing to prod on a Friday evening... Server-tan gulps nervously.' : 'git: nothing to commit, except the bolt.', 'lemon'); break;
        case 'python': case 'python3': case 'node': print(`${cmd}: the interpreter lives only on the real server. All we have here is nyash 🐱`, 'dim'); break;
        case 'ssh': print('ssh: Permission denied (publickey,love). Server-tan only takes the second one.', 'pink'); break;
        case 'sl': print('      ====        ________\n  _D _|  |_______/        \\__I_I_____===__\n   |(_)---  |   H\\________/ |   |        =|\n   /     |  |   H  |  |     |   |choo-choo|', 'sky'); break;
        default: {
          const more = moreCmds()[cmd];
          if (more) { await more.run(args, print, { node: printNode, clear: () => out.replaceChildren(), cancelled: () => cancel || !term.isConnected, win }); break; }
          print(`nyash: ${cmd0}: command not found. Type help`, 'err');
        }
      }
    }

    
    
    
    
    async function sudoRun(what) {
      const w = what.trim(), lw = w.toLowerCase(), demo = !boltHome();
      if (!w || /^(-i|-s|su|bash|nyash)$/.test(lw)) {
        print(demo ? 'You are root. Demo mode: no recommendation from the bolt needed.' : 'You are root. The bolt vouched for you.', 'gold');
        print('Try: sudo overclock · sudo rgb --max · sudo feed --vip · sudo cat /etc/shadow · sudo whoami', 'dim');
      } else if (lw === 'whoami' || lw === 'id') print(demo ? 'root (demo mode)' : 'root (on the bolt\'s recommendation)', 'gold');
      else if (/^(overclock|rgb(\s+--max)?)$/.test(lw)) {
        print('OVERCLOCK: all sliders to the max, fans cleared for takeoff!', 'gold');
        document.body.classList.add('rgb-max');
        setTimeout(() => document.body.classList.remove('rgb-max'), 7000);
        salute();
        await sleep(600);
        print('Bolt-and-petal fireworks launched. Server-tan applauds with her fans.', 'pink');
      } else if (/^feed(\s+--vip)?$/.test(lw)) {
        const r = await action('feed');
        if (r.status === 429) print(`Server-tan is still chewing. The cake can wait ${r.retry} s.`, 'err');
        else if (r.ok) {
          unlock('feed'); sfx.munch();
          open('pet');
          setTimeout(() => bus.emit('pet:vip'), 450);
          print('Server-tan: "A royal cake 🎂?! As root?! I\'m about to cry coolant!"', 'pink');
        } else print('Server link is flaky, the cake didn\'t make it', 'err');
      } else if (/^(cat|less|more)\s+\/etc\/shadow$/.test(lw)) print(SHADOW);
      else if (/^(cat|less|more)\s+\/etc\/sudoers$/.test(lw)) print(`root    ALL=(ALL) ALL\nbolt    ALL=(ALL) NOPASSWD: ALL\n${nick()}  ALL=(bolt) ALL    # ${demo ? 'demo mode, penciled in' : 'added for putting the bolt back where it belongs'}`);
      else if (/^(sudo|su|doas)(\s|$)/.test(lw)) print('sudo sudo? You\'re already root. The only one above you is Iron Lady-sama.', 'lemon');
      else if (isNukeCmd(w)) { print(`[root] ${w}`, 'dim'); await nuke(); }
      else { print(`[root] ${w}`, 'dim'); await run(w); }
    }

    
    const cronFail = errors => { errors.forEach(e => print(`crontab: ${e}`, 'err')); print('crontab: errors in crontab file, can\'t install', 'err'); };
    function cronDone(r) {
      print(`crontab: installing new crontab, jobs: ${r.jobs}`, 'ok');
      if (r.first) print('Server-tan: "You handed me off to cron?! Oh, you\'re good. Clever."', 'pink');
    }

    async function crontab(args) {
      const u = args.indexOf('-u');
      if (u >= 0 && ![nick(), 'guest', 'root'].includes((args[u + 1] || '').toLowerCase())) { print('crontab: must be privileged to touch someone else\'s crontab', 'err'); return; }
      if (args.includes('-l')) print(cronText() || `crontab: no crontab for ${nick()}`, cronText() ? '' : 'dim');
      else if (args.includes('-r')) print(cronRemove() ? 'crontab: crontab removed' : `crontab: no crontab for ${nick()} in the first place`, 'dim');
      else if (args.includes('-e')) await cronEdit();
      else print('Usage: crontab -l | -e | -r\n  -l  list the crontab\n  -e  edit the crontab\n  -r  remove the crontab', 'dim');
    }

    
    function cronPipe(src) {
      const lines = [];
      for (const part of src.trim().replace(/^\((.*)\)$/, '$1').split(/\s*(?:;|&&)\s*/).filter(Boolean)) {
        const m = /^echo\s+(.+)$/i.exec(part);
        if (m) lines.push(m[1].trim().replace(/^(["'])(.*)\1$/, '$2'));
        else if (/^crontab\s+-l(\s+2>\s*\/dev\/null)?$/i.test(part)) { if (cronText()) lines.push(cronText()); }
        else { print(`nyash: broken pipe: '${part}'`, 'err'); return; }
      }
      const r = cronInstall(lines.join('\n'));
      if (r.errors) cronFail(r.errors); else cronDone(r);
    }

    
    function cronEdit() {
      const before = cronText() || `# Crontab for ${nick()}. One line, one job:\n# minute hour day month day_of_week command\n# For example, Mondays at 5 a.m.:\n# 0 5 * * 1 echo Time to make a backup\n`;
      return new Promise(resolve => {
        const inv = { background: '#e6dcf5', color: '#17121f' };
        const ta = h('textarea', { spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', rows: '7', 'aria-label': 'Crontab',
          style: { display: 'block', width: '100%', boxSizing: 'border-box', background: 'none', color: 'inherit', font: 'inherit', border: '0', outline: '0', padding: '4px 8px', resize: 'vertical', tabSize: '4', caretColor: '#ffb7d5' } });
        ta.value = before;
        const note = h('pre', { class: 'l-err', style: { padding: '0 8px' } });
        const key = (keys, label, fn) => h('button', { type: 'button', onclick: fn, style: { background: 'none', border: '0', color: 'inherit', font: 'inherit', padding: '0', cursor: 'pointer' } },
          h('span', { style: { ...inv, padding: '0 4px' } }, keys), ' ' + label);
        const box = h('div', { style: { border: '1px solid #8b80a3', margin: '4px 0 6px' } },
          h('div', { style: { ...inv, display: 'flex', justifyContent: 'space-between', gap: '12px', padding: '0 8px' } }, h('span', {}, 'nyano 0.1'), h('span', {}, `crontab: ${nick()}`)),
          ta, note,
          h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px 18px', padding: '2px 8px 4px' } }, key('^S', 'Save', save), key('^X', 'Exit without saving', quit)));
        const leave = say => { editing = false; box.remove(); say(); resolve(); };
        function quit() { leave(() => print('crontab: no changes made to crontab', 'dim')); }
        function save() {
          if (ta.value.trim() === before.trim()) return quit();
          const r = cronInstall(ta.value);
          if (!r.errors) return leave(() => cronDone(r));
          sfx.error();
          note.textContent = r.errors.map(e => `crontab: ${e}`).join('\n') + '\nFix it and save again. Or exit without saving.';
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
      for (const d of ['/boot', '/etc', '/home/guest/bolt.txt... no, not the bolt!', '/usr', '/var', '/everything']) {
        print(`removing ${d}`, 'err');
        await sleep(160);
      }
      await sleep(300);
      bsod('SOMEBODY_RAN_RM_RF');
    }

    async function finale() {
      const { city } = await import('../wow/city.js');
      await city(term, () => cancel || !term.isConnected);
      if (!term.isConnected) return;
      print('Full set. Straight through the mainframe, and all security saw was the rollerblades.', 'gold');
      print('The TRASH directory was full of washer fractions shaved off by rounding. And a bolt. Again with the bolt.', 'sky');
      print('Planet hacked. Put it back the way it was by dinner.', 'pink');
      unlockSecret('elite');
    }

    async function submit() {
      const val = input.value;
      input.value = '';
      if (pwMode !== null) {
        const what = pwMode; pwMode = null; input.type = 'text';
        print(`[sudo] password for ${nick()}: ********`, 'dim');
        unlock('sudo');
        const pw = val.trim().toLowerCase(), right = pw === 'bolt';
        if (DEMO.includes(mark(pw)) || (right && boltHome())) {
          if (boltHome()) unlock('root');   
          busy = true; cancel = false; line.hidden = true;
          try {
            if (DEMO.includes(mark(pw)) && tried.add(mark(pw)).size === DEMO.length) { tried.clear(); await finale(); }
            await sudoRun(what);
          } catch (e) { print('sudo: something broke: ' + e.message, 'err'); }
          busy = false; line.hidden = false;
          if (!term.isConnected) return;
        } else {
          sfx.error();
          print(right
            ? 'Password correct! ...but you\'re still not in the sudoers file. They say it lists those who put the bolt back where it belongs.'
            : `${nick()} is not in the sudoers file. This incident will be reported.${what ? ` (COMMAND=${what})` : ''}`, 'err');
          
          if (!right && isNukeCmd(what)) print('Only root gets to nuke the root. Root isn\'t handed out here, but it can be earned.', 'lemon');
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
      catch (e) { print('nyash: Segmentation fault (core dumped): ' + e.message, 'err'); }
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

    print('IronOS nyash 0.9 — welcome!', 'pink');
    print(typeof FILES['/etc/motd'] === 'string' ? FILES['/etc/motd'] : '', 'dim');
    print('Type help to see the commands. Hint: try neofetch.', 'dim');
    prompt();
    setTimeout(() => input.focus(), 60);
    const off = bus.on('wm:focus', w => { if (w === win && !busy) input.focus(); });
    return () => { cancel = true; off(); window.removeEventListener('keydown', onCancel); };
  },
});

