// The games a member is invited to, each read for as long as an invitation
// to it stands: who is in it by now, and whether it is still there, decide
// what becomes of the invitation (notices-model.ts).
//
// Kept outside React, as a store the notices are worked out from: which
// games are watched changes with the notices, and what a game was is
// forgotten the moment it is no longer watched. A game left behind would
// speak for a later invitation to the same game — «already in it», «gone» —
// before the database had been asked again, and such an invitation is
// removed from the database.
import type { AnyGame, GamesById } from './notices-model.ts';

/** How one game is read, live: told the game, or `null` when there is none. Returns how to stop. */
export type WatchGame = (gameId: string, cb: (game: AnyGame | null) => void) => () => void;

export type GameWatch = {
  /** Watch exactly these games: start on the new ones; stop on the others and forget them. */
  want: (gameIds: string[]) => void;
  /** Told whenever what `read` gives has changed. Returns how to stop being told. */
  subscribe: (listener: () => void) => () => void;
  /** The games as far as they have been read: the same object until one of them changes. */
  read: () => GamesById;
};

export function createGameWatch(watchGame: WatchGame): GameWatch {
  const stops = new Map<string, () => void>();
  const listeners = new Set<() => void>();
  let games: GamesById = {};
  const put = (next: GamesById) => { games = next; [...listeners].forEach(tell => tell()); };

  return {
    want(gameIds) {
      const wanted = new Set(gameIds);
      const left = Object.entries(games).filter(([id]) => wanted.has(id));
      for (const [id, stop] of stops) {
        if (wanted.has(id)) continue;
        stop();
        stops.delete(id);
      }
      if (left.length !== Object.keys(games).length) put(Object.fromEntries(left));
      for (const id of wanted) {
        if (stops.has(id)) continue;
        // A watcher that was stopped says nothing more, even if the database has a last word on its way.
        let live = true;
        const stop = watchGame(id, (game) => { if (live) put({ ...games, [id]: game }); });
        stops.set(id, () => { live = false; stop(); });
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    read: () => games,
  };
}
