// The tournaments the home (01) shows, under the invitations: the block the
// design draws as «ШУУД», V1's strip over its home page. Which tournaments,
// in what order and how many are V1's rule (tnFeaturedList), shared through
// @ubgolf/core/tournament-list (tnFeatured): what is being played, then what
// begins within two weeks, then what ended in the last three days, three at
// most, and none the admin keeps off the home screen.
//
// Each is the row the tournaments list (03b) draws for it — its mark, its
// line of when, where and how many, who leads or who won, a cup's score and
// the member's own place — so a tournament reads the same on the home and in
// the list (src/play/tournaments-model.ts: tournamentRow).
import { tnFeatured, tnState } from '@ubgolf/core/tournament-list';
import { userNameKeys } from '@ubgolf/core/tournament-sheet';
import type { Tournament } from '../data/tournaments.ts';
import type { Lang } from '../i18n/dates.ts';
import type { T } from '../play/list-model.ts';
import { tournamentRow, type State, type TournamentRow, type Viewer } from '../play/tournaments-model.ts';

type Ctx = { viewer: Viewer; now: number; t: T; lang?: Lang };

/**
 * The home's tournaments, as rows. Nothing while the list has not come
 * (`all` null): the home shows no block for it then, and does not wait on it.
 */
export function homeTournaments(all: Tournament[] | null, { viewer, now, t, lang = 'mn' }: Ctx): TournamentRow[] {
  if (!all) return [];
  const keys: string[] = userNameKeys(viewer);
  return (tnFeatured(all, now) as Tournament[])
    .map(tn => tournamentRow(tn, tnState(tn, now) as State, { viewer, t, lang }, keys));
}
