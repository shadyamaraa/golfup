// A place on the board that moved says so beside it for a few seconds, on a
// tournament's score entry (10) — as V1's flight page does. Which cards
// moved, and by how much, is the shared rule (@ubgolf/core/tournament-score:
// placeMoves); this keeps the places of the reading before, and the time.
import { useEffect, useRef, useState } from 'react';
import { placeMoves } from '@ubgolf/core/tournament-score';

/** For this long a move is shown (V1: four seconds). */
export const MOVE_SHOWN_MS = 4000;

const NONE: ReadonlyMap<string, number> = new Map();

/**
 * By how many places each card — or pair — has just moved: above zero is up
 * the board. Empty on the first reading, and again MOVE_SHOWN_MS after the
 * last move. `lines`: the places of the reading on the screen
 * (tournament-score-model.ts: placeLines); the same list while the reading is
 * the same.
 */
export function usePlaceMoves(lines: { pid: string; place: { rank: number } | null }[] | null): ReadonlyMap<string, number> {
  const before = useRef<Map<string, number> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [moves, setMoves] = useState(NONE);
  useEffect(() => {
    if (!lines) return;
    const now = placeMoves(before.current, lines) as { ranks: Map<string, number>; moves: Map<string, number> };
    before.current = now.ranks;
    if (!now.moves.size) return;
    setMoves(now.moves);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMoves(NONE), MOVE_SHOWN_MS);
  }, [lines]);
  useEffect(() => () => clearTimeout(timer.current), []);
  return moves;
}
