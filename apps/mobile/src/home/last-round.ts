// «Сүүлийн тоглолт» on the home (01), worked out from the games alone so it
// can be tested without a phone: the newest game the member played in that
// has a hole on their card, with the strokes on it. V1's home has the same
// block (`lastRoundOf`) for the seven days a played game stays in its
// history; the app keeps it for as long as it is the last — the home was
// asked to hold something in the weeks with no game ahead.
//
// The score is the one the games list shows on a played game's row
// (play/list-model.ts: pastRow): the member's own card — in scramble and
// foursome their team's one ball — gross, and to par where the app holds the
// course's card. No net: the app works out no handicap of its own.
import { fmtToPar } from '@ubgolf/core/game-card';
import { gameStartMs, isGamePast } from '@ubgolf/core/game-time';
import { gameHoleCount } from '@ubgolf/core/strokes';
import type { Game } from '../data/games.ts';
import { plainDay, type Lang } from '../i18n/dates.ts';
import { formatLabel, type T } from '../play/list-model.ts';
import { roundOf } from '../play/scorecard-model.ts';
import { scoreTarget } from './home-model.ts';

export type LastRound = {
  /** The game: its card opens from the row. */
  id: string;
  /** The strokes on the member's card: «86». */
  total: string;
  location: string;
  /**
   * «5-р сарын 10 · Four-Ball · +14»: the day — with its year when that is
   * another one — the format when it is not plain stroke play, the strokes
   * to par where the course's card is held, and «12 нүх» at the end for a
   * card that was not entered to its last hole.
   */
  line: string;
};

/**
 * The member's last played game, or null: no game of theirs is over, or none
 * of those has a hole on their card. A game is theirs here when they are in
 * one of its flights — not for having made it, nor for waiting for a place.
 */
export function lastRound(
  games: Game[] | null | undefined,
  memberId: string | undefined,
  { now = Date.now(), t, lang = 'mn' }: { now?: number; t: T; lang?: Lang },
): LastRound | null {
  if (!memberId) return null;
  const over = (games || [])
    .filter(g => !!g && isGamePast(g, now) && scoreTarget(g, memberId) !== null)
    .map(g => ({ g, ms: gameStartMs(g) as number }))
    // A game whose day is no day counts as over (V1's rule), and cannot be the newest of anything.
    .filter(x => !isNaN(x.ms))
    .sort((a, b) => b.ms - a.ms);
  for (const { g, ms } of over) {
    const { line } = roundOf(g, memberId);
    if (!(line.thru > 0)) continue;
    return {
      id: g.id,
      total: String(line.total),
      location: String(g.location || '—'),
      line: [
        plainDay(ms, new Date(now), lang),
        formatLabel(g, t),
        line.toPar === null ? null : fmtToPar(line.toPar),
        line.thru < gameHoleCount(g) ? t('thruN', { n: line.thru }) : null,
      ].filter(Boolean).join(' · '),
    };
  }
  return null;
}
