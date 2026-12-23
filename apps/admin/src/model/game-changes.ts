// What a change to a game's players writes, worked out apart from the
// database (src/data/game-changes.ts runs these in a transaction, on the
// database's own copy of the record), and what the panel offers for a game.
import { canManageRoster, flightsFixed } from '@ubgolf/core/game-manage';
import { flightSize, rosterOf } from '@ubgolf/core/game-roster';
import { gameAt } from './tee-times.ts';

type Game = Record<string, any>;
export type RosterChange = { groups: unknown; waitingList: unknown; flightCount?: number } | null;

/**
 * The record a roster change leaves, given the record the server holds:
 * `to` is asked on the game read soundly and answers with the new flights
 * and waiting list (and the count of flights where it changes), or null.
 * undefined (nothing is written) for no record, no game, a deleted game or
 * a change that answers null. Nothing but the roster is touched.
 */
export function rosterWritten(gameId: string, current: unknown, to: (game: Game) => RosterChange): unknown {
  if (current === null || current === undefined) return undefined;
  const game = gameAt(gameId, current);
  if (!game || game.status === 'deleted') return undefined;
  const next = to(game);
  if (!next) return undefined;
  return { ...(current as object), groups: next.groups, waitingList: next.waitingList, ...(next.flightCount ? { flightCount: next.flightCount } : {}) };
}

/**
 * A record's roster as one word: its flights, waiting list and count of
 * flights as the game reads them, whatever shape the database keeps them
 * in. '' for what is no game. Two records with one word have one roster.
 */
export function rosterKey(gameId: string, record: unknown): string {
  const game = gameAt(gameId, record);
  if (!game) return '';
  const { groups, waitingList } = rosterOf(game) as { groups: { id?: string }[][]; waitingList: { id?: string }[] };
  return JSON.stringify([groups.map(g => g.map(p => p.id ?? '')), waitingList.map(p => p.id ?? ''), groups.length]);
}

/**
 * `rosterWritten`, for a transaction the database may run again after its
 * change went in (the connection dropped before the answer came:
 * src/data/transact.ts). The change is worked out once more only on a
 * roster that is not the one it wrote: found as it left it, the record is
 * handed back as it is, so the change is neither made twice (a second
 * flight added) nor refused as done already (a player «in the game»), and
 * what follows a stored change (the club is told) still follows.
 */
export function rosterChangeOnce(gameId: string, to: (game: Game) => RosterChange): (current: unknown) => unknown {
  let wrote: string | null = null;
  return (current) => {
    if (wrote !== null && wrote !== '' && rosterKey(gameId, current) === wrote) return current;
    const out = rosterWritten(gameId, current, to);
    if (out !== undefined) wrote = rosterKey(gameId, out);
    return out;
  };
}

/** A waiting list without one member; undefined (nothing is written) where they are not on it. */
export function waitingWithout(current: unknown, memberId: string): unknown {
  if (current === null || current === undefined) return undefined;
  const list = (Array.isArray(current) ? current : Object.values(current as object)).filter(Boolean) as { id?: string }[];
  const rest = list.filter(p => p.id !== memberId);
  return rest.length === list.length ? undefined : rest;
}

export type RosterOffer = {
  /** An admin may change the players now (the app's rule: until the game has teed off and is no longer live). */
  open: boolean;
  /** At the club's own course: no flight is added or dropped. */
  fixed: boolean;
  /** The club holds a tee time for the game: a seat that changes hands is told to the club. */
  booked: boolean;
  /** Each flight, in order: the players' keys and whether it has a free seat. */
  flights: { ids: string[]; free: boolean }[];
  /** The empty last flight can be dropped. */
  droppable: boolean;
};

/** What the panel offers for a game, for an admin. */
export function rosterOffer(game: Game | null, adminId: string, now: number): RosterOffer | null {
  if (!game) return null;
  const { groups } = rosterOf(game) as { groups: { id?: string }[][] };
  const size = flightSize(game) as number;
  const fixed = !!flightsFixed(game);
  return {
    open: !!canManageRoster(game, { id: adminId, role: 'admin' }, now),
    fixed,
    booked: (!!game.bookingId || !!game.bookingCode) && game.bookingCancelled !== true,
    flights: groups.map(g => ({ ids: g.map(p => p.id).filter((id): id is string => !!id), free: g.length < size })),
    droppable: !fixed && groups.length > 1 && groups[groups.length - 1].length === 0,
  };
}
