// ЖелезоOS 1.6: детали для сборки ПК и расчёты по ним. Только данные и чистые функции, без импортов:
// этот файл читают сборочный стол (js/apps/assembly.js), заказы сборки (js/builds.js) и прайс Палыча на радиорынке.
// Все детали вымышленные. Цены — в шайбах, по прайсу Палыча (раньше были рубли: примерно 100 ₽ за шайбу).
// rgb — деталь светится, loud — шумит (что именно, сказано словами)

export const PARTS = {
  cpu: { name: 'Процессор', icon: '🧠', items: [
    { id: 'calc', name: 'Калькулятор Pro', note: '1 ядро, 5 Вт, сокет Г-1, есть графика', socket: 'Г-1', tdp: 5, perf: 4, igpu: true, price: 9 },
    { id: 'b1', name: 'Болтик 1', note: '2 ядра, 35 Вт, сокет Г-1, есть графика', socket: 'Г-1', tdp: 35, perf: 12, igpu: true, price: 45 },
    { id: 'b3f', name: 'Болтик 3 F', note: '4 ядра, 65 Вт, сокет Г-1. F — значит «без графики»', socket: 'Г-1', tdp: 65, perf: 30, igpu: false, price: 75 },
    { id: 'b3', name: 'Болтик 3', note: '4 ядра, 65 Вт, сокет Г-1, есть графика', socket: 'Г-1', tdp: 65, perf: 30, igpu: true, price: 90 },
    { id: 'b5e', name: 'Болтик 5 Эко', note: '8 ядер, 65 Вт, сокет Г-1, есть графика, ест как птичка', socket: 'Г-1', tdp: 65, perf: 45, igpu: true, price: 240 },
    { id: 'b5', name: 'Болтик 5 X', note: '8 ядер, 105 Вт, сокет Г-1, без графики', socket: 'Г-1', tdp: 105, perf: 55, igpu: false, price: 210 },
    { id: 'b7', name: 'Болтик 7', note: '12 ядер, 150 Вт, сокет Г-2, есть графика', socket: 'Г-2', tdp: 150, perf: 78, igpu: true, price: 390 },
    { id: 'b9', name: 'Болтик 9 Турбо', note: '24 ядра, 250 Вт, сокет Г-2, без графики', socket: 'Г-2', tdp: 250, perf: 100, igpu: false, price: 620 },
  ] },
  mb: { name: 'Материнская плата', icon: '🟩', items: [
    { id: 'mb1', name: 'Плата «Бюджетная»', note: 'сокет Г-1, DDR4, без M.2', socket: 'Г-1', ram: 'DDR4', m2: false, price: 60 },
    { id: 'mb1p', name: 'Плата «Бюджетная Плюс»', note: 'сокет Г-1, DDR4, M.2: плюс — это слот', socket: 'Г-1', ram: 'DDR4', m2: true, price: 90 },
    { id: 'mb2', name: 'Плата «Геймерская RGB»', note: 'сокет Г-1, DDR5, M.2, подсветка', socket: 'Г-1', ram: 'DDR5', m2: true, rgb: true, price: 170 },
    { id: 'mbq', name: 'Плата «Строгая»', note: 'сокет Г-1, DDR5, M.2, ни одного светодиода', socket: 'Г-1', ram: 'DDR5', m2: true, price: 205 },
    { id: 'mbt', name: 'Плата «Переходная»', note: 'сокет Г-2, DDR4, M.2: сокет новый, память старая', socket: 'Г-2', ram: 'DDR4', m2: true, price: 240 },
    { id: 'mb3', name: 'Плата «Оверклокер»', note: 'сокет Г-2, DDR5, M.2, 20 фаз', socket: 'Г-2', ram: 'DDR5', m2: true, price: 380 },
  ] },
  ram: { name: 'Память', icon: '📏', items: [
    { id: 'r8', name: '8 ГБ DDR4', note: 'хватит на две вкладки', type: 'DDR4', gb: 8, perf: 5, price: 20 },
    { id: 'r16', name: '16 ГБ DDR4', note: 'две вкладки и мессенджер', type: 'DDR4', gb: 16, perf: 9, price: 40 },
    { id: 'r32d4', name: '32 ГБ DDR4 «Последняя»', note: 'больше в DDR4 не завозят', type: 'DDR4', gb: 32, perf: 12, price: 80 },
    { id: 'r16d5', name: '16 ГБ DDR5', note: 'новая, быстрая, тесная', type: 'DDR5', gb: 16, perf: 11, price: 60 },
    { id: 'r32', name: '32 ГБ DDR5 RGB', note: 'светится — значит быстрая', type: 'DDR5', gb: 32, perf: 15, rgb: true, price: 90 },
    { id: 'r32p', name: '32 ГБ DDR5 «Без огоньков»', note: 'та же, но не светится: за скромность доплата', type: 'DDR5', gb: 32, perf: 15, price: 105 },
    { id: 'r64', name: '64 ГБ DDR5 «Ещё вкладку»', note: 'для браузера на 300 вкладок', type: 'DDR5', gb: 64, perf: 20, price: 190 },
  ] },
  gpu: { name: 'Видеокарта', icon: '🎮', items: [
    { id: 'none', name: 'Без видеокарты', note: 'надеемся на встроенную графику', tdp: 0, perf: 0, pins: 0, price: 0 },
    { id: 'g30', name: 'ПиксельФорс 30', note: '75 Вт, питается от слота, кабель не нужен', tdp: 75, perf: 10, pins: 0, price: 120 },
    { id: 'g60', name: 'ПиксельФорс 60', note: '170 Вт, 1×8-pin', tdp: 170, perf: 45, pins: 1, price: 320 },
    { id: 'zh68', name: 'Жарон 68 XT', note: '300 Вт, 2×8-pin, зимой заменяет батарею', tdp: 300, perf: 60, pins: 2, loud: 'гудит', price: 520 },
    { id: 'g80', name: 'ПиксельФорс 80', note: '320 Вт, 2×8-pin, в корпус входит с уговорами', tdp: 320, perf: 78, pins: 2, price: 900 },
    { id: 'g90', name: 'ПиксельФорс 90 Ти', note: '450 Вт, 2×8-pin, весит как кирпич', tdp: 450, perf: 100, pins: 2, loud: 'взлетает', price: 1600 },
  ] },
  disk: { name: 'Накопитель', icon: '💾', items: [
    { id: 'hdd', name: 'HDD 1 ТБ «Хрустик»', note: 'SATA, шуршит при каждом клике', bus: 'SATA', perf: 3, loud: 'шуршит', price: 35 },
    { id: 'ssds', name: 'SSD SATA 500 ГБ «Тихоня»', note: 'SATA, встаёт в любую плату, молчит', bus: 'SATA', perf: 10, price: 60 },
    { id: 'm2s', name: 'SSD M.2 500 ГБ', note: 'M.2, размером с жвачку', bus: 'M.2', perf: 12, price: 80 },
    { id: 'ssd', name: 'SSD M.2 2 ТБ', note: 'M.2, грузится быстрее, чем ты моргаешь', bus: 'M.2', perf: 15, price: 110 },
    { id: 'm2x', name: 'SSD M.2 4 ТБ «Молния»', note: 'M.2, быстрее уже некуда, греется как утюг', bus: 'M.2', perf: 20, price: 240 },
  ] },
  psu: { name: 'Блок питания', icon: '🔋', items: [
    { id: 'p400', name: 'Noname 400 Вт', note: 'честные 250 Вт, бонус — запах', watt: 250, noname: true, price: 15 },
    { id: 'p450', name: '450 Вт «Честный»', note: 'без медалей, зато не врёт', watt: 450, price: 40 },
    { id: 'p650', name: '650 Вт Бронза', note: 'надёжный середнячок', watt: 650, price: 65 },
    { id: 'p850', name: '850 Вт Золото', note: 'запас карман не тянет', watt: 850, price: 115 },
    { id: 'p1000', name: '1000 Вт Платина', note: 'потянет и чайник', watt: 1000, price: 170 },
  ] },
  cool: { name: 'Охлаждение', icon: '❄️', items: [
    { id: 'box', name: 'Боксовый кулер', note: 'отводит до 95 Вт', max: 95, price: 0 },
    { id: 'tower1', name: 'Башня-одиночка', note: 'отводит до 130 Вт', max: 130, price: 25 },
    { id: 'tower', name: 'Башня с двумя вентиляторами', note: 'отводит до 180 Вт', max: 180, price: 45 },
    { id: 'tower2', name: 'Двухбашенный «Небоскрёб»', note: 'отводит до 260 Вт, закрывает полплаты', max: 260, price: 90 },
    { id: 'aio', name: 'Водянка RGB 360', note: 'отводит до 300 Вт, булькает', max: 300, rgb: true, water: true, loud: 'булькает', price: 120 },
    { id: 'aio420', name: 'Водянка 420 «Тихий омут»', note: 'отводит до 400 Вт, без подсветки, булькает', max: 400, water: true, loud: 'булькает', price: 190 },
  ] },
};
export const ORDER = ['cpu', 'mb', 'ram', 'gpu', 'disk', 'psu', 'cool'];
export const CABLES = [
  { id: 'atx', name: '24-pin питания платы', need: () => true },
  { id: 'eps', name: '8-pin питания процессора', need: () => true },
  { id: 'pcie', name: 'Питание видеокарты (8-pin)', need: b => b.gpu && b.gpu.pins > 0 },
  { id: 'sata', name: 'SATA-кабель к диску', need: b => b.disk && b.disk.bus === 'SATA' },
  { id: 'fp', name: 'Кнопка питания на корпусе', need: () => true },
];

// сборка в хранилище — {раздел: id детали}; на столе — {раздел: деталь}
export const partOf = (k, id) => PARTS[k].items.find(x => x.id === id) || null;
export function fromIds(ids) {
  const b = {};
  for (const k of ORDER) { const it = ids && partOf(k, ids[k]); if (it) b[k] = it; }
  return b;
}
export const toIds = b => Object.fromEntries(ORDER.filter(k => b[k]).map(k => [k, b[k].id]));
export const complete = b => ORDER.every(k => b[k]);

export const costOf = b => ORDER.reduce((s, k) => s + (b[k]?.price || 0), 0);
export const markOf = b => Math.round((b.cpu?.perf || 0) * 60 + (b.gpu?.perf || 0) * 80 + (b.ram?.perf || 0) * 40 + (b.disk?.perf || 0) * 30);
export const drawOf = b => (b.cpu?.tdp || 0) + (b.gpu?.tdp || 0) + 60;
export const hasGpu = b => !!b.gpu && b.gpu.id !== 'none';
export const rgbOf = b => ORDER.filter(k => b[k]?.rgb).map(k => b[k]);
// что шумит: сами детали плюс боксовый кулер, если процессору с ним тесно
export function noiseOf(b) {
  const out = ORDER.filter(k => b[k]?.loud).map(k => `${b[k].name} ${b[k].loud}`);
  if (b.cool?.id === 'box' && b.cpu && b.cpu.tdp > 65) out.push('боксовый кулер воет');
  if (b.psu?.noname) out.push('Noname гудит');
  return out;
}
// запас: какую долю от возможностей блока питания и кулера сборка занимает
export const psuLoad = b => (b.psu ? drawOf(b) / b.psu.watt : 9);
export const coolLoad = b => (b.cpu && b.cool ? b.cpu.tdp / b.cool.max : 9);

// что не так со сборкой: issues — не заработает, warns — заработает, но лучше бы иначе
export function analyze(b, cables) {
  const issues = [], warns = [];
  const missing = ORDER.filter(k => !b[k]).map(k => PARTS[k].name.toLowerCase());
  if (missing.length) issues.push({ t: `Не хватает: ${missing.join(', ')}`, code: 'missing' });
  if (b.cpu && b.mb && b.cpu.socket !== b.mb.socket) issues.push({ t: `Процессор под сокет ${b.cpu.socket}, а плата под ${b.mb.socket} — не влезет`, code: 'socket' });
  if (b.ram && b.mb && b.ram.type !== b.mb.ram) issues.push({ t: `Память ${b.ram.type}, а плата хочет ${b.mb.ram} — ключ не совпадает`, code: 'ram' });
  if (b.disk && b.mb && b.disk.bus === 'M.2' && !b.mb.m2) issues.push({ t: 'На плате нет слота M.2 для SSD', code: 'm2' });
  const draw = drawOf(b);
  if (b.psu && draw > b.psu.watt) issues.push({ t: `Нужно ~${draw} Вт, а блок выдаёт ${b.psu.watt}. Будет щелчок и запах`, code: 'psu' });
  else if (b.psu && draw > b.psu.watt * 0.8) warns.push('Блок питания на пределе, лучше взять с запасом');
  if (b.cpu && b.cool && b.cpu.tdp > b.cool.max) issues.push({ t: `Кулер отводит ${b.cool.max} Вт, а процессор греется на ${b.cpu.tdp}`, code: 'cool' });
  if (b.cpu && b.gpu && b.gpu.id === 'none' && !b.cpu.igpu) issues.push({ t: 'Нет видеокарты, а у процессора нет встроенной графики. Монитору нечего показать', code: 'video' });
  const needCables = CABLES.filter(c => c.need(b));
  const unplugged = needCables.filter(c => !cables.has(c.id));
  return { issues, warns, draw, needCables, unplugged };
}
// запустится ли сборка с этими кабелями (то же, что проверяет кнопка питания на столе)
export function boots(b, cables) {
  const a = analyze(b, cables);
  return !a.issues.length && !a.unplugged.length;
}
