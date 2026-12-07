// Games, read live from games/ the way V1's home does (store.onAllGamesChanged).
import { onValue, ref } from 'firebase/database';
import { db } from './firebase';

export type Player = { id?: string; name?: string };
export type Game = {
  id: string;
  date?: string;
  time?: string;
  location?: string;
  creatorName?: string;
  createdBy?: string;
  createdAt?: number;
  groupSize?: number;
  groups?: Player[][] | Record<string, Player[]>;
  waitingList?: Player[] | Record<string, Player>;
  status?: string;
  finishedAt?: number;
  [k: string]: unknown;
};

export function onGames(cb: (games: Game[]) => void) {
  return onValue(ref(db, 'games'), (snap) => {
    const data = snap.val() || {};
    cb((Object.values(data) as Game[]).filter(g => g && g.status !== 'deleted'));
  });
}
