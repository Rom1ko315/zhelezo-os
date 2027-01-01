// Полёт над городом данных: сценка терминала. Скачивается, только когда понадобилась. Всё нарисовано кодом.
// host — окно терминала, stop() — пора ли закончить раньше. → true, если досмотрели
import { h, sleep, reducedMotion } from '../util.js';
import { tone, noise } from '../sound.js';
import { needCss } from '../extra.js';

const GLYPH = '0123456789ABCDEF<>/#$%ЖЕЛЕЗО', HUE = ['#39f3ff', '#ff4fd8', '#8f7bff', '#5dff9b'];
const LINES = ['ДОЗВОН… 28 800 БОД… ЕСТЬ НЕСУЩАЯ', 'МЕЙНФРЕЙМ ОТВЕЧАЕТ', 'ИДЁМ НИЗКО, МЕЖДУ БАШНЯМИ', 'КАТАЛОГ «МУСОР»: ТЁПЛЫЙ', 'ДОСТУП: ЭЛИТА'];
const BASS = [55, 55, 110, 55, 65, 55, 98, 82];
const seed = n => { let x = Math.imul(n ^ 0x9e3779b9, 2654435761) >>> 0; return () => (x = Math.imul(x ^ x >>> 15, 2246822519) + 0x6d2b79f5 >>> 0) / 4294967296; };

export async function city(host, stop = () => false) {
  needCss('css/wow-city.css');
  const cv = h('canvas', { class: 'city', 'aria-hidden': 'true' }), cap = h('div', { class: 'city-cap', role: 'status' }), box = h('div', { class: 'city-box', style: { top: host.scrollTop + 'px', bottom: 'auto', height: host.clientHeight + 'px' } }, cv, cap); host.append(box);
  const calm = reducedMotion(), dpr = Math.min(2, devicePixelRatio || 1), W = cv.width = Math.max(320, box.clientWidth) * dpr, H = cv.height = Math.max(200, box.clientHeight) * dpr, c = cv.getContext('2d'), F = W * 0.62, LONG = calm ? 3200 : 9000;
  const R = seed(1995), towers = []; for (let z = 0; z < 26; z++) for (const x of [-4, -3, -2, -1, 1, 2, 3, 4]) if (R() < 0.82) towers.push({ x: x * 2.5 + (x < 0 ? -0.2 : 0.2), z: z * 2.6, w: 1.5 + R() * 0.5, y: 1.2 + R() * R() * 7 + (Math.abs(x) > 2 ? 1.5 : 0), c: HUE[Math.floor(R() * HUE.length)], s: Math.floor(R() * 99) });
  const DEEP = 26 * 2.6, t0 = performance.now(); let beat = -1, line = -1;
  const draw = t => {
    const k = t / 1000, cz = calm ? 4 : k * 7.5, cx = calm ? 0 : Math.sin(k * 0.8) * 1.1, cy = calm ? 2.6 : 2.5 + Math.sin(k * 0.55) * 1.3, roll = calm ? 0 : Math.cos(k * 0.8) * 0.07;
    c.setTransform(1, 0, 0, 1, 0, 0); const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#05010f'); g.addColorStop(0.5, '#1c0a4a'); g.addColorStop(0.56, '#40106b'); g.addColorStop(1, '#04010c'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.translate(W / 2, H * 0.52); c.rotate(roll);
    const P = (x, y, z) => { const q = F / Math.max(0.25, z); return [(x - cx) * q, (cy - y) * q]; }, quad = a => { c.beginPath(); a.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); };
    // пол: сетка дорожек
    c.lineWidth = dpr; c.strokeStyle = 'rgba(120,90,255,.35)'; c.beginPath(); for (let x = -14; x <= 14; x += 2) { c.moveTo(...P(x, 0, 0.5)); c.lineTo(...P(x, 0, 60)); } for (let i = 0; i < 26; i++) { const z = i * 2.6 - cz % 2.6 + 0.6; if (z > 0.4) { c.moveTo(...P(-16, 0, z)); c.lineTo(...P(16, 0, z)); } } c.stroke();
    const view = towers.map(o => ({ o, z: ((o.z - cz) % DEEP + DEEP) % DEEP })).filter(q => q.z > 0.9).sort((a, b) => b.z - a.z);
    for (const { o, z } of view) {
      const a = Math.min(1, (DEEP - z) / 22) * Math.min(1, (z - 0.9) / 1.2), x0 = o.x - o.w / 2, x1 = o.x + o.w / 2, near = z, far = z + o.w, side = o.x < cx ? x1 : x0; if (a <= 0.02) continue;
      c.globalAlpha = a * 0.5; c.fillStyle = '#0b0530'; quad([P(side, 0, near), P(side, o.y, near), P(side, o.y, far), P(side, 0, far)]); c.fill(); c.globalAlpha = a * 0.62; quad([P(x0, 0, near), P(x0, o.y, near), P(x1, o.y, near), P(x1, 0, near)]); c.fill(); c.globalAlpha = a * 0.16; c.fillStyle = o.c; c.fill();
      c.globalAlpha = a; c.strokeStyle = o.c; c.lineWidth = Math.max(1, Math.min(3, 7 / z)) * dpr; c.stroke(); quad([P(side, 0, near), P(side, o.y, near), P(side, o.y, far), P(side, 0, far)]); c.stroke();
      const fs = F / z * 0.24; if (fs > 4 * dpr && fs < 90 * dpr) { c.fillStyle = o.c; c.font = `${fs}px "PT Mono", monospace`; const n = Math.max(1, Math.floor(o.w / 0.16)), sh = calm ? 0 : Math.floor(k * 5) + o.s; for (let r = 0, y = o.y - 0.3; y > 0.1; r++, y -= 0.34) { if ((r * 7 + o.s) % 5 === 0) continue; let s = ''; for (let i = 0; i < n; i++) s += GLYPH[(i * 5 + r * 11 + sh + o.s) % GLYPH.length]; const [X, Y] = P(x0 + 0.08, y, near); c.globalAlpha = a * (0.45 + ((r + sh) % 4) * 0.14); c.fillText(s, X, Y); } }
    }
    c.globalAlpha = 1;
  };
  let done = true;
  while (true) {
    const t = performance.now() - t0; if (t > LONG) break; if (stop() || !box.isConnected) { done = false; break; } draw(t);
    const q = Math.min(LINES.length - 1, Math.floor(t / (LONG / (LINES.length + 0.4)))); if (q !== line) { line = q; cap.textContent = LINES[q]; cap.classList.toggle('big', q === LINES.length - 1); }
    const b = Math.floor(t / 140); if (!calm && b !== beat) { beat = b; tone(BASS[b % 8] * (b % 32 > 23 ? 1.5 : 1), 0.12, { type: 'sawtooth', vol: 0.05, slide: 40 }); if (b % 4 === 0) tone(120, 0.1, { type: 'sine', vol: 0.14, slide: 40 }); if (b % 4 === 2) noise(0.04, { vol: 0.035, hp: 6000 }); if (b % 8 === 3) tone([523, 659, 784, 988][(b >> 3) % 4], 0.18, { type: 'square', vol: 0.025 }); }
    await (calm ? sleep(120) : new Promise(r => { const id = setTimeout(r, 120); requestAnimationFrame(() => { clearTimeout(id); r(); }); }));
  }
  box.remove(); return done;
}
