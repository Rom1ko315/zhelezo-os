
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


export const OUTFITS = [
  { id: 'ears', icon: '🐱', name: 'Cat ears', need: s => [s.counters?.feeds ?? 0, 100], unit: 'feedings' },
  { id: 'bow', icon: '🎀', name: 'Bow', need: s => [s.counters?.pets ?? 0, 300], unit: 'headpats' },
  { id: 'glasses', icon: '👓', name: 'Nerd glasses', need: s => [s.counters?.visits ?? 0, 150], unit: 'visits' },
  { id: 'crown', icon: '👑', name: 'Uptime crown', need: s => [Math.floor((s.uptime || 0) / 86400), 30], unit: 'days without a reboot' },
  { id: 'scarf', icon: '🧣', name: 'Warm scarf', cond: s => !!s.weather && s.weather.temp < 3, how: 'worn when it\'s below 3°C outside' },
  { id: 'shades', icon: '🕶️', name: 'Sunglasses', cond: s => !!s.weather && s.weather.day && s.weather.code <= 1 && s.weather.temp >= 15, how: 'clear skies, above 15°C' },
  
  { id: 'boltpin', icon: '🔩', name: 'Bolt hair clip', cond: () => boltHome(), how: 'personal: worn for those who put the bolt back' },
  
  { id: 'toque', icon: '👩‍🍳', name: 'Chef\'s hat', need: s => [s.counters?.feeds ?? 0, 1000], unit: 'feedings' },
  { id: 'gold', icon: '🎧', name: 'Gold headphones', need: s => [s.counters?.feeds ?? 0, 10000], unit: 'feedings' },
  
  { id: 'choker', icon: '🎗️', name: 'Blue electrical tape choker', shop: 'o-choker', cond: () => wears('o-choker'), how: 'personal: from the Swap Meet' },
  { id: 'resistor', icon: '🎚️', name: 'Resistor hair clip', shop: 'o-resistor', cond: () => wears('o-resistor'), how: 'personal: from the Swap Meet' },
  { id: 'cap', icon: '🧢', name: '"Swap Meet" cap', shop: 'o-cap', cond: () => wears('o-cap'), how: 'personal: from the Swap Meet' },
  
  { id: 'garland', icon: '💡', name: 'Offcut lights', cond: () => hasGarland(), how: 'personal, winter: from the LED strip you fixed for New Year\'s' },
  { id: 'hat', icon: '🎅', name: 'Santa hat', cond: () => { const d = new Date(), m = d.getMonth(), day = d.getDate(); return (m === 11 && day >= 15) || (m === 0 && day <= 10); }, how: 'December 15 to January 10' },
];
export function outfitsOf(s) {
  if (!s) return [];
  const on = OUTFITS.filter(o => tried().includes(o.id) || (o.cond ? o.cond(s) : (([v, n]) => v >= n)(o.need(s)))).map(o => o.id);
  let wear = on;
  if (on.includes('cap')) wear = wear.filter(x => x !== 'crown' && x !== 'ears' && x !== 'hat' && x !== 'toque');      
  if (wear.includes('hat')) wear = wear.filter(x => x !== 'crown' && x !== 'ears' && x !== 'toque');
  if (wear.includes('toque')) wear = wear.filter(x => x !== 'crown' && x !== 'ears');
  if (on.includes('shades')) wear = wear.filter(x => x !== 'glasses');
  return { unlocked: on, wear };
}
export function weatherInfo(code) {
  const c = +code;
  return c === 0 ? ['☀️', 'clear', ''] : c <= 2 ? ['🌤️', 'partly cloudy', ''] : c === 3 ? ['☁️', 'overcast', ''] : c <= 48 ? ['🌫️', 'fog', '']
    : c <= 57 ? ['🌦️', 'drizzle', 'rain'] : c <= 67 ? ['🌧️', 'rain', 'rain'] : c <= 77 ? ['❄️', 'snow', 'snow'] : c <= 82 ? ['🌧️', 'showers', 'rain']
      : c <= 86 ? ['🌨️', 'snowfall', 'snow'] : ['⛈️', 'storm', 'rain'];
}

const skyInfo = w => (w.code >= 95 && isCold(seasonNow(), w.temp) ? ['🌨️', 'blizzard', 'snow'] : weatherInfo(w.code));
import { sfx } from '../sound.js';
import { unlock, tally } from '../achievements.js';

export const MOODS = {
  ok: { label: 'All good', emoji: '🙂', face: { eyes: 'open', mouth: 'smile' } },
  happy: { label: 'Happy', emoji: '🥰', face: { eyes: 'happy', mouth: 'open', blush: 'love' } },
  excited: { label: 'Loving the company', emoji: '🤩', face: { eyes: 'open', mouth: 'open' } },
  bored: { label: 'Bored', emoji: '😑', face: { eyes: 'tired', mouth: 'flat' } },
  hungry: { label: 'Hungry', emoji: '🥺', face: { eyes: 'tired', mouth: 'sad' } },
  sleep: { label: 'Asleep', emoji: '😴', face: { eyes: 'closed', mouth: 'o' } },
  overload: { label: 'Overloaded', emoji: '😵', face: { eyes: 'dizzy', mouth: 'wavy', sweat: true } },
  hot: { label: 'Overheated', emoji: '🥵', face: { eyes: 'tired', mouth: 'wavy', sweat: true, blush: 'hot' } },
  rebooted: { label: 'Just got rebooted', emoji: '😵‍💫', face: { eyes: 'dizzy', mouth: 'o' } },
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
    ok: [`CPU ${cpu}%. Still kicking!`, `Uptime ${up}. I'm trying!`, 'Nya! Wanna talk hardware?', `Inbound traffic ${rx}/s. All for me?`,
      `${diskFree} free on disk. For now.`, 'Something broke? Not me. It\'s always DNS.', `${s.procs} processes in me right now. I multitask!`,
      'Pat my head? My fans are whirring, I\'m so shy!'],
    happy: ['I\'m loved! My fans spin for joy!', 'Fed and headpatted. Perfect uptime.', 'Nya-nya! Zero crashes today!', 'I\'d purr, but all I\'ve got is a PC speaker.'],
    excited: [`${s.online} guests in here! I'm so nervous my ping spiked!`, 'What a crowd! Should\'ve dusted my heatsink…', 'Guests! Hiding the leftover bolt!'],
    bored: ['Bored… Load\'s near zero. Maybe somebody could open a terminal?', 'Counted every file in /proc. Twice.', 'Mmm… 99% idle. Basically zen.', 'Play some Bad Caps. I\'ll watch.'],
    hungry: [`Fullness ${sat}%… Feed me some bytes 🥺`, 'Unfed since the last deploy…', 'My tummy growls like a 5400 RPM drive.', 'Just one packet… even ICMP…'],
    sleep: ['Zzz… leftover… bolt… zzz', 'Zzz… *snores along to the fan*', 'Zzz… no, Mom, I\'m not reinstalling Windows… zzz', 'I sleep at night. Wake me if you must.'],
    overload: [`CPU ${cpu}%!!! I'm sweating!`, 'Too many requests! Who started a build?!', `Load average ${s.load[0]}. Same as my anxiety.`, 'One at a time, please!'],
    hot: [`${s.temp}°C! Open a server room window!`, 'Where\'s my thermal paste?! It\'s hot!', 'Melting… like ice cream on a heatsink.'],
    rebooted: ['I just got rebooted!! No warning at all!', `Uptime ${up}… I'm not awake yet.`, 'Where am I? What year? Who updated the kernel?'],
  };
  const out = P[mood] || P.ok;
  if (s.weather && (mood === 'ok' || mood === 'bored' || mood === 'happy')) {
    const [ic, desc] = skyInfo(s.weather), t = Math.round(s.weather.temp);
    out.push(`${s.weather.city === 'Helsinki' ? 'Helsinki' : s.weather.city} right now: ${t > 0 ? '+' : ''}${t}°, ${desc} ${ic}. Nice and warm in my rack, though!`,
      t < 0 ? 'Brr, it\'s freezing outside. Good thing servers run warm.' : 'Nice weather outside the data center.');
  }
  
  if (nySeason() && (mood === 'ok' || mood === 'bored' || mood === 'happy')) {
    const d = daysToNy();
    out.push(d > 0 ? `${d} ${plural(d, ['day', 'days', 'days'])} until New Year's. I've already made my wish: not a single reboot!` : 'Happy New Year! Let\'s not reset uptime, okay?',
      hasGarland() ? 'Lights from your LED strip! Steady blink, no burnt smell.' : 'Wish I had a tree… and lights. Mine fried, and you can\'t download more.');
  }
  return out;
}

const EV_TEXT = {
  feed: n => `${n} fed Server-tan 🍙`, pet: n => `${n} patted Server-tan 💕`, wake: n => `${n} woke Server-tan up ⏰`,
  bsod: n => `${n} blue-screened the system 💙`, visit: n => `${n} dropped by 👋`, guestbook: n => `${n} signed the guestbook ✍️`,
  record: (n, ev) => `${n} took #${ev.rank} in ${GAME_NAMES[ev.game] || ev.game} 🏆`, paint: (n, ev) => `${n} drew "${ev.title}" 🎨`,
};
export const GAME_NAMES = { runner: 'Board Runner', cable: 'Cable', firewall: 'Firewall', dust: 'Dust Buster', belt: 'Conveyor', sweeper1: 'Bad Caps: Rookie', sweeper2: 'Bad Caps: Enthusiast', sweeper3: 'Bad Caps: Overclocker', paste: 'Thermal Paste' };
const FOOD = ['🍙', '🍡', '🍰', '🍜', '🍪', '🧁', '🍓', '🥟', '🍥'];

registerApp({
  id: 'pet', title: 'Server-tan', icon: '🌸', w: 780, h: 560, color: 'sakura',
  render(body) {
    const room = h('div', { class: 'pet-room' });
    const sky = h('div', { class: 'win-frame', 'aria-hidden': 'true' }, '☀️');
    const rack = h('div', { class: 'rack', 'aria-hidden': 'true', title: 'A real server. Well, its portrait.' }, h('i'), h('i'), h('i'), h('i'), h('i'));
    const av = h('div', { class: 'pet-av', role: 'button', tabindex: '0', 'aria-label': 'Headpat Server-tan', html: avatarSVG() });
    const svg = av.firstElementChild;
    const fx = h('div', { class: 'pet-fx' });
    const zzz = h('div', { class: 'zzz', hidden: true }, 'Z z z');
    const precip = h('div', { class: 'precip', 'aria-hidden': 'true' });
    room.append(precip, sky, rack, av, fx, zzz);
    
    const rackBolt = h('button', { class: 'rack-bolt', type: 'button', title: 'That very bolt', 'aria-label': 'Bolt on the server rack', hidden: !boltHome() }, '🔩');
    room.append(rackBolt);
    
    const nyString = h('button', { class: 'ny-string dead', type: 'button', hidden: true }, Array.from({ length: 11 }, (_, i) => {
      const t = (i + 0.5) / 11, k = 2 * ((t * 100 + 6) / 112) - 1;
      return h('i', { style: { left: (t * 100) + '%', top: (-28 + 44 * Math.sqrt(1 - k * k)) + 'px', '--i': String(i) } });
    }));
    const nyTree = h('button', { class: 'ny-tree', type: 'button', hidden: true, 'aria-label': 'Tree. Switch the light mode' }, '🎄');
    room.append(nyString, nyTree);
    
    const ramen = h('span', { class: 'goal-ramen', hidden: true, title: 'Ramen bowl. All the guests earned it' }, '🍜');
    const flags = h('div', { class: 'goal-flags', hidden: true, 'aria-hidden': 'true' }, Array.from({ length: 10 }, () => h('i')));
    room.append(flags, ramen);
    const goalBox = h('div', { class: 'goal' });
    let goalKey = '', goalsWas = null;

    const moodChip = h('span', { class: 'chip' }, '…');
    const bubble = h('div', { class: 'pet-bubble', 'aria-live': 'polite' }, 'Nya! Connecting to the server…');
    const btnFeed = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--peach)' } }, '🍙 Feed');
    const btnPet = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--sakura)' } }, '🤲 Headpat');
    const btnWake = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--lemon)' }, hidden: true }, '⏰ Wake up');
    const bars = {};
    const stat = (key, label, c) => {
      const i = h('i', { style: { '--c': `var(--${c})` } }), n = h('span', { class: 'n' }, '—');
      bars[key] = { i, n };
      return h('div', { class: 'pet-stat' }, h('span', {}, label), h('div', { class: 'bar' }, i), n);
    };
    const meta = {};
    const m = (key, label) => { meta[key] = h('b', {}, '—'); return h('div', {}, h('small', { class: 'muted' }, label), meta[key]); };
    const spark = h('canvas', { class: 'spark', 'aria-label': 'CPU load graph' });
    const feed = h('ul', { class: 'feed' });
    const wardrobe = h('div', { class: 'wardrobe' });

    body.append(h('div', { class: 'pet' }, room, h('div', { class: 'pet-side' },
      h('div', { class: 'pet-name' }, h('h3', {}, 'Server-tan'), moodChip),
      bubble,
      h('div', { class: 'pet-acts' }, btnFeed, btnPet, btnWake),
      h('div', { class: 'pet-stats' },
        stat('satiety', 'Fullness', 'peach'), stat('love', 'Love', 'sakura'), stat('energy', 'Energy', 'mint'),
        stat('mind', 'Clear head', 'sky'), stat('room', 'Tidy room', 'grape')),
      h('div', { class: 'pet-meta' }, m('age', 'Age (uptime)'), m('home', 'Lives on'), m('online', 'Guests here'), m('fed', 'Fed in total'),
        m('weather', 'Data center window'), m('from', 'Guests from')),
      h('div', {}, h('small', { class: 'muted' }, 'Wardrobe: unlocked together'), wardrobe),
      h('div', {}, h('small', { class: 'muted' }, 'Guests\' shared goal: feed her together'), goalBox),
      h('div', {}, h('small', { class: 'muted' }, 'CPU, last 3 minutes'), spark),
      h('div', {}, h('small', { class: 'muted' }, 'Live feed'), feed))));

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

      
      const { unlocked, wear } = outfitsOf(s);
      setOutfit(svg, wear);
      if (prevWear) for (const id of unlocked) if (!prevWear.includes(id)) {
        const o = OUTFITS.find(x => x.id === id);
        burst(['✨', '🎉', o.icon], 5);
        say(tried().includes(id) ? `Trying on: ${o.name} ${o.icon}. How do I look?` : o.cond ? `Now wearing: ${o.name} ${o.icon}! ${o.how[0].toUpperCase() + o.how.slice(1)}.` : `Yay! Together you unlocked this for me: ${o.name} ${o.icon}! Thanks!`);
      }
      prevWear = unlocked;
      const key = OUTFITS.map(o => o.shop ? +hasItem(o.shop) + '' + +o.cond(s) : o.cond ? +o.cond(s) : o.need(s).join('/')).join('|') + (allOpen() ? '|' + tried().join() : '');
      if (key !== wardKey) {
        wardKey = key;
        wardrobe.replaceChildren(...OUTFITS.map(o => {
          const got = unlocked.includes(o.id), fit = tried().includes(o.id);
          if (allOpen() && (fit || !got) && !(o.shop && hasItem(o.shop))) {
            const sub = fit ? 'trying on · click to take off' : 'closet open · click to try on';
            return h('button', { class: 'ward' + (fit ? ' got' : ''), type: 'button', title: `${o.name}: ${sub}`, onclick: () => { tryOn(o.id); bus.emit('shop'); sfx.click(); } }, h('span', { class: 'wi' }, o.icon), h('div', {}, h('b', {}, o.name), h('small', {}, sub)));
          }
          if (o.shop) {
            
            const have = hasItem(o.shop);
            const sub = !have ? 'sold at the Swap Meet' : got ? 'wearing · click to take off' : 'in the closet · click to put on';
            const kids = [h('span', { class: 'wi' }, o.icon), h('div', {}, h('b', {}, o.name), h('small', {}, sub))];
            return have ? h('button', { class: 'ward' + (got ? ' got' : ''), type: 'button', title: `${o.name}: ${sub}`, onclick: () => { toggleWear(o.shop); sfx.click(); } }, kids)
              : h('div', { class: 'ward', title: `${o.name}: ${sub}` }, kids);
          }
          let sub;
          if (o.cond) sub = o.how;
          else { const [v, n] = o.need(s); sub = got ? 'unlocked!' : `${Math.min(v, n).toLocaleString('en-GB')} of ${n} ${o.unit}`; }
          return h('div', { class: 'ward' + (got ? ' got' : ''), title: `${o.name}: ${sub}` },
            h('span', { class: 'wi' }, o.icon), h('div', {}, h('b', {}, o.name), h('small', {}, sub)));
        }));
      }
      
      const fed = feedsOf(s), mine = myFeeds(), reached = GOALS.filter(g => fed >= g.at).length;
      ramen.hidden = !goalHit(s, 'ramen'); flags.hidden = !goalHit(s, 'flags');
      if (goalsWas !== null && reached > goalsWas) {
        const g = GOALS[reached - 1];
        
        if (g.kind === 'prop') { burst(['🎉', g.icon, '✨'], 7); say(`Yay! ${g.at.toLocaleString('en-GB')} feedings! Together you earned me: ${g.name} ${g.icon}`); }
      }
      goalsWas = reached;
      if (goalKey !== fed + '|' + mine) {
        goalKey = fed + '|' + mine;
        const ng = nextGoal(s);
        goalBox.replaceChildren(
          ng ? h('div', { class: 'goal-next' }, h('span', { class: 'gi' }, ng.icon), h('div', {},
            h('b', {}, `${ng.name}: at the ${ng.at.toLocaleString('en-GB')} mark`),
            h('div', { class: 'bar' }, h('i', { style: { width: Math.min(100, fed / ng.at * 100) + '%', '--c': 'var(--peach)' } })),
            h('small', {}, `fed ${fed.toLocaleString('en-GB')}× · ${(ng.at - fed).toLocaleString('en-GB')} to go`)))
            : h('div', { class: 'goal-next' }, h('span', { class: 'gi' }, '🏆'), h('div', {}, h('b', {}, 'All goals reached'), h('small', {}, 'Server-tan is fed for years. But don\'t stop feeding her.'))),
          h('div', { class: 'goal-done' }, GOALS.map(g => h('span', { class: 'goal-chip' + (fed >= g.at ? ' got' : ''), title: `${g.name}: ${g.at.toLocaleString('en-GB')} feedings` }, `${g.icon} ${g.at >= 1000 ? g.at / 1000 + 'k' : g.at}`))),
          h('small', { class: 'muted' }, mine ? `Your contribution: ${mine.toLocaleString('en-GB')} ${plural(mine, ['feeding', 'feedings', 'feedings'])}. Every one counts.` : 'Nothing from you yet. The Feed button is above.'));
      }
      
      const ccs = new Set((s.countries || []).map(c => c[0]).filter(Boolean));
      if (prevCC) for (const cc of ccs) if (!prevCC.has(cc)) say(`Whoa, new visitors: ${flag(cc)} ${countryName(cc)}! Hello!`);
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
      meta.fed.textContent = (s.counters?.feeds ?? 0).toLocaleString('en-GB') + '×';
      meta.weather.textContent = s.weather ? `${wi[0]} ${s.weather.city}, ${s.weather.temp > 0 ? '+' : ''}${Math.round(s.weather.temp)}°` : 'fogged up';
      meta.from.textContent = [...ccs].slice(0, 6).map(flag).join(' ') || '🌍';
      meta.from.title = [...ccs].map(countryName).join(', ');

      
      const evs = (s.events || []).slice(-8).reverse();
      feed.replaceChildren(...(evs.length ? evs.map(ev => {
        const who = ev.nick === live.nick ? 'You' : ev.nick;
        const li = h('li', { class: seenFeed.size && !seenFeed.has(ev.id) ? 'new' : '' }, h('time', {}, fmtTime(ev.t)), h('span', {}, (EV_TEXT[ev.type] || (n => n))(who, ev)));
        return li;
      }) : [h('li', { class: 'muted' }, 'Quiet so far. Be the first to feed her!')]));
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
      const t = () => { btn.textContent = `${orig.split(' ')[0]} ${left} s`; if (--left < 0) { clearInterval(cool[label]); btn.disabled = false; btn.textContent = orig; } };
      t(); cool[label] = setInterval(t, 1000);
    }

    async function doAct(type) {
      const r = await action(type);
      const btn = type === 'feed' ? btnFeed : type === 'pet' ? btnPet : btnWake;
      if (r.status === 429) {
        sfx.error();
        say(type === 'feed' ? `Still chewing! Wait ${r.retry} s 😤` : type === 'wake' ? 'Someone already woke me! One more minute…' : 'Okay, okay, enough headpats 😳');
        if (type !== 'pet') cooldown(btn, r.retry, type);
        return;
      }
      if (!r.ok) { sfx.error(); say([409, 507].includes(r.status) ? r.error : 'Server link\'s flaky… Cable on the floor again?'); return; }
      if (type === 'feed') {
        sfx.munch(); burst(FOOD, 1, true); tempFace({ eyes: 'closed', mouth: 'open' }, 1300);
        unlock('feed'); tally('feed', 10, 'feed10');
        say(pick(['Yum! Tasty bytes!', 'Thanks! Better than a fresh cache!', 'Mmm, fiber optic flavor!', 'Om nom nom! Fullness +6!']));
        cooldown(btnFeed, 8, 'feed');
      } else if (type === 'pet') {
        sfx.love(); burst(['💕', '💖', '✨', '🌸'], 4); tempFace({ eyes: 'happy', mouth: 'cat', blush: 'love' }, 1400);
        av.classList.remove('bounce'); void av.offsetWidth; av.classList.add('bounce');
        unlock('pet');
        say(pick(['Hee-hee, tickles!', 'Nya~ more!', 'My fans just spun up, all bashful…', 'Love +3! Beats any optimization.']));
      } else if (type === 'wake') {
        sfx.pop(); tempFace({ eyes: 'open', mouth: 'o' }, 2000);
        unlock('wake');
        say('Huh? What? I\'m up! Just… resting my eyes for five minutes.');
      }
    }

    rackBolt.addEventListener('click', () => {
      ding();
      rackBolt.classList.remove('jump'); void rackBolt.offsetWidth; rackBolt.classList.add('jump');
      tempFace({ eyes: 'happy', mouth: 'cat', blush: 'love' }, 1600);
      say(pick(['That\'s the one! Now nothing rattles in my rack!', 'Clink! It\'s in place. I\'m in place. All in place!', 'Not a leftover. I always knew it. Well, almost.']));
    });
    
    const syncNy = () => {
      const on = nySeason(), lit = hasGarland();
      nyString.hidden = !on; nyTree.hidden = !lit;
      nyString.className = 'ny-string ' + (lit ? 'fx-' + garlandFx() : 'dead');
      nyString.setAttribute('aria-label', lit ? 'String lights. Switch mode' : 'String lights. Out');
    };
    const nextFx = () => {
      const i = GARLAND_FX.findIndex(f => f[0] === garlandFx()), next = GARLAND_FX[(i + 1) % GARLAND_FX.length];
      setGarlandFx(next[0]); ding();
      nyTree.classList.remove('jump'); void nyTree.offsetWidth; nyTree.classList.add('jump');
      burst(['✨', '❄️', '💡'], 4); tempFace({ eyes: 'happy', mouth: 'open', blush: 'love' }, 1500);
      say(`"${next[1]}" mode! ${pick(['Lovely. I\'m the best-dressed rack in the data center.', 'The neighbors are jealous. Quietly, but their fans give it away.', 'It blinks! All on five volts, not a whiff of smoke.'])}`);
    };
    nyTree.addEventListener('click', nextFx);
    nyString.addEventListener('click', () => {
      if (hasGarland()) return nextFx();
      tempFace({ eyes: 'tired', mouth: 'sad' }, 1800);
      say(pick(['Dead. Burned out last year, hangs there for looks. Or rather, for sadness.',
        'The lights are dead… They say some backyard sysadmin shows up at the Bench in winter with a whole reel of LED strip. Maybe he\'ll have a bit left over?']));
    });
    syncNy();
    const offNy = [bus.on('seasonal', syncNy), bus.on('garland', syncNy), bus.on('season', syncNy),
      bus.on('shop', () => update(live.snap)),        
      bus.on('ny:midnight', () => { burst(['🎆', '✨', '🥂', '🎄'], 8); tempFace({ eyes: 'happy', mouth: 'open', blush: 'love' }, 3000); say('Happy New Year! I didn\'t sleep, I counted seconds. All thirty-one million five hundred thirty-six thousand.'); })];
    const syncBolt = () => setTimeout(() => { rackBolt.hidden = !boltHome(); }, 0);
    const offQuest = bus.on('quest', syncBolt), offReset = bus.on('reset', syncBolt), offDoors = bus.on('doors', syncBolt);
    
    const offVip = bus.on('pet:vip', () => {
      burst(['🎂', '🍰', '👑', '✨', '🎂'], 7); tempFace({ eyes: 'happy', mouth: 'open', blush: 'love' }, 2600);
      av.classList.remove('bounce'); void av.offsetWidth; av.classList.add('bounce');
      say('A royal cake?! As root?! Nom nom nom! You\'re the best admin in this rack!');
    });
    
    const offCron = bus.on('pet:cron', type => {
      if (type === 'feed') {
        burst(FOOD, 1, true); tempFace({ eyes: 'closed', mouth: 'open' }, 1300);
        say(pick(['Yum! Lunch on schedule, like summer camp!', 'The feeder fired by itself. I love automation!', 'Bytes, on the dot. Cron is my favorite waiter.']));
      } else {
        burst(['💕', '✨'], 3); tempFace({ eyes: 'happy', mouth: 'cat', blush: 'love' }, 1400);
        say(pick(['Scheduled headpat received. Nya~', 'I got a headpat on a schedule. Weird, but nice!']));
      }
    });
    
    
    let sniff = '', sniffSaid = 0, chompT = 0;
    const offSniff = bus.on('pet:sniff', st => {
      if (st === sniff) return;
      if (st === 'look' || st === 'near') {
        const was = sniff;
        sniff = st;
        override = st === 'near' ? { eyes: 'happy', mouth: 'open', blush: 'love' } : { eyes: 'open', mouth: 'o' };
        clearTimeout(overrideT); clearTimeout(chompT); applyFace();
        av.classList.toggle('gape', st === 'near');
        if (!was) say(pick(['Is that for me? 👀', 'What smells so good? Bytes?', 'Bring it, bring it!']));
        else if (st === 'near' && Date.now() - sniffSaid > 2500) { sniffSaid = Date.now(); say(pick(['Aaaand… nom!', 'Gimme!', 'Nom-nom-nom?'])); }
        return;
      }
      const missed = st === 'miss' && sniff;
      sniff = ''; av.classList.remove('gape');
      override = null; clearTimeout(overrideT); applyFace();
      if (missed) { tempFace({ eyes: 'tired', mouth: 'sad' }, 1400); say(pick(['Aww… And I\'d already opened wide.', 'Missed! I\'m over here, in my room.'])); }
    });
    const filePhrase = f => {
      if (f.secret) return pick(['Was that a password?! I saw nothing. I ate it all. It\'s gone now.', 'Secrets! Crunch. Now they\'re somewhere safe: inside me.']);
      if (f.kind === 'dir') return f.home ? 'New folder (2)! The whole of IronOS used to live in one of those. Eaten with respect.'
        : pick(['A folder! Crunchy outside, empty inside. Like a wafer.', 'Yum! Empty folders are diet food: all wrapper.', 'A new folder… Tastes like a motherboard box. Thanks anyway!']);
      if (!f.len) return pick(['An empty document? Zero bytes, zero calories. A diet file!', 'Crunch! Empty, but a nice crunch.', 'A blank page… Is this poetry, or did you just not finish it?']);
      if (f.len > 1500) return `${f.len} ${plural(f.len, ['character', 'characters', 'characters'])}?! What is this, a term paper? I'm full until the next deploy!`;
      return pick([`"${f.line}"… Yum! Tastes like a fresh commit.`, `Read it while chewing: "${f.line}". Filling!`, `Om-nom! "${f.line}" beats a fresh cache.`]);
    };
    const offFile = bus.on('pet:file', f => {
      sniff = ''; av.classList.remove('gape'); clearTimeout(chompT);
      if (!f.ok) {
        tempFace({ eyes: 'tired', mouth: 'flat' }, 1600);
        say(f.why === 'busy' ? `Still chewing! Wait ${f.retry} s, then bring more 😤`
          : f.why === 'chew' ? 'One at a time! Let me finish the last one.' : 'Server link\'s flaky… Let the file sit on the desktop for now.');
        return;
      }
      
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
      if (ev.type === 'feed') { burst(FOOD, 1, true); say(`${ev.nick} brought me food! Yum!`); }
      else if (ev.type === 'pet') { burst(['💕', '✨'], 3); say(`Oh! ${ev.nick} patted my head!`); }
      else if (ev.type === 'wake') say(`${ev.nick} woke me up! Oh well, I couldn't sleep anyway.`);
      else if (ev.type === 'bsod') say(`${ev.nick} blue-screened the system! Kidding, it was a picture. Probably.`);
      else if (ev.type === 'guestbook') say(`${ev.nick} wrote in the guestbook! Off to read it.`);
      else if (ev.type === 'record') { burst(['🏆', '✨', '🎉'], 4); say(`${ev.nick} set a record in ${GAME_NAMES[ev.game] || ev.game}! Talk about fast fingers!`); }
      else if (ev.type === 'paint') say(`${ev.nick} drew "${ev.title}"! It's going up in the gallery!`);
      else if (ev.type === 'visit' && Math.random() < 0.6) say(`Oh, ${ev.nick} dropped by! Hi, hi!`);
    });
    const offTheme = bus.on('settings', drawSpark);
    const ro = new ResizeObserver(drawSpark); ro.observe(spark);
    
    
    const offSay = bus.on('pet:say', ({ text, face, ms = 2500 }) => { say(String(text)); if (face) tempFace(face, ms); });
    const closers = [];
    bus.emit('ui:pet-room', { room, av, say, burst, face: tempFace, onClose: fn => closers.push(fn) });
    update(live.snap);
    if (!live.snap) applyFace();
    return () => { offSay(); closers.forEach(fn => { try { fn(); } catch (e) { console.error(e); } }); offSnap(); offEv(); offTheme(); offQuest(); offReset(); offDoors(); offVip(); offCron(); offSniff(); offFile(); offNy.forEach(f => f()); ro.disconnect(); clearTimeout(overrideT); clearTimeout(chompT); Object.values(cool).forEach(clearInterval); };
  },
});
