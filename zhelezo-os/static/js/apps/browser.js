// ЖелезоНавигатор: браузер по «Железной паутине» — сайтам, которые живут внутри ЖелезоOS
import { registerApp } from '../wm.js';
import { h } from '../util.js';
import { noise, tone } from '../sound.js';
import { unlock } from '../achievements.js';
import { store, bus } from '../util.js';
import { partsFound, markSeen, SECRET_URL } from '../quest.js';
import { open } from '../wm.js';
import { webBridge, findPaw, WEB_OPENABLE } from '../os12.js';

const HOME = 'железо://домой';
// красивый адрес ⇄ настоящий путь к файлу
const SITES = [
  { url: HOME, path: 'web/home.html', title: 'Домой', icon: '🏠' },
  { url: 'https://технокоты.кот', path: 'web/technocats/index.html', title: 'ТехноКоты', icon: '🐱' },
  { url: 'https://железячница.блог', path: 'web/zhelezyachnitsa/index.html', title: 'Железячница-сама', icon: '🌸' },
  { url: SECRET_URL, path: 'web/boltik/index.html', title: 'Лишний болт', icon: '🔩', secret: true },
  { url: 'https://форум.железо', path: 'web/forum/index.html', title: 'Форум железячников', icon: '💬' },
  { url: 'https://радиорынок.железо', path: 'web/shop/index.html', title: 'Радиорынок', icon: '🛒' },
  { url: 'https://аукцион.железо', path: 'web/auction/index.html', title: 'Аукцион', icon: '🔨' },
  { url: 'https://народ.железо', path: 'web/narod/index.html', title: 'Народ', icon: '🏡' },
];
const NOT_FOUND = 'web/404.html';

function toPath(input) {
  let q = (input || '').trim().toLowerCase();
  if (!q || q === 'домой' || q === 'home') return SITES[0].path;
  q = q.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/+$/, '');
  // народ.железо/~ник: чья это страница, разберётся сам «Народ». Ник — в хеше: на сервер он не уходит, а число в адресе
  // нужно, чтобы переход с ~ника на ~ник был настоящей загрузкой, а не прыжком по странице
  const narod = SITES[7].url.toLowerCase().replace('https://', '') + '/', who = q.startsWith(narod + '~') ? q.slice(narod.length, narod.length + 41) : '';
  if (who.length > 1) return `web/narod/index.html?go=${[...who].reduce((a, c) => (a * 31 + c.codePointAt(0)) % 1e9, 7)}#${encodeURIComponent(who)}`;
  for (const s of SITES) {
    const u = s.url.toLowerCase().replace(/^https?:\/\//, '').replace(/^железо:\/\//, 'железо://');
    if (q === u || q === s.title.toLowerCase() || q.split('/')[0] === u) return s.path;
  }
  if (q.includes('кот') || q.includes('cat')) return SITES[1].path;
  if (q.includes('болт') || q.includes('bolt')) return SITES[3].path;
  if (q.includes('форум') || q.includes('forum')) return SITES[4].path;
  if (q.includes('аукцион') || q.includes('auction')) return SITES[6].path;
  if (q.includes('народ') || q.includes('narod')) return SITES[7].path;
  if (q.includes('рынок') || q.includes('магаз') || q.includes('shop')) return SITES[5].path;
  return NOT_FOUND;
}
function toUrl(pathname) {
  // сайт может лежать в подпапке (GitHub Pages): путь считаем от папки, где открыта ЖелезоOS
  const root = new URL('.', document.baseURI).pathname;
  const p = pathname.startsWith(root) ? pathname.slice(root.length) : pathname.replace(/^\/+/, '');
  for (const s of SITES) {
    const base = s.path.replace(/index\.html$/, '');
    if (p === s.path || (base !== s.path && p.startsWith(base))) {
      return s.url + (p.length > s.path.length && !p.endsWith('index.html') ? '/' + p.slice(base.length) : '');
    }
  }
  if (p.endsWith('404.html')) return 'железо://ошибка';
  return 'железо://' + p;
}

registerApp({
  id: 'browser', title: 'ЖелезоНавигатор', icon: '🌐', w: 980, h: 640, color: 'sky',
  render(body, win, args) {
    const frame = h('iframe', { class: 'br-frame', title: 'Страница', referrerpolicy: 'same-origin' });
    const addr = h('input', { class: 'br-addr', type: 'text', spellcheck: 'false', autocomplete: 'off', 'aria-label': 'Адрес' });
    const back = h('button', { type: 'button', class: 'br-b', title: 'Назад', 'aria-label': 'Назад' }, '◀');
    const fwd = h('button', { type: 'button', class: 'br-b', title: 'Вперёд', 'aria-label': 'Вперёд' }, '▶');
    const reload = h('button', { type: 'button', class: 'br-b', title: 'Обновить', 'aria-label': 'Обновить' }, '⟳');
    const home = h('button', { type: 'button', class: 'br-b', title: 'Домой', 'aria-label': 'Домой' }, '🏠');
    const go = h('button', { type: 'button', class: 'br-b go', title: 'Перейти' }, 'Перейти');
    const status = h('div', { class: 'br-status' }, 'Готово');
    const progress = h('div', { class: 'br-progress' });
    // закладка на секретный сайт появляется, когда найдена хотя бы одна часть болтика
    const marks = h('div', { class: 'br-marks' });
    const renderMarks = () => marks.replaceChildren(...SITES.filter(s => !s.secret || partsFound().length).map(s => h('button', { type: 'button', onclick: () => nav(s.path) }, s.icon, ' ', s.title)));
    renderMarks();
    // без minmax длинный ряд закладок распирает сетку, и на телефоне страница оказывается шире экрана
    body.append(h('div', { class: 'br', style: { gridTemplateColumns: 'minmax(0,1fr)' } },
      h('div', { class: 'br-bar' }, back, fwd, reload, home, h('div', { class: 'br-addrwrap' }, h('span', { class: 'br-lock' }, '🔒'), addr), go),
      marks, h('div', { class: 'br-view' }, progress, frame), status));

    let at = null;                  // { href, path } — страница «Народа» сама говорит, чья она: «/~ник»
    let awakeAt = 0;
    const awake = () => { if (Date.now() - awakeAt < 5000) return; awakeAt = Date.now(); dispatchEvent(new WheelEvent('wheel')); };
    let firstLoad = true, hist = [], idx = -1, moving = false;
    const updBtns = () => { back.disabled = idx <= 0; fwd.disabled = idx >= hist.length - 1; };
    function dialup() {
      // короткий привет из эпохи модемов
      tone(1200, 0.25, { type: 'sine', vol: 0.05 }); tone(2100, 0.3, { type: 'sine', vol: 0.04, at: 0.3 });
      noise(0.6, { vol: 0.05, at: 0.6, hp: 1500, lp: 4000 }); tone(980, 0.4, { type: 'square', vol: 0.02, at: 1.2, slide: 1600 });
    }
    function nav(path) {
      progress.classList.remove('done'); void progress.offsetWidth; progress.classList.add('on');
      status.textContent = firstLoad ? 'Звоню провайдеру… пииии-шшшш…' : 'Соединение с сайтом…';
      if (firstLoad) dialup();
      frame.src = path;
    }
    frame.addEventListener('load', () => {
      progress.classList.add('done');
      firstLoad = false;
      let loc, doc;
      try { loc = frame.contentWindow.location; void loc.pathname; doc = frame.contentDocument; } catch { status.textContent = 'Готово'; return; }
      // гость читает или торгуется внутри фрейма, а окно этого не видит и через десять минут пустило бы заставку поверх
      for (const ev of ['pointermove', 'pointerdown', 'keydown', 'wheel']) doc?.addEventListener(ev, awake, { passive: true });
      // страница ошибки от nginx, GitHub Pages или другого сервера — показываем нашу страницу 404
      const t = (doc?.title || '') + ' ' + (doc?.body?.textContent || '').slice(0, 40);
      if (/404 Not Found|"error"|Page not found|File not found|Error response/.test(t) && !loc.pathname.endsWith('404.html')) { frame.src = NOT_FOUND; return; }
      const here = loc.pathname + (loc.search ? loc.search + loc.hash : '');      // у «Народа» страницы различаются тем, что после вопроса
      if (moving) moving = false;
      else if (hist[idx] !== here) { hist = hist.slice(0, idx + 1); hist.push(here); idx = hist.length - 1; }
      updBtns();
      addr.value = toUrl(loc.pathname) + (at?.href === loc.href ? at.path : '');
      win.setTitle(`${doc?.title || 'Без названия'} — ЖелезоНавигатор`);
      status.textContent = 'Готово';
      if (loc.pathname.includes('technocats')) unlock('surfer');
      if (loc.pathname.includes('boltik') && store.get('boltDone', false)) markSeen();
      if (loc.pathname.includes('/forum/')) unlock('forum');
      if (store.get('pawLaser', false)) findPaw('laser');
    });
    // секретный сайт сообщает, что болтик вкручен
    // Сайты «паутины» общаются с ЖелезоOS: принимаем сообщения только от своего же фрейма и только из белого списка.
    const onMsg = e => {
      if (e.origin !== location.origin || e.source !== frame.contentWindow || !e.data) return;
      const d = e.data;
      if (d.zos === 'bolt-done') markSeen();
      else if (d.zos === 'cats') webBridge(d.ev);
      else if (d.zos === 'open' && WEB_OPENABLE.includes(d.app)) open(d.app);
      else if (d.zos === 'calc' && /^[\d+]{1,60}$/.test(d.expr)) open('calc', { expr: d.expr });      // рынок: «пусть посчитает Калькулятор-тян»
      else {
        // аукцион и «Народ»: их просьбы разбирает js/wow/sites.js. Каждый сайт говорит только за себя
        const w = frame.contentWindow, site = /\/web\/(auction|narod)\//.exec(w.location.pathname)?.[1];
        if (!site || typeof d.zos !== 'string' || !d.zos.startsWith(site + '-')) return;
        if (d.zos === 'narod-at') {
          if (typeof d.path !== 'string' || !/^(\/~[\p{L}\p{N}_.-]{1,40})?$/u.test(d.path)) return;
          at = { href: w.location.href, path: d.path };
          if (document.activeElement !== addr) addr.value = toUrl(w.location.pathname) + d.path;
          win.setTitle(`${w.document.title} — ЖелезоНавигатор`);
        } else bus.emit('web:msg', { type: d.zos, data: d, reply: m => { if (frame.contentWindow === w) w.postMessage(m, location.origin); } });
      }
    };
    addEventListener('message', onMsg);
    const offQuest = bus.on('quest', renderMarks);
    const submit = () => nav(toPath(addr.value));
    addr.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
    addr.addEventListener('focus', () => addr.select());
    go.addEventListener('click', submit);
    const jump = d => { const j = idx + d; if (j < 0 || j >= hist.length) return; idx = j; moving = true; updBtns(); try { frame.contentWindow.location.replace(hist[idx]); } catch { frame.src = hist[idx]; } };
    back.addEventListener('click', () => jump(-1));
    fwd.addEventListener('click', () => jump(1));
    reload.addEventListener('click', () => { try { frame.contentWindow.location.reload(); } catch { nav(SITES[0].path); } });
    home.addEventListener('click', () => nav(SITES[0].path));

    nav(args.path || (args.url ? toPath(args.url) : SITES[0].path));
    return { cleanup: () => { removeEventListener('message', onMsg); offQuest(); }, onArgs: a => { if (a.url || a.path) nav(a.path || toPath(a.url)); } };
  },
});
