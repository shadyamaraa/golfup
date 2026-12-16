import { test } from 'node:test';
import assert from 'node:assert/strict';
import { soundGame } from '@ubgolf/core/game-record';
import { LOG_SHOWN, NAME_SHOWN, NOTE_SHOWN, gameView, momentWords } from '../src/model/game-view.ts';
import { memberRows } from '../src/model/members.ts';
import { gameAt } from '../src/model/tee-times.ts';

const SKY = 'Sky Resort Golf Club';
const USERS = {
  admin1: { firstName: 'Амараа', username: 'amaraa', role: 'admin', status: 'active' },
  u_bat: { firstName: 'Батболд', lastName: 'Дорж', username: 'bat', role: 'user', status: 'active' },
  u_dul: { firstName: 'Дулмаа', username: 'dul', role: 'user', status: 'active' },
};
const MEMBERS = memberRows(USERS);
const name = (id: keyof typeof USERS) => MEMBERS.find(m => m.id === id)!.name;

const raw = (over: Record<string, unknown> = {}) => ({
  id: 'g1', createdBy: 'u_bat', creatorName: 'bat', date: '2026-12-20', time: '08:10', location: SKY, groupSize: 4, holes: 'full18',
  format: 'stroke', scoreMode: 'comp', status: 'open', createdAt: Date.UTC(2026, 11, 16, 6, 5),
  groups: [[{ id: 'u_bat', name: 'bat', joinedAt: 1 }, { id: 'u_dul', name: 'dul', joinedAt: 2 }]], waitingList: [],
  ...over,
});
/** As the page has a game: read soundly, under its key. */
const view = (over: Record<string, unknown> = {}, key = 'g1') => gameView(gameAt(key, raw(over)), MEMBERS);

test('no game, no view', () => {
  assert.equal(gameView(null, MEMBERS), null);
  assert.equal(gameView(undefined, MEMBERS), null);
  assert.equal(gameView({ date: '2026-12-20' }, MEMBERS), null, 'what has no key is no game');
  assert.equal(gameView(gameAt('g1', 'a word'), MEMBERS), null);
});

test('the flights and the waiting list, named as the members list names them', () => {
  const v = view({
    groupSize: 2,
    groups: [[{ id: 'u_bat', name: 'bat' }, { id: 'u_dul', name: 'dul' }], [{ id: 'x_gone', name: 'Хуучин &amp; гишүүн' }]],
    waitingList: [{ id: 'admin1', name: 'amaraa' }, null, { name: 'nobody' }],
    scores: { u_dul: { holes: { 1: 5, 2: 4 } }, x_gone: { holes: {} } },
  })!;
  assert.equal(v.size, 2);
  assert.equal(v.players, 3);
  assert.deepEqual(v.flights.map(f => f.map(p => p.id)), [['u_bat', 'u_dul'], ['x_gone']]);
  assert.equal(v.flights[0][0].name, name('u_bat'), 'the full name, not the username the game keeps');
  assert.equal(v.flights[0][0].organiser, true);
  assert.equal(v.flights[0][1].organiser, false);
  assert.equal(v.flights[0][1].scored, true);
  assert.equal(v.flights[0][0].scored, false);
  const gone = v.flights[1][0];
  assert.equal(gone.member, false);
  assert.equal(gone.name, 'Хуучин & гишүүн', 'one no longer a member: the name the game keeps, plain');
  assert.equal(gone.scored, false, 'a card with nothing on it');
  assert.deepEqual(v.waiting.map(p => [p.id, p.name]), [['admin1', name('admin1')]], 'nobody without a key');
});

test('strokes on a card the database hands back as a list count', () => {
  const holes = [null, 4, 5];       // keys 1 and 2: the database makes a list of them
  const v = view({ scores: { u_bat: { holes } } })!;
  assert.equal(v.flights[0][0].scored, true);
  const none = view({ scores: { u_bat: { holes: [null, 0] } } })!;
  assert.equal(none.flights[0][0].scored, false, 'no stroke is nought');
});

test('a name or a note too long for the panel is cut', () => {
  const long = 'Б'.repeat(NAME_SHOWN + 20);
  const v = view({ groups: [[{ id: 'u_bat' }, { id: 'x1', name: long }]], description: `Мөр 1\nМөр 2 &lt;b&gt;\n${'н'.repeat(NOTE_SHOWN)}` })!;
  const cut = v.flights[0][1].name;
  assert.equal(Array.from(cut).length, NAME_SHOWN + 1);
  assert.ok(cut.endsWith('…'));
  assert.ok(v.note.startsWith('Мөр 1\nМөр 2 <b>\n'), 'its lines kept, made plain again');
  assert.equal(Array.from(v.note).length, NOTE_SHOWN + 1);
});

test('the organiser: the members list\'s name, the game\'s own where they are no member', () => {
  assert.equal(view()!.organiser.name, name('u_bat'));
  assert.equal(view({ createdBy: 'x_gone', creatorName: 'Хуучин' })!.organiser.name, 'Хуучин');
  assert.equal(view({ createdBy: 'x_gone', creatorName: '' })!.organiser.name, 'x_gone', 'no name kept: the key');
  assert.equal(view({ createdBy: undefined, creatorName: 'Хэн нэгэн' })!.organiser.name, 'Хэн нэгэн');
});

test('round, format, tee and who sees it', () => {
  const v = view({ holes: 'back9', format: 'stableford', course: { name: SKY, rating: 69.4, slope: 127, par: 72, tee: 'white' } })!;
  assert.equal(v.holes, 'back9');
  assert.equal(v.format, 'stableford');
  assert.deepEqual(v.tee, { key: 'white', label: 'White · 69.4 / 127' }, 'as the form names a tee');
  assert.equal(view({ course: { name: SKY, rating: 70, slope: 120, par: 72, tee: 'blueLadies' } })!.tee!.label, 'Blue · 70.0 / 120');
  assert.equal(view()!.tee, null);
  assert.equal(view({ format: undefined })!.format, 'stroke');
  assert.equal(view()!.audience, 'public');
  assert.equal(view({ audience: 'followers' })!.audience, 'followers');
  assert.equal(view({ isPrivate: true, audience: 'followers' })!.audience, 'private');
  assert.equal(view({ status: 'deleted', deletedAt: 5 })!.deleted, true);
  assert.equal(view()!.deleted, false);
  assert.equal(view()!.createdAt, Date.UTC(2026, 11, 16, 6, 5));
  assert.equal(view({ createdAt: 1 })!.createdAt, null, 'no moment the app could have written');
  assert.equal(view()!.course, SKY);
});

test('no booking anywhere but the club\'s own course', () => {
  assert.equal(view({ location: 'Chinggis Khaan Golf Course', bookingId: 5 })!.booking, null);
  assert.deepEqual(view({ booking: { status: 'none', reason: 'skipped', source: 'app' } })!.booking,
    { word: 'none', code: null, source: 'app', reason: 'skipped', issues: [] });
});

test('the booking: its code, its state, where it was made, how it differs', () => {
  const made = view({ bookingId: 77, bookingCode: 'AB12', booking: { status: 'confirmed', source: 'console' } })!;
  assert.deepEqual(made.booking, { word: 'unverified', code: 'AB12', source: 'console', reason: '', issues: [] });
  const off = view({
    bookingId: 77, bookingCode: 4021,
    booking: { status: 'mismatch', source: 'robot', issues: ['date_differs', 'players_differ', 7, '  ', 'x'.repeat(80)] },
  })!;
  assert.equal(off.booking!.word, 'mismatch');
  assert.equal(off.booking!.code, '4021');
  assert.equal(off.booking!.source, '', 'a source that is neither the app\'s nor the console\'s');
  assert.deepEqual(off.booking!.issues.slice(0, 3), ['date_differs', 'players_differ', '7']);
  assert.equal(off.booking!.issues.length, 4, 'an empty one left out');
  assert.equal(Array.from(off.booking!.issues[3]).length, 41);
  const checked = view({ bookingId: 77, booking: { status: 'confirmed', verifiedAt: 9, issues: ['date_differs'] } })!;
  assert.deepEqual(checked.booking!.issues, [], 'only a booking that differs says how');
});

test('the booking\'s log: latest first, who did it, what the club said', () => {
  const at = (m: number) => Date.UTC(2026, 11, 16, 6, m);
  const v = view({
    bookingId: 77, bookingCode: 'AB12', booking: { status: 'confirmed', source: 'console' },
    bookingLog: {
      a: { at: at(1), event: 'hold_ok', by: 'admin1', detail: 991 },
      b: { at: at(2), event: 'confirm_ok', by: 'admin1', detail: 'AB12' },
      c: { at: at(9), event: 'cancel_failed', by: 'x_gone', error: 'MTBogd 502:\n  bad   gateway', httpStatus: 502 },
      d: { at: at(5), event: 'verified', by: 'u_bat', detail: 'mismatch', issues: 'date_differs,time_differs' },
      e: { at: at(6), event: 'players_sync_ok', detail: 3 },
      f: 'a word',
    },
  })!;
  assert.deepEqual(v.log.map(l => l.event), ['cancel_failed', 'players_sync_ok', 'verified', 'confirm_ok', 'hold_ok']);
  const [failed, synced, verified, confirmed] = v.log;
  assert.equal(failed.by, 'x_gone', 'no member: the key the line keeps');
  assert.equal(failed.error, 'MTBogd 502: bad gateway', 'one line');
  assert.equal(failed.status, 502);
  assert.equal(synced.by, '', 'nobody named');
  assert.equal(synced.detail, '3');
  assert.deepEqual(verified.issues, ['date_differs', 'time_differs']);
  assert.equal(verified.by, name('u_bat'));
  assert.equal(confirmed.by, name('admin1'));
  assert.equal(confirmed.detail, 'AB12');
  assert.equal(confirmed.at, at(2));
  assert.equal(confirmed.status, null);
});

test('lines of one moment: the one written later first', () => {
  const at = Date.UTC(2026, 11, 16, 6, 5);
  const v = view({ bookingId: 1, bookingLog: { k0: { at: at - 60_000, event: 'no_slot' }, k1: { at, event: 'hold_ok' }, k2: { at, event: 'confirm_ok' } } })!;
  assert.deepEqual(v.log.map(l => l.event), ['confirm_ok', 'hold_ok', 'no_slot']);
  const old = view({ bookingId: 1, bookingLog: { k0: { at: 1, event: 'hold_ok' }, k1: { event: 'confirm_ok' }, k2: { at, event: 'verified' } } })!;
  assert.deepEqual(old.log.map(l => [l.event, l.at]), [['verified', at], ['confirm_ok', null], ['hold_ok', null]], 'no moment: last, as written');
});

test('a log too long for the panel: its latest lines', () => {
  const at = Date.UTC(2026, 11, 16, 6, 5);
  const lines = Object.fromEntries(Array.from({ length: LOG_SHOWN + 10 }, (_, i) => [`l${i}`, { at: at + i, event: 'players_sync_ok', detail: i }]));
  const v = view({ bookingId: 1, bookingLog: lines })!;
  assert.equal(v.log.length, LOG_SHOWN);
  assert.equal(v.log[0].at, at + LOG_SHOWN + 9);
});

test('each place of a log line is read again for its kind', () => {
  // soundGame holds the log's places the rules read to their kind; what it lets through is read again here.
  const game = soundGame(raw({ bookingId: 1, bookingLog: { a: { at: 'soon', event: 5 }, b: { at: 3, event: 'hold_ok', httpStatus: 9999 } } }));
  const v = gameView({ ...(game as object), id: 'g1' }, MEMBERS)!;
  for (const l of v.log) {
    assert.ok(l.at === null || typeof l.at === 'number');
    assert.equal(typeof l.event, 'string');
    assert.ok(l.status === null || (l.status >= 100 && l.status <= 599));
  }
});

test('a moment in words, by Ulaanbaatar\'s clock', () => {
  assert.equal(momentWords(Date.UTC(2026, 11, 16, 6, 5)), '2026.12.16 14:05');
  assert.equal(momentWords(Date.UTC(2026, 11, 31, 17, 30)), '2027.01.01 01:30');
  assert.equal(momentWords(null), '');
});
