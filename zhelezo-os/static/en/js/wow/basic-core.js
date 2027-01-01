









export const LIM = Object.freeze({ src: 6000, lines: 200, line: 160, str: 255, cells: 5000, names: 200, calls: 200, budget: 20000 });
export const SCREEN = Object.freeze({ w: 192, h: 160 });



const WORDS = `LET \u041f\u0423\u0421\u0422\u042c|PRINT \u041f\u0415\u0427\u0410\u0422\u042c|CLS \u0427\u0418\u0421\u0422\u041e|IF \u0415\u0421\u041b\u0418|THEN \u0422\u041e|ELSE \u0418\u041d\u0410\u0427\u0415|ENDIF \u0412\u0421\u0415|FOR \u0414\u041b\u042f|TO \u0414\u041e|STEP \u0428\u0410\u0413|NEXT \u0414\u0410\u041b\u042c\u0428\u0415|WHILE \u041f\u041e\u041a\u0410|WEND \u041f\u041e\u0412\u0422\u041e\u0420
|GOTO \u0418\u0414\u0418|GOSUB \u0417\u041e\u0412\u0418|RETURN \u041d\u0410\u0417\u0410\u0414|END \u041a\u041e\u041d\u0415\u0426|DIM \u041c\u0410\u0421\u0421\u0418\u0412|COLOR \u0426\u0412\u0415\u0422|RECT \u0411\u041b\u041e\u041a|CIRCLE \u041a\u0420\u0423\u0413|LINE \u041b\u0418\u041d\u0418\u042f|TEXT \u0422\u0415\u041a\u0421\u0422|SPRITE \u0421\u041f\u0420\u0410\u0419\u0422|BEEP \u041f\u0418\u0421\u041a|FRAME \u041a\u0410\u0414\u0420
|REM \u0417\u0410\u041c|AND \u0418|OR \u0418\u041b\u0418|NOT \u041d\u0415|MOD \u041e\u0421\u0422`;
const FUNCS = `KEY \u041a\u041d\u041e\u041f\u041a\u0410|PRESS \u041d\u0410\u0416\u0410\u0422\u0410|RND \u0421\u041b\u0423\u0427|INT \u0426\u0415\u041b|ABS \u041c\u041e\u0414\u0423\u041b\u042c|SGN \u0417\u041d\u0410\u041a|SIN \u0421\u0418\u041d|COS \u041a\u041e\u0421|SQR \u041a\u041e\u0420\u0415\u041d\u042c|MIN \u041c\u0418\u041d|MAX \u041c\u0410\u041a\u0421|LEN \u0414\u041b\u0418\u041d\u0410|MID \u041a\u0423\u0421\u041e\u041a|STR \u0421\u0422\u0420\u041e\u041a\u0410|VAL \u0427\u0418\u0421\u041b\u041e|TIME \u0412\u0420\u0415\u041c\u042f`;
const KEYS = `left \u0412\u041b\u0415\u0412\u041e \u041b\u0415\u0412\u041e LEFT|right \u0412\u041f\u0420\u0410\u0412\u041e \u041f\u0420\u0410\u0412\u041e RIGHT|up \u0412\u0412\u0415\u0420\u0425 \u0412\u0415\u0420\u0425 UP|down \u0412\u041d\u0418\u0417 \u041d\u0418\u0417 DOWN|A|B`;
const SCORE = 'SCORE \u041e\u0427\u041a\u0418 \u0421\u0427\u0415\u0422'.split(' ');

const TWINS = { \u0410: 'A', \u0412: 'B', \u0415: 'E', \u041a: 'K', \u041c: 'M', \u041d: 'H', \u041e: 'O', \u0420: 'P', \u0421: 'C', \u0422: 'T', \u0425: 'X', \u0423: 'Y' };
const upper = s => s.toUpperCase().replace(/\u0401/g, '\u0415');
const twin = s => (/^[ABEKMHOPCTXY\u0410\u0412\u0415\u041a\u041c\u041d\u041e\u0420\u0421\u0422\u0425\u04230-9_$]+$/.test(s) ? s.replace(/[\u0410-\u042f]/g, c => TWINS[c]) : s);
function dict(text) {
  const exact = new Map(), loose = new Map();
  for (const row of text.replace(/\s*\n\s*/g, '').split('|')) { const [id, ...more] = row.split(' '); for (const w of [id, ...more]) { const u = upper(w); exact.set(u, id); if (!loose.has(twin(u))) loose.set(twin(u), id); } }
  return { get: w => exact.get(w) || loose.get(twin(w)), list: [...exact.keys()] };
}
const KW = dict(WORDS), FN = dict(FUNCS), KEYNAME = dict(KEYS);
export { upper, dict };
export const KEY_WORDS = KW.list, FN_WORDS = FN.list;

export class BasicError extends Error { constructor(text, line = 0) { super(text); this.line = line; } }
const oops = text => { throw new BasicError(text); };



const ID = /[A-Za-z\u0410-\u042f\u0430-\u044f\u0401\u0451_][A-Za-z\u0410-\u042f\u0430-\u044f\u0401\u04510-9_]*\$?/y, NUM = /\d+(?:\.\d+)?|\.\d+/y, OP = /<>|<=|>=|==|!=|=<|=>|[-+*/\\^=<>(),;:?–—−×÷]/y;
const OPS = { '==': '=', '!=': '<>', '=<': '<=', '=>': '>=', '–': '-', '—': '-', '−': '-', '×': '*', '÷': '/' };
const CLOSE = { '"': '"“”', '“': '”"“', '”': '”"“', '„': '“”"', '"': '"' };            
export function lexLine(text) {
  const out = [], put = (t, v, a, b) => { out.push({ t, v, a, b }); return b; };
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (c === ' ' || c === '\t' || c === '\u00a0') { i++; continue; }
    if (c === "'" || c === '’') { i = put('com', '', i, text.length); continue; }
    if (CLOSE[c]) {
      let j = i + 1;
      while (j < text.length && !CLOSE[c].includes(text[j])) j++;
      i = j < text.length ? put('str', text.slice(i + 1, j), i, j + 1) : put('bad', 'quote', i, text.length);
      continue;
    }
    ID.lastIndex = NUM.lastIndex = OP.lastIndex = i;
    let m = NUM.exec(text);
    if (m) { i = put('num', +m[0], i, i + m[0].length); continue; }
    m = ID.exec(text);
    if (m) {
      const raw = upper(m[0]), bare = raw.replace(/\$$/, ''), kw = KW.get(raw), fn = FN.get(bare);
      if (kw === 'REM') { i = put('com', '', i, text.length); continue; }
      i = kw ? put('kw', kw, i, i + m[0].length) : fn ? put('fn', fn, i, i + m[0].length) : put('id', SCORE.includes(raw) || SCORE.some(s => twin(s) === twin(raw)) ? 'SCORE' : twin(raw), i, i + m[0].length);
      continue;
    }
    m = OP.exec(text);
    i = m ? put('op', OPS[m[0]] || m[0], i, i + m[0].length) : put('bad', c, i, i + 1);
  }
  return out;
}


const SOUND = { \u0410: 'A', \u0411: 'B', \u0412: 'V', \u0413: 'G', \u0414: 'D', \u0415: 'E', \u0417: 'Z', \u0418: 'I', \u041a: 'C', \u041b: 'L', \u041c: 'M', \u041d: 'N', \u041e: 'O', \u041f: 'P', \u0420: 'R', \u0421: 'S', \u0422: 'T', \u0423: 'U', \u0424: 'F', \u0425: 'X', \u0419: 'Y', \u042b: 'Y', \u042d: 'E' };
const near = (word, list) => nearest(word, list) || nearest([...word].map(c => SOUND[c] || c).join(''), list);
function nearest(word, list) {
  let best = null, score = word.length < 4 ? 1.5 : 2.5;
  for (const w of list) {
    if (Math.abs(w.length - word.length) > 2) continue;
    let row = Array.from({ length: w.length + 1 }, (_, i) => i);
    for (let i = 1; i <= word.length; i++) {
      const next = [i];
      for (let j = 1; j <= w.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (word[i - 1] === w[j - 1] ? 0 : 1));
      row = next;
    }
    if (row[w.length] < score) { score = row[w.length]; best = w; }
  }
  return best;
}


const show = v => (typeof v === 'string' ? v : String(Math.abs(v) < 1e15 ? +v.toFixed(6) : v));
const needNum = (v, what) => (typeof v === 'number' ? v : oops(`${what}: expected a number, got the text "${v.slice(0, 20)}"`));
const needStr = (v, what) => (typeof v === 'string' ? v : oops(`${what}: expected text in quotes, got the number ${show(v)}`));
const fin = v => (Number.isFinite(v) ? v : oops('That number got so big it fell out of memory'));
const str = s => (s.length <= LIM.str ? s : oops(`String over ${LIM.str} characters. That won't fit on a cartridge`));
const truth = v => (typeof v === 'number' ? v !== 0 : v !== '');
const bool = b => (b ? 1 : 0);
function compare(op, a, b) {
  if (typeof a !== typeof b) return op === '=' ? 0 : op === '<>' ? 1 : oops('Can\'t compare a number with text by size');
  return bool(op === '=' ? a === b : op === '<>' ? a !== b : op === '<' ? a < b : op === '>' ? a > b : op === '<=' ? a <= b : a >= b);
}
const MATH = {
  '-': (a, b) => a - b, '*': (a, b) => a * b,
  '/': (a, b) => (b ? a / b : oops('Division by zero. Even Palych can\'t fix that')),
  '\\': (a, b) => (b ? Math.trunc(a / b) : oops('Division by zero. Even Palych can\'t fix that')),
  MOD: (a, b) => (b ? a - b * Math.floor(a / b) : oops('Can\'t take the remainder of a division by zero')),
  '^': (a, b) => { const v = a ** b; return Number.isNaN(v) ? oops('Can\'t raise a negative number to that power') : v; },
};
const keyOf = (v, what) => KEYNAME.get(upper(needStr(v, what))) || oops(`No key "${v.slice(0, 20)}". There's left, right, up, down, A and B`);

const CALL = {
  KEY: [0, 1, (vm, [k]) => bool(k === undefined ? vm.io.any() : vm.io.key(keyOf(k, 'KEY')))],
  PRESS: [1, 1, (vm, [k]) => bool(vm.io.press(keyOf(k, 'PRESS')))],
  RND: [0, 2, (vm, [a, b]) => {
    const r = vm.random();
    if (a === undefined) return r;
    needNum(a, 'RND');
    if (b === undefined) return a >= 1 ? Math.floor(r * a) : r;
    const lo = Math.ceil(Math.min(a, needNum(b, 'RND'))), hi = Math.floor(Math.max(a, b));
    return lo + Math.floor(r * Math.max(1, hi - lo + 1));
  }],
  INT: [1, 1, (vm, [a]) => Math.floor(needNum(a, 'INT'))],
  ABS: [1, 1, (vm, [a]) => Math.abs(needNum(a, 'ABS'))],
  SGN: [1, 1, (vm, [a]) => Math.sign(needNum(a, 'SGN'))],
  SIN: [1, 1, (vm, [a]) => Math.sin(needNum(a, 'SIN'))],
  COS: [1, 1, (vm, [a]) => Math.cos(needNum(a, 'COS'))],
  SQR: [1, 1, (vm, [a]) => (needNum(a, 'SQR') >= 0 ? Math.sqrt(a) : oops('Square root of a negative number. We don\'t stock imaginary parts'))],
  MIN: [2, 8, (vm, a) => Math.min(...a.map(x => needNum(x, 'MIN')))],
  MAX: [2, 8, (vm, a) => Math.max(...a.map(x => needNum(x, 'MAX')))],
  LEN: [1, 1, (vm, [a]) => needStr(a, 'LEN').length],
  MID: [2, 3, (vm, [s, from, n]) => { const at = Math.max(0, Math.floor(needNum(from, 'MID')) - 1); return needStr(s, 'MID').slice(at, n === undefined ? undefined : at + Math.max(0, Math.floor(needNum(n, 'MID')))); }],
  STR: [1, 1, (vm, [a]) => show(a)],
  VAL: [1, 1, (vm, [a]) => { const v = typeof a === 'number' ? a : parseFloat(a); return Number.isFinite(v) ? v : 0; }],
  TIME: [0, 0, vm => vm.time],
};



export function compile(src) {
  let line = 0;
  try {
    src = String(src).replace(/\r\n?/g, '\n');
    if (src.length > LIM.src) oops(`Program is over ${LIM.src} characters`);
    const lines = src.split('\n');
    if (lines.length > LIM.lines) oops(`Program has more than ${LIM.lines} lines`);

    const code = [], blocks = [], labels = new Map(), jumps = [], slots = new Map([['SCORE', 0]]), arrays = new Map();
    const given = new Map([['SCORE', 1]]), reads = [], uses = [];
    let toks, p, end, cost, loops = 0;

    
    const peek = () => toks[p], is = (t, v) => { const k = toks[p]; return !!k && k.t === t && (v === undefined || k.v === v); };
    const eat = (t, v) => (is(t, v) ? toks[p++] : null);
    const word = k => (k ? `"${lines[line - 1].slice(k.a, k.b).slice(0, 24)}"` : 'end of line');
    const need = (v, why) => eat('op', v) || oops(`${why}: expected "${v}", got ${word(peek())}`);
    const atEnd = () => p >= toks.length || is('op', ':') || is('kw', 'ELSE');
    const emit = run => { const op = { run, line, cost: cost + 1 }; code.push(op); cost = 0; return op; };
    const slot = name => { if (!slots.has(name)) { if (slots.size >= LIM.names) oops(`More than ${LIM.names} variables`); slots.set(name, slots.size); } return slots.get(name); };
    const arr = name => { if (!arrays.has(name)) arrays.set(name, arrays.size); return arrays.get(name); };

    
    function args(name) {
      const out = [];
      if (!eat('op', '(')) return out;
      if (eat('op', ')')) return out;
      do out.push(expr()); while (eat('op', ','));
      need(')', `Unclosed parenthesis after ${name}`);
      return out;
    }
    function cell(name, list) {              
      if (!list.length || list.length > 2) oops(`Array "${name}" takes one or two indexes in parentheses`);
      const at = arr(name);
      uses.push({ name, line });
      return vm => {
        const A = vm.arrays[at];
        if (!A) oops(`Array "${name}" doesn't exist yet: DIM ${name}(…) has to run first`);
        if (A.size.length !== list.length) oops(`Number of indexes array "${name}" takes: ${A.size.length}`);
        let n = 0;
        list.forEach((f, k) => {
          const i = Math.floor(needNum(f(vm), `Index in "${name}"`));
          if (i < 0 || i >= A.size[k]) oops(`Array "${name}" has no index ${i}: it goes from 0 to ${A.size[k] - 1}`);
          n = n * A.size[k] + i;
        });
        vm.at = n;
        return A.v;
      };
    }
    function atom() {
      cost++;
      const k = peek();
      if (!k) oops('Line cut off mid-word: expected a number, text or a name');
      if (k.t === 'num') { p++; const v = k.v; return () => v; }
      if (k.t === 'str') { p++; const v = str(k.v); return () => v; }
      if (k.t === 'bad') oops(k.v === 'quote' ? 'Quote opened but never closed' : `I don't understand the symbol ${word(k)}`);
      if (eat('op', '(')) { const f = expr(); need(')', 'Unclosed parenthesis'); return f; }
      if (eat('op', '-')) { const f = power(); return vm => -needNum(f(vm), 'Minus'); }
      if (eat('op', '+')) return power();
      if (k.t === 'fn') {
        p++;
        const [min, max, run] = CALL[k.v], list = args(k.v);
        if (list.length < min || list.length > max) oops(`${k.v}: needs ${min === max ? min : `${min} to ${max}`} value(s) in parentheses, got ${list.length}`);
        return vm => { const v = run(vm, list.map(f => f(vm))); return typeof v === 'number' ? fin(v) : v; };
      }
      if (k.t === 'id') {
        p++;
        const name = k.v;
        if (is('op', '(')) { const c = cell(name, args(name)); return vm => c(vm)[vm.at]; }
        const s = slot(name);
        if (!given.has(name)) reads.push({ name, line, shown: word(k) });
        return vm => vm.vars[s];
      }
      return oops(`Expected a number, text or a name here, got ${word(k)}`);
    }
    function power() {
      const a = atom();
      if (!eat('op', '^')) return a;
      const b = power();
      return vm => fin(MATH['^'](needNum(a(vm), '^'), needNum(b(vm), '^')));
    }
    
    function chain(next, names) {
      let a = next();
      for (;;) {
        const k = peek(), name = k && (k.t === 'op' || k.t === 'kw') && names.includes(k.v) ? k.v : null;
        if (!name) return a;
        p++; cost++;
        const x = a, y = next();
        if (name === '+') a = vm => { const u = x(vm), v = y(vm); return typeof u === 'number' && typeof v === 'number' ? fin(u + v) : str(show(u) + show(v)); };
        else if (name === 'AND') a = vm => bool(truth(x(vm)) && truth(y(vm)));
        else if (name === 'OR') a = vm => bool(truth(x(vm)) || truth(y(vm)));
        else if (MATH[name]) { const f = MATH[name]; a = vm => fin(f(needNum(x(vm), `"${name}"`), needNum(y(vm), `"${name}"`))); }
        else a = vm => compare(name, x(vm), y(vm));
      }
    }
    const mul = () => chain(power, ['*', '/', '\\', 'MOD']);
    const sum = () => chain(mul, ['+', '-']);
    const cmp = () => chain(sum, ['=', '<>', '<', '>', '<=', '>=']);
    const not = () => { if (!eat('kw', 'NOT')) return cmp(); cost++; const f = not(); return vm => bool(!truth(f(vm))); };
    const and = () => chain(not, ['AND']);
    const expr = () => chain(and, ['OR']);

    
    function list(name, min, max) {
      const out = [];
      if (!atEnd()) do out.push(expr()); while (eat('op', ','));
      if (out.length < min || out.length > max) oops(`${name}: needs ${min === max ? min : `${min} to ${max}`} value(s), got ${out.length}. Check the cheat sheet`);
      return out;
    }
    const numbers = (name, fs, vm) => fs.map(f => needNum(f(vm), name));
    const draw = (name, min, max, price, run) => { const fs = list(name, min, max); emit(vm => { vm.left -= price + (run(vm, numbers(name, fs, vm)) || 0); }); };
    const jump = (why) => {
      const k = peek();
      if (!k || !(k.t === 'num' || k.t === 'id')) oops(`${why}: go where? Need a label, got ${word(k)}`);
      p++;
      const to = { pc: 0 };
      jumps.push({ name: String(k.v), shown: word(k), line, to });
      return to;
    };
    const top = (type, closing, opening) => {
      const b = blocks.at(-1);
      if (!b || b.type !== type) oops(b && b.type !== type ? `${closing} is out of place: close the ${b.type} from line ${b.line} first` : `There's a ${closing} but no ${opening} before it`);
      if (b.single !== single) oops(`${closing}: the ${type} on line ${b.line} is on the other side of THEN. Split it over several lines`);
      return b;
    };
    let single = 0;                

    function branch() {            
      const f = expr();
      if (!eat('kw', 'THEN') && !is('kw', 'GOTO')) oops(`Need THEN after the condition, got ${word(peek())}`);
      return f;
    }
    const unless = (f, to) => emit(vm => { if (!truth(f(vm))) vm.pc = to.pc; });
    const go = to => emit(vm => { vm.pc = to.pc; });

    function statement() {
      const k = toks[p++];
      cost = 0;
      if (k.t === 'op' && k.v === '?') return print();
      if (k.t === 'id') return assign(k);
      if (k.t === 'num') oops(`Number ${word(k)} in mid-line. A label only goes at the very start`);
      if (k.t === 'fn') oops(is('op', '=') ? `${word(k)} is a reserved word. Pick another variable name` : `${word(k)} is a function, it only calculates. Need a command: PRINT, LET…`);
      if (k.t === 'bad') oops(k.v === 'quote' ? 'Quote opened but never closed' : `I don't understand the symbol ${word(k)}`);
      if (k.t !== 'kw') oops(`A line can't start with ${word(k)}`);
      if (is('op', '=') && k.v !== 'LET') oops(`${word(k)} is a reserved word. Pick another variable name`);
      switch (k.v) {
        case 'LET': { const n = eat('id'); return n ? assign(n) : oops(`LET: need a variable name, got ${word(peek())}`); }
        case 'PRINT': return print();
        case 'CLS': { const fs = list('CLS', 0, 1); return emit(vm => { vm.left -= 40 + (vm.io.cls(numbers('CLS', fs, vm)[0] ?? 1) || 0); }); }
        case 'COLOR': { const [f] = list('COLOR', 1, 1); return emit(vm => vm.io.color(needNum(f(vm), 'COLOR'))); }
        case 'RECT': return draw('RECT', 4, 5, 8, (vm, a) => vm.io.rect(...a));
        case 'CIRCLE': return draw('CIRCLE', 3, 4, 12, (vm, a) => vm.io.circle(...a));
        case 'LINE': return draw('LINE', 4, 5, 10, (vm, a) => vm.io.line(...a));
        case 'TEXT': {
          const [x, y, s, ...more] = list('TEXT', 3, 5);
          return emit(vm => { vm.left -= 20 + (vm.io.text(needNum(x(vm), 'TEXT'), needNum(y(vm), 'TEXT'), show(s(vm)), ...numbers('TEXT', more, vm)) || 0); });
        }
        case 'SPRITE': {
          const [what, x, y, k2] = list('SPRITE', 3, 4);
          return emit(vm => { const w = what(vm), price = vm.io.sprite(w, needNum(x(vm), 'SPRITE'), needNum(y(vm), 'SPRITE'), k2 ? needNum(k2(vm), 'SPRITE') : 1); vm.left -= 14 + (+price || 0); if (!price) oops(`No sprite "${show(w).slice(0, 20)}". The list is in the cheat sheet`); });
        }
        case 'BEEP': { const [f, ms] = list('BEEP', 1, 2); return emit(vm => { vm.left -= 20; const hz = needNum(f(vm), 'BEEP'), t = ms ? needNum(ms(vm), 'BEEP') : 100; if (vm.air >= 1) { vm.air--; vm.io.beep(Math.max(30, Math.min(8000, hz)), Math.max(10, Math.min(2000, t)) / 1000); } }); }
        case 'FRAME': { const [f] = list('FRAME', 0, 1); return emit(vm => { vm.wait = f ? Math.max(0, Math.min(600, Math.floor(needNum(f(vm), 'FRAME')) - 1)) : 0; vm.stop = true; vm.busy = 0; vm.io.show(); }); }
        case 'DIM': return dim();
        case 'GOTO': return go(jump('GOTO'));
        case 'GOSUB': { const to = jump('GOSUB'); return emit(vm => { if (vm.calls.length >= LIM.calls) oops(`GOSUB called itself ${LIM.calls} times and never came back. Forgot a RETURN?`); vm.calls.push(vm.pc); vm.pc = to.pc; }); }
        case 'RETURN': return emit(vm => { if (!vm.calls.length) oops('RETURN with nowhere to return to: there was no GOSUB. Missing END before the subroutine?'); vm.pc = vm.calls.pop(); });
        case 'IF': return ifs();
        case 'ELSE': return elses();
        case 'END': if (eat('kw', 'IF')) return endif(); return emit(vm => { vm.done = true; });
        case 'ENDIF': return endif();
        case 'FOR': return fors();
        case 'NEXT': return next();
        case 'WHILE': { const b = { type: 'WHILE', line, single, start: code.length, out: { pc: 0 } }; unless(expr(), b.out); blocks.push(b); return null; }
        case 'WEND': { const b = top('WHILE', 'WEND', 'WHILE'); blocks.pop(); go({ pc: b.start }); b.out.pc = code.length; return null; }
        default: return oops(`${word(k)} can't start a command`);
      }
    }
    function assign(k) {
      const name = k.v;
      if (is('op', '(')) {
        const c = cell(name, args(name));
        need('=', `Cell "${name}" has nothing assigned`);
        const f = expr();
        return emit(vm => { const v = f(vm), a = c(vm); a[vm.at] = v; });
      }
      if (!is('op', '=')) {
        const hint = near(upper(lines[line - 1].slice(k.a, k.b)), KW.list);
        oops(`Unknown command ${word(k)}.${hint ? ` Did you mean ${hint}?` : ' If it\'s a variable, it needs "="'}`);
      }
      p++;
      const s = slot(name), f = expr();
      given.set(name, line);
      return emit(vm => { vm.vars[s] = f(vm); });
    }
    function print() {
      const parts = [];
      let more = false;
      while (!atEnd()) {
        if (eat('op', ';')) { more = true; continue; }
        if (eat('op', ',')) { more = true; parts.push(() => ' '); continue; }
        if (parts.length && !more) oops(`PRINT: need ";" between pieces, got ${word(peek())}`);
        parts.push(expr()); more = false;
      }
      return emit(vm => { let s = ''; for (const f of parts) s = str(s + show(f(vm))); vm.left -= 20; if (vm.io.print(s, !more)) vm.left -= LIM.budget / 2; });       
    }
    function dim() {
      do {
        const k = eat('id') || oops(`DIM: need an array name, got ${word(peek())}`);
        if (!is('op', '(')) oops(`DIM: "${k.v}" needs a size in parentheses, e.g. ${k.v}(10)`);
        const fs = args(k.v), at = arr(k.v), empty = k.v.endsWith('$') ? '' : 0;
        if (!fs.length || fs.length > 2) oops('DIM: an array has one or two dimensions');
        given.set(k.v + '(', line);
        emit(vm => {
          const size = numbers('DIM', fs, vm).map(n => Math.floor(n) + 1), n = size.reduce((a, b) => a * b, 1);
          if (size.some(x => x < 1)) oops('DIM: size can\'t be negative');
          vm.cells += n - (vm.arrays[at]?.v.length || 0);
          if (!(vm.cells <= LIM.cells)) oops(`Out of memory: all arrays share ${LIM.cells} cells. 640K ought to be enough for anybody, they said`);
          vm.left -= n >> 2;
          vm.arrays[at] = { size, v: new Array(n).fill(empty) };
        });
      } while (eat('op', ','));
      return null;
    }
    let singles = 0;
    function ifs() {
      const f = branch();
      if (p >= toks.length) { const b = { type: 'IF', line, single, no: { pc: 0 }, out: { pc: 0 } }; unless(f, b.no); blocks.push(b); return null; }
      const was = single, depth = blocks.length, no = { pc: 0 }, out = { pc: 0 };
      single = ++singles;
      const side = () => {
        if (is('num')) go(jump('THEN')); else statements();
        if (blocks.length !== depth) oops(`A ${blocks.at(-1).type} inside a one-line IF has to end on that same line`);
      };
      unless(f, no);
      side();
      if (eat('kw', 'ELSE')) { cost = 0; go(out); no.pc = code.length; single = ++singles; side(); out.pc = code.length; } else no.pc = code.length;
      single = was;
      return null;
    }
    function elses() {
      const b = top('IF', 'ELSE', 'IF');
      if (b.last) oops('Second ELSE on one IF');
      go(b.out);
      b.no.pc = code.length;
      if (is('kw', 'IF') && toks.at(-1).t === 'kw' && toks.at(-1).v === 'THEN') { p++; b.no = { pc: 0 }; unless(branch(), b.no); return; }
      b.last = true;
      if (p < toks.length && !is('op', ':')) statement();          
    }
    function endif() { const b = top('IF', 'ENDIF', 'IF'); blocks.pop(); if (!b.last) b.no.pc = code.length; b.out.pc = code.length; return null; }
    function fors() {
      const k = eat('id') || oops(`FOR: need a counter name, got ${word(peek())}`);
      if (k.v.endsWith('$')) oops('FOR: the counter must be a number, no $');
      need('=', 'FOR');
      const a = expr();
      if (!eat('kw', 'TO') && !eat('kw', 'THEN')) oops(`FOR: need TO, got ${word(peek())}`);
      const b = expr(), c = eat('kw', 'STEP') ? expr() : () => 1, s = slot(k.v), n = loops++, blk = { type: 'FOR', line, single, name: k.v, s, n, out: { pc: 0 } };
      given.set(k.v, line);
      emit(vm => {
        const from = needNum(a(vm), 'FOR'), to = needNum(b(vm), 'FOR'), step = needNum(c(vm), 'FOR');
        if (!step) oops('FOR: step zero. You could step like that forever');
        vm.vars[s] = from; vm.loops[n] = { to, step };
        if (step > 0 ? from > to : from < to) vm.pc = blk.out.pc;
      });
      blk.start = code.length;
      blocks.push(blk);
      return null;
    }
    function next() {
      const b = top('FOR', 'NEXT', 'FOR'), k = eat('id');
      if (k && k.v !== b.name) oops(`NEXT ${k.v}: close the FOR ${b.name} from line ${b.line} first`);
      blocks.pop();
      emit(vm => {
        const L = vm.loops[b.n];
        if (!L) oops('NEXT: something jumped into this loop past its FOR');
        const v = fin(needNum(vm.vars[b.s], 'NEXT') + L.step);
        vm.vars[b.s] = v;
        if (L.step > 0 ? v <= L.to : v >= L.to) vm.pc = b.start;
      });
      b.out.pc = code.length;
      return null;
    }
    function statements() {
      for (;;) {
        while (eat('op', ':')) {  }
        if (p >= toks.length || (single && is('kw', 'ELSE'))) return;
        statement();
        if (p < toks.length && !is('op', ':') && !(single && is('kw', 'ELSE'))) oops(`Extra stuff at the end of the command: ${word(peek())}`);
      }
    }

    
    for (const text of lines) {
      line++;
      if (text.length > LIM.line) oops(`Line is over ${LIM.line} characters`);
      toks = lexLine(text).filter(k => k.t !== 'com'); p = 0; cost = 0; single = 0;
      const k = toks[0], colon = toks[1]?.t === 'op' && toks[1].v === ':';
      if (k && ((k.t === 'num' && !(toks[1]?.t === 'op' && !colon && toks[1].v !== '?')) || (k.t === 'id' && colon))) {
        const name = String(k.v);
        if (labels.has(name)) oops(`Label ${word(k)} is already on line ${labels.get(name).line}`);
        labels.set(name, { pc: code.length, line });
        p = colon ? 2 : 1;
      }
      statements();
    }
    if (blocks.length) { const b = blocks.at(-1); line = b.line; oops(`${b.type} is never closed: need ${{ FOR: 'NEXT', WHILE: 'WEND', IF: 'ENDIF' }[b.type]} somewhere below`); }
    for (const j of jumps) {
      const to = labels.get(j.name);
      line = j.line;
      if (!to) oops(`No label ${j.shown}. A label is a number or "name:" at the very start of a line. The gray margin numbers don't count`);
      j.to.pc = to.pc;
    }
    for (const u of uses) if (!given.has(u.name + '(')) { line = u.line; oops(`No function or array "${u.name}". Create arrays first: DIM ${u.name}(10)`); }
    for (const r of reads) if (!given.has(r.name)) { line = r.line; const hint = near(r.name, [...given.keys()].filter(x => !x.endsWith('('))); oops(`Variable ${r.shown} is never given a value.${hint ? ` Did you mean ${hint}?` : ` Start with LET ${r.name} = 0`}`); }
    return { code, slots, arrays: arrays.size, loops, frames: code.length > 0 };
  } catch (e) {
    if (e instanceof BasicError) return { error: { line, text: e.message } };
    return { error: { line, text: 'IronBASIC choked on this line and doesn\'t know on what' } };
  }
}






export const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export function makeVM(prog, io, { seed = 1, budget = LIM.budget } = {}) {
  const vm = {
    io, random: rng(seed), pc: 0, line: 0, left: 0, time: 0, wait: 0, at: 0, cells: 0, stop: false, done: false, error: prog.error || null,
    busy: 0,                       
    air: 4,                        
    vars: prog.error ? [] : [...prog.slots.keys()].map(k => (k.endsWith('$') ? '' : 0)), arrays: [], loops: [], calls: [],
    get score() { const v = vm.vars[0]; return typeof v === 'number' ? Math.max(0, Math.min(999999, Math.floor(v))) : 0; },
    frame() {                      
      if (vm.done || vm.error) return;
      vm.time++; vm.air = Math.min(4, vm.air + 0.34);
      if (vm.wait > 0) { vm.wait--; return; }
      vm.left = budget; vm.stop = false; vm.busy++;
      try {
        while (vm.left > 0 && !vm.stop && !vm.done) {
          const op = prog.code[vm.pc++];
          if (!op) { vm.done = true; break; }
          vm.line = op.line; vm.left -= op.cost;
          op.run(vm);
        }
      } catch (e) { vm.error = { line: vm.line, text: e instanceof BasicError ? e.message : 'IronBASIC tripped on this line and doesn\'t know over what' }; }
      if (vm.done || vm.busy > 2) io.show();        
    },
  };
  return vm;
}
