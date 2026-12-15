// What the member's orders (15 · Миний захиалга) and an order's own page
// show, worked out from the data alone so that it can be tested without a
// phone. The rules — whose an order is and the order they come in, what one
// says as far as it can be read, where it stands, which is still on its way,
// and how far back a read reaches — are the shared ones
// (@ubgolf/core/member-orders), which V1's two pages are held to; here they
// are turned into cards, rows and words.
import {
  CLOCK_SLACK_MS, isOnWay, memberOrder, memberOrders, orderStage, orderTrack, pickupMoment, readReach, splitOrders, widerRead,
} from '@ubgolf/core/member-orders';
import { PLACE_KEY, type Place, type Table } from '../food/food-model.ts';
import { plainDay, type Lang } from '../i18n/dates.ts';
import type { Key } from '../i18n/index.ts';
import { money } from '../i18n/money.ts';
import type { T } from '../play/list-model.ts';

export type OrderStatus = 'pending' | 'paid' | 'completed';
export type OrderLine = { name: string; qty: number; price: number | null; sum: number | null };
/** An order as the shared rule reads one (soundOrder). */
export type Order = {
  id: string; createdBy: string; status: OrderStatus | null; createdAt: number | null; total: number | null; lines: OrderLine[];
  name: string; phone: string; notes: string; place: Place; tableId: string | null; pickup: string | null;
  payment: 'clubhouse' | 'qpay' | null;
};

// What can be an order's id in an address: V1 makes 'o_<ms>_<four letters>'.
// Nothing that could address a place inside another record, and no word
// every object answers to.
const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;

/** An id an order's page can be opened by, as it stands in an address; null for anything else. */
export function orderId(id: unknown): string | null {
  return typeof id === 'string' && SAFE_ID.test(id) && !(id in Object.prototype) ? id : null;
}

// ---- Words ----

/** A name that is none. */
const NO_NAME = '—';
/** An amount that is none. */
const NO_SUM = '–';

const STATUS_KEY: Record<OrderStatus, Key> = { pending: 'orderStatusPending', paid: 'orderStatusPaid', completed: 'orderStatusCompleted' };
export type StepKey = 'ordered' | 'paid' | 'preparing' | 'ready';
export type StepState = 'reached' | 'current' | 'ahead';
const STEP_KEY: Record<StepKey, Key> = { ordered: 'trackOrdered', paid: 'orderStatusPaid', preparing: 'trackPreparing', ready: 'trackReady' };
const STATE_KEY: Record<StepState, Key> = { reached: 'stepReached', current: 'stepCurrent', ahead: 'stepAhead' };

const two = (n: number) => String(n).padStart(2, '0');
const clock = (d: Date) => `${two(d.getHours())}:${two(d.getMinutes())}`;
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/**
 * A moment as an order's card says it — when the order was made, and when
 * the food is wanted: «Өнөөдөр · 12:40», «Өчигдөр · 18:05»,
 * «Маргааш · 07:30», and the day itself when it is none of the three
 * («5-р сарын 9 · 13:10», the year with it when that is another one). ''
 * for no moment.
 */
export function cardMoment(ms: number | null, now: number, lang: Lang, t: T): string {
  if (ms === null) return '';
  const d = new Date(ms);
  const today = new Date(now);
  const dayFrom = (by: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + by);
  const day = sameDay(d, today) ? t('today') : sameDay(d, dayFrom(-1)) ? t('yesterday') : sameDay(d, dayFrom(1)) ? t('tomorrow')
    : plainDay(ms, today, lang);
  return `${day} · ${clock(d)}`;
}

/**
 * When an order was made, as its row says it: V1's «05/09 13:10», with the
 * year before it when that is another one. '' for one that says no moment.
 */
export function rowWhen(ms: number | null, now: number): string {
  if (ms === null) return '';
  const d = new Date(ms);
  const day = `${two(d.getMonth() + 1)}/${two(d.getDate())} ${clock(d)}`;
  return d.getFullYear() === new Date(now).getFullYear() ? day : `${d.getFullYear()}/${day}`;
}

// ---- An order's card ----

export type TrackStep = {
  key: StepKey;
  label: string;
  state: StepState;
  /** Whether the line that leads on from this step is reached. */
  line: boolean;
};
export type Fact = { key: string; label: string; value: string };
export type CardLine = { key: string; name: string; qty: number; /** «37,900₮», '' where the line says no price. */ sum: string };
export type OrderCard = {
  id: string;
  /** Whether its page can be opened: by a key that can stand in an address. */
  opens: boolean;
  /** Still on its way: drawn on yellow. */
  onWay: boolean;
  steps: TrackStep[];
  /** The steps as a screen reader says them. */
  said: string;
  /** When it was made, where the food is brought, when it is wanted. */
  facts: Fact[];
  lines: CardLine[];
  total: string;
};

function cardOf(order: Order, now: number, lang: Lang, tables: Table[] | null, t: T): OrderCard {
  const steps = (orderTrack(order) as { step: StepKey; state: StepState; line: boolean }[])
    .map((s): TrackStep => ({ key: s.step, label: t(STEP_KEY[s.step]), state: s.state, line: s.line }));
  // The table by its name, where the tables are read and still have it.
  const table = order.tableId && tables ? tables.find(x => x.id === order.tableId) : undefined;
  const facts: Fact[] = [];
  const made = cardMoment(order.createdAt, now, lang, t);
  if (made) facts.push({ key: 'made', label: t('orderedAt'), value: made });
  facts.push({ key: 'where', label: t('deliveryLocation'), value: table ? `${t(PLACE_KEY.table)} · ${table.label}` : t(PLACE_KEY[order.place]) });
  // The time asked for, in the words the moment it was made is said in: an old order's is a day of another week, or year.
  const wanted = order.pickup === 'asap' ? t('pickupAsap') : order.pickup ? cardMoment(pickupMoment(order.pickup) as number | null, now, lang, t) : '';
  if (wanted) facts.push({ key: 'when', label: t('pickupTime'), value: wanted });
  return {
    id: order.id,
    opens: orderId(order.id) !== null,
    onWay: isOnWay(order, now) as boolean,
    steps,
    said: `${t('orderProgress')}. ${steps.map(s => `${s.label}: ${t(STATE_KEY[s.state])}`).join('. ')}.`,
    facts,
    lines: order.lines.map((line, i): CardLine => ({
      key: String(i), name: line.name || NO_NAME, qty: line.qty, sum: line.sum === null ? '' : money(line.sum),
    })),
    total: order.total === null ? NO_SUM : money(order.total),
  };
}

// ---- The list ----

/** How many dishes a row names before it says there are more. */
export const ROW_DISHES = 12;

export type HistoryRow = {
  id: string;
  opens: boolean;
  /** V1's one line of dishes: «Будаатай хуурга ×2, Кока-кола 300мл ×2». */
  dishes: string;
  /** «05/09 13:10 · Гүйцэтгэсэн» */
  line: string;
  total: string;
  /** The row as a screen reader says it. */
  said: string;
};

function rowOf(order: Order, now: number, t: T): HistoryRow {
  const names = order.lines.slice(0, ROW_DISHES).map(line => `${line.name || NO_NAME} ×${line.qty}`);
  const dishes = names.length ? `${names.join(', ')}${order.lines.length > ROW_DISHES ? ', …' : ''}` : NO_NAME;
  const status = t(STATUS_KEY[orderStage(order) as OrderStatus]);
  const when = rowWhen(order.createdAt, now);
  const total = order.total === null ? NO_SUM : money(order.total);
  return {
    id: order.id,
    opens: orderId(order.id) !== null,
    dishes,
    line: when ? `${when} · ${status}` : status,
    total,
    said: [dishes, when, status, order.total === null ? '' : total].filter(Boolean).join(', '),
  };
}

export type OrdersList = {
  /** The orders on their way, the newest first: a card each. */
  cards: OrderCard[];
  /** The rest, the newest first: a row each. */
  rows: HistoryRow[];
  /**
   * Nothing of the member's was read: 'ever' when every order there is was
   * read, 'here' when only the newest of them were.
   */
  none: 'ever' | 'here' | null;
  /** How far back what is shown reaches, in words; '' when it is every order there is. */
  period: string;
  /**
   * Earlier orders: there are none ('whole'), they can be asked for ('more'),
   * or the widest read has been made and nothing earlier is shown ('end').
   */
  earlier: 'whole' | 'more' | 'end';
  /** How many orders the next, wider read asks for; null when there is none to make. */
  next: number | null;
  /** Whether a card names a table: its name is then read from the restaurant's tables. */
  wantsTables: boolean;
};

/**
 * The member's orders as the screen draws them, from what a read of the
 * newest `asked` orders handed over: those on their way as cards, the rest
 * as rows, and what the read reached.
 *
 * `tables` are the restaurant's tables where they have been read, null
 * where they have not: a card then names the place without the table.
 */
export function ordersList({ raw, asked, memberId, now, lang, tables, t }: {
  raw: unknown; asked: number; memberId: string; now: number; lang: Lang; tables: Table[] | null; t: T;
}): OrdersList {
  const orders = memberOrders(raw, memberId) as Order[];
  const { onWay, past } = splitOrders(orders, now) as { onWay: Order[]; past: Order[] };
  const reach = readReach(raw, asked) as { count: number; whole: boolean; since: number | null };
  const next = reach.whole ? null : (widerRead(asked) as number | null);
  // A first key that says a moment still to come says nothing of how far back the read goes.
  const since = reach.since !== null && reach.since <= now + CLOCK_SLACK_MS ? reach.since : null;
  return {
    cards: onWay.map(order => cardOf(order, now, lang, tables, t)),
    rows: past.map(order => rowOf(order, now, t)),
    none: orders.length > 0 ? null : reach.whole ? 'ever' : 'here',
    period: reach.whole ? '' : since !== null ? t('ordersPeriod', { from: plainDay(since, new Date(now), lang) }) : t('ordersRecent'),
    earlier: reach.whole ? 'whole' : next !== null ? 'more' : 'end',
    next,
    wantsTables: onWay.some(order => order.tableId !== null),
  };
}

// ---- An order's page ----

export type OrderPage = {
  /** «Идэвхтэй захиалга» while it is on its way; after that, where it stands. */
  title: string;
  card: OrderCard;
  /** Who the order is for, how it is paid for and what was asked: each only where the order says it. */
  who: Fact[];
  wantsTable: boolean;
};

/**
 * An order's own page, from the record kept under `id`: the member's own
 * order in full, or null — there is none under that key, or it is not
 * theirs.
 */
export function orderPage({ id, raw, memberId, now, lang, tables, t }: {
  id: string; raw: unknown; memberId: string; now: number; lang: Lang; tables: Table[] | null; t: T;
}): OrderPage | null {
  const order = memberOrder(id, raw, memberId) as Order | null;
  if (!order) return null;
  const card = cardOf(order, now, lang, tables, t);
  const who: Fact[] = [];
  if (order.name) who.push({ key: 'name', label: t('customerName'), value: order.name });
  if (order.phone) who.push({ key: 'phone', label: t('customerPhone'), value: order.phone });
  if (order.payment) who.push({ key: 'payment', label: t('payment'), value: t(order.payment === 'qpay' ? 'payQpay' : 'payClubhouse') });
  if (order.notes) who.push({ key: 'notes', label: t('orderNotes'), value: order.notes });
  return {
    title: card.onWay ? t('activeOrder') : t(STATUS_KEY[orderStage(order) as OrderStatus]),
    card,
    who,
    wantsTable: order.tableId !== null,
  };
}
