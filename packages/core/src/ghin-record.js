// What GHIN said of a member, as far as it can be read.
//
// The server reads GHIN and keeps what it said in two places that no app
// can write (functions/ghin.js, docs/ghin.md): ghin/{memberId} — the golfer
// and their Handicap Index — and ghinScores/{memberId} — the scores the
// index is worked out from, the ones posted since, and how the index moved
// over the last year. The rules that read them (ghin.js) take a record as
// it stands.
//
// Here each is copied for a page to read. Every place the page reads is
// held to the kind of thing it should hold — a day is a day of the
// calendar, a score a whole number of strokes, a name words on one line —
// and to the length the server keeps it at; a place that holds anything
// else is as though it were not there, and a place no page reads is not
// copied. What comes back has the shape the record is kept in, so the
// rules of ghin.js read it as they read the record itself, and a record
// made of what GHIN ordinarily says comes back, in those places, as it was.
//
// V1 reads the two records as they stand (src/app.js: renderProfile,
// mountGhinScores; src/ghin-scores.js; src/ghin-history.js) and is not
// rewired to this file. The V2 app runs it for the member's own page
// (member-profile.js, index-history.js).
//
// A third thing the server says is kept nowhere: who GHIN has under a
// number a member typed, asked before the number is saved (soundGolfer,
// for the app's settings).
//
// Pure: nothing here reads a clock or a database by itself, and what it is
// given is not changed.
import { ghinFor } from './ghin.js';
import { ghinNumberOf, handicapIndexOf, lineOf, LARGEST_INDEX } from './member-list.js';
import { isMap, plainNumber } from './record-kinds.js';

// ---- What a record may hold ----

/** A golfer's name as GHIN has it is shown no longer than this. */
export const MOST_GOLFER_NAME = 60;
/** The scores of a revision: twenty, and a few to spare (the server keeps as many). */
export const MOST_REVISION = 25;
/** The scores posted since the last revision (the server keeps as many). */
export const MOST_RECENT = 20;
/** The changes of the index over a year (the server keeps as many). */
export const MOST_HISTORY = 150;
/** A course's name, a tee's, a score's type and what GHIN says of a record it will not show: as long as the server keeps each. */
export const MOST_COURSE = 120;
export const MOST_TEE = 60;
export const MOST_TYPE = 4;
export const MOST_MESSAGE = 200;
/** No score is higher, whatever was played: three figures are all a row has room for. */
export const MOST_SCORE = 999;
/** No Score Differential, Course Rating or Slope Rating is further from nought than this. */
export const MOST_DIFFERENTIAL = 199;
/** A playing conditions calculation moves a day's differentials by a few strokes at the most. */
export const MOST_PCC = 9;

// A list's places are read no further than this, however long the list says it is.
const MOST_PLACES = 1000;
// A word that names something — a number, an environment, a score's own id — is no longer than a key.
const MOST_KEY = 64;
// The years a day of a scoring record can fall in.
const FIRST_YEAR = 1900;
const LAST_YEAR = 2199;

/** A number that is one. */
const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);

/** A short word, as it stands: a key, a name of an environment. '' for anything else. */
const keyOf = (v) => (typeof v === 'string' && v.length <= MOST_KEY ? v : '');

/**
 * A day as GHIN writes one — «2026-11-10», with or without a time after it —
 * where it is a day of the calendar: its first ten letters. '' for anything
 * else: a day that is none («2026-13-45»), a year no record is of.
 */
export function dayOf(v) {
  if (typeof v !== 'string' || v.length > MOST_KEY) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  if (!m) return '';
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (year < FIRST_YEAR || year > LAST_YEAR) return '';
  // A day that is none falls in another month than the one it names: «02-30» is the second of March, «13-01» a
  // January, «11-00» the last of October.
  return new Date(Date.UTC(year, month - 1, day)).getUTCMonth() === month - 1 ? m[0] : '';
}

/** A day («2026-11-10») in milliseconds, UTC; NaN for what is no day. */
export function dayAt(v) {
  const day = dayOf(v);
  return day ? Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))) : NaN;
}

/**
 * The places of a list as a database hands one over — a list, or a map of
 * its places where the list had gaps — in their order, the first `most` of
 * them. Nothing else is a list.
 */
function placesOf(v, most) {
  const out = [];
  if (Array.isArray(v)) {
    for (let i = 0; i < v.length && i < MOST_PLACES && out.length < most; i += 1) if (v[i] !== undefined && v[i] !== null) out.push(v[i]);
    return out;
  }
  if (!isMap(v)) return out;
  // A map of places: «0», «1», «2» …, of nine figures at the most — no list reaches further. An object lists such
  // keys before its others, in the order of their numbers.
  let places = 0;
  for (const key of Object.keys(v)) {
    if (places >= MOST_PLACES || out.length >= most) break;
    if (!/^(?:0|[1-9]\d{0,8})$/.test(key)) continue;
    places += 1;
    if (v[key] !== undefined && v[key] !== null) out.push(v[key]);
  }
  return out;
}

// ---- ghin/{memberId}: the golfer and their Handicap Index ----

/**
 * ghin/{memberId} as far as a page reads it, or null where there is no
 * record:
 *
 *   { number, found, name, hi, hiValue, lowHi, revDate, env, syncedAt }
 *
 * `number` is the GHIN number the record is about, as a word; `found` is
 * kept where it says yes or no; `name` is the golfer's as GHIN has it, on
 * one line; `hi` and `lowHi` are an index as GHIN writes one («12.3»,
 * «+1.2», «12.3M», «NH») or the number of one; `hiValue` is the number
 * behind the index, no further from nought than the largest there is;
 * `revDate` is a day. A place that holds anything else is not there.
 */
export function soundGhin(record) {
  if (!isMap(record)) return null;
  const out = {};
  const number = numberWord(record.number);
  if (number) out.number = number;
  if (record.found === true || record.found === false) out.found = record.found;
  const name = lineOf(record.name, MOST_GOLFER_NAME);
  if (name) out.name = name;
  const hi = handicapIndexOf(record.hi);
  if (hi !== undefined) out.hi = hi;
  if (isNumber(record.hiValue) && Math.abs(record.hiValue) <= LARGEST_INDEX) out.hiValue = plainNumber(record.hiValue);
  const lowHi = handicapIndexOf(record.lowHi);
  if (lowHi !== undefined) out.lowHi = lowHi;
  const revDate = dayOf(record.revDate);
  if (revDate) out.revDate = revDate;
  const env = keyOf(record.env);
  if (env) out.env = env;
  if (isNumber(record.syncedAt) && record.syncedAt > 0) out.syncedAt = record.syncedAt;
  return out;
}

/** A GHIN number as a record names it — a word or a number — as a word; '' for anything else. */
function numberWord(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  return keyOf(v);
}

// ---- A number looked up: who GHIN has under it ----

/** A golfer's club as GHIN has it is shown no longer than this. */
export const MOST_GOLFER_CLUB = 60;

/**
 * What the server answers when it is asked who GHIN has under a number
 * (`{ golfer, env }`; nothing is stored), as far as a page shows it — or
 * null where it names no golfer under the number that was asked:
 *
 *   { number, name, club, hi?, hiValue?, trial }
 *
 * `number` is the number that was asked, its figures; `name` and `club` are
 * the golfer's and their club's as GHIN has them, each on one line, '' where
 * there is none; `hi` is an index as GHIN writes one and `hiValue` the
 * number behind it, each there only where it is one; `trial` says the
 * answer came from GHIN's trial environment, which holds a copy of the real
 * data and not today's.
 *
 * An answer about another number than the one asked is no answer: a page
 * would say of the number in its form what GHIN said of another.
 */
export function soundGolfer(answer, asked) {
  const number = ghinNumberOf(asked);
  const golfer = isMap(answer) && isMap(answer.golfer) ? answer.golfer : null;
  if (!number || !golfer || !ghinFor({ ghinNumber: number }, { number: numberWord(golfer.number) })) return null;
  const out = { number, name: lineOf(golfer.name, MOST_GOLFER_NAME), club: lineOf(golfer.club, MOST_GOLFER_CLUB), trial: answer.env === 'staging' };
  const hi = handicapIndexOf(golfer.hi);
  if (hi !== undefined) out.hi = hi;
  if (isNumber(golfer.hiValue) && Math.abs(golfer.hiValue) <= LARGEST_INDEX) out.hiValue = plainNumber(golfer.hiValue);
  return out;
}

// ---- ghinScores/{memberId}: the scoring record ----

/** One score as far as it can be read, or null: a row with no day or no score is not a score. */
function scoreOf(row) {
  if (!isMap(row)) return null;
  const date = dayOf(row.date);
  if (!date || !Number.isInteger(row.score) || row.score < 1 || row.score > MOST_SCORE) return null;
  const out = { date, score: row.score, used: row.used === true };
  const id = keyOf(row.id);
  if (id) out.id = id;
  const within = (key, most) => { if (isNumber(row[key]) && Math.abs(row[key]) <= most) out[key] = plainNumber(row[key]); };
  within('diff', MOST_DIFFERENTIAL);
  // What the differential was before GHIN adjusted it means something only beside the differential.
  if (out.diff !== undefined) within('rawDiff', MOST_DIFFERENTIAL);
  if (row.holes === 9 || row.holes === 18) out.holes = row.holes;
  const words = (key, most) => { const line = lineOf(row[key], most); if (line) out[key] = line; };
  words('course', MOST_COURSE);
  words('tee', MOST_TEE);
  if (isNumber(row.rating) && row.rating > 0 && row.rating <= MOST_DIFFERENTIAL) out.rating = row.rating;
  if (isNumber(row.slope) && row.slope > 0 && row.slope <= MOST_DIFFERENTIAL) out.slope = row.slope;
  words('type', MOST_TYPE);
  if (Number.isInteger(row.pcc) && row.pcc !== 0 && Math.abs(row.pcc) <= MOST_PCC) out.pcc = row.pcc;
  if (row.exceptional === true) out.exceptional = true;
  if (row.penalty === true) out.penalty = true;
  return out;
}

/** The scores of a list, in its order: the first `most` that are scores. */
function scoresOf(v, most) {
  const out = [];
  // No more rows are looked at than a list this long could hold with every second one no score.
  for (const row of placesOf(v, most * 2)) {
    if (out.length >= most) break;
    const score = scoreOf(row);
    if (score) out.push(score);
  }
  return out;
}

/** GHIN's own figures of a record — how many scores, the lowest, the highest, the average — where each is a number a score can be. */
function statsOf(v) {
  if (!isMap(v)) return null;
  const out = {};
  if (Number.isInteger(v.count) && v.count > 0 && v.count <= 99999) out.count = v.count;
  for (const key of ['low', 'high', 'average']) if (isNumber(v[key]) && v[key] > 0 && v[key] <= MOST_SCORE) out[key] = v[key];
  return Object.keys(out).length ? out : null;
}

/**
 * One time the index changed, or null: { date, hi?, value? } — the day, the
 * index as GHIN writes it, the number behind it. An entry with no day, or
 * with neither an index written nor a number, says nothing.
 */
function changeOf(row) {
  if (!isMap(row)) return null;
  const date = dayOf(row.date);
  if (!date) return null;
  const out = { date };
  const written = handicapIndexOf(row.hi);
  if (typeof written === 'string' && written) out.hi = written;
  if (isNumber(row.value) && Math.abs(row.value) <= LARGEST_INDEX) out.value = plainNumber(row.value);
  return out.hi === undefined && out.value === undefined ? null : out;
}

/**
 * The times the index changed, in the list's order: of those that say
 * something, the last the server would keep — it lets the oldest go, so the
 * end of the line is the index now.
 */
function historyOf(v) {
  const out = [];
  for (const row of placesOf(v, MOST_PLACES)) {
    const change = changeOf(row);
    if (change) out.push(change);
  }
  return out.length > MOST_HISTORY ? out.slice(-MOST_HISTORY) : out;
}

/**
 * ghinScores/{memberId} as far as a page reads it, or null where there is
 * no record:
 *
 *   { number, env, syncedAt, visibility?, revision: [score], recent: [score],
 *     stats?, history?, message?, withheld? }
 *   score: { date, score, used, id?, diff?, rawDiff?, holes?, course?, tee?,
 *            rating?, slope?, type?, pcc?, exceptional?, penalty? }
 *   history: [{ date, hi?, value? }]
 *
 * `revision` and `recent` are always lists, of no more scores than the
 * server keeps — the first of a longer list, the newest as the server lists
 * them: a score has a day of the calendar and a whole number of strokes, and
 * whatever else it holds is a number, a line of words or a yes of the kind
 * that place holds. `history` is no longer than the server keeps it either,
 * the last of a longer list. `withheld` is there only as a yes:
 * the server stored no scores, the record being for the golfer's club only
 * and the member's number not proven theirs.
 */
export function soundGhinScores(record) {
  if (!isMap(record)) return null;
  const out = {};
  const number = numberWord(record.number);
  if (number) out.number = number;
  const env = keyOf(record.env);
  if (env) out.env = env;
  if (isNumber(record.syncedAt) && record.syncedAt > 0) out.syncedAt = record.syncedAt;
  if (record.visibility === 'everyone' || record.visibility === 'club') out.visibility = record.visibility;
  out.revision = scoresOf(record.revision, MOST_REVISION);
  out.recent = scoresOf(record.recent, MOST_RECENT);
  const stats = statsOf(record.stats);
  if (stats) out.stats = stats;
  const history = historyOf(record.history);
  if (history.length) out.history = history;
  const message = lineOf(record.message, MOST_MESSAGE);
  if (message) out.message = message;
  if (record.withheld === true) out.withheld = true;
  return out;
}
