// How the console writes a day, in its two languages, from the day as a
// record writes it («2026-05-19»). No clock is asked and no time zone: a day
// reads the same wherever the browser is. The wording is the app's
// (apps/mobile: src/i18n/dates.ts): «5-р сарын 19», and the month said once
// in «5-р сарын 8–9».
import type { Lang } from '../i18n.ts';

/** Monday first, as src/model/caddies.ts counts a weekday. */
const WEEKDAY: Record<Lang, string[]> = {
  mn: ['Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба', 'Ням'],
  en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
};
const MONTH_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_MS = 86400_000;

/** A day in its parts: the month 1 … 12. */
export type Day = { y: number; m: number; d: number };

const WRITTEN = /^(\d{4})-(\d{2})-(\d{2})$/;
/** A day as a count that grows by DAY_MS a day (its midnight, were the clock UTC's). */
const count = (day: Day) => Date.UTC(day.y, day.m - 1, day.d);
const write = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** A day written «2026-05-19», in its parts; null for what is not a day the calendar has. */
export function dayOf(written: unknown): Day | null {
  const m = typeof written === 'string' ? WRITTEN.exec(written) : null;
  if (!m) return null;
  const day = { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
  // The 31st of June comes back as the 1st of July, and a year of two figures as one of the 1900s: not that day.
  return write(count(day)) === written ? day : null;
}

/** The day after one: «2026-12-31» → «2027-01-01». '' for what is no day. */
export function nextDay(written: string): string {
  const day = dayOf(written);
  return day ? write(count(day) + DAY_MS) : '';
}

/** The weekday of a day, Monday 0 … Sunday 6. */
const weekdayOf = (day: Day) => (new Date(count(day)).getUTCDay() + 6) % 7;
// «5-р сарын 19»: the month takes its ending, as the date is said aloud.
const monthDay = (day: Day, lang: Lang) => (lang === 'en' ? `${MONTH_EN[day.m - 1]} ${day.d}` : `${day.m}-р сарын ${day.d}`);
/** Words for a day or days of the year `y`, the year said with them: «2025 оны 5-р сарын 19», "May 19, 2025". */
const inYear = (words: string, y: number, lang: Lang) => (lang === 'en' ? `${words}, ${y}` : `${y} оны ${words}`);

/**
 * A day's heading in a list that runs by day, as V1's lists head one:
 * «Өнөөдөр · Даваа», «Маргааш · Мягмар», «5-р сарын 19 · Лхагва» — and the
 * year with a day of another year than today's («2027 оны 1-р сарын 4 ·
 * Даваа», "Jan 4, 2027 · Monday"). What is no day is handed back as written.
 */
export function dayHeading(written: string, today: string, words: { today: string; tomorrow: string }, lang: Lang): string {
  const day = dayOf(written);
  if (!day) return written;
  const weekday = WEEKDAY[lang][weekdayOf(day)];
  if (written === today) return `${words.today} · ${weekday}`;
  if (written === nextDay(today)) return `${words.tomorrow} · ${weekday}`;
  const now = dayOf(today);
  const said = monthDay(day, lang);
  return `${now && now.y !== day.y ? inYear(said, day.y, lang) : said} · ${weekday}`;
}

/**
 * A tournament's days, the month said once when both fall in it: «5-р сарын
 * 8», «5-р сарын 8–9», «5-р сарын 30 – 6-р сарын 1»; "May 8–9". The year is
 * said where the days are of another year than `year` («2025 оны 9-р сарын
 * 12–13», "Sep 12–13, 2025"), and at both ends where they are of two years.
 * A last day that is no day, the first day again or a day before it is left
 * out. '' when the first day is no day.
 */
export function dayRange(start: unknown, end: unknown, year: number, lang: Lang): string {
  const first = dayOf(start);
  if (!first) return '';
  const last = dayOf(end);
  if (!last || count(last) <= count(first)) return first.y === year ? monthDay(first, lang) : inYear(monthDay(first, lang), first.y, lang);
  if (last.y !== first.y) return `${inYear(monthDay(first, lang), first.y, lang)} – ${inYear(monthDay(last, lang), last.y, lang)}`;
  const days = last.m === first.m ? `${monthDay(first, lang)}–${last.d}` : `${monthDay(first, lang)} – ${monthDay(last, lang)}`;
  return first.y === year ? days : inYear(days, first.y, lang);
}
