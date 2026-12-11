// What GHIN said of a member: ghin/{id} (the index) and ghinScores/{id}
// (the scores it is worked out from). The server writes both every night;
// the rules let a signed-in member read their own. The members' list (17)
// reads every member's index for a viewer who is shown GHIN® (the trial
// switch): loadGhinIndexes. The member's own page (19) reads the two
// records as they are kept (loadGhinRecords) and, where they are a day old
// or not there, asks the server to read GHIN® again (askGhinIndex,
// askGhinScores); the form for a member's own details (20) asks the server
// who GHIN® has under a number (askGhinGolfer) and, once a new number is
// saved, to read it (askGhinIndex). The three askings are all that reaches
// the real GHIN® service from here.
import { get, ref } from 'firebase/database';
import { ghinDigits, ghinFor } from '@ubgolf/core/ghin';
import { isAddress } from '@ubgolf/core/member-coaching';
import { db } from './firebase';
import { callAsMember } from './functions';
import type { Member } from './session';

export async function loadGhinFor(member: Member) {
  const read = (path: string) => get(ref(db, path)).then(s => (s.exists() ? s.val() : null)).catch(() => null);
  const [hi, scores] = await Promise.all([read(`ghin/${member.id}`), read(`ghinScores/${member.id}`)]);
  return { hi: ghinFor(member, hi), scores: ghinFor(member, scores) };
}

/** The index alone (ghin/{id}), for a screen that shows the number and not the scores behind it. */
export async function loadGhinIndexFor(member: Member) {
  const hi = await get(ref(db, `ghin/${member.id}`)).then(s => (s.exists() ? s.val() : null)).catch(() => null);
  return ghinFor(member, hi);
}

/**
 * ghin/{id} and ghinScores/{id} as the database holds them, null where
 * there is none: for the member's own page (19), which reads them soundly
 * itself (@ubgolf/core/ghin-record) and checks whose number each is about.
 * Unlike loadGhinFor, a record that cannot be read is a failure: the page
 * says so and can ask again, where the home's block simply stands empty.
 */
export function loadGhinRecords(memberId: string): Promise<{ index: unknown; scores: unknown }> {
  if (!isAddress(memberId)) return Promise.reject(new Error('no such member'));
  const read = (path: string) => get(ref(db, path)).then(s => (s.exists() ? s.val() as unknown : null));
  return Promise.all([read(`ghin/${memberId}`), read(`ghinScores/${memberId}`)]).then(([index, scores]) => ({ index, scores }));
}

/**
 * Ask the server to read the member's own Handicap Index® from GHIN® now
 * (V1's store.js: ghinSync): it reads GHIN®, keeps what it said under
 * ghin/{id} and answers with it — null where it answered with nothing. The
 * member is the one the phone is signed in as; nobody else can be named.
 * This asks the REAL GHIN® service through the real server and writes the
 * real database: it is never to be called from a test or a dev container.
 */
export async function askGhinIndex(): Promise<unknown> {
  const out = await callAsMember<{ ghin?: unknown }>('ghinSync');
  return out.ghin ?? null;
}

/**
 * The same for the member's own scoring record (V1's store.js:
 * ghinScoresSync): the scores their index is worked out from, the ones
 * posted since, and how the index moved over the last year. The server
 * keeps it under ghinScores/{id} and answers with it. As real as
 * askGhinIndex, and as little to be tried.
 */
export async function askGhinScores(): Promise<unknown> {
  const out = await callAsMember<{ scores?: unknown }>('ghinScores');
  return out.scores ?? null;
}

/**
 * Ask the server who GHIN® has under a number (V1's store.js: ghinCheck),
 * so that a member sees the number is theirs before they save it. The
 * server looks it up at GHIN® and answers with the golfer — their name,
 * their club, their Handicap Index® — and stores nothing; it answers a
 * member so many times an hour. The form reads the answer soundly itself
 * (@ubgolf/core/ghin-record: soundGolfer). A number that is not seven or
 * eight figures is refused here, with nothing sent. This asks the REAL
 * GHIN® service through the real server: it is never to be called from a
 * test or a dev container.
 */
export function askGhinGolfer(number: string): Promise<unknown> {
  const ghin = ghinDigits(number) as string;
  if (!ghin) return Promise.reject(Object.assign(new Error('not a GHIN number'), { status: 400, code: 'BAD_GHIN' }));
  return callAsMember('ghinGolfer', { ghin });
}

// How long every member's index is kept once read: GHIN's own figures change once a night.
const KEEP_MS = 10 * 60 * 1000;
let indexes: { of: string; at: number; promise: Promise<unknown> } | null = null;

/**
 * ghin/ as the database hands it over, whole: every member's index, for the
 * members' list of a viewer who is shown GHIN® — V1's admin page reads the
 * same (store.loadAllGhin). Read when the list is opened, and kept ten
 * minutes for the member who read it: never handed to another. The list
 * reads it soundly itself (@ubgolf/core/member-list: memberIndexes), and
 * keeps of each record only its index.
 */
export function loadGhinIndexes(memberId: string, now = Date.now()): Promise<unknown> {
  if (indexes && indexes.of === memberId && now - indexes.at < KEEP_MS) return indexes.promise;
  const promise: Promise<unknown> = get(ref(db, 'ghin'))
    .then(snap => (snap.exists() ? snap.val() as unknown : null))
    .catch((err) => { if (indexes?.promise === promise) indexes = null; throw err; });
  indexes = { of: memberId, at: now, promise };
  return promise;
}
