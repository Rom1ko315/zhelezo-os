








import { $, $$, h, bus, store, settings, toast, clamp, pick, plural, reducedMotion, isTouch } from '../util.js';
import { open, openWindows } from '../wm.js';
import { audio, tone, noise } from '../sound.js';
import { catHome, meow } from '../os12.js';
import { nySeason } from '../season.js';
import { deskFile } from '../deskfiles.js';
import { needCss } from '../extra.js';
import { layer, loop, onSettings, refreshSettings, fieldset, toggleRow, buttonRow, addCommand } from './kit.js';
import { amphub } from './amphub.js';
import { steady, powerState, awayFor, absence, nextMidnight, keymash, pawPath, AWAY, MIN, DAY } from './sense-core.js';

needCss('css/wow-weather.css');
const desk = $('#desktop');
const MAX_FILES = 24, CAT_DOCS = 3, CAT_DOC = 'mrrp';        
let only = null;                     
const enabled = () => only ?? store.get('sense:on', true) !== false;
const visible = () => !document.hidden && document.body.dataset.stage === 'desktop';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let offs = [], running = false, run = 0;
const listen = (t, ev, fn, opt) => { t.addEventListener(ev, fn, opt); offs.push(() => t.removeEventListener(ev, fn, opt)); };



const alone = fn => {
  const job = async () => { await sleep(120); return fn(); };
  return navigator.locks ? navigator.locks.request('zos-sense', job).catch(() => false) : job();
};
const said = () => { const v = store.get('sense:said', null); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };

const claim = (key, value, gap = 0) => alone(() => {
  const s = said(), now = Date.now();
  if (gap ? now - (+s[key] || 0) < gap && now >= (+s[key] || 0) : s[key] === value) return false;
  return store.set('sense:said', { ...s, [key]: gap ? now : value });
});

const petWin = () => openWindows().find(w => w.app.id === 'pet' && !w.minimized);

function tell({ icon = '🌸', title, text, face, demo = false }) {
  const mark = demo ? ' (demo)' : '';
  if (petWin()) bus.emit('pet:say', { text: text + mark, face, ms: 3600 });
  else toast({ icon, title: title + mark, text, ms: 6500 });
}
const F = { oh: { eyes: 'open', mouth: 'o', sweat: true }, sad: { eyes: 'tired', mouth: 'sad' }, panic: { eyes: 'dizzy', mouth: 'wavy', sweat: true }, glad: { eyes: 'happy', mouth: 'open', blush: 'love' }, cat: { eyes: 'happy', mouth: 'cat' } };


let battery = null, real = 'ac', demoPower = null;
const power = () => demoPower || real;
const level = () => (demoPower ? 0.42 : battery && Number.isFinite(battery.level) ? battery.level : 1);
const pct = () => Math.round(level() * 100);

const beep = (n, gap, f = 2600) => { for (let i = 0; i < n; i++) tone(f, 0.16, { type: 'square', vol: 0.06, at: i * gap }); };
const relay = () => { noise(0.014, { vol: 0.35, hp: 1500 }); tone(210, 0.03, { type: 'square', vol: 0.09, slide: 90 }); };

const powerWatch = steady(1500, 'ac', v => { real = v; lights(); newsPower(); });
function readBattery() { if (battery) { powerWatch.push(powerState(battery, powerWatch.value)); drawUps(); } }

async function newsPower() {
  if (!running || !battery || !visible() || demoPower) return;
  const was = said().power || 'ac', v = real;
  if (was === v || !await claim('power', v)) return;
  if (running && !demoPower && v === real) powerSpeech(v, was);
}
function powerSpeech(v, was, demo = false) {
  if (v === 'ac') {
    relay(); tone(660, 0.1, { type: 'triangle', vol: 0.14, at: 0.1 }); tone(990, 0.16, { type: 'triangle', vol: 0.14, at: 0.2 });
    tell({ icon: '🔌', title: 'Outlet\'s back', text: pick(['Phew. The outlet. Home. Don\'t vanish like that again.', 'Current flowing! Cancelling my farewell letter.', 'Charger\'s in. The UPS asked me to say it can\'t go on like this.']), face: F.glad, demo });
  } else if (v === 'low') {
    beep(8, 0.24, 2900);
    tell({ icon: '🪫', title: `${pct()}% left`, text: pick([`${pct()}% left! Save everything you love! Me first!`, `${pct()}%… I see a light at the end of the cable. Charger, quick!`]), face: F.panic, demo });
  } else {
    relay(); beep(4, 0.42);
    tell({ icon: '🔋', title: 'On battery', text: pick(['We\'re on battery, do not launch Fuzzy Donut!!', `Who pulled the charger?! We've got ${pct()}% and zero backup plans!`, 'Outlet\'s gone! Shallow breaths, and the fans take turns.']), face: F.oh, demo });
  }
}
let begged = {};
function beg(w) {
  const id = w.app.id;
  if ((id !== 'fur' && id !== 'stress') || power() === 'ac' || Date.now() - (begged[id] || 0) < 60000) return;
  begged[id] = Date.now();
  const text = id === 'fur' ? pick(['Not the donut! It\'ll eat the battery, fur and all!', 'The donut? On battery?! It\'s fuzzy, we\'re not!'])
    : pick(['IronStress on battery? I\'m stressed enough. Don\'t.', `We have ${pct()}% and you want to burn it. Please don't.`]);
  const my = run;
  setTimeout(() => { if (my !== run) return; beep(2, 0.3); tell({ icon: '🔋', title: 'Maybe don\'t?', text, face: F.sad, demo: !!demoPower }); }, 500);
}


const UPS = `<svg viewBox="0 0 60 92"><path class="ln" d="M22 26 h16 v6 h-16z" fill="#8d90a8"/><path class="ln beam" d="M21 26 Q21 8 30 8 Q39 8 39 26z"/><path d="M26 22 Q26 14 30 13" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>
  <rect class="ln" x="4" y="32" width="52" height="56" rx="7" fill="#4b4466"/><rect class="ln" x="11" y="39" width="38" height="18" rx="3" fill="#10241a"/><text x="30" y="52.500"></text>
  <path d="M13 66 h16 M13 72 h16 M13 78 h16" stroke="#2b2140" stroke-width="3" stroke-linecap="round"/><circle class="ln" cx="42" cy="72" r="6.500" fill="#ffb7d5"/><path d="M42 68.500 v4" stroke="#2b2140" stroke-width="2.200" stroke-linecap="round"/></svg>`;
let room = null, gear = null, calmT = 0;
bus.on('ui:pet-room', r => { room = r.room; gear = null; if (power() !== 'ac') lights(true); r.onClose(() => { room = gear = null; }); });
function lights(calm = false) {
  const v = power();
  bus.emit('sense:power', { state: v, level: level(), demo: !!demoPower });
  if (!room) return;
  if (v === 'ac') {
    const g = gear; gear = null;
    if (!g) return;
    g.ups.classList.add('ok'); g.red.remove(); g.dim.classList.remove('on', 'low', 'fresh');
    setTimeout(() => g.ups.classList.add('bye'), 60);
    setTimeout(() => { g.dim.remove(); g.ups.remove(); }, 2300);
    return;
  }
  if (!gear) {
    gear = { dim: h('div', { class: 'sn-dim' + (calm ? '' : ' fresh'), 'aria-hidden': 'true' }), red: h('div', { class: 'sn-red', 'aria-hidden': 'true' }),
      ups: h('div', { class: 'sn-ups' + (calm ? '' : ' in'), role: 'img', html: UPS }) };
    room.append(gear.dim, gear.red, gear.ups);
    void gear.dim.offsetWidth;
    gear.dim.classList.add('on');
  }
  
  const mute = yes => { for (const k of ['dim', 'red', 'ups']) { gear[k].classList.toggle('low', v === 'low'); gear[k].classList.toggle('calm', yes && v !== 'low'); } };
  clearTimeout(calmT); mute(calm);
  if (!calm) calmT = setTimeout(() => { if (gear) mute(true); }, 25000);
  drawUps();
}
function drawUps() {
  if (!gear) return;
  gear.ups.querySelector('text').textContent = pct() + '%';
  const t = `UPS "Beeper-500". Battery ${pct()}%${demoPower ? ' (demo)' : ''}`;
  gear.ups.setAttribute('aria-label', t); gear.ups.title = t;
}


let online = true, demoOff = false;
const cut = () => demoOff || !online;
const netWatch = steady(1200, true, v => { online = v; wires(); newsNet(); });
const readNet = () => netWatch.push(navigator.onLine !== false);
async function newsNet() {
  if (!running || !visible() || demoOff) return;
  const was = said().net || 'on', v = online ? 'on' : 'off';
  if (was === v || !await claim('net', v)) return;
  if (running && !demoOff && v === (online ? 'on' : 'off')) netSpeech(online);
}
function netSpeech(ok, demo = false) {
  if (ok) {
    tone(880, 0.08, { type: 'sine', vol: 0.18 }); tone(1320, 0.14, { type: 'sine', vol: 0.18, at: 0.09 });
    tell({ icon: '🌐', title: 'Internet\'s back', text: pick(['Cable\'s in! I can hear the world humming again.', 'The internet\'s back. Says it went out for bread.']), face: F.glad, demo });
  } else {
    noise(0.05, { vol: 0.2, hp: 1800 }); tone(700, 0.35, { type: 'triangle', vol: 0.12, slide: 180, at: 0.05 });
    tell({ icon: '🔌', title: 'Cable unplugged', text: pick(['Cable\'s out, but our LAN holds!', 'No internet, but our LAN holds. I am the whole LAN.']), face: F.oh, demo });
  }
}

const CABLE = `<svg viewBox="0 0 320 130" aria-hidden="true"><g class="ln"><rect x="206" y="14" width="102" height="102" rx="14" fill="#cdb8ff"/><path d="M228 40 h58 v46 h-14 v10 h-30 v-10 h-14z" fill="#2b2140"/></g>
  <path d="M238 44 v12 M246 44 v12 M254 44 v12 M262 44 v12 M270 44 v12 M278 44 v12" stroke="#ffd84a" stroke-width="3.500"/><circle cx="222" cy="103" r="4" fill="#ff5a7a"/><circle cx="292" cy="103" r="4" fill="#6b5f86"/>
  <g class="plug"><path d="M-10 104 C40 128 40 66 84 65" fill="none" class="ln" style="stroke-width:20"/><path d="M-10 104 C40 128 40 66 84 65" fill="none" stroke="#9fd8ff" stroke-width="10"/>
    <g class="ln"><rect x="78" y="42" width="40" height="46" rx="7" fill="#9fd8ff"/><path d="M116 46 h52 v38 h-52z" fill="#fff"/><path d="M122 46 l34 -12" fill="none"/></g><path d="M150 52 h18 M150 58 h18 M150 65 h18 M150 72 h18 M150 78 h18" stroke="#ffc53a" stroke-width="3"/></g>
  <g stroke="#ff7aa8" stroke-width="4" stroke-linecap="round"><path d="M184 40 l8 -10 M188 64 h10 M184 88 l8 10"/></g></svg>`;
const pages = new Map();             
let strip = null;
function plaque(w) {
  const view = w.body.querySelector('.br-view');
  if (!view || pages.has(w)) return;
  let puffs = 0;
  const line = h('p', { role: 'status' }, 'Page not found, because the internet wasn\'t found.');
  const el = h('div', { class: 'sn-off', role: 'group', 'aria-label': 'Cable unplugged' }, h('div', { html: CABLE }), h('h2', {}, 'Cable unplugged' + (demoOff ? ' (demo)' : '')), line,
    h('ul', {}, h('li', {}, 'check for a cat sitting on the wire'), h('li', {}, 'check that you\'re not sitting on the wire'), h('li', {}, 'our LAN holds: everything works except the Web')),
    buttonRow(['🌬️ Blow in the port', () => {
      noise(0.5, { vol: 0.12, hp: 500, lp: 3500 });
      el.classList.remove('puff'); void el.offsetWidth; el.classList.add('puff');
      readNet();
      line.textContent = ['Out came some dust and one ant. No internet in there.', 'Contacts are shiny. The ISP isn\'t.', 'More blowing won\'t help: you\'ll get dizzy, the internet won\'t come.'][Math.min(2, puffs++)];
    }, 'var(--mint)'], ['Open anyway', () => { el.remove(); }, 'var(--ghost)']));
  pages.set(w, el);
  view.append(el);
}
function radioStrip() {
  const a = amphub.now(), want = cut() && a?.playing && (a.kind === 'radio' || a.kind === 'yt');
  if (!want) { strip?.remove(); strip = null; return; }
  if (strip?.isConnected) return;
  const amp = openWindows().find(w => w.app.id === 'player')?.body.querySelector('.amp');
  if (!amp) return;
  strip = h('div', { class: 'sn-noradio', role: 'status' }, h('span', {}, `📻 Honestly: no internet, no radio, and the cable is out${demoOff ? ' (demo)' : ''}. Chiptune still plays.`),
    h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => { const t = amphub.tracks()[0]; strip?.remove(); strip = null; if (t) amphub.play(t.title); } }, '🎹 Play chiptune'));
  amp.prepend(strip);
}
function wires() {
  if (cut()) openWindows().filter(w => w.app.id === 'browser').forEach(plaque);
  else {
    for (const [w, el] of pages) {
      el.remove();
      
      const f = w.body.querySelector('iframe');
      try { if (!f.contentWindow.location.pathname) throw 0; } catch { if (f?.isConnected) f.src = f.getAttribute('src'); }
    }
    pages.clear();
  }
  radioStrip();
}



const seen = () => store.set('sense:last', Date.now());
async function back() {
  if (!running || document.hidden) return;
  const gone = await alone(() => { const g = awayFor(store.get('sense:last', 0), Date.now()); seen(); return g; });
  if (running && gone >= AWAY && visible()) walk();
}


function catWrites(demo) {
  const raw = store.get('deskFiles', []), list = Array.isArray(raw) ? raw : null;
  if (!list || list.length >= MAX_FILES) return null;
  const v = store.get('sense:cats', []), mine = (Array.isArray(v) ? v : []).filter(id => list.some(f => f?.id === id));
  if (mine.length >= CAT_DOCS) return null;
  const names = new Set(list.map(f => String(f?.name).toLowerCase())), base = demo ? `${CAT_DOC} (demo)` : CAT_DOC;
  let name = base + '.txt';
  for (let n = 2; names.has(name); n++) name = `${base} (${n}).txt`;
  const id = 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const drop = () => store.set('deskText:' + id, undefined);
  if (!store.set('deskText:' + id, keymash(Math.random))) { drop(); return null; }
  if (!store.set('deskFiles', [...list, { id, kind: 'txt', name, t: Date.now() }])) { drop(); return null; }
  store.set('sense:cats', [...mine, id]);
  dispatchEvent(new StorageEvent('storage', { key: 'zos:deskFiles' }));
  return id;
}
async function walk(demo = false) {
  if (!catHome()) return dust(demo);
  const my = run, id = await alone(() => my === run && catWrites(demo));
  await sleep(350);                            
  if (my !== run) return;                      
  const f = id && deskFile(id);
  steps(id);
  if (f) toast({ icon: '🐾', title: 'While you were away' + (demo ? ' (demo)' : ''), text: `Barsik walked on the keyboard and typed "${f.name}". Your documents are untouched: boring, all makes sense.`, ms: 8000 });
  else toast({ icon: '🐾', title: 'While you were away' + (demo ? ' (demo)' : ''), text: 'Barsik walked on the desktop. Wanted to leave a note, but it\'s all notes already.', ms: 6500 });
}
const PAW = '<svg viewBox="0 0 30 30"><path d="M15 14 C20 14 24 19 23 23 C22 27 18 25.500 15 25.500 C12 25.500 8 27 7 23 C6 19 10 14 15 14Z"/><ellipse cx="6" cy="14.500" rx="2.800" ry="3.900" transform="rotate(-24 6 14.500)"/><ellipse cx="11.500" cy="7.500" rx="2.900" ry="4.300" transform="rotate(-8 11.500 7.500)"/><ellipse cx="18.500" cy="7.500" rx="2.900" ry="4.300" transform="rotate(8 18.500 7.500)"/><ellipse cx="24" cy="14.500" rx="2.800" ry="3.900" transform="rotate(24 24 14.500)"/></svg>';
let trail = null;
function steps(id) {
  trail?.();
  const box = layer('paws', { z: 30 }), W = desk.clientWidth, H = desk.clientHeight - 60, d = desk.getBoundingClientRect(), calm = reducedMotion(), timers = [];
  const ic = id && $(`#icons .dfile[data-file="${CSS.escape(id)}"] .ico`)?.getBoundingClientRect(), r = Math.random;
  const end = ic?.width ? [ic.left - d.left + ic.width / 2, ic.top - d.top + ic.height / 2] : [W * 0.3, H * 0.5];
  const path = pawPath([[W + 20, H * (0.55 + r() * 0.35)], [W * 0.74, H * (0.2 + r() * 0.25)], [W * (0.48 + r() * 0.1), H * (0.6 + r() * 0.25)], [(end[0] + W * 0.45) / 2, H * (0.3 + r() * 0.3)], [end[0] + 44, end[1] + 30]], { step: Math.max(38, W / 30) });
  const prints = path.map(p => h('i', { class: 'sn-paw', style: { left: p.x + 'px', top: p.y + 'px', transform: `rotate(${(p.a + p.side * 7).toFixed(0)}deg)` }, html: PAW }));
  box.replaceChildren(...prints);
  const wipe = () => { timers.forEach(clearTimeout); box.remove(); if (trail === wipe) trail = null; };
  trail = wipe;
  const gap = calm ? 0 : 85;
  prints.forEach((p, i) => {
    timers.push(setTimeout(() => { p.classList.add('in'); if (!calm && i % 3 === 0) noise(0.018, { vol: 0.045, hp: 300, lp: 1500 }); }, 30 + i * gap));
    timers.push(setTimeout(() => p.classList.add('out'), 15000 + i * 130));
  });
  timers.push(setTimeout(wipe, 18500 + prints.length * 130));
  timers.push(setTimeout(() => { meow(0.95); bus.emit('cat:go', { x: clamp(end[0] + 70, 40, W - 40), y: clamp(end[1] + 26, 60, H), say: 'mrrp' }); }, prints.length * gap + 200));
}


let fluff = null;
function dust(demo = false) {
  if (fluff) return;
  const box = layer('dust', { z: 66 }), cv = h('canvas', {}), W = desk.clientWidth, H = desk.clientHeight, k = Math.min(1.5, devicePixelRatio || 1);
  box.classList.add('sn-dust', 'in');
  const tip = h('div', { class: 'sn-tip', role: 'status' }, `🧽 You were gone and the screen got dusty. ${isTouch() ? 'Wipe with a finger' : 'Wipe with the mouse'}${demo ? ' (demo)' : ''}`);
  box.append(cv, tip);
  cv.width = W * k; cv.height = H * k;
  const c = cv.getContext('2d'), R = (a, b) => a + Math.random() * (b - a);
  c.scale(k, k);
  
  c.fillStyle = 'rgba(176,166,158,.3)'; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 6 + W * H / 32000; i++) { const x = R(0, W), y = R(0, H), q = R(70, 260), g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, 'rgba(196,186,176,.2)'); g.addColorStop(1, 'rgba(196,186,176,0)'); c.fillStyle = g; c.fillRect(x - q, y - q, q * 2, q * 2); }
  const n = W * H / 1e6;
  for (let i = 0; i < n * 5200; i++) { c.fillStyle = Math.random() < 0.6 ? `rgba(250,244,236,${R(0.2, 0.75).toFixed(2)})` : `rgba(92,82,92,${R(0.15, 0.5).toFixed(2)})`; const q = R(0.5, 1.7); c.fillRect(R(0, W), R(0, H), q, q); }
  c.lineCap = 'round';
  for (let i = 0; i < n * 90; i++) { const x = R(0, W), y = R(0, H), a = R(0, 6.3), l = R(7, 30), b = a + R(-1.4, 1.4); c.strokeStyle = Math.random() < 0.5 ? 'rgba(250,246,240,.62)' : 'rgba(98,88,104,.5)'; c.lineWidth = R(0.7, 1.5); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(b) * l * 1.7, y + Math.sin(b) * l * 1.7); c.stroke(); }

  const G = 40, cols = Math.ceil(W / G), cells = new Set(), all = cols * Math.ceil(H / G), motes = [];
  let last = null, squeak = 0, over = false, stop = null, timer = 0;
  const wipe = e => {
    
    if (e.pointerType === 'touch') return;
    if (e.touches) { if (!e.touches[0]) return; e = { type: e.type, clientX: e.touches[0].clientX, clientY: e.touches[0].clientY }; }
    const d = desk.getBoundingClientRect(), x = e.clientX - d.left, y = e.clientY - d.top, from = last || [x, y];
    last = [x, y];
    const len = Math.hypot(x - from[0], y - from[1]);
    if (!len && e.type === 'pointermove') return;
    box.classList.add('busy');
    c.globalCompositeOperation = 'destination-out';
    for (const [w, a] of [[104, 0.3], [84, 0.5], [64, 1]]) { c.lineWidth = w; c.strokeStyle = `rgba(0,0,0,${a})`; c.beginPath(); c.moveTo(...from); c.lineTo(x + 0.01, y); c.stroke(); }
    c.globalCompositeOperation = 'source-over';
    for (let s = 0; s <= len; s += G / 2) { const q = len ? s / len : 0, px = from[0] + (x - from[0]) * q, py = from[1] + (y - from[1]) * q; for (const [ox, oy] of [[0, 0], [-G * 0.6, 0], [G * 0.6, 0], [0, -G * 0.6], [0, G * 0.6]]) { const gx = Math.floor((px + ox) / G), gy = Math.floor((py + oy) / G); if (gx >= 0 && gx < cols && gy >= 0 && gy * cols + gx < all) cells.add(gy * cols + gx); } }
    if (len > 12 && performance.now() - squeak > 240) { squeak = performance.now(); noise(0.1, { vol: 0.035, hp: 900, lp: 4000 }); }
    
    if (!reducedMotion() && len > 3 && motes.length < 60) for (let i = 0; i < 2; i++) motes.push({ x: x + R(-30, 30), y: y + R(-30, 30), vx: (x - from[0]) * R(1, 4) + R(-30, 30), vy: R(-60, 10), a: R(0, 6), t: 1, s: R(3, 8) });
    if (motes.length && !stop) fly();
    if (cells.size > all * 0.55) finish(true);
  };
  const air = h('canvas', { width: String(Math.round(W)), height: String(Math.round(H)) }), ac = air.getContext('2d');
  box.append(air);
  function fly() {
    stop = loop(dt => {
      ac.clearRect(0, 0, W, H);
      for (let i = motes.length; i--;) {
        const m = motes[i];
        m.t -= dt * 0.9; if (m.t <= 0) { motes.splice(i, 1); continue; }
        m.vy += 260 * dt; m.vx *= 1 - dt * 1.5; m.x += m.vx * dt; m.y += m.vy * dt; m.a += dt * 3;
        ac.strokeStyle = `rgba(150,138,140,${(m.t * 0.9).toFixed(2)})`; ac.lineWidth = 2; ac.beginPath();
        ac.arc(m.x, m.y, m.s, m.a, m.a + 4); ac.stroke(); ac.beginPath(); ac.arc(m.x + 2, m.y - 1, m.s * 0.6, -m.a, -m.a + 3); ac.stroke();
      }
      if (!motes.length) { stop = null; return false; }
    }, { whenVisible: air });
  }
  const deaf = () => { for (const ev of ['pointermove', 'touchmove']) removeEventListener(ev, wipe); for (const ev of ['pointerdown', 'touchstart']) removeEventListener(ev, start); };
  const gone = () => { deaf(); document.documentElement.removeEventListener('pointerleave', lift); removeEventListener('resize', quick); clearTimeout(timer); stop?.(); box.remove(); if (fluff === quick) fluff = null; };
  const quick = () => { over = true; gone(); };
  function finish(clean) {
    if (over) return;
    over = true;
    box.classList.add('out');
    deaf();
    if (clean) { [1568, 2093, 2637].forEach((f, i) => tone(f, 0.12, { type: 'sine', vol: 0.1, at: i * 0.07 })); toast({ icon: '✨', title: 'Clean!' + (demo ? ' (demo)' : ''), text: 'Every pixel visible. Some you\'re seeing for the first time.' }); }
    timer = setTimeout(gone, 1400);
  }
  const start = e => { last = null; wipe(e); }, lift = () => { last = null; };
  for (const ev of ['pointermove', 'touchmove']) addEventListener(ev, wipe, { passive: true });
  for (const ev of ['pointerdown', 'touchstart']) addEventListener(ev, start, { passive: true });
  document.documentElement.addEventListener('pointerleave', lift);
  addEventListener('resize', quick);                       
  fluff = quick;
  timer = setTimeout(() => finish(false), 75000);          
}



const ONCE = {
  pad: [10 * MIN, () => ({ icon: '🎮', title: 'Gamepad!', text: pick(['Gamepad! Dibs on player two!', 'I smell a gamepad. It\'s warm, with chip crumbs on it.']), face: F.glad })],
  dark: [10 * MIN, () => ({ icon: '🌙', title: 'Lights out in the system', text: pick(['Ooh, dark mode. Easier on the eyes, dust still shows.', 'Someone turned the lights off system-wide. Cozy. Let\'s work in whispers.']), face: F.cat })],
  light: [10 * MIN, () => ({ icon: '☀️', title: 'Sunrise in the system', text: pick(['Light mode! My eyes! Fine, adjusting.', 'Good morning, light mode. Warn a girl.']), face: F.oh })],
  lang: [10 * MIN, () => ({ icon: '🗣️', title: 'Browser language changed', text: `The browser speaks "${String(navigator.language).slice(0, 12)}" now. I still speak fan.`, face: F.cat })],
  full: [30 * MIN, () => ({ icon: '🖥️', title: 'Fullscreen', text: pick(['Fullscreen! Now I am your computer.', 'The frame is gone. No browser. There never was one.']), face: F.glad })],
  night: [60 * MIN, () => ({ icon: '🕛', title: 'Midnight', text: pick(['Midnight. The counters reset, we didn\'t.', 'Zero hundred hours. The hour updates go hunting.']), face: { eyes: 'tired', mouth: 'flat' } })],
};
async function once(kind) {
  if (!running || !visible()) return;
  const [gap, make] = ONCE[kind];
  if (await claim(kind, null, gap) && running) tell(make());
}
function missed(gone) {
  const d = Math.floor(gone / DAY), days = `${d} ${plural(d, ['day', 'days', 'days'])}`;
  const T = {
    day: { title: 'Welcome back', text: pick([`You were gone ${days}. I didn't miss you. I just recounted all the bolts.`, `${days} without you. The forum calls it a silence record.`]), face: F.glad },
    week: { title: 'Long time no see!', text: `${days}! I learned your cursor by heart. It goes like this: ↖`, face: F.glad },
    month: { title: 'Is it… really you?', text: `${days}. I dusted the cobwebs off the ports, the tea's cold, uptime's up. Come in.`, face: F.sad },
  }[absence(gone)];
  const my = run;
  if (T) setTimeout(() => { if (my === run) tell({ icon: '🌸', ...T }); }, 5000);
}
let midnight = 0;
function nightWatch() {
  clearTimeout(midnight);
  midnight = setTimeout(() => {
    const d = new Date();
    
    if (d.getHours() === 0 && d.getMinutes() < 5 && !(nySeason() && d.getMonth() === 0 && d.getDate() === 1)) once('night');
    nightWatch();
  }, Math.min(nextMidnight(Date.now()) - Date.now() + 400, 6 * 60 * MIN));
}


function start() {
  if (running || !enabled()) return;
  running = true;
  const my = ++run;
  
  if (navigator.getBattery) {
    Promise.resolve().then(() => navigator.getBattery()).then(b => {
      if (my !== run || !running || !b) return;
      battery = b;
      real = powerState(b);
      
      powerWatch.take(real);
      if (real !== (said().power || 'ac')) claim('power', real);
      for (const ev of ['chargingchange', 'levelchange']) listen(b, ev, readBattery);
      lights(true); refreshSettings();
    }).catch(() => {  });
  }
  offs.push(bus.on('wm:open', w => { beg(w); if (cut() && w.app.id === 'browser') plaque(w); }));
  offs.push(bus.on('wm:close', w => pages.delete(w)));
  
  online = navigator.onLine !== false; netWatch.take(online);
  if ((online ? 'on' : 'off') !== (said().net || 'on')) claim('net', online ? 'on' : 'off');
  listen(window, 'online', readNet); listen(window, 'offline', readNet);
  offs.push(bus.on('amp:state', () => setTimeout(radioStrip, 0)));
  wires();
  
  alone(() => { const g = awayFor(store.get('sense:last', 0), Date.now()); seen(); return g; }).then(g => { if (my === run && running && g >= DAY) missed(g); });
  listen(document, 'visibilitychange', () => { if (document.hidden) { seen(); return; } back(); newsPower(); newsNet(); });
  listen(window, 'pagehide', () => { if (!document.hidden) seen(); });
  const tick = setInterval(back, MIN);         
  offs.push(() => clearInterval(tick));
  
  listen(window, 'gamepadconnected', () => once('pad'));
  listen(window, 'languagechange', () => once('lang'));
  const dark = matchMedia('(prefers-color-scheme: dark)'), full = matchMedia('(display-mode: fullscreen)');      
  listen(dark, 'change', () => once(dark.matches ? 'dark' : 'light'));
  listen(full, 'change', () => { if (full.matches) once('full'); });
  nightWatch();
}
function stop() {
  running = false; run++;
  offs.forEach(f => f()); offs = [];
  powerWatch.stop(); netWatch.stop(); clearTimeout(midnight);
  endDemo(true);
  battery = null; real = 'ac'; online = true;
  lights(); wires(); trail?.(); fluff?.();
}


let demoT = 0;                       
function endDemo(quiet) {
  clearTimeout(demoT);
  const p = demoPower, n = demoOff;
  demoPower = null; demoOff = false;
  if (p) { lights(); if (!quiet && real === 'ac') powerSpeech('ac', p, true); }
  if (n) { wires(); if (!quiet && online) netSpeech(true, true); }
}
const DEMO = {
  battery() { endDemo(true); open('pet'); demoT = setTimeout(() => { demoPower = 'bat'; begged = {}; lights(); powerSpeech('bat', 'ac', true); demoT = setTimeout(endDemo, 20000); }, 700); return 'Pretend-unplugging the charger. Back in 20 seconds. (demo)'; },
  offline() { endDemo(true); open('browser'); demoT = setTimeout(() => { demoOff = true; wires(); netSpeech(false, true); demoT = setTimeout(endDemo, 20000); }, 900); return 'Pretend-unplugging the cable for 20 seconds. Your real internet is fine. (demo)'; },
  away() { walk(true); return catHome() ? 'Say you were gone 15 minutes. Barsik hit the keyboard. (demo)' : 'Say you were gone 15 minutes. No cat in the house, so just dust. (demo)'; },
};


const list = () => [
  ['🔋', 'Battery: charging or not, and what percent', battery ? `${Math.round(battery.level * 100)}%, ${battery.charging ? 'on AC' : 'on battery'}` : 'browser won\'t say'],
  ['🌐', 'Is there internet', navigator.onLine === false ? 'no' : 'yes'],
  ['👀', 'Is this tab visible, and for how long', 'visible'],
  ['🌗', 'Is the system theme dark', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'],
  ['🗣️', 'Browser language', String(navigator.language || '?').slice(0, 12)],
  ['🖥️', 'Is it fullscreen', matchMedia('(display-mode: fullscreen)').matches ? 'yes' : 'no'],
  ['🎮', 'Was a gamepad plugged in', 'waiting'],
  ['🕛', 'Clock: is it midnight', new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })],
];
const PROMISE = 'Nothing gets sent anywhere: this page reads it all and forgets. It only keeps your last visit time, what\'s already been said, and which notes are the cat\'s.';
const setOn = v => {
  only = store.set('sense:on', v) ? null : v;
  if (only !== null) toast({ icon: '🫀', title: 'The choice wasn\'t written down', text: `The browser has no room. Senses are ${v ? 'on' : 'off'} only here and only until the page is refreshed.`, ms: 7000 });
  if (v) start(); else stop();
  refreshSettings();
};
onSettings(() => fieldset('🫀 Server-tan\'s senses', toggleRow('Server-tan can feel your computer', enabled, setOn),
  ...(enabled() ? [h('ul', { class: 'sn-list' }, list().map(([i, t, v]) => h('li', {}, h('span', { 'aria-hidden': 'true' }, i), h('span', {}, t), h('b', {}, v))))] : []),
  h('small', { class: 'muted sn-note' }, enabled() ? PROMISE : 'Off: we read nothing.')));
addCommand('sense', {
  help: 'what Server-tan can feel: on | off | demo battery | away | offline',
  run([a = '', b = ''], print) {
    a = a.toLowerCase(); b = b.toLowerCase();
    if (a === 'on' || a === 'off') { setOn(a === 'on'); return print(a === 'on' ? 'I can feel your computer again.' : 'I feel nothing. And read nothing.', 'ok'); }
    if (a === 'demo') {
      if (!enabled()) return print('First: sense on', 'err');
      if (!Object.hasOwn(DEMO, b)) return print('sense demo battery | away | offline', 'err');
      return print(DEMO[b](), 'lemon');
    }
    if (a) return print('sense on | off | demo battery | demo away | demo offline', 'err');
    if (!enabled()) return print('Senses are off. Turn on: sense on', 'dim');
    for (const [i, t, v] of list()) print(`${i} ${t}: ${v}`);
    print(PROMISE, 'dim');
  },
});

let inited = false;
export function init() {
  if (inited) return;
  inited = true;
  start();
  bus.on('reset', () => setTimeout(() => { only = null; stop(); begged = {}; start(); refreshSettings(); }, 0));
  
  addEventListener('storage', e => { if (e.key !== 'zos:sense:on' && e.key !== null) return; only = null; if (enabled() !== running) { if (enabled()) start(); else stop(); refreshSettings(); } });
}

export const probe = { get state() { return { power: real, shown: power(), online, cut: cut(), running, listeners: offs.length, dust: !!fluff }; }, back, walk, dust, once };
