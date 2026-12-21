// «Мэдээ»: the home page's news and the sponsor banner, as V1's admin page
// keeps them (src/app.js: renderAdminNewsTab; src/store.js: loadNews,
// saveNewsItem, deleteNewsItem, loadSponsor, saveSponsor), worked out apart
// from any screen.
//
// Two places of the database, which the member site watches:
//   news/{key}  an item: { id, title, imageUrl, link, posX, posY, createdAt }.
//               V1's home shows those that have an `id`, the newest first,
//               each a card: the title over the picture, and the card a
//               link where the item has one. The app knows an item by its
//               key and shows those that have a title.
//   sponsor     the one banner, which every page of V1 shows:
//               { imageUrl, link, posX, posY }. There is none where the
//               node is empty or names no picture.
// posX and posY (0 to 100; the middle, 50, where a record gives none) say
// which part of a picture shows where the card or the banner is not the
// picture's own shape.
//
// The records are V1's, field for field: V1's pages and the app go on
// reading them. What is the console's own:
//   - an item is known by the key it stands at, and its record's `id` is
//     written as that key (V1's page goes by the `id` the record gives);
//   - an item is changed only at a key such as V1 and the console make
//     (plainKey); one under any other key is listed and can be deleted;
//   - an address is looked at before it is stored (soundPicture, soundLink):
//     a web address in full, a path or a page of the member site, or an
//     uploaded picture of a kind and a size the pages take;
//   - a change is stored only where the record is still as the page read
//     it (ifSeen): a page that has been open a while does not write over
//     what somebody saved meanwhile, nor bring back an item deleted
//     meanwhile;
//   - an edit writes V1's seven fields and no other;
//   - the banner is not stored without a picture (it would show nothing),
//     and a position is the middle where there is no picture.
import { isKey } from '@ubgolf/core/matchplay';
import { LAST_MOMENT } from './course-map.ts';
import { V1_URL } from './menu.ts';

/** The most letters of a title. */
export const MOST_TITLE = 200;
/** The most letters of a typed address: a link, or a picture's. */
export const MOST_ADDRESS = 2000;
/** The most letters of an uploaded picture, written as the address it is stored as (about 1.1 MB of picture). */
export const MOST_PICTURE = 1_500_000;
/** The most items the page lists. */
export const MOST_LISTED = 200;
/** A position where none is given: the middle. */
export const MIDDLE = 50;

export type NewsItem = {
  /** The place under news/ it stands at: what an edit and a delete name. */
  key: string;
  /** '' where the record gives none. */
  title: string;
  /** The picture's address as the record has it, sound or not; '' where it gives none. */
  image: string;
  /** The link as the record has it, sound or not; '' where it gives none. */
  link: string;
  posX: number;
  posY: number;
  /** When it was made; 0 where the record does not say. */
  createdAt: number;
  /** Does it stand at a key the console stores at (plainKey): only then can it be changed. */
  keyed: boolean;
  /** The record as the database had it: a change is stored only while it is still this. */
  raw: unknown;
};
export type Sponsor = Pick<NewsItem, 'image' | 'link' | 'posX' | 'posY' | 'raw'>;

const own = (raw: unknown, key: string): unknown =>
  (raw !== null && typeof raw === 'object' && Object.hasOwn(raw, key) ? (raw as Record<string, unknown>)[key] : undefined);
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const posOf = (v: unknown) => (typeof v === 'number' && v >= 0 && v <= 100 ? v : MIDDLE);
const momentOf = (v: unknown) => (typeof v === 'number' && v > 0 && v <= LAST_MOMENT ? v : 0);
/** What a place of the database holds, child by child: nothing for what holds none. */
const childrenOf = (raw: unknown): [string, unknown][] =>
  (raw !== null && typeof raw === 'object' ? Object.entries(raw).filter(([, v]) => v !== null && v !== undefined) : []);

/**
 * A key the console stores a record at: letters and figures, `_` and `-`,
 * as every key V1 and the console make is. A record under any other key was
 * made by neither: it is listed and can be deleted, but not changed, for a
 * change writes the key into the record as its `id`.
 */
export const plainKey = (key: string): boolean => isKey(key) && /^[\p{L}\p{N}_-]+$/u.test(key);

/**
 * news/ as the page lists it: every child, whatever it is, so that what does
 * not belong there can be seen and deleted too; the newest first, as V1's
 * home has them, and of two made at one moment the database's own order. At
 * most MOST_LISTED are listed; `total` counts them all.
 */
export function newsOf(raw: unknown): { items: NewsItem[]; total: number } {
  const all = childrenOf(raw).map(([key, v]): NewsItem => ({
    key,
    title: text(own(v, 'title')),
    image: text(own(v, 'imageUrl')),
    link: text(own(v, 'link')),
    posX: posOf(own(v, 'posX')),
    posY: posOf(own(v, 'posY')),
    createdAt: momentOf(own(v, 'createdAt')),
    keyed: plainKey(key),
    raw: v,
  }));
  all.sort((a, b) => b.createdAt - a.createdAt);
  return { items: all.slice(0, MOST_LISTED), total: all.length };
}

/** sponsor as the page shows it. There is a banner where `image` is not ''; something is stored where `raw` is not null. */
export function sponsorOf(raw: unknown): Sponsor {
  return {
    image: text(own(raw, 'imageUrl')), link: text(own(raw, 'link')),
    posX: posOf(own(raw, 'posX')), posY: posOf(own(raw, 'posY')), raw: raw ?? null,
  };
}

// ---- Addresses ----

/** What an address is free of, wherever a page puts it: a gap, a character that does not show, and ' " \ < > ` */
const PLAIN = /^[^\p{C}\p{Z}'"\\<>`]+$/u;
/** An uploaded picture as it is stored: the picture itself, written out as an address. */
const UPLOADED = /^data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/;

/** A web address in full: http or https, a host, and no name or password in front of the host. */
function webAddress(s: string): boolean {
  if (!/^https?:\/\/[^/?#]/i.test(s)) return false;
  let url: URL;
  try { url = new URL(s); } catch { return false; }
  return (url.protocol === 'http:' || url.protocol === 'https:') && url.hostname !== '' && url.username === '' && url.password === '';
}
/** A path of the member site: «/img/a.jpg». Not «//host/…», which names another host. */
const sitePath = (s: string) => s.startsWith('/') && !s.startsWith('//');

/** Is this an uploaded picture's address (sound or not) rather than a typed one. */
export const isUpload = (image: string) => image.startsWith('data:');

/**
 * May this be stored as a picture's address and shown as a picture: a web
 * address in full, a path of the member site, or an uploaded picture of a
 * kind and a size the pages can take.
 */
export function soundPicture(image: string): boolean {
  if (isUpload(image)) return image.length <= MOST_PICTURE && UPLOADED.test(image);
  return image.length <= MOST_ADDRESS && PLAIN.test(image) && (webAddress(image) || sitePath(image));
}

/** May this be stored as a link: a web address in full, a page of the member site («#/tournaments») or a path of it. */
export function soundLink(link: string): boolean {
  return link.length <= MOST_ADDRESS && PLAIN.test(link) && (webAddress(link) || sitePath(link) || link.startsWith('#/'));
}

/** What a picture's address is for the console to show it: itself, or the member site's for a path of it; null for one that is not sound. */
export function pictureSrc(image: string): string | null {
  if (!soundPicture(image)) return null;
  return sitePath(image) ? `${V1_URL}${image}` : image;
}

/** About how large an uploaded picture is, in KB. */
export function uploadKB(upload: string): number {
  const letters = upload.length - upload.indexOf(',') - 1;
  return Math.max(1, Math.round((letters * 3) / 4 / 1024));
}

// ---- The forms ----

/** A picture, its position and a link, as a form holds them: the banner's whole form, and part of an item's. */
export type PictureForm = {
  /** The picture's address as typed. */
  address: string;
  /** An uploaded picture, which stands in place of a typed address; null for none. One that came from a record may not be sound. */
  upload: string | null;
  link: string;
  posX: number;
  posY: number;
};
export type NewsForm = PictureForm & { title: string };

/** The first `most` letters, never half of a letter that is written in two. */
const cut = (s: string, most: number) => {
  const c = s.slice(0, most);
  return /[\uD800-\uDBFF]$/.test(c) ? c.slice(0, -1) : c;
};
/**
 * A word as a one-line field takes it. Such a field drops the line breaks
 * of whatever it is given, so a form drops them too: it holds what its
 * field shows, and stores no other.
 */
export const oneLine = (s: string) => s.replace(/[\r\n]/g, '');

/**
 * The form a banner or an item is changed in, as it opens: what is stored,
 * or nothing. What is stored comes into the form sound or not, so that it
 * is seen and put right there: nothing is dropped unasked.
 */
export function pictureForm(from: Pick<NewsItem, 'image' | 'link' | 'posX' | 'posY'> | null): PictureForm {
  const image = from?.image ?? '';
  return {
    address: isUpload(image) ? '' : cut(oneLine(image), MOST_ADDRESS),
    upload: isUpload(image) ? image : null,
    link: cut(oneLine(from?.link ?? ''), MOST_ADDRESS),
    posX: from?.posX ?? MIDDLE,
    posY: from?.posY ?? MIDDLE,
  };
}
export const newsForm = (item: NewsItem | null): NewsForm => ({ title: cut(oneLine(item?.title ?? ''), MOST_TITLE), ...pictureForm(item) });

/** What a form is refused for. 'upload': an uploaded picture of a kind or a size the pages cannot take, which only a record stored from elsewhere brings. */
export type FormError = 'title' | 'picture' | 'upload' | 'picture-needed' | 'link';
/** What a form gives once it is sound: the fields as they are stored. */
export type SponsorDraft = { imageUrl: string; link: string; posX: number; posY: number };
export type NewsDraft = SponsorDraft & { title: string };
type Checked<T> = { ok: true; value: T } | { ok: false; errors: FormError[] };

/** A position as it is stored: a whole number from 0 to 100, as V1 rounds it. */
const whole = (pos: number) => Math.round(Math.min(100, Math.max(0, Number.isFinite(pos) ? pos : MIDDLE)));

function pictureDraft(f: PictureForm, errors: FormError[]): SponsorDraft {
  const imageUrl = f.upload ?? f.address.trim();
  const link = f.link.trim();
  if (imageUrl !== '' && !soundPicture(imageUrl)) errors.push(f.upload !== null ? 'upload' : 'picture');
  if (link !== '' && !soundLink(link)) errors.push('link');
  const pictured = imageUrl !== '';
  return { imageUrl, link, posX: pictured ? whole(f.posX) : MIDDLE, posY: pictured ? whole(f.posY) : MIDDLE };
}

/** An item's form, looked at: a title there must be; a picture and a link need not be, and each is sound if given. */
export function newsDraft(f: NewsForm): Checked<NewsDraft> {
  const errors: FormError[] = [];
  const title = f.title.trim();
  if (title === '' || title.length > MOST_TITLE) errors.push('title');
  const rest = pictureDraft(f, errors);
  return errors.length ? { ok: false, errors } : { ok: true, value: { title, ...rest } };
}

/** The banner's form, looked at: a picture there must be, for a banner is its picture. */
export function sponsorDraft(f: PictureForm): Checked<SponsorDraft> {
  const errors: FormError[] = [];
  const rest = pictureDraft(f, errors);
  if (rest.imageUrl === '') errors.push('picture-needed');
  return errors.length ? { ok: false, errors } : { ok: true, value: rest };
}

// ---- The records ----

export type NewsRecord = { id: string; title: string; imageUrl: string; link: string; posX: number; posY: number; createdAt: number };
export type SponsorRecord = SponsorDraft;

/** The key a new item is stored at, in V1's form (store.js: saveNewsItem): «n_1765800000000_k3f9». `chance` is a Math.random(). */
export const newsKey = (now: number, chance: number) => `n_${now}_${chance.toString(36).slice(2, 6)}`;

/**
 * The record an item is stored as: V1's seven fields and no other, its `id`
 * the key it stands at. `seen` is the record the edit began from (null for a
 * new item): when it was made is kept where that says so, and is `now`
 * where it does not, as on V1.
 */
export function newsRecord(key: string, d: NewsDraft, seen: unknown, now: number): NewsRecord {
  return {
    id: key, title: d.title, imageUrl: d.imageUrl, link: d.link, posX: d.posX, posY: d.posY,
    createdAt: momentOf(own(seen, 'createdAt')) || now,
  };
}

/**
 * The record the banner is stored as: V1's four fields, and the «presented
 * by» brand the record already had (`seen`), which the banner's form does not
 * touch.
 */
export const sponsorRecord = (d: SponsorDraft, seen: unknown = null): SponsorRecord & { brand?: unknown } => {
  const brand = own(seen, 'brand');
  return { imageUrl: d.imageUrl, link: d.link, posX: d.posX, posY: d.posY, ...(brand ? { brand } : {}) };
};

/** What is left when the banner is taken away: the brand alone, or nothing. */
export const sponsorCleared = (seen: unknown): { brand: unknown } | null => {
  const brand = own(seen, 'brand');
  return brand ? { brand } : null;
};

// ---- «Presented by»: the sponsor's name and logo (the owner's word of 2026-12-21) ----
//
// Kept at sponsor/brand: { name, logoUrl }. The app shows it at the top
// right of every page and on its loading page, as «Presented by» and the
// logo, the way GHIN's app shows its sponsor. V1 does not read it.

/** The most letters of the company's name. */
export const MOST_BRAND_NAME = 40;
export type Brand = { name: string; logo: string; onWhite: boolean; raw: unknown };
/** onWhite: the logo is drawn on a white chip — for a dark logo, which the navy bar would hide. */
export type BrandDraft = { name: string; logoUrl: string; onWhite?: true };

/** sponsor/brand as the page shows it, from the sponsor record. */
export function brandOf(sponsorRaw: unknown): Brand {
  const b = own(sponsorRaw, 'brand');
  return { name: text(own(b, 'name')), logo: text(own(b, 'logoUrl')), onWhite: own(b, 'onWhite') === true, raw: b ?? null };
}

/** The brand's form, looked at: a logo there must be; the name is for those who cannot see the logo, and is said beside it. */
export function brandDraft(f: { name: string; upload: string | null; address: string; onWhite?: boolean }): Checked<BrandDraft> {
  const errors: FormError[] = [];
  const name = f.name.trim();
  const logoUrl = f.upload ?? f.address.trim();
  if (name === '' || name.length > MOST_BRAND_NAME) errors.push('title');
  if (logoUrl === '') errors.push('picture-needed');
  else if (!soundPicture(logoUrl)) errors.push(f.upload !== null ? 'upload' : 'picture');
  return errors.length ? { ok: false, errors } : { ok: true, value: { name, logoUrl, ...(f.onWhite ? { onWhite: true as const } : {}) } };
}

/** Are two values of the database the same, through and through; the order of an object's keys is nothing. */
export function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every(k => Object.hasOwn(b, k) && sameValue((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

/**
 * The change a transaction tries on what the server holds now
 * (src/data/news.ts): `next` (null to delete) goes in where the record is
 * still what the page read (`seen`; null for nothing there), and is left
 * standing where it is `next` already, which is how a write that did go
 * through reads when it is tried again. Anything else was changed by
 * somebody meanwhile and is left alone: undefined, which stores nothing.
 */
export const ifSeen = (seen: unknown, next: unknown) => (current: unknown): unknown => (
  sameValue(current ?? null, next ?? null) || sameValue(current ?? null, seen ?? null) ? next ?? null : undefined
);

/** news/ as the page holds it, with one item as it is stored now (null: not there any more). The others stay as they were, in their order. */
export function withItem(raw: unknown, key: string, value: unknown): Record<string, unknown> {
  const gone = value === null || value === undefined;
  const entries = childrenOf(raw).filter(([k]) => !(gone && k === key)).map(([k, v]): [string, unknown] => [k, k === key ? value : v]);
  if (!gone && !entries.some(([k]) => k === key)) entries.push([key, value]);
  return Object.fromEntries(entries);
}

// ---- A picture's position ----

/**
 * How far a picture drawn to cover a box (as the card and the banner draw
 * theirs) reaches past it each way, in the box's own pixels: along one way
 * at most, and along none where the two have one shape.
 */
export function overflowOf(pictureW: number, pictureH: number, boxW: number, boxH: number): { x: number; y: number } {
  if (!(pictureW > 0 && pictureH > 0 && boxW > 0 && boxH > 0)) return { x: 0, y: 0 };
  const scale = Math.max(boxW / pictureW, boxH / pictureH);
  return { x: Math.max(0, pictureW * scale - boxW), y: Math.max(0, pictureH * scale - boxH) };
}

/**
 * A position after the picture is dragged `by` pixels along a way it reaches
 * `over` pixels past its box: the picture follows the pointer, and the
 * position stays within 0 and 100. Where it reaches less than a pixel past,
 * there is nothing to drag.
 */
export function dragged(pos: number, by: number, over: number): number {
  if (!(over >= 1) || !Number.isFinite(by)) return pos;
  return Math.min(100, Math.max(0, pos - (by / over) * 100));
}

/** The banner at its widest and tallest on the member site (V1's stylesheet, src/tokens-redesign.css: .global-sponsor, .sponsor-img). */
export const BANNER_WIDEST = 560;
export const BANNER_TALLEST = 140;
/** Is a picture of this size ever cut by the banner: only one taller than the banner at its widest, and then from top and bottom alone. */
export const bannerCuts = (pictureW: number, pictureH: number) => pictureW > 0 && pictureH > 0 && pictureH * BANNER_WIDEST > pictureW * BANNER_TALLEST;
