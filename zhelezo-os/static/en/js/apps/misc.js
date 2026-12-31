
import { registerApp, open, dialog } from '../wm.js';
import { h, bus, store, pick, fmtTime, settings, saveSettings, resetSettings, toast } from '../util.js';
import { live, guestbookList, guestbookPost } from '../api.js';
import { sfx } from '../sound.js';
import { ACH, has, unlock, tally, resetAch, count } from '../achievements.js';
import { avatarEl } from '../avatar.js';
import { findPart, questSeen } from '../quest.js';
import { VERSION, flashed, pawsDone } from '../os12.js';
import { ownedSecrets } from '../secret.js';
import { shiftComplete } from '../os13.js';
import { nySeason, SEASON_ACH, hasSeasonAch } from '../season.js';
import { hasItem, itemsOf } from '../wallet.js';
import { deskFile, deskFiles, deskText, setDeskText } from '../deskfiles.js';


registerApp({
  id: 'guestbook', title: 'Guestbook', icon: '📖', w: 560, h: 600, color: 'lemon',
  render(body) {
    const counter = h('div', { class: 'gb-counter', 'aria-label': 'Visitor counter' });
    const name = h('input', { class: 'field', maxlength: '24', placeholder: 'Your name (or stay ' + (live.nick || 'a guest') + ')', 'aria-label': 'Name' });
    const text = h('textarea', { class: 'field', rows: '3', maxlength: '300', placeholder: 'Write something nice. No links.', 'aria-label': 'Message', required: true });
    const hp = h('input', { class: 'hp', name: 'website', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true' });
    const left = h('small', { class: 'muted' }, '300');
    const msg = h('div', { class: 'gb-msg', 'aria-live': 'polite' });
    const list = h('div', { class: 'gb-list' });
    const send = h('button', { class: 'btn', type: 'submit', style: { '--c': 'var(--sakura)' } }, '✍️ Sign my guestbook!');
    const form = h('form', {}, name, text, hp, h('div', { class: 'row' }, left, send));
    body.append(h('div', { class: 'gb' },
      h('div', { class: 'gb-head' }, h('h3', {}, '★ Welcome to my guestbook! ★'), h('div', {}, 'You are visitor #', counter)),
      h('div', { class: 'gb-construct' }, h('span', {}, '🚧 Under construction since 2005 🚧')),
      form, msg, list));

    const setCounter = n => counter.replaceChildren(...String(n ?? 0).padStart(6, '0').split('').map(d => h('span', {}, d)));
    setCounter(live.snap?.counters?.visits);
    text.addEventListener('input', () => { left.textContent = String(300 - text.value.length); });

    async function load() {
      const r = await guestbookList();
      const es = r.entries || [];
      list.replaceChildren(...(es.length ? es.map(e => h('article', { class: 'gb-entry' },
        h('header', {}, h('b', {}, e.name), h('span', {}, new Date(e.t * 1000).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))),
        h('p', {}, e.text))) : [h('p', { class: 'muted' }, r.error || 'Nothing yet. Be the first!')]));
    }
    form.addEventListener('submit', async e => {
      e.preventDefault();
      send.disabled = true; msg.textContent = 'Sending…';
      const r = await guestbookPost(name.value.trim(), text.value.trim(), hp.value);
      send.disabled = false;
      if (r.ok) { text.value = ''; left.textContent = '300'; msg.textContent = 'Thanks for stopping by! 💖'; sfx.notify(); unlock('guestbook'); load(); }
      else { msg.textContent = r.error || 'Didn\'t work. Try again later.'; sfx.error(); }
    });
    const off = bus.on('pet:event', ev => { if (ev.type === 'guestbook') load(); });
    const offS = bus.on('snap', s => setCounter(s.counters?.visits));
    load();
    return () => { off(); offS(); };
  },
});


const ANSWERS = ['The Oracle says: no. If it ain\'t broke, don\'t fix it.', 'The Oracle says: yes! But create a restore point first. Not that you will.',
  'The Oracle says: wait a week. Let someone else be the guinea pig.', 'The Oracle says: update! You may have to roll back later, though. Possibly twice.',
  'The Oracle is out. Leave a message after the blue screen.', 'The stars say: check the cable first.', 'Definitely yes. Unless it\'s Friday evening.',
  'Reply hazy. Try again after a reboot.', 'A beta driver? Bold move. Respect.', 'Yes, but save the old installer to "DO NOT DELETE 2".'];
registerApp({
  id: 'oracle', title: 'Driver Oracle', icon: '🔮', w: 440, h: 470, color: 'sky',
  render(body) {
    const eye = h('div', { class: 'eye' }, 'Ask me');
    const ball = h('button', { class: 'ball', type: 'button', 'aria-label': 'Shake the ball' }, eye);
    const ans = h('div', { class: 'oracle-ans', 'aria-live': 'polite' }, 'Should you update your GPU driver right now? Shake the ball and find out.');
    body.append(h('div', { class: 'oracle' }, ball, ans, h('button', { class: 'btn', type: 'button', onclick: ask, style: { '--c': 'var(--grape)' } }, '🔮 Ask the Oracle')));
    let last = -1;
    function ask() {
      ball.classList.remove('shake'); void ball.offsetWidth; ball.classList.add('shake');
      sfx.pop();
      eye.textContent = '…';
      setTimeout(() => {
        let i; do { i = Math.floor(Math.random() * ANSWERS.length); } while (i === last); last = i;
        eye.textContent = pick(['YES', 'NO', 'HMM', '???', 'NOT NOW', 'ROLL BACK']);
        ans.textContent = ANSWERS[i];
        tally('oracle', 5, 'oracle');
      }, 600);
    }
    ball.addEventListener('click', ask);
  },
});


const DOCS = {
  'readme.txt': `IronOS ${VERSION} — read me
=====================

Hi! You're inside IronOS: a tiny operating system that lives right in the browser.

Its main resident is Server-tan 🌸. Her mood depends on the server
the site runs on. On a real server she wasn't pretending.
Right now this is a showcase with no server: the server, the weather
and the other guests are simulated in your browser. Everything else
is real.

  • CPU under load → she sweats
  • at night → she sleeps (you can wake her)
  • not fed lately → she's sad
  • her age is the server's uptime
  • server rebooted → she's in shock

On the real server, fullness and love were shared by all guests.
In the showcase Server-tan remembers you between visits: stay away
too long and she gets hungry and lonely.

She also eats unneeded files. Drag a file into her room or onto her
icon on the desktop. She opens wide before it even gets there.

Play:
  - PixelBox-8: five cartridges and a hall of fame
  - Bad Caps: Minesweeper with bulging caps for mines
  - Thermal Paste: how many points for your blob?
  - Build a PC: parts, cables, the moment of truth at the power
    button. Now lives in the Bench, next to custom builds

Poke:
  - Terminal: help, neofetch, top, ping, hack, matrix
  - BIOS: press DEL during boot
  - IronPaint: draw pixel art, hang it in the gallery
  - IronNavigator: the sites of the Iron Web
  - the Guestbook and Driver Oracle

New in version 1.7:
  - IronOS is now a showcase. The server is gone: Server-tan lives right
    in your browser and remembers you between visits
  - the server readings, the weather outside and the other guests are
    now a simulation. Guests drop in, feed her, sign the guestbook and
    hang drawings
  - your entries, records, drawings and poll votes are stored in your
    browser and go nowhere
  - other guests' cursors are off by default. Turn them on in the Control
    Panel; it says "simulation" right on the switch
  - the source code is open. The link is in the About IronOS window

Added in version 1.6:
  - you can keep your own files on the desktop: right-click → "New
    document" or "New folder". Documents open in Notepad, and the
    extras get eaten by Server-tan. The Recycle Bin won't help: the bolt
    lives there
  - Build a PC moved into the Bench. Your own bench stayed, and next
    to it, customers: a task, a budget in washers, lots of words
  - parts now cost washers, at Palych's prices. The customer pays, the
    tech keeps the labor. And the change, with any luck

Added in version 1.5:
  - a fifth PixelBox-8 cartridge: Conveyor. You're the QC inspector:
    good parts pass, rejects don't. It has a hall of fame of its own
  - the Ironheads Forum now has polls: at last we learn how many bolts
    everyone has left

Added in version 1.4:
  - Bench repairs are now paid. In washers. If you fixed things before,
    your pay has been backdated
  - the Swap Meet opened on the Iron Web: tools, wallpaper and outfits
    for Server-tan. The seller's name is Palych, and he haggles
  - every day a new tower lands on the Bench. You don't have to fix it:
    just figure out what's broken. Every guest gets the same fault

Added in version 1.3:
  - the Bench now has a night shift: after dark people bring in what's
    too embarrassing by day. Two day jobs get you in
  - the Ironheads Forum now discusses your repairs. And not just repairs
  - the forum now has a private section. Members only
  - in winter it snows in IronOS. Exactly when, the calendar knows best

Added in version 1.2:
  - Repair Bench: a repair shop on your desktop. Six jobs, rank E to S:
    the PSU rocker switch, the film on the cooler, bent socket pins,
    bulging caps, the SOIC clip programmer and a hot air reflow
  - the Ironheads Forum in IronNavigator. The Moderator put up a quest board
  - a cat got out of TechnoCats and left tracks all over the system. Where
    he went, TechnoCats can't say yet
  - dmesg in the terminal is grumbling about some chip. Probably nothing
  - the bolt has a job now. But only those who put it back will find out

Added in version 1.1:
  - Server-tan's Diary: in her own words, how each server day went
  - Guest Radar: a world map showing where guests are from right now
  - IronMail: letters from Server-tan. And spam. Of course spam
  - Task Manager: right-click the taskbar. Not every process can be killed
  - word is, the leftover bolt isn't a leftover at all. Just a rumor

Listen:
  - ChipAmp: 9 chiptune tracks composed for IronOS,
    9 live Radio Paradise channels and Claude FM: lo-fi beats to code to

Test YOUR OWN computer:
  - IronInfo: what your browser knows about your rig + RAM/CPU tests
  - IronStress: roast the CPU and RAM, hunt for errors and throttling
  - Fuzzy Donut: load the GPU with hundreds of layers of fur

  These three load your computer, not the server. Fans spinning up is normal.

Plus ${ACH.length} achievements. Some are very secret.

Don't run rm -rf /. Or do. We don't judge.`,
  'bolt.txt': 'This is the leftover bolt.\nIt was left after the build. Origin: unknown.\nDo not discard: may come in handy.\n\nStatus: UNDEFINED.',
  'notes.txt': '',
};
registerApp({
  id: 'notepad', title: 'Notepad', icon: '📝', w: 600, h: 480, color: 'ghost',
  render(body, win, args) {
    
    
    const deskId = f => (f.startsWith('desk:') ? f.slice(5) : null);
    let file = args.desk && deskFile(args.desk) ? 'desk:' + args.desk : args.file || 'readme.txt';
    let goneName = '';
    const sel = h('select', { 'aria-label': 'File' });
    const fill = () => sel.replaceChildren(...Object.keys(DOCS).map(f => h('option', { value: f }, f)),
      ...deskFiles().filter(f => f.kind === 'txt').map(f => h('option', { value: 'desk:' + f.id }, `🖥️ ${f.name}`)),
      ...(deskId(file) && !deskFile(deskId(file)) ? [h('option', { value: file, disabled: true }, `🍙 ${goneName}`)] : []));
    fill();
    const ta = h('textarea', { spellcheck: 'false', 'aria-label': 'Text' });
    const status = h('span', {}, '');
    const pos = h('span', {}, 'Ln 1, Col 1');
    const save = h('button', { class: 'btn sm', type: 'button' }, '💾 Save');
    const revert = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--ghost)' } }, '↩ Revert');
    body.append(h('div', { class: 'np' }, h('div', { class: 'np-bar' }, sel, save, revert), ta, h('div', { class: 'np-status' }, status, pos)));
    const key = f => 'doc:en:' + f;
    function load(f) {
      const id = deskId(f), d = id && deskFile(id);
      if (id && !d) f = 'readme.txt';
      file = f; sel.value = f;
      if (d) {
        goneName = d.name;
        ta.value = deskText(id);
        win.setTitle(`${d.name} — Notepad`);
        status.textContent = 'Document from the desktop';
        return;
      }
      ta.value = store.get(key(f), null) ?? DOCS[f];
      win.setTitle(`${f} — Notepad`);
      status.textContent = store.get(key(f), null) != null ? 'Your copy (stored in the browser)' : 'Original';
    }
    sel.addEventListener('change', () => load(sel.value));
    save.addEventListener('click', () => {
      const id = deskId(file);
      if (id) {
        if (!setDeskText(id, ta.value)) { sfx.error(); status.textContent = 'The file is no longer on the desktop. Nowhere to save it.'; return; }
      } else store.set(key(file), ta.value);
      status.textContent = 'Saved in the browser ✔'; sfx.notify();
    });
    
    revert.addEventListener('click', () => { if (deskId(file)) { if (deskFile(deskId(file))) load(file); return; } store.set(key(file), null); load(file); });
    
    const offDesk = bus.on('deskfiles', () => {
      const id = deskId(file), d = id && deskFile(id);
      fill(); sel.value = file;
      if (d) { goneName = d.name; win.setTitle(`${d.name} — Notepad`); }
      else if (id) status.textContent = 'This file is gone from the desktop. The text is still here: copy it if you need it.';
    });
    ta.addEventListener('input', () => { status.textContent = 'Modified…'; });
    const upd = () => { const v = ta.value.slice(0, ta.selectionStart).split('\n'); pos.textContent = `Ln ${v.length}, Col ${v[v.length - 1].length + 1}`; };
    ta.addEventListener('keyup', upd); ta.addEventListener('click', upd);
    load(file);
    return { onArgs: a => { if (a.desk && deskFile(a.desk)) { fill(); load('desk:' + a.desk); } else if (a.file) load(a.file); }, cleanup: offDesk };
  },
});


const TRASH = [
  { name: 'leftover_bolt.obj', icon: '🔩', size: '2 KB', about: 'That very bolt. Can\'t be deleted: it\'ll come in handy. Probably.' },
  { name: 'gpu_driver_2019.exe', icon: '💾', size: '512 MB', about: 'The last driver everything worked with. Kept just in case.' },
  { name: 'my_overclocking_hopes.zip', icon: '🗜️', size: '0 B', about: 'Empty archive. Empty hopes.' },
  { name: 'old_thermal_paste.bak', icon: '🧴', size: '4 g', about: 'Dried out in 2021. Too good to toss.' },
  { name: 'mystery_cable.usb', icon: '🔌', size: '5 ft', about: 'Unknown cable. Fits nothing. Kept forever.' },
  { name: 'cable_mgmt_plan.docx', icon: '📄', size: '12 KB', about: 'Created 3 years ago. Never opened.' },
];
registerApp({
  id: 'trash', title: 'Recycle Bin', icon: '🗑️', w: 520, h: 400, color: 'ghost',
  render(body) {
    
    async function look(f) {
      const bolt = f.name.startsWith('leftover_bolt');
      const r = await dialog({ title: f.name, icon: f.icon, text: `${f.about} (${f.size})`, buttons: bolt ? [{ label: 'OK', value: true }, { label: '🫨 Shake the file', value: 'shake' }] : undefined });
      if (r === 'shake') dialog({ title: f.name, icon: '🔩', text: findPart('rod') ? 'The bolt\'s shank fell out. The file itself is still here: it still can\'t be deleted.' : 'The file rattles, but nothing else falls out.' });
    }
    const files = h('ul', { class: 'files' }, TRASH.map(f => h('li', {}, h('button', { type: 'button', title: f.name, onclick: () => look(f) },
      h('span', { class: 'fi' }, f.icon), f.name))));
    body.append(h('div', { class: 'trash' },
      h('div', { class: 'trash-bar' }, h('span', {}, `${TRASH.length} object(s)`),
        h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--danger)' }, onclick: empty }, '🔥 Empty Recycle Bin')), files));
    async function empty() {
      const ok = await dialog({ title: 'Confirm File Delete', icon: '⚠️', text: `Are you sure you want to permanently delete these ${TRASH.length} items?`, buttons: [{ label: 'Yes, delete', value: true }, { label: 'No', value: false }] });
      if (!ok) return;
      unlock('trash');
      dialog({ title: 'Error', icon: '🔩', error: true, text: 'Cannot delete leftover_bolt.obj: it\'ll come in handy. The other files stand with the bolt and are staying too.' });
    }
  },
});


const WALLS = [
  ['dots', 'Polka-Dot Sky', 'radial-gradient(rgba(255,255,255,.6) 22%,transparent 24%) 0 0/10px 10px,#9fd8ff'],
  ['sakura', 'Sakura', 'linear-gradient(160deg,#ffd6e8,#e3d4ff 55%,#c7e8ff)'],
  ['circuit', 'Mobo', 'linear-gradient(90deg,transparent 45%,#e7c76a 45% 52%,transparent 52%) 0 0/24px 24px,#1f6b4a'],
  ['night', 'Night', 'radial-gradient(1.5px 1.5px at 30% 40%,#fff 50%,transparent 51%) 0 0/24px 24px,#141033'],
  ['teal', 'Classic', '#008080'],
];

const BOLT_WALL = ['bolts', 'Not a Leftover', 'radial-gradient(circle at 12px 12px,#2b2140 2px,#d9b95c 3px 6px,transparent 7px) 0 0/28px 28px,#2b2140'];

const MAT_WALL = ['mat', 'Night Shift', 'radial-gradient(circle at 78% 0,rgba(255,236,170,.45),transparent 60%),linear-gradient(90deg,rgba(255,255,255,.12) 1px,transparent 1px) 0 0/11px 11px,linear-gradient(0deg,rgba(255,255,255,.12) 1px,transparent 1px) 0 0/11px 11px,#17323f'];

const SHOP_WALLS = {
  market: ['Swap Meet', 'radial-gradient(circle at 12px 14px,#f6dc8c 0 3px,transparent 4px) 0 0/30px 28px,radial-gradient(circle at 22px 6px,#ff8a65 0 3px,transparent 4px) 0 0/30px 28px,#35505a'],
  tape: ['Blue Electrical Tape', 'repeating-linear-gradient(-12deg,#2f6fd6 0 12px,#245fc0 12px 14px,#3a7de6 14px 26px,#245fc0 26px 28px)'],
  paste: ['Thermal Paste', 'repeating-radial-gradient(circle at 62% 56%,rgba(110,114,132,.35) 0 4px,transparent 4px 9px),#b4b8c6'],
};
registerApp({
  id: 'settings', title: 'Control Panel', icon: '⚙️', w: 560, h: 600, color: 'mint',
  render(body) {
    const root = h('div', { class: 'set' });
    body.append(root);
    function seg(key, opts) {
      return h('div', { class: 'seg' }, opts.map(([v, label]) => h('button', { type: 'button', class: settings[key] === v ? 'on' : '', onclick: () => saveSettings({ [key]: v }) }, label)));
    }
    function tog(key, label) {
      return h('label', { class: 'toggle' }, label, h('input', { type: 'checkbox', checked: !!settings[key], onchange: e => saveSettings({ [key]: e.target.checked }) }));
    }
    function render() {
      root.replaceChildren(
        h('fieldset', {}, h('legend', {}, '🖼️ Wallpaper'),
          h('div', { class: 'walls' }, [...WALLS, ...(questSeen() ? [BOLT_WALL] : []), ...(shiftComplete() ? [MAT_WALL] : []),
            ...itemsOf('wall').filter(i => hasItem(i.id) && SHOP_WALLS[i.wall]).map(i => [i.wall, ...SHOP_WALLS[i.wall]])].map(([id, label, bg]) => h('button', { type: 'button', class: settings.wallpaper === id ? 'on' : '', style: { background: bg }, onclick: () => saveSettings({ wallpaper: id }) }, label)),
            questSeen() ? null : h('button', { type: 'button', style: { background: '#3a3350' }, onclick: () => toast({ icon: '🔒', title: 'Earn this wallpaper first', text: 'They say a hint comes in the mail.' }) }, '🔒 ???'))),
        h('fieldset', {}, h('legend', {}, '🌗 Theme'), seg('theme', [['auto', 'System'], ['light', 'Light'], ['dark', 'Dark'], ...(flashed() ? [['phosphor', '📟 Phosphor']] : [])])),
        h('fieldset', {}, h('legend', {}, '✨ Effects'),
          tog('petals', 'Sakura petals'),
          
          nySeason() ? h('label', { class: 'toggle' }, '❄️ Desktop snow and snowdrift', h('input', { type: 'checkbox', checked: settings.snow !== false, onchange: e => saveSettings({ snow: e.target.checked }) })) : null,
          tog('crt', 'CRT monitor effect'), tog('rgb', 'RGB mode (+30% FPS)'), tog('saver', '"Flying Bolts" screensaver'), 
          ...(live.mode === 'live' ? [tog('cursorsShow', 'Show other guests\' cursors'), tog('cursorsShare', 'Share my cursor')] : [tog('cursorsSim', 'Other guests\' cursors (simulation)')]),
          tog('fastboot', 'Fast boot (skip POST)'),
          
          pawsDone() ? h('label', { class: 'toggle' }, '🐈 Barsik on the windows', h('input', { type: 'checkbox', checked: settings.deskcat !== false, onchange: e => saveSettings({ deskcat: e.target.checked }) })) : null),
        h('fieldset', {}, h('legend', {}, '🧹 Reset'),
          h('p', { class: 'muted', style: { margin: '0 0 10px' } }, 'Resets settings, achievements and notes. Server-tan won\'t forget you: she only remembers food.'),
          h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--danger)' }, onclick: async () => {
            const ok = await dialog({ title: 'Reset', icon: '🧹', text: 'Are you sure you want to reset everything stored in this browser?', buttons: [{ label: 'Reset', value: true }, { label: 'Cancel', value: false }] });
            if (ok) { const keepNick = store.get('nick'); store.clear(); store.set('nick', keepNick); bus.emit('reset'); resetAch(); resetSettings(); toast({ icon: '🧹', title: 'All reset', text: 'Like you were never here.' }); }
          } }, 'Reset all')));
    }
    render();
    const offs = [bus.on('settings', render), bus.on('quest', render), bus.on('paws', render), bus.on('flash', render), bus.on('repairs2', render), bus.on('shop', render)];
    return () => offs.forEach(f => f());
  },
});


registerApp({
  id: 'achievements', title: 'Achievements', icon: '🏆', w: 640, h: 560, color: 'lemon',
  render(body) {
    const root = h('div', { class: 'ach' });
    body.append(root);
    function render() {
      const n = count(), total = ACH.length;
      
      const secret = ownedSecrets();
      const season = SEASON_ACH.filter(a => nySeason() || hasSeasonAch(a.id));
      root.replaceChildren(
        h('div', { class: 'ach-prog' }, h('span', {}, `🏆 ${n} of ${total}`), h('div', { class: 'bar' }, h('i', { style: { width: (n / total * 100) + '%', '--c': 'var(--lemon)' } }))),
        
        h('div', { class: 'ach-top', style: { margin: '0 0 10px' } },
          h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--sky)' }, onclick: () => open('passport') }, '🪪 Ironhead Passport'),
          h('small', { class: 'muted' }, 'Rank, stamps and cat in one picture')),
        h('div', { class: 'ach-grid' }, ACH.map(a => has(a.id)
          ? h('div', { class: 'badge' }, h('span', { class: 'bi' }, a.icon), h('div', {}, h('b', {}, a.title), h('small', {}, a.desc)))
          : h('div', { class: 'badge locked' }, h('span', { class: 'bi' }, a.icon), h('div', {}, h('b', {}, '???'), h('small', {}, a.hint || 'Secret achievement'))))),
        ...(secret.length ? [h('div', { class: 'ach-grid' }, secret.map(a => h('div', { class: 'badge', style: { background: '#2b2140', color: '#ffd76a' } },
          h('span', { class: 'bi' }, a.icon), h('div', {}, h('b', {}, a.title), h('small', {}, a.desc), h('small', {}, 'Ultra-secret · off the list')))))] : []),
        
        ...(season.length ? [h('div', { class: 'ach-sub' }, '❄️ Seasonal · not in the total'), h('div', { class: 'ach-grid' }, season.map(a => hasSeasonAch(a.id)
          ? h('div', { class: 'badge season' }, h('span', { class: 'bi' }, a.icon), h('div', {}, h('b', {}, a.title), h('small', {}, a.desc)))
          : h('div', { class: 'badge season locked' }, h('span', { class: 'bi' }, a.icon), h('div', {}, h('b', {}, '???'), h('small', {}, a.hint)))))] : []));
    }
    render();
    return bus.on('ach', render);
  },
});


registerApp({
  id: 'welcome', title: 'Welcome', icon: '👋', w: 520, h: 'auto', color: 'sky', noExplore: true,
  render(body, win) {
    body.append(h('div', { class: 'welcome' },
      h('h3', {}, 'Hi! This is IronOS 🌸'),
      h('p', { style: { margin: 0 } }, 'It\'s home to ', h('b', {}, 'Server-tan'), live.mode === 'live' ? ', a tamagotchi who feels this site\'s real server: its CPU, RAM, temperature and uptime. Feed her, pat her head, keep her from getting sad. Everyone online right now sees her.'
        : ', a tamagotchi who feels her server: its CPU, RAM, temperature and uptime. This is a showcase, so there\'s no real server here: the server and the other guests are simulated in your browser. Feed her, pat her head, keep her from getting sad. She remembers you between visits.'),
      h('ul', {},
        h('li', {}, 'Double-click an icon to open it (on a phone, a single tap).'),
        h('li', {}, 'In Terminal, type ', h('kbd', {}, 'help'), '. Or ', h('kbd', {}, 'neofetch'), '. Or something dangerous.'),
        h('li', {}, 'Right-click the desktop to open a menu.'),
        h('li', {}, `${ACH.length} achievements here. Rumors tell of a secret code from the 2000s…`)),
      h('div', { class: 'msg-btns' },
        h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--sakura)' }, onclick: () => { win.close(); open('pet'); } }, '🌸 Meet Server-tan'),
        h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => win.close() }, 'Got it'))));
  },
});

registerApp({
  id: 'about', title: 'About IronOS', icon: 'ℹ️', w: 420, h: 'auto', color: 'grape', noExplore: true,
  render(body) {
    const av = h('div', { style: { width: '96px', height: '96px', borderRadius: '50%', overflow: 'hidden', border: '3px solid var(--line)', flex: 'none' } }, avatarEl());
    body.append(h('div', { class: 'msg' },
      h('div', { class: 'msg-row' }, av, h('div', {},
        h('h3', { style: { margin: '0 0 4px' } }, `IronOS ${VERSION}`),
        h('div', { class: 'muted' }, 'Build 2026.12 "Showcase"'),
        h('div', {}, `Mode: ${live.mode === 'live' ? 'connected to the real server' : live.wasLive ? 'demo' : 'standalone (a showcase with no server)'}`))),
      h('p', { style: { margin: 0 } }, 'A retro OS in the browser by Iron Lady-sama. No frameworks, no images: everything is drawn in code, all music is synthesized on the fly, the backend is plain Python.'),
      h('p', { class: 'muted', style: { margin: 0, fontSize: '.85rem' } }, 'Built together with Claude Code. Country flags: Twemoji (CC-BY 4.0). Radio: Radio Paradise; Claude FM is Anthropic\'s stream on YouTube. Weather: Open-Meteo. Land outlines on the radar: Natural Earth (public domain).'),
      h('p', { class: 'muted', style: { margin: 0, fontSize: '.85rem' } }, 'The source code is open: ', h('a', { href: 'https://github.com/Rom1ko315/zhelezo-os', target: '_blank', rel: 'noopener' }, 'github.com/Rom1ko315/zhelezo-os'), '. Code license: GNU AGPL version 3. Server-tan is a character by Rom1ko315, created with the help of AI and not covered by the AGPL: see CHARACTER.md for the terms.')));
  },
});
