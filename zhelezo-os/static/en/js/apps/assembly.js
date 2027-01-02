


import { h, sleep, pick } from '../util.js';
import { sfx, tone } from '../sound.js';
import { unlock } from '../achievements.js';
import { needCss } from '../extra.js';
import { askCalc } from '../wow/ask-calc.js';
import { hasPaw, findPaw, meow } from '../os12.js';
import { money } from '../wallet.js';
import { PARTS, ORDER, CABLES, fromIds, toIds, analyze, costOf, markOf } from '../pcparts.js';
import { tipAt, blink } from '../wow/tip.js';

needCss('css/os16.css');






const ANSWER = { nofp: 'Silence: the case button isn\'t connected.', noatx: 'The board is starving: no 24-pin.', noeps: 'Fans spin, screen\'s black: no 8-pin CPU power.', nopcie: 'The graphics card has no power.', nodisk: 'No drive found: SATA cable forgotten.' };
const LOST = { nofp: 'fp', noatx: 'atx', noeps: 'eps', nopcie: 'pcie', nodisk: 'sata' };
export function assembly({ ids = {}, cables: saved = [], save = () => {}, budget = 0, onBoot = () => {}, onChange = () => {}, onPress = () => {}, onLook = () => {}, quiet = false, extra = [], alive = () => true }) {
  const build = fromIds(ids);
  let cables = new Set(saved);
  let cat = ORDER.find(k => !build[k]) || 'cpu', booting = false, hint = null, lost = '';      
  const award = id => { if (!quiet) unlock(id); }, calls = id => (hint ? hint.cable : lost) === id;

  const tabs = h('div', { class: 'pc-tabs' });
  const list = h('div', { class: 'pc-list' });
  const caseEl = h('div', { class: 'pc-case' });
  const cablesEl = h('div', { class: 'pc-cables' });
  const checks = h('ul', { class: 'pc-checks' });
  const totals = h('div', { class: 'pc-totals' });
  const screen = h('pre', { class: 'pc-screen', 'aria-live': 'polite' }, 'The picture will show up here… if everything is plugged in.');
  const powerBtn = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--sakura)' } }, '⏻ Power on');
  const resetBtn = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--ghost)' } }, '🧹 Tear down');
  const el = h('section', { class: 'asm-wrap' }, h('div', { class: 'pc asm' },
    h('section', { class: 'pc-col asm-parts' }, h('h4', {}, '1. Pick parts'), tabs, list),
    h('section', { class: 'pc-col asm-box' }, h('h4', {}, '2. Case'), caseEl, h('h4', {}, '3. Plug in cables'), cablesEl),
    h('section', { class: 'pc-col asm-run' }, h('h4', {}, '4. Check and power on'), checks, totals, h('div', { class: 'pc-acts' }, powerBtn, resetBtn, ...extra), screen)));

  
  el.peek = () => ({ ids: toIds(build), cables: [...cables], cat, booting, call: CABLES.find(c => calls(c.id))?.id || '' });
  let last = '';                                             
  const step = code => { last = code; el.dispatchEvent(new CustomEvent('asm', { detail: code })); };
  
  const keep = part => { if (part || cables.has(lost)) lost = ''; tipAt(powerBtn, ''); save(toIds(build), [...cables]); onChange(); };

  function renderTabs() {
    tabs.replaceChildren(...ORDER.map(k => h('button', { type: 'button', class: (k === cat ? 'on ' : '') + (build[k] ? 'done' : '') + (hint?.tab === k ? ' tip-blink' : ''), onclick: () => { cat = k; renderTabs(); renderList(); onLook(); } },
      PARTS[k].icon, ' ', PARTS[k].name)));
  }
  function renderList() {
    list.replaceChildren(...PARTS[cat].items.map(it => h('button', { type: 'button', class: 'pc-item' + (build[cat]?.id === it.id ? ' on' : '') + (hint?.item === it.id ? ' tip-blink' : ''),
      onclick: () => { if (booting) return; build[cat] = it; sfx.click(); tone(300, 0.05, { type: 'square', vol: 0.06 }); const next = ORDER.find(k => !build[k]); if (next) cat = next; keep(true); renderAll(); } },
    h('b', {}, it.name), h('small', {}, it.note), h('span', { class: 'pc-price' }, it.price ? money(it.price) : 'free'))));
  }
  function slot(k, cls) {
    const it = build[k];
    return h('div', { class: `pc-slot ${cls} ${it ? 'full' : ''}`, title: it ? it.name : PARTS[k].name },
      h('span', {}, PARTS[k].icon), h('small', {}, it ? it.name : PARTS[k].name));
  }
  function renderCase() {
    const psu = slot('psu', 'psu');
    
    if (!hasPaw('psu')) {
      psu.classList.add('has-cat');
      psu.append(h('button', { class: 'pc-cat', type: 'button', title: 'Somebody\'s asleep in here', 'aria-label': 'A cat is asleep where the PSU goes. Wake him up',
        onclick: () => {
          meow(0.8); findPaw('psu');
          screen.className = 'pc-screen';
          screen.textContent = 'The cat stretched, unimpressed, hopped off the PSU and left.\nHe left a paw print on the case 🐾. The PSU bay is free.';
          renderCase();
        } }, '🐈‍⬛', h('small', {}, 'z-z-z')));
    }
    caseEl.replaceChildren(
      h('div', { class: 'pc-mb' + (build.mb ? ' full' : '') },
        h('small', { class: 'pc-mbname' }, build.mb ? build.mb.name : 'motherboard goes here'),
        slot('cool', 'cool'), slot('cpu', 'cpu'), slot('ram', 'ram'), slot('gpu', 'gpu'), slot('disk', 'disk')),
      psu);
  }
  function renderCables() {
    const { needCables } = analyze(build, cables);
    cablesEl.replaceChildren(...needCables.map(c => h('button', { type: 'button', class: 'pc-cable' + (cables.has(c.id) ? ' on' : '') + (calls(c.id) ? ' tip-blink' : ''),
      onclick: () => { if (booting) return; cables.has(c.id) ? cables.delete(c.id) : cables.add(c.id); tone(cables.has(c.id) ? 700 : 300, 0.06, { type: 'square', vol: 0.05 }); keep(); renderAll(); } },
    cables.has(c.id) ? '🟢 ' : '⚪ ', c.name)));
    if (!needCables.length) cablesEl.textContent = '—';
  }
  function renderChecks() {
    const a = analyze(build, cables);
    const items = [];
    for (const i of a.issues) items.push(h('li', { class: 'bad' }, '❌ ', i.t));
    for (const w of a.warns) items.push(h('li', { class: 'warn' }, '⚠️ ', w));
    if (!a.issues.length) items.push(h('li', { class: 'ok' }, '✅ Parts are compatible'));
    if (a.unplugged.length && !a.issues.some(i => i.code === 'missing')) items.push(h('li', { class: 'warn' }, `🔌 Cables not plugged in: ${a.unplugged.length}. You'll find out at power-on 😏`));
    checks.replaceChildren(...items);
    const price = costOf(build);
    totals.replaceChildren(
      h('div', { class: budget && price > budget ? 'asm-over' : '' }, 'Price: ', h('b', {}, money(price)), budget ? ` of ${money(budget)}` : '', price ? askCalc(ORDER.map(k => build[k]?.price).filter(Boolean).join('+')) : null),
      h('div', {}, 'Power draw: ', h('b', {}, `~${a.draw} W`)),
      h('div', {}, 'IronMark: ', h('b', {}, markOf(build).toLocaleString('en-GB'))));
  }
  function renderAll() { renderTabs(); renderList(); renderCase(); renderCables(); renderChecks(); }

  async function boot() {
    if (booting) return;
    booting = true; powerBtn.disabled = true; lost = ''; last = ''; tipAt(powerBtn, 'Starting…'); onPress(); renderCables();
    const a = analyze(build, cables), b = build;
    const out = (txt) => { screen.textContent += txt + '\n'; screen.scrollTop = screen.scrollHeight; };
    screen.textContent = '';
    screen.className = 'pc-screen';
    const finish = (cls) => {
      const why = last, bad = a.issues.find(i => i.code === (why === 'nodisk' ? 'm2' : why));
      booting = false; powerBtn.disabled = false; if (!alive()) return; step(cls); screen.classList.add(cls);
      lost = cls === 'good' || bad ? '' : LOST[why] || ''; renderCables();
      tipAt(powerBtn, cls === 'good' ? 'It posts!' : bad ? bad.t : `${ANSWER[why] || 'It didn\'t post.'}${lost ? ' The cable\'s blinking.' : ''}`, { kind: cls === 'good' ? 'ok' : 'no' });
      onBoot(cls);
    };
    const wait = async ms => { await sleep(ms); return alive(); };
    sfx.click(); step('press');
    if (a.issues.some(i => i.code === 'missing')) { step('missing'); out('You press the button… but the build isn\'t finished yet.'); out(a.issues[0].t); return finish('dead'); }
    if (!cables.has('fp')) { step('nofp'); out('You press the power button…'); if (!await wait(900)) return finish('dead'); out('…nothing.'); if (!await wait(700)) return finish('dead'); out('The case button isn\'t connected to anything. A classic.'); award('blackscreen'); return finish('dead'); }
    if (a.issues.some(i => i.code === 'psu')) { step('psu'); out('Click!'); tone(90, 0.4, { type: 'sawtooth', vol: 0.12 }); if (!await wait(800)) return finish('dead'); out('Smells burnt. The PSU rode off into the sunset.'); out('Tip: get a PSU with headroom.'); return finish('dead'); }
    if (!cables.has('atx')) { step('noatx'); out('The PSU fan twitched and stopped.'); out('No 24-pin, no start.'); award('blackscreen'); return finish('dead'); }
    out('🌀 The fans spin up…'); step('spin');
    if (!await wait(900)) return finish('dead');
    if (!cables.has('eps')) { step('noeps'); out(''); out('Fans are spinning. RGB is on. The screen… is black.'); if (!await wait(1200)) return finish('black'); out('You forgot the 8-pin CPU power. It happens to the best of us.'); award('blackscreen'); return finish('black'); }
    if (a.issues.some(i => i.code === 'socket')) { step('socket'); out('The CPU wouldn\'t drop into the socket. You pushed, of course… Now the pins are bent.'); return finish('dead'); }
    if (a.issues.some(i => i.code === 'ram')) { step('ram'); out('The RAM sticks wouldn\'t go into the slots. The board beeps:'); for (let i = 0; i < 3; i++) { tone(880, 0.35, { vol: 0.1, at: i * 0.5 }); } if (!await wait(1600)) return finish('dead'); out('beeep… beeep… beeep — no memory'); return finish('dead'); }
    if (a.issues.some(i => i.code === 'video')) { step('video'); out('The system is running, but there\'s no display: nothing to put out a picture with.'); award('blackscreen'); return finish('black'); }
    if (b.gpu?.pins && !cables.has('pcie')) { step('nopcie'); out('The screen lights up with a message:'); out('"Please connect the PCIe power cable(s) for this graphics card". The card is offended.'); return finish('dead'); }
    if (a.issues.some(i => i.code === 'm2')) { out('There\'s nowhere to put the SSD. It\'s lying next to the case.'); }
    sfx.beep(); step('bios');
    out('IronBIOS: POST... OK');
    if (!await wait(500)) return finish('dead');
    out(`CPU: ${b.cpu.name}`); out(`Memory: ${b.ram.name}`); out(`Video: ${b.gpu.id === 'none' ? 'integrated graphics' : b.gpu.name}`);
    if (!await wait(600)) return finish('dead');
    const noDisk = (b.disk.bus === 'SATA' && !cables.has('sata')) || a.issues.some(i => i.code === 'm2');
    if (noDisk) { step('nodisk'); out(''); out('No boot device found. Please insert a floppy.'); out('(the drive isn\'t connected)'); return finish('black'); }
    if (a.issues.some(i => i.code === 'cool')) { out('Loading IronOS...'); if (!await wait(900)) return finish('dead'); step('cool'); out('🔥 CPU temperature: 101 °C!'); out('Emergency shutdown. The cooler clearly can\'t keep up.'); return finish('dead'); }
    out('Loading IronOS...');
    if (!await wait(900)) return finish('dead');
    out(''); out(`🎉 It posts! IronMark: ${markOf(b).toLocaleString('en-GB')}`);
    out(pick(['Server-tan approves.', 'Time to add RGB and brag.', 'There\'s a bolt left over, as there should be.', 'Now the main thing: don\'t update the BIOS.']));
    sfx.achievement();
    award('builder');
    finish('good');
  }
  powerBtn.addEventListener('click', boot);
  resetBtn.addEventListener('click', () => {
    if (booting) return;                                     
    ORDER.forEach(k => delete build[k]); cables = new Set(); cat = 'cpu'; keep(true);
    screen.textContent = 'The case is empty. The bolt stays.'; screen.className = 'pc-screen'; renderAll();
  });
  renderAll();
  return { el, build: () => build, refresh: renderAll, hint(x) { if (JSON.stringify(x) === JSON.stringify(hint)) return; hint = x; blink(powerBtn, !!x?.power); renderTabs(); renderList(); renderCables(); } };
}
