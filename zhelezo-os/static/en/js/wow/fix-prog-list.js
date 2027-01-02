



export const PROGS = [
  { id: 'skler', rank: 'C', size: 'M', icon: '🧠', name: 'Forgetful.exe', title: 'I remember half the password', who: ['🧩', 'Half The RAM'], stamp: 'his unlocked, other sent back',
    quote: 'I locked the laptop\'s settings with a password so nobody could get in. Nobody has. Me neither. I remember half the password, but which half…',
    thanks: 'So the questioning was for my sake. If somebody swipes mine, I hope they get turned down too! I came up with a new password and wrote it down. Now to remember where.',
    help: 'The settings password isn\'t guarded by the BIOS chip but by the keyboard controller. It writes the password down more than once and checks the records against each other. Remove only some of them, and you get a laptop that doesn\'t believe itself.\n\nBackup first, edits second: without a backup there\'s no way back.\n\nNobody learns the password itself along the way. The disk stays locked: it has its own lock and its own key.\n\nFor a request like this, a laptop is accepted only from its owner. The Leash is a remote lock: the owner turns it on when the laptop goes missing. Somebody else\'s tag with no paper, an active Leash, "got it second-hand": any one of these is enough to refuse.' },
  { id: 'vatt', rank: 'C', size: 'M', icon: '🧊', name: 'WattBack', title: 'It\'s not warm and I\'m scared', who: ['🥵', 'Running Hot'], stamp: 'running hot again',
    quote: 'It\'s cold! For the first time in my life nothing\'s running hot, and I\'m scared. The game crawls, the fan is silent. Put it back the way it was!',
    thanks: 'It\'s hot! My baby! I put a mug on top, I\'m testing. And the thin charger went in with the delicates.',
    help: 'A laptop\'s graphics card is allowed to draw a certain amount of power. Sometimes the allowance gets stuck at the bottom: it\'s rated for 115 watts, and it gets 30. The temperature is fine, the charger is in, and the game crawls.\n\nOne reading isn\'t a diagnosis yet. Take three in a row.\n\nThe cure goes step by step, from gentle to harsh, with a new reading after each. On the last step the screen will blink, so save your work first.\n\nOn battery the power is cut on purpose, that\'s not a fault. And no program can cure a thin charger.' },
  { id: 'sytom', rank: 'D', size: 'M', icon: '🔋', name: 'Snack Gauge', title: 'Remind me, just don\'t nag', who: ['😴', 'Sleepy Cooler'], stamp: 'fed on time',
    quote: 'The mouse falls asleep before I do, and that takes some doing. Remind me when to feed it. Just don\'t nag. Naggers get switched off.',
    thanks: 'Called twice. Only twice! And both times for a reason. For that I\'d even wake up. Not now. But I will.',
    help: 'The reminder rings once, when the charge drops below 30%. It rings again only after the device has been charged to 33% and has dropped back down. The gap is there so the bell doesn\'t chatter at the threshold.\n\nThe "≈" sign means an estimate from the voltage. Sometimes a device gives one word instead of a percentage: "Good". You can\'t compare a word with thirty, so there\'s no reminder for it.\n\nWhat the program can\'t hear, it doesn\'t make up.' },
];

export const REPO = {
  vatt: 'https://github.com/Rom1ko315/DellGpuPowerFix',
  sytom: 'https://github.com/Rom1ko315/logi-battery',
};
