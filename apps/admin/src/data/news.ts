// What «Мэдээ» stands on: news/ and sponsor, the two places the member site
// watches (src/model/news.ts says what they hold). Both are read whole, once
// when the page opens and again when it is asked to, as V1's admin page
// reads them (store.js: loadNews, loadSponsor). news/ can be heavy: an
// uploaded picture is stored inside its item.
//
// The writes are REAL: what is stored here shows to members at once, the
// news on the home page and the banner on every page. Each is a transaction
// on the one record it changes, and the page's `to` decides there, on what
// the server holds now, whether its change still goes in (src/model/news.ts:
// ifSeen). V1 writes over whatever is there (store.js: saveNewsItem,
// deleteNewsItem, saveSponsor).
//
// With no connection neither a read nor a write answers or fails: both
// wait for it, and a write that waits is stored when it is back. So does
// one that was on its way when the connection dropped: it is tried again
// then, and finds its change made already or not (src/data/pending.ts,
// src/data/transact.ts).
//
// Never read or change the real nodes from a dev container: try the page
// with a stand-in for this module, or on the database emulator.
import { child, get, onValue, ref, type DataSnapshot, type DatabaseReference } from 'firebase/database';
import { db } from './firebase';
import { untilStored } from './pending';
import { transact } from './transact';

/**
 * What a place holds, child by child. Not the snapshot's own `val()`, which
 * hands the children over as the properties of an object it fills in: a
 * child at the key `__proto__`, a name the language keeps for itself, would
 * become that object's prototype. Such a child is left out here: no page
 * shows it, V1's neither, and the SDK cannot run a transaction at that key.
 */
function childrenOf(snap: DataSnapshot): unknown {
  if (!snap.hasChildren()) return snap.val();
  const children: [string, unknown][] = [];
  snap.forEach((c) => { if (c.key !== '__proto__') children.push([c.key as string, c.val()]); });
  return Object.fromEntries(children);
}

/** news/ and sponsor as the database has them now; null for one that holds nothing. */
export async function readNews(): Promise<{ news: unknown; sponsor: unknown }> {
  const [news, sponsor] = await Promise.all([get(ref(db, 'news')), get(ref(db, 'sponsor'))]);
  return { news: childrenOf(news), sponsor: sponsor.val() };
}

/** What a record is to be, given what the server holds now (null: nothing); undefined to leave it alone. */
export type Change = (current: unknown) => unknown;
/** What a change came to: whether it went in, and the record as the server holds it now (null: none). */
export type Changed = { stored: boolean; value: unknown };

function change(at: DatabaseReference, to: Change): Promise<Changed> {
  return untilStored(async () => {
    // The record is watched while the transaction runs. The SDK tries a
    // change first on its own copy, which is nothing where the record is
    // not watched, whatever the server holds: a change that leaves the
    // record alone there would end before the server was ever asked.
    let stop = () => {};
    try {
      await new Promise<void>((resolve, reject) => { stop = onValue(at, () => resolve(), reject); });
      const done = await transact(at, (current: unknown) => to(current));
      return { stored: done.committed, value: done.snapshot.val() as unknown };
    } finally {
      stop();
    }
  });
}

/** Change one item of news/, by the key it stands at. Rejects where the database refuses. */
export const changeNewsItem = (key: string, to: Change): Promise<Changed> => change(child(ref(db, 'news'), key), to);

/** Change the sponsor banner. Rejects where the database refuses. */
export const changeSponsor = (to: Change): Promise<Changed> => change(ref(db, 'sponsor'), to);
