// A tournament's results, apart from any screen: what kind of results a
// tournament has; for one ranked on a board, every board's lines in the
// order a table of results stands in — those with a place, those who missed
// the cut, those who are out, those with nothing in — who leads it or won
// it, and the field's numbers; for a cup, the two teams' points, who took it
// once it is over, and every session with its matches; for a draw of
// singles, the standings and who heads them. V1 has its own model for all of
// it (src/tournament-results.js: tnResultModel, which its sheet,
// src/tournament-results-page.js, draws); the V2 mobile app's page reads it
// from here, and scripts/test-tournament-results.mjs runs V1's model beside
// this file. The ranking is the list's own (tournament-list.js: tnBoards), a
// match is the Match Center's card (tournament-match.js), and the points are
// matchplay.js's, which V1 and this file both stand on. Pure: the reader and
// the clock are passed in, and nothing here words anything — a screen does
// that.
//
// Where it parts from V1's model, on purpose (each is said again where it
// happens):
//   - which results a tournament has is the list's choice
//     (tournament-list.js: tnCup): match play with nothing drawn has the
//     board its record holds. V1's model goes by the format alone, and sets
//     two teams out with no point and no match;
//   - a tournament still to come has no results, whatever was left on its
//     record: the list names nobody for one either (tnResult). V1's sheet
//     ranks the cards it finds there and names who leads;
//   - a cup has a winner once it is over: the tournament closed, or every
//     point in. While it is played, the side with more points is ahead. V1's
//     model names that side the winner from its first point, and its sheet
//     prints «Ялагч» over it;
//   - every point is in on the cup's last day, once every ordinary match is
//     decided and no session waits for its draw — or once a playoff is drawn,
//     which says so by itself. V1's engine calls a cup complete whenever
//     every match drawn so far is decided (matchplay.js: mpOutcome), which
//     between two sessions drawn one after the other is not the end;
//   - the playoff's session has no score, for a playoff pays no point; V1's
//     model hands it one of nothing each, which its sheet leaves out;
//   - a session nobody is drawn in is left out, as the draw leaves it out
//     (tournament-match.js: mcSchedule). V1's model keeps it, for its sheet
//     to leave out;
//   - a cup's record is read past what it should not hold, and a match and a
//     session are known by the keys they are kept under
//     (tournament-match.js); a team's members are those the roster itself
//     holds.

import { SP_HOLES, spActive, spPlayerCard, roundGross, tnPars, tnScoring, tnIsTeam } from './strokeplay.js';
import { isRetired, isCut, winners } from './tournament-sheet.js';
import { teamTotals, mpOutcome } from './matchplay.js';
import { tnBoards, tnCup, tnDayMs, tnEntries, tnRound, tnRounds } from './tournament-list.js';
import { mcCards, mcScoreboard, mcStandings } from './tournament-match.js';
import { soundMp } from './match-record.js';

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const isRecord = (v) => !!v && typeof v === 'object';

/**
 * What a tournament's results are: 'cup', two teams' points and their
 * sessions of matches; 'singles', the standings of a plain draw of one
 * against one; 'board', lines ranked on a board — stroke play, Stableford,
 * the team formats, a record from before scores were kept in the app, and
 * match play with nothing drawn yet, which has only whatever board its
 * record holds. It is the list's own choice of what a tournament's row
 * reads (tournament-list.js: tnCup), so the page a row leads to shows what
 * the row named.
 *
 * V1's model goes by the format alone (matchplay.js: tnKind).
 */
export function resultsKind(tn) {
  const cup = tnCup(tn);
  return !cup ? 'board' : cup.singles ? 'singles' : 'cup';
}

// ---- A tournament ranked on a board ----

/**
 * The names of a team's members, for a line of the board that is a team's
 * (V1: membersOf): in the order the team keeps them, those the roster itself
 * holds who have a name. [] for a line that is one player's.
 */
export function lineMembers(tn, entry) {
  const players = tn?.sp?.players;
  if (!isRecord(players) || !Array.isArray(entry?.memberIds)) return [];
  return entry.memberIds
    .map(id => (typeof id === 'string' && own(players, id) ? players[id]?.name : ''))
    .filter(name => typeof name === 'string' && name !== '');
}

/**
 * The field's numbers (V1: strokeStats), in V1's own shape but for the name
 * of the first: `lines`, how many stand on the boards; `finished`, how many
 * of them have every round in; for each round somebody has finished —
 * `rounds`: { round, count, avg, low } — how many finished it, what they
 * averaged, and everybody level on its lowest round, each { pid, name,
 * round, gross, toPar }; `best`, the lowest round of all, the earliest of
 * those level; `eagles` and `birdies` over the finished rounds, where the
 * course's par is known hole by hole (`hasPars`) and null where it is not. A
 * round is set against the course's own pars where it has them, else against
 * the par the record names, else against 72.
 *
 * Only a finished round is counted, and only the lines that have a card of
 * their own: a Four-Ball pair has none — its members' cards are theirs, and
 * they do not stand on the board — so a Four-Ball has no numbers here.
 *
 * null for a record from before scores were kept in the app, which holds
 * totals alone, and while nobody has finished a round.
 */
function fieldStats(tn) {
  if (!spActive(tn)) return null;
  const entries = tnEntries(tn);
  const scores = tn.sp.scores || {};
  const carded = entries.filter(e => scores[e.pid]);
  const pars = tnPars(tn);
  const par = Number(tn.par) || 72;
  const rounds = tnRounds(tn);

  const perRound = [];
  let eagles = 0;
  let birdies = 0;
  let best = null;
  for (let r = 1; r <= rounds; r++) {
    let sum = 0;
    let count = 0;
    let low = [];
    carded.forEach((e) => {
      const { gross, holesIn, toPar } = roundGross(scores[e.pid][r], pars);
      if (holesIn < SP_HOLES) return;
      sum += gross;
      count += 1;
      const rec = { pid: e.pid, name: e.name || e.pid, round: r, gross, toPar: toPar !== null ? toPar : gross - par };
      if (!low.length || gross < low[0].gross) low = [rec];
      else if (gross === low[0].gross) low.push(rec);
      if (!best || gross < best.gross) best = rec;
      if (pars) {
        spPlayerCard(tn, e.pid, r).holes.forEach((h) => {
          if (h.cls === 'eagle') eagles += 1;
          else if (h.cls === 'birdie') birdies += 1;
        });
      }
    });
    if (count) perRound.push({ round: r, count, avg: sum / count, low });
  }
  if (!perRound.length) return null;

  const finished = carded.filter((e) => {
    for (let r = 1; r <= rounds; r++) if (roundGross(scores[e.pid][r]).holesIn < SP_HOLES) return false;
    return true;
  }).length;

  return {
    hasPars: !!pars,
    lines: entries.length,
    finished,
    eagles: pars ? eagles : null,
    birdies: pars ? birdies : null,
    rounds: perRound,
    best,
  };
}

/**
 * The results of a tournament ranked on a board (V1: strokeModel).
 *
 *   points   the totals are Stableford points, where more is better;
 *   team     the lines are teams (a Scramble, a Four-Ball, a Foursome);
 *   rounds   how many rounds the tournament is played over;
 *   round    the round the field is in (tournament-list.js: tnRound);
 *   lines    how many lines stand on the boards;
 *   boards   one, or one for each division, each ranked on its own
 *            (tnBoards): { division, entries, leaders, inPlay, cut, retired,
 *            idle } — every line as the board ranks it; everybody level in
 *            first place; and the lines in the four parts a table of results
 *            stands in: those with a place, those who missed the cut (they
 *            keep the total they were cut on), those who are out — withdrawn,
 *            disqualified — and those with nothing in;
 *   stats    the field's numbers (fieldStats), or null;
 *   empty    there is nothing to show: nobody holds a place — or the
 *            tournament is still to come, and then whatever cards were left
 *            on its record name nobody (tournament-list.js: tnResult makes
 *            the same choice; V1's sheet ranks them and names who leads).
 */
function boardResults(tn, state) {
  const boards = tnBoards(tn).map(({ division, entries }) => {
    const out = entries.filter(e => e.rank === Infinity);
    return {
      division,
      entries,
      leaders: winners(entries),
      inPlay: entries.filter(e => e.rank !== Infinity),
      cut: out.filter(e => isCut(e.status)),
      retired: out.filter(e => !isCut(e.status) && isRetired(e.status)),
      idle: out.filter(e => !isCut(e.status) && !isRetired(e.status)),
    };
  });
  return {
    kind: 'board',
    state,
    empty: state === 'upcoming' || !boards.some(b => b.inPlay.length),
    points: tnScoring(tn) === 'stableford',
    team: tnIsTeam(tn),
    rounds: tnRounds(tn),
    round: tnRound(tn),
    lines: boards.reduce((n, b) => n + b.entries.length, 0),
    boards,
    stats: fieldStats(tn),
  };
}

// ---- A cup ----

const byDayNumber = (a, b) => (Number(a.day) || 0) - (Number(b.day) || 0) || (Number(a.number) || 0) - (Number(b.number) || 0);
const byNumber = (x, y) => (Number(x.number) || 0) - (Number(y.number) || 0);

/**
 * A cup's results (V1: ryderModel).
 *
 *   teams    { a, b }: each side its name, the short one a scoreboard has
 *            room for, its colour, its mark and its points
 *            (tournament-match.js: mcScoreboard);
 *   over     the cup is over: the tournament is closed, or every point is
 *            in (see below);
 *   winner   once it is over, who took it (matchplay.js: mpOutcome): the
 *            side with more points, else the one that won the playoff; null
 *            for a cup that ended level, and while it is played;
 *   byPlayoff  the winner took it in the playoff, on level points;
 *   ahead    while it is played, the side with more points; null when the
 *            two are level;
 *   level    it is over and nobody has taken it;
 *   owed     every point is in, the two are level, and the tournament is
 *            not closed: a playoff settles it — one still to be drawn, or
 *            one being played;
 *   sessions the sessions in the draw's order, each with its matches by
 *            their number as cards (tournament-match.js: mcCards) and the
 *            points the two teams took in it: { id, session, totals,
 *            matches }. `id` is the key the session is kept under. The
 *            matches that name no session, or one that is no longer there,
 *            come last in a block of their own, `id` and `session` null, so
 *            that the blocks add up to the two teams' points;
 *   matches, played   how many matches are drawn, and how many are decided;
 *   empty    the tournament is still to come.
 *
 * Every point is in once every ordinary match is decided (mpOutcome:
 * complete) and nothing says more are to come: the cup's last day has begun
 * — a record that names no day is taken at its matches' word — and no
 * session waits with nobody drawn in it. A playoff that is drawn says it by
 * itself: nobody draws one before the rest is played. V1's engine stops at
 * the first of these, so that at lunch, with the afternoon's pairs not yet
 * drawn, its pages read a cup as finished.
 *
 * V1's model names the side with more points the winner whether the cup is
 * over or not; hands the playoff's session a score of nothing each; and keeps
 * a session nobody is drawn in.
 */
function cupResults(tn, state, viewer, now) {
  const mp = soundMp(tn.mp);
  const board = mcScoreboard(tn);
  const cards = mcCards(tn, viewer, now);
  const matches = mp.matches || {};
  const sessions = mp.sessions || {};
  const known = Object.keys(sessions).sort((x, y) => byDayNumber(sessions[x], sessions[y]));
  // A card is known by its match's key (mcCards), and the session its match names by the key that session is kept under.
  const kept = new Set(known);
  const sessionOf = (card) => {
    const sid = matches[card.id].sessionId;
    return kept.has(sid) ? sid : null;
  };
  const drawnIn = (sid) => cards.filter(card => sessionOf(card) === sid);
  const block = (id, list) => ({
    id,
    session: id === null ? null : sessions[id],
    totals: id !== null && sessions[id].playoff ? null : teamTotals(list.map(card => matches[card.id])),
    matches: list.slice().sort(byNumber),
  });

  const out = mpOutcome(mp);
  const lead = out.totals.a > out.totals.b ? 'a' : out.totals.b > out.totals.a ? 'b' : null;
  const lastDay = tnDayMs(tn.endDate || tn.startDate);
  const waits = known.some(sid => !sessions[sid].playoff && !drawnIn(sid).length);
  const allIn = out.complete && (!!out.playoff || (!waits && (lastDay === null || now >= lastDay)));
  const over = allIn || state === 'final';
  const winner = over ? out.winner : null;
  const side = (k) => ({ name: board[k].name, short: board[k].short, color: board[k].color, logo: board[k].logo, points: board[k].points });
  return {
    kind: 'cup',
    state,
    empty: state === 'upcoming',
    teams: { a: side('a'), b: side('b') },
    over,
    winner,
    byPlayoff: !!winner && !lead,
    ahead: over ? null : lead,
    level: over && !winner,
    owed: allIn && !out.winner && state !== 'final',
    sessions: [...known.map(sid => block(sid, drawnIn(sid))), block(null, drawnIn(null))].filter(b => b.matches.length),
    matches: cards.length,
    played: cards.filter(card => card.state === 'COMPLETED').length,
  };
}

// ---- A draw of singles ----

/**
 * The results of a plain draw of singles (V1: singlesModel): `standings`,
 * everybody with a decided match — played, won, lost, halved, points — the
 * most points first (tournament-match.js: mcStandings), each with its place:
 * `rank`, and `posLabel` as a board writes one, «T2» for those level;
 * `leaders`, everybody in first place; `matches` and `played`, how many
 * matches are drawn and how many are decided. `empty`: nobody has a decided
 * match yet, or the tournament is still to come.
 *
 * Whether those in front have won it is the tournament's state to say, as on
 * a board: between two rounds of a draw every match drawn so far is decided,
 * and nothing is won yet.
 */
function singlesResults(tn, state) {
  const rows = mcStandings(tn);
  const level = new Map();
  rows.forEach(r => level.set(r.points, (level.get(r.points) || 0) + 1));
  let pos = 0;
  const standings = rows.map((r, i) => {
    if (i === 0 || rows[i - 1].points !== r.points) pos = i + 1;
    return { ...r, rank: pos, posLabel: `${level.get(r.points) > 1 ? 'T' : ''}${pos}` };
  });
  const cards = mcCards(tn, null, 0);
  return {
    kind: 'singles',
    state,
    empty: state === 'upcoming' || !standings.length,
    standings,
    leaders: standings.filter(r => r.rank === 1),
    matches: cards.length,
    played: cards.filter(card => card.state === 'COMPLETED').length,
  };
}

// ---- The results ----

/**
 * A tournament's results, by what they are (`kind`: resultsKind): a board's
 * (boardResults), a cup's (cupResults), a draw of singles' (singlesResults).
 * `state` is the tournament's — 'live' | 'final' | 'upcoming'
 * (tournament-list.js: tnState) — and is handed back with them.
 *
 * `ask.viewer` and `ask.now` are for a cup: each of its matches says whether
 * the reader plays in it (tournament-match.js: mcCards), and whether every
 * point is in hangs on the day (cupResults).
 *
 * @param {{ viewer?: { id?: string, role?: string }|null, now?: number }} [ask]
 */
export function tnResults(tn, state, ask = {}) {
  const { viewer = null, now = Date.now() } = ask;
  const kind = resultsKind(tn);
  if (kind === 'cup') return cupResults(tn, state, viewer, now);
  if (kind === 'singles') return singlesResults(tn, state);
  return boardResults(tn, state);
}
