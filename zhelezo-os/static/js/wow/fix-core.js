// Ремонт ноутбуков на Верстаке: движок. Чистая логика без браузера: рисует fix-view.js, проверяет tools/test/fix.test.mjs.
// Случай — данные (js/wow/fix-<имя>.js, export default {...}), движок один на все. Правила безопасности живут здесь, а не в случаях:
// автор случая не может их забыть. Устройство случая — в шапке tools/test/fix.test.mjs и в образце fix-vhod.js.
//
// Состояние: { on: отсортированный список признаков, n: сколько сделано ходов, slips: сколько раз остановили, shown: сколько раз просили показать, log }.
// Признак — строка: что сделано ('newkey') или что узнано ('k:gate'). Питание — признаки dc (блок), bat (батарея), lab (лабораторный блок).
// Условие — список, где всё должно выполняться: 'a' — есть, '!a' — нет, 'a|!b' — хоть одно.
export const OHM = ['R', 'D', 'B'], LIVE = ['dc', 'bat', 'lab'];
// чем работают: V вольты · R омы · D диод · B прозвонка · eye микроскоп · hand палец · usb «Свисток» · iron паяльник и фен · tweez термопинцет ·
// stick деревянная палочка · lab лабораторный блок · la анализатор · prog программатор
export const TOOLS = ['V', 'R', 'D', 'B', 'eye', 'hand', 'usb', 'iron', 'tweez', 'stick', 'lab', 'la', 'prog'];
const COLD = new Set([...OHM, 'iron', 'tweez', 'prog']);              // этим под питанием не работают
export const ENDS = ['fixed', 'donor', 'none', 'work'], SIZES = ['L', 'M', 'S'];

const has = (s, f) => s.on.includes(f);
export const meets = (s, list) => (list || []).every(c => c.split('|').some(x => (x[0] === '!' ? !has(s, x.slice(1)) : has(s, x))));
export const live = s => LIVE.some(f => has(s, f));
export const begin = c => ({ on: [...new Set(c.init || [])].sort(), n: 0, slips: 0, shown: 0, log: [] });
const mix = (s, set = [], clear = []) => ({ ...s, on: [...new Set([...s.on.filter(f => !clear.includes(f)), ...set])].sort() });
const step = (s, line) => ({ ...s, n: s.n + 1, log: [...s.log, line].slice(-60) });
// В учебном случае (c.teach) первый «стоп» — часть урока: остаётся признак k:stop, и Сервер-тян о нём говорит
const stop = (c, s, say) => ({ s: { ...(c.teach ? mix(s, ['k:stop']) : s), slips: s.slips + 1 }, r: { kind: 'stop', say } });
const first = (s, list) => (list || []).find(x => meets(s, x.when));

const SAY = {
  ohm: 'Стоп. Омы и прозвонка — только без питания, иначе прибор соврёт или сгорит.',
  cold: 'Стоп. Под питанием не паяют и чип не читают. Сначала сними питание.',
  wet: 'Стоп! Плата мокрая или грязная. Включишь — дорожки сгорят под налётом. Сначала мойка и сушка.',
  lab: 'Стоп. Лабораторный блок подают на плату без своего питания: сними блок и батарею.',
  cc: 'Стоп. В линии CC напряжение с лабораторного блока не подают никогда: за ними сразу нежные микросхемы.',
  cpu: 'Стоп. В питания процессора, чипсета и памяти с лабораторного блока не подают никогда.',
  labno: 'Сюда лабораторный блок не подают: рабочее напряжение этой точки неизвестно. Только туда, где его знаешь, и ниже рабочего.',
};

// ------------------------------------------------------------------ ходы
// Прибор приложили к месту. → { s, r: { kind: 'read' | 'act' | 'early' | 'stop' | 'none', text?, say, id?, play? } }
export function use(c, s, tool, at) {
  const spot = c.spots.find(x => x.id === at && meets(s, x.show));
  if (!spot || !TOOLS.includes(tool)) return { s, r: { kind: 'none', say: '' } };
  if (live(s) && COLD.has(tool)) return stop(c, s, OHM.includes(tool) ? SAY.ohm : SAY.cold);
  if (tool === 'lab') {
    if (spot.ban) return stop(c, s, SAY[spot.ban]);
    if (live(s)) return stop(c, s, SAY.lab);
    if (!c.acts.some(a => a.tool === 'lab' && a.at === at)) return stop(c, s, SAY.labno);
  }
  const a = c.acts.find(x => x.tool === tool && x.at === at && meets(s, x.show));
  if (a) return act(c, s, a.id);
  const r = c.reads.find(x => x.tool === tool && x.at === at && meets(s, x.when));
  if (r) return { s: step(mix(s, r.set), { t: 'read', tool, at, text: r.text || '' }), r: { kind: 'read', text: r.text || '', say: r.say || '' } };
  return { s, r: tool === 'V' && !live(s) ? { kind: 'none', text: '0 В', say: 'Ноль: питания на плате нет.' } : { kind: 'none', say: 'Здесь этим прибором ничего не узнать.' } };
}
// Действие: кнопкой или прибором. ok: false — мини-игра не удалась (act.play), тогда отвечает act.miss
export function act(c, s, id, ok = true) {
  const a = c.acts.find(x => x.id === id);
  if (!a || !meets(s, a.show)) return { s, r: { kind: 'none', say: '' } };
  if (live(s) && (a.cold || COLD.has(a.tool))) return stop(c, s, SAY.cold);
  if (a.tool === 'lab' && live(s)) return stop(c, s, SAY.lab);
  if (has(s, 'wet') && (a.set || []).some(f => LIVE.includes(f))) return stop(c, s, SAY.wet);
  if (!meets(s, a.need)) { const e = first(s, a.early) || { say: 'Рано. Сначала выясни, зачем это делать.' }; return { s: e.set ? mix(s, e.set) : s, r: { kind: 'early', id, say: e.say } }; }
  if (!ok) return { s: { ...s, n: s.n + 1 }, r: { kind: 'early', id, say: a.miss || 'Не вышло. Ещё раз.' } };
  const out = first(s, a.out) || a;
  return { s: step(mix(s, [...(a.set || []), ...(out === a ? [] : out.set || [])], a.clear), { t: 'act', id }), r: { kind: 'act', id, text: out.text || '', say: out.say || '', fx: out.fx || a.fx || '' } };
}
// Питание: f — dc или bat. В случае: power: { dc: { name, on: [{ when, say, set }], off, stop: [{ when, say }] } }
export function power(c, s, f, up = !has(s, f)) {
  const p = c.power?.[f];
  if (!p || up === has(s, f)) return { s, r: { kind: 'none', say: '' } };
  if (!up) return { s: mix(s, [], [f]), r: { kind: 'power', say: p.off || 'Питание снято.' } };
  if (has(s, 'wet')) return stop(c, s, SAY.wet);
  const no = first(s, p.stop);
  if (no) return stop(c, s, no.say);
  const q = mix(s, [f]), got = first(q, p.on);
  return { s: step(mix(q, got?.set), { t: 'power', id: f }), r: { kind: 'power', say: got?.say || '', fx: got?.fx || '' } };
}
// кнопки под платой: действия без места
export const buttons = (c, s) => c.acts.filter(a => !a.at && meets(s, a.show));
export const spots = (c, s, view) => c.spots.filter(x => (!view || (x.view || 'main') === view) && meets(s, x.show));
export const won = (c, s) => meets(s, c.win);

// ------------------------------------------------------------------ Сервер-тян: одна точка за раз
// Шаг: { ask, tool + at | act | power, pow?: 'dc' | 'bat' | 'off', when?, done: [условие] }. Нужный — первый, который не сделан и уместен.
// Мешает питание — сперва просит его снять или дать. trap — урок на ошибке: о питании заранее не предупреждает.
// → { ask, tool?, at?, act?, power?, up?, i, of } или null
export function guide(c, s) {
  const i = c.steps.findIndex(x => meets(s, x.when) && !meets(s, x.done));
  if (i < 0) return null;
  if (c.steps[i].power) return { ask: c.steps[i].ask, power: c.steps[i].power, up: !has(s, c.steps[i].power), i, of: c.steps.length };
  const x = c.steps[i], of = c.steps.length, a = x.act ? c.acts.find(y => y.id === x.act) : c.acts.find(y => y.tool === x.tool && y.at === x.at && meets(s, y.show));
  const pow = x.pow || (COLD.has(x.tool) || x.tool === 'lab' || a?.cold || COLD.has(a?.tool) ? 'off' : '');
  const extra = pow && !x.trap && LIVE.find(f => f !== pow && has(s, f) && c.power?.[f]);
  if (extra) return { ask: `Сначала сними ${extra === 'dc' ? 'блок питания' : 'батарею'}.`, power: extra, up: false, i, of };
  if (pow && pow !== 'off' && !has(s, pow)) return { ask: pow === 'dc' ? 'Подключи блок питания.' : 'Подключи батарею.', power: pow, up: true, i, of };
  return { ask: x.ask, ...(x.trap ? { trap: true } : null), ...(x.act ? { act: x.act } : { tool: x.tool, at: x.at }), i, of };
}
// сделать то, о чём она просит
export const follow = (c, s, g) => (g.power ? power(c, s, g.power, g.up) : g.act ? act(c, s, g.act) : use(c, s, g.tool, g.at));
// попросили показать точку: подсказка стоит надбавки «сам»
export const show = s => ({ ...s, shown: s.shown + 1 });

// ------------------------------------------------------------------ деньги и итог
// base — сколько платят за такой ранг. Не починили — платят за диагностику, половину. Ни разу не просил показать — четверть сверху
export const fee = (c, s, base) => Math.max(1, Math.round(base * (c.end === 'fixed' ? 1 : 0.5) * (s.shown || c.teach ? 1 : 1.25)));
// «твой ход» и «как было»: строки карточки, подходящие этому прохождению
export const compare = (c, s) => (c.real?.both || []).filter(x => meets(s, x.when)).map(x => ({ you: x.you, was: x.was }));

// ------------------------------------------------------------------ все ходы, какие сейчас можно сделать: для проверок и клавиатуры
export function moves(c, s) {
  const list = [];
  for (const x of spots(c, s)) for (const tool of TOOLS) if (c.reads.some(r => r.tool === tool && r.at === x.id) || c.acts.some(a => a.tool === tool && a.at === x.id && meets(s, a.show))) list.push({ tool, at: x.id });
  for (const a of buttons(c, s)) list.push({ act: a.id });
  for (const f of Object.keys(c.power || {})) list.push({ power: f, up: !has(s, f) });
  return list;
}
