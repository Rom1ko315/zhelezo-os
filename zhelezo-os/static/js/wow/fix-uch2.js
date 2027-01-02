// Урок 2: «Два одинаковых, один молчит». Поломка выдумана, приём настоящий: норму говорит живая плата, а не таблица.
// Задуманная ошибка — искать живую плату не на той вкладке: повторный замер на больной отвечает, где соседка.
// teach и learn («что теперь умеешь») лежат в строке LESSONS, fix-list.js.
const SRC = 'игра', CAPS = ['c1', 'c2', 'c3'], XS = [30, 50, 70];
const KEEP = 'Нет! Живую не паяем: она у нас вместо таблицы.', POINT = 'Здесь паять нечего: это точка для щупа.';

export default {
  id: 'uch2',
  views: { main: { name: 'Больная плата', look: 'board' }, live: { name: 'Живая плата', look: 'board' } },
  spots: [
    { id: 'rail', x: 12, y: 30, kind: 'dot', label: 'B+', name: 'Силовая шина', plain: 'от неё питается вся плата' },
    ...CAPS.map((id, i) => ({ id, x: XS[i], y: 30, w: 9, h: 12, kind: 'cap', label: id.toUpperCase(), name: 'Конденсатор на шине', plain: 'один из трёх в ряду' })),
    { id: 'lrail', view: 'live', x: 12, y: 30, kind: 'dot', label: 'B+', name: 'Силовая шина живой платы', plain: 'та же точка, но у здоровой' },
    ...CAPS.map((id, i) => ({ id: 'l' + id, view: 'live', x: XS[i], y: 30, w: 9, h: 12, kind: 'cap', label: id.toUpperCase(), name: 'Конденсатор живой платы', plain: 'точно такой же ряд' })),
  ],
  wires: [[[12, 30], [30, 30], [50, 30], [70, 30], [90, 30]], { view: 'live', pts: [[12, 30], [30, 30], [50, 30], [70, 30], [90, 30]] }],
  power: {
    dc: { name: 'Блок питания', off: 'Блок выключен.', stop: [
      { when: ['!k:sick'], say: 'Стоп. Он молчит, и неизвестно почему. Сначала омы, без питания.' },
      { when: ['!fixed'], say: 'Стоп. Шина почти замкнута на землю. Сначала найдём, кто её сажает.' },
      { when: ['!k:again'], say: 'Стоп. Сначала перемерь B+: ушло ли замыкание?' }],
    on: [{ set: ['ok'], fx: 'boot', say: 'Ожил! Теперь их снова двое одинаковых.' }] },
  },
  reads: [
    { tool: 'R', at: 'rail', when: ['fixed'], text: '45 кОм', set: ['k:again'], say: 'Тысячи и растёт, как у соседки. Замыкания больше нет.', src: SRC },
    { tool: 'R', at: 'rail', when: ['k:norm'], text: '3 Ом', set: ['k:sick'], say: 'Три ома, а у живой тысячи. Это замыкание.', src: SRC },
    { tool: 'R', at: 'rail', when: ['k:sick'], text: '3 Ом', say: 'Те же три ома: это снова больная. Живая на соседней вкладке.', src: SRC },
    { tool: 'R', at: 'rail', text: '3 Ом', set: ['k:sick'], say: 'Три ома. Много или мало? Без образца не скажу.', src: SRC },
    ...CAPS.flatMap(at => [
      { tool: 'R', at, when: ['fixed'], text: '45 кОм', set: ['k:again'], say: 'Как у соседки. Замыкания больше нет.', src: SRC },
      { tool: 'R', at, text: '3 Ом', set: ['k:sick'], say: 'Три ома на всех: они на одной шине. Виновного покажет «Сова».', src: SRC }]),
    { tool: 'R', at: 'lrail', text: '47 кОм', set: ['k:norm'], say: 'Тысячи, и число растёт: заряжаются конденсаторы. Вот это норма.', src: SRC },
    ...CAPS.map(id => ({ tool: 'R', at: 'l' + id, text: '47 кОм', set: ['k:norm'], say: 'Столько же, сколько на B+: шина одна. Вот это норма.', src: SRC })),
    { tool: 'eye', at: 'c2', when: ['fixed'], text: 'целый', say: 'Ровный, без трещин. Прижился.', src: SRC },
    { tool: 'eye', at: 'c2', when: ['k:sick', 'k:norm'], text: 'трещина', set: ['k:crack'], say: 'Трещина! Такой конденсатор часто и замыкает шину.', src: SRC },
    { tool: 'eye', at: 'c2', text: 'трещина', set: ['k:crack'], say: 'Трещина! Запомним. Но виноват ли он, скажут омы на B+.', src: SRC },
    ...['c1', 'c3'].map(at => ({ tool: 'eye', at, text: 'целый', say: 'Целый. Посмотри соседей по ряду.', src: SRC })),
    { tool: 'eye', at: 'rail', text: 'блестит', say: 'Просто точка. Про неё больше расскажут омы.', src: SRC },
    { tool: 'eye', at: 'lrail', text: 'блестит', say: 'Просто точка, как и на больной. Тут нужны омы.', src: SRC },
    ...CAPS.map(id => ({ tool: 'eye', at: 'l' + id, text: 'целый', say: 'Целый. Ты на живой плате, больная на соседней вкладке.', src: SRC })),
  ],
  acts: [
    { id: 'swapc', tool: 'tweez', at: 'c2', show: ['!fixed'], need: ['k:sick', 'k:norm', 'k:crack'], set: ['fixed'], text: 'новый C2', play: { kind: 'hold', ms: 1200, label: 'Сожми «Две руки» и держи' },
      miss: 'Рано отпустили: припой не поплыл. Ещё раз.', say: 'Треснувший снят, на его месте целый с полки доноров.', early: [
        { when: ['!k:sick'], say: 'Рано. Сначала омы на точке B+.' },
        { when: ['!k:norm'], say: 'Рано. Сколько там у живой платы? Загляни на соседнюю вкладку.' },
        { say: 'Рано. Их три в ряду, и все на одной шине. Сначала глянь в «Сову».' }] },
    { id: 'again', tool: 'tweez', at: 'c2', show: ['fixed'], need: ['never'], early: [{ say: 'Уже стоит, держится. Теперь омы на B+.' }] },
    ...['c1', 'c3'].map(at => ({ id: 'no' + at, tool: 'tweez', at, need: ['never'], early: [
      { when: ['fixed'], say: 'Этот целый. Виновного уже сняли.' },
      { when: ['k:crack'], say: 'Этот целый. Треснул C2.' },
      { say: 'Рано. За что его? Сначала омы и «Сова».' }] })),
    { id: 'norail', tool: 'tweez', at: 'rail', need: ['never'], early: [{ say: POINT }] },
    { id: 'nolrail', tool: 'tweez', at: 'lrail', need: ['never'], early: [{ say: KEEP }] },
    ...CAPS.map(id => ({ id: 'nol' + id, tool: 'tweez', at: 'l' + id, need: ['never'], early: [{ say: KEEP }] })),
  ],
  steps: [
    { ask: 'Один живой, другой молчит. Начнём с омов: «Тыкометр» на точку B+.', tool: 'R', at: 'rail', done: ['k:sick'] },
    { ask: 'Таблицы у нас нет. Зато есть живая плата! Ткни в ту же точку B+ на ней.', tool: 'R', at: 'lrail', done: ['k:norm'] },
    { ask: 'У больной три ома вместо тысяч: замыкание. На шине три конденсатора. Найди треснувший: «Сова», ряд C1–C3.', tool: 'eye', at: 'c2', done: ['k:crack'] },
    { ask: 'Вот он. Снимай C2 и ставь целый: «Две руки», нажми и держи.', tool: 'tweez', at: 'c2', done: ['fixed'] },
    { ask: 'Не спеши включать. Сначала снова омы на B+: стало как у соседки?', tool: 'R', at: 'rail', done: ['k:again'] },
    { ask: 'Стало! Вот теперь блок.', power: 'dc', done: ['ok'] },
  ],
  win: ['ok'],
};
