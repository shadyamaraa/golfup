// Handicap strokes in play — what a round is played off and where the strokes
// fall. Nothing here works a handicap OUT: that is handicap.js (V1 only; the
// V2 app works out no handicap of its own, docs/handicap-terms.md), which is
// why these three live apart — the V2 app can import this file and every
// format module that needs it without the calculation coming along.

// The WHS conversion of an index to the strokes for one tee.
export function courseHandicap(index, slope, rating, par) {
  if (index == null || !slope || !rating || !par) return null;
  return Math.round(index * (slope / 113) + (rating - par));
}

// Handicap strokes a player receives on one hole, allocated by stroke index:
// everyone gets floor(hcp/18) on every hole, and the remainder lands on the
// holes with the lowest (hardest) SI first.
export function strokesReceived(hcp, si) {
  if (!hcp || hcp < 0 || !si) return 0;
  return Math.floor(hcp / 18) + (si <= hcp % 18 ? 1 : 0);
}

// game.holes is 'full18' | 'back9' (older games may miss it → 18).
export function gameHoleCount(game) {
  return !game?.holes || game.holes === 'full18' ? 18 : 9;
}
