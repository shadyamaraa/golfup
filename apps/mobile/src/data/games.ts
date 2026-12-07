// Games, read live from games/ the way V1's home does (store.onAllGamesChanged),
// and a new game written the way V1's store writes one.
import { get, onValue, push, ref, update } from 'firebase/database';
import { db } from './firebase';

export type Player = { id?: string; name?: string; joinedAt?: number };
export type Game = {
  id: string;
  date?: string;
  time?: string;
  location?: string;
  description?: string;
  creatorName?: string;
  createdBy?: string;
  createdAt?: number;
  groupSize?: number;
  groups?: Player[][] | Record<string, Player[] | Record<string, Player>>;
  waitingList?: Player[] | Record<string, Player>;
  status?: string;
  finishedAt?: number;
  holes?: string;           // 'full18' | 'front9' | 'back9'
  format?: string;          // stroke, match, skins, stableford, scramble, fourball, foursome
  scoreMode?: string;       // 'comp' = the club's 9/9
  isPrivate?: boolean;
  targetCommunities?: string[];
  targetCommunity?: string;
  invitedIds?: string[];
  hcp?: Record<string, number>;                          // hand-entered, for this game only
  // The tee the game is played from, saved whole or not at all (the wizard's third step).
  course?: { name?: string; tee?: string | null; rating?: number; slope?: number; par?: number };
  scores?: Record<string, { holes?: Record<string, number> }>;
  bookingId?: string | number;
  bookingCode?: string | number;                          // what the clubhouse asks the organiser for
  bookingCancelled?: boolean;
  bookingQuote?: { due?: Record<string, number>; paid?: Record<string, boolean> };
  [k: string]: unknown;
};

export function onGames(cb: (games: Game[]) => void) {
  return onValue(ref(db, 'games'), (snap) => {
    const data = snap.val() || {};
    cb((Object.values(data) as Game[]).filter(g => g && g.status !== 'deleted'));
  });
}

/** One game, live. `null`: there is no such game, or it was deleted. */
export function onGame(id: string, cb: (game: Game | null) => void) {
  return onValue(ref(db, `games/${id}`), (snap) => {
    const g = snap.val() as Game | null;
    cb(g && g.status !== 'deleted' ? g : null);
  });
}

/** Every game, read once: what a new game's time is checked against (V1: store.loadAllGames). */
export async function loadGamesOnce(): Promise<Game[]> {
  const snap = await get(ref(db, 'games'));
  return snap.exists() ? (Object.values(snap.val() as object) as Game[]).filter(g => g && g.status !== 'deleted') : [];
}

/** A new game's record, written as V1 writes one: an update at games/{id}. */
export function saveNewGame(game: Game) {
  return update(ref(db, `games/${game.id}`), game);
}

/** One line on a game's booking log. The log is only ever added to. */
export async function appendBookingLog(gameId: string, entry: object) {
  await push(ref(db, `games/${gameId}/bookingLog`), entry);
}

/** A booking that failed with no game to log it on, kept for the admin (bookingAttempts). */
export async function logBookingAttempt(entry: object) {
  await push(ref(db, 'bookingAttempts'), entry);
}
