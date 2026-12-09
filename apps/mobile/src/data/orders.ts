// The food orders, read from where V1 keeps them (orders/): the newest of
// them for the member's list (15), those of the last hours for the hub (13),
// and one by its key for its own page. Nothing here writes: an order is made
// by the checkout (data/food.ts).
//
// V1's «Миний захиалга» reads every order there has ever been and picks the
// member's own out on the phone. The app does not: an order's key is the
// moment it was made ('o_<ms>_…'), so the database can hand over the newest
// so many, or those from a moment on, by key alone — a read it answers with
// no index to add. What comes back is still the club's orders of that
// stretch (the database has no way to ask for one member's without an
// index, which is a change to its rules); the rule keeps the member's own
// (@ubgolf/core/member-orders) and the rest is dropped.
//
// What is read is handed over as the database gives it — a map of key to
// record, or nothing — and the rule reads it soundly.
import { limitToLast, onValue, orderByKey, query, ref, startAt } from 'firebase/database';
import { orderKeyFrom } from '@ubgolf/core/member-orders';
import { db } from './firebase';

/**
 * The newest `count` orders, live. `failed` is told once if they cannot be
 * read, and nothing after that.
 */
export function onOrdersLast(count: number, cb: (orders: unknown) => void, failed: () => void) {
  return onValue(query(ref(db, 'orders'), orderByKey(), limitToLast(count)), snap => cb(snap.val()), () => failed());
}

/**
 * The orders made since `sinceMs`, live for as long as the hub is looked
 * at. Not readable just now: the hub shows none.
 */
export function onOrdersSince(sinceMs: number, cb: (orders: unknown) => void) {
  return onValue(
    query(ref(db, 'orders'), orderByKey(), startAt(orderKeyFrom(sinceMs))),
    snap => cb(snap.val()),
    () => cb(null),
  );
}

/**
 * One order by its key, live; nothing where there is none. `failed` as for
 * the list.
 *
 * `id` must be a key and nothing more (orders-model.ts: orderId): a slash
 * in it would address a place inside another record.
 */
export function onOrder(id: string, cb: (order: unknown) => void, failed: () => void) {
  return onValue(ref(db, `orders/${id}`), snap => cb(snap.val()), () => failed());
}
