// The kinds of thing a place of a record is held to by the files that read a
// record soundly (tournament-record.js, match-record.js) — one way of telling
// a number, a count, a handicap, so that the two readers cannot come apart
// on what one is.
//
// None of them turns what it is asked about into a word or a number: a map is
// told by what it is, and a number by being one or by its figures.

import { MOST_LETTERS } from './matchplay.js';

/** The furthest from nought a handicap is read. V1's form takes up to 54, a team's up to 72. */
export const MOST_HCP = 99;
/**
 * The furthest from nought a number is read that a page shows as it stands —
 * a flight's number, a match's, a total on a saved board. Four figures: no
 * count of strokes over four rounds comes near it.
 */
export const MOST_NUMBER = 9999;

export const isMap = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
/**
 * A number as a record is read to hold it: nought has no sign. What is
 * written «-0» is a nought that is kept apart from nought, and that some of
 * what writes a number out writes as «-0». Anything else as it is.
 */
export const plainNumber = (v) => (v === 0 ? 0 : v);
export const isWord = (v) => typeof v === 'string';
/** A word no longer than a key is: a tee time, a format, a flight's letter. */
export const isShort = (v) => typeof v === 'string' && v.length <= MOST_LETTERS;
/**
 * The longest a name is read: a player's, a team's, a line's, a partner's, a tournament's own. Two hundred
 * letters is more than any name a club writes; a longer one is read as no name, so that a name costs what a
 * name costs wherever it is matched, counted or shown.
 */
export const MOST_NAME_LETTERS = 200;
/** A name: a word, MOST_NAME_LETTERS letters at most. */
export const isName = (v) => typeof v === 'string' && v.length <= MOST_NAME_LETTERS;

/** A number, or one written out in figures: «12», «-3», «4.5». NaN for anything else. */
export const numberOf = (v) => (typeof v === 'number' ? v
  : typeof v === 'string' && /^\s*-?\d+(\.\d+)?\s*$/.test(v) ? Number(v) : NaN);

/** A whole number from 1 to `most`, as a number or written out. */
export const isCount = (most) => (v) => {
  const n = numberOf(v);
  return Number.isInteger(n) && n >= 1 && n <= most;
};
/** A number, or one written out, no further from nought than `most`. */
export const isWithin = (most) => (v) => Math.abs(numberOf(v)) <= most;
/** A number above nought and no larger than `most`. */
export const isUpTo = (most) => (v) => {
  const n = numberOf(v);
  return n > 0 && n <= most;
};

export const isHcp = isWithin(MOST_HCP);
/** What a line shows as it stands: a short word, or a number of four figures at most. */
export const isLabel = (v) => isShort(v) || (typeof v === 'number' && Math.abs(v) <= MOST_NUMBER);

/** Takes a place out of a copy when what it holds is not what it should be. */
export function keep(out, key, ok) {
  if (out[key] !== undefined && !ok(out[key])) delete out[key];
}
