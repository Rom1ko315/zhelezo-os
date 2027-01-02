// Баланс «Сборки под заказ» (ЖелезоOS 1.6): перебор всех сборок из js/pcparts.js по правилам заказов из js/builds.js.
//   node tools/buildcheck.mjs [static] [--list=<id заказа>|all] [--top=N]
// Запускать после любой правки прайса или правил. Проверяет то, на что опираются тексты форума (web/forum/builds.js):
// решения модератора проходят, ловушки проваливаются, «до шайбы» достижимо. Код выхода 1, если что-то разошлось.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import url from 'node:url';

const here = path.dirname(url.fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const stat = path.resolve(args.find(a => !a.startsWith('--')) || path.join(here, '../zhelezo-os/static'));
const arg = n => (args.find(a => a.startsWith('--' + n + '=')) || '').split('=')[1];
const listId = arg('list'), top = +(arg('top') || 12);

// builds.js тянет хранилище, достижения и кошелёк: подменяем их заглушками, pcparts.js берём как есть
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'zos-buildcheck-'));
fs.copyFileSync(path.join(stat, 'js/pcparts.js'), path.join(tmp, 'pcparts.mjs'));
let src = fs.readFileSync(path.join(stat, 'js/builds.js'), 'utf8');
const wallet = fs.readFileSync(path.join(stat, 'js/wallet.js'), 'utf8');
const PRICE = (wallet.match(/const PRICE = (\{[^}]*\});/) || [])[1];
if (!PRICE) throw new Error('не нашёл PRICE в js/wallet.js');
const swap = (re, to) => { if (!re.test(src)) throw new Error('builds.js: не нашёл ' + re); src = src.replace(re, to); };
swap(/^import .*'\.\/util\.js';\r?$/m, 'const store = { get: (k, d) => d, set() {} }, bus = { emit() {} };');
swap(/^import .*'\.\/achievements\.js';\r?$/m, 'const unlock = () => {};');
swap(/^import .*'\.\/wallet\.js';\r?$/m, `const PRICE = ${PRICE}; const priceOf = r => PRICE[r] || 60;`);
src = src.replace(/^import .*'\.\/wow\/loose\.js';\r?$/m, 'const loose = { has: () => false, get() {}, list: () => [], drop() {}, keep() {} };');      // память страницы для черновиков
swap(/'\.\/pcparts\.js'/, "'./pcparts.mjs'");
fs.writeFileSync(path.join(tmp, 'builds.mjs'), src);
const P = await import(url.pathToFileURL(path.join(tmp, 'pcparts.mjs')));
const B = await import(url.pathToFileURL(path.join(tmp, 'builds.mjs')));
fs.rmSync(tmp, { recursive: true, force: true });

const { PARTS, ORDER, CABLES, analyze, costOf, markOf, psuLoad, coolLoad } = P;
const all = [];
(function rec(i, b) {
  if (i === ORDER.length) { all.push({ ...b }); return; }
  for (const it of PARTS[ORDER[i]].items) { b[ORDER[i]] = it; rec(i + 1, b); }
})(0, {});
const allCables = new Set(CABLES.map(c => c.id));
const bootable = all.filter(b => !analyze(b, allCables).issues.length);
const name = b => ORDER.map(k => b[k].id).join('+');
const parse = s => { const ids = s.split('+'), b = {}; ORDER.forEach((k, i) => { b[k] = PARTS[k].items.find(x => x.id === ids[i]); if (!b[k]) throw new Error(`нет детали ${ids[i]} (${k})`); }); return b; };
const verdict = (o, b) => { const a = analyze(b, allCables), j = B.judge(o, b); return a.issues.length ? 'не запускается' : j.rich ? 'дорого' : j.fails.length ? 'не проходит: ' + j.fails.map(f => f.id) : 'ок'; };

console.log(`деталей: ${ORDER.map(k => `${k} ${PARTS[k].items.length}`).join(', ')}`);
console.log(`всего сборок: ${all.length}, запускается: ${bootable.length}`);
console.log(`цена запускающихся: от ${Math.min(...bootable.map(costOf))} до ${Math.max(...bootable.map(costOf))}; ЖелезоМарк до ${Math.max(...bootable.map(markOf))}`);

const SOL = {};
for (const o of B.BUILDS) {
  const ok = bootable.filter(b => { const j = B.judge(o, b); return !j.rich && !j.fails.length; }).sort((x, y) => costOf(x) - costOf(y));
  SOL[o.id] = ok;
  const exact = ok.filter(b => costOf(b) === o.budget);
  const inBudget = bootable.filter(b => costOf(b) <= o.budget);
  const cut = {};
  for (const b of inBudget) for (const f of B.judge(o, b).fails) cut[f.id] = (cut[f.id] || 0) + 1;
  const used = Object.fromEntries(ORDER.map(k => [k, [...new Set(ok.map(b => b[k].id))].join(',')]));
  console.log(`\n== ${o.id} [${o.rank}] бюджет ${o.budget}: решений ${ok.length} из ${inBudget.length} влезших в бюджет (${(ok.length / inBudget.length * 100).toFixed(1)} %); «до шайбы»: ${exact.length}`);
  if (ok.length) {
    const pay = B.buildPay(o, B.judge(o, ok[0]), true);
    console.log(`   дешёвое: ${costOf(ok[0])} ${name(ok[0])} (плата ${pay.fee} + сдача ${pay.tip}); дорогое: ${costOf(ok.at(-1))} ${name(ok.at(-1))}`);
  }
  console.log('   срезает:', JSON.stringify(cut));
  console.log('   в решениях:', JSON.stringify(used));
  if (listId === o.id || listId === 'all') for (const b of ok.slice(0, top)) console.log(`     ${costOf(b)}  марк ${markOf(b)}  бп ${Math.round(psuLoad(b) * 100)}% кулер ${Math.round(coolLoad(b) * 100)}%  ${name(b)}`);
}

// ---- то, что утверждают тексты. Детали в порядке ORDER: cpu+mb+ram+gpu+disk+psu+cool
let bad = 0;
const O = Object.fromEntries(B.BUILDS.map(o => [o.id, o]));
const check = (what, cond) => { console.log(`   ${cond ? 'ок ' : 'НЕТ'}  ${what}`); if (!cond) bad++; };
const passes = (id, s, cost) => { const b = parse(s), v = verdict(O[id], b); check(`${id}: ${s} проходит${cost ? `, ${cost} шайб` : ''} (${v}, ${costOf(b)})`, v === 'ок' && (!cost || costOf(b) === cost)); };
const failsBy = (id, s, rule) => { const v = verdict(O[id], parse(s)); check(`${id}: ${s} возвращают по «${rule}» (${v})`, v.startsWith('не проходит') && v.includes(rule)); };
const none = (id, what, f) => { const hit = SOL[id].find(f); check(`${id}: нет решений, где ${what}${hit ? ' — есть: ' + name(hit) : ''}`, !hit); };
const some = (id, what, f) => check(`${id}: есть решение, где ${what}`, SOL[id].some(f));

console.log('\n== решения модератора (третья подсказка на форуме)');
passes('b-school', 'b3+mb1+r8+g60+hdd+p650+box', 590);
passes('b-office', 'b3+mb1+r8+none+hdd+p650+box', 270);
passes('b-game', 'b5+mb1+r8+g60+hdd+p650+tower', 755);
passes('b-server', 'b3+mb2+r64+none+ssd+p650+tower', 670);
passes('b-server', 'b3+mb2+r64+none+ssd+p650+box');
passes('b-dusty', 'b3+mb1+r8+g90+hdd+p1000+box', 1975);
passes('b-lamp', 'b3+mb1+r8+none+hdd+p650+tower', 315);

console.log('\n== ловушки и то, что сказано в подсказках');
for (const o of B.BUILDS) check(`${o.id}: решения есть`, SOL[o.id].length > 0);
// внук: «на встроенной не едут, на калькуляторе и на затычке тоже»; Noname ПиксельФорс 60 не тянет
none('b-school', 'процессор — Калькулятор', b => b.cpu.id === 'calc');
none('b-school', 'видеокарта — ПиксельФорс 30', b => b.gpu.id === 'g30');
none('b-school', 'блок — Noname', b => b.psu.noname);
failsBy('b-school', 'b3+mb1+r8+none+hdd+p650+box', 'gpu');
failsBy('b-school', 'b3+mb1+r8+g30+hdd+p650+box', 'mark');
// бухгалтерия: «на калькуляторе 1С не взлетит»; F без видеокарты картинку не даст
none('b-office', 'процессор — Калькулятор', b => b.cpu.id === 'calc');
check('b-office: Болтик 3 F без видеокарты не запускается', verdict(O['b-office'], parse('b3f+mb1+r8+none+hdd+p650+box')) === 'не запускается');
failsBy('b-office', 'b3+mb1+r8+none+hdd+p400+box', 'psu');
// игровой: «с ПиксельФорс 60 ультры даёт только процессор посильнее Болтика 3»; боксовый и одиночка не годятся
none('b-game', 'ПиксельФорс 60 стоит с Болтиком 3, 3 F, 1 или Калькулятором', b => b.gpu.id === 'g60' && ['b3', 'b3f', 'b1', 'calc'].includes(b.cpu.id));
check('b-game: Болтик 5 X с боксовым кулером не запускается', verdict(O['b-game'], parse('b5+mb1+r8+g60+hdd+p650+box')) === 'не запускается');
failsBy('b-game', 'b5+mb1+r8+g60+hdd+p650+tower1', 'cool');
// сервер: 64 ГБ бывают только DDR5, «дешёвая плата не дружит»; калькулятор и Болтик 1 виртуалки не тянут; ровно 670
none('b-server', 'плата под DDR4', b => b.mb.ram === 'DDR4');
none('b-server', 'процессор слабее Болтика 3', b => ['calc', 'b1'].includes(b.cpu.id));
none('b-server', 'диск шуршит', b => b.disk.loud);
some('b-server', 'сборка стоит ровно 670', b => costOf(b) === 670);
failsBy('b-server', 'b3+mb2+r64+none+ssd+p400+box', 'load');
// Пыльный: 650-й блок с 90 Ти и Болтиком 3 на пределе; не 90 Ти — не возьмёт
failsBy('b-dusty', 'b3+mb1+r8+g90+hdd+p650+box', 'psu');
failsBy('b-dusty', 'b3+mb1+r8+g80+hdd+p1000+box', 'g90');
check('b-dusty: мощнее 90 Ти видеокарты нет', PARTS.gpu.items.every(g => g.id === 'g90' || g.perf < PARTS.gpu.items.find(x => x.id === 'g90').perf));
// Ламповый: диск только шуршащий (об этом его «спасибо» и тема на форуме); боксовый под 65 Вт занят больше 60 %
none('b-lamp', 'диск молчит', b => !b.disk.loud);
none('b-lamp', 'плата под DDR5', b => b.mb.ram === 'DDR5');
failsBy('b-lamp', 'b3+mb1+r8+none+hdd+p650+box', 'load');
failsBy('b-lamp', 'b3+mb1+r8+none+ssds+p650+tower', 'hdd');
// подсветка — только в этих деталях (так сказано в подсказке Тихого_Резистора), вода — в водянках
check('светятся только mb2, r32 и aio', ORDER.flatMap(k => PARTS[k].items.filter(x => x.rgb).map(x => x.id)).join() === 'mb2,r32,aio');
check('64 ГБ и больше — только DDR5', PARTS.ram.items.filter(x => x.gb >= 64).every(x => x.type === 'DDR5'));
check('шуршат только жёсткие диски', PARTS.disk.items.filter(x => x.loud).every(x => x.id.startsWith('hdd')));
// «до шайбы»: подсказка достижения ведёт к Красноглазику
check('«до шайбы» достижимо хотя бы у двух клиентов, включая b-server', SOL['b-server'].some(b => costOf(b) === 670) && B.BUILDS.filter(o => SOL[o.id].some(b => costOf(b) === o.budget)).length >= 2);

// урок «Пасьянс для вахты» (js/wow/uchpc-core.js): самая дешёвая сборка и она же с тихим диском влезают в бюджет, первую возвращают, вторую берут
const { UCHPC, pickOf } = await import(url.pathToFileURL(path.join(stat, 'js/wow/uchpc-core.js'))), pack = notes => parse(ORDER.map(k => pickOf(k, notes)).join('+')), noisy = pack([]), calm = pack(['ssd']);
console.log(`\n== урок ${UCHPC.id}, бюджет ${UCHPC.budget}: ${costOf(noisy)} и ${costOf(calm)}`);
check('урок: мигающая сборка — самая дешёвая из работающих', costOf(noisy) === Math.min(...bootable.map(costOf)));
check('урок: её возвращают за шумный диск', verdict(UCHPC, noisy) === 'не проходит: ssd');
check('урок: с «Тихоней» берут', verdict(UCHPC, calm) === 'ок');
check('урок: других решений тоже хватает', bootable.filter(b => verdict(UCHPC, b) === 'ок').length >= 3);

console.log(bad ? `\nРАЗОШЛОСЬ: ${bad}` : '\nбаланс: ОК');
process.exit(bad ? 1 : 0);
