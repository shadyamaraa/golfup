// The changes a coach makes on their own desk (16d · Миний хуваарь):
// opening times; taking back a time nobody has booked; cancelling a lesson;
// granting a request to move one, or turning it down; saving what they say
// of themselves, where they teach and what a lesson costs; showing a
// program to the members or hiding it; removing one; and taking a member's
// request off one — each by V1's steps (@ubgolf/core/coach-desk); and, from
// the form over the desk (16d · Сургалт нэмэх, Засах), saving a program as
// the form holds it, a new one or one of their own
// (@ubgolf/core/program-form). All of it is sent through coaching.ts, and
// one at a time from this phone (coaching-changes.ts: oneAtATime).
//
// Each of them is REAL the moment it is written. A time opened can be
// booked by any member from then on. A lesson cancelled is gone from the
// member's own list, and one moved is moved there. A program removed takes
// its poster and every request to join it along, and none of that comes
// back. A program saved is what every member reads from then on — its
// name, its words, its prices and its poster — and one saved over is not
// kept as it was. And after a cancel, a request granted or turned down, a
// program removed and a request taken off, each member it touches is sent
// a notice the server passes on to their phone. The app has no test
// database: none of this is to be tried against a real coach's times,
// lessons or programs.
import {
  cancelByCoach, declineRequest, dropRequest, grantRequest, openTimes, removeProgram, removeTime, saveProfile, showProgram,
} from '@ubgolf/core/coach-desk';
import { saveProgram as saveProgramStep } from '@ubgolf/core/program-form';
import { writeCoaching } from './coaching';
import { oneAtATime, type NotNow } from './coaching-changes';
import { sendNotice } from './notifications';

const io = { write: writeCoaching, sendNotice };

type Notice = { title: string; body: string };

/**
 * What every change is checked against before it is sent: the member's own
 * record among the coaches as the desk reads it at the press, and `now`,
 * the moment by the database's clock.
 */
type Own = { coach: unknown; coachId: string; now: number };

/**
 * The day a coach opens times on, as the step holds it: the day and its
 * hours on the phone's own calendar and clock, how long a lesson is, the
 * rest between two, lunch (both hours or neither), for how many weeks the
 * day is repeated — 0 for this day alone — and on which weekdays.
 */
export type DayShape = {
  date: string; from: string; to: string; minutes: number; gap: number; lunchFrom: string; lunchTo: string; weeks: number; days: number[];
};

export type Opened = Awaited<ReturnType<typeof openTimes>> | NotNow;
export type Withdrawn = Awaited<ReturnType<typeof removeTime>> | NotNow;
export type CancelledByCoach = Awaited<ReturnType<typeof cancelByCoach>> | NotNow;
export type Declined = Awaited<ReturnType<typeof declineRequest>> | NotNow;
export type SavedWords = Awaited<ReturnType<typeof saveProfile>> | NotNow;
export type Shown = Awaited<ReturnType<typeof showProgram>> | NotNow;
export type Removed = Awaited<ReturnType<typeof removeProgram>> | NotNow;
export type DroppedRequest = Awaited<ReturnType<typeof dropRequest>> | NotNow;
export type SavedProgram = Awaited<ReturnType<typeof saveProgramStep>> | NotNow;

/**
 * Open the times the shape comes to, in one write. `slots` are the coach's
 * times as the step reads them at the press: a time that has begun, or lies
 * across one the coach already has, is left out and counted.
 */
export function open(input: Own & { slots: unknown; shape: DayShape }): Promise<Opened> {
  return oneAtATime(() => openTimes({ io, ...input }));
}

/** Take back a time nobody has booked. Nothing is asked first, and nobody is told. */
export function withdraw(input: Own & { slots: unknown; bookings: unknown; slotId: string }): Promise<Withdrawn> {
  return oneAtATime(() => removeTime({ io, ...input }));
}

/**
 * Cancel a lesson as its coach: the time opens again and the member is told
 * (`notice`: the heading and the line they are sent). `shown` is who booked
 * it as the row said — null where it named nobody: a lesson that has since
 * become another member's is left alone.
 */
export function cancel(input: Own & {
  slots: unknown; bookings: unknown; changes: unknown; slotId: string; shown: { playerId: string | null }; notice: Notice | null;
}): Promise<CancelledByCoach> {
  return oneAtATime(() => cancelByCoach({ io, ...input }));
}

/** What every answer to a request to move a lesson is made from: the request as the row showed it — who asks, and the moment asked for. */
type Answer = Own & {
  slots: unknown; bookings: unknown; changes: unknown; slotId: string; shown: { playerId: string; want: number }; notice: Notice | null;
};

/**
 * Grant a request to move a lesson: the lesson takes the moment asked for,
 * and the member is told (`notice`). It answers with 'clash' where another
 * lesson is at that moment or lies across it — the rule's own word for that
 * is 'busy', which here is this phone's word for a change still on its way.
 */
export function grant(input: Answer) {
  return oneAtATime(async () => {
    const out = await grantRequest({ io, ...input });
    if (out.ok) return out;
    return { ok: false as const, why: out.why === 'busy' ? 'clash' as const : out.why };
  });
}
export type Granted = Awaited<ReturnType<typeof grant>>;

/** Turn a request to move a lesson down: the lesson stays where it is, and the member is told (`notice`). */
export function decline(input: Answer): Promise<Declined> {
  return oneAtATime(() => declineRequest({ io, ...input }));
}

/**
 * Save what a coach says of themselves, where they teach and what a lesson
 * of each length costs — `input` as it was typed. The prices are for the
 * times opened from then on.
 */
export function save(input: Own & { input: { bio: string; place: string; price30: string; price60: string } }): Promise<SavedWords> {
  return oneAtATime(() => saveProfile({ io, ...input }));
}

/** Show a program to the members (`show` true), or hide it. Nobody is told. */
export function show(input: Own & { programs: unknown; programId: string; show: boolean }): Promise<Shown> {
  return oneAtATime(() => showProgram({ io, ...input }));
}

/**
 * Remove a program whole: its poster and every request to join it go with
 * it, and every member whose request went is told (`notice`). `programs`
 * and `enrollments` are the coach's programs and who asked to join each, as
 * the desk reads them at the press.
 */
export function remove(input: Own & { programs: unknown; enrollments: unknown; programId: string; notice: Notice | null }): Promise<Removed> {
  return oneAtATime(() => removeProgram({ io, ...input }));
}

/** Take the request of the member `playerId` names off a program; they are told (`notice`). */
export function drop(input: Own & {
  programs: unknown; enrollments: unknown; programId: string; playerId: string; notice: Notice | null;
}): Promise<DroppedRequest> {
  return oneAtATime(() => dropRequest({ io, ...input }));
}

/**
 * Save a program as its form holds it, and with it the poster where that
 * changes, in one write. Nobody is told.
 *
 * `program` is what is kept at the program's place, as the form reads it at
 * the press. `fresh`: the form is for a new program, and `programId` the
 * key it was given when it opened — a second press after one that was slow
 * writes the same place, not a second program. `input` is what was typed.
 * `poster`: undefined — it stays as it is kept; null — the program has none
 * from now on; the two pictures of a new one. `show`: whether the members
 * are shown the program.
 */
export function saveProgram(input: Own & {
  program: unknown; programId: string; fresh: boolean;
  input: { title: string; level: string; summary: string; options: { label: string; price: string }[]; people: number };
  poster: { whole: string; small: string } | null | undefined; show: boolean;
}): Promise<SavedProgram> {
  return oneAtATime(() => saveProgramStep({ io, ...input }));
}
