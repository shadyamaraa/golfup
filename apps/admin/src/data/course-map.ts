// The course map's switches as the database keeps them (settings/courseMap;
// src/model/course-map.ts says what they are). They are read once when the
// page opens and again when it is asked to, as V1's admin page reads them
// (store.js: loadCourseMapSettings), and a flip is one transaction, as V1's
// is (store.js: updateCourseMapSettings). The flip WRITES: the node is the
// one the real map reads each time it opens.
//
// With no connection neither answers nor fails: both wait for it. A flip
// that waits is stored when the connection is back, whatever page of the
// console is open then, and is lost if the console is closed first: the
// browser asks before it closes over one.
//
// Never read or change the real node from a dev container: try the page
// with a stand-in for this module.
import { get, ref, runTransaction } from 'firebase/database';
import { db } from './firebase';

const AT = 'settings/courseMap';

/** settings/courseMap as the database has it now; null where nothing is kept there yet. */
export async function readCourseMap(): Promise<unknown> {
  return (await get(ref(db, AT))).val();
}

/** The flips asked for and not stored yet. */
let waiting = 0;
const askFirst = (e: BeforeUnloadEvent) => { e.preventDefault(); };

/**
 * Change the node from what the server holds: `change` is handed the node
 * as it is there and gives what it is to be. A transaction, so a flip made
 * from a page that has been open a while is merged with what another admin
 * saved meanwhile. Resolves with the node as it is stored then; rejects
 * where the database refuses.
 */
export async function changeCourseMap(change: (current: unknown) => unknown): Promise<unknown> {
  waiting += 1;
  if (waiting === 1) window.addEventListener('beforeunload', askFirst);
  try {
    const done = await runTransaction(ref(db, AT), current => change(current));
    if (!done.committed) throw new Error('not stored');
    return done.snapshot.val();
  } finally {
    waiting -= 1;
    if (waiting === 0) window.removeEventListener('beforeunload', askFirst);
  }
}
