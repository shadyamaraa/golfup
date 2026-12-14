// What a card in a tournament (07 · Тоглогчийн карт) shows, worked out from
// the data alone so it can be tested without a phone. Whose card a key of
// the roster opens, the round it opens on, the line the board gives it, the
// round hole by hole, the flight it stands in, who may go on to enter its
// strokes and what its «Статистик» tab counts are the shared rules'
// (@ubgolf/core/tournament-card), which are held to V1's own card
// (src/strokeplay-card.js). This file turns them into what the screen draws:
// the navy head, the strip of the place and the totals, the two nines with
// the score running under them, the sums, the rows that lead on, the
// statistics, and the words a card is shared by.
//
// The design draws a player's card (07). The shared rules give a card to a
// team that plays one ball as well, and to a Four-Ball pair — its better
// ball — and those are drawn the same way, with their members under the
// holes.
import { tnCard, tnCardStats } from '@ubgolf/core/tournament-card';
import { flightViewer } from '@ubgolf/core/tournament-flights';
import { scoreText, scoreTone } from '@ubgolf/core/tournament-list';
import { canNet, tnHashtags } from '@ubgolf/core/tournament-page';
import { noStanding } from '@ubgolf/core/tournament-sheet';
import type { Tournament } from '../data/tournaments.ts';
import { flightFrom, flightRoute, flightTitle, type FlightRoute } from './flights-model.ts';
import type { T } from './list-model.ts';
import { initials } from './names.ts';
import type { Cell as HoleCell, Mark } from './scorecard-model.ts';
import { cardPath, cardRoute, scoreRoute, sheetPath, type CardRoute, type Cell, type PageViewer, type ScoreRoute } from './tournament-model.ts';
import { tournamentId, tournamentPath, type Tone } from './tournaments-model.ts';

type Words = { t: T };

// What the shared rules hand over.
type Kind = 'player' | 'team' | 'pair';
type Shape = 'eagle' | 'birdie' | 'par' | 'bogey' | 'double';
type Stretch = { gross: number; holesIn: number; toPar: number | null; par?: number | null };
type CoreHole = {
  hole: number; par: number | null; si: number | null; strokes: number | null; cls: Shape | null;
  running: number | null; points: number | null;
};
type CoreEntry = { rank: number; posLabel: string; total: number | null; gross: number | null; status: string };
type CoreCard = {
  pid: string; kind: Kind; rounds: number; live: number; round: number; points: boolean; division: string | null;
  entry: CoreEntry | null;
  card: { name: unknown; hcp: number | null; hasPars: boolean; holes: CoreHole[]; front: Stretch; back: Stretch; total: Stretch; thru: string };
  flight: { gid: string; number: unknown; teeTime: string; startHole: unknown } | null;
  may: boolean;
  members: { pid: string; name: unknown; hcp: number | null; total: Stretch | null; thru: string | null }[];
  team: { pid: string; name: unknown; entry: CoreEntry | null } | null;
};
type CoreAt = { round: number; hole: number; par: number; strokes: number; diff: number; cls: Shape };
type CoreStats = {
  hcp: number | null; hasPars: boolean; scope: number | 'all';
  rounds: { round: number; gross: number | null; holesIn: number; toPar: number | null; thru: string }[];
  roundsComplete: number; holesPlayed: number; gross: number | null; net: number | null;
  scoringAvg: number | null; holeAvg: number | null; fieldAvg: number | null;
  front: Stretch; back: Stretch;
  dist: Record<Shape, number> | null;
  byPar: Record<3 | 4 | 5, { count: number; avg: number | null; toPar: number | null }> | null;
  best: CoreAt | null; worst: CoreAt | null;
};

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const say = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(' · ');
const cell = (v: unknown, points = false): Cell => ({ text: scoreText(v, points), tone: scoreTone(v, points) as Tone });
const NOTHING: Cell = { text: '–', tone: 'none' };
const roundName = (n: number, t: T) => `${t('tnRoundShort')}${n}`;
const HOLES = 18;
// The letters for the square beside the name: each word's first letter or figure, a word ending at a space or a full
// stop as the shared helper takes one («Б.Тэмүүлэн»). A team is named by its members with a sign between them —
// «Ганболд / Тэмүүлэн» — and a sign is nobody's initial, nor is one a word begins with: «ГТ».
const initialsOf = (name: string) => initials(null, name.split(/[\s.]+/).map(word => word.replace(/^[^\p{L}\p{N}]+/u, '')).join(' '));

// A round as its own card reads it: against par; in strokes on a course the
// app holds no par for each hole of; a dash with no hole in.
const roundCell = (s: Stretch): Cell => (
  s.toPar !== null ? cell(s.toPar) : s.holesIn ? { text: String(s.gross), tone: 'over' } : NOTHING
);

// ---- The card ----

/** What the member chose on a card: a round — or, on the «Статистик» tab, every round together. null: the round the card is on by itself. */
export type RoundChoice = number | 'all' | null;

/** A figure of the strip under the head: «БАЙР T5», «НИЙТ −1», «R2 −2», «НҮХ 12». */
export type StripCell = { key: 'pos' | 'total' | 'round' | 'thru'; label: string; value: string; tone: Tone };

/** One nine of the card, as the design draws it: the holes, their pars and stroke indexes, the strokes, the score running under them. */
export type CardNine = {
  key: 'front' | 'back';
  sum: 'OUT' | 'IN';
  holes: number[];
  /** null on a course the app holds no par for each hole of: the card is its strokes alone. */
  pars: (number | null)[] | null;
  parTotal: number | null;
  si: (number | null)[] | null;
  cells: HoleCell[];
  /** The nine's strokes; null with no hole in. */
  total: number | null;
  /** The round's score against par as it stood after each hole played — «E», «−1» — running on from the first nine into the second. null where the pars are not known. */
  running: (Cell | null)[] | null;
  /** How it stood after the nine's last hole, once that is played. */
  runningEnd: Cell | null;
  /** Stableford points hole by hole, where the tournament is played for them and the pars are known. */
  points: (number | null)[] | null;
  /** The nine's points; null with no hole in. */
  pointsTotal: number | null;
};

/** «OUT 35 −1», «IN 12 −1», «НИЙТ 47 −2»: the strokes entered, and where the pars are known how they stand against par. */
export type SumCell = { key: 'front' | 'back' | 'total'; label: string; strokes: string; toPar: Cell | null };

/** One of a team's or a pair's members. */
export type MemberRow = {
  key: string;
  name: string;
  /** The member reading the card. */
  you: boolean;
  /** «HCP 12» */
  hcp: string | null;
  /** A pair's member, who plays their own ball: how their own round stands, and how far it has got («F», «12 нүх»). */
  score: Cell | null;
  thru: string | null;
  /** Their own card. null where they have none: the one ball a team plays is the team's. */
  route: CardRoute | null;
  spoken: string;
};

export type PlayerCard = {
  tournamentId: string;
  kind: Kind;
  /** The member's own card, or their team's. */
  mine: boolean;
  /** «Тоглогчийн карт · Хаврын цом 2027» */
  bar: string;
  /** «БТ» */
  initials: string;
  name: string;
  /** «HCP 14 · Эрэгтэй · 4-р флайт» */
  line: string;
  /** «Эхлэх цаг 08:40 · 1-р нүхнээс»: when the card's flight tees off that round, and from where. */
  start: string;
  strip: StripCell[];
  /** The strip as a screen reader says it: «Байр T5, Нийт −1, R2 −2, Нүх 12». */
  spoken: string;
  /** The card has a «Статистик» tab. A pair's has none: its members' cards do. */
  stats: boolean;
  /** The round shown. */
  round: number;
  /** The rounds to choose between — where the tournament has more than one. */
  rounds: { n: number; label: string; on: boolean }[];
  /** «Миний үр дүн» on the member's own card, «Хуваалцах» on anybody else's. */
  shareLabel: string;
  /** Stableford on a course with no par for each hole: no points can be counted. */
  warn: string | null;
  /** Score entry for the card's round (10) — its flight's, or the card on its own in a round not drawn for it — for whoever may mark it. */
  enter: ScoreRoute | null;
  /** Over a pair's holes: what the card is. */
  note: string | null;
  nines: CardNine[];
  sums: SumCell[];
  /** The pars are known and a hole is in: the holes carry their marks, and the legend says what they mean. */
  legend: boolean;
  members: MemberRow[];
  /** A Four-Ball player's pair: its name, what the row leads to and how the pair stands on the board — «Багийн карт · Байр T3 · Нийт −5» — and its card. */
  team: { name: string; sub: string; route: CardRoute | null } | null;
  /** The flight the card stands in that round, and its page. */
  flight: { title: string; sub: string; route: FlightRoute | null } | null;
  /** The flight's card as a sheet to print, on V1's site. */
  printPath: string | null;
  /** The flight the card stands in that round, as the app prints it (src/play/card-print: flightSheet). */
  sheet: { round: number; gid: string } | null;
};

type CardAsk = Words & {
  viewer: PageViewer;
  pid: string;
  choice?: RoundChoice;
  /** Read net: it counts only where the board can be (canNet). */
  net?: boolean;
};

const MARK: Record<Shape, Mark> = { eagle: 'eagle', birdie: 'birdie', par: 'par', bogey: 'bogey', double: 'other' };
const NINES = [{ key: 'front', sum: 'OUT', from: 1 }, { key: 'back', sum: 'IN', from: 10 }] as const;

// A line the board has ranked holds a place: «T5», «12». To one it has not, the board hands its status in the place's stead
// where the line is out — «WD», «CUT» — and a dash where it has nothing in.
const placed = (e: CoreEntry) => Number.isFinite(e.rank);
// The place in a row's words: «Байр T3»; the status alone for a line that is out; nothing for one with nothing in.
const placeWords = (e: CoreEntry, t: T) => (placed(e) ? `${t('tnPos')} ${e.posLabel}` : noStanding(e.status) ? e.posLabel.trim() : '');

// How a line of the board stands, in a row's words: «Байр T3 · Нийт −5», «Байр 2 · 38 оноо»; «WD · Нийт −1» for one that is out.
function standing(e: CoreEntry, points: boolean, net: boolean, t: T): string {
  const total = e.total === null ? '' : points ? t('tnPointsN', { n: e.total }) : `${t(net ? 'spNet' : 'tnTotal')} ${scoreText(e.total)}`;
  return say(placeWords(e, t), total);
}

/**
 * A card to read. null where the key opens none: nobody the roster holds, a
 * tournament that is not stroke play, a member of a team that plays one ball.
 *
 * What is this screen's own, where V1's card differs:
 *   - the place, the total, the round and the holes played stand in a strip
 *     of their own, as the design draws them; a total read net says so
 *     («NET»), where V1's caption stays «Нийт»;
 *   - where the tournament is one round read gross, the round has no cell of
 *     its own: it would say the total again;
 *   - on a course with no par for each hole the round's cell is its strokes,
 *     where V1 writes a dash;
 *   - the stroke indexes stand under the pars, as the design draws them;
 *   - a nine's sums say how it stands against par only once it has a hole,
 *     and a nine with no hole has no points to sum (V1: a dash, and «0»);
 *   - the flight is a row that leads to the flight's own page, which is
 *     where its strokes are entered together; «Оноо оруулах» here is the
 *     card's own;
 *   - a team's members and a pair's are named under the holes, a pair's each
 *     with their own round and the way to their card, and a pair's player
 *     has a row that leads to the pair's (V1 has no card for a pair).
 */
export function playerCard(tn: Tournament, { viewer, pid, choice = null, net = false, t }: CardAsk): PlayerCard | null {
  const id = tournamentId(tn.id);
  const netRead = !!net && (canNet(tn) as boolean);
  const core = id ? tnCard(tn, pid, { round: typeof choice === 'number' ? choice : null, net: netRead, viewer }) as CoreCard | null : null;
  if (!id || !core) return null;
  const c = core.card;
  const e = core.entry;
  const points = core.points;
  const name = String(c.name ?? '');
  const me = flightViewer(tn.sp?.players, viewer?.id) as string | null;
  const mine = !!me && (me === core.pid || core.members.some(m => m.pid === me));
  const onward = { round: core.round, net: netRead };

  // The strip: the board's line of the card, then the round shown.
  const strip: StripCell[] = [];
  if (e) {
    // A line that is out says what it is in its place's stead — «WD», «CUT» — and as quietly as the dash of one with no place yet.
    strip.push({ key: 'pos', label: t('tnPos'), value: e.posLabel.trim(), tone: placed(e) ? 'over' : 'none' });
    const total = cell(e.total, points);
    strip.push({ key: 'total', label: t(points ? 'spPoints' : netRead ? 'spNet' : 'tnTotal'), value: total.text, tone: total.tone });
  }
  // One round, read gross against par: the round is the total.
  const said = !!e && core.rounds === 1 && !points && !netRead && c.hasPars;
  if (!said) {
    const round = roundCell(c.total);
    strip.push({ key: 'round', label: roundName(core.round, t), value: round.text, tone: round.tone });
  }
  strip.push({ key: 'thru', label: t('tnThru'), value: c.thru || '–', tone: c.thru ? 'over' : 'none' });

  const hasSi = c.holes.some(h => h.si !== null);
  const nines = NINES.map((nine): CardNine => {
    const holes = c.holes.slice(nine.from - 1, nine.from + 8);
    const seg = c[nine.key];
    const last = holes[holes.length - 1]?.running ?? null;
    const inPoints = points && c.hasPars;
    return {
      key: nine.key,
      sum: nine.sum,
      holes: holes.map(h => h.hole),
      pars: c.hasPars ? holes.map(h => h.par) : null,
      parTotal: seg.par ?? null,
      si: hasSi ? holes.map(h => h.si) : null,
      cells: holes.map(h => ({ strokes: h.strokes, mark: (h.cls && MARK[h.cls]) || null })),
      total: seg.holesIn ? seg.gross : null,
      running: c.hasPars ? holes.map(h => (h.running === null ? null : cell(h.running))) : null,
      runningEnd: last !== null ? cell(last) : null,
      points: inPoints ? holes.map(h => h.points) : null,
      pointsTotal: inPoints && seg.holesIn ? holes.reduce((n, h) => n + (h.points ?? 0), 0) : null,
    };
  });
  const sumOf = (key: SumCell['key'], label: string, seg: Stretch): SumCell => ({
    key, label, strokes: seg.holesIn ? String(seg.gross) : '–', toPar: seg.toPar !== null ? cell(seg.toPar) : null,
  });

  const members = core.members.map((m): MemberRow => {
    const memberName = String(m.name ?? '');
    const hcp = m.hcp !== null ? t('hcpN', { n: m.hcp }) : null;
    const score = m.total ? roundCell(m.total) : null;
    const thru = !m.thru ? null : m.thru === 'F' ? 'F' : t('thruN', { n: m.thru });
    return {
      key: m.pid,
      name: memberName,
      you: !!me && m.pid === me,
      hcp,
      score,
      thru,
      // A pair's two have cards of their own; the members of a team that plays one ball have none.
      route: core.kind === 'pair' ? cardRoute(id, m.pid, onward) : null,
      spoken: [memberName, hcp, score && score.text, thru].filter(Boolean).join(', '),
    };
  });

  // The flight is one the round's draw has (tnCard), and so has a page of its own (tnFlight).
  const flight = core.flight;

  return {
    tournamentId: id,
    kind: core.kind,
    mine,
    bar: say(t(core.kind === 'player' ? 'spPlayerCard' : 'tnTeamCard'), text(tn.name)),
    initials: initialsOf(name),
    name,
    line: say(
      c.hcp !== null && t('hcpN', { n: c.hcp }),
      core.division === 'female' ? t('genderFemale') : core.division === 'male' ? t('genderMale') : '',
      flight && flightTitle(flight.number, t),
    ),
    start: flight ? say(flight.teeTime && t('tnTeeAt', { time: flight.teeTime }), flightFrom(flight.startHole, t)) : '',
    strip,
    spoken: strip.map(x => `${x.label} ${x.value}`).join(', '),
    stats: core.kind !== 'pair',
    round: core.round,
    rounds: core.rounds > 1 ? Array.from({ length: core.rounds }, (_, i) => ({ n: i + 1, label: roundName(i + 1, t), on: i + 1 === core.round })) : [],
    shareLabel: t(mine ? 'shMyResult' : 'share'),
    warn: points && !c.hasPars ? t('tnNoParsStableford') : null,
    enter: core.may ? scoreRoute(id, { round: core.round, pid: core.pid }) : null,
    note: core.kind === 'pair' ? t('tnBetterBall') : null,
    nines,
    sums: [sumOf('front', 'OUT', c.front), sumOf('back', 'IN', c.back), sumOf('total', t('tnTotal'), c.total)],
    legend: c.hasPars && c.total.holesIn > 0,
    members,
    team: core.team ? {
      name: String(core.team.name ?? ''),
      sub: say(t('tnTeamCard'), core.team.entry && standing(core.team.entry, points, netRead, t)),
      route: cardRoute(id, core.team.pid, onward),
    } : null,
    flight: flight ? {
      title: flightTitle(flight.number, t),
      sub: say(core.rounds > 1 && roundName(core.round, t), flight.teeTime, flightFrom(flight.startHole, t)),
      route: flightRoute(id, core.round, flight.gid),
    } : null,
    printPath: flight ? sheetPath(id, core.round, flight.gid) : null,
    sheet: flight ? { round: core.round, gid: flight.gid } : null,
  };
}

// ---- The statistics ----

/** A round of the list the statistics open with: «R1 · 71 · −1 · F». Choosing one shows that round's card. */
export type StatsRound = { key: string; round: number; label: string; strokes: string; toPar: Cell; thru: string; spoken: string };
/** How many holes read as one thing: «Birdie 5», with a bar as long as its share of the longest. */
export type StatsBar = { key: Shape; label: string; count: number; share: number; tone: Tone };
/** The par threes, fours and fives apart: «Пар 3 · 3.25 · +0.25 · 8 нүх». */
export type StatsPar = { key: string; label: string; avg: string; toPar: Cell; holes: string };
/** The best hole and the worst: «12-р нүх · пар 4», «3», «Birdie»; the round where every round is counted together. */
export type StatsHole = { key: 'best' | 'worst'; caption: string; where: string; strokes: string; word: string; tone: Tone; round: string | null; spoken: string };
export type StatsLine = { key: string; label: string; value: string; sub: string | null };

export type CardStats = {
  /** What is counted, to choose between — «R1», «R2», «Нийт» — where the tournament has more than one round. */
  scopes: { id: number | 'all'; label: string; on: boolean }[];
  /** «Оноо ороогүй байна.»: there is nothing to count yet, and nothing else stands on the tab. */
  empty: string | null;
  rounds: StatsRound[];
  dist: StatsBar[];
  byPar: StatsPar[];
  nines: SumCell[];
  holes: StatsHole[];
  lines: StatsLine[];
  /** On a course with no par for each hole: why so little is counted. */
  note: string | null;
};

// Golf's own words, written the same in both languages — as the legend of a card writes them (src/play/card-grid.tsx).
const WORD: Record<Shape, string> = { eagle: 'Eagle', birdie: 'Birdie', par: 'Par', bogey: 'Bogey', double: 'Double+' };
const SHAPES: [Shape, Tone][] = [['eagle', 'under'], ['birdie', 'under'], ['par', 'even'], ['bogey', 'over'], ['double', 'over']];
const oneDp = (n: number) => (Math.round(n * 10) / 10).toFixed(1);
const twoDp = (n: number) => (Math.round(n * 100) / 100).toFixed(2);

/**
 * What a card's «Статистик» tab shows (V1: statsTabHTML): over the round
 * shown, or over every round where the member chose that. null where the
 * card has no such tab: a pair's, and a key that opens no card.
 *
 * `scope`: the round the card shows (PlayerCard.round), or 'all'.
 *
 * What is this screen's own, where V1's tab differs:
 *   - a hole is named the way the app says one, «12-р нүх · пар 4»;
 *   - the net is said only where every round counted is finished: V1 takes a
 *     handicap off for each finished round and counts the strokes of an
 *     unfinished one with them.
 */
export function cardStats(tn: Tournament, { pid, scope, t }: Words & { pid: string; scope: number | 'all' }): CardStats | null {
  const stats = tnCardStats(tn, pid, scope === 'all' ? null : scope) as CoreStats | null;
  if (!stats) return null;
  const several = stats.rounds.length > 1;
  const scopes: CardStats['scopes'] = several ? [
    ...stats.rounds.map(r => ({ id: r.round, label: roundName(r.round, t), on: stats.scope === r.round })),
    { id: 'all' as const, label: t('spAllRounds'), on: stats.scope === 'all' },
  ] : [];
  if (!stats.holesPlayed) {
    return { scopes, empty: t('spNoStats'), rounds: [], dist: [], byPar: [], nines: [], holes: [], lines: [], note: null };
  }

  const rounds = stats.rounds.map((r): StatsRound => {
    const label = roundName(r.round, t);
    const strokes = r.gross !== null ? String(r.gross) : '–';
    const toPar = cell(r.toPar);
    const thru = !r.thru ? '–' : r.thru === 'F' ? 'F' : t('thruN', { n: r.thru });
    return { key: `r${r.round}`, round: r.round, label, strokes, toPar, thru, spoken: [label, strokes, toPar.text, thru].join(', ') };
  });

  const most = stats.dist ? Math.max(1, ...SHAPES.map(([shape]) => stats.dist![shape])) : 1;
  const dist = stats.dist ? SHAPES.map(([shape, tone]): StatsBar => (
    { key: shape, label: WORD[shape], count: stats.dist![shape], share: stats.dist![shape] / most, tone }
  )) : [];

  const byPar = stats.byPar ? ([3, 4, 5] as const).filter(k => stats.byPar![k].count > 0).map((k): StatsPar => {
    const b = stats.byPar![k];
    const over = b.toPar ?? 0;
    return {
      key: `par${k}`,
      label: `${t('par')} ${k}`,
      avg: twoDp(b.avg ?? 0),
      toPar: Math.abs(over) < 0.005 ? { text: 'E', tone: 'even' } : { text: `${over > 0 ? '+' : '−'}${twoDp(Math.abs(over))}`, tone: over > 0 ? 'over' : 'under' },
      holes: t('tnHolesN', { n: b.count }),
    };
  }) : [];

  const nineOf = (key: 'front' | 'back', seg: Stretch): SumCell => ({
    key, label: t(key === 'front' ? 'holesFront9' : 'holesBack9'),
    strokes: seg.holesIn ? String(seg.gross) : '–', toPar: seg.toPar !== null ? cell(seg.toPar) : null,
  });

  const holeOf = (key: 'best' | 'worst', h: CoreAt): StatsHole => {
    const caption = t(key === 'best' ? 'spBestHole' : 'spWorstHole');
    const where = say(t('holeN', { n: h.hole }), t('parN', { n: h.par }));
    const round = several && stats.scope === 'all' ? roundName(h.round, t) : null;
    return {
      key, caption, where, strokes: String(h.strokes), word: WORD[h.cls], tone: scoreTone(h.diff) as Tone, round,
      spoken: [caption, where, String(h.strokes), WORD[h.cls], round].filter(Boolean).join(', '),
    };
  };

  // Every round counted is a finished one: the strokes are whole rounds', and a handicap has come off each.
  const whole = stats.holesPlayed === stats.roundsComplete * HOLES;
  const lines: StatsLine[] = [];
  if (stats.scoringAvg !== null) {
    lines.push({ key: 'avg', label: t('spScoringAvg'), value: oneDp(stats.scoringAvg), sub: stats.fieldAvg !== null ? `${t('spFieldAvg')} ${oneDp(stats.fieldAvg)}` : null });
  }
  if (stats.holeAvg !== null) lines.push({ key: 'hole', label: t('spPerHole'), value: twoDp(stats.holeAvg), sub: null });
  if (stats.gross !== null) lines.push({ key: 'gross', label: t('spGross'), value: String(stats.gross), sub: null });
  if (stats.net !== null && stats.hcp !== null && whole) {
    lines.push({ key: 'net', label: t('spNet'), value: String(Math.round(stats.net * 10) / 10), sub: t('hcpN', { n: stats.hcp }) });
  }

  return {
    scopes,
    empty: null,
    rounds,
    dist,
    byPar,
    nines: [nineOf('front', stats.front), nineOf('back', stats.back)],
    holes: stats.best && stats.worst ? [holeOf('best', stats.best), holeOf('worst', stats.worst)] : [],
    lines,
    note: stats.hasPars ? null : t('spNoPars'),
  };
}

// ---- Sharing ----

/**
 * What sharing a card says (V1: sharePlayerResult's caption): whose it is and
 * in which tournament; the place on the board and the total, with the
 * strokes of the finished rounds — the board as it is read by itself, gross
 * or in points, whatever reading the card was opened in; the tournament's
 * hashtags; and the link that opens the card for anyone, on V1's site.
 *
 * A Four-Ball player has no line of their own: theirs is their pair's. A
 * pair has no card on V1's site, and a key that cannot stand in an address of
 * V1's has none to link: there the link is the tournament's page.
 *
 * null where the key opens no card.
 */
export function cardShare(tn: Tournament, pid: string, webUrl: string, t: T): string | null {
  const id = tournamentId(tn.id);
  const core = id ? tnCard(tn, pid) as CoreCard | null : null;
  if (!id || !core) return null;
  const lineOf = (e: CoreEntry | null): string => {
    if (!e || e.total === null) return '';
    const total = core.points ? t('tnPointsN', { n: e.total }) : scoreText(e.total);
    return `${say(placeWords(e, t), total)}${e.gross === null ? '' : ` (${e.gross})`}`;
  };
  const pair = core.team ? lineOf(core.team.entry) : '';
  const path = (core.kind !== 'pair' && cardPath(id, core.pid)) || tournamentPath(id);
  return [
    [String(core.card.name ?? ''), text(tn.name)].filter(Boolean).join(' — '),
    core.entry ? lineOf(core.entry) : pair && `${String(core.team!.name ?? '')}: ${pair}`,
    tnHashtags(tn) as string,
    `${webUrl}/#${path}`,
  ].filter(Boolean).join('\n');
}
