// What GHIN said of a member: ghin/{id} (the index) and ghinScores/{id}
// (the scores it is worked out from). The server writes both every night;
// the rules let a signed-in member read their own. The members' list (17)
// reads every member's index for a viewer who is shown GHIN® (the trial
// switch): loadGhinIndexes.
import { get, ref } from 'firebase/database';
import { ghinFor } from '@ubgolf/core/ghin';
import { db } from './firebase';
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
