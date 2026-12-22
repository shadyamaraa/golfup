// What the club hub (13 · Клубын төв) shows, worked out from the data alone
// so it can be tested without a phone: the member's own food order that is
// still on its way, and the club's news.
//
// Everything the hub leads to is the app's own: the menu (14: src/food), the
// member's orders (15: orders-model.ts), coaching (16: src/coaching), the
// members' list (17: src/members) and the ranking (18: src/ranking).
import { ON_WAY_BACK_MS, memberOrders, orderPieces, splitOrders } from '@ubgolf/core/member-orders';

/** The restaurant the menu is, named as V1's services page names it. */
export const RESTAURANT = 'Mt. Bogd restaurant';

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
  /** The picture's address, or null: none given, or not one a phone may draw. */
  image: string | null;
  /** Where the row leads, or null: a row with no link is not pressed. */
  link: string | null;
  /**
   * Which part of the picture shows where it is drawn in a box that is not
   * its own shape: how far across and how far down, 0 to 100, as the admin
   * set it by dragging the picture. The middle, 50, where the record gives none.
   */
  posX: number;
  posY: number;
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
 * The most letters of an uploaded picture the app draws: about 3 MB of
 * picture. V1's admin page stores an upload as a JPEG 1,200 wide at most,
 * and the console stores none past half of this.
 */
export const MOST_UPLOAD = 4_000_000;
/** An uploaded picture as the admin pages store it: the picture itself, written out as an address. */
const UPLOADED = /^data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/;

/**
 * A picture's address an admin stored, as a phone can draw it: a web
 * address as `webAddress` reads one, or an uploaded picture — the picture
 * itself, written out as a «data:» address — of the four kinds the admin
 * pages store. Any other «data:» address (a page, a drawing that can carry
 * a script) is dropped, and so is one too long to be a picture.
 */
export function pictureAddress(value: unknown, site: string): string | null {
  const s = typeof value === 'string' ? value.trim() : '';
  if (/^data:/i.test(s)) return s.length <= MOST_UPLOAD && UPLOADED.test(s) ? s : null;
  return webAddress(value, site);
}

/** A position as the admin pages store it: 0 to 100, and the middle for anything else. */
export const positionOf = (value: unknown): number => (typeof value === 'number' && value >= 0 && value <= 100 ? value : 50);

/**
 * The most letters of a title that are taken: the console stores none
 * longer. A row shows two lines of a title and the home's banner three,
 * and neither is handed more than these to lay out.
 */
export const MOST_TITLE = 200;
/** The first `most` letters, never half of a letter that is written in two. */
const cut = (s: string, most: number) => {
  const c = s.slice(0, most);
  return /[\uD800-\uDBFF]$/.test(c) ? c.slice(0, -1) : c;
};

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
      title: cut(n.title!.trim(), MOST_TITLE).trim(),
      image: pictureAddress(n.imageUrl, site),
      link: webAddress(n.link, site),
      posX: positionOf(n.posX),
      posY: positionOf(n.posY),
    }));
}
