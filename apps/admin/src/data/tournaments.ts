// What «Тэмцээнүүд» stands on: tournaments/, read whole for the list and
// one at a time, watched, for the editor; and users/ and ghin/ for the
// people a roster is picked from.
//
// The writes are REAL: the member site and the app show a tournament as it
// is stored, its flights' tee times are sent to the players by the server
// when they change (functions: spScheduleChanged), and a status or a draw
// changes what a player can enter. Never read or write the real
// tournaments from a dev container: try the page on the database emulator.
//
// What may be written is the page's to say (src/model/tournaments.ts,
// tournament-draft.ts): every change of a tournament that exists names the
// places it changes and nothing else, so that a stroke being entered on the
// course is never written over. A whole record is written once, when it is
// made.
//
// The database takes a tournament from a listed device alone (mpDevices),
// as it does V1's admin page (src/store.js: ensureDeviceAccess), so the
// console lists itself first, under the signed-in member's own identity,
// and once more where a write is refused. With no connection a read and a
// write wait for it (src/data/pending.ts).
import { get, onValue, ref, set, update } from 'firebase/database';
import { deviceRegistration, isRefusal } from '@ubgolf/core/device-access';
import { soundCopy } from '@ubgolf/core/sound-copy';
import { changeOf, type RowChange, type RowSeen } from '../model/tournaments';
import { childrenOf } from './change';
import { auth, db } from './firebase';
import { untilStored } from './pending';
import type { Member } from './session';

/** Everything under tournaments/, the deleted ones too, as the database has it now. */
export async function readTournaments(): Promise<unknown> {
  return childrenOf(await get(ref(db, 'tournaments')));
}

/** Hands over one tournament as the database has it (null: none), at once and at every change; `failed` when it cannot be read. Hands back the way to stop. */
export function watchTournament(id: string, cb: (raw: unknown) => void, failed: (e: unknown) => void): () => void {
  return onValue(ref(db, `tournaments/${id}`), snap => cb(snap.val()), failed);
}

/** The members, and what GHIN last said of each; null for the second where it cannot be read, which takes nothing from the first. */
export async function readPeople(): Promise<{ users: unknown; ghin: unknown }> {
  const [users, ghin] = await Promise.all([
    get(ref(db, 'users')).then(childrenOf),
    get(ref(db, 'ghin')).then(childrenOf, () => null),
  ]);
  return { users, ghin };
}

// The identity this browser has been listed under since the console was opened.
let listedAs: string | null = null;

/** List this browser for the member, where the list does not have it yet; `again` asks even where it is known to. */
async function listDevice(member: Member, again = false): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('not signed in');
  const as = `${uid} ${member.id}`;
  if (listedAs === as && !again) return;
  const at = ref(db, `mpDevices/${uid}`);
  const entry = deviceRegistration(soundCopy((await get(at)).val()) ?? null, member, Date.now());
  if (entry) await set(at, entry);
  listedAs = as;
}

/** A write to a tournament, from a listed device: one that is refused is tried once more after listing again, as V1 does (store.js: withDeviceAccess). */
function asListed(member: Member, write: () => Promise<void>): Promise<void> {
  return untilStored(async () => {
    await listDevice(member);
    try {
      await write();
    } catch (e) {
      if (!isRefusal(e)) throw e;
      listedAs = null;
      await listDevice(member, true);
      await write();
    }
  });
}

/** The key a new tournament is kept under: V1's own way of making one (store.js: saveTournament). */
export const newTournamentId = () => `tn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

/** Store a tournament that is not there yet, whole. Asked again with the same id it stores the same record, not a second one. */
export const createTournament = (member: Member, id: string, record: Record<string, unknown>): Promise<void> => (
  asListed(member, () => set(ref(db, `tournaments/${id}`), { ...record, id, updatedAt: Date.now() }))
);

/** Change the places of a tournament that `patch` names (null takes one away), all of them or none. Rejects where the database refuses. */
export const changeTournament = (member: Member, id: string, patch: Record<string, unknown>): Promise<void> => (
  asListed(member, () => update(ref(db, `tournaments/${id}`), { ...patch, updatedAt: Date.now() }))
);

/** What a change from the list came to: stored; left alone, because what it changes had been changed meanwhile; or the tournament is gone. */
export type RowChanged = 'stored' | 'changed' | 'gone';

/**
 * A change made from a row of the list. The list is read once and can stand
 * open for hours, so the places the change is about are read again first,
 * and nothing is stored where they are not what the row showed. `now` is
 * what stands there after it.
 */
export async function changeRow(member: Member, id: string, seen: RowSeen, change: RowChange): Promise<{ came: RowChanged; now: RowSeen | null }> {
  const at = (key: string) => get(ref(db, `tournaments/${id}/${key}`)).then(s => s.val() as unknown);
  const [there, status, homeHidden, deletedAt] = await Promise.all([at('id'), at('status'), at('homeHidden'), at('deletedAt')]);
  if (there === null) return { came: 'gone', now: null };
  const now: RowSeen = { status, homeHidden, deletedAt };
  const patch = changeOf(seen, now, change, Date.now());
  if (!patch) return { came: 'changed', now };
  await changeTournament(member, id, patch);
  return { came: 'stored', now: { ...now, ...patch } };
}
