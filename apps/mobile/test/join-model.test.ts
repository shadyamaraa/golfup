import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Game } from '../src/data/games.ts';
import { setLang, t } from '../src/i18n/index.ts';
import { LOCK_AFTER_MS, gamePage } from '../src/play/game-model.ts';
import { SUMMARY_SQUARES, feeOf, joinPage, refusalText } from '../src/play/join-model.ts';

const at = (iso: string) => new Date(iso).getTime();
const before = at('2026-05-15T08:00:00');   // the morning before the game
const tee = at('2026-05-19T14:00:00');

const P = (id: string, name = id) => ({ id, name });
const me = { id: 'me' };
const game = (over: Partial<Game> = {}): Game => ({
  id: 'g1', date: '2026-05-19', time: '14:00', location: 'Mt Bogd Golf Club',
  createdBy: 'org', creatorName: 'Энхбат', groupSize: 4, bookingId: 5512,
  groups: [[P('org', 'Энхбат'), P('a', 'Анар'), P('b', 'Болд')]],
  ...over,
});
type Ctx = Parameters<typeof joinPage>[1];
const page = (g: Game, over: Partial<Ctx> = {}) => joinPage(g, { viewer: me, now: before, t, ...over });

// ---- The seat's price ----

test('the price while the club is being asked, and when it could not be', () => {
  assert.deepEqual(feeOf(undefined), { state: 'asking' });
  assert.deepEqual(feeOf('failed'), { state: 'unknown' });
  // The club answered and named no price.
  assert.deepEqual(feeOf(null), { state: 'unknown' });
  assert.deepEqual(feeOf({ unit: null, memberUnit: null, total: null }), { state: 'unknown' });
  assert.deepEqual(feeOf({ unit: 0, memberUnit: 0, total: 0 }), { state: 'unknown' });
});

test('one seat, and a club member\'s seat when that costs something else', () => {
  assert.deepEqual(feeOf({ unit: 180000, memberUnit: 120000, total: 540000 }), { state: 'seat', unit: 180000, memberUnit: 120000 });
  // The same price for everyone is said once.
  assert.deepEqual(feeOf({ unit: 180000, memberUnit: 180000, total: 540000 }), { state: 'seat', unit: 180000, memberUnit: null });
  assert.deepEqual(feeOf({ unit: 180000, memberUnit: null, total: null }), { state: 'seat', unit: 180000, memberUnit: null });
});

test('a booking with no price for a seat stands by its total', () => {
  assert.deepEqual(feeOf({ unit: null, memberUnit: null, total: 400000 }), { state: 'total', total: 400000 });
  // A member's price with no seat price to set it against says nothing of a seat.
  assert.deepEqual(feeOf({ unit: null, memberUnit: 120000, total: 400000 }), { state: 'total', total: 400000 });
});

// ---- The step ----

test('the game in three lines: when, where, and the round, its format and its organiser', () => {
  const p = page(game(), { members: { org: { firstName: 'Энхбат', lastName: 'Дорж' } } });
  assert.equal(p.date, '2026-05-19');
  assert.equal(p.time, '14:00');
  assert.equal(p.place, 'Mt Bogd Golf Club');
  assert.equal(p.facts, '18 нүх · Stroke play · Д. Энхбат');
  // With no record read yet, the name the game carries.
  assert.equal(page(game()).facts, '18 нүх · Stroke play · Энхбат');
  assert.equal(page(game({ holes: 'front9', format: 'stableford', creatorName: undefined })).facts, '9 нүх · Эхний 9 · Stableford · —');
  assert.equal(page(game({ location: undefined, time: undefined })).place, '—');
});

test('who is in it: the seated players\' squares, the first few, and the seats', () => {
  const members = { org: { firstName: 'Энхбат', lastName: 'Дорж' }, a: { firstName: 'Анар', lastName: 'Сүх' } };
  const p = page(game(), { members });
  assert.deepEqual(p.squares, [{ id: 'org', initials: 'ДЭ' }, { id: 'a', initials: 'СА' }, { id: 'b', initials: 'Б' }]);
  assert.equal(p.seats, '3/4');
  // Two flights: every seat is counted, the squares stop at the first few.
  const two = game({ groups: [[P('org'), P('a'), P('b'), P('c')], [P('d'), P('e')]] });
  assert.equal(page(two).squares.length, SUMMARY_SQUARES);
  assert.deepEqual(page(two).squares.map(s => s.id), ['org', 'a', 'b', 'c']);
  assert.equal(page(two).seats, '6/8');
  // Those waiting have no square: they have no seat.
  assert.deepEqual(page(game({ groups: [[P('org')]], waitingList: [P('w')] })).squares.map(s => s.id), ['org']);
});

test('a roster the database handed back in pieces is still a roster', () => {
  // Flights as an object, a hole where a player was removed, a player with no id.
  const g = game({ groups: { 0: { 0: P('org'), 2: P('a') }, 1: [{ name: 'Зочин' }] } as Game['groups'] });
  const p = page(g);
  assert.deepEqual(p.squares.map(s => s.id), ['org', 'a', 'seat-2']);
  assert.equal(p.state, 'open');
  assert.equal(p.to, 'seat');
  assert.equal(page(game({ groups: undefined })).squares.length, 0);
});

test('open to a member who is not in it; nothing to ask one who is; closed an hour after the tee time', () => {
  assert.equal(page(game()).state, 'open');
  assert.equal(page(game({ groups: [[P('org'), P('me')]] })).state, 'joined');
  assert.equal(page(game({ waitingList: [P('me')] })).state, 'joined');
  assert.equal(page(game(), { now: tee + LOCK_AFTER_MS }).state, 'open');
  assert.equal(page(game(), { now: tee + LOCK_AFTER_MS + 1 }).state, 'locked');
  // In the game and past the lock: they are in it, which is all the step needs to know.
  assert.equal(page(game({ groups: [[P('me')]] }), { now: tee + LOCK_AFTER_MS + 1 }).state, 'joined');
});

test('where joining leads: a seat while a flight has room, else the waiting list', () => {
  assert.equal(page(game()).to, 'seat');
  const full = game({ groups: [[P('org'), P('a'), P('b'), P('c')]] });
  assert.equal(page(full).to, 'waiting');
  assert.equal(page(full).seats, '4/4');
  assert.equal(page(game({ groupSize: 3 })).to, 'waiting');
});

test('the price and the payment are shown only for a booking the club still holds', () => {
  assert.equal(page(game()).booked, true);
  assert.equal(page(game({ bookingCancelled: true })).booked, false);
  assert.equal(page(game({ bookingId: undefined })).booked, false);
});

test('the step and the game\'s page say the same of the same game', () => {
  const cases: Game[] = [
    game(),
    game({ groups: [[P('org'), P('a'), P('b'), P('c')]] }),
    game({ bookingCancelled: true }),
    game({ groupSize: 2, groups: [[P('org'), P('a'), P('x')], [P('b')]] }),
  ];
  for (const g of cases) {
    const step = page(g);
    const on = gamePage(g, { viewer: me, now: before, t });
    assert.equal(step.state, 'open');
    assert.equal(on.join?.to, step.to);
    assert.equal(on.join?.step, step.booked ? 'pay' : 'press');
    assert.equal(on.booked, step.booked);
  }
});

// ---- A refusal, in the member's words ----

test('why a join or a leave did not happen', () => {
  assert.equal(refusalText({ why: 'conflict', game: { time: '13:10' } }, t), 'Та 13:10-д өөр тоглолттой тул 2 цагийн дотор өөр тоглолтод нэгдэх боломжгүй.');
  assert.equal(refusalText({ why: 'locked' }, t), 'Тоглолт эхлээд 1 цаг өнгөрсөн тул бүртгэл хаагдсан.');
  assert.equal(refusalText({ why: 'gone' }, t), t('gameNotFound'));
  assert.equal(refusalText({ why: 'offline' }, t), t('offlineError'));
  assert.equal(refusalText({ why: 'busy' }, t), t('changePending'));
});

test('nothing is said when the member is already where they asked to be', () => {
  assert.equal(refusalText({ why: 'in' }, t), null);
  assert.equal(refusalText({ why: 'out' }, t), null);
});

test('a refusal is said in the app\'s language', () => {
  setLang('en');
  try {
    assert.equal(refusalText({ why: 'conflict', game: { time: '13:10' } }, t), 'You have another game at 13:10, so you cannot join one within 2 hours of it.');
    assert.equal(refusalText({ why: 'busy' }, t), 'The last change is not finished yet. Wait a moment and try again.');
  } finally {
    setLang('mn');
  }
});
