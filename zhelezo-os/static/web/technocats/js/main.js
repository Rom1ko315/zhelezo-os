/* =========================================================
   ТехноКоты — вся магия тут
   ========================================================= */
(() => {
  'use strict';

  /* ---------- утилиты ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const rand = (a, b) => Math.random() * (b - a) + a;
  const randi = (a, b) => Math.floor(rand(a, b + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (arr) => arr.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hex = (n) => Array.from({ length: n }, () => '0123456789ABCDEF'[randi(0, 15)]).join('');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const store = {
    get(k, d) { try { const v = localStorage.getItem('tk_' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('tk_' + k, JSON.stringify(v)); } catch { /* приватный режим */ } },
  };

  let userInteracted = false;
  ['pointerdown', 'keydown'].forEach((ev) => addEventListener(ev, () => { userInteracted = true; }, { once: true, capture: true }));

  /* =========================================================
     ЗВУК (синтезируется прямо в браузере, без файлов)
     ========================================================= */
  const Sound = {
    ctx: null,
    enabled: store.get('sound', true),
    purr: null,
    init() {
      if (!userInteracted) return null; // браузеры не дают играть звук до первого клика
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    },
    meow(pitch = 1) {
      if (!this.enabled) return;
      const ctx = this.init(); if (!ctx) return;
      const t = ctx.currentTime, d = rand(0.45, 0.7) / Math.sqrt(pitch);
      const base = rand(480, 620) * pitch;
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(base * 0.8, t);
      o.frequency.linearRampToValueAtTime(base * 1.25, t + d * 0.3);
      o.frequency.linearRampToValueAtTime(base * 0.7, t + d);
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 3.5;
      f.frequency.setValueAtTime(700, t);
      f.frequency.linearRampToValueAtTime(1900, t + d * 0.35);
      f.frequency.linearRampToValueAtTime(650, t + d);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.55, t + 0.05);
      g.gain.setValueAtTime(0.55, t + d * 0.6);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      const lfo = ctx.createOscillator(); lfo.frequency.value = 6;
      const lg = ctx.createGain(); lg.gain.value = 14;
      lfo.connect(lg); lg.connect(o.frequency);
      o.connect(f); f.connect(g); g.connect(ctx.destination);
      o.start(t); lfo.start(t); o.stop(t + d + 0.05); lfo.stop(t + d + 0.05);
    },
    blip(freq = 880, dur = 0.08, type = 'square', vol = 0.06) {
      if (!this.enabled) return;
      const ctx = this.init(); if (!ctx) return;
      const t = ctx.currentTime;
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(ctx.destination);
      o.start(t); o.stop(t + dur + 0.02);
    },
    chime() { [660, 880, 1320].forEach((f, i) => setTimeout(() => this.blip(f, 0.18, 'triangle', 0.12), i * 90)); },
    coin() { this.blip(988, 0.06, 'square', 0.05); setTimeout(() => this.blip(1319, 0.12, 'square', 0.05), 60); },
    setPurr(level) {
      if (!this.ctx && (!userInteracted || level <= 0.01)) return;
      if (!this.enabled || level <= 0.01) {
        if (this.purr) this.purr.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
        return;
      }
      const ctx = this.init(); if (!ctx) return;
      if (!this.purr) {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 46;
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 240;
        const am = ctx.createGain(); am.gain.value = 0.5;
        const lfo = ctx.createOscillator(); lfo.frequency.value = 23;
        const lg = ctx.createGain(); lg.gain.value = 0.5;
        lfo.connect(lg); lg.connect(am.gain);
        const g = ctx.createGain(); g.gain.value = 0;
        o.connect(f); f.connect(am); am.connect(g); g.connect(ctx.destination);
        o.start(); lfo.start();
        this.purr = { g };
      }
      this.purr.g.gain.setTargetAtTime(level * 0.4, ctx.currentTime, 0.1);
    },
  };

  /* =========================================================
     ГЕНЕРАТОР SVG-КОТА
     ========================================================= */
  let catUid = 0;
  function catSVG(o = {}) {
    const id = 'k' + (++catUid);
    const [b1, b2] = o.body || ['#e8ecf5', '#8a94ad'];
    const neon = o.neon || '#00f0ff';
    const acc = o.acc || 'antenna';
    const stroke = '#0b0d18';
    const blinkDelay = (-Math.random() * 5).toFixed(2);

    const eye = (x) => `
      <g transform="translate(${x} 159)">
        <g class="eye-open">
          <circle r="21" fill="${neon}" filter="url(#gl-${id})"/>
          <ellipse class="pupil" rx="6.5" ry="15" fill="#05060d"/>
          <circle cx="-7" cy="-8" r="4" fill="#fff" opacity=".85"/>
        </g>
        <path class="eye-happy" d="M-16 6 Q0 -16 16 6" stroke="${neon}" stroke-width="6" fill="none" stroke-linecap="round" opacity="0" filter="url(#gl-${id})"/>
      </g>`;

    const accs = {
      antenna: `<g class="ant"><line x1="150" y1="84" x2="150" y2="40" stroke="${stroke}" stroke-width="5"/><circle class="ant-tip" cx="150" cy="35" r="9" fill="${neon}" filter="url(#gl-${id})"/></g>`,
      headphones: `<path d="M50 160 Q44 46 150 44 Q256 46 250 160" stroke="#1b1e2e" stroke-width="13" fill="none"/>
        <rect x="30" y="130" width="34" height="62" rx="12" fill="#1b1e2e"/><rect x="236" y="130" width="34" height="62" rx="12" fill="#1b1e2e"/>
        <rect x="36" y="140" width="8" height="42" rx="4" fill="${neon}" filter="url(#gl-${id})"/><rect x="256" y="140" width="8" height="42" rx="4" fill="${neon}" filter="url(#gl-${id})"/>`,
      crown: `<path d="M106 90 L112 44 L132 66 L150 32 L168 66 L188 44 L194 90 Z" fill="#ffd34d" stroke="#8a6200" stroke-width="4" stroke-linejoin="round"/>
        <circle cx="150" cy="70" r="7" fill="#ff2bd6"/><circle cx="125" cy="78" r="5" fill="#00f0ff"/><circle cx="175" cy="78" r="5" fill="#7cff6b"/>`,
      propeller: `<path d="M98 96 Q150 30 202 96 Z" fill="${neon}" stroke="${stroke}" stroke-width="4"/>
        <path d="M150 50 L150 64" stroke="${stroke}" stroke-width="4"/>
        <path d="M118 96 Q150 52 182 96" fill="#ff2bd6" opacity=".55"/>
        <ellipse class="prop" cx="150" cy="46" rx="38" ry="6" fill="#ffe14d" stroke="${stroke}" stroke-width="3"/>`,
      mohawk: `<path d="M118 96 L124 46 L138 82 L150 26 L162 82 L176 46 L182 96 Z" fill="${neon}" stroke="${stroke}" stroke-width="4" stroke-linejoin="round" filter="url(#gl-${id})"/>`,
      halo: `<ellipse class="halo" cx="150" cy="46" rx="48" ry="11" fill="none" stroke="#ffe14d" stroke-width="7" filter="url(#gl-${id})"/>`,
      tophat: `<rect x="112" y="30" width="76" height="56" rx="6" fill="#14151f" stroke="${stroke}" stroke-width="3"/>
        <rect x="112" y="68" width="76" height="10" fill="${neon}"/>
        <rect x="94" y="82" width="112" height="12" rx="6" fill="#14151f" stroke="${stroke}" stroke-width="3"/>`,
      shades: `<g class="shades">
        <rect x="64" y="138" width="172" height="12" fill="#000"/>
        <rect x="82" y="150" width="54" height="12" fill="#000"/><rect x="164" y="150" width="54" height="12" fill="#000"/>
        <rect x="94" y="162" width="36" height="12" fill="#000"/><rect x="176" y="162" width="36" height="12" fill="#000"/>
        <rect x="88" y="150" width="12" height="12" fill="#fff"/><rect x="170" y="150" width="12" height="12" fill="#fff"/>
        <rect x="100" y="162" width="12" height="12" fill="#fff" opacity=".6"/><rect x="182" y="162" width="12" height="12" fill="#fff" opacity=".6"/>
      </g>`,
      none: '',
    };
    const back = acc === 'antenna' ? accs.antenna : '';
    const front = acc === 'antenna' ? '' : (accs[acc] || '');

    return `<svg class="cat" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" width="300" height="300" style="--blink-delay:${blinkDelay}s">
      <defs>
        <linearGradient id="bg-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${b1}"/><stop offset="1" stop-color="${b2}"/></linearGradient>
        <filter id="gl-${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
        <clipPath id="vc-${id}"><rect x="66" y="128" width="168" height="62" rx="31"/></clipPath>
      </defs>
      ${back}
      <path d="M56 150 L76 36 L142 92 Z" fill="url(#bg-${id})" stroke="${stroke}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M244 150 L224 36 L158 92 Z" fill="url(#bg-${id})" stroke="${stroke}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M76 124 L86 66 L124 98 Z" fill="${neon}" opacity=".55"/>
      <path d="M224 124 L214 66 L176 98 Z" fill="${neon}" opacity=".55"/>
      <ellipse cx="150" cy="172" rx="108" ry="88" fill="url(#bg-${id})" stroke="${stroke}" stroke-width="5"/>
      <path d="M150 88 v20 M128 92 l4 18 M172 92 l-4 18" stroke="${stroke}" stroke-opacity=".35" stroke-width="7" stroke-linecap="round"/>
      <circle cx="56" cy="176" r="7" fill="${b2}" stroke="${stroke}" stroke-width="3"/>
      <circle cx="244" cy="176" r="7" fill="${b2}" stroke="${stroke}" stroke-width="3"/>
      <rect x="66" y="128" width="168" height="62" rx="31" fill="#090c18" stroke="${neon}" stroke-width="3"/>
      <g clip-path="url(#vc-${id})"><rect class="vis-scan" x="66" y="128" width="26" height="62" fill="${neon}" opacity=".12"/></g>
      ${eye(116)}${eye(184)}
      <ellipse class="blush" cx="88" cy="210" rx="14" ry="8" fill="#ff5fa8" opacity="0"/>
      <ellipse class="blush" cx="212" cy="210" rx="14" ry="8" fill="#ff5fa8" opacity="0"/>
      <path d="M140 202 h20 l-10 11 z" fill="#ff7ab8" stroke="${stroke}" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M150 213 q-10 14 -22 6 M150 213 q10 14 22 6" stroke="${stroke}" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <g stroke="${stroke}" stroke-width="2.5" fill="${neon}">
        <path d="M78 208 H40 L28 198" fill="none"/><path d="M80 220 H22" fill="none"/>
        <circle cx="28" cy="198" r="4"/><circle cx="22" cy="220" r="4"/>
        <path d="M222 208 H260 L272 198" fill="none"/><path d="M220 220 H278" fill="none"/>
        <circle cx="272" cy="198" r="4"/><circle cx="278" cy="220" r="4"/>
      </g>
      ${front}
    </svg>`;
  }

  /* =========================================================
     UI-хелперы: всплывающий текст, тосты, монеты, ачивки
     ========================================================= */
  function floatText(x, y, text, cls = '') {
    const el = document.createElement('div');
    el.className = 'float-text ' + cls;
    el.textContent = text;
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1150);
  }

  const toastsEl = $('#toasts');
  function toast(html, cls = '') {
    const t = document.createElement('div');
    t.className = 'toast ' + cls;
    t.innerHTML = html;
    toastsEl.appendChild(t);
    setTimeout(() => t.classList.add('out'), 3400);
    setTimeout(() => t.remove(), 3900);
  }

  const coinsEl = $('#coins');
  let coins = store.get('coins', 0);
  coinsEl.textContent = coins.toLocaleString('ru-RU');
  function addCoins(n, x, y) {
    coins += n;
    store.set('coins', coins);
    coinsEl.textContent = coins.toLocaleString('ru-RU');
    const box = coinsEl.parentElement;
    box.classList.remove('bump'); void box.offsetWidth; box.classList.add('bump');
    if (x != null) floatText(x, y - 30, `+${n} ₥`, 'coin');
    if (coins >= 100) unlock('rich');
  }

  const ACH = {
    first_meow: { i: '😺', t: 'Первый контакт', d: 'Кот сказал тебе «мяу»' },
    purr: { i: '💖', t: 'Мастер поглаживаний', d: 'Довёл мурчание до 100%' },
    laser: { i: '🔴', t: 'Лазерный маньяк', d: 'Кот поймал точку 10 раз' },
    sudo: { i: '💻', t: 'sudo make me a sandwich', d: 'Попытался командовать котом' },
    hacker: { i: '🕶️', t: 'Хакер холодильников', d: 'Запустил hack в терминале' },
    konami: { i: '🎮', t: 'Читер', d: 'Ввёл тот самый код' },
    franken: { i: '🧪', t: 'Доктор Франкенкотин', d: 'Собрал 10 котов' },
    rich: { i: '💰', t: 'МяуМиллионер', d: 'Накопил 100 МяуКоинов' },
    paw: { i: '🐾', t: 'Дай пять!', d: 'Поймал выглядывающую лапу' },
    polyglot: { i: '🗣️', t: 'Полиглот', d: 'Поговорил с котом на его языке' },
    cart: { i: '📦', t: 'Шопоголик', d: 'Попытался положить кота в корзину' },
    night: { i: '🌙', t: 'Ночной дожор', d: 'Зашёл на сайт ночью, как настоящий кот' },
    download: { i: '🪪', t: 'Бюрократ', d: 'Скачал паспорт кота' },
    meowtype: { i: '⌨️', t: 'Кот на клавиатуре', d: 'Напечатал «meow» где-то на странице' },
  };
  let unlocked = store.get('ach', {});
  function renderAch() {
    const n = Object.keys(unlocked).filter((k) => ACH[k]).length;
    $('#achCount').textContent = n;
    $('#achProgress').textContent = `Открыто ${n} из ${Object.keys(ACH).length}. Кот впечатлён на ${Math.round((n / Object.keys(ACH).length) * 100)}%.`;
    $('#achGrid').innerHTML = Object.entries(ACH).map(([k, a]) => unlocked[k]
      ? `<div class="ach got"><div class="ai">${a.i}</div><b>${esc(a.t)}</b><span>${esc(a.d)}</span></div>`
      : `<div class="ach locked"><div class="ai">🔒</div><b>???</b><span>${esc(a.d)}</span></div>`).join('');
  }
  function unlock(key) {
    if (unlocked[key] || !ACH[key]) return;
    unlocked[key] = Date.now();
    store.set('ach', unlocked);
    const a = ACH[key];
    toast(`<b>${a.i} Достижение открыто!</b><br>${esc(a.t)}<br><span class="muted small">${esc(a.d)}</span>`, 'ach');
    Sound.chime();
    renderAch();
  }
  renderAch();

  // модалка достижений
  const achModal = $('#achModal');
  $('#achBtn').addEventListener('click', () => { renderAch(); achModal.hidden = false; });
  $('#achClose').addEventListener('click', () => { achModal.hidden = true; });
  achModal.addEventListener('click', (e) => { if (e.target === achModal) achModal.hidden = true; });

  // звук
  const soundBtn = $('#soundBtn');
  const renderSound = () => { soundBtn.textContent = Sound.enabled ? '🔊' : '🔇'; };
  renderSound();
  soundBtn.addEventListener('click', () => {
    Sound.enabled = !Sound.enabled;
    store.set('sound', Sound.enabled);
    renderSound();
    if (Sound.enabled) Sound.meow(); else Sound.setPurr(0);
  });

  /* =========================================================
     ЗАГРУЗОЧНЫЙ ЭКРАН
     ========================================================= */
  async function boot() {
    const bootEl = $('#boot');
    if (sessionStorage.getItem('tk_booted') || reduceMotion) { bootEl.remove(); return; }
    sessionStorage.setItem('tk_booted', '1');
    const log = $('#bootLog'), bar = $('#bootBar');
    let skipped = false;
    bootEl.addEventListener('click', () => { skipped = true; });
    const lines = [
      ['MeowOS BIOS v13.37 — (c) ТехноКоты Inc.', ''],
      ['Проверка усов................ ', '<span class="ok">OK</span>'],
      ['Калибровка хвоста............ ', '<span class="ok">OK</span>'],
      ['Загрузка модуля мурчания..... ', '<span class="ok">OK</span>'],
      ['Поиск коробок................ ', '<span class="warn">найдено: 42</span>'],
      ['Подключение к лазеру......... ', '<span class="ok">OK</span>'],
      ['Режим игнорирования хозяина.. ', '<span class="warn">ВКЛЮЧЁН</span>'],
      ['Запуск интерфейса... ᓚᘏᗢ', ''],
    ];
    for (let i = 0; i < lines.length && !skipped; i++) {
      log.innerHTML += lines[i][0];
      await sleep(140);
      log.innerHTML += lines[i][1] + '\n';
      bar.style.width = ((i + 1) / lines.length) * 100 + '%';
      await sleep(90);
    }
    if (!skipped) await sleep(300);
    bootEl.classList.add('done');
    setTimeout(() => bootEl.remove(), 700);
  }
  boot();

  /* =========================================================
     МАТРИЦА ИЗ «МЯУ» НА ФОНЕ
     ========================================================= */
  (function matrix() {
    const cv = $('#matrix'); const g = cv.getContext('2d');
    const fs = 18; const chars = 'МЯУмяуМРР01=^.^=ᓚᘏᗢ<>{}/\\ω';
    let cols = 0, drops = [], last = 0;
    function resize() {
      cv.width = innerWidth; cv.height = innerHeight;
      cols = Math.ceil(cv.width / fs);
      drops = Array.from({ length: cols }, () => rand(-60, 0));
    }
    resize(); addEventListener('resize', resize);
    function draw(t) {
      requestAnimationFrame(draw);
      if (t - last < 60 || document.hidden) return;
      last = t;
      g.fillStyle = 'rgba(7,6,15,0.14)';
      g.fillRect(0, 0, cv.width, cv.height);
      g.font = `${fs}px "JetBrains Mono", monospace`;
      for (let i = 0; i < cols; i++) {
        const ch = chars[Math.floor(Math.random() * chars.length)];
        g.fillStyle = Math.random() < 0.03 ? '#ff2bd6' : '#00f0ff';
        g.fillText(ch, i * fs, drops[i] * fs);
        if (drops[i] * fs > cv.height && Math.random() > 0.975) drops[i] = 0;
        drops[i] += 1;
      }
    }
    if (!reduceMotion) requestAnimationFrame(draw);
  })();

  /* =========================================================
     HERO-КОТ: следит за курсором, мурчит, мяукает
     ========================================================= */
  const stage = $('#heroCat');
  stage.innerHTML = catSVG({ acc: 'antenna' });
  const heroSvg = $('svg', stage);
  const pupils = $$('.pupil', heroSvg);

  let mouse = { x: innerWidth / 2, y: innerHeight / 2 };
  addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });

  function trackEyes(svg, pups) {
    const r = svg.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    const scale = r.width / 300;
    pups.forEach((p, i) => {
      const ex = r.left + (i === 0 ? 116 : 184) * scale;
      const ey = r.top + 159 * scale;
      const dx = mouse.x - ex, dy = mouse.y - ey;
      const a = Math.atan2(dy, dx);
      const dist = Math.min(1, Math.hypot(dx, dy) / 300);
      p.style.transform = `translate(${Math.cos(a) * 8 * dist}px, ${Math.sin(a) * 5 * dist}px)`;
    });
  }

  const purrBar = $('#purrBar'), purrVal = $('#purrVal');
  let purr = 0, lastPt = null, happy = false;
  stage.addEventListener('pointermove', (e) => {
    if (lastPt) {
      const d = Math.hypot(e.clientX - lastPt.x, e.clientY - lastPt.y);
      purr = Math.min(100, purr + d * 0.07);
    }
    lastPt = { x: e.clientX, y: e.clientY };
  });
  stage.addEventListener('pointerleave', () => { lastPt = null; });

  const MEOWS = ['МЯУ!', 'МРР!', 'мяу?', 'МЯЯЯУ', 'мур~', '*кусь*', 'НЯ!', 'мрряу', '01101101!', 'ФЫР', 'МЯУ.exe'];
  let meowCount = 0;
  stage.addEventListener('click', (e) => {
    meowCount++;
    Sound.meow(rand(0.9, 1.2));
    floatText(e.clientX, e.clientY, pick(MEOWS));
    addCoins(1, e.clientX, e.clientY);
    stage.classList.remove('squish'); void stage.offsetWidth; stage.classList.add('squish');
    unlock('first_meow');
    if (meowCount === 15) toast('😾 Кот: «Ты кликнул по мне 15 раз. Я запомнил твоё лицо.»');
    if (meowCount === 40) toast('🙀 Кот вызвал полицию лап. Шучу. Продолжай.');
  });

  function heroLoop() {
    trackEyes(heroSvg, pupils);
    purr = Math.max(0, purr - 0.22);
    purrBar.style.width = purr + '%';
    purrVal.textContent = Math.round(purr) + '%';
    Sound.setPurr(purr / 100);
    if (!happy && purr >= 97) {
      happy = true;
      heroSvg.classList.add('happy');
      unlock('purr');
      const r = stage.getBoundingClientRect();
      addCoins(5, r.left + r.width / 2, r.top + r.height * 0.2);
      for (let i = 0; i < 8; i++) {
        setTimeout(() => floatText(r.left + rand(0.2, 0.8) * r.width, r.top + rand(0.1, 0.5) * r.height, pick(['💖', '💕', '💗', '✨']), 'heart'), i * 90);
      }
    } else if (happy && purr < 55) {
      happy = false;
      heroSvg.classList.remove('happy');
    }
    requestAnimationFrame(heroLoop);
  }
  requestAnimationFrame(heroLoop);

  /* =========================================================
     БЕГУЩАЯ СТРОКА
     ========================================================= */
  const NEWS = [
    '⚡ СРОЧНО: Барсик взломал холодильник и выложил исходники колбасы на GitHub',
    '📈 Курс МяуКоина вырос на <b>300%</b> после того, как кот сел на клавиатуру трейдера',
    '🚀 SpaceCat отправил первую коробку на Марс. Кот отказался вылезать',
    '🧪 Учёные доказали: кот в коробке одновременно спит и осуждает вас',
    '🔴 Лазерная указка снова не поймана. Расследование продолжается',
    '🛰️ Спутник ТехноКот-1 сбит с орбиты лапой. «Он просто стоял на краю», — заявил кот',
    '🥒 Огурец признан оружием массового испуга',
    '💾 Вышло обновление MeowOS 13.37: добавлено мурчание в 8K',
  ];
  const tickerHtml = NEWS.map((n) => `<span>${n}</span>`).join('');
  $('#ticker').innerHTML = tickerHtml + tickerHtml;

  /* =========================================================
     КАТАЛОГ МОДЕЛЕЙ
     ========================================================= */
  const MODELS = [
    { name: 'Мурзик.exe', tag: 'ХИТ', neon: '#00f0ff', body: ['#e8ecf5', '#8a94ad'], acc: 'antenna',
      specs: ['Мурчание: 40 дБ, стерео', 'Батарея: 16 часов сна без подзарядки', 'Режим «уронить кружку» из коробки', 'Совместим с любыми коленями'],
      price: '4 990 ₽', note: 'или 3 сосиски' },
    { name: 'Барсик Pro Max', tag: 'NEW', neon: '#ff2bd6', body: ['#ffb46b', '#c8642a'], acc: 'headphones',
      specs: ['3 камеры (все смотрят на вас с осуждением)', 'ProMotion-хвост 120 Гц', 'Face ID: не узнаёт вас без еды', 'Шумоподавление пылесоса'],
      price: '1 почка', note: 'рассрочка на 9 жизней' },
    { name: 'КотоТрон 3000', tag: 'PRO', neon: '#7cff6b', body: ['#9aa3b5', '#4b5368'], acc: 'mohawk',
      specs: ['Промышленный захват коробок любого размера', 'Лазерная пушка (для самоуспокоения)', 'Прыжок на шкаф: 0.2 сек', 'Броня от тапка класса А'],
      price: '3 000 сосисок', note: 'доставка дроном' },
    { name: 'Кибер-Василий', tag: 'OPEN SOURCE', neon: '#ffe14d', body: ['#3a3f52', '#14161f'], acc: 'shades',
      specs: ['Работает на Linux, пишет на Rust', 'Коммитит в 3 часа ночи (топотом)', 'Не принимает pull requests', 'Лицензия: MIT (Meow Is Tyranny)'],
      price: 'Бесплатно*', note: '*кормить пожизненно' },
    { name: 'Пушок Nano', tag: 'MINI', neon: '#b388ff', body: ['#f5f0e6', '#c9bfa8'], acc: 'propeller',
      specs: ['Помещается в любую коробку', '…даже если не помещается', 'Встроенный пропеллер для полётов на холодильник', 'Вес: 3 кг чистой милоты'],
      price: '0.01 BTC', note: 'принимаем вкусняшками' },
    { name: 'Сфинкс Quantum', tag: 'BETA', neon: '#ff6b6b', body: ['#ff9ad5', '#b5468a'], acc: 'halo',
      specs: ['Одновременно на столе и под диваном', 'Пока не смотришь — что-то ломает', 'Коллапсирует волновую функцию при звуке консервы', 'Гарантия: неопределена'],
      price: '¯\\_(ツ)_/¯', note: 'цена меняется при наблюдении' },
  ];
  const CART_REPLIES = [
    '📦 Кот отказался лезть в корзину. Но залез в коробку от неё.',
    '😼 Кот положил в корзину ВАС. Оформление заказа: 1 человек, бессрочно.',
    '🛒 Корзина опрокинута. Кот смотрит вам в глаза и не извиняется.',
    '💤 Кот уснул в корзине. Будить нельзя. Заказ отложен на 16 часов.',
    '🐾 Ошибка 418: Я — кот, а не товар.',
    '🧾 Кот уже оплатил себя вашей картой. Спасибо за покупку!',
  ];
  const grid = $('#modelsGrid');
  grid.innerHTML = MODELS.map((m) => `
    <article class="model-card reveal" style="--neon:${m.neon}">
      <div class="model-tag">${esc(m.tag)}</div>
      <div class="model-cat">${catSVG(m)}</div>
      <h3>${esc(m.name)}</h3>
      <ul class="specs">${m.specs.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
      <div class="model-foot">
        <div class="price">${esc(m.price)}<small>${esc(m.note)}</small></div>
        <button class="btn btn-ghost btn-small" data-cart>В корзину</button>
      </div>
    </article>`).join('');

  $$('.model-card').forEach((card) => {
    const svg = $('svg', card), pups = $$('.pupil', svg);
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      card.style.setProperty('--mx', px * 100 + '%');
      card.style.setProperty('--my', py * 100 + '%');
      if (!reduceMotion) card.style.transform = `perspective(900px) rotateY(${(px - 0.5) * 10}deg) rotateX(${(0.5 - py) * 10}deg)`;
      trackEyes(svg, pups);
    });
    card.addEventListener('pointerleave', () => {
      card.style.transform = '';
      pups.forEach((p) => { p.style.transform = ''; });
    });
    $('.model-cat', card).addEventListener('click', (e) => {
      Sound.meow(rand(0.8, 1.4));
      floatText(e.clientX, e.clientY, pick(MEOWS));
      unlock('first_meow');
    });
    $('[data-cart]', card).addEventListener('click', (e) => {
      toast(pick(CART_REPLIES));
      Sound.blip(220, 0.15, 'sawtooth', 0.05);
      unlock('cart');
      const b = e.currentTarget;
      b.textContent = pick(['Кот против', 'Нет.', 'Мяу?!', 'Ещё раз?']);
      setTimeout(() => { b.textContent = 'В корзину'; }, 1600);
    });
  });

  /* =========================================================
     СТАТИСТИКА
     ========================================================= */
  const mugsEl = $('#mugs');
  let mugs = 0, mugsLive = false;
  function countUp(el) {
    const target = +el.dataset.count;
    const start = performance.now(), dur = 1600;
    const step = (t) => {
      const p = Math.min(1, (t - start) / dur);
      const v = Math.floor(target * (1 - Math.pow(1 - p, 3)));
      el.textContent = v.toLocaleString('ru-RU');
      if (p < 1) requestAnimationFrame(step);
      else if (el === mugsEl) { mugs = target; mugsLive = true; }
    };
    requestAnimationFrame(step);
  }
  (function mugTicker() {
    if (mugsLive) {
      mugs += randi(1, 3);
      mugsEl.textContent = mugs.toLocaleString('ru-RU');
      mugsEl.classList.remove('tick'); void mugsEl.offsetWidth; mugsEl.classList.add('tick');
    }
    setTimeout(mugTicker, rand(900, 2600));
  })();

  /* ---------- reveal при скролле ---------- */
  $$('.section-head, .stat, .review, .faq details, .translator, .term, .builder').forEach((el) => el.classList.add('reveal'));
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      en.target.classList.add('in');
      const b = en.target.querySelector && en.target.querySelector('[data-count]');
      if (b && !b.dataset.done) { b.dataset.done = '1'; countUp(b); }
      io.unobserve(en.target);
    });
  }, { threshold: 0.15 });
  $$('.reveal').forEach((el) => io.observe(el));

  /* =========================================================
     КОТОКОНСТРУКТОР
     ========================================================= */
  const PRE = ['Кибер', 'Нано', 'Мега', 'Турбо', 'Квантовый', 'Нео', 'Гипер', 'Пиксель', 'Плазма', 'Ультра', 'Крипто', 'Робо'];
  const NAMES = ['Барсик', 'Мурзик', 'Васька', 'Пушок', 'Рыжик', 'Тишка', 'Снежок', 'Кексик', 'Бублик', 'Персик', 'Котлета', 'Шпротик', 'Маркиз', 'Пельмень', 'Тостер'];
  const SUF = ['3000', '.exe', 'Pro Max', 'X', 'v2.0', 'Ultra', 'Turbo', '9000', 'Mini', 'Lite', 'RTX', '2077', 'GT', 'Prime'];
  const BODIES = [['#e8ecf5', '#8a94ad'], ['#3a3f52', '#14161f'], ['#ffb46b', '#c8642a'], ['#f5f0e6', '#c9bfa8'], ['#9aa3b5', '#4b5368'], ['#ff9ad5', '#b5468a'], ['#a7f3ff', '#3a8fa8']];
  const ACCS = ['antenna', 'headphones', 'crown', 'propeller', 'mohawk', 'halo', 'tophat', 'shades', 'none'];
  const ABIL = [
    'Взламывает холодильник за 0.3 сек', 'Телепортируется на клавиатуру во время созвона', 'Видит призраков в 4K',
    'Мурчит в формате Dolby Atmos', 'Роняет предметы с гравитационной точностью', 'Спит 23 часа в режиме энергосбережения',
    'Открывает двери силой мысли (и лапой)', 'Хранит обиды в облаке', 'Прожигает взглядом стены',
    'Майнит МяуКоины во сне', 'Слышит открытие консервы через 3 стены', 'Перегревает ноутбук, сидя на нём',
    'Заказывает корм через Алису без спроса', 'Знает, где ты спрятал вкусняшки', 'Чихает в ультразвуке',
    'Делает вид, что не слышит своё имя', 'Развивает скорость 80 км/ч в 3 часа ночи',
  ];
  const WEAK = ['Огурцы', 'Пылесос', 'Ванна', 'Закрытые двери', 'Пустая миска (видно дно!)', 'Ветеринар', 'Красная точка', 'Понедельники', 'Фен', 'Слово «нельзя» (не понимает)'];
  const QUOTES = ['«Я не толстый, у меня большой объём памяти.»', '«Корми или удалю систему.»', '«Мяу — это не слово, это API.»', '«Коробка — лучший сервер.»', '«Сплю, значит существую.»', '«Мой хозяин — это я.»', '«Не баг, а фича.»'];

  let currentCat = null;
  let genCount = store.get('gen', 0);
  const passport = $('#passport');

  function genCat() {
    const hue = randi(0, 359);
    const stats = [['Мурчание', randi(20, 100)], ['Хаос', randi(40, 100)], ['Хакерство', randi(5, 100)], ['Лень', randi(85, 100)], ['Милота', randi(95, 100)]];
    return {
      name: `${pick(PRE)} ${pick(NAMES)} ${pick(SUF)}`,
      neon: `hsl(${hue}, 100%, 62%)`,
      body: pick(BODIES),
      acc: pick(ACCS),
      sn: `TK-${hex(4)}-${hex(4)}`,
      fw: `MeowOS ${randi(9, 15)}.${randi(0, 99)}.${randi(0, 9)}`,
      stats,
      abilities: shuffle(ABIL).slice(0, 3),
      weakness: pick(WEAK),
      quote: pick(QUOTES),
    };
  }

  function renderPassport(cat) {
    passport.style.setProperty('--pc', cat.neon);
    passport.innerHTML = `
      <div class="pp-cat">${catSVG(cat)}</div>
      <div class="pp-info">
        <div class="pp-sn">SN: ${cat.sn}</div>
        <div class="pp-name">${esc(cat.name)}</div>
        <div class="pp-fw">▸ прошивка ${cat.fw}</div>
        <div class="pp-stats">${cat.stats.map(([k, v]) => `
          <div class="pp-stat"><span>${k}</span><div class="bar"><i data-w="${v}"></i></div><span class="v">${v}%</span></div>`).join('')}
        </div>
        <ul class="pp-list">${cat.abilities.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>
        <div class="pp-weak">☠ Слабость: ${esc(cat.weakness)}</div>
        <div class="pp-quote">${esc(cat.quote)}</div>
      </div>`;
    passport.classList.remove('printing'); void passport.offsetWidth; passport.classList.add('printing');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      $$('.bar i', passport).forEach((i) => { i.style.width = i.dataset.w + '%'; });
    }));
    const svg = $('svg', passport); const pups = $$('.pupil', svg);
    passport.onpointermove = () => trackEyes(svg, pups);
    $('.pp-cat', passport).onclick = (e) => { Sound.meow(rand(0.8, 1.3)); floatText(e.clientX, e.clientY, pick(MEOWS)); };
  }

  function newCat(user) {
    currentCat = genCat();
    renderPassport(currentCat);
    if (user) {
      genCount++;
      store.set('gen', genCount);
      Sound.blip(randi(300, 900), 0.1, 'square', 0.05);
      setTimeout(() => Sound.meow(rand(0.8, 1.4)), 250);
      if (genCount >= 10) unlock('franken');
    }
    $('#genCounter').textContent = `Собрано котов: ${genCount}`;
  }
  newCat(false);
  $('#genBtn').addEventListener('click', () => newCat(true));

  function passportText(c) {
    return `🐱 ${c.name}\nSN: ${c.sn} · ${c.fw}\n` +
      c.stats.map(([k, v]) => `${k}: ${v}%`).join(' · ') + '\n' +
      c.abilities.map((a) => `⚡ ${a}`).join('\n') + `\n☠ Слабость: ${c.weakness}\n${c.quote}\n— ${location.href.split('#')[0]}`;
  }
  $('#copyBtn').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(passportText(currentCat));
      toast('📋 Паспорт кота скопирован! Отправь его другу, пусть завидует.');
    } catch {
      toast('😿 Не удалось скопировать — кот сидит на буфере обмена.');
    }
  });

  // скачивание PNG-паспорта (рисуем на canvas)
  function wrapText(ctx, text, x, y, maxW, lh) {
    const words = text.split(' '); let line = '';
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, y); line = w; y += lh; } else line = test;
    }
    ctx.fillText(line, x, y);
    return y + lh;
  }
  $('#dlBtn').addEventListener('click', async () => {
    const c = currentCat; if (!c) return;
    const W = 900, H = 1200;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d');
    const bg = x.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#1e1a3c'); bg.addColorStop(1, '#07060f');
    x.fillStyle = bg; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(0,240,255,.06)'; x.lineWidth = 1;
    for (let i = 0; i < W; i += 40) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, H); x.stroke(); }
    for (let i = 0; i < H; i += 40) { x.beginPath(); x.moveTo(0, i); x.lineTo(W, i); x.stroke(); }
    x.strokeStyle = c.neon; x.lineWidth = 6; x.shadowColor = c.neon; x.shadowBlur = 30;
    x.strokeRect(30, 30, W - 60, H - 60); x.shadowBlur = 0;

    x.fillStyle = '#8f8ab3'; x.font = '700 22px "JetBrains Mono", monospace'; x.textAlign = 'center';
    x.fillText('ТЕХНОКОТЫ · ОФИЦИАЛЬНЫЙ ПАСПОРТ', W / 2, 90);

    try {
      const img = new Image();
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(catSVG(c));
      await img.decode();
      x.drawImage(img, W / 2 - 190, 110, 380, 380);
    } catch { /* без картинки тоже норм */ }

    x.fillStyle = c.neon; x.shadowColor = c.neon; x.shadowBlur = 20;
    x.font = '900 52px "Unbounded", sans-serif';
    wrapText(x, c.name, W / 2, 560, W - 140, 60);
    x.shadowBlur = 0;
    x.fillStyle = '#7cff6b'; x.font = '24px "JetBrains Mono", monospace';
    x.fillText(`SN: ${c.sn}  ·  ${c.fw}`, W / 2, 660);

    x.textAlign = 'left';
    let y = 720;
    c.stats.forEach(([k, v]) => {
      x.fillStyle = '#e9e7ff'; x.font = '24px "JetBrains Mono", monospace';
      x.fillText(k, 90, y + 18);
      x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(300, y, 440, 22);
      x.fillStyle = c.neon; x.fillRect(300, y, 440 * v / 100, 22);
      x.fillStyle = '#8f8ab3'; x.fillText(v + '%', 760, y + 18);
      y += 44;
    });
    y += 20;
    x.fillStyle = '#e9e7ff'; x.font = '24px "JetBrains Mono", monospace';
    c.abilities.forEach((a) => { y = wrapText(x, '⚡ ' + a, 90, y, W - 180, 34); });
    x.fillStyle = '#ff8fa3'; y = wrapText(x, '☠ Слабость: ' + c.weakness, 90, y + 6, W - 180, 34);
    x.fillStyle = '#ffe14d'; x.font = 'italic 24px "JetBrains Mono", monospace';
    wrapText(x, c.quote, 90, y + 10, W - 180, 34);

    x.textAlign = 'center'; x.fillStyle = '#8f8ab3'; x.font = '18px "JetBrains Mono", monospace';
    x.fillText(location.host || 'технокоты', W / 2, H - 56);

    const a = document.createElement('a');
    a.download = `technocat-${c.sn}.png`;
    a.href = cv.toDataURL('image/png');
    document.body.appendChild(a); a.click(); a.remove();
    unlock('download');
    zosTell('passport');
    toast('🪪 Паспорт выдан! Кот подписал его лапой.');
  });

  /* =========================================================
     МЯУ-ПЕРЕВОДЧИК
     ========================================================= */
  const CAT_WORDS = ['мяу', 'мрр', 'мурр', 'мяяяу', 'мр-мяу', 'фыр', 'мииу', 'ммрр', 'прр', 'ня', 'мяв', 'мурмяу', 'мрряу', 'кхх'];
  const CAT_PHRASES = [
    'Насыпь корм. Немедленно.', 'Я не просил тебя приходить домой, но раз уж пришёл — корми.',
    'Эта коробка теперь моя. И диван. И ты.', 'Открой дверь. Нет, я передумал. Открой снова.',
    'Я уронил твою кружку в научных целях.', 'Почему миска наполовину пуста? Я вижу дно!',
    'Твоя клавиатура тёплая. Я тут поживу.', 'В 4 утра будет плановое мяуканье. Не благодари.',
    'Я люблю тебя. Но еду я люблю больше.', 'Погладь. Нет, не там. Всё, ты уволен.',
    'Я видел что-то в углу. Тебе лучше не знать.', 'Прошивка обновлена. Теперь я игнорирую тебя в 2 раза эффективнее.',
    'Человек, ты сегодня хорошо справляешься. Для человека.', 'Я хочу на улицу. Нет, там мокро. Верни меня.',
  ];
  const hash = (s) => { let h = 2166136261; for (const ch of s) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  let trDir = 'h2c', lastTr = '';
  const trIn = $('#trIn'), trOut = $('#trOut');
  $$('.tr-tab').forEach((tab) => tab.addEventListener('click', () => {
    $$('.tr-tab').forEach((t) => t.classList.toggle('active', t === tab));
    trDir = tab.dataset.dir;
    trIn.placeholder = trDir === 'h2c'
      ? 'Напиши что-нибудь коту... например: «Слезь с клавиатуры!»'
      : 'Вставь кошачью речь... например: «мяу мрр мяяяу»';
    trOut.innerHTML = '<span class="muted">Здесь появится перевод…</span>';
    lastTr = '';
  }));

  function translate(text) {
    text = text.trim();
    if (!text) return trDir === 'h2c' ? 'Мяу? (кот ждёт, когда ты что-нибудь напишешь)' : 'Кот молчит. Это тоже ответ. Плохой.';
    if (trDir === 'h2c') {
      return text.replace(/[\p{L}\p{N}]+/gu, (w) => {
        let cw = CAT_WORDS[hash(w.toLowerCase()) % CAT_WORDS.length];
        if (w.length > 7) cw = cw.replace(/[яур]/, (m) => m.repeat(3));
        return w[0] === w[0].toUpperCase() && w[0] !== w[0].toLowerCase() ? cw[0].toUpperCase() + cw.slice(1) : cw;
      });
    }
    return CAT_PHRASES[hash(text.toLowerCase()) % CAT_PHRASES.length];
  }
  let typingTimer = null;
  function doTranslate() {
    const res = translate(trIn.value);
    lastTr = res;
    clearInterval(typingTimer);
    trOut.textContent = '';
    trOut.classList.add('typing');
    let i = 0;
    typingTimer = setInterval(() => {
      trOut.textContent = res.slice(0, ++i);
      if (i % 3 === 0) Sound.blip(rand(600, 1200), 0.02, 'square', 0.02);
      if (i >= res.length) { clearInterval(typingTimer); trOut.classList.remove('typing'); }
    }, 22);
    if (trIn.value.trim()) unlock('polyglot');
  }
  $('#trBtn').addEventListener('click', doTranslate);
  trIn.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) doTranslate(); });
  $('#trSay').addEventListener('click', () => {
    if (!lastTr) doTranslate();
    const text = lastTr || translate(trIn.value);
    if (trDir === 'h2c') {
      const n = Math.min(6, Math.max(1, text.split(/\s+/).length));
      for (let i = 0; i < n; i++) setTimeout(() => Sound.meow(rand(0.8, 1.4)), i * 420);
    } else if ('speechSynthesis' in window && Sound.enabled) {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ru-RU'; u.pitch = 1.6; u.rate = 1.05;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    } else {
      Sound.meow();
    }
  });

  /* =========================================================
     ТЕРМИНАЛ MeowOS
     ========================================================= */
  const termOut = $('#termOut'), termIn = $('#termIn');
  const history = []; let hIdx = 0; let busy = false;
  function tprint(html, cls = '') {
    const d = document.createElement('div');
    if (cls) d.className = cls;
    d.innerHTML = html;
    termOut.appendChild(d);
    termOut.scrollTop = termOut.scrollHeight;
  }
  const FILES = {
    'миска.exe': 'Ошибка: миска пуста. Немедленно исправьте эту критическую уязвимость.',
    'лазер.dll': 'Библиотека не загружена: красная точка снова убежала.',
    'план_захвата_мира.txt': 'ПЛАН:\n  1. Стать милым ✅\n  2. Получить доступ к холодильнику ✅\n  3. Сесть на клавиатуру президента ⏳\n  4. Объявить коробки государственной валютой\n  5. Спать',
    'носок_хозяина.zip': 'Архив повреждён. Кот его пожевал.',
    'пароли.txt': 'кискискис\nмяу123\nqwerty (это кот прошёлся по клавиатуре)',
  };
  const ASCII_CAT = ` /\\_/\\\n( o.o )   мяу.\n > ^ <\n`;
  const CMDS = {
    help: () => tprint(
      '<span class="t-y">Доступные команды:</span>\n' +
      '  <span class="t-c">help</span>        — эта справка\n' +
      '  <span class="t-c">meow</span>        — сказать «мяу»\n' +
      '  <span class="t-c">whoami</span>      — кто ты в этом доме\n' +
      '  <span class="t-c">ls</span>          — файлы кота\n' +
      '  <span class="t-c">cat</span> [файл]  — показать файл (или кота)\n' +
      '  <span class="t-c">feed</span>        — покормить кота\n' +
      '  <span class="t-c">hack</span>        — взломать холодильник\n' +
      '  <span class="t-c">ping</span> кот    — проверить связь с котом\n' +
      '  <span class="t-c">laser</span>       — лазерная указка вкл/выкл\n' +
      '  <span class="t-c">rain</span>        — котопад\n' +
      '  <span class="t-c">coins</span>       — баланс МяуКоинов\n' +
      '  <span class="t-c">date</span>        — текущее время\n' +
      '  <span class="t-c">clear</span>       — очистить экран\n' +
      '<span class="t-dim">  …и ещё пара секретных команд. Ищи.</span>'),
    meow: () => { tprint('<span class="t-m">МЯУ!</span>'); Sound.meow(); unlock('first_meow'); },
    whoami: () => tprint('Ты — <span class="t-y">человек</span>. Должность: обслуживающий персонал.\nУровень доступа: открыватель консервов (3 из 10).'),
    ls: () => tprint(Object.keys(FILES).map((f) => `<span class="${f.endsWith('/') ? 't-c' : ''}">${esc(f)}</span>`).join('   ') + '   <span class="t-c">коробка/</span>'),
    cat: (args) => {
      const f = args.join(' ');
      if (!f) return tprint(esc(ASCII_CAT), 't-y');
      if (f.startsWith('коробка')) return tprint('cat: коробка/: Это директория. И в ней сидит кот.', 't-err');
      if (FILES[f]) return tprint(esc(FILES[f]));
      tprint(`cat: ${esc(f)}: Нет такого файла. Возможно, кот его закопал.`, 't-err');
    },
    feed: () => {
      const r = pick(['Кот съел корм за 0.4 сек и смотрит на тебя, как будто ты его не кормил 3 дня.', 'Кот понюхал корм и ушёл. Это не тот вкус. Попробуй ещё раз.', 'Корм принят. Мурчание +20%. Уважение к тебе: без изменений.', 'Кот съел корм. И твой бутерброд. И половину кактуса.']);
      tprint('🍗 ' + r); addCoins(1);
    },
    hack: async () => {
      busy = true;
      const steps = ['Подключение к холодильнику Samsung FridgeOS…', 'Обход защиты «мама не разрешает»…', 'Подбор пароля: кискискис…', 'Брутфорс дверцы лапой…', 'Отключение датчика «кто опять открыл»…'];
      for (const s of steps) {
        tprint(`<span class="t-dim">[*]</span> ${s}`);
        await sleep(380);
        let bar = '';
        for (let i = 0; i <= 20; i += 4) { bar = '█'.repeat(i) + '░'.repeat(20 - i); termOut.lastChild.innerHTML = `<span class="t-dim">[*]</span> ${s} <span class="t-c">${bar}</span>`; await sleep(50); }
        Sound.blip(rand(400, 1000), 0.04);
      }
      tprint('<span class="t-y">[✓] ДОСТУП ПОЛУЧЕН.</span> Добыто: 🧀 сыр ×1, 🌭 сосиска ×3, 🥒 огурец ×1 (<span class="t-err">ОПАСНО!</span>)');
      unlock('hacker'); addCoins(5); busy = false;
    },
    ping: (args) => {
      const t = args.join(' ') || 'кот';
      tprint(`PING ${esc(t)}: 56 байт мурчания.\nОтвет от ${esc(t)}: прочитано ✓✓\nОтвет от ${esc(t)}: проигнорировано.\n--- потеряно 100% внимания ---`);
    },
    laser: () => { toggleLaser(); tprint(laserOn ? '🔴 Лазер активирован. Вывожу кота на охоту. (Esc — выключить)' : 'Лазер выключен. Кот разочарован.'); },
    rain: () => { catRain(); tprint('🐱🐱🐱 Внимание: возможны осадки в виде котов.'); },
    coins: () => tprint(`Баланс: <span class="t-y">${coins.toLocaleString('ru-RU')} ₥</span> МяуКоинов. Курс: 1 ₥ = 1 почёсывание за ухом.`),
    date: () => tprint(`${new Date().toLocaleString('ru-RU')} — то есть <span class="t-y">время кормить кота</span>. Как и всегда.`),
    clear: () => { termOut.innerHTML = ''; },
    exit: () => tprint('Нельзя выйти. Кот сидит на клавиатуре.', 't-err'),
    shutdown: () => tprint('Отказано. Кот спит на ноутбуке — он тёплый.', 't-err'),
    reboot: () => tprint('Перезагрузка кота невозможна. Попробуй дать ему поспать 16 часов.', 't-err'),
    rm: (args) => {
      const t = args.join(' ');
      if (/mouse|мыш/i.test(t)) tprint('🐭 Мышь удалена. Шучу — она убежала за плинтус.');
      else if (/-rf/.test(t)) tprint('rm: Кот предусмотрительно уронил твой rm со стола.', 't-err');
      else tprint('rm: Кот не разрешает ничего удалять. Он всё хранит. Особенно обиды.', 't-err');
    },
    sudo: (args) => {
      unlock('sudo');
      if (args[0] === 'feed') { tprint('[sudo] пароль для человек: ********\n<span class="t-y">Пароль принят.</span> Выдано 1 кг премиального корма. Кот наконец-то доволен (на 5 минут).'); addCoins(3); return; }
      tprint('Пользователь «человек» не входит в группу <span class="t-m">cats</span>.\nОб этом инциденте будет доложено Главному Коту.', 't-err');
    },
    git: (args) => tprint(args[0] === 'push' ? 'git push: отклонено. Кот уже запушил что-то со стола.' : 'git: кот сидит на ветке main. Переключиться невозможно.', 't-err'),
    vim: () => tprint('Ты вошёл в vim. Кот тоже не знает, как отсюда выйти. Вы застряли тут вместе. Навсегда. 💕'),
    meowmeow: () => { tprint('<span class="t-m">🌈 СЕКРЕТНЫЙ РЕЖИМ АКТИВИРОВАН</span>'); rainbow(); },
    hello: () => tprint('Мур, привет! 👋'),
    привет: () => tprint('Мур, привет! 👋'),
    pet: () => { tprint('Ты погладил кота через терминал. Он ничего не почувствовал, но оценил жест. 💖'); },
  };
  CMDS['?'] = CMDS.help;
  CMDS.помощь = CMDS.help;
  CMDS.мяу = CMDS.meow;

  tprint('<span class="t-c">MeowOS 13.37 LTS</span> (GNU/Мурлинукс x86_64)');
  tprint('<span class="t-dim">Последний вход: только что, с подоконника.</span>');
  tprint('Введи <span class="t-y">help</span>, чтобы получить список команд.\n');

  $('#termForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    const raw = termIn.value.trim();
    termIn.value = '';
    tprint(`<b>человек@meowos:~$</b> ${esc(raw)}`, 't-cmd');
    if (!raw) return;
    history.push(raw); hIdx = history.length;
    const [cmd, ...args] = raw.split(/\s+/);
    const fn = CMDS[cmd.toLowerCase()];
    Sound.blip(1200, 0.03, 'square', 0.03);
    if (fn) await fn(args);
    else tprint(`мяу? Команда «${esc(cmd)}» не найдена. Попробуй <span class="t-y">help</span> или погладь кота.`, 't-err');
  });
  termIn.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' && history.length) { hIdx = Math.max(0, hIdx - 1); termIn.value = history[hIdx]; e.preventDefault(); }
    if (e.key === 'ArrowDown' && history.length) { hIdx = Math.min(history.length, hIdx + 1); termIn.value = history[hIdx] || ''; e.preventDefault(); }
  });
  $('#term').addEventListener('click', () => { if (!getSelection().toString()) termIn.focus({ preventScroll: true }); });

  /* =========================================================
     ЛАЗЕРНАЯ УКАЗКА + КОТ-ПРЕСЛЕДОВАТЕЛЬ
     ========================================================= */
  // Мост в ЖелезоOS: если сайт открыт внутри ЖелезоНавигатора, сообщаем ему о важных событиях.
  // Уходит только короткий код события; ЖелезоOS сама решает, что с ним делать.
  function zosTell(ev) { try { if (parent !== window) parent.postMessage({ zos: 'cats', ev }, location.origin); } catch { /* открыто отдельно */ } }

  const dot = $('#laserDot'), chaser = $('#chaser');
  chaser.innerHTML = catSVG({ acc: 'propeller', neon: '#ff2bd6', body: ['#ffb46b', '#c8642a'] });
  let laserOn = false;
  let cx = -100, cy = innerHeight / 2, vx = 0, vy = 0;
  let catches = store.get('catches', 0), lastCatch = 0;
  const laserBtn = $('#laserBtn');

  function toggleLaser(force) {
    laserOn = typeof force === 'boolean' ? force : !laserOn;
    document.body.classList.toggle('laser-mode', laserOn);
    laserBtn.classList.toggle('on', laserOn);
    if (laserOn) {
      cx = -100; cy = innerHeight * 0.5; vx = vy = 0;
      dot.style.transform = `translate(${mouse.x}px, ${mouse.y}px)`;
      toast('🔴 Лазер включён! Води курсором — кот будет охотиться. <span class="muted">Esc — выключить</span>');
      requestAnimationFrame(laserLoop);
    }
  }
  laserBtn.addEventListener('click', () => toggleLaser());
  $('#heroLaser').addEventListener('click', () => toggleLaser(true));
  addEventListener('pointermove', (e) => { if (laserOn) dot.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`; }, { passive: true });

  // Квест ЖелезоOS «Лапки на клавиатуре»: лазер высвечивает след сбежавшего Барсика у кота в подвале страницы
  let pawShown = false;
  function laserPaw(e) {
    if (!laserOn || pawShown || !e.target || !e.target.closest || !e.target.closest('#footerCat')) return;
    pawShown = true;
    let known = false;
    try { known = localStorage.getItem('zos:pawLaser') === 'true'; localStorage.setItem('zos:pawLaser', 'true'); } catch { /* приватный режим */ }
    floatText(e.clientX, e.clientY - 30, '🐾 СЛЕД!', 'catch');
    Sound.meow(1.5);
    toast(known ? '🐾 Тот самый след. Барсик Pro Max тут уже наследил.' : '🐾 <b>Лазер высветил след лапки!</b><br>Здесь проходил Барсик Pro Max. ЖелезоOS уже в курсе.');
    zosTell('paw');
  }
  addEventListener('pointermove', laserPaw, { passive: true });
  addEventListener('pointerdown', laserPaw, { passive: true });

  function laserLoop() {
    if (!laserOn) return;
    const dx = mouse.x - cx, dy = mouse.y - cy;
    const dist = Math.hypot(dx, dy);
    vx += dx * 0.0045; vy += dy * 0.0045;
    vx *= 0.9; vy *= 0.9;
    cx += vx; cy += vy;
    const flip = vx < -0.3 ? -1 : 1;
    chaser.style.transform = `translate(${cx - 40}px, ${cy - 40}px) rotate(${Math.max(-25, Math.min(25, vx * 2))}deg) scaleX(${flip})`;
    const now = performance.now();
    if (dist < 26 && now - lastCatch > 1400) {
      lastCatch = now;
      catches++;
      store.set('catches', catches);
      floatText(mouse.x, mouse.y, pick(['ПОЙМАЛ!', 'ЕСТЬ!', 'ХАП!', 'МОЁ!']), 'catch');
      addCoins(2, mouse.x, mouse.y);
      Sound.meow(1.35);
      if (catches >= 10) unlock('laser');
    }
    requestAnimationFrame(laserLoop);
  }

  /* =========================================================
     ВЫГЛЯДЫВАЮЩАЯ ЛАПА
     ========================================================= */
  const paw = $('#paw');
  function peekPaw() {
    if (document.hidden) { setTimeout(peekPaw, 5000); return; }
    paw.style.left = rand(8, 85) + 'vw';
    paw.classList.add('peek');
    setTimeout(() => paw.classList.remove('peek'), 2600);
    setTimeout(peekPaw, rand(18000, 35000));
  }
  setTimeout(peekPaw, rand(9000, 15000));
  paw.addEventListener('click', (e) => {
    paw.classList.remove('peek');
    addCoins(10, e.clientX, e.clientY - 40);
    floatText(e.clientX, e.clientY - 80, 'ДАЙ ПЯТЬ! 🐾', 'catch');
    Sound.meow(1.2);
    unlock('paw');
  });

  /* =========================================================
     КОТОПАД, РАДУГА, ПАСХАЛКИ
     ========================================================= */
  function catRain(n = 45) {
    const em = ['🐱', '😺', '😸', '😻', '🐈', '🐈‍⬛', '🐾', '😼', '🙀', '😹'];
    for (let i = 0; i < n; i++) {
      const el = document.createElement('div');
      el.className = 'rain-cat';
      el.textContent = pick(em);
      el.style.left = rand(0, 98) + 'vw';
      el.style.fontSize = rand(1.4, 3.2) + 'rem';
      el.style.animationDuration = rand(2.2, 4.5) + 's';
      el.style.animationDelay = rand(0, 1.8) + 's';
      el.style.setProperty('--rot', randi(-540, 540) + 'deg');
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 7000);
    }
    for (let i = 0; i < 5; i++) setTimeout(() => Sound.meow(rand(0.7, 1.6)), i * 300);
  }
  function rainbow() {
    document.body.classList.add('rainbow');
    setTimeout(() => document.body.classList.remove('rainbow'), 9000);
  }

  const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let kIdx = 0, typed = '';
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (laserOn) toggleLaser(false);
      achModal.hidden = true;
    }
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea') return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const kk = k === 'и' ? 'b' : k === 'ф' ? 'a' : k; // русская раскладка тоже считается
    kIdx = kk === KONAMI[kIdx] ? kIdx + 1 : (kk === KONAMI[0] ? 1 : 0);
    if (kIdx === KONAMI.length) {
      kIdx = 0;
      catRain(70); rainbow(); unlock('konami'); zosTell('rain');
      addCoins(25, innerWidth / 2, innerHeight / 2);
      toast('🎮 <b>КОД ПРИНЯТ.</b> Кошачий апокалипсис активирован.');
    }
    if (e.key.length === 1) {
      typed = (typed + e.key.toLowerCase()).slice(-6);
      if (typed.endsWith('meow') || typed.endsWith('мяу')) {
        Sound.meow(); unlock('meowtype');
        floatText(rand(0.2, 0.8) * innerWidth, rand(0.3, 0.7) * innerHeight, 'МЯУ!');
        typed = '';
      }
    }
  });

  // кот в футере
  const footerCat = $('#footerCat');
  footerCat.innerHTML = catSVG({ acc: 'crown', neon: '#ffe14d', body: ['#3a3f52', '#14161f'] });
  footerCat.addEventListener('click', () => { catRain(25); });

  // шутки во вкладке
  const origTitle = document.title;
  document.addEventListener('visibilitychange', () => {
    document.title = document.hidden ? pick(['😿 Эй, кот скучает!', '🙀 Ты куда?!', '😾 Вернись и погладь', '🐟 Тут кормят! Вернись!']) : origTitle;
    if (document.hidden) Sound.setPurr(0);
  });

  // ночной посетитель
  const h = new Date().getHours();
  if (h >= 0 && h < 5) setTimeout(() => { unlock('night'); toast('🌙 Кот: «Тоже не спится? Пошли поорём под дверью.»'); }, 3500);

  $('#year').textContent = new Date().getFullYear();

  // для любопытных в консоли
  console.log('%c /\\_/\\\n( o.o )  Привет, разработчик!\n > ^ <   Попробуй ↑↑↓↓←→←→BA или набери meow.',
    'color:#00f0ff;font-family:monospace;font-size:14px;text-shadow:0 0 6px #00f0ff');
})();
