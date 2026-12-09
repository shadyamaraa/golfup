// A card in a stroke-play tournament, apart from any screen: whose card a
// key of the roster opens, the round it opens on, the line the board gives
// it, the round hole by hole, the flight it stands in and whether the reader
// may go on to enter its strokes; and what its «Статистик» tab counts. V1's
// page has its own lines for these (src/strokeplay-card.js:
// renderSpPlayerCard, headerHTML); the V2 mobile app's page reads them from
// here, and scripts/test-tournament-card.mjs holds this file to V1's lines as
// they stood on 2026-12-08. What a card holds hole by hole and what its
// numbers come to is strokeplay.js's (spPlayerCard, spPlayerStats,
// fourballRound), which V1 and this file both read; the line with its place
// is the board's own (tournament-page.js: pageBoards). Pure: the reader is
// passed in, and nothing here words anything — a screen does that.
//
// Where it parts from V1's lines, on purpose:
//   - a card is somebody's the roster itself holds. V1 looks the key up as
//     it comes, so a name every object answers to («constructor») opens a
//     card there that is nobody's;
//   - a tournament that is not stroke play has no cards here, whatever was
//     left on its record — as it has no flights (tournament-flights.js);
//   - a fourball pair has a card: its better ball hole by hole, as a
//     flight's grid shows it (strokeplay.js: spFlightGrid), and its two
//     members, on whose own cards the strokes are. V1 opens the pair's own
//     card, which holds nothing, under the place and the total the board
//     gives the pair. Nobody enters strokes on a pair's card, and it has no
//     statistics of its own: its members' cards have both;
//   - where a team plays one ball the card is the team's, and a member has
//     none. V1 opens an empty one for a member;
//   - a card has been played in a round once the round holds a stroke. V1
//     takes whatever is kept under the round for one;
//   - the flight is one the round's draw has. V1 leads on to a flight's
//     card by the pointer on the player alone, the flight there or not;
//   - a round asked for that the tournament does not have is not asked for:
//     the card opens on its own round. V1's page only asks for the rounds it
//     offers.

import {
  SP_HOLES, spActive, spPlayerCard, spPlayerStats, spPlayerGroup, canScoreSp, fourballRound, holeDiffClass, spSegment,
  isTeamEntry, teamMemberIds, tnOneBall, tnPars, tnSIs, tnScoring, tnHasDivisions, entryDivision,
} from './strokeplay.js';
import { tnKind } from './matchplay.js';
import { activeRound } from './tournament-sheet.js';
import { tnRounds } from './tournament-list.js';
import { pageBoards } from './tournament-page.js';

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const isRecord = (v) => !!v && typeof v === 'object';
/** A roster entry the roster itself holds under this key, or null. */
const kept = (players, pid) =>
  (typeof pid === 'string' && pid !== '' && own(players, pid) && isRecord(players[pid]) ? players[pid] : null);

/**
 * What kind of card a key of the roster opens:
 *   'player' — a player's own, the strokes of their own ball;
 *   'team'   — a team's that plays one ball (a scramble, a foursome): the
 *              strokes are kept under the team;
 *   'pair'   — a fourball pair's: nothing is kept under it, and its card is
 *              the better ball of its two members' cards.
 * null where there is no card: a tournament that is not stroke play or has
 * no roster, a key the roster does not hold, and a member of a team that
 * plays one ball — the ball, and the card, are the team's.
 */
export function cardKind(tn, pid) {
  if (!spActive(tn) || tnKind(tn) !== 'stroke') return null;
  const p = kept(tn.sp.players, pid);
  if (!p) return null;
  if (isTeamEntry(p)) return tn.format === 'fourball' ? 'pair' : 'team';
  return tnOneBall(tn) ? null : 'player';
}

/** The roster entries a team is made of, in the order the team keeps them: those the roster holds, and no team among them. */
export const membersOf = (players, p) => teamMemberIds(p).filter((m) => { const e = kept(players, m); return !!e && !isTeamEntry(e); });

const thruOf = (total) => (total.holesIn >= SP_HOLES ? 'F' : total.holesIn ? String(total.holesIn) : '');

/**
 * A pair's round in the shape a card has (strokeplay.js: spPlayerCard): on
 * every hole the better of its members' balls, how that read against par,
 * the score running through the round, and the most points either member
 * made there — the row a flight's grid draws for the pair (spFlightGrid). A
 * pair has no handicap of its own: each member plays off theirs.
 */
function pairCard(tn, pid, round, cards) {
  const p = tn.sp.players[pid];
  const pars = tnPars(tn);
  const sis = tnSIs(tn);
  const best = fourballRound(tn, p, round).holes;
  let run = 0;
  const holes = Array.from({ length: SP_HOLES }, (_, i) => {
    const hole = i + 1;
    const par = Number(pars?.[hole]) || null;
    const strokes = best[hole] ?? null;
    const diff = strokes !== null && par !== null ? strokes - par : null;
    if (diff !== null) run += diff;
    const points = cards.map(c => c.holes[i].points).filter(v => v !== null && v !== undefined);
    return {
      hole, par, si: Number(sis?.[hole]) || null, strokes, diff,
      cls: holeDiffClass(strokes, par),
      running: diff !== null ? run : null,
      given: 0,
      points: points.length ? Math.max(...points) : null,
    };
  });
  const total = spSegment(best, pars, 1, SP_HOLES);
  return {
    pid, round, name: p.name || pid, hcp: null, status: p.status || '', hasPars: !!pars, holes,
    front: spSegment(best, pars, 1, 9), back: spSegment(best, pars, 10, SP_HOLES), total,
    thru: thruOf(total),
  };
}

/** A reader who may be somebody: an official, or a member with an id. */
const someone = (viewer) => !!viewer
  && (viewer.role === 'admin' || viewer.role === 'marshal' || (typeof viewer.id === 'string' && viewer.id !== ''));

/**
 * A card to read (V1: renderSpPlayerCard). null where the key opens none
 * (cardKind).
 *
 *   kind     whose card it is (cardKind);
 *   rounds   how many rounds the tournament is played over;
 *   live     the round the card opens on by itself: the latest it has a
 *            stroke in, or else the round the field is in;
 *   round    the round shown: the one asked for, where the tournament has
 *            it, or else `live`;
 *   points   the tournament is played for Stableford points;
 *   division the division the card stands in, where the tournament has
 *            them; null where it has none;
 *   entry    the board's line for it — place, total, every round, how far
 *            round (tournament-page.js: pageBoards), read net where the
 *            reader asked for that and the board can be. null for one who
 *            has no line of their own: a pair's member;
 *   card     the round hole by hole, in spPlayerCard's shape — a pair's is
 *            its better ball;
 *   flight   the flight the card stands in that round, as the draw has it:
 *            { gid, number, teeTime, startHole }, or null;
 *   may      the reader may go on to enter the card's strokes (strokeplay.js:
 *            canScoreSp): an official, the player, and whoever stands in the
 *            same flight that round. Never a pair's: there are none to enter;
 *   members  a team's or a pair's members: { pid, name, hcp }, and for a
 *            pair's, who have cards of their own, `total` and `thru` of
 *            theirs that round. Empty for a player;
 *   team     for a player who is one of a fourball pair: the pair,
 *            { pid, name, entry } — `entry` its line on the board. null for
 *            anybody else.
 *
 * @param {{ round?: number|null, net?: boolean, viewer?: { id?: string, role?: string }|null }} [ask]
 */
export function tnCard(tn, pid, ask = {}) {
  const { round = null, net = false, viewer = null } = ask;
  const kind = cardKind(tn, pid);
  if (!kind) return null;
  const players = tn.sp.players;
  const p = players[pid];
  const rounds = Math.floor(tnRounds(tn));
  const lines = pageBoards(tn, net).flatMap(b => b.ranked);
  const lineOf = (key) => lines.find(e => e.pid === key) || null;

  const memberIds = isTeamEntry(p) ? membersOf(players, p) : [];
  const cardOf = (r) => (kind === 'pair'
    ? pairCard(tn, pid, r, memberIds.map(m => spPlayerCard(tn, m, r)))
    : spPlayerCard(tn, pid, r));

  let live = 0;
  for (let r = rounds; r >= 1 && !live; r--) if (cardOf(r).total.holesIn > 0) live = r;
  if (!live) live = Math.max(1, Math.min(rounds, Math.floor(activeRound(lines, tn.currentRound))));
  const shown = Number.isInteger(round) && round >= 1 && round <= rounds ? round : live;

  const gid = spPlayerGroup(players, pid, shown);
  const flights = tn.sp.groups?.[shown];
  const g = typeof gid === 'string' && isRecord(flights) && own(flights, gid) && isRecord(flights[gid]) ? flights[gid] : null;

  const pairKey = tn.format === 'fourball'
    ? Object.keys(players).find(k => isTeamEntry(players[k]) && membersOf(players, players[k]).includes(pid))
    : undefined;

  return {
    pid,
    kind,
    rounds,
    live,
    round: shown,
    points: tnScoring(tn) === 'stableford',
    division: tnHasDivisions(tn) ? entryDivision(players, pid) : null,
    entry: lineOf(pid),
    card: cardOf(shown),
    flight: g ? { gid, number: g.number ?? null, teeTime: g.teeTime || '', startHole: g.startHole || null } : null,
    may: kind !== 'pair' && someone(viewer) && canScoreSp(viewer, pid, players, shown),
    members: memberIds.map((m) => {
      const mine = kind === 'pair' ? spPlayerCard(tn, m, shown) : null;
      const hcp = Number(players[m].hcp);
      return {
        pid: m, name: players[m].name || m, hcp: Number.isFinite(hcp) ? hcp : null,
        total: mine ? mine.total : null, thru: mine ? mine.thru : null,
      };
    }),
    team: pairKey ? { pid: pairKey, name: players[pairKey].name || pairKey, entry: lineOf(pairKey) } : null,
  };
}

/**
 * What a card's «Статистик» tab counts (V1: statsTabHTML reads
 * strokeplay.js: spPlayerStats): over one round — `scope` a round the
 * tournament has — or over all of them, for anything else.
 *
 * null where there is no card, and for a pair's: nothing is kept under a
 * pair, and what its members shot is counted on their own cards.
 *
 * @param {number|null} [scope]
 */
export function tnCardStats(tn, pid, scope = null) {
  const kind = cardKind(tn, pid);
  if (!kind || kind === 'pair') return null;
  const one = Number.isInteger(scope) && scope >= 1 && scope <= tnRounds(tn);
  return spPlayerStats(tn, pid, one ? scope : null);
}
