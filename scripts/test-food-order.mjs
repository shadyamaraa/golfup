// packages/core/src/food-order.js — ordering food from the club's restaurant,
// apart from any screen. V1's pages (src/app.js: renderFoodOrder,
// renderCheckout; src/store.js: loadMenu, loadTables, createOrder) still
// carry these rules inline; the V2 app runs them from here. So this file
// keeps V1's own lines as they stood on 2026-12-09 — the menu's order, its
// categories, its search, a dish's words, the cart's count and total, the
// checks before an order, the order's record and its key — and holds the
// shared rules to them. The first test reads V1's two files and fails when
// one of those lines is no longer there: whoever changed it carries the
// change into the shared file, and into the lines kept here.
//
// Nothing here touches a database.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DELIVERY, MOST_CATEGORIES, MOST_DISHES, MOST_NAME, MOST_OF_A_DISH, MOST_PRICE, MOST_TABLES, MOST_TEXT, NO_CATEGORY, ORDER_DEFAULTS,
  ORDER_GAMES_SHOWN, ORDER_TEXT, PICKUP_HOURS, PICKUP_MINUTES,
  cartAdd, cartLines, cartQty, cartTake, customerOf, deliveryChoices, dishWords, isPickupTime, isWeekend, menuCategories, menuDishes,
  menuList, newOrder, newOrderId, orderGames, orderProblem, pickupDays, pickupStamp, searchOf, servedOn, soundMenu, soundTables, typed,
} from '../packages/core/src/food-order.js';
import { isPlayerInGame } from '../packages/core/src/game-time.js';

// ---- V1's own lines, as src/store.js and src/app.js had them on 2026-12-09 ----

/** store.loadMenu: what it makes of menu/. */
const v1LoadMenu = (val) => Object.values(val)
  .filter(item => item && item.id)
  .sort((a, b) => {
    if (a.popular && !b.popular) return -1;
    if (!a.popular && b.popular) return 1;
    return (a.sortOrder || 0) - (b.sortOrder || 0);
  });

/** store.loadTables: what it makes of tables/. */
const v1LoadTables = (val) => Object.values(val).filter(t => t && t.id).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

/** renderFoodOrder: the dishes on the page, the categories in their order, and a tab's label. */
const v1Available = (menuItems) => menuItems.filter(i => i.available !== false);
function v1Categories(available) {
  const catMinOrder = {};
  available.forEach(item => {
    const c = item.category || 'Other';
    if (catMinOrder[c] === undefined || (item.sortOrder ?? 9999) < catMinOrder[c]) catMinOrder[c] = item.sortOrder ?? 9999;
  });
  return Object.keys(catMinOrder).sort((a, b) => catMinOrder[a] - catMinOrder[b]);
}
const CAT_LABELS = { "Golfer's Favorite": "Golfer's Fav" };
const v1CatLabel = c => CAT_LABELS[c] || c;

/** renderMenu: what the list shows. */
function v1Filtered(available, selectedCategory, searchQuery) {
  const base = selectedCategory === 'all'
    ? available
    : available.filter(i => (i.category || 'Other') === selectedCategory);

  const q = searchQuery.toLowerCase();
  const filtered = q
    ? available.filter(i =>
        i.name.toLowerCase().includes(q) ||
        (i.nameEn || '').toLowerCase().includes(q) ||
        (i.nameKr || '').toLowerCase().includes(q) ||
        (i.description || '').toLowerCase().includes(q) ||
        (i.descriptionEn || '').toLowerCase().includes(q))
    : base;
  return filtered;
}

/** renderItem: the names and the description by language, and whether a dish is held back today. */
function v1Words(item, lang) {
  const primaryName = lang === 'kr'
    ? (item.nameKr || item.nameEn || item.name)
    : lang === 'en'
      ? (item.nameEn || item.name)
      : item.name;
  const secondaryName = lang === 'mn'
    ? (item.nameEn ? item.nameEn : '')
    : (item.name !== primaryName ? item.name : '');
  const desc = lang === 'kr'
    ? (item.descriptionKr || item.descriptionEn || item.description || '')
    : lang === 'en'
      ? (item.descriptionEn || item.description || '')
      : (item.description || '');
  return { name: primaryName, second: secondaryName, description: desc };
}
function v1Blocked(item, now) {
  const dow = new Date(now).getDay();
  const isWeekend = dow === 0 || dow === 6;
  return !!(item.weekdayOnly && isWeekend);
}

/** The cart: «+» and «−», the count and the total. */
const v1Inc = (foodCart, id) => { foodCart[id] = (foodCart[id] || 0) + 1; };
const v1Dec = (foodCart, id) => {
  if (foodCart[id] > 1) foodCart[id]--;
  else delete foodCart[id];
};
const v1CartTotal = (foodCart, available) => Object.entries(foodCart).reduce((sum, [id, qty]) => {
  const item = available.find(i => i.id === id);
  return sum + (item ? item.price * qty : 0);
}, 0);
const v1CartCount = (foodCart) => Object.values(foodCart).reduce((a, b) => a + b, 0);

/** renderFoodOrder: the member's coming games, offered for the order. */
function v1UpcomingGames(games, currentUser, now) {
  return games
    .filter(g => {
      const gt = new Date(`${g.date}T${(g.time || '00:00').padStart(5, '0')}`).getTime();
      return gt >= now && isPlayerInGame(g, currentUser.id);
    })
    .sort((a, b) => new Date(`${a.date}T${a.time}`) - new Date(`${b.date}T${b.time}`));
}

/** renderCheckout: what it asks for before an order, and the record it hands the store. */
function v1Check({ name, phone, delivery, selectedTableId, pickupSel, pickupTimeVal }) {
  if (!name) return 'Нэрээ оруулна уу';
  if (!phone) return 'Утасны дугаараа оруулна уу';
  if (delivery === 'table' && !selectedTableId) return 'Ширээгээ сонгоно уу';
  if (pickupSel === 'scheduled' && !pickupTimeVal) return 'Цагаа оруулна уу';
  return null;
}
function v1Order({ foodCart, menuItems, currentUser, gameId, name, phone, notes, delivery, selectedTableId, pickupSel, pickupTimeVal, payMethod = 'clubhouse', now }) {
  const cartEntries = Object.entries(foodCart).filter(([, qty]) => qty > 0);
  const total = cartEntries.reduce((sum, [id, qty]) => {
    const item = menuItems.find(i => i.id === id);
    return sum + (item ? item.price * qty : 0);
  }, 0);
  const items = cartEntries.map(([id, qty]) => {
    const item = menuItems.find(i => i.id === id);
    return { itemId: id, name: item?.name || id, price: item?.price || 0, qty };
  });
  return {
    customerName: name,
    customerPhone: phone,
    createdBy: currentUser?.id || null,
    gameId: gameId || null,
    items,
    total,
    deliveryLocation: delivery,
    tableId: delivery === 'table' ? selectedTableId : null,
    pickupTime: pickupSel === 'asap' ? 'asap' : pickupTimeVal,
    orderNotes: notes || '',
    paymentMethod: payMethod,
    status: payMethod === 'qpay' ? 'pending' : 'paid',
    paidAt: payMethod === 'qpay' ? null : new Date(now).toISOString(),
    notified: false,
  };
}

/** store.createOrder: the key, and what it adds to the record. */
function v1CreateOrder(order, now, random) {
  const id = 'o_' + now + '_' + random().toString(36).slice(2, 6);
  const record = { ...order, id, notified: false, createdAt: now };
  return record;
}

// ---- The menu, the tables and the games ----

const GF = "Golfer's Favorite";
// As scripts/seed-asem-menu.js writes a dish: the id is the key, `available` is true, `sortOrder` counts up.
const seeded = (n, more) => ({ id: `m_17966290000${String(n).padStart(2, '0')}_seed`, available: true, sortOrder: n, nameKr: '', descriptionKr: '', imageUrl: '', ...more });
const DISHES = [
  seeded(0, { name: 'Будаатай хуурга', nameEn: 'Mongolian Fried Rice', nameKr: '몽골 볶음밥', description: 'Хуурсан өндөг, ногоотой Монгол хуурсан будаа', descriptionEn: 'Mongolian-style fried rice with scrambled egg', category: GF, popular: true, price: 22900 }),
  seeded(1, { name: 'Гурилтай шөл', nameEn: 'Mongolian Noodle Soup', description: 'Үхрийн мах, хонины хавиргатай гурилтай шөл', descriptionEn: 'Noodle soup with beef and lamb rib', category: GF, popular: true, price: 29900, imageUrl: 'https://example.org/food/noodle-soup.jpg' }),
  seeded(2, { name: 'Цуйван', nameEn: 'Mongolian Fried Noodle', description: 'Өвчүүний махтай Монгол цуйван', descriptionEn: 'Stir-fried noodles with beef brisket', category: GF, popular: true, price: 37900 }),
  seeded(3, { name: 'Хуушуур', nameEn: 'Mongolian Khuushuur', description: 'Үхрийн махтай хуушуур — зөвхөн ажлын өдөр', descriptionEn: 'Fried dumplings with beef — weekdays only', category: GF, popular: true, weekdayOnly: true, price: 39900 }),
  seeded(4, { name: 'Chicken Fajita', nameEn: 'Chicken Fajita', description: 'Тахианы махтай Мексик маягийн фахита', descriptionEn: 'Mexican-style chicken fajita', category: GF, popular: true, price: 45900 }),
  seeded(5, { name: 'Төмсний шөл', nameEn: 'Potato Soup', description: 'Өтгөн төмсний шөл', descriptionEn: 'Creamy potato soup', category: 'Soups', price: 18900 }),
  seeded(6, { name: 'Бантан', nameEn: 'Bantan Soup', description: 'Гурилтай Монгол бантан', descriptionEn: 'Mongolian bantan', category: 'Soups', popular: true, price: 25900 }),
  seeded(7, { name: 'Цезарь салат', nameEn: 'Caesar Salad', description: 'Тахианы махтай', descriptionEn: 'With chicken', category: 'Salads', price: 27900 }),
  seeded(8, { name: 'Грек салат', nameEn: 'Greek Salad', description: '', descriptionEn: '', category: 'Salads', price: 24900, available: false }),
  seeded(9, { name: 'Американо', nameEn: 'Americano', description: '', descriptionEn: '', category: 'Coffee', price: 9000 }),
  // As V1's admin form saves a new dish: no Korean, `sortOrder` the moment it was made.
  { id: 'm_1796700000000_ab12', name: 'Өдрийн хоол', nameEn: '', price: 19900, category: 'Starter', imageUrl: '', description: 'Өдөр бүр өөр', popular: false, available: true, sortOrder: 1796700000000 },
  // One with no category and no place in the order.
  { id: 'm_1796700000001_cd34', name: 'Ус', nameEn: 'Water', price: 3000, available: true },
];
const MENU = Object.fromEntries(DISHES.map(d => [d.id, d]));
const idOf = (name) => DISHES.find(d => d.name === name).id;
const ids = (list) => list.map(d => d.id);

const TABLES = {
  tbl_1796600000002_aaaa: { id: 'tbl_1796600000002_aaaa', label: 'A2', sortOrder: 1796600000002 },
  tbl_1796600000001_bbbb: { id: 'tbl_1796600000001_bbbb', label: 'A1', sortOrder: 1796600000001 },
  tbl_1796600000003_cccc: { id: 'tbl_1796600000003_cccc', label: 'Цонхны дэргэд', sortOrder: 1796600000003 },
};

// The phone's own clock, whatever zone the test runs in: 15 May 2026 is a Friday.
const at = (day, h = 13, m = 30) => new Date(2026, 4, day, h, m).getTime();
const FRI = at(15), SAT = at(16), SUN = at(17), MON = at(18);

const me = { id: 'u_me', username: 'temuulen', firstName: 'Тэмүүлэн', lastName: 'Бат', name: 'Temuulen', phone: '99112233' };
const P = (id) => ({ id, name: id });
const game = (id, date, time, groups, more = {}) => ({ id, date, time, location: 'Sky Resort Golf Club', groups, ...more });

const deepFreeze = (v) => {
  if (v && typeof v === 'object') { Object.values(v).forEach(deepFreeze); Object.freeze(v); }
  return v;
};
deepFreeze(MENU); deepFreeze(TABLES);

const menu = () => menuDishes(soundMenu(MENU));
const v1Menu = () => v1Available(v1LoadMenu(MENU));

/** A cart filled the way a member fills one: by name, one press at a time. */
const cartOf = (...names) => names.reduce((cart, name) => cartAdd(cart, menu().find(d => d.name === name)), []);
const v1CartOf = (...names) => { const cart = {}; names.forEach(name => v1Inc(cart, idOf(name))); return cart; };

const FORM = { name: 'Тэмүүлэн', phone: '99112233', delivery: 'outdoor', tableId: null, pickup: 'asap', pickupTime: '', notes: '' };

// ---- V1's lines are still V1's ----

test('V1 still has the lines kept here', () => {
  const flat = (s) => s.replace(/\s+/g, ' ');
  const app = flat(readFileSync(new URL('../src/app.js', import.meta.url), 'utf8'));
  const store = flat(readFileSync(new URL('../src/store.js', import.meta.url), 'utf8'));
  const inApp = [
    'const available = menuItems.filter(i => i.available !== false);',
    "const c = item.category || 'Other'; if (catMinOrder[c] === undefined || (item.sortOrder ?? 9999) < catMinOrder[c]) catMinOrder[c] = item.sortOrder ?? 9999;",
    'const categories = Object.keys(catMinOrder).sort((a, b) => catMinOrder[a] - catMinOrder[b]);',
    `const CAT_LABELS = { "Golfer's Favorite": "Golfer's Fav" };`,
    "let selectedCategory = categories[0] || 'all';",
    'const blocked = item.weekdayOnly && isWeekend;',
    'const isWeekend = dow === 0 || dow === 6;',
    "const secondaryName = lang === 'mn' ? (item.nameEn ? item.nameEn : '') : (item.name !== primaryName ? item.name : '');",
    "? available.filter(i => i.name.toLowerCase().includes(q) || (i.nameEn || '').toLowerCase().includes(q) || (i.nameKr || '').toLowerCase().includes(q) || (i.description || '').toLowerCase().includes(q) || (i.descriptionEn || '').toLowerCase().includes(q)) : base;",
    'foodCart[id] = (foodCart[id] || 0) + 1;',
    'if (foodCart[id] > 1) foodCart[id]--; else delete foodCart[id];',
    'return gt >= now && isPlayerInGame(g, currentUser.id);',
    'myUpcomingGames.slice(0, 6)',
    "if (!name) { showToast('Нэрээ оруулна уу', 'error'); return; }",
    "if (!phone) { showToast('Утасны дугаараа оруулна уу', 'error'); return; }",
    "if (delivery === 'table' && !selectedTableId) { showToast('Ширээгээ сонгоно уу', 'error'); return; }",
    "if (pickupSel === 'scheduled' && !pickupTimeVal) { showToast('Цагаа оруулна уу', 'error'); return; }",
    'return { itemId: id, name: item?.name || id, price: item?.price || 0, qty };',
    "const order = { customerName: name, customerPhone: phone, createdBy: currentUser?.id || null, gameId: gameId || null, items, total, deliveryLocation: delivery, tableId: delivery === 'table' ? selectedTableId : null, pickupTime: pickupSel === 'asap' ? 'asap' : pickupTimeVal, orderNotes: notes || '', paymentMethod: payMethod, status: payMethod === 'qpay' ? 'pending' : 'paid', paidAt: payMethod === 'qpay' ? null : new Date().toISOString(), notified: false, };",
    'const QPAY_ENABLED = false;',
    '<button type="button" class="seg-chip active" data-del="outdoor">',
    '<button type="button" class="seg-chip active" data-pick="asap">',
    // What the kitchen's screen reads of an order.
    "const isActive = (o) => o.status === 'paid' && scheduledDue(o);",
    "(order.pickupTime + '').slice(11, 16)",
    '(order.items || []).map(i => `<div>• ${esc(i.name)} × ${i.qty}</div>`)',
  ];
  const inStore = [
    'return Object.values(snap.val()) .filter(item => item && item.id) .sort((a, b) => { if (a.popular && !b.popular) return -1; if (!a.popular && b.popular) return 1; return (a.sortOrder || 0) - (b.sortOrder || 0); });',
    'return Object.values(snap.val()).filter(t => t && t.id).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));',
    "const id = 'o_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);",
    'const record = { ...order, id, notified: false, createdAt: Date.now() };',
    "await set(ref(db, 'orders/' + id), record);",
  ];
  for (const line of inApp) assert.ok(app.includes(flat(line)), `src/app.js no longer has: ${line}`);
  for (const line of inStore) assert.ok(store.includes(flat(line)), `src/store.js no longer has: ${line}`);
});

// ---- The menu ----

test('the menu: V1\'s dishes in V1\'s order — what is asked for most first, then by place; one switched off not at all', () => {
  assert.deepEqual(ids(menu()), ids(v1Menu()));
  assert.deepEqual(menu().map(d => d.name), [
    'Будаатай хуурга', 'Гурилтай шөл', 'Цуйван', 'Хуушуур', 'Chicken Fajita', 'Бантан',
    'Ус', 'Төмсний шөл', 'Цезарь салат', 'Американо', 'Өдрийн хоол',
  ]);
  assert.ok(!menu().some(d => d.name === 'Грек салат'), 'switched off');
  // A dish is what the record says of it, and nothing the page has to guard against.
  assert.deepEqual(menu()[1], {
    id: idOf('Гурилтай шөл'), name: 'Гурилтай шөл', nameEn: 'Mongolian Noodle Soup', nameKr: '',
    description: 'Үхрийн мах, хонины хавиргатай гурилтай шөл', descriptionEn: 'Noodle soup with beef and lamb rib',
    category: GF, price: 29900, sortOrder: 1, popular: true, weekdayOnly: false, available: true,
    imageUrl: 'https://example.org/food/noodle-soup.jpg',
  });
});

test('the categories: V1\'s, in V1\'s order, under V1\'s labels; the first is what the menu opens on', () => {
  const tabs = menuCategories(menu());
  assert.deepEqual(tabs.map(c => c.key), v1Categories(v1Menu()));
  assert.deepEqual(tabs.map(c => c.label), v1Categories(v1Menu()).map(v1CatLabel));
  assert.deepEqual(tabs, [
    { key: GF, label: "Golfer's Fav" },
    { key: 'Soups', label: 'Soups' },
    { key: 'Salads', label: 'Salads' },
    { key: 'Coffee', label: 'Coffee' },
    { key: NO_CATEGORY, label: 'Other' },
    { key: 'Starter', label: 'Starter' },
  ]);
  // A category whose only dish is switched off has no tab.
  const one = { a: { id: 'a', name: 'A', price: 1, category: 'Gone', available: false }, b: { id: 'b', name: 'B', price: 1, category: 'Here' } };
  assert.deepEqual(menuCategories(menuDishes(soundMenu(one))).map(c => c.key), ['Here']);
  assert.deepEqual(menuCategories([]), []);
});

test('a category stands where the lowest place among its dishes puts it, wherever that dish is on the menu (V1)', () => {
  const dish = (id, category, sortOrder, popular = false) => [id, { id, name: id, price: 1, category, sortOrder, popular }];
  // On the menu: z9 (asked for most), then x1, z2, y3, x8. By the lowest: X 1, Z 2, Y 3.
  // By the highest it would be Y, X, Z; by the first of each on the menu X, Y, Z; by the last Z, Y, X.
  const mixed = Object.fromEntries([dish('x8', 'X', 8), dish('z9', 'Z', 9, true), dish('y3', 'Y', 3), dish('x1', 'X', 1), dish('z2', 'Z', 2)]);
  const dishes = menuDishes(soundMenu(mixed));
  assert.deepEqual(ids(dishes), ['z9', 'x1', 'z2', 'y3', 'x8']);
  assert.deepEqual(menuCategories(dishes).map(c => c.key), ['X', 'Z', 'Y']);
  assert.deepEqual(menuCategories(dishes).map(c => c.key), v1Categories(v1Available(v1LoadMenu(mixed))));
  // Place nought is a place, and the first: only a dish that says none counts as 9999.
  const nought = Object.fromEntries([dish('b', 'Second', 1), dish('a', 'First', 0), ['c', { id: 'c', name: 'c', price: 1, category: 'Last' }]]);
  assert.deepEqual(menuCategories(menuDishes(soundMenu(nought))).map(c => c.key), ['First', 'Second', 'Last']);
  assert.deepEqual(menuCategories(menuDishes(soundMenu(nought))).map(c => c.key), v1Categories(v1Available(v1LoadMenu(nought))));
});

test('a category named as every object answers gets its tab (V1 has none for it)', () => {
  const odd = {
    a: { id: 'a', name: 'A', price: 1, category: 'toString', sortOrder: 2 },
    b: { id: 'b', name: 'B', price: 1, category: 'Soups', sortOrder: 1 },
  };
  assert.deepEqual(v1Categories(v1Available(v1LoadMenu(odd))), ['Soups']);
  assert.deepEqual(menuCategories(menuDishes(soundMenu(odd))).map(c => c.key), ['Soups', 'toString']);
});

test('the menu has sixty categories at most, the first in its order; a dish of one past them is under every dish and found by a search', () => {
  assert.equal(MOST_CATEGORIES, 60);
  const two = (n) => String(n).padStart(2, '0');
  // Sixty-two dishes, each in a category of its own, kept in the reverse of their places; the last by place is asked
  // for most, so it is the first on the menu — and its category is still the last.
  const many = Object.fromEntries(Array.from({ length: 62 }, (_, i) => {
    const n = 61 - i;
    return [`d${two(n)}`, { id: `d${two(n)}`, name: `Хоол ${two(n)}`, price: 1000, category: `C${two(n)}`, sortOrder: n, popular: n === 61 }];
  }));
  const dishes = menuDishes(soundMenu(many));
  assert.equal(dishes.length, 62);
  assert.equal(dishes[0].id, 'd61');
  const v1 = v1Categories(v1Available(v1LoadMenu(many)));
  assert.equal(v1.length, 62, 'V1: a tab for each');
  const tabs = menuCategories(dishes).map(c => c.key);
  assert.equal(tabs.length, 60);
  assert.deepEqual(tabs, v1.slice(0, 60));
  assert.deepEqual([tabs[0], tabs[1], tabs.at(-1)], ['C00', 'C01', 'C59']);
  // The two past the most have no tab, and are on the menu all the same.
  assert.deepEqual(ids(menuList(dishes, { category: null })), ids(dishes));
  assert.deepEqual(ids(menuList(dishes, { search: 'хоол 60' })), ['d60']);
  assert.deepEqual(ids(menuList(dishes, { search: 'Хоол 61' })), ['d61']);
  // Sixty of them are sixty tabs.
  const sixty = Object.fromEntries(Object.entries(many).filter(([, d]) => d.sortOrder < 60));
  assert.deepEqual(menuCategories(menuDishes(soundMenu(sixty))).map(c => c.key), v1Categories(v1Available(v1LoadMenu(sixty))));
  assert.equal(menuCategories(menuDishes(soundMenu(sixty))).length, 60);
});

test('the list: a category\'s dishes, all of them, or what a search finds among all of them — as V1\'s page', () => {
  // No category named is every dish: V1's word for that is 'all'.
  const tabs = [null, ...menuCategories(menu()).map(c => c.key)];
  // «ус» and «өдрийн» are in a Mongolian name and nowhere else; «coffee» and «salads» are categories, which are not searched.
  const searches = ['', 'шөл', 'ШӨЛ', 'soup', 'Fajita', 'хавирга', 'brisket', '볶음', 'ө', 'zzz', '22900', 'ус', 'өдрийн', 'coffee', 'salads'];
  for (const category of tabs) {
    for (const search of searches) {
      assert.deepEqual(
        ids(menuList(menu(), { category, search })), ids(v1Filtered(v1Menu(), category ?? 'all', search)),
        `category ${category}, search «${search}»`,
      );
    }
  }
  assert.deepEqual(menuList(menu(), { category: 'Soups' }).map(d => d.name), ['Бантан', 'Төмсний шөл']);
  // A search looks through every category, whichever is chosen.
  assert.deepEqual(menuList(menu(), { category: 'Coffee', search: 'шөл' }).map(d => d.name), ['Гурилтай шөл', 'Төмсний шөл']);
  assert.deepEqual(menuList(menu(), { category: 'Coffee', search: 'soup' }).map(d => d.name), ['Гурилтай шөл', 'Бантан', 'Төмсний шөл']);
  assert.deepEqual(menuList(menu(), { category: 'No such' }), []);
  assert.deepEqual(menuList(menu(), { search: 'өдрийн' }).map(d => d.name), ['Өдрийн хоол'], 'found by its Mongolian name alone');
  assert.deepEqual(menuList(menu(), { search: 'coffee' }), [], 'a category is no word of a dish');
  assert.deepEqual(menuList(menu(), { search: 'salads' }), []);
  assert.equal(menuList(menu()).length, menu().length, 'with nothing said: every dish');
  assert.equal(menuList(menu(), { category: undefined }).length, menu().length);
});

test('a category an admin calls «all» is a category like any other (V1: it shows every dish)', () => {
  const odd = {
    a: { id: 'a', name: 'A', price: 1, category: 'all', sortOrder: 2 },
    b: { id: 'b', name: 'B', price: 1, category: 'Soups', sortOrder: 1 },
    c: { id: 'c', name: 'C', price: 1, category: ' all ', sortOrder: 3 },
  };
  const dishes = menuDishes(soundMenu(odd));
  assert.deepEqual(menuCategories(dishes), [{ key: 'Soups', label: 'Soups' }, { key: 'all', label: 'all' }]);
  assert.deepEqual(ids(menuList(dishes, { category: 'all' })), ['a', 'c']);
  assert.deepEqual(ids(menuList(dishes, { category: null })), ['b', 'a', 'c']);
  assert.deepEqual(ids(v1Filtered(v1Available(v1LoadMenu(odd)), 'all', '')), ['b', 'a', 'c'], 'V1: its tab shows them all');
});

test('a search is trimmed: spaces alone look for nothing (V1: for a dish with a space in its name)', () => {
  assert.equal(searchOf('  Шөл '), 'шөл');
  assert.equal(searchOf('   '), '');
  assert.equal(searchOf(null), '');
  assert.deepEqual(ids(menuList(menu(), { category: 'Coffee', search: '   ' })), [idOf('Американо')]);
  assert.ok(v1Filtered(v1Menu(), 'Coffee', '   ').length === 0 || v1Filtered(v1Menu(), 'Coffee', ' ').length > 1, 'V1 searches for the spaces');
  assert.deepEqual(ids(menuList(menu(), { search: ' шөл ' })), ids(v1Filtered(v1Menu(), 'all', 'шөл')));
});

test('a dish\'s words by language are V1\'s; the second name only where it says something else', () => {
  for (const dish of menu()) {
    const raw = MENU[dish.id];
    for (const lang of ['mn', 'en']) {
      const ours = dishWords(dish, lang);
      const v1 = v1Words(raw, lang);
      assert.equal(ours.name, v1.name, `${dish.name} ${lang}`);
      assert.equal(ours.description, v1.description, `${dish.name} ${lang}`);
      if (raw.name !== raw.nameEn) assert.equal(ours.second, v1.second, `${dish.name} ${lang}`);
    }
  }
  const soup = menu().find(d => d.name === 'Гурилтай шөл');
  assert.deepEqual(dishWords(soup, 'mn'), { name: 'Гурилтай шөл', second: 'Mongolian Noodle Soup', description: 'Үхрийн мах, хонины хавиргатай гурилтай шөл' });
  assert.deepEqual(dishWords(soup, 'en'), { name: 'Mongolian Noodle Soup', second: 'Гурилтай шөл', description: 'Noodle soup with beef and lamb rib' });
  // V1 writes «Chicken Fajita» twice.
  const fajita = menu().find(d => d.name === 'Chicken Fajita');
  assert.equal(v1Words(MENU[fajita.id], 'mn').second, 'Chicken Fajita');
  assert.equal(dishWords(fajita, 'mn').second, '');
  assert.equal(dishWords(fajita, 'en').second, '');
  // No English: the Mongolian name and description stand in English too, once.
  const daily = menu().find(d => d.name === 'Өдрийн хоол');
  assert.deepEqual(dishWords(daily, 'en'), { name: 'Өдрийн хоол', second: '', description: 'Өдөр бүр өөр' });
  assert.deepEqual(dishWords(menu().find(d => d.name === 'Ус'), 'mn'), { name: 'Ус', second: 'Water', description: '' });
  // A second name that differs by the space around it says nothing else.
  const [spaced] = soundMenu({ t: { id: 't', name: 'Tea', nameEn: ' Tea ', price: 5000 } });
  assert.equal(spaced.nameEn, ' Tea ');
  assert.equal(dishWords(spaced, 'mn').second, '');
  assert.equal(dishWords(spaced, 'en').second, '');
  // The app reads in two languages: a word that names neither is Mongolian.
  for (const lang of ['kr', 'EN', '', undefined, null]) assert.deepEqual(dishWords(soup, lang), dishWords(soup, 'mn'), String(lang));
});

test('a dish for working days is not served on Saturday and Sunday, by the day of whoever asks (V1)', () => {
  const khuushuur = menu().find(d => d.name === 'Хуушуур');
  const rice = menu().find(d => d.name === 'Будаатай хуурга');
  for (let day = 11; day <= 24; day++) {
    for (const [h, m] of [[0, 0], [13, 30], [23, 59]]) {
      const now = at(day, h, m);
      assert.equal(servedOn(khuushuur, now), !v1Blocked(MENU[khuushuur.id], now), `May ${day} ${h}:${m}`);
      assert.equal(servedOn(rice, now), true);
    }
  }
  assert.deepEqual([FRI, SAT, SUN, MON].map(isWeekend), [false, true, true, false]);
  assert.deepEqual([FRI, SAT, SUN, MON].map(now => servedOn(khuushuur, now)), [true, false, false, true]);
});

// ---- The cart ----

test('the cart: «+» and «−» count as V1\'s, in the order the dishes went in', () => {
  const presses = [['+', 'Цуйван'], ['+', 'Гурилтай шөл'], ['+', 'Цуйван'], ['−', 'Гурилтай шөл'], ['+', 'Американо'], ['+', 'Гурилтай шөл'], ['−', 'Цуйван'], ['−', 'Ус']];
  let cart = [];
  const v1 = {};
  for (const [press, name] of presses) {
    const dish = menu().find(d => d.name === name);
    cart = press === '+' ? cartAdd(cart, dish) : cartTake(cart, dish.id);
    if (press === '+') v1Inc(v1, dish.id); else v1Dec(v1, dish.id);
    assert.deepEqual(cart.map(line => [line.id, line.qty]), Object.entries(v1), `after ${press} ${name}`);
    const sums = cartLines(cart, menu(), FRI);
    assert.equal(sums.count, v1CartCount(v1));
    assert.equal(sums.total, v1CartTotal(v1, v1Menu()));
    for (const d of menu()) assert.equal(cartQty(cart, d.id), v1[d.id] || 0);
  }
  assert.deepEqual(cart, [
    { id: idOf('Цуйван'), qty: 1, name: 'Цуйван' },
    { id: idOf('Американо'), qty: 1, name: 'Американо' },
    { id: idOf('Гурилтай шөл'), qty: 1, name: 'Гурилтай шөл' },
  ]);
});

test('a cart is never changed in place, and holds 99 of a dish at most', () => {
  const tsuivan = menu().find(d => d.name === 'Цуйван');
  const one = deepFreeze(cartAdd([], tsuivan));
  const two = deepFreeze(cartAdd(one, tsuivan));
  assert.equal(one[0].qty, 1);
  assert.equal(two[0].qty, 2);
  assert.equal(deepFreeze(cartTake(two, tsuivan.id))[0].qty, 1);
  assert.deepEqual(cartTake(one, tsuivan.id), []);
  assert.deepEqual(cartTake(one, 'not in it'), one);
  // A dish that is new to the cart, too: the cart that was handed over still holds one dish.
  const rice = menu().find(d => d.name === 'Будаатай хуурга');
  assert.deepEqual(cartAdd(one, rice).map(line => [line.name, line.qty]), [['Цуйван', 1], ['Будаатай хуурга', 1]]);
  assert.equal(one.length, 1);
  // The name a line keeps is the dish's as it was when it first went in, however often «+» is pressed after.
  assert.deepEqual(cartAdd(one, { ...tsuivan, name: 'Цуйван (том)' }), [{ id: tsuivan.id, qty: 2, name: 'Цуйван' }]);
  let full = [];
  for (let i = 0; i < MOST_OF_A_DISH + 5; i++) full = cartAdd(full, tsuivan);
  assert.equal(MOST_OF_A_DISH, 99);
  assert.equal(full[0].qty, 99);
  assert.equal(cartLines(full, menu(), FRI).total, 99 * 37900);
});

test('what a cart comes to is asked of the menu as it is now: today\'s price, and only what can still be had', () => {
  const cart = cartOf('Цуйван', 'Хуушуур', 'Хуушуур', 'Американо');
  const dishes = menu();
  const friday = cartLines(cart, dishes, FRI);
  assert.deepEqual(friday.lines.map(l => [l.name, l.qty, l.price, l.sum, l.out]), [
    ['Цуйван', 1, 37900, 37900, null], ['Хуушуур', 2, 39900, 79800, null], ['Американо', 1, 9000, 9000, null],
  ]);
  assert.deepEqual([friday.count, friday.total], [4, 126700]);
  assert.equal(friday.lines[0].dish, dishes.find(d => d.name === 'Цуйван'), 'the dish itself, for whoever shows the line');

  // On Saturday the khuushuur is not cooked.
  const saturday = cartLines(cart, menu(), SAT);
  assert.deepEqual(saturday.lines.map(l => [l.name, l.sum, l.out]), [['Цуйван', 37900, null], ['Хуушуур', 0, 'weekday'], ['Американо', 9000, null]]);
  assert.deepEqual([saturday.count, saturday.total], [2, 46900]);

  // The kitchen takes the coffee off, renames the tsuivan and puts its price up.
  const later = { ...MENU, [idOf('Цуйван')]: { ...MENU[idOf('Цуйван')], name: 'Цуйван (том)', price: 41900 }, [idOf('Американо')]: { ...MENU[idOf('Американо')], available: false } };
  const now = cartLines(cart, menuDishes(soundMenu(later)), FRI);
  assert.deepEqual(now.lines.map(l => [l.name, l.qty, l.price, l.sum, l.out]), [
    ['Цуйван (том)', 1, 41900, 41900, null], ['Хуушуур', 2, 39900, 79800, null], ['Американо', 1, 0, 0, 'menu'],
  ]);
  assert.equal(now.lines[2].dish, null);
  assert.deepEqual([now.count, now.total], [3, 121700]);
  // And a dish deleted outright.
  const { [idOf('Хуушуур')]: _, ...without } = MENU;
  assert.deepEqual(cartLines(cart, menuDishes(soundMenu(without)), FRI).lines.map(l => l.out), [null, 'menu', null]);
  assert.deepEqual(cartLines([], menu(), FRI), { lines: [], count: 0, total: 0 });
});

// ---- Whose game ----

test('the games an order can be for: V1\'s — the member\'s own that have not teed off, soonest first, six of them', () => {
  const games = [
    game('g_late', '2026-05-20', '14:00', [[P('u_me')]]),
    game('g_soon', '2026-05-15', '14:10', [[P('u_a'), P('u_me')]]),
    game('g_now', '2026-05-15', '13:30', [[P('u_me')]]),
    game('g_gone', '2026-05-15', '13:29', [[P('u_me')]]),
    game('g_wait', '2026-05-16', '09:00', [[P('u_a')]], { waitingList: [P('u_me')] }),
    game('g_other', '2026-05-16', '10:00', [[P('u_a')]]),
    game('g_mine_not_in', '2026-05-16', '11:00', [[P('u_a')]], { createdBy: 'u_me' }),
    game('g_no_date', '', '10:00', [[P('u_me')]]),
    game('g_map', '2026-05-18', '08:00', { a: { x: P('u_me') } }),
  ];
  const ours = orderGames(games, 'u_me', FRI).map(g => g.id);
  assert.deepEqual(ours, v1UpcomingGames(games, me, FRI).slice(0, 6).map(g => g.id));
  assert.deepEqual(ours, ['g_now', 'g_soon', 'g_wait', 'g_map', 'g_late']);

  const many = Array.from({ length: 9 }, (_, i) => game(`g_${i}`, '2026-05-16', `1${i}:00`, [[P('u_me')]]));
  assert.equal(ORDER_GAMES_SHOWN, 6);
  assert.deepEqual(orderGames(many.slice().reverse(), 'u_me', FRI).map(g => g.id), ['g_0', 'g_1', 'g_2', 'g_3', 'g_4', 'g_5']);
  assert.deepEqual(orderGames(many, 'u_me', FRI).map(g => g.id), v1UpcomingGames(many, me, FRI).slice(0, 6).map(g => g.id));
});

test('a deleted game, an entry that is none and nobody\'s games are not offered; a time not padded is put in its place', () => {
  const games = [null, game('g_del', '2026-05-16', '09:00', [[P('u_me')]], { status: 'deleted' }), game('g_ok', '2026-05-16', '10:00', [[P('u_me')]])];
  assert.deepEqual(orderGames(games, 'u_me', FRI).map(g => g.id), ['g_ok']);
  assert.deepEqual(orderGames(games, '', FRI), []);
  assert.deepEqual(orderGames(null, 'u_me', FRI), []);
  // V1 picks «7:30» by its padded time and then sorts it by a date that is none.
  const early = [game('g_10', '2026-05-16', '10:00', [[P('u_me')]]), game('g_7', '2026-05-16', '7:30', [[P('u_me')]]), game('g_9', '2026-05-16', '09:00', [[P('u_me')]])];
  assert.deepEqual(orderGames(early, 'u_me', FRI).map(g => g.id), ['g_7', 'g_9', 'g_10']);
  assert.ok(Number.isNaN(new Date('2026-05-16T7:30').getTime()), 'what V1 sorts by');
  // One with no time is picked as V1 picks it, from the day's first minute, and stands there in the order.
  const timeless = [game('g_17', '2026-05-17', '09:00', [[P('u_me')]]), game('g_none', '2026-05-17', '', [[P('u_me')]]), game('g_16', '2026-05-16', '18:00', [[P('u_me')]])];
  assert.deepEqual(orderGames(timeless, 'u_me', FRI).map(g => g.id), ['g_16', 'g_none', 'g_17']);
  assert.deepEqual(v1UpcomingGames(timeless, me, FRI).map(g => g.id).sort(), ['g_16', 'g_17', 'g_none'], 'V1 offers the same three');
  assert.deepEqual(orderGames([game('g_none', '2026-05-15', '', [[P('u_me')]])], 'u_me', FRI), [], 'today\'s, from midnight: gone by');
});

// ---- When the food is wanted ----

test('a time is kept as V1\'s own field hands it over, and the kitchen\'s screen reads it back', () => {
  const stamp = pickupStamp(at(15, 13, 40));
  assert.equal(stamp, '2026-05-15T13:40');
  assert.equal(pickupStamp(at(5, 7, 5)), '2026-05-05T07:05');
  // The kitchen: when it is due, and the hour it shows.
  assert.equal(new Date(stamp).getTime(), at(15, 13, 40));
  assert.equal((stamp + '').slice(11, 16), '13:40');
  assert.ok(isPickupTime(stamp));
  for (const no of ['asap', '', null, undefined, 1796629000000, '2026-05-15', '13:40', '2026-05-15T13:40:00', '2026-5-15T13:40', ' 2026-05-15T13:40']) assert.equal(isPickupTime(no), false, String(no));
  // Only a word is a time: not a list or a map that would read as one.
  assert.equal(isPickupTime([stamp]), false);
  assert.equal(isPickupTime({ toString: () => stamp }), false);
});

test('the times that can be asked for: the rest of today on the ten minutes, and all of tomorrow', () => {
  assert.equal(PICKUP_HOURS.length, 18);
  assert.deepEqual([PICKUP_HOURS[0], PICKUP_HOURS.at(-1)], ['06', '23']);
  assert.deepEqual(PICKUP_MINUTES, ['00', '10', '20', '30', '40', '50']);

  const [today, tomorrow] = pickupDays(at(15, 13, 42));
  assert.deepEqual([today.key, today.date, tomorrow.key, tomorrow.date], ['today', '2026-05-15', 'tomorrow', '2026-05-16']);
  assert.deepEqual(today.hours[0], { hour: '13', minutes: ['50'] });
  assert.deepEqual(today.hours[1], { hour: '14', minutes: PICKUP_MINUTES });
  assert.equal(today.hours.length, 11, '13 to 23');
  assert.deepEqual(tomorrow.hours.map(h => h.hour), PICKUP_HOURS);
  assert.ok(tomorrow.hours.every(h => h.minutes.length === 6));

  // The minute that is now has gone by; the next mark has not.
  assert.deepEqual(pickupDays(at(15, 13, 40))[0].hours[0], { hour: '13', minutes: ['50'] });
  assert.deepEqual(pickupDays(at(15, 13, 39))[0].hours[0], { hour: '13', minutes: ['40', '50'] });
  // An hour with no minute left is not listed.
  assert.equal(pickupDays(at(15, 13, 50))[0].hours[0].hour, '14');
  // Before the kitchen's day every hour is there; late at night none is.
  assert.deepEqual(pickupDays(at(15, 4, 0))[0].hours.map(h => h.hour), PICKUP_HOURS);
  assert.deepEqual(pickupDays(at(15, 23, 50))[0].hours, []);
  assert.deepEqual(pickupDays(at(15, 23, 49))[0].hours, [{ hour: '23', minutes: ['50'] }]);
  // Tomorrow is the next day of the calendar.
  assert.equal(pickupDays(new Date(2026, 4, 31, 12).getTime())[1].date, '2026-06-01');
  assert.equal(pickupDays(new Date(2026, 11, 31, 12).getTime())[1].date, '2027-01-01');
});

test('tomorrow is the next day of the calendar on a phone whose day is not 24 hours long', () => {
  // The clock is the phone's own, and a visitor's phone may keep summer time. Where this test's clock can be
  // moved, it is moved to New York for the two dates below; where it cannot, they hold all the same.
  const was = process.env.TZ;
  process.env.TZ = 'America/New_York';
  try {
    // 1 November 2026 has 25 hours there: half past midnight and 24 hours on is still the 1st.
    const long = pickupDays(new Date(2026, 10, 1, 0, 30).getTime());
    assert.deepEqual(long.map(d => d.date), ['2026-11-01', '2026-11-02']);
    // 8 March 2026 has 23: half past eleven the evening before and 24 hours on is already the 9th.
    const short = pickupDays(new Date(2026, 2, 7, 23, 30).getTime());
    assert.deepEqual(short.map(d => d.date), ['2026-03-07', '2026-03-08']);
    assert.deepEqual(short[1].hours.map(h => h.hour), PICKUP_HOURS);
  } finally {
    if (was === undefined) delete process.env.TZ; else process.env.TZ = was;
  }
});

// ---- The order ----

test('who the order is for is filled in as V1 fills it: the first name, and the phone number', () => {
  const v1Name = (user) => (user ? (user.firstName || user.name || '') : '');
  const v1Phone = (user) => (user ? (user.phone || '') : '');
  for (const member of [me, { id: 'u', name: 'Bold', phone: '88112233' }, { id: 'u', firstName: '', name: 'Saraa' }, { id: 'u' }, null]) {
    assert.deepEqual(customerOf(member), { name: v1Name(member), phone: v1Phone(member) });
  }
  assert.deepEqual(customerOf(me), { name: 'Тэмүүлэн', phone: '99112233' });
  // Each is cut to the length its own field is kept at.
  assert.deepEqual(customerOf({ firstName: `  ${'я'.repeat(50)}`, phone: ` ${'9'.repeat(45)} ` }), { name: 'я'.repeat(40), phone: '9'.repeat(20) });
  assert.deepEqual(customerOf({ name: 'n'.repeat(41), phone: 99112233 }), { name: 'n'.repeat(40), phone: '99112233' });
});

test('what is typed is kept without the space around it and to a length, and a letter is never cut in two', () => {
  assert.deepEqual(ORDER_TEXT, { name: 40, phone: 20, notes: 200 });
  assert.equal(typed('  Тэмүүлэн  ', 40), 'Тэмүүлэн');
  assert.equal(typed('x'.repeat(50), 40), 'x'.repeat(40));
  assert.equal(typed('abc  def', 4), 'abc');
  assert.equal(typed('   abcdef', 4), 'abcd', 'the space before it is not counted');
  assert.equal(typed(null, 40), '');
  assert.equal(typed(undefined, 40), '');
  assert.equal(typed(99112233, 20), '99112233');
  // «🏌» is two units long: cut by letters it stays whole.
  assert.equal(typed('🏌🏌🏌', 2), '🏌🏌');
  assert.equal(typed('ab🏌', 3), 'ab🏌');
  assert.equal(typed('Нэг\nХоёр', 200), 'Нэг\nХоёр');
});

test('an order is asked for what V1 asks for, in V1\'s order: a name, a phone number, a table, a time', () => {
  const tables = soundTables(TABLES);
  const lines = cartLines(cartOf('Цуйван'), menu(), FRI).lines;
  const CODE = { 'Нэрээ оруулна уу': 'name', 'Утасны дугаараа оруулна уу': 'phone', 'Ширээгээ сонгоно уу': 'table', 'Цагаа оруулна уу': 'time' };
  for (const name of ['Тэмүүлэн', '', '   ']) {
    for (const phone of ['99112233', '', ' ']) {
      for (const [delivery, tableId] of [['outdoor', null], ['course', null], ['table', null], ['table', tables[0].id]]) {
        for (const [pickup, pickupTime] of [['asap', ''], ['scheduled', ''], ['scheduled', '2026-05-15T14:00']]) {
          const form = { name, phone, delivery, tableId, pickup, pickupTime, notes: '' };
          const v1 = v1Check({ name: name.trim(), phone: phone.trim(), delivery, selectedTableId: tableId, pickupSel: pickup, pickupTimeVal: pickupTime });
          assert.equal(orderProblem({ form, lines, tables, now: FRI }), v1 ? CODE[v1] : null, JSON.stringify(form));
        }
      }
    }
  }
});

test('nothing to send, a table that is none, and a time gone by stand in the way too', () => {
  const tables = soundTables(TABLES);
  const lines = cartLines(cartOf('Цуйван'), menu(), FRI).lines;
  const ask = (form, more = {}) => orderProblem({ form: { ...FORM, ...form }, lines, tables, now: FRI, ...more });
  assert.equal(ask({}), null);
  // Nothing in the cart, or nothing left of it: asked before the name.
  assert.equal(ask({ name: '' }, { lines: [] }), 'empty');
  assert.equal(ask({}, { lines: cartLines(cartOf('Хуушуур'), menu(), SAT).lines }), 'empty');
  assert.equal(ask({}, { lines: cartLines(cartOf('Хуушуур', 'Цуйван'), menu(), SAT).lines }), null);
  // A table the restaurant does not have (V1: any word will do).
  assert.equal(ask({ delivery: 'table', tableId: 'tbl_gone' }), 'table');
  assert.equal(ask({ delivery: 'table', tableId: tables[1].id }), null);
  assert.equal(ask({ delivery: 'table', tableId: tables[1].id }, { tables: [] }), 'table');
  // Another place needs no table, whatever was chosen before.
  assert.equal(ask({ delivery: 'course', tableId: 'tbl_gone' }), null);
  // A time: one of the right shape, not gone by. The minute that is now still stands.
  assert.equal(ask({ pickup: 'scheduled', pickupTime: 'soon' }), 'time');
  assert.equal(ask({ pickup: 'scheduled', pickupTime: '2026-05-15T13:29' }), 'late');
  assert.equal(ask({ pickup: 'scheduled', pickupTime: '2026-05-14T18:00' }), 'late');
  assert.equal(ask({ pickup: 'scheduled', pickupTime: '2026-05-15T13:30' }), null);
  assert.equal(ask({ pickup: 'scheduled', pickupTime: '2026-05-16T06:00' }), null);
  // «As soon as ready» asks for no time, whatever was chosen before.
  assert.equal(ask({ pickup: 'asap', pickupTime: '2026-05-14T18:00' }), null);
});

test('food is brought to a table only when the restaurant has tables on record', () => {
  assert.deepEqual(DELIVERY, ['table', 'outdoor', 'course']);
  assert.deepEqual(ORDER_DEFAULTS, { delivery: 'outdoor', pickup: 'asap' });
  assert.deepEqual(deliveryChoices(soundTables(TABLES)), ['table', 'outdoor', 'course']);
  assert.deepEqual(deliveryChoices([]), ['outdoor', 'course']);
  assert.ok(deliveryChoices([]).includes(ORDER_DEFAULTS.delivery));
});

test('an order\'s key is V1\'s: the moment it is made, and four letters', () => {
  for (const r of [0.123456789, 0.5, 0.999999, 0]) {
    assert.equal(newOrderId(1796629000000, () => r), v1CreateOrder({}, 1796629000000, () => r).id);
  }
  assert.equal(newOrderId(1796629000000, () => 0.123456789), 'o_1796629000000_4fzz');
  assert.match(newOrderId(), /^o_\d{13}_[0-9a-z]{0,4}$/);
});

test('the order is V1\'s record, field for field', () => {
  const tables = soundTables(TABLES);
  const now = at(15, 13, 30);
  const random = () => 0.42;
  const cases = [
    { names: ['Цуйван', 'Гурилтай шөл'], form: {}, gameId: null },
    { names: ['Цуйван', 'Цуйван', 'Американо'], form: { delivery: 'course', notes: '  9-р нүхэн дээр  ' }, gameId: 'g_1796600000000_ab12' },
    { names: ['Хуушуур'], form: { delivery: 'table', tableId: tables[0].id, pickup: 'scheduled', pickupTime: '2026-05-15T15:10' }, gameId: null },
    { names: ['Ус', 'Өдрийн хоол', 'Ус'], form: { name: ' Болд ', phone: ' 8811 2233 ', delivery: 'outdoor', tableId: tables[0].id, pickup: 'asap', pickupTime: '2026-05-15T15:10' }, gameId: 'g_2' },
  ];
  for (const { names, form: more, gameId } of cases) {
    const form = { ...FORM, ...more };
    const lines = cartLines(cartOf(...names), menu(), now).lines;
    assert.equal(orderProblem({ form, lines, tables, now }), null);
    const id = newOrderId(now, random);
    const ours = newOrder({ id, now, memberId: me.id, gameId, lines, form });
    const v1 = v1CreateOrder(v1Order({
      foodCart: v1CartOf(...names), menuItems: v1LoadMenu(MENU), currentUser: me, gameId,
      name: form.name.trim(), phone: form.phone.trim(), notes: form.notes.trim(), delivery: form.delivery,
      selectedTableId: form.delivery === 'table' ? form.tableId : null, pickupSel: form.pickup, pickupTimeVal: form.pickupTime, now,
    }), now, random);
    assert.deepEqual(ours, v1, names.join(', '));
  }
  // Written out once, as the kitchen's screen and its own app find it.
  const lines = cartLines(cartOf('Цуйван', 'Гурилтай шөл'), menu(), now).lines;
  assert.deepEqual(newOrder({ id: 'o_1_abcd', now, memberId: 'u_me', gameId: 'g_1', lines, form: { ...FORM, delivery: 'course', notes: 'Халуун байг' } }), {
    customerName: 'Тэмүүлэн', customerPhone: '99112233', createdBy: 'u_me', gameId: 'g_1',
    items: [
      { itemId: idOf('Цуйван'), name: 'Цуйван', price: 37900, qty: 1 },
      { itemId: idOf('Гурилтай шөл'), name: 'Гурилтай шөл', price: 29900, qty: 1 },
    ],
    total: 67800,
    deliveryLocation: 'course', tableId: null, pickupTime: 'asap', orderNotes: 'Халуун байг',
    paymentMethod: 'clubhouse', status: 'paid', paidAt: new Date(now).toISOString(), notified: false,
    id: 'o_1_abcd', createdAt: now,
  });
});

test('the kitchen is sent each dish under its Mongolian name, whatever language the member reads', () => {
  const lines = cartLines(cartOf('Гурилтай шөл'), menu(), FRI).lines;
  assert.equal(dishWords(lines[0].dish, 'en').name, 'Mongolian Noodle Soup');
  assert.equal(newOrder({ id: 'o', now: FRI, lines, form: FORM }).items[0].name, 'Гурилтай шөл');
});

test('what can no longer be had is not sent: V1 sends a dish that left the menu under its id, for nothing', () => {
  const cart = cartOf('Цуйван', 'Американо', 'Хуушуур');
  const { [idOf('Американо')]: _, ...later } = MENU;
  const lines = cartLines(cart, menuDishes(soundMenu(later)), SAT).lines;
  const ours = newOrder({ id: 'o', now: SAT, memberId: 'u_me', lines, form: FORM });
  assert.deepEqual(ours.items, [{ itemId: idOf('Цуйван'), name: 'Цуйван', price: 37900, qty: 1 }]);
  assert.equal(ours.total, 37900);
  const v1 = v1Order({ foodCart: v1CartOf('Цуйван', 'Американо', 'Хуушуур'), menuItems: v1LoadMenu(later), currentUser: me, name: 'Тэмүүлэн', phone: '99112233', delivery: 'outdoor', pickupSel: 'asap', now: SAT });
  assert.deepEqual(v1.items[1], { itemId: idOf('Американо'), name: idOf('Американо'), price: 0, qty: 1 });
  assert.equal(v1.items[2].name, 'Хуушуур', 'V1 sends what is not cooked today');
});

test('an order says only what it should: who is nobody, a game that is no key, a place that is none', () => {
  const lines = cartLines(cartOf('Цуйван'), menu(), FRI).lines;
  const order = (more, form = {}) => newOrder({ id: 'o', now: FRI, lines, form: { ...FORM, ...form }, ...more });
  assert.equal(order({}).createdBy, null);
  assert.equal(order({ memberId: '' }).createdBy, null);
  assert.equal(order({}).gameId, null);
  for (const gameId of ['', 'toString', 'x'.repeat(65), 12, {}, ['g']]) assert.equal(order({ gameId }).gameId, null, String(gameId));
  assert.equal(order({ gameId: 'g_1' }).gameId, 'g_1');
  assert.equal(order({}, { delivery: 'moon' }).deliveryLocation, 'outdoor');
  assert.equal(order({}, { delivery: 'moon', tableId: 'tbl' }).tableId, null);
  assert.equal(order({}, { pickup: 'whenever', pickupTime: '2026-05-15T15:10' }).pickupTime, 'asap');
  assert.equal(order({}, { name: 'x'.repeat(90), phone: '9'.repeat(40), notes: 'y'.repeat(900) }).customerName.length, 40);
  assert.equal(order({}, { phone: '9'.repeat(40) }).customerPhone.length, 20);
  assert.equal(order({}, { notes: 'y'.repeat(900) }).orderNotes.length, 200);
  assert.equal(order({}, { notes: null }).orderNotes, '');
});

// ---- Records that hold what they should not ----

test('a menu is read as far as it can be: what is no dish is passed over, and the rest reads as before', () => {
  const good = { id: 'ok', name: 'Цуйван', price: 37900 };
  const odd = {
    ok: good,
    no_id: { name: 'Нэргүй', price: 1000 },
    no_name: { id: 'no_name', price: 1000 },
    blank_name: { id: 'blank_name', name: '   ', price: 1000 },
    name_number: { id: 'name_number', name: 12, price: 1000 },
    name_list: { id: 'name_list', name: ['Цуйван'], price: 1000 },
    long_name: { id: 'long_name', name: 'я'.repeat(MOST_NAME + 1), price: 1000 },
    no_price: { id: 'no_price', name: 'Үнэгүй' },
    zero: { id: 'zero', name: 'Тэг', price: 0 },
    minus: { id: 'minus', name: 'Хасах', price: -5 },
    words: { id: 'words', name: 'Үг', price: 'их' },
    nan: { id: 'nan', name: 'NaN', price: NaN },
    huge: { id: 'huge', name: 'Их', price: MOST_PRICE + 1 },
    map_price: { id: 'map_price', name: 'Map', price: { amount: 5 } },
    fraction: { id: 'fraction', name: 'Бутархай', price: 22900.5 },
    fraction_written: { id: 'fraction_written', name: 'Бутархай', price: '22900.5' },
    under_one: { id: 'under_one', name: 'Нэгээс бага', price: 0.5 },
    word: 'Цуйван',
    number: 5,
    nothing: null,
    list: [good],
    toString: good,
    ['x'.repeat(65)]: good,
  };
  assert.deepEqual(soundMenu(odd).map(d => d.id), ['ok']);
  // The longest name and the highest price that are read, and one past each.
  assert.deepEqual([MOST_NAME, MOST_PRICE], [200, 99999999]);
  const edge = {
    name_most: { id: 'x', name: 'я'.repeat(200), price: 1000 },
    name_over: { id: 'x', name: 'я'.repeat(201), price: 1000 },
    price_most: { id: 'x', name: 'Үнэтэй', price: 99999999 },
    price_over: { id: 'x', name: 'Үнэтэй', price: 100000000 },
  };
  assert.deepEqual(soundMenu(edge).map(d => d.id), ['name_most', 'price_most']);
  // A price is a whole number of tögrög, as a number or written out: V1's form saves «22900.5» as it is typed, and
  // its page then shows and adds up the half.
  const whole = {
    a: { id: 'a', name: 'Нэг', price: 1 },
    b: { id: 'b', name: 'Бичсэн', price: '22900' },
    c: { id: 'c', name: 'Тэгтэй', price: '22900.0' },
    d: { id: 'd', name: 'Хагастай', price: 22900.5 },
    e: { id: 'e', name: 'Бичсэн хагас', price: ' 22900.50 ' },
    f: { id: 'f', name: 'Бага', price: 0.999 },
  };
  assert.deepEqual(soundMenu(whole).map(d => [d.id, d.price]), [['a', 1], ['b', 22900], ['c', 22900]]);
  assert.equal(v1CartTotal({ d: 3 }, v1Available(v1LoadMenu(whole))), 68701.5);
  assert.equal(cartLines([{ id: 'd', qty: 3, name: 'Хагастай' }], menuDishes(soundMenu(whole)), FRI).total, 0);
  // An entry answers for what is its own, as a record's does: nothing a database hands over has a place it was not given.
  const ghost = Object.create({ id: 'ghost', name: 'Сүнс', price: 1000 });
  assert.deepEqual(soundMenu({ ok: good, ghost }).map(d => d.id), ['ok']);
  assert.deepEqual(soundTables({ t1: { id: 't1', label: 'A1' }, t2: Object.create({ id: 't2', label: 'A2' }) }).map(t => t.id), ['t1']);

  for (const none of [null, undefined, 'menu', 12, true, [], {}, NaN, () => 1]) assert.deepEqual(soundMenu(none), [], String(none));
  // A list is read by its places.
  assert.deepEqual(soundMenu([good, null, { ...good, name: 'Хоёр' }]).map(d => [d.id, d.name]), [['0', 'Цуйван'], ['2', 'Хоёр']]);
});

test('a dish is known by the key it is kept under, and its places are read each as what it should hold', () => {
  const odd = {
    a: { id: 'something else', name: 'Цуйван', nameEn: 12, nameKr: {}, description: ['x'], descriptionEn: 'я'.repeat(MOST_TEXT + 1), category: '  Soups  ', price: '41900', sortOrder: '7', popular: 'yes', weekdayOnly: 1, available: 'false', imageUrl: 5 },
    b: { id: 'b', nameEn: 'Only English', price: 5000, category: 9, sortOrder: 'first', popular: 0, weekdayOnly: '', available: false, imageUrl: 'x'.repeat(MOST_TEXT + 1) },
    c: { id: 'c', name: 'Гурав', price: 1, category: '   ', sortOrder: Infinity, available: null },
  };
  assert.deepEqual(soundMenu(odd), [
    { id: 'a', name: 'Цуйван', nameEn: '', nameKr: '', description: '', descriptionEn: '', category: 'Soups', price: 41900, sortOrder: 7, popular: true, weekdayOnly: true, available: true, imageUrl: '' },
    { id: 'b', name: 'Only English', nameEn: 'Only English', nameKr: '', description: '', descriptionEn: '', category: NO_CATEGORY, price: 5000, sortOrder: undefined, popular: false, weekdayOnly: false, available: false, imageUrl: '' },
    { id: 'c', name: 'Гурав', nameEn: '', nameKr: '', description: '', descriptionEn: '', category: NO_CATEGORY, price: 1, sortOrder: undefined, popular: false, weekdayOnly: false, available: true, imageUrl: '' },
  ]);
  // Two records that name the same id are two dishes, each with its own count.
  const twins = { x1: { id: 'twin', name: 'Нэг', price: 1000 }, x2: { id: 'twin', name: 'Хоёр', price: 2000 } };
  const [one, two] = menuDishes(soundMenu(twins));
  const cart = cartAdd(cartAdd([], two), two);
  assert.deepEqual([cartQty(cart, one.id), cartQty(cart, two.id)], [0, 2]);
  assert.equal(cartLines(cart, [one, two], FRI).total, 4000);
});

test('a menu is read to a length, and the record handed over is not changed', () => {
  const big = Object.fromEntries(Array.from({ length: MOST_DISHES + 50 }, (_, i) => [`m${String(i).padStart(5, '0')}`, { id: `m${i}`, name: `Хоол ${i}`, price: 1000 + i, sortOrder: i }]));
  const read = soundMenu(big);
  assert.equal(read.length, MOST_DISHES);
  assert.equal(read[0].id, 'm00000');
  assert.equal(read.at(-1).id, `m${String(MOST_DISHES - 1).padStart(5, '0')}`);
  const frozen = deepFreeze(JSON.parse(JSON.stringify(MENU)));
  const dishes = menuDishes(deepFreeze(soundMenu(frozen)));
  menuCategories(dishes); menuList(dishes, { search: 'шөл' }); cartLines(cartAdd([], dishes[0]), dishes, FRI);
  assert.deepEqual(frozen, MENU);
});

test('the tables: V1\'s, in V1\'s order, each under its key; one with nothing to show is not one to choose', () => {
  const tables = soundTables(TABLES);
  assert.deepEqual(tables.map(t => t.id), v1LoadTables(TABLES).map(t => t.id));
  assert.deepEqual(tables, [
    { id: 'tbl_1796600000001_bbbb', label: 'A1', sortOrder: 1796600000001 },
    { id: 'tbl_1796600000002_aaaa', label: 'A2', sortOrder: 1796600000002 },
    { id: 'tbl_1796600000003_cccc', label: 'Цонхны дэргэд', sortOrder: 1796600000003 },
  ]);
  const odd = {
    t1: { id: 't1', label: 7, sortOrder: 2 },
    t2: { id: 'inside', label: '  Гадна 2 ', sortOrder: '1' },
    t3: { id: 't3' },
    t4: { id: 't4', label: '   ' },
    t5: { label: 'No id' },
    t6: { id: 't6', label: 'я'.repeat(MOST_NAME + 1) },
    t7: 'A7',
    t8: { id: 't8', label: { mn: 'A8' } },
    constructor: { id: 'c', label: 'C' },
  };
  assert.deepEqual(soundTables(odd), [{ id: 't2', label: 'Гадна 2', sortOrder: 1 }, { id: 't1', label: '7', sortOrder: 2 }]);
  for (const none of [null, undefined, 'tables', 3, [], {}]) assert.deepEqual(soundTables(none), []);
  const many = Object.fromEntries(Array.from({ length: MOST_TABLES + 10 }, (_, i) => [`t${String(i).padStart(4, '0')}`, { id: 't', label: `T${i}`, sortOrder: i }]));
  assert.equal(soundTables(many).length, MOST_TABLES);
});
