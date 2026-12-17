// Other members, as far as a screen needs them: the public half of a few
// records by id, and who follows whom, kept the way V1 keeps it:
//   follows/{me}/{them}: true   and   followers/{them}/{me}: true
// The public list is read whole in two places only, and kept ten minutes:
// to find a member by name (the picker), and for the members' list (17),
// which is that list (the plan's «өгөгдөл унших арга»: the database has no
// index to read it in parts by).
// The member's own page (19) reads the member's own public record afresh
// (loadOwnRecord): what they changed a moment ago is to show there. And
// once they have changed it on the app's own form (20), what is kept here
// of it is let go of (forgetOwnRecord).
// Four things here read from the private half too, each for one purpose:
// loadBookingPeople, for the club's booking; loadCoachPhone, the one number
// a member is shown: their coach's, when a lesson is too late to cancel in
// the app, and when they have asked to join a program; loadPlayerPhones,
// the numbers a coach is shown on their own desk: those of the members who
// booked a lesson with them or asked to join one of their programs; and
// loadBank, the bank details of the one member whose account the viewer
// asked to see.
import { get, onValue, ref, update } from 'firebase/database';
import { isAddress } from '@ubgolf/core/member-coaching';
import { followWrites } from '@ubgolf/core/member-list';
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

// How long a read a page cannot be drawn without is waited for before it is given up.
const SURE_WAIT_MS = 30 * 1000;

/**
 * The public records of these members, for a page that cannot be drawn
 * without them: every id answers, with its record or with null for a member
 * who has none. A record that cannot be read fails the whole read — unless
 * it was read before, however long ago: an old name is better than a page
 * that is not there.
 */
export function loadMembersSurely(ids: string[], now = Date.now()): Promise<Record<string, PublicMember | null>> {
  const want = [...new Set(ids.filter(Boolean))];
  return within(SURE_WAIT_MS, Promise.all(want.map(async (id) => {
    const hit = cache.get(id);
    if (hit && now - hit.at < KEEP_MS) return;
    try {
      const snap = await get(ref(db, `users/${id}`));
      cache.set(id, { at: now, member: snap.exists() ? ({ ...(snap.val() as object), id } as PublicMember) : null });
    } catch (err) {
      if (!hit) throw err;
    }
  }))).then(() => Object.fromEntries(want.map(id => [id, cache.get(id)?.member ?? null])));
}

/**
 * A member's own public record as the database holds it now — not the copy
 * the session took when the app was opened, and not one kept here: for
 * their own page (19), where a name, a gender or a GHIN® number changed a
 * moment ago on V1's form is to show. null for a member who has no record.
 * The page reads it soundly itself (@ubgolf/core/member-profile). A read
 * that cannot be made fails, and is not waited for longer than half a
 * minute.
 */
export function loadOwnRecord(memberId: string): Promise<unknown> {
  if (!isAddress(memberId)) return Promise.reject(new Error('no such member'));
  return within(SURE_WAIT_MS, get(ref(db, `users/${memberId}`))).then(snap => (snap.exists() ? snap.val() as unknown : null));
}

/**
 * The member has just changed their own record (20 · Тохиргоо): what is
 * kept here of it — their public record, and the whole list it stands in —
 * is let go of, so that the next screen that needs either reads it anew
 * and shows the name they have now.
 */
export function forgetOwnRecord(memberId: string) {
  cache.delete(memberId);
  directory = null;
}

const phones = new Map<string, { at: number; phone: unknown }>();

/**
 * A member's phone number as it is kept, or '' where there is none: read by
 * itself and nothing else of their private half, and kept ten minutes. One
 * that cannot be read just now is the one read before, or none.
 */
async function loadPhone(memberId: string, now: number): Promise<unknown> {
  const hit = phones.get(memberId);
  if (hit && now - hit.at < KEEP_MS) return hit.phone;
  try {
    const snap = await within(SURE_WAIT_MS, get(ref(db, `userPrivate/${memberId}/phone`)));
    const phone: unknown = snap.exists() ? snap.val() : '';
    phones.set(memberId, { at: now, phone });
    return phone;
  } catch {
    return hit ? hit.phone : '';
  }
}

/**
 * A coach's phone number as it is kept, or '' where there is none — what a
 * member is shown of their coach's private half: under a lesson that is too
 * late to cancel in the app, and beside a program they have asked to join,
 * so that they can reach the coach (V1's pages show it there too). It is
 * read by itself, only when such a lesson or such a request is on the page,
 * and kept ten minutes. One that cannot be read just now is none: the line
 * stands without a number.
 */
export function loadCoachPhone(coachId: string, now = Date.now()): Promise<unknown> {
  return loadPhone(coachId, now);
}

/**
 * The phone numbers of the members a coach's own desk names (16d) — those
 * who booked a lesson still to come, and those who asked to join one of the
 * coach's programs — each as it is kept, '' where there is none: so that
 * the coach can reach them (V1's desk shows them there too). Each is read
 * by itself, only while the desk is looked at, and kept ten minutes; one
 * that cannot be read just now is none, and its row stands without a
 * number. An id that cannot stand in an address is asked nothing about.
 */
export function loadPlayerPhones(ids: string[], now = Date.now()): Promise<Record<string, unknown>> {
  const want = [...new Set(ids.filter(id => isAddress(id)))];
  return Promise.all(want.map(id => loadPhone(id, now))).then(read => Object.fromEntries(want.map((id, i) => [id, read[i]])));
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

/**
 * Follow a member, or stop following them: both places in one write, both
 * or neither (@ubgolf/core/member-list: followWrites; V1 writes the two side
 * by side). It is REAL the moment it is sent — the other member's followers
 * change with it — so it is not to be tried against a real member. Refused
 * here, with nothing sent, for oneself and for an id that cannot stand in an
 * address.
 */
function setFollowing(memberId: string, otherId: string, on: boolean): Promise<void> {
  const writes = followWrites(memberId, otherId, on) as Record<string, true | null> | null;
  return writes ? update(ref(db), writes) : Promise.reject(new Error('nobody to follow'));
}

export const follow = (memberId: string, otherId: string) => setFollowing(memberId, otherId, true);
export const unfollow = (memberId: string, otherId: string) => setFollowing(memberId, otherId, false);

/** Who follows this member, read once (V1: store.getFollowerIds). */
export async function loadFollowerIds(memberId: string): Promise<string[]> {
  const snap = await get(ref(db, `followers/${memberId}`));
  return snap.exists() ? Object.keys(snap.val() as object) : [];
}

// Finding a member by name, to invite them, and the members' list. The
// database has no index to search names by, so the public list is read whole
// — but only when a name is first searched or the list is opened, and then
// kept ten minutes (V1 reads it on every visit to either page). With an
// index — a change to the database rules — this can ask for the matching few
// alone.
let directory: { at: number; promise: Promise<unknown> } | null = null;

/**
 * users/ as the database hands it over: for the members' list, which reads
 * it soundly itself (@ubgolf/core/member-list: soundMembers).
 */
export function loadDirectoryRaw(now = Date.now()): Promise<unknown> {
  if (directory && now - directory.at < KEEP_MS) return directory.promise;
  const promise: Promise<unknown> = get(ref(db, 'users'))
    .then(snap => (snap.exists() ? snap.val() as unknown : null))
    // A read that failed is not kept: the next asking reads again. A later read that is already on its way stays.
    .catch((err) => { if (directory?.promise === promise) directory = null; throw err; });
  directory = { at: now, promise };
  return promise;
}

export function loadDirectory(now = Date.now()): Promise<PublicMember[]> {
  return loadDirectoryRaw(now).then(raw => Object.entries((raw as Record<string, object>) || {}).map(([id, m]) => ({ ...m, id }) as PublicMember));
}

/** What is kept of a member's bank: only the places that hold something. */
export type BankKept = { bankName?: unknown; bankAccount?: unknown; bankIban?: unknown };
const BANK_PLACES = ['bankName', 'bankAccount', 'bankIban'] as const;

/**
 * A member's bank details as they are kept — the bank's name, the account
 * number and the IBAN, each read by itself and nothing else of the private
 * half — for the one member whose account the viewer asked to see on the
 * members' list (17). V1 reads every member's whole private half for its
 * list; the app reads these three places of one member, at the press.
 * Nothing is kept: every asking reads again, so an account just corrected
 * is the one shown. A read that cannot be made fails, and is not waited for
 * longer than half a minute.
 */
export function loadBank(memberId: string): Promise<BankKept> {
  if (!isAddress(memberId)) return Promise.reject(new Error('no such member'));
  return within(SURE_WAIT_MS, Promise.all(BANK_PLACES.map(place => get(ref(db, `userPrivate/${memberId}/${place}`)))))
    .then(snaps => Object.fromEntries(BANK_PLACES.flatMap((place, i) => (snaps[i].exists() ? [[place, snaps[i].val() as unknown]] : []))) as BankKept);
}
