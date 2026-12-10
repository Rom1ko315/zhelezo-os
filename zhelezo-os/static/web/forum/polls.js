// Форум железячников: общие опросы (1.5). В отличие от остального форума, голоса здесь настоящие и общие для всех гостей.
// На сервер уходит только код опроса и номер варианта; обратно приходят только числа. Текста гость не пишет, удалять нечего.
// Вопросы и ответы лежат здесь, в статике: бэкенд знает лишь, сколько вариантов у каждого опроса (POLLS в server/app.py).
// Отдельный файл по правилу кеша.

// by — кто из форумчан завёл опрос; intro — его первое сообщение;
// base — голоса форумчан для автономного режима (без бэкенда): к ним прибавляется голос гостя
export const POLLS = [
  { id: 'bolts', ic: '🔩', by: 'lamp', title: 'Перепись болтиков: сколько осталось после последней сборки?', sub: 'официальная, с подсчётом',
    intro: 'В прошлой теме все отвечали словами, и я сбился со счёта. Теперь по-научному: галочку ставит каждый, цифры видят все. Не врать. Кабель_Менеджер, это и тебя касается.',
    options: ['Ноль. Я всё вкручиваю', 'Один. Всегда ровно один', 'Два или три, но я знаю, откуда они', 'Не считал. Они в банке из-под кофе', 'Я не собираю, я только смотрю'], base: [3, 9, 4, 6, 2] },
  { id: 'tape', ic: '🟦', by: 'kabel', title: 'Синяя изолента или чёрная?', sub: 'вопрос веры',
    intro: 'FAQ я написал, но сомневающиеся остались. Давайте посчитаемся. Результат на истину не влияет: она синяя.',
    options: ['Синяя. Она чинит', 'Чёрная. Она изолирует', 'Какая под руку попалась', 'Термоусадка. Я культурный'], base: [14, 3, 5, 2] },
  { id: 'firstpc', ic: '🐣', by: 'newbie', title: 'С какого раза запустился ваш первый компьютер?', sub: 'мне для статистики. И для самооценки',
    intro: 'Мой завёлся, когда я вкрутил стойки. Мне сказали, что со второго раза — это ещё хорошо. А у вас как было?',
    options: ['С первого. Честно', 'Со второго. Говорят, это почерк', 'Сбился со счёта', 'Он до сих пор не запустился'], base: [4, 7, 9, 3] },
  { id: 'rgb', ic: '🌈', by: 'doubt', title: 'RGB даёт +30% FPS? Голосуем', sub: 'раз графиков нет, будет хотя бы опрос',
    intro: 'Замеров мне так никто и не показал. Хорошо, зайдём с другой стороны: посчитаем верующих.',
    options: ['Да. Это наука', 'Нужны пруфы', 'У меня и без RGB тормозит', 'Выключил — и стало грустно'], base: [8, 6, 5, 4] },
];

export const POLL_CSS = `
  .cat.polls>h2{background:linear-gradient(#3c8a5a,#22663e)}
  .poll{padding:8px 12px 10px; border-top:1px dashed var(--line); background:#fff}
  .poll .opt{display:grid; grid-template-columns:minmax(0,1fr) 54px; gap:2px 10px; align-items:center; width:100%; margin:0 0 5px; padding:5px 8px; text-align:left;
    font:12px Verdana,sans-serif; font-weight:normal; color:var(--ink); border:1px solid #b9c6dc; border-radius:3px; background:#f6f8fc; cursor:pointer}
  .poll .opt:hover{background:#fff8d6}
  .poll .opt.mine{border-color:#1e7d3c; background:#e9f9e4; font-weight:bold}
  .poll .opt i{grid-column:1; display:block; height:8px; border:1px solid var(--ink); border-radius:5px; background:#fff; overflow:hidden}
  .poll .opt i b{display:block; height:100%; width:0; background:#4caf6a; transition:width .4s}
  .poll .opt.mine i b{background:#1e7d3c}
  .poll .opt span{grid-column:2; grid-row:1 / span 2; text-align:right; font-size:11px; color:#445; white-space:nowrap}
  .poll .note{display:block; margin-top:4px}
`;
