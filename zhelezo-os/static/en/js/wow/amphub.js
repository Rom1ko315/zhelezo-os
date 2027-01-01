





import { bus } from '../util.js';
import { open } from '../wm.js';
import { cleanTrack } from './kit-core.js';

let drv = null;             
let builtin = () => [];
let voice = null, voiceSad = false;
const providers = [];

function driver() {
  const w = open('player');       
  if (!w || !drv) throw new Error('ChipAmp failed to open');
  return drv;
}

export const amphub = {
  
  
  
  tap: () => drv?.node() || null,
  
  now: () => drv?.now() || null,

  
  tracks: () => builtin().map(({ title, bpm, lead, bass, drums }) => ({ title, bpm, lead, bass, drums })),
  
  
  
  addTracks(provider) {
    providers.push(provider);
    amphub.refresh();
    return () => { const i = providers.indexOf(provider); if (i >= 0) providers.splice(i, 1); amphub.refresh(); };
  },
  refresh() { bus.emit('amp:tracks'); },

  
  
  play(track) {
    const t = cleanTrack(typeof track === 'string' ? amphub.tracks().find(x => x.title === track) : track);
    if (!t) return false;
    driver().playTrack(t);
    return true;
  },
  
  
  playBuffer(audioBuffer, { title = 'My recording', chain = null } = {}) {
    driver().playBuffer(audioBuffer, { title: String(title).slice(0, 80), chain });
  },
  stop() { drv?.stop(); },

  
  
  
  setVoice(fn) { voice = typeof fn === 'function' ? fn : null; voiceSad = false; },
};


export const ampBuiltin = fn => { builtin = fn; };
export function ampAttach(d) { drv = d; }
export function ampDetach(d) { if (drv !== d) return; drv = null; bus.emit('amp:tap', null); bus.emit('amp:state', null); }
export const ampSections = () => providers.flatMap(p => {
  try { return [{ id: String(p.id), label: String(p.label), tracks: p.list().map(cleanTrack).filter(Boolean) }]; } catch (e) { console.warn('amphub: a tune section isn\'t responding', e); return []; }
}).filter(s => s.tracks.length);

export function ampVoice(ctx, note, out) {
  if (!voice) return false;
  try { return voice(ctx, note, out) !== false; } catch (e) {
    if (!voiceSad) { voiceSad = true; console.warn('amphub: the substitute voice broke, playing the usual one', e); }
    return false;
  }
}
