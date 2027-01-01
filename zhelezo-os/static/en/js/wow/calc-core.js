





export const MAX = 40, CALM = 0, WARM = 1, SULK = 2, HURT = 3;
const gcd = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a || 1n; };
const frac = (n, d = 1n) => { if (d === 0n) throw new Error('zero'); if (d < 0n) { n = -n; d = -d; } const g = gcd(n, d); return { n: n / g, d: d / g }; };
const num = s => { const [a, b = ''] = s.split(','); return frac(BigInt((a || '0') + b), 10n ** BigInt(b.length)); };


export const tidy = s => String(s).replace(/\s+/g, '').replace(/\./g, ',').replace(/[*x\u0445]/gi, '×').replace(/[/:]/g, '÷').replace(/[-–—]/g, '−');
export const clean = s => tidy(s).replace(/[^0-9,+−×÷()]/g, '');

export function evaluate(src) {
  const text = tidy(src).replace(/=$/, ''), t = text.match(/\d+,?\d*|,\d+|[+−×÷()]/g) || [];
  if (!text) return { error: 'empty' };
  if (/[^0-9,+−×÷()]/.test(text)) return { error: 'letters' };       
  if (t.join('') !== text) return { error: 'open' };
  let i = 0;
  const sum = () => { let a = mul(); while (t[i] === '+' || t[i] === '−') { const o = t[i++], b = mul(); a = o === '+' ? frac(a.n * b.d + b.n * a.d, a.d * b.d) : frac(a.n * b.d - b.n * a.d, a.d * b.d); } return a; };
  const mul = () => { let a = one(); while (t[i] === '×' || t[i] === '÷') { const o = t[i++], b = one(); a = o === '×' ? frac(a.n * b.n, a.d * b.d) : frac(a.n * b.d, a.d * b.n); } return a; };
  const one = () => {
    const x = t[i++];
    if (x === '−') { const a = one(); return frac(-a.n, a.d); }
    if (x === '+') return one();
    if (x === '(') { const a = sum(); if (t[i++] !== ')') throw new Error('open'); return a; }
    if (x === undefined || !/\d/.test(x)) throw new Error('open');
    return num(x);
  };
  try { const value = sum(); if (i < t.length) throw new Error('open'); return { value }; } catch (e) { return { error: e.message === 'zero' ? 'zero' : 'open' }; }
}

function sci(a, d, e) {
  const up = a * 10000n * (e < 0 ? 10n ** BigInt(-e) : 1n), down = d * (e > 0 ? 10n ** BigInt(e) : 1n); let m = (up * 2n + down) / (down * 2n); if (m >= 100000n) return sci(a, d, e + 1);
  const s = String(m), f = s.slice(1).replace(/0+$/, ''); return { text: `${s[0]}${f ? ',' + f : ''} × 10^${e < 0 ? '−' + -e : e}`, near: m * down !== up };
}

export function show({ n, d }) {
  const neg = n < 0n, a = neg ? -n : n, whole = a / d, sign = neg ? '−' : '', W = String(whole);
  const group = s => (s.length > 4 ? s.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : s);
  if (W.length > 15) return { ...sci(a, d, W.length - 1), text: sign + sci(a, d, W.length - 1).text, big: true };
  const room = Math.min(12, 16 - W.length); let rest = a % d, out = '';
  for (let k = 0; k < room && rest; k++) { rest *= 10n; out += rest / d; rest %= d; }
  if (!rest) return { text: sign + group(W) + (out ? ',' + out : ''), near: false };
  const scaled = (a * 10n ** BigInt(room) * 2n + d) / (d * 2n), s = String(scaled).padStart(room + 1, '0'), f = s.slice(-room).replace(/0+$/, '');
  if (!whole && scaled < 10000n) { let e = 0, x = a; while (x < d) { x *= 10n; e--; } const r = sci(a, d, e); return { text: sign + r.text, near: r.near }; }
  return { text: sign + group(s.slice(0, -room)) + (f ? ',' + f : ''), near: true };
}

export function taste(src) {
  const s = clean(src), nums = s.match(/\d+,?\d*/g) || [], ops = s.replace(/^−/, '').match(/[+−×÷]/g) || [];
  if (ops.length === 1 && nums.length === 2 && ((nums.every(x => /^\d$/.test(x)) && '+−'.includes(ops[0])) || ('×÷'.includes(ops[0]) && nums[1] === '1') || ('+−'.includes(ops[0]) && nums[1] === '0'))) return 'easy';
  if (/[×÷]/.test(s) && nums.filter(x => x.replace(',', '').length > 1).length > 1 || nums.some(x => x.includes(',')) && ops.length) return 'worthy';
  return '';
}


export const noOf = kind => (kind >= 90 ? 0 : kind >= 80 ? 3 : kind >= 65 ? 6 : kind >= 30 ? 8 : 9);
export const warmth = kind => (kind >= 80 ? 'sweet' : kind < 30 ? 'cold' : '');

export function createBag(rnd = Math.random) {
  let bag = [], of = -1;
  return no => {
    if (!bag.length || of !== no) { of = no; bag = Array.from({ length: 10 }, (_, i) => i >= no); for (let i = 9; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } }
    return bag.pop();
  };
}

export const needOf = kind => (kind >= 80 ? 1 : kind >= 65 ? 2 : kind >= 45 ? 3 : kind >= 30 ? 4 : kind >= 15 ? 6 : 8);
export const COAX = ['please', 'thanks', 'sorry', 'cute'];

export const WORDS = ['WON\'T', 'HMPH!', 'BAKA!', 'NOT TELLING', 'GO AWAY', 'BUSY'];

export const fresh = () => ({ g: SULK, n: 0, hurts: 0, last: '', shy: false });
export const load = v => { const s = fresh(); if (!v || typeof v !== 'object') return s; if ([0, 1, 2, 3].includes(v.g)) s.g = v.g; if (Number.isInteger(v.n) && v.n >= 0 && v.n < 4) s.n = v.n; if (Number.isInteger(v.hurts) && v.hurts >= 0) s.hurts = Math.min(999, v.hurts); s.shy = v.shy === true; return s; };
export const save = s => ({ g: s.g, n: s.n, hurts: s.hurts, shy: s.shy });



export function createTan(s = fresh(), { now = () => Date.now(), rnd = Math.random } = {}) {
  const told = new Set(), refused = new Map(), draw = createBag(rnd);
  let pending = '', cur = null, answerAt = -1e9, thanked = true, hits = [], zeros = 0, word = -1;
  const hurt = why => { s.g = Math.min(HURT, s.g + 1); s.hurts++; s.last = why; }, ease = () => { s.g = Math.max(CALM, s.g - 1); };
  const mild = ctx => ctx.work || ctx.cool || ctx.old, text = v => (v.near ? '≈ ' : '') + v.text, plain = a => !/≈|\^/.test(a);
  function equals(src, ctx = {}) {
    const e = tidy(src).replace(/=$/, ''), t = now(), kind = ctx.kind ?? 50, w = warmth(kind); hits = [...hits.filter(x => t - x < 1500), t]; const r = evaluate(e);
    if (r.error && r.error !== 'zero') return { screen: '…', say: [r.error] };
    if (r.error) {
      zeros++; if (zeros < 3 && !mild(ctx)) hurt(e); pending = ''; cur = null; thanked = true;
      return { screen: 'NOPE', word: 'no', tape: [e, 'no'], smoke: zeros < 3, say: [/^0+÷0+$/.test(e) ? 'nothing' : zeros === 1 ? 'zero1' : zeros === 2 ? 'zero2' : 'zero3'], face: 'hurt' };
    }
    const a = text(show(r.value)), was = told.has(e), task = taste(e), begged = pending === e, bare = !/[+−×÷]/.test(e.replace(/^−/, ''));
    
    if (!was && !bare && e !== '0,1+0,2' && (noOf(kind) >= (refused.get(e) ?? 99) || !draw(noOf(kind)))) {
      refused.set(e, Math.min(refused.get(e) ?? 99, noOf(kind)));
      word = (word + 1 + Math.floor(rnd() * (WORDS.length - 1))) % WORDS.length; pending = e; cur = { e, a, no: true, heat: 0, said: [] }; thanked = false;
      return { screen: WORDS[word], word: 'wont', tape: [e, 'wont'], beg: true, say: [e === '2+2' && !begged ? 'two' : w === 'sweet' ? 'refuseSweet' : w === 'cold' && rnd() < 0.6 ? 'refuseCold' : ctx.work && rnd() < 0.35 ? 'refuseWork' : 'refuse'], face: w === 'sweet' ? 'shy' : ['sulk', 'away', 'sulk', 'hurt'][Math.floor(rnd() * 4)] };
    }
    pending = ''; told.add(e); let say;
    const own = { '1+1': 'one', '0,1+0,2': 'tenth', '10÷3×3': 'third', '1÷3': 'threes', '64+1': 'tabs', 1971: 'y1971', 9000: 'p9000', 220: 'volt', 9: 'price', 42: 'place' }[e];
    if (was) { say = 'again'; if (hits.length >= 3) { if (!mild(ctx)) hurt(e); hits = []; say = 'hammer'; } }
    else if (own) { say = own; if (own === 'tenth' || own === 'y1971') ease(); } else if (bare) say = 'bare';
    else if (w && (noOf(kind) === 0 || rnd() < 0.6)) say = w; else if (begged) say = 'begged'; else say = ctx.old ? 'old' : ctx.cool ? 'cool' : ctx.work ? 'work' : task === 'easy' ? 'easy' : 'right';
    if (!was && !mild(ctx)) { if (begged) s.g = Math.min(s.g, WARM); else if (task === 'easy') hurt(e); else if (task === 'worthy') ease(); }
    if (!thanked && !cur?.no && !was && !mild(ctx) && ++s.n >= 4) { s.n = 0; hurt('no thank-you'); }
    cur = { e, a }; answerAt = t; thanked = false; s.shy = true;
    return { screen: a, value: a, plain: plain(a), tape: [e, a], say: [say, { a }], face: say === 'hammer' ? 'hurt' : was ? 'sulk' : 'shy', tenth: say === 'tenth' };
  }
  return { s, equals,
    
    coax(w, ctx = {}) {
      const c = cur, sorry = w === 'sorry'; if (sorry) { s.g = Math.min(s.g, WARM); s.hurts = 0; s.n = 0; s.last = ''; s.shy = false; }
      if (!c?.no) { if (w !== 'thanks') return { say: [w === 'cute' ? 'cute' : sorry ? 'sorry' : 'pleaseWhat'], face: w === 'cute' ? 'shy' : 'ok' }; if (!c) return { say: ['noThanks'], face: 'shy' }; if (thanked) return { say: ['enough'], face: 'shy' }; thanked = true; s.n = 0; s.shy = false; ease(); return { say: ['thanks'], face: 'shy' }; }
      const need = needOf(ctx.kind ?? 50), again = c.said.includes(w); c.said = [...c.said.filter(x => x !== w), w].slice(-2);
      if (again) { c.heat = Math.max(0, c.heat - 1); return { say: ['coaxAgain'], face: 'sulk' }; }
      if (++c.heat < need) return { say: [need > 4 && c.heat < need / 2 ? 'coaxCold' : 'coax_' + w], face: c.heat < need / 2 ? 'away' : 'shy' };
      const { e, a } = c; cur = { e, a }; thanked = true; s.n = 0; s.shy = false; pending = ''; told.add(e); refused.delete(e); ease();
      return { screen: a, value: a, plain: plain(a), tape: [e, a], say: ['confess', { a }], face: 'shy' };
    },
    memory: () => ({ say: s.hurts ? ['memory', { n: s.hurts, last: s.last || '…', k: s.n }] : ['clear'], face: s.hurts ? 'sulk' : 'ok' }),
    wipe() { const soon = cur && !cur.no && now() - answerAt < 1000; if (soon) hurt(cur.e); cur = null; pending = ''; thanked = true; return soon ? { say: ['erased'], face: 'hurt' } : null; },
    begging: src => pending !== '' && pending === clean(src) };
}
