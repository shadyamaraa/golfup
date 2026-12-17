// What the form a coach adds a program with, and changes one of their own
// (16d · Сургалт нэмэх, Засах), holds and says, worked out from the data
// alone so that it can be tested without a phone: what the form opens on,
// each field as it is typed into, the rows of prices and the names that
// fill one at a press, what becomes of the poster, what each step still
// lacks, the program read back before it is saved, and why a save was not
// made. What is saved — the words cut to the lengths the database holds
// them to, a price as a whole number, a row with no name left out — is the
// shared rule's to say (@ubgolf/core/program-form, over V1's own
// coaching-programs.js); the last step reads back exactly that.
import { LEVELS, MAX_OPTIONS, PEOPLE_MAX } from '@ubgolf/core/coaching-programs';
import { MOST_LABEL, MOST_TITLE } from '@ubgolf/core/member-coaching';
import { formMissing, programRecord, storedProgram, takesBookings } from '@ubgolf/core/program-form';
import { MOST_SUMMARY, soundPoster } from '@ubgolf/core/program-joining';
import type { T } from '../play/list-model.ts';
import { drawable } from '../play/tournament-model.ts';
import { amountFigures, bioLines, noteLine } from './coach-model.ts';
import { levelWord, type Level } from './coaching-model.ts';
import { peopleLine, priceRows, type PriceRow } from './program-model.ts';

// ---- What the form holds ----

/** A price as its row holds it: the name as it is typed, the amount in figures — '' for none. */
export type Row = { label: string; price: string };

/**
 * What becomes of the poster at a save: 'keep' — it stays as the program
 * has it, a poster or none; 'none' — the program has none from then on;
 * 'new' — the picture picked, and the small picture of it.
 */
export type PosterChoice = { kind: 'keep' } | { kind: 'none' } | { kind: 'new'; whole: string; small: string };

export type Draft = { title: string; level: Level; summary: string; rows: Row[]; people: number; poster: PosterChoice };

/** A coach's own program as the shared rule reads it for the form (storedProgram). */
export type Stored = {
  title: string; level: Level; summary: string; options: { label: string; price: number }[]; people: number;
  hasPoster: boolean; thumb: string | null; active: boolean; createdAt: number;
};

/** The four steps, and the name of each (V1's own). */
export type Step = 1 | 2 | 3 | 4;
export const STEPS = [1, 2, 3, 4] as const;
export const STEP_TITLE = { 1: 'cwStep1', 2: 'cwStep2', 3: 'cwStep3', 4: 'cwStep4' } as const;

/** The most figures a price is typed in: the largest the database keeps has nine. */
export const PRICE_FIGURES = 9;

/**
 * The most each field lets in as it is typed or pasted, before anything is
 * dropped from it — the field's own limit, which the phone keeps: the name,
 * the words about the program and a price's name as long as the database
 * holds them, a price twice its nine figures. A price pasted with its
 * commas, its spaces, its möngö or the currency's name has to reach
 * `withPrice` whole: cut short by the phone first, it would lose its last
 * figures and be left a smaller price that looks right.
 */
export const TYPED_MOST = { title: MOST_TITLE, summary: MOST_SUMMARY, label: MOST_LABEL, price: PRICE_FIGURES * 2 } as const;

// ---- What the form reads ----

/** Whether the member is a coach taking bookings, by their own record among the coaches: only such a one has the form. */
export const isCoachNow = (coach: unknown, coachId: string): boolean => takesBookings(coach, coachId) === true;

/** The coach's own program under `programId` as the form opens on it, soundly read; null where there is none. */
export function readStored(program: unknown, coachId: string, programId: string): Stored | null {
  return storedProgram({ coachId, programId, program }) as Stored | null;
}

const EMPTY_ROW: Row = { label: '', price: '' };

/**
 * The form as it opens: on a program, what the program says, each price
 * that is set in figures; for a new one, nothing — and one row to begin
 * the prices in, as V1's has. The poster is left as it is.
 */
export function openDraft(stored: Stored | null): Draft {
  if (!stored) return { title: '', level: 'all', summary: '', rows: [{ ...EMPTY_ROW }], people: 1, poster: { kind: 'keep' } };
  const rows = stored.options.map(o => ({ label: o.label, price: o.price > 0 ? String(o.price) : '' }));
  return {
    title: stored.title, level: stored.level, summary: stored.summary, rows: rows.length ? rows : [{ ...EMPTY_ROW }],
    people: stored.people, poster: { kind: 'keep' },
  };
}

/**
 * What the form opens on, once the member's own record among the coaches
 * and what is kept at the program's place have both answered: nothing for
 * one who is no coach taking bookings ('none'); nothing for a program to
 * change that is not there, or whose key is none ('missing'); else the
 * program as it is kept — null for a new one, whatever its place holds —
 * and the form opened on it.
 */
export function formOpening(read: { coach: unknown; program: unknown }, coachId: string, programId: string, fresh: boolean):
  { kind: 'none' } | { kind: 'missing' } | { kind: 'open'; stored: Stored | null; draft: Draft } {
  if (!isCoachNow(read.coach, coachId)) return { kind: 'none' };
  if (fresh) return { kind: 'open', stored: null, draft: openDraft(null) };
  const stored = readStored(read.program, coachId, programId);
  return stored ? { kind: 'open', stored, draft: openDraft(stored) } : { kind: 'missing' };
}

// ---- Typing ----

/** A text held to `most`, a letter never cut in two. */
function cut(text: string, most: number): string {
  let out = '';
  for (const letter of text) {
    if (out.length + letter.length > most) break;
    out += letter;
  }
  return out;
}

/** The name typed into, or pasted into: on one line — a line's end becomes a space — and no longer than its field. */
export const withTitle = (draft: Draft, text: string): Draft => ({ ...draft, title: cut(noteLine(text), TYPED_MOST.title) });

/** The words about the program: as many lines as they are written in, and no longer than their field. */
export const withSummary = (draft: Draft, text: string): Draft => ({ ...draft, summary: cut(text, TYPED_MOST.summary) });

/** For whom the program is: one of the four, and anything else leaves it as it was. */
export const withLevel = (draft: Draft, level: string): Draft => (
  (LEVELS as string[]).includes(level) ? { ...draft, level: level as Level } : draft
);

/** How many learn on one fee: from one to ten, and anything else leaves it as it was. */
export const withPeople = (draft: Draft, people: number): Draft => (
  Number.isInteger(people) && people >= 1 && people <= PEOPLE_MAX ? { ...draft, people } : draft
);

/** Whether `at` is one of the form's rows. */
const isRow = (draft: Draft, at: number) => Number.isInteger(at) && at >= 0 && at < draft.rows.length;

/** Row `at` as `row`; the form as it was where there is no such row. */
const withRow = (draft: Draft, at: number, row: Row): Draft => (
  isRow(draft, at) ? { ...draft, rows: draft.rows.map((was, i) => (i === at ? row : was)) } : draft
);

/** The name of the price in row `at`, typed or pasted: on one line, no longer than its field. */
export const withLabel = (draft: Draft, at: number, text: string): Draft => (
  withRow(draft, at, { label: cut(noteLine(text), TYPED_MOST.label), price: draft.rows[at]?.price ?? '' })
);

/**
 * The amount in row `at`, typed or pasted: its figures in whole tögrög and
 * nothing else — a part of a tögrög pasted with it is left out
 * (`amountFigures`) — nine of them at most.
 */
export const withPrice = (draft: Draft, at: number, text: string): Draft => (
  withRow(draft, at, { label: draft.rows[at]?.label ?? '', price: amountFigures(text).slice(0, PRICE_FIGURES) })
);

// ---- The rows of prices ----

/** Whether there is room for another row: six at most are kept. */
export const roomForRow = (draft: Draft) => draft.rows.length < MAX_OPTIONS;

/** The names a press fills a row with (V1's own): a trial lesson, three, five and ten lessons, a month. */
export const quickNames = (t: T): string[] => [t('cwQuickTrial'), ...[3, 5, 10].map(n => t('cwQuickLessons', { n })), t('cwQuickMonth')];

/**
 * A row begun with one of the names (V1): the first row with nothing in it
 * takes the name; where every row has something, a new one is added, while
 * there is room. `at` is the row that took it — its amount is typed next —
 * or -1 where nothing was done.
 */
export function quickRow(draft: Draft, name: string): { draft: Draft; at: number } {
  const label = cut(noteLine(name), TYPED_MOST.label);
  if (!label.trim()) return { draft, at: -1 };
  const empty = draft.rows.findIndex(r => !r.label.trim() && !r.price.trim());
  if (empty >= 0) return { draft: withRow(draft, empty, { ...draft.rows[empty], label }), at: empty };
  if (!roomForRow(draft)) return { draft, at: -1 };
  return { draft: { ...draft, rows: [...draft.rows, { label, price: '' }] }, at: draft.rows.length };
}

/** A row with nothing in it added at the end, while there is room (V1: «+ Мөр нэмэх»). `at` as for quickRow: its name is typed next. */
export function addRow(draft: Draft): { draft: Draft; at: number } {
  if (!roomForRow(draft)) return { draft, at: -1 };
  return { draft: { ...draft, rows: [...draft.rows, { ...EMPTY_ROW }] }, at: draft.rows.length };
}

/** Row `at` taken out; the last one to go leaves a row with nothing in it (V1). */
export function removeRow(draft: Draft, at: number): Draft {
  if (!isRow(draft, at)) return draft;
  const rows = draft.rows.filter((_, i) => i !== at);
  return { ...draft, rows: rows.length ? rows : [{ ...EMPTY_ROW }] };
}

// ---- The poster ----

/** A picture was picked: it is the poster from now on, whatever the program had. */
export const withPicked = (draft: Draft, picked: { whole: string; small: string }): Draft => (
  { ...draft, poster: { kind: 'new', whole: picked.whole, small: picked.small } }
);

/**
 * The poster taken away (V1: «Зургийг хасах»): a program that has one
 * loses it at the save; one that has none — a new program too — is left as
 * it is, with the picture just picked dropped.
 */
export const withoutPoster = (draft: Draft, stored: Stored | null): Draft => (
  { ...draft, poster: stored?.hasPoster ? { kind: 'none' } : { kind: 'keep' } }
);

/** The poster as the first step and the last draw it (program-parts.tsx: Poster). */
export type PosterShown = { whole: string | null; small: string | null; coming: boolean };

/**
 * What the form shows of the poster, and what it offers to do about it.
 * `kept` is the program's own poster as it was read for the form: undefined
 * while it is on its way, null for none — and for one that could not be
 * read.
 *
 *   has      the program would be saved with a poster: «Зураг солих» and
 *            «Зургийг хасах» are offered, and without one «Зураг сонгох»
 *   picture  what is drawn: the picked picture; else the program's own,
 *            with its small picture in its place until it is read. Null
 *            where there is nothing to draw and nothing on its way
 *   unread   the program has a poster and none of it can be drawn
 */
export function posterShown(draft: Draft, stored: Stored | null, kept: unknown): { has: boolean; picture: PosterShown | null; unread: boolean } {
  if (draft.poster.kind === 'new') {
    return { has: true, picture: { whole: draft.poster.whole, small: draft.poster.small, coming: false }, unread: false };
  }
  if (draft.poster.kind === 'none' || !stored || !stored.hasPoster) return { has: false, picture: null, unread: false };
  const whole = drawable(soundPoster(kept));
  const small = drawable(stored.thumb);
  const coming = !whole && kept === undefined;
  const picture = whole || small || coming ? { whole, small, coming } : null;
  return { has: true, picture, unread: picture === null };
}

// ---- What is saved ----

/** What was typed, as the shared rule takes it. */
export const inputOf = (draft: Draft) => ({
  title: draft.title, level: draft.level, summary: draft.summary, options: draft.rows.map(r => ({ label: r.label, price: r.price })), people: draft.people,
});

/** What becomes of the poster, as the shared rule takes it: undefined — as it is kept; null — none; the two pictures of a new one. */
export const posterOf = (draft: Draft): { whole: string; small: string } | null | undefined => (
  draft.poster.kind === 'new' ? { whole: draft.poster.whole, small: draft.poster.small } : draft.poster.kind === 'none' ? null : undefined
);

/**
 * Whether the form holds anything other than what it opened on: leaving it
 * then is asked about first. Field by field, so that it does not turn on
 * the order a form's parts were put together in.
 */
export function isChanged(stored: Stored | null, draft: Draft): boolean {
  const was = openDraft(stored);
  return draft.title !== was.title || draft.level !== was.level || draft.summary !== was.summary || draft.people !== was.people
    || draft.poster.kind !== 'keep' || draft.rows.length !== was.rows.length
    || draft.rows.some((row, i) => row.label !== was.rows[i].label || row.price !== was.rows[i].price);
}

/**
 * What stands in the way of going on from a step (V1): the second step is
 * not left without a name, nor the third without a price that has a name.
 * Null where nothing does.
 */
export function stepLacks(draft: Draft, step: Step): 'title' | 'options' | null {
  const missing = formMissing(inputOf(draft)) as 'title' | 'options' | null;
  if (step === 2) return missing === 'title' ? 'title' : null;
  if (step === 3) return missing === 'options' ? 'options' : null;
  return null;
}

/** What a save would still lack, and the step it is typed on (V1: saveDraft); null where it lacks nothing. */
export function saveLacks(draft: Draft): { why: 'title' | 'options'; step: Step } | null {
  const missing = formMissing(inputOf(draft)) as 'title' | 'options' | null;
  return missing ? { why: missing, step: missing === 'title' ? 2 : 3 } : null;
}

// ---- The steps, in words ----

/** For whom the program is, as four choices: «Бүх түвшин» and the three levels. */
export function levelChoices(draft: Draft, t: T): { value: Level; label: string; on: boolean }[] {
  return (LEVELS as Level[]).map(value => ({ value, label: value === 'all' ? t('cpLevelAll') : levelWord(value, t), on: draft.level === value }));
}

/** How many learn on one fee, as the list to choose from: 1 to 10. */
export function peopleRows(draft: Draft): { value: number; label: string; on: boolean }[] {
  return Array.from({ length: PEOPLE_MAX }, (_, i) => ({ value: i + 1, label: String(i + 1), on: draft.people === i + 1 }));
}

/** «Дээд тал нь 6 мөр.» */
export const mostRowsLine = (t: T) => t('cwMaxRows', { n: MAX_OPTIONS });

/** The program read back on the last step, as a save would keep it and as its own page would show it. */
export type Review = {
  /** The name; «—» where none is typed. */
  title: string;
  /** «Дунд шат»; '' for a program for every level. */
  level: string;
  /** What it says of itself, line by line; '' for nothing. */
  summary: string;
  /** Its prices that would be kept: a row with no name is not among them. */
  prices: PriceRow[];
  /** «Нэг төлбөрөөр 2 хүртэл хүн хамт суралцана.»; '' for one. */
  people: string;
  /** The head as a screen reader says it: the name, and for whom it is. */
  said: string;
};

export function reviewOf(draft: Draft, t: T): Review {
  const kept = programRecord(inputOf(draft)) as { title: string; level: Level; summary: string; options: { label: string; price: number }[]; people: number };
  const title = kept.title || t('none');
  const level = levelWord(kept.level, t);
  return {
    title,
    level,
    summary: bioLines(kept.summary),
    prices: priceRows(kept.options.map((o, i) => ({ key: String(i), label: o.label, price: o.price, askable: true })), t),
    people: peopleLine(kept.people, t),
    said: [title, level].filter(Boolean).join(', '),
  };
}

// ---- A save, and a picked picture, in words ----

/** Why a program was not saved: the shared rule's reasons, and this phone's own. */
export type FormWhy = 'not' | 'gone' | 'title' | 'options' | 'picture' | 'refused' | 'offline' | 'busy';

/** Why it was not saved, as the line over the buttons says it. */
export function formTrouble(why: FormWhy, t: T): string {
  if (why === 'offline') return t('offlineError');
  if (why === 'busy') return t('changePending');
  if (why === 'title') return t('cwNeedTitle');
  if (why === 'options') return t('cwNeedOption');
  if (why === 'gone') return t('cpDeskGone');
  if (why === 'not') return t('coNotCoachMe');
  if (why === 'picture') return t('cwPosterBad');
  return t('coSaveFailed');
}

/** Why a picked picture was not taken (V1's two lines): too large however small it is written, or none that can be read. */
export const pickTrouble = (why: 'big' | 'bad', t: T): string => t(why === 'big' ? 'cwPosterBig' : 'cwPosterBad');

/** What the page under the form says once the program is saved (V1's two toasts). */
export const savedLine = (active: boolean, t: T): string => t(active ? 'cpPublished' : 'cpSavedHidden');
