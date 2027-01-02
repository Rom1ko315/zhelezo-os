

import { h, store } from '../util.js';
import { sfx } from '../sound.js';
import { money } from '../wallet.js';
import { BUILDS, judge, notesOf, addNotes, draftOf, saveDraft } from '../builds.js';
import { assembly } from './assembly.js';
import { tipAt, blink } from '../wow/tip.js';
import { loose } from '../wow/loose.js';


const HELP = 'The CPU and the board have to share a socket. Same goes for RAM type (DDR4 or DDR5): the sticks are keyed differently and won\'t seat in the wrong slot.\n\n'
  + 'An M.2 SSD only goes in a board with an M.2 slot. A SATA drive needs a cable of its own.\n\n'
  + 'A CPU with no integrated graphics needs a graphics card, or the monitor has nothing to show. Even in a server: you install the OS with a monitor attached.\n\n'
  + 'Buy a PSU with headroom: a build that loads it to 80% or more is living on the edge. So is a cooler, if the CPU puts out nearly as much heat as it can handle.\n\n'
  + 'Customers speak in their own words. Sometimes what they meant only comes out once you hand the build over. Their complaints get written on the work order.';

function form(o, box) {
  const notes = notesOf(o.id).map(id => o.rules.find(x => x.id === id)).filter(Boolean);
  box.replaceChildren(
    h('div', { class: 'asm-form-h' }, h('b', {}, '🧾 Work order'), h('span', {}, 'Customer\'s budget: ', h('b', {}, money(o.budget)))),
    notes.length ? h('ul', {}, notes.map(x => h('li', {}, '✎ ', x.t)))
      : h('p', { class: 'muted' }, 'The customer put it in their own words. What they meant will come out when you hand the build over.'));
}

export function sceneBuild(o) {
  return ({ stage, say, done }) => {
    const box = h('div', { class: 'asm-form' });
    let good = false;
    const hand = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--mint)' } }, '📦 Hand it over');
    const d = draftOf(o.id), ready = x => { good = x; hand.classList.toggle('tip-early', !x); };
    ready(false);
    const table = assembly({
      ids: d.ids || {}, cables: Array.isArray(d.cables) ? d.cables : [], budget: o.budget,
      save: (ids, cables) => saveDraft(o.id, { ids, cables }),
      onBoot: res => { ready(res === 'good'); if (good) say('It posts. Now you can hand it over. Or think it over some more.'); },
      onChange: () => ready(false),
      extra: [hand], alive: () => stage.isConnected,
    });
    
    const no = text => { sfx.error(); tipAt(hand, text, { kind: 'no', below: true }); };
    hand.addEventListener('click', () => {
      const p = table.el.peek();
      if (p.booting) return no('Hang on, it\'s still booting.');
      if (!good) return no(Object.keys(p.ids).length < 7 ? 'Too early: parts are still missing.' : 'Power it on first: customers only take what posts.');
      const j = judge(o, table.build());
      if (j.rich) { no(`Too much: ${j.cost}, the customer has ${j.budget}.`); return say(`${o.client}: "That's ${money(j.cost)}, and I've got ${money(o.budget)}. That's all there is. I can turn out my pockets if you like."`); }
      if (j.fails.length) {
        const f = j.fails[0];
        no('Sent back. Reason\'s on the work order.');
        if (addNotes(o.id, [f.id])) form(o, box);
        blink(box, true); setTimeout(() => blink(box, false), 4000);
        return say(`${o.client}: "${f.say}"`);
      }
      done({ cost: j.cost, mark: j.mark, sold: () => saveDraft(o.id, {}, true) });      
    });
    form(o, box);
    stage.append(h('section', { class: 'asm-order' }, box, table.el));
    say('Build a PC for what the customer needs, power it on and hand it over. The parts come out of their budget.');
    return { refresh: table.refresh };
  };
}


function sceneStand({ stage, say }) {
  
  const lies = () => JSON.stringify([store.get('pcBuild', null), store.get('pcCables', null)]), spare = loose.get('pcBuild', 'stand'), mine = spare?.was === lies() ? spare : null;
  if (spare && !mine) loose.drop('pcBuild', 'stand');
  const cables = mine ? mine.cables : store.get('pcCables', []);
  const table = assembly({
    ids: mine ? mine.ids : store.get('pcBuild', {}) || {}, cables: Array.isArray(cables) ? cables : [],
    save: (ids, c) => { const a = store.set('pcBuild', ids), b = store.set('pcCables', c); if (a === false || b === false) loose.keep('pcBuild', 'stand', { ids, cables: c, was: lies() }); else loose.drop('pcBuild', 'stand'); },
    alive: () => stage.isConnected,
  });
  stage.append(h('section', { class: 'asm-order', 'data-stand': '' }, table.el));
  say('Your own bench: build whatever you like. Nobody\'s rushing you and nobody\'s paying. Prices are off Palych\'s price list, for reference.');
  return { refresh: table.refresh };
}

export const BUILD_ORDERS = BUILDS.map(o => ({ ...o, help: HELP, scene: sceneBuild(o) }));
export const STAND = { id: 'stand', rank: 'stand', icon: '🔧', av: '🧑‍🔧', client: 'Your own bench', title: 'Your own bench', need: 0,
  quote: 'No customer, no budget, no rush. Build the thing you\'ve always wanted and see if it posts.', help: HELP, scene: sceneStand };
