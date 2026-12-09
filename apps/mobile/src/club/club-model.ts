// What the club hub (13 · Клубын төв) shows, worked out from the data alone
// so it can be tested without a phone: the member's own food order that is
// still on its way, and the club's news.
//
// The menu is the app's own (14: src/food). The other parts the hub leads
// to — the orders, coaching, the members, the ranking — are still V1's pages
// (CLUB_PAGES); each becomes a screen of the app when it is rebuilt.

/** The restaurant the menu is, named as V1's services page names it. */
export const RESTAURANT = 'Mt. Bogd restaurant';

/** V1's page for each part of the hub, until the app has its own. */
export const CLUB_PAGES = {
  orders: '/orders',
  coaching: '/coaching',
  members: '/users',
  // V1's statistics page carries the eagles and birdies and leads on to the ranking.
  ranking: '/stats',
} as const;

// ---- The member's food order ----

export type OrderItem = { itemId?: string; name?: string; price?: number; qty?: number };

/** A food order as V1's checkout saves it (orders/{id}); only what the hub reads is named. */
export type Order = {
  id: string;
  createdBy?: string | null;
  status?: string;            // 'pending' (QPay not paid yet), 'paid' (the kitchen has it), 'completed'
  createdAt?: number;
  total?: number;
  items?: OrderItem[] | Record<string, OrderItem>;
  [k: string]: unknown;
};

/**
 * How far back the hub looks for an order still on its way. An order is
 * made and served within the day, so half a day covers a morning order for
 * the evening; one left open longer than that was forgotten, not cooking.
 */
export const ORDER_WINDOW_MS = 12 * 60 * 60 * 1000;

// An order made a moment ago on another device, whose clock runs a little
// ahead of this phone's, is still this member's order.
const CLOCK_SLACK_MS = 5 * 60 * 1000;

/**
 * Orders are saved under 'o_<when, in ms>_<four letters>' (V1's store), so
 * a key is also a time. This is the lowest key an order made at `ms` or
 * later can have: the hub reads from here on, and never the whole list.
 */
export function orderKeyFrom(ms: number): string {
  return `o_${Math.max(0, Math.floor(ms))}`;
}

export type OrderStage = 'pending' | 'preparing';

export type MyOrder = {
  id: string;
  /** When it was ordered, on the phone's clock: «12:40». */
  time: string;
  /** How many dishes, counting two of one dish as two. */
  pieces: number;
  total: number;
  stage: OrderStage;
  /** V1's page for it: the order itself, or the list when several are on their way. */
  path: string;
};

const listOf = <T,>(v: T[] | Record<string, T> | undefined | null): T[] =>
  (Array.isArray(v) ? v : Object.values(v && typeof v === 'object' ? v : {}));

const clock = (ms: number) => {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}`;
};

const stageOf = (status: unknown): OrderStage | null =>
  (status === 'paid' ? 'preparing' : status === 'pending' ? 'pending' : null);

/**
 * The member's order that is still on its way — paid and with the kitchen,
 * or waiting for its QPay payment — the newest when there are several.
 * null when there is none: nothing served, nothing of anyone else's, and
 * nothing older than the window.
 */
export function myOrder(orders: Order[], memberId: string, now: number): MyOrder | null {
  if (!memberId) return null;
  const mine = orders
    .filter(o => o && o.id && o.createdBy === memberId && stageOf(o.status))
    .filter(o => typeof o.createdAt === 'number' && o.createdAt - now <= CLOCK_SLACK_MS && now - o.createdAt <= ORDER_WINDOW_MS)
    .sort((a, b) => (b.createdAt! - a.createdAt!) || (a.id < b.id ? 1 : -1));
  const first = mine[0];
  if (!first) return null;
  const pieces = listOf(first.items).reduce((sum, item) => {
    const qty = Number(item?.qty);
    return sum + (Number.isFinite(qty) && qty > 0 ? Math.floor(qty) : 1);
  }, 0);
  const total = Number(first.total);
  return {
    id: first.id,
    time: clock(first.createdAt!),
    pieces,
    total: Number.isFinite(total) && total > 0 ? total : 0,
    stage: stageOf(first.status)!,
    path: mine.length === 1 ? `${CLUB_PAGES.orders}/${first.id}` : CLUB_PAGES.orders,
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
