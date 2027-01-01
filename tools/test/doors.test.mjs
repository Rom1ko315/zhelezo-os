// Двери между программами: команда open в терминале и подписи значков на столе.
// Запуск: node --test tools/test/doors.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = f => fs.readFileSync(new URL('../../zhelezo-os/static/' + f, import.meta.url), 'utf8');

// терминал живёт в браузере, поэтому берём из него только поиск программы
const src = read('js/apps/terminal.js'), from = src.indexOf('const NICKS ='), to = src.indexOf('const OPENERS =');
assert.ok(from > 0 && to > from, 'поиск программы в terminal.js не нашёлся');
const APPS = [['pet', 'Сервер-тян'], ['monitor', 'Мой компьютер'], ['sweeper', 'Конденсаторы'], ['paste', 'Термопаста — симулятор'], ['player', 'ЧипАмп'], ['studio', 'ЧипАмп Студия'], ['paint', 'Железо\u00adПейнт'], ['hwinfo', 'ЖелезоИнфо'],
  ['icq', 'Железо-Аська'], ['scope', 'Осциллограф С1-9000'], ['disk', 'Дисковод А:'], ['demo', 'demoscene.exe'], ['world', 'Перенести мир'], ['workshop', 'Верстак ремонтника']].map(([id, title]) => ({ id, title }));
const find = new Function('listApps', src.slice(from, to) + 'return findApps;')(() => APPS);

test('open находит программу по id, названию и старому прозвищу', () => {
  for (const [q, id] of [['icq', 'icq'], ['ICQ', 'icq'], ['Железо-Аська', 'icq'], ['железоаська', 'icq'], ['аська', 'icq'], ['железопейнт', 'paint'], ['осциллограф', 'scope'], ['дисковод а:', 'disk'], ['demoscene.exe', 'demo'],
    ['перенести мир', 'world'], ['студия', 'studio'], ['чипамп', 'player'], ['music', 'player'], ['сапер', 'sweeper'], ['сапёр', 'sweeper'], ['сервер тян', 'pet'], ['компьютер', 'monitor'], ['pcbuild', 'pcbuild']]) assert.deepEqual(find(q), [id], q);
});
test('open: несколько похожих — список, ничего — пусто', () => {
  assert.deepEqual(find('железо').sort(), ['hwinfo', 'icq', 'paint']);
  for (const q of ['', '  ', '—', 'zzz', 'constructor', '__proto__', 'toString']) assert.deepEqual(find(q), [], q);
});
test('длинные слова в подписях значков знают, где переноситься', () => {
  const labels = [...read('js/desktop.js').matchAll(/\{ app: '[^']+', label: '([^']+)'/g)].map(m => m[1]);
  assert.ok(labels.length > 20);
  for (const l of labels) for (const w of l.split(/[\s\u00ad-]+/)) assert.ok(w.length <= 10, `«${w}» на телефоне разорвёт где попало: поставь мягкий перенос`);
});
