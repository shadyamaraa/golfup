// A game's players changed by an admin from the console («Захиалгын тайлан»,
// a game's panel): a member put into a flight, a player taken out, a player
// moved to another flight or off the waiting list, a flight added or its
// empty last one dropped — by the shared rules the app's organiser page
// goes by (@ubgolf/core/game-manage), with the admin as the one who does it.
//
// Everything here is real: it changes real games in the production
// database, and where the game has a tee time booked at the club, the list
// of players sent after a change replaces the one the club holds. There is
// no test system behind any of it. Never call these from a dev container:
// try the page with a stand-in for this module, or on the database emulator
// with the club stood in for.
import { get, push, ref } from 'firebase/database';
import { updateBookingPlayers } from '@ubgolf/core/booking';
import { addPlayer, changeFlights, movePlayer, removePlayer } from '@ubgolf/core/game-manage';
import { isAddress } from '@ubgolf/core/member-coaching';
import { sessionMember } from '@ubgolf/core/member-session';
import { change } from './change';
import { db } from './firebase';
import { untilStored } from './pending';
// The club's addresses are set there (setBookingApi).
import './tee-times';
import { rosterChangeOnce, waitingWithout } from '../model/game-changes';
import { gameAt, gamesOf } from '../model/tee-times';

/** The club is waited for as long as the function behind the call lives (src/data/tee-times.ts). */
const BOOKING_WAIT_MS = 70_000;
function within<T>(ms: number, promise: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(v => { clearTimeout(timer); resolve(v); }, e => { clearTimeout(timer); reject(e); });
  });
}

type Game = Record<string, any>;

/** A member, both halves of their record, read now. A record that cannot be read is an error; null: no such member. */
async function memberNow(id: string): Promise<Game | null> {
  if (!isAddress(id)) return null;
  const [pub, priv] = await Promise.all([get(ref(db, `users/${id}`)), get(ref(db, `userPrivate/${id}`))]);
  return (sessionMember(pub.exists() ? pub.val() : null, priv.exists() ? priv.val() : null, id) as Game | null);
}

const io = (adminId: string) => ({
  loadGames: async () => gamesOf((await get(ref(db, 'games'))).val()),
  loadGame: async (gameId: string) => {
    const g = gameAt(gameId, (await get(ref(db, `games/${gameId}`))).val());
    return g && g.status !== 'deleted' ? g : null;
  },
  /** The roster changed on the database's own copy of the game; the game as saved, or null: nothing written. */
  changeRoster: async (gameId: string, to: (game: Game) => { groups: unknown; waitingList: unknown; flightCount?: number } | null) => {
    // Run again after a dropped connection, it finds its own change and leaves it (rosterChangeOnce).
    const done = await change(ref(db, `games/${gameId}`), rosterChangeOnce(gameId, to), { applyLocally: false });
    return done.stored ? gameAt(gameId, done.value) : null;
  },
  /** The players' names and phones for the club's list: a number missing would be worse than no list, so a failed read is an error. */
  bookingPeople: async (ids: string[]) => {
    const read = await Promise.all([...new Set(ids.filter(Boolean))].map(async id => [id, await memberNow(id)] as const));
    return Object.fromEntries(read.filter(([, m]) => !!m));
  },
  syncPlayers: (gameId: string, players: { name: string; phone?: string }[]) => within(BOOKING_WAIT_MS, updateBookingPlayers(gameId, players)),
  appendLog: (gameId: string, entry: object) => untilStored(() => push(ref(db, `games/${gameId}/bookingLog`), { ...entry, by: adminId }).then(() => undefined)),
  leaveWaitingList: async (gameId: string, memberId: string) => {
    await change(ref(db, `games/${gameId}/waitingList`), cur => waitingWithout(cur, memberId), { applyLocally: false });
  },
});

// One change to a game at a time from this console: a second press while the first is on its way is not a second change.
const changing = new Set<string>();
export type NotNow = { ok: false; why: 'busy' | 'admin' | 'member' };

async function one<T>(adminId: string, gameId: string, work: (me: Game, written: () => void) => Promise<T>): Promise<T | NotNow> {
  if (changing.has(gameId)) return { ok: false, why: 'busy' };
  changing.add(gameId);
  let held = true;
  const letGo = () => { if (held) { held = false; changing.delete(gameId); } };
  try {
    // Until it ends, closing the console asks first.
    return await untilStored(async () => {
      const me = await memberNow(adminId);
      if (!me || me.role !== 'admin') return { ok: false, why: 'admin' } as NotNow;
      return work(me, letGo);
    });
  } finally {
    letGo();
  }
}

export type Added = Awaited<ReturnType<typeof addPlayer>> | NotNow;
export type Removed = Awaited<ReturnType<typeof removePlayer>> | NotNow;
export type Moved = Awaited<ReturnType<typeof movePlayer>> | NotNow;
export type FlightsChanged = Awaited<ReturnType<typeof changeFlights>> | NotNow;

/** Put a member into a flight: `flight` is its number on the panel, `beside` the players it showed there. */
export function addToFlight({ adminId, game, memberId, flight, beside }: { adminId: string; game: Game; memberId: string; flight: number; beside: string[] }): Promise<Added> {
  return one(adminId, game.id, async (me, written) => {
    const member = await memberNow(memberId);
    if (!member) return { ok: false, why: 'member' } as NotNow;
    return addPlayer({ io: io(adminId), me, game, member, flight, beside, onSaved: written });
  });
}

/** Take a player out of a game: their seat goes to whoever has waited longest. */
export function removeFromGame({ adminId, game, playerId }: { adminId: string; game: Game; playerId: string }): Promise<Removed> {
  return one(adminId, game.id, (me, written) => removePlayer({ io: io(adminId), me, game, playerId, onSaved: written }));
}

/** Move a player into another flight, or off the waiting list into a flight with a free seat. */
export function moveInGame({ adminId, game, playerId, flight, beside }: { adminId: string; game: Game; playerId: string; flight: number; beside: string[] }): Promise<Moved> {
  return one(adminId, game.id, (me, written) => movePlayer({ io: io(adminId), me, game, playerId, flight, beside, onSaved: written }));
}

/** Add a flight to a game, or take its empty last one away. Never at the club's own course. */
export function flightsOfGame({ adminId, game, what }: { adminId: string; game: Game; what: 'add' | 'drop' }): Promise<FlightsChanged> {
  return one(adminId, game.id, me => changeFlights({ io: io(adminId), me, game, what }));
}
