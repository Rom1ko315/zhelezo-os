// ЖелезоOS 1.6: сборочный стол. Раньше это была отдельная программа «Собери ПК», теперь он стоит в Верстаке:
// на нём собирают и «свой стенд» (без клиента и бюджета), и системники под заказ (js/builds.js).
// Выбираешь детали, подключаешь кабели и пробуешь включить. Отдельный файл по правилу кеша.
import { h, sleep, pick } from '../util.js';
import { sfx, tone } from '../sound.js';
import { unlock } from '../achievements.js';
import { needCss } from '../extra.js';
import { askCalc } from '../wow/ask-calc.js';
import { hasPaw, findPaw, meow } from '../os12.js';
import { money } from '../wallet.js';
import { PARTS, ORDER, CABLES, fromIds, toIds, analyze, costOf, markOf } from '../pcparts.js';
import { tipAt, blink } from '../wow/tip.js';

needCss('css/os16.css');

// ids и cables — что лежит на столе с прошлого раза; save(ids, cables) — куда это записывать.
// budget — бюджет клиента (у своего стенда его нет). onBoot('good' | 'dead' | 'black') — чем кончилось включение,
// onChange() — на столе что-то поменяли. extra — кнопки, которые заказ добавляет рядом с «Включить».
// Для урока: onPress() — нажали «Включить», onLook() — открыли другой раздел, quiet — без достижений; стол отдаёт hint({ tab | item | cable | power }) — что мигает.
// Чем кончилось включение, ярлык говорит прямо у кнопки: в чёрный экран в углу никто не смотрит. ANSWER — слова, LOST — какой кабель забыт
const ANSWER = { nofp: 'Тишина: не подключена кнопка на корпусе.', noatx: 'Плате нечего есть: забыт 24-pin.', noeps: 'Крутится, а экран чёрный: забыт 8-pin процессора.', nopcie: 'Видеокарте не подключили питание.', nodisk: 'Диск не найден: забыт SATA-кабель.' };
const LOST = { nofp: 'fp', noatx: 'atx', noeps: 'eps', nopcie: 'pcie', nodisk: 'sata' };
export function assembly({ ids = {}, cables: saved = [], save = () => {}, budget = 0, onBoot = () => {}, onChange = () => {}, onPress = () => {}, onLook = () => {}, quiet = false, extra = [], alive = () => true }) {
  const build = fromIds(ids);
  let cables = new Set(saved);
  let cat = ORDER.find(k => !build[k]) || 'cpu', booting = false, hint = null, lost = '';      // lost — кабель, на котором споткнулось включение: мигает, пока не воткнут
  const award = id => { if (!quiet) unlock(id); }, calls = id => (hint ? hint.cable : lost) === id;

  const tabs = h('div', { class: 'pc-tabs' });
  const list = h('div', { class: 'pc-list' });
  const caseEl = h('div', { class: 'pc-case' });
  const cablesEl = h('div', { class: 'pc-cables' });
  const checks = h('ul', { class: 'pc-checks' });
  const totals = h('div', { class: 'pc-totals' });
  const screen = h('pre', { class: 'pc-screen', 'aria-live': 'polite' }, 'Здесь появится изображение… если всё подключено.');
  const powerBtn = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--sakura)' } }, '⏻ Включить');
  const resetBtn = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--ghost)' } }, '🧹 Разобрать');
  const el = h('section', { class: 'asm-wrap' }, h('div', { class: 'pc asm' },
    h('section', { class: 'pc-col asm-parts' }, h('h4', {}, '1. Выбери детали'), tabs, list),
    h('section', { class: 'pc-col asm-box' }, h('h4', {}, '2. Корпус'), caseEl, h('h4', {}, '3. Подключи кабели'), cablesEl),
    h('section', { class: 'pc-col asm-run' }, h('h4', {}, '4. Проверка и запуск'), checks, totals, h('div', { class: 'pc-acts' }, powerBtn, resetBtn, ...extra), screen)));

  // что на столе и на каком шаге включение — для объёмного вида (js/wow/bench3d-view.js). Сам стол от него не зависит
  el.peek = () => ({ ids: toIds(build), cables: [...cables], cat, booting, call: CABLES.find(c => calls(c.id))?.id || '' });
  let last = '';                                             // на чём остановилось включение
  const step = code => { last = code; el.dispatchEvent(new CustomEvent('asm', { detail: code })); };
  // part — сменили деталь: прежний диагноз уже ни о чём. Кабель снимает его, только если это тот самый
  const keep = part => { if (part || cables.has(lost)) lost = ''; tipAt(powerBtn, ''); save(toIds(build), [...cables]); onChange(); };

  function renderTabs() {
    tabs.replaceChildren(...ORDER.map(k => h('button', { type: 'button', class: (k === cat ? 'on ' : '') + (build[k] ? 'done' : '') + (hint?.tab === k ? ' tip-blink' : ''), onclick: () => { cat = k; renderTabs(); renderList(); onLook(); } },
      PARTS[k].icon, ' ', PARTS[k].name)));
  }
  function renderList() {
    list.replaceChildren(...PARTS[cat].items.map(it => h('button', { type: 'button', class: 'pc-item' + (build[cat]?.id === it.id ? ' on' : '') + (hint?.item === it.id ? ' tip-blink' : ''),
      onclick: () => { if (booting) return; build[cat] = it; sfx.click(); tone(300, 0.05, { type: 'square', vol: 0.06 }); const next = ORDER.find(k => !build[k]); if (next) cat = next; keep(true); renderAll(); } },
    h('b', {}, it.name), h('small', {}, it.note), h('span', { class: 'pc-price' }, it.price ? money(it.price) : 'бесплатно'))));
  }
  function slot(k, cls) {
    const it = build[k];
    return h('div', { class: `pc-slot ${cls} ${it ? 'full' : ''}`, title: it ? it.name : PARTS[k].name },
      h('span', {}, PARTS[k].icon), h('small', {}, it ? it.name : PARTS[k].name));
  }
  function renderCase() {
    const psu = slot('psu', 'psu');
    // квест «Лапки на клавиатуре»: на месте блока питания спит сбежавший кот. Переехал вместе со столом
    if (!hasPaw('psu')) {
      psu.classList.add('has-cat');
      psu.append(h('button', { class: 'pc-cat', type: 'button', title: 'Тут кто-то спит', 'aria-label': 'Кот спит на месте блока питания. Разбудить',
        onclick: () => {
          meow(0.8); findPaw('psu');
          screen.className = 'pc-screen';
          screen.textContent = 'Кот недовольно потянулся, спрыгнул с блока питания и ушёл.\nНа корпусе остался след лапки 🐾. Место под БП свободно.';
          renderCase();
        } }, '🐈‍⬛', h('small', {}, 'z-z-z')));
    }
    caseEl.replaceChildren(
      h('div', { class: 'pc-mb' + (build.mb ? ' full' : '') },
        h('small', { class: 'pc-mbname' }, build.mb ? build.mb.name : 'место для материнской платы'),
        slot('cool', 'cool'), slot('cpu', 'cpu'), slot('ram', 'ram'), slot('gpu', 'gpu'), slot('disk', 'disk')),
      psu);
  }
  function renderCables() {
    const { needCables } = analyze(build, cables);
    cablesEl.replaceChildren(...needCables.map(c => h('button', { type: 'button', class: 'pc-cable' + (cables.has(c.id) ? ' on' : '') + (calls(c.id) ? ' tip-blink' : ''),
      onclick: () => { if (booting) return; cables.has(c.id) ? cables.delete(c.id) : cables.add(c.id); tone(cables.has(c.id) ? 700 : 300, 0.06, { type: 'square', vol: 0.05 }); keep(); renderAll(); } },
    cables.has(c.id) ? '🟢 ' : '⚪ ', c.name)));
    if (!needCables.length) cablesEl.textContent = '—';
  }
  function renderChecks() {
    const a = analyze(build, cables);
    const items = [];
    for (const i of a.issues) items.push(h('li', { class: 'bad' }, '❌ ', i.t));
    for (const w of a.warns) items.push(h('li', { class: 'warn' }, '⚠️ ', w));
    if (!a.issues.length) items.push(h('li', { class: 'ok' }, '✅ Детали совместимы'));
    if (a.unplugged.length && !a.issues.some(i => i.code === 'missing')) items.push(h('li', { class: 'warn' }, `🔌 Не подключено кабелей: ${a.unplugged.length}. Это проверишь при запуске 😏`));
    checks.replaceChildren(...items);
    const price = costOf(build);
    totals.replaceChildren(
      h('div', { class: budget && price > budget ? 'asm-over' : '' }, 'Цена: ', h('b', {}, money(price)), budget ? ` из ${money(budget)}` : '', price ? askCalc(ORDER.map(k => build[k]?.price).filter(Boolean).join('+')) : null),
      h('div', {}, 'Потребление: ', h('b', {}, `~${a.draw} Вт`)),
      h('div', {}, 'ЖелезоМарк: ', h('b', {}, markOf(build).toLocaleString('ru-RU'))));
  }
  function renderAll() { renderTabs(); renderList(); renderCase(); renderCables(); renderChecks(); }

  async function boot() {
    if (booting) return;
    booting = true; powerBtn.disabled = true; lost = ''; last = ''; tipAt(powerBtn, 'Включаю…'); onPress(); renderCables();
    const a = analyze(build, cables), b = build;
    const out = (txt) => { screen.textContent += txt + '\n'; screen.scrollTop = screen.scrollHeight; };
    screen.textContent = '';
    screen.className = 'pc-screen';
    const finish = (cls) => {
      const why = last, bad = a.issues.find(i => i.code === (why === 'nodisk' ? 'm2' : why));
      booting = false; powerBtn.disabled = false; if (!alive()) return; step(cls); screen.classList.add(cls);
      lost = cls === 'good' || bad ? '' : LOST[why] || ''; renderCables();
      tipAt(powerBtn, cls === 'good' ? 'Запустилась!' : bad ? bad.t : `${ANSWER[why] || 'Не запустилась.'}${lost ? ' Нужный провод мигает.' : ''}`, { kind: cls === 'good' ? 'ok' : 'no' });
      onBoot(cls);
    };
    const wait = async ms => { await sleep(ms); return alive(); };
    sfx.click(); step('press');
    if (a.issues.some(i => i.code === 'missing')) { step('missing'); out('Нажимаешь кнопку… но собрано ещё не всё.'); out(a.issues[0].t); return finish('dead'); }
    if (!cables.has('fp')) { step('nofp'); out('Нажимаешь кнопку питания…'); if (!await wait(900)) return finish('dead'); out('…ничего.'); if (!await wait(700)) return finish('dead'); out('Кнопка на корпусе ни к чему не подключена. Классика.'); award('blackscreen'); return finish('dead'); }
    if (a.issues.some(i => i.code === 'psu')) { step('psu'); out('Щёлк!'); tone(90, 0.4, { type: 'sawtooth', vol: 0.12 }); if (!await wait(800)) return finish('dead'); out('Запахло гарью. Блок питания ушёл в закат.'); out('Совет: возьми блок с запасом.'); return finish('dead'); }
    if (!cables.has('atx')) { step('noatx'); out('Вентилятор блока питания дёрнулся и замер.'); out('Плата без 24-pin не стартует.'); award('blackscreen'); return finish('dead'); }
    out('🌀 Вентиляторы закрутились…'); step('spin');
    if (!await wait(900)) return finish('dead');
    if (!cables.has('eps')) { step('noeps'); out(''); out('Вентиляторы крутятся. Подсветка горит. Экран… чёрный.'); if (!await wait(1200)) return finish('black'); out('Ты забыл 8-pin питания процессора. Это случается с лучшими из нас.'); award('blackscreen'); return finish('black'); }
    if (a.issues.some(i => i.code === 'socket')) { step('socket'); out('Процессор не встал в сокет. Ты, конечно, давил… Ножки погнулись.'); return finish('dead'); }
    if (a.issues.some(i => i.code === 'ram')) { step('ram'); out('Модули памяти не влезли в слоты. Плата пищит:'); for (let i = 0; i < 3; i++) { tone(880, 0.35, { vol: 0.1, at: i * 0.5 }); } if (!await wait(1600)) return finish('dead'); out('бииип… бииип… бииип — нет памяти'); return finish('dead'); }
    if (a.issues.some(i => i.code === 'video')) { step('video'); out('Система работает, но изображения нет: выводить картинку нечем.'); award('blackscreen'); return finish('black'); }
    if (b.gpu?.pins && !cables.has('pcie')) { step('nopcie'); out('Экран загорелся с надписью:'); out('«Подключите питание видеокарты». Видеокарта обиделась.'); return finish('dead'); }
    if (a.issues.some(i => i.code === 'm2')) { out('SSD некуда вставить — лежит рядом с корпусом.'); }
    sfx.beep(); step('bios');
    out('ЖелезоBIOS: проверка… ОК');
    if (!await wait(500)) return finish('dead');
    out(`Процессор: ${b.cpu.name}`); out(`Память: ${b.ram.name}`); out(`Видео: ${b.gpu.id === 'none' ? 'встроенная графика' : b.gpu.name}`);
    if (!await wait(600)) return finish('dead');
    const noDisk = (b.disk.bus === 'SATA' && !cables.has('sata')) || a.issues.some(i => i.code === 'm2');
    if (noDisk) { step('nodisk'); out(''); out('Загрузочное устройство не найдено. Вставьте дискету.'); out('(диск не подключён)'); return finish('black'); }
    if (a.issues.some(i => i.code === 'cool')) { out('Загружаю ЖелезоOS…'); if (!await wait(900)) return finish('dead'); step('cool'); out('🔥 Температура ЦП: 101 °C!'); out('Аварийное выключение. Кулер явно не справляется.'); return finish('dead'); }
    out('Загружаю ЖелезоOS…');
    if (!await wait(900)) return finish('dead');
    out(''); out(`🎉 Сборка запустилась! ЖелезоМарк: ${markOf(b).toLocaleString('ru-RU')}`);
    out(pick(['Сервер-тян одобряет.', 'Можно ставить RGB и хвастаться.', 'Лишний болтик остался, как и положено.', 'Теперь главное — не обновлять BIOS.']));
    sfx.achievement();
    award('builder');
    finish('good');
  }
  powerBtn.addEventListener('click', boot);
  resetBtn.addEventListener('click', () => {
    if (booting) return;                                     // пока машина включается, руки прочь: сдать можно только то, что запустилось
    ORDER.forEach(k => delete build[k]); cables = new Set(); cat = 'cpu'; keep(true);
    screen.textContent = 'Корпус пуст. Болтик остался.'; screen.className = 'pc-screen'; renderAll();
  });
  renderAll();
  return { el, build: () => build, refresh: renderAll, hint(x) { if (JSON.stringify(x) === JSON.stringify(hint)) return; hint = x; blink(powerBtn, !!x?.power); renderTabs(); renderList(); renderCables(); } };
}
