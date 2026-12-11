// What the ranking (18) reads, and when: the club's ranking, each time its
// tab comes into sight — an upload is rare, and the page is not looked at
// for long. Nothing is kept between visits but what is on the screen.
import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { loadRanking, type RankingRead } from '../data/ranking';
import { within } from '../data/within';
import { useSlow } from '../ui/use-slow';
import { readRanking } from './ranking-model';

// How long the ranking is waited for before the page says it could not be read.
const WAIT_MS = 30 * 1000;

/** What was read, and when on the phone's clock. */
type Read = { raw: RankingRead; at: number };

// The same ranking read again changes nothing on the screen. A ranking is a few hundred short rows at the most.
const said = (raw: RankingRead) => JSON.stringify([raw.updatedAt, raw.entries]);

/**
 * The ranking for whoever is signed in (`memberId`), read while its tab is
 * the one chosen (`shown`) and the screen is in front: each time that
 * begins, it is read again. Put aside — another tab chosen, another page in
 * front — nothing is asked for, and an answer still on its way is let go.
 *
 * `ranking` is null until it is read; after that the last one read stays
 * while a newer one is on its way, and where a newer one cannot be read: an
 * old place is better than a page that is not there. `at` is when it was
 * read. `failed`: there is nothing to show and the read was refused or gave
 * up — `again` starts over.
 */
export function useRanking(memberId: string, shown: boolean) {
  // Each start-over is a run: a failure belongs to the run it happened in.
  const [run, setRun] = useState(0);
  const [failedRun, setFailedRun] = useState(-1);
  const [read, setRead] = useState<Read | null>(null);

  useFocusEffect(useCallback(() => {
    if (!memberId || !shown) return undefined;
    let on = true;
    within(WAIT_MS, loadRanking()).then(
      (raw) => { if (on) setRead(was => (was && said(was.raw) === said(raw) ? was : { raw, at: Date.now() })); },
      () => { if (on) setFailedRun(run); },
    );
    return () => { on = false; };
  }, [memberId, shown, run]));

  const ranking = useMemo(() => (read ? readRanking(read.raw) : null), [read]);
  const failed = failedRun === run && !read;
  const slow = useSlow(shown && !failed && !read, run);
  const again = useCallback(() => setRun(r => r + 1), []);

  return { ranking, at: read ? read.at : 0, failed, slow, again };
}
