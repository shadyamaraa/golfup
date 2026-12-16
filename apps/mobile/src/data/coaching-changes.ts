// The changes a member makes in coaching. On the coaching page (16):
// cancelling a lesson, taking back a request to move one, and taking a
// lesson whose time the coach withdrew off the list — each in V1's order of
// things (@ubgolf/core/member-coaching). From a coach's page (16b): booking
// a lesson, once or week after week; and from a lesson, moving it to
// another of the coach's open times or asking the coach to move it
// (@ubgolf/core/lesson-booking). From a program's page (16c): asking to
// join it at one of its prices, and taking that request back
// (@ubgolf/core/program-joining). All of it is sent through coaching.ts.
//
// Each of them is REAL the moment it is written. A cancel: the booking is
// gone, the time is open to every member again. A booking: the time is
// taken, and no other member can have it. A move: the lesson's time opens
// and another is taken. A request to join a program: the coach has it on
// their desk, and the program is on the member's own list. And after each
// of them, and after a request, the coach is sent a notice the server
// passes on to their phone. The app has no test database: none of this is
// to be tried against a real coach's times, a lesson somebody has booked,
// or a real coach's program.
import { bookLessons, moveLesson } from '@ubgolf/core/lesson-booking';
import { cancelLesson, dropLesson, takeBackRequest } from '@ubgolf/core/member-coaching';
import { joinProgram, leaveProgram } from '@ubgolf/core/program-joining';
import { loadCoachSlot, writeCoaching } from './coaching';
import { connectedWithin } from './connection';
import { sendNotice } from './notifications';

const io = { write: writeCoaching, sendNotice };

/** Refusals of this phone's own: no connection, or another change still on its way. */
export type NotNow = { ok: false; why: 'offline' | 'busy' };
export type Cancelled = Awaited<ReturnType<typeof cancelLesson>> | NotNow;
export type TakenBack = Awaited<ReturnType<typeof takeBackRequest>> | NotNow;
export type Dropped = Awaited<ReturnType<typeof dropLesson>> | NotNow;
export type Booked = Awaited<ReturnType<typeof bookLessons>> | NotNow;
export type Moved = Awaited<ReturnType<typeof moveLesson>> | NotNow;
export type Joined = Awaited<ReturnType<typeof joinProgram>> | NotNow;
export type Left = Awaited<ReturnType<typeof leaveProgram>> | NotNow;

// One change at a time from this phone. A second press while the first is on
// its way is not a second change; the first will be made, however long the
// connection takes. What a coach changes on their own desk goes through
// here too (desk-changes.ts): a member's change and a coach's from one phone
// do not cross.
let changing = false;

export async function oneAtATime<T>(work: () => Promise<T>): Promise<T | NotNow> {
  if (changing) return { ok: false, why: 'busy' };
  changing = true;
  try {
    // A change made with no connection would wait and be made later, unseen.
    if (!(await connectedWithin())) return { ok: false, why: 'offline' };
    return await work();
  } finally {
    changing = false;
  }
}

/** A lesson as the page lists it (coaching-model.ts: HubLesson). */
type Lesson = { key: string; coachId: string | null; slotId: string | null; start: number; gone: boolean; want: number | null };

/**
 * Cancel a lesson: the time opens again and the coach is told (`notice`:
 * the heading and the line they are sent). `now` is the moment by the
 * database's clock, on which the twelve hours are counted.
 */
export function cancel(input: { lesson: Lesson; memberId: string; notice: { title: string; body: string }; now: number }): Promise<Cancelled> {
  return oneAtATime(() => cancelLesson({ io, ...input }));
}

/** Take back a request to move a lesson. Nobody is told. */
export function takeBack(input: { lesson: Lesson; memberId: string }): Promise<TakenBack> {
  return oneAtATime(() => takeBackRequest({ io, ...input }));
}

/** Take a lesson whose time the coach withdrew off the member's own list. Nobody is told. */
export function drop(input: { lesson: Lesson; memberId: string }): Promise<Dropped> {
  return oneAtATime(() => dropLesson({ io, ...input }));
}

// ---- From a coach's page, and from a lesson (16b) ----

/** A time as a coach's page lists it. */
type Time = { id: string; start: number; minutes: number; price: number };
type Notice = { title: string; body: string };

/**
 * How the weeks of a series are written, one after the other. Before every
 * week but the first — which follows the asking every change begins with —
 * the connection is asked after again: a week written with none would wait
 * and be booked whenever the connection is back, unseen. Once there is
 * none, the weeks still to come are not tried: each is told as one that was
 * not booked.
 */
function weekByWeek() {
  let first = true;
  let down = false;
  return async (writes: Record<string, unknown>) => {
    if (!first && !down && !(await connectedWithin())) down = true;
    first = false;
    if (down) throw new Error('offline');
    await writeCoaching(writes);
  };
}

/**
 * Book one of a coach's times, once or for `weeks` weeks running; the coach
 * is told once, of what was booked (`notice` makes the heading and the line
 * from it). `coach`, `hasMember` and `slots` are that coach's record,
 * whether they have a member's record, and their times, as the step reads
 * them at the press; `now` is the moment by the database's clock.
 */
export function book(input: {
  coach: unknown; hasMember: boolean; coachId: string; memberId: string; slots: unknown; slotId: string; weeks: number; note: string; now: number;
  notice: (booked: Time[]) => Notice | null;
}): Promise<Booked> {
  return oneAtATime(() => bookLessons({ io: { write: weekByWeek(), sendNotice, readSlot: loadCoachSlot }, ...input }));
}

/**
 * Move a lesson to the open time `to` names (`as` 'move'), or leave the
 * coach a request to move it — to that open time, or to the moment `to`
 * gives (`as` 'ask'). `as` is what the member was shown the press would do.
 * The coach is told either way (`notice`). `slots` are the coach's times as
 * the step reads them at the press; `now` is the moment by the database's
 * clock, on which the twelve hours are counted.
 */
export function move(input: {
  lesson: Lesson; memberId: string; slots: unknown; to: { slotId: string } | { start: number }; as: 'move' | 'ask'; note: string; now: number;
  notice: (did: 'moved' | 'asked', start: number) => Notice | null;
}): Promise<Moved> {
  return oneAtATime(() => moveLesson({ io: { write: writeCoaching, sendNotice, readSlot: loadCoachSlot }, ...input }));
}

// ---- From a program's page (16c) ----

/**
 * Ask to join a program at the price `shown` names — the place it is kept
 * at, its name and its amount, as the step listed it; the coach is told
 * (`notice`). `coach`, `hasMember`, `program` and `request` are the
 * program's coach, whether they have a member's record, the program and
 * the member's own request to join it, as the step reads them at the
 * press; `now` is the moment by the database's clock.
 */
export function join(input: {
  coach: unknown; hasMember: boolean; program: unknown; request: unknown; coachId: string; programId: string; memberId: string;
  shown: { key: string; label: string; price: number }; note: string; now: number; notice: Notice;
}): Promise<Joined> {
  return oneAtATime(() => joinProgram({ io, ...input }));
}

/**
 * Take a request to join a program back; the coach is told (`notice`).
 * `request` is the member's own request and `entry` the program on their
 * own list, as the page reads them at the press.
 */
export function leave(input: { request: unknown; entry: unknown; coachId: string; programId: string; memberId: string; notice: Notice }): Promise<Left> {
  return oneAtATime(() => leaveProgram({ io, ...input }));
}
