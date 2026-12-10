// ЖелезоПочта: окно почтового клиента. Сами письма и их доставка — в mailbox.js
import { registerApp, dialog } from '../wm.js';
import { h, bus, sleep } from '../util.js';
import { tone, noise } from '../sound.js';
import { needCss, fill } from '../extra.js';
import { TPL, box, unread, markRead, removeMail, checkMail } from '../mailbox.js';

const fmtWhen = t => {
  const d = new Date(t), now = new Date();
  return d.toDateString() === now.toDateString()
    ? d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
};

registerApp({
  id: 'mail', title: 'ЖелезоПочта', icon: '✉️', w: 780, h: 520, color: 'lemon',
  render(body, win) {
    needCss();
    let folder = 'inbox', cur = null, busy = false;
    const folders = h('div', { class: 'ml-folders' });
    const list = h('div', { class: 'ml-list', role: 'listbox', 'aria-label': 'Письма' });
    const view = h('div', { class: 'ml-view' });
    const status = h('div', { class: 'ml-status', 'aria-live': 'polite' }, 'Готово');
    const btnGet = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--mint)' } }, '📥 Получить почту');
    const btnNew = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--ghost)' } }, '✏️ Написать');
    const btnDel = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--ghost)' }, disabled: true }, '🗑️ Удалить');
    const root = h('div', { class: 'ml' },
      h('div', { class: 'ml-bar' }, btnGet, btnNew, btnDel),
      h('div', { class: 'ml-main' }, folders, list, view), status);
    body.append(root);

    const inFolder = m => !!TPL[m.tpl].spam === (folder === 'spam');
    const items = () => box().filter(inFolder);

    function renderFolders() {
      const n = f => box().filter(m => !m.read && !!TPL[m.tpl].spam === (f === 'spam')).length;
      fill(folders, [['inbox', '📥', 'Входящие'], ['spam', '🗑️', 'Спам']].map(([id, ic, name]) =>
        h('button', { type: 'button', class: id === folder ? 'on' : '', onclick: () => { folder = id; cur = null; render(); } },
          h('span', {}, ic), h('span', { class: 'ml-fname' }, name), n(id) ? h('b', {}, String(n(id))) : null)));
      win.setTitle(unread() ? `ЖелезоПочта (${unread()})` : 'ЖелезоПочта');
    }

    function renderList() {
      const ms = items();
      fill(list, ms.length ? ms.map(m => {
        const T = TPL[m.tpl];
        return h('button', { type: 'button', role: 'option', 'aria-selected': String(m.id === cur), class: 'ml-item' + (m.read ? '' : ' new') + (m.id === cur ? ' on' : ''), onclick: () => openMail(m.id) },
          h('span', { class: 'ml-ico' }, T.icon), h('span', { class: 'ml-from' }, T.from), h('time', {}, fmtWhen(m.t)), h('span', { class: 'ml-subj' }, T.subj(m.d || {})));
      }) : h('p', { class: 'muted ml-none' }, folder === 'spam' ? 'Спама пока нет. Подозрительно.' : 'Писем нет. Попробуй «Получить почту».'));
    }

    function renderView() {
      const m = box().find(x => x.id === cur);
      btnDel.disabled = !m;
      root.classList.toggle('reading', !!m);
      if (!m) { fill(view, h('div', { class: 'ml-blank' }, h('div', {}, '✉️'), 'Выбери письмо слева')); return; }
      const T = TPL[m.tpl], d = m.d || {};
      const out = h('div', { class: 'ml-out', 'aria-live': 'polite' });
      const say = text => { out.textContent = text; };
      const acts = (T.acts ? T.acts(d) : []).map(a => {
        const b = h('button', { class: 'btn sm', type: 'button', style: { '--c': `var(--${a.c || 'mint'})` } }, a.label);
        b.addEventListener('click', async () => {
          if (b.disabled) return;
          b.disabled = true;
          try { await a.run({ say }); } catch { say('Что-то пошло не так. Почта, что с неё взять.'); }
          if (b.isConnected) b.disabled = false;
        });
        return b;
      });
      fill(view,
        h('button', { class: 'btn sm ml-back', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => { cur = null; render(); } }, '← К списку'),
        h('header', { class: 'ml-head' },
          h('h3', {}, T.subj(d)),
          h('div', {}, h('b', {}, T.from), ' ', h('span', { class: 'muted' }, `<${T.addr}>`)),
          h('div', { class: 'muted' }, new Date(m.t).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }))),
        T.spam ? h('div', { class: 'ml-warn' }, '⚠️ Письмо похоже на спам. Оно и есть спам.') : null,
        h('div', { class: 'ml-body' }, T.body(d).map(p => h('p', {}, p))),
        acts.length ? h('div', { class: 'ml-acts' }, acts) : null, out);
      view.scrollTop = 0;
    }

    function render() { renderFolders(); renderList(); renderView(); }
    function openMail(id) { cur = id; markRead(id); render(); }

    btnDel.addEventListener('click', () => { if (cur) { const id = cur; cur = null; removeMail(id); status.textContent = 'Письмо удалено. Насовсем: корзина занята болтиком.'; } });
    btnNew.addEventListener('click', () => dialog({ title: 'Новое письмо', icon: '🕊️', text: 'Исходящая почта не работает: почтовый голубь ушёл за кофе и не вернулся. Письма сюда только приходят.' }));
    btnGet.addEventListener('click', async () => {
      if (busy) return;
      busy = true; btnGet.disabled = true;
      status.textContent = 'Звоню на почтовый сервер… пииии-шшшш…';
      tone(1200, 0.18, { type: 'sine', vol: 0.05 }); tone(2100, 0.22, { type: 'sine', vol: 0.04, at: 0.22 }); noise(0.5, { vol: 0.04, at: 0.46, hp: 1500, lp: 4000 });
      await sleep(1300);
      const n = checkMail();
      if (status.isConnected) status.textContent = n ? 'Получено новых писем: 1' : 'Новых писем нет. Даже спама. Обидно.';
      busy = false; btnGet.disabled = false;
    });

    const off = bus.on('mail', render);
    render();
    return { cleanup: off, onArgs: a => { if (a && a.id && box().some(m => m.id === a.id)) { folder = TPL[box().find(m => m.id === a.id).tpl].spam ? 'spam' : 'inbox'; openMail(a.id); } } };
  },
});
