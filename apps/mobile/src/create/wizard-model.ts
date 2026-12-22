// What the three steps of making a game (05) hold and show, worked out from
// the draft alone so it can be tested without a phone. The rules — which
// rounds a tee time can be, how large a group, what a new game opens on, the
// record that is saved — are V1's, shared through @ubgolf/core/game-create;
// this file keeps the draft the steps edit and turns it into the lines the
// screens draw.
import {
  CREATE_DEFAULTS, flightCountChoices, flightsAsked, groupSizeChoices, groupSizeMax, holesAt, holesChoices, isBookableCourse, sameSlot,
  scoreModeFor, slotTeeLabel, startsInPast, teeSheetHoles,
} from '@ubgolf/core/game-create';
import { courseFeeText, courseList, coursePar, courseTees } from '@ubgolf/core/courses';
import { FORMATS, FORMAT_LABEL_KEY } from '@ubgolf/core/game-formats';
import { teeWanted } from '@ubgolf/core/ghin-course';
import { WEEKDAY_SHORT, briefDay, type Lang } from '../i18n/dates.ts';
import type { TeeSlot } from '../data/booking.ts';
import type { Made } from '../data/create-game.ts';
import type { Key } from '../i18n/index.ts';
import { MARK, TERM } from '../i18n/marks.ts';
import { money } from '../i18n/money.ts';
import { initials, shortName, type Named } from '../play/names.ts';

export type T = (key: Key, vars?: Record<string, string | number>) => string;
export type Holes = 'full18' | 'front9' | 'back9';
export type Audience = 'public' | 'followers' | 'private';
export type { TeeSlot };

export type Draft = {
  location: string;
  date: string;              // 'YYYY-MM-DD'
  time: string;              // 'HH:MM': the picked tee time's, or the clock's
  slot: TeeSlot | null;      // the tee time to book (the club's own course only)
  slotHoles: 18 | 9 | null;  // the round that tee time's price and seats are for
  slotEverPicked: boolean;   // a tee time was picked at some point: tells «lost» from «never chosen»
  noBooking: boolean;        // the organiser said: this game at the club's course gets no tee time booking
  holes: Holes;
  groupSize: number;
  /** How many flights the game opens with: the organiser's to say on a course not booked through the app, one at the club's. */
  flights: number;
  format: string;
  strokeMode: 'comp' | 'normal';   // what stroke play is set to, kept while another format is chosen
  audience: Audience;
  invitedIds: string[];
  tee: string | null;
  rating: string;
  slope: string;
  par: string;
  description: string;
};

const pad = (n: number) => String(n).padStart(2, '0');
/** The day on this phone's calendar, as a game's date is written. */
export const dayOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const COURSES: { name: string; city?: string }[] = courseList();

/** What the wizard opens on: V1's form — the club's course, today, 18 holes, stroke play 9/9, four to a group, open to all. */
export function newDraft(now: number): Draft {
  return {
    location: COURSES[0].name,
    date: dayOf(new Date(now)),
    time: CREATE_DEFAULTS.time,
    slot: null, slotHoles: null, slotEverPicked: false, noBooking: false,
    holes: CREATE_DEFAULTS.holes as Holes,
    groupSize: CREATE_DEFAULTS.groupSize,
    flights: 1,
    format: CREATE_DEFAULTS.format,
    strokeMode: CREATE_DEFAULTS.scoreMode as 'comp',
    audience: 'public',
    invitedIds: [],
    tee: null, rating: '', slope: '', par: '',
    description: '',
  };
}

// ---- Step 1: where and when ----

export const bookable = (d: Draft) => isBookableCourse(d.location);

/** Without its tee time a group is four at most again. */
const withoutSlot = (d: Draft): Draft => ({ ...d, slot: null, slotHoles: null, groupSize: Math.min(d.groupSize, groupSizeMax(null)) });

/** Another course: its own tee times, and its own tees and ratings. */
export function pickCourse(d: Draft, location: string): Draft {
  if (location === d.location) return d;
  // The club's course is one flight a tee time; another keeps the count the organiser chose.
  return { ...withoutSlot(d), location, noBooking: false, tee: null, rating: '', slope: '', par: '', flights: flightsAsked({ flightCount: d.flights }, location) };
}

/** Another day: the tee time picked was that day's, so it goes (V1 does the same). */
export function pickDate(d: Draft, date: string): Draft {
  return date === d.date ? d : { ...withoutSlot(d), date };
}

/**
 * A tee time off the club's sheet. The game takes its time; the group
 * becomes as large as that tee time still seats (the club's own flight size
 * on an empty one); the back nine goes if it is too early for it.
 */
export function pickSlot(d: Draft, slot: TeeSlot, sheetHoles: 18 | 9): Draft {
  const holes = holesAt(d.holes, slot.time) as Holes;
  return {
    ...d, slot, slotHoles: sheetHoles, slotEverPicked: true, noBooking: false, time: slot.time, holes,
    groupSize: Number(slot.spotsLeft) > 0 ? groupSizeMax(slot) : Math.min(d.groupSize, groupSizeMax(slot)),
  };
}

export const clearSlot = (d: Draft): Draft => withoutSlot(d);

/** The organiser means it: a game at the club's course with no tee time booked (they booked by phone). */
export const skipBooking = (d: Draft): Draft => ({ ...withoutSlot(d), noBooking: true });
export const wantBooking = (d: Draft): Draft => ({ ...d, noBooking: false });

/** A start time off the clock, for a game no tee time is booked for. */
export function pickTime(d: Draft, time: string): Draft {
  return { ...d, time, holes: holesAt(d.holes, time) as Holes };
}

/**
 * What the clock offers: its own list, and with it a game's own hour or
 * minute when that is two digits the list does not have, in its place.
 * @param most the largest the part can be: 23 for an hour, 59 for a minute
 */
export function clockChoices(list: string[], own: string | undefined, most: number): string[] {
  if (own === undefined || list.includes(own) || !/^\d{2}$/.test(own) || Number(own) > most) return list;
  return [...list, own].sort();
}

/** How the «Цаг» field reads: «10:10 · T1», the clock's time, or «Цаг сонгох». */
export function timeLabel(d: Draft, t: T): string {
  if (d.slot) return `${d.slot.time} · ${slotTeeLabel(d.slot)}`;
  return bookable(d) && !d.noBooking ? t('bookSelectSlot') : d.time;
}

/** «Green fee (мэдээлэл): ажлын өдөр 400 RM · амралтын өдөр 500 RM»: a course's price as plain information; null with none. */
export function courseFeeLine(location: string | null | undefined, t: T): string | null {
  return courseFeeText(location, { label: t('feeInfo'), weekday: t('feeWeekday'), weekend: t('feeWeekend') });
}

/** The organiser's own green fee for the tee time picked; null with none, or with no price on it. */
export function feeOf(d: Draft): number | null {
  const price = Number(d.slot?.price) || 0;
  return price > 0 ? price : null;
}

/** «Таны green fee: 150,000₮» */
export function feeLine(d: Draft, t: T): string | null {
  const fee = feeOf(d);
  return fee === null ? null : `${t('yourGreenFee')}: ${money(fee)}`;
}

/**
 * What stops step 1: the club's course with no tee time (the question is
 * asked), or a time already gone.
 */
export function whereProblem(d: Draft, now: number): 'needSlot' | 'past' | null {
  if (bookable(d) && !d.slot && !d.noBooking) return 'needSlot';
  return startsInPast({ date: d.date, time: d.time }, now) ? 'past' : null;
}

/** What the picker says of one tee time: its tee, one player's green fee, the seats it has left. */
export function slotParts(slot: TeeSlot, t: T): { tee: string; price: string | null; seats: string | null } {
  const price = Number(slot.price) || 0;
  return {
    tee: slotTeeLabel(slot),
    price: price > 0 ? money(price) : null,
    seats: slot.spotsLeft != null ? t('spotsLeftN', { n: slot.spotsLeft }) : null,
  };
}
/** The same in one line: «T10 · 150,000₮ · 4 сул». */
export function slotLine(slot: TeeSlot, t: T): string {
  const { tee, price, seats } = slotParts(slot, t);
  return [tee, price, seats].filter(Boolean).join(' · ');
}

// ---- The calendar ----

export type DayCell = { date: string; day: number; off: boolean; chosen: boolean; today: boolean } | null;

/** The weekdays over the calendar's columns: the week starts on Monday. */
export const weekHeads = (lang: Lang) => [...WEEKDAY_SHORT[lang].slice(1), WEEKDAY_SHORT[lang][0]];

const MONTH_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthTitle = (year: number, month: number, t: T) => t('monthTitle', { y: year, m: month + 1, month: MONTH_EN[month] });

/**
 * A month as weeks of seven, Monday first; a day before today cannot be
 * chosen (a game is not made in the past).
 * @param month 0–11
 */
export function monthGrid(year: number, month: number, { today, chosen }: { today: string; chosen?: string }): DayCell[][] {
  const first = new Date(year, month, 1);
  const days = new Date(year, month + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7;
  const cells: DayCell[] = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= days; day++) {
    const date = `${year}-${pad(month + 1)}-${pad(day)}`;
    cells.push({ date, day, off: date < today, chosen: date === chosen, today: date === today });
  }
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}

/** How far ahead the calendar turns: a year. */
export const MONTHS_AHEAD = 12;
export function monthShift(year: number, month: number, by: number): { year: number; month: number } {
  const d = new Date(year, month + by, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}
export function canTurn(year: number, month: number, by: number, today: string): boolean {
  const [y, m] = today.split('-').map(Number);
  const away = (monthShift(year, month, by).year - y) * 12 + (monthShift(year, month, by).month - (m - 1));
  return away >= 0 && away <= MONTHS_AHEAD;
}

// ---- Step 2: the format, and who plays ----

export const holesOffered = (d: Draft) => holesChoices(d.time) as Holes[];
/**
 * A chip's words: «18 нүх» and «9 нүх»; once the back nine is offered too,
 * the two nines are told apart: «Эхний 9», «Сүүлийн 9».
 */
export function holesChip(holes: Holes, t: T, offered: Holes[] = ['full18', 'front9']): string {
  if (holes === 'full18') return t('holes18');
  if (holes === 'back9') return t('holesBack9');
  return offered.includes('back9') ? t('holesFront9') : t('holes9');
}
/** The round in full, as a game's page writes it: «9 нүх · Эхний 9». */
export const holesLong = (holes: Holes, t: T) =>
  (holes === 'full18' ? t('holes18') : `${t('holes9')} · ${t(holes === 'front9' ? 'holesFront9' : 'holesBack9')}`);

export function pickHoles(d: Draft, holes: Holes): Draft {
  return holesOffered(d).includes(holes) ? { ...d, holes } : d;
}

/** The round the club's sheet is asked for: 18 holes or 9. */
export const sheetHoles = (d: Draft) => teeSheetHoles(d.holes) as 18 | 9;

/**
 * A tee time's price and seats are for the round the sheet was asked for:
 * after 18 ↔ 9 the same tee time has to be read off the other sheet.
 */
export const needsReprice = (d: Draft) => !!d.slot && d.slotHoles !== sheetHoles(d);

/**
 * The tee time picked, as the sheet for the round now chosen has it. Not on
 * that sheet (taken, or not sold for that round): it goes, and `gone` is its
 * time so the organiser can be told.
 */
export function repriced(d: Draft, times: TeeSlot[] | null | undefined): { draft: Draft; gone: string | null } {
  if (!d.slot) return { draft: d, gone: null };
  const found = sameSlot(times, d.slot) as TeeSlot | null;
  if (!found) return { draft: withoutSlot(d), gone: d.slot.time };
  return { draft: { ...d, slot: found, slotHoles: sheetHoles(d), groupSize: Math.min(d.groupSize, groupSizeMax(found)) }, gone: null };
}

export const sizesOffered = (d: Draft) => groupSizeChoices(d.slot);
export function pickSize(d: Draft, n: number): Draft {
  return sizesOffered(d).includes(n) ? { ...d, groupSize: n } : d;
}

/** The counts of flights offered: one at the club's course, where a tee time is a flight (the owner's word of 2026-12-21). */
export const flightsOffered = (d: Draft): number[] => flightCountChoices(d.location);
export function pickFlights(d: Draft, n: number): Draft {
  return flightsOffered(d).includes(n) ? { ...d, flights: n } : d;
}

// The format, the scoring and the tee are chosen the same way when a game is
// edited (edit/edit-model): these take any draft that holds those fields.
export type FormatFields = { format: string; strokeMode: 'comp' | 'normal' };
export type CourseFields = { location: string; tee: string | null; rating: string; slope: string; par: string };

export const FORMAT_CHOICES: string[] = FORMATS;
export const formatName = (format: string, t: T) => t((FORMAT_LABEL_KEY as Record<string, Key>)[format] || 'fmtStroke');
export const pickFormat = <D extends FormatFields>(d: D, format: string): D => (FORMAT_CHOICES.includes(format) ? { ...d, format } : d);
/** 9/9 is stroke play's: the row is there for stroke play alone. */
export const hasScoreMode = (d: Pick<FormatFields, 'format'>) => d.format === 'stroke';
export const scoreMode = (d: FormatFields): 'comp' | 'normal' => scoreModeFor(d.format, d.strokeMode);
export const pickStrokeMode = <D extends FormatFields>(d: D, mode: 'comp' | 'normal'): D => ({ ...d, strokeMode: mode });
export const scoreModeName = (mode: string, t: T) => (mode === 'comp' ? t('gsModeNine') : t('gsModeNormal'));

export const pickAudience = (d: Draft, audience: Audience): Draft => ({ ...d, audience });
/** The word for each audience, as the wizard's rows and its last step name it. */
export const AUDIENCE_WORD = { public: 'visPublic', followers: 'visFollowers', private: 'visPrivate' } as const;
export const setInvited = (d: Draft, ids: string[]): Draft => ({ ...d, invitedIds: [...new Set(ids.filter(Boolean))] });

/** A member as the picker lists them: «Б. Тэмүүлэн», their username under it when it says more. */
export type Person = { id: string; name: string; sub: string; initials: string };
export type Listed = Named & { id: string };
export function person(m: Listed): Person {
  const name = shortName(m);
  const username = typeof m.username === 'string' ? m.username.trim() : '';
  return { id: m.id, name, sub: username && username !== name ? username : '', initials: initials(m) };
}

const fold = (v: unknown) => (typeof v === 'string' ? v.trim().toLocaleLowerCase() : '');
/** Whether a member answers to what was typed: any part of their names, in either order. */
export function matchesName(m: Named, text: string): boolean {
  const q = fold(text).replace(/\s+/g, ' ');
  if (!q) return true;
  const given = fold(m?.firstName); const family = fold(m?.lastName);
  return [given, family, fold(m?.username), fold(m?.name), `${family} ${given}`, `${given} ${family}`].some(v => v.includes(q));
}
/** A search worth making: two letters at least. */
export const SEARCH_FROM = 2;
export const isSearch = (text: string) => text.trim().length >= SEARCH_FROM;

/**
 * The picker's two lists: the members the organiser follows, and — once a
 * name is being searched — everyone else who answers to it.
 */
export function inviteLists({ followed, found, text }: { followed: Listed[]; found: Listed[]; text: string }): { followed: Person[]; others: Person[] } {
  const mine = new Set(followed.map(m => m.id));
  const order = byNearness(text);
  return {
    followed: followed.filter(m => matchesName(m, text)).sort(order).map(person),
    others: isSearch(text) ? found.filter(m => !mine.has(m.id) && matchesName(m, text)).sort(order).map(person) : [],
  };
}
// «Б. Тэмүүлэн» is looked for under Т: a list of members runs by given name.
// While a name is typed, those whose own name begins with it come before
// those it only turns up in («Бат…» before «Ганбат», or a family name).
const givenName = (m: Listed) => fold(m.firstName) || fold(m.username) || fold(m.name);
function byNearness(text: string) {
  const q = fold(text);
  const far = (m: Listed) => (q && !givenName(m).startsWith(q) && !fold(m.username).startsWith(q) ? 1 : 0);
  return (a: Listed, b: Listed) => far(a) - far(b) || givenName(a).localeCompare(givenName(b)) || a.id.localeCompare(b.id);
}

/** The invited, in two letters each: «БГ», «СН»; a member whose record is not at hand is «?». */
export const invitedInitials = (ids: string[], members: Record<string, Named>) => ids.map(id => (members[id] ? initials(members[id]) : '?'));

// ---- Step 3: the tee, the notes, the review ----

export type TeeChoice = { key: string; name: string; rating: number; slope: number; numbers: string; label: string };
const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
/** A Course Rating™ is written to one decimal place («67.0»), a Slope Rating™ whole (docs/handicap-terms.md, rule 6). */
const ratingText = (rating: number) => rating.toFixed(1);

/**
 * The course's tees, each rated for men and for women apart. A tee is named
 * by its colour, never by who plays it (docs/handicap-terms.md): the two
 * lists say whose rating it is.
 */
export function teeChoices(location: string): { men: TeeChoice[]; women: TeeChoice[]; count: number } {
  const all = (courseTees(location) as { key: string; rating: number; slope: number }[]).map((tee) => {
    const wanted = teeWanted(tee.key);
    const name = capital(wanted.word);
    const numbers = `${ratingText(tee.rating)} / ${tee.slope}`;
    return { women: wanted.gender === 'F', tee: { key: tee.key, name, rating: tee.rating, slope: tee.slope, numbers, label: `${name} · ${numbers}` } };
  });
  return { men: all.filter(x => !x.women).map(x => x.tee), women: all.filter(x => x.women).map(x => x.tee), count: all.length };
}

/** A tee off the card fills the three numbers a rating needs. */
export function pickTee<D extends CourseFields>(d: D, key: string): D {
  const tee = (courseTees(d.location) as { key: string; rating: number; slope: number }[]).find(x => x.key === key);
  if (!tee) return d;
  const par = coursePar(d.location);
  return { ...d, tee: key, rating: ratingText(tee.rating), slope: String(tee.slope), par: par ? String(par) : d.par };
}

/** No tee after all: the numbers it brought go with it. */
export const clearTee = <D extends CourseFields>(d: D): D => ({ ...d, tee: null, rating: '', slope: '', par: '' });

/**
 * «White · 69.4 / 127», or that no tee is chosen. The numbers are the
 * draft's own, which a tee off the card fills in as the card has them. A
 * game opened to be edited may name a tee with other numbers — made before
 * the card was rated again, or moved to another course on V1's form, which
 * keeps the tee — and its handicaps are worked out from what it holds.
 */
export function teeLabel(d: Pick<CourseFields, 'location' | 'tee' | 'rating' | 'slope'>, t: T): string {
  const { men, women } = teeChoices(d.location);
  const tee = [...men, ...women].find(x => x.key === d.tee);
  return tee ? `${tee.name} · ${d.rating} / ${d.slope}` : t('teeNone');
}

/** A number typed by hand is no longer the card's tee. A comma is a decimal point on some keyboards. */
export function typeCourse<D extends CourseFields>(d: D, field: 'rating' | 'slope' | 'par', text: string): D {
  const clean = field === 'rating' ? text.replace(',', '.').replace(/[^0-9.]/g, '') : text.replace(/[^0-9]/g, '');
  return { ...d, [field]: clean, tee: null };
}

const RANGE = { rating: [50, 90], slope: [55, 155], par: [27, 80] } as const;
/**
 * The rating goes on a game whole or not at all: all three numbers, each one
 * a rating can be (V1's form holds them to the same ranges).
 */
export function courseProblem(d: Pick<CourseFields, 'rating' | 'slope' | 'par'>): 'partial' | 'range' | null {
  const typed = (['rating', 'slope', 'par'] as const).map(f => [f, d[f].trim()] as const);
  const filled = typed.filter(([, v]) => v !== '');
  if (!filled.length) return null;
  for (const [f, v] of filled) {
    const n = Number(v);
    if (!Number.isFinite(n) || n < RANGE[f][0] || n > RANGE[f][1] || (f !== 'rating' && !Number.isInteger(n))) return 'range';
  }
  return filled.length < typed.length ? 'partial' : null;
}

/** The words for the three numbers, with their marks: the first mention on the screen carries the symbol. */
export const courseWords = (first: boolean) => ({ cr: first ? MARK.courseRating : TERM.courseRating, sr: first ? MARK.slopeRating : TERM.slopeRating });

export type ReviewRow = { label: string; value: string };
/** Everything chosen, as step 3 reads it back in three groups. */
export function review(d: Draft, { members, t, lang }: { members: Record<string, Named>; t: T; lang: Lang }): { where: ReviewRow[]; format: ReviewRow[]; who: ReviewRow[] } {
  // At the club's course with no tee time: either the organiser said so, or one still has to be picked.
  const when = d.slot
    ? `${d.slot.time} · ${slotTeeLabel(d.slot)}`
    : !bookable(d) ? d.time
      : d.noBooking ? `${d.time} · ${t('noBookingShort')}` : t('noTimeYet');
  const invited = d.invitedIds.length
    ? `${t('peopleN', { n: d.invitedIds.length })} · ${invitedInitials(d.invitedIds, members).join(', ')}`
    : t('none');
  return {
    where: [
      { label: t('location'), value: d.location },
      { label: t('dateTime'), value: `${briefDay(d.date, lang)} · ${when}` },
    ],
    format: [
      { label: t('numHoles'), value: holesLong(d.holes, t) },
      { label: t('groupSize'), value: String(d.groupSize) },
      ...(flightsAsked({ flightCount: d.flights }, d.location) > 1 ? [{ label: t('flightCount'), value: String(d.flights) }] : []),
      { label: t('gameFormat'), value: formatName(d.format, t) },
      ...(hasScoreMode(d) ? [{ label: t('gsMode'), value: scoreModeName(scoreMode(d), t) }] : []),
    ],
    who: [
      { label: t('gameVisibility'), value: t(AUDIENCE_WORD[d.audience]) },
      { label: t('inviteShort'), value: invited },
    ],
  };
}

/** The draft as the shared rules take it (GameForm, @ubgolf/core/game-create). */
export function toForm(d: Draft) {
  return {
    date: d.date, time: d.time, location: d.location, description: d.description, groupSize: d.groupSize,
    flightCount: flightsAsked({ flightCount: d.flights }, d.location),
    holes: d.holes, format: d.format, scoreMode: scoreMode(d),
    course: { rating: d.rating, slope: d.slope, par: d.par, tee: d.tee },
    // Three audiences: everyone, the organiser's followers (the owner's decision, 2026-11-29), and the invited
    // only (the owner's word of 2026-12-20; V1's «Зөвхөн урьсан», `isPrivate`, which V1 already honours).
    isPrivate: d.audience === 'private', targetCommunities: [] as string[], audience: d.audience === 'followers' ? 'followers' : null,
    invitedIds: d.invitedIds,
  };
}

// ---- When it could not be made ----

export type Failed = Extract<Made, { ok: false }>;
export type Trouble = {
  text: string;
  /** Where the member is taken: back to the step that has to change. */
  step: 1 | null;
  /** What the message offers: another tee time, or saving the same game again. */
  action: 'pickTime' | 'saveAgain' | null;
  /** The tee time picked can no longer be had. */
  dropSlot: boolean;
};

/**
 * What the member is told when a game was not made, and what they can do
 * next. 'needSlot' is not here: that one is a question, asked in its own
 * dialog.
 *
 * A booking with no answer from the club is not a refusal. None at all is
 * the connection; a 5xx says only that the club's system, or the function
 * that passes the request on to it, failed — and either way the request may
 * have been carried out. Before the hold nothing was booked, and the same
 * tee time can be tried again. At the confirmation it is not known whether
 * the club booked it, and trying again could book it twice: the tee time
 * comes off the form, so a second press of the button cannot do that, and
 * the member is told to ask the club first.
 */
export function troubleOf(made: Failed, t: T): Trouble {
  const plain = { step: null, action: null, dropSlot: false } as const;
  switch (made.why) {
    case 'past': return { ...plain, text: t('pastTimeError'), step: 1 };
    case 'conflict': return { ...plain, text: t('conflictError') };
    case 'booking':
      if (made.status === null || made.status >= 500) {
        return made.step === 'confirm'
          ? { ...plain, text: t('bookUnsure'), dropSlot: true }
          : { ...plain, text: `${t(made.status === null ? 'svErrNetwork' : 'bookNoAnswer')} ${t('noGameCreated')}` };
      }
      return {
        ...plain, text: `${t('bookFailed')}: ${made.message}. ${t('noGameCreated')}`,
        // A hold refused is a tee time gone: another has to be picked.
        ...(made.step === 'hold' ? { action: 'pickTime', dropSlot: true } : {}),
      };
    case 'save':
      if (made.resume.booked) {
        const code = made.bookingCode || String(made.resume.booked.bookingId ?? t('none'));
        return { ...plain, text: t('bookedNotSaved', { code }), action: 'saveAgain' };
      }
      return { ...plain, text: t('createFailed') };
    default: return { ...plain, text: t('createFailed') };
  }
}

/** The last step's button: what pressing it does, or what is being waited on. */
export function submitLabel({ busy, resuming }: { busy: 'booking' | 'saving' | null; resuming: boolean }, t: T): string {
  if (busy === 'booking') return t('bookingInProgress');
  if (busy === 'saving') return t('creatingGame');
  return resuming ? t('saveAgain') : t('createGame');
}
