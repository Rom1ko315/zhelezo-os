# IronOS — English localization: glossary and style guide

This is the single source of truth for names and voice in the English version of ЖелезоOS.
Every English string on the site must agree with it. If a name is missing here, look it up in the
finished dictionaries (`i18n/en/js/achievements.js.json`, `i18n/en/js/desktop.js.json`,
`i18n/en/web/shop/catalog.js.json`, `i18n/en/js/pcparts.js.json`) before coining a new one.

## 1. What we are doing

Localization, not translation. The reader is an English-speaking hardware nerd who grew up on
BIOS screens, Windows 98/XP, phpBB forums and Linux terminals. The text must read as if it had been
written in English by one of them. A sentence that is accurate but sounds translated is a bug.

Rules of thumb:

1. **Restore the original, don't back-translate.** Much of the Russian text parodies things that
   exist in English. Use the canonical English wording and bend it the same way the Russian does:
   - BIOS/POST: `Press DEL to enter Setup`, `Memory Test: 16384K OK`, `Detecting IDE drives...`,
     `Save & Exit Setup`, `Load Optimized Defaults`, `Exit Without Saving`.
   - Windows: `Start`, `Recycle Bin`, `My Computer`, `Control Panel`, `Task Manager`, `End task`,
     `Your PC ran into a problem and needs to restart.`, `It's now safe to turn off your computer.`,
     `Not Responding`, `Are you sure you want to…`.
   - Unix: `command not found`, `Permission denied`, `No such file or directory`,
     `is not in the sudoers file. This incident will be reported.`, real `apt`/`dmesg`/`top` phrasing.
   - 2000s forums: `Sticky:`, `Posts:`, `Joined:`, `bump`, `/thread`, `first!`, `use the search`,
     `pics or it didn't happen`, `RTFM`, `necro`, `OP`, `mod edit:`.
   - 2005 spam: `Dearest friend`, `100% FREE`, `no credit card required`, `Act now!!!`,
     `You are our 1,000,000th visitor!`.
2. **Use the jargon the way people on a bench use it:** PSU, mobo, GPU, DIMM, caps, bulging caps,
   magic smoke ("let the smoke out"), reseat the RAM, thermal paste (pea-sized dot), standoffs,
   beep codes, POST code card, dual-channel, bent pins, heatsink, hot air station, flux, reflow,
   SOIC clip, CH341A programmer, cable management, zip ties, DOA, RMA, e-waste, PEBKAC,
   "works on my machine", "have you tried turning it off and on again", percussive maintenance,
   "it's always DNS". Don't explain the jargon; the audience knows it.
3. **Adapt jokes, don't translate them.** If a joke rests on Russian wordplay or a Russian cultural
   reference, write a different joke of the same size that does the same job in the same spot.
   `бесплатно без СМС` → `100% free, no credit card required`. `гараж у деда` → `grandpa's garage`.
   `ОТК` → `QC`. `по три рубля` → `a buck apiece`.
4. **Same length or shorter.** Buttons, window titles, table cells, tray items and toasts are narrow.
   Monospace screens (POST, BIOS, neofetch, tables built with padding) must keep their alignment.
5. **Never make a hint clearer than the Russian.** Quest letters, notes, `dmesg`, achievement hints
   and the in-universe sites only nudge toward the next step. Do not name a command, program or place
   that the Russian string does not name. Forum help answers escalate exactly as in the source
   (nudge → clearer → almost direct). Never mention anything the source keeps secret.
6. **Don't touch what isn't text:** ids, CSS classes, file paths, `${…}` expressions, `zos:` keys,
   HTML tags and attributes, emoji, ASCII art.

## 2. Voice

- Playful and deadpan. Short sentences. The humour is dry: the punchline comes after a full stop.
- Second person, gender-neutral "you" for the guest (Russian uses masculine past tense; drop it).
- Server-tan is "she". Barsik the cat is "he". The leftover bolt is "it", occasionally "he" for effect.
- US spelling. Contractions are welcome.
- Straight quotes `'` and `"` everywhere (`«ёлочки»` → `"…"`). No curly quotes.
- `…` (one character) in ordinary text; three ASCII dots `...` in terminal, BIOS, POST and BSOD output.
- Em dash only where the source uses it as a separator (`Title — App`). In prose prefer a full stop,
  a comma or a colon.
- Numbers: decimal point, thousands comma (`9 001` → `9,001`, `4,7 кОм` → `4.7 kΩ`).
- Dates and time: 24-hour clock, day before month (`12 November 2026`). The build maps `'ru-RU'` to `'en-GB'`.
- Units: МГц MHz · ГГц GHz · Б/КБ/МБ/ГБ/ТБ B/KB/MB/GB/TB · Вт W · В V · кОм kΩ · мс ms · сек s ·
  мин min · ч h · д d · °C stays °C.
- Forum posts keep each character's voice: the moderator is terse and tired, the newbie is eager,
  the old-timers reminisce. Lowercase, typos-as-style and smileys `:)` `xD` are fine where the Russian
  post is sloppy too. Usernames keep underscores.

## 3. Names

### System

| Russian | English |
|---|---|
| ЖелезоOS | IronOS |
| ЖелезоBIOS | IronBIOS |
| Sakura Megatrends, Inc. | Sakura Megatrends, Inc. |
| Сервер-тян | Server-tan |
| Железячница-сама (owner, blog, the motherboard) | Iron Lady-sama |
| Железячница (in narration, no honorific) | Iron Lady |
| мастерская / сервисный центр «У Железячницы» | Iron Lady's repair shop / Iron Lady's Service Center |
| домовые из системника | the gremlins who live in the tower |
| hostname `железо` (terminal prompt) | `ironos` |
| железячник, железячники | ironhead, ironheads |
| Железная паутина | the Iron Web |
| nyash (shell) | nyash |
| Пуск | Start |
| рабочий стол | desktop |
| панель задач | taskbar |
| заставка «летающие болтики» | "Flying Bolts" screensaver |
| обои | wallpaper |
| гость | guest |
| ник | nickname |
| достижение | achievement |
| демо-режим | demo mode |
| автономный режим | standalone mode |
| ня | nya |
| сенпай | senpai |

### Programs

| Russian | English |
|---|---|
| Мой компьютер | My Computer |
| Терминал | Terminal |
| ЖелезоПочта | IronMail |
| ПиксельБокс-8 | PixelBox-8 |
| Собери ПК | Build a PC |
| Верстак ремонтника / Верстак | Repair Bench / the Bench |
| ЖелезоПейнт | IronPaint |
| ЖелезоНавигатор | IronNavigator |
| Радар гостей | Guest Radar |
| Конденсаторы (minesweeper) | Bad Caps |
| Термопаста (game) | Thermal Paste |
| ЧипАмп | ChipAmp |
| ЖелезоИнфо | IronInfo |
| ЖелезоСтресс | IronStress |
| Пушистый бублик | Fuzzy Donut |
| Гостевая книга | Guestbook |
| Оракул драйверов | Driver Oracle |
| Достижения | Achievements |
| Панель управления | Control Panel |
| Корзина | Recycle Bin |
| Блокнот | Notepad |
| Диспетчер задач | Task Manager |
| Дневник Сервер-тян | Server-tan's Diary |
| Паспорт железячника | Ironhead Passport |
| О ЖелезоOS | About IronOS |

### PixelBox-8 cartridges

| Russian | English |
|---|---|
| Бег по плате | Board Runner |
| Кабель | Cable |
| Файрвол | Firewall |
| Пылесос | Dust Buster |
| Конвейер | Conveyor |
| зал славы | hall of fame |
| контролёр ОТК | QC inspector |

### The Iron Web (sites inside IronNavigator)

Addresses are typed by the guest, so they are Latin in the English version.

| Russian | English |
|---|---|
| железо://домой | iron://home |
| железо://ошибка | iron://error |
| https://технокоты.кот · ТехноКоты | https://technocats.cat · TechnoCats |
| https://железячница.блог | https://ironlady.blog |
| https://лишний.болт · Лишний болт | https://leftover.bolt · Leftover Bolt |
| https://форум.железо · Форум железячников | https://forum.iron · Ironheads Forum |
| https://радиорынок.железо · Радиорынок | https://swapmeet.iron · the Swap Meet |

### The bolt, the quests, the cat

| Russian | English |
|---|---|
| лишний болтик | the leftover bolt |
| болтик | bolt |
| «Он не лишний» | "Not a leftover after all" |
| части болтика: шляпка, шлиц, стержень, резьба, шайба | head, slot, shank, thread, washer |
| Тайна лишнего болтика | The Mystery of the Leftover Bolt |
| Лапки на клавиатуре | Paws on the Keyboard |
| Призрак старого BIOS | Ghost of the Old BIOS |
| Наследство принца | The Prince's Inheritance |
| пароль sudo «болтик» | `bolt` |
| `секретная_папка`, `.шляпка`, `болтик.txt` | `secret_folder`, `.head`, `bolt.txt` |
| `лишний_болтик.obj`, `лишний-болтик.sys` | `leftover_bolt.obj`, `leftover-bolt.sys` |
| `/boot/zhelezo-os.img` | unchanged |
| Барсик | Barsik |
| след лапки | paw print |
| HEX-ключ | hex key |
| прошивка Rev 2.0 | Rev 2.0 firmware |
| тема «Фосфор» | "Phosphor" theme |
| Квантовый разгон | Quantum Overclock |
| Напряжение ЦП | CPU Voltage |
| Принц Дата-Центра | Prince of the Data Center |
| далёкий дата-центр | the faraway data center |
| Гена, ночная смена | Gena, night shift |
| доска квестов | quest board |

### Repair Bench

| Russian | English |
|---|---|
| заказ | job |
| бланк заказа | work order |
| клиент | customer |
| мастер | tech |
| звание мастера | tech rank |
| ранг E…S | rank E…S |
| вторая смена | the night shift |
| табель | timesheet |
| заказ дня | Job of the Day |
| сборка под заказ | custom build |
| свой стенд | your own bench |
| накладная | invoice |
| шайба, шайбы (currency) | washer, washers |
| гонорар / плата за работу | fee / labor |
| чаевые | tip |
| Радиорынок | the Swap Meet |
| Палыч | Palych |
| торговаться | haggle |
| синяя изолента | blue electrical tape |
| прищепка (CH341A) | SOIC clip |
| фен (паяльный) | hot air station ("hot air" for short) |
| вздутые конденсаторы | bulging caps |
| дроссель свистит | coil whine |
| блок питания | PSU |
| системник / системный блок | the tower / the PC |
| материнская плата | motherboard, mobo |
| видеокарта | graphics card, GPU |
| оперативка / память | RAM |
| термопаста | thermal paste |
| стойки (под платой) | standoffs |
| сокет «Г-1», «Г-2» | socket G-1, G-2 |
| процессоры «Болтик 3 / 5 X / 9 Турбо» | Bolt 3 / Bolt 5 X / Bolt 9 Turbo |
| «ПиксельФорс» | PixelForce |
| разгон | overclock |
| «+30% FPS» | "+30% FPS" |
| ЖелезоМарк, ЖелезоMATS | IronMark, IronMATS |
| Справочник мастера | Tech's Handbook |
| доска заказов | job board |
| Павильон 5, место 42-Б | Hall 5, stall 42-B |
| «До востребования» | Hold for Pickup |

Job and build titles are written in sentence case and quoted the same way everywhere (forum hints quote them
verbatim): "Won't turn on at all", "Roars like a 747 on takeoff", "Cleaned the socket with a toothbrush",
"Whining and bulging", "Bricked by a thunderstorm", "Artifacts after mining"; night shift: "Tea, two sugars",
"Two 16s, sees 16", "Six fans, all exhaust", "A click, a smell and silence", "Drilled it for a zip tie";
seasonal: "RGB strip instead of tree lights"; builds: "A PC for my grandson, for school", "A PC for Accounting",
"Gaming rig, everything on ultra", "Home server", "For neural nets. Honest", "Like it's 2008, except it works".

Tech ranks: Screwdriver Intern · Friend of the Outlet · Sticker Tamer · Socket Jeweler · Cap Whisperer ·
Lord of the Flux · Soldering Deity.

Customers keep their Russian names: Marina Sergeevna, Zinaida Petrovna (Bolt & Partners). Forum handles used as
customer names lose the underscore, as in the Russian (Running Hot, MacGyver, Sweet Spill).

### Forum people

| Russian | English |
|---|---|
| Бывалый_Сенпай | Seasoned_Senpai |
| Тихий_Резистор | Quiet_Resistor |
| Кабель_Менеджер | Cable_Manager |
| Ламповый_Резистор | Analog_Resistor |
| Красноглазик | Redeye |
| Самоделкин_2006 | MacGyver_2006 |
| Пыльный_Радиатор | Dusty_Heatsink |
| Горячий_Парень | Running_Hot |
| Сонный_Кулер | Sleepy_Cooler |
| Новичок_2026 | Newbie_2026 |
| Сладкий_Пролив | Sweet_Spill |
| Шесть_Вентиляторов | Six_Fans |
| Мятный_Процессор | Minty_CPU |
| Половина_Памяти | Half_The_RAM |
| Муж_Марины | Marinas_Husband |
| Внук_Марины | Marinas_Grandson |
| Главбух_Зинаида | Zinaida_Accounting |
| Дачник_Сисадмин | Backyard_Sysadmin |
| Принц_Дата_Центра | Data_Center_Prince |
| Дискетыч | Mr_Floppy |
| Семёныч_Проходная | Gatehouse_Semyonych |
| Нужны_Пруфы | Citation_Needed |
| Марина | Marina |
| Модератор | Moderator |
| Старожил | Old-Timer |
| Только с завода | Fresh off the line |
| разделы | Announcements · Repairs & Troubleshooting · Classifieds · The Lounge · Shop Talk · Laptops · Inner Circle |
| статусы гостя | Newbie on Probation · Shows Promise · One of Us · Old-Timer · Subforum Guru · Forum Legend |

### Guest nicknames (generated by the server, mapped on display)

Adjectives: Дерзкий Cheeky · Сонный Sleepy · Горячий Hot · Разогнанный Overclocked · Тихий Quiet ·
Пыльный Dusty · Блестящий Shiny · Хитрый Sneaky · Ламповый Analog · Бесшумный Silent ·
Перегретый Overheated · Квантовый Quantum · Вежливый Polite · Загадочный Mysterious · Пушистый Fuzzy ·
Отважный Brave · Бодрый Peppy · Сияющий Glowing · Задумчивый Pensive · Шустрый Zippy.

Nouns: Конденсатор Capacitor · Кулер Cooler · Радиатор Heatsink · Болтик Bolt · Транзистор Transistor ·
Резистор Resistor · Дроссель Choke · Процессор CPU · Джампер Jumper · Кабель Cable ·
Винчестер Hard Drive · Модуль DIMM · Чипсет Chipset · Сокет Socket · Вентилятор Fan ·
Разъём Connector · Шлейф Ribbon Cable · Дисковод Floppy Drive · Пиксель Pixel · Термодатчик Thermistor.

## 4. Mechanics (see `tools/i18n.py`)

- Russian files in `static/` are the only source. `static/en/` is generated: never edit it by hand.
- `i18n/en/<path>.json` holds `{"ru", "en"}` pairs; `i18n/en/<path>.patch` holds code changes for
  logic that depends on Russian; `i18n/en/_overlay/` holds files that exist only in English.
- `python tools/i18n.py check` must pass before anything is deployed.

## 5. Before coining a name

Search the dictionaries first: a label quoted in a forum hint or a letter must be the exact text of the button.
`python tools/i18n.py sheet <path>` prints the Russian and the English of a file side by side.

## Names added in 2.0 (binding)

| Russian | English |
|---|---|
| ЧипАмп Студия | ChipAmp Studio |
| кассета / полка / «Тебе прислали кассету» | tape / shelf / "Someone sent you a tape" |
| Оркестр дисководов / Дисководы: вкл | Floppy Orchestra / Floppies: on |
| «Сочини за меня» / «без фальши» | Write it for me / stay in key |
| Осциллограф С1-9000 | S1-9000 Oscilloscope |
| Прозвонка (tab, tool) | Troubleshoot (tab) / continuity (tool) |
| мычка (перемычка из провода) | bodge wire |
| волшебный дым | magic smoke |
| фигура «ЖЕЛЕЗО» (vector font has only I, R, O, N in Latin) | IRON |
| Дисковод А: | Drive A: |
| дискета / железо-дискета / ЖЕЛЕЗОДИСК 3.5" | floppy / iron floppy / IRONDISK 3.5" |
| «Сохранить мой прогресс» / мир (прогресс гостя) / резерв | Save my progress / world / backup |
| «Попробуй почини мой гроб!» | Try fixing my junker! |
| визитка Сервер-тян | Server-tan's calling card |
| Магнит от винчестера | Hard Drive Magnet |
| Инструменты хулигана | Troublemaker's tools |
| Пнуть корпус / Навести порядок | Kick the case / Tidy up |
| БЕЖЕВИК·17 (monitor) / «Болтик Внутри» | BEIGEST·17 / Bolt Inside |
| монитор на столе | the desk monitor |
| 3D-стенд / тепловизор / подпорка | 3D Bench / thermal camera / GPU support |
| Дефрагментатор: Залипать / Вручную / Удалённые сектора | Defragmenter: Zone out / By hand / Deleted sectors |
| Диск дня | Disk of the Day |
| Звуки железа | Hardware sounds |
| заставки: Трубы из синей изоленты / Лабиринт из материнских плат / Плазменный тоннель / Случайная | Blue Tape Pipes / Motherboard Maze / Plasma Tunnel / Random |
| demoscene.exe | demoscene.exe |
| пустой перепрошиваемый картридж / Прошивальщик картриджей | blank flashable cartridge / Cartridge Flasher |
| ЖелезоБейсик | IronBASIC |
| Болтопад / Летучий кулер | Boltfall / Flappy Fan |
| полка трофеев / экспонат | trophy shelf / exhibit |
| пробки выбило / щиток | the breaker tripped / breaker box |
| ИБП | UPS |
| `ъуъ.txt`, «аааааъуъььь» (the cat walked on the keyboard) | `mrrp.txt`, `asdfghjjjjj;;;` |
| Касса зажевала ленту | The register ate the receipt roll |
| соседний экран / вторая ЖелезоOS | the screen next door / another IronOS |
| Железо-Аська / #zhelezo / «о-оу» | IronChat / #iron / "uh-oh" |
| Машина времени / эпоха | Time Machine / era |
| СКАЧАТЬ_128ГБ_ОЗУ.exe / Доктор Болт | DOWNLOAD_128GB_RAM.exe / Doctor Bolt |
| Аукцион.Железо / Народ.Железо | Auction.iron / Homepages.iron |
| https://аукцион.железо / https://народ.железо/~ник | https://auction.iron / https://homepages.iron/~nick |

IronBASIC keywords are a language, not interface text: in `js/wow/basic-core.js` the tables WORDS, FUNCS, KEYS, SCORE, TWINS, SOUND
and the sprite names in `js/wow/cart-games.js` keep their Russian entries (`"cyr"`), so that Russian cartridges run on /en/. Example programs are translated as programs.

## Names added after 2.0 (binding)

| Russian | English |
|---|---|
| Ося | Ossie |
| Калькулятор-тян | Calculator-tan |
| Лавка | Shop |
| Новинки | What's New |
| Перенести мир | Move your world |
| Ноутбук Сервер-тян | Server-tan's Laptop |
| «Не придумано» (2.3 and the card after a repair) | "Not Made Up" (version) / Not made up (card) |
| Первый день | Day One |
| Приёмка | Inspections |
| «Рентген» | X-ray |
| Тыкометр / Сова / Свисток / Кореш | Prodometer / Owl / Whistle / Buddy |
| Две руки / Восемь ушей / Гекконыч | Two Hands / Eight Ears / Old Gecko |
| «Жало» и «Смирно!» | Stinger / At Ease! |
| ДумПад / ДумБук / Лощина | PonderPad / PonderBook / Glen |
| Крылан / Клён | Flying Fox / Mapleleaf |

Laptop and tool brands are invented in both languages. Do not turn them back into real ones.
