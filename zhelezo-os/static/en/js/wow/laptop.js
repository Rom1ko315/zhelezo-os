


import { registerApp } from '../wm.js';
import { h, store, bus, isNarrow } from '../util.js';
import { tone, noise, sfx } from '../sound.js';
import { needCss, fill } from '../extra.js';
import { addIcon, loop } from './kit.js';

const CODE = { Escape: 'esc', Tab: 'tab', Enter: 'enter', NumpadEnter: 'enter', Space: 'space', Backspace: 'back', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
const ROWS = [['esc', 'q', 'w', 'e', 'r', 'y', 'u', 'i', 'o', 'p', 'back'], ['tab', 'a', 's', 'd', 'f', 'g', 'h', 'k', 'l', 'enter'], ['c', 'b', 'n', 'm', 'left', 'up', 'down', 'right'], ['space']];
const CAP = { esc: 'Esc', tab: 'Tab', enter: 'Enter', back: '⌫', space: 'Space', left: '←', right: '→', up: '↑', down: '↓' };
const SHORT = 8;              
const STEP = { crumb: 'Shake out the crumb', screw: 'Undo six screws', cover: 'Take the cover off', hair: 'Pull out the fur', dust: 'Blow out the dust', sink: 'Take the heatsink off', wipe: 'Wipe off the old paste', paste: 'Squeeze out the new one', refit: 'Put the heatsink back', close: 'Close it and do up the screws' };
const FIX = { ribbon: 'Plug in the display ribbon', ram: 'Click the memory in', power: 'Plug in the power' };
const WHY = { screws: 'Screws first. All six, the last one too.', cover: 'The cover is still on.', sink: 'Take the heatsink off first.', refit: 'You forgot the heatsink. It\'s hovering right there.', old: 'The old paste is still there.', paste: 'Not without paste: squeeze out some new one first.', done: '' };
const SAY = {
  hello: ['My laptop. For experiments. Just don\'t laugh at the stickers.', 'Oh, it\'s you. Go on and play, I\'ll put the kettle on.', 'There\'s a little chip in there that thinks for itself. I never asked it to.'], healthy: ['It\'s breathing! Hear it? Oh, you don\'t. Exactly.', 'So clean. I almost don\'t want to touch it.'],
  hot: ['Hot! Break time. It\'s not sulking, it\'s resting.', 'You could warm your hands on it. That\'s not a compliment.'], ribbon: ['Oh. The screen\'s gone wavy. Wasn\'t me.', 'Stripes? There were no stripes before.'], ram: ['Black screen, three blinks. It forgot something. Its memory, say.'], power: ['It won\'t turn on. At all. Even the light is silent.'], crumb: ['Why does it keep going left?', 'Who\'s been eating cookies over the keyboard? Don\'t answer that.'],
  screw: ['One.', 'Two. Don\'t lose it.', 'Three.', 'Four. Look at it spin!', 'Five.', 'Six! None left over. Yet.'], open: ['Achoo!', 'Oh dear. There\'s a second Barsik in there.'], hair: ['Barsik, is this all you?', 'Enough for another mitten.', 'Are we sure he isn\'t bald yet?'], dusted: ['It shines! I can see myself in it. Hi.'], sink: ['Careful, it was held on by three screws and a promise.'], wiped: ['Like a mirror. Don\'t breathe on it.'],
  goodpaste: ['Perfect! One neat pea.'], less: ['A bit stingy. But it\'s doing its best.'], much: ['Is that thermal paste or lunch? Fine, it\'ll squeeze out.'], fixed: ['Found it! So that\'s who was misbehaving.', 'Click. What a lovely sound.'], done: ['It works! Now that\'s magic.', 'The laptop says thank you. So do I.'], lid: ['Those are stickers. Each one means something. I won\'t say what.'], battery: ['We don\'t touch the battery. It\'s a good one.'], ssd: ['That\'s private! And cats.'], ec: ['There it is, the little one. Runs the games all by itself, can you believe it?'], board: ['Pretty traces. Like a metro map, only faster.'], off: ['It\'s off. Repair first, then play.'],
};
const pick = l => l[Math.floor(Math.random() * l.length)];

function mount(body, win, { C, B, D, L, V }) {
  const { MODE, KEYS, HZ } = C; let chip = new C.Chip(B.blob()), dead = false, script = [], stop = null, closed = false;
  
  let s = L.age(L.cleanLap(store.get('laptop', null)), Date.now()), from = s, care = L.begin(s), mode = 'play', temp = 38, played = 0, minute = 0, dirty = false, was = true, hotSaid = false, auto = null, pastes = 0;
  const save = () => { dirty = false; store.set('laptop', s); }, on = () => !care.sink && care.fault !== 'ram' && care.fault !== 'power';
  const sync = () => { s = L.apply(from, care); dirty = true; };
  const held = new Map(), press = (k, who) => { if (!KEYS[k]) return; if (!on()) return say('off'); let q = held.get(k); if (!q) held.set(k, q = { by: new Set(), at: chip.ticks }); else if (!q.by.size) q.at = chip.ticks; q.by.add(who); }, lift = (k, who) => { held.get(k)?.by.delete(who); }, drop = () => { for (const q of held.values()) q.by.clear(); };
  function wires() { chip.release(); for (const [k, q] of held) { if (!q.by.size && chip.ticks - q.at >= SHORT) held.delete(k); else chip.key(...KEYS[k], true); } if (care.fault === 'crumb' && chip.mode !== MODE.OFF) chip.key(...KEYS.left, true); }
  const WAKE = [[['p', 'g'], 215], [[], 12]], QUIT = [[['esc'], 4], [[], 8]], fast = list => { script = []; held.clear(); for (const [ks, n] of list) { chip.release(); for (const k of ks) chip.key(...KEYS[k], true); for (let i = 0; i < n; i++) chip.tick(); } chip.release(); };
  const wake = () => { focus(); if (!on()) return say('off'); if (mode === 'care') setMode('play'); if (chip.mode === MODE.OFF && !script.length) { drop(); script = WAKE.map(([k, n]) => [k, n]); } };
  function run(app) { if (dead) reset(); if (!on()) { setMode('care'); return say(care.fault || 'off'); } if (mode === 'care') setMode('play'); chip.temp = Math.min(85, temp); try { fast([...QUIT, ...WAKE, [[app === 'wire' ? 'tab' : 'enter'], 8], [[], 4]]); } catch (e) { stop?.(); broken(e); } focus(); }
  function reset() { chip = new C.Chip(B.blob()); dead = false; script = []; auto = null; held.clear(); time = loops = acc = 0; begin(); }
  const m = { get care() { return care; }, get temp() { return temp; }, on, focus: () => focus(), press, lift,
    pressed: () => (on() ? Object.keys(KEYS).filter(k => chip.row(KEYS[k][0]) >> KEYS[k][1] & 1) : []), lamp: () => (care.fault === 'power' || care.sink ? false : care.fault === 'ram' ? performance.now() % 2400 < 1200 && performance.now() % 400 < 200 : !!(chip.led & 1)),
    target: () => { const x = L.steps(from, care).find(q => q.now); return x ? x.id : ''; }, rest() { if (pastes && care.drop > 0) { pastes = 0; const q = L.quality(care.drop); say(q >= 95 ? 'goodpaste' : care.drop < L.IDEAL[0] ? 'less' : 'much'); } if (dirty) save(); paint(); },
    poke(what) { if (SAY[what]) say(what); tone(520, 0.05, { vol: 0.05 }); }, do: act };
  
  function act(what, n = 0, mine = false) {
    const why = L.can(care, what), old = care; if (why) { if (WHY[why]) { tell(WHY[why]); tone(160, 0.1, { type: 'square', vol: 0.05 }); } return false; }
    if (!old.touched) { from = s; } care = L.act(care, what, n); if (care === old) return false; sync();
    if (what === 'screw') { const out = care.out.length > old.out.length; for (let i = 0; i < 5; i++) tone(out ? 300 + i * 70 : 620 - i * 70, 0.05, { type: 'triangle', vol: 0.07, at: i * 0.045 }); view?.fx('screw', n); if (out) tell(SAY.screw[care.out.length - 1]); }
    else if (what === 'cover') { noise(0.3, { vol: 0.14, hp: 300, lp: 2600 }); tone(care.cover ? 190 : 130, 0.18, { type: 'sine', vol: 0.16, slide: care.cover ? 320 : 80 }); view?.fx('cover'); if (care.cover) { say(from.dust > 25 || from.hair ? 'open' : 'healthy'); if (from.dust > 25) noise(0.25, { vol: 0.1, at: 0.5, hp: 1400, lp: 6000 }); } }
    else if (what === 'hair') { if (!mine) view?.pluck(); tone(880, 0.1, { type: 'triangle', vol: 0.1, slide: 1300 }); say('hair'); }
    else if (what === 'dust') { noise(0.05, { vol: 0.06, hp: 2200, lp: 9000 }); if (!care.dust) { view?.fx('dusted'); say('dusted'); chime([880, 1175, 1568]); } }
    else if (what === 'wipe') { if (Math.random() < 0.3) noise(0.05, { vol: 0.05, hp: 500, lp: 2400 }); if (!care.old && old.old) { view?.fx('wiped'); say('wiped'); chime([988, 1319]); } }
    else if (what === 'paste') { pastes = 1; if (Math.random() < 0.15) tone(180 + care.drop * 160, 0.06, { vol: 0.05 }); }
    else if (what === 'sink') { tone(care.sink ? 240 : 170, 0.14, { type: 'square', vol: 0.06, slide: care.sink ? 340 : 110 }); view?.fx('sink'); if (care.sink) say('sink'); else if (on()) { chip = new C.Chip(B.blob()); held.clear(); script = []; } }
    else { view?.fx(what); say('fixed'); chime([660, 990]); if (what === 'ram' || what === 'power') { chip = new C.Chip(B.blob()); held.clear(); script = []; } }
    if (['dust', 'wipe', 'paste'].includes(what)) { if ((!care.dust && old.dust) || (!care.old && old.old) || (care.drop >= 0.05 && old.drop < 0.05)) paint(); } else { save(); paint(); } if (L.shut(care)) finish(); return true;
  }
  const chime = l => l.forEach((f, i) => tone(f, 0.16, { type: 'triangle', vol: 0.1, at: i * 0.08 }));
  function finish() {
    
    if (!L.steps(from, care).every(x => x.done) || !L.ill(from)) { const cured = from.fault && !care.fault; if (cured) s = { ...s, fixed: s.fixed + 1, played: 0 }; from = s; care = L.begin(s); auto = null; save(); paint(); return; }
    s = { ...s, fixed: s.fixed + 1, played: 0 }; save(); from = s; care = L.begin(s); temp = Math.min(temp, 44); view?.hairy(s.hair); auto = null; say('done'); chime([523, 659, 784, 1047]); sfx.win?.(); bus.emit('pet:say', { text: 'My laptop can breathe again!' }); setMode('play'); view?.fx('done'); paint();
  }
  
  function doStep(id) { if (auto) { if (auto.id !== 'paste') { auto = null; paint(); } return undefined; } auto = { id, t: 0 }; paint(); }
  function autopilot(dt) {
    const id = auto.id, x = L.steps(from, care).find(q => q.id === id); if (!x || (x.done && !['screw', 'cover', 'paste'].includes(id)) || (id === 'screw' && care.out.length === L.SCREWS) || (id === 'cover' && care.cover)) { auto = null; m.rest(); return; }
    if (id === 'dust') { act('dust', dt * 0.5); return; } if (id === 'wipe') { act('wipe', dt * 0.6); return; } if (id === 'paste') { if (care.drop >= 0.42) { auto = null; m.rest(); return paint(); } act('paste', dt * 0.3); return; }
    auto.t -= dt; if (auto.t > 0) return; auto.t = 0.34; const ok = id === 'screw' ? act('screw', [0, 1, 2, 3, 4, 5].find(i => !care.out.includes(i))) : id === 'refit' ? act('sink') : id === 'close' ? (care.cover ? (auto.t = 1.1, act('cover')) : act('screw', care.out[0])) : act(id); if (!ok) { auto = null; paint(); }
  }
  
  const live = h('canvas', { width: D.W, height: D.H }), lg = live.getContext('2d'), screen = D.createScreen(), img = lg.createImageData(D.W, D.H), out = new Uint32Array(img.data.buffer);
  const flatCv = h('canvas', { class: 'lap-flat', width: D.W, height: D.H }), fg = flatCv.getContext('2d'), pad = h('div', { class: 'lap-stage', tabindex: '0', role: 'application', 'aria-label': 'Server-tan\'s laptop. The games listen to the keyboard: arrows, Space, Enter, Tab, Esc' }), focus = () => pad.focus({ preventScroll: true });
  const keyOf = e => CODE[e.code] || (/^Key[A-Z]$/.test(e.code) ? e.code[3].toLowerCase() : '');
  pad.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey) for (const q of held.values()) q.by.delete('key');      
    if (e.target !== pad || e.ctrlKey || e.metaKey || e.altKey || mode === 'care' || dead || (e.code === 'Tab' && e.shiftKey)) return; const k = keyOf(e); if (!KEYS[k]) return;
    
    if ((chip.mode === MODE.OFF && !script.length || !on()) && (k === 'tab' || k === 'esc')) return; e.preventDefault(); e.stopPropagation(); if (!e.repeat) { press(k, 'key'); view?.beat(); }
  });
  pad.addEventListener('keyup', e => { const k = keyOf(e); if (held.has(k)) { lift(k, 'key'); e.stopPropagation(); } }); pad.addEventListener('blur', () => { for (const q of held.values()) q.by.delete('key'); });
  const caps = new Map(), cap = k => {
    const b = h('button', { type: 'button', class: `lap-key k-${k}`, tabindex: '-1', 'aria-label': CAP[k] || k.toUpperCase() }, CAP[k] || k.toUpperCase()); caps.set(k, b); b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); press(k, 'p' + e.pointerId); focus(); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, e => lift(k, 'p' + e.pointerId)); b.addEventListener('contextmenu', e => e.preventDefault()); return b;
  };
  const btn = (t, c, fn, title = '') => h('button', { type: 'button', class: 'btn sm', style: { '--c': `var(--${c})` }, onclick: fn, title }, t), chipBtn = (t, label, fn) => h('button', { type: 'button', class: 'c3-round', title: label, 'aria-label': label, onclick: fn }, t);
  const modes = Object.fromEntries([['play', '🕹️ Play'], ['boom', '💥 Explode'], ['care', '🔧 Repair']].map(([k, t]) => [k, h('button', { type: 'button', class: 'lap-tab', onclick: () => { setMode(k); if (k !== 'care') focus(); } }, t)]));
  const heatBtn = h('button', { type: 'button', class: 'lap-tab', 'aria-pressed': 'false', onclick: () => { const v = heatBtn.getAttribute('aria-pressed') !== 'true'; heatBtn.setAttribute('aria-pressed', String(v)); if (view) view.thermal = v; } }, '🌡️ Thermal view'), flatBtn = h('button', { type: 'button', class: 'lap-tab lap-only3d', onclick: () => setFlat(!flat) });
  const bubble = h('div', { class: 'lap-say', role: 'status' }), steps = h('div', { class: 'lap-steps' }), deg = h('b'), fps = h('b', {}, '0'), ips = h('b', {}, '0'), state = h('span', { class: 'lap-state' }), bar = h('i'), oops = h('p', { class: 'lap-oops', role: 'alert', hidden: true });
  const gauge = h('div', { class: 'lap-gauge' }, state, h('div', { class: 'lap-deg' }, h('span', {}, 'Processor'), deg, h('div', {}, bar)), h('div', {}, h('span', {}, 'Frames/s'), fps), h('div', {}, h('span', {}, 'Instr./s'), ips));
  const root = h('div', { class: 'lap' }, h('div', { class: 'lap-top' }, h('div', { class: 'lap-tabs', role: 'group', 'aria-label': 'View' }, Object.values(modes), heatBtn, flatBtn), h('div', { class: 'lap-run' }, btn('⏻ P + G', 'mint', wake, 'Wake it up: on the real laptop you hold these two keys for a second'), btn('🔥 PROGAR', 'peach', () => run('progar'), 'A shooter: arrows and Space'), btn('🔌 WIRE', 'lemon', () => run('wire'), 'A snake made of wire: arrows'))),
    pad, h('div', { class: 'lap-keys', role: 'group', 'aria-label': 'Laptop keyboard' }, ROWS.map(r => h('div', {}, r.map(cap)))), h('p', { class: 'lap-note' }, 'The games are real: this very machine code ran in the keyboard controller of a living laptop. ', h('a', { href: 'https://github.com/Rom1ko315/ite-ec-emulator', target: '_blank', rel: 'noopener' }, 'Where they come from ↗')));
  body.append(root); win.stay = () => (chip.mode === MODE.OFF && !care.touched ? '' : 'The laptop is busy: a game is on or the cover is off. Finish up and it will move.');
  
  let view = null, flat = false; try { view = V?.createView(m) || null; } catch (e) { console.warn('laptop: the 3D view failed to build, staying flat', e); }
  if (!view) { flat = true; root.classList.add('no3d'); } else view.hairy(care.hair);
  function setFlat(v) { view?.free(); flat = v || !view || view.lost; root.classList.toggle('flat', flat); flatBtn.textContent = flat ? '🧊 In 3D' : '▦ Flat'; pad.replaceChildren(flat ? flatCv : view.el, ...(flat ? [] : [h('div', { class: 'lap-zoom' }, chipBtn('+', 'Closer', () => view.zoom(1.2)), chipBtn('−', 'Further', () => view.zoom(1 / 1.2)), chipBtn('⟲', 'Reset the view', () => view.home()))]), gauge, steps, bubble, oops); if (mode === 'boom' && flat) setMode('play'); }
  function setMode(v) { if (v === 'boom' && flat) v = 'play'; if (v !== 'care') auto = null; mode = v; view?.setMode(v); root.dataset.mode = v; drop(); for (const k in modes) { modes[k].classList.toggle('on', k === v); modes[k].setAttribute('aria-pressed', String(k === v)); } if (v === 'care' && !care.touched) { const q = L.steps(from, care); if (q.every(x => x.done)) say('healthy'); } paint(); }
  let sayT = 0; const tell = t => { if (!t) return; fill(bubble, h('b', {}, 'Server-tan: '), t); bubble.classList.add('on'); sayT = 2.6 + t.length * 0.055; }, say = k => tell(pick(SAY[k] || ['']));
  const symptom = () => (care.sink ? 'Heatsink off, power off' : care.fault === 'ribbon' ? 'The screen is wavy' : care.fault === 'ram' ? 'Black screen, three blinks' : care.fault === 'power' ? 'Won\'t turn on at all' : care.fault === 'crumb' ? 'Goes left on its own' : temp >= L.HOT ? 'Overheated, paused' : L.healthy(s) ? 'Healthy' : s.dust > 40 || s.hair > 1 ? 'Noisy and warm' : s.paste < 50 ? 'The paste is drying out' : 'A little dusty');
  function paint() {
    const typing = steps.contains(document.activeElement);
    state.textContent = symptom(); state.className = 'lap-state ' + (care.fault || care.sink ? 'bad' : L.healthy(s) ? 'good' : 'so'); if (mode !== 'care') { steps.hidden = true; return; } steps.hidden = false;
    const list = L.steps(from, care).map(x => (auto ? { ...x, now: x.id === auto.id, done: x.done && x.id !== auto.id } : x)), all = !auto && list.every(x => x.done);      
    fill(steps, h('b', {}, all ? 'All clean' : 'What to do'), all ? h('p', {}, 'The laptop is healthy. You can still take the cover off and admire it.') : null, h('ol', {}, list.map(x => h('li', { class: x.done ? 'done' : x.now ? 'now' : '' }, h('button', { type: 'button', disabled: !x.now, onclick: () => doStep(x.id), title: x.now ? 'Do it for me' : '' }, FIX[x.id] ? (x.done ? FIX[x.id] : 'Find what came loose') : STEP[x.id])))), h('small', {}, flat ? 'Press the steps in order.' : 'Use your hands: click screws and parts, hold and rub for dust and paste. Or press a step and it does itself.')); if (typing) (steps.querySelector('.now button') || modes.care).focus({ preventScroll: true });
  }
  
  function picture() {
    if (!on()) { lg.fillStyle = '#000'; lg.fillRect(0, 0, D.W, D.H); return; } screen.draw(chip, Math.floor(tick), hud, time > 0 ? loops / time * 1000 : 0); const { px } = screen; for (let i = 0; i < px.length; i++) { const c = px[i]; out[i] = 0xff000000 | (c & 255) << 16 | c & 0xff00 | c >> 16 & 255; } lg.putImageData(img, 0, 0);
    if (care.fault !== 'ribbon') return; const t = performance.now() / 1000, k = Math.sin(t * 2.1) + Math.sin(t * 5.3) > 0.9 ? 3 : 1;      
    for (let y = 0; y < D.H; y += 9) { const d = Math.round(Math.sin(y * 0.3 + t * 9) * 3 * k + (Math.random() < 0.08 ? (Math.random() - 0.5) * 90 : 0)); if (d) lg.drawImage(live, 0, y, D.W, 9, d, y, D.W, 9); } for (const [x, c] of [[61, '#ff3a8a'], [62, '#ff3a8a'], [188, '#3affc0'], [307, '#4a7bff'], [308, '#fff'], [421, '#ffe23a']]) { lg.fillStyle = c; lg.globalAlpha = Math.random() * 0.8; lg.fillRect(x, 0, 1, D.H); } lg.globalAlpha = 1; if (Math.random() < 0.03 * k) { lg.fillStyle = '#000'; lg.fillRect(0, 0, D.W, D.H); }
  }
  
  let acc = 0, tick = 0, mark = 0, frames = 0, seen = -1, ran = 0, hud = { fps: 0, hz: HZ }, ticks = 0, time = 0, loops = 0, fresh = false;
  const short = n => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : `${Math.round(n / 1e3)}K`);
  function step(n) {
    while (n > 0) {
      const q = script[0], k = q ? Math.min(n, q[1]) : Math.min(n, 4); if (q) { chip.release(); for (const x of q[0]) chip.key(...KEYS[x], true); } else wires();
      
      const p = C.panel(chip), timed = chip.mode === MODE.DHRY && (p.test === 1 || p.test === 2); if (chip.mode === MODE.DHRY && p.test === 1 && !p.total) time = loops = 0; const t = timed ? performance.now() : 0; for (let i = 0; i < k; i++) ran += chip.tick(); if (timed) { time += performance.now() - t; loops += C.panel(chip).total - p.total; }
      ticks += k; n -= k; if (q && !(q[1] -= k)) script.shift();
    }
    if (chip.seq !== seen) { seen = chip.seq; frames++; fresh = true; }
  }
  function live1(dt) {      
    temp = L.warm(temp, s, on() ? L.loadOf(chip.mode) : 0, dt, care); chip.temp = Math.round(Math.min(118, Math.max(30, temp))); if (chip.mode === MODE.COOL) { if (!hotSaid) { hotSaid = true; say('hot'); } } else if (temp < 84) hotSaid = false;
    const busy = on() && (chip.mode === MODE.PLAY || chip.mode === MODE.WIRE || chip.mode === MODE.COOL);
    if (busy && chip.mode !== MODE.COOL) { played += dt; if (played >= 10) { s = L.wear(s, played); minute += played; played = 0; from = care.touched ? { ...from, played: s.played } : s; save(); paint(); } }
    
    if (!busy && !script.length && minute >= 60 && !care.touched) { const had = s.fault; for (; minute >= 60; minute -= 60) s = L.roll(s); minute = 0; from = s; if (s.fault !== had) { care = L.begin(s); view?.fx('fault'); noise(0.2, { vol: 0.16, hp: 200, lp: 1800 }); say(s.fault); } save(); paint(); }
    if (on() !== was) { was = on(); paint(); } if (sayT > 0 && (sayT -= dt) <= 0) bubble.classList.remove('on');
  }
  const broken = e => { dead = true; console.error('laptop: the controller stopped', e); oops.hidden = false; fill(oops, `The controller stopped: ${e.message}. `, btn('Switch it back on', 'mint', reset)); };
  function begin() {
    stop?.(); oops.hidden = true; stop = loop(dt => {
      fresh = false; if (auto) autopilot(dt); if (on()) { acc = Math.min(acc + dt * HZ, 40); const n = Math.floor(acc); acc -= n; step(n); } tick += dt * 20; mark += dt; live1(dt);
      if (mark >= 1) { hud = { fps: frames / mark, hz: ticks / mark }; fps.textContent = String(Math.round(hud.fps)); ips.textContent = short(ran / mark); mark = frames = ran = ticks = 0; deg.textContent = `${Math.round(temp)} °C`; state.textContent = symptom(); } bar.style.transform = `scaleX(${Math.min(1, Math.max(0.03, (temp - 25) / 75)).toFixed(3)})`; gauge.classList.toggle('hot', temp >= L.HOT - 4);
      picture(); if (flat) fg.drawImage(live, 0, 0); else { try { view.frame(dt, { screen: live, fresh }); } catch (e) { console.warn('laptop: the 3D view broke, going flat', e); view = null; root.classList.add('no3d'); } if (!view || view.lost) { setFlat(true); tell('The 3D picture went out. Let\'s play on the flat one, it\'s nice too.'); } } if (flat || isNarrow()) { const p = new Set(m.pressed()); for (const [k, e] of caps) e.classList.toggle('on', p.has(k)); }
    }, { whenVisible: pad, onError: broken });
  }
  setFlat(flat); setMode('play'); deg.textContent = `${Math.round(temp)} °C`; save(); begin(); focus(); say(care.fault || 'hello');
  pad.lap = { m, get chip() { return chip; }, get s() { return s; }, set s(v) { s = from = L.cleanLap(v); care = L.begin(s); view?.hairy(s.hair); paint(); }, set temp(v) { temp = v; }, live: t => live1(t), run, setMode, get mode() { return mode; }, view };      
  return { run, focus, close() { closed = true; stop?.(); held.clear(); save(); view?.dispose(); } };
}

const NAME = 'Server-tan\'s Laptop';
registerApp({
  id: 'laptop', title: NAME, icon: '💻', w: 1060, h: 780, color: 'sakura', noExplore: true,
  render(body, win, args) {
    let end = null, gone = false; const wait = h('div', { class: 'lap lap-wait' }, 'Looking for the charger…'); body.append(wait); needCss('css/wow-case.css'); needCss('css/wow-lap.css'); const go = a => { if (a?.app === 'progar' || a?.app === 'wire') end.run(a.app); else end.focus(); };
    const need = ['./ec-core.js', './ec-blob.js', './ec-screen.js', './lap-core.js'].map(f => import(f)), pic = import('./lap-view.js').catch(e => { console.warn('laptop: the 3D view failed to load', e); return null; });
    Promise.all([...need, pic, Promise.race([document.fonts?.load('900 40px Rubik', 'Laptop') || 0, new Promise(r => setTimeout(r, 1000))]).catch(() => 0)]).then(([C, B, D, L, V]) => { if (gone) return; wait.remove(); end = mount(body, win, { C, B, D, L, V }); go(args); }).catch(e => { console.error(e); body.replaceChildren(wait); wait.textContent = 'The laptop didn\'t turn on. Close the window and try again.'; });
    return { cleanup() { gone = true; end?.close(); }, onArgs(a) { args = a; if (end) go(a); } };
  },
});
addIcon({ app: 'laptop', label: 'Server-tan\'s Laptop', icon: '💻', c: 'sakura', after: 'pet', hint: 'Server-tan\'s personal laptop for experiments' });
