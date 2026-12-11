import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Game } from '../src/data/games.ts';
import { setLang, t } from '../src/i18n/index.ts';
import { cardMemberIds, scorecard, scorecardPath, scorecardShare } from '../src/play/scorecard-model.ts';

const at = (iso: string) => new Date(iso).getTime();
const tee = at('2026-05-16T09:20:00');
const HOUR = 60 * 60 * 1000;
const after = tee + 6 * HOUR;

const P = (id: string, name = id) => ({ id, name });
const holes = (...strokes: number[]) => ({ holes: Object.fromEntries(strokes.map((s, i) => [i + 1, s]).filter(([, s]) => s > 0)) });

// The round the design of screen 12 draws: Sky Resort, par 72, flight 3.
const CARDS = {
  me: holes(6, 4, 5, 3, 5, 5, 4, 4, 6, 5, 5, 6, 2, 5, 6, 5, 3, 6),     // 42 + 43 = 85
  gan: holes(5, 4, 4, 3, 5, 4, 5, 3, 5, 4, 4, 4, 3, 5, 5, 4, 4, 5),    // 38 + 38 = 76
  nom: holes(7, 5, 5, 4, 6, 5, 6, 4, 6, 5, 6, 7, 4, 5, 6, 5, 4, 7),    // 48 + 49 = 97
  bil: holes(6, 5, 4, 4, 6, 5, 4, 3, 5, 4, 5, 6, 4, 4, 5, 6, 3, 6),    // 42 + 43 = 85
};
const MEMBERS = {
  me: { firstName: 'Тэмүүлэн', lastName: 'Бат' },
  gan: { firstName: 'Ганзориг', lastName: 'Дорж' },
  nom: { firstName: 'Номин', lastName: 'Эрдэнэ' },
  bil: { firstName: 'Билгүүн', lastName: 'Сүх' },
};
const me = { id: 'me', role: 'member' };
const game = (over: Partial<Game> = {}): Game => ({
  id: 'g1', date: '2026-05-16', time: '09:20', location: 'Sky Resort Golf Club',
  createdBy: 'gan', creatorName: 'Ганзориг', groupSize: 4,
  groups: [[P('me', 'Тэмка'), P('gan', 'Ганзо'), P('nom', 'Номин'), P('bil', 'Билгүүн')]],
  course: { name: 'Sky Resort Golf Club', tee: 'white', rating: 69.4, slope: 127, par: 72 },
  scores: CARDS,
  hcp: { me: 14, gan: 9, nom: 22, bil: 17 },
  finishedAt: after,
  ...over,
});
type Ctx = Parameters<typeof scorecard>[1];
const card = (g: Game, over: Partial<Ctx> = {}) => scorecard(g, { viewer: me, members: MEMBERS, now: after, t, ...over });
/** The member's own round at a glance, by what each figure is. */
const mine = (c: ReturnType<typeof scorecard>) => (c.me ? Object.fromEntries(c.me.map(x => [x.key, x.value])) : null);

test('the head of the card: the course, the day and tee time, the format, the tee', () => {
  const c = card(game());
  assert.equal(c.course, 'Sky Resort Golf Club');
  assert.equal(c.status, 'finished');
  assert.equal(c.line, 'Бя 5/16 · 09:20 · Stroke play');
  assert.equal(c.tee, 'White · Course Rating™ 69.4 · Slope Rating™ 127 · пар 72');
  assert.equal(c.anyScore, true);
  assert.equal(c.path, '/scorecard/g1');
});

test('the tee line says as much as the game carries', () => {
  // No rating on the game: the course's own par is still known.
  assert.equal(card(game({ course: undefined })).tee, 'пар 72');
  // A women's tee is named by its colour, as a men's is.
  assert.equal(card(game({ course: { tee: 'whiteLadies', rating: 75.8, slope: 138, par: 72 } })).tee, 'White · Course Rating™ 75.8 · Slope Rating™ 138 · пар 72');
  // Numbers typed by hand, no tee off the card.
  assert.equal(card(game({ course: { tee: null, rating: 70, slope: 120, par: 71 } })).tee, 'Course Rating™ 70.0 · Slope Rating™ 120 · пар 71');
  // A course the app holds no card for, with nothing typed.
  assert.equal(card(game({ location: 'Хаа нэг газар', course: undefined })).tee, null);
  // Nine holes with no rating on the game: the par of the nine played, as the table under it sums.
  assert.equal(card(game({ holes: 'back9', course: undefined })).tee, 'пар 36');
  assert.equal(card(game({ holes: 'front9', course: undefined, location: 'Chinggis Khaan Golf Course' })).tee, 'пар 35');
  // The rating's own par stays with the rating, whatever the round.
  assert.equal(card(game({ holes: 'back9' })).tee, 'White · Course Rating™ 69.4 · Slope Rating™ 127 · пар 72');
});

test('the state of the game: before, live, finished by the scorer, or a day past its tee time', () => {
  assert.equal(card(game({ finishedAt: undefined }), { now: tee - HOUR }).status, null);
  assert.equal(card(game({ finishedAt: undefined }), { now: tee + HOUR }).status, 'live');
  assert.equal(card(game({ finishedAt: tee + 4 * HOUR }), { now: tee + 5 * HOUR }).status, 'finished');
  assert.equal(card(game({ finishedAt: undefined }), { now: tee + 25 * HOUR }).status, 'finished');
});

test('18 holes are two tables a phone is wide enough for: 1–9 and 10–18', () => {
  const [front, back, ...rest] = card(game()).tables;
  assert.equal(rest.length, 0);
  assert.equal(front.key, 'front');
  assert.equal(front.title, 'Эхний 9 · OUT');
  assert.equal(front.sum, 'OUT');
  assert.deepEqual(front.holes, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual(front.pars, [5, 4, 4, 3, 5, 4, 4, 3, 4]);
  assert.equal(front.parTotal, 36);
  assert.deepEqual(front.si, [5, 3, 9, 11, 7, 15, 13, 17, 1]);
  assert.equal(back.key, 'back');
  assert.equal(back.title, 'Сүүлийн 9 · IN');
  assert.equal(back.sum, 'IN');
  assert.deepEqual(back.holes, [10, 11, 12, 13, 14, 15, 16, 17, 18]);
  assert.deepEqual(back.pars, [4, 4, 5, 3, 4, 4, 4, 3, 5]);
  assert.equal(back.parTotal, 36);
  assert.deepEqual(back.si, [18, 10, 2, 12, 16, 4, 6, 14, 8]);
});

test('a row is a player in the flight\'s own order, with the strokes of each hole and the nine\'s total', () => {
  const [front, back] = card(game()).tables;
  assert.deepEqual(front.rows.map(r => [r.name, r.you, r.total]), [
    ['Тэмүүлэн', true, 42], ['Ганзориг', false, 38], ['Номин', false, 48], ['Билгүүн', false, 42],
  ]);
  assert.deepEqual(back.rows.map(r => r.total), [43, 38, 49, 43]);
  assert.deepEqual(front.rows[0].cells.map(c => c.strokes), [6, 4, 5, 3, 5, 5, 4, 4, 6]);
  assert.deepEqual(back.rows[0].cells.map(c => c.strokes), [5, 5, 6, 2, 5, 6, 5, 3, 6]);
});

test('each hole carries its mark against par: eagle, birdie, par, bogey, two or more over', () => {
  const c = card(game({ scores: { ...CARDS, me: holes(3, 3, 4, 4, 7, 8, 4, 3, 4, 4, 4, 5, 3, 4, 4, 4, 1, 5) } }));
  assert.equal(c.marks, true);
  assert.deepEqual(c.tables[0].rows[0].cells.map(x => x.mark),
    ['eagle', 'birdie', 'par', 'bogey', 'other', 'other', 'par', 'par', 'par']);
  // A hole in one on a par three is two under: an eagle.
  assert.equal(c.tables[1].rows[0].cells[7].mark, 'eagle');
  // The design's own card: bogey, par, bogey, par, par, bogey, par, bogey, double.
  assert.deepEqual(card(game()).tables[0].rows[0].cells.map(x => x.mark),
    ['bogey', 'par', 'bogey', 'par', 'par', 'bogey', 'par', 'bogey', 'other']);
  assert.equal(card(game()).tables[1].rows[0].cells[3].mark, 'birdie');
});

test('a hole not entered is an empty cell, and a nine with no hole has no total', () => {
  const c = card(game({ finishedAt: undefined, scores: { me: holes(5, 0, 4), gan: holes(4, 4) } }), { now: tee + HOUR });
  const [front, back] = c.tables;
  assert.deepEqual(front.rows[0].cells.slice(0, 4), [
    { strokes: 5, mark: 'par' }, { strokes: null, mark: null }, { strokes: 4, mark: 'par' }, { strokes: null, mark: null },
  ]);
  assert.equal(front.rows[0].total, 9);
  assert.equal(back.rows[0].total, null);
  assert.equal(front.rows[2].total, null);   // Номин has no card yet
});

test('a course the app holds no card for: the strokes without pars, stroke indexes or marks', () => {
  const c = card(game({ location: 'Хаа нэг газар', course: undefined }));
  assert.equal(c.marks, false);
  assert.equal(c.tables[0].pars, null);
  assert.equal(c.tables[0].parTotal, null);
  assert.equal(c.tables[0].si, null);
  assert.deepEqual(c.tables[0].rows[0].cells.slice(0, 2), [{ strokes: 6, mark: null }, { strokes: 4, mark: null }]);
  assert.equal(c.tables[0].rows[0].total, 42);
  // The contests still stand: a net needs strokes and a handicap, not a par.
  assert.deepEqual(c.reports[0].rows.map(r => [r.name, r.gross, r.toPar, r.net]), [
    ['Ганзориг', 76, null, 67], ['Билгүүн', 85, null, 68], ['Тэмүүлэн', 85, null, 71], ['Номин', 97, null, 75],
  ]);
  assert.deepEqual(mine(c), { gross: '85', toPar: '—', net: '71', place: '3 / 4' });
});

test('a back-nine game is one table of the course\'s holes 10–18', () => {
  const g = game({ holes: 'back9', scores: { me: holes(5, 5, 6, 2, 5, 6, 5, 3, 6), gan: holes(4, 4, 4, 3, 5, 5, 4, 4, 5) } });
  const c = card(g);
  assert.equal(c.tables.length, 1);
  const [only] = c.tables;
  assert.equal(only.key, 'back');
  assert.equal(only.title, 'Сүүлийн 9 · IN');
  assert.deepEqual(only.holes, [10, 11, 12, 13, 14, 15, 16, 17, 18]);
  assert.deepEqual(only.pars, [4, 4, 5, 3, 4, 4, 4, 3, 5]);
  assert.deepEqual(only.si, [18, 10, 2, 12, 16, 4, 6, 14, 8]);
  assert.deepEqual(only.rows.slice(0, 2).map(r => r.total), [43, 38]);
  assert.equal(only.rows[0].cells[3].mark, 'birdie');   // a 2 on the 13th, a par three
  // One contest over the nine, off the whole handicap entered for the game.
  assert.deepEqual(c.reports.map(r => [r.key, r.tab]), [['round', null]]);
  assert.deepEqual(c.reports[0].rows.map(r => [r.place, r.name, r.gross, r.toPar, r.hcp, r.net]), [
    [1, 'Ганзориг', 38, '+2', 9, 29], [2, 'Тэмүүлэн', 43, '+7', 14, 29],
  ]);
});

test('a front-nine game is one table of holes 1–9', () => {
  const c = card(game({ holes: 'front9', scores: { me: holes(6, 4, 5, 3, 5, 5, 4, 4, 6) } }));
  assert.deepEqual(c.tables.map(x => [x.key, x.title, x.holes[0], x.holes[8], x.parTotal]), [['front', 'Эхний 9 · OUT', 1, 9, 36]]);
  assert.deepEqual(c.reports.map(r => r.key), ['round']);
});

test('the contests of 18 holes: the 18 net leads, then the front nine and the back nine', () => {
  const c = card(game());
  assert.deepEqual(c.reports.map(r => [r.key, r.tab]), [['overall', 'scOverall18'], ['front', 'scFront9'], ['back', 'scBack9']]);
  // The design's report: Ганзориг 76 − 9 = 67, Билгүүн 85 − 17 = 68, Тэмүүлэн 85 − 14 = 71, Номин 97 − 22 = 75.
  assert.deepEqual(c.reports[0].rows, [
    { place: 1, id: 'gan', name: 'Ганзориг', you: false, gross: 76, toPar: '+4', hcp: 9, net: 67, thru: null },
    { place: 2, id: 'bil', name: 'Билгүүн', you: false, gross: 85, toPar: '+13', hcp: 17, net: 68, thru: null },
    { place: 3, id: 'me', name: 'Тэмүүлэн', you: true, gross: 85, toPar: '+13', hcp: 14, net: 71, thru: null },
    { place: 4, id: 'nom', name: 'Номин', you: false, gross: 97, toPar: '+25', hcp: 22, net: 75, thru: null },
  ]);
  assert.equal(c.reports[0].byGross, null);
});

test('a nine is played off half the handicap, the bigger half on the front', () => {
  const c = card(game());
  // Front: Ганзориг 38 − 5 = 33, Билгүүн 42 − 9 = 33 (the lower gross first), Тэмүүлэн 42 − 7 = 35, Номин 48 − 11 = 37.
  assert.deepEqual(c.reports[1].rows.map(r => [r.place, r.name, r.gross, r.toPar, r.hcp, r.net]), [
    [1, 'Ганзориг', 38, '+2', 5, 33], [2, 'Билгүүн', 42, '+6', 9, 33], [3, 'Тэмүүлэн', 42, '+6', 7, 35], [4, 'Номин', 48, '+12', 11, 37],
  ]);
  // Back: Ганзориг 38 − 4 = 34, Билгүүн 43 − 8 = 35, Тэмүүлэн 43 − 7 = 36, Номин 49 − 11 = 38.
  assert.deepEqual(c.reports[2].rows.map(r => [r.place, r.name, r.gross, r.toPar, r.hcp, r.net]), [
    [1, 'Ганзориг', 38, '+2', 4, 34], [2, 'Билгүүн', 43, '+7', 8, 35], [3, 'Тэмүүлэн', 43, '+7', 7, 36], [4, 'Номин', 49, '+13', 11, 38],
  ]);
});

test('the member\'s own round at a glance, once they play in the game', () => {
  assert.deepEqual(mine(card(game())), { gross: '85', toPar: '+13', net: '71', place: '3 / 4' });
  // Someone looking at a game they are not in has no round of their own.
  assert.equal(card(game(), { viewer: { id: 'x' } }).me, null);
  assert.equal(card(game(), { viewer: null }).me, null);
});

test('a card still being played: the strokes so far, no net and no place yet', () => {
  const g = game({ finishedAt: undefined, scores: { ...CARDS, me: holes(6, 4, 5, 3, 5, 5, 4) } });
  const c = card(g, { now: tee + 2 * HOUR });
  assert.equal(c.status, 'live');
  assert.deepEqual(mine(c), { gross: '32', toPar: '+3', net: '—', place: '—' });
  // Unfinished cards stand after the finished ones, and say how far they are.
  assert.deepEqual(c.reports[0].rows.map(r => [r.place, r.name, r.gross, r.net, r.thru]), [
    [1, 'Ганзориг', 76, 67, null], [2, 'Билгүүн', 85, 68, null], [3, 'Номин', 97, 75, null], [null, 'Тэмүүлэн', 32, null, '7/18'],
  ]);
  assert.deepEqual(c.reports[1].rows.at(-1), { place: null, id: 'me', name: 'Тэмүүлэн', you: true, gross: 32, toPar: '+3', hcp: 7, net: null, thru: '7/9' });
  // Nothing on the back nine yet: no line there at all.
  assert.deepEqual(c.reports[2].rows.map(r => r.name), ['Ганзориг', 'Билгүүн', 'Номин']);
});

test('a member who plays but has no hole yet has no round to show', () => {
  const c = card(game({ finishedAt: undefined, scores: { gan: CARDS.gan } }), { now: tee + HOUR });
  assert.equal(c.me, null);
});

test('a place is a finished card\'s: cards still being played are listed after, in V1\'s order, without one', () => {
  // Three cards on the course: by strokes so far the one with the fewest holes would «lead».
  const g = game({ finishedAt: undefined, scores: { me: holes(6, 4, 5, 3), gan: holes(5, 4, 4, 3, 5), nom: holes(7, 5) } });
  const c = card(g, { now: tee + HOUR });
  assert.deepEqual(c.reports[0].rows.map(r => [r.place, r.name, r.gross, r.thru]), [
    [null, 'Номин', 12, '2/18'], [null, 'Тэмүүлэн', 18, '4/18'], [null, 'Ганзориг', 21, '5/18'],
  ]);
  assert.deepEqual(mine(c), { gross: '18', toPar: '+2', net: '—', place: '—' });
});

test('the handicap is only the one entered by hand for the game: a member\'s record is never read for it', () => {
  const members = { ...MEMBERS, me: { ...MEMBERS.me, hcpIndex: 12.4 }, nom: { ...MEMBERS.nom, hcpIndex: 20.1 } };
  const c = card(game({ hcp: { gan: 9, bil: 17 } }), { members });
  // With no HCP entered a finished card has no net, and stands after the nets by gross.
  assert.deepEqual(c.reports[0].rows.map(r => [r.place, r.name, r.gross, r.hcp, r.net]), [
    [1, 'Ганзориг', 76, 9, 67], [2, 'Билгүүн', 85, 17, 68], [3, 'Тэмүүлэн', 85, null, null], [4, 'Номин', 97, null, null],
  ]);
  assert.equal(c.reports[0].byGross, 'some');
  assert.equal(c.reports[1].byGross, 'some');
  assert.deepEqual(mine(c), { gross: '85', toPar: '+13', net: '—', place: '3 / 4' });
});

test('with no handicap entered at all the order is by gross, and the report says so', () => {
  const c = card(game({ hcp: undefined }));
  assert.deepEqual(c.reports[0].rows.map(r => [r.name, r.gross, r.net]), [
    ['Ганзориг', 76, null], ['Тэмүүлэн', 85, null], ['Билгүүн', 85, null], ['Номин', 97, null],
  ]);
  assert.equal(c.reports[0].byGross, 'all');
  // An unfinished card is not what makes an order «by gross».
  const live = card(game({ finishedAt: undefined, scores: { ...CARDS, me: holes(6, 4) } }), { now: tee + HOUR });
  assert.equal(live.reports[0].byGross, null);
});

test('a zero handicap is a handicap: the net is the gross', () => {
  const c = card(game({ hcp: { me: 0, gan: 9, nom: 22, bil: 17 } }));
  const mine = c.reports[0].rows.find(r => r.you)!;
  assert.deepEqual([mine.hcp, mine.net], [0, 85]);
  assert.equal(c.reports[0].byGross, null);
});

test('a game of several flights: the tables show one, the member\'s own first; the contests are the whole game\'s', () => {
  const g = game({
    groups: [[P('a', 'Анар'), P('b', 'Болд')], [], [P('me', 'Тэмка'), P('gan', 'Ганзо')]],
    scores: { a: holes(4, 4, 4, 3, 5, 4, 4, 3, 4, 4, 4, 5, 3, 4, 4, 4, 3, 5), me: CARDS.me, gan: CARDS.gan },
    hcp: { a: 2, me: 14, gan: 9 },
  });
  const c = card(g);
  // The second flight is empty: it is not offered, and the third keeps its number.
  assert.deepEqual(c.flights, [{ n: 1, mine: false, on: false }, { n: 3, mine: true, on: true }]);
  assert.equal(c.flight, 3);
  assert.equal(c.line, 'Бя 5/16 · 09:20 · 3-р флайт · Stroke play');
  assert.deepEqual(c.tables[0].rows.map(r => r.name), ['Тэмүүлэн', 'Ганзориг']);
  // The contest ranks all three cards, whichever flight is on the screen.
  assert.deepEqual(c.reports[0].rows.map(r => [r.name, r.net]), [['Ганзориг', 67], ['Анар', 69], ['Тэмүүлэн', 71]]);
  assert.deepEqual(mine(c), { gross: '85', toPar: '+13', net: '71', place: '3 / 3' });

  // Another flight chosen: its rows, the same contests.
  const first = card(g, { flight: 1 });
  assert.deepEqual(first.flights, [{ n: 1, mine: false, on: true }, { n: 3, mine: true, on: false }]);
  assert.equal(first.line, 'Бя 5/16 · 09:20 · 1-р флайт · Stroke play');
  assert.deepEqual(first.tables[0].rows.map(r => r.name), ['Анар', 'Болд']);
  assert.deepEqual(first.reports, c.reports);
  // A flight that is empty or is not there falls back to the member's own.
  assert.equal(card(g, { flight: 2 }).flight, 3);
  assert.equal(card(g, { flight: 9 }).flight, 3);
  // Someone who is not in the game sees the first flight with players.
  assert.equal(card(g, { viewer: { id: 'x' } }).flight, 1);
});

test('a game of one flight offers no flights and does not name one', () => {
  const c = card(game());
  assert.deepEqual(c.flights, []);
  assert.equal(c.flight, 1);
  // The only flight with players is still one flight, whatever its number.
  const second = card(game({ groups: [[], [P('me'), P('gan')]] }));
  assert.deepEqual(second.flights, []);
  assert.equal(second.flight, 2);
  assert.equal(second.line, 'Бя 5/16 · 09:20 · Stroke play');
});

test('a player is named by the given name; two of one name take the initial of the father\'s name', () => {
  const g = game({ groups: [[P('me', 'Тэмка'), P('gan', 'Ганзо')], [P('t2', 'Тэмүүлэн Д.'), P('x', 'Зочин &amp; найз')]], scores: { ...CARDS, t2: CARDS.bil } });
  const members = { ...MEMBERS, t2: { firstName: 'Тэмүүлэн', lastName: 'Дорж' } };
  const c = card(g, { members });
  // The other Тэмүүлэн is in another flight, and the two are still told apart on this one's card.
  assert.deepEqual(c.tables[0].rows.map(r => r.name), ['Б. Тэмүүлэн', 'Ганзориг']);
  assert.deepEqual(card(g, { members, flight: 2 }).tables[0].rows.map(r => r.name), ['Д. Тэмүүлэн', 'Зочин & найз']);
  assert.deepEqual(c.reports[0].rows.map(r => r.name), ['Ганзориг', 'Б. Тэмүүлэн', 'Д. Тэмүүлэн']);
});

test('a card the database hands back as a list reads the same as one keyed by hole', () => {
  const asList = (card: { holes: Record<string, number> }) => ({ holes: [null, ...Array.from({ length: 18 }, (_, i) => card.holes[i + 1])] as unknown as Record<string, number> });
  const listed = game({ scores: { me: asList(CARDS.me), gan: asList(CARDS.gan), nom: asList(CARDS.nom), bil: asList(CARDS.bil) } });
  assert.deepEqual(card(listed), card(game()));
});

test('no score yet: the empty card, and no line in any contest', () => {
  const c = card(game({ scores: undefined, finishedAt: undefined }), { now: tee + HOUR });
  assert.equal(c.anyScore, false);
  assert.equal(c.tables.length, 2);
  assert.ok(c.tables.every(tb => tb.rows.every(r => r.total === null && r.cells.every(x => x.strokes === null && x.mark === null))));
  assert.deepEqual(c.reports.map(r => r.rows.length), [0, 0, 0]);
  assert.equal(c.me, null);
});

test('every format has its card: match play the players\' strokes, as stroke play', () => {
  const c = card(game({ format: 'match' }));
  assert.equal(c.format, 'Match play');
  assert.equal(c.line, 'Бя 5/16 · 09:20 · Match play');
  assert.deepEqual(c.tables, card(game()).tables);
  assert.equal(c.path, '/scorecard/g1');
  // A team ball counts as a score entered, as V1's card reads it.
  assert.equal(card(game({ format: 'scramble', scores: undefined, teamScores: { 'a+b': { holes: { 1: 4 } } } })).anyScore, true);
});

test('any other format: the format\'s own reading in place of the stroke contests, read-only', () => {
  const c = card(game({ format: 'match' }));
  assert.deepEqual(c.reports, []);
  assert.equal(card(game()).panel, null);
  assert.equal(c.panel?.kind, 'match');
  if (c.panel?.kind !== 'match') return;
  assert.deepEqual(c.panel.cards.map(x => `${x.a}–${x.b}`), ['Тэмүүлэн–Ганзориг', 'Номин–Билгүүн']);
  // Nothing on it can be pressed, not even by the game's organiser or an admin.
  for (const viewer of [me, { id: 'gan' }, { id: 'x', role: 'admin' }]) {
    const p = card(game({ format: 'match' }), { viewer }).panel;
    assert.ok(p?.kind === 'match' && p.cards.every(x => !x.editable && x.gapHint === null) && !p.canSwap);
  }
  assert.ok(c.panel.edge);
});

test('match play: the member\'s gross, to par and net; the match itself is in the panel', () => {
  assert.deepEqual(mine(card(game({ format: 'match' }))), { gross: '85', toPar: '+13', net: '71' });
  assert.deepEqual(mine(card(game({ format: 'fourball' }))), { gross: '85', toPar: '+13', net: '71' });
  // A net is a finished round's, off a handicap entered for the game.
  const part = { ...CARDS, me: holes(6, 4, 5) };
  assert.deepEqual(mine(card(game({ format: 'match', scores: part }))), { gross: '15', toPar: '+2', net: '—' });
  assert.deepEqual(mine(card(game({ format: 'match', hcp: { gan: 9 } }))), { gross: '85', toPar: '+13', net: '—' });
  assert.equal(card(game({ format: 'match', scores: { gan: CARDS.gan } })).me, null);
});

test('Skins: the member\'s skins and their place in the flight, level skins sharing a place', () => {
  const c = card(game({ format: 'skins' }));
  assert.equal(c.panel?.kind, 'skins');
  if (c.panel?.kind !== 'skins') return;
  const m = mine(c)!;
  assert.deepEqual(Object.keys(m), ['gross', 'toPar', 'skins', 'place']);
  const values = c.panel.standing.map(x => Number(x.value));
  const own = Number(c.panel.standing.find(x => x.name === 'Тэмүүлэн')!.value);
  assert.equal(m.skins, String(own));
  assert.equal(m.place, `${1 + values.filter(v => v > own).length} / 4`);
});

test('Stableford: the member\'s points and place; with no card for the course, no points', () => {
  const c = card(game({ format: 'stableford' }));
  assert.equal(c.panel?.kind, 'stableford');
  if (c.panel?.kind !== 'stableford') return;
  const m = mine(c)!;
  const own = c.panel.standing.find(x => x.name === 'Тэмүүлэн')!;
  assert.equal(m.points, own.value);
  assert.equal(m.place, `${1 + c.panel.standing.filter(x => Number(x.value) > Number(own.value)).length} / 4`);
  const none = card(game({ format: 'stableford', location: 'Unknown course', course: undefined }));
  assert.deepEqual(mine(none), { gross: '85', toPar: '—', points: '—', place: '—' });
});

test('another flight chosen: its card and its reading; the member\'s own round stays their own flight\'s', () => {
  const g = game({
    format: 'skins', groups: [[P('me'), P('gan'), P('nom'), P('bil')], [P('a'), P('b'), P('c')]],
    scores: { ...CARDS, a: holes(4, 4, 4), b: holes(5, 4, 4), c: holes(5, 5, 4) },
  });
  const own = card(g);
  const other = card(g, { flight: 2 });
  assert.deepEqual(other.tables[0].rows.map(r => r.id), ['a', 'b', 'c']);
  assert.ok(other.panel?.kind === 'skins' && other.panel.standing.map(x => x.name).join() === 'a,b,c');
  assert.deepEqual(other.me, own.me);
  assert.equal(mine(other)!.place.endsWith('/ 4'), true);
});

test('level skins or points share the better place', () => {
  // Ганзориг plays the member's own card off the same handicap: level all the way.
  const g = game({ scores: { ...CARDS, gan: CARDS.me }, hcp: { me: 14, gan: 14, nom: 22, bil: 17 } });
  for (const format of ['skins', 'stableford']) {
    const m = mine(card({ ...g, format }))!;
    assert.equal(m.place, mine(card({ ...g, format }, { viewer: { id: 'gan' } }))!.place, format);
    const values = (card({ ...g, format }).panel as { standing: { value: string }[] }).standing.map(x => Number(x.value));
    const ownValue = Number(m[format === 'skins' ? 'skins' : 'points']);
    assert.equal(m.place, `${1 + values.filter(v => v > ownValue).length} / 4`, format);
    assert.ok(values.filter(v => v === ownValue).length >= 2, format);
  }
});

test('scramble and foursome: a row a team, its one ball, and a row for a player in no team', () => {
  const ball = holes(4, 4, 4, 3, 5, 4, 4, 3, 4, 4, 4, 5, 3, 4, 4, 4, 3, 5);          // 35 + 36 = 71
  const theirs = holes(5, 4, 5, 3, 5, 4, 5, 4, 5, 4, 5, 5, 3, 5, 4, 5, 4, 5);        // 40 + 40 = 80
  for (const format of ['scramble', 'foursome']) {
    const g = game({
      format, scores: undefined, teamScores: { 'gan+me': ball, 'bil+nom': theirs },
      groups: [[P('me'), P('gan'), P('nom'), P('bil'), P('x', 'Хүрэлбаатар')]],
    });
    const c = card(g);
    assert.deepEqual(c.tables[0].rows.map(r => [r.id, r.name, r.you, r.team ?? null, r.total]), [
      ['gan+me', 'Тэмүүлэн + Ганзориг', true, ['Тэмүүлэн', 'Ганзориг'], 35],
      ['bil+nom', 'Номин + Билгүүн', false, ['Номин', 'Билгүүн'], 40],
      ['x', 'Хүрэлбаатар', false, null, null],
    ], format);
    assert.deepEqual(c.tables[0].rows.map(r => r.cells[0].mark), ['birdie', 'par', null]);
    // The team with the lower average receives nothing: its net is its gross.
    assert.deepEqual(mine(c), { gross: '71', toPar: '−1', net: '71' }, format);
    // The other team receives the difference of the averages, 19.5 − 11.5 = 8.
    assert.deepEqual(mine(card(g, { viewer: { id: 'nom' } })), { gross: '80', toPar: '+8', net: '72' }, format);
    // A team is the member's whichever of its two they are.
    assert.deepEqual(card(g, { viewer: { id: 'gan' } }).tables[0].rows.map(r => r.you), [true, false, false], format);
    assert.deepEqual(card(g, { viewer: { id: 'bil' } }).tables[0].rows.map(r => r.you), [false, true, false], format);
    // A team one of whose players has no handicap has no net.
    assert.deepEqual(mine(card({ ...g, hcp: { me: 14, nom: 22, bil: 17 } })), { gross: '71', toPar: '−1', net: '—' }, format);
    assert.equal(c.panel?.kind, 'match');
    if (c.panel?.kind === 'match') assert.deepEqual(c.panel.cards[0].lines, { a: 'Нийт 71 (−1)', b: 'Нийт 80 (+8) · Нет E' });
    // A player's own strokes are not a team's ball.
    assert.equal(card({ ...g, teamScores: undefined, scores: CARDS }).me, null);
  }
});

test('everyone whose name the card writes: the players of every flight, once', () => {
  assert.deepEqual(cardMemberIds(game({ groups: [[P('a'), P('b')], [], [P('me'), P('a')]] })), ['a', 'b', 'me']);
  assert.deepEqual(cardMemberIds(game({ groups: undefined })), []);
});

test('sharing a card says what it is, the course, the day, and the link anyone can open', () => {
  assert.equal(scorecardPath('g1'), '/scorecard/g1');
  assert.equal(scorecardShare(game(), 'https://ubgolf.club', t),
    'Scorecard · Sky Resort Golf Club\nБя 5/16 09:20\nhttps://ubgolf.club/#/scorecard/g1');
});

test('in English the card reads in English, the marks unchanged', () => {
  setLang('en');
  try {
    const g = game({ groups: [[P('a')], [P('me'), P('gan')]] });
    const c = card(g, { lang: 'en' });
    assert.equal(c.line, 'Sat 5/16 · 09:20 · Flight 2 · Stroke play');
    assert.equal(c.tee, 'White · Course Rating™ 69.4 · Slope Rating™ 127 · par 72');
    assert.deepEqual(c.tables.map(x => x.title), ['Front 9 · OUT', 'Back 9 · IN']);
    assert.equal(scorecardShare(g, 'https://ubgolf.club', t, 'en'),
      'Scorecard · Sky Resort Golf Club\nSat 5/16 09:20\nhttps://ubgolf.club/#/scorecard/g1');
  } finally {
    setLang('mn');
  }
});
