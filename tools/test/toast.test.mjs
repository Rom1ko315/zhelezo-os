// Уведомления на телефоне во время ремонта: прибиты к верху и не растянуты. В 2.3 верх из одного файла сложился с низом из другого,
// и любое письмо закрывало весь экран. Каждое правило, которое ставит #toasts верх, обязано сказать и про низ
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const dir = new URL('../../zhelezo-os/static/css/', import.meta.url);

test('#toasts: у кого задан верх, у того задан и низ', () => {
  let n = 0;
  for (const f of readdirSync(dir).filter(f => f.endsWith('.css'))) for (const [, body] of readFileSync(new URL(f, dir), 'utf8').matchAll(/#toasts\{([^}]*)\}/g)) {
    if (!/(^|[\s;])top:/.test(body) || /(^|[\s;])top:\s*auto/.test(body)) continue;
    n++; assert.match(body, /(^|[\s;])bottom:/, `${f}: #toasts{${body}}`);
  }
  assert.ok(n > 0, 'правило на месте');
});
