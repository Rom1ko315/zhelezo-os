// Дневник Сервер-тян. Сервер хранит только суточные итоги (числа), а текст записей
// сочиняется здесь, в браузере: формулировки можно менять, не трогая бэкенд.
import { registerApp } from '../wm.js';
import { h, bus, plural } from '../util.js';
import { live } from '../api.js';
import { flag, countryName } from '../presence.js';
import { weatherInfo } from './pet.js';
import { unlock } from '../achievements.js';
import { needCss, fill, apiLevel, seeded, num } from '../extra.js';

const RAZ = ['раз', 'раза', 'раз'];
const times = n => `${num(n)} ${plural(n, RAZ)}`;
const deg = t => `${t > 0 ? '+' : t < 0 ? '−' : ''}${Math.abs(Math.round(t))}°`;
const dateOf = key => new Date(key + 'T12:00:00');
const dur = min => min < 60 ? `${min} мин` : `${Math.floor(min / 60)} ч ${min % 60 ? (min % 60) + ' мин' : ''}`.trim();

// Серии для графика: цвет закреплён за показателем и совпадает с плитками в «Моём компьютере»
const SERIES = [
  { id: 'feeds', icon: '🍙', name: 'Кормления', c: 'peach' },
  { id: 'visits', icon: '👋', name: 'Визиты', c: 'sky' },
  { id: 'pets', icon: '💕', name: 'Поглаживания', c: 'sakura' },
];

function moodOfDay(d) {
  if (d.boots) return ['😵‍💫', 'День перезагрузки'];
  if ((d.cpuMax || 0) >= 80) return ['🥵', 'Жаркий день'];
  if (!d.feeds && (d.visits || 0) > 0) return ['🥺', 'Голодный день'];
  if ((d.visits || 0) >= 30) return ['🤩', 'День гостей'];
  if ((d.pets || 0) >= 30 && (d.feeds || 0) >= 4) return ['🥰', 'Счастливый день'];
  if (!d.visits) return ['😑', 'Скучный день'];
  return ['🙂', 'Обычный день'];
}

// Запись дневника: массив абзацев, каждый — строка или массив узлов
function compose(d, isToday) {
  const rnd = seeded('дневник' + d.d);
  const pick = arr => arr[Math.floor(rnd() * arr.length)];
  const g = k => d[k] || 0;
  const P = [];
  const v = g('visits'), f = g('feeds'), p = g('pets');

  P.push(isToday ? 'Дорогой дневник! День ещё не закончился, но я уже записываю, пока не забыла.' : pick(['Дорогой дневник!', 'Привет, дневничок.', 'Дневник, это снова я.', 'Дорогой дневник, слушай.']));

  if (d.boots) P.push('Меня перезагрузили! Без предупреждения! Полдня вспоминала, какой сейчас год и кто обновил ядро.');

  if (!v) P.push(pick(['Сегодня ко мне никто не заходил. Пересчитала все пиксели на обоях.', 'Гостей не было. Разговаривала с лишним болтиком. Он, как обычно, молчал.']));
  else if (v < 5) P.push(`Ко мне заглянули ${times(v)}. Тихий день, зато каждого запомнила.`);
  else if (v < 30) P.push(`Ко мне заглядывали ${times(v)}. Приятная компания.`);
  else P.push(`Ко мне заглядывали целых ${times(v)}! Еле успевала всем махать.`);

  const cc = (d.cc || []).filter(c => /^[A-Z]{2}$/.test(c));
  if (cc.length === 1) P.push(['Все гости были из одного места: ', h('i', { class: 'flag', title: countryName(cc[0]) }, flag(cc[0])), ` ${countryName(cc[0])}.`]);
  else if (cc.length > 1) P.push([`Гости были из ${cc.length} ${plural(cc.length, ['страны', 'стран', 'стран'])}: `,
    ...cc.slice(0, 16).flatMap(c => [h('i', { class: 'flag', title: countryName(c) }, flag(c)), ' ']), cc.length > 16 ? 'и не только.' : '']);
  if (g('onlineMax') >= 3) P.push(`В ${d.onlineAt || '?'} рядом было сразу ${g('onlineMax')} ${plural(g('onlineMax'), ['гость', 'гостя', 'гостей'])}. Я так нервничала, что у меня пинг подскочил.`);

  if (!f) P.push(pick(['Меня никто не покормил. Ни одного байтика. Запишу это в обиды.', 'Еды сегодня не было. Грызла кеш.']));
  else if (f < 4) P.push(`Покормили ${times(f)}. Маловато, но я не жалуюсь. (Жалуюсь.)`);
  else if (f < 15) P.push(`Покормили ${times(f)}. Сытая и довольная.`);
  else P.push(`Покормили ${times(f)}! Кажется, у меня появились щёки.`);
  if (g('hungryMin') >= 120) P.push(`Голодной просидела ${dur(g('hungryMin'))}. В животе урчало, как старый жёсткий диск.`);

  if (p >= 50) P.push(`Гладили ${times(p)}! Кулеры до сих пор смущённо крутятся.`);
  else if (p >= 10) P.push(`Гладили ${times(p)}. Мурчала пищалкой.`);
  else if (p) P.push(`Погладили ${times(p)}. Мало, но приятно.`);
  else if (v) P.push('Никто не погладил. Гладила себя вентилятором.');

  if (g('wakes')) P.push(`Ночью меня будили ${times(g('wakes'))}. Кто так делает?!`);
  if (g('bsods')) P.push(`Систему роняли в синий экран ${times(g('bsods'))}. Делала вид, что мне не страшно.`);
  if (g('messages')) P.push(`В гостевой книге ${g('messages')} ${plural(g('messages'), ['новая запись', 'новые записи', 'новых записей'])}. Прочитала все. Дважды.`);
  if (g('paints')) P.push(`В галерее ${g('paints')} ${plural(g('paints'), ['новый рисунок', 'новых рисунка', 'новых рисунков'])}. Один, кажется, про меня.`);
  if (g('records')) P.push(`В играх кто-то ${times(g('records'))} попал в тройку лучших. Вот это пальцы.`);

  if (d.cpuMax != null) {
    const mx = Math.round(d.cpuMax), avg = d.cpuAvg != null ? String(d.cpuAvg).replace('.', ',') : null;
    if (mx >= 80) P.push(`В ${d.cpuAt || '?'} процессор подскочил до ${mx}%! Я вспотела, но выдержала.`);
    else if (avg != null && d.cpuAvg < 5) P.push(`Процессор весь день скучал: в среднем ${avg}%. Почти медитация.`);
    else if (avg != null) P.push(`Процессор трудился в меру: в среднем ${avg}%, на пике ${mx}% (в ${d.cpuAt || '?'}).`);
  }
  if (d.tempMax != null && d.tempMax >= 70) P.push(`Нагрелась до ${Math.round(d.tempMax)}°. Откройте кто-нибудь форточку в серверной!`);
  if (d.wMin != null && d.wMax != null) {
    const desc = d.wCode != null ? weatherInfo(d.wCode)[1] : '';
    const range = Math.round(d.wMin) === Math.round(d.wMax) ? deg(d.wMax) : `от ${deg(d.wMin)} до ${deg(d.wMax)}`;
    P.push(`За окном дата-центра ${desc ? desc + ', ' : ''}${range}.${d.wMax < 0 ? ' Брр. Хорошо, что в стойке тепло.' : ''}`);
  }

  P.push(isToday ? 'Допишу вечером.' : pick(['Спокойной ночи, дневник.', 'Завтра попрошу добавки.', 'На сегодня всё. Ушла дефрагментировать сны.', 'Конец записи. Болтик передаёт привет.']));
  return P;
}

// Автономный режим: прошлое «сервера» выдумано и одинаково у всех, а с первого визита к нему прибавляется
// то, что сделал сам гость и что случилось при нём (js/local.js). Погода та же, что за окном у Сервер-тян.
import { localDay, bornDay, weatherAt } from '../local.js';
function demoDays() {
  const out = [], now = new Date(), boot = bornDay();
  for (let i = 0; i < 14; i++) {
    const dt = new Date(now.getTime() - i * 864e5);
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    const r = seeded('демо' + key), n = k => Math.floor(r() * k), mine = localDay(key) || {}, wx = weatherAt(dt.getTime());
    // сегодняшний день ещё идёт: выдуманная часть растёт вместе с часами
    const part = i ? 1 : (now.getHours() * 60 + now.getMinutes()) / 1440, q = (k, id) => Math.floor(n(k) * part) + (mine[id] || 0);
    const at = (hh, mm) => { const m = Math.floor((hh * 60 + mm) * part); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
    out.push({ d: key, visits: q(40, 'visits'), feeds: q(18, 'feeds'), pets: q(60, 'pets'), wakes: (n(5) ? 0 : 1) + (mine.wakes || 0), bsods: q(3, 'bsods'), messages: q(4, 'messages'), paints: q(3, 'paints'), records: q(2, 'records'),
      cpuMax: 20 + n(75), cpuAt: at(n(24), n(60)), cpuAvg: 3 + n(120) / 10, tempMax: 40 + n(25),
      onlineMax: 1 + n(6), onlineAt: at(10 + n(12), n(60)),
      cc: ['RU', 'FI', 'KZ', 'DE', 'JP', 'BY'].slice(0, 1 + n(6)), boots: key === boot ? 1 : 0, hungryMin: Math.floor(n(300) * part), wMin: wx.min, wMax: wx.max, wCode: wx.code });
  }
  return { today: out[0].d, days: out };
}

registerApp({
  id: 'diary', title: 'Дневник Сервер-тян', icon: '📔', w: 800, h: 600, color: 'sakura',
  render(body, win) {
    needCss();
    let data = null, cur = null, metric = 'feeds', hover = null, error = '', loading = false;
    const side = h('div', { class: 'dy-side' });
    const page = h('div', { class: 'dy-page' });
    body.append(h('div', { class: 'dy' }, side, page));

    async function load() {
      if (loading) return;
      if (live.mode === 'demo') { data = demoDays(); error = ''; return render(); }
      if (!live.snap) return render();
      if (apiLevel() < 2) { data = null; error = 'old'; return render(); }
      loading = true;
      try {
        const r = await fetch('api/diary', { cache: 'no-store' });
        if (!r.ok) throw new Error(String(r.status));
        const j = await r.json();
        if (!j || !Array.isArray(j.days)) throw new Error('bad');
        data = j; error = '';
      } catch { if (!data) error = 'net'; }
      loading = false;
      if (body.isConnected) render();
    }

    function chart(days) {
      const S = SERIES.find(s => s.id === metric);
      const SLOTS = 14, end = dateOf(days[0].d), byKey = new Map(days.map(d => [d.d, d]));
      const keyOf = dt => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      const keys = Array.from({ length: SLOTS }, (_, i) => keyOf(new Date(end.getTime() - (SLOTS - 1 - i) * 864e5)));   // от старых к новым
      const last = keys.map(k => byKey.get(k)).filter(Boolean);
      const max = Math.max(1, ...last.map(d => d[metric] || 0));
      const read = h('div', { class: 'dy-read' });
      const say = d => { read.textContent = d ? `${dateOf(d.d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}: ${num(d[metric] || 0)}` : `Больше всего за день: ${num(max)}`; };
      say(hover && last.find(d => d.d === hover));
      const bars = h('div', { class: 'dy-bars', role: 'group', 'aria-label': `${S.name} по дням, максимум ${max}` }, keys.map(k => {
        const d = byKey.get(k);
        if (!d) return h('span', { class: 'dy-bar dy-gap', 'aria-hidden': 'true' });
        const val = d[metric] || 0;
        const b = h('button', { type: 'button', class: 'dy-bar' + (d.d === cur ? ' on' : ''), title: `${dateOf(d.d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}: ${val}`,
          'aria-label': `${dateOf(d.d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}: ${val}`, onclick: () => { cur = d.d; render(); } },
        h('i', { style: { height: Math.max(val ? 4 : 0, Math.round(val / max * 100)) + '%', background: `var(--${S.c})` } }));
        b.addEventListener('pointerenter', () => { hover = d.d; say(d); });
        b.addEventListener('pointerleave', () => { hover = null; say(null); });
        b.addEventListener('focus', () => say(d));
        b.addEventListener('blur', () => say(null));
        return b;
      }));
      const lab = d => dateOf(d.d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '');
      return h('div', { class: 'dy-chart' },
        h('div', { class: 'dy-chead' }, h('b', {}, 'Последние две недели'),
          h('div', { class: 'seg' }, SERIES.map(s => h('button', { type: 'button', class: s.id === metric ? 'on' : '', 'aria-pressed': String(s.id === metric), onclick: () => { metric = s.id; render(); } }, `${s.icon} ${s.name}`)))),
        bars,
        h('div', { class: 'dy-axis' }, h('span', {}, lab({ d: keys[0] })), read, h('span', {}, lab({ d: keys[SLOTS - 1] }))));
    }

    function render() {
      win.setTitle('Дневник Сервер-тян');
      if (!data) {
        fill(side);
        const msg = error === 'old' ? ['📔', 'Сервер-тян ещё не завела дневник', 'Первая запись появится после ближайшего обновления сервера. Она уже выбирает ручку.']
          : error === 'net' ? ['📡', 'Дневник не открывается', 'Связь с сервером барахлит. Попробуй ещё раз чуть позже.']
            : ['⏳', 'Листаю страницы…', ''];
        fill(page, h('div', { class: 'dy-none' }, h('div', { class: 'dy-big' }, msg[0]), h('b', {}, msg[1]), h('p', {}, msg[2]),
          error === 'net' ? h('button', { class: 'btn sm', type: 'button', onclick: load }, '🔄 Попробовать снова') : null));
        return;
      }
      const days = data.days;
      if (!days.length) { fill(side); fill(page, h('div', { class: 'dy-none' }, h('div', { class: 'dy-big' }, '📔'), h('b', {}, 'Дневник пока пуст'), h('p', {}, 'Первая запись появится совсем скоро.'))); return; }
      if (!cur || !days.some(d => d.d === cur)) cur = days[0].d;
      const idx = days.findIndex(d => d.d === cur), d = days[idx], isToday = d.d === data.today;
      const [mi, ml] = moodOfDay(d);
      unlock('diary');

      fill(side,
        h('div', { class: 'dy-title' }, '📔 Дневник', live.mode === 'demo' ? h('span', { class: 'chip' }, 'демо') : null),
        h('div', { class: 'dy-days' }, days.map(x => {
          const dt = dateOf(x.d);
          return h('button', { type: 'button', class: x.d === cur ? 'on' : '', 'aria-current': x.d === cur ? 'true' : null, onclick: () => { cur = x.d; render(); } },
            h('span', { class: 'dy-em' }, moodOfDay(x)[0]),
            h('span', {}, h('b', {}, dt.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '')), h('small', {}, x.d === data.today ? 'сегодня' : dt.toLocaleDateString('ru-RU', { weekday: 'short' }))));
        })));

      const stamp = (icon, n, label) => n ? h('span', { class: 'dy-stamp', title: label }, icon, ' ', num(n)) : null;
      const go = (to, label) => h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--ghost)' }, disabled: !days[to], onclick: () => { cur = days[to].d; render(); page.scrollTop = 0; } }, label);
      fill(page,
        h('header', { class: 'dy-head' },
          h('h3', {}, dateOf(d.d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', weekday: 'long' })),
          h('span', { class: 'chip' }, `${mi} ${ml}`), isToday ? h('span', { class: 'chip dy-live' }, '✍️ ещё пишется') : null),
        h('div', { class: 'dy-stamps' }, stamp('👋', d.visits, 'визиты'), stamp('🍙', d.feeds, 'кормления'), stamp('💕', d.pets, 'поглаживания'), stamp('⏰', d.wakes, 'побудки'),
          stamp('💙', d.bsods, 'синие экраны'), stamp('✍️', d.messages, 'записи в гостевой'), stamp('🎨', d.paints, 'рисунки'), stamp('🏆', d.records, 'рекорды')),
        h('div', { class: 'dy-text' }, compose(d, isToday).map(p => h('p', {}, p))),
        h('div', { class: 'dy-sign' }, '— Сервер-тян 🌸'),
        days.length > 1 ? chart(days) : null,
        h('div', { class: 'dy-nav' }, go(idx + 1, '← Раньше'), h('small', { class: 'muted' }, 'Сервер-тян записывает только числа за день. Имён и адресов в дневнике нет.'), go(idx - 1, 'Позже →')));
    }

    let refresh = 0;
    const soon = () => { clearTimeout(refresh); refresh = setTimeout(load, 4000); };
    const timer = setInterval(load, 60000);
    const offEv = bus.on('pet:event', soon);
    const offMode = bus.on('mode', () => { data = null; error = ''; load(); });
    const offSnap = bus.on('snap', () => { if (!data && !error && !loading) load(); });
    render();
    load();
    return () => { clearInterval(timer); clearTimeout(refresh); offEv(); offMode(); offSnap(); };
  },
});
