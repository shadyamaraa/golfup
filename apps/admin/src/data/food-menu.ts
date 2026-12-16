// What «Меню» stands on: menu/ and tables/, the restaurant's dishes and its
// tables (src/model/food-menu.ts says what they hold). Both are read whole,
// once when the page opens and again when it is asked to, as V1's admin
// page reads them (store.js: loadMenu, loadTables).
//
// The writes are REAL: the member site and the app read both places when a
// member opens the menu, and what an order can hold follows from them. Each
// is a change of the one record it names, which goes in only where the
// page's `to` lets it on what the server holds now (src/data/change.ts;
// src/model/news.ts: ifSeen). V1 writes over whatever is there (store.js:
// saveMenuItem, deleteMenuItem, saveTable, deleteTable).
//
// With no connection neither a read nor a write answers or fails: both
// wait for it, and a write that waits is stored when it is back
// (src/data/change.ts).
//
// Never read or change the real nodes from a dev container: try the page
// with a stand-in for this module, or on the database emulator.
import { child, get, ref } from 'firebase/database';
import { change, childrenOf, type Change, type Changed } from './change';
import { db } from './firebase';

export type { Change, Changed };

/** menu/ and tables/ as the database has them now; null for one that holds nothing. */
export async function readMenu(): Promise<{ menu: unknown; tables: unknown }> {
  const [menu, tables] = await Promise.all([get(ref(db, 'menu')), get(ref(db, 'tables'))]);
  return { menu: childrenOf(menu), tables: childrenOf(tables) };
}

/** Change one dish of menu/, by the key it stands at. Rejects where the database refuses. */
export const changeDish = (key: string, to: Change): Promise<Changed> => change(child(ref(db, 'menu'), key), to);

/** Change one table of tables/, by the key it stands at. Rejects where the database refuses. */
export const changeTable = (key: string, to: Change): Promise<Changed> => change(child(ref(db, 'tables'), key), to);
