// What a tournament's results (08 · Тэмцээний үр дүн) show, worked out from
// the data alone so it can be tested without a phone. What kind of results a
// tournament has, who leads or won, the order a table of results stands in,
// the field's numbers, when a cup is over and who took it, and every session
// with its matches are the shared rules' (@ubgolf/core/tournament-results),
// which are held to V1's own model (src/tournament-results.js). This file
// turns them into what the screen draws: the navy head, the champions, the
// table of each board, the statistics; a cup's two teams and its sessions; a
// draw of singles' standings; the words the results are shared by.
//
// The design draws stroke play that is over, run in divisions (08). What it
// leaves out is laid out here the same way: a board still being played names
// who leads; a cup's two teams stand where the champions do, and its matches
// are the Match Center's own rows (src/play/match-model.ts), session by
// session; a draw of singles has its standings as a table.
import { tnPars } from '@ubgolf/core/strokeplay';
import { cardKind } from '@ubgolf/core/tournament-card';
import { formatPoints, isMine, scoreText, scoreTone, tnState } from '@ubgolf/core/tournament-list';
import { mcKind } from '@ubgolf/core/tournament-match';
import { tnFacts, tnHashtags, tnLogo } from '@ubgolf/core/tournament-page';
import { lineMembers, tnResults } from '@ubgolf/core/tournament-results';
import { userNameKeys } from '@ubgolf/core/tournament-sheet';
import type { Tournament } from '../data/tournaments.ts';
import { dayRange, type Lang } from '../i18n/dates.ts';
import type { T } from './list-model.ts';
import {
  ctxOf, recordLine, rowOf, scoreLine, sessionLabel,
  type Card, type CoreRecord, type MatchRow, type Points, type RecordLine, type Session, type Side,
} from './match-model.ts';
import {
  cardRoute, divisionLong, drawable, formatText, resultsPath, resultsStage, sponsorsOf,
  type CardRoute, type Cell, type PageViewer, type Sponsor,
} from './tournament-model.ts';
import { addressPart, type State, type Tone } from './tournaments-model.ts';

type Words = { t: T; lang?: Lang };

// What the shared rules hand over.
type Entry = {
  pid?: unknown; name?: unknown; hcp?: unknown; rounds?: unknown; total?: unknown; gross?: unknown; thru?: unknown;
  posLabel?: unknown; rank?: number; memberIds?: unknown;
};
type CoreBoard = { division: string | null; entries: Entry[]; leaders: Entry[]; inPlay: Entry[]; cut: Entry[]; retired: Entry[]; idle: Entry[] };
type Low = { pid: unknown; name: unknown; round: number; gross: number; toPar: number };
type CoreStats = {
  hasPars: boolean; lines: number; finished: number; eagles: number | null; birdies: number | null;
  rounds: { round: number; count: number; avg: number; low: Low[] }[];
};
type BoardResults = {
  kind: 'board'; empty: boolean; points: boolean; team: boolean; rounds: number; round: number; boards: CoreBoard[]; stats: CoreStats | null;
};
type CoreTeam = { name: unknown; short: unknown; color: unknown; logo: unknown; points: number };
type CupResults = {
  kind: 'cup'; empty: boolean; teams: Record<Side, CoreTeam>;
  over: boolean; winner: Side | null; byPlayoff: boolean; ahead: Side | null; level: boolean; owed: boolean;
  sessions: { id: string | null; session: Session | null; totals: Points | null; matches: Card[] }[];
};
type Standing = CoreRecord & { rank: number; posLabel: string };
type SinglesResults = { kind: 'singles'; empty: boolean; standings: Standing[]; leaders: Standing[] };
type Results = BoardResults | CupResults | SinglesResults;

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const blank = (v: unknown) => v === null || v === undefined || v === '';
const say = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(' · ');

/**
 * A line of parts — «R1 −2 · R2 −4 · 12 нүх» — for a narrow place: no part is broken between its own words, and
 * the dot after a part stays with it, so the line turns only where a part ends — «… R2 −4 ·» and «12 нүх» under it,
 * never «12» and «нүх», and never a line that begins with the dot.
 */
export const unbroken = (line: string): string => line.split(' · ').map(part => part.replace(/ /g, '\u00a0')).join('\u00a0· ');
const points = (n: number) => formatPoints(n) as string;
const oneDp = (n: number) => (Math.round(n * 10) / 10).toFixed(1);
const roundName = (n: number, t: T) => `${t('tnRoundShort')}${n}`;
const NOTHING: Cell = { text: '–', tone: 'none' };
// The strokes a line stands on, as a table writes them: a saved line of an old record holds them as a number or as figures.
const strokesOf = (v: unknown): string | null => (
  typeof v === 'number' && Number.isFinite(v) ? String(v) : typeof v === 'string' && /^\d{1,4}$/.test(v.trim()) ? v.trim() : null
);

// ---- What the page is made of ----

/** One who leads a board or won it — or two who are level; more than two are counted. */
export type ChampionName = {
  text: string;
  /** The member's own line, or their team's. */
  mine: boolean;
  /** A team's members, under its name: «Ганболд Бат · Тэмүүлэн Дорж». */
  members: string | null;
};

export type Champion = {
  key: string;
  /** «Аварга · эрэгтэй» once the tournament is over; «Тэргүүлж байна · эрэгтэй» while it is played. */
  caption: string;
  names: ChampionName[];
  /** More than two level: «3 тоглогч тэнцсэн», and no names. */
  tied: string | null;
  /** «R1 −2 · R2 −4 · R3 −1»: the rounds of one who leads alone, where more than one has been played. */
  rounds: string | null;
  /** «−7»; Stableford points and a draw's points as they are. */
  total: Cell;
  /** Under the total: «209 цохилт» where everybody named stands on the same strokes; «оноо» where the total is points. */
  under: string | null;
  spoken: string;
};

/** A line of a table of results. */
export type ResultsRow = {
  kind: 'row';
  key: string;
  /** The card behind the line (07). null for a line with nobody's card behind it. */
  card: CardRoute | null;
  /** «1», «T6»; «–» for a line with no place. */
  pos: string;
  name: string;
  /** The member's own line, or their team's. */
  mine: boolean;
  /** In first place. */
  first: boolean;
  /** No place: missed the cut, withdrew, was disqualified, or has nothing in. Drawn quiet. */
  out: boolean;
  /** Under the name: the handicap a points total was worked out with; the rounds where the row has no room for them; while a round is played, how far round the line is. */
  sub: string | null;
  /** A score for each round column the table has; none when it has none. */
  rounds: Cell[];
  /** «−7»; «WD», «DQ» for a line that is out; «–» for one with nothing in. */
  total: Cell;
  /** «209»: the strokes of the rounds finished; «–» with none. */
  strokes: string;
  spoken: string;
};
/** A line across the table, over those who missed the cut: «CUT-ээс хасагдсан», «эхний 8». */
export type ResultsCut = { kind: 'cut'; key: string; left: string; right: string };

export type ResultsTable = {
  key: string;
  /** «Эрэгтэй», «Эмэгтэй»; «Байрлал» where the tournament has no divisions. */
  heading: string;
  /** «9 тоглогч», «4 баг» */
  count: string;
  rows: (ResultsRow | ResultsCut)[];
  /** How many more lines «Цааш үзэх» would bring. */
  rest: number;
};

/**
 * A table's own measures: the screen draws it by them, and whether the rounds
 * have columns of their own is worked out from them. `padX`: the screen's
 * side padding; `gap`: between two columns; `pos`, `round`, `total`,
 * `strokes`: the columns, as the design draws them; `roundWide`: a round
 * column where a round reads in three letters («+12»); `name`: the least room
 * a name is left before the rounds go under it; `headLetter`: the room a
 * letter of a column's heading takes, a little to spare — a column is as wide
 * as its heading where that is longer than the design's («STROKES»).
 */
export const TABLE = { padX: 16, gap: 6, pos: 30, round: 22, roundWide: 30, total: 38, strokes: 54, name: 100, headLetter: 8.5 } as const;

export type TableColumns = {
  /** «Б» */
  pos: string;
  /** «Тоглогч», «Баг» */
  who: string;
  /** «R1», «R2»: the rounds that have columns of their own. None: a tournament still in its first round, or a screen with no room for them. */
  rounds: string[];
  /** «Нийт»; «оноо» on a Stableford board. */
  total: string;
  /** «Цохилт»; null where no line holds its strokes — an old record's saved totals. */
  strokes: string | null;
  /** The columns' widths, in points: as wide as the design draws them, and wider where a table or a heading needs it. */
  posWidth: number;
  roundWidth: number;
  totalWidth: number;
  strokesWidth: number;
};

/** One figure of the field: «ТОГЛОГЧ 13», «ДУУССАН 12», «EAGLE 3», «BIRDIE 58». */
export type StatTile = { key: string; label: string; value: string };
/** A round the field has finished: «R1», «67», «(−5)», «Д. Энхжин», «71.7». */
export type StatRound = {
  key: string; round: string; gross: string; toPar: string;
  /** Who shot it; two level on it are both named, and more are counted: «3 тоглогч тэнцсэн». */
  who: string;
  avg: string; spoken: string;
};
export type FieldStats = {
  tiles: StatTile[];
  rounds: StatRound[];
  /** On a course with no par for each hole: why no eagle and no birdie is counted. */
  note: string | null;
};

/** One of a cup's two teams, where the champions stand on a board's page. */
export type CupTeam = {
  key: Side;
  /** «ALTAI»: the name a scoreboard has room for. */
  short: string;
  /** The team's whole name under it, where that says more. */
  name: string | null;
  color: string;
  /** The team's mark, where the record holds one a phone can draw. */
  logo: string | null;
  /** «4.5» */
  points: string;
  /** «Ялагч» over the side that took the cup; «Тэргүүлж байна» over the side ahead while it is played. */
  caption: string | null;
  /** Took the cup. */
  won: boolean;
  /** Behind on points: drawn quieter. Level, neither side is. */
  behind: boolean;
};
export type CupTeams = {
  a: CupTeam; b: CupTeam;
  /** Under the two: «WELLCOM playoff-оор ялав»; «Оноо тэнцлээ — playoff шийднэ»; «Оноо тэнцсэн» for a cup closed level. */
  note: string | null;
  /** «ALTAI 3.5, WELLCOM 4.5, Ялагч WELLCOM» */
  spoken: string;
};
/** A session of a cup with its matches, each the Match Center's own row. */
export type ResultsSession = {
  key: string;
  /** «1 дэх өдөр — FOUR-BALL»; «Session-гүй» for the matches that name none; «Матчууд» where the cup has no sessions at all. */
  title: string;
  /** «ALTAI 3.5 – 2.5 WELLCOM». null for the playoff, which pays no point. */
  score: string | null;
  /** The two figures by themselves, «3.5» and «2.5», for a place that names the teams itself: the results' picture. */
  points: Record<Side, string> | null;
  matches: MatchRow[];
};
/** A line of a draw of singles' standings: a player's record, and their place. */
export type StandingRow = RecordLine & { pos: string; first: boolean };

export type ResultsPage = {
  kind: 'board' | 'cup' | 'singles';
  state: State;
  /** Over the page: «Үр дүн · Албан ёсны дүн»; while it is played «Үр дүн · 2-р тойргийн байдлаар», «Үр дүн · Явагдаж байна». */
  bar: string;
  name: string;
  /** «8-р сарын 21–23 · Sky Resort Golf Club» */
  where: string;
  /** «Stroke play · 54 нүх · PAR 72» */
  facts: string;
  logo: string | null;
  /** There is nothing to show yet, and why: the tournament has not started, nobody has a score, no match is decided. Nothing else stands on the page then but the sponsors. */
  empty: string | null;
  /** Who leads each board or won it; who heads a draw of singles. */
  champions: Champion[];
  /** A cup's two teams. */
  teams: CupTeams | null;
  /** There is something to share. */
  share: boolean;
  columns: TableColumns | null;
  tables: ResultsTable[];
  stats: FieldStats | null;
  sessions: ResultsSession[];
  standings: StandingRow[];
  sponsors: Sponsor[];
  /**
   * V1's page of the same results, and what it holds that this one does not — «Story, carousel зураг». The app prints
   * them itself (src/play/card-print: resultsSheet) and shares them as a picture of one shape (results-picture-model).
   */
  web: { path: string; sub: string } | null;
};

export type ResultsAsk = Words & {
  viewer: PageViewer;
  now?: number;
  /** How wide the screen is, in points. */
  width?: number;
  /** How many lines of each table are shown. */
  limit?: number;
};

// ---- A tournament ranked on a board ----

type Part = 'in' | 'cut' | 'out' | 'idle';

function boardPage(tn: Tournament, r: BoardResults, state: State, { viewer, t, width = 390, limit = Infinity }: ResultsAsk) {
  const pts = r.points;
  const keys: string[] = userNameKeys(viewer);
  const mineOf = (e: Entry) => isMine(e, viewer, keys) as boolean;
  const cell = (v: unknown): Cell => ({ text: scoreText(v, pts), tone: scoreTone(v, pts) as Tone });
  const roundOf = (e: Entry, n: number): unknown => (Array.isArray(e.rounds) ? e.rounds[n - 1] : null);
  // While a round is played, a line that is part of the way round: it holds how many holes it has played.
  const midRound = (e: Entry) => state === 'live' && /^\d+$/.test(String(e.thru ?? ''));
  const all = r.boards.flatMap(b => b.entries);

  // The rounds the field has got to. One is the total said twice, as on the board (06).
  const roundNos = r.round > 1 ? Array.from({ length: r.round }, (_, i) => i + 1) : [];
  const hasStrokes = all.some(e => strokesOf(e.gross) !== null);
  const heads = { pos: t('tnPosShort'), total: t(pts ? 'spPoints' : 'tnTotal'), strokes: hasStrokes ? t('tnStrokes') : null };
  const headWidth = (word: string | null) => Math.ceil(Array.from(word ?? '').length * TABLE.headLetter);
  // One width for every table of the page, so that the divisions' columns stand in line.
  const posWidth = Math.max(TABLE.pos, headWidth(heads.pos), ...all.map(e => (Number.isFinite(e.rank) ? text(e.posLabel).length * 9 : 0)));
  const roundWidth = all.some(e => roundNos.some(n => cell(roundOf(e, n)).text.length > 2)) ? TABLE.roundWide : TABLE.round;
  const totalWidth = Math.max(TABLE.total, headWidth(heads.total));
  const strokesWidth = hasStrokes ? Math.max(TABLE.strokes, headWidth(heads.strokes)) : 0;
  // The rounds stand in columns of their own while the name keeps its room beside them, and under the name otherwise.
  const columnsAfter = roundNos.length + 1 + (hasStrokes ? 1 : 0);
  const room = width - 2 * TABLE.padX - posWidth - roundNos.length * roundWidth - totalWidth - strokesWidth - TABLE.gap * columnsAfter;
  const inColumns = roundNos.length > 0 && room >= TABLE.name;
  const roundsLine = (e: Entry) => roundNos.map(n => `${roundName(n, t)} ${cell(roundOf(e, n)).text}`).join(' · ');

  const columns: TableColumns = {
    pos: heads.pos,
    who: t(r.team ? 'tnTeam' : 'tnPlayer'),
    rounds: inColumns ? roundNos.map(n => roundName(n, t)) : [],
    total: heads.total,
    strokes: heads.strokes,
    posWidth,
    roundWidth,
    totalWidth,
    strokesWidth,
  };

  const champions = r.boards.filter(b => b.leaders.length > 0).map((b): Champion => {
    const lead = b.leaders;
    const first = lead[0];
    const named = lead.length <= 2;
    const caption = say(t(state === 'final' ? 'tnChampion' : 'tnLeading'), divisionLong(b.division, t).toLowerCase());
    const names = named ? lead.map((e): ChampionName => ({
      text: text(e.name),
      mine: mineOf(e),
      members: r.team ? (lineMembers(tn, e) as string[]).join(' · ') || null : null,
    })) : [];
    const tied = named ? null : t(r.team ? 'tnTiedTeams' : 'tnTiedPlayers', { n: lead.length });
    const rounds = lead.length === 1 && roundNos.length > 0 ? roundsLine(first) : null;
    const total = cell(first.total);
    const strokes = strokesOf(first.gross);
    // The strokes are those of the rounds finished: part of the way round they are not what the total beside them stands on.
    const under = pts ? t('spPoints')
      : strokes !== null && !lead.some(midRound) && lead.every(e => strokesOf(e.gross) === strokes) ? t('tnStrokesN', { n: strokes }) : null;
    return {
      key: String(b.division ?? 'board'),
      caption,
      names,
      tied,
      rounds,
      total,
      under,
      spoken: [
        caption, tied, ...names.flatMap(n => [n.text, n.mine && t('you'), n.members]), rounds,
        pts ? `${total.text} ${t('spPoints')}` : total.text, !pts && under,
      ].filter(Boolean).join(', '),
    };
  });

  const size = Math.floor(Number(tn.cutSize)) || 0;
  const cutRight = size > 0 ? `${t('tnCutTop')} ${size}` : '';

  const rowOfEntry = (e: Entry, key: string, part: Part): ResultsRow => {
    const placed = part === 'in';
    const started = roundNos.some(n => !blank(roundOf(e, n)));
    const pos = placed ? text(e.posLabel) : '–';
    const name = text(e.name);
    const mine = mineOf(e);
    // One who withdrew or was disqualified says so where the total would be, as the design draws it; one who missed the
    // cut keeps the total they were cut on, under the line that says so.
    const total: Cell = part === 'out' ? { text: text(e.posLabel) || '–', tone: 'none' } : part === 'idle' ? NOTHING : cell(e.total);
    const strokes = strokesOf(e.gross) ?? '–';
    const sub = say(
      pts && typeof e.hcp === 'number' && t('hcpN', { n: e.hcp }),
      !inColumns && started && roundsLine(e),
      // While a round is played, a line that is part of the way round says how far.
      placed && midRound(e) && t('thruN', { n: String(e.thru) }),
    ) || null;
    return {
      kind: 'row',
      key,
      card: cardKind(tn, e.pid) ? cardRoute(tn.id, e.pid) : null,
      pos,
      name,
      mine,
      first: e.rank === 1,
      out: !placed,
      sub,
      rounds: inColumns ? roundNos.map(n => cell(roundOf(e, n))) : [],
      total,
      strokes,
      // Read out as one line: the place, the name, the rounds that have columns, the total — or what the line is, for one
      // that is out — the strokes, and what stands under the name.
      spoken: [
        placed && `${t('tnPos')} ${pos}`, name, mine && t('you'),
        ...(inColumns ? roundNos.map(n => `${roundName(n, t)} ${cell(roundOf(e, n)).text}`) : []),
        part === 'out' ? total.text : `${columns.total} ${total.text}`,
        strokes !== '–' && t('tnStrokesN', { n: strokes }),
        sub,
      ].filter(Boolean).join(', '),
    };
  };

  const tables = r.boards.filter(b => b.entries.length > 0).map((b): ResultsTable => {
    const tableKey = String(b.division ?? 'board');
    // The order a table of results stands in: those with a place, those who missed the cut, those who are out, those with nothing in.
    const lines: [Entry, Part][] = [
      ...b.inPlay.map((e): [Entry, Part] => [e, 'in']), ...b.cut.map((e): [Entry, Part] => [e, 'cut']),
      ...b.retired.map((e): [Entry, Part] => [e, 'out']), ...b.idle.map((e): [Entry, Part] => [e, 'idle']),
    ];
    const shown = lines.slice(0, limit);
    const rows: (ResultsRow | ResultsCut)[] = [];
    shown.forEach(([e, part], i) => {
      if (part === 'cut' && (i === 0 || shown[i - 1][1] !== 'cut')) rows.push({ kind: 'cut', key: `${tableKey}:missed`, left: t('tnMissedCut'), right: cutRight });
      rows.push(rowOfEntry(e, `${tableKey}:${addressPart(e.pid) || `#${i}`}`, part));
    });
    const n = b.entries.length;
    return {
      key: tableKey,
      heading: divisionLong(b.division, t) || t('mpStandings'),
      count: r.team ? t(n === 1 ? 'tnTeamOne' : 'tnTeamsN', { n }) : t(n === 1 ? 'tnPlayerOne' : 'tnPlayersN', { n }),
      rows,
      rest: lines.length - shown.length,
    };
  });

  const s = r.stats;
  const stats: FieldStats | null = s ? {
    tiles: [
      { key: 'lines', label: t(r.team ? 'tnTeam' : 'tnPlayer'), value: String(s.lines) },
      { key: 'finished', label: t('tagFinished'), value: String(s.finished) },
      // Golf's own words, written the same in both languages.
      ...(s.hasPars ? [{ key: 'eagles', label: 'Eagle', value: String(s.eagles ?? 0) }, { key: 'birdies', label: 'Birdie', value: String(s.birdies ?? 0) }] : []),
    ],
    rounds: s.rounds.map((x): StatRound => {
      const low = x.low[0];
      const round = roundName(x.round, t);
      const toPar = `(${scoreText(low.toPar)})`;
      // Two level on a round's lowest score are both named, as two level in first place are; more are counted.
      const who = x.low.length <= 2 ? x.low.map(l => String(l.name ?? '')).join(' · ')
        : t(r.team ? 'tnTiedTeams' : 'tnTiedPlayers', { n: x.low.length });
      const avg = oneDp(x.avg);
      return {
        key: `r${x.round}`, round, gross: String(low.gross), toPar, who, avg,
        spoken: [round, `${t('tnLowRound')} ${low.gross} ${toPar}`, who, `${t('spFieldAvg')} ${avg}`].join(', '),
      };
    }),
    note: s.hasPars ? null : t('spNoPars'),
  } : null;

  return { champions, columns, tables, stats };
}

// ---- A cup ----

function cupPage(tn: Tournament, r: CupResults, { viewer, t, lang = 'mn' }: ResultsAsk) {
  const c = ctxOf(tn, viewer, { t, lang });
  const side = (k: Side): CupTeam => {
    const team = r.teams[k];
    const short = String(team.short ?? '');
    const name = String(team.name ?? '');
    return {
      key: k,
      short,
      name: name && name.toLowerCase() !== short.toLowerCase() ? name : null,
      color: String(team.color),
      logo: drawable(team.logo),
      points: points(team.points),
      caption: r.winner === k ? t('tnWinner') : r.ahead === k ? t('tnLeading') : null,
      won: r.winner === k,
      behind: r.teams[k === 'a' ? 'b' : 'a'].points > team.points,
    };
  };
  const a = side('a');
  const b = side('b');
  const lead = r.winner ?? r.ahead;
  // Every point in and the two level: a playoff decides it. Settled by one, the points stay level, and the line says who
  // took it. Closed level with no playoff, the cup is shared.
  const note = r.owed ? t('mpPlayoffTied')
    : r.byPlayoff && r.winner ? `${c.shorts[r.winner]} ${t('mpPlayoffWon')}`
      : r.level ? t('tnLevelPoints') : null;
  const teams: CupTeams = {
    a, b, note,
    spoken: [
      `${a.short} ${a.points}`, `${b.short} ${b.points}`,
      lead && !r.byPlayoff && `${t(r.winner ? 'tnWinner' : 'tnLeading')} ${c.shorts[lead]}`, note,
    ].filter(Boolean).join(', '),
  };
  // A cup laid out by session says which matches name none; one with no sessions at all has its matches, and no more to say.
  const bySession = r.sessions.some(block => block.id !== null);
  const sessions = r.sessions.map((block, i): ResultsSession => ({
    key: `${i}:${block.id ?? 'none'}`,
    title: block.session ? sessionLabel(block.session, c) || t('mpSession') : t(bySession ? 'mpUngrouped' : 'mpMatches'),
    score: block.totals ? scoreLine(c.shorts, block.totals) : null,
    points: block.totals ? { a: points(block.totals.a), b: points(block.totals.b) } : null,
    matches: block.matches.map(card => rowOf(card, c)),
  }));
  return { teams, sessions };
}

// ---- A draw of singles ----

function singlesPage(tn: Tournament, r: SinglesResults, state: State, { viewer, t, lang = 'mn' }: ResultsAsk) {
  const c = ctxOf(tn, viewer, { t, lang });
  const lead = r.leaders;
  const champions: Champion[] = [];
  if (lead.length > 0) {
    const named = lead.length <= 2;
    const caption = t(state === 'final' ? 'tnChampion' : 'tnLeading');
    const names = named ? lead.map((x): ChampionName => ({ text: x.name, mine: c.you(x.pid), members: null })) : [];
    const tied = named ? null : t('tnTiedPlayers', { n: lead.length });
    const total: Cell = { text: points(lead[0].points), tone: 'over' };
    champions.push({
      key: 'singles', caption, names, tied, rounds: null, total, under: t('spPoints'),
      spoken: [caption, tied, ...names.flatMap(n => [n.text, n.mine && t('you')]), `${total.text} ${t('spPoints')}`].filter(Boolean).join(', '),
    });
  }
  const standings = r.standings.map((x): StandingRow => {
    const line = recordLine(x, c);
    return { ...line, pos: x.posLabel, first: x.rank === 1, spoken: `${t('tnPos')} ${x.posLabel}, ${line.spoken}` };
  });
  return { champions, standings };
}

// ---- The page ----

/**
 * A tournament's results, as the screen draws them.
 *
 * What is this screen's own, where V1's sheet (src/tournament-results-page.js)
 * differs — the first six the design's doing (08), the rest this screen's:
 *   - the head says the days and the course, without the city;
 *   - a table's columns are the design's: the place, the name, the rounds,
 *     the total and the strokes. V1's sheet has the handicap beside every
 *     name, a net column and — while a round is played — the holes played;
 *     here the handicap stands under a name only where the total was worked
 *     out with it, on a Stableford board, and a line part of the way round
 *     says how far under its name;
 *   - a line with no place shows «–» where the place would be, and one who
 *     withdrew or was disqualified says so where the total would be; V1
 *     writes the status in the place;
 *   - the rounds shown are those the field has got to, not every round the
 *     tournament is to have; they stand in columns of their own while the
 *     name keeps its room beside them, and under the name otherwise; a
 *     tournament still in its first round has none, which would only say the
 *     total again;
 *   - the strokes have no column where no line holds them (an old record's
 *     saved totals);
 *   - the statistics are four figures and a line for each round finished;
 *   - a board in points is called «Stableford» in the head, where V1 and
 *     the tournament's own page (06) name the format the record holds,
 *     «Stroke play»: here the word says what the totals are;
 *   - where two lead a board level, each is named with its own members, and
 *     the rounds of one are not printed for both (V1 prints the first one's);
 *     the strokes are said only where both stand on the same;
 *   - the strokes under a leader's total are those of the rounds finished,
 *     and are left out while that leader is part of the way round: they are
 *     not what the total beside them stands on;
 *   - a cup's matches are the Match Center's rows, and open a match's page;
 *   - a cup with every point in and nothing left to settle reads «Дууссан»
 *     over the page while nobody has closed the tournament: «Явагдаж байна»
 *     would stand over a cup that names its winner;
 *   - nothing is shown of a tournament still to come, of a board nobody has
 *     a place on, of a draw with no match decided: the page says which.
 */
export function resultsPage(tn: Tournament, ask: ResultsAsk): ResultsPage {
  const { viewer, t, lang = 'mn' } = ask;
  const now = ask.now ?? Date.now();
  const state = tnState(tn, now) as State;
  const r = tnResults(tn, state, { viewer, now }) as Results;
  const f = tnFacts(tn) as { format: string; formatKey: string | null; teamSize: number | null; holes: number | null; rounds: number | null };
  const par = Number(tn.par);
  const inPoints = r.kind === 'board' && r.points;
  // Why there is nothing to show. A tournament still to come has not started; Stableford on a course with no par for each
  // hole has no points to count (the board says the same, 06); a board being played has no score in yet; and of anything
  // else — a tournament that is over, match play with nothing decided — there are no results.
  const empty = !r.empty ? null : t(
    state === 'upcoming' ? 'tnNotStarted'
      : inPoints && !tnPars(tn) ? 'tnNoParsStableford'
        : r.kind === 'board' && state === 'live' && !mcKind(tn) ? 'tnEmpty' : 'tnResultsNone',
  );
  // Every point of a cup in and the cup taken, or shared: it is over, though nobody has closed the tournament yet.
  const decided = r.kind === 'cup' && state === 'live' && r.over && !r.owed;
  const shown = !r.empty;
  const board = shown && r.kind === 'board' ? boardPage(tn, r, state, ask) : null;
  const cup = shown && r.kind === 'cup' ? cupPage(tn, r, ask) : null;
  const singles = shown && r.kind === 'singles' ? singlesPage(tn, r, state, ask) : null;
  const path = shown ? resultsPath(tn.id) : null;
  return {
    kind: r.kind,
    state,
    bar: say(t('tnResults'), decided ? t('tagFinished') : resultsStage(tn, state, r.kind === 'board', t)),
    name: text(tn.name) || '—',
    where: say(dayRange(tn.startDate, tn.endDate, lang), text(tn.venue)),
    // A cup's line is its format alone: how long it is, is its sessions' to say. A board in points says what the points are.
    facts: r.kind === 'cup' ? formatText(f, t) : say(
      inPoints ? t('spScoringStableford') : formatText(f, t),
      f.teamSize ? t('tnTeamOfN', { n: f.teamSize }) : '',
      f.holes ? t('tnHolesN', { n: f.holes }) : f.rounds ? t('tnRoundsN', { n: f.rounds }) : '',
      r.kind === 'board' && Number.isFinite(par) && par > 0 && t('tnParN', { n: par }),
    ),
    logo: drawable(tnLogo(tn)),
    empty,
    champions: board?.champions ?? singles?.champions ?? [],
    teams: cup?.teams ?? null,
    share: shown,
    columns: board?.columns ?? null,
    tables: board?.tables ?? [],
    stats: board?.stats ?? null,
    sessions: cup?.sessions ?? [],
    standings: singles?.standings ?? [],
    sponsors: sponsorsOf(tn),
    web: path ? { path, sub: t('tnMorePictures') } : null,
  };
}

// ---- Sharing ----

/**
 * What sharing the results says (V1: shareTnResults's caption): the
 * tournament and that these are its results; who won or who leads — a board's
 * first place with its total, one line's worth for each division; a cup's
 * score, and under it who took it, who is ahead or what is still to settle
 * it; who heads a draw of singles; the tournament's hashtags; and the link
 * that opens the results for anyone, on V1's site.
 *
 * V1 shares a picture with these words. It names every one of those level in
 * first place, where more than two are counted here as the page counts them;
 * it puts «Аварга» — «Тэргүүлж байна» while the cup is played — before a
 * cup's score and names neither side; and it says nothing of a draw of
 * singles.
 *
 * null where there is nothing to share: no results yet, or an id that could
 * not stand in an address.
 */
export function resultsShare(tn: Tournament, webUrl: string, { now = Date.now(), t }: { now?: number; t: T }): string | null {
  const path = resultsPath(tn.id);
  const state = tnState(tn, now) as State;
  const r = tnResults(tn, state, { viewer: null, now }) as Results;
  if (!path || r.empty) return null;
  const lead = t(state === 'final' ? 'tnChampion' : 'tnLeading');
  const lines: string[] = [];
  if (r.kind === 'board') {
    const said = r.boards.filter(b => b.leaders.length > 0).map((b) => {
      const who = b.leaders.length <= 2 ? b.leaders.map(e => text(e.name)).join(', ')
        : t(r.team ? 'tnTiedTeams' : 'tnTiedPlayers', { n: b.leaders.length });
      const total = b.leaders[0].total;
      const score = r.points && !blank(total) ? t('tnPointsN', { n: Number(total) }) : scoreText(total, r.points);
      const division = divisionLong(b.division, t);
      return `${division ? `${division}: ` : ''}${who} ${score}`;
    });
    if (said.length) lines.push(`${lead}: ${said.join(' · ')}`);
  } else if (r.kind === 'cup') {
    const shorts = { a: String(r.teams.a.short ?? ''), b: String(r.teams.b.short ?? '') };
    lines.push(scoreLine(shorts, { a: r.teams.a.points, b: r.teams.b.points }));
    if (r.owed) lines.push(t('mpPlayoffTied'));
    else if (r.byPlayoff && r.winner) lines.push(`${shorts[r.winner]} ${t('mpPlayoffWon')}`);
    else if (r.winner) lines.push(`${t('tnWinner')}: ${shorts[r.winner]}`);
    else if (r.ahead) lines.push(`${t('tnLeading')}: ${shorts[r.ahead]}`);
    else if (r.level) lines.push(t('tnLevelPoints'));
  } else if (r.leaders.length > 0) {
    const who = r.leaders.length <= 2 ? r.leaders.map(x => x.name).join(', ') : t('tnTiedPlayers', { n: r.leaders.length });
    lines.push(`${lead}: ${who} · ${points(r.leaders[0].points)} ${t('spPoints')}`);
  }
  return [
    [text(tn.name), t('tnResults')].filter(Boolean).join(' — '),
    ...lines,
    tnHashtags(tn) as string,
    `${webUrl}/#${path}`,
  ].filter(Boolean).join('\n');
}
