// What the home's two banners show (01 · Нүүр), worked out from the data
// alone so it can be tested without a phone: the club's news in a banner
// under the greeting — V1's home carousel, as large as a phone's width lets
// it be — and the sponsor's strip under it, which V1 shows under the header
// of every page.
//
// Both are what an admin keeps on the console's «Мэдээ» page: news/ and
// sponsor (apps/admin/src/model/news.ts tells the records). Nothing here is
// written, and nothing is read but those two places.
import { pictureAddress, positionOf, webAddress, type NewsRow } from '../club/club-model.ts';

// ---- The news banner ----

/**
 * The most pieces of news that take the banner in turn: the newest. Every
 * piece is listed on the club's hub («Бусад»), whatever its age.
 */
export const MOST_SLIDES = 6;
/**
 * How many pieces of news the home asks for, the newest by their keys
 * (data/club.ts: onLatestNews): the six, and two more for a record among
 * them that is no news — one with no title, which neither of the admin's
 * pages will store.
 */
export const MOST_ASKED = MOST_SLIDES + 2;

/** The news that takes the banner in turn, from the club's news newest first (club-model.ts: newsRows). */
export function bannerSlides(rows: NewsRow[]): NewsRow[] {
  return rows.slice(0, MOST_SLIDES);
}

/** The banner's shape: a picture taken on its side, 16 to 9. */
export const BANNER_SHAPE = 16 / 9;
/** The banner is never lower than this — a title of two lines and its tag still fit — nor, on a wide phone or a tablet, taller than this. */
export const BANNER_LOWEST = 160;
export const BANNER_TALLEST = 280;

/** How tall the news banner is on a phone `width` wide. It is that tall with a picture or without, so nothing under it moves as the news comes. */
export function bannerHeight(width: number): number {
  const own = Number.isFinite(width) && width > 0 ? Math.round(width / BANNER_SHAPE) : BANNER_LOWEST;
  return Math.max(BANNER_LOWEST, Math.min(BANNER_TALLEST, own));
}

/** The piece of news that takes the banner after the one at `at`: the next, and after the last the first again. */
export function nextSlide(at: number, count: number): number {
  return count > 0 ? (at + 1) % count : 0;
}

/**
 * A title as the banner draws it, in large letters on a few lines: a number
 * and the ending written after it with a hyphen — «23-нд», «5-р», «18-р» —
 * stay on one line. Left alone, a line may end at the hyphen and the next
 * begin with the ending. A word joiner, which draws nothing and lets no line
 * end beside it, is set after such a hyphen; every other letter is as written.
 */
export const joined = (title: string): string => title.replace(/(\d)([-\u2010])(?=\p{L})/gu, '$1$2\u2060');

// ---- A picture in a box that is not its own shape ----

export type Box = { left: number; top: number; width: number; height: number };

/**
 * Where a picture is drawn so that it covers a box, of what does not fit
 * the part the admin chose showing. `ratio` is the picture's width over its
 * height. The picture keeps its shape and fills the box; what reaches past
 * the box is cut. `posX` and `posY` say how the cut is shared: 0 cuts
 * nothing from the left (from the top), 100 nothing from the right (from
 * the bottom), 50 the same from both — as a web page's «object-position»
 * does, which V1's home and the console's preview go by.
 */
export function coverBox(boxWidth: number, boxHeight: number, ratio: number, posX: number, posY: number): Box {
  const wider = ratio > boxWidth / boxHeight;     // wider than the box: cut at the sides
  const width = wider ? boxHeight * ratio : boxWidth;
  const height = wider ? boxHeight : boxWidth / ratio;
  // `|| 0`: nothing to share out is 0, never the −0 a multiplication by nothing leaves.
  return { left: ((boxWidth - width) * posX) / 100 || 0, top: ((boxHeight - height) * posY) / 100 || 0, width, height };
}

/** Is the picture drawn from its middle: then the phone's own «cover» draws it, and its shape need not be known. */
export const fromMiddle = (posX: number, posY: number): boolean => posX === 50 && posY === 50;

/** A picture's width over its height, from the sizes a phone tells of it; null where they tell no shape. */
export function ratioOf(width: unknown, height: unknown): number | null {
  if (typeof width !== 'number' || typeof height !== 'number') return null;
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null;
  const ratio = width / height;
  return Number.isFinite(ratio) && ratio > 0 ? ratio : null;
}

// ---- The sponsor's strip ----

export type Strip = {
  /** The banner's picture, as a phone can draw it. */
  image: string;
  /** Where a press on it leads, or null: it is not pressed. */
  link: string | null;
  posX: number;
  posY: number;
};

const own = (raw: unknown, key: string): unknown =>
  (raw !== null && typeof raw === 'object' && !Array.isArray(raw) && Object.hasOwn(raw, key) ? (raw as Record<string, unknown>)[key] : undefined);

/**
 * The sponsor's banner as the home draws it, from what is kept at sponsor:
 * { imageUrl, link, posX, posY }. null where there is none: nothing kept,
 * no picture named, or a picture a phone cannot draw — a banner is its
 * picture, and without one nothing stands in its place (V1 shows none
 * either).
 */
export function sponsorStrip(raw: unknown, site: string): Strip | null {
  const image = pictureAddress(own(raw, 'imageUrl'), site);
  if (!image) return null;
  return { image, link: webAddress(own(raw, 'link'), site), posX: positionOf(own(raw, 'posX')), posY: positionOf(own(raw, 'posY')) };
}

/** The tallest the strip is, as a shape: the banner the design draws, 358 wide and 100 tall. */
export const STRIP_SHAPE = 358 / 100;

/**
 * How tall the sponsor's strip is on a phone `width` wide. A banner is
 * shown whole, in its own shape at the phone's width, as V1 shows it — so a
 * flat one makes a thin strip. One taller than the design's banner is cut
 * to that, from the top and the bottom, the part the admin chose showing
 * (coverBox). A picture whose shape nobody can say (`ratio` null) is given
 * the tallest place a strip takes, and is shown whole inside it.
 */
export function stripHeight(width: number, ratio: number | null): number {
  const most = Math.max(1, Math.round(width / STRIP_SHAPE));
  if (ratio === null || !(ratio > 0) || !Number.isFinite(ratio)) return most;
  return Math.max(1, Math.min(most, Math.round(width / ratio)));
}

// ---- «Presented by»: the sponsor's name and logo (the owner's word of 2026-12-21) ----

/** onWhite: a dark logo, drawn on a white chip so the navy bar does not hide it. */
export type Brand = { name: string; logo: string; onWhite: boolean };

/** The most letters of the company's name that are taken: the console stores none longer. */
export const MOST_BRAND_NAME = 40;

/**
 * The sponsor's «presented by» brand, from sponsor/brand: { name, logoUrl }
 * (apps/admin/src/model/news.ts: brandOf). null where there is none: nothing
 * kept, or no logo a phone can draw — the brand is its logo, its name only
 * said beside it to those who cannot see it.
 */
export function brandOf(raw: unknown, site: string): Brand | null {
  const b = own(raw, 'brand');
  const logo = pictureAddress(own(b, 'logoUrl'), site);
  if (!logo) return null;
  const name = own(b, 'name');
  return { logo, name: typeof name === 'string' ? name.trim().slice(0, MOST_BRAND_NAME) : '', onWhite: own(b, 'onWhite') === true };
}

// ---- The sponsor's banner as the home's cover ----

/** The flattest the cover is drawn: four times as wide as it is tall. A flatter banner is cut to that. */
export const COVER_FLATTEST = 4;

/**
 * How tall the sponsor's cover is on a phone `width` wide, for a picture of
 * shape `ratio` (its width over its height): the picture's own height at
 * that width, so the whole banner shows, but never taller than the news
 * banner (bannerHeight: 16 to 9) nor flatter than COVER_FLATTEST. A picture
 * whose shape nobody can say (null) has the tallest.
 */
export function coverHeight(width: number, ratio: number | null): number {
  const most = bannerHeight(width);
  if (ratio === null || !(ratio > 0) || !Number.isFinite(ratio)) return most;
  const page = Number.isFinite(width) && width > 0 ? width : most * BANNER_SHAPE;
  const least = Math.max(1, Math.round(page / COVER_FLATTEST));
  return Math.max(least, Math.min(most, Math.round(page / ratio)));
}
