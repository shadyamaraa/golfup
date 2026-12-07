// A casual game's card, read without a screen: who is in which group, who may
// mark whom, and a player's line — gross, to par, net. Moved out of
// src/game-score.js so the V2 mobile app reads a card the way V1 does. Which
// handicap a player plays off is NOT here: V1 and V2 answer that differently
// (docs/handicap-terms.md), and every function below simply takes the number.

import { gameHoleCount } from './strokes.js';
import { holePar } from './courses.js';
import { gameFormat } from './game-formats.js';

// ---- Group helpers (same array/object tolerance as game-time's ensureGroups) ----

export function groupsOf(game) {
  const g = game?.groups;
  if (!g) return [[]];
  const arr = Array.isArray(g) ? g : Object.values(g);
  return arr.map(grp => (Array.isArray(grp) ? grp : Object.values(grp || {})).filter(Boolean));
}

// ---- Access ----

// Admin and marshal edit anything; the game's creator their game; and group
// members mark each other — a player's own group is their scoring area, which
// is how paper scorecards work too.
export function canScoreGamePlayer(user, game, playerId) {
  if (!user || !game || !playerId) return false;
  if (user.role === 'admin' || user.role === 'marshal') return true;
  if (game.createdBy === user.id) return true;
  if (user.id === playerId) return true;
  return groupsOf(game).some(players => {
    const ids = players.map(p => p.id);
    return ids.includes(user.id) && ids.includes(playerId);
  });
}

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
