<!-- English first, Русский ниже -->
<a id="en"></a>

# IronOS (ЖелезоOS) 🌸

**A retro operating system that lives in your browser.** A power button, POST, BIOS Setup, a desktop with windows, 40 programs, six websites inside a built-in browser, an 8-bit console, a PC repair simulator, a beige monitor on a desk, four quests and 69 achievements. And Server-tan: a tamagotchi that used to feel a real server.

**🇬🇧 English** · [🇷🇺 Русский](#ru)

![The IronOS desktop: Server-tan's window, the nyash terminal and Ossie sitting on top of it](docs/screenshots/en-desktop.jpg)

**Nothing to download, nothing to install.** IronOS lives right here on GitHub Pages and runs in your browser, all of it. Go on, press the power button:

[<img src="docs/power-on-en.svg" width="430" alt="▶ Power on IronOS">][demo-en]

По-русски: [включить ЖелезоOS][demo]

**No sign-up, no account, nobody watching.** Sit down and play: IronOS never asks who you are. Your progress saves itself in your own browser and stays there, because there is simply no server that collects players' data. Want a backup, or moving to another device? Write your whole world to a [floppy](#a-floppy-with-your-whole-world): it is an ordinary picture file, and it is yours to keep. [The fine print, in plain words](#security-and-privacy).

> **About this project.** IronOS was conceived as a website on a real web server, not as a page on GitHub. It ran on its own domain: a small Linux server with nginx in front and a Python backend behind it. Server-tan felt that machine's actual CPU, memory, network and temperature, and every visitor shared one Server-tan, one guestbook, one hall of fame and one gallery, and saw the cursors of the other guests live.
>
> It was also an experiment: a way to find out what Claude Code and the current models, Claude Opus 5.5 and Claude Fable 5.2, can actually do. Later the project was frozen and reworked into the showcase you see here, so that it could live on GitHub as an exhibit of what Claude Code is capable of. GitHub Pages only serves files, so the server's part is now simulated right in your browser. The backend is still in the repository, and [The showcase and the live server](#the-showcase-and-the-live-server-what-changed) explains what changed. In January 2027 the frozen project got a big update, 2.0 "Magic Smoke", and right after it 2.1 "Working apt", 2.2 "Server-tan's Laptop" and 2.3 "Not Made Up": see what's new [in 2.3](#whats-new-in-23), [in 2.2](#whats-new-in-22), [in 2.1](#whats-new-in-21) and [in 2.0](#whats-new-in-20).
>
> Which model did what, and how many tokens it took, is on a page of its own: **[Who built IronOS][stats-en]**.

The original site is Russian and is called ЖелезоOS ("zhelezo" means both iron and hardware). IronOS is its full English localization. This page uses the English names.

## Contents

- [At a glance](#at-a-glance)
- [What's new in 2.4](#whats-new-in-24)
- [What's new in 2.3](#whats-new-in-23)
- [What's new in 2.2](#whats-new-in-22)
- [What's new in 2.1](#whats-new-in-21)
- [What's new in 2.0](#whats-new-in-20)
  - [A floppy with your whole world](#a-floppy-with-your-whole-world)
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
  - [Your own shop](#your-own-shop)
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
| Programs | 40, with 34 icons on the desktop, and 48 more in the terminal's `apt` |
| Iron Web sites | 6, plus a secret one |
| PixelBox-8 cartridges | 5 from the factory, plus your own: a shelf for 8 |
| Work at the Repair Bench | 6 PC repairs, 15 laptop repairs from a real workshop, 4 laptops to X-ray, 3 programs, 3 lessons for beginners, 5 night-shift jobs, a seasonal job, a Job of the Day (12 faults), 6 custom builds |
| Quests | 4 |
| Achievements | 69, plus 3 seasonal ones and the ultra-secret ones |
| Music | 9 chiptune tracks and a hidden one, your own tapes from the Studio, 9 internet radio channels, Claude FM |
| Letters in IronMail | 44 templates |
| Forum | 86 threads, 532 posts, 24 characters |
| IronChat | 24 contacts, 102 quiz questions |
| Auction | 76 items in the catalog |
| Screensavers | 4 |
| Languages | Russian and English, about 17,800 translated strings |
| Dependencies | none: no npm, no pip, no build step |
| Image and sound files | none in the interface: it is drawn in code and all audio is synthesized with WebAudio. The only pictures shipped are two social preview cards and one SVG favicon |
| Code size | about 47,800 lines of JS in the core and programs (33,600 of them in `js/wow/`, added since 2.0), 6,300 lines in the Iron Web sites, 4,300 lines of CSS, 940 lines of Python in the backend |
| Tests | 874, run by `node --test` |

## What's new in 2.4

**Workshop Series: eight more laptops from the real notebook.** Two identical boards from the scrapyard, where the first one is honestly not repaired and its parts bring back the second. A client who calls off the job the moment the cause is found. A laptop that is silent and mixes up letters. A firmware file that passes every check and still does not work. As before, each order ends with a card: what really happened, what was never written down and what the game made up.

![Eight wires, six contacts: join them by purpose, not by color](docs/screenshots/en-wires-by-hand.jpg)

**More work for your hands.** Join eight wires to six contacts by purpose, because the colors only confuse. Twist the right pairs, and the disk appears. Cut 272 extra bytes off the end of a file.

**Programs.** A new shelf with playable versions of three real tools by the same author. **Forgetful.exe** helps an owner who forgot their own password, and the job is done only when you have refused somebody else's laptop. **WattBack** brings a graphics card back from 30 watts to 115, and honestly fails when the charger is to blame. **Snack Gauge** teaches you when to remind and when to keep quiet. None of them touches your computer.

![Forgetful.exe: the password is a key with a mustache, and there are look-alikes](docs/screenshots/en-forgetful.jpg)

**Out of your way.** While a job is on the bench, Ossie and the cat keep off your tools. The repair window uses the full height of the desktop, and a job that was open to you before the update stays open.

## What's new in 2.3

**Laptops have arrived at the Repair Bench, and their repairs are not made up.** The clients and the brands are invented. The course of each repair, the numbers and the causes come from [**Viberepair**](https://github.com/Rom1ko315/viberepair-public#en), the notebook of a real workshop run by the same author. What the notebook does not say, the game does not pass off as fact: every job ends with a card that tells you what was made up.

![A laptop board on the Repair Bench: Server-tan names a point, you hold the probe](docs/screenshots/en-laptop-bench.jpg)

**You are the hands.** Server-tan reads the schematic and names one point at a time; you pick the instrument, measure and do the soldering. Sometimes she is confidently wrong. Those mistakes are real too: a real AI agent made them in the real workshop. Following her never costs you anything.

**Day One.** Never held a probe? Start with three short lessons: two on laptop boards and one on building a PC. One thing blinks at a time, and the answer appears right where you clicked. The faults in the lessons are invented, the techniques are real.

**Seven repairs to start with:** four dead laptops of which three are healthy, a board attacked with a screwdriver, nineteen volts that turn into three, a keyboard that types G when you press R, a laptop that must not be switched on, a screen you can only read with a flashlight, and a four-hour boss fight with a Type-C port. One of them is still unfinished in real life, and the game says so.

**The back of the work order.** When the client leaves, the order flips over: your moves on the left, what really happened on the right, what was never written down, and a link to the real record.

![The card at the end of a job: what you did and how it really went](docs/screenshots/en-not-made-up.jpg)

**X-ray.** Before you buy a used laptop, put it through the scanner: a worn battery, a sticky key, somebody else's asset tag. Server-tan's own laptop can be scanned as well, with the dust and the paste it really has in the game. This is a playable version of [Laptop X-ray Test](https://github.com/Rom1ko315/laptop-xray-test#en), a real tool on a USB stick; the one in the game does not read your computer.

**Straight to a repair.** A link opens the job itself: [nineteen went in, three came out](https://rom1ko315.github.io/zhelezo-os/en/#fix=vhod) · [the Type-C boss](https://rom1ko315.github.io/zhelezo-os/en/#fix=typec).

**Also:** in winter a blizzard comes instead of a thunderstorm, and Ossie hides from the weather under an umbrella, in a monitor box or in a snowdrift. On low screens the whole desktop gets smaller, so program windows fit; the size can be set by hand in the Control Panel.

## What's new in 2.2

**Server-tan's personal laptop, for experiments.** It is pink, covered in stickers, and two games run right on its screen: **PROGAR**, a first-person shooter inside a burnt motherboard, and **WIRE**, a snake made of wire.

![PROGAR on the screen of Server-tan's laptop](docs/screenshots/en-laptop.jpg)

**The games are real.** They were written for the chip that reads the keyboard of an ordinary laptop, and they ran on that chip. IronOS carries the very same 17,638 bytes of machine code and emulates the chip's processor in JavaScript, instruction by instruction. The chip also sends out descriptions of frames, 296 bytes each, and the browser draws them, exactly as the laptop's main processor did. Try the benchmark from its menu (`D`): it compares the real chip with your browser pretending to be it.

**Where the games come from:** [**PROGAR**](https://github.com/Rom1ko315/ite-ec-emulator/blob/main/progar/README.md) and [**WIRE**, part of Micro Claude OS](https://github.com/Rom1ko315/ite-ec-emulator/blob/main/demo/README.md), live in the [ite-ec-emulator](https://github.com/Rom1ko315/ite-ec-emulator) repository by the same author. There is also [a video of PROGAR on the real laptop](https://www.youtube.com/watch?v=xEATdScgVQU).

**Take it to pieces.** You can turn the laptop any way you like, press its keys with the mouse, look at it through a thermal camera, or press "Explode" and watch the frames run from the little chip to the screen while the game goes on.

![The laptop in pieces: frames fly from the keyboard controller to the screen](docs/screenshots/en-laptop-exploded.jpg)

**It breaks, and you repair it.** Dust settles, thermal paste dries out, and Barsik the cat sheds into the fan. A clogged laptop really does heat up until the games pause. Sometimes the display ribbon, the memory or the power connector comes loose, or there is a cookie under a key. Take the bottom cover off, find the culprit, blow the dust out, change the paste and put it all back together.

![The bottom cover is off: dust, cat fur, and a can of compressed air](docs/screenshots/en-laptop-repair.jpg)

Without WebGL 2 the laptop shows a flat screen with the same games and the same repairs. From the terminal: `apt install micro-claude-os`, then `progar` or `wire`.

## What's new in 2.1

The terminal grew from a toy into a place where you can actually get things done, and a world that moved to another device no longer lives a double life.

**A terminal with a working `apt`.** Files that survive a reboot, pipes, variables, scripts, `sudo` and `su` the Linux way, and a catalogue of 47 programs: install one and its command appears, remove it and the command is gone. [More](#system-programs)

![The nyash terminal: a rainbow banner, a pipe into a file, a talking cat and Python](docs/screenshots/en-terminal.jpg)

Among the programs are `vim`, `htop`, a small `python3` and the two-panel `mc`:

![Midnight Commander in the IronOS terminal](docs/screenshots/en-mc.jpg)

**Real git.** `git clone owner/name` loads a public GitHub repository right into the terminal. Edit, commit, and take the commits home as a file that ordinary git understands. [How it works](#system-programs)

![A repository cloned from GitHub, one edit, one commit and a bundle](docs/screenshots/en-git.jpg)

**IronOS inside IronOS.** `docker run ironos` starts a container with the same system in it. Yes, there is a terminal in there too.

![An IronOS container on top of the IronOS desktop](docs/screenshots/en-container.jpg)

**The world moves house.** Carried your progress over to the phone? The "I'm moving" button puts the world on the computer to sleep: nothing is erased, but the two can't drift apart. [More](#a-floppy-with-your-whole-world)

![The sleeping world: a note from Server-tan and two buttons](docs/screenshots/en-world-away.jpg)

## What's new in 2.0

"Magic Smoke" has a shop window of its own: **🎁 What's New**, eighteen tiles and a row of smaller buttons below them. Each tile has a live picture and one button that shows the trick at once; whatever it switches on can be switched off from the same place. A returning guest sees the window open by itself, once.

The ideas came from the Gemini Neon model and the owner picked among them. The code, texts and reviews are by Claude Opus 5.6 and Sonnet 5.6, Claude Fable 5.2 walked the site through a guest's eyes and helped design the shop and Calculator-tan, and Codex and Gemini Neon did independent checks.

**Ossie, the OS herself.** A small 2D figure with a mouse cursor for a cowlick, a floppy slot in her hoodie and a power cord for a tail. She sits on windows, hangs on when you reach for the close button, holds down a minimised window so it doesn't run away, and answers kicks, thunder and floppies. She shares a wardrobe with Server-tan, and dresses for winter by the calendar and the weather outside the data centre. She is drawn in code: about 36 KB compressed, plus 5 KB in bad weather, no images, nothing running while the tab is hidden. Off switch in Control Panel. The idea of a figure living on the edge of a window comes from [AngelOS-Dotfiles](https://github.com/MixaDoDs/AngelOS-Dotfiles) (MIT); no code or art was taken.

**The three to try first**

**Desk monitor.** All of IronOS moves into a beige tube from 2001: knobs for brightness, contrast, pincushion, keystone, tilt and size, a DEGAUSS button, a mug, a lamp and a sticky note with a password on it.

![IronOS inside a beige monitor on a desk](docs/screenshots/en-monitor.jpg)

**3D bench with a thermal camera.** A tower you can spin, open and poke part by part. The thermal view shows where it runs hot and where the air goes, and a heavy graphics card sags until you give it a support. It opens inside the Repair Bench: look at your own build there, or put an example on your bench with one button.

![The 3D bench in thermal view](docs/screenshots/en-3d-bench.jpg)

**Oscilloscope.** A green-phosphor lab instrument that draws real stereo audio: the left channel moves the beam along X, the right along Y. Server-tan's face is two sounds, and she blinks. There is also a signal generator, a view of what ChipAmp is playing and a table of sick boards to probe.

![Server-tan's face drawn by sound on the oscilloscope](docs/screenshots/en-scope.jpg)

**The Repair Bench went 3D, and got a shop**

- **Repairs and PC building in 3D.** Parts fly into a real case, cables plug in with a click, and when a build fails the camera zooms in on the culprit. [More](#the-repair-bench)
- **Your own shop.** Build PCs to sell, haggle with the regulars from the forum, handle warranty returns. [More](#your-own-shop)
- **Calculator-tan.** An anti-calculator with a tsundere temper. Ask her to add up the price of your build and see what happens.

![A finished build on the 3D bench and Calculator-tan refusing to add up its price](docs/screenshots/en-pc-build.jpg)

![Calculator-tan: seven times eight, not telling](docs/screenshots/en-calculator-tan.jpg)

**Troublemaking at the desk**

- **Kick the case.** The icons fall off, and you can grab and throw them. "Tidy up" puts them back.
- **Hard drive magnet.** It drags icons around and paints the tube in rainbow stains. DEGAUSS washes them off.
- **Storm on the glass.** Drops crawl over the windows, lightning flashes, thunder comes out of your speakers.
- **DOWNLOAD_128GB_RAM.exe.** A harmless retro virus: bugs nibble the window corners and the screen melts like wax until Doctor Bolt arrives. It downloads nothing and touches no files, Esc ends it at once, and it can be told to stop offering itself.
- **Time Machine.** The whole system dresses up as 1986, 1995, 2007 or 2099, and comes back.

![1995 with IronChat open](docs/screenshots/en-1995-icq.jpg)

**Things to make and hand to a friend**

- **ChipAmp Studio.** A step editor for chiptunes with a "Write it for me" button, a tape shelf, and an orchestra of floppy drives that plays the tune on stepper motors.
- **Your own cartridge.** Draw levels for Dust Buster or Board Runner, or write a whole game in IronBASIC. It goes onto the PixelBox-8 shelf, and to a friend as a link or a floppy.
- **Homepages.** A free home page the way they were made in 2003: six templates, stars, fire, a hit counter, music. You send it as a link.
- **A floppy with your whole world**, [below](#a-floppy-with-your-whole-world).

![ChipAmp Studio: notes on a grid and the floppy orchestra](docs/screenshots/en-studio.jpg)

**Company**

- **IronChat.** A 2005 messenger with the people from the forum, a common room and a quiz that pays washers. Every contact is a script and the program says so.
- **Two windows, side by side.** Two copies of IronOS become two monitors of one computer: files and program windows travel across the edge, and two Server-tans argue over which one is real.
- **Auction.** Lots every hour, bids in washers, bots that get greedy like people, and a mystery box from a teardown. What you win can stand on a shelf in Server-tan's room.

![Auction.iron: an adapter under the hammer](docs/screenshots/en-auction.jpg)

**Things to watch and sort**

- **Motherboard Maze.** A first-person screensaver with walls made of circuit boards. It walks by itself, or you steer.
- **demoscene.exe.** A 90-second demo in eight scenes, drawn by shaders, with music synthesized on the spot. No pictures at all. There is a soft mode without flashes.
- **Defragmenter.** A map of your own saved data as colored blocks: watch them crawl home, solve them by hand as a puzzle, or read what surfaces from the "deleted sectors".

![The Defragmenter working on your own saved data](docs/screenshots/en-defrag.jpg)

Also new: real files from your computer can be dropped onto the desktop (music plays in ChipAmp through an "8-bit" filter, a photo turns into pixel art, a text file becomes a desktop document, and Server-tan will eat anything); Server-tan notices an unplugged charger, a lost connection and your long absence; there are optional hardware sounds (drive heads, fans, a dot-matrix printer); and the world can jump to a phone as a QR code.

### A floppy with your whole world

The browser can forget everything. A floppy can't: **Drive A: → Save my progress** writes your whole IronOS into one picture of a 3.5" disk, and dropping it back onto the desktop or the power screen brings it back.

![A floppy disk with the guest's progress on it](docs/screenshots/en-floppy.jpg)

- **Two layers.** A chunk inside the PNG carries everything, losslessly. A pattern on the label carries the core of your progress and survives the picture being recompressed, like a photo sent through a messenger. The pattern uses Reed–Solomon error correction.
- **How it was tested.** By simulation: JPEG, downscaling, forwarding twice, cropped margins, a stain in the middle, rotation. And for real: a floppy went through Telegram with its photo compression, and a world started on a computer opened on a phone. To get everything back, private texts included, send it as a file.
- **Private texts** (your documents and notes) never go into the pattern, the QR code or the link. They go into the file only, and a checkbox turns that off. Whoever has the file can read them.
- **Nothing is overwritten blindly.** Before loading you see a card comparing the two worlds, with "Merge" and "Replace" where they differ. The previous world goes to a backup, and "Restore previous world" brings it back.
- **Several devices, no cloud.** Play on the computer, carry the world to the phone as a floppy, a link or a QR code, then bring it back. If only one side was played, IronOS simply continues it. If both were, the card shows where the last game was and recommends the newer one, but which till to keep is up to you. The time comes from our own site's reply, so a wrong clock on a device doesn't confuse it; offline, the card says the time is approximate.
- **Moving out.** The copy opened on your phone, but the world is still on the computer too? The "I'm moving" button puts it to sleep: nothing is erased, but it can't be played, so you never end up with two worlds. When you come back, or if the floppy gets lost, one button wakes it up.

## How to try it

1. Open [IronOS][demo-en] and press the power button. It is better with sound.
2. A computer is the most comfortable way in. A phone works too: windows open full screen and a long press stands in for a right click.
3. The language is picked with the JP1 jumper under the power button: "Русский | English".
4. On the way, try the BIOS: hit DEL on the POST screen. It is a working one, [more here](#powering-on-post-and-bios).
5. You don't need to read further. If you want hints: `help` and `neofetch` in the terminal, a right click on the desktop, `readme.txt`, the letters in IronMail and the forum in IronNavigator.

All progress is kept in your browser's `localStorage`. "Reset all" in the Control Panel wipes it, and a browser may wipe it on its own, so keep a [floppy](#a-floppy-with-your-whole-world).

## The showcase and the live server: what changed

The original idea was that Server-tan lives on a real server and feels it. Load the CPU and she sweats. When it is night by the server's clock, she sleeps. Reboot the server and she gets dizzy. Her fullness was shared by every guest, so the whole internet fed her together, and the event feed showed who did what.

GitHub Pages has no backend: it only serves files. So the showcase runs in **standalone mode**: the server's part is played by a module right in the guest's browser (`zhelezo-os/static/js/local.js`). It keeps Server-tan's state, runs the counters and the diary, and simulates the server metrics, the weather and the other guests. None of it is sent anywhere. The site doesn't hide this: the tray says "Standalone mode" and the readings are labeled "demo".

| What | On the live server (November 2026) | In the showcase on GitHub Pages |
|---|---|---|
| Server metrics: CPU, memory, network, temperature | Real, read from `/proc` and `/sys` every 2 seconds | Simulated in the browser: a smooth curve with spikes, "Iron CPU 9000 (demo)" |
| Server-tan's fullness and love | Shared by all guests | Stored in the browser and drained by the real clock: stay away for long and she gets hungry and lonely |
| Other guests | Real people | Simulated: they drop in, feed her and pat her, and each has a country. Their cursors stay off until you turn them on in the Control Panel |
| Shared counters and the shared guest goal | Real | Start from made-up numbers and grow from your actions and the "guests'" |
| Guestbook, hall of fame, IronPaint gallery | Shared | Your entries, records and drawings are stored in the browser. Next to them are the "guests'" entries, drawings and records: a generator puts them together, every visitor gets a different set, and it slowly grows |
| Forum polls | Shared votes | Your vote is recorded "in pencil" on top of the forum regulars' votes |
| Weather "outside the data center" | Real, from Open-Meteo | Simulated: plausible for Helsinki and the same for every guest on a given day |
| Guest Radar and Server-tan's Diary | Built from real data | Built from the simulation and labeled "demo"; the diary also records what you did |
| "While you were away" and hunger letters | Arrive | Arrive |
| The "server was rebooted" letter | Arrives | Doesn't arrive: there is nothing to reboot |
| Internet radio in ChipAmp | 20 stations: SomaFM and Radio Paradise | 9 Radio Paradise channels. SomaFM refuses requests from pages on github.io and asks third-party sites not to embed its streams, so its stations are not in the showcase |
| Quests, Repair Bench, games, terminal, sites, achievements, washers | In the guest's browser | Unchanged |

Everything added in 2.0 runs in the browser and needs no backend. The backend is still in the repository (`zhelezo-os/server/app.py`). The site detects whether one is there: run it locally and IronOS switches to live mode. See [Running it yourself](#running-it-yourself).

## The tour

### Powering on: POST and BIOS

**The BIOS works, and you can go in.** Press the power button, and while the POST screen is up hit **DEL** (F2 works too, and on a phone you tap "[DEL] BIOS Setup"). What you change there is saved and takes effect after F10.

![The POST screen waiting for DEL](docs/screenshots/en-post.jpg)

![BIOS Setup, the Overclock tab](docs/screenshots/en-bios.jpg)

- **Power screen.** A big power button and the language jumper.
- **POST.** An "IronBIOS v6.26, Sakura Megatrends, Inc." screen: the "Iron Lady-sama" board, CPU model, core count, a running memory counter, drives, temperature. On the live server these were the real machine's numbers. The drive list has a line "SATA-1: Leftover bolt ... NOT DETECTED", and the USB devices include "3 cables of unknown purpose".
- **BIOS Setup** is driven like the real thing: arrows, Enter, F10, Esc. The mouse works too. RGB, the CRT effect, sound and Fast Boot really switch; some of the rest is there for the pleasure of turning it. Four tabs:
  - Main: clock, CPU, memory, owner, and a "Leftover bolts: 1" line.
  - Overclock: memory frequency 2133 / 3200 / 9000 MHz, Turbo Mode ("Very On" is exactly the same as "On"), RGB lighting, CRT monitor. Choosing 9000 MHz is honestly checked on the next POST. Firmware Rev 2.0 from one of the quests adds CPU voltage and a quantum overclock.
  - Boot: Fast Boot (it skips POST, and with it the way into the BIOS; you can turn it off in the Control Panel), sound, and a boot order that ends with a network whose cable is on the floor.
  - Exit: save, exit without saving, setup defaults, and "optimized" defaults that change nothing.
- **Loader** with tips such as "Loading the kettle driver…" and "Counting leftover bolts…".
- **Blue screen.** If you crash the system you get ":(", a creeping percentage, a QR code made of random cells and one of six stop codes, for example `CABLE_ON_THE_FLOOR` or `THERMAL_PASTE_NOT_FOUND`.
- **Shut down and restart** work from the Start menu and from the terminal.

### The desktop

- **Windows** can be dragged, resized, minimized and maximized; a double click on the title bar maximizes.
- **Taskbar** with a button per window and a **tray**: server link indicator, guests online, server CPU load, sound, clock.
- **Start menu** with the guest's nickname and Server-tan's uptime, the programs sorted onto five shelves (Server-tan & Mail, Games, Workshop & Instruments, Create, System), Restart and Shut Down. Unopened newcomers carry a "new" tag, on the desktop too. Arrow keys work in it.
- **Right click on the desktop:** Refresh (the icons wiggle one after another), New document, New folder, Next wallpaper, the terminal, Task Manager, Display Properties, "Bring a file" from your computer and "🎁 What's New".
- **Your own files.** Documents open in Notepad, are renamed with F2 and can be deleted. A spare file can be fed to Server-tan by dragging it to her: see [Server-tan](#server-tan) below. Up to 24 files, all stored in the browser.
- **Screensavers** start after 10 minutes of idling, with a 15-second countdown before them: Flying Bolts, Blue Tape Pipes, Motherboard Maze and Plasma Tunnel, which dances to ChipAmp. By default a random one is picked.
- **Looks:** 5 wallpapers and 5 more that have to be earned or bought; light, dark and system themes; a CRT effect; RGB mode ("+30% FPS"); sakura petals.
- **Sound** is fully synthesized: 17 effects, from a window click to the startup jingle. Hardware sounds (hard drive, fans, coil whine) are off until you turn them on.
- **Other guests' cursors**, with a country flag and a nickname. On the live server those were real people. In the showcase they belong to the simulated guests, so they are off by default: you turn them on in the Control Panel, where the switch is labeled "simulation".

### Server-tan

A blue-haired girl in headphones, drawn entirely in code (SVG). Her window has a room and a stats panel.

- **Nine moods** driven by server data: just got rebooted, overheated (from 78 °C), overloaded (CPU from 80%), hungry, asleep (at night by server time), happy, loving the company (five guests or more), bored, all good. Each has its own face and lines, and some lines quote real numbers.
- **Five bars:** Fullness, Love, Energy (free CPU), Clear head (free memory), Tidy room (free disk).
- **Buttons:** Feed, Headpat (or just click her) and Wake up, if she is asleep. Each is rate limited.
- **Feeding her files.** Anything you create on the desktop is food too. Right-click the desktop, choose New document or New folder, then drag the file into her room or onto her 🌸 desktop icon (her window then opens by itself). While the file is being carried she watches it and opens her mouth, and once it is eaten she reviews the meal: an empty document, a long text, a folder and a file that mentions a password each get their own lines, and a short note is quoted back to you. "Feed to Server-tan" in the file's menu does the same and is handier on a phone or from the keyboard. A file counts as an ordinary feeding, with the same pause between meals: bring the next one too soon and it flies back to the desktop.
- **The room:** a window showing the sky for the time of day and the weather, a server rack whose lights blink faster as the load rises, and a three-minute CPU chart.
- **Event feed:** who fed her, patted her, woke her, crashed the system, signed the guestbook, set a record or hung a drawing.
- **A wardrobe of 14 items.** Cat ears, a bow and glasses were unlocked by the guests' shared counters. The crown takes 30 days of uptime without a reboot. The scarf and the sunglasses depend on the weather. The Santa hat follows the calendar. Three items are sold at the Swap Meet, and two more come from a quest and from the seasonal job.
- **Shared guest goal:** a ladder driven by the total number of feedings. 250 brings a ramen bowl, 1,000 a chef's toque, 3,000 bunting under the ceiling, 10,000 gold headphones. The window shows the next milestone and your own contribution.

### System programs

| Program | What it does |
|---|---|
| **My Computer** | Live three-minute charts of CPU, memory and network; temperature, load average, disk, uptime; a table of the server's specs; shared visitor counters |
| **Terminal (nyash)** | Its own shell: files, pipes, `sudo` and a working `apt` with 48 programs |
| **Task Manager** | Processes and performance. IronOS windows and `server-tan.exe` are real, the rest is honestly made up |
| **Control Panel** | Wallpaper, theme, effects, guest cursors, progress reset. Sections fold, and each shows its state in a few words: the desk monitor, the troublemaker's tools, Server-tan's senses, weather, sounds, screensaver, moving your world, era |
| **Notepad** | `readme.txt`, notes and your own desktop documents. Edits are saved in the browser |
| **Recycle Bin** | Six files with a past. It cannot be emptied |
| **Achievements** | The list with hints, and the way into the Ironhead Passport |
| **What's New** | The eighteen new things of 2.0, each with a button |
| **Drive A:, Move your world** | Floppies with your things and your progress, QR code, link, loading and restoring |
| **Defragmenter, Time Machine** | See [What's new](#whats-new-in-20) |
| **About IronOS, Welcome** | Version, connection mode, credits |

**The terminal** knows more than a hundred commands, and almost all of them do what they promise. `help` has the full list, `help <command>` the details, and Tab does the rest. The help text admits that this is not the whole list.

- **The files are real.** `touch`, `mkdir`, `cp`, `mv`, `rm`, `nano`, `find`, `tree`, `diff`: whatever you make survives a reboot. The `~/Desktop` folder is the documents on your desktop.
- **Pipes, redirection and variables:** `ls | sort | head -n 3 > list.txt`, `&&`, `||`, `*`, `$VARIABLE`, `alias`, scripts and `~/.nyashrc`. There are `grep`, `sed`, `sort`, `uniq`, `wc`, `cut`, `tr`, `xargs`, `tee`, `base64` and more.
- **`apt` works.** The catalogue has 48 programs: `apt list`, `apt search`, `apt install`, `apt remove`. Install a package and its command appears, remove it and the command is gone. There are dependencies, conflicts, `autoremove` and a shady third-party archive. Package downloads are pretend and stay inside IronOS.
  - For work: `vim`, `git`, `python3` (tiny, but it really runs), `basic`, `bc`, `jq`, `psql`, `mc`, `htop`, `ncdu`.
  - The network inside IronOS: `curl`, `lynx`, `nginx` with your own site in `~/www`, `nmap`, `qrencode`, `mpv`, `cava`.
  - To play with or stare at: `bastet`, `nsnake`, `2048`, `hangman`, `cowsay`, `figlet`, `lolcat`, `sl`, `cmatrix`, `asciiquarium`, `cbonsai`.
  - `docker run ironos` starts IronOS inside IronOS.
- **Your own GitHub repository.** `git clone owner/name` loads a public repository into the terminal. Edit files in `nano` or `vim` and commit: the commits are real, with real hashes. `git bundle` hands them over as a file, and ordinary git on your computer takes it with `git pull file.bundle branch`. There is no pushing straight from the site: that would need a token, and a browser is no place for one. Private and very large repositories won't open.
- **Permissions work the Linux way.** `sudo`, `su`, `su -`, `exit`, `passwd`. Root commands change the system itself: `systemctl stop petals` removes the petals, `journalctl -f` shows a live log, `hostnamectl` renames the computer, `mount` attaches a floppy. See `help root`.
- `neofetch` draws a sakura in ASCII next to the system specs; `top`, `free` and `df` show server data with a few invented lines. `ping` measured the real round trip on the live server.
- `feed` and `pet` do what the buttons in Server-tan's window do. `open <program>` opens any program; `ps` and `kill` work on the real windows.
- `hack` breaks into a fridge, `matrix` starts a rain of glyphs, `beep` plays tunes, `timer 5m tea` reminds you about the tea, `nyasay` speaks in a cat's voice.
- `rm -rf /` without the rights is refused.

The terminal is a game. No command is ever executed on the server: on the live site only pings and feedings left it. Only one command goes out to the real internet, `git` when it loads from GitHub, and it asks first.

**Task Manager** opens from Start, from a right click on the taskbar, or with Ctrl+Shift+Esc. You can end a task: a window closes, `chrome.exe` frees 64 GB and immediately takes 65, and `explorer.exe` takes the desktop icons with it for a few seconds. The Performance tab shows your browser's real FPS and the server's CPU.

### Programs about your own PC

The first three load the guest's computer, not the server, and send their results nowhere. The [3D bench and the oscilloscope](#whats-new-in-20) arrived in 2.0.

- **IronInfo** (in the spirit of AIDA64). 12 sections: summary, CPU, GPU (WebGL and WebGPU), memory and storage, display with a measured refresh rate, OS and browser, multimedia (codecs and 4K hardware decoding), network, power, input devices, the site's server, and benchmarks. There are nine benchmarks: memory read, write and copy, memory latency, N-queens, and integer and floating-point tests on one thread and on all of them. The report can be copied to the clipboard.
- **IronStress** (in the spirit of OCCT). A stress test in Web Workers: integer load, matrix multiplication, memory, or a blend. You choose the thread count and the duration, from a minute to "no limit". Every pass is checked against a reference result, and a mismatch counts as an error. There is a speed chart, per-thread speed, page responsiveness and a throttling detector.
- **Fuzzy Donut** (in the spirit of FurMark). A GPU stress test on WebGL2: a torus with fur made of 24 to 192 shells, icing with sprinkles, wind. Four load levels, resolution up to 4K, a 60-second test scored in "donuts", a Roast mode with no time limit, and an FPS graph.

### Music and drawing

![ChipAmp and PixelBox-8](docs/screenshots/en-pixelbox-chipamp.jpg)

- **ChipAmp.** Nine original chiptune tracks ("Fans at Dawn", "BIOS Blues", "Lullaby for Server-tan", "Blue Screen (lo-fi)" and others) and a tenth row with a padlock. The music is not recorded. It is played on the fly by a three-channel sequencer: a square-wave lead, a triangle bass and noise drums. There is a spectrum of LED bars, a scrolling title and a volume slider. On top of that come nine internet radio channels from Radio Paradise, and **Claude FM**, Anthropic's lo-fi stream on YouTube. Your own audio files can be dropped onto it: they play through an "8 bit" or "Radio" filter, or as they are, and are kept in memory only.
- **ChipAmp Studio.** An editor for your own chiptunes: lead, bass and drums on a grid, "Write it for me", a tape shelf, sharing by link or floppy. "Floppy Orchestra" hands the playing to four disk drives, the PC speaker and a hard drive.
- **Oscilloscope.** Shows the sound of ChipAmp, of a two-channel generator, or of figures, including one you draw yourself.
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

**Your own cartridges** are made in the Cartridge Flasher: a level editor for Dust Buster and Board Runner with a test bot, and IronBASIC with sample programs. Links and floppies are free. One game of your own sits on the shelf for nothing, and Palych's blank cartridge opens the other slots.

**Defragmenter** doubles as a block puzzle, and the IronChat room runs a quiz.

**Thermal Paste** is a simulator of applying paste to a CPU. You squeeze out a dot or a "snake", press the cooler down and get a grade: lid coverage, how much spilled over the edge, and the temperature under load. The overly generous are told it's a sandwich.

### Mail, diary, radar and the rest

- **IronMail.** A mail client with Inbox and Spam. Nobody sends these letters: they are composed in the browser from what the guest has done. The senders are Server-tan, Iron Lady-sama, Sakura Megatrends, the TechnoCats recovery service, the gremlins who live in the tower, the RAM sticks and the forum robot. There are letters about new versions, replies to achievements ("You crashed me!!"), quest letters and spam from 2005: "DOWNLOAD more RAM 100% FREE" and an inheritance of 4,000,000 bolts. Letters can carry buttons: feed, open a program, change the wallpaper. Outgoing mail is broken: the pigeon went for coffee.
- **Server-tan's Diary.** The server only kept daily numbers: peak load, feedings, visits, guests' countries, reboots, weather. The text of an entry is written by the browser, and identically for everyone, because the generator is seeded with the date. Each day has a mood ("guest day", "hot day", "boring day"), and there is a two-week chart.
- **Guest Radar.** A dot-matrix world map of 144×58 cells with a day/night line computed from the position of the sun. It shows which countries guests are visiting from, the distance to the server and how long light would take to cover it in fiber. The precision stops at the country.
- **Guestbook** in the style of 2005: a visitor counter, "under construction", entries of up to 300 characters, no links.
- **Driver Oracle.** A magic 8-ball answers the big question: should you update your graphics driver right now?
- **Calculator-tan.** An anti-calculator with a tsundere temper. The cheapest CPU in the parts catalog, she's tired of hearing that nothing runs on "a calculator", so four times out of five you get an attitude instead of an answer. When she does do the math, it's exact: 0.1 + 0.2 is 0.3. She can be talked round with kind words, and they say she has kind days, too.
- **Ironhead Passport.** A document drawn on a canvas and downloadable as a PNG: a pixel photo unique to each nickname, tech rank, forum status, stamps for closed deeds, a machine-readable zone and a signature.

### The Repair Bench

Iron Lady's Service Center. On the PC shelf the faults are invented and the techniques are real; on the laptop shelf [the faults are real too](#whats-new-in-23). Every job is a scene where you work with your hands instead of picking an answer from a list. The six board jobs and the PC assembly table are drawn in 3D: turn the bench with the mouse, or switch back to the flat view with one button. On a phone the bench is flat.

![The Repair Bench](docs/screenshots/en-repair-bench.jpg)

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

**The Laptops shelf.** A switch above the job board leads to laptops. Seven repairs from a real workshop's notebook and four laptops for the X-ray; the harder ones unlock as you go.

| Job | Rank | What you will remember |
|---|---|---|
| “Four of them, and not a peep” | E | The biggest adapter is not the right one |
| “A screwdriver was here” | D | Finding what is no longer there |
| “Nineteen went in, three came out” | C | The best table of values is a healthy board next to it |
| “I press R, I get G” | C | Predict first, press second |
| “Don't turn it on, it's wet!” | C | Winning means not switching it on |
| “Visible by flashlight” | A | A perfect-looking part can be dead |
| “Turns on for three seconds” | S | Twin chips, a lying adapter board and four plug positions |

Safety rules are built into the bench: it will not let you measure ohms on a live board, power up a wet one or feed a bench supply where it must not go. Still, one board and one reading are not a norm, and none of this is a manual for your laptop.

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

### Your own shop

Next to the job board you can build PCs to sell. You buy the parts from Palych with your own washers, switch the build on, check its passport, set a price and put it on a shelf with three spots. Buyers show up on their own, at most one a day after the first three, and wait for you as long as it takes.

- **Haggling.** Hold your price, give in, or make an argument. Only true ones are on offer: the PSU has headroom, nothing glows, the drive crunches. The first thing a buyer says tells you what they care about.
- **Buyers.** Seven regulars from the forum, and not all of them are honest: one overclocks, one swaps parts, one pays in bolts.
- **Warranty.** Some builds come back. You open the case, look for evidence and decide: fix it, refund it or refuse.
- **Reviews** appear on the forum and affect how much people are willing to pay.

![Haggling in the shop: Quiet Resistor asks which PSU is inside](docs/screenshots/en-shop.jpg)

A bad sale can eat your fee, never the washers you put into parts. The buyers are simulated, and nothing leaves your browser.

### Washers and the Swap Meet

Work at the Repair Bench is paid in **washers**: the first repair in full (from 20 for rank E to 120 for rank S), a repeat as a tip. For a custom build the customer pays for the parts, and the tech gets the labor fee plus a quarter of whatever was saved.

Washers are spent at **the Swap Meet**: Hall 5, stall 42-B, ask for Palych. There are 12 items, one per customer.

| Item | Price | What for |
|---|---|---|
| Helping Hands | 80 | Makes the socket job easier |
| "Buzzy" electric screwdriver | 100 | Drives every screw at once |
| Hot air station with a digital display | 140 | The chip temperature stops wandering |
| "Swap Meet", "Blue Electrical Tape", "Thermal Paste" wallpapers | 60, 60, 45 | Show up in the Control Panel |
| Blue electrical tape choker, 4.7 kΩ resistor hair clip, "Swap Meet" cap | 70, 90, 150 | Outfits for Server-tan |
| Blank flashable cartridge | 50 | More room on the shelf for your own games |
| Air from a Pentium 4 case | 15 | Does nothing, warms the soul |
| "+30% FPS" sticker | 25 | Sticks to the clock and never comes off |

You can haggle with Palych once a day per item. The outcome depends on the day, the item and your nickname: usually a discount, sometimes a markup "until tomorrow". Real blue electrical tape and leftover bolts are not for sale and never will be.

### The Iron Web

IronNavigator is a browser with an address bar, bookmarks, history and a dial-up sound on the first connection. It only browses the Iron Web.

![The Ironheads Forum in IronNavigator](docs/screenshots/en-forum.jpg)

| Address | What is there |
|---|---|
| `iron://home` | The start page: "The most important sites on the internet. There are exactly six. Plus one that people don't talk about." |
| `https://technocats.cat` | A neon site about cybernetic cats |
| `https://ironlady.blog` | Iron Lady's first site, a museum exhibit |
| `https://forum.iron` | The Ironheads Forum, vintage 2006 |
| `https://swapmeet.iron` | Palych's shop |
| `https://auction.iron` | Hourly auctions against bots, your winnings and mystery boxes |
| `https://homepages.iron` | Free home pages: a builder and the pages of forum members |
| `https://???.bolt` | The secret site. Entry only with a bolt |

**TechnoCats** is a small world of its own:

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

- **Sections:** Announcements, Repairs & Troubleshooting, Classifieds, The Lounge, Shop Talk, Laptops, Forum Polls and the closed Inner Circle.
- **Characters:** 24 members, each with a voice. The tired moderator Seasoned_Senpai, Quiet_Resistor who answers with three dots, Cable_Manager and his faith in blue electrical tape, Redeye who sleeps while it compiles, MacGyver_2006 with his drill, and others.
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
- The desk monitor and the two side-by-side windows don't fit on a phone, and the site says so.
- With a keyboard, Enter on an icon moves focus into the program and Esc brings it back.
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
| No asset files | Sounds and music are synthesized with WebAudio, sprites are written as strings, icons are emoji, Server-tan is SVG built in code. The only binary files are two social preview images and the fonts |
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
| `js/os18.js` | The loader of the 2.0 features: imports them one by one from a fixed list, and a broken one doesn't stop the rest |
| `js/wow/*.js` | Everything new since 2.0. A feature plugs in through `kit.js`; logic without a DOM lives in `*-core.js` |
| `js/world-boot.js` | Runs before any module: replaces, resets and restores the guest's world, and keeps writes to storage honest |
| `js/arcade/*.js` | The console engine and the five cartridges |
| `web/*` | The Iron Web sites: ordinary pages opened in IronNavigator's frame |

Programs rarely import each other and talk over the event bus. The sites in the frame write to the same `localStorage`, and IronOS learns about it from the `storage` event. For everything else there is a `postMessage` bridge with an allow-list: IronNavigator accepts messages only from its own frame and its own origin.

### Backend

One file, about 940 lines, no dependencies. All shared state is one dictionary under one lock and one JSON file on disk.

| Method and path | Purpose |
|---|---|
| `GET /api/stream` | The live snapshot stream (Server-Sent Events) |
| `GET /api/stream?c=1` | The stream of other guests' cursors |
| `POST /api/cursor` | Where the guest's own cursor is |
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
- The dictionaries are in `i18n/en/`: 213 files, about 17,800 strings. In JS the unit of translation is a whole string literal.
- Where logic depends on the Russian language (keyboard input, plural forms, stored values), `.patch` files adjust the code. A stale patch stops the build.
- The built English interface contains no Cyrillic. The one deliberate exception is IronBASIC: it also understands Russian keywords, so that Russian cartridges run.
- `python tools/i18n.py check` verifies that everything is translated, the build is fresh and every built file parses with `node`.
- `i18n/GLOSSARY.md` is the glossary and style guide.

### The cache rule

JS and CSS were cached for five minutes, so at any moment a guest could hold a mix of old and new files. Hence the rules: new code goes into new files (`os12.js`, `os13.js`, `os14.css`…), old modules never get new exports, styles for new programs are loaded from JS, backend capabilities are detected from a version number in the snapshot, and achievements are re-granted on login. The 2.0 features live in `js/wow/` and hook into old modules through events.

### Tools

| Script | What it does |
|---|---|
| `tools/i18n.py` | The whole localization cycle: `extract`, `build`, `check`, `todo`, `sheet`, `merge`, `verify` |
| `tools/check.py` | Pre-deploy checks: line endings, the cache rule, new network calls, the translation. Needs two paths: `python tools/check.py <static> <previous copy of static>` |
| `tools/buildcheck.mjs` | Balance of the custom builds: it enumerates all 302,400 builds and verifies about 40 claims that the forum hints rely on |
| `tools/pack.py` | Assembles a deploy package from new and changed files: `python tools/pack.py <static> <previous copy> <output folder> <label> <YYYYMMDD>` |
| `tools/smoke.mjs` | Starts a headless Chrome with a throwaway profile, boots IronOS, opens programs, takes screenshots and reports console errors |
| `tools/crlf.mjs` | Brings files to the line endings used in `static/` |
| `tools/test/*.test.mjs` | Tests for the DOM-free cores, including golden floppies of format version 1 |

### Security and privacy

**The showcase on GitHub Pages has no accounts, no analytics, no ads and no cookies of its own.** Progress, your nickname, notes and files stay in your browser. What does come from elsewhere:

- the page itself, fonts included, is served by GitHub Pages, and opening it contacts nobody else;
- Radio Paradise and Claude FM (YouTube) connect only when you switch them on;
- `git` in the terminal goes to GitHub only after you agree.

Like any website, these services see your IP address. IronOS sends them nothing about you or your game.

How it was on the live server:

- Nowhere in the API is guest input executed: every action comes from an allow-list, numbers are range-checked, links are rejected.
- Free text existed only in the guestbook (up to 300 characters) and in drawing titles (up to 24). The frontend renders it as text.
- Rate limits sat at two levels: in nginx and in the backend.
- The backend listened only on `127.0.0.1` and ran as a throwaway unprivileged user.
- About a guest, the server knew a nickname hash and a country code. The diary and the atlas kept daily numbers only.
- Mail, quests, jobs, your files, benchmark results and details about the guest's computer were never sent to the server.

The features added since 2.0 send nothing anywhere, with one exception:

- `git` in the terminal downloads public repositories from GitHub. It asks first; GitHub then sees your IP address and which repository you opened. There are no tokens or passwords, nothing is uploaded, and the download stays in your browser.
- Files from your computer are read by your browser only. Music and photos stay in memory while you need them; a text file becomes a desktop document stored in your browser.
- "Server-tan's senses" read, where the browser allows it: the battery, whether there is internet, whether the tab is visible, the system theme and language, full screen, a gamepad and the clock. The Control Panel lists every one with its current value and has an off switch. Only the time of your last visit, what has already been said and which notes are the cat's are remembered.
- Floppies, links and other windows are untrusted input: size, checksum, schema and length limits are checked before anything is used, and text is shown as text.
- A shared link keeps its payload after `#`, which browsers don't send to the server.
- Two side-by-side windows talk over `BroadcastChannel`, inside one browser.

## Repository layout

```
zhelezo-os/
├─ static/          the frontend: what the guest sees
│  ├─ index.html
│  ├─ css/          os.css plus one file per update
│  ├─ js/           the core, apps/ (programs), arcade/ (cartridges), wow/ (2.0+)
│  ├─ web/          the Iron Web sites
│  ├─ fonts/        fonts and their licenses
│  └─ en/           the English version (generated, never edited by hand)
├─ i18n/            dictionaries, patches, the glossary
├─ server/app.py    the backend
└─ deploy/          systemd, nginx, install and update scripts
tools/              localization, checks, build balance, smoke run, test/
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
node --test tools/test/*.test.mjs   # the DOM-free cores
node tools/smoke.mjs --open=disk    # a run in a real headless Chrome; --help for the rest
```

Installing it on your own server (Ubuntu, nginx, systemd) is described in `zhelezo-os/README.md` (in Russian).

## Version history

The first version fits almost entirely into November 2026; the big update came in January 2027.

| When | What |
|---|---|
| October | Iron Lady-sama's one-page blog. It is now an exhibit inside IronNavigator |
| 8 November | **1.0.** Power-on with POST and BIOS, the desktop, Server-tan, My Computer, the terminal, PixelBox-8 with four cartridges, ChipAmp, IronInfo, IronStress, Fuzzy Donut, Build a PC, IronPaint, IronNavigator, Bad Caps, Thermal Paste, the guestbook |
| 9–10 November | **1.1.** Diary, Guest Radar, IronMail, Task Manager, the bolt quest. **1.2.** The Repair Bench, the forum, the cat quest and the old-BIOS quest |
| 11 November | **1.3.** The night shift, the forum reacts to the guest, New Year. **1.4.** Washers, the Swap Meet, Job of the Day, the shared guest goal, the passport, the Prince's quest. **1.5.** Forum polls, the Conveyor cartridge |
| 11–12 November | **1.6.** Custom builds. The English version, IronOS |
| 20 November | Your own files on the desktop |
| 10 December | **1.7 "Showcase".** The project was frozen and published on GitHub: a standalone mode with no server, generated filler content, nine Radio Paradise channels instead of twenty stations, open source code |
| January 2027 | **2.0 "Magic Smoke".** Eighteen new things on the "What's New" window: the desk monitor, the 3D bench, the oscilloscope, ChipAmp Studio, your own cartridges, IronChat, two sites, floppies with your progress and more. Ossie moved in on the desktop. The Repair Bench and PC building went 3D, with your own shop next to them, and Calculator-tan arrived |
| January 2027 | **2.1 "Working apt".** The terminal got files, pipes, `sudo`, 47 programs in `apt` and real git with GitHub repositories. A world that moved to another device goes to sleep on the old one |
| January 2027 | **2.2 "Server-tan's Laptop".** PROGAR and WIRE on real machine code, a 3D laptop you can take apart, clean and repair |
| January 2027 | **2.3 "Not Made Up".** Laptops on the Repair Bench: seven repairs from a real workshop's notebook, three lessons for beginners, a card with how it really went, the X-ray for used laptops, links that open a repair at once, weather by season |
| January 2027 | **2.4 "Workshop Series".** Eight more repairs from the real notebook, wires joined and twisted by hand, a shelf with three programs, Ossie and the cat keep off your tools |

## Spoilers

Below is what the site deliberately never tells you. It is more fun to find it yourself.

<details>
<summary>Walkthrough for all four quests</summary>

**The Mystery of the Leftover Bolt**

1. Wait for the letter "I know where the leftover bolt came from", or press "Get mail".
2. Head: Terminal → `cd secret_folder`, `ls -a`, `cat .head`.
3. Slot: restart, press DEL on the POST screen, and in the BIOS press Enter three times on the "Leftover bolts" line of the Main tab.
4. Shank: Recycle Bin → `leftover_bolt.obj` → "Shake the file".
5. Thread: Task Manager → `leftover-bolt.sys` → "End task".
6. Washer: Guest Radar → Server-tan's dot → "Look under the rack".
7. The finale: IronNavigator → the "Leftover Bolt" bookmark (or type `leftover.bolt`) → screw the bolt in.

After that `sudo` accepts the password `bolt`, the 9000 MHz overclock passes POST, and ChipAmp unlocks "The Ballad of the Leftover Bolt".

**Paws on the Keyboard**

1. ChipAmp: play any track. A couple of seconds later a paw print 🐾 shows up on the little screen; click it.
2. Thermal Paste: apply paste, press the cooler, then call the cat to check the clamp.
3. Build a PC: a cat is asleep where the PSU goes. Click it.
4. TechnoCats: turn on the laser (🔴) and point it at the cat in the crown at the bottom of the page.

**Ghost of the Old BIOS**

1. First key: Terminal → `dmesg`, then `strings /boot/zhelezo-os.img`.
2. Second key: IronInfo → Memory & Storage → the bad sector `0x0000DEAD` → "Inspect".
3. Third key: win a game of Bad Caps on any level, or keep ending `svchost.exe` in Task Manager until there are eight of them.
4. The flash: close four jobs at the Repair Bench to unlock "Bricked by a thunderstorm". In it, the clip's red wire has to land on the pin with the dot (flip the clip if it doesn't). Then attach the clip and hold WRITE for five seconds without moving the mouse.

**The Prince's Inheritance**

1. IronMail → Spam → the letter about free RAM → download the 16 GB.
2. In the same folder, the letter "Inheritance: 4,000,000 bolts" → transfer 2 GB of RAM. If the letters aren't there yet, press "Get mail".
3. Forum → Shop Talk → the thread about a certificate for faraway customs → ask the moderator to sign it. You need at least the "Shows Promise" status: close any big deed from the quest board first.
4. Swap Meet → "Hold for Pickup" → pick up the parcel. Storage costs 30 washers, which you earn at the Repair Bench.

</details>

<details>
<summary>Hidden things in the terminal and around it</summary>

- **The Konami code** (↑ ↑ ↓ ↓ ← → ← → B A) turns on RGB mode. It is written down in `secret_folder/do_not_open.txt`.
- **`sudo` after the bolt:** `sudo overclock`, `sudo feed --vip`, and `sudo rm -rf /` really does crash the system into a blue screen.
- **`crontab`** is hinted at nowhere. It understands `crontab -e`, `-l`, `-r` and `echo '…' | crontab -`, five schedule fields and macros such as `@hourly`. Jobs come from an allow-list only: `feed`, `pet`, `echo`, `nyasay`, `fortune`, `date`, `theme`. The "daemon" runs while the desktop is open and the tab is visible; the log is at `/var/log/cron.log`.
- **The ultra-secret achievement** "You're Good. Clever" is given for the first `feed` or `pet` job in crontab.
- **Conveyor:** a bolt on the belt is not a defect.
- **"Drilled it for a zip tie":** the right answer is to honestly refuse the repair.

</details>

The solutions to the repairs and the builds are not given here: the forum inside IronOS hints at them step by step.

## License

The IronOS code is distributed under the [GNU Affero General Public License, version 3](LICENSE) (AGPL-3.0). Server-tan is not covered by it: see below.

In short: you may run, study, modify and redistribute the code. A modified version has to stay open under the same license, including when it is not handed out but simply run as a website for other people.

**Server-tan (her name, her look, her drawings) is a character of [Rom1ko315](https://github.com/Rom1ko315), created with the help of AI: Claude drew her.** She has a license of her own, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): you may use her and change her, in commercial work too, as long as you say whose character she is and note your changes. For example: “Server-tan by Rom1ko315, github.com/Rom1ko315/zhelezo-os, CC BY 4.0”. The program code, including the code that shows her, stays under the AGPL. The same author and the same license go for **Ossie** and **Calculator-tan**. The main files with the drawings are listed in [CHARACTER.md](CHARACTER.md).

Third-party material in the repository keeps its own licenses, both compatible with the AGPL:

- the country-flag font `TwemojiCountryFlags.woff2`: code under MIT, flag artwork under CC BY 4.0; the license text sits next to the font;
- the fonts Rubik, PT Mono, Unbounded and JetBrains Mono: SIL Open Font License 1.1, the texts are in `zhelezo-os/static/fonts/OFL-*.txt`;
- the land outline for the radar is derived from Natural Earth data, which is in the public domain.

The radio stations and the Claude FM stream are not part of the repository: the guest's browser loads them from their owners' sites, and their own terms apply.

## Third-party material

- Country flags: the Twemoji Country Flags font (license in `zhelezo-os/static/fonts/`).
- Land outlines for the radar: Natural Earth 1:110m, public domain.
- Fonts: PT Mono and Rubik; Unbounded and JetBrains Mono on the TechnoCats site. All four under the OFL 1.1, served from this site.
- Radio: Radio Paradise, a listener-supported station.
- Claude FM: Anthropic's lo-fi stream on YouTube.
- Weather: Open-Meteo.

PROGAR, WIRE and the rest of Micro Claude OS are not third-party: they are the author's own work from [ite-ec-emulator](https://github.com/Rom1ko315/ite-ec-emulator) (MIT). The machine code in `js/wow/ec-blob.js` is copied unchanged, and the screen and the processor core are ported from there. No factory laptop firmware is included.

All characters are fictional. The chiptunes were written for IronOS.

---

<a id="ru"></a>

# ЖелезоOS 🌸

**Ретро-операционная система, которая живёт в браузере.** Кнопка питания, POST, BIOS Setup, рабочий стол с окнами, 40 программ, шесть сайтов во встроенном браузере, восьмибитная приставка, симулятор ремонта компьютеров, бежевый монитор на столе, четыре квеста, 69 достижений. И Сервер-тян: тамагочи, которая чувствовала настоящий сервер.

[🇬🇧 English](#en) · **🇷🇺 Русский**

![Рабочий стол ЖелезоOS: окно Сервер-тян, терминал nyash и Ося, которая на нём сидит](docs/screenshots/ru-desktop.jpg)

**Скачивать и ставить ничего не нужно.** ЖелезоOS живёт прямо здесь, на GitHub Pages, и целиком работает в твоём браузере. Кнопка питания вот, жми:

[<img src="docs/power-on-ru.svg" width="430" alt="▶ Включить ЖелезоOS">][demo]

In English: [power on IronOS][demo-en]

**Без регистрации, без аккаунта, без слежки.** Садись и играй: ЖелезоOS не спрашивает, кто ты. Прогресс сам сохраняется в твоём браузере и там же остаётся, потому что сервера, который собирал бы данные игроков, просто нет. Нужна копия про запас или переезжаешь на другое устройство? Запиши весь свой мир на [дискету](#дискета-со-всем-твоим-миром): это обычный файл-картинка, и хранится он у тебя. [Мелкий шрифт, но простыми словами](#безопасность-и-приватность).

> **О проекте.** ЖелезоOS задумывалась как сайт на настоящем веб-сервере, а не как страница на GitHub. Она работала на собственном домене: небольшой сервер на Linux, впереди nginx, за ним бэкенд на Python. Сервер-тян чувствовала настоящие процессор, память, сеть и температуру этой машины, а все посетители делили одну Сервер-тян, одну гостевую книгу, один зал славы и одну галерею и видели курсоры других гостей вживую.
>
> Заодно это был эксперимент: хотелось оценить, на что на самом деле способны Claude Code и современные модели, Claude Opus 5.5 и Claude Fable 5.2. Потом проект был заморожен и переделан в витрину в нынешнем виде, чтобы лежать на GitHub как экспонат возможностей Claude Code. GitHub Pages умеет только отдавать файлы, поэтому роль сервера теперь играет имитация прямо в твоём браузере. Бэкенд остался в репозитории, а что изменилось — в разделе [Витрина и живой сервер](#витрина-и-живой-сервер-что-изменилось). В январе 2027 замороженный проект получил большое обновление, 2.0 «Волшебный дым», а сразу за ним 2.1 «Рабочий apt», 2.2 «Ноутбук Сервер-тян» и 2.3 «Не придумано»: см. что нового [в 2.3](#что-нового-в-23), [в 2.2](#что-нового-в-22), [в 2.1](#что-нового-в-21) и [в 2.0](#что-нового-в-20).
>
> Какая модель что делала и сколько на это ушло токенов — на отдельной странице: **[Кто собрал ЖелезоOS][stats]**.

## Содержание

- [Коротко в цифрах](#коротко-в-цифрах)
- [Что нового в 2.4](#что-нового-в-24)
- [Что нового в 2.3](#что-нового-в-23)
- [Что нового в 2.2](#что-нового-в-22)
- [Что нового в 2.1](#что-нового-в-21)
- [Что нового в 2.0](#что-нового-в-20)
  - [Дискета со всем твоим миром](#дискета-со-всем-твоим-миром)
- [Как посмотреть](#как-посмотреть)
- [Витрина и живой сервер: что изменилось](#витрина-и-живой-сервер-что-изменилось)
- [Экскурсия](#экскурсия)
  - [Включение: кнопка питания, POST, BIOS](#включение-кнопка-питания-post-bios)
  - [Рабочий стол](#рабочий-стол)
  - [Сервер-тян](#сервер-тян)
  - [Системные программы](#системные-программы)
  - [Программы про твой компьютер](#программы-про-твой-компьютер)
  - [Музыка и рисование](#музыка-и-рисование)
  - [Игры](#игры)
  - [Почта, дневник, радар и остальное](#почта-дневник-радар-и-остальное)
  - [Верстак ремонтника](#верстак-ремонтника)
  - [Своя лавка](#своя-лавка)
  - [Шайбы и радиорынок](#шайбы-и-радиорынок)
  - [Железная паутина](#железная-паутина)
  - [Квесты и достижения](#квесты-и-достижения)
  - [Новый год](#новый-год)
  - [Телефон и доступность](#телефон-и-доступность)
  - [Два языка](#два-языка)
- [Под капотом](#под-капотом)
- [Структура репозитория](#структура-репозитория)
- [Запуск у себя](#запуск-у-себя)
- [История версий](#история-версий)
- [Спойлеры](#спойлеры)
- [Лицензия](#лицензия)
- [Сторонние материалы](#сторонние-материалы)

## Коротко в цифрах

| | |
|---|---|
| Программы | 40, на рабочем столе 34 значка, и ещё 48 в `apt` терминала |
| Сайты «Железной паутины» | 6 и один секретный |
| Картриджи приставки ПиксельБокс-8 | 5 заводских и свои: на полке 8 мест |
| Работа на Верстаке | 6 ремонтов ПК, 15 ремонтов ноутбуков из настоящей мастерской, 4 ноутбука на «Рентген», 3 программы, 3 урока для новичка, 5 ночных заказов, сезонный заказ, заказ дня (12 поломок), 6 сборок под заказ |
| Квесты | 4 |
| Достижения | 69, плюс 3 сезонных и ультрасекретные |
| Музыка | 9 чиптюн-треков и один скрытый, свои кассеты из Студии, 9 каналов интернет-радио, Claude FM |
| Письма в ЖелезоПочте | 44 шаблона |
| Форум | 86 тем, 532 сообщения, 24 персонажа |
| Железо-Аська | 24 собеседника, 102 вопроса викторины |
| Аукцион | 76 вещей в каталоге |
| Заставки | 4 |
| Языки | русский и английский, около 17 800 строк перевода |
| Зависимости | ноль: ни npm, ни pip, ни сборки |
| Картинки и звуковые файлы | в интерфейсе ноль: он рисуется кодом, звук синтезируется WebAudio. Из картинок есть только две карточки превью для соцсетей и один SVG-значок сайта |
| Объём кода | около 47 800 строк JS в ядре и программах (из них 33 600 в `js/wow/`, добавлены начиная с 2.0), 6 300 строк в сайтах «паутины», 4 300 строк CSS, 940 строк Python в бэкенде |
| Тесты | 874, запускаются `node --test` |

## Что нового в 2.4

**«Сериал мастерской»: ещё восемь ноутбуков из настоящей тетради.** Две одинаковые платы с разбора: первую честно не починили, зато её детали оживили вторую. Клиент, который отменяет заказ ровно тогда, когда причина найдена. Ноутбук, который молчит и путает буквы. Файл прошивки, который проходит все проверки и всё равно не работает. В конце, как и раньше, карточка: как было на самом деле, чего не записали и что додумала игра.

![Восемь проводов, шесть контактов: соединять по назначению, а не по цвету](docs/screenshots/ru-wires-by-hand.jpg)

**Больше работы руками.** Соедини восемь проводов с шестью контактами по назначению: цвета только путают. Свей нужные пары, и диск появится. Отрежь у файла лишние 272 байта.

**Программы.** Новая полка, на ней игровые версии трёх настоящих программ того же автора. **«Склероз.exe»** выручает хозяина, который забыл свой же пароль, а заказ закрыт, только когда чужому ноутбуку отказали. **«ВаттВерни»** возвращает видеокарте 115 ватт вместо 30 и честно не помогает, если виновата зарядка. **«Сытомер»** учит, когда напоминать, а когда молчать. Твой компьютер ни одна из них не трогает.

![«Склероз.exe»: пароль — ключ с усами, а рядом двойники](docs/screenshots/ru-forgetful.jpg)

**Не мешают.** Пока на Верстаке заказ, Ося и кот не стоят на твоих приборах. Окно ремонта занимает всю высоту стола, а заказ, который был открыт до обновления, открытым и останется.

## Что нового в 2.3

**На Верстак принесли ноутбуки, и их ремонты не придуманы.** Выдуманы клиенты и марки. Ход ремонта, числа и причины взяты из [**Viberepair**](https://github.com/Rom1ko315/viberepair-public#ru), тетради настоящей мастерской того же автора. Чего в тетради нет, того игра не выдаёт за правду: в конце каждого заказа карточка, где сказано, что додумано.

![Плата ноутбука на Верстаке: Сервер-тян называет точку, щуп в твоих руках](docs/screenshots/ru-laptop-bench.jpg)

**Руки твои.** Сервер-тян читает схему и называет по одной точке, а ты берёшь прибор, меряешь и паяешь. Иногда она уверенно ошибается. Эти ошибки тоже настоящие: их сделал настоящий ИИ-агент в настоящей мастерской. Послушаться её ничего не стоит.

**«Первый день».** Ни разу не держал щуп? Начни с трёх коротких уроков: два на платах ноутбуков и один про сборку ПК. Мигает всегда что-то одно, а ответ появляется там, куда нажал. Поломки в уроках выдуманы, приёмы настоящие.

**Для начала семь ремонтов:** четыре мёртвых ноутбука, из которых три здоровы, плата после отвёртки, девятнадцать вольт, которые превращаются в три, клавиатура, где жмёшь R, а выходит G, ноутбук, который нельзя включать, экран, который видно только с фонариком, и босс: четыре часа с гнездом Type-C. Один из ремонтов и в жизни ещё не закончен, и игра говорит об этом прямо.

**Оборот наряда.** Клиент уходит, и наряд переворачивается: слева твой ход, справа как было на самом деле, ниже то, чего так и не записали, и ссылка на настоящую запись.

![Карточка в конце заказа: твой ход и как было на самом деле](docs/screenshots/ru-not-made-up.jpg)

**«Рентген».** Прежде чем брать ноутбук с рук, его можно просветить: усталая батарея, залипшая клавиша, метка чужой фирмы. Просветить можно и ноутбук Сервер-тян, с той пылью и пастой, что у него сейчас в игре. Это игровая версия [Laptop X-ray Test](https://github.com/Rom1ko315/laptop-xray-test#ru), настоящей программы на флешке; та, что в игре, твой компьютер не читает.

**Сразу к ремонту.** Ссылка открывает сам заказ: [зашло девятнадцать, дошло три](https://rom1ko315.github.io/zhelezo-os/#fix=vhod) · [босс с Type-C](https://rom1ko315.github.io/zhelezo-os/#fix=typec).

**Ещё:** зимой вместо грозы приходит метель, а Ося прячется от непогоды под зонтик, в коробку из-под монитора или в сугроб. На невысоком экране весь стол сам становится мельче, чтобы окна программ помещались; размер можно выбрать и вручную в Панели управления.

## Что нового в 2.2

**Личный ноутбук Сервер-тян для экспериментов.** Розовый, весь в наклейках, а на его экране идут две игры: **PROGAR**, стрелялка от первого лица внутри сгоревшей платы, и **WIRE**, змейка из провода.

![PROGAR на экране ноутбука Сервер-тян](docs/screenshots/ru-laptop.jpg)

**Игры настоящие.** Они написаны для микросхемы, которая в обычном ноутбуке читает клавиатуру, и работали прямо в ней. В ЖелезоOS лежат те же самые 17 638 байт машинного кода, а процессор микросхемы эмулируется на JavaScript, команда за командой. Картинку она не рисует, а описывает, по 296 байт на кадр. Рисует браузер, как на ноутбуке это делал главный процессор. В меню есть тест скорости (`D`): он сравнит настоящую микросхему с твоим браузером, который ею притворяется.

**Откуда эти игры:** [**PROGAR**](https://github.com/Rom1ko315/ite-ec-emulator/blob/main/progar/README.md#ru) и [**WIRE** в составе Micro Claude OS](https://github.com/Rom1ko315/ite-ec-emulator/blob/main/demo/README.md#ru) живут в репозитории [ite-ec-emulator](https://github.com/Rom1ko315/ite-ec-emulator) того же автора. Есть и [видео: PROGAR на настоящем ноутбуке](https://www.youtube.com/watch?v=xEATdScgVQU).

**Разобрать на части.** Ноутбук крутится как угодно, клавиши нажимаются мышью, на него можно посмотреть в тепловизор. А кнопка «Разлёт» раздвинет его прямо во время игры, и станет видно, как кадры бегут от маленькой микросхемы к экрану.

![Ноутбук в разлёте: кадры летят от контроллера клавиатуры к экрану](docs/screenshots/ru-laptop-exploded.jpg)

**Он ломается, а ты чинишь.** Пыль оседает, термопаста сохнет, кот Барсик линяет прямо в вентилятор. Забитый ноутбук по-настоящему греется, и игры встают на паузу. Иногда отходит шлейф экрана, память или разъём питания, а иногда под клавишей оказывается печенье. Сними нижнюю крышку, найди виновника, выдуй пыль, смени пасту и собери всё обратно.

![Крышка снята: пыль, кошачья шерсть и баллончик со сжатым воздухом](docs/screenshots/ru-laptop-repair.jpg)

Без WebGL 2 ноутбук показывает плоский экран с теми же играми и тем же ремонтом. Из терминала: `apt install micro-claude-os`, потом `progar` или `wire`.

## Что нового в 2.1

Терминал из игрушки вырос в место, где можно по-настоящему что-то сделать, а мир, переехавший на другое устройство, больше не живёт двойной жизнью.

**Терминал с рабочим `apt`.** Файлы, которые переживают перезагрузку, конвейеры, переменные, скрипты, `sudo` и `su` как в Линуксе и каталог из 47 программ: поставил — команда появилась, удалил — пропала. [Подробнее](#системные-программы)

![Терминал nyash: радужная надпись, конвейер в файл, говорящий кот и Python](docs/screenshots/ru-terminal.jpg)

Среди программ есть `vim`, `htop`, маленький `python3` и двухпанельный `mc`:

![Midnight Commander в терминале ЖелезоOS](docs/screenshots/ru-mc.jpg)

**Настоящий git.** `git clone владелец/имя` загружает открытый репозиторий с GitHub прямо в терминал. Правь, делай коммиты и уноси их домой файлом, который понимает обычный git. [Как это устроено](#системные-программы)

![Репозиторий с GitHub в терминале: правка, коммит и bundle](docs/screenshots/ru-git.jpg)

**ЖелезоOS внутри ЖелезоOS.** `docker run железо` запускает контейнер с той же самой системой. Да, терминал там тоже есть.

![Контейнер с ЖелезоOS поверх рабочего стола ЖелезоOS](docs/screenshots/ru-container.jpg)

**Мир переезжает.** Унёс прогресс на телефон? Кнопка «Я переезжаю» усыпляет мир на компьютере: ничего не стирается, но разойтись двум мирам уже не дадут. [Подробнее](#дискета-со-всем-твоим-миром)

![Спящий мир: записка от Сервер-тян и две кнопки](docs/screenshots/ru-world-away.jpg)

## Что нового в 2.0

У «Волшебного дыма» есть своя витрина: **🎁 «Новинки»**, восемнадцать плиток и ряд кнопок поменьше под ними. У каждой плитки живая картинка и одна кнопка, которая сразу показывает чудо; всё, что она включает, отсюда же и выключается. Вернувшемуся гостю витрина открывается сама, один раз.

Идеи предложила модель Gemini Neon, отбирал владелец. Код, тексты и ревью — Claude Opus 5.6 и Sonnet 5.6, Claude Fable 5.2 прошёл по сайту глазами гостя и помог придумать лавку и Калькулятор-тян, независимые проверки — Codex и Gemini Neon.

**Ося, сама ОС.** Маленькая 2D-фигурка: вихор в виде курсора, щель дисковода на худи, хвост-шнур с вилкой. Сидит на окнах, вцепляется, когда тянешься к крестику, придерживает свёрнутое окно, чтобы не убежало, и отвечает на пинки, грозу и дискеты. Гардероб у неё общий с Сервер-тян, а зимнее она надевает по календарю и погоде за окном дата-центра. Нарисована кодом: около 36 КБ в сжатом виде и ещё 5 КБ в непогоду, без картинок, в скрытой вкладке не делает ничего. Выключается в Панели управления. Идея фигурки, живущей на краю окна, — из [AngelOS-Dotfiles](https://github.com/MixaDoDs/AngelOS-Dotfiles) (MIT); код и рисунки не брались.

**С этих трёх стоит начать**

**Монитор на столе.** Вся ЖелезоOS уезжает в бежевый кинескоп 2001 года: крутилки яркости, контраста, «подушки», трапеции, поворота и размера, кнопка DEGAUSS, кружка, лампа и бумажка с паролем.

![ЖелезоOS внутри бежевого монитора на столе](docs/screenshots/ru-monitor.jpg)

**3D-стенд с тепловизором.** Системник, который можно покрутить, вскрыть и потрогать по деталям. Тепловизор показывает, где греется и куда идёт воздух, а тяжёлая видеокарта провисает, пока не подставишь подпорку. Стенд открывается прямо в Верстаке: там можно осмотреть свою сборку или одной кнопкой забрать пример к себе на стол.

![3D-стенд в режиме тепловизора](docs/screenshots/ru-3d-bench.jpg)

**Осциллограф.** Лабораторный прибор с зелёным люминофором, который рисует настоящий стереозвук: левый канал водит луч по X, правый по Y. Лицо Сервер-тян — это два звука, и она моргает. Есть ещё генератор, вид того, что играет ЧипАмп, и стол с больными платами под щуп.

![Лицо Сервер-тян, нарисованное звуком на осциллографе](docs/screenshots/ru-scope.jpg)

**Верстак теперь в 3D, и при нём лавка**

- **Ремонты и сборка ПК в объёме.** Детали влетают в настоящий корпус, кабели подключаются щелчком, а если сборка не запустилась, камера наезжает на виновника. [Подробнее](#верстак-ремонтника)
- **Своя лавка.** Собирай компьютеры на продажу, торгуйся со знакомыми с форума, разбирайся с гарантией. [Подробнее](#своя-лавка)
- **Калькулятор-тян.** Антикалькулятор с характером цундере. Попроси её сложить цену сборки и посмотри, что будет.

![Готовая сборка на 3D-столе и Калькулятор-тян, которая отказывается складывать её цену](docs/screenshots/ru-pc-build.jpg)

![Калькулятор-тян: семь на восемь, не скажу](docs/screenshots/ru-calculator-tan.jpg)

**Похулиганить за столом**

- **Пнуть корпус.** Значки падают, их можно хватать и швырять. «Навести порядок» вернёт на место.
- **Магнит от винчестера.** Таскает значки и красит кинескоп радужными пятнами. Отмывается кнопкой DEGAUSS.
- **Гроза на стекле.** Капли ползут поверх окон, сверкает молния, гром гремит в колонках.
- **СКАЧАТЬ_128ГБ_ОЗУ.exe.** Добрый ретро-вирус: жучки грызут углы окон, экран плывёт воском, пока не придёт Доктор Болт. Ничего не скачивает и файлы не трогает, Esc прекращает всё сразу, а предлагаться сам он умеет перестать.
- **Машина времени.** Вся система переодевается в 1986, 1995, 2007 или 2099 год и возвращается обратно.

![1995 год с открытой Железо-Аськой](docs/screenshots/ru-1995-icq.jpg)

**Сделать самому и отдать другу**

- **ЧипАмп Студия.** Пошаговый редактор чиптюна с кнопкой «Сочини за меня», полка кассет и оркестр дисководов, который играет мелодию шаговыми двигателями.
- **Свой картридж.** Нарисуй уровни для «Пылесоса» или «Бега по плате» либо напиши целую игру на ЖелезоБейсике. Готовое встаёт на полку ПиксельБокса-8 и уходит другу ссылкой или дискетой.
- **Народ.** Бесплатная домашняя страничка, какие делали в 2003-м: шесть шаблонов, звёзды, огонь, счётчик, музыка. Отправляется ссылкой.
- **Дискета со всем твоим миром**, [ниже](#дискета-со-всем-твоим-миром).

![ЧипАмп Студия: ноты по клеткам и оркестр дисководов](docs/screenshots/ru-studio.jpg)

**Компания**

- **Железо-Аська.** Мессенджер 2005 года с людьми с форума, общая комната и викторина за шайбы. Все собеседники — скрипты, и программа об этом говорит.
- **Два окна рядом.** Две ЖелезоOS становятся двумя мониторами одного компьютера: файлы и окна программ уезжают через край, а две Сервер-тян спорят, кто из них настоящая.
- **Аукцион.** Лоты каждый час, ставки в шайбах, боты, жадные как люди, и коробка с разбора. Выигранное можно поставить на полку в комнате Сервер-тян.

![Аукцион.Железо: переходник под молотком](docs/screenshots/ru-auction.jpg)

**Посмотреть и разложить**

- **Лабиринт из материнских плат.** Заставка от первого лица со стенами из текстолита. Идёт сама, или рулишь ты.
- **demoscene.exe.** Демка на 90 секунд из восьми сцен: шейдеры и музыка, которая синтезируется на месте. Ни одной картинки. Есть мягкий режим без вспышек.
- **Дефрагментатор.** Карта твоих собственных сохранённых данных в виде цветных блоков: смотри, как они едут домой, собирай их руками как головоломку или читай то, что проступает в «удалённых секторах».

![Дефрагментатор раскладывает твои сохранённые данные](docs/screenshots/ru-defrag.jpg)

Ещё нового: настоящие файлы с компьютера можно бросить на рабочий стол (музыка играет в ЧипАмпе через «8 бит», фото становится пиксельным рисунком, текст — документом на столе, а Сервер-тян съест что угодно); Сервер-тян замечает выдернутую зарядку, пропавший интернет и долгую отлучку; появились звуки железа по желанию (головки диска, кулеры, матричный принтер); а мир можно перенести на телефон QR-кодом.

### Дискета со всем твоим миром

Браузер может всё забыть, а дискета нет: **«Дисковод А:» → «Сохранить мой прогресс»** записывает всю твою ЖелезоOS в одну картинку дискеты 3,5". Брось её обратно на рабочий стол или на экран включения — и мир вернётся.

![Дискета с прогрессом гостя](docs/screenshots/ru-floppy.jpg)

- **Два слоя.** Блок внутри PNG несёт всё, без потерь. Узор на этикетке несёт ядро прогресса и переживает пережатие картинки, как фото в мессенджере. В узоре коды Рида–Соломона.
- **Как проверяли.** Имитацией: JPEG, уменьшение, двойная пересылка, обрезанные поля, пятно посередине, поворот. И вживую: дискета прошла через Telegram со сжатием, а мир, начатый на компьютере, открылся на телефоне. Чтобы вернулось всё, вместе с личными текстами, отправляй файлом.
- **Личные тексты** (твои документы и заметки) в узор, QR-код и ссылку не попадают никогда. Только в файл, и это отключается галочкой. Кому достался файл, тот их прочтёт.
- **Вслепую ничего не затирается.** Перед загрузкой показывается карточка с двумя мирами, а если они разошлись — выбор «Объединить» или «Заменить». Прежний мир уходит в резерв, и «Вернуть как было» его возвращает.
- **Несколько устройств без облака.** Поиграл на компьютере, унёс мир на телефон дискетой, ссылкой или QR-кодом, принёс обратно. Если играли только на одном, ЖелезоOS просто продолжит. Если на обоих, карточка покажет, где играли позже, и посоветует более свежий мир, но какую кассу оставить, решаешь ты. Время берётся из ответа нашего же сайта, поэтому сбитые часы устройства не путают; без сети карточка честно скажет, что время неточное.
- **Переезд.** Копия на телефоне открылась, а на компьютере мир тоже остался? Кнопка «Я переезжаю» усыпляет его: ничего не стирается, но играть в нём нельзя, поэтому двух миров не вырастет. Вернулся или дискета потерялась — мир будится одной кнопкой.

## Как посмотреть

1. Открой [ЖелезоOS][demo] и нажми кнопку питания. Со звуком интереснее.
2. Лучше с компьютера. На телефоне тоже работает: окна открываются на весь экран, долгое нажатие заменяет правый клик.
3. Язык выбирается перемычкой JP1 под кнопкой питания: «Русский | English».
4. По дороге загляни в BIOS: нажми DEL на экране POST. Он рабочий, [подробнее](#включение-кнопка-питания-post-bios).
5. Дальше можно ничего не читать. Если хочется подсказок: `help` и `neofetch` в терминале, правый клик по рабочему столу, `readme.txt`, письма в ЖелезоПочте и форум в ЖелезоНавигаторе.

Весь прогресс лежит в `localStorage` твоего браузера. Стереть его можно в «Панели управления» кнопкой «Сбросить всё», а браузер может сделать это и сам, так что держи [дискету](#дискета-со-всем-твоим-миром).

## Витрина и живой сервер: что изменилось

Изначально идея была такой: Сервер-тян живёт на настоящем сервере и чувствует его. Нагрузили процессор — она потеет. Ночь по времени сервера — спит. Перезагрузили сервер — у неё кружится голова. Сытость была общей для всех гостей, поэтому кормили её всем миром, а в ленте событий было видно, кто и когда это сделал.

На GitHub Pages бэкенда нет: там раздаются только файлы. Поэтому витрина работает в **автономном режиме**: роль сервера играет модуль прямо в браузере гостя (`zhelezo-os/static/js/local.js`). Он хранит состояние Сервер-тян, ведёт счётчики и дневник, имитирует показатели сервера, погоду и других гостей. Ничего из этого никуда не отправляется. Сайт этого не скрывает: в трее написано «Автономный режим», показатели помечены словом «демо».

| Что | На живом сервере (ноябрь 2026) | В витрине на GitHub Pages |
|---|---|---|
| Показатели сервера: ЦП, память, сеть, температура | Настоящие, из `/proc` и `/sys`, каждые 2 секунды | Имитация в браузере: плавная кривая со всплесками, «Железячный Процессор 9000 (демо)» |
| Сытость и любовь Сервер-тян | Общие для всех гостей | Хранятся в браузере и убывают по настоящим часам: уйдёшь надолго — проголодается и заскучает |
| Другие гости | Настоящие люди | Имитируются: заходят, кормят и гладят её, у каждого своя страна. Их курсоры выключены, пока не включишь в Панели управления |
| Общие счётчики и общая цель гостей | Настоящие | Начинаются с выдуманных чисел, растут от твоих действий и от «гостей» |
| Гостевая книга, зал славы, галерея ЖелезоПейнта | Общие | Твои записи, рекорды и рисунки хранятся в браузере. Рядом с ними — записи, рисунки и рекорды «гостей»: их собирает генератор, у каждого посетителя набор свой и понемногу пополняется |
| Опросы на форуме | Общие голоса | Твой голос записан «карандашом» поверх голосов форумчан |
| Погода «за окном дата-центра» | Настоящая, из Open-Meteo | Имитируется: правдоподобная для Хельсинки и одинаковая у всех гостей в один день |
| Радар гостей и Дневник Сервер-тян | По настоящим данным | По данным имитации с пометкой «демо»; в дневник попадает и то, что сделал ты |
| Письма «пока тебя не было» и о голоде | Приходят | Приходят |
| Письмо о перезагрузке сервера | Приходит | Не приходит: перезагружать нечего |
| Интернет-радио в ЧипАмпе | 20 станций: SomaFM и Radio Paradise | 9 каналов Radio Paradise. SomaFM отклоняет запросы со страниц на github.io и просит сторонние сайты не встраивать её потоки, поэтому её станций в витрине нет |
| Квесты, Верстак, игры, терминал, сайты, достижения, шайбы | В браузере гостя | Без изменений |

Всё добавленное в 2.0 работает в браузере и бэкенда не требует. Бэкенд остался в репозитории (`zhelezo-os/server/app.py`). Сайт сам определяет, есть ли он рядом: запусти его у себя, и ЖелезоOS перейдёт в живой режим. См. [Запуск у себя](#запуск-у-себя).

## Экскурсия

### Включение: кнопка питания, POST, BIOS

**BIOS рабочий, в него можно зайти.** Нажми кнопку питания и, пока на экране идёт POST, нажми **DEL** (подойдёт и F2, а на телефоне — кнопка «[DEL] BIOS Setup»). Изменённые настройки сохраняются и вступают в силу после F10.

![Экран POST ждёт нажатия DEL](docs/screenshots/ru-post.jpg)

![BIOS Setup, вкладка «Разгон»](docs/screenshots/ru-bios.jpg)

- **Экран включения.** Большая кнопка питания и перемычка выбора языка.
- **POST.** Экран «ЖелезоBIOS v6.26, Sakura Megatrends, Inc.»: плата «Железячница-сама», модель процессора, число ядер, бегущий счётчик памяти, диски, температура. На живом сервере это были данные настоящей машины. В списке накопителей есть строка «SATA-1: Лишний болтик … НЕ ОПРЕДЕЛЁН», а среди USB-устройств — «3 кабеля непонятного назначения».
- **BIOS Setup.** Управление как в настоящем: стрелки, Enter, F10, Esc; мышь тоже работает. RGB, ЭЛТ-эффект, звук и быстрая загрузка переключаются по-настоящему, остальное приятно покрутить. Четыре вкладки:
  - «Главная»: часы, процессор, память, владелец и строка «Лишних болтиков: 1».
  - «Разгон»: частота памяти 2133 / 3200 / 9000 МГц, турбо-режим («Очень вкл» ничем не отличается от «Вкл»), RGB-подсветка, ЭЛТ-монитор. Выбор 9000 МГц честно проверяется на следующем POST. Прошивка Rev 2.0 из одного квеста добавляет напряжение ЦП и квантовый разгон.
  - «Загрузка»: быстрая загрузка (пропускает POST, а с ним и вход в BIOS; выключается в Панели управления), звук, порядок загрузки («3. Сеть (кабель на полу)»).
  - «Выход»: сохранить, выйти без сохранения, настройки по умолчанию и «оптимальные» настройки, которые ничего не меняют.
- **Загрузчик** с подсказками вроде «Уговариваю вентиляторы…» и «Считаю лишние болтики…».
- **Синий экран.** Если уронить систему, появится «:(», бегущий процент, QR-код из случайных клеток и один из шести кодов остановки, например `KABEL_NA_POLU` или `TERMOPASTA_NOT_FOUND`.
- **Выключение и перезагрузка** работают из «Пуска» и из терминала.

### Рабочий стол

- **Окна** перетаскиваются, меняют размер, сворачиваются и разворачиваются; двойной клик по заголовку разворачивает окно.
- **Панель задач** с кнопками окон и **трей**: индикатор связи с сервером, число гостей онлайн, загрузка ЦП сервера, звук, часы.
- **Меню «Пуск»** с ником гостя и аптаймом Сервер-тян, программами на пяти полках («Сервер-тян и почта», «Игры», «Мастерская и приборы», «Творчество», «Система»), перезагрузкой и выключением. У новых программ, пока их не открывали, метка «новое», на столе тоже. По меню можно ходить стрелками.
- **Правый клик по столу:** «Обновить» (значки по очереди вздрагивают), «Создать документ», «Создать папку», «Следующие обои», терминал, Диспетчер задач, свойства экрана, «Принести файл с компьютера» и «🎁 Новинки».
- **Свои файлы.** Документы открываются в Блокноте, переименовываются по F2 и удаляются. Лишний файл можно скормить Сервер-тян, перетащив к ней: подробнее ниже, в разделе [«Сервер-тян»](#сервер-тян). До 24 файлов, всё хранится в браузере.
- **Заставки** включаются после 10 минут бездействия, за 15 секунд до них показывается отсчёт: «Летающие болтики», «Трубы из синей изоленты», «Лабиринт из материнских плат» и «Плазменный тоннель», который танцует под ЧипАмп. По умолчанию выбирается случайная.
- **Оформление:** 5 обоев и ещё 5, которые нужно заслужить или купить; светлая, ночная и системная темы; ЭЛТ-эффект; RGB-режим («+30% FPS»); лепестки сакуры.
- **Звук** целиком синтезируется: 17 эффектов от щелчка окна до мелодии запуска. Звуки железа (винчестер, кулеры, писк дросселей) выключены, пока не включишь.
- **Курсоры других гостей** с флагом страны и ником. На живом сервере это были настоящие люди. В витрине их изображают имитируемые гости, поэтому по умолчанию курсоры выключены: включаются в Панели управления, переключатель помечен словом «симуляция».

### Сервер-тян

Синеволосая девочка в наушниках, нарисованная кодом (SVG). Её окно состоит из комнаты и панели показателей.

- **Девять настроений** по данным сервера: только что перезагрузили, перегрелась (от 78 °C), перегружена (ЦП от 80%), голодная, спит (ночью по времени сервера), счастлива, рада компании (от пяти гостей), скучает, всё в порядке. В каждом своё лицо и свои реплики, часть реплик подставляет настоящие цифры.
- **Пять шкал:** сытость, любовь, энергия (свободный ЦП), ясность ума (свободная память), порядок в комнате (свободный диск).
- **Кнопки:** «Покормить», «Погладить» (можно просто кликнуть по ней) и «Разбудить», если она спит. У каждой есть ограничение частоты.
- **Кормление файлами.** Всё, что создано на рабочем столе, тоже еда. Нажми правой кнопкой на столе, выбери «Создать документ» или «Создать папку», а потом перетащи файл к ней в комнату или на её значок 🌸 (тогда её окно откроется само). Пока файл несут, она следит за ним и открывает рот, а съев, делится впечатлениями: у пустого документа, длинного текста, папки и файла со словом «пароль» реплики разные, а короткую заметку она цитирует. То же делает пункт «Скормить Сервер-тян» в меню файла: так удобнее с телефона и с клавиатуры. Файл считается обычным кормлением, пауза между кормлениями та же: принесённый слишком рано улетит обратно на стол.
- **Комната:** окно с небом по времени суток и погодой, серверная стойка с огоньками, которые мигают тем быстрее, чем выше нагрузка, график ЦП за три минуты.
- **Лента событий:** кто покормил, погладил, разбудил, уронил систему, написал в гостевую, поставил рекорд или повесил рисунок.
- **Гардероб из 14 вещей.** Кошачьи ушки, бант и очки открывались общими счётчиками гостей. Корона — за 30 дней аптайма без перезагрузки. Шарф и тёмные очки зависят от погоды. Колпак Деда Мороза появляется по календарю. Три вещи продаются на радиорынке, ещё две дают за квест и за сезонный заказ.
- **Общая цель гостей:** лестница по общему числу кормлений. 250 — миска рамена, 1 000 — поварской колпак, 3 000 — флажки под потолком, 10 000 — золотые наушники. Видно ближайшую отметку и личный вклад.

### Системные программы

| Программа | Что делает |
|---|---|
| **Мой компьютер** | Живые графики ЦП, памяти и сети за три минуты, температура, load average, диск, аптайм; таблица характеристик сервера; общие счётчики посетителей |
| **Терминал nyash** | Своя оболочка: файлы, конвейеры, `sudo` и рабочий `apt` с 48 программами |
| **Диспетчер задач** | Процессы и быстродействие. Окна ЖелезоOS и `сервер-тян.exe` настоящие, остальное честно выдумано |
| **Панель управления** | Обои, тема, эффекты, курсоры гостей, сброс прогресса. Разделы сворачиваются, у каждого в двух словах видно состояние: монитор на столе, инструменты хулигана, чувства Сервер-тян, погода, звуки, заставка, перенос мира, эпоха |
| **Блокнот** | `readme.txt`, заметки и свои документы с рабочего стола. Правки сохраняются в браузере |
| **Корзина** | Шесть файлов с историей. Очистить её не получится |
| **Достижения** | Список с подсказками и вход в Паспорт железячника |
| **Новинки** | Восемнадцать новинок 2.0, у каждой кнопка |
| **Дисковод А:, Перенести мир** | Дискеты с вещами и прогрессом, QR-код, ссылка, загрузка и возврат |
| **Дефрагментатор, Машина времени** | См. [Что нового](#что-нового-в-20) |
| **О ЖелезоOS, Приветствие** | Версия, режим связи, благодарности |

**Терминал** понимает больше ста команд, и почти все делают то, что обещают. Полный список — `help`, подробности — `help <команда>`, дальше помогает Tab. Справка честно предупреждает, что это не весь список.

- **Файлы настоящие.** `touch`, `mkdir`, `cp`, `mv`, `rm`, `nano`, `find`, `tree`, `diff`: всё, что ты создал, переживает перезагрузку. Папка `~/Рабочий стол` — это документы с рабочего стола.
- **Конвейеры, файлы и переменные:** `ls | sort | head -n 3 > список.txt`, `&&`, `||`, `*`, `$ПЕРЕМЕННАЯ`, `alias`, скрипты и `~/.nyashrc`. Есть `grep`, `sed`, `sort`, `uniq`, `wc`, `cut`, `tr`, `xargs`, `tee`, `base64` и другие.
- **`apt` работает.** В каталоге 48 программ: `apt list`, `apt search`, `apt install`, `apt remove`. Поставил пакет — появилась команда, удалил — пропала. Есть зависимости, конфликты, `autoremove` и чужой склад. Пакеты скачиваются понарошку, внутри ЖелезоOS.
  - Поработать: `vim`, `git`, `python3` (маленький, но считает по-настоящему), `basic`, `bc`, `jq`, `psql`, `mc`, `htop`, `ncdu`.
  - Сеть внутри ЖелезоOS: `curl`, `lynx`, `nginx` со своим сайтом в `~/www`, `nmap`, `qrencode`, `mpv`, `cava`.
  - Поиграть и полюбоваться: `bastet`, `nsnake`, `2048`, `hangman`, `cowsay`, `figlet`, `lolcat`, `sl`, `cmatrix`, `asciiquarium`, `cbonsai`.
  - `docker run железо` запускает ЖелезоOS внутри ЖелезоOS.
- **Свой репозиторий с GitHub.** `git clone владелец/имя` загружает открытый репозиторий в терминал. Правь файлы в `nano` или `vim`, делай коммиты: они настоящие, с настоящими отпечатками. `git bundle` отдаёт их файлом, и обычный git на компьютере принимает его командой `git pull файл.bundle ветка`. Отправить прямо с сайта нельзя: для этого понадобился бы токен, а в браузере ему не место. Закрытые и очень большие репозитории не открываются.
- **Права как в Линуксе.** `sudo`, `su`, `su -`, `exit`, `passwd`. Команды root меняют саму систему: `systemctl stop лепестки` убирает лепестки, `journalctl -f` показывает живой журнал, `hostnamectl` переименовывает компьютер, `mount` подключает дискету. Список: `help root`.
- `neofetch` рисует сакуру из символов и характеристики системы, `top`, `free` и `df` показывают данные сервера с выдуманными строчками. `ping` на живом сервере мерил настоящую задержку.
- `feed` и `pet` делают то же, что кнопки в окне Сервер-тян. `open <программа>` открывает любую программу, `ps` и `kill` работают с настоящими окнами.
- `hack` взламывает холодильник, `matrix` запускает дождь из символов, `beep` играет мелодии, `timer 5m чай` напоминает про чай, `nyasay` говорит голосом кота.
- `rm -rf /` без прав получает отказ.

Терминал — игра. Ни одна команда не исполняется на сервере: на живом сайте из него уходили только пинг и кормление. В настоящий интернет ходит одна команда, `git` при загрузке с GitHub, и сначала спрашивает разрешения.

**Диспетчер задач** открывается из «Пуска», правым кликом по панели задач или по Ctrl+Shift+Esc. Задачу можно снять: окно закроется, `chrome.exe` освободит 64 ГБ и тут же займёт 65, а `explorer.exe` на несколько секунд унесёт с собой значки рабочего стола. На вкладке «Быстродействие» — настоящий FPS твоего браузера и ЦП сервера.

### Программы про твой компьютер

Первые три программы нагружают компьютер гостя, а не сервер, и никуда не отправляют результаты. [3D-стенд и осциллограф](#что-нового-в-20) появились в 2.0.

- **ЖелезоИнфо** (в духе AIDA64). 12 разделов: сводка, процессор, видеокарта (WebGL и WebGPU), память и хранилище, дисплей с честным замером герцовки, система и браузер, мультимедиа (кодеки и аппаратное декодирование 4K), сеть, батарея, устройства ввода, сервер сайта и тесты. Тестов девять: чтение, запись и копирование памяти, задержка памяти, «ферзи», целочисленный и вещественный тесты на одном потоке и на всех. Отчёт копируется в буфер обмена.
- **ЖелезоСтресс** (в духе OCCT). Стресс-тест в Web Workers: целочисленная нагрузка, умножение матриц, память или смесь. Число потоков и длительность (от минуты до «без ограничения») выбираются. Каждый проход сверяется с эталоном, расхождение считается ошибкой. Есть график скорости, скорость по потокам, отзывчивость страницы и детектор троттлинга.
- **Пушистый бублик** (в духе FurMark). Стресс-тест видеокарты на WebGL2: тор с мехом из 24–192 слоёв, глазурь с посыпкой, ветер. Четыре уровня нагрузки, разрешение до 4K, тест на 60 секунд со счётом в «бубликах», режим «Прожарка» без ограничения по времени, график FPS.

### Музыка и рисование

![ЧипАмп и ПиксельБокс-8](docs/screenshots/ru-pixelbox-chipamp.jpg)

- **ЧипАмп.** Девять оригинальных чиптюн-треков («Вентиляторы на рассвете», «BIOS-блюз», «Колыбельная для Сервер-тян», «Синий экран (lo-fi)» и другие) и десятая строка с замком. Музыка не записана, а играется на лету: секвенсор с тремя каналами (прямоугольная волна, треугольный бас, шумовые барабаны). Спектр из светодиодных столбиков, бегущая строка, громкость. Ещё девять каналов интернет-радио Radio Paradise и **Claude FM**, лоу-фай эфир Anthropic на YouTube. На него можно бросить свои аудиофайлы: они играют через «8 бит», «радиоприёмник» или как есть и живут только в памяти.
- **ЧипАмп Студия.** Редактор своего чиптюна: мелодия, бас и барабаны по клеткам, «Сочини за меня», полка кассет, обмен ссылкой или дискетой. «Оркестр дисководов» отдаёт игру четырём дисководам, спикеру и винчестеру.
- **Осциллограф.** Показывает звук ЧипАмпа, двухканального генератора или фигур, в том числе нарисованной тобой.
- **ЖелезоПейнт.** Пиксель-арт 32×32 в палитре из 16 цветов: карандаш, ластик, заливка, пипетка, сетка, отмена на 40 шагов. Черновик сохраняется сам. В галерее гостей можно взять чужой рисунок и продолжить его как копию.

### Игры

**ПиксельБокс-8** — приставка с экраном 192×160, палитрой из 18 цветов и спрайтами, записанными строками прямо в коде. Управление с клавиатуры или экранным геймпадом. У каждого картриджа своя музыка, личный рекорд и зал славы.

| Картридж | Жанр | Суть |
|---|---|---|
| **Бег по плате** | Раннер | Сервер-тян бежит по материнской плате: перепрыгивает конденсаторы, пригибается под искрами, собирает болтики |
| **Кабель** | Змейка | USB-кабель растёт, втыкаясь в порты, и не должен запутаться |
| **Файрвол** | Вертикальный шутер | Пакеты, боты и босс «Ботнет»; усиления оружия и щит |
| **Пылесос** | Арканоид | Шарик и щётка вычищают пыль из радиатора; четыре уровня по кругу |
| **Конвейер** | Сортировка на реакцию | Контролёр ОТК пропускает годные детали и сбрасывает брак: вздутые, горелые, треснувшие, мёртвые |

**Конденсаторы** — сапёр, где вместо мин вздутые конденсаторы. Три уровня: 9×9 и 10 штук, 12×12 и 24, 16×12 и 40. Первый клик всегда безопасен, есть флажки и долгое нажатие для телефона, рекорд по времени.

**Свои картриджи** делаются в Прошивальщике: редактор уровней «Пылесоса» и «Бега по плате» с ботом-испытателем и ЖелезоБейсик с готовыми примерами. Ссылка и дискета бесплатны. Одна своя игра стоит на полке даром, а пустой картридж от Палыча открывает остальные места.

**Дефрагментатор** заодно головоломка из блоков, а в комнате Железо-Аськи идёт викторина.

**Термопаста** — симулятор нанесения пасты на процессор. Выдавливаешь каплю или «змейку», прижимаешь кулер и получаешь оценку: покрытие крышки, сколько вытекло за край и температура под нагрузкой. Слишком щедрым достаётся вердикт «бутерброд».

### Почта, дневник, радар и остальное

- **ЖелезоПочта.** Почтовый клиент с папками «Входящие» и «Спам». Письма никто не отправляет: они сочиняются в браузере по тому, что гость сделал. Пишет Сервер-тян, Железячница-сама, поддержка Sakura Megatrends, служба поимки ТехноКотов, домовые из системника, планки памяти и форумный робот. Есть письма о новых версиях, ответы на достижения («Ты меня уронил!!»), письма квестов и спам из 2005 года: «СКАЧАЙ оперативную память БЕСПЛАТНО» и наследство в 4 000 000 болтиков. В письмах бывают кнопки: покормить, открыть программу, сменить обои. Исходящая почта сломана: голубь ушёл за кофе.
- **Дневник Сервер-тян.** Сервер копил только суточные числа: пик нагрузки, кормления, визиты, страны гостей, перезагрузки, погоду. Текст записи сочиняет браузер, причём одинаково для всех: генератор засеян датой. У каждого дня есть настроение («день гостей», «жаркий день», «скучный день») и график за две недели.
- **Радар гостей.** Точечная карта мира 144×58 клеток с линией дня и ночи, которая считается по положению солнца. Видно, из каких стран сейчас гости, расстояние до сервера и время, за которое свет прошёл бы его по оптоволокну. Точность — только страна.
- **Гостевая книга** в стиле 2005 года: счётчик посетителей, «сайт в разработке», записи до 300 символов без ссылок.
- **Оракул драйверов.** Магический шар отвечает на главный вопрос: обновлять ли драйвер видеокарты прямо сейчас.
- **Калькулятор-тян.** Антикалькулятор с характером цундере. Самый дешёвый процессор из каталога, ей надоело слышать «на калькуляторе не взлетит», поэтому четыре раза из пяти вместо ответа услышишь, что она о тебе думает. Но если уж посчитала, то точно: 0,1 + 0,2 у неё ровно 0,3. Её можно уговорить добрыми словами, а ещё говорят, что бывает и доброй сама.
- **Паспорт железячника.** Документ, который рисуется на canvas и скачивается в PNG: фото из пикселей (своё для каждого ника), звание мастера, статус на форуме, отметки о закрытых делах, машиночитаемая зона и подпись.

### Верстак ремонтника

Сервисный центр «У Железячницы». На полке ПК поломки выдуманы, приёмы настоящие, а на полке ноутбуков [и поломки настоящие](#что-нового-в-23). За каждым заказом стоит сцена, в которой работаешь руками, а не выбираешь ответ из списка. Шесть заказов с доски и стол для сборки ПК нарисованы в объёме: стенд вращается мышью, одна кнопка возвращает плоский вид. На телефоне верстак плоский.

![Верстак ремонтника](docs/screenshots/ru-repair-bench.jpg)

**Доска заказов.** Шесть ремонтов, сложные открываются по мере закрытия простых.

| Заказ | Ранг | Что делаешь руками |
|---|---|---|
| «Вообще не включается» | E | Осматриваешь заднюю стенку системника: тумблер блока питания, кабель монитора |
| «Ревёт как Боинг на взлёте» | D | Снимаешь кулер и смотришь на его подошву |
| «Чистил сокет зубной щёткой» | B | Лупа, пинцет и игла: ножки сокета выправляются по маятнику, права на ошибку ограничены |
| «Свистит и вздулось» | A | Мультиметр, паяльник и синяя изолента: конденсаторы прозваниваются, выпаиваются и ставятся с правильной полярностью |
| «Кирпич после грозы» | S | Прошивка микросхемы BIOS программатором CH341A с прищепкой; кнопку записи нужно держать и не дышать |
| «Квадратики после майнера» | S | Замер напряжений, тест памяти, флюс и паяльный фен: чип нужно удержать в температурном коридоре |

За ошибки заказ не отбирают, но бывает больно: перевёрнутый конденсатор хлопает, прищепка наоборот пускает дым, перегретый текстолит идёт пузырями. У большинства заказов есть «Справочник мастера» с настоящей теорией.

**Звание мастера** растёт с каждым закрытым ремонтом: Стажёр с отвёрткой → Друг розетки → Укротитель наклеек → Ювелир сокета → Заклинатель бочонков → Повелитель флюса → Божество паяльника.

**Вторая смена.** Пять ночных заказов от форумчан открываются после двух ремонтов. Вместо звания заполняется табель.

| Заказ | Ранг | Что делаешь |
|---|---|---|
| «Чай с сахаром, две ложки» | C | Разбираешь залитую клавиатуру, отмываешь и проверяешь печать панграммой |
| «Две по 16, видит 16» | D | Слоты памяти, защёлки, контакты и двухканальный режим |
| «Шесть вентиляторов, все на выдув» | D | Проверяешь поток салфеткой и разворачиваешь вентиляторы |
| «Щелчок, запах и тишина» | B | Ищешь, что замыкает плату на корпус |
| «Просверлил под стяжку» | A | Диагностика просверленной видеокарты и заключение для клиента |

**Полка «Ноутбуки».** Переключатель над доской заказов ведёт к ноутбукам. Там семь ремонтов из тетради настоящей мастерской и четыре ноутбука на «Рентген»; сложные открываются по ходу дела.

| Заказ | Ранг | Что запомнится |
|---|---|---|
| «Четыре штуки, и все молчат» | E | Самый большой блок ещё не подходящий |
| «Прошлись отвёрткой» | D | Найти то, чего уже нет |
| «Зашло девятнадцать, дошло три» | C | Лучшая таблица — живая плата рядом |
| «Жму R — выходит G» | C | Сначала предсказать, потом нажать |
| «Не включай, он мокрый!» | C | Победа — это не включить |
| «С фонариком видно» | A | Идеальная на вид деталь бывает мёртвой |
| «Включается на три секунды» | S | Микросхемы-двойники, врущая платка и четыре положения вилки |

Правила безопасности встроены в сам Верстак: он не даст мерить омы под напряжением, включить мокрую плату или подать лабораторный блок туда, куда нельзя. И всё же одна плата и один замер — не норма, а игра — не инструкция к твоему ноутбуку.

**Заказ дня.** Каждый день на стенде системник с одной из 12 поломок, одинаковой у всех гостей. Чинить не нужно: надо назвать виновную деталь. Инструменты диагностики: включить, послушать писк спикера, посмотреть POST-карту и огоньки платы, осмотреть и понюхать, замкнуть блок питания скрепкой, подставить заведомо исправную деталь. Чем меньше проверок, тем выше гонорар; за дни подряд идёт надбавка.

**Сборка под заказ.** Шесть клиентов от ранга E до S описывают задачу своими словами и приносят бюджет. Детали выбираются из прайса в 43 позиции: процессоры «Болтик», видеокарты «ПиксельФорс», блоки питания от честных до «нонейма на 400 Вт». Сборку нужно собрать, подключить кабели, включить и сдать. Проверяется совместимость: сокет, тип памяти, слот M.2, кабели, мощность блока питания, охлаждение, встроенная графика. Если сборка не подходит под задачу, клиент возвращает её и объясняет почему, а замечание записывается на бланк заказа.

| Клиент | Заказ | Ранг | Бюджет |
|---|---|---|---|
| Марина Сергеевна | «Компьютер внуку для учёбы» | E | 635 |
| Зинаида Петровна, «Болт и партнёры» | «Системник в бухгалтерию» | D | 300 |
| Горячий Парень | «Игровой, чтобы на ультрах» | C | 1 100 |
| Красноглазик | «Домашний сервер» | B | 670 |
| Пыльный Радиатор | «Для нейросетей. Честно» | A | 2 100 |
| Ламповый Резистор | «Как в 2008-м, но чтобы работало» | S | 450 |

**Свой стенд** — тот же сборочный стол без клиента и бюджета. Собранный компьютер можно включить. Тогда он либо покажет результат в «ЖелезоМарк», либо сломается одним из дюжины способов: от «три писка, памяти нет» до аварийного отключения на 101 °C.

### Своя лавка

Рядом с доской заказов можно собирать компьютеры на продажу. Детали покупаешь у Палыча за свои шайбы, включаешь сборку, смотришь её паспорт, назначаешь цену и ставишь на полку на три места. Покупатели приходят сами, после первых трёх — не чаще одного в день, и ждут сколько нужно.

- **Торг.** Стоять на цене, уступить или привести довод. Доводы только правдивые: блок с запасом, ничего не светится, диск шуршит. Что важно покупателю, он говорит первой же фразой.
- **Покупатели.** Семеро знакомых с форума, и не все честные: один разгоняет, другой подменяет детали, третий платит болтиками.
- **Гарантия.** Часть сборок возвращается. Открываешь корпус, ищешь улику и решаешь: чинить, вернуть деньги или отказать.
- **Отзывы** появляются на форуме и влияют на то, сколько готовы заплатить.

![Торг в лавке: Тихий Резистор спрашивает, какой внутри блок питания](docs/screenshots/ru-shop.jpg)

Плохая продажа может съесть заработок, но не шайбы, вложенные в детали. Покупатели выдуманы, из браузера ничего не уходит.

### Шайбы и радиорынок

За работу на Верстаке платят **шайбами**: за первый ремонт сполна (от 20 за ранг E до 120 за ранг S), за повторный — чаевые. За сборку платит клиент, а мастеру достаётся плата за работу и четверть сэкономленного.

Шайбы тратятся на **радиорынке**: павильон 5, место 42-Б, спросить Палыча. В продаже 12 вещей, каждая в одни руки.

| Товар | Цена | Зачем |
|---|---|---|
| Третья рука | 80 | Упрощает заказ с сокетом |
| Электроотвёртка «Жужа» | 100 | Крутит все винты разом |
| Фен с цифровым дисплеем | 140 | Температура чипа перестаёт гулять |
| Обои «Радиорынок», «Синяя изолента», «Термопаста» | 60, 60, 45 | Появляются в Панели управления |
| Чокер из синей изоленты, заколка-резистор 4,7 кОм, кепка «Радиорынок» | 70, 90, 150 | Наряды Сервер-тян |
| Пустой перепрошиваемый картридж | 50 | Больше мест на полке для своих игр |
| Воздух из корпуса Pentium 4 | 15 | Ничего не делает, греет душу |
| Наклейка «+30% FPS» | 25 | Клеится на часы и не отклеивается |

С Палычем можно торговаться раз в день на вещь. Исход зависит от дня, вещи и ника: чаще скидка, иногда наценка «до завтра». Настоящей синей изоленты и лишних болтиков в продаже нет и не будет.

### Железная паутина

ЖелезоНавигатор — браузер с адресной строкой, закладками, историей и звуком модема при первом соединении. Ходит только по «Железной паутине».

![Форум железячников в ЖелезоНавигаторе](docs/screenshots/ru-forum.jpg)

| Адрес | Что там |
|---|---|
| `железо://домой` | Стартовая страница: «Самые важные сайты интернета. Их ровно шесть. И ещё один, про который не говорят» |
| `https://технокоты.кот` | Неоновый сайт кибернетических котов |
| `https://железячница.блог` | Первый сайт Железячницы, музейный экспонат |
| `https://форум.железо` | Форум железячников образца 2006 года |
| `https://радиорынок.железо` | Магазин Палыча |
| `https://аукцион.железо` | Торги каждый час против ботов, выигранное и коробки с разбора |
| `https://народ.железо` | Бесплатные домашние странички: конструктор и страницы форумчан |
| `https://???.болт` | Секретный сайт. Вход только с болтиком |

**ТехноКоты** — отдельный маленький мир:

- загрузочный экран MeowOS 13.37 и дождь из символов «мяу» на фоне;
- каталог из шести моделей (Мурзик.exe, Барсик Pro Max, КотоТрон 3000 и другие), ни одну из которых нельзя положить в корзину;
- кот, которого можно гладить курсором до стопроцентного мурчания (мурчание тоже синтезируется);
- **Котоконструктор**: генератор котов с именем, прошивкой, характеристиками, способностями и слабостью, паспорт скачивается в PNG;
- **Мяу-переводчик** с человеческого на кошачий и обратно;
- **терминал MeowOS** со своими командами и взломом холодильника;
- лазерная указка, за которой гоняется кот; лапа, которая иногда высовывается снизу;
- мяукоины и 14 собственных достижений.

**Блог Железячницы-самы** — страница, с которой всё началось: она висела на этом месте до ЖелезоOS. Аватар, который отвечает на клики, шкалы («запас кофе: 12%», «вера в „само починится“: 77%») и диалог с техподдержкой про кабель на полу.

**Форум железячников** — пародия на форум середины двухтысячных: шапка в градиентах, сломанный с 2009 года поиск, бегущая строка с правилами, подписи под сообщениями, «Powered by phpBolt 2.0.6».

- **Разделы:** «Важное», «Ремонт и диагностика», «Барахолка», «Курилка», «Про нашу мастерскую», «Ноутбуки», «Опросы форума» и закрытый раздел «Для своих».
- **Персонажи:** 24 форумчанина со своим голосом. Усталый модератор Бывалый_Сенпай, Тихий_Резистор, который отвечает многоточием, Кабель_Менеджер с верой в синюю изоленту, Красноглазик, который спит, пока компилируется, Самоделкин_2006 с дрелью и другие.
- **Доска квестов** в закреплённой теме показывает прогресс гостя по всем делам.
- **«Закопался? Спроси форум».** Гость создаёт свою тему, выбрав, где застрял. Форумчане отвечают по нарастающей: сначала намёк, после «апа» яснее, потом почти прямо. Тему видит только сам гость.
- **Форум реагирует на гостя.** После каждого ремонта, сборки или квеста появляется тема, где клиенты и форумчане обсуждают мастера по нику. Непрочитанное помечено значком «НОВОЕ».
- **Статус на форуме** растёт с большими делами: Новичок на премодерации → Подаёт надежды → Свой человек → Старожил → Гуру раздела → Легенда форума. Со статуса «Свой человек» открывается закрытый раздел.
- **Опросы:** перепись лишних болтиков, синяя изолента против чёрной, с какой попытки завёлся первый компьютер и даёт ли RGB +30% FPS. На живом сервере голоса были общими для всех гостей.

Сайты общаются с ЖелезоOS: кнопки на форуме и рынке открывают программы, покупки сразу появляются в системе, события ТехноКотов долетают до рабочего стола.

### Квесты и достижения

Квестов четыре. Письма и программы только намекают на первый шаг, прямые подсказки есть только на форуме, и то не сразу.

| Квест | Сложность | Завязка | Награда |
|---|---|---|---|
| **Тайна лишнего болтика** | Для уверенных | После сборки остался болтик. Пять его частей спрятаны по всей системе | Обои, новые права в терминале, заколка для Сервер-тян, десятый трек и кое-что в BIOS |
| **Лапки на клавиатуре** | Для всех | От ТехноКотов сбежал Барсик Pro Max и наследил в четырёх местах | Кот Барсик, который сидит на заголовке активного окна |
| **Призрак старого BIOS** | Для красноглазых | Ядро жалуется на микросхему. Нужны три HEX-ключа и прошивка на Верстаке | Плата Rev 2.0, тема «Фосфор», новые опции BIOS |
| **Наследство принца** | Для доверчивых | Принц далёкого дата-центра пишет из папки «Спам» | Узнаешь, когда дойдёшь |

**Достижений 69.** Неполученные показаны как «???» с подсказкой. Есть три сезонных, которые не идут в общий счёт, и ультрасекретные: пока такое не открыто, его нет ни в списке, ни в счётчике.

<details>
<summary>Полный список достижений (названия выдают часть сюрпризов)</summary>

- **Основы:** Ну, погнали · Ковыряльщик BIOS · Слишком много МГц · Ночная сова · Выключил как положено · Исследователь · +30% FPS · Отошёл за кофе · Болтик не отдам · Синий — мой цвет
- **Сервер-тян:** Кормилец · Шеф-повар · Гладь полностью · Будильник
- **Терминал и программы:** Этот инцидент будет записан · I use Ubuntu btw · Хакер в капюшоне · Диджей Чиптюн · Пророк · Оставил след · Снять задачу · Гидра · Диспетчер полётов · Чужие дневники · Вам письмо · Скачал оперативку · Сёрфер паутины · Форумчанин · Художник
- **Игры:** Сапёр-электрик · Бахнуло · Горошина мастера · Бутерброд · Дунул в картридж · Марафонец · Кабель-менеджмент · Ботнет повержен · Чистый радиатор · Контролёр ОТК · Зал славы
- **Своё железо:** Термопрокладка выдержала · Знаю своё железо · Пушистый
- **Сборка:** Сборщик · Чёрный экран
- **Болтик:** Что-то звякнуло · Он не лишний · Держится на болтике · Болтик поручился · Странная строка
- **Кот:** Кто-то тут ходил · Лапки на клавиатуре
- **Верстак:** Работает — не трогай · Божество паяльника · Волшебный сизый дым · Дальше — молитва · Ночная смена · Карамелизатор · Честное «нет» · Табель закрыт · Диагноз по писку · Пять дней без прогулов · Сборка под ключ · До шайбы
- **Рынок и документы:** Одна в руки · Торг уместен · Документы в порядке · Наследник далёкого дата-центра
- **Итог:** Железный коллекционер
- **Сезонные:** Вместо гирлянды · С Новым кодом · Дворник при серверной

</details>

### Новый год

С 15 декабря по 10 января событие включается само, по дате в браузере гостя.

- На рабочем столе идёт снег, на значках снежные шапки, на панели задач растёт сугроб, который сметается кликом.
- У Сервер-тян в комнате висит гирлянда. Она не горит, пока гость не выполнит сезонный заказ.
- На Верстаке появляется заказ «RGB-лента вместо гирлянды»: адресная лента на 5 В, которую убили блоком питания от ноутбука. Нужно отрезать сгоревшее, подобрать питание и не перепутать, с какого конца входит сигнал.
- Починившему достаётся остаток катушки: гирлянда загорается, у стойки встаёт ёлка, режим переключается кликом.
- В новогоднюю полночь салют, письмо и поздравление. Всё повторяется каждую зиму.

Проверить сезон в любое время года: в консоли браузера выполнить `localStorage['zos:fakeDate'] = '"2026-12-31T23:58:00"'` и перезагрузить страницу. Вернуть как было: `localStorage.removeItem('zos:fakeDate')`.

### Телефон и доступность

- На экране уже 700 пикселей окна открываются на весь экран, значки прокручиваются, один тап открывает программу.
- Долгое нажатие пальцем работает как правый клик; вокруг пальца заполняется кольцо.
- Монитор на столе и два окна рядом на телефон не помещаются, и сайт об этом говорит.
- С клавиатуры Enter на значке переводит фокус в программу, а Esc возвращает.
- У приставки экранный геймпад, у сапёра режим флажков.
- При `prefers-reduced-motion` отключаются лепестки, снег и лишняя анимация.
- У сцен Верстака есть подписи для экранных читалок, а строка с пояснениями объявляется как живая область.

### Два языка

Сайт двуязычный: русская версия в корне, английская (IronOS) — в `/en/`. Это локализация, а не подстрочник: пародии на BIOS, Windows, Unix и форумы двухтысячных восстановлены по английским оригиналам, шутки на игре слов заменены равноценными. Сервер-тян стала Server-tan, «Конденсаторы» — Bad Caps, радиорынок — Swap Meet, а Бывалый_Сенпай — Seasoned_Senpai. Прогресс общий для обоих языков.

## Под капотом

### Принципы

| Принцип | Как выполняется |
|---|---|
| Без зависимостей | Бэкенд — стандартная библиотека Python 3.8+. Фронтенд — ES-модули, которые браузер загружает напрямую: ни npm, ни сборщика, ни фреймворка |
| Без файлов-ресурсов | Звуки и музыка синтезируются WebAudio, спрайты записаны строками, иконки — эмодзи, Сервер-тян — SVG из кода. Из бинарных файлов только две картинки превью для соцсетей и шрифты |
| Почти всё живёт в браузере гостя | Квесты, почта, достижения, кошелёк, заказы, свои файлы лежат в `localStorage`. На сервер уходило только общее: кормления, рекорды, гостевая, рисунки, голоса, курсоры |
| Сайт работает и без бэкенда | Сервера нет — включается автономный режим: «сервер» в браузере гостя с тем же набором ответов и теми же ограничениями частоты |
| Терминал — игра | Ни одна команда терминала не исполняется на сервере |
| Обновления без поломки кеша | Новый код пишется в новые файлы, старые модули не получают новых экспортов |
| Два языка всегда вместе | Английская версия собирается из русской скриптом; фича не готова, пока не проходит проверка перевода |

### Как это работало на сервере

```
 Браузер гостя
 ├─ static/ (HTML + CSS + ES-модули)
 ├─ localStorage zos:*            ← личный прогресс, никуда не уходит
 └─ EventSource /api/stream       ← живой снимок раз в ~2 с
        │ HTTPS
        ▼
 Cloudflare → nginx (статика, CSP, лимиты, прокси /api/)
        ▼ 127.0.0.1:8787
 server/app.py (systemd, пользователь без прав)
 ├─ раз в 2 с читает /proc и /sys → снимок, история, дневник
 ├─ раз в 15 мин спрашивает погоду у Open-Meteo
 ├─ поток на каждый запрос и каждое SSE-подключение
 └─ state.json (атомарная запись)
```

Сервер был небольшой: 2 ядра ARM и 4 ГБ памяти. Бэкенд каждые две секунды снимал показатели и будил всех подключённых гостей; снимок сериализовался один раз и рассылался всем одинаковым блоком. Действия гостей шли обычными `POST` и меняли общее состояние, остальные видели результат в следующем снимке.

### Фронтенд

| Модуль | Назначение |
|---|---|
| `js/util.js` | Мини-гиперскрипт `h()` для DOM, обёртка над `localStorage`, шина событий, настройки |
| `js/api.js` | Клиент живого потока; решает, есть ли сервер, и если нет — переключает сайт на автономный режим |
| `js/local.js` | Автономный режим: состояние Сервер-тян, имитация гостей, погоды и показателей, локальные гостевая, зал славы и галерея |
| `js/wm.js` | Оконный менеджер: регистрация программ, фокус, перетаскивание, панель задач, диалоги |
| `js/desktop.js`, `js/boot.js` | Рабочий стол, «Пуск», меню, заставка; экраны включения, POST, BIOS, синий экран |
| `js/sound.js` | Синтезатор эффектов |
| `js/apps/*.js` | Программы: каждая регистрирует себя сама |
| `js/os18.js` | Загрузчик новинок 2.0: подключает их по очереди из готового списка, сломанная не мешает остальным |
| `js/wow/*.js` | Всё новое начиная с 2.0. Фича подключается через `kit.js`; логика без DOM лежит в `*-core.js` |
| `js/world-boot.js` | Запускается раньше модулей: заменяет, сбрасывает и возвращает мир гостя и следит, чтобы запись в хранилище была честной |
| `js/arcade/*.js` | Движок приставки и пять картриджей |
| `web/*` | Сайты «паутины»: обычные страницы, которые открываются во фрейме Навигатора |

Программы почти не импортируют друг друга и общаются через шину событий. Сайты во фрейме пишут в тот же `localStorage`, а ЖелезоOS узнаёт об этом по событию `storage`. Для остального есть мост `postMessage` с белым списком: Навигатор принимает сообщения только от своего фрейма и своего origin.

### Бэкенд

Один файл, около 940 строк, без зависимостей. Всё общее состояние — один словарь под одной блокировкой и один JSON-файл на диске.

| Метод и путь | Назначение |
|---|---|
| `GET /api/stream` | Живой поток снимков (Server-Sent Events) |
| `GET /api/stream?c=1` | Поток курсоров других гостей |
| `POST /api/cursor` | Где сейчас курсор самого гостя |
| `GET /api/state`, `/api/history`, `/api/ping` | Один снимок, история за три минуты, пинг |
| `POST /api/action` | Действие с Сервер-тян: `feed`, `pet`, `wake`, `bsod`, `visit` |
| `POST /api/hello` | Визит и ник гостя |
| `GET`/`POST /api/guestbook` | Гостевая книга |
| `GET /api/scores`, `POST /api/score` | Зал славы: 9 игр из белого списка |
| `GET`/`POST /api/paint` | Галерея рисунков 32×32 |
| `GET /api/diary`, `/api/atlas` | Суточные итоги за 90 дней, страны гостей |
| `GET /api/polls`, `POST /api/poll` | Опросы форума |
| `DELETE /api/guestbook/<id>`, `/api/paint/<id>` | Модерация по токену |

Ник гостя — хеш от соли и адреса, одна из 400 комбинаций вроде «Ламповый Резистор». Сам адрес нигде не хранился.

### Английская версия

- Русские файлы в `static/` — единственный исходник. `static/en/` собирается скриптом `tools/i18n.py` и руками не правится.
- Словари в `i18n/en/`: 213 файлов, около 17 800 строк. Единица перевода в JS — строковый литерал целиком.
- Там, где логика завязана на русский язык (ввод с клавиатуры, склонения, значения в хранилище), применяются правки из `.patch`-файлов. Устаревшая правка останавливает сборку.
- В английском интерфейсе кириллицы нет. Намеренное исключение одно: ЖелезоБейсик понимает и русские слова, чтобы русские картриджи запускались.
- `python tools/i18n.py check` проверяет, что всё переведено, сборка свежая и каждый собранный файл разбирается `node`.
- `i18n/GLOSSARY.md` — глоссарий и правила стиля.

### Правило кеша

JS и CSS кешировались на пять минут, поэтому у гостя в любой момент могла оказаться смесь старых и новых файлов. Отсюда правила: новый код пишется в новые файлы (`os12.js`, `os13.js`, `os14.css`…), старые модули не получают новых экспортов, стили новых программ подключаются из JS, возможности бэкенда определяются по номеру версии в снимке, а достижения довыдаются при входе. Новинки 2.0 лежат в `js/wow/` и цепляются к старым модулям через события.

### Инструменты

| Скрипт | Что делает |
|---|---|
| `tools/i18n.py` | Полный цикл локализации: `extract`, `build`, `check`, `todo`, `sheet`, `merge`, `verify` |
| `tools/check.py` | Проверки перед выкладкой: окончания строк, правило кеша, новые сетевые вызовы, перевод. Нужны два пути: `python tools/check.py <static> <прежняя копия static>` |
| `tools/buildcheck.mjs` | Баланс «Сборки под заказ»: перебирает все 302 400 сборок и сверяет около 40 утверждений, на которые опираются подсказки форума |
| `tools/pack.py` | Собирает пакет выкладки из новых и изменённых файлов: `python tools/pack.py <static> <прежняя копия> <папка пакета> <метка> <ГГГГММДД>` |
| `tools/smoke.mjs` | Запускает headless Chrome с временным профилем, включает ЖелезоOS, открывает программы, снимает скриншоты и печатает ошибки консоли |
| `tools/crlf.mjs` | Приводит файлы к окончаниям строк, принятым в `static/` |
| `tools/test/*.test.mjs` | Тесты ядер без DOM, в том числе «золотые дискеты» первой версии формата |

### Безопасность и приватность

**У витрины на GitHub Pages нет аккаунтов, аналитики, рекламы и своих кук.** Прогресс, ник, заметки и файлы остаются в твоём браузере. Что всё-таки приходит со стороны:

- саму страницу вместе со шрифтами раздаёт GitHub Pages, больше ни к кому она при открытии не обращается;
- Radio Paradise и Claude FM (YouTube) подключаются, только если включить их самому;
- `git` в терминале обращается к GitHub только после твоего согласия.

Как и любой сайт, эти сервисы видят твой IP-адрес. Ничего о тебе и твоей игре ЖелезоOS им не передаёт.

Как было на живом сервере:

- В API нет места, где ввод гостя исполняется: все действия из белых списков, числа проверяются по диапазонам, ссылки отклоняются.
- Свободный текст был только в гостевой (до 300 символов) и в названиях рисунков (до 24). Фронтенд выводит его как текст.
- Ограничения частоты стояли на двух уровнях: в nginx и в бэкенде.
- Бэкенд слушал только `127.0.0.1` и работал от временного пользователя без прав.
- О госте сервер знал ник-хеш и код страны. Дневник и атлас хранили только суточные числа.
- Почта, квесты, заказы, свои файлы, результаты тестов и сведения о компьютере гостя на сервер не отправлялись.

Всё добавленное начиная с 2.0 никуда ничего не отправляет, кроме одного случая:

- `git` в терминале скачивает открытые репозитории с GitHub. Сначала он спрашивает; после согласия GitHub видит твой IP-адрес и то, какой репозиторий ты открыл. Токенов и паролей нет, наружу ничего не выгружается, скачанное лежит в твоём браузере.
- Файлы с компьютера читает только твой браузер. Музыка и фото живут в памяти, пока нужны; текстовый файл становится документом на столе и хранится в браузере.
- «Чувства Сервер-тян» читают, если браузер позволяет: батарею, есть ли интернет, видна ли вкладка, тему и язык системы, полный экран, геймпад и часы. В Панели управления перечислено всё с текущими значениями и есть выключатель. Запоминаются только время прошлого визита, то, о чём уже сказано, и какие записки — кота.
- Дискеты, ссылки и соседние окна считаются чужими данными: до использования проверяются размер, контрольная сумма, схема и пределы длины, а текст выводится как текст.
- Посылка в ссылке лежит после `#`, а эту часть адреса браузер серверу не отправляет.
- Два окна рядом переговариваются через `BroadcastChannel`, внутри одного браузера.

## Структура репозитория

```
zhelezo-os/
├─ static/          фронтенд: то, что видит гость
│  ├─ index.html
│  ├─ css/          os.css и по файлу на каждое обновление
│  ├─ js/           ядро, apps/ (программы), arcade/ (картриджи), wow/ (2.0+)
│  ├─ web/          сайты «Железной паутины»
│  ├─ fonts/        шрифты и их лицензии
│  └─ en/           английская версия (собирается, руками не правится)
├─ i18n/            словари, правки, глоссарий
├─ server/app.py    бэкенд
└─ deploy/          systemd, nginx, скрипты установки и обновления
tools/              локализация, проверки, баланс сборок, прогон в браузере, test/
docs/screenshots/   скриншоты для этого файла
.github/workflows/  публикация zhelezo-os/static на GitHub Pages
```

## Запуск у себя

**Как витрина, без бэкенда.** Подойдёт любой статический сервер, сайт включит автономный режим:

```bash
cd zhelezo-os/static
python -m http.server 8000
# http://127.0.0.1:8000/  и  http://127.0.0.1:8000/en/
```

**С бэкендом, в живом режиме.** Нужен только Python 3.8+:

```bash
python zhelezo-os/server/app.py --dev
# http://127.0.0.1:8787
```

На Linux показатели будут настоящими, из `/proc`. На Windows и macOS бэкенд сам выдаёт демонстрационные цифры, но общие счётчики, гостевая, зал славы и опросы работают по-настоящему.

**Проверки:**

```bash
python tools/i18n.py check     # перевод полон, английская сборка свежая
node tools/buildcheck.mjs      # баланс сборок под заказ
node --test tools/test/*.test.mjs   # ядра без DOM
node tools/smoke.mjs --open=disk    # прогон в настоящем headless Chrome; остальное в --help
```

Установка на свой сервер (Ubuntu, nginx, systemd) описана в `zhelezo-os/README.md`.

## История версий

Первая версия почти целиком уместилась в ноябрь 2026 года, большое обновление вышло в январе 2027.

| Когда | Что |
|---|---|
| Октябрь | Одностраничный блог Железячницы-самы. Теперь он экспонат внутри ЖелезоНавигатора |
| 8 ноября | **1.0.** Включение с POST и BIOS, рабочий стол, Сервер-тян, Мой компьютер, терминал, ПиксельБокс-8 с четырьмя картриджами, ЧипАмп, ЖелезоИнфо, ЖелезоСтресс, Пушистый бублик, Собери ПК, ЖелезоПейнт, Навигатор, Конденсаторы, Термопаста, гостевая книга |
| 9–10 ноября | **1.1.** Дневник, Радар гостей, ЖелезоПочта, Диспетчер задач, квест про болтик. **1.2.** Верстак ремонтника, форум, квесты про кота и про старый BIOS |
| 11 ноября | **1.3.** Вторая смена, форум реагирует на гостя, Новый год. **1.4.** Шайбы, радиорынок, заказ дня, общая цель гостей, паспорт, квест принца. **1.5.** Опросы форума, картридж «Конвейер» |
| 11–12 ноября | **1.6.** Сборка под заказ. Английская версия IronOS |
| 20 ноября | Свои файлы на рабочем столе |
| 10 декабря | **1.7 «Витрина».** Проект заморожен и выложен на GitHub: автономный режим без сервера, генерируемое наполнение, девять каналов Radio Paradise вместо двадцати станций, открытый исходный код |
| Январь 2027 | **2.0 «Волшебный дым».** Восемнадцать новинок на витрине «Новинки»: монитор на столе, 3D-стенд, осциллограф, ЧипАмп Студия, свои картриджи, Аська, два сайта, дискеты с прогрессом и другое. На рабочем столе поселилась Ося. Верстак и сборка ПК переехали в 3D, рядом открылась своя лавка, появилась Калькулятор-тян |
| Январь 2027 | **2.1 «Рабочий apt».** В терминале появились файлы, конвейеры, `sudo`, 47 программ в `apt` и настоящий git с репозиториями GitHub. Мир, переехавший на другое устройство, на старом засыпает |
| Январь 2027 | **2.2 «Ноутбук Сервер-тян».** PROGAR и WIRE на настоящем машинном коде, ноутбук в объёме, который можно разобрать, почистить и починить |
| Январь 2027 | **2.3 «Не придумано».** Ноутбуки на Верстаке: семь ремонтов из тетради настоящей мастерской, три урока для новичка, карточка «как было на самом деле», «Рентген» для ноутбуков с рук, ссылки сразу на ремонт, погода по сезону |
| Январь 2027 | **2.4 «Сериал мастерской».** Ещё восемь ремонтов из настоящей тетради, провода соединяют и свивают руками, полка с тремя программами, Ося и кот не стоят на приборах |

## Спойлеры

Ниже — то, что на сайте нарочно не подсказывается. Интереснее найти самому.

<details>
<summary>Прохождение всех четырёх квестов</summary>

**Тайна лишнего болтика**

1. Дождись письма «Я знаю, откуда взялся лишний болтик» или нажми «Получить почту».
2. Шляпка: Терминал → `cd секретная_папка`, `ls -a`, `cat .шляпка`.
3. Шлиц: перезагрузись, на экране POST нажми DEL и в BIOS на вкладке «Главная» трижды нажми Enter на строке «Лишних болтиков».
4. Стержень: Корзина → `лишний_болтик.obj` → «Потрясти файл».
5. Резьба: Диспетчер задач → `лишний-болтик.sys` → «Снять задачу».
6. Шайба: Радар гостей → точка Сервер-тян → «Заглянуть под стойку».
7. Финал: ЖелезоНавигатор → закладка «Лишний болт» (или адрес `лишний.болт`) → «Вкрутить болтик на место».

После этого `sudo` принимает пароль «болтик», разгон до 9000 МГц проходит POST, а в ЧипАмпе открывается «Баллада о лишнем болтике».

**Лапки на клавиатуре**

1. ЧипАмп: включи любой трек. Через пару секунд на экранчике появится след 🐾, нажми на него.
2. Термопаста: нанеси пасту, нажми «Прижать кулер», затем «Позвать кота проверить прижим».
3. Собери ПК: на месте блока питания спит кот. Кликни по нему.
4. ТехноКоты: включи лазер (🔴) и наведи его на кота в короне внизу страницы.

**Призрак старого BIOS**

1. Первый ключ: Терминал → `dmesg`, затем `strings /boot/zhelezo-os.img`.
2. Второй ключ: ЖелезоИнфо → «Память и хранилище» → битый сектор `0x0000DEAD` → «Осмотреть».
3. Третий ключ: выиграй в «Конденсаторы» на любом уровне или снимай `svchost.exe` в Диспетчере задач, пока их не станет восемь.
4. Прошивка: закрой четыре заказа на Верстаке, чтобы открылся «Кирпич после грозы». В нём красный провод прищепки должен попасть на ножку с точкой (если нет — «Перевернуть прищепку»). Затем «Надеть прищепку» и держать WRITE пять секунд, не двигая мышь.

**Наследство принца**

1. ЖелезоПочта → «Спам» → письмо про бесплатную оперативку → «Скачать 16 ГБ ОЗУ».
2. Там же письмо «Наследство: 4 000 000 болтиков» → «Перевести 2 ГБ ОЗУ». Если писем ещё нет, нажми «Получить почту».
3. Форум → раздел «Про нашу мастерскую» → тема «Справка для далёкой таможни» → «Попросить модератора подписать справку». Нужен статус не ниже «Подаёт надежды»: сначала закрой любое большое дело с доски квестов.
4. Радиорынок → «До востребования» → «Забрать». Хранение стоит 30 шайб, их платят за заказы на Верстаке.

</details>

<details>
<summary>Скрытое в терминале и вокруг</summary>

- **Код Konami** (↑ ↑ ↓ ↓ ← → ← → B A) включает RGB-режим. Он записан в `секретная_папка/не_открывать.txt`.
- **`sudo` после болтика:** `sudo overclock`, `sudo feed --vip`, а `sudo rm -rf /` по-настоящему роняет систему в синий экран.
- **`crontab`** нигде не подсказан. Понимает `crontab -e`, `-l`, `-r` и `echo '…' | crontab -`, пять полей расписания и макросы вроде `@hourly`. Задачи только из белого списка: `feed`, `pet`, `echo`, `nyasay`, `fortune`, `date`, `theme`. «Демон» работает, пока открыт рабочий стол и вкладка на виду; журнал лежит в `/var/log/cron.log`.
- **Ультрасекретное достижение** «А ты хорош. Умно» выдаётся за первую задачу `feed` или `pet` в crontab.
- **«Конвейер»:** болтик на ленте — не брак.
- **«Просверлил под стяжку»:** правильный ответ — честно отказать в ремонте.

</details>

Решения ремонтов и сборок здесь не приводятся: их по нарастающей подсказывает форум внутри ЖелезоOS.

## Лицензия

Код ЖелезоOS распространяется по лицензии [GNU Affero General Public License версии 3](LICENSE) (AGPL-3.0). На Сервер-тян она не распространяется, о ней ниже.

Коротко: код можно запускать, изучать, изменять и распространять. Изменённая версия должна оставаться открытой под той же лицензией, в том числе если её не раздают, а просто держат как сайт для других людей.

**Сервер-тян (имя, внешность, рисунки) — персонаж [Rom1ko315](https://github.com/Rom1ko315), создана с помощью ИИ: её нарисовал Claude.** У неё своя лицензия, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.ru): её можно брать и переделывать, в том числе для коммерческих работ, если указать, чей это персонаж, и отметить свои изменения. Например: «Сервер-тян, автор Rom1ko315, github.com/Rom1ko315/zhelezo-os, CC BY 4.0». Программный код, в том числе тот, что её показывает, остаётся под AGPL. Автор и лицензия **Оси** и **Калькулятор-тян** те же. Основные файлы с рисунками перечислены в [CHARACTER.md](CHARACTER.md).

Сторонние материалы в репозитории сохраняют свои лицензии, обе совместимы с AGPL:

- шрифт с флагами стран `TwemojiCountryFlags.woff2`: код под MIT, рисунки флагов под CC BY 4.0, текст лицензий лежит рядом со шрифтом;
- шрифты Rubik, PT Mono, Unbounded и JetBrains Mono: SIL Open Font License 1.1, тексты — в `zhelezo-os/static/fonts/OFL-*.txt`;
- контур суши для радара получен из данных Natural Earth, это общественное достояние.

Радиостанции и эфир Claude FM в репозиторий не входят: их загружает браузер гостя с сайтов владельцев, и на них действуют их собственные условия.

## Сторонние материалы

- Флаги стран: шрифт Twemoji Country Flags (лицензия в `zhelezo-os/static/fonts/`).
- Очертания суши для радара: Natural Earth 1:110m, общественное достояние.
- Шрифты: PT Mono и Rubik; на сайте ТехноКотов — Unbounded и JetBrains Mono. Все четыре под OFL 1.1, лежат на самом сайте.
- Радио: Radio Paradise, станция существует на пожертвования слушателей.
- Claude FM: лоу-фай эфир Anthropic на YouTube.
- Погода: Open-Meteo.

PROGAR, WIRE и вся Micro Claude OS — не чужие: это работа того же автора из [ite-ec-emulator](https://github.com/Rom1ko315/ite-ec-emulator) (MIT). Машинный код в `js/wow/ec-blob.js` взят без изменений, экран и ядро процессора перенесены оттуда же. Заводской прошивки ноутбука здесь нет.

Все персонажи выдуманы. Чиптюн сочинён специально для ЖелезоOS.

[demo]: https://rom1ko315.github.io/zhelezo-os/
[demo-en]: https://rom1ko315.github.io/zhelezo-os/en/
[stats]: https://rom1ko315.github.io/zhelezo-os/stats.html
[stats-en]: https://rom1ko315.github.io/zhelezo-os/en/stats.html
