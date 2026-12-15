// A member's Handicap Index over the last year, as a chart: apart from any
// screen.
//
// The data is the scoring record's `history` as ghin-record.js reads it
// (soundGhinScores): one entry each time the index changed. The index holds
// from one revision to the next, so the line is a step — flat until the day
// it was revised, and on to the day the record was read; a time with no
// index («NH») is a break in it. Marked on it: the index now (the end of
// the line), the lowest and the highest of the year.
//
// These are V1's rules (src/ghin-history.js, down to ghinHistoryNearest),
// written out again for the V2 app, which draws the chart with its own
// parts. V1 is not rewired to this file; scripts/test-index-history.mjs
// runs V1's beside it, and on a record read soundly the two answer alike,
// to the tenth of a pixel.
//
// Where the rules here are not V1's:
//   1. The history is read from a record read soundly, and from nothing
//      else: a day is a day of the calendar, an index a word as GHIN writes
//      one, the number behind it no further from nought than the largest
//      index there is. V1 takes the record as it stands.
//   2. The day the record was read counts only where it is a day a record
//      can be of: one after the year 2199 is no day, and the line then ends
//      at the last change.
//
// Pure: nothing here reads a clock, and what it is given is not changed.
import { dayAt } from './ghin-record.js';
import { isMap } from './record-kinds.js';

const DAY = 86400000;
// After this no record was read.
const LAST_MOMENT = Date.UTC(2200, 0, 1);

const round1 = (n) => Math.round(n * 10) / 10;

/** A number on the index's scale as it is written: 12, 10.5, and «+1» for one below zero. */
export function indexText(v) {
  const n = round1(v);
  return n < 0 ? `+${-n}` : String(n);
}

/**
 * What can be shown of a record's history: [{ date, hi, value, at }], oldest
 * first — the day, the index as GHIN displays it, the number behind it and
 * the day in milliseconds. A revision with no number («NH») is a time with
 * no index: it stays, its `value` null, as a break in the line — the index
 * before it did not go on. An entry with nothing written takes its number
 * as its word; a time with no index before the first one is left out. []
 * when the history has no number at all.
 */
export function historyPoints(record) {
  const history = isMap(record) && Array.isArray(record.history) ? record.history : [];
  const points = [];
  for (const r of history) {
    if (!isMap(r)) continue;
    const value = typeof r.value === 'number' && Number.isFinite(r.value) ? r.value : null;
    const hi = typeof r.hi === 'string' && r.hi !== '' ? r.hi : value == null ? '' : indexText(value);
    const at = dayAt(r.date);
    if (Number.isFinite(at) && hi !== '') points.push({ date: r.date.slice(0, 10), hi, value, at });
  }
  points.sort((a, b) => a.at - b.at);
  const first = points.findIndex(p => p.value != null);
  return first < 0 ? [] : points.slice(first);
}

/**
 * Which points are marked: { now, low, high } — the last, and the lowest and
 * the highest index (the latest of each, when it was reached more than once).
 * `now` is null when the history ends with no index: the last number is not
 * the index now. `low` and `high` are null when there is no number.
 */
export function historyMarks(points) {
  let low = null;
  let high = null;
  points.forEach((p, i) => {
    if (p.value == null) return;
    if (low == null || p.value <= points[low].value) low = i;
    if (high == null || p.value >= points[high].value) high = i;
  });
  const last = points.length - 1;
  return { now: last >= 0 && points[last].value != null ? last : null, low, high };
}

/** Round numbers from `lo` to `hi` — the widest set of at most `most`. */
export function niceTicks(lo, hi, most = 4) {
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return [];
  for (const step of [0.5, 1, 2, 5, 10, 20, 50]) {
    const out = [];
    // One more than there is room for is enough to know that this step is too fine.
    for (let k = Math.ceil(lo / step - 1e-9); k * step <= hi + 1e-9 && out.length <= most; k += 1) out.push(round1(k * step));
    if (out.length <= most) return out;
  }
  return [];
}

// So far apart, at least, are two months named under the chart (px).
const MONTH_GAP = 40;

/**
 * Where everything goes at a width. `opts`: { width, height?, until? } —
 * `until` is when the record was read (ms): the line runs on to that day.
 * null when there is nothing to draw: fewer than two numbers, or no time
 * between them.
 *
 * → { width, height, left, right, top, bottom,     the plot's frame
 *     xs, ys,                                     a point's place, by its index — y null for a time with no index
 *     path,                                       the step line, broken where there was no index
 *     marks: { now, low, high },                  indexes; low/high null when it is the last, now null when it ends with no index
 *     end: { x, y } | null,                       the end of the line — the index now, when there is one
 *     yTicks: [{ y, text }], xTicks: [{ x, month, year } | { x, day, anchor }] }
 */
export function historyLayout(points, opts = {}) {
  if (!Array.isArray(points)) return null;
  const values = points.filter(p => p.value != null).map(p => p.value);
  if (values.length < 2) return null;
  const last = points[points.length - 1];
  const from = points[0].at;
  const read = Number(opts.until);
  const until = read < LAST_MOMENT ? Math.floor(read / DAY) * DAY : NaN;
  const to = Math.max(last.at, Number.isFinite(until) ? until : 0);
  if (!(to > from)) return null;

  const width = Math.max(240, Math.round(Number(opts.width) || 320));
  const height = Math.round(Number(opts.height) || 176);
  // The frame: figures down the left, the index now past the right end, the months under it.
  const left = 30;
  const right = width - 40;
  const top = 6;
  const bottom = height - 22;
  const x = (at) => round1(left + (at - from) / (to - from) * (right - left));

  // The line keeps clear of the frame: room over the highest and under the
  // lowest for what is written there. An index that barely moved is not
  // blown up to fill the height: the scale spans a stroke at least.
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(max - min, 1);
  const ceiling = (max + min) / 2 + span / 2;
  const yHigh = top + 22;
  const yLow = bottom - 22;
  const perPx = span / (yLow - yHigh);
  const y = (v) => round1(yHigh + (ceiling - v) / perPx);

  const xs = points.map(p => x(p.at));
  const ys = points.map(p => (p.value == null ? null : y(p.value)));
  // Flat from each revision to the next; where the index was taken away the
  // line stops, and starts again where there is one.
  let path = '';
  let pen = false;
  points.forEach((p, i) => {
    if (p.value == null) { if (pen) path += `H${xs[i]}`; pen = false; return; }
    path += pen ? `H${xs[i]}V${ys[i]}` : `M${xs[i]},${ys[i]}`;
    pen = true;
  });
  if (pen && to > last.at) path += `H${right}`;

  const m = historyMarks(points);
  const marks = { now: m.now, low: m.low === m.now ? null : m.low, high: m.high === m.now ? null : m.high };

  // Round numbers down the side — none so near the foot of the frame that
  // its rule would read as a second one.
  const yTicks = niceTicks(ceiling - (bottom - yHigh) * perPx, ceiling + (yHigh - top) * perPx)
    .map(v => ({ y: y(v), text: indexText(v) }))
    .filter(k => k.y <= bottom - 8);

  // The months: each one's first day, as many as there is room to name —
  // every month, every second, every quarter… January always among them.
  const perMonth = (right - left) / ((to - from) / (DAY * 30.44));
  const every = [1, 2, 3, 6].find(n => n * perMonth >= MONTH_GAP) || 12;
  let xTicks = [];
  const start = new Date(from);
  for (let yr = start.getUTCFullYear(), mo = start.getUTCMonth(); ; mo += 1) {
    if (mo > 11) { mo = 0; yr += 1; }
    const at = Date.UTC(yr, mo, 1);
    if (at > to) break;
    if (at >= from && mo % every === 0) xTicks.push({ x: x(at), month: mo + 1, year: yr });
  }
  // Too short a time to name two months: the first day and the last instead.
  if (xTicks.length < 2) {
    const md = (at) => new Date(at).toISOString().slice(5, 10).replace('-', '.');
    xTicks = [{ x: left, day: md(from), anchor: 'start' }, { x: right, day: md(to), anchor: 'end' }];
  }

  const end = m.now == null ? null : { x: to > last.at ? right : xs[m.now], y: ys[m.now] };
  return { width, height, left, right, top, bottom, xs, ys, path, marks, end, yTicks, xTicks };
}

/** The point nearest to `px` across the chart: its index — the earlier of two as near. */
export function historyNearest(layout, px) {
  let best = 0;
  layout.xs.forEach((x, i) => { if (Math.abs(x - px) < Math.abs(layout.xs[best] - px)) best = i; });
  return best;
}
