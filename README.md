# IronOS (ЖелезоOS) 🌸

**A retro operating system that lives in your browser.** A power button, POST, BIOS Setup, a desktop with windows, 27 programs, five websites inside a built-in browser, an 8-bit console, a PC repair simulator, four quests and 69 achievements. And Server-tan: a tamagotchi that used to feel a real server.

**English** · [Русский](README.ru.md)

[![The IronOS desktop: Server-tan's window and the nyash terminal](docs/screenshots/en-desktop.jpg)][demo-en]

### [▶ Power on IronOS][demo-en] · [ЖелезоOS по-русски][demo]

> **About this project.** IronOS was built as an experiment: a way to find out what Claude Code and the current models, Claude Opus 5.5 and Claude Fable 5.2, can actually do. The site first ran on a real server. Later the project was frozen and reworked into the showcase you see here, so that it could live on GitHub as an interesting exhibit of what Claude Code is capable of.

The original site is Russian and is called ЖелезоOS ("zhelezo" means both iron and hardware). IronOS is its full English localization. This page uses the English names.

## Contents

- [At a glance](#at-a-glance)
- [How to try it](#how-to-try-it)
- [The showcase and the live server: what changed](#the-showcase-and-the-live-server-what-changed)
- [The tour](#the-tour)
  - [Powering on: POST and BIOS](#powering-on-post-and-bios)
  - [The desktop](#the-desktop)
  - [Server-tan](#server-tan)
  - [System programs](#system-programs)
  - [Programs about your own PC](#programs-about-your-own-pc)
  - [Music and drawing](#music-and-drawing)
  - [Games](#games)
  - [Mail, diary, radar and the rest](#mail-diary-radar-and-the-rest)
  - [The Repair Bench](#the-repair-bench)
  - [Washers and the Swap Meet](#washers-and-the-swap-meet)
  - [The Iron Web](#the-iron-web)
  - [Quests and achievements](#quests-and-achievements)
  - [New Year](#new-year)
  - [Phones and accessibility](#phones-and-accessibility)
  - [Two languages](#two-languages)
- [Under the hood](#under-the-hood)
- [Repository layout](#repository-layout)
- [Running it yourself](#running-it-yourself)
- [Version history](#version-history)
- [Spoilers](#spoilers)
- [License](#license)
- [Third-party material](#third-party-material)

## At a glance

| | |
|---|---|
| Programs | 27, with 23 icons on the desktop |
| Iron Web sites | 5, plus a secret one |
| PixelBox-8 cartridges | 5 |
| Work at the Repair Bench | 6 repairs, 5 night-shift jobs, a seasonal job, a Job of the Day (12 faults), 6 custom builds |
| Quests | 4 |
| Achievements | 69, plus 3 seasonal ones and an ultra-secret one |
| Music | 9 chiptune tracks and a hidden one, 20 internet radio stations, Claude FM |
| Letters in IronMail | 40 templates |
| Forum | 55 threads, 310 posts, 21 characters |
| Languages | Russian and English, 4,789 translated strings |
| Dependencies | none: no npm, no pip, no build step |
| Image and sound files | none: the interface is drawn in code and all audio is synthesized with WebAudio |
| Code size | about 11,400 lines of JS in the core and programs, 4,200 lines in the Iron Web sites, 1,600 lines of CSS, 930 lines of Python |

## How to try it

1. Open [IronOS][demo-en] and press the power button. It is better with sound.
2. A computer is the most comfortable way in. A phone works too: windows open full screen and a long press stands in for a right click.
3. The language is picked with the JP1 jumper under the power button: "Русский | English".
4. You don't need to read further. If you want hints: `help` and `neofetch` in the terminal, a right click on the desktop, `readme.txt`, the letters in IronMail and the forum in IronNavigator.

All progress is kept in your browser's `localStorage`. "Reset all" in the Control Panel wipes it.

## The showcase and the live server: what changed

The original idea was that Server-tan lives on a real server and feels it. Load the CPU and she sweats. When it is night by the server's clock, she sleeps. Reboot the server and she gets dizzy. Her fullness was shared by every guest, so the whole internet fed her together, and the event feed showed who did what.

GitHub Pages has no backend: it only serves files. So the showcase runs in **standalone mode**: the server's part is played by a module right in the guest's browser (`zhelezo-os/static/js/local.js`). It keeps Server-tan's state, runs the counters and the diary, and simulates the server metrics, the weather and the other guests. None of it is sent anywhere. The site doesn't hide this: the tray says "Standalone mode" and the readings are labeled "demo".

| What | On the live server (November 2026) | In the showcase on GitHub Pages |
|---|---|---|
| Server metrics: CPU, memory, network, temperature | Real, read from `/proc` and `/sys` every 2 seconds | Simulated in the browser: a smooth curve with spikes, "Iron CPU 9000 (demo)" |
| Server-tan's fullness and love | Shared by all guests | Stored in the browser and drained by the real clock: stay away for long and she gets hungry and lonely |
| Other guests | Real people | Simulated: they drop in, feed her and pat her, move their cursors, and each has a country |
| Shared counters and the shared guest goal | Real | Start from made-up numbers and grow from your actions and the "guests'" |
| Guestbook, hall of fame, IronPaint gallery | Shared | Your entries, records and drawings are stored in the browser. Next to them are the "guests'" entries, drawings and records: a generator puts them together, every visitor gets a different set, and it slowly grows |
| Forum polls | Shared votes | Your vote is recorded "in pencil" on top of the forum regulars' votes |
| Weather "outside the data center" | Real, from Open-Meteo | Simulated: plausible for Helsinki and the same for every guest on a given day |
| Guest Radar and Server-tan's Diary | Built from real data | Built from the simulation and labeled "demo"; the diary also records what you did |
| "While you were away" and hunger letters | Arrive | Arrive |
| The "server was rebooted" letter | Arrives | Doesn't arrive: there is nothing to reboot |
| Quests, Repair Bench, games, terminal, sites, achievements, washers | In the guest's browser | Unchanged |

The backend is still in the repository (`zhelezo-os/server/app.py`). The site detects whether one is there: run it locally and IronOS switches to live mode. See [Running it yourself](#running-it-yourself).

## The tour

### Powering on: POST and BIOS

- **Power screen.** A big power button and the language jumper.
- **POST.** An "IronBIOS v6.26, Sakura Megatrends, Inc." screen: the "Iron Lady-sama" board, CPU model, core count, a running memory counter, drives, temperature. On the live server these were the real machine's numbers. The drive list has a line "SATA-1: Leftover bolt ... NOT DETECTED", and the USB devices include "3 cables of unknown purpose".
- **BIOS Setup** opens with DEL. It is driven like the real thing: arrows, Enter, F10, Esc. The mouse works too. Four tabs:
  - Main: clock, CPU, memory, owner, and a "Leftover bolts: 1" line.
  - Overclock: memory frequency 2133 / 3200 / 9000 MHz, Turbo Mode ("Very On" is exactly the same as "On"), RGB lighting, CRT monitor. Choosing 9000 MHz is honestly checked on the next POST.
  - Boot: Fast Boot, sound, and a boot order that ends with a network whose cable is on the floor.
  - Exit: save, exit without saving, setup defaults, and "optimized" defaults that change nothing.
- **Loader** with tips such as "Loading the kettle driver…" and "Counting leftover bolts…".
- **Blue screen.** If you crash the system you get ":(", a creeping percentage, a QR code made of random cells and one of six stop codes, for example `CABLE_ON_THE_FLOOR` or `THERMAL_PASTE_NOT_FOUND`.
- **Shut down and restart** work from the Start menu and from the terminal.

### The desktop

- **Windows** can be dragged, resized, minimized and maximized; a double click on the title bar maximizes.
- **Taskbar** with a button per window and a **tray**: server link indicator, guests online, server CPU load, sound, clock.
- **Start menu** with the guest's nickname and Server-tan's uptime, the program list, Restart and Shut Down.
- **Right click on the desktop:** Refresh (the icons wiggle one after another), New document, New folder, Next wallpaper, the terminal, Task Manager, Display Properties.
- **Your own files.** Documents open in Notepad, are renamed with F2 and can be deleted. You can also feed a spare file to Server-tan by dragging it into her room or onto her icon. While the file is being carried she watches it and opens her mouth, then comments on what she ate. Up to 24 files, all stored in the browser.
- **"Flying Bolts" screensaver** starts after 10 minutes of idling, with a 15-second countdown before it.
- **Looks:** 5 wallpapers and 5 more that have to be earned or bought; light, dark and system themes; a CRT effect; RGB mode ("+30% FPS"); sakura petals.
- **Sound** is fully synthesized: 16 effects, from a window click to the startup jingle.
- **Other guests' cursors**, with a country flag and a nickname. On the live server those were real people; in the showcase they belong to the simulated guests. They can be turned off in the Control Panel.

### Server-tan

A blue-haired girl in headphones, drawn entirely in code (SVG). Her window has a room and a stats panel.

- **Nine moods** driven by server data: just got rebooted, overheated (from 78 °C), overloaded (CPU from 80%), hungry, asleep (at night by server time), happy, loving the company (five guests or more), bored, all good. Each has its own face and lines, and some lines quote real numbers.
- **Five bars:** Fullness, Love, Energy (free CPU), Clear head (free memory), Tidy room (free disk).
- **Buttons:** Feed, Headpat (or just click her) and Wake up, if she is asleep. Each is rate limited.
- **The room:** a window showing the sky for the time of day and the weather, a server rack whose lights blink faster as the load rises, and a three-minute CPU chart.
- **Event feed:** who fed her, patted her, woke her, crashed the system, signed the guestbook, set a record or hung a drawing.
- **A wardrobe of 14 items.** Cat ears, a bow and glasses were unlocked by the guests' shared counters. The crown takes 30 days of uptime without a reboot. The scarf and the sunglasses depend on the weather. The Santa hat follows the calendar. Three items are sold at the Swap Meet, and two more come from a quest and from the seasonal job.
- **Shared guest goal:** a ladder driven by the total number of feedings. 250 brings a ramen bowl, 1,000 a chef's toque, 3,000 bunting under the ceiling, 10,000 gold headphones. The window shows the next milestone and your own contribution.

### System programs

| Program | What it does |
|---|---|
| **My Computer** | Live three-minute charts of CPU, memory and network; temperature, load average, disk, uptime; a table of the server's specs; shared visitor counters |
| **Terminal (nyash)** | Its own shell with history, Tab completion and a pretend file system |
| **Task Manager** | Processes and performance. IronOS windows and `server-tan.exe` are real, the rest is honestly made up |
| **Control Panel** | Wallpaper, theme, effects, guest cursors, progress reset |
| **Notepad** | `readme.txt`, notes and your own desktop documents. Edits are saved in the browser |
| **Recycle Bin** | Six files with a past. It cannot be emptied |
| **Achievements** | The list with hints, and the way into the Ironhead Passport |
| **About IronOS, Welcome** | Version, connection mode, credits |

**The terminal** knows the 40 commands listed by `help`: `help`, `ls`, `cd`, `pwd`, `cat`, `clear`, `neofetch`, `top`, `uptime`, `free`, `df`, `uname`, `ping`, `feed`, `pet`, `whoami`, `date`, `echo`, `fortune`, `nyasay`, `apt`, `open`, `theme`, `matrix`, `hack`, `achievements`, `history`, `mail`, `ps`, `kill`, `taskmgr`, `dmesg`, `strings`, `hexdump`, `workshop`, `sudo`, `rm`, `reboot`, `shutdown`, `exit`. The help text admits that this is not the whole list.

- `neofetch` draws a sakura in ASCII next to the system specs; `top`, `free` and `df` show server data with a few invented lines.
- `ping` measured the real round trip on the live server.
- `feed` and `pet` do what the buttons in Server-tan's window do.
- `hack` breaks into a fridge, `matrix` starts a rain of glyphs, `apt install rgb` turns the lighting on, `nyasay` speaks in a cat's voice.
- `open <program>` opens any program; `ps` and `kill` work on the real windows.
- `sudo` asks for a password and reports the incident. `rm -rf /` without the rights is refused.

The terminal is a game. No command is ever executed on the server: on the live site only pings and feedings left it.

**Task Manager** opens from Start, from a right click on the taskbar, or with Ctrl+Shift+Esc. You can end a task: a window closes, `chrome.exe` frees 64 GB and immediately takes 65, and `explorer.exe` takes the desktop icons with it for a few seconds. The Performance tab shows your browser's real FPS and the server's CPU.

### Programs about your own PC

These three load the guest's computer, not the server, and send their results nowhere.

- **IronInfo** (in the spirit of AIDA64). 12 sections: summary, CPU, GPU (WebGL and WebGPU), memory and storage, display with a measured refresh rate, OS and browser, multimedia (codecs and 4K hardware decoding), network, power, input devices, the site's server, and benchmarks. There are nine benchmarks: memory read, write and copy, memory latency, N-queens, and integer and floating-point tests on one thread and on all of them. The report can be copied to the clipboard.
- **IronStress** (in the spirit of OCCT). A stress test in Web Workers: integer load, matrix multiplication, memory, or a blend. You choose the thread count and the duration, from a minute to "no limit". Every pass is checked against a reference result, and a mismatch counts as an error. There is a speed chart, per-thread speed, page responsiveness and a throttling detector.
- **Fuzzy Donut** (in the spirit of FurMark). A GPU stress test on WebGL2: a torus with fur made of 24 to 192 shells, icing with sprinkles, wind. Four load levels, resolution up to 4K, a 60-second test scored in "donuts", a Roast mode with no time limit, and an FPS graph.

### Music and drawing

[![ChipAmp and PixelBox-8](docs/screenshots/en-pixelbox-chipamp.jpg)][demo-en]

- **ChipAmp.** Nine original chiptune tracks ("Fans at Dawn", "BIOS Blues", "Lullaby for Server-tan", "Blue Screen (lo-fi)" and others) and a tenth row with a padlock. The music is not recorded. It is played on the fly by a three-channel sequencer: a square-wave lead, a triangle bass and noise drums. There is a spectrum of LED bars, a scrolling title and a volume slider. On top of that come 20 internet radio stations from SomaFM and Radio Paradise, and **Claude FM**, Anthropic's lo-fi stream on YouTube.
- **IronPaint.** 32×32 pixel art in a 16-color palette: pencil, eraser, fill, picker, grid, 40 steps of undo. The draft saves itself. In the guests' gallery you can take someone else's drawing and continue it as a copy.

### Games

**PixelBox-8** is a console with a 192×160 screen, an 18-color palette and sprites written as strings right in the code. It is played from the keyboard or with the on-screen gamepad. Each cartridge has its own music, a personal best and a hall of fame.

| Cartridge | Genre | The idea |
|---|---|---|
| **Board Runner** | Endless runner | Server-tan runs along a motherboard: she jumps capacitors, ducks under sparks and collects bolts |
| **Cable** | Snake | A USB cable grows by plugging into ports and must not get tangled |
| **Firewall** | Vertical shooter | Packets, bots and the Botnet boss; weapon power-ups and a shield |
| **Dust Buster** | Breakout | A ball and a brush clear the dust out of a heatsink; four levels on a loop |
| **Conveyor** | Reflex sorting | A QC inspector passes good parts and rejects defects: bulged, burnt, cracked, dead |

**Bad Caps** is minesweeper with bulging capacitors for mines. Three levels: 9×9 with 10 caps, 12×12 with 24, 16×12 with 40. The first click is always safe, there are flags and a long press for phones, and the record is your time.

**Thermal Paste** is a simulator of applying paste to a CPU. You squeeze out a dot or a "snake", press the cooler down and get a grade: lid coverage, how much spilled over the edge, and the temperature under load. The overly generous are told it's a sandwich.

### Mail, diary, radar and the rest

- **IronMail.** A mail client with Inbox and Spam. Nobody sends these letters: they are composed in the browser from what the guest has done. The senders are Server-tan, Iron Lady-sama, Sakura Megatrends, the TechnoCats recovery service, the gremlins who live in the tower, the RAM sticks and the forum robot. There are letters about new versions, replies to achievements ("You crashed me!!"), quest letters and spam from 2005: "DOWNLOAD more RAM 100% FREE" and an inheritance of 4,000,000 bolts. Letters can carry buttons: feed, open a program, change the wallpaper. Outgoing mail is broken: the pigeon went for coffee.
- **Server-tan's Diary.** The server only kept daily numbers: peak load, feedings, visits, guests' countries, reboots, weather. The text of an entry is written by the browser, and identically for everyone, because the generator is seeded with the date. Each day has a mood ("guest day", "hot day", "boring day"), and there is a two-week chart.
- **Guest Radar.** A dot-matrix world map of 144×58 cells with a day/night line computed from the position of the sun. It shows which countries guests are visiting from, the distance to the server and how long light would take to cover it in fiber. The precision stops at the country.
- **Guestbook** in the style of 2005: a visitor counter, "under construction", entries of up to 300 characters, no links.
- **Driver Oracle.** A magic 8-ball answers the big question: should you update your graphics driver right now?
- **Ironhead Passport.** A document drawn on a canvas and downloadable as a PNG: a pixel photo unique to each nickname, tech rank, forum status, stamps for closed deeds, a machine-readable zone and a signature.

### The Repair Bench

Iron Lady's Service Center. The faults are invented, the techniques are real: every job is a scene where you work with your hands instead of picking an answer from a list.

[![The Repair Bench](docs/screenshots/en-repair-bench.jpg)][demo-en]

**The job board.** Six repairs; the harder ones unlock as you close the easy ones.

| Job | Rank | What you do with your hands |
|---|---|---|
| "Won't turn on at all" | E | Inspect the back of the tower: the PSU switch, the monitor cable |
| "Roars like a 747 on takeoff" | D | Take the cooler off and look at its base |
| "Cleaned the socket with a toothbrush" | B | Loupe, tweezers and a needle: socket pins are straightened to the swing of a pendulum, and mistakes are limited |
| "Whining and bulging" | A | Multimeter, soldering iron and blue electrical tape: caps are tested, desoldered and fitted with the right polarity |
| "Bricked by a thunderstorm" | S | Flashing a BIOS chip with a CH341A programmer and a SOIC clip; you hold the write button and don't breathe |
| "Artifacts after mining" | S | Measuring rails, a memory test, flux and a hot air station: the chip has to stay inside a temperature window |

Mistakes don't take the job away, but they can hurt: a reversed capacitor pops, a clip put on backwards lets the magic smoke out, an overheated board bubbles. Most jobs come with a Tech's Handbook that explains the real theory.

**Tech rank** grows with every closed repair: Screwdriver Intern → Friend of the Outlet → Sticker Tamer → Socket Jeweler → Cap Whisperer → Lord of the Flux → Soldering Deity.

**The night shift.** Five jobs from forum members open after two repairs. Instead of a rank, they fill in a timesheet.

| Job | Rank | What you do |
|---|---|---|
| "Tea, two sugars" | C | Take a sticky keyboard apart, wash it and check the typing with a pangram |
| "Two 16s, sees 16" | D | RAM slots, latches, contacts and dual-channel mode |
| "Six fans, all exhaust" | D | Check the airflow with a tissue and turn the fans around |
| "A click, a smell and silence" | B | Find what is shorting the board to the case |
| "Drilled it for a zip tie" | A | Diagnose a drilled graphics card and write a verdict for the customer |

**Job of the Day.** Every day there is a tower on the bench with one of 12 faults, the same for every guest. Nothing needs fixing: you have to name the guilty part. The diagnostic tools: power it on, listen for beeps, read the POST card and the debug LEDs, look and sniff, paperclip the PSU, swap in a known-good part. The fewer checks you need, the higher the fee, and consecutive days earn a bonus.

**Custom builds.** Six customers from rank E to rank S describe what they need in their own words and bring a budget. The parts come from a price list of 43 entries: Bolt CPUs, PixelForce graphics cards, power supplies from honest ones to a no-name "400 W". You assemble the PC, plug in the cables, power it on and hand it over. Compatibility is checked: socket, RAM type, M.2 slot, cables, PSU wattage, cooling, integrated graphics. If the build doesn't fit the task, the customer returns it and says why, and the remark goes onto the work order.

| Customer | Job | Rank | Budget |
|---|---|---|---|
| Marina Sergeevna | "A PC for my grandson, for school" | E | 635 |
| Zinaida Petrovna, Bolt & Partners | "A PC for Accounting" | D | 300 |
| Running Hot | "Gaming rig, everything on ultra" | C | 1,100 |
| Redeye | "Home server" | B | 670 |
| Dusty Heatsink | "For neural nets. Honest" | A | 2,100 |
| Analog Resistor | "Like it's 2008, except it works" | S | 450 |

**Your own bench** is the same assembly table with no customer and no budget. You can power on whatever you built. It will either report an IronMark score or fail in one of a dozen ways, from "three beeps, no memory" to an emergency shutdown at 101 °C.

### Washers and the Swap Meet

Work at the Repair Bench is paid in **washers**: the first repair in full (from 20 for rank E to 120 for rank S), a repeat as a tip. For a custom build the customer pays for the parts, and the tech gets the labor fee plus a quarter of whatever was saved.

Washers are spent at **the Swap Meet**: Hall 5, stall 42-B, ask for Palych. There are 11 items, one per customer.

| Item | Price | What for |
|---|---|---|
| Helping Hands | 80 | Makes the socket job easier |
| "Buzzy" electric screwdriver | 100 | Drives every screw at once |
| Hot air station with a digital display | 140 | The chip temperature stops wandering |
| "Swap Meet", "Blue Electrical Tape", "Thermal Paste" wallpapers | 60, 60, 45 | Show up in the Control Panel |
| Blue electrical tape choker, 4.7 kΩ resistor hair clip, "Swap Meet" cap | 70, 90, 150 | Outfits for Server-tan |
| Air from a Pentium 4 case | 15 | Does nothing, warms the soul |
| "+30% FPS" sticker | 25 | Sticks to the clock and never comes off |

You can haggle with Palych once a day per item. The outcome depends on the day, the item and your nickname: usually a discount, sometimes a markup "until tomorrow". Real blue electrical tape and leftover bolts are not for sale and never will be.

### The Iron Web

IronNavigator is a browser with an address bar, bookmarks, history and a dial-up sound on the first connection. It only browses the Iron Web.

[![The Ironheads Forum in IronNavigator](docs/screenshots/en-forum.jpg)][demo-en]

| Address | What is there |
|---|---|
| `iron://home` | The start page: "The most important sites on the internet. All four of them. Plus one that nobody talks about." |
| `https://technocats.cat` | A neon site about cybernetic cats |
| `https://ironlady.blog` | Iron Lady's first site, a museum exhibit |
| `https://forum.iron` | The Ironheads Forum, vintage 2006 |
| `https://swapmeet.iron` | Palych's shop |
| `https://???.bolt` | The secret site. Entry only with a bolt |

**TechnoCats** is the largest file in the project and a small world of its own:

- a MeowOS 13.37 boot screen and a rain of "meow" glyphs in the background;
- a lineup of six models (Whiskers.exe, Barsik Pro Max, Cat-O-Tron 3000 and others), none of which can be added to the cart;
- a cat you can pet with the cursor up to a 100% purr (the purr is synthesized too);
- **Build-a-Cat**: a cat generator with a name, firmware, stats, abilities and a weakness, and a passport you can download as a PNG;
- a **Meow Translator** from human to cat and back;
- a **MeowOS terminal** with its own commands and a fridge to hack;
- a laser pointer that a cat chases, and a paw that sometimes peeks out from below;
- MeowCoins and 14 achievements of its own.

**Iron Lady-sama's blog** is the page everything started from: it stood here before IronOS did. An avatar that answers clicks, stat bars ("Coffee reserves: 12%", "Faith that 'it'll fix itself': 77%") and a support chat about a cable on the floor.

**The Ironheads Forum** is a parody of a mid-2000s forum: a gradient header, a search that has been broken since 2009, a marquee with the rules, signatures under posts, "Powered by phpBolt 2.0.6".

- **Sections:** Announcements, Repairs & Troubleshooting, Classifieds, The Lounge, Shop Talk, Forum Polls and the closed Inner Circle.
- **Characters:** 21 members, each with a voice. The tired moderator Seasoned_Senpai, Quiet_Resistor who answers with three dots, Cable_Manager and his faith in blue electrical tape, Redeye who sleeps while it compiles, MacGyver_2006 with his drill, and others.
- **The quest board** in the sticky thread shows the guest's progress on everything.
- **"Stuck? Ask the Forum."** The guest starts a thread by choosing where they are stuck. The members answer in escalating steps: first a nudge, clearer after a bump, then almost direct. Only the guest can see the thread.
- **The forum reacts to the guest.** After every repair, build or quest a thread appears in which customers and members discuss the tech by nickname. Unread threads carry a "NEW" badge.
- **Forum status** grows with big deeds: Newbie on Probation → Shows Promise → One of Us → Old-Timer → Subforum Guru → Forum Legend. The closed section opens at "One of Us".
- **Polls:** a census of leftover bolts, blue electrical tape versus black, how many tries your first PC took to boot, and whether RGB gives +30% FPS. On the live server the votes were shared by all guests.

The sites talk to IronOS: buttons on the forum and in the shop open programs, purchases show up in the system at once, and TechnoCats events reach the desktop.

### Quests and achievements

There are four quests. Letters and programs only hint at the first step. Direct hints exist only on the forum, and not right away.

| Quest | Difficulty | The hook | The reward |
|---|---|---|---|
| **The Mystery of the Leftover Bolt** | For the confident | A bolt was left over after the build. Its five parts are hidden all over the system | A wallpaper, new rights in the terminal, a hair clip for Server-tan, the tenth track and something in the BIOS |
| **Paws on the Keyboard** | For everyone | Barsik Pro Max escaped from TechnoCats and left paw prints in four places | Barsik the cat, who sits on the title bar of the active window |
| **Ghost of the Old BIOS** | For the red-eyed | The kernel complains about a chip. It takes three hex keys and a flash at the Repair Bench | A Rev 2.0 board, the "Phosphor" theme, new BIOS options |
| **The Prince's Inheritance** | For the gullible | The Prince of a faraway data center writes from the Spam folder | You'll see when you get there |

**There are 69 achievements.** Unearned ones are shown as "???" with a hint. Three seasonal ones don't count toward the total, and there are ultra-secret ones: until you earn one, it is in neither the list nor the counter.

<details>
<summary>The full list of achievements (the titles give away some surprises)</summary>

- **Basics:** Here We Go · BIOS Tinkerer · Too Many MHz · Night Owl · Shut Down Properly · Explorer · +30% FPS · Coffee Break · The Bolt Stays · Blue Is My Color
- **Server-tan:** Breadwinner · Head Chef · Headpats: Unlimited · Alarm Clock
- **Terminal and programs:** This Incident Will Be Reported · I use Ubuntu btw · Hacker in a Hoodie · DJ Chiptune · Prophet · Left a Mark · End Task · Hydra · Air Traffic Control · Other People's Diaries · You've Got Mail · Downloaded More RAM · Web Surfer · Forum Regular · Artist
- **Games:** Bomb Squad, Electrical Division · Pop! · The Master's Pea · Sandwich · Blew on the Cartridge · Marathon Runner · Cable Management · Botnet Down · Clean Heatsink · QC Inspector · Hall of Fame
- **Your hardware:** The Thermal Pad Held · I Know My Hardware · Fuzzy
- **Building:** System Builder · No Signal
- **The bolt:** Something Went Clink · Not a Leftover After All · Held Together by One Bolt · The Bolt Vouched for You · A Strange String
- **The cat:** Someone's Been Here · Paws on the Keyboard
- **Repair Bench:** If It Works, Don't Touch It · Soldering Deity · The Magic Smoke · Flash and Pray · Night Shift · Caramelizer · An Honest "No" · Timesheet Closed · Diagnosis by Beep · Five Days, Perfect Attendance · Turnkey Build · Down to the Last Washer
- **Market and papers:** One per Customer · Open to Offers · Papers, Please · Heir to a Faraway Data Center
- **The finale:** Iron Collector
- **Seasonal:** Deck the Halls with RGB · Auld Lang Sync · Server Room Janitor

</details>

### New Year

From 15 December to 10 January the event switches on by itself, by the date in the guest's browser.

- Snow falls on the desktop, the icons wear snow caps, and a snowdrift grows on the taskbar until you sweep it away with a click.
- A string of lights hangs in Server-tan's room. It stays dark until the guest finishes the seasonal job.
- The Repair Bench gets the job "RGB strip instead of tree lights": a 5 V addressable strip that was killed with a laptop power brick. You have to cut off what burned, choose a power supply and not confuse which end the signal enters.
- Whoever fixes it keeps the rest of the reel: the lights come on, a tree appears next to the rack, and a click changes the mode.
- At midnight on New Year's Eve there are fireworks, a letter and a greeting. It all repeats every winter.

To check the season at any time of year, run `localStorage['zos:fakeDate'] = '"2026-12-31T23:58:00"'` in the browser console and reload. To undo it: `localStorage.removeItem('zos:fakeDate')`.

### Phones and accessibility

- On screens narrower than 700 pixels windows open full screen, the icons scroll, and a single tap opens a program.
- A long press works as a right click; a ring fills around the finger.
- The console has an on-screen gamepad, and Bad Caps has a flag mode.
- With `prefers-reduced-motion` the petals, the snow and the extra animation are switched off.
- The Repair Bench scenes have labels for screen readers, and the narration line is announced as a live region.

### Two languages

The site is bilingual: Russian at the root, English (IronOS) under `/en/`. It is a localization, not a word-for-word translation: the parodies of BIOS screens, Windows, Unix and 2000s forums are restored from their English originals, and jokes built on wordplay are replaced with jokes that do the same job. Сервер-тян became Server-tan, «Конденсаторы» became Bad Caps, the радиорынок became the Swap Meet. Progress is shared between the two languages.

## Under the hood

### Principles

| Principle | How it is kept |
|---|---|
| No dependencies | The backend is the Python 3.8+ standard library. The frontend is ES modules that the browser loads directly: no npm, no bundler, no framework |
| No asset files | Sounds and music are synthesized with WebAudio, sprites are written as strings, icons are emoji, Server-tan is SVG built in code. There are two binary files: a social preview image and a country-flag font |
| Almost everything lives in the guest's browser | Quests, mail, achievements, the wallet, jobs and files sit in `localStorage`. Only shared things went to the server: feedings, records, the guestbook, drawings, votes, cursors |
| The site works without a backend | With no server, standalone mode takes over: a "server" in the guest's browser with the same set of answers and the same rate limits |
| The terminal is a game | No terminal command is executed on the server |
| Updates that don't break the cache | New code goes into new files; old modules never get new exports |
| Two languages, always together | The English version is built from the Russian one by a script; a feature isn't done until the translation check passes |

### How it ran on the server

```
 The guest's browser
 ├─ static/ (HTML + CSS + ES modules)
 ├─ localStorage zos:*            ← personal progress, never leaves
 └─ EventSource /api/stream       ← a live snapshot every ~2 s
        │ HTTPS
        ▼
 Cloudflare → nginx (static files, CSP, rate limits, /api/ proxy)
        ▼ 127.0.0.1:8787
 server/app.py (systemd, an unprivileged user)
 ├─ reads /proc and /sys every 2 s → snapshot, history, diary
 ├─ asks Open-Meteo for the weather every 15 min
 ├─ a thread per request and per SSE connection
 └─ state.json (atomic writes)
```

The server was small: 2 ARM cores and 4 GB of memory. Every two seconds the backend sampled the metrics and woke every connected guest; the snapshot was serialized once and sent to everyone as the same block of bytes. Guests' actions were ordinary `POST` requests that changed the shared state, and everyone else saw the result in the next snapshot.

### Frontend

| Module | Purpose |
|---|---|
| `js/util.js` | A tiny `h()` hyperscript for the DOM, a `localStorage` wrapper, an event bus, settings |
| `js/api.js` | The live stream client; decides whether there is a server and, if not, switches the site to standalone mode |
| `js/local.js` | Standalone mode: Server-tan's state, the simulated guests, weather and metrics, and the local guestbook, hall of fame and gallery |
| `js/wm.js` | The window manager: program registration, focus, dragging, taskbar, dialogs |
| `js/desktop.js`, `js/boot.js` | Desktop, Start menu, menus, screensaver; power screen, POST, BIOS, blue screen |
| `js/sound.js` | The sound effect synthesizer |
| `js/apps/*.js` | The programs: each one registers itself |
| `js/arcade/*.js` | The console engine and the five cartridges |
| `web/*` | The Iron Web sites: ordinary pages opened in IronNavigator's frame |

Programs rarely import each other and talk over the event bus. The sites in the frame write to the same `localStorage`, and IronOS learns about it from the `storage` event. For everything else there is a `postMessage` bridge with an allow-list: IronNavigator accepts messages only from its own frame and its own origin.

### Backend

One file, 930 lines, no dependencies. All shared state is one dictionary under one lock and one JSON file on disk.

| Method and path | Purpose |
|---|---|
| `GET /api/stream` | The live snapshot stream (Server-Sent Events) |
| `GET /api/stream?c=1` | The stream of other guests' cursors |
| `GET /api/state`, `/api/history`, `/api/ping` | One snapshot, three minutes of history, a ping |
| `POST /api/action` | An action on Server-tan: `feed`, `pet`, `wake`, `bsod`, `visit` |
| `POST /api/hello` | A visit, and the guest's nickname |
| `GET`/`POST /api/guestbook` | The guestbook |
| `GET /api/scores`, `POST /api/score` | The hall of fame: 9 games on an allow-list |
| `GET`/`POST /api/paint` | The gallery of 32×32 drawings |
| `GET /api/diary`, `/api/atlas` | Daily totals for 90 days, guests' countries |
| `GET /api/polls`, `POST /api/poll` | Forum polls |
| `DELETE /api/guestbook/<id>`, `/api/paint/<id>` | Moderation with a token |

A guest's nickname is a hash of a salt and their address, one of 400 combinations such as "Analog Resistor". The address itself was never stored.

### The English version

- The Russian files in `static/` are the only source. `static/en/` is built by `tools/i18n.py` and never edited by hand.
- The dictionaries are in `i18n/en/`: 73 files, 4,789 strings. In JS the unit of translation is a whole string literal.
- Where logic depends on the Russian language (keyboard input, plural forms, stored values), `.patch` files adjust the code. A stale patch stops the build.
- The built English version contains no Cyrillic characters at all.
- `python tools/i18n.py check` verifies that everything is translated, the build is fresh and every built file parses with `node`.
- `i18n/GLOSSARY.md` is the glossary and style guide.

### The cache rule

JS and CSS were cached for five minutes, so at any moment a guest could hold a mix of old and new files. Hence the rules: new code goes into new files (`os12.js`, `os13.js`, `os14.css`…), old modules never get new exports, styles for new programs are loaded from JS, backend capabilities are detected from a version number in the snapshot, and achievements are re-granted on login.

### Tools

| Script | What it does |
|---|---|
| `tools/i18n.py` | The whole localization cycle: `extract`, `build`, `check`, `todo`, `sheet`, `merge`, `verify` |
| `tools/check.py` | Pre-deploy checks: line endings, the cache rule, new network calls, the translation |
| `tools/buildcheck.mjs` | Balance of the custom builds: it enumerates all 302,400 builds and verifies about 40 claims that the forum hints rely on |
| `tools/pack.py` | Assembles a deploy package from new and changed files |

### Security and privacy

- Nowhere in the API is guest input executed: every action comes from an allow-list, numbers are range-checked, links are rejected.
- Free text existed only in the guestbook (up to 300 characters) and in drawing titles (up to 24). The frontend renders it as text.
- Rate limits sat at two levels: in nginx and in the backend.
- The backend listened only on `127.0.0.1` and ran as a throwaway unprivileged user.
- About a guest, the server knew a nickname hash and a country code. The diary and the atlas kept daily numbers only.
- Mail, quests, jobs, your files, benchmark results and details about the guest's computer were never sent to the server.

## Repository layout

```
zhelezo-os/
├─ static/          the frontend: what the guest sees
│  ├─ index.html
│  ├─ css/          os.css plus one file per update
│  ├─ js/           the core, apps/ (programs), arcade/ (cartridges)
│  ├─ web/          the Iron Web sites
│  ├─ fonts/        the country-flag font
│  └─ en/           the English version (generated, never edited by hand)
├─ i18n/            dictionaries, patches, the glossary
├─ server/app.py    the backend
└─ deploy/          systemd, nginx, install and update scripts
tools/              localization, checks, build balance
docs/screenshots/   screenshots for this file
.github/workflows/  publishes zhelezo-os/static to GitHub Pages
```

## Running it yourself

**As a showcase, without a backend.** Any static file server will do; the site switches to standalone mode:

```bash
cd zhelezo-os/static
python -m http.server 8000
# http://127.0.0.1:8000/  and  http://127.0.0.1:8000/en/
```

**With the backend, in live mode.** All you need is Python 3.8+:

```bash
python zhelezo-os/server/app.py --dev
# http://127.0.0.1:8787
```

On Linux the metrics are real, read from `/proc`. On Windows and macOS the backend produces demonstration numbers itself, but the shared counters, the guestbook, the hall of fame and the polls work for real.

**Checks:**

```bash
python tools/i18n.py check     # the translation is complete and the English build is fresh
node tools/buildcheck.mjs      # balance of the custom builds
```

Installing it on your own server (Ubuntu, nginx, systemd) is described in `zhelezo-os/README.md` (in Russian).

## Version history

The whole project fits into November 2026.

| When | What |
|---|---|
| October | Iron Lady-sama's one-page blog. It is now an exhibit inside IronNavigator |
| 8 November | **1.0.** Power-on with POST and BIOS, the desktop, Server-tan, My Computer, the terminal, PixelBox-8 with four cartridges, ChipAmp, IronInfo, IronStress, Fuzzy Donut, Build a PC, IronPaint, IronNavigator, Bad Caps, Thermal Paste, the guestbook |
| 9–10 November | **1.1.** Diary, Guest Radar, IronMail, Task Manager, the bolt quest. **1.2.** The Repair Bench, the forum, the cat quest and the old-BIOS quest |
| 11 November | **1.3.** The night shift, the forum reacts to the guest, New Year. **1.4.** Washers, the Swap Meet, Job of the Day, the shared guest goal, the passport, the Prince's quest. **1.5.** Forum polls, the Conveyor cartridge |
| 11–12 November | **1.6.** Custom builds. The English version, IronOS |
| 20 November | Your own files on the desktop |
| Later | The project was frozen and turned into a showcase |

## Spoilers

Below is what the site deliberately never tells you. It is more fun to find it yourself.

<details>
<summary>Where the parts of the bolt are hidden</summary>

- **Head:** in the terminal, `cd secret_folder`, then `ls -a` and `cat .head`.
- **Slot:** in the BIOS, on the Main tab, press Enter three times on the "Leftover bolts" line.
- **Shank:** in the Recycle Bin, open `leftover_bolt.obj` and shake the file.
- **Thread:** in Task Manager, try to end `leftover-bolt.sys`.
- **Washer:** on the Guest Radar, click Server-tan's dot and look under the rack.
- **The finale:** open `leftover.bolt` in IronNavigator and screw the bolt in. After that `sudo` accepts the password `bolt`, the 9000 MHz overclock passes POST, and ChipAmp unlocks "The Ballad of the Leftover Bolt".

</details>

<details>
<summary>The cat's paw prints and the keys of the old BIOS</summary>

- **Barsik's paw prints:** on ChipAmp's little screen while music plays; in Thermal Paste after you press the cooler; where the PSU goes in Build a PC; and on the TechnoCats site, if you shine the laser pointer at the cat at the bottom of the page.
- **First key:** `dmesg`, then `strings /boot/zhelezo-os.img`.
- **Second key:** IronInfo, Memory & Storage, the bad sector `0x0000DEAD`.
- **Third key:** win a game of Bad Caps, or grow eight `svchost.exe` in Task Manager.
- **The flash:** the "Bricked by a thunderstorm" job at the Repair Bench.

</details>

<details>
<summary>Hidden things in the terminal and around it</summary>

- **The Konami code** (↑ ↑ ↓ ↓ ← → ← → B A) turns on RGB mode. It is written down in `secret_folder/do_not_open.txt`.
- **`sudo` after the bolt:** `sudo overclock`, `sudo feed --vip`, and `sudo rm -rf /` really does crash the system into a blue screen.
- **`crontab`** is hinted at nowhere. It understands `crontab -e`, `-l`, `-r` and `echo '…' | crontab -`, five schedule fields and macros such as `@hourly`. Jobs come from an allow-list only: `feed`, `pet`, `echo`, `nyasay`, `fortune`, `date`, `theme`. The "daemon" runs while the desktop is open and the tab is visible; the log is at `/var/log/cron.log`.
- **The ultra-secret achievement** "You're Good. Clever" is given for the first `feed` or `pet` job in crontab.
- **Conveyor:** a bolt on the belt is not a defect.
- **"Drilled it for a zip tie":** the right answer is to honestly refuse the repair.
- **The Prince's Inheritance:** download the RAM from the spam letter, transfer 2 GB to the Prince, get a certificate from the forum moderator, and collect the "Hold for Pickup" parcel at the Swap Meet.

</details>

The solutions to the repairs and the builds are not given here: the forum inside IronOS hints at them step by step.

## License

IronOS is distributed under the [GNU Affero General Public License, version 3](LICENSE) (AGPL-3.0).

In short: you may run, study, modify and redistribute the project. A modified version has to stay open under the same license, including when it is not handed out but simply run as a website for other people.

Third-party material in the repository keeps its own licenses, both compatible with the AGPL:

- the country-flag font `TwemojiCountryFlags.woff2`: code under MIT, flag artwork under CC BY 4.0; the license text sits next to the font;
- the land outline for the radar is derived from Natural Earth data, which is in the public domain.

Google Fonts, the radio stations and the Claude FM stream are not part of the repository: the guest's browser loads them from their owners' sites, and their own terms apply.

## Third-party material

- Country flags: the Twemoji Country Flags font (license in `zhelezo-os/static/fonts/`).
- Land outlines for the radar: Natural Earth 1:110m, public domain.
- Fonts: PT Mono and Rubik (Google Fonts); Unbounded and JetBrains Mono on the TechnoCats site.
- Radio: SomaFM and Radio Paradise, both listener-supported.
- Claude FM: Anthropic's lo-fi stream on YouTube.
- Weather: Open-Meteo.

All characters are fictional. The chiptunes were written for IronOS.

[demo]: https://rom1ko315.github.io/zhelezo-os/
[demo-en]: https://rom1ko315.github.io/zhelezo-os/en/
