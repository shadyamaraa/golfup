// A game's page keeping the money of its tee-time booking fresh: the club is
// asked what the booking costs and who has paid while the page is looked at,
// and its answer is written on the game (src/data/booking-money.ts), from
// where the page — and every other player's — reads it.
//
// The page asks when it is opened or come back to, when the game changes
// under it, and when the app is brought back to the front with the page
// still open. How often that really reaches the club is the shared rule
// (@ubgolf/core/booking-money): once in half a minute, and at once when the
// club has just been given the game's players. A page that is covered by
// another screen does not ask — V1's page, which is simply not there while
// another is shown, does not either.
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { moneyViews } from '@ubgolf/core/flight-booking';
import { AppState } from 'react-native';
import { useIsFocused } from 'expo-router';
import { moneyAsks } from '../data/booking-money';
import type { Game } from '../data/games';
import type { MoneyAsk } from '../data/money-asks';

/**
 * This phone's questions about the game's booking:
 *   ask     how the last one stands — 'asking', 'failed' (the club could not
 *           be asked who has paid), or null: answered, or none put
 *   readAt  when the last one the club answered was put; null when none was
 */
export type BookingMoneyLook = { ask: MoneyAsk | null; readAt: number | null };

export function useBookingMoney(game: Game | null | undefined, member: { id: string; role?: string } | null | undefined): BookingMoneyLook {
  const focused = useIsFocused();
  // A game whose flights have tee times of their own asks about each booking the member's page shows (@ubgolf/core/flight-booking).
  const views = useMemo(() => (game ? moneyViews(game, member) : null), [game, member]);
  const main = views?.main as { id: string; moneyKey?: string } | undefined;
  const gameId = main ? main.moneyKey || main.id : undefined;
  useEffect(() => {
    if (!focused || !views || !member) return;
    const lookAll = () => { for (const view of views.all) moneyAsks.look(view, member); };
    lookAll();
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') lookAll(); });
    // Where a browser cannot tell whether its page is in front, there is nothing to listen to.
    return () => sub?.remove();
  }, [focused, views, member]);
  const read = () => (gameId ? moneyAsks.read(gameId) : null);
  const readAt = () => (gameId ? moneyAsks.readAt(gameId) : null);
  // Two plain values, each read on its own: a snapshot has to be the same thing until it changes.
  return {
    ask: useSyncExternalStore(moneyAsks.subscribe, read, read),
    readAt: useSyncExternalStore(moneyAsks.subscribe, readAt, readAt),
  };
}
