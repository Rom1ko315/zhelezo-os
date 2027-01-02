// Проверка ЖелезоOS в настоящем браузере, без зависимостей: свой сервер, свой headless Chrome, протокол CDP.
// Можно запускать несколько копий сразу: порт, профиль и файлы у каждой свои. Справка: node tools/smoke.mjs --help
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import url from 'node:url';

const HELP = `node tools/smoke.mjs [настройки] [действия]

Включает ЖелезоOS, доходит до рабочего стола, выполняет действия ПО ПОРЯДКУ их записи и печатает ошибки:
консоль, исключения, отказы CSP, 404. Код выхода: 0 — чисто, 1 — были ошибки, 2 — не уложились во время.

Действия (каждое можно повторять):
  --open=<app>          открыть программу; нет такой — ошибка
  --args=<json>         аргументы для предыдущего --open (или для следующего, если --open ещё не было)
  --eval=<js>           выполнить на странице; await можно, результат последнего выражения печатается
  --wait=<мс>           подождать
  --shot=<файл.png>     снимок экрана
  --script=<файл.mjs>   сценарий: export default async (page, { pages, log }) => { … }

Настройки:
  --feature=<имя|файл>  подключить фичу js/wow/<имя>.js, не вписывая её в READY (os18.js подменяется на лету);
                        вместо имени можно дать путь к файлу где угодно. Можно несколько
  --hash=<#тип=…>       открыть сайт с этим хешем
  --store=<json>        заранее положить в хранилище: '{"coins":500}' станет zos:coins (fastboot и welcomed уже стоят)
  --size=1440x900       размер окна
  --dpr=2.5             плотность экрана, то есть масштаб системы (по умолчанию 1, у --mobile 2)
  --mobile              телефон 390x844 с пальцем вместо мыши
  --dark  --reduced     тёмная тема системы; «меньше движения»
  --en                  английская версия (static/en/)
  --tabs=<N>            несколько окон одного профиля: BroadcastChannel и storage между ними работают
  --timeout=<с>         общий предел, по умолчанию 60
  --static=<каталог>    другой корень сайта

На странице есть объект zos с модулями: zos.wm, zos.util, zos.sound, zos.kit, zos.codec, zos.amphub, zos.desktop,
zos.deskfiles, zos.trophies… и zos.load('js/wow/x.js') для остальных. Пример:
  node tools/smoke.mjs --feature=scope --open=scope --wait=1500 --eval="zos.wm.openWindows().length" --shot=scope.png

Объект page в сценарии (координаты — в пикселях страницы; вместо x, y везде можно дать селектор):
  await page.eval(js | функция, ...аргументы)     await page.shot(файл)          await page.wait(мс)
  await page.until(js | функция, мс = 5000)       ждать, пока не станет истиной
  await page.click(x, y, { button: 'right', count: 2 })   await page.move(x, y)   await page.drag([x, y], [x, y])
  await page.key('Enter', { ctrl: true })         await page.type('текст')       await page.tap(x, y)
  await page.drop(x, y, [путь | { name, data }])  бросить настоящие файлы        await page.open(app, args)
  await page.downloads()                          скачанные файлы (пути)
  page.expect(/регулярка/)                        эта ошибка задумана: не считать её; не случилась — ошибка`;

// ------------------------------------------------------------------ аргументы
const here = path.dirname(url.fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
if (argv.includes('--help') || argv.includes('-h')) { console.log(HELP); process.exit(0); }
const o = { store: {}, features: [], size: [1440, 900], tabs: 1, timeout: 60, hash: '', static: path.join(here, '../zhelezo-os/static') };
const acts = [];
let looseArgs = null;
const json = (k, v) => { try { return JSON.parse(v); } catch (e) { console.log(`--${k}: это не JSON: ${v}`); process.exit(2); } };
for (const a of argv) {
  const m = /^--([a-z]+)(?:=([\s\S]*))?$/.exec(a), k = m?.[1], v = m?.[2] ?? '';
  if (k === 'open') { acts.push({ k, v, args: looseArgs || {} }); looseArgs = null; }
  else if (k === 'args') { const last = acts.findLast(x => x.k === 'open'), j = json(k, v); if (last) last.args = j; else looseArgs = j; }
  else if (['eval', 'wait', 'shot', 'script'].includes(k)) acts.push({ k, v });
  else if (k === 'feature') o.features.push(v);
  else if (k === 'store') Object.assign(o.store, json(k, v));
  else if (k === 'size') o.size = v.split('x').map(Number);
  else if (k === 'tabs' || k === 'timeout' || k === 'dpr') o[k] = +v;
  else if (k === 'hash') o.hash = v.startsWith('#') || !v ? v : '#' + v;
  else if (k === 'static') o.static = v;
  else if (['mobile', 'dark', 'reduced', 'en'].includes(k)) o[k] = true;
  else { console.log(`Не понимаю «${a}». Справка: node tools/smoke.mjs --help`); process.exit(2); }
}
if (o.mobile && !argv.some(a => a.startsWith('--size='))) o.size = [390, 844];

const root = path.resolve(o.static), base = o.en ? '/en/' : '/';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'zos-smoke-'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
const expected = [];
const bad = (what, text) => {
  const e = expected.find(x => x.re.test(text));
  if (e) { e.hits++; console.log(`  (ожидаемо) ${what}: ${String(text).split('\n')[0]}`); return; }
  errors.push(what); console.log(`✖ ${what}: ${text}`);
};

// ------------------------------------------------------------------ сервер
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };
const swap = new Map();         // адрес → файл не из static
const names = o.features.map(f => {
  if (/^[a-z0-9-]+$/i.test(f)) return f;
  const name = path.basename(f).replace(/\.m?js$/, '');
  swap.set(`${base}js/wow/${name}.js`, path.resolve(f));
  return name;
});
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const send = (code, type, body) => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(body); };
  if (p === '/__smoke') return send(200, MIME['.html'], '<!doctype html><title>smoke</title>');
  if (p === '/api/stream') return send(204, 'text/plain', '');           // бэкенда нет: сайт сразу уходит в автономный режим
  let file = swap.get(p) || path.join(root, p);
  if (!swap.has(p) && file !== root && !file.startsWith(root + path.sep)) return send(403, 'text/plain', '');
  if (p.endsWith('/')) file = path.join(file, 'index.html');
  fs.readFile(file, (e, body) => {
    if (e) { if (p !== '/favicon.ico') bad('404', p); return send(404, 'text/plain', 'нет такого'); }
    if (names.length && p === `${base}js/os18.js`) {
      const src = body.toString('utf8'), out = src.replace(/const READY = \[([^\]]*)\]/, (_, had) => `const READY = [${[...new Set([...had.split(',').map(s => s.trim().replace(/['"]/g, '')).filter(Boolean), ...names])].map(n => `'${n}'`)}]`);
      if (!/const READY = \[/.test(src)) bad('smoke', 'не нашёл READY в os18.js, --feature не сработает');
      body = out;
    }
    send(200, MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', body);
  });
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;

// ------------------------------------------------------------------ браузер
const EXE = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(f => fs.existsSync(f));
if (!EXE) { console.log('Не нашёл ни Chrome, ни Edge'); process.exit(2); }
const profile = path.join(tmp, 'profile'), downloads = path.join(tmp, 'downloads');
fs.mkdirSync(downloads);
const chrome = spawn(EXE, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, `--window-size=${o.size.join(',')}`,
  '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync', '--disable-component-update', '--disable-default-apps',
  '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--lang=ru',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
  '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', 'about:blank'], { stdio: 'ignore' });

// Убираем за собой всегда: при успехе, падении, Ctrl+C и по таймауту. Завершаем только свой процесс и его детей
let cleaned = false;
function cleanup() {
  if (cleaned) return;
  cleaned = true;
  server.close(); server.closeAllConnections?.();
  // Ждать в обработчике exit можно только так. Под нагрузкой Chrome умирает не сразу, а Windows не сразу отпускает файлы профиля:
  // добиваем свой процесс (с детьми) и стираем каталог по очереди, до десяти секунд
  const nap = new Int32Array(new SharedArrayBuffer(4));
  const alive = () => { try { process.kill(chrome.pid, 0); return chrome.exitCode === null; } catch { return false; } };
  for (let i = 0; i < 50; i++) {
    if (i % 10 === 0 && alive()) {
      if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' });
      else chrome.kill('SIGKILL');
    }
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* ещё держит */ }
    if (!fs.existsSync(tmp)) return;
    Atomics.wait(nap, 0, 0, 200);
  }
  console.log(`(временный каталог не удалился: ${tmp})`);
}
process.on('exit', cleanup);
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(130));
setTimeout(() => { console.log(`✖ таймаут: не уложились в ${o.timeout} с`); process.exit(2); }, o.timeout * 1000).unref();

// ------------------------------------------------------------------ CDP
async function connect() {
  const f = path.join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 200; i++) {
    try { const [port, p] = fs.readFileSync(f, 'utf8').split('\n'); if (p) return new WebSocket(`ws://127.0.0.1:${port.trim()}${p.trim()}`); } catch { /* ещё не готов */ }
    if (chrome.exitCode !== null) throw new Error(`браузер вышел с кодом ${chrome.exitCode}`);
    await sleep(75);
  }
  throw new Error('браузер не открыл отладочный порт');
}
const ws = await connect();
await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('нет связи с браузером')); });
let seq = 0;
const waiting = new Map(), sessions = new Map();
const send = (method, params = {}, sessionId) => new Promise((ok, no) => {
  const id = ++seq;
  waiting.set(id, { ok, no, method });
  ws.send(JSON.stringify({ id, method, params, sessionId }));
});
ws.onmessage = e => {
  const m = JSON.parse(e.data);
  if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); if (m.error) w?.no(new Error(`${w.method}: ${m.error.message}`)); else w?.ok(m.result); return; }
  sessions.get(m.sessionId)?.(m.method, m.params);
};
const valueOf = a => ('value' in a ? (typeof a.value === 'string' ? a.value : JSON.stringify(a.value)) : a.description || a.unserializableValue || a.type);
const mine = u => !u || u.startsWith(origin) || !/^(https?|wss?):/.test(u);

function listen(sessionId, tag) {
  const call = (m, p) => send(m, p, sessionId);
  const ready = new Set(['Runtime.enable', 'Log.enable']);
  sessions.set(sessionId, (method, p) => {
    if (method === 'Runtime.consoleAPICalled') {
      const text = p.args.map(valueOf).join(' ');
      if (p.type === 'error' || p.type === 'assert') bad(tag + 'консоль', text);
      else if (p.type === 'warning') { if (/^(os18|kit):/.test(text)) bad(tag + 'фича', text); else console.log(`  ${tag}предупреждение: ${text}`); }
      else console.log(`  ${tag}console.${p.type}: ${text}`);
    } else if (method === 'Runtime.exceptionThrown') {
      const d = p.exceptionDetails;
      bad(tag + 'исключение', `${d.exception?.description || d.text} (${d.url || ''}:${d.lineNumber + 1})`);
    } else if (method === 'Log.entryAdded') {
      const x = p.entry;
      if (x.source === 'network' && mine(x.url)) { if (!/404/.test(x.text) && !/api\/stream$/.test(x.url || '')) bad(tag + 'сеть', `${x.text} ${x.url || ''}`); }      // о своих 404 скажет сервер
      else if (!mine(x.url) && x.source === 'network') console.log(`  ${tag}чужой сайт: ${x.text} ${x.url}`);
      else if (x.level === 'error') bad(tag + (x.source === 'security' ? 'CSP' : x.source), `${x.text} ${x.url || ''}`);
    } else if (method === 'Page.javascriptDialogOpening') call('Page.handleJavaScriptDialog', { accept: true }).catch(() => {});
    else if (method === 'Target.attachedToTarget') {          // фреймы и воркеры: их ошибки тоже наши
      const t = p.targetInfo;
      if (!mine(t.url)) return;
      listen(p.sessionId, `${tag}[${t.type}] `);
      for (const m of ready) send(m, {}, p.sessionId).catch(() => {});
    }
  });
  return call;
}

// ------------------------------------------------------------------ страница
const KEYS = { Enter: [13, '\r'], Escape: [27], Tab: [9], Backspace: [8], Delete: [46], ' ': [32, ' ', 'Space'], ArrowLeft: [37], ArrowUp: [38], ArrowRight: [39], ArrowDown: [40], Home: [36], End: [35], PageUp: [33], PageDown: [34] };
class Page {
  constructor(call, n) { this.call = call; this.n = n; }
  async eval(js, ...args) {
    const expression = typeof js === 'function' ? `(${js})(${args.map(a => JSON.stringify(a) ?? 'undefined').join(', ')})` : js;
    const oops = r => { if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || String(r.exceptionDetails.exception?.value ?? r.exceptionDetails.text)); return r.result; };
    let r = oops(await this.call('Runtime.evaluate', { expression, awaitPromise: true, replMode: true, userGesture: true }));
    // в режиме REPL обещание в конце выражения само не раскрывается: дожидаемся его отдельно
    if (r.subtype === 'promise') r = oops(await this.call('Runtime.awaitPromise', { promiseObjectId: r.objectId }));
    if (!r.objectId) return 'value' in r ? r.value : r.unserializableValue;
    try { return oops(await this.call('Runtime.callFunctionOn', { objectId: r.objectId, functionDeclaration: 'function () { return this; }', returnByValue: true })).value; }
    catch { return r.description; }             // окно, узел, звуковой контекст: целиком не передать
  }
  async until(js, ms = 5000) {
    for (const t0 = Date.now(); ;) {
      const v = await this.eval(js);
      if (v) return v;
      if (Date.now() - t0 > ms) throw new Error(`не дождался за ${ms} мс: ${js}`);
      await sleep(50);
    }
  }
  wait(ms) { return sleep(ms); }
  expect(re) { expected.push({ re, hits: 0 }); }
  async shot(file) {
    const { data } = await this.call('Page.captureScreenshot', { format: 'png' });
    const f = path.resolve(file);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, Buffer.from(data, 'base64'));
    console.log(`  снимок: ${f}`);
    return f;
  }
  async open(app, args = {}) {
    const ok = await this.eval((a, b) => !!zos.wm.open(a, b), app, args);
    if (!ok) throw new Error(`программа «${app}» не зарегистрирована`);
    await sleep(450);
  }
  // (x, y, ...rest) или (селектор, ...rest) → [x, y, ...rest]
  async at(a) {
    if (typeof a[0] !== 'string') return a;
    const p = await this.eval(s => { const el = document.querySelector(s); if (!el) return null; el.scrollIntoView({ block: 'nearest' }); const r = el.getBoundingClientRect(); return r.width ? [r.left + r.width / 2, r.top + r.height / 2] : null; }, a[0]);
    if (!p) throw new Error(`не вижу на странице: ${a[0]}`);
    return [...p, ...a.slice(1)];
  }
  // стол бывает мельче обычного (js/fit.js): сценарий, как и код сайта, считает в пикселях стола, а браузеру нужны видимые
  async seen(...v) { const k = await this.eval('globalThis.zosFit?.k || 1'); return v.map(n => n * k); }
  async mouse(type, x, y, more) { [x, y] = await this.seen(x, y); return this.call('Input.dispatchMouseEvent', { type, x, y, ...more }); }
  async move(...a) { const [x, y] = await this.at(a); await this.mouse('mouseMoved', x, y); }
  async click(...a) {
    const [x, y, { button = 'left', count = 1 } = {}] = await this.at(a);
    await this.mouse('mouseMoved', x, y);
    for (let i = 1; i <= count; i++) { await this.mouse('mousePressed', x, y, { button, buttons: { left: 1, right: 2, middle: 4 }[button] || 1, clickCount: i }); await this.mouse('mouseReleased', x, y, { button, clickCount: i }); }
  }
  async drag(from, to, steps = 12) {
    const [x, y] = await this.at([from].flat()), [u, v] = await this.at([to].flat());
    await this.mouse('mouseMoved', x, y);
    await this.mouse('mousePressed', x, y, { button: 'left', buttons: 1, clickCount: 1 });
    for (let i = 1; i <= steps; i++) { await this.mouse('mouseMoved', x + (u - x) * i / steps, y + (v - y) * i / steps, { button: 'left', buttons: 1 }); await sleep(12); }
    await this.mouse('mouseReleased', u, v, { button: 'left', clickCount: 1 });
  }
  async tap(...a) {
    const [x, y] = await this.seen(...await this.at(a));
    await this.call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await this.call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  async key(key, { ctrl, shift, alt, meta } = {}) {
    const [vk, text, code = key] = KEYS[key] || (/^F\d+$/.test(key) ? [111 + +key.slice(1)] : [key.toUpperCase().charCodeAt(0), key, /[a-z]/i.test(key) ? 'Key' + key.toUpperCase() : /\d/.test(key) ? 'Digit' + key : key]);
    const p = { key, code, windowsVirtualKeyCode: vk, modifiers: (alt ? 1 : 0) | (ctrl ? 2 : 0) | (meta ? 4 : 0) | (shift ? 8 : 0) };
    await this.call('Input.dispatchKeyEvent', { type: text && !ctrl && !alt ? 'keyDown' : 'rawKeyDown', ...p, ...(text && !ctrl && !alt ? { text } : {}) });
    await this.call('Input.dispatchKeyEvent', { type: 'keyUp', ...p });
  }
  type(text) { return this.call('Input.insertText', { text }); }
  async drop(...a) {
    const [x0, y0, list] = await this.at(a), [x, y] = await this.seen(x0, y0);
    const files = [list].flat().map((f, i) => {
      if (typeof f === 'string') return path.resolve(f);
      const dir = path.join(tmp, `drop-${this.n}-${++seq}-${i}`);
      fs.mkdirSync(dir);
      fs.writeFileSync(path.join(dir, path.basename(f.name)), f.data);
      return path.join(dir, path.basename(f.name));
    });
    const data = { items: [], files, dragOperationsMask: 1 };
    for (const type of ['dragEnter', 'dragOver', 'drop']) await this.call('Input.dispatchDragEvent', { type, x, y, data });
  }
  async downloads() {
    for (let i = 0; i < 40; i++) {
      const all = fs.readdirSync(downloads);
      if (all.length && !all.some(f => f.endsWith('.crdownload'))) return all.map(f => path.join(downloads, f));
      await sleep(50);
    }
    return [];
  }
}

const MODS = { wm: 'js/wm.js', util: 'js/util.js', sound: 'js/sound.js', desktop: 'js/desktop.js', deskfiles: 'js/deskfiles.js', kit: 'js/wow/kit.js', codec: 'js/wow/codec.js', amphub: 'js/wow/amphub.js' };
async function newTab(n) {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', newWindow: n > 0 });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const call = listen(sessionId, o.tabs > 1 ? `[вкладка ${n + 1}] ` : ''), page = new Page(call, n);
  await Promise.all(['Runtime.enable', 'Log.enable', 'Page.enable'].map(m => call(m)));
  await call('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true });
  await call('Emulation.setFocusEmulationEnabled', { enabled: true });
  await call('Emulation.setDeviceMetricsOverride', { width: o.size[0], height: o.size[1], deviceScaleFactor: o.dpr || (o.mobile ? 2 : 1), mobile: !!o.mobile });
  if (o.mobile) await call('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: o.dark ? 'dark' : 'light' }, { name: 'prefers-reduced-motion', value: o.reduced ? 'reduce' : 'no-preference' }] });
  if (!n) {
    await send('Browser.grantPermissions', { origin, permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] });
    await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads });
    await call('Page.navigate', { url: origin + '/__smoke' });
    await page.until("location.pathname === '/__smoke' && document.readyState === 'complete'");
    const { settings, ...rest } = o.store;
    await page.eval(s => { for (const [k, v] of Object.entries(s)) localStorage.setItem('zos:' + k, JSON.stringify(v)); }, { welcomed: true, newsSeen: '2.0', muted: false, settings: { fastboot: true, ...settings }, ...rest });
  }
  await call('Page.navigate', { url: origin + base + o.hash });
  await page.until("location.pathname !== '/__smoke' && location.href !== 'about:blank' && document.body?.dataset.stage === 'power'", 15000);
  await page.click('#powerBtn');
  await page.until("document.body.dataset.stage === 'desktop'", 20000);
  const mods = Object.entries(MODS).filter(([, f]) => fs.existsSync(path.join(root, base, f)));
  await page.eval(async (mods, root) => {
    const load = f => import(new URL(f, root));
    globalThis.zos = Object.fromEntries(await Promise.all(mods.map(async ([k, f]) => [k, await load(f)])));
    zos.load = load;
    if (zos.amphub) zos.amphub = zos.amphub.amphub;
  }, mods, origin + base);
  return page;
}

// ------------------------------------------------------------------ поехали
try {
  const pages = [];
  for (let n = 0; n < o.tabs; n++) pages.push(await newTab(n));
  const page = pages[0];
  await sleep(300);
  for (const a of acts) {
    if (a.k === 'open') await page.open(a.v, a.args);
    else if (a.k === 'wait') await sleep(+a.v);
    else if (a.k === 'shot') await page.shot(a.v);
    else if (a.k === 'eval') console.log('  →', JSON.stringify(await page.eval(a.v)));
    else if (a.k === 'script') {
      const mod = await import(url.pathToFileURL(path.resolve(a.v)));
      await mod.default(page, { pages, log: (...x) => console.log(' ', ...x) });
    }
  }
  await sleep(250);             // последние ошибки успевают долететь
} catch (e) { bad('сценарий', e.stack || e.message); }
for (const e of expected) if (!e.hits) { errors.push('ждали'); console.log(`✖ ждали ошибку ${e.re}, а её не было`); }
console.log(errors.length ? `ОШИБОК: ${errors.length}` : 'ЧИСТО: ошибок нет');
// по-хорошему браузер закрывает всех своих детей сам; не успел — добьёт cleanup
const gone = new Promise(r => chrome.once('exit', r));
send('Browser.close').catch(() => {});
await Promise.race([gone, sleep(4000)]);
process.exit(errors.length ? 1 : 0);
