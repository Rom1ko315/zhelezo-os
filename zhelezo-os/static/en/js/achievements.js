
import { store, bus, toast } from './util.js';
import { sfx } from './sound.js';

export const ACH = [
  { id: 'boot', icon: '⏻', title: 'Here We Go', desc: 'Powered on IronOS' },
  { id: 'bios', icon: '🔧', title: 'BIOS Tinkerer', desc: 'Entered BIOS Setup', hint: 'People press something during POST…' },
  { id: 'oc_fail', icon: '🔥', title: 'Too Many MHz', desc: 'Overclocked the RAM to 9000 MHz', hint: 'There\'s a very brave frequency in the BIOS' },
  { id: 'feed', icon: '🍙', title: 'Breadwinner', desc: 'Fed Server-tan' },
  { id: 'feed10', icon: '👩‍🍳', title: 'Head Chef', desc: 'Fed Server-tan 10 times' },
  { id: 'pet', icon: '💕', title: 'Headpats: Unlimited', desc: 'Gave Server-tan a headpat' },
  { id: 'wake', icon: '⏰', title: 'Alarm Clock', desc: 'Woke Server-tan up at night', hint: 'She sleeps at night…' },
  { id: 'bsod', icon: '💙', title: 'Blue Is My Color', desc: 'Crashed the system to a blue screen', hint: 'Try something really dangerous in the terminal' },
  { id: 'sudo', icon: '🚓', title: 'This Incident Will Be Reported', desc: 'Tried your luck with sudo', hint: 'The terminal knows one magic word' },
  { id: 'neofetch', icon: '🐧', title: 'I use Ubuntu btw', desc: 'Ran neofetch' },
  { id: 'hacker', icon: '🕶️', title: 'Hacker in a Hoodie', desc: 'Hacked the fridge', hint: 'hack' },
  { id: 'sweep_win', icon: '🏅', title: 'Bomb Squad, Electrical Division', desc: 'Found every bulging cap' },
  { id: 'sweep_lose', icon: '💥', title: 'Pop!', desc: 'Stepped on a bulging cap' },
  { id: 'paste', icon: '🧴', title: 'The Master\'s Pea', desc: 'Applied thermal paste for a score of 90+' },
  { id: 'paste_bad', icon: '🥪', title: 'Sandwich', desc: 'Laid the thermal paste on thicker than butter', hint: 'Don\'t be stingy with the paste' },
  { id: 'guestbook', icon: '✍️', title: 'Left a Mark', desc: 'Signed the guestbook' },
  { id: 'konami', icon: '🌈', title: '+30% FPS', desc: 'Entered the secret code', hint: '↑↑↓↓…' },
  { id: 'saver', icon: '☕', title: 'Coffee Break', desc: 'Waited for the screensaver' },
  { id: 'night', icon: '🦉', title: 'Night Owl', desc: 'Dropped in between midnight and 5 a.m.' },
  { id: 'trash', icon: '🔩', title: 'The Bolt Stays', desc: 'Tried to empty the Recycle Bin' },
  { id: 'dj', icon: '🎧', title: 'DJ Chiptune', desc: 'Played some music in ChipAmp' },
  { id: 'oracle', icon: '🔮', title: 'Prophet', desc: 'Consulted the oracle 5 times' },
  { id: 'explorer', icon: '🧭', title: 'Explorer', desc: 'Opened every program' },
  { id: 'shutdown', icon: '🌙', title: 'Shut Down Properly', desc: 'Shut down from the Start menu' },
  { id: 'arcade', icon: '🕹️', title: 'Blew on the Cartridge', desc: 'Powered on the PixelBox-8' },
  { id: 'runner', icon: '🏃', title: 'Marathon Runner', desc: 'Scored 1000 points in Board Runner' },
  { id: 'cable', icon: '🔌', title: 'Cable Management', desc: 'Grew a cable 20 segments long' },
  { id: 'boss', icon: '🛡️', title: 'Botnet Down', desc: 'Beat the boss in Firewall' },
  { id: 'dust', icon: '🧹', title: 'Clean Heatsink', desc: 'Cleared a level in Dust Buster' },
  { id: 'hall', icon: '🏛️', title: 'Hall of Fame', desc: 'Made the shared top 10 in any game' },
  { id: 'builder', icon: '🖥️', title: 'System Builder', desc: 'Built a PC and it posted' },
  { id: 'blackscreen', icon: '⬛', title: 'No Signal', desc: 'Forgot to plug in a cable', hint: 'Cables matter' },
  { id: 'artist', icon: '🎨', title: 'Artist', desc: 'Hung a drawing in the IronPaint gallery' },
  { id: 'surfer', icon: '🏄', title: 'Web Surfer', desc: 'Visited TechnoCats in IronNavigator' },
  { id: 'stress', icon: '🧯', title: 'The Thermal Pad Held', desc: 'Survived a minute of IronStress with zero errors' },
  { id: 'hwinfo', icon: '🔬', title: 'I Know My Hardware', desc: 'Ran every benchmark in IronInfo' },
  { id: 'fur', icon: '🍩', title: 'Fuzzy', desc: 'Finished the Fuzzy Donut benchmark or roasted the GPU for a minute' },
  { id: 'radar', icon: '📡', title: 'Air Traffic Control', desc: 'Checked the Guest Radar' },
  { id: 'diary', icon: '📔', title: 'Other People\'s Diaries', desc: 'Read Server-tan\'s diary. She doesn\'t mind' },
  { id: 'mail', icon: '✉️', title: 'You\'ve Got Mail', desc: 'Read a message in IronMail' },
  { id: 'ram', icon: '💾', title: 'Downloaded More RAM', desc: 'Downloaded 16 GB of RAM, 100% free, no credit card required', hint: 'The spam folder has a very generous offer' },
  { id: 'taskkill', icon: '☠️', title: 'End Task', desc: 'Killed a process in Task Manager', hint: 'Right-click the taskbar' },
  { id: 'hydra', icon: '🐍', title: 'Hydra', desc: 'Grew eight svchost.exe', hint: 'Cut off one head and two grow back' },
  { id: 'boltpart', icon: '🔩', title: 'Something Went Clink', desc: 'Found a piece of the leftover bolt', hint: 'A plain ls in the terminal doesn\'t show everything' },
  { id: 'quest', icon: '🛠️', title: 'Not a Leftover After All', desc: 'Put the bolt back together and found out where it came from', hint: 'Word is, the leftover bolt isn\'t a leftover at all' },
  
  { id: 'oc_ok', icon: '⚡', title: 'Held Together by One Bolt', desc: '9000 MHz passed POST', hint: 'Put the bolt back where it belongs, then visit the BIOS' },
  { id: 'root', icon: '🔓', title: 'The Bolt Vouched for You', desc: 'sudo finally let you in', hint: 'The sudoers file lists those who returned the bolt' },
  { id: 'paw', icon: '🐾', title: 'Someone\'s Been Here', desc: 'Found a cat\'s paw print', hint: 'A cat escaped from TechnoCats and left tracks' },
  { id: 'paws', icon: '🐈', title: 'Paws on the Keyboard', desc: 'Found all four of Barsik\'s paw prints', hint: 'A cat goes where it\'s warm' },
  { id: 'fix1', icon: '🧰', title: 'If It Works, Don\'t Touch It', desc: 'Finished your first job at the Repair Bench', hint: 'A repair shop has opened on the desktop' },
  { id: 'master', icon: '🌡️', title: 'Soldering Deity', desc: 'Finished every job at the Repair Bench', hint: 'From the PSU rocker switch all the way to hot air and flux' },
  { id: 'smoke', icon: '💨', title: 'The Magic Smoke', desc: 'Put the SOIC clip on backwards', hint: 'Red wire goes to pin 1. Or does it?' },
  { id: 'hexkey', icon: '🗝️', title: 'A Strange String', desc: 'Found a hex key from the old firmware', hint: 'Sometimes dmesg grumbles for a reason' },
  { id: 'flash', icon: '💾', title: 'Flash and Pray', desc: 'Flashed the chip and brought the Rev 2.0 board to life', hint: 'They say the Rev 2.0 firmware is sleeping somewhere' },
  { id: 'forum', icon: '💬', title: 'Forum Regular', desc: 'Dropped by the Ironheads Forum', hint: 'A fourth site has appeared on the Iron Web' },
  
  { id: 'shift2', icon: '🌙', title: 'Night Shift', desc: 'Closed your first night-shift job', hint: 'The shop stays open after sundown' },
  { id: 'caramel', icon: '🍬', title: 'Caramelizer', desc: 'Dried sweet tea with hot air', hint: 'Hot air fixes everything. Or does it?' },
  { id: 'honest', icon: '✋', title: 'An Honest "No"', desc: 'Turned down a repair when there was nothing left to fix', hint: 'Not everything that lands on the bench should be fixed' },
  { id: 'shiftmaster', icon: '📋', title: 'Timesheet Closed', desc: 'Closed every night-shift job', hint: 'Five night customers, five check marks' },
  
  { id: 'daily', icon: '🩺', title: 'Diagnosis by Beep', desc: 'Closed the Job of the Day at the Repair Bench', hint: 'Every day a new tower lands on the bench' },
  { id: 'streak', icon: '📆', title: 'Five Days, Perfect Attendance', desc: 'Closed the Job of the Day five days in a row', hint: 'The shop likes people who show up every day' },
  { id: 'shop', icon: '🛒', title: 'One per Customer', desc: 'Bought something at the Swap Meet', hint: 'A market has opened on the Iron Web. They take washers' },
  { id: 'haggle', icon: '🤝', title: 'Open to Offers', desc: 'Talked Palych down', hint: 'Only the lazy pay sticker price at a swap meet' },
  { id: 'passport', icon: '🪪', title: 'Papers, Please', desc: 'Downloaded your Ironhead Passport', hint: 'Every tech needs papers. Ask where the achievements are counted' },
  { id: 'heir', icon: '📦', title: 'Heir to a Faraway Data Center', desc: 'Collected the prince\'s inheritance. All of it there was', hint: 'Sometimes the Spam folder means business' },
  
  { id: 'belt', icon: '🏭', title: 'QC Inspector', desc: 'Inspected forty parts in a single shift on Conveyor', hint: 'The PixelBox-8 has a fifth cartridge' },
  
  { id: 'contract', icon: '🚚', title: 'Turnkey Build', desc: 'Built and delivered all six custom PCs', hint: 'The Bench now does custom builds too' },
  { id: 'exact', icon: '🎯', title: 'Down to the Last Washer', desc: 'Built a job that spent the customer\'s budget exactly', hint: 'Some customers have done the math in advance' },
  { id: 'all', icon: '👑', title: 'Iron Collector', desc: 'Earned every other achievement' },
];


const saved = () => { const v = store.get('ach', []); return Array.isArray(v) ? v.filter(x => typeof x === 'string') : []; };
const got = new Set(saved());

export const has = id => got.has(id);
export const count = () => got.size;

export function unlock(id) {
  if (got.has(id)) return false;
  const a = ACH.find(x => x.id === id);
  if (!a) return false;
  for (const x of saved()) got.add(x);      
  got.add(id);
  store.set('ach', [...got]);
  sfx.achievement();
  toast({ icon: a.icon, title: `Achievement: ${a.title}`, text: a.desc, kind: 'is-ach', ms: 4500 });
  bus.emit('ach', id);
  if (id !== 'all' && ACH.every(x => x.id === 'all' || got.has(x.id))) setTimeout(() => unlock('all'), 1200);
  return true;
}


export function tally(key, threshold, id) {
  const was = store.get('tally:' + key, 0), n = (Number.isFinite(was) ? was : 0) + 1;
  store.set('tally:' + key, n);
  if (n >= threshold) unlock(id);
  return n;
}

export function resetAch() { got.clear(); store.set('ach', []); bus.emit('ach', null); }
