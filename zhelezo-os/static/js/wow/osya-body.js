// Ося — сама ЖелезоOS на рабочем столе. Здесь тело (часы, движение, физика) и директор поведения.
// Лёгкость держится на одном правиле: у неё ОДИН таймер. Покой — он стоит до следующего моргания; движение — 12 тиков в секунду;
// кадры браузера (rAF) — только пока её держат, она летит или под ней едет окно. Скрытая вкладка — ноль.
//
// host — что нужно от системы (osya.js): desk — стол, layer — слой окон, начала координат у них совпадают; bar() → y верхнего края панели;
//   windows() → [{ id, el, x, y, w, h }], верхние последними; button(id) → { x, y } середина верха кнопки на панели;
//   right(w) → сколько места справа на заголовке занято кнопками и котом; near(), far() → от какого до какого x ходить по панели (слева значки, справа кот); cat() → { here, x, y };
//   hot() — идёт ли стресс-тест; sleepy(спит ли) → пора ли спать; closeSel — селектор крестика внутри окна.
// Окно обрезает всё, что вылезает за край, поэтому она не внутри него, а соседом по слою с тем же z-index: своё окно под ней, чужое — над ней.
import { createRig, blend, REST, BOX } from './osya-rig.js';
import { POSES } from './osya-poses.js';
import { LINES } from './osya-lines.js';
import { snowOn } from './osya-winter.js';
import * as Mood from './osya-mood.js';

const TICK = 1000 / 12, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
const ease = k => k * k * (3 - 2 * k);
const STEP_X = [18, 9, 0, -9, -18, -9, 0, 9], STEP_UP = [0, 0, 0, 0, 0, 4, 7, 4], STRIDE = 9;
const REST_POSES = new Set(['stand', 'sit', 'floor']);
const LED = { on: '#6cf08a', warm: '#ffb23e', bad: '#ff4d5e', off: '#4b4062', disk: '#ffd84d' };

export function createOsya(host, opts = {}) {
  const calm = () => opts.calm || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rig = createRig(), wrap = document.createElement('div'), bubble = document.createElement('div');
  wrap.className = 'osya'; bubble.className = 'osya-say'; bubble.hidden = true;
  Object.assign(rig.svg.style, { left: -BOX.x + 'px', top: -BOX.y + 'px', width: BOX.w + 'px', height: BOX.h + 'px' });
  const fig = document.createElement('div'); fig.className = 'osya-fig'; fig.append(rig.svg);
  wrap.append(fig, bubble);

  const S = { x: -60, y: 0, place: 'bar', win: null, dx: 0, stance: 'stand', night: false, storm: false, music: 0, disk: false, hidden: false, sky: '', cover: '', scared: false, size: opts.size || 1, quiet: !!opts.quiet, peek: false, beat: 600 };
  const mood = Mood.fresh(Date.now());
  const stat = { ticks: 0, raf: 0, ms: [], acts: [] };

  // ================================================================ часы
  let timer = 0, raf = 0, alive = false, waits = [], nowT = performance.now();
  let from = { ...REST }, base = { pose: POSES.stand }, t0 = 0, dur = 0, motion = null, liveTill = 0;
  let blinkAt = 0, blinkEnd = 0, breathAt = 0, breath = 0, idleAt = 0, talkTill = 0, mouthTill = 0;
  let cold = new Set(), snowT = 0, snowed = 0, beats = 0;      // зимнее, с какой минуты на неё падает снег и сколько уже нападало
  const spring = { a: 0, v: 0, trail: [0, 0, 0] };           // отставание вихра, волос и хвоста
  const look = { x: 0, y: 0, tn: 0 }; let turned = 0;     // turned — докуда голова уже повернулась
  let faceNow = {}, faceTill = 0, faceBase = {};
  const physical = () => motion && motion.fast || Math.abs(spring.v) > 6 || Math.abs(spring.a) > 1.2 && S.place !== 'hand';
  const lively = t => t < t0 + dur || motion || t < liveTill || t < mouthTill || t < blinkEnd || Math.abs(turned - look.tn) > 0.02;

  function plan() {
    if (!alive || timer || raf) return;
    const t = performance.now();
    if (physical() && !calm()) { raf = requestAnimationFrame(now => { raf = 0; stat.raf++; frame(now); }); return; }
    let next = lively(t) ? t + TICK : Math.min(blinkAt, breathAt, idleAt);
    for (const w of waits) next = Math.min(next, w.at);
    if (!bubble.hidden) next = Math.min(next, talkTill);
    timer = setTimeout(() => { timer = 0; frame(performance.now()); }, Math.max(4, next - t));
  }
  const kick = () => { if (!alive) return; clearTimeout(timer); timer = 0; plan(); };
  const stopClock = () => { clearTimeout(timer); cancelAnimationFrame(raf); timer = raf = 0; };
  const wait = ms => new Promise(go => { waits.push({ at: performance.now() + ms, go }); kick(); });

  function frame(t) {
    if (!alive) return;
    const dt = Math.min(0.1, (t - nowT) / 1000) || 0.016; nowT = t;
    const a = performance.now();
    stat.ticks++;
    if (motion) motion.step(t, dt);
    sway(dt);
    if (t >= blinkAt) { blinkEnd = t + 110; blinkAt = t + rnd(3000, 6500); }
    if (t >= breathAt) { breath ^= 1; rig.twinkle(++beats); rig.puff(!!breath && cold.has('steam') && !S.peek); breathAt = t + (S.stance === 'nap' ? 1900 : 1500); if (S.stance === 'nap' && bed) rig.zzz(breath ? 2 : 1, bed); }
    if (!bubble.hidden && t >= talkTill) bubble.hidden = true;
    pose(t);
    stat.ms.push(performance.now() - a); if (stat.ms.length > 480) stat.ms.shift();
    if (waits.some(w => w.at <= t)) { const due = waits.filter(w => w.at <= t); waits = waits.filter(w => w.at > t); for (const w of due) w.go(); }
    if (t >= idleAt) { idleAt = t + 4000; idle(); }
    plan();
  }

  // пружина: её толкает движение, тянет к нулю; детали берут значение прошлых тиков, поэтому волосы опаздывают, а хвост — ещё сильнее
  function sway(dt) {
    if (calm()) { spring.a = spring.v = 0; return; }
    spring.v += (-spring.a * 120 - spring.v * 9) * dt; spring.a = clamp(spring.a + spring.v * dt, -38, 38);
    if (Math.abs(spring.v) < 2 && Math.abs(spring.a) < 0.6) spring.a = spring.v = 0;
    spring.trail.unshift(spring.a); spring.trail.length = 3;
  }

  // ================================================================ поза и лицо
  const at = t => { const p = typeof base.pose === 'function' ? { ...REST, ...base.pose(t) } : { ...REST, ...base.pose }; return wx ? wx.hold(p, REST_POSES.has(base.name)) : p; };
  function current(t) { const k = dur ? clamp((t - t0) / dur, 0, 1) : 1; return k < 1 ? blend(from, at(t), ease(k)) : at(t); }
  // show('wave') — перейти в позу; функция вместо таблицы — движение, пока не истечёт liveFor
  function show(p, { ms = 220, live = 0, front = false } = {}) {
    const t = performance.now();
    from = current(t); base = { pose: typeof p === 'string' ? POSES[p] : p, name: typeof p === 'string' ? p : '' };
    t0 = t; dur = calm() ? 0 : ms; liveTill = live && !calm() ? t + live : 0;
    rig.armsFront(front || S.cover === 'plaid' && !REST_POSES.has(base.name)); rig.legsFront(!!(typeof base.pose !== 'function' && base.pose.floor));
    kick();
  }
  function face(f, ms = 0) { if (ms) { faceNow = f; faceTill = performance.now() + ms; } else { faceBase = f; faceTill = 0; } if (ms) waitless(ms); kick(); }
  const waitless = ms => { waits.push({ at: performance.now() + ms, go() {} }); };
  function pose(t) {
    const p = current(t), tr = spring.trail, seated = S.stance !== 'stand';
    turned = calm() || Math.abs(look.tn - turned) < 0.06 ? look.tn : turned + (look.tn - turned) * 0.45;
    p.tn = clamp(p.tn + (motion ? 0 : turned), -1, 1);
    p.lx += look.x; p.ly += look.y;
    p.ah += -(tr[0] || 0) * 0.9 + look.x * 5; p.tl += -(tr[2] || 0) * 0.8; p.hs -= (tr[1] || 0) * 0.5;
    if (S.place === 'hand') p.rot += spring.a; else if (seated) p.lean += -(tr[1] || 0) * 0.35;
    if (breath) { p.hl = [p.hl[0], p.hl[1] - 0.7]; p.hr = [p.hr[0], p.hr[1] - 0.7]; p.hd += 0.5; }
    rig.draw(p);
    const f = { ...faceBase, ...(t < faceTill ? faceNow : {}) };
    if (t < blinkEnd && (!f.eyes || f.eyes === 'open')) f.eyes = 'shut';
    if (t < mouthTill && f.mouth !== 'o') f.mouth = Math.floor(t / 110) % 2 ? 'o' : f.mouth || 'smile';
    rig.face(f);
  }

  // ================================================================ место
  const px = v => Math.round(v * devicePixelRatio) / devicePixelRatio;
  let drawn = '', zed = '';
  function put() {
    if (S.win) { const o = winPos(S.win); S.x = o.x + 3 + S.dx; S.y = o.y; }
    const s = `translate(${px(S.x)}px, ${px(S.y)}px)`;
    if (s !== drawn) { drawn = s; wrap.style.transform = s; }
    const z = S.win ? S.win.el.style.zIndex : S.place === 'peek' ? 48 : S.place === 'bar' ? 46 : 55;      // 50 — панель задач, 45 — кот
    if (z !== zed) { zed = z; wrap.style.zIndex = z; }
  }
  const winPos = w => ({ x: parseFloat(w.el.style.left) || 0, y: parseFloat(w.el.style.top) || 0 });      // из стиля, а не из раскладки: даром
  function toDesk() {                                         // с окна на стол, не сдвинувшись ни на пиксель
    if (!S.win) return;
    put(); S.win = null; eye.disconnect();
    host.desk.append(wrap); put();
  }
  function onWin(w, x) {
    S.win = w; S.place = 'win'; S.dx = room(w, x) - w.x - 3;
    host.layer.append(wrap); put(); watch(w);
  }
  const room = (w, x) => clamp(x, w.x + 46, Math.max(w.x + 46, w.x + w.w - host.right(w)));      // где на заголовке можно сидеть
  const HEAD = 122;                                           // столько ей нужно над окном, чтобы голова не ушла за край экрана
  const fits = w => w.w >= 240 && w.y >= (HEAD + rig.lift * 0.5) * S.size;
  const plainPose = () => (S.place === 'win' ? POSES.sit : S.stance === 'floor' ? POSES.floor : POSES.stand);
  function seatPose() { S.stance = 'sit'; rig.shadow(0); show('sit'); }
  function standPose(ms) { if (wx?.den) { S.stance = 'stand'; wx.tuck(ms); return; } S.stance = 'stand'; rig.shadow(1); show('stand', { ms }); }
  const restPose = () => (S.peek ? show('ledge', { front: true }) : S.place === 'win' ? seatPose() : S.stance === 'floor' ? show('floor') : standPose());

  // опоры под точкой: верх окон, не закрытый другими, и панель
  function under(x, y, ws = host.windows()) {
    let best = { y: host.bar(), win: null };
    ws.forEach((w, i) => {
      if (x < w.x + 24 || x > w.x + w.w - 24 || !fits(w) || w.y < y - 4 || w.y >= best.y) return;
      if (ws.slice(i + 1).some(o => x > o.x && x < o.x + o.w && w.y > o.y && w.y < o.y + o.h)) return;
      best = { y: w.y, win: w };
    });
    return best;
  }

  // ================================================================ движения
  const fast = on => wrap.classList.toggle('fly', on);
  function endMotion(ok) { const m = motion; if (!m) return; motion = null; fast(false); m.done(ok); }
  function walkTo(x) {
    x = clamp(x, host.near(), host.far());
    if (S.win || Math.abs(x - S.x) < 8) return Promise.resolve(true);
    S.stance = 'stand'; rig.shadow(1); S.y = host.bar();
    if (calm()) { S.x = x; put(); return Promise.resolve(true); }
    return new Promise(done => {
      const dir = Math.sign(x - S.x); let n = 0;
      const leg = k => [dir * STEP_X[k], -11 - STEP_UP[k], dir * (k === 0 ? -8 : k === 4 ? 16 : k > 4 && k < 7 ? 14 : 0)];
      show(() => { const k = n % 8, l = leg(k), r = leg((k + 4) % 8), s = STEP_X[k] / 18;
        return { tn: dir * 0.9, lx: dir * 0.6, hy: -35 - (k % 4 === 2 ? 1.5 : 0), lean: dir * 2, fl: [l[0] - 3, l[1], l[2]], fr: [r[0] + 3, r[1], r[2]], hl: [-20 - dir * s * 11, -12], hr: [20 + dir * s * 11, -12], kl: -dir, kr: -dir, ah: -dir * 8 + (k % 4) * 2, tl: -dir * 4 + s * 3, tu: k % 4 }; }, { ms: 120 });
      motion = { done, step() { n++; S.x += dir * Math.min(STRIDE * S.size, Math.abs(x - S.x)); put(); if (Math.abs(x - S.x) < 1) { S.x = x; endMotion(true); } } };
      kick();
    }).then(ok => { if (ok) standPose(150); return ok; });
  }
  function leapTo(x, y, arc = 70) {
    toDesk(); S.place = 'air'; S.stance = 'stand'; rig.shadow(0); fast(true);
    if (calm()) { S.x = x; S.y = y; put(); fast(false); return Promise.resolve(true); }
    const a = { x: S.x, y: S.y }, far = Math.hypot(x - a.x, y - a.y), ms = clamp(260 + far * 0.75, 320, 900), up = Math.max(arc, (a.y - y) * 0.25 + 40), d = Math.sign(x - a.x) || 1, s0 = performance.now();
    show({ ...POSES.leap, tn: d * 0.6, lean: d * 5 }, { ms: 90, front: true });
    return new Promise(done => { motion = { fast: true, done, step(t) { const k = clamp((t - s0) / ms, 0, 1); const ox = S.x; S.x = a.x + (x - a.x) * k; S.y = a.y + (y - a.y) * k - Math.sin(k * Math.PI) * up; spring.v += (S.x - ox) * 3; put(); if (k >= 1) endMotion(true); } }; kick(); });
  }
  // падение с отскоком от краёв; возвращает, на что приземлилась
  function drop(vx = 0, vy = 0) {
    toDesk(); S.place = 'air'; rig.shadow(0); fast(true); S.stance = 'stand';
    const W = host.desk.clientWidth;
    if (calm()) { const u = under(S.x, S.y); S.y = u.y; S.x = clamp(S.x, 40, W - 40); put(); fast(false); return Promise.resolve(u); }
    show('fall', { ms: 120, front: true }); face({ mouth: 'o' }); const top = S.cover === 'brella' ? 260 : 1700;      // с зонтиком не падают, а спускаются
    return new Promise(done => { let got = null, ws = host.windows(), seen = 0; motion = { fast: true, done: ok => done(ok ? got : null), step(t, dt) {
      vy = Math.min(top, vy + 2400 * dt); const y0 = S.y; S.x += vx * dt; spring.v += vx * dt * 2;
      if (S.x < 36 || S.x > W - 36) { S.x = clamp(S.x, 36, W - 36); vx *= -0.5; }
      if (t - seen > 150) { seen = t; ws = host.windows(); }      // окна за это время могли и сдвинуться
      let u = under(S.x, y0, ws); const ny = S.y + vy * dt; if (ny >= u.y) u = under(S.x, y0);      // окно могли и закрыть
      if (vy > 0 && ny >= u.y) { S.y = u.y; put(); got = u; endMotion(true); } else { S.y = ny; put(); }
    } }; kick(); });
  }
  async function land(u, ok) {
    if (u.win) { onWin(u.win, S.x); S.stance = 'sit'; } else { S.place = 'bar'; S.y = host.bar(); put(); rig.shadow(1); }
    show(u.win ? { ...POSES.sit, sq: 0.86, hl: [-32, -6], hr: [32, -6] } : { ...POSES.crouch, sq: 0.82 }, { ms: 60 });
    face({ eyes: 'shut', mouth: 'wavy' }, 260);
    await wait(170); if (!ok()) return false;
    face({}); if (u.win) seatPose(); else standPose(200);
    await wait(200); return ok();
  }

  // ================================================================ окно, на котором сидит
  const shake = { dir: 0, flips: 0, at: 0, x: null };
  let bed = 0;
  const eye = new MutationObserver(() => {
    const w = S.win; if (!w) return;
    if (w.el.classList.contains('max')) { crowd(true); return; }
    if (w.el.hidden || w.el.classList.contains('closing')) { const why = w.el.classList.contains('closing') ? 'closed' : 'min'; gone(w, why); return; }
    if (w.el.style.width !== w.sw) { w.sw = w.el.style.width; w.w = w.el.offsetWidth; const o = winPos(w); S.dx = Math.min(S.dx, room({ ...w, x: o.x }, o.x + 3 + S.dx) - o.x - 3); }      // окно сузили: подвинуться
    put(); const o = winPos(w); if (o.y < 46) { gone(w, 'top'); return; } if (shake.x === null) { shake.x = o.x; return; }
    const d = o.x - shake.x; shake.x = o.x; if (!d) return;
    const t = performance.now();
    spring.v = clamp(spring.v + d * 9, -420, 420); kick();
    if (t - shake.at > 900) shake.flips = 0;
    if (Math.sign(d) !== shake.dir && Math.abs(d) > 5) { shake.dir = Math.sign(d); shake.flips++; shake.at = t; }
    if (shake.flips >= 6 && !calm()) { shake.flips = 0; react('shaken'); }
  });
  function watch(w) { eye.disconnect(); w.sw = w.el.style.width; shake.x = null; shake.flips = 0; eye.observe(w.el, { attributes: true, attributeFilter: ['style', 'class', 'hidden'] }); }
  function gone(w, why) {
    if (S.win !== w) return;
    const id = w.id; toDesk(); S.place = 'air';
    if (why === 'min') act('min', 3, async ok => {
      const b = host.button(id); if (!b) { const u = await drop(); return u && land(u, ok); }
      face({ mouth: 'o' });
      if (!await leapTo(b.x, b.y + 4, 46) || !ok()) return;
      S.place = 'btn'; S.held = id; put(); show({ ...POSES.press, sq: 0.84 }, { ms: 60, front: true }); await wait(120); if (!ok()) return;
      show('press', { ms: 120, front: true }); face({ mouth: 'smirk' }); say('min');
      await wait(3600); if (!ok()) return;
      look.tn = 0; show({ ...POSES.press, hy: -20, hd: 4 }, { front: true });
    });
    else act('closed', 3, async ok => { const u = await drop(rnd(-40, 40), -260); if (!u || !await land(u, ok)) return; if (why === 'closed') { await dust(ok); say('closed'); } else if (why === 'top') say('ceiling'); });
  }
  const dust = async ok => { if (S.win) return; show(t => ({ ...POSES.stand, hl: [-18, -6 - (Math.floor(t / 90) % 2) * 7], hr: [18, -12 + (Math.floor(t / 90) % 2) * 7], hd: 4, ly: 0.8 }), { live: 700 }); await wait(700); if (ok()) standPose(); };

  // ================================================================ речь
  const used = {}; let lastSay = -1e9;
  // повод есть — говорит сразу, но одну тему не чаще раза в 8 с; без повода — не чаще раза в 3 минуты. Фразы не повторяются, пока не кончатся
  const saidAt = {};
  function say(key, { free = false, n } = {}) {
    const t = performance.now();
    if (S.quiet || t - (saidAt[key] ?? -1e9) < 8000 || free && t - lastSay < 180000) return false;
    const all = LINES[key]; if (!all) return false; let left = (used[key] ||= []); if (left.length >= all.length) left = used[key] = left.slice(-1).filter(() => all.length > 1);
    const pool = all.map((_, i) => i).filter(i => !left.includes(i)), i = pool[Math.floor(Math.random() * pool.length)];
    left.push(i); saidAt[key] = lastSay = t;
    const text = all[i].replace('{n}', n);
    bubble.textContent = text; bubble.hidden = false; talkTill = t + 1500 + text.length * 48; mouthTill = calm() ? 0 : t + Math.min(1600, text.length * 38);
    const W = host.desk.clientWidth, half = Math.min(120, 24 + text.length * 4.5), tall = ((wx?.den ? 142 : S.stance === 'stand' ? 178 : 152) + rig.lift + (S.cover === 'brella' ? 26 : 0)) * S.size, high = S.y - tall < 64;      // не вылезать за край стола
    const x = high ? S.x + (S.x > W / 2 ? -1 : 1) * (half + 52 * S.size) : S.x;      // над головой тесно — сбоку
    bubble.style.setProperty('--dx', Math.round(clamp(x, half + 8, W - half - 8) - S.x) + 'px'); bubble.style.setProperty('--up', Math.round(high ? 70 * S.size : tall) + 'px');
    kick(); return true;
  }
  const hush = () => { bubble.hidden = true; mouthTill = 0; };

  // ================================================================ директор: одно дело за раз
  // снег падает на неё, пока он идёт на столе; резкое движение стряхивает
  const ROUGH = new Set(['kick', 'hold', 'shaken', 'closed', 'min', 'dance', 'crowd', 'shakeoff']);
  function shakeOff() { snowed = 0; snowT = performance.now(); rig.snow(0); }
  function pile() { const n = S.falling && !S.peek && S.cover !== 'brella' ? snowOn((performance.now() - snowT) / 1000 * (S.sky === 'blizzard' ? 3 : 1)) : 0; if (n !== snowed) { snowed = n; rig.snow(n); } }
  let job = null, pending = null, serial = 0;
  function act(name, pri, fn) {
    if (!alive) return false;
    if (job && job.pri > pri) { if (pri >= 2) pending = { name, pri, fn, till: performance.now() + 6000 }; return false; }
    const me = { name, pri, id: ++serial }, prev = job; job = me;
    if (prev) { endMotion(false); waits = []; fig.style.filter = ''; }
    if (prev && prev.pri === 1 && name === 'storm') S.resume = prev.fn;
    me.fn = fn; stat.acts.push(name); if (stat.acts.length > 30) stat.acts.shift();
    look.tn = 0; idleAt = performance.now() + 9000;
    if (snowed && ROUGH.has(name)) shakeOff();
    const ok = () => job === me && alive, lost = S.place === 'air' && !['hold', 'thrown', 'min', 'closed', 'crowd'].includes(name);
    const run = async () => { if (S.place === 'peek' && !S.peek && name !== 'intro' && name !== 'crowd') { if (!await slide(host.bar(), ok)) return; S.place = 'bar'; put(); } if (lost) { const u = await drop(); if (!u || !await land(u, ok)) return; } await fn(ok); };      // застали в прыжке: сначала на землю
    Promise.resolve().then(() => ok() && run()).catch(e => console.error('Ося:', name, e)).then(() => {
      if (job !== me) return;
      job = null; idleAt = performance.now() + (wx?.due() ? name === 'thrown' ? 3000 : 700 : wx?.den ? rnd(3500, 6500) : rnd(5000, 11000));
      if (pending && pending.till > performance.now()) { const p = pending; pending = null; act(p.name, p.pri, p.fn); } else { pending = null; kick(); }
    });
    return true;
  }

  // ---------------------------------------------------------------- свои дела
  function idle() {
    if (job || S.hidden) return;
    const now = host.crowded ? host.crowded() : crowded; if (now !== crowded || (S.peek !== crowded && !freed)) { crowd(now); return; }
    pile();
    if (S.storm) { act('power', 1, scenes.power); return; }      // её схватили посреди темноты, и досказать не дали
    if (S.disk) { tidyUp(); act('eject', 1, scenes.eject); return; }
    if (S.peek) { act('glance', 1, glance); return; }
    if (wx?.due()) { act('cover', 2, wx.change); return; }
    if (wx?.den) { act('lookout', 1, wx.lookout); return; }
    const late = host.sleepy(S.night); if (late !== S.night) { api.emit(late ? 'night' : 'day'); return; }
    Mood.step(mood, { now: Date.now(), hour: new Date().getHours(), asleep: S.night, music: !!S.music });
    if (S.night) { if (S.stance !== 'nap') act('sleep', 1, bedtime); return; }
    if (S.music) { act('dance', 1, dance); return; }
    if (host.hot() && performance.now() - hotAt > 180000) { hotAt = performance.now(); react('heat'); return; }
    const w = [], add = (n, k, kind, fn) => w.push([k * Mood.weight(mood, kind), n, fn]), on = S.place === 'win';
    add('swing', on ? 4 : 0, 'rest', async ok => { swing(4200); await wait(4200); if (ok()) restPose(); });
    add('glance', 3, '', glance);
    add('shakeoff', snowed > 1 ? 3 : 0, '', scenes.snowed);
    add('fan', S.cover === 'heat' ? 4 : 0, '', wx?.fan);
    add('spark', host.ny() && S.cover !== 'brella' ? 0.5 : 0, 'chore', sparkle);
    add('tea', cold.size ? 2 : 1.2, 'tea', tea);
    add('count', 1, 'chore', count);
    add('tidy', on ? 1.6 : 0, 'chore', tidy);
    add('sit', on || S.stance === 'floor' || S.place === 'btn' ? 0 : 1.6, 'rest', async () => { S.stance = 'floor'; show('floor'); });
    add('roam', on || S.place === 'btn' ? 0 : 2, 'roam', async () => { await walkTo(rnd(host.near(), host.far())); });
    add('window', on ? 0.5 : S.place === 'btn' ? 0 : 2, 'roam', hopUp);
    add('home', on ? 0.6 : 0, 'rest', async ok => { const u = await drop(rnd(-60, 60), -320); if (u) await land(u, ok); });
    add('cat', host.cat().here && S.place !== 'btn' ? 0.8 : 0, 'chore', catPlay);
    add('memory', forgot ? 0 : 0.3, '', ok => { forgot = true; return scenes.memory(ok); });
    add('idle', 1, '', async () => { say('idle', { free: true }); });
    let r = Math.random() * w.reduce((s, x) => s + x[0], 0);
    for (const [k, n, fn] of w) if ((r -= k) <= 0) { act(n, 1, fn); return; }
  }
  // погода (osya-wx.js): скачивается, когда впервые испортилась. Наряд меняется, как только она освободится
  let wx = null, wxAsked = false;
  const bare = () => { S.cover = ''; wx?.set(''); };
  const soon = ms => {
    if (!alive || !wx?.due()) return;
    if (job) { if (job.pri < 2 || job.name === 'dance') { tidyUp(); act('cover', 2, wx.change); } return; }      // чай и танцы подождут
    idleAt = Math.min(idleAt, performance.now() + ms); kick();
  };
  function weather(kind) {
    const k = ['rain', 'sleet', 'storm', 'blizzard', 'heat'].includes(kind) ? kind : '';
    if (k === S.sky) return; S.sky = k; if (!/storm|blizzard/.test(k)) { S.scared = false; if (pending?.name === 'storm') pending = null; }
    if (k && !wxAsked) { wxAsked = true; import('./osya-wx.js').then(m => { wx = m.createWx(tools); soon(300); }).catch(e => { wxAsked = false; console.warn('Ося без зонтика', e); }); }
    soon(rnd(300, 900));
  }
  let crowded = false, freed = false, hotAt = -1e9, forgot = false;
  async function glance(ok) { look.tn = rnd(0, 1) < 0.5 ? -0.8 : 0.8; look.x = Math.sign(look.tn); kick(); await wait(1600); if (ok()) { look.tn = look.x = 0; kick(); await wait(200); } }
  // кот видит шнур. Шнур, по его мнению, для этого и нужен
  async function catPlay(ok) {
    const side = S.x < host.cat().x ? 1 : -1, got = await Promise.race([new Promise(done => host.call({ x: S.x + 56 * S.size, y: S.y, done })), wait(9000)]);
    if (!got || !ok()) return;
    look.tn = side * 0.7; look.x = 1; face({ mouth: 'flat' }); const s = S.place === 'win' ? POSES.sit : S.stance === 'floor' ? POSES.floor : POSES.stand;
    for (let i = 0; i < 3 && ok(); i++) { show({ ...s, tu: 34, tl: -6 }, { ms: 90 }); await wait(380); if (!ok()) return; show({ ...s, tu: 8, tl: 6 }, { ms: 240 }); await wait(420); }
    if (!ok()) return; say('cat'); show({ ...s, tu: 32, tl: -14 }); await wait(1500); if (ok()) { look.tn = look.x = 0; face({}); restPose(); }
  }
  // окно во весь экран: прячется за панель и выглядывает оттуда. Прячется напоказ: ойкнула, присела,
  // нырнула, вынырнула и объяснилась — иначе похоже, что её зажало
  let ducks = 0;
  function crowd(on) {
    const same = on === crowded; if (!same) freed = false;
    crowded = on; if (!alive || on === S.peek || freed || S.place === 'hand' || same && job?.name === 'crowd') return;
    act('crowd', 3, async ok => {
      if (on) { if (S.place === 'win' || S.place === 'air') { toDesk(); S.y = Math.min(S.y, host.bar()); S.x = clamp(S.x, 40, host.far()); if (!await slide(host.bar(), ok)) return; }
        if (S.stance === 'nap') wakeUp(); bare(); S.night = false; S.resume = null; S.held = null; S.stance = 'stand'; rig.item('hr', '');
        const low = k => slide(host.bar() + k * S.size, ok), play = !calm() && S.place === 'bar';
        if (play) { look.y = -1; face({ mouth: 'o' }); show('cover', { ms: 120, front: true }); await wait(520); if (!ok()) return; look.y = 0; if (crowded) { show('crouch', { ms: 110 }); await wait(170); if (!ok()) return; } if (!crowded) { face({}); standPose(); return; } }
        S.peek = true; S.place = 'peek'; face({}); show('ledge', { front: true });
        if (play) { if (!await low(190)) return; await wait(650); if (!ok()) return; }
        if (await low(84)) { say('duck', { free: ducks++ > 2 }); await glance(ok); } }
      else { S.peek = false; await slide(host.bar(), ok); if (!ok()) return; S.place = 'bar'; put(); standPose(); say('unduck', { free: ducks > 1 }); }
    });
  }
  function slide(y, ok) {
    if (calm()) { S.y = y; put(); return Promise.resolve(ok()); }
    const a = S.y, s0 = performance.now(), ms = clamp(Math.abs(y - a) * 2.2, 160, 420); fast(true);
    return new Promise(done => { motion = { fast: true, done, step(t) { const k = clamp((t - s0) / ms, 0, 1); S.y = a + (y - a) * ease(k); put(); if (k >= 1) endMotion(true); } }; kick(); }).then(x => x && ok());
  }
  const swing = ms => show(t => { const k = t / 260; return { ...POSES.sit, fl: [-10 + Math.sin(k) * 3, -3 - Math.max(0, Math.sin(k)) * 4, 6 + Math.sin(k) * 14], fr: [10 - Math.sin(k + 1.9) * 3, -3 - Math.max(0, Math.sin(k + 1.9)) * 4, -6 - Math.sin(k + 1.9) * 14], tl: Math.sin(k / 2) * 5 }; }, { live: ms });
  async function hopUp(ok) {
    const ws = host.windows().filter(w => w !== S.win && fits(w) && w.y < host.bar() - 60);
    if (!ws.length) return;
    const w = ws[ws.length - 1], x = room(w, w.x + w.w * rnd(0.4, 0.62));
    if (x < 30 || x > host.desk.clientWidth - 30) return;
    if (S.place === 'bar') { const nx = x + (S.x < x ? -1 : 1) * Math.min(240, Math.abs(S.x - x)); if (!await walkTo(nx) || !ok()) return; }
    look.tn = Math.sign(x - S.x) * 0.5; look.y = -1;
    show('crouch', { ms: 160 }); await wait(260); look.y = 0; if (!ok()) return;
    if (!await leapTo(x, w.y) || !ok()) return;
    const u = under(S.x, S.y - 6);                              // окно могли увести, пока летела
    if (!u.win || Math.abs(u.y - S.y) > 12) { const v = await drop(); if (v) await land(v, ok); return; }
    await land(u, ok);
  }
  async function sparkle(ok) {
    const s = S.place === 'win' ? POSES.sit : S.stance === 'floor' ? POSES.floor : POSES.stand;
    rig.item('hr', 'spark'); face({ eyes: 'happy', mouth: 'open' }); show(t => ({ ...s, hr: [31 + Math.sin(t / 190) * 6, -50 + Math.cos(t / 240) * 5], hd: 4 + Math.sin(t / 380) * 4, tu: 8 }), { live: 4200, front: true });
    await wait(4200); if (!ok()) return; rig.item('hr', ''); face({}); restPose();
  }
  async function tea(ok) {
    const s = S.place === 'win' ? POSES.sit : S.stance === 'floor' ? POSES.floor : POSES.stand, up = { ...s, hr: [13, -31], hd: -3 }, low = { ...s, hr: [22, -18] };
    rig.item('hr', 'mug'); show(low); if (Math.random() < 0.5) say('tea', { free: true });
    for (let i = 0; i < 3 && ok(); i++) { await wait(900); if (!ok()) break; show(up, { front: true }); face({ eyes: 'shut', mouth: 'flat' }, 900); await wait(1000); if (ok()) show(low, { front: true }); }
    if (ok()) { await wait(500); rig.item('hr', ''); restPose(); }
  }
  async function count(ok) {
    const ws = host.windows(); if (!ws.length) return;
    const s = S.place === 'win' ? POSES.sit : POSES.stand, me = S.x;
    if (S.place === 'bar') S.stance = 'stand';
    for (const w of ws.slice(0, 5)) { const d = Math.sign(w.x + w.w / 2 - me) || 1; look.tn = d * 0.8; look.x = d; show({ ...s, [d > 0 ? 'hr' : 'hl']: [d * 38, -44] }, { ms: 140 }); await wait(520); if (!ok()) return; }
    look.tn = look.x = 0; show({ ...s, ...(S.place === 'win' ? {} : { hl: POSES.hips.hl, hr: POSES.hips.hr }) }); say('count', { n: ws.length }); await wait(1500); if (ok()) restPose();
  }
  async function tidy(ok) {
    rig.item('hr', 'cloth');
    show(t => ({ ...POSES.sit, hr: [33 + Math.sin(t / 130) * 6, 3], lean: 7, hd: 6, tn: 0.6, lx: 0.8, ly: 1 }), { live: 2600 }); await wait(2600); if (!ok()) return;
    rig.item('hr', ''); say('tidy'); restPose();
  }
  async function dance(ok) {
    if (S.stance === 'floor') S.stance = 'stand';
    const on = S.place === 'win', s = on ? POSES.sit : POSES.stand;
    say('music'); face({ eyes: 'happy' });
    while (ok() && S.music && !S.night) {
      show(t => { const b = (t - S.music) / S.beat, k = Math.sin(b * Math.PI), h = Math.abs(k), side = Math.floor(b / 4) % 2 ? 1 : -1;
        return on ? { ...s, hd: k * 9, lean: k * 3, tl: k * 10, tu: h * 5, fl: [-10, -3 - h * 3, 6 + k * 12], fr: [10, -3 - h * 3, -6 + k * 12] }
          : { ...s, hy: -34 + h * 4, lean: k * 5, hd: -k * 7, hl: side < 0 ? [-30, -46 - k * 9] : [-25, -12 + k * 4], hr: side > 0 ? [30, -46 + k * 9] : [25, -12 - k * 4], tl: k * 12, tu: h * 6, fl: [-10, -11 - Math.max(0, k) * 4, 0], fr: [10, -11 - Math.max(0, -k) * 4, 0] }; }, { live: 5000, front: !on });
      await wait(5000);
    }
    if (ok()) { face({}); restPose(); }
  }
  async function bedtime(ok) {
    if (S.place === 'btn') { S.place = 'bar'; S.y = host.bar(); put(); }
    show({ ...at(nowT), hr: [20, -56], hd: -6 }, { front: true }); face({ eyes: 'shut', mouth: 'o' }); say('sleep'); await wait(1200); if (!ok()) return;
    hush(); rig.cap(true); led(); face({ eyes: 'shut', mouth: 'flat' });
    const p = S.place === 'win' ? { ...POSES.sit, hd: 15, lean: 3, hl: [-9, -2], hr: [9, -2] } : POSES.nap;
    S.stance = 'nap'; bed = S.place === 'win' ? -146 : -130; show(p, { ms: 500 });
  }
  function wakeUp() { bed = 0; rig.zzz(0); rig.cap(false); S.stance = S.place === 'win' ? 'sit' : 'stand'; face({}); led(); }

  // ================================================================ события системы
  const led = () => { rig.led(1, S.storm ? LED.off : S.night ? LED.warm : LED.on); rig.led(2, LED.off); };
  const kicks = [];
  const scenes = {
    async shaken(ok) { say('shaken'); face({ eyes: 'cross', mouth: 'wavy' }); const u = await drop(rnd(-160, 160), -300); if (!u) return; face({ eyes: 'cross', mouth: 'wavy' }); if (!await land(u, ok)) return; face({ eyes: 'cross', mouth: 'wavy' }, 900); await wait(900); },
    async storm(ok) {
      if (wx?.den) return wx.lamp(ok);
      S.storm = true; rig.item('hr', ''); hush(); led(); face({ eyes: 'line', mouth: 'flat' });
      const s = { ...at(nowT), ...(S.place === 'win' ? POSES.sit : {}), tu: -15, tl: 10, hd: 6 };
      show(s, { ms: 80 }); await wait(1300); if (!ok()) return;
      face({ mouth: 'flat' }); rig.item('hr', 'lamp'); show({ ...s, hd: 0, hr: [27, -24] }); say('storm');
      for (let i = 0; i < 3 && ok(); i++) { look.tn = i % 2 ? -0.5 : 0.7; look.x = Math.sign(look.tn); show({ ...s, hd: 0, hr: [27, -24 - i * 3] }); await wait(1100); }
      if (ok()) await scenes.power(ok);
    },
    async power(ok) {
      S.storm = false; rig.item('hr', ''); look.tn = look.x = 0; face({ eyes: 'line', mouth: 'flat' }); await wait(350); if (!ok()) return;
      rig.led(1, LED.warm); face({ eyes: 'shut' }, 400); await wait(400); if (!ok()) return;
      led(); face({}); restPose(); say('power'); await wait(1400); if (!ok()) return;
      const back = S.resume; S.resume = null; if (back) await back(ok);
    },
    async degauss(ok) {
      face({ eyes: 'cross', mouth: 'wavy' });
      for (const k of calm() ? [] : [7, -6, 5, -3, 2]) { fig.style.filter = `drop-shadow(${k}px 0 0 rgba(255,60,90,.75)) drop-shadow(${-k}px 0 0 rgba(60,220,255,.75))`; spring.v += k * 30; kick(); await wait(150); if (!ok()) break; }
      fig.style.filter = ''; if (!ok()) return;
      face({ mouth: 'flat' }); say('degauss');
      const p = at(nowT); show({ ...p, hl: [-20, -60], hr: [20, -60] }, { front: true }); await wait(900); if (ok()) { face({}); restPose(); }
    },
    async kick(ok) {
      if (wx?.den) bare();                                      // коробку сшибло первой
      const t = performance.now(); while (kicks.length && t - kicks[0] > 20000) kicks.shift(); kicks.push(t);
      if (kicks.length >= 3) { face({ mouth: 'smirk' }); show(S.place === 'win' ? 'grip' : 'crouch', { ms: 60 }); say('braced'); await wait(1500); if (ok()) { face({}); restPose(); } return; }
      const u = await drop(S.place === 'win' ? rnd(-220, 220) : rnd(-50, 50), S.place === 'win' ? -420 : -560);
      if (!u || !await land(u, ok)) return; face({ mouth: 'sad' }, 1200); say('kick'); await wait(1000);
    },
    async disk(ok) {
      S.disk = true; rig.ahoge('glass'); face({ mouth: 'flat' });
      for (let y = -14; y <= 0; y += 3.5) { rig.disk(y); await wait(70); if (!ok()) return; }
      for (let i = 0; i < 20 && ok(); i++) { rig.led(2, Math.random() < 0.55 ? LED.disk : LED.off); look.x = (i % 5) / 2 - 1; look.y = 0.3; kick(); pose(nowT); await wait(120); }
      if (!ok()) return; look.x = look.y = 0; led(); rig.ahoge('arrow'); face({}); say('disk'); await wait(2600); if (ok()) await scenes.eject(ok);
    },
    async eject(ok) { for (let y = 0; y >= -14; y -= 3.5) { rig.disk(y); await wait(60); if (!ok()) return; } rig.disk(null); S.disk = false; },
    async fixed(ok) { const s = S.place === 'win' ? POSES.sit : POSES.stand; rig.led(2, LED.disk); face({ eyes: 'happy', mouth: 'open' }); show({ ...s, hl: [-30, -58], hr: [30, -58] }, { ms: 110, front: true }); say('fixed'); await wait(1700); if (ok()) { led(); face({}); restPose(); } },
    async snowed(ok) {
      const s = at(nowT); face({ eyes: 'shut', mouth: 'wavy' }); show(t => ({ ...s, hd: Math.sin(t / 45) * 12, lean: Math.sin(t / 45) * 3, tl: Math.sin(t / 60) * 9 }), { live: 800 }); await wait(450); if (!ok()) return; shakeOff(); spring.v += 260; await wait(400); if (!ok()) return; face({}); restPose(); say('snowed'); await wait(900);
    },
    async swept(ok) { const s = at(nowT); show({ ...s, hr: [26, -50], hd: 5 }, { ms: 110, front: true }); face({ eyes: 'happy' }); say('swept'); await wait(1500); if (ok()) { face({}); restPose(); } },
    async midnight(ok) { say('midnight'); await sparkle(ok); if (ok()) await sparkle(ok); },
    async unplug(ok) { const s = at(nowT); face({ mouth: 'sad' }); show({ ...s, tu: -15, tl: 10, hd: 5 }, { ms: 90 }); rig.led(1, LED.warm); say('unplug'); await wait(2400); if (ok()) { led(); face({}); restPose(); } },
    async plug(ok) { const s = at(nowT); show({ ...s, tu: 30, hd: -4 }, { ms: 90 }); face({ eyes: 'happy' }); say('plug'); await wait(1500); if (ok()) { face({}); restPose(); } },
    async mail(ok) {
      look.tn = 0.8; look.x = 1; spring.v -= 160; face({ mouth: 'o' }, 500); kick(); await wait(500); if (!ok()) return;
      look.tn = 0; look.x = 0; rig.item('hr', 'mail'); const s = S.place === 'win' ? POSES.sit : POSES.stand; if (S.place === 'bar') { S.stance = 'stand'; }
      show({ ...s, hr: [34, -54], hd: 4 }, { front: true }); say('mail'); await wait(2800); if (!ok()) return; rig.item('hr', ''); restPose();
    },
    async heat(ok) {
      rig.led(1, LED.bad); rig.item('hr', 'disk'); face({ eyes: 'shut', mouth: 'wavy', blush: 1, sweat: true }); say('heat'); const s = S.place === 'win' ? POSES.sit : POSES.stand;
      show(t => ({ ...s, hr: [30 + Math.sin(t / 70) * 7, -52], lean: -3, hd: 5, tu: -8 }), { live: 3600, front: true }); await wait(3600); if (!ok()) return; rig.item('hr', ''); led(); face({}); restPose();
    },
    async memory(ok) { face({ mouth: 'flat' }); say('memory'); await wait(2300); if (!ok()) return; hush(); rig.ahoge('glass'); face({ eyes: 'open', mouth: 'flat' }); look.y = -1; show(at(nowT)); await wait(1500); look.y = 0; if (!ok()) return; rig.ahoge('arrow'); face({}); show('think', {}); if (S.place === 'win') restPose(); say('again'); await wait(1300); if (ok()) restPose(); },
  };
  function react(name) {
    if (!alive) return; Mood.touch(mood, 'event', Date.now());
    if (S.peek) { const k = { storm: 'storm', shaken: '', memory: '' }[name] ?? name; if (k && LINES[k]) say(k); face({ mouth: 'o' }, 700); return; }      // выглядывает: только скажет
    if (S.night && !['kick', 'shaken', 'storm'].includes(name)) { act('poked', 2, stir); return; }
    if (S.stance === 'nap') wakeUp();
    tidyUp(); act(name, name === 'storm' || name === 'shaken' ? 3 : 2, scenes[name]);
  }
  // новое дело отменяет прежнее посреди жеста: вернуть реквизит и лицо
  function tidyUp() { if (job && job.pri > 2) return; if (!S.storm) rig.item('hr', ''); wx?.set(S.cover); look.x = look.y = look.tn = 0; face({}); led(); rig.ahoge('arrow'); rig.disk(S.disk ? 0 : null); }
  const stir = async ok => { face({ eyes: 'shut', mouth: 'wavy' }); rig.zzz(0); const z = bed; bed = 0; show({ ...at(nowT), hd: 6 }); say('poked'); await wait(2200); if (!ok()) return; bed = z; face({ eyes: 'shut', mouth: 'flat' }); show({ ...at(nowT), hd: 15 }, { ms: 500 }); };

  // ================================================================ мышь
  const pokes = []; let press = null, stroke = 0, strokeAt = 0, lastM = null;
  const local = e => { const d = host.desk, r = d.getBoundingClientRect(); return { x: (e.clientX - r.left) * d.clientWidth / (r.width || 1), y: (e.clientY - r.top) * d.clientHeight / (r.height || 1) }; };      // экран могут вписать в нарисованный монитор
  // захват нужен, чтобы мышь не терялась над фреймами; перенос элемента с окна на стол его сбрасывает — тогда берём заново
  const hold = id => { try { fig.setPointerCapture(id); } catch { /* палец уже отпустили */ } };
  fig.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); e.stopPropagation(); if (press) return; hold(e.pointerId); press = { id: e.pointerId, ...local(e), vx: 0, vy: 0, t: performance.now(), held: false }; });
  fig.addEventListener('pointermove', e => {
    const m = local(e), t = performance.now();
    if (!press) { if (e.buttons) return;                                             // гладят: мышь ходит по ней без нажатия
      if (lastM && t - strokeAt < 260) stroke += Math.abs(m.x - lastM.x); else stroke = 0;
      strokeAt = t; lastM = m;
      if (stroke > 190 && !S.peek && !(job && job.pri > 1)) { stroke = 0; if (S.night) { act('poked', 2, stir); return; } Mood.touch(mood, 'pet', Date.now()); tidyUp(); act('pet', 2, petted); }
      return;
    }
    if (e.pointerId !== press.id) return;
    const dt = Math.max(1, t - press.t) / 1000, dx = m.x - press.x, dy = m.y - press.y;
    if (!press.held) { if (Math.hypot(dx, dy) < 6) return; grab(); }
    if (!fig.hasPointerCapture(press.id)) hold(press.id);
    press.vx += (dx / dt - press.vx) * 0.4; press.vy += (dy / dt - press.vy) * 0.4; press.x = m.x; press.y = m.y; press.t = t;
    spring.v = clamp(spring.v - dx * 5.5, -420, 420); kick();
  });
  const petted = async ok => { face({ eyes: 'happy', blush: 1 }); const s = at(nowT); show(t => ({ ...s, hd: Math.sin(t / 170) * 7, tl: Math.sin(t / 120) * 9, tu: 4 }), { live: 1500 }); say('pet'); await wait(1500); if (ok()) { face({}); restPose(); } };
  function grab() {
    press.held = true; if (S.peek) { S.peek = false; S.place = 'bar'; freed = true; put(); }      // вытащили из-за панели: сама обратно не полезет, пока окна не поменяются
    if (wx?.den) bare();                                       // за шкирку — и из коробки
    if (S.stance === 'nap') wakeUp(); tidyUp(); hush(); Mood.touch(mood, 'hold', Date.now());
    act('hold', 4, async ok => {
      toDesk(); if (!press) { S.place = 'bar'; return; } hold(press.id); S.place = 'hand'; S.held = null; S.stance = 'stand'; rig.shadow(0); fast(true);
      show(t => { const k = t / 110; return { ...POSES.held, fl: [-8 + Math.sin(k) * 4, -7 - Math.max(0, Math.sin(k)) * 5, 16 + Math.sin(k) * 12], fr: [10 + Math.sin(k + 2) * 4, -8 - Math.max(0, Math.sin(k + 2)) * 5, -10 + Math.sin(k + 2) * 12] }; }, { ms: 120 });
      face({ mouth: 'o' }); say('grab');
      await new Promise(done => { motion = { fast: true, done, step() { if (!press) { endMotion(true); return; } S.x = press.x; S.y = press.y; put(); } }; kick(); });
    });
  }
  function letGo(throwIt) {
    const p = press; press = null; if (!p) return;
    if (!p.held) { poke(); return; }
    const idle = performance.now() - p.t > 90, vx = throwIt && !idle ? clamp(p.vx, -1100, 1100) : 0, vy = throwIt && !idle ? clamp(p.vy, -1100, 700) : 0;
    S.y += 78 * S.size;                                       // держали за шкирку, дальше считаем от ступней
    job = null; motion = null; waits = [];
    act('thrown', 3, async ok => { const u = await drop(vx, vy); if (u && await land(u, ok)) { if (S.night) return; say('land'); if (!u.win) await dust(ok); } });
  }
  const up = e => { if (press && e.pointerId === press.id) letGo(e.type === 'pointerup'); };
  const bye = new AbortController(), { signal } = bye, CAP = { capture: true, signal };
  addEventListener('pointerup', up, CAP); addEventListener('pointercancel', up, CAP);
  function poke() {
    const t = performance.now(); Mood.touch(mood, 'poke', Date.now());
    if (S.peek) { face({ eyes: 'shut' }, 500); say('behind'); return; }
    if (S.night) { while (pokes.length && t - pokes[0] > 15000) pokes.shift(); pokes.push(t); if (pokes.length > 1) { pokes.length = 0; host.woke(); api.emit('day'); } else act('poked', 2, stir); return; }
    while (pokes.length && t - pokes[0] > 9000) pokes.shift(); pokes.push(t);
    tidyUp();
    act('poke', 2, async ok => { const p = at(nowT); face(pokes.length > 4 ? { mouth: 'sad' } : { mouth: 'o' }, 500); show({ ...p, sq: 0.93, hd: -5 }, { ms: 50 }); await wait(110); if (!ok()) return; show(p, { ms: 160 }); say(pokes.length > 4 ? 'many' : { box: 'inside', heap: 'buried' }[wx?.den] || 'poke'); await wait(700); if (ok()) restPose(); });
  }
  // крестик окна, на котором она сидит
  host.desk.addEventListener('pointerover', e => { const w = S.win; if (!w || S.night || S.storm || !e.target.closest?.(host.closeSel) || !w.el.contains(e.target)) return;
    act('grip', 3, async ok => { rig.item('hr', ''); look.tn = 0.7; look.x = 1; face({ mouth: 'wavy', sweat: true }); show('grip', { ms: 70 }); say('grip'); const was = spring.v; await wait(60);
      while (ok() && S.win === w && w.el.querySelector(host.closeSel)?.matches(':hover')) { spring.v += rnd(-60, 60); kick(); await wait(260); }
      if (!ok() || S.win !== w) return; look.tn = look.x = 0; face({ mouth: 'smirk' }, 900); seatPose(); say('spared'); }); }, { signal });
  // глаза за курсором: только зрачки, три положения по каждой оси, поэтому почти всегда делать нечего
  let gx = 0, gy = 0;
  const gaze = e => {
    if (!alive || job && job.pri > 1 || S.night || S.storm) return;
    const r = local(e), dx = r.x - S.x, dy = r.y - (S.y - 90 * S.size), far = Math.hypot(dx, dy);
    const nx = far > 620 || far < 40 ? 0 : Math.round(clamp(dx / 110, -1, 1)), ny = far > 620 || far < 40 ? 0 : Math.round(clamp(dy / 110, -1, 1));
    if (nx === gx && ny === gy) return; gx = nx; gy = ny; if (!look.tn) { look.x = nx; look.y = ny; liveTill = Math.max(liveTill, performance.now() + 20); kick(); }
  };
  host.desk.addEventListener('pointermove', gaze, { passive: true, signal });

  // ================================================================ жизнь
  const onHide = () => (document.hidden ? sleep() : resume());
  function sleep() {                                          // вкладку спрятали: всё остановить, ничего не копить
    if (!alive) return; S.storm = false; stopClock(); alive = false; job = null; pending = null; waits = []; press = null; hush(); fig.style.filter = '';
    const m = motion; motion = null; fast(false); if (m || S.place === 'air' || S.place === 'hand') { const u = under(S.x, S.y); if (u.win) onWin(u.win, S.x); else { S.place = 'bar'; S.x = clamp(S.x, 40, host.desk.clientWidth - 40); S.y = host.bar(); put(); } }
  }
  function resume() {
    if (alive || S.hidden) return; alive = true; const t = nowT = performance.now(); spring.a = spring.v = 0; blinkAt = t + 2000; breathAt = t + 1500; idleAt = t + 3000;
    tidyUp(); relocate(); if (S.stance === 'nap') { S.stance = 'stand'; } if (!S.night) { bed = 0; rig.zzz(0); rig.cap(false); } if (S.storm) face({ mouth: 'flat' }); restPose(); frame(t);
  }
  function relocate() { if (S.win || S.place === 'air' || S.place === 'hand') return; if (S.place === 'btn') { const b = S.held && host.button(S.held); if (b) { S.x = b.x; S.y = b.y + 4; put(); return; } S.place = 'bar'; } S.y = host.bar() + (S.peek ? 84 * S.size : 0); S.x = clamp(S.x, 40, host.far()); put(); }

  const tools = { S, rig, look, host, act, wait, kick, show, face, say, put, leapTo, walkTo, slide, led, bare, wakeUp, tidyUp, rest: () => restPose(), stand: () => standPose(), pose: plainPose };      // для osya-wx и osya-aside
  const api = {
    el: wrap, rig, mood, state: S, stat, tools,
    get job() { return job?.name || ''; },
    start() {
      host.desk.append(wrap); document.addEventListener('visibilitychange', onHide, { signal }); addEventListener('resize', relocate, { signal });
      wrap.style.setProperty('--k', S.size); led(); S.place = 'peek'; S.x = host.near() + 50; S.y = host.bar() + 190 * S.size; put(); resume(); S.y = host.bar() + 190 * S.size; put(); show('ledge', { front: true });
      act('intro', 2, async ok => {
        // вылезает из-за панели: сначала макушка, потом вся
        await wait(500); if (!ok() || !await slide(host.bar() + 84 * S.size, ok)) return;
        look.x = -1; look.tn = -0.6; kick(); await wait(650); if (!ok()) return; look.x = 1; look.tn = 0.6; kick(); await wait(650); if (!ok()) return; look.x = look.tn = 0;
        show('crouch', { ms: 200 }); if (!await slide(host.bar(), ok)) return;
        S.place = 'bar'; put(); show('wave', { ms: 160, front: true }); face({ eyes: 'happy', mouth: 'open' }); await wait(1100); if (!ok()) return; face({}); standPose(); await wait(350); if (!ok()) return;
        await hopUp(ok); if (!ok()) return;
        if (S.place === 'win') { say('hello'); swing(4000); await wait(4000); } else { say('enter'); await wait(1400); if (!ok()) return; S.stance = 'floor'; }
        if (ok()) restPose(); });
    },
    // музыка: начало очередной доли и её длина; подтягиваемся плавно, чтобы танец не дёргался
    beat(ms) { if (!S.music) return; S.beat = ms; const t = performance.now(), off = ((t - S.music) % ms + ms) % ms; S.music += (off > ms / 2 ? off - ms : off) * 0.4; },
    crowd, weather,
    strike(s) { if (alive && !S.hidden) wx?.strike(s); },        // молния или порыв метели: { i, dist }
    // зимнее по погоде и календарю; falling — на столе идёт снег, hot — рядом топят
    winter(list, { falling = false, hot = false, quiet = false } = {}) {
      const was = cold; cold = new Set(list); if (falling && !S.falling) snowT = performance.now(); S.falling = falling; if (!falling && snowed) { snowed = 0; rig.snow(0); }
      if (!cold.has('steam')) rig.puff(false);
      rig.winter(list); kick(); if (quiet || !alive || S.night || job) return;
      if (!was.has('coat') && cold.has('coat')) say('winter'); else if (was.has('coat') && !cold.has('coat') && hot) say('undress');
    },
    // наряд с Сервер-тян: надевается сразу, а переоделись при ней — ещё и скажет
    wear(list, quiet) { if (rig.wear(list) && !quiet && alive && !S.night && !job) say('wear'); kick(); },
    closed(id) { if (S.win?.id === id) gone(S.win, 'closed'); if (S.held === id && S.place === 'btn') { S.held = null; act('closed', 3, async ok => { const u = await drop(0, -260); if (u && await land(u, ok)) say('closed'); }); } },
    emit(ev) {                                                // события ОС
      if (S.hidden) return;
      if (ev === 'music') S.music = performance.now(); else if (ev === 'hush') S.music = 0;      // и во сне: вкладка скрыта, а музыка кончилась
      if (!alive || S.peek && ['night', 'day', 'music', 'hush'].includes(ev)) return;
      if (ev === 'night') { S.night = true; S.music = 0; bare(); tidyUp(); act('sleep', 3, bedtime); } else if (ev === 'day') { S.night = false; const was = S.stance === 'nap'; wakeUp(); act('wake', 3, async ok => { show({ ...(S.place === 'win' ? POSES.sit : POSES.stand), hl: [-22, -62], hr: [22, -62], hd: -6 }, { ms: 300, front: true }); face({ eyes: 'shut', mouth: 'o' }); await wait(900); if (!ok()) return; face({}); restPose(); if (was) say('wake'); }); }
      else if (ev === 'music') { if (!S.night && !S.storm && !wx?.den) act('dance', 2, dance); } else if (ev === 'hush') { if (job?.name === 'dance') act('hush', 2, async () => { face({}); restPose(); }); }
      else if (scenes[ev]) react(ev);
    },
    restored(id) { if (S.held !== id || S.place !== 'btn') return; S.held = null; act('back', 3, async ok => { say('back'); S.place = 'bar'; const w = host.windows().find(x => x.id === id); if (!w || !fits(w)) { S.y = host.bar(); put(); standPose(); return; } show('crouch', { ms: 60 }); await wait(90); if (!ok()) return; if (!await leapTo(room(w, S.x), w.y) || !ok()) return; await land(under(S.x, S.y - 6), ok); }); },
    size(k) { S.size = k; wrap.style.setProperty('--k', k); },
    quiet(on) { S.quiet = on; if (on) hush(); },
    calm(on) { opts.calm = on; kick(); },
    hide(on) { if (on === S.hidden) return; if (on) { S.hidden = true; toDesk(); sleep(); bare(); wrap.hidden = true; } else { S.hidden = false; wrap.hidden = false; S.place = 'bar'; S.peek = S.night = false; S.held = null; S.music = 0; S.win = null; S.stance = 'stand'; relocate(); resume(); } },
    dismiss() { act('away', 3, async ok => { if (wx?.den) { bare(); standPose(); } say('away'); if (S.place !== 'bar') { const u = await drop(0, -200); if (!u) return; S.place = 'bar'; if (u.win) { S.y = u.y; } } if (!ok()) return; S.y = host.bar(); await walkTo(host.desk.clientWidth - 50); if (ok()) { await wait(250); api.hide(true); opts.onAway?.(); } }); },
    destroy() { S.hidden = true; toDesk(); sleep(); wrap.remove(); bye.abort(); },
  };
  return api;
}
