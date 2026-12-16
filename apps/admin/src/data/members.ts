// users/ for «Гишүүд, эрх»: read whole, as V1's admin page reads it
// (store.js: loadAllUsers), and kept up to date while the page is open; and
// one member's role or status changed (src/model/members.ts says what a
// change is). REAL writes: a role opens or shuts the console and V1's admin
// page to a member, and a member on hold cannot sign in; the console closes
// on them at once (src/data/session.ts watches the member). Never read or
// write the real users from a dev container: try the page with a stand-in
// for this module.
//
// A change is one word written at users/{id}/role or users/{id}/status,
// and nothing else of the record is sent: the database rules take those two
// from an admin's own sign-in alone. It is a transaction on that one word
// (src/data/change.ts), so the page's rule decides on what the server holds
// then whether the change still goes in.
import { onValue, ref, type DatabaseReference } from 'firebase/database';
import { isAddress } from '@ubgolf/core/member-coaching';
import { leftover, type MemberField } from '../model/members';
import { sameValue } from '../model/news';
import { change, type Change } from './change';
import { db } from './firebase';
import { untilStored } from './pending';

/** Hands over users/ as the database has it, at once and at every change; `failed` when it cannot be read. Hands back the way to stop. */
export function onMembers(cb: (raw: unknown) => void, failed: (e: unknown) => void): () => void {
  return onValue(ref(db, 'users'), snap => cb(snap.val()), failed);
}

/**
 * What a change came to: stored; left alone, because the word had been
 * changed meanwhile; or the member's record is gone.
 */
export type MemberChanged = 'stored' | 'changed' | 'gone';

/**
 * What a place holds now, asked once. Where the page still watches the
 * members, the SDK answers from what the server has told it of them, and
 * the server tells of a write before it answers the write. Where nothing
 * watches, the server is asked, and waited for where there is no connection.
 */
function valueAt(at: DatabaseReference): Promise<unknown> {
  let stop = () => {};
  return new Promise<unknown>((resolve, reject) => { stop = onValue(at, snap => resolve(snap.val()), reject); }).finally(() => stop());
}

/**
 * Change the role or the status of the member `id`, as the admin `by`: `to`
 * decides on the word the server holds now (src/model/news.ts: ifSeen).
 * Rejects where the database refuses.
 *
 * A word written where the member's record was deleted a moment before
 * would make a record of that word alone. Where one word is written the
 * rest of the record cannot be asked about, so the record is looked at
 * after the change, and a word left standing by itself is taken out again:
 * the member is gone, and nothing is stored.
 */
export function changeMember(by: string, id: string, field: MemberField, to: Change): Promise<MemberChanged> {
  if (!isAddress(id) || id === by || (field !== 'role' && field !== 'status')) return Promise.reject(new Error('not a member to change'));
  const at = ref(db, `users/${id}/${field}`);
  // The page watches users/ while it changes it: it is told of the change once it is stored.
  const quietly = { applyLocally: false };
  return untilStored(async () => {
    const done = await change(at, to, quietly);
    if (!done.stored) return 'changed';
    if (!leftover(await valueAt(ref(db, `users/${id}`)))) return 'stored';
    await change(at, current => (sameValue(current ?? null, done.value ?? null) ? null : undefined), quietly);
    return 'gone';
  });
}
