

import { h, store } from '../util.js';
import { sfx } from '../sound.js';
import { money } from '../wallet.js';
import { BUILDS, judge, notesOf, addNotes, draftOf, saveDraft } from '../builds.js';
import { assembly } from './assembly.js';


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
    const hand = h('button', { class: 'btn', type: 'button', disabled: true, title: 'Power on the build first: customers only take what posts', style: { '--c': 'var(--mint)' } }, '📦 Hand it over');
    const d = draftOf(o.id);
    const table = assembly({
      ids: d.ids || {}, cables: Array.isArray(d.cables) ? d.cables : [], budget: o.budget,
      save: (ids, cables) => saveDraft(o.id, { ids, cables }),
      onBoot: res => { good = res === 'good'; hand.disabled = !good; if (good) say('It posts. Now you can hand it over. Or think it over some more.'); },
      onChange: () => { good = false; hand.disabled = true; },
      extra: [hand], alive: () => stage.isConnected,
    });
    hand.addEventListener('click', () => {
      if (!good) return;
      const j = judge(o, table.build());
      if (j.rich) { sfx.error(); return say(`${o.client}: "That's ${money(j.cost)}, and I've got ${money(o.budget)}. That's all there is. I can turn out my pockets if you like."`); }
      if (j.fails.length) {
        const f = j.fails[0];
        sfx.error();
        if (addNotes(o.id, [f.id])) form(o, box);
        return say(`${o.client}: "${f.say}"`);
      }
      saveDraft(o.id, {});
      done({ cost: j.cost, mark: j.mark });
    });
    form(o, box);
    stage.append(h('section', { class: 'asm-order' }, box, table.el));
    say('Build a PC for what the customer needs, power it on and hand it over. The parts come out of their budget.');
    return { refresh: table.refresh };
  };
}


function sceneStand({ stage, say }) {
  const cables = store.get('pcCables', []);
  const table = assembly({
    ids: store.get('pcBuild', {}) || {}, cables: Array.isArray(cables) ? cables : [],
    save: (ids, c) => { store.set('pcBuild', ids); store.set('pcCables', c); },
    alive: () => stage.isConnected,
  });
  stage.append(h('section', { class: 'asm-order', 'data-stand': '' }, table.el));
  say('Your own bench: build whatever you like. Nobody\'s rushing you and nobody\'s paying. Prices are off Palych\'s price list, for reference.');
  return { refresh: table.refresh };
}

export const BUILD_ORDERS = BUILDS.map(o => ({ ...o, help: HELP, scene: sceneBuild(o) }));
export const STAND = { id: 'stand', rank: 'stand', icon: '🔧', av: '🧑‍🔧', client: 'Your own bench', title: 'Your own bench', need: 0,
  quote: 'No customer, no budget, no rush. Build the thing you\'ve always wanted and see if it posts.', help: HELP, scene: sceneStand };
