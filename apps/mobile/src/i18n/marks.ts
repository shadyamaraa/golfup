// The World Handicap System™ and USGA® marks, spelled one way everywhere
// (USGA «Terminology and Marks Usage Guide», docs/handicap-terms.md).
// A screen shows the full mark, with its symbol, the first time it names it;
// after that on the same screen the bare term (or the short form) will do.
// The marks stay in English in the Mongolian app too: a mark is never
// translated, abbreviated other than as listed, pluralized or made possessive.

export const MARK = {
  handicapIndex: 'Handicap Index®',
  hiShort: 'H.I.™',
  lowHandicapIndex: 'Low Handicap Index™',
  lowHiShort: 'Low H.I.™',
  scoreDifferential: 'Score Differential™',
  diffShort: 'Diff.™',
  courseHandicap: 'Course Handicap™',
  playingHandicap: 'Playing Handicap™',
  courseRating: 'Course Rating™',
  slopeRating: 'Slope Rating™',
  ghin: 'GHIN®',
  ghinNumber: 'GHIN® number',
  whs: 'World Handicap System™',
  usga: 'USGA®',
} as const;

// The terms without their symbol, for a second mention on the same screen.
export const TERM = {
  handicapIndex: 'Handicap Index',
  scoreDifferential: 'Score Differential',
  courseHandicap: 'Course Handicap',
  playingHandicap: 'Playing Handicap',
  courseRating: 'Course Rating',
  slopeRating: 'Slope Rating',
  ghin: 'GHIN',
} as const;

/**
 * The marks of one page: each is written in full, with its symbol, where
 * the page first names it, and bare after that (docs/handicap-terms.md,
 * rule 1). A page is put together from its top down, so the first asking
 * for a mark is its first mention.
 */
export function marksOf() {
  const named = new Set<string>();
  return (name: keyof typeof TERM): string => {
    if (named.has(name)) return TERM[name];
    named.add(name);
    return MARK[name];
  };
}
export type Marks = ReturnType<typeof marksOf>;

/**
 * A Handicap Index as the guide writes it: one decimal place, '+' when better than scratch.
 * An index the Handicap Committee has set is written by GHIN with a letter after it («12.3M»):
 * the letter stays where GHIN put it.
 */
export function formatHandicapIndex(value: unknown): string {
  // A word or a number: anything else is none.
  if (typeof value !== 'string' && typeof value !== 'number') return '—';
  const s = String(value).trim();
  if (/^nh$/i.test(s)) return 'NH';
  // «12.3M»: the figures as any index is written, and the one letter after them.
  const lettered = /^([+-]?\d{1,2}(?:\.\d)?)([A-Za-z])$/.exec(s);
  if (lettered) return `${formatHandicapIndex(lettered[1])}${lettered[2].toUpperCase()}`;
  // A word is a number only where it is written as one: a blank word is none, and so are «0x10», «1e1» and «.5».
  const n = typeof value === 'number' ? value : /^[+-]?\d+(?:\.\d+)?$/.test(s) ? Number(s.replace(/^\+/, '')) : NaN;
  if (!Number.isFinite(n)) return '—';
  // GHIN writes a plus index as '+1.2' (or as a negative number): either way, '+1.2'.
  const plus = s.startsWith('+') || n < 0;
  // Nought has no sign, however it comes to be written «0.0».
  const figures = Math.abs(n).toFixed(1);
  return `${plus && figures !== '0.0' ? '+' : ''}${figures}`;
}

/** A Course Handicap™ or Playing Handicap™: a whole number, '+' when better than zero. */
export function formatWholeHandicap(value: unknown): string {
  const n = Number(value);
  if (value == null || value === '' || !Number.isFinite(n)) return '—';
  const r = Math.round(Math.abs(n));
  return n < 0 && r !== 0 ? `+${r}` : String(r);
}
