import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Game } from '../src/data/games.ts';
import { lastRound } from '../src/home/last-round.ts';
import { setLang, t } from '../src/i18n/index.ts';

const now = new Date('2026-05-15T08:00:00').getTime();   // a Friday morning
const P = (id: string, name = id) => ({ id, name });
// Sky Resort's front nine: par 5-4-4-3-5-4-4-3-4 = 36.
const FRONT_PARS = [5, 4, 4, 3, 5, 4, 4, 3, 4];
const holes = (over: number, count = 9) => Object.fromEntries(FRONT_PARS.slice(0, count).map((par, i) => [String(i + 1), par + over]));
/** A nine-hole game played two days ago, the member in its one flight, their card at one over a hole. */
const played = (over: Partial<Game> = {}): Game => ({
  id: 'p1', date: '2026-05-13', time: '10:00', location: 'Sky Resort Golf Club', holes: 'front9', finishedAt: 1,
  createdBy: 'org', creatorName: 'Ганзориг', groupSize: 4, groups: [[P('org'), P('me')]],
  scores: { me: { holes: holes(1) } },
  ...over,
});
const last = (games: Game[] | null | undefined, id = 'me', at = now) => lastRound(games, id, { now: at, t });

test('the last game played: its strokes, its course, its day and the strokes to par', () => {
  assert.deepEqual(last([played()]), { id: 'p1', total: '45', location: 'Sky Resort Golf Club', line: '5-р сарын 13 · +9' });
  assert.equal(last([played({ scores: { me: { holes: holes(0) } } })])?.line, '5-р сарын 13 · E');
  assert.equal(last([played({ scores: { me: { holes: holes(-1) } } })])?.line, '5-р сарын 13 · −9');
});

test('none: no games, no member, no game of theirs that is over', () => {
  assert.equal(last([]), null);
  assert.equal(last(null), null);
  assert.equal(last(undefined), null);
  assert.equal(last([played()], ''), null);
  assert.equal(lastRound([played()], undefined, { now, t }), null);
  assert.equal(last([played()], 'someone'), null);
  // A player written with no id is not the member who has none.
  const nameless = played({ groups: [[P('org'), P('')]], scores: { '': { holes: holes(1) } } });
  assert.equal(last([nameless], ''), null);
  assert.equal(last([nameless], 'org'), null);   // in its flight, with no hole on a card of their own
  // Still to be played, and being played: not over.
  assert.equal(last([played({ date: '2026-05-16', finishedAt: undefined })]), null);
  assert.equal(last([played({ date: '2026-05-15', time: '07:00', finishedAt: undefined })]), null);
});

test('with no moment given, it is now', () => {
  // Never finished and long past its tee time: over by today's clock, whatever day this is run on.
  assert.equal(lastRound([played({ finishedAt: undefined })], 'me', { t })?.id, 'p1');
});

test('a list with a gap in it: the games that are there still count', () => {
  assert.equal(last([null as unknown as Game, played(), undefined as unknown as Game])?.id, 'p1');
  assert.equal(last([null as unknown as Game]), null);
});

test('a game is over when it was finished, or a day after its tee time', () => {
  // Finished this morning, an hour after it began.
  assert.equal(last([played({ date: '2026-05-15', time: '07:00', finishedAt: now })])?.id, 'p1');
  // Never finished: over a day after its tee time, not a minute before.
  const open = played({ date: '2026-05-14', time: '08:00', finishedAt: undefined });
  assert.equal(last([open], 'me', now - 60_000), null);
  assert.equal(last([open], 'me', now)?.id, 'p1');
});

test('the newest of the games played, by its tee time', () => {
  const games = [
    played({ id: 'old', date: '2026-04-02', time: '09:00' }),
    played({ id: 'new', date: '2026-05-12', time: '14:30', scores: { me: { holes: holes(2) } } }),
    played({ id: 'mid', date: '2026-05-12', time: '08:00' }),
  ];
  assert.deepEqual(last(games), { id: 'new', total: '54', location: 'Sky Resort Golf Club', line: '5-р сарын 12 · +18' });
  assert.equal(last([...games].reverse())?.id, 'new');
});

test('a newer game with no hole on the member\'s card is passed over for the last one that has', () => {
  const games = [
    played({ id: 'scored', date: '2026-05-10' }),
    played({ id: 'blank', date: '2026-05-13', scores: {} }),
    played({ id: 'others', date: '2026-05-14', time: '06:00', scores: { org: { holes: holes(0) } } }),
    played({ id: 'empty', date: '2026-05-12', scores: { me: { holes: {} } } }),
  ];
  assert.equal(last(games)?.id, 'scored');
  assert.equal(last(games.filter(g => g.id !== 'scored')), null);
});

test('theirs is a game they are in a flight of: not one they made, nor one they wait for a place in', () => {
  const card = { me: { holes: holes(1) } };
  assert.equal(last([played({ createdBy: 'me', groups: [[P('org'), P('a')]], scores: card })]), null);
  assert.equal(last([played({ groups: [[P('org'), P('a')]], waitingList: [P('me')], scores: card })]), null);
  // The second flight is a flight; flights the database handed back as objects are flights.
  assert.equal(last([played({ groups: [[P('org')], [P('a'), P('me')]] })])?.id, 'p1');
  assert.equal(last([played({ groups: { 0: { 0: P('org') }, 2: [P('me')] } as unknown as Game['groups'] })])?.id, 'p1');
});

test('a format that is not plain stroke play names itself', () => {
  assert.equal(last([played({ format: 'stableford' })])?.line, '5-р сарын 13 · Stableford · +9');
  assert.equal(last([played({ format: 'fourball', groups: [[P('org'), P('me'), P('a'), P('b')]] })])?.line, '5-р сарын 13 · Four-Ball · +9');
  assert.equal(last([played({ format: 'stroke' })])?.line, '5-р сарын 13 · +9');
});

test('scramble and foursome: the strokes are their team\'s one ball', () => {
  const four = [[P('org'), P('me'), P('a'), P('b')]];
  for (const format of ['scramble', 'foursome']) {
    const game = played({ format, groups: four, scores: {}, teamScores: { 'me+org': { holes: holes(-1) } } });
    assert.deepEqual([last([game])?.total, last([game])?.line.endsWith(' · −9')], ['27', true], format);
    // Their own strokes are not the team's ball; another team's ball is not theirs.
    assert.equal(last([played({ format, groups: four })]), null, format);
    assert.equal(last([played({ format, groups: four, scores: {}, teamScores: { 'a+b': { holes: holes(1) } } })]), null, format);
  }
});

test('a course whose card the app does not hold: the strokes alone', () => {
  assert.deepEqual(last([played({ location: 'Хүй долоон худаг' })]), { id: 'p1', total: '45', location: 'Хүй долоон худаг', line: '5-р сарын 13' });
  assert.equal(last([played({ location: '' })])?.location, '—');
});

test('a card not entered to its last hole says how many holes it has', () => {
  assert.deepEqual(last([played({ scores: { me: { holes: holes(1, 4) } } })]), { id: 'p1', total: '20', location: 'Sky Resort Golf Club', line: '5-р сарын 13 · +4 · 4 нүх' });
  // One hole is a card.
  assert.deepEqual(last([played({ scores: { me: { holes: holes(1, 1) } } })]), { id: 'p1', total: '6', location: 'Sky Resort Golf Club', line: '5-р сарын 13 · +1 · 1 нүх' });
  // Nine holes of an eighteen-hole game.
  assert.equal(last([played({ holes: undefined })])?.line, '5-р сарын 13 · +9 · 9 нүх');
  assert.equal(last([played({ holes: undefined, format: 'stableford' })])?.line, '5-р сарын 13 · Stableford · +9 · 9 нүх');
});

test('a game of another year says its year', () => {
  assert.equal(last([played({ date: '2025-10-03' })])?.line, '2025 оны 10-р сарын 3 · +9');
  assert.equal(last([played({ date: '2026-01-02' })])?.line, '1-р сарын 2 · +9');
});

test('a game whose day is no day is not the newest of anything', () => {
  assert.equal(last([played({ date: 'x' })]), null);
  assert.equal(last([played({ date: undefined })]), null);
  assert.equal(last([played({ id: 'odd', date: '2026-13-45' }), played({ id: 'sound', date: '2026-03-01' })])?.id, 'sound');
});

test('in English', () => {
  setLang('en');
  try {
    const english = (game: Game) => lastRound([game], 'me', { now, t, lang: 'en' })?.line;
    assert.equal(english(played()), 'May 13 · +9');
    assert.equal(english(played({ date: '2025-10-03', format: 'stableford', scores: { me: { holes: holes(1, 4) } } })), 'Oct 3, 2025 · Stableford · +4 · thru 4');
  } finally { setLang('mn'); }
});
