// What GHIN said of a member: ghin/{id} (the index) and ghinScores/{id}
// (the scores it is worked out from). The server writes both every night;
// the rules let a signed-in member read their own.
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
