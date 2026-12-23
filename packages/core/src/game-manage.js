// The organiser's hand on a game's players, apart from any screen: a member
// put into a flight, a player taken out, members invited — what V1's game
// page does between the button and the database (src/app.js:
// handleAddToGroup, handleRemovePlayer, handleInvite), written out so the V2
// app changes the same things and tells the same people. Pure: the clock,
// the games, the database writes and the club's booking system are passed in
// (`io`).
//
// V1's page still carries its own lines for all three — it is frozen for bug
// fixes while V2 is built. Where this file is stricter than that page, it is
// on purpose:
//
//   · The roster and the list of the invited are changed on the database's
//     own copy of the game, at the moment of writing (a transaction). V1
//     writes back the whole game as its page last saw it.
//   · A member who plays another game within two hours is not added: the
//     rule joining goes by. V1's «+ Нэмэх» does not ask (handleAddPlayer, the
//     button it replaced, did).
//   · The flight a member is added to is the one the organiser pressed,
//     found again on the database's copy by who sits in it. If it has filled
//     or is gone, nobody is added. V1 adds to whatever stands at that number
//     by then.
//   · The organiser does not add themselves: they join as any member does,
//     through the step that shows what the seat costs.
//   · The club's booking is given the players as joining gives them
//     (game-join.js): from their own records, again if the roster moved
//     meanwhile, and not at all when no seat changed hands — a player taken
//     off the waiting list while every seat was taken.
//   · An invitation goes to those the write newly put on the list, so two
//     presses do not invite a member twice. V1 looks through the member's
//     own notices for one from the same game instead.
//
// What is left as V1 has it: nobody is told when the organiser adds or
// removes a player — not the player, not the others in the game — and an
// invitation cannot be taken back.
//
// scripts/test-game-manage.mjs keeps V1's own lines as they stood on
// 2026-12-07 — who may, the lists to choose from, the roster entry, the
// roster afterwards, the invitation — and checks this file against them.

import { gameStartMs, isGameLive, isPlayerInGame } from './game-time.js';
import { bookingCustomer, bookingPlayerOf, isBookableCourse, storedUsername, teeSheetHoles, timeConflict } from './game-create.js';
import { addFlightVerdict, flightKey, withNewFlight } from './flight-booking.js';
import { logEntry } from './booking-sync.js';
import { FLIGHT_COUNT_MAX, flightCountOf, flightSize, rosterLocked, rosterOf, unseatPlayer } from './game-roster.js';
import { quietly, rosterNotice, rosterPlayer, syncBooking, waitlistConflicts } from './game-join.js';

const isGame = (game) => !!game && typeof game === 'object' && game.status !== 'deleted';

// ---- Who may, and until when ----

/** The organiser of the game, or an admin: the two who may add a player and remove one. */
export const managesGame = (game, viewer) => !!viewer?.id && !!game && (game.createdBy === viewer.id || viewer.role === 'admin');

/**
 * Whether the game's players can still be changed by its organiser: until it
 * tees off, and after that for as long as it is being played — not finished,
 * and not a day past its tee time (V1: renderGroupCard, managerCanRemove and
 * canDirectAdd). This is longer than a member's own hour to join or leave
 * (rosterLocked): a player who did not turn up is taken out on the first tee.
 * A game whose start cannot be read stays open, as on V1's page.
 * @param {any} game
 */
export function rosterOpenToOrganiser(game, now = Date.now()) {
  const start = gameStartMs(game);
  const teedOff = !isNaN(start) && start < now;
  return !teedOff || isGameLive(game, now);
}

/** May this viewer add a player to the game, or remove one, now? */
export const canManageRoster = (game, viewer, now = Date.now()) => isGame(game) && managesGame(game, viewer) && rosterOpenToOrganiser(game, now);

/**
 * May this viewer invite members to the game now? Its organiser alone — an
 * admin does not — and for as long as a member could still join (V1:
 * renderGameView, the invite button).
 */
export const canInvite = (game, viewer, now = Date.now()) => isGame(game) && !!viewer?.id && game.createdBy === viewer.id && !rosterLocked(game, now);

// ---- Who can be chosen ----

/**
 * The members the organiser can put into the game: V1's list
 * (handleAddToGroup) — everyone but a member on hold, the system's own admin
 * record and whoever is in the game already, in a flight or waiting — less
 * the organiser themselves.
 * @param {any[]} members
 * @param {any} game
 * @param {string} viewerId
 */
export function addableMembers(members, game, viewerId) {
  return (members || []).filter(m => m && m.id && m.status !== 'hold' && m.id !== 'admin_uid' && m.id !== viewerId && !isPlayerInGame(game, m.id));
}

/**
 * The members a game has invited, as a plain list of ids, each once. The
 * database hands a list with a gap in it back as an object, and anything else
 * found there is no list at all.
 * @param {any} game
 * @returns {string[]}
 */
export function invitedIdsOf(game) {
  const list = game?.invitedIds;
  if (!list || typeof list !== 'object') return [];
  return [...new Set(Object.values(list).filter(id => typeof id === 'string' && id))];
}

/**
 * The members who can still be invited: V1's list (handleInvite) — not on
 * hold, not an admin, not the organiser, and neither invited already nor in
 * the game.
 * @param {any[]} members
 * @param {any} game
 * @param {string} viewerId
 */
export function invitableToGame(members, game, viewerId) {
  const invited = new Set(invitedIdsOf(game));
  return (members || []).filter(m => m && m.id && m.status !== 'hold' && m.id !== 'admin_uid' && m.role !== 'admin'
    && m.id !== viewerId && !invited.has(m.id) && !isPlayerInGame(game, m.id));
}

// ---- The verdicts ----

/**
 * The flight the organiser meant, on the game as it stands now: `flight` is
 * its number on their page (from 1) and `beside` the players it showed there.
 * Flights are known by their place in a list, and that place moves — a
 * flight left with nobody is dropped (game-roster.js, unseatPlayer) — so the
 * flight is looked for by who sits in it first, and by its number only when
 * the page showed it empty, or when it is the first, which is never dropped.
 * -1: it is not there any more.
 * @param {any[][]} groups
 * @param {{ flight: number, beside?: string[] }} target
 */
function flightIndex(groups, target) {
  const beside = (target?.beside || []).filter(Boolean);
  for (const id of beside) {
    const at = groups.findIndex(grp => grp.some(p => p.id === id));
    if (at >= 0) return at;
  }
  const at = Math.trunc(Number(target?.flight)) - 1;
  if (!(at >= 0 && at < groups.length)) return -1;
  // Everyone the page showed there has gone: only the first flight is sure to be the same one.
  return beside.length === 0 || at === 0 ? at : -1;
}

/**
 * May this viewer put this member into that flight, and what is the roster
 * then? Asked of the game as it stands — on the page before anything is
 * sent, and again on the database's own copy at the moment of writing.
 *   'gone'    there is no such game any more
 *   'denied'  the viewer is neither its organiser nor an admin
 *   'closed'  it is over: finished, or a day past its tee time
 *   'in'      the member is in it already (in a flight or waiting)
 *   'full'    the flight has no free seat, or is not there any more
 * @param {any} game
 * @param {any} viewer
 * @param {{ id: string }} player the roster's entry for the member
 * @param {{ flight: number, beside?: string[] }} target
 * @returns {{ ok: false, why: 'gone' | 'denied' | 'closed' | 'in' | 'full' }
 *   | { ok: true, groups: any[][], waitingList: any[], flight: number }}
 */
export function addVerdict(game, viewer, player, target, now = Date.now()) {
  if (!isGame(game)) return { ok: false, why: 'gone' };
  if (!managesGame(game, viewer)) return { ok: false, why: 'denied' };
  if (!rosterOpenToOrganiser(game, now)) return { ok: false, why: 'closed' };
  if (!player?.id || isPlayerInGame(game, player.id)) return { ok: false, why: 'in' };
  const { groups, waitingList } = rosterOf(game);
  const at = flightIndex(groups, target);
  if (at < 0 || groups[at].length >= flightSize(game)) return { ok: false, why: 'full' };
  groups[at].push(player);
  return { ok: true, groups, waitingList, flight: at + 1 };
}

/**
 * May this viewer take this player out of the game, and what is the roster
 * without them? Their seat goes to whoever has waited longest (unseatPlayer).
 *   'gone'    there is no such game any more
 *   'denied'  the viewer is neither its organiser nor an admin
 *   'closed'  it is over: finished, or a day past its tee time
 *   'out'     the player is not in it
 * @param {any} game
 * @param {any} viewer
 * @param {string} playerId
 * @returns {{ ok: false, why: 'gone' | 'denied' | 'closed' | 'out' }
 *   | { ok: true, groups: any[][], waitingList: any[], was: 'group' | 'waiting', promoted: any[] }}
 */
export function removeVerdict(game, viewer, playerId, now = Date.now()) {
  if (!isGame(game)) return { ok: false, why: 'gone' };
  if (!managesGame(game, viewer)) return { ok: false, why: 'denied' };
  if (!rosterOpenToOrganiser(game, now)) return { ok: false, why: 'closed' };
  if (!isPlayerInGame(game, playerId)) return { ok: false, why: 'out' };
  const left = unseatPlayer(game, playerId);
  return { ok: true, groups: left.groups, waitingList: left.waitingList, was: left.was === 'group' ? 'group' : 'waiting', promoted: left.promoted };
}

// ---- The flights themselves (the owner's word of 2026-12-21) ----
//
// On a course whose tee times are not booked through the app, the organiser
// says how many flights the game has and puts the players where they like:
// a player moved from one flight to another, or from the waiting list into a
// flight with a free seat; a flight added, and an empty last one taken away.
// At the club's own course a booked tee time is one flight and the club's
// sheet says how many it seats, so a flight is neither added nor dropped
// there ('fixed'); a player is still moved off the waiting list into a seat.

/** The game's flights are the tee sheet's to decide: the club's own course. */
export const flightsFixed = (game) => isBookableCourse(game?.location);

/**
 * May this viewer move this player into that flight, and what is the roster
 * then? `target` as for addVerdict: the flight's number on the organiser's
 * page and who sat in it then (the player being moved aside).
 *   'gone' | 'denied' | 'closed'   as for addVerdict
 *   'out'     the player is not in the game
 *   'same'    they sit in that flight already
 *   'full'    the flight has no free seat, or is not there any more
 * `from` says where they were: a flight's number, or 'waiting'.
 * With `swapId`, a seated player changes places with that player of the
 * other flight, full or not: both keep a seat, so a booking is told nothing
 * ('out' when either of them is not where the page saw them).
 * @param {any} game
 * @param {any} viewer
 * @param {string} playerId
 * @param {{ flight: number, beside?: string[], swapId?: string | null }} target
 * @returns {{ ok: false, why: 'gone' | 'denied' | 'closed' | 'out' | 'same' | 'full' }
 *   | { ok: true, groups: any[][], waitingList: any[], from: number | 'waiting', flight: number }}
 */
export function moveVerdict(game, viewer, playerId, target, now = Date.now()) {
  if (!isGame(game)) return { ok: false, why: 'gone' };
  if (!managesGame(game, viewer)) return { ok: false, why: 'denied' };
  if (!rosterOpenToOrganiser(game, now)) return { ok: false, why: 'closed' };
  if (!playerId || !isPlayerInGame(game, playerId)) return { ok: false, why: 'out' };
  const { groups, waitingList } = rosterOf(game);
  const them = (p) => p.id === playerId;
  const beside = (target?.beside || []).filter(id => id && id !== playerId);
  const at = flightIndex(groups, { flight: target?.flight, beside });
  if (at < 0) return { ok: false, why: 'full' };
  const fromAt = groups.findIndex(grp => grp.some(them));
  if (fromAt === at) return { ok: false, why: 'same' };
  if (target?.swapId) {
    const other = groups[at].findIndex(p => p.id === target.swapId);
    if (fromAt < 0 || other < 0) return { ok: false, why: 'out' };
    const mine = groups[fromAt].findIndex(them);
    const swapped = groups.map(grp => grp.slice());
    [swapped[fromAt][mine], swapped[at][other]] = [swapped[at][other], swapped[fromAt][mine]];
    return { ok: true, groups: swapped, waitingList, from: fromAt + 1, flight: at + 1 };
  }
  if (groups[at].length >= flightSize(game)) return { ok: false, why: 'full' };
  const player = fromAt >= 0 ? groups[fromAt].find(them) : waitingList.find(them);
  // Taken out everywhere they are (two joins that crossed), then seated once.
  const moved = groups.map(grp => grp.filter(p => !them(p)));
  const waiting = waitingList.filter(p => !them(p));
  moved[at].push(player);
  // A flight the move emptied stays when the organiser asked for it, as the first one always does.
  const kept = flightCountOf(game);
  const flight = moved.slice(0, at).filter((grp, i) => i < kept || grp.length > 0).length + 1;
  return {
    ok: true,
    groups: moved.filter((grp, i) => i < kept || grp.length > 0),
    waitingList: waiting,
    from: fromAt >= 0 ? fromAt + 1 : 'waiting',
    flight,
  };
}

/**
 * May this viewer add a flight to the game, or take its last one away, and
 * what is the roster then? A flight added takes whoever has waited longest
 * into its seats. Only an empty last flight is taken away, and never the
 * first: a player is moved or removed first, by the organiser's own hand.
 *   'gone' | 'denied' | 'closed'   as for addVerdict
 *   'fixed'   the club's own course: its tee sheet decides the flights
 *   'most'    the game has as many flights as a game can
 *   'least'   one flight is left
 *   'taken'   the last flight has players in it
 * @param {any} game
 * @param {any} viewer
 * @param {'add' | 'drop'} what
 * @returns {{ ok: false, why: 'gone' | 'denied' | 'closed' | 'fixed' | 'most' | 'least' | 'taken' }
 *   | { ok: true, groups: any[][], waitingList: any[], flightCount: number, promoted: any[] }}
 */
export function flightsVerdict(game, viewer, what, now = Date.now()) {
  if (!isGame(game)) return { ok: false, why: 'gone' };
  if (!managesGame(game, viewer)) return { ok: false, why: 'denied' };
  if (!rosterOpenToOrganiser(game, now)) return { ok: false, why: 'closed' };
  if (flightsFixed(game)) return { ok: false, why: 'fixed' };
  const { groups, waitingList } = rosterOf(game);
  if (what === 'add') {
    if (groups.length >= FLIGHT_COUNT_MAX) return { ok: false, why: 'most' };
    const fresh = [];
    while (fresh.length < flightSize(game) && waitingList.length > 0) fresh.push(waitingList.shift());
    groups.push(fresh);
    return { ok: true, groups, waitingList, flightCount: groups.length, promoted: [...fresh] };
  }
  if (groups.length <= 1) return { ok: false, why: 'least' };
  if (groups[groups.length - 1].length > 0) return { ok: false, why: 'taken' };
  groups.pop();
  return { ok: true, groups, waitingList, flightCount: groups.length, promoted: [] };
}

/**
 * May this viewer invite these members, and what is the list of the invited
 * then? `fresh` are the ones the list did not have: each once, and neither
 * the organiser nor anyone in the game already.
 *   'gone'    there is no such game any more
 *   'denied'  the viewer is not its organiser
 *   'locked'  it teed off more than an hour ago: nobody can join it now
 * @param {any} game
 * @param {any} viewer
 * @param {string[]} ids
 * @returns {{ ok: false, why: 'gone' | 'denied' | 'locked' }
 *   | { ok: true, invitedIds: string[], fresh: string[] }}
 */
export function inviteVerdict(game, viewer, ids, now = Date.now()) {
  if (!isGame(game)) return { ok: false, why: 'gone' };
  if (!viewer?.id || game.createdBy !== viewer.id) return { ok: false, why: 'denied' };
  if (rosterLocked(game, now)) return { ok: false, why: 'locked' };
  const invited = invitedIdsOf(game);
  const fresh = [...new Set((ids || []).filter(id => typeof id === 'string' && id))]
    .filter(id => id !== viewer.id && !invited.includes(id) && !isPlayerInGame(game, id));
  return { ok: true, invitedIds: [...invited, ...fresh], fresh };
}

// ---- Doing it ----

/**
 * @typedef {import('./game-join.js').RosterIo} RosterIo
 * @typedef {import('./game-join.js').BookingSync} BookingSync
 *
 * @typedef {Pick<RosterIo, 'loadGames' | 'loadGame' | 'changeRoster' | 'bookingPeople' | 'syncPlayers' | 'appendLog' | 'leaveWaitingList'>} ManageIo
 *
 * @typedef {{
 *   changeInvited: (gameId: string, change: (game: any) => string[] | null) => Promise<any | null>,
 *   sendNotice: (memberId: string, notice: any) => Promise<any>,
 * }} InviteIo
 *
 * `changeInvited` is `changeRoster` for the list of the invited: it applies
 * `change` to the game as the database holds it and writes the list it
 * answers with, or nothing when it answers null. It resolves with the game as
 * saved, or null when nothing was written.
 */

/**
 * Put a member into a flight, by V1's steps (handleAddToGroup): they take a
 * seat in the flight the organiser pressed, they come off the waiting list of
 * any other game at that time, and a booked tee time is given the game's
 * players — the one thing waited for. Before any of it the member's other
 * games are checked: one they play within two hours refuses this one.
 *
 * `game` is the game as the screen shows it; the seat is taken on the
 * database's copy. A booking that could not be told ('failed') does not undo
 * the seat.
 *
 * @param {{ io: ManageIo, me: any, game: any, member: any, flight: number, beside?: string[], now?: number, onSaved?: (game: any) => void }} input
 *   `member` is the member's record, for the name the roster keeps. `onSaved`
 *   is called once the seat is written, with the game as saved, before the
 *   club is told: its answer can be long in coming, and the organiser need
 *   not wait for it to go on to the next player.
 * @returns {Promise<
 *   { ok: true, game: any, flight: number, sync: BookingSync }
 *   | { ok: false, why: 'gone' | 'denied' | 'closed' | 'in' | 'full' }
 *   | { ok: false, why: 'conflict', game: any }
 * >}
 */
export async function addPlayer({ io, me, game, member, flight, beside = [], now = Date.now(), onSaved }) {
  const target = { flight, beside };
  const seen = addVerdict(game, me, member, target, now);
  if (!seen.ok) return { ok: false, why: seen.why };

  const games = await io.loadGames();
  const conflict = timeConflict(games, member.id, games.find(g => g && g.id === game.id) || game);
  if (conflict) return { ok: false, why: 'conflict', game: conflict };

  const player = rosterPlayer(member, now);
  /** @type {any} */
  let verdict = null;
  const saved = await io.changeRoster(game.id, (current) => {
    verdict = addVerdict(current, me, player, target, now);
    return verdict.ok ? { groups: verdict.groups, waitingList: verdict.waitingList } : null;
  });
  if (!saved || !verdict?.ok) return { ok: false, why: verdict && !verdict.ok ? verdict.why : 'gone' };

  // The member is in the game from here on: nothing below undoes that.
  if (onSaved) quietly(() => onSaved(saved));
  for (const other of waitlistConflicts(games, member.id, saved)) quietly(() => io.leaveWaitingList(other.id, member.id));
  const sync = await syncBooking(io, saved, me.id);
  return { ok: true, game: saved, flight: verdict.flight, sync };
}

/**
 * Take a player out of the game (V1: handleRemovePlayer): their seat goes to
 * whoever has waited longest, and a seat that changed hands is changed on
 * the tee-time booking. `promoted` names who came off the waiting list.
 * `onSaved` is called once the roster is written, before the club is told.
 *
 * @param {{ io: ManageIo, me: any, game: any, playerId: string, now?: number, onSaved?: (game: any) => void }} input
 * @returns {Promise<
 *   { ok: true, game: any, was: 'group' | 'waiting', promoted: string[], sync: BookingSync }
 *   | { ok: false, why: 'gone' | 'denied' | 'closed' | 'out' }
 * >}
 */
export async function removePlayer({ io, me, game, playerId, now = Date.now(), onSaved }) {
  const seen = removeVerdict(game, me, playerId, now);
  if (!seen.ok) return { ok: false, why: seen.why };

  /** @type {any} */
  let verdict = null;
  const saved = await io.changeRoster(game.id, (current) => {
    verdict = removeVerdict(current, me, playerId, now);
    return verdict.ok ? { groups: verdict.groups, waitingList: verdict.waitingList } : null;
  });
  if (!saved || !verdict?.ok) return { ok: false, why: verdict && !verdict.ok ? verdict.why : 'gone' };

  if (onSaved) quietly(() => onSaved(saved));
  const sync = verdict.was === 'group' ? await syncBooking(io, saved, me.id) : 'none';
  return { ok: true, game: saved, was: verdict.was, promoted: verdict.promoted.map((/** @type {any} */ p) => p.id), sync };
}

/**
 * Move a player into another flight, or off the waiting list into a flight
 * with a free seat (moveVerdict), on the database's copy. Nobody is sent a
 * notice, as for an add. A player who came off the waiting list has a seat
 * now, so a booked tee time is given the game's players; a move between
 * flights changes nobody's seat on the booking.
 *
 * `swapId`: changes places with that player of the flight instead (moveVerdict).
 * @param {{ io: ManageIo, me: any, game: any, playerId: string, flight: number, beside?: string[], swapId?: string | null, now?: number, onSaved?: (game: any) => void }} input
 * @returns {Promise<
 *   { ok: true, game: any, from: number | 'waiting', flight: number, sync: BookingSync }
 *   | { ok: false, why: 'gone' | 'denied' | 'closed' | 'out' | 'same' | 'full' }
 * >}
 */
export async function movePlayer({ io, me, game, playerId, flight, beside = [], swapId = null, now = Date.now(), onSaved }) {
  const target = { flight, beside, swapId };
  const seen = moveVerdict(game, me, playerId, target, now);
  if (!seen.ok) return { ok: false, why: seen.why };

  /** @type {any} */
  let verdict = null;
  const saved = await io.changeRoster(game.id, (current) => {
    verdict = moveVerdict(current, me, playerId, target, now);
    return verdict.ok ? { groups: verdict.groups, waitingList: verdict.waitingList } : null;
  });
  if (!saved || !verdict?.ok) return { ok: false, why: verdict && !verdict.ok ? verdict.why : 'gone' };

  if (onSaved) quietly(() => onSaved(saved));
  const sync = verdict.from === 'waiting' ? await syncBooking(io, saved, me.id) : 'none';
  return { ok: true, game: saved, from: verdict.from, flight: verdict.flight, sync };
}

/**
 * Add a flight to the game, or take its empty last one away
 * (flightsVerdict), on the database's copy: the flights, the waiting list
 * and the count of flights are written together. Never at the club's own
 * course, so no booking is told.
 *
 * @param {{ io: ManageIo, me: any, game: any, what: 'add' | 'drop', now?: number }} input
 * @returns {Promise<
 *   { ok: true, game: any, flightCount: number, promoted: string[] }
 *   | { ok: false, why: 'gone' | 'denied' | 'closed' | 'fixed' | 'most' | 'least' | 'taken' }
 * >}
 */
export async function changeFlights({ io, me, game, what, now = Date.now() }) {
  const seen = flightsVerdict(game, me, what, now);
  if (!seen.ok) return { ok: false, why: seen.why };

  /** @type {any} */
  let verdict = null;
  const saved = await io.changeRoster(game.id, (current) => {
    verdict = flightsVerdict(current, me, what, now);
    return verdict.ok ? { groups: verdict.groups, waitingList: verdict.waitingList, flightCount: verdict.flightCount } : null;
  });
  if (!saved || !verdict?.ok) return { ok: false, why: verdict && !verdict.ok ? verdict.why : 'gone' };
  return { ok: true, game: saved, flightCount: verdict.flightCount, promoted: verdict.promoted.map((/** @type {any} */ p) => p.id) };
}

/**
 * Invite members to the game (V1: handleInvite): they go on the game's list
 * of the invited — which is also what lets them see a game kept from
 * everyone else — and each is sent the invitation, the notice V1 sends.
 * `invited` are the ones this call put on the list; a member it found there
 * already is not sent a second invitation. The notices are started and not
 * waited for, as the ones about a join are.
 *
 * @param {{ io: InviteIo, me: any, game: any, ids: string[], now?: number }} input
 * @returns {Promise<
 *   { ok: true, game: any, invited: string[] }
 *   | { ok: false, why: 'gone' | 'denied' | 'locked' }
 * >}
 */
export async function inviteMembers({ io, me, game, ids, now = Date.now() }) {
  const seen = inviteVerdict(game, me, ids, now);
  if (!seen.ok) return { ok: false, why: seen.why };
  if (!seen.fresh.length) return { ok: true, game, invited: [] };

  /** @type {any} */
  let verdict = null;
  const saved = await io.changeInvited(game.id, (current) => {
    verdict = inviteVerdict(current, me, ids, now);
    return verdict.ok && verdict.fresh.length ? verdict.invitedIds : null;
  });
  if (verdict && !verdict.ok) return { ok: false, why: verdict.why };
  if (!saved) {
    // Nothing written. When the game was last asked, every one of them was on
    // its list already; a write that was meant and did not happen is a game
    // that has gone since (the database does not ask about a game it has not got).
    return verdict && !verdict.fresh.length ? { ok: true, game, invited: [] } : { ok: false, why: 'gone' };
  }

  const notice = rosterNotice('invite', saved, storedUsername(me));
  for (const id of verdict.fresh) quietly(() => io.sendNotice(id, notice));
  return { ok: true, game: saved, invited: verdict.fresh };
}

// ---- A flight on a tee time of its own (the club's own course) ----

/**
 * @typedef {{
 *   loadGame: (gameId: string) => Promise<any | null>,
 *   bookingPeople: (memberIds: string[]) => Promise<Record<string, any>>,
 *   createHold: (slotId: any, players: number, holes: number) => Promise<any>,
 *   confirmBooking: (holdId: any, customer: any, players: any[]) => Promise<any>,
 *   changeFlights: (gameId: string, change: (game: any) => Record<string, any> | null) => Promise<any | null>,
 *   syncPlayers: (gameId: string, players: any[], flight?: string) => Promise<any>,
 *   appendLog: (gameId: string, entry: any) => Promise<any>,
 * }} FlightIo
 *
 * `createHold` and `confirmBooking` book a tee time with the club, as the
 * game's own was booked when it was made (game-create.js). `changeFlights`
 * is `changeRoster` for the flights and their bookings: it writes what
 * `change` answers with over the game as the database holds it, or nothing
 * when it answers null, and resolves with the game as saved or null.
 */

/**
 * Add a flight to a game at the club's own course, on a tee time of its own
 * (the owner's word of 2026-12-20 and 2026-12-22): the organiser picks a
 * free tee time of the game's day and players from the waiting list; the
 * tee time is booked with the club for those players, the organiser as the
 * one who booked it, and each of them pays for their own seat on it; then
 * the players move from the waiting list into the new flight.
 *
 * A booking the club refuses adds no flight ('booking': another tee time can
 * be picked). Players who left the waiting list in the meantime are not
 * moved, and the club is given the players who were; if none was left, no
 * flight is added and the organiser is given the new booking's code to give
 * it back at the clubhouse ('moved').
 *
 * @param {{ io: FlightIo, me: any, game: any, slot: any, ids: string[], now?: number }} input
 *   `me` is the organiser's own record: the club is told who booked.
 * @returns {Promise<
 *   { ok: true, game: any, index: number, bookingCode: string | null, sync: BookingSync }
 *   | { ok: false, why: 'gone' | 'course' | 'denied' | 'locked' | 'noBooking' | 'most' | 'nobody' }
 *   | { ok: false, why: 'moved', bookingCode: string }
 *   | { ok: false, why: 'booking', step: 'hold' | 'confirm', message: string }
 * >}
 */
export async function addBookedFlight({ io, me, game, slot, ids, now = Date.now() }) {
  const seen = addFlightVerdict(game, me, now);
  if (!seen.ok) return { ok: false, why: seen.why };
  const fresh = await io.loadGame(game.id);
  const verdict = addFlightVerdict(fresh, me, now);
  if (!verdict.ok) return { ok: false, why: verdict.why };
  const want = new Set(ids);
  const picked = verdict.waiting.filter(p => want.has(p.id)).slice(0, verdict.most);
  if (!picked.length) return { ok: false, why: 'nobody' };

  const people = await io.bookingPeople(picked.map(p => p.id));
  const players = picked.map(p => bookingPlayerOf(people?.[p.id] || p));
  /** @type {'hold' | 'confirm'} */
  let step = 'hold';
  let booking;
  try {
    const hold = await io.createHold(slot.slotId, players.length, teeSheetHoles(fresh.holes));
    step = 'confirm';
    const confirmed = await io.confirmBooking(hold?.holdId, bookingCustomer(me), players);
    if (!confirmed?.bookingId) throw new Error('no booking id');
    booking = { bookingId: confirmed.bookingId, bookingCode: confirmed.bookingCode || null };
  } catch (/** @type {any} */ err) {
    const message = String(err?.message || err);
    quietly(() => io.appendLog(game.id, logEntry(`flight_${step}_failed`, { by: me.id, slotId: slot.slotId, error: message, httpStatus: err?.status ?? null })));
    return { ok: false, why: 'booking', step, message };
  }

  /** @type {any} */
  let made = null;
  const saved = await io.changeFlights(game.id, (current) => {
    made = addFlightVerdict(current, me, now).ok ? withNewFlight(current, { ids: picked.map(p => p.id), booking, slot }) : null;
    return made ? made.fields : null;
  });
  if (!saved || !made) {
    // Booked for nobody: the club holds a tee time no flight is on. The
    // organiser is given its code to give it back at the clubhouse, and the
    // log keeps it for the admin.
    quietly(() => io.appendLog(game.id, logEntry('flight_unused', { by: me.id, detail: booking.bookingCode || booking.bookingId })));
    return { ok: false, why: 'moved', bookingCode: String(booking.bookingCode || booking.bookingId) };
  }
  const key = flightKey(made.index);
  quietly(() => io.appendLog(game.id, logEntry('flight_booked', { by: me.id, detail: `${key} ${booking.bookingCode || booking.bookingId}` })));
  // The club was given the players as picked; if fewer moved, it is told who did.
  const sync = made.moved.length === picked.length ? 'ok' : await syncBooking(io, saved, me.id);
  return { ok: true, game: saved, index: made.index, bookingCode: booking.bookingCode ? String(booking.bookingCode) : null, sync };
}
