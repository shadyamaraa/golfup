import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Game } from '../src/data/games.ts';
import {
  OUT_KEY, PLACE_KEY, cartTitle, checkoutPage, dishesOf, foodAtCourse, gameField, gameLine, menuPage, newForm, pickupLabel, pickupParts, pickupSheet,
  problemText, tablesOf, type CartLine, type OrderForm, type Problem,
} from '../src/food/food-model.ts';
import { setLang, t } from '../src/i18n/index.ts';

const SITE = 'https://ubgolf.club';
// A moment on the phone's own clock, in May 2026, whatever zone the test runs in. The 15th is a Friday.
const at = (day: number, h: number, m: number) => new Date(2026, 4, day, h, m).getTime();
const FRI = at(15, 13, 30);
const SAT = at(16, 13, 30);

/** In English for as long as `run` takes, and Mongolian again after it. */
function inEnglish(run: () => void) {
  setLang('en');
  try { run(); } finally { setLang('mn'); }
}

// menu/ as the database holds it: a few dishes of the restaurant's, and what an admin's form can leave behind.
const GF = "Golfer's Favorite";
const RAW = {
  rice: {
    id: 'rice', name: 'Будаатай хуурга', nameEn: 'Mongolian Fried Rice', description: 'Хуурсан өндөг, ногоотой Монгол хуурга',
    descriptionEn: 'Fried rice with egg and vegetables', category: GF, price: 22900, sortOrder: 1, popular: true,
  },
  noodle: {
    id: 'noodle', name: 'Гурилтай шөл', nameEn: 'Mongolian Noodle Soup', description: 'Үхрийн мах, хонины хавиргатай гурилтай шөл',
    category: GF, price: 29900, sortOrder: 3, popular: true, imageUrl: '/food/noodle.jpg',
  },
  tsuivan: {
    id: 'tsuivan', name: 'Цуйван', nameEn: 'Mongolian Fried Noodle', category: GF, price: 37900, sortOrder: 4, popular: true,
    imageUrl: 'https://example.org/tsuivan.png',
  },
  khuushuur: {
    id: 'khuushuur', name: 'Хуушуур', nameEn: 'Mongolian Khuushuur', description: 'Үхрийн махтай хуушуур', category: GF, price: 39900,
    sortOrder: 5, popular: true, weekdayOnly: true,
  },
  fajita: {
    id: 'fajita', name: 'Chicken Fajita', nameEn: 'Chicken Fajita', description: 'Тахианы махтай Мексик маягийн фахита', category: 'Starter',
    price: 45900, sortOrder: 20,
  },
  salad: { id: 'salad', name: 'Цезарь салат', nameEn: 'Caesar Salad', category: 'Salads', price: 25900, sortOrder: 30, imageUrl: 'javascript:alert(1)' },
  tea: { id: 'tea', name: 'Сүүтэй цай', price: 5000, sortOrder: 90 },
  off: { id: 'off', name: 'Хаалттай', category: 'Salads', price: 1000, sortOrder: 31, available: false },
};
const DISHES = dishesOf(RAW);
const TABLES = tablesOf({
  tbl_2: { id: 'tbl_2', label: 'Цонхны дэргэд', sortOrder: 2 },
  tbl_1: { id: 'tbl_1', label: 5, sortOrder: 1 },
});
const line = (id: string, qty = 1, name = String((RAW as Record<string, { name: string }>)[id]?.name ?? id)): CartLine => ({ id, qty, name });

type MenuAsk = Partial<Parameters<typeof menuPage>[0]>;
const menu = (over: MenuAsk = {}) => menuPage({
  dishes: DISHES, category: undefined, search: '', cart: [], now: FRI, lang: 'mn', site: SITE, t, ...over,
});
const ids = (rows: { id: string }[]) => rows.map(r => r.id);

// ---- The menu (14) ----

test('the dishes are the menu\'s, in the menu\'s order; what the record does not hold is no menu', () => {
  assert.deepEqual(ids(DISHES), ['rice', 'noodle', 'tsuivan', 'khuushuur', 'fajita', 'salad', 'tea']);
  assert.deepEqual(dishesOf(null), []);
  assert.deepEqual(dishesOf('menu'), []);
  assert.deepEqual(tablesOf(7), []);
  assert.deepEqual(TABLES, [{ id: 'tbl_1', label: '5', sortOrder: 1 }, { id: 'tbl_2', label: 'Цонхны дэргэд', sortOrder: 2 }]);
});

test('the menu opens on its first category, with «Бүгд» before the categories', () => {
  const page = menu();
  assert.equal(page.state, 'menu');
  assert.deepEqual(page.tabs.map(tab => [tab.key, tab.category, tab.label, tab.on]), [
    ['all', null, 'Бүгд', false],
    [`in:${GF}`, GF, "Golfer's Fav", true],
    ['in:Starter', 'Starter', 'Starter', false],
    ['in:Salads', 'Salads', 'Salads', false],
    ['in:Other', 'Other', 'Бусад', false],
  ]);
  assert.equal(page.category, GF);
  assert.deepEqual(ids(page.rows), ['rice', 'noodle', 'tsuivan', 'khuushuur']);
  assert.deepEqual(page.cart, { count: 0, total: 0 });
});

test('a tab that was pressed shows its dishes; «Бүгд» every dish; one that has left the menu gives way to the first', () => {
  const salads = menu({ category: 'Salads' });
  assert.deepEqual(ids(salads.rows), ['salad']);
  assert.deepEqual(salads.tabs.filter(tab => tab.on).map(tab => tab.key), ['in:Salads']);
  const all = menu({ category: null });
  assert.equal(all.category, null);
  assert.deepEqual(ids(all.rows), ['rice', 'noodle', 'tsuivan', 'khuushuur', 'fajita', 'salad', 'tea']);
  assert.deepEqual(all.tabs.filter(tab => tab.on).map(tab => tab.key), ['all']);
  // A dish that names no category is under «Бусад».
  assert.deepEqual(ids(menu({ category: 'Other' }).rows), ['tea']);
  for (const gone of ['Desserts', '', 'all']) {
    const page = menu({ category: gone });
    assert.equal(page.category, GF, `«${gone}» is no category of this menu`);
    assert.deepEqual(ids(page.rows), ['rice', 'noodle', 'tsuivan', 'khuushuur']);
  }
});

test('a category an admin calls «all» has a tab of its own, apart from «Бүгд»', () => {
  const dishes = dishesOf({
    a: { id: 'a', name: 'А', price: 1, category: 'all', sortOrder: 2 },
    b: { id: 'b', name: 'Б', price: 1, category: 'Soups', sortOrder: 1 },
  });
  const page = menuPage({ dishes, category: 'all', search: '', cart: [], now: FRI, lang: 'mn', site: SITE, t });
  assert.deepEqual(page.tabs.map(tab => [tab.key, tab.on]), [['all', false], ['in:Soups', false], ['in:all', true]]);
  assert.deepEqual(ids(page.rows), ['a']);
  assert.equal(new Set(page.tabs.map(tab => tab.key)).size, page.tabs.length, 'no two tabs under one key');
});

test('a menu cut into more categories than it has tabs for: «Бүгд» and the first sixty; a dish past them is under «Бүгд»', () => {
  const two = (n: number) => String(n).padStart(2, '0');
  const dishes = dishesOf(Object.fromEntries(Array.from({ length: 62 }, (_, n) => [
    `d${two(n)}`, { id: `d${two(n)}`, name: `Хоол ${two(n)}`, price: 1000, category: `C${two(n)}`, sortOrder: n },
  ])));
  const page = (category: string | null | undefined, search = '') =>
    menuPage({ dishes, category, search, cart: [line('d61', 2, 'Хоол 61')], now: FRI, lang: 'mn', site: SITE, t });
  const opened = page(undefined);
  assert.equal(opened.tabs.length, 61);
  assert.deepEqual([opened.tabs[0].key, opened.tabs[1].key, opened.tabs.at(-1)!.key], ['all', 'in:C00', 'in:C59']);
  assert.equal(opened.category, 'C00');
  // A category past the sixty has no tab to be pressed: asked for, it gives way to the first, as one that left the menu does.
  const past = page('C61');
  assert.equal(past.category, 'C00');
  assert.deepEqual(ids(past.rows), ['d00']);
  // Its dish is on the menu all the same: under «Бүгд», found by a search, and counted in the cart.
  assert.deepEqual(ids(page(null).rows).slice(-2), ['d60', 'd61']);
  assert.equal(page(null).rows.at(-1)!.qty, 2);
  assert.deepEqual(ids(page('C00', 'хоол 61').rows), ['d61']);
  assert.deepEqual(opened.cart, { count: 2, total: 2000 });
});

test('a search looks through every dish, and «Бүгд» is the tab drawn as chosen while it does', () => {
  const soup = menu({ category: 'Salads', search: 'шөл' });
  assert.deepEqual(ids(soup.rows), ['noodle']);
  assert.equal(soup.category, null);
  assert.deepEqual(soup.tabs.filter(tab => tab.on).map(tab => tab.key), ['all']);
  assert.deepEqual(ids(menu({ search: 'MONGOLIAN' }).rows), ['rice', 'noodle', 'tsuivan', 'khuushuur']);
  // Nothing found: the menu is still a menu, with no row.
  const none = menu({ search: 'zzz' });
  assert.equal(none.state, 'menu');
  assert.deepEqual(none.rows, []);
  // Spaces alone are no search: the tab that was pressed stands.
  const spaces = menu({ category: 'Salads', search: '   ' });
  assert.equal(spaces.category, 'Salads');
  assert.deepEqual(ids(spaces.rows), ['salad']);
});

test('a row says the dish in the reader\'s language, with its second name only where that says something else', () => {
  const rows = menu({ category: null }).rows;
  assert.deepEqual(rows[0], {
    id: 'rice', name: 'Будаатай хуурга', second: 'Mongolian Fried Rice', description: 'Хуурсан өндөг, ногоотой Монгол хуурга',
    price: '22,900₮', popular: true, picture: null, held: false, qty: 0, full: false,
  });
  const fajita = rows.find(r => r.id === 'fajita')!;
  assert.equal(fajita.second, '', '«Chicken Fajita» is not said twice');
  assert.equal(fajita.popular, false);
  inEnglish(() => {
    const english = menu({ category: null, lang: 'en' });
    assert.deepEqual(english.tabs.map(tab => tab.label), ['All', "Golfer's Fav", 'Starter', 'Salads', 'Other']);
    assert.deepEqual(
      english.rows.slice(0, 3).map(r => [r.name, r.second, r.description]),
      [
        ['Mongolian Fried Rice', 'Будаатай хуурга', 'Fried rice with egg and vegetables'],
        // No English description: the Mongolian one stands.
        ['Mongolian Noodle Soup', 'Гурилтай шөл', 'Үхрийн мах, хонины хавиргатай гурилтай шөл'],
        ['Mongolian Fried Noodle', 'Цуйван', ''],
      ],
    );
    // A dish with one name has it in both languages, once.
    const tea = english.rows.find(r => r.id === 'tea')!;
    assert.deepEqual([tea.name, tea.second], ['Сүүтэй цай', '']);
  });
});

test('a picture\'s address is one a phone may fetch, or none', () => {
  const picture = (id: string) => menu({ category: null }).rows.find(r => r.id === id)!.picture;
  assert.equal(picture('noodle'), 'https://ubgolf.club/food/noodle.jpg');
  assert.equal(picture('tsuivan'), 'https://example.org/tsuivan.png');
  assert.equal(picture('salad'), null, 'an address that is a script is no picture');
  assert.equal(picture('rice'), null);
});

test('a dish for working days is held on a weekend, by the phone\'s own day', () => {
  const held = (now: number) => menu({ now }).rows.filter(r => r.held).map(r => r.id);
  assert.deepEqual(held(FRI), []);
  assert.deepEqual(held(SAT), ['khuushuur']);
  assert.deepEqual(held(at(17, 0, 5)), ['khuushuur'], 'Sunday');
  assert.deepEqual(held(at(18, 0, 0)), [], 'Monday, from its first minute');
});

test('the cart is on the rows and at the bottom edge: the count of each dish, and what can be sent comes to', () => {
  const page = menu({ cart: [line('noodle'), line('tsuivan', 99)] });
  assert.deepEqual(page.rows.map(r => [r.id, r.qty, r.full]), [['rice', 0, false], ['noodle', 1, false], ['tsuivan', 99, true], ['khuushuur', 0, false]]);
  assert.deepEqual(page.cart, { count: 100, total: 29900 + 99 * 37900 });
  // A dish that has left the menu, and one not cooked today, are not counted.
  const weekend = menu({ now: SAT, cart: [line('noodle'), line('gone', 2, 'Хуучин хоол'), line('khuushuur')] });
  assert.deepEqual(weekend.cart, { count: 1, total: 29900 });
  // The row still says how many of it the cart holds.
  assert.equal(weekend.rows.find(r => r.id === 'khuushuur')!.qty, 1);
  // One short of what an order takes, «+» can still be pressed.
  assert.deepEqual(menu({ cart: [line('noodle', 98)] }).rows.map(r => [r.id, r.qty, r.full])[1], ['noodle', 98, false]);
});

test('the cart at the bottom edge is the whole cart, whatever tab is open and whatever is searched for', () => {
  const cart = [line('noodle'), line('salad', 2)];
  const whole = { count: 3, total: 29900 + 2 * 25900 };
  assert.deepEqual(menu({ cart }).cart, whole);
  const starter = menu({ cart, category: 'Starter' });
  assert.deepEqual(ids(starter.rows), ['fajita']);
  assert.deepEqual(starter.cart, whole);
  const searched = menu({ cart, search: 'цай' });
  assert.deepEqual(ids(searched.rows), ['tea']);
  assert.deepEqual(searched.cart, whole);
  assert.deepEqual(menu({ cart, search: 'zzz' }).cart, whole);
});

test('with no dish to order there is no menu', () => {
  const page = menuPage({ dishes: [], category: undefined, search: '', cart: [line('noodle')], now: FRI, lang: 'mn', site: SITE, t });
  assert.equal(page.state, 'none');
  assert.deepEqual(page.tabs.map(tab => [tab.key, tab.on]), [['all', true]]);
  assert.deepEqual(page.rows, []);
  assert.deepEqual(page.cart, { count: 0, total: 0 });
});

test('the cart\'s title counts the pieces', () => {
  assert.equal(cartTitle(1, t), 'Сагс · 1 ширхэг');
  assert.equal(cartTitle(2, t), 'Сагс · 2 ширхэг');
  // A cart none of whose dishes can be sent any more.
  assert.equal(cartTitle(0, t), 'Сагс · 0 ширхэг');
  inEnglish(() => {
    assert.equal(cartTitle(1, t), 'Cart · 1 item');
    assert.equal(cartTitle(12, t), 'Cart · 12 items');
    assert.equal(cartTitle(0, t), 'Cart · 0 items');
  });
});

// ---- Whose game the order is for ----

const G = (id: string, date: string, time: string, more: Partial<Game> = {}): Game => ({
  id, date, time, location: 'Sky Resort Golf Club', createdBy: 'org', groups: [[{ id: 'org', name: 'Энхбат' }, { id: 'me', name: 'Тэмүүлэн' }]], ...more,
});
const GAMES = [
  G('g_sun', '2026-05-17', '14:00'),
  G('g_other', '2026-05-16', '07:00', { location: 'Sky Resort Golf Club', groups: [[{ id: 'org', name: 'Энхбат' }]] }),
  G('g_past', '2026-05-15', '08:00'),
  G('g_sat', '2026-05-16', '09:20'),
];
type FieldAsk = Partial<Parameters<typeof gameField>[0]>;
const field = (over: FieldAsk = {}) => gameField({ games: GAMES, memberId: 'me', handedId: null, gameId: null, now: FRI, lang: 'mn', t, ...over });
const SAT_LINE = 'Бя 5/16 · 09:20 · Sky Resort Golf Club';
const SUN_LINE = 'Ня 5/17 · 14:00 · Sky Resort Golf Club';
const NONE = 'Тоглолтгүй захиалах';

test('a game in one line: the day, the tee time, the course', () => {
  assert.equal(gameLine(GAMES[3], 'mn'), SAT_LINE);
  assert.equal(gameLine(GAMES[3], 'en'), 'Sat 5/16 · 09:20 · Sky Resort Golf Club');
  assert.equal(gameLine({ id: 'x', date: '2026-05-16' }, 'mn'), 'Бя 5/16');
});

test('the member\'s games that have not teed off are offered, soonest first, and «Тоглолтгүй захиалах» after them', () => {
  const f = field();
  assert.equal(f.shown, true);
  assert.equal(f.chosen, null);
  assert.equal(f.value, NONE);
  assert.deepEqual(f.choices, [
    { id: 'g_sat', label: SAT_LINE, on: false },
    { id: 'g_sun', label: SUN_LINE, on: false },
    { id: null, label: NONE, on: true },
  ]);
  const chosen = field({ gameId: 'g_sun' });
  assert.equal(chosen.chosen, 'g_sun');
  assert.equal(chosen.value, SUN_LINE);
  assert.deepEqual(chosen.choices.map(c => c.on), [false, true, false]);
  inEnglish(() => {
    assert.deepEqual(field({ lang: 'en' }).choices.map(c => c.label), [
      'Sat 5/16 · 09:20 · Sky Resort Golf Club', 'Sun 5/17 · 14:00 · Sky Resort Golf Club', 'Order without a game',
    ]);
  });
});

test('the game whose page the menu was opened from is offered first, whoever plays in it and whenever it tees off', () => {
  const other = field({ handedId: 'g_other', gameId: 'g_other' });
  assert.deepEqual(other.choices.map(c => [c.id, c.on]), [['g_other', true], ['g_sat', false], ['g_sun', false], [null, false]]);
  assert.equal(other.value, 'Бя 5/16 · 07:00 · Sky Resort Golf Club');
  // «Тоглолтгүй захиалах» chosen instead: the game is still there to go back to.
  const let_go = field({ handedId: 'g_other', gameId: null });
  assert.deepEqual(let_go.choices.map(c => [c.id, c.on]), [['g_other', false], ['g_sat', false], ['g_sun', false], [null, true]]);
  // One that teed off this morning.
  const past = field({ handedId: 'g_past', gameId: 'g_past' });
  assert.deepEqual(past.choices.map(c => c.id), ['g_past', 'g_sat', 'g_sun', null]);
  assert.equal(past.chosen, 'g_past');
  // One of the member's own coming games is not offered twice.
  const own = field({ handedId: 'g_sun', gameId: 'g_sun' });
  assert.deepEqual(own.choices.map(c => [c.id, c.on]), [['g_sat', false], ['g_sun', true], [null, false]]);
});

test('a game that was chosen is not let go of when it tees off', () => {
  const before = field({ gameId: 'g_sat', now: at(16, 9, 19) });
  assert.deepEqual(before.choices.map(c => [c.id, c.on]), [['g_sat', true], ['g_sun', false], [null, false]]);
  const after = field({ gameId: 'g_sat', now: at(16, 9, 21) });
  assert.deepEqual(after.choices.map(c => [c.id, c.on]), [['g_sat', true], ['g_sun', false], [null, false]]);
  assert.equal(after.chosen, 'g_sat');
  // Not chosen, it is no longer offered.
  assert.deepEqual(field({ now: at(16, 9, 21) }).choices.map(c => c.id), ['g_sun', null]);
  // The handed one first, then the chosen one, then the rest.
  assert.deepEqual(field({ handedId: 'g_other', gameId: 'g_past' }).choices.map(c => c.id), ['g_other', 'g_past', 'g_sat', 'g_sun', null]);
});

test('a game that is not there is no choice; with no game to offer the field is not drawn', () => {
  const nope = field({ handedId: 'nope', gameId: 'nope' });
  assert.equal(nope.chosen, null);
  assert.equal(nope.value, NONE);
  assert.deepEqual(nope.choices.map(c => c.id), ['g_sat', 'g_sun', null]);
  const deleted = field({ games: [...GAMES, G('g_del', '2026-05-16', '10:00', { status: 'deleted' })], handedId: 'g_del', gameId: 'g_del' });
  assert.equal(deleted.chosen, null);
  assert.deepEqual(deleted.choices.map(c => c.id), ['g_sat', 'g_sun', null]);
  for (const f of [field({ games: [] }), field({ memberId: 'stranger' }), field({ games: [], handedId: 'g_sat', gameId: 'g_sat' })]) {
    assert.equal(f.shown, false);
    assert.equal(f.chosen, null);
    assert.deepEqual(f.choices, [{ id: null, label: NONE, on: true }]);
  }
  // One game is enough for the field to be drawn: the member's own, or the one the menu was opened from.
  const one = field({ games: [GAMES[3]] });
  assert.equal(one.shown, true);
  assert.deepEqual(one.choices.map(c => c.id), ['g_sat', null]);
  const handed = field({ games: [GAMES[1]], handedId: 'g_other', gameId: 'g_other' });
  assert.equal(handed.shown, true);
  assert.deepEqual(handed.choices.map(c => [c.id, c.on]), [['g_other', true], [null, false]]);
});

test('a list of games with an empty place in it is read past the place', () => {
  const holed = [null, ...GAMES, undefined] as unknown as Game[];
  assert.deepEqual(field({ games: holed }).choices.map(c => c.id), ['g_sat', 'g_sun', null]);
  const handed = field({ games: holed, handedId: 'g_other', gameId: 'g_other' });
  assert.deepEqual(handed.choices.map(c => [c.id, c.on]), [['g_other', true], ['g_sat', false], ['g_sun', false], [null, false]]);
  assert.equal(field({ games: holed, handedId: 'nope', gameId: 'nope' }).chosen, null);
});

// ---- The checkout (14b) ----

const FORM: OrderForm = { ...newForm({ name: 'Тэмүүлэн', phone: '99112233' }) };
type CheckoutAsk = Partial<Parameters<typeof checkoutPage>[0]>;
const checkout = (over: CheckoutAsk = {}) => checkoutPage({
  dishes: DISHES, tables: TABLES, cart: [line('tsuivan'), line('noodle')], form: FORM, now: FRI, lang: 'mn', ...over,
});

test('a new order starts as V1\'s page does: brought outside, as soon as it is ready', () => {
  assert.deepEqual(FORM, { name: 'Тэмүүлэн', phone: '99112233', delivery: 'outdoor', tableId: null, pickup: 'asap', pickupTime: '', notes: '' });
});

test('the cart is read back in the order the dishes went in, with what each line and the whole come to', () => {
  const page = checkout();
  assert.deepEqual(page.lines, [
    { id: 'tsuivan', name: 'Цуйван', qty: 1, sum: '37,900₮', out: null },
    { id: 'noodle', name: 'Гурилтай шөл', qty: 1, sum: '29,900₮', out: null },
  ]);
  assert.equal(page.count, 2);
  assert.equal(page.total, 67800);
  assert.equal(page.problem, null);
  assert.deepEqual(page.form, FORM);
  assert.deepEqual(page.sent.map(l => [l.id, l.name, l.price, l.qty, l.sum, l.out]), [
    ['tsuivan', 'Цуйван', 37900, 1, 37900, null], ['noodle', 'Гурилтай шөл', 29900, 1, 29900, null],
  ]);
  // In English the lines are read in English; what is sent to the kitchen keeps the Mongolian names.
  const english = checkout({ lang: 'en', cart: [line('noodle', 2)] });
  assert.deepEqual(english.lines, [{ id: 'noodle', name: 'Mongolian Noodle Soup', qty: 2, sum: '59,800₮', out: null }]);
  assert.equal(english.sent[0].name, 'Гурилтай шөл');
});

test('a dish that can no longer be had stays on its line and out of the count and the total', () => {
  const page = checkout({ now: SAT, cart: [line('gone', 2, 'Хуучин хоол'), line('khuushuur'), line('noodle', 2)] });
  assert.deepEqual(page.lines, [
    { id: 'gone', name: 'Хуучин хоол', qty: 2, sum: '', out: 'menu' },
    { id: 'khuushuur', name: 'Хуушуур', qty: 1, sum: '', out: 'weekday' },
    { id: 'noodle', name: 'Гурилтай шөл', qty: 2, sum: '59,800₮', out: null },
  ]);
  assert.equal(page.count, 2);
  assert.equal(page.total, 59800);
  assert.equal(page.problem, null);
  // What is handed on for the record is every line with why it is out: the rule that writes the order leaves those out, not the page.
  assert.deepEqual(page.sent.map(l => [l.id, l.qty, l.out]), [['gone', 2, 'menu'], ['khuushuur', 1, 'weekday'], ['noodle', 2, null]]);
  assert.equal(t(OUT_KEY.menu), 'Цэсэнд алга');
  assert.equal(t(OUT_KEY.weekday), 'Зөвхөн ажлын өдөр');
  // With nothing left to send, that is what stands in the way — before a name is asked for.
  const stuck = checkout({ now: SAT, cart: [line('gone'), line('khuushuur')], form: { ...FORM, name: '' } });
  assert.equal(stuck.problem, 'empty');
  assert.equal(stuck.count, 0);
  assert.equal(stuck.total, 0);
});

test('food is brought to a table only where the restaurant has tables, and the tables are listed once that is chosen', () => {
  const page = checkout();
  assert.deepEqual(page.places, ['table', 'outdoor', 'course']);
  assert.equal(page.place, 'outdoor');
  assert.deepEqual(page.tables, []);
  const table = checkout({ form: { ...FORM, delivery: 'table', tableId: 'tbl_2' } });
  assert.equal(table.place, 'table');
  assert.deepEqual(table.tables, [{ id: 'tbl_1', label: '5', on: false }, { id: 'tbl_2', label: 'Цонхны дэргэд', on: true }]);
  assert.equal(table.problem, null);
  // No table chosen yet, and one that is not on record.
  assert.equal(checkout({ form: { ...FORM, delivery: 'table' } }).problem, 'table');
  const wrong = checkout({ form: { ...FORM, delivery: 'table', tableId: 'tbl_9' } });
  assert.equal(wrong.problem, 'table');
  assert.deepEqual(wrong.tables.map(x => x.on), [false, false]);
  // No tables on record: a form that asks for one is brought outside, as a new order is.
  const bare = checkout({ tables: [], form: { ...FORM, delivery: 'table', tableId: 'tbl_2' } });
  assert.deepEqual(bare.places, ['outdoor', 'course']);
  assert.equal(bare.place, 'outdoor');
  assert.equal(bare.form.delivery, 'outdoor');
  assert.deepEqual(bare.tables, []);
  assert.equal(bare.problem, null);
  // A place that is none of the three is a new order's place, not the first on offer.
  const nowhere = checkout({ form: { ...FORM, delivery: 'nowhere' as never } });
  assert.deepEqual(nowhere.places, ['table', 'outdoor', 'course']);
  assert.equal(nowhere.place, 'outdoor');
  assert.equal(nowhere.form.delivery, 'outdoor');
  assert.deepEqual([t(PLACE_KEY.table), t(PLACE_KEY.outdoor), t(PLACE_KEY.course)], ['Ресторанд ширээ', 'Гадаа ширээ', 'Талбай дээр (Маршал)']);
});

test('what stands in the way of an order is said in V1\'s order: a name, a phone number, a table, a time', () => {
  const problem = (form: Partial<OrderForm>, now = FRI) => checkout({ form: { ...FORM, ...form }, now }).problem;
  assert.equal(problem({ name: '   ' }), 'name');
  assert.equal(problem({ name: '', phone: '' }), 'name');
  assert.equal(problem({ phone: ' ' }), 'phone');
  assert.equal(problem({ phone: '', delivery: 'table' }), 'phone');
  assert.equal(problem({ delivery: 'table', pickup: 'scheduled' }), 'table');
  assert.equal(problem({ pickup: 'scheduled' }), 'time');
  assert.equal(problem({ pickup: 'scheduled', pickupTime: '13:40' }), 'time', 'a clock with no day is no time');
  assert.equal(problem({ pickup: 'scheduled', pickupTime: '2026-05-15T13:40' }), null);
  assert.equal(problem({ pickup: 'scheduled', pickupTime: '2026-05-15T13:30' }), null, 'the very minute');
  assert.equal(problem({ pickup: 'scheduled', pickupTime: '2026-05-15T13:20' }), 'late');
  // The same time, a minute after it: the page is asked again and says so.
  assert.equal(problem({ pickup: 'scheduled', pickupTime: '2026-05-15T13:40' }, at(15, 13, 41)), 'late');
  // A time left over from «Цаг зааж авах» does not count once the food is wanted at once.
  assert.equal(problem({ pickup: 'asap', pickupTime: '2026-05-15T13:20' }), null);
});

test('each thing in the way has its own words, in both languages', () => {
  const all: Problem[] = ['empty', 'name', 'phone', 'table', 'time', 'late'];
  const mn = all.map(p => problemText(p, t));
  assert.equal(new Set(mn).size, 6);
  assert.deepEqual(mn.slice(1, 5), ['Нэрээ оруулна уу', 'Утасны дугаараа оруулна уу', 'Ширээгээ сонгоно уу', 'Цагаа оруулна уу']);
  inEnglish(() => {
    const en = all.map(p => problemText(p, t));
    assert.equal(new Set(en).size, 6);
    assert.ok(en.every((words, i) => words && words !== mn[i]));
  });
});

// ---- The time the food is wanted at ----

type SheetAsk = Partial<Parameters<typeof pickupSheet>[0]>;
const sheet = (over: SheetAsk = {}) => pickupSheet({ now: at(15, 13, 42), day: null, hour: null, minute: null, t, ...over });

test('the picker opens on the first time that has not gone by', () => {
  const s = sheet();
  assert.deepEqual(s.days, [
    { key: 'today', label: 'Өнөөдөр', on: true, off: false },
    { key: 'tomorrow', label: 'Маргааш', on: false, off: false },
  ]);
  assert.deepEqual(s.hours.map(h => h.hour), ['13', '14', '15', '16', '17', '18', '19', '20', '21', '22', '23']);
  assert.deepEqual(s.hours.filter(h => h.on).map(h => h.hour), ['13']);
  assert.deepEqual(s.minutes, [{ minute: '50', on: true }]);
  assert.equal(s.stamp, '2026-05-15T13:50');
  assert.equal(s.clock, '13:50');
});

test('what was asked for stands while it can be had, and gives way to the first that can', () => {
  const asked = sheet({ day: 'today', hour: '15', minute: '10' });
  assert.equal(asked.stamp, '2026-05-15T15:10');
  assert.deepEqual(asked.minutes.map(m => [m.minute, m.on]), [['00', false], ['10', true], ['20', false], ['30', false], ['40', false], ['50', false]]);
  // 13:10 has gone by: the hour's first minute still to come.
  assert.equal(sheet({ day: 'today', hour: '13', minute: '10' }).stamp, '2026-05-15T13:50');
  // 09:00 today has gone by, 09:00 tomorrow has not.
  assert.equal(sheet({ day: 'today', hour: '09', minute: '00' }).stamp, '2026-05-15T13:50');
  const tomorrow = sheet({ day: 'tomorrow', hour: '09', minute: '00' });
  assert.equal(tomorrow.stamp, '2026-05-16T09:00');
  assert.equal(tomorrow.hours.length, 18);
  assert.deepEqual(tomorrow.days.map(d => d.on), [false, true]);
  // An hour the restaurant is not asked at.
  assert.equal(sheet({ day: 'tomorrow', hour: '05', minute: '10' }).stamp, '2026-05-16T06:10');
});

test('after the day\'s last time, today cannot be chosen and the picker opens on tomorrow', () => {
  for (const late of [at(15, 23, 50), at(15, 23, 55)]) {
    const s = sheet({ now: late });
    assert.deepEqual(s.days.map(d => [d.key, d.on, d.off]), [['today', false, true], ['tomorrow', true, false]]);
    assert.equal(s.stamp, '2026-05-16T06:00');
    assert.equal(s.hours.length, 18);
    // A time of today that was asked for and has gone by: the day gives way, its hour and minute stand.
    const asked = sheet({ now: late, day: 'today', hour: '23', minute: '50' });
    assert.deepEqual(asked.days.map(d => [d.key, d.on, d.off]), [['today', false, true], ['tomorrow', true, false]]);
    assert.equal(asked.stamp, '2026-05-16T23:50');
  }
  assert.equal(sheet({ now: at(15, 23, 49), day: 'today', hour: '23', minute: '50' }).stamp, '2026-05-15T23:50');
  // Tomorrow is the next day of the calendar, across a month's end.
  assert.equal(sheet({ now: new Date(2026, 4, 31, 22, 5).getTime(), day: 'tomorrow' }).stamp, '2026-06-01T06:00');
  inEnglish(() => assert.deepEqual(sheet().days.map(d => d.label), ['Today', 'Tomorrow']));
});

test('a kept time is taken apart, and said in words', () => {
  const now = at(15, 13, 42);
  assert.deepEqual(pickupParts('2026-05-15T15:10', now), { day: 'today', hour: '15', minute: '10' });
  assert.deepEqual(pickupParts('2026-05-16T07:30', now), { day: 'tomorrow', hour: '07', minute: '30' });
  assert.deepEqual(pickupParts('2026-05-20T07:30', now), { day: null, hour: '07', minute: '30' });
  assert.deepEqual(pickupParts('', now), { day: null, hour: '', minute: '' });
  assert.equal(pickupLabel('2026-05-15T15:10', now, 'mn', t), 'Өнөөдөр · 15:10');
  assert.equal(pickupLabel('2026-05-16T07:30', now, 'mn', t), 'Маргааш · 07:30');
  // Neither today nor tomorrow any more: the day itself.
  assert.equal(pickupLabel('2026-05-20T07:30', now, 'mn', t), 'Лх 5/20 · 07:30');
  // What the picker hands back opens the picker on itself.
  const chosen = sheet({ day: 'tomorrow', hour: '18', minute: '40' }).stamp!;
  assert.equal(sheet(pickupParts(chosen, now)).stamp, chosen);
  inEnglish(() => {
    assert.equal(pickupLabel('2026-05-15T15:10', now, 'en', t), 'Today · 15:10');
    assert.equal(pickupLabel('2026-05-20T07:30', now, 'en', t), 'Wed 5/20 · 07:30');
  });
});

test('food is for a game at the restaurant\'s course only: another course\'s game is no choice, handed or not', () => {
  const away = G('g_away', '2026-05-16', '11:00', { location: 'Chinggis Khaan Golf Course' });
  const f = gameField({ games: [...GAMES, away], memberId: 'me', handedId: 'g_away', gameId: 'g_away', now: FRI, lang: 'mn', t });
  assert.ok(!f.choices.some(c => c.id === 'g_away'));
  assert.equal(f.chosen, null);
  assert.equal(foodAtCourse('Sky Resort Golf Club'), true);
  assert.equal(foodAtCourse('Chinggis Khaan Golf Course'), false);
  assert.equal(foodAtCourse(undefined), false);
});
