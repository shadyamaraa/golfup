// A member's food orders, apart from any screen: which of the orders handed
// over are the member's own and in what order, what one says as far as it
// can be read, where it stands with the kitchen, whether it is still on its
// way, and how far back a read of the orders reaches.
//
// V1's two pages carry these rules inline (src/app.js: renderMyOrders,
// orderStatusChip and renderOrderDetail; src/store.js: onOrdersChanged and
// onOrderChanged) and are not rewired to this file. The V2 app runs it, and
// scripts/test-member-orders.mjs keeps V1's own lines beside it.
//
// Where the rules here are not V1's:
//   1. An order is known by the key it is kept under (V1: by the id written
//      inside the record, where one is).
//   2. An order is read as far as it can be. A line of it with no name is
//      still a line, shown without one; a count that is none reads as one;
//      a price that is none comes to no sum; a total that is no amount is
//      not shown as nought. A name, a phone number and a note are cut to a
//      length, and an order has two hundred lines at most.
//   3. Of two orders made the same moment the one with the later key comes
//      first (V1: as the database hands them over).
//   4. A time the food was asked for is read where it is one: a day and a
//      minute that there are. Anything else written there says nothing
//      (V1 shows it as it stands).
//   5. An order is «on its way» while the kitchen has it, or it waits to be
//      paid for, and for twelve hours after it was made — or after the time
//      it was asked for, where that is later. After that it is history,
//      whatever its record still says. V1 has one list and no such thing;
//      the app's hub and its list of orders both go by this.
//   6. An order's page is the member's own order's: any other is not found.
//   7. Orders are read from the newest back, so many at a time, and the
//      member's own are picked out of them. What was read says how far back
//      it reaches, and whether that is all there is (V1 reads every order
//      there has ever been).
//
// Kept as V1 has them: whose an order is (`createdBy`), the newest first by
// the moment each was made, the three words for where an order stands — a
// status that is neither «paid» nor «completed» reads as waiting — the four
// steps and which of them are reached, and where the food is brought (what
// names neither a table nor the course is the terrace).
//
// Pure: nothing here reads a clock or a database by itself, and what it is
// given is not changed.
import { MOST_NAME, MOST_PRICE, MOST_TEXT, isPickupTime, pickupStamp } from './food-order.js';
import { isKey } from './matchplay.js';
import { isMap, numberOf } from './record-kinds.js';

// ---- An order's key ----

/** No order was made before this (V1 began to take them in 2026): a key that names an earlier moment names none. */
const FIRST_MOMENT = Date.UTC(2020, 0, 1);
/** The last moment a calendar has. */
const LAST_MOMENT = 8.64e15;

/**
 * Orders are saved under 'o_<when, in ms>_<four letters>' (V1's store), so
 * a key is also a time. This is the lowest key an order made at `ms` or
 * later can have.
 */
export const orderKeyFrom = (ms) => `o_${Math.max(0, Math.floor(ms))}`;

/** The moment a key says its order was made at, or null for a key that says none. */
export function keyMoment(key) {
  const found = typeof key === 'string' ? /^o_(\d{1,16})(?:_|$)/.exec(key) : null;
  if (!found) return null;
  const ms = Number(found[1]);
  return ms >= FIRST_MOMENT && ms <= LAST_MOMENT ? ms : null;
}

// ---- An order, read soundly ----

/** More lines than this are not read: the first of them are the order. */
export const MOST_LINES = 200;
/** The most of one dish a line is read as. */
export const MOST_OF_A_LINE = 9999;
/** The most an order comes to, in tögrög, that is shown. */
export const MOST_TOTAL = 999999999999;

/** Where an order stands, in V1's own words for each. */
export const ORDER_STATUS = ['pending', 'paid', 'completed'];

// Words as they are shown: no space around them, and no longer than `most`
// letters. A number written where a word should be is its figures (a phone
// number); anything else is no word.
const wordOf = (v, most) => {
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  if (typeof v !== 'string') return '';
  // Twice the letters is room enough for any that are written in two halves.
  return Array.from(v.slice(0, most * 2).trim()).slice(0, most).join('').trim();
};

/** A moment a calendar has, as a number or written out; null for anything else. */
const momentOf = (v) => {
  const n = numberOf(v);
  return n > 0 && n <= LAST_MOMENT ? n : null;
};

/**
 * The moment a kept time names — «2026-05-15T13:40», on the clock of
 * whoever reads it, as the kitchen's screen reads it — or null for what is
 * no such time: another shape, or a day or a minute that there is not.
 */
export function pickupMoment(stamp) {
  if (!isPickupTime(stamp)) return null;
  const [year, month, day, hour, minute] = stamp.split(/[-T:]/).map(Number);
  const at = new Date(year, month - 1, day, hour, minute).getTime();
  return pickupStamp(at) === stamp ? at : null;
}

/** The lines of an order: each thing in `items` that is a record, the first MOST_LINES of them. */
function linesOf(items) {
  const out = [];
  if (!items || typeof items !== 'object') return out;
  // The database hands a list back as a map once a place in it was emptied.
  for (const item of Array.isArray(items) ? items : Object.values(items)) {
    if (out.length >= MOST_LINES) break;
    if (!isMap(item)) continue;
    const count = numberOf(item.qty);
    const qty = count >= 1 ? Math.min(MOST_OF_A_LINE, Math.floor(count)) : 1;
    const cost = numberOf(item.price);
    // Nought is nought, whichever way it was written.
    const price = cost >= 0 && cost <= MOST_PRICE ? cost + 0 : null;
    out.push({ name: wordOf(item.name, MOST_NAME), qty, price, sum: price === null ? null : price * qty });
  }
  return out;
}

/**
 * An order as far as it can be read, from the record kept under `key`; null
 * for what is no order of anybody's: not a record, or one that names nobody
 * who made it.
 *
 *   id         the key
 *   createdBy  who made it
 *   status     'pending' | 'paid' | 'completed', or null for anything else
 *   createdAt  the moment it was made, or null
 *   total      what it comes to as it was saved, or null
 *   lines      [{ name, qty, price, sum }] — `name` '' where none is written,
 *              `price` and `sum` null where no price is
 *   name, phone, notes   who it is for and what they asked, as words
 *   place      'table' | 'outdoor' | 'course'
 *   tableId    the table's key, where the food goes to one and one is named
 *   pickup     'asap', a kept time («2026-05-15T13:40»), or null where
 *              something else is written
 *   payment    'clubhouse' | 'qpay', or null
 */
export function soundOrder(key, raw) {
  if (!isKey(key) || !isMap(raw) || !isKey(raw.createdBy)) return null;
  const total = numberOf(raw.total);
  const place = raw.deliveryLocation === 'table' ? 'table' : raw.deliveryLocation === 'course' ? 'course' : 'outdoor';
  const asked = raw.pickupTime;
  return {
    id: key,
    createdBy: raw.createdBy,
    status: ORDER_STATUS.includes(raw.status) ? raw.status : null,
    createdAt: momentOf(raw.createdAt),
    total: total >= 0 && total <= MOST_TOTAL ? total + 0 : null,
    lines: linesOf(raw.items),
    name: wordOf(raw.customerName, MOST_NAME),
    phone: wordOf(raw.customerPhone, MOST_NAME),
    notes: wordOf(raw.orderNotes, MOST_TEXT),
    place,
    tableId: place === 'table' && isKey(raw.tableId) ? raw.tableId : null,
    // The kitchen's screen cooks at once what names no time at all.
    pickup: asked === 'asap' || !asked ? 'asap' : pickupMoment(asked) !== null ? asked : null,
    payment: raw.paymentMethod === 'clubhouse' || raw.paymentMethod === 'qpay' ? raw.paymentMethod : null,
  };
}

// The newest first; of two made the same moment, the later key. One that
// says no moment comes after all that do (V1 counts it as made at nought).
const newestFirst = (a, b) => ((b.createdAt || 0) - (a.createdAt || 0)) || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0);

/**
 * The member's own orders among what a read of orders/ handed over (a map
 * of key to record), the newest first. Nobody else's is read past its
 * `createdBy`.
 */
export function memberOrders(raw, memberId) {
  if (!isKey(memberId) || !raw || typeof raw !== 'object') return [];
  const out = [];
  for (const key of Object.keys(raw)) {
    const entry = raw[key];
    if (!isMap(entry) || entry.createdBy !== memberId) continue;
    const order = soundOrder(key, entry);
    if (order) out.push(order);
  }
  return out.sort(newestFirst);
}

/** The member's own order kept under `key`, from that record; null for anybody else's and for none. */
export function memberOrder(key, raw, memberId) {
  if (!isKey(memberId) || !isMap(raw) || raw.createdBy !== memberId) return null;
  return soundOrder(key, raw);
}

// ---- Where an order stands ----

/** Where an order stands as it is worded: V1's chip, which calls waiting whatever is neither paid nor done. */
export const orderStage = (order) => order.status || 'pending';

/** The four steps an order goes through, as V1's page names them. */
export const TRACK_STEPS = ['ordered', 'paid', 'preparing', 'ready'];

/**
 * How far along an order is (V1's page): for each step, whether it is
 * 'reached', the 'current' one, or still 'ahead', and whether the line that
 * leads on from it is reached. An order waiting to be paid for stands at
 * «paid» as its current step; one the kitchen has, at «preparing»; a
 * finished one has reached all four.
 */
export function orderTrack(order) {
  // The last step reached: the order itself, its payment, or the last of the four.
  const reached = order.status === 'completed' ? 3 : order.status === 'paid' ? 1 : 0;
  return TRACK_STEPS.map((step, i) => ({
    step,
    // The step after it is where the order stands now.
    state: i <= reached ? 'reached' : i === reached + 1 ? 'current' : 'ahead',
    line: i < reached,
  }));
}

/** How many dishes an order is, counting two of one dish as two. */
export const orderPieces = (order) => order.lines.reduce((sum, line) => sum + line.qty, 0);

// ---- An order that is on its way ----

/**
 * How long an order stays on its way: this long after it was made, or after
 * the time it was asked for. An order is made and served within the day, so
 * half a day covers a morning order for the evening; one left open longer
 * than that was forgotten, not cooking.
 */
export const ON_WAY_MS = 12 * 60 * 60 * 1000;

/**
 * An order made a moment ago on another device, whose clock runs a little
 * ahead of this phone's, is still this member's order.
 */
export const CLOCK_SLACK_MS = 5 * 60 * 1000;

/**
 * How far back an order that is still on its way can have been made, when
 * it was made in the app: a time is asked for today or tomorrow, so no more
 * than two days ahead, and it is on its way for ON_WAY_MS after that.
 */
export const ON_WAY_BACK_MS = 2 * 24 * 60 * 60 * 1000 + ON_WAY_MS;

/**
 * Whether an order is still on its way at `now`: paid and with the kitchen,
 * or waiting for its payment; made no further ahead of this clock than
 * another clock may run; and not left open longer than ON_WAY_MS past the
 * later of the moment it was made and the time it was asked for.
 */
export function isOnWay(order, now) {
  if (order.status !== 'paid' && order.status !== 'pending') return false;
  if (order.createdAt === null || order.createdAt - now > CLOCK_SLACK_MS) return false;
  const due = order.pickup && order.pickup !== 'asap' ? pickupMoment(order.pickup) : null;
  const from = due !== null && due > order.createdAt ? due : order.createdAt;
  return now - from <= ON_WAY_MS;
}

/** A member's orders (memberOrders) in two: those on their way, and the rest — each still the newest first. */
export function splitOrders(orders, now) {
  const onWay = [];
  const past = [];
  for (const order of orders) (isOnWay(order, now) ? onWay : past).push(order);
  return { onWay, past };
}

// ---- How far back a read reaches ----

/**
 * How many of the newest orders are read, first and each time the member
 * asks for earlier ones. Past the last of them nothing earlier is read.
 */
export const ORDER_READS = [500, 1000, 2000, 4000, 8000];

/** The next, wider read after one of `asked` orders, or null after the widest. */
export function widerRead(asked) {
  const at = ORDER_READS.indexOf(asked);
  return at >= 0 && at < ORDER_READS.length - 1 ? ORDER_READS[at + 1] : null;
}

/**
 * What a read of the newest `asked` orders reached, from what it handed
 * over: `whole` when it handed over fewer than were asked for — that is
 * every order there is — and otherwise `since`, the moment the earliest of
 * them was made by its key (null where that key says none).
 */
export function readReach(raw, asked) {
  const keys = raw && typeof raw === 'object' ? Object.keys(raw) : [];
  if (keys.length < asked) return { count: keys.length, whole: true, since: null };
  let first = keys[0];
  for (const key of keys) if (key < first) first = key;
  return { count: keys.length, whole: false, since: keyMoment(first) };
}
