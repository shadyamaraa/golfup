// «Форматын дүрэм» — a format's rulebook as the app draws it: on a
// tournament's «Мэдээлэл» tab (06, 06b) and on the page of a game played two
// a side (04).
//
// The words are the club's, kept once for V1 and the app
// (@ubgolf/core/mcup-rules: HTML, in Mongolian whatever the app's language —
// they are the rulebook's content, not the app's own words). V1 shows that
// HTML; @ubgolf/core/format-rules reads it into the parts below, and chooses
// whose rulebook is whose as V1 does. Nothing is rewritten here: an edit of
// the rulebook reaches both.
import { gameRules, tournamentRules } from '@ubgolf/core/format-rules';
import type { Game } from '../data/games.ts';
import type { Tournament } from '../data/tournaments.ts';

/** A stretch of a block's words, bold or not. A line break inside a block is a run of its own: `'\n'`. */
export type RulesRun = { readonly text: string; readonly bold: boolean };
/**
 * A paragraph ('text'), a line of a list ('item'), a worked example in its
 * box ('example') or the line a part is summed up in ('key'); `center` is the
 * key line set in the middle.
 */
export type RulesBlock = { readonly kind: 'text' | 'item' | 'example' | 'key'; readonly center: boolean; readonly runs: readonly RulesRun[] };
/** A part V1 keeps folded behind its title. */
export type RulesSection = { readonly title: string; readonly blocks: readonly RulesBlock[] };
/** A rulebook: what stands before the folded parts, and the folded parts in their order. */
export type RulesDoc = { readonly lead: readonly RulesBlock[]; readonly sections: readonly RulesSection[] };

/**
 * A tournament's rulebook: a cup's is the club's M Cup document, a plain
 * draw's the match play primer, a team event's its format's block. null for a
 * tournament of players each on their own ball. The same document every time
 * it is asked for, so a part that draws it is not drawn again for nothing.
 */
export const rulesOfTournament = (tn: Tournament): RulesDoc | null => tournamentRules(tn) as RulesDoc | null;

/** A game's rulebook: for a Scramble, a Four-Ball or a Foursome, a line that frames it for one tee group and the format's block. null for every other game. */
export const rulesOfGame = (game: Game): RulesDoc | null => gameRules(game) as RulesDoc | null;
