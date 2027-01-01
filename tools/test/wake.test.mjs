// node --test tools/test/wake.test.mjs
// Гость будит заставку, а под ней открыт вопрос «Сбросить всё?»: ни клавиша, ни палец, ни мышь не должны до него дойти.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { wakeGate } from '../../zhelezo-os/static/js/wow/wake-core.js';

// keep: заставкой рулят стрелками (лабиринт), они её не закрывают
function rig({ on = true, keep = () => false } = {}) {
  const s = { on, t: 1000, seen: [] };
  const gate = wakeGate({ covered: () => s.on, now: () => s.t, wake: e => { s.seen.push(e.type); if (s.on && !keep(e)) s.on = false; } });
  s.gate = gate;
  s.fire = (type, more = {}) => {
    const e = { type, cancelable: true, isTrusted: true, stop: false, off: false, stopPropagation() { this.stop = true; }, preventDefault() { this.off = true; }, ...more };
    gate(e);
    return e.stop ? (e.off ? 'погашено' : 'не пущено') : 'дошло';
  };
  s.key = (type, code, more) => s.fire(type, { code, key: code, ...more });
  return s;
}

test('клавиша, разбудившая заставку, гасится вместе с повторами и отпусканием, следующая — живая', () => {
  for (const code of ['Enter', 'Space', 'Escape', 'KeyA']) {
    const s = rig();
    assert.equal(s.key('keydown', code), 'погашено');
    assert.equal(s.on, false);
    s.t += 600;
    assert.equal(s.key('keydown', code, { repeat: true }), 'погашено', 'держат дальше');
    assert.equal(s.key('keyup', code), 'погашено');
    s.t += 300;
    assert.equal(s.key('keydown', code), 'дошло');
    assert.equal(s.key('keyup', code), 'дошло');
  }
});
test('палец: клик приходит после того, как заставка исчезла, и до кнопки не доходит', () => {
  const s = rig();
  for (const ev of ['pointerdown', 'touchstart']) assert.notEqual(s.fire(ev), 'дошло', ev);
  assert.equal(s.on, false);
  s.t += 900;                                  // палец держали почти секунду
  for (const ev of ['pointerup', 'touchend', 'mousedown', 'mouseup', 'click']) assert.notEqual(s.fire(ev), 'дошло', ev);
  s.t += 500;
  for (const ev of ['pointerdown', 'touchstart', 'pointerup', 'touchend', 'mousedown', 'mouseup', 'click']) assert.equal(s.fire(ev), 'дошло', ev);
});
test('мышь: дёрнули и тут же щёлкнули, двойной щелчок, правая кнопка', () => {
  const s = rig(), click = () => ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'].map(ev => s.fire(ev));
  assert.equal(s.fire('pointermove'), 'дошло');
  s.t += 150;
  assert.ok(click().every(x => x === 'погашено'));
  s.t += 200;
  assert.ok([...click(), s.fire('dblclick')].every(x => x === 'погашено'), 'второй щелчок двойного');
  s.t += 1000;
  assert.ok(click().every(x => x === 'дошло'));
  const r = rig();
  assert.ok(['pointerdown', 'pointerup', 'contextmenu'].every(ev => r.fire(ev) === 'погашено'));
});
test('лабиринт: клавиши руля заставку не закрывают и под неё не проходят', () => {
  const s = rig({ keep: e => /^Arrow|^Key[WASD]/.test(e.code) });
  for (const code of ['ArrowUp', 'KeyW', 'ArrowUp']) { assert.equal(s.key('keydown', code), 'погашено'); assert.equal(s.key('keyup', code), 'погашено'); }
  assert.equal(s.on, true);
  assert.equal(s.key('keydown', 'Escape'), 'погашено');
  assert.equal(s.on, false);
});
test('без заставки страж ничего не трогает, но о госте сообщает', () => {
  const s = rig({ on: false });
  for (const ev of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'wheel', 'pointermove']) assert.equal(s.fire(ev), 'дошло');
  assert.equal(s.key('keydown', 'Enter'), 'дошло'); assert.equal(s.key('keyup', 'Enter'), 'дошло');
  assert.deepEqual(s.seen, ['pointerdown', 'wheel', 'pointermove', 'keydown']);
});
test('клавиши браузера не отбираем, а вставку и отмену под заставкой — да', () => {
  for (const [code, more] of [['F5'], ['KeyR', { ctrlKey: true }], ['ArrowLeft', { altKey: true }]]) assert.equal(rig().key('keydown', code, more), 'не пущено', code);
  for (const code of ['KeyV', 'KeyZ', 'Enter']) assert.equal(rig().key('keydown', code, { ctrlKey: true }), 'погашено', code);
});
test('разбудил мышью и сразу нажал Enter: клик от клавиши живой', () => {
  const s = rig();
  for (const ev of ['pointerdown', 'pointerup', 'click']) assert.equal(s.fire(ev), 'погашено');
  s.t += 450;
  assert.equal(s.key('keydown', 'Enter'), 'дошло');
  assert.equal(s.fire('click'), 'дошло');
});
test('клик из программы — не гость; забытая клавиша не залипает', () => {
  const s = rig();
  s.fire('pointerdown'); s.fire('pointerup');
  assert.equal(s.fire('click', { isTrusted: false }), 'дошло');
  const k = rig();
  k.key('keydown', 'Enter'); k.gate.forget(); k.t += 500;
  assert.equal(k.key('keyup', 'Enter'), 'дошло');
  assert.equal(k.key('keydown', 'Enter'), 'дошло');
});

test('страж висит на окне в фазе захвата и раньше программ', () => {
  const read = f => fs.readFileSync(new URL('../../zhelezo-os/static/js/' + f, import.meta.url), 'utf8');
  assert.match(read('desktop.js'), /^for \(const ev of WATCH\) addEventListener\(ev, gate, \{ capture: true/m);
  const main = read('main.js');
  assert.ok(main.indexOf("'./desktop.js'") < main.indexOf("'./apps/"), 'desktop.js подключён раньше программ');
});
