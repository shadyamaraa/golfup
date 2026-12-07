// How the app writes a day, in its two languages. A game's date is the
// 'YYYY-MM-DD' the organiser picked, read on the phone's own calendar.
export type Lang = 'mn' | 'en';
export type DayWords = { today: string; tomorrow: string };

const WEEKDAY: Record<Lang, string[]> = {
  mn: ['Ням', 'Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
};
const MONTH_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parse(date: string | undefined): Date | null {
  const d = new Date(`${date}T00:00:00`);
  return isNaN(d.getTime()) ? null : d;
}

/** Whole days from today to `date` on this phone: 0 today, 1 tomorrow, −1 yesterday. */
export function daysAway(date: string | undefined, now: Date): number | null {
  const d = parse(date);
  if (!d) return null;
  const today = new Date(now); today.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - today.getTime()) / 86400000);
}

const weekday = (d: Date, lang: Lang) => WEEKDAY[lang][d.getDay()];
const monthDay = (d: Date, lang: Lang) => (lang === 'en' ? `${MONTH_EN[d.getMonth()]} ${d.getDate()}` : `${d.getMonth() + 1}-р сар ${d.getDate()}`);

/**
 * A day's heading in the games list, the way V1's feed writes it:
 * «Өнөөдөр · Бямба», «Маргааш · Ням», «5-р сар 19 · Лхагва».
 */
export function dayHeading(date: string | undefined, now: Date, words: DayWords, lang: Lang = 'mn'): string {
  const d = parse(date);
  if (!d) return date || '';
  const away = daysAway(date, now);
  if (away === 0) return `${words.today} · ${weekday(d, lang)}`;
  if (away === 1) return `${words.tomorrow} · ${weekday(d, lang)}`;
  return `${monthDay(d, lang)} · ${weekday(d, lang)}`;
}

/** The line over a game page's tee time: «Маргааш · Ням 5/16», «Лхагва 5/19». */
export function dayLine(date: string | undefined, now: Date, words: DayWords, lang: Lang = 'mn'): string {
  const d = parse(date);
  if (!d) return date || '';
  const tail = `${weekday(d, lang)} ${d.getMonth() + 1}/${d.getDate()}`;
  const away = daysAway(date, now);
  if (away === 0) return `${words.today} · ${tail}`;
  if (away === 1) return `${words.tomorrow} · ${tail}`;
  return tail;
}

/** A played game's date in the history shelf: «5/13» over «Пүрэв». */
export function shortDay(date: string | undefined, lang: Lang = 'mn'): { day: string; weekday: string } {
  const d = parse(date);
  if (!d) return { day: date || '', weekday: '' };
  return { day: `${d.getMonth() + 1}/${d.getDate()}`, weekday: weekday(d, lang) };
}
