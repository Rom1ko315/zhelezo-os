


import { h } from '../util.js';
import { sfx, tone, noise } from '../sound.js';
import { fill } from '../extra.js';
import { ding } from '../os12.js';
import { markCaramel } from '../os13.js';
import { hasItem } from '../wallet.js';

const rnd = n => Math.floor(Math.random() * n);
const beep = () => tone(2300, 0.35, { type: 'square', vol: 0.07 });
const hiss = (d = 0.3) => noise(d, { vol: 0.07, hp: 2500, lp: 9000 });
const clack = () => { noise(0.03, { vol: 0.1, hp: 1800, lp: 6000 }); tone(180, 0.03, { type: 'sine', vol: 0.08 }); };
const toolRow = (list, cur, pick) => list.map(([id, label]) =>
  h('button', { class: 'ws-tool' + (cur === id ? ' on' : ''), type: 'button', 'aria-pressed': String(cur === id), onclick: () => pick(id) }, label));


const KB_ROWS = [['QWERTYUIOP', 4], ['ASDFGHJKL', 5], ['ZXCVBNM', 6]];     
const PANGRAM = 'the quick brown fox jumps over the lazy dog and my tea';
const JUNK = ['a tea leaf', 'a cookie crumb', 'a paper clip', 'a tuft of fur', 'a sesame seed', 'a bit of pencil lead'];
function sceneTea({ stage, say, done, every, later }) {
  const keys = [];
  KB_ROWS.forEach(([str, start], row) => [...str].forEach((ch, n) => keys.push({ ch, row, col: start + n * 2, span: 2 })));
  const SPACE = keys.length;
  keys.push({ ch: ' ', row: 3, col: 8, span: 12 });
  const near = (a, b) => (a.row === b.row && Math.abs(a.col - b.col) === 2) || (Math.abs(a.row - b.row) === 1 && Math.abs(a.col - b.col) <= 1);
  const fresh = what => ({ st: 'caramel', need: 1, scrub: 0, baked: false, opened: false, junk: what });
  
  const puddle = [rnd(SPACE)];
  while (puddle.length < 5) {
    const cand = keys.map((_, i) => i).filter(i => i < SPACE && !puddle.includes(i) && puddle.some(j => near(keys[i], keys[j])));
    puddle.push(cand[rnd(cand.length)]);
  }
  const junk = JUNK.slice().sort(() => Math.random() - 0.5);
  const spots = new Map(puddle.map((i, n) => [i, fresh(junk[n])]));
  spots.set(SPACE, fresh('a stabilizer in syrup and a lemon wedge'));
  const cap = keys.map(k => k.ch);                 
  let tool = 'puller', hand = null, tray = [], crumbs = 0, busy = false, finished = false, lastHiss = 0, wrong = new Set();
  const name = ch => (ch === ' ' ? 'spacebar' : `"${ch}"`);

  const line = h('span', {}, '');
  const out = h('div', { class: 'ws-kbd-out', 'aria-live': 'off' }, line, h('i', {}));
  const board = h('div', { class: 'ws-kbd' });
  const btns = keys.map((k, i) => {
    const b = h('button', { class: 'ws-key', type: 'button', style: { gridColumn: `${k.col} / span ${k.span}`, gridRow: String(k.row + 1) } });
    b.dataset.i = i;
    return b;
  });
  board.append(...btns);
  const tools = h('div', { class: 'ws-tools' });
  const trayBox = h('div', { class: 'ws-tray' });
  const left = h('small', { class: 'muted' }, '');
  const testBtn = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--mint)' } }, '⌨️ Typing test');
  const TOOLS = [['puller', '🗜️ Keycap puller'], ['water', '💧 Warm water'], ['brush', '🪥 Brush'], ['ipa', '🧪 Isopropyl'], ['dryer', '💨 Hot air']];
  const TOOL_SAY = {
    puller: 'Keycap puller in hand. For pulling keys that stick.',
    water: 'Warm water. Sugar dissolves in water, not in alcohol.',
    brush: 'Brush. That very toothbrush, from MacGyver: after the socket, it does keyboards now. Scrub the soaked spots with it: drag the mouse, drag a finger, or just click.',
    ipa: 'Isopropyl alcohol. Displaces water and flashes off in seconds.',
    dryer: 'Hot air. The customer gave it three days of that. You sure?',
  };

  function paint() {
    btns.forEach((b, i) => {
      const sp = spots.get(i), on = cap[i] != null;
      b.className = 'ws-key' + (i === SPACE ? ' space' : '') + (on ? '' : ' off') + (sp && on && sp.st !== 'dry' ? ' sticky' : '')
        + (sp && !on ? ' ' + sp.st + (sp.baked && sp.st === 'caramel' ? ' baked' : '') : '') + (wrong.has(i) ? ' wob' : '');
      b.textContent = on && cap[i] !== ' ' ? cap[i] : '';
      b.style.setProperty('--p', String(sp ? sp.scrub : 0));
      b.setAttribute('aria-label', on ? `Key: ${name(cap[i])}${sp && sp.st !== 'dry' ? ', sticky' : ''}` : `Empty spot${i === SPACE ? ' for the spacebar' : ''}`);
    });
    board.classList.toggle('brushing', tool === 'brush' && hand == null);
    fill(tools, toolRow(TOOLS, hand == null ? tool : '', id => { tool = id; hand = null; say(TOOL_SAY[id]); paint(); }));
    const order = tray.slice().sort((a, b) => (a === ' ') - (b === ' ') || a.localeCompare(b, 'en'));
    fill(trayBox, order.length ? order.map(ch => h('button', { class: 'ws-key in-tray' + (ch === ' ' ? ' space' : '') + (hand === ch ? ' on' : ''), type: 'button', 'aria-pressed': String(hand === ch),
      onclick: () => { if (busy || finished) return; hand = hand === ch ? null : ch; say(hand ? `In hand: ${name(ch)}. Pick an empty spot.` : 'Key\'s back in the tray.'); paint(); } }, ch === ' ' ? 'spacebar' : ch))
      : h('small', { class: 'muted' }, 'empty'));
    const dirty = [...spots.values()].filter(s => s.st !== 'dry').length;
    left.textContent = dirty ? `Sticky spots: ${dirty}` : tray.length ? 'No sticky spots left. Just put the keys back.' : 'All clean and back together.';
  }

  function scrub(i, d) {
    const sp = spots.get(i);
    if (busy || finished || !sp || cap[i] != null || sp.st !== 'soaked') return;
    sp.scrub = Math.min(1, sp.scrub + d);
    if (performance.now() - lastHiss > 90) { lastHiss = performance.now(); noise(0.05, { vol: 0.05, hp: 1500, lp: 5000 }); }
    btns[i].style.setProperty('--p', String(sp.scrub));
    if (sp.scrub >= 1) { sp.st = 'wet'; say('Scrubbed down to the plastic. Only water left: isopropyl drives it out.'); paint(); }
  }
  function bake(sp) {
    sp.st = 'caramel'; sp.need = 2; sp.baked = true; sp.scrub = 0;
    noise(0.5, { vol: 0.05, hp: 600, lp: 2400 }); markCaramel();
    say('"You didn\'t dry it. You caramelized it." The spot went dark and set into hard candy: it\'ll take twice the water now.');
  }
  function place(i) {
    const sp = spots.get(i);
    if (cap[i] != null) return say('That spot\'s taken. Keys go on empty spots.');
    if ((hand === ' ') !== (i === SPACE)) return say(hand === ' ' ? 'The spacebar fits nowhere but its own spot: it\'s long and rides on a stabilizer.' : 'A letter key in the spacebar\'s spot rattles around like a bolt in an empty case.');
    if (sp.st !== 'dry') return say(sp.st === 'wet' ? 'No key goes onto a wet spot: you\'d seal a swamp under the keycap. Isopropyl first.'
      : sp.st === 'soaked' ? 'There\'s a sweet puddle here. Scrub it out with the brush first.' : 'Don\'t put a key back onto caramel: it\'ll stick again, and this time for good.');
    cap[i] = hand; tray = tray.filter(c => c !== hand); hand = null; clack();
    say(tray.length ? `Clack. Left in the tray: ${tray.length}.` : 'Clack. The tray\'s empty. Time for the typing test.');
    paint();
  }
  function hit(i) {
    if (busy || finished) return;
    if (hand != null) return place(i);
    const sp = spots.get(i), on = cap[i] != null, k = keys[i];
    const under = 'The key\'s clean on top. It\'s sticky underneath: pull it with the puller first.';
    if (tool === 'puller') {
      if (!on) say('Already empty here: the key\'s in the tray.');
      else if (!sp) say('The puller won\'t take a clean key. If it works, don\'t touch it.');
      else {
        tray.push(cap[i]); cap[i] = null; wrong.delete(i); tone(520, 0.04, { vol: 0.07 });
        if (!sp.opened) { sp.opened = true; say(i === SPACE ? `Spacebar's off. Under it: ${sp.junk}. So the tea had lemon in it.` : `The puller clicks and ${name(k.ch)} goes into the tray. Under it: amber caramel and ${sp.junk}.`); }
        else say(sp.st === 'dry' ? 'Key pulled. The spot under it is clean and dry.' : 'Key pulled.');
      }
    } else if (tool === 'dryer') {
      if (on && (!sp || sp.st === 'dry')) say('A warm key. Pleasant, but useless.');
      else if (on || sp.st === 'caramel' || sp.st === 'soaked') bake(sp);
      else say(sp.st === 'wet' ? 'Hot air won\'t drive the water out: it just goes deeper, under the membranes. Isopropyl displaces it by itself.' : 'It\'s dry here. You can put the hot air far away. For good.');
    } else if (on) say(sp && sp.st !== 'dry' ? under : 'This key is fine. It doesn\'t need anything.');
    else if (tool === 'water') {
      if (sp.st === 'caramel') {
        sp.need--; tone(300, 0.08, { type: 'sine', vol: 0.08, slide: 520 });
        if (sp.need > 0) say('The candy only softened on top: it\'s been baked with hot air. More water.');
        else { sp.st = 'soaked'; sp.baked = false; say('Warm water dissolved the sugar: the caramel is syrup now. Brush next.'); }
      } else say(sp.st === 'soaked' ? 'Already soaked. Brush next.' : sp.st === 'wet' ? 'It\'s clean here, just wet. A keyboard has no use for extra water.' : 'Already clean and dry here. Don\'t start over.');
    } else if (tool === 'brush') {
      if (sp.st === 'soaked') return scrub(i, 0.34);
      if (sp.st !== 'caramel') say('Already clean here. The brush has done its bit.');
      else {
        const nb = i === SPACE ? [] : keys.map((_, j) => j).filter(j => j < SPACE && !spots.has(j) && near(keys[j], k));
        if (crumbs < 2 && nb.length) {
          crumbs++;
          const j = nb[rnd(nb.length)];
          spots.set(j, fresh('shards of that same caramel'));
          noise(0.12, { vol: 0.08, hp: 2200, lp: 7000 });
          say(`Dry-brushing shattered the caramel, and a shard shot under the ${name(keys[j].ch)} key next door. Now that one crunches too. Sugar gets soaked first.`);
        } else say('Dry caramel just crumbles. Warm water first.');
      }
    } else if (sp.st === 'caramel') say('Isopropyl on caramel: all it did was make it shine. Sugar barely dissolves in alcohol. It needs water.');
    else if (sp.st === 'soaked') say('The isopropyl mixed with the syrup. You\'ve made a very bad liqueur. Scrub it out with the brush first.');
    else if (sp.st === 'wet') {
      let n = 0;
      for (const s of spots.values()) if (s.st === 'wet') { s.st = 'dry'; n++; }
      hiss(0.25);
      say(`The isopropyl displaced the water and flashed off in seconds. Dry everywhere you'd scrubbed${n > 1 ? ' (spots: ' + n + ')' : ''}.`);
    } else say('Already dry here.');
    paint();
  }

  function test() {
    if (busy || finished) return;
    sfx.click();
    if (cap.some(c => c == null)) return say('Too early to type: the layout has gaps. Put the keys back from the tray.');
    const stuck = new Set([...spots].filter(([, s]) => s.st !== 'dry').map(([i]) => i));
    const bad = new Set(keys.map((_, i) => i).filter(i => cap[i] !== keys[i].ch));
    const posOf = ch => (ch === ' ' ? SPACE : keys.findIndex(k => k.ch === ch.toUpperCase()));
    let text = '', n = 0, skip = false;
    busy = true; hand = null; wrong = new Set(); line.textContent = ''; paint();
    say('Keyboard\'s plugged into the test bench. The bench is typing the test phrase…');
    const stop = every(() => {
      btns.forEach(b => b.classList.remove('hit'));
      if (n >= PANGRAM.length) {
        stop(); busy = false;
        if (stuck.size) { sfx.error(); return say(`Crunch. ${[...stuck].map(i => name(keys[i].ch)).join(', ')}: still caramel under the key, so it only registers every other press.`); }
        if (bad.size) { wrong = bad; sfx.error(); paint(); return say('Gibberish. Nobody took a photo of the layout before the teardown… The keys that wobble are in the wrong spots: pull them and swap them around.'); }
        finished = true; ding();
        say('Every letter\'s in place, and the spacebar registers on the first press. And it smells of bergamot.');
        return later(done, 1500);
      }
      const p = posOf(PANGRAM[n++]);
      btns[p].classList.add('hit');
      if (stuck.has(p)) { skip = !skip; if (skip) return noise(0.04, { vol: 0.08, hp: 2500, lp: 8000 }); }
      text += cap[p].toLowerCase(); line.textContent = text; sfx.key();
    }, 36);
  }

  
  let rub = null, moved = false;
  board.addEventListener('pointerdown', e => { rub = { x: e.clientX, y: e.clientY }; moved = false; });
  board.addEventListener('pointermove', e => {
    if (!rub || tool !== 'brush' || hand != null) return;
    const d = Math.hypot(e.clientX - rub.x, e.clientY - rub.y);
    if (d < 3) return;
    moved = true; rub = { x: e.clientX, y: e.clientY };
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const key = el && el.closest ? el.closest('.ws-key') : null;
    if (key && board.contains(key)) scrub(+key.dataset.i, d / 150);
  });
  const up = () => { rub = null; };
  board.addEventListener('pointerup', up); board.addEventListener('pointercancel', up); board.addEventListener('pointerleave', up);
  board.addEventListener('click', e => {
    const key = e.target.closest('.ws-key');
    if (!key) return;
    if (moved) { moved = false; return; }
    hit(+key.dataset.i);
  });
  testBtn.addEventListener('click', test);
  paint();
  stage.append(h('div', { class: 'ws-tea-scene' },
    h('div', { class: 'ws-kbd-wrap' }, out, board, h('small', { class: 'muted ws-cap' }, 'Clack-104 · unplugged from the PC')),
    h('div', { class: 'ws-aside' }, tools, h('small', {}, 'Keycap tray (A to Z):'), trayBox, left, testBtn)));
  say('A Clack-104 keyboard lies on the mat. The sticky keys gleam amber and sit a little low. Start with those.');
}


function sceneRam({ stage, say, done, later, restart }) {
  const SLOTS = ['A1', 'A2', 'B1', 'B2'];          
  const sticks = [{ clean: true, flip: false, rub: 0 }, { clean: false, flip: false, rub: 0 }];
  const slots = [{ s: 0, l: true, r: true }, { s: 1, l: true, r: false }, { s: null, l: false, r: false }, { s: null, l: false, r: false }];
  let hand = null, tool = 'hand', force = 0, finished = false, lastRub = 0;
  const board = h('div', { class: 'ws-ramboard' });
  const handBox = h('div', { class: 'ws-ramhand' });
  const tools = h('div', { class: 'ws-tools' });
  const mon = h('pre', { class: 'ws-log' }, 'Monitor is off.');
  const power = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--sakura)' } }, '⏻ Power on');
  const off = () => { mon.textContent = 'Monitor is off.'; };
  const stickEl = (id, big) => h('span', { class: 'ws-dimm' + (sticks[id].flip ? ' flip' : '') + (sticks[id].clean ? '' : ' dull') + (big ? ' big' : '') },
    h('i', { class: 'ws-dimm-top' }, `16 GB RAM · #${id + 1}`), h('i', { class: 'ws-dimm-pins' }));

  function rubIt(d) {
    if (hand == null || finished) return;
    const st = sticks[hand];
    if (tool !== 'eraser') return say('A finger on the contacts is how they got dirty. Grab the eraser.');
    if (st.clean) return say('The contacts are clean. Don\'t over-rub gold plating: it\'s thin.');
    st.rub = Math.min(1, st.rub + d);
    if (performance.now() - lastRub > 90) { lastRub = performance.now(); noise(0.05, { vol: 0.04, hp: 900, lp: 3200 }); }
    const view = handBox.querySelector('.ws-dimm');
    if (view) view.style.setProperty('--p', String(st.rub));
    if (st.rub >= 1) { st.clean = true; ding(); say('The eraser lifted the film: the contacts are gold again. Blow the eraser crumbs away from the slot, not into it.'); paint(); }
  }
  function paint() {
    fill(board, h('div', { class: 'ws-ramcpu' }, h('span', {}, 'CPU'), h('small', {}, 'socket')),
      SLOTS.map((nm, i) => {
        const sl = slots[i], has = sl.s != null;
        const latch = side => h('button', { class: 'ws-latch' + (has && sl[side] ? ' shut' : ''), type: 'button', 'aria-label': `Slot ${nm}: ${side === 'l' ? 'left' : 'right'} latch`, onclick: () => press(i, side) });
        return h('div', { class: 'ws-ramrow' }, latch('l'),
          h('button', { class: 'ws-ramslot' + (has ? ' full' : '') + (has && !(sl.l && sl.r) ? ' loose' : ''), type: 'button', 'aria-label': `Slot ${nm}${has ? ', occupied' : ', empty'}`, onclick: () => slot(i) },
            has ? stickEl(sl.s) : h('i', { class: 'ws-ramkey' })),
          latch('r'), h('small', { class: 'ws-silk' }, `DIMM_${nm}${nm[1] === '2' ? '*' : ''}`));
      }));
    if (hand == null) fill(handBox, h('small', {}, 'In hand:'), h('small', { class: 'muted' }, 'nothing. Click a stick in a slot to pull it.'));
    else {
      const big = stickEl(hand, true);
      big.style.setProperty('--p', String(sticks[hand].rub));
      let px = null, py = 0, moved = false;
      big.addEventListener('pointerdown', e => { px = e.clientX; py = e.clientY; moved = false; });
      big.addEventListener('pointermove', e => {
        if (px == null || tool !== 'eraser') return;
        const d = Math.hypot(e.clientX - px, e.clientY - py);
        if (d > 3) { moved = true; px = e.clientX; py = e.clientY; rubIt(d / 220); }
      });
      const end = () => { px = null; };
      big.addEventListener('pointerup', end); big.addEventListener('pointercancel', end); big.addEventListener('pointerleave', end);
      big.addEventListener('click', () => { if (!moved) rubIt(0.25); moved = false; });
      fill(handBox, h('small', {}, 'In hand:'), big,
        h('small', { class: 'muted' }, sticks[hand].clean ? 'Contacts are gold and clean.' : 'Contacts are dull: there\'s a greasy fingerprint on them.'),
        h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => { sticks[hand].flip = !sticks[hand].flip; tone(600, 0.04, { vol: 0.06 }); paint(); } }, '🔄 Flip'));
    }
    fill(tools, toolRow([['hand', '✋ Hands'], ['eraser', '🧽 Eraser']], tool, id => {
      tool = id; paint();
      say(id === 'eraser' ? 'Eraser. It cleans the contacts of the stick in your hand: rub along the gold fingers.' : 'Hands. For pulling, inserting and seating.');
    }));
  }
  function slot(i) {
    if (finished) return;
    const sl = slots[i];
    off();
    if (hand == null) {
      if (sl.s == null) return say('Empty slot. Pick up a stick first: click one that\'s installed.');
      hand = sl.s; sl.s = null; sl.l = sl.r = false; sticks[hand].flip = rnd(2) === 1; tone(420, 0.05, { vol: 0.08 });
      say(`Latches open, the stick from ${SLOTS[i]} is in your hand.${sticks[hand].clean ? '' : ' Its contacts are dull: somebody\'s been wiping them with a finger.'}`);
    } else if (sl.s != null) return say('That slot\'s taken.');
    else if (sticks[hand].flip) {
      force++; sfx.error();
      if (force >= 3) { finished = true; say('CRUNCH. "Push until something crunches," MacGyver advised. The slot crunched. Grab a donor board and start over.'); return later(restart, 2600); }
      return say(force === 1 ? 'Won\'t go in. The notch on the stick doesn\'t line up with the key in the slot. Don\'t force it: flip it.'
        : 'Still won\'t go, and the slot is starting to creak. The notch is off-center on purpose: the stick only goes in one way.');
    } else { sl.s = hand; hand = null; tone(300, 0.05, { vol: 0.08 }); say(`The stick is in ${SLOTS[i]}, but it's only resting there. Press both ends down until they click.`); }
    paint();
  }
  function press(i, side) {
    const sl = slots[i];
    if (finished) return;
    if (sl.s == null) return say('Nothing to latch in this slot.');
    off();
    if (sl[side]) return say('This end is already latched.');
    sl[side] = true; clack();
    say(sl.l && sl.r ? `Click. ${SLOTS[i]}: both ends seated.` : `Click. One end in ${SLOTS[i]} is seated. The other's waiting.`);
    paint();
  }
  power.addEventListener('click', () => {
    if (finished) return;
    sfx.click();
    const seen = slots.map(sl => sl.s != null && sl.l && sl.r && sticks[sl.s].clean);
    const on = SLOTS.filter((_, i) => seen[i]), n = on.length;
    const lines = ['IronBIOS · Memory Test', ''];
    slots.forEach((sl, i) => lines.push(`DIMM_${SLOTS[i]}: ${sl.s == null ? '—' : seen[i] ? '16 GB' : 'no response'}`));
    if (!n) {
      lines.push('', 'No memory detected.'); mon.textContent = lines.join('\n');
      [0, 0.5, 1].forEach(at => tone(880, 0.4, { type: 'square', vol: 0.07, at }));
      return say('Three long beeps: the board can\'t see a single stick.');
    }
    const dual = n === 2 && on[0][0] !== on[1][0];
    lines.push('', `Total: ${n * 16} GB · ${n === 1 ? 'single DIMM' : dual ? 'dual-channel' : 'single-channel'}`);
    mon.textContent = lines.join('\n');
    if (n === 1) {
      sfx.beep();
      const i = slots.findIndex((sl, j) => sl.s != null && !seen[j]);
      if (i < 0) return say(hand != null ? '16 GB. The second stick is in your hand, and it doesn\'t work from there.' : '16 GB. One stick.');
      return say(slots[i].l && slots[i].r ? `16 GB. The stick in ${SLOTS[i]} is latched but not responding. Pull it and take a look at the contacts.`
        : `16 GB. The stick in ${SLOTS[i]} is in, but the board can't see it: one end isn't seated. It only clicked on one side last time, too.`);
    }
    if (!dual) { sfx.beep(); return say(`32 GB, but both sticks are sitting in the same channel (${on.join(' and ')}): that's single-channel. You've got the capacity, not the speed. The channels are the letters: one stick in A, the other in B.`); }
    if (on.join() !== 'A2,B2') {
      sfx.beep();
      return say(on.join() === 'A1,B1' ? 'Dual-channel is up, but the board is grumbling: the slots marked on the board get populated first. With the sticks in the near slots, the far ones hang off the traces as empty stubs, and at high speeds the signal rings in them.'
        : 'Dual-channel came up, but the slots are populated any old way: the board power-cycled three times before the memory trained. Check which slots are marked on the board.');
    }
    finished = true; sfx.beep();
    say('One short beep. 32 GB, dual-channel, slots by the manual.');
    later(done, 1300);
  });
  paint();
  stage.append(h('div', { class: 'ws-ram-scene' },
    h('div', {}, board, h('small', { class: 'muted ws-cap' }, 'RAM slots · A1 is closest to the CPU')),
    h('div', { class: 'ws-aside' }, tools, handBox, power, mon)));
  say('A chunk of motherboard: the CPU and four RAM slots. Two 16 GB sticks are already in. Power it on and see what the board sees.');
}


const ARROW = { front: { in: '◀', out: '▶' }, top: { in: '▼', out: '▲' }, rear: { in: '▶', out: '◀' } };
function sceneFans({ stage, say, done, every, later }) {
  const fans = [['F1', 'front'], ['F2', 'front'], ['F3', 'front'], ['T1', 'top'], ['T2', 'top'], ['R', 'rear']].map(([id, at]) => ({ id, at, dir: 'out', known: false }));
  fans[3 + rnd(3)].dir = 'in';                     
  const keyOf = () => fans.map(f => f.dir[0]).join('');
  let power = true, glass = true, tool = 'tissue', cpu = 86, finished = false, told = false, lastKey = keyOf();
  const calc = () => {
    const nin = fans.filter(f => f.dir === 'in').length;
    const c = fans.filter(f => (f.at === 'front') === (f.dir === 'in')).length;      
    const q = Math.min(nin, 6 - nin);                                                  
    return { nin, c, q, p: nin * 2 - 6, t: 92 - 28 * (q / 3) * (0.5 + 0.5 * c / 6) };
  };

  const fanBtns = fans.map(f => {
    const b = h('button', { class: `ws-cfan at-${f.at} p-${f.id}`, type: 'button' }, h('i', { class: 'ws-fan' }), h('b', {}, '?'), h('u', {}));
    b.addEventListener('click', () => use(f, b));
    return b;
  });
  const glassEl = h('div', { class: 'ws-glass', 'aria-hidden': 'true' });
  const caseEl = h('div', { class: 'ws-case' },
    h('span', { class: 'ws-ccpu' }, 'CPU'), h('span', { class: 'ws-cgpu' }, 'GPU'), h('span', { class: 'ws-cpsu' }, 'PSU'), h('span', { class: 'ws-cfilter' }, 'filter'),
    fanBtns, glassEl);
  const tCpu = h('b', { class: 'ws-temp hot' }, '86 °C'), tGpu = h('b', { class: 'ws-temp hot' }, '83 °C');
  const needle = h('i', { class: 'ws-mark' });
  const pLabel = h('small', {}, '');
  const tools = h('div', { class: 'ws-tools' });
  const btnPower = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--sakura)' } }, '');
  const btnGlass = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--sky)' } }, '');

  function paint() {
    fans.forEach((f, i) => {
      const b = fanBtns[i];
      b.classList.toggle('spin', power);
      b.classList.toggle('known', f.known);
      b.children[1].textContent = f.known ? ARROW[f.at][f.dir] : '?';
      b.setAttribute('aria-label', `Fan ${f.id}${f.known ? (f.dir === 'in' ? ', intake' : ', exhaust') : ', direction unknown'}`);
    });
    caseEl.classList.toggle('open', !glass);
    btnPower.textContent = power ? '⏻ Power off' : '⏻ Power on';
    btnGlass.textContent = glass ? '🪟 Remove glass' : '🪟 Refit glass';
    fill(tools, toolRow([['tissue', '🧻 Tissue'], ['driver', '🪛 Screwdriver']], tool, id => {
      tool = id; paint();
      say(id === 'tissue' ? 'A strip of tissue paper. Hold it up to a fan from outside: exhaust blows it away, intake pins it to the grille.' : 'Screwdriver. You unscrew the fan, flip it and screw it back in. With the power off.');
    }));
  }
  function use(f, b) {
    if (finished) return;
    if (tool === 'tissue') {
      if (!power && glass) return say('The fans aren\'t spinning and the tissue just hangs. And you can\'t read the frame arrows through the glass.');
      f.known = true;
      if (power) { b.classList.remove('puff', 'suck'); void b.offsetWidth; b.classList.add(f.dir === 'out' ? 'puff' : 'suck'); noise(0.15, { vol: 0.04, hp: 400, lp: 1800 }); }
      let text = !power ? `${f.id}: two arrows on the frame, one for spin and one for airflow. This one blows ${f.dir === 'out' ? 'out' : 'in'}.`
        : f.dir === 'out' ? `${f.id}: the tissue blows outward. Exhaust.` : `${f.id}: the tissue gets pinned to the grille, pulled inward. Intake.`;
      if (f.dir === 'in' && f.at !== 'front' && !told) { told = true; text += ' And the customer swore all six were exhaust.'; }
      say(text);
      return paint();
    }
    if (power) return say('You don\'t move fans while they\'re spinning: fingers are harder to replace. Power off first.');
    if (glass) return say('Can\'t unscrew it through glass. Take the side panel off.');
    f.dir = f.dir === 'in' ? 'out' : 'in'; f.known = true;
    tone(600, 0.04, { vol: 0.06 }); tone(300, 0.05, { vol: 0.06, at: 0.09 });
    say(`${f.id} unscrewed, flipped and screwed back in. Now it's ${f.dir === 'in' ? 'intake' : 'exhaust'}.`);
    paint();
  }
  btnPower.addEventListener('click', () => {
    if (finished) return;
    power = !power; sfx.click();
    say(power ? 'It hums. The fans spin up. Wait for the temps to settle.' : 'Powered off. The fans have stopped and the pressure has equalized.');
    paint();
  });
  btnGlass.addEventListener('click', () => {
    if (finished) return;
    if (glass && power && calc().p < 0) {
      glassEl.classList.remove('stuck'); void glassEl.offsetWidth; glassEl.classList.add('stuck'); sfx.error();
      return say('The glass is sucked on tight: there\'s a vacuum inside. Nearly every fan exhausts, and the air has nowhere to come from. Power the PC off and it lets go.');
    }
    glass = !glass; clack();
    say(glass ? 'Glass is back on.' : power ? 'Glass pulled with the PC running. The readings don\'t count now: an open case always runs cool.'
      : 'Glass off. The front filter is spotless: nothing has ever been drawn through it. The dust, meanwhile, is everywhere the gaps led.');
    paint();
  });
  function verdict(k) {
    if (k.c === 6) {
      finished = true; ding();
      say(`Now that's airflow: in at the front through the filter, out the back and the top. ${Math.round(k.t)} °C, pressure balanced.`);
      return later(done, 1600);
    }
    say(k.nin === 0 ? 'All exhaust, no intake. The case sucks air in through every gap, like a vacuum cleaner through a sock.'
      : k.nin === 6 ? 'All six blow in. The case is inflated like a balloon: the hot air has no way out.'
        : k.p < 0 ? 'Pressure\'s negative: exhaust beats intake. It runs hot, and dust creeps in through every gap, right past the filter.'
          : k.p > 0 ? 'Pressure\'s positive, but too few fans are exhausting: the hot air is crowding up inside. Is one blowing in when it shouldn\'t? Tissue-test every fan: don\'t take the customer\'s word for it.'
            : 'Intake and exhaust are even, and it\'s doing little good: the flow runs backwards or chases its own tail. Cool air should come in at the front, through the filter, and leave at the back and the top, where heat rises anyway.');
  }
  every(() => {
    if (finished) return;
    const k = calc();
    const target = !power ? 30 : glass ? k.t : 61;
    cpu += (target - cpu) * 0.16;
    const v = Math.round(cpu);
    tCpu.textContent = v + ' °C'; tGpu.textContent = (v - 3) + ' °C';
    tCpu.className = tGpu.className = 'ws-temp' + (v > 75 ? ' hot' : v <= 66 ? ' ok' : '');
    const p = power && glass ? k.p : 0;
    needle.style.left = (50 + p / 6 * 44) + '%';
    pLabel.textContent = !power ? 'PC is off' : !glass ? 'case open: no pressure' : p < 0 ? 'negative: dust comes in through the gaps' : p > 0 ? 'positive' : 'balanced';
    if (!power || Math.abs(cpu - target) > 0.7) return;
    const key = (glass ? '' : 'open:') + keyOf();
    if (key === lastKey) return;
    lastKey = key;
    if (!glass) return say('Anything runs cool with the glass off. Close the case, then we\'ll talk.');
    verdict(k);
  }, 200);
  paint();
  stage.append(h('div', { class: 'ws-fans-scene' },
    h('div', {}, caseEl, h('small', { class: 'muted ws-cap' }, 'Side view: case front is on the right')),
    h('div', { class: 'ws-aside' }, tools,
      h('div', { class: 'ws-meters' }, h('div', {}, h('small', {}, 'CPU'), tCpu), h('div', {}, h('small', {}, 'GPU'), tGpu)),
      h('small', {}, 'Case pressure'), h('div', { class: 'ws-press' }, needle), pLabel,
      h('div', { class: 'ws-bar' }, btnPower, btnGlass))));
  say('The case is running under load: it\'s an oven in there, and the glass won\'t come off. Six fans, and for each one you need to work out which way it blows.');
}


function sceneStandoff({ stage, say, done, later }) {
  const A = [12, 50, 88];
  const pos = [];
  A.forEach(y => A.forEach(x => pos.push({ x, y, type: 'A', post: true, screw: true })));
  [[31, 31], [69, 50], [31, 69]].forEach(([x, y]) => pos.push({ x, y, type: 'M', post: true, screw: false }));
  const [lx, ly] = [[58, 30], [78, 30], [52, 72]][rnd(3)];
  let phase = 'closed', tool = 'driver', bowl = 0, bag = 0, loose = true, shield = false, fit = false, finished = false, lifted = false;
  const view = h('div', { class: 'ws-tray-view' });
  const tools = h('div', { class: 'ws-tools' });
  const stock = h('small', { class: 'muted' }, '');
  const acts = h('div', { class: 'ws-acts' });
  const at = p => ({ left: p.x + '%', top: p.y + '%' });
  const trip = () => { tone(90, 0.09, { type: 'sine', vol: 0.3 }); noise(0.05, { vol: 0.2, hp: 1200, lp: 5000 }); };

  function paint() {
    if (phase === 'open') {
      fill(view, h('div', { class: 'ws-mbtray' },
        h('span', { class: 'ws-iocut' + (shield ? ' in' : '') }, shield ? '' : 'cutout'),
        pos.map((p, i) => h('button', { class: `ws-post t-${p.type}` + (p.post ? '' : ' empty') + (fit && p.post && p.type === 'M' ? ' warn' : ''), type: 'button', style: at(p),
          'aria-label': `Hole marked ${p.type}${p.post ? ', standoff installed' : ', empty'}`, onclick: () => post(i) }, h('i', {}), h('small', {}, p.type))),
        loose ? h('button', { class: 'ws-loose', type: 'button', style: { left: lx + '%', top: ly + '%' }, 'aria-label': 'Something small is lying on the tray', onclick: grab }) : null,
        fit ? h('div', { class: 'ws-ghost', 'aria-hidden': 'true' }, pos.filter(p => p.type === 'A').map(p => h('i', { style: at(p) }))) : null));
    } else {
      fill(view, h('div', { class: 'ws-mb' },
        h('span', { class: 'ws-mb-cpu' }, 'CPU'), h('span', { class: 'ws-mb-ram' }), h('span', { class: 'ws-mb-pci' }),
        h('span', { class: 'ws-iocut' + (shield ? ' in' : '') }),
        pos.filter(p => p.type === 'A').map(p => h('button', { class: 'ws-screw' + (p.screw ? ' in' : ''), type: 'button', style: at(p), 'aria-label': p.screw ? 'Screw' : 'Empty mounting hole', onclick: () => screw(p) }))));
    }
    fill(tools, toolRow([['driver', '🪛 Screwdriver'], ['hex', '🔧 5 mm nut driver'], ['magnet', '🧲 Magnet']], tool, id => {
      tool = id; paint();
      say(id === 'driver' ? 'Screwdriver. For the screws that hold the board down to the standoffs.' : id === 'hex' ? 'A 5 mm nut driver. It runs the brass standoffs in and out.' : 'A magnet on a telescoping wand. Fishes small steel bits out of places fingers can\'t reach.');
    }));
    stock.textContent = `Screws in the magnetic bowl: ${bowl} · standoffs in the baggie: ${bag}`;
    const b = (label, c, fn) => h('button', { class: 'btn sm', type: 'button', style: { '--c': `var(--${c})` }, onclick: fn }, label);
    fill(acts, phase === 'open'
      ? [b(fit ? '📐 Set the board aside' : '📐 Test-fit the board', 'lemon', tryFit), shield ? null : b('🧩 Fit the I/O shield', 'sky', putShield), b('⬇️ Install the board', 'mint', putBoard)]
      : [b('⏻ Power on', 'sakura', powerOn), b('🤲 Lift the board out', 'ghost', lift)]);
  }
  
  function gun(out) {
    const holes = pos.filter(q => q.type === 'A' && q.screw === out);
    tone(700, 0.3, { type: 'sawtooth', vol: 0.05, slide: 950 });
    if (out) {
      holes.forEach(q => { q.screw = false; bowl++; });
      say(`Bzzzt. Buzzy backed them all out in one go. In the bowl: ${bowl}.`);
    } else {
      let fell = false;
      for (const q of holes) { if (!bowl) break; bowl--; if (q.post) q.screw = true; else { loose = true; fell = true; } }
      say(fell ? 'Bzzzt… clink. One screw dropped through: there\'s no standoff under that hole. Now it\'s rolling around under the board. You\'ll have to lift it.'
        : pos.some(q => q.type === 'A' && q.post && !q.screw) ? 'Bzzzt. Drove every screw it could. The bowl ran out.' : 'Bzzzt. Every screw is in, easy does it. Ready to power on.');
    }
    paint();
  }
  function screw(p) {
    if (finished) return;
    if (tool !== 'driver') return say('Screws take a screwdriver.');
    if (hasItem('screwgun')) return gun(p.screw);
    if (p.screw) {
      p.screw = false; bowl++; tone(520, 0.04, { vol: 0.07 });
      say(`Screw's out and in the magnetic bowl. In the bowl: ${bowl}.`);
    } else {
      if (!bowl) return say('The bowl is empty. Screws don\'t just run out: look around for one more lying somewhere.');
      bowl--;
      if (!p.post) { loose = true; sfx.error(); say('The screw dropped through: there\'s no standoff under this hole. Now it\'s rolling around under the board. You\'ll have to lift it.'); return paint(); }
      p.screw = true; tone(380, 0.05, { vol: 0.07 });
      const left = pos.filter(q => q.type === 'A' && !q.screw).length;
      say(left ? `Screw's in. Easy does it: FR-4 doesn't like being muscled. Empty holes: ${left}.` : 'All nine screws are in. Ready to power on.');
    }
    paint();
  }
  function lift() {
    if (finished) return;
    if (pos.some(p => p.screw)) return say('The board is screwed down. Take the screws out first: every one you can see.');
    phase = 'open'; fit = false; clack();
    say(lifted ? 'The board is out again and leaning against the wall.' : 'The board is out, leaning against the wall. Under it: the motherboard tray. Suspiciously many standoffs in here, and every hole has a letter stamped by it.');
    lifted = true;
    paint();
  }
  function post(i) {
    const p = pos[i];
    if (tool === 'driver') return say('A screwdriver won\'t grip a standoff: it has a hex body. You need the 5 mm nut driver.');
    if (tool === 'magnet') return say(p.post ? 'The standoff is threaded into the tray. A magnet won\'t pull it.' : 'An empty threaded hole. Nothing here for a magnet to catch.');
    if (p.post) {
      p.post = false; bag++; tone(520, 0.04, { vol: 0.07 });
      say(p.type === 'M' ? 'Standoff out. The hole is stamped M: that\'s a spot for a microATX board. Under our ATX there\'s nothing here but solder joints.'
        : 'Standoff out. The hole is stamped A: an ATX board has a mounting hole right above it. Sure that one was a leftover?');
    } else {
      if (!bag) return say('No standoffs left in the baggie.');
      p.post = true; bag--; tone(380, 0.05, { vol: 0.07 });
      say('Standoff threaded back in.');
    }
    paint();
  }
  function grab() {
    if (tool !== 'magnet') return say('There\'s something small and steel lying on the tray. Fingers can\'t get under it: grab the magnet.');
    loose = false; bowl++; ding();
    say(`The magnet clicks: a little screw. It was rolling around under the board, right on the solder joints. In the bowl: ${bowl}.`);
    paint();
  }
  function tryFit() {
    fit = !fit; clack();
    say(fit ? 'Board held in place, sighting through the holes: nine holes, nine rings. Anything standing under solid FR-4 is jammed against the solder joints.' : 'Board\'s back against the wall.');
    paint();
  }
  function putShield() {
    shield = true; clack();
    say('The I/O shield snaps into the cutout. It goes in before the board: there\'s no getting at it afterwards.');
    paint();
  }
  function putBoard() {
    if (!shield) { sfx.error(); return say('Stop. The I/O shield is still in the box, in its plastic. It goes in BEFORE the board. Everyone goes through this. Exactly once.'); }
    phase = 'placed'; fit = false; clack();
    say('The board is down on the standoffs. Now the screws: start them all, then snug them down in a cross pattern.');
    paint();
  }
  function powerOn() {
    if (finished) return;
    sfx.click();
    if (pos.some(p => p.type === 'A' && p.post && !p.screw)) return say('Not all the screws are in. The board has to be pulled down onto every standoff: that\'s its ground, too.');
    const wrong = pos.some(p => p.type === 'M' && p.post);
    if (wrong || loose) {
      trip();
      return say(!lifted ? 'Click. A smell. The PSU tripped its protection: there\'s a short somewhere. The PSU itself is fine: it starts up without the board.'
        : wrong ? 'Click. Tripped again. Something under the board is still digging into the solder joints.'
          : 'Click. Tripped again. The standoffs are where they belong now. So there\'s something else under the board. Small. Steel.');
    }
    if (pos.some(p => p.type === 'A' && !p.post)) return say('It posted… and froze: the board is flexing where a hole has no standoff under it. Put a standoff back where the letter A is stamped.');
    finished = true; sfx.beep();
    say('One short beep. It posts! And there\'s one little screw left in the magnetic bowl: the very one that was rolling around under the board.');
    later(done, 1700);
  }
  paint();
  stage.append(h('div', { class: 'ws-standoff-scene' },
    h('div', {}, view, h('small', { class: 'muted ws-cap' }, 'Case on its side · ATX board')),
    h('div', { class: 'ws-aside' }, tools, stock, acts)));
  say('The case is on the bench, the board screwed in. Power it on and listen to exactly how it doesn\'t work.');
}


const LAYERS = ['signal', 'ground', 'power', 'signal', 'signal', 'power', 'ground', 'signal'];
const PATCH = [
  ['weld', '🧱 Plug it with epoxy putty', 'Hole plugged. Looks nice. The electricity doesn\'t care: the traces inside are as gone as they ever were.'],
  ['paste', '🧴 Fill it with thermal paste', 'The hole now has excellent thermal contact with the air. The squares are still there.'],
  ['tape', '🟦 Cover it with blue electrical tape', '"Blue electrical tape fixes everything. Except this." Cable_Manager did warn us.'],
];
const FACTS = [['layers', 'multilayer board, the bit went through every layer'], ['short', 'power plane shorted to ground'], ['inner', 'open traces on inner layers: out of reach']];
function sceneDrill({ stage, say, done, won, later }) {
  const ev = { layers: false, short: false, inner: false };
  const jump = [false, false, false];
  let tool = 'lens', deburred = false, running = false, finished = false, step = '';
  const hole = h('button', { class: 'ws-hole', type: 'button', 'aria-label': 'Drill hole, 4 mm' });
  const traces = jump.map((_, i) => h('button', { class: 'ws-trace', type: 'button', style: { left: (38 + i * 12) + '%' } }, h('i', {})));
  const mems = Array.from({ length: 4 }, (_, i) => h('span', { class: 'ws-mem' }, 'M' + (i + 1)));
  const card = h('div', { class: 'ws-card ws-drillcard glitch' }, h('div', { class: 'ws-memrow' }, mems), h('div', { class: 'ws-drillzone' }, traces, hole), h('div', { class: 'ws-gpuchip' }, 'GPU'), h('div', { class: 'ws-fingers' }));
  const slice = h('div', { class: 'ws-slice', hidden: true }, h('small', {}, 'Under the loupe:'), LAYERS.map(t => h('i', { class: t === 'signal' ? 'sig' : t === 'ground' ? 'gnd' : 'pwr' }, t)));
  const lcd = h('div', { class: 'ws-lcd' }, '—');
  const log = h('pre', { class: 'ws-log' }, 'Test bench is off.');
  const tools = h('div', { class: 'ws-tools' });
  const rails = h('div', { class: 'ws-rails' });
  const facts = h('ul', { class: 'ws-facts' });
  const panel = h('div', { class: 'ws-verdict', hidden: true });
  const mats = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--sky)' } }, '🖥️ Test bench: run MATS');
  const concl = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--lemon)' } }, '📝 Verdict');
  const found = k => { if (!ev[k]) { ev[k] = true; ding(); } };

  function paint() {
    fill(tools, toolRow([['lens', '🔍 Loupe'], ['meter', '📟 Multimeter'], ['knife', '🔪 Scalpel'], ['iron', '🔥 Soldering iron']], tool, id => {
      tool = id; paint();
      say(id === 'lens' ? 'Loupe. Look where the drilling happened.' : id === 'meter' ? 'Multimeter in continuity mode. For checking power rails and traces.'
        : id === 'knife' ? 'Scalpel. Cuts away what has no business being on the board.' : 'Soldering iron and a spool of enameled wire. A severed trace can be bridged with a jumper, as long as you can get to it.');
    }));
    fill(rails, ['VMEM', '12V', '3.3V'].map(nm => h('button', { class: 'ws-rail', type: 'button', onclick: () => rail(nm) }, nm)));
    fill(facts, FACTS.map(([k, t]) => h('li', { class: ev[k] ? 'got' : '' }, ev[k] ? '☑ ' + t : '☐ ???')));
    traces.forEach((t, i) => { t.classList.toggle('fixed', jump[i]); t.setAttribute('aria-label', `Trace ${i + 1}: ${jump[i] ? 'jumper' : 'cut by the drill'}`); });
    hole.className = 'ws-hole' + (deburred ? ' clean' : '') + (step ? ' p-' + step : '');
    mems.forEach((m, i) => m.classList.toggle('new', i === 1 && jump.every(Boolean)));
    if (panel.hidden) return;
    if (panel.dataset.ask === 'advice') {
      fill(panel, h('b', {}, 'What do you suggest instead of a repair?'),
        h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => bye('…Not at all? Okay. At least you\'re honest: another shop would\'ve \'fixed\' it with epoxy for sixty bucks. It goes to donors. May its memory serve someone who doesn\'t drill.') }, '🫀 Part it out as a donor: memory and chip are alive'),
        h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => bye('…Not at all? Okay. At least you\'re honest. I\'ll buy a support bracket for the new card. Or whittle one out of a ruler. And the drill goes up on the top shelf. Probably.') }, '📏 Buy a support bracket for the next card'));
    } else {
      fill(panel, h('b', {}, 'Tech\'s verdict:'),
        PATCH.map(([id, label, text]) => h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => { step = id; sfx.squish(); say(text); paint(); } }, label)),
        h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => { sfx.error(); say('The card will survive exactly one heat cycle. The customer will be back, and not alone: with the whole forum. That\'s not how it\'s done. A conscience is a tool, too.'); } }, '💸 Putty it, show a picture on screen, take the money'),
        h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--sakura)' }, onclick: refuse }, '✋ Turn the repair down, honestly'));
    }
  }
  function refuse() {
    const n = Object.values(ev).filter(Boolean).length;
    if (n < 3) { sfx.error(); return say(`Turning a job down without a diagnosis isn't honesty, it's laziness. The customer needs to hear exactly what's broken and why it can't be fixed. Findings: ${n} of 3.`); }
    panel.dataset.ask = 'advice';
    say('The diagnosis is in, and it\'s final. What\'s left is telling the customer in a way that doesn\'t send him home empty-handed.');
    paint();
  }
  function bye(thanks) {
    if (finished) return;
    finished = true;
    say('"I can\'t fix it. Nobody can. Look here, I\'ll show you why."');
    won?.({ thanks }); later(() => done({ thanks }), 1500);
  }
  hole.addEventListener('click', () => {
    if (finished) return;
    if (tool === 'lens') {
      found('layers'); slice.hidden = false;
      say('Under the loupe the cut looks like a layer cake: eight layers of copper. He hit "between the traces" on the top one only. The bit went through the other seven blind.' + (deburred ? '' : ' And copper burrs glint on the cut.'));
    } else if (tool === 'meter') say('A probe down the hole isn\'t diagnostics anymore, it\'s vandalism. Probes are for power rails and traces.');
    else if (tool === 'iron') say('Solder the hole shut? Solder doesn\'t stick to FR-4. Or to a conscience.');
    else if (deburred) say('The cut\'s already clean.');
    else if (!ev.short) say('Cutting before measuring? Multimeter first: know exactly what you\'re treating.');
    else { deburred = true; noise(0.2, { vol: 0.06, hp: 3000, lp: 9000 }); say('The scalpel shaved the copper burrs off the cut: the bit had smeared the layers into each other. Check with the multimeter whether the short is gone.'); }
    paint();
  });
  traces.forEach((t, i) => t.addEventListener('click', () => {
    if (finished) return;
    if (tool === 'lens') say(`Trace ${i + 1} was cut by the drill. The copper ends are clean: this one can be bridged with a bit of wire.`);
    else if (tool === 'meter') { lcd.textContent = jump[i] ? '0.2 Ω ♪' : 'OL'; if (jump[i]) beep(); say(jump[i] ? `Trace ${i + 1}: 0.2 Ω. The jumper holds.` : `Trace ${i + 1}: open. The bit cut it clean in two.`); }
    else if (tool === 'knife') say('The traces are already cut. By a drill.');
    else if (jump[i]) say('There\'s already a jumper here.');
    else {
      jump[i] = true; hiss();
      say(jump.every(Boolean) ? 'Third jumper\'s down. All the outer-layer traces are restored. Time for the test bench.' : 'An enameled-wire jumper now bridges the break. Surgical.');
    }
    paint();
  }));
  function rail(nm) {
    if (finished) return;
    if (tool !== 'meter') return say('Power rails get buzzed out with the multimeter.');
    tone(1200, 0.04, { vol: 0.05 });
    if (nm !== 'VMEM') { lcd.textContent = nm === '12V' ? '1.2 kΩ ↑' : '390 Ω'; return say(`${nm}: ${lcd.textContent}. Normal.`); }
    if (deburred) { lcd.textContent = '38 Ω'; return say('VMEM: 38 Ω. The short left with the burrs. The card can go on the test bench.'); }
    lcd.textContent = '0.0 Ω ♪'; beep(); found('short');
    say('VMEM to ground: 0.0 Ω. A dead short. Nothing is shorting on the outside, so it\'s in the cut: the power plane got smeared into the ground plane.');
    paint();
  }
  mats.addEventListener('click', async () => {
    if (running || finished) return;
    if (!deburred) {
      sfx.error(); log.textContent = 'Test bench: overcurrent protection.';
      return say(ev.short ? 'The test bench clicked and tripped: the short on the power rail hasn\'t gone anywhere. Clear it first.' : 'The test bench clicked and tripped: the card has a short on a power rail. Find it with the multimeter.');
    }
    running = true; sfx.beep();
    const all = jump.every(Boolean);
    const lines = ['IronMATS 4.5 · video memory test', 'Adapter: PixelForce 60 Ti · with a hole', ''];
    log.textContent = lines.join('\n');
    for (let i = 1; i <= 4; i++) {
      await new Promise(r => later(r, 280));
      const fail = i > 2 || (i === 2 && !all);
      lines.push(`M${i} (U${i})  ${fail ? 'FAIL  DQ bus not responding' : 'OK'}`);
      log.textContent = lines.join('\n');
      fail ? sfx.error() : tone(900, 0.03, { vol: 0.04 });
    }
    running = false;
    if (!all) {
      lines.push('', 'Errors: M2, M3, M4.'); log.textContent = lines.join('\n');
      return say('Three chips out of four are throwing errors. But three traces are cut right there in plain sight: fix what you can reach first.');
    }
    lines.push('', 'Errors: M3, M4. Open data lines.'); log.textContent = lines.join('\n');
    found('inner');
    say('M2 is back: the jumpers work. M3 and M4 stay silent, though everything outside is intact. Their traces run on inner layers. No soldering iron reaches in there. No conscience either.');
    paint();
  });
  concl.addEventListener('click', () => {
    if (finished) return;
    panel.hidden = !panel.hidden; panel.dataset.ask = '';
    say(panel.hidden ? 'Verdict shelved.' : 'The customer\'s waiting for an answer. What do you tell him?');
    paint();
  });
  paint();
  stage.append(h('div', { class: 'ws-drill-scene' },
    h('div', {}, card, slice, h('small', { class: 'muted ws-cap' }, 'PixelForce 60 Ti · 4 mm hole, "between the traces"')),
    h('div', { class: 'ws-aside' }, tools, h('small', {}, 'Power rails:'), rails, lcd, h('small', {}, 'Findings:'), facts, mats, log, concl, panel)));
  say('A graphics card with a neat little hole in it. It\'s artifacting in squares. Before you promise the customer anything, find out exactly what the drill hit.');
}



export const ORDERS2 = [
  { id: 'tea', rank: 'C', icon: '🍵', av: '🍵', title: 'Tea, two sugars', client: 'Sweet Spill', need: 0, scene: sceneTea,
    quote: 'Spilled tea on my keyboard. Two sugars. I blow-dried it for three days, and now the keys crunch and the spacebar only works every other press.',
    thanks: 'It types! And the spacebar works first try. Leave the bergamot smell, though. I work better with it.',
    help: 'A sweet spill doesn\'t get dried, it gets washed out. Sugar dissolves in water and barely at all in alcohol, which is why it\'s warm water first and isopropyl only after.\n\nThe order: unplug the keyboard → pull the sticky keys with a keycap puller → soak the caramel with warm water → scrub it out with a brush → go over it with isopropyl alcohol. IPA displaces the water and flashes off in seconds.\n\nHot air bakes sugar into hard candy: after that it takes twice the water. Don\'t scrub caramel dry, either: it shatters and flies under the neighboring keys.\n\nYou photograph the layout before a teardown. Didn\'t? Any keyboard within reach will bail you out, and so will the typing test.' },
  { id: 'ram', rank: 'D', icon: '🧩', av: '🧩', title: 'Two 16s, sees 16', client: 'Half The RAM', need: 0, scene: sceneRam,
    quote: 'Remember how I clicked that stick all the way in and got 32? Then I pulled them and wiped the contacts with my finger, to make them shine. Put them back: 16 again. And now they say I\'ve got \'single-channel\'. Is it contagious?',
    thanks: 'Thirty-two, and some kind of \'dual\' on top! I wrote the seller a third email, a thank-you this time. He replied that he\'d blocked me after the first one.',
    help: 'A RAM stick goes into the slot one way only: the notch (the key) is off-center. Won\'t go in? Don\'t force it, flip it.\n\nA stick that\'s in the slot isn\'t working yet: you press it home until the latches click at both ends. One click out of two, and the board doesn\'t see it.\n\nDull contacts get cleaned with an ordinary pencil eraser: it lifts grease and oxide and doesn\'t scratch the gold plating. Fingers stay off the contacts.\n\nDual-channel is when the sticks sit in different channels: one in A, the other in B. Two sticks in one channel give you the same capacity, but the memory runs noticeably slower.\n\nWhich slots to populate first is in the motherboard manual, and they\'re marked on the board itself. Usually they\'re the second ones out from the CPU.' },
  { id: 'fans', rank: 'D', icon: '🌬️', av: '🌬️', title: 'Six fans, all exhaust', client: 'Six Fans', need: 1, scene: sceneFans,
    quote: 'Six fans, all exhaust, so the heat gets out faster. It\'s an oven in there, and the glass is sucked on so tight I open it with a tile suction cup. Maybe I should add a seventh?',
    thanks: 'The glass opens with one finger, and it\'s twenty degrees cooler! Who\'d have thought the air has to come from somewhere. I bought the seventh fan anyway. It\'s sitting on a shelf. Just in case.',
    help: 'Air has to move through the case, not just out of it. The classic setup: intake at the front through a filter, exhaust at the rear and the top. Warm air rises on its own; just stay out of its way.\n\nWhich way a fan blows: the frame has two arrows, one for spin and one for airflow. No arrows? It blows toward the side with the sticker and the struts. Don\'t trust the arrows? Hold a strip of tissue up to it from outside: exhaust blows it away, intake pins it to the grille.\n\nNegative pressure (more exhaust than intake): air squeezes in through every gap, right past the filters, and the inside fills with dust. Balanced or slightly positive pressure: air only comes in where it\'s supposed to.\n\nYou move fans with the PC powered off. You take readings with the side panel on: an open case always runs cooler and proves nothing.' },
  { id: 'standoff', rank: 'B', icon: '🐣', av: '🐣', title: 'A click, a smell and silence', client: 'Newbie 2026', need: 2, scene: sceneStandoff,
    quote: 'Built a second PC, for my sister. The standoffs went in this time, I\'ve learned my lesson! Into every hole I could find. I press the button: a click, a smell and silence. Again.',
    thanks: 'It posts! So you need exactly as many standoffs as the board has holes…? And this little screw: are you sure it\'s a leftover?',
    after: '🔩 One leftover bolt remains. Newbie went pale. You set the bolt down on the floor of the case and closed the panel. For luck.',
    help: 'A PSU trips its protection when there\'s a short somewhere. If it starts fine on its own but clicks off with the board connected, look for whatever is touching the underside of the board.\n\nThe board sits on brass standoffs. There should be exactly as many standoffs as the board has mounting holes, and only under those holes. The holes in the tray are stamped with form-factor letters: A for ATX, M for microATX. A standoff with no hole above it digs into the solder joints and shorts the board to the case.\n\nBefore installing, you hold the board in place and sight through the holes: every hole should look down at a standoff, with not one standoff under solid FR-4.\n\nThe I/O shield goes in before the board. You start every screw, then snug them down in a cross pattern. Easy does it.\n\nA dropped screw gets fished out right away. Under the board it will always find something to short.' },
  { id: 'drill', rank: 'A', icon: '🕳️', av: '👷', title: 'Drilled it for a zip tie', client: 'MacGyver', need: 3, scene: sceneDrill,
    quote: 'My graphics card was sagging, so I drilled a little hole in it for a zip tie. Carefully, between the traces! Now it\'s all squares. Just putty over it with something, you\'re the tech. Money is no object. Up to ten bucks.',
    thanks: '…Not at all? Okay. At least you\'re honest: another shop would\'ve \'fixed\' it with epoxy for sixty bucks.',
    help: 'A modern PCB is a layer cake: six, eight or more layers of copper. Only two show on the outside. Inside run power planes, ground planes and signal traces. On a multilayer board there is no such thing as "between the traces".\n\nDiagnose in order: inspect under a loupe → check the power rails for shorts to ground → remove whatever is shorting → restore what you can reach → test on the bench.\n\nAn outer-layer trace can be bridged with a bit of wire. A broken trace on an inner layer can\'t be reached with anything.\n\nAn honest "no" is part of a tech\'s job, too. But you say no after the diagnosis: the customer has to be told exactly what\'s broken and why it can\'t be fixed.\n\nA sagging graphics card gets a support bracket, or gets tied up by its shroud. No drilling. Ever.' },
];
