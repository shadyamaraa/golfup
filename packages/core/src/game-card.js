// A casual game's card, read without a screen: who is in which group, who may
// mark whom and who may end the round, what a tap on the stepper makes of a
// hole, and a player's line — gross, to par, net — with the figure shown
// beside their name while the round is entered. Moved out of
// src/game-score.js so the V2 mobile app reads and enters a card the way V1
// does. Which handicap a player plays off is NOT here: V1 and V2 answer that
// differently (docs/handicap-terms.md), and every function below simply
// takes the number.

import { gameHoleCount } from './strokes.js';
import { holePar } from './courses.js';
import { gameFormat, isOneBallFormat } from './game-formats.js';

// ---- Group helpers (same array/object tolerance as game-time's ensureGroups) ----

export function groupsOf(game) {
  const g = game?.groups;
  if (!g) return [[]];
  const arr = Array.isArray(g) ? g : Object.values(g);
  return arr.map(grp => (Array.isArray(grp) ? grp : Object.values(grp || {})).filter(Boolean));
}

// ---- Access ----

// A player who chose to enter their own score alone (the owner's word of
// 2026-12-22) holds games/{id}/ownScore/{playerId} — when they chose it, in
// ms. Nobody else marks them then: not their group, nor the game's creator,
// nor an official, who may only take the lock off (canReleaseOwnScore), so
// the round can still be finished for a player whose phone died. Not in a
// format of one ball a team: a team's ball is one score, marked by either.
export function ownScoreOf(game, playerId) {
  if (!game || !playerId || isOneBallFormat(game)) return false;
  const lock = game.ownScore;
  return !!(lock && typeof lock === 'object' && !Array.isArray(lock) && lock[playerId]);
}

// Who may take a player's lock off: the player themselves, the game's
// creator, and the officials.
export function canReleaseOwnScore(user, game, playerId) {
  if (!user || !game || !playerId) return false;
  return user.id === playerId || game.createdBy === user.id || user.role === 'admin' || user.role === 'marshal';
}

// Whether a player's row is the member's to open on score entry: to mark, or
// — a locked row of a player whose phone died — to unlock. A flight whose
// every player locked their score is still reached by its organiser.
export function canOpenScoreRow(user, game, playerId) {
  return canScoreGamePlayer(user, game, playerId) || (ownScoreOf(game, playerId) && canReleaseOwnScore(user, game, playerId));
}

// Admin and marshal edit anything; the game's creator their game; and group
// members mark each other — a player's own group is their scoring area, which
// is how paper scorecards work too. A player entering their own score alone
// is marked by themselves only (ownScoreOf).
export function canScoreGamePlayer(user, game, playerId) {
  if (!user || !game || !playerId) return false;
  if (ownScoreOf(game, playerId)) return user.id === playerId;
  if (user.role === 'admin' || user.role === 'marshal') return true;
  if (game.createdBy === user.id) return true;
  if (user.id === playerId) return true;
  return groupsOf(game).some(players => {
    const ids = players.map(p => p.id);
    return ids.includes(user.id) && ids.includes(playerId);
  });
}

// May this member finish the round, or open it again? The game's creator and
// the officials: the same circle that may change its scoring mode.
export function canFinishGame(user, game) {
  return !!user && (game?.createdBy === user.id
    || user.role === 'admin' || user.role === 'marshal');
}

// ---- Entering a hole ----

// A hole's strokes are stepped, never typed. The first «+» on an empty hole
// puts its par — most scores land around it, so that is the fewest taps; 4
// where the app holds no card for the course. «−» at one stroke empties the
// hole again, and nothing goes past MAX_STROKES.
export const MAX_STROKES = 15;
export const DEFAULT_STROKES = 4;

// What one tap makes of a hole: `cur` is its strokes (null: not entered),
// `dir` above zero is «+», anything else «−». null: the hole is emptied.
export function stepStrokes(cur, par, dir) {
  if (dir > 0) return cur === null ? (par ?? DEFAULT_STROKES) : Math.min(MAX_STROKES, cur + 1);
  return cur === null ? null : (cur <= 1 ? null : cur - 1);
}

// The first hole that is not in yet, by whatever `complete(n)` counts as in —
// where a group arriving on the next tee wants to be without tapping
// anything. The last hole once every one is in.
export function firstOpenHole(holeCount, complete) {
  for (let n = 1; n <= holeCount; n++) {
    if (!complete(n)) return n;
  }
  return holeCount;
}

// The handicap a player plays one game off, entered by hand: a whole number
// from 0 to this.
export const GAME_HCP_MAX = 54;

// ---- Derived scoring ----

// "+4" / "E" / "−2" — golf's to-par notation.
export function fmtToPar(d) {
  if (d === 0) return 'E';
  return d > 0 ? `+${d}` : `−${-d}`;
}

// Is this game scored as the club's competition format — front 9, back 9,
// and the 18 counted as three separate contests? Chosen at game creation;
// only meaningful on an 18-hole game (a 9-hole game has one segment anyway).
export function isCompMode(game) {
  return game?.scoreMode === 'comp' && gameHoleCount(game) === 18 && gameFormat(game) === 'stroke';
}

// Competition handicap split across the nines: even halves evenly (12 → 6/6),
// an odd handicap puts the bigger half on the front nine (11 → 6/5).
export function splitHcp(hcp) {
  return { front: Math.ceil(hcp / 2), back: Math.floor(hcp / 2) };
}

// Gross total, holes entered, to-par (null without course pars), and net
// (null without a handicap). Net subtracts the playing handicap up front —
// an HCP 12 player opening with a par stands at "Нет −12" and each bogey
// walks it up one — the reading the club asked for. In competition mode the
// front and back nines net separately against their handicap halves
// (netF/netB), and netToPar is their sum — the 18-hole contest.
export function gameScoreLine(game, playerId, hcp) {
  const holeCount = gameHoleCount(game);
  const holes = game?.scores?.[playerId]?.holes || {};
  const comp = isCompMode(game);
  const segHcp = comp && typeof hcp === 'number' ? splitHcp(hcp) : null;
  // seg[0] = the whole round (normal), or the front nine; seg[1] = back nine.
  const segs = comp
    ? [{ from: 1, to: 9, hcp: segHcp?.front }, { from: 10, to: 18, hcp: segHcp?.back }]
    : [{ from: 1, to: holeCount, hcp: typeof hcp === 'number' ? hcp : null }];
  let total = 0, thru = 0, toPar = 0, parsKnown = true;
  const segNets = [], segGross = [];
  for (const seg of segs) {
    let segTotal = 0, segThru = 0, segParSum = 0, segParHoles = 0;
    for (let n = seg.from; n <= seg.to; n++) {
      const s = holes[n];
      if (!s) continue;
      segTotal += s;
      segThru++;
      const par = holePar(game, n);
      if (par) { segParSum += par; segParHoles++; }
    }
    total += segTotal;
    thru += segThru;
    if (segParHoles !== segThru) parsKnown = false;
    const segToPar = segThru && segParHoles === segThru ? segTotal - segParSum : null;
    toPar += segToPar ?? 0;
    segGross.push(segThru ? segTotal : null);
    segNets.push(segThru && segToPar !== null && seg.hcp !== null && seg.hcp !== undefined
      ? segToPar - seg.hcp : null);
  }
  const netToPar = segNets.some(n => n !== null)
    ? segNets.reduce((s, n) => s + (n ?? 0), 0) : null;
  return {
    total, thru,
    toPar: thru && parsKnown ? toPar : null,
    net: thru && typeof hcp === 'number' ? total - hcp : null,
    grossF: comp ? segGross[0] : null,
    grossB: comp ? segGross[1] : null,
    netF: comp ? segNets[0] : null,
    netB: comp ? segNets[1] : null,
    netToPar: thru && parsKnown ? netToPar : null,
  };
}

// The score a player is «walking on», shown beside their name while a round
// is entered: with a handicap the net reading — strokes minus the pars minus
// the handicap, the figure the club reads a round by (in Competition 9/9 the
// nines in play, each against its half of the handicap); without one, gross
// to par; and the stroke total where the app holds no card for the course.
// Takes a gameScoreLine (or a team ball's line) and whether a handicap
// applies. null: no hole entered yet.
export function runningFigure(line, hasHcp) {
  if (!line?.thru) return null;
  const net = !!hasHcp && line.netToPar !== null && line.netToPar !== undefined;
  const v = net ? line.netToPar : line.toPar;
  if (v !== null && v !== undefined) return { kind: net ? 'net' : 'gross', toPar: v };
  return { kind: 'total', total: line.total };
}
