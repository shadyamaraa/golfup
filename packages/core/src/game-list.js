// The games list: which games a member is shown, under which filter, and in
// what order. Moved out of src/app.js (the home feed's rules) so the V2 mobile
// app's «Тоглох» tab shows a member exactly the games V1 shows them. Pure:
// the viewer, who they follow and the clock are passed in.

import { ARCHIVE_AFTER_MS, gameStartMs, isGamePast, isPlayerInGame, ensureArray, ensureGroups } from './game-time.js';
import { flightCountOf } from './game-roster.js';

// ---- Circles (communities) ----

// The circles every install knows. Admins add more under circles/ in the
// database; communityOptions() puts the two together.
export const BUILTIN_COMMUNITIES = [
  { id: 'club', label: 'Club', type: 'club' },
  { id: 'eagle', label: 'Eagle', type: 'club' },
  { id: 'jci', label: 'JCI', type: 'club' },
  { id: 'khan_bogd', label: 'Khan Bogd', type: 'club' },
  { id: 'soyombo', label: 'Soyombo', type: 'club' },
  { id: 'star', label: 'Star', type: 'club' },
  { id: 'vista', label: 'Vista', type: 'club' },
  { id: 'zaan_terelj', label: 'Zaan Terelj', type: 'club' },
  { id: 'samraajid', label: 'Самраажид', type: 'circle' },
  { id: 'bulaa', label: 'Булаа', type: 'interest' },
  { id: 'petit_bulaa', label: 'Petit Bulaa', type: 'interest' },
  { id: 'senior', label: 'Сениор', type: 'interest' },
  { id: 'women', label: 'Эмэгтэйчүүд', type: 'interest' }
];

// Built-in circles first, then the admin-added ones that are whole (an id and
// a label) and do not shadow a built-in.
export function communityOptions(custom) {
  const seen = new Set(BUILTIN_COMMUNITIES.map(c => c.id));
  const extra = ensureArray(custom).filter(c => c && c.id && c.label && !seen.has(c.id));
  return [...BUILTIN_COMMUNITIES, ...extra];
}

/**
 * A circle's name; an id nobody knows reads as itself.
 * @param {string} id
 * @param {{ id: string, label: string }[]} [options] the circles to look in: communityOptions()
 */
export function communityName(id, options = BUILTIN_COMMUNITIES) {
  return options.find(c => c.id === id)?.label || id;
}

export function userCommunityIds(user) {
  return Array.isArray(user?.communities) ? user.communities : [];
}

// The circles a game is shown to: the list, or the single circle older games
// carry. 'all' is not a circle — it means no limit.
export function gameCommunityIds(game) {
  if (Array.isArray(game?.targetCommunities)) return game.targetCommunities.filter(id => id && id !== 'all');
  if (game?.targetCommunity && game.targetCommunity !== 'all') return [game.targetCommunity];
  return [];
}

// ---- Who sees a game ----

// A game made in the V2 app is shown to every member («Public») or only to
// the members who follow its organiser («Followers», the owner's decision of
// 2026-11-29). The second is this field on the game; a game without it is
// shown as it always was.
export const AUDIENCE_FOLLOWERS = 'followers';
export const isFollowersOnly = (game) => game?.audience === AUDIENCE_FOLLOWERS;

// Admin and marshal see every game. A member sees their own (made, playing or
// waiting), the ones they are invited to, and — unless the game is for the
// invited only — every game with no circle on it or with a circle they are in.
// A game for the organiser's followers is shown to those who follow them:
// `follows` is the viewer's follows/{id} record ({ id: true }); without it
// such a game stays hidden, never the other way round.
export function canSeeGame(game, viewer, follows) {
  if (!game || !viewer) return false;
  if (viewer.role === 'admin' || viewer.role === 'marshal') return true;
  if (game.createdBy === viewer.id || isPlayerInGame(game, viewer.id)) return true;
  if (Array.isArray(game.invitedIds) && game.invitedIds.includes(viewer.id)) return true;
  if (game.isPrivate) return false;
  if (isFollowersOnly(game) && !follows?.[game.createdBy]) return false;
  const gameCommunities = gameCommunityIds(game);
  if (gameCommunities.length === 0) return true;
  const userCommunities = userCommunityIds(viewer);
  return gameCommunities.some(id => userCommunities.includes(id));
}

// How much a game is worth suggesting to this member: a shared circle, an
// organiser they follow, a game they are part of, a course named after one of
// their circles. `follows` is the member's follows/{id} record ({ id: true }).
export function recommendationScore(game, viewer, follows) {
  if (!game || !viewer) return 0;
  let score = 0;
  const userCommunities = userCommunityIds(viewer);
  if (gameCommunityIds(game).some(id => userCommunities.includes(id))) score += 40;
  if (follows?.[game.createdBy]) score += 25;
  if (game.createdBy === viewer.id || isPlayerInGame(game, viewer.id)) score += 15;
  if (game.location && userCommunities.some(id => game.location.toLowerCase().includes(id.toLowerCase()))) score += 10;
  return score;
}

// ---- Filters ----

// The feed's six filters, in the order the screen offers them. 'joined' is
// shown as «Уригдсан»: a game the member plays in but did not make.
export const GAME_FILTERS = ['all', 'mine', 'community', 'recommended', 'joined', 'following'];

export function matchesGameFilter(game, filter, viewer, follows) {
  if (!canSeeGame(game, viewer, follows)) return false;
  if (filter === 'mine') return game.createdBy === viewer?.id || isPlayerInGame(game, viewer?.id);
  if (filter === 'community') return gameCommunityIds(game).some(id => userCommunityIds(viewer).includes(id));
  if (filter === 'recommended') return recommendationScore(game, viewer, follows) > 0;
  if (filter === 'joined') return game.createdBy !== viewer?.id && isPlayerInGame(game, viewer?.id);
  if (filter === 'following') return !!follows?.[game.createdBy];
  return true;
}

// ---- The feed ----

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const timeOf = (g) => String(g?.time || '');

/**
 * The feed in its three shelves, for one filter:
 *   days    — games still to be played or being played, by day, soonest day
 *             first and by tee time within a day: [[date, games], …]
 *   past    — finished or abandoned within the last 7 days, newest first
 *   archive — older than that, newest first
 * Under 'recommended' the two history shelves put the better suggestion first.
 * (`better(a, b) || …` below: a score difference decides; 0 falls through to the clock.)
 * @param {any[]} games
 * @param {{ filter?: string, viewer?: any, follows?: any, now?: number }} [options]
 * @returns {{ days: [string, any[]][], past: any[], archive: any[] }}
 */
export function gameBuckets(games, { filter = 'all', viewer, follows, now = Date.now() } = {}) {
  const active = [];
  const past = [];
  const archive = [];
  (games || []).forEach((g) => {
    if (!g || !matchesGameFilter(g, filter, viewer, follows)) return;
    // Future games, and started games nobody has finished yet, stay active.
    if (!isGamePast(g, now)) active.push(g);
    else if (now - gameStartMs(g) <= ARCHIVE_AFTER_MS) past.push(g);
    else archive.push(g);
  });

  const better = (a, b) => (filter === 'recommended'
    ? recommendationScore(b, viewer, follows) - recommendationScore(a, viewer, follows) : 0);
  const newestFirst = (a, b) => better(a, b) || gameStartMs(b) - gameStartMs(a);
  past.sort(newestFirst);
  archive.sort(newestFirst);

  // Soonest first; two games off the same tee time keep this order below
  // (under 'recommended', the better suggestion first).
  active.sort((a, b) => better(a, b) || gameStartMs(a) - gameStartMs(b));
  const byDay = new Map();
  active.forEach((g) => {
    if (!byDay.has(g.date)) byDay.set(g.date, []);
    byDay.get(g.date).push(g);
  });
  const days = [...byDay.entries()].sort(([a], [b]) => cmp(String(a), String(b)));
  days.forEach(([, dayGames]) => dayGames.sort((a, b) => cmp(timeOf(a), timeOf(b))));

  return { days, past, archive };
}

// ---- A game's seats ----

// Seats are groupSize × the number of groups; the waiting list is beside
// them, not in them. `free` is what a member could still take.
export function gameSeats(game) {
  const groups = ensureGroups(game?.groups).map(g => ensureArray(g).filter(Boolean));
  const size = Number(game?.groupSize) || 4;
  const taken = groups.reduce((n, g) => n + g.length, 0);
  // Empty flights the organiser asked for are seats too; the database keeps no empty list (game-roster.js, flightCountOf).
  const slots = size * Math.max(groups.length, flightCountOf(game));
  return { taken, slots, free: Math.max(0, slots - taken), waiting: ensureArray(game?.waitingList).filter(Boolean).length };
}

// How many players in the game the member follows (themselves aside).
export function followedInGame(game, viewerId, follows) {
  return ensureGroups(game?.groups).flatMap(g => ensureArray(g))
    .filter(p => p?.id && p.id !== viewerId && follows?.[p.id]).length;
}
