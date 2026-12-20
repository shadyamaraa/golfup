// «Миний статистик» — the member's own figures (the owner's ask of
// 2026-12-20: "toglogchiin overview statistic", in the place of the menu on
// the home, since the menu is one club's). Worked out from the games alone,
// whatever course they were played on: no club's own data, no server.
//
// A round here is a game that is over, that the member played in (they are
// in one of its flights), with their own card — a team's one ball (scramble,
// foursome) is the team's and not counted — entered to its last hole. A
// card not finished counts for nothing but its holes (`holes`).
//
// The app works out no handicap (the owner's rule): the Handicap Index® is
// GHIN®'s, shown by the screen beside these figures.
import { holePar } from '@ubgolf/core/courses';
import { isOneBallFormat } from '@ubgolf/core/game-formats';
import { gameStartMs, isGamePast } from '@ubgolf/core/game-time';
import { holeResult } from '@ubgolf/core/scorecard';
import { gameHoleCount } from '@ubgolf/core/strokes';
import type { Game } from '../data/games.ts';
import { scoreTarget } from '../home/home-model.ts';

/** How a hole went, as golf names it; an albatross or better counts with the eagles, a double bogey or worse is «other». */
export type HoleKind = 'eagle' | 'birdie' | 'par' | 'bogey' | 'other';
export const HOLE_KINDS: HoleKind[] = ['eagle', 'birdie', 'par', 'bogey', 'other'];

export type StatRound = {
  id: string;
  /** The game's start, for its day. */
  at: number;
  location: string;
  /** 18 or 9. */
  holeCount: number;
  /** The strokes on the member's card. */
  total: number;
  /** The strokes to the par of the holes played, where the course's card is held; else null. */
  toPar: number | null;
};

export type PlayerStats = {
  /** Rounds finished in the span, newest first. */
  rounds: StatRound[];
  /** Of them, the rounds of 18 holes. */
  full: number;
  /** The mean of the strokes of the 18-hole rounds, to one place; null with none. */
  average: number | null;
  /** The lowest 18-hole round (the earlier where two are level); null with none. */
  best: StatRound | null;
  /** The holes played in the span, finished rounds or not, whose par is known, counted by how they went. */
  holes: Record<HoleKind, number>;
  /** All of `holes` together. */
  holesCounted: number;
  /** The last 18-hole rounds, oldest first, at most LAST_ROUNDS: how the member's scores go. */
  last: StatRound[];
};

export const LAST_ROUNDS = 5;

/** The span asked for: a calendar year (by the phone's own calendar), or every game there has been. */
export type Span = { year: number } | 'all';

const strokesOf = (holes: Record<string, unknown> | undefined, n: number): number | null => {
  const s = Number(holes?.[n]);
  return Number.isInteger(s) && s > 0 && s < 30 ? s : null;
};

export function playerStats(games: Game[] | null | undefined, memberId: string | undefined, { now = Date.now(), span = 'all' as Span } = {}): PlayerStats {
  const holes: Record<HoleKind, number> = { eagle: 0, birdie: 0, par: 0, bogey: 0, other: 0 };
  const rounds: StatRound[] = [];
  if (memberId) {
    for (const g of games || []) {
      if (!g || !isGamePast(g, now) || scoreTarget(g, memberId) === null || isOneBallFormat(g)) continue;
      const at = gameStartMs(g) as number;
      if (isNaN(at)) continue;
      if (span !== 'all' && new Date(at).getFullYear() !== span.year) continue;
      const card = (g.scores as Record<string, { holes?: Record<string, unknown> }> | undefined)?.[memberId]?.holes;
      const holeCount = gameHoleCount(g);
      let total = 0, thru = 0, parSum = 0, parsKnown = true;
      for (let n = 1; n <= holeCount; n++) {
        const s = strokesOf(card, n);
        if (s === null) continue;
        total += s; thru += 1;
        const par = holePar(g, n) as number | null;
        if (par) parSum += par; else parsKnown = false;
        const kind = holeResult(s, par) as HoleKind | null;
        if (kind) holes[kind] += 1;
      }
      if (thru === holeCount && holeCount > 0) {
        rounds.push({ id: String(g.id), at, location: String(g.location || '—'), holeCount, total, toPar: parsKnown ? total - parSum : null });
      }
    }
  }
  rounds.sort((a, b) => b.at - a.at);
  const eighteen = rounds.filter(r => r.holeCount === 18);
  const average = eighteen.length ? Math.round((eighteen.reduce((sum, r) => sum + r.total, 0) / eighteen.length) * 10) / 10 : null;
  let best: StatRound | null = null;
  for (const r of eighteen) if (!best || r.total < best.total || (r.total === best.total && r.at < best.at)) best = r;
  return {
    rounds, full: eighteen.length, average, best, holes,
    holesCounted: HOLE_KINDS.reduce((sum, k) => sum + holes[k], 0),
    last: eighteen.slice(0, LAST_ROUNDS).reverse(),
  };
}

/** A share of the holes as a whole percent; «—» with no holes. */
export function shareText(count: number, of: number): string {
  return of > 0 ? `${Math.round((count / of) * 100)}%` : '—';
}

/** The years the member has a finished round in, newest first: the chips of the page. */
export function statYears(games: Game[] | null | undefined, memberId: string | undefined, now = Date.now()): number[] {
  const years = new Set(playerStats(games, memberId, { now }).rounds.map(r => new Date(r.at).getFullYear()));
  return [...years].sort((a, b) => b - a);
}
