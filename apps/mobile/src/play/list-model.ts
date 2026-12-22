// What the «Тоглох» tab's games list (03) shows, worked out from the data
// alone so it can be tested without a phone. Which games a member sees, the
// six filters and the three shelves are V1's rules, shared through
// @ubgolf/core/game-list; this file turns a game into the row the screen draws.
import { GAME_FILTERS, communityName, followedInGame, gameBuckets, gameCommunityIds, gameSeats, isFollowersOnly } from '@ubgolf/core/game-list';
import { isGameLive, isPlayerInGame } from '@ubgolf/core/game-time';
import { FORMAT_LABEL_KEY, gameFormat } from '@ubgolf/core/game-formats';
import { fmtToPar, groupsOf } from '@ubgolf/core/game-card';
import type { Game } from '../data/games.ts';
import type { Key } from '../i18n/index.ts';
import { storedName } from './names.ts';
import { roundOf } from './scorecard-model.ts';
import { heroRoster, type HeroFlight } from '../home/home-model.ts';

export type T = (key: Key, vars?: Record<string, string | number>) => string;
export type Filter = 'all' | 'mine' | 'community' | 'recommended' | 'joined' | 'following';
export type Viewer = { id: string; role?: string; communities?: unknown } | null | undefined;
export type Circle = { id: string; label: string };

const FILTER_LABEL: Record<Filter, Key> = {
  all: 'tabAll', mine: 'tabMine', community: 'tabCommunity',
  recommended: 'tabRecommended', joined: 'tabJoined', following: 'tabFollowing',
};
/** The six filters in the order the screen offers them (V1's order). */
export const FILTERS: { id: Filter; label: Key }[] = (GAME_FILTERS as Filter[]).map(id => ({ id, label: FILTER_LABEL[id] }));

export type Tag = 'live' | 'invite' | 'full' | 'open';
export type GameRow = { id: string; time: string; location: string; sub: string; locked: boolean; tag: Tag; count: string; seats: { taken: number; slots: number };
  /** Who plays, by flight, as Home's next-game card shows them (the owner's word of 2026-12-21). */
  roster: { flights: HeroFlight[]; waiting: number } };
export type PastRow = {
  id: string; date?: string; time: string; location: string; who: string; count: string;
  /** The member's own card, once they have a hole on it — in scramble and foursome their team's ball: gross and to par. */
  score: { total: number; toPar: string | null } | null;
  /** The card opens on the app's own screen, once the member has a hole on it. */
  card: boolean;
};
export type Feed = { days: { date: string; rows: GameRow[] }[]; past: PastRow[]; archive: PastRow[] };

type Ctx = { filter?: Filter; viewer: Viewer; follows?: Record<string, boolean> | null; circles?: Circle[]; now?: number; t: T };

/** The format's name, for a game that is not plain stroke play. */
export function formatLabel(game: Game, t: T): string | null {
  const f = gameFormat(game) as keyof typeof FORMAT_LABEL_KEY;
  return f === 'stroke' ? null : t(FORMAT_LABEL_KEY[f] as Key);
}

/**
 * Who a game is shown to, when that is not everyone: «Дагагчдад» for the
 * organiser's followers (the audience the V2 wizard offers), «Eagle,
 * Star-ийн гишүүдэд» for V1's circles. null for a game open to all.
 */
export function audienceLabel(game: Game, circles: Circle[] | undefined, t: T): string | null {
  const ids: string[] = gameCommunityIds(game);
  const parts = [
    isFollowersOnly(game) ? t('audienceFollowers') : null,
    ids.length ? t('audienceOf', { names: ids.map(id => communityName(id, circles)).join(', ') }) : null,
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : null;
}

/** The member's flight in a game of several: 1, 2, 3 … — null in a one-flight game or when they are not in one. */
export function flightOf(game: Game, memberId: string | undefined): number | null {
  const groups: { id?: string }[][] = groupsOf(game);
  if (!memberId || groups.length < 2) return null;
  const i = groups.findIndex(g => g.some(p => p.id === memberId));
  return i < 0 ? null : i + 1;
}

const isInvited = (game: Game, id: string | undefined) =>
  !!id && Array.isArray(game.invitedIds) && game.invitedIds.includes(id) && game.createdBy !== id && !isPlayerInGame(game, id);

const organiserLine = (game: Game, viewer: Viewer, t: T) =>
  (viewer && game.createdBy === viewer.id ? t('youOrganise') : storedName(game.creatorName) || '—');

const countOf = (game: Game) => { const s = gameSeats(game); return `${s.taken}/${s.slots}`; };

export function gameRow(game: Game, { viewer, follows, circles, now = Date.now(), t }: Ctx): GameRow {
  const id = viewer?.id;
  const invited = isInvited(game, id);
  const flight = flightOf(game, id);
  // How many players the member follows are in it: a reason to look at
  // someone else's game, and nothing new to the one who organised it.
  const followed = game.createdBy === id ? 0 : followedInGame(game, id, follows);
  const parts: (string | null)[] = invited
    ? [t('invitedYou', { name: storedName(game.creatorName) || '—' }), formatLabel(game, t)]
    : [
        organiserLine(game, viewer, t),
        flight ? t('flightN', { n: flight }) : null,
        followed > 0 ? t('followingHere', { n: followed }) : null,
        audienceLabel(game, circles, t),
        formatLabel(game, t),
      ];
  const tag: Tag = isGameLive(game, now) ? 'live' : invited ? 'invite' : gameSeats(game).free === 0 ? 'full' : 'open';
  return {
    id: game.id,
    time: String(game.time || ''),
    location: String(game.location || '—'),
    sub: parts.filter(Boolean).join(' · '),
    locked: !!game.isPrivate,
    tag,
    count: countOf(game),
    seats: (({ taken, slots }) => ({ taken, slots }))(gameSeats(game)),
    roster: heroRoster(game, id || ''),
  };
}

/**
 * How wide a game's card is on a day's shelf (03, the owner's word of
 * 2026-12-20: a day with more than one game scrolls sideways): the whole
 * width for a day's only game; else most of it, so the next card shows at
 * the edge and says there is more, and never wider than a card reads well.
 */
export const CARD_GAP = 10;
export function cardWidth(screen: number, games: number, pad = 16): number {
  const room = Math.max(0, screen - pad * 2);
  return games <= 1 ? room : Math.round(Math.min(room * 0.84, 320));
}

/** Which card a shelf scrolled to `x` shows first: the one its left edge is nearest. */
export const cardAt = (x: number, width: number, games: number): number =>
  Math.max(0, Math.min(games - 1, Math.round(x / (width + CARD_GAP))));

export function pastRow(game: Game, { viewer, t }: Ctx): PastRow {
  const line = viewer ? roundOf(game, viewer.id).line : null;
  const played = !!line && line.thru > 0;
  return {
    id: game.id,
    date: game.date,
    time: String(game.time || ''),
    location: String(game.location || '—'),
    who: organiserLine(game, viewer, t),
    count: countOf(game),
    score: line && played ? { total: line.total, toPar: line.toPar === null ? null : fmtToPar(line.toPar) } : null,
    card: played,
  };
}

/** The list as the screen draws it: day groups, the last 7 days, the archive. */
export function feed(games: Game[], ctx: Ctx): Feed {
  const { days, past, archive } = gameBuckets(games, { filter: ctx.filter || 'all', viewer: ctx.viewer, follows: ctx.follows, now: ctx.now ?? Date.now() }) as
    { days: [string, Game[]][]; past: Game[]; archive: Game[] };
  return {
    days: days.map(([date, list]) => ({ date, rows: list.map(g => gameRow(g, ctx)) })),
    past: past.map(g => pastRow(g, ctx)),
    archive: archive.map(g => pastRow(g, ctx)),
  };
}
