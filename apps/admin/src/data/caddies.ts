// A club's caddies and its days' assignments (src/model/caddies.ts says how
// they are kept), and the games a day's board needs. Kept up to date while a
// page is open. caddies/ is a new node: until the database rules have it,
// every read and write there is refused, and the pages say so.
// Never read or write the real database from a dev container: try the pages
// with a stand-in for this module.
import { onValue, push, ref, serverTimestamp, set, update } from 'firebase/database';
import { db } from './firebase';

type Stop = () => void;

/** caddies/{club}/roster as the database has it, at once and at every change. */
export function onRoster(club: string, cb: (raw: unknown) => void, failed: (e: unknown) => void): Stop {
  return onValue(ref(db, `caddies/${club}/roster`), s => cb(s.val()), failed);
}

/** caddies/{club}/assign/{day}, at once and at every change. */
export function onDay(club: string, day: string, cb: (raw: unknown) => void, failed: (e: unknown) => void): Stop {
  return onValue(ref(db, `caddies/${club}/assign/${day}`), s => cb(s.val()), failed);
}

/** games/, whole, as V1 and the app read it; the model keeps the day's and the club's. */
export function onGames(cb: (raw: unknown) => void, failed: (e: unknown) => void): Stop {
  return onValue(ref(db, 'games'), s => cb(s.val()), failed);
}

export type CaddieFields = { number: number; name: string; phone: string; working: boolean; days: string; note: string };

/** A new caddie on the club's list; hands back their key. */
export async function addCaddie(club: string, fields: CaddieFields): Promise<string> {
  const r = push(ref(db, `caddies/${club}/roster`));
  await set(r, { ...fields, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  return r.key as string;
}

/** A caddie's details changed. */
export function saveCaddie(club: string, id: string, fields: CaddieFields): Promise<void> {
  return update(ref(db, `caddies/${club}/roster/${id}`), { ...fields, updatedAt: serverTimestamp() });
}

/** A caddie off the list: the record stays, marked, so days already assigned still name them. */
export function removeCaddie(club: string, id: string): Promise<void> {
  return update(ref(db, `caddies/${club}/roster/${id}`), { removedAt: serverTimestamp(), updatedAt: serverTimestamp() });
}

/** The caddies a game has that day, and how many it wants; by whom. */
export function saveAssignment(club: string, day: string, gameId: string, value: { count: number; caddies: Record<string, true> }, by: string): Promise<void> {
  return set(ref(db, `caddies/${club}/assign/${day}/${gameId}`), { ...value, by, at: serverTimestamp() });
}
