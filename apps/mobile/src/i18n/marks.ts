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

/** A Handicap Index as the guide writes it: one decimal place, '+' when better than scratch. */
export function formatHandicapIndex(value: unknown): string {
  if (value == null || value === '') return '—';
  const s = String(value).trim();
  if (/^nh$/i.test(s)) return 'NH';
  const n = Number(s.replace(/^\+/, ''));
  if (!Number.isFinite(n)) return '—';
  // GHIN writes a plus index as '+1.2' (or as a negative number): either way, '+1.2'.
  const plus = s.startsWith('+') || n < 0;
  return `${plus && n !== 0 ? '+' : ''}${Math.abs(n).toFixed(1)}`;
}

/** A Course Handicap™ or Playing Handicap™: a whole number, '+' when better than zero. */
export function formatWholeHandicap(value: unknown): string {
  const n = Number(value);
  if (value == null || value === '' || !Number.isFinite(n)) return '—';
  const r = Math.round(Math.abs(n));
  return n < 0 && r !== 0 ? `+${r}` : String(r);
}
