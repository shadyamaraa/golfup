// A casual game read as its score card: a stretch of holes summed, what a
// hole's strokes are called against its par, and the contests the club reads
// a stroke-play round by — the front nine net, the back nine net and the 18
// net. Moved out of src/scorecard.js and src/scorecard-grid.js so V1's printed
// card and the V2 app's Scorecard screen rank a game the same way. Which
// handicap a player plays off is NOT here: V1 and V2 answer that differently
// (docs/handicap-terms.md), and every function below simply takes the number.

import { gameHoleCount } from './strokes.js';
import { holePar } from './courses.js';
import { splitHcp } from './game-card.js';

// Sum of entered strokes over card holes from..to; thru counts entries.
export function segSum(holes, from, to) {
  let gross = 0, thru = 0;
  for (let n = from; n <= to; n++) {
    const score = holes?.[n];
    if (score) { gross += score; thru++; }
  }
  return { gross, thru };
}

// What a hole's strokes are called against its par — the card's marks:
// 'eagle' (two or more under), 'birdie', 'par', 'bogey', 'other' (two or more
// over). null when the strokes or the par are not known.
export function holeResult(strokes, par) {
  if (!strokes || !par) return null;
  const d = strokes - par;
  if (d <= -2) return 'eagle';
  if (d === -1) return 'birdie';
  if (d === 0) return 'par';
  if (d === 1) return 'bogey';
  return 'other';
}

// One player's line in a contest over card holes from..to: the strokes
// entered, how many holes they cover, how they stand against par, and the
// net — which exists only for a finished stretch played off a handicap.
// hcpPart is the handicap in play over that stretch (null: none known).
// toPar counts the holes entered, and is null where a par is not known.
export function reportEntry(game, player, from, to, hcpPart) {
  const holes = game?.scores?.[player?.id]?.holes;
  const { gross, thru } = segSum(holes, from, to);
  const len = to - from + 1;
  let parSum = 0, parsKnown = thru > 0;
  for (let n = from; n <= to; n++) {
    if (!holes?.[n]) continue;
    const par = holePar(game, n);
    if (par) parSum += par; else parsKnown = false;
  }
  return {
    player, gross, thru, len, hcp: hcpPart,
    toPar: parsKnown ? gross - parSum : null,
    net: thru === len && typeof hcpPart === 'number' ? gross - hcpPart : null,
  };
}

// A contest's lines in the order the card prints them: finished cards with a
// net first (lowest net, then lowest gross), then finished cards with no
// handicap (by gross), then unfinished cards (by gross, then the more holes).
// A mixed net/gross order is imperfect, but a player with no handicap still
// deserves a line. A card with no hole on it is left out.
export function rankReport(entries) {
  const band = (e) => (e.thru < e.len ? 2 : e.net === null ? 1 : 0);
  return (entries || [])
    .filter(e => e.thru > 0)
    .sort((x, y) => band(x) - band(y) || (x.net ?? x.gross) - (y.net ?? y.gross) || x.gross - y.gross || y.thru - x.thru);
}

// The contests of a stroke-play game, each ranked: an 18-hole game is three —
// 'front' (holes 1–9), 'back' (10–18) and 'overall' — with the handicap split
// across the nines (splitHcp: the bigger half on the front); a nine-hole game
// is one, 'round', played off the whole handicap entered for it. hcpOf(player)
// gives the handicap a player plays this game off, or null.
export function strokeReports(game, players, hcpOf) {
  const holeCount = gameHoleCount(game);
  const list = (players || []).filter(Boolean);
  const hcp = (p) => { const h = hcpOf(p); return typeof h === 'number' ? h : null; };
  const contest = (key, from, to, part) =>
    ({ key, from, to, rows: rankReport(list.map(p => reportEntry(game, p, from, to, part(p)))) });
  if (holeCount !== 18) return [contest('round', 1, holeCount, hcp)];
  const half = (which) => (p) => { const h = hcp(p); return h === null ? null : splitHcp(h)[which]; };
  return [
    contest('front', 1, 9, half('front')),
    contest('back', 10, 18, half('back')),
    contest('overall', 1, 18, hcp),
  ];
}
