import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLUB_PAGES, ORDER_WINDOW_MS, myOrder, newsRows, orderKeyFrom, webAddress, type Order } from '../src/club/club-model.ts';

const SITE = 'https://ubgolf.club';
// 12:40 on the phone's own clock, whatever zone the test runs in.
const at = (h: number, m: number) => new Date(2026, 4, 15, h, m).getTime();
const now = at(13, 30);

// An order as V1's checkout saves it.
const order = (id: string, more: Partial<Order> = {}): Order => ({
  id, createdBy: 'me', status: 'paid', createdAt: at(12, 40), total: 67800,
  items: [{ itemId: 'tsuivan', name: 'Цуйван', price: 37900, qty: 1 }, { itemId: 'soup', name: 'Гурилтай шөл', price: 29900, qty: 1 }],
  customerName: 'Тэмүүлэн', customerPhone: '99112233', pickupTime: 'asap', paymentMethod: 'clubhouse',
  ...more,
});

// ---- The key a read starts from ----

test('an order\'s key is its time: the read starts at the first key of the window', () => {
  assert.equal(orderKeyFrom(1796629000000), 'o_1796629000000');
  // V1's store: 'o_' + Date.now() + '_' + four letters.
  const from = orderKeyFrom(1796629000000);
  assert.ok('o_1796629000000_ab12' >= from, 'made that very millisecond');
  assert.ok('o_1796629000001_0000' >= from, 'made later');
  assert.ok('o_1796628999999_zzzz' < from, 'made a millisecond earlier');
  assert.equal(orderKeyFrom(1796629000000.7), 'o_1796629000000');
  assert.equal(orderKeyFrom(-5), 'o_0');
});

// ---- The member's order ----

test('an order the kitchen has: when, how many dishes, how much, and V1\'s page for it', () => {
  assert.deepEqual(myOrder([order('o_1')], 'me', now), {
    id: 'o_1', time: '12:40', pieces: 2, total: 67800, stage: 'preparing', path: '/orders/o_1',
  });
});

test('an order waiting for its QPay payment is on its way too', () => {
  assert.equal(myOrder([order('o_1', { status: 'pending' })], 'me', now)?.stage, 'pending');
});

test('nothing to show: no orders, served ones, other people\'s, statuses the app does not know', () => {
  assert.equal(myOrder([], 'me', now), null);
  assert.equal(myOrder([order('o_1', { status: 'completed' })], 'me', now), null);
  assert.equal(myOrder([order('o_1', { createdBy: 'ganzo' })], 'me', now), null);
  assert.equal(myOrder([order('o_1', { createdBy: null })], 'me', now), null, 'the kiosk\'s order is nobody\'s');
  assert.equal(myOrder([order('o_1', { status: 'cancelled' })], 'me', now), null);
  assert.equal(myOrder([order('o_1', { status: undefined })], 'me', now), null);
  assert.equal(myOrder([order('o_1')], '', now), null, 'nobody signed in');
});

test('an order left open longer than the window was forgotten, not cooking', () => {
  const edge = now - ORDER_WINDOW_MS;
  assert.equal(myOrder([order('o_1', { createdAt: edge })], 'me', now)?.id, 'o_1');
  assert.equal(myOrder([order('o_1', { createdAt: edge - 1 })], 'me', now), null);
  assert.equal(myOrder([order('o_1', { createdAt: undefined })], 'me', now), null, 'no time at all');
});

test('another device\'s clock may run a little ahead, not far ahead', () => {
  assert.equal(myOrder([order('o_1', { createdAt: now + 2 * 60 * 1000 })], 'me', now)?.id, 'o_1');
  assert.equal(myOrder([order('o_1', { createdAt: now + 6 * 60 * 1000 })], 'me', now), null);
});

test('several on their way: the newest, and the row leads to the list', () => {
  const orders = [
    order('o_a', { createdAt: at(11, 5), status: 'pending' }),
    order('o_b', { createdAt: at(13, 10), total: 29900, items: [{ qty: 1 }] }),
    order('o_c', { createdAt: at(13, 20), status: 'completed' }),
    order('o_d', { createdAt: at(13, 25), createdBy: 'ganzo' }),
  ];
  assert.deepEqual(myOrder(orders, 'me', now), {
    id: 'o_b', time: '13:10', pieces: 1, total: 29900, stage: 'preparing', path: CLUB_PAGES.orders,
  });
});

test('two made the same millisecond: the later key', () => {
  const orders = [order('o_1_aaaa'), order('o_1_bbbb')];
  assert.equal(myOrder(orders, 'me', now)?.id, 'o_1_bbbb');
  assert.equal(myOrder([...orders].reverse(), 'me', now)?.id, 'o_1_bbbb');
});

test('dishes are counted by portion; a line with no count is one', () => {
  assert.equal(myOrder([order('o_1', { items: [{ qty: 4 }] })], 'me', now)?.pieces, 4);
  assert.equal(myOrder([order('o_1', { items: [{ qty: 2 }, { qty: 2 }, {}] })], 'me', now)?.pieces, 5);
  assert.equal(myOrder([order('o_1', { items: [{ qty: 0 }, { qty: -2 }, { qty: 'x' as unknown as number }] })], 'me', now)?.pieces, 3);
  // The database hands a list back as an object when a line was removed.
  assert.equal(myOrder([order('o_1', { items: { 0: { qty: 1 }, 2: { qty: 2 } } })], 'me', now)?.pieces, 3);
  assert.equal(myOrder([order('o_1', { items: undefined })], 'me', now)?.pieces, 0);
});

test('a total that is no amount is shown as none', () => {
  assert.equal(myOrder([order('o_1', { total: undefined })], 'me', now)?.total, 0);
  assert.equal(myOrder([order('o_1', { total: -5 })], 'me', now)?.total, 0);
});

test('the time is the phone\'s own clock, two digits each', () => {
  assert.equal(myOrder([order('o_1', { createdAt: at(9, 5) })], 'me', now)?.time, '09:05');
});

// ---- An address an admin typed ----

test('an address: http and https as they stand', () => {
  assert.equal(webAddress('https://example.com/a.jpg', SITE), 'https://example.com/a.jpg');
  assert.equal(webAddress('http://example.com/a', SITE), 'http://example.com/a');
  assert.equal(webAddress('  HTTPS://Example.com/A  ', SITE), 'HTTPS://Example.com/A');
});

test('an address: any other scheme is dropped', () => {
  for (const v of ['javascript:alert(1)', 'JavaScript:alert(1)', 'data:image/png;base64,AAAA', 'tel:99112233', 'mailto:a@b.c', 'file:///etc/passwd', 'ubgolf://x']) {
    assert.equal(webAddress(v, SITE), null, v);
  }
});

test('an address with no scheme is read against V1\'s site, as V1\'s own page reads it', () => {
  assert.equal(webAddress('#/tournament/t_1', SITE), 'https://ubgolf.club/#/tournament/t_1');
  assert.equal(webAddress('/img/news.jpg', SITE), 'https://ubgolf.club/img/news.jpg');
  assert.equal(webAddress('img/news.jpg', SITE), 'https://ubgolf.club/img/news.jpg');
  assert.equal(webAddress('img/news.jpg', 'https://ubgolf.club/'), 'https://ubgolf.club/img/news.jpg');
  assert.equal(webAddress('//cdn.example.com/a.jpg', SITE), 'https://cdn.example.com/a.jpg');
});

test('an address: a space is written as a browser sends it; nothing and nonsense are no address', () => {
  assert.equal(webAddress('https://example.com/my photo.jpg', SITE), 'https://example.com/my%20photo.jpg');
  assert.equal(webAddress('https://example.com/a\nb', SITE), null);
  for (const v of ['', '   ', null, undefined, 42, {}, []]) assert.equal(webAddress(v, SITE), null);
});

// ---- News ----

test('news: newest first, with the picture and the link each has', () => {
  const rows = newsRows([
    { id: 'n_1', title: 'UB Golf клубт тавтай морилно уу', createdAt: 100 },
    { id: 'n_2', title: ' M CUP 2026 баримтат нэвтрүүлэг ', imageUrl: 'https://example.com/mcup.jpg', link: 'https://example.com/watch', createdAt: 300 },
    { id: 'n_3', title: 'Хаврын цом', imageUrl: 'img/cup.jpg', link: '#/tournament/t_1', createdAt: 200 },
  ], SITE);
  assert.deepEqual(rows, [
    { id: 'n_2', title: 'M CUP 2026 баримтат нэвтрүүлэг', image: 'https://example.com/mcup.jpg', link: 'https://example.com/watch' },
    { id: 'n_3', title: 'Хаврын цом', image: 'https://ubgolf.club/img/cup.jpg', link: 'https://ubgolf.club/#/tournament/t_1' },
    { id: 'n_1', title: 'UB Golf клубт тавтай морилно уу', image: null, link: null },
  ]);
});

test('news: an item with no title is not news; one with no date goes last', () => {
  const rows = newsRows([
    { id: 'n_1', title: '   ', createdAt: 500 },
    { id: 'n_2', createdAt: 400 },
    { id: 'n_3', title: 'Хуучин' },
    { id: 'n_4', title: 'Шинэ', createdAt: 10 },
    { id: '', title: 'Нэргүй', createdAt: 600 },
  ], SITE);
  assert.deepEqual(rows.map(r => r.id), ['n_4', 'n_3']);
});

test('news: an address that is not one leaves the row without it', () => {
  const [row] = newsRows([{ id: 'n_1', title: 'Мэдээ', imageUrl: 'data:image/png;base64,AAAA', link: 'javascript:alert(1)', createdAt: 1 }], SITE);
  assert.deepEqual(row, { id: 'n_1', title: 'Мэдээ', image: null, link: null });
});

test('news: a title is plain text, as the admin typed it', () => {
  const [row] = newsRows([{ id: 'n_1', title: 'Eagle & Birdie <2026>', createdAt: 1 }], SITE);
  assert.equal(row.title, 'Eagle & Birdie <2026>');
});

test('nothing at all: no rows', () => {
  assert.deepEqual(newsRows([], SITE), []);
});
