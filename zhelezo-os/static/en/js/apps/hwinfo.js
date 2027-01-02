
import { registerApp, dialog } from '../wm.js';
import { h, store, fmtBytes, fmtUptime, toast } from '../util.js';
import { live, ping } from '../api.js';
import { unlock } from '../achievements.js';
import { threadsMax } from './stress.js';
import { hasKey, findKey } from '../os12.js';

const WORKER_URL = new URL('./stress-worker.js', import.meta.url);
const NA = 'not reported by browser';
const yes = v => (v ? 'yes' : 'no');


async function uaData() {
  const d = navigator.userAgentData;
  if (!d?.getHighEntropyValues) return null;
  try { return await d.getHighEntropyValues(['architecture', 'bitness', 'model', 'platformVersion', 'fullVersionList', 'wow64']); } catch { return null; }
}
function osName(ua, hi) {
  const s = navigator.userAgent;
  if (hi?.platform === 'Windows' || /Windows/.test(s)) {
    if (hi?.platformVersion) return +hi.platformVersion.split('.')[0] >= 13 ? 'Windows 11' : 'Windows 10 or earlier';
    return 'Windows';
  }
  if (/Android (\d+)/.test(s)) return 'Android ' + RegExp.$1;
  if (/iPhone|iPad/.test(s)) return 'iOS / iPadOS';
  if (/Mac OS X/.test(s)) return 'macOS' + (hi?.platformVersion ? ' ' + hi.platformVersion : '');
  if (/CrOS/.test(s)) return 'ChromeOS';
  if (/Linux/.test(s)) return 'Linux';
  return hi?.platform || navigator.platform || NA;
}
function browserName() {
  const b = navigator.userAgentData?.brands?.filter(x => !/Not.?A.?Brand|Chromium/i.test(x.brand)) || [];
  if (b.length) return b.map(x => `${x.brand} ${x.version}`).join(', ');
  const s = navigator.userAgent;
  const m = /(Firefox|Edg|OPR|YaBrowser|Version)\/([\d.]+)/.exec(s);
  if (m) return ({ Edg: 'Edge', OPR: 'Opera', YaBrowser: 'Yandex Browser', Version: /Safari/.test(s) ? 'Safari' : 'Browser' }[m[1]] || m[1]) + ' ' + m[2];
  return s;
}
function gpuWebGL() {
  const cv = document.createElement('canvas');
  const gl = cv.getContext('webgl2') || cv.getContext('webgl');
  if (!gl) return null;
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const out = {
    version: gl.getParameter(gl.VERSION),
    glsl: gl.getParameter(gl.SHADING_LANGUAGE_VERSION),
    vendor: dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
    renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    maxTex: gl.getParameter(gl.MAX_TEXTURE_SIZE),
    maxRb: gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
    viewport: [...gl.getParameter(gl.MAX_VIEWPORT_DIMS)].join(' × '),
    samples: gl.MAX_SAMPLES ? gl.getParameter(gl.MAX_SAMPLES) : null,
    aniso: aniso ? gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) : null,
    attribs: gl.getParameter(gl.MAX_VERTEX_ATTRIBS),
    units: gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS),
    exts: (gl.getSupportedExtensions() || []).length,
  };
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return out;
}
async function gpuWebGPU() {
  if (!navigator.gpu) return null;
  try {
    const a = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!a) return { none: true };
    const info = a.info || (a.requestAdapterInfo ? await a.requestAdapterInfo() : {});
    return { vendor: info.vendor, arch: info.architecture, device: info.device, desc: info.description, features: a.features.size,
      maxBuf: a.limits.maxBufferSize, maxWG: a.limits.maxComputeInvocationsPerWorkgroup, maxTex: a.limits.maxTextureDimension2D, fallback: a.isFallbackAdapter };
  } catch { return null; }
}
function measureHz() {
  return new Promise(res => {
    const ts = [];
    function f(t) { ts.push(t); if (ts.length < 61) requestAnimationFrame(f); else {
      const d = ts.slice(1).map((x, i) => x - ts[i]).sort((a, b) => a - b);
      res(Math.round(1000 / d[Math.floor(d.length / 2)]));
    } }
    requestAnimationFrame(f);
  });
}
function codecs() {
  const v = document.createElement('video'), a = document.createElement('audio');
  const ms = t => (window.MediaSource?.isTypeSupported?.(t) ? 'yes' : v.canPlayType(t) ? 'maybe' : 'no');
  const as = t => (a.canPlayType(t) ? (a.canPlayType(t) === 'probably' ? 'yes' : 'maybe') : 'no');
  return [
    ['H.264 / AVC', ms('video/mp4; codecs="avc1.640028"')],
    ['H.265 / HEVC', ms('video/mp4; codecs="hvc1.1.6.L120.90"')],
    ['VP9', ms('video/webm; codecs="vp9"')],
    ['AV1', ms('video/mp4; codecs="av01.0.08M.08"')],
    ['AAC', as('audio/mp4; codecs="mp4a.40.2"')],
    ['Opus', as('audio/ogg; codecs="opus"')],
    ['FLAC', as('audio/flac')],
    ['MP3', as('audio/mpeg')],
  ];
}
async function hwDecode(name, contentType) {
  if (!navigator.mediaCapabilities?.decodingInfo) return null;
  try {
    const r = await navigator.mediaCapabilities.decodingInfo({ type: 'media-source', video: { contentType, width: 3840, height: 2160, bitrate: 20e6, framerate: 60 } });
    return [name, !r.supported ? 'not supported' : r.powerEfficient ? 'hardware-accelerated ⚡' : 'software'];
  } catch { return null; }
}

async function collect() {
  const hi = await uaData();
  const [gpu2, hz, battery, est] = await Promise.all([
    gpuWebGPU(), measureHz(),
    navigator.getBattery ? navigator.getBattery().catch(() => null) : null,
    navigator.storage?.estimate ? navigator.storage.estimate().catch(() => null) : null,
  ]);
  const dec = (await Promise.all([
    hwDecode('4K H.264', 'video/mp4; codecs="avc1.640033"'),
    hwDecode('4K HEVC', 'video/mp4; codecs="hvc1.1.6.L153.90"'),
    hwDecode('4K VP9', 'video/webm; codecs="vp09.00.51.08"'),
    hwDecode('4K AV1', 'video/mp4; codecs="av01.0.12M.08"'),
  ])).filter(Boolean);
  let audio = null;
  try { const AC = window.AudioContext || window.webkitAudioContext; const c = new AC(); audio = { rate: c.sampleRate, ch: c.destination.maxChannelCount, lat: c.baseLatency }; c.close(); } catch {  }
  return { hi, gl: gpuWebGL(), gpu2, hz, battery, est, dec, audio };
}


const TESTS = [
  ['memread', '📥 Memory Read', 'GB/s', true],
  ['memwrite', '📤 Memory Write', 'GB/s', true],
  ['memcopy', '📑 Memory Copy', 'GB/s', true],
  ['latency', '⏱️ Memory Latency', 'ns', false],
  ['queens', '♛ CPU Queens (1 thread)', 'boards/s', true],
  ['int1', '🔢 CPU Integer (1 thread)', 'M ops/s', true],
  ['flt1', '🧮 FPU MatMul (1 thread)', 'GFLOPS', true],
  ['intN', '🔢 CPU Integer (all threads)', 'M ops/s', true],
  ['fltN', '🧮 FPU MatMul (all threads)', 'GFLOPS', true],
];
function runOne(test) {
  return new Promise((res, rej) => {
    const w = new Worker(WORKER_URL);
    w.onmessage = e => { w.terminate(); e.data.error ? rej(new Error(e.data.error)) : res(e.data.value); };
    w.onerror = e => { w.terminate(); rej(new Error(e.message || 'thread crashed')); };
    w.postMessage({ cmd: 'bench', test });
  });
}
async function runTest(test) {
  if (test === 'intN' || test === 'fltN') {
    const n = threadsMax(), base = test === 'intN' ? 'int1' : 'flt1';
    const vals = await Promise.all(Array.from({ length: n }, () => runOne(base)));
    return vals.reduce((a, b) => a + b, 0);
  }
  return runOne(test);
}


const SECTIONS = [
  ['sum', '📋', 'Summary'], ['cpu', '🧠', 'CPU'], ['gpu', '🎮', 'GPU'], ['mem', '💾', 'Memory & Storage'],
  ['disp', '🖥️', 'Display'], ['os', '🧩', 'OS & Browser'], ['media', '🎬', 'Multimedia'], ['net', '🌐', 'Network'],
  ['power', '🔋', 'Power'], ['input', '🕹️', 'Input Devices'], ['server', '🗄️', 'Site Server'], ['bench', '🏁', 'Benchmarks'],
];

registerApp({
  id: 'hwinfo', title: 'IronInfo', icon: '🧾', w: 780, h: 562, color: 'sky',
  render(body) {
    let sec = store.get('hwSec', 'sum'), info = null, pingMs = null;
    const results = store.get('hwBench', {});      
    let benchBusy = false;
    const nav = h('nav', { class: 'hw-nav', 'aria-label': 'Sections' });
    const pane = h('div', { class: 'hw-pane' }, h('p', { class: 'muted' }, '⏳ Probing hardware…'));
    const btnReport = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--lemon)' } }, '📋 Copy report');
    body.append(h('div', { class: 'hw' }, h('div', { class: 'hw-side' }, nav, btnReport), pane));

    function renderNav() {
      nav.replaceChildren(...SECTIONS.map(([id, ic, label]) => h('button', { type: 'button', class: id === sec ? 'on' : '', onclick: () => { sec = id; store.set('hwSec', id); renderNav(); renderPane(); } }, h('span', {}, ic), ' ', label)));
    }
    const kv = rows => h('table', { class: 'kv' }, h('tbody', {}, rows.filter(Boolean).map(([k, v]) => h('tr', {}, h('th', {}, k), h('td', {}, v == null || v === '' ? NA : String(v))))));
    const group = (title, rows) => [h('h4', { class: 'hw-h' }, title), kv(rows)];

    function sections() {
      const i = info, hi = i.hi || {}, gl = i.gl || {}, g2 = i.gpu2, s = live.snap, y = s?.sys || {};
      const scr = screen, dpr = globalThis.zosFit?.real.dpr || devicePixelRatio || 1;
      const mq = q => matchMedia(q).matches;
      const gamut = mq('(color-gamut: rec2020)') ? 'Rec.2020' : mq('(color-gamut: p3)') ? 'Display P3' : 'sRGB';
      const c = navigator.connection || {};
      const heap = performance.memory;
      const bat = i.battery;
      return {
        sum: [
          ...group('Computer', [
            ['Operating system', osName(navigator.userAgent, { ...hi, platform: navigator.userAgentData?.platform })],
            ['Browser', browserName()],
            ['CPU', `${navigator.hardwareConcurrency || '?'} logical processors${hi.architecture ? ` · ${hi.architecture}${hi.bitness ? '-' + hi.bitness : ''}` : ''}`],
            ['RAM', navigator.deviceMemory ? `at least ${navigator.deviceMemory} GB` : NA],
            ['GPU', gl.renderer],
            ['Screen', `${scr.width}×${scr.height} @ ${i.hz} Hz, ${Math.round(dpr * 100)}% scaling`],
            ['Network', navigator.onLine ? `online${c.effectiveType ? ' · ' + c.effectiveType.toUpperCase() : ''}` : 'offline'],
            ['Battery', bat ? `${Math.round(bat.level * 100)}% · ${bat.charging ? 'charging' : 'on battery'}` : 'none, or hidden'],
          ]),
          h('p', { class: 'muted hw-note' }, 'The browser hides some details on purpose (exact CPU model, exact amount of RAM, temperatures) so websites can\'t fingerprint you. Everything shown here is real data, honestly obtained. Nothing is made up.'),
        ],
        cpu: [
          ...group('Central processor', [
            ['Logical processors', navigator.hardwareConcurrency],
            ['Architecture', hi.architecture ? `${hi.architecture}${hi.bitness ? ` (${hi.bitness}-bit)` : ''}` : null],
            ['WOW64 mode', hi.wow64 != null ? yes(hi.wow64) : null],
            ['Platform', navigator.userAgentData?.platform || navigator.platform],
            ['Device model', hi.model || (hi.platformVersion ? 'not specified (PC)' : null)],
          ]),
          ...group('Capabilities', [
            ['WebAssembly', yes(typeof WebAssembly === 'object')],
            ['WebAssembly SIMD', yes(typeof WebAssembly === 'object' && WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])))],
            ['SharedArrayBuffer', yes(typeof SharedArrayBuffer === 'function' && crossOriginIsolated)],
            ['Web Workers', yes(typeof Worker === 'function')],
          ]),
          h('p', { class: 'muted hw-note' }, 'CPU speed is measured under "🏁 Benchmarks". For a proper burn-in, there\'s IronStress.'),
        ],
        gpu: [
          ...group('WebGL', [
            ['Vendor', gl.vendor], ['Renderer', gl.renderer], ['Version', gl.version], ['GLSL', gl.glsl],
            ['Max texture size', gl.maxTex && `${gl.maxTex} × ${gl.maxTex}`], ['Max renderbuffer size', gl.maxRb], ['Max viewport size', gl.viewport],
            ['MSAA samples', gl.samples], ['Anisotropic filtering', gl.aniso ? `${gl.aniso}×` : null],
            ['Texture units', gl.units], ['Vertex attributes', gl.attribs], ['Extensions', gl.exts],
          ]),
          ...group('WebGPU', g2 == null ? [['Supported', 'no (or disabled in the browser)']] : g2.none ? [['Supported', 'yes, but no adapter returned']] : [
            ['Supported', 'yes' + (g2.fallback ? ' (fallback adapter)' : '')], ['Vendor', g2.vendor], ['Architecture', g2.arch], ['Device', g2.device || g2.desc],
            ['Features', g2.features], ['Max buffer size', g2.maxBuf && fmtBytes(g2.maxBuf)], ['Max 2D texture size', g2.maxTex], ['Max invocations per workgroup', g2.maxWG],
          ]),
          h('p', { class: 'muted hw-note' }, 'To test the GPU under load, try Fuzzy Donut.'),
        ],
        mem: [
          ...group('RAM', [
            ['Device memory (per the browser)', navigator.deviceMemory ? `≥ ${navigator.deviceMemory} GB (the browser rounds it on purpose)` : null],
            heap && ['Tab memory limit', fmtBytes(heap.jsHeapSizeLimit)],
            heap && ['Used by this tab', fmtBytes(heap.usedJSHeapSize)],
          ]),
          ...group('Site storage', [
            ['Available to the site', i.est?.quota ? fmtBytes(i.est.quota) : null],
            ['Used by the site', i.est ? fmtBytes(i.est.usage || 0) : null],
            ['Cookies', yes(navigator.cookieEnabled)],
          ]),
          
          h('h4', { class: 'hw-h' }, 'IronOS\'s own memory (just pretend)'),
          h('ul', { class: 'hw-joke' },
            h('li', {}, h('code', {}, '0x0000BEEF'), ' beef · free'),
            h('li', {}, h('code', {}, '0x0000C0DE'), ' code · in use by Server-tan'),
            h('li', {}, h('code', {}, '0x0000DEAD'), hasKey('dead') ? ' bad sector · note read ' : ' bad sector · something\'s rustling inside ',
              h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--lemon)' }, onclick: async () => {
                await dialog({ title: 'Sector 0x0000DEAD', icon: '📜', text: 'There\'s a note in the bad sector, from the gremlins who live in the tower:\n\n"KEY2=0xDEAD. We hid the third key twice, to be safe. One we soldered in where everything\'s bulging and about to pop. The other we fed to the beast that grows its heads back. Either will do. Don\'t thank us. Just leave a cookie by the fan."' });
                findKey('dead'); renderPane();
              } }, hasKey('dead') ? '📜 Read again' : '🔎 Inspect'))),
        ],
        disp: group('Monitor', [
          ['Screen resolution', `${scr.width} × ${scr.height}`],
          ['Physical pixels', `${Math.round(scr.width * dpr)} × ${Math.round(scr.height * dpr)}`],
          ['Scaling (DPR)', `${dpr} (${Math.round(dpr * 100)}%)`],
          ['Work area', `${scr.availWidth} × ${scr.availHeight}`],
          ['Browser window', `${globalThis.zosFit?.real.w || innerWidth} × ${globalThis.zosFit?.real.h || innerHeight}`],
          ['Refresh rate', `≈ ${i.hz} Hz (measured)`],
          ['Color depth', `${scr.colorDepth}-bit`],
          ['Color gamut', gamut],
          ['HDR', yes(mq('(dynamic-range: high)'))],
          ['Orientation', scr.orientation?.type || null],
          ['System dark mode', yes(mq('(prefers-color-scheme: dark)'))],
        ]),
        os: [
          ...group('Operating system', [
            ['System', osName(navigator.userAgent, { ...hi, platform: navigator.userAgentData?.platform })],
            ['Platform version', hi.platformVersion],
            ['Language', navigator.languages?.join(', ') || navigator.language],
            ['Time zone', Intl.DateTimeFormat().resolvedOptions().timeZone],
          ]),
          ...group('Browser', [
            ['Browser', browserName()],
            ['Engine', hi.fullVersionList?.map(x => `${x.brand} ${x.version}`).filter(x => !/Not.?A.?Brand/i.test(x)).join(', ')],
            ['User-Agent', navigator.userAgent],
            ['Built-in PDF viewer', yes(navigator.pdfViewerEnabled)],
            ['Do Not Track', navigator.doNotTrack === '1' ? 'on' : 'off'],
          ]),
        ],
        media: [
          ...group('Audio', [
            ['Sample rate', i.audio ? `${i.audio.rate} Hz` : null],
            ['Output channels', i.audio?.ch],
            ['Base latency', i.audio?.lat != null ? `${(i.audio.lat * 1000).toFixed(1)} ms` : null],
          ]),
          ...group('Codecs', codecs()),
          ...(i.dec.length ? group('4K decoding', i.dec) : []),
        ],
        net: group('Connection', [
          ['Status', navigator.onLine ? 'online' : 'offline'],
          ['Type (browser estimate)', c.effectiveType ? c.effectiveType.toUpperCase() : null],
          ['Downlink (estimate)', c.downlink ? `≈ ${c.downlink} Mbps` : null],
          ['RTT (estimate)', c.rtt != null ? `≈ ${c.rtt} ms` : null],
          ['Data saver', c.saveData != null ? yes(c.saveData) : null],
          ['Ping to the site server', live.mode !== 'live' ? 'no server: standalone mode' : pingMs != null ? `${pingMs} ms` : 'measuring…'],
        ]),
        power: group('Battery', bat ? [
          ['Charge level', `${Math.round(bat.level * 100)}%`],
          ['Power', bat.charging ? 'plugged in, charging' : 'on battery'],
          ['Time to full', bat.charging && isFinite(bat.chargingTime) ? fmtUptime(bat.chargingTime) : '—'],
          ['Time to empty', !bat.charging && isFinite(bat.dischargingTime) ? fmtUptime(bat.dischargingTime) : '—'],
        ] : [['Battery', 'not found (a desktop PC), or the browser is hiding it']]),
        input: group('Input', [
          ['Max touch points', navigator.maxTouchPoints || 0],
          ['Primary pointer', mq('(pointer: fine)') ? 'mouse / touchpad' : mq('(pointer: coarse)') ? 'finger' : 'no'],
          ['Hover', yes(mq('(hover: hover)'))],
          ['Gamepads connected', navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean).length : null],
        ]),
        server: s ? [
          ...group('The server this site runs on', [
            ['OS', y.os], ['Kernel', y.kernel], ['Architecture', y.arch], ['CPU', y.cpuModel], ['Cores', y.cores],
            ['Memory', `${fmtBytes(s.mem.total)} (${fmtBytes(s.mem.used)} used)`],
            ['Disk', `${fmtBytes(s.disk.total)} (${fmtBytes(s.disk.total - s.disk.used)} free)`],
            ['Temperature', s.temp != null ? `${Math.round(s.temp)} °C` : 'no sensor'],
            ['CPU usage', `${Math.round(s.cpu)}%`], ['Uptime', fmtUptime(s.uptime)],
          ]),
          h('p', { class: 'muted hw-note' }, live.mode === 'live' ? 'This is real data from the server that hosts the site, the same one that keeps Server-tan fed.' : 'Standalone mode: there\'s no real server here, so these readings are simulated in your browser.'),
        ] : [h('p', { class: 'muted' }, 'No answer from the server yet. The data should show up in a couple of seconds.')],
      };
    }

    function benchPane() {
      const rows = TESTS.map(([id, label, unit, higher]) => {
        const r = results[id];
        const best = r?.best, last = r?.last;
        const frac = last && best ? (higher ? last / best : best / last) : 0;
        return h('tr', { 'data-t': id },
          h('th', {}, label),
          h('td', { class: 'hw-val' }, last != null ? `${last.toFixed(last < 10 ? 2 : last < 100 ? 1 : 0)} ${unit}` : '—'),
          h('td', { class: 'hw-barcell' }, h('div', { class: 'hw-bar' }, h('i', { style: { width: Math.round(frac * 100) + '%' } }))),
          h('td', { class: 'muted hw-best' }, best != null ? `best: ${best.toFixed(best < 10 ? 2 : best < 100 ? 1 : 0)}` : ''));
      });
      const go = h('button', { class: 'btn', type: 'button', disabled: benchBusy }, benchBusy ? '⏳ Benchmarking…' : '▶ Run all benchmarks');
      go.addEventListener('click', runAll);
      return [
        h('div', { class: 'hw-bench-head' }, go, h('small', { class: 'muted' }, `Threads for the multi-threaded tests: ${threadsMax()}. Takes about 20 seconds.`)),
        h('table', { class: 'kv hw-bench' }, h('tbody', {}, rows)),
        h('p', { class: 'muted hw-note' }, 'The benchmarks run in JavaScript worker threads, so the numbers are lower than native tools report. But they do compare across browsers and machines. The bar shows the latest result against your personal best.'),
      ];
    }

    async function runAll() {
      if (benchBusy) return;
      benchBusy = true; renderPane();
      let ok = 0;
      for (const [id] of TESTS) {
        const row = pane.querySelector(`tr[data-t="${id}"] .hw-val`);
        if (row) row.textContent = '⏳';
        try {
          const v = await runTest(id);
          const higher = TESTS.find(t => t[0] === id)[3];
          const prev = results[id]?.best;
          results[id] = { last: v, best: prev == null ? v : higher ? Math.max(prev, v) : Math.min(prev, v) };
          ok++;
        } catch (err) { results[id] = { ...(results[id] || {}), last: null }; toast({ icon: '💥', title: 'Benchmark crashed', text: `${id}: ${err.message}` }); }
        store.set('hwBench', results);
        if (sec === 'bench') renderPane();
        if (!alive) return;
      }
      benchBusy = false;
      if (sec === 'bench') renderPane();
      if (ok === TESTS.length) unlock('hwinfo');
    }

    function renderPane() {
      if (sec === 'bench') { pane.replaceChildren(h('h3', { class: 'hw-title' }, '🏁 Benchmarks'), ...benchPane()); return; }
      if (!info) return;
      const [, ic, label] = SECTIONS.find(x => x[0] === sec);
      pane.replaceChildren(h('h3', { class: 'hw-title' }, `${ic} ${label}`), ...[].concat(sections()[sec]));
    }

    function report() {
      if (!info) return '';
      const all = sections(), lines = ['IronInfo Report', new Date().toLocaleString('en-GB'), ''];
      for (const [id, , label] of SECTIONS) {
        if (id === 'bench') continue;
        lines.push(`== ${label} ==`);
        [].concat(all[id]).forEach(el => el.querySelectorAll?.('tr').forEach(tr => lines.push(`${tr.cells[0].textContent}: ${tr.cells[1].textContent}`)));
        lines.push('');
      }
      lines.push('== Benchmarks ==');
      TESTS.forEach(([id, label, unit]) => { const r = results[id]; if (r?.last != null) lines.push(`${label}: ${r.last.toFixed(2)} ${unit}`); });
      return lines.join('\n');
    }
    btnReport.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(report()); toast({ icon: '📋', title: 'Report copied', text: 'Paste it anywhere you like' }); }
      catch { toast({ icon: '🙈', title: 'No luck', text: 'The browser denied access to the clipboard' }); }
    });

    let alive = true;
    renderNav(); renderPane();
    collect().then(d => { if (!alive) return; info = d; renderPane(); });
    (async () => {
      const ms = [];
      for (let k = 0; k < 4 && alive; k++) { try { ms.push(await ping()); } catch {  } }
      if (ms.length) { ms.sort((a, b) => a - b); pingMs = Math.round(ms[0]); if (alive && sec === 'net') renderPane(); }
    })();
    return () => { alive = false; };
  },
});
