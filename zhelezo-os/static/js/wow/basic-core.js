// ЖелезоБейсик: язык для своих картриджей ПиксельБокса-8. Чистое ядро: ни DOM, ни звука, ни хранилища (tools/test/basic.test.mjs).
// Никакого eval: строка → лексемы → плоский список команд-замыканий → машина, которая исполняет их кадрами.
//
// Программа приходит и от незнакомца (ссылка, дискета), поэтому всё посчитано: длина текста, строк, массивов, вложенность вызовов
// и шаги на кадр. Кончились шаги — машина останавливается посреди программы и продолжит в следующем кадре: «10 GOTO 10» не вешает
// вкладку, а просто крутится. Наружу исключения не летят: compile() возвращает { error }, машина складывает ошибку в vm.error.
//
// Слова понимаем и русские, и английские, в любом регистре. Буквы-близнецы (русская «Х» и латинская «X») в именах — одно и то же:
// на глаз их не отличить, а искать такую ошибку — мучение.

export const LIM = Object.freeze({ src: 6000, lines: 200, line: 160, str: 255, cells: 5000, names: 200, calls: 200, budget: 20000 });
export const SCREEN = Object.freeze({ w: 192, h: 160 });

// ------------------------------------------------------------------ словарь. Формат: ИМЯ синоним синоним…
// Это язык, а не текст интерфейса: в английской версии русские слова остаются, иначе чужие картриджи перестанут работать.
const WORDS = `LET ПУСТЬ|PRINT ПЕЧАТЬ|CLS ЧИСТО|IF ЕСЛИ|THEN ТО|ELSE ИНАЧЕ|ENDIF ВСЕ|FOR ДЛЯ|TO ДО|STEP ШАГ|NEXT ДАЛЬШЕ|WHILE ПОКА|WEND ПОВТОР
|GOTO ИДИ|GOSUB ЗОВИ|RETURN НАЗАД|END КОНЕЦ|DIM МАССИВ|COLOR ЦВЕТ|RECT БЛОК|CIRCLE КРУГ|LINE ЛИНИЯ|TEXT ТЕКСТ|SPRITE СПРАЙТ|BEEP ПИСК|FRAME КАДР
|REM ЗАМ|AND И|OR ИЛИ|NOT НЕ|MOD ОСТ`;
const FUNCS = `KEY КНОПКА|PRESS НАЖАТА|RND СЛУЧ|INT ЦЕЛ|ABS МОДУЛЬ|SGN ЗНАК|SIN СИН|COS КОС|SQR КОРЕНЬ|MIN МИН|MAX МАКС|LEN ДЛИНА|MID КУСОК|STR СТРОКА|VAL ЧИСЛО|TIME ВРЕМЯ`;
const KEYS = `left ВЛЕВО ЛЕВО LEFT|right ВПРАВО ПРАВО RIGHT|up ВВЕРХ ВЕРХ UP|down ВНИЗ НИЗ DOWN|A|B`;
const SCORE = 'SCORE ОЧКИ СЧЕТ'.split(' ');

const TWINS = { А: 'A', В: 'B', Е: 'E', К: 'K', М: 'M', Н: 'H', О: 'O', Р: 'P', С: 'C', Т: 'T', Х: 'X', У: 'Y' };
const upper = s => s.toUpperCase().replace(/Ё/g, 'Е');
const twin = s => (/^[ABEKMHOPCTXYАВЕКМНОРСТХУ0-9_$]+$/.test(s) ? s.replace(/[А-Я]/g, c => TWINS[c]) : s);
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

// ------------------------------------------------------------------ лексемы одной строки
// t: num str id kw fn op com bad; a и b — границы в тексте. Никогда не бросает: этим же разбором раскрашивается редактор.
const ID = /[A-Za-zА-Яа-яЁё_][A-Za-zА-Яа-яЁё0-9_]*\$?/y, NUM = /\d+(?:\.\d+)?|\.\d+/y, OP = /<>|<=|>=|==|!=|=<|=>|[-+*/\\^=<>(),;:?–—−×÷]/y;
const OPS = { '==': '=', '!=': '<>', '=<': '<=', '=>': '>=', '–': '-', '—': '-', '−': '-', '×': '*', '÷': '/' };
const CLOSE = { '"': '"“”', '“': '”"“', '”': '”"“', '„': '“”"', '«': '»' };            // телефон сам ставит «умные» кавычки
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

// «может, ты хотел…»: расстояние Левенштейна до ближайшего знакомого слова. «ПРИНТ» сравниваем и как PRINT
const SOUND = { А: 'A', Б: 'B', В: 'V', Г: 'G', Д: 'D', Е: 'E', З: 'Z', И: 'I', К: 'C', Л: 'L', М: 'M', Н: 'N', О: 'O', П: 'P', Р: 'R', С: 'S', Т: 'T', У: 'U', Ф: 'F', Х: 'X', Й: 'Y', Ы: 'Y', Э: 'E' };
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

// ------------------------------------------------------------------ значения
const show = v => (typeof v === 'string' ? v : String(Math.abs(v) < 1e15 ? +v.toFixed(6) : v));
const needNum = (v, what) => (typeof v === 'number' ? v : oops(`${what}: нужно число, а тут текст «${v.slice(0, 20)}»`));
const needStr = (v, what) => (typeof v === 'string' ? v : oops(`${what}: нужен текст в кавычках, а тут число ${show(v)}`));
const fin = v => (Number.isFinite(v) ? v : oops('Число получилось такое большое, что выпало из памяти'));
const str = s => (s.length <= LIM.str ? s : oops(`Строка длиннее ${LIM.str} букв. Столько в картридж не влезет`));
const truth = v => (typeof v === 'number' ? v !== 0 : v !== '');
const bool = b => (b ? 1 : 0);
function compare(op, a, b) {
  if (typeof a !== typeof b) return op === '=' ? 0 : op === '<>' ? 1 : oops('Число с текстом по величине не сравнить');
  return bool(op === '=' ? a === b : op === '<>' ? a !== b : op === '<' ? a < b : op === '>' ? a > b : op === '<=' ? a <= b : a >= b);
}
const MATH = {
  '-': (a, b) => a - b, '*': (a, b) => a * b,
  '/': (a, b) => (b ? a / b : oops('Деление на ноль. Такое даже Палыч не чинит')),
  '\\': (a, b) => (b ? Math.trunc(a / b) : oops('Деление на ноль. Такое даже Палыч не чинит')),
  MOD: (a, b) => (b ? a - b * Math.floor(a / b) : oops('Остаток от деления на ноль не посчитать')),
  '^': (a, b) => { const v = a ** b; return Number.isNaN(v) ? oops('Из отрицательного числа такую степень не извлечь') : v; },
};
const keyOf = (v, what) => KEYNAME.get(upper(needStr(v, what))) || oops(`Нет кнопки «${v.slice(0, 20)}». Есть влево, вправо, вверх, вниз, A и B`);
// [сколько аргументов от, до, функция(vm, аргументы)]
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
  SQR: [1, 1, (vm, [a]) => (needNum(a, 'SQR') >= 0 ? Math.sqrt(a) : oops('Корень из отрицательного числа. Мнимые детали не держим'))],
  MIN: [2, 8, (vm, a) => Math.min(...a.map(x => needNum(x, 'MIN')))],
  MAX: [2, 8, (vm, a) => Math.max(...a.map(x => needNum(x, 'MAX')))],
  LEN: [1, 1, (vm, [a]) => needStr(a, 'LEN').length],
  MID: [2, 3, (vm, [s, from, n]) => { const at = Math.max(0, Math.floor(needNum(from, 'MID')) - 1); return needStr(s, 'MID').slice(at, n === undefined ? undefined : at + Math.max(0, Math.floor(needNum(n, 'MID')))); }],
  STR: [1, 1, (vm, [a]) => show(a)],
  VAL: [1, 1, (vm, [a]) => { const v = typeof a === 'number' ? a : parseFloat(a); return Number.isFinite(v) ? v : 0; }],
  TIME: [0, 0, vm => vm.time],
};

// ------------------------------------------------------------------ разбор программы
// → { code, slots, loops, … } или { error: { line, text } }; line — номер строки сверху, с единицы
export function compile(src) {
  let line = 0;
  try {
    src = String(src).replace(/\r\n?/g, '\n');
    if (src.length > LIM.src) oops(`Программа длиннее ${LIM.src} знаков`);
    const lines = src.split('\n');
    if (lines.length > LIM.lines) oops(`В программе больше ${LIM.lines} строк`);

    const code = [], blocks = [], labels = new Map(), jumps = [], slots = new Map([['SCORE', 0]]), arrays = new Map();
    const given = new Map([['SCORE', 1]]), reads = [], uses = [];
    let toks, p, end, cost, loops = 0;

    // ---- мелочи
    const peek = () => toks[p], is = (t, v) => { const k = toks[p]; return !!k && k.t === t && (v === undefined || k.v === v); };
    const eat = (t, v) => (is(t, v) ? toks[p++] : null);
    const word = k => (k ? `«${lines[line - 1].slice(k.a, k.b).slice(0, 24)}»` : 'конец строки');
    const need = (v, why) => eat('op', v) || oops(`${why}: нужно «${v}», а тут ${word(peek())}`);
    const atEnd = () => p >= toks.length || is('op', ':') || is('kw', 'ELSE');
    const emit = run => { const op = { run, line, cost: cost + 1 }; code.push(op); cost = 0; return op; };
    const slot = name => { if (!slots.has(name)) { if (slots.size >= LIM.names) oops(`Переменных больше ${LIM.names}`); slots.set(name, slots.size); } return slots.get(name); };
    const arr = name => { if (!arrays.has(name)) arrays.set(name, arrays.size); return arrays.get(name); };

    // ---- выражения: каждое становится функцией от машины
    function args(name) {
      const out = [];
      if (!eat('op', '(')) return out;
      if (eat('op', ')')) return out;
      do out.push(expr()); while (eat('op', ','));
      need(')', `Скобка после ${name} не закрыта`);
      return out;
    }
    function cell(name, list) {              // обращение к массиву: номер ячейки
      if (!list.length || list.length > 2) oops(`У массива «${name}» в скобках должен быть один номер или два`);
      const at = arr(name);
      uses.push({ name, line });
      return vm => {
        const A = vm.arrays[at];
        if (!A) oops(`Массив «${name}» ещё не создан: DIM ${name}(…) должен выполниться раньше`);
        if (A.size.length !== list.length) oops(`У массива «${name}» номеров в скобках: ${A.size.length}`);
        let n = 0;
        list.forEach((f, k) => {
          const i = Math.floor(needNum(f(vm), `Номер в «${name}»`));
          if (i < 0 || i >= A.size[k]) oops(`В массиве «${name}» нет номера ${i}: есть от 0 до ${A.size[k] - 1}`);
          n = n * A.size[k] + i;
        });
        vm.at = n;
        return A.v;
      };
    }
    function atom() {
      cost++;
      const k = peek();
      if (!k) oops('Строка оборвалась на полуслове: дальше ждали число, текст или имя');
      if (k.t === 'num') { p++; const v = k.v; return () => v; }
      if (k.t === 'str') { p++; const v = str(k.v); return () => v; }
      if (k.t === 'bad') oops(k.v === 'quote' ? 'Кавычка открыта, но не закрыта' : `Не понимаю знак ${word(k)}`);
      if (eat('op', '(')) { const f = expr(); need(')', 'Скобка не закрыта'); return f; }
      if (eat('op', '-')) { const f = power(); return vm => -needNum(f(vm), 'Минус'); }
      if (eat('op', '+')) return power();
      if (k.t === 'fn') {
        p++;
        const [min, max, run] = CALL[k.v], list = args(k.v);
        if (list.length < min || list.length > max) oops(`${k.v}: в скобках нужно значений ${min === max ? min : `от ${min} до ${max}`}, а тут ${list.length}`);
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
      return oops(`Тут ждали число, текст или имя, а стоит ${word(k)}`);
    }
    function power() {
      const a = atom();
      if (!eat('op', '^')) return a;
      const b = power();
      return vm => fin(MATH['^'](needNum(a(vm), '^'), needNum(b(vm), '^')));
    }
    // в скобках «минус в степени» как в школе: −2^2 = −4, поэтому минус живёт в atom и забирает всю степень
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
        else if (MATH[name]) { const f = MATH[name]; a = vm => fin(f(needNum(x(vm), `«${name}»`), needNum(y(vm), `«${name}»`))); }
        else a = vm => compare(name, x(vm), y(vm));
      }
    }
    const mul = () => chain(power, ['*', '/', '\\', 'MOD']);
    const sum = () => chain(mul, ['+', '-']);
    const cmp = () => chain(sum, ['=', '<>', '<', '>', '<=', '>=']);
    const not = () => { if (!eat('kw', 'NOT')) return cmp(); cost++; const f = not(); return vm => bool(!truth(f(vm))); };
    const and = () => chain(not, ['AND']);
    const expr = () => chain(and, ['OR']);

    // значения команды через запятую: от min до max
    function list(name, min, max) {
      const out = [];
      if (!atEnd()) do out.push(expr()); while (eat('op', ','));
      if (out.length < min || out.length > max) oops(`${name}: нужно значений ${min === max ? min : `от ${min} до ${max}`}, а тут ${out.length}. Загляни в шпаргалку`);
      return out;
    }
    const numbers = (name, fs, vm) => fs.map(f => needNum(f(vm), name));
    const draw = (name, min, max, price, run) => { const fs = list(name, min, max); emit(vm => { vm.left -= price + (run(vm, numbers(name, fs, vm)) || 0); }); };
    const jump = (why) => {
      const k = peek();
      if (!k || !(k.t === 'num' || k.t === 'id')) oops(`${why}: куда? Нужна метка, а тут ${word(k)}`);
      p++;
      const to = { pc: 0 };
      jumps.push({ name: String(k.v), shown: word(k), line, to });
      return to;
    };
    const top = (type, closing, opening) => {
      const b = blocks.at(-1);
      if (!b || b.type !== type) oops(b && b.type !== type ? `${closing} не на месте: сначала закрой ${b.type} из строки ${b.line}` : `${closing} есть, а ${opening} перед ним нет`);
      if (b.single !== single) oops(`${closing}: ${type} начат в строке ${b.line} с другой стороны от THEN. Разложи на несколько строк`);
      return b;
    };
    let single = 0;                // номер однострочного IF, внутри которого мы сейчас; 0 — снаружи

    function branch() {            // условие и THEN; → функция
      const f = expr();
      if (!eat('kw', 'THEN') && !is('kw', 'GOTO')) oops(`После условия нужно THEN (или ТО), а тут ${word(peek())}`);
      return f;
    }
    const unless = (f, to) => emit(vm => { if (!truth(f(vm))) vm.pc = to.pc; });
    const go = to => emit(vm => { vm.pc = to.pc; });

    function statement() {
      const k = toks[p++];
      cost = 0;
      if (k.t === 'op' && k.v === '?') return print();
      if (k.t === 'id') return assign(k);
      if (k.t === 'num') oops(`Число ${word(k)} посреди строки. Метка ставится только в самом начале`);
      if (k.t === 'fn') oops(is('op', '=') ? `${word(k)} — занятое слово. Назови переменную по-другому` : `${word(k)} — это функция, она только считает. Нужна команда: PRINT, LET…`);
      if (k.t === 'bad') oops(k.v === 'quote' ? 'Кавычка открыта, но не закрыта' : `Не понимаю знак ${word(k)}`);
      if (k.t !== 'kw') oops(`Строка не может начинаться с ${word(k)}`);
      if (is('op', '=') && k.v !== 'LET') oops(`${word(k)} — занятое слово. Назови переменную по-другому`);
      switch (k.v) {
        case 'LET': { const n = eat('id'); return n ? assign(n) : oops(`LET: нужно имя переменной, а тут ${word(peek())}`); }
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
          return emit(vm => { const w = what(vm), price = vm.io.sprite(w, needNum(x(vm), 'SPRITE'), needNum(y(vm), 'SPRITE'), k2 ? needNum(k2(vm), 'SPRITE') : 1); vm.left -= 14 + (+price || 0); if (!price) oops(`Нет картинки «${show(w).slice(0, 20)}». Список — в шпаргалке`); });
        }
        case 'BEEP': { const [f, ms] = list('BEEP', 1, 2); return emit(vm => { vm.left -= 20; const hz = needNum(f(vm), 'BEEP'), t = ms ? needNum(ms(vm), 'BEEP') : 100; if (vm.air >= 1) { vm.air--; vm.io.beep(Math.max(30, Math.min(8000, hz)), Math.max(10, Math.min(2000, t)) / 1000); } }); }
        case 'FRAME': { const [f] = list('FRAME', 0, 1); return emit(vm => { vm.wait = f ? Math.max(0, Math.min(600, Math.floor(needNum(f(vm), 'FRAME')) - 1)) : 0; vm.stop = true; vm.busy = 0; vm.io.show(); }); }
        case 'DIM': return dim();
        case 'GOTO': return go(jump('GOTO'));
        case 'GOSUB': { const to = jump('GOSUB'); return emit(vm => { if (vm.calls.length >= LIM.calls) oops(`GOSUB позвал сам себя ${LIM.calls} раз и не вернулся. Забыт RETURN?`); vm.calls.push(vm.pc); vm.pc = to.pc; }); }
        case 'RETURN': return emit(vm => { if (!vm.calls.length) oops('RETURN, а возвращаться некуда: GOSUB не было. Может, перед подпрограммой забыт END?'); vm.pc = vm.calls.pop(); });
        case 'IF': return ifs();
        case 'ELSE': return elses();
        case 'END': if (eat('kw', 'IF')) return endif(); return emit(vm => { vm.done = true; });
        case 'ENDIF': return endif();
        case 'FOR': return fors();
        case 'NEXT': return next();
        case 'WHILE': { const b = { type: 'WHILE', line, single, start: code.length, out: { pc: 0 } }; unless(expr(), b.out); blocks.push(b); return null; }
        case 'WEND': { const b = top('WHILE', 'WEND', 'WHILE'); blocks.pop(); go({ pc: b.start }); b.out.pc = code.length; return null; }
        default: return oops(`${word(k)} не может стоять в начале команды`);
      }
    }
    function assign(k) {
      const name = k.v;
      if (is('op', '(')) {
        const c = cell(name, args(name));
        need('=', `Ячейке «${name}» ничего не присвоено`);
        const f = expr();
        return emit(vm => { const v = f(vm), a = c(vm); a[vm.at] = v; });
      }
      if (!is('op', '=')) {
        const hint = near(upper(lines[line - 1].slice(k.a, k.b)), KW.list);
        oops(`Не знаю команду ${word(k)}.${hint ? ` Может, ${hint}?` : ' Если это переменная, ей нужно «=»'}`);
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
        if (parts.length && !more) oops(`PRINT: между кусками нужна «;», а тут ${word(peek())}`);
        parts.push(expr()); more = false;
      }
      return emit(vm => { let s = ''; for (const f of parts) s = str(s + show(f(vm))); vm.left -= 20; if (vm.io.print(s, !more)) vm.left -= LIM.budget / 2; });       // экран поехал вверх: не быстрее пары строк за кадр
    }
    function dim() {
      do {
        const k = eat('id') || oops(`DIM: нужно имя массива, а тут ${word(peek())}`);
        if (!is('op', '(')) oops(`DIM: после «${k.v}» нужен размер в скобках, например ${k.v}(10)`);
        const fs = args(k.v), at = arr(k.v), empty = k.v.endsWith('$') ? '' : 0;
        if (!fs.length || fs.length > 2) oops('DIM: массив бывает с одним размером или с двумя');
        given.set(k.v + '(', line);
        emit(vm => {
          const size = numbers('DIM', fs, vm).map(n => Math.floor(n) + 1), n = size.reduce((a, b) => a * b, 1);
          if (size.some(x => x < 1)) oops('DIM: размер не может быть отрицательным');
          vm.cells += n - (vm.arrays[at]?.v.length || 0);
          if (!(vm.cells <= LIM.cells)) oops(`Память кончилась: на все массивы есть ${LIM.cells} ячеек. 640 КБ хватит всем, говорили они`);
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
        if (blocks.length !== depth) oops(`${blocks.at(-1).type} внутри однострочного IF должен в ней же и закончиться`);
      };
      unless(f, no);
      side();
      if (eat('kw', 'ELSE')) { cost = 0; go(out); no.pc = code.length; single = ++singles; side(); out.pc = code.length; } else no.pc = code.length;
      single = was;
      return null;
    }
    function elses() {
      const b = top('IF', 'ELSE', 'IF');
      if (b.last) oops('Второй ELSE у одного IF');
      go(b.out);
      b.no.pc = code.length;
      if (is('kw', 'IF') && toks.at(-1).t === 'kw' && toks.at(-1).v === 'THEN') { p++; b.no = { pc: 0 }; unless(branch(), b.no); return; }
      b.last = true;
      if (p < toks.length && !is('op', ':')) statement();          // ELSE и команда в той же строке
    }
    function endif() { const b = top('IF', 'ENDIF', 'IF'); blocks.pop(); if (!b.last) b.no.pc = code.length; b.out.pc = code.length; return null; }
    function fors() {
      const k = eat('id') || oops(`FOR: нужно имя счётчика, а тут ${word(peek())}`);
      if (k.v.endsWith('$')) oops('FOR: счётчик должен быть числом, без $');
      need('=', 'FOR');
      const a = expr();
      if (!eat('kw', 'TO') && !eat('kw', 'THEN')) oops(`FOR: нужно TO (или ДО), а тут ${word(peek())}`);
      const b = expr(), c = eat('kw', 'STEP') ? expr() : () => 1, s = slot(k.v), n = loops++, blk = { type: 'FOR', line, single, name: k.v, s, n, out: { pc: 0 } };
      given.set(k.v, line);
      emit(vm => {
        const from = needNum(a(vm), 'FOR'), to = needNum(b(vm), 'FOR'), step = needNum(c(vm), 'FOR');
        if (!step) oops('FOR: шаг ноль. Так можно шагать вечно');
        vm.vars[s] = from; vm.loops[n] = { to, step };
        if (step > 0 ? from > to : from < to) vm.pc = blk.out.pc;
      });
      blk.start = code.length;
      blocks.push(blk);
      return null;
    }
    function next() {
      const b = top('FOR', 'NEXT', 'FOR'), k = eat('id');
      if (k && k.v !== b.name) oops(`NEXT ${k.v}: сначала надо закрыть FOR ${b.name} из строки ${b.line}`);
      blocks.pop();
      emit(vm => {
        const L = vm.loops[b.n];
        if (!L) oops('NEXT: в этот цикл запрыгнули мимо FOR');
        const v = fin(needNum(vm.vars[b.s], 'NEXT') + L.step);
        vm.vars[b.s] = v;
        if (L.step > 0 ? v <= L.to : v >= L.to) vm.pc = b.start;
      });
      b.out.pc = code.length;
      return null;
    }
    function statements() {
      for (;;) {
        while (eat('op', ':')) { /* пустые команды */ }
        if (p >= toks.length || (single && is('kw', 'ELSE'))) return;
        statement();
        if (p < toks.length && !is('op', ':') && !(single && is('kw', 'ELSE'))) oops(`Лишнее в конце команды: ${word(peek())}`);
      }
    }

    // ---- по строкам
    for (const text of lines) {
      line++;
      if (text.length > LIM.line) oops(`Строка длиннее ${LIM.line} знаков`);
      toks = lexLine(text).filter(k => k.t !== 'com'); p = 0; cost = 0; single = 0;
      const k = toks[0], colon = toks[1]?.t === 'op' && toks[1].v === ':';
      if (k && ((k.t === 'num' && !(toks[1]?.t === 'op' && !colon && toks[1].v !== '?')) || (k.t === 'id' && colon))) {
        const name = String(k.v);
        if (labels.has(name)) oops(`Метка ${word(k)} уже есть в строке ${labels.get(name).line}`);
        labels.set(name, { pc: code.length, line });
        p = colon ? 2 : 1;
      }
      statements();
    }
    if (blocks.length) { const b = blocks.at(-1); line = b.line; oops(`${b.type} не закрыт: где-то ниже нужен ${{ FOR: 'NEXT', WHILE: 'WEND', IF: 'ENDIF (или ВСЁ)' }[b.type]}`); }
    for (const j of jumps) {
      const to = labels.get(j.name);
      line = j.line;
      if (!to) oops(`Нет метки ${j.shown}. Метка — число или «имя:» в самом начале строки. Серые номера слева не считаются`);
      j.to.pc = to.pc;
    }
    for (const u of uses) if (!given.has(u.name + '(')) { line = u.line; oops(`Нет ни функции, ни массива «${u.name}». Массив сначала создают: DIM ${u.name}(10)`); }
    for (const r of reads) if (!given.has(r.name)) { line = r.line; const hint = near(r.name, [...given.keys()].filter(x => !x.endsWith('('))); oops(`Переменной ${r.shown} нигде не дали значение.${hint ? ` Может, ${hint}?` : ` Начни с LET ${r.name} = 0`}`); }
    return { code, slots, arrays: arrays.size, loops, frames: code.length > 0 };
  } catch (e) {
    if (e instanceof BasicError) return { error: { line, text: e.message } };
    return { error: { line, text: 'Бейсик подавился этой строкой и сам не понял чем' } };
  }
}

// ------------------------------------------------------------------ машина
// io — экран, звук и кнопки: cls(цвет) color(цвет) rect(x,y,w,h,цвет?) circle(x,y,r,цвет?) line(x1,y1,x2,y2,цвет?) text(x,y,строка,цвет?,размер?)
//   sprite(что,x,y,размер) → 0, если такой картинки нет. Рисование возвращает цену в шагах: залить экран тысячу раз за кадр не выйдет.
//   print(строка, сПереводом) → уехал ли экран; beep(Гц, сек); show() — кадр готов;
//   key(кнопка) press(кнопка) any() → boolean. Все числа, что приходят в io, конечные; в разумные пределы их загоняет он сам.
export const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export function makeVM(prog, io, { seed = 1, budget = LIM.budget } = {}) {
  const vm = {
    io, random: rng(seed), pc: 0, line: 0, left: 0, time: 0, wait: 0, at: 0, cells: 0, stop: false, done: false, error: prog.error || null,
    busy: 0,                       // сколько кадров подряд программа не дошла до FRAME
    air: 4,                        // запас писков: цикл из BEEP не должен забить звуковую карту
    vars: prog.error ? [] : [...prog.slots.keys()].map(k => (k.endsWith('$') ? '' : 0)), arrays: [], loops: [], calls: [],
    get score() { const v = vm.vars[0]; return typeof v === 'number' ? Math.max(0, Math.min(999999, Math.floor(v))) : 0; },
    frame() {                      // один кадр: до FRAME, конца программы, ошибки или конца бюджета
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
      } catch (e) { vm.error = { line: vm.line, text: e instanceof BasicError ? e.message : 'Бейсик споткнулся об эту строку и сам не понял обо что' }; }
      if (vm.done || vm.busy > 2) io.show();        // программа без FRAME: показываем, что успела
    },
  };
  return vm;
}
