// A member's notifications (notifications/{memberId}), as V1 writes them.
import { onValue, ref, remove } from 'firebase/database';
import { db } from './firebase';

export type Notice = {
  id: string;
  type?: string;     // invite, new_game, player_joined, ...
  from?: string;
  gameId?: string;
  createdAt?: number;
  [k: string]: unknown;
};

export function onNotices(memberId: string, cb: (items: Notice[]) => void) {
  return onValue(ref(db, `notifications/${memberId}`), (snap) => {
    const data = snap.val() || {};
    const items = Object.entries(data).map(([id, v]) => ({ id, ...(v as object) }) as Notice);
    cb(items.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)));
  });
}

export function dismissNotice(memberId: string, id: string) {
  return remove(ref(db, `notifications/${memberId}/${id}`));
}
