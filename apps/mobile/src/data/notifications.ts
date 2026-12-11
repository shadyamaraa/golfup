// A member's notifications (notifications/{memberId}), as V1 and the server
// write them. The app adds one thing to a record: `readAt`, the moment the
// member read it here. V1 does not know the field and is not troubled by it.
import { onValue, ref, runTransaction, serverTimestamp, set, update } from 'firebase/database';
import { noticeRecord } from '@ubgolf/core/game-create';
import { soundNotices } from '@ubgolf/core/notice-record';
import { db } from './firebase';

export type Notice = {
  id: string;
  type?: string;     // invite, new_game, player_joined, ...
  from?: string;
  gameId?: string;
  createdAt?: number;
  /** When the member read it in the app, by the database's clock. */
  readAt?: number;
  [k: string]: unknown;
};

/**
 * The member's notices, live, newest first, each read soundly
 * (@ubgolf/core/notice-record). A notice is known by the key it is kept
 * under, whatever the record says of itself: anyone can write there, and the
 * key is the one name the database vouches for. A record that is not a
 * record at all is left out, and so is one kept under a name every object
 * answers to.
 */
export function onNotices(memberId: string, cb: (items: Notice[]) => void) {
  return onValue(ref(db, `notifications/${memberId}`), (snap) => {
    const items = soundNotices(snap.val()) as Notice[];
    cb(items.sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0)));
  });
}

/**
 * Marks notices read, each with the moment by the database's clock.
 *
 * A notice may be gone by the time the word reaches the database: opened in
 * V1, which removes what it opens, or cleared on another phone. A plain write
 * there would make a new record holding `readAt` alone — and the server
 * sends the phone a notification for every record made. So each mark is a
 * transaction that writes only onto a notice that is still there, and leaves
 * the time of the first reading alone.
 */
export function markNoticesRead(memberId: string, ids: string[]) {
  return Promise.all(ids.map(id => runTransaction(ref(db, `notifications/${memberId}/${id}`), (cur: unknown) => {
    if (cur === null || cur === undefined) return cur;                 // gone: nothing is made
    if (typeof cur !== 'object') return undefined;                     // not a record: left as it is
    if (wasRead(cur)) return undefined;                                // read already
    return { ...(cur as object), readAt: serverTimestamp() };
  })));
}

/**
 * Whether a record says when it was read. Only a moment counts — the same
 * test the screen makes (notices-model.ts) — so a record that holds anything
 * else there is not left unread for good.
 */
function wasRead(record: object) {
  const at = (record as { readAt?: unknown }).readAt;
  return typeof at === 'number' && Number.isFinite(at) && at > 0;
}

/** Removes notices for good, all in one write. Removing one that is already gone changes nothing. */
export function removeNotices(memberId: string, ids: string[]) {
  if (!ids.length) return Promise.resolve();
  return update(ref(db, `notifications/${memberId}`), Object.fromEntries(ids.map(id => [id, null])));
}

/**
 * Tell a member something: the record V1 writes under their notifications,
 * from which the server sends the phone's notification. V1 first looks
 * through the member's notices for the same one about the same game — but
 * not for a join or a leave, which it writes every time. Nothing is read
 * here: this is used for those, for a game made a moment ago, which has
 * none, and for an invitation to a member the game's own list of the invited
 * did not have until this moment (@ubgolf/core/game-manage) — which is what
 * keeps a member from being invited twice.
 */
export function sendNotice(memberId: string, notice: object) {
  const record = noticeRecord(notice);
  return set(ref(db, `notifications/${memberId}/${record.id}`), record);
}
