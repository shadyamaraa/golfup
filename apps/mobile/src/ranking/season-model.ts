// What the two season tabs of 18 · Чансаа ба статистик show — «Eagle ·
// Birdie» and «Статистик» — worked out from the data alone so that they can
// be tested without a phone. What a season is, what is counted in it, who is
// named for what and where its eagles and birdies fell are the shared rule's
// (@ubgolf/core/club-seasons, whose test runs V1's own model beside it);
// here its figures are turned into the tiles, the lines and the tables a
// phone draws, and their words.
//
// The pages' own, which V1's statistics page (#/stats) does not have:
//   · the two are tabs of one screen, with one season chosen over both;
//   · the champions are one season's, twenty at a time (V1 lists every
//     year's on one page);
//   · a champion's line is the line the tournament's own row has in the
//     list (src/play/tournaments-model.ts: resultLines), with the member's
//     own name marked on it;
//   · the season's lowest round opens that tournament's results in the app,
//     and says how many other rounds are level on it;
//   · a course's eagles and birdies stand in a table of two nines over
//     their pars, each nine with its total, as a card does, in place of V1's
//     cells and their legend; each figure is tinted by itself (V1 tints a
//     hole once, by the two together);
//   · «Статистик» does not say the eagles and birdies again: they are the
//     other tab's.
import { SEASON_FORMATS, season, seasonHoles, seasonNow, seasons } from '@ubgolf/core/club-seasons';
import { MOST_NAME, lineOf } from '@ubgolf/core/member-list';
import { formatPoints, scoreText } from '@ubgolf/core/tournament-list';
import { TN_PAGE_SIZE } from '@ubgolf/core/tournament-page';
import { userNameKeys } from '@ubgolf/core/tournament-sheet';
import type { Tournament } from '../data/tournaments.ts';
import { dayRange, type Lang } from '../i18n/dates.ts';
import type { Key } from '../i18n/index.ts';
import type { T } from '../play/list-model.ts';
import { drawable, resultsRoute, type ResultsRoute } from '../play/tournament-model.ts';
import { resultLines, tournamentId, type BoardLine, type CupLine, type Result } from '../play/tournaments-model.ts';

// ---- Which season ----

/**
 * The seasons there are to choose from, the latest first, and the one that
 * is shown: the one the member chose for as long as it is still a season,
 * else the one the pages open on (club-seasons.js: seasonNow) — this year
 * where it has a tournament, else the latest season there is.
 */
export function seasonChoice(all: Tournament[], chosen: number | null, now: number): { years: number[]; year: number } {
  const years = seasons(all) as number[];
  return { years, year: chosen !== null && years.includes(chosen) ? chosen : (seasonNow(all, now) as number) };
}

// ---- Who is looking ----

/** The member looking at the pages: their id, and their names as their record holds them. */
export type SeasonViewer = { id?: unknown; firstName?: unknown; lastName?: unknown; fullName?: unknown; name?: unknown } | null | undefined;

/**
 * The spellings of the member's own name that a line with no id is matched
 * by (tournament-sheet.js: userNameKeys). The names are read as far as they
 * are words first, as the ranking reads them (club-ranking.js): a record
 * that holds something else where a name should stand names nobody by it.
 */
export function nameKeysOf(viewer: SeasonViewer): string[] {
  if (!viewer) return [];
  return userNameKeys({
    firstName: lineOf(viewer.firstName, MOST_NAME),
    lastName: lineOf(viewer.lastName, MOST_NAME),
    fullName: lineOf(viewer.fullName, MOST_NAME),
    name: lineOf(viewer.name, MOST_NAME),
  }) as string[];
}

// ---- What both tabs are made of ----

/** A figure under its caption: «ТЭМЦЭЭН 5», and under it, where there is something to add, «5 дууссан». */
export type SeasonTile = { key: string; label: string; value: string; sub: string | null };

/**
 * The best of something, in a row of its own: its caption («Шилдэг тойрог»,
 * «Шилдэг нүх»), the figure it is about («71», the hole's number), and what
 * is to be said of it, part by part with a dot between («(−1) · Б. Болд ·
 * R1 · UB Open»). `route`: where a press leads, or null where it leads
 * nowhere. `label`: the row as a screen reader says it.
 */
export type Best = { caption: string; figure: string; line: string; route: ResultsRoute | null; label: string };

const words = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const said = (...parts: (string | null | false)[]) => parts.filter(Boolean).join(' · ');
const spoken = (...parts: (string | null | false)[]) => parts.filter(Boolean).join(', ');

// ---- «Eagle · Birdie» ----

// Golf's own words, written the same in both languages (as a card's legend has them: src/play/card-grid.tsx).
const EAGLE = 'Eagle';
const BIRDIE = 'Birdie';

/** A hole of a course's table. */
export type HoleCell = {
  hole: number;
  /** «5»; '' where the course's record has no par for the hole. */
  par: string;
  /** How many were made there: «6», and «–» for none. */
  birdies: string;
  eagles: string;
  /**
   * How strongly each of the two figures is tinted: 0 for none, else from
   * 0.12 up to 0.67 for the largest figure in the course's table (V1's own
   * steps; V1 tints a hole once, by the two together).
   */
  heat: { birdies: number; eagles: number };
};

/** Nine holes of a course's table, with what they come to. */
export type HoleNine = {
  key: 'front' | 'back';
  sum: 'OUT' | 'IN';
  cells: HoleCell[];
  /** The nine's par: «36»; '' where a hole of it has none. */
  par: string;
  birdies: string;
  eagles: string;
};

export type HoleCourse = {
  key: string;
  name: string;
  /** «9 карт · Eagle 1 · Birdie 23» */
  line: string;
  nines: HoleNine[];
  /** The longest figure in a hole's column, and in a nine's total, in letters: the table's type is sized by them. */
  cellLetters: number;
  sumLetters: number;
};

export type HolesPage = {
  /** 'empty': nobody made an eagle or a birdie in the season. */
  state: 'ok' | 'empty';
  year: number;
  /** «EAGLE 1», «BIRDIE 23» */
  tiles: SeasonTile[];
  /** The hole with the most of the two together, over all the courses. */
  best: Best | null;
  /** The courses a card was kept on, the one with the most cards first. */
  courses: HoleCourse[];
};

/** Where a season's eagles and birdies fell, as the shared rule reads it (club-seasons.js: seasonHoles). */
type Hole = { hole: number; par: number | null; eagles: number; birdies: number };
type Holes = {
  year: number; cards: number; eagles: number; birdies: number;
  best: (Hole & { course: string; name: string }) | null;
  courses: { course: string; name: string; cards: number; eagles: number; birdies: number; holes: Hole[] }[];
};

const NINES = [{ key: 'front', sum: 'OUT', from: 0 }, { key: 'back', sum: 'IN', from: 9 }] as const;
/** A count written out, its thousands set apart as the app sets money's: «2,400». */
export const many = (n: number) => n.toLocaleString('en-US');
/**
 * A count in a table's cell, where four letters are all the room a narrow
 * phone has: «–» for none, the figure itself up to 9,999, and beyond that
 * — sizes no club's season comes to, which the table stands all the same —
 * in thousands («12k») and in millions («3M»).
 */
export const cellCount = (n: number) => (n <= 0 ? '–' : n < 1e4 ? String(n) : n < 1e6 ? `${Math.floor(n / 1e3)}k` : `${Math.floor(n / 1e6)}M`);
const count = cellCount;
const longest = (list: string[]) => Math.max(0, ...list.map(v => v.length));

/**
 * The «Eagle · Birdie» tab for one season: how many of each, the best hole
 * of them all, and a table for each course a card was kept on.
 *
 * A season in which nobody made either is 'empty', cards or none (V1's
 * page says the same of it).
 */
export function holesPage(all: Tournament[], { year, now, t }: { year: number; now: number; t: T }): HolesPage {
  const h = seasonHoles(all, { year, now }) as Holes;
  if (!h.eagles && !h.birdies) return { state: 'empty', year: h.year, tiles: [], best: null, courses: [] };

  const made = (x: { eagles: number; birdies: number }) => [x.birdies > 0 && `${BIRDIE} ${many(x.birdies)}`, x.eagles > 0 && `${EAGLE} ${many(x.eagles)}`];
  const b = h.best;
  const best: Best | null = b ? {
    caption: t('spBestHole'),
    figure: t('holeN', { n: b.hole }),
    line: said(b.par !== null && t('tnParN', { n: b.par }), b.name, ...made(b)),
    route: null,
    label: `${t('spBestHole')}: ${spoken(t('holeN', { n: b.hole }), b.par !== null && t('tnParN', { n: b.par }), b.name, ...made(b))}`,
  } : null;

  const courses = h.courses.map((c): HoleCourse => {
    const most = Math.max(1, ...c.holes.flatMap(x => [x.birdies, x.eagles]));
    const heat = (n: number) => (n > 0 ? Number((0.12 + 0.55 * (n / most)).toFixed(2)) : 0);
    const nines = NINES.map(({ key, sum, from }): HoleNine => {
      const nine = c.holes.slice(from, from + 9);
      const total = (of: 'birdies' | 'eagles') => nine.reduce((n, x) => n + x[of], 0);
      return {
        key,
        sum,
        cells: nine.map((x): HoleCell => ({
          hole: x.hole,
          par: x.par === null ? '' : String(x.par),
          birdies: count(x.birdies),
          eagles: count(x.eagles),
          heat: { birdies: heat(x.birdies), eagles: heat(x.eagles) },
        })),
        par: nine.every(x => x.par !== null) ? String(nine.reduce((n, x) => n + (x.par ?? 0), 0)) : '',
        birdies: count(total('birdies')),
        eagles: count(total('eagles')),
      };
    });
    return {
      key: c.course,
      name: c.name,
      line: said(t(c.cards === 1 ? 'statCardOne' : 'statCardsN', { n: many(c.cards) }), `${EAGLE} ${many(c.eagles)}`, `${BIRDIE} ${many(c.birdies)}`),
      nines,
      cellLetters: longest(nines.flatMap(nine => nine.cells.flatMap(cell => [String(cell.hole), cell.par, cell.birdies, cell.eagles]))),
      sumLetters: longest(nines.flatMap(nine => [nine.sum, nine.par, nine.birdies, nine.eagles])),
    };
  });

  return {
    state: 'ok',
    year: h.year,
    tiles: [
      { key: 'eagles', label: EAGLE, value: many(h.eagles), sub: null },
      { key: 'birdies', label: BIRDIE, value: many(h.birdies), sub: null },
    ],
    best,
    courses,
  };
}

// ---- «Статистик» ----

/** As many champions as a page of a tournament's board has lines; «Цааш үзэх» brings as many again. */
export const CHAMPIONS_PAGE: number = TN_PAGE_SIZE;

/** A tournament that is over, and who took it. */
export type Champion = {
  /** Which row of the list this is: two records may carry one id only by a fault, and a list's rows need each their own key. */
  key: string;
  id: string;
  /** The row leads to the tournament's own page in the app; false for an id that could lead anywhere else. */
  opens: boolean;
  name: string;
  /** «8-р сарын 21–22 · Sky Resort Golf Club» */
  line: string;
  /** The tournament's own mark where a phone can draw it, else null. */
  logo: string | null;
  /** Who won, as the tournament's row in the list says it; for a draw of singles, who stands first. */
  results: (BoardLine | CupLine)[];
  /** The row as a screen reader says it. */
  label: string;
};

export type StatsPage = {
  /** 'empty': no tournament began in the season. */
  state: 'ok' | 'empty';
  year: number;
  /** «ТЭМЦЭЭН 5 · 5 дууссан», «ОРОЛЦОГЧ 9», «ТОЙРОГ 16 · 5 матч» */
  tiles: SeasonTile[];
  /** The season's lowest round, or null while no round of it is finished. */
  low: Best | null;
  /** «Stroke play · 3», in the order of the shared rule's formats, those the season has none of left out. */
  formats: { key: string; label: string }[];
  /** The champions shown: the list's first `limit`, the latest first. */
  champions: Champion[];
  /** How many champions the season has. */
  championCount: number;
  /** How many of them are not shown yet. */
  rest: number;
};

/** A season as the shared rule reads it (club-seasons.js: season). */
type Segments = Extract<Result, { kind: 'board' }>['segments'];
type CupSide = { short: unknown; points: number };
type ChampionRow = { id: string; name: string; startDate: string; endDate: string; venue: string; logo: unknown } & (
  | { kind: 'board'; points: boolean; segments: Segments }
  | { kind: 'cup'; teams: { a: CupSide; b: CupSide }; winner: 'a' | 'b' | null }
  | { kind: 'singles'; leaders: { pid: string; name: unknown; points: number; userId: string | null }[] });
type Season = {
  year: number; tournaments: number; live: number; upcoming: number; finished: number;
  players: number; rounds: number; matches: number;
  lowRound: { name: string; gross: number; toPar: number; round: number; tnId: string; tnName: string; tied: number } | null;
  byFormat: Record<string, number>;
  champions: ChampionRow[];
};

// What a format is called. A Scramble, a Four-Ball and Foursomes are counted together, as V1 counts them.
const FORMAT: Record<string, Key> = { stroke: 'fmtStroke', stableford: 'fmtStableford', team: 'statTeamEvents', ryder: 'fmtRyder', match: 'fmtMatch' };

/**
 * Who took a tournament, in the lines the tournament's own row has in the
 * list. A draw of singles has no line there — nobody wins a draw — so here
 * it has its standings' first place: one or two are named, more are counted.
 */
function championLines(row: ChampionRow, viewer: { id: string } | null, keys: string[], t: T): (BoardLine | CupLine)[] {
  if (row.kind === 'board') return resultLines({ kind: 'board', points: row.points, segments: row.segments }, 'final', viewer, t, keys);
  if (row.kind === 'cup') {
    const side = (k: 'a' | 'b') => ({ name: row.teams[k].short, points: row.teams[k].points });
    return resultLines({ kind: 'cup', a: side('a'), b: side('b'), ahead: row.winner }, 'final', viewer, t, keys);
  }
  const named = row.leaders.length <= 2;
  return [{
    kind: 'board',
    caption: t('mpStandings'),
    division: null,
    names: named ? row.leaders.map(l => ({ text: words(l.name), mine: !!viewer && (l.pid === viewer.id || l.userId === viewer.id) })) : [],
    tied: named ? null : t('tnTiedPlayers', { n: row.leaders.length }),
    score: t('tnPointsN', { n: formatPoints(row.leaders[0].points) }),
    // Points are plain ink, as the list writes them (tournament-list.js: scoreTone).
    tone: 'over',
  }];
}

/** A result's line as a screen reader says it: in the order it is drawn, the member's mark before their own name. */
function lineSpoken(line: BoardLine | CupLine, t: T): string {
  if (line.kind === 'cup') return spoken(line.caption, `${line.a.name} ${line.a.points}`, `${line.b.name} ${line.b.points}`, line.note);
  return spoken(line.caption, line.division, line.tied ?? line.names.map(n => (n.mine ? `${t('you')} ${n.text}` : n.text)).join(', '), line.score);
}

/**
 * The «Статистик» tab for one season: its tournaments, the people in them,
 * the rounds and the matches played; its lowest round; its formats; and its
 * champions, the latest first, the first `limit` of them.
 *
 * `viewer`: the member looking, whose own name is marked among the
 * champions.
 */
export function statsPage(all: Tournament[], { year, viewer, now, t, lang = 'mn', limit = CHAMPIONS_PAGE }: {
  year: number; viewer: SeasonViewer; now: number; t: T; lang?: Lang; limit?: number;
}): StatsPage {
  const s = season(all, { year, now }) as Season;
  if (!s.tournaments) return { state: 'empty', year: s.year, tiles: [], low: null, formats: [], champions: [], championCount: 0, rest: 0 };

  const low = s.lowRound;
  const lowParts = low ? [
    `(${scoreText(low.toPar)})`,
    low.name,
    `${t('tnRoundShort')}${low.round}`,
    words(low.tnName),
    // The rounds level on it besides the one named: another player's, or another round of the same player's.
    low.tied > 1 && t(low.tied === 2 ? 'statTiedRoundOne' : 'statTiedRoundsN', { n: many(low.tied - 1) }),
  ] : [];

  const who = typeof viewer?.id === 'string' && viewer.id ? { id: viewer.id } : null;
  const keys = nameKeysOf(viewer);
  const shown = Math.max(0, Math.min(s.champions.length, Math.floor(limit) || 0));
  const champions = s.champions.slice(0, shown).map((row, i): Champion => {
    const name = words(row.name) || '—';
    const line = said(dayRange(row.startDate, row.endDate, lang), words(row.venue));
    const results = championLines(row, who, keys, t);
    return {
      key: `${i}:${row.id}`,
      id: row.id,
      opens: tournamentId(row.id) !== null,
      name,
      line,
      logo: drawable(row.logo),
      results,
      label: spoken(name, line, ...results.map(r => lineSpoken(r, t))),
    };
  });

  return {
    state: 'ok',
    year: s.year,
    tiles: [
      {
        key: 'tournaments', label: t('playTournaments'), value: many(s.tournaments),
        sub: s.live ? t('statLiveN', { n: many(s.live) }) : s.finished ? t('statFinishedN', { n: many(s.finished) }) : null,
      },
      { key: 'players', label: t('statParticipants'), value: many(s.players), sub: null },
      { key: 'rounds', label: t('tnRounds'), value: many(s.rounds), sub: s.matches ? t(s.matches === 1 ? 'mpMatchOne' : 'mpMatchesN', { n: many(s.matches) }) : null },
    ],
    low: low ? {
      caption: t('tnLowRound'),
      figure: String(low.gross),
      line: said(...lowParts),
      route: resultsRoute(low.tnId),
      label: `${t('tnLowRound')} ${low.gross} ${spoken(...lowParts)}`,
    } : null,
    formats: SEASON_FORMATS.filter((k: string) => s.byFormat[k] > 0).map((k: string) => ({ key: k, label: `${t(FORMAT[k])} · ${many(s.byFormat[k])}` })),
    champions,
    championCount: s.champions.length,
    rest: s.champions.length - shown,
  };
}
