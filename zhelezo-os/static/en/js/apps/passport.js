


import { registerApp } from '../wm.js';
import { h, bus } from '../util.js';
import { live } from '../api.js';
import { sfx } from '../sound.js';
import { ACH, has, count, unlock } from '../achievements.js';
import { questSeen } from '../quest.js';
import { masterRank, repairsDone, pawsDone, flashed, ORDER_IDS } from '../os12.js';
import { shiftDone, shiftComplete } from '../os13.js';
import { ownedSecrets } from '../secret.js';
import { SEASON_ACH, hasSeasonAch } from '../season.js';
import { ownedItems } from '../wallet.js';
import { dailyInfo } from './daily.js';
import { needCss } from '../extra.js';
import { STATUS } from '../../web/forum/gossip.js';

const W = 1200, H = 780, INK = '#2b2140', PAPER = '#fffaf5';
const hash = str => { let a = 2166136261; for (let i = 0; i < str.length; i++) { a ^= str.charCodeAt(i); a = Math.imul(a, 16777619); } return a >>> 0; };
const LAT = { \u0430: 'a', \u0431: 'b', \u0432: 'v', \u0433: 'g', \u0434: 'd', \u0435: 'e', \u0451: 'e', \u0436: 'zh', \u0437: 'z', \u0438: 'i', \u0439: 'j', \u043a: 'k', \u043b: 'l', \u043c: 'm', \u043d: 'n', \u043e: 'o', \u043f: 'p', \u0440: 'r', \u0441: 's', \u0442: 't', \u0443: 'u', \u0444: 'f', \u0445: 'h', \u0446: 'c', \u0447: 'ch', \u0448: 'sh', \u0449: 'sch', \u044a: '', \u044b: 'y', \u044c: '', \u044d: 'e', \u044e: 'yu', \u044f: 'ya' };
const mrz = (s, n) => [...s.toLowerCase()].map(c => LAT[c] ?? c).join('').toUpperCase().replace(/[^A-Z0-9]+/g, '<').padEnd(n, '<').slice(0, n);


const deeds = () => [pawsDone(), questSeen(), flashed(), repairsDone().length >= ORDER_IDS.length, shiftComplete()].filter(Boolean).length;

function facts() {
  const nick = String(live.nick || 'Unknown ironhead').slice(0, 40), d = dailyInfo(), shop = ownedItems().length;
  return {
    nick, rank: masterRank(), status: STATUS[Math.min(STATUS.length - 1, deeds())], ach: count(), total: ACH.length,
    no: 'IH ' + String(hash(nick) % 900000 + 100000), date: new Date(),
    cat: pawsDone(), bolt: questSeen(), secret: ownedSecrets().length > 0,
    stamps: [
      [questSeen(), ['BOLT', 'IN PLACE'], '#c2185b'],
      [pawsDone(), ['CAT', 'TRACKED'], '#2e7d32'],
      [flashed(), ['BOARD', 'REV 2.0'], '#1565c0'],
      [repairsDone().length >= ORDER_IDS.length, ['JOBS', 'CLEARED'], '#b8860b'],
      [shiftDone().length > 0, ['NIGHT SHIFT', `${shiftDone().length} OF 5`], '#5a3ea8'],
      [d.total > 0, ['DAILY JOBS', String(d.total)], '#00838f'],
      [shop > 0, ['SWAP MEET', `BOUGHT: ${shop}`], '#d9822b'],
      [SEASON_ACH.some(a => hasSeasonAch(a.id)), ['NEW YEAR', 'RUNG IN'], '#c0392b'],
      [has('all'), ['IRON', 'COLLECTOR'], '#8a6d00'],
    ],
  };
}

function draw(cv) {
  const f = facts(), x = cv.getContext('2d'), seed = hash(f.nick);
  cv.width = W; cv.height = H;
  const sans = (size, weight = 600) => `${weight} ${size}px Rubik, "Trebuchet MS", sans-serif`, mono = size => `${size}px "PT Mono", Consolas, monospace`;
  
  x.fillStyle = INK; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(231,199,106,.3)';
  for (let j = 20; j < H; j += 40) for (let i = 20; i < W; i += 40) { x.beginPath(); x.arc(i, j, 3, 0, 7); x.fill(); }
  x.fillStyle = '#120e1c'; x.fillRect(62, 62, W - 108, H - 108);
  x.fillStyle = PAPER; x.fillRect(50, 50, W - 100, H - 100);
  x.strokeStyle = INK; x.lineWidth = 6; x.strokeRect(50, 50, W - 100, H - 100);
  x.strokeStyle = 'rgba(184,134,11,.55)'; x.lineWidth = 2;
  for (let i = 0; i < 26; i++) { x.beginPath(); x.moveTo(70, 96 + i * 22); x.bezierCurveTo(400, 86 + i * 22, 800, 106 + i * 22, W - 70, 96 + i * 22); x.globalAlpha = 0.16; x.stroke(); }
  x.globalAlpha = 1;
  x.strokeStyle = 'rgba(43,33,64,.25)'; x.lineWidth = 3; x.setLineDash([10, 8]); x.beginPath(); x.moveTo(W / 2, 62); x.lineTo(W / 2, H - 120); x.stroke(); x.setLineDash([]);

  
  x.fillStyle = INK; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  x.font = sans(17, 800); x.fillText('IRONOS · SAKURA MEGATRENDS', 84, 98);
  x.font = sans(40, 800); x.fillText('IRONHEAD', 84, 142);
  const head = 84 + x.measureText('IRONHEAD').width + 14;
  x.font = sans(22, 800); x.fillStyle = '#b8860b'; x.fillText('PASSPORT', head, 142);
  
  const px = 84, py = 168, pw = 196, ph = 236, hue = seed % 360;
  x.fillStyle = `hsl(${hue} 70% 86%)`; x.fillRect(px, py, pw, ph);
  x.fillStyle = `hsl(${(hue + 150) % 360} 55% 42%)`;
  for (let r = 0; r < 6; r++) for (let c = 0; c < 3; c++) {
    if ((seed >>> (r * 3 + c)) & 1) { x.fillRect(px + 23 + c * 30, py + 28 + r * 30, 30, 30); x.fillRect(px + 23 + (4 - c) * 30, py + 28 + r * 30, 30, 30); }
  }
  x.fillStyle = PAPER; x.fillRect(px + 53, py + 88, 30, 30); x.fillRect(px + 113, py + 88, 30, 30);
  x.fillStyle = INK; x.fillRect(px + 62, py + 97, 12, 12); x.fillRect(px + 122, py + 97, 12, 12);
  x.strokeStyle = INK; x.lineWidth = 5; x.strokeRect(px, py, pw, ph);
  if (f.cat) {      
    x.save(); x.translate(px + pw - 34, py + ph - 6); x.fillStyle = '#14161f'; x.strokeStyle = PAPER; x.lineWidth = 3;
    x.beginPath(); x.ellipse(0, -30, 30, 34, 0, 0, 7); x.fill(); x.stroke();
    x.beginPath(); x.arc(-4, -74, 22, 0, 7); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(-24, -84); x.lineTo(-20, -108); x.lineTo(-6, -92); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(16, -84); x.lineTo(12, -108); x.lineTo(-2, -92); x.closePath(); x.fill();
    x.lineWidth = 9; x.strokeStyle = '#14161f'; x.lineCap = 'round'; x.beginPath(); x.moveTo(24, -12); x.quadraticCurveTo(56, -20, 46, -52); x.stroke();
    x.fillStyle = '#8dff9e'; x.beginPath(); x.ellipse(-12, -76, 4.5, 6, 0, 0, 7); x.ellipse(5, -76, 4.5, 6, 0, 0, 7); x.fill();
    x.restore();
  }
  const rows = [['Name', f.nick], ['Tech rank', f.rank.text], ['Forum status', f.status], ['Achievements', `${f.ach} of ${f.total}`],
    ['Date issued', f.date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })], ['Passport No.', f.no]];
  rows.forEach(([k, v], i) => {
    const y = 186 + i * 40;
    x.fillStyle = 'rgba(43,33,64,.6)'; x.font = sans(13, 600); x.fillText(k.toUpperCase(), 304, y);
    let size = 23;
    do { x.font = sans(size, 800); size -= 1; } while (x.measureText(v).width > 276 && size > 12);
    x.fillStyle = INK; x.fillText(v, 304, y + 23);
  });
  
  x.fillStyle = 'rgba(43,33,64,.6)'; x.font = sans(13, 600); x.fillText('BEARER SIGNATURE', 84, 442);
  x.strokeStyle = '#1b3a8a'; x.lineWidth = 2.5; x.lineCap = 'round'; x.beginPath(); x.moveTo(92, 482);
  for (let i = 0; i < 9; i++) x.quadraticCurveTo(104 + i * 20, 458 + ((seed >>> i * 3) & 7) * 6, 112 + i * 20, 474 + ((seed >>> (i * 2 + 1)) & 3) * 5);
  x.stroke();
  x.fillStyle = 'rgba(43,33,64,.6)'; x.font = sans(13, 600); x.fillText('ISSUED BY', 304, 442);
  x.fillStyle = INK; x.font = sans(17, 800); x.fillText('Iron Lady\'s Repair Shop', 304, 464);
  x.font = `italic 600 22px Georgia, serif`; x.fillStyle = '#1b3a8a'; x.fillText('Iron Lady-sama', 304, 496);
  
  x.save(); x.translate(190, 584); x.rotate(-0.16);
  x.strokeStyle = x.fillStyle = f.bolt ? '#c2185b' : 'rgba(43,33,64,.35)'; x.globalAlpha = f.bolt ? 0.82 : 1;
  if (!f.bolt) x.setLineDash([7, 6]);
  x.lineWidth = 5; x.beginPath(); x.arc(0, 0, 70, 0, 7); x.stroke();
  x.setLineDash([]); x.lineWidth = 2; x.beginPath(); x.arc(0, 0, 59, 0, 7); x.stroke();
  x.textAlign = 'center'; x.font = sans(17, 800);
  if (f.bolt) { x.fillText('BOLT', 0, -8); x.fillText('APPROVED', 0, 14); x.font = '22px serif'; x.fillText('✿', 0, 42); }
  else { x.fillText('BOLT', 0, -8); x.fillText('GOES HERE', 0, 14); }
  x.restore();
  x.textAlign = 'left'; x.fillStyle = 'rgba(43,33,64,.7)'; x.font = sans(14, 600);
  x.fillText('Bearer is entitled to', 290, 566); x.fillText('blue electrical tape and respect.', 290, 586);
  x.fillText('Valid without the bolt,', 290, 616); x.fillText('just less convincing.', 290, 636);

  
  x.fillStyle = INK; x.font = sans(22, 800); x.fillText('ENDORSEMENTS', 636, 104);
  f.stamps.forEach(([on, lines, color], i) => {
    const cx = 708 + (i % 3) * 172, cy = 204 + Math.floor(i / 3) * 168, r = 66;
    x.save(); x.translate(cx, cy);
    if (!on) {
      x.strokeStyle = 'rgba(43,33,64,.22)'; x.lineWidth = 3; x.setLineDash([8, 7]); x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); x.setLineDash([]);
      x.fillStyle = 'rgba(43,33,64,.3)'; x.font = sans(12, 600); x.textAlign = 'center'; x.fillText('space for', 0, -3); x.fillText('a stamp', 0, 13);
    } else {
      x.rotate(((seed >>> (i * 3)) % 9 - 4) * 0.05);
      x.strokeStyle = x.fillStyle = color; x.globalAlpha = 0.86;
      x.lineWidth = 5; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke();
      x.lineWidth = 2; x.beginPath(); x.arc(0, 0, r - 10, 0, 7); x.stroke();
      x.textAlign = 'center';
      lines.forEach((t, k) => {
        let size = 17;
        do { x.font = sans(size, 800); size -= 1; } while (x.measureText(t).width > (r - 14) * 2 && size > 9);
        x.fillText(t, 0, lines.length === 1 ? 6 : -5 + k * 22);
      });
      x.font = '15px serif'; x.fillText('★', 0, -r + 26); x.fillText('★', 0, r - 15);
    }
    x.restore();
  });
  
  if (f.secret) { x.save(); x.translate(1106, 104); x.rotate(0.2); x.globalAlpha = 0.5; x.strokeStyle = x.fillStyle = INK; x.lineWidth = 2; x.beginPath(); x.arc(0, 0, 17, 0, 7); x.stroke(); x.font = sans(11, 800); x.textAlign = 'center'; x.fillText('NEAT', 0, 4); x.restore(); }

  
  x.fillStyle = 'rgba(43,33,64,.08)'; x.fillRect(53, H - 126, W - 106, 73);
  x.fillStyle = INK; x.textAlign = 'left'; x.font = mono(25);
  const d = f.date, ymd = String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
  x.fillText('P<IRN<<' + mrz(f.nick, 61), 78, H - 97);
  x.fillText(mrz(`${f.no.replace(/\D/g, '')} ${f.rank.letter === '—' ? '0' : f.rank.letter.replace('+', 'P')} ${String(f.ach).padStart(3, '0')} ${ymd} BOLT${f.bolt ? 1 : 0} CAT${f.cat ? 1 : 0}`, 68), 78, H - 67);
}

registerApp({
  id: 'passport', title: 'Ironhead Passport', icon: '🪪', w: 780, h: 640, color: 'lemon', hidden: true,
  render(body) {
    needCss('css/os15.css');
    const cv = h('canvas', { role: 'img', 'aria-label': 'Ironhead Passport: nickname, tech rank, forum status and stamps earned' });
    const paint = async () => { try { await document.fonts.ready; } catch {  } if (cv.isConnected) draw(cv); };
    const save = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => {
      draw(cv);
      const a = document.createElement('a');
      a.download = 'ironhead-passport.png';
      a.href = cv.toDataURL('image/png');
      document.body.appendChild(a); a.click(); a.remove();
      sfx.notify(); unlock('passport');
    } }, '💾 Download as image (PNG)');
    body.append(h('div', { class: 'pass' }, cv,
      h('div', { class: 'pass-bar' }, save, h('small', { class: 'muted' }, 'Your passport is built from what you\'ve already done. Empty circles are spaces for stamps: you earn them by closing cases. The image is drawn in your browser and never leaves it.'))));
    paint();
    const offs = ['ach', 'repairs', 'repairs2', 'quest', 'paws', 'flash', 'shop', 'daily'].map(ev => bus.on(ev, () => setTimeout(paint, 50)));
    return () => offs.forEach(f => f());
  },
});
