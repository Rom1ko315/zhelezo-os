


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

const mine = (list = closed()) => [...new Set(list)].filter(id => { const row = id !== 'xself' && rowOf(id); return row && !row.teach; });
const SIZE = { L: 'an evening', M: 'not long', S: 'a minute' };

const END = {
  fixed: ['✅ fixed', '✅', t => `Job "${t}" closed`, 'The customer paid'],
  donor: ['📦 donor shelf', '📦', t => `"${t}": the board goes to the donor shelf`, 'The customer paid for the diagnosis'],
  none: ['☎️ not needed', '☎️', t => `"${t}": no repair needed`, 'The customer paid for the diagnosis'],
  work: ['⏳ in progress', '⏳', t => `"${t}": the repair stays in progress`, 'The customer paid for the diagnosis'],
};
const btn = (label, c, onclick) => h('button', { class: 'btn', type: 'button', style: { '--c': `var(--${c})` }, onclick }, label);


let cases = null, lessons = [], sick = [], asking = null, tries = 0;

const again = n => (n ? `?again=${n}` : '');
function need() {
  if (cases && sick.length) return Promise.resolve();
  const q = again(tries);
  return asking ||= Promise.all([import('./fix-list.js' + q), import('./fix-xray-list.js' + q).catch(e => { console.warn('bench: inspections failed to load', e); return null; })])
    .then(([a, b]) => { cases = a.CASES; lessons = a.LESSONS || []; sick = b?.PATIENTS || []; if (!b) tries++; }).catch(e => { tries++; throw e; }).finally(() => { asking = null; });
}

const rowOf = id => (id === UCHPC.id ? UCHPC : cases?.find(c => c.id === id) || lessons.find(c => c.id === id) || sick.find(p => p.id === id) || null);
const letIn = new Set();                                     


const WARM = 'fix:uch1';
const HARD = ['A', 'S'];


function orderOf(id) {
  const row = id.startsWith('fix:') ? rowOf(id.slice(4)) : null;
  if (!row) return null;
  const visit = sick.includes(row), teach = !!row.teach, from = row.after ? cases.find(c => c.id === row.after) : null, who = clientOf(row, from), free = row.id === 'xself';
  return { id, fix: true, pc: !!row.pc, row, visit, free, teach, rank: row.rank, icon: row.icon, title: row.title, av: who.av, client: who.name, thanks: row.thanks, help: row.help, quote: quoteOf(row, closed(), who.tale),
    pill: teach ? 'Lesson' : free ? 'For our own' : visit ? `Inspection · ${row.rank}` : `Rank ${row.rank}`, lock: () => (visit || teach || letIn.has(row.id) || allOpen() ? null : lockOf(cases, row, mine())), scene: kit => (row.pc ? sceneUchpc(kit) : scene(kit, row, visit)) };
}


function scene(kit, row, visit) {
  const { stage, say, alive } = kit;
  let view = null, n = 0;
  async function go() {
    const q = again(n++);
    fill(stage, h('div', { class: 'fxs-wait' }, h('p', { role: 'status' }, '💻 Getting the laptop off the shelf…')));
    say('One minute: making room on the mat.');
    try {
      const [V, K, C] = await Promise.all([import((visit ? './fix-xray.js' : './fix-view.js') + q), visit ? null : import('./fix-core.js' + q), visit ? null : import(`./fix-${row.id}.js${q}`)]);
      if (!alive()) return;                                  
      const c = visit ? row : { ...row, ...C.default }, t0 = Date.now();
      stage.replaceChildren();
      let paid = null, took = 0;
      const whole = x => ({ ...x, c, fee: K?.fee, took: took ||= Date.now() - t0 });
      const newbie = !visit && !row.teach && HARD.includes(row.rank) && !closed().some(id => cases.some(x => x.id === id));
      view = V.mount({ ...kit, won: x => { paid ||= kit.charge(whole(x)); }, done: x => kit.done({ ...whole(x), paid }) }, c, { newbie, warm: newbie && rowOf('uch1') && !closed().includes('uch1') ? kit.warm : null }) || null;
    } catch (e) {
      console.warn(`bench: laptop "${row.id}" failed to open`, e);
      if (!alive()) return;
      say('The laptop is here, its manual has gone missing.');
      fill(stage, h('div', { class: 'fxs-wait' }, h('p', { role: 'alert' }, 'This repair didn\'t load: the network probably blinked. Nothing is lost.'), btn('↻ Try again', 'mint', go),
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
  const { row, visit, free } = o, r = res.paid || charge(W, o, res);
  if (!r) return W.noCash(o, res);
  const { first, was } = r, now = closed(), end = visit ? null : END[row.end] || END.fixed;
  W.stopScene();
  sfx.achievement();
  if (o.teach) return learned(W, o, r, now);
  if (first) salute(visit ? ['🔍', '✨', '💻', '📄'] : ['💻', '✨', '🔩', '🎉'], 30);
  const next = first && cases.find(c => c.after === row.id), more = first && !allOpen() && cases.some(c => !c.after && lockOf(cases, c, mine(was)) && !lockOf(cases, c, mine(now)));
  const bar = h('div', { class: 'ws-bar' }, btn('📋 Job board', 'mint', W.home), btn(visit ? '↩ X-ray it again' : '↩ Fix it again', 'ghost', () => W.openOrder(o.id))), real = visit ? null : h('div', { class: 'fxs-real' });
  fill(W.bench, h('div', { class: 'ws-done fxs-done' },
    h('div', { class: 'ws-kit' }, visit ? '🔍' : end[1]), h('b', {}, visit ? `Inspection "${o.title}" finished` : end[2](o.title)),
    h('div', { class: 'ws-client' }, h('span', { class: 'ws-av' }, o.av), h('div', { class: 'ws-quote' }, h('b', {}, o.client), h('p', {}, `"${o.thanks}"`))),
    res.text ? h('p', { class: 'ws-why' }, res.text) : null,
    free ? h('p', { class: 'muted' }, 'We don\'t take money from our own.') : W.payLine(r, visit ? 'The customer paid for the inspection' : end[3]),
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
  let on = false, note = '', sad = false, want = '', call = 0;         
  
  const draw = () => {
    if (!W.body.isConnected) return;
    const held = !!document.activeElement?.closest?.('.fxs-tabs') && W.board.contains(document.activeElement);
    W.renderBoard();
    if (held) W.board.querySelector('.fxs-tabs [aria-pressed="true"]')?.focus();
  };
  const load = () => need().then(() => { sad = false; }, e => { sad = true; console.warn('bench: the laptop shelf failed to load', e); });
  function turn(to) {
    want = ''; call++;
    if (on !== to) { on = to; W.board.scrollTop = 0; }
    note = '';
    if (on && !(cases && sick.length)) load().then(draw);
  }
  
  function warm(id) { letIn.add(id.slice(4)); W.openOrder(WARM); W.back = id; }
  
  
  const known = () => store.set('benchTabs', true), fresh = () => !store.get('benchTabs', false) && !W.cur();
  const tab = (to, icon, name, what) => h('button', { class: 'btn fxs-tab' + (on !== to && fresh() ? ' tip-blink' : ''), type: 'button', 'aria-pressed': String(on === to),
    onclick: () => { if (on === to) return; known(); turn(to); draw(); } }, h('span', { class: 'fxs-ico', 'aria-hidden': 'true' }, icon), h('span', {}, h('b', {}, name), h('small', {}, what)));
  const tour = () => (!fresh() ? null : h('div', { class: 'fxs-tour', role: 'note' }, h('i', { 'aria-hidden': 'true' }), h('i', { 'aria-hidden': 'true' }),
    h('p', {}, h('b', {}, 'Two workshops here. '), 'PCs are built and fixed on the left, laptops on the right. Look into both.'), h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => { known(); draw(); } }, 'Got it')));

  function card(row) {
    const o = orderOf('fix:' + row.id), lock = o.lock(), done = closed().includes(row.id), from = lock?.after && cases.find(c => c.id === lock.after);
    const why = from ? `This is part two of a story. Close "${from.title}" first.` : lock ? `Jobs to close on this shelf before you get this laptop: ${lock.n}. So far: ${mine().length}.` : '';
    return h('button', { type: 'button', class: 'ws-order' + (o.id === W.cur() ? ' on' : '') + (done ? ' fixed' : '') + (lock ? ' locked' : ''), onclick: () => { if (lock) return W.say0(why); if (o.id === WARM && W.cur() !== WARM) W.back = ''; W.pick(o.id); } },
      h('span', { class: 'ws-rank r-' + o.rank }, o.teach ? '🎓' : o.free ? '🌸' : o.rank), h('span', { class: 'ws-oi' }, lock ? '🔒' : o.icon),
      h('span', { class: 'ws-ot' }, h('b', {}, lock ? (from ? 'Part two of a story' : 'A tougher laptop') : `"${o.title}"`),
        h('small', {}, lock ? (from ? `unlocks after "${from.title}"` : `jobs to close first: ${lock.n}`) : [o.client, o.free ? 'no charge' : SIZE[row.size]].filter(Boolean).join(' · ')),
        done ? h('span', { class: 'fxs-stamp' }, o.teach ? '✅ passed' : o.visit ? '✅ inspected' : (END[row.end] || END.fixed)[0]) : null));
  }

  
  const school = rows => (rows.length ? [h('div', { class: 'ws-h' }, '🎓 Day One'), h('small', { class: 'muted' }, 'For training. Made-up faults, real techniques.'), rows.map(card)] : null);
  const grown = (rows, real) => real || rows.every(r => closed().includes(r.id));

  
  let roomy = false;
  function stretch() {
    const el = W.win.el, area = el.offsetParent; if (roomy || !area || W.win.maximized || isNarrow()) return; roomy = true;
    if (el.offsetWidth > 945 || el.offsetHeight > 645 || el.offsetWidth < 900) return;
    const w = Math.max(el.offsetWidth, Math.min(1100, area.clientWidth - 24)), t = Math.max(el.offsetHeight, Math.min(840, area.clientHeight - 74));
    Object.assign(el.style, { width: w + 'px', height: t + 'px', left: Math.max(6, Math.min(el.offsetLeft, area.clientWidth - w - 12)) + 'px', top: Math.max(4, Math.min(el.offsetTop, area.clientHeight - t - 68)) + 'px' });
    bus.emit('wm:resize', W.win);
  }

  
  async function enter(id) {
    id = String(id); want = id; const my = ++call;
    if (!W.busy()) { on = true; note = ''; draw(); }
    await load();
    if (my !== call || !W.body.isConnected) return;
    
    if (!cases || (!sick.length && !rowOf(id))) { if (W.busy()) toast({ icon: '💻', title: 'The shelf didn\'t load', text: 'The repair you started is still there. Open the link again a bit later.' }); else { on = true; draw(); } return; }
    const key = 'fix:' + id, o = orderOf(key);
    if (o && W.cur() === key && W.bench.querySelector('.ws-stage')) { want = ''; on = !o.pc; draw(); return; }      
    if (!o) {
      want = '';
      if (W.busy()) toast({ icon: '💻', title: 'This job has moved', text: 'Here\'s the whole shelf: it\'s on the board, under the Laptops tab. The repair you started is still there.', ms: 7000 }); else W.home();
      on = true; note = 'This job has moved. Here\'s the whole shelf.'; W.board.scrollTop = 0; draw();
      return;
    }
    if (W.busy()) {
      const yes = await dialog({ title: 'The bench is busy', icon: '🧰', text: `The link leads to "${o.title}". Opening it now means dropping what you've started: an unfinished repair isn't saved.`, buttons: [{ label: 'I\'ll finish first', value: false }, { label: 'Open the new one', value: true }] });
      if (my !== call || !W.body.isConnected) return;
      want = '';
      if (yes !== true) return;
    }
    letIn.add(id); W.back = '';
    W.openOrder(key);
    const mine = W.board.querySelector('.ws-order.on');      
    if (mine) W.board.scrollTop = Math.max(0, mine.offsetTop - W.board.offsetTop - W.board.clientHeight / 3);
  }
  const retry = () => { const id = want; sad = false; draw(); if (id) enter(id); else load().then(draw); };

  const far = e => { if (!e.key || e.key === 'zos:fixes') draw(); };      
  addEventListener('storage', far);
  return {
    on: () => on, turn, enter, order: id => { const o = orderOf(id); return o && { ...o, scene: kit => { if (id !== WARM) W.back = ''; if (!o.pc) stretch(); return o.scene({ ...kit, warm: () => warm(id), charge: res => { const r = charge(W, o, res); W.settled(o, res, r); return r; } }); } }; },
    
    lesson: (real, top) => (grown([UCHPC], real) === top ? null : school([UCHPC])), finish: (o, res) => finish(W, o, res), cleanup: () => { want = ''; removeEventListener('storage', far); },
    tabs: () => [h('div', { class: 'fxs-top' }, h('div', { class: 'fxs-tabs', role: 'group', 'aria-label': 'What we\'re fixing' }, tab(false, '🖥️', 'PCs', 'builds & repairs'), tab(true, '💻', 'Laptops', 'boards & probes'))), tour()],
    cards: () => [note ? h('p', { class: 'fxs-note', role: 'status' }, note) : null,
      cases && !grown(lessons, mine().length > 0) ? school(lessons) : null,
      h('p', { class: 'ws-foot muted' }, 'The customers are made up. The faults, the readings and the dead ends in Repairs come from the log of a real repair shop. The laptops in Inspections are invented, but they\'re checked the way real ones are.'),
      !cases ? (sad ? h('div', { class: 'fxs-wait' }, h('p', { role: 'alert' }, 'The shelf didn\'t load: the network probably blinked.'), btn('↻ Try again', 'mint', retry)) : h('p', { class: 'muted', role: 'status' }, 'Setting out the laptops…'))
        : [h('div', { class: 'ws-h' }, '🔧 Repairs'), cases.map(card), h('div', { class: 'ws-h ws-h2' }, '🔍 Inspections'), sick.length ? sick.map(card) : h('div', { class: 'fxs-wait' }, h('p', { role: 'alert' }, 'Inspections didn\'t load: the network probably blinked.'), btn('↻ Try again', 'mint', retry)),
          grown(lessons, mine().length > 0) ? school(lessons) : null]],
  };
}
