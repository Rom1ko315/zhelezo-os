

import { h, reducedMotion } from '../util.js';
import { sfx } from '../sound.js';
import { fill } from '../extra.js';
import { money } from '../wallet.js';
import { judge } from '../builds.js';
import { assembly } from '../apps/assembly.js';
import { UCHPC as O, nextOf } from './uchpc-core.js';
import { tipAt, blink } from './tip.js';

export function sceneUchpc({ stage, say, done, later }) {
  const box = h('div', { class: 'asm-form' }), client = O.who[1];
  const s = { tried: false, good: false, notes: [] };
  let busy = false, told = '', hold = false, turn = 0;               
  const hand = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--mint)' } }, '📦 Hand it over');
  const form = () => fill(box, h('div', { class: 'asm-form-h' }, h('b', {}, '🧾 Work order'), h('span', {}, 'Customer\'s budget: ', h('b', {}, money(O.budget)))),
    s.notes.length ? h('ul', {}, O.rules.filter(r => s.notes.includes(r.id)).map(r => h('li', {}, '✎ ', r.t))) : h('p', { class: 'muted' }, 'Nothing yet. If the customer sends it back, the reason goes here.'));
  const table = assembly({ budget: O.budget, quiet: true, extra: [hand], alive: () => stage.isConnected,
    onPress: () => { busy = true; guide(); },
    onBoot: res => { busy = false; s.tried = true; s.good = res === 'good'; answered = true; guide(); },
    onChange: () => { s.good = false; guide(); }, onLook: () => guide() });

  let answered = false;
  function bring() {
    const el = [...stage.querySelectorAll('.tip-blink')].find(e => e.getBoundingClientRect().height > 3), view = stage.closest('.ws-bench')?.getBoundingClientRect();
    if (!el || !view) return;
    const r = el.getBoundingClientRect(), top = Math.max(view.top, stage.parentNode.querySelector('.ws-say').getBoundingClientRect().top < view.top + 20 ? stage.parentNode.querySelector('.ws-say').getBoundingClientRect().bottom : 0);
    if (r.top < top + 4 || r.bottom > view.bottom - 4) el.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' });
  }
  
  function guide() {
    const { cables, cat } = table.el.peek(), step = busy || hold ? { hint: null, say: '' } : nextOf({ ...s, build: table.build(), cables: new Set(cables), cat });
    hand.classList.toggle('tip-early', !s.good);
    blink(hand, !!step.hint?.give); table.hint(step.hint);
    
    const my = ++turn; later(() => { if (my === turn) bring(); }, answered ? 1900 : 120); answered = false;
    if (!step.say || step.say === told) return;
    told = step.say; say(step.say);
  }
  hand.addEventListener('click', () => {
    const { ids, booting } = table.el.peek();
    if (booting) return tipAt(hand, 'Hang on, it\'s still booting.', { kind: 'no', below: true });
    if (!s.good) { sfx.error(); return tipAt(hand, Object.keys(ids).length < 7 ? 'Too early: parts are still missing.' : 'Power it on first: customers only take what posts.', { kind: 'no', below: true }); }
    const j = judge(O, table.build());
    if (j.rich) { sfx.error(); return tipAt(hand, `Too much: ${j.cost}, the customer has ${O.budget}.`, { kind: 'no', below: true }); }
    if (!j.fails.length) return done({ cost: j.cost, mark: j.mark });
    const f = j.fails[0];
    sfx.error(); s.good = false; s.notes = [...new Set([...s.notes, f.id])];
    form(); blink(box, true); later(() => blink(box, false), 5000);
    tipAt(hand, 'Sent back. The reason\'s on the work order.', { kind: 'no', below: true });
    
    say(`${client}: "${f.say}"`); table.hint(null); blink(hand, false);
    hold = true; bringForm(); later(() => { if (hold) { hold = false; guide(); } }, 5000);
    return undefined;
  });
  
  stage.addEventListener('pointerdown', e => { if (hold && !hand.contains(e.target)) { hold = false; blink(box, false); setTimeout(guide, 0); } }, true);
  
  const bringForm = () => later(() => { if (hold) bring(); }, 1900);
  form();
  stage.append(h('section', { class: 'asm-order' }, box, table.el));
  guide();
  return { refresh: table.refresh };
}
