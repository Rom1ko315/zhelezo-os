


const DAY = 864e5, IN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WINTER = [0, 1, 11], SUMMER = [5, 6, 7];



export function isCold(d, temp, real = Date.now()) {
  const m = d.getMonth();
  return WINTER.includes(m) || (Number.isFinite(temp) && temp < 0 && Math.abs(d - real) < DAY);
}
export const lookOf = (kind, cold) => (!cold ? kind : kind === 'storm' ? 'blizzard' : kind === 'rain' ? 'sleet' : kind);



export function orderOf(word, { month, cold = false, again = false }) {
  const kind = word.replace(/!+$/, ''), sure = word !== kind, when = IN[month];
  if (kind === 'storm') {
    if (!cold) return { kind, cold, say: 'Storm incoming. Three minutes, then it clears.' };
    if (sure || again) return { kind, cold: false, say: WINTER.includes(month) ? `Thunder in ${when}? Well, you asked. Three minutes.` : 'Thunder in a frost? Well, you asked. Three minutes.' };
    return { kind, cold, say: 'Blizzard incoming. Three minutes, then we dig out. Want actual thunder? Ask again.' };
  }
  if (kind === 'rain') return sure || !cold ? { kind, cold: false, say: 'It\'s raining. Better close the terminal window.' } : { kind, cold, say: 'Rain in the frost is sleet. You\'ll still want the umbrella.' };
  if (kind === 'snow') return { kind, cold: false, say: SUMMER.includes(month) ? `Snow in ${when}. Road crews caught off guard again.` : 'Getting cold. Frost will creep in from the corners.' };
  if (kind === 'heat') return { kind, cold: false, say: cold ? 'Heat amid the frost. The radiators overdid it.' : 'Heat wave. The thermal paste wants ice cream.' };
  if (kind === 'clear') return { kind, cold: false, say: 'Clouds dispersed. For good, until you ask for auto.' };
  return null;
}


export const gust = t => (t < 0 || t > 3.6 ? 0 : t < 0.5 ? t / 0.5 : (1 - (t - 0.5) / 3.1) ** 2);
