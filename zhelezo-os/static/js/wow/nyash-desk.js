// Рабочий стол как папка терминала: документы гостя читаются и пишутся из nyash. Отдельный файл по правилу кеша.
import { bus, store } from '../util.js';
import { deskFiles, deskText, setDeskText, createFile } from '../deskfiles.js';

// имя на столе: без запретных знаков, не длиннее 40, регистр не важен — те же правила, что у самого стола (js/deskfiles.js)
const tidy = n => String(n).replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40).trim(), docs = () => deskFiles().filter(f => f.kind === 'txt'), byName = n => docs().find(f => f.name === n) || docs().find(f => f.name.toLowerCase() === String(n).toLowerCase());
// стол рисует и то, что не смог записать. Терминалу нужна правда: лежит ли это в хранилище
const stored = id => { const l = store.get('deskFiles', []); return Array.isArray(l) && l.some(f => f?.id === id); };
export const desk = {
  list: () => docs().map(f => f.name), has: n => !!byName(n),
  // тот же документ под другим именем: сам документ не трогаем
  rename(a, b) { const f = byName(a), g = byName(b); if (!f) return 'nofile'; if (!b || tidy(b) !== b) return 'name'; if (g && g !== f) { const t = deskText(f.id), was = deskText(g.id); if (!setDeskText(g.id, t) || deskText(g.id) !== t) { setDeskText(g.id, was); return 'full'; } bus.emit('deskfiles:drop', f.id); return stored(f.id) ? 'full' : ''; } bus.emit('deskfiles:rename', { id: f.id, name: b }); return (store.get('deskFiles', []) || []).find(q => q.id === f.id)?.name === b ? '' : 'full'; },
  read: n => { const f = byName(n); return f ? deskText(f.id) : null; },
  write(n, text) {
    if (text.length > 50000) return 'full'; let f = byName(n), made = false; if (!f && (!n || tidy(n) !== n)) return 'name';
    if (!f) {
      f = createFile('txt'); if (!f) return 'full'; made = true;
      // новый файл сразу предлагает себя переименовать: вписываем имя в это же поле, проверку и «(2)» стол сделает сам
      const inp = document.querySelector('.df-name'); if (inp) { inp.value = tidy(n); inp.blur(); }
    }
    if (stored(f.id) && setDeskText(f.id, text) && deskText(f.id) === text) return ''; if (made) bus.emit('deskfiles:drop', f.id); return 'full';
  },
  remove(n) { const f = byName(n); if (!f) return 'nofile'; bus.emit('deskfiles:drop', f.id); return stored(f.id) ? 'full' : ''; },
};
