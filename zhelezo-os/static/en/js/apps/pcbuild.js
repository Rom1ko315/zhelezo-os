


import { registerApp, open } from '../wm.js';

registerApp({
  id: 'pcbuild', title: 'Build a PC', icon: '🔧', w: 300, h: 120, color: 'mint', hidden: true,
  render(body, win) {
    
    setTimeout(() => { win.close(); open('workshop', { stand: true }); }, 0);
  },
});
