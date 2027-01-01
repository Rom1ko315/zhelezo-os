





import * as N from '../../js/wow/narod-core.js';
import { makeShareUrl } from '../../js/wow/kit-core.js';
import { cleanShelf } from '../../js/wow/track-core.js';
import { partOf, ORDER } from '../../js/pcparts.js';
import { renderHome, drawing, el, TEMPLATE_NAMES } from './render.js';
import { gif, row, tile, button, buttonText } from './gifs.js';
import { PEOPLE, GUESTBOOK } from './people.js';
import { USERS } from '../forum/threads.js';
import { enNick } from '../../js/l10n.js';
import '../../js/world-boot.js';

const app = document.getElementById('app');
const read = (k, d) => { try { const v = localStorage.getItem('zos:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const write = (k, v) => globalThis.zosWorld.set(k, v);          
const mine = () => N.loadPage(read('narod', null));
const nick = () => N.cleanNick(enNick(read('nick', '')));
const plural = (n, f) => { const a = Math.abs(n) % 100, b = a % 10; return Math.abs(n) === 1 ? f[0] : f[2]; };
const num = s => { let a = 7; for (const c of s) a = (a * 31 + c.codePointAt(0)) % 1e9; return a; };
const inside = (() => { try { return parent !== window; } catch { return false; } })();
const ask = m => { if (inside) parent.postMessage(m, location.origin); };

const at = (path, title) => { document.title = title; ask({ zos: 'narod-at', path: path ? '/' + path : '' }); };

const link = (label, href, cls = '') => { const a = el('a', cls, label); a.href = href; return a; };
const hrefOf = n => { const s = N.slugOf(n); return `index.html?go=${num(s.toLowerCase())}#${encodeURIComponent(s)}`; };
const btn = (label, cls, fn) => { const b = el('button', 'n-btn ' + cls, label); b.type = 'button'; b.addEventListener('click', fn); return b; };
const faceOf = p => (p.p ? drawing(p.p) : el('span', '', N.FACES[p.e]));


let onPlay = null;
function play(m, show) {
  if (!inside) return 'The music plays in ChipAmp. Open this page in IronNavigator.';
  onPlay = show;
  ask(m ? { zos: 'narod-play', m } : { zos: 'narod-stop' });
}
addEventListener('message', e => { if (inside && e.source === parent && e.origin === location.origin && e.data?.zos === 'narod-play') onPlay?.(e.data.on === true); });


function ring(id) {
  const all = [...PEOPLE.map(p => p.page.n), ...(mine() ? [mine().n] : [])], i = id ? PEOPLE.findIndex(p => p.id === id) : all.length - 1;
  const other = all.filter((_, k) => k !== i), step = d => all[(i + d + all.length) % all.length];
  return el('div', 'hp-ring', link('◄ prev', hrefOf(step(-1))), el('b', '', '⛓ Ironheads Webring'), link('random', hrefOf(other[Math.floor(Math.random() * other.length)])), link('next ►', hrefOf(step(1))));
}
const book = list => list.map(([who, text]) => ({ av: USERS[who][0], name: USERS[who][1], text }));
function bookFor(name) {
  const list = [...GUESTBOOK], out = [];
  for (let h = num('book' + name), i = 0; i < 3; i++) { out.push(list.splice(h % list.length, 1)[0]); h = Math.floor(h / 7) + 13 * (i + 1); }
  return book(out);
}
function show(bar, page, opts) {
  const root = el('div', '');
  app.className = 'full';
  app.replaceChildren(bar, root);
  renderHome(root, page, { onPlay: play, ...opts });
}
const homeLink = () => link('🏡 Homepages.iron', 'index.html', 'logo');


function person(p) {
  at(N.slugOf(p.page.n), `${p.page.n}'s Homepage`);
  show(el('div', 'n-bar', homeLink(), el('span', 'sp', 'free web hosting, 10 MB per soul'), link('Get your own!', 'index.html?edit', 'n-btn go')), N.cleanPage(p.page),
    { face: p.face, hits: p.hits, guest: book(p.guest), year: p.since, ring: ring(p.id) });
}
function own(page) {
  const hits = Math.min(999999, Math.max(0, Math.floor(+read('narodHits', 0) || 0)) + 1);
  write('narodHits', hits);
  at(N.slugOf(page.n), `${page.n}'s Homepage`);
  const box = el('div', 'n-share'); box.hidden = true;
  show(el('div', 'n-owner', el('div', 'n-bar', homeLink(), el('span', 'sp', 'this is your page'), link('✏️ Edit', 'index.html?edit', 'n-btn'), btn('🔗 Link for a friend', 'go', () => { box.hidden = !box.hidden; if (!box.hidden) share(box, page); })), box), page,
    { hits, hitsNote: hits > 1 ? `${hits} of them were you. At least it's honest` : 'the first visitor is you. Congratulations!', guest: bookFor(page.n), ring: ring(null) });
}
async function friend(payload) {
  let page;
  try { page = await N.unpackPage(payload); } catch (e) { console.info('homepages: page did not open', e); return lost('This page got crumpled on the way', 'The link is incomplete or damaged. It happens when one gets wrapped across lines. Ask for it again.'); }
  at(N.slugOf(page.n), `${page.n}'s Homepage`);
  show(el('div', 'n-bar', homeLink(), el('span', 'sp', 'a friend\'s page: it came inside the link, it\'s not on any server'), link('Get your own!', 'index.html?edit', 'n-btn go')), page,
    { hits: 1 + num(payload) % 900, guest: bookFor(page.n), ring: ring(null) });
}
function lost(title, text, slug = '') {
  at(slug, title);
  app.className = '';
  app.replaceChildren(el('div', 'n-wrap', head(), el('div', 'n-lost', gif('digger', 4), el('h2', '', title), el('p', '', text), el('div', 'n-row', link(slug ? 'Claim it and build!' : 'Build your own', 'index.html?edit', 'n-btn go'), link('To the directory', 'index.html', 'n-btn')))));
}
function byNick(slug) {
  const same = n => N.slugOf(n).toLowerCase() === slug.toLowerCase(), me = mine();
  if (me && same(me.n)) return own(me);
  const p = PEOPLE.find(x => same(x.page.n));
  if (p) return person(p);
  lost('Nobody lives here', `homepages.iron/${slug.slice(0, 41)} is empty: just the wind and a "vacant" sign.`, slug);
}


async function share(box, page) {
  const out = el('input', ''), say = el('small', ''), keep = el('input', '');
  out.readOnly = true; out.setAttribute('aria-label', 'Link to the page'); out.addEventListener('focus', () => out.select());
  keep.type = 'checkbox'; keep.checked = true;
  
  let round = 0;
  const make = async () => {
    const my = ++round;
    out.value = ''; copy.disabled = true;
    try {
      const url = makeShareUrl(new URL('../../', location.href).href, 'page', await N.packPage(page, keep.checked));
      if (my !== round) return;
      out.value = url; copy.disabled = false;
      say.textContent = `${url.length} ${plural(url.length, ['character', 'characters', 'characters'])}. The whole page is inside the link: it never touches a server.`;
    } catch (e) { console.warn('homepages: link', e); if (my === round) say.textContent = 'The page wouldn\'t pack. Try shortening the texts.'; }
  };
  const copy = btn('📋 Copy', 'go', async () => {
    const my = round;
    let ok = false;
    try { await navigator.clipboard.writeText(out.value); ok = true; } catch { if (my !== round) return; out.focus(); out.select(); try { ok = document.execCommand('copy'); } catch {  } }
    if (my !== round) return;
    say.textContent = ok ? 'Copied! Send it to a friend, and the page will open in their Navigator.' : 'The browser wouldn\'t let us copy. The link is selected, press Ctrl+C.';
  });
  box.replaceChildren(el('div', 'n-row', out, copy), el('div', 'n-row', say, page.p ? el('label', '', keep, ' include the drawing') : ''));
  keep.addEventListener('change', make);
  await make();
}


function head() {
  return el('header', 'n-head', gif('globe', 3), el('div', '', el('h1', '', link('Homepages.iron', 'index.html')), el('p', '', 'Homepages for everybody. Free, forever, 10 whole megabytes!')), gif('mail', 2));
}
function card(page, face, line, label) {
  const a = link('', hrefOf(page.n), `n-card t-${N.TEMPLATES[page.t]}`);
  a.style.setProperty('--tile', tile(N.TEMPLATES[page.t])); a.style.setProperty('--stripes', tile('stripes'));
  a.append(el('span', 'f', face), el('span', 'b', el('b', '', page.n), el('small', '', line)), label ? el('i', 'mine', label) : '');
  return a;
}
function portal() {
  at('', 'Homepages.iron — free homepages');
  const me = mine();
  app.className = '';
  app.replaceChildren(el('div', 'n-wrap', head(),
    el('div', 'n-hero', gif('hamster', 4), el('div', '', el('h2', '', me ? `Welcome back, ${me.n}!` : 'Your own website in one minute'), el('p', '', me ? 'Your page is still here and the hamsters are fed. Repaint it or show it to your friends.' : 'A template, a few words about yourself, hamsters to taste. No HTML knowledge required: nobody here has any.'),
      el('div', 'n-row', me ? [link('🏠 My page', hrefOf(me.n), 'n-btn go'), link('✏️ Edit', 'index.html?edit', 'n-btn')] : link('🚧 Build it!', 'index.html?edit', 'n-btn go big'))), gif('digger', 3)),
    el('h2', 'n-h', 'Directory'), el('p', 'n-sub', 'Reviewed by the moderator. The moderator wept and asked for more.'),
    el('div', 'n-cards', me ? card(me, faceOf(me), me.q || 'hey, that\'s you!', 'yours') : '', PEOPLE.map(p => card(p.page, p.face, p.line))),
    el('footer', 'n-foot', row('hamster', 2), el('p', '', 'Simulation: there is no hosting. Pages live in your browser and in links. The residents of the directory were made up on the forum.'), el('div', 'hp-88', ['best', 'res', 'modem', 'html'].map(id => button(id, buttonText(id)))))));
}


function editor() {
  at('', 'Homepages.iron — page builder');
  const saved = mine();
  let page = saved || N.idea(Math.random, nick()), off = () => {}, timer = 0, dirty = false, text = JSON.stringify(read('narod', null));
  const preview = el('div', ''), meter = el('p', 'n-meter'), say = el('small', 'n-say'), form = el('div', 'n-form');
  say.setAttribute('role', 'status');
  const save = () => {
    clearTimeout(timer); timer = 0;
    page = N.cleanPage(page);
    const ok = write('narod', page);
    if (ok) { dirty = false; text = JSON.stringify(page); say.textContent = 'Saved in your browser.'; } else say.textContent = 'Not saved: the browser is out of space. For now the page exists only on this screen.';
    return ok;
  };
  let round = 0;
  const weigh = async () => {
    const my = ++round;
    try {
      const n = makeShareUrl(new URL('../../', location.href).href, 'page', await N.packPage(page, false)).length;
      if (my !== round) return;
      meter.textContent = `Link: ${n} of ${N.LINK_MAX} characters${page.p ? ' (drawing not counted)' : ''}`;
      meter.classList.toggle('bad', n > N.LINK_MAX);
      if (n > N.LINK_MAX) meter.textContent += '. A bit long: a messenger may cut it off, so trim something';
    } catch (e) { console.warn('homepages: link size', e); }
  };
  const draw = () => { off(); off = renderHome(preview, N.cleanPage(page), { hits: 1, guest: bookFor(N.cleanNick(page.n)), onPlay: play }); };
  const changed = () => { dirty = true; draw(); clearTimeout(timer); timer = setTimeout(() => { save(); weigh(); }, 500); };
  const group = (title, ...kids) => el('fieldset', '', el('legend', '', title), ...kids);
  const field = (label, key, area) => {
    const i = el(area ? 'textarea' : 'input', ''), left = el('small', '');
    i.maxLength = N.SIZE[key]; i.value = page[key]; if (area) i.rows = 5;
    const count = () => { left.textContent = `${i.value.length}/${N.SIZE[key]}`; };
    i.addEventListener('input', () => { page = { ...page, [key]: i.value }; count(); changed(); });
    count();
    return el('label', 'n-field', el('span', '', label, left), i);
  };
  const press = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); };
  const choice = (cls, items, isOn, pickIt) => {
    const box = el('div', cls), list = items.map(([v, label, inner]) => { const b = el('button', '', inner); b.type = 'button'; b.title = label; b.setAttribute('aria-label', label); b.addEventListener('click', () => { pickIt(v); sync(); changed(); }); return [v, b]; });
    const sync = () => list.forEach(([v, b]) => press(b, isOn(v)));
    sync(); box.append(...list.map(x => x[1]));
    return box;
  };

  function build() {
    const draft = read('paintDraft', ''), art = N.isPixels(draft) ? draft : null;
    const faces = [...N.FACES.map((f, i) => [i, `Face ${f}`, f]), ...(page.p ? [['p', 'Drawing on the page', drawing(page.p)]] : []), ...(art && art !== page.p ? [['new', 'My drawing from IronPaint', drawing(art)]] : [])];
    const pc = el('p', 'n-pc'), showPc = () => { const ids = N.unpackBuild(page.c); pc.textContent = ids ? ORDER.map(k => partOf(k, ids[k]).name).join(' · ') : 'No build on this page.'; };
    const setPc = (ids, no) => { const c = N.packBuild(ids); if (!c) { pc.textContent = no; return; } page = { ...page, c }; showPc(); changed(); };
    showPc();
    const tapes = cleanShelf(read('studioTracks', [])), tune = el('select', ''), opt = (v, t) => { const o = el('option', '', t); o.value = v; return o; };
    tune.setAttribute('aria-label', 'Music');
    const same = page.m?.b ? tapes.findIndex(x => x.b === page.m.b) : -1;
    const grp = (label, list) => { const g = el('optgroup', '', list); g.label = label; return g; };
    tune.append(opt('', 'no music'), grp('ChipAmp', N.TUNES.map((t, i) => opt('i' + i, t))));
    if (tapes.length) tune.append(grp('My Studio tapes', tapes.map((t, i) => opt('s' + i, t.t))));
    if (page.m?.b && same < 0) tune.append(opt('keep', page.m.t));
    tune.value = !page.m ? '' : page.m.b ? (same < 0 ? 'keep' : 's' + same) : 'i' + page.m.i;
    const kept = page.m;
    tune.addEventListener('change', () => { const v = tune.value, m = !v ? null : v === 'keep' ? kept : v[0] === 'i' ? { i: +v.slice(1) } : { t: tapes[+v.slice(1)].t, b: tapes[+v.slice(1)].b }; page = { ...page, m: m || undefined }; changed(); });
    const more = el('small', '');
    const tick = (label, flag) => { const i = el('input', ''); i.type = 'checkbox'; i.checked = !!(page.x & flag); i.addEventListener('change', () => { page = { ...page, x: i.checked ? page.x | flag : page.x & ~flag }; changed(); }); return el('label', 'n-tick', i, ' ' + label); };
    const thumbs = choice('n-tpl', N.TEMPLATES.map((t, i) => [i, TEMPLATE_NAMES[t], [el('span', `tp t-${t}`, gif({ space: 'ufo', fire: 'skull', hamster: 'hamster', techno: 'chip', build: 'digger', glam: 'kitty' }[t], 1)), el('span', 'nm', TEMPLATE_NAMES[t])]]), v => page.t === v, v => { page = { ...page, t: v }; });
    N.TEMPLATES.forEach((t, i) => thumbs.children[i].firstChild.style.setProperty('--tile', tile(t)));
    form.replaceChildren(
      group('1. Template', thumbs),
      group('2. About you', field('Nickname', 'n'), field('About me', 'a', true), field('Favorite quote', 'q'), field('Scrolling marquee', 'w')),
      group('3. Portrait', choice('n-faces', faces, v => (v === 'p' ? !!page.p : v === 'new' ? false : !page.p && page.e === v), v => {
        if (v === 'p') return;
        page = v === 'new' ? { ...page, p: art } : { ...page, e: v, p: undefined };
        setTimeout(build, 0);
      }), art || page.p ? '' : el('small', '', 'Draw yourself in IronPaint and your portrait will show up here.')),
      group('4. My rig', pc, el('div', 'n-row',
        btn('🧊 From the 3D Bench', 'sm', async () => {
          try {
            const K = await import('../../js/wow/case3d-core.js'), cfg = K.cleanConfig(read('case3d', null)), bench = read('pcBuild', null), ready = K.PRESETS.find(p => p.id === cfg.src);
            setPc(cfg.src === 'own' && cfg.ids ? cfg.ids : ready ? ready.ids : K.filled(bench) ? K.completeIds(bench) : K.PRESETS[0].ids);
          } catch (e) { console.warn('homepages: 3D Bench', e); pc.textContent = 'The 3D Bench isn\'t answering. Try again.'; }
        }),
        btn('🔧 From Build a PC', 'sm', () => setPc(read('pcBuild', null), 'Your build in Build a PC isn\'t finished: all seven parts are needed.')),
        btn('Remove', 'sm', () => { page = { ...page, c: undefined }; showPc(); changed(); }))),
      group('5. Music', tune, el('small', '', 'Plays only when the button is pressed. Your own tunes come from the ChipAmp Studio shelf.')),
      group(`6. 88×31 buttons, up to ${N.BUTTONS_MAX}`, choice('n-88', N.BUTTONS.map(id => [id, buttonText(id), button(id)]), id => page.b.includes(id), id => {
        if (page.b.includes(id)) page = { ...page, b: page.b.filter(x => x !== id) }; else if (page.b.length < N.BUTTONS_MAX) page = { ...page, b: [...page.b, id] }; else { more.textContent = 'No more than eight will fit: the page blinks enough as it is.'; return; }
        more.textContent = '';
      }), more),
      group('7. It\'s not a website without', tick('a hit counter', N.FLAGS.hits), tick('a guestbook (dummy)', N.FLAGS.guest), tick('a cursor trail', N.FLAGS.trail)));
  }
  const done = () => { if (save()) location.href = hrefOf(page.n); };
  app.className = 'edit';
  app.replaceChildren(el('div', 'n-bar', homeLink(), el('span', 'sp', say), btn('🎲 Do it for me', '', () => { page = { ...N.idea(Math.random, page.n), ...(page.p ? { p: page.p } : {}), ...(page.c ? { c: page.c } : {}) }; build(); changed(); }), btn('✅ Done', 'go', done)),
    el('div', 'n-edit', form, el('div', 'n-view', el('div', 'n-cap', el('b', '', 'What visitors will see'), meter), el('div', 'n-screen', preview))));
  build(); draw(); weigh();
  say.textContent = saved ? 'Changes save themselves.' : 'We sketched one for you. Change anything you like.';
  addEventListener('pagehide', () => { if (dirty) save(); });
  
  addEventListener('storage', e => { if (e.key !== 'zos:narod' || dirty) return; const now = mine(); if (!now || JSON.stringify(read('narod', null)) === text) return; page = now; text = JSON.stringify(read('narod', null)); build(); draw(); weigh(); });
}


function route() {
  const q = location.search, h = location.hash.slice(1);
  if (q === '?edit') return editor();
  if (h.startsWith('p=')) return friend(h.slice(2));
  if (h) { let slug = ''; try { slug = decodeURIComponent(h); } catch {  } return byNick(N.slugOf(slug.replace(/^~/, ''))); }
  portal();
}
addEventListener('hashchange', () => location.reload());
route();
