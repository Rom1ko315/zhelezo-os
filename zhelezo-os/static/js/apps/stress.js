// ЖелезоСтресс: стресс-тест процессора и памяти компьютера посетителя (Web Workers)
// с проверкой вычислений на ошибки, графиком производительности и детектором троттлинга.
import { registerApp } from '../wm.js';
import { h, store, cssVar } from '../util.js';
import { unlock } from '../achievements.js';

const WORKER_URL = new URL('./stress-worker.js', import.meta.url);
export const threadsMax = () => Math.max(1, Math.min(64, navigator.hardwareConcurrency || 4));

const MODES = [
  ['int', 'ЦП: целые числа', 'Хеширование и умножения. Греет ядра и проверяет целочисленный блок.'],
  ['float', 'ЦП: плавающая точка', 'Умножение матриц. Нагружает FPU и векторные блоки.'],
  ['mem', 'Память', 'Запись, чтение и копирование больших массивов. Нагружает ОЗУ и контроллер памяти.'],
  ['mix', 'Смешанный', 'Всё по очереди — ближе всего к реальной тяжёлой нагрузке.'],
];
const DURS = [[60, '1 мин'], [300, '5 мин'], [900, '15 мин'], [1800, '30 мин'], [0, 'без ограничения']];

const fmtT = s => `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function fmtRate(mode, ops, bytes) {
  if (mode === 'mem') return `${(bytes / 1e9).toFixed(2)} ГБ/с`;
  if (mode === 'float') return `${(ops / 1e9).toFixed(2)} GFLOPS`;
  if (mode === 'mix') return `${(ops / 1e6).toFixed(0)} Mоп/с · ${(bytes / 1e9).toFixed(1)} ГБ/с`;
  return `${(ops / 1e6).toFixed(0)} млн оп/с`;
}

registerApp({
  id: 'stress', title: 'ЖелезоСтресс', icon: '🔥', w: 760, h: 560, color: 'peach',
  render(body) {
    const maxT = threadsMax();
    const cfg = Object.assign({ mode: 'int', threads: maxT, dur: 300 }, store.get('stressCfg', {}));
    cfg.threads = Math.min(cfg.threads, maxT);

    let workers = [], rates = [], running = false, t0 = 0, elapsed = 0, errors = 0, timer = 0, raf = 0;
    let hist = [], peak = 0, lastFrame = 0, jank = 0, frameMax = 0;

    const modeSel = h('select', { class: 'field', 'aria-label': 'Тест' }, MODES.map(([v, l]) => h('option', { value: v }, l)));
    modeSel.value = cfg.mode;
    const modeHelp = h('small', { class: 'muted' });
    const thr = h('input', { type: 'range', min: '1', max: String(maxT), value: String(cfg.threads), 'aria-label': 'Потоки' });
    const thrLbl = h('b', {});
    const durSel = h('select', { class: 'field', 'aria-label': 'Длительность' }, DURS.map(([v, l]) => h('option', { value: String(v) }, l)));
    durSel.value = String(cfg.dur);
    const btn = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--danger)' } }, '▶ Начать тест');

    const status = h('div', { class: 'st-status idle' }, 'ГОТОВ К ТЕСТУ');
    const timeEl = h('div', { class: 'st-time' }, '00:00:00');
    const tiles = {};
    const tile = (k, label, c) => { tiles[k] = h('b', {}, '—'); return h('div', { class: 'tile', style: { '--c': `var(--${c})` } }, h('small', {}, label), tiles[k]); };
    const chart = h('canvas', { class: 'st-chart' });
    const bars = h('div', { class: 'st-bars' });
    const log = h('ul', { class: 'st-log' });

    body.append(h('div', { class: 'st' },
      h('aside', { class: 'st-side' },
        h('label', {}, h('span', {}, 'Тест'), modeSel), modeHelp,
        h('label', {}, h('span', {}, 'Потоков: ', thrLbl, ` из ${maxT}`), thr),
        h('label', {}, h('span', {}, 'Длительность'), durSel),
        btn,
        h('p', { class: 'st-warn' }, '⚠️ Нагружается ', h('b', {}, 'твой'), ' компьютер, а не сервер сайта. Вентиляторы зашумят, ноутбук нагреется — это нормально. Закрой окно, чтобы сразу остановить.')),
      h('section', { class: 'st-main' },
        h('div', { class: 'st-head' }, status, timeEl),
        h('div', { class: 'tiles' }, tile('rate', 'Скорость', 'mint'), tile('err', 'Ошибок', 'sakura'), tile('thr', 'Троттлинг', 'lemon'), tile('ui', 'Отклик страницы', 'sky')),
        chart,
        h('div', { class: 'st-sub' }, h('small', { class: 'muted' }, 'Скорость по потокам'), bars),
        log)));

    function syncCfg() {
      cfg.mode = modeSel.value; cfg.threads = +thr.value; cfg.dur = +durSel.value;
      thrLbl.textContent = cfg.threads;
      modeHelp.textContent = MODES.find(m => m[0] === cfg.mode)[2];
      store.set('stressCfg', cfg);
    }
    [modeSel, thr, durSel].forEach(el => el.addEventListener('input', syncCfg));
    syncCfg();

    function say(text, kind = '') {
      const now = new Date().toLocaleTimeString('ru-RU');
      log.prepend(h('li', { class: kind }, h('time', {}, now), ' ', text));
      while (log.children.length > 40) log.lastChild.remove();
    }

    function start() {
      syncCfg();
      running = true; errors = 0; hist = []; peak = 0; jank = 0; frameMax = 0; elapsed = 0; tick.warned = false;
      rates = Array.from({ length: cfg.threads }, () => ({ ops: 0, bytes: 0 }));
      const memWords = Math.max(1 << 20, Math.min(4 << 20, Math.floor((256 << 20) / 4 / cfg.threads)));
      try {
        workers = rates.map((r, i) => {
          const w = new Worker(WORKER_URL);
          w.onmessage = e => {
            const d = e.data; if (d.type !== 'tick') return;
            const k = 1000 / d.ms; r.ops = d.ops * k; r.bytes = d.bytes * k;
            if (d.errors) { errors += d.errors; say(`Поток ${i + 1}: результат вычислений не совпал с эталоном (${d.errors})`, 'bad'); setStatus(); }
          };
          w.onerror = ev => { ev.preventDefault?.(); errors++; say(`Поток ${i + 1} упал: ${ev.message || 'ошибка'}`, 'bad'); setStatus(); };
          w.postMessage({ cmd: 'stress', mode: cfg.mode, memWords });
          return w;
        });
      } catch (err) { say('Не удалось запустить потоки: ' + err.message, 'bad'); stop('error'); return; }
      t0 = performance.now(); lastFrame = t0;
      [modeSel, thr, durSel].forEach(el => { el.disabled = true; });
      btn.textContent = '⏹ Остановить'; btn.style.setProperty('--c', 'var(--lemon)');
      say(`Старт: «${MODES.find(m => m[0] === cfg.mode)[1]}», потоков ${cfg.threads}, ${DURS.find(d => d[0] === cfg.dur)[1]}`);
      setStatus();
      timer = setInterval(tick, 500);
      raf = requestAnimationFrame(frame);
    }

    function stop(reason) {
      if (!running) return;
      running = false;
      workers.forEach(w => { try { w.postMessage({ cmd: 'stop' }); w.terminate(); } catch { /* */ } });
      workers = [];
      clearInterval(timer); cancelAnimationFrame(raf);
      [modeSel, thr, durSel].forEach(el => { el.disabled = false; });
      btn.textContent = '▶ Начать тест'; btn.style.setProperty('--c', 'var(--danger)');
      if (reason === 'done') {
        if (errors) { status.className = 'st-status bad'; status.textContent = `ТЕСТ НЕ ПРОЙДЕН · ошибок: ${errors}`; say(`Тест завершён с ошибками: ${errors}. Система нестабильна под нагрузкой.`, 'bad'); }
        else {
          status.className = 'st-status ok'; status.textContent = 'ТЕСТ ПРОЙДЕН · ошибок нет';
          say(`Тест пройден за ${fmtT(elapsed)}: ошибок нет.`, 'ok');
          if (elapsed >= 59) unlock('stress');
        }
      } else if (reason !== 'close') {
        status.className = 'st-status idle'; status.textContent = errors ? `ОСТАНОВЛЕН · ошибок: ${errors}` : 'ОСТАНОВЛЕН ВРУЧНУЮ';
        say(`Тест остановлен на ${fmtT(elapsed)}.`);
        if (!errors && elapsed >= 59) unlock('stress');
      }
    }

    function setStatus() {
      if (!running) return;
      status.className = 'st-status ' + (errors ? 'bad' : 'run');
      status.textContent = errors ? `ИДЁТ ТЕСТ · ОШИБКИ: ${errors}` : 'ИДЁТ ТЕСТ · ошибок нет';
    }

    // главный поток: замеряем, насколько страница «подтормаживает» под нагрузкой
    function frame(now) {
      const dt = now - lastFrame; lastFrame = now;
      jank = jank * 0.9 + dt * 0.1; frameMax = Math.max(frameMax * 0.995, dt);
      raf = requestAnimationFrame(frame);
    }

    function tick() {
      elapsed = (performance.now() - t0) / 1000;
      timeEl.textContent = fmtT(elapsed) + (cfg.dur ? ` / ${fmtT(cfg.dur)}` : '');
      const ops = rates.reduce((a, r) => a + r.ops, 0), bytes = rates.reduce((a, r) => a + r.bytes, 0);
      const val = cfg.mode === 'mem' ? bytes : ops || bytes;
      hist.push(val); if (hist.length > 240) hist.shift();
      // троттлинг: сглаженная скорость (≈4 с) против лучшей сглаженной; в смешанном режиме скорость скачет сама по себе
      const recent = hist.slice(-8), sm = recent.reduce((a, b) => a + b, 0) / recent.length;
      if (elapsed > 6 && recent.length === 8) peak = Math.max(peak, sm);
      tiles.rate.textContent = ops || bytes ? fmtRate(cfg.mode, ops, bytes) : 'разгоняюсь…';
      tiles.err.textContent = String(errors);
      const drop = peak && cfg.mode !== 'mix' ? Math.max(0, 1 - sm / peak) : 0;
      tiles.thr.textContent = cfg.mode === 'mix' ? 'не меряется' : elapsed < 12 ? 'замеряю…' : drop > 0.08 ? `−${Math.round(drop * 100)}% от пика` : 'нет';
      tiles.ui.textContent = `${Math.round(jank)} мс/кадр`;
      if (elapsed > 20 && drop > 0.25 && !tick.warned) { tick.warned = true; say(`Скорость упала на ${Math.round(drop * 100)}% от пика — похоже на троттлинг (перегрев или ограничение питания).`, 'warn'); }
      drawChart();
      drawBars();
      if (cfg.dur && elapsed >= cfg.dur) stop('done');
    }

    function drawChart() {
      const dpr = devicePixelRatio || 1, w = chart.clientWidth, hh = chart.clientHeight;
      if (!w) return;
      chart.width = w * dpr; chart.height = hh * dpr;
      const c = chart.getContext('2d'); c.scale(dpr, dpr);
      c.clearRect(0, 0, w, hh);
      const muted = cssVar('--muted');
      c.strokeStyle = muted; c.globalAlpha = 0.2;
      for (let i = 1; i < 4; i++) { const y = Math.round(hh * i / 4) + 0.5; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
      c.globalAlpha = 1;
      if (hist.length < 2) return;
      const top = Math.max(...hist) * 1.15 || 1, n = 240, step = w / (n - 1), off = n - hist.length;
      c.beginPath();
      hist.forEach((v, i) => { const x = (i + off) * step, y = hh - 3 - (v / top) * (hh - 8); i ? c.lineTo(x, y) : c.moveTo(x, y); });
      c.lineTo(w, hh); c.lineTo(off * step, hh); c.closePath();
      c.fillStyle = cssVar(errors ? '--danger' : '--peach'); c.globalAlpha = 0.5; c.fill(); c.globalAlpha = 1;
      c.beginPath();
      hist.forEach((v, i) => { const x = (i + off) * step, y = hh - 3 - (v / top) * (hh - 8); i ? c.lineTo(x, y) : c.moveTo(x, y); });
      c.strokeStyle = cssVar('--line'); c.lineWidth = 2.5; c.lineJoin = 'round'; c.stroke();
      if (peak) {
        const y = hh - 3 - (peak / top) * (hh - 8);
        c.setLineDash([4, 4]); c.strokeStyle = muted; c.lineWidth = 1; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); c.setLineDash([]);
      }
    }
    function drawBars() {
      const vals = rates.map(r => (cfg.mode === 'mem' ? r.bytes : r.ops || r.bytes));
      const mx = Math.max(...vals, 1);
      bars.replaceChildren(...vals.map((v, i) => h('div', { class: 'st-bar', title: `Поток ${i + 1}` }, h('i', { style: { height: Math.max(3, (v / mx) * 100) + '%' } }))));
    }

    btn.addEventListener('click', () => (running ? stop('user') : start()));
    drawBars();
    say(`Найдено логических потоков: ${maxT}. Выбери тест и нажми «Начать».`);
    return () => stop('close');
  },
});
