import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLOCK_SLACK_MS, ORDER_READS } from '@ubgolf/core/member-orders';
import { ROW_DISHES, cardMoment, orderId, orderPage, ordersList, rowWhen } from '../src/club/orders-model.ts';
import { tablesOf } from '../src/food/food-model.ts';
import { setLang, t } from '../src/i18n/index.ts';

// A moment on the phone's own clock, in May 2026, whatever zone the test runs in. The 15th is a Friday.
const at = (day: number, h: number, m: number) => new Date(2026, 4, day, h, m).getTime();
const NOW = at(15, 13, 30);
const ME = 'u_1778000000000_me01';
const GANZO = 'u_1778000000000_gz02';

/** In English for as long as `run` takes, and Mongolian again after it. */
function inEnglish(run: () => void) {
  setLang('en');
  try { run(); } finally { setLang('mn'); }
}

type Raw = Record<string, unknown>;
const ITEMS = [
  { itemId: 'm_2', name: 'Цуйван', price: 37900, qty: 1 },
  { itemId: 'm_1', name: 'Гурилтай шөл', price: 29900, qty: 1 },
];
/** An order as V1's checkout and the app's save one, and the key it is kept under. */
const order = (ms: number, tail: string, more: Raw = {}): [string, Raw] => {
  const id = `o_${ms}_${tail}`;
  return [id, {
    customerName: 'Тэмүүлэн', customerPhone: '99112233', createdBy: ME, gameId: null, items: ITEMS, total: 67800,
    deliveryLocation: 'outdoor', tableId: null, pickupTime: 'asap', orderNotes: '', paymentMethod: 'clubhouse',
    status: 'paid', paidAt: new Date(ms).toISOString(), notified: false, id, createdAt: ms,
    ...more,
  }];
};
const ACTIVE = order(at(15, 12, 40), 'cccc');
const SERVED = order(at(9, 13, 10), 'aaaa', {
  status: 'completed', total: 58800,
  items: [{ itemId: 'm_0', name: 'Будаатай хуурга', price: 22900, qty: 2 }, { itemId: 'm_c', name: 'Кока-кола 300мл', price: 6500, qty: 2 }],
});
const TABLE = order(at(14, 18, 5), 'bbbb', {
  status: 'completed', deliveryLocation: 'table', tableId: 'tbl_2', orderNotes: 'Халуун ногоогүй', pickupTime: '2026-05-14T19:00',
});
const THEIRS = order(at(15, 12, 55), 'dddd', { createdBy: GANZO, customerName: 'Ганзориг', customerPhone: '88001122' });
const RAW = Object.fromEntries([SERVED, TABLE, ACTIVE, THEIRS]);
const TABLES = tablesOf({
  tbl_1: { id: 'tbl_1', label: 'A1', sortOrder: 1 },
  tbl_2: { id: 'tbl_2', label: 'Цонхны дэргэд', sortOrder: 2 },
});

const list = (raw: unknown, more: Partial<Parameters<typeof ordersList>[0]> = {}) =>
  ordersList({ raw, asked: ORDER_READS[0], memberId: ME, now: NOW, lang: 'mn', tables: null, t, ...more });
const page = (entry: [string, Raw] | [string, unknown], more: Partial<Parameters<typeof orderPage>[0]> = {}) =>
  orderPage({ id: entry[0], raw: entry[1], memberId: ME, now: NOW, lang: 'mn', tables: null, t, ...more });
/** A read of `n` orders of somebody else's, from `from` on, a minute apart. */
const others = (n: number, from: number) => Object.fromEntries(
  Array.from({ length: n }, (_, i) => order(from + i * 60_000, 'zzzz', { createdBy: GANZO })),
);

// ---- The list ----

test('the design\'s screen: the order on its way as a card, the served ones under «Түүх»', () => {
  const shown = list(RAW);
  assert.deepEqual(shown.cards, [{
    id: ACTIVE[0], opens: true, onWay: true,
    steps: [
      { key: 'ordered', label: 'Захиалсан', state: 'reached', line: true },
      { key: 'paid', label: 'Төлөгдсөн', state: 'reached', line: false },
      { key: 'preparing', label: 'Бэлдэж байна', state: 'current', line: false },
      { key: 'ready', label: 'Бэлэн', state: 'ahead', line: false },
    ],
    said: 'Захиалгын явц. Захиалсан: дууссан. Төлөгдсөн: дууссан. Бэлдэж байна: одоогийн алхам. Бэлэн: дараа нь.',
    facts: [
      { key: 'made', label: 'Захиалсан цаг', value: 'Өнөөдөр · 12:40' },
      { key: 'where', label: 'Хаана авах вэ?', value: 'Гадаа ширээ' },
      { key: 'when', label: 'Хэзээ авах вэ?', value: 'Бэлэн болсон даруй' },
    ],
    lines: [
      { key: '0', name: 'Цуйван', qty: 1, sum: '37,900₮' },
      { key: '1', name: 'Гурилтай шөл', qty: 1, sum: '29,900₮' },
    ],
    total: '67,800₮',
  }]);
  assert.deepEqual(shown.rows, [
    {
      id: TABLE[0], opens: true, dishes: 'Цуйван ×1, Гурилтай шөл ×1', line: '05/14 18:05 · Гүйцэтгэсэн', total: '67,800₮',
      said: 'Цуйван ×1, Гурилтай шөл ×1, 05/14 18:05, Гүйцэтгэсэн, 67,800₮',
    },
    {
      id: SERVED[0], opens: true, dishes: 'Будаатай хуурга ×2, Кока-кола 300мл ×2', line: '05/09 13:10 · Гүйцэтгэсэн', total: '58,800₮',
      said: 'Будаатай хуурга ×2, Кока-кола 300мл ×2, 05/09 13:10, Гүйцэтгэсэн, 58,800₮',
    },
  ]);
  // Every order there is was read: nothing more to ask for, and nothing to say of how far back.
  assert.deepEqual([shown.none, shown.period, shown.earlier, shown.next, shown.wantsTables], [null, '', 'whole', null, false]);
});

test('the same in English: the words, the day, and the dishes as they were saved', () => {
  inEnglish(() => {
    const shown = list(RAW, { lang: 'en' });
    assert.deepEqual(shown.cards[0].steps.map(s => s.label), ['Ordered', 'Paid', 'Preparing', 'Ready']);
    assert.equal(shown.cards[0].said, 'Order progress. Ordered: done. Paid: done. Preparing: current step. Ready: to come.');
    assert.deepEqual(shown.cards[0].facts, [
      { key: 'made', label: 'Ordered at', value: 'Today · 12:40' },
      { key: 'where', label: 'Where to deliver?', value: 'Outdoor table' },
      { key: 'when', label: 'When to pick up?', value: 'As soon as ready' },
    ]);
    assert.deepEqual(shown.cards[0].lines.map(l => l.name), ['Цуйван', 'Гурилтай шөл']);
    assert.equal(shown.rows[1].line, '05/09 13:10 · Completed');
  });
});

test('nobody else\'s order is shown, and nobody\'s', () => {
  assert.deepEqual(list(RAW).cards.map(c => c.id).concat(list(RAW).rows.map(r => r.id)).includes(THEIRS[0]), false);
  const theirs = list(RAW, { memberId: GANZO });
  assert.deepEqual([theirs.cards.map(c => c.id), theirs.rows], [[THEIRS[0]], []]);
  for (const memberId of ['', 'u_nobody', 'toString']) {
    const none = list(RAW, { memberId });
    assert.deepEqual([none.cards, none.rows, none.none], [[], [], 'ever'], memberId);
  }
});

test('several on their way: a card each, the newest first', () => {
  const pending = order(at(15, 13, 5), 'eeee', { status: 'pending', paymentMethod: 'qpay', deliveryLocation: 'course', pickupTime: '2026-05-15T15:10' });
  const tomorrow = order(at(15, 13, 20), 'ffff', { deliveryLocation: 'table', tableId: 'tbl_2', pickupTime: '2026-05-16T07:30' });
  const shown = list({ ...RAW, [pending[0]]: pending[1], [tomorrow[0]]: tomorrow[1] }, { tables: TABLES });
  assert.deepEqual(shown.cards.map(c => c.id), [tomorrow[0], pending[0], ACTIVE[0]]);
  assert.deepEqual(shown.cards[0].facts.map(f => f.value), ['Өнөөдөр · 13:20', 'Ресторанд ширээ · Цонхны дэргэд', 'Маргааш · 07:30']);
  assert.deepEqual(shown.cards[1].facts.map(f => f.value), ['Өнөөдөр · 13:05', 'Талбай дээр (Маршал)', 'Өнөөдөр · 15:10']);
  // An order waiting to be paid for stands at «Төлөгдсөн» as its current step (V1).
  assert.deepEqual(shown.cards[1].steps.map(s => s.state), ['reached', 'current', 'ahead', 'ahead']);
  assert.equal(shown.cards[1].said, 'Захиалгын явц. Захиалсан: дууссан. Төлөгдсөн: одоогийн алхам. Бэлдэж байна: дараа нь. Бэлэн: дараа нь.');
  assert.equal(shown.wantsTables, true);
});

test('a table is named where the tables are read and still have it; otherwise the place alone', () => {
  const [id, raw] = order(at(15, 13, 20), 'ffff', { deliveryLocation: 'table', tableId: 'tbl_2' });
  const where = (tables: typeof TABLES | null) => list({ [id]: raw }, { tables }).cards[0].facts.find(f => f.key === 'where')?.value;
  assert.equal(where(TABLES), 'Ресторанд ширээ · Цонхны дэргэд');
  assert.equal(where(null), 'Ресторанд ширээ');
  assert.equal(where([]), 'Ресторанд ширээ');
  assert.equal(where(TABLES.filter(x => x.id !== 'tbl_2')), 'Ресторанд ширээ');
  // No card on yellow names a table: the tables are not asked for.
  assert.equal(list(RAW).wantsTables, false);
  assert.equal(list({ [id]: { ...raw, status: 'completed' } }).wantsTables, false);
});

test('an order left open too long is history, under the word its record still says', () => {
  const shown = list(RAW, { now: at(16, 13, 30) });
  assert.deepEqual(shown.cards, []);
  assert.deepEqual(shown.rows.map(r => r.line), ['05/15 12:40 · Төлөгдсөн', '05/14 18:05 · Гүйцэтгэсэн', '05/09 13:10 · Гүйцэтгэсэн']);
  const odd = list(Object.fromEntries([order(at(14, 9, 0), 'gggg', { status: 'pending' }), order(at(14, 9, 1), 'hhhh', { status: 'cancelled' })]));
  assert.deepEqual(odd.rows.map(r => r.line), ['05/14 09:01 · Хүлээгдэж байна', '05/14 09:00 · Хүлээгдэж байна']);
});

test('a row: V1\'s line of dishes, twelve of them at most; what an order does not say is not made up', () => {
  const many = Array.from({ length: ROW_DISHES + 3 }, (_, i) => ({ name: `Хоол ${i + 1}`, price: 1000, qty: 1 }));
  const row = (more: Raw) => list(Object.fromEntries([order(at(9, 13, 10), 'aaaa', { status: 'completed', ...more })])).rows[0];
  assert.equal(row({ items: many }).dishes, `${many.slice(0, ROW_DISHES).map(i => `${i.name} ×1`).join(', ')}, …`);
  assert.equal(row({ items: many.slice(0, ROW_DISHES) }).dishes.endsWith('Хоол 12 ×1'), true);
  assert.deepEqual([row({ items: [] }).dishes, row({ items: [{ qty: 2 }] }).dishes], ['—', '— ×2']);
  assert.deepEqual([row({ total: undefined }).total, row({ total: 0 }).total], ['–', '0₮']);
  assert.equal(row({ total: undefined }).said, 'Цуйван ×1, Гурилтай шөл ×1, 05/09 13:10, Гүйцэтгэсэн');
  assert.deepEqual([row({ createdAt: undefined }).line, row({ createdAt: undefined }).said], ['Гүйцэтгэсэн', 'Цуйван ×1, Гурилтай шөл ×1, Гүйцэтгэсэн, 67,800₮']);
});

test('a card: a line with no name or no price, a total that is none, a time that is none', () => {
  const card = (more: Raw) => list(Object.fromEntries([order(at(15, 12, 40), 'cccc', more)])).cards[0];
  assert.deepEqual(card({ items: [{ qty: 2, price: 5000 }, { name: 'Ус' }] }).lines, [
    { key: '0', name: '—', qty: 2, sum: '10,000₮' },
    { key: '1', name: 'Ус', qty: 1, sum: '' },
  ]);
  assert.deepEqual([card({ total: 'x' }).total, card({ total: 0 }).total], ['–', '0₮']);
  // Something written for a time that is none: the card says nothing of when.
  assert.deepEqual(card({ pickupTime: 'soon' }).facts.map(f => f.key), ['made', 'where']);
  assert.deepEqual(card({ pickupTime: undefined }).facts.map(f => f.value), ['Өнөөдөр · 12:40', 'Гадаа ширээ', 'Бэлэн болсон даруй']);
  assert.equal(card({ deliveryLocation: 'room' }).facts[1].value, 'Гадаа ширээ');
});

test('an order under a key that cannot stand in an address is shown, and does not open', () => {
  for (const key of ['o.1', 'o 1', 'o/1', 'захиалга', 'o$1']) {
    const shown = list({ [key]: { ...ACTIVE[1] }, [`${key}x`]: { ...SERVED[1] } });
    assert.deepEqual([shown.cards[0].opens, shown.rows[0].opens], [false, false], key);
  }
});

// ---- When ----

test('a moment on an order\'s card: today, yesterday, tomorrow, then the day in words', () => {
  assert.equal(cardMoment(at(15, 0, 0), NOW, 'mn', t), 'Өнөөдөр · 00:00');
  assert.equal(cardMoment(at(15, 23, 59), NOW, 'mn', t), 'Өнөөдөр · 23:59');
  assert.equal(cardMoment(at(14, 23, 59), NOW, 'mn', t), 'Өчигдөр · 23:59');
  assert.equal(cardMoment(at(16, 0, 0), NOW, 'mn', t), 'Маргааш · 00:00');
  assert.equal(cardMoment(at(16, 7, 30), NOW, 'mn', t), 'Маргааш · 07:30');
  // Neither the day before yesterday nor the day after tomorrow has a word.
  assert.equal(cardMoment(at(13, 9, 5), NOW, 'mn', t), '5-р сарын 13 · 09:05');
  assert.equal(cardMoment(at(17, 0, 0), NOW, 'mn', t), '5-р сарын 17 · 00:00');
  assert.equal(cardMoment(new Date(2025, 11, 31, 18, 0).getTime(), NOW, 'mn', t), '2025 оны 12-р сарын 31 · 18:00');
  // Yesterday and tomorrow across a month's end, and a year's.
  assert.equal(cardMoment(new Date(2026, 3, 30, 20, 0).getTime(), new Date(2026, 4, 1, 0, 1).getTime(), 'mn', t), 'Өчигдөр · 20:00');
  assert.equal(cardMoment(new Date(2026, 5, 1, 7, 0).getTime(), new Date(2026, 4, 31, 23, 59).getTime(), 'mn', t), 'Маргааш · 07:00');
  assert.equal(cardMoment(new Date(2027, 0, 1, 7, 0).getTime(), new Date(2026, 11, 31, 23, 59).getTime(), 'mn', t), 'Маргааш · 07:00');
  // The same day of another month, or of another year, is not today; nor is the day beside it yesterday or tomorrow.
  assert.equal(cardMoment(new Date(2026, 3, 15, 9, 0).getTime(), NOW, 'mn', t), '4-р сарын 15 · 09:00');
  assert.equal(cardMoment(new Date(2025, 4, 15, 9, 0).getTime(), NOW, 'mn', t), '2025 оны 5-р сарын 15 · 09:00');
  assert.equal(cardMoment(new Date(2027, 4, 15, 9, 0).getTime(), NOW, 'mn', t), '2027 оны 5-р сарын 15 · 09:00');
  assert.equal(cardMoment(new Date(2026, 3, 14, 9, 0).getTime(), NOW, 'mn', t), '4-р сарын 14 · 09:00');
  assert.equal(cardMoment(new Date(2026, 5, 16, 9, 0).getTime(), NOW, 'mn', t), '6-р сарын 16 · 09:00');
  assert.equal(cardMoment(new Date(2025, 4, 14, 9, 0).getTime(), NOW, 'mn', t), '2025 оны 5-р сарын 14 · 09:00');
  assert.equal(cardMoment(null, NOW, 'mn', t), '');
  inEnglish(() => {
    assert.equal(cardMoment(at(14, 23, 59), NOW, 'en', t), 'Yesterday · 23:59');
    assert.equal(cardMoment(at(16, 7, 30), NOW, 'en', t), 'Tomorrow · 07:30');
    assert.equal(cardMoment(at(13, 9, 5), NOW, 'en', t), 'May 13 · 09:05');
    assert.equal(cardMoment(new Date(2025, 11, 31, 18, 0).getTime(), NOW, 'en', t), 'Dec 31, 2025 · 18:00');
  });
});

test('the time the food was asked for is said in the words the moment it was made is', () => {
  // Made last evening for this morning; made last year for that noon; made this morning for the day after tomorrow.
  const evening = order(at(14, 18, 0), 'gggg', { pickupTime: '2026-05-15T09:00' });
  const lastYear = order(new Date(2025, 11, 31, 9, 0).getTime(), 'hhhh', { status: 'completed', pickupTime: '2025-12-31T12:00' });
  const ahead = order(at(15, 8, 0), 'iiii', { pickupTime: '2026-05-17T10:20' });
  const shown = list({ [evening[0]]: evening[1], [ahead[0]]: ahead[1] });
  assert.deepEqual(shown.cards.map(c => c.facts.map(f => f.value)), [
    ['Өнөөдөр · 08:00', 'Гадаа ширээ', '5-р сарын 17 · 10:20'],
    ['Өчигдөр · 18:00', 'Гадаа ширээ', 'Өнөөдөр · 09:00'],
  ]);
  assert.deepEqual(page(lastYear)?.card.facts.map(f => f.value), ['2025 оны 12-р сарын 31 · 09:00', 'Гадаа ширээ', '2025 оны 12-р сарын 31 · 12:00']);
  // A time that is none is not said at all; none asked for is «as soon as ready».
  const none = order(at(15, 13, 0), 'jjjj', { pickupTime: '2026-02-30T10:00' });
  const blank = order(at(15, 13, 1), 'kkkk', { pickupTime: '' });
  const two = list({ [none[0]]: none[1], [blank[0]]: blank[1] });
  assert.deepEqual(two.cards.map(c => c.facts.map(f => f.key)), [['made', 'where', 'when'], ['made', 'where']]);
  assert.equal(two.cards[0].facts[2].value, 'Бэлэн болсон даруй');
  // An order that says no moment it was made at has no such line, on its page.
  assert.deepEqual(page(order(at(15, 12, 40), 'llll', { createdAt: undefined }))?.card.facts.map(f => f.key), ['where', 'when']);
});

test('when an order was made, on its row: V1\'s month, day and clock, the year before it when that is another', () => {
  assert.equal(rowWhen(at(9, 13, 10), NOW), '05/09 13:10');
  assert.equal(rowWhen(at(15, 0, 5), NOW), '05/15 00:05');
  assert.equal(rowWhen(new Date(2025, 11, 31, 18, 0).getTime(), NOW), '2025/12/31 18:00');
  assert.equal(rowWhen(null, NOW), '');
});

// ---- How far back ----

test('nothing of the member\'s, and every order was read: V1\'s empty list', () => {
  for (const raw of [null, undefined, {}, others(3, at(15, 9, 0))]) {
    const shown = list(raw);
    assert.deepEqual([shown.cards, shown.rows, shown.none, shown.period, shown.earlier, shown.next], [[], [], 'ever', '', 'whole', null]);
  }
});

test('a read that came back full reaches back to its earliest order, and earlier ones can be asked for', () => {
  const full = { ...others(499, at(2, 8, 0)), [SERVED[0]]: SERVED[1] };
  assert.equal(Object.keys(full).length, 500);
  const shown = list(full);
  assert.deepEqual([shown.none, shown.period, shown.earlier, shown.next], [null, 'Үзүүлж буй хугацаа: 5-р сарын 2 – өнөөдөр', 'more', 1000]);
  assert.equal(shown.rows.length, 1);
  // The same orders asked for as the newest thousand are every order there is.
  const wider = list(full, { asked: 1000 });
  assert.deepEqual([wider.none, wider.period, wider.earlier, wider.next], [null, '', 'whole', null]);
  inEnglish(() => assert.equal(list(full, { lang: 'en' }).period, 'Showing: May 2 – today'));
});

test('none of the member\'s in a full read: none in this period, which is not none at all', () => {
  const shown = list(others(500, at(10, 8, 0)));
  assert.deepEqual([shown.cards, shown.rows, shown.none, shown.period, shown.earlier], [[], [], 'here', 'Үзүүлж буй хугацаа: 5-р сарын 10 – өнөөдөр', 'more']);
});

test('the widest read, still full: nothing earlier is shown, and nothing more is asked for', () => {
  const asked = ORDER_READS[ORDER_READS.length - 1];
  const shown = list(others(asked, at(1, 0, 0)), { asked });
  assert.deepEqual([shown.none, shown.earlier, shown.next], ['here', 'end', null]);
  assert.equal(shown.period, 'Үзүүлж буй хугацаа: 5-р сарын 1 – өнөөдөр');
});

test('each read asks for twice the last, from five hundred', () => {
  const full = (n: number) => others(n, at(1, 0, 0));
  assert.deepEqual([500, 1000, 2000, 4000].map(asked => list(full(asked), { asked }).next), [1000, 2000, 4000, 8000]);
});

test('a full read whose earliest key says no moment, or one still to come: recent orders, with no day named', () => {
  const junk = { ...others(499, at(2, 8, 0)), a_junk: { createdBy: GANZO } };
  assert.equal(list(junk).period, 'Сүүлийн үеийн захиалгыг үзүүлж байна.');
  const ahead = others(500, new Date(2026, 5, 1, 8, 0).getTime());
  assert.equal(list(ahead).period, 'Сүүлийн үеийн захиалгыг үзүүлж байна.');
  // Another device's clock may run a little ahead: its orders are today's, as far as that goes and no further.
  const today = 'Үзүүлж буй хугацаа: 5-р сарын 15 – өнөөдөр';
  assert.equal(list(others(500, NOW + 1)).period, today);
  assert.equal(list(others(500, NOW + CLOCK_SLACK_MS)).period, today);
  assert.equal(list(others(500, NOW + CLOCK_SLACK_MS + 1)).period, 'Сүүлийн үеийн захиалгыг үзүүлж байна.');
  // A year that is not this one is said.
  const old = others(500, new Date(2025, 8, 20, 8, 0).getTime());
  assert.equal(list(old).period, 'Үзүүлж буй хугацаа: 2025 оны 9-р сарын 20 – өнөөдөр');
});

// ---- An order's page ----

test('an order\'s page: the card in full, who it is for, how it is paid for and what was asked', () => {
  const shown = page(TABLE, { tables: TABLES });
  assert.ok(shown);
  assert.equal(shown.title, 'Гүйцэтгэсэн');
  assert.deepEqual([shown.card.onWay, shown.card.steps.map(s => s.state)], [false, ['reached', 'reached', 'reached', 'reached']]);
  assert.deepEqual(shown.card.facts.map(f => f.value), ['Өчигдөр · 18:05', 'Ресторанд ширээ · Цонхны дэргэд', 'Өчигдөр · 19:00']);
  assert.deepEqual(shown.who, [
    { key: 'name', label: 'Нэр', value: 'Тэмүүлэн' },
    { key: 'phone', label: 'Утасны дугаар', value: '99112233' },
    { key: 'payment', label: 'Төлбөр', value: 'Clubhouse-д төлөх' },
    { key: 'notes', label: 'Тайлбар', value: 'Халуун ногоогүй' },
  ]);
  assert.equal(shown.wantsTable, true);
  // The card is the list's own card of that order.
  assert.deepEqual(page(ACTIVE)?.card, list(RAW).cards[0]);
  assert.equal(page(ACTIVE)?.title, 'Идэвхтэй захиалга');
  assert.equal(page(ACTIVE)?.wantsTable, false);
});

test('an order\'s page says only what the order says', () => {
  const bare = page(order(at(15, 12, 40), 'cccc', { customerName: '', customerPhone: undefined, paymentMethod: 'cash', orderNotes: '   ' }));
  assert.deepEqual(bare?.who, []);
  assert.deepEqual(page(order(at(15, 12, 40), 'cccc', { paymentMethod: 'qpay' }))?.who.find(f => f.key === 'payment')?.value, 'QPay');
  assert.equal(page(order(at(9, 12, 40), 'cccc', { status: 'pending' }))?.title, 'Хүлээгдэж байна');
  assert.equal(page(order(at(9, 12, 40), 'cccc'))?.title, 'Төлөгдсөн');
  inEnglish(() => assert.equal(page(TABLE, { lang: 'en' })?.who[2].value, 'Pay at clubhouse'));
});

test('an order\'s page is the member\'s own order\'s: anybody else\'s, nobody\'s and none are not found', () => {
  assert.equal(page(THEIRS), null);
  assert.equal(page([ACTIVE[0], null]), null);
  assert.equal(page([ACTIVE[0], undefined]), null);
  assert.equal(page([ACTIVE[0], 'order']), null);
  assert.equal(page(order(at(15, 12, 40), 'cccc', { createdBy: null })), null);
  assert.equal(page(ACTIVE, { memberId: '' }), null);
  assert.ok(page(THEIRS, { memberId: GANZO }));
});

test('an id in an address: V1\'s keys, and nothing that could address anything else', () => {
  assert.equal(orderId('o_1796629000000_ab12'), 'o_1796629000000_ab12');
  assert.equal(orderId(ACTIVE[0]), ACTIVE[0]);
  // A key is sixty-four letters at most.
  assert.equal(orderId('x'.repeat(64)), 'x'.repeat(64));
  for (const v of ['', ' ', 'o_1/items', 'o_1.json', '../users', 'o_1?x', 'o 1', 'o_1#', 'захиалга', 'toString', 'constructor', 'x'.repeat(65), null, undefined, 7, {}, ['o_1']]) {
    assert.equal(orderId(v), null, String(v));
  }
});
