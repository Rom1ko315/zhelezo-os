


import { h, bus, store, toast, isNarrow } from '../util.js';
import { dialog } from '../wm.js';
import { sfx } from '../sound.js';
import { needCss, fill } from '../extra.js';
import { payFor } from '../wallet.js';
import { salute } from '../os12.js';
import { allOpen } from './pass.js';
import { clientOf, lockOf, quoteOf } from './fix-clients.js';

import { UCHPC } from './uchpc-core.js';
import { sceneUchpc } from './uchpc.js';

const closed = () => { const v = store.get('fixes', []); return Array.isArray(v) ? v.filter(x => typeof x === 'string') : []; };

const worked = () => closed().some(id => !id.startsWith('uch') && id !== 'xself');
const SIZE = { L: 'an evening', M: 'not long', S: 'a minute' };

const END = {
  fixed: ['✅ fixed', '✅', t => `Job "${t}" closed`, 'The customer paid'],
  donor: ['📦 donor shelf', '📦', t => `"${t}": the board goes to the donor shelf`, 'The customer paid for the diagnosis'],
  none: ['☎️ not needed', '☎️', t => `"${t}": no repair needed`, 'The customer paid for the diagnosis'],
  work: ['⏳ in progress', '⏳', t => `"${t}": the repair stays in progress`, 'The customer paid for the diagnosis'],
};

const VISIT = { icon: '🔍', done: t => `Inspection "${t}" finished`, again: '↩ X-ray it again', paid: 'The customer paid for the inspection', stamp: '✅ inspected', party: ['🔍', '✨', '💻', '📄'] };
const progWords = row => ({ icon: row.icon, done: t => `Job "${t}" closed`, again: '↩ Run it again', paid: 'The customer paid', stamp: `✅ ${row.stamp}`, party: [row.icon, '✨', '💾', '🎉'] });
const btn = (label, c, onclick) => h('button', { class: 'btn', type: 'button', style: { '--c': `var(--${c})` }, onclick }, label);


let cases = null, lessons = [], sick = [], progs = [];
const SLOW = 12000;                                          

const again = n => (n ? `?again=${n}` : '');

const LISTS = {
  cases: { what: 'repairs', get: q => import('./fix-list.js' + q), put: m => { cases = m.CASES; lessons = m.LESSONS || []; }, here: () => !!cases },
  sick: { what: 'inspections', get: q => import('./fix-xray-list.js' + q), put: m => { sick = m.PATIENTS || []; }, here: () => sick.length > 0 },
  progs: { what: 'programs', get: q => import('./fix-prog-list.js' + q), put: m => { progs = m.PROGS || []; }, here: () => progs.length > 0 },
};
const all = Object.values(LISTS), whole = () => all.every(l => l.here()), coming = () => all.some(l => l.way);
const heard = new Set(), tell = () => { for (const f of [...heard]) f(); };      
function ask(l) {
  if (l.here() || l.way) return;
  const my = l.way = {}, n = l.n = (l.n ?? -1) + 1, end = e => { clearTimeout(slow); if (l.way === my) l.way = null; if (e) console.warn(`bench: failed to load: ${l.what}`, e); tell(); };
  const slow = setTimeout(() => end('no answer for a while'), SLOW);
  l.get(again(n)).then(m => { if (!l.here()) l.put(m); end(); }, end);
}
const need = () => { for (const l of all) ask(l); };

const seek = id => new Promise(ok => { const look = () => { if (!rowOf(id) && coming()) return; heard.delete(look); ok(); }; heard.add(look); need(); look(); });

const rowOf = id => (id === UCHPC.id ? UCHPC : cases?.find(c => c.id === id) || lessons.find(c => c.id === id) || sick.find(p => p.id === id) || progs.find(p => p.id === id) || null);
const letIn = new Set();                                     


const WARM = 'fix:uch1';
const HARD = ['A', 'S'];


function orderOf(id) {
  const row = id.startsWith('fix:') ? rowOf(id.slice(4)) : null;
  if (!row) return null;
  
  const prog = progs.includes(row), visit = prog || sick.includes(row), teach = !!row.teach, from = row.after ? cases?.find(c => c.id === row.after) : null, who = clientOf(row, from), free = row.id === 'xself';
  return { id, fix: true, pc: !!row.pc, row, visit, prog, words: prog ? progWords(row) : visit ? VISIT : null, free, teach, rank: row.rank, icon: row.icon, title: row.title, av: who.av, client: who.name, thanks: row.thanks, help: row.help, quote: quoteOf(row, closed(), who.tale),
    pill: teach ? 'Lesson' : free ? 'For our own' : prog ? `Program · ${row.rank}` : visit ? `Inspection · ${row.rank}` : `Rank ${row.rank}`, lock: () => (visit || teach || letIn.has(row.id) || allOpen() ? null : lockOf(cases, row, closed())), scene: kit => (row.pc ? sceneUchpc(kit) : scene(kit, row, visit, prog)) };
}


function scene(kit, row, visit, prog) {
  const { stage, say, alive } = kit;
  let view = null, n = 0;
  async function go() {
    const q = again(n++);
    fill(stage, h('div', { class: 'fxs-wait' }, h('p', { role: 'status' }, '💻 Getting the laptop off the shelf…')));
    say('One minute: making room on the mat.');
    try {
      const [V, K, C] = await Promise.all([import((prog ? `./fix-prog-${row.id}.js` : visit ? './fix-xray.js' : './fix-view.js') + q), visit ? null : import('./fix-core.js' + q), visit ? null : import(`./fix-${row.id}.js${q}`)]);
      if (!alive()) return;                                  
      const c = visit ? row : { ...row, ...C.default }, t0 = Date.now();
      stage.replaceChildren();
      let paid = null, took = 0;                               
      const full = x => ({ ...x, c, fee: K?.fee, took: took ||= Date.now() - t0 });
      const newbie = !visit && !row.teach && HARD.includes(row.rank) && !closed().some(id => cases.some(x => x.id === id));
      view = V.mount({ ...kit, won: x => !!(paid ||= kit.charge(full(x))), done: x => kit.done({ ...full(x), paid }) }, c, { newbie, warm: newbie && rowOf('uch1') && !closed().includes('uch1') ? kit.warm : null }) || null;
    } catch (e) {
      console.warn(`bench: laptop "${row.id}" failed to open`, e);
      if (!alive()) return;
      say('The laptop is here, its manual has gone missing.');
      fill(stage, h('div', { class: 'fxs-wait' }, h('p', { role: 'alert' }, prog ? 'The program didn\'t load: the network probably blinked. Nothing is lost.' : 'This repair didn\'t load: the network probably blinked. Nothing is lost.'), btn('↻ Try again', 'mint', go),
        n > 1 ? h('small', {}, 'Still nothing? Reload the page: your check marks and washers live in the browser and aren\'t going anywhere.') : null));
    }
  }
  kit.off(() => { try { view?.cleanup?.(); } catch (e) { console.warn('bench: the scene failed to clean up', e); } });
  go();
  return { refresh: () => view?.refresh?.() };
}



async function newTalk(was, now) {
  try {
    const { LAPTOP_TALK } = await import('../../web/forum/laptops.js'), on = (t, list) => { try { return !!t.when({ fix: id => list.includes(id) }); } catch { return false; } };
    return LAPTOP_TALK.some(t => on(t, now) && !on(t, was));
  } catch { return false; }
}

function realCard(box, res, first) {
  let n = 0;
  const go = () => import('./fix-card.js' + again(n++)).then(m => box.replaceChildren(m.card(res.c, res.state, { first, took: res.took })))
    .catch(e => { console.warn('bench: the card failed to open', e); fill(box, h('p', { class: 'muted' }, 'The back of the work order didn\'t load: it has the real record of this repair.'), h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--sky)' }, onclick: go }, '↻ Try again')); });
  go();
}


function charge(W, o, res) {
  const { row, visit, free } = o, was = closed();
  const r = free ? { first: false, sum: 0 } : W.cash('fixes', row.id, first => (visit || o.teach ? payFor(row.rank, first) : res.fee(res.c, res.state, payFor(row.rank, first))));
  if (r?.first) bus.emit('fixes', closed());
  return r && { ...r, was };
}
function finish(W, o, res) {
  const { row, visit, free, words } = o, r = res.paid || charge(W, o, res);
  if (!r) return W.noCash(o, res);
  const { first, was } = r, now = closed(), end = visit ? null : END[row.end] || END.fixed;
  W.stopScene();
  sfx.achievement();
  if (o.teach) return learned(W, o, r, now);
  if (first) salute(visit ? words.party : ['💻', '✨', '🔩', '🎉'], 30);
  const next = first && cases?.find(c => c.after === row.id), more = first && !allOpen() && !!cases?.some(c => !c.after && lockOf(cases, c, was) && !lockOf(cases, c, now));
  const bar = h('div', { class: 'ws-bar' }, btn('📋 Job board', 'mint', W.home), btn(visit ? words.again : '↩ Fix it again', 'ghost', () => W.openOrder(o.id))), real = visit ? null : h('div', { class: 'fxs-real' });
  fill(W.bench, h('div', { class: 'ws-done fxs-done' },
    h('div', { class: 'ws-kit' }, visit ? words.icon : end[1]), h('b', {}, visit ? words.done(o.title) : end[2](o.title)),
    h('div', { class: 'ws-client' }, h('span', { class: 'ws-av' }, o.av), h('div', { class: 'ws-quote' }, h('b', {}, o.client), h('p', {}, `"${o.thanks}"`))),
    res.text ? h('p', { class: 'ws-why' }, res.text) : null,
    free ? h('p', { class: 'muted' }, 'We don\'t take money from our own.') : W.payLine(r, visit ? words.paid : end[3]),
    !visit && first && !res.state.shown ? h('p', { class: 'muted' }, 'Not one "Show me": the extra quarter is already included.') : null,
    first && !visit ? h('p', { class: 'ws-up' }, `Stamp on the work order: ${end[0]}.`, more ? ' Tougher laptops have arrived on the shelf.' : '') : !first && !free ? h('p', { class: 'muted' }, 'Repeat job. The shelf is already marked.') : first && more ? h('p', { class: 'ws-up' }, 'Tougher laptops have arrived on the shelf.') : null,
    next ? h('p', { class: 'ws-up' }, `This story has a sequel: "${next.title}". It's already on the shelf.`) : null,
    bar, real));
  if (real) realCard(real, res, first);
  settle(W, row, first, was, now, bar);
}

function settle(W, row, first, was, now, bar) {
  if (first) newTalk(was, now).then(yes => { if (!yes || !closed().includes(row.id)) return; bus.emit('fixtalk', row.id); bar.append(W.forumBtn()); });
  W.renderBoard();
  const head = W.bench.querySelector('.fxs-done'); if (head && document.activeElement === document.body) { head.tabIndex = -1; head.focus({ preventScroll: true }); }
}

function learned(W, o, r, now) {
  const { row } = o, { first, was } = r, home = row.id === 'uch1' && W.back ? orderOf(W.back) : null, next = o.pc ? null : lessons.find(x => !now.includes(x.id)), real = cases?.[0];
  if (first) salute(['🎓', '✨', '🔩', '🎉'], 26);
  const go = home ? btn(`↩ Back to "${home.title}"`, 'mint', () => W.openOrder(home.id)) : o.pc ? btn('📦 First build', 'mint', () => W.openOrder('b-school'))
    : next ? btn(`🎓 Next lesson: "${next.title}"`, 'mint', () => W.openOrder('fix:' + next.id)) : real ? btn('🔧 To a real repair', 'mint', () => W.openOrder('fix:' + real.id)) : null;
  const bar = h('div', { class: 'ws-bar' }, go, btn('📋 Job board', 'ghost', W.home), btn('↩ Again', 'ghost', () => W.openOrder(o.id)));
  fill(W.bench, h('div', { class: 'ws-done fxs-done' },
    h('div', { class: 'ws-kit' }, '🎓'), h('b', {}, `Lesson "${o.title}" passed`),
    h('div', { class: 'ws-client' }, h('span', { class: 'ws-av' }, o.av), h('div', { class: 'ws-quote' }, h('b', {}, o.client), h('p', {}, `"${o.thanks}"`))),
    W.payLine(r),
    h('div', { class: 'fxs-learn' }, h('b', {}, 'What you can do now'), h('ul', {}, row.learn.map(t => h('li', {}, t)))),
    bar));
  settle(W, row, first, was, now, bar);
}



export function laptopShelf(W) {
  needCss('css/wow-shelf.css'); needCss('css/wow-tip.css');
  let on = false, note = '', want = '', call = 0, seeking = false;      
  
  const draw = () => {
    if (!W.body.isConnected) return;
    const held = !!document.activeElement?.closest?.('.fxs-tabs') && W.board.contains(document.activeElement);
    W.renderBoard();
    if (held) W.board.querySelector('.fxs-tabs [aria-pressed="true"]')?.focus();
  };
  
  const news = () => { if (want && !seeking && rowOf(want)) enter(want); else if (on) draw(); };
  heard.add(news);
  function turn(to) {
    want = ''; call++;
    if (on !== to) { on = to; W.board.scrollTop = 0; }
    note = '';
    if (on) need();
  }
  
  function warm(id) { letIn.add(id.slice(4)); W.openOrder(WARM); W.back = id; }
  
  
  const known = () => store.set('benchTabs', true), fresh = () => !store.get('benchTabs', false) && !W.cur();
  const tab = (to, icon, name, what) => h('button', { class: 'btn fxs-tab' + (on !== to && fresh() ? ' tip-blink' : ''), type: 'button', 'aria-pressed': String(on === to),
    onclick: () => { if (on === to) return; known(); turn(to); draw(); } }, h('span', { class: 'fxs-ico', 'aria-hidden': 'true' }, icon), h('span', {}, h('b', {}, name), h('small', {}, what)));
  const tour = () => (!fresh() ? null : h('div', { class: 'fxs-tour', role: 'note' }, h('i', { 'aria-hidden': 'true' }), h('i', { 'aria-hidden': 'true' }),
    h('p', {}, h('b', {}, 'Two workshops here. '), 'PCs are built and fixed on the left, laptops on the right. Look into both.'), h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => { known(); draw(); } }, 'Got it')));

  function card(row) {
    const o = orderOf('fix:' + row.id), lock = o.lock(), done = closed().includes(row.id), from = lock?.after && cases.find(c => c.id === lock.after);
    const why = from ? `This is part two of a story. Close "${from.title}" first.` : lock ? `Jobs to close on this shelf before you get this laptop: ${lock.n}. So far: ${lock.count ?? 0}.` : '';
    return h('button', { type: 'button', class: 'ws-order' + (o.id === W.cur() ? ' on' : '') + (done ? ' fixed' : '') + (lock ? ' locked' : ''), onclick: () => { if (lock) return W.say0(why); if (o.id === WARM && W.cur() !== WARM) W.back = ''; W.pick(o.id); } },
      h('span', { class: 'ws-rank r-' + o.rank }, o.teach ? '🎓' : o.free ? '🌸' : o.rank), h('span', { class: 'ws-oi' }, lock ? '🔒' : o.icon),
      h('span', { class: 'ws-ot' }, h('b', {}, lock ? (from ? 'Part two of a story' : 'A tougher laptop') : `"${o.title}"`),
        h('small', {}, lock ? (from ? `unlocks after "${from.title}"` : `jobs to close first: ${lock.n}`) : [o.client, o.free ? 'no charge' : SIZE[row.size]].filter(Boolean).join(' · ')),
        done ? h('span', { class: 'fxs-stamp' }, o.teach ? '✅ passed' : o.visit ? o.words.stamp : (END[row.end] || END.fixed)[0]) : null));
  }

  
  const part = (l, rows, sorry) => (l.here() ? rows.map(card) : l.way ? h('p', { class: 'muted', role: 'status' }, 'Setting out the laptops…') : h('div', { class: 'fxs-wait' }, h('p', { role: 'alert' }, sorry), btn('↻ Try again', 'mint', retry)));

  
  const school = rows => (rows.length ? [h('div', { class: 'ws-h' }, '🎓 Day One'), h('small', { class: 'muted' }, 'For training. Made-up faults, real techniques.'), rows.map(card)] : null);
  const grown = (rows, real) => real || rows.every(r => closed().includes(r.id));

  
  
  let roomy = false;
  const spot = () => { const s = W.win.el?.style; return s && [s.left, s.top, s.width, s.height].join(); }, born = spot();
  function stretch() {
    const el = W.win.el, area = el.offsetParent; if (roomy || !area || W.win.maximized || isNarrow()) return; roomy = true;
    if (spot() !== born || el.offsetWidth > 945 || el.offsetHeight > 645 || el.offsetWidth < 900) return;
    const w = Math.max(el.offsetWidth, Math.min(1100, area.clientWidth - 24)), t = Math.max(el.offsetHeight, Math.min(840, area.clientHeight - 8));
    Object.assign(el.style, { width: w + 'px', height: t + 'px', left: Math.max(6, Math.min(el.offsetLeft, area.clientWidth - w - 12)) + 'px', top: Math.max(4, Math.min(el.offsetTop, area.clientHeight - t - 4)) + 'px' });
    bus.emit('wm:resize', W.win);
  }

  
  async function enter(id) {
    id = String(id); want = id; const my = ++call; need();
    if (!W.busy()) { on = true; note = ''; draw(); }
    seeking = true; await seek(id);
    if (my !== call || !W.body.isConnected) return;
    seeking = false;
    
    if (!whole() && !rowOf(id)) { if (W.busy()) toast({ icon: '💻', title: 'The shelf didn\'t load', text: 'The repair you started is still there. Open the link again a bit later.' }); else { on = true; draw(); } return; }
    want = '';                                               
    const key = 'fix:' + id, o = orderOf(key);
    if (o && W.cur() === key && W.bench.querySelector('.ws-stage')) { on = !o.pc; draw(); return; }      
    if (!o) {
      if (W.busy()) toast({ icon: '💻', title: 'This job has moved', text: 'Here\'s the whole shelf: it\'s on the board, under the Laptops tab. The repair you started is still there.', ms: 7000 }); else W.home();
      on = true; note = 'This job has moved. Here\'s the whole shelf.'; W.board.scrollTop = 0; draw();
      return;
    }
    if (W.busy()) {
      const yes = await dialog({ title: 'The bench is busy', icon: '🧰', text: `The link leads to "${o.title}". Opening it now means dropping what you've started: an unfinished repair isn't saved.`, buttons: [{ label: 'I\'ll finish first', value: false }, { label: 'Open the new one', value: true }] });
      if (my !== call || !W.body.isConnected) return;
      if (yes !== true) return;
    }
    letIn.add(id); W.back = '';
    W.openOrder(key);
    const mine = W.board.querySelector('.ws-order.on');      
    if (mine) W.board.scrollTop = Math.max(0, mine.offsetTop - W.board.offsetTop - W.board.clientHeight / 3);
  }
  const retry = () => { const id = want; need(); draw(); if (id) enter(id); };

  const far = e => { if (!e.key || e.key === 'zos:fixes') draw(); };      
  addEventListener('storage', far);
  return {
    on: () => on, turn, enter, order: id => { const o = orderOf(id); return o && { ...o, scene: kit => { if (id !== WARM) W.back = ''; if (!o.pc) stretch(); return o.scene({ ...kit, warm: () => warm(id), charge: res => { const r = charge(W, o, res); W.settled(o, res, r); return r; } }); } }; },
    
    lesson: (real, top) => (grown([UCHPC], real) === top ? null : school([UCHPC])), finish: (o, res) => finish(W, o, res), cleanup: () => { want = ''; heard.delete(news); removeEventListener('storage', far); },
    tabs: () => [h('div', { class: 'fxs-top' }, h('div', { class: 'fxs-tabs', role: 'group', 'aria-label': 'What we\'re fixing' }, tab(false, '🖥️', 'PCs', 'builds & repairs'), tab(true, '💻', 'Laptops', 'boards & probes'))), tour()],
    cards: () => [note ? h('p', { class: 'fxs-note', role: 'status' }, note) : null,
      cases && !grown(lessons, worked()) ? school(lessons) : null,
      h('p', { class: 'ws-foot muted' }, 'The customers are made up. The faults, the readings and the dead ends in Repairs come from the log of a real repair shop. The laptops in Inspections are invented, but they\'re checked the way real ones are. The Programs exist in real life too, these are imitations.'),
      
      all.every(l => l.way && !l.here()) ? h('p', { class: 'muted', role: 'status' }, 'Setting out the laptops…') : [
        h('div', { class: 'ws-h' }, '🔧 Repairs'), part(LISTS.cases, cases, 'The shelf didn\'t load: the network probably blinked.'),
        h('div', { class: 'ws-h ws-h2' }, '🔍 Inspections'), part(LISTS.sick, sick, 'Inspections didn\'t load: the network probably blinked.'),
        h('div', { class: 'ws-h ws-h2' }, '💾 Programs'), part(LISTS.progs, progs, 'The programs didn\'t load: the network probably blinked.'),
        cases && grown(lessons, worked()) ? school(lessons) : null]],
  };
}
