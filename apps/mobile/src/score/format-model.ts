// What score entry (09) shows under a flight's rows in a game played in any
// format but stroke play, and what the two taps on it write — worked out from
// the data alone. Match play, Skins, Stableford and Four-Ball are entered as
// stroke play is, every player's strokes on their own card; scramble and
// foursome, one ball a team, on a row a team (score-model). The panel only
// reads them (V1: src/game-score.js, the format panels). The rules are V1's
// own, shared through @ubgolf/core/game-formats: the matches a flight's order
// makes and how each is settled, skins and its carry, Stableford's points.
//
// The handicap a player plays off is only the one entered for the game
// (game.hcp): V2 works out no handicap of its own. V1 takes one from the
// member's index where none was entered.
//
// Two writes start here, both REAL: a match's hole set by hand — a conceded
// hole, or back to what the strokes say (games/{id}/holeOverrides) — and the
// flight's next split into matches (games/{id}/pairing). V1's scorer writes
// both in the same places.
import { physicalHole } from '@ubgolf/core/courses';
import { canScoreGamePlayer, fmtToPar, groupsOf } from '@ubgolf/core/game-card';
import {
  allowanceTotal, gameFormat, groupMatches, groupTeamMatches, isOneBallFormat, isTeamFormat, nextPairing,
  pairingOptions, skinsResult, stablefordResult,
} from '@ubgolf/core/game-formats';
import { HALVED, isKey } from '@ubgolf/core/matchplay';
import { gameHoleCount } from '@ubgolf/core/strokes';
import type { Game } from '../data/games.ts';
import type { T, Viewer } from '../play/list-model.ts';

type Player = { id: string; name?: string };
type Team = { id: string; players: Player[] };
/** A side of a match: a player, or in a team format a team. */
export type Side = Player | Team;
/** A match's hole: won by the side named first ('a'), by the other ('b'), halved ('h'), or not yet. */
export type HoleMark = 'a' | 'b' | 'h' | null;

export type MatchCell = {
  /** The hole as the game numbers it, and as the course does. */
  n: number; label: number;
  mark: HoleMark;
  /** Set by hand: a conceded hole, or one somebody settled without strokes. */
  hand: boolean;
  /** The hole the match waits on: later holes have a result, this one has none. */
  gap: boolean;
};
export type MatchCard = {
  /** The pair's key: what a hole set by hand is kept under. */
  key: string;
  a: string; b: string;
  /** «Бат 2 UP», «AS», «Бат 4 & 3», «Тэнцсэн». */
  status: string;
  /** «Thru 7 · dormie», «Дууссан». */
  sub: string;
  /** «Нет», «Гросс», «Бат +5 цох.», «Нет · HCP 8». */
  allowance: string;
  /** «3-р нүх дутуу — дүнг гараар тавина уу»: only to whoever may set it. */
  gapHint: string | null;
  cells: MatchCell[];
  /** The member may set a hole of this match by hand: they may mark every player in it. */
  editable: boolean;
  /** «A = Бат · B = Дорж · – = Тэнцсэн». */
  legend: string;
  /** Scramble and foursome: each team's own ball, «Нийт 32 (+3) · Нет −1»; null in the other formats, whose strokes are on the players' rows. */
  lines: { a: string; b: string } | null;
};
export type MatchPanel = {
  kind: 'match';
  title: string;
  cards: MatchCard[];
  /** Whoever has nobody to play: «Сараа · матчгүй (зөвхөн цохилт)». */
  odd: string[];
  /** «Хосолол: Бат–Дорж · Сараа–Болд» where the flight can be split more than one way. */
  pairing: string | null;
  canSwap: boolean;
  /** A team format's flight with no two teams: why there is no match. */
  none: string | null;
};
export type SkinsCell = { n: number; label: number; pot: number | null; mark: string; won: boolean };
export type SkinsPanel = {
  kind: 'skins';
  title: string;
  /** «Нет · HCP 8», or «Гросс». */
  note: string;
  /** «Дамжсан 2»: the skins still riding on the next hole. */
  carry: string | null;
  standing: { name: string; value: string }[];
  cells: SkinsCell[];
};
export type StablefordCell = { n: number; label: number; points: number | null; given: boolean; paid: boolean };
export type StablefordPanel = {
  kind: 'stableford';
  title: string;
  /** The course's card has no par for every hole: there are no points to give. */
  noCard: string | null;
  note: string;
  /** «Thru 7» */
  thru: string;
  standing: { name: string; value: string; given: string | null }[];
  /** The leader's card, a hole a cell. */
  cells: StablefordCell[];
  /** «Бат · Оноо · Пар 2 · birdie 3 · bogey 1 · double bogey ба доош 0». */
  foot: string;
};
export type FormatPanel = (MatchPanel | SkinsPanel | StablefordPanel) & {
  /** The standing on one line, for the strip along the bottom edge: null while nothing counts yet. */
  edge: string | null;
};

/** Every format but stroke play reads the strokes its own way, under the rows. */
export const hasFormatPanel = (game: Game) => gameFormat(game) !== 'stroke';

/** A flight's players, each by an id that can be a key: a record with another kind of id has no card to read. */
export const flightPlayers = (game: Game, flight: number): Player[] =>
  ((groupsOf(game) as Player[][])[flight - 1] ?? []).filter(p => isKey(p?.id)).map(p => ({ id: p.id, name: p.name }));

/**
 * The handicaps the game was given by hand: the only ones V2 plays off. A
 * player without one is left out, not given null: Stableford's rule reads a
 * null as a handicap of 0, and would call a round nobody has one for net.
 */
export const gameHcps = (game: Game, players: Player[]): Record<string, number> =>
  Object.fromEntries(players.flatMap(p => {
    const h = game.hcp?.[p.id];
    return typeof h === 'number' && Number.isFinite(h) ? [[p.id, h]] : [];
  }));

/** A side's players: the one, or a team's. */
export const sidePlayers = (side: Side): Player[] => ('players' in side ? side.players : [side]);
const canScoreSide = (viewer: Viewer, game: Game, side: Side) =>
  sidePlayers(side).length > 0 && sidePlayers(side).every(p => canScoreGamePlayer(viewer, game, p.id));

type Ctx = { viewer: Viewer; flight: number; nameOf: (id: string) => string; t: T };

/** The panel under a flight's rows, or null: stroke play has none (its rows are the whole screen). */
export function formatPanel(game: Game, ctx: Ctx): FormatPanel | null {
  if (!hasFormatPanel(game)) return null;
  const players = flightPlayers(game, ctx.flight);
  const format = gameFormat(game);
  const panel = format === 'skins' ? skinsPanel(game, players, ctx)
    : format === 'stableford' ? stablefordPanel(game, players, ctx)
      : matchPanel(game, players, ctx);
  return panel && { ...panel, edge: edgeOf(panel) };
}

/** «Бат 2 UP · Сараа–Болд AS», «Бат 2 · Дорж 1», «1 Бат 18 · 2 Дорж 15». */
function edgeOf(panel: MatchPanel | SkinsPanel | StablefordPanel): string | null {
  if (panel.kind === 'match') {
    const begun = panel.cards.filter(c => c.cells.some(x => x.mark));
    return begun.length ? begun.map(c => (c.status === 'AS' ? `${c.a}–${c.b} AS` : c.status)).join(' · ') : null;
  }
  if (panel.kind === 'skins') {
    return panel.cells.some(c => c.pot !== null) ? panel.standing.map(x => `${x.name} ${x.value}`).join(' · ') : null;
  }
  // A course with no card has no cells: nothing counts.
  if (!panel.cells.some(c => c.points !== null)) return null;
  // Level on points, level in place: «1 Бат 18 · 1 Дорж 18 · 3 Сараа 15».
  return panel.standing.map(x => `${1 + panel.standing.filter(y => Number(y.value) > Number(x.value)).length} ${x.name} ${x.value}`).join(' · ');
}

const sideName = (side: Side, nameOf: (id: string) => string) => sidePlayers(side).map(p => nameOf(p.id)).join(' + ');

/** A team's own ball, as a line under its name in V1 (teamLineText): «Нийт 32 (+3) · Нет −1»; «—» before its first hole. */
export type BallLine = { total: number; thru: number; toPar: number | null; given: number; net: number | null; netToPar: number | null };
function ballLine(line: BallLine, t: T): string {
  if (!line.thru) return '—';
  let out = `${t('gsTotal')} ${line.total}`;
  if (line.toPar !== null) out += ` (${fmtToPar(line.toPar)})`;
  if (line.given) out += ` · ${t('gsNet')} ${line.netToPar !== null ? fmtToPar(line.netToPar) : line.net}`;
  return out;
}

type Settled = { finished: boolean; winner: 'a' | 'b' | null; leader: 'a' | 'b' | null; dormie: boolean; thru: number };
/** A match of a flight as the core's rules settle it (matchResult, teamMatchResult). */
export type Settlement = {
  pair: { key: string; a: Side; b: Side };
  holes: Record<number, 'a' | 'b' | 'h'>;
  source: Record<number, 'override' | 'derived'>;
  allowance: { net: boolean; base: number | null; a?: number; b?: number; strokes?: Record<string, number> };
  settled: Settled;
  status: string; thru: number; totalHoles: number; gapHole: number | null;
  lines?: { a: BallLine; b: BallLine } | null;
};

/**
 * A flight's matches, settled, with whoever has nobody to play: singles by
 * the flight's order, or in a team format its teams against each other. The
 * handicaps are those entered for the game.
 */
export function settlements(game: Game, players: Player[], flight: number) {
  const hcps = gameHcps(game, players);
  const groupIdx = flight - 1;
  return isTeamFormat(game)
    ? groupTeamMatches(game, groupIdx, players, hcps, game.holeOverrides) as unknown as { matches: Settlement[]; unpaired: Player[]; spareTeams: Side[]; teams: Team[] }
    : { spareTeams: [] as Side[], ...(groupMatches(game, groupIdx, players, hcps, game.holeOverrides) as unknown as { matches: Settlement[]; unpaired: Player[] }) };
}

function matchPanel(game: Game, players: Player[], { viewer, flight, nameOf, t }: Ctx): MatchPanel {
  const team = isTeamFormat(game);
  const { matches, unpaired, spareTeams } = settlements(game, players, flight);
  const holeCount = gameHoleCount(game);
  const cards = matches.map((m): MatchCard => {
    const a = sideName(m.pair.a, nameOf);
    const b = sideName(m.pair.b, nameOf);
    const s = m.settled;
    const lead = s.leader === 'a' ? a : s.leader === 'b' ? b : '';
    const status = s.finished ? (s.winner ? `${lead} ${m.status}` : t('mpHalved')) : s.leader ? `${lead} ${m.status}` : 'AS';
    const sub = s.finished ? t('mpFinal') : `${t('mpThru')} ${m.thru}${s.dormie ? ` · ${t('mpDormie')}` : ''}`;
    const al = m.allowance;
    const diff = al.a || al.b || 0;
    // Four-Ball gives each of the four their difference off the lowest of them, which does not fit one line: the base is named.
    const allowance = !al.net ? t('gsGrossPlay')
      : al.strokes ? `${t('gsNet')} · HCP ${al.base}`
        : !diff ? t('gsNet')
          : `${al.a ? a : b} +${allowanceTotal(game, diff)} ${t('gsStrokesShort')}`;
    const editable = canScoreSide(viewer, game, m.pair.a) && canScoreSide(viewer, game, m.pair.b);
    const cells = Array.from({ length: holeCount }, (_, i): MatchCell => {
      const n = i + 1;
      // A result stands on the strip only as far as the match has gone: past a gap, or after it was decided, a hole is open.
      const mark = n <= s.thru ? (m.holes[n] ?? null) : null;
      return { n, label: physicalHole(game, n) as number, mark: mark === HALVED ? 'h' : mark, hand: m.source[n] === 'override', gap: m.gapHole === n };
    });
    return {
      key: m.pair.key, a, b, status, sub, allowance,
      gapHint: m.gapHole && editable ? t('gsGapHint', { n: physicalHole(game, m.gapHole) as number }) : null,
      cells, editable,
      legend: `A = ${a} · B = ${b} · – = ${t('mpHalved')}`,
      lines: m.lines ? { a: ballLine(m.lines.a, t), b: ballLine(m.lines.b, t) } : null,
    };
  });
  const options = pairingOptions(players).length;
  return {
    kind: 'match',
    title: t(team ? 'gsTeams' : 'gsMatches'),
    cards,
    odd: [
      ...spareTeams.map(side => `${sideName(side, nameOf)} · ${t('gsNoTeamMatch')}`),
      ...unpaired.map(p => `${nameOf(p.id)} · ${t('gsNoMatch')}`),
    ],
    pairing: options > 1 && cards.length ? `${t(team ? 'gsTeams' : 'gsPairing')}: ${cards.map(c => `${c.a}–${c.b}`).join(' · ')}` : null,
    canSwap: options > 1 && players.some(p => canScoreGamePlayer(viewer, game, p.id)),
    none: team && !cards.length ? t('gsNoTeams') : null,
  };
}

function skinsPanel(game: Game, players: Player[], { nameOf, t }: Ctx): SkinsPanel | null {
  const r = skinsResult(game, players, gameHcps(game, players)) as null | {
    perHole: { hole: number; winner: string | null; pot: number }[]; totals: Record<string, number>; carry: number; net: boolean; base: number | null;
  };
  if (!r) return null;
  const byHole = new Map(r.perHole.map(h => [h.hole, h]));
  return {
    kind: 'skins',
    title: t('fmtSkins'),
    note: r.net ? `${t('gsNet')} · HCP ${r.base}` : t('gsGrossPlay'),
    carry: r.carry ? `${t('gsSkinsCarry')} ${r.carry}` : null,
    standing: players.map((p, i) => ({ p, i })).sort((x, y) => r.totals[y.p.id] - r.totals[x.p.id] || x.i - y.i)
      .map(({ p }) => ({ name: nameOf(p.id), value: String(r.totals[p.id]) })),
    cells: Array.from({ length: gameHoleCount(game) }, (_, i): SkinsCell => {
      const n = i + 1;
      const h = byHole.get(n);
      const won = !!h?.winner;
      return {
        n, label: physicalHole(game, n) as number, pot: h ? h.pot : null, won,
        // The winner's initial; a skin that carries on, an arrow; a hole not reached yet, a dot.
        mark: !h ? '·' : won ? [...nameOf(h.winner!)][0]?.toLocaleUpperCase() ?? '?' : '↷',
      };
    }),
  };
}

function stablefordPanel(game: Game, players: Player[], { nameOf, t }: Ctx): StablefordPanel | null {
  const r = stablefordResult(game, players, gameHcps(game, players)) as null | {
    perPlayer: Record<string, { points: number; thru: number; given: number; perHole: { hole: number; given: number; points: number | null }[] }>;
    order: string[]; thru: number; net: boolean; parsKnown: boolean;
  };
  if (!r) return null;
  const base = { kind: 'stableford' as const, title: t('fmtStableford'), note: r.net ? t('gsNet') : t('gsGrossPlay'), thru: `${t('mpThru')} ${r.thru}` };
  if (!r.parsKnown) return { ...base, noCard: t('gsNoCourseCard'), standing: [], cells: [], foot: '' };
  const lead = r.perPlayer[r.order[0]];
  return {
    ...base,
    noCard: null,
    standing: r.order.map(id => ({ name: nameOf(id), value: String(r.perPlayer[id].points), given: r.perPlayer[id].given ? `+${r.perPlayer[id].given}` : null })),
    // One row cannot show every player: it reads the card of whoever leads, the line the flight is chasing.
    cells: lead.perHole.map(h => ({
      n: h.hole, label: physicalHole(game, h.hole) as number, points: h.points, given: h.given > 0, paid: h.points !== null && h.points >= 2,
    })),
    foot: `${nameOf(r.order[0])} · ${t('gsPoints')} · ${t('gsStablefordHint')}`,
  };
}

/**
 * A flight's teams in a format of one ball a team (scramble, foursome), as
 * its order makes them — a team's id is its two players' pair key, where its
 * ball is kept — and the strokes each team receives in its match: what its
 * row reads its net by. The teams' players are flightPlayers', by the
 * handicaps entered for the game; a player in none keeps a card of their own.
 */
export function oneBallTeams(game: Game, flight: number): { teams: Team[]; given: Record<string, number> } {
  if (!isOneBallFormat(game)) return { teams: [], given: {} };
  const { teams, matches } = settlements(game, flightPlayers(game, flight), flight) as { teams: Team[]; matches: Settlement[] };
  const given: Record<string, number> = {};
  for (const m of matches) {
    given[m.pair.a.id] = m.allowance.a ?? 0;
    given[m.pair.b.id] = m.allowance.b ?? 0;
  }
  return { teams, given };
}

// A pair's key is part of the path a hand-set hole is written under: one with
// a letter the database refuses in a key, or a «/» that would write it deeper
// down, is not written at all.
const PATH_UNSAFE = /[.#$[\]/\x00-\x1f\x7f]/;
export const fitsPath = (key: string) => isKey(key) && !PATH_UNSAFE.test(key);

/** What can be set on a match's hole by hand: won by either side, halved, or back to what the strokes say. */
export type HandChoice = 'a' | 'b' | 'h' | 'auto';

/**
 * What setting a match's hole by hand writes: the side's id that won it,
 * 'h' for halved, or null to go back to what the strokes say — under the
 * pair's key — and what the hole held before. null: the tap changes
 * nothing, there is no such match in the flight, or it is not the member's
 * to set (they must be able to mark every player in it).
 */
export function handSetWrite(game: Game, viewer: Viewer, flight: number, key: string, hole: number, choice: HandChoice):
  { value: string | null; prev: string | null } | null {
  if (!hasFormatPanel(game) || gameFormat(game) === 'skins' || gameFormat(game) === 'stableford') return null;
  if (!Number.isInteger(hole) || hole < 1 || hole > gameHoleCount(game) || !fitsPath(key)) return null;
  const players = flightPlayers(game, flight);
  const m = settlements(game, players, flight).matches.find(x => x.pair.key === key);
  if (!m || !canScoreSide(viewer, game, m.pair.a) || !canScoreSide(viewer, game, m.pair.b)) return null;
  const was = game.holeOverrides?.[key]?.[hole];
  const prev = typeof was === 'string' && was !== '' ? was : null;
  const value = choice === 'auto' ? null : choice === 'h' ? HALVED : choice === 'a' ? String(m.pair.a.id) : String(m.pair.b.id);
  return value === prev ? null : { value, prev };
}

/** Which way the hole was set by hand, for the chooser: null while the strokes decide it. */
export function handSetOn(card: MatchCard, hole: number): HandChoice {
  const cell = card.cells.find(c => c.n === hole);
  return cell?.hand && cell.mark ? cell.mark : 'auto';
}

/**
 * The flight's next split into matches, as V1's «⇄» writes it: an order of
 * the flight's ids. null where the flight splits only one way, or the member
 * may mark nobody in it.
 */
export function swapWrite(game: Game, viewer: Viewer, flight: number): string[] | null {
  if (!hasFormatPanel(game) || gameFormat(game) === 'skins' || gameFormat(game) === 'stableford') return null;
  const players = flightPlayers(game, flight);
  if (pairingOptions(players).length < 2 || !players.some(p => canScoreGamePlayer(viewer, game, p.id))) return null;
  return (nextPairing(game, flight - 1, players) as string[]).map(String);
}
