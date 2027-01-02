// «ВаттВерни»: чистая логика заказа, без браузера и без времени. Ход — act(s, ход) → { s, code, say }: новое состояние, имя ответа и слова к нему.
// Правила — из описания настоящей программы: залип — это ниже половины штатного и три замера подряд; шагов три, от мягкого к жёсткому, после каждого проверка;
// тонкую зарядку программой не вылечить. «Делёжка» и «Подстройка» — выдуманные имена. Ждать и рисовать — дело сцены, fix-prog-vatt.js.
export const LOW = 30, FULL = 115, NEED = 3;
export const stuck = w => w < FULL / 2;
// что лежит на столе: во втором визите вместо замеров и шагов — программа с одной кнопкой. Чего на столе нет, на то act ответит null
export const moves = s => (s.act === 2 ? ['fix', 'plug', 'brick', 'needle', 'save'] : ['measure', 'deli', 'podst', 'card', 'save', 'needle', 'plug', 'brick', ...(stuck(s.w) ? [] : ['week'])]);
// n — замеров подряд; step — сколько шагов пройдено; wait — шаг сделан, а проверки ещё не было; half — «Подстройка» проснулась, «Делёжка» ещё нет;
// dark — сколько раз гасла сцена; tries — сколько раз нажали кнопку программы во втором акте
export const begin = () => ({ act: 1, w: LOW, n: 0, step: 0, wait: false, half: false, saved: false, warned: false, lost: false, dark: 0, tries: 0, won: false });

export const SAY = {
  // акт 1: замеры
  one: 'Тридцать. При штатных 115! Но один замер — ещё не диагноз.',
  two: 'Опять тридцать. Совпадение? Ещё разок.',
  stuck: 'Третий раз подряд ниже половины. Это не зевок, он залип. Буди «Делёжку».',
  known: 'Тридцать, хоть до вечера мерь. Диагноз уже есть, пора лечить.',
  same1: 'Всё ещё 30. Мягко не вышло. Теперь «Подстройка».',
  same2: 'И снова 30. Остался последний шаг, «Видеокарта».',
  back: 'Сто пятнадцать! Вернули!',
  full: 'Сто пятнадцать. Можно смотреть вечно, но клиент ждёт.',
  // шаги
  deli1: '«Делёжка» проснулась и делит заново. Помогло? Спроси у стрелки.',
  podst: '«Подстройка» проснулась. Теперь ещё раз «Делёжку»: пусть послушает новое.',
  deli2: 'Обе на ногах, договариваются заново. Меряй.',
  saved: 'Замок сохранён. Вместе с драконом.',
  card: 'Моргнул и вернулся. Ну, что там на стрелке?',
  crash: 'Моргнул и вернулся. А замок — нет. Меряй.',
  // рано и не туда
  none: 'Сначала замер. Лечить на глазок не будем.',
  yawn: 'Один замер — не диагноз. Может, он просто зевнул.',
  pair: 'Два — это совпадение. Нужен третий.',
  check: 'Шаг сделан. Сначала посмотри на стрелку: вдруг уже помогло.',
  soft: 'Рано гасить экран. Идём от мягкого к жёсткому: сначала «Делёжка».',
  order: '«Подстройка» будет второй. Начни с «Делёжки».',
  soft2: 'Рано. Есть ещё «Подстройка», она экран не трогает.',
  old: 'Она проснётся и услышит старое. Сначала «Подстройка».',
  again: 'Погоди мерить: «Делёжка» ещё живёт по-старому. Разбуди и её.',
  twice: '«Подстройка» уже не спит. Очередь «Делёжки».',
  awake: 'Тут все уже проснулись. Осталась видеокарта.',
  unsaved: 'Стоп! Экран моргнёт, а у него замок не сохранён.',
  savedup: 'Уже сохранено. Дважды дракон не влезет.',
  rubble: 'Сохранять уже нечего. Кирпичи он помнит наизусть.',
  healthy: 'Уже 115. Лечить здорового — только экран дёргать.',
  needle: 'Пальцем нельзя: ноутбук не даёт ставить лимит вручную.',
  needleok: 'Не трогай, она счастлива.',
  plug1: 'Зарядка родная, толстая. Она ни при чём. А вот от батареи он режет сам, и это норма.',
  // акт 2
  week: 'Неделя прошла. Он снова здесь. Теперь у нас есть кнопка: она делает всё то же сама.',
  fail: 'Три замера, три шага, всё по-честному. И всё равно 30. Значит, дело не в залипании.',
  fail2: 'Кнопка старается, но 30. Ей провод не виден. А тебе?',
  thin: 'Вот оно. Зарядка тонкая, дорожная. 115 ватт в неё не пролезет. А родная где?',
  brick: 'Родной блок в розетке, и стрелка пошла сама. Программа тут ни при чём.',
  sharp: 'С первого взгляда! Кнопку даже трогать не пришлось: виновата была зарядка.',
  fine: 'Родной блок на месте. Больше ничего не надо.',
  bag1: 'Это его рюкзак. Пока незачем.',
  auto: 'Он теперь сохраняется каждые пять минут. Научился.',
};
const out = (s, code, patch) => ({ s: patch ? { ...s, ...patch } : s, code, say: SAY[code] });

export function act(s, m) {
  if (!moves(s).includes(m)) return null;
  if (s.act === 2) return second(s, m);
  const sick = s.n < NEED, ok = !stuck(s.w), early = () => out(s, ['none', 'yawn', 'pair'][s.n]);
  switch (m) {
    case 'measure':
      if (ok) return out(s, 'full');
      if (sick) return out(s, ['one', 'two', 'stuck'][s.n], { n: s.n + 1 });
      if (s.half) return out(s, 'again');
      if (!s.wait) return out(s, 'known');
      return s.step < 3 ? out(s, 'same' + s.step, { wait: false }) : out(s, 'back', { wait: false, w: FULL });
    case 'deli':
      if (ok) return out(s, 'healthy'); if (sick) return early(); if (s.wait) return out(s, 'check');
      if (s.step === 0) return out(s, 'deli1', { step: 1, wait: true });
      if (s.step === 1) return s.half ? out(s, 'deli2', { step: 2, half: false, wait: true }) : out(s, 'old');
      return out(s, 'awake');
    case 'podst':
      if (ok) return out(s, 'healthy'); if (sick) return early(); if (s.wait) return out(s, 'check');
      if (s.step === 0) return out(s, 'order');
      if (s.step === 1) return s.half ? out(s, 'twice') : out(s, 'podst', { half: true });
      return out(s, 'awake');
    case 'card':
      if (ok) return out(s, 'healthy'); if (sick) return early(); if (s.wait) return out(s, 'check');
      if (s.step === 0) return out(s, 'soft'); if (s.step === 1) return out(s, s.half ? 'twice' : 'soft2');
      if (!s.saved && !s.warned) return out(s, 'unsaved', { warned: true });
      return s.saved ? out(s, 'card', { step: 3, wait: true, dark: s.dark + 1 }) : out(s, 'crash', { step: 3, wait: true, lost: true, dark: s.dark + 1 });
    case 'save': return s.lost ? out(s, 'rubble') : s.saved ? out(s, 'savedup') : out(s, 'saved', { saved: true });
    case 'needle': return out(s, ok ? 'needleok' : 'needle');
    case 'plug': return out(s, 'plug1');
    case 'week': return out(s, 'week', { act: 2, w: LOW });
    case 'brick': return out(s, 'bag1');
  }
  return null;
}
// Второй визит: кнопка честно проходит все шаги и честно ничего не меняет. Дело в проводе
function second(s, m) {
  switch (m) {
    case 'fix': return s.won ? out(s, 'healthy') : s.tries ? out(s, 'fail2', { tries: 2 }) : out(s, 'fail', { tries: 1 });
    case 'plug': return out(s, s.won ? 'fine' : 'thin');
    case 'brick': return s.won ? out(s, 'fine') : out(s, s.tries ? 'brick' : 'sharp', { w: FULL, won: true });
    case 'needle': return out(s, s.won ? 'needleok' : 'needle');
    case 'save': return out(s, 'auto');
  }
  return null;
}
// что делать дальше: для подсветки и для того, кто долго думает
export function next(s) {
  if (s.won) return ''; if (s.act === 2) return s.tries ? 'brick' : 'fix'; if (!stuck(s.w)) return 'week';
  if (s.n < NEED || s.wait) return 'measure'; if (s.step === 0 || s.half) return 'deli'; if (s.step === 1) return 'podst'; return s.saved ? 'card' : 'save';
}
