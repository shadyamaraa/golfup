// packages/core/src/index-history.js — a member's Handicap Index over the
// last year as a chart, apart from any screen. These are V1's rules
// (src/ghin-history.js, down to ghinHistoryNearest) written out again for
// the V2 app, and V1 is not rewired to them: so V1's own file is run here
// beside the shared one, and on a record read soundly (ghin-record.js) the
// two are held to answer alike — every point, every mark, the line and
// every figure beside it, at any width. Then the two places where the
// shared rules are not V1's.
//
// Nothing here touches a database, and nothing is drawn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { soundGhinScores } from '../packages/core/src/ghin-record.js';
import { historyLayout, historyMarks, historyNearest, historyPoints, indexText, niceTicks } from '../packages/core/src/index-history.js';
import {
  ghinHistoryLayout, ghinHistoryMarks, ghinHistoryNearest, ghinHistoryPoints, indexText as v1IndexText, niceTicks as v1NiceTicks,
} from '../src/ghin-history.js';

const DAY = 86400000;
const at = (y, m, d, h = 0) => Date.UTC(y, m - 1, d, h);
const rev = (date, value, hi = value.toFixed(1)) => ({ date, hi, value });
// No index for a while: GHIN writes «NH», with no number behind it.
const nh = (date) => ({ date, hi: 'NH' });
/** A scoring record as it is read for a page, of this history. */
const read = (history, syncedAt) => soundGhinScores({ number: '12345678', env: 'staging', syncedAt, history });

// V1's own example: down two strokes, then back up one — 12.0 → 10.0 → 11.0, read on the 31st.
const HISTORY = [rev('2026-01-01', 12), rev('2026-01-11', 10), rev('2026-01-21', 11)];
const RECORD = read(HISTORY, at(2026, 1, 31, 15));
const POINTS = historyPoints(RECORD);

/** A source of numbers that gives the same ones every run. */
function numbers(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A history as the server might keep one: a few changes or many, days near or far apart, with times of no index in it. */
function someHistory(rnd) {
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const count = pick([0, 1, 2, 2, 3, 3, 4, 5, 8, 12, 20, 40]);
  let day = at(pick([2024, 2025, 2026]), 1 + Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 28));
  let value = Math.round((rnd() * 60 - 6) * 10) / 10;
  const out = [];
  for (let i = 0; i < count; i += 1) {
    const date = new Date(day).toISOString().slice(0, 10);
    const kind = rnd();
    if (kind < 0.12) out.push(nh(date));
    else if (kind < 0.2) out.push({ date, value });                                           // nothing written: the number alone
    else if (kind < 0.26) out.push({ date: `${date}T00:00:00`, hi: value < 0 ? `+${(-value).toFixed(1)}` : value.toFixed(1), value });
    else if (kind < 0.3) out.push({ date, hi: `${Math.abs(value).toFixed(1)}M`, value });     // changed by the committee
    else out.push(rev(date, value, value < 0 ? `+${(-value).toFixed(1)}` : value.toFixed(1)));
    // The next change: the same day now and then, the next day, some weeks on, or most of a year.
    day += pick([0, 1, 1, 7, 14, 14, 30, 45, 90, 300]) * DAY;
    value = Math.max(-9.9, Math.min(54, Math.round((value + pick([0, 0.1, -0.1, 0.4, -0.7, 1.3, -2.2, 5, -5])) * 10) / 10));
  }
  // Not always oldest first, as a list put together by hand might not be.
  return rnd() < 0.2 ? out.reverse() : out;
}

test('the shared rules give V1\'s own example the answers V1\'s test holds it to', () => {
  assert.deepEqual(POINTS, [
    { date: '2026-01-01', hi: '12.0', value: 12, at: at(2026, 1, 1) },
    { date: '2026-01-11', hi: '10.0', value: 10, at: at(2026, 1, 11) },
    { date: '2026-01-21', hi: '11.0', value: 11, at: at(2026, 1, 21) },
  ]);
  assert.deepEqual(historyMarks(POINTS), { now: 2, low: 1, high: 0 });
  // 370 wide: thirty days over 300px — ten to a day; 104px from the highest to the lowest.
  const L = historyLayout(POINTS, { width: 370, until: RECORD.syncedAt });
  assert.deepEqual([L.width, L.height, L.left, L.right, L.top, L.bottom], [370, 176, 30, 330, 6, 154]);
  assert.deepEqual([L.xs, L.ys], [[30, 130, 230], [28, 132, 80]]);
  assert.equal(L.path, 'M30,28H130V132H230V80H330');
  assert.deepEqual([L.marks, L.end], [{ now: 2, low: 1, high: 0 }, { x: 330, y: 80 }]);
  assert.deepEqual(L.yTicks, [{ y: 132, text: '10' }, { y: 80, text: '11' }, { y: 28, text: '12' }]);
  assert.deepEqual(L.xTicks, [{ x: 30, day: '01.01', anchor: 'start' }, { x: 330, day: '01.31', anchor: 'end' }]);
  assert.deepEqual([0, 30, 79, 80, 81, 180, 181, 400].map(px => historyNearest(L, px)), [0, 0, 0, 0, 1, 1, 2, 2]);
  // A width is a whole number of pixels, and never under 240; with none, 320.
  assert.deepEqual([historyLayout(POINTS, { width: 300.6 }).width, historyLayout(POINTS, { width: 120 }).width, historyLayout(POINTS).width], [301, 240, 320]);
  assert.equal(historyLayout(POINTS, { width: 370, height: 200 }).bottom, 178);
  assert.deepEqual([12, 10.5, 0, -1, -2.5, 9.96].map(indexText), ['12', '10.5', '0', '+1', '+2.5', '10']);
  assert.deepEqual([niceTicks(9.58, 12.42), niceTicks(10, 11.5), niceTicks(3, 31), niceTicks(10.1, 10.4)], [[10, 11, 12], [10, 10.5, 11, 11.5], [10, 20, 30], []]);
});

test('a time with no index is a break in the line, and at its end nothing is the index now', () => {
  const gap = historyPoints(read([nh('2025-12-01'), rev('2026-01-01', 12), nh('2026-01-11'), rev('2026-01-21', 11)]));
  // Not before the first index: there the line has not begun.
  assert.deepEqual(gap.map(p => [p.date, p.hi, p.value]), [['2026-01-01', '12.0', 12], ['2026-01-11', 'NH', null], ['2026-01-21', '11.0', 11]]);
  const L = historyLayout(gap, { width: 370, until: at(2026, 1, 31) });
  assert.equal(L.path, 'M30,28H130M230,132H330');
  assert.deepEqual([L.xs, L.ys, L.marks, L.end], [[30, 130, 230], [28, null, 132], { now: 2, low: null, high: 0 }, { x: 330, y: 132 }]);
  const ended = historyPoints(read([rev('2026-01-01', 12), rev('2026-01-11', 11), nh('2026-01-21')]));
  const E = historyLayout(ended, { width: 370, until: at(2026, 1, 31) });
  assert.equal(E.path, 'M30,28H130V132H230');
  assert.deepEqual([E.marks, E.end, historyMarks(ended)], [{ now: null, low: 1, high: 0 }, null, { now: null, low: 1, high: 0 }]);
  // Nothing to draw: no number, one number, or no time between two.
  assert.deepEqual(historyPoints(read([nh('2026-01-01'), nh('2026-02-01')])), []);
  for (const none of [[], [rev('2026-01-01', 12)], [rev('2026-01-01', 12), nh('2026-02-01')], [rev('2026-01-01', 12), rev('2026-01-01', 11)]]) {
    assert.equal(historyLayout(historyPoints(read(none)), { width: 370 }), null, JSON.stringify(none));
  }
  // … but one number and the day it was read are not two numbers either.
  assert.equal(historyLayout(historyPoints(read([rev('2026-01-01', 12)])), { width: 370, until: at(2026, 3, 1) }), null);
  assert.equal(historyLayout('x', { width: 370 }), null);
});

test('on a record read soundly the shared rules and V1\'s answer alike: points, marks, the line and every figure', () => {
  const rnd = numbers(20261210);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  let drawn = 0;
  let empty = 0;
  let broken = 0;
  for (let run = 0; run < 4000; run += 1) {
    const history = someHistory(rnd);
    const last = history.reduce((most, r) => Math.max(most, Date.parse(r.date.slice(0, 10))), 0);
    // Read the day of the last change, days or months after it, before it, or with no day kept.
    const syncedAt = pick([undefined, last + 1, last + 5 * 3600000, last + DAY, last + 9 * DAY, last + 40 * DAY, last + 200 * DAY, last - 30 * DAY, at(2026, 12, 10, 21)]);
    const record = read(history, syncedAt > 0 ? syncedAt : undefined);
    const points = historyPoints(record);
    assert.deepEqual(points, ghinHistoryPoints(record), `run ${run}: points`);
    assert.deepEqual(historyMarks(points), ghinHistoryMarks(points), `run ${run}: marks`);
    const opts = { width: pick([undefined, 120, 240, 280, 311.5, 320, 358, 370, 390, 600, 1024, '358']), height: pick([undefined, 120, 176, 200]), until: record.syncedAt };
    if (rnd() < 0.1) delete opts.until;
    const layout = historyLayout(points, opts);
    assert.deepEqual(layout, ghinHistoryLayout(points, opts), `run ${run}: layout ${JSON.stringify(opts)}`);
    if (!layout) { empty += 1; continue; }
    drawn += 1;
    if (layout.ys.includes(null)) broken += 1;
    for (const px of [-50, 0, layout.left, (layout.left + layout.right) / 2, layout.right, layout.width, 5000, rnd() * layout.width]) {
      assert.equal(historyNearest(layout, px), ghinHistoryNearest(layout, px), `run ${run}: nearest ${px}`);
    }
  }
  // The runs were of every kind: most with a line, many with none, some with a break in it.
  assert.ok(drawn > 1500 && empty > 500 && broken > 200, `${drawn} drawn, ${empty} with nothing to draw, ${broken} broken`);
});

test('indexText and niceTicks answer as V1\'s do', () => {
  const rnd = numbers(19);
  for (let run = 0; run < 3000; run += 1) {
    const v = Math.round((rnd() * 120 - 60) * 100) / 100;
    assert.equal(indexText(v), v1IndexText(v), String(v));
    const lo = Math.round((rnd() * 140 - 70) * 100) / 100;
    const hi = lo + [0, 0.05, 0.4, 1, 1.5, 3, 7, 20, 61, 130, -1][Math.floor(rnd() * 11)];
    const most = [undefined, 1, 2, 4, 6][Math.floor(rnd() * 5)];
    assert.deepEqual(niceTicks(lo, hi, most), v1NiceTicks(lo, hi, most), `${lo} to ${hi}, ${most} at most`);
  }
});

// ---- Where the shared rules are not V1's ----

test('not V1\'s, 1: the history is read from a record read soundly, and from nothing else', () => {
  // The list as a database gives it back when it has gaps: a map of its places. Read soundly it is a list again.
  const stored = { history: { 0: rev('2026-01-20T05:00:00', -1.2, '+1.2'), 2: rev('2026-03-05', 0.4) } };
  assert.equal(ghinHistoryPoints(stored).length, 2, 'V1 takes the map as it stands');
  assert.deepEqual(historyPoints(stored), [], 'no list, no history');
  assert.deepEqual(historyPoints(soundGhinScores(stored)).map(p => [p.date, p.hi, p.value]), [['2026-01-20', '+1.2', -1.2], ['2026-03-05', '0.4', 0.4]]);
  // A day that is none, an index further from nought than any is, a word no index is written as: gone before a point is made of them.
  const wrong = { history: [rev('2026-01-01', 12), rev('2026-02-30', 11), rev('2026-03-01', 99), { date: '2026-03-02', hi: 'twelve', value: 12.5 }, { date: '2026-03-03', hi: 12 }, rev('2026-04-01', 10)] };
  assert.deepEqual(historyPoints(soundGhinScores(wrong)).map(p => [p.date, p.hi, p.value]), [
    ['2026-01-01', '12.0', 12], ['2026-03-02', '12.5', 12.5], ['2026-04-01', '10.0', 10],
  ]);
  // (V1 makes a point of each of them: a thirtieth of February, an index of ninety-nine, «twelve».)
  assert.equal(ghinHistoryPoints(wrong).length, 6);
  // An entry is a map with a day and an index. One with nothing written and no number makes no point and no break in
  // the line; a number that is none is no number; an index that is no word is written from its number; a day with its
  // time is the day.
  const odd = { history: [
    rev('2026-01-01', 12), Object.assign([], rev('2026-01-05', 13)), { date: '2026-01-10' }, { date: '2026-01-15', value: NaN }, { date: '2026-01-20', value: Infinity },
    { date: '2026-02-01T09:30:00', hi: 11.5, value: 11.5 }, { date: '2026-02-10', hi: '', value: -0.5 }, rev('2026-03-01', 10),
  ] };
  assert.deepEqual(historyPoints(odd).map(p => [p.date, p.hi, p.value, p.at]), [
    ['2026-01-01', '12.0', 12, at(2026, 1, 1)], ['2026-02-01', '11.5', 11.5, at(2026, 2, 1)], ['2026-02-10', '+0.5', -0.5, at(2026, 2, 10)], ['2026-03-01', '10.0', 10, at(2026, 3, 1)],
  ]);
  // Whatever stands where a history should, the shared rules make no point of it and throw nothing.
  const refuses = { toString() { throw new Error('no word'); }, valueOf() { throw new Error('no number'); } };
  for (const history of [undefined, null, 'x', 7, true, {}, { 0: rev('2026-01-01', 12) }, [null, 'x', 7, [], [rev('2026-01-01', 12)]], [{ date: refuses, hi: refuses, value: refuses }], [{ date: 20260101, hi: '12.0', value: 12 }]]) {
    assert.deepEqual(historyPoints({ history }), [], JSON.stringify(history ?? null));
  }
  for (const record of [undefined, null, 'x', 7, [], [rev('2026-01-01', 12)], () => ({ history: HISTORY })]) assert.deepEqual(historyPoints(record), []);
});

test('not V1\'s, 2: a record read after the year 2199 was read on no day — the line ends at the last change', () => {
  const ends = historyLayout(POINTS, { width: 370 });
  assert.equal(ends.path, 'M30,28H180V132H330V80');
  for (const until of [Date.UTC(2200, 0, 1), 8.64e15, 1e300, Infinity, NaN, 'x', undefined, null, -Infinity]) {
    assert.deepEqual(historyLayout(POINTS, { width: 370, until }), ends, String(until));
  }
  // The last day there is: the line runs on to it, and the months are still counted.
  const far = historyLayout(POINTS, { width: 370, until: Date.UTC(2199, 11, 31, 23) });
  assert.deepEqual(far, ghinHistoryLayout(POINTS, { width: 370, until: Date.UTC(2199, 11, 31, 23) }));
  assert.deepEqual([far.end.x, far.xs[2] < 31, far.xTicks.length > 2], [330, true, true]);
  // Read before the first change, or long before: the day counts for nothing, as in V1.
  for (const until of [0, -1e15, at(2025, 1, 1)]) {
    assert.deepEqual(historyLayout(POINTS, { width: 370, until }), ends, String(until));
    assert.deepEqual(ghinHistoryLayout(POINTS, { width: 370, until }), ends, String(until));
  }
});

test('niceTicks: ends that are no numbers give no figures, and a range of any width is done at once', () => {
  for (const [lo, hi] of [[NaN, 10], [10, NaN], [-Infinity, 10], [10, Infinity], [-Infinity, Infinity], ['x', 10], [undefined, undefined]]) assert.deepEqual(niceTicks(lo, hi), [], `${lo} to ${hi}`);
  const started = process.hrtime.bigint();
  assert.deepEqual(niceTicks(-1e15, 1e15), []);
  assert.deepEqual(niceTicks(0, 1e300), []);
  assert.deepEqual(niceTicks(0, 250), [0, 50, 100, 150, 200].slice(0, 0), 'more than four at the widest step: none');
  assert.ok(Number(process.hrtime.bigint() - started) / 1e6 < 100);
  // A chart too low for its own frame has no scale: nothing is written down its side, and nothing hangs.
  const flat = historyLayout(POINTS, { width: 370, height: 72 });
  assert.deepEqual([flat.yTicks, flat.xs], [[], [30, 180, 330]]);
  // A size given in parts of a pixel is drawn to the whole pixel.
  const part = historyLayout(POINTS, { width: 369.6, height: 120.6 });
  assert.deepEqual([part.width, part.height, part.bottom], [370, 121, 99]);
});

test('the chart is the same whatever clock the machine keeps: a month begins, and a day is named, by the calendar', () => {
  // A year from the first of January — every second month is named — and V1's example, too short to name two.
  const year = [rev('2026-01-01', 12), rev('2026-03-01', 11), rev('2026-07-15', 10.5), rev('2026-12-01', 10)];
  const drawn = () => [
    historyLayout(historyPoints(read(year)), { width: 370, until: at(2026, 12, 31, 12) }),
    historyLayout(POINTS, { width: 370, until: RECORD.syncedAt }),
  ];
  // Where this test's clock can be moved, it is moved west and east of every member; where it cannot, the lines
  // before the loop hold all the same.
  const was = process.env.TZ;
  try {
    const [months, days] = drawn();
    assert.deepEqual(months.xTicks.map(k => [k.month, k.year]), [1, 3, 5, 7, 9, 11].map(month => [month, 2026]));
    assert.deepEqual([months.xTicks[0].x, months.xs[0], months.end.x], [30, 30, 330]);
    assert.deepEqual(days.xTicks, [{ x: 30, day: '01.01', anchor: 'start' }, { x: 330, day: '01.31', anchor: 'end' }]);
    for (const zone of ['Pacific/Pago_Pago', 'America/New_York', 'UTC', 'Asia/Ulaanbaatar', 'Pacific/Kiritimati']) {
      process.env.TZ = zone;
      assert.deepEqual(drawn(), [months, days], zone);
    }
  } finally {
    if (was === undefined) delete process.env.TZ; else process.env.TZ = was;
  }
});

test('what the rules are given is not changed', () => {
  const freeze = (v) => { if (v && typeof v === 'object') { Object.freeze(v); Object.values(v).forEach(freeze); } return v; };
  const record = freeze(read(HISTORY, at(2026, 1, 31, 15)));
  const points = freeze(historyPoints(record));
  const layout = freeze(historyLayout(points, freeze({ width: 370, until: record.syncedAt })));
  assert.equal(historyNearest(layout, 100), 1);
  assert.deepEqual(historyMarks(points), { now: 2, low: 1, high: 0 });
});
