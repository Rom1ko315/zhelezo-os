// Мелкие программы: гостевая, оракул, блокнот, корзина, настройки, достижения, приветствие, о системе
import { registerApp, open, dialog } from '../wm.js';
import { h, bus, store, pick, fmtTime, settings, saveSettings, resetSettings, toast } from '../util.js';
import { live, guestbookList, guestbookPost } from '../api.js';
import { sfx } from '../sound.js';
import { ACH, has, unlock, tally, resetAch, count } from '../achievements.js';
import { avatarEl } from '../avatar.js';
import { findPart, questSeen } from '../quest.js';
import { VERSION, flashed, pawsDone } from '../os12.js';
import { ownedSecrets } from '../secret.js';
import { shiftComplete } from '../os13.js';
import { nySeason, SEASON_ACH, hasSeasonAch } from '../season.js';
import { hasItem, itemsOf } from '../wallet.js';
import { deskFile, deskFiles, deskText, setDeskText } from '../deskfiles.js';

// ------------------------------------------------------------------ гостевая книга
registerApp({
  id: 'guestbook', title: 'Гостевая книга', icon: '📖', w: 560, h: 600, color: 'lemon',
  render(body) {
    const counter = h('div', { class: 'gb-counter', 'aria-label': 'Счётчик посетителей' });
    const name = h('input', { class: 'field', maxlength: '24', placeholder: 'Твоё имя (или останешься ' + (live.nick || 'гостем') + ')', 'aria-label': 'Имя' });
    const text = h('textarea', { class: 'field', rows: '3', maxlength: '300', placeholder: 'Напиши что-нибудь хорошее. Ссылки нельзя.', 'aria-label': 'Сообщение', required: true });
    const hp = h('input', { class: 'hp', name: 'website', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true' });
    const left = h('small', { class: 'muted' }, '300');
    const msg = h('div', { class: 'gb-msg', 'aria-live': 'polite' });
    const list = h('div', { class: 'gb-list' });
    const send = h('button', { class: 'btn', type: 'submit', style: { '--c': 'var(--sakura)' } }, '✍️ Оставить запись');
    const form = h('form', {}, name, text, hp, h('div', { class: 'row' }, left, send));
    body.append(h('div', { class: 'gb' },
      h('div', { class: 'gb-head' }, h('h3', {}, '★ Добро пожаловать в мою гостевую книгу! ★'), h('div', {}, 'Вы посетитель №', counter)),
      h('div', { class: 'gb-construct' }, h('span', {}, '🚧 Сайт в разработке с 2005 года 🚧')),
      form, msg, list));

    const setCounter = n => counter.replaceChildren(...String(n ?? 0).padStart(6, '0').split('').map(d => h('span', {}, d)));
    setCounter(live.snap?.counters?.visits);
    text.addEventListener('input', () => { left.textContent = String(300 - text.value.length); });

    async function load() {
      const r = await guestbookList();
      const es = r.entries || [];
      list.replaceChildren(...(es.length ? es.map(e => h('article', { class: 'gb-entry' },
        h('header', {}, h('b', {}, e.name), h('span', {}, new Date(e.t * 1000).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))),
        h('p', {}, e.text))) : [h('p', { class: 'muted' }, r.error || 'Пока пусто. Стань первым!')]));
    }
    form.addEventListener('submit', async e => {
      e.preventDefault();
      send.disabled = true; msg.textContent = 'Отправляю…';
      const r = await guestbookPost(name.value.trim(), text.value.trim(), hp.value);
      send.disabled = false;
      if (r.ok) { text.value = ''; left.textContent = '300'; msg.textContent = 'Спасибо! Запись добавлена 💖'; sfx.notify(); unlock('guestbook'); load(); }
      else { msg.textContent = r.error || 'Не получилось. Попробуй позже.'; sfx.error(); }
    });
    const off = bus.on('pet:event', ev => { if (ev.type === 'guestbook') load(); });
    const offS = bus.on('snap', s => setCounter(s.counters?.visits));
    load();
    return () => { off(); offS(); };
  },
});

// ------------------------------------------------------------------ оракул
const ANSWERS = ['Оракул говорит: нет. Всё и так работает. Не трогай.', 'Оракул говорит: да! Но сначала сделай точку восстановления. Хотя ты не сделаешь.',
  'Оракул говорит: подожди неделю, пусть другие побудут подопытными.', 'Оракул говорит: обнови! Но, возможно, потом придётся откатывать. Возможно, дважды.',
  'Оракул в отпуске. Оставьте сообщение после синего экрана.', 'Звёзды говорят: сначала проверь кабель.', 'Определённо да. Если ты не в пятницу вечером.',
  'Туманно. Попробуй после перезагрузки.', 'Бета-драйвер? Смелое решение. Уважаю.', 'Да, но сохрани старый установщик в папку «НЕ УДАЛЯТЬ 2».'];
registerApp({
  id: 'oracle', title: 'Оракул драйверов', icon: '🔮', w: 440, h: 470, color: 'sky',
  render(body) {
    const eye = h('div', { class: 'eye' }, 'Спроси меня');
    const ball = h('button', { class: 'ball', type: 'button', 'aria-label': 'Встряхнуть шар' }, eye);
    const ans = h('div', { class: 'oracle-ans', 'aria-live': 'polite' }, 'Стоит ли обновлять драйвер видеокарты прямо сейчас? Встряхни шар и узнаешь.');
    body.append(h('div', { class: 'oracle' }, ball, ans, h('button', { class: 'btn', type: 'button', onclick: ask, style: { '--c': 'var(--grape)' } }, '🔮 Спросить оракула')));
    let last = -1;
    function ask() {
      ball.classList.remove('shake'); void ball.offsetWidth; ball.classList.add('shake');
      sfx.pop();
      eye.textContent = '…';
      setTimeout(() => {
        let i; do { i = Math.floor(Math.random() * ANSWERS.length); } while (i === last); last = i;
        eye.textContent = pick(['ДА', 'НЕТ', 'ХМ', '???', 'НЕ СЕЙЧАС', 'ОТКАТ']);
        ans.textContent = ANSWERS[i];
        tally('oracle', 5, 'oracle');
      }, 600);
    }
    ball.addEventListener('click', ask);
  },
});

// ------------------------------------------------------------------ блокнот
const DOCS = {
  'readme.txt': `ЖелезоOS ${VERSION} — читай меня
==========================

Привет! Ты внутри ЖелезоOS: маленькой операционки, которая живёт прямо в браузере.

Главная жительница — Сервер-тян 🌸. Её настроение зависит от сервера,
на котором работает сайт. На настоящем сервере она не притворялась.
Сейчас это витрина без сервера: он, погода и другие гости имитируются
в твоём браузере. Всё остальное работает по-настоящему.

  • процессор нагружен → она потеет
  • ночью → спит (но можно разбудить)
  • давно не кормили → грустит
  • её возраст — это аптайм сервера
  • сервер перезагрузили → она в шоке

На настоящем сервере сытость и любовь были общими для всех посетителей.
В витрине Сервер-тян помнит тебя между визитами: уйдёшь надолго —
проголодается и заскучает.

А ещё она ест лишние файлы. Перетащи файл к ней в комнату или на её
значок на рабочем столе. Пока несёшь, она уже открывает рот.

Поиграть:
  - ПиксельБокс-8: пять картриджей и зал славы
  - Конденсаторы: сапёр, где мины — вздутые конденсаторы
  - Термопаста: сколько баллов наберёшь за мазок?
  - Собери ПК: детали, кабели и момент истины на кнопке питания.
    Теперь стоит в Верстаке, вместе со сборками под заказ

Потыкать:
  - Терминал: help, neofetch, top, ping, hack, matrix
  - BIOS: нажми DEL во время загрузки
  - ЖелезоПейнт: нарисуй пиксель-арт и повесь в галерею
  - ЖелезоНавигатор: сайты «Железной паутины»
  - гостевая книга и оракул драйверов

Новое в версии 1.7:
  - ЖелезоOS стала витриной. Сервера больше нет: Сервер-тян живёт прямо
    в твоём браузере и помнит тебя между визитами
  - показатели сервера, погода за окном и другие гости теперь имитация.
    Гости заходят, кормят, пишут в гостевую и вешают рисунки
  - твои записи, рекорды, рисунки и голоса в опросах хранятся у тебя
    в браузере и никуда не уходят
  - курсоры других гостей по умолчанию выключены. Включаются в Панели
    управления, там так и написано: симуляция
  - исходный код открыт. Ссылка лежит в окне «О ЖелезоOS»

Что появилось в версии 1.6:
  - на рабочем столе можно заводить свои файлы: правый клик → «Создать
    документ» или «Создать папку». Документ пишется в Блокноте, а лишнее
    съест Сервер-тян. Корзина не поможет: там болтик
  - «Собери ПК» переехал в Верстак. Свой стенд остался, а рядом с ним
    появились клиенты: несут задачу, бюджет в шайбах и много слов
  - детали теперь стоят шайбы, по прайсу Палыча. Платит за них клиент,
    мастеру остаётся плата за работу. И сдача, если повезёт

Что появилось в версии 1.5:
  - в ПиксельБокс-8 пятый картридж: «Конвейер». Ты контролёр ОТК: годные
    детали пропускаешь, брак сбрасываешь. Зал славы у него свой
  - на форуме железячников появились опросы: наконец-то узнаем, сколько
    у кого осталось болтиков

Что появилось в версии 1.4:
  - за ремонты на Верстаке теперь платят. Шайбами. Тем, кто чинил раньше,
    зарплату начислили задним числом
  - в Железной паутине открылся радиорынок: инструмент, обои и наряды для
    Сервер-тян. Продавца зовут Палыч, и с ним можно торговаться
  - каждый день на стенд Верстака ставят новый системник. Чинить его не надо:
    надо понять, что сломалось. Поломка у всех гостей одна и та же

Что появилось в версии 1.3:
  - на Верстаке открылась вторая смена: ночью туда несут то, о чём днём
    стыдно рассказать. Пускают после двух дневных заказов
  - форум железячников теперь обсуждает твои ремонты. И не только ремонты
  - у форума появился закрытый раздел. Туда пускают своих
  - зимой в ЖелезоOS идёт снег. Когда именно, календарь знает лучше меня

Что появилось в версии 1.2:
  - Верстак: сервисный центр на рабочем столе. Шесть заказов от ранга E до S:
    тумблер на блоке питания, плёнка на кулере, погнутые ножки сокета,
    вздутые конденсаторы, прищепка-программатор и прогрев чипа феном
  - Форум железячников в ЖелезоНавигаторе. Модератор вывесил там доску квестов
  - из ТехноКотов сбежал кот и наследил по всей системе. Куда он направился,
    пока не знают даже сами ТехноКоты
  - dmesg в терминале ворчит на какую-то микросхему. Наверное, ничего важного
  - болтик теперь при деле. Но это узнают только те, кто вернул его на место

Что появилось в версии 1.1:
  - Дневник Сервер-тян: она сама записывает, как прошёл каждый день сервера
  - Радар гостей: карта мира, на которой видно, из каких стран сейчас гости
  - ЖелезоПочта: письма от Сервер-тян. И спам. Куда же без спама
  - Диспетчер задач: правый клик по панели задач. Не все процессы можно снять
  - говорят, лишний болтик на самом деле не лишний. Но это только слухи

Послушать:
  - ЧипАмп: 9 чиптюн-треков, сочинённых для ЖелезоOS,
    9 живых каналов Radio Paradise и Claude FM — лоу-фай эфир для кода

Проверить СВОЙ компьютер:
  - ЖелезоИнфо: что браузер знает о твоём железе + тесты памяти и ЦП
  - ЖелезоСтресс: прогрей процессор и память, поищи ошибки и троттлинг
  - Пушистый бублик: нагрузи видеокарту мехом из сотен слоёв

  Эти три грузят твой компьютер, а не сервер. Вентиляторы зашумят — это нормально.

Ещё есть ${ACH.length} достижений. Некоторые очень секретные.

Не делай rm -rf /. Ну, или делай. Мы не осуждаем.`,
  'болтик.txt': 'Это лишний болтик.\nОн остался после сборки. Откуда — неизвестно.\nВыбрасывать нельзя: вдруг пригодится.\n\nСтатус: НЕ ОПРЕДЕЛЁН.',
  'заметки.txt': '',
};
registerApp({
  id: 'notepad', title: 'Блокнот', icon: '📝', w: 600, h: 480, color: 'ghost',
  render(body, win, args) {
    // документы с рабочего стола (js/deskfiles.js) живут в том же списке под ключом desk:<id>;
    // их текст хранится по id, а не по имени, поэтому свой «readme.txt» гостя не затрёт настоящий
    const deskId = f => (f.startsWith('desk:') ? f.slice(5) : null);
    let file = args.desk && deskFile(args.desk) ? 'desk:' + args.desk : args.file || 'readme.txt';
    let goneName = '';
    const sel = h('select', { 'aria-label': 'Файл' });
    const fill = () => sel.replaceChildren(...Object.keys(DOCS).map(f => h('option', { value: f }, f)),
      ...deskFiles().filter(f => f.kind === 'txt').map(f => h('option', { value: 'desk:' + f.id }, `🖥️ ${f.name}`)),
      ...(deskId(file) && !deskFile(deskId(file)) ? [h('option', { value: file, disabled: true }, `🍙 ${goneName}`)] : []));
    fill();
    const ta = h('textarea', { spellcheck: 'false', 'aria-label': 'Текст' });
    const status = h('span', {}, '');
    const pos = h('span', {}, 'Стр 1, стлб 1');
    const save = h('button', { class: 'btn sm', type: 'button' }, '💾 Сохранить');
    const revert = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--ghost)' } }, '↩ Как было');
    body.append(h('div', { class: 'np' }, h('div', { class: 'np-bar' }, sel, save, revert), ta, h('div', { class: 'np-status' }, status, pos)));
    const key = f => 'doc:' + f;
    function load(f) {
      const id = deskId(f), d = id && deskFile(id);
      if (id && !d) f = 'readme.txt';
      file = f; sel.value = f;
      if (d) {
        goneName = d.name;
        ta.value = deskText(id);
        win.setTitle(`${d.name} — Блокнот`);
        status.textContent = 'Документ с рабочего стола';
        return;
      }
      ta.value = store.get(key(f), null) ?? DOCS[f];
      win.setTitle(`${f} — Блокнот`);
      status.textContent = store.get(key(f), null) != null ? 'Твоя версия (хранится в браузере)' : 'Оригинал';
    }
    sel.addEventListener('change', () => load(sel.value));
    save.addEventListener('click', () => {
      const id = deskId(file);
      if (id) {
        if (!setDeskText(id, ta.value)) { sfx.error(); status.textContent = 'Файла уже нет на рабочем столе. Сохранить некуда.'; return; }
      } else store.set(key(file), ta.value);
      status.textContent = 'Сохранено в браузере ✔'; sfx.notify();
    });
    // у документа с рабочего стола оригинала нет: «Как было» возвращает последнее сохранённое
    revert.addEventListener('click', () => { if (deskId(file)) { if (deskFile(deskId(file))) load(file); return; } store.set(key(file), null); load(file); });
    // файл со стола переименовали или скормили Сервер-тян
    const offDesk = bus.on('deskfiles', () => {
      const id = deskId(file), d = id && deskFile(id);
      fill(); sel.value = file;
      if (d) { goneName = d.name; win.setTitle(`${d.name} — Блокнот`); }
      else if (id) status.textContent = 'Этого файла больше нет на рабочем столе. Текст ещё здесь: скопируй, если нужен.';
    });
    ta.addEventListener('input', () => { status.textContent = 'Изменено…'; });
    const upd = () => { const v = ta.value.slice(0, ta.selectionStart).split('\n'); pos.textContent = `Стр ${v.length}, стлб ${v[v.length - 1].length + 1}`; };
    ta.addEventListener('keyup', upd); ta.addEventListener('click', upd);
    load(file);
    return { onArgs: a => { if (a.desk && deskFile(a.desk)) { fill(); load('desk:' + a.desk); } else if (a.file) load(a.file); }, cleanup: offDesk };
  },
});

// ------------------------------------------------------------------ корзина
const TRASH = [
  { name: 'лишний_болтик.obj', icon: '🔩', size: '2 КБ', about: 'Тот самый болтик. Удалить невозможно: он ещё пригодится. Наверное.' },
  { name: 'драйвер_видеокарты_2019.exe', icon: '💾', size: '512 МБ', about: 'Последний драйвер, с которым всё работало. Хранится на всякий случай.' },
  { name: 'мои_надежды_на_разгон.zip', icon: '🗜️', size: '0 Б', about: 'Архив пуст. Как и надежды.' },
  { name: 'термопаста_старая.bak', icon: '🧴', size: '4 г', about: 'Засохла в 2021 году. Выбросить жалко.' },
  { name: 'кабель_непонятный.usb', icon: '🔌', size: '1,5 м', about: 'Неизвестный кабель. Подходит ни к чему. Хранится вечно.' },
  { name: 'план_уборки_кабелей.docx', icon: '📄', size: '12 КБ', about: 'Создан 3 года назад. Ни разу не открыт.' },
];
registerApp({
  id: 'trash', title: 'Корзина', icon: '🗑️', w: 520, h: 400, color: 'ghost',
  render(body) {
    // лишний болтик можно потрясти: из файла выпадает часть для квеста
    async function look(f) {
      const bolt = f.name.startsWith('лишний_болтик');
      const r = await dialog({ title: f.name, icon: f.icon, text: `${f.about} (${f.size})`, buttons: bolt ? [{ label: 'ОК', value: true }, { label: '🫨 Потрясти файл', value: 'shake' }] : undefined });
      if (r === 'shake') dialog({ title: f.name, icon: '🔩', text: findPart('rod') ? 'Из файла выпал стержень от болтика. Сам файл на месте: удалить его по-прежнему нельзя.' : 'Файл гремит, но больше из него ничего не выпадает.' });
    }
    const files = h('ul', { class: 'files' }, TRASH.map(f => h('li', {}, h('button', { type: 'button', title: f.name, onclick: () => look(f) },
      h('span', { class: 'fi' }, f.icon), f.name))));
    body.append(h('div', { class: 'trash' },
      h('div', { class: 'trash-bar' }, h('span', {}, `Объектов: ${TRASH.length}`),
        h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--danger)' }, onclick: empty }, '🔥 Очистить корзину')), files));
    async function empty() {
      const ok = await dialog({ title: 'Очистка корзины', icon: '⚠️', text: `Точно удалить ${TRASH.length} объектов навсегда?`, buttons: [{ label: 'Да, удалить', value: true }, { label: 'Нет', value: false }] });
      if (!ok) return;
      unlock('trash');
      dialog({ title: 'Ошибка', icon: '🔩', error: true, text: 'Невозможно удалить «лишний_болтик.obj»: он ещё пригодится. Остальные файлы солидарны с болтиком и тоже остаются.' });
    }
  },
});

// ------------------------------------------------------------------ панель управления
const WALLS = [
  ['dots', 'Небо в горошек', 'radial-gradient(rgba(255,255,255,.6) 22%,transparent 24%) 0 0/10px 10px,#9fd8ff'],
  ['sakura', 'Сакура', 'linear-gradient(160deg,#ffd6e8,#e3d4ff 55%,#c7e8ff)'],
  ['circuit', 'Материнка', 'linear-gradient(90deg,transparent 45%,#e7c76a 45% 52%,transparent 52%) 0 0/24px 24px,#1f6b4a'],
  ['night', 'Ночь', 'radial-gradient(1.5px 1.5px at 30% 40%,#fff 50%,transparent 51%) 0 0/24px 24px,#141033'],
  ['teal', 'Классика', '#008080'],
];
// награда за квест «Тайна лишнего болтика»
const BOLT_WALL = ['bolts', 'Не лишний', 'radial-gradient(circle at 12px 12px,#2b2140 2px,#d9b95c 3px 6px,transparent 7px) 0 0/28px 28px,#2b2140'];
// награда за закрытый табель второй смены (1.3)
const MAT_WALL = ['mat', 'Ночная смена', 'radial-gradient(circle at 78% 0,rgba(255,236,170,.45),transparent 60%),linear-gradient(90deg,rgba(255,255,255,.12) 1px,transparent 1px) 0 0/11px 11px,linear-gradient(0deg,rgba(255,255,255,.12) 1px,transparent 1px) 0 0/11px 11px,#17323f'];
// обои с радиорынка (1.4): появляются в списке у тех, кто их купил
const SHOP_WALLS = {
  market: ['Радиорынок', 'radial-gradient(circle at 12px 14px,#f6dc8c 0 3px,transparent 4px) 0 0/30px 28px,radial-gradient(circle at 22px 6px,#ff8a65 0 3px,transparent 4px) 0 0/30px 28px,#35505a'],
  tape: ['Синяя изолента', 'repeating-linear-gradient(-12deg,#2f6fd6 0 12px,#245fc0 12px 14px,#3a7de6 14px 26px,#245fc0 26px 28px)'],
  paste: ['Термопаста', 'repeating-radial-gradient(circle at 62% 56%,rgba(110,114,132,.35) 0 4px,transparent 4px 9px),#b4b8c6'],
};
registerApp({
  id: 'settings', title: 'Панель управления', icon: '⚙️', w: 560, h: 600, color: 'mint',
  render(body) {
    const root = h('div', { class: 'set' });
    body.append(root);
    function seg(key, opts) {
      return h('div', { class: 'seg' }, opts.map(([v, label]) => h('button', { type: 'button', class: settings[key] === v ? 'on' : '', onclick: () => saveSettings({ [key]: v }) }, label)));
    }
    function tog(key, label) {
      return h('label', { class: 'toggle' }, label, h('input', { type: 'checkbox', checked: !!settings[key], onchange: e => saveSettings({ [key]: e.target.checked }) }));
    }
    function render() {
      root.replaceChildren(
        h('fieldset', {}, h('legend', {}, '🖼️ Обои'),
          h('div', { class: 'walls' }, [...WALLS, ...(questSeen() ? [BOLT_WALL] : []), ...(shiftComplete() ? [MAT_WALL] : []),
            ...itemsOf('wall').filter(i => hasItem(i.id) && SHOP_WALLS[i.wall]).map(i => [i.wall, ...SHOP_WALLS[i.wall]])].map(([id, label, bg]) => h('button', { type: 'button', class: settings.wallpaper === id ? 'on' : '', style: { background: bg }, onclick: () => saveSettings({ wallpaper: id }) }, label)),
            questSeen() ? null : h('button', { type: 'button', style: { background: '#3a3350' }, onclick: () => toast({ icon: '🔒', title: 'Эти обои надо заслужить', text: 'Говорят, подсказка приходит по почте.' }) }, '🔒 ???'))),
        h('fieldset', {}, h('legend', {}, '🌗 Тема'), seg('theme', [['auto', 'Как в системе'], ['light', 'Светлая'], ['dark', 'Ночная'], ...(flashed() ? [['phosphor', '📟 Фосфор']] : [])])),
        h('fieldset', {}, h('legend', {}, '✨ Эффекты'),
          tog('petals', 'Лепестки сакуры'),
          // зимой (js/season.js) на рабочем столе идёт снег; выключается здесь же
          nySeason() ? h('label', { class: 'toggle' }, '❄️ Снег и сугроб на рабочем столе', h('input', { type: 'checkbox', checked: settings.snow !== false, onchange: e => saveSettings({ snow: e.target.checked }) })) : null,
          tog('crt', 'Эффект ЭЛТ-монитора'), tog('rgb', 'RGB-режим (+30% FPS)'), tog('saver', 'Заставка «Летающие болтики»'), // курсоры гостей: с настоящим сервером их два переключателя, в автономном режиме гости имитируются, и их курсоры по умолчанию выключены
          ...(live.mode === 'live' ? [tog('cursorsShow', 'Показывать курсоры других гостей'), tog('cursorsShare', 'Делиться своим курсором')] : [tog('cursorsSim', 'Курсоры других гостей (симуляция)')]),
          tog('fastboot', 'Быстрая загрузка (без POST)'),
          // награда за квест «Лапки на клавиатуре»
          pawsDone() ? h('label', { class: 'toggle' }, '🐈 Кот Барсик на окнах', h('input', { type: 'checkbox', checked: settings.deskcat !== false, onchange: e => saveSettings({ deskcat: e.target.checked }) })) : null),
        h('fieldset', {}, h('legend', {}, '🧹 Сброс'),
          h('p', { class: 'muted', style: { margin: '0 0 10px' } }, 'Сбросит настройки, достижения и заметки. Сервер-тян тебя не забудет — она запоминает только еду.'),
          h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--danger)' }, onclick: async () => {
            const ok = await dialog({ title: 'Сброс', icon: '🧹', text: 'Точно сбросить всё, что хранится в этом браузере?', buttons: [{ label: 'Сбросить', value: true }, { label: 'Отмена', value: false }] });
            if (ok) { const keepNick = store.get('nick'); store.clear(); store.set('nick', keepNick); bus.emit('reset'); resetAch(); resetSettings(); toast({ icon: '🧹', title: 'Всё сброшено', text: 'Как будто ты здесь впервые.' }); }
          } }, 'Сбросить всё')));
    }
    render();
    const offs = [bus.on('settings', render), bus.on('quest', render), bus.on('paws', render), bus.on('flash', render), bus.on('repairs2', render), bus.on('shop', render)];
    return () => offs.forEach(f => f());
  },
});

// ------------------------------------------------------------------ достижения
registerApp({
  id: 'achievements', title: 'Достижения', icon: '🏆', w: 640, h: 560, color: 'lemon',
  render(body) {
    const root = h('div', { class: 'ach' });
    body.append(root);
    function render() {
      const n = count(), total = ACH.length;
      // ультрасекретные (secret.js) видны только тому, кто их открыл; в счёт и в общий список они не идут
      const secret = ownedSecrets();
      const season = SEASON_ACH.filter(a => nySeason() || hasSeasonAch(a.id));
      root.replaceChildren(
        h('div', { class: 'ach-prog' }, h('span', {}, `🏆 ${n} из ${total}`), h('div', { class: 'bar' }, h('i', { style: { width: (n / total * 100) + '%', '--c': 'var(--lemon)' } }))),
        // 1.4: паспорт железячника (apps/passport.js) — программа без значка, вход отсюда
        h('div', { class: 'ach-top', style: { margin: '0 0 10px' } },
          h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--sky)' }, onclick: () => open('passport') }, '🪪 Паспорт железячника'),
          h('small', { class: 'muted' }, 'Звание, отметки и кот — одной картинкой')),
        h('div', { class: 'ach-grid' }, ACH.map(a => has(a.id)
          ? h('div', { class: 'badge' }, h('span', { class: 'bi' }, a.icon), h('div', {}, h('b', {}, a.title), h('small', {}, a.desc)))
          : h('div', { class: 'badge locked' }, h('span', { class: 'bi' }, a.icon), h('div', {}, h('b', {}, '???'), h('small', {}, a.hint || 'Секретное достижение'))))),
        ...(secret.length ? [h('div', { class: 'ach-grid' }, secret.map(a => h('div', { class: 'badge', style: { background: '#2b2140', color: '#ffd76a' } },
          h('span', { class: 'bi' }, a.icon), h('div', {}, h('b', {}, a.title), h('small', {}, a.desc), h('small', {}, 'Ультрасекретное · вне списка')))))] : []),
        // сезонные (season.js): в общий счёт не идут. Видны зимой, а полученные — всегда
        ...(season.length ? [h('div', { class: 'ach-sub' }, '❄️ Сезонные · в общий счёт не идут'), h('div', { class: 'ach-grid' }, season.map(a => hasSeasonAch(a.id)
          ? h('div', { class: 'badge season' }, h('span', { class: 'bi' }, a.icon), h('div', {}, h('b', {}, a.title), h('small', {}, a.desc)))
          : h('div', { class: 'badge season locked' }, h('span', { class: 'bi' }, a.icon), h('div', {}, h('b', {}, '???'), h('small', {}, a.hint)))))] : []));
    }
    render();
    return bus.on('ach', render);
  },
});

// ------------------------------------------------------------------ приветствие и о системе
registerApp({
  id: 'welcome', title: 'Добро пожаловать', icon: '👋', w: 520, h: 'auto', color: 'sky', noExplore: true,
  render(body, win) {
    body.append(h('div', { class: 'welcome' },
      h('h3', {}, 'Привет! Это ЖелезоOS 🌸'),
      h('p', { style: { margin: 0 } }, 'Внутри живёт ', h('b', {}, 'Сервер-тян'), live.mode === 'live' ? ' — тамагочи, которая чувствует настоящий сервер этого сайта: его процессор, память, температуру и аптайм. Корми её, гладь и не давай грустить. Её видят все, кто сейчас онлайн.'
        : ' — тамагочи, которая чувствует свой сервер: процессор, память, температуру и аптайм. Это витрина, настоящего сервера здесь нет: он и другие гости имитируются в твоём браузере. Корми её, гладь и не давай грустить: она помнит тебя между визитами.'),
      h('ul', {},
        h('li', {}, 'Значки открываются двойным кликом (на телефоне — одним тапом).'),
        h('li', {}, 'В терминале напиши ', h('kbd', {}, 'help'), '. Или ', h('kbd', {}, 'neofetch'), '. Или что-нибудь опасное.'),
        h('li', {}, 'Правый клик по рабочему столу открывает меню.'),
        h('li', {}, `Здесь ${ACH.length} достижений. Ходят слухи о секретном коде из 2000-х…`)),
      h('div', { class: 'msg-btns' },
        h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--sakura)' }, onclick: () => { win.close(); open('pet'); } }, '🌸 К Сервер-тян'),
        h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => win.close() }, 'Понятно'))));
  },
});

registerApp({
  id: 'about', title: 'О ЖелезоOS', icon: 'ℹ️', w: 420, h: 'auto', color: 'grape', noExplore: true,
  render(body) {
    const av = h('div', { style: { width: '96px', height: '96px', borderRadius: '50%', overflow: 'hidden', border: '3px solid var(--line)', flex: 'none' } }, avatarEl());
    body.append(h('div', { class: 'msg' },
      h('div', { class: 'msg-row' }, av, h('div', {},
        h('h3', { style: { margin: '0 0 4px' } }, `ЖелезоOS ${VERSION}`),
        h('div', { class: 'muted' }, 'Сборка 2026.12 «Витрина»'),
        h('div', {}, `Режим: ${live.mode === 'live' ? 'подключена к настоящему серверу' : live.wasLive ? 'демо' : 'автономный (витрина без сервера)'}`))),
      h('p', { style: { margin: 0 } }, 'Ретро-ОС в браузере от Железячницы-сама. Без фреймворков и без картинок: всё нарисовано кодом, вся музыка синтезируется на лету, бэкенд написан на чистом Python.'),
      h('p', { class: 'muted', style: { margin: 0, fontSize: '.85rem' } }, 'Собрано вместе с Claude Code. Флаги стран — Twemoji (CC-BY 4.0). Радио — Radio Paradise, Claude FM — эфир Anthropic на YouTube. Погода — Open-Meteo. Очертания суши на радаре — Natural Earth (общественное достояние).'),
      h('p', { class: 'muted', style: { margin: 0, fontSize: '.85rem' } }, 'Исходный код открыт: ', h('a', { href: 'https://github.com/Rom1ko315/zhelezo-os', target: '_blank', rel: 'noopener' }, 'github.com/Rom1ko315/zhelezo-os'), '. Лицензия кода — GNU AGPL версии 3. Сервер-тян — персонаж Rom1ko315, создан с помощью ИИ, AGPL на неё не распространяется: условия в файле CHARACTER.md.')));
  },
});
