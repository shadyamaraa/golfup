// The three changes a member makes on the coaching page (16): cancelling a
// lesson, taking back a request to move one, and taking a lesson whose time
// the coach withdrew off the list — each in V1's order of things
// (@ubgolf/core/member-coaching), sent through coaching.ts.
//
// A cancel is REAL the moment it is written: the booking is gone, the time
// is open to every member again, and the coach is sent a notice the server
// passes on to their phone. The app has no test database: none of this is to
// be tried against a lesson somebody has booked.
import { cancelLesson, dropLesson, takeBackRequest } from '@ubgolf/core/member-coaching';
import { writeCoaching } from './coaching';
import { connectedWithin } from './connection';
import { sendNotice } from './notifications';

const io = { write: writeCoaching, sendNotice };

/** Refusals of this phone's own: no connection, or another change still on its way. */
export type NotNow = { ok: false; why: 'offline' | 'busy' };
export type Cancelled = Awaited<ReturnType<typeof cancelLesson>> | NotNow;
export type TakenBack = Awaited<ReturnType<typeof takeBackRequest>> | NotNow;
export type Dropped = Awaited<ReturnType<typeof dropLesson>> | NotNow;

// One change at a time from this phone. A second press while the first is on
// its way is not a second change; the first will be made, however long the
// connection takes.
let changing = false;

async function oneAtATime<T>(work: () => Promise<T>): Promise<T | NotNow> {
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
