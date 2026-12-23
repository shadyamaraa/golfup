import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMoneyAsks, type MoneyAnswer } from '../src/data/money-asks.ts';

const TEE = new Date('2026-05-16T09:20:00').getTime();
const START = TEE - 24 * 60 * 60 * 1000;
const me = { id: 'me', role: 'member' };
const game = (over: object = {}) => ({
  id: 'g1', date: '2026-05-16', time: '09:20', createdBy: 'org', groupSize: 4,
  groups: [[{ id: 'org', name: 'Ганзориг' }, { id: 'me', name: 'Би' }]],
  bookingId: 5512, bookingCode: 'K7Q2M',
  ...over,
});
const told = (key: string) => ({ bookingLog: { [key]: { at: 1, event: 'players_sync_ok', detail: 2 } } });

/** The asking, held open: each question waits until the test answers it. */
function club() {
  const questions: { game: { id: string }; isLatest: () => boolean; answer: (a: MoneyAnswer) => void; refuse: () => void }[] = [];
  const ask = (g: { id: string }, isLatest: () => boolean) => new Promise<MoneyAnswer>((resolve, reject) => {
    questions.push({ game: g, isLatest, answer: resolve, refuse: () => reject(new Error('fetch failed')) });
  });
  return { ask, questions };
}
const turn = () => new Promise(resolve => setImmediate(resolve));

function setup() {
  const c = club();
  const clock = { now: START };
  const asks = createMoneyAsks(c.ask, () => clock.now);
  const heard: (string | null)[] = [];
  const stop = asks.subscribe(() => heard.push(asks.read('g1')));
  return { ...c, clock, asks, heard, stop };
}

test('the first look at a booked game asks the club, and says so until it has answered', async () => {
  const { asks, questions, heard } = setup();
  assert.equal(asks.read('g1'), null);
  asks.look(game(), me);
  assert.equal(questions.length, 1);
  assert.equal(questions[0].game.id, 'g1');
  assert.equal(asks.read('g1'), 'asking');
  questions[0].answer('asked');
  await turn();
  assert.equal(asks.read('g1'), null);
  assert.deepEqual(heard, ['asking', null]);
});

test('a page that has no business asking does not: no booking the club holds, or a member who is not in the game', () => {
  const { asks, questions, heard } = setup();
  asks.look(game({ bookingId: undefined }), me);
  asks.look(game({ bookingCancelled: true }), me);
  asks.look(game(), { id: 'x', role: 'member' });
  assert.equal(questions.length, 0);
  assert.equal(asks.read('g1'), null);
  assert.deepEqual(heard, []);
  // The organiser and an admin do ask.
  asks.look(game(), { id: 'adm', role: 'admin' });
  assert.equal(questions.length, 1);
});

test('looked at again and again — every live update is a look — the club is asked once in half a minute', async () => {
  const { asks, questions, clock } = setup();
  asks.look(game(), me);
  questions[0].answer('asked');
  await turn();
  for (const sec of [0.2, 1, 15, 29.9]) {
    clock.now = START + sec * 1000;
    asks.look(game({ scores: { me: { holes: { 1: 4 } } } }), me);
  }
  assert.equal(questions.length, 1);
  clock.now = START + 30_000;
  asks.look(game(), me);
  assert.equal(questions.length, 2);
  assert.equal(asks.read('g1'), 'asking');
  // The half minute runs from the last question, not from the first.
  clock.now = START + 45_000;
  asks.look(game(), me);
  assert.equal(questions.length, 2);
  clock.now = START + 60_000;
  asks.look(game(), me);
  assert.equal(questions.length, 3);
});

test('the club has just been given the players: asked at once, half minute or not', async () => {
  const { asks, questions, clock } = setup();
  asks.look(game(told('-Oa1')), me);
  questions[0].answer('asked');
  await turn();
  // Someone takes a seat. The roster alone asks nothing: the club has not been told.
  clock.now = START + 2_000;
  const joined = { groups: [[{ id: 'org' }, { id: 'me' }, { id: 'b' }]] };
  asks.look(game({ ...told('-Oa1'), ...joined }), me);
  assert.equal(questions.length, 1);
  // The list reaches the club.
  clock.now = START + 3_500;
  asks.look(game({ ...joined, bookingLog: { ...told('-Oa1').bookingLog, ...told('-Oa2').bookingLog } }), me);
  assert.equal(questions.length, 2);
  assert.equal(asks.read('g1'), 'asking');
  // The same line seen again asks nothing more.
  clock.now = START + 4_000;
  asks.look(game({ ...joined, bookingLog: { ...told('-Oa1').bookingLog, ...told('-Oa2').bookingLog } }), me);
  assert.equal(questions.length, 2);
});

test('the club could not be asked who has paid: said, until the next question', async () => {
  const { asks, questions, clock, heard } = setup();
  asks.look(game(), me);
  questions[0].answer('unanswered');
  await turn();
  assert.equal(asks.read('g1'), 'failed');
  // Not asked again before the half minute is up, and it goes on being said.
  clock.now = START + 10_000;
  asks.look(game(), me);
  assert.equal(questions.length, 1);
  assert.equal(asks.read('g1'), 'failed');
  clock.now = START + 31_000;
  asks.look(game(), me);
  assert.equal(asks.read('g1'), 'asking');
  questions[1].answer('asked');
  await turn();
  assert.equal(asks.read('g1'), null);
  assert.deepEqual(heard, ['asking', 'failed', 'asking', null]);
});

test('an asking that is refused, or that cannot even start, is a question that failed', async () => {
  const a = setup();
  a.asks.look(game(), me);
  a.questions[0].refuse();
  await turn();
  assert.equal(a.asks.read('g1'), 'failed');

  const heard: (string | null)[] = [];
  const broken = createMoneyAsks(() => { throw new Error('no network module'); }, () => START);
  broken.subscribe(() => heard.push(broken.read('g1')));
  broken.look(game(), me);
  assert.equal(broken.read('g1'), 'failed');
  assert.deepEqual(heard, ['asking', 'failed']);
});

test('an answer that is not for the game as it is now ends the asking and says nothing', async () => {
  const { asks, questions } = setup();
  asks.look(game(), me);
  questions[0].answer('stale');
  await turn();
  assert.equal(asks.read('g1'), null);
});

test('a newer question takes over: the older one is told so, and its end is not the game\'s', async () => {
  const { asks, questions, clock, heard } = setup();
  asks.look(game(told('-Oa1')), me);
  assert.equal(questions[0].isLatest(), true);
  clock.now = START + 1_000;
  asks.look(game({ bookingLog: { ...told('-Oa1').bookingLog, ...told('-Oa2').bookingLog } }), me);
  assert.equal(questions.length, 2);
  assert.equal(questions[0].isLatest(), false);
  assert.equal(questions[1].isLatest(), true);
  // The older question fails late: the newer one is still out, and that is what is said.
  questions[0].answer('unanswered');
  await turn();
  assert.equal(asks.read('g1'), 'asking');
  questions[1].answer('asked');
  await turn();
  assert.equal(asks.read('g1'), null);
  // Nobody is told twice of the same thing.
  assert.deepEqual(heard, ['asking', null]);
});

test('each game has its own half minute and its own state', async () => {
  const { asks, questions } = setup();
  asks.look(game(), me);
  asks.look(game({ id: 'g2' }), me);
  assert.deepEqual(questions.map(q => q.game.id), ['g1', 'g2']);
  questions[0].answer('unanswered');
  questions[1].answer('asked');
  await turn();
  assert.equal(asks.read('g1'), 'failed');
  assert.equal(asks.read('g2'), null);
  assert.equal(asks.read('g3'), null);
});

test('when the club last answered is kept: the time that question was put, known by the time anyone is told', async () => {
  const { asks, questions, clock } = setup();
  const seen: (number | null)[] = [];
  asks.subscribe(() => seen.push(asks.readAt('g1')));
  assert.equal(asks.readAt('g1'), null);
  asks.look(game(), me);
  assert.equal(asks.readAt('g1'), null, 'asking is not an answer');
  // The answer comes four seconds on: it tells of the club as it was when asked, at the earliest.
  clock.now = START + 4_000;
  questions[0].answer('asked');
  await turn();
  assert.equal(asks.readAt('g1'), START);
  assert.deepEqual(seen, [null, START], 'whoever is told that the asking is over can read it then');
  // A question the club does not answer, and one that is not for the game as it is now, leave it where it was.
  clock.now = START + 31_000;
  asks.look(game(), me);
  questions[1].answer('unanswered');
  await turn();
  assert.equal(asks.readAt('g1'), START);
  clock.now = START + 62_000;
  asks.look(game(), me);
  questions[2].answer('stale');
  await turn();
  assert.equal(asks.readAt('g1'), START);
  // The next one it answers moves it on.
  clock.now = START + 93_000;
  asks.look(game(), me);
  questions[3].answer('asked');
  await turn();
  assert.equal(asks.readAt('g1'), START + 93_000);
  // Each game has its own.
  assert.equal(asks.readAt('g2'), null);
});

test('an older question answered late, after a newer one was put, has not answered for the game', async () => {
  const { asks, questions, clock } = setup();
  asks.look(game(told('-Oa1')), me);
  clock.now = START + 1_000;
  asks.look(game({ bookingLog: { ...told('-Oa1').bookingLog, ...told('-Oa2').bookingLog } }), me);
  questions[0].answer('asked');
  await turn();
  assert.equal(asks.readAt('g1'), null);
  questions[1].answer('asked');
  await turn();
  assert.equal(asks.readAt('g1'), START + 1_000);
});

test('a game that has locked is asked only while it has no price at all', () => {
  const { asks, questions, clock } = setup();
  clock.now = TEE + 61 * 60 * 1000;
  asks.look(game({ bookingQuote: { amount: 360000, at: 5 } }), me);
  assert.equal(questions.length, 0);
  asks.look(game({ id: 'g2' }), me);
  assert.equal(questions.length, 1);
});

test('one who stopped listening is told nothing more', async () => {
  const { asks, questions, heard, stop } = setup();
  asks.look(game(), me);
  stop();
  questions[0].answer('asked');
  await turn();
  assert.deepEqual(heard, ['asking']);
});

test('a flight\'s own booking is asked about apart from the game\'s, under its moneyKey', async () => {
  const c = club();
  const asks = createMoneyAsks(c.ask, () => START);
  asks.look(game(), me);
  asks.look(game({ moneyKey: 'g1:f2', bookingId: 77 }), me);
  assert.equal(c.questions.length, 2, 'two bookings, two questions');
  assert.equal(asks.read('g1'), 'asking');
  assert.equal(asks.read('g1:f2'), 'asking');
  c.questions[1].answer('asked');
  await turn();
  assert.equal(asks.read('g1:f2'), null);
  assert.equal(asks.readAt('g1:f2'), START);
  assert.equal(asks.read('g1'), 'asking');
});
