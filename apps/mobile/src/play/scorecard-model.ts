// What the Scorecard screen (12) shows, worked out from the data alone so it
// can be tested without a phone: a flight's card as two tables a phone is wide
// enough for (holes 1–9 and 10–18), and the game's contests — the 18 net, the
// front nine net, the back nine net — as the reports the club reads a
// stroke-play round by. How a stretch is summed, what a hole is called against
// par and how a contest is ranked are V1's rules, shared through
// @ubgolf/core/scorecard: V1's printed card (#/scorecard/{id}) uses the same.
//
// Any other format (12b) has the same card — in scramble and foursome a row a
// team, its one ball, and a row for a player in no team, as V1 prints them —
// and, in place of the stroke contests, the format's own reading of the
// flight on the screen: its matches, skins or points, as score entry (09)
// shows them under the rows (src/score/format-model), here read-only. V1
// prints every flight's; the app shows the flight chosen, as the card does.
//
// The handicap a player plays a game off is ONLY the one entered by hand for
// that game (game.hcp[playerId]), as on the game's page (04): V2 works out no
// handicap of its own (docs/handicap-terms.md). A player without one has no
// net, and stands after the nets, by gross.
import { coursePar, holePar, holeSI, physicalHole } from '@ubgolf/core/courses';
import { fmtToPar, gameScoreLine, groupsOf } from '@ubgolf/core/game-card';
import {
  FORMAT_LABEL_KEY, gameFormat, gameHasAnyScore, isOneBallFormat, isStrokeFormat, skinsResult, stablefordResult,
  teamBallLine, teamHcp,
} from '@ubgolf/core/game-formats';
import { isGameLive, isGamePast } from '@ubgolf/core/game-time';
import { holeResult, segSum, strokeReports } from '@ubgolf/core/scorecard';
import { gameHoleCount } from '@ubgolf/core/strokes';
import { teeChoices } from '../create/wizard-model.ts';
import { flightPlayers, formatPanel, gameHcps, oneBallTeams, type FormatPanel } from '../score/format-model.ts';
import type { Game, Player } from '../data/games.ts';
import { briefDay, type Lang } from '../i18n/dates.ts';
import type { Key } from '../i18n/index.ts';
import { MARK } from '../i18n/marks.ts';
import type { T, Viewer } from './list-model.ts';
import { columnNames, type Named } from './names.ts';

export type Mark = 'eagle' | 'birdie' | 'par' | 'bogey' | 'other';
export type Cell = { strokes: number | null; mark: Mark | null };
export type CardRow = {
  id: string; name: string; you: boolean; cells: Cell[]; total: number | null;
  /** A row worked out from others and nobody's own card — a pair's better ball in a tournament's flight: drawn quiet. */
  quiet?: boolean;
  /** A scramble or foursome team's one ball: its players' names, a line each (`name` joins them). */
  team?: string[];
};
export type CardTable = {
  key: 'front' | 'back';
  title: string;                    // «Эхний 9 · OUT»
  sum: 'OUT' | 'IN';
  /** The course's own hole numbers: a back-nine game's card reads 10–18. */
  holes: number[];
  /** Par and stroke index hole by hole; null for a course whose card the app does not hold. */
  pars: (number | null)[] | null;
  parTotal: number | null;
  si: (number | null)[] | null;
  rows: CardRow[];
  /** The hole a tournament's flight is on, where it is one of this table's: its number is marked. */
  current?: number | null;
};

export type ReportKey = 'overall' | 'front' | 'back' | 'round';
export type ReportRow = {
  /** Its place among the finished cards; null while the stretch is unfinished. */
  place: number | null; id: string; name: string; you: boolean;
  gross: number;
  /** Against par over the holes entered: «+13», «E», «−2». */
  toPar: string | null;
  /** The handicap in play over this stretch: half of it on a nine. */
  hcp: number | null;
  net: number | null;
  /** «7/9» while the stretch is unfinished. */
  thru: string | null;
};
export type Report = {
  key: ReportKey;
  /** What its tab says; null for a nine-hole game's one report. */
  tab: Key | null;
  rows: ReportRow[];
  /** Finished cards with no handicap: 'some' stand after the nets by gross, 'all' makes the whole order gross. */
  byGross: 'some' | 'all' | null;
};
/**
 * The member's own round at a glance, once they have a hole on their card
 * (in scramble and foursome, on their team's ball); a dash for what is not
 * known yet. Stroke play: gross, to par, net, place. Skins and Stableford:
 * gross, to par, the skins or points, the place in the flight. The match
 * formats: gross, to par, net — the match itself is in the panel below.
 */
export type MyStat = { key: 'gross' | 'toPar' | 'net' | 'place' | 'skins' | 'points'; label: string; value: string };

export type Scorecard = {
  course: string;
  status: 'finished' | 'live' | null;
  line: string;                     // «Ня 5/16 · 09:20 · 3-р флайт · Stroke play»
  tee: string | null;               // «White · Course Rating™ 69.4 · Slope Rating™ 127 · пар 72»
  format: string;
  anyScore: boolean;
  me: MyStat[] | null;
  /** The flights to choose between, when the game has more than one with players. */
  flights: { n: number; mine: boolean; on: boolean }[];
  flight: number | null;
  tables: CardTable[];
  /** The course's pars are known, so the holes carry their marks and the legend is shown. */
  marks: boolean;
  reports: Report[];
  /** Any other format: its reading of the flight on the screen, read-only; null in stroke play. */
  panel: FormatPanel | null;
  /** The card's page in V1: what the link and the QR open, and where it is printed. */
  path: string;
};

type Ctx = {
  viewer: Viewer;
  members?: Record<string, Named>;
  /** The flight to show; left out, the member's own, else the first with players. */
  flight?: number | null;
  now?: number;
  t: T;
  lang?: Lang;
};

const DASH = '—';
/** A player's line in a contest, as @ubgolf/core/scorecard ranks it. */
type Entry = { player: { id: string }; gross: number; thru: number; len: number; hcp: number | null; toPar: number | null; net: number | null };
type Contest = { key: ReportKey; from: number; to: number; rows: Entry[] };
const TAB: Record<ReportKey, Key | null> = { overall: 'scOverall18', front: 'scFront9', back: 'scBack9', round: null };
// The 18 leads, as the design draws its tabs; V1 prints the nines first.
const TAB_ORDER: ReportKey[] = ['overall', 'front', 'back', 'round'];

/** The path of a game's card in V1, which anyone may open. */
export const scorecardPath = (gameId: string) => `/scorecard/${gameId}`;

/** The flight a player is in, by the game's own numbering; null when they are in none. */
function flightOf(game: Game, id: string): number | null {
  const i = (groupsOf(game) as Player[][]).findIndex(players => players.some(p => p?.id === id));
  return i < 0 ? null : i + 1;
}

/** A round's line as the core's rules give it: strokes, holes entered, to par, and (a team's ball) the strokes it receives. */
type RoundLine = { total: number; thru: number; toPar: number | null; given?: number; net?: number | null };
/**
 * A player's round as the game keeps it: in scramble and foursome their
 * team's one ball, with the strokes it receives in its match; else their own
 * card. `team`: the team's players, when it is a team's ball.
 */
export function roundOf(game: Game, id: string): { line: RoundLine; team: string[] | null } {
  if (isOneBallFormat(game)) {
    const flight = flightOf(game, id);
    const { teams, given } = flight ? oneBallTeams(game, flight) : { teams: [], given: {} as Record<string, number> };
    const team = teams.find(tm => tm.players.some(p => String(p.id) === id));
    if (team) return { line: teamBallLine(game, team.id, given[team.id] ?? 0) as RoundLine, team: team.players.map(p => String(p.id)) };
  }
  return { line: gameScoreLine(game, id, null) as RoundLine, team: null };
}

/** A player's strokes on a card hole, or null when the hole is not entered. */
function strokesOn(holes: Record<string, number> | undefined, n: number): number | null {
  const s = Number(holes?.[n]);
  return Number.isFinite(s) && s > 0 ? s : null;
}

/** The par of the holes a game plays, or null when the app holds no card for its course. */
export function parOfHoles(game: Game): number | null {
  let sum = 0;
  for (let n = 1; n <= gameHoleCount(game); n++) {
    const par = holePar(game, n);
    if (!par) return null;
    sum += par;
  }
  return sum;
}

/** «White · Course Rating™ 69.4 · Slope Rating™ 127 · пар 72»: as much of it as the game carries. */
function teeLine(game: Game, t: T): string | null {
  const c = game.course;
  const location = String(game.location || '');
  const { men, women } = teeChoices(location);
  // A tee is named by its colour (docs/handicap-terms.md, rule 7); one that is not on the course's card, as it was typed.
  const tee = c?.tee ? [...men, ...women].find(x => x.key === c.tee)?.name ?? String(c.tee) : null;
  const rating = Number(c?.rating);
  const slope = Number(c?.slope);
  // The par that goes with the rating; with no rating on the game, the par of the holes it plays.
  const par = Number(c?.par) || (gameHoleCount(game) === 18 ? coursePar(location) : parOfHoles(game));
  const parts = [
    tee,
    Number.isFinite(rating) && rating > 0 ? `${MARK.courseRating} ${rating.toFixed(1)}` : null,
    Number.isFinite(slope) && slope > 0 ? `${MARK.slopeRating} ${Math.round(slope)}` : null,
    par ? t('parN', { n: par }) : null,
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : null;
}

export function scorecard(game: Game, { viewer, members = {}, flight = null, now = Date.now(), t, lang = 'mn' }: Ctx): Scorecard {
  const me = viewer?.id;
  const stroke = isStrokeFormat(game);
  const holeCount = gameHoleCount(game);

  // A flight keeps its number in the game even when the one before it is empty.
  const flightsWith = (groupsOf(game) as Player[][])
    .map((players, i) => ({ n: i + 1, players: players.filter(p => p?.id).map(p => ({ id: String(p.id), name: p.name })) }))
    .filter(f => f.players.length > 0);
  const everyone = flightsWith.flatMap(f => f.players);
  const mine = flightsWith.find(f => f.players.some(p => p.id === me))?.n ?? null;
  const shown = flightsWith.find(f => f.n === flight)?.n ?? mine ?? flightsWith[0]?.n ?? null;
  const several = flightsWith.length > 1;
  // One name for a player on the whole screen, told apart across the game.
  const names = columnNames(everyone.map(p => ({ id: p.id, member: members[p.id], fallback: p.name })));
  const nameOf = (id: string) => names.get(id) ?? DASH;

  // ---- The flight's card: one table a nine ----
  const hasCard = holePar(game, 1) !== null;
  const stretches: { key: 'front' | 'back'; from: number; to: number }[] = holeCount === 18
    ? [{ key: 'front', from: 1, to: 9 }, { key: 'back', from: 10, to: 18 }]
    : [{ key: game.holes === 'back9' ? 'back' : 'front', from: 1, to: holeCount }];
  const cardPlayers = flightsWith.find(f => f.n === shown)?.players ?? [];
  // A row a card: a player's own, or in scramble and foursome a team's one ball, then whoever is in no team.
  const { teams } = shown ? oneBallTeams(game, shown) : { teams: [] };
  const teamed = new Set(teams.flatMap(tm => tm.players.map(p => String(p.id))));
  const units = [
    ...teams.map(tm => ({
      id: tm.id, ids: tm.players.map(p => String(p.id)), team: true, holes: game.teamScores?.[tm.id]?.holes as Record<string, number> | undefined,
    })),
    ...cardPlayers.filter(p => !teamed.has(p.id)).map(p => ({ id: p.id, ids: [p.id], team: false, holes: game.scores?.[p.id]?.holes })),
  ];
  const tables: CardTable[] = stretches.map(({ key, from, to }) => {
    const card = Array.from({ length: to - from + 1 }, (_, i) => from + i);
    const pars = hasCard ? card.map(n => holePar(game, n) as number | null) : null;
    return {
      key,
      title: `${t(key === 'front' ? 'holesFront9' : 'holesBack9')} · ${key === 'front' ? 'OUT' : 'IN'}`,
      sum: key === 'front' ? 'OUT' : 'IN',
      holes: card.map(n => physicalHole(game, n) as number),
      pars,
      parTotal: pars && pars.every(p => typeof p === 'number') ? (pars as number[]).reduce((a, b) => a + b, 0) : null,
      si: hasCard ? card.map(n => holeSI(game, n) as number | null) : null,
      rows: units.map((u) => {
        const { gross, thru } = segSum(u.holes, from, to);
        return {
          id: u.id,
          name: u.ids.map(nameOf).join(' + '),
          you: !!me && u.ids.includes(me),
          cells: card.map((n) => {
            const strokes = strokesOn(u.holes, n);
            return { strokes, mark: holeResult(strokes, holePar(game, n)) as Mark | null };
          }),
          total: thru ? gross : null,
          ...(u.team ? { team: u.ids.map(nameOf) } : {}),
        };
      }),
    };
  });

  // ---- The game's contests, everyone in it ----
  const hcpOf = (p: { id: string }) => (typeof game.hcp?.[p.id] === 'number' ? game.hcp[p.id] : null);
  const contests: Contest[] = stroke ? strokeReports(game, everyone, hcpOf) : [];
  const reports: Report[] = TAB_ORDER.flatMap(key => contests.filter(c => c.key === key)).map((c) => {
    const key = c.key;
    const finished = c.rows.filter(e => e.thru === e.len);
    const noNet = finished.filter(e => e.net === null).length;
    return {
      key,
      tab: TAB[key],
      rows: c.rows.map((e, i) => {
        const id = String(e.player.id);
        return {
          // Among cards still being played the order says who has entered the fewest strokes, not who is ahead.
          place: e.thru < e.len ? null : i + 1,
          id,
          name: nameOf(id),
          you: id === me,
          gross: e.gross,
          toPar: e.toPar === null ? null : fmtToPar(e.toPar),
          hcp: e.hcp,
          net: e.net,
          thru: e.thru < e.len ? `${e.thru}/${e.len}` : null,
        };
      }),
      byGross: !noNet ? null : noNet === finished.length ? 'all' : 'some',
    };
  });

  // The member's own round: in stroke play read off the contest over the whole card.
  const whole = reports.find(r => r.key === 'overall' || r.key === 'round');
  const myRow = whole?.rows.find(r => r.you);
  const myStats: MyStat[] | null = stroke
    ? (myRow ? [
      { key: 'gross', label: 'GROSS', value: String(myRow.gross) },
      { key: 'toPar', label: t('scToPar'), value: myRow.toPar ?? DASH },
      { key: 'net', label: t('gsNet'), value: myRow.net !== null ? String(myRow.net) : DASH },
      { key: 'place', label: t('scPlace'), value: myRow.place !== null ? `${myRow.place} / ${whole!.rows.length}` : DASH },
    ] : null)
    : mine && me ? formatStats(game, me, mine, t) : null;

  // Any other format: its reading of the flight on the screen. Read by nobody who may mark it: nothing on it can be pressed.
  const panel = !stroke && shown ? formatPanel(game, { viewer: null, flight: shown, nameOf, t }) : null;

  return {
    course: String(game.location || DASH),
    // «Дууссан» as the games list says it: finished by its scorer, or a day past its tee time.
    status: isGamePast(game, now) ? 'finished' : isGameLive(game, now) ? 'live' : null,
    line: [
      briefDay(game.date, lang),
      game.time,
      several && shown ? t('flightN', { n: shown }) : null,
      t(FORMAT_LABEL_KEY[gameFormat(game) as keyof typeof FORMAT_LABEL_KEY] as Key),
    ].filter(Boolean).join(' · '),
    tee: teeLine(game, t),
    format: t(FORMAT_LABEL_KEY[gameFormat(game) as keyof typeof FORMAT_LABEL_KEY] as Key),
    anyScore: gameHasAnyScore(game),
    me: myStats,
    flights: several ? flightsWith.map(f => ({ n: f.n, mine: f.n === mine, on: f.n === shown })) : [],
    flight: shown,
    tables,
    marks: hasCard,
    reports,
    panel,
    path: scorecardPath(game.id),
  };
}

/** Where a value stands among others, level values sharing the better place: «2 / 4». */
const placeAmong = (mine: number, all: number[]) => `${1 + all.filter(v => v > mine).length} / ${all.length}`;

/** The member's own round in any format but stroke play, in their own flight; null until it has a hole. */
function formatStats(game: Game, me: string, flight: number, t: T): MyStat[] | null {
  const { line, team } = roundOf(game, me);
  if (!line.thru) return null;
  const complete = line.thru === gameHoleCount(game);
  const stats: MyStat[] = [
    { key: 'gross', label: 'GROSS', value: String(line.total) },
    { key: 'toPar', label: t('scToPar'), value: line.toPar === null ? DASH : fmtToPar(line.toPar) },
  ];
  const players = flightPlayers(game, flight);
  const hcps = gameHcps(game, players);
  const format = gameFormat(game);
  if (format === 'skins') {
    const r = skinsResult(game, players, hcps) as null | { totals: Record<string, number> };
    const all = r ? players.map(p => r.totals[p.id] ?? 0) : [];
    const mine = r?.totals[me];
    stats.push(
      { key: 'skins', label: 'SKINS', value: typeof mine === 'number' ? String(mine) : DASH },
      { key: 'place', label: t('scPlace'), value: typeof mine === 'number' ? placeAmong(mine, all) : DASH },
    );
  } else if (format === 'stableford') {
    const r = stablefordResult(game, players, hcps) as null | { parsKnown: boolean; perPlayer: Record<string, { points: number }> };
    const ok = !!r && r.parsKnown && !!r.perPlayer[me];
    const mine = ok ? r!.perPlayer[me].points : null;
    stats.push(
      { key: 'points', label: t('gsPoints'), value: mine === null ? DASH : String(mine) },
      { key: 'place', label: t('scPlace'), value: mine === null ? DASH : placeAmong(mine, players.map(p => r!.perPlayer[p.id]?.points ?? 0)) },
    );
  } else {
    // A finished round played off a handicap: a player's own, entered for the game; a team's ball, what it receives in its match, once both partners have one.
    const hcp = hcps[me];
    const net = !complete ? null
      : team ? (teamHcp(hcps, { players: team.map(id => ({ id })) }) === null ? null : line.net ?? null)
        : typeof hcp === 'number' ? line.total - hcp : null;
    stats.push({ key: 'net', label: t('gsNet'), value: net === null || net === undefined ? DASH : String(net) });
  }
  return stats;
}

/** Everyone whose name the card writes: the players of every flight. */
export function cardMemberIds(game: Game): string[] {
  return [...new Set((groupsOf(game) as Player[][]).flat().map(p => p?.id).filter((id): id is string => typeof id === 'string' && !!id))];
}

/** What sharing a card says: the course, the day, and the link that opens the card for anyone. */
export function scorecardShare(game: Game, webUrl: string, t: T, lang: Lang = 'mn'): string {
  return [
    [t('scorecard'), String(game.location || '')].filter(Boolean).join(' · '),
    [briefDay(game.date, lang), game.time].filter(Boolean).join(' '),
    `${webUrl}/#${scorecardPath(game.id)}`,
  ].filter(Boolean).join('\n');
}
