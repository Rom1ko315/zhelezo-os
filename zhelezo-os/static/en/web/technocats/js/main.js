


(() => {
  'use strict';

  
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
    set(k, v) { try { localStorage.setItem('tk_' + k, JSON.stringify(v)); } catch {  } },
  };

  let userInteracted = false;
  ['pointerdown', 'keydown'].forEach((ev) => addEventListener(ev, () => { userInteracted = true; }, { once: true, capture: true }));

  


  const Sound = {
    ctx: null,
    enabled: store.get('sound', true),
    purr: null,
    init() {
      if (!userInteracted) return null; 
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
  coinsEl.textContent = coins.toLocaleString('en-GB');
  function addCoins(n, x, y) {
    coins += n;
    store.set('coins', coins);
    coinsEl.textContent = coins.toLocaleString('en-GB');
    const box = coinsEl.parentElement;
    box.classList.remove('bump'); void box.offsetWidth; box.classList.add('bump');
    if (x != null) floatText(x, y - 30, `+${n} ₥`, 'coin');
    if (coins >= 100) unlock('rich');
  }

  const ACH = {
    first_meow: { i: '😺', t: 'First Contact', d: 'A cat said "meow" to you' },
    purr: { i: '💖', t: 'Master of Scritches', d: 'Got the purr level to 100%' },
    laser: { i: '🔴', t: 'Laser Maniac', d: 'The cat caught the dot 10 times' },
    sudo: { i: '💻', t: 'sudo make me a sandwich', d: 'Tried to give the cat orders' },
    hacker: { i: '🕶️', t: 'Fridge Hacker', d: 'Ran hack in the terminal' },
    konami: { i: '🎮', t: 'Cheater', d: 'Entered THE code' },
    franken: { i: '🧪', t: 'Dr. Frankenkitten', d: 'Built 10 cats' },
    rich: { i: '💰', t: 'Meowllionaire', d: 'Saved up 100 MeowCoins' },
    paw: { i: '🐾', t: 'High Five!', d: 'Caught the peeking paw' },
    polyglot: { i: '🗣️', t: 'Polyglot', d: 'Spoke to a cat in its own language' },
    cart: { i: '📦', t: 'Shopaholic', d: 'Tried to put a cat in the cart' },
    night: { i: '🌙', t: 'Midnight Snack', d: 'Visited the site at night, like a real cat' },
    download: { i: '🪪', t: 'Bureaucrat', d: 'Downloaded a cat\'s passport' },
    meowtype: { i: '⌨️', t: 'Cat on the Keyboard', d: 'Typed "meow" somewhere on the page' },
  };
  let unlocked = store.get('ach', {});
  function renderAch() {
    const n = Object.keys(unlocked).filter((k) => ACH[k]).length;
    $('#achCount').textContent = n;
    $('#achProgress').textContent = `${n} of ${Object.keys(ACH).length} unlocked. The cat is ${Math.round((n / Object.keys(ACH).length) * 100)}% impressed.`;
    $('#achGrid').innerHTML = Object.entries(ACH).map(([k, a]) => unlocked[k]
      ? `<div class="ach got"><div class="ai">${a.i}</div><b>${esc(a.t)}</b><span>${esc(a.d)}</span></div>`
      : `<div class="ach locked"><div class="ai">🔒</div><b>???</b><span>${esc(a.d)}</span></div>`).join('');
  }
  function unlock(key) {
    if (unlocked[key] || !ACH[key]) return;
    unlocked[key] = Date.now();
    store.set('ach', unlocked);
    const a = ACH[key];
    toast(`<b>${a.i} Achievement unlocked!</b><br>${esc(a.t)}<br><span class="muted small">${esc(a.d)}</span>`, 'ach');
    Sound.chime();
    renderAch();
  }
  renderAch();

  
  const achModal = $('#achModal');
  $('#achBtn').addEventListener('click', () => { renderAch(); achModal.hidden = false; });
  $('#achClose').addEventListener('click', () => { achModal.hidden = true; });
  achModal.addEventListener('click', (e) => { if (e.target === achModal) achModal.hidden = true; });

  
  const soundBtn = $('#soundBtn');
  const renderSound = () => { soundBtn.textContent = Sound.enabled ? '🔊' : '🔇'; };
  renderSound();
  soundBtn.addEventListener('click', () => {
    Sound.enabled = !Sound.enabled;
    store.set('sound', Sound.enabled);
    renderSound();
    if (Sound.enabled) Sound.meow(); else Sound.setPurr(0);
  });

  


  async function boot() {
    const bootEl = $('#boot');
    if (sessionStorage.getItem('tk_booted') || reduceMotion) { bootEl.remove(); return; }
    sessionStorage.setItem('tk_booted', '1');
    const log = $('#bootLog'), bar = $('#bootBar');
    let skipped = false;
    bootEl.addEventListener('click', () => { skipped = true; });
    const lines = [
      ['MeowOS BIOS v13.37 — (c) TechnoCats Inc.', ''],
      ['Checking whiskers............ ', '<span class="ok">OK</span>'],
      ['Calibrating tail............. ', '<span class="ok">OK</span>'],
      ['Loading purr module.......... ', '<span class="ok">OK</span>'],
      ['Scanning for boxes........... ', '<span class="warn">42 found</span>'],
      ['Connecting to laser.......... ', '<span class="ok">OK</span>'],
      ['Ignore-owner mode............ ', '<span class="warn">ENABLED</span>'],
      ['Starting interface... ᓚᘏᗢ', ''],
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

  


  (function matrix() {
    const cv = $('#matrix'); const g = cv.getContext('2d');
    const fs = 18; const chars = 'MEOWmeowPRR01=^.^=ᓚᘏᗢ<>{}/\\ω';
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

  const MEOWS = ['MEOW!', 'MRR!', 'meow?', 'MEEEOW', 'purr~', '*chomp*', 'NYA!', 'mrreow', '01101101!', 'PFFT', 'MEOW.exe'];
  let meowCount = 0;
  stage.addEventListener('click', (e) => {
    meowCount++;
    Sound.meow(rand(0.9, 1.2));
    floatText(e.clientX, e.clientY, pick(MEOWS));
    addCoins(1, e.clientX, e.clientY);
    stage.classList.remove('squish'); void stage.offsetWidth; stage.classList.add('squish');
    unlock('first_meow');
    if (meowCount === 15) toast('😾 Cat: "You\'ve clicked me 15 times. I have memorized your face."');
    if (meowCount === 40) toast('🙀 The cat has called the pawlice. Kidding. Carry on.');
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

  


  const NEWS = [
    '⚡ BREAKING: Barsik hacked the fridge and leaked the sausage source code on GitHub',
    '📈 MeowCoin is up <b>300%</b> after a cat sat on a trader\'s keyboard',
    '🚀 SpaceCat has sent the first box to Mars. The cat refused to get out',
    '🧪 Scientists confirm: the cat in the box is both asleep and judging you',
    '🔴 The red dot is still at large. The investigation continues',
    '🛰️ TechnoCat-1 satellite knocked out of orbit by a paw. "It was just sitting on the edge," says the cat',
    '🥒 Cucumber declared a weapon of mass panic',
    '💾 MeowOS 13.37 is out: now with purring in 8K',
  ];
  const tickerHtml = NEWS.map((n) => `<span>${n}</span>`).join('');
  $('#ticker').innerHTML = tickerHtml + tickerHtml;

  


  const MODELS = [
    { name: 'Whiskers.exe', tag: 'HOT', neon: '#00f0ff', body: ['#e8ecf5', '#8a94ad'], acc: 'antenna',
      specs: ['Purr: 40 dB, stereo', 'Battery: 16 hours of sleep on a single charge', 'Mug-drop mode, right out of the box', 'Compatible with any lap'],
      price: '$49.90', note: 'or 3 sausages' },
    { name: 'Barsik Pro Max', tag: 'NEW', neon: '#ff2bd6', body: ['#ffb46b', '#c8642a'], acc: 'headphones',
      specs: ['3 cameras (all of them judging you)', '120 Hz ProMotion tail', 'Face ID: no match without food', 'Active Vacuum Cancellation'],
      price: '1 kidney', note: 'or pay over 9 lives' },
    { name: 'Cat-O-Tron 3000', tag: 'PRO', neon: '#7cff6b', body: ['#9aa3b5', '#4b5368'], acc: 'mohawk',
      specs: ['Industrial-grade box capture, any size', 'Laser cannon (for self-soothing)', 'Floor to top shelf: 0.2 s', 'Class A spray-bottle armor'],
      price: '3,000 sausages', note: 'drone delivery' },
    { name: 'Cyber-Tom', tag: 'OPEN SOURCE', neon: '#ffe14d', body: ['#3a3f52', '#14161f'], acc: 'shades',
      specs: ['Runs Linux, writes Rust', 'Commits at 3 a.m. (by stampede)', 'Doesn\'t accept pull requests', 'License: MIT (Meow Is Tyranny)'],
      price: 'Free*', note: '*lifetime feeding required' },
    { name: 'Fluffy Nano', tag: 'MINI', neon: '#b388ff', body: ['#f5f0e6', '#c9bfa8'], acc: 'propeller',
      specs: ['Fits in any box', '…even when it doesn\'t', 'Built-in propeller for flights to the top of the fridge', 'Weight: 7 lb of pure cuteness'],
      price: '0.01 BTC', note: 'treats accepted' },
    { name: 'Sphynx Quantum', tag: 'BETA', neon: '#ff6b6b', body: ['#ff9ad5', '#b5468a'], acc: 'halo',
      specs: ['On the table and under the couch at once', 'Breaks something whenever you\'re not looking', 'Wave function collapses at the sound of a can opening', 'Warranty: undefined'],
      price: '¯\\_(ツ)_/¯', note: 'price changes when observed' },
  ];
  const CART_REPLIES = [
    '📦 The cat refused to get in the cart. But it did get in the cart\'s box.',
    '😼 The cat added YOU to the cart. Checkout: 1 human, indefinitely.',
    '🛒 Cart knocked over. The cat is looking you dead in the eye and not apologizing.',
    '💤 The cat fell asleep in the cart. Do not wake. Order delayed 16 hours.',
    '🐾 Error 418: I\'m a cat, not merchandise.',
    '🧾 The cat already paid for itself with your card. Thanks for your purchase!',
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
        <button class="btn btn-ghost btn-small" data-cart>Add to cart</button>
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
      b.textContent = pick(['Cat says no', 'No.', 'Meow?!', 'Again?']);
      setTimeout(() => { b.textContent = 'Add to cart'; }, 1600);
    });
  });

  


  const mugsEl = $('#mugs');
  let mugs = 0, mugsLive = false;
  function countUp(el) {
    const target = +el.dataset.count;
    const start = performance.now(), dur = 1600;
    const step = (t) => {
      const p = Math.min(1, (t - start) / dur);
      const v = Math.floor(target * (1 - Math.pow(1 - p, 3)));
      el.textContent = v.toLocaleString('en-GB');
      if (p < 1) requestAnimationFrame(step);
      else if (el === mugsEl) { mugs = target; mugsLive = true; }
    };
    requestAnimationFrame(step);
  }
  (function mugTicker() {
    if (mugsLive) {
      mugs += randi(1, 3);
      mugsEl.textContent = mugs.toLocaleString('en-GB');
      mugsEl.classList.remove('tick'); void mugsEl.offsetWidth; mugsEl.classList.add('tick');
    }
    setTimeout(mugTicker, rand(900, 2600));
  })();

  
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

  


  const PRE = ['Cyber', 'Nano', 'Mega', 'Turbo', 'Quantum', 'Neo', 'Hyper', 'Pixel', 'Plasma', 'Ultra', 'Crypto', 'Robo'];
  const NAMES = ['Barsik', 'Whiskers', 'Tom', 'Fluffy', 'Ginger', 'Felix', 'Snowball', 'Muffin', 'Donut', 'Peaches', 'Meatball', 'Sardine', 'Marquis', 'Dumpling', 'Toaster'];
  const SUF = ['3000', '.exe', 'Pro Max', 'X', 'v2.0', 'Ultra', 'Turbo', '9000', 'Mini', 'Lite', 'RTX', '2077', 'GT', 'Prime'];
  const BODIES = [['#e8ecf5', '#8a94ad'], ['#3a3f52', '#14161f'], ['#ffb46b', '#c8642a'], ['#f5f0e6', '#c9bfa8'], ['#9aa3b5', '#4b5368'], ['#ff9ad5', '#b5468a'], ['#a7f3ff', '#3a8fa8']];
  const ACCS = ['antenna', 'headphones', 'crown', 'propeller', 'mohawk', 'halo', 'tophat', 'shades', 'none'];
  const ABIL = [
    'Hacks a fridge in 0.3 s', 'Teleports onto your keyboard mid-call', 'Sees ghosts in 4K',
    'Purrs in Dolby Atmos', 'Knocks things over with gravitational precision', 'Sleeps 23 hours a day in power-saving mode',
    'Opens doors with its mind (and a paw)', 'Stores grudges in the cloud', 'Burns holes in walls with a stare',
    'Mines MeowCoins in its sleep', 'Hears a can opening through 3 walls', 'Overheats a laptop by sitting on it',
    'Orders kibble through Alexa without asking', 'Knows where you hid the treats', 'Sneezes in ultrasound',
    'Pretends not to hear its own name', 'Hits 50 mph at 3 a.m.',
  ];
  const WEAK = ['Cucumbers', 'The vacuum', 'Bath time', 'Closed doors', 'Empty bowl (bottom visible!)', 'The vet', 'The red dot', 'Mondays', 'Hair dryers', 'The word "no" (does not compute)'];
  const QUOTES = ['"I\'m not fat. I just have a lot of storage."', '"Feed me or I delete System32."', '"Meow isn\'t a word. It\'s an API."', '"The best server is a box."', '"I nap, therefore I am."', '"I am my own owner."', '"It\'s not a bug, it\'s a feature."'];

  let currentCat = null;
  let genCount = store.get('gen', 0);
  const passport = $('#passport');

  function genCat() {
    const hue = randi(0, 359);
    const stats = [['Purring', randi(20, 100)], ['Chaos', randi(40, 100)], ['Hacking', randi(5, 100)], ['Laziness', randi(85, 100)], ['Cuteness', randi(95, 100)]];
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
        <div class="pp-fw">▸ firmware ${cat.fw}</div>
        <div class="pp-stats">${cat.stats.map(([k, v]) => `
          <div class="pp-stat"><span>${k}</span><div class="bar"><i data-w="${v}"></i></div><span class="v">${v}%</span></div>`).join('')}
        </div>
        <ul class="pp-list">${cat.abilities.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>
        <div class="pp-weak">☠ Weakness: ${esc(cat.weakness)}</div>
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
    $('#genCounter').textContent = `Cats built: ${genCount}`;
  }
  newCat(false);
  $('#genBtn').addEventListener('click', () => newCat(true));

  function passportText(c) {
    return `🐱 ${c.name}\nSN: ${c.sn} · ${c.fw}\n` +
      c.stats.map(([k, v]) => `${k}: ${v}%`).join(' · ') + '\n' +
      c.abilities.map((a) => `⚡ ${a}`).join('\n') + `\n☠ Weakness: ${c.weakness}\n${c.quote}\n— ${location.href.split('#')[0]}`;
  }
  $('#copyBtn').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(passportText(currentCat));
      toast('📋 Cat passport copied! Send it to a friend and let them be jealous.');
    } catch {
      toast('😿 Couldn\'t copy: the cat is sitting on the clipboard.');
    }
  });

  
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
    x.fillText('TECHNOCATS · OFFICIAL PASSPORT', W / 2, 90);

    try {
      const img = new Image();
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(catSVG(c));
      await img.decode();
      x.drawImage(img, W / 2 - 190, 110, 380, 380);
    } catch {  }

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
    x.fillStyle = '#ff8fa3'; y = wrapText(x, '☠ Weakness: ' + c.weakness, 90, y + 6, W - 180, 34);
    x.fillStyle = '#ffe14d'; x.font = 'italic 24px "JetBrains Mono", monospace';
    wrapText(x, c.quote, 90, y + 10, W - 180, 34);

    x.textAlign = 'center'; x.fillStyle = '#8f8ab3'; x.font = '18px "JetBrains Mono", monospace';
    x.fillText(location.host || 'technocats', W / 2, H - 56);

    const a = document.createElement('a');
    a.download = `technocat-${c.sn}.png`;
    a.href = cv.toDataURL('image/png');
    document.body.appendChild(a); a.click(); a.remove();
    unlock('download');
    zosTell('passport');
    toast('🪪 Passport issued! The cat signed it with a paw.');
  });

  


  const CAT_WORDS = ['meow', 'mrr', 'purr', 'meeeow', 'mrr-meow', 'pfft', 'mew', 'mmrr', 'prr', 'nya', 'mrow', 'purrmeow', 'mrreow', 'hsss'];
  const CAT_PHRASES = [
    'Fill the bowl. Now.', 'I didn\'t ask you to come home, but since you\'re here: feed me.',
    'This box is mine now. So is the couch. So are you.', 'Open the door. No, I\'ve changed my mind. Open it again.',
    'I knocked your mug over for science.', 'Why is the bowl half empty? I can see the bottom!',
    'Your keyboard is warm. I live here now.', 'Scheduled meowing at 4 a.m. You\'re welcome.',
    'I love you. But I love food more.', 'Pet me. No, not there. That\'s it, you\'re fired.',
    'I saw something in the corner. You don\'t want to know.', 'Firmware updated. I now ignore you 2x more efficiently.',
    'Human, you\'re doing well today. For a human.', 'I want to go outside. No, it\'s wet out there. Take me back.',
  ];
  const hash = (s) => { let h = 2166136261; for (const ch of s) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  let trDir = 'h2c', lastTr = '';
  const trIn = $('#trIn'), trOut = $('#trOut');
  $$('.tr-tab').forEach((tab) => tab.addEventListener('click', () => {
    $$('.tr-tab').forEach((t) => t.classList.toggle('active', t === tab));
    trDir = tab.dataset.dir;
    trIn.placeholder = trDir === 'h2c'
      ? 'Say something to your cat… e.g. "Get off the keyboard!"'
      : 'Paste some cat speech… e.g. "meow mrr meeeow"';
    trOut.innerHTML = '<span class="muted">Your translation will appear here…</span>';
    lastTr = '';
  }));

  function translate(text) {
    text = text.trim();
    if (!text) return trDir === 'h2c' ? 'Meow? (the cat is waiting for you to type something)' : 'The cat is silent. That\'s an answer too. A bad one.';
    if (trDir === 'h2c') {
      return text.replace(/[\p{L}\p{N}]+(?:['’]\p{L}+)*/gu, (w) => {
        let cw = CAT_WORDS[hash(w.toLowerCase()) % CAT_WORDS.length];
        if (w.length > 7) cw = cw.replace(/[eorafs]/, (m) => m.repeat(3));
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
      u.lang = 'en-GB'; u.pitch = 1.6; u.rate = 1.05;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    } else {
      Sound.meow();
    }
  });

  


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
    'bowl.exe': 'Error: bowl is empty. Patch this critical vulnerability immediately.',
    'laser.dll': 'Library not loaded: the red dot got away again.',
    'world_domination_plan.txt': 'PLAN:\n  1. Be cute ✅\n  2. Gain access to the fridge ✅\n  3. Sit on the president\'s keyboard ⏳\n  4. Declare boxes legal tender\n  5. Sleep',
    'owners_sock.zip': 'Archive is corrupted. The cat chewed on it.',
    'passwords.txt': 'pspspsps\nmeow123\nqwerty (that was the cat walking across the keyboard)',
  };
  const ASCII_CAT = ` /\\_/\\\n( o.o )   meow.\n > ^ <\n`;
  const CMDS = {
    help: () => tprint(
      '<span class="t-y">Available commands:</span>\n' +
      '  <span class="t-c">help</span>        — this help\n' +
      '  <span class="t-c">meow</span>        — say "meow"\n' +
      '  <span class="t-c">whoami</span>      — your place in this house\n' +
      '  <span class="t-c">ls</span>          — the cat\'s files\n' +
      '  <span class="t-c">cat</span> [file]  — show a file (or a cat)\n' +
      '  <span class="t-c">feed</span>        — feed the cat\n' +
      '  <span class="t-c">hack</span>        — hack the fridge\n' +
      '  <span class="t-c">ping</span> cat    — check the link to the cat\n' +
      '  <span class="t-c">laser</span>       — laser pointer on/off\n' +
      '  <span class="t-c">rain</span>        — make it rain cats\n' +
      '  <span class="t-c">coins</span>       — MeowCoin balance\n' +
      '  <span class="t-c">date</span>        — current time\n' +
      '  <span class="t-c">clear</span>       — clear the screen\n' +
      '<span class="t-dim">  ...plus a couple of secret commands. Go find them.</span>'),
    meow: () => { tprint('<span class="t-m">MEOW!</span>'); Sound.meow(); unlock('first_meow'); },
    whoami: () => tprint('You are a <span class="t-y">human</span>. Job title: support staff.\nClearance: can opener (3 of 10).'),
    ls: () => tprint(Object.keys(FILES).map((f) => `<span class="${f.endsWith('/') ? 't-c' : ''}">${esc(f)}</span>`).join('   ') + '   <span class="t-c">box/</span>'),
    cat: (args) => {
      const f = args.join(' ');
      if (!f) return tprint(esc(ASCII_CAT), 't-y');
      if (f.startsWith('box')) return tprint('cat: box/: Is a directory. And there\'s a cat sitting in it.', 't-err');
      if (FILES[f]) return tprint(esc(FILES[f]));
      tprint(`cat: ${esc(f)}: No such file or directory. The cat probably buried it.`, 't-err');
    },
    feed: () => {
      const r = pick(['The cat ate it in 0.4 s and is now looking at you like it hasn\'t been fed in 3 days.', 'The cat sniffed the food and walked away. Wrong flavor. Try again.', 'Food accepted. Purring +20%. Respect for you: unchanged.', 'The cat ate the food. And your sandwich. And half the cactus.']);
      tprint('🍗 ' + r); addCoins(1);
    },
    hack: async () => {
      busy = true;
      const steps = ['Connecting to fridge: Samsung FridgeOS...', 'Bypassing "Mom said no" protection...', 'Cracking password: pspspsps...', 'Brute-forcing door with paw...', 'Disabling the "who opened it AGAIN" sensor...'];
      for (const s of steps) {
        tprint(`<span class="t-dim">[*]</span> ${s}`);
        await sleep(380);
        let bar = '';
        for (let i = 0; i <= 20; i += 4) { bar = '█'.repeat(i) + '░'.repeat(20 - i); termOut.lastChild.innerHTML = `<span class="t-dim">[*]</span> ${s} <span class="t-c">${bar}</span>`; await sleep(50); }
        Sound.blip(rand(400, 1000), 0.04);
      }
      tprint('<span class="t-y">[✓] ACCESS GRANTED.</span> Loot: 🧀 cheese ×1, 🌭 sausage ×3, 🥒 cucumber ×1 (<span class="t-err">DANGER!</span>)');
      unlock('hacker'); addCoins(5); busy = false;
    },
    ping: (args) => {
      const t = args.join(' ') || 'cat';
      tprint(`PING ${esc(t)}: 56 bytes of purring.\nReply from ${esc(t)}: read ✓✓\nReply from ${esc(t)}: ignored.\n--- 100% attention loss ---`);
    },
    laser: () => { toggleLaser(); tprint(laserOn ? '🔴 Laser activated. Releasing the cat to hunt. (Esc to turn off)' : 'Laser off. The cat is disappointed.'); },
    rain: () => { catRain(); tprint('🐱🐱🐱 Weather advisory: chance of cats.'); },
    coins: () => tprint(`Balance: <span class="t-y">${coins.toLocaleString('en-GB')} ₥</span> in MeowCoins. Rate: 1 ₥ = 1 scratch behind the ear.`),
    date: () => tprint(`${new Date().toLocaleString('en-GB')}, a.k.a. <span class="t-y">time to feed the cat</span>. As always.`),
    clear: () => { termOut.innerHTML = ''; },
    exit: () => tprint('Can\'t exit. The cat is sitting on the keyboard.', 't-err'),
    shutdown: () => tprint('Denied. The cat is asleep on the laptop. It\'s warm.', 't-err'),
    reboot: () => tprint('The cat cannot be rebooted. Try letting it sleep for 16 hours.', 't-err'),
    rm: (args) => {
      const t = args.join(' ');
      if (/mouse|mice/i.test(t)) tprint('🐭 Mouse deleted. Kidding. It ran behind the baseboard.');
      else if (/-rf/.test(t)) tprint('rm: the cat has preemptively knocked your rm off the table.', 't-err');
      else tprint('rm: the cat won\'t let you delete anything. It keeps everything. Especially grudges.', 't-err');
    },
    sudo: (args) => {
      unlock('sudo');
      if (args[0] === 'feed') { tprint('[sudo] password for human: ********\n<span class="t-y">Password accepted.</span> Dispensed 2 lb of premium kibble. The cat is finally satisfied (for 5 minutes).'); addCoins(3); return; }
      tprint('human is not in the <span class="t-m">cats</span> group.\nThis incident will be reported to the Top Cat.', 't-err');
    },
    git: (args) => tprint(args[0] === 'push' ? 'git push: rejected. The cat has already pushed something off the table.' : 'git: the cat is sitting on branch main. Can\'t switch.', 't-err'),
    vim: () => tprint('You have entered vim. The cat doesn\'t know how to exit either. You\'re stuck here together. Forever. 💕'),
    meowmeow: () => { tprint('<span class="t-m">🌈 SECRET MODE ACTIVATED</span>'); rainbow(); },
    hello: () => tprint('Mrr, hello! 👋'),
    hi: () => tprint('Mrr, hello! 👋'),
    pet: () => { tprint('You petted the cat through the terminal. It felt nothing, but it appreciates the gesture. 💖'); },
  };
  CMDS['?'] = CMDS.help;
  CMDS.commands = CMDS.help;
  CMDS.mew = CMDS.meow;

  tprint('<span class="t-c">MeowOS 13.37 LTS</span> (GNU/Purrnux x86_64)');
  tprint('<span class="t-dim">Last login: just now from windowsill</span>');
  tprint('Type <span class="t-y">help</span> for a list of commands.\n');

  $('#termForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    const raw = termIn.value.trim();
    termIn.value = '';
    tprint(`<b>human@meowos:~$</b> ${esc(raw)}`, 't-cmd');
    if (!raw) return;
    history.push(raw); hIdx = history.length;
    const [cmd, ...args] = raw.split(/\s+/);
    const fn = CMDS[cmd.toLowerCase()];
    Sound.blip(1200, 0.03, 'square', 0.03);
    if (fn) await fn(args);
    else tprint(`meow? ${esc(cmd)}: command not found. Try <span class="t-y">help</span> or give the cat some scritches.`, 't-err');
  });
  termIn.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' && history.length) { hIdx = Math.max(0, hIdx - 1); termIn.value = history[hIdx]; e.preventDefault(); }
    if (e.key === 'ArrowDown' && history.length) { hIdx = Math.min(history.length, hIdx + 1); termIn.value = history[hIdx] || ''; e.preventDefault(); }
  });
  $('#term').addEventListener('click', () => { if (!getSelection().toString()) termIn.focus({ preventScroll: true }); });

  


  
  
  function zosTell(ev) { try { if (parent !== window) parent.postMessage({ zos: 'cats', ev }, location.origin); } catch {  } }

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
      toast('🔴 Laser on! Move the cursor and the cat will hunt it. <span class="muted">Esc to turn off</span>');
      requestAnimationFrame(laserLoop);
    }
  }
  laserBtn.addEventListener('click', () => toggleLaser());
  $('#heroLaser').addEventListener('click', () => toggleLaser(true));
  addEventListener('pointermove', (e) => { if (laserOn) dot.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`; }, { passive: true });

  
  let pawShown = false;
  function laserPaw(e) {
    if (!laserOn || pawShown || !e.target || !e.target.closest || !e.target.closest('#footerCat')) return;
    pawShown = true;
    let known = false;
    try { known = localStorage.getItem('zos:pawLaser') === 'true'; localStorage.setItem('zos:pawLaser', 'true'); } catch {  }
    floatText(e.clientX, e.clientY - 30, '🐾 PAW PRINT!', 'catch');
    Sound.meow(1.5);
    toast(known ? '🐾 Same paw print. Barsik Pro Max already tracked through here.' : '🐾 <b>The laser lit up a paw print!</b><br>Barsik Pro Max came through here. IronOS already knows.');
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
      floatText(mouse.x, mouse.y, pick(['GOTCHA!', 'GOT IT!', 'POUNCE!', 'MINE!']), 'catch');
      addCoins(2, mouse.x, mouse.y);
      Sound.meow(1.35);
      if (catches >= 10) unlock('laser');
    }
    requestAnimationFrame(laserLoop);
  }

  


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
    floatText(e.clientX, e.clientY - 80, 'HIGH FIVE! 🐾', 'catch');
    Sound.meow(1.2);
    unlock('paw');
  });

  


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
    const kk = k === '\u0438' ? 'b' : k === '\u0444' ? 'a' : k; 
    kIdx = kk === KONAMI[kIdx] ? kIdx + 1 : (kk === KONAMI[0] ? 1 : 0);
    if (kIdx === KONAMI.length) {
      kIdx = 0;
      catRain(70); rainbow(); unlock('konami'); zosTell('rain');
      addCoins(25, innerWidth / 2, innerHeight / 2);
      toast('🎮 <b>CODE ACCEPTED.</b> Catpocalypse activated.');
    }
    if (e.key.length === 1) {
      typed = (typed + e.key.toLowerCase()).slice(-6);
      if (typed.endsWith('meow') || typed.endsWith('\u043c\u044f\u0443')) {
        Sound.meow(); unlock('meowtype');
        floatText(rand(0.2, 0.8) * innerWidth, rand(0.3, 0.7) * innerHeight, 'MEOW!');
        typed = '';
      }
    }
  });

  
  const footerCat = $('#footerCat');
  footerCat.innerHTML = catSVG({ acc: 'crown', neon: '#ffe14d', body: ['#3a3f52', '#14161f'] });
  footerCat.addEventListener('click', () => { catRain(25); });

  
  const origTitle = document.title;
  document.addEventListener('visibilitychange', () => {
    document.title = document.hidden ? pick(['😿 Hey, the cat misses you!', '🙀 Where are you going?!', '😾 Come back and pet me', '🐟 Free food here! Come back!']) : origTitle;
    if (document.hidden) Sound.setPurr(0);
  });

  
  const h = new Date().getHours();
  if (h >= 0 && h < 5) setTimeout(() => { unlock('night'); toast('🌙 Cat: "Can\'t sleep either? Let\'s go yowl outside a door."'); }, 3500);

  $('#year').textContent = new Date().getFullYear();

  
  console.log('%c /\\_/\\\n( o.o )  Hello, developer!\n > ^ <   Try ↑↑↓↓←→←→BA or type meow.',
    'color:#00f0ff;font-family:monospace;font-size:14px;text-shadow:0 0 6px #00f0ff');
})();
