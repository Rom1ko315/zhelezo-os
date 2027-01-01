// node --test tools/test/kit.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { parseHash, makeShareUrl, pngSize, cleanTrophy, cleanTrophies, cleanTrack, TROPHY_MAX } from '../../zhelezo-os/static/js/wow/kit-core.js';
import { crc32 } from '../../zhelezo-os/static/js/wow/codec.js';

function png(w, h) {
  const part = (type, data) => {
    const t = Buffer.from(type), out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length); t.copy(out, 4); data.copy(out, 8); out.writeUInt32BE(crc32(t, data), 8 + data.length);
    return out;
  };
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 6, 0, 0, 0], 8);
  return 'data:image/png;base64,' + Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), part('IHDR', head),
    part('IDAT', zlib.deflateSync(Buffer.alloc((w * 4 + 1) * h))), part('IEND', Buffer.alloc(0))]).toString('base64');
}

test('общие ссылки: круг и мусор', () => {
  for (const [href, base] of [['https://site.io/os/?nocache=1#old', 'https://site.io/os/'], ['https://site.io/os/en/index.html', 'https://site.io/os/en/']]) {
    const u = makeShareUrl(href, 'page', 'https://форум.железо/?a=1&b=2#x');
    assert.ok(u.startsWith(base + '#page='), u);
    assert.deepEqual(parseHash(new URL(u).hash), { type: 'page', payload: 'https://форум.железо/?a=1&b=2#x' });
  }
  assert.deepEqual(parseHash('#track=aB-_9'), { type: 'track', payload: 'aB-_9' });
  for (const s of ['', '#', '#en', '#track', '#track=', '#Track=1', '#track=%E0%A4', '#track=' + 'a'.repeat(200001), null]) assert.equal(parseHash(s), null);
  assert.throws(() => makeShareUrl('https://a.b/', 'Плохо', ''));
});

test('экспонаты полки', () => {
  const ok = { id: 'scope-1', icon: '🔩', title: 'Болтик' };
  assert.deepEqual(cleanTrophy({ ...ok, лишнее: 1 }), { ...ok, text: '', t: 0 });
  assert.deepEqual(pngSize(png(32, 20)), [32, 20]);
  assert.ok(cleanTrophy({ ...ok, icon: png(32, 32) }));
  for (const icon of [png(33, 32), png(32, 64), 'data:image/svg+xml,<svg/>', 'data:image/png;base64,AAAA', png(8, 8) + '"><b>', 'слишком длинная строка вместо эмодзи', '', ' ', 5, null]) assert.equal(cleanTrophy({ ...ok, icon }), null, String(icon).slice(0, 40));
  for (const bad of [{ id: '' }, { id: 'a b' }, { title: '' }, { title: 'x'.repeat(61) }, { text: 'x'.repeat(241) }]) assert.equal(cleanTrophy({ ...ok, ...bad }), null, JSON.stringify(bad));
  assert.deepEqual(cleanTrophies('мусор'), []);
  assert.equal(cleanTrophies([ok, ok, null, 7, { ...ok, id: 'b' }]).length, 2);
  assert.equal(cleanTrophies(Array.from({ length: 40 }, (_, i) => ({ ...ok, id: 'n' + i }))).length, TROPHY_MAX);
});

test('мелодии', () => {
  assert.deepEqual(cleanTrack({ title: ' Моя ', bpm: 120, lead: 'A4 -', bass: '.', drums: 'kxh?', zip: 1 }), { title: 'Моя', bpm: 120, lead: 'A4 -', bass: '.', drums: 'k.h.' });
  assert.equal(cleanTrack({ title: '', bpm: 120, lead: '', bass: '' }).drums, '.');
  for (const bad of [null, {}, { title: 'x', bpm: 0, lead: '', bass: '' }, { title: 'x', bpm: NaN, lead: '', bass: '' }, { title: 'x', bpm: 120, lead: [], bass: '' }]) assert.equal(cleanTrack(bad), null);
});

// ------------------------------------------------------------------ окна: настоящий кусок js/wm.js на подставных окнах
test('перезагрузка и синий экран закрывают окна с тем же wm:close, что и кнопка ×', () => {
  const src = fs.readFileSync(new URL('../../zhelezo-os/static/js/wm.js', import.meta.url), 'utf8'), a = src.indexOf('export function close('), b = src.indexOf('function makeDraggable(');
  assert.ok(a > 0 && b > a);
  const log = [], wins = new Map(), bus = { emit: (ev, w) => log.push(`${ev} ${w.id} осталось ${wins.size}`) };
  const box = id => ({ id, el: { remove: () => log.push('убрано ' + id), classList: { add() {} } }, tbtn: { remove() {} }, cleanup() { if (id === 2) throw new Error('уборка упала'); log.push('уборка ' + id); } });
  for (const id of [1, 2, 3]) wins.set(id, box(id));
  const { closeAll } = new Function('wins', 'bus', 'sfx', 'focusTop', 'setTimeout', src.slice(a, b).replace(/^export /gm, '') + 'return { closeAll };')(wins, bus, { close() {} }, () => {}, f => f());
  closeAll();
  assert.deepEqual(log, ['уборка 1', 'убрано 1', 'убрано 2', 'уборка 3', 'убрано 3', 'wm:close 1 осталось 0', 'wm:close 2 осталось 0', 'wm:close 3 осталось 0']);
  closeAll(); assert.equal(log.length, 8);
});
