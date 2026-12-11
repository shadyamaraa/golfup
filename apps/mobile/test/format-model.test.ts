import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Game } from '../src/data/games.ts';
import { setLang, t } from '../src/i18n/index.ts';
import {
  formatPanel, handSetOn, handSetWrite, hasFormatPanel, oneBallTeams, swapWrite, type MatchPanel, type SkinsPanel, type StablefordPanel,
} from '../src/score/format-model.ts';

const P = (id: string) => ({ id, name: id });
const NAMES: Record<string, string> = { ann: 'Анар', bob: 'Бат', cat: 'Сараа', dan: 'Дорж', org: 'Зохион' };
const nameOf = (id: string) => NAMES[id] ?? id;
const card = (strokes: Record<number, number>) => ({ holes: strokes });
const ann = { id: 'ann', role: 'member' };
const stranger = { id: 'zed', role: 'member' };

const game = (over: Partial<Game> = {}): Game => ({
  id: 'g1', date: '2026-05-16', time: '09:20', location: 'Sky Resort Golf Club', holes: 'full18',
  createdBy: 'org', groupSize: 4, format: 'match',
  groups: [[P('ann'), P('bob')]],
  scores: {},
  ...over,
});
const panel = (g: Game, viewer: typeof ann = ann, flight = 1) => formatPanel(g, { viewer, flight, nameOf, t });
const match = (g: Game, viewer: typeof ann = ann) => panel(g, viewer) as MatchPanel & { edge: string | null };

test('which formats have a panel: every one but stroke play', () => {
  setLang('mn');
  for (const format of ['match', 'skins', 'stableford', 'fourball', 'scramble', 'foursome']) assert.equal(hasFormatPanel(game({ format })), true, format);
  for (const format of ['stroke', undefined, 'something new']) {
    assert.equal(hasFormatPanel(game({ format })), false, String(format));
    assert.equal(panel(game({ format })), null, String(format));
  }
});

test('a match: the strokes decide each hole, off the difference in handicap', () => {
  setLang('mn');
  // Бат gets 4 strokes, on stroke index 1 to 4: holes 9, 12, 2 and 15.
  const g = game({
    hcp: { ann: 10, bob: 14 },
    scores: { ann: card({ 1: 5, 2: 4, 3: 5 }), bob: card({ 1: 6, 2: 5, 3: 4 }) },
  });
  const p = match(g);
  assert.equal(p.kind, 'match');
  assert.equal(p.title, 'Матчууд');
  assert.equal(p.cards.length, 1);
  const c = p.cards[0];
  assert.equal(c.key, 'ann+bob');
  assert.deepEqual([c.a, c.b, c.status, c.sub], ['Анар', 'Бат', 'AS', 'Thru 3']);
  assert.equal(c.allowance, 'Бат +4 цох.');
  assert.deepEqual(c.cells.slice(0, 4).map(x => x.mark), ['a', 'h', 'b', null], 'the 2nd is halved: Бат gets a stroke there');
  assert.equal(c.cells.length, 18);
  assert.ok(c.cells.every(x => !x.hand && !x.gap));
  assert.equal(c.gapHint, null);
  assert.equal(c.editable, true);
  assert.equal(c.legend, 'A = Анар · B = Бат · – = Тэнцсэн');
  assert.deepEqual([p.odd, p.pairing, p.canSwap, p.none], [[], null, false, null]);
  assert.equal(p.edge, 'Анар–Бат AS');
});

test('a match\'s lead, its dormie, its end and a halved one', () => {
  setLang('mn');
  const nine = (a: number[], b: number[]) => game({
    holes: 'front9',
    scores: { ann: card(Object.fromEntries(a.map((s, i) => [i + 1, s]))), bob: card(Object.fromEntries(b.map((s, i) => [i + 1, s]))) },
  });
  const lead = match(nine([4, 4, 4], [5, 4, 4])).cards[0];
  assert.deepEqual([lead.status, lead.sub, lead.allowance], ['Анар 1 UP', 'Thru 3', 'Гросс']);
  const dormie = match(nine([4, 4, 4, 4, 4, 4, 4], [5, 5, 4, 4, 4, 4, 4])).cards[0];
  assert.deepEqual([dormie.status, dormie.sub], ['Анар 2 UP', 'Thru 7 · dormie']);
  const won = match(nine([4, 4, 4, 4, 4, 9, 9], [5, 5, 5, 5, 5, 4, 4]));
  assert.deepEqual([won.cards[0].status, won.cards[0].sub], ['Анар 5 & 4', 'Дууссан']);
  assert.deepEqual(won.cards[0].cells.map(x => x.mark), ['a', 'a', 'a', 'a', 'a', null, null, null, null],
    'holes after the match was decided stand open, as on V1\'s strip');
  assert.equal(won.edge, 'Анар 5 & 4');
  const level = match(nine([4, 4, 4, 4, 4, 4, 4, 4, 4], [4, 4, 4, 4, 4, 4, 4, 4, 4])).cards[0];
  assert.deepEqual([level.status, level.sub], ['Тэнцсэн', 'Дууссан']);
  const bobs = match(nine([5], [4])).cards[0];
  assert.equal(bobs.status, 'Бат 1 UP');
  assert.equal(match(nine([], [])).edge, null, 'nothing played: no standing on the edge');
});

test('the allowance line: gross unless both have a handicap, net when level', () => {
  setLang('mn');
  assert.equal(match(game({ hcp: { ann: 10 } })).cards[0].allowance, 'Гросс');
  assert.equal(match(game({ hcp: { ann: 10, bob: 10 } })).cards[0].allowance, 'Нет');
  assert.equal(match(game({ hcp: { ann: 18, bob: 12 } })).cards[0].allowance, 'Анар +6 цох.');
  assert.equal(match(game({ holes: 'front9', hcp: { ann: 18, bob: 12 } })).cards[0].allowance, 'Анар +3 цох.',
    'on nine holes, the strokes that fall on them');
  // A handicap that is not a number is none: V2 takes no other.
  assert.equal(match(game({ hcp: { ann: '10' as unknown as number, bob: 12 } })).cards[0].allowance, 'Гросс');
});

test('a hole the match waits on, and setting it by hand', () => {
  setLang('mn');
  const scores = { ann: card({ 1: 5, 2: 4, 3: 5, 5: 5 }), bob: card({ 1: 6, 2: 5, 3: 4, 5: 5 }) };
  const g = game({ hcp: { ann: 10, bob: 14 }, scores });
  const c = match(g).cards[0];
  assert.deepEqual(c.cells.slice(0, 5).map(x => [x.mark, x.gap]), [['a', false], ['h', false], ['b', false], [null, true], [null, false]],
    'the 5th has strokes but waits behind the 4th');
  assert.equal(c.gapHint, '4-р нүх дутуу — дүнг гараар тавина уу');
  assert.equal(match(g, stranger).cards[0].gapHint, null, 'only to whoever may set it');
  assert.equal(match(g, stranger).cards[0].editable, false);
  assert.equal(match(game({ ...g, holes: 'back9' })).cards[0].gapHint, '13-р нүх дутуу — дүнг гараар тавина уу',
    'the hole by the number it has on the course');
  assert.deepEqual(match(game({ ...g, holes: 'back9' })).cards[0].cells.map(c => c.label), [10, 11, 12, 13, 14, 15, 16, 17, 18]);

  // Анар's 4th set by hand: the walk goes on, and the 5th is halved.
  const set = game({ ...g, holeOverrides: { 'ann+bob': { 4: 'ann' } } });
  const s = match(set).cards[0];
  assert.deepEqual(s.cells.slice(0, 6).map(x => [x.mark, x.hand]), [['a', false], ['h', false], ['b', false], ['a', true], ['h', false], [null, false]]);
  assert.deepEqual([s.status, s.sub, s.gapHint], ['Анар 1 UP', 'Thru 5', null]);
  assert.equal(handSetOn(s, 4), 'a');
  assert.equal(handSetOn(s, 5), 'auto', 'the strokes decide it');
  assert.equal(handSetOn(s, 30), 'auto');
  const halved = match(game({ ...g, holeOverrides: { 'ann+bob': { 4: 'h' } } })).cards[0];
  assert.equal(handSetOn(halved, 4), 'h');
  // A hand-set hole wins over the strokes, as in V1.
  const over = match(game({ ...g, holeOverrides: { 'ann+bob': { 1: 'bob' } } })).cards[0];
  assert.deepEqual([over.cells[0].mark, over.cells[0].hand], ['b', true]);
  // A value naming neither side is nothing.
  const junk = match(game({ ...g, holeOverrides: { 'ann+bob': { 4: 'cat' } } })).cards[0];
  assert.deepEqual([junk.cells[3].mark, junk.cells[3].hand, junk.cells[3].gap], [null, false, true]);
});

test('what setting a hole by hand writes', () => {
  setLang('mn');
  const g = game({ scores: { ann: card({ 1: 4 }), bob: card({ 1: 5 }) } });
  assert.deepEqual(handSetWrite(g, ann, 1, 'ann+bob', 4, 'a'), { value: 'ann', prev: null });
  assert.deepEqual(handSetWrite(g, ann, 1, 'ann+bob', 4, 'b'), { value: 'bob', prev: null });
  assert.deepEqual(handSetWrite(g, ann, 1, 'ann+bob', 4, 'h'), { value: 'h', prev: null });
  assert.equal(handSetWrite(g, ann, 1, 'ann+bob', 4, 'auto'), null, 'already the strokes\' own: nothing to write');
  const set = game({ ...g, holeOverrides: { 'ann+bob': { 4: 'ann' } } });
  assert.equal(handSetWrite(set, ann, 1, 'ann+bob', 4, 'a'), null, 'the same again changes nothing');
  assert.deepEqual(handSetWrite(set, ann, 1, 'ann+bob', 4, 'auto'), { value: null, prev: 'ann' });
  assert.deepEqual(handSetWrite(set, ann, 1, 'ann+bob', 4, 'b'), { value: 'bob', prev: 'ann' });
  // An empty value held there is nothing: going back to the strokes writes nothing.
  const empty = game({ ...g, holeOverrides: { 'ann+bob': { 4: '' } } });
  assert.equal(handSetWrite(empty, ann, 1, 'ann+bob', 4, 'auto'), null);
  assert.deepEqual(handSetWrite(empty, ann, 1, 'ann+bob', 4, 'a'), { value: 'ann', prev: null });
  // Who may: whoever may mark both — a player of the flight, its organiser, an official; nobody else.
  assert.deepEqual(handSetWrite(g, { id: 'bob' }, 1, 'ann+bob', 2, 'a'), { value: 'ann', prev: null });
  assert.deepEqual(handSetWrite(g, { id: 'org' }, 1, 'ann+bob', 2, 'a'), { value: 'ann', prev: null });
  assert.deepEqual(handSetWrite(g, { id: 'zed', role: 'marshal' }, 1, 'ann+bob', 2, 'a'), { value: 'ann', prev: null });
  assert.equal(handSetWrite(g, stranger, 1, 'ann+bob', 2, 'a'), null);
  assert.equal(handSetWrite(g, null, 1, 'ann+bob', 2, 'a'), null);
  // No such match, no such hole, no such flight.
  assert.equal(handSetWrite(g, ann, 1, 'ann+cat', 2, 'a'), null);
  for (const hole of [0, 19, 2.5, NaN]) assert.equal(handSetWrite(g, ann, 1, 'ann+bob', hole, 'a'), null, String(hole));
  assert.equal(handSetWrite(game({ ...g, holes: 'front9' }), ann, 1, 'ann+bob', 10, 'a'), null);
  assert.equal(handSetWrite(g, ann, 2, 'ann+bob', 2, 'a'), null);
  // Formats with no match.
  for (const format of ['stroke', 'skins', 'stableford', 'scramble', 'foursome']) {
    assert.equal(handSetWrite(game({ ...g, format }), ann, 1, 'ann+bob', 2, 'a'), null, format);
  }
});

test('a flight of four is two matches, split three ways in turn', () => {
  setLang('mn');
  const g = game({ groups: [[P('ann'), P('bob'), P('cat'), P('dan')]] });
  const p = match(g);
  assert.deepEqual(p.cards.map(c => [c.key, c.a, c.b]), [['ann+bob', 'Анар', 'Бат'], ['cat+dan', 'Сараа', 'Дорж']]);
  assert.equal(p.pairing, 'Хосолол: Анар–Бат · Сараа–Дорж');
  assert.equal(p.canSwap, true);
  assert.deepEqual(swapWrite(g, ann, 1), ['ann', 'cat', 'bob', 'dan']);
  const second = game({ ...g, pairing: { 0: ['ann', 'cat', 'bob', 'dan'] } });
  assert.deepEqual(match(second).cards.map(c => c.key), ['ann+cat', 'bob+dan']);
  assert.deepEqual(swapWrite(second, ann, 1), ['ann', 'dan', 'bob', 'cat']);
  // Stored as the database may give a list back: an object of its places.
  const third = game({ ...g, pairing: { 0: { 0: 'ann', 1: 'dan', 2: 'bob', 3: 'cat' } } });
  assert.deepEqual(match(third).cards.map(c => c.key), ['ann+dan', 'bob+cat']);
  assert.deepEqual(swapWrite(third, ann, 1), ['ann', 'bob', 'cat', 'dan'], 'and round again');
  // A stored order that no longer names the flight is the join order.
  const stale = game({ ...g, pairing: { 0: ['ann', 'cat', 'bob', 'zed'] } });
  assert.deepEqual(match(stale).cards.map(c => c.key), ['ann+bob', 'cat+dan']);
  // Whoever may mark nobody in it cannot.
  assert.equal(match(g, stranger).canSwap, false);
  assert.equal(swapWrite(g, stranger, 1), null);
  assert.deepEqual(swapWrite(g, { id: 'org' }, 1), ['ann', 'cat', 'bob', 'dan']);
  // Another flight's pairing is under its own number.
  const two = game({ groups: [[P('x1'), P('x2')], [P('ann'), P('bob'), P('cat'), P('dan')]], pairing: { 1: ['ann', 'cat', 'bob', 'dan'] } });
  assert.deepEqual((panel(two, ann, 2) as MatchPanel).cards.map(c => c.key), ['ann+cat', 'bob+dan']);
  assert.deepEqual(swapWrite(two, ann, 2), ['ann', 'dan', 'bob', 'cat']);
  for (const format of ['skins', 'stableford', 'stroke']) assert.equal(swapWrite(game({ ...g, format }), ann, 1), null, format);
  // A one-ball team is a pair too: the swap splits the flight into other teams, each with its own ball.
  assert.deepEqual(swapWrite(game({ ...g, format: 'scramble' }), ann, 1), ['ann', 'cat', 'bob', 'dan']);
});

test('an odd player out has no match, and a flight of three splits one way only', () => {
  setLang('mn');
  const g = game({ groups: [[P('ann'), P('bob'), P('cat')]] });
  const p = match(g);
  assert.deepEqual(p.cards.map(c => c.key), ['ann+bob']);
  assert.deepEqual(p.odd, ['Сараа · матчгүй (зөвхөн цохилт)']);
  assert.deepEqual([p.pairing, p.canSwap], [null, false]);
  assert.equal(swapWrite(g, ann, 1), null);
  const alone = match(game({ groups: [[P('ann')]] }));
  assert.deepEqual([alone.cards, alone.odd], [[], ['Анар · матчгүй (зөвхөн цохилт)']]);
});

test('Four-Ball: two teams of two, each hole the better net ball', () => {
  setLang('mn');
  // Off the lowest of the four (Сараа, 6): Анар 4, Бат 8, Дорж 14.
  const g = game({
    format: 'fourball',
    groups: [[P('ann'), P('bob'), P('cat'), P('dan')]],
    hcp: { ann: 10, bob: 14, cat: 6, dan: 20 },
    // 1st (SI 5): Анар 5 − 0, Бат 6 − 1: 5; Сараа 5 − 0, Дорж 6 − 1: 5. Halved.
    // 2nd (SI 3): Бат alone, 5 − 1 = 4; Сараа 4 − 0, Дорж 6 − 1: 4. Halved.
    // 3rd (SI 9): Анар 4 − 0 = 4; Сараа 5 − 0, Дорж 6 − 1: 5. Won.
    scores: { ann: card({ 1: 5, 3: 4 }), bob: card({ 1: 6, 2: 5 }), cat: card({ 1: 5, 2: 4, 3: 5 }), dan: card({ 1: 6, 2: 6, 3: 6 }) },
  });
  const p = match(g);
  assert.equal(p.title, 'Багууд');
  assert.equal(p.cards.length, 1);
  const c = p.cards[0];
  assert.deepEqual([c.key, c.a, c.b], ['ann+bob+cat+dan', 'Анар + Бат', 'Сараа + Дорж']);
  assert.equal(c.allowance, 'Нет · HCP 6');
  assert.deepEqual(c.cells.slice(0, 4).map(x => x.mark), ['h', 'h', 'a', null]);
  assert.deepEqual([c.status, c.sub], ['Анар + Бат 1 UP', 'Thru 3']);
  assert.equal(p.pairing, 'Багууд: Анар + Бат–Сараа + Дорж');
  assert.equal(p.none, null);
  // A hole set by hand names the team.
  assert.deepEqual(handSetWrite(g, ann, 1, c.key, 4, 'b'), { value: 'cat+dan', prev: null });
  assert.equal(match(game({ ...g, holeOverrides: { [c.key]: { 4: 'cat+dan' } } })).cards[0].cells[3].mark, 'b');
  // The swap makes other teams.
  assert.deepEqual(swapWrite(g, ann, 1), ['ann', 'cat', 'bob', 'dan']);
  // Gross when one of the four has none.
  assert.equal(match(game({ ...g, hcp: { ann: 10, bob: 14, cat: 6 } })).cards[0].allowance, 'Гросс');
});

test('Four-Ball with fewer than four: a team with nobody to play, and why', () => {
  setLang('mn');
  const three = match(game({ format: 'fourball', groups: [[P('ann'), P('bob'), P('cat')]] }));
  assert.deepEqual(three.cards, []);
  assert.deepEqual(three.odd, ['Анар + Бат · өрсөлдөгчгүй (зөвхөн бөмбөг)', 'Сараа · матчгүй (зөвхөн цохилт)']);
  assert.equal(three.none, '2 v 2 тоглоход флайтад 4 тоглогч хэрэгтэй.');
  assert.equal(three.pairing, null);
  assert.equal(three.edge, null);
});

test('Skins: the lowest alone takes the hole, a tie carries it on', () => {
  setLang('mn');
  const g = game({
    format: 'skins',
    groups: [[P('ann'), P('bob'), P('cat')]],
    hcp: { ann: 10, bob: 12 },
    scores: {
      ann: card({ 1: 4, 2: 4, 3: 4, 4: 3, 5: 4 }),
      bob: card({ 1: 5, 2: 4, 3: 3, 4: 3, 5: 4 }),
      cat: card({ 1: 5, 2: 4, 3: 4, 4: 4 }),
    },
  });
  const p = panel(g) as SkinsPanel & { edge: string | null };
  assert.equal(p.kind, 'skins');
  assert.equal(p.title, 'Skins');
  assert.equal(p.note, 'Гросс', 'Сараа has no handicap: all play gross');
  assert.deepEqual(p.standing, [{ name: 'Бат', value: '2' }, { name: 'Анар', value: '1' }, { name: 'Сараа', value: '0' }]);
  assert.equal(p.carry, 'Дамжсан 1');
  assert.deepEqual(p.cells.slice(0, 6).map(c => [c.mark, c.pot, c.won]),
    [['А', 1, true], ['↷', 1, false], ['Б', 2, true], ['↷', 1, false], ['·', null, false], ['·', null, false]],
    'the 5th waits for Сараа: a skin is not decided with a player missing');
  assert.equal(p.edge, 'Бат 2 · Анар 1 · Сараа 0');
  const net = panel(game({ ...g, hcp: { ann: 10, bob: 12, cat: 15 } })) as SkinsPanel;
  assert.equal(net.note, 'Нет · HCP 10');
  // Level on skins keeps the flight's order.
  const none = panel(game({ ...g, scores: {} })) as SkinsPanel & { edge: string | null };
  assert.deepEqual(none.standing.map(x => x.name), ['Анар', 'Бат', 'Сараа']);
  assert.deepEqual([none.carry, none.edge], [null, null]);
  assert.equal(panel(game({ ...g, groups: [[P('ann')]] })), null, 'one player has nobody to play for a skin');
  assert.equal(panel(game({ ...g, holes: 'back9' })) && (panel(game({ ...g, holes: 'back9' })) as SkinsPanel).cells[0].label, 10);
});

test('Stableford: points against par, off each player\'s own handicap', () => {
  setLang('mn');
  const g = game({
    format: 'stableford',
    hcp: { ann: 0 },
    // 1st, par 5: Анар 4 (birdie, 3), Бат 5 (par, 2). 2nd, par 4: Анар 6 (0), Бат 5 (1).
    scores: { ann: card({ 1: 4, 2: 6 }), bob: card({ 1: 5, 2: 5 }) },
  });
  const p = panel(g) as StablefordPanel & { edge: string | null };
  assert.equal(p.kind, 'stableford');
  assert.equal(p.title, 'Stableford');
  assert.deepEqual([p.noCard, p.note, p.thru], [null, 'Нет', 'Thru 2']);
  assert.deepEqual(p.standing, [{ name: 'Анар', value: '3', given: null }, { name: 'Бат', value: '3', given: null }]);
  assert.deepEqual(p.cells.slice(0, 3).map(c => [c.label, c.points, c.paid, c.given]), [[1, 3, true, false], [2, 0, false, false], [3, null, false, false]]);
  assert.equal(p.foot, 'Анар · Оноо · Пар 2 · birdie 3 · bogey 1 · double bogey ба доош 0');
  assert.equal(p.edge, '1 Анар 3 · 1 Бат 3', 'level on points, level in place');
  // A full handicap, a stroke a hole on 18: the 1st is a net eagle (4), the 2nd a net bogey (1).
  const full = panel(game({ ...g, hcp: { ann: 18, bob: 0 } })) as StablefordPanel & { edge: string | null };
  assert.deepEqual(full.standing, [{ name: 'Анар', value: '5', given: '+18' }, { name: 'Бат', value: '3', given: null }]);
  assert.ok(full.cells.every(c => c.given));
  assert.deepEqual([full.cells[1].points, full.cells[1].paid], [1, false], 'a point is less than par\'s two');
  assert.equal(full.edge, '1 Анар 5 · 2 Бат 3');
  const gross = panel(game({ ...g, hcp: {} })) as StablefordPanel;
  assert.equal(gross.note, 'Гросс');
  // A handicap that is not a number is none, here too: the rule would read «18» as 18.
  const typed = panel(game({ ...g, hcp: { ann: '18' as unknown as number } })) as StablefordPanel;
  assert.deepEqual([typed.note, typed.standing[0].given], ['Гросс', null]);
  const none = panel(game({ ...g, scores: {} })) as StablefordPanel & { edge: string | null };
  assert.equal(none.edge, null);
  assert.equal(none.thru, 'Thru 0');
});

test('Stableford on a course with no card has no points to give', () => {
  setLang('mn');
  const p = panel(game({ format: 'stableford', location: 'Somewhere Else', scores: { ann: card({ 1: 4 }) } })) as StablefordPanel & { edge: string | null };
  assert.equal(p.noCard, 'Энэ талбайн нүх бүрийн PAR бүртгэлгүй тул Stableford оноо бодогдохгүй.');
  assert.deepEqual([p.standing, p.cells, p.foot, p.edge], [[], [], '', null]);
});

test('in English, V1\'s own words', () => {
  setLang('en');
  try {
    const g = game({ hcp: { ann: 10, bob: 14 }, scores: { ann: card({ 1: 5, 3: 4 }), bob: card({ 1: 6, 3: 5 }) } });
    const c = match(g).cards[0];
    assert.deepEqual([c.allowance, c.sub, c.gapHint], ['Бат +4 str.', 'Thru 1', 'Hole 2 is missing — set its result by hand']);
    assert.equal(c.legend, 'A = Анар · B = Бат · – = Halved');
    assert.equal(match(game({ groups: [[P('ann'), P('bob'), P('cat')]] })).odd[0], 'Сараа · no match (strokes only)');
  } finally { setLang('mn'); }
});

test('a pair whose key the database cannot keep is not written', () => {
  setLang('mn');
  for (const odd of ['a.b', 'a/b', 'a#b', 'a$b', 'a[b', 'a]b', 'a\nb']) {
    const g = game({ groups: [[P(odd), P('bob')]] });
    const key = match(g).cards[0].key;
    assert.equal(handSetWrite(g, { id: 'org' }, 1, key, 2, 'a'), null, JSON.stringify(odd));
  }
  assert.equal(handSetWrite(game(), ann, 1, '', 2, 'a'), null);
  assert.equal(handSetWrite(game(), ann, 1, 'constructor', 2, 'a'), null);
});

test('a player whose id cannot be a key has no card to read', () => {
  setLang('mn');
  for (const id of [5, true, {}, ['ann'], '', 'constructor']) {
    const g = game({ groups: [[P('ann'), P('bob'), { id } as unknown as { id: string }]] });
    const p = match(g);
    assert.deepEqual([p.cards.map(c => c.key), p.odd], [['ann+bob'], []], JSON.stringify(id));
  }
  const four = game({ groups: [[P('ann'), P('bob'), P('cat'), { id: 7 } as unknown as { id: string }]] });
  assert.equal(swapWrite(four, ann, 1), null, 'three that can be read split one way');
});

test('scramble and foursome: the teams\' match, each team\'s ball under its names, by its average handicap', () => {
  setLang('mn');
  for (const format of ['scramble', 'foursome']) {
    const g = game({
      format, groups: [[P('ann'), P('bob'), P('cat'), P('dan')]], hcp: { ann: 10, bob: 13, cat: 20, dan: 24 },
      teamScores: { 'ann+bob': card({ 1: 5, 2: 4, 3: 4 }), 'cat+dan': card({ 1: 5, 2: 4 }) },
      // The players' own cards are not what a one-ball match reads.
      scores: { ann: card({ 1: 1, 2: 1, 3: 1 }), cat: card({ 1: 9, 2: 9 }) },
    });
    const p = match(g);
    assert.equal(p.title, 'Багууд', format);
    const [c] = p.cards;
    assert.deepEqual([c.key, c.a, c.b, c.status, c.sub], ['ann+bob+cat+dan', 'Анар + Бат', 'Сараа + Дорж', 'Сараа + Дорж 2 UP', 'Thru 2'], format);
    // Averages 11.5 and 22: the second team receives the rounded difference, 11.
    assert.equal(c.allowance, 'Сараа + Дорж +11 цох.', format);
    assert.deepEqual(c.lines, { a: 'Нийт 13 (E)', b: 'Нийт 9 (E) · Нет −11' }, format);
    assert.equal(p.edge, 'Сараа + Дорж 2 UP', format);
    assert.deepEqual(oneBallTeams(g, 1), {
      teams: [{ id: 'ann+bob', players: [P('ann'), P('bob')] }, { id: 'cat+dan', players: [P('cat'), P('dan')] }],
      given: { 'ann+bob': 0, 'cat+dan': 11 },
    }, format);
  }
  // A team with one handicap missing: the match is gross, and nobody receives anything.
  const gross = game({ format: 'scramble', groups: [[P('ann'), P('bob'), P('cat'), P('dan')]], hcp: { ann: 10, cat: 20, dan: 24 }, teamScores: { 'cat+dan': card({ 1: 5 }) } });
  assert.deepEqual([match(gross).cards[0].allowance, match(gross).cards[0].lines], ['Гросс', { a: '—', b: 'Нийт 5 (E)' }]);
  assert.deepEqual(oneBallTeams(gross, 1).given, { 'ann+bob': 0, 'cat+dan': 0 });
  // Only the formats of one ball a team have teams whose ball is kept.
  for (const format of ['match', 'fourball', 'stroke']) assert.deepEqual(oneBallTeams(game({ format, groups: [[P('ann'), P('bob'), P('cat'), P('dan')]] }), 1), { teams: [], given: {} }, format);
  // Other formats show no team ball: their strokes are on the players' rows.
  for (const format of ['match', 'fourball']) assert.equal(match(game({ format, groups: [[P('ann'), P('bob'), P('cat'), P('dan')]] })).cards[0].lines, null, format);
});
