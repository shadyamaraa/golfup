import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Game } from '../src/data/games.ts';
import { setLang, t } from '../src/i18n/index.ts';
import {
  canSetHcp, parseGameHcp, rowNames, saveState, scoreEntry, scoreFlight, shotsWrite, tapScore, tapTeamScore,
} from '../src/score/score-model.ts';

const P = (id: string, name = id) => ({ id, name });
const holes = (...strokes: number[]) => ({ holes: Object.fromEntries(strokes.map((s, i) => [i + 1, s]).filter(([, s]) => s > 0)) });

// The moment the design of screen 09 draws: Sky Resort, flight 3 on its 7th hole.
const CARDS = {
  me: holes(6, 4, 5, 3, 5, 5, 4),      // 32, +3
  gan: holes(5, 4, 4, 3, 5, 4, 5),     // 30, +1
  nom: holes(7, 5, 5, 4, 6, 5, 6),     // 38, +9
  bil: holes(6, 5, 4, 4, 6, 5, 4),     // 34, +5
};
const MEMBERS = {
  me: { firstName: 'Тэмүүлэн', lastName: 'Бат' },
  gan: { firstName: 'Ганзориг', lastName: 'Дорж' },
  nom: { firstName: 'Номин', lastName: 'Эрдэнэ' },
  bil: { firstName: 'Билгүүн', lastName: 'Сүх' },
};
const me = { id: 'me', role: 'member' };
const FLIGHT3 = [P('me', 'Тэмка'), P('gan', 'Ганзо'), P('nom', 'Номин'), P('bil', 'Билгүүн')];
const game = (over: Partial<Game> = {}): Game => ({
  id: 'g1', date: '2026-05-16', time: '09:20', location: 'Sky Resort Golf Club',
  createdBy: 'org', creatorName: 'Зохион байгуулагч', groupSize: 4,
  groups: [[P('a1'), P('a2')], [P('b1')], FLIGHT3],
  scores: CARDS,
  hcp: { me: 14, gan: 9, nom: 22, bil: 17 },
  ...over,
});
type Ctx = Parameters<typeof scoreEntry>[1];
const entry = (g: Game, over: Partial<Ctx> = {}) => scoreEntry(g, { viewer: me, members: MEMBERS, t, ...over });

test('the design\'s screen: the 7th hole of flight 3', () => {
  const e = entry(game(), { hole: 7 });
  assert.equal(e.refusal, null);
  assert.equal(e.course, 'Sky Resort Golf Club');
  assert.equal(e.flight, 3);
  assert.equal(e.flightLabel, '3-р флайт');
  assert.equal(e.hole, 7);
  assert.equal(e.count, '7 / 18');
  assert.equal(e.title, '7-р нүх');
  assert.equal(e.facts, 'Пар 4 · SI 13');
  assert.deepEqual([e.canPrev, e.canNext], [true, true]);
  assert.deepEqual(e.rows.map(r => [r.name, r.hcpLabel, r.totals, r.strokes, r.mark, r.running?.text]), [
    ['Тэмүүлэн', 'HCP 14', '32 (+3)', 4, 'par', '−11'],
    ['Ганзориг', 'HCP 9', '30 (+1)', 5, 'bogey', '−8'],
    ['Номин', 'HCP 22', '38 (+9)', 6, 'other', '−13'],
    ['Билгүүн', 'HCP 17', '34 (+5)', 4, 'par', '−12'],
  ]);
  assert.ok(e.rows.every(r => r.running?.kind === 'net' && r.running.under));
  assert.deepEqual(e.rows.map(r => r.you), [true, false, false, false]);
  assert.ok(e.rows.every(r => r.editable && r.canMinus && r.canPlus), 'a flight marks its own cards');
  assert.deepEqual(e.board, { by: 'net', text: '1 Номин −13 · 2 Билгүүн −12 · 3 Та −11' });
  assert.equal(e.finished, false);
  assert.equal(e.canFinish, false, 'a player does not end the round');
});

test('the strip: a square a hole, the finished ones marked, the one on the screen', () => {
  const e = entry(game(), { hole: 7 });
  assert.equal(e.strip.length, 18);
  assert.deepEqual(e.strip.map(c => c.label), Array.from({ length: 18 }, (_, i) => i + 1));
  assert.deepEqual(e.strip.filter(c => c.done).map(c => c.n), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(e.strip.filter(c => c.on).map(c => c.n), [7]);
  // A hole one player has not entered is not finished.
  const open = game({ scores: { ...CARDS, bil: holes(6, 5, 4, 0, 6, 5, 4) } });
  assert.deepEqual(entry(open).strip.filter(c => c.done).map(c => c.n), [1, 2, 3, 5, 6, 7]);
});

test('the hole a flight opens on: the first one somebody has not entered', () => {
  assert.equal(entry(game()).hole, 8, 'seven holes in: the 8th');
  assert.equal(entry(game({ scores: {} })).hole, 1);
  assert.equal(entry(game({ scores: { ...CARDS, bil: holes(6, 5, 4, 0, 6, 5, 4) } })).hole, 4, 'a hole skipped on the way');
  const full = holes(...Array.from({ length: 18 }, () => 4));
  assert.equal(entry(game({ scores: { me: full, gan: full, nom: full, bil: full } })).hole, 18, 'a full card stays on its last hole');
  // Another flight's cards do not move this one.
  assert.equal(entry(game({ scores: { ...CARDS, a1: holes(4, 4, 4, 4, 4, 4, 4, 4, 4) } })).hole, 8);
});

test('a hole the member stepped to stays, within the card', () => {
  assert.equal(entry(game(), { hole: 3 }).hole, 3);
  assert.equal(entry(game(), { hole: 0 }).hole, 1);
  assert.equal(entry(game(), { hole: 40 }).hole, 18);
  assert.deepEqual([entry(game(), { hole: 1 }).canPrev, entry(game(), { hole: 1 }).canNext], [false, true]);
  assert.deepEqual([entry(game(), { hole: 18 }).canPrev, entry(game(), { hole: 18 }).canNext], [true, false]);
  assert.equal(entry(game({ holes: 'front9' }), { hole: 40 }).hole, 9);
  assert.equal(entry(game(), { hole: null }).hole, 8);
});

test('a back nine: holes are said by their number on the course, and written 1 to 9', () => {
  const back = game({ holes: 'back9', scores: {} });
  const e = entry(back);
  assert.equal(e.hole, 1);
  assert.equal(e.title, '10-р нүх');
  assert.equal(e.count, '1 / 9');
  assert.equal(e.facts, 'Пар 4 · SI 18', 'the 10th hole\'s own par and stroke index');
  assert.deepEqual(e.strip.map(c => c.label), [10, 11, 12, 13, 14, 15, 16, 17, 18]);
  assert.deepEqual(e.strip.map(c => c.n), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual(e.map, { flat: 'https://course.ubgolf.club/?hole=10&view=2d', terrain: 'https://course.ubgolf.club/?hole=10&view=3d' });
  // The 12th is a par 5: the first «+» on the game's 3rd hole puts 5.
  assert.deepEqual(tapScore(back, me, 'me', 3, 1), { strokes: 5, prev: null });
  assert.equal(entry(back, { hole: 9 }).title, '18-р нүх');
});

test('the hole\'s map: where the course has one', () => {
  assert.deepEqual(entry(game(), { hole: 7 }).map, { flat: 'https://course.ubgolf.club/?hole=7&view=2d', terrain: 'https://course.ubgolf.club/?hole=7&view=3d' });
  assert.equal(entry(game({ location: 'Chinggis Khaan Golf Course' }), { hole: 7 }).map, null);
  assert.equal(entry(game({ location: 'Хаа нэг газар' }), { hole: 7 }).map, null);
  // The tee the game was set up on goes with the map's address (step 65); a women's rating of a colour is that colour's tee.
  const teed = (tee: string) => entry(game({ course: { name: 'Sky Resort Golf Club', tee, rating: 70.1, slope: 125, par: 72 } }), { hole: 7 }).map;
  assert.deepEqual(teed('blueLadies'), { flat: 'https://course.ubgolf.club/?hole=7&view=2d&tee=blue', terrain: 'https://course.ubgolf.club/?hole=7&view=3d&tee=blue' });
  assert.deepEqual(teed('regular'), { flat: 'https://course.ubgolf.club/?hole=7&view=2d', terrain: 'https://course.ubgolf.club/?hole=7&view=3d' });
});

test('a course the app holds no card for: strokes alone', () => {
  const g = game({ location: 'Хаа нэг газар' });
  const e = entry(g, { hole: 7 });
  assert.equal(e.facts, null);
  assert.deepEqual(e.rows.map(r => [r.totals, r.mark, r.running?.kind, r.running?.text, r.running?.under]), [
    ['32', null, 'total', '32', false], ['30', null, 'total', '30', false], ['38', null, 'total', '38', false], ['34', null, 'total', '34', false],
  ]);
  // With no par to start from, the first «+» puts 4.
  assert.deepEqual(tapScore(g, me, 'me', 8, 1), { strokes: 4, prev: null });
});

test('the handicap is the one entered for the game, and nothing else', () => {
  // The members' records carry V1's own index: it is not read.
  const members = { ...MEMBERS, gan: { ...MEMBERS.gan, hcpIndex: 5.1 } as (typeof MEMBERS)['gan'] };
  const e = entry(game({ hcp: { me: 14 } }), { hole: 7, members });
  assert.deepEqual(e.rows.map(r => [r.hcp, r.hcpLabel, r.running?.kind, r.running?.text]), [
    [14, 'HCP 14', 'net', '−11'], [null, 'HCP —', 'gross', '+1'], [null, 'HCP —', 'gross', '+9'], [null, 'HCP —', 'gross', '+5'],
  ]);
  assert.deepEqual(e.rows.map(r => r.running?.under), [true, false, false, false]);
  // A handicap of zero is a handicap.
  const zero = entry(game({ hcp: { me: 0 } }), { hole: 7 }).rows[0];
  assert.deepEqual([zero.hcpLabel, zero.running?.kind, zero.running?.text], ['HCP 0', 'net', '+3']);
});

test('Competition 9/9: the handicap is shown with its halves, the figure nets the nines in play', () => {
  const comp = game({ scoreMode: 'comp' });
  const row = entry(comp, { hole: 7 }).rows[0];
  assert.equal(row.hcpLabel, 'HCP 14 (7/7)');
  assert.equal(row.running?.text, '−4', '+3 on the front nine against its half, 7');
  assert.equal(entry(game({ scoreMode: 'comp', hcp: { me: 11 } }), { hole: 7 }).rows[0].hcpLabel, 'HCP 11 (6/5)');
  // Nine holes have no halves to play for.
  assert.equal(entry(game({ scoreMode: 'comp', holes: 'front9' }), { hole: 7 }).rows[0].hcpLabel, 'HCP 14');
});

test('before the first hole a row has no totals and no figure', () => {
  const row = entry(game({ scores: {} })).rows[0];
  assert.deepEqual([row.totals, row.strokes, row.mark, row.running, row.canMinus, row.canPlus], [null, null, null, null, false, true]);
});

test('the marks of a hole against its par', () => {
  // The 7th is a par 4.
  const marks = (...strokes: number[]) => entry(game({ scores: { me: { holes: { 7: strokes[0] } }, gan: { holes: { 7: strokes[1] } }, nom: { holes: { 7: strokes[2] } }, bil: { holes: { 7: strokes[3] } } } }), { hole: 7 }).rows.map(r => r.mark);
  assert.deepEqual(marks(2, 3, 4, 5), ['eagle', 'birdie', 'par', 'bogey']);
  assert.deepEqual(marks(1, 6, 9, 15), ['eagle', 'other', 'other', 'other']);
});

test('names are the card\'s: the given name, two alike told apart', () => {
  const twins = { ...MEMBERS, gan: { firstName: 'Тэмүүлэн', lastName: 'Дорж' } };
  assert.deepEqual(entry(game(), { members: twins }).rows.map(r => r.name), ['Б. Тэмүүлэн', 'Д. Тэмүүлэн', 'Номин', 'Билгүүн']);
  // A member whose record was not read keeps the name the game carries.
  assert.deepEqual(entry(game(), { members: {} }).rows.map(r => r.name), ['Тэмка', 'Ганзо', 'Номин', 'Билгүүн']);
});

test('who may enter: the flight\'s own players, the organiser, the officials', () => {
  const outsider = { id: 'a1', role: 'member' };
  // A player of another flight, sent to flight 3: nothing to mark there.
  const other = entry(game(), { viewer: outsider, flight: 3 });
  assert.equal(other.refusal, 'noAccess');
  assert.ok(other.rows.every(r => !r.editable && !r.canMinus && !r.canPlus));
  // Left to itself the screen opens their own flight.
  assert.equal(entry(game(), { viewer: outsider }).flight, 1);
  assert.equal(entry(game(), { viewer: outsider }).refusal, null);
  for (const viewer of [{ id: 'org', role: 'member' }, { id: 'x', role: 'admin' }, { id: 'y', role: 'marshal' }]) {
    const e = entry(game(), { viewer, flight: 3 });
    assert.equal(e.refusal, null, viewer.role);
    assert.ok(e.rows.every(r => r.editable), viewer.role);
    assert.equal(e.canFinish, true, viewer.role);
    assert.deepEqual(e.rows.map(r => r.you), [false, false, false, false]);
  }
  // Someone who is not in the game at all.
  assert.equal(entry(game(), { viewer: { id: 'zz', role: 'member' } }).refusal, 'noAccess');
  assert.equal(entry(game(), { viewer: null }).refusal, 'noAccess');
});

test('the flight entered when none is named', () => {
  assert.equal(scoreFlight(game(), me), 3, 'the member\'s own');
  assert.equal(scoreFlight(game(), { id: 'b1' }), 2);
  assert.equal(scoreFlight(game(), { id: 'org' }), 1, 'the organiser who is not playing: the first with players');
  assert.equal(scoreFlight(game({ groups: [[], [P('b1')]] }), { id: 'org' }), 2, 'an empty flight is passed over');
  assert.equal(scoreFlight(game(), { id: 'x', role: 'admin' }), 1);
  assert.equal(scoreFlight(game(), { id: 'zz' }), null, 'nobody\'s to mark');
  assert.equal(scoreFlight(game(), null), null);
  assert.equal(scoreFlight(game({ groups: undefined }), { id: 'org' }), null, 'a game with no players');
});

test('a flight that is not there falls back to the member\'s own; an empty one says so', () => {
  assert.equal(entry(game(), { flight: 9 }).flight, 3);
  assert.equal(entry(game(), { flight: 0 }).flight, 3);
  assert.equal(entry(game(), { flight: 2.5 }).flight, 3);
  assert.equal(entry(game(), { flight: 1 }).flight, 1, 'another flight can be asked for');
  const e = entry(game({ groups: [[], FLIGHT3] }), { flight: 1 });
  assert.deepEqual([e.flight, e.refusal, e.rows.length, e.hole], [1, 'empty', 0, 1]);
  assert.equal(entry(game({ groups: undefined })).refusal, 'empty');
});

test('a flight is named only in a game of several', () => {
  assert.equal(entry(game({ groups: [FLIGHT3] })).flightLabel, null);
  assert.equal(entry(game({ groups: [FLIGHT3, []] })).flightLabel, null, 'an empty second flight is not a second flight');
  assert.equal(entry(game({ groups: [[], FLIGHT3] })).flightLabel, null);
  assert.equal(entry(game({ groups: [[P('a1')], FLIGHT3] })).flightLabel, '2-р флайт');
});

test('every format is entered in the app; a format of a card a player on the same rows as stroke play', () => {
  for (const format of ['match', 'skins', 'stableford', 'fourball', 'something new']) {
    const e = entry(game({ format }));
    assert.equal(e.refusal, null, format);
    // The same strokes, on the same rows: the format reads them its own way, under them.
    assert.deepEqual(e.rows.map(r => [r.kind, r.strokes]), entry(game()).rows.map(r => ['player', r.strokes]), format);
    assert.deepEqual(e.board, format === 'something new' ? entry(game()).board : null, `${format}: its standing is its own, not places by strokes`);
    assert.deepEqual(tapScore(game({ format }), me, 'me', 8, 1), { strokes: 3, prev: null }, format);
  }
});

// Scramble and foursome: one ball a team, kept under the team's key (its two ids, sorted, joined by «+»).
const BALLS = { 'gan+me': holes(5, 4, 4, 3, 5, 4, 5), 'bil+nom': holes(6, 5, 4, 4, 6, 5, 4) };
const oneBall = (format: string, over: Partial<Game> = {}) => game({ format, scores: {}, teamScores: BALLS, ...over });

test('scramble and foursome: a row a team, its ball, its average handicap and its two players', () => {
  for (const format of ['scramble', 'foursome']) {
    const e = entry(oneBall(format), { hole: 7 });
    assert.equal(e.refusal, null, format);
    assert.equal(e.board, null, format);
    assert.deepEqual(e.rows.map(r => [r.kind, r.id, r.name, r.hcpLabel, r.totals, r.strokes, r.mark, r.running?.kind, r.running?.text]), [
      // The first team plays off the lower average and receives nothing: its figure is gross.
      ['team', 'gan+me', 'Тэмүүлэн + Ганзориг', 'HCP 11.5', '30 (+1)', 5, 'bogey', 'gross', '+1'],
      // The second receives the rounded difference, 8, over the card: net.
      ['team', 'bil+nom', 'Номин + Билгүүн', 'HCP 19.5', '34 (+5)', 4, 'par', 'net', '−3'],
    ], format);
    assert.deepEqual(e.rows.map(r => r.you), [true, false]);
    assert.ok(e.rows.every(r => r.editable && r.canMinus && r.canPlus), 'a flight marks its own teams');
    assert.deepEqual(e.rows[0].partners, [
      { id: 'me', name: 'Тэмүүлэн', hcp: 14, hcpLabel: 'HCP 14' },
      { id: 'gan', name: 'Ганзориг', hcp: 9, hcpLabel: 'HCP 9' },
    ]);
    // A hole is done when every team's ball is in; the flight opens on the first that is not.
    assert.deepEqual(e.strip.filter(c => c.done).map(c => c.n), [1, 2, 3, 4, 5, 6, 7]);
    assert.equal(entry(oneBall(format)).hole, 8);
    // The players' own cards are not read: a team's strokes are its ball.
    assert.equal(entry(oneBall(format, { scores: CARDS }), { hole: 7 }).rows[0].totals, '30 (+1)');
  }
});

test('a one-ball team without both handicaps plays gross; the split follows the flight\'s pairing', () => {
  const e = entry(oneBall('scramble', { hcp: { me: 14, nom: 22, bil: 17 } }), { hole: 7 });
  assert.deepEqual(e.rows.map(r => [r.hcp, r.hcpLabel, r.running?.kind, r.running?.text]), [
    [null, 'HCP —', 'gross', '+1'],
    // Half an allowance is no fairer than none: the match is gross, so the other team receives nothing either.
    [19.5, 'HCP 19.5', 'gross', '+5'],
  ]);
  const swapped = entry(oneBall('scramble', { pairing: { 2: ['me', 'nom', 'gan', 'bil'] } }), { hole: 7 });
  assert.deepEqual(swapped.rows.map(r => [r.id, r.name, r.strokes, r.totals]), [
    ['me+nom', 'Тэмүүлэн + Номин', null, null],
    ['bil+gan', 'Ганзориг + Билгүүн', null, null],
  ]);
});

test('a player with no team in a one-ball flight keeps a card of their own', () => {
  const g = oneBall('foursome', { groups: [[P('a1'), P('a2')], [P('b1')], [P('me'), P('gan'), P('nom')]], scores: { nom: holes(7, 5) } });
  const e = entry(g, { hole: 2 });
  assert.deepEqual(e.rows.map(r => [r.kind, r.id, r.strokes]), [['team', 'gan+me', 4], ['player', 'nom', 5]]);
  assert.deepEqual(e.rows[1].partners, []);
  // The format's tile names the players as their rows do, a team's two by its row.
  assert.deepEqual([...rowNames(e.rows)], [['me', 'Тэмүүлэн'], ['gan', 'Ганзориг'], ['nom', 'Номин']]);
  assert.deepEqual([...rowNames(entry(game()).rows)].map(([id]) => id), ['me', 'gan', 'nom', 'bil']);
  assert.deepEqual(e.strip.filter(c => c.done).map(c => c.n), [1, 2]);
  assert.deepEqual(tapScore(g, me, 'nom', 3, 1), { strokes: 4, prev: null }, 'the player alone is marked as in stroke play');
  assert.equal(tapScore(g, me, 'me', 3, 1), null, 'a player in a team has no strokes of their own');
  assert.equal(tapScore(g, me, 'gan', 3, 1), null);
  // A player is read by an id that can be a key: a list holding only «me» is not «me» in another flight.
  const listed = oneBall('scramble', { groups: [[{ id: ['me'] as unknown as string, name: 'x' }, P('b')], FLIGHT3] });
  assert.equal(tapScore(listed, me, 'me', 8, 1), null);
  assert.deepEqual(entry(listed, { flight: 1 }).rows.map(r => r.id), ['b']);
  // A handicap that is not a finite number is none.
  assert.equal(entry(game({ hcp: { me: Number.NaN } }), { hole: 7 }).rows[0].hcpLabel, 'HCP —');
});

test('a tap on a team: its ball, as a player\'s card; only a team of this flight that the member may mark all of', () => {
  const g = oneBall('scramble');
  // The 8th is a par 3; the 7th held 5.
  assert.deepEqual(tapTeamScore(g, me, 3, 'gan+me', 8, 1), { strokes: 3, prev: null });
  assert.deepEqual(tapTeamScore(g, me, 3, 'gan+me', 7, -1), { strokes: 4, prev: 5 });
  assert.deepEqual(tapTeamScore(g, me, 3, 'bil+nom', 7, 1), { strokes: 5, prev: 4 });
  assert.equal(tapTeamScore(g, me, 3, 'gan+me', 0, 1), null);
  assert.equal(tapTeamScore(g, me, 3, 'gan+me', 19, 1), null);
  assert.equal(tapTeamScore(g, me, 3, 'me+nom', 8, 1), null, 'not a team of the flight as it is split');
  assert.equal(tapTeamScore(g, me, 1, 'a1+a2', 8, 1), null, 'another flight\'s team is not this member\'s to mark');
  assert.equal(tapTeamScore(g, { id: 'zz', role: 'member' }, 3, 'gan+me', 8, 1), null);
  assert.equal(tapTeamScore(game(), me, 3, 'gan+me', 8, 1), null, 'stroke play has no team ball');
  assert.equal(tapTeamScore(game({ format: 'fourball' }), me, 3, 'gan+me', 8, 1), null, 'Four-Ball\'s strokes are the players\'');
  // A team at the most strokes a hole may hold, and one emptied by «−» from one.
  assert.equal(tapTeamScore(oneBall('scramble', { teamScores: { 'gan+me': holes(15) } }), me, 3, 'gan+me', 1, 1), null);
  assert.deepEqual(entry(oneBall('scramble', { teamScores: { 'gan+me': holes(15) } }), { hole: 1 }).rows.map(r => [r.canMinus, r.canPlus]), [[true, false], [false, true]]);
  assert.deepEqual(tapTeamScore(oneBall('scramble', { teamScores: { 'gan+me': holes(1) } }), me, 3, 'gan+me', 1, -1), { strokes: null, prev: 1 });
  // A key the database would read as a path is never written.
  const odd = oneBall('scramble', { groups: [[P('x.y'), P('z')]] });
  assert.deepEqual(entry(odd, { flight: 1, viewer: { id: 'x.y', role: 'member' } }).rows.map(r => r.id), ['x.y+z']);
  assert.equal(tapTeamScore(odd, { id: 'x.y', role: 'member' }, 1, 'x.y+z', 1, 1), null);
});

test('a tap: «+» starts at the hole\'s par and adds one, «−» takes one and empties at one', () => {
  const g = game();
  // The 8th is a par 3, the 9th a par 4, the 1st a par 5.
  assert.deepEqual(tapScore(g, me, 'me', 8, 1), { strokes: 3, prev: null });
  assert.deepEqual(tapScore(g, me, 'gan', 9, 1), { strokes: 4, prev: null }, 'a flight-mate\'s card');
  assert.deepEqual(tapScore(g, me, 'me', 1, 1), { strokes: 7, prev: 6 });
  assert.deepEqual(tapScore(g, me, 'me', 1, -1), { strokes: 5, prev: 6 });
  assert.equal(tapScore(g, me, 'me', 8, -1), null, 'an empty hole stays empty: nothing is written');
  const one = game({ scores: { me: { holes: { 8: 1 } } } });
  assert.deepEqual(tapScore(one, me, 'me', 8, -1), { strokes: null, prev: 1 }, 'the hole is emptied');
  const most = game({ scores: { me: { holes: { 8: 15 } } } });
  assert.equal(tapScore(most, me, 'me', 8, 1), null, 'nothing past fifteen');
  assert.deepEqual(tapScore(most, me, 'me', 8, -1), { strokes: 14, prev: 15 });
  assert.equal(entry(most, { hole: 8 }).rows[0].canPlus, false);
});

test('a tap that is not the member\'s to make writes nothing', () => {
  const g = game();
  assert.equal(tapScore(g, me, 'a1', 8, 1), null, 'a player of another flight');
  assert.equal(tapScore(g, { id: 'a1' }, 'me', 8, 1), null);
  assert.equal(tapScore(g, null, 'me', 8, 1), null);
  assert.equal(tapScore(g, { id: 'x', role: 'admin' }, 'nobody', 8, 1), null, 'someone who is not in the game, even for an official');
  assert.deepEqual(tapScore(g, { id: 'x', role: 'admin' }, 'a1', 8, 1), { strokes: 3, prev: null });
  assert.deepEqual(tapScore(g, { id: 'org' }, 'b1', 8, 1), { strokes: 3, prev: null }, 'the organiser marks any flight');
  for (const hole of [0, 19, -1, 2.5, NaN]) assert.equal(tapScore(g, me, 'me', hole, 1), null, String(hole));
  assert.equal(tapScore(game({ holes: 'front9' }), me, 'me', 10, 1), null, 'a nine-hole game has no 10th');
});

test('a stored hole that is not a stroke count reads as empty', () => {
  const odd = game({ scores: { me: { holes: { 8: 0, 9: 'x' as unknown as number } } } });
  assert.equal(entry(odd, { hole: 8 }).rows[0].strokes, null);
  assert.deepEqual(tapScore(odd, me, 'me', 8, 1), { strokes: 3, prev: null });
  assert.deepEqual(tapScore(odd, me, 'me', 9, 1), { strokes: 4, prev: null });
});

test('a handicap as typed: 0 to 54, digits alone; empty takes it away', () => {
  assert.deepEqual(parseGameHcp('14'), { ok: true, value: 14 });
  assert.deepEqual(parseGameHcp(' 9 '), { ok: true, value: 9 });
  assert.deepEqual(parseGameHcp('0'), { ok: true, value: 0 });
  assert.deepEqual(parseGameHcp('54'), { ok: true, value: 54 });
  assert.deepEqual(parseGameHcp('07'), { ok: true, value: 7 });
  assert.deepEqual(parseGameHcp(''), { ok: true, value: null });
  assert.deepEqual(parseGameHcp('   '), { ok: true, value: null });
  for (const bad of ['55', '100', '-1', '+5', '12.5', '12,5', '1e1', 'abc', '12abc', '１２', '1 2']) assert.deepEqual(parseGameHcp(bad), { ok: false }, bad);
});

test('a handicap is set by whoever may mark the player', () => {
  const g = game();
  assert.equal(canSetHcp(g, me, 'gan'), true);
  assert.equal(canSetHcp(g, me, 'a1'), false);
  assert.equal(canSetHcp(g, { id: 'org' }, 'a1'), true);
  assert.equal(canSetHcp(g, { id: 'x', role: 'admin' }, 'nobody'), false);
  assert.equal(canSetHcp(g, null, 'me'), false);
});

test('the standing: net when everyone playing has a handicap, as V1\'s board orders it', () => {
  // The other flights have no stroke yet: they are not on it.
  assert.deepEqual(entry(game()).board, { by: 'net', text: '1 Номин −13 · 2 Билгүүн −12 · 3 Та −11' });
  // Seen by the organiser, who is not playing, everyone is named.
  assert.equal(entry(game(), { viewer: { id: 'org' }, flight: 3 }).board?.text, '1 Номин −13 · 2 Билгүүн −12 · 3 Тэмүүлэн −11');
  // Further down than the line has room for, the member's own place closes it.
  assert.equal(entry(game(), { viewer: { id: 'gan' } }).board?.text, '1 Номин −13 · 2 Билгүүн −12 · 4 Та −8');
  const last = game({ hcp: { me: 1, gan: 9, nom: 22, bil: 17 } });
  assert.equal(entry(last).board?.text, '1 Номин −13 · 2 Билгүүн −12 · 4 Та +2');
  assert.equal(entry(game({ scores: {} })).board, null, 'nothing before the first stroke');
});

test('the standing: gross when someone playing has no handicap', () => {
  // By how each stands to par, so cards at different holes can be told apart.
  const mixed = game({ hcp: { me: 14 }, scores: { ...CARDS, a1: holes(5, 4) } });
  assert.deepEqual(entry(mixed).board, { by: 'gross', text: '1 a1 E · 2 Ганзориг +1 · 3 Та +3' });
  // No card for the course: strokes are all there is.
  const bare = game({ location: 'Хаа нэг газар', hcp: {} });
  assert.deepEqual(entry(bare).board, { by: 'gross', text: '1 Ганзориг 30 · 2 Та 32 · 3 Билгүүн 34' });
  // No card, everyone with a handicap: net strokes.
  assert.deepEqual(entry(game({ location: 'Хаа нэг газар' })).board, { by: 'net', text: '1 Номин 16 · 2 Билгүүн 17 · 3 Та 18' });
});

test('the standing: level cards keep the game\'s own order', () => {
  const level = game({ hcp: { me: 14, gan: 12, nom: 22, bil: 17 } });   // me −11, gan −11
  assert.equal(entry(level).board?.text, '1 Номин −13 · 2 Билгүүн −12 · 3 Та −11');
  assert.equal(entry(level, { viewer: { id: 'gan' } }).board?.text, '1 Номин −13 · 2 Билгүүн −12 · 4 Та −11');
});

test('the round\'s end: said, and whose it is to call', () => {
  assert.equal(entry(game({ finishedAt: 1 })).finished, true);
  assert.equal(entry(game()).finished, false);
  assert.equal(entry(game({ createdBy: 'me' })).canFinish, true);
  // A finished round can still be corrected.
  assert.deepEqual(tapScore(game({ finishedAt: 1 }), me, 'me', 1, 1), { strokes: 7, prev: 6 });
});

test('the line that says where the strokes are', () => {
  assert.equal(saveState({ pending: 0, failed: false, offline: false }), 'saved');
  assert.equal(saveState({ pending: 2, failed: false, offline: false }), 'saving');
  assert.equal(saveState({ pending: 0, failed: true, offline: false }), 'failed');
  assert.equal(saveState({ pending: 1, failed: true, offline: false }), 'saving', 'the next stroke is on its way');
  assert.equal(saveState({ pending: 3, failed: false, offline: true }), 'unsent');
  assert.equal(saveState({ pending: 0, failed: false, offline: true }), 'offline');
  assert.equal(saveState({ pending: 0, failed: true, offline: true }), 'offline');
});

test('in English', () => {
  setLang('en');
  try {
    const e = entry(game(), { hole: 7 });
    assert.equal(e.title, 'Hole 7');
    assert.equal(e.flightLabel, 'Flight 3');
    assert.equal(e.facts, 'Par 4 · SI 13');
    assert.equal(e.board?.text, '1 Номин −13 · 2 Билгүүн −12 · 3 You −11');
    assert.equal(entry(game({ hcp: {} }), { hole: 7 }).rows[0].hcpLabel, 'HCP —');
  } finally {
    setLang('mn');
  }
});

// Step 92: a player entering their own score alone, marking each shot on the hole's map.
const SHOT = [106.9123, 47.8123], SHOT2 = [106.9131, 47.8129];

test('own score: the member\'s own line, the question, the shots on the map', () => {
  const e = entry(game(), { hole: 7 });
  assert.equal(e.own?.on, false);
  assert.equal(e.own?.ask, true, 'others in the flight could mark them');
  assert.deepEqual(e.own?.shots, { count: 0, url: 'https://course.ubgolf.club/?hole=7&view=2d&mark=1' });
  const kept = entry(game({ shots: { me: { 7: [SHOT, SHOT2] } } }), { hole: 7 });
  assert.equal(kept.own?.shots?.count, 2);
  assert.match(kept.own?.shots?.url ?? '', /[?&]shots=106\.9123%2C47\.8123%3B106\.9131%2C47\.8129/);
  // No map: still the choice, no shots to mark.
  const nomap = entry(game({ location: 'Chinggis Khaan Golf Course' }), { hole: 7 });
  assert.deepEqual(nomap.own, { on: false, ask: true, shots: null });
  // Alone in the flight: nothing to ask.
  assert.equal(entry(game({ groups: [[P('me')]] }), { hole: 7 }).own?.ask, false);
  // The organiser, not playing: no card of their own.
  assert.equal(entry(game(), { viewer: { id: 'org', role: 'member' }, flight: 3, hole: 7 }).own, null);
  // One ball a team: no lock, no shots.
  assert.equal(entry(game({ format: 'scramble' }), { hole: 7 }).own, null);
});

test('own score: a locked row is the player\'s alone; the organiser may unlock it', () => {
  const g = game({ ownScore: { gan: 1766380000000 } });
  const mine = entry(g, { hole: 7 });
  const gan = mine.rows.find(r => r.id === 'gan')!;
  assert.equal(gan.own, true);
  assert.equal(gan.editable, false);
  assert.equal(gan.canPlus, false);
  assert.equal(gan.release, false, 'a flight mate cannot unlock it');
  assert.equal(tapScore(g, me, 'gan', 7, 1), null);
  assert.ok(tapScore(g, me, 'nom', 7, 1), 'the others stay the member\'s to mark');
  const org = entry(g, { viewer: { id: 'org', role: 'member' }, flight: 3, hole: 7 });
  const ganOrg = org.rows.find(r => r.id === 'gan')!;
  assert.equal(ganOrg.editable, false);
  assert.equal(ganOrg.release, true);
  // The player themselves.
  const self = entry(g, { viewer: { id: 'gan', role: 'member' }, hole: 7 });
  assert.equal(self.own?.on, true);
  assert.equal(self.rows.find(r => r.id === 'gan')!.editable, true);
  assert.equal(self.rows.find(r => r.id === 'gan')!.release, false);
});

test('own score: the shots marked write the hole\'s strokes', () => {
  const g = game();
  assert.deepEqual(shotsWrite(g, me, 'me', 8, [SHOT, SHOT2]), { shots: [SHOT, SHOT2], strokes: { strokes: 2, prev: null } });
  assert.deepEqual(shotsWrite(g, me, 'me', 7, [SHOT, SHOT2, SHOT, SHOT]), { shots: [SHOT, SHOT2, SHOT, SHOT], strokes: null }, 'already 4');
  assert.deepEqual(shotsWrite(g, me, 'me', 7, []), { shots: [], strokes: null }, 'every shot taken off: the strokes stay');
  assert.equal(shotsWrite(game({ ownScore: { gan: 1 } }), me, 'gan', 7, [SHOT]), null, 'locked by another');
  assert.equal(shotsWrite(g, me, 'a1', 7, [SHOT]), null, 'another flight');
  assert.equal(shotsWrite(g, me, 'me', 19, [SHOT]), null);
});

test('own score: a flight whose every row is locked opens for the organiser, to unlock', () => {
  const org = { id: 'org', role: 'member' };
  const g = game({ groups: [FLIGHT3], ownScore: { me: 1, gan: 1, nom: 1, bil: 1 } });
  assert.equal(scoreFlight(g, org), 1);
  const e = entry(g, { viewer: org });
  assert.equal(e.refusal, null);
  assert.ok(e.rows.every(r => !r.editable && r.release && !r.canPlus));
  // A flight mate who did not organise it: their own row only.
  const mate = entry(game({ groups: [FLIGHT3], ownScore: { gan: 1, nom: 1, bil: 1 } }));
  assert.deepEqual(mate.rows.filter(r => r.editable).map(r => r.id), ['me']);
  // Someone with no part in it: refused.
  assert.equal(entry(g, { viewer: { id: 'zz', role: 'member' } }).refusal, 'noAccess');
});
