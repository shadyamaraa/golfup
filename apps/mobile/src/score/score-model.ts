// What score entry (09) shows and what a tap on it writes, worked out from
// the data alone so it can be tested without a phone. The rules are V1's
// scorer's (src/game-score.js), shared through @ubgolf/core/game-card: who
// may mark whom, the hole a flight opens on, what «+» and «−» make of a hole,
// who may end the round, and the figure beside a name — net with a handicap,
// taken off up front, as the club reads a round.
//
// Every format a player keeps their own card in is entered here: stroke
// play, and match play, Skins, Stableford and Four-Ball, which only read the
// same strokes their own way (the panel under the rows: format-model). The
// formats that play one ball a team, scramble and foursome, are still V1's
// page (#/gscore/{id}/{flight}), which the buttons open instead.
//
// The handicap a player plays a game off is ONLY the one entered by hand for
// that game (game.hcp[playerId]) — entered on this screen: V2 works out no
// handicap of its own (docs/handicap-terms.md). A player without one has no
// net, and their figure is gross.
//
// The screen says a hole by the number it has on the course: a back-nine
// game's first hole is «10-р нүх», as on its card (12) and its map. What is
// written is the hole as the game numbers it, 1 to 9: V1 reads the same.
import { COURSE_MAP_STAGE, courseMapUrl, courseMapVisibleTo } from '@ubgolf/core/course-map';
import { holePar, holeSI, physicalHole } from '@ubgolf/core/courses';
import {
  GAME_HCP_MAX, MAX_STROKES, canFinishGame, canScoreGamePlayer, firstOpenHole, fmtToPar, gameScoreLine, groupsOf, isCompMode,
  runningFigure, splitHcp, stepStrokes,
} from '@ubgolf/core/game-card';
import { isOneBallFormat, isStrokeFormat } from '@ubgolf/core/game-formats';
import { isGameFinished } from '@ubgolf/core/game-time';
import { holeResult } from '@ubgolf/core/scorecard';
import { gameHoleCount } from '@ubgolf/core/strokes';
import type { Game, Player } from '../data/games.ts';
import type { T, Viewer } from '../play/list-model.ts';
import { columnNames, type Named } from '../play/names.ts';
import type { Mark } from '../play/scorecard-model.ts';

/** The figure a player is walking on: net to par, gross to par, or the strokes alone where the course has no card. */
export type Running = { kind: 'net' | 'gross' | 'total'; text: string; under: boolean };
export type EntryRow = {
  id: string; name: string; you: boolean;
  /** The member may mark this player, and set the handicap they play the game off. */
  editable: boolean;
  hcp: number | null;
  /** «HCP 14»; «HCP 14 (7/7)» in Competition 9/9; «HCP —» with none entered. */
  hcpLabel: string;
  /** «32 (+3)»: the strokes so far and how they stand to par. null before the first hole. */
  totals: string | null;
  /** The hole on the screen. */
  strokes: number | null;
  mark: Mark | null;
  running: Running | null;
  canMinus: boolean;
  canPlus: boolean;
};
/** One hole of the strip: `n` as the game numbers it, `label` as the course does. */
export type HoleCell = { n: number; label: number; done: boolean; on: boolean };
export type Board = { by: 'net' | 'gross'; text: string };
export type ScoreEntry = {
  /**
   * Why there is nothing to enter here: the format's page is still V1's, the
   * flight has no players, or the member may mark nobody in it.
   */
  refusal: 'format' | 'empty' | 'noAccess' | null;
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
  /** The hole's map, flat and as terrain; null for a course with no map. */
  map: { flat: string; terrain: string } | null;
  rows: EntryRow[];
  strip: HoleCell[];
  finished: boolean;
  /** The round is the member's to end, or to open again. */
  canFinish: boolean;
  /** The game's standing, everyone in it; null before the first stroke. */
  board: Board | null;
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

/** Where a game's scores are entered: a format of a card a player on the app's own screen, one ball a team still on V1's page. */
export const scoreEntryIn = (game: Game): 'app' | 'web' => (isOneBallFormat(game) ? 'web' : 'app');

/** A flight's scorer in V1, which counts flights from 0. */
export const scoreEntryPath = (gameId: string, flight: number) => `/gscore/${gameId}/${flight - 1}`;

const playersOf = (game: Game) => (groupsOf(game) as Player[][]).map(players => players.filter(p => p?.id).map(p => ({ id: String(p.id), name: p.name })));

/** A player's strokes on a hole of the game's card, or null when the hole is not entered. */
function strokesOn(game: Game, playerId: string, hole: number): number | null {
  const s = Number(game.scores?.[playerId]?.holes?.[hole]);
  return Number.isFinite(s) && s > 0 ? s : null;
}

const hcpOf = (game: Game, playerId: string): number | null => (typeof game.hcp?.[playerId] === 'number' ? game.hcp[playerId] : null);

/**
 * The flight a member enters when none is named: their own; for an organiser
 * or an official who is not playing, the first one with players. null: there
 * is no flight they may mark.
 */
export function scoreFlight(game: Game, viewer: Viewer): number | null {
  const flights = playersOf(game);
  const mine = flights.findIndex(players => players.some(p => p.id === viewer?.id));
  if (mine >= 0) return mine + 1;
  const first = flights.findIndex(players => players.some(p => canScoreGamePlayer(viewer, game, p.id)));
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
  const complete = (n: number) => players.length > 0 && players.every(p => strokesOn(game, p.id, n) !== null);
  const follow = firstOpenHole(holeCount, complete);
  const at = Number.isInteger(hole) ? Math.min(Math.max(1, hole!), holeCount) : follow;

  const par = holePar(game, at) as number | null;
  const si = holeSI(game, at) as number | null;
  const comp = isCompMode(game);

  const rows: EntryRow[] = players.map((p) => {
    const hcp = hcpOf(game, p.id);
    const line = gameScoreLine(game, p.id, hcp);
    const fig = runningFigure(line, hcp !== null) as { kind: 'net' | 'gross'; toPar: number } | { kind: 'total'; total: number } | null;
    const strokes = strokesOn(game, p.id, at);
    const editable = canScoreGamePlayer(viewer, game, p.id);
    const halves = comp && hcp !== null ? splitHcp(hcp) : null;
    return {
      id: p.id,
      name: nameOf(p.id),
      you: p.id === me,
      editable,
      hcp,
      hcpLabel: hcp === null ? t('hcpN', { n: '—' }) : halves ? `${t('hcpN', { n: hcp })} (${halves.front}/${halves.back})` : t('hcpN', { n: hcp }),
      totals: !line.thru ? null : line.toPar === null ? String(line.total) : `${line.total} (${fmtToPar(line.toPar)})`,
      strokes,
      mark: holeResult(strokes, par) as Mark | null,
      running: !fig ? null : fig.kind === 'total'
        ? { kind: 'total', text: String(fig.total), under: false }
        : { kind: fig.kind, text: fmtToPar(fig.toPar), under: fig.toPar < 0 },
      canMinus: editable && strokes !== null,
      canPlus: editable && (strokes === null || strokes < MAX_STROKES),
    };
  });

  const stage = courseMapVisibleTo(COURSE_MAP_STAGE, viewer);
  const flat = stage ? courseMapUrl(game, at, '2d') as string | null : null;
  const terrain = stage ? courseMapUrl(game, at, '3d') as string | null : null;

  return {
    refusal: isOneBallFormat(game) ? 'format' : players.length === 0 ? 'empty' : rows.some(r => r.editable) ? null : 'noAccess',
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
    map: flat && terrain ? { flat, terrain } : null,
    rows,
    strip: Array.from({ length: holeCount }, (_, i) => ({ n: i + 1, label: physicalHole(game, i + 1) as number, done: complete(i + 1), on: i + 1 === at })),
    finished: isGameFinished(game),
    canFinish: canFinishGame(viewer, game),
    // Another format's standing is its own, under the rows: places by strokes would say something else.
    board: isStrokeFormat(game) ? board(game, everyone, me, nameOf, t) : null,
  };
}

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

/**
 * What a tap on a player's stepper writes: the hole's new strokes (null: the
 * hole is emptied) and what it held before. null: the tap changes nothing,
 * or the player is not the member's to mark.
 */
export function tapScore(game: Game, viewer: Viewer, playerId: string, hole: number, dir: 1 | -1): { strokes: number | null; prev: number | null } | null {
  if (isOneBallFormat(game) || !Number.isInteger(hole) || hole < 1 || hole > gameHoleCount(game)) return null;
  if (!playersOf(game).some(players => players.some(p => p.id === playerId))) return null;
  if (!canScoreGamePlayer(viewer, game, playerId)) return null;
  const prev = strokesOn(game, playerId, hole);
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
