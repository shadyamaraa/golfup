// Who is in a game: its flights and its waiting list, and the two moves that
// change them — a player takes a seat, a player gives theirs up. Moved out of
// src/app.js (handleJoin, handleAddPlayer, handleLeave, handleRemovePlayer,
// fillFromWaitingList, cleanEmptyGroups) so the V2 mobile app seats a player
// exactly where V1 does. Pure: a game goes in, the new lists come out, and
// the game itself is left as it was.
//
// A roster is read here before it is changed. The database hands a list back
// as an object once its keys have gaps, and as an array with holes in it when
// only a few are missing; a flight that was emptied while a later one still
// has players is such a gap. V1's own lines took `game.groups` as it came,
// and so put a joiner on the waiting list of a game with free seats, or
// stopped with an error. Read through rosterOf, neither happens.
//
// What is written back is always the whole of both lists. A change made from
// a copy of the game that is a moment old loses whatever happened in that
// moment — which is how V1 saves (store.saveGame). The mobile app makes the
// same change inside a transaction instead (packages/core/src/game-join.js).

import { APP_CONFIG } from './config.js';
import { ensureArray, ensureGroups, gameStartMs, isPlayerInGame } from './game-time.js';

/** A game's roster can be changed until an hour after its tee time. */
export const ROSTER_LOCK_AFTER_MS = 60 * 60 * 1000;

/**
 * Whether the game is past changing: an hour after its tee time (V1:
 * renderGameView, isReadOnly). A game whose start cannot be read never locks.
 * @param {{ date?: string, time?: string } | null | undefined} game
 */
export function rosterLocked(game, now = Date.now()) {
  if (!game) return false;
  const start = gameStartMs(game);
  return !isNaN(start) && start + ROSTER_LOCK_AFTER_MS < now;
}

/**
 * How many play in one flight. A game that does not say is read the way its
 * page shows it (gameSeats in game-list.js): four.
 * @param {{ groupSize?: number | string } | null | undefined} game
 */
export const flightSize = (game) => Number(game?.groupSize) || APP_CONFIG.defaultGroupSize;

/** The most flights the organiser can give one game. */
export const FLIGHT_COUNT_MAX = 8;

/**
 * How many flights the game keeps open, empty ones included (the owner's
 * word of 2026-12-21: on a course whose tee times are not booked through the
 * app, the organiser says how many flights a game has). A game that does not
 * say — every game V1 made, and every game at the club's own course, where a
 * booked tee time is one flight — has one; more come only as the roster
 * outgrows it (game-edit.js, reflowRoster).
 *
 * The database keeps no empty list, so an empty flight is known only by this
 * count: `flightCount` on the game.
 * @param {{ flightCount?: number | string } | null | undefined} game
 */
export function flightCountOf(game) {
  const n = Math.trunc(Number(game?.flightCount));
  return n > 1 ? Math.min(n, FLIGHT_COUNT_MAX) : 1;
}

/**
 * The game's flights and its waiting list as plain lists, whatever shape the
 * database handed them back in. There is always a first flight; a gap in the
 * flights is an empty flight, and a gap in a list is nothing at all. The
 * lists are new ones: changing them does not change the game.
 * @param {any} game
 * @returns {{ groups: any[][], waitingList: any[] }}
 */
export function rosterOf(game) {
  // Array.from, not map: map steps over a hole and leaves it a hole.
  const groups = Array.from(ensureGroups(game?.groups), grp => ensureArray(grp).filter(Boolean));
  // The flights the organiser asked for are there though nobody sits in them yet.
  while (groups.length < flightCountOf(game)) groups.push([]);
  return { groups, waitingList: ensureArray(game?.waitingList).filter(Boolean) };
}

/** Whether a player who joined now would get a seat, not a place on the waiting list. */
export function hasFreeSeat(game) {
  const size = flightSize(game);
  return rosterOf(game).groups.some(grp => grp.length < size);
}

/**
 * A player takes a seat: in the first flight with room, and with none, at the
 * end of the waiting list.
 * @param {any} game
 * @param {object} player the roster's entry for them: { id, name, joinedAt, … }
 * @returns {{ groups: any[][], waitingList: any[], seated: boolean }}
 */
export function seatPlayer(game, player) {
  const { groups, waitingList } = rosterOf(game);
  const size = flightSize(game);
  const flight = groups.find(grp => grp.length < size);
  if (flight) flight.push(player);
  else waitingList.push(player);
  return { groups, waitingList, seated: !!flight };
}

/**
 * A player gives up their place — a seat in a flight, or else the place on
 * the waiting list. Every free seat is then given to whoever has waited
 * longest, and a flight left with nobody is dropped (the first one stays,
 * so a game always has a flight).
 *
 * A member the roster names more than once (two joins that crossed) is taken
 * out everywhere: they leave the game, not one of their places in it.
 *
 * `was` says where they were — null when they were not in the game at all —
 * and `promoted` who came off the waiting list into a seat.
 *
 * @param {any} game
 * @param {string} playerId
 * @returns {{ groups: any[][], waitingList: any[], was: 'group' | 'waiting' | null, promoted: any[] }}
 */
export function unseatPlayer(game, playerId) {
  const roster = rosterOf(game);
  const size = flightSize(game);
  const them = (p) => !!playerId && p.id === playerId;

  let seated = false;
  let groups = roster.groups.map((grp) => {
    const rest = grp.filter(p => !them(p));
    if (rest.length !== grp.length) seated = true;
    return rest;
  });
  const waitingList = roster.waitingList.filter(p => !them(p));
  const waited = waitingList.length !== roster.waitingList.length;

  const promoted = [];
  for (const grp of groups) {
    while (grp.length < size && waitingList.length > 0) {
      const next = waitingList.shift();
      grp.push(next);
      promoted.push(next);
    }
  }
  const kept = flightCountOf(game);
  groups = groups.filter((grp, i) => i < kept || grp.length > 0);

  return { groups, waitingList, was: seated ? 'group' : waited ? 'waiting' : null, promoted };
}

const isGame = (game) => !!game && typeof game === 'object' && game.status !== 'deleted';

/**
 * May this player join, and where would they sit? Asked of the game as it
 * stands — on the page before anything is sent, and again on the database's
 * own copy at the moment of writing.
 *   'gone'    there is no such game any more
 *   'in'      they are in it already (in a flight or waiting)
 *   'locked'  it teed off more than an hour ago
 * @param {any} game
 * @param {{ id: string }} player
 * @returns {{ ok: false, why: 'gone' | 'in' | 'locked' }
 *   | { ok: true, groups: any[][], waitingList: any[], seated: boolean }}
 */
export function joinVerdict(game, player, now = Date.now()) {
  if (!isGame(game)) return { ok: false, why: 'gone' };
  if (isPlayerInGame(game, player?.id)) return { ok: false, why: 'in' };
  if (rosterLocked(game, now)) return { ok: false, why: 'locked' };
  return { ok: true, ...seatPlayer(game, player) };
}

/**
 * May this player leave, and what does the roster look like without them?
 *   'gone'    there is no such game any more
 *   'out'     they are not in it
 *   'locked'  it teed off more than an hour ago
 * @param {any} game
 * @param {string} playerId
 * @returns {{ ok: false, why: 'gone' | 'out' | 'locked' }
 *   | { ok: true, groups: any[][], waitingList: any[], was: 'group' | 'waiting' | null, promoted: any[] }}
 */
export function leaveVerdict(game, playerId, now = Date.now()) {
  if (!isGame(game)) return { ok: false, why: 'gone' };
  if (!isPlayerInGame(game, playerId)) return { ok: false, why: 'out' };
  if (rosterLocked(game, now)) return { ok: false, why: 'locked' };
  return { ok: true, ...unseatPlayer(game, playerId) };
}

/**
 * The members seated in the game's flights, each once, in flight order: the
 * ones a tee-time booking is for.
 * @param {any} game
 * @returns {string[]}
 */
export function seatedIds(game) {
  const ids = rosterOf(game).groups.flat().map(p => p.id);
  return [...new Set(ids.filter(id => typeof id === 'string' && id))];
}

/**
 * Everyone in the game but one member — in a flight or waiting, each once:
 * the people told when that member joins or leaves.
 * @param {any} game
 * @param {string} [exceptId]
 * @returns {string[]}
 */
export function othersIn(game, exceptId) {
  const { groups, waitingList } = rosterOf(game);
  const ids = [...groups.flat(), ...waitingList].map(p => p.id);
  return [...new Set(ids.filter(id => typeof id === 'string' && id && id !== exceptId))];
}
