// Coaching as a member meets it (16, 16b, 16c), where V1 keeps it: the
// coaches, their times, the member's lessons and the request to move one,
// the programs and those the member asked to join — each read live — one
// coach's own record and programs for that coach's page; one program, the
// member's request to join it and its poster for that program's page; and
// the one way the app writes there. What a member changes with it is in
// coaching-changes.ts.
//
// What is read is handed over as the database gives it, and the rule reads
// it soundly (@ubgolf/core/member-coaching). A coach's times are read from
// an hour back and not whole: the past ones stay in the database, and a
// time's key is the moment it begins ('s<start>'), so the database hands
// over those from a key on with no index to add (V1 reads every time there
// has ever been).
import { get, onValue, orderByKey, query, ref, startAt, update } from 'firebase/database';
import { slotsFrom } from '@ubgolf/core/member-coaching';
import { db } from './firebase';
import { within } from './within';

type Told = (value: unknown) => void;

/** Every coach's profile, live. `failed` is told once if it cannot be read, and nothing after that. */
export function onCoaches(cb: Told, failed: () => void) {
  return onValue(ref(db, 'coaches'), snap => cb(snap.val()), () => failed());
}

/**
 * One coach's profile, live: the page of that coach is drawn from it, and a
 * coach switched off while it is looked at is seen to be. `failed` as for
 * the coaches; `coachId` a key and nothing more, as for a coach's times.
 */
export function onCoach(coachId: string, cb: Told, failed: () => void) {
  return onValue(ref(db, `coaches/${coachId}`), snap => cb(snap.val()), () => failed());
}

/**
 * One coach's times from an hour before `now` on, live. `now` is the moment
 * by the database's clock: a phone whose own clock is wrong would otherwise
 * ask from the wrong hour. `failed` as for the coaches.
 *
 * `coachId` must be a key and nothing more (member-coaching: isAddress): a
 * slash in it would address a place inside another record.
 */
export function onCoachSlots(coachId: string, now: number, cb: Told, failed: () => void) {
  return onValue(
    query(ref(db, `coachSlots/${coachId}`), orderByKey(), startAt(slotsFrom(now))),
    snap => cb(snap.val()),
    () => failed(),
  );
}

// How long one of a coach's times is asked after before the asking is given up.
const SLOT_WAIT_MS = 10 * 1000;

/**
 * One of a coach's times as the database keeps it — never as a change of
 * this phone's that is still on its way would have it; null where there is
 * none. It rejects when the time cannot be read, or has not answered in
 * SLOT_WAIT_MS. A booking that was not let through asks it, to tell whether
 * the time was taken meanwhile. Both keys must be keys and nothing more.
 */
export function loadCoachSlot(coachId: string, slotId: string): Promise<unknown> {
  return within(SLOT_WAIT_MS, get(ref(db, `coachSlots/${coachId}/${slotId}`)).then(snap => snap.val() as unknown));
}

/** The member's own lessons, live. `failed` as for the coaches. */
export function onLessons(memberId: string, cb: Told, failed: () => void) {
  return onValue(ref(db, `playerLessons/${memberId}`), snap => cb(snap.val()), () => failed());
}

/**
 * The member's request to move one lesson, live; nothing where there is
 * none. The database lets the member read it only while the lesson is
 * theirs, so a read it refuses is a lesson with no request to show.
 */
export function onLessonRequest(coachId: string, slotId: string, cb: Told) {
  return onValue(ref(db, `coachChanges/${coachId}/${slotId}`), snap => cb(snap.val()), () => cb(null));
}

/** Every coach's programs, live — each with its small picture, as V1's list reads them. `failed` as for the coaches. */
export function onCoachPrograms(cb: Told, failed: () => void) {
  return onValue(ref(db, 'coachPrograms'), snap => cb(snap.val()), () => failed());
}

/** One coach's programs, live — each with its small picture, as V1's page of that coach reads them. `failed` as for the coaches. */
export function onProgramsOf(coachId: string, cb: Told, failed: () => void) {
  return onValue(ref(db, `coachPrograms/${coachId}`), snap => cb(snap.val()), () => failed());
}

/** The programs the member asked to join, live. `failed` as for the coaches. */
export function onJoinedPrograms(memberId: string, cb: Told, failed: () => void) {
  return onValue(ref(db, `playerPrograms/${memberId}`), snap => cb(snap.val()), () => failed());
}

/**
 * One program, live — hidden or not: its own page is drawn from it, and a
 * program hidden or changed while it is looked at is seen to be. `failed`
 * as for the coaches; both keys must be keys and nothing more.
 */
export function onProgram(coachId: string, programId: string, cb: Told, failed: () => void) {
  return onValue(ref(db, `coachPrograms/${coachId}/${programId}`), snap => cb(snap.val()), () => failed());
}

/**
 * The member's own request to join one program, live; nothing where there
 * is none. The database lets a member read their own request and nobody
 * else's. `failed` as for the coaches.
 */
export function onProgramRequest(coachId: string, programId: string, memberId: string, cb: Told, failed: () => void) {
  return onValue(ref(db, `coachEnrollments/${coachId}/${programId}/${memberId}`), snap => cb(snap.val()), () => failed());
}

/**
 * One program on the member's own list, live, under the key the list keeps
 * it at (@ubgolf/core/coaching-programs: enrollKey); nothing where it is
 * not there. `failed` as for the coaches.
 */
export function onListedProgram(memberId: string, key: string, cb: Told, failed: () => void) {
  return onValue(ref(db, `playerPrograms/${memberId}/${key}`), snap => cb(snap.val()), () => failed());
}

// How long a program's poster is asked after before the asking is given up.
const POSTER_WAIT_MS = 30 * 1000;

/**
 * A program's poster as it is kept — a picture written out, up to some six
 * hundred thousand letters of it — read once, by itself and only for that
 * program's own page (V1 reads it there too): the lists carry a small
 * picture in its place. Null where there is none. It rejects when the
 * poster cannot be read, or has not answered in POSTER_WAIT_MS.
 */
export function loadPoster(coachId: string, programId: string): Promise<unknown> {
  return within(POSTER_WAIT_MS, get(ref(db, `coachPosters/${coachId}/${programId}`)).then(snap => snap.val() as unknown));
}

/**
 * One write to several places of coaching, all of it or none (V1:
 * store.coachingWrite). It is REAL the moment it is sent: nothing here is to
 * be tried against a lesson somebody has booked.
 */
export function writeCoaching(writes: Record<string, unknown>): Promise<void> {
  return update(ref(db), writes);
}
