// What «Хуваарь» stands on: games/ and tournaments/, whole, read once when
// the page opens and again when it is asked to — as V1's admin page reads
// them for its schedule tab (store.js: loadAllGamesAdmin, loadTournaments).
// tournaments/ is heavy: every tournament there has been, with its cards
// and its pictures. Read only.
// Never read the real games or tournaments from a dev container: try the
// page with a stand-in for this module.
import { get, ref } from 'firebase/database';
import { db } from './firebase';

/** What one place answered: what it holds, or that it could not be read. */
export type Told = { ok: true; value: unknown } | { ok: false };

const told = (answer: PromiseSettledResult<{ val(): unknown }>): Told => (
  answer.status === 'fulfilled' ? { ok: true, value: answer.value.val() } : { ok: false }
);

/** games/ and tournaments/ as the database has them now, each by itself: one that cannot be read does not take the other with it. */
export async function readSchedule(): Promise<{ games: Told; tournaments: Told }> {
  const [games, tournaments] = await Promise.allSettled([get(ref(db, 'games')), get(ref(db, 'tournaments'))]);
  return { games: told(games), tournaments: told(tournaments) };
}
