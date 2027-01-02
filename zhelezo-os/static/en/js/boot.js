
import { $, h, sleep, fmtBytes, settings, saveSettings, store, pick } from './util.js';
import { initAudio, sfx, setMuted, isMuted } from './sound.js';
import { live, action } from './api.js';
import { unlock } from './achievements.js';
import { avatarEl } from './avatar.js';
import { closeAll } from './wm.js';
import { findPart, questSeen } from './quest.js';
import { boltHome, flashed } from './os12.js';
import { nySeason } from './season.js';
import { parcelText } from './wow/kit-core.js';

const STAGES = ['power', 'post', 'bios', 'loader', 'desktop', 'bsod', 'shutdown'];
export function show(stage) { for (const s of STAGES) $('#' + s).hidden = s !== stage; document.body.dataset.stage = stage; }

let onDesktop = () => {};
export function setDesktopHandler(fn) { onDesktop = fn; }


export function powerScreen() {
  show('power');
  const btn = $('#powerBtn');
  btn.focus({ preventScroll: true });
  
  btn.onclick = () => { initAudio(); boot({ fast: settings.fastboot || !!parcelText(location.hash) }); };
  parcelNote();
  
  if (btn.hasAttribute('data-early')) { btn.removeAttribute('data-early'); $('.power-hint').textContent = 'Press to power on IronOS'; btn.click(); }
}

function parcelNote() {
  const text = parcelText(location.hash);
  $('#parcel')?.remove();
  $('.power-hint').hidden = !!text;
  if (text) $('#powerBtn').after(h('div', { id: 'parcel', role: 'status', style: { cursor: 'pointer' }, onclick: () => $('#powerBtn').click() }, h('span', { 'aria-hidden': 'true' }, '📦'), h('div', {}, h('b', {}, text), h('small', {}, 'Press to power on'))));
}
addEventListener('hashchange', () => { if (document.body.dataset.stage === 'power') parcelNote(); });


let bootId = 0;
export async function boot({ fast = false } = {}) {
  const my = ++bootId;
  const alive = () => my === bootId;
  if (!fast) {
    let toBios = await post(alive);
    
    while (toBios && alive()) {
      await bios();
      if (!alive()) return;
      toBios = settings.ram === '9000' ? await post(alive) : false;
    }
    if (!alive()) return;
  }
  await loader(fast ? 700 : 2300, alive);
  if (!alive()) return;
  show('desktop');
  sfx.startup();
  unlock('boot');
  const hr = new Date().getHours();
  if (hr >= 0 && hr < 5) unlock('night');
  onDesktop();
}


function post(alive) {
  return new Promise(async resolve => {
    show('post');
    const out = $('#postText');
    out.innerHTML = '';
    let skip = false, bios = false, finished = false;
    const end = v => { if (finished) return; finished = true; cleanup(); resolve(v); };
    const onKey = e => {
      if (e.key === 'Delete' || e.key === 'Del' || e.key === 'F2') { e.preventDefault(); bios = true; skip = true; }
      else if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { skip = true; }
    };
    const onClick = e => { if (!e.target.closest('button')) skip = true; };
    const cleanup = () => { removeEventListener('keydown', onKey); $('#post').removeEventListener('click', onClick); };
    addEventListener('keydown', onKey);
    $('#post').addEventListener('click', onClick);
    $('#postDel').onclick = () => { bios = true; skip = true; };
    $('#postSkip').onclick = () => { skip = true; };

    const line = (txt = '', cls = '') => { const s = h('span', { class: cls }, txt); out.append(s, '\n'); return s; };
    const wait = async ms => { if (!skip) await sleep(ms); };
    const s = live.snap;
    const sys = s?.sys || {};
    const memKb = Math.round((s?.mem?.total || 8 * 2 ** 30) / 1024);
    const returning = store.get('booted', false);
    store.set('booted', true);
    const k = returning ? 0.55 : 1;

    sfx.beep();
    line('  ✿ IronBIOS v6.26', 'logo');
    line('    (C) 2026 Sakura Megatrends, Inc.', 'logo');
    line('');
    await wait(260 * k);
    line(flashed() ? 'Board: "Iron Lady-sama" Rev 2.0    BIOS 0xCAFE (flashed with a SOIC clip)' : 'Board: "Iron Lady-sama" Rev 1.0    BIOS Date: 11/08/26');
    line(`CPU: ${sys.cpuModel || 'detecting...'}`, 'hi');
    await wait(220 * k);
    line(`Cores detected: ${sys.cores || '?'} ... `).append(h('span', { class: 'ok' }, 'OK'));
    const memLine = line('Memory Test: 0K');
    const steps = skip ? 1 : 22;
    for (let i = 1; i <= steps; i++) {
      memLine.textContent = `Memory Test: ${Math.round(memKb * i / steps).toLocaleString('en-GB')}K`;
      await wait(32 * k);
    }
    memLine.textContent = `Memory Test: ${memKb.toLocaleString('en-GB')}K `;
    memLine.append(h('span', { class: 'ok' }, 'OK'));

    if (settings.ram === '9000' && boltHome()) {
      
      await wait(200 * k);
      line('Memory overclock: 9000 MHz ... ').append(h('span', { class: 'ok' }, 'OK'));
      line('    The RAM heatspreader is held down by that very bolt. It\'s holding. For luck.', 'hi');
      line('    Profile: DDR5-9000 CL14 [BOLT-MOD]', 'logo');
      unlock('oc_fail');
      if (questSeen()) unlock('oc_ok');
    } else if (settings.ram === '9000') {
      line('');
      line('!!! Memory overclock to 9000 MHz failed.', 'bad');
      line('    RAM fell back to 3200 MHz. The DIMMs are offended but alive.', 'warn');
      line('    Press any key or click to continue...', 'hi');
      saveSettings({ ram: '3200' });
      unlock('oc_fail');
      sfx.error();
      skip = false;
      await new Promise(r => { const f = () => { removeEventListener('keydown', f); $('#post').removeEventListener('pointerdown', f); r(); }; addEventListener('keydown', f); $('#post').addEventListener('pointerdown', f); });
      if (!alive()) return end(false);
    }
    line('');
    line('Detecting drives...');
    await wait(240 * k);
    line(`  SATA-0: System disk ${fmtBytes(s?.disk?.total)} ... `).append(h('span', { class: 'ok' }, 'OK'));
    await wait(160 * k);
    if (questSeen()) line('  SATA-1: Bolt (not a leftover) ... ').append(h('span', { class: 'ok' }, 'IN PLACE, FOR LUCK'));
    else line('  SATA-1: Leftover bolt ... ').append(h('span', { class: 'warn' }, 'NOT DETECTED'));
    line('  USB: 1 keyboard, 1 mouse, 3 cables of unknown purpose');
    line(`  CPU Temperature: ${s?.temp != null ? s.temp.toFixed(0) + ' °C' : 'sensor is asleep, let it sleep'}`);
    line(`  Turbo Mode: ${EN_VAL(settings.turbo)}    RGB: ${settings.rgb ? 'ON (+30% FPS)' : 'off'}`);
    if (flashed()) {
      const v = settings.vcore || '\u0410\u0432\u0442\u043e';
      line(`  CPU Voltage: ${EN_VAL(v)}${v === '\u041d\u0430 \u0432\u0441\u0435 \u0434\u0435\u043d\u044c\u0433\u0438' ? ' (the PSU just crossed itself)' : ''}    Quantum Overclock: ${settings.quantum ? 'ON' : 'off'}`, settings.quantum ? 'logo' : '');
    }
    line('');
    line('Press DEL to enter BIOS Setup, ESC to skip.', 'hi');
    const deadline = Date.now() + (bios ? 0 : 1700 * k + 1500);
    skip = false;
    while (Date.now() < deadline && !skip && alive()) await sleep(50);
    end(bios);
  });
}


const EN_VAL = v => ({ '\u0412\u043a\u043b': 'On', '\u041e\u0447\u0435\u043d\u044c \u0432\u043a\u043b': 'Very On', '\u0412\u044b\u043a\u043b': 'Off', '\u0410\u0432\u0442\u043e': 'Auto', '1,35 \u0412': '1.35 V', '1,50 \u0412': '1.50 V', '\u041d\u0430 \u0432\u0441\u0435 \u0434\u0435\u043d\u044c\u0433\u0438': 'Send It' })[v] || v;
const BIOS_TABS = [
  { name: 'Main', items: [
    { label: 'System Time', info: () => new Date().toLocaleTimeString('en-GB') , help: 'Time marches on. Even in the BIOS.' },
    { label: 'System Date', info: () => new Date().toLocaleDateString('en-US', { weekday: 'short', month: '2-digit', day: '2-digit', year: 'numeric' }).replace(',', ''), help: 'If this says 2005, it\'s time for a new CR2032.' },
    { label: 'Processor', info: () => live.snap?.sys?.cpuModel || '—', help: 'The actual CPU of the server you\'re sitting on right now.' },
    { label: 'Memory', info: () => fmtBytes(live.snap?.mem?.total), help: 'All of the server\'s memory. Enough for 3 Chrome tabs.' },
    { label: 'Owner', info: () => 'Iron Lady-sama', help: 'A person who owns more cables than necessary.' },
    { label: 'Leftover bolts', info: () => questSeen() ? '0 (it\'s not a leftover)' : '1', poke: true,
      help: 'Left over after the build. Nobody knows where it came from. Press Enter to give the case a gentle shake and listen to it roll around in there.' },
  ] },
  { name: 'Overclock', items: [
    { key: 'ram', label: 'Memory Frequency', opts: ['2133', '3200', '9000'], fmt: v => v + ' MHz',
      help: () => boltHome() ? '9000 MHz holds now: the RAM heatspreader is held down by that very bolt. Not a leftover.' : '9000 MHz. Bold. Very bold. Go on, let\'s see what happens.' },
    { key: 'turbo', label: 'Turbo Mode', opts: ['\u0412\u043a\u043b', '\u041e\u0447\u0435\u043d\u044c \u0432\u043a\u043b', '\u0412\u044b\u043a\u043b'], fmt: EN_VAL, help: '"Very On" is exactly the same as "On". It just feels better.' },
    { key: 'rgb', label: 'RGB Lighting', opts: [false, true], fmt: v => v ? 'On (+30% FPS)' : 'Off', help: 'Scientifically proven: rainbows make everything faster. Turns on the OS rainbow mode.' },
    { key: 'crt', label: 'CRT Monitor', opts: [false, true], fmt: v => v ? 'On' : 'Off', help: 'Scanlines, flicker and the smell of 2003.' },
    { label: 'CPU Voltage', info: () => 'Auto (and let\'s keep it that way)', when: () => !flashed(), help: 'This setting was taken away from you for your own safety. Rumor has it the Rev 2.0 firmware gives it back.' },
    
    { key: 'vcore', label: 'CPU Voltage', opts: ['\u0410\u0432\u0442\u043e', '1,35 \u0412', '1,50 \u0412', '\u041d\u0430 \u0432\u0441\u0435 \u0434\u0435\u043d\u044c\u0433\u0438'], fmt: EN_VAL, when: flashed, help: 'The Rev 2.0 firmware gave this setting back to you. It doesn\'t change anything, but it feels so good to turn the knob.' },
    { key: 'quantum', label: 'Quantum Overclock', opts: [false, true], fmt: v => v ? 'On' : 'Off', when: flashed, help: 'Windows open before you click. Almost. Speeds up every IronOS animation and adds a gold badge to neofetch.' },
  ] },
  { name: 'Boot', items: [
    { key: 'fastboot', label: 'Fast Boot', opts: [false, true], fmt: v => v ? 'On' : 'Off', help: 'Skip POST at power-on. But then you won\'t see the bolt.' },
    { key: '_sound', label: 'Sound', opts: [true, false], fmt: v => v ? 'On' : 'Off', help: 'The PC speaker, chiptunes and other joys.' },
    { label: 'Boot Order', info: () => '1. IronOS  2. 1.44 MB floppy (blank)  3. Network (cable\'s on the floor)', help: 'No need to insert the floppy. There isn\'t one anyway.' },
  ] },
  { name: 'Exit', items: [
    { act: 'save', label: 'Save & Exit Setup', help: 'Apply the settings and boot IronOS. (F10)' },
    { act: 'discard', label: 'Exit Without Saving', help: 'As if nothing ever happened.' },
    { act: 'defaults', label: 'Load Setup Defaults', help: 'Back to factory settings. The bolt stays.' },
    { act: 'optimal', label: 'Load "Optimized" Defaults', help: 'Nobody knows what this does. Not even the manufacturer.' },
  ] },
];

function bios() {
  return new Promise(resolve => {
    unlock('bios');
    show('bios');
    const root = $('#bios');
    const draft = { ...settings, _sound: !isMuted(), vcore: settings.vcore || '\u0410\u0432\u0442\u043e', quantum: !!settings.quantum };
    let tab = 0, sel = 0, modal = null, shakes = 0;
    const clock = setInterval(() => !modal && render(), 1000);

    const itemsOf = t => BIOS_TABS[t].items.filter(it => !it.when || it.when());
    const helpOf = it => (typeof it?.help === 'function' ? it.help() : it?.help) || '';
    function cur() { return itemsOf(tab)[sel]; }
    function val(it) { return it.info ? it.info() : it.key ? (it.fmt ? it.fmt(draft[it.key]) : draft[it.key]) : ''; }
    function render() {
      const items = itemsOf(tab);
      root.replaceChildren(
        h('div', { class: 'bios-head' }, 'IronBIOS Setup Utility — Sakura Megatrends'),
        h('div', { class: 'bios-tabs', role: 'tablist' }, BIOS_TABS.map((t, i) => h('button', { type: 'button', class: i === tab ? 'on' : '', onclick: () => { tab = i; sel = 0; render(); } }, t.name))),
        h('div', { class: 'bios-main' },
          h('div', { class: 'bios-items' }, items.map((it, i) => h('button', {
            type: 'button', class: `bios-item ${it.info ? 'info' : ''} ${i === sel ? 'sel' : ''}`,
            onclick: () => { sel = i; activate(); },
          }, h('span', {}, it.label), h('span', { class: 'val' }, it.act ? '' : it.info ? val(it) : `[${val(it)}]`)))),
          h('div', { class: 'bios-help' }, h('h4', {}, 'Item Help'), helpOf(cur()))),
        h('div', { class: 'bios-foot' },
          h('span', {}, '←→ Screen'), h('span', {}, '↑↓ Item'), h('span', {}, 'Enter Change'),
          h('button', { type: 'button', onclick: () => doAct('save') }, 'F10 Save & Exit'),
          h('button', { type: 'button', onclick: () => doAct('discard') }, 'Esc Exit')),
        modal || '');
    }
    function activate() {
      const it = cur();
      if (it && it.poke) return poke();
      if (!it || it.info) { render(); return; }
      if (it.act) return doAct(it.act);
      const i = it.opts.indexOf(draft[it.key]);
      draft[it.key] = it.opts[(i + 1) % it.opts.length];
      sfx.click();
      render();
    }
    
    function poke() {
      shakes++;
      sfx.squish();
      if (shakes < 3) return say(shakes === 1 ? 'You gave the case a shake. Something rolled around inside.' : 'Again. This time something clinked near the PSU.');
      shakes = 0;
      say(findPart('slot') ? 'Clink! The slot of a bolt drops out of the vent grille. You put it in your pocket.' : 'Nothing else falls out. Just dust from 2019.');
    }
    function say(text, then) {
      modal = h('div', { class: 'bios-dialog', role: 'alertdialog' }, h('div', {}, text), h('button', { type: 'button', onclick: () => { modal = null; then ? then() : render(); } }, 'OK'));
      render();
      modal.querySelector('button').focus();
    }
    function doAct(a) {
      if (a === 'save') {
        const { _sound, ...rest } = draft;
        saveSettings(rest);
        setMuted(!_sound);
        return finish();
      }
      if (a === 'discard') return finish();
      if (a === 'defaults') { Object.assign(draft, { ram: '3200', turbo: '\u0412\u043a\u043b', rgb: false, crt: false, fastboot: false, _sound: true, vcore: '\u0410\u0432\u0442\u043e', quantum: false }); return say('Setup defaults loaded. The bolt is still there.'); }
      if (a === 'optimal') return say(pick(['Optimized defaults loaded. Nothing changed. As usual.', 'Error: optimality not found. Please try again later.', 'Done! (we\'re not sure what, exactly)']));
    }
    function finish() { clearInterval(clock); removeEventListener('keydown', onKey); resolve(); }
    function onKey(e) {
      if (modal) { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); modal = null; render(); } return; }
      const items = itemsOf(tab);
      if (e.key === 'ArrowRight') { tab = (tab + 1) % BIOS_TABS.length; sel = 0; }
      else if (e.key === 'ArrowLeft') { tab = (tab + BIOS_TABS.length - 1) % BIOS_TABS.length; sel = 0; }
      else if (e.key === 'ArrowDown') sel = (sel + 1) % items.length;
      else if (e.key === 'ArrowUp') sel = (sel + items.length - 1) % items.length;
      else if (e.key === 'Enter' || e.key === ' ' || e.key === '+' || e.key === '-') { e.preventDefault(); return activate(); }
      else if (e.key === 'F10') { e.preventDefault(); return doAct('save'); }
      else if (e.key === 'Escape') return doAct('discard');
      else return;
      e.preventDefault();
      sfx.click();
      render();
    }
    addEventListener('keydown', onKey);
    render();
  });
}


const LOADER_TIPS = ['Sweet-talking the fans…', 'Loading the kettle driver…', 'Counting leftover bolts…', 'Applying thermal paste…',
  'Waking up Server-tan…', 'Untangling cables…', 'Checking that it\'s plugged in…', 'Warming up the tubes…'];
async function loader(ms, alive) {
  show('loader');
  const txt = $('#loaderText');
  const t0 = Date.now();
  
  const tips = nySeason() ? ['Brushing snow off the heatsink…', 'Untangling the string lights…', 'Hiding presents in /tmp…', ...LOADER_TIPS] : LOADER_TIPS;
  let i = Math.floor(Math.random() * tips.length);
  while (Date.now() - t0 < ms && alive()) {
    txt.textContent = tips[i++ % tips.length];
    await sleep(Math.min(650, ms / 3));
  }
}


const STOP_CODES = ['LEFTOVER_BOLT_EXCEPTION', 'SOMEBODY_RAN_RM_RF', 'THERMAL_PASTE_NOT_FOUND', 'CABLE_ON_THE_FLOOR', 'RGB_OVERFLOW', 'IRQL_NOT_LESS_OR_EQUAL_COFFEE'];
export async function bsod(code = pick(STOP_CODES)) {
  closeAll();
  sfx.bsod();
  unlock('bsod');
  action('bsod');
  show('bsod');
  const root = $('#bsod');
  const pctEl = h('span', {}, '0');
  const qr = h('div', { class: 'qr', 'aria-hidden': 'true' });
  for (let i = 0; i < 121; i++) qr.append(h('i', { class: Math.random() > 0.5 || [0, 1, 2, 10, 11, 12, 22, 23, 24].includes(i % 121) ? 'w' : '' }));
  root.replaceChildren(
    h('div', { class: 'sad' }, ':('),
    h('p', {}, 'Your PC ran into a problem and needs to restart. We\'re just collecting some error info, and we won\'t send it anywhere anyway.'),
    h('p', {}, pctEl, '% complete'),
    h('div', { class: 'row' }, qr, h('div', {},
      h('div', {}, 'Server-tan already knows and is a little upset.'),
      h('div', {}, `Stop code: ${code}`),
      h('div', {}, 'What failed: leftover_bolt.sys'))));
  let p = 0, done = false;
  await new Promise(resolve => {
    const t = setInterval(() => {
      p = Math.min(100, p + Math.ceil(Math.random() * 9));
      pctEl.textContent = p;
      if (p >= 100) { clearInterval(t); setTimeout(resolve, 700); }
    }, 180);
    const skip = () => { if (p > 20 && !done) { clearInterval(t); resolve(); } };
    root.onclick = skip;
    addEventListener('keydown', skip, { once: true });
  });
  done = true;
  boot({ fast: false });
}


export async function shutdown() {
  closeAll();
  sfx.shutdown();
  unlock('shutdown');
  show('shutdown');
  const root = $('#shutdown');
  const av = h('div', { class: 'av' }, avatarEl());
  av.firstElementChild.dataset.mouth = 'open';
  root.replaceChildren(h('div', { class: 'bye' }, av, h('div', {}, 'IronOS is shutting down…'), h('div', { style: { fontSize: '.6em', opacity: '.7' } }, 'Server-tan is waving goodbye 👋')));
  await sleep(2200);
  root.replaceChildren(h('div', {}, 'It\'s now safe to turn off your computer.', h('small', {}, 'Server-tan never shuts down, by the way. Click to power back on.')));
  root.onclick = () => { root.onclick = null; powerScreen(); };
}

export function reboot() { closeAll(); sfx.shutdown(); boot({ fast: false }); }
