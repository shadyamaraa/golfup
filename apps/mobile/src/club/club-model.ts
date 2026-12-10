// What the club hub (13 · Клубын төв) shows, worked out from the data alone
// so it can be tested without a phone: the member's own food order that is
// still on its way, and the club's news.
//
// The menu is the app's own (14: src/food), and so are the member's orders
// (15: orders-model.ts), coaching (16: src/coaching) and the members' list
// (17: src/members). The one other part the hub leads to — the ranking — is
// still V1's page (CLUB_PAGES); it becomes a screen of the app when it is
// rebuilt.
import { ON_WAY_BACK_MS, memberOrders, orderPieces, splitOrders } from '@ubgolf/core/member-orders';

/** The restaurant the menu is, named as V1's services page names it. */
export const RESTAURANT = 'Mt. Bogd restaurant';

/** V1's page for each part of the hub that the app does not have its own of yet. */
export const CLUB_PAGES = {
  // V1's statistics page carries the eagles and birdies and leads on to the ranking.
  ranking: '/stats',
} as const;

// ---- The member's food order ----

/**
 * How far back the hub looks for an order still on its way: as far back as
 * one can have been made in the app (@ubgolf/core/member-orders). The hub
 * reads the orders made since then, and never the whole list.
 */
export const ORDER_WINDOW_MS = ON_WAY_BACK_MS;

export type OrderStage = 'pending' | 'preparing';

export type MyOrder = {
  id: string;
  /** When it was ordered, on the phone's clock: «12:40». */
  time: string;
  /** How many dishes, counting two of one dish as two. */
  pieces: number;
  total: number;
  stage: OrderStage;
};

const clock = (ms: number) => {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}`;
};

/**
 * The member's order that is still on its way — paid and with the kitchen,
 * or waiting for its payment — the newest when there are several, from what
 * a read of the last hours' orders handed over. null when there is none:
 * nothing served, nothing of anyone else's, and nothing left open too long.
 * What «on its way» is, the list of the member's orders goes by too
 * (@ubgolf/core/member-orders: isOnWay).
 */
export function myOrder(raw: unknown, memberId: string, now: number): MyOrder | null {
  type Sound = { id: string; status: string | null; createdAt: number; total: number | null };
  const { onWay } = splitOrders(memberOrders(raw, memberId), now) as { onWay: Sound[] };
  const first = onWay[0];
  if (!first) return null;
  return {
    id: first.id,
    time: clock(first.createdAt),
    pieces: orderPieces(first) as number,
    total: first.total !== null && first.total > 0 ? first.total : 0,
    stage: first.status === 'paid' ? 'preparing' : 'pending',
  };
}

// ---- News ----

export type NewsItem = { id: string; title?: string; imageUrl?: string; link?: string; createdAt?: number; [k: string]: unknown };

export type NewsRow = {
  id: string;
  title: string;
  /** The picture's address, or null: none given, or not one a phone may fetch. */
  image: string | null;
  /** Where the row leads, or null: a row with no link is not pressed. */
  link: string | null;
};

/**
 * An address an admin typed, as a phone can open it: http or https as it
 * stands; anything with another scheme («javascript:», «data:», «tel:») is
 * dropped; and one with no scheme is read the way V1's own page reads it —
 * against the site, so «#/tournament/…» is that page of V1.
 */
export function webAddress(value: unknown, site: string): string | null {
  // A space inside an address is written as a browser would send it; any other gap (a line break) is no address.
  const s = (typeof value === 'string' ? value.trim() : '').replace(/ /g, '%20');
  if (!s || /\s/.test(s)) return null;
  if (/^https?:\/\//i.test(s)) return s;
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return null;
  const root = site.replace(/\/+$/, '');
  if (s.startsWith('//')) return `https:${s}`;
  return s.startsWith('/') ? `${root}${s}` : `${root}/${s}`;
}

/**
 * The club's news, newest first, as V1's home shows it in its carousel: a
 * title, a picture when there is one, and a link when there is one. An
 * item with no title is not news. With no news at all the hub says what
 * V1's home says then (the caller's `welcome` line).
 */
export function newsRows(items: NewsItem[], site: string): NewsRow[] {
  return items
    .filter(n => n && n.id && typeof n.title === 'string' && n.title.trim())
    .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0))
    .map(n => ({
      id: n.id,
      title: n.title!.trim(),
      image: webAddress(n.imageUrl, site),
      link: webAddress(n.link, site),
    }));
}
