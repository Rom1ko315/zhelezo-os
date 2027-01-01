// Сборочный стол в объёме: любой набор деталей рисуется, узлов не больше, чем помнит шейдер
import test from 'node:test';
import assert from 'node:assert/strict';
const { buildTable } = await import('../../zhelezo-os/static/js/wow/case3d-core.js'), { PARTS, ORDER } = await import('../../zhelezo-os/static/js/pcparts.js');
test('стол рисует любой набор: пустой, неполный, несовместимый', () => {
  const sets = [{}]; let x = 5; const R = () => (x = x * 48271 % 2147483647) / 2147483647;
  for (const k of ORDER) for (const p of PARTS[k].items) sets.push({ [k]: p.id });
  for (let i = 0; i < 250; i++) { const b = {}; for (const k of ORDER) if (R() < 0.75) b[k] = PARTS[k].items[R() * PARTS[k].items.length | 0].id; sets.push(b); }
  for (const b of sets) for (const cat of [false, true]) { const s = buildTable(b, { cat, high: false }); assert.ok(s, JSON.stringify(b)); assert.ok(s.index.length > 0 && s.base.length <= 38, JSON.stringify(b)); }
});
