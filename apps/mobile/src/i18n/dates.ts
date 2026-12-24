// How the app writes a day, in its three languages (Korean since step 96). A game's date is the
// 'YYYY-MM-DD' the organiser picked, read on the phone's own calendar.
export type Lang = 'mn' | 'en' | 'ko';
export type DayWords = { today: string; tomorrow: string };

const WEEKDAY: Record<Lang, string[]> = {
  mn: ['Ням', 'Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  ko: ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'],
};
/** The weekday in two letters, where a line has no room for the word: «Ня 5/16». */
export const WEEKDAY_SHORT: Record<Lang, string[]> = {
  mn: ['Ня', 'Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  ko: ['일', '월', '화', '수', '목', '금', '토'],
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
/** A weekday by its number as a date has it — 0 Sunday … 6 Saturday — said whole: «Даваа», "Monday". '' for what is none. */
export const weekdayName = (day: number, lang: Lang = 'mn'): string => WEEKDAY[lang][day] ?? '';
// «5-р сарын 19»: the month takes its ending, as the date is said aloud.
// «5월 19일» in Korean.
const monthDay = (d: Date, lang: Lang) => (lang === 'en' ? `${MONTH_EN[d.getMonth()]} ${d.getDate()}`
  : lang === 'ko' ? `${d.getMonth() + 1}월 ${d.getDate()}일` : `${d.getMonth() + 1}-р сарын ${d.getDate()}`);

/**
 * A day's heading in the games list, the way V1's feed writes it:
 * «Өнөөдөр · Бямба», «Маргааш · Ням», «5-р сарын 19 · Лхагва».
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

/**
 * A day's heading in a list that runs back in time (the notices):
 * «Өнөөдөр · Бямба 5/15», «Өчигдөр · Баасан 5/14», «Пүрэв 5/13».
 */
export function pastDayLine(date: string | undefined, now: Date, words: { today: string; yesterday: string }, lang: Lang = 'mn'): string {
  const d = parse(date);
  if (!d) return date || '';
  const tail = `${weekday(d, lang)} ${d.getMonth() + 1}/${d.getDate()}`;
  const away = daysAway(date, now);
  if (away === 0) return `${words.today} · ${tail}`;
  if (away === -1) return `${words.yesterday} · ${tail}`;
  return tail;
}

/** A played game's date in the history shelf: «5/13» over «Пүрэв». */
export function shortDay(date: string | undefined, lang: Lang = 'mn'): { day: string; weekday: string } {
  const d = parse(date);
  if (!d) return { day: date || '', weekday: '' };
  return { day: `${d.getMonth() + 1}/${d.getDate()}`, weekday: weekday(d, lang) };
}

/** A day in the fewest letters, for a line that says more after it: «Ня 5/16», «Sun 5/16». */
export function briefDay(date: string | undefined, lang: Lang = 'mn'): string {
  const d = parse(date);
  if (!d) return date || '';
  return `${WEEKDAY_SHORT[lang][d.getDay()]} ${d.getMonth() + 1}/${d.getDate()}`;
}

/**
 * A tournament's days, the month said once when both fall in it:
 * «5-р сарын 8», «5-р сарын 8–9», «5-р сарын 30 – 6-р сарын 1»; "May 8–9".
 * A last day that is no day, the first day again or a day before it is left
 * out. '' when the first day is no day (V1: tnDatesText, with the month
 * written this app's way).
 */
export function dayRange(start: string | undefined, end: string | undefined, lang: Lang = 'mn'): string {
  const first = parse(start);
  if (!first) return '';
  const last = parse(end);
  if (!last || last.getTime() <= first.getTime()) return monthDay(first, lang);
  const sameMonth = last.getMonth() === first.getMonth() && last.getFullYear() === first.getFullYear();
  if (sameMonth && lang === 'ko') return `${first.getMonth() + 1}월 ${first.getDate()}–${last.getDate()}일`;
  return sameMonth ? `${monthDay(first, lang)}–${last.getDate()}` : `${monthDay(first, lang)} – ${monthDay(last, lang)}`;
}

/**
 * When something last changed, in the fewest words: the time of day when it
 * was today («16:05»), the day when it was not («5-р сарын 14»), and the
 * year with it when that is another one («2025 оны 5-р сарын 14»). '' for
 * what is no moment.
 */
export function clockOrDay(ms: unknown, now: Date, lang: Lang = 'mn'): string {
  const d = momentOf(ms);
  if (!d) return '';
  const two = (n: number) => String(n).padStart(2, '0');
  const today = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  return today ? `${two(d.getHours())}:${two(d.getMinutes())}` : plainDay(ms, now, lang);
}

/**
 * The day of a moment, in words: «5-р сарын 14», and the year with it when
 * that is another one («2025 оны 5-р сарын 14»; "May 14, 2025"). '' for what
 * is no moment.
 */
export function plainDay(ms: unknown, now: Date, lang: Lang = 'mn'): string {
  const d = momentOf(ms);
  if (!d) return '';
  if (d.getFullYear() === now.getFullYear()) return monthDay(d, lang);
  if (lang === 'ko') return `${d.getFullYear()}년 ${monthDay(d, lang)}`;
  return lang === 'en' ? `${monthDay(d, lang)}, ${d.getFullYear()}` : `${d.getFullYear()} оны ${monthDay(d, lang)}`;
}

/**
 * The day of a moment said whole, with its weekday: «5-р сарын 18 · Даваа»,
 * and the year with it when that is another one («2027 оны 1-р сарын 4 ·
 * Даваа»; "May 18 · Monday"). '' for what is no moment.
 */
export function wholeDay(ms: unknown, now: Date, lang: Lang = 'mn'): string {
  const d = momentOf(ms);
  return d ? `${plainDay(ms, now, lang)} · ${weekday(d, lang)}` : '';
}

/**
 * A moment said whole, for words that are read on another day than they
 * were written (a notice): «5-р сарын 18 · Даваа 10:00», and the year with
 * it when that is another one («2027 оны 1-р сарын 4 · Даваа 10:00»;
 * "May 18 · Monday 10:00"). '' for what is no moment.
 */
export function dayAndHour(ms: unknown, now: Date, lang: Lang = 'mn'): string {
  const d = momentOf(ms);
  if (!d) return '';
  const two = (n: number) => String(n).padStart(2, '0');
  return `${wholeDay(ms, now, lang)} ${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** Further off than this, a day is said with its year: the same date of another year lies nearer. */
const HALF_YEAR_MS = 183 * 24 * 60 * 60 * 1000;

/**
 * The day of a moment in the fewest letters, as briefDay says a date: «Ня
 * 5/16», "Sun 5/16". A day more than half a year off takes its year before
 * it: «2027 · Ня 5/16». '' for what is no moment.
 */
export function briefMoment(ms: unknown, now: number, lang: Lang = 'mn'): string {
  const d = momentOf(ms);
  if (!d) return '';
  const day = `${WEEKDAY_SHORT[lang][d.getDay()]} ${d.getMonth() + 1}/${d.getDate()}`;
  return Math.abs(d.getTime() - now) > HALF_YEAR_MS ? `${d.getFullYear()} · ${day}` : day;
}

/**
 * A month where there is room for a few letters only — under a chart:
 * «7 сар», "Jul". `month` counts from 1; what is no month of the year is
 * not written at all.
 */
export function briefMonth(month: unknown, lang: Lang = 'mn'): string {
  if (typeof month !== 'number' || !Number.isInteger(month) || month < 1 || month > 12) return '';
  return lang === 'en' ? MONTH_EN[month - 1] : lang === 'ko' ? `${month}월` : `${month} сар`;
}

/** A moment as a day of the calendar, or null for what is none. */
function momentOf(ms: unknown): Date | null {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return null;
  const d = new Date(ms);
  return isNaN(d.getTime()) ? null : d;
}

// «дэх» after a number said with front vowels — нэг, дөрөв, ес, and the tens
// дөч, ер — and «дахь» after every other: хоёр, гурав, тав, арав, хорь …
const takesDeh = (n: number) => {
  const ones = n % 10;
  const tens = Math.floor(n / 10) % 10;
  return ones ? ones === 1 || ones === 4 || ones === 9 : tens === 4 || tens === 9;
};

/** A day counted from the first one: «1 дэх өдөр», «2 дахь өдөр»; "Day 2". */
export function nthDay(n: number, lang: Lang = 'mn'): string {
  if (lang === 'ko') return `${n}일차`;
  return lang === 'en' ? `Day ${n}` : `${n} ${takesDeh(n) ? 'дэх' : 'дахь'} өдөр`;
}
