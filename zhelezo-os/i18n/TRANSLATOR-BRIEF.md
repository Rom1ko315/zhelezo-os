# Brief for translating one batch of IronOS files

You are localizing part of a Russian website into English. The site is ЖелезоOS ("IronOS"): a retro
operating system in the browser, full of hardware-geek humour, with a tamagotchi (Server-tan), a
repair-shop game, quests, a 2006-style forum and fake spam mail. Working directory for all commands:
the repository root (the folder that contains `zhelezo-os/` and `tools/`).

## Read first

1. `zhelezo-os/i18n/GLOSSARY.md` — names and style. It is binding. Read all of it.
2. The finished dictionaries, as the reference for names and tone:
   `zhelezo-os/i18n/en/js/achievements.js.json`, `zhelezo-os/i18n/en/js/desktop.js.json`,
   `zhelezo-os/i18n/en/web/shop/catalog.js.json`, `zhelezo-os/i18n/en/js/pcparts.js.json`,
   `zhelezo-os/i18n/en/js/quest.js.json`.
3. Each source file of your batch, in full (`zhelezo-os/static/<path>`). You cannot translate a string
   well without seeing where it is shown and what it is glued to.

## What "good" means here

The owner asked for English "with the peculiarities of English technical language, not a dry textbook
translation". Your text will be reviewed line by line for exactly that. So:

- Write what an English-speaking hardware nerd would have written in that spot. If a line is a parody
  of a real BIOS/Windows/Linux/forum/spam message, start from the real English message.
- Keep every joke working. If the Russian joke is wordplay or a local reference, write a different
  joke of the same size that does the same job. Do not explain jokes. Do not drop them.
- Keep it as short as the Russian or shorter. UI strings are narrow.
- Keep each character's voice (see the glossary).
- Never make a quest hint more explicit than the Russian, and never mention a command, program or
  place that the Russian string does not mention. Hints live at exactly the same level of vagueness.
- Do not add facts, do not "improve" the plot, do not censor.

## Mechanics

List the strings of a file (numbered, with source line numbers):

    python tools/i18n.py sheet <path>            e.g.  python tools/i18n.py sheet js/mailbox.js
    python tools/i18n.py sheet <path> --todo     only what is still untranslated

`<path>` is relative to `zhelezo-os/static`, with forward slashes.

Write your translations to the worksheet `zhelezo-os/i18n/en/_work/<path>.json` (create folders as
needed) with the Write tool. It is a JSON array of rows:

    [
      [12, "Плата: «Же", "Board: \"Iron Lady-sama\" Rev 1.0    BIOS dated 11/08/2026"],
      [13, "Процессор: ", "CPU: ${sys.cpuModel || 'detecting...'}"]
    ]

Each row is `[number, start of the Russian string, English]`. The number is the `#N` from `sheet`.
The second element is the first 8 or more characters of the Russian string, copied exactly: it is a
safety check against off-by-one mistakes (if the string is shorter than 8 characters, give all of it).

Then merge and validate:

    python tools/i18n.py merge <path>

Merging is cumulative: work in chunks of 60–100 rows, merge, then overwrite the worksheet with the
next chunk. `merge` ends with a validation of the file; the batch is done when every file of yours
prints `ОК` and `sheet <path> --todo` prints no strings.

Rules for the English value:

- **JS template strings** (they contain `${…}`): keep every `${…}` expression. Either copy it
  verbatim, or refer to it by position: `${0}` is the first expression of the Russian string, `${1}`
  the second, and so on. You may reorder expressions; you may not drop or edit them. Russian text
  *inside* an expression (e.g. `${ok ? 'да' : 'нет'}`) is a separate string with its own number: leave
  it alone inside the expression.
- **Quotes:** write plain `'` and `"` in the English; the build escapes them. In JSON you escape `"`
  as `\"` as usual.
- **Backslashes:** a source string containing `\n` appears in the sheet as backslash + n. Keep it:
  in JSON that is `\\n`. Never put a real line break into a string that had none.
- **Multi-line template strings** (ASCII art, help screens, file contents) keep their line breaks as
  real line breaks (`\n` in JSON) and keep column alignment.
- **HTML files:** one string is one source line. Keep all tags and attributes exactly; translate text
  and human-readable attribute values (`title`, `alt`, `aria-label`, `placeholder`, `content`).
- **No Cyrillic in the English.** If a string must stay Cyrillic on purpose (a key that is compared
  with what the user types on a Russian keyboard), copy it unchanged and add a fourth element
  `"cyr"`: `[58, "и", "и", "cyr"]`.
- **Plural triples.** Russian code calls `plural(n, ['болтик', 'болтика', 'болтиков'])`. Each of the
  three words is its own string. Translate them as singular, plural, plural: `bolt`, `bolts`, `bolts`.
  The English build picks the first for exactly 1 and the third otherwise.
- **Fragments.** Many sentences are assembled from pieces (`'Найдено ' + n + ' из ' + total`). Read
  the code and make the assembled English sentence correct, including spaces at the edges of pieces.
- **Fake file names, commands and addresses** written in Cyrillic become Latin (see the glossary for
  site addresses). Within one file a string is translated the same way everywhere, so a table key and
  its lookup stay in sync automatically.
- A string that appears several times in a file has one translation.

## Boundaries

- Write only your worksheets under `zhelezo-os/i18n/en/_work/`. Do not edit anything in
  `zhelezo-os/static/`, `tools/`, the glossary, or dictionaries of files outside your batch.
- Run only `sheet`, `merge` and `verify` for your own files. Do not run `build`, `extract` or `check`:
  other translators are working in the same tree.
- If `merge` reports a syntax error or "выражение … потеряно", fix your row and merge again.

## Before you finish

Re-read all your English once more with `python tools/i18n.py sheet <path>` (it prints the Russian and
your English together) and fix anything that sounds translated, is longer than it needs to be, or
disagrees with the glossary.

## Your final message (it goes to the lead, not to the user)

Plain text, no preamble:

1. **Status** per file: number of strings, `ОК` or what is still failing.
2. **New names** you had to coin that are not in the glossary: `Russian → English`, one per line.
3. **Logic strings**: `#number` and file for every string that is not just displayed: compared with
   user input, used as a key shared with another file, stored in localStorage, a typed command,
   password or address. Say what you did with it.
4. **Russian-dependent code that is not a string**: regular expressions with Cyrillic, Latin
   transliterations of Russian (`LISHNIY_BOLTIK`), `'ru-RU'`, decimal commas, pluralization code,
   layouts that depend on string width, canvas text. Give file and line.
5. **Jokes you replaced** rather than translated: `Russian → English`, briefly.
6. Anything you were unsure about.
