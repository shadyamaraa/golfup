// What the home's «Цаг захиалах» row (01, step 62) and its «Миний тоглолтууд»
// block show, worked out from the data alone so it can be tested without a
// phone. The owner's word of 2026-12-20: a tee time is booked straight from
// the home, and the home leads with the banner, then the member's name and
// Handicap Index®, then the games the member plays in or made.
//
// Nothing here books. The row only reads the club's sheet, the same one the
// wizard's tee time picker reads (data/booking.ts: loadTeeSheet); a time
// pressed opens the wizard (05) with the day, the round and that tee time
// filled in, and the tee time is booked by the wizard's last button, as
// ever.
import { isPlayerInGame, myComingGames } from '@ubgolf/core/game-time';
import { noSlotsWhy, startsInPast } from '@ubgolf/core/game-create';
import { WEEKDAY_SHORT, type Lang } from '../i18n/dates.ts';
import type { TeeSlot } from '../data/booking.ts';

type AnyGame = { id: string; date?: string; time?: string; createdBy?: string; [k: string]: any };

/** How many days the row offers, today first. */
export const BOOK_DAYS = 7;

const pad = (n: number) => String(n).padStart(2, '0');
const dayOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export type BookDay = { date: string; label: string };

/**
 * The days the row offers, by the phone's own calendar: «Өнөөдөр»,
 * «Маргааш», then «Да 12/22» and on.
 */
export function bookDays(now: number, words: { today: string; tomorrow: string }, lang: Lang, n = BOOK_DAYS): BookDay[] {
  const start = new Date(now);
  start.setHours(12, 0, 0, 0); // midday: a day's step never lands on the day before or after
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const label = i === 0 ? words.today : i === 1 ? words.tomorrow : `${WEEKDAY_SHORT[lang][d.getDay()]} ${d.getMonth() + 1}/${d.getDate()}`;
    return { date: dayOf(d), label };
  });
}

/**
 * The tee times of a day that can still be taken: free on the club's sheet
 * and not started yet, soonest first (T1 before T10 at the same minute).
 */
export function freeTimes(times: TeeSlot[] | null | undefined, date: string, now: number): TeeSlot[] {
  return (times || [])
    .filter(s => s && s.status === 'available' && /^\d{1,2}:\d{2}$/.test(String(s.time)) && !startsInPast({ date, time: s.time }, now))
    .sort((a, b) => a.time.localeCompare(b.time, 'en', { numeric: true }) || String(a.teeLabel ?? '').localeCompare(String(b.teeLabel ?? ''), 'en', { numeric: true }));
}

/** Why a day shows no tee time: the wizard's own reasons. «gone»: there were free ones, all of them already started. */
export function emptyWhy(times: TeeSlot[] | null | undefined): 'tooSoon' | 'holesRestricted' | 'none' | 'gone' {
  if ((times || []).some(s => s && s.status === 'available')) return 'gone';
  return noSlotsWhy(times) as 'tooSoon' | 'holesRestricted' | 'none';
}

/** What the wizard is opened with: the day, the round and the tee time. */
export type BookParams = { date: string; holes: '18' | '9'; slot: string; time: string };
export const bookParams = (date: string, holes: 18 | 9, slot: TeeSlot): BookParams => ({ date, holes: holes === 9 ? '9' : '18', slot: String(slot.slotId), time: slot.time });

/**
 * The wizard's reading of what it was opened with: null unless all four
 * are there and well formed (an address typed by hand opens the wizard as
 * it always opens). The time is only what the wizard says of a tee time
 * gone meanwhile; the one taken is the sheet's own.
 */
export function readBookParams(p: { date?: unknown; holes?: unknown; slot?: unknown; time?: unknown }): { date: string; holes: 18 | 9; slot: string; time: string } | null {
  const one = (v: unknown) => (Array.isArray(v) ? v[0] : v);
  const date = one(p.date), holes = one(p.holes), slot = one(p.slot), time = one(p.time);
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  if (holes !== '18' && holes !== '9') return null;
  if (typeof slot !== 'string' || !slot || slot.length > 64) return null;
  if (typeof time !== 'string' || !/^\d{1,2}:\d{2}$/.test(time)) return null;
  return { date, holes: holes === '9' ? 9 : 18, slot, time };
}

/**
 * Another course than the club's (the owner's word of 2026-12-20: the
 * booking on the home chooses its course). Only the club's own course is
 * booked through the app; for another, the home sends the course, the day
 * and the round, and the wizard opens on them with the time to be set by
 * hand, as for any game away.
 */
export type CourseParams = { course: string; date: string; holes: '18' | '9' };
export const courseParams = (course: string, date: string, holes: 18 | 9): CourseParams => ({ course, date, holes: holes === 9 ? '9' : '18' });

/** The wizard's reading of a course sent by the home: null unless it is a course of the list, with a day and a round. */
export function readCourseParams(p: { course?: unknown; date?: unknown; holes?: unknown }, courses: { name: string }[]): { course: string; date: string; holes: 18 | 9 } | null {
  const one = (v: unknown) => (Array.isArray(v) ? v[0] : v);
  const course = one(p.course), date = one(p.date), holes = one(p.holes);
  if (typeof course !== 'string' || !courses.some(c => c.name === course)) return null;
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  if (holes !== '18' && holes !== '9') return null;
  return { course, date, holes: holes === '9' ? 9 : 18 };
}

// ---- «Миний тоглолтууд» ----

/** The member's part in a game: made it, plays in it, or waits for a place. */
export type GameRole = 'created' | 'joined' | 'waiting';

export function roleIn(game: AnyGame, memberId: string): GameRole {
  if (game.createdBy === memberId) return 'created';
  // isPlayerInGame counts the waiting list too: a seat in a flight says «joined».
  const inFlight = isPlayerInGame({ ...game, waitingList: [] }, memberId);
  return inFlight ? 'joined' : 'waiting';
}

/** The member's coming games after the first (which the block leads with), each with the member's part in it. */
export function myGameRows(games: AnyGame[], memberId: string, now: number, most = 3): { game: AnyGame; role: GameRole }[] {
  return myComingGames(games, memberId, now)
    .slice(1, 1 + most)
    .map((x: { g: AnyGame }) => ({ game: x.g, role: roleIn(x.g, memberId) }));
}

/** How many of the member's coming games are not shown on the home (the block's «Бүгд» says how many more). */
export function moreGames(games: AnyGame[], memberId: string, now: number, most = 3): number {
  return Math.max(0, myComingGames(games, memberId, now).length - 1 - most);
}

