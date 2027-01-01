// Ядро NDS32 (Andes) и обвязка контроллера клавиатуры ITE IT5125: ровно столько, сколько нужно Micro Claude OS.
// Машинный код настоящий (ec-blob.js): он же работает в настоящем ноутбуке. Команды разбираем по таблице из github.com/Rom1ko315/ite-ec-emulator
// (ec_emulator/nds32.py, MIT, тот же автор) и сверены с ним отпечатками памяти: tools/test/ec.test.mjs. Незнакомая команда — остановка, а не пропуск.
// Заводской прошивки здесь нет и не нужно: она лишь читала матрицу клавиш, клала температуру в память и 200 раз в секунду звала нашу tick().
export const BASE = 0x18040, HZ = 200, FRAMES_AT = 0x809b0, FRAME = 296, STATE_AT = 0x80d2c, MODE_AT = STATE_AT + 0x16, PANEL_AT = 0x80db4, SHELL_AT = 0x80dd0;
const MATRIX = 0x8006d, HEAT = 0x80998, LED = 0xf01601, TOP = 0x90000, RAM = 0x80000, STOP = 0x1000, STACK = 0x8ff00;
export const MODE = { OFF: 0, TITLE: 1, PLAY: 2, DEAD: 3, WIN: 4, WIRE: 5, SHORTED: 6, COOL: 7, DHRY: 8, MORSE: 9, SHELL: 10 };

// команды после разбора: номер действия и до четырёх чисел
const [ADD, SUB, AND, XOR, OR, SLT, SLTS, SLLI, SRLI, SRAI, SLL, SRL, SRA, MUL, DIVS, DIVU, NOP, ADDI, SUBRI, ANDI, XORI, ORI, SLTI, SLTSI, MOVI,
  LBI, LHI, LWI, LBSI, LHSI, SBI, SHI, SWI, J, JAL, JR, JRAL, BEQ, BNE, BEQZ, BNEZ, BGEZ, BLTZ, BGTZ, BLEZ, PUSH, POP, MOV] = Array.from({ length: 48 }, (_, i) => i);
const sx = (v, n) => v << 32 - n >> 32 - n;
// → [действие, a, b, c, размер]
export function decode(rom, pc) {
  const h = rom[pc] << 8 | rom[pc + 1], no = () => { throw new Error(`неизвестная команда ${h.toString(16)} по адресу ${pc.toString(16)}`); };
  if (h & 0x8000) {
    if (h === 0xfc40) return [PUSH, 0, 0, 0, 2]; if (h === 0xfcc0) return [POP, 0, 0, 0, 2]; if (h === 0x9200) return [NOP, 0, 0, 0, 2];
    if (h >> 10 === 0x20) return [MOV, h >> 5 & 31, h & 31, 0, 2]; if (h >> 10 === 0x21) return [MOVI, h >> 5 & 31, sx(h & 31, 5), 0, 2]; return no();
  }
  const w = (h << 16 | rom[pc + 2] << 8 | rom[pc + 3]) >>> 0, op = w >>> 25 & 63, t = w >>> 20 & 31, a = w >>> 15 & 31, b = w >>> 10 & 31, d = w >>> 5 & 31, sub = w & 31, s15 = sx(w & 0x7fff, 15), u15 = w & 0x7fff;
  const plain = { 0x00: [LBI, 0], 0x01: [LHI, 1], 0x02: [LWI, 2], 0x08: [SBI, 0], 0x09: [SHI, 1], 0x0a: [SWI, 2], 0x10: [LBSI, 0], 0x11: [LHSI, 1] }[op]; if (plain) return [plain[0], t, a, s15 << plain[1], 4];
  const imm = { 0x28: [ADDI, s15], 0x29: [SUBRI, s15], 0x2a: [ANDI, u15], 0x2b: [XORI, u15], 0x2c: [ORI, u15], 0x2e: [SLTI, s15], 0x2f: [SLTSI, s15] }[op]; if (imm) return [imm[0], t, a, imm[1], 4];
  if (op === 0x22) return [MOVI, t, sx(w & 0xfffff, 20), 0, 4]; if (op === 0x23) return [MOVI, t, w << 12 | 0, 0, 4];
  if (op === 0x24) return [w >>> 24 & 1 ? JAL : J, pc + 2 * sx(w & 0xffffff, 24), pc + 4, 0, 4];
  if (op === 0x25) return sub === 0 ? [JR, b, 0, 0, 4] : sub === 1 ? [JRAL, b, t, pc + 4, 4] : no();
  if (op === 0x26) return [w >>> 14 & 1 ? BNE : BEQ, t, a, pc + 2 * sx(w & 0x3fff, 14), 4];
  if (op === 0x27) { const k = { 2: BEQZ, 3: BNEZ, 4: BGEZ, 5: BLTZ, 6: BGTZ, 7: BLEZ }[w >>> 16 & 15]; return k === undefined ? no() : [k, t, pc + 2 * sx(w & 0xffff, 16), 0, 4]; }
  if (op === 0x20) { if (sub === 9 && !t && !a && !b) return [NOP, 0, 0, 0, 4]; const k = { 0: ADD, 1: SUB, 2: AND, 3: XOR, 4: OR, 6: SLT, 7: SLTS, 8: SLLI, 9: SRLI, 10: SRAI, 12: SLL, 13: SRL, 14: SRA, 22: DIVS, 23: DIVU }[sub]; return k === undefined || (sub !== 22 && sub !== 23 && d) ? no() : [k, t, a, b | d << 8, 4]; }
  if (op === 0x21 && (w >>> 6 & 15) === 0 && (w & 63) === 0x24) return [MUL, t, a, b, 4];
  return no();
}

export class Chip {
  constructor(code) {
    this.mem = new Uint8Array(TOP); this.mem.set(code, BASE); this.R = new Int32Array(32); this.led = 1; this.edges = 0; this.executed = 0; this.ticks = 0; this.temp = 45;
    // разобранная команда помнится по адресу: код в чипе только читается
    this.K = new Uint8Array(0x20000); this.A = new Int32Array(0x20000); this.B = new Int32Array(0x20000); this.C = new Int32Array(0x20000); this.seen = new Uint8Array(0x20000);
  }
  set temp(v) { this.mem[HEAT] = v; }
  get temp() { return this.mem[HEAT]; }
  // клавиша — место в матрице: линия опроса KSO и линия ответа KSI
  key(kso, ksi, down) { if (down) this.mem[MATRIX + kso] |= 1 << ksi; else this.mem[MATRIX + kso] &= ~(1 << ksi); }
  release() { this.mem.fill(0, MATRIX, MATRIX + 18); }
  row(kso) { return this.mem[MATRIX + kso]; }
  u16(a) { return this.mem[a] | this.mem[a + 1] << 8; }
  u32(a) { return (this.mem[a] | this.mem[a + 1] << 8 | this.mem[a + 2] << 16 | this.mem[a + 3] << 24) >>> 0; }
  get mode() { return this.mem[MODE_AT]; }
  get seq() { return this.mem[STATE_AT + 6]; }
  // готовый кадр: 296 байт, которые на ноутбуке забирает Core i3
  frame(to = new Uint8Array(FRAME)) { const at = FRAMES_AT + (this.mem[STATE_AT + 4] & 1) * FRAME; to.set(this.mem.subarray(at, at + FRAME)); return to; }
  bad(a, pc) { throw new Error(`обращение мимо памяти: ${(a >>> 0).toString(16)} из ${pc.toString(16)}`); }
  io(a, v, pc) { if (a !== LED) this.bad(a, pc); if (v === undefined) return this.led; if ((v ^ this.led) & 1) this.edges++; return this.led = v; }
  learn(pc) { const [k, a, b, c, n] = decode(this.mem, pc); this.K[pc] = k; this.A[pc] = a; this.B[pc] = b; this.C[pc] = c; this.seen[pc] = n; return n; }
  // один вызов из главного цикла контроллера
  tick() { this.ticks++; return this.call(BASE); }
  call(pc, limit = 400000) {
    const { R, mem, K, A, B, C, seen } = this; R[31] = STACK; R[30] = STOP; let n = 0;
    while (pc !== STOP) {
      if (++n > limit) throw new Error('контроллер завис'); if (pc < BASE || pc >= 0x20000) this.bad(pc, pc);
      const size = seen[pc] || this.learn(pc), a = A[pc], b = B[pc], c = C[pc]; let e, v;
      switch (K[pc]) {
        case ADD: R[a] = R[b] + R[c]; break; case SUB: R[a] = R[b] - R[c]; break; case AND: R[a] = R[b] & R[c]; break; case XOR: R[a] = R[b] ^ R[c]; break; case OR: R[a] = R[b] | R[c]; break;
        case SLT: R[a] = R[b] >>> 0 < R[c] >>> 0 ? 1 : 0; break; case SLTS: R[a] = R[b] < R[c] ? 1 : 0; break;
        case SLLI: R[a] = R[b] << c; break; case SRLI: R[a] = R[b] >>> c; break; case SRAI: R[a] = R[b] >> c; break; case SLL: R[a] = R[b] << R[c]; break; case SRL: R[a] = R[b] >>> R[c]; break; case SRA: R[a] = R[b] >> R[c]; break;
        case MUL: R[a] = Math.imul(R[b], R[c]); break;
        case DIVS: case DIVU: { const y = c & 31, z = c >> 8, s = K[pc] === DIVS, p = s ? R[b] : R[b] >>> 0, q = s ? R[y] : R[y] >>> 0; if (!q) throw new Error('деление на ноль'); v = Math.trunc(p / q); if (z !== a) R[z] = p - v * q; R[a] = v; break; }
        case NOP: break; case MOV: R[a] = R[b]; break; case MOVI: R[a] = b; break;
        case ADDI: R[a] = R[b] + c; break; case SUBRI: R[a] = c - R[b]; break; case ANDI: R[a] = R[b] & c; break; case XORI: R[a] = R[b] ^ c; break; case ORI: R[a] = R[b] | c; break;
        case SLTI: R[a] = R[b] >>> 0 < c >>> 0 ? 1 : 0; break; case SLTSI: R[a] = R[b] < c ? 1 : 0; break;
        case LBI: e = R[b] + c >>> 0; R[a] = e < TOP ? mem[e] : this.io(e, undefined, pc); break;
        case LBSI: e = R[b] + c >>> 0; R[a] = (e < TOP ? mem[e] : this.io(e, undefined, pc)) << 24 >> 24; break;
        case LHI: e = R[b] + c >>> 0; if (e > TOP - 2) this.bad(e, pc); R[a] = mem[e] | mem[e + 1] << 8; break;
        case LHSI: e = R[b] + c >>> 0; if (e > TOP - 2) this.bad(e, pc); R[a] = (mem[e] | mem[e + 1] << 8) << 16 >> 16; break;
        case LWI: e = R[b] + c >>> 0; if (e > TOP - 4) this.bad(e, pc); R[a] = mem[e] | mem[e + 1] << 8 | mem[e + 2] << 16 | mem[e + 3] << 24; break;
        case SBI: e = R[b] + c >>> 0; if (e >= RAM && e < TOP) mem[e] = R[a]; else this.io(e, R[a] & 255, pc); break;
        case SHI: e = R[b] + c >>> 0; if (e < RAM || e > TOP - 2) this.bad(e, pc); v = R[a]; mem[e] = v; mem[e + 1] = v >> 8; break;
        case SWI: e = R[b] + c >>> 0; if (e < RAM || e > TOP - 4) this.bad(e, pc); v = R[a]; mem[e] = v; mem[e + 1] = v >> 8; mem[e + 2] = v >> 16; mem[e + 3] = v >> 24; break;
        case J: pc = a; continue; case JAL: R[30] = b; pc = a; continue; case JR: pc = R[a] & ~1; continue; case JRAL: e = R[a] & ~1; R[b] = c; pc = e; continue;
        case BEQ: if (R[a] === R[b]) { pc = c; continue; } break; case BNE: if (R[a] !== R[b]) { pc = c; continue; } break;
        case BEQZ: if (!R[a]) { pc = b; continue; } break; case BNEZ: if (R[a]) { pc = b; continue; } break; case BGEZ: if (R[a] >= 0) { pc = b; continue; } break; case BLTZ: if (R[a] < 0) { pc = b; continue; } break; case BGTZ: if (R[a] > 0) { pc = b; continue; } break; case BLEZ: if (R[a] <= 0) { pc = b; continue; } break;
        // push25 {r6–r10, fp, gp, lp}: настоящая tick() окружена этой парой, чтобы не испортить заводской программе её регистры
        case PUSH: { const sp = R[31] - 32; if (sp < RAM || sp > TOP - 32) this.bad(sp, pc); const r = [6, 7, 8, 9, 10, 28, 29, 30]; for (let i = 0; i < 8; i++) { v = R[r[i]]; e = sp + 4 * i; mem[e] = v; mem[e + 1] = v >> 8; mem[e + 2] = v >> 16; mem[e + 3] = v >> 24; } R[31] = sp; R[8] = pc & ~3; break; }
        case POP: { const sp = R[31]; if (sp < RAM || sp > TOP - 32) this.bad(sp, pc); const r = [6, 7, 8, 9, 10, 28, 29, 30]; for (let i = 0; i < 8; i++) { e = sp + 4 * i; R[r[i]] = mem[e] | mem[e + 1] << 8 | mem[e + 2] << 16 | mem[e + 3] << 24; } R[31] = sp + 32; pc = R[30] & ~1; continue; }
      }
      pc += size;
    }
    this.executed += n; return n;
  }
}

// Клавиши 14-дюймовой клавиатуры: [линия KSO, линия KSI]. Это провода самой клавиатуры, остальных Micro Claude OS не слушает
export const KEYS = { esc: [15, 1], tab: [14, 2], enter: [2, 5], space: [2, 1], back: [0, 3], up: [15, 0], down: [15, 6], left: [0, 5], right: [10, 1], q: [5, 3], w: [10, 5], e: [11, 3], r: [11, 5], y: [6, 5], u: [8, 5], i: [8, 6], o: [4, 5], p: [2, 2], a: [12, 6], s: [6, 1], d: [0, 6], f: [11, 7], g: [6, 6], h: [8, 7], k: [5, 6], l: [2, 4], c: [5, 1], b: [8, 1], n: [4, 1], m: [2, 6] };
// панель Dhrystone: demo_shared.h, struct Panel
export const panel = c => ({ begun: c.mem[PANEL_AT], done: c.mem[PANEL_AT + 1], test: c.mem[PANEL_AT + 2], wrong: c.mem[PANEL_AT + 3], total: c.u32(PANEL_AT + 4) });
export const shell = c => ({ flag: c.mem[SHELL_AT + 5], text: String.fromCharCode(...c.mem.subarray(SHELL_AT + 6, SHELL_AT + 6 + Math.min(22, c.mem[SHELL_AT + 4]))) });
