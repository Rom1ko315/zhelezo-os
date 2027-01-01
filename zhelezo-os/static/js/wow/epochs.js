// Машина времени: вся ЖелезоOS переодевается в 1986, 1995, 2007 или 2099 год и возвращается обратно.
// Эпоха — это атрибут data-epoch на <html> и стили css/wow-epochs.css; логика окон, тема и обои гостя не меняются, поэтому
// «Сейчас» возвращает всё как было. Стили тяжёлые и грузятся, только когда понадобились.
// Картинки значков для 1986 и 1995 рисуем сами: эмодзи на маленьком холсте, потом палитра тех лет.
// Звуки: sfx — общий объект, программы зовут его методы по имени, поэтому на время эпохи методы подменяются.
// Событие bus: epoch { id, year, was }. Хранилище: osEpoch (эпоха), osEpochTube (цвет трубки 1986 года). Ключ zos:epoch занят
// хранителем мира, сюда его не писать.
import { $, $$, h, bus, store, settings, toast, clamp, sleep, reducedMotion } from '../util.js';
import { sfx, tone, noise } from '../sound.js';
import { registerApp, open } from '../wm.js';
import { addIcon, addCommand, onSettings, refreshSettings, fieldset, buttonRow, loop } from './kit.js';

const root = document.documentElement;
const YEAR = new Date().getFullYear();

export const ERAS = [
  { id: '1986', year: 1986, name: 'Текстовый режим', brand: 'ЖелезоDOS 3.30', line: '640 килобайт и два цвета: чёрный и тот, который светится.', hi: 'Мышь отпускать необязательно: её почти ни у кого нет.' },
  { id: '1995', year: 1995, name: 'Серые окна', brand: 'ЖелезоOS 95', line: 'Всё серое, выпуклое и просит перезагрузки.', hi: 'Теперь питание компьютера можно отключить. Но зачем?' },
  { id: '2007', year: 2007, name: 'Стекло и глянец', brand: 'ЖелезоOS Аврора', line: 'Окна прозрачные. Видеокарта уже тёплая.', hi: 'Индекс производительности: 1,0. Зато как блестит.' },
  { id: 'now', year: YEAR, name: 'Сейчас', brand: 'ЖелезоOS', line: 'Тот вид, с которым ты пришёл. Тема и обои на месте.', hi: 'Дома. Никто и не заметил, что тебя не было.' },
  { id: '2099', year: 2099, name: 'Голограмма', brand: 'ЖелезоOS ∞', line: 'Окна из света. Болтиков нет, и всем их не хватает.', hi: 'Термопаста теперь в таблетках. Сервер-тян передаёт привет себе.' },
];
const eraOf = id => ERAS.find(e => e.id === id);
let cur = 'now', busy = false, want = null;
let tube = store.get('osEpochTube', 'amber') === 'green' ? 'green' : 'amber';
export const epoch = () => cur;

// ------------------------------------------------------------------ стили
let css = null;
const needStyle = () => css ||= new Promise(ok => {
  const l = h('link', { rel: 'stylesheet', href: 'css/wow-epochs.css', onload: () => ok(true), onerror: () => { l.remove(); css = null; ok(false); } });
  document.head.append(l);
});

// ------------------------------------------------------------------ пиксельные значки
const ART = new Map();
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function pixelArt(emoji, size, mode) {
  const key = `${mode}:${size}:${emoji}`;
  if (ART.has(key)) return ART.get(key);
  const big = h('canvas', { width: 128, height: 128 }), b = big.getContext('2d');
  b.font = '104px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
  b.textAlign = 'center'; b.textBaseline = 'alphabetic'; b.fillStyle = '#888';
  const m = b.measureText(emoji), up = m.actualBoundingBoxAscent || 90, down = m.actualBoundingBoxDescent || 20;
  b.fillText(emoji, 64, 64 + (up - down) / 2);
  const cv = h('canvas', { width: size, height: size }), c = cv.getContext('2d', { willReadFrequently: true });
  c.imageSmoothingQuality = 'high';
  c.drawImage(big, 0, 0, 128, 128, 1, 1, size - 2, size - 2);
  const img = c.getImageData(0, 0, size, size), d = img.data, n = size * size;
  const solid = new Uint8Array(n), lum = new Float32Array(n);
  let lo = 1, hi = 0;
  for (let i = 0; i < n; i++) {
    solid[i] = d[i * 4 + 3] > 110 ? 1 : 0;
    lum[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255;
    if (solid[i]) { lo = Math.min(lo, lum[i]); hi = Math.max(hi, lum[i]); }
  }
  const at = (x, y) => x >= 0 && y >= 0 && x < size && y < size && solid[y * size + x];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, o = i * 4;
    let rgb = null;
    if (mode === 'mono') {            // одноцветный монитор: точка либо горит, либо нет, полутона — шахматкой
      if (solid[i]) {
        const edge = !at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1);
        const v = (lum[i] - lo) / (hi - lo || 1);
        if (edge || v > (BAYER[(y % 4) * 4 + x % 4] + 0.5) / 16) rgb = [255, 255, 255];
        else rgb = [16, 16, 16];
      }
    } else if (solid[i]) {            // палитра 6×6×6 с лёгкой шахматкой, как у значков на 256 цветов
      const k = ((x + y) % 2 ? 1 : -1) * 7;
      rgb = [0, 1, 2].map(j => clamp(Math.round((d[o + j] + k) / 51) * 51, 0, 255));
    } else if (at(x - 1, y) || at(x, y - 1)) rgb = [0, 0, 0];
    else if (at(x + 1, y) || at(x, y + 1)) rgb = [88, 88, 88];
    if (rgb) { d[o] = rgb[0]; d[o + 1] = rgb[1]; d[o + 2] = rgb[2]; }
    d[o + 3] = rgb ? 255 : 0;
  }
  c.putImageData(img, 0, 0);
  const url = `url(${cv.toDataURL()})`;
  ART.set(key, url);
  return url;
}
const ICONS_AT = [['#icons .ico', 24], ['#windows .win-ico', 16], ['#taskWindows .tbtn>span:first-child', 16], ['#startmenu .sm-item .i', 16], ['#startBtn>span', 16]];
function paintIcons() {
  const mode = cur === '1986' ? 'mono' : cur === '1995' ? 'c256' : '';
  for (const [sel, size] of ICONS_AT) for (const el of $$(sel)) {
    if (!mode) { el.style.removeProperty('--ep-i'); continue; }
    const t = el.textContent.trim();
    if (t) el.style.setProperty('--ep-i', pixelArt(t, size, mode));
  }
}
let paintT = 0;
const watcher = new MutationObserver(() => { if (!paintT) paintT = requestAnimationFrame(() => { paintT = 0; paintIcons(); }); });
function watchIcons(on) {
  watcher.disconnect();
  if (on) for (const s of ['#icons', '#windows', '#taskWindows', '#startmenu']) watcher.observe($(s), { childList: true });
}

// ------------------------------------------------------------------ одноцветная трубка: яркость картинки × цвет люминофора
const TUBES = { amber: [1, 0.714, 0.259], green: [0.43, 1, 0.52] };
function monoDefs() {
  if ($('#ep-defs')) return;
  // сначала яркость (с запасом: янтарный текст должен остаться в полную силу), потом цвет; за один шаг белое уходило бы в жёлтый
  const row = '0.285 0.958 0.097 0 0 ';
  document.body.append(h('div', { id: 'ep-defs', 'aria-hidden': 'true', html: `<svg width="0" height="0">${Object.entries(TUBES).map(([id, c]) =>
    `<filter id="ep-${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${row.repeat(3)}0 0 0 1 0"/><feColorMatrix type="matrix" values="${
      c.map((k, i) => `${[0, 1, 2].map(j => (i === j ? k : 0)).join(' ')} 0 ${(k * 0.012).toFixed(4)}`).join(' ')} 0 0 0 1 0"/></filter>`).join('')}</svg>` }));
}

// ------------------------------------------------------------------ звуки эпох
const OWN = { ...sfx };
const bell = (f, dur, vol, at = 0) => { tone(f, dur, { type: 'sine', vol, at }); tone(f * 2.76, dur * 0.5, { type: 'sine', vol: vol * 0.35, at }); tone(f * 5.4, dur * 0.25, { type: 'sine', vol: vol * 0.16, at }); };
const pc = (...notes) => { let at = 0; for (const [f, d] of notes) { if (f) tone(f, d, { type: 'square', vol: 0.055, at }); at += d; } };      // один голос: двух нот сразу PC-спикер не умел
const air = (fs, dur, vol, step = 0.07) => fs.forEach((f, i) => { tone(f, dur, { type: 'sine', vol, at: i * step }); tone(f * 2.003, dur * 0.8, { type: 'triangle', vol: vol * 0.22, at: i * step }); });
const VOICES = {
  1986: {
    click: () => pc([1900, 0.012]), open: () => pc([440, 0.05], [660, 0.05], [880, 0.06]), close: () => pc([880, 0.05], [440, 0.07]),
    minimize: () => pc([500, 0.04], [330, 0.05]), error: () => pc([110, 0.35]), notify: () => pc([1000, 0.09], [0, 0.05], [1000, 0.09]),
  },
  1995: {
    click: () => noise(0.008, { vol: 0.07, hp: 2400 }), open: () => bell(1046, 0.16, 0.09), close: () => bell(784, 0.16, 0.08),
    minimize: () => { for (let i = 0; i < 5; i++) noise(0.018, { vol: 0.07, at: i * 0.028, hp: 900 + i * 500, lp: 5000 }); },
    error: () => [262, 330, 392, 523].forEach(f => bell(f, 0.55, 0.06)), notify: () => bell(1318, 0.6, 0.13),
  },
  2007: {
    click: () => { noise(0.02, { vol: 0.035, hp: 4200 }); tone(2100, 0.02, { type: 'sine', vol: 0.03 }); }, open: () => air([587, 880], 0.32, 0.07), close: () => air([880, 587], 0.3, 0.06),
    minimize: () => tone(780, 0.24, { type: 'sine', vol: 0.08, slide: 390 }), error: () => air([311, 233], 0.5, 0.11, 0.11), notify: () => air([784, 1175, 1568], 0.55, 0.07, 0.09),
  },
  2099: {
    click: () => tone(3200, 0.05, { type: 'sine', vol: 0.05, slide: 5200 }), open: () => { tone(240, 0.28, { type: 'sine', vol: 0.1, slide: 1900 }); tone(2400, 0.3, { type: 'sine', vol: 0.025, at: 0.1 }); },
    close: () => tone(1900, 0.24, { type: 'sine', vol: 0.09, slide: 200 }), minimize: () => tone(1100, 0.2, { type: 'triangle', vol: 0.07, slide: 160 }),
    error: () => { tone(220, 0.4, { type: 'sawtooth', vol: 0.05, slide: 90 }); tone(233, 0.4, { type: 'sine', vol: 0.1, slide: 95 }); },
    notify: () => [1480, 1865, 2489].forEach((f, i) => tone(f, 0.3, { type: 'sine', vol: 0.07, at: i * 0.06, slide: f * 1.01 })),
  },
};

// ------------------------------------------------------------------ переодевание
function dress(id) {
  const was = cur, e = eraOf(id);
  cur = id;
  if (id === 'now') { delete root.dataset.epoch; delete root.dataset.epTube; root.style.removeProperty('--ep-brand'); if (!root.getAttribute('style')) root.removeAttribute('style'); }
  else { root.dataset.epoch = id; root.dataset.epTube = tube; root.style.setProperty('--ep-brand', JSON.stringify(e.brand)); }
  Object.assign(sfx, OWN, VOICES[id]);
  if (id === '1986') monoDefs();
  watchIcons(id === '1986' || id === '1995');
  paintIcons();
  // высота панели задач другая: окнам надо подвинуться; графики и холсты берут цвета из переменных и перерисуются по settings
  dispatchEvent(new Event('resize'));
  bus.emit('settings', settings);
  refreshSettings();
  bus.emit('epoch', { id, year: e.year, was });
}

// Перемотка: стол трясёт и тянет, как ленту, поверх бегут полосы и годы. В середине, под полосами, меняется одежда
async function warp(id) {
  const a = eraOf(cur).year, b = eraOf(id).year, back = b < a;
  const cv = h('canvas', { width: 240, height: 150 }), num = h('b', {}, String(a));
  const box = h('div', { class: 'ep-warp', role: 'status', 'aria-label': `Перемотка: ${b} год` }, cv,
    h('div', { class: 'ep-year' }, h('small', {}, back ? '◀◀ ПЕРЕМОТКА' : 'ВПЕРЁД ▶▶'), num));
  const c = cv.getContext('2d'), desk = $('#desktop'), DUR = 1250, MID = 0.5;
  $('#screen').append(box);
  noise(1.15, { vol: 0.13, hp: 700, lp: 5200 });
  tone(back ? 1500 : 180, 1.1, { type: 'sawtooth', vol: 0.035, slide: back ? 140 : 1700 });
  for (let i = 0; i < 16; i++) tone(back ? 900 - i * 30 : 420 + i * 30, 0.018, { vol: 0.03, at: i * 0.066 });
  const s = back ? 1 : -1;
  const move = desk.animate([
    { transform: 'none', filter: 'none' },
    { transform: `translateX(${8 * s}px) skewX(${-3 * s}deg)`, filter: 'saturate(1.5)', offset: 0.12 },
    { transform: `translateX(${-16 * s}px) skewX(${9 * s}deg) scale(1.06,.97)`, filter: 'blur(1px) hue-rotate(40deg)', offset: 0.3 },
    { transform: `translateX(${24 * s}px) skewX(${-14 * s}deg) scale(1.16,.9)`, filter: 'blur(4px) hue-rotate(140deg)', offset: MID },
    { transform: `translateX(${-14 * s}px) skewX(${7 * s}deg) scale(1.05,.97)`, filter: 'blur(1.5px) hue-rotate(300deg)', offset: 0.72 },
    { transform: 'none', filter: 'hue-rotate(360deg)' }], { duration: DUR, easing: 'linear' });
  let changed = false;
  await new Promise(done => {
    const t0 = performance.now();
    const change = () => { if (!changed) { changed = true; dress(id); } };
    const stop = loop(() => {
      const p = Math.min(1, (performance.now() - t0) / DUR), k = p * p * (3 - 2 * p), force = Math.sin(Math.PI * p);
      num.textContent = String(Math.round(a + (b - a) * clamp((k - 0.08) / 0.8, 0, 1)));
      box.style.setProperty('--f', force.toFixed(3));
      c.clearRect(0, 0, 240, 150);
      // полосы ленты: едут вверх или вниз, в середине гуще. Яркость ровная, вспышек нет
      for (let i = 0; i < 26; i++) {
        const y = ((i * 37.7 + s * p * 460) % 170 + 170) % 170 - 10, hh = 1 + (i * 7 % 5);
        c.fillStyle = ['#9fd8ff', '#ffb7d5', '#1b1430', '#fff3a8', '#120e1c'][i % 5];
        c.globalAlpha = force * (0.18 + (i % 4) * 0.13);
        c.fillRect(0, y, 240, hh);
      }
      c.globalAlpha = force * 0.5;
      for (let i = 0; i < 90; i++) { c.fillStyle = i % 2 ? '#fff' : '#120e1c'; c.fillRect(Math.random() * 240, Math.random() * 150, 3 + Math.random() * 22, 1); }
      if (p >= MID) change();
      if (p >= 1) { done(); return false; }
    });
    setTimeout(() => { stop(); change(); done(); }, DUR + 1500);      // вкладку спрятали посреди пути: всё равно доезжаем
  });
  move.cancel();
  box.remove();
  sfx.notify();
}

export async function setEpoch(id, { quiet = false } = {}) {
  if (!eraOf(id)) return false;
  if (busy) { want = id; return true; }
  if (id === cur) return true;
  busy = true;
  store.set('osEpoch', id);
  try {
    if (!await needStyle()) { toast({ icon: '⏳', title: 'Машина времени не завелась', text: 'Не загрузились стили. Проверь интернет и дёрни рычаг ещё раз.' }); store.set('osEpoch', cur); return false; }
    if (quiet || reducedMotion() || document.hidden || document.body.dataset.stage !== 'desktop') dress(id); else await warp(id);
  } finally { busy = false; }
  const next = want; want = null;
  if (next && next !== cur) return setEpoch(next, { quiet });
  if (!quiet) { const e = eraOf(cur); toast({ icon: '⏳', title: `${e.year} год. ${e.name}`, text: e.hi }); }
  return true;
}
function setTube(t) {
  tube = t === 'green' ? 'green' : 'amber';
  store.set('osEpochTube', tube);
  if (cur !== 'now') root.dataset.epTube = tube;
  bus.emit('settings', settings);
  refreshSettings();
  bus.emit('epoch:tube', tube);
}

// ------------------------------------------------------------------ картинки эпох для пульта и Панели управления
const PICS = {
  1986: '<rect width="96" height="64" fill="#0b0700"/><path d="M8.500 7.500h79v42h-79zM11.500 10.500h73v36h-73z" fill="none" stroke="#ffb642"/><path d="M30 9h36" stroke="#0b0700" stroke-width="6"/><path d="M34 9h28M17 18h26M17 24h40M17 30h18M17 36h9" stroke="#ffb642" stroke-width="3" stroke-dasharray="3 1"/><path d="M29 34h5v4h-5z" fill="#ffb642"/><path d="M4 57h14v5H4zM22 57h14v5H22zM40 57h14v5H40z" fill="#c98018"/>',
  1995: '<rect width="96" height="64" fill="#008080"/><path d="M14 8h66v40H14z" fill="#c0c0c0"/><path d="M14 48V8h66" fill="none" stroke="#fff" stroke-width="1.500"/><path d="M80 8v40H14" fill="none" stroke="#202020" stroke-width="1.500"/><path d="M16.500 10.500h61v7h-61z" fill="#000080"/><path d="M70 12h6v4h-6zM63 12h6v4h-6z" fill="#c0c0c0"/><path d="M18 20.500h58v24H18z" fill="#fff" stroke="#808080"/><path d="M22 26h30M22 31h40M22 36h22" stroke="#000" stroke-width="1.500"/><path d="M0 54h96v10H0z" fill="#c0c0c0"/><path d="M0 54.500h96M3 62v-6h17" fill="none" stroke="#fff"/><path d="M3 62.500h17v-6" fill="none" stroke="#202020"/><path d="M6 57.500h3v3H6z" fill="#e0407f"/><path d="M11 59h6" stroke="#000" stroke-width="1.500"/>',
  2007: '<defs><linearGradient id="epA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#062a4f"/><stop offset=".5" stop-color="#0f8a8f"/><stop offset="1" stop-color="#0a2c56"/></linearGradient><linearGradient id="epB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".5" stop-color="#cfe9ff" stop-opacity=".45"/><stop offset="1" stop-color="#9fd0f5" stop-opacity=".5"/></linearGradient></defs><rect width="96" height="64" fill="url(#epA)"/><path d="M-4 46C22 20 46 60 100 8v14C52 66 26 32-4 58z" fill="#9dffcf" opacity=".45"/><rect x="16" y="8" width="64" height="40" rx="4" fill="url(#epB)" stroke="#fff" stroke-opacity=".7"/><rect x="19" y="17" width="58" height="28" fill="#fff"/><path d="M66 8.500h12v5H66z" fill="#d8432f"/><path d="M24 24h26M24 30h38M24 36h20" stroke="#6b86a3" stroke-width="2"/><path d="M0 54h96v10H0z" fill="#0a1118" opacity=".85"/><path d="M0 54h96v4H0z" fill="#fff" opacity=".22"/><circle cx="9" cy="58" r="7" fill="#1c66b8" stroke="#bfe6ff"/><ellipse cx="9" cy="55" rx="5" ry="3" fill="#fff" opacity=".6"/>',
  now: '<rect width="96" height="64" fill="#9fd8ff"/><path d="M6 6h.1M18 6h.1M88 14h.1M88 30h.1M6 22h.1M6 38h.1M88 46h.1" stroke="#fff" stroke-width="3" stroke-linecap="round"/><rect x="19" y="11" width="64" height="38" rx="5" fill="#2b2140"/><rect x="16.500" y="8.500" width="63" height="38" rx="5" fill="#fffaf5" stroke="#2b2140" stroke-width="2.500"/><path d="M17.500 17v-3a4 4 0 0 1 4-4.200h53a4 4 0 0 1 4 4.200v3z" fill="#ffb7d5"/><path d="M17 18h62" stroke="#2b2140" stroke-width="2"/><path d="M23 25h28M23 31h42M23 37h20" stroke="#6b5f86" stroke-width="2.500" stroke-linecap="round"/><path d="M0 54h96v10H0z" fill="#fffaf5"/><path d="M0 54h96" stroke="#2b2140" stroke-width="2"/><rect x="3" y="56.500" width="18" height="6" rx="2" fill="#b8f0d8" stroke="#2b2140" stroke-width="1.500"/>',
  2099: '<rect width="96" height="64" fill="#04101f"/><path d="M48 34L-20 64M48 34L10 64M48 34L36 64M48 34L60 64M48 34L86 64M48 34L116 64M0 40h96M0 46h96M0 54h96" stroke="#ff4fc3" stroke-width=".8" opacity=".7"/><path d="M20 8h56l6 6v32H26l-6-6z" fill="#0a3a55" fill-opacity=".75" stroke="#4fe9ff" stroke-width="1.300"/><path d="M20 17h62" stroke="#4fe9ff"/><path d="M26 12.500h18M27 24h30M27 30h42M27 36h22" stroke="#bff8ff" stroke-width="2"/><path d="M4 56h88" stroke="#4fe9ff" stroke-width="1.500"/><path d="M6 58l3-2h8l3 2-3 3H9z" fill="#ff4fc3"/>',
};
// картинки наши, данных гостя в них нет
const pic = id => h('span', { class: 'ep-pic', 'aria-hidden': 'true', html: `<svg viewBox="0 0 96 64" preserveAspectRatio="xMidYMid slice">${PICS[id]}</svg>` });

onSettings(() => {
  const btn = e => h('button', { type: 'button', class: cur === e.id ? 'on' : '', 'aria-pressed': String(cur === e.id), title: e.line, style: { padding: 0, overflow: 'hidden' }, onclick: () => setEpoch(e.id) },
    h('span', { style: { position: 'absolute', inset: 0 }, 'aria-hidden': 'true', html: `<svg viewBox="0 0 96 64" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" style="display:block">${PICS[e.id]}</svg>` }),
    h('span', { style: { position: 'relative', padding: '0 7px', margin: '0 0 3px', background: '#2b2140', color: '#fff', textShadow: 'none', lineHeight: '1.5' } }, e.id === 'now' ? 'Сейчас' : e.id));
  return fieldset('⏳ Эпоха', h('div', { class: 'walls', style: { gridTemplateColumns: 'repeat(5,minmax(0,1fr))' } }, ERAS.map(btn)),
    buttonRow(['Открыть пульт', () => open('epochs'), 'var(--lemon)'], ...(cur === '1986' ? [[tube === 'amber' ? 'Трубка: янтарная' : 'Трубка: зелёная', () => setTube(tube === 'amber' ? 'green' : 'amber'), 'var(--peach)']] : [])));
});

// ------------------------------------------------------------------ пульт
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
const BARS = { a: 'M7 3h22l-4 5H11z', b: 'M31 5v22l-3 3-2-4V10z', c: 'M31 35v22l-5-5V38l2-5z', d: 'M7 59h22l-4-5H11z', e: 'M5 35v22l5-5V38l-2-5z', f: 'M5 5v22l3 3 2-4V10z', g: 'M9 31l3-3h12l3 3-3 3H12z' };
function digits(n = 4) {
  const cells = Array.from({ length: n }, () => h('span', { html: `<svg viewBox="0 0 36 62">${Object.entries(BARS).map(([k, d]) => `<path data-s="${k}" d="${d}"/>`).join('')}</svg>` }));
  const el = h('div', { class: 'ep-digits', 'aria-hidden': 'true' }, cells);
  let shown = '';
  return { el, set(v) {
    v = String(Math.round(v)).padStart(n, '0');
    if (v === shown) return;
    shown = v;
    cells.forEach((c, i) => $$('path', c).forEach(p => p.classList.toggle('on', SEG[v[i]].includes(p.dataset.s))));
  } };
}
const FLUX = `<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="5" y="5" width="90" height="90" rx="12" fill="#1c1730" stroke="#2b2140" stroke-width="5"/>
  <g fill="none" stroke-linecap="round"><path d="M24 24L50 52M76 24L50 52M50 52V80" stroke="#4b4466" stroke-width="13"/><path class="ep-beam" d="M24 24L50 52M76 24L50 52M50 80V52" stroke="#fff3a8" stroke-width="6" stroke-dasharray="7 9"/></g>
  <g fill="#d8d2e6" stroke="#2b2140" stroke-width="3"><path d="M24 14l9 5v10l-9 5-9-5V19zM76 14l9 5v10l-9 5-9-5V19zM50 70l9 5v10l-9 5-9-5V75z"/></g><circle class="ep-core" cx="50" cy="52" r="8" fill="#ffb7d5" stroke="#2b2140" stroke-width="3"/></svg>`;

registerApp({
  id: 'epochs', title: 'Машина времени', icon: '⏳', w: 640, h: 'auto', color: 'lemon', noExplore: true,
  render(body) {
    const last = ERAS.length - 1, idx = id => ERAS.findIndex(e => e.id === id);
    let at = idx(cur), pos = at, year = ERAS[at].year, drag = null, stop = null, alive = true;
    const big = digits(), small = digits();
    const note = h('p', { class: 'ep-note', role: 'status' }), name = h('b', { class: 'ep-name' });
    const go = h('button', { class: 'ep-go', type: 'button', onclick: () => travel() }, 'Поехали');
    const cards = ERAS.map((e, i) => h('button', { class: 'ep-card', type: 'button', onclick: () => { pick(i); travel(); } }, pic(e.id), h('span', {}, e.id === 'now' ? 'Сейчас' : e.id)));
    const knob = h('div', { class: 'ep-knob', role: 'slider', tabindex: '0', 'aria-label': 'Рычаг времени', 'aria-valuemin': '0', 'aria-valuemax': String(last) }, h('i', {}), h('b', {}));
    const slot = h('div', { class: 'ep-slot' }, h('div', { class: 'ep-groove' }, ERAS.map((_, i) => h('u', { style: { left: i / last * 100 + '%' } })), knob));
    const flux = h('div', { class: 'ep-flux', html: FLUX });
    const swap = h('button', { class: 'ep-tube', type: 'button', onclick: () => setTube(tube === 'amber' ? 'green' : 'amber') }, h('i', {}), h('span', {}));
    const box = h('div', { class: 'ep-box' },
      h('div', { class: 'ep-top' },
        h('div', { class: 'ep-screen' }, h('small', {}, 'Куда едем'), big.el, name),
        flux,
        h('div', { class: 'ep-screen green' }, h('small', {}, 'За окном'), small.el, h('b', { class: 'ep-name' }, 'год'))),
      h('div', { class: 'ep-deck' }, h('div', { class: 'ep-cards' }, cards), slot),
      h('div', { class: 'ep-foot' }, note, swap, go));
    body.classList.add('ep-body');
    body.append(box);

    // цифры и ручка догоняют цель; цикл живёт, только пока им есть куда ехать
    const run = () => {
      if (stop || !alive) return;
      stop = loop(dt => {
        const ease = reducedMotion() ? 1 : 1 - Math.exp(-dt * 11), goal = drag ? drag.pos : at;
        pos += (goal - pos) * ease; year += (ERAS[at].year - year) * ease;
        if (Math.abs(goal - pos) < 0.002) pos = goal;
        if (Math.abs(ERAS[at].year - year) < 0.5) year = ERAS[at].year;
        knob.style.left = pos / last * 100 + '%';
        knob.style.setProperty('--lean', ((goal - pos) * 26).toFixed(1) + 'deg');
        big.set(year);
        if (!drag && pos === goal && year === ERAS[at].year) { stop = null; return false; }
      }, { whenVisible: box });
    };
    const show = () => {
      const e = ERAS[at];
      name.textContent = e.name; note.textContent = e.line;
      knob.setAttribute('aria-valuenow', String(at)); knob.setAttribute('aria-valuetext', `${e.year}: ${e.name}`);
      cards.forEach((c, i) => { c.classList.toggle('on', i === at); c.classList.toggle('here', ERAS[i].id === cur); c.setAttribute('aria-pressed', String(ERAS[i].id === cur)); });
      small.set(eraOf(cur).year);
      go.disabled = e.id === cur;
      go.textContent = e.id === cur ? 'Приехали' : 'Поехали';
      swap.hidden = e.id !== '1986';
      swap.dataset.t = tube; swap.lastChild.textContent = tube === 'amber' ? 'Янтарь' : 'Зелень';
      run();
    };
    const pick = i => { i = clamp(i, 0, last); if (i !== at) { at = i; tone(190, 0.05, { type: 'square', vol: 0.06, slide: 90 }); noise(0.03, { vol: 0.16, hp: 1200 }); } show(); };
    async function travel() {
      if (ERAS[at].id === cur) return;
      flux.classList.add('hot');
      tone(90, 0.35, { type: 'sawtooth', vol: 0.06, slide: 420 });
      await sleep(reducedMotion() ? 0 : 260);
      await setEpoch(ERAS[at].id);
      flux.classList.remove('hot');
      if (alive) show();
    }
    knob.addEventListener('pointerdown', e => {
      if (e.button) return;
      e.preventDefault(); knob.focus({ preventScroll: true }); knob.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x: e.clientX, from: pos, pos }; knob.classList.add('held'); run();
    });
    knob.addEventListener('pointermove', e => {
      if (drag?.id !== e.pointerId) return;
      drag.pos = clamp(drag.from + (e.clientX - drag.x) / (knob.parentNode.clientWidth || 1) * last, 0, last);
      pick(Math.round(drag.pos));
    });
    for (const ev of ['pointerup', 'pointercancel']) knob.addEventListener(ev, e => {
      if (drag?.id !== e.pointerId) return;
      drag = null; knob.classList.remove('held'); show();
      if (ev === 'pointerup') travel();
    });
    knob.addEventListener('keydown', e => {
      const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
      if (d) pick(at + d); else if (e.key === 'Home') pick(0); else if (e.key === 'End') pick(last); else if (e.key === 'Enter' || e.key === ' ') travel(); else return;
      e.preventDefault();
    });
    const offs = [bus.on('epoch', ({ id }) => { if (!drag) at = idx(id); show(); }), bus.on('epoch:tube', show)];
    knob.style.left = pos / last * 100 + '%';
    big.set(year); show();
    needStyle();
    return () => { alive = false; stop?.(); offs.forEach(f => f()); };
  },
});

addIcon({ app: 'epochs', label: 'Машина времени', icon: '⏳', c: 'lemon', after: 'settings' });
addCommand('epoch', { help: 'машина времени: epoch 1986, 1995, 2007, 2099 или now',
  async run(args, print) {
    const a = (args[0] || '').toLowerCase();
    if (!a) {
      for (const e of ERAS) print(`${e.id === cur ? '▶' : ' '} ${e.id === 'now' ? 'now ' : e.id}  ${e.name}`, e.id === cur ? 'lemon' : 'sky');
      return print('Куда едем? Например: epoch 1995', 'dim');
    }
    const id = ['now', 'сейчас', String(YEAR), 'off', 'назад'].includes(a) ? 'now' : a;
    if (!eraOf(id)) return print(`В ${/^\d{1,4}$/.test(a) ? a : 'такой'} год рычаг не достаёт. Есть 1986, 1995, 2007, 2099 и now.`, 'err');
    if (id === cur) return print('Ты уже здесь. Оглянись.', 'dim');
    print('Пристегнись и придержи болтики…', 'dim');
    if (await setEpoch(id)) print(eraOf(cur).hi, 'ok');
  } });

// ------------------------------------------------------------------ запуск, сброс, соседнее окно
bus.on('reset', () => { tube = 'amber'; if (busy || cur !== 'now') setEpoch('now', { quiet: true }); });
addEventListener('storage', e => {
  if (e.key === 'zos:osEpochTube') { tube = store.get('osEpochTube', 'amber') === 'green' ? 'green' : 'amber'; if (cur !== 'now') root.dataset.epTube = tube; bus.emit('epoch:tube', tube); }
  if (e.key === 'zos:osEpoch') { const id = store.get('osEpoch', 'now'); if (eraOf(id) && id !== cur) setEpoch(id, { quiet: true }); }
});
// эпоха запомнена: одеваемся ещё до экрана включения
const saved = store.get('osEpoch', 'now');
if (saved !== 'now' && eraOf(saved)) await setEpoch(saved, { quiet: true });
