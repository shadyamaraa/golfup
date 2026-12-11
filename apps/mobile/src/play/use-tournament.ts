// One tournament's record, live, for the pages that show one: the
// tournament's own page (06), the page of one of its flights, a player's
// card, the results, and score entry (10).
import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { watchTournament, type Tournament } from '../data/tournaments';

type Told = { id: string; tn: Tournament | null };

/**
 * The tournament, live. undefined: not told yet; null: there is none.
 *
 * It is listened to for as long as the page is there — letting go whenever
 * the member looks elsewhere and asking again would bring the record down
 * anew, its pictures with it. But the page is drawn again only while it is
 * looked at: put aside, with another tab or another page in front, it stays
 * as it stood, and catches up when the member comes back to it.
 *
 * A flight's page opened over the tournament's asks for the same record, and
 * the database's client answers it from what it already holds.
 */
export function useTournament(id: string | null): Tournament | null | undefined {
  return useLiveTournament(id).tn;
}

/**
 * The same, for a page that writes: `tn` is what is drawn, and `latest()`
 * the record as the database last gave it — what a tap is worked out from,
 * so that a stroke entered on another phone a moment ago is counted on from,
 * not written over, whether or not the page has drawn it yet.
 */
export function useLiveTournament(id: string | null): { tn: Tournament | null | undefined; latest: () => Tournament | null | undefined } {
  const told = useRef<Told | null>(null);
  const looking = useRef(false);
  const [seen, setSeen] = useState<Told | null>(null);
  useEffect(() => {
    if (!id) return;
    return watchTournament(id, (tn) => {
      told.current = { id, tn };
      if (looking.current) setSeen(told.current);
    });
  }, [id]);
  useFocusEffect(useCallback(() => {
    looking.current = true;
    setSeen(told.current);
    return () => { looking.current = false; };
  }, []));
  const latest = useCallback(() => (told.current && told.current.id === id ? told.current.tn : undefined), [id]);
  return { tn: seen && seen.id === id ? seen.tn : undefined, latest };
}
