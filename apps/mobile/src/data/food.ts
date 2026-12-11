// The restaurant's menu and its tables, read live from where V1 keeps them
// (menu/, tables/), and a food order written where V1's checkout writes one
// (orders/{id}; src/store.js: createOrder).
//
// What is read is handed over as the database gives it: the rules read it
// soundly (@ubgolf/core/food-order, soundMenu and soundTables).
//
// An order is REAL the moment it is written. It is saved as paid at the
// clubhouse, so the kitchen has it at once: the kitchen's own app sounds for
// it and the cooks start on it. The app has no test database.
import { onValue, ref, set } from 'firebase/database';
import { db } from './firebase';

/** The menu, live. `failed` is told once if it cannot be read, and nothing after that. */
export function onMenu(cb: (menu: unknown) => void, failed: () => void) {
  return onValue(ref(db, 'menu'), snap => cb(snap.val()), () => failed());
}

/** The restaurant's tables, live. `failed` as for the menu. */
export function onTables(cb: (tables: unknown) => void, failed: () => void) {
  return onValue(ref(db, 'tables'), snap => cb(snap.val()), () => failed());
}

/** An order as the shared rule makes it (newOrder): V1's record, with its key for an id. */
export type OrderRecord = { id: string; [k: string]: unknown };

/**
 * Save an order under its own key, as V1's store does. Resolves once the
 * database has taken it, and rejects when the database refuses. With no
 * connection it does neither: the order waits, and is sent when the
 * connection is back — so whoever asks checks for a connection first
 * (data/connection.ts), and says so when the answer is slow.
 */
export function saveOrder(order: OrderRecord): Promise<void> {
  return set(ref(db, `orders/${order.id}`), order);
}
