

import { frame, h, s, fill, btn } from './fix-prog-kit.js';
import { isNarrow } from '../util.js';
import { tone, noise } from '../sound.js';
import { needCss } from '../extra.js';
import { blink, tipAt } from './tip.js';
import * as V from './fix-prog-vatt-core.js';

const TOP = 130, deg = w => w / TOP * 180 - 90, C = 150;     
const dot = (w, r) => { const a = deg(w) * Math.PI / 180; return [(C + r * Math.sin(a)).toFixed(1), (C - r * Math.cos(a)).toFixed(1)]; };
const arc = (a, b, r) => `M${dot(a, r)}A${r} ${r} 0 0 1 ${dot(b, r)}`;
const EARLY = ['none', 'yawn', 'pair', 'check', 'soft', 'order', 'soft2', 'again'], NO = ['old', 'unsaved', 'needle', 'fail', 'fail2'], YES = ['stuck', 'deli1', 'podst', 'deli2', 'saved', 'card', 'back', 'thin', 'brick', 'sharp'];
const kind = c => (YES.includes(c) ? 'ok' : EARLY.includes(c) ? 'early' : NO.includes(c) ? 'no' : '');

const NOW = {
  measure: x => (!x.n ? '68 °C is chilly for a GPU: its target is 87. And the game crawls. Let\'s see how many watts it gets. Press "Measure".' : x.n < V.NEED ? 'It\'s cold, and the game crawls. Let\'s see how many watts it gets. Press "Measure".' : 'Did it help or not? Only the needle can tell. Press "Measure".'),
  deli: x => (x.half ? '"Fine-Tune" is already up. Wake "Share-Out" once more.' : '"Share-Out" splits the watts between two: the CPU and the GPU. And it fell asleep. Wake it up!'),
  podst: () => 'Step two: "Fine-Tune". It whispers to "Share-Out" who gets how much.',
  save: () => 'Step three is left: restart the GPU. The screen will blink, so save the castle first.',
  card: () => 'The castle is safe. Now restart the GPU.',
  week: () => 'Cured! We let the customer go. What will happen in a week?',
  fix: () => '30 again. But now we have a program: it does all three steps by itself. Press the button.',
  brick: () => 'The program did everything it can. Look at the desk: what\'s wrong there that wasn\'t last time?',
};
const CLIENT = {
  unsaved: 'The tower isn\'t finished! And the dragon!', saved: 'Dragon saved. I can breathe.', crash: 'My castle!… Fine. At least I\'ll have something to build.', back: 'It\'s warming up! Feel it! Ow! Hot! Thank you!',
  week: 'Cold again! And I didn\'t change anything. Nothing at all.', fail: 'What do you mean, it didn\'t help? And all I have in my backpack is socks and some brick.', thin: 'But it\'s so light! The original weighs as much as a brick.', brick: 'So the brick IS the charger?! Oh, it\'s getting hot!', sharp: 'Wait, this brick is a charger?! Oh, it\'s getting hot!',
};
const LOG = ['Reading 1 — 30 W', 'Reading 2 — 30 W', 'Reading 3 — 30 W. Stuck', 'Step 1, Share-Out — 30 W', 'Step 2, Fine-Tune, Share-Out — 30 W', 'Step 3, GPU — 30 W', 'Didn\'t help: still 30 W'];

function drawGauge() {
  const pin = s('g', { class: 'vt-pin' }, s('path', { d: `M${C - 6} ${C}L${C} 50L${C + 6} ${C}z` })), t = (w, r, text, cls = '') => { const [x, y] = dot(w, r); return s('text', { x, y, class: cls }, text); };
  const ticks = Array.from({ length: 14 }, (_, i) => `M${dot(i * 10, 118)}L${dot(i * 10, i % 5 ? 110 : 104)}`).join('');
  return { pin, svg: s('svg', { viewBox: '0 0 300 192', class: 'vt-dial', 'aria-hidden': 'true' }, s('path', { class: 'vt-face', d: `M4 188V150A146 146 0 0 1 296 150V188z` }),
    s('path', { class: 'vt-low', d: arc(0, V.FULL / 2, 111) }), s('path', { class: 'vt-good', d: arc(V.FULL / 2, TOP, 111) }), s('path', { class: 'vt-tick', d: ticks }),
    t(1, 130, '0'), t(30, 130, '30'), t(60, 130, '60'), t(90, 130, '90'), t(115, 130, '115', 'big'), s('path', { class: 'vt-mark', d: `M${dot(115, 113)}L${dot(115, 96)}` }), pin, s('circle', { cx: C, cy: C, r: 11, class: 'vt-hub' })) };
}

function drawCastle() {
  const r = (x, y, w, hh, c) => s('rect', { x, y, width: w, height: hh, class: c }), teeth = (x, y, n) => Array.from({ length: n }, (_, i) => r(x + i * 12, y - 7, 7, 8, 'a'));
  return s('svg', { viewBox: '0 0 260 118', class: 'vt-castle', 'aria-hidden': 'true' }, s('path', { class: 'hill', d: 'M0 118V98Q70 78 140 92T260 88V118z' }),
    s('g', { class: 'up' }, r(84, 54, 84, 44, 'a'), teeth(86, 55, 7), r(66, 34, 28, 64, 'b'), teeth(66, 35, 3), r(158, 48, 28, 50, 'b dash'), r(118, 74, 18, 24, 'c'), r(75, 46, 9, 12, 'c'), s('path', { class: 'flag', d: 'M80 28V8l18 6-18 6' })),
    s('g', { class: 'heap' }, r(70, 88, 22, 14, 'a'), r(94, 92, 18, 12, 'b'), r(114, 84, 24, 16, 'a'), r(140, 92, 20, 12, 'b'), r(100, 78, 18, 12, 'b'), r(164, 94, 14, 10, 'a')),
    s('g', { class: 'vt-fly' }, s('text', { x: 0, y: 34, class: 'vt-drake' }, '🐉')));
}

export function mount(kit, row) {
  needCss('css/wow-prog2.css');
  const P = frame(kit, row, { steps: ['Readings', 'Steps', 'A week later'] });
  let st = V.begin(), busy = '', miss = 0, hint = null;
  const at = {};                                             
  const { pin, svg } = drawGauge(), lcd = h('b', { class: 'vt-lcd' });
  const turn = w => { pin.style.transform = `rotate(${deg(w)}deg)`; lcd.textContent = `${w} W`; at.needle?.setAttribute('aria-label', `Wattmeter: ${w} watts, rated for ${V.FULL}. Pull the needle with a finger`); };
  const key = (m, cls, ...kids) => (at[m] = h('button', { type: 'button', class: cls, onclick: () => go(m) }, kids));
  const gauge = key('needle', 'vt-gauge', svg, lcd), slots = [0, 1, 2].map(() => h('li', {})), tape = h('ol', { class: 'vt-tape', 'aria-label': 'Reading tape' }, slots);
  at.measure = btn('📟 Measure', 'lemon', () => go('measure')); at.measure.dataset.first = '';
  const temp = h('span', { class: 'vt-temp' }), fps = h('span', { class: 'vt-fps' }), lap = P.laptop([drawCastle(), temp, fps], 'vt-lap');
  const save = key('save', 'vt-thing', h('span', { 'aria-hidden': 'true' }, '💾'), h('b', {}, 'Save')), plug = key('plug', 'vt-thing'), bag = key('brick', 'vt-thing', h('span', { 'aria-hidden': 'true' }, '🎒'), h('b', {}, 'Backpack'));
  const who = {};
  const step = (m, n, name, job) => { const face = h('span', { class: 'vt-who', 'aria-hidden': 'true' }), mood = h('em'); who[m] = { face, mood }; return key(m, 'vt-step', h('i', { 'aria-hidden': 'true' }, n), face, h('b', {}, name), h('small', {}, job), mood); };
  const steps = h('div', { class: 'vt-steps', role: 'group', 'aria-label': 'Three steps, from gentle to harsh' }, step('deli', '1', 'Share-Out', 'splits watts'), step('podst', '2', 'Fine-Tune', 'whispers who gets what'), step('card', '3', 'GPU', 'restart: screen will blink'));
  at.week = btn('📅 A week went by', 'mint', () => go('week')); const after = P.acts(at.week); after.hidden = true;
  const log = h('ol', { class: 'vt-log', 'aria-label': 'What the program did' }, h('li', {}, 'Ready. Doesn\'t sit in the background.')); at.fix = btn('🩹 Check and cure', 'mint', () => go('fix')); const press = P.acts(at.fix);
  const app = h('div', { class: 'vt-app', role: 'group', 'aria-label': 'WattBack program' }, h('div', { class: 'vt-bar' }, '🧊 WattBack'), press, log), left = h('div', { class: 'vt-left' }, gauge, tape, P.acts(at.measure));
  
  const voice = h('div', { class: 'pg-client vt-voice', role: 'status' }), speak = text => fill(voice, text ? P.talk(text, row.who) : null);
  const right = h('div', { class: 'vt-right' }, lap, h('div', { class: 'vt-table' }, save, plug, bag)), foot = h('div', { class: 'vt-foot' }, voice, after), main = h('div', { class: 'vt' }, h('div', { class: 'vt-top' }, left, right), steps, foot);
  const dark = h('div', { class: 'vt-dark', 'aria-hidden': 'true' }, h('span', {}, '🥵 Who turned it off?')); P.root.append(dark);

  const mood = (m, face, text, on) => { fill(who[m].face, face); fill(who[m].mood, text); at[m].classList.toggle('on', on); };
  function paint() {
    const two = st.act === 2, warm = !V.stuck(st.w), thin = two && !st.won, up = st.step >= 2 || st.half;
    main.classList.toggle('warm', warm); main.classList.toggle('lost', st.lost && !two);
    fill(temp, warm ? '🔥 it\'s hot!' : '❄️ 68 °C'); fill(fps, warm ? 'flying' : 'slideshow');
    slots.forEach((li, i) => { li.textContent = i < st.n ? `${V.LOW} W` : '—'; li.className = i < st.n ? 'in' : ''; }); tape.classList.toggle('full', st.n >= V.NEED); tape.hidden = two;
    fill(plug, h('span', { class: thin ? 'thin' : '', 'aria-hidden': 'true' }, '🔌'), h('b', {}, 'Charger')); plug.classList.toggle('thin', thin); plug.setAttribute('aria-label', thin ? 'Charger: small, with a skinny cord' : 'Charger: the original, with a thick cord');
    save.classList.toggle('on', st.saved);
    mood('deli', st.step ? '👀' : '😴', st.half ? 'awaiting news' : st.step ? 'awake' : 'asleep', st.step > 0 && !st.half); mood('podst', up ? '👀' : '😴', up ? 'awake' : 'asleep', up); mood('card', st.step === 3 ? '✨' : '🥶', st.step === 3 ? 'restarted' : 'yawning', st.step === 3);
    after.hidden = two ? !st.won : !warm;
  }
  const calmDown = () => { blink(hint, false); hint = null; };
  const line = () => { const n = V.next(st); if (n) P.say(NOW[n](st)); };
  function answer(m, r, moved) {
    
    paint(); P.tell(at[m], r.say, kind(r.code), who[m] || m === 'save' && isNarrow() ? { below: true } : {}); if (CLIENT[r.code]) speak(CLIENT[r.code]); if (moved) { miss = 0; line(); return; }
    if (++miss >= 2 && V.next(st)) { hint = at[V.next(st)]; blink(hint); }      
  }
  function go(m) {
    if (busy) { P.tell(at[m], busy); return; }
    const was = st, r = V.act(st, m); if (!r) return; calmDown(); st = r.s; const moved = st !== was;
    if (m === 'measure') return swing(r, moved);
    if (r.code === 'card' || r.code === 'crash') return blackout(r);
    if (r.code === 'week') return secondVisit(r);
    if (m === 'fix' && !st.won) return program(r);
    answer(m, r, moved); if (m === 'deli' && moved || m === 'podst' && moved) tone(520, 0.12, { type: 'sine', vol: 0.12, slide: 880 });
    if (r.code === 'brick' || r.code === 'sharp') victory();
  }
  
  function swing(r, moved) {
    const end = () => { busy = ''; main.classList.remove('run'); turn(st.w); tone(V.stuck(st.w) ? 330 : 1047, 0.09, { type: 'triangle', vol: 0.1 }); if (r.code === 'stuck') { at.measure.removeAttribute('data-first'); at.deli.dataset.first = ''; P.show(1, '', main); } answer('measure', r, moved); };
    if (P.calm) return end();
    tipAt(at.measure, ''); busy = 'The needle\'s still moving. Patience.'; main.classList.add('run'); turn(0); P.later(() => turn(V.LOW), 260); for (let i = 0; i < 4; i++) tone(900, 0.02, { vol: 0.04, at: 0.2 + i * 0.17 });
    if (r.code === 'back') { P.later(() => { turn(V.FULL); noise(1.1, { vol: 0.09, hp: 200, lp: 2200 }); tone(150, 0.9, { type: 'sine', vol: 0.12, slide: 460 }); }, 1500); P.later(end, 2400); } else P.later(end, 1050);
  }
  
  function blackout(r) {
    const back = () => { busy = ''; dark.classList.remove('on'); P.badge('🖥️ Screen blinked'); answer('card', r, true); };
    if (P.calm) return back();
    busy = 'Shh. It\'s restarting.'; speak(''); tipAt(at.card, ''); tone(120, 0.1, { type: 'square', vol: 0.1 }); dark.classList.add('on'); P.later(() => { paint(); tone(160, 0.08, { type: 'square', vol: 0.08 }); back(); }, 1500);
  }
  function secondVisit(r) {
    const held = P.root.contains(document.activeElement);      
    P.badge(''); turn(st.w); main.classList.add('two'); left.append(app); at.measure.parentElement.remove(); steps.remove(); right.append(foot); at.fix.dataset.first = ''; paint(); P.show(2, '', main); speak(CLIENT.week); P.say(NOW.fix()); P.tell(at.fix, r.say); miss = 0; if (held) at.fix.focus({ preventScroll: true });
  }
  function program(r) {
    busy = 'It\'s working. Don\'t jog its elbow.'; fill(log); let n = 0; const end = () => { busy = ''; answer('fix', r, r.code === 'fail'); };
    P.run({ ms: st.tries > 1 ? 1600 : 4200, at: press, end, tick: k => { const from = n; for (const top = Math.ceil(k * LOG.length); n < top; n++) log.append(h('li', { class: n === LOG.length - 1 ? 'end' : '' }, LOG[n]));
      if (n > from && !P.calm) tone(n === LOG.length ? 240 : 600 + n * 20, 0.04, { vol: 0.05 }); } });      
  }
  function victory() {
    kit.won?.({ ok: true }); turn(st.w); noise(1.1, { vol: 0.08, hp: 200, lp: 2200 }); P.say('115 watts, and no program needed. Nothing left to cure.');
    const end = btn('📋 How it ended', 'mint', sheet); fill(after, end); after.hidden = false; if (P.root.contains(document.activeElement)) end.focus({ preventScroll: true });
  }
  function sheet() {
    calmDown(); P.badge('');
    P.sheet({
      talk: [P.talk(st.lost ? 'I\'m rebuilding the castle. Now with heating.' : 'Castle intact, dragon intact, laptop hot. Best day ever!', row.who), P.talk(st.tries ? 'An honest button: it did everything it can and admitted it didn\'t help. From there we used our eyes.' : 'The button never got pressed. Sometimes it\'s enough to look at the cord.')],
      did: ['Stuck means below half the rated power, three readings in a row.', 'It cures step by step, from gentle to harsh. Checks after each one.', 'On step three the screen blinks and 3D programs may crash. Save first.'],
      cant: ['It won\'t cure a thin charger: that takes the original one.', 'On battery the power is cut on purpose. It leaves that alone.', 'It won\'t switch off the "on your lap" sensor: if the laptop decides it\'s on your legs, it\'ll cut the power itself.', 'The system\'s fast startup isn\'t its business either. And with that on, being stuck survives a shutdown.', 'Tested on one laptop and one driver version. A driver update may blind it.', 'Doesn\'t sit in the background: works only when you run it.'],
      made: ['The customer, the castle and the names "Share-Out" and "Fine-Tune".', 'That it was the third step that helped: sometimes the first is enough.', 'Exactly 30 watts from a thin charger: every one is different.', 'The rush: three real readings take about ten seconds.'],
      text: 'Needle at 115, original charger in. It\'ll run hot without us now.',
    });
  }
  turn(st.w); paint(); P.show(0, NOW.measure(st), main);
  return { cleanup() { calmDown(); P.cleanup(); } };
}
