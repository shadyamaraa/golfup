// The member's own details (20 · Тохиргоо): both halves of their record,
// read afresh for the form to open on; every member's public record, read
// afresh when another username is taken; the one write a save makes; and
// the server's setting of a new password.
//
// A save is REAL the moment it is sent: it changes the member's record for
// every screen and for V1, the club's booking is given the code it sets,
// and a new password is the one the member signs in with from then on. None
// of it is to be tried against a real member: tests and the browser harness
// put stand-ins in this file's place.
import { get, ref, update } from 'firebase/database';
import { isAddress } from '@ubgolf/core/member-coaching';
import { PRIVATE_PLACES, PUBLIC_PLACES } from '@ubgolf/core/member-settings';
import { db } from './firebase';
import { callAsMember } from './functions';
import { within } from './within';

// How long a reading the form cannot do without is waited for before it is given up.
const WAIT_MS = 30 * 1000;

const read = (path: string) => get(ref(db, path)).then(snap => (snap.exists() ? snap.val() as unknown : null));

/**
 * users/{id} and userPrivate/{id} as the database holds them now — not the
 * copy the session took, and not one kept anywhere: the form opens on what
 * is there. Each is null where there is none. The form reads them soundly
 * itself (@ubgolf/core/member-settings). A reading that cannot be made
 * fails, and is not waited for longer than half a minute.
 */
export function loadOwnHalves(memberId: string): Promise<{ pub: unknown; priv: unknown }> {
  if (!isAddress(memberId)) return Promise.reject(new Error('no such member'));
  return within(WAIT_MS, Promise.all([read(`users/${memberId}`), read(`userPrivate/${memberId}`)])).then(([pub, priv]) => ({ pub, priv }));
}

/**
 * users/ whole, as it is now, to hold a username against everybody else's
 * (V1's form reads the same at every save; here it is read only where the
 * member takes another username). Not the list kept ten minutes for the
 * members' list (data/members.ts): a name somebody took a minute ago is
 * taken. The database has no index to ask for one name by.
 */
export function loadUsersNow(): Promise<unknown> {
  return within(WAIT_MS, read('users'));
}

const PLACES: Record<string, readonly string[]> = { users: PUBLIC_PLACES, userPrivate: PRIVATE_PLACES };

/**
 * The one write of a save: the changed places of the member's two records,
 * both halves at once, both or neither (member-settings.js: settingsWrites).
 * Nothing else can be written through here: a write that names another
 * member, or a place the form does not set — a role, a hold — is refused
 * with nothing sent. It is not waited for: the database's client makes a
 * write whenever the connection allows, so a save asks first whether there
 * is one (data/connection.ts).
 */
export function writeOwnHalves(memberId: string, writes: Record<string, unknown>): Promise<void> {
  if (!isAddress(memberId)) return Promise.reject(new Error('no such member'));
  const paths = Object.keys(writes);
  const own = (path: string) => {
    const [half, id, place, ...deeper] = path.split('/');
    return id === memberId && deeper.length === 0 && Object.hasOwn(PLACES, half) && PLACES[half].includes(place);
  };
  if (!paths.length || !paths.every(own)) return Promise.reject(new Error('not a place of the member\'s own details'));
  return update(ref(db), writes);
}

/**
 * The server sets the password of the member this phone is signed in as
 * (V1's store.js: setMemberPassword): nobody else is named, so nobody
 * else's can be set from here. Rejects with the server's refusal
 * (data/functions.ts: FnError). REAL: the member signs in with it from
 * then on.
 */
export async function setOwnPassword(password: string): Promise<void> {
  await callAsMember('setPassword', { password });
}
