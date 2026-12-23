import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '@ubgolf/core/game-create';
import { memberRows } from '../src/model/members.ts';
import {
  COURSES, NOTE_MAX, clearSlot, courseOf, formOf, freeSlots, holesOffered, markedDeleted, newTeeDraft, pickCourse, pickDate, pickHoles,
  pickSize, pickSlot, pickTime, setNoBooking, sheetHoles, sizesOffered, slotLine, slotNow, slotParts, teeChoices, teeDay,
  teeProblems, type TeeSlot,
} from '../src/model/tee-times.ts';

// Days far from the clock's edges, so that no time zone moves a game across «now».
const NOW = Date.UTC(2026, 11, 16, 4, 0);          // 16 December 2026, midday in Ulaanbaatar
const SKY = 'Sky Resort Golf Club';
const ADMIN = { id: 'admin1', role: 'admin' };
const USERS = {
  admin1: { firstName: 'Амараа', username: 'amaraa', role: 'admin', status: 'active' },
  u_bat: { firstName: 'Батболд', lastName: 'Д', username: 'bat', role: 'user', status: 'active', ghinNumber: '7654321' },
  u_dul: { firstName: 'Дулмаа', username: 'dul', role: 'user', status: 'active' },
  u_held: { firstName: 'Болд', username: 'bold', role: 'user', status: 'hold' },
};
const MEMBERS = memberRows(USERS);
const seats = (n: number) => `${n} сул`;

const game = (id: string, over: Record<string, unknown> = {}) => ({
  id, createdBy: 'u_bat', creatorName: 'bat', date: '2026-12-20', time: '08:10', location: SKY, groupSize: 4, holes: 'full18',
  format: 'stroke', scoreMode: 'comp', status: 'open', createdAt: 1, groups: [[{ id: 'u_bat', name: 'bat', joinedAt: 1 }]], waitingList: [],
  ...over,
});

test('the courses are the app\'s list; the club\'s own course alone is booked at the club', () => {
  assert.equal(COURSES[0].key, 'sky');
  assert.equal(COURSES[0].name, SKY);
  assert.ok(COURSES[0].bookable);
  assert.ok(COURSES.slice(1).every(c => !c.bookable));
  assert.equal(courseOf('chinggis')?.name, 'Chinggis Khaan Golf Course');
  assert.equal(courseOf('mars'), null);
});

test('a day of a course: its games in tee order, read soundly', () => {
  const games = {
    g3: game('g3', { time: '09:00' }),
    g1: game('g1', { time: '07:00', creatorName: 'A &amp; B', createdBy: 'u_dul', groups: [[{ id: 'u_dul' }, { id: 'u_bat' }]], waitingList: [{ id: 'x1' }, null] }),
    g2: game('g2', { time: '07:00', createdAt: 0, bookingId: 77, bookingCode: 'AB12', booking: { status: 'confirmed', source: 'app' } }),
    gOther: game('gOther', { location: 'Chinggis Khaan Golf Club' }),       // the other course, by its older name
    gDay: game('gDay', { date: '2026-12-21' }),
    gGone: game('gGone', { status: 'deleted', deletedAt: 5 }),
    gLeft: game('gLeft', { status: 'deleted', deletedAt: 5, bookingId: 9, bookingCode: 'ZZ9', booking: { status: 'cancel_failed' } }),
    gNoId: { ...game('gNoId'), id: undefined },                           // what is left of a game taken out: no game
    'bad key': game('bad key'),
  };
  const day = teeDay({ games, course: 'sky', day: '2026-12-20', admin: ADMIN, now: NOW });
  assert.deepEqual(day.rows.map(r => r.id), ['g2', 'g1', 'g3'], 'by time, then the one made first');
  const g1 = day.rows.find(r => r.id === 'g1')!;
  assert.equal(g1.organiser, 'A & B', 'a name V1 saved made safe for a page is plain again');
  assert.equal(g1.players, 2);
  assert.equal(g1.waiting, 1);
  assert.equal(g1.size, 4);
  assert.equal(g1.booking, 'none', 'at the club\'s course, with no booking');
  const g2 = day.rows.find(r => r.id === 'g2')!;
  assert.equal(g2.code, 'AB12');
  assert.equal(g2.booking, 'unverified');
  assert.ok(g2.cancellable);
  assert.deepEqual(day.left.map(r => r.id), ['gLeft'], 'a deleted game whose booking the club still holds');
  assert.equal(day.left[0].cancellable, false);
  assert.equal(day.players, day.rows.reduce((n, r) => n + r.players, 0));

  const other = teeDay({ games, course: 'chinggis', day: '2026-12-20', admin: ADMIN, now: NOW });
  assert.deepEqual(other.rows.map(r => r.id), ['gOther']);
  assert.equal(other.rows[0].booking, 'na', 'no booking at the club for another course');

  // Every course together, in the one tee order, each game with its course.
  const all = teeDay({
    games: { ...games, gFar: game('gFar', { time: '10:00', location: 'Far &amp; Away' }), gNone: game('gNone', { time: '11:00', location: undefined }) },
    course: null, day: '2026-12-20', admin: ADMIN, now: NOW,
  });
  assert.deepEqual(all.rows.map(r => [r.id, r.course, r.bookable]), [
    ['g2', SKY, true], ['g1', SKY, true], ['gOther', 'Chinggis Khaan Golf Course', false], ['g3', SKY, true],
    ['gFar', 'Far & Away', false], ['gNone', '—', false],
  ], 'a course the list does not know is there too, as the game words it');
  assert.deepEqual(all.left.map(r => r.id), ['gLeft']);
  assert.equal(all.players, all.rows.reduce((n, r) => n + r.players, 0));
  assert.deepEqual(teeDay({ games: null, course: 'sky', day: '2026-12-20', admin: ADMIN }).rows, []);
});

test('who may cancel: an admin until it tees off, and after only a game nobody scored', () => {
  const past = { ...game('p1', { date: '2026-12-10' }) };
  const scored = { ...game('p2', { date: '2026-12-10', scores: { u_bat: { holes: { 1: 5 } } } }) };
  const games = { p1: past, p2: scored };
  const day = teeDay({ games, course: 'sky', day: '2026-12-10', admin: ADMIN, now: NOW });
  assert.equal(day.rows.find(r => r.id === 'p1')!.cancellable, true, 'nobody ever scored it');
  assert.equal(day.rows.find(r => r.id === 'p2')!.cancellable, false, 'somebody\'s round');
  const member = teeDay({ games: { f: game('f', { createdBy: 'u_dul' }) }, course: 'sky', day: '2026-12-20', admin: { id: 'u_bat', role: 'user' }, now: NOW });
  assert.equal(member.rows[0].cancellable, false, 'not an admin, not the organiser');
  assert.equal(member.rows[0].clubCancel, false, 'and no cancel asked of the club');
  // Whether a cancel asks the club: a tee time it still holds, and only then.
  const held = teeDay({
    games: {
      b: game('b', { bookingId: 7, bookingCode: 'B7' }),
      c: game('c', { time: '09:00', bookingId: 8, bookingCode: 'B8', bookingCancelled: true }),
      n: game('n', { time: '10:00' }),
    },
    course: 'sky', day: '2026-12-20', admin: ADMIN, now: NOW,
  });
  assert.deepEqual(held.rows.map(r => [r.id, r.cancellable, r.clubCancel]), [['b', true, true], ['c', true, false], ['n', true, false]]);
  assert.equal(day.rows.find(r => r.id === 'p2')!.clubCancel, false, 'one that cannot be cancelled asks nothing');
});

const SHEET: TeeSlot[] = [
  { slotId: 3, time: '13:00', status: 'available', teeLabel: 'T1', price: 150000, spotsLeft: 4 },
  { slotId: 1, time: '07:10', status: 'available', startTee: 10, price: 120000, spotsLeft: 2 },
  { slotId: 2, time: '07:10', status: 'available', teeLabel: 'T1', spotsLeft: 0 },
  { slotId: 4, time: '07:20', status: 'booked', unavailableReason: 'full', teeLabel: 'T1' },
  { slotId: 5, time: 'noon', status: 'available' },
];

test('a cancel marks the game deleted once, and knows its own mark when it is run again', () => {
  const g = game('g1');
  assert.deepEqual(markedDeleted(g, 77), { ...g, status: 'deleted', deletedAt: 77 });
  // Run again after a lost connection: the mark went in, and it is this cancel's.
  const marked = markedDeleted(g, 77)!;
  assert.equal(markedDeleted(marked, 77), marked);
  // Deleted by somebody else, at another moment: left alone.
  assert.equal(markedDeleted({ ...g, status: 'deleted', deletedAt: 76 }, 77), undefined);
  assert.equal(markedDeleted({ ...g, status: 'deleted' }, 77), undefined);
  // No game there, or no record.
  for (const v of [null, undefined, 'g1', 5, [g]]) assert.equal(markedDeleted(v, 77), undefined);
  // Nothing else of the game changes.
  assert.deepEqual(Object.keys(markedDeleted(g, 77)!).sort(), [...Object.keys(g), 'deletedAt'].sort());
});

test('the club\'s free tee times, in time order, each tee once', () => {
  assert.deepEqual(freeSlots(SHEET).map(s => s.slotId), [1, 2, 3]);
  assert.deepEqual(freeSlots(null), []);
  assert.equal(slotNow(SHEET, { slotId: '3', time: '13:00' })?.slotId, 3, 'the same tee time, as the sheet has it now');
  assert.equal(slotNow(SHEET, { slotId: 4, time: '07:20' }), null, 'taken since');
  assert.equal(slotNow(SHEET, null), null);
});

test('a tee time in words: its tee, its fee, its seats', () => {
  assert.equal(slotLine(SHEET[1], seats), '07:10 · T10 · 120,000₮ · 2 сул');
  assert.equal(slotLine(SHEET[0], seats), '13:00 · T1 · 150,000₮ · 4 сул');
  assert.deepEqual(slotParts({ slotId: 9, time: '08:00' }, seats), { tee: '', price: '', seats: '' }, 'nothing said: nothing made up (no «Tundefined»)');
  assert.equal(slotParts({ slotId: 9, time: '08:00', spotsLeft: 0 }, seats).seats, '0 сул');
});

test('the form: what a tee time off the sheet, the round and the flight do to it', () => {
  const d = newTeeDraft('sky', '2026-12-20');
  assert.equal(d.member, null);
  assert.equal(d.holes, 'full18');
  assert.equal(d.groupSize, 4);
  assert.equal(d.audience, 'public');
  assert.equal(sheetHoles(d), 18);

  const s = pickSlot({ ...d, holes: 'back9' }, SHEET[1], 9);
  assert.equal(s.time, '07:10');
  assert.equal(s.holes, 'full18', 'the back nine is not sold before 16:00');
  assert.equal(s.groupSize, 2, 'as many as the tee time still seats');
  assert.deepEqual(sizesOffered(s), [1, 2]);
  assert.equal(pickSize(s, 3).groupSize, 2, 'a flight larger than the seats is not taken');
  assert.equal(pickSize(s, 1).groupSize, 1);

  const full = pickSlot({ ...d, groupSize: 3 }, SHEET[2], 18);
  assert.equal(full.groupSize, 3, 'a tee time that says no seats keeps the flight, within four');

  const nine = pickHoles(pickSlot(d, SHEET[0], 18), 'front9');
  assert.equal(nine.holes, 'front9');
  assert.equal(nine.slot, null, 'the tee time was read for 18 holes: its price and seats are not the round\'s');
  assert.equal(pickHoles(d, 'back9'), d, 'no back nine at 08:00');
  assert.deepEqual(holesOffered(pickTime(d, '16:00')), ['full18', 'front9', 'back9']);
  assert.equal(pickTime({ ...d, holes: 'back9', time: '16:00' }, '09:00').holes, 'full18');

  const none = setNoBooking(pickSlot(d, SHEET[0], 18), true);
  assert.equal(none.slot, null);
  assert.equal(none.noBooking, true);
  assert.equal(setNoBooking(none, false).noBooking, false);
  assert.equal(clearSlot(pickSlot(d, SHEET[0], 18)).slot, null);

  const tee = { ...pickSlot(d, SHEET[0], 18), tee: 'white' };
  const moved = pickCourse(tee, 'chinggis');
  assert.equal(moved.slot, null);
  assert.equal(moved.tee, null, 'another course has its own tees');
  assert.equal(pickCourse(tee, 'sky'), tee);
  assert.equal(pickDate(tee, '2026-12-21').slot, null, 'the tee time was that day\'s');
  assert.equal(pickDate(tee, '2026-12-20'), tee);
});

test('the tees of a course: the men\'s ratings, then the women\'s', () => {
  const tees = teeChoices('sky');
  assert.ok(tees.length > 4);
  const firstWomen = tees.findIndex(t => t.women);
  assert.ok(firstWomen > 0 && tees.slice(firstWomen).every(t => t.women));
  assert.equal(tees.find(t => t.key === 'white')?.label, 'White · 69.4 / 127');
  assert.equal(tees.find(t => t.key === 'whiteLadies')?.women, true);
  assert.deepEqual(teeChoices('mars'), []);
});

test('what stops the form', () => {
  const at = (over: Partial<ReturnType<typeof newTeeDraft>>) => ({ ...newTeeDraft('chinggis', '2026-12-20'), member: 'u_dul', ...over });
  const ask = (d: ReturnType<typeof newTeeDraft>, games: unknown = {}) => teeProblems(d, { members: MEMBERS, games, now: NOW }).problems;
  assert.deepEqual(ask(at({})), []);
  assert.deepEqual(ask(at({ member: null })), ['member']);
  assert.deepEqual(ask(at({ member: 'nobody' })), ['member']);
  assert.deepEqual(ask(at({ member: 'u_held' })), ['held']);
  assert.deepEqual(ask(at({ course: 'mars' })), ['course']);
  assert.deepEqual(ask(at({ date: '2026-02-30' })), ['date']);
  assert.deepEqual(ask(at({ time: '08:05' })), [], 'any minute is on the clock');
  assert.deepEqual(ask(at({ time: '13:47' })), []);
  assert.deepEqual(ask(at({ time: '08:60' })), ['time'], 'a time off the clock the form offers');
  assert.deepEqual(ask(at({ time: '8:05' })), ['time']);
  assert.deepEqual(ask(at({ time: '05:00' })), ['time']);
  assert.deepEqual(ask(at({ date: '2026-12-10' })), ['past']);
  assert.deepEqual(ask(at({ groupSize: 5 })), ['size']);
  assert.deepEqual(ask(at({ description: 'x'.repeat(NOTE_MAX + 1) })), ['note']);
  assert.deepEqual(ask(at({ description: ` ${'x'.repeat(NOTE_MAX)} ` })), [], 'what is kept is trimmed');

  const sky = { ...newTeeDraft('sky', '2026-12-20'), member: 'u_dul' };
  assert.deepEqual(ask(sky), ['needSlot'], 'the club\'s course wants a tee time, or the word that it needs none');
  assert.deepEqual(ask(setNoBooking(sky, true)), []);
  assert.deepEqual(ask(pickSlot(sky, SHEET[0], 18)), []);
});

test('a member already playing within two hours is refused, as V1 refuses it', () => {
  const d = { ...newTeeDraft('chinggis', '2026-12-20'), member: 'u_bat', time: '09:00' };
  const near = { g1: game('g1', { time: '08:10' }) };
  const r = teeProblems(d, { members: MEMBERS, games: near, now: NOW });
  assert.deepEqual(r.problems, ['conflict']);
  assert.equal(r.conflict?.id, 'g1');
  assert.deepEqual(teeProblems({ ...d, time: '10:10' }, { members: MEMBERS, games: near, now: NOW }).problems, [], 'two hours apart');
  assert.deepEqual(teeProblems(d, { members: MEMBERS, games: { g1: game('g1', { status: 'deleted' }) }, now: NOW }).problems, []);
  const waiting = { g1: game('g1', { createdBy: 'u_dul', groups: [[{ id: 'u_dul' }]], waitingList: [{ id: 'u_bat' }] }) };
  assert.deepEqual(teeProblems(d, { members: MEMBERS, games: waiting, now: NOW }).problems, [], 'a place on a waiting list is no game');
});

test('the form as the shared code takes it', () => {
  const d = { ...pickSlot({ ...newTeeDraft('sky', '2026-12-20'), member: 'u_bat' }, SHEET[0], 18), tee: 'white', audience: 'followers' as const, description: '  Сайн уу  ' };
  const f = formOf(d);
  assert.deepEqual(f, {
    date: '2026-12-20', time: '13:00', location: SKY, description: 'Сайн уу', groupSize: 4, holes: 'full18', format: 'stroke', scoreMode: 'comp',
    course: { rating: 69.4, slope: 127, par: 72, tee: 'white' }, isPrivate: false, targetCommunities: [], audience: 'followers', invitedIds: [],
  });
  assert.equal(formOf({ ...d, tee: null }).course, null);
  assert.equal(formOf({ ...d, audience: 'public' }).audience, null);
});

test('made through the shared code: the member\'s own game, booked in their name, their followers told', async () => {
  const calls: string[] = [];
  const saved: Record<string, any>[] = [];
  const notices: [string, any][] = [];
  const member = { id: 'u_bat', firstName: 'Батболд', lastName: 'Д', username: 'bat', role: 'user', phone: '99112233', mtbogdCode: 'C7' };
  const d = { ...pickSlot({ ...newTeeDraft('sky', '2026-12-20'), member: 'u_bat' }, SHEET[0], 18), groupSize: 3 };
  const made = await createGame({
    io: {
      loadGames: async () => [],
      createHold: async (slotId: unknown, players: number, holes: number) => { calls.push(`hold ${slotId} ${players} ${holes}`); return { holdId: 'h1' }; },
      confirmBooking: async (holdId: unknown, customer: any, players: any[]) => {
        calls.push(`confirm ${holdId} ${customer.firstName} ${customer.phone} ${customer.clubCode} ${players.length}`);
        return { bookingId: 501, bookingCode: 'X1' };
      },
      logAttempt: async () => {},
      saveGame: async (g: any) => { saved.push(g); },
      appendLog: async () => {},
      followerIds: async () => ['u_dul'],
      sendNotice: async (id: string, n: any) => { notices.push([id, n]); },
    },
    me: member, form: formOf(d), slot: d.slot, slotEverPicked: true, allowNoSlot: false, now: NOW, random: () => 0.5,
  });
  assert.ok(made.ok);
  assert.deepEqual(calls, ['hold 3 1 18', 'confirm h1 Батболд Д 99112233 C7 1'], 'one seat, the member\'s own, in their name and phone');
  const g = saved[0];
  assert.equal(g.createdBy, 'u_bat');
  assert.equal(g.creatorName, 'bat');
  assert.deepEqual(g.groups, [[{ id: 'u_bat', name: 'bat', joinedAt: NOW }]]);
  assert.equal(g.bookingCode, 'X1');
  assert.equal(g.groupSize, 3);
  assert.deepEqual(notices.map(([id, n]) => [id, n.type, n.from]), [['u_dul', 'new_game', 'bat']]);
});
