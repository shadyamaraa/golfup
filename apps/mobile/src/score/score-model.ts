// What score entry (09) shows and what a tap on it writes, worked out from
// the data alone so it can be tested without a phone. The rules are V1's
// scorer's (src/game-score.js), shared through @ubgolf/core/game-card: who
// may mark whom, the hole a flight opens on, what «+» and «−» make of a hole,
// who may end the round, and the figure beside a name — net with a handicap,
// taken off up front, as the club reads a round.
//
// Every format is entered here. In stroke play, match play, Skins,
// Stableford and Four-Ball each player keeps their own card, and the format
// only reads the strokes its own way (the panel under the rows:
// format-model). Scramble and foursome play one ball a team: a team has one
// row, its ball's strokes (games/{id}/teamScores), and a player with no team
// in the flight keeps a card of their own — as V1's scorer has it.
//
// The handicap a player plays a game off is ONLY the one entered by hand for
// that game (game.hcp[playerId]) — entered on this screen: V2 works out no
// handicap of its own (docs/handicap-terms.md). A player without one has no
// net, and their figure is gross.
//
// The screen says a hole by the number it has on the course: a back-nine
// game's first hole is «10-р нүх», as on its card (12) and its map. What is
// written is the hole as the game numbers it, 1 to 9: V1 reads the same.
import { COURSE_MAP_STAGE, courseMapTee, courseMapUrl, courseMapVisibleTo, withMapTee } from '@ubgolf/core/course-map';
import { holePar, holeSI, physicalHole } from '@ubgolf/core/courses';
import {
  GAME_HCP_MAX, MAX_STROKES, canFinishGame, canOpenScoreRow, canReleaseOwnScore, canScoreGamePlayer, firstOpenHole, ownScoreOf, fmtToPar, gameScoreLine, groupsOf, isCompMode,
  runningFigure, splitHcp, stepStrokes,
} from '@ubgolf/core/game-card';
import { isOneBallFormat, isStrokeFormat, teamBallLine, teamHcp, teamStrokesOf } from '@ubgolf/core/game-formats';
import { isGameFinished } from '@ubgolf/core/game-time';
import { isKey } from '@ubgolf/core/matchplay';
import { holeResult } from '@ubgolf/core/scorecard';
import { shotsMapUrl, shotsOf, strokesOfShots } from '@ubgolf/core/game-shots';
import { gameHoleCount } from '@ubgolf/core/strokes';
import type { Game, Player } from '../data/games.ts';
import type { T, Viewer } from '../play/list-model.ts';
import { columnNames, type Named } from '../play/names.ts';
import type { Mark } from '../play/scorecard-model.ts';
import { fitsPath, oneBallTeams } from './format-model.ts';

/** The figure a player is walking on: net to par, gross to par, or the strokes alone where the course has no card. */
export type Running = { kind: 'net' | 'gross' | 'total'; text: string; under: boolean };
/** One of a team's two players: the handicap they play the game off, set one at a time. */
export type Partner = { id: string; name: string; hcp: number | null; hcpLabel: string };
export type EntryRow = {
  /**
   * A player's row, or a team's in a format of one ball a team (scramble,
   * foursome): its strokes are the team's ball, and its id the team's key.
   */
  kind: 'player' | 'team';
  id: string; name: string; you: boolean;
  /** The member may mark this player — or every player in the team — and set the handicaps they play the game off. */
  editable: boolean;
  /** A team's: the average of its two players', null unless both have one. */
  hcp: number | null;
  /** «HCP 14»; «HCP 14 (7/7)» in Competition 9/9; «HCP —» with none entered; a team's «HCP 11.5». */
  hcpLabel: string;
  /** A team's two players; none on a player's row. */
  partners: Partner[];
  /** «32 (+3)»: the strokes so far and how they stand to par. null before the first hole. */
  totals: string | null;
  /** The hole on the screen. */
  strokes: number | null;
  mark: Mark | null;
  running: Running | null;
  canMinus: boolean;
  canPlus: boolean;
  /** The player enters their own score alone (step 92): marked by them only. Never on a team's row. */
  own: boolean;
  /** Another player's lock the member may take off: they made the game, or are an official. */
  release: boolean;
};
/** One hole of the strip: `n` as the game numbers it, `label` as the course does. */
export type HoleCell = { n: number; label: number; done: boolean; on: boolean };
export type Board = { by: 'net' | 'gross'; text: string };
export type ScoreEntry = {
  /** Why there is nothing to enter here: the flight has no players, or the member may mark nobody in it. */
  refusal: 'empty' | 'noAccess' | null;
  course: string;
  /** The flight on the screen, from 1; its name only in a game of several with players. */
  flight: number;
  flightLabel: string | null;
  /** The hole on the screen, as the game numbers it: what a tap writes. */
  hole: number;
  holeCount: number;
  /** «7 / 18» */
  count: string;
  /** «7-р нүх» */
  title: string;
  /** «Пар 4 · SI 13»; null for a course whose card the app does not hold. */
  facts: string | null;
  canPrev: boolean;
  canNext: boolean;
  /** The hole's map, flat and as terrain (null terrain: its map is 2D only); null for a course with no map. */
  map: { flat: string; terrain: string | null } | null;
  rows: EntryRow[];
  strip: HoleCell[];
  finished: boolean;
  /** The round is the member's to end, or to open again. */
  canFinish: boolean;
  /** The game's standing, everyone in it; null before the first stroke. */
  board: Board | null;
  /**
   * The member entering their own score alone (step 92). null where they
   * have no card of their own here, or in a format of one ball a team.
   * `on`: they chose it (games/{id}/ownScore): nobody else marks them.
   * `ask`: others in the flight could mark them, so it is theirs to choose.
   * `shots`: how many shots on the hole are kept and the map's address to
   * mark them; null where the course has no map.
   */
  own: { on: boolean; ask: boolean; shots: { count: number; url: string } | null } | null;
};

type Ctx = {
  viewer: Viewer;
  members?: Record<string, Named>;
  /** The flight asked for; left out, the member's own, else the first they may mark. */
  flight?: number | null;
  /** The hole the member stepped to; left out, the first one the flight has not finished. */
  hole?: number | null;
  t: T;
};

// A player is read by an id that can be a key: one of another kind has no card here — and read as text, could stand
// for another player's (a list holding only «me» reads as «me»).
const playersOf = (game: Game) => (groupsOf(game) as Player[][]).map(players => players.filter(p => isKey(p?.id)).map(p => ({ id: p.id as string, name: p.name })));

/** A player's strokes on a hole of the game's card, or null when the hole is not entered. */
function strokesOn(game: Game, playerId: string, hole: number): number | null {
  const s = Number(game.scores?.[playerId]?.holes?.[hole]);
  return Number.isFinite(s) && s > 0 ? s : null;
}

const hcpOf = (game: Game, playerId: string): number | null => {
  const h = game.hcp?.[playerId];
  return typeof h === 'number' && Number.isFinite(h) ? h : null;
};

/** A team's ball's strokes on a hole, or null when the hole is not entered. */
const ballOn = (game: Game, teamKey: string, hole: number): number | null => teamStrokesOf(game, teamKey, hole) as number | null;

/**
 * What the rows of a flight are: in a format of one ball a team, its teams
 * and every player in none; else its players. Empty teams in any other format.
 */
function unitsOf(game: Game, flight: number, players: { id: string; name?: string }[]) {
  if (!isOneBallFormat(game)) return { teams: [], given: {} as Record<string, number>, alone: players };
  const { teams, given } = oneBallTeams(game, flight);
  const teamed = new Set(teams.flatMap(tm => tm.players.map(p => p.id)));
  return { teams, given, alone: players.filter(p => !teamed.has(p.id)) };
}

/**
 * The flight a member enters when none is named: their own; for an organiser
 * or an official who is not playing, the first one with players. null: there
 * is no flight they may mark.
 */
export function scoreFlight(game: Game, viewer: Viewer): number | null {
  const flights = playersOf(game);
  const mine = flights.findIndex(players => players.some(p => p.id === viewer?.id));
  if (mine >= 0) return mine + 1;
  const first = flights.findIndex(players => players.some(p => canOpenScoreRow(viewer, game, p.id)));
  return first >= 0 ? first + 1 : null;
}

export function scoreEntry(game: Game, { viewer, members = {}, flight = null, hole = null, t }: Ctx): ScoreEntry {
  const me = viewer?.id;
  const flights = playersOf(game);
  const holeCount = gameHoleCount(game);
  // The flight asked for, when the game has it; else the member's own.
  const asked = Number.isInteger(flight) && flight! >= 1 && flight! <= flights.length ? flight! : null;
  const shown = asked ?? scoreFlight(game, viewer) ?? 1;
  const players = flights[shown - 1] ?? [];

  // One name for a player on the whole screen, told apart across the game, as on its card.
  const everyone = flights.flat();
  const names = columnNames(everyone.map(p => ({ id: p.id, member: members[p.id], fallback: p.name })));
  const nameOf = (id: string) => names.get(id) ?? '—';

  // The hole: where the member stepped to, else the first one the flight has not finished.
  const { teams, given, alone } = unitsOf(game, shown, players);
  const complete = (n: number) => players.length > 0
    && teams.every(tm => ballOn(game, tm.id, n) !== null) && alone.every(p => strokesOn(game, p.id, n) !== null);
  const follow = firstOpenHole(holeCount, complete);
  const at = Number.isInteger(hole) ? Math.min(Math.max(1, hole!), holeCount) : follow;

  const par = holePar(game, at) as number | null;
  const si = holeSI(game, at) as number | null;
  const comp = isCompMode(game);

  const hcpLabel = (hcp: number | null) => {
    if (hcp === null) return t('hcpN', { n: '—' });
    const halves = comp ? splitHcp(hcp) : null;
    return halves ? `${t('hcpN', { n: hcp })} (${halves.front}/${halves.back})` : t('hcpN', { n: hcp });
  };
  const totalsOf = (line: { thru: number; total: number; toPar: number | null }) =>
    (!line.thru ? null : line.toPar === null ? String(line.total) : `${line.total} (${fmtToPar(line.toPar)})`);
  const runningOf = (fig: Figure): Running | null => (!fig ? null : fig.kind === 'total'
    ? { kind: 'total', text: String(fig.total), under: false }
    : { kind: fig.kind, text: fmtToPar(fig.toPar), under: fig.toPar < 0 });

  // A team's row: its ball, the figure it walks on — net once it receives strokes in its match, as in V1 — and its two players' handicaps.
  const teamRows: EntryRow[] = teams.map((tm) => {
    const line = teamBallLine(game, tm.id, given[tm.id] ?? 0) as TeamLine;
    const strokes = ballOn(game, tm.id, at);
    const editable = tm.players.every(p => canScoreGamePlayer(viewer, game, p.id));
    const partners = tm.players.map(p => ({ id: p.id, name: nameOf(p.id), hcp: hcpOf(game, p.id), hcpLabel: hcpLabel(hcpOf(game, p.id)) }));
    const avg = teamHcp(Object.fromEntries(partners.map(p => [p.id, p.hcp])), tm) as number | null;
    return {
      kind: 'team',
      id: tm.id,
      name: partners.map(p => p.name).join(' + '),
      you: partners.some(p => p.id === me),
      editable,
      hcp: avg,
      hcpLabel: t('hcpN', { n: avg === null ? '—' : avg }),
      partners,
      totals: totalsOf(line),
      strokes,
      mark: holeResult(strokes, par) as Mark | null,
      running: runningOf(runningFigure(line, line.given > 0) as Figure),
      canMinus: editable && strokes !== null,
      canPlus: editable && (strokes === null || strokes < MAX_STROKES),
      own: false,
      release: false,
    };
  });

  const playerRows: EntryRow[] = alone.map((p) => {
    const hcp = hcpOf(game, p.id);
    const line = gameScoreLine(game, p.id, hcp);
    const fig = runningFigure(line, hcp !== null) as Figure;
    const strokes = strokesOn(game, p.id, at);
    const editable = canScoreGamePlayer(viewer, game, p.id);
    return {
      kind: 'player',
      id: p.id,
      name: nameOf(p.id),
      you: p.id === me,
      editable,
      hcp,
      hcpLabel: hcpLabel(hcp),
      partners: [],
      totals: totalsOf(line),
      strokes,
      mark: holeResult(strokes, par) as Mark | null,
      running: runningOf(fig),
      canMinus: editable && strokes !== null,
      canPlus: editable && (strokes === null || strokes < MAX_STROKES),
      own: ownScoreOf(game, p.id),
      release: p.id !== me && ownScoreOf(game, p.id) && canReleaseOwnScore(viewer, game, p.id),
    };
  });
  const rows = [...teamRows, ...playerRows];

  const stage = courseMapVisibleTo(COURSE_MAP_STAGE, viewer);
  // The map measures from the tee the game was set up on (step 65), where it has one.
  const tee = courseMapTee(game) as string | null;
  const flat = stage ? withMapTee(courseMapUrl(game, at, '2d'), tee) as string | null : null;
  const terrain = stage ? withMapTee(courseMapUrl(game, at, '3d'), tee) as string | null : null;
  const own = isOneBallFormat(game) ? undefined : playerRows.find(r => r.id === me && r.editable);
  const kept = own ? shotsOf(game, own.id, at) as number[][] : [];
  const markUrl = own && flat ? withMapTee(shotsMapUrl(game, at, kept, '2d'), tee) as string | null : null;

  return {
    // A flight whose every row is locked is still its organiser's to open, to unlock a row.
    refusal: players.length === 0 ? 'empty' : rows.some(r => r.editable || r.release) ? null : 'noAccess',
    course: String(game.location || '—'),
    flight: shown,
    flightLabel: flights.filter(f => f.length > 0).length > 1 ? t('flightN', { n: shown }) : null,
    hole: at,
    holeCount,
    count: `${at} / ${holeCount}`,
    title: t('holeN', { n: physicalHole(game, at) as number }),
    facts: par ? [`${t('par')} ${par}`, si ? `SI ${si}` : null].filter(Boolean).join(' · ') : null,
    canPrev: at > 1,
    canNext: at < holeCount,
    map: flat ? { flat, terrain } : null,
    rows,
    strip: Array.from({ length: holeCount }, (_, i) => ({ n: i + 1, label: physicalHole(game, i + 1) as number, done: complete(i + 1), on: i + 1 === at })),
    finished: isGameFinished(game),
    canFinish: canFinishGame(viewer, game),
    // Another format's standing is its own, under the rows: places by strokes would say something else.
    board: isStrokeFormat(game) ? board(game, everyone, me, nameOf, t) : null,
    own: own ? { on: own.own, ask: rows.length > 1, shots: markUrl ? { count: kept.length, url: markUrl } : null } : null,
  };
}

/** Every player on the rows by the name the screen gives them: a team's two among them. */
export const rowNames = (rows: EntryRow[]): Map<string, string> =>
  new Map(rows.flatMap(r => (r.kind === 'team' ? r.partners : [r])).map(p => [p.id, p.name]));

/**
 * The game's standing in one line: «1 Номин −13 · 2 Билгүүн −12 · 3 Та −11».
 * Net to par when everyone with a hole in plays off a handicap — the order
 * of V1's board; otherwise gross: to par where the course's card is known,
 * so that cards at different holes can be told apart, and by strokes where
 * it is not. The leaders, and the member's own place when it is further down.
 */
function board(game: Game, everyone: { id: string }[], me: string | undefined, nameOf: (id: string) => string, t: T): Board | null {
  const lines = everyone
    .map((p) => { const hcp = hcpOf(game, p.id); return { id: p.id, ...(gameScoreLine(game, p.id, hcp) as ScoreLine) }; })
    .filter(l => l.thru > 0);
  if (!lines.length) return null;
  const byNet = lines.every(l => l.net !== null);
  const toPar = !byNet && lines.every(l => l.toPar !== null);
  const value = (l: ScoreLine) => (byNet ? l.netToPar ?? l.net! : toPar ? l.toPar! : l.total);
  const text = (l: ScoreLine) => (byNet ? (l.netToPar !== null ? fmtToPar(l.netToPar) : String(l.net)) : toPar ? fmtToPar(l.toPar!) : String(l.total));
  const ranked = lines.map((l, i) => ({ l, i })).sort((a, b) => value(a.l) - value(b.l) || a.i - b.i).map(({ l }, i) => ({ ...l, place: i + 1 }));
  const top = ranked.slice(0, BOARD_PLACES);
  const mine = ranked.find(r => r.id === me);
  if (mine && mine.place > BOARD_PLACES) top[BOARD_PLACES - 1] = mine;
  return {
    by: byNet ? 'net' : 'gross',
    text: top.map(r => `${r.place} ${r.id === me ? t('you') : nameOf(r.id)} ${text(r)}`).join(' · '),
  };
}
// How many places the line has room for.
const BOARD_PLACES = 3;
/** A player's line as @ubgolf/core/game-card reads it. */
type ScoreLine = { total: number; thru: number; toPar: number | null; net: number | null; netToPar: number | null };
/** A team's ball's line, the same shape, with the strokes it receives over the card. */
type TeamLine = ScoreLine & { given: number };
type Figure = { kind: 'net' | 'gross'; toPar: number } | { kind: 'total'; total: number } | null;

/**
 * What a tap on a player's stepper writes: the hole's new strokes (null: the
 * hole is emptied) and what it held before. null: the tap changes nothing,
 * or the player is not the member's to mark, or plays in a team that has
 * one ball (their strokes are the team's).
 */
export function tapScore(game: Game, viewer: Viewer, playerId: string, hole: number, dir: 1 | -1): { strokes: number | null; prev: number | null } | null {
  if (!Number.isInteger(hole) || hole < 1 || hole > gameHoleCount(game)) return null;
  const flights = playersOf(game);
  const at = flights.findIndex(players => players.some(p => p.id === playerId));
  if (at < 0) return null;
  if (!unitsOf(game, at + 1, flights[at]).alone.some(p => p.id === playerId)) return null;
  if (!canScoreGamePlayer(viewer, game, playerId)) return null;
  const prev = strokesOn(game, playerId, hole);
  const strokes = stepStrokes(prev, holePar(game, hole), dir) as number | null;
  return strokes === prev ? null : { strokes, prev };
}

/**
 * What the shots marked on the map write for a player's hole (step 92): the
 * shots, and the hole's strokes they make with what it held before — null
 * strokes where they already match, or the list is empty (the player took
 * every shot off: the strokes entered by hand stay). null: not a player of
 * the game with a card of their own, or not the member's to mark.
 */
export function shotsWrite(game: Game, viewer: Viewer, playerId: string, hole: number, list: number[][]):
  { shots: number[][]; strokes: { strokes: number; prev: number | null } | null } | null {
  if (!Number.isInteger(hole) || hole < 1 || hole > gameHoleCount(game) || !Array.isArray(list)) return null;
  const flights = playersOf(game);
  const at = flights.findIndex(players => players.some(p => p.id === playerId));
  if (at < 0 || !unitsOf(game, at + 1, flights[at]).alone.some(p => p.id === playerId)) return null;
  if (!canScoreGamePlayer(viewer, game, playerId)) return null;
  const strokes = strokesOfShots(list) as number | null;
  const prev = strokesOn(game, playerId, hole);
  return { shots: list, strokes: strokes === null || strokes === prev ? null : { strokes, prev } };
}

/**
 * What a tap on a team's stepper writes, in scramble and foursome: the
 * hole's new strokes for the team's ball (null: the hole is emptied) and what
 * it held before. null: the tap changes nothing, the flight has no such team,
 * or the member may not mark every player in it.
 */
export function tapTeamScore(game: Game, viewer: Viewer, flight: number, teamKey: string, hole: number, dir: 1 | -1):
  { strokes: number | null; prev: number | null } | null {
  if (!isOneBallFormat(game) || !Number.isInteger(hole) || hole < 1 || hole > gameHoleCount(game) || !fitsPath(teamKey)) return null;
  const team = oneBallTeams(game, flight).teams.find(tm => tm.id === teamKey);
  if (!team || !team.players.every(p => canScoreGamePlayer(viewer, game, p.id))) return null;
  const prev = ballOn(game, teamKey, hole);
  const strokes = stepStrokes(prev, holePar(game, hole), dir) as number | null;
  return strokes === prev ? null : { strokes, prev };
}

/**
 * A handicap as typed: a whole number from 0 to 54, digits and nothing else;
 * an empty field takes the handicap away.
 */
export function parseGameHcp(text: string): { ok: true; value: number | null } | { ok: false } {
  const s = text.trim();
  if (s === '') return { ok: true, value: null };
  if (!/^\d{1,2}$/.test(s)) return { ok: false };
  const value = Number(s);
  return value <= GAME_HCP_MAX ? { ok: true, value } : { ok: false };
}

/** Whether the member may set this player's handicap for the game: whoever may mark them. */
export function canSetHcp(game: Game, viewer: Viewer, playerId: string): boolean {
  return playersOf(game).some(players => players.some(p => p.id === playerId)) && canScoreGamePlayer(viewer, game, playerId);
}

/**
 * The line that says where the strokes are: sent and taken ('saved'), on
 * their way ('saving'), refused ('failed'), or held on the phone with no
 * connection ('unsent'). 'offline' is no connection with nothing held: what
 * the others enter does not arrive either.
 */
export type SaveState = 'saved' | 'saving' | 'unsent' | 'offline' | 'failed';
export function saveState({ pending, failed, offline }: { pending: number; failed: boolean; offline: boolean }): SaveState {
  if (offline) return pending > 0 ? 'unsent' : 'offline';
  if (pending > 0) return 'saving';
  return failed ? 'failed' : 'saved';
}
