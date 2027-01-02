

import { registerApp, open, dialog } from '../wm.js';
import { h, bus, store } from '../util.js';
import { sfx, tone, noise } from '../sound.js';
import { unlock } from '../achievements.js';
import { fill, needCss } from '../extra.js';
import { ORDER_IDS, repairsDone, masterRank, KEYS, keysFound, keysDone, flashed, salute, ding, syncAch, applyOs12 } from '../os12.js';

import { allOpen } from '../wow/pass.js';
import { SHIFT_IDS, SHIFT_NEED, shiftOpen, shiftDone, syncAch13 } from '../os13.js';
import { ORDERS2 } from './workshop2.js';

import { nySeason, seasonalDone, unlockSeason } from '../season.js';
import { ORDERS3 } from './workshop3.js';

import { coins, money, payFor, hasItem, itemsOf, SHOP_URL } from '../wallet.js';
import { dailyOrder, dailyInfo, syncDaily, msToNext } from './daily.js';
import { hold } from '../unsaved.js';

import { buildsDone, buildOpen, syncBuilds, buildPay } from '../builds.js';
import { BUILD_ORDERS, STAND } from './buildorders.js';

import { SHOP, SHOP_NEW, shopCards } from './lavka.js';

import { laptopShelf } from '../wow/fix-shelf.js';
import { loose } from '../wow/loose.js';
import '../world-boot.js';

const beep = () => tone(2300, 0.35, { type: 'square', vol: 0.07 });
const hiss = (d = 0.3) => noise(d, { vol: 0.07, hp: 2500, lp: 9000 });
const rnd = n => Math.floor(Math.random() * n);


function scenePower({ stage, say, done, later }) {
  let sw = false, hdmi = 'mb', busy = false;
  const swBtn = h('button', { class: 'ws-switch', type: 'button', 'aria-label': 'PSU rocker switch', 'aria-pressed': 'false' }, h('i', {}, 'I'), h('i', {}, 'O'));
  const port = (id, label) => h('button', { class: 'ws-port hdmi', type: 'button', title: label, 'aria-label': label }, h('span', { class: 'ws-plug' }));
  const fake = (cls, label) => h('span', { class: 'ws-port ' + cls, title: label });
  const pMb = port('mb', 'Motherboard HDMI'), pGpu = port('gpu', 'Graphics card HDMI');
  const fan = h('div', { class: 'ws-fan' });
  const mon = h('div', { class: 'ws-mon' }, h('span', {}, 'No signal'));
  const btn = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--sakura)' } }, '⏻ Power on');
  const paint = () => {
    swBtn.classList.toggle('on', sw); swBtn.setAttribute('aria-pressed', String(sw));
    pMb.classList.toggle('in', hdmi === 'mb'); pGpu.classList.toggle('in', hdmi === 'gpu');
  };
  swBtn.addEventListener('click', () => {
    sw = !sw; tone(sw ? 520 : 260, 0.05, { vol: 0.09 }); paint();
    fan.classList.remove('spin'); mon.className = 'ws-mon';
    say(sw ? 'Click. Switch is at "I".' : 'Click. Switch is at "O". It\'s definitely not turning on like that.');
  });
  const move = to => {
    if (hdmi === to) return say('The monitor cable\'s already here.');
    hdmi = to; tone(700, 0.05, { vol: 0.08 }); paint();
    fan.classList.remove('spin'); mon.className = 'ws-mon';
    say(to === 'gpu' ? 'Monitor cable moved to the graphics card.' : 'Monitor cable is back in the motherboard.');
  };
  pMb.addEventListener('click', () => move('mb'));
  pGpu.addEventListener('click', () => move('gpu'));
  btn.addEventListener('click', () => {
    if (busy) return;
    sfx.click();
    if (!sw) { fan.classList.remove('spin'); mon.className = 'ws-mon'; return say('You press the button… nothing. The fan didn\'t even twitch. Take a look at the PSU.'); }
    fan.classList.add('spin');
    if (hdmi === 'mb') { mon.className = 'ws-mon nosig'; return say('The tower spins up! But the monitor says "No signal". Check where its cable is plugged in.'); }
    busy = true; sfx.beep(); mon.className = 'ws-mon on'; mon.firstChild.textContent = '🌸 IronOS';
    say('One short beep, and there\'s a picture on the monitor!');
    later(done, 1100);
  });
  paint();
  stage.append(h('div', { class: 'ws-power-scene' }, h('div', { class: 'ws-rear' },
    h('div', { class: 'ws-psu' }, fan, h('div', { class: 'ws-psu-r' }, h('small', {}, 'POWER SUPPLY'), swBtn, h('span', { class: 'ws-inlet' }))),
    h('div', { class: 'ws-io' }, h('small', {}, 'MOTHERBOARD'), h('div', { class: 'ws-ports' }, fake('ps2', 'PS/2'), fake('usb', 'USB'), fake('usb', 'USB'), pMb, fake('lan', 'LAN'), fake('aud', 'Audio'))),
    h('div', { class: 'ws-io gpu' }, h('small', {}, 'GRAPHICS CARD'), h('div', { class: 'ws-ports' }, pGpu, fake('dp', 'DisplayPort'), fake('dp', 'DisplayPort')))),
  h('div', { class: 'ws-aside' }, mon, btn, h('small', { class: 'muted' }, 'This is the back of the tower. If it reacts to the mouse, you can touch it.'))));
  say('The tower is on the bench with its back to you. Find out why it won\'t turn on.');
}


function sceneFilm({ stage, say, done, every }) {
  let prog = 0, peeled = false, lastHiss = 0;
  const temp = h('b', { class: 'ws-temp hot' }, '99 °C');
  const view = h('div', { class: 'ws-coolview' });
  const act = h('div', { class: 'ws-acts' });
  stage.append(h('div', { class: 'ws-film-scene' }, view, h('div', { class: 'ws-aside' }, h('small', {}, 'CPU temperature'), temp, act)));

  function top() {
    fill(view, h('div', { class: 'ws-cooler-top' }, h('div', { class: 'ws-fan spin fast' }), h('small', {}, 'cooler roaring')));
    fill(act, h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--lemon)' }, onclick: base }, '🔧 Pull the cooler and flip it'));
    say('New cooler, fresh paste, and the CPU is cooking. Pull the cooler and look at the cold plate.');
  }
  function base() {
    tone(300, 0.08, { vol: 0.08 });
    const film = h('button', { class: 'ws-filmtab', type: 'button', 'aria-label': 'Protective film on the cooler\'s cold plate. Pull' },
      h('span', {}, '⚠ REMOVE BEFORE INSTALLATION ⚠'), h('i', { class: 'ws-corner' }, 'pull'));
    const paste = h('div', { class: 'ws-pasteblob' });
    fill(view, h('div', { class: 'ws-base' }, h('div', { class: 'ws-copper' }, h('small', {}, 'cold plate')), paste, film));
    fill(act, h('small', { class: 'muted' }, 'Drag the film by its corner with the mouse or a finger. Clicking works too.'));
    say('There\'s clear factory film on the cold plate. And the paste went on right over it. Pull it by the corner.');
    const pull = d => {
      if (peeled) return;
      prog = Math.min(1, prog + d);
      film.style.setProperty('--p', prog);
      paste.style.opacity = String(1 - prog);
      if (performance.now() - lastHiss > 90) { lastHiss = performance.now(); noise(0.06, { vol: 0.05, hp: 1800, lp: 6000 }); }
      if (prog >= 1) {
        peeled = true; film.classList.add('off'); paste.remove();
        tone(180, 0.09, { type: 'sine', vol: 0.25, slide: 620 });
        say('Zzzip-POP! The film is off. Along with the paste that was sitting on it.');
        fill(act, h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--mint)' }, onclick: mount }, '🧴 Apply paste and mount the cooler'));
      }
    };
    let px = null, py = 0, moved = false;
    film.addEventListener('pointerdown', e => { px = e.clientX; py = e.clientY; moved = false; try { film.setPointerCapture(e.pointerId); } catch {  } });
    film.addEventListener('pointermove', e => {
      if (px == null) return;
      const d = Math.hypot(e.clientX - px, e.clientY - py);
      if (d > 2) { moved = true; pull(d / 240); px = e.clientX; py = e.clientY; }
    });
    const up = () => { px = null; };
    film.addEventListener('pointerup', up); film.addEventListener('pointercancel', up);
    film.addEventListener('click', () => { if (!moved) pull(0.2); moved = false; });
  }
  function mount() {
    fill(view, h('div', { class: 'ws-cooler-top' }, h('div', { class: 'ws-fan spin' }), h('small', {}, 'cooler humming')));
    fill(act, h('small', { class: 'muted' }, 'Running a stress test…'));
    sfx.squish();
    const t0 = performance.now();
    const stop = every(() => {
      const k = Math.min(1, (performance.now() - t0) / 2200), v = Math.round(99 - 58 * k);
      temp.textContent = v + ' °C'; temp.classList.toggle('hot', v > 70);
      if (k >= 1) { stop(); say('41 °C under load. Silence. Now the cooler is actually cooling.'); done(); }
    }, 100);
  }
  top();
}


const WAVE = 2200;                                   
const wave = t => { const x = (t % WAVE) / WAVE; return x < 0.5 ? x * 2 : 2 - x * 2; };
function sceneSocket({ stage, say, done, loop, later, restart }) {
  const N = 9, cells = [];
  let tool = 'tweezers', hair = true, strikes = 0, sel = -1, left = 4, finished = false;
  const free = [];
  for (let i = 0; i < N * N; i++) { const r = (i / N) | 0, c = i % N; if (!(r > 2 && r < 6 && c > 2 && c < 6)) free.push(i); }
  const bent = new Map();
  while (bent.size < 4) { const i = free[rnd(free.length)]; if (!bent.has(i)) bent.set(i, 25 + rnd(40) * (rnd(2) ? 1 : -1)); }
  const hairAt = [...bent.keys()][0];

  const grid = h('div', { class: 'ws-pins' });
  for (let i = 0; i < N * N; i++) {
    const r = (i / N) | 0, c = i % N, hole = r > 2 && r < 6 && c > 2 && c < 6;
    const b = hole ? h('span', { class: 'ws-pin hole' }) : h('button', { class: 'ws-pin' + (bent.has(i) ? ' bent' : ''), type: 'button', 'aria-label': bent.has(i) ? 'Bent pin' : 'Socket pin' }, h('i'));
    if (bent.has(i)) b.style.setProperty('--a', bent.get(i) + 'deg');
    if (!hole) b.addEventListener('click', () => pin(i, b));
    cells.push(b); grid.append(b);
  }
  const hairEl = h('button', { class: 'ws-hair', type: 'button', 'aria-label': 'Something thin is stuck between the pins',
    style: { left: ((hairAt % N) / N * 100 - 12) + '%', top: (((hairAt / N) | 0) / N * 100 + 2) + '%', '--r': (rnd(50) - 25) + 'deg' } });
  hairEl.addEventListener('click', () => {
    if (tool !== 'tweezers') return say('The needle won\'t grab it. Use the tweezers.');
    hair = false; hairEl.remove(); tone(900, 0.05, { vol: 0.08 });
    say('The tweezers pull out… a cat hair. Black. With a metallic sheen. Somebody has definitely been here.');
    bus.emit('cat:hair');
    check();
  });
  const sock = h('div', { class: 'ws-socket' }, grid, hairEl);

  const mark = h('i', { class: 'ws-mark' });
  const zone = hasItem('hand3') ? 0.2 : 0.13;        
  const gauge = h('div', { class: 'ws-gauge' + (zone > 0.13 ? ' wide' : ''), hidden: true }, h('div', { class: 'ws-zone' }), mark);
  const press = h('button', { class: 'btn', type: 'button', hidden: true, style: { '--c': 'var(--mint)' } }, '💉 Nudge with needle');
  const lives = h('small', { class: 'muted' }, '');
  const tools = h('div', { class: 'ws-tools' });
  const zoomBtn = h('button', { class: 'ws-tool', type: 'button', 'aria-pressed': 'false' }, '🔍 Magnifier');
  zoomBtn.addEventListener('click', () => { const on = sock.classList.toggle('zoom'); zoomBtn.classList.toggle('on', on); zoomBtn.setAttribute('aria-pressed', String(on)); say(on ? 'Under the magnifier the bent pins jump right out.' : 'Magnifier put away.'); });
  const paintTools = () => {
    fill(tools, zoomBtn, [['tweezers', '🥢 Tweezers'], ['needle', '💉 Syringe needle']].map(([id, label]) =>
      h('button', { class: 'ws-tool' + (tool === id ? ' on' : ''), type: 'button', onclick: () => { tool = id; unselect(); paintTools(); say(id === 'needle' ? 'Needle in hand. Pick a bent pin.' : 'Tweezers in hand. They\'re for pulling out whatever is stuck.'); } }, label)));
    lives.textContent = `Bent pins: ${left} · strikes left: ${3 - strikes}`;
  };
  function unselect() { if (sel >= 0) cells[sel].classList.remove('sel'); sel = -1; gauge.hidden = true; press.hidden = true; }
  function pin(i, b) {
    if (finished) return;
    if (tool !== 'needle') return say('Tweezers won\'t straighten a pin: you\'ll snap it. Use the needle.');
    if (!b.classList.contains('bent')) return say('This pin is straight. If it works, don\'t touch it.');
    if (hair && i === hairAt) return say('Can\'t get at this pin: something thin is in the way. Pull that out with the tweezers first.');
    unselect(); sel = i; b.classList.add('sel'); gauge.hidden = false; press.hidden = false;
    say('The pendulum is swinging. Hit "Nudge" when the mark is in the green zone: that\'s when your hand is steady.');
  }
  press.addEventListener('click', () => {
    if (sel < 0 || finished) return;
    const off = Math.abs(wave(performance.now()) - 0.5), b = cells[sel];
    if (off <= zone) {
      b.classList.remove('bent', 'sel'); b.setAttribute('aria-label', 'Socket pin'); left--; ding();
      sel = -1; gauge.hidden = true; press.hidden = true;
      say(left ? `Pin's straight. ${left} to go.` : 'The last pin is back in formation.');
      check();
    } else if (off <= zone * 2) { tone(400, 0.06, { vol: 0.08 }); say('Close. The pin moved but it\'s still crooked. Again, in the green zone.'); }
    else {
      strikes++; sfx.error();
      if (strikes >= 3) { finished = true; say('Snap. The pin broke off. The customer hasn\'t noticed yet… Grab a donor socket and start over.'); later(restart, 2200); }
      else say(`Ouch! That pin made an ugly crunch. Careful. Strikes left: ${3 - strikes}.`);
    }
    paintTools();
  });
  function check() {
    paintTools();
    if (!left && !hair && !finished) { finished = true; unselect(); say('The grid is straight and clear of debris. Drop in the CPU: both sticks of RAM are detected!'); later(done, 1000); }
    else if (!left && hair) say('The pins are straight, but there\'s still something in the socket.');
  }
  loop(() => { if (!gauge.hidden) mark.style.left = (wave(performance.now()) * 100) + '%'; });
  paintTools();
  stage.append(h('div', { class: 'ws-sock-scene' }, sock, h('div', { class: 'ws-aside' }, tools, gauge, press, lives)));
  say('An LGA socket under the magnifier. Four pins are bent, and something is stuck between them.');
}


function sceneCaps({ stage, say, done, later }) {
  const side = () => (rnd(2) ? 'l' : 'r');
  const mk = (id, state) => { const minus = side(); return { id, type: 'cap', minus, cap: { state, stripe: minus }, known: false }; };
  const els = [mk('C1', 'ok'), mk('C2', 'swollen'), { id: 'L1', type: 'choke', whistle: false, taped: false }, mk('C3', 'ok'),
    mk('C4', 'short'), { id: 'L2', type: 'choke', whistle: true, taped: false }, mk('C5', 'swollen'), mk('C6', 'ok')];
  let tool = 'meter', hand = 'l', finished = false;
  const board = h('div', { class: 'ws-pcb' });
  const lcd = h('div', { class: 'ws-lcd' }, '—');
  const tools = h('div', { class: 'ws-tools' });
  const handBox = h('div', { class: 'ws-hand' });
  const test = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--sakura)' } }, '⚡ Power up the board');

  function paint() {
    fill(board, els.map(e => {
      let inner, cls = 'ws-el ' + e.type;
      if (e.type === 'choke') { cls += (e.whistle && !e.taped ? ' whistle' : '') + (e.taped ? ' taped' : ''); inner = h('span', { class: 'ws-choke' }, e.taped ? h('i', { class: 'ws-tape' }) : null); }
      else if (!e.cap) { cls += ' empty'; inner = h('span', { class: 'ws-pads' }); }
      else { cls += ' ' + e.cap.state + (e.known ? ' known' : ''); inner = h('span', { class: 'ws-can s-' + e.cap.stripe }); }
      return h('button', { class: cls, type: 'button', 'aria-label': e.id, onclick: () => use(e) }, inner,
        h('small', { class: 'ws-silk' + (e.type === 'cap' ? ' m-' + e.minus : '') }, e.id));
    }));
    fill(tools, [['meter', '📟 Multimeter'], ['iron', '🔥 Soldering iron'], ['tape', '🟦 Electrical tape']].map(([id, label]) =>
      h('button', { class: 'ws-tool' + (tool === id ? ' on' : ''), type: 'button', onclick: () => { tool = id; paint(); } }, label)));
    fill(handBox, h('small', {}, 'New cap in hand:'), h('span', { class: 'ws-can s-' + hand }),
      h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => { hand = hand === 'l' ? 'r' : 'l'; tone(600, 0.04, { vol: 0.06 }); paint(); } }, '🔄 Rotate'));
  }
  function use(e) {
    if (finished) return;
    if (tool === 'meter') {
      if (e.type === 'choke') { lcd.textContent = '0.1 Ω'; return say(`${e.id}: 0.1 Ω. Normal for a coil.${e.whistle && !e.taped ? ' But the whine sets your teeth on edge.' : ''}`); }
      if (!e.cap) { lcd.textContent = 'OL'; return say(`${e.id}: empty pads. There should be a cap here.`); }
      const bad = ['swollen', 'short', 'blown'].includes(e.cap.state);
      if (bad) { e.known = true; lcd.textContent = '0.0 Ω ♪'; beep(); paint(); return say(`${e.id}: BEEEEP! Dead short.${e.cap.state === 'short' ? ' And it looked perfectly healthy.' : ' Then again, the bulging top gave it away.'} Replace it.`); }
      lcd.textContent = '∞ Ω'; return say(`${e.id}: the meter shows it charging, then runs off to infinity. It's alive.`);
    }
    if (tool === 'iron') {
      if (e.type === 'choke') return say('Keep the iron off the choke. It\'s not broken, it just whines.');
      hiss();
      if (e.cap) { const was = e.cap.state; e.cap = null; e.known = false; paint(); return say(was === 'ok' || was === 'new' ? `${e.id} desoldered. It was a good one… Oh well, we'll fit a new one.` : `${e.id} desoldered. Holes cleared. Now you can see the silkscreen: the filled-in side is negative.`); }
      e.cap = { state: 'new', stripe: hand }; paint();
      return say(`New cap soldered into ${e.id}. The stripe on the can is negative. Make sure it faces the filled-in side of the silkscreen.`);
    }
    if (e.type !== 'choke') return say('Electrical tape on a capacitor. Bold, but useless.');
    if (e.taped) return say('There\'s tape here already. A second layer would be art.');
    e.taped = true; tone(220, 0.07, { vol: 0.08 }); paint();
    say(e.whistle ? `${e.id} is strapped down with blue electrical tape. The whine cut off mid-note.` : `${e.id} was quiet anyway. But it looks more professional with tape.`);
  }
  test.addEventListener('click', () => {
    if (finished) return;
    sfx.click();
    const caps = els.filter(e => e.type === 'cap');
    const hole = caps.find(e => !e.cap);
    if (hole) return say(`Too early to power up: ${hole.id} is empty.`);
    const wrong = caps.find(e => e.cap.state === 'new' && e.cap.stripe !== e.minus);
    if (wrong) {
      wrong.cap.state = 'blown'; sfx.boom(); salute(['🎊', '✨', '💥', '🎉'], 26); paint();
      return say(`POP! ${wrong.id} was in backwards and went off like a confetti cannon. The stripe is negative. Desolder it and fit a new one.`);
    }
    const bad = caps.find(e => ['swollen', 'short', 'blown'].includes(e.cap.state));
    if (bad) { sfx.error(); return say(bad.cap.state === 'short' ? 'The fan twitched and the board tripped protection. There\'s still a shorted cap somewhere. Buzz them all out with the multimeter.' : `No POST: ${bad.id} is still ${bad.cap.state === 'blown' ? 'blown' : 'bulging'}.`); }
    const w = els.find(e => e.type === 'choke' && e.whistle && !e.taped);
    if (w) { tone(3900, 0.6, { type: 'sine', vol: 0.05 }); return say(`The board fired up! But ${w.id} is whining so loud the neighborhood dogs are looking around. This calls for blue electrical tape.`); }
    finished = true; sfx.beep(); say('One short beep. Silence. The 2008 board is back in service.'); later(done, 1000);
  });
  paint();
  stage.append(h('div', { class: 'ws-caps-scene' }, board, h('div', { class: 'ws-aside' }, tools, lcd, handBox, test)));
  say('A section of motherboard. The bulging ones you can spot by eye, but a cap can be shorted without showing it. Start with the multimeter.');
}


function sceneBrick({ stage, say, done, loop, later }) {
  let pin1 = rnd(2) ? 'l' : 'r', red = rnd(2) ? 'l' : 'r', clipped = false, hold = null, finished = false;
  const chip = h('div', { class: 'ws-soic' }, h('i', { class: 'ws-dot' }), h('span', {}, 'W25Q128'));
  const clip = h('div', { class: 'ws-clip' }, h('i', { class: 'ws-wire' }));
  const smoke = h('div', { class: 'ws-smoke', 'aria-hidden': 'true' });
  const area = h('div', { class: 'ws-flash-area' }, chip, clip, smoke);
  const act = h('div', { class: 'ws-acts' });
  const dump = h('div', { class: 'ws-dump' });
  const bar = h('i', {});
  const prog = h('div', { class: 'ws-prog', hidden: true }, bar);

  function paint() {
    chip.className = 'ws-soic p-' + pin1; clip.className = 'ws-clip r-' + red + (clipped ? ' on' : '');
    const got = keysFound();
    fill(dump, h('small', {}, 'Rev 2.0 firmware dump:'), KEYS.map(k => h('code', { class: got.includes(k.id) ? 'got' : '' }, got.includes(k.id) ? k.hex : '0x????')));
    if (!keysDone()) {
      fill(act, h('p', { class: 'ws-note' }, `Nothing to flash: the dump of the old firmware is incomplete (${got.length} of ${KEYS.length}). The shop doesn't have one. Word is, dmesg in the terminal has been grumbling about a chip just like this for a while.`),
        h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--grape)' }, onclick: () => open('terminal') }, '⌨️ Open Terminal'));
    } else if (!clipped) {
      fill(act, h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => { red = red === 'l' ? 'r' : 'l'; tone(600, 0.04, { vol: 0.06 }); paint(); } }, '🔄 Flip the clip'),
        h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--lemon)' }, onclick: attach }, '📎 Clip it on'));
    } else {
      const w = h('button', { class: 'btn ws-write', type: 'button', style: { '--c': 'var(--danger)' } }, '✍️ WRITE (hold)');
      const start = e => { if (hold || finished) return; hold = { t0: performance.now(), x: e.clientX ?? 0, y: e.clientY ?? 0, key: e.type === 'keydown', slack: e.pointerType === 'touch' ? 18 : 6 }; prog.hidden = false; tone(880, 0.05, { vol: 0.06 }); say('Writing… Don\'t breathe and don\'t move the mouse.'); };
      const stop = () => { if (hold && !finished) fail('Let go too early. The write was cut short and the chip is confused. Again.'); };
      w.addEventListener('pointerdown', start); w.addEventListener('pointerup', stop); w.addEventListener('pointerleave', stop); w.addEventListener('pointercancel', stop);
      w.addEventListener('pointermove', e => { if (hold && !hold.key && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > hold.slack) fail('You flinched! The clip slipped off the pins. Reseat it and start the write over.'); });
      w.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) start(e); } });
      w.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') stop(); });
      w.addEventListener('contextmenu', e => e.preventDefault());
      fill(act, w, prog, h('small', { class: 'muted' }, 'Press and hold for five seconds. Keep the mouse still. Flash and pray.'));
    }
  }
  function fail(text) { hold = null; bar.style.width = '0%'; sfx.error(); say(text); }
  function attach() {
    if (red !== pin1) {
      unlock('smoke'); sfx.bsod();
      smoke.classList.remove('go'); void smoke.offsetWidth; smoke.classList.add('go');
      say('The red wire wasn\'t on pin 1. Out comes the magic smoke 💨. Luckily it was the programmer that fried, not the chip. Grab the spare.');
      pin1 = rnd(2) ? 'l' : 'r'; red = rnd(2) ? 'l' : 'r';
      return later(paint, 900);
    }
    clipped = true; ding(); paint();
    say('Click. The clip is seated on all eight pins, red wire on pin 1. The programmer detects a W25Q128.');
  }
  loop(() => {
    if (!hold || finished) return;
    const k = (performance.now() - hold.t0) / 5000;
    bar.style.width = Math.min(100, k * 100) + '%';
    if (k >= 1) {
      finished = true; hold = null;
      say('Erase… Write… Verify… OK! The checksum checks out. So does your conscience.');
      [660, 880, 1320].forEach((f, i) => tone(f, 0.12, { type: 'square', vol: 0.07, at: i * 0.1 }));
      later(done, 1300);
    }
  });
  paint();
  stage.append(h('div', { class: 'ws-brick-scene' }, area, h('div', { class: 'ws-aside' }, dump, act)));
  say(keysDone() ? 'The BIOS chip on the bricked board. The dot on the package marks pin 1. The clip\'s red wire has to land right on it.'
    : 'A bricked board with a W25Q128 chip. The clip is ready, but there\'s nothing to flash yet.');
  return { refresh: paint };
}


const RAILS = [
  ['12V', '1.4 kΩ ↑', 'Climbing as you watch: the caps are charging. Normal.'],
  ['5V', '3.2 kΩ', 'Normal.'],
  ['3.3V', '410 Ω', 'Normal.'],
  ['1.8V', '760 Ω', 'Normal.'],
  ['PEX', '62 Ω', 'Normal.'],
  ['VCORE', '0.6 Ω', 'Low? Nope: a GPU core rail is supposed to read a fraction of an ohm. Normal.'],
  ['VMEM', '1.9 Ω', 'Now that\'s suspicious. The memory rail should read tens of ohms. One of the VRAM chips is dragging the rail down.'],
];
function sceneGpu({ stage, say, done, every, later }) {
  const bad = 1 + rnd(8);
  let step = 0, tool = 'meter', flux = false, temp = 25, inZone = 0, fixed = false, finished = false, running = false, probed = new Set();
  const lcd = h('div', { class: 'ws-lcd' }, '—');
  const log = h('pre', { class: 'ws-log' }, 'Test bench is off.');
  const mems = Array.from({ length: 8 }, (_, i) => h('button', { class: 'ws-mem', type: 'button', 'aria-label': `VRAM chip M${i + 1}` }, 'M' + (i + 1)));
  const gpu = h('div', { class: 'ws-gpuchip' }, 'GPU');
  const card = h('div', { class: 'ws-card glitch' }, h('div', { class: 'ws-memrow' }, mems.slice(0, 3)), h('div', { class: 'ws-memmid' }, mems[7], gpu, mems[3]), h('div', { class: 'ws-memrow' }, mems.slice(4, 7).reverse()), h('div', { class: 'ws-fingers' }));
  const rails = h('div', { class: 'ws-rails' });
  const tools = h('div', { class: 'ws-tools' });
  const station = h('input', { type: 'range', min: '100', max: '500', step: '5', value: '100', 'aria-label': 'Hot air temperature' });
  const stLabel = h('b', {}, '100 °C');
  const chipT = h('b', { class: 'ws-temp' }, '25 °C');
  const ring = h('i', {});
  const heat = h('div', { class: 'ws-heat', hidden: true },
    h('label', {}, 'Air: ', stLabel, station), h('div', {}, 'Chip: ', chipT, h('span', { class: 'muted' }, ' · window 220–235 °C')), h('div', { class: 'ws-prog' }, ring));
  const mats = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--sky)' } }, '🖥️ Test bench: run MATS');

  function paint() {
    fill(rails, RAILS.map(([name]) => h('button', { class: 'ws-rail' + (probed.has(name) ? ' seen' : ''), type: 'button', onclick: () => probe(name) }, name)));
    fill(tools, [['meter', '📟 Multimeter'], ['flux', '🧴 Gel flux'], ['air', '🌡️ Hot air']].map(([id, label]) =>
      h('button', { class: 'ws-tool' + (tool === id ? ' on' : ''), type: 'button', onclick: () => { tool = id; heat.hidden = id !== 'air'; paint(); if (id === 'air') say(flux ? 'Hot air in hand. Ramp the temperature up gently and hold the chip in the 220–235 °C window for five seconds.' : 'Hot air in hand. But never heat a chip dry: flux the right one first.'); } }, label)));
    mems.forEach((m, i) => { m.classList.toggle('flux', flux && i + 1 === bad); m.classList.toggle('bad', step >= 2 && i + 1 === bad && !fixed); m.classList.toggle('new', fixed && i + 1 === bad); });
    card.classList.toggle('glitch', !fixed);
  }
  function probe(name) {
    if (tool !== 'meter') return say('Power rails get checked with the multimeter.');
    const r = RAILS.find(x => x[0] === name);
    probed.add(name); lcd.textContent = r[1]; tone(1200, 0.04, { vol: 0.05 });
    if (name === 'VMEM') { beep(); if (step < 1) step = 1; }
    say(`${name}: ${r[1]}. ${r[2]}${name === 'VMEM' ? ' Put the card on the test bench and run MATS: it\'ll tell you which one.' : ''}`);
    paint();
  }
  mats.addEventListener('click', async () => {
    if (running || finished) return;
    if (step < 1) return say('Check the power rails first. You don\'t put a card on the bench blind: what if there\'s a dead short?');
    running = true; sfx.beep();
    const lines = ['IronMATS 4.5 · VRAM test', 'Adapter: PixelForce 60 Ti · 8 GB GDDR6', ''];
    log.textContent = lines.join('\n');
    for (let i = 1; i <= 8; i++) {
      await new Promise(r => later(r, 260));
      const fail = i === bad && !fixed;
      lines.push(`M${i} (U${i})  ${fail ? 'FAIL  ' + (700 + rnd(900)) + ' errors' : 'OK'}`);
      log.textContent = lines.join('\n'); log.scrollTop = log.scrollHeight;
      fail ? sfx.error() : tone(900, 0.03, { vol: 0.04 });
    }
    running = false;
    if (fixed) { lines.push('', 'Errors: 0. Memory OK.'); log.textContent = lines.join('\n'); finished = true; say('MATS passed without a single error. The squares are gone.'); return later(done, 1100); }
    lines.push('', `Errors in chip M${bad}. The rest are clean.`); log.textContent = lines.join('\n');
    if (step < 2) step = 2;
    paint(); say(`MATS is flagging chip M${bad}. That's the one to swap: flux around the chip, then hot air.`);
  });
  mems.forEach((m, i) => m.addEventListener('click', () => {
    if (finished) return;
    if (tool === 'meter') return say('You can\'t probe a VRAM chip. Probes are for power rails; MATS finds the bad chip.');
    if (step < 2) return say('No telling which chip to touch yet. Diagnose first: multimeter, then MATS.');
    if (i + 1 !== bad) return say(`M${i + 1} is fine. MATS flagged M${bad}.`);
    if (tool === 'flux') { flux = true; sfx.squish(); paint(); return say('Gel flux is down around the chip. Now hot air.'); }
    say(flux ? 'The hot air is already aimed at this chip. Bring the temperature up with the slider.' : 'Without flux the solder balls won\'t flow. Gel flux first.');
  }));
  station.addEventListener('input', () => { stLabel.textContent = station.value + ' °C'; });
  let last = performance.now();
  every(() => {
    const now = performance.now(), dt = Math.min(0.6, (now - last) / 1000); last = now;
    if (fixed || finished) return;
    const on = tool === 'air' && flux;
    
    const target = on ? Math.max(25, +station.value * 0.62 + (hasItem('airpro') ? 0 : Math.sin(now / 1100) * 4)) : 25;
    temp += (target - temp) * Math.min(1, dt / 1.3);
    chipT.textContent = Math.round(temp) + ' °C';
    const ok = temp >= 220 && temp <= 235;
    chipT.className = 'ws-temp' + (ok ? ' ok' : temp > 235 ? ' hot' : '');
    if (temp > 300) {
      temp = 25; inZone = 0; station.value = '100'; stLabel.textContent = '100 °C'; ring.style.width = '0%'; sfx.boom();
      return say('The PCB is blistering! You took it past 300 °C. Grab a donor card, flux already applied. Easy on the slider.');
    }
    inZone = ok ? inZone + dt : 0;
    ring.style.width = Math.min(100, inZone / 5 * 100) + '%';
    if (inZone >= 5) {
      fixed = true; ding(); heat.hidden = true; tool = 'meter'; paint();
      say(`The balls flowed, the old chip lifted off, the new one dropped into place and self-aligned. M${bad} replaced. Let it cool and test it on the bench.`);
    }
  }, 100);
  paint();
  stage.append(h('div', { class: 'ws-gpu-scene' }, h('div', {}, card, h('small', { class: 'muted ws-cap' }, 'PixelForce 60 Ti, cooler off')),
    h('div', { class: 'ws-aside' }, tools, h('small', {}, 'Power rails:'), rails, lcd, heat, mats, log)));
  say('A graphics card fresh off a mining rig: artifacts, little squares all over. The procedure: check the power rails → test bench and MATS → flux → hot air → MATS again.');
}


const ORDERS = [
  { id: 'power', rank: 'E', icon: '🔌', av: '👩', title: 'Won\'t turn on at all', client: 'Marina Sergeevna', need: 0, scene: scenePower,
    quote: 'I only dusted behind it yesterday, and today it won\'t turn on! My husband is already eyeing a new graphics card for two thousand dollars…',
    thanks: 'Oh. That\'s it? And my husband was all set to buy a new graphics card… Don\'t tell him!' },
  { id: 'film', rank: 'D', icon: '✈️', av: '🥵', title: 'Roars like a 747 on takeoff', client: 'Running Hot', need: 0, scene: sceneFilm,
    quote: 'It hits 99 degrees and howls, and the cooler is brand new! I didn\'t skimp on the paste, I swear.',
    thanks: 'So the film was on there this whole time?.. Just don\'t tell the forum.' },
  { id: 'socket', rank: 'B', icon: '🔍', av: '👷', title: 'Cleaned the socket with a toothbrush', client: 'MacGyver', need: 2, scene: sceneSocket,
    quote: 'Now it only sees half the RAM. It was a soft brush! I tested it on myself.',
    thanks: 'Dual-channel is back! I threw the brush out. Well, almost: it cleans my keyboard now.',
    help: 'The magnifier highlights bent pins. Tweezers are for pulling out debris, the syringe needle is for straightening pins.\n\nThe needle slips over a pin like a sleeve. Nudge when the pendulum is in the green zone. Three bad slips and the pin snaps off.' },
  { id: 'caps', rank: 'A', icon: '🛢️', av: '💡', title: 'Whining and bulging', client: 'Analog Resistor', need: 2, scene: sceneCaps,
    quote: 'A mobo from 2008. Coil whine, and the caps have puffed up. Don\'t offer me a new one: this one\'s family.',
    thanks: 'Silence… And she booted on the first try! Well, the second. But that\'s a tradition of hers.',
    help: 'Set the multimeter to continuity and touch the probes to the leads. A beep means a dead short: replace it. A bulging top means replace it too, beep or no beep.\n\nElectrolytics are polarized. The stripe on the can is negative. On the board, the filled-in half of the circle is negative too. Get it backwards and it goes pop.\n\nCoil whine isn\'t a fault: the windings vibrate. The cure is a drop of varnish or blue electrical tape.' },
  { id: 'brick', rank: 'S', icon: '🧱', av: '🦉', title: 'Bricked by a thunderstorm', client: 'Redeye', need: 4, scene: sceneBrick,
    quote: 'I was flashing the BIOS in a thunderstorm. The cat yanked the cord. Now it\'s not a motherboard, it\'s a brick with RGB.',
    thanks: 'It beeps! One short! You\'re a wizard with a SOIC clip. And I bought the cat a cord of his own.',
    help: 'The CH341A programmer reads and writes the BIOS chip in-circuit, through an 8-pin SOIC clip.\n\nPin 1 is marked by the dot on the package. The red wire of the clip\'s ribbon cable has to land on it. Get it backwards and out comes the magic smoke.\n\nFlashing takes a dump: a copy of the old firmware. The shop doesn\'t have one, so you\'ll have to dig it up yourself. Word is, dmesg in the terminal has been grumbling about a chip just like this for a while.' },
  { id: 'gpu', rank: 'S', icon: '🎮', av: '🧔', title: 'Artifacts after mining', client: 'Dusty Heatsink', need: 4, scene: sceneGpu,
    quote: 'Bought a used graphics card. The seller swore it never mined: his grandma only played solitaire on it. It artifacts. Little squares.',
    thanks: 'The squares are gone! I\'ll say hi to the seller\'s grandma. And to her mining farm.',
    help: 'Ballpark resistance to ground (card unpowered, one probe on ground). Numbers drift from board to board; on a real card, go by the schematic:\n\n12V — hundreds of Ω up to kΩ, climbing (caps charging)\n5V — a few kΩ\n3.3V — hundreds of Ω\n1.8V — hundreds of Ω\nPEX — tens of Ω\nVCORE (GPU core) — a fraction of an ohm. That\'s normal, not a short\nVMEM (memory) — tens of Ω; single digits mean suspect the VRAM\n\nMATS is a VRAM test you run on the bench: it shows which chip is throwing errors.\n\nChip swap: gel flux all around, then hot air at 220–235 °C for about five seconds. Underheat it and the balls won\'t melt. Past 300 °C the PCB blisters.' },
];
const ALL = [...ORDERS, ...ORDERS2, ...ORDERS3];
const isShift = o => SHIFT_IDS.includes(o.id);
const isSeasonal = o => ORDERS3.includes(o);
const isBuild = o => BUILD_ORDERS.includes(o);
const isShop = o => o === SHOP || o === SHOP_NEW;
const isStand = o => o === STAND || isShop(o);               
const unlockedAt = o => (o.fix ? !o.lock() : isStand(o) || allOpen() ? true : isBuild(o) ? buildOpen(o) : isSeasonal(o) ? nySeason() : isShift(o) ? shiftOpen() && shiftDone().length >= o.need : repairsDone().length >= o.need);
const FORUM = 'https://forum.iron';

const isDaily = o => o.id === 'daily';
const findOrder = id => (id === 'daily' ? dailyOrder() : id === 'stand' ? STAND : id === 'shop' ? SHOP : id === 'shop-new' ? SHOP_NEW : ALL.find(x => x.id === id) || BUILD_ORDERS.find(x => x.id === id));



const dues = new Map(), dueKey = o => o.id + (o.day || '');
const owe = (o, res) => { if (res) dues.set(dueKey(o), { o, res }); else dues.delete(dueKey(o)); hold('receipt', dues.size > 0); };
bus.on('reset', () => { dues.clear(); hold('receipt', false); });
const hm = ms => `${Math.floor(ms / 3600e3)} h ${Math.floor(ms % 3600e3 / 60e3)} min`;

registerApp({
  id: 'workshop', title: 'Repair Bench', icon: '🧰', w: 940, h: 640, color: 'peach',
  render(body, win, args = {}) {
    needCss('css/os12.css');
    let cur = null, token = 0, cleanups = [], api = null;
    const board = h('div', { class: 'ws-board' });
    const bench = h('div', { class: 'ws-bench' });
    const root = h('div', { class: 'ws' }, board, bench);
    body.append(root);

    let busy = false, book = false;                            
    
    let safe = false, live = null, gone = false, asking = null;
    const grip = x => { busy = x; hold(win, x); win.guard = atRisk() ? leave : null; };
    
    const atRisk = () => busy && !(live && isBuild(live));
    
    const leave = () => asking ||= dialog({ title: 'The bench is busy', icon: '🧰', text: 'An unfinished repair isn\'t saved: leave now and you\'ll start from scratch.', buttons: [{ label: 'I\'ll finish first', value: false }, { label: 'Leave anyway', value: true }] })
      .then(v => v === true).finally(() => { asking = null; });
    const unless = fn => { if (!atRisk()) return fn(); leave().then(ok => { if (ok && !gone) fn(); }); };
    const home = () => unless(() => { stopScene(); cur = null; blank(); renderBoard(); });
    
    const pick = id => { if (live && cur === id && !isShop(live) && (!live.day || live.day === dailyInfo().day)) return; unless(() => openOrder(id)); };
    const lap = laptopShelf({ win, body, root, board, bench, renderBoard, openOrder, pick, settled, say0: t => say0(t), cur: () => cur, busy: atRisk, cash, noCash, payLine: (...a) => payLine(...a), forumBtn: () => forumBtn(), stopScene, home });
    
    win.stay = () => (atRisk() || dues.size || loose.any() ? 'There\'s unfinished work on the bench, and it only lives in this window. Finish it and the bench will move.' : '');

    function stopScene() { live = null; safe = false; grip(false); token++; cleanups.forEach(f => { try { f(); } catch {  } }); cleanups = []; api = null; }

    const purse = () => h('div', { class: 'ws-purse', title: 'Customers pay in washers. Spend them at the Swap Meet' }, h('span', {}, `💰 ${money(coins())}`),
      h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--peach)' }, onclick: () => open('browser', { url: SHOP_URL }) }, '🛒 Swap Meet'));
    function renderBoard() {
      if (lap.on()) return fill(board, lap.tabs(), dueCards(), purse(), lap.cards());
      const got = repairsDone(), got2 = shiftDone(), rank = masterRank();
      const got3 = buildsDone(), skilled = got.length + got2.length + got3.length + seasonalDone().length > 0 || dailyInfo().total > 0;
      const card = o => {
        const night = isShift(o), build = isBuild(o), mine = build ? got3 : isSeasonal(o) ? seasonalDone() : night ? got2 : got;
        const fixed = mine.includes(o.id), openOk = unlockedAt(o);
        return h('button', { type: 'button', class: 'ws-order' + (o.id === cur ? ' on' : '') + (fixed ? ' fixed' : '') + (openOk ? '' : ' locked'),
          onclick: () => (openOk ? pick(o.id) : say0(build ? `You get this build after delivering ${o.need}. So far: ${got3.length}.` : night ? `Night jobs needed for this one: ${o.need}. So far: ${got2.length}.` : `You get this job after finishing ${o.need}. So far: ${got.length}.`)) },
        h('span', { class: 'ws-rank r-' + o.rank }, o.rank), h('span', { class: 'ws-oi' }, openOk ? o.icon : '🔒'),
        h('span', { class: 'ws-ot' }, h('b', {}, openOk ? `"${o.title}"` : build ? 'A tougher build' : 'A tougher job'),
          h('small', {}, openOk ? (build ? `${o.client} · ${money(o.budget)}` : o.client) : build ? `unlocks after ${o.need} builds` : night ? `night jobs needed: ${o.need}` : `unlocks after ${o.need} jobs`)),
        fixed ? h('span', { class: 'ws-ok' }, '✅') : null);
      };
      fill(board, lap.tabs(), dueCards(),
        h('div', { class: 'ws-me' }, h('div', { class: 'ws-badge' }, rank.letter), h('div', {}, h('small', {}, 'Your rank'), h('b', {}, rank.title),
          h('div', { class: 'bar' }, h('i', { style: { width: (got.length / ORDERS.length * 100) + '%', '--c': 'var(--peach)' } })))),
        purse(),
        lap.lesson(skilled, true),
        h('div', { class: 'ws-h' }, '📅 Job of the Day'),
        (() => {
          const di = dailyInfo(), dz = dailyOrder();
          return h('button', { type: 'button', class: 'ws-order daily' + (cur === 'daily' ? ' on' : '') + (di.done ? ' fixed' : ''), onclick: () => pick('daily') },
            h('span', { class: 'ws-rank' }, '📅'), h('span', { class: 'ws-oi' }, dz.icon),
            h('span', { class: 'ws-ot' }, h('b', {}, di.done ? 'Today\'s is closed' : 'Bench diagnostics'),
              h('small', {}, di.done ? `next one in ${hm(msToNext())}${di.streak > 1 ? ` · day streak: ${di.streak}` : ''}` : `${dz.client}${di.streak ? ` · day streak: ${di.streak}` : ''}`)),
            di.done ? h('span', { class: 'ws-ok' }, '✅') : null);
        })(),
        h('div', { class: 'ws-h' }, '📋 Job board'),
        ORDERS.map(card),
        nySeason() || allOpen() ? [h('div', { class: 'ws-h ws-h2' }, '🎄 Seasonal job'), ORDERS3.map(card), h('small', { class: 'muted' }, 'Through January 10 only. Open to everyone: it\'s the holidays.')] : null,
        
        h('div', { class: 'ws-h ws-h2' }, '🌙 Night shift'),
        shiftOpen() || allOpen() ? [
          h('div', { class: 'ws-sheet', title: 'Night-shift timesheet: a check mark for every night job' }, h('small', {}, 'Shift timesheet'),
            h('div', {}, ORDERS2.map(o => h('span', { class: 'ws-stamp' + (got2.includes(o.id) ? ' got' : '') }, got2.includes(o.id) ? o.icon : '·')))),
          ORDERS2.map(card),
        ] : h('button', { type: 'button', class: 'ws-order locked', onclick: () => say0(`You get night customers after ${SHIFT_NEED} finished jobs. So far: ${got.length}.`) },
          h('span', { class: 'ws-rank' }, '?'), h('span', { class: 'ws-oi' }, '🔒'),
          h('span', { class: 'ws-ot' }, h('b', {}, 'The shop is open nights too'), h('small', {}, `unlocks after ${SHIFT_NEED} jobs`))),
        
        h('div', { class: 'ws-h ws-h2' }, '🖥️ Custom builds'),
        h('div', { class: 'ws-sheet bsheet', title: 'Invoices: a check mark for every build delivered' }, h('small', {}, 'Invoices'),
          h('div', {}, BUILD_ORDERS.map(o => h('span', { class: 'ws-stamp' + (got3.includes(o.id) ? ' got' : '') }, got3.includes(o.id) ? o.icon : '·')))),
        h('button', { type: 'button', class: 'ws-order stand' + (cur === 'stand' ? ' on' : ''), onclick: () => pick('stand') },
          h('span', { class: 'ws-rank' }, '🔧'), h('span', { class: 'ws-oi' }, '🖥️'),
          h('span', { class: 'ws-ot' }, h('b', {}, 'Your own bench'), h('small', {}, 'no customer, no budget: the old Build a PC'))),
        BUILD_ORDERS.map(card),
        shopCards(cur, pick),
        
        h('div', { class: 'ws-near muted' }, 'No customer needed:',
          h('button', { type: 'button', onclick: () => open('scope', { src: 'bench' }) }, '🔬 probe a board'),
          h('button', { type: 'button', onclick: () => open('case3d') }, '🧊 take apart the 3D tower')),
        lap.lesson(skilled, false),
        h('p', { class: 'ws-foot muted' }, 'The faults are made up, the techniques are real. The mat is anti-static, the tape is blue.'));
    }
    const dueCards = () => [...dues.values()].map(({ o, res }) => h('button', { type: 'button', class: 'ws-order daily', onclick: () => unless(() => punch(o, res)) },
      h('span', { class: 'ws-rank' }, '🧾'), h('span', { class: 'ws-oi' }, o.icon), h('span', { class: 'ws-ot' }, h('b', {}, 'Receipt not rung up yet'), h('small', {}, `"${o.title}"`))));
    const say0 = text => { sfx.error(); bus.emit('toast', { icon: '🔒', title: 'Not yet', text }); };

    function blank() {
      grip(false);
      root.classList.remove('working', 'night', 'fxs', 'uch');
      fill(bench, h('div', { class: 'ws-blank' }, h('div', { class: 'ws-kit' }, '🧰'),
        h('b', {}, 'Iron Lady\'s Service Center'),
        h('p', {}, 'On the bench: soldering mat, multimeter, iron, hot air, magnifier and blue electrical tape. Customers are already hauling in their hardware. Pick a job from the board on the left.'),
        h('div', { class: 'ws-kitrow' }, '📟', '🔥', '🌡️', '🔍', '🥢', '🟦', itemsOf('tool').filter(i => hasItem(i.id)).map(i => i.icon))));
    }

    const take = o => { stopScene(); lap.turn(!!o.fix && !o.pc); cur = o.id; root.classList.add('working'); root.classList.toggle('night', isShift(o)); root.classList.toggle('fxs', !!o.fix && !o.pc); root.classList.toggle('uch', !!o.pc); };
    const punch = (o, res) => { take(o); finish(o, res); };
    
    function openOrder(id) {
      const due = dues.get(id === 'daily' ? id + dailyInfo().day : id);
      if (due) return punch(due.o, due.res);               
      const o = lap.order(id) || findOrder(id);
      if (!o || !unlockedAt(o)) return;
      take(o);
      const my = token;
      const stage = h('div', { class: 'ws-stage' });
      
      let touched = 0;
      const job = isDaily(o) ? { ...o, day: dailyInfo().day } : o;       
      live = job;
      if (!isStand(o)) for (const ev of ['pointerdown', 'keydown']) stage.addEventListener(ev, () => { if (alive() && ++touched >= 3 && !busy && !safe) grip(true); }, true);
      const line = h('div', { class: 'ws-say', 'aria-live': 'polite' });
      const say = text => { line.textContent = text; };
      const alive = () => my === token && body.isConnected;
      
      let paid = null;
      const won = (res = {}) => { if (alive() && !paid && !o.fix && !isStand(o)) settled(job, res, paid = pay(job, res)); };
      const later = (fn, ms) => { if (fn === done) won(); const t = setTimeout(() => { if (alive()) fn(); }, ms); cleanups.push(() => clearTimeout(t)); };
      const every = (fn, ms) => { const t = setInterval(() => { if (alive()) fn(); else clearInterval(t); }, ms); const stop = () => clearInterval(t); cleanups.push(stop); return stop; };
      const loop = fn => { let raf = 0; const tick = t => { if (!alive()) return; fn(t); raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); cleanups.push(() => cancelAnimationFrame(raf)); };
      const restart = () => openOrder(id);
      const done = res => { if (alive()) finish(job, { ...res, ...(paid && { paid }) }); };
      fill(bench,
        h('div', { class: 'ws-client' }, h('span', { class: 'ws-av' }, o.av),
          h('div', { class: 'ws-quote' }, h('b', {}, o.client, ' ', h('span', { class: 'ws-rank r-' + o.rank }, o.fix ? o.pill : isDaily(o) ? 'Job of the Day' : isSeasonal(o) ? 'Seasonal' : isShop(o) ? 'Shop' : isStand(o) ? 'No job' : isBuild(o) ? 'Build · ' + o.rank : 'Rank ' + o.rank)), h('p', {}, isStand(o) ? o.quote : `"${o.quote}"`))),
        stage, line,
        h('div', { class: 'ws-bar' },
          h('button', { class: 'btn sm ws-back', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: home }, '← Back to jobs'),
          h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: restart }, '↩ Start over'),
          o.help ? h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--lemon)' }, onclick: async () => { if (book) return; book = true; try { await dialog({ title: 'Tech\'s Handbook', icon: '📖', text: o.help, w: 680 }); } finally { book = false; } } }, '📖 Handbook') : null));
      try { const kit = { stage, say, done, won, later, every, loop, restart }, play = (sid, cb) => { stage.replaceChildren(); ORDERS.find(x => x.id === sid).scene({ ...kit, won: undefined, done: () => later(cb, 1600) }); };      
        api = o.scene(isShop(o) ? { ...kit, play, again: () => openOrder('shop'), goShop: () => openOrder('shop'), goNew: () => openOrder('shop-new'), forum: () => open('browser', { url: FORUM }) } : o.fix ? { ...kit, alive, off: fn => cleanups.push(fn) } : kit) || null; }
      catch (e) { console.error(e); say('A tool rolled under the bench. Try starting over.'); }
      renderBoard();
    }

    
    const forumBtn = () => h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--sky)' }, onclick: () => open('browser', { url: FORUM }) }, '💬 What the forum is saying');

    
    
    
    function cash(key, id, pay, more) {
      let out = null;
      const ok = globalThis.zosWorld.tx(get => {
        const v = get(key, []), had = Array.isArray(v) ? v : [], first = !had.includes(id);
        out = { first, sum: pay(first) };
        return { ...(first ? { [key]: [...had, id] } : null), ...more?.(first), coins: coins(get) + out.sum };
      });
      if (!ok) return null;
      bus.emit('coins', coins());
      return out;
    }
    
    const reward = fn => setTimeout(fn, 1200);
    const payLine = (r, what = 'Customer paid') => h('p', { class: 'ws-pay' }, r.first ? `💰 ${what}: ${money(r.sum)}.` : `💰 Tip for a repeat job: ${money(r.sum)}.`);
    
    function noCash(o, res) {
      stopScene();
      owe(o, res);
      sfx.error();
      fill(bench, h('div', { class: 'ws-done' },
        h('div', { class: 'ws-kit' }, '🧾'), h('b', {}, 'The register ate the receipt roll'),
        h('div', { class: 'ws-client' }, h('span', { class: 'ws-av' }, o.av), h('div', { class: 'ws-quote' }, h('b', {}, o.client), h('p', {}, '"I\'ll wait. Money\'s right here in my fist. No receipt, no deal: I\'ve been burned like that before."'))),
        h('p', { class: 'ws-why' }, 'The browser won\'t let us write anything: it\'s probably out of space. No record and no payment yet, but the work is done. Clear some spare documents off the desktop and ring it up again.'),
        h('div', { class: 'ws-bar' },
          h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => finish(o, res) }, '🧾 Ring it up again'),
          h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: home }, '📋 Job board'))));
      renderBoard();
    }
    
    function settled(o, res, r) { safe = true; grip(false); owe(o, r ? null : res); renderBoard(); }

    
    function ledger(day) {
      const d = dailyInfo();
      if (!day || day === d.day) return d;
      const s = store.get('daily', null) || {}, eve = new Date(Date.parse(day) - 864e5).toISOString().slice(0, 10);
      return { day, done: s.last >= day, streak: s.last === eve ? s.streak || 0 : 0, total: s.total || 0 };
    }
    
    function payDaily(o, res) {
      let was = false, bonus = 0, fee = 0;
      const ok = globalThis.zosWorld.tx(get => {
        bonus = fee = 0;
        get('daily', null);                                
        const d = ledger(o.day);                           
        if (was = d.done) return null;
        const streak = d.streak + 1;
        bonus = 10 * Math.min(5, streak - 1); fee = Math.max(0, Math.round(res.pay + bonus));
        return { daily: { day: d.day, done: true, pay: res.pay, last: d.day, streak, total: d.total + 1 }, coins: coins(get) + fee };
      });
      if (!ok && !was) return null;
      const info = dailyInfo();
      if (!was) { bus.emit('coins', coins()); bus.emit('daily', info.streak); reward(syncDaily); }
      return { was, bonus, fee, info };
    }
    function finishDaily(o, res, { was, bonus, fee, info }) {
      const late = !!o.day && o.day !== info.day;
      stopScene();
      sfx.achievement();
      if (!was) salute(['🩺', '✨', '🔩', '💰'], 26);
      fill(bench, h('div', { class: 'ws-done' },
        h('div', { class: 'ws-kit' }, '🩺'), h('b', {}, 'Correct diagnosis'),
        h('div', { class: 'ws-client' }, h('span', { class: 'ws-av' }, o.av), h('div', { class: 'ws-quote' }, h('b', {}, o.client), h('p', {}, `"${o.thanks}"`))),
        h('p', { class: 'ws-why' }, res.why),
        h('p', { class: 'muted' }, `Diagnostic steps: ${res.steps}${res.wrong ? ` · wrong calls: ${res.wrong}` : ''}.`),
        was ? h('p', { class: 'muted' }, late ? 'That machine has already been picked up and paid for. But the diagnosis is right, which is nice.' : 'Today\'s job is already paid for. Same diagnosis, but practice never hurts.')
          : h('p', { class: 'ws-pay' }, `💰 Fee: ${money(fee)}${bonus ? ` (incl. ${bonus} for a ${info.streak}-day streak)` : ''}.`),
        late ? h('p', { class: 'muted' }, 'While you were working it out, a new day began. This job counts for yesterday, and a fresh one is already on the stand.')
          : h('p', { class: 'muted' }, `The next tower lands on the bench in ${hm(msToNext())}. Every guest gets the same fault, so you can compare who cracked it faster.`),
        h('div', { class: 'ws-bar' },
          h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => { cur = null; blank(); renderBoard(); } }, '📋 Job board'),
          h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => open('browser', { url: SHOP_URL }) }, '🛒 To the Swap Meet'))));
      renderBoard();
    }

    
    function finishShift(o, res, r) {
      const { first } = r, got2 = shiftDone();
      stopScene();
      sfx.achievement();
      if (first) salute(['🌙', '✨', '🔩', '⭐'], 30);
      fill(bench, h('div', { class: 'ws-done' },
        h('div', { class: 'ws-kit' }, '🌙'), h('b', {}, `Job "${o.title}" closed`),
        h('div', { class: 'ws-client' }, h('span', { class: 'ws-av' }, o.av), h('div', { class: 'ws-quote' }, h('b', {}, o.client), h('p', {}, `"${res.thanks || o.thanks}"`))),
        o.after ? h('p', { class: 'ws-up' }, o.after) : null,
        payLine(r, o.id === 'drill' ? 'Customer paid for the diagnosis' : 'Customer paid'),
        first ? h('p', { class: 'ws-up' }, `New check mark on the night-shift timesheet: ${got2.length} of ${ORDERS2.length}.`, got2.length >= ORDERS2.length ? ' Timesheet closed. Check your mail.' : '')
          : h('p', { class: 'muted' }, 'Repeat job. The timesheet is already marked.'),
        first ? h('p', { class: 'muted' }, 'The customer left typing something on their phone. A forum post, by the look of it.') : null,
        h('div', { class: 'ws-bar' },
          h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => { cur = null; blank(); renderBoard(); } }, '📋 Job board'),
          h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => openOrder(o.id) }, '↩ Fix it again'),
          first ? forumBtn() : null)));
      renderBoard();
    }

    
    function finishSeasonal(o, res, r) {
      const { first } = r;
      stopScene();
      sfx.achievement();
      if (first) salute(['🎄', '✨', '❄️', '💡'], 40);
      fill(bench, h('div', { class: 'ws-done' },
        h('div', { class: 'ws-kit' }, '🎄'), h('b', {}, `Job "${o.title}" done`),
        h('div', { class: 'ws-client' }, h('span', { class: 'ws-av' }, o.av), h('div', { class: 'ws-quote' }, h('b', {}, o.client), h('p', {}, `"${o.thanks}"`))),
        first && o.after ? h('p', { class: 'ws-up' }, o.after) : h('p', { class: 'muted' }, 'Repeat job. Same holiday, different strip.'),
        payLine(r),
        h('div', { class: 'ws-bar' },
          h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => { cur = null; blank(); renderBoard(); } }, '📋 Job board'),
          h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => openOrder(o.id) }, '↩ Fix it again'),
          h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--sakura)' }, onclick: () => open('pet') }, '🌸 Visit Server-tan'))));
      renderBoard();
    }

    
    function finishBuild(o, res, r) {
      const { first, before } = r, { fee, tip } = buildPay(o, res, first), exact = res.cost === o.budget;
      const n = buildsDone().length, more = first && BUILD_ORDERS.some(x => x.need > before && x.need <= n);
      stopScene();
      sfx.achievement();
      if (first) salute(['🖥️', '✨', '🔩', '📦'], 30);
      fill(bench, h('div', { class: 'ws-done' },
        h('div', { class: 'ws-kit' }, '📦'), h('b', {}, `Build "${o.title}" delivered`),
        h('div', { class: 'ws-client' }, h('span', { class: 'ws-av' }, o.av), h('div', { class: 'ws-quote' }, h('b', {}, o.client), h('p', {}, `"${o.thanks}"`))),
        h('p', { class: 'muted' }, `Parts: ${money(res.cost)} of the customer's ${money(o.budget)} · IronMark ${Number(res.mark || 0).toLocaleString('en-GB')}.`),
        h('p', { class: 'ws-pay' }, first ? `💰 Labor: ${money(fee)}.` : `💰 Repeat build: ${money(fee)}.`, tip ? ` The customer let you keep the change: ${money(tip)}.` : ''),
        exact ? h('p', { class: 'ws-up' }, '🎯 Right on budget, to the last washer. The customer checked it twice on a calculator and still didn\'t believe it.') : null,
        first ? h('p', { class: 'ws-up' }, `New check mark on the invoices: ${n} of ${BUILD_ORDERS.length}.`, n >= BUILD_ORDERS.length ? ' Every customer is happy. Check your mail.' : more ? ' Tougher builds are up on the board.' : '')
          : h('p', { class: 'muted' }, 'Repeat build. The invoice is already marked.'),
        h('div', { class: 'ws-bar' },
          h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => { cur = null; blank(); renderBoard(); } }, '📋 Job board'),
          h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => openOrder(o.id) }, '↩ Build it again'),
          first ? forumBtn() : null)));
      renderBoard();
    }

    
    function pay(o, res) {
      if (isDaily(o)) return payDaily(o, res);
      if (isBuild(o)) {
        const before = buildsDone().length, r = cash('builds', o.id, first => { const p = buildPay(o, res, first); return p.fee + p.tip; }, () => (res.cost === o.budget ? { buildExact: true } : null));
        if (!r) return null;
        res.sold?.();                                        
        if (r.first) bus.emit('builds', buildsDone());
        reward(syncBuilds);
        return { ...r, before };
      }
      if (isSeasonal(o)) {
        const r = cash('seasonal', o.id, first => payFor(o.rank, first));
        if (r?.first) { bus.emit('seasonal', seasonalDone()); reward(() => unlockSeason('ny_garland')); }
        return r;
      }
      if (isShift(o)) {
        const r = cash('repairs2', o.id, first => payFor(o.rank, first));
        if (r?.first) { bus.emit('repairs2', shiftDone()); reward(syncAch13); }
        return r;
      }
      const before = masterRank();
      
      let revived = false;
      const r = cash('repairs', o.id, first => payFor(o.rank, first), () => ((revived = o.id === 'brick' && !flashed()) ? { flashed: true } : null));
      if (!r) return null;
      if (r.first) bus.emit('repairs', repairsDone());
      if (revived) { bus.emit('flash'); applyOs12(); }
      reward(syncAch);
      return { ...r, before, after: masterRank(), revived };
    }
    function finish(o, res) {
      if (isStand(o)) return;
      owe(o);                                              
      if (o.fix) return lap.finish(o, res);
      const r = res.paid || pay(o, res);
      if (!r) return noCash(o, res);
      if (isBuild(o)) return finishBuild(o, res, r);
      if (isDaily(o)) return finishDaily(o, res, r);
      if (isSeasonal(o)) return finishSeasonal(o, res, r);
      if (isShift(o)) return finishShift(o, res, r);
      const { first, before, after, revived } = r;
      stopScene();
      sfx.achievement();
      if (first) salute(['🔧', '✨', '🔩', '🎉'], 30);
      fill(bench, h('div', { class: 'ws-done' },
        h('div', { class: 'ws-kit' }, '✅'), h('b', {}, `Job "${o.title}" done`),
        h('div', { class: 'ws-client' }, h('span', { class: 'ws-av' }, o.av), h('div', { class: 'ws-quote' }, h('b', {}, o.client), h('p', {}, `"${o.thanks}"`))),
        first && after.n !== before.n ? h('p', { class: 'ws-up' }, `Rank up: ${before.title} → `, h('b', {}, after.text)) : h('p', { class: 'muted' }, 'Repeat repair. Same rank, same satisfaction.'),
        payLine(r),
        revived ? h('p', { class: 'ws-up' }, '💾 The "Iron Lady-sama" board is alive again as Rev 2.0. Check your mail, the BIOS and Control Panel: a few things have opened up.')
          : o.id === 'brick' && flashed() ? h('p', { class: 'muted' }, 'Rev 2.0 is already flashed. Good practice, though.') : null,
        first && repairsDone().length === SHIFT_NEED ? h('p', { class: 'ws-up' }, '🌙 The night shift is now open on the board. Night customers are on their way.') : null,
        h('div', { class: 'ws-bar' },
          h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => { cur = null; blank(); renderBoard(); } }, '📋 Job board'),
          h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => openOrder(o.id) }, '↩ Fix it again'),
          first ? forumBtn() : null)));
      renderBoard();
    }

    const offs = [bus.on('repairs', renderBoard), bus.on('repairs2', renderBoard), bus.on('seasonal', renderBoard), bus.on('season', renderBoard), bus.on('keys', () => api?.refresh?.()),
      bus.on('coins', renderBoard), bus.on('daily', renderBoard), bus.on('builds', renderBoard), bus.on('lavka', renderBoard), bus.on('fixes', renderBoard), lap.cleanup,
      bus.on('reset', () => setTimeout(() => { stopScene(); cur = null; blank(); renderBoard(); }, 0))];
    blank(); renderBoard();
    
    let { day } = dailyInfo();
    const clock = setInterval(() => { const now = dailyInfo().day; if (now !== day) { day = now; renderBoard(); } }, 20000);
    
    const jump = a => { if (a?.inspect || a?.stand || a?.order || a?.fix) { root.dataset.inspect = a.inspect || ''; bus.emit('bench:inspect', win); }      
      if (a?.fix) return lap.enter(a.fix); if (a?.shelf) { lap.turn(a.shelf === 'laptops'); renderBoard(); }
      if (a?.again) cur = null; const o = a && (a.stand ? STAND : a.order ? findOrder(a.order) : null); if (!o || !unlockedAt(o) || cur === o.id) return;
      
      if (atRisk()) return bus.emit('toast', { icon: '🧰', title: 'The bench is busy', text: 'It\'s right where you left it. Other jobs are on the board.' }); openOrder(o.id); };
    jump(args);
    bus.emit('ui:bench', { root, bench, win });              
    return { cleanup: () => { gone = true; clearInterval(clock); stopScene(); offs.forEach(f => f()); }, onArgs: jump };
  },
});
