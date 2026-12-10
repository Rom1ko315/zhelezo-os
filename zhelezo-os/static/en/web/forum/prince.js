





export const PRINCE_GOSSIP = [
  { id: 'g-prince', when: s => !!s.num && s.num('prince') >= 1, ic: '👑', title: 'Certificate for faraway customs: "the bearer is a genuine ironhead"', sub: 'requested by you-know-who', posts: [
    ['prince', 'Dearest friends! My heir {me} has paid the customs fee. Customs now requires a certificate stating that {me} is a genuine ironhead and not a bot. I kindly ask the moderator to sign. This message contains no advertising.'],
    ['dust', 'Wait, somebody actually paid?! In RAM?'],
    ['sleepy', 'Downloaded RAM, probably. Told you it would come in handy.'],
    ['tihiy', '…'],
    ['senpai', 'To the Prince: I\'m holding off on a second warning for now, out of curiosity. I\'ll sign the certificate, but not for just anybody: only for someone who has closed at least one big quest from the quest board. For Newbies on Probation I have signed nothing since 2006.'],
  ],
  
  more: s => (s.num('prince') >= 2 ? [
    ['senpai', 'Signed. "The bearer, {me}, is a genuine ironhead: repairs things instead of throwing them out." Stamped it with a bolt. It\'s the only seal I\'ve got.'],
    ['prince', 'Much obliged! Customs is already holding the certificate up to the light and biting it.'],
  ] : []),
  act: 'cert' },
  { id: 'g-prince-done', when: s => !!s.num && s.num('prince') >= 3, ic: '📦', title: 'The Prince\'s warning has been lifted', sub: 'and he\'s been renamed, apparently', posts: [
    ['senpai', 'For the record: the warning on user Data_Center_Prince has been lifted. He turned out to be not a spammer but a night-shift sysadmin who had been bored for twenty years. {me} read his emails all the way through and opened the package. I couldn\'t have.'],
    ['dust', 'So what was in it? Four million bolts?'],
    ['prince', 'One. The rest all have jobs. Sorry about the mass mailing: a data center gets very quiet at night.'],
    ['lamp', 'Gena, is that you?! You and I built a rack together back in 2003!'],
    ['prince', 'Analog?! I kept wondering who around here remembers everything.'],
    ['tihiy', 'Welcome. The Classifieds are closed to advertising. That goes for you too.'],
    ['kabel', 'And keep the bolt. As a spare. That\'s how we do things here.'],
  ] },
];


export const CERT = {
  label: '📄 Ask the moderator to sign the certificate',
  deny: 'Seasoned_Senpai: "First close at least one big quest from the quest board. Then we\'ll talk."',
  done: '📄 The certificate is signed and on its way to customs at the faraway data center. They\'ll write about what happens next.',
};


export const PRINCE_NEED = { fee: 1, cert: 2, box: 3 };       
export const HELP_PRINCE = { id: 'prince', icon: '👑', title: 'The Prince\'s Inheritance', items: [
  ['fee', 'customs fee', [
    ['tihiy', 'He\'s asking for RAM. You have none to spare. But somebody in that same mailbox is giving it away for free.'],
    ['sleepy', 'I downloaded 16 GB from an email. Couldn\'t install them, but they\'re in my name now. Maybe that\'s what you pay with?'],
    ['senpai', 'IronMail → "Spam" → the "DOWNLOAD more RAM" email → "Download 16 GB of RAM". Then the prince\'s email → "Transfer 2 GB of RAM". Yes, one piece of spam pays for another. If the emails aren\'t there yet, hit "Get Mail".']]],
  ['cert', 'certificate for customs', [
    ['kabel', 'Only one person signs certificates around here. It says so in his rank. And the request is posted right where they talk about the shop.'],
    ['lamp', 'The moderator signs nothing for Newbies on Probation. Close at least one big quest from the quest board, then come back.'],
    ['senpai', 'The "Shop Talk" section → the "Certificate for faraway customs" thread → the button at the bottom of the thread. You need a status of at least "Shows Promise": one closed quest out of five (the cat, the bolt, the firmware, the whole job board or the whole night shift).']]],
  ['box', 'package', [
    ['dust', '"Hold for Pickup" means it\'s sitting there, waiting. In the place where everything sits and waits for a buyer.'],
    ['tihiy', 'The Swap Meet. Palych. He charges for storage in washers. The only thing he gives away free is advice.'],
    ['senpai', 'IronNavigator → swapmeet.iron → "Hold for Pickup" at the top → "Pick up". Storage costs 30 washers: Repair Bench customers pay in those.']]],
] };
export const DEFAULT_TEXT_PRINCE = 'A prince wrote to me. A real one! I think. And I think I\'ve gotten myself into something.';
