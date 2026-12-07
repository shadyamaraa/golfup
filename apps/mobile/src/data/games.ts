// Games, read live from games/ the way V1's home does (store.onAllGamesChanged).
import { onValue, ref } from 'firebase/database';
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
