// What the club hub reads of its own: the news (news/, a handful of items
// an admin writes). The member's food order on the hub is read with the
// other orders (data/orders.ts). The home reads the news too, for its
// banner, and the sponsor's banner (sponsor, one record an admin writes).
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

/**
 * The sponsor's banner as it is kept, live: the record as it stands — which
 * the home reads soundly (home/banner-model.ts: sponsorStrip) — or null
 * where there is none, and where it cannot be read just now: the home then
 * shows no banner.
 */
export function onSponsor(cb: (raw: unknown) => void) {
  return onValue(ref(db, 'sponsor'), (snap) => cb(snap.val() as unknown), () => cb(null));
}
