// Звуковой узел ЧипАмпа. Сам движок живёт в окне (js/apps/player.js); здесь — то, через что к нему подключаются другие:
// осциллограф слушает выход, лампы мигают в такт, Студия приносит свои мелодии, дисководы играют вместо синтезатора.
// События шины:
//   amp:tap    AudioNode | null     выход появился или пропал (окно закрыли)
//   amp:state  как amphub.now()     заиграло, остановилось, сменилось
//   amp:step   { when, step, dur, kick, snare, hat, lead, bass, title }   каждая восьмая мелодии, в момент звучания
import { bus } from '../util.js';
import { open } from '../wm.js';
import { cleanTrack } from './kit-core.js';

let drv = null;             // окно ЧипАмпа, пока открыто: { node(), now(), playTrack(t), playBuffer(buf, opts), stop() }
let builtin = () => [];
let voice = null, voiceSad = false;
const providers = [];

function driver() {
  const w = open('player');       // уже открыт — просто выйдет вперёд
  if (!w || !drv) throw new Error('ЧипАмп не открылся');
  return drv;
}

export const amphub = {
  // Выход ЧипАмпа (стерео, после громкости плеера, до общего «звук выключен») или null: окно закрыто или ещё ничего не играло.
  // Подключай к нему свой анализатор: tap.connect(мой); уходя — tap.disconnect(мой), а не disconnect() без аргумента.
  // Claude FM играет внутри YouTube, её здесь не слышно.
  tap: () => drv?.node() || null,
  // { playing, kind: 'chip' | 'radio' | 'yt' | 'buffer', title, time, duration } или null, если окно закрыто
  now: () => drv?.now() || null,

  // Встроенные мелодии, копии: [{ title, bpm, lead, bass, drums }]. Секретная появляется, только когда гость её заслужил
  tracks: () => builtin().map(({ title, bpm, lead, bass, drums }) => ({ title, bpm, lead, bass, drums })),
  // Свой раздел в списке ЧипАмпа: { id: 'studio', label: '🎛️ Студия', list: () => [{ id?, title, bpm, lead, bass, drums }] }.
  // Список спрашивается заново после amphub.refresh(); если правленая мелодия играет, она меняется на ходу.
  // Возвращает функцию, которая раздел убирает.
  addTracks(provider) {
    providers.push(provider);
    amphub.refresh();
    return () => { const i = providers.indexOf(provider); if (i >= 0) providers.splice(i, 1); amphub.refresh(); };
  },
  refresh() { bus.emit('amp:tracks'); },

  // Открыть ЧипАмп и сыграть: мелодию целиком ({ title, bpm, lead, bass, drums }) или название встроенной. false — мелодия не годится.
  // Это и playBuffer зови из клика гостя: без него браузер не даст звук
  play(track) {
    const t = cleanTrack(typeof track === 'string' ? amphub.tracks().find(x => x.title === track) : track);
    if (!t) return false;
    driver().playTrack(t);
    return true;
  },
  // Открыть ЧипАмп и сыграть запись гостя (AudioBuffer из decodeAudioData). Пауза помнит место, стоп перематывает в начало.
  // chain(ctx) → { input, output, dispose? } — необязательный фильтр между записью и выходом; крутить его ручки можно на ходу
  playBuffer(audioBuffer, { title = 'Своя запись', chain = null } = {}) {
    driver().playBuffer(audioBuffer, { title: String(title).slice(0, 80), chain });
  },
  stop() { drv?.stop(); },

  // Подменить голоса мелодий: fn(ctx, { f, t, dur, kind, part }, out). part: 'lead' | 'bass' | 'drum'; f — частота, у ударных null;
  // kind — форма волны ('square', 'triangle') или ударный ('k', 'h', 's'); t — когда по часам ctx, dur — сколько секунд.
  // Своё подключай к out (ручка этой мелодии: «стоп» её глушит). Вернула false — ноту сыграет обычный синтезатор. null — вернуть всё как было.
  setVoice(fn) { voice = typeof fn === 'function' ? fn : null; voiceSad = false; },
};

// ------------------------------------------------------------------ только для js/apps/player.js
export const ampBuiltin = fn => { builtin = fn; };
export function ampAttach(d) { drv = d; }
export function ampDetach(d) { if (drv !== d) return; drv = null; bus.emit('amp:tap', null); bus.emit('amp:state', null); }
export const ampSections = () => providers.flatMap(p => {
  try { return [{ id: String(p.id), label: String(p.label), tracks: p.list().map(cleanTrack).filter(Boolean) }]; } catch (e) { console.warn('amphub: раздел мелодий не отвечает', e); return []; }
}).filter(s => s.tracks.length);
// true — ноту взяла на себя подмена
export function ampVoice(ctx, note, out) {
  if (!voice) return false;
  try { return voice(ctx, note, out) !== false; } catch (e) {
    if (!voiceSad) { voiceSad = true; console.warn('amphub: подменный голос сломался, играет обычный', e); }
    return false;
  }
}
