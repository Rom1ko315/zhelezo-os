// Присутствие: курсоры других гостей на рабочем столе и флаги стран
import { $, h, bus, settings } from './util.js';
import { live, cursorsConnect, cursorSend } from './api.js';

export function flag(cc) {
  if (!cc || !/^[A-Z]{2}$/.test(cc)) return '🏳️';
  return String.fromCodePoint(...[...cc].map(c => 0x1F1E6 + c.charCodeAt(0) - 65));
}
let names = null;
export function countryName(cc) {
  try { names = names || new Intl.DisplayNames(['ru'], { type: 'region' }); return names.of(cc) || cc; } catch { return cc; }
}

const COLORS = ['lemon', 'mint', 'sky', 'grape', 'peach', 'sakura'];
const FAN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#fffaf5" stroke="#2b2140" stroke-width="2"/><path d="M12 12 C12 6 15 3 17 4 C18 7 15 10 12 12Z M12 12 C18 12 21 15 20 17 C17 18 14 15 12 12Z M12 12 C12 18 9 21 7 20 C6 17 9 14 12 12Z M12 12 C6 12 3 9 4 7 C7 6 10 9 12 12Z" fill="var(--fan,#ffb7d5)" stroke="#2b2140" stroke-width="1.2"/><circle cx="12" cy="12" r="2.2" fill="#2b2140"/></svg>';

export function initPresence() {
  const layer = h('div', { id: 'cursors', 'aria-hidden': 'true' });
  $('#desktop').append(layer);
  const els = new Map();

  bus.on('cursors', list => {
    // настоящие курсоры включены по умолчанию (cursorsShow), имитируемые в автономном режиме — выключены (cursorsSim)
    if (!(live.mode === 'live' ? settings.cursorsShow : settings.cursorsSim)) { layer.replaceChildren(); els.clear(); return; }
    const seen = new Set();
    const W = layer.clientWidth, H = layer.clientHeight;
    for (const [id, nick, x, y, cc] of list) {
      seen.add(id);
      let el = els.get(id);
      if (!el) {
        const col = COLORS[parseInt(id.slice(0, 4), 16) % COLORS.length];
        el = h('div', { class: 'gcur', style: { '--c': `var(--${col})`, '--fan': `var(--${col})` }, html: FAN });
        el.append(h('span', {}, h('i', { class: 'flag' }, flag(cc)), ' ', nick));
        layer.append(el); els.set(id, el);
      }
      el.style.transform = `translate(${Math.round(x * W)}px, ${Math.round(y * H)}px)`;
    }
    for (const [id, el] of els) if (!seen.has(id)) { el.remove(); els.delete(id); }
  });

  // свой курсор: отправляем только мышь и только когда рабочий стол на экране
  $('#desktop').addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || !settings.cursorsShare || document.body.dataset.stage !== 'desktop') return;
    cursorSend(e.clientX / innerWidth, e.clientY / innerHeight);
  }, { passive: true });

  // флаги гостей в трее
  const tray = $('#trayOnline');
  const flags = h('span', { id: 'trayFlags', class: 'flag' });
  tray.after(flags);
  bus.on('snap', s => {
    const cs = (s.countries || []).filter(([cc]) => cc);
    flags.textContent = cs.slice(0, 5).map(([cc]) => flag(cc)).join('');
    flags.title = cs.map(([cc, n]) => `${countryName(cc)}: ${n}`).join('\n') || '';
  });

  const go = () => { if (live.mode === 'live') cursorsConnect(); };
  go();
  bus.on('mode', go);
}
