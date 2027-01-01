// Мусор в хранилище не мешает ОС загрузиться: достижения и почта.  node --test tools/test/junk.test.mjs
// Модулям нужен браузер, поэтому каждому мусору — свой процесс с хранилищем из Map и немыми заглушками вместо страницы.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const at = f => new URL(`../../zhelezo-os/static/js/${f}`, import.meta.url).href;
const PAGE = `
  const S = new Map(Object.entries(JSON.parse(process.argv[1])));
  const quiet = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : k === Symbol.iterator ? function* () {} : k === 'then' ? undefined : k === 'matches' || k === 'hidden' ? false : quiet()), set: () => true, apply: () => quiet(), construct: () => quiet() });
  const LS = { getItem: k => S.get(k) ?? null, setItem: (k, v) => { S.set(k, String(v)); }, removeItem: k => { S.delete(k); }, key: i => [...S.keys()][i] ?? null, get length() { return S.size; }, clear: () => S.clear() };
  const put = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  put('localStorage', LS); put('sessionStorage', LS); put('document', quiet()); put('window', globalThis); put('location', new URL('http://127.0.0.1/')); put('matchMedia', () => ({ matches: false, addEventListener() {} }));
  for (const k of ['addEventListener', 'removeEventListener', 'dispatchEvent', 'requestAnimationFrame', 'cancelAnimationFrame']) put(k, () => 0);
  for (const k of ['MutationObserver', 'ResizeObserver', 'BroadcastChannel', 'EventSource', 'Image']) put(k, class { observe() {} disconnect() {} postMessage() {} close() {} });
  put('zosWorld', { set: (k, v) => { S.set('zos:' + k, JSON.stringify(v)); return true; }, read: k => S.get(k) ?? null, clear: () => true, tx: () => false });
  const A = await import('${at('achievements.js')}'), M = await import('${at('mailbox.js')}');
  A.unlock('boot'); A.tally('feed', 99, 'feed10'); M.deliver('bios', {}, 'bios', true);
  console.log(JSON.stringify({ ach: JSON.parse(S.get('zos:ach')), tally: JSON.parse(S.get('zos:tally:feed')), sent: JSON.parse(S.get('zos:mailSent')), box: M.box().map(m => m.tpl) }));
  process.exit(0);`;

for (const junk of ['5', '"абв"', '{"a":1}', 'true', '[null,{"tpl":"constructor"},{"tpl":"toString"},7]', '{{{']) {
  test(`в хранилище ${junk}`, () => {
    const store = Object.fromEntries(['ach', 'mailSent', 'mailbox', 'tally:feed'].map(k => ['zos:' + k, junk]));
    const out = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', PAGE, JSON.stringify(store)], { encoding: 'utf8', timeout: 20000 }).trim().split('\n').at(-1));
    assert.deepEqual(out, { ach: ['boot'], tally: junk === '5' ? 6 : 1, sent: ['bios'], box: ['bios'] });
  });
}
test('честное хранилище не тронуто', () => {
  const store = { 'zos:ach': '["night"]', 'zos:mailSent': '["welcome"]', 'zos:mailbox': '[{"id":"welcome","tpl":"welcome","t":1,"read":true,"d":{}}]', 'zos:tally:feed': '41' };
  const out = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', PAGE, JSON.stringify(store)], { encoding: 'utf8', timeout: 20000 }).trim().split('\n').at(-1));
  assert.deepEqual(out, { ach: ['night', 'boot'], tally: 42, sent: ['welcome', 'bios'], box: ['bios', 'welcome'] });
});
