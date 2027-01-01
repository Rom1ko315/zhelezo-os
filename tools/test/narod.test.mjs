// node --test tools/test/narod.test.mjs
// «Народ»: страница из ссылки — чужие данные. Проверяем пределы, чистку, длину ссылки и то, что рисовалка не знает HTML.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as N from '../../zhelezo-os/static/js/wow/narod-core.js';
import { pack, CodecError } from '../../zhelezo-os/static/js/wow/codec.js';
import { makeShareUrl, parseHash } from '../../zhelezo-os/static/js/wow/kit-core.js';
import { compose, toTape } from '../../zhelezo-os/static/js/wow/track-core.js';
import { PARTS, ORDER } from '../../zhelezo-os/static/js/pcparts.js';
import { PEOPLE, GUESTBOOK } from '../../zhelezo-os/static/web/narod/people.js';
import { BUTTON_IDS, button88, gifNames, gifFrames, tileArt } from '../../zhelezo-os/static/web/narod/gifs.js';
import { USERS } from '../../zhelezo-os/static/web/forum/threads.js';
import { rng } from '../../zhelezo-os/static/js/wow/auction-core.js';

const STATIC = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../zhelezo-os/static');
const src = f => fs.readFileSync(path.join(STATIC, f), 'utf8');
const r = rng('narod'), pick = a => a[Math.floor(r() * a.length)];
const build = () => ORDER.map(k => pick(PARTS[k].items).id).join('.');
const art = (colors = 6) => { let s = ''; const c = Array.from({ length: colors }, () => pick([...'0123456789abcdef'])); while (s.length < 1024) s += pick(c).repeat(1 + Math.floor(r() * 9)); return s.slice(0, 1023) + (s[0] === '0' ? '1' : '0'); };
const URL0 = 'https://rom1ko315.github.io/zhelezo-os/en/';
const link = async (p, avatar) => makeShareUrl(URL0, 'page', await N.packPage(p, avatar));

test('туда и обратно: тысяча случайных страниц возвращается из ссылки такой же', async () => {
  for (let i = 0; i < 1000; i++) {
    const p = { ...N.idea(r, pick(['Паяльник', 'Кот 9000', 'x', 'Ёжик_в_корпусе'])), ...(r() < 0.5 ? { c: build() } : {}), ...(r() < 0.3 ? { p: art() } : {}), ...(r() < 0.3 ? { m: (({ t, b }) => ({ t, b }))(toTape(compose({ seed: 'n' + i }))) } : {}), x: Math.floor(r() * 8) };
    const clean = N.cleanPage(p), got = parseHash(new URL(await link(p)).hash);
    assert.equal(got.type, 'page');
    assert.deepEqual(await N.unpackPage(got.payload), clean);
  }
});
test('ссылка без рисунка — не длиннее 1500 символов: заполнено всё до предела, плюс кассета на 64 восьмые', async () => {
  const words = [...N.IDEAS.a, ...PEOPLE.map(p => p.page.a)].join(' ').replace(/\n/g, ' ').split(' ');
  let max = 0;
  for (let i = 0; i < 60; i++) {
    const say = n => { let s = ''; while (s.length < n) s += pick(words) + ' '; return s.slice(0, n - 1) + '!'; };
    const { t, b } = toTape(compose({ seed: 'песня' + i, len: 64 }));
    const p = N.cleanPage({ t: 5, n: say(N.SIZE.n), a: say(N.SIZE.a), q: say(N.SIZE.q), w: say(N.SIZE.w), e: 9, x: 7, b: N.BUTTONS.slice(-N.BUTTONS_MAX), c: build(), m: { t, b }, p: art() });
    assert.ok(p.a.length > N.SIZE.a - 3 && p.m.b && p.c);
    max = Math.max(max, (await link(p, false)).length);
  }
  assert.ok(max <= N.LINK_MAX, String(max)); assert.ok(max > 700, 'страница и правда полная');
});
test('обычная страница с рисунком из Пейнта тоже укладывается в ссылку мессенджера', async () => {
  const n = (await link({ ...N.idea(r, 'Паяльник'), c: build(), p: art() })).length;
  assert.ok(n < 2000, String(n));
});

test('текст: HTML остаётся буквами, невидимое и перевороты вычищены, эмодзи целы, пределы держатся', () => {
  const evil = '<img src=x onerror=alert(1)>';
  assert.equal(N.cleanText(evil, 100), evil, 'это просто текст');
  assert.equal(N.cleanText('а\u202Eб\u200Bв\u0000г\uFEFF', 20), 'абвг');
  assert.equal(N.cleanText('з' + '\u0336'.repeat(50) + 'о', 60), 'з\u0336\u0336о');
  assert.equal(N.cleanText('👩‍🔧👩‍🔧', 7), '👩‍🔧👩');
  for (let n = 1; n < 14; n++) assert.ok(!/[\uD800-\uDBFF]$/.test(N.cleanText('😀😀😀😀😀😀😀', n)));
  assert.equal(N.cleanText('а\n\n\n\nб\nв', 50, 3), 'а\n\nб'); assert.equal(N.cleanText('а\nб', 50), 'а б');
  assert.equal(N.cleanNick(' \u200b '), N.NO_NICK);
  for (const bad of [null, undefined, 5, {}, '\ud800']) assert.equal(typeof N.cleanText(bad, 10), 'string');
  const again = s => N.cleanText(s, 30, 4);
  for (let i = 0; i < 3000; i++) { const s = Array.from({ length: 50 }, () => pick(['а', ' ', '\n', '\u0301', '😀', '\u200d', '\u202e', '\t', 'Z', '\u2028', '\ud83d'])).join(''), c = again(s); assert.ok(c.length <= 30 && c.split('\n').length <= 4); assert.equal(again(c), c, 'чистое не меняется'); }
});
test('склейка эмодзи: без «взгляда назад» выходит то же, что с ним', () => {
  const old = /(?<![\p{ExtPict}\p{EMod}\uFE0F])\u200d|\u200d(?!\p{ExtPict})/gu;      // так было, пока это не прочёл Safari 16.0
  const src = fs.readFileSync(fileURLToPath(new URL('../../zhelezo-os/static/js/wow/narod-core.js', import.meta.url)), 'utf8');
  const now = new RegExp(/\.replace\(\/([^/]*u200d[^/]*)\/gu, '\$1'\)/.exec(src)[1], 'gu');
  const bits = ['\u200d', '\u200d', '\u200d', '👩', '🔧', '🏽', '\uFE0F', '❤', 'я', ' ', '\n', '1', '\ud83d'], r = rng('zwj');
  let cut = 0;
  for (let i = 0; i < 50000; i++) {
    const s = Array.from({ length: 1 + Math.floor(r() * 9) }, () => bits[Math.floor(r() * bits.length)]).join(''), want = s.replace(old, '');
    if (want !== s) cut++;
    if (s.replace(now, '$1') !== want) assert.fail(JSON.stringify(s));
  }
  assert.ok(cut > 10000 && cut < 49000, String(cut));
  assert.equal(N.cleanText('👩\u200d🔧 \u200dя\u200d', 50), '👩\u200d🔧 я');
});

test('адрес ~ник: только буквы, цифры и _.-, и Навигатор такой путь пропускает', () => {
  assert.equal(N.slugOf('Кабель_Менеджер'), '~Кабель_Менеджер'); assert.equal(N.slugOf('Кот  9000'), '~Кот_9000'); assert.equal(N.slugOf('../../<b>?#'), '~....b'); assert.equal(N.slugOf('★★★'), '~гость');
  const re = new RegExp(src('js/apps/browser.js').match(/!\/(\^\(\\\/~.+?)\/u\.test\(d\.path\)/)[1], 'u');
  for (const n of ['Паяльник', 'Кот 9000', '★', 'a'.repeat(99), ...PEOPLE.map(p => p.page.n)]) assert.match('/' + N.slugOf(n), re);
  for (const bad of ['/~a/b', '/~a<b', 'https://банк', '/x', '/~']) assert.doesNotMatch(bad, re);
});

test('чужая посылка: лишнее отброшено, незнакомое не показано, негодное отвергнуто', async () => {
  const p = N.cleanPage({ t: 1, n: 'Я', html: '<b>', onclick: 'x', b: ['best', 'best', 'из-будущего'], c: 'b5.нет.r32.g90.ssd.p1000.aio', m: { i: 42 }, p: 'z'.repeat(1024) });
  assert.deepEqual(p, { t: 1, n: 'Я', a: '', q: '', w: '', e: 0, x: 7, b: ['best'] });
  for (const bad of [{ t: 6, n: 'Я' }, { t: -1, n: 'Я' }, { t: 0 }, { t: 0, n: 5 }, { t: 0, n: 'я'.repeat(21) }, { t: 0, n: 'Я', a: 'я'.repeat(301) }, { t: 0, n: 'Я', b: 'best' }, { t: 0, n: 'Я', b: Array(9).fill('best') }, { t: 0, n: 'Я', x: 8 }, [], null, 'x'])
    { assert.throws(() => N.cleanPage(bad), CodecError); assert.equal(N.loadPage(bad), null); }
  const good = await N.packPage(N.idea(r, 'Я'));
  await assert.rejects(N.unpackPage(good.slice(0, -3)), CodecError); await assert.rejects(N.unpackPage(good.replace(/.$/, c => (c === 'A' ? 'Q' : 'A'))), CodecError);
  await assert.rejects(N.unpackPage(await pack('track', { t: 0, n: 'Я' })), e => e.code === 'type'); await assert.rejects(N.unpackPage('A'.repeat(7000)), e => e.code === 'big');
  await assert.rejects(N.unpackPage(await pack('page', { t: 0, n: 'Я', a: 'я'.repeat(20000) })), e => e.code === 'big', 'бомба');
  assert.equal(N.cleanTune({ t: 'x', b: 'AAAA' }), null); assert.equal(N.cleanTune({ i: -1 }), null); assert.deepEqual(N.cleanTune({ i: 3, b: 'x' }), { i: 3 });
});
test('сборка: все семь деталей из прайса — или ничего', () => {
  for (let i = 0; i < 200; i++) { const s = build(); assert.equal(N.packBuild(N.unpackBuild(s)), s); }
  for (const bad of [null, '', 'b5', 'b5.mb2.r32.g90.ssd.p1000', 'b5.mb2.r32.g90.ssd.p1000.aio.x', {}]) assert.equal(N.unpackBuild(bad), null);
  assert.equal(N.packBuild({ cpu: 'b5' }), null); assert.equal(N.packBuild(null), null);
});

test('рисовалка не умеет HTML: ни в одном файле «Народа» и аукциона нет опасных приёмов', () => {
  for (const f of ['web/narod/render.js', 'web/narod/main.js', 'web/narod/gifs.js', 'web/auction/main.js', 'web/auction/brush.js', 'js/wow/sites.js', 'js/wow/narod-core.js', 'js/wow/auction-core.js']) {
    const code = src(f).replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(code, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function|srcdoc|\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon|postMessage\([^)]*['"]\*['"]/, f);
  }
  for (const f of ['web/narod/index.html', 'web/auction/index.html']) assert.match(src(f), /script-src 'self'; .*connect-src 'none'/, f);
});
test('названия мелодий и палитра совпадают с ЧипАмпом и ЖелезоПейнтом', () => {
  const block = src('js/apps/player.js').match(/const TRACKS = \[([\s\S]*?)\n\];/)[1].replace(/\r/g, '') || src('js/apps/player.js');
  assert.deepEqual([...block.matchAll(/^ {2}\{ title: '([^']+)'/gm)].map(m => m[1]), N.TUNES);
  const pal = f => src(f).match(/(?:PALETTE|PAINT) = \[([^\]]+)\]/)[1].match(/#[0-9a-f]{6}/g);
  assert.deepEqual(pal('web/narod/render.js'), pal('js/apps/paint.js'));
});
test('каталог: восемь жителей, все шаблоны в деле, страницы проходят ту же проверку, что и чужие', () => {
  assert.equal(PEOPLE.length, 8);
  assert.deepEqual([...new Set(PEOPLE.map(p => p.page.t))].sort(), [0, 1, 2, 3, 4, 5]);
  for (const p of PEOPLE) { assert.deepEqual(N.cleanPage(p.page), { ...p.page }, p.id); for (const [who] of p.guest) assert.ok(USERS[who], who); }
  for (const [who] of GUESTBOOK) assert.ok(USERS[who], who);
  for (const [k, list] of Object.entries(N.IDEAS)) for (const s of list) assert.equal(N.cleanText(s, N.SIZE[k], 8), s);
  for (let i = 0; i < 200; i++) { const p = N.idea(r, 'Я'); assert.deepEqual(N.cleanPage(p), p); }
});
test('картинки: кнопки ровно 88×31, у каждой своя; гифки и фоны рисуются', () => {
  assert.deepEqual(BUTTON_IDS, N.BUTTONS);
  const seen = new Set();
  for (const id of BUTTON_IDS) for (const g of button88(id).slice(0, 1)) { assert.deepEqual([g.w, g.h], [88, 31]); seen.add(g.px.join()); assert.ok(g.px.every(Boolean), id); }
  assert.equal(seen.size, BUTTON_IDS.length);
  for (const n of gifNames) { const f = gifFrames(n); assert.ok(f.length && f.every(g => g.w === f[0].w && g.h === f[0].h && g.px.some(Boolean)), n); if (n !== 'cone') assert.notEqual(f[0].px.join(), f[1].px.join(), `${n} не шевелится`); }
  for (const t of N.TEMPLATES) assert.ok(tileArt(t).px.every(Boolean), t);
});

test('«Ссылка другу»: сняли галочку — прежняя ссылка сразу недействительна, побеждает последний выбор', async () => {
  const page = src('web/narod/main.js'), a = page.indexOf('async function share('), b = page.indexOf('// ----', a);
  assert.ok(a > 0 && b > a);
  const made = [], jobs = [], el = () => { const e = { on: {}, setAttribute() {}, addEventListener: (ev, f) => { e.on[ev] = f; }, focus() {}, select() {} }; made.push(e); return e; };
  let copied = null, copy = null;
  const env = { el, btn: (label, cls, fn) => (copy = { click: fn }), N: { packPage: (p, full) => new Promise((ok, no) => jobs.push({ ok: () => ok(full ? 'full' : 'lite'), no })) }, makeShareUrl: (base, type, x) => x, location: { href: URL0 }, plural: () => '', navigator: { clipboard: { writeText: async v => { copied = v; } } }, document: {} };
  const share = new Function(...Object.keys(env), page.slice(a, b) + 'return share;')(...Object.values(env)), turn = () => new Promise(r => setTimeout(r, 0));
  share({ replaceChildren() {} }, { p: 'x' });
  const [out, say, keep] = made;
  assert.equal(copy.disabled, true); jobs[0].ok(); await turn(); assert.equal(out.value, 'full'); assert.equal(copy.disabled, false);
  keep.checked = false; keep.on.change(); assert.equal(out.value, ''); assert.equal(copy.disabled, true);
  keep.checked = true; keep.on.change(); keep.checked = false; keep.on.change();
  jobs[3].ok(); await turn(); jobs[1].ok(); jobs[2].ok(); await turn();
  assert.equal(out.value, 'lite', 'опоздавшие ответы не затирают последний'); await copy.click(); assert.equal(copied, 'lite'); assert.match(say.textContent, /Скопировано/);
  const warn = console.warn; console.warn = () => {};
  keep.on.change(); jobs[4].no(new Error('тяжело')); await turn(); console.warn = warn;
  assert.match(say.textContent, /не упаковалась/); assert.equal(copy.disabled, true);
});
