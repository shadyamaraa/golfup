import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOST_RANKED } from '@ubgolf/core/club-ranking';
import { mergeRankingUpload } from '@ubgolf/core/ranking';
import { setLang, t } from '../src/i18n/index.ts';
import { RANK_PAGE, RANK_TABS, STATS_PAGE, rankingPage, readRanking, type Ranking, type RankingPage, type Viewer } from '../src/ranking/ranking-model.ts';

/** In English for as long as `run` takes, and Mongolian again after it. */
function inEnglish(run: () => void) {
  setLang('en');
  try { run(); } finally { setLang('mn'); }
}

// ---- A ranking, made the way V1 makes one: two uploads, the second after the first ----

type Sheet = { rank: number; name: string; points: string }[];
const sheet = (...rows: [string, string][]): Sheet => rows.map(([name, points], i) => ({ rank: i + 1, name, points }));

// Sunday, 10 May 2026, 15:30 on the phone's own clock, whatever zone the test runs in.
const UPLOADED = new Date(2026, 4, 10, 15, 30).getTime();
const READ = new Date(2026, 4, 18, 9, 0).getTime();

const BEFORE = mergeRankingUpload(null, sheet(
  ['Б.Ганзориг', '400'], ['Б.Ганбат', '380'], ['Д.Энхбат', '371.5'], ['Ц.Мөнхбат', '342,5'], ['С.Мөнх-Эрдэнэ', '330'], ['Б.Тэмүүлэн', '250'],
), UPLOADED - 7 * 86400000) as unknown;
const NOW = mergeRankingUpload(BEFORE, sheet(
  ['Б.Ганзориг', '412.5'], ['Д.Энхбат', '398'], ['Б.Ганбат', '371.5'], ['Б.Тэмүүлэн', '356'], ['Ц.Мөнхбат', '342,5'], ['Н.Баярсайхан', '276'], ['С.Мөнх-Эрдэнэ', ''],
), UPLOADED) as unknown;

const ME: Viewer = { firstName: 'Тэмүүлэн', lastName: 'Бат' };
const page = (ranking: Ranking, more: { viewer?: Viewer; limit?: number; at?: number; lang?: 'mn' | 'en' } = {}): RankingPage => rankingPage({
  ranking, viewer: more.viewer === undefined ? ME : more.viewer, at: more.at ?? READ, lang: more.lang ?? 'mn', limit: more.limit ?? RANK_PAGE, t,
});
/** A ranking of `count` rows, each a place lower than the one before. */
const long = (count: number): Ranking => readRanking({ updatedAt: UPLOADED, entries: Array.from({ length: count }, (_, i) => ({ rank: i + 1, name: `Тоглогч ${i + 1}`, points: String(500 - i) })) });

// ---- The tabs ----

test('the screen\'s tabs: the ranking is the app\'s own, the two after it are V1\'s statistics page', () => {
  assert.deepEqual(RANK_TABS.map(k => [k.key, t(k.label), k.own]), [['ranking', 'Чансаа', true], ['holes', 'Eagle · Birdie', false], ['stats', 'Статистик', false]]);
  assert.equal(STATS_PAGE, '/stats');
  inEnglish(() => assert.deepEqual(RANK_TABS.map(k => t(k.label)), ['Ranking', 'Eagle · Birdie', 'Statistics']));
});

// ---- The page ----

test('a ranking as an upload saved it: the rows, the member\'s own place, the day of the upload', () => {
  const p = page(readRanking(NOW));
  assert.equal(p.state, 'ok');
  assert.equal(p.updated, 'Шинэчлэгдсэн: 5-р сарын 10 · Ням');
  assert.deepEqual(p.rows.map(r => [r.place, r.top, r.name, r.mine, r.points, r.move]), [
    ['1', true, 'Б.Ганзориг', false, '412.5', { dir: 'same', by: 0 }],
    ['2', true, 'Д.Энхбат', false, '398.0', { dir: 'up', by: 1 }],
    ['3', true, 'Б.Ганбат', false, '371.5', { dir: 'down', by: 1 }],
    ['4', false, 'Б.Тэмүүлэн', true, '356.0', { dir: 'up', by: 2 }],
    ['5', false, 'Ц.Мөнхбат', false, '342.5', { dir: 'down', by: 1 }],
    ['6', false, 'Н.Баярсайхан', false, '276.0', { dir: 'new', by: 0 }],
    ['7', false, 'С.Мөнх-Эрдэнэ', false, '', { dir: 'down', by: 2 }],
  ]);
  assert.deepEqual(p.rows.map(r => r.key), ['0', '1', '2', '3', '4', '5', '6']);
  assert.deepEqual(p.mine, { place: '4', move: { dir: 'up', by: 2 }, points: '356.0', label: 'Таны байр 4, 2 байр ахисан, оноо 356.0' });
  assert.equal(p.hasPoints, true);
  assert.equal(p.hasMoves, true);
  assert.equal(p.placeLetters, 1);
  assert.equal(p.pointsLetters, 5);
  assert.equal(p.rest, 0);
});

test('a row as a screen reader says it', () => {
  const p = page(readRanking(NOW));
  assert.deepEqual(p.rows.map(r => r.label), [
    'Байр 1, Б.Ганзориг, оноо 412.5',
    'Байр 2, Д.Энхбат, оноо 398.0, 1 байр ахисан',
    'Байр 3, Б.Ганбат, оноо 371.5, 1 байр ухарсан',
    'Байр 4, Б.Тэмүүлэн, Та, оноо 356.0, 2 байр ахисан',
    'Байр 5, Ц.Мөнхбат, оноо 342.5, 1 байр ухарсан',
    'Байр 6, Н.Баярсайхан, оноо 276.0, Шинэ',
    'Байр 7, С.Мөнх-Эрдэнэ, 2 байр ухарсан',
  ]);
  inEnglish(() => {
    const en = page(readRanking(NOW), { lang: 'en' });
    assert.equal(en.updated, 'Updated: May 10 · Sunday');
    assert.equal(en.rows[3].label, 'POS 4, Б.Тэмүүлэн, You, pts 356.0, up 2');
    assert.equal(en.rows[5].label, 'POS 6, Н.Баярсайхан, pts 276.0, New');
    assert.equal(en.mine?.label, 'Your position 4, up 2, pts 356.0');
  });
});

test('a first ranking: nothing to have moved against, and no column for it', () => {
  const p = page(readRanking(BEFORE));
  assert.equal(p.hasMoves, false);
  assert.ok(p.rows.every(r => r.move === null));
  assert.deepEqual(p.mine, { place: '6', move: null, points: '250.0', label: 'Таны байр 6, оноо 250.0' });
  assert.equal(p.rows[5].label, 'Байр 6, Б.Тэмүүлэн, Та, оноо 250.0');
});

test('a ranking of names alone: no column for points', () => {
  const p = page(readRanking({ updatedAt: UPLOADED, entries: [{ rank: 1, name: 'Б.Ганзориг', points: '' }, { rank: 2, name: 'Б.Тэмүүлэн' }] }));
  assert.equal(p.hasPoints, false);
  assert.equal(p.pointsLetters, 0);
  assert.deepEqual(p.mine, { place: '2', move: null, points: '', label: 'Таны байр 2' });
  assert.deepEqual(p.rows.map(r => r.label), ['Байр 1, Б.Ганзориг', 'Байр 2, Б.Тэмүүлэн, Та']);
});

test('nobody\'s row: a viewer the list does not name, one it names twice, nobody signed in', () => {
  for (const viewer of [null, {}, { firstName: 'Болд', lastName: 'Чулуун' }, { firstName: 'Тэмүүлэн' }, { name: 'temka' }] as Viewer[]) {
    const p = page(readRanking(NOW), { viewer });
    assert.equal(p.mine, null, JSON.stringify(viewer));
    assert.ok(p.rows.every(r => !r.mine));
    assert.ok(p.rows.every(r => !r.label.includes('Та,')));
  }
  // Two rows that could be the member's: neither is said to be.
  const twice = readRanking({ entries: [{ rank: 1, name: 'Б.Тэмүүлэн' }, { rank: 2, name: 'Тэмүүлэн Б' }] });
  assert.equal(page(twice).mine, null);
  assert.ok(page(twice).rows.every(r => !r.mine));
});

test('a page at a time: twenty rows, and how many are still to come', () => {
  assert.equal(RANK_PAGE, 20);
  const ranking = long(45);
  const first = page(ranking);
  assert.equal(first.rows.length, 20);
  assert.equal(first.rest, 25);
  assert.equal(first.rows[19].name, 'Тоглогч 20');
  const second = page(ranking, { limit: 40 });
  assert.equal(second.rows.length, 40);
  assert.equal(second.rest, 5);
  const third = page(ranking, { limit: 60 });
  assert.equal(third.rows.length, 45);
  assert.equal(third.rest, 0);
  // The rows already shown are the same rows, by the same keys.
  assert.deepEqual(second.rows.slice(0, 20), first.rows);
  // A limit that is no number of rows shows none, and says how many there are.
  for (const none of [0, -5, NaN]) {
    const p = page(ranking, { limit: none });
    assert.equal(p.rows.length, 0);
    assert.equal(p.rest, 45);
    assert.equal(p.state, 'ok');
  }
  // Part of a row is no row.
  const part = page(ranking, { limit: 20.9 });
  assert.deepEqual([part.rows.length, part.rest], [20, 25]);
});

test('the columns are as wide as the whole list needs, from the first page on', () => {
  const ranking = readRanking({ entries: [
    ...Array.from({ length: 30 }, (_, i) => ({ rank: i + 1, name: `Тоглогч ${i + 1}`, points: '9.5' })),
    { rank: 1024, name: 'Сүүлийн Тоглогч', points: '1,234,567.5', prevRank: 1000 },
  ] });
  const p = page(ranking);
  assert.equal(p.rows.length, 20);
  assert.equal(p.placeLetters, 4);
  assert.equal(p.pointsLetters, 11);
  assert.equal(p.hasMoves, true, 'a movement far down the list keeps its column from the first page');
  assert.ok(p.rows.every(r => r.move === null || r.move.dir === 'new'));

  // Points, and a movement, that only a row far down the list has: their columns stand from the first page.
  const far = page(readRanking({ entries: [
    ...Array.from({ length: 30 }, (_, i) => ({ rank: 'x', name: `Тоглогч ${i + 1}`, prevRank: i + 1 })),
    { rank: 31, name: 'Сүүлийн Тоглогч', points: '7', prevRank: 40 },
  ] }));
  assert.ok(far.rows.every(r => r.points === '' && r.move === null));
  assert.deepEqual([far.hasPoints, far.hasMoves, far.placeLetters, far.pointsLetters], [true, true, 2, 3]);
  // Letters are counted as they are read: one written in two halves is one.
  const cups = String.fromCodePoint(0x1f3c6).repeat(3);
  assert.equal(cups.length, 6);
  assert.equal(page(readRanking({ entries: [{ rank: 1, name: 'А А', points: cups }] })).pointsLetters, 3);
});

test('the member\'s place stands over the list before their row is reached', () => {
  const ranking = readRanking({ updatedAt: UPLOADED, entries: [
    ...Array.from({ length: 30 }, (_, i) => ({ rank: i + 1, name: `Тоглогч ${i + 1}`, points: String(500 - i), prevRank: i + 1 })),
    { rank: 31, name: 'Бат Тэмүүлэн', points: '12', prevRank: 40 },
  ] });
  const first = page(ranking);
  assert.deepEqual(first.mine, { place: '31', move: { dir: 'up', by: 9 }, points: '12.0', label: 'Таны байр 31, 9 байр ахисан, оноо 12.0' });
  assert.ok(first.rows.every(r => !r.mine));
  const second = page(ranking, { limit: 40 });
  assert.deepEqual(second.rows.filter(r => r.mine).map(r => r.key), ['30']);
});

test('a row with no place: none shown, none said, and a dash over the list where it is the member\'s', () => {
  const p = page(readRanking({ entries: [{ rank: 'x', name: 'Б.Тэмүүлэн', points: 'DQ', prevRank: 3 }, { rank: 2, name: 'Д.Энхбат', points: '7', prevRank: 2 }] }));
  assert.deepEqual([p.rows[0].place, p.rows[0].top, p.rows[0].move, p.rows[0].label], ['', false, null, 'Б.Тэмүүлэн, Та, оноо DQ']);
  assert.deepEqual(p.mine, { place: '–', move: null, points: 'DQ', label: 'Таны байр –, оноо DQ' });
  assert.equal(p.placeLetters, 1);
});

test('the first three places are marked, whoever shares them', () => {
  const p = page(readRanking({ entries: [1, 1, 3, 3, 4, 2].map((rank, i) => ({ rank, name: `Тоглогч ${i}` })) }));
  assert.deepEqual(p.rows.map(r => r.top), [true, true, true, true, false, true]);
});

test('the day of the upload: with its year when that is another, and none where the record does not say', () => {
  const lastYear = readRanking({ updatedAt: new Date(2025, 11, 30, 12, 0).getTime(), entries: [{ rank: 1, name: 'А А' }] });
  assert.equal(page(lastYear).updated, 'Шинэчлэгдсэн: 2025 оны 12-р сарын 30 · Мягмар');
  inEnglish(() => assert.equal(page(lastYear, { lang: 'en' }).updated, 'Updated: Dec 30, 2025 · Tuesday'));
  // Read in the year it was uploaded, the year is not said.
  assert.equal(page(lastYear, { at: new Date(2025, 11, 31).getTime() }).updated, 'Шинэчлэгдсэн: 12-р сарын 30 · Мягмар');
  for (const none of [undefined, null, 0, -1, 'yesterday', NaN, 8.64e15 + 1]) {
    assert.equal(page(readRanking({ updatedAt: none, entries: [{ rank: 1, name: 'А А' }] })).updated, '', String(none));
  }
});

test('no ranking: nothing uploaded, a list with no row in it', () => {
  for (const none of [null, undefined, '', 0, [], {}, { entries: [] }, { entries: null }, { entries: [null, 'word', { rank: 1 }] }, { updatedAt: UPLOADED }]) {
    const p = page(readRanking(none));
    assert.equal(p.state, 'empty', JSON.stringify(none));
    assert.deepEqual([p.rows, p.rest, p.mine, p.hasPoints, p.hasMoves, p.placeLetters, p.pointsLetters], [[], 0, null, false, false, 0, 0]);
  }
});

test('the list is read as far as the shared rule reads it', () => {
  // Numbered places and holes, as the database hands a list over once most of it was taken out.
  const p = page(readRanking({ entries: { 7: { rank: 2, name: 'Б Б' }, 3: { rank: 1, name: 'А А' }, x: { rank: 3, name: 'В В' }, 9: null } }));
  assert.deepEqual(p.rows.map(r => r.name), ['А А', 'Б Б']);
  assert.equal(page(long(MOST_RANKED + 50), { limit: 5000 }).rows.length, MOST_RANKED);
});
