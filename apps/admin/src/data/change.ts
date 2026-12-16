// A change of one record that goes in only where the page's own rule lets
// it, on what the server holds now: what «Мэдээ» and «Меню» write with
// (src/data/news.ts, src/data/food-menu.ts), and how they read a place
// child by child.
//
// Each change is a transaction on the one record it changes, and the page's
// `to` decides there whether its change still goes in (src/model/news.ts:
// ifSeen). With no connection a change neither answers nor fails: it waits,
// and is stored when the connection is back. So is one that was on its way
// when the connection dropped: it is tried again then, and finds its change
// made already or not (src/data/pending.ts, src/data/transact.ts).
import { onValue, type DataSnapshot, type DatabaseReference, type TransactionOptions } from 'firebase/database';
import { untilStored } from './pending';
import { transact } from './transact';

/**
 * What a place holds, child by child. Not the snapshot's own `val()`, which
 * hands the children over as the properties of an object it fills in: a
 * child at the key `__proto__`, a name the language keeps for itself, would
 * become that object's prototype. Such a child is left out here: no page
 * shows it, V1's neither, and the SDK cannot run a transaction at that key.
 */
export function childrenOf(snap: DataSnapshot): unknown {
  if (!snap.hasChildren()) return snap.val();
  const children: [string, unknown][] = [];
  snap.forEach((c) => { if (c.key !== '__proto__') children.push([c.key as string, c.val()]); });
  return Object.fromEntries(children);
}

/** What a record is to be, given what the server holds now (null: nothing); undefined to leave it alone. */
export type Change = (current: unknown) => unknown;
/** What a change came to: whether it went in, and the record as the server holds it now (null: none). */
export type Changed = { stored: boolean; value: unknown };

/**
 * Change the record at one place. Rejects where the database refuses.
 * A page that watches the place while it changes it asks with
 * `{ applyLocally: false }`: the SDK then tells that watch of the change
 * once the server has stored it, and not before, of a change that may yet
 * be refused or wait for a connection.
 */
export function change(at: DatabaseReference, to: Change, options?: TransactionOptions): Promise<Changed> {
  return untilStored(async () => {
    // The record is watched while the transaction runs. The SDK tries a
    // change first on its own copy, which is nothing where the record is
    // not watched, whatever the server holds: a change that leaves the
    // record alone there would end before the server was ever asked.
    let stop = () => {};
    try {
      await new Promise<void>((resolve, reject) => { stop = onValue(at, () => resolve(), reject); });
      const done = await transact(at, (current: unknown) => to(current), options);
      return { stored: done.committed, value: done.snapshot.val() as unknown };
    } finally {
      stop();
    }
  });
}
