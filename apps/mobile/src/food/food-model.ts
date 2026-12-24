// What the menu (14 · Хоолны цэс) and the checkout (14b · Сагс ба төлбөр)
// show, worked out from the data alone so that it can be tested without a
// phone. The rules — the menu's order and its search, what a cart comes to,
// what an order is asked for and what is saved — are the shared ones
// (@ubgolf/core/food-order), which V1's two pages are held to; here they are
// turned into rows, tabs and words.
import {
  NO_CATEGORY, MOST_OF_A_DISH, ORDER_DEFAULTS,
  cartLines, cartQty, deliveryChoices, dishWords, menuCategories, menuDishes, menuList, orderGames, orderProblem, pickupDays,
  searchOf, servedOn, soundMenu, soundTables,
} from '@ubgolf/core/food-order';
import { isBookableCourse } from '@ubgolf/core/game-create';
import { webAddress } from '../club/club-model.ts';
import type { Game } from '../data/games.ts';
import { briefDay, type Lang } from '../i18n/dates.ts';
import type { Key } from '../i18n/index.ts';
import { money } from '../i18n/money.ts';
import type { T } from '../play/list-model.ts';

/** A dish as the shared rule reads one (soundMenu). */
export type Dish = {
  id: string; name: string; nameEn: string; nameKr: string; description: string; descriptionEn: string; category: string;
  price: number; sortOrder: number | undefined; popular: boolean; weekdayOnly: boolean; available: boolean; imageUrl: string;
};
export type Table = { id: string; label: string; sortOrder: number | undefined };
/** One dish in the cart, with the name it had when it went in. */
export type CartLine = { id: string; qty: number; name: string };
/** A cart's line against the menu as it is now (cartLines): `out` says why it cannot be sent, when it cannot. */
export type SentLine = {
  id: string; qty: number; name: string; dish: Dish | null; price: number; sum: number; out: 'menu' | 'weekday' | null;
};
/** What a cart comes to: its lines, and the count and the total of those that can be sent. */
const sumsOf = (cart: CartLine[], dishes: Dish[], now: number) =>
  cartLines(cart, dishes, now) as { lines: SentLine[]; count: number; total: number };

export type Place = 'table' | 'outdoor' | 'course';
export type Pickup = 'asap' | 'scheduled';
/** What the checkout's fields hold. */
export type OrderForm = {
  name: string; phone: string; delivery: Place; tableId: string | null; pickup: Pickup; pickupTime: string; notes: string;
};
export type Problem = 'empty' | 'name' | 'phone' | 'table' | 'time' | 'late';

/** The dishes that can be ordered, in the menu's order, from whatever menu/ holds. */
export const dishesOf = (raw: unknown): Dish[] => menuDishes(soundMenu(raw)) as Dish[];
/** The restaurant's tables, in the order they are offered, from whatever tables/ holds. */
export const tablesOf = (raw: unknown): Table[] => soundTables(raw) as Table[];

// ---- The menu (14) ----

export type MenuTab = {
  /** What tells the tabs apart: «Бүгд» has a key no category's can be. */
  key: string;
  /** The category the tab shows, or null: every dish. */
  category: string | null;
  label: string;
  on: boolean;
};
export type DishRow = {
  id: string;
  name: string;
  /** The name in the other language, where it says something else. */
  second: string;
  description: string;
  /** «22,900₮» */
  price: string;
  popular: boolean;
  /** The picture's address, or null: none given, or not one a phone may fetch. */
  picture: string | null;
  /** Not cooked today: «Зөвхөн ажлын өдөр» stands where the buttons would. */
  held: boolean;
  qty: number;
  /** As many in the cart as one order takes: «+» is not to be pressed. */
  full: boolean;
};
export type MenuPage = {
  /** 'none': the restaurant has no dish on its menu. */
  state: 'none' | 'menu';
  tabs: MenuTab[];
  /** The category whose tab is drawn as chosen, or null: «Бүгд». */
  category: string | null;
  /** The dishes of the tab, or those a search found: none only when a search found none. */
  rows: DishRow[];
  cart: { count: number; total: number };
};

/**
 * The menu as it is drawn. `category` is the tab the member pressed — a
 * category, or null for «Бүгд» — and undefined before any was: the menu
 * then opens on its first category, as V1's does, and so it does when the
 * category that was pressed has left the menu since. A search looks through
 * every dish, so while one is typed the tab that is drawn as chosen is
 * «Бүгд».
 */
export function menuPage({ dishes, category, search, cart, now, lang, site, t }: {
  dishes: Dish[]; category: string | null | undefined; search: string; cart: CartLine[]; now: number; lang: Lang; site: string; t: T;
}): MenuPage {
  const categories = menuCategories(dishes) as { key: string; label: string }[];
  const searching = searchOf(search) !== '';
  const opened: string | null = category === null || (category !== undefined && categories.some(c => c.key === category))
    ? category
    : categories[0]?.key ?? null;
  const shown = searching ? null : opened;
  const tabs: MenuTab[] = [
    { key: 'all', category: null, label: t('foodAll'), on: shown === null },
    ...categories.map(c => ({
      key: `in:${c.key}`, category: c.key, label: c.key === NO_CATEGORY ? t('foodOther') : c.label, on: shown === c.key,
    })),
  ];
  const list = menuList(dishes, { category: shown, search }) as Dish[];
  const rows = list.map((dish): DishRow => {
    const words = dishWords(dish, lang === 'mn' ? 'mn' : 'en') as { name: string; second: string; description: string };
    const qty = cartQty(cart, dish.id) as number;
    return {
      id: dish.id,
      name: words.name,
      second: words.second,
      description: words.description,
      price: money(dish.price),
      popular: dish.popular,
      picture: webAddress(dish.imageUrl, site),
      held: !servedOn(dish, now),
      qty,
      full: qty >= MOST_OF_A_DISH,
    };
  });
  const sums = sumsOf(cart, dishes, now);
  return {
    state: dishes.length ? 'menu' : 'none',
    tabs,
    category: shown,
    rows,
    cart: { count: sums.count, total: sums.total },
  };
}

/** «Сагс · 2 ширхэг» */
export const cartTitle = (count: number, t: T) => (count === 1 ? t('cartPiece') : t('cartPieces', { n: count }));

// ---- Whose game the order is for ----

export type GameChoice = { id: string | null; label: string; on: boolean };
export type GameField = {
  /** There is a game to choose: with none, the field is not drawn. */
  shown: boolean;
  /** The game the order is for, or null. */
  chosen: string | null;
  /** What the field says. */
  value: string;
  choices: GameChoice[];
};

/**
 * Whether a game's course has the restaurant whose menu the app takes orders
 * for: the club's own course (the owner's word of 2026-12-20: food is
 * ordered only for a game at Sky Resort; another course has no «Хоол
 * захиалах» on its game's page, and its games are no choice for an order).
 */
export const foodAtCourse = (location: unknown): boolean => isBookableCourse(location);

/** A game in one line: «Бя 5/16 · 09:20 · Sky Resort Golf Club». */
export const gameLine = (game: Game, lang: Lang) =>
  [briefDay(game.date, lang), game.time, game.location].filter(Boolean).join(' · ');

/**
 * The games an order can be said to be for: the member's own that have not
 * teed off (V1's list), and before them the game whose page the menu was
 * opened from (`handedId`), whatever it is. `gameId` is the one chosen, and
 * stays in the list once it has teed off: what the member chose is not let
 * go of because the minutes passed. A game that is not there — deleted
 * since, or no game's id — is no choice. With no game to offer the field is
 * not drawn (V1: the same). Only games at the restaurant's course are
 * offered (`foodAtCourse`).
 */
export function gameField({ games, memberId, handedId, gameId, now, lang, t }: {
  games: Game[]; memberId: string; handedId: string | null; gameId: string | null; now: number; lang: Lang; t: T;
}): GameField {
  const coming = (orderGames(games, memberId, now) as Game[]).filter(g => foodAtCourse(g.location));
  const there = (id: string | null) => (id ? games.find(g => g && g.id === id && g.status !== 'deleted' && foodAtCourse(g.location)) : undefined);
  const list = [...coming];
  // The chosen one, then the handed one, each put before the rest: so the handed one comes first.
  for (const game of [there(gameId), there(handedId)]) {
    if (game && !list.some(g => g.id === game.id)) list.unshift(game);
  }
  const chosen = gameId !== null && list.some(g => g.id === gameId) ? gameId : null;
  const choices: GameChoice[] = [
    ...list.map(g => ({ id: g.id, label: gameLine(g, lang), on: g.id === chosen })),
    { id: null, label: t('orderNoGame'), on: chosen === null },
  ];
  return {
    shown: list.length > 0,
    chosen,
    value: choices.find(c => c.on)!.label,
    choices,
  };
}

// ---- The checkout (14b) ----

export type SummaryLine = {
  id: string;
  name: string;
  qty: number;
  /** What the line comes to: «75,800₮». '' for one that is not sent. */
  sum: string;
  /** Why the line is not sent, or null. */
  out: 'menu' | 'weekday' | null;
};
export type TableChoice = { id: string; label: string; on: boolean };
export type CheckoutPage = {
  lines: SummaryLine[];
  /** Of the lines that are sent. */
  count: number;
  total: number;
  /** Where the food can be brought just now, and where it is brought. */
  places: Place[];
  place: Place;
  tables: TableChoice[];
  /** What stands in the way of the order, or null. */
  problem: Problem | null;
  /** The form as it is sent: the place is one that can be chosen. */
  form: OrderForm;
  /** The cart against the menu as it is now, for the order's record. */
  sent: SentLine[];
};

/** What a new order's fields start from: V1's page. */
export const newForm = (customer: { name: string; phone: string }): OrderForm => ({
  name: customer.name, phone: customer.phone,
  delivery: ORDER_DEFAULTS.delivery as Place, tableId: null, pickup: ORDER_DEFAULTS.pickup as Pickup, pickupTime: '', notes: '',
});

/**
 * The checkout as it is drawn: the cart against the menu as it is now, the
 * places food can be brought to, and what — if anything — stands in the way
 * of the order.
 */
export function checkoutPage({ dishes, tables, cart, form, now, lang }: {
  dishes: Dish[]; tables: Table[]; cart: CartLine[]; form: OrderForm; now: number; lang: Lang;
}): CheckoutPage {
  const sums = sumsOf(cart, dishes, now);
  const places = deliveryChoices(tables) as Place[];
  const place = places.includes(form.delivery) ? form.delivery : ORDER_DEFAULTS.delivery as Place;
  const sound: OrderForm = { ...form, delivery: place };
  return {
    lines: sums.lines.map((line): SummaryLine => ({
      id: line.id,
      name: line.dish ? (dishWords(line.dish, lang === 'mn' ? 'mn' : 'en') as { name: string }).name : line.name,
      qty: line.qty,
      sum: line.out ? '' : money(line.sum),
      out: line.out,
    })),
    count: sums.count,
    total: sums.total,
    places,
    place,
    tables: place === 'table' ? tables.map(table => ({ id: table.id, label: table.label, on: table.id === form.tableId })) : [],
    problem: orderProblem({ form: sound, lines: sums.lines, tables, now }) as Problem | null,
    form: sound,
    sent: sums.lines,
  };
}

const PROBLEM_KEY: Record<Problem, Key> = {
  empty: 'orderNothingLeft',
  name: 'needName',
  phone: 'needPhone',
  table: 'needTable',
  time: 'needTime',
  late: 'needTimeAgain',
};
/** What the member is told stands in the way: V1's four lines, and two of the app's own. */
export const problemText = (problem: Problem, t: T) => t(PROBLEM_KEY[problem]);

export const PLACE_KEY: Record<Place, Key> = { table: 'deliveryTable', outdoor: 'deliveryOutdoor', course: 'deliveryCourse' };
/** Why a line of the cart is not sent, in words. */
export const OUT_KEY: Record<'menu' | 'weekday', Key> = { menu: 'offMenu', weekday: 'foodWeekdayOnly' };

// ---- The time the food is wanted at ----

export type DayKey = 'today' | 'tomorrow';
export type PickupSheet = {
  days: { key: DayKey; label: string; on: boolean; off: boolean }[];
  hours: { hour: string; on: boolean }[];
  minutes: { minute: string; on: boolean }[];
  /** What is chosen, as an order keeps it: «2026-05-15T15:10». null when no time is left to choose. */
  stamp: string | null;
  /** «15:10» */
  clock: string;
};

/**
 * The picker of a time: today or tomorrow, an hour, a minute on the ten.
 * What was asked for stands when it can still be had; otherwise the first
 * that can — so a sheet opened at 13:42 starts on today's 13:50, and one
 * opened after the last hour starts on tomorrow.
 */
export function pickupSheet({ now, day, hour, minute, t }: {
  now: number; day: DayKey | null; hour: string | null; minute: string | null; t: T;
}): PickupSheet {
  const days = pickupDays(now) as { key: DayKey; date: string; hours: { hour: string; minutes: string[] }[] }[];
  const open = days.filter(d => d.hours.length > 0);
  const theDay = open.find(d => d.key === day) || open[0] || null;
  const theHour = theDay ? (theDay.hours.find(h => h.hour === hour) || theDay.hours[0]) : null;
  const theMinute = theHour ? (theHour.minutes.find(m => m === minute) || theHour.minutes[0]) : null;
  return {
    days: days.map(d => ({ key: d.key, label: t(d.key), on: d === theDay, off: d.hours.length === 0 })),
    hours: theDay ? theDay.hours.map(h => ({ hour: h.hour, on: h === theHour })) : [],
    minutes: theHour ? theHour.minutes.map(m => ({ minute: m, on: m === theMinute })) : [],
    stamp: theDay && theHour && theMinute ? `${theDay.date}T${theHour.hour}:${theMinute}` : null,
    clock: theHour && theMinute ? `${theHour.hour}:${theMinute}` : '',
  };
}

/** The parts of a kept time: which day it is of the two, its hour and its minute. */
export function pickupParts(stamp: string, now: number): { day: DayKey | null; hour: string; minute: string } {
  const days = pickupDays(now) as { key: DayKey; date: string }[];
  const [date = '', clock = ''] = stamp.split('T');
  const [hour = '', minute = ''] = clock.split(':');
  return { day: days.find(d => d.date === date)?.key ?? null, hour, minute };
}

/** A kept time in words: «Өнөөдөр · 15:10», «Маргааш · 07:30», and the day itself when it is neither. */
export function pickupLabel(stamp: string, now: number, lang: Lang, t: T): string {
  const { day } = pickupParts(stamp, now);
  const [date = '', clock = ''] = stamp.split('T');
  return `${day ? t(day) : briefDay(date, lang)} · ${clock}`;
}
