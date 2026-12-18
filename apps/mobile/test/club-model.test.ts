import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ON_WAY_BACK_MS, ON_WAY_MS, orderKeyFrom } from '@ubgolf/core/member-orders';
import { MOST_TITLE, MOST_UPLOAD, ORDER_WINDOW_MS, myOrder, newsRows, pictureAddress, webAddress } from '../src/club/club-model.ts';

const SITE = 'https://ubgolf.club';
// 12:40 on the phone's own clock, whatever zone the test runs in.
const at = (h: number, m: number) => new Date(2026, 4, 15, h, m).getTime();
const now = at(13, 30);

// An order as V1's checkout saves it, and the place it is kept at.
type Raw = Record<string, unknown>;
const order = (id: string, more: Raw = {}): [string, Raw] => [id, {
  id, createdBy: 'me', status: 'paid', createdAt: at(12, 40), total: 67800,
  items: [{ itemId: 'tsuivan', name: 'Цуйван', price: 37900, qty: 1 }, { itemId: 'soup', name: 'Гурилтай шөл', price: 29900, qty: 1 }],
  customerName: 'Тэмүүлэн', customerPhone: '99112233', pickupTime: 'asap', paymentMethod: 'clubhouse',
  ...more,
}];
/** What a read of orders/ hands over: a map of key to record. */
const read = (...orders: [string, Raw][]) => Object.fromEntries(orders);

// ---- The member's order ----

test('an order the kitchen has: when, how many dishes, how much', () => {
  assert.deepEqual(myOrder(read(order('o_1')), 'me', now), {
    id: 'o_1', time: '12:40', pieces: 2, total: 67800, stage: 'preparing',
  });
});

test('an order waiting for its QPay payment is on its way too', () => {
  assert.equal(myOrder(read(order('o_1', { status: 'pending' })), 'me', now)?.stage, 'pending');
});

test('nothing to show: no orders, served ones, other people\'s, statuses the app does not know', () => {
  assert.equal(myOrder(read(), 'me', now), null);
  for (const nothing of [null, undefined, '', 0, []]) assert.equal(myOrder(nothing, 'me', now), null, String(nothing));
  assert.equal(myOrder(read(order('o_1', { status: 'completed' })), 'me', now), null);
  assert.equal(myOrder(read(order('o_1', { createdBy: 'ganzo' })), 'me', now), null);
  assert.equal(myOrder(read(order('o_1', { createdBy: null })), 'me', now), null, 'the kiosk\'s order is nobody\'s');
  assert.equal(myOrder(read(order('o_1', { status: 'cancelled' })), 'me', now), null);
  assert.equal(myOrder(read(order('o_1', { status: undefined })), 'me', now), null);
  assert.equal(myOrder(read(order('o_1')), '', now), null, 'nobody signed in');
});

test('an order left open longer than half a day was forgotten, not cooking', () => {
  const edge = now - ON_WAY_MS;
  assert.equal(myOrder(read(order('o_1', { createdAt: edge })), 'me', now)?.id, 'o_1');
  assert.equal(myOrder(read(order('o_1', { createdAt: edge - 1 })), 'me', now), null);
  assert.equal(myOrder(read(order('o_1', { createdAt: undefined })), 'me', now), null, 'no time at all');
});

test('an order asked for a later time is on its way until half a day after that time', () => {
  // Made yesterday at 18:00 for today 09:00: nineteen and a half hours old, and still to come.
  const evening = order('o_1', { createdAt: new Date(2026, 4, 14, 18, 0).getTime(), pickupTime: '2026-05-15T09:00' });
  assert.equal(myOrder(read(evening), 'me', now)?.id, 'o_1');
  assert.equal(myOrder(read(evening), 'me', at(21, 0))?.id, 'o_1');
  assert.equal(myOrder(read(evening), 'me', at(21, 1)), null);
  assert.equal(myOrder(read(order('o_1', { createdAt: new Date(2026, 4, 14, 18, 0).getTime() })), 'me', now), null, 'the same order with no time asked for');
});

test('the hub reads back as far as an order made in the app can still be on its way', () => {
  assert.equal(ORDER_WINDOW_MS, ON_WAY_BACK_MS);
  assert.equal(ORDER_WINDOW_MS, 60 * 3600 * 1000);
  // Made a minute after midnight for the last ten minutes of the next day: on its way to the end, and inside the read.
  const made = new Date(2026, 4, 14, 0, 1).getTime();
  const last = new Date(2026, 4, 15, 23, 50).getTime() + ON_WAY_MS;
  const late = order(`${orderKeyFrom(made)}_ab12`, { createdAt: made, pickupTime: '2026-05-15T23:50' });
  assert.equal(myOrder(read(late), 'me', last)?.id, late[0]);
  assert.ok(late[0] >= orderKeyFrom(last - ORDER_WINDOW_MS));
});

test('another device\'s clock may run a little ahead, not far ahead', () => {
  assert.equal(myOrder(read(order('o_1', { createdAt: now + 2 * 60 * 1000 })), 'me', now)?.id, 'o_1');
  assert.equal(myOrder(read(order('o_1', { createdAt: now + 6 * 60 * 1000 })), 'me', now), null);
});

test('several on their way: the newest', () => {
  const orders = read(
    order('o_a', { createdAt: at(11, 5), status: 'pending' }),
    order('o_b', { createdAt: at(13, 10), total: 29900, items: [{ name: 'Гурилтай шөл', qty: 1 }] }),
    order('o_c', { createdAt: at(13, 20), status: 'completed' }),
    order('o_d', { createdAt: at(13, 25), createdBy: 'ganzo' }),
  );
  assert.deepEqual(myOrder(orders, 'me', now), {
    id: 'o_b', time: '13:10', pieces: 1, total: 29900, stage: 'preparing',
  });
});

test('two made the same millisecond: the later key', () => {
  const [a, b] = [order('o_1_aaaa'), order('o_1_bbbb')];
  assert.equal(myOrder(read(a, b), 'me', now)?.id, 'o_1_bbbb');
  assert.equal(myOrder(read(b, a), 'me', now)?.id, 'o_1_bbbb');
});

test('an order is known by the key it is kept under, whatever it says of itself', () => {
  assert.equal(myOrder(read(order('o_1', { id: 'o_another' })), 'me', now)?.id, 'o_1');
});

test('dishes are counted by portion; a line with no count is one', () => {
  assert.equal(myOrder(read(order('o_1', { items: [{ qty: 4 }] })), 'me', now)?.pieces, 4);
  assert.equal(myOrder(read(order('o_1', { items: [{ qty: 2 }, { qty: 2 }, {}] })), 'me', now)?.pieces, 5);
  assert.equal(myOrder(read(order('o_1', { items: [{ qty: 0 }, { qty: -2 }, { qty: 'x' }] })), 'me', now)?.pieces, 3);
  // The database hands a list back as an object when a line was removed.
  assert.equal(myOrder(read(order('o_1', { items: { 0: { qty: 1 }, 2: { qty: 2 } } })), 'me', now)?.pieces, 3);
  assert.equal(myOrder(read(order('o_1', { items: undefined })), 'me', now)?.pieces, 0);
  // What is no line of an order is not counted as a dish.
  assert.equal(myOrder(read(order('o_1', { items: [{ qty: 2 }, null, 'soup', 7] })), 'me', now)?.pieces, 2);
});

test('a total that is no amount is shown as none', () => {
  assert.equal(myOrder(read(order('o_1', { total: undefined })), 'me', now)?.total, 0);
  assert.equal(myOrder(read(order('o_1', { total: -5 })), 'me', now)?.total, 0);
  assert.equal(myOrder(read(order('o_1', { total: 0 })), 'me', now)?.total, 0);
});

test('the time is the phone\'s own clock, two digits each', () => {
  assert.equal(myOrder(read(order('o_1', { createdAt: at(9, 5) })), 'me', now)?.time, '09:05');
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
    { id: 'n_2', title: 'M CUP 2026 баримтат нэвтрүүлэг', image: 'https://example.com/mcup.jpg', link: 'https://example.com/watch', posX: 50, posY: 50 },
    { id: 'n_3', title: 'Хаврын цом', image: 'https://ubgolf.club/img/cup.jpg', link: 'https://ubgolf.club/#/tournament/t_1', posX: 50, posY: 50 },
    { id: 'n_1', title: 'UB Golf клубт тавтай морилно уу', image: null, link: null, posX: 50, posY: 50 },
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
  const [row] = newsRows([{ id: 'n_1', title: 'Мэдээ', imageUrl: 'data:text/html;base64,AAAA', link: 'javascript:alert(1)', createdAt: 1 }], SITE);
  assert.deepEqual(row, { id: 'n_1', title: 'Мэдээ', image: null, link: null, posX: 50, posY: 50 });
});

test('news: a picture an admin uploaded is drawn, and it is never a link', () => {
  const upload = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==';
  const [row] = newsRows([{ id: 'n_1', title: 'Мэдээ', imageUrl: upload, link: upload, createdAt: 1 }], SITE);
  assert.deepEqual(row, { id: 'n_1', title: 'Мэдээ', image: upload, link: null, posX: 50, posY: 50 });
});

test('news: the part of the picture the admin chose, and the middle where the record says nothing sound', () => {
  const at = (posX: unknown, posY: unknown) => {
    const [row] = newsRows([{ id: 'n_1', title: 'Мэдээ', posX, posY, createdAt: 1 }], SITE);
    return [row.posX, row.posY];
  };
  assert.deepEqual(at(0, 100), [0, 100]);
  assert.deepEqual(at(12.5, 87), [12.5, 87]);
  assert.deepEqual(at(undefined, null), [50, 50]);
  assert.deepEqual(at(-1, 100.5), [50, 50]);
  assert.deepEqual(at('30', NaN), [50, 50]);
  assert.deepEqual(at(Infinity, {}), [50, 50]);
});

// ---- A picture's address ----

test('a picture: a web address as any other address is read', () => {
  assert.equal(pictureAddress('https://example.com/a.jpg', SITE), 'https://example.com/a.jpg');
  assert.equal(pictureAddress('/img/news.jpg', SITE), 'https://ubgolf.club/img/news.jpg');
  assert.equal(pictureAddress('img/my photo.jpg', SITE), 'https://ubgolf.club/img/my%20photo.jpg');
  for (const v of ['javascript:alert(1)', 'file:///etc/passwd', 'blob:https://example.com/1', 'https://example.com/a\nb', '', '   ', null, undefined, 42, {}, []]) {
    assert.equal(pictureAddress(v, SITE), null, String(v));
  }
});

test('a picture: an upload of the four kinds the admin pages store, as it stands', () => {
  for (const kind of ['jpeg', 'png', 'webp', 'gif']) {
    const upload = `data:image/${kind};base64,AAAA`;
    assert.equal(pictureAddress(upload, SITE), upload);
    assert.equal(pictureAddress(`  ${upload}\n`, SITE), upload);
  }
  assert.equal(pictureAddress('data:image/png;base64,AAA=', SITE), 'data:image/png;base64,AAA=');
  assert.equal(pictureAddress('data:image/png;base64,AA==', SITE), 'data:image/png;base64,AA==');
  assert.equal(pictureAddress('data:image/png;base64,ab+/09AZ', SITE), 'data:image/png;base64,ab+/09AZ');
});

test('a picture: any other «data:» address is dropped, and never read as a path of the site', () => {
  for (const v of [
    'data:image/svg+xml;base64,AAAA',          // a drawing that can carry a script
    'data:text/html;base64,AAAA',
    'data:image/png,AAAA',                      // not written out in base64
    'data:image/png;base64,',                   // nothing in it
    'data:image/png;base64,AA AA',              // a gap
    'data:image/png;base64,AAAA===',
    'data:image/png;base64,AA=A',
    'data:image/png;base64,AAAA"onerror="x',
    'data:image/png;charset=utf-8;base64,AAAA',
    'DATA:image/png;base64,AAAA',
    'data:IMAGE/PNG;base64,AAAA',
    'data:image/jpg;base64,AAAA',
    'data:text/jpeg;base64,AAAA',              // a picture's name on what is no picture
    'data:video/gif;base64,AAAA',
    'data:image/png;base64,AA-A',              // letters that are not base64's own
    'data:image/png;base64,AA_A',
    'data:',
    'data:image/png;base64,AAAA\ndata:image/png;base64,AAAA',
  ]) assert.equal(pictureAddress(v, SITE), null, v);
});

test('a picture: an upload is drawn up to the most letters, and not one letter past it', () => {
  assert.equal(MOST_UPLOAD, 4_000_000);
  const head = 'data:image/jpeg;base64,';
  const whole = head + 'A'.repeat(MOST_UPLOAD - head.length);
  assert.equal(whole.length, MOST_UPLOAD);
  assert.equal(pictureAddress(whole, SITE), whole);
  assert.equal(pictureAddress(`${whole}A`, SITE), null);
});

test('news: a title is plain text, as the admin typed it', () => {
  const [row] = newsRows([{ id: 'n_1', title: 'Eagle & Birdie <2026>', createdAt: 1 }], SITE);
  assert.equal(row.title, 'Eagle & Birdie <2026>');
});

test('news: a title is taken up to the most letters the console stores, and no half of a letter', () => {
  const title = (t: string) => newsRows([{ id: 'n_1', title: t, createdAt: 1 }], SITE)[0].title;
  assert.equal(MOST_TITLE, 200);
  assert.equal(title('а'.repeat(200)), 'а'.repeat(200));
  assert.equal(title('а'.repeat(201)), 'а'.repeat(200));
  assert.equal(title(`  ${'а'.repeat(5000)}  `), 'а'.repeat(200));
  // A letter written in two (a flag, a sign) is kept whole or left out, never halved.
  assert.equal(title(`${'а'.repeat(199)}⛳`), `${'а'.repeat(199)}⛳`);
  assert.equal(title(`${'а'.repeat(199)}🏌`), 'а'.repeat(199));
  assert.equal(title(`${'а'.repeat(198)}🏌б`), `${'а'.repeat(198)}🏌`);
  // Cut at a gap, the title does not end in one.
  assert.equal(title(`${'а'.repeat(199)} бб`), 'а'.repeat(199));
});

test('nothing at all: no rows', () => {
  assert.deepEqual(newsRows([], SITE), []);
});
