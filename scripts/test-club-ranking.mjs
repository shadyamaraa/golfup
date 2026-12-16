// packages/core/src/club-ranking.js — the club's ranking as a member reads
// it, apart from any screen. V1's pages (src/app.js: rankingDeltaHTML,
// formatRankingPoints, rankingRowHTML, renderRankingPage; src/store.js:
// loadRanking) still carry these rules inline; the V2 app runs them from
// here. So this file keeps V1's own lines as they stood on 2026-12-10 — how
// a row moved, how points are written, what makes a row — and holds the
// shared rules to them wherever an upload can have saved the record. The
// first test reads V1's two files and fails when one of those lines is no
// longer there: whoever changed it carries the change into the shared file,
// and into the lines kept here.
//
// The records are made the way V1 makes them: by ranking.js's
// mergeRankingUpload, which the admin's page runs on an upload.
//
// Nothing here touches a database.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  MOST_PLACE, MOST_POINTS, MOST_POINTS_WORD, MOST_RANKED,
  nameWords, pointsText, rankingMine, soundRanking,
} from '../packages/core/src/club-ranking.js';
import { MOST_NAME } from '../packages/core/src/member-list.js';
import { mergeRankingUpload } from '../packages/core/src/ranking.js';
import { nameKey, nameMatches } from '../packages/core/src/tournament-sheet.js';

const flat = (s) => s.replace(/\s+/g, ' ');
const v1File = (name) => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');

// ---- V1's own lines, as its file had them on 2026-12-10 ----

/** rankingDeltaHTML: what a row's mark says, and by how many places. */
function v1Move(e) {
  if (e.prevRank == null) return { dir: 'new', by: 0 };
  const diff = e.prevRank - e.rank;
  if (diff > 0) return { dir: 'up', by: diff };
  if (diff < 0) return { dir: 'down', by: -diff };
  return { dir: 'same', by: 0 };
}

/** formatRankingPoints. */
function v1Points(p) {
  if (p === undefined || p === null || p === '') return '';
  const n = parseFloat(String(p).replace(',', '.'));
  if (isNaN(n)) return String(p);
  return n.toFixed(1);
}

/** renderRankingPage: the rows it draws. */
const v1Rows = (data) => (Array.isArray(data?.entries) ? data.entries : []);

test('V1 still has the lines kept here', () => {
  const app = flat(v1File('app.js'));
  const store = flat(v1File('store.js'));
  for (const line of [
    'if (e.prevRank == null) return `<span class="rk-delta rk-new">●</span>`;',
    'const diff = e.prevRank - e.rank;',
    'if (diff > 0) return `<span class="rk-delta rk-up">▲${diff}</span>`;',
    'if (diff < 0) return `<span class="rk-delta rk-down">▼${-diff}</span>`;',
    "if (p === undefined || p === null || p === '') return '';",
    "const n = parseFloat(String(p).replace(',', '.'));",
    'if (isNaN(n)) return String(p);',
    'return n.toFixed(1);',
    '<span class="rk-num ${e.rank <= 3 ? \'rk-top3\' : \'\'}">',
    "${pts ? `<span class=\"rk-pts\">${esc(pts)}</span>` : ''}",
    'const entries = Array.isArray(data?.entries) ? data.entries : [];',
    '${entries.map(rankingRowHTML).join(\'\')}',
  ]) assert.ok(app.includes(line), `src/app.js no longer has: ${line}`);
  assert.ok(store.includes("const snap = await get(ref(db, 'ranking')); return snap.exists() ? snap.val() : null;"), 'src/store.js: loadRanking');
});

// ---- Records as an upload saves them ----

/** A seeded run of numbers from 0 up to 1, so that a failure can be had again. */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GIVEN = ['Тэмүүлэн', 'Болд', 'Сүрэн', 'Бат-Эрдэнэ', 'Ганзориг', 'Номин', 'Anar', 'Bilguun', 'Энхжин', 'Тулга', 'Оюунаа', 'Мөнх'];
const FATHER = ['Бат', 'Дорж', 'Чулуун', 'Лхагва', 'Pürev', 'Ганбаатар', 'Цэрэн', 'Sukh'];

/** A name the way a sheet writes one: whole, or with the father's name cut to a letter. */
function sheetName(rnd, i) {
  const given = GIVEN[Math.floor(rnd() * GIVEN.length)];
  const father = FATHER[Math.floor(rnd() * FATHER.length)];
  const kind = rnd();
  // The number keeps two rows from being one name, which an upload would take for one player.
  if (kind < 0.5) return `${Array.from(father)[0]}.${given} ${i}`;
  if (kind < 0.8) return `${father} ${given} ${i}`;
  return `${given} ${father} ${i}`;
}

/** Points the way a sheet's cell hands them over: figures, with a point or a comma, or nothing. */
function sheetPoints(rnd) {
  const kind = rnd();
  const whole = Math.floor(rnd() * 900);
  if (kind < 0.1) return '';
  if (kind < 0.45) return String(whole);
  if (kind < 0.8) return `${whole}.${String(Math.floor(rnd() * 100000)).padStart(5, '0').slice(0, 1 + Math.floor(rnd() * 5))}`;
  return `${whole},${String(Math.floor(rnd() * 100)).padStart(2, '0').slice(0, 1 + Math.floor(rnd() * 2))}`;
}

/** What parseRankingFile hands to the upload: places 1, 2, 3… — now and then two rows on one — names and points. */
function sheet(rnd, names) {
  let rank = 0;
  return names.map((name, i) => {
    if (i === 0 || rnd() > 0.08) rank = i + 1;
    return { rank, name, points: sheetPoints(rnd) };
  });
}

function shuffled(rnd, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

test('what an upload saved reads as V1 draws it, row for row', () => {
  let rows = 0;
  let moved = 0;
  for (let seed = 1; seed <= 300; seed += 1) {
    const rnd = seeded(seed);
    const count = 1 + Math.floor(rnd() * 40);
    const names = Array.from({ length: count }, (_, i) => sheetName(rnd, i));
    const first = mergeRankingUpload(null, sheet(rnd, names), 1700000000000 + seed);
    // The ranking after it: some gone, some new, the rest in another order — or the same one, set right.
    const kept = names.filter(() => rnd() > 0.15);
    const next = rnd() < 0.2 ? names : [...shuffled(rnd, kept), ...Array.from({ length: Math.floor(rnd() * 5) }, (_, i) => sheetName(rnd, 100 + i))];
    const second = mergeRankingUpload(first, sheet(rnd, next), 1700000100000 + seed);
    const third = mergeRankingUpload(second, sheet(rnd, shuffled(rnd, next)), 1700000200000 + seed);
    for (const saved of [second, third]) {
      const frozen = JSON.stringify(saved);
      const read = soundRanking(saved);
      assert.equal(JSON.stringify(saved), frozen, 'the record is left as it was');
      assert.equal(read.updatedAt, saved.updatedAt);
      const v1 = v1Rows(saved);
      assert.equal(read.rows.length, v1.length, `seed ${seed}`);
      const known = v1.some(e => e.prevRank != null);
      v1.forEach((e, i) => {
        const row = read.rows[i];
        assert.equal(row.place, e.rank, `seed ${seed} row ${i}`);
        assert.equal(row.name, e.name);
        assert.equal(row.points, v1Points(e.points), `seed ${seed} row ${i}: ${e.points}`);
        // Rule 4: a row is new only against a ranking before; V1 says it of every row of a first ranking.
        const want = v1Move(e);
        assert.deepEqual(row.move, want.dir === 'new' && !known ? null : want, `seed ${seed} row ${i}`);
        rows += 1;
        if (row.move && row.move.dir !== 'new') moved += 1;
      });
    }
  }
  assert.ok(rows > 5000 && moved > 2000, `${rows} rows, ${moved} of them against a place before`);
});

test('rule 4: a first ranking has nothing to be new against', () => {
  const first = mergeRankingUpload(null, [{ rank: 1, name: 'Б.Болд', points: '250' }, { rank: 2, name: 'Д.Сүрэн', points: '240' }], 1000);
  assert.deepEqual(v1Rows(first).map(v1Move), [{ dir: 'new', by: 0 }, { dir: 'new', by: 0 }], 'V1 marks both new');
  assert.deepEqual(soundRanking(first).rows.map(r => r.move), [null, null]);

  const second = mergeRankingUpload(first, [{ rank: 1, name: 'Д.Сүрэн', points: '260' }, { rank: 2, name: 'Б.Болд', points: '250' }, { rank: 3, name: 'Г.Номин', points: '100' }], 2000);
  assert.deepEqual(soundRanking(second).rows.map(r => r.move), [{ dir: 'up', by: 1 }, { dir: 'down', by: 1 }, { dir: 'new', by: 0 }]);

  // A list of other people altogether: nobody on it held a place before, and no row is marked.
  const others = mergeRankingUpload(second, [{ rank: 1, name: 'А.Тулга', points: '9' }, { rank: 2, name: 'Э.Мөнх', points: '8' }], 3000);
  assert.ok(others.previous, 'the upload keeps the ranking before');
  assert.deepEqual(soundRanking(others).rows.map(r => r.move), [null, null]);
});

test('rule 4: how a row moved is said against a place it held, and against nothing else', () => {
  const move = (rank, prevRank, other = { rank: 9, name: 'Б Б', prevRank: 9 }) => soundRanking({ entries: [{ rank, name: 'А А', prevRank }, other] }).rows[0].move;
  assert.deepEqual(move(3, 5), { dir: 'up', by: 2 });
  assert.deepEqual(move(5, 3), { dir: 'down', by: 2 });
  assert.deepEqual(move(4, 4), { dir: 'same', by: 0 });
  assert.deepEqual(move('3', '5'), { dir: 'up', by: 2 }, 'written out');
  assert.deepEqual(move(1, MOST_PLACE), { dir: 'up', by: MOST_PLACE - 1 });
  assert.deepEqual(move(4, undefined), { dir: 'new', by: 0 });
  assert.deepEqual(move(4, null), { dir: 'new', by: 0 });
  // A place before that is no place: the row is neither new nor moved. V1 takes any of these for a place.
  for (const odd of [0, -2, 2.5, 'x', '', true, false, [], {}, [3], MOST_PLACE + 1, Infinity, NaN, '1e2', ' ']) {
    assert.equal(move(4, odd), null, `a place before of ${JSON.stringify(odd)}`);
  }
  assert.deepEqual(v1Move({ rank: 4, prevRank: 0 }), { dir: 'down', by: 4 }, 'V1: down four from no place');
  // New only where some row holds a place before.
  assert.equal(move(4, undefined, { rank: 9, name: 'Б Б' }), null);
  assert.equal(move(4, undefined, { rank: 9, name: 'Б Б', prevRank: 'x' }), null);
  // A row with no place of its own has no movement, whatever it held.
  assert.equal(move('x', 5), null);
  assert.equal(move(undefined, undefined), null);
  // ...and still tells that there was a ranking before.
  assert.deepEqual(soundRanking({ entries: [{ rank: 'x', name: 'А А', prevRank: 5 }, { rank: 2, name: 'Б Б' }] }).rows[1].move, { dir: 'new', by: 0 });
});

test('rule 2: a place is a whole number from 1 to 9,999', () => {
  const place = (rank) => soundRanking({ entries: [{ rank, name: 'А А' }] }).rows[0].place;
  assert.equal(place(1), 1);
  assert.equal(place('2'), 2);
  assert.equal(place(' 7 '), 7);
  assert.equal(place(MOST_PLACE), MOST_PLACE);
  assert.equal(MOST_PLACE, 9999);
  assert.equal(place(9999), 9999);
  assert.equal(place(10000), null);
  for (const odd of [0, -1, 2.5, '2.5', MOST_PLACE + 1, 'x', '', '1st', null, undefined, true, [], [1], {}, Infinity, NaN, '0x10', '1e1']) {
    assert.equal(place(odd), null, `a place of ${JSON.stringify(odd)}`);
  }
});

test('rule 1: the record is read as far as it can be', () => {
  const empty = { updatedAt: null, rows: [] };
  for (const none of [null, undefined, 0, 7, '', 'word', true, [], [1, 2], () => 1]) assert.deepEqual(soundRanking(none), empty);
  assert.deepEqual(soundRanking({}), empty);
  for (const none of [null, undefined, 0, 'word', true, 3.5]) assert.deepEqual(soundRanking({ entries: none }).rows, []);

  // A place of the list that holds no record is no row; neither is a record with no name.
  const holes = { entries: [null, { rank: 1, name: 'А А' }, 'word', 7, [], [{ rank: 5, name: 'В В' }], undefined, { rank: 2 }, { rank: 3, name: '' }, { rank: 4, name: '   ' }, { rank: 5, name: 12 }, { rank: 6, name: ['Г Г'] }, { rank: 7, name: { a: 1 } }, true, { rank: 8, name: 'Б Б' }] };
  assert.deepEqual(soundRanking(holes).rows.map(r => [r.place, r.name]), [[1, 'А А'], [8, 'Б Б']]);

  // A name is words on one line, cut to sixty letters; a letter written in two halves is not cut in two.
  const name = (v) => soundRanking({ entries: [{ rank: 1, name: v }] }).rows[0]?.name;
  assert.equal(name('  Бат \n\t Тэмүүлэн  '), 'Бат Тэмүүлэн');
  assert.equal(name('а'.repeat(200)), 'а'.repeat(MOST_NAME));
  assert.equal(Array.from(name('😀'.repeat(200))).length, MOST_NAME);
  assert.equal(name(`${' '.repeat(5000)}Б.Болд`), 'Б.Болд');

  // The rows stand in the order they are kept, two rows on one place as they are.
  const kept = { entries: [{ rank: 3, name: 'В В' }, { rank: 1, name: 'А А' }, { rank: 1, name: 'Б Б' }] };
  assert.deepEqual(soundRanking(kept).rows.map(r => r.place), [3, 1, 1]);
});

test('rule 1: a list that comes back as numbered places is read in the order of its numbers', () => {
  const numbered = { entries: { 10: { rank: 3, name: 'В В' }, 2: { rank: 2, name: 'Б Б' }, 0: { rank: 1, name: 'А А' }, x: { rank: 4, name: 'Г Г' }, '01': { rank: 5, name: 'Д Д' }, '-1': { rank: 6, name: 'Е Е' }, 1.5: { rank: 7, name: 'Ё Ё' }, 1234567: { rank: 8, name: 'Ж Ж' }, 123456: { rank: 9, name: 'З З' } } };
  assert.deepEqual(soundRanking(numbered).rows.map(r => r.name), ['А А', 'Б Б', 'В В', 'З З']);
  // A number written with a nought before it is no place of a list, and the place it would be is not read twice for it.
  assert.deepEqual(soundRanking({ entries: { 1: { rank: 1, name: 'А А' }, '01': { rank: 2, name: 'Б Б' }, '001': { rank: 3, name: 'В В' } } }).rows.map(r => r.name), ['А А']);
});

test('rule 1: a thousand rows at most, and the list no further than it need be read', () => {
  const long = { entries: Array.from({ length: 2500 }, (_, i) => ({ rank: i + 1, name: `Тоглогч ${i + 1}` })) };
  const read = soundRanking(long).rows;
  assert.equal(MOST_RANKED, 1000);
  assert.equal(read.length, 1000);
  assert.equal(read[999].name, 'Тоглогч 1000');
  // Holes before the rows do not use the rows up...
  const sparse = { entries: [...Array.from({ length: 1500 }, () => null), ...long.entries.slice(0, 1200)] };
  assert.equal(soundRanking(sparse).rows.length, MOST_RANKED);
  // ...and past four thousand places nothing is read: the four thousandth is the last.
  const at = (length, where) => Array.from({ length }, (_, i) => (i === where ? { rank: 1, name: 'А А' } : null));
  assert.deepEqual(soundRanking({ entries: at(4000, 3999) }).rows.map(r => r.name), ['А А']);
  assert.deepEqual(soundRanking({ entries: at(4001, 4000) }).rows, []);
  // A list longer than that keeps its first four thousand places, from the first of them.
  const ends = Array.from({ length: 4001 }, (_, i) => (i === 0 ? { rank: 1, name: 'А А' } : i === 3999 ? { rank: 2, name: 'Б Б' } : i === 4000 ? { rank: 3, name: 'В В' } : null));
  assert.deepEqual(soundRanking({ entries: ends }).rows.map(r => r.name), ['А А', 'Б Б']);
  // Numbered places are counted as they come, whatever their numbers are.
  const numbered = (length, where) => Object.fromEntries(at(length, where).map((e, i) => [i * 7, e || 0]));
  assert.deepEqual(soundRanking({ entries: numbered(4100, 3999) }).rows.map(r => r.name), ['А А']);
  assert.deepEqual(soundRanking({ entries: numbered(4100, 4000) }).rows, []);
});

test('when it was uploaded: a moment a calendar has, or none', () => {
  const at = (updatedAt) => soundRanking({ updatedAt, entries: [] }).updatedAt;
  assert.equal(at(1765000000000), 1765000000000);
  assert.equal(at('1765000000000'), 1765000000000);
  assert.equal(at(8.64e15), 8.64e15);
  for (const odd of [0, -5, 8.64e15 + 1, Infinity, NaN, 'yesterday', '', null, undefined, true, [], {}, [1765000000000]]) assert.equal(at(odd), null, JSON.stringify(odd));
});

test('rule 3: points', () => {
  for (const [given, shown] of [
    [254, '254.0'], [65.66667, '65.7'], [0, '0.0'], [-0, '0.0'], [0.04, '0.0'], [0.05, '0.1'], [9999999, '9999999.0'], [-9999999, '−9999999.0'],
    ['254', '254.0'], ['65.66667', '65.7'], ['65,7', '65.7'], ['65,75', '65.8'], [' 12 ', '12.0'], ['+3', '3.0'], ['007', '7.0'], ['0', '0.0'],
    ['12,3456', '12.3'], ['1.234', '1.2'], ['1234567', '1234567.0'], ['65.666667', '65.7'], ['1,234567', '1.2'],
    // However many figures stand after the point: a sheet that keeps an average as a number hands these over, and a number written out in full is longer still.
    ['65.66666667', '65.7'], ['165.6666667', '165.7'], ['5.666666667', '5.7'], ['0.333333333', '0.3'], ['1.2345678', '1.2'], ['1,2345678', '1.2'], ['65.666666666666671', '65.7'],
    ['0.30000000000000004', '0.3'], ['1234567.1234567', '1234567.1'], ['-65.66666667', '−65.7'], [`1.${'3'.repeat(20)}`, '1.3'], [`1,${'3'.repeat(20)}`, '1.3'], ['9999999.99999999999999999999', ''],
    // Not a number written plainly: as it stands.
    ['1,234', '1,234'], ['1,234.5', '1,234.5'], ['12,345,678', '12,345,678'], ['1 234', '1 234'], ['254 оноо', '254 оноо'], ['DQ', 'DQ'], ['—', '—'], ['1e5', '1e5'], ['.5', '.5'], ['5.', '5.'], ['12-р байр', '12-р байр'],
    ['  two   words ', 'two words'], ['abcdefghijkl', 'abcdefghijkl'], ['１２３', '１２３'], ['№12', '№12'], ['1.234.5', '1.234.5'], ['1,23,4', '1,23,4'],
    // More figures after the point than any number is written with: no number, and too long a word to show.
    [`1.${'3'.repeat(21)}`, ''], [`1,${'3'.repeat(21)}`, ''],
    // Two signs, or a comma with nothing after it, is no number either.
    ['--3', '--3'], ['+-3', '+-3'], ['-+3', '-+3'], ['5,', '5,'], ['-', '-'], ['+', '+'],
    // Twelve letters are twelve, however each is written: one written in two halves is one.
    ['😀'.repeat(7), '😀'.repeat(7)], ['😀'.repeat(12), '😀'.repeat(12)], ['😀'.repeat(13), ''],
    // A word of more than twelve letters is not shown in part.
    ['abcdefghijklm', ''], ['abcdef ghijkl', ''], ['abcde fghijk', 'abcde fghijk'], ['a b c d e f g', ''], ['a b c d e f', 'a b c d e f'], ['abcdefghijkl mnop', ''], ['abcdefghijkl  m', ''], ['abcdefghijkl ', 'abcdefghijkl'], ['12 оноо хасагдсан', ''],
    // ...however far apart its parts stand: a word is read whole before it is counted, and never cut.
    [`abc${' '.repeat(300)}def`, 'abc def'], [`12${' '.repeat(300)}5`, '12 5'], [`12\n\t 5`, '12 5'], ['a  b   c', 'a b c'], [`abcdefghijkl${' '.repeat(300)}m`, ''], [`${' '.repeat(300)}DQ${' '.repeat(300)}`, 'DQ'],
    [`x${' '.repeat(1000000)}y`, 'x y'], ['h'.repeat(1000000), ''], ['\n'.repeat(1000000), ''], ['1,234,567,890.5', ''], [`${'9'.repeat(40)}`, ''], ['12345678', '12345678'], ['12345678.1234567', ''],
    // None.
    ['', ''], ['   ', ''], [null, ''], [undefined, ''], [true, ''], [false, ''], [[], ''], [[254], ''], [{}, ''], [NaN, ''], [Infinity, ''], [-Infinity, ''], [MOST_POINTS + 1, ''], [-MOST_POINTS - 1, ''], [10000000, ''], [-10000000, ''], [9999999.5, ''], [1e21, ''],
  ]) assert.equal(pointsText(given), shown, `points of ${JSON.stringify(given)}`);
  // Less than nought: the sign the app writes, and none on a nought.
  assert.equal(pointsText(-3), '−3.0');
  assert.equal(pointsText('-3,25'), '−3.3');
  assert.equal(pointsText(-0.04), '0.0');
  assert.equal(pointsText('-0.04'), '0.0');
  assert.equal(v1Points(-0.04), '-0.0', 'V1: less than nought and nought at once');
  // What V1 makes of a sheet that shows its thousands, and of a note where the points stand.
  assert.equal(v1Points('1,234'), '1.2');
  assert.equal(v1Points('1,234.5'), '1.2');
  assert.equal(v1Points('1 234'), '1.0');
  assert.equal(v1Points('12 оноо хасагдсан'), '12.0');
  assert.equal(Array.from('abcdefghijkl').length, MOST_POINTS_WORD);
  assert.equal(MOST_POINTS, 9999999);
});

test('rule 3: wherever V1 and the rule both read a number written plainly, they write the same', () => {
  const rnd = seeded(77);
  let both = 0;
  for (let i = 0; i < 20000; i += 1) {
    const whole = Math.floor(rnd() * (rnd() < 0.2 ? 9999999 : 999));
    const parts = String(Math.floor(rnd() * 1e12)).padStart(12, '0').slice(0, 1 + Math.floor(rnd() * 12));
    const kind = rnd();
    const word = kind < 0.25 ? String(whole) : kind < 0.7 ? `${whole}.${parts}` : `${whole},${parts}`;
    const shown = pointsText(word);
    // A comma with three figures after it is left as it stands (it may mark a thousand); V1 reads parts of a whole.
    if (/,\d{3}$/.test(word)) { assert.equal(shown, word.length <= MOST_POINTS_WORD ? word : ''); continue; }
    assert.equal(shown, v1Points(word), word);
    assert.equal(pointsText(Number(word.replace(',', '.'))), shown, `the number itself: ${word}`);
    both += 1;
  }
  assert.ok(both > 15000);
});

// ---- The viewer's own row ----

test('a name is read into words as the shared name key reads it', () => {
  for (const name of ['Бат Тэмүүлэн', 'Б.Тэмүүлэн', 'БАТ-ЭРДЭНЭ  Дорж', "O'Brien, Séan", 'Pürev   Ánar', 'Ёндон Найдан', 'a b c d', '  Ч.Болд ', 'Bat`Dorj', 'Bat’Dorj']) {
    const words = nameWords(name);
    assert.ok(words.length >= 2, name);
    assert.equal(words.slice().sort().join(' '), nameKey(name), name);
  }
  assert.deepEqual(nameWords('Б.Тэмүүлэн'), ['б', 'тэмүүлэн'], 'in the order they stand');
  assert.deepEqual(nameWords('Тэмүүлэн Б.'), ['тэмүүлэн', 'б']);
  assert.deepEqual(nameWords('Тэмүүлэн'), ['тэмүүлэн']);
  assert.equal(nameKey('Тэмүүлэн'), '', 'one word is nobody to the name key');
  for (const none of ['', '   ', '.,-', null, undefined, 12, ['Бат Дорж'], { name: 'Бат Дорж' }]) assert.deepEqual(nameWords(none), []);
});

const rowsOf = (...names) => names.map((name, i) => ({ place: i + 1, name, points: '', move: null }));
const temuulen = { id: 'u1', firstName: 'Тэмүүлэн', lastName: 'Бат', username: 'temka' };

test('the viewer\'s row: the name whole, either way round', () => {
  assert.equal(rankingMine(rowsOf('Д.Сүрэн', 'Бат Тэмүүлэн', 'Г.Номин'), temuulen), 1);
  assert.equal(rankingMine(rowsOf('Тэмүүлэн Бат'), temuulen), 0);
  assert.equal(rankingMine(rowsOf('  тэмүүлэн,  БАТ '), temuulen), 0);
  assert.equal(rankingMine(rowsOf('Бат.Тэмүүлэн'), temuulen), 0);
  // Any spelling the record holds.
  assert.equal(rankingMine(rowsOf('Bat Temuulen'), { firstName: 'Тэмүүлэн', lastName: 'Бат', fullName: 'Temuulen Bat' }), 0);
  assert.equal(rankingMine(rowsOf('Б.Тэмүүлэн'), { name: 'Б.Тэмүүлэн' }), 0);
  assert.equal(rankingMine(rowsOf('Дорж Бат-Эрдэнэ'), { firstName: 'Бат-Эрдэнэ', lastName: 'Дорж' }), 0);
});

test('the viewer\'s row: one letter amiss in one word', () => {
  assert.equal(rankingMine(rowsOf('Бат Тэмүулэн'), temuulen), 0, 'another letter');
  assert.equal(rankingMine(rowsOf('Батт Тэмүүлэн'), temuulen), 0, 'a letter more');
  assert.equal(rankingMine(rowsOf('Бат Тэмүлэн'), temuulen), 0, 'a letter fewer');
  // Two letters amiss, or a letter in each word, is somebody else.
  assert.equal(rankingMine(rowsOf('Бат Тэмуулэн'), temuulen), -1);
  assert.equal(rankingMine(rowsOf('Бат Тэмүүлэнгн'), temuulen), -1);
  assert.equal(rankingMine(rowsOf('Бит Тэмүулэн'), temuulen), -1);
});

test('the viewer\'s row: the name as a list shortens it', () => {
  for (const short of ['Б.Тэмүүлэн', 'Б. Тэмүүлэн', 'б.тэмүүлэн', 'Ба.Тэмүүлэн', 'Тэмүүлэн Б', 'Тэмүүлэн Б.', 'Тэмүүлэн, Ба']) {
    assert.equal(rankingMine(rowsOf('Д.Сүрэн', short), temuulen), 1, short);
  }
  // Another father's letter, the given name cut, a third word, the name with nothing of the father's.
  for (const other of ['Д.Тэмүүлэн', 'Бо.Тэмүүлэн', 'Ат.Тэмүүлэн', 'Т.Тэмүүлэн', 'Бат Т.', 'Б.Т', 'Б.Тэмүүлэн Д', 'Тэмүүлэн', 'Б.Тэмүүлэнгийн', 'Б.Тэмүү']) {
    assert.equal(rankingMine(rowsOf(other), temuulen), -1, other);
  }
  // A given name of two words stands whole.
  const batErdene = { firstName: 'Бат-Эрдэнэ', lastName: 'Дорж' };
  assert.equal(rankingMine(rowsOf('Д.Бат-Эрдэнэ'), batErdene), 0);
  assert.equal(rankingMine(rowsOf('Д.Бат'), batErdene), -1);
  assert.equal(rankingMine(rowsOf('Бат Эрдэнэ'), batErdene), -1);
  assert.equal(rankingMine(rowsOf('Д.Эрдэнэ'), batErdene), -1);
  // Two letters where a sound is written with two.
  const bold = { firstName: 'Bold', lastName: 'Chuluun' };
  assert.equal(rankingMine(rowsOf('Ch.Bold'), bold), 0);
  assert.equal(rankingMine(rowsOf('C.Bold'), bold), 0);
  assert.equal(rankingMine(rowsOf('Chu.Bold'), bold), -1, 'three letters is no short form');
  assert.equal(rankingMine(rowsOf('Chuluun Bold'), bold), 0);
  // A father's name of one or two letters is never a short form of itself: it is the name whole.
  assert.equal(rankingMine(rowsOf('Bo Bold'), { firstName: 'Bold', lastName: 'Bo' }), 0);
  // ...and the first of a father's two words, whole, is not the short form of the two.
  assert.equal(rankingMine(rowsOf('Бо Болд'), { firstName: 'Болд', lastName: 'Бо Гүн' }), -1);
  assert.equal(rankingMine(rowsOf('Б.Болд'), { firstName: 'Болд', lastName: 'Бо Гүн' }), 0);
  // A shortened name is not read with a letter amiss: in the given name, or in the letters that stand for the father's.
  assert.equal(rankingMine(rowsOf('Б.Тэмүулэн'), temuulen), -1);
  assert.equal(rankingMine(rowsOf('Ат.Тэмүүлэн'), temuulen), -1, 'one letter from «Бат», and another name');
  assert.equal(rankingMine(rowsOf('Д.Тэмүүлэн'), { name: 'Б.Тэмүүлэн' }), -1, 'one letter from «Б», and another father');
  assert.equal(rankingMine(rowsOf('Б.Тэмүүлэн'), { name: 'Б.Тэмүүлэн' }), 0);
  // The short form is read against the father's name and the given name, each by itself: a record that holds the
  // two only as one name has no short form to be read by.
  assert.equal(rankingMine(rowsOf('Б.Тэмүүлэн'), { firstName: 'Тэмүүлэн', fullName: 'Бат Тэмүүлэн' }), -1);
  assert.equal(rankingMine(rowsOf('Б.Тэмүүлэн'), { lastName: 'Бат', fullName: 'Бат Тэмүүлэн' }), -1);
  assert.equal(rankingMine(rowsOf('Б.Тэмүүлэн'), { fullName: 'Бат Тэмүүлэн' }), -1);
  assert.equal(rankingMine(rowsOf('Тэмүүлэн Бат'), { firstName: 'Тэмүүлэн', fullName: 'Бат Тэмүүлэн' }), 0);
  // The shared rule by itself takes both for the member's name: it is meant for names written whole.
  assert.equal(nameMatches(nameKey('Ат.Тэмүүлэн'), [nameKey('Бат Тэмүүлэн')]), true);
  assert.equal(nameMatches(nameKey('Д.Тэмүүлэн'), [nameKey('Б.Тэмүүлэн')]), true);
});

test('the viewer\'s row: the surest reading decides, and only where it finds one row', () => {
  // The whole name before the shortened one.
  assert.equal(rankingMine(rowsOf('Б.Тэмүүлэн', 'Бат Тэмүүлэн'), temuulen), 1);
  // The whole name before the name with a letter amiss.
  assert.equal(rankingMine(rowsOf('Бат Тэмүулэн', 'Тэмүүлэн Бат'), temuulen), 1);
  // A letter amiss before the shortened one.
  assert.equal(rankingMine(rowsOf('Б.Тэмүүлэн', 'Бат Тэмүулэн'), temuulen), 1);
  // Two rows by one reading: neither.
  assert.equal(rankingMine(rowsOf('Б.Тэмүүлэн', 'Д.Сүрэн', 'Тэмүүлэн Б'), temuulen), -1);
  assert.equal(rankingMine(rowsOf('Бат Тэмүүлэн', 'Тэмүүлэн Бат'), temuulen), -1);
  // ...and a reading that found two is not passed over for a weaker one that found one.
  assert.equal(rankingMine(rowsOf('Бат Тэмүулэн', 'Бат Тэмүлэн', 'Б.Тэмүүлэн'), temuulen), -1);
});

test('the viewer\'s row: nobody', () => {
  const rows = rowsOf('Б.Тэмүүлэн', 'Бат Тэмүүлэн');
  for (const nobody of [null, undefined, {}, { id: 'u1' }, { username: 'Бат Тэмүүлэн' }, { firstName: 'Тэмүүлэн' }, { lastName: 'Бат' }, { firstName: '', lastName: '' }, { firstName: 7, lastName: ['Бат'] }, { name: 'Тэмүүлэн' }]) {
    assert.equal(rankingMine(rows, nobody), -1, JSON.stringify(nobody));
  }
  for (const none of [null, undefined, {}, 'rows', 7]) assert.equal(rankingMine(none, temuulen), -1);
  // What is no record at all.
  for (const nobody of [0, '', false, 7, 'Бат Тэмүүлэн', true, ['Бат', 'Тэмүүлэн'], () => 'Бат Тэмүүлэн']) assert.equal(rankingMine(rows, nobody), -1, String(nobody));
  assert.equal(rankingMine([], temuulen), -1);
  // Places that hold no row are passed over.
  assert.equal(rankingMine([null, 7, {}, { name: 12 }, { name: 'Бат Тэмүүлэн' }], temuulen), 4);
});

test('the viewer\'s row: the member\'s names are read as far as they are words', () => {
  const rows = rowsOf('Д.Сүрэн', 'Бат Тэмүүлэн', '7 Тэмүүлэн', '[object Object] Тэмүүлэн', 'Бат,Дорж Тэмүүлэн');
  // Something that cannot be turned into a word where a name should stand: no name, and nothing stops.
  const unsayable = JSON.parse('{"toString":1,"valueOf":2}');
  for (const place of ['firstName', 'lastName', 'fullName', 'name']) {
    assert.equal(rankingMine(rows, { ...temuulen, fullName: 'Бат Тэмүүлэн', [place]: unsayable }), 1, place);
    assert.equal(rankingMine(rows, { [place]: unsayable }), -1, place);
  }
  // A number, a list or a record there is no name either.
  assert.equal(rankingMine(rows, { firstName: 'Тэмүүлэн', lastName: 7 }), -1);
  assert.equal(rankingMine(rows, { firstName: 'Тэмүүлэн', lastName: { a: 1 } }), -1);
  assert.equal(rankingMine(rows, { firstName: 'Тэмүүлэн', lastName: ['Бат', 'Дорж'] }), -1);
  assert.equal(rankingMine(rows, { firstName: 'Тэмүүлэн', lastName: ['Бат'] }), -1);
  // A name on several lines is one name; one longer than a name is shown is read no further than that.
  assert.equal(rankingMine(rows, { firstName: ' Тэмүүлэн\n', lastName: '\tБат ' }), 1);
  const tail = `Бат Тэмүүлэн ${'я '.repeat(400000)}`;
  const began = Date.now();
  assert.equal(rankingMine(rowsOf(...Array.from({ length: 1000 }, (_, i) => `Тоглогч ${i}`)), { fullName: tail, name: tail, firstName: tail, lastName: tail }), -1);
  assert.ok(Date.now() - began < 1000, 'a name of any length takes no time to speak of');
});

test('the viewer\'s row in a ranking as it is read', () => {
  const first = mergeRankingUpload(null, [{ rank: 1, name: 'Д.Сүрэн', points: '300' }, { rank: 2, name: 'Б.Тэмүүлэн', points: '254' }], 1000);
  const second = mergeRankingUpload(first, [{ rank: 1, name: 'Б.Тэмүүлэн', points: '310,5' }, { rank: 2, name: 'Д.Сүрэн', points: '300' }], 2000);
  const read = soundRanking(second);
  const mine = rankingMine(read.rows, temuulen);
  assert.deepEqual(read.rows[mine], { place: 1, name: 'Б.Тэмүүлэн', points: '310.5', move: { dir: 'up', by: 1 } });
});
