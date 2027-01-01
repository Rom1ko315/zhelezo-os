// ЖелезоOS — точка входа
import { store, isNarrow, bus } from './util.js';
import { connect, hello } from './api.js';
import { open } from './wm.js';
import { initDesktop, applySettings } from './desktop.js';
import { powerScreen, setDesktopHandler } from './boot.js';
import './apps/pet.js';
import './apps/monitor.js';
import './apps/terminal.js';
import './apps/games.js';
import './apps/player.js';
import './apps/misc.js';
import './apps/arcade.js';
import './apps/pcbuild.js';
import './apps/paint.js';
import './apps/browser.js';
import './apps/stress.js';
import './apps/hwinfo.js';
import './apps/fur.js';
import './apps/radar.js';
import './apps/taskmgr.js';
import './apps/mail.js';
import './apps/diary.js';
import './apps/workshop.js';
import { initMail } from './mailbox.js';
import { syncAch } from './os12.js';
import { initDeskCat } from './deskcat.js';
import { syncAch13 } from './os13.js';
import { initSeason } from './season.js';
import { initWallet } from './wallet.js';
import { syncDaily } from './apps/daily.js';
import { initTouchMenu } from './touch.js';
import './apps/passport.js';
import { syncPrince } from './prince.js';
import { syncBuilds } from './builds.js';
// новые программы и эффекты (js/wow/): файл дожидается их загрузки, и только потом появляется экран включения
import { initWow } from './os18.js';

applySettings();
bus.on('settings', applySettings);
connect();
hello();

setDesktopHandler(() => {
  initDesktop();
  initMail();
  syncAch();
  syncAch13();
  initDeskCat();
  initSeason();
  initWallet();
  syncDaily();
  initTouchMenu();
  syncPrince();
  syncBuilds();
  // пришёл по общей ссылке (#track=…) — сразу показываем, что прислали, а приветствие подождёт следующего раза
  const linked = initWow();
  const first = !linked && !store.get('welcomed', false);
  if (first) {
    store.set('welcomed', true);
    setTimeout(() => open('welcome', isNarrow() ? {} : { x: 130, y: 40 }), 500);
  }
});

powerScreen();
