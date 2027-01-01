// «Контроллер»: процессор NDS32 на JavaScript ведёт себя так же, как эталонный эмулятор, а экран рисует то, что положено
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
const W = '../../zhelezo-os/static/js/wow/', C = await import(W + 'ec-core.js'), B = await import(W + 'ec-blob.js'), D = await import(W + 'ec-screen.js'), { MODE, KEYS } = C;
const sha = b => createHash('sha256').update(b).digest('hex'), ref = JSON.parse(fs.readFileSync(new URL('./gold/ec-ref.json', import.meta.url), 'utf8'));
const rig = () => { const c = new C.Chip(B.blob()); return { c, go(keys, n) { c.release(); for (const k of keys) c.key(...KEYS[k], true); for (let i = 0; i < n; i++) c.tick(); c.release(); } }; };

test('машинный код — ровно тот, что прошит в ноутбук', () => { const b = B.blob(); assert.equal(b.length, B.SIZE); assert.equal(sha(b), B.SHA256); assert.equal(B.SHA256, '92cff88c85dfb0a791ced36e259bc34d28d0cd68b23031e95da1f2c402704143'); });
test('память совпадает с эталонным эмулятором на всех играх и режимах, команда в команду', () => {
  const c = new C.Chip(B.blob()); c.temp = 0; c.led = 0; let n = 0; const modes = new Set();
  for (const [keys, count] of ref.script) for (let i = 0; i < count; i++) { c.release(); for (const k of keys) c.key(...KEYS[k.toLowerCase()], true); c.tick(); modes.add(c.mode); if (++n % ref.every === 0) assert.equal(sha(c.mem.subarray(0x80900, 0x80e00)).slice(0, 16), ref.hash[n / ref.every - 1], `вызов ${n}`); }
  assert.equal(c.executed, ref.executed); for (const m of ['OFF', 'TITLE', 'PLAY', 'WIRE', 'SHORTED', 'DHRY', 'MORSE', 'SHELL']) assert.ok(modes.has(MODE[m]), m); assert.deepEqual([C.panel(c).test, C.panel(c).wrong, C.panel(c).total], [4, 0, 18400]);
});
test('каждая команда блоба разбирается, незнакомая останавливает, а не пропускается', () => {
  const m = new Uint8Array(0x20000); m.set(B.blob(), C.BASE); let pc = C.BASE, n = 0; while (pc < 0x1be64) { pc += C.decode(m, pc)[4]; n++; } assert.equal(pc, 0x1be64); assert.ok(n > 3500); assert.throws(() => C.decode(new Uint8Array([0x7e, 0, 0, 0]), 0), /неизвестная команда/);
  const c = new C.Chip(new Uint8Array([0x48, 0, 0, 0])); assert.throws(() => c.tick(), /завис/); assert.throws(() => new C.Chip(new Uint8Array([0x44, 0, 0, 0, 0x14, 0, 0, 0])).tick(), /мимо памяти/, 'запись в прошивку');
});
test('P и G будят, температура ставит на паузу, Esc усыпляет, лампа после морзянки снова горит', () => {
  const { c, go } = rig(); go(['p'], 400); assert.equal(c.mode, MODE.OFF); go(['p', 'g'], 215); assert.equal(c.mode, MODE.TITLE); go([], 12); go(['enter'], 8); assert.equal(c.mode, MODE.PLAY); c.temp = 95; go([], 8); assert.equal(c.mode, MODE.COOL); const t = c.seq; go(['w'], 400); assert.equal(c.seq, t); c.temp = 50; go([], 8); assert.equal(c.mode, MODE.PLAY); go(['esc'], 4); assert.equal(c.mode, MODE.OFF);
  go(['p', 'g'], 215); go([], 12); go(['m'], 8); assert.equal(c.mode, MODE.MORSE); go([], 2000); assert.ok(c.edges > 10); go(['esc'], 4); assert.equal(c.led & 1, 1);
});
test('экран рисуется в каждом режиме и не выходит за края', () => {
  const s = D.createScreen(), { c, go } = rig(), seen = new Map(), look = () => { s.draw(c, 20, { fps: 22, hz: 200 }, 100000); assert.equal(s.px.length, D.W * D.H); const k = sha(new Uint8Array(s.px.buffer)); assert.ok(new Set(s.px).size > 2, `режим ${c.mode}`); return k; };
  const shot = () => seen.set(c.mode, look()); shot(); go(['p', 'g'], 215); go([], 40); shot(); go(['enter'], 8); go([], 40); shot(); for (let i = 0; i < 60; i++) { go([['w'], ['w', 'left'], ['space', 'right'], ['s', 'd']][i % 4], 40); look(); } for (const m of ['DEAD', 'WIN']) { c.mem[C.MODE_AT] = MODE[m]; go([], 24); shot(); assert.equal(c.mode, MODE[m]); }
  go(['esc'], 4); go(['p', 'g'], 215); go([], 12); go(['tab'], 8); go([], 40); shot(); go([], 1600); shot(); go(['tab'], 8); go([], 12); go(['c'], 8); go([], 8); shot(); go(['esc'], 4); go(['p', 'g'], 215); go([], 12); go(['d'], 8); shot(); assert.ok(seen.size >= 8); assert.equal(new Set(seen.values()).size, seen.size, 'режимы выглядят по-разному');
});
