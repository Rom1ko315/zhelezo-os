// Народ.Железо: бесплатные домашние странички. Одна страница сайта на всё, что показать — решает адрес:
//   index.html                 витрина и каталог
//   index.html?edit            конструктор
//   index.html?go=…#~ник       страница по нику: своя, жителя форума или «такой нет»
//   index.html?v=…#p=посылка   страница друга из ссылки: хеш на сервер не уходит
// Своя страница хранится в браузере гостя (zos:narod). Наружу она попадает, только если гость сам отправит ссылку.
import * as N from '../../js/wow/narod-core.js';
import { makeShareUrl } from '../../js/wow/kit-core.js';
import { cleanShelf } from '../../js/wow/track-core.js';
import { partOf, ORDER } from '../../js/pcparts.js';
import { renderHome, drawing, el, TEMPLATE_NAMES } from './render.js';
import { gif, row, tile, button, buttonText } from './gifs.js';
import { PEOPLE, GUESTBOOK } from './people.js';
import { USERS } from '../forum/threads.js';
import '../../js/world-boot.js';

const app = document.getElementById('app');
const read = (k, d) => { try { const v = localStorage.getItem('zos:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const write = (k, v) => globalThis.zosWorld.set(k, v);          // хранитель мира: чужому поколению не пишет
const mine = () => N.loadPage(read('narod', null));
const nick = () => N.cleanNick(read('nick', ''));
const plural = (n, f) => { const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? f[2] : b > 1 && b < 5 ? f[1] : b === 1 ? f[0] : f[2]; };
const num = s => { let a = 7; for (const c of s) a = (a * 31 + c.codePointAt(0)) % 1e9; return a; };
const inside = (() => { try { return parent !== window; } catch { return false; } })();
const ask = m => { if (inside) parent.postMessage(m, location.origin); };
// адрес в строке Навигатора и заголовок окна
const at = (path, title) => { document.title = title; ask({ zos: 'narod-at', path: path ? '/' + path : '' }); };

const link = (label, href, cls = '') => { const a = el('a', cls, label); a.href = href; return a; };
const hrefOf = n => { const s = N.slugOf(n); return `index.html?go=${num(s.toLowerCase())}#${encodeURIComponent(s)}`; };
const btn = (label, cls, fn) => { const b = el('button', 'n-btn ' + cls, label); b.type = 'button'; b.addEventListener('click', fn); return b; };
const faceOf = p => (p.p ? drawing(p.p) : el('span', '', N.FACES[p.e]));

// ------------------------------------------------------------------ музыка: играет ЧипАмп, страница только просит
let onPlay = null;
function play(m, show) {
  if (!inside) return 'Музыка играет в ЧипАмпе. Открой страницу в ЖелезоНавигаторе.';
  onPlay = show;
  ask(m ? { zos: 'narod-play', m } : { zos: 'narod-stop' });
}
addEventListener('message', e => { if (inside && e.source === parent && e.origin === location.origin && e.data?.zos === 'narod-play') onPlay?.(e.data.on === true); });

// ------------------------------------------------------------------ кольцо сайтов: вперёд, назад, наугад
function ring(id) {
  const all = [...PEOPLE.map(p => p.page.n), ...(mine() ? [mine().n] : [])], i = id ? PEOPLE.findIndex(p => p.id === id) : all.length - 1;
  const other = all.filter((_, k) => k !== i), step = d => all[(i + d + all.length) % all.length];
  return el('div', 'hp-ring', link('◄ назад', hrefOf(step(-1))), el('b', '', '⛓ Кольцо железячников'), link('наугад', hrefOf(other[Math.floor(Math.random() * other.length)])), link('вперёд ►', hrefOf(step(1))));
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
const homeLink = () => link('🏡 Народ.Железо', 'index.html', 'logo');

// ------------------------------------------------------------------ страницы
function person(p) {
  at(N.slugOf(p.page.n), `Домашняя страничка: ${p.page.n}`);
  show(el('div', 'n-bar', homeLink(), el('span', 'sp', 'бесплатный хостинг, 10 МБ на душу'), link('Хочу такую же!', 'index.html?edit', 'n-btn go')), N.cleanPage(p.page),
    { face: p.face, hits: p.hits, guest: book(p.guest), year: p.since, ring: ring(p.id) });
}
function own(page) {
  const hits = Math.min(999999, Math.max(0, Math.floor(+read('narodHits', 0) || 0)) + 1);
  write('narodHits', hits);
  at(N.slugOf(page.n), `Домашняя страничка: ${page.n}`);
  const box = el('div', 'n-share'); box.hidden = true;
  show(el('div', 'n-owner', el('div', 'n-bar', homeLink(), el('span', 'sp', 'это твоя страница'), link('✏️ Править', 'index.html?edit', 'n-btn'), btn('🔗 Ссылка другу', 'go', () => { box.hidden = !box.hidden; if (!box.hidden) share(box, page); })), box), page,
    { hits, hitsNote: hits > 1 ? `из них ты: ${hits}. Зато честно` : 'первый посетитель — ты. Поздравляем!', guest: bookFor(page.n), ring: ring(null) });
}
async function friend(payload) {
  let page;
  try { page = await N.unpackPage(payload); } catch (e) { console.info('народ: страница не открылась', e); return lost('Страничка помялась по дороге', 'Ссылка неполная или испорчена. Так бывает, когда её переносят по словам. Попроси прислать ещё раз.'); }
  at(N.slugOf(page.n), `Домашняя страничка: ${page.n}`);
  show(el('div', 'n-bar', homeLink(), el('span', 'sp', 'страница друга: приехала прямо в ссылке, на сервере её нет'), link('Хочу такую же!', 'index.html?edit', 'n-btn go')), page,
    { hits: 1 + num(payload) % 900, guest: bookFor(page.n), ring: ring(null) });
}
function lost(title, text, slug = '') {
  at(slug, title);
  app.className = '';
  app.replaceChildren(el('div', 'n-wrap', head(), el('div', 'n-lost', gif('digger', 4), el('h2', '', title), el('p', '', text), el('div', 'n-row', link(slug ? 'Занять и построить!' : 'Построить свою', 'index.html?edit', 'n-btn go'), link('К каталогу', 'index.html', 'n-btn')))));
}
function byNick(slug) {
  const same = n => N.slugOf(n).toLowerCase() === slug.toLowerCase(), me = mine();
  if (me && same(me.n)) return own(me);
  const p = PEOPLE.find(x => same(x.page.n));
  if (p) return person(p);
  lost('Здесь никто не живёт', `По адресу народ.железо/${slug.slice(0, 41)} пусто: только ветер и табличка «свободно».`, slug);
}

// ------------------------------------------------------------------ ссылка другу
async function share(box, page) {
  const out = el('input', ''), say = el('small', ''), keep = el('input', '');
  out.readOnly = true; out.setAttribute('aria-label', 'Ссылка на страницу'); out.addEventListener('focus', () => out.select());
  keep.type = 'checkbox'; keep.checked = true;
  // упаковка не мгновенная: прежняя ссылка недействительна сразу, а из нескольких новых годится только последняя
  let round = 0;
  const make = async () => {
    const my = ++round;
    out.value = ''; copy.disabled = true;
    try {
      const url = makeShareUrl(new URL('../../', location.href).href, 'page', await N.packPage(page, keep.checked));
      if (my !== round) return;
      out.value = url; copy.disabled = false;
      say.textContent = `${url.length} ${plural(url.length, ['символ', 'символа', 'символов'])}. Вся страница внутри ссылки: на сервер она не попадает.`;
    } catch (e) { console.warn('народ: ссылка', e); if (my === round) say.textContent = 'Страница не упаковалась. Попробуй сократить тексты.'; }
  };
  const copy = btn('📋 Скопировать', 'go', async () => {
    const my = round;
    let ok = false;
    try { await navigator.clipboard.writeText(out.value); ok = true; } catch { if (my !== round) return; out.focus(); out.select(); try { ok = document.execCommand('copy'); } catch { /* совсем никак */ } }
    if (my !== round) return;
    say.textContent = ok ? 'Скопировано! Отправь другу, страница откроется в его Навигаторе.' : 'Браузер не дал скопировать. Ссылка выделена, нажми Ctrl+C.';
  });
  box.replaceChildren(el('div', 'n-row', out, copy), el('div', 'n-row', say, page.p ? el('label', '', keep, ' вместе с рисунком') : ''));
  keep.addEventListener('change', make);
  await make();
}

// ------------------------------------------------------------------ витрина
function head() {
  return el('header', 'n-head', gif('globe', 3), el('div', '', el('h1', '', link('Народ.Железо', 'index.html')), el('p', '', 'Домашние странички для всех. Бесплатно, навсегда, 10 мегабайт!')), gif('mail', 2));
}
function card(page, face, line, label) {
  const a = link('', hrefOf(page.n), `n-card t-${N.TEMPLATES[page.t]}`);
  a.style.setProperty('--tile', tile(N.TEMPLATES[page.t])); a.style.setProperty('--stripes', tile('stripes'));
  a.append(el('span', 'f', face), el('span', 'b', el('b', '', page.n), el('small', '', line)), label ? el('i', 'mine', label) : '');
  return a;
}
function portal() {
  at('', 'Народ.Железо — домашние странички');
  const me = mine();
  app.className = '';
  app.replaceChildren(el('div', 'n-wrap', head(),
    el('div', 'n-hero', gif('hamster', 4), el('div', '', el('h2', '', me ? `С возвращением, ${me.n}!` : 'Твой сайт за одну минуту'), el('p', '', me ? 'Страничка на месте, хомячки накормлены. Можно перекрасить или показать друзьям.' : 'Шаблон, пара слов о себе, хомячки по вкусу. Знать HTML не нужно: его здесь никто не знает.'),
      el('div', 'n-row', me ? [link('🏠 Моя страница', hrefOf(me.n), 'n-btn go'), link('✏️ Править', 'index.html?edit', 'n-btn')] : link('🚧 Построить!', 'index.html?edit', 'n-btn go big'))), gif('digger', 3)),
    el('h2', 'n-h', 'Каталог'), el('p', 'n-sub', 'Проверено модератором. Модератор плакал и просил ещё.'),
    el('div', 'n-cards', me ? card(me, faceOf(me), me.q || 'это же ты!', 'твоя') : '', PEOPLE.map(p => card(p.page, p.face, p.line))),
    el('footer', 'n-foot', row('hamster', 2), el('p', '', 'Симуляция: хостинга нет, странички живут в твоём браузере и в ссылках. Жителей каталога придумали на форуме.'), el('div', 'hp-88', ['best', 'res', 'modem', 'html'].map(id => button(id, buttonText(id)))))));
}

// ------------------------------------------------------------------ конструктор
function editor() {
  at('', 'Народ.Железо — конструктор');
  const saved = mine();
  let page = saved || N.idea(Math.random, nick()), off = () => {}, timer = 0, dirty = false, text = JSON.stringify(read('narod', null));
  const preview = el('div', ''), meter = el('p', 'n-meter'), say = el('small', 'n-say'), form = el('div', 'n-form');
  say.setAttribute('role', 'status');
  const save = () => {
    clearTimeout(timer); timer = 0;
    page = N.cleanPage(page);
    const ok = write('narod', page);
    if (ok) { dirty = false; text = JSON.stringify(page); say.textContent = 'Сохранено в твоём браузере.'; } else say.textContent = 'Не сохранилось: в браузере кончилось место. Страница пока только на экране.';
    return ok;
  };
  let round = 0;
  const weigh = async () => {
    const my = ++round;
    try {
      const n = makeShareUrl(new URL('../../', location.href).href, 'page', await N.packPage(page, false)).length;
      if (my !== round) return;
      meter.textContent = `Ссылка: ${n} из ${N.LINK_MAX} символов${page.p ? ' (рисунок отдельно)' : ''}`;
      meter.classList.toggle('bad', n > N.LINK_MAX);
      if (n > N.LINK_MAX) meter.textContent += '. Длинновато: мессенджер может обрезать, сократи что-нибудь';
    } catch (e) { console.warn('народ: вес ссылки', e); }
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
    const faces = [...N.FACES.map((f, i) => [i, `Рожица ${f}`, f]), ...(page.p ? [['p', 'Рисунок на странице', drawing(page.p)]] : []), ...(art && art !== page.p ? [['new', 'Мой рисунок из ЖелезоПейнта', drawing(art)]] : [])];
    const pc = el('p', 'n-pc'), showPc = () => { const ids = N.unpackBuild(page.c); pc.textContent = ids ? ORDER.map(k => partOf(k, ids[k]).name).join(' · ') : 'Сборки на странице нет.'; };
    const setPc = (ids, no) => { const c = N.packBuild(ids); if (!c) { pc.textContent = no; return; } page = { ...page, c }; showPc(); changed(); };
    showPc();
    const tapes = cleanShelf(read('studioTracks', [])), tune = el('select', ''), opt = (v, t) => { const o = el('option', '', t); o.value = v; return o; };
    tune.setAttribute('aria-label', 'Музыка');
    const same = page.m?.b ? tapes.findIndex(x => x.b === page.m.b) : -1;
    const grp = (label, list) => { const g = el('optgroup', '', list); g.label = label; return g; };
    tune.append(opt('', 'без музыки'), grp('ЧипАмп', N.TUNES.map((t, i) => opt('i' + i, t))));
    if (tapes.length) tune.append(grp('Мои кассеты из Студии', tapes.map((t, i) => opt('s' + i, t.t))));
    if (page.m?.b && same < 0) tune.append(opt('keep', page.m.t));
    tune.value = !page.m ? '' : page.m.b ? (same < 0 ? 'keep' : 's' + same) : 'i' + page.m.i;
    const kept = page.m;
    tune.addEventListener('change', () => { const v = tune.value, m = !v ? null : v === 'keep' ? kept : v[0] === 'i' ? { i: +v.slice(1) } : { t: tapes[+v.slice(1)].t, b: tapes[+v.slice(1)].b }; page = { ...page, m: m || undefined }; changed(); });
    const more = el('small', '');
    const tick = (label, flag) => { const i = el('input', ''); i.type = 'checkbox'; i.checked = !!(page.x & flag); i.addEventListener('change', () => { page = { ...page, x: i.checked ? page.x | flag : page.x & ~flag }; changed(); }); return el('label', 'n-tick', i, ' ' + label); };
    const thumbs = choice('n-tpl', N.TEMPLATES.map((t, i) => [i, TEMPLATE_NAMES[t], [el('span', `tp t-${t}`, gif({ space: 'ufo', fire: 'skull', hamster: 'hamster', techno: 'chip', build: 'digger', glam: 'kitty' }[t], 1)), el('span', 'nm', TEMPLATE_NAMES[t])]]), v => page.t === v, v => { page = { ...page, t: v }; });
    N.TEMPLATES.forEach((t, i) => thumbs.children[i].firstChild.style.setProperty('--tile', tile(t)));
    form.replaceChildren(
      group('1. Шаблон', thumbs),
      group('2. О себе', field('Ник', 'n'), field('Обо мне', 'a', true), field('Любимая цитата', 'q'), field('Бегущая строка', 'w')),
      group('3. Портрет', choice('n-faces', faces, v => (v === 'p' ? !!page.p : v === 'new' ? false : !page.p && page.e === v), v => {
        if (v === 'p') return;
        page = v === 'new' ? { ...page, p: art } : { ...page, e: v, p: undefined };
        setTimeout(build, 0);
      }), art || page.p ? '' : el('small', '', 'Нарисуй себя в ЖелезоПейнте, и портрет появится здесь.')),
      group('4. Мой комп', pc, el('div', 'n-row',
        btn('🧊 Со стенда', 'sm', async () => {
          try {
            const K = await import('../../js/wow/case3d-core.js'), cfg = K.cleanConfig(read('case3d', null)), bench = read('pcBuild', null), ready = K.PRESETS.find(p => p.id === cfg.src);
            setPc(cfg.src === 'own' && cfg.ids ? cfg.ids : ready ? ready.ids : K.filled(bench) ? K.completeIds(bench) : K.PRESETS[0].ids);
          } catch (e) { console.warn('народ: стенд', e); pc.textContent = 'Стенд не ответил. Попробуй ещё раз.'; }
        }),
        btn('🔧 Из «Собери ПК»', 'sm', () => setPc(read('pcBuild', null), 'В «Собери ПК» сборка ещё не закончена: нужны все семь деталей.')),
        btn('Убрать', 'sm', () => { page = { ...page, c: undefined }; showPc(); changed(); }))),
      group('5. Музыка', tune, el('small', '', 'Включается только кнопкой. Свои мелодии берутся с полки ЧипАмп Студии.')),
      group(`6. Кнопки 88×31, до ${N.BUTTONS_MAX} штук`, choice('n-88', N.BUTTONS.map(id => [id, buttonText(id), button(id)]), id => page.b.includes(id), id => {
        if (page.b.includes(id)) page = { ...page, b: page.b.filter(x => x !== id) }; else if (page.b.length < N.BUTTONS_MAX) page = { ...page, b: [...page.b, id] }; else { more.textContent = 'Больше восьми не влезет: страница и так мигает.'; return; }
        more.textContent = '';
      }), more),
      group('7. Без чего сайт не сайт', tick('счётчик посещений', N.FLAGS.hits), tick('гостевая книга (пустышка)', N.FLAGS.guest), tick('след за курсором', N.FLAGS.trail)));
  }
  const done = () => { if (save()) location.href = hrefOf(page.n); };
  app.className = 'edit';
  app.replaceChildren(el('div', 'n-bar', homeLink(), el('span', 'sp', say), btn('🎲 Сделай за меня', '', () => { page = { ...N.idea(Math.random, page.n), ...(page.p ? { p: page.p } : {}), ...(page.c ? { c: page.c } : {}) }; build(); changed(); }), btn('✅ Готово', 'go', done)),
    el('div', 'n-edit', form, el('div', 'n-view', el('div', 'n-cap', el('b', '', 'Так увидят гости'), meter), el('div', 'n-screen', preview))));
  build(); draw(); weigh();
  say.textContent = saved ? 'Правки сохраняются сами.' : 'Мы набросали за тебя. Меняй что хочешь.';
  addEventListener('pagehide', () => { if (dirty) save(); });
  // страницу правят в соседнем окне: берём свежую, но не из-под рук
  addEventListener('storage', e => { if (e.key !== 'zos:narod' || dirty) return; const now = mine(); if (!now || JSON.stringify(read('narod', null)) === text) return; page = now; text = JSON.stringify(read('narod', null)); build(); draw(); weigh(); });
}

// ------------------------------------------------------------------ куда пришли
function route() {
  const q = location.search, h = location.hash.slice(1);
  if (q === '?edit') return editor();
  if (h.startsWith('p=')) return friend(h.slice(2));
  if (h) { let slug = ''; try { slug = decodeURIComponent(h); } catch { /* битый адрес — такой страницы нет */ } return byNick(N.slugOf(slug.replace(/^~/, ''))); }
  portal();
}
addEventListener('hashchange', () => location.reload());
route();
