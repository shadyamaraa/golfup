// What the club hub reads of its own: the news (news/, a handful of items
// an admin writes). The member's food order on the hub is read with the
// other orders (data/orders.ts).
import { onValue, ref } from 'firebase/database';
import type { NewsItem } from '../club/club-model';
import { db } from './firebase';

/** The club's news, live. */
export function onNews(cb: (items: NewsItem[]) => void) {
  return onValue(
    ref(db, 'news'),
    (snap) => {
      const data = (snap.val() as Record<string, object> | null) || {};
      cb(Object.entries(data).map(([id, v]) => ({ ...(v as object), id }) as NewsItem));
    },
    // Not readable just now: the hub shows what it has (nothing, at first).
    () => cb([]),
  );
}
