// Мелкие программы: гостевая, оракул, блокнот, корзина, настройки, достижения, приветствие, о системе
import { registerApp, open, dialog } from '../wm.js';
import { $$, h, bus, store, pick, plural, fmtTime, settings, saveSettings, resetSettings, toast, isTouch } from '../util.js';
import { live, guestbookList, guestbookPost } from '../api.js';
import { sfx } from '../sound.js';
import { ACH, has, unlock, tally, resetAch, count } from '../achievements.js';
import { avatarEl } from '../avatar.js';
import { findPart, questSeen } from '../quest.js';
import { VERSION, flashed, pawsDone } from '../os12.js';
import { ownedSecrets } from '../secret.js';
import { shiftComplete } from '../os13.js';
import { allOpen } from '../wow/pass.js';
import { nySeason, SEASON_ACH, hasSeasonAch } from '../season.js';
import { hasItem, itemsOf } from '../wallet.js';
import { deskFile, deskFiles, deskText, setDeskText } from '../deskfiles.js';
import { needCss } from '../extra.js';
import { hold } from '../unsaved.js';
import '../world-boot.js';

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

Новое в версии 2.4 «Сериал мастерской»:
  - восемь новых ремонтов ноутбуков. Один честно
    не починим, один отменят по телефону
  - провода соединяют и свивают руками, а у файла
    отрезают лишний хвост
  - полка «Программы»: «Склероз.exe», «ВаттВерни»
    и «Сытомер». Такие есть и на самом деле
  - Ося и кот больше не стоят на твоих приборах

Новое в версии 2.3 «Не придумано»:
  - на Верстаке полка «Ноутбуки». Клиенты выдуманы,
    а поломки, замеры и тупики из журнала настоящей
    мастерской
  - Сервер-тян называет точку, щуп держишь ты. Иногда
    она ошибается. Ошибки тоже настоящие
  - «Рентген»: просвети ноутбук, прежде чем брать с рук
  - никогда не держал щуп? На Верстаке есть «Первый день»,
    три коротких урока
  - погода по сезону: зимой вместо грозы метель
  - стол сам подбирает размер под экран. Поменять можно
    в Панели управления

Новое в версии 2.2 «Ноутбук Сервер-тян»:
  - её личный ноутбук для экспериментов. Внутри живёт
    Micro Claude OS: стрелялка PROGAR и змейка WIRE
  - его можно крутить, разнести на части и починить
    своими руками. Пылесоса нет, есть баллончик
  - игры настоящие: этот же код работал в микросхеме,
    которая читает клавиатуру живого ноутбука

Новое в версии 2.1 «Рабочий apt»:
  - терминал теперь настоящий: файлы, конвейеры, sudo
    и apt с программами. Начни с help
  - git clone владелец/имя загрузит открытый репозиторий
    с GitHub, коммиты унесёшь файлом
  - переехал на другое устройство? «Я переезжаю»
    в Дисководе уложит этот мир спать

Новое в версии 2.0 «Волшебный дым»:
  - всё новое стоит на одной витрине: 🎁 «Новинки». Там
    восемнадцать чудес, у каждого своя кнопка
  - новые приборы: осциллограф, дефрагментатор и 3D-стенд
    с тепловизором
  - Студия пишет музыку, Прошивальщик делает игры. Готовое
    уходит другу ссылкой или картинкой-дискетой
  - в Железной паутине открылись Аукцион и «Народ»
    с домашними страничками
  - Железо-Аська снова говорит «о-оу». Собеседники
    ненастоящие и честно в этом признаются
  - Машина времени, гроза на стекле, магнит и пинок
    по корпусу. Всё обратимо
  - ЖелезоOS помещается в бежевый монитор 2001 года:
    кнопка 📺 в углу. На телефон он не встал, пробовали
  - на стол можно бросить файл со своего компьютера.
    Фото, песню, что угодно: в сеть он не уйдёт
  - «Звуки железа», кнопка 🌀 там же: винчестер хрустит,
    кулеры гудят, соседи стучат
  - «Чувства»: Сервер-тян замечает севшую батарею,
    пропавшую сеть и то, что тебя давно не было

Сохранить себя:
  - твой прогресс живёт в этом браузере, а браузер может
    всё забыть
  - «Дисковод А:» → «Сохранить мой прогресс». Получится
    картинка-дискета, положи её туда, где не потеряешь
  - вернуть мир: брось дискету на рабочий стол или
    на экран включения
  - переехать на телефон: «Перенести мир» в «Пуске»
    покажет QR-код или даст ссылку

Поиграть:
  - ПиксельБокс-8: пять заводских картриджей, зал славы
    и место для своих
  - Прошивальщик картриджей: уровень или целая игра
    на ЖелезоБейсике
  - Дефрагментатор: режим «Вручную» оказался головоломкой
  - Конденсаторы: сапёр, где мины — вздутые конденсаторы
  - Термопаста: сколько баллов наберёшь за мазок?
  - Собери ПК: детали, кабели и момент истины на кнопке питания.
    Теперь стоит в Верстаке, вместе со сборками под заказ

Потыкать:
  - Терминал: help, neofetch, top, ping, hack, matrix,
    а теперь ещё kick, weather и epoch
  - BIOS: нажми DEL во время загрузки
  - ЖелезоПейнт: нарисуй пиксель-арт и повесь в галерею
  - ЖелезоНавигатор: сайты «Железной паутины»
  - 3D-стенд: системник можно вертеть и вскрыть
  - demoscene.exe: 90 секунд, 8 сцен, 0 картинок
  - гостевая книга и оракул драйверов

Послушать:
  - ЧипАмп: 9 чиптюн-треков, сочинённых для ЖелезоOS,
    9 живых каналов Radio Paradise и Claude FM — лоу-фай эфир для кода
  - ЧипАмп Студия: кнопка «Сочини за меня» и оркестр дисководов
  - Осциллограф: звук, на который можно смотреть

Что появилось в версии 1.7:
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
const NOTE_MAX = 50000;               // столько знаков хранит документ (js/deskfiles.js) и столько переезжает на дискете
const chars = n => `${n.toLocaleString('ru-RU')} ${plural(n, ['знак', 'знака', 'знаков'])}`;
// Систему перезагрузили, выключили или уронили, а в Блокноте осталось несохранённое: ждёт здесь, пока стол не появится снова
let rescued = null;                   // { file, text }
bus.on('reset', () => { rescued = null; hold('notepad', false); });
bus.on('os:desktop', () => { const r = rescued; if (!r) return; rescued = null; open('notepad', { rescue: r }); hold('notepad', false); });
registerApp({
  id: 'notepad', title: 'Блокнот', icon: '📝', w: 600, h: 480, color: 'ghost',
  render(body, win, args) {
    // документы с рабочего стола (js/deskfiles.js) живут в том же списке под ключом desk:<id>;
    // их текст хранится по id, а не по имени, поэтому свой «readme.txt» гостя не затрёт настоящий
    const deskId = f => (f.startsWith('desk:') ? f.slice(5) : null);
    let file = args.desk && deskFile(args.desk) ? 'desk:' + args.desk : args.file || 'readme.txt';
    let goneName = '', clean = '';      // clean — каким текст лежит в хранилище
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
    const dirty = () => ta.value !== clean;
    const held = () => hold(win, dirty());
    function load(f) { show(f); clean = ta.value; held(); }
    function show(f) {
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
    // → true, если текст записан весь
    function keep() {
      const id = deskId(file), all = ta.value, text = all.slice(0, NOTE_MAX);
      const bad = why => { sfx.error(); status.textContent = why; return false; };
      if (id && !deskFile(id)) return bad('Файла уже нет на рабочем столе. Сохранить некуда.');
      if (!(id ? setDeskText(id, text) : store.set(key(file), text) !== false)) return bad('Не сохранилось: в браузере кончилось место. Текст пока только в этом окне.');
      clean = text; held();
      if (all !== text) return bad(`Влезло ${chars(NOTE_MAX)}, остальное (${(all.length - NOTE_MAX).toLocaleString('ru-RU')}) — только в этом окне. Унеси хвост в другой документ.`);
      status.textContent = 'Сохранено в браузере ✔'; sfx.notify();
      return true;
    }
    // Прежде чем убрать текст с глаз: → true, если терять нечего, сохранили или гость сам велел выбросить
    let asking = false;
    async function letGo() {
      if (!dirty()) return true;
      if (asking) return false;
      asking = true;
      const id = deskId(file), d = id && deskFile(id), gone = id && !d, was = ta.value;
      const v = await dialog({ title: 'Блокнот', icon: '📝', text: gone ? `Файла «${goneName}» на столе уже нет, текст остался только здесь. Выбросить?` : `«${d ? d.name : file}»: правки не сохранены. Что с ними делать?`,
        buttons: [gone ? null : { label: '💾 Сохранить', value: 'save' }, { label: 'Выбросить', value: 'drop' }, { label: 'Отмена', value: null }].filter(Boolean) });
      asking = false;
      return v === 'save' ? keep() : v === 'drop' && ta.value === was;      // пока думал, дописал ещё — это уже не то, что велели выбросить
    }
    win.guard = letGo;
    const turnTo = async f => {
      // тот же файл открыли ещё раз — набранное не трогаем. Терять нечего — открываем не откладывая: следом сюда кладут черновик (js/wow/multi.js)
      if (dirty() && (f === file || !await letGo())) { sel.value = file; return; }
      if (body.isConnected) load(f);
    };
    sel.addEventListener('change', () => turnTo(sel.value));
    save.addEventListener('click', keep);
    // у документа с рабочего стола оригинала нет: «Как было» возвращает последнее сохранённое
    revert.addEventListener('click', () => { if (deskId(file)) { if (deskFile(deskId(file))) load(file); return; } store.set(key(file), null); load(file); });
    // файл со стола переименовали или скормили Сервер-тян
    const offDesk = bus.on('deskfiles', () => {
      const id = deskId(file), d = id && deskFile(id);
      fill(); sel.value = file;
      if (d) { goneName = d.name; win.setTitle(`${d.name} — Блокнот`); }
      else if (id) status.textContent = 'Этого файла больше нет на рабочем столе. Текст ещё здесь: скопируй, если нужен.';
    });
    ta.addEventListener('input', () => {
      held();
      const n = ta.value.length;
      status.textContent = n > NOTE_MAX ? `Здесь ${chars(n)}, а в документ влезет ${NOTE_MAX.toLocaleString('ru-RU')}. Раздели на два.` : 'Изменено…';
    });
    const upd = () => { const v = ta.value.slice(0, ta.selectionStart).split('\n'); pos.textContent = `Стр ${v.length}, стлб ${v[v.length - 1].length + 1}`; };
    ta.addEventListener('keyup', upd); ta.addEventListener('click', upd);
    load(file);
    const revive = r => { load(r.file); if (file !== r.file) { file = r.file; goneName = r.name; fill(); sel.value = file; }      // файл за это время убрали со стола
      if (ta.value !== r.text) { ta.value = r.text; held(); status.textContent = 'Не сохранено. Блокнот вынес это из-под перезагрузки.'; } };
    if (args.rescue) revive(args.rescue);
    return { onArgs: a => { if (a.rescue) revive(a.rescue); else if (a.desk && deskFile(a.desk)) { fill(); sel.value = file; turnTo('desk:' + a.desk); } else if (a.file) turnTo(a.file); },
      cleanup: why => { offDesk(); if (why === 'all' && dirty()) { rescued = { file, name: goneName, text: ta.value }; hold('notepad', true); } hold(win, false); } };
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
// Раздел Панели — details: сворачивается мышью и клавишами. Открытые помним, пока открыта вкладка.
// Разделы новых программ приходят готовыми fieldset (js/wow/kit.js) и при каждой перемене рисуются заново, уже без нас:
// за обёрткой следит наблюдатель и тут же, до отрисовки, превращает их в такие же details.
needCss('css/wow-novinki.css');
const unfolded = new Set(['🖼️', '🌗', '✨']);          // ключ раздела — его значок: он не зависит от языка
const keyOf = title => title.trim().split(' ')[0];
const onOff = box => { const i = box.querySelector('input[type="checkbox"]'); return i ? i.checked : null; };
const SHORT = {             // что написать на свёрнутом разделе; остальным хватает «включено» и «выключено»
  '🧲': b => (onOff(b) ? 'магнит в руке' : 'магнит в ящике стола'), '📺': b => (onOff(b) ? 'на столе' : 'в кладовке'), '🌀': b => (onOff(b) ? 'гудят' : 'тишина'),
  '🫀': b => (onOff(b) ? 'чувствует' : 'не подглядывает'), '⛈️': b => (onOff(b) ? /: ([^.(]+)/.exec(b.querySelector('.wx-status')?.textContent)?.[1].trim() : 'выключена'),
  '🌙': b => b.querySelector('input[type="radio"]:checked')?.parentNode.textContent, '⏳': b => b.querySelector('.walls .on')?.textContent, '🌍': () => 'дискета, код или ссылка',
  '🐛': b => (onOff(b) ? 'стучится раз в день' : 'сидит тихо'), '🌼': () => 'в сети',
};
function section(title, state, ...kids) {
  const key = keyOf(title);
  return h('details', { class: 'set-sec', 'data-key': key, open: unfolded.has(key), ontoggle: e => { if (e.target.open) unfolded.add(key); else unfolded.delete(key); } },
    h('summary', {}, h('b', {}, title), h('small', {}, state || '')), h('div', { class: 'set-in' }, kids));
}
function foldUp(more) {
  for (const f of $$(':scope > fieldset', more)) {
    const title = f.querySelector('legend')?.textContent || '', on = onOff(f), say = SHORT[keyOf(title)];
    f.querySelector('legend')?.remove();
    f.replaceWith(section(title, say ? say(f) : on === null ? '' : on ? 'включено' : 'выключено', ...f.childNodes));
  }
}

registerApp({
  id: 'settings', title: 'Панель управления', icon: '⚙️', w: 560, h: 600, color: 'mint',
  render(body) {
    const root = h('div', { class: 'set' }), fit = globalThis.zosFit;
    body.append(root);
    function seg(key, opts) {
      return h('div', { class: 'seg' }, opts.map(([v, label]) => h('button', { type: 'button', class: settings[key] === v ? 'on' : '', onclick: () => saveSettings({ [key]: v }) }, label)));
    }
    function tog(key, label) {
      return h('label', { class: 'toggle' }, label, h('input', { type: 'checkbox', checked: !!settings[key], onchange: e => saveSettings({ [key]: e.target.checked }) }));
    }
    // разделы новых программ: их вставляет js/wow/kit.js. Обёртка в раскладке не участвует
    const more = h('div', { style: { display: 'contents' } });
    // перерисовка не должна отбирать фокус у того, кто ходит по Панели клавишами: возвращаем его на то же место
    const stops = d => $$('summary,button,input,select', d);
    let last = null;
    const keep = e => { const d = e.target.closest('details'); last = d && { el: e.target, key: d.dataset.key, n: stops(d).indexOf(e.target) }; };
    const lose = () => setTimeout(() => { if (last?.el.isConnected && document.activeElement !== last.el) last = null; }, 0);
    const back = () => {
      if (!last || last.el.isConnected || (document.activeElement && document.activeElement !== document.body)) return;
      const d = $$('details', root).find(x => x.dataset.key === last.key);
      if (d) (stops(d)[last.n] || stops(d)[0]).focus({ preventScroll: true });
    };
    root.addEventListener('focusin', keep); root.addEventListener('focusout', lose);
    const watch = new MutationObserver(() => { foldUp(more); back(); });
    watch.observe(more, { childList: true });
    // размер стола: сам стол меняет js/fit.js, здесь только выбор. Ключ машинный: на другом экране понадобится другой
    const sized = () => (fit && !fit.phone ? `${fit.mode}${fit.k}` : '');
    let shown = '';
    function deskSize() {
      shown = sized();
      if (!shown) return null;
      const pc = `${Math.round(fit.k * 100)} %`, low = fit.choose('auto', fit.real.w, fit.real.h) < 1;
      return section('📐 Размер', fit.k === 1 ? 'обычный' : pc,
        h('div', { class: 'seg' }, [['auto', 'Авто'], ['small', 'Мельче'], ['normal', 'Обычный'], ['big', 'Крупнее']].map(([v, label]) => h('button', { type: 'button', class: fit.mode === v ? 'on' : '', 'aria-pressed': String(fit.mode === v),
          onclick: () => { store.set('deskSize', v); fit.apply(); render(); } }, label))),
        h('p', { class: 'muted', style: { margin: '8px 0 0' } }, fit.mode !== 'auto' ? `Сейчас ${pc}. «Авто» подберёт сам, по высоте окна браузера.`
          : low ? `Окно браузера невысокое, поэтому стол сам ужался до ${pc}. Зато программы помещаются целиком.` : 'Места хватает, поэтому всё обычного размера. Станет тесно — стол ужмётся сам.'));
    }
    const resized = () => { if (sized() !== shown) render(); };
    addEventListener('resize', resized);
    function render() {
      bus.emit('ui:settings', { box: more });
      foldUp(more);
      root.replaceChildren(
        section('🖼️ Обои', '',
          h('div', { class: 'walls' }, [...WALLS, ...(questSeen() || allOpen() ? [BOLT_WALL] : []), ...(shiftComplete() || allOpen() ? [MAT_WALL] : []),
            ...itemsOf('wall').filter(i => (hasItem(i.id) || allOpen()) && SHOP_WALLS[i.wall]).map(i => [i.wall, ...SHOP_WALLS[i.wall]])].map(([id, label, bg]) => h('button', { type: 'button', class: settings.wallpaper === id ? 'on' : '', style: { background: bg }, onclick: () => saveSettings({ wallpaper: id }) }, label)),
            questSeen() || allOpen() ? null : h('button', { type: 'button', style: { background: '#3a3350' }, onclick: () => toast({ icon: '🔒', title: 'Эти обои надо заслужить', text: 'Говорят, подсказка приходит по почте.' }) }, '🔒 ???'))),
        section('🌗 Тема', '', seg('theme', [['auto', 'Как в системе'], ['light', 'Светлая'], ['dark', 'Ночная'], ...(flashed() || allOpen() ? [['phosphor', '📟 Фосфор']] : [])])),
        deskSize(),
        section('✨ Эффекты', '',
          tog('petals', 'Лепестки сакуры'),
          // зимой (js/season.js) на рабочем столе идёт снег; выключается здесь же
          nySeason() ? h('label', { class: 'toggle' }, '❄️ Снег и сугроб на рабочем столе', h('input', { type: 'checkbox', checked: settings.snow !== false, onchange: e => saveSettings({ snow: e.target.checked }) })) : null,
          tog('crt', 'Эффект ЭЛТ-монитора'), tog('rgb', 'RGB-режим (+30% FPS)'), // курсоры гостей: с настоящим сервером их два переключателя, в автономном режиме гости имитируются, и их курсоры по умолчанию выключены
          ...(live.mode === 'live' ? [tog('cursorsShow', 'Показывать курсоры других гостей'), tog('cursorsShare', 'Делиться своим курсором')] : [tog('cursorsSim', 'Курсоры других гостей (симуляция)')]),
          tog('fastboot', 'Быстрая загрузка (без POST)'),
          // награда за квест «Лапки на клавиатуре»
          pawsDone() ? h('label', { class: 'toggle' }, '🐈 Кот Барсик на окнах', h('input', { type: 'checkbox', checked: settings.deskcat !== false, onchange: e => saveSettings({ deskcat: e.target.checked }) })) : null),
        more,
        section('🧹 Сброс', 'осторожно, насовсем',
          h('p', { class: 'muted', style: { margin: '0 0 10px' } }, 'Сбросит настройки, достижения и заметки. Сервер-тян тебя не забудет — она запоминает только еду.'),
          h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--danger)' }, onclick: async () => {
            const ok = await dialog({ title: 'Сброс', icon: '🧹', text: 'Точно сбросить всё, что хранится в этом браузере?', buttons: [{ label: 'Сбросить', value: true }, { label: 'Отмена', value: false }] });
            if (!ok) return;
            const keepNick = store.get('nick');
            // не через store: у старого util.js из кеша clear ничего не отвечает
            // загруженные репозитории лежат отдельно: отметка проследит, чтобы стёрлись и они (js/wow/git-store.js)
            globalThis.zosWorld.write?.('zos-git-wipe', '1');
            if (!globalThis.zosWorld.clear()) {
              // мир сменился рядом или сброс доделает перезагрузка: об этом говорит сам хранитель мира
              if (!globalThis.zosWorld.stale()) { globalThis.zosWorld.write?.('zos-git-wipe', null); dialog({ title: 'Не сбросилось', icon: '🧹', text: 'Ничего не стёрто: браузер забит до отказа, и даже отметку о сбросе записать некуда. Убери со стола лишний документ и попробуй ещё раз.', buttons: [{ label: 'Понятно', value: true }] }); }
              return;
            }
            store.set('nick', keepNick); fit?.apply(); bus.emit('reset'); resetAch(); resetSettings(); toast({ icon: '🧹', title: 'Всё сброшено', text: 'Как будто ты здесь впервые.' });
          } }, 'Сбросить всё')));
      back();
    }
    render();
    const offs = [bus.on('settings', render), bus.on('quest', render), bus.on('paws', render), bus.on('flash', render), bus.on('repairs2', render), bus.on('shop', render)];
    return () => { watch.disconnect(); removeEventListener('resize', resized); offs.forEach(f => f()); };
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
        h('li', {}, isTouch() ? 'Значки открываются одним тапом.' : 'Значки открываются двойным кликом.'),
        h('li', {}, 'В терминале напиши ', h('kbd', {}, 'help'), '. Или ', h('kbd', {}, 'neofetch'), '. Или что-нибудь опасное.'),
        h('li', {}, isTouch() ? 'Долгое нажатие на рабочий стол открывает меню.' : 'Правый клик по рабочему столу открывает меню.'),
        h('li', {}, 'Магнит, гроза, 1995 год и ещё пятнадцать чудес стоят на витрине «Новинки».'),
        h('li', {}, 'Прогресс живёт в этом браузере, а браузер может всё забыть. Сохрани его на дискету: «Дисковод А:».'),
        h('li', {}, `Здесь ${ACH.length} достижений. Ходят слухи о секретном коде из 2000-х…`)),
      h('div', { class: 'msg-btns' },
        h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--sakura)' }, onclick: () => { win.close(); open('pet'); } }, '🌸 К Сервер-тян'),
        h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--lemon)' }, onclick: () => { win.close(); open('novinki'); } }, '🎁 Новинки'),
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
        h('div', { class: 'muted' }, 'Сборка 2027.01 «Сериал мастерской»'),
        h('div', {}, `Режим: ${live.mode === 'live' ? 'подключена к настоящему серверу' : live.wasLive ? 'демо' : 'автономный (витрина без сервера)'}`))),
      h('p', { style: { margin: 0 } }, 'Ретро-ОС в браузере от Железячницы-сама. Без фреймворков и без картинок: всё нарисовано кодом, вся музыка синтезируется на лету, бэкенд написан на чистом Python.'),
      h('p', { class: 'muted', style: { margin: 0, fontSize: '.85rem' } }, 'Собрано вместе с Claude Code. Флаги стран — Twemoji (CC-BY 4.0). Радио — Radio Paradise, Claude FM — эфир Anthropic на YouTube. Погода — Open-Meteo. Очертания суши на радаре — Natural Earth (общественное достояние).'),
      h('p', { class: 'muted', style: { margin: 0, fontSize: '.85rem' } }, 'Исходный код открыт: ', h('a', { href: 'https://github.com/Rom1ko315/zhelezo-os', target: '_blank', rel: 'noopener' }, 'github.com/Rom1ko315/zhelezo-os'), '. Лицензия кода — GNU AGPL версии 3. Сервер-тян, Ося и Калькулятор-тян — персонажи Rom1ko315, созданы с помощью ИИ, лицензия CC BY 4.0: подробности в файле CHARACTER.md.')));
  },
});
