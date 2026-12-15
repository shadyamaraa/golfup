// What the «Флайтууд» tab of a tournament's page (06) and the page of one
// flight show, worked out from the data alone so they can be tested without a
// phone. Which flights there are, what each is doing, their order, which
// rounds are folded away, whose flight is the member's own and who may go on
// to enter a flight's strokes are V1's rules, shared through
// @ubgolf/core/tournament-flights — but for one thing that file says of
// itself: a flight does not wait for a player who has left the tournament. A
// flight's card hole by hole is @ubgolf/core/strokeplay's (spFlightGrid), the
// one V1's scorers stand on. A line of a flight's totals leads to that card's
// own page (07: src/play/player-card-model.ts).
// This file turns them into what the screens draw: the three shelves with
// their cards, and a flight's page — its head, its totals and its two nines.
//
// The design draws the tab's name and nothing under it (06: «ФЛАЙТУУД»), so
// what it does is V1's tab (src/strokeplay-flights.js) and how it looks is
// this app's: the shelves as the Match Center (06b) draws its own, a flight
// as the «Хуваарь» tab draws one, a card's holes as the Scorecard (12) does.
import { spRoundDate, teamMemberIds, tnPars, tnScoring } from '@ubgolf/core/strokeplay';
import { cardKind } from '@ubgolf/core/tournament-card';
import { flightViewer, tnFlight, tnFlights } from '@ubgolf/core/tournament-flights';
import { scoreText, scoreTone, tnRounds } from '@ubgolf/core/tournament-list';
import type { Tournament } from '../data/tournaments.ts';
import { dayRange, type Lang } from '../i18n/dates.ts';
import type { T } from './list-model.ts';
import type { CardTable, Mark } from './scorecard-model.ts';
import { cardRoute, scoreRoute, sheetPath, type CardRoute, type Cell, type PageViewer, type ScoreRoute } from './tournament-model.ts';
import { tournamentId, type Tone } from './tournaments-model.ts';

type Words = { t: T; lang?: Lang };

/** What a flight is doing: on the course, still to tee off, or in with every card. */
export type FlightState = 'LIVE' | 'UPCOMING' | 'COMPLETED';

// What the shared rules hand over.
type Kind = 'player' | 'team' | 'pair';
type CoreRow = { pid: string; name: unknown; kind: Kind; link: boolean; gross: number; holesIn: number; toPar: number | null; thru: string; points: number; left: string };
type CoreFlight = {
  round: number; gid: string; number: unknown; teeTime: string; startHole: unknown; state: FlightState;
  rows: CoreRow[]; mine: boolean; canEnter: boolean;
};
type CoreShelf = { state: FlightState; count: number; rounds: { round: number; folded: boolean; flights: CoreFlight[] }[] };
type Stretch = { gross: number; holesIn: number; toPar: number | null };
type GridRow = {
  pid: string; name: unknown; kind: Kind; link: boolean; thru: string; left: string;
  holes: { hole: number; strokes: number | null; cls: string | null; points?: number | null }[];
  front: Stretch; back: Stretch; total: Stretch;
};
type Grid = { pars: Record<number, unknown> | null; hasPars: boolean; rows: GridRow[]; hole: number };
type CoreCard = {
  round: number; gid: string; number: unknown; teeTime: string; startHole: unknown; state: FlightState;
  mine: boolean; canEnter: boolean; grid: Grid;
};
type Roster = Record<string, { members?: Record<string, unknown> } | null | undefined>;

const blank = (v: unknown) => v === null || v === undefined || v === '';
const say = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(' · ');
const rosterOf = (tn: Tournament) => (tn.sp?.players || {}) as Roster;

/** «1-р флайт»; «Флайт» for one a hand left with no number. */
export const flightTitle = (number: unknown, t: T) => (blank(number) ? t('tnFlightBare') : t('flightN', { n: String(number) }));
/** «10-р нүхнээс»: the hole a flight starts from, where the draw names one for it. */
export const flightFrom = (startHole: unknown, t: T) => (startHole ? t('tnFromHole', { n: String(startHole) }) : null);
const flightsN = (n: number, t: T) => t(n === 1 ? 'tnFlightOne' : 'tnFlightsN', { n });

// ---- How a row's score is read ----

// What a flight's rows are scored in: against par; in points, where the
// tournament is Stableford; and in strokes on a course the app holds no par
// for each hole of — there is nothing to set them against, and points cannot
// be counted. (V1's tab writes a dash there for as long as the round lasts,
// and «0 оноо» for Stableford.)
type Reading = 'par' | 'points' | 'strokes';
const readingOf = (tn: Tournament): Reading => (!tnPars(tn) ? 'strokes' : tnScoring(tn) === 'stableford' ? 'points' : 'par');

const NOTHING: Cell = { text: '–', tone: 'none' };
function scoreOf(reading: Reading, row: { holesIn: number; toPar: number | null; points: number; gross: number }): Cell {
  if (!row.holesIn) return NOTHING;
  if (reading === 'strokes') return { text: String(row.gross), tone: 'over' };
  if (reading === 'points') return { text: String(row.points), tone: 'over' };
  return { text: scoreText(row.toPar, false), tone: scoreTone(row.toPar, false) as Tone };
}

// ---- Where a flight's page is ----

export type FlightRoute = { pathname: '/play/flight/[id]'; params: { id: string; round: string; gid: string } };

/** A flight's own page in the app. null for a tournament whose id could not stand in an address. */
export function flightRoute(id: unknown, round: number, gid: string): FlightRoute | null {
  const tn = tournamentId(id);
  return tn && Number.isInteger(round) && round >= 1 && gid
    ? { pathname: '/play/flight/[id]', params: { id: tn, round: String(round), gid } } : null;
}

/**
 * The same page over the tabs, with no bottom bar: where score entry (10)
 * opens a flight's card, so that «back» leads to the hole being entered.
 */
export type FlightOverRoute = { pathname: '/tournament-flight/[id]'; params: FlightRoute['params'] };
export const flightOver = (route: FlightRoute): FlightOverRoute => ({ pathname: '/tournament-flight/[id]', params: route.params });

/**
 * What a flight's address asks for: the tournament, the round and the flight.
 * null where it names none that could be — and then nothing is asked of the
 * database. The flight's key is only ever compared with the keys the draw
 * has (tnFlight), so any word may stand there.
 */
export function flightAsk(params: { id?: unknown; round?: unknown; gid?: unknown }): { id: string; round: number; gid: string } | null {
  const id = tournamentId(params.id);
  const round = typeof params.round === 'string' && /^[1-9]\d?$/.test(params.round) ? Number(params.round) : null;
  const gid = typeof params.gid === 'string' && params.gid.length > 0 && params.gid.length <= 200 ? params.gid : null;
  return id && round && gid ? { id, round, gid } : null;
}

// ---- The tab ----

/** A score on a flight's card: the figure, and its word where a bare figure would be read as strokes («12 оноо»). */
export type RowScore = Cell & { unit: string | null };

export type FlightRow = {
  key: string;
  name: string;
  /** A pair's better ball, worked out from the two rows over it: nobody's own card, drawn quiet. */
  quiet: boolean;
  /** Left the tournament — withdrawn, disqualified: drawn quiet too. */
  out: boolean;
  /** How the row stands. null on a flight still to tee off, which shows its names alone. */
  score: RowScore | null;
  /**
   * What stands after the score. For one who left the tournament, what they are — «WD», «DQ» — whatever the flight
   * is doing. Otherwise, while the flight is on the course, how far the card has got: «12 нүх», «F»; null for a
   * card with no hole yet, and on a flight that is not on the course.
   */
  thru: string | null;
};

export type FlightItem = {
  key: string;
  round: number;
  gid: string;
  /** «1-р флайт» */
  title: string;
  teeTime: string;
  /** «10-р нүхнээс» */
  from: string | null;
  /** The member's own flight. */
  mine: boolean;
  rows: FlightRow[];
  /** The flight's page in the app. */
  route: FlightRoute | null;
  /** Score entry for the flight (10), for whoever may enter its strokes: its own players and the officials. */
  enter: ScoreRoute | null;
  /** The card as a screen reader says it. */
  spoken: string;
};

export type FlightRound = {
  key: string;
  round: number;
  /** The round's line over its flights, «R1 · 5-р сарын 14» — where the shelf's head does not say it already. */
  label: string | null;
  /** A round with every card in stands behind one row until the member opens it: «6 флайт». */
  fold: string | null;
  flights: FlightItem[];
};

export type FlightShelf = {
  state: FlightState;
  /** «Шууд», «Удахгүй», «Дууссан» */
  mark: string;
  /** «3 флайт» */
  count: string;
  /** The round's line, at the head's end, where the shelf holds one round's flights: «R2 · 5-р сарын 15». */
  side: string | null;
  rounds: FlightRound[];
  /** «Бусад 14 флайт · Хуваарь»: the flights still to tee off that the shelf does not show; the «Хуваарь» tab has them all. */
  rest: string | null;
  /** The first round that has such flights: the one the «Хуваарь» tab is opened at. */
  restRound: number | null;
};

export type FlightsTab = { shelves: FlightShelf[] };

/** How many flights of a round still to tee off the tab shows; the rest are the «Хуваарь» tab's. */
export const SOON_SHOWN = 3;

const MARK_KEY = { LIVE: 'tagLive', UPCOMING: 'tnSoon', COMPLETED: 'tagFinished' } as const;

/**
 * The «Флайтууд» tab. The shelves, their order and what stands on each are
 * V1's (@ubgolf/core/tournament-flights); here they become cards.
 *
 * What is this screen's own, where V1's tab differs:
 *   - a round's line stands at the end of the shelf's head where the shelf is
 *     one round's, and a tournament of one round has none;
 *   - of the flights still to tee off the first three of a round are shown —
 *     the member's own leads them — and a row leads to the «Хуваарь» tab for
 *     the rest: they have nothing to show yet but their names, and that tab
 *     is where a draw is read;
 *   - a round with every card in is folded away only while there is
 *     something else on the tab: alone there, it is what the tab has to show;
 *   - a row says how far its own card has got («12 нүх»), and the flight has
 *     no line of its own for it;
 *   - a finished flight's rows have their scores and nothing after them, and
 *     one still to tee off its names;
 *   - one who left the tournament says so («WD») after their score, as a
 *     line of the board does, whatever their flight is doing;
 *   - on a course with no par for each hole a row shows its strokes.
 */
export function flightsTab(tn: Tournament, { viewer, t, lang = 'mn' }: Words & { viewer: PageViewer }): FlightsTab {
  const shelves = tnFlights(tn, viewer) as CoreShelf[];
  const reading = readingOf(tn);
  const unit = reading === 'points' ? t('spPoints') : null;
  const several = tnRounds(tn) > 1;
  const roundLine = (round: number) => (several
    ? say(`${t('tnRoundShort')}${round}`, dayRange(spRoundDate(tn, round) ?? undefined, undefined, lang)) : null);
  // Every round on every shelf: one alone is all the tab has.
  const alone = shelves.reduce((n, shelf) => n + shelf.rounds.length, 0) === 1;

  const rowOf = (row: CoreRow, state: FlightState): FlightRow => ({
    key: `${row.kind}:${row.pid}`,
    name: String(row.name ?? ''),
    quiet: row.kind === 'pair',
    out: row.left !== '',
    score: state === 'UPCOMING' ? null : { ...scoreOf(reading, row), unit: row.holesIn ? unit : null },
    thru: row.left || (state !== 'LIVE' ? null : row.thru === 'F' ? 'F' : row.holesIn ? t('thruN', { n: row.holesIn }) : null),
  });
  const itemOf = (f: CoreFlight): FlightItem => {
    const title = flightTitle(f.number, t);
    const from = flightFrom(f.startHole, t);
    const rows = f.rows.map(row => rowOf(row, f.state));
    return {
      key: `${f.round}:${f.gid}`,
      round: f.round,
      gid: f.gid,
      title,
      teeTime: f.teeTime,
      from,
      mine: f.mine,
      rows,
      route: flightRoute(tn.id, f.round, f.gid),
      enter: f.canEnter ? scoreRoute(tn.id, { round: f.round, gid: f.gid }) : null,
      spoken: [
        [title, f.mine && t('yours'), f.teeTime, from].filter(Boolean).join(', '),
        ...rows.map(row => [row.name, row.score && [row.score.text, row.score.unit].filter(Boolean).join(' '), row.thru].filter(Boolean).join(', ')),
      ].join('. '),
    };
  };

  return {
    shelves: shelves.map((shelf) => {
      let hidden = 0;
      let restRound: number | null = null;
      const rounds = shelf.rounds.map((r): FlightRound => {
        // V1's order has the member's own flight first in its round, so it is always among those shown.
        const shown = shelf.state === 'UPCOMING' ? r.flights.slice(0, SOON_SHOWN) : r.flights;
        hidden += r.flights.length - shown.length;
        if (restRound === null && shown.length < r.flights.length) restRound = r.round;
        return {
          key: `${shelf.state}:${r.round}`,
          round: r.round,
          label: roundLine(r.round),
          fold: r.folded && !alone ? flightsN(r.flights.length, t) : null,
          flights: shown.map(itemOf),
        };
      });
      // One round, standing open: the head says which, and the round has no line of its own.
      const side = rounds.length === 1 && !rounds[0].fold ? rounds[0].label : null;
      if (side !== null) rounds[0].label = null;
      return {
        state: shelf.state,
        mark: t(MARK_KEY[shelf.state]),
        count: flightsN(shelf.count, t),
        side,
        rounds,
        rest: hidden > 0 ? say(t(hidden === 1 ? 'tnFlightRestOne' : 'tnFlightsRest', { n: hidden }), t('spSchedule')) : null,
        restRound,
      };
    }),
  };
}

// ---- One flight's page ----

export type TotalRow = {
  key: string;
  name: string;
  /** The member's own line, or their team's. */
  you: boolean;
  /** A pair's better ball: worked out, nobody's own card. */
  quiet: boolean;
  /** Left the tournament. */
  out: boolean;
  /** The card behind the line (07), opened on the flight's round: a player's, a team's, and a pair's better ball. */
  card: CardRoute | null;
  total: Cell;
  /** «12», «F», «–»; «WD» for one who left. */
  thru: string;
  /** The strokes entered; null where the total is the strokes already. */
  gross: string | null;
  /** The line as a screen reader says it. */
  spoken: string;
};

export type FlightPage = {
  tournamentId: string;
  /** «2-р флайт» */
  title: string;
  /** The tournament's name. */
  name: string;
  state: FlightState;
  /** «Шууд», «Удахгүй», «Дууссан» */
  mark: string;
  mine: boolean;
  /** «R2 · 5-р сарын 15 · 09:10 · 1-р нүхнээс»; the round only where the tournament has more than one. */
  line: string;
  /** Score entry for the flight (10), for whoever may enter its strokes. */
  enter: ScoreRoute | null;
  /** The flight's card as a sheet to print, on V1's site, which anyone can open. null for a key that cannot stand in an address of V1's. */
  printPath: string | null;
  /** The totals' columns: who, the total («Нийт», «оноо»; «Gross» on a course with no pars), the holes, and the strokes beside them. */
  columns: { who: string; total: string; thru: string; gross: string | null };
  totals: TotalRow[];
  /** The two nines, hole by hole, as the Scorecard draws a card. */
  tables: CardTable[];
  /** The course's pars are known and a hole is in: the holes carry their marks, and the legend says what they mean. */
  legend: boolean;
};

const MARK: Record<string, Mark> = { eagle: 'eagle', birdie: 'birdie', par: 'par', bogey: 'bogey', double: 'other' };
const NINES = [
  { key: 'front', sum: 'OUT', title: 'holesFront9', from: 1 },
  { key: 'back', sum: 'IN', title: 'holesBack9', from: 10 },
] as const;

/**
 * A flight's own page: its card to read, the way V1 opens one from its tab
 * (src/strokeplay-flights.js: detailHTML). null for a flight the tab does
 * not show.
 *
 * What is this screen's own, where V1's card differs:
 *   - the totals stand over the holes, a line for each row — the total as the
 *     board writes it, the holes played, the strokes — and each line leads to
 *     that card's own page, a pair's better ball too (V1 has no card for a
 *     pair); V1 has the totals in a last column, behind the second nine;
 *   - the nines stand one under the other, as on the Scorecard, with no
 *     swiping between them;
 *   - the hole the flight is on is marked only while it is on the course;
 *   - one who left the tournament says so where their holes would be, and
 *     the flight does not wait for their card (the shared rules' own parting
 *     from V1).
 */
export function flightPage(tn: Tournament, { viewer, round, gid, t, lang = 'mn' }: Words & { viewer: PageViewer; round: number; gid: string }): FlightPage | null {
  const id = tournamentId(tn.id);
  const card = id ? tnFlight(tn, round, gid, viewer) as CoreCard | null : null;
  if (!id || !card) return null;
  const grid = card.grid;
  const roster = rosterOf(tn);
  const reading = readingOf(tn);
  const me = flightViewer(roster, viewer?.id) as string | null;
  // The member's own line: theirs, or the one ball their team plays. A pair's better ball is nobody's line.
  const yours = (row: GridRow) => !!me && row.kind !== 'pair' && (row.pid === me || teamMemberIds(roster[row.pid]).includes(me));
  const pointsOf = (row: GridRow) => row.holes.reduce((n, h) => n + (h.points ?? 0), 0);
  const columns = {
    who: t(grid.rows.length > 0 && grid.rows.every(row => row.kind === 'team') ? 'tnTeam' : 'tnPlayer'),
    total: reading === 'strokes' ? t('spGross') : t(reading === 'points' ? 'spPoints' : 'tnTotal'),
    thru: t('tnThru'),
    gross: reading === 'strokes' ? null : t('spGross'),
  };

  const totals = grid.rows.map((row): TotalRow => {
    const left = row.left;
    const you = yours(row);
    const name = String(row.name ?? '');
    const total = scoreOf(reading, { ...row.total, points: pointsOf(row) });
    const thru = left || row.thru || '–';
    const gross = columns.gross === null ? null : row.total.holesIn ? String(row.total.gross) : '–';
    return {
      key: `${row.kind}:${row.pid}`,
      name,
      you,
      quiet: row.kind === 'pair',
      out: left !== '',
      card: cardKind(tn, row.pid) ? cardRoute(id, row.pid, { round: card.round }) : null,
      total,
      thru,
      gross,
      spoken: [
        name, you && t('you'), `${columns.total} ${total.text}`, `${columns.thru} ${thru}`,
        gross !== null && columns.gross ? `${columns.gross} ${gross}` : null,
      ].filter(Boolean).join(', '),
    };
  });

  const tables = NINES.map((nine): CardTable => {
    const holes = Array.from({ length: 9 }, (_, i) => nine.from + i);
    const pars = grid.hasPars ? holes.map(n => Number(grid.pars?.[n]) || null) : null;
    return {
      key: nine.key,
      title: `${t(nine.title)} · ${nine.sum}`,
      sum: nine.sum,
      holes,
      pars,
      parTotal: pars && pars.every(p => p !== null) ? (pars as number[]).reduce((a, b) => a + b, 0) : null,
      si: null,
      // The hole the flight is on, while it is on the course.
      current: card.state === 'LIVE' && holes.includes(grid.hole) ? grid.hole : null,
      rows: grid.rows.map((row) => {
        const stretch = row[nine.key];
        return {
          id: `${row.kind}:${row.pid}`,
          name: String(row.name ?? ''),
          you: yours(row),
          quiet: row.kind === 'pair',
          cells: holes.map((n) => {
            const h = row.holes[n - 1];
            return { strokes: h?.strokes ?? null, mark: (h?.cls && MARK[h.cls]) || null };
          }),
          total: stretch.holesIn ? stretch.gross : null,
        };
      }),
    };
  });

  return {
    tournamentId: id,
    title: flightTitle(card.number, t),
    name: typeof tn.name === 'string' && tn.name.trim() ? tn.name.trim() : '—',
    state: card.state,
    mark: t(MARK_KEY[card.state]),
    mine: card.mine,
    line: say(
      tnRounds(tn) > 1 && `${t('tnRoundShort')}${card.round}`,
      dayRange(spRoundDate(tn, card.round) ?? undefined, undefined, lang),
      card.teeTime,
      flightFrom(card.startHole, t),
    ),
    enter: card.canEnter ? scoreRoute(id, { round: card.round, gid: card.gid }) : null,
    printPath: sheetPath(id, card.round, card.gid),
    columns,
    totals,
    tables,
    legend: grid.hasPars && grid.rows.some(row => row.total.holesIn > 0),
  };
}
