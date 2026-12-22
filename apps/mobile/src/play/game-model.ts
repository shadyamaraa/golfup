// What a game's page (04) shows, worked out from the data alone so it can be
// tested without a phone. When a game locks, who may join, leave, invite or
// mark a card are V1's rules (src/app.js renderGameView), and the card
// itself is read through @ubgolf/core/game-card. Who may edit the game is
// asked of the rule an edit itself goes by (@ubgolf/core/game-edit). Where a joiner would
// sit and when the roster locks are the shared rules joining itself goes by
// (@ubgolf/core/game-roster), so the page never offers what the join refuses.
// What the organiser may do to the players — add one to a flight, remove one,
// invite members — and until when is asked of the rules those changes
// themselves go by (@ubgolf/core/game-manage).
//
// The handicap beside a player is ONLY the one hand-entered for this game
// (game.hcp[playerId]): V2 works out no handicap of its own, and the order a
// game's HCP is taken in — hand-entered, then the admin's, then none — gets
// its second step with the admin's HCP field (docs/handicap-terms.md).
import { bookingMoneyLine, clubToldAt } from '@ubgolf/core/booking-money';
import { canEditGame } from '@ubgolf/core/game-edit';
import { bookingSyncFailed, hasLiveBooking } from '@ubgolf/core/game-join';
import { gameSeats } from '@ubgolf/core/game-list';
import { addFlightVerdict, flightGame, flightIndexOf, flightTimeOf, hasFlightBookings } from '@ubgolf/core/flight-booking';
import { canInvite, canManageRoster, flightsFixed, invitedIdsOf } from '@ubgolf/core/game-manage';
import { FLIGHT_COUNT_MAX, ROSTER_LOCK_AFTER_MS, hasFreeSeat, rosterLocked, rosterOf } from '@ubgolf/core/game-roster';
import { ensureArray, gameStartMs, isGameLive, isPlayerInGame } from '@ubgolf/core/game-time';
import { FORMAT_LABEL_KEY, gameFormat, gameHasAnyScore } from '@ubgolf/core/game-formats';
import { canScoreGamePlayer, fmtToPar, gameScoreLine, groupsOf, isCompMode } from '@ubgolf/core/game-card';
import { gameHoleCount } from '@ubgolf/core/strokes';
import type { Game, Player } from '../data/games.ts';
import type { MoneyAsk } from '../data/money-asks.ts';
import type { Key } from '../i18n/index.ts';
import { money } from '../i18n/money.ts';
import { rulesOfGame, type RulesDoc } from './format-rules-model.ts';
import { audienceLabel, type Circle, type T, type Viewer } from './list-model.ts';
import { initials, shortName, type Named } from './names.ts';

export const LOCK_AFTER_MS = ROSTER_LOCK_AFTER_MS;   // a game locks an hour after its tee time, as in V1

/**
 * How a game is joined: at one press on its page, or — when it has a tee time
 * booked that the club still holds — through the step that shows what the
 * seat costs first (04b, as V1's page does).
 */
export const joinStep = (game: Game): 'pay' | 'press' => (hasLiveBooking(game) ? 'pay' : 'press');

export type PlayerRow = {
  id: string; name: string; initials: string; you: boolean;
  hcp: number | null;
  following: boolean; followsYou: boolean;
  /** The player's own card once it has a hole: gross, to par, holes played. */
  score: { total: number; toPar: string | null; thru: number; done: boolean } | null;
  /**
   * The member looking may take this player out of the game: its organiser
   * or an admin, until it is over. Never their own row — a member leaves by
   * the button of their own, which tells the others.
   */
  canRemove: boolean;
  /**
   * The member looking may move this player: into another flight with a
   * free seat, or off the waiting list into one (@ubgolf/core/game-manage,
   * moveVerdict). Whoever may remove may move, their own row included.
   */
  canMove: boolean;
};
/**
 * One flight. `n` is its number in the game (1, 2, 3 …), whatever place it
 * takes on the page. `canAdd`: the member looking may put a member into it —
 * it has a free seat, and they may change the game's players (`manages`).
 */
export type Flight = {
  n: number; mine: boolean; count: string; free: number; canScore: boolean; canAdd: boolean; players: PlayerRow[];
  /**
   * At the club's own course, a game whose flights have tee times of their
   * own (@ubgolf/core/flight-booking): the flight's tee time, and to the
   * organiser its booking's code and what it costs. null: one tee time for
   * the whole game.
   */
  tee: { time: string; code: string | null; money: { total: number; detail: string | null } | null } | null;
};
export type InviteRow = { id: string; name: string; status: 'joined' | 'waiting' | 'invited' };
export type GamePage = {
  date?: string; time: string; location: string;
  facts: string; line2: string; locked: boolean;
  live: boolean; readOnly: boolean;
  notice: 'liveGameNotice' | 'pastGameNotice' | null;
  seats: string;
  flights: Flight[];
  /**
   * The organiser's hand on the flights themselves, on a course whose tee
   * times are not booked through the app (the owner's word of 2026-12-21):
   * a flight may be added, and the empty last one taken away. null: not the
   * organiser's to change — the club's own course, or not theirs to manage.
   */
  flightTools: { add: boolean; drop: boolean } | null;
  /**
   * At the club's own course: the organiser may book another tee time of the
   * game's day as a flight of its own, for players from the waiting list
   * (@ubgolf/core/flight-booking, addFlightVerdict).
   */
  bookFlight: boolean;
  waiting: PlayerRow[];
  /** The member's own place on the waiting list, from 1; null when not on it. */
  waitingPos: number | null;
  /** Who was invited and what became of it: the organiser's own list, null for anyone else. */
  invites: InviteRow[] | null;
  description: string | null;
  /** «Форматын дүрэм»: the rulebook of a game played two a side (a Scramble, a Four-Ball, a Foursome). null for every other game. */
  rules: RulesDoc | null;
  joined: boolean;
  /**
   * The member looking may change who plays: the game's organiser or an
   * admin, until it tees off and for as long as it is being played after
   * that (V1: renderGroupCard). The rows then keep a place for «⋯».
   */
  manages: boolean;
  can: { join: boolean; leave: boolean; invite: boolean; edit: boolean };
  /**
   * Joining, for a member who may: where they would end up now — a seat, or
   * the waiting list — and how it goes (joinStep). null: they may not join.
   */
  join: { to: 'seat' | 'waiting'; step: 'pay' | 'press' } | null;
  /**
   * Leaving, for a member who may: what they give up — a seat, or a place on
   * the waiting list — and whether somebody is waiting to take the seat.
   */
  leave: { from: 'seat' | 'waiting'; next: boolean } | null;
  /** A tee time is booked for the game that the club still holds: a seat taken or given up is a seat on that booking. */
  booked: boolean;
  /**
   * The last list of players sent to the club for the tee time did not get
   * there. Said to those who can do something about it or are owed the
   * truth of it: the organiser, an admin, and each member whose change has
   * not reached the club — still in the game or not.
   */
  syncFailed: boolean;
  /** The game's card is offered once it has teed off or has a score. */
  scorecard: boolean;
  /**
   * The member's own seat on a booked tee time, as the club last told it:
   * what they owe and whether it is paid. A seat taken since the club's
   * list of seats was last read has nothing to show yet, and then this says
   * what the page's own question is doing: 'asking', or 'unknown' when the
   * club could not say. null: no seat on a booking, or none the club names
   * a price for.
   */
  mySeat: { amount: number; paid: boolean } | 'asking' | 'unknown' | null;
  /** The tee time's booking code, which the clubhouse asks for: the organiser's alone, as in V1. */
  bookingCode: string | null;
  /**
   * The booking under that code has been cancelled at the club: by the club
   * itself, or by a deletion of the game that got no further than that. Said
   * under the code, which V1's page goes on showing as though it stood.
   */
  bookingCancelled: boolean;
  /**
   * What the booking costs in all, said under its code to the organiser
   * alone, as in V1: the club's total, and in a line what it is made of and
   * how many seats are paid. Until the club has been read, what the page's
   * own question is doing — 'asking', or 'unknown' when the club could not
   * say. null: nothing to say — no code, or a booking the club names no
   * price for.
   */
  bookingMoney: { total: number; detail: string | null } | 'asking' | 'unknown' | null;
};

type Ctx = {
  viewer: Viewer & Named;
  members?: Record<string, Named>;
  follows?: Record<string, boolean> | null;
  followers?: Record<string, boolean> | null;
  circles?: Circle[];
  now?: number;
  /** How the page's own question to the club about the booking's money stands (play/use-booking-money.ts). */
  money?: MoneyAsk | null;
  /** When the last such question the club answered was put, by this phone's clock; null when none was. */
  moneyReadAt?: number | null;
  t: T;
};

/**
 * What a booking's total is made of, in a line: «2 × 380,000₮ · төлсөн 1/2»,
 * «3 суудал · төлсөн 1/3», «Гишүүний үнэ · төлсөн 0/1». It is V1's line
 * (bookingMoneyHTML) without its total, which stands above it; a single
 * seat is not written out as «1 × …».
 */
export function moneyDetail(line: NonNullable<ReturnType<typeof bookingMoneyLine>>, t: T): string | null {
  const split = line.split && line.split.seats > 1
    ? (line.split.each ? `${line.split.seats} × ${money(line.split.each)}` : `${line.split.seats} ${t('bookSeats')}`)
    : null;
  const rate = line.rate ? t(line.rate === 'member' ? 'bookPriceMember' : 'bookPriceGuest') : null;
  const paid = line.paid ? `${t('bookPaidSeats')} ${line.paid.seats}/${line.paid.of}` : null;
  const text = [split, rate, paid].filter(Boolean).join(' · ');
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : null;
}

/** «18 нүх», «9 нүх · Эхний 9»: the round, as a game's header says it. */
export function holesLabel(game: Game, t: T): string {
  if (game.holes === 'front9') return `${t('holes9')} · ${t('holesFront9')}`;
  if (game.holes === 'back9') return `${t('holes9')} · ${t('holesBack9')}`;
  return gameHoleCount(game) === 18 ? t('holes18') : t('holes9');
}

export function gamePage(game: Game, { viewer, members = {}, follows, followers, circles, now = Date.now(), money: asked = null, moneyReadAt = null, t }: Ctx): GamePage {
  const me = viewer?.id;
  const start = gameStartMs(game);
  const teedOff = !isNaN(start) && start < now;
  const readOnly = rosterLocked(game, now);
  const live = isGameLive(game, now);
  const isCreator = !!me && game.createdBy === me;
  const isAdmin = viewer?.role === 'admin';
  const joined = isPlayerInGame(game, me);
  const holeCount = gameHoleCount(game);
  const manages = canManageRoster(game, viewer, now);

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
      canRemove: manages && !!id && id !== me,
      canMove: false,
    };
  };

  const size = Number(game.groupSize) || 4;
  const split = hasFlightBookings(game);
  const teeOf = (i: number): Flight['tee'] => {
    if (!split) return null;
    const view = flightGame(game, i) as Game;
    const line = isCreator && view.bookingCode ? bookingMoneyLine(view) : null;
    return {
      time: flightTimeOf(game, i),
      code: isCreator && view.bookingCode ? String(view.bookingCode) : null,
      money: line ? { total: line.total, detail: moneyDetail(line, t) } : null,
    };
  };
  // The roster's flights, the empty ones the organiser asked for among them (@ubgolf/core/game-roster, flightCountOf).
  const seated = rosterOf(game).groups as Player[][];
  const inOrder: Flight[] = seated.map((players, i) => ({
    n: i + 1,
    mine: !!me && players.some(p => p.id === me),
    count: `${players.length}/${size}`,
    free: Math.max(0, size - players.length),
    canScore: players.length > 0 && players.some(p => canScoreGamePlayer(viewer, game, p.id)),
    canAdd: players.length < size && manages,
    players: players.map(row),
    tee: teeOf(i),
  }));
  // A seated player moves when the game has another flight: into a free seat, or in exchange for one of its
  // players (a flight nobody sits in has neither unless it has seats). One waiting, when any flight has a free seat.
  for (const f of inOrder) {
    const elsewhere = inOrder.some(o => o.n !== f.n && (o.free > 0 || o.players.length > 0));
    for (const p of f.players) p.canMove = manages && !!p.id && elsewhere;
  }
  // The member's own flight leads; the others follow in their own order.
  const flights = [...inOrder.filter(f => f.mine), ...inOrder.filter(f => !f.mine)];
  const lastFlight = seated[seated.length - 1] || [];
  const flightTools = manages && !flightsFixed(game)
    ? { add: seated.length < FLIGHT_COUNT_MAX, drop: seated.length > 1 && lastFlight.length === 0 }
    : null;

  const waitingList = (ensureArray(game.waitingList) as Player[]).filter(Boolean);
  const waitingIdx = me ? waitingList.findIndex(p => p.id === me) : -1;
  const inGroup = new Set(flights.flatMap(f => f.players.map(p => p.id)));
  const onWait = new Set(waitingList.map(p => String(p.id || '')));

  // An invited member is named from their record; one whose record was not
  // read, by the name the game carries for them once they are in it.
  const carried = new Map([...(groupsOf(game) as Player[][]).flat(), ...waitingList].map(p => [String(p.id || ''), p.name]));
  const invited = invitedIdsOf(game);
  const invites: InviteRow[] | null = isCreator && invited.length
    ? invited.map(id => ({ id, name: shortName(members[id], carried.get(id)), status: inGroup.has(id) ? 'joined' : onWait.has(id) ? 'waiting' : 'invited' }))
    : null;

  const organiser = isCreator ? t('you') : shortName(members[String(game.createdBy || '')], String(game.creatorName || '—'));
  const seats = gameSeats(game);
  const canJoin = !readOnly && !joined && !!me;
  const canLeave = !readOnly && joined;
  const booked = hasLiveBooking(game);
  const failed = readOnly ? null : bookingSyncFailed(game);

  // The booking's money, as the club last told it (game.bookingQuote). What
  // is not known yet is said only while it is owed: to the organiser until
  // the club has been read, and to a player until its list of seats has
  // been read since they got theirs — a seat the club then named no price
  // for stays unsaid, and so does a booking it named none for.
  //
  // When the club's seats were last read is told by two things. The quote on
  // the game, if the club's payment status had a part in it: `paidSeats`,
  // the club's own count, is on every such quote, and on none made from the
  // booking's record alone (the club could not say who has paid). And this
  // phone's own last answered question — an answer that says nothing new is
  // not written, and leaves no other trace.
  //
  // A seat is new to the club from when the member took it, and again from
  // when the club was last given the game's players: that is when one who
  // moved up from the waiting list — and keeps the time they joined it —
  // got theirs.
  // A flight on a tee time of its own: the member's seat is on their flight's booking.
  const own = split ? flightGame(game, Math.max(0, flightIndexOf(game, me))) as Game : game;
  const quote = own.bookingQuote;
  const due = me ? Number(quote?.due?.[me]) : 0;
  const mine = me ? (groupsOf(game) as Player[][]).flat().find(p => p.id === me) : undefined;
  const seatsReadAt = Math.max(quote?.paidSeats != null ? Number(quote.at) || 0 : 0, Number(moneyReadAt) || 0);
  const seatSince = Math.max(Number(mine?.joinedAt) || 0, clubToldAt(game));
  const seatUnasked = !!mine && !(seatsReadAt > 0 && seatsReadAt >= seatSince);
  const unsaid = booked && asked === 'asking' ? 'asking' : booked && asked === 'failed' ? 'unknown' : null;
  const total = isCreator && game.bookingCode ? bookingMoneyLine(game) : null;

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
    flightTools,
    bookFlight: addFlightVerdict(game, viewer, now).ok,
    waiting: waitingList.map(p => ({ ...row(p), canMove: manages && !!p.id && inOrder.some(f => f.free > 0) })),
    waitingPos: waitingIdx >= 0 ? waitingIdx + 1 : null,
    invites,
    description: typeof game.description === 'string' && game.description.trim() ? game.description.trim() : null,
    rules: rulesOfGame(game),
    joined,
    manages,
    can: {
      join: canJoin,
      leave: canLeave,
      invite: canInvite(game, viewer, now),
      edit: canEditGame(game, viewer, now),
    },
    join: canJoin ? { to: hasFreeSeat(game) ? 'seat' : 'waiting', step: joinStep(game) } : null,
    leave: canLeave ? (inGroup.has(me!) ? { from: 'seat', next: waitingList.length > 0 } : { from: 'waiting', next: false }) : null,
    booked,
    syncFailed: !!failed && !!me && (isCreator || isAdmin || failed.by.includes(me)),
    scorecard: gameHasAnyScore(game) || teedOff,
    mySeat: joined && own.bookingId && !own.bookingCancelled && due > 0
      ? { amount: due, paid: !!quote?.paid?.[me!] }
      : seatUnasked ? unsaid : null,
    bookingCode: isCreator && game.bookingCode ? String(game.bookingCode) : null,
    bookingCancelled: isCreator && !!game.bookingCode && game.bookingCancelled === true,
    bookingMoney: total
      ? { total: total.total, detail: moneyDetail(total, t) }
      : isCreator && game.bookingCode && !moneyReadAt ? unsaid : null,
  };
}

/**
 * What taking a player out of the game would do, for the question asked
 * before it: who they are, whether they give up a seat or a place on the
 * waiting list, and whether somebody is waiting to take the seat. null: the
 * member looking may not remove them, or they are not in the game any more.
 */
export function removal(page: GamePage, playerId: string): { name: string; from: 'seat' | 'waiting'; next: boolean } | null {
  const seated = page.flights.flatMap(f => f.players).find(p => p.id === playerId);
  const them = seated || page.waiting.find(p => p.id === playerId);
  if (!them || !them.canRemove) return null;
  return { name: them.name, from: seated ? 'seat' : 'waiting', next: !!seated && page.waiting.length > 0 };
}

/**
 * What a player's «⋯» offers the member looking: taking them out of the game,
 * moving them to another flight — each when it may be done. null: nothing.
 */
export function playerMenu(page: GamePage, playerId: string): { name: string; remove: boolean; move: boolean } | null {
  const them = page.flights.flatMap(f => f.players).find(p => p.id === playerId) || page.waiting.find(p => p.id === playerId);
  if (!them || !(them.canRemove || them.canMove)) return null;
  return { name: them.name, remove: them.canRemove, move: them.canMove };
}

/**
 * Where a player can be moved: every flight with a free seat but their own,
 * in the game's order, and where they are now ('waiting', or their flight's
 * number). null: they cannot be moved.
 */
export function moveTargets(page: GamePage, playerId: string): { name: string; from: number | 'waiting'; to: Flight[] } | null {
  const own = page.flights.find(f => f.players.some(p => p.id === playerId));
  const them = own?.players.find(p => p.id === playerId) || page.waiting.find(p => p.id === playerId);
  if (!them || !them.canMove) return null;
  // A seated player may go to a full flight too, in exchange for one of its players; one waiting needs a free seat.
  const to = page.flights.filter(f => f.n !== own?.n && (f.free > 0 || !!own)).sort((a, b) => a.n - b.n);
  return to.length ? { name: them.name, from: own ? own.n : 'waiting', to } : null;
}

/** Everyone whose name the page writes: the players, the waiting, the organiser — and, for the organiser, the invited. */
export function memberIdsOf(game: Game, viewerId: string | undefined): string[] {
  const ids = [
    ...(groupsOf(game) as Player[][]).flat().map(p => p.id),
    ...(ensureArray(game.waitingList) as Player[]).map(p => p?.id),
    game.createdBy,
    ...(viewerId && game.createdBy === viewerId ? invitedIdsOf(game) : []),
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
