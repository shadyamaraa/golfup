// What a database hands over, copied so that it can be read.
//
// A record is maps, lists, words, numbers and yes-or-no, and the rules read
// it on that footing: they turn a place into a number or a word, look
// something up under a key, go down a list. A copy made here is exactly
// that, and nothing else: the maps, the lists, the words, the numbers and
// the yes-or-noes that were handed over, each map with the entries that are
// its own — none of them under a name every object answers to (`toString`,
// `constructor`, `__proto__` …) — and nothing nested deeper than any record
// is. What a record cannot hold is left out, as though it were not there.
//
// It does not ask whether a place holds the *kind* of thing it should: that
// is for the reader of each record (tournament-record.js, match-record.js).
//
// Pure, and what it is given is not changed.

/** Deeper than this nothing is read. The database keeps nothing deeper than 32. */
export const MOST_DEEP = 40;

/** The last place a list has. */
const LAST_PLACE = 2 ** 32 - 2;

/** A list's place: «0», «1», «2» … written the one way a number is. */
const isPlace = (key) => {
  const i = Number(key);
  return Number.isInteger(i) && i >= 0 && i <= LAST_PLACE && String(i) === key;
};

/**
 * The copy. `undefined` for what a record cannot hold at all — a number that
 * is none, a function — and for what lies deeper than MOST_DEEP.
 *
 * A list keeps its places as they were, a gap where there was one; a place
 * that held what is left out is a gap too.
 */
export function soundCopy(v, deep = 0) {
  switch (typeof v) {
    case 'string':
    case 'boolean':
      return v;
    case 'number':
      return Number.isFinite(v) ? v : undefined;
    case 'object':
      break;
    default:
      return undefined;
  }
  if (v === null) return null;
  if (deep >= MOST_DEEP) return undefined;
  if (Array.isArray(v)) {
    const out = [];
    for (const key of Object.keys(v)) {
      if (!isPlace(key)) continue;
      const kept = soundCopy(v[key], deep + 1);
      if (kept !== undefined) out[key] = kept;
    }
    return out;
  }
  const out = {};
  for (const key of Object.keys(v)) {
    if (key in Object.prototype) continue;
    const kept = soundCopy(v[key], deep + 1);
    if (kept !== undefined) out[key] = kept;
  }
  return out;
}
