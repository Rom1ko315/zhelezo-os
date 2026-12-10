// ЖелезоПейнт: пиксель-арт 32×32 и общая галерея посетителей
import { registerApp } from '../wm.js';
import { h, store, bus, fmtTime } from '../util.js';
import { live, paintList, paintPost } from '../api.js';
import { sfx } from '../sound.js';
import { unlock } from '../achievements.js';

const N = 32;
export const PALETTE = ['#ffffff', '#1b1428', '#6b6385', '#c9c4d8', '#e8445a', '#ff9a3c', '#ffe066', '#6cdc8c',
  '#1e6b47', '#7bb8ff', '#3b6fd0', '#8f63f0', '#ff7aa8', '#ffc4dc', '#ffe0cc', '#8a5a3c'];

export function drawPixels(canvas, data, scale = 2) {
  canvas.width = N * scale; canvas.height = N * scale;
  const c = canvas.getContext('2d');
  for (let i = 0; i < N * N; i++) {
    c.fillStyle = PALETTE[parseInt(data[i], 16)] || '#fff';
    c.fillRect((i % N) * scale, Math.floor(i / N) * scale, scale, scale);
  }
}

registerApp({
  id: 'paint', title: 'ЖелезоПейнт', icon: '🎨', w: 760, h: 620, color: 'sakura',
  render(body) {
    let px = (store.get('paintDraft', '') || '').length === N * N ? store.get('paintDraft').split('') : new Array(N * N).fill('0');
    let color = 1, tool = 'pen', drawing = false, undo = [], tab = 'draw', showGrid = true;
    const CELL = 12;
    const cv = h('canvas', { width: N * CELL, height: N * CELL, class: 'pt-canvas', 'aria-label': 'Холст 32 на 32' });
    const ctx = cv.getContext('2d');
    const pal = h('div', { class: 'pt-pal' });
    const tools = h('div', { class: 'pt-tools' });
    const title = h('input', { class: 'field', maxlength: '24', placeholder: 'Название шедевра', 'aria-label': 'Название' });
    const msg = h('div', { class: 'pt-msg', 'aria-live': 'polite' });
    const send = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--sakura)' } }, '🖼️ В галерею');
    const drawPane = h('div', { class: 'pt-draw' },
      h('div', { class: 'pt-left' }, tools, pal, h('div', { class: 'pt-send' }, title, send), msg),
      h('div', { class: 'pt-stage' }, cv));
    const galPane = h('div', { class: 'pt-gal', hidden: true });
    const tabs = h('div', { class: 'tabs' });
    body.append(tabs, drawPane, galPane);

    function renderTabs() {
      tabs.replaceChildren(
        h('button', { type: 'button', class: tab === 'draw' ? 'on' : '', onclick: () => { tab = 'draw'; sync(); } }, '✏️ Рисовать'),
        h('button', { type: 'button', class: tab === 'gal' ? 'on' : '', onclick: () => { tab = 'gal'; sync(); loadGallery(); } }, '🖼️ Галерея гостей'));
    }
    function sync() { renderTabs(); drawPane.hidden = tab !== 'draw'; galPane.hidden = tab !== 'gal'; }

    function paint() {
      for (let i = 0; i < N * N; i++) {
        ctx.fillStyle = PALETTE[parseInt(px[i], 16)];
        ctx.fillRect((i % N) * CELL, Math.floor(i / N) * CELL, CELL, CELL);
      }
      if (showGrid) {
        ctx.fillStyle = 'rgba(43,33,64,.12)';
        for (let i = 1; i < N; i++) { ctx.fillRect(i * CELL, 0, 1, N * CELL); ctx.fillRect(0, i * CELL, N * CELL, 1); }
        ctx.fillStyle = 'rgba(43,33,64,.28)';
        for (let i = 8; i < N; i += 8) { ctx.fillRect(i * CELL, 0, 1, N * CELL); ctx.fillRect(0, i * CELL, N * CELL, 1); }
      }
      store.set('paintDraft', px.join(''));
    }
    function renderPal() {
      pal.replaceChildren(...PALETTE.map((c, i) => h('button', { type: 'button', class: 'pt-sw' + (i === color ? ' on' : ''), style: { background: c }, 'aria-label': 'Цвет ' + (i + 1), onclick: () => { color = i; if (tool === 'eraser' || tool === 'picker') tool = 'pen'; renderPal(); renderTools(); } })));
    }
    const TOOLS = [['pen', '✏️', 'Карандаш'], ['eraser', '🧽', 'Ластик'], ['fill', '🪣', 'Заливка'], ['picker', '💧', 'Пипетка']];
    function renderTools() {
      tools.replaceChildren(
        ...TOOLS.map(([id, ic, name]) => h('button', { type: 'button', class: 'pt-tool' + (tool === id ? ' on' : ''), title: name, onclick: () => { tool = id; renderTools(); } }, ic, h('small', {}, name))),
        h('button', { type: 'button', class: 'pt-tool', title: 'Отменить (Ctrl+Z)', onclick: doUndo }, '↩️', h('small', {}, 'Отмена')),
        h('button', { type: 'button', class: 'pt-tool', title: 'Сетка', onclick: () => { showGrid = !showGrid; paint(); } }, '#️⃣', h('small', {}, 'Сетка')),
        h('button', { type: 'button', class: 'pt-tool', title: 'Очистить', onclick: () => { pushUndo(); px.fill('0'); paint(); } }, '🗑️', h('small', {}, 'Очистить')));
    }
    function pushUndo() { undo.push(px.join('')); if (undo.length > 40) undo.shift(); }
    function doUndo() { const u = undo.pop(); if (u) { px = u.split(''); paint(); sfx.click(); } }
    function cellAt(e) {
      const r = cv.getBoundingClientRect();
      const x = Math.floor((e.clientX - r.left) / r.width * N), y = Math.floor((e.clientY - r.top) / r.height * N);
      return x >= 0 && y >= 0 && x < N && y < N ? y * N + x : -1;
    }
    function apply(i) {
      if (i < 0) return;
      const hex = color.toString(16);
      if (tool === 'pen') px[i] = hex;
      else if (tool === 'eraser') px[i] = '0';
      else if (tool === 'picker') { color = parseInt(px[i], 16); tool = 'pen'; renderPal(); renderTools(); return; }
      else if (tool === 'fill') {
        const from = px[i]; if (from === hex) return;
        const st = [i];
        while (st.length) {
          const k = st.pop(); if (px[k] !== from) continue;
          px[k] = hex; const x = k % N, y = (k / N) | 0;
          if (x > 0) st.push(k - 1); if (x < N - 1) st.push(k + 1); if (y > 0) st.push(k - N); if (y < N - 1) st.push(k + N);
        }
        sfx.pop();
      }
      paint();
    }
    cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); pushUndo(); drawing = true; apply(cellAt(e)); });
    cv.addEventListener('pointermove', e => { if (drawing && (tool === 'pen' || tool === 'eraser')) apply(cellAt(e)); });
    const stop = () => { drawing = false; };
    cv.addEventListener('pointerup', stop); cv.addEventListener('pointercancel', stop);
    cv.addEventListener('contextmenu', e => { e.preventDefault(); const i = cellAt(e); if (i >= 0) { color = parseInt(px[i], 16); renderPal(); } });
    const onKey = e => { if (tab === 'draw' && body.isConnected && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && body.closest('.win')?.classList.contains('active')) { e.preventDefault(); doUndo(); } };
    addEventListener('keydown', onKey);

    send.addEventListener('click', async () => {
      const data = px.join('');
      if (new Set(data).size < 2) { msg.textContent = 'Холст пустой. Нарисуй хоть болтик!'; sfx.error(); return; }
      send.disabled = true; msg.textContent = 'Вешаю в галерею…';
      const r = await paintPost(title.value.trim(), data);
      send.disabled = false;
      if (r.ok) { msg.textContent = 'Готово! Твой шедевр висит в галерее 🖼️'; sfx.achievement(); unlock('artist'); title.value = ''; }
      else { msg.textContent = r.error || 'Не получилось. Попробуй позже.'; sfx.error(); }
    });

    async function loadGallery() {
      galPane.replaceChildren(h('p', { class: 'muted' }, 'Загружаю галерею…'));
      const r = await paintList();
      const items = r.items || [];
      if (!items.length) { galPane.replaceChildren(h('p', { class: 'muted pad' }, r.error || 'Галерея пока пустая. Нарисуй первый шедевр!')); return; }
      galPane.replaceChildren(h('div', { class: 'pt-grid' }, items.map(it => {
        const c = h('canvas', { class: 'pt-thumb' });
        drawPixels(c, it.data, 3);
        return h('figure', { class: 'pt-card' }, c,
          h('figcaption', {}, h('b', {}, it.title), h('small', {}, `${it.nick === live.nick ? 'ты' : it.nick} · ${fmtTime(it.t)}`)),
          h('button', { type: 'button', class: 'btn sm', style: { '--c': 'var(--ghost)' }, onclick: () => { pushUndo(); px = it.data.split(''); tab = 'draw'; sync(); paint(); msg.textContent = `Загружена копия «${it.title}». Дорисуй по-своему!`; } }, '✏️ Дорисовать копию'));
      })));
    }
    const off = bus.on('pet:event', ev => { if (ev.type === 'paint' && tab === 'gal') loadGallery(); });

    renderTabs(); renderTools(); renderPal(); paint(); sync();
    return () => { off(); removeEventListener('keydown', onKey); };
  },
});
