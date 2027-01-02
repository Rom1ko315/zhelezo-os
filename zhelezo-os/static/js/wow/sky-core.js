// Время года для погоды (weather.js), Оси (osya.js), комнаты Сервер-тян и витрины: зимой вместо грозы метель, вместо дождя мокрый снег.
// Ни страницы, ни хранилища: проверяется в node. Отдельный файл по правилу кеша: в прежние модули новые export не добавляем.
// Вид погоды (look): clear, rain, storm, snow, heat — как раньше, и два зимних: sleet — мокрый снег, blizzard — метель.
const DAY = 864e5, IN = ['январе', 'феврале', 'марте', 'апреле', 'мае', 'июне', 'июле', 'августе', 'сентябре', 'октябре', 'ноябре', 'декабре'];
const WINTER = [0, 1, 11], SUMMER = [5, 6, 7];

// Холодно ли сейчас. d — seasonNow(); temp — градусы за окном дата-центра, их может и не быть. Дату подменили для проверки (fakeDate) —
// градусы настоящего сегодня к ней не относятся, решает один календарь
export function isCold(d, temp, real = Date.now()) {
  const m = d.getMonth();
  return WINTER.includes(m) || (Number.isFinite(temp) && temp < 0 && Math.abs(d - real) < DAY);
}
export const lookOf = (kind, cold) => (!cold ? kind : kind === 'storm' ? 'blizzard' : kind === 'rain' ? 'sleet' : kind);

// Просьба из терминала → { kind, cold, say }. cold — холодно ли; again — вызванная метель (или гроза) ещё идёт, а гость снова просит грозу.
// Восклицательный знак или вторая просьба подряд: хочет грозу в январе — будет гроза
export function orderOf(word, { month, cold = false, again = false }) {
  const kind = word.replace(/!+$/, ''), sure = word !== kind, when = IN[month];
  if (kind === 'storm') {
    if (!cold) return { kind, cold, say: 'Гроза идёт. Три минуты, потом распогодится.' };
    if (sure || again) return { kind, cold: false, say: WINTER.includes(month) ? `Гроза в ${when}? Ну, по заказу. Три минуты.` : 'Гроза в мороз? Ну, по заказу. Три минуты.' };
    return { kind, cold, say: 'Метель идёт. Три минуты, потом откопаемся. Нужна именно гроза? Попроси ещё раз.' };
  }
  if (kind === 'rain') return sure || !cold ? { kind, cold: false, say: 'Дождь пошёл. Форточку в терминале лучше закрыть.' } : { kind, cold, say: 'Дождь на морозе — это мокрый снег. Зонтик всё равно пригодится.' };
  if (kind === 'snow') return { kind, cold: false, say: SUMMER.includes(month) ? `Снег в ${when}. Коммунальщики опять не ждали.` : 'Похолодало. Иней пойдёт от углов.' };
  if (kind === 'heat') return { kind, cold: false, say: cold ? 'Жара посреди мороза. Батареи перестарались.' : 'Жара. Термопаста просит мороженого.' };
  if (kind === 'clear') return { kind, cold: false, say: 'Разогнал тучи. Насовсем, пока не попросишь auto.' };
  return null;
}

// Порыв метели: t — секунды с его начала. Налетает за полсекунды, уходит за три. → 0…1
export const gust = t => (t < 0 || t > 3.6 ? 0 : t < 0.5 ? t / 0.5 : (1 - (t - 0.5) / 3.1) ** 2);
