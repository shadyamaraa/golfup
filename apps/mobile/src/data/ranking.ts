// The club's ranking, read from where V1 keeps it (ranking/): the moment it
// was uploaded, and its rows. Nothing here writes: a ranking is uploaded by
// an admin, on V1's page.
//
// V1 reads the place whole — the rows, and with them the whole ranking
// before this one (ranking/previous), which only the next upload needs. The
// app reads the two places its page shows: the moment, and the rows from
// the first on, no more of them than the page lists
// (@ubgolf/core/club-ranking: MOST_RANKED). A row carries the place it held
// before, so nothing of the ranking before is asked for.
//
// What is read is handed over as the database gives it, and the rule reads
// it soundly.
import { get, limitToFirst, orderByKey, query, ref } from 'firebase/database';
import { MOST_RANKED } from '@ubgolf/core/club-ranking';
import { db } from './firebase';

/** ranking/ as far as the page reads it: the two places as the database hands them over, null where there is none. */
export type RankingRead = { updatedAt: unknown; entries: unknown };

/** The ranking as it is now. Rejects where either place cannot be read. */
export async function loadRanking(): Promise<RankingRead> {
  const [at, rows] = await Promise.all([
    get(ref(db, 'ranking/updatedAt')),
    // The rows are kept as a list, so their keys are their numbers: the first so many are the list's first rows.
    get(query(ref(db, 'ranking/entries'), orderByKey(), limitToFirst(MOST_RANKED))),
  ]);
  return { updatedAt: at.val(), entries: rows.val() };
}
