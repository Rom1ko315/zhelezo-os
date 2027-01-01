// Зимний гардероб Оси: что надеть, решают календарь и погода за окном дата-центра. Чистая функция, проверяется в node.
//   coat — меховая опушка на худи · mittens — варежки · uggs — мех на ботинках · muffs — меховые наушники · steam — пар изо рта.
// month — 0…11; temp — градусы или undefined; falling — на столе идёт снег; hot — рядом топят (стресс-тест): верхнее долой.
export function winterWear({ month, temp, falling = false, hot = false }) {
  const winter = month === 11 || month <= 1, t = Number.isFinite(temp) ? temp : winter ? -1 : 15, on = [];
  if (t <= (winter ? 5 : 0)) on.push('coat');
  if (t <= 0) on.push('mittens');
  if (t <= 0 || falling) on.push('uggs');
  if (t <= -10) on.push('muffs');
  if (t <= -5) on.push('steam');
  return hot ? on.filter(x => x === 'uggs') : on;
}
// сколько на ней снега: 0 — чисто, 1 — присыпало, 2 — сугроб на макушке
export const snowOn = sec => (sec > 130 ? 2 : sec > 45 ? 1 : 0);
