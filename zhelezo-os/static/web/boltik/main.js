// лишний.болт — финал квеста «Тайна лишнего болтика».
// Страница читает прогресс из того же хранилища браузера, что и ЖелезоOS. На сервер ничего не уходит.
import '../../js/world-boot.js';
const get = (k, d) => { try { const v = localStorage.getItem('zos:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const set = (k, v) => globalThis.zosWorld.set(k, v);       // хранитель мира: чужому поколению не пишет
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

const PARTS = [['head', 'Шляпка'], ['slot', 'Шлиц'], ['rod', 'Стержень'], ['thread', 'Резьба'], ['washer', 'Шайба']];
const STORY = [
  'Этот болтик остался от самого первого компьютера Железячницы. Она собрала его сама из того, что отдали соседи и что нашлось на балконе. Когда всё было готово, на столе лежал один болтик. Компьютер включился со второго раза. Болтик она выбрасывать не стала.',
  'С тех пор он переезжает в каждый новый корпус. Его не вкручивают: он просто лежит на дне, на удачу. Ни один её компьютер так и не запустился с первого раза. Зато все запустились со второго.',
  'Когда появилась ЖелезоOS, болтик переехал и сюда. Его разобрали на пять частей и спрятали, чтобы найти смог только тот, кому не лень заглянуть под серверную стойку.',
  'Так что он не лишний. Он запасной. На удачу.',
  'Теперь он немножко и твой тоже.',
];

const PERKS = [
  ['⚡', 'В BIOS поставь память на 9000 МГц. Раньше разгон падал, а теперь радиатор прижат болтиком — и держится.'],
  ['🔓', 'В терминале sudo с паролем «болтик» наконец-то пускает. Начни с sudo overclock.'],
  ['🎀', 'Сервер-тян носит для тебя заколку-болтик, а сам болтик лежит на её серверной стойке. По нему можно кликнуть.'],
  ['🎵', 'В ЧипАмпе открылся десятый трек: «Баллада о лишнем болтике».'],
  ['🖼️', 'В «Панели управления» появились обои «Не лишний».'],
];

// Свидетельство рисуется на canvas прямо в браузере и сохраняется как картинка. На сервер ничего не уходит.
async function downloadCert(nick, when) {
  try { await document.fonts.ready; } catch { /* шрифты не критичны */ }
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
  x.font = '600 26px Rubik, sans-serif'; x.fillText('лишний.болт  ·  Sakura Megatrends, Inc.', W / 2, 150);
  x.font = '800 86px Rubik, sans-serif'; x.fillText('СВИДЕТЕЛЬСТВО', W / 2, 250);
  // сам болтик: те же контуры, что и на странице
  x.save(); x.translate(W / 2 - 170 * 1.5, 285); x.scale(1.5, 1.5);
  x.lineJoin = 'round'; x.lineWidth = 3; x.strokeStyle = '#2b2140';
  for (const el of bolt.querySelectorAll('[data-part]')) { const pth = new Path2D(el.getAttribute('d')); x.fillStyle = '#e7c76a'; x.fill(pth); x.stroke(pth); }
  const hatch = bolt.querySelector('[data-hatch]');
  if (hatch) { x.globalAlpha = 0.55; x.lineWidth = 2; x.stroke(new Path2D(hatch.getAttribute('d'))); x.globalAlpha = 1; }
  x.restore();
  x.font = '26px "PT Mono", monospace'; x.fillText('настоящим подтверждается, что', W / 2, 505);
  let size = 60;
  do { x.font = `800 ${size}px Rubik, sans-serif`; size -= 4; } while (x.measureText(nick).width > W - 280 && size > 24);
  x.fillStyle = '#b8860b'; x.fillText(nick, W / 2, 580);
  x.fillStyle = '#2b2140'; x.font = '26px "PT Mono", monospace';
  x.fillText('собрал лишний болтик из пяти частей', W / 2, 636);
  x.fillText('и вкрутил его на место. Он не лишний. Он на удачу.', W / 2, 674);
  x.font = '22px "PT Mono", monospace'; x.globalAlpha = 0.75;
  x.fillText(`${when}  ·  ЖелезоOS  ·  ${location.host || 'железная паутина'}`, W / 2, 738); x.globalAlpha = 1;
  // печать
  x.save(); x.translate(W - 205, 200); x.rotate(-0.22);
  x.strokeStyle = '#c2185b'; x.fillStyle = '#c2185b'; x.globalAlpha = 0.8;
  x.lineWidth = 5; x.beginPath(); x.arc(0, 0, 78, 0, 7); x.stroke();
  x.lineWidth = 2; x.beginPath(); x.arc(0, 0, 66, 0, 7); x.stroke();
  x.font = '800 20px Rubik, sans-serif'; x.fillText('ОДОБРЕНО', 0, -12); x.fillText('БОЛТИКОМ', 0, 14);
  x.font = '24px serif'; x.fillText('✿', 0, 46);
  x.restore();
  const a = document.createElement('a');
  a.download = 'svidetelstvo-ne-lishniy-boltik.png';
  a.href = cv.toDataURL('image/png');
  document.body.appendChild(a); a.click(); a.remove();
}

const main = document.getElementById('main'), bolt = document.getElementById('bolt');
const sub = document.getElementById('sub'), foot = document.getElementById('foot');

// Первый клик в окне сначала приносит focus. Перерисуй страницу в этот миг — кнопка исчезнет из-под пальца, и клик пропадёт.
// Поэтому по focus рисуем заново, только если данные правда изменились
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
    sub.textContent = 'Болтик на месте. Теперь можно рассказать, откуда он взялся.';
    const story = el('div', 'story');
    story.append(el('h2', '', 'Откуда взялся лишний болтик'));
    for (const t of STORY) story.append(el('p', '', t));
    const cert = el('div', 'cert');
    const when = new Date(get('boltDate', Date.now())).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
    const nick = String(get('nick', 'Неизвестный железячник')).slice(0, 40);
    cert.append(el('div', '', 'СВИДЕТЕЛЬСТВО'), el('b', '', nick), el('div', '', 'собрал лишний болтик и вкрутил его на место'), el('div', '', when), el('div', '', '✿ печать не нужна: болтик сам себе печать ✿'));
    const dl = el('button', '', '💾 Скачать свидетельство (PNG)');
    dl.type = 'button';
    dl.addEventListener('click', () => { dl.disabled = true; downloadCert(nick, when).finally(() => { dl.disabled = false; }); });
    const act = el('div', 'act'); act.append(dl);
    const perks = el('div', 'story');
    perks.append(el('h2', '', 'Что теперь умеет болтик'));
    const ul = el('ul', 'perks');
    for (const [ic, text] of PERKS) { const li = el('li', 'got'); li.append(el('span', 'ic', ic), el('div', '', text)); ul.append(li); }
    perks.append(ul);
    story.append(cert, act);
    main.append(story, perks);
    foot.textContent = 'Перезагрузись и посмотри на строчки POST: BIOS хочет кое-что сказать. А в почте ждёт письмо от Железячницы.';
    return;
  }

  // Пока болтик не собран, страница сюжет не пересказывает: показывает только то, что гость уже нашёл сам.
  // Где искать остальное, подсказывает форум железячников.
  if (!got.length) {
    sub.textContent = 'Сайт одного болтика. Вход только с болтиком. С целым.';
    main.append(el('div', 'count', 'Болтика при тебе не видно.'));
    foot.textContent = 'Возвращайся с болтиком. Эта страница сама увидит, когда он у тебя появится.';
    return;
  }

  const count = el('div', 'count', all ? 'Все пять частей на месте!' : `Собрано частей: ${got.length} из ${PARTS.length}`);
  const bar = el('div', 'bar'); const fillEl = el('i'); fillEl.style.width = (got.length / PARTS.length * 100) + '%'; bar.append(fillEl);
  main.append(count, bar);

  if (all) {
    sub.textContent = 'Болтик собран. Осталось вкрутить его на место.';
    const act = el('div', 'act');
    const btn = el('button', '', '🔧 Вкрутить болтик на место');
    btn.type = 'button';
    btn.addEventListener('click', () => {
      btn.disabled = true;
      bolt.classList.add('spin');
      setTimeout(() => {
        set('boltDone', true); set('boltDate', Date.now());
        try { if (parent !== window) parent.postMessage({ zos: 'bolt-done' }, location.origin); } catch { /* открыто не в ЖелезоНавигаторе */ }
        render();
        window.scrollTo({ top: 0 });
      }, 1500);
    });
    act.append(btn);
    main.append(act);
    foot.textContent = 'Говорят, после этого BIOS перестанет ругаться.';
    return;
  }

  sub.textContent = 'Сайт одного болтика. Вход только с болтиком. С целым.';
  const ul = el('ul');
  for (const [id, name] of PARTS) {
    const ok = got.includes(id);
    const li = el('li', ok ? 'got' : '');
    const text = el('div');
    text.append(el('b', '', ok ? name + ' — найдена' : '???'), el('small', '', ok ? 'Лежит у тебя в кармане.' : 'Ещё не найдена.'));
    li.append(el('span', 'ic', ok ? '✅' : '❓'), text);
    ul.append(li);
  }
  main.append(ul);
  foot.textContent = 'Где искать остальное, эта страница не знает. На форуме железячников знают больше. А страница сама увидит, когда ты что-нибудь найдёшь.';
}

render();
// прогресс меняется в соседних окнах ЖелезоOS — подхватываем без перезагрузки страницы
addEventListener('storage', e => { if (!e.key || e.key === 'zos:quest' || e.key === 'zos:boltDone') render(); });
addEventListener('focus', () => { if (state() !== drawn) render(); });
