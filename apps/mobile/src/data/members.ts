// Other members, as far as a screen needs them: the public half of a few
// records by id (never the whole list — the plan's «өгөгдөл унших арга»),
// and who follows whom, kept the way V1 keeps it:
//   follows/{me}/{them}: true   and   followers/{them}/{me}: true
// One thing here reads the private half too, and only for the club's
// booking: loadBookingPeople.
import { get, onValue, ref, remove, set } from 'firebase/database';
import { mergeMember } from '@ubgolf/core/member-record';
import { db } from './firebase';
import { within } from './within';

export type PublicMember = {
  id: string;
  username?: string;
  firstName?: string;
  lastName?: string;
  fullName?: string;
  name?: string;
  avatar?: string;
  [k: string]: unknown;
};

// A name changes rarely: one read per member per ten minutes is plenty.
const KEEP_MS = 10 * 60 * 1000;
const cache = new Map<string, { at: number; member: PublicMember | null }>();

/** The public records of these members. A member who is gone is simply absent. */
export async function loadMembers(ids: string[], now = Date.now()): Promise<Record<string, PublicMember>> {
  const want = [...new Set(ids.filter(Boolean))];
  await Promise.all(want.map(async (id) => {
    const hit = cache.get(id);
    if (hit && now - hit.at < KEEP_MS) return;
    try {
      const snap = await get(ref(db, `users/${id}`));
      cache.set(id, { at: now, member: snap.exists() ? ({ ...(snap.val() as object), id } as PublicMember) : null });
    } catch {
      // Not read just now: the screen shows the name the game carries, and asks again next time.
    }
  }));
  const out: Record<string, PublicMember> = {};
  for (const id of want) { const m = cache.get(id)?.member; if (m) out[id] = m; }
  return out;
}

// How long the records for a booking are waited for before the sending is given up.
const BOOKING_PEOPLE_WAIT_MS = 30 * 1000;

/**
 * Both halves of these members' records, read now, for one purpose: the list
 * of players a tee-time booking is sent (data/roster.ts). The club knows a
 * seat by its phone number — the member's price and a payment already made
 * hang on it — so this is the one place the app reads another member's
 * private half, as V1's game page does, and nothing read here is shown or
 * kept. Unlike loadMembers, a record that cannot be read is an error: a list
 * sent with a number missing would be worse than no list. A member whose
 * record is gone is simply absent.
 */
export function loadBookingPeople(ids: string[]): Promise<Record<string, PublicMember & { phone?: string }>> {
  const want = [...new Set(ids.filter(Boolean))];
  return within(BOOKING_PEOPLE_WAIT_MS, Promise.all(want.map(async (id) => {
    const [pub, priv] = await Promise.all([get(ref(db, `users/${id}`)), get(ref(db, `userPrivate/${id}`))]);
    return pub.exists() ? { ...(mergeMember(pub.val(), priv.exists() ? priv.val() : null) as object), id } as PublicMember : null;
  }))).then(read => Object.fromEntries(read.filter((m): m is PublicMember => !!m).map(m => [m.id, m])));
}

/** Who this member follows, live: { theirId: true }. */
export function onFollows(memberId: string, cb: (follows: Record<string, boolean>) => void) {
  return onValue(ref(db, `follows/${memberId}`), snap => cb((snap.val() as Record<string, boolean>) || {}));
}

/** Who follows this member, live: { theirId: true }. */
export function onFollowers(memberId: string, cb: (followers: Record<string, boolean>) => void) {
  return onValue(ref(db, `followers/${memberId}`), snap => cb((snap.val() as Record<string, boolean>) || {}));
}

export async function follow(memberId: string, otherId: string) {
  await Promise.all([
    set(ref(db, `follows/${memberId}/${otherId}`), true),
    set(ref(db, `followers/${otherId}/${memberId}`), true),
  ]);
}

export async function unfollow(memberId: string, otherId: string) {
  await Promise.all([
    remove(ref(db, `follows/${memberId}/${otherId}`)),
    remove(ref(db, `followers/${otherId}/${memberId}`)),
  ]);
}

/** Who follows this member, read once (V1: store.getFollowerIds). */
export async function loadFollowerIds(memberId: string): Promise<string[]> {
  const snap = await get(ref(db, `followers/${memberId}`));
  return snap.exists() ? Object.keys(snap.val() as object) : [];
}

// Finding a member by name, to invite them. The database has no index to
// search names by, so the public list is read whole — but only when a name
// is first searched, and then kept ten minutes (V1 reads it on every visit
// to its create page). With an index — a change to the database rules —
// this can ask for the matching few alone.
let directory: { at: number; promise: Promise<PublicMember[]> } | null = null;

export function loadDirectory(now = Date.now()): Promise<PublicMember[]> {
  if (directory && now - directory.at < KEEP_MS) return directory.promise;
  const promise = get(ref(db, 'users'))
    .then(snap => Object.entries((snap.val() as Record<string, object>) || {}).map(([id, m]) => ({ ...m, id }) as PublicMember))
    .catch((err) => { directory = null; throw err; });
  directory = { at: now, promise };
  return promise;
}
