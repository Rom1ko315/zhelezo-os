


import { h } from '../util.js';
import { sfx, tone, noise } from '../sound.js';
import { fill } from '../extra.js';
import { ding } from '../os12.js';
import { GARLAND_FX, setGarlandFx } from '../season.js';

const rnd = n => Math.floor(Math.random() * n);
const N = 12, NEED = 8, AMP = 0.9;             
const PSUS = [['laptop', 'Laptop brick', 19, 4.7], ['usb', 'PC USB port', 5, 0.5], ['phone', 'Phone charger', 5, 2], ['psu', 'LED strip power supply', 5, 10]];
const TREE = [[50, 15], [37, 31], [61, 37], [29, 52], [51, 56], [73, 62], [22, 77], [47, 80]];       
const num = x => x.toFixed(1);
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const rgb = c => `rgb(${c[0]},${c[1]},${c[2]})`;
const CHASE = ['#ff5a7a', '#ffd84a', '#5ad8ff', '#7dff9a'];

function sceneGarland({ stage, say, done, every, later, restart }) {
  const flow = rnd(2) ? 'r' : 'l';              
  const leds = Array.from({ length: N }, () => ({ dead: false }));
  const burnt = rnd(2) ? [0, 1] : [N - 1, N - 2];
  burnt.forEach(i => { leds[i].dead = true; });
  let a = 0, b = N;                             
  let tool = 'lens', psu = '', ctrl = 'l', inject = false, bright = 100, fx = 'run', finished = false;
  let lit = null;                               
  let phase = 0;

  const strip = h('div', { class: 'ws-strip' });
  const smoke = h('div', { class: 'ws-smoke', 'aria-hidden': 'true' });
  const tree = h('div', { class: 'ws-tree', 'aria-hidden': 'true' }, h('b', {}), TREE.map(([x, y]) => h('i', { style: { left: x + '%', top: y + '%' } })));
  const tools = h('div', { class: 'ws-tools' });
  const psus = h('div', { class: 'ws-psus' });
  const ends = h('div', { class: 'ws-tools' });
  const amps = h('small', { class: 'muted' }, '');
  const range = h('input', { type: 'range', min: '10', max: '100', step: '10', value: '100', 'aria-label': 'Strip brightness' });
  const rangeLabel = h('b', {}, '100%');
  const go = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--sakura)' } }, '▶ Light it up');
  const after = h('div', { class: 'ws-acts' });

  const first = () => (flow === 'r' ? 'l' : 'r');                 
  const fromCtrl = () => { const seg = leds.slice(a, b); return ctrl === 'l' ? seg : seg.reverse(); };
  const demand = () => (b - a) * AMP * bright / 100;
  const off = () => { lit = null; fill(after); };

  
  function colors() {
    const len = b - a, out = Array(len).fill('');
    if (!lit) return out;
    for (let i = 0; i < lit.n; i++) {
      if (lit.flick) { out[i] = phase % 2 ? '#fffbe8' : ''; continue; }
      if (!lit.ok) { out[i] = rgb(lit.sag ? mix([255, 251, 232], [255, 130, 40], Math.pow(i / Math.max(1, len - 1), 1.4)) : [255, 251, 232]); continue; }
      out[i] = fx === 'run' ? CHASE[(i + phase) % CHASE.length] : fx === 'rainbow' ? `hsl(${(i * 42 + phase * 18) % 360} 95% 62%)` : ((i * 7 + phase) % 5 ? '#ffd9a0' : '#fff6e0');
    }
    return out;
  }
  function glow() {
    const cs = colors(), len = b - a;
    strip.querySelectorAll('.ws-led').forEach((el, k) => {
      const c = cs[ctrl === 'l' ? k : len - 1 - k];
      el.classList.toggle('on', !!c);
      el.style.setProperty('--c', c || 'transparent');
    });
    tree.querySelectorAll('i').forEach((el, k) => { const c = cs[k] || ''; el.style.background = c || ''; el.style.boxShadow = c ? `0 0 8px ${c}` : ''; });
  }

  function paint() {
    const kids = [];
    for (let i = a; i < b; i++) {
      if (i > a) kids.push(h('button', { class: 'ws-cut', type: 'button', 'aria-label': 'Cut line', onclick: () => cut(i) }));
      kids.push(h('button', { class: 'ws-led' + (leds[i].dead ? ' dead' : ''), type: 'button', 'aria-label': leds[i].dead ? 'Burnt LED' : 'Strip LED', onclick: () => led(i) }, h('i', {}), h('u', {}, flow === 'r' ? '▸' : '◂')));
    }
    fill(strip, kids);
    fill(tools, [['lens', '🔍 Magnifier'], ['scissors', '✂️ Scissors']].map(([id, label]) => h('button', { class: 'ws-tool' + (tool === id ? ' on' : ''), type: 'button', 'aria-pressed': String(tool === id),
      onclick: () => { tool = id; paint(); say(id === 'lens' ? 'Magnifier. It\'s all printed on the strip. You just have to read it.' : 'Scissors. The strip only gets cut where it says you can.'); } }, label)));
    fill(psus, PSUS.map(([id, label, v, amp]) => h('button', { class: 'ws-tool' + (psu === id ? ' on' : ''), type: 'button', 'aria-pressed': String(psu === id),
      onclick: () => { psu = id; off(); paint(); } }, `${label} · ${v} V · ${num(amp).replace('.0', '')} A`)));
    fill(ends, [['l', '◀ controller on the left'], ['r', 'controller on the right ▶']].map(([id, label]) => h('button', { class: 'ws-tool' + (ctrl === id ? ' on' : ''), type: 'button', 'aria-pressed': String(ctrl === id),
      onclick: () => { ctrl = id; off(); paint(); } }, label)),
    h('button', { class: 'ws-tool' + (inject ? ' on' : ''), type: 'button', 'aria-pressed': String(inject), onclick: () => { inject = !inject; off(); paint(); say(inject ? 'Power is injected at both ends of the strip: nowhere left for it to sag along the way.' : 'Power from one end only, at the controller.'); } }, '⚡ power at both ends'));
    const P = PSUS.find(p => p[0] === psu);
    amps.textContent = `Segments: ${b - a}. The strip wants up to ${num(demand())} A${P ? ` · supply delivers ${num(P[3])} A` : ''}`;
    glow();
  }
  function led(i) {
    if (finished) return;
    if (tool === 'lens') {
      return say(leds[i].dead ? 'The LED\'s package is dark and blistered. This one\'s toast.'
        : 'Each LED is marked 5V · D · GND, plus an arrow. Three traces, and every LED has its own chip: it\'s an addressable strip, five volts. The arrow shows which way the data runs.');
    }
    if (leds[i].dead) return say('This one\'s already dead. Don\'t cut through it, cut on the line next to it.');
    leds[i].dead = true; off(); sfx.error(); paint();
    say('Crunch. Cut through an LED, lose an LED. Strips get cut at the copper pads, where the scissors are printed.');
  }
  function cut(i) {
    if (finished) return;
    if (tool === 'lens') return say('Cut line: copper pads and a scissors mark. The only place a strip can be cut and soldered.');
    const head = i - a <= b - i;                
    const piece = head ? leds.slice(a, i) : leds.slice(i, b);
    const bad = piece.filter(s => s.dead).length, good = piece.length - bad;
    if (head) a = i; else b = i;
    off(); noise(0.05, { vol: 0.1, hp: 2500, lp: 8000 }); paint();
    say(`Snip. Segments cut off: ${piece.length}.${bad ? ` Burnt: ${bad}.` : ''}${good ? ` Good: ${good}, into the spares bin. They'll come in handy.` : ' Into the trash.'} Left on the strip: ${b - a}.`);
  }
  function run() {
    if (finished) return;
    sfx.click(); off();
    const len = b - a, P = PSUS.find(p => p[0] === psu);
    if (!P) return say('The strip won\'t light itself: pick something to power it with.');
    if (P[2] > 5) {
      let k = 0;
      for (const s of fromCtrl()) if (!s.dead && k < 2) { s.dead = true; k++; }
      sfx.bsod(); smoke.classList.remove('go'); void smoke.offsetWidth; smoke.classList.add('go'); paint();
      return say('Nineteen volts into a five-volt strip. A flash, a smell, and two more LEDs are gone. Exactly how it got killed the first time.');
    }
    if (ctrl !== first()) { paint(); return say('It has power, but the strip is dark. Data only travels one way down it, and the controller is on the wrong end.'); }
    const stopAt = fromCtrl().findIndex(s => s.dead);
    if (stopAt === 0) { paint(); return say('The very first LED is dead and won\'t pass the data on: the whole strip behind it stays dark. Burnt sections get cut off.'); }
    if (demand() > P[3]) {
      lit = { n: stopAt < 0 ? len : stopAt, flick: true }; glow();
      return say(psu === 'usb' ? `A USB port gives you half an amp, and the strip wants ${num(demand())} A. The controller reboots every two seconds.`
        : `The supply delivers ${num(P[3])} A and the strip wants ${num(demand())} A. It heats up, browns out, and the strip flickers. Turn the brightness down or get a supply with headroom.`);
    }
    if (stopAt > 0) { lit = { n: stopAt }; glow(); return say('Lit up to the first burnt LED, dark after that: a dead LED breaks the chain. That one goes under the scissors too.'); }
    if (!inject && bright > 60) { lit = { n: len, sag: true }; glow(); return say('The start of the strip is white, the far end is orange: voltage drop along the way. Turn the brightness down or inject power at both ends.'); }
    if (len > NEED) { lit = { n: len }; glow(); return say(`Nice and even. But the strip is longer than the tree: three wraps take ${NEED} segments and this is ${len}. Cut off the extra: it'll come in handy.`); }
    if (len < NEED) { lit = { n: len }; glow(); finished = true; say(`Nice and even, but there isn't enough for the third wrap: ${len} of ${NEED} left. Grab a new reel and start over.`); return later(restart, 2800); }
    lit = { n: len, ok: true }; ding(); glow();
    say('Nice and even, first LED to last. Pick a mode for the customer and hand it over.');
    const pick = () => fill(after, h('small', {}, 'Light mode:'),
      h('div', { class: 'ws-tools' }, GARLAND_FX.map(([id, label]) => h('button', { class: 'ws-tool' + (fx === id ? ' on' : ''), type: 'button', 'aria-pressed': String(fx === id), onclick: () => { fx = id; tone(880, 0.05, { vol: 0.06 }); pick(); } }, label))),
      h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => { if (finished) return; finished = true; setGarlandFx(fx); say('The strip is coiled in three loops and packed in the box the power supply came in.'); later(done, 1200); } }, '🎁 Hand it over'));
    pick();
  }
  range.addEventListener('input', () => { bright = +range.value; rangeLabel.textContent = bright + '%'; off(); paint(); });
  go.addEventListener('click', run);
  every(() => { phase++; if (lit) glow(); }, 220);
  paint();
  stage.append(h('div', { class: 'ws-garland-scene' },
    h('div', {}, h('div', { class: 'ws-strip-wrap' }, strip, smoke), h('small', { class: 'muted ws-cap' }, 'RGB strip · 12 segments, 25 cm each'), tree),
    h('div', { class: 'ws-aside' }, tools, h('small', {}, 'Power source:'), psus, h('small', {}, 'Hookup:'), ends,
      h('label', { class: 'ws-bright' }, 'Brightness: ', rangeLabel, range), amps, go, after)));
  say('The strip is laid out on the mat: twelve segments, two of them darkened. Next to it sits the laptop brick that killed it. Start by reading what\'s printed on it.');
}


export const ORDERS3 = [
  { id: 'garland', rank: '🎄', icon: '💡', av: '👨‍🌾', title: 'RGB strip instead of tree lights', client: 'Backyard Sysadmin', need: 0, scene: sceneGarland,
    quote: 'The tree lights burned out and the tree\'s already up. Found an RGB strip and a laptop brick in the garage. Volts are volts, I figured. It flashed, it smelled, and that was that. Three days till the ball drops. Help me out.',
    thanks: 'It\'s lit! And no smell! Come spring I\'ll hang it over the vegetable beds: tomatoes deserve a party too.',
    after: '✂️ The sysadmin left you the rest of the reel: "as far as the tree goes, it\'s a leftover anyway". You have a feeling you know who could use it.',
    help: 'LED strips come in different kinds. 12 V with four traces is plain RGB: the whole strip shows one color at a time. 5 V with three traces (5V, D, GND) is addressable: every LED has its own chip and its own color.\n\nThe supply voltage has to match what\'s printed on the strip. LEDs don\'t forgive extra volts. Current is the other way around: get headroom. At full brightness a strip pulls a lot, and a weak supply heats up, browns out or keeps rebooting the controller.\n\nAn addressable strip has a direction: data follows the arrows from LED to LED. The controller goes at the start. A dead LED breaks the chain: everything after it stays dark.\n\nCut a strip only on the cut lines: copper pads with scissors printed on them. Miss, and you lose an LED.\n\nOn a long strip the voltage sags along the way: white turns orange toward the far end. The cure is power injection at both ends, or lower brightness.' },
];
