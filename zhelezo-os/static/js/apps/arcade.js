// ПиксельБокс-8: игровая приставка с картриджами и общим залом славы
// Картриджи гостя (js/wow/cartridge.js) приставка не импортирует, а спрашивает по шине:
//   arc:carts  список, куда добавляют игры с полем own: { by, cover: холст 32×32, best(), keep(очки) } — их рекорды в общий зал
//              не уходят; либо «дверь» { title, sub, color, run } — строка меню, которая что-то открывает
//   arc:refresh  список изменился
//   open('arcade', { game })  вставить картридж и сразу играть
import { registerApp } from '../wm.js';
import { h, store, bus } from '../util.js';
import { initAudio, tone, noise } from '../sound.js';
import { unlock } from '../achievements.js';
import { scoresGet, scorePost, live } from '../api.js';
import { W, H, PAL, rect, text, pad0, SFX, Music, Pad, KEYMAP } from '../arcade/engine.js';
import { createRunner } from '../arcade/runner.js';
import { createCable } from '../arcade/cable.js';
import { createFirewall } from '../arcade/firewall.js';
import { createDust } from '../arcade/dust.js';
import { createBelt } from '../arcade/belt.js';

const CARTS = [createRunner, createCable, createFirewall, createDust, createBelt];

function wrap(str, max) {
  const out = []; let line = '';
  for (const w of str.split(' ')) {
    if ((line + ' ' + w).trim().length > max) { out.push(line.trim()); line = w; } else line += ' ' + w;
  }
  if (line.trim()) out.push(line.trim());
  return out;
}

const clunk = () => { noise(0.05, { vol: 0.3, hp: 300, lp: 3200 }); tone(150, 0.07, { type: 'square', vol: 0.06, slide: 70 }); };

registerApp({
  id: 'arcade', title: 'ПиксельБокс-8', icon: '🕹️', w: 560, h: 712, color: 'peach',
  render(body, win, args) {
    const cv = h('canvas', { width: W, height: H, class: 'arc-cv', 'aria-label': 'Экран приставки' });
    const btn = (k, label, cls) => {
      const b = h('button', { type: 'button', class: 'arc-b ' + cls, 'aria-label': label, 'data-k': k }, label);
      const up = () => { pad.up(k); b.classList.remove('on'); };
      b.addEventListener('pointerdown', e => { e.preventDefault(); initAudio(); b.setPointerCapture(e.pointerId); pad.down(k); b.classList.add('on'); });
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
      return b;
    };
    const shelfNote = h('small', {});
    body.append(h('div', { class: 'arc' },
      h('div', { class: 'arc-top' }, h('span', { class: 'arc-led' }), h('span', { class: 'arc-logo' }, 'ПИКСЕЛЬБОКС-8'), shelfNote),
      h('div', { class: 'arc-screen' }, cv),
      h('div', { class: 'arc-pad' },
        h('div', { class: 'dpad' }, btn('up', '▲', 'u'), btn('left', '◀', 'l'), btn('right', '▶', 'r'), btn('down', '▼', 'd')),
        h('div', { class: 'arc-mid' }, btn('select', 'SELECT', 'pill'), btn('start', 'START', 'pill')),
        h('div', { class: 'ab' }, btn('B', 'B', 'round b'), btn('A', 'A', 'round a'))),
      h('small', { class: 'arc-hint' }, 'Клавиатура: стрелки или WASD, A = Z / пробел, B = X, START = Enter, SELECT = Esc')));

    const ctx = cv.getContext('2d');
    // Логический экран 192×160, но холст рисуется в S раз крупнее под реальный размер на экране:
    // спрайты остаются пиксельными (без сглаживания), а текст получается чётким, а не мыльным.
    let S = 0;
    function fit() {
      const s = Math.max(2, Math.min(6, Math.ceil((cv.clientWidth || W * 3) * (devicePixelRatio || 1) / W)));
      if (s === S) return;
      S = s; cv.width = W * S; cv.height = H * S;
      ctx.setTransform(S, 0, 0, S, 0, 0); ctx.imageSmoothingEnabled = false;
    }
    fit();
    const ro = new ResizeObserver(() => fit());
    ro.observe(cv);
    const pad = new Pad();
    const music = new Music();
    const best = store.get('arcBest', {});
    let mode = 'menu', sel = store.get('arcSel', 0), game = null, t = 0, insertT = 0, direct = false, top = 0;
    let board = {}, result = null, raf = 0, last = performance.now(), acc = 0, overAt = 0;
    const factory = CARTS.map(f => f());
    let games = factory;
    const ROWS = 5;                          // столько картриджей видно разом; остальные — прокруткой
    function restock() {
      const extra = [], was = games[sel];
      bus.emit('arc:carts', extra);
      games = [...factory, ...extra.filter(g => g && typeof g.title === 'string')];
      const at = was ? games.findIndex(g => g === was || (g.id && g.id === was.id)) : -1;
      sel = at >= 0 ? at : Math.max(0, Math.min(games.length - 1, Math.floor(+sel) || 0));
      shelfNote.textContent = `8 БИТ · ${games.filter(g => !g.run).length} ИГР`;
    }
    restock();
    const record = g => (g.own ? g.own.best() : best[g.id] || 0);
    function plug(g) { music.stop(); pad.reset(); game = g; result = null; mode = 'insert'; insertT = 0; direct = true; SFX.coin(); unlock('arcade'); }

    async function loadBoard() { const r = await scoresGet(); board = r.scores || {}; }
    loadBoard();

    function startGame() {
      game.reset(); mode = 'play'; result = null;
      initAudio(); SFX.start(); (bus.emit('sound:solo', 'arcade'), music.play(game.music));
    }
    async function gameOver() {
      mode = 'over'; overAt = t; music.stop(); if (game.won) SFX.record(); else SFX.over();
      const sc = game.score;
      if (game.own) {                        // свой картридж: рекорд только у себя, в общий зал не отправляем
        result = { score: sc, newBest: sc > record(game), own: true };
        if (result.newBest) game.own.keep(sc);
        return;
      }
      const prev = best[game.id] || 0;
      result = { score: sc, newBest: sc > prev, rank: null, top: board[game.id] || [], sending: sc > 0 };
      if (sc > prev) { best[game.id] = sc; store.set('arcBest', best); }
      checkAch();
      if (sc > 0) {
        const r = await scorePost(game.id, sc);
        if (result && mode === 'over') {
          result.sending = false;
          if (r.ok) { result.rank = r.rank; result.top = r.top || []; board[game.id] = r.top || []; if (r.rank && r.rank <= 10) { unlock('hall'); if (r.rank <= 3) SFX.record(); } }
        }
      }
    }
    function checkAch() {
      if (!game || game.own) return;
      const st = game.stats || {};
      if (game.id === 'runner' && game.score >= 1000) unlock('runner');
      if (game.id === 'cable' && st.length >= 20) unlock('cable');
      if (game.id === 'firewall' && st.bosses >= 1) unlock('boss');
      if (game.id === 'dust' && st.levels >= 1) unlock('dust');
      if (game.id === 'belt' && st.passed >= 40) unlock('belt');
    }

    function update() {
      t++;
      if (mode === 'menu') {
        if (pad.hit('up')) { sel = (sel + games.length - 1) % games.length; SFX.blip(); }
        if (pad.hit('down')) { sel = (sel + 1) % games.length; SFX.blip(); }
        if (pad.hit('A') || pad.hit('start')) {
          store.set('arcSel', sel);
          if (games[sel].run) { pad.reset(); games[sel].run(); return; }
          game = games[sel]; mode = 'insert'; insertT = 0; direct = false; SFX.coin(); unlock('arcade');
        }
      } else if (mode === 'insert') {
        if (game.own && insertT === 24) clunk();
        if (++insertT > (game.own ? 48 : 36)) { if (direct) startGame(); else { mode = 'title'; loadBoard(); } }
      } else if (mode === 'title') {
        if (pad.hit('start') || pad.hit('A')) startGame();
        if (pad.hit('B') || pad.hit('select')) { mode = 'menu'; SFX.blip(); }
      } else if (mode === 'play') {
        if (pad.hit('start')) { mode = 'pause'; music.stop(); SFX.blip(); return; }
        game.update(pad);
        if (t % 30 === 0) checkAch();
        if (game.over) gameOver();
      } else if (mode === 'pause') {
        if (pad.hit('start') || pad.hit('A')) { mode = 'play'; (bus.emit('sound:solo', 'arcade'), music.play(game.music)); }
        if (pad.hit('select') || pad.hit('B')) { mode = 'title'; }
      } else if (mode === 'over') {
        if (t - overAt < 40) return;
        if (pad.hit('A') || pad.hit('start')) startGame();
        if (pad.hit('B') || pad.hit('select')) { mode = 'title'; }
      }
    }

    function drawTop(list, y, n = 5) {
      if (!list || !list.length) { text(ctx, 'пока пусто — стань первым!', W / 2, y, PAL.d, { align: 'center' }); return; }
      list.slice(0, n).forEach((e, i) => {
        const me = e.nick === live.nick;
        const col = me ? PAL.y : i === 0 ? PAL.p : PAL.w;
        text(ctx, `${i + 1}. ${e.nick.slice(0, 20)}`, 14, y + i * 10, col);
        text(ctx, pad0(e.score, 6), W - 14, y + i * 10, col, { align: 'right' });
      });
    }

    // картридж гостя опускается в щель: корпус, обложка, щелчок
    function drawInsert() {
      const k = Math.min(1, insertT / 24), y = -76 + (1 - (1 - k) ** 3) * 104, x = W / 2 - 32;
      rect(ctx, 0, 0, W, H, '#1b1428');
      for (let i = 0; i < 12; i++) rect(ctx, (i * 37 + t * 0.3) % W, (i * 23) % H, 1, 1, PAL.d);
      rect(ctx, 30, 96, 132, 64, PAL.k); rect(ctx, 32, 98, 128, 62, '#c9bfdc'); rect(ctx, 32, 98, 128, 3, '#e9e3f2');
      rect(ctx, x - 6, 98, 76, 8, PAL.k);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, 104); ctx.clip();
      rect(ctx, x, y, 64, 92, PAL.k); rect(ctx, x + 2, y + 2, 60, 90, game.color); rect(ctx, x + 2, y + 2, 60, 3, 'rgba(255,255,255,.4)');
      for (let i = 0; i < 4; i++) { rect(ctx, x + 4, y + 10 + i * 6, 4, 2, PAL.k); rect(ctx, x + 56, y + 10 + i * 6, 4, 2, PAL.k); }
      rect(ctx, x + 11, y + 9, 42, 42, PAL.k); ctx.drawImage(game.own.cover, x + 12, Math.round(y) + 10, 40, 40);
      ctx.restore();
      rect(ctx, 44, 116, 6, 6, PAL.k); rect(ctx, 45, 117, 4, 4, insertT >= 24 ? PAL.g : '#7a2436');
      text(ctx, 'ПИКСЕЛЬБОКС-8', 58, 116, '#5a3ea8', { shadow: false });
      text(ctx, game.title, W / 2, 136, PAL.k, { align: 'center', shadow: false });
    }

    function draw() {
      if (mode === 'insert' && game.own) { drawInsert(); return; }
      if (mode === 'menu' || mode === 'insert') {
        rect(ctx, 0, 0, W, H, '#1b1428');
        for (let i = 0; i < 12; i++) rect(ctx, (i * 37 + t * 0.3) % W, (i * 23) % H, 1, 1, PAL.d);
        text(ctx, 'ВЫБЕРИ КАРТРИДЖ', W / 2, 8, PAL.p, { align: 'center', size: 8 });
        // на экране 192×160 помещается пять картриджей: полка едет за выбранным
        top = Math.max(sel - ROWS + 1, Math.min(top, sel, Math.max(0, games.length - ROWS)));
        games.slice(top, top + ROWS).forEach((g, k) => {
          const i = top + k, y = 20 + k * 25, on = i === sel;
          const off = mode === 'insert' && on ? Math.min(60, insertT * 2) : 0;
          rect(ctx, 22 + off, y, W - 44, 23, PAL.k);
          rect(ctx, 24 + off, y + 2, W - 48, 19, on ? '#3a2f5c' : '#2a2340');
          if (g.own) ctx.drawImage(g.own.cover, 26 + off, y + 4, 15, 15); else rect(ctx, 26 + off, y + 4, 6, 15, g.color);
          const tx = (g.own ? 45 : 38) + off;
          text(ctx, g.title, tx, y + 3, on ? PAL.y : PAL.w);
          text(ctx, g.run ? g.sub : 'рекорд ' + pad0(record(g), 6), tx, y + 12, PAL.d);
          if (on && (t >> 4) % 2) text(ctx, '▶', 12, y + 8, PAL.y);
        });
        if (games.length > ROWS) {
          const len = ROWS * 25 - 2, bar = len * ROWS / games.length;
          rect(ctx, 178, 20, 3, len, PAL.k); rect(ctx, 178, 20 + (len - bar) * top / (games.length - ROWS), 3, bar, PAL.p);
        }
        text(ctx, games[sel].run ? 'A — ОТКРЫТЬ   ▲▼ — ВЫБОР' : 'A — ВСТАВИТЬ   ▲▼ — ВЫБОР', W / 2, 148, PAL.c, { align: 'center' });
        return;
      }
      if (mode === 'title') {
        rect(ctx, 0, 0, W, H, '#1b1428');
        rect(ctx, 0, 0, W, 30, game.color);
        text(ctx, game.title, W / 2, game.title.length > 18 ? 11 : 7, PAL.k, { size: game.title.length > 18 ? 8 : 16, align: 'center', shadow: false });
        if (game.own) {
          rect(ctx, 13, 39, 52, 52, PAL.k); ctx.drawImage(game.own.cover, 15, 41, 48, 48);
          text(ctx, 'КАРТРИДЖ ГОСТЯ', 74, 40, PAL.p);
          text(ctx, game.own.by || 'не подписан', 74, 51, PAL.w);
          text(ctx, 'РЕКОРД ' + pad0(record(game), 6), 74, 66, PAL.y);
          text(ctx, 'хранится только тут', 74, 77, PAL.d);
          wrap(game.desc, 38).slice(0, 2).forEach((l, i) => text(ctx, l, W / 2, 98 + i * 9, PAL.w, { align: 'center' }));
          wrap(game.controls.replace(/   /g, ' · '), 38).slice(0, 2).forEach((l, i) => text(ctx, l, W / 2, 119 + i * 9, PAL.c, { align: 'center' }));
          if ((t >> 5) % 2) text(ctx, 'НАЖМИ START', W / 2, 140, PAL.y, { align: 'center' });
          text(ctx, 'B — назад', 4, 150, PAL.d);
          return;
        }
        wrap(game.desc, 36).forEach((l, i) => text(ctx, l, W / 2, 36 + i * 10, PAL.w, { align: 'center' }));
        wrap(game.controls, 38).forEach((l, i) => text(ctx, l, W / 2, 60 + i * 10, PAL.c, { align: 'center' }));
        text(ctx, '— ЗАЛ СЛАВЫ —', W / 2, 84, PAL.p, { align: 'center' });
        drawTop(board[game.id], 96, 4);
        if ((t >> 5) % 2) text(ctx, 'НАЖМИ START', W / 2, 140, PAL.y, { align: 'center' });
        text(ctx, 'B — назад', 4, 150, PAL.d);
        return;
      }
      game.draw(ctx);
      if (mode === 'pause') {
        ctx.globalAlpha = 0.6; rect(ctx, 0, 0, W, H, '#000'); ctx.globalAlpha = 1;
        text(ctx, 'ПАУЗА', W / 2, 60, PAL.y, { size: 16, align: 'center' });
        text(ctx, 'START — дальше   B — выйти', W / 2, 84, PAL.w, { align: 'center' });
      }
      if (mode === 'over' && result) {
        ctx.globalAlpha = 0.78; rect(ctx, 0, 0, W, H, '#0b0816'); ctx.globalAlpha = 1;
        text(ctx, game.won ? 'ПРОЙДЕНО!' : game.overText || 'ИГРА ОКОНЧЕНА', W / 2, 8, game.won ? PAL.g : PAL.r, { size: 16, align: 'center' });
        text(ctx, 'СЧЁТ ' + pad0(result.score), W / 2, 30, PAL.w, { align: 'center' });
        if (result.newBest && (t >> 3) % 2) text(ctx, '★ ЛИЧНЫЙ РЕКОРД ★', W / 2, 41, PAL.y, { align: 'center' });
        if (result.own) {
          rect(ctx, W / 2 - 34, 56, 68, 68, PAL.k); ctx.drawImage(game.own.cover, W / 2 - 32, 58, 64, 64);
          text(ctx, 'РЕКОРД ' + pad0(record(game), 6), W / 2, 130, PAL.c, { align: 'center' });
          text(ctx, 'A — ЕЩЁ РАЗ   B — МЕНЮ', W / 2, 146, PAL.y, { align: 'center' });
          return;
        }
        const rk = result.sending ? 'отправляю в зал славы…' : result.rank ? `МЕСТО В ЗАЛЕ СЛАВЫ: #${result.rank}` : 'в топ-10 не попал… пока';
        text(ctx, rk, W / 2, 53, result.rank && result.rank <= 3 ? PAL.g : PAL.c, { align: 'center' });
        drawTop(result.top, 68, 5);
        text(ctx, 'A — ЕЩЁ РАЗ   B — МЕНЮ', W / 2, 146, PAL.y, { align: 'center' });
      }
    }

    // физика — ровно 60 шагов в секунду по таймеру, отрисовка — по кадрам экрана
    function tick() {
      const now = performance.now();
      const active = win.el.classList.contains('active') && !win.minimized && !document.hidden;
      if (!active && mode === 'play') { mode = 'pause'; music.stop(); pad.reset(); }
      acc = Math.min(acc + (now - last), 250); last = now;
      while (acc >= 1000 / 60) { update(); pad.endFrame(); acc -= 1000 / 60; }
    }
    const sim = setInterval(tick, 8);
    function frame() { raf = requestAnimationFrame(frame); draw(); }
    raf = requestAnimationFrame(frame);
    win.el.__arcade = () => ({ mode, t, game: game?.id, score: game?.score, over: game?.over });

    const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
    const onDown = e => {
      if (!win.el.classList.contains('active') || typing(e)) return;
      const k = KEYMAP[e.key.toLowerCase()];
      if (!k) return;
      e.preventDefault(); initAudio(); pad.down(k);
    };
    const onUp = e => { const k = KEYMAP[e.key.toLowerCase()]; if (k) pad.up(k); };
    addEventListener('keydown', onDown);
    addEventListener('keyup', onUp);
    const offEv = bus.on('pet:event', ev => { if (ev.type === 'record') loadBoard(); }), offCarts = bus.on('arc:refresh', restock);
    if (args?.game) plug(args.game);
    const cleanup = () => { offCarts(); ro.disconnect(); cancelAnimationFrame(raf); clearInterval(sim); music.stop(); removeEventListener('keydown', onDown); removeEventListener('keyup', onUp); offEv(); };
    return { cleanup, onArgs: a => { if (a?.game) plug(a.game); } };
  },
});
