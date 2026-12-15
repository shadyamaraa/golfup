// Ordering food from the club's restaurant, apart from any screen: what is
// on the menu and in what order, how it is searched, what a cart holds and
// comes to, when an order can be asked for, and the order as it is saved for
// the kitchen.
//
// V1's two pages carry these rules inline (src/app.js: renderFoodOrder and
// renderCheckout; src/store.js: loadMenu, loadTables, createOrder) and are
// not rewired to this file. The V2 app runs it, and scripts/test-food-order.mjs
// keeps V1's own lines beside it.
//
// Where the rules here are not V1's:
//   1. A dish and a table are known by the key they are kept under (V1: by
//      the id written inside the record). One that names no id of its own is
//      none, as in V1.
//   2. A dish is read as far as it can be: one with no name, or with no
//      price that is a whole number of tögrög above nought, is not on the
//      menu (V1's own form saves no dish without the two; it does save a
//      price with a fraction, and then shows and adds up the fraction).
//   3. A dish's second name is shown only where it says something the first
//      does not (V1 repeats «Chicken Fajita» under «Chicken Fajita»).
//   4. What is typed into the search is trimmed: spaces alone look for
//      nothing.
//   5. One dish is ordered 99 times at most.
//   6. At the order, a dish that has left the menu, was switched off, or is
//      not served today is left out of the order and of its total (V1 sends
//      the first under its id at a price of nought, the others as they are).
//   7. The name, the phone number and the note are cut to a length.
//   8. A time is asked for today or tomorrow, on a ten minutes' mark that
//      has not gone by (V1: any day and any minute, gone by or not).
//   9. With no table on record a table is not offered (V1 offers one, and
//      then refuses the order for want of it).
//  10. The member's coming games are put in order by the start they are
//      chosen by (V1 sorts them on a time it has not padded).
//  11. Every dish is asked for by naming no category (V1: by the word
//      'all', so a category that an admin calls «all» shows every dish).
//  12. The menu has sixty categories at most, the first in its order: the
//      dishes of one past them are found under every dish and by a search
//      (V1: a tab for each, however many).
//
// Kept as V1 has them: the day and the clock are the phone's own, which at
// the club is Ulaanbaatar's; whether a dish is served is asked of the day
// the order is made on, also when it is for tomorrow; an order is paid at
// the clubhouse (QPay is switched off in V1 too).
//
// Pure: nothing here reads a clock or a database by itself, and what it is
// given is not changed.
import { gameStartMs, isPlayerInGame } from './game-time.js';
import { isKey } from './matchplay.js';
import { isCount, isMap, numberOf } from './record-kinds.js';
import { soundCopy } from './sound-copy.js';

// ---- The menu, read soundly ----

/** More dishes than this are not read: the first of them are the menu. */
export const MOST_DISHES = 2000;
/** More tables than this are not read. */
export const MOST_TABLES = 300;
/** The longest a dish's name, its category and a table's label are read. */
export const MOST_NAME = 200;
/** The longest a dish's description and its picture's address are read. */
export const MOST_TEXT = 2000;
/** The most a dish costs, in tögrög. */
export const MOST_PRICE = 99999999;
/** The most categories a menu is cut into. */
export const MOST_CATEGORIES = 60;

/** The category of a dish that names none (V1's own word for it). */
export const NO_CATEGORY = 'Other';

const isName = (v) => typeof v === 'string' && v.length <= MOST_NAME && v.trim() !== '';
const wordOf = (v, most) => (typeof v === 'string' && v.length <= most ? v : '');
// A whole number of tögrög: a sum with a fraction in it could not be shown as
// what is written into the order.
const isPrice = isCount(MOST_PRICE);
/** Where something stands in an order of things: a number, or nothing said. */
const placeOf = (v) => {
  const n = numberOf(v);
  return Number.isFinite(n) ? n : undefined;
};

/** The entries of a place that can be records, each with the key it is kept under, `most` of them at most. */
function entriesOf(raw, most) {
  const copy = soundCopy(raw);
  if (!copy || typeof copy !== 'object') return [];
  const out = [];
  for (const [key, entry] of Object.entries(copy)) {
    if (out.length >= most) break;
    // V1 passes over an entry that names no id of its own.
    if (isKey(key) && isMap(entry) && entry.id) out.push([key, entry]);
  }
  return out;
}

/**
 * The dishes of menu/ as far as they can be read, in the order the database
 * hands them over: each with its key for an id, its names and descriptions
 * as words, its price as a number, and V1's three switches as V1 reads them
 * (`popular` and `weekdayOnly` by whether they hold anything, `available`
 * unless it is `false`).
 */
export function soundMenu(raw) {
  const out = [];
  for (const [key, entry] of entriesOf(raw, MOST_DISHES)) {
    const name = isName(entry.name) ? entry.name : isName(entry.nameEn) ? entry.nameEn : null;
    if (name === null || !isPrice(entry.price)) continue;
    out.push({
      id: key,
      name,
      nameEn: isName(entry.nameEn) ? entry.nameEn : '',
      nameKr: isName(entry.nameKr) ? entry.nameKr : '',
      description: wordOf(entry.description, MOST_TEXT),
      descriptionEn: wordOf(entry.descriptionEn, MOST_TEXT),
      category: isName(entry.category) ? entry.category.trim() : NO_CATEGORY,
      price: numberOf(entry.price),
      sortOrder: placeOf(entry.sortOrder),
      popular: !!entry.popular,
      weekdayOnly: !!entry.weekdayOnly,
      available: entry.available !== false,
      imageUrl: wordOf(entry.imageUrl, MOST_TEXT),
    });
  }
  return out;
}

/**
 * The restaurant's tables of tables/ as far as they can be read, in the
 * order they are offered (V1's store: by `sortOrder`). A table with no label
 * to show is not one to choose.
 */
export function soundTables(raw) {
  const out = [];
  for (const [key, entry] of entriesOf(raw, MOST_TABLES)) {
    const label = typeof entry.label === 'number' && Number.isFinite(entry.label) ? String(entry.label) : entry.label;
    if (!isName(label)) continue;
    out.push({ id: key, label: label.trim(), sortOrder: placeOf(entry.sortOrder) });
  }
  return out.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
}

// ---- The menu as it is shown ----

/**
 * The dishes that can be ordered, in the menu's order: what is asked for
 * most first, then by `sortOrder` (V1's store, loadMenu), and a dish that is
 * switched off not at all (V1's page).
 */
export function menuDishes(menu) {
  return menu
    .filter(dish => dish.available)
    .sort((a, b) => (Number(b.popular) - Number(a.popular)) || ((a.sortOrder || 0) - (b.sortOrder || 0)));
}

/** A category's name as its tab says it, where the name itself is too long for one. */
const SHORT_NAMES = new Map([["Golfer's Favorite", "Golfer's Fav"]]);

/**
 * The categories the dishes are in, each once: in the order of the lowest
 * `sortOrder` among its dishes, a dish that says none counting as 9999
 * (V1's page). The first of them is what the menu opens on. No more than
 * MOST_CATEGORIES of them, the first in that order: a category past them has
 * no tab of its own.
 */
export function menuCategories(dishes) {
  const lowest = new Map();
  for (const dish of dishes) {
    const at = dish.sortOrder ?? 9999;
    if (!lowest.has(dish.category) || at < lowest.get(dish.category)) lowest.set(dish.category, at);
  }
  return [...lowest.keys()]
    .sort((a, b) => lowest.get(a) - lowest.get(b))
    .slice(0, MOST_CATEGORIES)
    .map(key => ({ key, label: SHORT_NAMES.get(key) || key }));
}

/** What a search looks for: the words typed, without the space around them, small letters for capitals. */
export const searchOf = (text) => String(text ?? '').trim().toLowerCase();

/**
 * The dishes a list shows: those a search finds among all of them, whatever
 * category is chosen (V1), and with no search those of the category — or,
 * with no category named (null), every dish. A search looks in both names,
 * the Korean one and both descriptions.
 *
 * @param {any[]} dishes  the menu's dishes (menuDishes)
 * @param {{ category?: string|null, search?: string }} [ask]
 */
export function menuList(dishes, { category = null, search = '' } = {}) {
  const q = searchOf(search);
  if (q) {
    return dishes.filter(dish => [dish.name, dish.nameEn, dish.nameKr, dish.description, dish.descriptionEn]
      .some(word => word.toLowerCase().includes(q)));
  }
  return category === null ? dishes : dishes.filter(dish => dish.category === category);
}

/**
 * A dish in the reader's language: its name, a second name where it has
 * another to say, and what it is. Mongolian shows the Mongolian name first
 * and the English one under it; English the other way round.
 */
export function dishWords(dish, lang) {
  const english = lang === 'en';
  const name = english ? (dish.nameEn || dish.name) : dish.name;
  const other = english ? dish.name : dish.nameEn;
  return {
    name,
    second: other && other.trim() !== name.trim() ? other : '',
    description: english ? (dish.descriptionEn || dish.description) : dish.description,
  };
}

/** Saturday and Sunday, on the clock of whoever asks. */
export const isWeekend = (now) => [0, 6].includes(new Date(now).getDay());

/** Whether a dish is cooked today: one marked for working days is not, on a weekend. */
export const servedOn = (dish, now) => !(dish.weekdayOnly && isWeekend(now));

// ---- The cart ----

/** The most of one dish in an order. */
export const MOST_OF_A_DISH = 99;

/**
 * A cart is a list of { id, qty, name } in the order the dishes were first
 * put in — the order the kitchen reads them in. The name is the dish's as it
 * was then, for a line whose dish has since left the menu.
 */
export const cartQty = (cart, id) => cart.find(line => line.id === id)?.qty || 0;

/** One more of a dish. */
export function cartAdd(cart, dish) {
  if (!cart.some(line => line.id === dish.id)) return [...cart, { id: dish.id, qty: 1, name: dish.name }];
  return cart.map(line => (line.id === dish.id ? { ...line, qty: Math.min(MOST_OF_A_DISH, line.qty + 1) } : line));
}

/** One fewer of a dish; the last one takes it out. */
export function cartTake(cart, id) {
  return cart
    .map(line => (line.id === id ? { ...line, qty: line.qty - 1 } : line))
    .filter(line => line.qty > 0);
}

/**
 * What a cart comes to against the menu as it is now: a line for each dish
 * in it, at today's price, and the count and the total of the lines that can
 * be sent. A line is `out` when its dish is no longer to be had: 'menu' for
 * one that has left the menu or was switched off, 'weekday' for one not
 * served today.
 */
export function cartLines(cart, dishes, now) {
  const byId = new Map(dishes.map(dish => [dish.id, dish]));
  const lines = cart.map(({ id, qty, name }) => {
    const dish = byId.get(id);
    if (!dish) return { id, qty, name, dish: null, price: 0, sum: 0, out: 'menu' };
    const out = servedOn(dish, now) ? null : 'weekday';
    return { id, qty, name: dish.name, dish, price: dish.price, sum: out ? 0 : dish.price * qty, out };
  });
  const sent = lines.filter(line => !line.out);
  return {
    lines,
    count: sent.reduce((sum, line) => sum + line.qty, 0),
    total: sent.reduce((sum, line) => sum + line.sum, 0),
  };
}

// ---- Whose game the order is for ----

/** How many of the member's coming games are offered (V1's page: six). */
export const ORDER_GAMES_SHOWN = 6;

/**
 * The games an order can be said to be for: those the member plays in, or
 * waits for a seat in, that have not teed off, the soonest first.
 */
export function orderGames(games, memberId, now) {
  return (games || [])
    .filter(g => g && g.status !== 'deleted' && isPlayerInGame(g, memberId))
    .map(g => ({ g, ms: gameStartMs(g) }))
    .filter(x => x.ms >= now)
    .sort((a, b) => a.ms - b.ms)
    .slice(0, ORDER_GAMES_SHOWN)
    .map(x => x.g);
}

// ---- When the food is wanted ----

/** The hours a time can be asked for, and the minutes of each. */
export const PICKUP_HOURS = ['06', '07', '08', '09', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21', '22', '23'];
export const PICKUP_MINUTES = ['00', '10', '20', '30', '40', '50'];

const two = (n) => String(n).padStart(2, '0');
const dayOf = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;

/**
 * A moment as an order keeps a time: «2026-05-15T13:40», on the clock of
 * whoever writes it — what V1's own field hands over, and what the kitchen's
 * screen reads back on its own clock.
 */
export function pickupStamp(ms) {
  const d = new Date(ms);
  return `${dayOf(d)}T${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** Whether a word is such a time. */
export const isPickupTime = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v);

/**
 * The times that can be asked for: today's that have not gone by, and all of
 * tomorrow's. [{ key: 'today' | 'tomorrow', date, hours: [{ hour, minutes }] }]
 * — an hour with no minute left is not listed, and a day with no hour left
 * has an empty list.
 */
export function pickupDays(now) {
  const at = new Date(now);
  const stamp = pickupStamp(now);
  const day = (key, d) => {
    const date = dayOf(d);
    const hours = PICKUP_HOURS
      .map(hour => ({ hour, minutes: PICKUP_MINUTES.filter(minute => `${date}T${hour}:${minute}` > stamp) }))
      .filter(h => h.minutes.length > 0);
    return { key, date, hours };
  };
  return [
    day('today', at),
    day('tomorrow', new Date(at.getFullYear(), at.getMonth(), at.getDate() + 1)),
  ];
}

// ---- The order ----

/** How long the three typed fields are kept. */
export const ORDER_TEXT = { name: 40, phone: 20, notes: 200 };

/** Where the food is brought, in V1's own words for each. */
export const DELIVERY = ['table', 'outdoor', 'course'];

/** What a new order starts from: V1's page. */
export const ORDER_DEFAULTS = { delivery: 'outdoor', pickup: 'asap' };

/** Where food can be brought just now: to a table only when the restaurant has tables on record. */
export const deliveryChoices = (tables) => (tables.length ? DELIVERY : DELIVERY.filter(d => d !== 'table'));

/** Typed words as they are kept: no space around them, and no longer than `most` letters. */
export const typed = (v, most) => Array.from(String(v ?? '').trim()).slice(0, most).join('').trim();

/** Who the order is for, as V1's page fills it in: the member's first name, and their phone number. */
export function customerOf(member) {
  return {
    name: typed(member?.firstName || member?.name || '', ORDER_TEXT.name),
    phone: typed(member?.phone || '', ORDER_TEXT.phone),
  };
}

/**
 * What stands in the way of an order, or null. In V1's order of asking: a
 * name, a phone number, a table where the food goes to one, a time where one
 * is asked for — and, before all of them, something to send. 'late' is a
 * time that has gone by since it was chosen.
 *
 * form: { name, phone, delivery, tableId, pickup, pickupTime, notes }
 */
export function orderProblem({ form, lines, tables, now }) {
  if (!lines.some(line => !line.out)) return 'empty';
  if (!typed(form.name, ORDER_TEXT.name)) return 'name';
  if (!typed(form.phone, ORDER_TEXT.phone)) return 'phone';
  if (form.delivery === 'table' && !tables.some(table => table.id === form.tableId)) return 'table';
  if (form.pickup === 'scheduled') {
    if (!isPickupTime(form.pickupTime)) return 'time';
    if (form.pickupTime < pickupStamp(now)) return 'late';
  }
  return null;
}

/** A new order's key, as V1's store makes it: the moment it is made, and four letters. */
export const newOrderId = (now = Date.now(), random = Math.random) => `o_${now}_${random().toString(36).slice(2, 6)}`;

/**
 * The order as V1 saves it at orders/{id}, field for field (renderCheckout's
 * record with what createOrder adds to it): paid at the clubhouse, so the
 * kitchen has it at once — `status` 'paid', and `notified` false, which is
 * what the kitchen's own app listens for.
 *
 * The lines are a cart's (cartLines); those that are `out` are not sent.
 * Call it once orderProblem has found nothing.
 *
 * @param {{ id: string, now: number, memberId?: string|null, gameId?: string|null, lines: any[], form: any }} ask
 */
export function newOrder({ id, now, memberId, gameId, lines, form }) {
  const sent = lines.filter(line => !line.out);
  const delivery = DELIVERY.includes(form.delivery) ? form.delivery : ORDER_DEFAULTS.delivery;
  return {
    customerName: typed(form.name, ORDER_TEXT.name),
    customerPhone: typed(form.phone, ORDER_TEXT.phone),
    createdBy: memberId || null,
    gameId: isKey(gameId) ? gameId : null,
    items: sent.map(line => ({ itemId: line.id, name: line.name, price: line.price, qty: line.qty })),
    total: sent.reduce((sum, line) => sum + line.sum, 0),
    deliveryLocation: delivery,
    tableId: delivery === 'table' ? form.tableId : null,
    pickupTime: form.pickup === 'scheduled' ? form.pickupTime : 'asap',
    orderNotes: typed(form.notes, ORDER_TEXT.notes),
    paymentMethod: 'clubhouse',
    status: 'paid',
    paidAt: new Date(now).toISOString(),
    notified: false,
    id,
    createdAt: now,
  };
}
