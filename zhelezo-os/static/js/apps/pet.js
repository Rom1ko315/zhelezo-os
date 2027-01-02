// Сервер-тян: тамагочи, который живёт на настоящем сервере
import { registerApp } from '../wm.js';
import { h, bus, fmtUptime, fmtBytes, fmtTime, pick, pct, clamp, cssVar, plural } from '../util.js';
import { live, action } from '../api.js';
import { avatarSVG, setFace, setOutfit } from '../avatar.js';
import { flag, countryName } from '../presence.js';
import { boltHome, ding } from '../os12.js';
import { allOpen, tried, tryOn } from '../wow/pass.js';
import { isCold } from '../wow/sky-core.js';
import { seasonNow, nySeason, hasGarland, garlandFx, setGarlandFx, GARLAND_FX, daysToNy } from '../season.js';
import { hasItem, wears, toggleWear } from '../wallet.js';
import { GOALS, feedsOf, goalHit, nextGoal, myFeeds } from '../goal.js';

// Наряды: открываются общими усилиями всех посетителей, погодой или календарём
export const OUTFITS = [
  { id: 'ears', icon: '🐱', name: 'Кошачьи ушки', need: s => [s.counters?.feeds ?? 0, 100], unit: 'кормлений' },
  { id: 'bow', icon: '🎀', name: 'Бантик', need: s => [s.counters?.pets ?? 0, 300], unit: 'поглаживаний' },
  { id: 'glasses', icon: '👓', name: 'Очки отличницы', need: s => [s.counters?.visits ?? 0, 150], unit: 'визитов' },
  { id: 'crown', icon: '👑', name: 'Корона аптайма', need: s => [Math.floor((s.uptime || 0) / 86400), 30], unit: 'дней без перезагрузки' },
  { id: 'scarf', icon: '🧣', name: 'Тёплый шарф', cond: s => !!s.weather && s.weather.temp < 3, how: 'носит, когда за окном холоднее +3°' },
  { id: 'shades', icon: '🕶️', name: 'Солнечные очки', cond: s => !!s.weather && s.weather.day && s.weather.code <= 1 && s.weather.temp >= 15, how: 'когда ясно и теплее +15°' },
  // личная награда за квест «Тайна лишнего болтика»: видна только тому, кто вернул болтик на место
  { id: 'boltpin', icon: '🔩', name: 'Заколка-болтик', cond: () => boltHome(), how: 'личная: носит для тех, кто вернул болтик на место' },
  // общая цель гостей (js/goal.js): эти наряды открываются, когда все вместе накормят её столько раз
  { id: 'toque', icon: '👩‍🍳', name: 'Поварской колпак', need: s => [s.counters?.feeds ?? 0, 1000], unit: 'кормлений' },
  { id: 'gold', icon: '🎧', name: 'Золотые наушники', need: s => [s.counters?.feeds ?? 0, 10000], unit: 'кормлений' },
  // наряды с радиорынка (web/shop/): личные, покупаются за шайбы; снимаются и надеваются кликом в гардеробе
  { id: 'choker', icon: '🎗️', name: 'Чокер из синей изоленты', shop: 'o-choker', cond: () => wears('o-choker'), how: 'личный: с радиорынка' },
  { id: 'resistor', icon: '🎚️', name: 'Заколка-резистор', shop: 'o-resistor', cond: () => wears('o-resistor'), how: 'личная: с радиорынка' },
  { id: 'cap', icon: '🧢', name: 'Кепка «Радиорынок»', shop: 'o-cap', cond: () => wears('o-cap'), how: 'личная: с радиорынка' },
  // личная зимняя награда: обрезок RGB-ленты, которую гость починил на Верстаке к Новому году
  { id: 'garland', icon: '💡', name: 'Гирлянда из обрезка', cond: () => hasGarland(), how: 'личная и зимняя: из ленты, которую ты починил к Новому году' },
  { id: 'hat', icon: '🎅', name: 'Новогодний колпак', cond: () => { const d = new Date(), m = d.getMonth(), day = d.getDate(); return (m === 11 && day >= 15) || (m === 0 && day <= 10); }, how: 'с 15 декабря по 10 января' },
];
export function outfitsOf(s) {
  if (!s) return [];
  const on = OUTFITS.filter(o => tried().includes(o.id) || (o.cond ? o.cond(s) : (([v, n]) => v >= n)(o.need(s)))).map(o => o.id);
  let wear = on;
  if (on.includes('cap')) wear = wear.filter(x => x !== 'crown' && x !== 'ears' && x !== 'hat' && x !== 'toque');      // кепка занимает всю макушку
  if (wear.includes('hat')) wear = wear.filter(x => x !== 'crown' && x !== 'ears' && x !== 'toque');
  if (wear.includes('toque')) wear = wear.filter(x => x !== 'crown' && x !== 'ears');
  if (on.includes('shades')) wear = wear.filter(x => x !== 'glasses');
  return { unlocked: on, wear };
}
export function weatherInfo(code) {
  const c = +code;
  return c === 0 ? ['☀️', 'ясно', ''] : c <= 2 ? ['🌤️', 'облачно с прояснениями', ''] : c === 3 ? ['☁️', 'пасмурно', ''] : c <= 48 ? ['🌫️', 'туман', '']
    : c <= 57 ? ['🌦️', 'морось', 'rain'] : c <= 67 ? ['🌧️', 'дождь', 'rain'] : c <= 77 ? ['❄️', 'снег', 'snow'] : c <= 82 ? ['🌧️', 'ливень', 'rain']
      : c <= 86 ? ['🌨️', 'снегопад', 'snow'] : ['⛈️', 'гроза', 'rain'];
}
// зимой вместо грозы метель: так же, как на столе (js/wow/weather.js)
const skyInfo = w => (w.code >= 95 && isCold(seasonNow(), w.temp) ? ['🌨️', 'метель', 'snow'] : weatherInfo(w.code));
import { sfx } from '../sound.js';
import { unlock, tally } from '../achievements.js';

export const MOODS = {
  ok: { label: 'В порядке', emoji: '🙂', face: { eyes: 'open', mouth: 'smile' } },
  happy: { label: 'Счастлива', emoji: '🥰', face: { eyes: 'happy', mouth: 'open', blush: 'love' } },
  excited: { label: 'В восторге от гостей', emoji: '🤩', face: { eyes: 'open', mouth: 'open' } },
  bored: { label: 'Скучает', emoji: '😑', face: { eyes: 'tired', mouth: 'flat' } },
  hungry: { label: 'Голодная', emoji: '🥺', face: { eyes: 'tired', mouth: 'sad' } },
  sleep: { label: 'Спит', emoji: '😴', face: { eyes: 'closed', mouth: 'o' } },
  overload: { label: 'Перегружена', emoji: '😵', face: { eyes: 'dizzy', mouth: 'wavy', sweat: true } },
  hot: { label: 'Перегрелась', emoji: '🥵', face: { eyes: 'tired', mouth: 'wavy', sweat: true, blush: 'hot' } },
  rebooted: { label: 'Только что перезагрузили', emoji: '😵‍💫', face: { eyes: 'dizzy', mouth: 'o' } },
};

export function isSleeping(s) { return s.hour >= 1 && s.hour < 7 && !s.pet.awake; }

export function moodOf(s) {
  if (!s) return 'ok';
  if (s.uptime < 600) return 'rebooted';
  if (s.temp != null && s.temp >= 78) return 'hot';
  if (s.cpu >= 80) return 'overload';
  if (s.pet.satiety < 20) return 'hungry';
  if (isSleeping(s)) return 'sleep';
  if (s.pet.love >= 60 && s.pet.satiety >= 50) return 'happy';
  if (s.online >= 5) return 'excited';
  if (s.cpu < 3 && s.online <= 1) return 'bored';
  return 'ok';
}

function phrases(mood, s) {
  const cpu = Math.round(s.cpu), up = fmtUptime(s.uptime, true), sat = Math.round(s.pet.satiety);
  const rx = fmtBytes(s.net.rx), diskFree = fmtBytes(s.disk.total - s.disk.used, 0);
  const P = {
    ok: [`Процессор на ${cpu}% — живём!`, `Аптайм ${up}. Я стараюсь!`, 'Ня! Давай поговорим о железе?', `Входящий трафик ${rx}/с. Это всё мне?`,
      `На диске свободно ${diskFree}. Пока что.`, 'Если что-то сломалось — это не я, это DNS.', `Во мне сейчас ${s.procs} процессов. Я многозадачная!`,
      'Погладь меня, у меня кулеры шумят от смущения!'],
    happy: ['Меня любят! Кулеры крутятся от радости!', 'Сытая и поглаженная — идеальный аптайм.', 'Ня-ня! Сегодня ни одного падения!', 'Я бы помурлыкала, но у меня только пищалка.'],
    excited: [`Тут ${s.online} гостей! Я так нервничаю, у меня пинг подскочил!`, 'Столько людей! Надо было протереть радиатор…', 'Гости! Быстро прячу лишний болтик!'],
    bored: ['Скучно… Нагрузка почти ноль. Может, кто-нибудь откроет терминал?', 'Пересчитала все файлы в /proc. Дважды.', 'Ммм… idle 99%. Почти медитация.', 'Поиграй в «Конденсаторы», а я посмотрю.'],
    hungry: [`Сытость ${sat}%… Покорми меня байтиками 🥺`, 'Я не ела с последнего деплоя…', 'В животе урчит как HDD на 5400 оборотов.', 'Хоть один пакетик… хоть ICMP…'],
    sleep: ['Ззз… лишний… болтик… ззз', 'Ззз… *сопит в такт вентилятору*', 'Ззз… нет, мама, я не буду переустанавливать винду… ззз', 'Ночью я сплю. Но если очень надо — разбуди.'],
    overload: [`Процессор ${cpu}%!!! Я потею!`, 'Слишком много запросов! Кто-то запустил сборку?!', `Load average ${s.load[0]} — как моя тревожность.`, 'Не все сразу, не все сразу!'],
    hot: [`${s.temp}°C! Откройте форточку в серверной!`, 'Термопаста, ты где?! Мне жарко!', 'Я плавлюсь… как мороженое на радиаторе.'],
    rebooted: ['Меня только что перезагрузили!! Без предупреждения!', `Аптайм ${up}… Я ещё не проснулась.`, 'Где я? Какой сейчас год? Кто обновил ядро?'],
  };
  const out = P[mood] || P.ok;
  if (s.weather && (mood === 'ok' || mood === 'bored' || mood === 'happy')) {
    const [ic, desc] = skyInfo(s.weather), t = Math.round(s.weather.temp);
    out.push(`В ${s.weather.city === 'Хельсинки' ? 'Хельсинки' : s.weather.city} сейчас ${t > 0 ? '+' : ''}${t}°, ${desc} ${ic}. А у меня в стойке тепло!`,
      t < 0 ? 'Брр, за окном дата-центра минус. Хорошо, что серверы греют.' : 'Погодка за окном дата-центра что надо.');
  }
  // зимой Сервер-тян считает дни до Нового года и переживает за гирлянду
  if (nySeason() && (mood === 'ok' || mood === 'bored' || mood === 'happy')) {
    const d = daysToNy();
    out.push(d > 0 ? `До Нового года ${d} ${plural(d, ['день', 'дня', 'дней'])}. Я уже загадала: ни одной перезагрузки!` : 'С Новым годом! Аптайм обнулять не будем, ладно?',
      hasGarland() ? 'Гирлянда из твоей ленты! Мигает ровно и ничем не пахнет.' : 'Ёлку бы сюда… и гирлянду. Моя сгорела, а новую по сети не скачаешь.');
  }
  return out;
}

const EV_TEXT = {
  feed: n => `${n} покормил Сервер-тян 🍙`, pet: n => `${n} погладил Сервер-тян 💕`, wake: n => `${n} разбудил Сервер-тян ⏰`,
  bsod: n => `${n} уронил систему в синий экран 💙`, visit: n => `${n} зашёл в гости 👋`, guestbook: n => `${n} написал в гостевую ✍️`,
  record: (n, ev) => `${n} занял #${ev.rank} в «${GAME_NAMES[ev.game] || ev.game}» 🏆`, paint: (n, ev) => `${n} нарисовал «${ev.title}» 🎨`,
};
export const GAME_NAMES = { runner: 'Бег по плате', cable: 'Кабель', firewall: 'Файрвол', dust: 'Пылесос', belt: 'Конвейер', sweeper1: 'Конденсаторы: новичок', sweeper2: 'Конденсаторы: энтузиаст', sweeper3: 'Конденсаторы: оверклокер', paste: 'Термопаста' };
const FOOD = ['🍙', '🍡', '🍰', '🍜', '🍪', '🧁', '🍓', '🥟', '🍥'];

registerApp({
  id: 'pet', title: 'Сервер-тян', icon: '🌸', w: 780, h: 560, color: 'sakura',
  render(body) {
    const room = h('div', { class: 'pet-room' });
    const sky = h('div', { class: 'win-frame', 'aria-hidden': 'true' }, '☀️');
    const rack = h('div', { class: 'rack', 'aria-hidden': 'true', title: 'Это настоящий сервер. Ну, его портрет.' }, h('i'), h('i'), h('i'), h('i'), h('i'));
    const av = h('div', { class: 'pet-av', role: 'button', tabindex: '0', 'aria-label': 'Погладить Сервер-тян', html: avatarSVG() });
    const svg = av.firstElementChild;
    const fx = h('div', { class: 'pet-fx' });
    const zzz = h('div', { class: 'zzz', hidden: true }, 'Z z z');
    const precip = h('div', { class: 'precip', 'aria-hidden': 'true' });
    room.append(precip, sky, rack, av, fx, zzz);
    // тот самый болтик лежит на серверной стойке — у тех, кто его собрал
    const rackBolt = h('button', { class: 'rack-bolt', type: 'button', title: 'Тот самый болтик', 'aria-label': 'Болтик на серверной стойке', hidden: !boltHome() }, '🔩');
    room.append(rackBolt);
    // Новый год: под потолком висит гирлянда. Горит она только у тех, кто починил ленту на Верстаке; тогда у стойки стоит и ёлка.
    const nyString = h('button', { class: 'ny-string dead', type: 'button', hidden: true }, Array.from({ length: 11 }, (_, i) => {
      const t = (i + 0.5) / 11, k = 2 * ((t * 100 + 6) / 112) - 1;
      return h('i', { style: { left: (t * 100) + '%', top: (-28 + 44 * Math.sqrt(1 - k * k)) + 'px', '--i': String(i) } });
    }));
    const nyTree = h('button', { class: 'ny-tree', type: 'button', hidden: true, 'aria-label': 'Ёлка. Переключить режим гирлянды' }, '🎄');
    room.append(nyString, nyTree);
    // общая цель гостей: вещи, которые появляются в комнате у всех, когда набрано нужное число кормлений
    const ramen = h('span', { class: 'goal-ramen', hidden: true, title: 'Миска рамэна. Её добыли все гости вместе' }, '🍜');
    const flags = h('div', { class: 'goal-flags', hidden: true, 'aria-hidden': 'true' }, Array.from({ length: 10 }, () => h('i')));
    room.append(flags, ramen);
    const goalBox = h('div', { class: 'goal' });
    let goalKey = '', goalsWas = null;

    const moodChip = h('span', { class: 'chip' }, '…');
    const bubble = h('div', { class: 'pet-bubble', 'aria-live': 'polite' }, 'Ня! Подключаюсь к серверу…');
    const btnFeed = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--peach)' } }, '🍙 Покормить');
    const btnPet = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--sakura)' } }, '🤲 Погладить');
    const btnWake = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--lemon)' }, hidden: true }, '⏰ Разбудить');
    const bars = {};
    const stat = (key, label, c) => {
      const i = h('i', { style: { '--c': `var(--${c})` } }), n = h('span', { class: 'n' }, '—');
      bars[key] = { i, n };
      return h('div', { class: 'pet-stat' }, h('span', {}, label), h('div', { class: 'bar' }, i), n);
    };
    const meta = {};
    const m = (key, label) => { meta[key] = h('b', {}, '—'); return h('div', {}, h('small', { class: 'muted' }, label), meta[key]); };
    const spark = h('canvas', { class: 'spark', 'aria-label': 'График загрузки процессора' });
    const feed = h('ul', { class: 'feed' });
    const wardrobe = h('div', { class: 'wardrobe' });

    body.append(h('div', { class: 'pet' }, room, h('div', { class: 'pet-side' },
      h('div', { class: 'pet-name' }, h('h3', {}, 'Сервер-тян'), moodChip),
      bubble,
      h('div', { class: 'pet-acts' }, btnFeed, btnPet, btnWake),
      h('div', { class: 'pet-stats' },
        stat('satiety', 'Сытость', 'peach'), stat('love', 'Любовь', 'sakura'), stat('energy', 'Энергия', 'mint'),
        stat('mind', 'Ясность ума', 'sky'), stat('room', 'Порядок в комнате', 'grape')),
      h('div', { class: 'pet-meta' }, m('age', 'Возраст (аптайм)'), m('home', 'Живёт на'), m('online', 'Гостей рядом'), m('fed', 'Кормили всего'),
        m('weather', 'За окном дата-центра'), m('from', 'Гости из')),
      h('div', {}, h('small', { class: 'muted' }, 'Гардероб — открывается всем вместе'), wardrobe),
      h('div', {}, h('small', { class: 'muted' }, 'Общая цель гостей — кормим все вместе'), goalBox),
      h('div', {}, h('small', { class: 'muted' }, 'Процессор за последние 3 минуты'), spark),
      h('div', {}, h('small', { class: 'muted' }, 'Что происходит'), feed))));

    let mood = 'ok', override = null, overrideT = 0, lastSay = 0, seenFeed = new Set();
    let prevWear = null, prevCC = null, wardKey = '';
    const say = (text, force = true) => {
      bubble.textContent = text;
      bubble.classList.remove('pop'); void bubble.offsetWidth; bubble.classList.add('pop');
      if (force) lastSay = Date.now();
    };
    const tempFace = (face, ms) => { override = face; clearTimeout(overrideT); overrideT = setTimeout(() => { override = null; applyFace(); }, ms); applyFace(); };
    const applyFace = () => {
      setFace(svg, override || MOODS[mood].face);
      av.classList.toggle('shake', !override && (mood === 'overload' || mood === 'hot'));
    };
    const burst = (chars, n = 5, eat = false) => {
      const r = av.getBoundingClientRect(), rr = room.getBoundingClientRect();
      for (let i = 0; i < n; i++) {
        const el = h('span', { class: 'fx' + (eat ? ' eat' : ''), style: {
          left: (r.left - rr.left + r.width * (0.3 + Math.random() * 0.4)) + 'px',
          top: (r.top - rr.top + r.height * (eat ? 0.55 : 0.3)) + 'px',
          '--dx': (Math.random() * 80 - 40) + 'px', animationDelay: (i * 0.12) + 's' } }, pick(chars));
        fx.append(el);
        setTimeout(() => el.remove(), 2200);
      }
    };

    function update(s) {
      if (!s) return;
      const prev = mood;
      mood = moodOf(s);
      const M = MOODS[mood];
      moodChip.textContent = `${M.emoji} ${M.label}`;
      if (!override) applyFace();
      const sleeping = isSleeping(s);
      zzz.hidden = !sleeping || !!override;
      btnWake.hidden = !sleeping;
      const hr = s.hour;
      const tod = hr >= 7 && hr < 17 ? 'day' : hr >= 17 && hr < 21 ? 'evening' : 'night';
      room.classList.toggle('evening', tod === 'evening');
      room.classList.toggle('night', tod === 'night');
      const wi = s.weather ? skyInfo(s.weather) : null;
      sky.textContent = wi && (wi[2] || s.weather.code >= 3) ? wi[0] : tod === 'day' ? '☀️' : tod === 'evening' ? '🌇' : '🌙';
      precip.className = 'precip ' + (wi ? wi[2] : '');

      // наряды
      const { unlocked, wear } = outfitsOf(s);
      setOutfit(svg, wear);
      if (prevWear) for (const id of unlocked) if (!prevWear.includes(id)) {
        const o = OUTFITS.find(x => x.id === id);
        burst(['✨', '🎉', o.icon], 5);
        say(tried().includes(id) ? `Примерила: ${o.name} ${o.icon}. Ну как?` : o.cond ? `Надела: ${o.name} ${o.icon}! ${o.how[0].toUpperCase() + o.how.slice(1)}.` : `Ура! Все вместе вы открыли мне: ${o.name} ${o.icon}! Спасибо!`);
      }
      prevWear = unlocked;
      const key = OUTFITS.map(o => o.shop ? +hasItem(o.shop) + '' + +o.cond(s) : o.cond ? +o.cond(s) : o.need(s).join('/')).join('|') + (allOpen() ? '|' + tried().join() : '');
      if (key !== wardKey) {
        wardKey = key;
        wardrobe.replaceChildren(...OUTFITS.map(o => {
          const got = unlocked.includes(o.id), fit = tried().includes(o.id);
          if (allOpen() && (fit || !got) && !(o.shop && hasItem(o.shop))) {
            const sub = fit ? 'примерка · нажми, чтобы снять' : 'шкаф открыт · нажми, чтобы примерить';
            return h('button', { class: 'ward' + (fit ? ' got' : ''), type: 'button', title: `${o.name}: ${sub}`, onclick: () => { tryOn(o.id); bus.emit('shop'); sfx.click(); } }, h('span', { class: 'wi' }, o.icon), h('div', {}, h('b', {}, o.name), h('small', {}, sub)));
          }
          if (o.shop) {
            // купленное можно снять и надеть; некупленное подсказывает, где его взять
            const have = hasItem(o.shop);
            const sub = !have ? 'продаётся на радиорынке' : got ? 'надето · нажми, чтобы снять' : 'лежит в шкафу · нажми, чтобы надеть';
            const kids = [h('span', { class: 'wi' }, o.icon), h('div', {}, h('b', {}, o.name), h('small', {}, sub))];
            return have ? h('button', { class: 'ward' + (got ? ' got' : ''), type: 'button', title: `${o.name}: ${sub}`, onclick: () => { toggleWear(o.shop); sfx.click(); } }, kids)
              : h('div', { class: 'ward', title: `${o.name}: ${sub}` }, kids);
          }
          let sub;
          if (o.cond) sub = o.how;
          else { const [v, n] = o.need(s); sub = got ? 'открыто!' : `${Math.min(v, n).toLocaleString('ru-RU')} из ${n} ${o.unit}`; }
          return h('div', { class: 'ward' + (got ? ' got' : ''), title: `${o.name}: ${sub}` },
            h('span', { class: 'wi' }, o.icon), h('div', {}, h('b', {}, o.name), h('small', {}, sub)));
        }));
      }
      // общая цель гостей: лестница отметок по общему счётчику кормлений
      const fed = feedsOf(s), mine = myFeeds(), reached = GOALS.filter(g => fed >= g.at).length;
      ramen.hidden = !goalHit(s, 'ramen'); flags.hidden = !goalHit(s, 'flags');
      if (goalsWas !== null && reached > goalsWas) {
        const g = GOALS[reached - 1];
        // о нарядах Сервер-тян объявит сама, когда наденет; здесь — про вещи в комнате
        if (g.kind === 'prop') { burst(['🎉', g.icon, '✨'], 7); say(`Ура! ${g.at.toLocaleString('ru-RU')} кормлений! Вы все вместе добыли мне: ${g.name} ${g.icon}`); }
      }
      goalsWas = reached;
      if (goalKey !== fed + '|' + mine) {
        goalKey = fed + '|' + mine;
        const ng = nextGoal(s);
        goalBox.replaceChildren(
          ng ? h('div', { class: 'goal-next' }, h('span', { class: 'gi' }, ng.icon), h('div', {},
            h('b', {}, `${ng.name}: на отметке ${ng.at.toLocaleString('ru-RU')}`),
            h('div', { class: 'bar' }, h('i', { style: { width: Math.min(100, fed / ng.at * 100) + '%', '--c': 'var(--peach)' } })),
            h('small', {}, `накормили ${fed.toLocaleString('ru-RU')} раз · осталось ${(ng.at - fed).toLocaleString('ru-RU')}`)))
            : h('div', { class: 'goal-next' }, h('span', { class: 'gi' }, '🏆'), h('div', {}, h('b', {}, 'Все общие цели взяты'), h('small', {}, 'Сервер-тян сыта на годы вперёд. Но кормить не бросайте.'))),
          h('div', { class: 'goal-done' }, GOALS.map(g => h('span', { class: 'goal-chip' + (fed >= g.at ? ' got' : ''), title: `${g.name}: ${g.at.toLocaleString('ru-RU')} кормлений` }, `${g.icon} ${g.at >= 1000 ? g.at / 1000 + ' тыс.' : g.at}`))),
          h('small', { class: 'muted' }, mine ? `Твой вклад: ${mine.toLocaleString('ru-RU')} ${plural(mine, ['кормление', 'кормления', 'кормлений'])}. Каждое считается.` : 'Твоего вклада пока нет. Кнопка «Покормить» — выше.'));
      }
      // гости из новых стран
      const ccs = new Set((s.countries || []).map(c => c[0]).filter(Boolean));
      if (prevCC) for (const cc of ccs) if (!prevCC.has(cc)) say(`Ого, к нам заглянули: ${flag(cc)} ${countryName(cc)}! Привет!`);
      prevCC = ccs;
      rack.style.setProperty('--s', clamp(1.6 - s.cpu / 60, 0.12, 1.6) + 's');

      const setBar = (k, v) => { v = clamp(v, 0, 100); bars[k].i.style.width = v + '%'; bars[k].n.textContent = Math.round(v) + '%'; };
      setBar('satiety', s.pet.satiety);
      setBar('love', s.pet.love);
      setBar('energy', 100 - s.cpu);
      setBar('mind', 100 - pct(s.mem.used, s.mem.total));
      setBar('room', 100 - pct(s.disk.used, s.disk.total));
      meta.age.textContent = fmtUptime(s.uptime, true);
      meta.home.textContent = (s.sys?.os || '—').replace(/ LTS.*$/, ' LTS');
      meta.online.textContent = s.online;
      meta.fed.textContent = (s.counters?.feeds ?? 0).toLocaleString('ru-RU') + ' раз';
      meta.weather.textContent = s.weather ? `${wi[0]} ${s.weather.city}, ${s.weather.temp > 0 ? '+' : ''}${Math.round(s.weather.temp)}°` : 'окно запотело';
      meta.from.textContent = [...ccs].slice(0, 6).map(flag).join(' ') || '🌍';
      meta.from.title = [...ccs].map(countryName).join(', ');

      // лента событий
      const evs = (s.events || []).slice(-8).reverse();
      feed.replaceChildren(...(evs.length ? evs.map(ev => {
        const who = ev.nick === live.nick ? 'Ты' : ev.nick;
        const li = h('li', { class: seenFeed.size && !seenFeed.has(ev.id) ? 'new' : '' }, h('time', {}, fmtTime(ev.t)), h('span', {}, (EV_TEXT[ev.type] || (n => n))(who, ev)));
        return li;
      }) : [h('li', { class: 'muted' }, 'Пока тихо. Будь первым, кто её покормит!')]));
      evs.forEach(ev => seenFeed.add(ev.id));

      drawSpark();
      if (prev !== mood || Date.now() - lastSay > 11000) say(pick(phrases(mood, s)), true);
    }

    function drawSpark() {
      const hist = live.history;
      const dpr = devicePixelRatio || 1, w = spark.clientWidth, hh = spark.clientHeight;
      if (!w) return;
      spark.width = w * dpr; spark.height = hh * dpr;
      const c = spark.getContext('2d');
      c.scale(dpr, dpr);
      const line = cssVar('--line'), fill = cssVar('--sakura');
      c.clearRect(0, 0, w, hh);
      if (hist.length < 2) return;
      const n = 90, step = w / (n - 1), off = n - hist.length;
      c.beginPath();
      hist.forEach((p, i) => { const x = (i + off) * step, y = hh - 3 - (p.cpu / 100) * (hh - 6); i ? c.lineTo(x, y) : c.moveTo(x, y); });
      c.lineTo(w, hh); c.lineTo(off * step, hh); c.closePath();
      c.fillStyle = fill; c.globalAlpha = 0.6; c.fill(); c.globalAlpha = 1;
      c.beginPath();
      hist.forEach((p, i) => { const x = (i + off) * step, y = hh - 3 - (p.cpu / 100) * (hh - 6); i ? c.lineTo(x, y) : c.moveTo(x, y); });
      c.strokeStyle = line; c.lineWidth = 2.5; c.lineJoin = 'round'; c.stroke();
    }

    const cool = {};
    function cooldown(btn, secs, label) {
      clearInterval(cool[label]);
      btn.disabled = true;
      let left = secs;
      const orig = btn.dataset.label || (btn.dataset.label = btn.textContent);
      const t = () => { btn.textContent = `${orig.split(' ')[0]} ${left} с`; if (--left < 0) { clearInterval(cool[label]); btn.disabled = false; btn.textContent = orig; } };
      t(); cool[label] = setInterval(t, 1000);
    }

    async function doAct(type) {
      const r = await action(type);
      const btn = type === 'feed' ? btnFeed : type === 'pet' ? btnPet : btnWake;
      if (r.status === 429) {
        sfx.error();
        say(type === 'feed' ? `Я ещё жую! Подожди ${r.retry} сек 😤` : type === 'wake' ? 'Меня уже будили! Дай поспать хоть минутку…' : 'Ну всё, всё, хватит гладить 😳');
        if (type !== 'pet') cooldown(btn, r.retry, type);
        return;
      }
      if (!r.ok) { sfx.error(); say([409, 507].includes(r.status) ? r.error : 'Связь с сервером барахлит… Кабель опять на полу?'); return; }
      if (type === 'feed') {
        sfx.munch(); burst(FOOD, 1, true); tempFace({ eyes: 'closed', mouth: 'open' }, 1300);
        unlock('feed'); tally('feed', 10, 'feed10');
        say(pick(['Ням! Вкусные байтики!', 'Спасибо! Это лучше, чем свежий кеш!', 'Ммм, со вкусом оптоволокна!', 'Ом-ном-ном! Сытость +6!']));
        cooldown(btnFeed, 8, 'feed');
      } else if (type === 'pet') {
        sfx.love(); burst(['💕', '💖', '✨', '🌸'], 4); tempFace({ eyes: 'happy', mouth: 'cat', blush: 'love' }, 1400);
        av.classList.remove('bounce'); void av.offsetWidth; av.classList.add('bounce');
        unlock('pet');
        say(pick(['Хе-хе, щекотно!', 'Ня~ ещё!', 'Мои вентиляторы смущённо закрутились…', 'Любовь +3! Это лучше любой оптимизации.']));
      } else if (type === 'wake') {
        sfx.pop(); tempFace({ eyes: 'open', mouth: 'o' }, 2000);
        unlock('wake');
        say('А? Что? Я не сплю! Я просто… закрыла глаза на пять минут.');
      }
    }

    rackBolt.addEventListener('click', () => {
      ding();
      rackBolt.classList.remove('jump'); void rackBolt.offsetWidth; rackBolt.classList.add('jump');
      tempFace({ eyes: 'happy', mouth: 'cat', blush: 'love' }, 1600);
      say(pick(['Это тот самый! Теперь у меня в стойке ничего не дребезжит!', 'Дзынь! Он на месте. И я на месте. Всё на месте!', 'Не лишний. Я всегда это знала. Ну, почти всегда.']));
    });
    // гирлянда и ёлка
    const syncNy = () => {
      const on = nySeason(), lit = hasGarland();
      nyString.hidden = !on; nyTree.hidden = !lit;
      nyString.className = 'ny-string ' + (lit ? 'fx-' + garlandFx() : 'dead');
      nyString.setAttribute('aria-label', lit ? 'Гирлянда. Переключить режим' : 'Гирлянда. Не горит');
    };
    const nextFx = () => {
      const i = GARLAND_FX.findIndex(f => f[0] === garlandFx()), next = GARLAND_FX[(i + 1) % GARLAND_FX.length];
      setGarlandFx(next[0]); ding();
      nyTree.classList.remove('jump'); void nyTree.offsetWidth; nyTree.classList.add('jump');
      burst(['✨', '❄️', '💡'], 4); tempFace({ eyes: 'happy', mouth: 'open', blush: 'love' }, 1500);
      say(`Режим «${next[1]}»! ${pick(['Красота. Я теперь самая нарядная стойка в дата-центре.', 'Соседние серверы завидуют. Молча, но я слышу по вентиляторам.', 'Мигает! И всё это на пяти вольтах, без единого запаха.'])}`);
    };
    nyTree.addEventListener('click', nextFx);
    nyString.addEventListener('click', () => {
      if (hasGarland()) return nextFx();
      tempFace({ eyes: 'tired', mouth: 'sad' }, 1800);
      say(pick(['Не горит. Сгорела ещё в прошлом году, висит для красоты. Точнее, для грусти.',
        'Гирлянда не горит… Говорят, зимой на Верстак заходит один дачник с целой катушкой ленты. Вдруг у него останется лишний кусочек?']));
    });
    syncNy();
    const offNy = [bus.on('seasonal', syncNy), bus.on('garland', syncNy), bus.on('season', syncNy),
      bus.on('shop', () => update(live.snap)),        // купили или переодели наряд с радиорынка
      bus.on('ny:midnight', () => { burst(['🎆', '✨', '🥂', '🎄'], 8); tempFace({ eyes: 'happy', mouth: 'open', blush: 'love' }, 3000); say('С Новым годом! Я не спала, я считала секунды. Все тридцать один миллион пятьсот тридцать шесть тысяч.'); })];
    const syncBolt = () => setTimeout(() => { rackBolt.hidden = !boltHome(); }, 0);
    const offQuest = bus.on('quest', syncBolt), offReset = bus.on('reset', syncBolt), offDoors = bus.on('doors', syncBolt);
    // sudo feed --vip из терминала
    const offVip = bus.on('pet:vip', () => {
      burst(['🎂', '🍰', '👑', '✨', '🎂'], 7); tempFace({ eyes: 'happy', mouth: 'open', blush: 'love' }, 2600);
      av.classList.remove('bounce'); void av.offsetWidth; av.classList.add('bounce');
      say('Королевский тортик?! Из-под root?! Ням-ням-ням! Ты лучший админ в этой стойке!');
    });
    // кормление и поглаживание по расписанию: сработал cron гостя (cron.js)
    const offCron = bus.on('pet:cron', type => {
      if (type === 'feed') {
        burst(FOOD, 1, true); tempFace({ eyes: 'closed', mouth: 'open' }, 1300);
        say(pick(['Ням! Обед по расписанию, как в санатории!', 'Кормушка сработала сама. Обожаю автоматизацию!', 'Байтики минута в минуту. Крон — мой любимый официант.']));
      } else {
        burst(['💕', '✨'], 3); tempFace({ eyes: 'happy', mouth: 'cat', blush: 'love' }, 1400);
        say(pick(['Плановое поглаживание принято. Ня~', 'Меня погладили по расписанию. Странно, но приятно!']));
      }
    });
    // файлы с рабочего стола (js/deskfiles.js): пока файл несут — смотрит на него, над комнатой — открывает рот, съела — делится
    // впечатлениями. Само кормление (action('feed')) делает deskfiles.js, чтобы оно работало и при закрытом окне.
    let sniff = '', sniffSaid = 0, chompT = 0;
    const offSniff = bus.on('pet:sniff', st => {
      if (st === sniff) return;
      if (st === 'look' || st === 'near') {
        const was = sniff;
        sniff = st;
        override = st === 'near' ? { eyes: 'happy', mouth: 'open', blush: 'love' } : { eyes: 'open', mouth: 'o' };
        clearTimeout(overrideT); clearTimeout(chompT); applyFace();
        av.classList.toggle('gape', st === 'near');
        if (!was) say(pick(['Это мне? 👀', 'Чем это пахнет? Байтиками?', 'Неси, неси!']));
        else if (st === 'near' && Date.now() - sniffSaid > 2500) { sniffSaid = Date.now(); say(pick(['Аааам!', 'Давай сюда!', 'Ням-ням-ням?'])); }
        return;
      }
      const missed = st === 'miss' && sniff;
      sniff = ''; av.classList.remove('gape');
      override = null; clearTimeout(overrideT); applyFace();
      if (missed) { tempFace({ eyes: 'tired', mouth: 'sad' }, 1400); say(pick(['Эх… А я уже рот открыла.', 'Мимо! Я тут, в комнате.'])); }
    });
    const filePhrase = f => {
      if (f.secret) return pick(['Там был пароль?! Я ничего не видела. Я всё съела. Его больше нет.', 'Секретики! Хрум. Теперь они в надёжном месте — во мне.']);
      if (f.kind === 'dir') return f.home ? 'Новая папка (2)! В такой когда-то жила вся ЖелезоOS. Съела с уважением.'
        : pick(['Папка! Хрустит снаружи, пустая внутри. Как вафля.', 'Ням! Пустые папки — диетическая еда: одна обёртка.', 'Новая папка… На вкус как картонка от материнской платы. Но спасибо!']);
      if (!f.len) return pick(['Пустой документ? Ноль байт, ноль калорий. Диетический файл!', 'Хрум! Пусто, но хрустит приятно.', 'Чистый лист… Это поэзия или ты просто не дописал?']);
      if (f.len > 1500) return `${f.len} ${plural(f.len, ['символ', 'символа', 'символов'])}?! Это что, курсовая? Наелась до следующего деплоя!`;
      return pick([`«${f.line}»… Ням! На вкус как свежий коммит.`, `Прочитала, пока жевала: «${f.line}». Сытно!`, `Ом-ном! «${f.line}» — вкуснее свежего кеша.`]);
    };
    const offFile = bus.on('pet:file', f => {
      sniff = ''; av.classList.remove('gape'); clearTimeout(chompT);
      if (!f.ok) {
        tempFace({ eyes: 'tired', mouth: 'flat' }, 1600);
        say(f.why === 'busy' ? `Я ещё жую! Подожди ${f.retry} сек, потом неси ещё 😤`
          : f.why === 'chew' ? 'Не всё сразу! Дай прожевать предыдущий.' : 'Связь с сервером барахлит… Пусть файл пока полежит на столе.');
        return;
      }
      // жуёт: рот открывается и закрывается, потом довольная
      let i = 0;
      const chew = () => {
        override = { eyes: 'closed', mouth: i % 2 ? 'cat' : 'open' };
        clearTimeout(overrideT); applyFace();
        if (++i < 6) chompT = setTimeout(chew, 140);
        else tempFace({ eyes: 'happy', mouth: 'smile', blush: 'love' }, 1600);
      };
      chew();
      burst(['✨', f.icon, '💫'], 3);
      say(filePhrase(f));
    });
    btnFeed.addEventListener('click', () => doAct('feed'));
    btnPet.addEventListener('click', () => doAct('pet'));
    btnWake.addEventListener('click', () => doAct('wake'));
    av.addEventListener('click', () => doAct('pet'));
    av.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); doAct('pet'); } });

    const offSnap = bus.on('snap', update);
    const offEv = bus.on('pet:event', ev => {
      if (ev.nick === live.nick) return;
      if (ev.type === 'feed') { burst(FOOD, 1, true); say(`${ev.nick} принёс мне покушать! Ням!`); }
      else if (ev.type === 'pet') { burst(['💕', '✨'], 3); say(`Ой, меня погладил ${ev.nick}!`); }
      else if (ev.type === 'wake') say(`${ev.nick} меня разбудил! Ну и ладно, всё равно не спалось.`);
      else if (ev.type === 'bsod') say(`${ev.nick} уронил систему в синий экран! Шучу, это была картинка. Наверное.`);
      else if (ev.type === 'guestbook') say(`${ev.nick} что-то написал в гостевой книге! Пойду почитаю.`);
      else if (ev.type === 'record') { burst(['🏆', '✨', '🎉'], 4); say(`${ev.nick} поставил рекорд в «${GAME_NAMES[ev.game] || ev.game}»! Вот это пальцы!`); }
      else if (ev.type === 'paint') say(`${ev.nick} нарисовал «${ev.title}»! Повешу в галерею!`);
      else if (ev.type === 'visit' && Math.random() < 0.6) say(`О, ${ev.nick} зашёл в гости! Привет-привет!`);
    });
    const offTheme = bus.on('settings', drawSpark);
    const ro = new ResizeObserver(drawSpark); ro.observe(spark);
    // новые программы (js/wow/): просят её что-нибудь сказать и ставят в комнату свои вещи.
    // onClose(fn) — убрать за собой, когда окно закроют
    const offSay = bus.on('pet:say', ({ text, face, ms = 2500 }) => { say(String(text)); if (face) tempFace(face, ms); });
    const closers = [];
    bus.emit('ui:pet-room', { room, av, say, burst, face: tempFace, onClose: fn => closers.push(fn) });
    update(live.snap);
    if (!live.snap) applyFace();
    return () => { offSay(); closers.forEach(fn => { try { fn(); } catch (e) { console.error(e); } }); offSnap(); offEv(); offTheme(); offQuest(); offReset(); offDoors(); offVip(); offCron(); offSniff(); offFile(); offNy.forEach(f => f()); ro.disconnect(); clearTimeout(overrideT); clearTimeout(chompT); Object.values(cool).forEach(clearInterval); };
  },
});
