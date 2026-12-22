// «Цаг захиалга» (#/tee-times, an admin's): the games of one day at every
// course, or at one — the tee times members play — and a tee time made for a
// member from here, apart
// from any screen. The page (src/pages/tee-times.tsx) and the data module
// (src/data/tee-times.ts) stand on it.
//
// A tee time made here is the member's own game, made by V1's rules through
// the code the app's wizard uses (@ubgolf/core/game-create: createGame): the
// member is its organiser and alone in its first flight, and at the club's
// own course the tee time is booked at the club in the member's name and
// phone — as if they had made it themselves. They then manage it in the app
// as any game of theirs. A cancel is V1's delete (@ubgolf/core/game-edit:
// deleteGame), by an admin: the club's booking is cancelled, the game marked
// deleted, and everyone in it told.
import { bookingState, gamePlayerCount } from '@ubgolf/core/booking-sync';
import { courseList, coursePar, courseTees, resolveCourse } from '@ubgolf/core/courses';
import {
  CREATE_DEFAULTS, CREATE_HOURS, groupSizeMax, holesAt, holesChoices, isBookableCourse,
  slotTeeLabel, startsInPast, teeSheet, teeSheetHoles, timeConflict,
} from '@ubgolf/core/game-create';
import { deleteVerdict } from '@ubgolf/core/game-edit';
import { AUDIENCE_FOLLOWERS } from '@ubgolf/core/game-list';
import { soundGame } from '@ubgolf/core/game-record';
import { teeWanted } from '@ubgolf/core/ghin-course';
import { priceWords } from './food-menu.ts';
import type { MemberRow } from './members.ts';

// ---- The courses ----

/** A course of the app's list; `bookable`: the club's own, whose tee times are booked at the club from here. */
export type Course = { key: string; name: string; bookable: boolean };
export const COURSES: readonly Course[] = (courseList() as { key: string; name: string }[])
  .map(({ key, name }) => ({ key, name, bookable: isBookableCourse(name) }));
export const courseOf = (key: string): Course | null => COURSES.find(c => c.key === key) ?? null;

// ---- Days and times ----

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** A day as a game keeps it, and one there is: '2026-12-20'. */
export const isDay = (v: unknown): v is string => typeof v === 'string' && DAY.test(v)
  && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
/** Today in Ulaanbaatar. */
export const todayUB = (now = Date.now()) => new Date(now + 8 * 3600_000).toISOString().slice(0, 10);
/** A day `n` days after another: '2026-06-13' + 1 → '2026-06-14'. */
export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400_000).toISOString().slice(0, 10);
/** The weekday of a day, Monday 0 … Sunday 6. */
export const weekday = (day: string) => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;

const minutesOf = (time: unknown) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(time ?? ''));
  return m && Number(m[1]) < 24 && Number(m[2]) < 60 ? Number(m[1]) * 60 + Number(m[2]) : null;
};
/** The minutes the form offers: every one, '00' to '59', as V1's form and the app's clock do (owner, 2026-12-21). */
export const EVERY_MINUTE = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));
/** A start time off the clock the form offers: an hour of V1's list and any minute ('08:38'). */
export const isClockTime = (time: string) => {
  const [h, m] = time.split(':');
  return time.length === 5 && CREATE_HOURS.includes(h) && EVERY_MINUTE.includes(m);
};

// ---- A day's games ----

/** How a game's booking stands with the club, as V1's admin keeps it (@ubgolf/core/booking-sync: bookingState). */
export type BookingWord = 'na' | 'none' | 'unverified' | 'synced' | 'mismatch' | 'cancelled_remote' | 'cancel_failed';

export type TeeRow = {
  id: string;
  time: string;
  /** Minutes after midnight; null for a time that cannot be read. */
  start: number | null;
  /** The organiser as the game names them, made plain again. */
  organiser: string;
  organiserId: string;
  /** The course's name; a course the app's list does not know as the game words it. */
  course: string;
  /** At the club's own course: how its booking stands is worth showing. */
  bookable: boolean;
  /** Players in the flights (the waiting list apart). */
  players: number;
  /** Places in a flight. */
  size: number;
  waiting: number;
  holes: string;
  /** The club's booking code, when the game has one. */
  code: string | null;
  booking: BookingWord;
  /** An admin may cancel it now: before it tees off, or after when nobody ever scored it (V1's rule). */
  cancellable: boolean;
  /** A cancel now asks the club to cancel its tee time too: the club still holds one for it. */
  clubCancel: boolean;
  /** The game as read soundly, known by its key. */
  game: Record<string, any>;
};

export type TeeDay = {
  rows: TeeRow[];
  /** Games deleted here or in the app whose booking the club did not cancel: the club still holds the tee time. */
  left: TeeRow[];
  players: number;
};

const isMap = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const KEY = /^[A-Za-z0-9_-]{1,64}$/;
const isKey = (k: string) => KEY.test(k) && !(k in Object.prototype);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : isMap(v) ? Object.values(v) : []);

/** A name as a game or a notice carries it: V1 saves it made safe for a page («&amp;»); here it is plain text again. */
export const plainName = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

/** One game, read soundly and known by its key; null for what is no game (V1 and the app leave those out too). */
export function gameAt(key: string, raw: unknown): Record<string, any> | null {
  if (!isKey(key)) return null;
  const g = soundGame(raw) as Record<string, any> | null;
  return g && g.id ? { ...g, id: key } : null;
}

/** Every game there is, read soundly, deleted ones too: what a new tee time is checked against (createGame leaves the deleted out). */
export function gamesOf(raw: unknown): Record<string, any>[] {
  if (!isMap(raw)) return [];
  return Object.entries(raw).map(([k, v]) => gameAt(k, v)).filter((g): g is Record<string, any> => !!g);
}

/**
 * The games of one day in tee order, for an admin, at one course or (null)
 * at all of them, one the app's list does not know included: who organises
 * each, where, how full it is, its booking with the club and whether it can still
 * be cancelled. A game deleted with a booking the club did not cancel is
 * listed apart: the club still holds that tee time.
 */
export function teeDay({ games, course, day, admin, now = Date.now() }: {
  games: unknown; course: string | null; day: string; admin: { id: string; role: string }; now?: number;
}): TeeDay {
  const rows: TeeRow[] = [];
  const left: TeeRow[] = [];
  for (const g of gamesOf(games)) {
    if (g.date !== day) continue;
    const at = courseOf(resolveCourse(g.location)?.key ?? '');
    if (course !== null && at?.key !== course) continue;
    const booking = bookingState(g) as BookingWord;
    const deleted = g.status === 'deleted';
    if (deleted && booking !== 'cancel_failed') continue;
    const time = typeof g.time === 'string' ? g.time : '';
    const verdict = deleted ? null : deleteVerdict(g, admin, now);
    const row: TeeRow = {
      id: g.id,
      time,
      start: minutesOf(time),
      organiser: plainName(g.creatorName) || '—',
      organiserId: typeof g.createdBy === 'string' ? g.createdBy : '',
      course: at?.name ?? (plainName(g.location) || '—'),
      bookable: !!at?.bookable,
      players: gamePlayerCount(g) ?? 0,
      size: Number(g.groupSize) || 0,
      waiting: list(g.waitingList).filter(p => isMap(p) && p.id).length,
      holes: typeof g.holes === 'string' ? g.holes : '',
      code: g.bookingCode != null && g.bookingCode !== '' ? String(g.bookingCode) : null,
      booking,
      cancellable: !!verdict?.ok,
      clubCancel: !!verdict?.ok && verdict.cancels,
      game: g,
    };
    (deleted ? left : rows).push(row);
  }
  const order = (a: TeeRow, b: TeeRow) => (a.start ?? 9999) - (b.start ?? 9999)
    || (Number(a.game.createdAt) || 0) - (Number(b.game.createdAt) || 0) || (a.id < b.id ? -1 : 1);
  rows.sort(order);
  left.sort(order);
  return { rows, left, players: rows.reduce((n, r) => n + r.players, 0) };
}

/**
 * A game as a cancel marks it deleted, given what the database holds now
 * (V1's mark: `status` and `deletedAt`); undefined leaves it alone. A
 * change can be run a second time when the connection dropped while it was
 * on its way (src/data/transact.ts): it then finds its own mark, `stamp`, and
 * the game stays as it is, deleted by this cancel. A game deleted by somebody
 * else, or none, is left alone: that delete is theirs to tell of.
 */
export function markedDeleted(current: unknown, stamp: number): Record<string, unknown> | undefined {
  if (!isMap(current)) return undefined;
  if (current.status === 'deleted') return current.deletedAt === stamp ? current : undefined;
  return { ...current, status: 'deleted', deletedAt: stamp };
}

// ---- The club's tee sheet ----

/** A tee time on the club's sheet, as the booking system gives it. */
export type TeeSlot = {
  slotId: string | number;
  time: string;
  status?: string;
  unavailableReason?: string;
  teeLabel?: string;
  startTee?: number | string;
  price?: number;
  spotsLeft?: number;
};

/** The free tee times of a day, one entry for each tee that goes off, in time order. */
export function freeSlots(times: readonly TeeSlot[] | null | undefined): TeeSlot[] {
  const sheet = teeSheet(times as TeeSlot[]) as { am: { tees: TeeSlot[] }[]; pm: { tees: TeeSlot[] }[] };
  return [...sheet.am, ...sheet.pm].flatMap(x => x.tees).filter(s => minutesOf(s.time) !== null);
}

/**
 * What a tee time says of itself: the tee it goes off («T10»), one player's
 * green fee for the round the sheet was read for, the seats it has left
 * (`seats` words them). Each is empty where the club does not say.
 */
export function slotParts(slot: TeeSlot, seats: (n: number) => string): { tee: string; price: string; seats: string } {
  const price = Number(slot.price) || 0;
  const left = Number(slot.spotsLeft);
  return {
    tee: (slot.teeLabel || (slot.startTee != null && slot.startTee !== '')) ? slotTeeLabel(slot) : '',
    price: price > 0 ? priceWords(price) : '',
    seats: slot.spotsLeft != null && Number.isInteger(left) && left >= 0 ? seats(left) : '',
  };
}

/** One tee time in a line: «07:10 · T10 · 150,000₮ · 4 сул». */
export function slotLine(slot: TeeSlot, seats: (n: number) => string): string {
  const { tee, price, seats: left } = slotParts(slot, seats);
  return [slot.time, tee, price, left].filter(Boolean).join(' · ');
}

/** The tee time picked earlier as the sheet has it now; null when it is no longer free. */
export const slotNow = (times: readonly TeeSlot[] | null | undefined, slot: TeeSlot | null) =>
  slot ? freeSlots(times).find(s => String(s.slotId) === String(slot.slotId)) ?? null : null;

// ---- The form ----

export type Holes = 'full18' | 'front9' | 'back9';
export type Audience = 'public' | 'followers';

export type TeeDraft = {
  member: string | null;
  course: string;
  date: string;
  /** 'HH:MM': the picked tee time's, or the clock's. */
  time: string;
  /** The club's tee time to book (the club's own course only). */
  slot: TeeSlot | null;
  /** The round that tee time's price and seats are for. */
  slotHoles: 18 | 9 | null;
  /** At the club's own course: no booking at the club (the member booked by phone). */
  noBooking: boolean;
  holes: Holes;
  groupSize: number;
  audience: Audience;
  /** A tee of the course's card; null: none chosen, and the game gives no differential. */
  tee: string | null;
  description: string;
};

/** The most a note can be: the app's own limit (apps/mobile/src/create/steps.tsx NOTES_MAX). */
export const NOTE_MAX = 600;

/** What the form opens on: the app's own defaults — 18 holes, four to a flight, open to all. */
export function newTeeDraft(course: string, date: string): TeeDraft {
  return {
    member: null, course, date, time: CREATE_DEFAULTS.time, slot: null, slotHoles: null, noBooking: false,
    holes: CREATE_DEFAULTS.holes as Holes, groupSize: CREATE_DEFAULTS.groupSize, audience: 'public', tee: null, description: '',
  };
}

/** Without its tee time a flight is four at most again. */
const withoutSlot = (d: TeeDraft): TeeDraft => ({ ...d, slot: null, slotHoles: null, groupSize: Math.min(d.groupSize, groupSizeMax(null)) });

/** Another course: its own tee times and tees. */
export const pickCourse = (d: TeeDraft, course: string): TeeDraft =>
  (course === d.course ? d : { ...withoutSlot(d), course, noBooking: false, tee: null });

/** Another day: the tee time picked was that day's. */
export const pickDate = (d: TeeDraft, date: string): TeeDraft => (date === d.date ? d : { ...withoutSlot(d), date });

/**
 * A tee time off the club's sheet: the game takes its time, the flight as
 * many as it still seats, and the back nine goes if it is too early for it.
 */
export function pickSlot(d: TeeDraft, slot: TeeSlot, sheetHoles: 18 | 9): TeeDraft {
  return {
    ...d, slot, slotHoles: sheetHoles, noBooking: false, time: slot.time, holes: holesAt(d.holes, slot.time) as Holes,
    groupSize: Number(slot.spotsLeft) > 0 ? groupSizeMax(slot) : Math.min(d.groupSize, groupSizeMax(slot)),
  };
}

export const clearSlot = (d: TeeDraft): TeeDraft => withoutSlot(d);

/** No booking at the club for a game at its course, or one after all. */
export const setNoBooking = (d: TeeDraft, on: boolean): TeeDraft => (on ? { ...withoutSlot(d), noBooking: true } : { ...d, noBooking: false });

/** A start time off the clock, for a game with no tee time booked. */
export const pickTime = (d: TeeDraft, time: string): TeeDraft => ({ ...d, time, holes: holesAt(d.holes, time) as Holes });

/**
 * Another round. A tee time's price and seats are for the round the sheet
 * was read for: one of 9 holes is not one of 18, so the tee time goes.
 */
export function pickHoles(d: TeeDraft, holes: Holes): TeeDraft {
  if (!holesChoices(d.time).includes(holes) || holes === d.holes) return d;
  const next = { ...d, holes };
  return d.slot && d.slotHoles !== teeSheetHoles(holes) ? withoutSlot(next) : next;
}

export const pickSize = (d: TeeDraft, n: number): TeeDraft =>
  (Number.isInteger(n) && n >= 1 && n <= groupSizeMax(d.slot) ? { ...d, groupSize: n } : d);

/** What the round is offered as at the draft's time. */
export const holesOffered = (d: TeeDraft): Holes[] => holesChoices(d.time) as Holes[];
/** How large the flight can be: four, or the seats the tee time still has. */
export const sizesOffered = (d: TeeDraft): number[] => Array.from({ length: groupSizeMax(d.slot) }, (_, i) => i + 1);
/** The round the club's sheet is read for. */
export const sheetHoles = (d: TeeDraft): 18 | 9 => teeSheetHoles(d.holes) as 18 | 9;

export type TeeChoice = { key: string; label: string; women: boolean; rating: number; slope: number };
const capital = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

/** The course's tees by colour, each with its rating («White · 69.4 / 127»): the men's ratings, then the women's. */
export function teeChoices(course: string): TeeChoice[] {
  const name = courseOf(course)?.name ?? '';
  const all = (courseTees(name) as { key: string; rating: number; slope: number }[]).map((tee) => {
    const wanted = teeWanted(tee.key) as { word: string; gender: string };
    return { key: tee.key, label: `${capital(wanted.word)} · ${tee.rating.toFixed(1)} / ${tee.slope}`, women: wanted.gender === 'F', rating: tee.rating, slope: tee.slope };
  });
  return [...all.filter(t => !t.women), ...all.filter(t => t.women)];
}

export type TeeProblem = 'member' | 'held' | 'course' | 'date' | 'needSlot' | 'time' | 'past' | 'size' | 'note' | 'conflict';

/**
 * What stops the form, each once: no member, or one on hold; a course or a
 * day the form does not know; the club's own course with no tee time and no
 * word that it needs none; a time off the clock; a time gone by; a flight too
 * large; a note too long; the member already playing within two hours of it
 * (V1's rule; the shared code asks again on the database's games).
 */
export function teeProblems(d: TeeDraft, { members, games, now = Date.now() }: {
  members: readonly MemberRow[]; games: unknown; now?: number;
}): { problems: TeeProblem[]; conflict: Record<string, any> | null } {
  const problems: TeeProblem[] = [];
  const m = d.member ? members.find(x => x.id === d.member) : undefined;
  if (!m) problems.push('member');
  else if (m.status === 'hold') problems.push('held');
  const course = courseOf(d.course);
  if (!course) problems.push('course');
  if (!isDay(d.date)) problems.push('date');
  if (course?.bookable && !d.slot && !d.noBooking) problems.push('needSlot');
  const timeOk = d.slot ? minutesOf(d.time) !== null : isClockTime(d.time);
  if (!timeOk) problems.push('time');
  if (isDay(d.date) && timeOk && startsInPast({ date: d.date, time: d.time }, now)) problems.push('past');
  if (!sizesOffered(d).includes(d.groupSize)) problems.push('size');
  if (d.description.trim().length > NOTE_MAX) problems.push('note');
  let conflict: Record<string, any> | null = null;
  if (m && isDay(d.date) && timeOk) {
    conflict = timeConflict(gamesOf(games), m.id, { date: d.date, time: d.time }) as Record<string, any> | null;
    if (conflict) problems.push('conflict');
  }
  return { problems, conflict };
}

/** The game's form as the shared code takes it (@ubgolf/core/game-create: GameForm), stroke play 9/9 as the app's own default. */
export function formOf(d: TeeDraft) {
  const course = courseOf(d.course);
  const tee = d.tee ? teeChoices(d.course).find(t => t.key === d.tee) : undefined;
  const par = coursePar(course?.name ?? '');
  return {
    date: d.date,
    time: d.time,
    location: course?.name ?? '',
    description: d.description.trim(),
    groupSize: d.groupSize,
    holes: holesAt(d.holes, d.time),
    format: CREATE_DEFAULTS.format,
    scoreMode: CREATE_DEFAULTS.scoreMode,
    course: tee && par ? { rating: tee.rating, slope: tee.slope, par, tee: tee.key } : null,
    isPrivate: false,
    targetCommunities: [] as string[],
    audience: d.audience === 'followers' ? AUDIENCE_FOLLOWERS : null,
    invitedIds: [] as string[],
  };
}
