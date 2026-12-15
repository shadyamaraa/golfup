// Entering the strokes of a stroke-play tournament, apart from any screen: a
// flight's cards a hole at a time — or one card on its own, in a round that
// is not drawn for it — who may mark which of them, the hole the flight is
// on, the holes in the order it plays them, what «+» and «−» make of a hole,
// each card's live place on the board, a Four-Ball pair's better ball, and
// two teams in a flight read as a match. V1's pages have their own lines for
// these (src/strokeplay-score.js: renderSpGroupScorer, renderSpScorer); the V2
// mobile app's screen reads them from here, and
// scripts/test-tournament-score.mjs runs V1's two pages beside this file and
// holds them to the same answer. Who may mark a card, the cards of a flight,
// the board and the match are strokeplay.js's (canScoreSp, spFlightGrid,
// spLiveStandings, fourballRound, spFlightMatch), which V1 and this file both
// read; the stepper is the game scorer's (game-card.js: stepStrokes). Pure:
// the reader and the time are passed in, and nothing here words anything — a
// screen does that.
//
// Where it parts from V1's lines, on purpose:
//   - a hole is stepped, never typed — on a card on its own as well. V1's
//     page of one card takes a typed figure, up to 19; its flight's page
//     steps, and stops at 15. Nothing past 15 is entered from here;
//   - the holes are stepped through in the order the flight plays them: from
//     the hole it starts on round to the one before it, 18 leading on to 1.
//     V1 steps from 1 to 18 whatever the start, and stops at both ends;
//   - a flight does not wait for a player who has left the tournament
//     (tournament-flights.js): the hole it is on, the holes that are in and
//     whether it is finished are read from the cards still being played;
//   - strokes are entered on a card that is somebody's (tournament-card.js:
//     cardKind): a player's own ball, or the one ball of a team. Not on a
//     Four-Ball pair's, which has none of its own, and not on the own card of
//     a member of a team that plays one ball — V1 keeps strokes there that no
//     board reads;
//   - a team's members are the ones the roster holds (tournament-card.js).
//     V1 names a member the roster has lost by their key;
//   - only a flight the «Флайтууд» tab shows is entered (tournament-flights.js:
//     tnFlight), and only a round the tournament has;
//   - a flight is entered where a card stands in it. One whose every player
//     the roster has lost has nothing to enter; V1's page draws its head over
//     no rows.

import {
  SP_HOLES, canScoreSp, isTeamEntry, spFlightMatch, spFollowHole, spLiveStandings, spPlayerCard, spPlayerGroup,
  spTeeOffMs, teamMemberIds, tnPars, tnSIs, tnScoring, tnTeamRank, fourballRound,
} from './strokeplay.js';
import { MAX_STROKES, stepStrokes } from './game-card.js';
import { cardKind, membersOf } from './tournament-card.js';
import { flightViewer, tnFlight } from './tournament-flights.js';
import { tnRounds } from './tournament-list.js';
import { isRetired } from './tournament-sheet.js';

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/** A reader who may be somebody: an official, or a member with an id (tournament-card.js). */
const someone = (viewer) => !!viewer
  && (viewer.role === 'admin' || viewer.role === 'marshal' || (typeof viewer.id === 'string' && viewer.id !== ''));

/** A card strokes are entered on: a player's own ball, a team's one ball. */
const entered = (tn, pid) => { const kind = cardKind(tn, pid); return kind === 'player' || kind === 'team'; };

/** Whether the reader may mark a card: one that is entered at all, by V1's own rule of who marks whom (strokeplay.js: canScoreSp). */
const mayMark = (tn, viewer, pid, round) => entered(tn, pid) && someone(viewer) && canScoreSp(viewer, pid, tn.sp.players, round);

/**
 * The eighteen holes in the order a flight plays them: from the hole it
 * starts on, round the course, to the one before it. A flight the draw gives
 * no start hole — or one that is no hole — starts on the first.
 */
export function playOrder(startHole) {
  const s = Number(startHole);
  const start = Number.isInteger(s) && s >= 1 && s <= SP_HOLES ? s : 1;
  return Array.from({ length: SP_HOLES }, (_, k) => ((start - 1 + k) % SP_HOLES) + 1);
}

/** For this long after a flight tees off, its page says how long it has been out (V1: elapsedText). */
export const PACE_SHOWN_MS = 8 * 3600000;

/**
 * How long a flight has been out, «2:50» — hours and minutes since it teed
 * off — while that was within the last eight hours (V1: elapsedText). null
 * before the off, on another day, and for a flight with no tee time or a
 * tournament with no first day.
 */
export function paceClock(tn, round, teeTime, now = Date.now()) {
  const ms = spTeeOffMs(tn, round, teeTime);
  if (ms === null) return null;
  const d = now - ms;
  if (!(d > 0 && d < PACE_SHOWN_MS)) return null;
  return `${Math.floor(d / 3600000)}:${String(Math.floor((d % 3600000) / 60000)).padStart(2, '0')}`;
}

/** The flight's entries the roster holds, in the order V1's pages read them (spFlightGrid): by name. */
function flightEntries(tn, round, gid) {
  const players = tn.sp.players;
  return Object.keys(tn.sp.groups[round][gid].players || {})
    .filter(pid => players[pid])
    .sort((a, b) => String(players[a].name || '').localeCompare(String(players[b].name || '')));
}

/**
 * What the reader asked to enter, found: a flight (`{ round, gid }`), or the
 * flight a card stands in that round — and the card on its own where the
 * round is not drawn for it (`{ round, pid }`). Asked for by both, it is the
 * flight, and where that is not there, what the card leads to. null where
 * there is nothing to enter: a round the tournament does not have, a flight
 * the «Флайтууд» tab does not show or one with no card left in it, a key
 * that is nobody's card, a pair's.
 */
function target(tn, { round, gid = null, pid = null, viewer = null }) {
  if (!Number.isInteger(round) || round < 1 || round > tnRounds(tn)) return null;
  if (typeof gid === 'string' && gid !== '') {
    const flight = tnFlight(tn, round, gid, viewer);
    // A flight with no card left in it — the roster has lost every player the draw put there — is nothing to enter.
    if (flight && flight.grid.rows.some(r => r.kind !== 'pair')) return { flight, pid: null };
  }
  if (!entered(tn, pid)) return null;
  // The pointer on a player is the draw's own: it may name a flight that is gone, or one a hand took the card out of.
  const flight = tnFlight(tn, round, spPlayerGroup(tn.sp.players, pid, round), viewer);
  return flight && flight.grid.rows.some(r => r.pid === pid) ? { flight, pid: null } : { flight: null, pid };
}

/**
 * Where an ask for score entry leads, before any of it is worked out: the
 * flight — `{ round, gid, pid: null }` — or the card on its own, `{ round,
 * gid: null, pid }`; null where there is nothing to enter. What a member's
 * way to their card is made from (tournament-page.js: scoreDoor names the
 * round, their flight in it and their own entry): asked for by both, a team
 * member's flight is found though they have no card of their own, and a
 * pointer to a flight that is gone leads to the card.
 *
 * @param {{ round: number, gid?: string|null, pid?: string|null, viewer?: object|null }} ask
 */
export function tnScoreTarget(tn, ask = {}) {
  const found = target(tn, ask);
  if (!found) return null;
  return found.flight ? { round: ask.round, gid: found.flight.gid, pid: null } : { round: ask.round, gid: null, pid: found.pid };
}

/**
 * Score entry, as its screen reads it (V1: renderSpGroupScorer; for a card
 * on its own, renderSpScorer). Asked for by a flight — `{ round, gid }` — or
 * by a card, `{ round, pid }`: then it is the flight the card stands in that
 * round, and the card on its own where the round is not drawn for it. null
 * where there is nothing to enter (see `target`).
 *
 *   kind      'flight', or 'card' for a card on its own;
 *   round     the round entered;
 *   gid       the flight's key; null for a card on its own;
 *   flight    what the draw says of the flight: { number, teeTime, startHole,
 *             state, mine } (tournament-flights.js: tnFlight); null for a
 *             card on its own;
 *   order     the holes in the order they are played (playOrder);
 *   follow    the hole the flight is on: the first, in that order, that a
 *             card still being played has empty; the last of the order once
 *             every hole is in (strokeplay.js: spFollowHole);
 *   hole      the hole shown: the one asked for (`hole`, 1 to 18), or else
 *             `follow`;
 *   at        that hole's place in the order, from 1: «7 / 18»;
 *   prev,
 *   next      the holes before and after it in the order; null at its ends;
 *   par, si   the hole's par and stroke index; null on a course whose card
 *             the app does not hold;
 *   points    the tournament is played for Stableford points;
 *   hasPars   the course's par for each hole is known;
 *   rows      a row for each card strokes are entered on (V1's rows, in V1's
 *             order — a Four-Ball's are its members, pair by pair):
 *               pid, name, kind ('player' | 'team');
 *               left      the status its player left the tournament as
 *                         («WD»), '' for one still playing;
 *               members   a team's members, [{ pid, name }]; [] for a player;
 *               pair      the Four-Ball pair a member plays for, as the
 *                         flight has it: { pid, name }; null for anybody else;
 *               mine      the reader's own card, or their team's ball;
 *               editable  the reader may mark it (canScoreSp, on a card that
 *                         is entered at all);
 *               strokes   the hole shown: its strokes, null when not entered;
 *               cls       how they read against par (strokeplay.js:
 *                         holeDiffClass); null with none, or with no par;
 *               canMinus,
 *               canPlus   what the stepper may still do (game-card.js);
 *               total     the round so far: { gross, holesIn, toPar } —
 *                         `toPar` null on a course with no pars;
 *               thru      «12», «F», '' before the first hole;
 *               roundPoints  the round's Stableford points so far; null where
 *                         the tournament is not played for them, or they
 *                         cannot be counted;
 *               place     its live place on the board (strokeplay.js:
 *                         spLiveStandings): { rank, label, total } — `total`
 *                         as the board has it, over every round; null for a
 *                         card with no line of its own (a pair's member) and
 *                         one that holds no place (WD, a missed cut);
 *   pairs     a Four-Ball's pairs in the flight, under their members' rows
 *             (V1: teamLinesHTML): { pid, name, holesIn, gross: { gross,
 *             toPar }, net: { gross, toPar }, place } — the better ball so
 *             far, gross and net; [] in any other format;
 *   match     two teams in a flight of a tournament whose teams play matches
 *             (V1: matchLineHTML; strokeplay.js: spFlightMatch): { a, b —
 *             each { pid, name } — settled, status, allowance }; null
 *             otherwise;
 *   full      for each hole 1 to 18, whether every card still being played
 *             has it;
 *   complete  every card still being played has every hole;
 *   canEnter  some row is the reader's to mark;
 *   standings the whole board, the flight's own lines marked (spLiveStandings);
 *   teeOff    the moment the flight tees off, in ms; null with no tee time,
 *             or no first day (strokeplay.js: spTeeOffMs).
 *
 * @param {{ round: number, gid?: string|null, pid?: string|null, hole?: number|null,
 *           viewer?: { id?: string, role?: string }|null }} ask
 */
export function tnScoreEntry(tn, ask = {}) {
  const { round, hole = null, viewer = null } = ask;
  const found = target(tn, ask);
  if (!found) return null;
  const players = tn.sp.players;
  const pars = tnPars(tn);
  const sis = tnSIs(tn);
  const points = tnScoring(tn) === 'stableford';
  const me = flightViewer(players, viewer?.id);
  const f = found.flight;

  // The entries the board marks as this flight's own, and the cards strokes are entered on.
  const entries = f ? flightEntries(tn, round, f.gid) : [found.pid];
  const cards = f
    ? f.grid.rows.filter(r => r.kind !== 'pair')
    : [spPlayerCard(tn, found.pid, round)].map(c => ({
      pid: c.pid, name: c.name, kind: cardKind(tn, c.pid), holes: c.holes, total: c.total, thru: c.thru,
      left: isRetired(c.status) ? String(c.status).trim().toUpperCase() : '',
    }));
  const pairRows = f ? f.grid.rows.filter(r => r.kind === 'pair') : [];
  const fourball = tn.format === 'fourball';
  const pairOf = new Map();
  if (fourball && f) {
    for (const pid of entries) {
      if (!isTeamEntry(players[pid])) continue;
      for (const m of teamMemberIds(players[pid])) if (!pairOf.has(m)) pairOf.set(m, { pid, name: players[pid].name || pid });
    }
  }

  const order = playOrder(f ? f.startHole : null);
  const follow = f ? f.grid.hole : spFollowHole(tn, null, [found.pid], round);
  const shown = Number.isInteger(hole) && hole >= 1 && hole <= SP_HOLES ? hole : follow;
  const at = order.indexOf(shown);
  const standings = spLiveStandings(tn, entries);
  const placeOf = (pid) => {
    const p = own(standings.of, pid) ? standings.of[pid] : null;
    return p && p.rank !== Infinity ? { rank: p.rank, label: p.posLabel, total: p.total } : null;
  };

  const rows = cards.map((c) => {
    const h = c.holes[shown - 1];
    const strokes = h.strokes;
    const editable = mayMark(tn, viewer, c.pid, round);
    const team = c.kind === 'team';
    return {
      pid: c.pid,
      name: c.name,
      kind: team ? 'team' : 'player',
      left: c.left,
      members: team ? membersOf(players, players[c.pid]).map(m => ({ pid: m, name: players[m].name || m })) : [],
      pair: pairOf.get(c.pid) || null,
      mine: !!me && (c.pid === me || (team && teamMemberIds(players[c.pid]).includes(me))),
      editable,
      strokes,
      cls: h.cls,
      canMinus: editable && strokes !== null,
      canPlus: editable && (strokes === null || strokes < MAX_STROKES),
      total: c.total,
      thru: c.thru,
      roundPoints: points && pars ? c.holes.reduce((n, x) => n + (x.points ?? 0), 0) : null,
      place: placeOf(c.pid),
    };
  });

  const pairs = pairRows.map((r) => {
    const best = fourballRound(tn, players[r.pid], round);
    return {
      pid: r.pid,
      name: r.name,
      holesIn: best.grossRound.holesIn,
      gross: { gross: best.grossRound.gross, toPar: best.grossRound.toPar },
      net: { gross: best.netRound.gross, toPar: best.netRound.toPar },
      place: placeOf(r.pid),
    };
  });

  const m = f && tnTeamRank(tn) === 'match' ? spFlightMatch(tn, round, entries) : null;
  const side = (pid) => ({ pid, name: players[pid]?.name || pid });

  return {
    kind: f ? 'flight' : 'card',
    round,
    gid: f ? f.gid : null,
    flight: f ? { number: f.number, teeTime: f.teeTime, startHole: f.startHole, state: f.state, mine: f.mine } : null,
    order,
    follow,
    hole: shown,
    at: at + 1,
    prev: at > 0 ? order[at - 1] : null,
    next: at < SP_HOLES - 1 ? order[at + 1] : null,
    par: Number(pars?.[shown]) || null,
    si: Number(sis?.[shown]) || null,
    points,
    hasPars: !!pars,
    rows,
    pairs,
    match: m ? { a: side(m.a), b: side(m.b), settled: m.settled, status: m.status, allowance: m.allowance } : null,
    full: f ? f.grid.full : cards[0].holes.map(h => h.strokes !== null),
    complete: f ? f.grid.complete : cards[0].total.holesIn >= SP_HOLES,
    canEnter: rows.some(r => r.editable),
    standings,
    teeOff: f ? spTeeOffMs(tn, round, f.teeTime) : null,
  };
}

/**
 * What a tap on a card's stepper writes (V1: the flight page's step buttons):
 * the hole's new strokes — null: the hole is emptied — and what it held
 * before. `dir` above zero is «+», anything else «−» (game-card.js:
 * stepStrokes): the first «+» on an empty hole puts its par, 4 on a course
 * with no card; «−» at one stroke empties it; nothing goes past 15.
 *
 * null where the tap changes nothing, where the card is not the reader's to
 * mark, and for a hole or a round that is none.
 *
 * @param {{ pid: string, round: number, hole: number, dir: number }} tap
 */
export function tapStroke(tn, viewer, { pid, round, hole, dir }) {
  if (!Number.isInteger(hole) || hole < 1 || hole > SP_HOLES) return null;
  if (!Number.isInteger(round) || round < 1 || round > tnRounds(tn)) return null;
  if (!mayMark(tn, viewer, pid, round)) return null;
  const h = spPlayerCard(tn, pid, round).holes[hole - 1];
  // A hole that holds more than the stepper goes to — typed on V1's page of one card — is only ever stepped down.
  if (dir > 0 && h.strokes !== null && h.strokes >= MAX_STROKES) return null;
  const strokes = stepStrokes(h.strokes, h.par, dir);
  return strokes === h.strokes ? null : { strokes, prev: h.strokes };
}

/**
 * How the places moved between two readings of the board (V1:
 * patchPositions, the «▲2» beside a place): for each card — or pair — that
 * held a place both times and holds another now, by how many: above zero is
 * up the board. `before` is the `ranks` of the reading before, null on the
 * first, which moves nobody; one that holds no place now is forgotten, so
 * coming back onto the board is no move either.
 *
 * @param {Map<string, number>|null} before
 * @param {{ pid: string, place: { rank: number }|null }[]} lines
 * @returns {{ ranks: Map<string, number>, moves: Map<string, number> }}
 */
export function placeMoves(before, lines) {
  const ranks = new Map();
  const moves = new Map();
  for (const line of lines) {
    if (!line.place) continue;
    ranks.set(line.pid, line.place.rank);
    const was = before ? before.get(line.pid) : undefined;
    if (was !== undefined && was !== line.place.rank) moves.set(line.pid, was - line.place.rank);
  }
  return { ranks, moves };
}
