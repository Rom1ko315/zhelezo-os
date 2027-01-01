

import '../../js/world-boot.js';
import { enNick } from '../../js/l10n.js';
const get = (k, d) => { try { const v = localStorage.getItem('zos:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const set = (k, v) => globalThis.zosWorld.set(k, v);       
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

const PARTS = [['head', 'Head'], ['slot', 'Slot'], ['rod', 'Shank'], ['thread', 'Thread'], ['washer', 'Washer']];
const STORY = [
  'This bolt was left over from Iron Lady\'s very first computer. She built it herself out of what the neighbors gave away and what turned up on the balcony. When it was all done, there was one bolt lying on the table. The computer booted on the second try. She never threw the bolt away.',
  'Ever since, it has moved into every new case. Nobody screws it in: it just lies on the bottom, for luck. Not one of her computers has ever booted on the first try. But every one of them booted on the second.',
  'When IronOS came along, the bolt moved in here too. It was taken apart into five pieces and hidden, so that only someone who could be bothered to look under a server rack would find it.',
  'So it\'s not a leftover. It\'s a spare. For luck.',
  'Now it\'s a little bit yours, too.',
];

const PERKS = [
  ['⚡', 'In the BIOS, set the RAM to 9000 MHz. The overclock used to crash, but now the bolt keeps the RAM heatspreader pressed down, and it holds.'],
  ['🔓', 'In the terminal, sudo with the password "bolt" finally lets you in. Start with sudo overclock.'],
  ['🎀', 'Server-tan is wearing a bolt hair clip for you, and the bolt itself sits on her server rack. You can click it.'],
  ['🎵', 'ChipAmp has unlocked a tenth track: "The Ballad of the Leftover Bolt".'],
  ['🖼️', 'Control Panel has a new wallpaper: "Not a Leftover".'],
];


async function downloadCert(nick, when) {
  try { await document.fonts.ready; } catch {  }
  const W = 1200, H = 850, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  x.fillStyle = '#2b2140'; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(231,199,106,.35)';
  for (let j = 20; j < H; j += 40) for (let i = 20; i < W; i += 40) { x.beginPath(); x.arc(i, j, 3, 0, 7); x.fill(); }
  x.fillStyle = '#120e1c'; x.fillRect(72, 72, W - 120, H - 120);
  x.fillStyle = '#fffaf5'; x.fillRect(60, 60, W - 120, H - 120);
  x.strokeStyle = '#2b2140'; x.lineWidth = 6; x.strokeRect(60, 60, W - 120, H - 120);
  x.strokeStyle = '#b8860b'; x.lineWidth = 3; x.strokeRect(80, 80, W - 160, H - 160);
  x.textAlign = 'center'; x.fillStyle = '#2b2140';
  x.font = '600 26px Rubik, sans-serif'; x.fillText('leftover.bolt  ·  Sakura Megatrends, Inc.', W / 2, 150);
  x.font = '800 86px Rubik, sans-serif'; x.fillText('CERTIFICATE', W / 2, 250);
  
  x.save(); x.translate(W / 2 - 170 * 1.5, 285); x.scale(1.5, 1.5);
  x.lineJoin = 'round'; x.lineWidth = 3; x.strokeStyle = '#2b2140';
  for (const el of bolt.querySelectorAll('[data-part]')) { const pth = new Path2D(el.getAttribute('d')); x.fillStyle = '#e7c76a'; x.fill(pth); x.stroke(pth); }
  const hatch = bolt.querySelector('[data-hatch]');
  if (hatch) { x.globalAlpha = 0.55; x.lineWidth = 2; x.stroke(new Path2D(hatch.getAttribute('d'))); x.globalAlpha = 1; }
  x.restore();
  x.font = '26px "PT Mono", monospace'; x.fillText('this is to certify that', W / 2, 505);
  let size = 60;
  do { x.font = `800 ${size}px Rubik, sans-serif`; size -= 4; } while (x.measureText(nick).width > W - 280 && size > 24);
  x.fillStyle = '#b8860b'; x.fillText(nick, W / 2, 580);
  x.fillStyle = '#2b2140'; x.font = '26px "PT Mono", monospace';
  x.fillText('pieced together the leftover bolt', W / 2, 636);
  x.fillText('and screwed it back in. Not a leftover. For luck.', W / 2, 674);
  x.font = '22px "PT Mono", monospace'; x.globalAlpha = 0.75;
  x.fillText(`${when}  ·  IronOS  ·  ${location.host || 'the iron web'}`, W / 2, 738); x.globalAlpha = 1;
  
  x.save(); x.translate(W - 205, 200); x.rotate(-0.22);
  x.strokeStyle = '#c2185b'; x.fillStyle = '#c2185b'; x.globalAlpha = 0.8;
  x.lineWidth = 5; x.beginPath(); x.arc(0, 0, 78, 0, 7); x.stroke();
  x.lineWidth = 2; x.beginPath(); x.arc(0, 0, 66, 0, 7); x.stroke();
  x.font = '800 20px Rubik, sans-serif'; x.fillText('APPROVED', 0, -12); x.fillText('BY BOLT', 0, 14);
  x.font = '24px serif'; x.fillText('✿', 0, 46);
  x.restore();
  const a = document.createElement('a');
  a.download = 'certificate-not-a-leftover.png';
  a.href = cv.toDataURL('image/png');
  document.body.appendChild(a); a.click(); a.remove();
}

const main = document.getElementById('main'), bolt = document.getElementById('bolt');
const sub = document.getElementById('sub'), foot = document.getElementById('foot');



const state = () => JSON.stringify(['quest', 'boltDone', 'boltDate', 'nick'].map(k => get(k, null)));
let drawn = '';
function render() {
  drawn = state();
  const raw = get('quest', []);
  const got = PARTS.map(p => p[0]).filter(id => Array.isArray(raw) && raw.includes(id));
  const all = got.length === PARTS.length;
  const done = all && !!get('boltDone', false);
  for (const p of bolt.querySelectorAll('[data-part]')) p.classList.toggle('got', got.includes(p.dataset.part));
  for (const p of bolt.querySelectorAll('[data-hatch]')) p.classList.toggle('got', got.includes(p.dataset.hatch));
  main.replaceChildren();

  if (done) {
    sub.textContent = 'The bolt is back where it belongs. Now the story of where it came from can be told.';
    const story = el('div', 'story');
    story.append(el('h2', '', 'Where the leftover bolt came from'));
    for (const t of STORY) story.append(el('p', '', t));
    const cert = el('div', 'cert');
    const when = new Date(get('boltDate', Date.now())).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    const nick = enNick(String(get('nick', 'Unknown ironhead')).slice(0, 40));
    cert.append(el('div', '', 'CERTIFICATE'), el('b', '', nick), el('div', '', 'pieced together the leftover bolt and screwed it back in'), el('div', '', when), el('div', '', '✿ no seal required: the bolt is its own seal ✿'));
    const dl = el('button', '', '💾 Download certificate (PNG)');
    dl.type = 'button';
    dl.addEventListener('click', () => { dl.disabled = true; downloadCert(nick, when).finally(() => { dl.disabled = false; }); });
    const act = el('div', 'act'); act.append(dl);
    const perks = el('div', 'story');
    perks.append(el('h2', '', 'What the bolt can do now'));
    const ul = el('ul', 'perks');
    for (const [ic, text] of PERKS) { const li = el('li', 'got'); li.append(el('span', 'ic', ic), el('div', '', text)); ul.append(li); }
    perks.append(ul);
    story.append(cert, act);
    main.append(story, perks);
    foot.textContent = 'Reboot and watch the POST lines: the BIOS has something to say. And there\'s a letter from Iron Lady-sama waiting in your mail.';
    return;
  }

  
  
  if (!got.length) {
    sub.textContent = 'One bolt\'s website. Admission by bolt only. A whole one.';
    main.append(el('div', 'count', 'You don\'t seem to have a bolt on you.'));
    foot.textContent = 'Come back with a bolt. This page will notice on its own when you have one.';
    return;
  }

  const count = el('div', 'count', all ? 'All five pieces are here!' : `Pieces collected: ${got.length} of ${PARTS.length}`);
  const bar = el('div', 'bar'); const fillEl = el('i'); fillEl.style.width = (got.length / PARTS.length * 100) + '%'; bar.append(fillEl);
  main.append(count, bar);

  if (all) {
    sub.textContent = 'The bolt is complete. All that\'s left is to screw it back in.';
    const act = el('div', 'act');
    const btn = el('button', '', '🔧 Screw the bolt back in');
    btn.type = 'button';
    btn.addEventListener('click', () => {
      btn.disabled = true;
      bolt.classList.add('spin');
      setTimeout(() => {
        set('boltDone', true); set('boltDate', Date.now());
        try { if (parent !== window) parent.postMessage({ zos: 'bolt-done' }, location.origin); } catch {  }
        render();
        window.scrollTo({ top: 0 });
      }, 1500);
    });
    act.append(btn);
    main.append(act);
    foot.textContent = 'They say the BIOS will stop complaining after that.';
    return;
  }

  sub.textContent = 'One bolt\'s website. Admission by bolt only. A whole one.';
  const ul = el('ul');
  for (const [id, name] of PARTS) {
    const ok = got.includes(id);
    const li = el('li', ok ? 'got' : '');
    const text = el('div');
    text.append(el('b', '', ok ? name + ': found' : '???'), el('small', '', ok ? 'It\'s in your pocket.' : 'Not found yet.'));
    li.append(el('span', 'ic', ok ? '✅' : '❓'), text);
    ul.append(li);
  }
  main.append(ul);
  foot.textContent = 'This page doesn\'t know where to look for the rest. They know more on the Ironheads Forum. And the page will notice on its own when you find something.';
}

render();

addEventListener('storage', e => { if (!e.key || e.key === 'zos:quest' || e.key === 'zos:boltDone') render(); });
addEventListener('focus', () => { if (state() !== drawn) render(); });
