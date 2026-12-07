// What the club hub reads: the news (news/, a handful of items an admin
// writes) and the food orders of the last hours (orders/).
//
// V1's «Миний захиалга» reads every order there has ever been and picks the
// member's own out on the phone. The hub does not: an order's key is the
// moment it was made ('o_<ms>_…'), so it asks for the keys from a few hours
// back and on — a read the database answers by key, with no index to add.
// What comes back is still everyone's orders of those hours (the database
// has no way to ask for one member's without an index, which is a change to
// its rules); the model keeps the member's own and the rest is dropped.
import { onValue, orderByKey, query, ref, startAt } from 'firebase/database';
import { orderKeyFrom, type NewsItem, type Order } from '../club/club-model';
import { db } from './firebase';

/** The club's news, live. */
export function onNews(cb: (items: NewsItem[]) => void) {
  return onValue(
    ref(db, 'news'),
    (snap) => {
      const data = (snap.val() as Record<string, object> | null) || {};
      cb(Object.entries(data).map(([id, v]) => ({ ...(v as object), id }) as NewsItem));
    },
    // Not readable just now: the hub shows what it has (nothing, at first).
    () => cb([]),
  );
}

/** The orders made since `sinceMs`, live for as long as the hub is looked at. */
export function onOrdersSince(sinceMs: number, cb: (orders: Order[]) => void) {
  return onValue(
    query(ref(db, 'orders'), orderByKey(), startAt(orderKeyFrom(sinceMs))),
    (snap) => {
      const data = (snap.val() as Record<string, object> | null) || {};
      cb(Object.entries(data).map(([id, v]) => ({ ...(v as object), id }) as Order));
    },
    () => cb([]),
  );
}
