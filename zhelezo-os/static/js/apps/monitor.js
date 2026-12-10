// «Мой компьютер»: живые показатели настоящего сервера
import { registerApp } from '../wm.js';
import { h, bus, fmtBytes, fmtUptime, pct, cssVar, plural } from '../util.js';
import { live } from '../api.js';
import { VERSION } from '../os12.js';

function chart(canvas, series, { max = 100, fmt = v => Math.round(v) + '%' } = {}) {
  const dpr = devicePixelRatio || 1, w = canvas.clientWidth, hh = canvas.clientHeight;
  if (!w) return;
  canvas.width = w * dpr; canvas.height = hh * dpr;
  const c = canvas.getContext('2d');
  c.scale(dpr, dpr);
  const line = cssVar('--line'), muted = cssVar('--muted');
  c.clearRect(0, 0, w, hh);
  c.strokeStyle = muted; c.globalAlpha = 0.25; c.lineWidth = 1;
  for (let i = 1; i < 4; i++) { const y = Math.round(hh * i / 4) + 0.5; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  c.globalAlpha = 1;
  const n = 90, step = w / (n - 1);
  const top = Math.max(max, 1);
  for (const s of series) {
    const vals = s.values, off = n - vals.length;
    if (vals.length < 2) continue;
    const pt = (v, i) => [(i + off) * step, hh - 2 - Math.min(1, v / top) * (hh - 6)];
    if (s.fill) {
      c.beginPath();
      vals.forEach((v, i) => { const [x, y] = pt(v, i); i ? c.lineTo(x, y) : c.moveTo(x, y); });
      c.lineTo(w, hh); c.lineTo(off * step, hh); c.closePath();
      c.fillStyle = cssVar(s.color); c.globalAlpha = 0.55; c.fill(); c.globalAlpha = 1;
    }
    c.beginPath();
    vals.forEach((v, i) => { const [x, y] = pt(v, i); i ? c.lineTo(x, y) : c.moveTo(x, y); });
    c.strokeStyle = s.fill ? line : cssVar(s.color); c.lineWidth = s.fill ? 2.5 : 3; c.lineJoin = 'round'; c.stroke();
  }
  c.fillStyle = muted; c.font = '11px Rubik, sans-serif'; c.textAlign = 'right';
  c.fillText(fmt(top), w - 4, 12);
}

registerApp({
  id: 'monitor', title: 'Мой компьютер', icon: '🖥️', w: 760, h: 540, color: 'sky',
  render(body, win, args) {
    let tab = args.tab || 'perf';
    const tabs = h('div', { class: 'tabs', role: 'tablist' });
    const pane = h('div', { class: 'mon' });
    body.append(tabs, pane);
    const TABS = [['perf', '📈 Производительность'], ['sys', '🧾 Система'], ['guests', '👥 Посетители']];
    let refs = {};

    function renderTabs() {
      tabs.replaceChildren(...TABS.map(([id, label]) => h('button', { type: 'button', role: 'tab', class: id === tab ? 'on' : '', 'aria-selected': String(id === tab), onclick: () => { tab = id; build(); } }, label)));
    }
    function card(key, title) {
      refs[key] = { big: h('div', { class: 'big' }, '—'), sub: h('small', { class: 'muted' }, ''), cv: h('canvas') };
      return h('div', { class: 'card' }, h('h4', {}, title), refs[key].big, refs[key].sub, refs[key].cv);
    }
    function tile(key, label, c) { refs[key] = h('b', {}, '—'); return h('div', { class: 'tile', style: { '--c': `var(--${c})` } }, h('small', {}, label), refs[key]); }

    function build() {
      renderTabs(); refs = {};
      if (tab === 'perf') {
        pane.replaceChildren(
          h('div', { class: 'mon-grid' }, card('cpu', 'Процессор'), card('mem', 'Память'), card('net', 'Сеть')),
          h('div', { class: 'tiles' }, tile('temp', 'Температура', 'peach'), tile('load', 'Load average', 'lemon'), tile('procs', 'Процессов', 'mint'), tile('disk', 'Диск', 'grape'), tile('up', 'Аптайм', 'sky')),
          h('p', { class: 'muted', style: { margin: 0, fontSize: '.85rem' } }, live.mode === 'live' ? 'Это не анимация, а настоящие показатели сервера, на котором открыт этот сайт. Обновляются каждые 2 секунды.' : live.wasLive ? 'Демо-режим: сервер не отвечает, показатели выдуманы.' : 'Автономный режим: сервера здесь нет, показатели имитируются в твоём браузере.'));
      } else if (tab === 'sys') {
        const row = (k, label) => { refs[k] = h('td', {}, '—'); return h('tr', {}, h('th', {}, label), refs[k]); };
        pane.replaceChildren(h('table', { class: 'kv' }, h('tbody', {},
          row('os', 'Операционная система'), row('shell', 'Оболочка'), row('kernel', 'Ядро'), row('arch', 'Архитектура'),
          row('cpuModel', 'Процессор'), row('cores', 'Ядер'), row('memT', 'Оперативная память'), row('swap', 'Подкачка'),
          row('diskT', 'Системный диск'), row('upT', 'Работает без перерыва'), row('bolt', 'Лишних болтиков'))));
      } else {
        pane.replaceChildren(h('div', { class: 'tiles' },
          tile('gOnline', 'Сейчас онлайн', 'mint'), tile('gVisits', 'Всего визитов', 'sky'), tile('gFeeds', 'Покормили', 'peach'),
          tile('gPets', 'Погладили', 'sakura'), tile('gWakes', 'Разбудили', 'lemon'), tile('gBsods', 'Синих экранов', 'sky'), tile('gMsgs', 'Записей в гостевой', 'grape')),
          h('p', { class: 'muted' }, 'Счётчики общие для всех посетителей и хранятся на сервере.'));
      }
      update(live.snap);
    }

    function update(s) {
      if (!s) return;
      const hist = live.history;
      const set = (k, v) => { if (refs[k]) refs[k].textContent = v; };
      if (tab === 'perf' && refs.cpu) {
        refs.cpu.big.textContent = Math.round(s.cpu) + '%';
        refs.cpu.sub.textContent = `${s.sys?.cores || '?'} ${plural(s.sys?.cores || 0, ['ядро', 'ядра', 'ядер'])}`;
        chart(refs.cpu.cv, [{ values: hist.map(p => p.cpu), color: '--sakura', fill: true }]);
        refs.mem.big.textContent = Math.round(pct(s.mem.used, s.mem.total)) + '%';
        refs.mem.sub.textContent = `${fmtBytes(s.mem.used)} из ${fmtBytes(s.mem.total)}`;
        chart(refs.mem.cv, [{ values: hist.map(p => p.mem), color: '--mint', fill: true }]);
        refs.net.big.textContent = `↓ ${fmtBytes(s.net.rx)}/с`;
        refs.net.sub.textContent = `↑ ${fmtBytes(s.net.tx)}/с`;
        const mx = Math.max(1024, ...hist.map(p => Math.max(p.rx, p.tx))) * 1.15;
        chart(refs.net.cv, [{ values: hist.map(p => p.rx), color: '--sky', fill: true }, { values: hist.map(p => p.tx), color: '--danger' }], { max: mx, fmt: v => fmtBytes(v, 0) + '/с' });
        set('temp', s.temp != null ? `${Math.round(s.temp)} °C` : 'нет датчика');
        set('load', s.load.map(x => x.toFixed(2)).join(' · '));
        set('procs', s.procs);
        set('disk', `${Math.round(pct(s.disk.used, s.disk.total))}% · ${fmtBytes(s.disk.total, 0)}`);
        set('up', fmtUptime(s.uptime, true));
      } else if (tab === 'sys') {
        const y = s.sys || {};
        set('os', y.os); set('shell', `ЖелезоOS ${VERSION} (в браузере)`); set('kernel', y.kernel); set('arch', y.arch);
        set('cpuModel', y.cpuModel); set('cores', y.cores);
        set('memT', `${fmtBytes(s.mem.total)} (занято ${fmtBytes(s.mem.used)})`);
        set('swap', s.swap.total ? `${fmtBytes(s.swap.total)} (занято ${fmtBytes(s.swap.used)})` : 'нет — живём без подстраховки');
        set('diskT', `${fmtBytes(s.disk.total)} (свободно ${fmtBytes(s.disk.total - s.disk.used)})`);
        set('upT', fmtUptime(s.uptime)); set('bolt', '1 (не определён)');
      } else if (tab === 'guests') {
        const c = s.counters || {};
        const n = v => (v ?? 0).toLocaleString('ru-RU');
        set('gOnline', n(s.online)); set('gVisits', n(c.visits)); set('gFeeds', n(c.feeds)); set('gPets', n(c.pets));
        set('gWakes', n(c.wakes)); set('gBsods', n(c.bsods)); set('gMsgs', n(c.messages));
      }
    }

    build();
    const off = bus.on('snap', update);
    const offR = bus.on('wm:resize', w => { if (w === win) update(live.snap); });
    const offS = bus.on('settings', () => update(live.snap));
    return { cleanup: () => { off(); offR(); offS(); }, onArgs: a => { if (a.tab) { tab = a.tab; build(); } } };
  },
});
