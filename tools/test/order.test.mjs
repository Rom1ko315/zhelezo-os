// node --test tools/test/order.test.mjs
// Порядок фич: список PARTS в os18.js обязан совпадать с настоящими import, иначе недостающие файлы качаются по очереди и старт растёт.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parcelText } from '../../zhelezo-os/static/js/wow/kit-core.js';

const js = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../zhelezo-os/static/js');
const src = fs.readFileSync(path.join(js, 'os18.js'), 'utf8');
const READY = eval(/const READY = (\[[^\]]*\])/.exec(src)[1]);
const PARTS = eval(`(${/const PARTS = (\{[\s\S]*?\n\});/.exec(src.replace(/\r/g, ''))[1]})`);
const imports = f => [...fs.readFileSync(f, 'utf8').matchAll(/^(?:import|export)\s[^;]*?from\s*'([^']+)'|^import\s*'([^']+)'/gm)].map(m => path.resolve(path.dirname(f), m[1] || m[2]));
function walk(f, skip = new Set(), seen = new Set()) {
  if (seen.has(f) || skip.has(f)) return seen;
  seen.add(f);
  for (const i of imports(f)) walk(i, skip, seen);
  return seen;
}

test('PARTS в os18.js — это настоящие import фич', () => {
  const main = walk(path.join(js, 'main.js'));
  for (const name of READY) {
    const real = [...walk(path.join(js, 'wow', name + '.js'), main)].slice(1).map(f => path.relative(path.join(js, 'wow'), f).replaceAll('\\', '/').replace(/\.js$/, ''));
    assert.deepEqual([...(PARTS[name] || [])].sort(), real.sort(), `PARTS.${name} в os18.js: нужно [${real.map(x => `'${x}'`).join(', ')}]`);
  }
  for (const name of Object.keys(PARTS)) assert.ok(READY.includes(name), `PARTS.${name}: такой фичи нет в READY`);
});

test('фича, которой нужна другая фича, стоит в READY после неё', () => {
  for (const [name, parts] of Object.entries(PARTS)) for (const p of parts) if (READY.includes(p)) assert.ok(READY.indexOf(p) < READY.indexOf(name), `${p} → ${name}`);
});

// Safari 15–26 ломает модуль с await на верхнем уровне, если его ждут несколько других: webkit.org/b/242740
test('os18.js импортирует только main.js, и только один раз', () => {
  const site = path.join(js, '..'), all = ['js', 'web'].flatMap(d => fs.readdirSync(path.join(site, d), { recursive: true }).map(f => path.join(site, d, f))).concat(path.join(site, 'index.html')).filter(f => /\.(js|html)$/.test(f));
  const who = all.flatMap(f => [...fs.readFileSync(f, 'utf8').matchAll(/(?:from|import|import\(|src=|href=)\s*['"`][^'"`]*\bos18\.js/g)].map(() => path.relative(site, f).replaceAll('\\', '/')));
  assert.deepEqual(who, ['js/main.js'], 'второй импорт os18.js не добавлять, см. шапку os18.js');
});

test('посылка по ссылке: строка на экране включения', () => {
  const all = ['track', 'cart', 'page', 'disk', 'save', 'fix'].map(t => parcelText(`#${t}=AbC_1`));
  assert.ok(all.every(Boolean));
  assert.equal(new Set(all).size, 6);
  for (const s of ['', '#', '#track', '#track=', '#en', '#garage=1', '#constructor=1', '#toString=1', '#track=%E0%A4', undefined]) assert.equal(parcelText(s), null, String(s));
});
