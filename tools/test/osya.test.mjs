// Ося: то, что проверяется без браузера. Сцены и мышь — живым прогоном (tools/smoke.mjs)
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
const dir = fileURLToPath(new URL('../../zhelezo-os/static/', import.meta.url)), read = f => fs.readFileSync(dir + f, 'utf8'), load = f => import('data:text/javascript,' + encodeURIComponent(read('js/wow/' + f).replace(/^import .*$/gm, '')));
const body = read('js/wow/osya-body.js'), OWN = ['osya', 'osya-body', 'osya-art', 'osya-rig', 'osya-poses', 'osya-lines', 'osya-mood', 'osya-winter'].map(f => `js/wow/${f}.js`), wx = read('js/wow/osya-wx.js'), aside = read('js/wow/osya-aside.js');

test('каждая реплика, которую она просит, написана, и ни одна не лежит зря', async () => {
  const { LINES } = await load('osya-lines.js'); Object.assign(LINES, ...[wx, aside].map(t => new Function('LINES', t.match(/Object\.assign\(LINES, \{[\s\S]*?\n\}\);/)[0])(LINES))); const code = body + wx + aside, used = new Set([...code.matchAll(/\b(?:say|word)\(([^;]*?)\)/g)].flatMap(m => [...m[1].matchAll(/'(\w+)'/g)].map(x => x[1])));
  for (const k of ['storm', 'kick']) used.add(k);
  for (const k of Object.keys(LINES)) { assert.ok(used.has(k) || code.includes(`'${k}'`), `реплика «${k}» нигде не звучит`); assert.ok(LINES[k].length && LINES[k].every(x => x.length <= 70), `${k}: длинновато для пузыря`); }
  for (const k of used) if (/^[a-z]+$/.test(k) && !['many', 'free'].includes(k)) assert.ok(LINES[k], `просит реплику «${k}», а её нет`);
  const all = Object.values(LINES).flat(); assert.equal(new Set(all).size, all.length, 'реплики повторяются');
});
test('позы знают только те суставы, что есть у скелета', async () => {
  const { POSES } = await load('osya-poses.js'), rest = new Set(read('js/wow/osya-rig.js').match(/export const REST = \{(.*?)\};/s)[1].match(/\b[a-z]+(?=:)/gi));
  for (const [n, p] of Object.entries(POSES)) for (const k of Object.keys(p)) assert.ok(rest.has(k) || k === 'floor', `${n}: неизвестный сустав «${k}»`);
});
test('локти гнутся по-человечески: рука висит — наружу от тела, вытянута или поднята — вниз', async () => {
  const { POSES } = await load('osya-poses.js'), src = read('js/wow/osya-rig.js'), { elbow, bend } = await import('data:text/javascript,' + encodeURIComponent(src.match(/function bend[\s\S]*?\n\}/)[0].replace('function', 'export function') + '\n' + src.match(/export const elbow = .*/)[0]));
  for (const [n, p] of Object.entries({ ...POSES, stand: { hl: [-27, -11], hr: [27, -11] } })) for (const [h, s] of [['hl', -1], ['hr', 1]]) if (p[h]) {
    const [x, y] = p[h], dx = x - s * 16, dy = y + 36, q = bend(s * 16, -36, x, y, 14, elbow(dx, dy, s)), mid = [(s * 16 + q.ex) / 2, (q.ey - 36) / 2];
    if (dy > Math.abs(dx) * 1.4) assert.ok((q.mx - mid[0]) * s > -0.01, `${n}, ${h}: локоть внутрь`); else assert.ok(q.my - mid[1] > -0.01, `${n}, ${h}: локоть вверх`);
  }
});
test('настроение: около середины ничего не меняет, в крайности не уходит, сутки прогула переживает', async () => {
  const M = await load('osya-mood.js'), s = M.fresh(0); for (const k of ['roam', 'rest', 'chore', 'tea', 'yawn']) assert.equal(M.weight(s, k), 1);
  for (let i = 1; i < 400; i++) { M.step(s, { now: i * 9e5, hour: i % 24, asleep: i % 7 === 0, music: i % 5 === 0 }); if (i % 3 === 0) M.touch(s, 'pet', i * 9e5); for (const k of ['energy', 'boredom', 'affection']) assert.ok(s[k] >= 5 && s[k] <= 100 && Number.isFinite(s[k]), `${k} = ${s[k]}`); }
  for (const k of ['roam', 'yawn']) { const w = M.weight({ energy: 5, boredom: 85, affection: 30 }, k); assert.ok(w >= 0.4 && w <= 2.5); }
});
test('зимнее: по календарю и градусам; у горячего стресс-теста верхнее снимается', async () => {
  const { winterWear: w, snowOn } = await load('osya-winter.js'), at = (month, temp, x = {}) => w({ month, temp, ...x }).join(' ');
  assert.equal(at(6, 20), ''); assert.equal(at(6, undefined), ''); assert.equal(at(0, 4), 'coat'); assert.equal(at(3, 4), ''); assert.equal(at(0, 9), ''); assert.equal(at(0, undefined), 'coat mittens uggs');
  assert.equal(at(3, -1), 'coat mittens uggs'); assert.equal(at(0, -12), 'coat mittens uggs muffs steam'); assert.equal(at(0, -12, { hot: true }), 'uggs'); assert.equal(at(0, 3, { falling: true }), 'coat uggs');
  assert.deepEqual([0, 46, 131].map(snowOn), [0, 1, 2]);
});
test('гардероб общий: рисунок каждой вещи Сервер-тян есть в её портрете, и Ося берёт его оттуда', () => {
  const av = read('js/avatar.js'), ids = [...read('js/apps/pet.js').matchAll(/\{ id: '(\w+)', icon: '[^']*', name:/g)].map(m => m[1]), rig = read('js/wow/osya-rig.js'); assert.ok(ids.length >= 14);
  for (const id of ids) assert.ok(av.includes(`data-o="${id}"`) || id === 'gold' && rig.includes("includes('gold')"), `вещь «${id}» Ося надеть не сможет`);
  assert.match(rig, /closet\.innerHTML = avatarSVG\(\)/);
});
test('лёгкость: вся она с рисунком — до 36 КБ в gzip, без картинок, без CSS-анимаций, один rAF и один таймер', () => {
  const kb = [...OWN, 'css/osya.css'].reduce((s, f) => s + zlib.gzipSync(read(f), { level: 9 }).length, 0) / 1024; console.log(`  ${kb.toFixed(1)} КБ gzip`); assert.ok(kb <= 36, `${kb.toFixed(1)} КБ`);
  assert.ok(!/animation|@keyframes/.test(read('css/osya.css'))); assert.ok(!/url\(|data:image|<image/.test(OWN.map(read).join('')));
  assert.equal(body.match(/requestAnimationFrame\(/g).length, 1); assert.ok(!/setInterval\(/.test(body));
});
test('погодный реквизит лежит отдельно, скачивается только в непогоду и своих часов не заводит', () => {
  const kb = zlib.gzipSync(wx, { level: 9 }).length / 1024; console.log(`  погода: ${kb.toFixed(1)} КБ gzip`); assert.ok(kb <= 6, `${kb.toFixed(1)} КБ`);
  assert.ok(!/setTimeout|setInterval|requestAnimationFrame|<image|url\(/.test(wx)); assert.ok(!/^import .*osya-wx/m.test(body)); assert.match(body, /import\('\.\/osya-wx\.js'\)/);
});
test('как уступать место заказу — отдельный файл: вместе с Верстаком, без своих часов', () => {
  const kb = zlib.gzipSync(aside, { level: 9 }).length / 1024; console.log(`  заказ: ${kb.toFixed(1)} КБ gzip`); assert.ok(kb <= 6, `${kb.toFixed(1)} КБ`);
  assert.ok(!/setTimeout|setInterval|requestAnimationFrame/.test(aside)); const os = read('js/wow/osya.js'); assert.ok(!/osya-aside/.test(body.replace(/\/\/.*$/gm, '')) && !/^import .*osya-aside/m.test(os)); assert.match(os, /'workshop'[\s\S]{0,120}import\('\.\/osya-aside\.js'\)/);
});
test('наряд по погоде: дождь — зонтик, близкий удар — коробка, метель — плед и сугроб', async () => {
  const { coverFor: c, tooClose: t, isDen } = await import('data:text/javascript,' + encodeURIComponent('const INK = 0, LINES = {};' + wx.replace(/^import .*$/gm, '')));
  assert.deepEqual(['rain', 'sleet', 'storm', 'blizzard', 'heat', '', 'snow'].map(k => c(k, false)), ['brella', 'brella', 'brella', 'plaid', 'heat', '', '']);
  assert.equal(c('storm', true), 'box'); assert.equal(c('blizzard', true), 'heap'); assert.equal(c('rain', true), 'brella'); assert.ok(isDen('box') && isDen('heap') && !isDen('plaid') && !isDen(''));
  assert.deepEqual([[0, 0.1], [1, 0.2], [1, 0.9], [2, 0.9]].map(([i, dist]) => t({ i, dist })), [false, true, false, true]);
});
test('старт она не задерживает: до появления стола её тело не скачивают', () => {
  assert.ok(!/^import .*osya-(?!winter)/m.test(read('js/wow/osya.js'))); assert.match(read('js/wow/osya.js'), /await import\('\.\/osya-body\.js'\)/);
});
