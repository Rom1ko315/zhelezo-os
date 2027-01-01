// Мультивселенная вкладок: протокол передачи кота проверяется на выдуманных часах и очень плохом канале.
// Запуск: node --test tools/test/multi.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createMulti, parse, sideOf, neighbour, arguePlan, argueLines, ARGUE_PARTS, FACES, TIMES, PROTO } from '../../zhelezo-os/static/js/wow/multi-core.js';

const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const INFO = { vis: true, x: 0, y: 0, w: 800, h: 600, cat: true, pet: false };

// Мир: общие часы, события по порядку, канал с задержкой, потерями, дублями и перестановками; окна можно морозить и убивать
function world({ seed = 1, delay = [1, 20], loss = 0, dup = 0, filter = null, census = false } = {}) {
  const rand = rng(seed), heap = [], tabs = [];
  let now = 1000, ord = 0;
  const at = (t, fn) => { const e = { t, o: ++ord, fn, off: false }; heap.push(e); return e; };
  const W = {
    tabs, rand, get now() { return now; }, loss, dup, filter,
    owners: () => tabs.filter(t => t.alive && t.core.has('cat')),
    run(ms, each) {
      const end = now + ms;
      for (;;) {
        let k = -1;
        for (let i = 0; i < heap.length; i++) if (!heap[i].off && heap[i].t <= end && (k < 0 || heap[i].t < heap[k].t || (heap[i].t === heap[k].t && heap[i].o < heap[k].o))) k = i;
        if (k < 0) break;
        const [e] = heap.splice(k, 1);
        now = Math.max(now, e.t); e.fn(); each?.();
      }
      for (let i = heap.length - 1; i >= 0; i--) if (heap[i].off) heap.splice(i, 1);
      now = end;
    },
    tab(info = {}, { want = true, answer, random } = {}) {
      const tab = { alive: true, frozen: false, backlog: [], log: [], got: [], sinks: new Set(), slow: 0 };
      // замёрзшая вкладка копит и таймеры, и сообщения, а потом получает всё разом
      const gate = fn => { if (!tab.alive) return; if (tab.frozen) tab.backlog.push(fn); else fn(); };
      tab.gate = gate;
      tab.core = createMulti({
        connect(receive) {
          tab.sinks.add(receive);
          return {
            post(m) {
              if (!tab.alive) return;
              const s = structuredClone(m);
              for (const o of tabs) for (const sink of o === tab ? [] : o.sinks) {
                if (W.filter && !W.filter(s, tab, o)) continue;
                for (let n = rand() < W.dup ? 2 : 1; n--;) if (rand() >= W.loss) at(now + delay[0] + rand() * (delay[1] - delay[0]), () => o.gate(() => o.sinks.has(sink) && sink(structuredClone(s))));
              }
            },
            close() { tab.sinks.delete(receive); },
          };
        },
        clock: { now: () => now, set: (fn, ms) => at(now + Math.max(ms, tab.slow), () => gate(fn)), clear: e => { e.off = true; } },
        random: random || rng(seed * 1000 + tabs.length), info: { ...INFO, ...info },
        on: (name, d) => {
          // перепись вкладок ведёт сам браузер (Web Locks), она точна
          if (name === 'born') { if (census) tab.core.expect(tabs.filter(t => t.alive && t.core.running).map(t => t.core.id)); } else tab.log.push([name, d?.why, d?.data]);
        }, answer: answer || ((t, d) => { tab.got.push([t, d]); return true; }),
      });
      tab.freeze = () => { tab.frozen = true; };
      tab.thaw = () => { if (!tab.frozen) return; tab.frozen = false; const list = tab.backlog; tab.backlog = []; for (const fn of list) { if (tab.frozen) tab.backlog.push(fn); else fn(); } };
      tab.kill = () => { tab.alive = false; tab.sinks.clear(); };
      tabs.push(tab);
      if (want) tab.core.want('cat', true);
      tab.core.start();
      return tab;
    },
  };
  return W;
}
const one = (w, text) => assert.equal(w.owners().length, 1, text);
const most = (w, text) => () => assert.ok(w.owners().length <= 1, `${text}: два кота в ${w.now}`);

test('одно окно: кот появляется сам; второе окно его не отбирает', () => {
  const w = world(), a = w.tab();
  w.run(2000); one(w); assert.ok(a.core.has('cat'));
  const b = w.tab();
  w.run(5000, most(w)); assert.ok(a.core.has('cat')); assert.equal(b.core.where('cat'), 'away');
  assert.equal(a.core.peers().length, 1); assert.equal(b.core.peers()[0].w, 800);
});

test('передача: подарок доходит, кот ровно у получателя', () => {
  const w = world(), a = w.tab(), b = w.tab();
  w.run(3000);
  const [from, to] = a.core.has('cat') ? [a, b] : [b, a];
  assert.equal(from.core.give('cat', to.core.id, { side: 'left', y: 321 }), true);
  assert.equal(from.core.has('cat'), false); assert.equal(from.core.where('cat'), 'flying');
  assert.equal(from.core.give('cat', to.core.id, {}), false, 'второй раз отдать нечего');
  w.run(100, most(w));
  assert.ok(to.core.has('cat'));
  assert.deepEqual(to.log.findLast(x => x[0] === 'gain').slice(1), ['give', { side: 'left', y: 321, x: 0, v: 0 }]);
  assert.equal(from.log.at(-1)[1], 'given');
});

test('потеря подтверждения не раздваивает кота', () => {
  const w = world(), a = w.tab(), b = w.tab();
  w.run(3000);
  const [from, to] = a.core.has('cat') ? [a, b] : [b, a];
  w.filter = (m, src) => src !== to;                          // от получателя не слышно ничего
  from.core.give('cat', to.core.id, {});
  w.run(6000, most(w));
  assert.ok(to.core.has('cat')); assert.equal(from.core.where('cat'), 'flying');
  w.filter = null;
  w.run(1000, most(w)); one(w); assert.equal(from.core.where('cat'), 'away');
  assert.equal(to.log.filter(x => x[0] === 'gain').length, 1, 'повторы письма не дают второго прыжка');
});

test('получатель закрылся посреди прыжка: кот возвращается', () => {
  for (const bye of [true, false]) {
    const w = world({ delay: [30, 40] }), a = w.tab(), b = w.tab();
    w.run(3000);
    const [from, to] = a.core.has('cat') ? [a, b] : [b, a];
    from.core.give('cat', to.core.id, { y: 7 });
    w.run(10);
    if (bye) to.core.stop(); else to.kill();
    w.run(bye ? 1500 : TIMES.seen.dead + 2000, most(w));
    assert.ok(from.core.has('cat')); assert.deepEqual(from.log.findLast(x => x[0] === 'gain').slice(1), ['back', { y: 7, x: 0, v: 0 }]);
  }
});

test('получатель взял, передал третьему и закрылся, а отправитель этого не слышал', () => {
  const w = world(), a = w.tab(), b = w.tab({}, { want: false }), c = w.tab({}, { want: false });
  w.run(3000); assert.ok(a.core.has('cat'));
  b.core.want('cat', true); c.core.want('cat', true);
  w.filter = (m, src, dst) => dst !== a || m.k === 'bye' || m.k === 'no' || m.k === 'ok';
  a.core.give('cat', b.core.id, {}); w.run(60);
  assert.ok(b.core.has('cat'));
  b.core.give('cat', c.core.id, {}); w.run(60);
  assert.ok(c.core.has('cat'));
  b.core.stop();
  w.run(4000, most(w));
  w.filter = null; w.run(3000, most(w));
  one(w); assert.ok(c.core.has('cat'));
});

test('отказ: сосед не хочет кота — тот прыгает назад', () => {
  const w = world(), a = w.tab(), b = w.tab({}, { want: false });
  w.run(3000);
  a.core.give('cat', b.core.id, { side: 'left' });
  w.run(200, most(w));
  assert.ok(a.core.has('cat')); assert.equal(a.log.at(-1)[1], 'back');
  b.core.want('cat', true);
  a.core.give('cat', b.core.id, {}); w.run(200, most(w));
  assert.ok(b.core.has('cat'), 'после отказа следующая передача работает');
});

test('хозяин закрыт — кота подбирают; перезагрузка вкладки — новое имя', () => {
  const w = world(), a = w.tab(), b = w.tab();
  w.run(3000);
  const [from, to] = a.core.has('cat') ? [a, b] : [b, a], was = from.core.id;
  from.core.stop(); w.run(1500, most(w)); assert.ok(to.core.has('cat'));
  from.core.start(); w.run(3000, most(w));
  assert.notEqual(from.core.id, was); one(w); assert.equal(to.core.peers().length, 1);
});

test('вкладка в фоне тикает раз в минуту: её не хоронят, и кот у неё остаётся', () => {
  const w = world(), a = w.tab();
  w.run(2000);
  const b = w.tab(); w.run(2000);
  a.core.setInfo({ vis: false }); a.slow = 1000; w.run(5 * 60000, most(w)); a.slow = 60000;
  w.run(20 * 60000, most(w));
  assert.equal(b.core.peers().length, 1); assert.ok(a.core.has('cat'));
  assert.equal(a.log.filter(x => x[0] === 'lose').length, 0);
});

test('замёрзший хозяин: кота забирают, проснувшийся двойника не показывает', () => {
  for (const vis of [true, false]) {
    const w = world(), a = w.tab(); w.run(2000);
    const b = w.tab(); w.run(2000); assert.ok(a.core.has('cat'));
    a.core.setInfo({ vis }); w.run(1000);
    a.freeze(); w.run(130000, most(w)); assert.ok(b.core.has('cat'));
    const was = a.core.id;
    a.thaw(); w.run(5000, most(w));
    one(w); assert.ok(b.core.has('cat')); assert.notEqual(a.core.id, was);
  }
});

test('окна не слышали друг друга: после встречи остаётся один кот', () => {
  const w = world({ filter: () => false }), a = w.tab(), b = w.tab();
  w.run(3000); assert.equal(w.owners().length, 2);
  w.filter = null; w.run(3000); one(w);
  w.run(20000, most(w)); one(w);
  assert.equal(a.core.peers().length + b.core.peers().length, 2);
});

test('просьба выполняется один раз, даже если ответы теряются; мёртвый сосед — честное «не знаю»', async () => {
  for (let seed = 1; seed <= 20; seed++) {
    const w = world({ dup: 0.5, loss: 0.5, seed }), a = w.tab(), b = w.tab();
    w.run(5000);
    const yes = a.core.call(b.core.id, 'file', { id: 'f1', y: 5, x: 6, evil: 1 });
    w.run(5000); assert.equal(await yes, true);
    assert.deepEqual(b.got, [['file', { id: 'f1', y: 5, x: 6 }]]);
    const no = a.core.call(b.core.id, 'say', { plan: [0], n: 1 });
    b.kill(); w.run(20000); assert.equal(await no, undefined);
  }
});

// письма, посланные напрямую: что ответит окно
const replay = (w, tab, m) => { const sent = new Map(); w.filter = (x, src) => { if (src === tab) sent.set(x.n, x.k); return true; }; for (const sink of [...tab.sinks]) sink(m); w.filter = null; return [...sent.values()]; };
const env = (from, n, more) => ({ p: 'zos-multi', v: PROTO, id: from, n, s: INFO, o: [], ...more });

test('письмо, от которого отказались, не оживает; дубль взятого подтверждается, даже если кот уже ушёл дальше', () => {
  const w = world(), a = w.tab(), b = w.tab({}, { want: false }), c = w.tab({}, { want: false });
  w.run(3000);
  let letter = null;
  w.filter = m => { if (m.k === 'give') letter = structuredClone(m); return true; };
  a.core.give('cat', b.core.id, {}); w.run(300); w.filter = null;
  b.core.want('cat', true);
  assert.deepEqual(replay(w, b, letter), ['nope']); assert.equal(b.core.has('cat'), false); assert.ok(a.core.has('cat'));
  // теперь берёт, а подтверждение теряется; кот уходит к третьему, которого отправитель не слышит
  c.core.want('cat', true);
  w.filter = (m, src, dst) => dst !== a;
  a.core.give('cat', b.core.id, {}); w.run(60); b.core.give('cat', c.core.id, {}); w.run(60);
  assert.ok(c.core.has('cat'));
  w.filter = (m, src, dst) => dst !== a || src === b;
  w.run(2000, most(w)); assert.equal(a.core.where('cat'), 'nobody'); assert.ok(c.core.has('cat'));
});

test('хозяин не соглашается на чужую заявку, а обещанный номер второй раз не уступают', () => {
  const v = world(), a = v.tab(); v.tab({}, { want: false }); v.run(3000); assert.ok(a.core.has('cat'));
  assert.deepEqual(replay(v, a, env('чужой', 1, { k: 'claim', i: 'cat', e: 50 })), ['no']);
  const w = world(), b = w.tab({}, { want: false }); w.tab({}, { want: false }); w.run(3000);
  assert.deepEqual(replay(w, b, env('первый', 1, { k: 'claim', i: 'cat', e: 60 })), ['ok']);
  assert.deepEqual(replay(w, b, env('второй', 1, { k: 'claim', i: 'cat', e: 60 })), ['no']);
  assert.deepEqual(replay(w, b, env('первый', 2, { k: 'claim', i: 'cat', e: 60 })), ['ok'], 'тому же — можно повторить');
  b.core.want('cat', true);
  assert.deepEqual(replay(w, b, env('третий', 1, { k: 'give', to: b.core.id, i: 'cat', e: 60, d: {} })), ['nope']);
  assert.equal(b.core.has('cat'), false);
});

test('две одновременные передачи навстречу и предметы друг другу не мешают', () => {
  const w = world(), a = w.tab(), b = w.tab();
  a.core.want('bolt', true); w.run(3000); b.core.want('bolt', true); w.run(1000);
  if (!b.core.has('cat')) { a.core.give('cat', b.core.id, {}); w.run(200); }
  assert.ok(b.core.has('cat') && a.core.has('bolt'));
  a.core.give('bolt', b.core.id, {}); b.core.give('cat', a.core.id, {});
  w.run(300);
  assert.ok(a.core.has('cat') && b.core.has('bolt') && !a.core.has('bolt') && !b.core.has('cat'));
});

test('expect: новичок ждёт молчуна, пока могут действовать его права; закрыли молчуна — не ждёт', () => {
  const w = world(), a = w.tab(); a.core.expect(['кто-то ещё']);
  w.run(TIMES.dim.fence); assert.equal(a.core.has('cat'), false); assert.equal(a.core.ready, false);
  w.run(6000); assert.ok(a.core.has('cat'));
  const v = world(), b = v.tab(); b.core.expect(['кто-то ещё']);
  v.run(5000); b.core.expect([]); v.run(2500); assert.ok(b.core.has('cat'));
});

// ---- находки независимой пробы
test('проба 1: весть о скрытии пропала, вкладка тут же замёрзла — второго кота нет', () => {
  const w = world(), a = w.tab(); w.run(2000); const b = w.tab(); w.run(2000);
  let left = 1;
  w.filter = (m, src) => src !== a || left-- <= 0;
  a.core.setInfo({ vis: false }); a.freeze();
  w.run(120000, most(w)); one(w); assert.ok(b.core.has('cat'));
  a.thaw(); w.run(5000, most(w)); one(w);
});

test('проба 3: скрытый хозяин заморожен, открыли новое окно — второго кота нет ни сейчас, ни после пробуждения', () => {
  for (const witness of [true, false]) {
    const w = world({ census: true }), a = w.tab(); w.run(2000);
    const b = witness ? w.tab() : null; w.run(1000);
    a.core.setInfo({ vis: false }); w.run(5000); a.freeze();
    const c = w.tab();
    w.run(70000, most(w)); assert.equal(c.core.has('cat'), false); assert.ok(a.core.has('cat'));
    a.thaw(); w.run(5000, most(w)); one(w); assert.ok(a.core.has('cat'), 'проснулся вовремя — остался хозяином');
    a.freeze(); w.run(110000, most(w)); one(w); assert.ok(c.core.has('cat') || b?.core.has('cat'));
    a.thaw(); w.run(5000, most(w)); one(w);
  }
});

test('проба 3: сосед, знающий действующего хозяина, не соглашается на чужую заявку', () => {
  const w = world(), a = w.tab(); w.run(2000);
  const b = w.tab(); w.run(1000);
  a.core.setInfo({ vis: false }); w.run(5000); a.freeze(); w.run(30000);
  const ask = (from, e) => replay(w, b, env(from, 1, { k: 'claim', i: 'cat', e }));
  assert.ok(ask('новичок', 90).includes('no'));
  w.run(55000, most(w)); assert.ok(ask('поздний', 91).includes('ok'), 'права истекли — можно');
});

test('проба 4: одинаковые имена — оба переименовались, кот один, просьбы доходят по одному разу', async () => {
  const same = k => { const r = rng(900 + k); let n = 0; return () => (n++ < 4 ? [0.25, 0.75, 0.1, 0.9][n - 1] : r()); };
  for (const late of [0, 3000]) {
    const w = world(), a = w.tab({}, { random: same(1) });
    w.run(late);
    const was = a.core.id, c = w.tab({}, { random: same(2) }), d = w.tab();
    assert.equal(c.core.id, was);
    w.run(4000, most(w)); one(w);
    assert.equal(new Set([a, c, d].map(t => t.core.id)).size, 3); assert.ok(a.core.id !== was && c.core.id !== was);
    assert.equal(d.core.peers().length, 2);
    const ok = d.core.call(a.core.id, 'file', { id: 'f', y: 0, x: 0 }); w.run(500);
    assert.equal(await ok, true); assert.equal(a.got.length, 1); assert.equal(c.got.length, 0);
    c.core.stop(); w.run(3000, most(w)); one(w);
  }
  // разные числа не склеиваются в одно имя; ни одно число не теряет ширину
  const id = list => { let n = 0; const w = world(); return w.tab({}, { random: () => list[n++ % list.length] }).core.id; }, u = k => (k + 0.25) / 36 ** 6;
  assert.notEqual(id([u(1), u(38)]), id([u(37), u(2)])); assert.ok(id([0]).length >= 24);
});

test('проба 5: сосед пропал, не ответив, — исход неизвестен, а отказ — это отказ', async () => {
  const w = world(), a = w.tab(), b = w.tab({}, { answer: (t, d) => d.id !== 'плохой' }); w.run(3000);
  const no = a.core.call(b.core.id, 'file', { id: 'плохой', y: 0, x: 0 }); w.run(300); assert.equal(await no, false);
  assert.equal(await a.core.call('никто', 'file', { id: 'f', y: 0, x: 0 }), false);
  w.filter = m => m.k !== 'ret';
  const lost = a.core.call(b.core.id, 'file', { id: 'f', y: 0, x: 0 }); w.run(100); b.core.stop(); w.run(300);
  assert.equal(await lost, undefined);
});

test('проба 6: сколько бы просьб ни прошло, старая второй раз не выполняется', async () => {
  const w = world(), a = w.tab(), b = w.tab(); w.run(3000);
  let first = null;
  w.filter = m => { if (m.k === 'call' && m.d.id === 'первый') first = structuredClone(m); return m.k !== 'ret' || m.c !== first?.c; };
  const res = a.core.call(b.core.id, 'file', { id: 'первый', y: 0, x: 0 });
  w.run(50);
  for (let i = 0; i < 1200; i++) a.core.call(b.core.id, 'file', { id: 'f' + i, y: 0, x: 0 });
  w.run(3000); assert.equal(b.got.length, 1201);
  w.filter = null; w.run(1000);
  assert.equal(await res, true); assert.equal(b.got.length, 1201);
  w.run(60000); assert.deepEqual(replay(w, b, first), ['ret']); assert.equal(b.got.length, 1201, 'и через минуту тоже');
});

// Буря: случайные передачи, зависания, закрытия, скрытые вкладки поверх плохого канала. Двух котов не бывает ни на миг,
// а когда всё стихло, кот ровно один.
function storm(seed, net) {
  const w = world({ seed, census: true, ...net }), r = w.rand, calm = [];
  for (let i = 0; i < 3; i++) w.tab();
  const check = most(w, `буря ${seed}`);
  for (let k = 0; k < 60; k++) {
    w.run(r() * (r() < 0.12 ? 25000 : 1500), check);
    const live = w.tabs.filter(t => t.alive), t = live[Math.floor(r() * live.length)], x = r();
    if (!t) { w.tab(); continue; }
    if (x < 0.5) { const own = w.owners().find(o => !o.frozen), to = live[Math.floor(r() * live.length)]; if (own && to !== own) own.core.give('cat', to.core.id, { y: k }); if (r() < 0.3) { w.run(r() * 30, check); if (r() < 0.5) to.kill(); else if (!to.frozen) to.core.stop(); } }
    else if (x < 0.62) {          // зависла или заморожена; скрытую браузер иногда предупреждает событием freeze
      const hid = !t.core.info.vis && t.core.running && r() < 0.5;
      if (t.frozen) continue;
      if (hid) t.core.stop();
      t.freeze(); calm.push(() => { if (t.alive) { t.thaw(); if (hid) t.core.start(); } });
    } else if (x < 0.74) calm.splice(0).forEach(f => f());
    else if (t.frozen) continue;
    else if (x < 0.8) t.core.setInfo({ vis: r() < 0.5 });
    else if (x < 0.86) t.core.want('cat', r() < 0.7);
    else if (t.frozen) continue;
    else if (x < 0.9) t.core.stop();
    else if (x < 0.94) t.core.start();
    else if (live.length < 5) w.tab();
    check();
  }
  calm.forEach(f => f());
  w.loss = 0;
  const live = w.tabs.filter(t => t.alive);
  if (!live.length) live.push(w.tab());
  live.forEach(t => { if (!t.core.running) t.core.start(); t.core.setInfo({ vis: true }); t.core.want('cat', true); });
  w.run(200000, check);
  assert.equal(w.owners().length, 1, `буря ${seed}: котов в конце ${w.owners().length}`);
}
test('буря: дубли и перестановки', () => { for (let s = 1; s <= 150; s++) storm(s, { dup: 0.3, delay: [1, 150] }); });
test('буря: теряется каждое пятое сообщение', () => { for (let s = 1; s <= 150; s++) storm(s, { loss: 0.2, dup: 0.2, delay: [1, 80] }); });

test('чужие и битые сообщения отбрасываются', () => {
  const ok = { p: 'zos-multi', v: PROTO, id: 'a', n: 1, k: 'beat', s: INFO, o: [] };
  assert.ok(parse(ok)); assert.equal(parse({ ...ok, hack: 1 }).hack, undefined);
  for (const bad of [null, 5, 'x', [], {}, { ...ok, v: 2 }, { ...ok, id: 'x'.repeat(99) }, { ...ok, n: -1 }, { ...ok, n: 1.5 }, { ...ok, k: 'rm' }, { ...ok, s: {} }, { ...ok, s: { ...INFO, w: NaN } },
    { ...ok, o: [{ i: 'cat', m: 1, e: 1, s: 'z' }] }, { ...ok, k: 'give', to: 'b', i: 'cat', e: 1 }, { ...ok, k: 'give', to: 'b', i: 'cat', e: 1, d: { side: 'in' } },
    { ...ok, k: 'claim' }, { ...ok, k: 'call', to: 'b', c: '1', t: 'toString', d: {} }, { ...ok, k: 'call', to: 'b', c: '1', t: 'app', d: { id: 'x', y: 0, draft: 'x'.repeat(50001) } }]) assert.equal(parse(bad), null);
});

test('стороны: слева, справа, выше, ниже, стопка вкладок', () => {
  const a = { x: 0, y: 0, w: 900, h: 800 };
  assert.equal(sideOf(a, { ...a, x: 900 }), 'right'); assert.equal(sideOf(a, { ...a, x: -1900, w: 1900 }), 'left');
  assert.equal(sideOf(a, { ...a, y: 800 }), 'down'); assert.equal(sideOf(a, { ...a, y: -700, x: 100 }), 'up');
  assert.equal(sideOf(a, a), null); assert.equal(sideOf(a, { ...a, x: 30, y: 30 }), null);
  const p = [{ id: 'far', vis: true, ...a, x: 2000 }, { id: 'near', vis: true, ...a, x: 900 }, { id: 'hid', vis: false, ...a, x: 850 }, { id: 'up', vis: true, ...a, y: -800 }];
  assert.equal(neighbour(a, p, 'right').id, 'near'); assert.equal(neighbour(a, p, 'left'), null); assert.equal(neighbour(a, p).id, 'up');
});

test('спор Сервер-тян: не меньше 20 реплик, по очереди, с известными лицами', () => {
  const seen = new Set();
  for (let s = 1; s < 400; s++) {
    const plan = arguePlan(rng(s)), lines = argueLines(plan);
    seen.add(plan.join());
    assert.ok(lines.length >= 20 && lines.length % 2 === 0);
    assert.equal(new Set(lines.map(l => l[0])).size, lines.length, 'повторов внутри спора нет');
  }
  assert.ok(seen.size > 60);
  for (const part of ARGUE_PARTS) for (const scene of part) { assert.equal(scene.length % 2, 0); for (const [text, face] of scene) assert.ok(FACES[face] && text.length <= 110, text); }
  for (const bad of [null, [], [0, 1, 1, 0], [9, 0, 1, 0], [0, 1, 2]]) assert.equal(argueLines(bad), null);
});

// ------------------------------------------------------------------ Блокнот: настоящие куски js/wow/multi.js, вокруг всё подставное
const page = fs.readFileSync(new URL('../../zhelezo-os/static/js/wow/multi.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const cut = (from, to) => { const a = page.indexOf(from), b = page.indexOf(to, a); assert.ok(a >= 0 && b > a, from); return page.slice(a, b) + '\n'; };
function desk({ motion = false } = {}) {
  const S = { toasts: [], opened: [], wins: [], saved: { 'readme.txt': 'README' }, closed: 0, canceled: 0, sent: null };
  const body = (file, text) => ({ sel: { value: file }, ta: { value: text }, querySelector(q) { return /select/.test(q) ? this.sel : /textarea/.test(q) ? this.ta : null; } });
  const app = { id: 'notepad', render(box, win, { desk: d, file }) { Object.assign(box, body(d ? 'desk:' + d : file, S.saved[d || file] ?? '')); return { cleanup() {} }; } };
  const files = { f: { id: 'f', kind: 'txt', name: 'project.txt' } };
  S.saved.f = 'с диска';
  S.note = (file, text) => { const w = { app, body: body(file, text), el: { offsetTop: 10, animate: () => ({ finished: new Promise(r => { S.land = r; }), cancel: () => { S.canceled++; } }) } }; S.wins.push(w); return w; };
  S.files = files;
  const env = { h: () => ({ querySelector: () => null }), deskFile: id => files[id] || null, openWindows: () => S.wins, toast: o => S.toasts.push(o.title), sfx: { pop() {}, error() {} }, reducedMotion: () => !motion,
    near: () => ({ id: 'b', side: 'right' }), movable: () => true, stays: () => '', OPPOSITE: { right: 'left' }, clamp: v => v, dialog: null, pageOf: null,
    core: { info: { x: 0, y: 0 }, call: (id, t, d) => { S.sent = d; return new Promise(r => { S.answer = r; }); } }, close: w => { S.closed++; S.wins = S.wins.filter(x => x !== w); },
    open: (id, a) => S.opened.push(a.desk), visible: () => true, $: q => (q === '#desktop' ? { getBoundingClientRect: () => ({ width: 800, height: 600 }) } : null), CSS: { escape: s => s }, past: () => [0, 0], fly: () => new Promise(r => { S.land = r; }) };
  return Object.assign(S, new Function(...Object.keys(env), cut('const noteOf =', 'function takeWindow(') + cut('function catchFile(', '\n// ----') + 'return { moveWindow, catchFile, unsaved };')(...Object.values(env)));
}
const settle = async () => { for (let i = 0; i < 8; i++) await null; };

test('прилетевший файл не стирает несохранённое в Блокноте, а чистый Блокнот открывает его', async () => {
  const throwTo = async S => { assert.equal(S.catchFile({ id: 'f', x: 0, y: 0 }), true); S.before?.(); S.land(); await settle(); };
  const empty = desk(); await throwTo(empty); assert.deepEqual(empty.opened, ['f']);
  const clean = desk(); clean.note('readme.txt', 'README'); await throwTo(clean); assert.deepEqual(clean.opened, ['f']); assert.equal(clean.toasts.length, 0);
  const busy = desk(); busy.note('readme.txt', 'мой черновик'); await throwTo(busy); assert.deepEqual(busy.opened, []); assert.deepEqual(busy.toasts, ['Прилетел файл «project.txt»']);
  const same = desk(); same.before = () => same.note('desk:f', 'правлю, пока летит'); await throwTo(same); assert.deepEqual(same.opened, []);
  const gone = desk(); gone.note('desk:стёрт', ''); await throwTo(gone); assert.deepEqual(gone.opened, [], 'файла уже нет, текст остался только в окне');
});
test('дописали, пока Блокнот переезжал, — окно остаётся; не трогали — закрывается', async () => {
  const quiet = desk(), q = quiet.note('readme.txt', 'раз'), m = quiet.moveWindow(q, 'right'); quiet.answer(true); await m;
  assert.equal(quiet.sent.draft, 'раз'); assert.equal(quiet.closed, 1);
  const early = desk(), e = early.note('readme.txt', 'раз'), p = early.moveWindow(e, 'right'); e.body.ta.value = 'раз два'; early.answer(true); await p;
  assert.equal(early.closed, 0); assert.deepEqual(early.toasts, ['Окно осталось и здесь']);
  const late = desk({ motion: true }), l = late.note('readme.txt', 'раз'), z = late.moveWindow(l, 'right'); late.answer(true); await settle(); l.body.ta.value = 'раз два'; late.land(); await z;
  assert.equal(late.closed, 0); assert.equal(late.canceled, 1, 'улетевшее окно возвращается на место');
  const other = desk(), o = other.note('readme.txt', 'раз'), y = other.moveWindow(o, 'right'); o.body.sel.value = 'заметки.txt'; other.answer(true); await y;
  assert.equal(other.closed, 0, 'переключили документ');
});
test('программа с черновиком: сначала записать, потом ехать; изменился в пути или не записался — окно остаётся; чужой черновик не трогаем', async () => {
  const go = async ({ full = false, edit = '', motion = false, refuse = false } = {}) => {
    const S = desk({ motion }), log = []; let text = 'раз', stored = '';
    const w = { app: { id: 'studio' }, body: { querySelector: () => null }, el: { offsetTop: 10, animate: () => ({ finished: new Promise(r => { S.land = r; }), cancel: () => { S.canceled++; } }) },
      draft: { text: () => text, save: () => { if (full) return false; stored = text; log.push('записан'); return true; } } };
    S.wins.push(w);
    const p = S.moveWindow(w, 'right');
    if (!full) {
      if (edit === 'до письма') text = 'раз два';
      while (!S.answer) await new Promise(r => setTimeout(r, 10));
      assert.deepEqual(log, ['записан']); assert.equal(stored, 'раз');
      if (edit === 'до ответа') text = 'раз два';
      S.answer(!refuse); await settle();
      if (edit === 'в полёте') text = 'раз два';
      S.land?.();
    }
    await p;
    return [S.closed, S.toasts.join(), !!S.sent, !!w.moving];
  };
  assert.deepEqual(await go(), [1, '', true, false]); assert.deepEqual(await go({ motion: true }), [1, '', true, false]);
  for (const edit of ['до письма', 'до ответа', 'в полёте']) assert.deepEqual(await go({ edit, motion: true }), [0, 'Окно осталось и здесь', true, false], edit);
  assert.deepEqual(await go({ full: true }), [0, 'Не переехало', false, false]); assert.deepEqual(await go({ refuse: true }), [0, 'Не переехало', true, false]);
  const take = had => new Function('getApp', 'openWindows', 'visible', 'parcel', cut('function takeWindow(', '  const area = ') + 'return "пускаю"; } return takeWindow({ id: "studio" });')(() => ({}), () => [{ app: { id: 'studio' }, ...had }], () => true, () => false);
  assert.equal(take({ draft: {} }), false); assert.equal(take({}), 'пускаю');
});
