// What a game's page (04) shows, worked out from the data alone so it can be
// tested without a phone. When a game locks, who may join, leave, invite,
// edit or mark a card are V1's rules (src/app.js renderGameView), and the
// card itself is read through @ubgolf/core/game-card.
//
// The handicap beside a player is ONLY the one hand-entered for this game
// (game.hcp[playerId]): V2 works out no handicap of its own, and the order a
// game's HCP is taken in — hand-entered, then the admin's, then none — gets
// its second step with the admin's HCP field (docs/handicap-terms.md).
import { gameSeats } from '@ubgolf/core/game-list';
import { ensureArray, gameStartMs, isGameLive, isPlayerInGame } from '@ubgolf/core/game-time';
import { FORMAT_LABEL_KEY, gameFormat, gameHasAnyScore } from '@ubgolf/core/game-formats';
import { canScoreGamePlayer, fmtToPar, gameScoreLine, groupsOf, isCompMode } from '@ubgolf/core/game-card';
import { gameHoleCount } from '@ubgolf/core/strokes';
import type { Game, Player } from '../data/games.ts';
import type { Key } from '../i18n/index.ts';
import { scoreEntryIn } from '../score/score-model.ts';
import { audienceLabel, type Circle, type T, type Viewer } from './list-model.ts';
import { initials, shortName, type Named } from './names.ts';
import { scorecardIn } from './scorecard-model.ts';

export const LOCK_AFTER_MS = 60 * 60 * 1000;   // a game locks an hour after its tee time, as in V1

/**
 * Where joining happens on the web, while joining is still V1's: a booked tee
 * time asks for the seat's payment first, any other game is joined on its page.
 */
export const joinPath = (game: Game) => (game.bookingId ? `/join-pay/${game.id}` : `/game/${game.id}`);

export type PlayerRow = {
  id: string; name: string; initials: string; you: boolean;
  hcp: number | null;
  following: boolean; followsYou: boolean;
  /** The player's own card once it has a hole: gross, to par, holes played. */
  score: { total: number; toPar: string | null; thru: number; done: boolean } | null;
};
/** One flight. `n` is its number in the game (1, 2, 3 …), whatever place it takes on the page. */
export type Flight = { n: number; mine: boolean; count: string; free: number; canScore: boolean; canAdd: boolean; players: PlayerRow[] };
export type InviteRow = { id: string; name: string; status: 'joined' | 'waiting' | 'invited' };
export type GamePage = {
  date?: string; time: string; location: string;
  facts: string; line2: string; locked: boolean;
  live: boolean; readOnly: boolean;
  notice: 'liveGameNotice' | 'pastGameNotice' | null;
  seats: string;
  flights: Flight[];
  waiting: PlayerRow[];
  /** The member's own place on the waiting list, from 1; null when not on it. */
  waitingPos: number | null;
  /** Who was invited and what became of it: the organiser's own list, null for anyone else. */
  invites: InviteRow[] | null;
  description: string | null;
  joined: boolean;
  can: { join: boolean; leave: boolean; invite: boolean; edit: boolean };
  /** Where joining happens on the web: a booked tee time asks for the seat's payment first. */
  joinPath: string;
  /** The game's card, once it has teed off or has a score: on the app's own screen, or still V1's page. */
  scorecard: 'app' | 'web' | null;
  /** Where a flight's scores are entered: the app's own screen (stroke play), or still V1's page. */
  scoreIn: 'app' | 'web';
  /** The member's own seat on a booked tee time, as MTBogd last told it. */
  mySeat: { amount: number; paid: boolean } | null;
  /** The tee time's booking code, which the clubhouse asks for: the organiser's alone, as in V1. */
  bookingCode: string | null;
};

type Ctx = {
  viewer: Viewer & Named;
  members?: Record<string, Named>;
  follows?: Record<string, boolean> | null;
  followers?: Record<string, boolean> | null;
  circles?: Circle[];
  now?: number;
  t: T;
};

function holesLabel(game: Game, t: T): string {
  if (game.holes === 'front9') return `${t('holes9')} · ${t('holesFront9')}`;
  if (game.holes === 'back9') return `${t('holes9')} · ${t('holesBack9')}`;
  return gameHoleCount(game) === 18 ? t('holes18') : t('holes9');
}

export function gamePage(game: Game, { viewer, members = {}, follows, followers, circles, now = Date.now(), t }: Ctx): GamePage {
  const me = viewer?.id;
  const start = gameStartMs(game);
  const teedOff = !isNaN(start) && start < now;
  const readOnly = !isNaN(start) && start + LOCK_AFTER_MS < now;
  const live = isGameLive(game, now);
  const isCreator = !!me && game.createdBy === me;
  const isAdmin = viewer?.role === 'admin';
  const joined = isPlayerInGame(game, me);
  const holeCount = gameHoleCount(game);

  const row = (p: Player): PlayerRow => {
    const id = String(p.id || '');
    const hcp = typeof game.hcp?.[id] === 'number' ? game.hcp[id] : null;
    const line = gameScoreLine(game, id, hcp);
    return {
      id,
      name: shortName(members[id], p.name),
      initials: initials(members[id], p.name),
      you: id === me,
      hcp,
      following: !!follows?.[id],
      followsYou: !!followers?.[id],
      score: line.thru > 0
        ? { total: line.total, toPar: line.toPar === null ? null : fmtToPar(line.toPar), thru: line.thru, done: line.thru >= holeCount }
        : null,
    };
  };

  const size = Number(game.groupSize) || 4;
  const canManage = isCreator || isAdmin;
  const inOrder: Flight[] = (groupsOf(game) as Player[][]).map((players, i) => ({
    n: i + 1,
    mine: !!me && players.some(p => p.id === me),
    count: `${players.length}/${size}`,
    free: Math.max(0, size - players.length),
    canScore: players.length > 0 && players.some(p => canScoreGamePlayer(viewer, game, p.id)),
    canAdd: players.length < size && canManage && (!teedOff || live),
    players: players.map(row),
  }));
  // The member's own flight leads; the others follow in their own order.
  const flights = [...inOrder.filter(f => f.mine), ...inOrder.filter(f => !f.mine)];

  const waitingList = (ensureArray(game.waitingList) as Player[]).filter(Boolean);
  const waitingIdx = me ? waitingList.findIndex(p => p.id === me) : -1;
  const inGroup = new Set(flights.flatMap(f => f.players.map(p => p.id)));
  const onWait = new Set(waitingList.map(p => String(p.id || '')));

  // An invited member is named from their record; one whose record was not
  // read, by the name the game carries for them once they are in it.
  const carried = new Map([...(groupsOf(game) as Player[][]).flat(), ...waitingList].map(p => [String(p.id || ''), p.name]));
  const invited = Array.isArray(game.invitedIds) ? game.invitedIds.filter(Boolean) : [];
  const invites: InviteRow[] | null = isCreator && invited.length
    ? invited.map(id => ({ id, name: shortName(members[id], carried.get(id)), status: inGroup.has(id) ? 'joined' : onWait.has(id) ? 'waiting' : 'invited' }))
    : null;

  const organiser = isCreator ? t('you') : shortName(members[String(game.createdBy || '')], String(game.creatorName || '—'));
  const seats = gameSeats(game);
  const due = me ? Number(game.bookingQuote?.due?.[me]) : 0;

  return {
    date: game.date,
    time: String(game.time || ''),
    location: String(game.location || '—'),
    facts: [holesLabel(game, t), t(FORMAT_LABEL_KEY[gameFormat(game) as keyof typeof FORMAT_LABEL_KEY] as Key)].join(' · '),
    line2: [isCompMode(game) ? t('scoreModeComp') : null, t('organiser', { name: organiser }), audienceLabel(game, circles, t)].filter(Boolean).join(' · '),
    locked: !!game.isPrivate,
    live,
    readOnly,
    notice: readOnly ? (live ? 'liveGameNotice' : 'pastGameNotice') : null,
    seats: `${seats.taken}/${seats.slots}`,
    flights,
    waiting: waitingList.map(row),
    waitingPos: waitingIdx >= 0 ? waitingIdx + 1 : null,
    invites,
    description: typeof game.description === 'string' && game.description.trim() ? game.description.trim() : null,
    joined,
    can: {
      join: !readOnly && !joined && !!me,
      leave: !readOnly && joined,
      invite: !readOnly && isCreator,
      edit: !readOnly && (isCreator || isAdmin),
    },
    joinPath: joinPath(game),
    scorecard: gameHasAnyScore(game) || teedOff ? scorecardIn(game) : null,
    scoreIn: scoreEntryIn(game),
    mySeat: joined && game.bookingId && !game.bookingCancelled && due > 0
      ? { amount: due, paid: !!game.bookingQuote?.paid?.[me!] }
      : null,
    bookingCode: isCreator && game.bookingCode ? String(game.bookingCode) : null,
  };
}

/** Everyone whose name the page writes: the players, the waiting, the organiser — and, for the organiser, the invited. */
export function memberIdsOf(game: Game, viewerId: string | undefined): string[] {
  const ids = [
    ...(groupsOf(game) as Player[][]).flat().map(p => p.id),
    ...(ensureArray(game.waitingList) as Player[]).map(p => p?.id),
    game.createdBy,
    ...(viewerId && game.createdBy === viewerId && Array.isArray(game.invitedIds) ? game.invitedIds : []),
  ];
  return [...new Set(ids.filter((id): id is string => typeof id === 'string' && !!id))];
}

/** What sharing a game says: where, when, and the link that opens it (V1's own invitation link). */
export function shareText(game: Game, dayText: string, webUrl: string, t: T): string {
  return [
    t('shareGameText'),
    String(game.location || ''),
    [dayText, game.time].filter(Boolean).join(' '),
    `${webUrl}/#/join/${game.id}`,
  ].filter(Boolean).join('\n');
}
