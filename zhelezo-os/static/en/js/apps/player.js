
import { registerApp } from '../wm.js';
import { h, store, toast, bus as busEv } from '../util.js';
import { initAudio, audio, isMuted } from '../sound.js';
import { unlock } from '../achievements.js';
import { boltHome, hasPaw, findPaw } from '../os12.js';
import { ampBuiltin, ampAttach, ampDetach, ampSections, ampVoice } from '../wow/amphub.js';


const TRACKS = [
  { title: 'Fans at Dawn', bpm: 118,
    lead: 'A4 C5 E5 A5 G5 E5 C5 E5  F4 A4 C5 F5 E5 C5 A4 C5  G4 B4 D5 G5 F5 D5 B4 D5  E5 - - - G#4 - B4 -  A4 C5 E5 A5 B5 A5 G5 E5  F5 - E5 - D5 - C5 -  D5 E5 F5 D5 B4 - G#4 -  A4 - - - . . . .',
    bass: 'A2 - A3 - A2 - A3 -  F2 - F3 - F2 - F3 -  G2 - G3 - G2 - G3 -  E2 - E3 - E2 - E3 -  A2 - A3 - A2 - A3 -  F2 - F3 - G2 - G3 -  D2 - D3 - E2 - E3 -  A2 - A3 - A2 . . .',
    drums: 'k.h.s.h.k.k.s.h.' },
  { title: 'BIOS Blues', bpm: 96,
    lead: 'C5 - Eb5 F5 F#5 G5 - Bb5  G5 - - - Eb5 C5 - .  F5 - Ab5 Bb5 B5 C6 - Bb5  G5 - - - F5 Eb5 C5 .  G5 - Bb5 C6 - Bb5 G5 F5  Eb5 F5 Eb5 C5 - - - .',
    bass: 'C3 E3 G3 A3 Bb3 A3 G3 E3  C3 E3 G3 A3 Bb3 A3 G3 E3  F2 A2 C3 D3 Eb3 D3 C3 A2  C3 E3 G3 A3 Bb3 A3 G3 E3  G2 B2 D3 F3 F2 A2 C3 Eb3  C3 - G2 - C3 . . .',
    drums: 'k.h.s.hhk.h.s.h.' },
  { title: 'Leftover Bolt (8-bit mix)', bpm: 140,
    lead: 'C5 E5 G5 E5 C6 - G5 -  A5 G5 E5 C5 D5 - - -  F5 A5 C6 A5 G5 E5 C5 E5  D5 - G4 - B4 - D5 -  C5 E5 G5 E5 C6 - E6 -  D6 C6 B5 A5 G5 - E5 -  F5 E5 D5 C5 B4 C5 D5 G4  C5 - - - C6 - . .',
    bass: 'C3 C4 C3 C4 C3 C4 C3 C4  A2 A3 A2 A3 F2 F3 F2 F3  F2 F3 F2 F3 C3 C4 C3 C4  G2 G3 G2 G3 G2 G3 G2 G3  C3 C4 C3 C4 C3 C4 C3 C4  G2 G3 G2 G3 C3 C4 C3 C4  F2 F3 G2 G3 G2 G3 G2 G3  C3 - C3 - C3 . . .',
    drums: 'k.hsk.hsk.hsk.ss' },
  { title: 'Lullaby for Server-tan', bpm: 76,
    lead: 'E5 - D5 - C5 - G4 -  A4 - C5 - G4 - - -  E5 - F5 - G5 - E5 -  D5 - - - . . . .  C5 - E5 - D5 - A4 -  B4 - G4 - A4 - - -  F4 - A4 - G4 - B4 -  C5 - - - - - . .',
    bass: 'C3 - G3 - C3 - G3 -  F2 - C3 - E2 - C3 -  A2 - E3 - C3 - G3 -  G2 - D3 - G2 - D3 -  A2 - E3 - F2 - C3 -  G2 - D3 - A2 - E3 -  F2 - C3 - G2 - D3 -  C3 - G2 - C3 - . .',
    drums: '................' },
  { title: 'Overheat', bpm: 150,
    lead: 'E5 G5 B5 E6 D6 B5 G5 B5  C6 - B5 - A5 - G5 -  F#5 A5 D6 F#6 E6 D6 A5 D6  B5 - - - . B5 A5 G5  E5 G5 B5 E6 D6 B5 G5 B5  C6 - E6 - D6 - C6 -  B5 A5 G5 F#5 G5 A5 B5 D#5  E5 - - - E6 - . .',
    bass: 'E2 E3 E2 E3 E2 E3 E2 E3  C2 C3 C2 C3 C2 C3 C2 C3  D2 D3 D2 D3 D2 D3 D2 D3  B1 B2 B1 B2 B1 B2 D#2 F#2  E2 E3 E2 E3 E2 E3 E2 E3  C2 C3 C2 C3 A1 A2 A1 A2  B1 B2 B1 B2 B1 B2 B1 B2  E2 - E3 - E2 . . .',
    drums: 'k.hsk.hsk.hskhsh' },
  { title: 'Defrag', bpm: 110,
    lead: 'F5 - A5 - C6 - A5 -  G5 A5 Bb5 - A5 G5 F5 -  D5 - F5 - A5 - G5 F5  E5 - - - C5 - - -  F5 - A5 - C6 - D6 C6  Bb5 - A5 - G5 - F5 G5  A5 - G5 - E5 - C5 E5  F5 - - - . . . .',
    bass: 'F2 C3 F3 C3 F2 C3 F3 C3  Bb1 F2 Bb2 F2 C2 G2 C3 G2  D2 A2 D3 A2 D2 A2 D3 A2  C2 G2 C3 G2 C2 G2 C3 G2  F2 C3 F3 C3 F2 C3 F3 C3  Bb1 F2 Bb2 F2 Bb1 F2 Bb2 F2  C2 G2 C3 G2 C2 G2 E2 G2  F2 - C2 - F2 . . .',
    drums: 'k.h.s.h.k.hks.h.' },
  { title: 'Blue Screen (lo-fi)', bpm: 84,
    lead: 'E5 - - G5 - A5 - -  . . C6 - B5 - G5 -  A5 - - - E5 - D5 -  C5 - - - - - . .  D5 - - F5 - A5 - -  . . C6 - B5 - A5 -  G5 - E5 - D5 - B4 -  C5 - - - . . . .',
    bass: 'F2 - C3 - E3 - C3 -  E2 - B2 - D3 - B2 -  A2 - E3 - G3 - E3 -  A2 - E3 - G3 - E3 -  D2 - A2 - C3 - A2 -  G2 - D3 - F3 - D3 -  E2 - B2 - D3 - G#2 -  A2 - E3 - A3 - . .',
    drums: 'k...s..kk.k.s...' },
  { title: 'Max RPM', bpm: 160,
    lead: 'D5 F#5 A5 D6 A5 F#5 D5 F#5  E5 G5 B5 E6 B5 G5 E5 G5  F#5 A5 D6 F#6 D6 A5 F#5 A5  G5 - F#5 - E5 - A4 -  D5 F#5 A5 D6 A5 F#5 D5 F#5  B4 D5 G5 B5 G5 D5 B4 D5  A4 C#5 E5 A5 G5 E5 C#5 E5  D5 - D6 - D5 . . .',
    bass: 'D2 D3 D2 D3 D2 D3 D2 D3  E2 E3 E2 E3 E2 E3 E2 E3  F#2 F#3 F#2 F#3 F#2 F#3 F#2 F#3  G2 G3 G2 G3 A2 A3 A2 A3  D2 D3 D2 D3 D2 D3 D2 D3  G2 G3 G2 G3 G2 G3 G2 G3  A2 A3 A2 A3 A2 A3 A2 A3  D2 - D3 - D2 . . .',
    drums: 'kkhsk.hskkhsk.hs' },
  { title: 'Waiting for POST', bpm: 100,
    lead: 'C5 Eb5 G5 C6 G5 Eb5 C5 Eb5  Ab4 C5 Eb5 Ab5 Eb5 C5 Ab4 C5  Bb4 D5 F5 Bb5 F5 D5 Bb4 D5  G4 B4 D5 G5 F5 D5 B4 G4  C5 Eb5 G5 C6 D6 Eb6 D6 C6  Ab5 - G5 - F5 - Eb5 -  D5 - Eb5 - F5 - B4 -  C5 - - - . . . .',
    bass: 'C3 - C3 - C3 - C3 -  Ab2 - Ab2 - Ab2 - Ab2 -  Bb2 - Bb2 - Bb2 - Bb2 -  G2 - G2 - G2 - G2 -  C3 - C3 - C3 - C3 -  F2 - F2 - Ab2 - Ab2 -  G2 - G2 - G2 - G2 -  C3 - G2 - C2 - . .',
    drums: 'k...h...s...h...' },
];


const BONUS = { title: 'The Ballad of the Leftover Bolt (8-bit VIP) 🔩', bpm: 92,
  lead: 'E5 - G5 - C6 - B5 A5  G5 - - - E5 - D5 -  F5 - A5 - C6 - B5 A5  G5 - - - . . G5 A5  B5 - A5 G5 E5 - G5 -  A5 - G5 E5 D5 - C5 D5  E5 - G5 - D5 - B4 -  C5 - - - C6 - . .',
  bass: 'C3 G3 C4 G3 C3 G3 C4 G3  A2 E3 A3 E3 A2 E3 A3 E3  F2 C3 F3 C3 F2 C3 F3 C3  G2 D3 G3 D3 G2 D3 G3 D3  E2 B2 E3 B2 A2 E3 A3 E3  F2 C3 F3 C3 G2 D3 G3 D3  C3 G3 C4 G3 G2 D3 G3 D3  C3 - G2 - C3 . . .',
  drums: 'k...h...s...h.k.' };





const RP = 'https://stream.radioparadise.com/';
const STATIONS = [
  { title: 'Radio Paradise', note: 'eclectic, but tasteful', url: RP + 'mp3-128', by: 'Radio Paradise' },
  { title: 'RP Mellow', note: 'mellow mix', url: RP + 'mellow-128', by: 'Radio Paradise' },
  { title: 'RP Rock', note: 'rock mix', url: RP + 'rock-128', by: 'Radio Paradise' },
  { title: 'RP Global', note: 'music from around the world', url: RP + 'global-128', by: 'Radio Paradise' },
  { title: 'RP Beyond', note: 'beyond the usual', url: RP + 'beyond-128', by: 'Radio Paradise' },
  { title: 'RP Serenity', note: 'peace and quiet', url: RP + 'serenity', by: 'Radio Paradise' },
  { title: 'RP Velvet', note: 'velvet mix', url: RP + 'velvet-128', by: 'Radio Paradise' },
  { title: 'RP Parasoul', note: 'soul mix', url: RP + 'parasoul-128', by: 'Radio Paradise' },
  { title: 'RP KFAT', note: 'the KFAT mix', url: RP + 'kfat-128', by: 'Radio Paradise' },
];



const CLAUDE_FM = { title: 'Claude FM', note: 'lo-fi to code to · YouTube', yt: 'tRsQsTMvPNg', link: 'https://clau.de/radio', by: 'Anthropic' };
const YT_ORIGIN = 'https://www.youtube-nocookie.com';
const GUEST = '📼 Just plugged in';

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function freq(tok) {
  const m = /^([A-G])(#|b)?(\d)$/.exec(tok);
  if (!m) return null;
  const midi = 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return 440 * Math.pow(2, (midi - 69) / 12);
}
function parse(str) {
  const toks = str.trim().split(/\s+/), ev = [];
  toks.forEach((t, i) => {
    const f = freq(t);
    if (f) { let len = 1; while (toks[i + len] === '-') len++; ev[i] = { f, len }; }
  });
  return { ev, len: toks.length };
}


const builtin = () => (boltHome() ? [...TRACKS, BONUS] : TRACKS);
ampBuiltin(builtin);

registerApp({
  id: 'player', title: 'ChipAmp', icon: '🎵', w: 460, h: 620, color: 'grape',
  render(body) {
    
    const chip = t => { const L = parse(t.lead), B = parse(t.bass); return { ...t, L, B, len: Math.max(L.len, B.len, Math.ceil(t.drums.length / 2)) }; };
    const own = builtin().map(t => ({ kind: 'chip', t: chip(t), key: 'chip:' + t.title }));
    
    let guest = null;
    const build = () => [
      ...own,
      ...ampSections().flatMap(s => s.tracks.map(t => ({ kind: 'chip', sec: s.label, t: chip(t), key: `own:${s.id}:${t.id || t.title}` }))),
      ...(guest ? [guest] : []),
      { kind: 'yt', st: CLAUDE_FM, key: 'yt:claudefm' },
      ...STATIONS.map(st => ({ kind: 'radio', st, key: 'radio:' + st.url })),
    ];
    let items = build();
    const audioEl = new Audio(); audioEl.crossOrigin = 'anonymous'; audioEl.preload = 'none';
    let radioSrc = null, ytFrame = null;
    const saved = store.get('ampSel', null);
    let cur = Math.max(0, items.findIndex(it => it.key === saved)), playing = false, step = 0, nextT = 0, sched = 0, t0 = 0, raf = 0;
    let vol = store.get('ampVol', 0.7);
    const timeEl = h('div', { class: 'amp-time' }, '00:00');
    const titleEl = h('div', { class: 'amp-title' }, h('span', {}, ''));
    const cv = h('canvas');
    const ytBox = h('div', { class: 'amp-yt', hidden: true });
    const btnPlay = h('button', { class: 'btn', type: 'button', 'aria-label': 'Play' }, '▶');
    const range = h('input', { type: 'range', min: '0', max: '1', step: '0.01', value: String(vol), 'aria-label': 'Volume' });
    const list = h('ul', { class: 'amp-list' });
    
    let pawT = 0;
    const pawBtn = h('button', { class: 'amp-paw', type: 'button', hidden: true, title: 'Someone left a print…', 'aria-label': 'A cat\'s paw print' }, '🐾');
    pawBtn.addEventListener('click', () => { pawBtn.hidden = true; findPaw('amp'); });
    const showPaw = () => { if (!hasPaw('amp')) pawBtn.hidden = false; };
    body.append(h('div', { class: 'amp' },
      h('div', { class: 'amp-lcd' }, timeEl, titleEl, cv, ytBox, pawBtn),
      h('div', { class: 'amp-ctl' },
        h('button', { class: 'btn', type: 'button', 'aria-label': 'Previous', onclick: () => go(-1) }, '⏮'),
        btnPlay,
        h('button', { class: 'btn', type: 'button', 'aria-label': 'Stop', onclick: stop }, '⏹'),
        h('button', { class: 'btn', type: 'button', 'aria-label': 'Next', onclick: () => go(1) }, '⏭'),
        h('span', {}, '🔈'), range),
      list,
      h('small', { class: 'amp-foot' }, 'The chiptunes were written for IronOS and are synthesized right in your browser. The radio is live channels from Radio Paradise, a listener-supported station. Claude FM is Anthropic\'s lo-fi stream on YouTube.')));

    let bus = null, analyser = null;
    function ensure() {
      const ctx = initAudio(); if (!ctx) return null;
      const { master } = audio();
      if (!bus) {
        bus = ctx.createGain(); bus.gain.value = vol;
        bus.channelCount = 2; bus.channelCountMode = 'explicit';      
        analyser = ctx.createAnalyser(); analyser.fftSize = 128;
        bus.connect(analyser); analyser.connect(master);
        busEv.emit('amp:tap', bus);
      }
      return ctx;
    }
    function select(i) { cur = i; if (items[i] !== guest) store.set('ampSel', items[i].key); }      
    function renderList() {
      const row = (it, i) => h('li', { class: i === cur ? 'on' : '' },
        h('button', { type: 'button', onclick: () => { select(i); restart(); } },
          it.kind === 'chip'
            ? [h('span', { class: 'amp-name' }, `${numOf(i)}. ${it.t.title}`), h('span', {}, fmt(chipLen(it.t)))]
            : it.kind === 'buffer' ? [h('span', { class: 'amp-name' }, `📼 ${it.title}`), h('span', {}, fmt(it.buf.duration))]
            : [h('span', { class: 'amp-name' }, `${it.kind === 'yt' ? '🎧' : '📻'} ${it.st.title}`), h('span', { class: 'amp-note' }, it.st.note)]));
      const sec = (label, kind) => [h('li', { class: 'amp-sec' }, label), ...items.map((it, i) => it.kind === kind && !it.sec ? row(it, i) : null).filter(Boolean)];
      const more = [...new Set(items.map(it => it.sec).filter(Boolean))].flatMap(s => [h('li', { class: 'amp-sec' }, s), ...items.map((it, i) => it.sec === s ? row(it, i) : null).filter(Boolean)]);
      const locked = boltHome() ? [] : [h('li', { class: 'amp-locked' }, h('button', { type: 'button',
        onclick: () => toast({ icon: '🔒', title: 'Secret track', text: 'It only plays for someone who has put together one very important bolt.' }) },
      h('span', { class: 'amp-name' }, `${TRACKS.length + 1}. 🔒 ???`), h('span', {}, '--:--')))];
      list.replaceChildren(...sec('🎹 Chiptune', 'chip'), ...locked, ...more, ...sec('✳️ Claude FM', 'yt'), ...sec('📻 Internet Radio', 'radio'));
      showCur();
      const it = items[cur];
      titleEl.firstChild.textContent = it.kind === 'chip'
        ? `${numOf(cur)}. ${it.t.title} *** ${it.t.bpm} BPM *** ChipAmp, it really whips the llama's… er, the bolt's thread ***`
        : it.kind === 'buffer' ? `📼 ${it.title} *** your own recording, never sent anywhere ***`
        : `${it.kind === 'yt' ? '🎧' : '📻'} ${it.st.title} — ${it.st.note} *** LIVE *** ${it.st.by} *** `;
    }
    function showCur() {
      const on = list.querySelector('li.on');
      if (on) list.scrollTop = Math.max(0, Math.min(list.scrollTop, on.offsetTop - 28), on.offsetTop + on.offsetHeight - list.clientHeight);
    }
    
    const mates = i => items.flatMap((it, j) => (it.kind === 'chip' && it.sec === items[i].sec ? [j] : []));
    const numOf = i => mates(i).indexOf(i) + 1;
    const chipLen = t => t.len * 60 / t.bpm / 2 * 3;
    const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

    
    function ytCmd(func, args = []) {
      try { ytFrame?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), YT_ORIGIN); } catch {  }
    }
    function ytSync() { ytCmd('setVolume', [Math.round(vol * 100)]); ytCmd(isMuted() ? 'mute' : 'unMute'); }
    function ytStart(st) {
      ytFrame = h('iframe', {
        title: `${st.title} — live stream`, allow: 'autoplay; encrypted-media; picture-in-picture', allowfullscreen: true,
        referrerpolicy: 'strict-origin-when-cross-origin',
        src: `${YT_ORIGIN}/embed/${st.yt}?autoplay=1&enablejsapi=1&playsinline=1&rel=0&origin=${encodeURIComponent(location.origin)}`,
      });
      ytFrame.addEventListener('load', () => { ytSync(); setTimeout(ytSync, 1500); });
      ytBox.replaceChildren(ytFrame,
        h('a', { class: 'amp-yt-link', href: st.link, target: '_blank', rel: 'noopener' }, 'Not playing? Open on YouTube ↗'));
      ytBox.hidden = false; cv.hidden = true;
    }
    function ytStop() { ytFrame = null; ytBox.replaceChildren(); ytBox.hidden = true; cv.hidden = false; }

    
    
    let deck = null, deckOwn = false;
    function hush() {
      const d = deck;
      if (!d) return;
      deck = null;
      d.gain.setTargetAtTime(0, audio().ctx.currentTime, 0.015);
      setTimeout(() => d.disconnect(), 200);
    }
    function voice(ctx, f, t, dur, type, v) {
      if (ampVoice(ctx, { f, t, dur, kind: type, part: type === 'square' ? 'lead' : 'bass' }, deck)) return;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(v, t + 0.01);
      g.gain.setValueAtTime(v, t + Math.max(0.02, dur - 0.05));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(deck); o.start(t); o.stop(t + dur + 0.02);
    }
    function drum(ctx, kind, t) {
      if (ampVoice(ctx, { f: null, t, dur: kind === 'k' ? 0.15 : kind === 'h' ? 0.04 : 0.12, kind, part: 'drum' }, deck)) return;
      const { noiseBuf } = audio();
      if (kind === 'k') {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
        g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
        o.connect(g).connect(deck); o.start(t); o.stop(t + 0.16);
      } else {
        const s = ctx.createBufferSource(); s.buffer = noiseBuf;
        const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = kind === 'h' ? 7000 : 1500;
        const g = ctx.createGain(), d = kind === 'h' ? 0.04 : 0.12;
        g.gain.setValueAtTime(kind === 'h' ? 0.12 : 0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
        s.connect(f).connect(g).connect(deck); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.01);
      }
    }
    
    const beats = new Set();
    function beat(ctx, step) {
      const id = setTimeout(() => { beats.delete(id); busEv.emit('amp:step', step); }, Math.max(0, step.when - ctx.currentTime + Math.min(0.3, ctx.outputLatency || 0)) * 1000);
      beats.add(id);
    }
    function scheduler() {
      const ctx = audio().ctx, tr = items[cur].t;
      const sp = 60 / tr.bpm / 2;               
      
      const late = ctx.currentTime - nextT;
      if (late > 0.1) { const n = Math.ceil((late + 0.05) / sp); nextT += n * sp; step += n; }
      while (nextT < ctx.currentTime + 0.15) {
        const iL = step % tr.L.len, iB = step % tr.B.len;
        const l = tr.L.ev[iL], b = tr.B.ev[iB];
        if (l) voice(ctx, l.f, nextT, l.len * sp * 0.95, 'square', 0.07);
        if (b) voice(ctx, b.f, nextT, b.len * sp * 0.9, 'triangle', 0.22);
        const half = sp / 2, dr = tr.drums;
        const d1 = dr[(step * 2) % dr.length], d2 = dr[(step * 2 + 1) % dr.length];
        if (d1 !== '.') drum(ctx, d1, nextT);
        if (d2 !== '.') drum(ctx, d2, nextT + half);
        const d = d1 + d2;
        beat(ctx, { when: nextT, step, dur: sp, kick: d.includes('k'), snare: d.includes('s'), hat: d.includes('h'), lead: l ? l.f : null, bass: b ? b.f : null, title: tr.title });
        nextT += sp; step++;
        if (step >= tr.len * 3) { const m = mates(cur); select(m[(m.indexOf(cur) + 1) % m.length]); restart(); return; }    
      }
    }
    function play() {
      const ctx = ensure(); if (!ctx) return;
      if (playing) return;
      playing = true; step = 0; nextT = ctx.currentTime + 0.06; t0 = ctx.currentTime;
      const it = items[cur];
      if (it.kind === 'radio') {
        if (!radioSrc) { radioSrc = ctx.createMediaElementSource(audioEl); radioSrc.connect(bus); }
        audioEl.src = it.st.url;
        titleEl.firstChild.textContent = `📻 Connecting to ${it.st.title}… ***`;
        audioEl.play().then(() => renderList()).catch(() => {
          titleEl.firstChild.textContent = `📻 Dead air on ${it.st.title}. Try another station ***`;
        });
      } else if (it.kind === 'yt') ytStart(it.st);
      else if (it.kind === 'buffer') bufStart(ctx, it);
      else { deck = ctx.createGain(); deck.connect(bus); deckOwn = !it.sec; sched = setInterval(scheduler, 25); }
      btnPlay.textContent = '⏸'; btnPlay.setAttribute('aria-label', 'Pause');
      clearTimeout(pawT); pawT = setTimeout(() => { if (playing) showPaw(); }, 2500);
      unlock('dj');
      requestAnimationFrame(showCur);
      viz();
      tell();
    }
    function stop() {
      const was = playing;
      playing = false; clearInterval(sched); cancelAnimationFrame(raf);
      beats.forEach(clearTimeout); beats.clear();
      bufStop();
      if (!deckOwn) hush();
      clearTimeout(pawT); pawBtn.hidden = true;
      if (!audioEl.paused || audioEl.src) { audioEl.pause(); audioEl.removeAttribute('src'); audioEl.load(); }
      if (ytFrame) ytStop();
      btnPlay.textContent = '▶'; btnPlay.setAttribute('aria-label', 'Play');
      timeEl.textContent = '00:00'; drawBars(null);
      if (was) tell();
    }

    
    let bufOff = null;
    function bufStart(ctx, it) {
      const src = ctx.createBufferSource();
      src.buffer = it.buf;
      let link = null;
      try { link = it.chain?.(ctx) || null; } catch (e) { console.warn('ChipAmp: the tape filter failed to build, playing without it', e); }
      src.connect(link ? link.input : bus); link?.output.connect(bus);
      t0 = ctx.currentTime - it.at;
      src.onended = () => stop();
      src.start(0, it.at);
      bufOff = () => {
        src.onended = null;
        try { src.stop(); src.disconnect(); link?.output.disconnect(); link?.dispose?.(); } catch (e) { console.warn('ChipAmp: the tape filter choked', e); }
      };
    }
    function bufStop() { const f = bufOff; bufOff = null; f?.(); if (guest?.buf) guest.at = 0; }
    
    function pause() {
      const it = items[cur], at = it.kind === 'buffer' ? audio().ctx.currentTime - t0 : 0;
      stop();
      if (at > 0 && at < it.buf.duration) { it.at = at; timeEl.textContent = fmt(at); }
    }

    
    function now() {
      const it = items[cur], kind = it.kind;
      return { playing, kind, title: kind === 'chip' ? it.t.title : kind === 'buffer' ? it.title : it.st.title,
        time: playing ? Math.max(0, audio().ctx.currentTime - t0) : it.at || 0,
        duration: kind === 'chip' ? chipLen(it.t) : kind === 'buffer' ? it.buf.duration : null };
    }
    function tell() { busEv.emit('amp:state', now()); }
    const playGuest = it => { stop(); hush(); guest = it; items = build(); cur = items.indexOf(it); renderList(); play(); };
    const drv = {
      node: () => bus, now, stop,
      playTrack(t) {
        
        const i = items.findIndex(x => x.kind === 'chip' && x !== guest && ['title', 'bpm', 'lead', 'bass', 'drums'].every(k => x.t[k] === t[k]));
        if (i >= 0) { stop(); hush(); select(i); restart(); } else playGuest({ kind: 'chip', sec: GUEST, t: chip(t), key: 'guest' });
      },
      playBuffer(buf, { title, chain }) { playGuest({ kind: 'buffer', sec: GUEST, buf, title, chain, at: 0, key: 'guest' }); },
    };
    const offTracks = busEv.on('amp:tracks', () => {
      const key = items[cur].key;
      items = build();
      const i = items.findIndex(x => x.key === key);
      if (i < 0) { stop(); cur = 0; } else cur = i;        
      renderList();
    });
    function restart() { stop(); renderList(); play(); }
    function go(d) { select((cur + d + items.length) % items.length); if (playing) restart(); else renderList(); }

    function drawBars(data) {
      const dpr = devicePixelRatio || 1, w = cv.clientWidth, hh = cv.clientHeight;
      if (!w) return;
      if (cv.width !== w * dpr) { cv.width = w * dpr; cv.height = hh * dpr; }
      const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, w, hh);
      const n = 28, bw = w / n;
      for (let i = 0; i < n; i++) {
        const v = data ? data[Math.floor(i * data.length / n / 1.4)] / 255 : 0.02;
        const bh = Math.max(2, v * hh);
        for (let y = hh; y > hh - bh; y -= 5) {
          const k = (hh - y) / hh;
          c.fillStyle = k > 0.75 ? '#ff6b8b' : k > 0.5 ? '#fff3a8' : '#8dff9e';
          c.fillRect(i * bw + 1, y - 4, bw - 2, 3);
        }
      }
    }
    function viz() {
      if (!playing) return;
      const kind = items[cur].kind;
      if (kind !== 'yt') {
        const data = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(data);
        drawBars(isMuted() ? null : data);
      }
      timeEl.textContent = kind === 'radio' && audioEl.paused ? '--:--' : fmt(audio().ctx.currentTime - t0);
      raf = requestAnimationFrame(viz);
    }

    btnPlay.addEventListener('click', () => (playing ? pause() : play()));
    range.addEventListener('input', () => {
      vol = +range.value; store.set('ampVol', vol);
      if (bus) bus.gain.value = vol;
      if (ytFrame) ytCmd('setVolume', [Math.round(vol * 100)]);
      showPaw();
    });
    const offMute = busEv.on('muted', () => { if (ytFrame) ytSync(); });
    renderList();
    ampAttach(drv);
    requestAnimationFrame(() => drawBars(null));
    audioEl.addEventListener('error', () => { if (playing && items[cur].kind === 'radio') titleEl.firstChild.textContent = `📻 ${items[cur].st.title} isn't responding. Try another station ***`; });
    return () => { offMute(); offTracks(); stop(); ampDetach(drv); try { radioSrc?.disconnect(); bus?.disconnect(); analyser?.disconnect(); } catch {  } };
  },
});
