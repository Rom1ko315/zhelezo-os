




import { h, plural } from '../util.js';
import { tone, noise } from '../sound.js';
import { fill, seeded } from '../extra.js';
import * as F from './fix-core.js';                          

export const ready = () => !!F.link;
const TINT = { red: ['#ff5d7d', 'red'], black: ['#4d4566', 'black'], yellow: ['#ffd23f', 'yellow'], blue: ['#4fa8ff', 'blue'], white: ['#fffaf5', 'white'], green: ['#4fd08a', 'green'], brown: ['#b0764a', 'brown'], grey: ['#aaa4ba', 'gray'] };
const hue = x => (TINT[x.tint] || ['#cdb8ff'])[0], said = x => x.name + (TINT[x.tint] ? `, ${TINT[x.tint][1]}` : '');
const n1 = v => Math.round(v * 10) / 10, mix = (a, b, k) => a + (b - a) * k, ease = k => 1 - (1 - k) ** 3;
const at = (e, el, note = '') => ({ el, note, xy: e?.detail && e.clientX ? [e.clientX, e.clientY] : null });

const rope = (d, color, cls = '') => `<path class="fp-w0 ${cls}" d="${d}"/><path class="fp-w1" stroke="${color}" d="${d}"/><path class="fp-w2" d="${d}"/>`;
const poly = pts => 'M' + pts.map(p => `${n1(p[0])} ${n1(p[1])}`).join('L');

function stir(list, easy, seed) { const rnd = seeded(seed); let out = list; for (let i = 0; i < 20 && easy(out); i++) out = list.map(x => [rnd(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]); return out; }

function mover(calm) {
  let raf = 0; const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  return { stop, run(ms, step, after) { stop(); if (calm) return after(); const t0 = performance.now(), tick = () => { const k = Math.min(1, (performance.now() - t0) / ms); if (k === 1) { raf = 0; return after(); } step(k); raf = requestAnimationFrame(tick); }; tick(); } };
}

function frame(kind, label, field) {
  const now = h('p', { class: 'fp-now' }), count = h('span', { class: 'fp-count' });
  return { box: h('div', { class: `fix-box fp fp-${kind}` }, h('div', { class: 'fp-head' }, count, h('b', {}, label)), now, field), now, count };
}
const canvas = () => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'fp-svg'); s.setAttribute('aria-hidden', 'true'); return s; };

function keys(field, cols, drop) {
  field.addEventListener('keydown', e => {
    if (e.key === 'Escape' && drop()) { e.preventDefault(); e.stopPropagation(); return; }
    const me = e.target.closest('button'), c = cols().findIndex(l => l.includes(me)), step = { ArrowUp: -1, ArrowDown: 1 }[e.key], side = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (c < 0 || (!step && !side)) return;
    const list = cols()[c], to = step ? list[list.indexOf(me) + step] : cols()[c + side]?.reduce((a, b) => (Math.abs(b.offsetTop - me.offsetTop) < Math.abs(a.offsetTop - me.offsetTop) ? b : a));
    e.preventDefault(); to?.focus();
  });
}
const plugIn = () => { tone(900, 0.03, { type: 'square', vol: 0.05 }); tone(1500, 0.05, { vol: 0.07, at: 0.05 }); };


function match(a, x) {
  const p = a.play, name = new Map([...p.left.map(l => ['0' + l.id, l.name]), ...p.right.map(r => ['1' + r.id, r.name])]), left = stir(p.left, l => l.length > 2 && l.every((y, i) => p.right[i] && p.pairs.some(q => q[0] === y.id && q[1] === p.right[i].id)), x.seed);
  let got = x.kept.got || [], sel = '', fx = null, drag = null, skip = false, missed = false;
  const svg = canvas(), btn = new Map(), move = mover(x.calm), need = k => F.rest(p, got, k.slice(1), +k[0]), ends = k => p.pairs.filter((q, i) => got.includes(i) && q[+k[0]] === k.slice(1)).map(q => name.get((k[0] === '0' ? '1' : '0') + q[k[0] === '0' ? 1 : 0]));
  const col = (side, list, title) => h('div', { class: 'fp-col c' + side, role: 'group', 'aria-label': title }, h('small', { 'aria-hidden': 'true' }, title), list.map(y => { const b = h('button', { type: 'button', class: 'fp-end' + (y.tint ? ' dye' : ''), style: { '--dye': hue(y) }, 'data-end': side + y.id, 'data-free': '', onclick: e => press(side + y.id, e) }, h('span', {}, y.name)); b.item = y; btn.set(side + y.id, b); return b; }));
  const field = h('div', { class: 'fp-field' }, col('0', left, 'From'), col('1', p.right, 'To'), svg), f = frame('match', p.label, field);

  function sync() {
    for (const [k, b] of btn) {
      const on = ends(k), full = !need(k) && on.length > 0; b.classList.toggle('on', sel === k); b.classList.toggle('ok', full); b.classList.toggle('aim', drag?.to === k); b.setAttribute('aria-pressed', String(sel === k));
      b.toggleAttribute('data-free', !full); b.setAttribute('aria-label', `${said(b.item)}: ${on.length ? 'connected to "' + on.join('", "') + '"' : sel === k ? 'in hand' : 'loose'}`);
    }
    field.classList.toggle('held', sel[0] === '0'); field.classList.toggle('want', sel[0] === '1');
    f.count.textContent = `Done: ${got.length} of ${p.pairs.length}`;
    f.now.textContent = got.length === p.pairs.length ? 'Everything\'s in place!' : !sel ? (got.length ? 'It\'s in! Take the next wire.' : 'Take a wire on the left.') : sel[0] === '1' ? `Into "${name.get(sel)}". Which wire?` : missed ? `"${name.get(sel)}" is still in hand. Try another spot.` : `"${name.get(sel)}" is in hand. Poke where it goes.`;
  }
  const box = b => [b.offsetLeft, b.offsetTop, b.offsetWidth, b.offsetHeight];
  const root = l => { const [x0, y, w, t] = box(btn.get('0' + l)); return [x0 + w - 3, y + t / 2]; };
  
  const hole = i => { const r = p.pairs[i][1], [x0, y, , t] = box(btn.get('1' + r)), all = p.pairs.map((q, n) => (q[1] === r ? n : -1)).filter(n => n >= 0); return [x0 + 1, y + t * (all.indexOf(i) + 1) / (all.length + 1)]; };
  function draw() {
    const W = field.clientWidth, H = field.clientHeight; if (!W) return;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); let out = '', top = '';
    const c1 = btn.get('1' + p.right[0].id).offsetLeft, curve = ([x0, y0], [x1, y1], sag = 0) => { const d = Math.max(14, (x1 - x0) * 0.5); return `M${n1(x0)} ${n1(y0)}C${n1(x0 + d)} ${n1(y0 + sag)} ${n1(x1 - d)} ${n1(y1 + sag)} ${n1(x1)} ${n1(y1)}`; };
    const plug = ([u, v]) => `<g transform="translate(${n1(u)} ${n1(v)})"><path class="fp-pin" d="M0-3.400H8M0 3.400H8"/><rect class="fp-plug" x="-13" y="-7.500" width="15" height="15" rx="3.500"/><path class="fp-rib" d="M-9-3.500V3.500M-5-3.500V3.500"/></g>`;
    for (const l of left) {
      const a0 = root(l.id), k = '0' + l.id, gap = c1 - a0[0];
      p.pairs.forEach((q, i) => { if (q[0] === l.id && got.includes(i) && fx?.pair !== i) { const b0 = hole(i); out += rope(curve(a0, [b0[0] - 12, b0[1]]), hue(l)) + plug(b0); } });
      if (!need(k) && fx?.end !== k) continue;
      const held = sel === k || fx?.end === k, tip = fx?.end === k ? fx.at : drag?.end === k ? drag.at : [a0[0] + gap * (held ? 0.62 : 0.4), a0[1] + (held ? -3 : 4)], one = rope(curve(a0, [tip[0] - 12, tip[1]], held ? 0 : 5), hue(l), held ? 'glow' : '') + plug(tip);
      if (held) top += one; else out += one;
    }
    svg.innerHTML = out + top;
  }
  const idle = k => { const a0 = root(k.slice(1)), gap = btn.get('1' + p.right[0].id).offsetLeft - a0[0]; return [a0[0] + gap * 0.62, a0[1] - 3]; };
  
  function fly(k, from, to, back, pair) {
    fx = { end: k, at: from, pair }; const go = (u, v, t) => { fx.at = [mix(u[0], v[0], t), mix(u[1], v[1], t)]; draw(); };
    const end = () => { fx = null; draw(); };
    move.run(back ? 420 : 190, t => (back ? (t < 0.35 ? go(from, to, ease(t / 0.35)) : go(to, back, ease((t - 0.35) / 0.65))) : go(from, to, ease(t))), end);
  }
  function tryIt(l, r, e, el, from) {
    const o = F.link(p, got, l, r), k = '0' + l, what = `${name.get(k)} → ${name.get('1' + r)}`, start = from || idle(k);
    if (o.old) return x.note(at(e, el), 'Already connected: ' + what + '.');
    if (!o.ok) { missed = true; const [u, v, , t] = box(btn.get('1' + r)); sync(); fly(k, start, [u - 2, v + t / 2], idle(k)); noise(0.06, { vol: 0.06, hp: 900, lp: 4000 }); return x.end(at(e, el, what)); }
    const i = o.got.at(-1); got = x.kept.got = o.got; missed = false; sel = need(k) ? k : ''; sync(); fly(k, start, hole(i), null, i); plugIn();
    x.tell(`${what}: connected. ${f.count.textContent}.`);
    if (o.done) return x.win(950);
    if (e && !e.detail) left.map(y => btn.get('0' + y.id)).find(b => need(b.dataset.end))?.focus();      
  }
  function press(k, e) {
    if (got.length === p.pairs.length) return; x.hush();
    const b = btn.get(k), cross = sel && sel[0] !== k[0];
    if (cross && (k[0] === '1' || need(k))) return k[0] === '1' ? tryIt(sel.slice(1), k.slice(1), e, b) : tryIt(k.slice(1), sel.slice(1), e, b);
    if (!need(k)) { const on = ends(k); return x.note(at(e, b), on.length ? `Already done here: ${name.get(k)} → ${on.join(', ')}.` : 'This contact is empty, nothing goes here.'); }
    missed = false; sel = sel === k ? '' : k; tone(sel ? 700 : 420, 0.04, { vol: 0.06 }); sync(); draw(); x.hear(f.now.textContent);
  }
  
  const spot = e => { const q = field.getBoundingClientRect(); return [e.clientX - q.left - field.clientLeft, e.clientY - q.top - field.clientTop]; };
  const under = ([u, v]) => { for (const r of p.right) { const [x0, y, w, t] = box(btn.get('1' + r.id)); if (u > x0 - 16 && u < x0 + w + 8 && v > y - 3 && v < y + t + 3) return '1' + r.id; } return ''; };
  
  let down = null;
  const halt = () => { down = null; if (!drag) return false; drag = null; sync(); draw(); return true; };
  field.addEventListener('pointerdown', e => { halt(); skip = false; const b = e.target.closest('.c0 .fp-end'); down = b && !e.button && need(b.dataset.end) ? { b, x: e.clientX, y: e.clientY, id: e.pointerId } : null; });
  field.addEventListener('pointermove', e => {
    if (!down || e.pointerId !== down.id) return;
    if (e.buttons === 0) return halt();
    if (!drag) { if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8) return; move.stop(); fx = null; x.hush(); missed = false; sel = down.b.dataset.end; drag = { end: sel, at: spot(e), to: '' }; try { down.b.setPointerCapture(e.pointerId); } catch {  } tone(700, 0.04, { vol: 0.06 }); }
    drag.at = spot(e); drag.to = under(drag.at); sync(); draw();
  });
  
  field.addEventListener('pointerup', e => {
    if (!down || e.pointerId !== down.id) return; const d = drag, p1 = spot(e), to = d && under(p1);
    if (halt()) skip = true; if (to) tryIt(d.end.slice(1), to.slice(1), { detail: 1, clientX: e.clientX, clientY: e.clientY }, btn.get(to), p1);
  });
  
  for (const ev of ['pointercancel', 'lostpointercapture']) field.addEventListener(ev, e => { if (down && e.pointerId === down.id && (ev === 'pointercancel' || e.target === down.b) && halt()) skip = true; });
  field.addEventListener('click', e => { if (skip) { skip = false; if (e.detail) { e.stopPropagation(); e.preventDefault(); } } }, true);
  keys(field, () => [left.map(y => btn.get('0' + y.id)), p.right.map(y => btn.get('1' + y.id))], () => { if (halt()) skip = true; if (!sel) return false; sel = ''; missed = false; x.hush(); sync(); draw(); return true; });
  const size = new ResizeObserver(draw); size.observe(field); for (const b of btn.values()) size.observe(b);
  x.stop(() => { move.stop(); size.disconnect(); }); sync(); return f.box;
}


function twist(a, x) {
  const p = a.play, pairOf = id => p.pairs.findIndex(q => q.includes(id)), wires = stir(p.wires, l => l.length > 3 && p.pairs.every(([u, v]) => Math.abs(l.findIndex(y => y.id === u) - l.findIndex(y => y.id === v)) === 1), x.seed);
  let got = x.kept.got || [], sel = '', fx = null, missed = false;
  const svg = canvas(), btn = new Map(wires.map(w => { const b = h('button', { type: 'button', class: 'fp-wire', 'data-wire': w.id, 'data-free': '', onclick: e => press(w.id, e) }, h('span', {}, w.name)); b.item = w; return [w.id, b]; }));
  const field = h('div', { class: 'fp-field' }, svg), f = frame('twist', p.label, field), move = mover(x.calm), name = id => btn.get(id).item.name, mate = id => { const i = pairOf(id); return got.includes(i) ? p.pairs[i].find(y => y !== id) : ''; };
  
  const order = () => [...wires.map(w => w.id).filter(id => !mate(id)), ...got.flatMap(i => p.pairs[i])];
  function lay() { const was = document.activeElement; for (const id of order()) field.append(btn.get(id)); field.append(svg); if (was !== document.activeElement && field.contains(was)) was.focus({ preventScroll: true }); }
  function sync() {
    for (const [id, b] of btn) { const m = mate(id); b.classList.toggle('on', sel === id); b.classList.toggle('ok', !!m); b.toggleAttribute('data-free', !m); b.setAttribute('aria-pressed', String(sel === id)); b.setAttribute('aria-label', `${said(b.item)}: ${m ? `paired with "${name(m)}"` : sel === id ? 'in hand' : 'loose'}`); }
    f.count.textContent = `Pairs twisted: ${got.length} of ${p.pairs.length}`;
    f.now.textContent = got.length === p.pairs.length ? 'The pairs are twisted, each one on its own.' : !sel ? (got.length ? 'It holds! Now the next pair.' : 'Pick two wires that should run together.') : missed ? `They came undone. "${name(sel)}" is still in hand.` : `"${name(sel)}" is in hand. Twist it with which one?`;
  }
  const mid = id => { const b = btn.get(id); return b.offsetTop + b.offsetHeight / 2 + (fx?.shift?.[id] || 0); };
  
  function coil(u, v, t) {
    const x0 = Math.max(...[u, v].map(id => btn.get(id).firstChild.offsetLeft + btn.get(id).firstChild.offsetWidth)), x1 = field.clientWidth + 8, a0 = mid(u), b0 = mid(v), c = (a0 + b0) / 2, s = a0 <= b0 ? 1 : -1, from = x0 + 14, turn = 25, amp = 7.5;
    const y = (q, own, sign) => { const k = Math.max(0, Math.min(1, (q - from) / 34)), g = k * k * (3 - 2 * k) * t; return mix(own, c - s * sign * amp * Math.cos((q - from - 34) / turn * Math.PI), g); };
    const part = (own, sign, l, r) => { const pts = []; for (let q = l; q < r; q += 3) pts.push([q, y(q, own, sign)]); pts.push([r, y(r, own, sign)]); return poly(pts); };
    const A = [a0, 1, hue(btn.get(u).item)], B = [b0, -1, hue(btn.get(v).item)]; let out = rope(part(a0, 1, left(u), from + 34), A[2]) + rope(part(b0, -1, left(v), from + 34), B[2]);
    for (let q = from + 34, n = 0; q < x1; q += turn, n++) for (const [own, sign, color] of n % 2 ? [A, B] : [B, A]) out += rope(part(own, sign, q - 0.6, Math.min(x1, q + turn + 0.6)), color, 'flat');
    return out;
  }
  const left = id => { const t = btn.get(id).firstChild; return t.offsetLeft + t.offsetWidth - 3; };
  function draw() {
    const W = field.clientWidth, H = field.clientHeight; if (!W) return; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); let out = '';
    const busy = fx?.pair || [];
    for (const { id } of wires) if (!mate(id) && !busy.includes(id)) { const y = mid(id), on = sel === id, q = (W - left(id)) / 4; out += rope(`M${n1(left(id))} ${n1(y)}c${n1(q)} ${on ? -9 : 5} ${n1(q)} ${on ? -9 : 5} ${n1(q * 2)} 0s${n1(q)} ${on ? 9 : -5} ${n1(q * 2 + 10)} 0`, hue(btn.get(id).item), on ? 'glow' : ''); }
    for (const i of got) if (!busy.includes(p.pairs[i][0])) out += coil(...p.pairs[i], 1);
    svg.innerHTML = out + (busy.length ? coil(...busy, fx.t) : '');
    if (fx?.shift) for (const [id, b] of btn) b.style.transform = fx.shift[id] ? `translateY(${n1(fx.shift[id])}px)` : '';
  }
  const calmDown = () => { fx = null; for (const b of btn.values()) b.style.transform = ''; draw(); };
  function press(id, e) {
    if (got.length === p.pairs.length) return; x.hush(); const b = btn.get(id);
    if (mate(id)) return x.note(at(e, b.firstChild), `Already twisted: ${name(id)} and ${name(mate(id))}.`);
    if (!sel || sel === id) { missed = false; sel = sel ? '' : id; tone(sel ? 700 : 420, 0.04, { vol: 0.06 }); sync(); draw(); return x.hear(f.now.textContent); }
    const two = [sel, id], what = `"${name(sel)}" and "${name(id)}"`, o = F.link(p, got, ...two);
    if (!o.ok) { missed = true; sync(); calmDown(); move.run(700, k => { fx = { pair: two, t: k < 0.45 ? ease(k / 0.45) * 0.85 : 0.85 * (1 - ease((k - 0.45) / 0.55)) }; draw(); }, calmDown); noise(0.18, { vol: 0.05, hp: 700, lp: 3000 }); return x.end(at(e, b.firstChild, what)); }      
    const was = Object.fromEntries([...btn].map(([k, y]) => [k, y.offsetTop])); got = x.kept.got = o.got; sel = ''; missed = false; calmDown(); lay(); sync();
    const far = Object.fromEntries([...btn].map(([k, y]) => [k, was[k] - y.offsetTop])); move.run(480, k => { const g = ease(Math.min(1, k * 1.5)); fx = { pair: two, t: ease(k), shift: Object.fromEntries(Object.entries(far).map(([q, v]) => [q, v * (1 - g)])) }; draw(); }, calmDown);
    [0, 1, 2, 3].forEach(i => tone(620 + i * 130, 0.03, { type: 'triangle', vol: 0.06, at: i * 0.05 })); x.tell(`${what}: twisted. ${f.count.textContent}.`);
    if (o.done) return x.win(1150);
    if (!e.detail) btn.get(order()[0]).focus();
  }
  keys(field, () => [order().map(id => btn.get(id))], () => { if (!sel) return false; sel = ''; missed = false; x.hush(); sync(); draw(); return true; });
  const size = new ResizeObserver(draw); size.observe(field); for (const b of btn.values()) size.observe(b);
  x.stop(() => { move.stop(); size.disconnect(); }); lay(); sync(); return f.box;
}


function trim(a, x) {
  const p = a.play, extra = p.file - p.chip, num = n => String(n).replace(/\B(?=(\d{3})+$)/g, ','), bytes = n => `${num(n)} ${plural(n, ['byte', 'bytes', 'bytes'])}`, more = '+' + num(extra);
  const size = h('dd', {}, bytes(p.file)), diff = h('dd', {}, bytes(extra)), no = x.kept.no ||= []; let over = false, timer = 0;
  const field = h('div', { class: 'fp-field', 'aria-hidden': 'true', 'data-free': '' }, h('div', { class: 'fp-chip' }, h('span', {}, 'chip')), h('div', { class: 'fp-tape' }, h('i', { class: 'head' }, 'start'), h('i', { class: 'mid' }, 'file'), h('i', { class: 'tail' }, more.length < 7 ? more : 'tail')), h('i', { class: 'fp-cut head' }, '✂'), h('i', { class: 'fp-cut tail' }, '✂'));
  const look = k => { if (!over) field.dataset.look = k; }, show = k => { clearTimeout(timer); field.dataset.cut = ''; void field.offsetWidth; field.dataset.cut = k; };
  const pick = h('div', { class: 'fp-picks', role: 'group', 'aria-label': 'Where to cut' }, [['head', '✂ Start', 'Cut the extra off the file\'s start'], ['tail', '✂ End', 'Cut the extra off the file\'s end'], ['none', 'Don\'t cut', 'Leave the file whole']].map(([k, t, full]) => h('button', { type: 'button', class: 'btn fp-pick' + (no.includes(k) ? ' no' : ''), 'data-cut': k, 'data-free': '', 'aria-label': full, style: { '--c': 'var(--lemon)' }, onclick: e => go(k, e), onpointerenter: () => look(k), onpointerleave: () => look(''), onfocus: () => look(k), onblur: () => look('') }, t)));
  const f = frame('trim', p.label, h('div', { class: 'fp-trimbox' }, h('dl', { class: 'fp-nums' }, h('div', {}, h('dt', {}, 'File'), size), h('div', {}, h('dt', {}, 'Chip'), h('dd', {}, bytes(p.chip))), h('div', { class: 'odd' }, h('dt', {}, 'Extra'), diff)), field, pick, h('small', { class: 'muted' }, 'The tail is drawn bigger than it is: at true scale you couldn\'t see it.')));
  f.now.textContent = 'The file is longer than the chip and sticks out. Where\'s the extra?'; f.count.hidden = true;
  function go(k, e) {
    if (over) return; x.hush(); const b = e.currentTarget, o = F.cut(p, k); if (k !== 'none') noise(0.09, { vol: 0.08, hp: 3000, lp: 9000 });
    show(k); if (!o.ok) { if (!no.includes(k)) no.push(k); b.classList.add('no'); timer = setTimeout(() => show(''), 1300); return x.end(at(e, b, k === 'none' ? 'The whole file' : 'Without its start')); }
    over = true; field.dataset.look = ''; f.box.classList.add('done'); b.classList.add('ok'); fill(size, bytes(o.left)); fill(diff, bytes(0)); f.now.textContent = `Cut. ${bytes(o.left)} left: exactly the size of the chip.`; plugIn(); x.tell(f.now.textContent); x.win(1300);
  }
  x.stop(() => clearTimeout(timer)); return f.box;
}

export const GAMES = { match, twist, trim };
