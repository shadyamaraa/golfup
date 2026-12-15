// packages/core/src/booking-money.js — a booked tee time's money, between a
// game's page and the club. V1's game page (src/app.js: renderGameView,
// bookingPriceDue, refreshBookingMoney, bookingSeatPlayers, bookingMoneyHTML)
// still carries these rules inline; the V2 app runs them from here. So this
// file keeps V1's own lines as they stood on 2026-12-07 — who asks, how
// often, whose seat is whose, what is written on the game, what the
// organiser is told — and checks the shared rules against them. Nothing here
// touches a database or the club's booking system: both are stand-ins that
// only write down what they were asked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MONEY_ASK_EVERY_MS, asksBookingMoney, clubTold, clubToldAt, bookingMoneyDue, bookingSeatPlayers, bookingMoneyUpdate,
  bookingMoneyLine, refreshBookingMoney,
} from '../packages/core/src/booking-money.js';
import { bookingPlayer, bookingQuoteOf, gamePlayerCount, sameQuote } from '../packages/core/src/booking-sync.js';
import { ensureArray, ensureGroups, isPlayerInGame } from '../packages/core/src/game-time.js';
import { memberName } from '../packages/core/src/member-record.js';

// ---- V1's own lines, as src/app.js and src/store.js had them on 2026-12-07 ----

/** renderGameView: whether the page asks at all — the condition in front of bookingPriceDue. */
function v1Asks(game, currentUser, now) {
  const isCreator = currentUser && game.createdBy === currentUser.id;
  const isJoined = currentUser && isPlayerInGame(game, currentUser.id);
  const gDateStr = `${game.date}T${(game.time || '00:00').padStart(5, '0')}`;
  const gDate = new Date(gDateStr).getTime();
  const isReadOnly = !isNaN(gDate) && (gDate + (1 * 60 * 60 * 1000)) < now;
  const isAdmin = currentUser?.role === 'admin';
  return !!(game.bookingId && !game.bookingCancelled && currentUser && (isCreator || isJoined || isAdmin)
    && (!isReadOnly || (!game.bookingPaid && !game.bookingQuote?.amount)));
}

/** bookingPriceDue: after how long the page asks — null = not yet. `checks` is its map of last questions. */
function v1PriceDue(checks, game, now) {
  const n = gamePlayerCount(game);
  const last = checks.get(game.id);
  if (last && last.n === n && now - last.at < 30000) return null;
  checks.set(game.id, { n, at: now });
  return last && last.n !== n ? 2500 : 0;
}

/** bookingSeatPlayers, with bookingPlayerOf: the game's players with their ids, from the page's map of members. */
const v1SeatPlayers = (game, allUsersMap, currentUser) =>
  ensureGroups(game.groups).flatMap(grp => ensureArray(grp)).filter(Boolean)
    .map((p) => {
      const u = allUsersMap[p.id] || (p.id === currentUser?.id ? currentUser : p);
      return { id: p.id, ...bookingPlayer(memberName(u) || '-', u?.phone) };
    });

/** store.js: markBookingPaid, markBookingUnpaid, saveBookingQuote — what each writes at games/{id}. */
function v1Store(now) {
  const written = {};
  return {
    written,
    markBookingPaid: (id, amount) => Object.assign(written, { bookingPaid: true, paidAt: new Date(now).toISOString(), paidAmount: amount || null }),
    markBookingUnpaid: () => Object.assign(written, { bookingPaid: false, paidAt: null, paidAmount: null }),
    saveBookingQuote: (id, quote) => Object.assign(written, { bookingQuote: quote }),
  };
}

/** refreshBookingMoney, up to where it paints: the two answers as Promise.allSettled hands them over. */
function v1Refresh(game, st, bk, players, store, now) {
  const s = st.status === 'fulfilled' ? st.value : null;
  const b = bk.status === 'fulfilled' ? bk.value : null;
  if (!s && (!b || game.bookingQuote?.amount)) return null;
  const quote = bookingQuoteOf(b, s, players);
  if (!quote) return null;
  if (s) {
    if (quote.allPaid && !game.bookingPaid) store.markBookingPaid(game.id, s.paidAmount || s.amount);
    else if (!quote.allPaid && game.bookingPaid) store.markBookingUnpaid(game.id);
  }
  if (!sameQuote(game.bookingQuote, quote)) store.saveBookingQuote(game.id, { ...quote, at: now });
  return quote;
}

const WORDS = { bookSeats: 'суудал', bookPaidSeats: 'төлсөн', bookRealPrice: 'MTBogd-ийн бодит үнэ', bookPriceChecking: 'Үнэ шалгаж байна…', bookPriceMember: 'гишүүний үнэ', bookPriceGuest: 'зочны үнэ' };
const t = (key) => WORDS[key];

/** bookingPriceText */
function v1PriceText(p) {
  if (!p?.total) return '';
  const total = `<strong style="color:var(--text-primary);">${Number(p.total).toLocaleString()}₮</strong>`;
  if (!p.seats || !p.unit) return total;
  const each = [p.unit, p.memberUnit].find(u => u && u * p.seats === p.total);
  return each ? `${total} (${p.seats} × ${each.toLocaleString()}₮)` : `${total} (${p.seats} ${t('bookSeats')})`;
}

/** bookingRateLabel */
function v1RateLabel(customerType) {
  return customerType === 'member' ? ` (${t('bookPriceMember')})`
    : customerType === 'guest' ? ` (${t('bookPriceGuest')})` : '';
}

/** bookingMoneyHTML: the organiser's money line. */
function v1MoneyHTML(game, quote = game.bookingQuote) {
  if (quote?.amount) {
    const rate = !quote.unit || !(quote.seats > 1) ? v1RateLabel(quote.customerType) : '';
    const paid = quote.paidSeats != null && quote.seats ? ` · ${t('bookPaidSeats')} ${quote.paidSeats}/${quote.seats}` : '';
    return `${t('bookRealPrice')}: ${v1PriceText({ total: quote.amount, unit: quote.unit, memberUnit: quote.memberUnit, seats: quote.seats })}${rate}${paid}`;
  }
  if (game.bookingPaid && game.paidAmount) {
    return `${t('bookRealPrice')}: <strong style="color:var(--text-primary);">${Number(game.paidAmount).toLocaleString()}₮</strong>`;
  }
  return `<span class="loading-spinner" style="width:14px; height:14px; display:inline-block; vertical-align:middle; margin-right:4px;"></span>${t('bookPriceChecking')}`;
}

/** What bookingMoneyLine says, written the way V1's page writes it. */
function asV1Writes(line) {
  if (!line) return v1MoneyHTML({});
  const total = `<strong style="color:var(--text-primary);">${line.total.toLocaleString()}₮</strong>`;
  const split = !line.split ? '' : line.split.each ? ` (${line.split.seats} × ${line.split.each.toLocaleString()}₮)` : ` (${line.split.seats} ${t('bookSeats')})`;
  const rate = line.rate ? ` (${t(line.rate === 'member' ? 'bookPriceMember' : 'bookPriceGuest')})` : '';
  const paid = line.paid ? ` · ${t('bookPaidSeats')} ${line.paid.seats}/${line.paid.of}` : '';
  return `${t('bookRealPrice')}: ${total}${split}${rate}${paid}`;
}

// ---- The members, the games and the club's answers ----

const TEE = new Date('2026-12-08T10:10:00').getTime();
const NOW = TEE - 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

const me = { id: 'u_me', username: 'Temuulen', firstName: 'Тэмүүлэн', lastName: 'Бат', role: 'user', status: 'active', phone: '99112233' };
const PEOPLE = {
  u_me: me,
  u_org: { id: 'u_org', username: 'Enkhbat', firstName: 'Энхбат', lastName: 'Дорж', phone: '88001122' },
  u_b: { id: 'u_b', username: 'Bold', firstName: 'Болд', lastName: "О'Нил", phone: '95556677' },
  u_c: { id: 'u_c', username: 'Saraa', fullName: 'Сараа' },                       // no phone on record
  u_w: { id: 'u_w', username: 'Waiter', firstName: 'Хүлээгч', phone: '90001111' },
};
const esc = (str) => String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const entry = (id, joinedAt = 1) => ({ id, name: esc(memberName(PEOPLE[id]) || '-'), joinedAt });

const game = (more = {}) => ({
  id: 'g1', createdBy: 'u_org', creatorName: 'Enkhbat', date: '2026-12-08', time: '10:10', location: 'Sky Resort Golf Club',
  groupSize: 4, holes: 'full18', format: 'stroke', status: 'open',
  groups: [[entry('u_org'), entry('u_me')]], waitingList: [],
  bookingId: 'bk-501', bookingCode: 'K7Q2M', bookingSlotId: 's-1010-1', booking: { status: 'confirmed', source: 'app' },
  ...more,
});

// The club's answers, in the shape they came back in on 2026-11-16 (scripts/test-booking-sync.mjs).
const seat = (id, amount, paid = false) => ({ name: memberName(PEOPLE[id]), phone: PEOPLE[id].phone || '', amount, paid, paidAt: null, paymentMethod: null });
const statusOf = (players, over = {}) => ({
  paymentStatus: 'pending', amount: players.reduce((n, s) => n + s.amount, 0),
  playerCount: players.length, paidSeats: players.filter(s => s.paid).length,
  balanceDue: players.filter(s => !s.paid).reduce((n, s) => n + s.amount, 0),
  players: players.map((s, index) => ({ index, ...s })), customerType: 'guest', ...over,
});
const recordOf = (players, over = {}) => ({
  bookingId: 'bk-501', bookingCode: 'K7Q2M', status: 'confirmed', date: '2026-12-08', time: '10:10',
  greenFeeUnitPrice: 380000, greenFeeMemberUnitPrice: 300000, playerCount: players.length,
  greenFeePrice: players.reduce((n, s) => n + s.amount, 0), ...over,
});
const TWO = [seat('u_org', 300000), seat('u_me', 380000)];
/** The quote a game holds once the club has been asked about TWO, as the database gives it back: no nulls, no empty maps. */
const savedQuote = (over = {}) => ({
  amount: 680000, unit: 380000, memberUnit: 300000, seats: 2, customerType: 'guest', paidSeats: 0, balanceDue: 680000,
  due: { u_org: 300000, u_me: 380000 }, at: NOW - 5000, ...over,
});

const clone = (v) => JSON.parse(JSON.stringify(v));
const settled = (value) => (value === undefined ? { status: 'rejected', reason: new Error('502') } : { status: 'fulfilled', value });

// ---- Who asks ----

test('who asks, and until when, is V1\'s rule — for every viewer, booking and hour', () => {
  const viewers = [
    null,
    { id: 'u_maker', role: 'user' },               // made the game, and does not play in it
    { id: 'u_org', role: 'user' },                 // seated
    me,                                            // seated
    PEOPLE.u_w,                                    // waiting
    { id: 'u_x', role: 'user' },                   // has nothing to do with it
    { id: 'u_adm', role: 'admin' },
  ];
  const times = [TEE - HOUR, TEE + 1, TEE + HOUR, TEE + HOUR + 1, TEE + 30 * HOUR];
  let seen = 0;
  for (const bookingId of [undefined, 'bk-501', 5012]) {
    for (const bookingCancelled of [undefined, false, true]) {
      for (const bookingPaid of [undefined, false, true]) {
        for (const bookingQuote of [undefined, { due: { u_me: 1 } }, savedQuote()]) {
          for (const viewer of viewers) {
            for (const now of times) {
              const g = game({ createdBy: 'u_maker', bookingId, bookingCancelled, bookingPaid, bookingQuote, waitingList: [entry('u_w')] });
              assert.equal(asksBookingMoney(g, viewer, now), v1Asks(g, viewer, now), JSON.stringify({ bookingId, bookingCancelled, bookingPaid, viewer: viewer?.id, now: now - TEE }));
              seen += 1;
            }
          }
        }
      }
    }
  }
  assert.equal(seen, 3 * 3 * 3 * 3 * 7 * 5);
});

test('who asks, said out: the organiser, a player, one who waits, an admin — and nobody else', () => {
  const g = game({ createdBy: 'u_maker', waitingList: [entry('u_w')] });
  assert.equal(asksBookingMoney(g, { id: 'u_maker' }, NOW), true, 'the organiser, playing in it or not');
  assert.equal(asksBookingMoney(g, me, NOW), true);
  assert.equal(asksBookingMoney(g, PEOPLE.u_w, NOW), true);
  assert.equal(asksBookingMoney(g, { id: 'u_adm', role: 'admin' }, NOW), true);
  assert.equal(asksBookingMoney(g, { id: 'u_x', role: 'user' }, NOW), false);
  assert.equal(asksBookingMoney(g, null, NOW), false);
  assert.equal(asksBookingMoney(g, {}, NOW), false);
  // No booking, or one the club has cancelled: there is nothing to ask about.
  assert.equal(asksBookingMoney(game({ bookingId: undefined }), me, NOW), false);
  assert.equal(asksBookingMoney(game({ bookingCancelled: true }), me, NOW), false);
  assert.equal(asksBookingMoney(null, me, NOW), false);
});

test('a game that has locked is asked only while it has no price at all', () => {
  const locked = TEE + HOUR + 1;
  assert.equal(asksBookingMoney(game(), me, TEE + HOUR), true, 'the roster is open up to the hour');
  assert.equal(asksBookingMoney(game(), me, locked), true, 'no price yet: still asked');
  assert.equal(asksBookingMoney(game({ bookingQuote: savedQuote() }), me, locked), false);
  assert.equal(asksBookingMoney(game({ bookingPaid: true, paidAmount: 680000 }), me, locked), false);
  // A quote with no total is not a price.
  assert.equal(asksBookingMoney(game({ bookingQuote: { due: { u_me: 380000 } } }), me, locked), true);
});

// ---- How often ----

test('with the same players it is V1\'s rule: the first look asks, then once in 30 seconds', () => {
  const g = game();
  const checks = new Map();
  let last = null;
  const told = clubTold(g);
  for (const sec of [0, 0.001, 1, 29.999, 30, 30.5, 59.9, 60, 61, 200, 200.1, 229.9, 230.001]) {
    const now = NOW + sec * 1000;
    const v1 = v1PriceDue(checks, g, now);
    const due = bookingMoneyDue(last, told, now);
    assert.equal(due, v1 !== null, `at ${sec} s`);
    assert.ok(v1 === null || v1 === 0, 'with the players unchanged V1 never waits');
    if (due) last = { told, at: now };
  }
  assert.equal(MONEY_ASK_EVERY_MS, 30000);
});

test('on purpose, not V1\'s: the club is asked when it has been given the players, not a moment after the roster changed', () => {
  const before = game({ bookingLog: { '-Oa1': { at: 1, event: 'players_sync_ok', by: 'u_org', detail: 2 } } });
  const last = { told: clubTold(before), at: NOW };

  // Another player takes a seat. V1 asks two and a half seconds later, whether or not the club has the list by then.
  const joined = { ...before, groups: [[entry('u_org'), entry('u_me'), entry('u_b')]] };
  const checks = new Map([['g1', { n: 2, at: NOW }]]);
  assert.equal(v1PriceDue(checks, joined, NOW + 400), 2500);
  // Here the roster alone asks nothing: the club has not been told yet.
  assert.equal(bookingMoneyDue(last, clubTold(joined), NOW + 400), false);

  // The list reaches the club, and the line saying so reaches the page: asked at once.
  const told = { ...joined, bookingLog: { ...joined.bookingLog, '-Oa2': { at: 2, event: 'players_sync_ok', by: 'u_b', detail: 3 } } };
  assert.equal(bookingMoneyDue(last, clubTold(told), NOW + 1900), true);
  // V1, having asked for this number of players already, lets the line go by.
  assert.equal(v1PriceDue(checks, told, NOW + 1900), null);

  // A list that did not get there changes nothing at the club: nothing new to ask.
  const failed = { ...joined, bookingLog: { ...joined.bookingLog, '-Oa2': { at: 2, event: 'players_sync_failed', by: 'u_b', error: '502' } } };
  assert.equal(bookingMoneyDue(last, clubTold(failed), NOW + 1900), false);
  // …until the half minute is up, as ever.
  assert.equal(bookingMoneyDue(last, clubTold(failed), NOW + 30000), true);
});

test('a swap leaves the number of players as it was: V1 does not ask again, the list reaching the club does', () => {
  const before = game({ bookingLog: { a: { at: 1, event: 'players_sync_ok', detail: 2 } } });
  const swapped = { ...before, groups: [[entry('u_org'), entry('u_w')]], bookingLog: { ...before.bookingLog, b: { at: 2, event: 'players_sync_ok', detail: 2 } } };
  const checks = new Map([['g1', { n: 2, at: NOW }]]);
  assert.equal(v1PriceDue(checks, swapped, NOW + 3000), null);
  assert.equal(bookingMoneyDue({ told: clubTold(before), at: NOW }, clubTold(swapped), NOW + 3000), true);
});

test('a clock set back does not silence the question', () => {
  assert.equal(bookingMoneyDue({ told: '', at: NOW }, '', NOW - 1), true);
  assert.equal(bookingMoneyDue({ told: '', at: NOW }, '', NOW), false);
  assert.equal(bookingMoneyDue(null, '', NOW), true);
  assert.equal(bookingMoneyDue(undefined, 'x', NOW), true);
});

test('the last list the club took is read from the booking log, whatever else is on it', () => {
  assert.equal(clubTold(game()), '');
  assert.equal(clubTold(null), '');
  assert.equal(clubTold(game({ bookingLog: 'junk' })), '');
  const log = {
    '-Oa3': { at: 3, event: 'players_sync_failed', by: 'u_me', error: '502' },
    '-Oa1': { at: 1, event: 'players_sync_ok', by: 'u_org', detail: 1 },
    '-Oa2': { at: 2, event: 'players_sync_ok', by: 'u_me', detail: 2 },
    '-Oa0': { at: 0, event: 'booked', by: 'u_org' },
    '-Oa4': null,
    '-Oa5': 'players_sync_ok',
  };
  assert.equal(clubTold(game({ bookingLog: log })), '-Oa2');
  // A list that failed afterwards does not undo that the club has the one before it.
  assert.equal(clubTold(game({ bookingLog: { ...log, '-Oa6': { at: 6, event: 'players_sync_failed' } } })), '-Oa2');
  assert.equal(clubTold(game({ bookingLog: { ...log, '-Oa7': { at: 7, event: 'players_sync_ok', detail: 3 } } })), '-Oa7');
  // It is the greatest key, in whatever order the lines are handed over.
  assert.equal(clubTold(game({ bookingLog: { '-Ob2': { event: 'players_sync_ok' }, '-Ob1': { event: 'players_sync_ok' } } })), '-Ob2');
});

test('when the club last took a list is the latest time on such a line', () => {
  assert.equal(clubToldAt(game()), 0);
  assert.equal(clubToldAt(null), 0);
  assert.equal(clubToldAt(game({ bookingLog: 'junk' })), 0);
  const log = {
    '-Oa1': { at: 1000, event: 'players_sync_ok', by: 'u_org', detail: 1 },
    '-Oa2': { at: 3000, event: 'players_sync_ok', by: 'u_me', detail: 2 },
    '-Oa3': { at: 5000, event: 'players_sync_failed', by: 'u_me', error: '502' },
    '-Oa4': { at: 7000, event: 'confirm_ok' },
    '-Oa5': null,
    '-Oa6': 'players_sync_ok',
    '-Oa7': { event: 'players_sync_ok' },
    '-Oa8': { at: 'soon', event: 'players_sync_ok' },
  };
  // Not a list that failed, not another kind of line, not a line with no time on it.
  assert.equal(clubToldAt(game({ bookingLog: log })), 3000);
  // A phone whose clock runs behind writes a later line with an earlier time: the latest time stands.
  assert.equal(clubToldAt(game({ bookingLog: { ...log, '-Oa9': { at: 2000, event: 'players_sync_ok' } } })), 3000);
  assert.equal(clubToldAt(game({ bookingLog: { ...log, '-Oa9': { at: 9000, event: 'players_sync_ok' } } })), 9000);
  assert.equal(clubToldAt(game({ bookingLog: { '-Ob1': { at: 0, event: 'players_sync_ok' } } })), 0);
  // It is a number, whatever the line's time was written as.
  assert.equal(clubToldAt(game({ bookingLog: { '-Ob1': { at: '4000', event: 'players_sync_ok' } } })), 4000);
});

// ---- Whose seat is whose ----

test('the players the seats are matched to are V1\'s: each by their own record, or the name the game carries', () => {
  const rosters = [
    [[entry('u_org'), entry('u_me')]],
    [[entry('u_org'), entry('u_b'), entry('u_c'), entry('u_me')], [entry('u_w')]],
    [[entry('u_org'), { id: 'u_gone', name: 'Гараад явсан', joinedAt: 3 }]],
    [[]],
    // As the database hands a roster back once its keys have gaps.
    { 0: { 0: entry('u_org'), 2: entry('u_me') }, 2: [entry('u_b')] },
    [[entry('u_org'), null, entry('u_me')]],
  ];
  for (const groups of rosters) {
    const g = game({ groups });
    assert.deepEqual(bookingSeatPlayers(g, PEOPLE), v1SeatPlayers(g, PEOPLE, me));
    assert.deepEqual(bookingSeatPlayers(g, {}), v1SeatPlayers(g, {}, null));
    assert.deepEqual(bookingSeatPlayers(g), v1SeatPlayers(g, {}, null));
  }
  assert.deepEqual(bookingSeatPlayers(game(), PEOPLE), [
    { id: 'u_org', name: 'Энхбат Дорж', phone: '88001122' },
    { id: 'u_me', name: 'Тэмүүлэн Бат', phone: '99112233' },
  ]);
  // A member with no phone on record is named only; nobody's phone is made up.
  assert.deepEqual(bookingSeatPlayers(game({ groups: [[entry('u_c')]] }), PEOPLE), [{ id: 'u_c', name: 'Сараа' }]);
});

// ---- What the answer changes ----

/** Every way the two questions can come back, against every state the game can be in. */
function everyAnswer() {
  const paidUp = statusOf([seat('u_org', 300000, true), seat('u_me', 380000, true)], { paymentStatus: 'paid', paidAmount: 680000 });
  const statuses = [
    undefined,                                                   // the question went unanswered
    null,                                                        // answered with nothing
    statusOf(TWO),
    statusOf([seat('u_org', 300000, true), seat('u_me', 380000)]),
    paidUp,
    { ...paidUp, paidAmount: undefined },                         // paid, and only the total says how much
    statusOf(TWO, { paymentStatus: 'PAID' }),
    statusOf([seat('u_org', 300000)], { customerType: 'member' }),
    { paymentStatus: 'pending' },                                 // answers, and names no price
    { amount: 500000, playerCount: 2, paymentStatus: 'pending' }, // a booking from the flat-price days
  ];
  const records = [undefined, null, recordOf(TWO), recordOf(TWO, { greenFeeUnitPrice: null, greenFeePrice: 500000 }), { bookingId: 'bk-501' }];
  const games = [
    game(),
    game({ bookingQuote: savedQuote() }),
    game({ bookingQuote: savedQuote({ paidSeats: 1, balanceDue: 380000, paid: { u_org: true } }) }),
    game({ bookingQuote: savedQuote(), bookingPaid: true, paidAt: '2026-12-07T01:00:00.000Z', paidAmount: 680000 }),
    game({ bookingPaid: true, paidAmount: 680000 }),
    game({ bookingPaid: false }),
    game({ bookingQuote: { due: { u_me: 380000 } } }),
  ];
  const out = [];
  for (const g of games) for (const s of statuses) for (const b of records) out.push({ g, s, b });
  return out;
}

test('what is written on the game is what V1 writes, for every answer the club can give', () => {
  let wrote = 0;
  let quiet = 0;
  for (const { g, s, b } of everyAnswer()) {
    const players = bookingSeatPlayers(g, PEOPLE);
    const store = v1Store(NOW);
    const v1Quote = v1Refresh(g, settled(s), settled(b), v1SeatPlayers(g, PEOPLE, me), store, NOW);
    const update = bookingMoneyUpdate(clone(g), s, b, players, NOW);
    const label = JSON.stringify({ quote: g.bookingQuote, paid: g.bookingPaid, s, b });
    if (v1Quote === null) {
      assert.equal(update, null, label);
      assert.deepEqual(store.written, {}, label);
      continue;
    }
    assert.deepEqual(update.quote, v1Quote, label);
    assert.deepEqual(update.fields ?? {}, store.written, label);
    if (update.fields) wrote += 1; else quiet += 1;
  }
  // Each of the three outcomes is among them: something to write, nothing new, nothing to go by.
  const nothing = everyAnswer().length - wrote - quiet;
  assert.ok(wrote >= 200 && quiet >= 2 && nothing >= 50, `${wrote} written, ${quiet} already said, ${nothing} with nothing to go by`);
});

test('the quote: the total, what it is made of, who has paid and what each owes — and no phone number', () => {
  const update = bookingMoneyUpdate(game(), statusOf([seat('u_org', 300000, true), seat('u_me', 380000)]), recordOf(TWO), bookingSeatPlayers(game(), PEOPLE), NOW);
  assert.deepEqual(update.fields, {
    bookingQuote: {
      amount: 680000, unit: 380000, memberUnit: 300000, seats: 2, customerType: 'guest',
      paidSeats: 1, balanceDue: 380000, allPaid: false,
      paid: { u_org: true }, due: { u_org: 300000, u_me: 380000 }, at: NOW,
    },
  });
  // The game's record is read by every phone: the players' numbers stay out of it.
  assert.doesNotMatch(JSON.stringify(update), /99112233|88001122/);
});

test('the same answer twice writes nothing the second time, whatever the database dropped in between', () => {
  const g = game();
  const first = bookingMoneyUpdate(g, statusOf(TWO), recordOf(TWO), bookingSeatPlayers(g, PEOPLE), NOW);
  // The database keeps no null and no empty map.
  const kept = clone(first.fields.bookingQuote);
  for (const [k, v] of Object.entries(kept)) if (v === null || (typeof v === 'object' && !Object.keys(v).length)) delete kept[k];
  assert.equal('paid' in kept, false);
  const again = bookingMoneyUpdate({ ...g, bookingQuote: kept }, statusOf(TWO), recordOf(TWO), bookingSeatPlayers(g, PEOPLE), NOW + 60000);
  assert.equal(again.fields, null);
  assert.deepEqual(again.quote, first.quote);
});

test('the paid flag follows the club both ways', () => {
  const players = bookingSeatPlayers(game(), PEOPLE);
  const paidUp = statusOf([seat('u_org', 300000, true), seat('u_me', 380000, true)], { paymentStatus: 'paid', paidAmount: 680000 });
  const paid = bookingMoneyUpdate(game({ bookingQuote: savedQuote() }), paidUp, recordOf(TWO), players, NOW);
  assert.equal(paid.fields.bookingPaid, true);
  assert.equal(paid.fields.paidAt, new Date(NOW).toISOString());
  assert.equal(paid.fields.paidAmount, 680000);
  assert.equal(paid.fields.bookingQuote.allPaid, true);
  assert.deepEqual(paid.fields.bookingQuote.paid, { u_org: true, u_me: true });

  // Already known to be paid: the flag is left alone.
  const known = bookingMoneyUpdate(game({ bookingQuote: paid.fields.bookingQuote, bookingPaid: true, paidAmount: 680000 }), paidUp, recordOf(TWO), players, NOW + 1);
  assert.equal(known.fields, null);

  // Another player joins a booking that was paid in full: their seat is not.
  const three = [seat('u_org', 300000, true), seat('u_me', 380000, true), seat('u_b', 380000)];
  const g3 = game({ groups: [[entry('u_org'), entry('u_me'), entry('u_b')]], bookingQuote: paid.fields.bookingQuote, bookingPaid: true, paidAt: 'x', paidAmount: 680000 });
  const back = bookingMoneyUpdate(g3, statusOf(three), recordOf(three), bookingSeatPlayers(g3, PEOPLE), NOW + 2);
  assert.deepEqual({ bookingPaid: back.fields.bookingPaid, paidAt: back.fields.paidAt, paidAmount: back.fields.paidAmount }, { bookingPaid: false, paidAt: null, paidAmount: null });
  assert.deepEqual(back.fields.bookingQuote.due, { u_org: 300000, u_me: 380000, u_b: 380000 });
  assert.equal(back.fields.bookingQuote.paidSeats, 2);
});

test('without the payment status the paid flag is never touched, and a price is only filled in where there is none', () => {
  const players = bookingSeatPlayers(game(), PEOPLE);
  // No price on the game: the booking's record gives one.
  const filled = bookingMoneyUpdate(game({ bookingPaid: true, paidAmount: 1 }), undefined, recordOf(TWO), players, NOW);
  assert.deepEqual(Object.keys(filled.fields), ['bookingQuote']);
  assert.equal(filled.fields.bookingQuote.amount, 680000);
  assert.deepEqual(filled.fields.bookingQuote.due, {});
  // A price already there: the record alone has nothing new to say.
  assert.equal(bookingMoneyUpdate(game({ bookingQuote: savedQuote() }), undefined, recordOf(TWO), players, NOW), null);
  // Neither answered, or an answer that names no price.
  assert.equal(bookingMoneyUpdate(game(), undefined, undefined, players, NOW), null);
  assert.equal(bookingMoneyUpdate(game(), null, null, players, NOW), null);
  assert.equal(bookingMoneyUpdate(game(), { paymentStatus: 'pending' }, { bookingId: 'bk-501' }, players, NOW), null);
  assert.equal(bookingMoneyUpdate(game(), 'junk', 7, players, NOW), null);
});

// ---- What the organiser is told ----

test('the organiser\'s line says what V1\'s says, for every quote', () => {
  const quotes = [
    undefined,
    savedQuote(),
    savedQuote({ amount: 760000, due: {} }),                                     // two guests: 2 × 380,000
    savedQuote({ amount: 600000 }),                                              // two members: 2 × 300,000
    savedQuote({ paidSeats: 1 }),
    savedQuote({ paidSeats: undefined }),
    savedQuote({ amount: 380000, seats: 1, customerType: 'guest' }),
    savedQuote({ amount: 300000, seats: 1, customerType: 'member', paidSeats: 1 }),
    savedQuote({ amount: 300000, seats: 1, customerType: 'vip' }),
    savedQuote({ amount: 300000, seats: 1, customerType: undefined }),
    savedQuote({ amount: 500000, unit: undefined, memberUnit: undefined, seats: 2, customerType: 'member' }),   // flat price
    savedQuote({ amount: 500000, unit: undefined, memberUnit: undefined, seats: undefined, paidSeats: 0 }),
    savedQuote({ amount: 1060000, seats: 3, customerType: 'member' }),           // members and guests together
    savedQuote({ amount: 1140000, memberUnit: undefined, seats: 3 }),
    { due: { u_me: 380000 } },
    { amount: 0 },
  ];
  for (const bookingQuote of quotes) {
    for (const more of [{}, { bookingPaid: true, paidAmount: 680000 }, { bookingPaid: true }, { bookingPaid: false, paidAmount: 680000 }]) {
      const g = game({ bookingQuote, ...more });
      assert.equal(asV1Writes(bookingMoneyLine(g)), v1MoneyHTML(g), JSON.stringify({ bookingQuote, ...more }));
    }
  }
});

test('the organiser\'s line, said out', () => {
  assert.equal(bookingMoneyLine(game()), null);
  assert.equal(bookingMoneyLine(null), null);
  assert.deepEqual(bookingMoneyLine(game({ bookingQuote: savedQuote({ amount: 760000, paidSeats: 1 }) })), {
    total: 760000, split: { seats: 2, each: 380000 }, rate: null, paid: { seats: 1, of: 2 },
  });
  // Members and guests on one booking: only how many seats.
  assert.deepEqual(bookingMoneyLine(game({ bookingQuote: savedQuote() })), {
    total: 680000, split: { seats: 2, each: null }, rate: null, paid: { seats: 0, of: 2 },
  });
  // The booker alone: whose rate it is.
  assert.deepEqual(bookingMoneyLine(game({ bookingQuote: savedQuote({ amount: 300000, seats: 1, customerType: 'member' }) })), {
    total: 300000, split: { seats: 1, each: 300000 }, rate: 'member', paid: { seats: 0, of: 1 },
  });
  // Paid before the app kept a quote: what was paid is the price.
  assert.deepEqual(bookingMoneyLine(game({ bookingPaid: true, paidAmount: '680000' })), { total: 680000, split: null, rate: null, paid: null });
});

// ---- Asking ----

/**
 * A club, the members' records and a database that only keep what they are
 * given. `status` and `record` are what the club answers (undefined: that
 * question goes unanswered); `db` is the game as the database holds it.
 */
function world(given = {}) {
  // A question named here as undefined is one that goes unanswered — not one left to the usual answer.
  const status = 'status' in given ? given.status : statusOf(TWO);
  const record = 'record' in given ? given.record : recordOf(TWO);
  const { db = game(), people = PEOPLE, fail = {}, onAsk = null } = given;
  const calls = { asked: [], peopleAsked: [], loaded: 0, saved: [] };
  const state = { db: db ? clone(db) : null };
  const io = {
    askClub: async (bookingId) => {
      calls.asked.push(bookingId);
      if (onAsk) onAsk(state);
      if (fail.club) throw new Error('fetch failed');
      return { status: status ?? null, booking: record ?? null };
    },
    bookingPeople: async (ids) => {
      calls.peopleAsked.push(ids);
      if (fail.people) throw new Error('permission_denied at /userPrivate');
      return Object.fromEntries(ids.filter(id => people[id]).map(id => [id, people[id]]));
    },
    loadGame: async () => {
      calls.loaded += 1;
      if (fail.load) throw new Error('offline');
      return state.db && state.db.status !== 'deleted' ? clone(state.db) : null;
    },
    saveMoney: (id, fields) => {
      calls.saved.push({ id, fields });
      if (fail.save === 'throws') throw new Error('bad path');
      if (fail.save) return Promise.reject(new Error('permission_denied'));
      Object.assign(state.db, clone(fields));
      return Promise.resolve();
    },
  };
  return { io, calls, state };
}
const ask = (w, g = game(), more = {}) => refreshBookingMoney({ io: w.io, game: g, now: () => NOW, ...more });

test('asking: the club is asked about the game\'s booking, and its answer is kept on the game in one write', async () => {
  const w = world();
  assert.equal(await ask(w), 'asked');
  assert.deepEqual(w.calls.asked, ['bk-501']);
  assert.deepEqual(w.calls.peopleAsked, [['u_org', 'u_me']]);
  assert.equal(w.calls.saved.length, 1);
  assert.equal(w.calls.saved[0].id, 'g1');
  assert.deepEqual(Object.keys(w.calls.saved[0].fields), ['bookingQuote']);
  assert.deepEqual(w.calls.saved[0].fields.bookingQuote.due, { u_org: 300000, u_me: 380000 });
  assert.equal(w.calls.saved[0].fields.bookingQuote.at, NOW);
  // Asked again with nothing changed at the club: nothing is written.
  assert.equal(await ask(w, clone(w.state.db)), 'asked');
  assert.equal(w.calls.saved.length, 1);
});

test('asking: what is written is V1\'s, end to end', async () => {
  for (const { g, s, b } of everyAnswer()) {
    const w = world({ status: s, record: b, db: g });
    const out = await ask(w, g);
    const store = v1Store(NOW);
    v1Refresh(g, settled(s ?? undefined), settled(b ?? undefined), v1SeatPlayers(g, PEOPLE, me), store, NOW);
    const label = JSON.stringify({ quote: g.bookingQuote, paid: g.bookingPaid, s, b });
    assert.deepEqual(w.calls.saved.map(x => x.fields), Object.keys(store.written).length ? [store.written] : [], label);
    assert.equal(out, s && typeof s === 'object' ? 'asked' : 'unanswered', label);
  }
});

test('asking: paid in full, the flag and the quote go in the same write', async () => {
  const paidUp = statusOf([seat('u_org', 300000, true), seat('u_me', 380000, true)], { paymentStatus: 'paid', paidAmount: 680000 });
  const w = world({ status: paidUp, db: game({ bookingQuote: savedQuote() }) });
  assert.equal(await ask(w, game({ bookingQuote: savedQuote() })), 'asked');
  assert.equal(w.calls.saved.length, 1);
  assert.deepEqual(Object.keys(w.calls.saved[0].fields).sort(), ['bookingPaid', 'bookingQuote', 'paidAmount', 'paidAt']);
});

test('asking: decided on the game as the database holds it, not as the page saw it', async () => {
  // Another phone has written the same answer since this page was drawn.
  const seen = game();
  const w = world({ db: game({ bookingQuote: savedQuote() }) });
  assert.equal(await ask(w, seen), 'asked');
  assert.deepEqual(w.calls.saved, []);

  // A player joined while the club was being asked, and the club already has them: their seat is theirs by
  // the name the game carries, though their record was not among those read.
  const three = [...TWO, seat('u_c', 380000)];
  const joined = world({
    status: statusOf(three), record: recordOf(three),
    onAsk: (state) => { state.db.groups = [[entry('u_org'), entry('u_me'), entry('u_c')]]; },
  });
  assert.equal(await ask(joined, seen), 'asked');
  assert.deepEqual(joined.calls.peopleAsked, [['u_org', 'u_me']]);
  assert.deepEqual(joined.calls.saved[0].fields.bookingQuote.due, { u_org: 300000, u_me: 380000, u_c: 380000 });
});

test('asking: nothing is written for a game that is no longer the one asked about', async () => {
  const cases = {
    gone: (state) => { state.db = null; },
    deleted: (state) => { state.db.status = 'deleted'; },
    cancelled: (state) => { state.db.bookingCancelled = true; },
    unbooked: (state) => { delete state.db.bookingId; },
    'another booking': (state) => { state.db.bookingId = 'bk-777'; },
  };
  for (const [name, onAsk] of Object.entries(cases)) {
    const w = world({ onAsk });
    assert.equal(await ask(w), 'stale', name);
    assert.deepEqual(w.calls.saved, [], name);
  }
  // A booking id is the same booking whether the database gave it back as a number or as text.
  const numbered = world({ db: game({ bookingId: 5012 }) });
  assert.equal(await ask(numbered, game({ bookingId: '5012' })), 'asked');
  assert.equal(numbered.calls.saved.length, 1);
});

test('asking: a newer question takes over from one still waiting for its answer', async () => {
  let latest = true;
  const w = world({ onAsk: () => { latest = false; } });
  assert.equal(await ask(w, game(), { isLatest: () => latest }), 'stale');
  assert.deepEqual(w.calls.saved, []);
});

test('asking: a game with no booking the club holds is not asked about', async () => {
  for (const g of [game({ bookingId: undefined }), game({ bookingCancelled: true })]) {
    const w = world({ db: g });
    assert.equal(await ask(w, g), 'stale');
    assert.deepEqual(w.calls, { asked: [], peopleAsked: [], loaded: 0, saved: [] });
  }
});

test('asking: when the club cannot say who has paid, at most a missing price is filled in', async () => {
  // Neither question answered: nothing is read further, nothing written.
  const dead = world({ status: undefined, record: undefined });
  assert.equal(await ask(dead), 'unanswered');
  assert.deepEqual([dead.calls.loaded, dead.calls.saved], [0, []]);
  const refused = world({ fail: { club: true } });
  assert.equal(await ask(refused), 'unanswered');
  assert.deepEqual([refused.calls.loaded, refused.calls.saved], [0, []]);

  // Only the booking's record: a game with no price gets one, and is still owed who has paid.
  const half = world({ status: undefined });
  assert.equal(await ask(half), 'unanswered');
  assert.equal(half.calls.saved.length, 1);
  assert.deepEqual(Object.keys(half.calls.saved[0].fields), ['bookingQuote']);
  assert.deepEqual(half.calls.saved[0].fields.bookingQuote.due, {});
  // A game that has a price already is left as it is.
  const priced = world({ status: undefined, db: game({ bookingQuote: savedQuote() }) });
  assert.equal(await ask(priced, game({ bookingQuote: savedQuote() })), 'unanswered');
  assert.deepEqual(priced.calls.saved, []);
});

test('asking: if the players\' records cannot be read, nothing is written — a seat is not matched on a guess', async () => {
  const w = world({ fail: { people: true } });
  assert.equal(await ask(w), 'unanswered');
  assert.deepEqual([w.calls.loaded, w.calls.saved], [0, []]);
});

test('asking: if the game cannot be read again, nothing is written', async () => {
  const w = world({ fail: { load: true } });
  assert.equal(await ask(w), 'unanswered');
  assert.deepEqual(w.calls.saved, []);
});

test('asking: a write that is refused, or that throws, does not undo the answer', async () => {
  for (const save of [true, 'throws']) {
    const w = world({ fail: { save } });
    assert.equal(await ask(w), 'asked');
    assert.equal(w.calls.saved.length, 1);
  }
});
