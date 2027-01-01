// Пиксельная мастерская двух сайтов «паутины»: аукциона и «Народа». Палитра, холстик с простыми фигурами и два шрифта.
// Чистое ядро: рисует в массив номеров красок, поэтому работает и в node (tools/test/auction.test.mjs). На холст — toCanvas().

// буква → краска. Точка — прозрачно
export const INKS = {
  k: '#2b2140', K: '#14101f', w: '#ffffff', W: '#e4e0ee', g: '#a9a3bd', G: '#625b7a', r: '#e8445a', R: '#9c2440', o: '#ff9a3c', O: '#8a5a3c',
  y: '#ffe066', Y: '#d9a520', l: '#6cdc8c', L: '#1f7a50', b: '#3b6fd0', B: '#25407f', c: '#7bb8ff', C: '#c4f1ff', v: '#9a6cf5', V: '#55359c',
  p: '#ff7aa8', P: '#ffc4dc', s: '#ffe0cc', e: '#ece0c0', E: '#c2b184',
};
const KEYS = '.' + Object.keys(INKS).join('');
const RGB = [null, ...Object.values(INKS).map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)))];
const at = c => { const i = KEYS.indexOf(c); if (i < 0) throw new Error('нет краски: ' + c); return i; };

// 3×5: цифры и латиница для подписей на деталях. Строка буквы — восьмеричная цифра
const TINY = { 0: '75557', 1: '26227', 2: '71747', 3: '71717', 4: '55711', 5: '74717', 6: '74757', 7: '71122', 8: '75757', 9: '75717', A: '25755', B: '65656', C: '74447', D: '65556',
  E: '74647', F: '74644', G: '74557', H: '55755', I: '72227', K: '55655', L: '44447', M: '57755', N: '65555', O: '75557', P: '65644', R: '65655', S: '34216', T: '72222', U: '55557', V: '55552',
  X: '55255', Z: '71247', '.': '00002', '-': '00700', '!': '22202', '?': '71202', '+': '02720', ':': '02020', '/': '11244', ' ': '00000' };
// 5×7: кириллица, латиница, цифры. Строка буквы — цифра по основанию 32
const FONT = { A: 'ehhvhhh', B: 'uhhuhhu', C: 'ehggghe', D: 'uhhhhhu', E: 'vgguggv', F: 'vgguggg', G: 'ehgnhhf', H: 'hhhvhhh', I: 'e44444e', J: '72222ic', K: 'hikokih', L: 'ggggggv', M: 'hrllhhh',
  N: 'hhpljhh', O: 'ehhhhhe', P: 'uhhuggg', Q: 'ehhhlid', R: 'uhhukih', S: 'fgge11u', T: 'v444444', U: 'hhhhhhe', V: 'hhhhha4', W: 'hhhllla', X: 'hha4ahh', Y: 'hhha444', Z: 'v1248gv',
  // Б Г Д Ё Ж З И Й Л П У Ф Ц Ч / Ш Щ Ъ Ы Ь Э Ю Я. Кодами, а не буквами: сборщик английской версии ищет в коде непереведённое
  '\u0411': 'vgguhhu', '\u0413': 'vgggggg', '\u0414': '6aaaavh', '\u0401': 'a0vgugv', '\u0416': 'lle4ell', '\u0417': 'eh161he', '\u0418': 'hhjlphh', '\u0419': 'a4hjlph', '\u041b': '799999h', '\u041f': 'vhhhhhh', '\u0423': 'hhhf1he', '\u0424': '4ellle4', '\u0426': 'iiiiiv1', '\u0427': 'hhhf111',
  '\u0428': 'llllllv', '\u0429': 'lllllv1', '\u042a': 'o88e99e', '\u042b': 'hhhpllp', '\u042c': 'ggguhhu', '\u042d': 'eh171he', '\u042e': 'illtlli', '\u042f': 'fhhf59h',
  0: 'ehjlphe', 1: '4c4444e', 2: 'eh1248v', 3: 'v2421he', 4: '26aiv22', 5: 'vgu11he', 6: '68guhhe', 7: 'v124888', 8: 'ehhehhe', 9: 'ehhf12c',
  '!': '4444404', '?': 'eh12404', '.': '00000cc', ',': '0000c48', '-': '000v000', '+': '044v440', '%': 'op248j3', ':': '0cc0cc0', '/': '01248g0', '×': '0ha4ah0', '«': '05aka50', '»': '0ka5ak0',
  '(': '2488842', ')': '8422248', '♥': '0avve40', "'": '4400000', '#': 'aavavaa', '→': '042v240', '★': '44veah0', '~': '008l200' };
// А В Е К М Н О Р С Т Х выглядят как латинские
for (const [ru, en] of Object.entries({ '\u0410': 'A', '\u0412': 'B', '\u0415': 'E', '\u041a': 'K', '\u041c': 'M', '\u041d': 'H', '\u041e': 'O', '\u0420': 'P', '\u0421': 'C', '\u0422': 'T', '\u0425': 'X', '—': '-', '–': '-' })) FONT[ru] = FONT[en];
// буква 5×7 без пустых столбцов: { w, rows } — шрифт пропорциональный
const glyphs = new Map();
function glyph(ch) {
  if (!glyphs.has(ch)) {
    const rows = [...(FONT[ch] || FONT['?'])].map(c => parseInt(c, 32)), all = rows.reduce((a, b) => a | b, 0);
    let a = 0, b = 5;
    while (a < 4 && !(all >> (4 - a) & 1)) a++;
    while (b > a + 1 && !(all >> (5 - b) & 1)) b--;
    glyphs.set(ch, { w: b - a, on: (x, y) => rows[y] >> (4 - a - x) & 1 });
  }
  return glyphs.get(ch);
}
export const textWidth = s => [...s.toUpperCase()].reduce((n, c) => n + (c === ' ' ? 3 : glyph(c).w + 1), -1);

export class Art {
  constructor(w = 32, h = 32) { this.w = w; this.h = h; this.px = new Uint8Array(w * h); }
  dot(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = at(c); return this; }
  get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? KEYS[this.px[y * this.w + x]] : '.'; }
  r(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.dot(x + i, y + j, c); return this; }
  // ящик с фаской: свет слева сверху, тень справа снизу
  box(x, y, w, h, c, hi, lo) { return this.r(x, y, w, h, c).r(x, y, w, 1, hi).r(x, y, 1, h, hi).r(x, y + h - 1, w, 1, lo).r(x + w - 1, y, 1, h, lo); }
  o(cx, cy, rx, ry, c) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / (rx + 0.3)) ** 2 + ((y - cy) / (ry + 0.3)) ** 2 <= 1) this.dot(x, y, c);
    return this;
  }
  l(x0, y0, x1, y1, c, fat = 1) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.r(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), fat, fat, c);
    return this;
  }
  m(x, y, rows) { rows.forEach((row, j) => [...row].forEach((c, i) => { if (c !== '.' && c !== ' ') this.dot(x + i, y + j, c); })); return this; }
  t(x, y, str, c) { for (const ch of str) { const g = TINY[ch] || TINY['?']; for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (+g[j] >> (2 - i) & 1) this.dot(x + i, y + j, c); x += 4; } return this; }
  text(x, y, str, c) {
    for (const ch of str.toUpperCase()) {
      if (ch === ' ') { x += 3; continue; }
      const g = glyph(ch);
      for (let j = 0; j < 7; j++) for (let i = 0; i < g.w; i++) if (g.on(i, j)) this.dot(x + i, y + j, c);
      x += g.w + 1;
    }
    return this;
  }
  cut(x, y, w, h) { return this.r(x, y, w, h, '.'); }
  // контур вокруг всего нарисованного: он и делает из пятен «картинку»
  outline(c = 'k') {
    const was = this.px.slice(), on = (x, y) => x >= 0 && y >= 0 && x < this.w && y < this.h && was[y * this.w + x];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) this.dot(x, y, c);
    return this;
  }
  paste(art, x, y) { for (let j = 0; j < art.h; j++) for (let i = 0; i < art.w; i++) { const v = art.px[j * art.w + i]; if (v && x + i >= 0 && x + i < this.w && y + j >= 0 && y + j < this.h) this.px[(y + j) * this.w + x + i] = v; } return this; }
  rgba() {
    const out = new Uint8ClampedArray(this.px.length * 4);
    this.px.forEach((v, i) => { if (v) { out.set(RGB[v], i * 4); out[i * 4 + 3] = 255; } });
    return out;
  }
}
// art → <canvas> в натуральную величину; крупнее — стилем, с image-rendering: pixelated
export function toCanvas(art, cv = document.createElement('canvas')) {
  cv.width = art.w; cv.height = art.h;
  cv.getContext('2d').putImageData(new ImageData(art.rgba(), art.w, art.h), 0, 0);
  return cv;
}
