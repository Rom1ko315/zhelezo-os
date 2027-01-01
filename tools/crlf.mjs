// Приводит файлы к виду, принятому в static/: UTF-8 без BOM, окончания строк CRLF.
//   node tools/crlf.mjs <файл> [<файл> ...]
// Правит на месте и печатает, что изменил. Двоичные файлы (с нулевым байтом) не трогает.
import fs from 'node:fs';

const files = process.argv.slice(2);
if (!files.length) { console.log('Использование: node tools/crlf.mjs <файл> [<файл> ...]'); process.exit(2); }
let bad = 0;
for (const f of files) {
  let src;
  try { src = fs.readFileSync(f); } catch (e) { console.log(`НЕТ      ${f}: ${e.code}`); bad++; continue; }
  if (src.includes(0)) { console.log(`ПРОПУСК  ${f}: двоичный файл`); bad++; continue; }
  const bom = src[0] === 0xef && src[1] === 0xbb && src[2] === 0xbf;
  const s = src.subarray(bom ? 3 : 0).toString('latin1');       // latin1: байты не меняются, даже если UTF-8 битый
  const out = s.replace(/\r*\n/g, '\r\n');
  const n = (s.match(/(?<!\r)\n/g) || []).length;
  if (!bom && out === s) { console.log(`ок       ${f}`); continue; }
  fs.writeFileSync(f, Buffer.from(out, 'latin1'));
  console.log(`ИЗМЕНЁН  ${f}: LF → CRLF: ${n}${bom ? ', BOM убран' : ''}`);
}
process.exit(bad ? 1 : 0);
