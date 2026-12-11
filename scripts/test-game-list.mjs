// packages/core/src/game-list.js — which games a member is shown, under which
// filter and in what order: the rules V1's home feed and V2's «Тоглох» tab share.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILTIN_COMMUNITIES, communityOptions, communityName, userCommunityIds, gameCommunityIds,
  canSeeGame, isFollowersOnly, AUDIENCE_FOLLOWERS, recommendationScore, GAME_FILTERS, matchesGameFilter, gameBuckets, gameSeats, followedInGame
} from '../packages/core/src/game-list.js';

const at = (date, time) => new Date(`${date}T${time}`).getTime();
const NOW = at('2026-05-16', '08:00');
const me = { id: 'me', role: 'member', communities: ['eagle'] };
const game = (id, date, time, more = {}) => ({ id, date, time, groupSize: 4, groups: [[{ id: 'org', name: 'Org' }]], createdBy: 'org', ...more });
const ids = (list) => list.map(g => g.id);

test('circles: the built-ins, then the admin-added ones that are whole and new', () => {
  const all = communityOptions([{ id: 'ladies9', label: 'Ladies 9' }, { id: 'eagle', label: 'Shadow' }, { id: 'nolabel' }, null]);
  assert.equal(all.length, BUILTIN_COMMUNITIES.length + 1);
  assert.equal(communityName('ladies9', all), 'Ladies 9');
  assert.equal(communityName('eagle', all), 'Eagle');
  assert.equal(communityName('gone', all), 'gone');
  // The database hands a list with gaps back as an object.
  assert.equal(communityOptions({ a: { id: 'x1', label: 'X1' } }).at(-1).id, 'x1');
  assert.equal(communityOptions(null).length, BUILTIN_COMMUNITIES.length);
});

test("a game's circles: the list, or an older game's single circle; 'all' is no circle", () => {
  assert.deepEqual(gameCommunityIds({ targetCommunities: ['eagle', 'all', '', 'star'] }), ['eagle', 'star']);
  assert.deepEqual(gameCommunityIds({ targetCommunity: 'jci' }), ['jci']);
  assert.deepEqual(gameCommunityIds({ targetCommunity: 'all' }), []);
  assert.deepEqual(gameCommunityIds({}), []);
  assert.deepEqual(userCommunityIds({ communities: 'eagle' }), []);
});

test('who sees a game', () => {
  const open = game('open', '2026-05-17', '09:00');
  const eagle = game('eagle', '2026-05-17', '09:00', { targetCommunities: ['eagle'] });
  const star = game('star', '2026-05-17', '09:00', { targetCommunities: ['star'] });
  const priv = game('priv', '2026-05-17', '09:00', { isPrivate: true });
  assert.equal(canSeeGame(open, me), true);
  assert.equal(canSeeGame(eagle, me), true);
  assert.equal(canSeeGame(star, me), false);
  assert.equal(canSeeGame(priv, me), false);
  // Invited, playing, waiting or the organiser: seen whatever the circle or the lock says.
  assert.equal(canSeeGame({ ...priv, invitedIds: ['me'] }, me), true);
  assert.equal(canSeeGame({ ...star, groups: [[{ id: 'me' }]] }, me), true);
  assert.equal(canSeeGame({ ...priv, waitingList: [{ id: 'me' }] }, me), true);
  assert.equal(canSeeGame({ ...priv, createdBy: 'me' }, me), true);
  // Admin and marshal see everything; nobody signed in sees nothing.
  assert.equal(canSeeGame(priv, { id: 'a', role: 'admin' }), true);
  assert.equal(canSeeGame(star, { id: 'm', role: 'marshal' }), true);
  assert.equal(canSeeGame(open, null), false);
  assert.equal(canSeeGame(null, me), false);
});

test("a game for the organiser's followers only", () => {
  const forFollowers = game('f', '2026-05-17', '09:00', { audience: AUDIENCE_FOLLOWERS });
  assert.equal(AUDIENCE_FOLLOWERS, 'followers');
  assert.equal(isFollowersOnly(forFollowers), true);
  assert.equal(isFollowersOnly(game('p', '2026-05-17', '09:00')), false);
  assert.equal(isFollowersOnly(game('p', '2026-05-17', '09:00', { audience: 'public' })), false);
  // Seen by a member who follows the organiser; hidden from one who does not,
  // and from a caller that does not say who the member follows.
  assert.equal(canSeeGame(forFollowers, me, { org: true }), true);
  assert.equal(canSeeGame(forFollowers, me, { someoneElse: true }), false);
  assert.equal(canSeeGame(forFollowers, me, {}), false);
  assert.equal(canSeeGame(forFollowers, me), false);
  // Their own, played, waited for or invited to: seen without following.
  assert.equal(canSeeGame({ ...forFollowers, createdBy: 'me' }, me, {}), true);
  assert.equal(canSeeGame({ ...forFollowers, groups: [[{ id: 'org' }, { id: 'me' }]] }, me, {}), true);
  assert.equal(canSeeGame({ ...forFollowers, waitingList: [{ id: 'me' }] }, me, {}), true);
  assert.equal(canSeeGame({ ...forFollowers, invitedIds: ['me'] }, me, {}), true);
  assert.equal(canSeeGame(forFollowers, { id: 'a', role: 'admin' }), true);
  assert.equal(canSeeGame(forFollowers, { id: 'm', role: 'marshal' }, {}), true);
  // It narrows, never widens: a lock or a circle on the same game still holds.
  assert.equal(canSeeGame({ ...forFollowers, isPrivate: true }, me, { org: true }), false);
  assert.equal(canSeeGame({ ...forFollowers, targetCommunities: ['star'] }, me, { org: true }), false);
  assert.equal(canSeeGame({ ...forFollowers, targetCommunities: ['eagle'] }, me, { org: true }), true);
  // A game without the field is shown as before, whoever is followed.
  assert.equal(canSeeGame(game('p', '2026-05-17', '09:00'), me), true);
  assert.equal(canSeeGame(game('p', '2026-05-17', '09:00', { audience: 'public' }), me, {}), true);
});

test("the feed leaves out a followers' game for a member who does not follow", () => {
  const forFollowers = game('f', '2026-05-17', '09:00', { audience: AUDIENCE_FOLLOWERS });
  const plain = game('plain', '2026-05-17', '10:00');
  const days = (follows) => gameBuckets([forFollowers, plain], { viewer: me, follows, now: NOW }).days.flatMap(([, list]) => ids(list));
  assert.deepEqual(days({ org: true }), ['f', 'plain']);
  assert.deepEqual(days({}), ['plain']);
  assert.deepEqual(days(undefined), ['plain']);
  assert.equal(matchesGameFilter(forFollowers, 'following', me, { org: true }), true);
  assert.equal(matchesGameFilter(forFollowers, 'all', me, {}), false);
});

test('recommendation score adds its four reasons', () => {
  const g = game('g', '2026-05-17', '09:00', { targetCommunities: ['eagle'], location: 'Eagle Valley', groups: [[{ id: 'org' }, { id: 'me' }]] });
  assert.equal(recommendationScore(g, me, { org: true }), 40 + 25 + 15 + 10);
  assert.equal(recommendationScore(game('p', '2026-05-17', '09:00'), me, {}), 0);
  assert.equal(recommendationScore(g, null, {}), 0);
});

test('the six filters', () => {
  assert.deepEqual(GAME_FILTERS, ['all', 'mine', 'community', 'recommended', 'joined', 'following']);
  const mine = game('mine', '2026-05-17', '09:00', { createdBy: 'me', groups: [[{ id: 'me' }]] });
  const joined = game('joined', '2026-05-17', '09:00', { groups: [[{ id: 'org' }, { id: 'me' }]] });
  const eagle = game('eagle', '2026-05-17', '09:00', { targetCommunities: ['eagle'] });
  const followed = game('followed', '2026-05-17', '09:00', { createdBy: 'friend' });
  const plain = game('plain', '2026-05-17', '09:00');
  const hidden = game('hidden', '2026-05-17', '09:00', { isPrivate: true, createdBy: 'friend' });
  const all = [mine, joined, eagle, followed, plain, hidden];
  const follows = { friend: true };
  const pick = (f) => ids(all.filter(g => matchesGameFilter(g, f, me, follows)));
  assert.deepEqual(pick('all'), ['mine', 'joined', 'eagle', 'followed', 'plain']);
  assert.deepEqual(pick('mine'), ['mine', 'joined']);
  assert.deepEqual(pick('community'), ['eagle']);
  assert.deepEqual(pick('recommended'), ['mine', 'joined', 'eagle', 'followed']);
  assert.deepEqual(pick('joined'), ['joined']);
  // A private game of someone followed stays hidden: the filter never widens what is seen.
  assert.deepEqual(pick('following'), ['followed']);
});

test('the feed: by day and tee time, then the last 7 days, then the archive', () => {
  const games = [
    game('tomorrow-late', '2026-05-17', '14:00'),
    game('today', '2026-05-16', '13:10'),
    game('tomorrow-early', '2026-05-17', '09:20'),
    game('live', '2026-05-16', '07:00'),                               // teed off, not finished
    game('finished-today', '2026-05-16', '06:00', { finishedAt: 1 }),   // 🏁 pressed
    game('abandoned', '2026-05-14', '09:00'),                           // a day after its tee time
    game('last-week', '2026-05-10', '09:00'),
    game('old', '2026-05-01', '09:00'),
    game('older', '2026-04-01', '09:00'),
    game('no-date', undefined, '09:00'),
    game('star-only', '2026-05-17', '08:00', { targetCommunities: ['star'] }),
    null
  ];
  const { days, past, archive } = gameBuckets(games, { viewer: me, follows: {}, now: NOW });
  assert.deepEqual(days.map(([d, list]) => [d, ids(list)]), [
    ['2026-05-16', ['live', 'today']],
    ['2026-05-17', ['tomorrow-early', 'tomorrow-late']]
  ]);
  assert.deepEqual(ids(past), ['finished-today', 'abandoned', 'last-week']);
  // A date that will not parse counts as past and, having no age, lands in the archive.
  assert.deepEqual(ids(archive).slice(0, 2), ['old', 'older']);
  assert.ok(ids(archive).includes('no-date'));
});

test("the feed under 'recommended': only suggestions, the better one first in history", () => {
  const games = [
    game('plain', '2026-05-17', '09:00'),
    game('circle', '2026-05-17', '10:00', { targetCommunities: ['eagle'] }),
    game('friend', '2026-05-17', '08:00', { createdBy: 'friend' }),
    game('past-friend', '2026-05-14', '09:00', { createdBy: 'friend' }),
    game('past-circle', '2026-05-13', '09:00', { targetCommunities: ['eagle'] }),
    // Two games off one tee time: the better suggestion first.
    game('same-b', '2026-05-18', '09:00', { createdBy: 'friend' }),
    game('same-a', '2026-05-18', '09:00', { targetCommunities: ['eagle'] })
  ];
  const { days, past } = gameBuckets(games, { filter: 'recommended', viewer: me, follows: { friend: true }, now: NOW });
  assert.deepEqual(days.map(([, list]) => ids(list)), [['friend', 'circle'], ['same-a', 'same-b']]);
  assert.deepEqual(ids(past), ['past-circle', 'past-friend']);
});

test('seats: group size times groups; the waiting list is beside them', () => {
  const g = { groupSize: 4, groups: [[{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }], { 0: { id: 'e' }, 2: { id: 'f' } }], waitingList: [{ id: 'w' }] };
  assert.deepEqual(gameSeats(g), { taken: 6, slots: 8, free: 2, waiting: 1 });
  assert.deepEqual(gameSeats({ groupSize: 2, groups: [[{ id: 'a' }, { id: 'b' }]] }), { taken: 2, slots: 2, free: 0, waiting: 0 });
  assert.deepEqual(gameSeats({}), { taken: 0, slots: 4, free: 4, waiting: 0 });
});

test('players in a game the member follows, themselves aside', () => {
  const g = { groups: [[{ id: 'me' }, { id: 'a' }, { id: 'b' }], [{ id: 'c' }]] };
  assert.equal(followedInGame(g, 'me', { me: true, a: true, c: true }), 2);
  assert.equal(followedInGame(g, 'me', null), 0);
});
