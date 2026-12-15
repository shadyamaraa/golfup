// packages/core/src/member-orders.js — a member's food orders, apart from any
// screen. V1's pages (src/app.js: renderMyOrders, orderStatusChip,
// renderOrderDetail; src/store.js: onOrdersChanged, onOrderChanged) still
// carry these rules inline; the V2 app runs them from here. So this file
// keeps V1's own lines as they stood on 2026-12-09 — whose an order is and
// the order they come in, the word for where one stands, the four steps and
// which are reached, where the food is brought and when, what a line and an
// order come to, and how the kitchen's screen reads a time — and holds the
// shared rules to them. The first test reads V1's two files and fails when
// one of those lines is no longer there: whoever changed it carries the
// change into the shared file, and into the lines kept here.
//
// Nothing here touches a database.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MOST_PRICE, newOrder, pickupStamp } from '../packages/core/src/food-order.js';
import {
  CLOCK_SLACK_MS, MOST_LINES, MOST_OF_A_LINE, MOST_TOTAL, ON_WAY_BACK_MS, ON_WAY_MS, ORDER_READS, ORDER_STATUS, TRACK_STEPS,
  isOnWay, keyMoment, memberOrder, memberOrders, orderKeyFrom, orderPieces, orderStage, orderTrack, pickupMoment, readReach,
  soundOrder, splitOrders, widerRead,
} from '../packages/core/src/member-orders.js';

// ---- V1's own lines, as src/store.js and src/app.js had them on 2026-12-09 ----

/** store.onOrdersChanged: what it makes of orders/. */
function v1Orders(val) {
  const orders = Object.entries(val).map(([id, val]) => ({ id, ...val }));
  orders.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return orders;
}

/** renderMyOrders: the member's own, and a row's line of dishes. */
const v1Mine = (orders, currentUser) => (orders || [])
  .filter(o => o.createdBy && o.createdBy === currentUser?.id)
  .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
const v1Items = (o) => (o.items || []).map(i => `${i.name} ×${i.qty}`).join(', ');

/** orderStatusChip: the word for where an order stands (the key of it). */
function v1Chip(status) {
  if (status === 'completed') return 'orderStatusCompleted';
  if (status === 'paid') return 'orderStatusPaid';
  return 'orderStatusPending';
}

/** renderOrderDetail: where the food is brought, when, and the four steps. */
function v1Detail(order) {
  const deliveryLabel = order.deliveryLocation === 'table' ? 'deliveryTable'
    : order.deliveryLocation === 'course' ? 'deliveryCourse'
    : 'deliveryOutdoor';
  const pickupLabel = order.pickupTime === 'asap' ? 'pickupAsap' : order.pickupTime;
  const done = order.status === 'completed';
  const paid = order.status === 'paid' || done;
  const steps = ['trackOrdered', 'orderStatusPaid', 'trackPreparing', 'trackReady'];
  const reachedIdx = done ? 3 : (paid ? 1 : 0);
  const currentIdx = done ? -1 : (paid ? 2 : 1);
  return {
    deliveryLabel,
    pickupLabel,
    steps: steps.map((label, i) => {
      const isReached = i <= reachedIdx;
      const isCurrent = i === currentIdx;
      return { label, isReached, isCurrent, line: i < steps.length - 1 ? i < reachedIdx : false };
    }),
    lines: (order.items || []).map(i => ({ words: `${i.name} × ${i.qty}`, sum: i.price * i.qty })),
    total: order.total || 0,
  };
}

/** renderKitchenDisplay: whether the kitchen cooks an order now, or holds it for its time. */
const v1ScheduledDue = (o, now) => {
  if (o.pickupTime === 'asap' || !o.pickupTime) return true;
  const due = new Date(o.pickupTime).getTime();
  return isNaN(due) ? true : due <= now;
};

// ---- Orders ----

// The phone's own clock, whatever zone the test runs in: 15 May 2026 is a Friday.
const at = (day, h = 13, m = 30) => new Date(2026, 4, day, h, m).getTime();
const NOW = at(15);
const HOUR = 60 * 60 * 1000;
const ME = 'u_1778000000000_me01';
const GANZO = 'u_1778000000000_gz02';

const ITEMS = [
  { itemId: 'm_1796629000002_seed', name: 'Цуйван', price: 37900, qty: 1 },
  { itemId: 'm_1796629000001_seed', name: 'Гурилтай шөл', price: 29900, qty: 1 },
];
/** An order as V1's checkout and its store save one (and the app's, field for field). */
const order = (ms, tail, more = {}) => {
  const id = `o_${ms}_${tail}`;
  return [id, {
    customerName: 'Тэмүүлэн', customerPhone: '99112233', createdBy: ME, gameId: null, items: ITEMS, total: 67800,
    deliveryLocation: 'outdoor', tableId: null, pickupTime: 'asap', orderNotes: '', paymentMethod: 'clubhouse',
    status: 'paid', paidAt: new Date(ms).toISOString(), notified: false, id, createdAt: ms,
    ...more,
  }];
};
const ORDERS = Object.fromEntries([
  order(at(9, 13, 10), 'aaaa', { status: 'completed', notified: true, total: 58800, items: [{ itemId: 'm_0', name: 'Будаатай хуурга', price: 22900, qty: 2 }, { itemId: 'm_c', name: 'Кока-кола 300мл', price: 6500, qty: 2 }] }),
  order(at(14, 18, 5), 'bbbb', { status: 'completed', deliveryLocation: 'table', tableId: 'tbl_1796600000001_bbbb', orderNotes: 'Халуун ногоогүй' }),
  order(at(15, 12, 40), 'cccc'),
  order(at(15, 12, 55), 'dddd', { createdBy: GANZO, customerName: 'Ганзориг', customerPhone: '88001122' }),
  order(at(15, 13, 5), 'eeee', { status: 'pending', paymentMethod: 'qpay', paidAt: null, deliveryLocation: 'course', pickupTime: '2026-05-15T15:10' }),
  // The kiosk's order is nobody's.
  order(at(15, 13, 20), 'ffff', { createdBy: null }),
]);
const idOf = (tail) => Object.keys(ORDERS).find(key => key.endsWith(tail));

const deepFreeze = (v) => {
  if (v && typeof v === 'object') { Object.values(v).forEach(deepFreeze); Object.freeze(v); }
  return v;
};
deepFreeze(ORDERS);

const ids = (list) => list.map(o => o.id);
const mine = (raw = ORDERS, who = ME) => memberOrders(raw, who);
/** One order of mine, read: the record's fields over a sound one's. */
const read = (more = {}, key = 'o_1778800000000_zzzz') => soundOrder(key, { ...ORDERS[idOf('cccc')], ...more });

// ---- V1's lines are still V1's ----

test('V1 still has the lines kept here', () => {
  const flat = (s) => s.replace(/\s+/g, ' ');
  const app = flat(readFileSync(new URL('../src/app.js', import.meta.url), 'utf8'));
  const store = flat(readFileSync(new URL('../src/store.js', import.meta.url), 'utf8'));
  const inApp = [
    '.filter(o => o.createdBy && o.createdBy === currentUser?.id) .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));',
    "const ts = o.createdAt ? new Date(o.createdAt).toLocaleString('mn-MN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';",
    "const items = (o.items || []).map(i => `${esc(i.name)} ×${i.qty}`).join(', ');",
    '<a href="#/orders/${o.id}" class="list-row"',
    '${(o.total || 0).toLocaleString()}₮',
    '<p>${t(\'noOrdersYet\')}</p><a href="#/menu" class="btn btn-primary"',
    "if (status === 'completed') return `<span class=\"order-chip done\">${icon('confirm', { size: 13 })} ${t('orderStatusCompleted')}</span>`;",
    "if (status === 'paid') return `<span class=\"order-chip paid\">${icon('order', { size: 13 })} ${t('orderStatusPaid')}</span>`;",
    "return `<span class=\"order-chip pending\">${icon('time', { size: 13 })} ${t('orderStatusPending')}</span>`;",
    '<p>Захиалга олдсонгүй.</p>',
    "const deliveryLabel = order.deliveryLocation === 'table' ? t('deliveryTable') : order.deliveryLocation === 'course' ? t('deliveryCourse') : t('deliveryOutdoor');",
    "const pickupLabel = order.pickupTime === 'asap' ? t('pickupAsap') : order.pickupTime;",
    "const done = order.status === 'completed';",
    "const paid = order.status === 'paid' || done;",
    "const steps = [t('trackOrdered'), t('orderStatusPaid'), t('trackPreparing'), t('trackReady')];",
    'const reachedIdx = done ? 3 : (paid ? 1 : 0);',
    'const currentIdx = done ? -1 : (paid ? 2 : 1);',
    'const isReached = i <= reachedIdx;',
    'const isCurrent = i === currentIdx;',
    "? `<div class=\"order-status-line ${i < reachedIdx ? 'reached' : ''}\"></div>` : '';",
    '<span>${esc(i.name)} × ${i.qty}</span><span>${(i.price * i.qty).toLocaleString()}₮</span>',
    "<span>${t('orderTotal')}</span><span>${(order.total || 0).toLocaleString()}₮</span>",
    // What the kitchen's screen reads of an order, and the one thing it writes to it.
    "if (o.pickupTime === 'asap' || !o.pickupTime) return true;",
    'const due = new Date(o.pickupTime).getTime(); return isNaN(due) ? true : due <= Date.now();',
    "const isActive = (o) => o.status === 'paid' && scheduledDue(o);",
    "const isScheduled = (o) => o.status === 'paid' && !scheduledDue(o);",
    "await store.updateOrderStatus(btn.dataset.id, 'completed');",
  ];
  const inStore = [
    'const orders = Object.entries(snap.val()).map(([id, val]) => ({ id, ...val })); orders.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));',
    'return onValue(r, (snap) => cb(snap.exists() ? { id, ...snap.val() } : null));',
    "await update(ref(db, 'orders/' + id), { status });",
    "const id = 'o_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);",
  ];
  for (const line of inApp) assert.ok(app.includes(flat(line)), `src/app.js no longer has: ${line}`);
  for (const line of inStore) assert.ok(store.includes(flat(line)), `src/store.js no longer has: ${line}`);
});

// ---- An order's key ----

test('an order\'s key is its time: a read by key starts at the first key of a moment', () => {
  assert.equal(orderKeyFrom(1796629000000), 'o_1796629000000');
  // V1's store: 'o_' + Date.now() + '_' + four letters.
  const from = orderKeyFrom(1796629000000);
  assert.ok('o_1796629000000_ab12' >= from, 'made that very millisecond');
  assert.ok('o_1796629000001_0000' >= from, 'made later');
  assert.ok('o_1796628999999_zzzz' < from, 'made a millisecond earlier');
  assert.equal(orderKeyFrom(1796629000000.7), 'o_1796629000000');
  assert.equal(orderKeyFrom(-5), 'o_0');
});

test('a key says when its order was made; one that is not V1\'s says nothing', () => {
  assert.equal(keyMoment('o_1796629000000_ab12'), 1796629000000);
  assert.equal(keyMoment('o_1796629000000'), 1796629000000);
  for (const key of ['', 'o_', 'o__ab12', 'x_1796629000000_ab12', 'o_17966290000x0_ab12', 'O_1796629000000_ab12', ' o_1796629000000_ab12',
    'o_1796629000000ab12', 'o_-1796629000000_ab12', 'o_1.5_ab12', 'o_5_ab12', 'o_99999999999999999_ab12', 'toString', null, undefined, 1796629000000, {}, []]) {
    assert.equal(keyMoment(key), null, String(key));
  }
  // What is no word is no key, whatever it would read as.
  assert.equal(keyMoment(['o_1796629000000_ab12']), null);
  assert.equal(keyMoment({ toString: () => 'o_1796629000000_ab12' }), null);
  // No order was made before 2020, and none after the last moment a calendar has.
  assert.equal(keyMoment('o_1577836800000_ab12'), Date.UTC(2020, 0, 1));
  assert.equal(keyMoment('o_1577836799999_ab12'), null);
  assert.equal(keyMoment('o_8640000000000000_ab12'), 8.64e15);
  assert.equal(keyMoment('o_8640000000000001_ab12'), null);
  assert.equal(keyMoment('o_9999999999999999_ab12'), null);
  // The key the app and V1 make for a moment says that moment.
  assert.equal(keyMoment(`${orderKeyFrom(NOW)}_ab12`), NOW);
});

// ---- The member's own, and their order ----

test('the member\'s orders: V1\'s — their own, the newest first', () => {
  const v1 = v1Mine(v1Orders(ORDERS), { id: ME });
  assert.deepEqual(ids(mine()), ids(v1));
  assert.deepEqual(ids(mine()), [idOf('eeee'), idOf('cccc'), idOf('bbbb'), idOf('aaaa')]);
  assert.deepEqual(ids(mine(ORDERS, GANZO)), ids(v1Mine(v1Orders(ORDERS), { id: GANZO })));
  assert.deepEqual(ids(mine(ORDERS, GANZO)), [idOf('dddd')]);
});

test('nobody\'s orders: an order that names nobody, a member who is none, nothing read', () => {
  assert.deepEqual(mine(ORDERS, 'u_nobody'), []);
  for (const who of ['', null, undefined, 0, {}, 'toString', 'constructor', 'x'.repeat(65)]) assert.deepEqual(memberOrders(ORDERS, who), [], String(who));
  for (const raw of [null, undefined, '', 'orders', 0, 7, true, [], {}]) assert.deepEqual(memberOrders(raw, ME), [], String(raw));
  // V1 too: an order of nobody's is nobody's, whoever asks.
  assert.deepEqual(v1Mine(v1Orders(ORDERS), { id: null }), []);
  assert.deepEqual(v1Mine(v1Orders(ORDERS), null), []);
});

test('two made the same moment: the later key first, whichever way they are handed over', () => {
  const [a, b] = [order(at(15, 12, 0), 'aaaa'), order(at(15, 12, 0), 'bbbb')];
  assert.deepEqual(ids(mine(Object.fromEntries([a, b]))), [b[0], a[0]]);
  assert.deepEqual(ids(mine(Object.fromEntries([b, a]))), [b[0], a[0]]);
});

test('an order that says no moment comes after all that do (V1), the later key first', () => {
  const tails = (list) => ids(list).map(id => id.slice(-4));
  const raw = Object.fromEntries([
    order(at(15, 12, 0), 'aaaa', { createdAt: undefined }),
    order(at(15, 12, 1), 'bbbb', { createdAt: undefined }),
    order(at(9, 8, 0), 'cccc'),
  ]);
  assert.deepEqual(tails(mine(raw)), ['cccc', 'bbbb', 'aaaa']);
  assert.deepEqual(tails(v1Mine(v1Orders(raw), { id: ME })), ['cccc', 'aaaa', 'bbbb']);
  // What is written there and is no moment is none as well.
  const odd = Object.fromEntries([order(at(15, 12, 0), 'aaaa', { createdAt: 'yesterday' }), order(at(9, 8, 0), 'cccc')]);
  assert.deepEqual(tails(mine(odd)), ['cccc', 'aaaa']);
});

test('an order is known by the key it is kept under (V1: by the id written in the record)', () => {
  const [key, record] = order(at(15, 12, 0), 'aaaa', { id: 'o_somebody_elses' });
  assert.equal(mine({ [key]: record })[0].id, key);
  assert.equal(v1Orders({ [key]: record })[0].id, 'o_somebody_elses');
  // A key every object answers to, or one too long to be a key, keeps no order.
  for (const bad of ['toString', 'constructor', 'hasOwnProperty', 'x'.repeat(65)]) assert.deepEqual(mine({ [bad]: record }), [], bad);
  assert.equal(soundOrder('', record), null);
});

test('one order by its key: the member\'s own; anybody else\'s, nobody\'s and none are not found', () => {
  const own = ORDERS[idOf('cccc')];
  assert.deepEqual(memberOrder(idOf('cccc'), own, ME), soundOrder(idOf('cccc'), own));
  assert.equal(memberOrder(idOf('dddd'), ORDERS[idOf('dddd')], ME), null, 'another member\'s');
  assert.equal(memberOrder(idOf('ffff'), ORDERS[idOf('ffff')], ME), null, 'the kiosk\'s');
  for (const raw of [null, undefined, '', 'order', 0, true, [], [own]]) assert.equal(memberOrder(idOf('cccc'), raw, ME), null, String(raw));
  for (const who of ['', null, undefined, 'toString']) assert.equal(memberOrder(idOf('cccc'), own, who), null, String(who));
  assert.equal(memberOrder('toString', own, ME), null);
});

// ---- An order, read ----

test('an order as V1 and the app save one reads field for field', () => {
  assert.deepEqual(soundOrder(idOf('cccc'), ORDERS[idOf('cccc')]), {
    id: idOf('cccc'), createdBy: ME, status: 'paid', createdAt: at(15, 12, 40), total: 67800,
    lines: [
      { name: 'Цуйван', qty: 1, price: 37900, sum: 37900 },
      { name: 'Гурилтай шөл', qty: 1, price: 29900, sum: 29900 },
    ],
    name: 'Тэмүүлэн', phone: '99112233', notes: '', place: 'outdoor', tableId: null, pickup: 'asap', payment: 'clubhouse',
  });
  const table = soundOrder(idOf('bbbb'), ORDERS[idOf('bbbb')]);
  assert.deepEqual([table.place, table.tableId, table.notes, table.status], ['table', 'tbl_1796600000001_bbbb', 'Халуун ногоогүй', 'completed']);
  const course = soundOrder(idOf('eeee'), ORDERS[idOf('eeee')]);
  assert.deepEqual([course.place, course.tableId, course.pickup, course.status, course.payment], ['course', null, '2026-05-15T15:10', 'pending', 'qpay']);
});

test('the order the app\'s checkout makes is read back as it was made', () => {
  const made = newOrder({
    id: 'o_1778823600000_ab12', now: NOW, memberId: ME, gameId: null,
    lines: [
      { id: 'm_2', qty: 2, name: 'Цуйван', price: 37900, sum: 75800, out: null },
      { id: 'm_9', qty: 1, name: 'Грек салат', price: 0, sum: 0, out: 'menu' },
    ],
    form: { name: ' Тэмүүлэн ', phone: '99112233', delivery: 'table', tableId: 'tbl_1796600000001_bbbb', pickup: 'scheduled', pickupTime: '2026-05-16T07:30', notes: 'Халуун ногоогүй' },
  });
  assert.deepEqual(soundOrder(made.id, made), {
    id: 'o_1778823600000_ab12', createdBy: ME, status: 'paid', createdAt: NOW, total: 75800,
    lines: [{ name: 'Цуйван', qty: 2, price: 37900, sum: 75800 }],
    name: 'Тэмүүлэн', phone: '99112233', notes: 'Халуун ногоогүй', place: 'table', tableId: 'tbl_1796600000001_bbbb',
    pickup: '2026-05-16T07:30', payment: 'clubhouse',
  });
});

test('what is no order of anybody\'s is none', () => {
  for (const raw of [null, undefined, '', 'order', 0, 7, true, [], [1, 2], () => {}]) assert.equal(soundOrder('o_1', raw), null, String(raw));
  // A list is no record, whatever is hung on it.
  assert.equal(soundOrder('o_1', Object.assign([], ORDERS[idOf('cccc')])), null);
  assert.equal(soundOrder('o_1', Object.assign(() => {}, ORDERS[idOf('cccc')])), null);
  for (const createdBy of [undefined, null, '', 0, 7, true, {}, [], ['u_1'], 'toString', 'x'.repeat(65)]) {
    assert.equal(read({ createdBy }), null, String(createdBy));
  }
});

test('a line is V1\'s: the name, how many, and what it comes to', () => {
  for (const tail of ['aaaa', 'bbbb', 'cccc', 'eeee']) {
    const raw = ORDERS[idOf(tail)];
    const mine = soundOrder(idOf(tail), raw);
    const v1 = v1Detail(raw);
    assert.deepEqual(mine.lines.map(l => `${l.name} × ${l.qty}`), v1.lines.map(l => l.words), tail);
    assert.deepEqual(mine.lines.map(l => l.sum), v1.lines.map(l => l.sum), tail);
    assert.equal(mine.total, v1.total, tail);
    // The list's one line of dishes.
    assert.equal(mine.lines.map(l => `${l.name} ×${l.qty}`).join(', '), v1Items(raw), tail);
  }
  assert.equal(orderPieces(soundOrder(idOf('aaaa'), ORDERS[idOf('aaaa')])), 4);
  assert.equal(orderPieces(soundOrder(idOf('cccc'), ORDERS[idOf('cccc')])), 2);
});

test('the lines are read as far as they can be: a list or a map, and only what is a record', () => {
  // The database hands a list back as a map once a place in it was emptied.
  assert.deepEqual(read({ items: { 0: ITEMS[0], 2: ITEMS[1] } }).lines.map(l => l.name), ['Цуйван', 'Гурилтай шөл']);
  assert.deepEqual(read({ items: [ITEMS[0], null, undefined, 7, 'soup', [ITEMS[1]], ITEMS[1]] }).lines.map(l => l.name), ['Цуйван', 'Гурилтай шөл']);
  for (const items of [undefined, null, '', 'Цуйван', 7, true, [], {}]) assert.deepEqual(read({ items }).lines, [], String(items));
  // A line with no name is still a line: the order is as long as it was made.
  assert.deepEqual(read({ items: [{ price: 5000, qty: 2 }, {}] }).lines, [
    { name: '', qty: 2, price: 5000, sum: 10000 },
    { name: '', qty: 1, price: null, sum: null },
  ]);
  for (const name of [undefined, null, '', '   ', {}, [], true]) assert.equal(read({ items: [{ name }] }).lines[0].name, '', String(name));
  assert.equal(read({ items: [{ name: '  Цуйван  ' }] }).lines[0].name, 'Цуйван');
  assert.equal(read({ items: [{ name: 7 }] }).lines[0].name, '7');
  // A dish's name is no longer than a name is.
  assert.equal(read({ items: [{ name: 'Б'.repeat(5000) }] }).lines[0].name, 'Б'.repeat(200));
});

test('a count that is none reads as one, and a price that is none comes to no sum', () => {
  const qty = (v) => read({ items: [{ name: 'Цуйван', price: 100, qty: v }] }).lines[0].qty;
  assert.deepEqual([1, 2, 99, '3', ' 4 ', 2.9, MOST_OF_A_LINE].map(qty), [1, 2, 99, 3, 4, 2, MOST_OF_A_LINE]);
  for (const v of [undefined, null, '', 'x', 0, -2, 0.5, NaN, {}, [], true, '1e3']) assert.equal(qty(v), 1, String(v));
  for (const v of [MOST_OF_A_LINE + 1, 1e12, Infinity, '9'.repeat(400)]) assert.equal(qty(v), MOST_OF_A_LINE, String(v));
  assert.equal(MOST_OF_A_LINE, 9999);
  assert.deepEqual([qty(9999), qty(10000)], [9999, 9999]);
  const line = (v) => read({ items: [{ name: 'Цуйван', price: v, qty: 2 }] }).lines[0];
  assert.deepEqual([line(37900).price, line(37900).sum], [37900, 75800]);
  assert.deepEqual([line('37900').price, line(0).sum, line(0.5).sum], [37900, 0, 1]);
  assert.ok(Object.is(line(-0).price, 0) && Object.is(line(-0).sum, 0), 'nought is nought');
  for (const v of [undefined, null, '', 'x', -1, NaN, Infinity, 1e9, {}, [], true]) assert.deepEqual([line(v).price, line(v).sum], [null, null], String(v));
  // The dearest a dish is on the menu is a price still; a tögrög more is none.
  assert.deepEqual([line(MOST_PRICE).price, line(MOST_PRICE).sum, line(MOST_PRICE + 1).price], [99999999, 199999998, null]);
});

test('an order has two hundred lines at most, the first of them', () => {
  const many = Array.from({ length: MOST_LINES + 50 }, (_, i) => ({ name: `Хоол ${i}`, price: 1000, qty: 1 }));
  const lines = read({ items: many }).lines;
  assert.equal(MOST_LINES, 200);
  assert.equal(lines.length, MOST_LINES);
  assert.equal(lines[MOST_LINES - 1].name, `Хоол ${MOST_LINES - 1}`);
  // What is no line does not count toward them.
  assert.equal(read({ items: [...Array(500).fill(null), ...many] }).lines.length, MOST_LINES);
});

test('a total is shown as it was saved; one that is no amount is not shown as nought', () => {
  assert.deepEqual([67800, '67800', 0, 0.5, MOST_TOTAL].map(total => read({ total }).total), [67800, 67800, 0, 0.5, MOST_TOTAL]);
  assert.ok(Object.is(read({ total: -0 }).total, 0));
  assert.deepEqual([read({ total: 999999999999 }).total, read({ total: 1000000000000 }).total, MOST_TOTAL], [999999999999, null, 999999999999]);
  for (const total of [undefined, null, '', 'x', -5, NaN, Infinity, MOST_TOTAL + 1, {}, [], true]) assert.equal(read({ total }).total, null, String(total));
});

test('who an order is for and what they asked are words, cut to a length', () => {
  const o = read({ customerName: '  Тэмүүлэн  ', customerPhone: 99112233, orderNotes: ' Халуун ногоогүй\n' });
  assert.deepEqual([o.name, o.phone, o.notes], ['Тэмүүлэн', '99112233', 'Халуун ногоогүй']);
  for (const v of [undefined, null, {}, [], true, NaN, Infinity, () => 'x']) {
    const none = read({ customerName: v, customerPhone: v, orderNotes: v });
    assert.deepEqual([none.name, none.phone, none.notes], ['', '', ''], String(v));
  }
  const long = read({ customerName: 'Б'.repeat(5000), customerPhone: '9'.repeat(5000), orderNotes: 'т'.repeat(50000) });
  assert.deepEqual([long.name.length, long.phone.length, long.notes.length], [200, 200, 2000]);
  // Spaces in front take no room from the name, and none is left where it was cut.
  assert.equal(read({ customerName: `${' '.repeat(50)}${'a'.repeat(250)}` }).name, 'a'.repeat(200));
  assert.equal(read({ customerName: `${'a'.repeat(199)} ${'b'.repeat(50)}` }).name, 'a'.repeat(199));
  // A letter written in two halves is never cut in two.
  assert.equal(read({ customerName: '🏌️'.repeat(300) }).name.isWellFormed(), true);
  assert.equal(read({ customerName: `${'a'.repeat(199)}😀` }).name, `${'a'.repeat(199)}😀`);
  assert.equal(read({ customerName: `${'a'.repeat(200)}😀` }).name, 'a'.repeat(200));
});

test('when an order was made: a moment, as a number or written out; anything else is none', () => {
  assert.deepEqual([NOW, String(NOW), 1, NOW + 0.5].map(createdAt => read({ createdAt }).createdAt), [NOW, NOW, 1, NOW + 0.5]);
  for (const createdAt of [undefined, null, '', 'yesterday', 0, -NOW, NaN, Infinity, 8.64e15 + 1, {}, [], true, '2026-05-15']) {
    assert.equal(read({ createdAt }).createdAt, null, String(createdAt));
  }
});

// ---- Where an order stands ----

test('where an order stands is worded as V1 words it: what is neither paid nor done is waiting', () => {
  const key = { pending: 'orderStatusPending', paid: 'orderStatusPaid', completed: 'orderStatusCompleted' };
  for (const status of ['pending', 'paid', 'completed', 'cancelled', 'PAID', ' paid', '', undefined, null, 0, 1, true, {}, []]) {
    assert.equal(key[orderStage(read({ status }))], v1Chip(status), String(status));
  }
  assert.deepEqual(ORDER_STATUS, ['pending', 'paid', 'completed']);
  // What the status is, where it is one of V1's three, and nothing where it is not.
  assert.deepEqual(['pending', 'paid', 'completed', 'cancelled', undefined].map(status => read({ status }).status), ['pending', 'paid', 'completed', null, null]);
});

test('the four steps are V1\'s, and so is which of them are reached', () => {
  assert.deepEqual(TRACK_STEPS, ['ordered', 'paid', 'preparing', 'ready']);
  for (const status of ['pending', 'paid', 'completed', 'cancelled', undefined, null, '', 7]) {
    const v1 = v1Detail({ status }).steps;
    const mine = orderTrack(read({ status }));
    assert.deepEqual(mine.map(s => s.state === 'reached'), v1.map(s => s.isReached), String(status));
    assert.deepEqual(mine.map(s => s.state === 'current'), v1.map(s => s.isCurrent), String(status));
    assert.deepEqual(mine.map(s => s.line), v1.map(s => s.line), String(status));
    assert.deepEqual(mine.map(s => s.step), TRACK_STEPS);
  }
  const states = (status) => orderTrack(read({ status })).map(s => s.state);
  assert.deepEqual(states('pending'), ['reached', 'current', 'ahead', 'ahead']);
  assert.deepEqual(states('paid'), ['reached', 'reached', 'current', 'ahead']);
  assert.deepEqual(states('completed'), ['reached', 'reached', 'reached', 'reached']);
  assert.deepEqual(orderTrack(read({ status: 'paid' })).map(s => s.line), [true, false, false, false]);
  assert.deepEqual(orderTrack(read({ status: 'completed' })).map(s => s.line), [true, true, true, false]);
});

test('where the food is brought is V1\'s: what names neither a table nor the course is the terrace', () => {
  const key = { table: 'deliveryTable', outdoor: 'deliveryOutdoor', course: 'deliveryCourse' };
  for (const deliveryLocation of ['table', 'outdoor', 'course', 'TABLE', 'room', '', undefined, null, 0, {}, []]) {
    assert.equal(key[read({ deliveryLocation }).place], v1Detail({ deliveryLocation }).deliveryLabel, String(deliveryLocation));
  }
});

test('a table is named only where the food goes to one, and by a key', () => {
  assert.equal(read({ deliveryLocation: 'table', tableId: 'tbl_1' }).tableId, 'tbl_1');
  assert.equal(read({ deliveryLocation: 'outdoor', tableId: 'tbl_1' }).tableId, null);
  assert.equal(read({ deliveryLocation: 'course', tableId: 'tbl_1' }).tableId, null);
  for (const tableId of [undefined, null, '', 5, {}, [], 'toString', 'x'.repeat(65)]) {
    assert.equal(read({ deliveryLocation: 'table', tableId }).tableId, null, String(tableId));
  }
});

test('a time the food was asked for: at once as the kitchen reads it, a kept time where it is one', () => {
  // What the kitchen's screen cooks at once, the member is told is made as soon as it is ready.
  for (const pickupTime of ['asap', undefined, null, '', 0, false, NaN]) {
    assert.equal(read({ pickupTime }).pickup, 'asap', String(pickupTime));
    assert.equal(v1ScheduledDue({ pickupTime }, NOW), true, String(pickupTime));
  }
  assert.equal(v1Detail({ pickupTime: 'asap' }).pickupLabel, 'pickupAsap');
  // A kept time is the moment the kitchen holds the order for, on the same clock.
  for (const stamp of ['2026-05-15T15:10', '2026-05-16T07:30', '2026-12-31T23:50', '2027-01-01T06:00', '2028-02-29T12:00']) {
    assert.equal(read({ pickupTime: stamp }).pickup, stamp);
    assert.equal(pickupMoment(stamp), new Date(stamp).getTime(), stamp);
    assert.equal(pickupStamp(pickupMoment(stamp)), stamp);
    assert.equal(v1ScheduledDue({ pickupTime: stamp }, pickupMoment(stamp) - 1), false, stamp);
    assert.equal(v1ScheduledDue({ pickupTime: stamp }, pickupMoment(stamp)), true, stamp);
  }
});

test('what is written for a time and is none says nothing (V1 shows it as it stands)', () => {
  for (const pickupTime of ['soon', '15:10', '2026-05-15', '2026-05-15 15:10', '2026-05-15T15:10:00', '2026-5-15T15:10', '2026-13-01T10:00',
    '2026-02-30T10:00', '2027-02-29T10:00', '2026-05-15T24:00', '2026-05-15T15:60', '0000-00-00T00:00', '0026-05-15T15:10', '999-05-15T15:10', '20261-05-15T15:10', 7, true, {}, []]) {
    assert.equal(read({ pickupTime }).pickup, null, String(pickupTime));
    assert.equal(pickupMoment(pickupTime), null, String(pickupTime));
  }
  assert.equal(v1Detail({ pickupTime: 'soon' }).pickupLabel, 'soon');
});

test('how an order is paid for is said only where it is one of the two ways', () => {
  assert.deepEqual(['clubhouse', 'qpay', 'cash', '', undefined, null, 7].map(paymentMethod => read({ paymentMethod }).payment), ['clubhouse', 'qpay', null, null, null, null, null]);
});

// ---- On its way ----

const made = (ms, more = {}) => soundOrder(...order(ms, 'aaaa', more));

test('on its way: with the kitchen, or waiting to be paid for', () => {
  assert.equal(isOnWay(made(at(15, 12, 40)), NOW), true);
  assert.equal(isOnWay(made(at(15, 12, 40), { status: 'pending' }), NOW), true);
  for (const status of ['completed', 'cancelled', 'PAID', '', undefined, null, 7]) {
    assert.equal(isOnWay(made(at(15, 12, 40), { status }), NOW), false, String(status));
  }
});

test('an order left open longer than half a day was forgotten, not cooking', () => {
  assert.equal(ON_WAY_MS, 12 * HOUR);
  assert.equal(isOnWay(made(NOW - ON_WAY_MS), NOW), true);
  assert.equal(isOnWay(made(NOW - ON_WAY_MS - 1), NOW), false);
  assert.equal(isOnWay(made(NOW, { createdAt: undefined }), NOW), false, 'no moment at all');
  assert.equal(isOnWay(made(NOW, { createdAt: undefined, pickupTime: '2026-05-15T15:10' }), NOW), false, 'no moment, whatever time was asked for');
});

test('another device\'s clock may run a little ahead, not far ahead', () => {
  assert.equal(CLOCK_SLACK_MS, 5 * 60 * 1000);
  assert.equal(isOnWay(made(NOW + CLOCK_SLACK_MS), NOW), true);
  assert.equal(isOnWay(made(NOW + CLOCK_SLACK_MS + 1), NOW), false);
});

test('an order asked for a later time is on its way until half a day after that time', () => {
  // Made on Thursday evening for Friday 09:00: still to come on Friday morning, and at noon.
  const evening = made(at(14, 18, 0), { pickupTime: '2026-05-15T09:00' });
  assert.equal(isOnWay(evening, at(15, 8, 0)), true, 'fourteen hours after it was made');
  assert.equal(isOnWay(evening, at(15, 21, 0)), true);
  assert.equal(isOnWay(evening, at(15, 21, 0) + 1), false);
  // The same order with nothing asked for is forgotten by then.
  assert.equal(isOnWay(made(at(14, 18, 0)), at(15, 8, 0)), false);
  // V1 takes a time on any day: the order waits for it, however far off.
  const far = made(at(1, 10, 0), { pickupTime: '2026-05-30T12:00' });
  assert.equal(isOnWay(far, NOW), true);
  assert.equal(v1ScheduledDue({ pickupTime: '2026-05-30T12:00' }, NOW), false, 'the kitchen holds it too');
});

test('a time that had gone by when the order was made, or is none, does not shorten or lengthen anything', () => {
  const late = made(at(15, 12, 0), { pickupTime: '2026-05-15T08:00' });
  assert.equal(isOnWay(late, at(15, 23, 59)), true);
  assert.equal(isOnWay(late, at(16, 0, 0) + 1), false);
  for (const pickupTime of ['soon', '2026-02-30T10:00', '2099-01-01', 7, {}]) {
    assert.equal(isOnWay(made(at(15, 12, 0), { pickupTime }), at(16, 0, 0)), true, String(pickupTime));
    assert.equal(isOnWay(made(at(15, 12, 0), { pickupTime }), at(16, 0, 0) + 1), false, String(pickupTime));
  }
});

test('an order made in the app and still on its way was made within the hours the hub reads back', () => {
  assert.equal(ON_WAY_BACK_MS, 60 * HOUR);
  // The latest the app lets a time be asked for is tomorrow's last ten minutes.
  for (const [day, h, m] of [[15, 0, 0], [15, 0, 1], [15, 6, 0], [15, 13, 30], [15, 23, 59]]) {
    const createdAt = at(day, h, m);
    const o = made(createdAt, { pickupTime: pickupStamp(at(day + 1, 23, 50)) });
    const last = at(day + 1, 23, 50) + ON_WAY_MS;
    assert.equal(isOnWay(o, last), true);
    assert.equal(isOnWay(o, last + 1), false);
    assert.ok(createdAt >= last - ON_WAY_BACK_MS, `${h}:${m}`);
    assert.ok(`${orderKeyFrom(createdAt)}_aaaa` >= orderKeyFrom(last - ON_WAY_BACK_MS), `${h}:${m}`);
  }
});

test('a member\'s orders in two: those on their way, and the rest, each the newest first', () => {
  const { onWay, past } = splitOrders(mine(), NOW);
  assert.deepEqual(ids(onWay), [idOf('eeee'), idOf('cccc')]);
  assert.deepEqual(ids(past), [idOf('bbbb'), idOf('aaaa')]);
  // A day later nothing is on its way, whatever the records still say.
  const later = splitOrders(mine(), at(16, 13, 30));
  assert.deepEqual(ids(later.onWay), []);
  assert.deepEqual(ids(later.past), ids(mine()));
  assert.deepEqual(splitOrders([], NOW), { onWay: [], past: [] });
});

// ---- How far back a read reaches ----

test('the reads: five hundred of the newest, then twice as many each time, and an end', () => {
  assert.deepEqual(ORDER_READS, [500, 1000, 2000, 4000, 8000]);
  assert.deepEqual(ORDER_READS.map(widerRead), [1000, 2000, 4000, 8000, null]);
  for (const asked of [0, 1, 499, 501, 16000, -500, NaN, undefined, null, '500']) assert.equal(widerRead(asked), null, String(asked));
});

test('a read that hands over fewer than were asked for has read every order there is', () => {
  assert.deepEqual(readReach(ORDERS, 500), { count: 6, whole: true, since: null });
  assert.deepEqual(readReach(ORDERS, 7), { count: 6, whole: true, since: null });
  for (const raw of [null, undefined, '', 'orders', 0, 7, true, {}, []]) {
    assert.deepEqual(readReach(raw, 500), { count: 0, whole: true, since: null }, String(raw));
    assert.deepEqual(readReach(raw, 3), { count: 0, whole: true, since: null }, String(raw));
  }
});

test('a read that hands over as many as were asked for reaches back to its earliest key', () => {
  assert.deepEqual(readReach(ORDERS, 6), { count: 6, whole: false, since: at(9, 13, 10) });
  // Whichever way the orders are handed over.
  const backwards = Object.fromEntries(Object.entries(ORDERS).reverse());
  assert.deepEqual(readReach(backwards, 6), { count: 6, whole: false, since: at(9, 13, 10) });
  assert.deepEqual(readReach(ORDERS, 5), { count: 6, whole: false, since: at(9, 13, 10) });
  // An earliest key that says no moment: how far back is not known.
  assert.deepEqual(readReach({ ...ORDERS, a_junk: {} }, 7), { count: 7, whole: false, since: null });
});

// ---- Nothing is changed ----

test('what is handed over is not changed, and neither is an order once read', () => {
  // ORDERS is frozen through and through: a write to it would have thrown above.
  const before = JSON.stringify(ORDERS);
  const orders = mine();
  splitOrders(orders, NOW);
  orders.forEach(o => { orderTrack(o); orderStage(o); orderPieces(o); isOnWay(o, NOW); });
  readReach(ORDERS, 6);
  assert.equal(JSON.stringify(ORDERS), before);
  const frozen = deepFreeze(mine());
  assert.doesNotThrow(() => { splitOrders(frozen, NOW); frozen.forEach(o => { orderTrack(o); isOnWay(o, NOW); }); });
});
