// node --test tools/test/hwsound.test.mjs
// Уровни всей схемы меряются в браузере (OfflineAudioContext), здесь — волны, расписания и то, что схема ничего не плодит.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../../zhelezo-os/static/js/wow/hwsound-core.js';

const SR = 22050;
const peak = d => d.reduce((m, x) => Math.max(m, Math.abs(x)), 0);

test('фон закольцован без щелчка: на шве скачок не больше обычного', () => {
  for (const [name, d] of [['розовый шум', H.pinkLoop(1.5, SR, 3)], ['шпиндель', H.spindleLoop(SR, 90)], ['дискета', H.floppyLoop(SR)]]) {
    let big = 0; for (let i = 1; i < d.length; i++) big = Math.max(big, Math.abs(d[i] - d[i - 1]));
    const seam = Math.abs(d[0] - d[d.length - 1]);
    assert.ok(seam <= big, `${name}: шов ${seam}, обычный скачок ${big}`);
    // и наклон на шве не ломается: берём середину между соседями
    assert.ok(Math.abs(d[1] - 2 * d[0] + d[d.length - 1]) <= 4 * big, name);
    assert.ok(Math.abs(H.rmsOf(d) - 0.2) < 1e-3, `${name}: RMS ${H.rmsOf(d)}`);
    assert.ok(Math.abs(d.reduce((a, b) => a + b, 0) / d.length) < 1e-3, `${name}: постоянной составляющей нет`);
  }
});
test('розовый шум склеен: через шов он плывёт так же плавно, как в середине', () => {
  const W = 40, mean = (d, i) => { let s = 0; for (let k = 0; k < W; k++) s += d[(i + k + d.length) % d.length]; return s / W; };
  let seam = 0, usual = 0;
  for (let seed = 1; seed <= 60; seed++) { const d = H.pinkLoop(0.6, 8000, seed); seam += (mean(d, 0) - mean(d, -W)) ** 2; for (let j = 1; j <= 20; j++) usual += (mean(d, j * 200) - mean(d, j * 200 - W)) ** 2 / 20; }
  assert.ok(seam < usual * 1.5, `на шве ${Math.sqrt(seam / 60)}, обычно ${Math.sqrt(usual / 60)}`);
});
test('шпиндель гудит на 90 Гц и гармониках', () => {
  const d = H.spindleLoop(SR, 90), pow = f => { let a = 0, b = 0; for (let i = 0; i < d.length; i++) { a += d[i] * Math.cos(2 * Math.PI * f * i / SR); b += d[i] * Math.sin(2 * Math.PI * f * i / SR); } return Math.hypot(a, b) / d.length; };
  for (const f of [90, 180, 360]) assert.ok(pow(f) > 20 * pow(f + 37), `${f} Гц`);
});
test('разовые звуки начинаются и кончаются тишиной и не зашкаливают', () => {
  const all = { реле: H.relayWave(SR), 'реле выкл': H.relayWave(SR, false), каретка: H.stepWave(SR), строка: H.lineWave(SR), бумага: H.feedWave(SR) };
  for (let k = 0; k < 6; k++) all['ход ' + k] = H.seekWave(SR, k / 5, k + 1);
  for (const [name, d] of Object.entries(all)) {
    assert.ok(d[0] === 0, name); assert.ok(Math.abs(d[d.length - 1]) < 0.01, `${name}: конец ${d[d.length - 1]}`);
    assert.ok(Math.abs(peak(d) - 0.9) < 1e-3, `${name}: пик ${peak(d)}`); assert.ok(d.every(Number.isFinite), name);
  }
  assert.ok(H.seekWave(SR, 1).length > H.seekWave(SR, 0).length, 'дальний ход длится дольше');
  assert.deepEqual(H.seekWave(SR, 0.5, 4), H.seekWave(SR, 0.5, 4), 'один и тот же ход звучит одинаково');
});
test('серия ходов: столько, сколько просили, по порядку и не сплошной кашей', () => {
  for (const n of [1, 3, 12, 40]) {
    const p = H.seekPlan(n, H.rng(n));
    assert.equal(p.length, n); assert.equal(p[0].at, 0);
    for (let i = 1; i < n; i++) assert.ok(p[i].at - p[i - 1].at >= 0.012, 'ходы не слипаются');
    assert.ok(p.every(x => Number.isInteger(x.kind) && x.kind >= 0 && x.kind < H.SEEK_KINDS && x.v > 0 && x.v <= 1));
  }
  assert.equal(H.seekPlan(1e9).length, 40); assert.equal(H.seekPlan(NaN).length, 1); assert.equal(H.seekPlan(-3).length, 1);
});
test('кулеры слушаются нагрузки, дроссели — кадров', () => {
  const idle = H.fanTarget({ cpu: 5 }), busy = H.fanTarget({ cpu: 90 }), fur = H.fanTarget({ cpu: 5, fur: true }), stress = H.fanTarget({ stress: true });
  assert.ok(idle < busy && idle < fur && fur < stress && stress <= 1 && idle >= 0.42);
  assert.equal(H.fanTarget({ cpu: NaN }), 0.42); assert.equal(H.fanTarget({ cpu: 1e6 }), H.fanTarget({ cpu: 100 }));
  assert.equal(H.coilTarget(30), 0); assert.ok(H.coilTarget(60) > 0 && H.coilTarget(60) < H.coilTarget(144)); assert.equal(H.coilTarget(1000), 1); assert.equal(H.coilTarget(undefined), 0);
});
test('настройки из хранилища: мусор не проходит', () => {
  assert.equal(H.cleanCfg(null).on, false, 'по умолчанию выключено');
  const c = H.cleanCfg({ on: 1, vol: 500, hdd: '9', fan: 33.4, coil: -1, floppy: NaN, x: 1 });
  assert.deepEqual(c, { ...H.DEFAULTS, fan: 33 });
  assert.equal(H.cleanCfg({ on: true }).on, true);
  assert.equal(H.loud(0), 0); assert.equal(H.loud(100), 1); assert.ok(H.loud(50) < 0.5);
});

// ------------------------------------------------------------------ схема на игрушечном WebAudio
function fakeCtx() {
  const log = { made: 0, started: 0, stopped: 0 };
  const param = () => ({ value: 0, calls: 0, cancelScheduledValues() { this.calls++; }, setTargetAtTime(v) { assert.ok(Number.isFinite(v)); this.calls++; this.last = v; }, setValueAtTime() { this.calls++; } });
  const node = extra => { log.made++; return { connect(to) { assert.ok(to, 'подключение в никуда'); return to; }, disconnect() {}, ...extra }; };
  const source = extra => node({ on: false, start() { assert.ok(!this.on); this.on = true; log.started++; }, stop() { if (this.on) { this.on = false; log.stopped++; } }, ...extra });
  const ctx = { sampleRate: 8000, currentTime: 0, log,
    createGain: () => node({ gain: param() }), createBiquadFilter: () => node({ frequency: param(), Q: param(), gain: param() }), createStereoPanner: () => node({ pan: param() }),
    createConstantSource: () => source({ offset: param() }), createOscillator: () => source({ frequency: param() }), createBufferSource: () => source({ playbackRate: param() }),
    createBuffer: (c, n) => { const d = new Float32Array(n); return { getChannelData: () => d, duration: n / 8000 }; } };
  return ctx;
}
test('фон: нагрузка, кадры и ползунки ничего не создают, выключение останавливает всё', () => {
  const ctx = fakeCtx(), rig = H.createRig(ctx, { out: true });
  rig.setLevels({ vol: 1, hdd: 1, fan: 1, coil: 1, floppy: 1, printer: 1 });
  rig.fans(true);
  const was = ctx.log.made;
  for (let i = 0; i < 500; i++) { ctx.currentTime += 2; rig.setRpm(i % 2); rig.setFps(i); rig.setLevels({ vol: i / 500, hdd: 1, fan: 0, coil: 1, floppy: 1, printer: 1 }); }
  assert.equal(ctx.log.made, was, 'фон создал новые узлы');
  assert.ok(rig.seek(5) > 0 && rig.floppy(900) >= 890 && rig.printer(2) > 1000 && rig.relay() > 0);
  assert.ok(ctx.log.made > was);
  rig.dispose();
  assert.equal(ctx.log.started, ctx.log.stopped, 'остались живые источники');
  const end = ctx.log.made; rig.seek(5); rig.relay(); assert.equal(ctx.log.made, end, 'после разборки схема молчит');
});
test('очередь головок не копится: тысяча просьб подряд не превращается в минуту треска', () => {
  const ctx = fakeCtx(), rig = H.createRig(ctx, { out: true });
  let n = 0; for (let i = 0; i < 1000; i++) if (rig.seek(6, { r: H.rng(i + 1) })) n++;
  assert.ok(n < 20, `принято ${n}`); assert.ok(rig.nodes < 180);
});
