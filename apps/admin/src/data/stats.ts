// What «Статистик» stands on: games/ and users/, whole, read once when the
// page opens and again when it is asked to — as V1's admin page reads them
// for its statistics tab (store.js: loadAllGamesAdmin, loadAllUsers). The
// numbers are of the moment they were read. Read only.
// Never read the real games or users from a dev container: try the page
// with a stand-in for this module.
import { get, ref } from 'firebase/database';
import { db } from './firebase';

/** games/ and users/ as the database has them now; rejects when either cannot be read. */
export async function readStats(): Promise<{ games: unknown; users: unknown }> {
  const [games, users] = await Promise.all([get(ref(db, 'games')), get(ref(db, 'users'))]);
  return { games: games.val(), users: users.val() };
}
