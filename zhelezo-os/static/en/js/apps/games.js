
import { registerApp } from '../wm.js';
import { h, store, clamp, pick, isTouch } from '../util.js';
import { sfx } from '../sound.js';
import { scoresGet, scorePost, live } from '../api.js';
import { dialog } from '../wm.js';
import { unlock } from '../achievements.js';
import { findPaw, findKey, meow } from '../os12.js';

const CAP = '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="5" y="4" width="10" height="12" rx="3" fill="#5a3ea8" stroke="#2b2140" stroke-width="1.6"/><path d="M5.5 6 Q10 0.5 14.5 6" fill="#d8d3e8" stroke="#2b2140" stroke-width="1.6"/><path d="M8 16 v3 M12 16 v3" stroke="#2b2140" stroke-width="1.6"/><path d="M7 9 h6" stroke="#fff" stroke-width="1.2" opacity=".6"/></svg>';
const LEVELS = { '\u041d\u043e\u0432\u0438\u0447\u043e\u043a': [9, 9, 10], '\u042d\u043d\u0442\u0443\u0437\u0438\u0430\u0441\u0442': [12, 12, 24], '\u041e\u0432\u0435\u0440\u043a\u043b\u043e\u043a\u0435\u0440': [16, 12, 40] };
const LEVEL_EN = { '\u041d\u043e\u0432\u0438\u0447\u043e\u043a': 'Rookie', '\u042d\u043d\u0442\u0443\u0437\u0438\u0430\u0441\u0442': 'Enthusiast', '\u041e\u0432\u0435\u0440\u043a\u043b\u043e\u043a\u0435\u0440': 'Overclocker' };


registerApp({
  id: 'sweeper', title: 'Bad Caps', icon: '💣', w: 520, h: 600, color: 'mint',
  render(body, win) {
    let level = store.get('swLevel', '\u041d\u043e\u0432\u0438\u0447\u043e\u043a');
    if (!LEVELS[level]) level = '\u041d\u043e\u0432\u0438\u0447\u043e\u043a';
    let W, H, M, cells, opened, flags, over, started, t0, timer, flagMode = false;
    const lcdM = h('div', { class: 'sw-lcd', title: 'Caps left' }, '000');
    const lcdT = h('div', { class: 'sw-lcd', title: 'Time' }, '000');
    const face = h('button', { class: 'sw-face', type: 'button', title: 'New game', 'aria-label': 'New game' }, '🙂');
    const grid = h('div', { class: 'sw-grid', role: 'grid' });
    const opts = h('div', { class: 'sw-opts' });
    const flagBtn = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--ghost)' } }, '📌 Flag mode: off');
    const topBtn = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--lemon)' } }, '🏆 Hall of Fame');
    const hint = h('small', { class: 'muted', style: { textAlign: 'center' } }, isTouch() ? 'Tap to probe, long-press or use flag mode to place a 📌' : 'Left-click to probe a cell, right-click to flag it 📌. Find every bulging cap!');
    body.append(h('div', { class: 'sw' }, h('div', { class: 'sw-top' }, lcdM, face, lcdT), grid, opts, h('div', { class: 'sw-opts' }, flagBtn, topBtn), hint));

    const pad = n => String(clamp(n, -99, 999)).padStart(3, '0');
    const idx = (x, y) => y * W + x;
    const around = i => { const x = i % W, y = (i / W) | 0, r = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < W && ny < H) r.push(idx(nx, ny)); } return r; };

    function renderOpts() {
      opts.replaceChildren(...Object.keys(LEVELS).map(l => h('button', { type: 'button', class: 'btn sm' + (l === level ? ' on' : ''), style: { '--c': l === level ? 'var(--lemon)' : 'var(--ghost)' }, onclick: () => { level = l; store.set('swLevel', l); reset(); } }, LEVEL_EN[l])));
    }
    function sizeCells() {
      const avail = Math.min(body.clientWidth - 40, 560);
      grid.style.setProperty('--cs', clamp(Math.floor(avail / W) - 3, 20, 34) + 'px');
    }
    function reset() {
      [W, H, M] = LEVELS[level];
      cells = new Array(W * H).fill(0); opened = new Set(); flags = new Set(); over = false; started = false;
      clearInterval(timer); lcdT.textContent = '000'; lcdM.textContent = pad(M); face.textContent = '🙂';
      grid.style.gridTemplateColumns = `repeat(${W}, var(--cs))`;
      grid.replaceChildren(...cells.map((_, i) => {
        const b = h('button', { class: 'sw-c', type: 'button', 'aria-label': 'Covered cell' });
        let lp = 0;
        b.addEventListener('click', () => { if (lp === -1) { lp = 0; return; } flagMode ? flag(i) : reveal(i); });
        b.addEventListener('contextmenu', e => { e.preventDefault(); flag(i); });
        b.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { lp = setTimeout(() => { flag(i); lp = -1; navigator.vibrate?.(20); }, 420); } if (!over) face.textContent = '😮'; });
        const up = () => { if (lp > 0) clearTimeout(lp); if (lp !== -1) lp = 0; if (!over) face.textContent = '🙂'; };
        b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up);
        return b;
      }));
      renderOpts(); sizeCells();
    }
    function plant(safe) {
      const ban = new Set([safe, ...around(safe)]);
      let n = 0;
      while (n < M) { const i = Math.floor(Math.random() * W * H); if (cells[i] !== -1 && !ban.has(i)) { cells[i] = -1; n++; } }
      for (let i = 0; i < cells.length; i++) if (cells[i] !== -1) cells[i] = around(i).filter(j => cells[j] === -1).length;
    }
    function reveal(i) {
      if (over || flags.has(i)) return;
      if (!started) { started = true; plant(i); t0 = Date.now(); timer = setInterval(() => { lcdT.textContent = pad(Math.floor((Date.now() - t0) / 1000)); }, 500); }
      if (opened.has(i)) { 
        const nb = around(i);
        if (nb.filter(j => flags.has(j)).length === cells[i]) nb.forEach(j => { if (!opened.has(j) && !flags.has(j)) reveal(j); });
        return;
      }
      if (cells[i] === -1) return lose(i);
      const stack = [i];
      while (stack.length) {
        const c = stack.pop();
        if (opened.has(c) || flags.has(c)) continue;
        opened.add(c); paint(c);
        if (cells[c] === 0) around(c).forEach(j => { if (!opened.has(j)) stack.push(j); });
      }
      sfx.click();
      if (opened.size === W * H - M) win_();
    }
    function paint(i) {
      const b = grid.children[i];
      b.classList.add('open');
      const n = cells[i];
      b.dataset.n = n;
      b.textContent = n > 0 ? n : '';
      b.setAttribute('aria-label', n > 0 ? `${n} nearby` : 'Empty');
    }
    function flag(i) {
      if (over || opened.has(i)) return;
      const b = grid.children[i];
      if (flags.has(i)) { flags.delete(i); b.textContent = ''; } else { flags.add(i); b.textContent = '📌'; }
      sfx.squish();
      lcdM.textContent = pad(M - flags.size);
    }
    function lose(i) {
      over = true; clearInterval(timer); face.textContent = '😵';
      sfx.boom();
      cells.forEach((c, j) => { if (c === -1) { const b = grid.children[j]; b.classList.add('open'); b.innerHTML = CAP; if (j === i) b.classList.add('boom'); } });
      unlock('sweep_lose');
      win.body.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-6px,3px)' }, { transform: 'translate(6px,-3px)' }, { transform: 'translate(0,0)' }], { duration: 300 });
    }
    function win_() {
      over = true; clearInterval(timer); face.textContent = '😎';
      sfx.achievement();
      cells.forEach((c, j) => { if (c === -1) grid.children[j].innerHTML = CAP; });
      const secs = Math.floor((Date.now() - t0) / 1000);
      const best = store.get('swBest', {});
      const rec = !best[level] || secs < best[level];
      if (rec) { best[level] = secs; store.set('swBest', best); }
      hint.textContent = `Cleared in ${secs} s!${rec ? ' Personal best 🏆' : ` Your best: ${best[level]} s.`} The board is saved. Sending to the hall of fame…`;
      unlock('sweep_win');
      
      if (findKey('b017')) hint.textContent += ' A chip turned up under the center cap, etched with KEY3=0xB017.';
      const lvlKey = 'sweeper' + (Object.keys(LEVELS).indexOf(level) + 1);
      scorePost(lvlKey, Math.max(1, secs)).then(r => { if (r.ok && r.rank) { hint.textContent += ` Rank: #${r.rank}`; if (r.rank <= 10) unlock('hall'); } });
    }
    face.addEventListener('click', reset);
    topBtn.addEventListener('click', async () => {
      const key = 'sweeper' + (Object.keys(LEVELS).indexOf(level) + 1);
      const r = await scoresGet();
      const list = (r.scores || {})[key] || [];
      dialog({ title: `Hall of Fame: ${LEVEL_EN[level]}`, icon: '🏆', text: list.length ? list.map((e, i) => `${i + 1}. ${e.nick === live.nick ? '▶ ' : ''}${e.nick} — ${e.score} s`).join('\n') : 'Nobody has cleared this level yet. Be the first!' });
    });
    flagBtn.addEventListener('click', () => { flagMode = !flagMode; flagBtn.textContent = `📌 Flag mode: ${flagMode ? 'on' : 'off'}`; flagBtn.style.setProperty('--c', flagMode ? 'var(--lemon)' : 'var(--ghost)'); });
    const ro = new ResizeObserver(sizeCells); ro.observe(body);
    reset();
    return () => { clearInterval(timer); ro.disconnect(); };
  },
});


registerApp({
  id: 'paste', title: 'Thermal Paste Simulator', icon: '🧴', w: 620, h: 600, color: 'peach',
  render(body) {
    const cv = h('canvas', { width: 420, height: 420, 'aria-label': 'CPU lid. Press and hold to squeeze out paste.' });
    const stage = h('div', { class: 'paste-stage' }, cv);
    const amount = h('b', {}, '0');
    const btnPress = h('button', { class: 'btn', type: 'button', disabled: true }, '🧊 Mount cooler');
    const btnTop = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--lemon)' } }, '🏆');
    btnTop.title = 'Hall of Fame';
    const btnClear = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--ghost)' } }, '🧽 Wipe off');
    const btnCat = h('button', { class: 'btn sm', type: 'button', hidden: true, style: { '--c': 'var(--sakura)' } }, '🐱 Have the cat check the mounting pressure');
    const verdict = h('div', { class: 'verdict' }, 'Hold the mouse button (or a finger) on the CPU to squeeze out paste. Drag to draw a squiggle. Then mount the cooler.');
    body.append(h('div', { class: 'paste' },
      h('div', { class: 'paste-top' }, h('span', {}, 'Paste dispensed: ', amount, ' mg'), h('span', { style: { flex: 1 } }), btnTop, btnClear, btnPress),
      stage, h('div', { class: 'paste-bot' }, verdict, btnCat)));

    const c = cv.getContext('2d');
    const S = 420, IHS = { x: 90, y: 90, w: 240, h: 240 };
    let dots = [], pressing = null, pressed = false, raf = 0, holdT = 0, best = store.get('pasteBest', 0);

    function drawBoard() {
      c.clearRect(0, 0, S, S);
      
      c.fillStyle = '#1f4d39'; c.fillRect(40, 40, 340, 340);
      c.strokeStyle = '#e7c76a'; c.lineWidth = 3;
      for (let i = 0; i < 10; i++) { c.beginPath(); c.moveTo(40, 60 + i * 32); c.lineTo(80, 60 + i * 32); c.stroke(); c.beginPath(); c.moveTo(340, 60 + i * 32); c.lineTo(380, 60 + i * 32); c.stroke(); }
      c.fillStyle = '#3a3a48'; c.fillRect(70, 70, 280, 280);
      
      const g = c.createLinearGradient(IHS.x, IHS.y, IHS.x + IHS.w, IHS.y + IHS.h);
      g.addColorStop(0, '#e9e9f1'); g.addColorStop(0.5, '#b9b9c9'); g.addColorStop(1, '#dcdce6');
      c.fillStyle = g; c.fillRect(IHS.x, IHS.y, IHS.w, IHS.h);
      c.strokeStyle = '#2b2140'; c.lineWidth = 4; c.strokeRect(IHS.x, IHS.y, IHS.w, IHS.h);
      c.fillStyle = 'rgba(43,33,64,.55)'; c.font = '600 15px Rubik, sans-serif'; c.textAlign = 'center';
      c.fillText('IRON i9-9000K', S / 2, S / 2 - 6);
      c.font = '12px "PT Mono", monospace'; c.fillText('SAKURA · 3.2 GHz · 1 bolt', S / 2, S / 2 + 14);
    }
    function drawPaste(scale = 1) {
      c.fillStyle = '#d9dbe3'; c.strokeStyle = '#8c8fa0'; c.lineWidth = 1.5;
      for (const d of dots) { c.beginPath(); c.arc(d.x, d.y, d.r * scale, 0, Math.PI * 2); c.fill(); }
      c.globalAlpha = 0.4;
      for (const d of dots) { c.beginPath(); c.arc(d.x, d.y, d.r * scale, 0, Math.PI * 2); c.stroke(); }
      c.globalAlpha = 1;
      c.fillStyle = 'rgba(255,255,255,.6)';
      for (const d of dots) { c.beginPath(); c.arc(d.x - d.r * scale * 0.3, d.y - d.r * scale * 0.3, d.r * scale * 0.25, 0, Math.PI * 2); c.fill(); }
    }
    const volume = () => dots.reduce((a, d) => a + d.r * d.r, 0);
    function redraw() { drawBoard(); drawPaste(); amount.textContent = Math.round(volume() / 6); btnPress.disabled = !dots.length || pressed; }

    const pos = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * S / r.width, y: (e.clientY - r.top) * S / r.height }; };
    cv.addEventListener('pointerdown', e => {
      if (pressed) return;
      cv.setPointerCapture(e.pointerId);
      const p = pos(e);
      pressing = { x: p.x, y: p.y, r: 3 };
      dots.push(pressing);
      sfx.squish();
      const grow = () => { if (!pressing) return; pressing.r = Math.min(pressing.r + 0.45, 60); redraw(); holdT = requestAnimationFrame(grow); };
      grow();
    });
    cv.addEventListener('pointermove', e => {
      if (!pressing) return;
      const p = pos(e);
      if (Math.hypot(p.x - pressing.x, p.y - pressing.y) > 5) { pressing = { x: p.x, y: p.y, r: 4 }; dots.push(pressing); }
    });
    const up = () => { pressing = null; cancelAnimationFrame(holdT); redraw(); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

    btnTop.addEventListener('click', async () => {
      const r = await scoresGet();
      const list = (r.scores || {}).paste || [];
      dialog({ title: 'Hall of Fame: Thermal Paste', icon: '🏆', text: list.length ? list.map((e, i) => `${i + 1}. ${e.nick === live.nick ? '▶ ' : ''}${e.nick} — ${e.score} pts`).join('\n') : 'Nothing here yet. Go lay down the best paste job!' });
    });
    btnClear.addEventListener('click', () => { dots = []; pressed = false; btnCat.hidden = true; verdict.textContent = 'Clean. Ready for a fresh paste job.'; redraw(); });
    
    btnCat.addEventListener('click', () => {
      meow();
      c.save(); c.translate(S / 2 + 46 + Math.random() * 30 - 15, S / 2 + 70 + Math.random() * 30 - 15); c.rotate(-0.35 + Math.random() * 0.5);
      c.font = '96px serif'; c.textAlign = 'center'; c.globalAlpha = 0.9; c.fillText('🐾', 0, 0); c.restore();
      verdict.textContent = findPaw('paste')
        ? '🐾 Barsik Pro Max showed up, poked the cooler with his paw and left. Verdict: "mounting pressure is meow-kay". There\'s a print on the lid now.'
        : '🐾 The cat checked again. More prints now. Mounting pressure is still meow-kay.';
    });
    btnPress.addEventListener('click', () => {
      if (!dots.length || pressed) return;
      pressed = true; btnPress.disabled = true;
      const t0 = performance.now(), DUR = 1100, spread = 2.5;
      const step = now => {
        const k = Math.min(1, (now - t0) / DUR), e = 1 - Math.pow(1 - k, 3);
        drawBoard(); drawPaste(1 + (spread - 1) * e);
        
        c.globalAlpha = 0.85 * (1 - Math.abs(e - 0.5) * 2) ; c.fillStyle = '#7a6f99';
        c.fillRect(IHS.x - 20, IHS.y - 20 - (1 - e) * 150, IHS.w + 40, IHS.h + 40); c.globalAlpha = 1;
        if (k < 1) raf = requestAnimationFrame(step); else score(spread);
      };
      raf = requestAnimationFrame(step);
    });

    function score(spread) {
      
      const N = 60; let cover = 0, outside = 0, samples = 0;
      for (let gy = 0; gy < N; gy++) for (let gx = 0; gx < N; gx++) {
        const x = IHS.x + (gx + 0.5) * IHS.w / N, y = IHS.y + (gy + 0.5) * IHS.h / N;
        samples++;
        if (dots.some(d => (d.x - x) ** 2 + (d.y - y) ** 2 <= (d.r * spread) ** 2)) cover++;
      }
      for (let gy = 0; gy < 84; gy++) for (let gx = 0; gx < 84; gx++) {
        const x = (gx + 0.5) * 5, y = (gy + 0.5) * 5;
        if (x >= IHS.x && x <= IHS.x + IHS.w && y >= IHS.y && y <= IHS.y + IHS.h) continue;
        if (dots.some(d => (d.x - x) ** 2 + (d.y - y) ** 2 <= (d.r * spread) ** 2)) outside++;
      }
      const cov = cover / samples * 100;
      const spill = outside * 25 / (IHS.w * IHS.h) * 100;          
      const pts = Math.round(clamp(cov - spill * 1.6, 0, 100));
      const temp = Math.round(clamp(38 + (100 - cov) * 0.62 + spill * 0.15, 36, 105));
      let msg, icon;
      if (spill > 35) { msg = 'That\'s not a paste job, that\'s a sandwich. Paste everywhere, even in the socket. The cooler glides like it\'s buttered.'; icon = '🥪'; unlock('paste_bad'); }
      else if (pts >= 90) { msg = 'Perfect! Just like the pros at the service center, minus the markup.'; icon = '🏆'; unlock('paste'); }
      else if (pts >= 75) { msg = 'Very respectable. The CPU is happy and barely grumbling.'; icon = '😎'; }
      else if (pts >= 50) { msg = 'It\'ll do. But on a hot day it\'ll throttle and sulk.'; icon = '🙂'; }
      else if (cov < 25) { msg = 'Skimpy on the paste. You could fry an egg on this CPU.'; icon = '🍳'; }
      else { msg = 'There are bare spots. Server-tan shakes her head in sympathy.'; icon = '😬'; }
      if (pts > best) { best = pts; store.set('pasteBest', best); }
      (pts >= 75 && spill <= 35) ? sfx.achievement() : sfx.error();
      const rankEl = h('small', { class: 'muted' }, `Best: ${best}.`);
      verdict.replaceChildren(`${icon} Score ${pts} · coverage ${Math.round(cov)}% · squeeze-out ${Math.round(spill)}% · ~${temp} °C under load. ${msg} `, rankEl);
      btnCat.hidden = false;
      if (pts > 0) scorePost('paste', pts).then(r => { if (r.ok && r.rank) { rankEl.textContent += ` Your hall of fame rank: #${r.rank}.`; if (r.rank <= 10) unlock('hall'); } });
    }

    redraw();
    return () => { cancelAnimationFrame(raf); cancelAnimationFrame(holdT); };
  },
});
