// What a tournament's score entry (10) shows, worked out from the data alone
// so it can be tested without a phone. Which flight or card is entered, who
// may mark which row, the hole the flight is on and the order it plays the
// holes in, what «+» and «−» write, each card's live place, a Four-Ball
// pair's better ball and two teams read as a match are the shared rules
// (@ubgolf/core/tournament-score), held to V1's two pages there
// (src/strokeplay-score.js). This file turns them into what the screen
// draws: the navy head, the band with the tee time and how long the flight
// has been out, a row a card, the pairs and the match under them, the strip
// of holes, the board along the bottom edge, and the two sheets — the whole
// board, and the round's summary once every card is in.
//
// It is worked out in two steps, because one thing on the screen is the
// screen's own to time: a place that moved says so for a few seconds. First
// the reading (scoreReading) — and from it the places (placeLines) the
// screen sets against those of the reading before; then the page
// (scorePage), handed the moves to show.
//
// What is this screen's own, where V1's pages differ, beside what the shared
// rules say of themselves:
//   - a row's own figure is the round so far, and the place's chip carries
//     the board's total: V1 writes one line, «+2 · 12/18», and the chip;
//   - a line with no place has «–» where the place would be and its status
//     («CUT», «WD») where the holes would be, as the tournament's own board
//     in the app writes it (06);
//   - the board along the bottom edge is the leaders of the board the flight
//     stands on; V1 has a button for the sheet, and no line.
import { COURSE_MAP_STAGE, courseMapVisibleTo, tnCourseMapUrl } from '@ubgolf/core/course-map';
import { scoreText, scoreTone, tnRounds } from '@ubgolf/core/tournament-list';
import { paceClock, tapStroke, tnScoreEntry } from '@ubgolf/core/tournament-score';
import { noStanding } from '@ubgolf/core/tournament-sheet';
import type { Tournament } from '../data/tournaments.ts';
import type { Key } from '../i18n/index.ts';
import { flightFrom, flightOver, flightRoute, flightTitle, type FlightOverRoute } from '../play/flights-model.ts';
import type { T } from '../play/list-model.ts';
import type { Mark } from '../play/scorecard-model.ts';
import { cardOver, cardRoute, divisionLong, type CardOverRoute, type Cell, type PageViewer } from '../play/tournament-model.ts';
import type { Tone } from '../play/tournaments-model.ts';
import type { HoleCell } from './score-model.ts';

// ---- What the shared rules hand over ----

type CorePlace = { rank: number; label: string; total: unknown };
type Named = { pid: string; name: unknown };
type Stretch = { gross: number; holesIn: number; toPar: number | null };
type CoreRow = {
  pid: string; name: unknown; kind: 'player' | 'team'; left: string; members: Named[]; pair: Named | null;
  mine: boolean; editable: boolean; strokes: number | null; cls: string | null; canMinus: boolean; canPlus: boolean;
  total: Stretch; thru: string; roundPoints: number | null; place: CorePlace | null;
};
type CorePair = { pid: string; name: unknown; holesIn: number; gross: { gross: number; toPar: number | null }; net: { gross: number; toPar: number | null }; place: CorePlace | null };
type Side = 'a' | 'b';
type CoreMatch = {
  a: Named; b: Named;
  settled: { leader: Side | null; winner: Side | null; finished: boolean; thru: number; dormie: boolean };
  status: string;
  allowance: { net: boolean; a: number; b: number };
};
type CoreLine = { pid: string; name: unknown; rank: number; posLabel: string; total: unknown; thru: string; status: string; division: string | null; mine: boolean };
type CoreBoard = { division: string | null; rows: CoreLine[] };

/** A flight's strokes, or one card's, as the shared rules read them: what the page is made from. */
export type Reading = {
  kind: 'flight' | 'card'; round: number; gid: string | null;
  flight: { number: unknown; teeTime: string; startHole: unknown; state: string; mine: boolean } | null;
  order: number[]; follow: number; hole: number; at: number; prev: number | null; next: number | null;
  par: number | null; si: number | null; points: boolean; hasPars: boolean;
  rows: CoreRow[]; pairs: CorePair[]; match: CoreMatch | null; full: boolean[]; complete: boolean; canEnter: boolean;
  standings: { points: boolean; boards: CoreBoard[] };
  teeOff: number | null;
};

/** What the address asked for (tournament-model.ts: scoreAsk). */
export type Asked = { round: number; gid: string | null; pid: string | null };

const HOLES = 18;
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const say = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(' · ');
const MARK: Record<string, Mark> = { eagle: 'eagle', birdie: 'birdie', par: 'par', bogey: 'bogey', double: 'other' };

/**
 * The reading: null where there is nothing to enter — no such flight, a key
 * that is nobody's card, a round the tournament does not have. `hole`: the
 * hole the member stepped to; left out, the one the flight is on.
 */
export function scoreReading(tn: Tournament, { viewer, asked, hole = null }: { viewer: PageViewer; asked: Asked; hole?: number | null }): Reading | null {
  return tnScoreEntry(tn, { round: asked.round, gid: asked.gid, pid: asked.pid, hole, viewer }) as Reading | null;
}

/** The places of a reading, a card's and a pair's alike: what the screen sets against the reading before to see who moved (@ubgolf/core/tournament-score: placeMoves). */
export const placeLines = (reading: Reading): { pid: string; place: { rank: number } | null }[] =>
  [...reading.rows, ...reading.pairs].map(l => ({ pid: l.pid, place: l.place }));

/**
 * What a tap on a card's stepper writes: the hole's new strokes — null
 * empties it — and what it held before. null where the tap changes nothing,
 * and where the card is not the member's to mark. Worked out from the
 * tournament as the database last gave it, not from what is drawn.
 */
export function tapOf(tn: Tournament, viewer: PageViewer, tap: { pid: string; round: number; hole: number; dir: 1 | -1 }): { strokes: number | null; prev: number | null } | null {
  return tapStroke(tn, viewer, tap) as { strokes: number | null; prev: number | null } | null;
}

// ---- The page ----

/** A live place: «T5», the total the board has for it, and — for a few seconds — how far it moved. */
export type Place = {
  label: string;
  total: Cell;
  /** At the head of the board, alone or level with others. */
  first: boolean;
  move: { up: boolean; n: number } | null;
  /** «Байр T5, Нийт −1»; with a move, «2 байр ахисан». */
  spoken: string;
};

export type ScoreRow = {
  pid: string;
  name: string;
  /** The member's own card, or their team's ball. */
  you: boolean;
  /** Under a team's name: who is in it. */
  sub: string | null;
  /** «WD»: left the tournament. */
  out: string | null;
  place: Place | null;
  /** «12/18», «F»; null before the first hole. */
  thru: string | null;
  editable: boolean;
  strokes: number | null;
  mark: Mark | null;
  canMinus: boolean;
  canPlus: boolean;
  /** The round so far, at the row's end: «R2 −2», «НИЙТ +1», «ОНОО 31», «GROSS 47». */
  figure: { label: string; text: string; under: boolean };
  /** The name's side of the row as a screen reader says it: who, the place and how far round. The steppers and the figure say themselves. */
  spoken: string;
};

/** A Four-Ball pair's better ball so far. */
export type PairLine = { key: string; name: string; /** «−1 · Net −3 · 12/18»; «–» before the first hole. */ text: string; place: Place | null };

export type BoardLine = {
  key: string;
  /** «1», «T3»; «–» for a line with no place. */
  pos: string;
  first: boolean;
  name: string;
  /** One of this flight's own. */
  here: boolean;
  /** No longer in it — cut, withdrawn, disqualified: drawn quiet. */
  out: boolean;
  total: Cell;
  /** «12», «F», «–»; «CUT», «WD». */
  thru: string;
  spoken: string;
};
export type BoardTable = {
  key: string;
  /** «Эрэгтэй · 12», in a tournament run in divisions: the whole division, whatever is shown of it. */
  heading: string | null;
  /** The lines shown: the first `boardLines` of the table. */
  rows: BoardLine[];
  /** How many more the table has, behind «Цааш үзэх». */
  rest: number;
};

export type SummaryRow = { key: string; name: string; /** «WD»: left the tournament; the score is of the holes played. */ out: string | null; /** «72», «36». */ score: string; /** «оноо», where the score is points. */ unit: string | null; toPar: Cell | null; place: Place | null };

export type ScorePage = {
  /** The tournament's name; cut short where it is long. */
  name: string;
  /** «R2 · 5-р флайт», always said whole; null where there is nothing to add. */
  where: string | null;
  /** «13 / 18»: how far round the flight's own order of holes. */
  count: string;
  /** «13-р нүх» */
  title: string;
  /** «Пар 3 · SI 12»; null for a course whose card the app does not hold. */
  facts: string | null;
  hole: number;
  /** The hole on the course's map, flat and as terrain (as a game's score entry has it, 09); null for a course with no map. */
  map: HoleMap | null;
  prev: number | null;
  next: number | null;
  /** «Tee time 08:10 · 10-р нүхнээс», and «2:50» — how long the flight has been out; null where the draw says neither. */
  band: { line: string; pace: string | null; spoken: string } | null;
  rows: ScoreRow[];
  /** Some row is the member's to mark. */
  canEnter: boolean;
  pairs: PairLine[];
  /** «Ганболд / Тэмүүлэн 2 UP» over «THRU 12 · Gross». */
  match: { status: string; sub: string } | null;
  /** The holes in the order they are played: `n` and `label` are the hole's own number. */
  strip: HoleCell[];
  /** Every card still being played has every hole. */
  complete: boolean;
  /** «Маркер: флайтын гишүүд» */
  marker: string | null;
  /** The leaders of the board the flight stands on: «1 Ганзориг −6 · 2 Энхбат −4 · T3 Номин −2»; null before anybody has a score. */
  leaders: string | null;
  /** The card to read, over the tabs: the flight's, or the one card's. */
  card: FlightOverRoute | CardOverRoute | null;
  board: { hint: string; columns: { pos: string; who: string; total: string; thru: string }; tables: BoardTable[] };
  /** Once the round is in: each card's score and its place. */
  summary: { hint: string; rows: SummaryRow[] } | null;
};

/** The hole on the course's map: the address of it flat, and as terrain; null terrain for a course whose map is 2D only. */
export type HoleMap = { flat: string; terrain: string | null };

/**
 * The hole on the map of the tournament's course, for whoever is shown the
 * map's buttons (@ubgolf/core/course-map: every member who is scoring); null
 * for a course with no map, and for a hole the map cannot name. What the map
 * shows during a round is held to the Rules by the admin's own switches
 * (docs/course-map.md), as in a game.
 */
export function holeMap(tn: Tournament, viewer: PageViewer, hole: number | null): HoleMap | null {
  if (hole === null || !courseMapVisibleTo(COURSE_MAP_STAGE, viewer)) return null;
  const flat = tnCourseMapUrl(tn, hole, '2d') as string | null;
  const terrain = tnCourseMapUrl(tn, hole, '3d') as string | null;
  return flat ? { flat, terrain } : null;
}

/** How many of the leaders the line along the bottom edge names. */
export const LEADERS = 3;

/**
 * How many lines of each of the board's tables are drawn at once. A field
 * the club's course holds stands whole — as V1's sheet shows it — and a
 * longer one has «Цааш үзэх», which brings as many again.
 */
export const BOARD_LINES = 100;

const NO_MOVES: ReadonlyMap<string, number> = new Map();

type PageAsk = { now?: number; moves?: ReadonlyMap<string, number>; boardLines?: number; t: T; viewer?: PageViewer };

/**
 * The page. `moves`: by how many places a card — or a pair — moved since the
 * reading before, above zero up the board; the screen shows them for a few
 * seconds and then hands over none. `boardLines`: how many lines of each
 * table of the whole board are shown.
 */
export function scorePage(tn: Tournament, reading: Reading, { now = Date.now(), moves = NO_MOVES, boardLines = BOARD_LINES, t, viewer = null }: PageAsk): ScorePage {
  const points = reading.standings.points;
  const several = (tnRounds(tn) as number) > 1;
  const roundName = `${t('tnRoundShort')}${reading.round}`;
  const cell = (v: unknown): Cell => ({ text: scoreText(v, points), tone: scoreTone(v, points) as Tone });
  const totalWord = t(points ? 'spPoints' : 'tnTotal');

  const placeOf = (pid: string, p: CorePlace | null): Place | null => {
    if (!p) return null;
    const by = moves.get(pid) || 0;
    const total = cell(p.total);
    return {
      label: p.label,
      total,
      first: p.rank === 1,
      move: by ? { up: by > 0, n: Math.abs(by) } : null,
      spoken: [`${t('tnPos')} ${p.label}`, `${totalWord} ${total.text}`, by ? t(by > 0 ? 'tnMovedUp' : 'tnMovedDown', { n: Math.abs(by) }) : null].filter(Boolean).join(', '),
    };
  };

  // What a row's own figure is: the round against par; in points, where the tournament is played for them; and in
  // strokes on a course the app holds no par for each hole of. Points and strokes say which they are — a bare «36»
  // could be either — and a figure against par is told by its sign, so it has the room to say which round it is.
  const scoredIn = !reading.hasPars ? 'strokes' : reading.points ? 'points' : 'par';
  const figureLabel = scoredIn === 'points' ? t('spPoints') : scoredIn === 'strokes' ? t('spGross') : several ? roundName : t('tnTotal');
  const figureOf = (r: CoreRow): ScoreRow['figure'] => {
    if (!r.total.holesIn) return { label: figureLabel, text: '–', under: false };
    if (scoredIn === 'points') return { label: figureLabel, text: String(r.roundPoints ?? 0), under: false };
    if (scoredIn === 'strokes' || r.total.toPar === null) return { label: figureLabel, text: String(r.total.gross), under: false };
    return { label: figureLabel, text: scoreText(r.total.toPar, false), under: r.total.toPar < 0 };
  };
  const thruOf = (holesIn: number) => (holesIn >= HOLES ? 'F' : holesIn > 0 ? `${holesIn}/${HOLES}` : null);

  const rows: ScoreRow[] = reading.rows.map((r) => {
    const name = text(r.name) || r.pid;
    const place = placeOf(r.pid, r.place);
    const sub = r.members.length ? r.members.map(m => text(m.name) || m.pid).join(' · ') : null;
    const thru = thruOf(r.total.holesIn);
    const figure = figureOf(r);
    return {
      pid: r.pid,
      name,
      you: r.mine,
      sub,
      out: r.left || null,
      place,
      thru,
      editable: r.editable,
      strokes: r.strokes,
      mark: r.cls ? MARK[r.cls] ?? null : null,
      canMinus: r.canMinus,
      canPlus: r.canPlus,
      figure,
      spoken: [name, r.mine && t('you'), sub, r.left, place?.spoken, thru && `${t('tnThru')} ${thru}`].filter(Boolean).join(', '),
    };
  });

  const pairs: PairLine[] = reading.pairs.map((p) => {
    const one = (s: { gross: number; toPar: number | null }) => (s.toPar !== null ? scoreText(s.toPar, false) : String(s.gross));
    return {
      key: p.pid,
      name: text(p.name) || p.pid,
      text: p.holesIn ? say(one(p.gross), `${t('spNet')} ${one(p.net)}`, `${p.holesIn}/${HOLES}`) : '–',
      place: placeOf(p.pid, p.place),
    };
  });

  const f = reading.flight;
  const tee = f ? say(f.teeTime && `${t('mpTee')} ${f.teeTime}`, flightFrom(f.startHole, t)) : '';
  const pace = f ? paceClock(tn, reading.round, f.teeTime, now) as string | null : null;
  const flightName = f ? flightTitle(f.number, t) : null;
  const tnName = text(tn.name);
  const hint = say(tnName, several && roundName);

  // The board the flight stands on: in a tournament run in divisions, the first that holds one of its own.
  const boards = reading.standings.boards;
  const home = boards.find(b => b.rows.some(l => l.mine)) || boards[0] || null;
  const leading = home ? home.rows.filter(l => l.rank !== Infinity).slice(0, LEADERS) : [];

  const flightPage = reading.gid !== null ? flightRoute(tn.id, reading.round, reading.gid) : null;
  const cardPage = reading.kind === 'card' && rows[0] ? cardRoute(tn.id, rows[0].pid, { round: reading.round }) : null;

  return {
    name: tnName,
    where: say(several && roundName, flightName) || null,
    count: `${reading.at} / ${HOLES}`,
    title: t('holeN', { n: reading.hole }),
    facts: reading.par ? say(`${t('par')} ${reading.par}`, reading.si ? `SI ${reading.si}` : null) : null,
    hole: reading.hole,
    map: holeMap(tn, viewer, reading.hole),
    prev: reading.prev,
    next: reading.next,
    band: tee ? { line: tee, pace, spoken: say(tee, pace) } : null,
    rows,
    canEnter: reading.canEnter,
    pairs,
    match: reading.match ? matchOf(reading.match, t) : null,
    strip: reading.order.map(n => ({ n, label: n, done: reading.full[n - 1] === true, on: n === reading.hole })),
    complete: reading.complete,
    marker: reading.kind === 'flight' ? t('tsMarkerFlight') : reading.rows[0]?.kind === 'player' ? t('tsMarkerSelf') : null,
    leaders: leading.length ? leading.map(l => `${l.posLabel} ${text(l.name) || l.pid} ${scoreText(l.total, points)}`).join(' · ') : null,
    card: flightPage ? flightOver(flightPage) : cardPage ? cardOver(cardPage) : null,
    board: {
      hint,
      columns: { pos: t('tnPos'), who: t('tnPlayer'), total: totalWord, thru: t('tnThru') },
      tables: boards.map((b, i) => {
        const shown = b.rows.slice(0, boardLines);
        return {
          key: String(b.division ?? `board${i}`),
          heading: b.division && boards.length > 1 ? `${divisionLong(b.division, t)} · ${b.rows.length}` : null,
          rows: shown.map((l, k) => boardLine(l, `${b.division ?? ''}:${l.pid || k}`, cell, t)),
          rest: b.rows.length - shown.length,
        };
      }),
    },
    summary: reading.complete ? {
      hint,
      rows: reading.rows.map((r, i) => {
        const inPoints = points && r.roundPoints !== null;
        return {
          key: r.pid,
          name: rows[i].name,
          out: rows[i].out,
          score: String(inPoints ? r.roundPoints : r.total.gross),
          unit: inPoints ? t('spPoints') : null,
          toPar: inPoints || r.total.toPar === null ? null : { text: scoreText(r.total.toPar, false), tone: scoreTone(r.total.toPar, false) as Tone },
          place: rows[i].place,
        };
      }),
    } : null,
  };
}

function boardLine(l: CoreLine, key: string, cell: (v: unknown) => Cell, t: T): BoardLine {
  // Out of it — cut, withdrawn, disqualified. Such a line carries what it is in its place's stead: «CUT», «WD».
  const out = noStanding(l.status) as boolean;
  const name = text(l.name) || l.pid;
  const pos = out || l.rank === Infinity ? '–' : l.posLabel;
  const total = cell(l.total);
  const thru = out ? l.posLabel : l.thru || '–';
  return {
    key,
    pos,
    first: l.rank === 1,
    name,
    here: l.mine,
    out,
    total,
    thru,
    // An out line's last cell is its status, not a count of holes.
    spoken: [pos !== '–' && `${t('tnPos')} ${pos}`, name, l.mine && t('spThisFlight'), total.text !== '–' && total.text, out ? thru : thru !== '–' && `${t('tnThru')} ${thru}`].filter(Boolean).join(', '),
  };
}

/**
 * Two teams in a flight read as a match (V1: matchLineHTML). Over: who leads
 * and by how much — «AS» all square, «Тэнцсэн» for one that ended level.
 * Under: how far it has got, and what it is played off; before the first
 * hole, the second alone (V1: «THRU 0»).
 */
function matchOf(m: CoreMatch, t: T): { status: string; sub: string } {
  const s = m.settled;
  const nameOf = (side: Side) => text(m[side].name) || m[side].pid;
  // Whose it is: the winner's once it is over, till then whoever is ahead.
  const ahead = s.finished ? s.winner : s.leader;
  const status = ahead ? `${nameOf(ahead)} ${m.status}` : s.finished ? t('mpHalved') : 'AS';
  const far = s.finished ? t('mpFinal') : s.thru > 0 ? say(t('tnThruN', { n: s.thru }), s.dormie && t('mpDormie')) : null;
  const given = m.allowance.a || m.allowance.b;
  const off = !m.allowance.net ? t('spGross')
    : given ? `${nameOf(m.allowance.a ? 'a' : 'b')} ${t('mpStrokesN', { n: given })}`
      : t('spNet');
  return { status, sub: say(far, off) };
}

/** The words of a note over the bottom buttons about the phone's place in the club's list of devices; null where there is nothing to say. */
export type DeviceNote = { text: Key; action: Key | null; busy: boolean };

/**
 * What score entry says of the phone's listing, and whether the steppers
 * work meanwhile: they do once the database is known to have the phone
 * listed, and not before — a stroke from a phone that is not is refused.
 *   null      being asked — said only once `said` (an asking that takes a
 *             moment is not worth a line that comes and goes);
 *   'ok'      listed;
 *   'refused' the database would not list it;
 *   'unknown' it could not be asked, and the phone keeps no earlier answer.
 */
export function deviceNote(state: 'ok' | 'refused' | 'unknown' | null, said = true): { open: boolean; note: DeviceNote | null } {
  if (state === 'ok') return { open: true, note: null };
  if (state === 'refused') return { open: false, note: { text: 'tnAccessDenied', action: 'tnAccessRetry', busy: false } };
  if (state === 'unknown') return { open: false, note: { text: 'tsDeviceUnknown', action: 'tryAgain', busy: false } };
  return { open: false, note: said ? { text: 'tsDeviceChecking', action: null, busy: true } : null };
}
