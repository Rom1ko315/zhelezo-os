// node --test tools/test/unsaved.test.mjs
// Браузер переспрашивает при уходе, только пока есть что терять, и никогда — когда страницу перезагружает сама ЖелезоOS.
import test from 'node:test';
import assert from 'node:assert/strict';

const on = new Set();
globalThis.addEventListener = (ev, fn) => { assert.equal(ev, 'beforeunload'); on.add(fn); };
globalThis.removeEventListener = (ev, fn) => on.delete(fn);
let stale = false;
globalThis.zosWorld = { stale: () => stale };
const { hold, unsaved } = await import('../../zhelezo-os/static/js/unsaved.js');
const leave = () => { const e = { asked: false, preventDefault() { this.asked = true; } }; for (const f of on) f(e); return e.asked; };

test('переспрашивает, пока держит хоть кто-то, и отпускает без следа', () => {
  const note = {}, bench = {};
  assert.equal(leave(), false); assert.equal(on.size, 0);
  hold(note, true); hold(note, true); hold(bench, true);
  assert.equal(on.size, 1); assert.ok(leave() && unsaved());
  hold(note, false); assert.ok(leave(), 'ремонт ещё идёт');
  hold(bench, false); hold(bench, false);
  assert.equal(on.size, 0, 'слушатель снят'); assert.equal(leave() || unsaved(), false);
});
test('мир меняется — страница уходит без вопросов', () => {
  hold('x', true); stale = true;
  assert.equal(leave(), false);
  stale = false; assert.equal(leave(), true);
  hold('x', false);
});
