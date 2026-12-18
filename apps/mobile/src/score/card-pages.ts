// Which nine of the flight's card is in sight under the rows of score entry
// (09 · src/score/flight-card.tsx): the card's two nines stand side by side
// on a track that slides under a finger, as V1's scorer has them
// (src/flight-grid.js). Kept apart from the card so that it can be tested
// without a phone.

/** The page a hole is on, as the game numbers it: the back nine's from hole 10 when the card has two. */
export const pageOfHole = (pages: number, hole: number) => (pages > 1 && hole > 9 ? 1 : 0);

/**
 * The page in sight on a track of `pages` pages, each `wide`, slid `offset`
 * from where its first page stands whole: the page nearest to it, so that the
 * dots change as a slide passes its middle. A track pulled past either end —
 * an iPhone lets a finger do that — is on the page at that end, and one whose
 * width nobody can say yet is on its first.
 */
export const pageAt = (offset: number, wide: number, pages: number): number => {
  if (!(wide > 0) || !(pages > 1) || !Number.isFinite(offset)) return 0;
  return Math.max(0, Math.min(pages - 1, Math.round(offset / wide)));
};
