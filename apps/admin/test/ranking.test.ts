import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeRankingUpload } from '@ubgolf/core/ranking';
import { LAST_MOMENT } from '../src/model/course-map.ts';
import { ifSeen, sameValue } from '../src/model/news.ts';
import { entriesOf, type FileEntry } from '../src/model/ranking-file.ts';
import {
  MOST_NAME, MOST_PLACE, MOST_POINTS_KEPT, MOST_RANKED, MOST_READ,
  currentOf, namedTwice, rankingOf, recordOf, uploadErrors, uploadOf, type RankingRecord,
} from '../src/model/ranking.ts';

const AT = 1765800000000;
const DAY = 86400000;
const entry = (rank: number, name: string, points: string | number = '', prevRank?: number) => (prevRank === undefined ? { rank, name, points } : { rank, name, points, prevRank });
const file = (...rows: [number, string, string?][]): FileEntry[] => rows.map(([rank, name, points = '']) => ({ rank, name, points }));
/** What the database hands back of a value it was given: nothing that holds no value, and a list as a list. */
const stored = (v: unknown) => JSON.parse(JSON.stringify(v)) as unknown;
/** Does a value hold, anywhere in it, something the database does not keep. */
function holdsNothing(v: unknown): boolean {
  if (v === null || v === undefined || (typeof v === 'number' && !Number.isFinite(v))) return true;
  if (typeof v !== 'object') return false;
  const children = Object.values(v as object);
  return children.length === 0 || children.some(holdsNothing);
}
/** A chance that comes out the same each run. */
function chances(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const RANKING = {
  updatedAt: AT,
  entries: [entry(1, 'Бат', '250', 2), entry(2, 'Болд', '65.66666667', 1), entry(3, 'Сүх', 'DQ', 3), entry(4, 'Ган', '')],
  previous: { updatedAt: AT - 7 * DAY, entries: [entry(1, 'Болд', '240'), entry(2, 'Бат', '230'), entry(3, 'Сүх', '9')] },
};

// ---- The list ----

test('ranking/ as the page lists it: the rows as the app lists them, how they moved, and what against', () => {
  assert.deepEqual(rankingOf(RANKING), {
    updatedAt: AT,
    rows: [
      { place: 1, name: 'Бат', points: '250.0', move: { dir: 'up', by: 1 } },
      { place: 2, name: 'Болд', points: '65.7', move: { dir: 'down', by: 1 } },
      { place: 3, name: 'Сүх', points: 'DQ', move: { dir: 'same', by: 0 } },
      { place: 4, name: 'Ган', points: '', move: { dir: 'new', by: 0 } },
    ],
    more: false,
    moves: { up: 1, down: 1, same: 1, fresh: 1 },
    against: AT - 7 * DAY,
  });
  // A row that moved by several places is one row that moved.
  const far = rankingOf({ updatedAt: AT, entries: [entry(1, 'Бат', '', 4), entry(2, 'Болд', '', 2), entry(5, 'Сүх', '', 1)] });
  assert.deepEqual(far.rows.map(r => r.move), [{ dir: 'up', by: 3 }, { dir: 'same', by: 0 }, { dir: 'down', by: 4 }]);
  assert.deepEqual(far.moves, { up: 1, down: 1, same: 1, fresh: 0 });
});

test('nothing stored, or nothing that is a ranking: no rows', () => {
  for (const raw of [null, undefined, '', 'ranking', 7, [], {}, { entries: null }, { entries: 'x' }, { entries: {} }, { entries: [] }, { entries: [null, 7, 'Бат', []] }, { updatedAt: 'yesterday', entries: [{ rank: 1 }] }]) {
    assert.deepEqual(rankingOf(raw), { updatedAt: null, rows: [], more: false, moves: { up: 0, down: 0, same: 0, fresh: 0 }, against: null }, JSON.stringify(raw));
  }
});

test('what the moves are told against: the ranking before and when it was uploaded, as far as the record says', () => {
  const against = (raw: unknown) => rankingOf(raw).against;
  assert.equal(against(RANKING), AT - 7 * DAY);
  assert.equal(against({ ...RANKING, previous: { entries: RANKING.previous.entries } }), 'undated', 'a ranking before that does not say of when');
  assert.equal(against({ ...RANKING, previous: { updatedAt: 'x', entries: RANKING.previous.entries } }), 'undated');
  assert.equal(against({ ...RANKING, previous: undefined }), 'undated', 'rows that hold their places before, saved before the ranking before was kept');
  assert.equal(against({ ...RANKING, previous: { updatedAt: AT, entries: [] } }), 'undated', 'a ranking before with no row is none');
  assert.equal(against({ ...RANKING, previous: { updatedAt: AT, entries: [{ rank: 1 }, { name: 'Бат' }, null] } }), 'undated', 'nor one whose rows have no name or no place');
  const first = { updatedAt: AT, entries: [entry(1, 'Бат'), entry(2, 'Болд')] };
  assert.equal(against(first), null);
  assert.deepEqual(rankingOf(first).rows.map(r => r.move), [null, null], 'in a first ranking nobody is new');
  // A ranking before of other players altogether: there is one, and nobody here moved against it.
  const other = { ...first, previous: { updatedAt: AT - DAY, entries: [entry(1, 'Сүх')] } };
  assert.equal(against(other), AT - DAY);
  assert.deepEqual(rankingOf(other).moves, { up: 0, down: 0, same: 0, fresh: 0 });
  // A row is new against a ranking before wherever some row holds the place it had, also a row that has no place now:
  // what is said of the ranking goes with what is said of its rows.
  const lone = { updatedAt: AT, entries: [{ rank: 'x', name: 'Бат', prevRank: 3 }, entry(1, 'Болд')] };
  assert.deepEqual(rankingOf(lone).rows.map(r => r.move), [null, { dir: 'new', by: 0 }]);
  assert.equal(against(lone), 'undated');
  assert.deepEqual(rankingOf(lone).moves, { up: 0, down: 0, same: 0, fresh: 1 });
  // Nothing told of any row, and no ranking before kept: none, whatever a row with no place holds.
  assert.equal(against({ updatedAt: AT, entries: [{ rank: 'x', name: 'Бат', prevRank: 3 }, { rank: 1, name: 'Болд', prevRank: 'y' }] }), null);
  // The moment as a number or written out in figures, within what the console can word.
  assert.equal(rankingOf({ updatedAt: String(AT), entries: [] }).updatedAt, AT);
  assert.equal(rankingOf({ updatedAt: LAST_MOMENT, entries: [] }).updatedAt, LAST_MOMENT);
  assert.equal(currentOf({ updatedAt: LAST_MOMENT, previous: { updatedAt: LAST_MOMENT, entries: [entry(1, 'Бат')] } }).previous?.updatedAt, LAST_MOMENT);
  for (const odd of [0, -5, Infinity, NaN, LAST_MOMENT + 1, 8.64e15, '2026-12-15', true, [AT], {}]) assert.equal(rankingOf({ updatedAt: odd, entries: [] }).updatedAt, null, String(odd));
});

test('a thousand rows are listed, and the page is told where the record holds more', () => {
  const rows = (n: number) => ({ updatedAt: AT, entries: Array.from({ length: n }, (_, i) => entry(i + 1, `Тоглогч ${i + 1}`, String(n - i))) });
  assert.deepEqual([rankingOf(rows(MOST_RANKED)).rows.length, rankingOf(rows(MOST_RANKED)).more], [MOST_RANKED, false]);
  assert.deepEqual([rankingOf(rows(MOST_RANKED + 1)).rows.length, rankingOf(rows(MOST_RANKED + 1)).more], [MOST_RANKED, true]);
  // A place with no row in it is no row more.
  const gaps = rows(MOST_RANKED) as { entries: unknown[] };
  gaps.entries.push(null, { rank: 7 }, { name: '  ' }, 'x');
  assert.equal(rankingOf(gaps).more, false);
  // The list is read no further than its first 4,000 places, as a list or as numbered places.
  assert.equal(MOST_READ, 4000);
  assert.equal(currentOf(rows(MOST_READ)).entries.length, MOST_READ);
  const long = rows(MOST_READ + 1);
  assert.equal(currentOf(long).entries.length, MOST_READ);
  assert.equal(currentOf(long).entries.at(-1)?.name, `Тоглогч ${MOST_READ}`);
  assert.equal(rankingOf(long).more, true);
  const numbered = (n: number) => ({ entries: Object.fromEntries(rows(n).entries.map((e, i) => [i * 2, e])) });
  assert.equal(currentOf(numbered(MOST_READ)).entries.length, MOST_READ);
  assert.equal(currentOf(numbered(MOST_READ + 1)).entries.length, MOST_READ);
  assert.equal(currentOf(numbered(MOST_READ + 1)).entries.at(-1)?.name, `Тоглогч ${MOST_READ}`);
});

test('a list that comes back as numbered places is read in the order of the numbers', () => {
  // A place's number is a whole number as it is written, of six figures at most: nothing else is a place of the list.
  const raw = {
    updatedAt: AT,
    entries: {
      10: entry(3, 'Сүх'), 0: entry(1, 'Бат'), 7: entry(2, 'Болд'), 999999: entry(4, 'Тод'),
      x: entry(9, 'Ган'), '01': entry(8, 'Од'), '007': entry(8, 'Хулан'), '-1': entry(7, 'Цэнд'), 1.5: entry(6, 'Мөнх'), 1000000: entry(5, 'Ану'),
    },
  };
  assert.deepEqual(rankingOf(raw).rows.map(r => r.name), ['Бат', 'Болд', 'Сүх', 'Тод']);
  assert.deepEqual(currentOf(raw).entries.map(e => e.name), ['Бат', 'Болд', 'Сүх', 'Тод']);
});

test('only what a record holds of its own is read: not what it inherits, as a place with a child at `__proto__` comes over', () => {
  const inherits = (proto: object, mine: object = {}) => Object.assign(Object.create(proto), mine);
  assert.deepEqual(rankingOf(inherits(RANKING)).rows, []);
  assert.deepEqual(currentOf(inherits(RANKING)), { updatedAt: null, entries: [], previous: null });
  // A row that inherits a name has none of its own.
  const rows = { updatedAt: AT, entries: [inherits({ name: 'Сүх', rank: 9, points: '1', prevRank: 1 }, { rank: 1 }), inherits({ rank: 7, points: '5', prevRank: 3 }, { name: 'Бат' }), entry(2, 'Болд')] };
  assert.deepEqual(rankingOf(rows).rows, [{ place: null, name: 'Бат', points: '', move: null }, { place: 2, name: 'Болд', points: '', move: null }]);
  assert.deepEqual(currentOf(rows).entries, [entry(2, 'Болд')]);
  // A list whose prototype is a list has no places of its own.
  assert.deepEqual(rankingOf({ entries: inherits({ 0: entry(1, 'Бат') }) }).rows, []);
});

// ---- What an upload reads of what is stored ----

test('the stored ranking as an upload reads it: the rows that have a name and a place, and the ranking before', () => {
  assert.deepEqual(currentOf(RANKING), RANKING);
  assert.deepEqual(currentOf({ entries: [entry(1, 'Бат')] }), { updatedAt: null, entries: [entry(1, 'Бат')], previous: null });
  for (const raw of [null, undefined, 'x', 7, [], {}, { entries: 'x', previous: 'y' }]) assert.deepEqual(currentOf(raw), { updatedAt: null, entries: [], previous: null }, JSON.stringify(raw));
});

test('a stored row with no name or no place is no row of the ranking an upload is folded into', () => {
  const raw = {
    updatedAt: AT,
    entries: [
      null, 'Бат', 7, [], {}, { rank: 1 }, { name: 'Бат' }, { rank: 0, name: 'a' }, { rank: MOST_PLACE + 1, name: 'b' }, { rank: 1.5, name: 'c' }, { rank: 'T2', name: 'd' },
      { rank: 2, name: '   ' }, { rank: 3, name: 5 }, { rank: 4, name: ['Бат'] },
      { rank: '5', name: '  Бат \n Дорж ', points: 12.5, prevRank: '7' }, { rank: MOST_PLACE, name: 'Болд', points: null, prevRank: 0 }, { rank: 6, name: 'Сүх', points: 'x'.repeat(40), prevRank: 'x' },
      { rank: 7, name: 'Ган', points: 'x'.repeat(41) }, { rank: 8, name: 'Од', points: Infinity }, { rank: 9, name: 'Цэнд', points: { a: 1 } }, { rank: 10, name: 'ы'.repeat(MOST_NAME + 5) },
    ],
  };
  assert.deepEqual(currentOf(raw).entries, [
    { rank: 5, name: 'Бат Дорж', points: 12.5, prevRank: 7 }, { rank: MOST_PLACE, name: 'Болд', points: '' }, { rank: 6, name: 'Сүх', points: 'x'.repeat(40) },
    { rank: 7, name: 'Ган', points: '' }, { rank: 8, name: 'Од', points: '' }, { rank: 9, name: 'Цэнд', points: '' }, { rank: 10, name: 'ы'.repeat(MOST_NAME), points: '' },
  ]);
  // The ranking before is read the same way, without the places its rows held before it.
  const before = currentOf({ entries: [], previous: { updatedAt: String(AT), entries: [entry(1, 'Бат', '5', 3), { rank: 2 }, null, entry(2, 'Болд', 7)] } }).previous;
  assert.deepEqual(before, { updatedAt: AT, entries: [entry(1, 'Бат', '5'), entry(2, 'Болд', 7)] });
  assert.equal(currentOf({ previous: { updatedAt: AT, entries: [{ rank: 2 }, null] } }).previous, null, 'one with no row is none');
  assert.equal(MOST_POINTS_KEPT, 40);
});

// ---- What an upload is refused for ----

test('an upload whose every row the app shows as it is written is refused for nothing', () => {
  assert.deepEqual(uploadErrors(file([1, 'Бат', '250'], [2, 'Б.Болд', '65.66666667'], [2, 'Gan-Erdene B', 'DQ'], [MOST_PLACE, 'ы'.repeat(MOST_NAME), ''], [5, 'Од', '1,234.5'], [6, '😀 a', '-3,5'], [7, 'ӨҮ'], [8, '李娜'], [9, 'Ёё'], [10, 'Ωμέγα'])), []);
  assert.deepEqual(uploadErrors(Array.from({ length: MOST_RANKED }, (_, i) => ({ rank: i + 1, name: `Тоглогч ${i + 1}`, points: '' }))), []);
});

test('an upload is refused for: no row, too many rows, a name that is none, a place past the last, points the app would not show', () => {
  assert.deepEqual(uploadErrors([]), [{ kind: 'empty' }]);
  assert.deepEqual(uploadErrors(Array.from({ length: MOST_RANKED + 1 }, (_, i) => ({ rank: i + 1, name: `Тоглогч ${i + 1}`, points: '' }))), [{ kind: 'many', n: MOST_RANKED + 1 }]);
  assert.deepEqual(uploadErrors(file([1, '1'], [2, 'Бат'], [3, '12.'], [4, '№ 7'], [5, '—'])), [{ kind: 'name-figures', n: 4, name: '1' }]);
  const long = 'ы'.repeat(MOST_NAME + 1);
  assert.deepEqual(uploadErrors(file([1, 'Бат'], [2, long], [3, `${long}!`])), [{ kind: 'name-long', n: 2, name: long }]);
  assert.deepEqual(uploadErrors(file([1, '😀'.repeat(MOST_NAME) + 'a'])), [{ kind: 'name-long', n: 1, name: '😀'.repeat(MOST_NAME) + 'a' }], 'sixty letters are sixty, however each is written');
  assert.deepEqual(uploadErrors(file([1, 'a' + '😀'.repeat(MOST_NAME - 1)])), []);
  assert.deepEqual(uploadErrors(file([MOST_PLACE + 1, 'Бат'], [1, 'Болд'], [1e23, 'Сүх'])), [{ kind: 'place', n: 2, name: 'Бат', place: MOST_PLACE + 1 }]);
  assert.deepEqual(uploadErrors([{ rank: 0, name: 'Бат', points: '' }, { rank: 1.5, name: 'Болд', points: '' }, { rank: NaN, name: 'Сүх', points: '' }]), [{ kind: 'place', n: 3, name: 'Бат', place: 0 }]);
  assert.deepEqual(uploadErrors(file([1, 'Бат', '12 оноо хасагдсан'], [2, 'Болд', '250'], [3, 'Сүх', '99999999'.repeat(3)], [4, 'Ган', '10000000'], [5, 'Од', '9999999.5'])),
    [{ kind: 'points', n: 3, name: 'Бат', points: '12 оноо хасагдсан' }], 'a number past the largest is refused where it is too long a word to stand as one');
  // Every kind at once, each with its count and its first row.
  const all = uploadErrors([...Array.from({ length: MOST_RANKED }, (_, i) => ({ rank: i + 1, name: `Тоглогч ${i + 1}`, points: '' })), ...file([MOST_PLACE + 5, '77', 'x'.repeat(13)], [2, long])]);
  assert.deepEqual(all, [
    { kind: 'many', n: MOST_RANKED + 2 }, { kind: 'name-figures', n: 1, name: '77' }, { kind: 'name-long', n: 1, name: long },
    { kind: 'place', n: 1, name: '77', place: MOST_PLACE + 5 }, { kind: 'points', n: 1, name: '77', points: 'x'.repeat(13) },
  ]);
});

test('rows named as another row is are counted: a player is told by the name', () => {
  assert.equal(namedTwice(file([1, 'Бат'], [2, 'Болд'], [3, 'Сүх'])), 0);
  assert.equal(namedTwice(file([1, 'Б.Бат'], [2, 'Болд'], [3, 'б.бат'], [4, ' Б.Бат'], [5, 'Сүх'], [6, 'Болд'])), 5);
  assert.equal(namedTwice([]), 0);
});

// ---- An upload folded in ----

test('the first ranking: nothing before it, and nobody new', () => {
  // With no row that stands, the shared rule keeps nothing of what was there: not a ranking before it either.
  for (const raw of [null, {}, { updatedAt: AT, entries: [] }, { entries: [{ rank: 1 }, null] }, { updatedAt: AT, previous: RANKING.previous }, { entries: [{ name: 'Бат' }], previous: RANKING.previous }]) {
    const up = uploadOf(raw, file([1, 'Бат', '250'], [2, 'Болд', '']), AT + DAY);
    assert.equal(up.kind, 'first');
    assert.deepEqual(up.record, { updatedAt: AT + DAY, entries: [entry(1, 'Бат', '250'), entry(2, 'Болд', '')] });
    assert.deepEqual(up.ranking.rows.map(r => r.move), [null, null]);
    assert.equal(up.ranking.against, null);
  }
});

test('a new ranking: somebody on both lists has moved, so the ranking it replaces becomes the one before', () => {
  const up = uploadOf(RANKING, file([1, 'Болд', '260'], [2, 'Бат', '255'], [3, 'Цэнд', '9'], [4, 'Сүх', '8']), AT + DAY);
  assert.equal(up.kind, 'new');
  assert.deepEqual(up.record, {
    updatedAt: AT + DAY,
    entries: [entry(1, 'Болд', '260', 2), entry(2, 'Бат', '255', 1), entry(3, 'Цэнд', '9'), entry(4, 'Сүх', '8', 3)],
    previous: { updatedAt: AT, entries: [entry(1, 'Бат', '250'), entry(2, 'Болд', '65.66666667'), entry(3, 'Сүх', 'DQ'), entry(4, 'Ган', '')] },
  });
  assert.deepEqual(up.ranking.moves, { up: 1, down: 2, same: 0, fresh: 1 });
  assert.equal(up.ranking.against, AT);
  assert.equal(up.ranking.updatedAt, AT + DAY);
  // Points that are kept as numbers stay numbers in the ranking before.
  const numbers = uploadOf({ updatedAt: AT, entries: [entry(1, 'Бат', 250), entry(2, 'Болд', 65.5)] }, file([1, 'Болд', '260'], [2, 'Бат', '255']), AT + DAY);
  assert.deepEqual(numbers.record.previous, { updatedAt: AT, entries: [entry(1, 'Бат', 250), entry(2, 'Болд', 65.5)] });
});

test('a new ranking that names nobody the one it replaces names is told apart: no row of it has a place to be held against', () => {
  const up = uploadOf(RANKING, file([1, 'Бат Б.', '260'], [2, 'Болд Д.', '255'], [3, 'Од', '9']), AT + DAY);
  assert.equal(up.kind, 'unlike');
  // Stored as any new ranking is: the one it replaces becomes the one before.
  assert.deepEqual(up.record, {
    updatedAt: AT + DAY,
    entries: [entry(1, 'Бат Б.', '260'), entry(2, 'Болд Д.', '255'), entry(3, 'Од', '9')],
    previous: { updatedAt: AT, entries: [entry(1, 'Бат', '250'), entry(2, 'Болд', '65.66666667'), entry(3, 'Сүх', 'DQ'), entry(4, 'Ган', '')] },
  });
  assert.deepEqual(up.record, stored(mergeRankingUpload(RANKING, file([1, 'Бат Б.', '260'], [2, 'Болд Д.', '255'], [3, 'Од', '9']), AT + DAY)), 'as V1 stores it');
  assert.deepEqual(up.ranking.rows.map(r => r.move), [null, null, null], 'the app says nothing of a row where no row holds a place it had');
  assert.deepEqual(up.ranking.moves, { up: 0, down: 0, same: 0, fresh: 0 });
  assert.equal(up.ranking.against, AT);
  // One name of the ranking that stands is enough for a new ranking, however it is written out.
  assert.equal(uploadOf(RANKING, file([1, 'Бат Б.'], [2, ' сҮх '], [3, 'Од']), AT + DAY).kind, 'new');
  assert.equal(uploadOf(RANKING, file([3, 'сүх'], [7, 'Од']), AT + DAY).kind, 'correction');
  // Nothing sound stored: a first ranking, whatever the file names.
  assert.equal(uploadOf({ entries: [{ rank: 1 }] }, file([1, 'Од']), AT).kind, 'first');
});

test('a correction: nobody on both lists has moved, so the ranking before stays, and so do the arrows', () => {
  const up = uploadOf(RANKING, file([1, 'бат ', '251'], [2, 'Болд', '65.7'], [3, 'Сүх', ''], [5, 'Од', '1']), AT + DAY);
  assert.equal(up.kind, 'correction');
  assert.deepEqual(up.record, {
    updatedAt: AT + DAY,
    entries: [entry(1, 'бат ', '251', 2), entry(2, 'Болд', '65.7', 1), entry(3, 'Сүх', '', 3), entry(5, 'Од', '1')],
    previous: RANKING.previous,
  });
  assert.equal(up.ranking.against, AT - 7 * DAY);
  // Saved before the ranking before was kept: the places each row carries are kept.
  const old = uploadOf({ updatedAt: AT, entries: RANKING.entries }, file([1, 'Бат'], [2, 'Болд']), AT + DAY);
  assert.equal(old.kind, 'correction');
  assert.deepEqual(old.record, { updatedAt: AT + DAY, entries: [entry(1, 'Бат', '', 2), entry(2, 'Болд', '', 1)] });
  assert.equal(old.ranking.against, 'undated');
});

test('what is stored is what the database hands back: nothing in it holds no value', () => {
  const undated = { entries: RANKING.entries };
  for (const [raw, rows] of [
    [null, file([1, 'Бат'])], [RANKING, file([1, 'Болд'], [2, 'Бат'])], [RANKING, file([1, 'Бат'], [2, 'Болд'])], [undated, file([2, 'Бат'], [1, 'Болд'])],
    [{ ...RANKING, previous: { entries: RANKING.previous.entries } }, file([1, 'Бат'])], [{ entries: [entry(1, 'Бат', null as never)] }, file([2, 'Бат'])],
  ] as [unknown, FileEntry[]][]) {
    const { record } = uploadOf(raw, rows, AT + DAY);
    assert.equal(holdsNothing(record), false, JSON.stringify(record));
    assert.deepEqual(stored(record), record);
    assert.ok(sameValue(stored(record), record));
  }
  // A new ranking over one that does not say when it was uploaded: the ranking before is kept without a moment.
  assert.deepEqual(uploadOf(undated, file([2, 'Бат'], [1, 'Болд']), AT).record.previous, { entries: RANKING.entries.map(e => entry(e.rank, e.name, e.points)) });
});

test('what the shared rule hands over is stored as V1’s fields and no other, with nothing that holds no value', () => {
  const rows = [{ rank: 1, name: 'Болд', points: 5, prevRank: 4, club: 'UB' }, { rank: 2, name: 'Бат', points: '' }];
  const merged = {
    updatedAt: AT,
    entries: [{ rank: 1, name: 'Бат', points: '250', prevRank: 2, club: 'UB' }, { rank: 2, name: 'Болд', points: '', prevRank: null }, { rank: 3, name: 'Сүх', points: 7, prevRank: undefined }],
    previous: { updatedAt: null, entries: rows },
  };
  const before = [entry(1, 'Болд', 5), entry(2, 'Бат', '')];
  assert.deepEqual(recordOf(merged), { updatedAt: AT, entries: [entry(1, 'Бат', '250', 2), entry(2, 'Болд', ''), entry(3, 'Сүх', 7)], previous: { entries: before } });
  assert.deepEqual(recordOf({ ...merged, previous: { entries: rows } }).previous, { entries: before });
  assert.deepEqual(recordOf({ ...merged, previous: { updatedAt: AT - DAY, entries: rows } }).previous, { updatedAt: AT - DAY, entries: before });
  // No ranking before, or one with no row: none is stored.
  for (const none of [undefined, null, { updatedAt: AT - DAY, entries: [] }]) assert.deepEqual(Object.keys(recordOf({ ...merged, previous: none })), ['updatedAt', 'entries'], JSON.stringify(none));
  assert.equal(holdsNothing(recordOf(merged)), false);
});

test('over a record as V1 stores one, the console stores what V1’s own upload would', () => {
  const rnd = chances(4903);
  const names = ['Бат', 'Болд', 'Сүх', 'Ган', 'Од', 'Цэнд', 'Мөнх', 'Дорж', 'Б.Бат', 'Gan Bat', 'Tsend-Ayush', 'Ану'];
  const list = (): FileEntry[] => {
    const picked = names.filter(() => rnd() < 0.6);
    for (let i = picked.length - 1; i > 0; i -= 1) { const j = Math.floor(rnd() * (i + 1)); [picked[i], picked[j]] = [picked[j], picked[i]]; }
    return picked.map((name, i) => ({ rank: rnd() < 0.1 ? Math.max(1, i) : i + 1, name: rnd() < 0.1 ? name.toUpperCase() : name, points: rnd() < 0.2 ? '' : String(Math.round(rnd() * 3000) / 10) }));
  };
  let kinds = { first: 0, correction: 0, new: 0, unlike: 0 };
  for (let round = 0; round < 400; round += 1) {
    // A ranking's life: uploads one after another, each folded into what the one before stored.
    let v1: unknown = null;
    let mine: unknown = null;
    for (let step = 0; step < 6; step += 1) {
      const rows = rnd() < 0.3 && step > 0 ? (mine as RankingRecord).entries.map(e => ({ rank: e.rank, name: e.name, points: rnd() < 0.5 ? String(e.points) : '1' })).filter(() => rnd() < 0.9) : list();
      if (rows.length === 0) continue;
      const now = AT + step * DAY;
      v1 = stored(mergeRankingUpload(v1, rows, now));
      const up = uploadOf(mine, rows, now);
      mine = stored(up.record);
      assert.deepEqual(mine, v1, `round ${round}, step ${step}`);
      kinds[up.kind] += 1;
    }
  }
  assert.ok(kinds.first > 300 && kinds.correction > 200 && kinds.new > 500, JSON.stringify(kinds));
});

test('an upload over a record that is not whole still goes in: what cannot be read of it is not carried on', () => {
  const raw = {
    updatedAt: 'x',
    entries: [null, entry(1, 'Бат', '250', 2), { rank: 2 }, 'x', entry(2, 'Болд', { a: 1 } as never, 'x' as never), { name: 'Сүх', rank: 'T3' }],
    previous: { updatedAt: null, entries: [null, entry(1, 'Болд'), { rank: 2 }] },
  };
  // V1's own upload stops on it: its rule reads a name off a place that holds no record.
  assert.throws(() => mergeRankingUpload(raw, file([2, 'Бат'], [1, 'Болд']), AT));
  const up = uploadOf(raw, file([2, 'Бат'], [1, 'Болд'], [3, 'Сүх']), AT);
  assert.equal(up.kind, 'new');
  assert.deepEqual(up.record, {
    updatedAt: AT,
    entries: [entry(2, 'Бат', '', 1), entry(1, 'Болд', '', 2), entry(3, 'Сүх', '')],
    previous: { entries: [entry(1, 'Бат', '250'), entry(2, 'Болд', '')] },
  });
  const fix = uploadOf(raw, file([1, 'Бат'], [2, 'Болд'], [3, 'Сүх']), AT);
  assert.equal(fix.kind, 'correction');
  assert.deepEqual(fix.record, { updatedAt: AT, entries: [entry(1, 'Бат', ''), entry(2, 'Болд', '', 1), entry(3, 'Сүх', '')], previous: { entries: [entry(1, 'Болд', '')] } });
  assert.equal(holdsNothing(fix.record), false);
});

test('an upload is stored only where the ranking is still as the page read it, and stands where it went in already', () => {
  const seen = stored(RANKING);
  const next = uploadOf(seen, file([1, 'Болд'], [2, 'Бат']), AT + DAY).record;
  const to = ifSeen(seen, next);
  assert.deepEqual(to(stored(RANKING)), next, 'still as it was read');
  assert.deepEqual(to(stored(next)), next, 'stored already: a change tried again leaves it standing');
  for (const now of [null, {}, { ...RANKING, updatedAt: AT + 1 }, { ...RANKING, entries: RANKING.entries.slice(1) }, { ...RANKING, previous: undefined }, uploadOf(seen, file([1, 'Болд'], [2, 'Бат']), AT + 2 * DAY).record]) {
    assert.equal(to(stored(now)), undefined, JSON.stringify(now));
  }
  // The first ranking goes in only where there is still none.
  const first = uploadOf(null, file([1, 'Бат']), AT).record;
  assert.deepEqual(ifSeen(null, first)(null), first);
  assert.equal(ifSeen(null, first)(stored(RANKING)), undefined);
});

test('a file read and folded in, end to end', () => {
  const read = entriesOf([['Байр', 'Нэр', 'Оноо'], ['1', 'Болд', '260'], ['2', 'Бат', '255.5'], ['3', 'Цэнд', '']]);
  assert.deepEqual(uploadErrors(read.entries), []);
  const up = uploadOf(RANKING, read.entries, AT + DAY);
  assert.deepEqual(up.ranking.rows, [
    { place: 1, name: 'Болд', points: '260.0', move: { dir: 'up', by: 1 } },
    { place: 2, name: 'Бат', points: '255.5', move: { dir: 'down', by: 1 } },
    { place: 3, name: 'Цэнд', points: '', move: { dir: 'new', by: 0 } },
  ]);
});
