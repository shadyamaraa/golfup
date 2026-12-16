// What «Чансаа» stands on: ranking/, the one place V1's pages and the app
// read the club's ranking from (src/model/ranking.ts says what it holds). It
// is read whole, once when the page opens and again when it is asked to, as
// V1's admin page reads it (store.js: loadRanking): the ranking, and the
// ranking before it, which the next upload is folded into.
//
// The write is REAL: what is stored here is the ranking members see, on the
// member site and in the app. It is a change of the whole place, which goes
// in only where the page's `to` lets it on what the server holds now
// (src/data/change.ts; src/model/news.ts: ifSeen). V1 writes over whatever
// is there (store.js: saveRanking).
//
// With no connection neither the read nor the write answers or fails: both
// wait for it, and a write that waits is stored when it is back
// (src/data/change.ts).
//
// Never read or change the real node from a dev container: try the page
// with a stand-in for this module, or on the database emulator.
import { get, ref } from 'firebase/database';
import { change, type Change, type Changed } from './change';
import { db } from './firebase';

export type { Change, Changed };

/** ranking/ as the database has it now; null where nothing is kept there yet. */
export async function readRanking(): Promise<unknown> {
  return (await get(ref(db, 'ranking'))).val();
}

/** Change the ranking. Rejects where the database refuses. */
export const changeRanking = (to: Change): Promise<Changed> => change(ref(db, 'ranking'), to);
