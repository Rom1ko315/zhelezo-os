// Радар гостей: точечная карта мира. Видно, из каких стран сейчас гости и где живёт Сервер-тян.
// Точность — только страна: её сообщает Cloudflare. Ничего точнее сайт не знает.
import { registerApp } from '../wm.js';
import { h, bus, plural, reducedMotion, fmtUptime } from '../util.js';
import { live } from '../api.js';
import { flag, countryName } from '../presence.js';
import { unlock } from '../achievements.js';
import { needCss, apiLevel, num, fill } from '../extra.js';
import { findPart, hasPart } from '../quest.js';
import { MAP, LAND, CENTERS } from './radar-data.js';

const land = (() => {
  const bin = atob(LAND), out = new Uint8Array(MAP.w * MAP.h);
  for (let i = 0; i < out.length; i++) out[i] = (bin.charCodeAt(i >> 3) >> (7 - (i & 7))) & 1;
  return out;
})();
const CENTER = {};
for (const s of CENTERS.split(';')) { const [lat, lon] = s.slice(2).split(',').map(Number); CENTER[s.slice(0, 2)] = { lat, lon }; }
const SERVER = { lat: 60.17, lon: 24.94 };          // Хельсинки, дата-центр
const SPAN = MAP.h * MAP.cell;
const pos = p => ({ x: (p.lon + 180) / 360, y: (MAP.latTop - p.lat) / SPAN });
const RAD = Math.PI / 180;

function distKm(a, b) {
  const dLat = (b.lat - a.lat) * RAD, dLon = (b.lon - a.lon) * RAD;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(x));
}
// точка на Земле, над которой солнце сейчас в зените (без уравнения времени — для красоты хватает)
function sunPos(d = new Date()) {
  const day = (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5;
  const utc = d.getUTCHours() + d.getUTCMinutes() / 60;
  return { lat: -23.44 * Math.cos(2 * Math.PI / 365 * (day + 10)), lon: (12 - utc) * 15 };
}
function demoCountries() {
  const pool = [['RU', 3], ['FI', 1], ['KZ', 1], ['DE', 1], ['JP', 1], ['BR', 1], ['US', 2], ['AU', 1]];
  const k = Math.floor(Date.now() / 20000);
  return pool.filter((_, i) => i === 0 || (k + i * 7) % 3 !== 0);
}
const demo = () => live.mode === 'demo';
const DEMO_ATLAS = { RU: 412, KZ: 37, BY: 29, FI: 18, DE: 16, US: 11, UA: 9, PL: 6, JP: 4, GE: 3, BR: 2, AU: 1 };

registerApp({
  id: 'radar', title: 'Радар гостей', icon: '📡', w: 840, h: 640, color: 'mint',
  render(body, win) {
    needCss();
    unlock('radar');
    const cv = h('canvas', { 'aria-hidden': 'true' });
    const base = document.createElement('canvas');
    const pinsEl = h('div', { class: 'rd-pins' });
    const map = h('div', { class: 'rd-map' }, cv, pinsEl);
    const hud = h('div', { class: 'rd-hud', 'aria-hidden': 'true' });
    const info = h('div', { class: 'rd-info', 'aria-live': 'polite' });
    const nowEl = h('div', { class: 'rd-now' });
    const atlasEl = h('div', { class: 'rd-atlas', hidden: true });
    body.append(h('div', { class: 'rd' },
      h('div', { class: 'rd-screen' }, hud, map, info),
      h('div', { class: 'rd-panel' }, nowEl, atlasEl,
        h('small', { class: 'muted' }, 'Радар знает только страну гостя: её сообщает Cloudflare. Город, адрес и всё остальное Сервер-тян не видит и не хранит.'))));

    const still = reducedMotion();
    const srv = pos(SERVER);
    let pins = [], atlas = null, selected = null, lastKey = '', raf = 0, lastT = 0, lastK = 0, dpr = 1;

    const serverPin = h('button', { class: 'rd-pin rd-server', type: 'button', 'aria-label': 'Сервер-тян, Хельсинки', style: { left: srv.x * 100 + '%', top: srv.y * 100 + '%' } },
      h('i', { class: 'rd-ring' }), h('i', { class: 'rd-hit' }), h('span', { class: 'rd-dot' }, '🌸'), h('span', { class: 'rd-tag' }, 'Сервер-тян'));
    serverPin.addEventListener('click', () => { selected = '@'; lastKey = ''; update(live.snap); });

    // ---------------------------------------------------------------- подложка: суша, день и ночь
    function drawBase() {
      const w = map.clientWidth, hh = map.clientHeight;
      if (!w || !hh) return;
      dpr = Math.min(2, devicePixelRatio || 1);
      base.width = cv.width = Math.round(w * dpr); base.height = cv.height = Math.round(hh * dpr);
      const c = base.getContext('2d');
      const cw = base.width / MAP.w, ch = base.height / MAP.h, r = Math.max(0.7, Math.min(cw, ch) * 0.36);
      const sun = sunPos();
      const sinD = Math.sin(sun.lat * RAD), cosD = Math.cos(sun.lat * RAD);
      for (let y = 0; y < MAP.h; y++) {
        const lat = MAP.latTop - (y + 0.5) * MAP.cell, sinL = Math.sin(lat * RAD), cosL = Math.cos(lat * RAD);
        for (let x = 0; x < MAP.w; x++) {
          const cx = (x + 0.5) * cw, cy = (y + 0.5) * ch;
          if (!land[y * MAP.w + x]) { c.fillStyle = 'rgba(255,255,255,.05)'; c.fillRect(cx - dpr / 2, cy - dpr / 2, dpr, dpr); continue; }
          const lon = -180 + (x + 0.5) * MAP.cell;
          const cosZ = sinL * sinD + cosL * cosD * Math.cos((lon - sun.lon) * RAD);
          const k = Math.max(0, Math.min(1, (cosZ + 0.12) / 0.24));       // 0 — ночь, 1 — день
          c.fillStyle = `rgba(${Math.round(104 + 80 * k)},${Math.round(92 + 148 * k)},${Math.round(168 + 48 * k)},${0.55 + 0.4 * k})`;
          c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill();
        }
      }
      // солнце
      const s = pos(sun);
      if (s.y > 0 && s.y < 1) {
        const sx = s.x * base.width, sy = s.y * base.height;
        c.fillStyle = 'rgba(255,243,168,.18)'; c.beginPath(); c.arc(sx, sy, r * 7, 0, 7); c.fill();
        c.fillStyle = '#fff3a8'; c.beginPath(); c.arc(sx, sy, r * 2.2, 0, 7); c.fill();
      }
      if (still) paint(0);
    }

    // ---------------------------------------------------------------- живой слой: луч, дуги, пакеты
    function paint(t) {
      const c = cv.getContext('2d'), W = cv.width, H = cv.height;
      if (!W) return;
      c.clearRect(0, 0, W, H);
      c.drawImage(base, 0, 0);
      const x1 = srv.x * W, y1 = srv.y * H;
      for (const p of pins) {
        const x0 = p.x * W, y0 = p.y * H, d = Math.hypot(x1 - x0, y1 - y0);
        if (d < 6 * dpr) continue;
        const mx = (x0 + x1) / 2, my = Math.max(4 * dpr, (y0 + y1) / 2 - d * 0.22);
        c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx, my, x1, y1);
        c.strokeStyle = p.cc === selected ? 'rgba(255,183,213,.9)' : 'rgba(159,216,255,.32)';
        c.lineWidth = (p.cc === selected ? 1.6 : 1) * dpr; c.setLineDash([3 * dpr, 4 * dpr]); c.stroke(); c.setLineDash([]);
        if (still) continue;
        const k = Math.min(3, p.n);
        for (let i = 0; i < k; i++) {
          const u = (t / 2600 + i / k + p.phase) % 1, v = 1 - u;
          c.fillStyle = '#fff3a8';
          c.beginPath(); c.arc(v * v * x0 + 2 * v * u * mx + u * u * x1, v * v * y0 + 2 * v * u * my + u * u * y1, 2.1 * dpr, 0, 7); c.fill();
        }
      }
      if (still) return;
      const k = (t / 7000) % 1, sx = k * W, tail = W * 0.16;
      const g = c.createLinearGradient(sx - tail, 0, sx, 0);
      g.addColorStop(0, 'rgba(184,240,216,0)'); g.addColorStop(1, 'rgba(184,240,216,.2)');
      c.fillStyle = g; c.fillRect(sx - tail, 0, tail, H);
      c.fillStyle = 'rgba(184,240,216,.75)'; c.fillRect(sx, 0, Math.max(1, dpr), H);
      for (const p of pins) {
        if (k >= lastK ? (p.x > lastK && p.x <= k) : (p.x > lastK || p.x <= k)) {
          p.el.classList.remove('blip'); void p.el.offsetWidth; p.el.classList.add('blip');
        }
      }
      lastK = k;
    }
    function frame(t) {
      raf = requestAnimationFrame(frame);
      if (document.hidden || win.minimized || t - lastT < 33) return;
      lastT = t;
      paint(t);
    }

    // ---------------------------------------------------------------- данные
    function describe(s) {
      if (selected === '@') {
        const w = s?.weather;
        const out = [h('b', {}, `🌸 Здесь живёт Сервер-тян: ${w?.city || 'Хельсинки'}.`),
          s ? ` Не спит уже ${fmtUptime(s.uptime, true)}.` : '', w ? ` За окном ${w.temp > 0 ? '+' : ''}${Math.round(w.temp)}°.` : ''];
        if (!hasPart('washer')) {
          out.push(' Под стойкой что-то блестит… ',
            h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--lemon)' }, onclick: () => { findPart('washer'); lastKey = ''; update(live.snap); } }, '🔦 Заглянуть под стойку'));
        } else out.push(' Под стойкой чисто: шайбу ты уже забрал.');
        return out;
      }
      const p = pins.find(x => x.cc === selected);
      if (!p) return ['Нажми на точку или на строку в списке — расскажу подробнее. Светлые точки — там сейчас день, тусклые — ночь.'];
      const ms = Math.max(1, Math.round(p.km / 100));
      return [h('i', { class: 'flag' }, flag(p.cc)), ' ', h('b', {}, countryName(p.cc)), `: ${p.n} ${plural(p.n, ['гость', 'гостя', 'гостей'])}. `,
        p.km < 150 ? 'Это соседняя стойка, считай.' : `До Сервер-тян примерно ${num(Math.round(p.km / 10) * 10)} км: свет по оптоволокну сбегает туда и обратно за ≈${ms} мс. Настоящий пинг больше — кабель лежит не по прямой.`];
    }

    function update(s) {
      const raw = demo() && !s?.local ? demoCountries() : (s?.countries || []);
      const known = raw.filter(([cc]) => cc && CENTER[cc]);
      const lost = raw.filter(([cc]) => !cc || !CENTER[cc]).reduce((a, [, n]) => a + n, 0);
      const online = demo() && !s?.local ? raw.reduce((a, [, n]) => a + n, 0) : (s?.online ?? 0);
      hud.replaceChildren('РАДАР ГОСТЕЙ', h('span', {}, 'UTC ', h('b', {}, new Date().toISOString().slice(11, 16))),
        h('span', {}, 'на связи ', h('b', {}, String(online))), h('span', {}, 'стран ', h('b', {}, String(known.length))));
      const key = JSON.stringify(raw) + selected + online + (atlas ? Object.keys(atlas).length : '') + hasPart('washer') + live.mode;
      if (key === lastKey) return;
      lastKey = key;
      const solo = !demo() && online <= 1 && known.length === 1;
      if (selected && selected !== '@' && !known.some(([cc]) => cc === selected)) selected = null;

      const old = new Map(pins.map(p => [p.cc, p]));
      pins = known.map(([cc, n]) => {
        const { x, y } = pos(CENTER[cc]);
        const el = h('button', { class: 'rd-pin' + (cc === selected ? ' sel' : ''), type: 'button', 'aria-label': `${countryName(cc)}: ${n}`, style: { left: x * 100 + '%', top: y * 100 + '%' } },
          h('i', { class: 'rd-ring' }), h('i', { class: 'rd-hit' }), h('span', { class: 'rd-dot' }),
          h('span', { class: 'rd-tag' }, h('i', { class: 'flag' }, flag(cc)), solo ? ' это ты' : n > 1 ? ` ×${n}` : ''));
        el.addEventListener('click', () => { selected = selected === cc ? null : cc; lastKey = ''; update(live.snap); });
        return { cc, n, x, y, el, km: distKm(CENTER[cc], SERVER), phase: old.get(cc)?.phase ?? Math.random() };
      });
      const seen = atlas ? Object.keys(atlas).filter(cc => CENTER[cc] && !known.some(([k]) => k === cc)).map(cc => {
        const { x, y } = pos(CENTER[cc]);
        return h('i', { class: 'rd-seen', style: { left: x * 100 + '%', top: y * 100 + '%' } });
      }) : [];
      serverPin.classList.toggle('sel', selected === '@');
      pinsEl.replaceChildren(...seen, ...pins.map(p => p.el), serverPin);
      fill(info, describe(s));

      fill(nowEl,
        h('div', { class: 'rd-h' }, '📡 Сейчас на радаре', demo() ? h('span', { class: 'chip' }, 'демо') : null),
        pins.length ? h('ul', { class: 'rd-list' }, pins.map(p => h('li', {}, h('button', { type: 'button', class: p.cc === selected ? 'on' : '', onclick: () => p.el.click() },
          h('i', { class: 'flag' }, flag(p.cc)), h('b', {}, countryName(p.cc) + (solo ? ' — это ты 👋' : '')),
          h('span', {}, `${p.n} ${plural(p.n, ['гость', 'гостя', 'гостей'])}`),
          h('span', { class: 'muted' }, `${num(Math.round(p.km / 10) * 10)} км`)))))
          : h('p', { class: 'muted rd-empty' }, online ? 'Гости есть, но откуда они — непонятно: страна не определилась.' : 'На радаре тихо. Даже лишний болтик не шевелится.'),
        lost && pins.length ? h('p', { class: 'muted rd-empty' }, `И ещё ${lost} без флага: страна не определилась.`) : null);

      if (atlas) {
        const list = Object.entries(atlas).sort((a, b) => b[1] - a[1]);
        atlasEl.hidden = !list.length;
        atlasEl.replaceChildren(
          h('div', { class: 'rd-h' }, `🗺️ Атлас: за всё время к Сервер-тян заходили из ${list.length} ${plural(list.length, ['страны', 'стран', 'стран'])}`),
          h('div', { class: 'rd-flags' }, list.map(([cc, n]) => h('span', { title: `${countryName(cc)}: ${num(n)} ${plural(n, ['визит', 'визита', 'визитов'])}` }, h('i', { class: 'flag' }, flag(cc)), h('small', {}, num(n))))));
      } else atlasEl.hidden = true;
      if (still) paint(0);
    }

    async function loadAtlas() {
      if (demo()) { atlas = DEMO_ATLAS; lastKey = ''; return update(live.snap); }
      if (apiLevel() < 2) return;
      try {
        const r = await fetch('api/atlas', { cache: 'no-store' });
        if (!r.ok) return;
        const j = await r.json();
        if (j && j.countries && typeof j.countries === 'object') { atlas = j.countries; lastKey = ''; update(live.snap); }
      } catch { /* атлас не обязателен */ }
    }

    const ro = new ResizeObserver(drawBase); ro.observe(map);
    const dayTimer = setInterval(drawBase, 60000);
    const atlasTimer = setInterval(loadAtlas, 300000);
    const offSnap = bus.on('snap', update);
    const offMode = bus.on('mode', () => { atlas = null; lastKey = ''; loadAtlas(); update(live.snap); });
    const offQuest = bus.on('quest', () => { lastKey = ''; update(live.snap); });
    update(live.snap);
    // первый снимок мог ещё не прийти — тогда атлас подтянется вместе с ним
    let atlasTried = false;
    const offFirst = bus.on('snap', () => { if (!atlasTried && apiLevel() >= 1) { atlasTried = true; loadAtlas(); } });
    if (live.snap || demo()) { atlasTried = true; loadAtlas(); }
    if (!still) raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); clearInterval(dayTimer); clearInterval(atlasTimer); offSnap(); offMode(); offQuest(); offFirst(); };
  },
});
