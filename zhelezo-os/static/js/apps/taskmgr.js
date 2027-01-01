// Диспетчер задач: настоящие окна ЖелезоOS вперемешку с системными процессами.
// У окон и у сервер-тян.exe цифры честные, у остальных — честно выдуманные.
import { registerApp, open, openWindows, focus, restore, dialog } from '../wm.js';
import { h, $, bus, toast, cssVar, fmtBytes, fmtUptime, plural } from '../util.js';
import { live } from '../api.js';
import { sfx } from '../sound.js';
import { unlock } from '../achievements.js';
import { needCss, fill, num } from '../extra.js';
import { findPart } from '../quest.js';
import { findKey } from '../os12.js';

const SVC = ['Служба ожидания чуда', 'Служба шума вентиляторов', 'Служба «оно само»', 'Служба поиска второго носка', 'Служба внезапных обновлений',
  'Служба мигания лампочкой', 'Служба подозрительной тишины', 'Служба вечной загрузки', 'Служба «я только спросить»', 'Служба запаха горелого',
  'Служба пятничного деплоя', 'Служба потерянных болтиков'];
const SVC_MAX = 12;
let svc = 3, shellTimer = 0;
const noise = {};
// плавный шум, чтобы цифры дышали, а не скакали
function wobble(key, base, spread) {
  const v = (noise[key] ?? base) + (Math.random() - 0.5) * spread;
  return (noise[key] = Math.max(0, Math.min(base + spread * 1.5, v * 0.7 + base * 0.3)));
}
const pct1 = v => v.toFixed(1).replace('.', ',');

// ---------------------------------------------------------------- счётчик кадров (работает, пока открыт диспетчер)
const fps = { hist: [], users: 0, raf: 0, n: 0, t0: 0 };
function fpsLoop(t) {
  fps.raf = requestAnimationFrame(fpsLoop);
  fps.n++;
  if (!fps.t0) fps.t0 = t;
  if (t - fps.t0 >= 1000) {
    // вкладка была в фоне — такой замер ничего не значит, пропускаем
    if (t - fps.t0 < 2500) { fps.hist.push(Math.round(fps.n * 1000 / (t - fps.t0))); if (fps.hist.length > 60) fps.hist.shift(); }
    fps.n = 0; fps.t0 = t;
  }
}
function fpsUse(on) {
  fps.users += on ? 1 : -1;
  if (fps.users === 1 && on) { fps.n = 0; fps.t0 = 0; fps.raf = requestAnimationFrame(fpsLoop); }
  if (fps.users <= 0) { fps.users = 0; cancelAnimationFrame(fps.raf); }
}

// ---------------------------------------------------------------- график: одна серия, одна ось
function lineChart(canvas, values, { max = 100, color = '--mint', slots = 60, mark = -1 } = {}) {
  const dpr = devicePixelRatio || 1, w = canvas.clientWidth, hh = canvas.clientHeight;
  if (!w) return;
  canvas.width = w * dpr; canvas.height = hh * dpr;
  const c = canvas.getContext('2d');
  c.scale(dpr, dpr);
  const ink = cssVar('--line'), muted = cssVar('--muted');
  c.strokeStyle = muted; c.globalAlpha = 0.22; c.lineWidth = 1;
  for (let i = 1; i < 4; i++) { const y = Math.round(hh * i / 4) + 0.5; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  c.globalAlpha = 1;
  if (values.length < 2) return;
  const step = w / (slots - 1), off = slots - values.length;
  const pt = (v, i) => [(i + off) * step, hh - 2 - Math.min(1, v / max) * (hh - 8)];
  c.beginPath();
  values.forEach((v, i) => { const [x, y] = pt(v, i); i ? c.lineTo(x, y) : c.moveTo(x, y); });
  c.lineTo(w, hh); c.lineTo(off * step, hh); c.closePath();
  c.fillStyle = cssVar(color); c.globalAlpha = 0.5; c.fill(); c.globalAlpha = 1;
  c.beginPath();
  values.forEach((v, i) => { const [x, y] = pt(v, i); i ? c.lineTo(x, y) : c.moveTo(x, y); });
  c.strokeStyle = ink; c.lineWidth = 2; c.lineJoin = 'round'; c.stroke();
  if (mark >= 0 && mark < values.length) {
    const [x, y] = pt(values[mark], mark);
    c.strokeStyle = muted; c.lineWidth = 1; c.beginPath(); c.moveTo(Math.round(x) + 0.5, 0); c.lineTo(Math.round(x) + 0.5, hh); c.stroke();
    c.fillStyle = cssVar('--paper'); c.strokeStyle = ink; c.lineWidth = 2;
    c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); c.stroke();
  }
}

function killShell() {
  const desk = $('#desktop');
  desk.classList.add('no-shell');
  clearTimeout(shellTimer);
  shellTimer = setTimeout(() => {
    desk.classList.remove('no-shell');
    sfx.startup();
    toast({ icon: '🗂️', title: 'Проводник перезапущен', text: 'Значки вернулись. Сделаем вид, что ничего не было.' });
  }, 3800);
}

registerApp({
  id: 'taskmgr', title: 'Диспетчер задач', icon: '📊', w: 640, h: 520, color: 'grape', noExplore: true,
  render(body, win) {
    needCss();
    let tab = 'proc', sel = null, sort = 'cpu', dir = -1, hoverF = -1, hoverC = -1;
    const tabs = h('div', { class: 'tabs', role: 'tablist' });
    const pane = h('div', { class: 'tm-pane' });
    const status = h('div', { class: 'tm-status' });
    body.append(h('div', { class: 'tm' }, tabs, pane, status));
    const rowEls = new Map();
    let tbody = null, btnKill = null, btnGo = null, refs = {};

    function rows() {
      const s = live.snap, out = [];
      for (const w of openWindows()) {
        const nodes = w.body.getElementsByTagName('*').length;
        const active = w.el.classList.contains('active');
        out.push({ key: 'w:' + w.id, kind: 'win', w, icon: w.app.icon, name: w.app.id + '.exe', about: w.el.querySelector('.win-title')?.textContent || w.app.title,
          pid: 1000 + (parseInt(w.id.slice(1), 10) || 0) * 4, cpu: w.minimized ? 0 : wobble(w.id, active ? 5 : 1.2, active ? 4 : 1.5), mem: 180e3 + nodes * 2600 });
      }
      for (let i = 0; i < svc; i++) out.push({ key: 'svc' + i, kind: 'svc', icon: '⚙️', name: 'svchost.exe', about: SVC[i % SVC.length], pid: 600 + i * 8, cpu: wobble('svc' + i, 0.3, 0.6), mem: 3e6 + i * 411e3 });
      out.push({ key: 'explorer', kind: 'explorer', icon: '🗂️', name: 'explorer.exe', about: 'Рабочий стол и панель задач', pid: 1024, cpu: wobble('ex', 0.8, 1), mem: 22e6 + document.querySelectorAll('#icons *, #taskbar *').length * 2600 });
      out.push({ key: 'chrome', kind: 'chrome', icon: '🌐', name: 'chrome.exe', about: 'Всего одна вкладка', pid: 404, cpu: wobble('ch', 3, 3), mem: 64 * 2 ** 30 });
      out.push({ key: 'bolt', kind: 'bolt', icon: '🔩', name: 'лишний-болтик.sys', about: 'Назначение неизвестно', pid: 9000, cpu: 0, mem: 2048 });
      out.push({ key: 'tyan', kind: 'tyan', icon: '🌸', name: 'сервер-тян.exe', about: 'Настоящая нагрузка сервера', pid: 777, cpu: s?.cpu ?? 0, mem: s?.mem?.used ?? 0 });
      const busy = out.reduce((a, r) => a + (r.kind === 'tyan' ? 0 : r.cpu), 0);
      out.push({ key: 'idle', kind: 'idle', icon: '💤', name: 'Бездействие системы', about: 'Чем процессор занят на самом деле', pid: 0, cpu: Math.max(0, 100 - busy), mem: 8192 });
      const val = r => sort === 'name' ? r.name : r[sort];
      return out.sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : a.pid - b.pid) * dir);
    }

    function renderTabs() {
      fill(tabs, [['proc', '🧾 Процессы'], ['perf', '📈 Быстродействие']].map(([id, label]) =>
        h('button', { type: 'button', role: 'tab', class: id === tab ? 'on' : '', 'aria-selected': String(id === tab), onclick: () => { tab = id; build(); } }, label)));
    }

    function build() {
      renderTabs(); rowEls.clear(); refs = {};
      if (tab === 'proc') {
        const th = (id, label, cls = '') => h('th', { class: cls, scope: 'col' }, h('button', { type: 'button', onclick: () => { if (sort === id) dir = -dir; else { sort = id; dir = id === 'name' ? 1 : -1; } build(); } }, label, sort === id ? (dir > 0 ? ' ▲' : ' ▼') : ''));
        tbody = h('tbody', {});
        btnKill = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--danger)' }, disabled: true, onclick: () => kill() }, '☠️ Снять задачу');
        btnGo = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--ghost)' }, disabled: true, onclick: () => go() }, '↗ Переключиться');
        fill(pane,
          h('div', { class: 'tm-scroll' }, h('table', { class: 'tm-table' },
            h('thead', {}, h('tr', {}, th('name', 'Имя образа'), th('pid', 'PID', 'num'), th('cpu', 'ЦП', 'num'), th('mem', 'Память', 'num'))), tbody)),
          h('div', { class: 'tm-bar' },
            h('small', { class: 'muted' }, 'Окна и сервер-тян.exe — настоящие. Остальное честно выдумано.'),
            h('span', { class: 'tm-btns' }, h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => open('terminal') }, '▶ Новая задача'), btnGo, btnKill)));
      } else {
        const card = (key, title) => {
          refs[key] = { big: h('div', { class: 'big' }, '—'), sub: h('small', { class: 'muted' }, ' '), cv: h('canvas', { role: 'img', 'aria-label': title }) };
          return h('div', { class: 'card' }, h('h4', {}, title), refs[key].big, refs[key].sub, refs[key].cv);
        };
        const tile = (key, label, c) => { refs[key] = h('b', {}, '—'); return h('div', { class: 'tile', style: { '--c': `var(--${c})` } }, h('small', {}, label), refs[key]); };
        fill(pane, h('div', { class: 'mon' },
          h('div', { class: 'mon-grid' }, card('fps', 'Кадры в секунду · твой браузер'), card('cpu', 'Процессор · Сервер-тян')),
          h('div', { class: 'tiles' }, tile('heap', 'Память вкладки', 'sky'), tile('dom', 'Элементов на экране', 'mint'), tile('wins', 'Открыто окон', 'lemon'), tile('cores', 'Потоков ЦП у тебя', 'peach'), tile('up', 'Сеанс длится', 'sakura')),
          h('p', { class: 'muted', style: { margin: 0, fontSize: '.85rem' } }, 'Слева — насколько плавно ЖелезоOS рисуется у тебя. Справа — нагрузка сервера, на котором она живёт. Наведи на график, чтобы увидеть значение.')));
        const hover = (key, set) => {
          const cv = refs[key].cv;
          cv.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); set(Math.round((e.clientX - r.left) / r.width * 59)); tick(); });
          cv.addEventListener('pointerleave', () => { set(-1); tick(); });
        };
        hover('fps', v => { hoverF = v; }); hover('cpu', v => { hoverC = v; });
      }
      tick();
    }

    function select(key) {
      sel = key;
      for (const [k, tr] of rowEls) tr.classList.toggle('sel', k === sel);
      const r = rows().find(x => x.key === sel);
      if (btnKill) btnKill.disabled = !r;
      if (btnGo) btnGo.disabled = !r || r.kind !== 'win';
    }
    function go() {
      const r = rows().find(x => x.key === sel);
      if (r?.kind === 'win') { restore(r.w); focus(r.w); }
    }
    async function kill() {
      const r = rows().find(x => x.key === sel);
      if (!r) return;
      const deny = (title, text, icon = '⛔') => dialog({ title, icon, text, error: true });
      if (r.kind === 'idle') return deny('Отказано', 'Нельзя завершить безделье. Оно было до нас и останется после.', '💤');
      if (r.kind === 'tyan') { toast({ icon: '🌸', title: 'Сервер-тян всё видела', text: '«Ты что, хотел меня завершить?! Я обиделась. На минуту.»' }); return deny('Отказано в доступе', 'У сервер-тян.exe прав больше, чем у тебя. И характер тоже.', '🌸'); }
      if (r.kind === 'bolt') {
        await deny('Невозможно завершить процесс', 'лишний-болтик.sys нельзя снять: он ещё пригодится. Неизвестно зачем, но пригодится.', '🔩');
        if (findPart('thread')) dialog({ title: 'Что-то отвалилось', icon: '🔩', text: 'Пока ты дёргал процесс, от него отвалилась резьба. Процесс цел, резьба у тебя.' });
        return;
      }
      unlock('taskkill');
      sfx.close();
      if (r.kind === 'win') {
        const self = r.w === win;
        r.w.close();                     // не close(): окно с несохранённым вправе переспросить
        if (self) toast({ icon: '📊', title: 'Диспетчер задач снял сам себя', text: 'Редкая форма самокритики. Уважаю.' });
        else { sel = null; tick(); }
        return;
      }
      if (r.kind === 'svc') {
        if (svc >= SVC_MAX) return deny('Хватит', 'Больше svchost.exe в эту ЖелезоOS не помещается. Они и так заняли все стулья.', '⚙️');
        svc++;
        if (svc >= 8) {
          unlock('hydra');
          if (findKey('b017')) dialog({ title: 'Гидра поперхнулась', icon: '🗝️', text: 'Восьмая голова svchost.exe выплюнула микросхему с гравировкой KEY3=0xB017. Гидра делает вид, что так и было.' });
        }
        toast({ icon: '⚙️', title: 'svchost.exe завершён', text: `На его месте выросло два. Теперь их ${svc}.` });
      } else if (r.kind === 'chrome') {
        toast({ icon: '🌐', title: 'chrome.exe завершён', text: 'Освободилось 64 ГБ. Через секунду он запустился снова и занял 65.' });
      } else if (r.kind === 'explorer') {
        toast({ icon: '🗂️', title: 'explorer.exe завершён', text: 'Упс. А где значки?' });
        killShell();
      }
      tick();
    }

    function tick() {
      if (!body.isConnected) return;
      const list = rows();
      const s = live.snap;
      fill(status, h('span', {}, `Процессов: ${list.length}`), h('span', {}, `ЦП сервера: ${s ? Math.round(s.cpu) + '%' : '—'}`),
        h('span', {}, `Кадров: ${fps.hist.length ? fps.hist[fps.hist.length - 1] + '/с' : '…'}`));
      if (tab === 'proc' && tbody) {
        const keep = new Set();
        for (const r of list) {
          keep.add(r.key);
          let tr = rowEls.get(r.key);
          if (!tr) {
            tr = h('tr', { tabindex: '0', class: r.key === sel ? 'sel' : '' },
              h('td', {}, h('div', { class: 'tm-cell' }, h('span', { class: 'tm-ico' }, r.icon), h('span', { class: 'tm-name' }, h('b', {}, r.name), h('small', {}, r.about)))),
              h('td', { class: 'num' }, String(r.pid)), h('td', { class: 'num' }), h('td', { class: 'num' }));
            tr.addEventListener('click', () => select(r.key));
            tr.addEventListener('dblclick', () => { select(r.key); go(); });
            tr.addEventListener('keydown', e => {
              if (e.key === 'Enter') { e.preventDefault(); select(r.key); go(); }
              else if (e.key === 'Delete') { e.preventDefault(); select(r.key); kill(); }
            });
            rowEls.set(r.key, tr);
          }
          const small = tr.querySelector('small');
          if (small.textContent !== r.about) small.textContent = r.about;
          tr.children[2].textContent = pct1(r.cpu) + '%';
          tr.children[3].textContent = fmtBytes(r.mem);
          tbody.append(tr);          // append двигает существующую строку — порядок совпадает с сортировкой
        }
        for (const [k, tr] of rowEls) if (!keep.has(k)) { tr.remove(); rowEls.delete(k); }
        if (sel && !keep.has(sel)) select(null);
      } else if (tab === 'perf' && refs.fps) {
        const f = fps.hist, hist = live.history.slice(-60).map(p => p.cpu);
        const top = Math.max(60, ...f);
        const at = (arr, i, unit) => { const j = i - (60 - arr.length); return j >= 0 && j < arr.length ? [j, `${arr.length - 1 - j ? (arr.length - 1 - j) * unit + ' с назад' : 'сейчас'}: `] : [-1, '']; };
        const [fi, fl] = at(f, hoverF, 1), [ci, cl] = at(hist, hoverC, 2);
        refs.fps.big.textContent = f.length ? `${f[f.length - 1]} кадр/с` : 'считаю…';
        refs.fps.sub.textContent = fi >= 0 ? `${fl}${f[fi]} кадр/с` : f.length ? `в среднем ${Math.round(f.reduce((a, b) => a + b, 0) / f.length)} за последнюю минуту` : ' ';
        lineChart(refs.fps.cv, f, { max: top, color: '--mint', mark: fi });
        refs.cpu.big.textContent = s ? `${Math.round(s.cpu)}%` : '—';
        refs.cpu.sub.textContent = ci >= 0 ? `${cl}${Math.round(hist[ci])}%` : s ? `${s.sys?.cores || '?'} ${plural(s.sys?.cores || 0, ['ядро', 'ядра', 'ядер'])}, load ${s.load?.[0]?.toFixed(2) ?? '—'}` : ' ';
        lineChart(refs.cpu.cv, hist, { max: 100, color: '--sakura', mark: ci });
        const mem = performance.memory?.usedJSHeapSize;
        refs.heap.textContent = mem ? fmtBytes(mem) : 'браузер молчит';
        refs.dom.textContent = num(document.getElementsByTagName('*').length);
        refs.wins.textContent = String(openWindows().length);
        refs.cores.textContent = navigator.hardwareConcurrency ? String(navigator.hardwareConcurrency) : '?';
        refs.up.textContent = fmtUptime(performance.now() / 1000, true);
      }
    }

    fpsUse(true);
    build();
    const timer = setInterval(tick, 1000);
    const offs = [bus.on('wm:open', tick), bus.on('wm:close', () => setTimeout(tick, 0)), bus.on('settings', tick), bus.on('wm:resize', w => { if (w === win) tick(); })];
    return () => { clearInterval(timer); offs.forEach(f => f()); fpsUse(false); };
  },
});

// Ctrl+Shift+Esc: Windows и Chrome обычно перехватывают сочетание сами, но где дойдёт — там сработает
addEventListener('keydown', e => {
  if (e.ctrlKey && e.shiftKey && e.key === 'Escape' && document.body.dataset.stage === 'desktop') { e.preventDefault(); open('taskmgr'); }
});
