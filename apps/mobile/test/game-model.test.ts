import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameRules, tournamentRules } from '@ubgolf/core/format-rules';
import type { Game } from '../src/data/games.ts';
import { setLang, t } from '../src/i18n/index.ts';
import { LOCK_AFTER_MS, gamePage, joinStep, memberIdsOf, moneyDetail, removal, shareText } from '../src/play/game-model.ts';

const at = (iso: string) => new Date(iso).getTime();
const before = at('2026-05-15T08:00:00');   // the morning before the game
const tee = at('2026-05-16T09:20:00');
const HOUR = 60 * 60 * 1000;

const P = (id: string, name = id) => ({ id, name });
const me = { id: 'me', role: 'member' };
const game = (over: Partial<Game> = {}): Game => ({
  id: 'g1', date: '2026-05-16', time: '09:20', location: 'Sky Resort Golf Club',
  createdBy: 'org', creatorName: 'Ганзориг', groupSize: 4,
  groups: [[P('org', 'Ганзориг'), P('a', 'Анар')], [P('me', 'Би')]],
  ...over,
});
type Ctx = Parameters<typeof gamePage>[1];
const page = (g: Game, over: Partial<Ctx> = {}) => gamePage(g, { viewer: me, now: before, t, ...over });

test('the header: when and where, holes and format, the organiser', () => {
  const p = page(game());
  assert.equal(p.date, '2026-05-16');
  assert.equal(p.time, '09:20');
  assert.equal(p.location, 'Sky Resort Golf Club');
  assert.equal(p.facts, '18 нүх · Stroke play');
  assert.equal(p.line2, 'Зохион байгуулагч: Ганзориг');
  assert.equal(p.locked, false);
});

test('nine holes say which nine', () => {
  assert.equal(page(game({ holes: 'front9', format: 'stableford' })).facts, '9 нүх · Эхний 9 · Stableford');
  assert.equal(page(game({ holes: 'back9' })).facts, '9 нүх · Сүүлийн 9 · Stroke play');
  assert.equal(page(game({ holes: 'full18', format: 'match' })).facts, '18 нүх · Match play');
});

test('the organiser is named from their member record, and is «you» to themselves', () => {
  const members = { org: { firstName: 'Ганзориг', lastName: 'Дорж' } };
  assert.equal(page(game(), { members }).line2, 'Зохион байгуулагч: Д. Ганзориг');
  assert.equal(page(game({ createdBy: 'me' })).line2, 'Зохион байгуулагч: Та');
  assert.equal(page(game({ creatorName: undefined })).line2, 'Зохион байгуулагч: —');
});

test('the club\'s 9/9 scoring, the circles and the lock are on the second line', () => {
  const p = page(game({ scoreMode: 'comp', targetCommunities: ['eagle'], isPrivate: true }));
  assert.equal(p.line2, 'Онооны горим 9/9 · Зохион байгуулагч: Ганзориг · Eagle-ийн гишүүдэд');
  assert.equal(p.locked, true);
  // 9/9 means something only on 18 holes of stroke play.
  assert.equal(page(game({ scoreMode: 'comp', holes: 'front9' })).line2, 'Зохион байгуулагч: Ганзориг');
  assert.equal(page(game({ scoreMode: 'comp', format: 'match' })).line2, 'Зохион байгуулагч: Ганзориг');
});

test('before the tee time: a member who is not in may join, one who is may leave', () => {
  const out = page(game(), { viewer: { id: 'x' } });
  assert.deepEqual(out.can, { join: true, leave: false, invite: false, edit: false });
  assert.equal(out.joined, false);
  const inIt = page(game());
  assert.deepEqual(inIt.can, { join: false, leave: true, invite: false, edit: false });
  assert.equal(inIt.joined, true);
  assert.equal(inIt.notice, null);
  assert.equal(inIt.live, false);
});

test('the organiser invites and edits; an admin edits', () => {
  assert.deepEqual(page(game(), { viewer: { id: 'org' } }).can, { join: false, leave: true, invite: true, edit: true });
  assert.deepEqual(page(game(), { viewer: { id: 'adm', role: 'admin' } }).can, { join: true, leave: false, invite: false, edit: true });
  // An organiser who does not play in their own game may still join it.
  assert.deepEqual(page(game({ createdBy: 'me', groups: [[P('a')]] })).can, { join: true, leave: false, invite: true, edit: true });
});

test('a game locks an hour after its tee time, as in V1', () => {
  // Inside the hour a late player still joins on the first tee.
  const late = page(game(), { viewer: { id: 'x' }, now: tee + LOCK_AFTER_MS - 1000 });
  assert.equal(late.live, true);
  assert.equal(late.readOnly, false);
  assert.equal(late.notice, null);
  assert.equal(late.can.join, true);

  const locked = page(game(), { viewer: { id: 'org' }, now: tee + LOCK_AFTER_MS + 1000 });
  assert.equal(locked.readOnly, true);
  assert.deepEqual(locked.can, { join: false, leave: false, invite: false, edit: false });
  assert.equal(locked.notice, 'liveGameNotice');
  assert.equal(t(locked.notice!), 'Тоглолт явагдаж байна (Засах боломжгүй)');

  const done = page(game({ finishedAt: tee + 4 * HOUR }), { now: tee + 5 * HOUR });
  assert.equal(done.live, false);
  assert.equal(done.notice, 'pastGameNotice');
  // Nobody pressed «finish»: a day later it is past all the same.
  assert.equal(page(game(), { now: tee + 25 * HOUR }).notice, 'pastGameNotice');
});

test('a game whose date cannot be read never locks and is never live', () => {
  const p = page(game({ date: 'soon' }), { viewer: { id: 'x' } });
  assert.equal(p.readOnly, false);
  assert.equal(p.live, false);
  assert.equal(p.can.join, true);
  assert.equal(p.scorecard, false);
});

test('the flights: the member\'s own first; seats, who may mark its card', () => {
  const p = page(game());
  assert.deepEqual(p.flights.map(f => [f.n, f.mine, f.count, f.free, f.canScore, f.canAdd]), [
    [2, true, '1/4', 3, true, false],
    [1, false, '2/4', 2, false, false],
  ]);
  assert.equal(p.seats, '3/8');
  // For someone who is in no flight, the game's own order.
  assert.deepEqual(page(game({ groups: [[P('a')], [P('b')], [P('c')]] }), { viewer: { id: 'x' } }).flights.map(f => f.n), [1, 2, 3]);
  assert.deepEqual(page(game({ groups: [[P('a')], [P('b')], [P('me')]] })).flights.map(f => f.n), [3, 1, 2]);
  // The organiser marks every flight and adds players; so does an admin. A marshal marks, and adds nobody.
  assert.deepEqual(page(game(), { viewer: { id: 'org' } }).flights.map(f => [f.canScore, f.canAdd]), [[true, true], [true, true]]);
  assert.deepEqual(page(game(), { viewer: { id: 'adm', role: 'admin' } }).flights.map(f => [f.canScore, f.canAdd]), [[true, true], [true, true]]);
  assert.deepEqual(page(game(), { viewer: { id: 'm', role: 'marshal' } }).flights.map(f => [f.canScore, f.canAdd]), [[true, false], [true, false]]);
  // Someone who is not in the game marks nobody.
  assert.deepEqual(page(game(), { viewer: { id: 'x' } }).flights.map(f => [f.mine, f.canScore, f.canAdd]), [[false, false, false], [false, false, false]]);
});

test('a full flight takes nobody; an empty one has no card to mark; a finished game takes nobody', () => {
  const full = game({ groups: [[P('a'), P('b'), P('c'), P('d')], []] });
  const org = { id: 'org' };
  assert.deepEqual(page(full, { viewer: org }).flights.map(f => [f.count, f.free, f.canAdd, f.canScore]), [
    ['4/4', 0, false, true],
    ['0/4', 4, true, false],
  ]);
  // While it is being played a late arrival can still be added…
  assert.equal(page(full, { viewer: org, now: tee + 2 * HOUR }).flights[1].canAdd, true);
  // …but not once it is finished.
  assert.equal(page({ ...full, finishedAt: tee + 4 * HOUR }, { viewer: org, now: tee + 5 * HOUR }).flights[1].canAdd, false);
});

test('a flight of three: the game\'s own size', () => {
  const p = page(game({ groupSize: 3, groups: [[P('a'), P('b'), P('me')]] }));
  assert.deepEqual(p.flights.map(f => [f.count, f.free]), [['3/3', 0]]);
  assert.equal(p.seats, '3/3');
});

test('a player\'s row: the member\'s own name, and only the HCP entered by hand for this game', () => {
  const members = {
    org: { firstName: 'Ганзориг', lastName: 'Дорж', hcpIndex: 9.8 },   // V1's own index: V2 never shows it
    a: { firstName: 'Анар', lastName: 'Бат' },
  };
  const p = page(game({ hcp: { a: 14 } }), { members, follows: { a: true }, followers: { org: true } });
  const flight = (n: number) => p.flights.find(f => f.n === n)!;
  assert.deepEqual(flight(1).players, [
    { id: 'org', name: 'Д. Ганзориг', initials: 'ДГ', you: false, hcp: null, following: false, followsYou: true, score: null, canRemove: false, canMove: false },
    { id: 'a', name: 'Б. Анар', initials: 'БА', you: false, hcp: 14, following: true, followsYou: false, score: null, canRemove: false, canMove: false },
  ]);
  // A player whose record was not read keeps the name the game carries.
  assert.deepEqual(flight(2).players, [
    { id: 'me', name: 'Би', initials: 'Б', you: true, hcp: null, following: false, followsYou: false, score: null, canRemove: false, canMove: false },
  ]);
});

test('the organiser may take any player out but themselves; so may an admin; nobody else may', () => {
  const g = game({ waitingList: [P('w', 'Вандан')] });
  const flags = (p: ReturnType<typeof page>) => [...p.flights.flatMap(f => f.players), ...p.waiting].map(x => [x.id, x.canRemove]).sort();
  const org = page(g, { viewer: { id: 'org' } });
  assert.equal(org.manages, true);
  assert.deepEqual(flags(org), [['a', true], ['me', true], ['org', false], ['w', true]]);
  // An admin who plays in the game: everyone but themselves, the organiser too.
  const adm = page(g, { viewer: { id: 'a', role: 'admin' } });
  assert.equal(adm.manages, true);
  assert.deepEqual(flags(adm), [['a', false], ['me', true], ['org', true], ['w', true]]);
  for (const viewer of [me, { id: 'x' }, { id: 'm', role: 'marshal' }, { id: 'w' }]) {
    const p = page(g, { viewer });
    assert.equal(p.manages, false);
    assert.ok(flags(p).every(([, can]) => can === false));
  }
  // A guest typed in by hand has no id to remove by.
  const guest = page(game({ groups: [[P('org'), { name: 'Зочин' }]] }), { viewer: { id: 'org' } });
  assert.deepEqual(guest.flights[0].players.map(x => x.canRemove), [false, false]);
});

test('the organiser changes the players until the game is over — longer than a member may join or leave', () => {
  const org = { id: 'org' };
  const playing = page(game(), { viewer: org, now: tee + 3 * HOUR });
  assert.equal(playing.readOnly, true, 'a member could not leave any more');
  assert.equal(playing.manages, true);
  assert.equal(playing.flights.find(f => f.n === 2)!.players[0].canRemove, true);
  assert.equal(playing.can.invite, false, 'nobody can be invited to a game nobody can join');
  const finished = page(game({ finishedAt: tee + 4 * HOUR }), { viewer: org, now: tee + 5 * HOUR });
  assert.equal(finished.manages, false);
  assert.ok(finished.flights.flatMap(f => f.players).every(x => !x.canRemove));
  assert.equal(page(game(), { viewer: org, now: tee + 25 * HOUR }).manages, false);
});

test('what removing a player would do: a seat given up or a place in the queue, and whether somebody waits for the seat', () => {
  const g = game({ groups: [[P('org', 'Ганзориг'), P('a', 'Анар')]], waitingList: [P('w', 'Вандан')] });
  const org = page(g, { viewer: { id: 'org' } });
  assert.deepEqual(removal(org, 'a'), { name: 'Анар', from: 'seat', next: true });
  assert.deepEqual(removal(org, 'w'), { name: 'Вандан', from: 'waiting', next: false });
  assert.deepEqual(removal(page(game(), { viewer: { id: 'org' } }), 'a'), { name: 'Анар', from: 'seat', next: false });
  // Not their own row, not somebody who has left meanwhile, and not for a member who does not manage the game.
  assert.equal(removal(org, 'org'), null);
  assert.equal(removal(org, 'gone'), null);
  assert.equal(removal(org, ''), null);
  assert.equal(removal(page(g), 'a'), null);
});

test('a hand-entered HCP of 0 is an HCP; anything that is not a number is none', () => {
  const p = page(game({ hcp: { org: 0, a: '14' as unknown as number } }));
  assert.deepEqual(p.flights.find(f => f.n === 1)!.players.map(x => x.hcp), [0, null]);
});

test('a player\'s card on the page: gross, to par, holes played', () => {
  // Sky Resort opens 5-4-4: 6, 4, 5 is two over after three.
  const a = (g: Game) => page(g).flights.find(f => f.n === 1)!.players[1].score;
  assert.deepEqual(a(game({ scores: { a: { holes: { 1: 6, 2: 4, 3: 5 } } } })), { total: 15, toPar: '+2', thru: 3, done: false });
  const fours = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [String(i + 1), 4]));
  assert.deepEqual(a(game({ scores: { a: { holes: fours(18) } } })), { total: 72, toPar: 'E', thru: 18, done: true });
  // A nine-hole game is done at nine.
  assert.deepEqual(a(game({ holes: 'back9', scores: { a: { holes: fours(9) } } })), { total: 36, toPar: 'E', thru: 9, done: true });
  // A course with no card: the gross alone.
  assert.deepEqual(a(game({ location: 'Хүй долоон худаг', scores: { a: { holes: { 1: 5 } } } })), { total: 5, toPar: null, thru: 1, done: false });
  assert.equal(a(game()), null);
});

test('the waiting list, and the member\'s own place on it', () => {
  const g = game({ groups: [[P('a'), P('b'), P('c'), P('d')]], waitingList: [P('w1', 'Эхний'), P('me', 'Би')] });
  const p = page(g);
  assert.deepEqual(p.waiting.map(w => [w.id, w.name, w.you]), [['w1', 'Эхний', false], ['me', 'Би', true]]);
  assert.equal(p.waitingPos, 2);
  // Waiting is being in the game: the member may leave it, and is not offered «join» again.
  assert.equal(p.joined, true);
  assert.deepEqual(p.can, { join: false, leave: true, invite: false, edit: false });
  assert.equal(p.seats, '4/4');
  assert.equal(p.flights[0].mine, false);
  assert.equal(page(g, { viewer: { id: 'x' } }).waitingPos, null);
  assert.equal(page(game()).waitingPos, null);
  assert.deepEqual(page(game()).waiting, []);
});

test('a waiting list the database handed back as an object', () => {
  const p = page(game({ waitingList: { 1: P('w1'), 3: P('me') } }));
  assert.deepEqual(p.waiting.map(w => w.id), ['w1', 'me']);
  assert.equal(p.waitingPos, 2);
});

test('the invitations are the organiser\'s own list: who joined, who waits, who has not answered', () => {
  const g = game({ createdBy: 'me', invitedIds: ['a', 'w', 'n', 'gone'], groups: [[P('me', 'Би'), P('a', 'Анар')]], waitingList: [P('w', 'Вандан')] });
  const members = { n: { firstName: 'Номин', lastName: 'Эрдэнэ' } };
  assert.deepEqual(page(g, { members }).invites, [
    { id: 'a', name: 'Анар', status: 'joined' },         // not read: the name the game carries
    { id: 'w', name: 'Вандан', status: 'waiting' },
    { id: 'n', name: 'Э. Номин', status: 'invited' },
    { id: 'gone', name: '—', status: 'invited' },        // never a bare database id
  ]);
  assert.equal(page(g, { viewer: { id: 'a' } }).invites, null);
  assert.equal(page(g, { viewer: { id: 'adm', role: 'admin' } }).invites, null);
  assert.equal(page(game({ createdBy: 'me' })).invites, null);   // nobody was invited
  // A list the database handed back with a gap in it, a member named twice: read as the changes to it read it.
  const gapped = game({ createdBy: 'me', invitedIds: { 0: 'a', 2: 'n', 3: 'a' } as unknown as string[], groups: [[P('me', 'Би'), P('a', 'Анар')]] });
  assert.deepEqual(page(gapped, { members }).invites!.map(i => [i.id, i.status]), [['a', 'joined'], ['n', 'invited']]);
  assert.equal(page(game({ createdBy: 'me', invitedIds: 'a' as unknown as string[] })).invites, null);
});

test('the organiser\'s notes, trimmed; none when there are none', () => {
  assert.equal(page(game({ description: '  Shotgun 09:20. Карт авна.  ' })).description, 'Shotgun 09:20. Карт авна.');
  assert.equal(page(game({ description: '   ' })).description, null);
  assert.equal(page(game()).description, null);
});

test('a game played two a side has its format\'s rulebook: a line for the tee group, then the format\'s block', () => {
  const rules = (format: unknown) => page(game({ format: format as Game['format'] })).rules;
  for (const [format, title] of [['scramble', 'SCRAMBLE'], ['fourball', 'FOURBALL'], ['foursome', 'FOURSOMES']]) {
    const doc = rules(format);
    // The shared reading's own document, the same one each time the page is worked out.
    assert.equal(doc, gameRules({ format }), format);
    assert.equal(doc, rules(format), format);
    assert.deepEqual([doc?.lead.map(b => b.kind), doc?.sections.map(s => s.title.split(' ')[0])], [['text'], [title]], format);
    // The block is the one a tournament of the format has; the line before it is the game's own.
    assert.deepEqual(doc?.sections, tournamentRules({ format })?.sections, format);
    assert.notEqual(doc, tournamentRules({ format }), format);
  }
  // Every other format has none: each player's own ball, or a match of two.
  for (const format of ['stroke', 'match', 'skins', 'stableford', undefined, null, '', 'Scramble', 'ryder', 'constructor', ['scramble'], 7]) {
    assert.equal(rules(format), null, String(format));
  }
  // The rulebook is the club's words: the same in English, to whoever looks, whatever the game is doing.
  setLang('en');
  try {
    assert.equal(page(game({ format: 'fourball' })).rules, gameRules({ format: 'fourball' }));
  } finally {
    setLang('mn');
  }
  assert.equal(page(game({ format: 'foursome' }), { viewer: { id: 'x' } }).rules, gameRules({ format: 'foursome' }));
  assert.equal(page(game({ format: 'foursome', date: '2026-01-01' })).rules, gameRules({ format: 'foursome' }));
});

test('how a game is joined: at a press, or past the seat\'s price when a tee time is booked that the club still holds', () => {
  assert.equal(joinStep(game()), 'press');
  assert.equal(joinStep(game({ bookingId: 5512 })), 'pay');
  // A booking the club cancelled has no seat to pay for.
  assert.equal(joinStep(game({ bookingId: 5512, bookingCancelled: true })), 'press');
});

test('joining: a seat while a flight has room, else the waiting list', () => {
  const x = { viewer: { id: 'x' } };
  assert.deepEqual(page(game(), x).join, { to: 'seat', step: 'press' });
  assert.deepEqual(page(game({ bookingId: 5512 }), x).join, { to: 'seat', step: 'pay' });
  const full = game({ groupSize: 2, groups: [[P('org'), P('a')], [P('me'), P('b')]] });
  assert.deepEqual(page(full, x).join, { to: 'waiting', step: 'press' });
  assert.deepEqual(page({ ...full, bookingId: 5512 }, x).join, { to: 'waiting', step: 'pay' });
  // A flight the organiser filled past its size does not hide the room in another: the join itself seats there.
  const over = game({ groupSize: 2, groups: [[P('org'), P('a'), P('c')], [P('b')]] });
  assert.deepEqual(page(over, x).join, { to: 'seat', step: 'press' });
  // A game with no flight yet has a first one to sit in.
  assert.deepEqual(page(game({ groups: undefined }), x).join, { to: 'seat', step: 'press' });
});

test('nothing to join for a member who is in the game, nor once it has locked', () => {
  assert.equal(page(game()).join, null);
  assert.equal(page(game({ groups: [[P('org')]], waitingList: [P('me')] })).join, null);
  assert.equal(page(game(), { viewer: { id: 'x' }, now: tee + LOCK_AFTER_MS + 1 }).join, null);
  // Up to the hour after the tee time it is still offered, as the join still takes it.
  assert.deepEqual(page(game(), { viewer: { id: 'x' }, now: tee + LOCK_AFTER_MS }).join, { to: 'seat', step: 'press' });
});

test('leaving: what the member gives up — a seat, or a place on the waiting list — and whether somebody waits for the seat', () => {
  assert.deepEqual(page(game()).leave, { from: 'seat', next: false });
  assert.deepEqual(page(game({ waitingList: [P('w')] })).leave, { from: 'seat', next: true });
  // A waiting list the database handed back as an object, with a hole in it.
  assert.deepEqual(page(game({ waitingList: { 1: P('w') } as Game['waitingList'] })).leave, { from: 'seat', next: true });
  // Leaving the waiting list frees no seat for anyone.
  assert.deepEqual(page(game({ groups: [[P('org'), P('a')]], waitingList: [P('me'), P('w')] })).leave, { from: 'waiting', next: false });
  assert.equal(page(game(), { viewer: { id: 'x' } }).leave, null);
  assert.equal(page(game(), { now: tee + LOCK_AFTER_MS + 1 }).leave, null);
});

test('a tee time booked that the club still holds: the seat taken or given up is a seat on it', () => {
  assert.equal(page(game()).booked, false);
  assert.equal(page(game({ bookingId: 5512 })).booked, true);
  assert.equal(page(game({ bookingId: 5512, bookingCancelled: true })).booked, false);
});

test('a booking the club was not told a change of: said to the organiser, an admin and whoever\'s change it was', () => {
  const log = { '-N1': { at: 1, event: 'players_sync_ok', by: 'a' }, '-N2': { at: 2, event: 'players_sync_failed', by: 'x' } };
  const g = game({ bookingId: 5512, bookingLog: log });
  // The member whose leaving did not reach the club is out of the game by now, and is still told.
  assert.equal(page(g, { viewer: { id: 'x' } }).syncFailed, true);
  assert.equal(page(g, { viewer: { id: 'org' } }).syncFailed, true);
  assert.equal(page(g, { viewer: { id: 'adm', role: 'admin' } }).syncFailed, true);
  // Another player can do nothing about it.
  assert.equal(page(g).syncFailed, false);
  // The organiser tried again and that failed too: the member is still told.
  const again = game({ bookingId: 5512, bookingLog: { ...log, '-N3': { at: 3, event: 'players_sync_failed', by: 'org' } } });
  assert.equal(page(again, { viewer: { id: 'x' } }).syncFailed, true);
});

test('nothing is said of the booking once the club has the players, has cancelled it, or the game has locked', () => {
  const failed = { '-N1': { at: 1, event: 'players_sync_failed', by: 'me' } };
  assert.equal(page(game({ bookingId: 5512, bookingLog: failed })).syncFailed, true);
  assert.equal(page(game({ bookingId: 5512, bookingLog: { ...failed, '-N2': { at: 2, event: 'players_sync_ok', by: 'org' } } })).syncFailed, false);
  assert.equal(page(game({ bookingId: 5512, bookingCancelled: true, bookingLog: failed })).syncFailed, false);
  assert.equal(page(game({ bookingLog: failed })).syncFailed, false);
  assert.equal(page(game({ bookingId: 5512 })).syncFailed, false);
  assert.equal(page(game({ bookingId: 5512, bookingLog: failed }), { now: tee + LOCK_AFTER_MS + 1 }).syncFailed, false);
});

test('the scorecard is offered once the game has teed off or has a score', () => {
  assert.equal(page(game()).scorecard, false);
  assert.equal(page(game({ scores: { a: { holes: { 1: 5 } } } })).scorecard, true);
  assert.equal(page(game(), { now: tee + 60_000 }).scorecard, true);
});

test('every format\'s card opens in the app, on the same terms', () => {
  const teedOff = { now: tee + 60_000 };
  // A game saved before formats existed is stroke play.
  for (const format of ['stroke', undefined, 'match', 'skins', 'stableford', 'scramble', 'fourball', 'foursome']) {
    assert.equal(page(game({ format }), teedOff).scorecard, true, format);
    assert.equal(page(game({ format })).scorecard, false, format);
  }
  // A team ball is a score too.
  assert.equal(page(game({ format: 'scramble', teamScores: { 'a+org': { holes: { 1: 4 } } } })).scorecard, true);
});

test('the member\'s own green fee on a booked tee time, as MTBogd last told it', () => {
  const booked = game({ bookingId: 5512, bookingQuote: { due: { me: 180000, a: 180000 }, paid: { a: true } } });
  assert.deepEqual(page(booked).mySeat, { amount: 180000, paid: false });
  assert.deepEqual(page(booked, { viewer: { id: 'a' } }).mySeat, { amount: 180000, paid: true });
  assert.equal(page(booked, { viewer: { id: 'x' } }).mySeat, null);                    // not in the game
  assert.equal(page({ ...booked, bookingCancelled: true }).mySeat, null);
  assert.equal(page(game({ bookingQuote: { due: { me: 180000 } } })).mySeat, null);    // no booking
  assert.equal(page(game({ bookingId: 5512 })).mySeat, null);                          // MTBogd has not said yet
});

test('a seat the club has not been asked about since it was taken: its price is said to be on its way, or not to be had', () => {
  const seated = (joinedAt?: number, over: Partial<Game> = {}) =>
    game({ bookingId: 5512, groups: [[P('org', 'Ганзориг')], [{ id: 'me', name: 'Би', joinedAt }]], ...over });
  // No quote on the game yet.
  assert.equal(page(seated(100)).mySeat, null, 'nobody is asking: nothing to say');
  assert.equal(page(seated(100), { money: null }).mySeat, null);
  assert.equal(page(seated(100), { money: 'asking' }).mySeat, 'asking');
  assert.equal(page(seated(100), { money: 'failed' }).mySeat, 'unknown');
  // A quote taken before the member sat down says nothing of their seat.
  const older = seated(100, { bookingQuote: { amount: 180000, paidSeats: 0, due: { org: 180000 }, at: 99 } });
  assert.equal(page(older, { money: 'asking' }).mySeat, 'asking');
  assert.equal(page(older, { money: 'failed' }).mySeat, 'unknown');
  assert.equal(page(older).mySeat, null);
  // The club's seats read since, and it named no price for this one: nothing is said, whether it is being asked again or not.
  for (const at of [100, 101]) {
    for (const paidSeats of [0, 1]) {
      const since = seated(100, { bookingQuote: { amount: 500000, paidSeats, at } });
      assert.equal(page(since, { money: 'asking' }).mySeat, null);
      assert.equal(page(since, { money: 'failed' }).mySeat, null);
    }
  }
  // A quote made from the booking's record alone — the club could not say who has paid — holds no list of seats:
  // however new it is, the seat has not been asked about.
  const recordOnly = seated(100, { bookingQuote: { amount: 480000, unit: 180000, memberUnit: 120000, seats: 3, at: 101 } });
  assert.equal(page(recordOnly, { money: 'failed' }).mySeat, 'unknown');
  assert.equal(page(recordOnly, { money: 'asking' }).mySeat, 'asking');
  assert.equal(page(recordOnly).mySeat, null);
  // A price already known stays where it is while the club is asked again, and when it cannot be.
  const priced = seated(100, { bookingQuote: { amount: 360000, due: { me: 180000 }, at: 50 } });
  assert.deepEqual(page(priced, { money: 'asking' }).mySeat, { amount: 180000, paid: false });
  assert.deepEqual(page(priced, { money: 'failed' }).mySeat, { amount: 180000, paid: false });
  // The phone's own question, answered: an answer that said nothing new is not written, and the quote on the game
  // stays as old as it was. If that question was put since the seat was taken, the seats have been read — and the
  // club names no price for this one.
  for (const state of ['asking', 'failed'] as const) {
    assert.equal(page(older, { money: state, moneyReadAt: 100 }).mySeat, null);
    assert.equal(page(older, { money: state, moneyReadAt: 101 }).mySeat, null);
    assert.equal(page(seated(100), { money: state, moneyReadAt: 100 }).mySeat, null, 'with no quote on the game at all');
    assert.equal(page(recordOnly, { money: state, moneyReadAt: 102 }).mySeat, null);
  }
  // One put before the seat was taken told nothing of it.
  assert.equal(page(older, { money: 'asking', moneyReadAt: 99 }).mySeat, 'asking');
  assert.equal(page(older, { money: 'failed', moneyReadAt: 99 }).mySeat, 'unknown');
  assert.equal(page(seated(100), { money: 'asking', moneyReadAt: 99 }).mySeat, 'asking');
  // The club given the players again since its seats were last read — somebody left, and the first to wait got
  // the seat, keeping the time they joined the list: the quote is from before that list.
  const toldAt = (at: number, event = 'players_sync_ok') => ({ bookingLog: { '-L1': { at: 60, event: 'players_sync_ok' }, '-L2': { at, event } } });
  const movedUp = seated(50, { bookingQuote: { amount: 360000, paidSeats: 0, due: { org: 180000 }, at: 100 }, ...toldAt(150) });
  assert.equal(page(movedUp, { money: 'asking' }).mySeat, 'asking');
  assert.equal(page(movedUp, { money: 'failed' }).mySeat, 'unknown');
  assert.equal(page(movedUp, { money: 'asking', moneyReadAt: 149 }).mySeat, 'asking');
  assert.equal(page(movedUp, { money: 'asking', moneyReadAt: 150 }).mySeat, null, 'read since');
  assert.equal(page({ ...movedUp, bookingQuote: { ...movedUp.bookingQuote, at: 150 } }, { money: 'asking' }).mySeat, null, 'a quote since');
  // A list that did not get there is not one the club has; one from before the quote changes nothing.
  assert.equal(page({ ...movedUp, ...toldAt(150, 'players_sync_failed') }, { money: 'asking' }).mySeat, null);
  assert.equal(page({ ...movedUp, ...toldAt(100) }, { money: 'asking' }).mySeat, null);
  // A seat with no time of its own — an old game's — is owed a price only while the game has no quote at all.
  assert.equal(page(seated(undefined), { money: 'asking' }).mySeat, 'asking');
  assert.equal(page(seated(undefined, { bookingQuote: { amount: 500000, paidSeats: 0, at: 5 } }), { money: 'asking' }).mySeat, null);
  assert.equal(page(seated(undefined), { money: 'asking', moneyReadAt: 5 }).mySeat, null, 'or once the phone has had an answer');
  // A quote that does not say when it was taken counts for nothing.
  assert.equal(page(seated(100, { bookingQuote: { amount: 500000, paidSeats: 0 } }), { money: 'asking' }).mySeat, 'asking');
});

test('no price is owed to one who only waits, to one who is not in the game, or where the club holds no booking', () => {
  const waiting = game({ bookingId: 5512, groups: [[P('org')]], waitingList: [{ id: 'me', name: 'Би', joinedAt: 100 }] });
  assert.equal(page(waiting, { money: 'asking' }).mySeat, null);
  assert.equal(page(game({ bookingId: 5512 }), { viewer: { id: 'x' }, money: 'asking' }).mySeat, null);
  assert.equal(page(game(), { money: 'asking' }).mySeat, null);
  assert.equal(page(game({ bookingId: 5512, bookingCancelled: true }), { money: 'asking' }).mySeat, null);
  assert.equal(page(game({ bookingId: 5512, bookingCancelled: true }), { money: 'failed' }).mySeat, null);
});

test('the booking code is the organiser\'s alone', () => {
  const booked = game({ bookingId: 5512, bookingCode: 'K7Q2M' });
  assert.equal(page(booked, { viewer: { id: 'org' } }).bookingCode, 'K7Q2M');
  assert.equal(page(booked).bookingCode, null);
  assert.equal(page(booked, { viewer: { id: 'adm', role: 'admin' } }).bookingCode, null);
  assert.equal(page(game(), { viewer: { id: 'org' } }).bookingCode, null);
});

test('a booking cancelled at the club is said to be, under the code it still has', () => {
  const booked = game({ bookingId: 5512, bookingCode: 'K7Q2M' });
  const org = { viewer: { id: 'org' } };
  assert.equal(page(booked, org).bookingCancelled, false);
  assert.equal(page({ ...booked, bookingCancelled: true }, org).bookingCancelled, true);
  assert.equal(page({ ...booked, bookingCancelled: true }, org).bookingCode, 'K7Q2M');
  // Only what the record says outright: any other value is not a cancellation.
  assert.equal(page({ ...booked, bookingCancelled: 'true' as unknown as boolean }, org).bookingCancelled, false);
  // With no code shown there is nothing to say it under: not to a player, not to an admin, not of a game never booked.
  assert.equal(page({ ...booked, bookingCancelled: true }).bookingCancelled, false);
  assert.equal(page({ ...booked, bookingCancelled: true }, { viewer: { id: 'adm', role: 'admin' } }).bookingCancelled, false);
  assert.equal(page(game({ bookingCancelled: true }), org).bookingCancelled, false);
});

test('the booking\'s total stands under its code, for the organiser alone: what it is made of and the seats paid', () => {
  const quote = { amount: 760000, unit: 380000, memberUnit: 300000, seats: 2, customerType: 'guest', paidSeats: 1, balanceDue: 380000, due: { org: 380000, a: 380000 }, paid: { a: true }, at: 5 };
  const booked = game({ bookingId: 5512, bookingCode: 'K7Q2M', bookingQuote: quote });
  const org = { viewer: { id: 'org' } };
  assert.deepEqual(page(booked, org).bookingMoney, { total: 760000, detail: '2 × 380,000₮ · төлсөн 1/2' });
  // It stays as it is while the club is asked again, and when it cannot be.
  assert.deepEqual(page(booked, { ...org, money: 'asking' }).bookingMoney, { total: 760000, detail: '2 × 380,000₮ · төлсөн 1/2' });
  assert.deepEqual(page(booked, { ...org, money: 'failed' }).bookingMoney, { total: 760000, detail: '2 × 380,000₮ · төлсөн 1/2' });
  // Nobody else is told: not a player, not an admin.
  assert.equal(page(booked).bookingMoney, null);
  assert.equal(page(booked, { viewer: { id: 'adm', role: 'admin' } }).bookingMoney, null);
  // With no code there is no block for it to stand in.
  assert.equal(page(game({ bookingId: 5512, bookingQuote: quote }), org).bookingMoney, null);
  // A booking the club has cancelled keeps what was last known, as on V1's page.
  assert.deepEqual(page({ ...booked, bookingCancelled: true }, org).bookingMoney, { total: 760000, detail: '2 × 380,000₮ · төлсөн 1/2' });
  // Paid before the app kept a quote: what was paid is the total.
  assert.deepEqual(page(game({ bookingId: 5512, bookingCode: 'K7Q2M', bookingPaid: true, paidAmount: 500000 }), org).bookingMoney, { total: 500000, detail: null });
});

test('until the club has been read, the organiser is told what the page\'s own question is doing', () => {
  const booked = game({ bookingId: 5512, bookingCode: 'K7Q2M' });
  const org = { viewer: { id: 'org' } };
  assert.equal(page(booked, org).bookingMoney, null);
  assert.equal(page(booked, { ...org, money: 'asking' }).bookingMoney, 'asking');
  assert.equal(page(booked, { ...org, money: 'failed' }).bookingMoney, 'unknown');
  // The club answered, and named no price for the booking: there is nothing to wait for, now or when it is asked again.
  assert.equal(page(booked, { ...org, money: 'asking', moneyReadAt: 5 }).bookingMoney, null);
  assert.equal(page(booked, { ...org, money: 'failed', moneyReadAt: 5 }).bookingMoney, null);
  // A quote with no total is not one.
  assert.equal(page({ ...booked, bookingQuote: { due: { a: 180000 }, at: 5 } }, { ...org, money: 'asking' }).bookingMoney, 'asking');
  // Nothing is being asked about a booking the club has cancelled.
  assert.equal(page({ ...booked, bookingCancelled: true }, { ...org, money: 'asking' }).bookingMoney, null);
  assert.equal(page(booked, { money: 'asking' }).bookingMoney, null, 'a player is not told');
  // With no code there is no block to say it in.
  assert.equal(page(game({ bookingId: 5512 }), { ...org, money: 'asking' }).bookingMoney, null);
});

test('what a total is made of, in a line', () => {
  const line = (over: object) => ({ total: 760000, split: null, rate: null, paid: null, ...over }) as Parameters<typeof moneyDetail>[0];
  assert.equal(moneyDetail(line({}), t), null);
  assert.equal(moneyDetail(line({ split: { seats: 2, each: 380000 } }), t), '2 × 380,000₮');
  // Members and guests on one booking pay different seats: only how many there are.
  assert.equal(moneyDetail(line({ split: { seats: 3, each: null }, paid: { seats: 1, of: 3 } }), t), '3 суудал · төлсөн 1/3');
  // The booker alone: whose rate it is, and one seat is not written out as «1 × …».
  assert.equal(moneyDetail(line({ split: { seats: 1, each: 300000 }, rate: 'member', paid: { seats: 0, of: 1 } }), t), 'Гишүүний үнэ · төлсөн 0/1');
  assert.equal(moneyDetail(line({ split: { seats: 1, each: 380000 }, rate: 'guest' }), t), 'Зочны үнэ');
  assert.equal(moneyDetail(line({ paid: { seats: 2, of: 2 } }), t), 'Төлсөн 2/2');
  assert.equal(moneyDetail(line({ split: { seats: 1, each: null } }), t), null);
});

test('the names a page needs: players, the waiting, the organiser — and the invited, for the organiser', () => {
  const g = game({ invitedIds: ['n', 'a'], waitingList: [P('w')] });
  assert.deepEqual(memberIdsOf(g, 'me'), ['org', 'a', 'me', 'w']);
  assert.deepEqual(memberIdsOf(g, 'org'), ['org', 'a', 'me', 'w', 'n']);
  assert.deepEqual(memberIdsOf(g, undefined), ['org', 'a', 'me', 'w']);
  assert.deepEqual(memberIdsOf(game({ invitedIds: { 1: 'n', 4: 'k' } as unknown as string[] }), 'org'), ['org', 'a', 'me', 'n', 'k']);
  // A guest typed in by hand has no id: nothing to read.
  assert.deepEqual(memberIdsOf(game({ groups: [[{ name: 'Зочин' }, P('a')]], createdBy: undefined }), 'me'), ['a']);
});

test('sharing a game: what, where, when, and V1\'s own invitation link', () => {
  assert.equal(
    shareText(game(), 'Маргааш · Бямба', 'https://ubgolf.club', t),
    'Гольф тоглолт\nSky Resort Golf Club\nМаргааш · Бямба 09:20\nhttps://ubgolf.club/#/join/g1',
  );
  assert.equal(
    shareText(game({ location: '', time: undefined }), '', 'https://ubgolf.club', t),
    'Гольф тоглолт\nhttps://ubgolf.club/#/join/g1',
  );
});

// ---- Sky Resort: flights on tee times of their own (the owner's word of 2026-12-22) ----

test('flights on tee times of their own: each flight its time, to the organiser its code and money', () => {
  setLang('mn');
  const split = game({
    bookingId: 1, bookingCode: 'C1', flightCount: 2,
    bookingQuote: { amount: 360000, unit: 180000, seats: 2, due: { org: 180000, a: 180000 }, paidSeats: 0, at: 1 },
    flightBookings: { f2: { bookingId: 2, bookingCode: 'C2', time: '09:40', bookingQuote: { amount: 180000, unit: 180000, seats: 1, due: { me: 180000 }, paid: { me: true }, paidSeats: 1, at: 1 } } },
  });
  const org = page(split, { viewer: { id: 'org' } });
  const byN = Object.fromEntries(org.flights.map(f => [f.n, f]));
  assert.equal(byN[1].tee?.time, '09:20');
  assert.equal(byN[1].tee?.code, 'C1');
  assert.equal(byN[1].tee?.money?.total, 360000);
  assert.equal(byN[2].tee?.time, '09:40');
  assert.equal(byN[2].tee?.code, 'C2');
  assert.equal(byN[2].tee?.money?.total, 180000);
  // A player sees the times, not the codes; their seat is on their own flight's booking.
  const mine = page(split);
  assert.equal(mine.flights[0].n, 2);
  assert.equal(mine.flights[0].tee?.time, '09:40');
  assert.equal(mine.flights[0].tee?.code, null);
  assert.deepEqual(mine.mySeat, { amount: 180000, paid: true });
  assert.deepEqual(page(split, { viewer: { id: 'a' } }).mySeat, { amount: 180000, paid: false });
  // One tee time for the whole game: no tee line.
  assert.equal(page(game({ bookingId: 1 })).flights[0].tee, null);
});

test('«+ Флайт нэмэх» on a booked tee time: the organiser, with somebody waiting', () => {
  const full = game({
    bookingId: 1, groups: [[P('org'), P('a'), P('b'), P('c')]], waitingList: [P('w1'), P('w2')],
  });
  assert.equal(page(full, { viewer: { id: 'org' } }).bookFlight, true);
  assert.equal(page(full).bookFlight, false, 'not the organiser');
  assert.equal(page({ ...full, waitingList: [] }, { viewer: { id: 'org' } }).bookFlight, false, 'nobody waiting');
  assert.equal(page({ ...full, bookingId: undefined }, { viewer: { id: 'org' } }).bookFlight, false, 'no tee time booked');
  assert.equal(page({ ...full, location: 'Elsewhere' }, { viewer: { id: 'org' } }).bookFlight, false, 'not the club\'s course');
});
