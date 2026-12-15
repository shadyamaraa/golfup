// users/ for «Гишүүд, эрх»: read whole, as V1's admin page reads it
// (store.js: loadAllUsers), and kept up to date while the page is open.
// Read only. Never read the real users from a dev container: try the page
// with a stand-in for this module.
import { onValue, ref } from 'firebase/database';
import { db } from './firebase';

/** Hands over users/ as the database has it, at once and at every change; `failed` when it cannot be read. Hands back the way to stop. */
export function onMembers(cb: (raw: unknown) => void, failed: (e: unknown) => void): () => void {
  return onValue(ref(db, 'users'), snap => cb(snap.val()), failed);
}
