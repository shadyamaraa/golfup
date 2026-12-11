// The «Флайтууд» tab of a stroke-play tournament's page, apart from any
// screen: the flights of every drawn round sorted by what they are doing —
// on the course, still to tee off, finished — the member's own first, a
// round that is wholly in folded away; and one flight's card to read hole by
// hole, with who may go on to enter its strokes. V1's tab has its own lines
// for the sorting (src/strokeplay-flights.js: renderSpFlights, detailHTML,
// viewerPid, canEnter); the V2 mobile app's tab reads it from here, and
// scripts/test-tournament-flights.mjs runs V1's own module beside this file
// and holds the two to the same answer. What a flight's card holds — its
// state, its rows, its grid — is strokeplay.js's (spFlightCards,
// spFlightGrid), which V1 and this file both read. Pure: the viewer is
// passed in, and nothing here words anything — a screen does that.
//
// Where it parts from V1's lines, on purpose:
//   - a tournament that is not stroke play has no flights here, whatever was
//     left on its record; V1's lines would draw them, but its page never
//     asks them to (tournament-page.js: tnTabs);
//   - a flight's card is read only for a flight the tab shows: one drawn in
//     a round the tournament has. V1's open card follows any round's;
//   - a flight does not wait for a player who has left the tournament — WD,
//     DQ and the like (tournament-sheet.js: isRetired). It is finished once
//     every card still being played is in, and the hole it is on is the
//     first one such a card still has empty. V1's lines wait for every card:
//     a flight one player walked off stays on the course for ever there, on
//     the hole where they stopped — though V1's own reading of the whole
//     field leaves such players out, and calls the tournament final without
//     them (strokeplay.js: spFieldComplete).

import { SP_HOLES, spFlightCards, spFlightGrid, spFollowHole, spPlayerGroup, teamMemberIds } from './strokeplay.js';
import { tnKind } from './matchplay.js';
import { isRetired } from './tournament-sheet.js';

/** What a flight is doing, in the order the tab reads them (V1: renderSpFlights): on the course, still to tee off, finished. */
export const FLIGHT_STATES = ['LIVE', 'UPCOMING', 'COMPLETED'];

/**
 * The roster entry of whoever looks at the flights (V1: viewerPid): the one
 * kept under their id, or else an older one that carries it. null for
 * anybody else.
 *
 * The scorer finds a member the same way (strokeplay.js: canScoreSp), so a
 * flight this marks as the member's own is one whose card lets them write.
 * The board's way to a card looks a member up a little differently
 * (tournament-page.js: playerId, the first entry that is either); the two
 * part only on a roster that holds one member twice.
 */
export function flightViewer(players, userId) {
  if (!userId || !players) return null;
  if (players[userId]) return userId;
  return Object.keys(players).find(pid => players[pid]?.userId === userId) || null;
}

/** An official may enter any flight's strokes (V1: canEnter). */
const official = (viewer) => !!viewer && (viewer.role === 'admin' || viewer.role === 'marshal');

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/**
 * One flight's card as the tab has it (strokeplay.js: spFlightCards), read
 * from a draw that holds that flight alone. A card is made of its own flight
 * and of nothing else in the draw, so this is the card the whole draw would
 * give — and a page that asks for one flight, or for each flight of a round
 * in turn, does not read every flight of every round each time it asks.
 */
function flightCard(tn, round, gid) {
  const drawn = tn?.sp?.groups?.[round];
  if (drawn === null || drawn === undefined || !own(drawn, gid)) return null;
  const alone = { ...tn, sp: { ...tn.sp, groups: { [round]: { [gid]: drawn[gid] } } } };
  return spFlightCards(alone).find(c => c.round === round && c.gid === gid) || null;
}

/**
 * Who in a flight has left the tournament, and as what: the roster's status
 * of each, trimmed and in capitals («WD»), by the id their row goes under.
 * An entry that has left — a player, a team — and, where each of a team
 * plays their own ball, its members with it; a member who has left on their
 * own account as well.
 */
function leftFrom(tn, round, gid) {
  const players = tn?.sp?.players || {};
  const left = new Map();
  const mark = (pid, status) => { if (!left.has(pid)) left.set(pid, String(status).trim().toUpperCase()); };
  for (const pid of Object.keys(tn?.sp?.groups?.[round]?.[gid]?.players || {})) {
    const p = players[pid];
    if (!p) continue;
    if (isRetired(p.status)) mark(pid, p.status);
    for (const m of teamMemberIds(p)) {
      if (isRetired(p.status)) mark(m, p.status);
      else if (isRetired(players[m]?.status)) mark(m, players[m].status);
    }
  }
  return left;
}

/**
 * What a flight is doing, by its rows (`holesIn` on each): finished once
 * every card still being played has every hole — all of them, where nobody
 * is left to play; on the course once any card has a hole; to come before.
 * A pair's better ball is nobody's card. With nobody gone this is V1's own
 * reading (strokeplay.js: spFlightCards).
 */
function stateOf(rows, left) {
  const cards = rows.filter(r => r.kind !== 'pair');
  if (cards.length && cards.every(r => left.has(r.pid) || r.holesIn >= SP_HOLES)) return 'COMPLETED';
  return cards.some(r => r.holesIn > 0) ? 'LIVE' : 'UPCOMING';
}

/**
 * The flights as the «Флайтууд» tab reads them (V1: renderSpFlights): a
 * shelf for each state that has flights, in FLIGHT_STATES' order —
 * `{ state, count, rounds }`. Within a shelf the rounds stand in order, each
 * `{ round, folded, flights }`; within a round the member's own flight comes
 * first, then the draw's order.
 *
 * `folded`: the round is wholly in — every flight of it finished — so the
 * tab keeps it folded until it is asked for. Only a finished shelf has such
 * rounds: while one flight of a round is still out, its finished flights
 * stand open.
 *
 * A flight is its card (strokeplay.js: spFlightCards) — its `state` read
 * without waiting for those who have left, each row with `left`, the status
 * its player left as («WD»; '' for one still playing) — and two things about
 * the reader: `mine`, the flight they stand in that round; `canEnter`, they
 * may go on to enter its strokes — an admin and a marshal any flight's, a
 * member their own — which nobody may once the flight is finished.
 *
 * @param {{ id?: string, role?: string }|null|undefined} viewer
 */
export function tnFlights(tn, viewer) {
  if (tnKind(tn) !== 'stroke') return [];
  const cards = spFlightCards(tn).map((c) => {
    const left = leftFrom(tn, c.round, c.gid);
    return { ...c, state: stateOf(c.rows, left), rows: c.rows.map(r => ({ ...r, left: left.get(r.pid) || '' })) };
  });
  const players = tn?.sp?.players || {};
  const me = flightViewer(players, viewer?.id);
  const anyFlight = official(viewer);
  const whollyIn = (round) => cards.every(c => c.round !== round || c.state === 'COMPLETED');

  return FLIGHT_STATES.map((state) => {
    const flights = cards.filter(c => c.state === state).map((c) => {
      const mine = !!me && c.gid === spPlayerGroup(players, me, c.round);
      return { ...c, mine, canEnter: !!viewer && (anyFlight || mine) && state !== 'COMPLETED' };
    });
    // V1's order, in V1's words: the round, the member's own, the flight's number as the record holds it.
    flights.sort((a, b) => (a.round - b.round) || (Number(b.mine) - Number(a.mine)) || ((a.number ?? 0) - (b.number ?? 0)));
    const rounds = [];
    for (const f of flights) {
      const last = rounds[rounds.length - 1];
      if (last && last.round === f.round) last.flights.push(f);
      else rounds.push({ round: f.round, folded: state === 'COMPLETED' && whollyIn(f.round), flights: [f] });
    }
    return { state, count: flights.length, rounds };
  }).filter(shelf => shelf.count > 0);
}

/**
 * One flight's card to read (V1: detailHTML, behind a card of the tab): what
 * the tab says of the flight — its number, its tee time and start hole, its
 * state, whether it is the reader's own and whether they may enter its
 * strokes — and `grid`, every row hole by hole (strokeplay.js: spFlightGrid),
 * each with `left` as on the tab. What the grid says of the flight as a
 * whole does not wait for those who have left either: `hole`, the hole it is
 * on; `complete`; `full`, the holes every card still being played has.
 *
 * null for a flight the tab does not show: one that is not there, one drawn
 * in a round the tournament does not have, any flight of a tournament that
 * is not stroke play.
 *
 * @param {{ id?: string, role?: string }|null|undefined} viewer
 */
export function tnFlight(tn, round, gid, viewer) {
  if (tnKind(tn) !== 'stroke' || typeof gid !== 'string') return null;
  const card = flightCard(tn, round, gid);
  const grid = card ? spFlightGrid(tn, round, gid) : null;
  if (!card || !grid) return null;
  const players = tn?.sp?.players || {};
  const me = flightViewer(players, viewer?.id);
  const mine = !!me && gid === spPlayerGroup(players, me, round);
  const left = leftFrom(tn, round, gid);
  const state = stateOf(card.rows, left);
  // The cards still being played: the ones a hole is waited for.
  const awaited = grid.rows.filter(r => r.kind !== 'pair' && !left.has(r.pid)).map(r => r.pid);
  const has = (pid, hole) => !!tn?.sp?.scores?.[pid]?.[round]?.[hole];
  return {
    round: card.round, gid: card.gid, number: card.number, teeTime: card.teeTime, startHole: card.startHole,
    state, thru: card.thru,
    mine,
    canEnter: !!viewer && (official(viewer) || mine) && state !== 'COMPLETED',
    grid: {
      ...grid,
      rows: grid.rows.map(r => ({ ...r, left: left.get(r.pid) || '' })),
      hole: spFollowHole(tn, tn.sp.groups[round][gid], awaited, round),
      complete: state === 'COMPLETED',
      full: grid.full.map((_, i) => awaited.length > 0 && awaited.every(pid => has(pid, i + 1))),
    },
  };
}
