// A member's notifications (notifications/{memberId}), as V1 writes them.
import { onValue, ref, remove, set } from 'firebase/database';
import { noticeRecord } from '@ubgolf/core/game-create';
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

/**
 * Tell a member something: the record V1 writes under their notifications,
 * from which the server sends the phone's notification. V1 first looks for
 * the same notice about the same game; this is only used for a game made a
 * moment ago, which has none, so nothing is read.
 */
export function sendNotice(memberId: string, notice: object) {
  const record = noticeRecord(notice);
  return set(ref(db, `notifications/${memberId}/${record.id}`), record);
}
