// What the club hub reads of its own: the news (news/, the items an admin
// writes). The member's food order on the hub is read with the other orders
// (data/orders.ts). The home reads the newest of the news too, for its
// banner, and the sponsor's banner (sponsor, one record an admin writes).
import { limitToLast, onValue, orderByKey, query, ref } from 'firebase/database';
import type { NewsItem } from '../club/club-model';
import { db } from './firebase';

/** The news as it is kept, each piece with the key it is kept under. */
const itemsOf = (kept: unknown) => Object.entries((kept as Record<string, object> | null) || {}).map(([id, v]) => ({ ...(v as object), id }) as NewsItem);

/** The club's news, every piece of it, live. */
export function onNews(cb: (items: NewsItem[]) => void) {
  return onValue(
    ref(db, 'news'),
    snap => cb(itemsOf(snap.val())),
    // Not readable just now: the hub shows what it has (nothing, at first).
    () => cb([]),
  );
}

/**
 * The newest `count` pieces of the club's news, live — for the home's
 * banner, which shows a few and need not be sent every piece the club
 * keeps, with the picture stored in each. The newest are the last by their
 * keys: a piece's key begins with the moment it was made (V1's admin page
 * and the console's both write it so), and the database hands over the last
 * so many by key with no index to add. Not readable just now: none.
 */
export function onLatestNews(count: number, cb: (items: NewsItem[]) => void) {
  return onValue(query(ref(db, 'news'), orderByKey(), limitToLast(count)), snap => cb(itemsOf(snap.val())), () => cb([]));
}

/**
 * The sponsor's banner as it is kept, live: the record as it stands — which
 * the home reads soundly (home/banner-model.ts: sponsorStrip) — or null
 * where there is none, and where it cannot be read just now: the home then
 * shows no banner.
 */
export function onSponsor(cb: (raw: unknown) => void) {
  return onValue(ref(db, 'sponsor'), (snap) => cb(snap.val() as unknown), () => cb(null));
}
