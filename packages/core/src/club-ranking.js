// The club's ranking as a member reads it, apart from any screen: the list
// an admin uploads from a spreadsheet — a place, a name and points on each
// row — how each row moved since the ranking before it, and which row is
// the viewer's own.
//
// V1's pages carry these rules inline (src/app.js: renderRankingPage,
// rankingRowHTML, rankingDeltaHTML, formatRankingPoints) — V1 is not rewired
// to this file. The V2 app runs it, and scripts/test-club-ranking.mjs keeps
// V1's own lines beside it. What an upload saves, and which ranking the
// places before are taken from, is ranking.js's (mergeRankingUpload), which
// V1's admin page runs: this file only reads what that saved.
//
// Where the rules here are not V1's:
//   1. The record is read as far as it can be. The rows are the list's
//      places in their order — or, where the list comes back as numbered
//      places and not as a list (the database hands it over so once most of
//      it was taken out by hand), those in the order of their numbers; a
//      thousand rows at most. A place that holds no record is no row, and
//      neither is a record with no name. A name is words on one line, cut
//      to sixty letters. V1 takes the list as the record has it.
//   2. A row's place is a whole number from 1 to 9,999, as a number or
//      written out. A row with anything else there stands in the list with
//      no place and no movement. V1 takes the place as the record has it.
//   3. Points are written with one figure after the point where they are a
//      number written plainly — «254», «65.66667», «65,7» — however many
//      figures stand after the point: a sheet that keeps an average as a
//      number hands «65.66666667» over. They are shown as they stand where
//      they are any other word of twelve letters at most; a longer word is
//      not shown in part, and anything else is none. A comma with three
//      figures after it may mark a thousand — a sheet that shows its
//      numbers so hands «1,234» over — so such a word is left as it stands.
//      V1 reads a number off the front of whatever is there: «1,234» and
//      «1,234.5» read «1.2» with it, and «12 оноо хасагдсан» reads «12.0».
//   4. How a row moved is said against the place it held before, where the
//      record holds one that is a place. A row that holds none is new — in
//      a ranking where some row holds one. Where no row does there was no
//      ranking before this one to be new against, and nothing is said. V1
//      marks every row of a first ranking as new.
//   5. The viewer's own row is found by name, for the list names people and
//      holds no member (rankingMine). V1 has no such row.
//
// Kept as V1 has them: the rows stand in the order the upload saved them,
// two rows on one place as they are; a row that held place 5 and holds 3 has
// moved up two; points that are none leave their place empty.
//
// Pure: nothing here reads a clock or a database by itself, and what it is
// given is not changed.
import { MOST_NAME, lineOf } from './member-list.js';
import { isMap, numberOf } from './record-kinds.js';
import { nameMatches, userNameKeys } from './tournament-sheet.js';

// ---- What the record may hold ----

/** More rows than this are not listed: the first of them. */
export const MOST_RANKED = 1000;
/** The largest place a row holds. */
export const MOST_PLACE = 9999;
/** The longest a word is shown where the points stand. */
export const MOST_POINTS_WORD = 12;
/** Points further from nought than this are none. */
export const MOST_POINTS = 9999999;

// A list's places are read no further than this, however long the list is.
const MOST_PLACES = 4000;
/** The last moment a calendar has. */
const LAST_MOMENT = 8.64e15;

/** A place on the list — a whole number from 1 to MOST_PLACE, as a number or written out; null for anything else. */
const placeOf = (v) => {
  const n = numberOf(v);
  return Number.isInteger(n) && n >= 1 && n <= MOST_PLACE ? n : null;
};

/** A moment a calendar has, as a number or written out in figures; null for anything else. */
const momentOf = (v) => {
  const n = numberOf(v);
  return n > 0 && n <= LAST_MOMENT ? n : null;
};

/**
 * The list's places in their order: a list's own, or — where the database
 * hands the list back as numbered places — those in the order of their
 * numbers. Anything else has none.
 */
function placesOf(list) {
  if (Array.isArray(list)) return list.length > MOST_PLACES ? list.slice(0, MOST_PLACES) : list;
  if (!isMap(list)) return [];
  const numbers = Object.keys(list).filter(k => /^(?:0|[1-9]\d{0,5})$/.test(k)).map(Number).sort((a, b) => a - b);
  return numbers.slice(0, MOST_PLACES).map(n => list[String(n)]);
}

// ---- Points ----

// A number written plainly: figures, a sign before them, and after a point or a comma the parts of a whole. A comma
// with exactly three figures after it may mark a thousand and is no such number. The parts are as many as a sheet
// writes: one that keeps an average as a number hands «65.66666667» over (V1's upload stores a cell as the sheet
// shows it), and a number written out in full has seventeen figures at most.
const PLAIN_NUMBER = /^[+-]?\d{1,7}(?:\.\d{1,20}|,(?:\d{1,2}|\d{4,20}))?$/;
// More letters than a word is shown with, however far apart they stand — told from the first of them, so that a word
// of any length is read no further than the letter that is one too many.
const TOO_LONG = new RegExp(`^(?:\\s*\\S){${MOST_POINTS_WORD + 1}}`, 'u');

/**
 * Points as a row shows them (V1: formatRankingPoints). A number, or one
 * written plainly with a point or a comma, takes one figure after the point:
 * «254.0», «65.7». A word that is no such number is shown as it stands, on
 * one line, where it has twelve letters at most, and not at all where it has
 * more: part of it could read as other points. '' for anything else, and for
 * none.
 */
export function pointsText(v) {
  let n;
  if (typeof v === 'number') n = v;
  else if (typeof v === 'string') {
    const word = v.trim();
    if (!PLAIN_NUMBER.test(word)) {
      if (TOO_LONG.test(word)) return '';
      // On one line, as a name is.
      const shown = word.replace(/\s+/g, ' ');
      return Array.from(shown).length <= MOST_POINTS_WORD ? shown : '';
    }
    n = Number(word.replace(',', '.'));
  } else return '';
  if (!Number.isFinite(n) || Math.abs(n) > MOST_POINTS) return '';
  const figures = Math.abs(n).toFixed(1);
  // Less than nought only where it still is once rounded: «−0.0» is no points anybody has.
  return n < 0 && Number(figures) !== 0 ? `−${figures}` : figures;
}

// ---- The list ----

/**
 * How a row stands against the place it held before: up or down and by how
 * many places, the same place, or new to the list. null where nothing is to
 * be said: the row has no place, or it holds no place it had before and is
 * not known to be new.
 */
function moveOf(place, before, isNew) {
  if (place === null) return null;
  if (before !== null) {
    if (before > place) return { dir: 'up', by: before - place };
    if (before < place) return { dir: 'down', by: place - before };
    return { dir: 'same', by: 0 };
  }
  return isNew ? { dir: 'new', by: 0 } : null;
}

/**
 * ranking/ as far as it can be read: when it was uploaded (`updatedAt`, a
 * moment, or null) and its rows in the order they are kept — each with its
 * `place` (a number, or null for none), its `name`, its `points` as they are
 * shown ('' for none) and its `move`: { dir: 'up' | 'down' | 'same' | 'new',
 * by } or null (moveOf).
 */
export function soundRanking(raw) {
  const out = { updatedAt: null, rows: [] };
  if (!isMap(raw)) return out;
  out.updatedAt = momentOf(raw.updatedAt);
  const places = placesOf(raw.entries);
  const read = [];
  for (let i = 0; i < places.length && read.length < MOST_RANKED; i += 1) {
    const e = places[i];
    if (!isMap(e)) continue;
    const name = lineOf(e.name, MOST_NAME);
    if (!name) continue;
    const held = e.prevRank;
    read.push({
      place: placeOf(e.rank),
      name,
      points: pointsText(e.points),
      before: placeOf(held),
      // Nothing kept of a place before: the upload leaves it out for a name the ranking before did not hold.
      unheld: held === undefined || held === null,
    });
  }
  // There was a ranking before this one where some row holds its place in it.
  const known = read.some(r => r.before !== null);
  out.rows = read.map(r => ({ place: r.place, name: r.name, points: r.points, move: moveOf(r.place, r.before, r.unheld && known) }));
  return out;
}

// ---- The viewer's own row ----

// The marks a letter is written with over or under it, which a name is told apart without (tournament-sheet.js: nameKey).
const MARKS = new RegExp(`[${String.fromCharCode(0x300)}-${String.fromCharCode(0x36f)}]`, 'g');

/**
 * A name's words as two names are held against each other, in the order
 * they stand: in small letters, without the marks over them, and with a
 * dot, a comma, an apostrophe or a hyphen read as the space between two
 * words. The same reading as tournament-sheet.js's nameKey, which puts the
 * words in order and joins them.
 */
export function nameWords(name) {
  if (typeof name !== 'string') return [];
  return name
    .toLowerCase()
    .normalize('NFD').replace(MARKS, '')
    .replace(/[.,'’`\-]/g, ' ')
    .split(/\s+/).filter(Boolean);
}

/**
 * Whether a row's words are the member's name the way a list shortens one:
 * the given name whole, and of the father's name its first letter or two —
 * «Б.Тэмүүлэн», «Ба. Тэмүүлэн», «Тэмүүлэн Б».
 */
function isShortened(words, family, given) {
  if (!family.length || !given.length || words.length !== given.length + 1) return false;
  const left = words.slice();
  for (const word of given) {
    const at = left.indexOf(word);
    if (at < 0) return false;
    left.splice(at, 1);
  }
  const letters = left[0];
  return letters.length <= 2 && letters.length < family[0].length && family[0].startsWith(letters);
}

/**
 * The member's names as far as their record holds words there, each on one
 * line and no longer than a name is shown — as the members' list reads a
 * member's names (member-list.js: soundMembers). Anything else in a name's
 * place is no name: the record is the database's, and may hold anything.
 */
const namesOf = (viewer) => ({
  firstName: lineOf(viewer.firstName, MOST_NAME),
  lastName: lineOf(viewer.lastName, MOST_NAME),
  fullName: lineOf(viewer.fullName, MOST_NAME),
  name: lineOf(viewer.name, MOST_NAME),
});

/**
 * Which row is the viewer's own: its place in `rows`, or -1 for none.
 *
 * The list names people and holds no member, so the name is all there is to
 * go by — as on a board's line that carries no id (tournament-list.js:
 * isMine). A row is the viewer's by one of three readings, the surest first:
 *   - its name is the member's two names whole, in either order, however
 *     capitals, dots and hyphens stand in it (nameKey), in any spelling the
 *     app holds for the member (tournament-sheet.js: userNameKeys);
 *   - the same with one letter of one word amiss (nameMatches) — for a
 *     row that writes its names whole. A row with a word of one or two
 *     letters is a shortened name, and a letter amiss in so short a word is
 *     another name: «Ат.Тэмүүлэн» is not «Бат Тэмүүлэн», nor «Д.Тэмүүлэн»
 *     «Б.Тэмүүлэн»;
 *   - the name shortened as a list shortens one (isShortened).
 * The surest reading that finds any row decides, and only where it finds
 * exactly one: of two rows that could both be the member's, neither is.
 *
 * A name is not a member. Two members whose names are written the same on
 * the list are both shown its row as their own — the one it is not too,
 * where the other is not on the list.
 *
 * The member's own names are read as far as they are words (namesOf): a
 * record that holds something else where a name should stand names nobody
 * by it, and stops nothing.
 *
 * @param {{ name: string }[]} rows soundRanking().rows
 * @param {{ firstName?: unknown, lastName?: unknown, fullName?: unknown, name?: unknown }|null|undefined} viewer
 */
export function rankingMine(rows, viewer) {
  if (!viewer || !Array.isArray(rows)) return -1;
  const names = namesOf(viewer);
  const keys = userNameKeys(names);
  const family = nameWords(names.lastName);
  const given = nameWords(names.firstName);
  if (!keys.length) return -1;
  const found = [[], [], []];
  rows.forEach((row, i) => {
    const words = nameWords(row?.name);
    // One word is too little to tell anybody by.
    if (words.length < 2) return;
    const key = words.slice().sort().join(' ');
    if (keys.includes(key)) found[0].push(i);
    else if (words.every(word => word.length > 2) && nameMatches(key, keys)) found[1].push(i);
    else if (isShortened(words, family, given)) found[2].push(i);
  });
  for (const reading of found) {
    if (reading.length) return reading.length === 1 ? reading[0] : -1;
  }
  return -1;
}
