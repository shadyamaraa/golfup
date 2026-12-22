// The questions this phone has put to the club about games' tee-time
// bookings — what a booking costs and who has paid — and how each one
// stands. Kept apart from any screen, as V1 keeps it apart from its page
// (src/app.js, bookingPriceChecks): the half minute between two questions
// about a game holds whichever screen is looking at it, and a question put
// from a screen that has since been left is still answered.
//
// No Firebase and no club here: the asking itself is passed in
// (data/booking-money.ts), so the timing can be tested on its own. When the
// club is asked is the shared rule (@ubgolf/core/booking-money).
import { asksBookingMoney, bookingMoneyDue, clubTold } from '@ubgolf/core/booking-money';

/**
 * How the last question about a game stands, for as long as that needs
 * saying: the club is being asked, or it could not be asked who has paid.
 */
export type MoneyAsk = 'asking' | 'failed';

/** What putting the question came to (@ubgolf/core/booking-money, refreshBookingMoney). */
export type MoneyAnswer = 'asked' | 'unanswered' | 'stale';

type AskedGame = { id: string; moneyKey?: unknown; [k: string]: unknown };
type Asker = { id: string; role?: string };

export type MoneyAsks = {
  /**
   * A page is looking at this game: ask the club about its booking, if this
   * member's page asks at all and it is time to. Says nothing back — what the
   * club answers is written on the game, which the page reads.
   */
  look: (game: AskedGame, viewer: Asker) => void;
  /** How the last question about the game stands; null when it was answered, or none was put. */
  read: (gameId: string) => MoneyAsk | null;
  /**
   * When the last question the club answered about the game was put, by this
   * phone's clock; null when it has answered none. An answer that says
   * nothing new leaves no mark on the game, so this is the only trace of it.
   */
  readAt: (gameId: string) => number | null;
  /** Told whenever what `read` or `readAt` gives has changed for some game. Returns how to stop being told. */
  subscribe: (listener: () => void) => () => void;
};

/**
 * @param ask puts the question about one game. `isLatest` says whether it is
 *   still the last one put about that game: an answer to an older question
 *   is not to be written over a newer one's.
 */
export function createMoneyAsks(
  ask: (game: AskedGame, isLatest: () => boolean) => Promise<MoneyAnswer>,
  clock: () => number = Date.now,
): MoneyAsks {
  // The last question about each game: what the club had been told of its players then, and when.
  const last = new Map<string, { told: string; at: number }>();
  // How many questions have been put about each game: the latest one's number.
  const turns = new Map<string, number>();
  const states = new Map<string, MoneyAsk>();
  // When the last question the club answered about each game was put.
  const answered = new Map<string, number>();
  const listeners = new Set<() => void>();

  const put = (gameId: string, state: MoneyAsk | null) => {
    if ((states.get(gameId) ?? null) === state) return;
    if (state) states.set(gameId, state); else states.delete(gameId);
    [...listeners].forEach(tell => tell());
  };

  return {
    look(game, viewer) {
      const now = clock();
      if (!asksBookingMoney(game, viewer, now)) return;
      const told = clubTold(game);
      // One flight's own booking is asked about apart from the game's (@ubgolf/core/flight-booking, flightGame).
      const key = typeof game.moneyKey === 'string' && game.moneyKey ? game.moneyKey : game.id;
      if (!bookingMoneyDue(last.get(key), told, now)) return;
      last.set(key, { told, at: now });
      const turn = (turns.get(key) ?? 0) + 1;
      turns.set(key, turn);
      const isLatest = () => turns.get(key) === turn;
      put(key, 'asking');
      // Only the latest question speaks for the game: an older one's end is the newer one's to tell.
      const done = (answer: MoneyAnswer | null) => {
        if (!isLatest()) return;
        // The answer tells of the club as it was when asked, at the earliest: that is the time it is good for.
        if (answer === 'asked') answered.set(key, now);
        put(key, answer === 'asked' || answer === 'stale' ? null : 'failed');
      };
      let asking: Promise<MoneyAnswer>;
      try {
        asking = ask(game, isLatest);
      } catch {
        done(null);
        return;
      }
      asking.then(done, () => done(null));
    },
    read: gameId => states.get(gameId) ?? null,
    readAt: gameId => answered.get(gameId) ?? null,
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}
