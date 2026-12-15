// scripts/test-scorecard.mjs
// The printed score card's reports (#/scorecard/:gameId) and the rules they
// are ranked by, which the V2 app's Scorecard screen shares
// (packages/core/src/scorecard.js). The first tests hold V1's page to what it
// printed before the ranking moved to the shared module; the rest are the
// rules themselves.

globalThis.localStorage = {
  _v: { golfup_lang: 'en' },
  getItem(k) { return this._v[k] ?? null; },
  setItem(k, v) { this._v[k] = String(v); },
  removeItem(k) { delete this._v[k]; }
};

const { reportsHTML } = await import('../src/scorecard.js');
const { scoreCellStyle, CELL } = await import('../src/scorecard-grid.js');
const { holePar } = await import('../src/courses.js');
const { segSum, holeResult, reportEntry, rankReport, strokeReports } = await import('../packages/core/src/scorecard.js');

import test from 'node:test';
import assert from 'node:assert/strict';

const P = (id, name) => ({ id, name, joinedAt: 1 });
const SKY = 'Sky Resort Golf Club';
// A card as strokes over par, hole by hole: card(game, [1, 0, -1]) is a
// bogey, a par and a birdie on holes 1..3.
const card = (game, deltas) => ({
  holes: Object.fromEntries(deltas.map((d, i) => [i + 1, holePar(game, i + 1) + d]))
});
const level = (n, over = 0) => Array.from({ length: n }, (_, i) => (i < over ? 1 : 0));

// What a printed report says, table by table: its title and each row as
// "place name gross hcp net", with a star on the highlighted leader.
function printed(html) {
  const text = (s) => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  return html.split('<div style="font-weight:800;font-size:0.9rem;letter-spacing:0.03em;">').slice(1).map(part => {
    const title = text(part.slice(0, part.indexOf('</div>')));
    const body = part.slice(part.indexOf('<tbody>'), part.indexOf('</tbody>'));
    const rows = [...body.matchAll(/<tr([^>]*)>([\s\S]*?)<\/tr>/g)].map(([, attrs, tr]) => {
      const cells = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => text(m[1]));
      return (attrs.includes('background') ? '* ' : '') + cells.join(' | ');
    });
    return { title, rows };
  });
}

const base = { id: 'g1', location: SKY, holes: 'full18', course: { rating: 69.4, slope: 127, par: 72 } };
const eight = [
  P('p1', 'Бат'), P('p2', 'Дорж'), P('p3', 'Сараа'), P('p4', 'Тулга'),
  P('p5', 'Номин'), P('p6', 'Билгүүн'), P('p7', 'Энхээ'), P('p8', 'Ган'),
];
const game18 = {
  ...base,
  groups: [eight.slice(0, 4), eight.slice(4)],
  hcp: { p1: 9, p2: 17, p4: 14, p7: 11, p8: 12 },
  scores: {
    p1: card(base, level(18, 4)),                       // 76, HCP 9
    p2: card(base, level(18, 13)),                      // 85, HCP 17
    p3: card(base, level(18, 2)),                       // 74, no handicap anywhere
    p4: card(base, level(12, 6)),                       // twelve holes in
    // p5 has no card
    p6: card(base, level(18, 10)),                      // 82, handicap from the member's own record
    p7: card(base, level(9, 3)),                        // the front nine only, HCP 11 (6/5)
    p8: card(base, level(18, 7)),                       // 79, HCP 12: the same net as p1, a higher gross
  },
};
const users18 = { p6: { id: 'p6', firstName: 'Билгүүн', hcpIndex: 12.4 }, p3: { id: 'p3', username: 'saraa' } };

test('V1: the three printed reports of an 18-hole stroke-play game', () => {
  assert.deepEqual(printed(reportsHTML(game18, eight, users18)), [
    { title: 'Front 9 Net', rows: [
      '* 1 | Энхээ | 39 | 6 | 33',       // a lone front nine still wins the front nine
      '2 | Бат | 40 | 5 | 35',           // level on net with Тулга: the lower gross first
      '3 | Тулга | 42 | 7 | 35',
      '4 | Дорж | 45 | 9 | 36',
      '5 | Ган | 43 | 6 | 37',
      '6 | Билгүүн | 45 | 6 | 39',       // V1 reads this handicap off the member's record
      '7 | saraa | 38 |  | ',            // no handicap: after every net, by gross
    ] },
    { title: 'Back 9 Net', rows: [
      '* 1 | Ган | 36 | 6 | 30',
      '2 | Бат | 36 | 4 | 32',
      '3 | Билгүүн | 37 | 5 | 32',
      '4 | Дорж | 40 | 8 | 32',
      '5 | saraa | 36 |  | ',
      '6 | Тулга (3/9) | 13 | 7 | ',     // an unfinished nine has no net
    ] },
    { title: 'Overall 18 Net', rows: [
      '* 1 | Бат | 76 | 9 | 67',
      '2 | Ган | 79 | 12 | 67',
      '3 | Дорж | 85 | 17 | 68',
      '4 | Билгүүн | 82 | 11 | 71',
      '5 | saraa | 74 |  | ',
      '6 | Энхээ (9/18) | 39 | 11 | ',
      '7 | Тулга (12/18) | 55 | 14 | ',
    ] },
  ]);
});

test('V1: a nine-hole game prints one report', () => {
  const g = { ...base, holes: 'back9', groups: [eight.slice(0, 4)], hcp: { p1: 5, p2: 8 },
    scores: { p1: card({ ...base, holes: 'back9' }, level(9, 3)), p2: card({ ...base, holes: 'back9' }, level(9, 5)), p3: card({ ...base, holes: 'back9' }, level(4, 1)) } };
  assert.deepEqual(printed(reportsHTML(g, eight.slice(0, 4), {})), [
    { title: 'Net', rows: [
      '* 1 | Дорж | 41 | 8 | 33',        // the whole hand-entered handicap comes off the nine
      '2 | Бат | 39 | 5 | 34',
      '3 | Сараа (4/9) | 17 |  | ',
    ] },
  ]);
});

test('V1: no card at all prints no report', () => {
  assert.equal(reportsHTML({ ...base, groups: [eight.slice(0, 2)], scores: {} }, eight.slice(0, 2), {}), '');
});

// ---- The shared rules (packages/core/src/scorecard.js) ----

// V1's ranking as its page carried it until the rules moved to the shared
// module, kept here word for word as the yardstick.
function legacyReports(game, players, hcpOf) {
  const holeCount = !game?.holes || game.holes === 'full18' ? 18 : 9;
  const entry = (p, from, to, hcpPart) => {
    const { gross, thru } = segSum(game?.scores?.[p.id]?.holes, from, to);
    const len = to - from + 1;
    return { id: p.id, gross, thru, len, hcp: hcpPart, net: thru === len && typeof hcpPart === 'number' ? gross - hcpPart : null };
  };
  const ranked = (entries) => entries
    .filter(e => e.thru > 0)
    .sort((x, y) => {
      const g = (e) => e.thru < e.len ? 2 : e.net === null ? 1 : 0;
      return g(x) - g(y) || (x.net ?? x.gross) - (y.net ?? y.gross) || x.gross - y.gross || y.thru - x.thru;
    });
  const split = (h) => ({ front: Math.ceil(h / 2), back: Math.floor(h / 2) });
  if (holeCount === 18) {
    return [
      ranked(players.map(p => { const h = hcpOf(p); return entry(p, 1, 9, typeof h === 'number' ? split(h).front : null); })),
      ranked(players.map(p => { const h = hcpOf(p); return entry(p, 10, 18, typeof h === 'number' ? split(h).back : null); })),
      ranked(players.map(p => entry(p, 1, 18, hcpOf(p)))),
    ];
  }
  return [ranked(players.map(p => entry(p, 1, holeCount, hcpOf(p))))];
}

// A small generator with a seed, so a failing game can be found again.
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

test('the shared ranking is V1\'s, over 400 games made at random', () => {
  const rnd = seeded(20261207);
  const pick = (n) => Math.floor(rnd() * n);
  for (let round = 0; round < 400; round++) {
    const holes = ['full18', 'full18', 'front9', 'back9', undefined][pick(5)];
    const holeCount = !holes || holes === 'full18' ? 18 : 9;
    const players = Array.from({ length: 2 + pick(11) }, (_, i) => P(`m${i}`, `M${i}`));
    const scores = {}, hcps = {};
    for (const p of players) {
      // Mostly finished cards, some stopped part-way, some never started; scores
      // drawn from a narrow band so that nets and grosses tie often.
      const thru = [holeCount, holeCount, holeCount, pick(holeCount + 1), 0][pick(5)];
      if (thru) scores[p.id] = { holes: Object.fromEntries(Array.from({ length: thru }, (_, i) => [i + 1, 3 + pick(4)])) };
      const kind = pick(4);
      if (kind < 2) hcps[p.id] = pick(7) * 3 + pick(2);      // 0..19, odd and even
      else if (kind === 2) hcps[p.id] = null;
    }
    const game = { id: `r${round}`, location: SKY, holes, scores };
    const hcpOf = (p) => hcps[p.id];
    const mine = strokeReports(game, players, hcpOf)
      .map(r => r.rows.map(e => ({ id: e.player.id, gross: e.gross, thru: e.thru, len: e.len, hcp: e.hcp ?? null, net: e.net })));
    const theirs = legacyReports(game, players, hcpOf)
      .map(rows => rows.map(e => ({ ...e, hcp: e.hcp ?? null })));
    assert.deepEqual(mine, theirs, `game ${round} (${holes}, ${players.length} players)`);
  }
});

test('an 18-hole game is three contests, a nine-hole game one', () => {
  assert.deepEqual(strokeReports(game18, eight, () => null).map(r => [r.key, r.from, r.to]),
    [['front', 1, 9], ['back', 10, 18], ['overall', 1, 18]]);
  assert.deepEqual(strokeReports({ ...game18, holes: 'back9' }, eight, () => null).map(r => [r.key, r.from, r.to]),
    [['round', 1, 9]]);
  assert.deepEqual(strokeReports({ ...game18, holes: 'front9' }, [], () => null), [{ key: 'round', from: 1, to: 9, rows: [] }]);
});

test('an odd handicap puts its bigger half on the front nine', () => {
  const [front, back, overall] = strokeReports(game18, [eight[6], eight[0]], (p) => game18.hcp[p.id]);
  assert.deepEqual(front.rows.map(e => [e.player.id, e.hcp, e.net]), [['p7', 6, 33], ['p1', 5, 35]]);
  assert.deepEqual(back.rows.map(e => [e.player.id, e.hcp, e.net]), [['p1', 4, 32]]);
  assert.deepEqual(overall.rows.map(e => [e.player.id, e.hcp, e.net, e.thru]), [['p1', 9, 67, 18], ['p7', 11, null, 9]]);
});

test('a line counts its holes against par, and has a net only when finished off a handicap', () => {
  const g = { ...base, scores: { a: card(base, level(9, 3)), b: card(base, [1, 0, -1]) } };
  assert.deepEqual(reportEntry(g, P('a'), 1, 9, 6), { player: P('a'), gross: 39, thru: 9, len: 9, hcp: 6, toPar: 3, net: 33 });
  assert.deepEqual(reportEntry(g, P('a'), 1, 18, 12), { player: P('a'), gross: 39, thru: 9, len: 18, hcp: 12, toPar: 3, net: null });
  assert.deepEqual(reportEntry(g, P('a'), 1, 9, null), { player: P('a'), gross: 39, thru: 9, len: 9, hcp: null, toPar: 3, net: null });
  // Three holes in: a bogey, a par and a birdie stand level with their pars.
  assert.equal(reportEntry(g, P('b'), 1, 9, 4).toPar, 0);
  // No hole entered: nothing to hold against par.
  assert.deepEqual(reportEntry(g, P('c'), 1, 9, 4), { player: P('c'), gross: 0, thru: 0, len: 9, hcp: 4, toPar: null, net: null });
  // A course with no card in the app has no pars to read.
  const away = { location: 'Somewhere else', scores: { a: { holes: { 1: 5, 2: 4 } } } };
  assert.deepEqual(reportEntry(away, P('a'), 1, 9, 2), { player: P('a'), gross: 9, thru: 2, len: 9, hcp: 2, toPar: null, net: null });
  // A back-nine game's first hole is the course's tenth: par 4 here, where hole 1 is a par 5.
  const back9 = { ...base, holes: 'back9', scores: { a: { holes: { 1: 4 } } } };
  assert.equal(reportEntry(back9, P('a'), 1, 9, null).toPar, 0);
});

test('a card with no hole on it is left out of a ranking', () => {
  const rows = rankReport([
    { player: P('x'), gross: 0, thru: 0, len: 9, hcp: 3, net: null },
    { player: P('y'), gross: 40, thru: 9, len: 9, hcp: null, net: null },
  ]);
  assert.deepEqual(rows.map(e => e.player.id), ['y']);
  assert.deepEqual(rankReport(null), []);
});

test('a hole is called what the printed card colours it', () => {
  const names = { eagle: CELL.eagle, birdie: CELL.birdie, par: CELL.par, bogey: CELL.bogey, other: CELL.other };
  for (let par = 3; par <= 5; par++) {
    for (let strokes = 1; strokes <= 12; strokes++) {
      assert.equal(names[holeResult(strokes, par)], scoreCellStyle(strokes, par), `${strokes} on a par ${par}`);
    }
  }
  assert.deepEqual([1, 2, 3, 4, 5, 6, 9].map(n => holeResult(n, 4)), ['eagle', 'eagle', 'birdie', 'par', 'bogey', 'other', 'other']);
  // An empty cell, or a hole whose par is not known, is called nothing and printed plain.
  assert.equal(holeResult(null, 4), null);
  assert.equal(holeResult(4, null), null);
  assert.equal(scoreCellStyle(null, 4), CELL.par);
  assert.equal(scoreCellStyle(4, null), CELL.par);
});

test('a stretch of holes is summed over what was entered', () => {
  assert.deepEqual(segSum({ 1: 5, 2: 4, 9: 6, 10: 3 }, 1, 9), { gross: 15, thru: 3 });
  assert.deepEqual(segSum({ 1: 5, 2: 4, 9: 6, 10: 3 }, 10, 18), { gross: 3, thru: 1 });
  assert.deepEqual(segSum(undefined, 1, 9), { gross: 0, thru: 0 });
});
