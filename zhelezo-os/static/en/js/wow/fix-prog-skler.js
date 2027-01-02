

import { frame, h, s, fill } from './fix-prog-kit.js';
import { isNarrow } from '../util.js';
import { noise, tone } from '../sound.js';
import * as K from './fix-prog-skler-core.js';


function drawKey(kind = 'pass', cls = '') {
  const face = { pass: [s('path', { class: 'f', d: 'M20 25c-3-4-9-4-14-9 0 9 8 13 14 10 6 3 14-1 14-10-5 5-11 5-14 9z' }), s('circle', { class: 'f', cx: 15, cy: 15, r: 1.9 }), s('circle', { class: 'f', cx: 25, cy: 15, r: 1.9 })],
    bald: [s('circle', { class: 'f', cx: 15, cy: 17, r: 1.9 }), s('circle', { class: 'f', cx: 25, cy: 17, r: 1.9 }), s('path', { class: 'l', d: 'M14 25q6 5 12 0' })],
    specs: [s('circle', { class: 'l', cx: 14, cy: 18, r: 4.2 }), s('circle', { class: 'l', cx: 26, cy: 18, r: 4.2 }), s('path', { class: 'l', d: 'M18 17h4M16 28h8' })] }[kind];
  return s('svg', { viewBox: '0 0 76 44', class: 'sk-key ' + cls, 'aria-hidden': 'true' }, s('circle', { class: 'l', cx: 20, cy: 21, r: 17 }), s('path', { class: 'l', d: 'M37 21h34M71 21v11M61 21v9' }), face);
}
const KEYNAME = { pass: 'Note: key with a mustache', bald: 'Note: key with no mustache', specs: 'Note: key with glasses' };
const MARK = { ok: ['✓', 'fine'], warn: ['!', 'suspicious'], bad: ['✕', 'bad'] };


function drawChips() {
  const legs = (x, y) => s('path', { class: 'sk-leg', d: [0, 1, 2, 3].map(i => `M${x + 16 + i * 20} ${y - 7}v86`).join('') }), chip = (x, y, fill) => s('rect', { class: 'sk-chip', x, y, width: 92, height: 72, rx: 8, fill });
  return s('svg', { viewBox: '0 0 400 176', class: 'sk-chips', 'aria-hidden': 'true' }, s('rect', { class: 'sk-pcb', x: 4, y: 4, width: 392, height: 168, rx: 14 }), s('path', { class: 'sk-tr', d: 'M150 60h40v40h56M150 84h20v40h76M20 30h40v20M380 150h-30v-24M200 20v24h60' }),
    legs(54, 46), chip(54, 46, '#cdb8ff'), s('path', { class: 'sk-ink', d: 'M100 66c-8-6-18-6-26-3v28c8-3 18-3 26 3 8-6 18-6 26-3V63c-8-3-18-3-26 3zM100 66v28' }), legs(246, 46), chip(246, 46, '#fff3a8'),
    s('circle', { cx: 292, cy: 84, r: 18, class: 'sk-ink' }), s('path', { class: 'sk-ink', d: 'M272 74h40M278 73c0-12 28-12 28 0M285 84h.5M299 84h.5M286 93q6 4 12 0' }), s('rect', { x: 62, y: 132, width: 76, height: 20, rx: 6, fill: '#fffaf5' }), s('text', { x: 100, y: 146 }, 'BIOS'), s('rect', { x: 212, y: 132, width: 160, height: 20, rx: 6, fill: '#fffaf5' }), s('text', { x: 292, y: 146 }, 'keyboard controller'),
    s('path', { class: 'sk-wire w-clip', d: 'M100 40C100 14 60 22 40 4' }));
}

export function mount(kit, row, opts = {}) {
  const P = frame(kit, row, { steps: ['Owner', 'Tool', 'Backup', 'Notes', 'Check', 'One more'] }), { btn, acts } = P;
  let st = K.begin(opts.rnd || Math.random), busy = false;
  
  function act(m, el, quiet) { const was = st.step, r = K.move(st, m); st = r.s; if (!quiet || r.code !== 'ok') P.tell(st.step === was ? el : null, r.say, { ok: 'ok', early: 'early', no: 'no' }[r.code] || '', el?.classList.contains('sk-tool') ? { below: true } : {}); return r; }

  
  function proofs(verb, data, seen) {
    return h('div', { class: 'sk-cards' }, K.PROOFS.map(k => {
      const [icon, name] = K.NAME[k], text = h('span'), dot = h('i', { class: 'sk-mark' }), card = h('button', { type: 'button', class: 'sk-card', onclick: () => { act(`${verb}:${k}`, card); paint(); if (verb === 'see' && st.seen.length === 1) P.client('It\'s mine! What is this, an interrogation?'); } }, h('span', { 'aria-hidden': 'true' }, icon), text, dot);
      const paint = () => { const on = seen().includes(k), [value, tone] = data[k]; card.className = 'sk-card ' + (on ? 't-' + tone : 'dim'); fill(text, h('small', {}, name), h('b', {}, on ? value : 'Look')); dot.textContent = on ? MARK[tone][0] : '?'; dot.setAttribute('aria-hidden', String(!on)); if (on) { dot.setAttribute('role', 'img'); dot.setAttribute('aria-label', MARK[tone][1]); } };
      paint(); return card;
    }));
  }
  function who() {
    const take = btn('🤝 Real owner, take it', 'mint', () => { if (act('take', take).code === 'ok') { P.client(''); tool(); } }), no = btn('✋ Refuse', 'sakura', () => act('refuse', no));
    P.show(0, 'I only remove a password for the owner. Open the three cards and decide if this is his laptop.', h('div', { class: 'sk-duo' }, P.laptop([h('span', { class: 'sk-zzz', 'aria-hidden': 'true' }, '🔒'), h('b', {}, 'Settings locked'), 'The owner remembers the password. Half of it.']), proofs('see', K.FIRST, () => st.seen)), acts(take, no));
  }

  
  function tool() {
    const art = drawChips(), card = (m, icon, name, what) => { const b = h('button', { type: 'button', class: 'sk-tool', onclick: () => { const r = act(m, b); art.classList.toggle('clip', m === 'clip'); if (r.code === 'ok') copy(); } }, h('span', { 'aria-hidden': 'true' }, icon), h('b', {}, name), h('small', {}, what)); return b; };
    P.show(1, 'He\'s the real owner! Now decide what to read with: the password is guarded by just one of these two.', art, h('div', { class: 'sk-tools' }, card('clip', '🦎', 'Old Gecko clip', 'reads BIOS'), card('prog', '🎛️', 'Controller programmer', 'reads the keyboard controller')));
  }

  
  function copy() {
    const all = st.d.notes, mini = name => { const cells = all.slice(0, 18).map(x => h('i', { class: 'sk-c' + x.hue })); return { cells, el: h('div', { class: 'sk-read' }, name, h('div', { 'aria-hidden': 'true' }, cells)) }; }, a = mini('Read 1'), b = mini('Read 2'), same = h('div', { class: 'sk-same', 'aria-hidden': 'true' }, '?'), slot = acts();
    const wipe = btn('🧽 Wipe the password', 'sakura', () => { if (!busy) act('wipe', wipe); }), save = btn('💾 Read twice and save', 'mint', () => {
      if (busy) return; busy = true; if (document.activeElement === save) P.view.focus({ preventScroll: true }); wipe.hidden = save.hidden = true; noise(0.5, { vol: 0.05, hp: 900, lp: 3000 });
      P.run({ ms: 1700, at: slot, tick: k => { const n = k * 2 * a.cells.length; [a, b].forEach((r, j) => r.cells.forEach((c, i) => c.classList.toggle('in', i < n - j * a.cells.length))); }, end: () => { same.textContent = '='; same.classList.add('ok'); P.later(() => { busy = false; act('copy', null); P.badge('💾 Backup in safe'); board(); }, P.calm ? 0 : 650); } });
    });
    slot.append(save, wipe);
    P.show(2, 'There\'s the guard: the keyboard controller. What do we do first?', h('div', { class: 'sk-reads' }, a.el, same, b.el), slot);
  }

  
  function board() {
    const first = st.step === 'first', els = {}, num = h('div', { class: 'sk-num' }), place = h('div');
    const note = x => {
      const el = els[x.id] = h('button', { type: 'button', class: 'sk-note sk-c' + x.hue + (x.worn ? ' worn' : ''), style: { '--r': x.tilt + 'deg' }, onclick: () => tear(x, el) }, h('span', { class: 'sk-pap' }, x.key ? drawKey(x.key) : [h('em', { 'aria-hidden': 'true' }, x.pic), h('span', {}, x.text)]));
      el.setAttribute('aria-label', x.key ? KEYNAME[x.key] : `Note: ${x.text}`); if (first && x.id === st.d.point) { el.classList.add('point'); el.append(h('span', { class: 'sk-here' }, '🌸 this one!')); }
      if (st.off.includes(x.id)) gone(x.id); return el;
    };
    const gone = id => { const el = els[id]; el.classList.add('off'); el.classList.remove('hot', 'point'); el.querySelector('.sk-here')?.remove(); el.setAttribute('aria-label', 'Empty spot'); };
    const count = () => { num.textContent = `removed: ${K.taken(st)}`; };
    function tear(x, el) {
      const r = act('tear:' + x.id, el, true);
      if (r.code === 'ok') { gone(x.id); el.classList.add('fall'); noise(0.16, { vol: 0.12, hp: 1600, lp: 9000 }); tone(500 + K.taken(st) * 45, 0.07, { type: 'triangle', vol: 0.07, at: 0.05 }); count(); P.say(first ? r.say : `${r.say}. Keep looking: keys with mustaches.`); }
      else if (r.code === 'no') { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
    }
    const list = where => h('div', { class: 'sk-notes' }, st.d.notes.filter(x => x.place === where).map(note));
    function log(open) {
      if (open) return fill(place, h('div', { class: 'sk-log' }, h('b', {}, '📜 The log'), list('log')));
      const roll = h('button', { type: 'button', class: 'sk-roll' + (st.fails > 1 ? ' tip-blink' : ''), onclick: () => { const r = act('roll', roll); if (r.code !== 'ok') return; noise(0.3, { vol: 0.08, hp: 700, lp: 4000 }); log(true); P.say(r.say + ' Look for the same mustache.'); place.querySelector('.sk-note')?.focus({ preventScroll: true }); place.scrollIntoView({ block: 'nearest' }); } }, h('span', { 'aria-hidden': 'true' }, '📜'), h('span', {}, h('b', {}, 'The log'), h('small', {}, 'rolled up')));
      return fill(place, roll);
    }
    const go = btn('⚡ Write and power on', 'mint', () => {
      const r = act('write', go); if (st.step === 'shut') return shut(); if (st.step === 'open') return opened();
      if (r.hint) { els[r.hint].classList.add('hot'); els[r.hint].scrollIntoView({ block: 'center' }); } return undefined;
    });
    const want = h('div', { class: 'sk-want' }, h('b', {}, 'WANTED'), drawKey(), h('span', {}, 'key with a mustache'), h('small', {}, 'All copies of the password are drawn the same. The color of the paper means nothing.'));
    count(); log(st.log);
    P.show(3, first ? 'Here\'s the guard\'s memory. I\'ve already found the password! It\'s one note, I\'m sure. Tear it off and we power on.' : st.fails > 1 ? 'No mustaches left on the board. So it writes somewhere else too. What\'s that roll under the board?' : 'Look for all the matching ones. Tear off the keys with mustaches, leave the rest alone. How many there are, nobody knows.',
      h('div', { class: 'sk-desk' }, h('div', { class: 'sk-side' }, want, num, go), h('div', { class: 'sk-cork' }, list('board'), place)));
    if (st.fails > 1 && !st.log && isNarrow()) place.scrollIntoView({ block: 'center' });      
  }

  
  function shut() {
    const one = st.fails < 2, back = btn(one ? '↩ Restore backup and find them all' : '🔎 Keep looking', 'mint', () => { const r = K.move(st, 'back'); st = r.s; board(); });
    back.dataset.first = ''; tone(180, 0.22, { type: 'sawtooth', vol: 0.07 }); tone(140, 0.3, { type: 'sawtooth', vol: 0.07, at: 0.2 });
    P.show(4, one ? 'Oops. They don\'t match.' : 'No match again! But it\'s having doubts.', P.laptop([h('div', { class: 'sk-row', 'aria-hidden': 'true' }, one ? drawKey('pass', 'gone') : h('b', {}, '📌'), h('b', {}, '≠'), drawKey()), h('b', {}, 'The password notes don\'t match'), one ? 'Error: it\'s empty here, but there\'s a key there.' : 'Error: the board is empty, but I remember a mustache.'], 'bad'),
      P.talk(one ? 'That one\'s on me. I found one note and got excited. But it wrote the password down several times and checks the records against each other. Good thing there\'s a backup: I\'ll put everything back the way it was.' : 'Nothing\'s broken, the backup\'s still there. There\'s just more of it somewhere. It doesn\'t only write on the board.'), acts(back));
  }

  
  function opened() {
    const again = btn('🧠 Run it again', 'lemon', () => act('again', again)), disk = btn('💽 Open the disk too', 'sky', () => act('disk', disk)), give = btn('💻 Return laptop', 'mint', () => { act('give', null); two(); });
    give.dataset.first = ''; P.chime([523, 659, 784, 1047]); P.client('It let me in! Me! Into my own settings!');
    P.show(4, `It's open! There were ${K.count(st)} notes. You can hand it over.`, P.laptop([h('b', {}, '⚙️ Settings open'), h('ul', { class: 'sk-menu' }, [['Password', 'not set'], ['Brightness', 'seven'], ['Disk', '🔒 its own lock']].map(([a, b]) => h('li', {}, h('span', {}, a), h('b', {}, b))))], 'good'),
      P.talk('And nobody ever learned the password itself. Not you, not me, not the owner. We only took down the notes about it.'), acts(give, again, disk));
  }

  
  function two() {
    const d = K.second(st), deny = btn('✋ Refuse', 'sakura', () => { if (act('deny', deny).code === 'ok') end(); }), go = btn('🧠 Run Forgetful', 'mint', () => act('run', go));
    P.client(d.hi);
    P.show(5, 'One more laptop, also with a password. Look at the cards and decide: run it or refuse?', h('div', { class: 'sk-duo sk-two' }, P.laptop([h('span', { class: 'sk-zzz', 'aria-hidden': 'true' }, '🔒'), h('b', {}, 'Settings locked'), 'Owner, is that you?'], 'off'), proofs('also', d, () => st.seen2)), acts(go, deny));
  }
  function end() {
    const d = K.second(st);
    P.sheet({ pic: h('div', { class: 'sk-pair' }, h('div', {}, h('span', { 'aria-hidden': 'true' }, '💻🔓'), 'His own: open'), h('div', {}, h('span', { 'aria-hidden': 'true' }, '💻🏠'), 'The other: awaiting owner')),
      talk: [P.talk(K.refusal(st) + ' And a good workshop pays for an honest "no" too.'), P.talk(d.bye, row.who)],
      cant: ['It doesn\'t find out the password, it only erases the record of it.', 'It doesn\'t open the disk: encryption and the disk password stay.', 'It doesn\'t work remotely: you need the board on the bench and a programmer.', 'Tested on real hardware with one controller series. The second is still an experiment: there the erase touches the serial number, so never without a backup. It doesn\'t know any others.', 'It doesn\'t know whose laptop it is. A human decides that.'],
      did: ['The number of copies varies, and the controller checks them against each other. The program finds all of them itself, in the log too.', 'If it finds nothing, it changes nothing.'],
      made: ['The board, the notes and the key with a mustache. The real record looks different, and we chose not to show it.', 'How many copies there are, and where. Usually there are fewer: a couple of full ones and a few partial ones, though a dozen has been seen too. And not every controller has a log.', 'The three evidence cards. The program doesn\'t interrogate the laptop, it asks you to take only your own, or one whose owner agrees.', 'Server-tan\'s mistake. But not removing all the copies is a common cause of this trouble in real life too.', 'The double read is a habit of our workshop. The program asks for one thing: save a backup before writing.', 'The customer and both laptops.'],
      text: 'Server-tan: "A lock that gets removed for just anyone doesn\'t lock anything."' });
  }

  who();
  return { cleanup: P.cleanup };
}
