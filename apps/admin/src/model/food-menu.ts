// «Меню»: the restaurant's menu and its tables, as V1's admin page keeps
// them (src/app.js: renderAdminMenuTab; src/store.js: loadMenu, saveMenuItem,
// deleteMenuItem, loadTables, saveTable, deleteTable), worked out apart from
// any screen.
//
// Two places of the database, which the member site and the app read when a
// member opens the menu:
//   menu/{key}    a dish: { id, name, nameEn, price, category, imageUrl,
//                 description, popular, available, sortOrder }, and on the
//                 dishes of the restaurant's own list also nameKr,
//                 descriptionEn, descriptionKr and weekdayOnly. Members see
//                 the dishes that are not switched off (`available` false),
//                 under their categories: what is asked for most (`popular`)
//                 first, then by `sortOrder`.
//   tables/{key}  a table of the restaurant: { id, label, sortOrder }, which
//                 a member chooses where the food is brought to a table.
//
// The records are V1's, field for field: V1's pages, the app and the kitchen
// go on reading them. What is the console's own:
//   - a dish and a table are known by the key they stand at, as in the app
//     (@ubgolf/core: food-order.js), and the record's `id` is written as
//     that key (V1's page goes by the `id` the record gives);
//   - a dish is changed only at a key such as V1 and the console make
//     (src/model/news.ts: plainKey); one under any other key is listed and
//     can be deleted;
//   - whatever stands under the two places is listed, so that what does not
//     belong there can be seen, put right or deleted (V1's lists pass over a
//     record with no `id`); a record the pages cannot show rightly is marked
//     (`whole`);
//   - the dishes are listed as the members' menu has them: under their
//     categories, in the menu's order (V1's admin list is one list);
//   - a price is a whole number of tögrög from 1, which is what the app
//     shows (V1's form also takes a fraction and a sum below nought);
//   - a picture's address is looked at before it is stored: a web address
//     in full or a path of the member site (src/model/news.ts);
//   - a name, a category and a description have their most letters, the
//     app's own;
//   - an edit leaves a dish where it stands in the order, also at place 0
//     (V1 moves that one to the end);
//   - a change is stored only where the record is still as the page read it
//     (src/model/news.ts: ifSeen);
//   - a new table's name is forty letters at most, and no two tables read
//     the same;
//   - nothing is added to a place that already holds as many records as the
//     app reads (2,000 dishes, 300 tables): one more would be stored and
//     not be seen.
// What the form does not hold stays in a dish's record as it was, as on V1:
// the Korean name, the other descriptions, the working-days mark.
import { MOST_DISHES, MOST_NAME, MOST_PRICE, MOST_TEXT, NO_CATEGORY } from '@ubgolf/core/food-order';
import { isKey } from '@ubgolf/core/matchplay';
import { isCount, numberOf } from '@ubgolf/core/record-kinds';
import { MOST_ADDRESS, isUpload, oneLine, pictureSrc, plainKey, soundPicture } from './news.ts';

export { MOST_NAME, MOST_PRICE, MOST_TEXT, NO_CATEGORY };
/** The most letters of a new table's name. */
export const MOST_LABEL = 40;
/** The most dishes the page lists, the first in the menu's order: as many as the app reads. */
export const MOST_LISTED = MOST_DISHES;
/** The most tables the page lists: as many as the app reads. */
export const MOST_TABLES = 300;
/** Is the menu full: a dish added to this many would be one too many for the app to read, and for the page to list. */
export const menuFull = (total: number) => total >= MOST_LISTED;
/** Are the tables as many as the app reads: one more would not be offered there. */
export const tablesFull = (total: number) => total >= MOST_TABLES;

export type Dish = {
  /** The place under menu/ it stands at: what an edit and a delete name. */
  key: string;
  /** The Mongolian name; '' where the record gives none. */
  name: string;
  nameEn: string;
  /** A whole number of tögrög from 1; null where the record gives no such price. */
  price: number | null;
  /** What the record gives for a price where that is no price, as far as it can be shown; '' for nothing. */
  priceAsWritten: string;
  /** The category as the record names it; '' where it names none. */
  category: string;
  /** The category the members' menu has it under: the record's own, or NO_CATEGORY. */
  group: string;
  /** The picture's address as the record has it, sound or not; '' where it gives none. */
  image: string;
  description: string;
  popular: boolean;
  /** false: switched off, and not on the members' menu. */
  available: boolean;
  /** Not served on a Saturday or a Sunday. The form does not hold it. */
  weekdayOnly: boolean;
  /** Where it stands in the order; undefined where the record does not say. */
  place: number | undefined;
  /** Can every page show it rightly: under a key that can be one, with that key for its `id`, a name and a price. */
  whole: boolean;
  /** Does it stand at a key the console stores at (plainKey): only then can it be changed. A dish changed there is whole. */
  keyed: boolean;
  /** The record as the database had it: a change is stored only while it is still this. */
  raw: unknown;
};
export type DishGroup = { category: string; /** Those listed. */ dishes: Dish[]; /** How many it has in all. */ total: number };
export type Menu = { groups: DishGroup[]; /** Every child of menu/. */ total: number; /** Those the groups hold. */ listed: number };

export type Table = { key: string; /** '' where the record gives none. */ label: string; place: number | undefined; whole: boolean; raw: unknown };

const own = (raw: unknown, key: string): unknown =>
  (raw !== null && typeof raw === 'object' && Object.hasOwn(raw, key) ? (raw as Record<string, unknown>)[key] : undefined);
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
/** What a place of the database holds, child by child: nothing for what holds none. */
const childrenOf = (raw: unknown): [string, unknown][] =>
  (raw !== null && typeof raw === 'object' ? Object.entries(raw).filter(([, v]) => v !== null && v !== undefined) : []);
const isRecord = (v: unknown) => v !== null && typeof v === 'object' && !Array.isArray(v);
/** A name as the app reads one: a word that says something, MOST_NAME letters at most. */
const named = (v: unknown): v is string => typeof v === 'string' && v.length <= MOST_NAME && v.trim() !== '';
const isPrice = isCount(MOST_PRICE);
/** A price where it is one: a whole number of tögrög from 1 to MOST_PRICE, as a number or written out in figures; null for anything else. */
export const priceOf = (v: unknown): number | null => (isPrice(v) ? numberOf(v) : null);
/** Where something stands in an order: a number, or one written out in figures; undefined for anything else. */
const placeOf = (v: unknown): number | undefined => {
  const n = numberOf(v);
  return Number.isFinite(n) ? n : undefined;
};

/** The first `most` letters, never half of a letter that is written in two. */
const cut = (s: string, most: number) => {
  const c = s.slice(0, most);
  return /[\uD800-\uDBFF]$/.test(c) ? c.slice(0, -1) : c;
};

function dishOf(key: string, v: unknown): Dish {
  const name = own(v, 'name');
  const price = own(v, 'price');
  const category = own(v, 'category');
  const sum = priceOf(price);
  return {
    key,
    name: text(name),
    nameEn: text(own(v, 'nameEn')),
    price: sum,
    priceAsWritten: sum !== null ? '' : typeof price === 'number' && Number.isFinite(price) ? cut(String(price), 24) : cut(text(price), 24),
    category: text(category),
    group: named(category) ? category.trim() : NO_CATEGORY,
    image: text(own(v, 'imageUrl')),
    description: text(own(v, 'description')),
    popular: !!own(v, 'popular'),
    available: own(v, 'available') !== false,
    weekdayOnly: !!own(v, 'weekdayOnly'),
    place: placeOf(own(v, 'sortOrder')),
    whole: isKey(key) && isRecord(v) && own(v, 'id') === key && named(name) && sum !== null,
    keyed: plainKey(key),
    raw: v,
  };
}

/** The menu's order, V1's (store.js: loadMenu): what is asked for most first, then by place, one that says none at 0. */
const byMenu = (a: Dish, b: Dish) => (Number(b.popular) - Number(a.popular)) || ((a.place || 0) - (b.place || 0));

/**
 * The categories of these dishes, each once, in the order of the lowest
 * place among its dishes, a dish that says none counting as 9999 (V1's
 * page: renderFoodOrder), and of two at one place the one whose dish comes
 * first, as in the app (V1's page puts a category named in whole figures
 * before the others at its place).
 */
function categoriesOf(dishes: Dish[]): string[] {
  const lowest = new Map<string, number>();
  for (const d of dishes) {
    const at = d.place ?? 9999;
    const had = lowest.get(d.group);
    if (had === undefined || at < had) lowest.set(d.group, at);
  }
  return [...lowest.keys()].sort((a, b) => (lowest.get(a) as number) - (lowest.get(b) as number));
}

/**
 * menu/ as the page lists it: every child, whatever it is, under its
 * category. The categories stand as the members' menu has them: those with
 * a dish that is on, in the menu's order, and after them those whose dishes
 * are all switched off, which members do not see. Within a category the
 * dishes are in the menu's order, switched off or not. A record the pages
 * cannot show rightly counts in that order like any other: with such a one
 * the pages themselves do not agree on it (V1 passes over a record with no
 * `id`, the app over one with no name or price). At most MOST_LISTED are
 * listed, the first in that order; `total` counts them all.
 */
export function menuOf(raw: unknown): Menu {
  const all = childrenOf(raw).map(([key, v]) => dishOf(key, v)).sort(byMenu);
  const shown = categoriesOf(all.filter(d => d.available));
  const onMenu = new Set(shown);
  const order = [...shown, ...categoriesOf(all.filter(d => !onMenu.has(d.group)))];
  const byGroup = new Map<string, Dish[]>(order.map(c => [c, []]));
  for (const d of all) (byGroup.get(d.group) as Dish[]).push(d);
  const groups: DishGroup[] = [];
  let listed = 0;
  for (const category of order) {
    if (listed >= MOST_LISTED) break;
    const dishes = byGroup.get(category) as Dish[];
    const part = dishes.slice(0, MOST_LISTED - listed);
    groups.push({ category, dishes: part, total: dishes.length });
    listed += part.length;
  }
  return { groups, total: all.length, listed };
}

/** The categories a menu's dishes name, in its order: what the form offers. NO_CATEGORY is none to name. */
export const categoriesNamed = (menu: Menu): string[] => menu.groups.map(g => g.category).filter(c => c !== NO_CATEGORY);

/**
 * tables/ as the page lists it: every child, whatever it is, in the order a
 * member is offered them (V1's store: by `sortOrder`, one that says none at
 * 0). At most MOST_TABLES are listed; `total` counts them all.
 */
export function tablesOf(raw: unknown): { tables: Table[]; total: number } {
  const all = childrenOf(raw).map(([key, v]): Table => {
    const label = own(v, 'label');
    // A label that is a number reads as its figures, as in the app.
    const word = typeof label === 'number' && Number.isFinite(label) ? String(label) : label;
    return { key, label: text(word), place: placeOf(own(v, 'sortOrder')), whole: isKey(key) && isRecord(v) && own(v, 'id') === key && named(word), raw: v };
  });
  all.sort((a, b) => (a.place || 0) - (b.place || 0));
  return { tables: all.slice(0, MOST_TABLES), total: all.length };
}

/** A price as the pages write it: «22,900₮». */
export const priceWords = (price: number) => `${String(price).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}₮`;

// ---- A dish's picture ----

/** May this be stored as a dish's picture: a typed address, never an uploaded picture, which would be read with the whole menu by everyone who opens it. */
export const soundAddress = (image: string) => !isUpload(image) && soundPicture(image);
/** What the console shows a dish's picture from; null where its address is not one to show. */
export const dishSrc = (image: string): string | null => (soundAddress(image) ? pictureSrc(image) : null);

// ---- The forms ----

export type DishForm = {
  name: string;
  nameEn: string;
  /** The price as typed: figures. */
  price: string;
  category: string;
  /** The picture's address as typed. */
  image: string;
  description: string;
  popular: boolean;
  available: boolean;
};

/** Words as a field of several lines takes them: each line ends the one way. */
const lines = (s: string) => s.replace(/\r\n?/g, '\n');

/**
 * The form a dish is changed in, as it opens: what is stored, or nothing.
 * What is stored comes into the form sound or not, so that it is seen and
 * put right there, but as its field shows it: a one-line field drops line
 * breaks (src/model/news.ts: oneLine). A new dish is on the menu, as on V1.
 */
export function dishForm(d: Dish | null): DishForm {
  return {
    name: cut(oneLine(d?.name ?? ''), MOST_NAME),
    nameEn: cut(oneLine(d?.nameEn ?? ''), MOST_NAME),
    price: d ? (d.price !== null ? String(d.price) : oneLine(d.priceAsWritten)) : '',
    category: cut(oneLine(d?.category ?? ''), MOST_NAME),
    image: cut(oneLine(d?.image ?? ''), MOST_ADDRESS),
    description: cut(lines(d?.description ?? ''), MOST_TEXT),
    popular: d?.popular ?? false,
    available: d?.available ?? true,
  };
}

/** What a dish's form is refused for, by the field. */
export type DishError = 'name' | 'nameEn' | 'price' | 'category' | 'picture' | 'description';
/** What a dish's form gives once it is sound: the fields as they are stored. */
export type DishDraft = { name: string; nameEn: string; price: number; category: string; imageUrl: string; description: string; popular: boolean; available: boolean };
type Checked<T, E> = { ok: true; value: T } | { ok: false; errors: E[] };

/** A typed price: figures alone, a whole number from 1 to MOST_PRICE; null for anything else. */
export function typedPrice(typed: string): number | null {
  const figures = typed.trim();
  return /^\d{1,8}$/.test(figures) ? priceOf(Number(figures)) : null;
}

/**
 * A dish's form, looked at: a name and a price there must be; the rest need
 * not be, and each is sound if given. Everything is stored without the
 * space around it, as on V1.
 */
export function dishDraft(f: DishForm): Checked<DishDraft, DishError> {
  const errors: DishError[] = [];
  const name = f.name.trim();
  const nameEn = f.nameEn.trim();
  const price = typedPrice(f.price);
  const category = f.category.trim();
  const imageUrl = f.image.trim();
  const description = f.description.trim();
  if (name === '' || name.length > MOST_NAME) errors.push('name');
  if (nameEn.length > MOST_NAME) errors.push('nameEn');
  if (price === null) errors.push('price');
  if (category.length > MOST_NAME) errors.push('category');
  if (imageUrl !== '' && !soundAddress(imageUrl)) errors.push('picture');
  if (description.length > MOST_TEXT) errors.push('description');
  if (errors.length || price === null) return { ok: false, errors };
  return { ok: true, value: { name, nameEn, price, category, imageUrl, description, popular: f.popular, available: f.available } };
}

/** What a new table's name is refused for: none or too long a one, or one that another table reads as. */
export type TableError = 'label' | 'taken';
/** The words of a name as two are held to be one: capitals are nothing. */
const sameWords = (s: string) => s.trim().toLowerCase();

/** A new table's name, looked at against the tables there are. */
export function tableDraft(typed: string, tables: Table[]): Checked<string, TableError> {
  const label = typed.trim();
  if (label === '' || label.length > MOST_LABEL) return { ok: false, errors: ['label'] };
  if (tables.some(t => sameWords(t.label) === sameWords(label))) return { ok: false, errors: ['taken'] };
  return { ok: true, value: label };
}

// ---- The records ----

/** The key a new dish is stored at, in V1's form (store.js: saveMenuItem): «m_1765800000000_k3f9». `chance` is a Math.random(). */
export const dishKey = (now: number, chance: number) => `m_${now}_${chance.toString(36).slice(2, 6)}`;
/** The key a new table is stored at, in V1's form (store.js: saveTable): «tbl_1765800000000_k3f9». */
export const tableKey = (now: number, chance: number) => `tbl_${now}_${chance.toString(36).slice(2, 6)}`;

/**
 * The record a dish is stored as: V1's own (renderAdminMenuTab's save, with
 * the `id` its store adds), its `id` the key it stands at. `seen` is the
 * record the edit began from (null for a new dish): what the form does not
 * hold stays as it was there, and so does the dish's place in the order
 * where the record says one; a dish with none stands at `now`, the last, as
 * a new one does on V1.
 */
export function dishRecord(key: string, d: DishDraft, seen: unknown, now: number): Record<string, unknown> {
  const place = own(seen, 'sortOrder');
  return {
    ...(isRecord(seen) ? seen as Record<string, unknown> : {}),
    name: d.name, nameEn: d.nameEn, price: d.price, category: d.category, imageUrl: d.imageUrl, description: d.description,
    popular: d.popular, available: d.available,
    sortOrder: placeOf(place) === undefined ? now : place,
    id: key,
  };
}

/** The record a new table is stored as: V1's three fields. It stands last, as on V1. */
export const tableRecord = (key: string, label: string, now: number) => ({ id: key, label, sortOrder: now });
