// The writes asked for and not stored yet, whichever page asked for them.
// With no connection the database neither answers nor refuses: a write
// waits, and one that waits is stored when the connection is back, whatever
// page of the console is open then. It is lost if the console is closed
// first, so the browser asks before it closes over one.

/** The writes that have not ended. */
let waiting = 0;
const askFirst = (e: BeforeUnloadEvent) => { e.preventDefault(); };

/** Run a write. Until it ends, stored or refused, closing the console asks first. */
export async function untilStored<T>(write: () => Promise<T>): Promise<T> {
  waiting += 1;
  if (waiting === 1) window.addEventListener('beforeunload', askFirst);
  try {
    return await write();
  } finally {
    waiting -= 1;
    if (waiting === 0) window.removeEventListener('beforeunload', askFirst);
  }
}
