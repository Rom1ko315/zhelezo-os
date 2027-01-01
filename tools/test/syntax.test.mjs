// node --test tools/test/syntax.test.mjs
// Сайт обязан читаться старыми браузерами: Safari 16.0, Firefox 115, Chrome 110. Незнакомое выражение ломает там весь файл целиком,
// а с ним и программу. Простой поиск по тексту: находит и в комментарии, поэтому и в комментариях такое пиши словами.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../zhelezo-os/static');
// [что, с каких версий (Safari / Chrome / Firefox), как искать, пример, который обязан найтись]
const SYNTAX = [
  ['взгляд назад в регулярном выражении', '16.4 / 62 / 78', /\(\?<[=!]/, '/(?<!a)b/'],
  ['флаг v у регулярного выражения', '17 / 112 / 116', /[^\s/]\/[dgimsuy]*v[dgimsuy]*(?=[,;)\]]|\.(?:test|exec)\(|\s*$)|new RegExp\(.*,\s*['"`][a-z]*v[a-z]*['"`]\)/, '/[a--b]/gv)'],
  ['флаги внутри выражения: (?i:…)', '26 / 125 / 132', /\(\?[ims]*-?[ims]+:/, '/(?i:a)b/'],
  ['блок static в классе', '16.4 / 94 / 93', /\bstatic\s*\{/, 'class A { static { } }'],
  ['import с атрибутами', '17.2 / 123 / 138', /(from|import)\s*\(?\s*['"][^'"]+['"]\s*,?\s*(\{\s*)?(with|assert)\b/, "import a from './a.json' with { type: 'json' }"],
  ['using', '— / 134 / 141', /^\s*(await\s+)?using\s+[\w$]+\s*=/m, 'using f = open()'],
];
const METHODS = [
  ['Object.groupBy, Map.groupBy', '17.4 / 117 / 119', /\b(Object|Map)\.groupBy\b/, 'Object.groupBy(a, f)'],
  ['Promise.withResolvers, Promise.try', '17.4 / 119 / 121', /\bPromise\.(withResolvers|try)\b/, 'Promise.withResolvers()'],
  ['Array.fromAsync', '16.4 / 121 / 115', /\bArray\.fromAsync\b/, 'Array.fromAsync(x)'],
  ['действия с множествами', '17 / 122 / 127', /\.(isSubsetOf|isSupersetOf|isDisjointFrom|symmetricDifference)\(|\bSet\([^()]*\)\.(union|intersection|difference)\(/, 'new Set(a).union(b)'],
  ['isWellFormed, toWellFormed', '16.4 / 111 / 119', /\.(is|to)WellFormed\(/, 's.isWellFormed()'],
  ['методы итераторов', '18.4 / 122 / 131', /(?:\.(?:values|keys|entries)\(\)|\.matchAll\([^()]*\))\.(map|filter|take|drop|flatMap|reduce|toArray|forEach|some|every|find)\(/, 'm.values().map(f)'],
  ['Uint8Array и base64', '18.2 / 140 / 133', /\bUint8Array\.from(Base64|Hex)\b|\.setFrom(Base64|Hex)\(/, 'Uint8Array.fromBase64(s)'],
  ['RegExp.escape', '18.2 / 136 / 134', /\bRegExp\.escape\b/, 'RegExp.escape(s)'],
  ['Intl.Segmenter', '14.1 / 87 / 125', /\bIntl\.Segmenter\b/, 'new Intl.Segmenter()'],
  ['AbortSignal.any', '17.4 / 116 / 124', /\bAbortSignal\.any\b/, 'AbortSignal.any([a])'],
  ['URL.canParse, URL.parse', '17 / 120 / 115', /\bURL\.(canParse|parse)\(/, 'URL.canParse(s)'],
  ['OffscreenCanvas', '16.4 / 69 / 105', /\bnew OffscreenCanvas\b/, 'new OffscreenCanvas(1, 1)'],
  ['startViewTransition', '18 / 111 / 144', /\.startViewTransition\(/, 'document.startViewTransition(f)'],
];
const ALL = [...SYNTAX, ...METHODS];
const find = text => ALL.flatMap(([what, since, re]) => { const m = re.exec(text); return m ? [{ what, since, line: text.slice(0, m.index).split('\n').length, got: m[0] }] : []; });
const files = ['js', 'web'].flatMap(d => fs.readdirSync(path.join(root, d), { recursive: true }).map(f => path.join(root, d, f))).concat(path.join(root, 'index.html')).filter(f => /\.(m?js|html)$/.test(f));

test('поиск видит то, что ищет, и не видит похожего', () => {
  for (const [what, , re, sample] of ALL) assert.ok(re.test(sample), what);
  for (const ok of ['/(?<year>\\d+)(?!x)(?=y)(?:z)/gu', "import { a } from './v/with.js';", "fetch('a/v.js')", 'a / v;', 'static get x() {}', "import('./assert.js')", '[...m.values()].map(f)', 'list.find(f).union(x)', 'Object.keys(x).map(f)']) assert.deepEqual(find(ok), [], ok);
});
test('ни один файл сайта не требует браузера новее Safari 16.0, Chrome 110, Firefox 115', () => {
  assert.ok(files.length > 100, `файлов всего ${files.length}`);
  const bad = files.flatMap(f => find(fs.readFileSync(f, 'utf8')).map(b => `${path.relative(root, f)}:${b.line} — ${b.what} (${b.since}): ${b.got}`));
  assert.deepEqual(bad, []);
});
