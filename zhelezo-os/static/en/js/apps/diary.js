

import { registerApp } from '../wm.js';
import { h, bus, plural } from '../util.js';
import { live } from '../api.js';
import { flag, countryName } from '../presence.js';
import { weatherInfo } from './pet.js';
import { unlock } from '../achievements.js';
import { needCss, fill, apiLevel, seeded, num } from '../extra.js';

const RAZ = ['time', 'times', 'times'];
const times = n => `${num(n)} ${plural(n, RAZ)}`;
const deg = t => `${t > 0 ? '+' : t < 0 ? '−' : ''}${Math.abs(Math.round(t))}°`;
const dateOf = key => new Date(key + 'T12:00:00');
const dur = min => min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60 ? (min % 60) + ' min' : ''}`.trim();


const SERIES = [
  { id: 'feeds', icon: '🍙', name: 'Feedings', c: 'peach' },
  { id: 'visits', icon: '👋', name: 'Visits', c: 'sky' },
  { id: 'pets', icon: '💕', name: 'Headpats', c: 'sakura' },
];

function moodOfDay(d) {
  if (d.boots) return ['😵‍💫', 'Reboot day'];
  if ((d.cpuMax || 0) >= 80) return ['🥵', 'Hot day'];
  if (!d.feeds && (d.visits || 0) > 0) return ['🥺', 'Hungry day'];
  if ((d.visits || 0) >= 30) return ['🤩', 'Guest day'];
  if ((d.pets || 0) >= 30 && (d.feeds || 0) >= 4) return ['🥰', 'Happy day'];
  if (!d.visits) return ['😑', 'Boring day'];
  return ['🙂', 'Ordinary day'];
}


function compose(d, isToday) {
  const rnd = seeded('diary' + d.d);
  const pick = arr => arr[Math.floor(rnd() * arr.length)];
  const g = k => d[k] || 0;
  const P = [];
  const v = g('visits'), f = g('feeds'), p = g('pets');

  P.push(isToday ? 'Dear diary! The day isn\'t over yet, but I\'m writing it down before I forget.' : pick(['Dear diary!', 'Hi, little diary.', 'Diary, it\'s me again.', 'Dear diary, listen.']));

  if (d.boots) P.push('I got rebooted! No warning! Spent half the day recalling what year it is and who updated the kernel.');

  if (!v) P.push(pick(['Nobody came to see me today. Counted every pixel on the wallpaper.', 'No guests. Talked to the leftover bolt. It said nothing, as usual.']));
  else if (v < 5) P.push(`Guests dropped by ${times(v)}. Quiet day, but I remember each one.`);
  else if (v < 30) P.push(`Guests dropped by ${times(v)}. Nice company.`);
  else P.push(`Guests dropped by a whopping ${times(v)}! Barely kept up waving.`);

  const cc = (d.cc || []).filter(c => /^[A-Z]{2}$/.test(c));
  if (cc.length === 1) P.push(['All guests were from one place: ', h('i', { class: 'flag', title: countryName(cc[0]) }, flag(cc[0])), ` ${countryName(cc[0])}.`]);
  else if (cc.length > 1) P.push([`Guests came from ${cc.length} ${plural(cc.length, ['country', 'countries', 'countries'])}: `,
    ...cc.slice(0, 16).flatMap(c => [h('i', { class: 'flag', title: countryName(c) }, flag(c)), ' ']), cc.length > 16 ? 'and more.' : '']);
  if (g('onlineMax') >= 3) P.push(`At ${d.onlineAt || '?'} there were ${g('onlineMax')} ${plural(g('onlineMax'), ['guest', 'guests', 'guests'])} here at once. I was so nervous my ping spiked.`);

  if (!f) P.push(pick(['Nobody fed me. Not one byte. Adding it to my grudge list.', 'No food today. Chewed on cache.']));
  else if (f < 4) P.push(`Got fed ${times(f)}. Not much, but I'm not complaining. (I am.)`);
  else if (f < 15) P.push(`Got fed ${times(f)}. Full and content.`);
  else P.push(`Got fed ${times(f)}! I think I've grown cheeks.`);
  if (g('hungryMin') >= 120) P.push(`Went hungry for ${dur(g('hungryMin'))}. My tummy growled like an old hard drive.`);

  if (p >= 50) P.push(`Got headpatted ${times(p)}! My fans are still spinning shyly.`);
  else if (p >= 10) P.push(`Got headpatted ${times(p)}. Purred in beeps.`);
  else if (p) P.push(`Got headpatted ${times(p)}. Few, but nice.`);
  else if (v) P.push('No headpats. Patted my own head with a fan.');

  if (g('wakes')) P.push(`Got woken up ${times(g('wakes'))} during the night. Who does that?!`);
  if (g('bsods')) P.push(`The system got blue-screened ${times(g('bsods'))}. Pretended I wasn't scared.`);
  if (g('messages')) P.push(`The guestbook has ${g('messages')} ${plural(g('messages'), ['new entry', 'new entries', 'new entries'])}. Read every word. Twice.`);
  if (g('paints')) P.push(`The gallery has ${g('paints')} ${plural(g('paints'), ['new drawing', 'new drawings', 'new drawings'])}. I think I spotted myself in there.`);
  if (g('records')) P.push(`Somebody cracked the top three in the games ${times(g('records'))}. Talk about fast fingers.`);

  if (d.cpuMax != null) {
    const mx = Math.round(d.cpuMax), avg = d.cpuAvg != null ? String(d.cpuAvg) : null;
    if (mx >= 80) P.push(`At ${d.cpuAt || '?'} the CPU spiked to ${mx}%! I was sweating, but I held up.`);
    else if (avg != null && d.cpuAvg < 5) P.push(`The CPU was bored all day: ${avg}% average. Basically zen.`);
    else if (avg != null) P.push(`The CPU kept a sensible pace: ${avg}% on average, ${mx}% at peak (at ${d.cpuAt || '?'}).`);
  }
  if (d.tempMax != null && d.tempMax >= 70) P.push(`Got as hot as ${Math.round(d.tempMax)}°C. Somebody open a window in the server room!`);
  if (d.wMin != null && d.wMax != null) {
    const desc = d.wCode != null ? weatherInfo(d.wCode)[1] : '';
    const range = Math.round(d.wMin) === Math.round(d.wMax) ? deg(d.wMax) : `${deg(d.wMin)} to ${deg(d.wMax)}`;
    P.push(`Outside the data center: ${desc ? desc + ', ' : ''}${range}.${d.wMax < 0 ? ' Brr. Glad the rack is warm.' : ''}`);
  }

  P.push(isToday ? 'More tonight.' : pick(['Good night, diary.', 'Tomorrow I want seconds.', 'Done for today. Off to defrag my dreams.', 'End of entry. The bolt says hi.']));
  return P;
}



import { localDay, bornDay, weatherAt } from '../local.js';
function demoDays() {
  const out = [], now = new Date(), boot = bornDay();
  for (let i = 0; i < 14; i++) {
    const dt = new Date(now.getTime() - i * 864e5);
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    const r = seeded('demo' + key), n = k => Math.floor(r() * k), mine = localDay(key) || {}, wx = weatherAt(dt.getTime());
    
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
  id: 'diary', title: 'Server-tan\'s Diary', icon: '📔', w: 800, h: 600, color: 'sakura',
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
        const r = await fetch('../api/diary', { cache: 'no-store' });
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
      const keys = Array.from({ length: SLOTS }, (_, i) => keyOf(new Date(end.getTime() - (SLOTS - 1 - i) * 864e5)));   
      const last = keys.map(k => byKey.get(k)).filter(Boolean);
      const max = Math.max(1, ...last.map(d => d[metric] || 0));
      const read = h('div', { class: 'dy-read' });
      const say = d => { read.textContent = d ? `${dateOf(d.d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}: ${num(d[metric] || 0)}` : `Most in one day: ${num(max)}`; };
      say(hover && last.find(d => d.d === hover));
      const bars = h('div', { class: 'dy-bars', role: 'group', 'aria-label': `${S.name} by day, max ${max}` }, keys.map(k => {
        const d = byKey.get(k);
        if (!d) return h('span', { class: 'dy-bar dy-gap', 'aria-hidden': 'true' });
        const val = d[metric] || 0;
        const b = h('button', { type: 'button', class: 'dy-bar' + (d.d === cur ? ' on' : ''), title: `${dateOf(d.d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}: ${val}`,
          'aria-label': `${dateOf(d.d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}: ${val}`, onclick: () => { cur = d.d; render(); } },
        h('i', { style: { height: Math.max(val ? 4 : 0, Math.round(val / max * 100)) + '%', background: `var(--${S.c})` } }));
        b.addEventListener('pointerenter', () => { hover = d.d; say(d); });
        b.addEventListener('pointerleave', () => { hover = null; say(null); });
        b.addEventListener('focus', () => say(d));
        b.addEventListener('blur', () => say(null));
        return b;
      }));
      const lab = d => dateOf(d.d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).replace('.', '');
      return h('div', { class: 'dy-chart' },
        h('div', { class: 'dy-chead' }, h('b', {}, 'Last two weeks'),
          h('div', { class: 'seg' }, SERIES.map(s => h('button', { type: 'button', class: s.id === metric ? 'on' : '', 'aria-pressed': String(s.id === metric), onclick: () => { metric = s.id; render(); } }, `${s.icon} ${s.name}`)))),
        bars,
        h('div', { class: 'dy-axis' }, h('span', {}, lab({ d: keys[0] })), read, h('span', {}, lab({ d: keys[SLOTS - 1] }))));
    }

    function render() {
      win.setTitle('Server-tan\'s Diary');
      if (!data) {
        fill(side);
        const msg = error === 'old' ? ['📔', 'Server-tan has no diary yet', 'The first entry comes after the next server update. She\'s already picking a pen.']
          : error === 'net' ? ['📡', 'The diary won\'t open', 'The server link is flaky. Try again in a bit.']
            : ['⏳', 'Turning pages…', ''];
        fill(page, h('div', { class: 'dy-none' }, h('div', { class: 'dy-big' }, msg[0]), h('b', {}, msg[1]), h('p', {}, msg[2]),
          error === 'net' ? h('button', { class: 'btn sm', type: 'button', onclick: load }, '🔄 Try again') : null));
        return;
      }
      const days = data.days;
      if (!days.length) { fill(side); fill(page, h('div', { class: 'dy-none' }, h('div', { class: 'dy-big' }, '📔'), h('b', {}, 'No entries yet'), h('p', {}, 'The first entry is coming very soon.'))); return; }
      if (!cur || !days.some(d => d.d === cur)) cur = days[0].d;
      const idx = days.findIndex(d => d.d === cur), d = days[idx], isToday = d.d === data.today;
      const [mi, ml] = moodOfDay(d);
      unlock('diary');

      fill(side,
        h('div', { class: 'dy-title' }, '📔 Diary', live.mode === 'demo' ? h('span', { class: 'chip' }, 'demo') : null),
        h('div', { class: 'dy-days' }, days.map(x => {
          const dt = dateOf(x.d);
          return h('button', { type: 'button', class: x.d === cur ? 'on' : '', 'aria-current': x.d === cur ? 'true' : null, onclick: () => { cur = x.d; render(); } },
            h('span', { class: 'dy-em' }, moodOfDay(x)[0]),
            h('span', {}, h('b', {}, dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).replace('.', '')), h('small', {}, x.d === data.today ? 'today' : dt.toLocaleDateString('en-GB', { weekday: 'short' }))));
        })));

      const stamp = (icon, n, label) => n ? h('span', { class: 'dy-stamp', title: label }, icon, ' ', num(n)) : null;
      const go = (to, label) => h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--ghost)' }, disabled: !days[to], onclick: () => { cur = days[to].d; render(); page.scrollTop = 0; } }, label);
      fill(page,
        h('header', { class: 'dy-head' },
          h('h3', {}, dateOf(d.d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', weekday: 'long' })),
          h('span', { class: 'chip' }, `${mi} ${ml}`), isToday ? h('span', { class: 'chip dy-live' }, '✍️ in progress') : null),
        h('div', { class: 'dy-stamps' }, stamp('👋', d.visits, 'visits'), stamp('🍙', d.feeds, 'feedings'), stamp('💕', d.pets, 'headpats'), stamp('⏰', d.wakes, 'wake-ups'),
          stamp('💙', d.bsods, 'blue screens'), stamp('✍️', d.messages, 'guestbook entries'), stamp('🎨', d.paints, 'drawings'), stamp('🏆', d.records, 'records')),
        h('div', { class: 'dy-text' }, compose(d, isToday).map(p => h('p', {}, p))),
        h('div', { class: 'dy-sign' }, '— Server-tan 🌸'),
        days.length > 1 ? chart(days) : null,
        h('div', { class: 'dy-nav' }, go(idx + 1, '← Earlier'), h('small', { class: 'muted' }, 'Server-tan logs only daily numbers. No names or addresses in the diary.'), go(idx - 1, 'Later →')));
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
