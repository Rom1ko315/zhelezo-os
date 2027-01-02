// ЖелезоИнфо: сведения о компьютере посетителя (всё, что честно отдаёт браузер) + тесты памяти и процессора
import { registerApp, dialog } from '../wm.js';
import { h, store, fmtBytes, fmtUptime, toast } from '../util.js';
import { live, ping } from '../api.js';
import { unlock } from '../achievements.js';
import { threadsMax } from './stress.js';
import { hasKey, findKey } from '../os12.js';

const WORKER_URL = new URL('./stress-worker.js', import.meta.url);
const NA = 'браузер не сообщает';
const yes = v => (v ? 'да' : 'нет');

// ------------------------------------------------------------------ сбор сведений
async function uaData() {
  const d = navigator.userAgentData;
  if (!d?.getHighEntropyValues) return null;
  try { return await d.getHighEntropyValues(['architecture', 'bitness', 'model', 'platformVersion', 'fullVersionList', 'wow64']); } catch { return null; }
}
function osName(ua, hi) {
  const s = navigator.userAgent;
  if (hi?.platform === 'Windows' || /Windows/.test(s)) {
    if (hi?.platformVersion) return +hi.platformVersion.split('.')[0] >= 13 ? 'Windows 11' : 'Windows 10 или старше';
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
  if (m) return ({ Edg: 'Edge', OPR: 'Opera', YaBrowser: 'Яндекс Браузер', Version: /Safari/.test(s) ? 'Safari' : 'Браузер' }[m[1]] || m[1]) + ' ' + m[2];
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
  const ms = t => (window.MediaSource?.isTypeSupported?.(t) ? 'да' : v.canPlayType(t) ? 'возможно' : 'нет');
  const as = t => (a.canPlayType(t) ? (a.canPlayType(t) === 'probably' ? 'да' : 'возможно') : 'нет');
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
    return [name, !r.supported ? 'не поддерживается' : r.powerEfficient ? 'аппаратно ⚡' : 'программно'];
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
  try { const AC = window.AudioContext || window.webkitAudioContext; const c = new AC(); audio = { rate: c.sampleRate, ch: c.destination.maxChannelCount, lat: c.baseLatency }; c.close(); } catch { /* */ }
  return { hi, gl: gpuWebGL(), gpu2, hz, battery, est, dec, audio };
}

// ------------------------------------------------------------------ тесты
const TESTS = [
  ['memread', '📥 Чтение памяти', 'ГБ/с', true],
  ['memwrite', '📤 Запись в память', 'ГБ/с', true],
  ['memcopy', '📑 Копирование памяти', 'ГБ/с', true],
  ['latency', '⏱️ Задержка памяти', 'нс', false],
  ['queens', '♛ ЦП: ферзи (1 поток)', 'досок/с', true],
  ['int1', '🔢 ЦП: целые (1 поток)', 'млн оп/с', true],
  ['flt1', '🧮 ЦП: FPU (1 поток)', 'GFLOPS', true],
  ['intN', '🔢 ЦП: целые (все потоки)', 'млн оп/с', true],
  ['fltN', '🧮 ЦП: FPU (все потоки)', 'GFLOPS', true],
];
function runOne(test) {
  return new Promise((res, rej) => {
    const w = new Worker(WORKER_URL);
    w.onmessage = e => { w.terminate(); e.data.error ? rej(new Error(e.data.error)) : res(e.data.value); };
    w.onerror = e => { w.terminate(); rej(new Error(e.message || 'поток упал')); };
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

// ------------------------------------------------------------------ окно
const SECTIONS = [
  ['sum', '📋', 'Сводка'], ['cpu', '🧠', 'Процессор'], ['gpu', '🎮', 'Видеокарта'], ['mem', '💾', 'Память и хранилище'],
  ['disp', '🖥️', 'Дисплей'], ['os', '🧩', 'ОС и браузер'], ['media', '🎬', 'Мультимедиа'], ['net', '🌐', 'Сеть'],
  ['power', '🔋', 'Питание'], ['input', '🕹️', 'Устройства ввода'], ['server', '🗄️', 'Сервер сайта'], ['bench', '🏁', 'Тесты'],
];

registerApp({
  id: 'hwinfo', title: 'ЖелезоИнфо', icon: '🧾', w: 780, h: 562, color: 'sky',
  render(body) {
    let sec = store.get('hwSec', 'sum'), info = null, pingMs = null;
    const results = store.get('hwBench', {});      // { test: { last, best } }
    let benchBusy = false;
    const nav = h('nav', { class: 'hw-nav', 'aria-label': 'Разделы' });
    const pane = h('div', { class: 'hw-pane' }, h('p', { class: 'muted' }, '⏳ Опрашиваю железо…'));
    const btnReport = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--lemon)' } }, '📋 Скопировать отчёт');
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
          ...group('Компьютер', [
            ['Операционная система', osName(navigator.userAgent, { ...hi, platform: navigator.userAgentData?.platform })],
            ['Браузер', browserName()],
            ['Процессор', `${navigator.hardwareConcurrency || '?'} логических потоков${hi.architecture ? ` · ${hi.architecture}${hi.bitness ? '-' + hi.bitness : ''}` : ''}`],
            ['Оперативная память', navigator.deviceMemory ? `не меньше ${navigator.deviceMemory} ГБ` : NA],
            ['Видеокарта', gl.renderer],
            ['Экран', `${scr.width}×${scr.height} @ ${i.hz} Гц, масштаб ${Math.round(dpr * 100)}%`],
            ['Сеть', navigator.onLine ? `в сети${c.effectiveType ? ' · ' + c.effectiveType.toUpperCase() : ''}` : 'офлайн'],
            ['Батарея', bat ? `${Math.round(bat.level * 100)}% · ${bat.charging ? 'заряжается' : 'от батареи'}` : 'нет или скрыта'],
          ]),
          h('p', { class: 'muted hw-note' }, 'Браузер специально скрывает часть сведений (точную модель процессора, точный объём памяти, температуры), чтобы сайты не могли следить за пользователями. Всё, что здесь показано, — честно полученные данные, без выдумок.'),
        ],
        cpu: [
          ...group('Центральный процессор', [
            ['Логических потоков', navigator.hardwareConcurrency],
            ['Архитектура', hi.architecture ? `${hi.architecture}${hi.bitness ? ` (${hi.bitness} бит)` : ''}` : null],
            ['Режим WOW64', hi.wow64 != null ? yes(hi.wow64) : null],
            ['Платформа', navigator.userAgentData?.platform || navigator.platform],
            ['Модель устройства', hi.model || (hi.platformVersion ? 'не указана (ПК)' : null)],
          ]),
          ...group('Возможности', [
            ['WebAssembly', yes(typeof WebAssembly === 'object')],
            ['WebAssembly SIMD', yes(typeof WebAssembly === 'object' && WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])))],
            ['SharedArrayBuffer', yes(typeof SharedArrayBuffer === 'function' && crossOriginIsolated)],
            ['Web Workers', yes(typeof Worker === 'function')],
          ]),
          h('p', { class: 'muted hw-note' }, 'Скорость процессора меряется во вкладке «🏁 Тесты», а прогреть его как следует можно в «ЖелезоСтрессе».'),
        ],
        gpu: [
          ...group('WebGL', [
            ['Производитель', gl.vendor], ['Видеоадаптер', gl.renderer], ['Версия', gl.version], ['GLSL', gl.glsl],
            ['Макс. размер текстуры', gl.maxTex && `${gl.maxTex} × ${gl.maxTex}`], ['Макс. renderbuffer', gl.maxRb], ['Макс. область вывода', gl.viewport],
            ['MSAA, сэмплов', gl.samples], ['Анизотропная фильтрация', gl.aniso ? `${gl.aniso}×` : null],
            ['Текстурных блоков', gl.units], ['Вершинных атрибутов', gl.attribs], ['Расширений', gl.exts],
          ]),
          ...group('WebGPU', g2 == null ? [['Поддержка', 'нет (или выключено в браузере)']] : g2.none ? [['Поддержка', 'есть, но адаптер не выдан']] : [
            ['Поддержка', 'да' + (g2.fallback ? ' (программный адаптер)' : '')], ['Производитель', g2.vendor], ['Архитектура', g2.arch], ['Устройство', g2.device || g2.desc],
            ['Возможностей (features)', g2.features], ['Макс. буфер', g2.maxBuf && fmtBytes(g2.maxBuf)], ['Макс. текстура 2D', g2.maxTex], ['Потоков в рабочей группе', g2.maxWG],
          ]),
          h('p', { class: 'muted hw-note' }, 'Видеокарту под нагрузкой можно проверить в «Пушистом бублике».'),
        ],
        mem: [
          ...group('Оперативная память', [
            ['Объём (по данным браузера)', navigator.deviceMemory ? `≥ ${navigator.deviceMemory} ГБ (браузер нарочно округляет)` : null],
            heap && ['Лимит памяти вкладки', fmtBytes(heap.jsHeapSizeLimit)],
            heap && ['Занято этой вкладкой', fmtBytes(heap.usedJSHeapSize)],
          ]),
          ...group('Хранилище сайта', [
            ['Доступно сайту', i.est?.quota ? fmtBytes(i.est.quota) : null],
            ['Занято сайтом', i.est ? fmtBytes(i.est.usage || 0) : null],
            ['Cookies', yes(navigator.cookieEnabled)],
          ]),
          // единственное выдуманное место в ЖелезоИнфо — и оно честно подписано. Нужен для квеста «Призрак старого BIOS»
          h('h4', { class: 'hw-h' }, 'Память самой ЖелезоOS (понарошку)'),
          h('ul', { class: 'hw-joke' },
            h('li', {}, h('code', {}, '0x0000BEEF'), ' говядина · свободно'),
            h('li', {}, h('code', {}, '0x0000C0DE'), ' код · занято Сервер-тян'),
            h('li', {}, h('code', {}, '0x0000DEAD'), hasKey('dead') ? ' битый сектор · записка прочитана ' : ' битый сектор · внутри что-то шуршит ',
              h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--lemon)' }, onclick: async () => {
                await dialog({ title: 'Сектор 0x0000DEAD', icon: '📜', text: 'В битом секторе лежит записка от домовых из системника:\n\n«KEY2=0xDEAD. Третий ключ мы спрятали дважды, для надёжности. Один припаяли там, где всё вздулось и вот-вот бахнет. Второй скормили зверю, у которого отрастают головы. Сойдёт любой. Не благодари. Лучше принеси печенье к вентилятору».' });
                findKey('dead'); renderPane();
              } }, hasKey('dead') ? '📜 Перечитать' : '🔎 Осмотреть'))),
        ],
        disp: group('Монитор', [
          ['Разрешение экрана', `${scr.width} × ${scr.height}`],
          ['Физических пикселей', `${Math.round(scr.width * dpr)} × ${Math.round(scr.height * dpr)}`],
          ['Масштаб (DPR)', `${dpr} (${Math.round(dpr * 100)}%)`],
          ['Рабочая область', `${scr.availWidth} × ${scr.availHeight}`],
          ['Окно браузера', `${globalThis.zosFit?.real.w || innerWidth} × ${globalThis.zosFit?.real.h || innerHeight}`],
          ['Частота обновления', `≈ ${i.hz} Гц (замерено)`],
          ['Глубина цвета', `${scr.colorDepth} бит`],
          ['Цветовой охват', gamut],
          ['HDR', yes(mq('(dynamic-range: high)'))],
          ['Ориентация', scr.orientation?.type || null],
          ['Тёмная тема в системе', yes(mq('(prefers-color-scheme: dark)'))],
        ]),
        os: [
          ...group('Операционная система', [
            ['Система', osName(navigator.userAgent, { ...hi, platform: navigator.userAgentData?.platform })],
            ['Версия платформы', hi.platformVersion],
            ['Язык', navigator.languages?.join(', ') || navigator.language],
            ['Часовой пояс', Intl.DateTimeFormat().resolvedOptions().timeZone],
          ]),
          ...group('Браузер', [
            ['Браузер', browserName()],
            ['Движок', hi.fullVersionList?.map(x => `${x.brand} ${x.version}`).filter(x => !/Not.?A.?Brand/i.test(x)).join(', ')],
            ['User-Agent', navigator.userAgent],
            ['Встроенный просмотр PDF', yes(navigator.pdfViewerEnabled)],
            ['Do Not Track', navigator.doNotTrack === '1' ? 'включён' : 'выключен'],
          ]),
        ],
        media: [
          ...group('Звук', [
            ['Частота дискретизации', i.audio ? `${i.audio.rate} Гц` : null],
            ['Каналов вывода', i.audio?.ch],
            ['Базовая задержка', i.audio?.lat != null ? `${(i.audio.lat * 1000).toFixed(1)} мс` : null],
          ]),
          ...group('Кодеки', codecs()),
          ...(i.dec.length ? group('Декодирование 4K', i.dec) : []),
        ],
        net: group('Подключение', [
          ['Состояние', navigator.onLine ? 'в сети' : 'офлайн'],
          ['Тип (оценка браузера)', c.effectiveType ? c.effectiveType.toUpperCase() : null],
          ['Скорость (оценка)', c.downlink ? `≈ ${c.downlink} Мбит/с` : null],
          ['Задержка (оценка)', c.rtt != null ? `≈ ${c.rtt} мс` : null],
          ['Экономия трафика', c.saveData != null ? yes(c.saveData) : null],
          ['Пинг до сервера сайта', live.mode !== 'live' ? 'сервера нет: автономный режим' : pingMs != null ? `${pingMs} мс` : 'меряю…'],
        ]),
        power: group('Батарея', bat ? [
          ['Заряд', `${Math.round(bat.level * 100)}%`],
          ['Питание', bat.charging ? 'от сети, заряжается' : 'от батареи'],
          ['До полной зарядки', bat.charging && isFinite(bat.chargingTime) ? fmtUptime(bat.chargingTime) : '—'],
          ['До разрядки', !bat.charging && isFinite(bat.dischargingTime) ? fmtUptime(bat.dischargingTime) : '—'],
        ] : [['Батарея', 'не найдена (обычный ПК) или браузер её скрывает']]),
        input: group('Ввод', [
          ['Точек касания', navigator.maxTouchPoints || 0],
          ['Основной указатель', mq('(pointer: fine)') ? 'мышь / тачпад' : mq('(pointer: coarse)') ? 'палец' : 'нет'],
          ['Наведение (hover)', yes(mq('(hover: hover)'))],
          ['Геймпадов подключено', navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean).length : null],
        ]),
        server: s ? [
          ...group('Сервер, на котором работает сайт', [
            ['ОС', y.os], ['Ядро', y.kernel], ['Архитектура', y.arch], ['Процессор', y.cpuModel], ['Ядер', y.cores],
            ['Память', `${fmtBytes(s.mem.total)} (занято ${fmtBytes(s.mem.used)})`],
            ['Диск', `${fmtBytes(s.disk.total)} (свободно ${fmtBytes(s.disk.total - s.disk.used)})`],
            ['Температура', s.temp != null ? `${Math.round(s.temp)} °C` : 'нет датчика'],
            ['Загрузка ЦП', `${Math.round(s.cpu)}%`], ['Работает без перерыва', fmtUptime(s.uptime)],
          ]),
          h('p', { class: 'muted hw-note' }, live.mode === 'live' ? 'Это настоящие данные сервера, на котором работает сайт, — того же, что кормит Сервер-тян.' : 'Автономный режим: настоящего сервера здесь нет, эти показатели имитируются в твоём браузере.'),
        ] : [h('p', { class: 'muted' }, 'Сервер пока не ответил — данные появятся через пару секунд.')],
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
          h('td', { class: 'muted hw-best' }, best != null ? `лучший: ${best.toFixed(best < 10 ? 2 : best < 100 ? 1 : 0)}` : ''));
      });
      const go = h('button', { class: 'btn', type: 'button', disabled: benchBusy }, benchBusy ? '⏳ Идут тесты…' : '▶ Запустить все тесты');
      go.addEventListener('click', runAll);
      return [
        h('div', { class: 'hw-bench-head' }, go, h('small', { class: 'muted' }, `Потоков для многопоточных тестов: ${threadsMax()}. Займёт около 20 секунд.`)),
        h('table', { class: 'kv hw-bench' }, h('tbody', {}, rows)),
        h('p', { class: 'muted hw-note' }, 'Тесты идут в фоновых потоках на JavaScript, поэтому цифры ниже, чем у нативных программ, — зато их можно сравнивать между браузерами и компьютерами. Полоска показывает текущий результат относительно твоего лучшего.'),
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
        } catch (err) { results[id] = { ...(results[id] || {}), last: null }; toast({ icon: '💥', title: 'Тест упал', text: `${id}: ${err.message}` }); }
        store.set('hwBench', results);
        if (sec === 'bench') renderPane();
        if (!alive) return;
      }
      benchBusy = false;
      if (sec === 'bench') renderPane();
      if (ok === TESTS.length) unlock('hwinfo');
    }

    function renderPane() {
      if (sec === 'bench') { pane.replaceChildren(h('h3', { class: 'hw-title' }, '🏁 Тесты'), ...benchPane()); return; }
      if (!info) return;
      const [, ic, label] = SECTIONS.find(x => x[0] === sec);
      pane.replaceChildren(h('h3', { class: 'hw-title' }, `${ic} ${label}`), ...[].concat(sections()[sec]));
    }

    function report() {
      if (!info) return '';
      const all = sections(), lines = ['ЖелезоИнфо — отчёт', new Date().toLocaleString('ru-RU'), ''];
      for (const [id, , label] of SECTIONS) {
        if (id === 'bench') continue;
        lines.push(`== ${label} ==`);
        [].concat(all[id]).forEach(el => el.querySelectorAll?.('tr').forEach(tr => lines.push(`${tr.cells[0].textContent}: ${tr.cells[1].textContent}`)));
        lines.push('');
      }
      lines.push('== Тесты ==');
      TESTS.forEach(([id, label, unit]) => { const r = results[id]; if (r?.last != null) lines.push(`${label}: ${r.last.toFixed(2)} ${unit}`); });
      return lines.join('\n');
    }
    btnReport.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(report()); toast({ icon: '📋', title: 'Отчёт скопирован', text: 'Можно вставить куда угодно' }); }
      catch { toast({ icon: '🙈', title: 'Не вышло', text: 'Браузер не дал доступ к буферу обмена' }); }
    });

    let alive = true;
    renderNav(); renderPane();
    collect().then(d => { if (!alive) return; info = d; renderPane(); });
    (async () => {
      const ms = [];
      for (let k = 0; k < 4 && alive; k++) { try { ms.push(await ping()); } catch { /* */ } }
      if (ms.length) { ms.sort((a, b) => a - b); pingMs = Math.round(ms[0]); if (alive && sec === 'net') renderPane(); }
    })();
    return () => { alive = false; };
  },
});
