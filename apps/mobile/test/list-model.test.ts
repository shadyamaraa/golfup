import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Game } from '../src/data/games.ts';
import { t } from '../src/i18n/index.ts';
import { FILTERS, audienceLabel, cardAt, cardWidth, feed, flightOf, formatLabel, gameRow, pastRow } from '../src/play/list-model.ts';

const now = new Date('2026-05-15T08:00:00').getTime();   // a Friday morning
const me = { id: 'me', role: 'member', communities: ['eagle'] };
const circles = [{ id: 'eagle', label: 'Eagle' }, { id: 'star', label: 'Star' }];
const P = (id: string, name = id) => ({ id, name });
const game = (over: Partial<Game> = {}): Game => ({
  id: 'g1', date: '2026-05-16', time: '09:20', location: 'Sky Resort Golf Club',
  createdBy: 'org', creatorName: 'Ганзориг', groupSize: 4, groups: [[P('org', 'Ганзориг')]],
  ...over,
});
const ctx = { viewer: me, follows: {}, circles, now, t };

test('the six filters, in V1\'s order and with V1\'s names', () => {
  assert.deepEqual(FILTERS.map(f => f.id), ['all', 'mine', 'community', 'recommended', 'joined', 'following']);
  assert.deepEqual(FILTERS.map(f => t(f.label)), ['Бүх тоглолт', 'Миний тоглолт', 'Миний тойрог', 'Санал болгох', 'Уригдсан', 'Дагаж байгаа']);
});

test('a game someone else organises: their name, the seats, «open»', () => {
  const { roster, ...row } = gameRow(game(), ctx);
  assert.deepEqual(row, {
    id: 'g1', time: '09:20', location: 'Sky Resort Golf Club', sub: 'Ганзориг', locked: false, tag: 'open', count: '1/4', seats: { taken: 1, slots: 4 },
  });
  assert.deepEqual(roster.flights.map(f => [f.n, f.players.map(p => p.id), f.free]), [[1, ['org'], 3]]);
});

test('a card names who plays, the member\'s own flight first, as Home\'s next game does', () => {
  const g = game({ groups: [[P('org'), P('a')], [P('me'), P('c')]], hcp: { me: 12, c: 7.5 }, waitingList: [P('w')] });
  const { roster } = gameRow(g, ctx);
  assert.deepEqual(roster.flights.map(f => [f.n, f.players.map(p => p.id), f.free]), [[2, ['me', 'c'], 2], [1, ['org', 'a'], 2]]);
  assert.deepEqual(roster.flights[0].players.map(p => [p.you, p.hcp]), [[true, 12], [false, 7.5]]);
  assert.equal(roster.waiting, 1);
  // Someone signed out (no member) is no one in the list.
  assert.equal(gameRow(g, { ...ctx, viewer: null }).roster.flights[0].n, 1);
});

test('the line under the course: organiser, the member\'s flight, who they follow, the circles, the format', () => {
  const joined = game({
    format: 'stableford', targetCommunities: ['eagle', 'star'],
    groups: [[P('org'), P('a'), P('b')], [P('me'), P('c')]],
  });
  const follows = { a: true, c: true, elsewhere: true };
  const row = gameRow(joined, { ...ctx, follows });
  assert.equal(row.sub, 'Ганзориг · 2-р флайт · 2 дагадаг · Eagle, Star-ийн гишүүдэд · Stableford');
  assert.equal(row.count, '5/8');
  // The organiser knows who is in their own game: no count of the followed there.
  const own = gameRow({ ...joined, createdBy: 'me', creatorName: 'Би' }, { ...ctx, follows });
  assert.equal(own.sub, 'Та зохион байгуулсан · 2-р флайт · Eagle, Star-ийн гишүүдэд · Stableford');
});

test('the member is not counted among the players they follow', () => {
  const row = gameRow(game({ groups: [[P('org'), P('me')]] }), { ...ctx, follows: { me: true, org: true } });
  assert.equal(row.sub, 'Ганзориг · 1 дагадаг');
});

test('the flight is named only in a game of several, and only for a member who is in one', () => {
  assert.equal(flightOf(game({ groups: [[P('me')]] }), 'me'), null);
  assert.equal(flightOf(game({ groups: [[P('me')], [P('a')]] }), 'me'), 1);
  assert.equal(flightOf(game({ groups: [[P('a')], [P('b')], [P('me')]] }), 'me'), 3);
  assert.equal(flightOf(game({ groups: [[P('a')], [P('b')]] }), 'me'), null);
  assert.equal(flightOf(game({ groups: [[P('a')], [P('b')]] }), undefined), null);
});

test('who a circle game is shown to', () => {
  assert.equal(audienceLabel(game(), circles, t), null);
  assert.equal(audienceLabel(game({ targetCommunities: ['all'] }), circles, t), null);
  assert.equal(audienceLabel(game({ targetCommunity: 'eagle' }), circles, t), 'Eagle-ийн гишүүдэд');   // older games carry one circle
  assert.equal(audienceLabel(game({ targetCommunities: ['star', 'eagle'] }), circles, t), 'Star, Eagle-ийн гишүүдэд');
  // Before the admin's circles are read, the built-in names; an id nobody knows reads as itself.
  assert.equal(audienceLabel(game({ targetCommunities: ['khan_bogd'] }), undefined, t), 'Khan Bogd-ийн гишүүдэд');
  assert.equal(audienceLabel(game({ targetCommunities: ['new_one'] }), circles, t), 'new_one-ийн гишүүдэд');
});

test('a game for the organiser\'s followers says so', () => {
  assert.equal(audienceLabel(game({ audience: 'followers' }), circles, t), 'Дагагчдад');
  assert.equal(audienceLabel(game({ audience: 'followers', targetCommunities: ['eagle'] }), circles, t), 'Дагагчдад · Eagle-ийн гишүүдэд');
  // Only that one word is an audience: anything else on the field is a game open to all.
  assert.equal(audienceLabel(game({ audience: 'everyone' }), circles, t), null);
  assert.equal(audienceLabel(game({ audience: null }), circles, t), null);
  // It stands in the list row and on the game's page with the rest of the line.
  assert.match(gameRow(game({ audience: 'followers', createdBy: 'a', creatorName: 'Bat' }), { viewer: { id: 'me' }, t }).sub, /Дагагчдад/);
});

test('the format is named unless it is plain stroke play', () => {
  assert.equal(formatLabel(game(), t), null);
  assert.equal(formatLabel(game({ format: 'stroke' }), t), null);
  assert.equal(formatLabel(game({ format: 'match' }), t), 'Match play');
  assert.equal(formatLabel(game({ format: 'scramble' }), t), 'Scramble');
  assert.equal(formatLabel(game({ format: 'something-new' }), t), null);   // an unknown format reads as stroke play
});

test('an invitation still to answer: who invited, the «invite» tag, the lock', () => {
  const row = gameRow(game({ invitedIds: ['me'], isPrivate: true, format: 'match' }), ctx);
  assert.equal(row.sub, 'Ганзориг таныг урьсан · Match play');
  assert.equal(row.tag, 'invite');
  assert.equal(row.locked, true);
});

test('an invitation is answered once the member is in the game; the organiser is never «invited»', () => {
  const joined = gameRow(game({ invitedIds: ['me'], groups: [[P('org'), P('me')]] }), ctx);
  assert.equal(joined.tag, 'open');
  assert.equal(joined.sub, 'Ганзориг');
  const waiting = gameRow(game({ invitedIds: ['me'], groups: [[P('a'), P('b'), P('c'), P('d')]], waitingList: [P('me')] }), ctx);
  assert.equal(waiting.tag, 'full');
  const own = gameRow(game({ createdBy: 'me', invitedIds: ['me'], groups: [[]] }), ctx);
  assert.equal(own.tag, 'open');
  assert.equal(own.sub, 'Та зохион байгуулсан');
});

test('a game is full when no seat is left in any flight; the waiting list is not counted as seats', () => {
  // V1 calls this one full, because its first flight is: there are three seats in the second.
  const two = gameRow(game({ groups: [[P('a'), P('b'), P('c'), P('d')], [P('e')]] }), ctx);
  assert.equal(two.tag, 'open');
  assert.equal(two.count, '5/8');
  // V1 writes this one «6 / 4».
  const full = gameRow(game({ groups: [[P('a'), P('b'), P('c'), P('d')]], waitingList: [P('w1'), P('w2')] }), ctx);
  assert.equal(full.tag, 'full');
  assert.equal(full.count, '4/4');
  const threes = gameRow(game({ groupSize: 3, groups: [[P('a'), P('b'), P('c')]] }), ctx);
  assert.equal(threes.tag, 'full');
  assert.equal(threes.count, '3/3');
});

test('a game being played is «live» whatever else is true of it', () => {
  const teedOff = game({ date: '2026-05-15', time: '07:00', invitedIds: ['me'], groups: [[P('a'), P('b'), P('c'), P('d')]] });
  assert.equal(gameRow(teedOff, ctx).tag, 'live');
  // Not yet: an hour before the tee time.
  assert.equal(gameRow(game({ date: '2026-05-15', time: '09:00' }), ctx).tag, 'open');
});

test('flights the database handed back as objects are read the same', () => {
  const sparse = game({ groups: { 0: { 0: P('a') }, 2: [P('me')] } });
  const row = gameRow(sparse, ctx);
  assert.equal(row.count, '2/8');
  assert.equal(row.sub, 'Ганзориг · 2-р флайт');
});

// Sky Resort's front nine: par 5-4-4-3-5-4-4-3-4 = 36.
const FRONT_PARS = [5, 4, 4, 3, 5, 4, 4, 3, 4];
const holes = (over: number) => Object.fromEntries(FRONT_PARS.map((par, i) => [String(i + 1), par + over]));
const played = (over: Partial<Game> = {}) => game({
  id: 'p1', date: '2026-05-13', time: '10:00', holes: 'front9', finishedAt: 1, groups: [[P('org'), P('me')]], ...over,
});

test('a played game shows the member\'s own score: gross and to par', () => {
  assert.deepEqual(pastRow(played({ scores: { me: { holes: holes(1) } } }), ctx), {
    id: 'p1', date: '2026-05-13', time: '10:00', location: 'Sky Resort Golf Club', who: 'Ганзориг', count: '2/4',
    score: { total: 45, toPar: '+9' }, card: true,
  });
  assert.deepEqual(pastRow(played({ scores: { me: { holes: holes(0) } } }), ctx).score, { total: 36, toPar: 'E' });
  assert.deepEqual(pastRow(played({ scores: { me: { holes: { 1: 4, 2: 3 } } } }), ctx).score, { total: 7, toPar: '−2' });
});

test('no score of the member\'s own, no score on the row', () => {
  assert.equal(pastRow(played(), ctx).score, null);
  assert.equal(pastRow(played({ scores: { org: { holes: holes(1) } } }), ctx).score, null);   // someone else's card
  assert.equal(pastRow(played({ scores: { me: { holes: {} } } }), ctx).score, null);
  assert.equal(pastRow(played({ scores: { me: { holes: holes(1) } } }), { ...ctx, viewer: null }).score, null);
});

test('a course with no card gives the gross alone', () => {
  const row = pastRow(played({ location: 'Хүй долоон худаг', scores: { me: { holes: holes(1) } } }), ctx);
  assert.deepEqual(row.score, { total: 45, toPar: null });
});

test('a played row leads to the member\'s card in every format, none without a hole', () => {
  const mine = { scores: { me: { holes: holes(1) } } };
  assert.equal(pastRow(played(mine), ctx).card, true);
  assert.equal(pastRow(played({ ...mine, format: 'stableford' }), ctx).card, true);
  assert.equal(pastRow(played({ ...mine, format: 'match' }), ctx).card, true);
  assert.equal(pastRow(played(), ctx).card, false);
  assert.equal(pastRow(played({ scores: { org: { holes: holes(1) } } }), ctx).card, false);
  assert.equal(pastRow(played(mine), { ...ctx, viewer: null }).card, false);
});

test('scramble and foursome: the member\'s score is their team\'s one ball', () => {
  const four = [[P('org'), P('me'), P('a'), P('b')]];
  for (const format of ['scramble', 'foursome']) {
    const row = pastRow(played({ format, groups: four, teamScores: { 'me+org': { holes: holes(-1) } } }), ctx);
    assert.deepEqual([row.score, row.card], [{ total: 27, toPar: '−9' }, true], format);
    // A player's own strokes are not the team's ball; another team's ball is not theirs.
    assert.equal(pastRow(played({ format, groups: four, scores: { me: { holes: holes(1) } } }), ctx).card, false, format);
    assert.equal(pastRow(played({ format, groups: four, teamScores: { 'a+b': { holes: holes(1) } } }), ctx).card, false, format);
  }
  // A player in no team keeps a card of their own.
  const row = pastRow(played({ format: 'scramble', groups: [[P('org'), P('a'), P('me')]], scores: { me: { holes: holes(1) } } }), ctx);
  assert.deepEqual(row.score, { total: 45, toPar: '+9' });
});

test('the member\'s own past game says so', () => {
  assert.equal(pastRow(played({ createdBy: 'me' }), ctx).who, 'Та зохион байгуулсан');
});

test('the list as the screen draws it: days soonest first, the last 7 days, the archive', () => {
  const games = [
    game({ id: 'late', date: '2026-05-16', time: '14:00' }),
    game({ id: 'early', date: '2026-05-16', time: '08:10' }),
    game({ id: 'today', date: '2026-05-15', time: '15:00' }),
    game({ id: 'private', date: '2026-05-17', time: '09:00', isPrivate: true }),   // for the invited only: not this member
    game({ id: 'star', date: '2026-05-17', time: '10:00', targetCommunities: ['star'] }),   // a circle the member is not in
    game({ id: 'yesterday', date: '2026-05-13', time: '10:00', finishedAt: 1 }),
    game({ id: 'old', date: '2026-04-01', time: '10:00' }),
  ];
  const all = feed(games, { ...ctx, filter: 'all' });
  assert.deepEqual(all.days.map(d => [d.date, d.rows.map(r => r.id)]), [['2026-05-15', ['today']], ['2026-05-16', ['early', 'late']]]);
  assert.deepEqual(all.past.map(r => r.id), ['yesterday']);
  assert.deepEqual(all.archive.map(r => r.id), ['old']);
  // Rows are the screen's rows, not games.
  assert.deepEqual(Object.keys(all.days[0].rows[0]).sort(), ['count', 'id', 'location', 'locked', 'roster', 'seats', 'sub', 'tag', 'time']);
  assert.deepEqual(Object.keys(all.past[0]).sort(), ['card', 'count', 'date', 'id', 'location', 'score', 'time', 'who']);
});

test('a filter that matches nothing leaves three empty shelves', () => {
  const games = [game({ id: 'a' }), game({ id: 'b', date: '2026-05-13', finishedAt: 1 })];
  assert.deepEqual(feed(games, { ...ctx, filter: 'mine' }), { days: [], past: [], archive: [] });
  assert.deepEqual(feed([], ctx), { days: [], past: [], archive: [] });
});

test('«Миний тоглолт» and «Дагаж байгаа» keep what they name', () => {
  const games = [
    game({ id: 'in', groups: [[P('org'), P('me')]] }),
    game({ id: 'followed', createdBy: 'friend' }),
    game({ id: 'other', createdBy: 'stranger' }),
  ];
  const ids = (filter: 'mine' | 'following' | 'joined') => feed(games, { ...ctx, follows: { friend: true }, filter }).days.flatMap(d => d.rows.map(r => r.id));
  assert.deepEqual(ids('mine'), ['in']);
  assert.deepEqual(ids('joined'), ['in']);
  assert.deepEqual(ids('following'), ['followed']);
});

test('a day\'s cards: the whole width alone, most of it with others, and the one in front', () => {
  assert.equal(cardWidth(390, 1), 358);
  assert.equal(cardWidth(390, 2), 301);
  assert.equal(cardWidth(320, 3), 242);
  assert.equal(cardWidth(1024, 2), 320, 'never wider than a card reads well');
  assert.equal(cardWidth(10, 1), 0);
  assert.equal(cardAt(0, 301, 3), 0);
  assert.equal(cardAt(150, 301, 3), 0);
  assert.equal(cardAt(160, 301, 3), 1);
  assert.equal(cardAt(311, 301, 3), 1);
  assert.equal(cardAt(5000, 301, 3), 2);
  assert.equal(cardAt(-40, 301, 3), 0);
});
