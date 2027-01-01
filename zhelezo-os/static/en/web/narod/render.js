

import { TEMPLATES, FACES, FLAGS, unpackBuild, tuneTitle, cleanText } from '../../js/wow/narod-core.js';
import { ORDER, PARTS, partOf, markOf } from '../../js/pcparts.js';
import { toCanvas } from '../auction/brush.js';
import { gif, row, tile, button, buttonText } from './gifs.js';

export function el(tag, cls, ...kids) { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.flat().filter(k => k != null && k !== false && k !== '')); return e; }

export const PAINT = ['#ffffff', '#1b1428', '#6b6385', '#c9c4d8', '#e8445a', '#ff9a3c', '#ffe066', '#6cdc8c', '#1e6b47', '#7bb8ff', '#3b6fd0', '#8f63f0', '#ff7aa8', '#ffc4dc', '#ffe0cc', '#8a5a3c'];
export function drawing(px) {
  const cv = el('canvas', 'hp-draw');
  cv.width = cv.height = 32;
  const c = cv.getContext('2d');
  for (let i = 0; i < 1024; i++) { c.fillStyle = PAINT[parseInt(px[i], 16)]; c.fillRect(i % 32, i >> 5, 1, 1); }
  return cv;
}


const LOOK = {
  space: { side: ['ufo', 'planet'], line: () => el('div', 'hp-line rainbow'), mark: 'star', trail: ['✦', '·', '★'], hi: 'Welcome aboard!', about: 'The captain', build: 'Ship\'s computer', guest: 'Signals from space', foot: 'Distance to nearest website: 4 clicks' },
  fire: { side: ['skull', 'skull'], line: () => row('flame', 2), mark: 'skull', trail: ['🔥', '•', '▲'], hi: 'ENTER IF YOU DARE', about: 'WHO AM I', build: 'THE RIG', guest: 'BURN BOOK', foot: 'Site tested at 99 °C' },
  hamster: { side: ['hamster', 'hamster'], line: () => row('hamster', 2), mark: 'hamster', trail: ['🐾', '🌻', '♥'], hi: 'Hiya!!! It\'s us!', about: 'Who lives here', build: 'Our wheel', guest: 'Guest burrow', foot: 'No hamsters were tired in the making of this site' },
  techno: { side: ['chip', 'led'], line: () => el('div', 'hp-line dash'), mark: 'chip', trail: ['0', '1', '_'], hi: 'CONNECTION ESTABLISHED', about: 'user.txt', build: 'config.sys', guest: 'guest.log', foot: 'End of transmission. CARRIER NOT LOST' },
  build: { side: ['digger', 'digger'], line: () => el('div', 'hp-line stripes'), mark: 'cone', trail: ['▪', '⚒', '•'], hi: 'Under construction! Come in anyway', about: 'The foreman', build: 'Building materials', guest: 'Complaints about the noise', foot: 'Opening soon. Very soon. Honest' },
  glam: { side: ['kitty', 'butterfly'], line: () => el('div', 'hp-line hearts', '♥ ･ﾟ✧ ♥ ･ﾟ✧ ♥ ･ﾟ✧ ♥ ･ﾟ✧ ♥ ･ﾟ✧ ♥ ･ﾟ✧ ♥'), mark: 'heart', trail: ['♥', '✧', '✿'], hi: '~ Welcome to my fairy tale ~', about: '~ All about fabulous me ~', build: '~ My pink computer ~', guest: '~ Kind words ~', foot: 'Made with love and glitter. The glitter does not come off' },
};
export const TEMPLATE_NAMES = { space: 'Space', fire: 'Fire', hamster: 'Hamsters', techno: 'Techno', build: 'Under construction', glam: 'Glam' };



export function renderHome(root, page, opts = {}) {
  const look = TEMPLATES[page.t], L = LOOK[look], offs = [];
  const sec = (title, ...kids) => el('section', 'hp-sec', el('h3', '', gif(L.mark, 1), el('span', '', title)), ...kids);
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  root.className = `hp t-${look}`;
  root.style.setProperty('--tile', tile({ space: 'space', fire: 'fire', hamster: 'hamster', techno: 'techno', build: 'build', glam: 'glam' }[look]));
  root.style.setProperty('--stripes', tile('stripes'));
  const over = { space: 'space2', glam: 'glam2' }[look];
  const sky = over ? el('div', 'hp-sky') : null;
  if (sky) sky.style.backgroundImage = tile(over);

  
  let i = 0;
  const words = page.n.split(' '), name = el('h1', 'hp-name', ...words.map(w => { const box = el('span', 'w', [...w].map(ch => { const s = el('span', '', ch); s.style.setProperty('--i', i++); return s; })); box.setAttribute('aria-hidden', 'true'); return box; }));
  name.setAttribute('aria-label', page.n);
  name.style.setProperty('--fit', (88 / Math.max(8, ...words.map(w => [...w].length))).toFixed(1) + 'cqi');
  const marq = page.w ? el('div', 'hp-marq', el('span', '', page.w)) : null;
  if (marq) marq.firstChild.style.animationDuration = Math.max(9, 7 + page.w.length * 0.16) + 's';

  const face = el('div', 'hp-face', page.p ? drawing(page.p) : el('span', '', opts.face || FACES[page.e]));
  const side = el('aside', 'hp-side', face, el('b', 'hp-nick', page.n), el('div', 'hp-on', 'online now'), gif('mail', 2), el('small', '', 'e-mail me! (the mailbox is a drawing)'));

  const main = el('div', 'hp-main');
  if (page.a) main.append(sec(L.about, el('p', 'hp-text', page.a)));
  if (page.q) main.append(el('blockquote', 'hp-quote', `"${page.q}"`));
  if (page.m) {
    const play = el('button', 'hp-btn', '▶ Play'); play.type = 'button';
    const note = el('small', '', 'Won\'t autoplay: we\'re not animals');
    let on = false;
    const show = v => { on = v; play.textContent = on ? '■ Stop' : '▶ Play'; note.textContent = on ? 'Playing in ChipAmp' : 'Won\'t autoplay: we\'re not animals'; };
    play.addEventListener('click', () => { const r = opts.onPlay?.(on ? null : page.m, show); if (typeof r === 'string') note.textContent = r; });
    main.append(el('section', 'hp-music', gif('led', 2), el('div', '', el('b', '', `♫ ${tuneTitle(page.m)}`), note), play));
  }
  const ids = unpackBuild(page.c);
  if (ids) {
    const b = Object.fromEntries(ORDER.map(k => [k, partOf(k, ids[k])]));
    main.append(sec(L.build, el('table', 'hp-pc', el('tbody', '', ORDER.map(k => el('tr', '', el('td', '', `${PARTS[k].icon} ${PARTS[k].name}`), el('td', '', b[k].name))), el('tr', 'sum', el('td', '', '🦜 Power'), el('td', '', `${markOf(b)} parrotflops`))))));
  }
  if (page.x & FLAGS.guest) {
    const list = el('div', 'hp-guest'), entry = (av, who, text) => el('div', '', el('span', 'av', av), el('p', '', el('b', '', who + ': '), text));
    list.append(...(opts.guest || []).map(g => entry(g.av, g.name, g.text)));
    if (!opts.guest?.length) list.append(el('p', '', 'No entries. Plenty of room for entries.'));
    const inp = el('input', ''), send = el('button', 'hp-btn', 'Sign'), form = el('form', '', inp, send), say = el('small', '', 'Dummy guestbook: only you will see your entry, and only until you reload.');
    inp.maxLength = 120; inp.placeholder = 'Cool site!!!'; inp.setAttribute('aria-label', 'Guestbook entry');
    form.addEventListener('submit', e => {
      e.preventDefault();
      const t = cleanText(inp.value, 120);
      if (!t) return;
      list.append(entry('🙂', 'You', t)); inp.value = '';
      while (list.childElementCount > 9) list.firstChild.remove();
      say.textContent = 'Thanks! Your entry has been sent to the moderator. There is no moderator, so it\'ll just stand here for a while (simulation).';
    });
    main.append(sec(L.guest, list, form, say));
  }

  const foot = el('footer', 'hp-foot');
  if (page.x & FLAGS.hits) {
    const n = Math.max(1, Math.floor(opts.hits || 1)), digits = String(n).padStart(6, '0');
    const c = el('div', 'hp-hits', el('span', '', 'You are visitor no.'), el('span', 'num', [...digits].map(d => el('b', '', d)))); c.setAttribute('aria-label', `Hit counter: ${n}`);
    foot.append(c, el('small', '', opts.hitsNote || 'the counter is fake, but it\'s fast'));
  }
  if (page.b.length) foot.append(el('div', 'hp-88', page.b.map(id => button(id, buttonText(id)))));
  if (opts.ring) foot.append(opts.ring);
  foot.append(el('p', '', L.foot), el('p', 'c', `© ${opts.year || 2003} ${page.n} · best viewed in IronNavigator 1.0 at 800×600`));

  root.replaceChildren(...[sky, el('div', 'hp-in', el('header', 'hp-top', gif(L.side[0], 3), el('div', '', el('p', 'hp-hi', L.hi), name, el('span', 'hp-new', gif('fresh', 1), ' updated yesterday')), (g => { g.classList.add('flip'); return g; })(gif(L.side[1], 3))), marq, L.line(), el('div', 'hp-cols', side, main), L.line(), foot)].filter(Boolean));

  
  if (page.x & FLAGS.trail && !calm) {
    let last = 0, n = 0;
    const box = el('div', 'hp-trail'); box.setAttribute('aria-hidden', 'true');
    root.append(box);
    const move = e => {
      if (e.timeStamp - last < 45 || box.childElementCount > 24) return;
      last = e.timeStamp;
      const r = root.getBoundingClientRect(), z = root.offsetWidth ? r.width / root.offsetWidth : 1, s = el('i', '', L.trail[n++ % L.trail.length]);
      s.style.left = (e.clientX - r.left) / z + 'px'; s.style.top = (e.clientY - r.top) / z + 'px';
      s.addEventListener('animationend', () => s.remove());
      box.append(s);
    };
    root.addEventListener('pointermove', move);
    offs.push(() => root.removeEventListener('pointermove', move));
  }
  return () => offs.forEach(f => f());
}
