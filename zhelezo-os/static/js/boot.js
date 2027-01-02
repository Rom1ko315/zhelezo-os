// Включение, POST, BIOS Setup, загрузка, синий экран, выключение
import { $, h, sleep, fmtBytes, settings, saveSettings, store, pick } from './util.js';
import { initAudio, sfx, setMuted, isMuted } from './sound.js';
import { live, action } from './api.js';
import { unlock } from './achievements.js';
import { avatarEl } from './avatar.js';
import { closeAll } from './wm.js';
import { findPart, questSeen } from './quest.js';
import { boltHome, flashed } from './os12.js';
import { nySeason } from './season.js';
import { parcelText } from './wow/kit-core.js';

const STAGES = ['power', 'post', 'bios', 'loader', 'desktop', 'bsod', 'shutdown'];
export function show(stage) { for (const s of STAGES) $('#' + s).hidden = s !== stage; document.body.dataset.stage = stage; }

let onDesktop = () => {};
export function setDesktopHandler(fn) { onDesktop = fn; }

// ------------------------------------------------------------------ power
export function powerScreen() {
  show('power');
  const btn = $('#powerBtn');
  btn.focus({ preventScroll: true });
  // с посылкой — без POST: гость пришёл за кассетой, а не за проверкой памяти
  btn.onclick = () => { initAudio(); boot({ fast: settings.fastboot || !!parcelText(location.hash) }); };
  parcelNote();
  // нажали, пока всё ещё грузилось (js/lang.js): включаем сами
  if (btn.hasAttribute('data-early')) { btn.removeAttribute('data-early'); $('.power-hint').textContent = 'Нажми, чтобы включить ЖелезоOS'; btn.click(); }
}
// Пришёл по общей ссылке (#track=…): говорим об этом сразу, под кнопкой. Вид — как у записки о брошенном файле (#wd-note)
function parcelNote() {
  const text = parcelText(location.hash);
  $('#parcel')?.remove();
  $('.power-hint').hidden = !!text;
  if (text) $('#powerBtn').after(h('div', { id: 'parcel', role: 'status', style: { cursor: 'pointer' }, onclick: () => $('#powerBtn').click() }, h('span', { 'aria-hidden': 'true' }, '📦'), h('div', {}, h('b', {}, text), h('small', {}, 'Нажми, чтобы включить'))));
}
addEventListener('hashchange', () => { if (document.body.dataset.stage === 'power') parcelNote(); });

// ------------------------------------------------------------------ boot chain
let bootId = 0;
export async function boot({ fast = false } = {}) {
  const my = ++bootId;
  const alive = () => my === bootId;
  if (!fast) {
    let toBios = await post(alive);
    // после BIOS с разгоном до 9000 МГц — снова POST, чтобы показать провал разгона
    while (toBios && alive()) {
      await bios();
      if (!alive()) return;
      toBios = settings.ram === '9000' ? await post(alive) : false;
    }
    if (!alive()) return;
  }
  await loader(fast ? 700 : 2300, alive);
  if (!alive()) return;
  show('desktop');
  sfx.startup();
  unlock('boot');
  const hr = new Date().getHours();
  if (hr >= 0 && hr < 5) unlock('night');
  onDesktop();
}

// ------------------------------------------------------------------ POST
function post(alive) {
  return new Promise(async resolve => {
    show('post');
    const out = $('#postText');
    out.innerHTML = '';
    let skip = false, bios = false, finished = false;
    const end = v => { if (finished) return; finished = true; cleanup(); resolve(v); };
    const onKey = e => {
      if (e.key === 'Delete' || e.key === 'Del' || e.key === 'F2') { e.preventDefault(); bios = true; skip = true; }
      else if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { skip = true; }
    };
    const onClick = e => { if (!e.target.closest('button')) skip = true; };
    const cleanup = () => { removeEventListener('keydown', onKey); $('#post').removeEventListener('click', onClick); };
    addEventListener('keydown', onKey);
    $('#post').addEventListener('click', onClick);
    $('#postDel').onclick = () => { bios = true; skip = true; };
    $('#postSkip').onclick = () => { skip = true; };

    const line = (txt = '', cls = '') => { const s = h('span', { class: cls }, txt); out.append(s, '\n'); return s; };
    const wait = async ms => { if (!skip) await sleep(ms); };
    const s = live.snap;
    const sys = s?.sys || {};
    const memKb = Math.round((s?.mem?.total || 8 * 2 ** 30) / 1024);
    const returning = store.get('booted', false);
    store.set('booted', true);
    const k = returning ? 0.55 : 1;

    sfx.beep();
    line('  ✿ ЖелезоBIOS v6.26', 'logo');
    line('    (C) 2026 Sakura Megatrends, Inc.', 'logo');
    line('');
    await wait(260 * k);
    line(flashed() ? 'Плата: «Железячница-сама» Rev 2.0    BIOS 0xCAFE (прошит прищепкой)' : 'Плата: «Железячница-сама» Rev 1.0    BIOS от 08.11.2026');
    line(`Процессор: ${sys.cpuModel || 'определяется…'}`, 'hi');
    await wait(220 * k);
    line(`Ядер обнаружено: ${sys.cores || '?'} … `).append(h('span', { class: 'ok' }, 'ОК'));
    const memLine = line('Проверка памяти: 0 КБ');
    const steps = skip ? 1 : 22;
    for (let i = 1; i <= steps; i++) {
      memLine.textContent = `Проверка памяти: ${Math.round(memKb * i / steps).toLocaleString('ru-RU')} КБ`;
      await wait(32 * k);
    }
    memLine.textContent = `Проверка памяти: ${memKb.toLocaleString('ru-RU')} КБ `;
    memLine.append(h('span', { class: 'ok' }, 'ОК'));

    if (settings.ram === '9000' && boltHome()) {
      // награда за квест: болтик прижимает радиатор памяти, и разгон наконец проходит
      await wait(200 * k);
      line('Разгон памяти: 9000 МГц … ').append(h('span', { class: 'ok' }, 'ОК'));
      line('    Радиатор памяти прижат тем самым болтиком. Держится. На удачу.', 'hi');
      line('    Профиль: DDR5-9000 CL14 [BOLT-MOD]', 'logo');
      unlock('oc_fail');
      if (questSeen()) unlock('oc_ok');
    } else if (settings.ram === '9000') {
      line('');
      line('!!! Разгон памяти до 9000 МГц не удался.', 'bad');
      line('    Память откатилась на 3200 МГц. Модули обиделись, но живы.', 'warn');
      line('    Нажми любую клавишу или кликни, чтобы продолжить…', 'hi');
      saveSettings({ ram: '3200' });
      unlock('oc_fail');
      sfx.error();
      skip = false;
      await new Promise(r => { const f = () => { removeEventListener('keydown', f); $('#post').removeEventListener('pointerdown', f); r(); }; addEventListener('keydown', f); $('#post').addEventListener('pointerdown', f); });
      if (!alive()) return end(false);
    }
    line('');
    line('Поиск накопителей…');
    await wait(240 * k);
    line(`  SATA-0: Системный диск ${fmtBytes(s?.disk?.total)} … `).append(h('span', { class: 'ok' }, 'ОК'));
    await wait(160 * k);
    if (questSeen()) line('  SATA-1: Болтик (не лишний) … ').append(h('span', { class: 'ok' }, 'НА МЕСТЕ, НА УДАЧУ'));
    else line('  SATA-1: Лишний болтик … ').append(h('span', { class: 'warn' }, 'НЕ ОПРЕДЕЛЁН'));
    line('  USB: 1 клавиатура, 1 мышь, 3 кабеля непонятного назначения');
    line(`  Температура ЦП: ${s?.temp != null ? s.temp.toFixed(0) + ' °C' : 'датчик спит, не будим'}`);
    line(`  Турбо-режим: ${settings.turbo}    RGB: ${settings.rgb ? 'ВКЛ (+30% FPS)' : 'выкл'}`);
    if (flashed()) {
      const v = settings.vcore || 'Авто';
      line(`  Напряжение ЦП: ${v}${v === 'На все деньги' ? ' (блок питания перекрестился)' : ''}    Квантовый разгон: ${settings.quantum ? 'ВКЛ' : 'выкл'}`, settings.quantum ? 'logo' : '');
    }
    line('');
    line('Нажми DEL, чтобы войти в BIOS Setup. ESC — пропустить.', 'hi');
    const deadline = Date.now() + (bios ? 0 : 1700 * k + 1500);
    skip = false;
    while (Date.now() < deadline && !skip && alive()) await sleep(50);
    end(bios);
  });
}

// ------------------------------------------------------------------ BIOS Setup
const BIOS_TABS = [
  { name: 'Главная', items: [
    { label: 'Системное время', info: () => new Date().toLocaleTimeString('ru-RU') , help: 'Время идёт. Даже в BIOS.' },
    { label: 'Системная дата', info: () => new Date().toLocaleDateString('ru-RU'), help: 'Если тут 2005 год — пора менять батарейку CR2032.' },
    { label: 'Процессор', info: () => live.snap?.sys?.cpuModel || '—', help: 'Настоящий процессор сервера, на котором ты сейчас сидишь.' },
    { label: 'Память', info: () => fmtBytes(live.snap?.mem?.total), help: 'Вся память сервера. Хватит на 3 вкладки Chrome.' },
    { label: 'Владелец', info: () => 'Железячница-сама', help: 'Человек, у которого больше кабелей, чем нужно.' },
    { label: 'Лишних болтиков', info: () => questSeen() ? '0 (он не лишний)' : '1', poke: true,
      help: 'Остался после сборки. Никто не знает, откуда он. Enter — слегка тряхнуть системный блок и послушать, как он там катается.' },
  ] },
  { name: 'Разгон', items: [
    { key: 'ram', label: 'Частота памяти', opts: ['2133', '3200', '9000'], fmt: v => v + ' МГц',
      help: () => boltHome() ? '9000 МГц теперь держатся: радиатор памяти прижат тем самым болтиком. Не лишним.' : '9000 МГц — смело. Очень смело. Попробуй, посмотрим, что будет.' },
    { key: 'turbo', label: 'Турбо-режим', opts: ['Вкл', 'Очень вкл', 'Выкл'], help: '«Очень вкл» ничем не отличается от «Вкл», но так приятнее.' },
    { key: 'rgb', label: 'RGB-подсветка', opts: [false, true], fmt: v => v ? 'Вкл (+30% FPS)' : 'Выкл', help: 'Научно доказано: радуга ускоряет всё. Включит радужный режим ОС.' },
    { key: 'crt', label: 'ЭЛТ-монитор', opts: [false, true], fmt: v => v ? 'Вкл' : 'Выкл', help: 'Полоски, мерцание и запах 2003 года.' },
    { label: 'Напряжение ЦП', info: () => 'Авто (и пусть так и будет)', when: () => !flashed(), help: 'Эту настройку у тебя отобрали ради твоей же безопасности. Говорят, её возвращает прошивка Rev 2.0.' },
    // после прошивки микросхемы (заказ ранга S на Верстаке) плата становится Rev 2.0 и перестаёт осторожничать
    { key: 'vcore', label: 'Напряжение ЦП', opts: ['Авто', '1,35 В', '1,50 В', 'На все деньги'], when: flashed, help: 'Прошивка Rev 2.0 вернула тебе эту настройку. Ни на что не влияет, но как приятно крутить.' },
    { key: 'quantum', label: 'Квантовый разгон', opts: [false, true], fmt: v => v ? 'Вкл' : 'Выкл', when: flashed, help: 'Окна открываются раньше, чем ты кликнул. Почти. Ускоряет все анимации ЖелезоOS и даёт золотую плашку в neofetch.' },
  ] },
  { name: 'Загрузка', items: [
    { key: 'fastboot', label: 'Быстрая загрузка', opts: [false, true], fmt: v => v ? 'Вкл' : 'Выкл', help: 'Пропускать POST при включении. Но тогда не увидишь болтик.' },
    { key: '_sound', label: 'Звук', opts: [true, false], fmt: v => v ? 'Вкл' : 'Выкл', help: 'Пищалка, чиптюн и прочие радости.' },
    { label: 'Порядок загрузки', info: () => '1. ЖелезоOS  2. Дискета 1,44 МБ (пустая)  3. Сеть (кабель на полу)', help: 'Дискету можно не вставлять. Её всё равно нет.' },
  ] },
  { name: 'Выход', items: [
    { act: 'save', label: 'Сохранить и выйти', help: 'Применить настройки и загрузить ЖелезоOS. (F10)' },
    { act: 'discard', label: 'Выйти без сохранения', help: 'Как будто ничего не было.' },
    { act: 'defaults', label: 'Загрузить настройки по умолчанию', help: 'Вернуть заводские. Болтик останется.' },
    { act: 'optimal', label: 'Загрузить «оптимальные» настройки', help: 'Никто не знает, что это делает. Даже производитель.' },
  ] },
];

function bios() {
  return new Promise(resolve => {
    unlock('bios');
    show('bios');
    const root = $('#bios');
    const draft = { ...settings, _sound: !isMuted(), vcore: settings.vcore || 'Авто', quantum: !!settings.quantum };
    let tab = 0, sel = 0, modal = null, shakes = 0;
    const clock = setInterval(() => !modal && render(), 1000);

    const itemsOf = t => BIOS_TABS[t].items.filter(it => !it.when || it.when());
    const helpOf = it => (typeof it?.help === 'function' ? it.help() : it?.help) || '';
    function cur() { return itemsOf(tab)[sel]; }
    function val(it) { return it.info ? it.info() : it.key ? (it.fmt ? it.fmt(draft[it.key]) : draft[it.key]) : ''; }
    function render() {
      const items = itemsOf(tab);
      root.replaceChildren(
        h('div', { class: 'bios-head' }, 'ЖелезоBIOS Setup Utility — Sakura Megatrends'),
        h('div', { class: 'bios-tabs', role: 'tablist' }, BIOS_TABS.map((t, i) => h('button', { type: 'button', class: i === tab ? 'on' : '', onclick: () => { tab = i; sel = 0; render(); } }, t.name))),
        h('div', { class: 'bios-main' },
          h('div', { class: 'bios-items' }, items.map((it, i) => h('button', {
            type: 'button', class: `bios-item ${it.info ? 'info' : ''} ${i === sel ? 'sel' : ''}`,
            onclick: () => { sel = i; activate(); },
          }, h('span', {}, it.label), h('span', { class: 'val' }, it.act ? '' : it.info ? val(it) : `[${val(it)}]`)))),
          h('div', { class: 'bios-help' }, h('h4', {}, 'Справка'), helpOf(cur()))),
        h('div', { class: 'bios-foot' },
          h('span', {}, '←→ вкладка'), h('span', {}, '↑↓ выбор'), h('span', {}, 'Enter изменить'),
          h('button', { type: 'button', onclick: () => doAct('save') }, 'F10 сохранить и выйти'),
          h('button', { type: 'button', onclick: () => doAct('discard') }, 'Esc выйти')),
        modal || '');
    }
    function activate() {
      const it = cur();
      if (it && it.poke) return poke();
      if (!it || it.info) { render(); return; }
      if (it.act) return doAct(it.act);
      const i = it.opts.indexOf(draft[it.key]);
      draft[it.key] = it.opts[(i + 1) % it.opts.length];
      sfx.click();
      render();
    }
    // системный блок можно потрясти: на третий раз из него выпадает часть болтика
    function poke() {
      shakes++;
      sfx.squish();
      if (shakes < 3) return say(shakes === 1 ? 'Ты тряхнул системный блок. Внутри что-то перекатилось.' : 'Ещё раз. Теперь звякнуло где-то у блока питания.');
      shakes = 0;
      say(findPart('slot') ? 'Дзынь! Из вентиляционной решётки выпал шлиц от болтика. Ты кладёшь его в карман.' : 'Больше ничего не выпадает. Только пыль 2019 года.');
    }
    function say(text, then) {
      modal = h('div', { class: 'bios-dialog', role: 'alertdialog' }, h('div', {}, text), h('button', { type: 'button', onclick: () => { modal = null; then ? then() : render(); } }, 'OK'));
      render();
      modal.querySelector('button').focus();
    }
    function doAct(a) {
      if (a === 'save') {
        const { _sound, ...rest } = draft;
        saveSettings(rest);
        setMuted(!_sound);
        return finish();
      }
      if (a === 'discard') return finish();
      if (a === 'defaults') { Object.assign(draft, { ram: '3200', turbo: 'Вкл', rgb: false, crt: false, fastboot: false, _sound: true, vcore: 'Авто', quantum: false }); return say('Настройки по умолчанию загружены. Болтик на месте.'); }
      if (a === 'optimal') return say(pick(['Оптимальные настройки загружены. Ничего не изменилось. Как и всегда.', 'Ошибка: оптимальность не найдена. Попробуйте позже.', 'Готово! (мы не уверены, что именно)']));
    }
    function finish() { clearInterval(clock); removeEventListener('keydown', onKey); resolve(); }
    function onKey(e) {
      if (modal) { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); modal = null; render(); } return; }
      const items = itemsOf(tab);
      if (e.key === 'ArrowRight') { tab = (tab + 1) % BIOS_TABS.length; sel = 0; }
      else if (e.key === 'ArrowLeft') { tab = (tab + BIOS_TABS.length - 1) % BIOS_TABS.length; sel = 0; }
      else if (e.key === 'ArrowDown') sel = (sel + 1) % items.length;
      else if (e.key === 'ArrowUp') sel = (sel + items.length - 1) % items.length;
      else if (e.key === 'Enter' || e.key === ' ' || e.key === '+' || e.key === '-') { e.preventDefault(); return activate(); }
      else if (e.key === 'F10') { e.preventDefault(); return doAct('save'); }
      else if (e.key === 'Escape') return doAct('discard');
      else return;
      e.preventDefault();
      sfx.click();
      render();
    }
    addEventListener('keydown', onKey);
    render();
  });
}

// ------------------------------------------------------------------ loader
const LOADER_TIPS = ['Уговариваю вентиляторы…', 'Загружаю драйвер для чайника…', 'Считаю лишние болтики…', 'Намазываю термопасту…',
  'Бужу Сервер-тян…', 'Распутываю кабели…', 'Проверяю, включена ли розетка…', 'Прогреваю ламповый звук…'];
async function loader(ms, alive) {
  show('loader');
  const txt = $('#loaderText');
  const t0 = Date.now();
  // зимой загрузчик тоже готовится к празднику
  const tips = nySeason() ? ['Стряхиваю снег с радиатора…', 'Распутываю гирлянду…', 'Прячу подарки в /tmp…', ...LOADER_TIPS] : LOADER_TIPS;
  let i = Math.floor(Math.random() * tips.length);
  while (Date.now() - t0 < ms && alive()) {
    txt.textContent = tips[i++ % tips.length];
    await sleep(Math.min(650, ms / 3));
  }
}

// ------------------------------------------------------------------ BSOD
const STOP_CODES = ['LISHNIY_BOLTIK_EXCEPTION', 'KTO_TO_SDELAL_RM_RF', 'TERMOPASTA_NOT_FOUND', 'KABEL_NA_POLU', 'RGB_OVERFLOW', 'IRQL_NOT_LESS_OR_EQUAL_KOFE'];
export async function bsod(code = pick(STOP_CODES)) {
  closeAll();
  sfx.bsod();
  unlock('bsod');
  action('bsod');
  show('bsod');
  const root = $('#bsod');
  const pctEl = h('span', {}, '0');
  const qr = h('div', { class: 'qr', 'aria-hidden': 'true' });
  for (let i = 0; i < 121; i++) qr.append(h('i', { class: Math.random() > 0.5 || [0, 1, 2, 10, 11, 12, 22, 23, 24].includes(i % 121) ? 'w' : '' }));
  root.replaceChildren(
    h('div', { class: 'sad' }, ':('),
    h('p', {}, 'На вашем ПК возникла проблема, и его необходимо перезагрузить. Мы лишь собираем некоторые сведения об ошибке и всё равно никуда их не отправим.'),
    h('p', {}, pctEl, '% выполнено'),
    h('div', { class: 'row' }, qr, h('div', {},
      h('div', {}, 'Сервер-тян уже в курсе и немного расстроена.'),
      h('div', {}, `Код остановки: ${code}`),
      h('div', {}, 'Что не удалось: lishniy_boltik.sys'))));
  let p = 0, done = false;
  await new Promise(resolve => {
    const t = setInterval(() => {
      p = Math.min(100, p + Math.ceil(Math.random() * 9));
      pctEl.textContent = p;
      if (p >= 100) { clearInterval(t); setTimeout(resolve, 700); }
    }, 180);
    const skip = () => { if (p > 20 && !done) { clearInterval(t); resolve(); } };
    root.onclick = skip;
    addEventListener('keydown', skip, { once: true });
  });
  done = true;
  boot({ fast: false });
}

// ------------------------------------------------------------------ shutdown / reboot
export async function shutdown() {
  closeAll();
  sfx.shutdown();
  unlock('shutdown');
  show('shutdown');
  const root = $('#shutdown');
  const av = h('div', { class: 'av' }, avatarEl());
  av.firstElementChild.dataset.mouth = 'open';
  root.replaceChildren(h('div', { class: 'bye' }, av, h('div', {}, 'ЖелезоOS завершает работу…'), h('div', { style: { fontSize: '.6em', opacity: '.7' } }, 'Сервер-тян машет тебе ручкой 👋')));
  await sleep(2200);
  root.replaceChildren(h('div', {}, 'Теперь компьютер можно выключить.', h('small', {}, 'Сервер-тян, кстати, никогда не выключается. Кликни, чтобы включить снова.')));
  root.onclick = () => { root.onclick = null; powerScreen(); };
}

export function reboot() { closeAll(); sfx.shutdown(); boot({ fast: false }); }
