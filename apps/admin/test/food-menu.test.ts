import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOST_DISHES, MOST_TABLES as APP_MOST_TABLES, menuCategories, menuDishes, soundMenu, soundTables } from '@ubgolf/core/food-order';
import {
  MOST_LABEL, MOST_LISTED, MOST_NAME, MOST_PRICE, MOST_TABLES, MOST_TEXT, NO_CATEGORY,
  categoriesNamed, dishDraft, dishForm, dishKey, dishRecord, dishSrc, menuFull, menuOf, priceOf, priceWords, soundAddress,
  tableDraft, tableKey, tableRecord, tablesFull, tablesOf, typedPrice, type Dish, type DishForm,
} from '../src/model/food-menu.ts';
import { MOST_ADDRESS, ifSeen } from '../src/model/news.ts';

const dish = (over: Record<string, unknown> = {}) => ({
  id: 'm_1', name: 'Цуйван', nameEn: 'Fried Noodle', price: 37900, category: 'Main Course', imageUrl: 'https://img.example.mn/tsuivan.jpg',
  description: 'Өвчүүний махтай', popular: false, available: true, sortOrder: 10, ...over,
});
/** menu/ of these records, each under the key its `id` names. */
const menu = (...dishes: Record<string, unknown>[]) => Object.fromEntries(dishes.map(d => [d.id as string, d]));
const rowsOf = (raw: unknown) => menuOf(raw).groups.flatMap(g => g.dishes);
const one = (over: Record<string, unknown> = {}, key = 'm_1') => rowsOf({ [key]: dish(over) })[0];
const form = (over: Partial<DishForm> = {}): DishForm => ({
  name: 'Цуйван', nameEn: 'Fried Noodle', price: '37900', category: 'Main Course', image: 'https://img.example.mn/tsuivan.jpg',
  description: 'Өвчүүний махтай', popular: false, available: true, ...over,
});
/** A chance that comes out the same each run. */
function chances(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('menu/ as the page lists it: every dish by the key it stands at, under its category', () => {
  const raw = menu(
    dish({ id: 'm_1', name: '  Цуйван ', category: 'Main Course', sortOrder: 10 }),
    dish({ id: 'm_2', name: 'Латте', nameEn: '', category: 'Coffee', sortOrder: 20, price: 9900, imageUrl: '', description: '' }),
    dish({ id: 'm_3', name: 'Хуушуур', category: 'Main Course', sortOrder: 5, weekdayOnly: true, available: false, popular: true }),
  );
  const m = menuOf(raw);
  assert.equal(m.total, 3);
  assert.equal(m.listed, 3);
  assert.deepEqual(m.groups.map(g => [g.category, g.total, g.dishes.map(d => d.key)]), [['Main Course', 2, ['m_3', 'm_1']], ['Coffee', 1, ['m_2']]]);
  assert.deepEqual({ ...m.groups[0].dishes[1], raw: null }, {
    key: 'm_1', name: 'Цуйван', nameEn: 'Fried Noodle', price: 37900, priceAsWritten: '', category: 'Main Course', group: 'Main Course',
    image: 'https://img.example.mn/tsuivan.jpg', description: 'Өвчүүний махтай', popular: false, available: true, weekdayOnly: false,
    place: 10, whole: true, keyed: true, raw: null,
  });
  assert.equal(m.groups[0].dishes[1].raw, raw.m_1, 'the record itself is kept: a change is held against it');
  const off = m.groups[0].dishes[0];
  assert.deepEqual([off.available, off.popular, off.weekdayOnly], [false, true, true]);
});

test('a dish is known by its key, not by the id its record gives; one whose id is not its key is not whole', () => {
  const rows = rowsOf({ here: dish({ id: 'elsewhere' }), bare: dish({ id: undefined }), right: dish({ id: 'right' }) });
  assert.deepEqual(rows.map(d => [d.key, d.whole]), [['here', false], ['bare', false], ['right', true]]);
});

test('within a category: what is asked for most first, then by place; one that says no place stands at 0; at one place the database’s own order', () => {
  const rows = rowsOf(menu(
    dish({ id: 'c', sortOrder: 30 }), dish({ id: 'a', sortOrder: 10 }), dish({ id: 'p2', sortOrder: 99, popular: true }),
    dish({ id: 'none', sortOrder: undefined }), dish({ id: 'p1', sortOrder: 50, popular: 1 }), dish({ id: 'b2', sortOrder: 20 }),
    dish({ id: 'b1', sortOrder: 20 }), dish({ id: 'neg', sortOrder: -3 }), dish({ id: 'word', sortOrder: 'soon' }), dish({ id: 'figures', sortOrder: '15' }),
  ));
  assert.deepEqual(rows.map(d => d.key), ['p1', 'p2', 'neg', 'none', 'word', 'a', 'figures', 'b2', 'b1', 'c']);
  assert.deepEqual(rows.filter(d => ['none', 'word', 'figures', 'neg'].includes(d.key)).map(d => d.place), [-3, undefined, undefined, 15]);
});

test('the categories stand as the members’ menu has them: by the lowest place among the dishes that are on, one that says none at 9999', () => {
  const m = menuOf(menu(
    dish({ id: 'a1', category: 'A', sortOrder: 5, available: false }), dish({ id: 'a2', category: 'A', sortOrder: 50 }),
    dish({ id: 'b1', category: 'B', sortOrder: 10 }),
    dish({ id: 'c1', category: 'C', sortOrder: undefined }),
    dish({ id: 'd1', category: 'D', sortOrder: 9999 }),
    dish({ id: 'e1', category: 'E', sortOrder: 10000 }),
    dish({ id: 'p1', category: 'P', sortOrder: 70, popular: true }),
  ));
  // A's lowest dish is switched off: members see A at 50, after B. C says no place: 9999, before D only because its dish comes first.
  assert.deepEqual(m.groups.map(g => g.category), ['B', 'A', 'P', 'C', 'D', 'E']);
  assert.deepEqual(m.groups[1].dishes.map(d => d.key), ['a1', 'a2'], 'inside its category a switched-off dish stands in the menu’s order');
});

test('a category whose dishes are all switched off comes after those members see, in the same order among such', () => {
  const m = menuOf(menu(
    dish({ id: 'x1', category: 'Off early', sortOrder: 1, available: false }),
    dish({ id: 'y1', category: 'On', sortOrder: 80 }),
    dish({ id: 'z1', category: 'Off late', sortOrder: 60, available: false }), dish({ id: 'z2', category: 'Off late', sortOrder: 0.5, available: false }),
  ));
  assert.deepEqual(m.groups.map(g => g.category), ['On', 'Off late', 'Off early']);
});

test('a dish with no category, or one that is no name, is under NO_CATEGORY, the members’ word for it', () => {
  const m = menuOf(menu(
    dish({ id: 'a', category: '' }), dish({ id: 'b', category: '   ' }), dish({ id: 'c', category: 7 }), dish({ id: 'd', category: undefined }),
    dish({ id: 'e', category: 'x'.repeat(MOST_NAME + 1) }), dish({ id: 'f', category: '  Soups ' }), dish({ id: 'g', category: 'x'.repeat(MOST_NAME) }),
  ));
  assert.equal(NO_CATEGORY, 'Other');
  assert.deepEqual(m.groups.map(g => [g.category.slice(0, 6), g.dishes.map(d => d.key).join('')]), [['Other', 'abcde'], ['Soups', 'f'], ['xxxxxx', 'g']]);
  assert.deepEqual(m.groups[0].dishes.map(d => d.category.length), [0, 0, 0, 0, MOST_NAME + 1], 'the category itself is kept as written, for the form');
  assert.deepEqual(categoriesNamed(m), ['Soups', 'x'.repeat(MOST_NAME)], 'the form offers the categories named, not the word for none');
});

test('the dishes that are on, group by group, are the app’s own menu, category by category (@ubgolf/core: food-order.js)', () => {
  const chance = chances(48);
  const pick = <T,>(of: T[]) => of[Math.floor(chance() * of.length)];
  for (let round = 0; round < 300; round += 1) {
    const raw: Record<string, unknown> = {};
    const n = 1 + Math.floor(chance() * 30);
    for (let i = 0; i < n; i += 1) {
      const id = `m_${round}_${i}`;
      raw[id] = dish({
        id, name: `Хоол ${i}`, price: 1000 + i, category: pick(['Soups', 'Coffee', 'Main Course', '', '  Salads ', 'Vegan', 'Other']),
        sortOrder: pick([0, 1, 2, 3, 5, 8, 13, 9999, 10000, undefined, '4', -1, 2.5]), popular: pick([true, false, false, undefined]),
        available: pick([true, true, false, undefined]),
      });
    }
    const ours = menuOf(raw);
    const app = menuDishes(soundMenu(raw)) as { id: string; category: string }[];
    const tabs = (menuCategories(app) as { key: string }[]).map(c => c.key);
    const on = ours.groups.map(g => ({ category: g.category, keys: g.dishes.filter(d => d.available).map(d => d.key) })).filter(g => g.keys.length);
    assert.deepEqual(on.map(g => g.category), tabs, `round ${round}: the categories and their order`);
    for (const g of on) assert.deepEqual(g.keys, app.filter(d => d.category === g.category).map(d => d.id), `round ${round}: ${g.category}`);
    assert.deepEqual(ours.groups.flatMap(g => g.dishes).filter(d => d.available).length, app.length);
  }
});

test('whatever stands under menu/ is listed, so that it can be seen and deleted: a thing that is no record has empty fields and is not whole', () => {
  const m = menuOf({ a: 'a word', b: 12, c: true, d: ['x'], e: {}, f: null, g: undefined, h: dish({ id: 'h' }) });
  assert.equal(m.total, 6);
  assert.deepEqual(m.groups.map(g => [g.category, g.dishes.map(d => d.key)]), [['Main Course', ['h']], ['Other', ['a', 'b', 'c', 'd', 'e']]]);
  for (const d of m.groups[1].dishes) {
    assert.deepEqual({ ...d, raw: null }, {
      key: d.key, name: '', nameEn: '', price: null, priceAsWritten: '', category: '', group: NO_CATEGORY, image: '', description: '',
      popular: false, available: true, weekdayOnly: false, place: undefined, whole: false, keyed: true, raw: null,
    });
  }
  assert.equal(m.groups[1].dishes[0].raw, 'a word');
});

test('a record’s fields are taken as what they are for: text as text, a switch as V1 reads it', () => {
  for (const name of [12, true, null, ['T'], { toString: () => 'T' }]) assert.equal(one({ name }).name, '', String(name));
  assert.equal(one({ nameEn: 5 }).nameEn, '');
  assert.equal(one({ description: { a: 1 } }).description, '');
  assert.equal(one({ imageUrl: '  javascript:alert(1) ' }).image, 'javascript:alert(1)', 'kept as written, sound or not: the form shows it');
  for (const popular of [true, 1, 'yes', {}]) assert.equal(one({ popular }).popular, true, String(popular));
  for (const popular of [false, 0, '', null, undefined]) assert.equal(one({ popular }).popular, false, String(popular));
  for (const available of [true, 1, 0, '', null, undefined, 'false']) assert.equal(one({ available }).available, true, String(available));
  assert.equal(one({ available: false }).available, false, 'off only where the record says false, as V1 reads it');
  for (const weekdayOnly of [true, 1, 'x']) assert.equal(one({ weekdayOnly }).weekdayOnly, true);
  assert.equal(one({}).weekdayOnly, false);
});

test('a record’s fields are its own: what it only inherits is not read', () => {
  const inherited = Object.create({ id: 'k', name: 'Inherited', price: 5000, category: 'Soups', popular: true, available: false, sortOrder: 3 });
  const d = rowsOf({ k: inherited })[0];
  assert.deepEqual([d.name, d.price, d.category, d.group, d.popular, d.available, d.place, d.whole], ['', null, '', NO_CATEGORY, false, true, undefined, false]);
});

test('a price is a whole number of tögrög from 1, as a number or written out in figures: what the app shows', () => {
  for (const [written, price] of [[1, 1], [22900, 22900], [MOST_PRICE, MOST_PRICE], ['22900', 22900], [' 500 ', 500]] as const) {
    assert.equal(priceOf(written), price, String(written));
    assert.deepEqual([one({ price: written }).price, one({ price: written }).priceAsWritten, one({ price: written }).whole], [price, '', true]);
  }
  for (const written of [0, -100, 22900.5, MOST_PRICE + 1, NaN, Infinity, '', 'free', '22,900', '1e3', null, undefined, true, [5], { n: 5 }]) {
    assert.equal(priceOf(written), null, String(written));
    assert.equal(one({ price: written }).whole, false, String(written));
  }
  assert.deepEqual([22900.5, -100, 0, ' 22,900 ', 'x'.repeat(40), NaN, null, true, [5]].map(price => one({ price }).priceAsWritten),
    ['22900.5', '-100', '0', '22,900', 'x'.repeat(24), '', '', '', ''], 'what stands there instead is shown in the form as far as it can be');
});

test('a dish is whole where every page can show it: a key that can be one, that key for its id, a name and a price', () => {
  assert.equal(one().whole, true);
  assert.equal(one({ name: '' }).whole, false);
  assert.equal(one({ name: '   ' }).whole, false);
  assert.equal(one({ name: 'x'.repeat(MOST_NAME) }).whole, true);
  assert.equal(one({ name: 'x'.repeat(MOST_NAME + 1) }).whole, false);
  assert.equal(one({ price: undefined }).whole, false);
  assert.equal(one({ id: 'm_2' }).whole, false);
  assert.equal(one({ id: 1 }, '1').whole, false, 'an id that is a number is not the key');
  assert.equal(rowsOf({ constructor: dish({ id: 'constructor' }) })[0].whole, false, 'a key every object answers to');
  assert.equal(rowsOf({ ['k'.repeat(65)]: dish({ id: 'k'.repeat(65) }) })[0].whole, false, 'a key longer than any key is');
  assert.equal(rowsOf({ list: Object.assign(['x'], dish({ id: 'list' })) })[0].whole, false, 'a list is no record');
  assert.equal(one({ nameEn: '', category: '', imageUrl: 'not an address', description: 7, sortOrder: 'x' }).whole, true, 'the rest need not be there');
});

test('a dish is changed only at a key such as V1 and the console make; what a change stores there is whole, whatever it began from', () => {
  assert.equal(one().keyed, true);
  assert.equal(rowsOf({ [dishKey(1_765_800_000_000, 0.123456789)]: dish() })[0].keyed, true, 'a key the console makes');
  for (const key of ['a b', 'a"b', '<b>', 'a&b', 'constructor', 'k'.repeat(65)]) assert.equal(rowsOf({ [key]: dish({ id: key }) })[0].keyed, false, key);
  assert.equal(rowsOf({ 'a b': dish({ id: 'a b' }) })[0].whole, true, 'whole all the same: the app lists it');
  const d = dishDraft(form());
  assert.ok(d.ok);
  for (const from of ['a word', 7, true, ['x'], {}, dish({ id: 'other', name: '', price: 'free' }), dish({ id: undefined, name: 5 })]) {
    const [after] = rowsOf({ m_9: dishRecord('m_9', d.value, from, 1) });
    assert.deepEqual([after.key, after.keyed, after.whole], ['m_9', true, true], JSON.stringify(from));
  }
});

test('a dish that is whole is one the app lists under its key, name and price; one the app does not list is not whole', () => {
  const chance = chances(4801);
  const pick = <T,>(of: T[]) => of[Math.floor(chance() * of.length)];
  let whole = 0;
  for (let round = 0; round < 4000; round += 1) {
    // Mostly sound, so that whole ones come up often; each part is wrong now and then.
    const often = <T,>(right: T[], wrong: T[]): T => (chance() < 0.8 ? pick(right) : pick(wrong));
    const key = often(['m_1', 'm_2', 'x'], ['constructor', 'k'.repeat(65)]);
    const record = often<() => unknown>([() => dish({
      id: often<unknown>([key], ['other', '', undefined, 5, true]),
      name: often<unknown>(['Цуйван', ' Хуушуур ', 'x'.repeat(200)], ['', '  ', 'x'.repeat(201), 5, undefined, null]),
      nameEn: pick(['Noodle', '', undefined]), price: often<unknown>([37900, '500', 1, MOST_PRICE], [0, -5, 2.5, MOST_PRICE + 1, 'free', undefined, null]),
    })], [() => 'a word', () => ['x'], () => ({})])();
    const ours = rowsOf({ [key]: record })[0];
    const app = soundMenu({ [key]: record }) as { id: string; name: string; price: number }[];
    if (ours.whole) {
      whole += 1;
      assert.deepEqual(app.map(d => [d.id, d.name.trim(), d.price]), [[key, ours.name, ours.price]], `round ${round}`);
    }
    if (app.length === 0) assert.equal(ours.whole, false, `round ${round}`);
  }
  assert.ok(whole > 1000 && whole < 3000, `whole ones and others were both tried often: ${whole}`);
});

test('menu/ that is a list, nothing, or no place at all', () => {
  const listed = menuOf([null, dish({ id: '1' }), dish({ id: '2', category: 'Coffee' })]);
  assert.deepEqual(listed.groups.flatMap(g => g.dishes).map(d => [d.key, d.whole]), [['1', true], ['2', true]]);
  for (const raw of [null, undefined, {}, [], 'menu', 12, true]) assert.deepEqual(menuOf(raw), { groups: [], total: 0, listed: 0 }, String(raw));
  // As the SDK's own val() hands over a place that has a child at «__proto__»: that child is the place's prototype, and none of it is a dish.
  const under = Object.setPrototypeOf(menu(dish()), menu(dish({ id: 'm_9' })));
  assert.equal((under as Record<string, unknown>).m_9 !== undefined, true);
  assert.deepEqual(menuOf(under), menuOf(menu(dish())));
});

test('the limits themselves, as the README states them', () => {
  assert.deepEqual([MOST_NAME, MOST_TEXT, MOST_ADDRESS, MOST_PRICE, MOST_LABEL, MOST_LISTED, MOST_TABLES], [200, 2000, 2000, 99_999_999, 40, 2000, 300]);
  assert.deepEqual([MOST_LISTED, MOST_TABLES], [MOST_DISHES, APP_MOST_TABLES], 'as many dishes and tables as the app reads');
});

test('a place is full at as many records as the app reads: nothing is added to it then', () => {
  assert.deepEqual([0, 1, MOST_LISTED - 1, MOST_LISTED, MOST_LISTED + 1].map(menuFull), [false, false, false, true, true]);
  assert.deepEqual([0, 1, MOST_TABLES - 1, MOST_TABLES, MOST_TABLES + 1].map(tablesFull), [false, false, false, true, true]);
  // One short of full: the dish and the table added then are among those the app reads and the page lists.
  const dishes: Record<string, unknown> = {};
  for (let i = 0; i < MOST_LISTED - 1; i += 1) dishes[`m_${String(i).padStart(5, '0')}`] = dish({ id: `m_${String(i).padStart(5, '0')}`, sortOrder: i });
  const key = dishKey(1765800000000, 0.5);
  dishes[key] = dishRecord(key, { name: 'Шинэ', nameEn: '', price: 1000, category: 'Last', imageUrl: '', description: '', popular: false, available: true }, null, 1765800000000);
  assert.equal(menuFull(menuOf(dishes).total), true);
  assert.equal(rowsOf(dishes).some(d => d.key === key), true, 'the page lists it');
  assert.equal((soundMenu(dishes) as { id: string }[]).some(d => d.id === key), true, 'the app reads it');
  const tables: Record<string, unknown> = {};
  for (let i = 0; i < MOST_TABLES - 1; i += 1) tables[`tbl_${String(i).padStart(4, '0')}`] = { id: `tbl_${String(i).padStart(4, '0')}`, label: `T${i}`, sortOrder: i };
  const tkey = tableKey(1765800000000, 0.5);
  tables[tkey] = tableRecord(tkey, 'Шинэ', 1765800000000);
  assert.equal(tablesFull(tablesOf(tables).total), true);
  assert.equal(tablesOf(tables).tables.some(t => t.key === tkey), true, 'the page lists it');
  assert.equal((soundTables(tables) as { id: string }[]).some(t => t.id === tkey), true, 'the app offers it');
});

test('the list is cut at MOST_LISTED, the first in the menu’s order kept; the counts are of them all', () => {
  const raw: Record<string, unknown> = {};
  for (let i = 0; i < 1500; i += 1) raw[`a_${String(i).padStart(4, '0')}`] = dish({ id: `a_${String(i).padStart(4, '0')}`, category: 'First', sortOrder: i });
  for (let i = 0; i < 800; i += 1) raw[`b_${String(i).padStart(4, '0')}`] = dish({ id: `b_${String(i).padStart(4, '0')}`, category: 'Second', sortOrder: 2000 + i });
  for (let i = 0; i < 5; i += 1) raw[`c_${i}`] = dish({ id: `c_${i}`, category: 'Third', sortOrder: 5000 + i });
  const m = menuOf(raw);
  assert.deepEqual([m.total, m.listed], [2305, MOST_LISTED]);
  assert.deepEqual(m.groups.map(g => [g.category, g.dishes.length, g.total]), [['First', 1500, 1500], ['Second', 500, 800]]);
  assert.equal(m.groups[1].dishes.at(-1)?.key, 'b_0499');
  const full = menuOf(Object.fromEntries(Object.entries(raw).slice(0, MOST_LISTED)));
  assert.deepEqual([full.total, full.listed, full.groups.length], [MOST_LISTED, MOST_LISTED, 2], 'exactly the most: nothing is cut');
});

test('tables/ as the page lists it: every table by its key, in the order a member is offered them', () => {
  const raw = {
    tbl_3: { id: 'tbl_3', label: 'VIP', sortOrder: 300 }, tbl_1: { id: 'tbl_1', label: ' Ширээ 1 ', sortOrder: 100 },
    tbl_0: { id: 'tbl_0', label: 7 }, tbl_2: { id: 'tbl_2', label: 'Ширээ 2', sortOrder: '200' },
  };
  const { tables, total } = tablesOf(raw);
  assert.equal(total, 4);
  assert.deepEqual(tables.map(t => [t.key, t.label, t.place, t.whole]), [
    ['tbl_0', '7', undefined, true], ['tbl_1', 'Ширээ 1', 100, true], ['tbl_2', 'Ширээ 2', 200, true], ['tbl_3', 'VIP', 300, true],
  ]);
  assert.equal(tables[3].raw, raw.tbl_3);
  assert.deepEqual((soundTables(raw) as { id: string; label: string }[]).map(t => [t.id, t.label]), tables.map(t => [t.key, t.label]), 'the app offers the same, in the same order');
});

test('whatever stands under tables/ is listed; what no page can offer is not whole', () => {
  const { tables, total } = tablesOf({
    a: 'a word', b: 5, c: ['x'], d: {}, e: null, noid: { label: 'No id' }, otherid: { id: 'x', label: 'Other id' }, nolabel: { id: 'nolabel' },
    blank: { id: 'blank', label: '  ' }, long: { id: 'long', label: 'x'.repeat(MOST_NAME + 1) }, flag: { id: 'flag', label: true },
    constructor: { id: 'constructor', label: 'A key every object answers to' }, good: { id: 'good', label: 'Good' },
  });
  assert.equal(total, 12);
  assert.deepEqual(tables.filter(t => t.whole).map(t => t.key), ['good']);
  assert.deepEqual(tables.filter(t => ['a', 'b', 'c', 'd', 'nolabel', 'blank', 'flag'].includes(t.key)).map(t => t.label), ['', '', '', '', '', '', '']);
  assert.equal(tablesOf({ list: Object.assign(['x'], { id: 'list', label: 'A list' }) }).tables[0].whole, false, 'a list is no record');
  // A name that is a number reads as its figures; one that is no number that can be written has none.
  assert.deepEqual([7, NaN, Infinity].map(n => { const [t] = tablesOf({ t: { id: 't', label: n } }).tables; return [t.label, t.whole]; }), [['7', true], ['', false], ['', false]]);
  for (const raw of [null, undefined, {}, [], 'tables', 3]) assert.deepEqual(tablesOf(raw), { tables: [], total: 0 });
  // A list is read by its places, as an object by its keys; what a place only inherits (a child at «__proto__», as the SDK's own val() hands it over) is no table.
  assert.deepEqual(tablesOf([null, { id: '1', label: 'A' }]).tables.map(t => [t.key, t.label, t.whole]), [['1', 'A', true]]);
  assert.deepEqual(tablesOf(Object.setPrototypeOf({}, { tbl_9: { id: 'tbl_9', label: 'Inherited' } })), { tables: [], total: 0 });
});

test('the tables are cut at MOST_TABLES, the first in their order kept', () => {
  const raw = Object.fromEntries(Array.from({ length: MOST_TABLES + 20 }, (_, i) => [`t_${i}`, { id: `t_${i}`, label: `T${i}`, sortOrder: 1000 - i }]));
  const { tables, total } = tablesOf(raw);
  assert.deepEqual([tables.length, total, tables[0].key, tables.at(-1)?.key], [MOST_TABLES, MOST_TABLES + 20, `t_${MOST_TABLES + 19}`, 't_20']);
});

test('a price as the pages write it', () => {
  assert.deepEqual([1, 999, 1000, 22900, 137900, 1234567, MOST_PRICE].map(priceWords), ['1₮', '999₮', '1,000₮', '22,900₮', '137,900₮', '1,234,567₮', '99,999,999₮']);
});

test('a dish’s picture is a typed address: a web address in full or a path of the member site, never an uploaded picture', () => {
  const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAoHBw==';
  for (const ok of ['https://img.example.mn/a.jpg', 'http://img.example.mn/a.jpg', '/food/caesar-salad.jpg', `https://example.mn/${'a'.repeat(MOST_ADDRESS - 19)}`]) {
    assert.equal(soundAddress(ok), true, ok.slice(0, 60));
  }
  for (const bad of [JPEG, 'javascript:alert(1)', 'img/local.jpg', '//evil.example/x.jpg', 'https://a b.mn/x.jpg', "https://img.example.mn/a'.jpg", 'www.example.mn/a.jpg', '',
    `https://example.mn/${'a'.repeat(MOST_ADDRESS - 18)}`]) {
    assert.equal(soundAddress(bad), false, bad.slice(0, 60));
  }
  assert.equal(dishSrc('https://img.example.mn/a.jpg'), 'https://img.example.mn/a.jpg');
  assert.equal(dishSrc('/food/caesar-salad.jpg'), 'https://ubgolf.club/food/caesar-salad.jpg', 'a path of the member site is asked of the member site');
  assert.equal(dishSrc(JPEG), null);
  assert.equal(dishSrc('javascript:alert(1)'), null);
  assert.equal(dishSrc(''), null);
});

test('the form as it opens: empty and switched on for a new dish, what is stored for an old one', () => {
  assert.deepEqual(dishForm(null), { name: '', nameEn: '', price: '', category: '', image: '', description: '', popular: false, available: true });
  assert.deepEqual(dishForm(one({ popular: true, available: false })), form({ popular: true, available: false }));
  assert.deepEqual(dishForm(one({ price: '500' })).price, '500');
  assert.deepEqual(dishForm(one({ price: 22900.5 })).price, '22900.5', 'what is no price is shown, to be put right');
  assert.deepEqual(dishForm(one({ price: undefined, nameEn: undefined, category: 9 })), form({ price: '', nameEn: '', category: '' }));
});

test('the form holds what its fields show: a one-line field drops line breaks, a description keeps its lines, each ending the one way', () => {
  const f = dishForm(one({ name: 'Line\nbreak', nameEn: 'En\r\nglish', price: '12\n3', category: 'Cat\regory', imageUrl: '/img/a\n.jpg', description: 'two\r\nlines\rthree\nfour' }));
  assert.deepEqual([f.name, f.nameEn, f.price, f.category, f.image], ['Linebreak', 'English', '123', 'Category', '/img/a.jpg']);
  assert.equal(f.description, 'two\nlines\nthree\nfour');
  // So what is stored from it is what was seen in it.
  const d = dishDraft(f);
  assert.ok(d.ok);
  assert.deepEqual([d.value.name, d.value.nameEn, d.value.price, d.value.category, d.value.imageUrl, d.value.description], ['Linebreak', 'English', 123, 'Category', '/img/a.jpg', 'two\nlines\nthree\nfour']);
  // The breaks go before the cut: the field holds its most letters of what it shows.
  assert.equal(dishForm(one({ name: `${'x\n'.repeat(MOST_NAME)}` })).name, 'x'.repeat(MOST_NAME));
  // A tab is no line break, and stays.
  assert.equal(dishForm(one({ name: 'a\tb' })).name, 'a\tb');
});

test('what is too long for a field is cut for the form, never through a letter written in two', () => {
  const long = (most: number) => `${'x'.repeat(most - 1)}😀yy`;
  const f = dishForm(one({ name: long(MOST_NAME), nameEn: long(MOST_NAME), category: long(MOST_NAME), imageUrl: long(MOST_ADDRESS), description: long(MOST_TEXT) }));
  assert.deepEqual([f.name, f.nameEn, f.category].map(s => s.length), [MOST_NAME - 1, MOST_NAME - 1, MOST_NAME - 1]);
  assert.deepEqual([f.image.length, f.description.length], [MOST_ADDRESS - 1, MOST_TEXT - 1]);
  const whole = dishForm(one({ name: 'x'.repeat(MOST_NAME + 5), description: 'y'.repeat(MOST_TEXT + 5) }));
  assert.deepEqual([whole.name.length, whole.description.length], [MOST_NAME, MOST_TEXT]);
});

test('a dish’s form that is sound gives the fields as they are stored, without the space around them', () => {
  assert.deepEqual(dishDraft(form({ name: '  Цуйван ', nameEn: ' Fried Noodle ', price: ' 37900 ', category: ' Main Course ', image: ' /food/a.jpg ', description: '  Махтай  ' })), {
    ok: true,
    value: { name: 'Цуйван', nameEn: 'Fried Noodle', price: 37900, category: 'Main Course', imageUrl: '/food/a.jpg', description: 'Махтай', popular: false, available: true },
  });
  assert.deepEqual(dishDraft(form({ nameEn: '', category: '', image: '', description: '', popular: true, available: false })), {
    ok: true, value: { name: 'Цуйван', nameEn: '', price: 37900, category: '', imageUrl: '', description: '', popular: true, available: false },
  });
  const most = dishDraft(form({ name: 'н'.repeat(MOST_NAME), nameEn: 'n'.repeat(MOST_NAME), category: 'c'.repeat(MOST_NAME), description: 'd'.repeat(MOST_TEXT), price: String(MOST_PRICE) }));
  assert.equal(most.ok, true, 'each at its most');
});

test('what a dish’s form is refused for: no name, no price, a picture that is no address, a field over its most letters', () => {
  const refused = (over: Partial<DishForm>) => { const d = dishDraft(form(over)); return d.ok ? 'ok' : d.errors; };
  assert.deepEqual(refused({ name: '' }), ['name']);
  assert.deepEqual(refused({ name: '   ' }), ['name']);
  assert.deepEqual(refused({ name: 'x'.repeat(MOST_NAME + 1) }), ['name']);
  assert.deepEqual(refused({ nameEn: 'x'.repeat(MOST_NAME + 1) }), ['nameEn']);
  assert.deepEqual(refused({ category: 'x'.repeat(MOST_NAME + 1) }), ['category']);
  assert.deepEqual(refused({ description: 'x'.repeat(MOST_TEXT + 1) }), ['description']);
  assert.deepEqual(refused({ image: 'javascript:alert(1)' }), ['picture']);
  assert.deepEqual(refused({ image: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAoHBw==' }), ['picture']);
  assert.deepEqual(refused({ price: '' }), ['price']);
  assert.deepEqual(refused({ name: '', nameEn: 'x'.repeat(201), price: 'free', category: 'x'.repeat(201), image: 'x', description: 'x'.repeat(2001) }),
    ['name', 'nameEn', 'price', 'category', 'picture', 'description'], 'all at once, in the form’s order');
  assert.equal(refused({ name: ` ${'x'.repeat(MOST_NAME)} ` }), 'ok', 'the space around a name does not count');
});

test('a typed price is figures alone: a whole number from 1 to MOST_PRICE', () => {
  for (const [typed, price] of [['1', 1], ['22900', 22900], [' 22900 ', 22900], ['00022900', 22900], ['99999999', MOST_PRICE]] as const) assert.equal(typedPrice(typed), price, typed);
  for (const typed of ['', ' ', '0', '00000000', '-5', '22900.5', '22,900', '22 900', '1e3', '0x10', '100000000', '123456789', '２２９００', 'free', '22900₮', '+5']) {
    assert.equal(typedPrice(typed), null, typed);
  }
});

test('a new table’s name: one there must be, forty letters at most, and not one that another table reads as', () => {
  const { tables } = tablesOf({ a: { id: 'a', label: 'Ширээ 1' }, b: { id: 'b', label: 'VIP' }, c: { id: 'c', label: 12 }, d: 'a word' });
  assert.deepEqual(tableDraft('  Ширээ 2 ', tables), { ok: true, value: 'Ширээ 2' });
  assert.deepEqual(tableDraft('x'.repeat(MOST_LABEL), tables), { ok: true, value: 'x'.repeat(MOST_LABEL) });
  assert.deepEqual(tableDraft('', tables), { ok: false, errors: ['label'] });
  assert.deepEqual(tableDraft('   ', tables), { ok: false, errors: ['label'] });
  assert.deepEqual(tableDraft('x'.repeat(MOST_LABEL + 1), tables), { ok: false, errors: ['label'] });
  for (const taken of ['Ширээ 1', ' ширээ 1 ', 'ШИРЭЭ 1', 'vip', '12']) assert.deepEqual(tableDraft(taken, tables), { ok: false, errors: ['taken'] }, taken);
  assert.deepEqual(tableDraft('Ширээ 1', []), { ok: true, value: 'Ширээ 1' });
});

test('a new dish’s and a new table’s key are in V1’s form', () => {
  assert.equal(dishKey(1_765_800_000_000, 0.123456789), `m_1765800000000_${(0.123456789).toString(36).slice(2, 6)}`);
  assert.match(dishKey(1_765_800_000_000, 0.987654321), /^m_1765800000000_[0-9a-z]{4}$/);
  assert.equal(tableKey(1_765_800_000_000, 0.123456789), `tbl_1765800000000_${(0.123456789).toString(36).slice(2, 6)}`);
  assert.match(tableKey(1_765_800_000_000, 0.5), /^tbl_1765800000000_i?$/, 'a chance that writes short gives a short key, as on V1');
});

test('the record a new dish is stored as: V1’s ten fields, its id the key, its place the moment it is made', () => {
  const d = dishDraft(form({ popular: true }));
  assert.ok(d.ok);
  assert.deepEqual(dishRecord('m_9', d.value, null, 1_765_800_000_000), {
    name: 'Цуйван', nameEn: 'Fried Noodle', price: 37900, category: 'Main Course', imageUrl: 'https://img.example.mn/tsuivan.jpg',
    description: 'Өвчүүний махтай', popular: true, available: true, sortOrder: 1_765_800_000_000, id: 'm_9',
  });
});

test('an edit keeps what the form does not hold, and the dish’s place; its id is the key it stands at', () => {
  const seen = {
    id: 'elsewhere', name: 'Хуушуур', nameEn: 'Khuushuur', nameKr: '몽골 호쇼르', description: 'Үхрийн махтай', descriptionEn: 'Beef', descriptionKr: '쇠고기',
    price: 39900, category: "Golfer's Favorite", available: true, popular: true, weekdayOnly: true, imageUrl: '', sortOrder: 4, extra: { kept: [1, 2] },
  };
  const d = dishDraft(form({ name: 'Хуушуур 4ш', price: '41900', category: 'Main Course', image: '', description: '', available: false }));
  assert.ok(d.ok);
  const next = dishRecord('m_4', d.value, seen, 1_765_800_000_000);
  assert.deepEqual(next, {
    id: 'm_4', name: 'Хуушуур 4ш', nameEn: 'Fried Noodle', nameKr: '몽골 호쇼르', description: '', descriptionEn: 'Beef', descriptionKr: '쇠고기',
    price: 41900, category: 'Main Course', available: false, popular: false, weekdayOnly: true, imageUrl: '', sortOrder: 4, extra: { kept: [1, 2] },
  });
  assert.equal(seen.name, 'Хуушуур', 'the record the edit began from is not changed');
});

test('a dish’s place: kept where the record says one, 0 too, and as it is written; the moment of the save where it says none', () => {
  const d = dishDraft(form());
  assert.ok(d.ok);
  const placed = (sortOrder: unknown) => dishRecord('k', d.value, dish({ sortOrder }), 777).sortOrder;
  for (const place of [0, 1, -3, 2.5, 1_765_800_000_000, '15', ' 4 ']) assert.equal(placed(place), place, String(place));
  for (const place of [undefined, null, '', 'soon', NaN, Infinity, true, [3], { n: 3 }]) assert.equal(placed(place), 777, String(place));
});

test('an edit of what is no record starts clean', () => {
  const d = dishDraft(form());
  assert.ok(d.ok);
  for (const seen of ['a word', 12, true, ['x', 'y'], null, undefined]) {
    assert.deepEqual(Object.keys(dishRecord('k', d.value, seen, 5)).sort(), ['available', 'category', 'description', 'id', 'imageUrl', 'name', 'nameEn', 'popular', 'price', 'sortOrder'], String(seen));
  }
});

test('the record of an edit is V1’s own line for a dish as V1 stores one (src/app.js: the save of renderAdminMenuTab)', () => {
  const chance = chances(4802);
  const pick = <T,>(of: T[]) => of[Math.floor(chance() * of.length)];
  for (let round = 0; round < 500; round += 1) {
    const editing = {
      id: `m_${round}`, name: 'Old', nameEn: pick(['Old', '']), nameKr: pick(['옛', '']), description: pick(['d', '']), descriptionEn: 'e', descriptionKr: 'k',
      price: 1000 + round, category: pick(['Soups', '']), available: pick([true, false]), popular: pick([true, false]), weekdayOnly: pick([true, false]),
      imageUrl: pick(['', '/food/a.jpg']), sortOrder: 1 + Math.floor(chance() * 200),
    };
    const typed = form({
      name: pick(['Шинэ нэр', ' New ']), nameEn: pick(['', 'New']), price: String(1 + Math.floor(chance() * 90000)), category: pick(['', 'Coffee ']),
      image: pick(['', 'https://img.example.mn/n.jpg']), description: pick(['', ' Шинэ ']), popular: pick([true, false]), available: pick([true, false]),
    });
    const d = dishDraft(typed);
    assert.ok(d.ok);
    const now = 1_765_800_000_000 + round;
    // V1, word for word, on what its form's fields hold.
    const v1 = {
      ...(editing || {}),
      name: typed.name.trim(), nameEn: typed.nameEn.trim(), price: Number(typed.price), category: typed.category.trim(), imageUrl: typed.image.trim(),
      description: typed.description.trim(), popular: typed.popular, available: typed.available, sortOrder: editing?.sortOrder || now,
    };
    assert.deepEqual(dishRecord(editing.id, d.value, editing, now), v1, `round ${round}`);
  }
});

test('what the console stores is a dish the app lists as it was typed, and a table the app offers', () => {
  const chance = chances(4803);
  const pick = <T,>(of: T[]) => of[Math.floor(chance() * of.length)];
  for (let round = 0; round < 500; round += 1) {
    const d = dishDraft(form({
      name: pick(['Цуйван', 'x'.repeat(MOST_NAME), ' a ']), nameEn: pick(['', 'Noodle', 'n'.repeat(MOST_NAME)]), price: pick(['1', '37900', String(MOST_PRICE)]),
      category: pick(['', 'Soups', 'c'.repeat(MOST_NAME)]), image: pick(['', '/food/a.jpg', `https://example.mn/${'a'.repeat(MOST_ADDRESS - 19)}`]),
      description: pick(['', 'd'.repeat(MOST_TEXT)]), popular: pick([true, false]), available: pick([true, false]),
    }));
    assert.ok(d.ok);
    const key = dishKey(1_765_800_000_000 + round, chance());
    const seen = pick([null, dish({ id: 'other', weekdayOnly: true, nameKr: '옛', sortOrder: pick([0, 7, undefined]) }), 'a word']);
    const record = dishRecord(key, d.value, seen, 1_765_800_000_000 + round);
    const [app, ...more] = soundMenu({ [key]: record }) as Record<string, unknown>[];
    assert.equal(more.length, 0);
    assert.deepEqual(
      [app.id, app.name, app.nameEn, app.price, app.category, app.imageUrl, app.description, app.popular, app.available],
      [key, d.value.name, d.value.nameEn, d.value.price, d.value.category || NO_CATEGORY, d.value.imageUrl, d.value.description, d.value.popular, d.value.available],
      `round ${round}`,
    );
    assert.equal(rowsOf({ [key]: record })[0].whole, true);
  }
  const key = tableKey(1_765_800_000_000, 0.42);
  const label = tableDraft(' Ширээ 5 ', []);
  assert.ok(label.ok);
  assert.deepEqual(tableRecord(key, label.value, 1_765_800_000_000), { id: key, label: 'Ширээ 5', sortOrder: 1_765_800_000_000 }, 'V1’s three fields');
  assert.deepEqual(soundTables({ [key]: tableRecord(key, label.value, 1_765_800_000_000) }), [{ id: key, label: 'Ширээ 5', sortOrder: 1_765_800_000_000 }]);
  assert.equal(tablesOf({ [key]: tableRecord(key, label.value, 5) }).tables[0].whole, true);
});

test('a change of a dish goes in only where the record is still what the page read, or is what was asked already', () => {
  const seen = dish({ id: 'm_1' });
  const d = dishDraft(form({ price: '41900' }));
  assert.ok(d.ok);
  const next = dishRecord('m_1', d.value, seen, 9);
  const change = ifSeen(seen, next);
  assert.deepEqual(change(dish({ id: 'm_1' })), next, 'still as it was read');
  assert.deepEqual(change(next), next, 'made already: a second try of a write that went through');
  assert.equal(change(dish({ id: 'm_1', price: 39900 })), undefined, 'somebody changed the price meanwhile');
  assert.equal(change(null), undefined, 'somebody deleted it meanwhile');
  assert.equal(ifSeen(seen, null)(dish({ id: 'm_1', available: false })), undefined, 'a delete of what was changed meanwhile');
  assert.equal(ifSeen(seen, null)(dish({ id: 'm_1' })), null);
  assert.equal(ifSeen(null, next)(dish({ id: 'm_1' })), undefined, 'a new dish does not go in over what stands at its key');
});
