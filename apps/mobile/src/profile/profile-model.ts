// What 19 · Профайл ба гандикап shows, worked out from the data alone so
// that it can be tested without a phone: the member's card; for a member
// who is shown GHIN® — their Handicap Index® as GHIN® has it, the strokes it
// is worth from every tee of the club's courses, the scores it is worked
// out from, and how it moved over the last year; and the six figures of
// their time in the club.
//
// What a record holds is read by the shared rules, each with its own test
// that runs V1's lines beside it: the member (@ubgolf/core/member-profile),
// the two records the server keeps of what GHIN® said (ghin-record), the
// chart (index-history), the strokes from a tee (course-handicaps) and what
// is asked of GHIN® again and when (ghin). The app works out no handicap of
// its own (docs/handicap-terms.md): every figure here is GHIN®'s, or the
// conversion of GHIN®'s index to a tee.
//
// The page's own, which V1's profile (#/profile) does not have:
//   · it is laid out as the design draws it: one card for the index with
//     the lowest of the year, the latest score and how many scores count;
//     the six figures in one tile. V1's tile for its own index and its list
//     of the member's games are not here — the app has no index of its own,
//     and the games are the «Тоглох» tab's;
//   · the index card says what is going on where there is no index yet —
//     that GHIN® is being read, or why it could not be — and a refusal can
//     be asked again. V1 hides its tile until there is something to show;
//   · a tee is named by its colour and never by who plays it; a member
//     whose record does not say which ratings are theirs is shown both
//     sets, each under whose it is (V1: «Blue (L)»);
//   · a Course Rating™ is written to one decimal place («67.0»);
//   · eight scores are shown before «Бүгдийг харах» (V1: five);
//   · the line over the scores does not say «the best 0 of 2»: where no
//     score counts yet it says so, and where every score is still waiting
//     for a revision it says only that;
//   · an average is written to one decimal place; a playing-conditions
//     adjustment and a Score Differential™ below nought with a minus sign
//     and never a hyphen, and a differential that is nought to the tenth
//     with no sign;
//   · a figure that is not known is «—», never nought;
//   · each mark is written with its symbol where the page first names it,
//     and bare after that, whatever the page happens to hold.
import { courseHandicaps } from '@ubgolf/core/course-handicaps';
import {
  GHIN_STAGE, ghinAdjustText, ghinErrorKey, ghinFor, ghinHistoryDue, ghinScoreCounts, ghinScoreRows, ghinScoreStats, ghinStale, ghinVisibleTo,
} from '@ubgolf/core/ghin';
import { teeWanted } from '@ubgolf/core/ghin-course';
import { soundGhin, soundGhinScores } from '@ubgolf/core/ghin-record';
import { historyLayout, historyMarks, historyNearest, historyPoints } from '@ubgolf/core/index-history';
import { profileCounts, soundViewer } from '@ubgolf/core/member-profile';
import { memberSinceYear } from '../account/account-model.ts';
import { briefMonth, type Lang } from '../i18n/dates.ts';
import type { Key } from '../i18n/index.ts';
import { MARK, TERM, formatHandicapIndex, formatWholeHandicap } from '../i18n/marks.ts';
import type { T } from '../play/list-model.ts';
import { initials, shortName } from '../play/names.ts';

// ---- Who the page is of ----

/** The member as the page reads them (member-profile.js: soundViewer). */
export type Viewer = {
  id: string;
  firstName: string; lastName: string; username: string; name: string; fullName: string;
  gender: 'male' | 'female' | '';
  /** The digits of their GHIN® number, or ''. */
  ghinNumber: string;
  role: string;
  createdAt: number | null;
  communities: string[];
};

/**
 * The member from their record. `id` is who the phone is signed in as —
 * never what the record says of itself. A record that is no record reads
 * as a member with nothing to their name.
 */
export const readViewer = (record: unknown, id: string): Viewer => soundViewer(record, id) as Viewer;

/**
 * Whether the page shows this member what GHIN® said of them: GHIN® is on
 * trial behind one switch for V1 and the app (@ubgolf/core/ghin:
 * GHIN_STAGE), and the member has a GHIN® number of their own. Anyone else
 * has the card and the six figures, and no handicap at all: the app works
 * out none.
 */
export const seesGhin = (viewer: Viewer): boolean => ghinVisibleTo(GHIN_STAGE, viewer) && viewer.ghinNumber !== '';

// ---- What GHIN® said, as far as it can be read ----

/** ghin/{id} read soundly (ghin-record.js: soundGhin). */
export type GhinIndex = {
  number?: string; found?: boolean; name?: string;
  hi?: string | number; hiValue?: number; lowHi?: string | number;
  revDate?: string; env?: string; syncedAt?: number;
};
export type GhinScore = {
  date: string; score: number; used: boolean; id?: string; diff?: number; rawDiff?: number; holes?: 9 | 18;
  course?: string; tee?: string; rating?: number; slope?: number; type?: string; pcc?: number; exceptional?: true; penalty?: true;
};
/** ghinScores/{id} read soundly (ghin-record.js: soundGhinScores). */
export type GhinScores = {
  number?: string; env?: string; syncedAt?: number; visibility?: 'everyone' | 'club';
  revision: GhinScore[]; recent: GhinScore[];
  stats?: { count?: number; low?: number; high?: number; average?: number };
  history?: { date: string; hi?: string; value?: number }[];
  message?: string; withheld?: true;
};

/**
 * What has been read of the member at GHIN®: the two records as the
 * database holds them, and what the server answered when it was asked to
 * read GHIN® again — each as it came, undefined where there is none yet.
 */
export type GhinRead = { stored?: { index: unknown; scores: unknown }; askedIndex?: unknown; askedScores?: unknown };

/** Of two readings of one record, the one read from GHIN® later; the second where they are as old. */
function later<R extends { syncedAt?: number }>(a: R | null, b: R | null): R | null {
  if (!a || !b) return a || b;
  return (b.syncedAt ?? 0) >= (a.syncedAt ?? 0) ? b : a;
}

/**
 * A record read soundly, where it is about the GHIN® number the member has
 * now. One read for an earlier number — the member has since corrected it
 * or taken it off — is not theirs any more (ghin.js: ghinFor). The record
 * is read soundly first, so that what stands where its number should is a
 * word before it is compared.
 */
const ownIndex = (viewer: Viewer, raw: unknown) => ghinFor(viewer, soundGhin(raw)) as GhinIndex | null;
const ownScores = (viewer: Viewer, raw: unknown) => ghinFor(viewer, soundGhinScores(raw)) as GhinScores | null;

/**
 * A stored scoring record as the page takes it: one whose scores the server
 * kept back — the record is for the golfer's club only, and the member's
 * number is not proven theirs — is none to an admin, who is answered in
 * full when they ask (V1: mountGhinScores).
 */
const keptScores = (viewer: Viewer, raw: unknown): GhinScores | null => {
  const record = ownScores(viewer, raw);
  return record && record.withheld === true && viewer.role === 'admin' ? null : record;
};

/**
 * What the page shows of the member at GHIN®: of the stored record and the
 * server's answer, the one read from GHIN® later — the answer where they
 * are as old, and for an admin's kept-back record always the answer.
 */
export function ghinKnown(viewer: Viewer, read: GhinRead): { index: GhinIndex | null; scores: GhinScores | null } {
  return {
    index: later(ownIndex(viewer, read.stored?.index), ownIndex(viewer, read.askedIndex)),
    scores: later(keptScores(viewer, read.stored?.scores), ownScores(viewer, read.askedScores)),
  };
}

/**
 * What the server is to be asked for once the stored records are read
 * (V1: renderProfile, mountGhinScores):
 *   `index`  — there is no index stored for the member's number, or it was
 *              read from GHIN® more than a day ago;
 *   `scores` — the same of the scoring record; or it is young and has
 *              scores but no history of the index, and was not asked for
 *              that within the last ten minutes (`historyAskedAt`, ms):
 *              `forHistory` says that this is why.
 */
export function ghinDue(viewer: Viewer, stored: { index: unknown; scores: unknown }, now: number, historyAskedAt = 0): {
  index: boolean; scores: boolean; forHistory: boolean;
} {
  const record = keptScores(viewer, stored.scores);
  const stale = ghinStale(record, now) as boolean;
  const forHistory = !stale && (ghinHistoryDue(record, historyAskedAt, now) as boolean);
  return { index: ghinStale(ownIndex(viewer, stored.index), now) as boolean, scores: stale || forHistory, forHistory };
}

/**
 * How long a record the server was asked for is not asked for again on a
 * page that stays open (ms). GHIN®'s own figures change once a night; a
 * member who wants it sooner presses «Дахин оролдох» or comes back to the
 * app, and each of those is a visit of its own.
 */
export const ASK_AGAIN_MS = 10 * 60 * 1000;

/**
 * Whether the server may be asked for a record now, on a page that asked
 * for it at `askedAt` (ms; 0: not yet on this visit). A phone's clock can
 * be set back: what counts is how far apart the two moments are.
 */
export function mayAskAgain(askedAt: number, now: number): boolean {
  return !askedAt || Math.abs(now - askedAt) >= ASK_AGAIN_MS;
}

// ---- The page ----

/** The asking of the server for one record: not on its way, on its way, or refused — with the refusal. */
export type Ask = { state: 'idle' } | { state: 'asking' } | { state: 'failed'; why: unknown };

/**
 * Where the reading of GHIN® stands for the page:
 * `stored` — the two records the database holds are on their way and none
 * was read before ('reading'), they have been read ('read'), or they could
 * not be and none was read before ('failed'); `index` and `scores` are
 * ghinKnown(); `indexAsk` and `scoresAsk` are the asking for each.
 */
export type GhinState = {
  stored: 'reading' | 'read' | 'failed';
  index: GhinIndex | null;
  scores: GhinScores | null;
  indexAsk: Ask;
  scoresAsk: Ask;
};

export type Card = {
  /** «БТ»: the square beside the name. */
  initials: string;
  /** «Б. Тэмүүлэн». */
  name: string;
  /** «2026 оноос гишүүн · Эрэгтэй», or '' where the record says neither. */
  line: string;
};

export type IndexTile = {
  /** «Handicap Index®». */
  title: string;
  /** «GHIN® · Б. Тэмүүлэн · 2027.05.10»: whose index it is at GHIN® and when it was revised — or what the page waits for, or why there is none. */
  sub: string;
  /** `sub` says that the asking was refused: it can be asked again. */
  failed: boolean;
  /** «14.2», «+1.2», «12.3M», «NH»; «—» where there is none. */
  index: string;
  /** The three figures under it; none where there is no index to say them of. */
  cells: { key: 'low' | 'last' | 'counted'; label: string; value: string }[];
  /** «Туршилтын өгөгдөл: өнөөдрийн тоо биш», or '' for today's data. */
  trial: string;
  /** What a screen reader says of the card's head. */
  said: string;
};

export type CourseTee = {
  key: string;
  /** The tee's colour: «Black». */
  name: string;
  /** The Course Handicap™ from it: «18», «+2». */
  strokes: string;
  /** Its Course Rating™ and Slope Rating™: «73.8/132». */
  ratings: string;
  said: string;
};
/** The tees of one course rated for the same players; `head` says for whom where the page shows both sets, else ''. */
export type CourseGroup = { key: 'own' | 'men' | 'women'; head: string; tees: CourseTee[] };
export type CourseLine = { key: string; name: string; par: string; groups: CourseGroup[] };
export type CourseTile = { title: string; sub: string; courses: CourseLine[]; legend: string; trial: boolean };

export type ScoreTag = { key: 'new' | 'exceptional' | 'penalty'; label: string; said: string };
export type ScoreRow = {
  key: string;
  score: string;
  /** The course as GHIN® names it, «—» where it does not. */
  course: string;
  /** «2027.05.09 · White · 69.4/127». */
  meta: string;
  tags: ScoreTag[];
  /** The Score Differential™: «16.4», «—» where GHIN® gave none. */
  diff: string;
  /** The index is the average of this score and the others marked so. */
  used: boolean;
  /** By how much the differential was adjusted: «−1.0», or ''. */
  adjust: string;
  said: string;
};
export type ScoresTile = {
  title: string;
  trial: boolean;
  /** 'list': there are scores. Otherwise `words` stands in their place: GHIN® is being read, could not be, or has none to show. */
  state: 'list' | 'reading' | 'failed' | 'empty';
  words: string;
  /** «Сүүлийн 20 онооны шилдэг 8 нь тооцогдсон.» */
  sub: string;
  stats: { key: 'average' | 'best' | 'worst'; label: string; value: string }[];
  /** The columns' names: the score, the day and the course, the differential. */
  head: [string, string, string];
  /** The rows that are shown: the first eight, or all of them. */
  rows: ScoreRow[];
  /** «Бүгдийг харах (20)» or «Хураах»; null where eight rows hold them all. */
  more: { label: string; open: boolean } | null;
  legend: string;
};

/** One time the index changed (index-history.js: historyPoints). */
export type HistoryPoint = { date: string; hi: string; value: number | null; at: number };
export type HistoryTile = {
  title: string;
  /** «GHIN · 2026.05.20 – 2027.05.10 · 9 өөрчлөлт». */
  sub: string;
  trial: boolean;
  /** The chart in words, for a screen reader: the index now, the lowest and the highest. */
  about: string;
  /** Oldest first: what the chart is drawn from (historyChart). */
  points: HistoryPoint[];
  /** When the record was read from GHIN® (ms): the line runs on to that day. */
  until: number | undefined;
  /** «Жагсаалтаар харах · 9». */
  listLabel: string;
  /** Every change, the latest first. */
  list: { key: string; day: string; index: string }[];
};

export type StatCell = { key: 'games' | 'followers' | 'following' | 'created' | 'invited' | 'circles'; label: string; value: string; said: string };

export type GhinPart =
  /** The stored records are on their way, and nothing was read before. */
  | { state: 'reading'; title: string }
  /** They could not be read, and nothing was read before. */
  | { state: 'failed'; title: string; words: string }
  | { state: 'read'; index: IndexTile; courses: CourseTile | null; scores: ScoresTile; history: HistoryTile | null };

export type ProfilePage = {
  card: Card;
  /** null for a member who is not shown GHIN®. */
  ghin: GhinPart | null;
  stats: { title: string; cells: StatCell[] };
};

// So many scores are shown before «Бүгдийг харах».
export const FIRST_SCORES = 8;
// The sign of a figure there is none of.
const NONE = '—';

/** «2027-05-10» → «2027.05.10»: a day as the page writes one, the same in both languages. */
const dotted = (day: string | undefined) => (day ? day.replace(/-/g, '.') : '');
const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
/** A count as it is written: «34», «1,204». */
const many = (n: number) => n.toLocaleString('en-US');

/**
 * The marks of one page: each is written in full, with its symbol, where
 * the page first names it, and bare after that (docs/handicap-terms.md,
 * rule 1). A page is put together from its top down, so the first asking
 * for a mark is its first mention.
 */
function marksOf() {
  const named = new Set<string>();
  return (name: keyof typeof TERM): string => {
    if (named.has(name)) return TERM[name];
    named.add(name);
    return MARK[name];
  };
}
type Marks = ReturnType<typeof marksOf>;

// What a refusal from the GHIN® functions is called on this page (ghin.js: ghinErrorKey names V1's words).
const WHY: Partial<Record<string, Key>> = {
  ghinNotFound: 'pfGhinNoGolfer',
  ghinErrNoNumber: 'pfGhinErrNoNumber',
  ghinErrSignIn: 'pfGhinErrSignIn',
  ghinErrNotEnabled: 'pfGhinErrNotEnabled',
  svErrNetwork: 'svErrNetwork',
};

// Of the page's words for a refusal, the ones that name GHIN®: only they take the mark.
const NAMES_GHIN: ReadonlySet<Key> = new Set<Key>(['pfGhinNoGolfer', 'pfGhinErrNoNumber', 'pfGhinErrNotEnabled', 'pfGhinErrUnreachable']);

/** Why GHIN® could not be read, in the page's words: anything not known by name is «the connection failed». */
function whyWords(why: unknown, mark: Marks, t: T): string {
  // A refusal names itself by a word (data/functions.ts: FnError). One that holds anything else where its name
  // should stand has no name, and is told by the rest of it: its status, and what kind of failure it is.
  const said = why as { code?: unknown; status?: unknown; name?: unknown } | null | undefined;
  const refusal = said?.code == null || typeof said.code === 'string' ? why : { status: said.status, name: said.name };
  const key = WHY[ghinErrorKey(refusal) as string] ?? 'pfGhinErrUnreachable';
  return NAMES_GHIN.has(key) ? t(key, { ghin: mark('ghin') }) : t(key);
}

function cardOf(viewer: Viewer, now: number, t: T): Card {
  const since = memberSinceYear(viewer, now);
  const gender = viewer.gender === 'female' ? t('genderFemale') : viewer.gender === 'male' ? t('genderMale') : '';
  return {
    initials: initials(viewer),
    name: shortName(viewer),
    line: [since ? t('memberSince', { year: since }) : '', gender].filter(Boolean).join(' · '),
  };
}

function indexTile(ghin: GhinState, mark: Marks, t: T): IndexTile {
  const { index: record, scores } = ghin;
  const title = mark('handicapIndex');
  const found = !!record && record.found !== false;
  // As GHIN® writes it; where the record holds only the number behind it, that number — the one the strokes
  // from each tee are worked out from, so the page says one index throughout.
  const index = found ? formatHandicapIndex(record.hi ?? record.hiValue) : NONE;

  let sub: string;
  let failed = false;
  if (found) sub = [mark('ghin'), record.name, dotted(record.revDate)].filter(Boolean).join(' · ');
  else if (record) sub = t('pfGhinNoGolfer', { ghin: mark('ghin') });
  else if (ghin.indexAsk.state === 'asking') sub = t('pfGhinReading', { ghin: mark('ghin') });
  else if (ghin.indexAsk.state === 'failed') { sub = whyWords(ghin.indexAsk.why, mark, t); failed = true; }
  else sub = t('pfGhinNothing', { ghin: mark('ghin') });

  const rows = ghinScoreRows(scores) as { score: number }[];
  const counts = ghinScoreCounts(scores) as { revision: number; used: number };
  const cells: IndexTile['cells'] = found ? [
    { key: 'low', label: MARK.lowHiShort, value: formatHandicapIndex(record.lowHi) },
    { key: 'last', label: t('pfLastScore'), value: rows.length ? String(rows[0].score) : NONE },
    { key: 'counted', label: t('pfCounted'), value: counts.revision > 0 ? `${counts.used} / ${counts.revision}` : NONE },
  ] : [];

  return {
    title, sub, failed, index, cells,
    trial: (record?.env || scores?.env) === 'staging' ? t('ghinTrial') : '',
    said: `${title}: ${index}`,
  };
}

type RatedTee = { key: string; rating: number; slope: number; strokes: number };

function courseTile(viewer: Viewer, record: GhinIndex | null, mark: Marks, t: T): CourseTile | null {
  if (!record || record.found === false) return null;
  const courses = courseHandicaps(record.hiValue, viewer.gender) as { key: string; name: string; par: number; tees: RatedTee[] }[];
  if (!courses.length) return null;

  const title = mark('courseHandicap');
  const sub = t('pfCourseSub', { index: mark('handicapIndex'), hi: formatHandicapIndex(record.hi ?? record.hiValue) });
  const legend = `${mark('courseHandicap')} = ${MARK.hiShort} × ${mark('slopeRating')} ÷ 113 + (${mark('courseRating')} − par)`;

  const teeOf = (tee: RatedTee): CourseTee => {
    const name = capital(teeWanted(tee.key).word as string);
    const strokes = formatWholeHandicap(tee.strokes);
    // A Course Rating™ to one decimal place, a Slope Rating™ whole (docs/handicap-terms.md, rule 6).
    const rating = tee.rating.toFixed(1);
    return {
      key: tee.key, name, strokes, ratings: `${rating}/${tee.slope}`,
      said: `${name}: ${TERM.courseHandicap} ${strokes}, ${TERM.courseRating} ${rating}, ${TERM.slopeRating} ${tee.slope}`,
    };
  };
  // A member whose record says which ratings are theirs is shown those tees and no heading; one whose record does not,
  // both sets, each under whose it is — the tee itself is named by its colour either way.
  const groupsOf = (tees: RatedTee[]): CourseGroup[] => {
    if (viewer.gender) return [{ key: 'own', head: '', tees: tees.map(teeOf) }];
    const women = (tee: RatedTee) => (teeWanted(tee.key).gender as string) === 'F';
    const sets: CourseGroup[] = [
      { key: 'men', head: t('ratingForMen'), tees: tees.filter(tee => !women(tee)).map(teeOf) },
      { key: 'women', head: t('ratingForWomen'), tees: tees.filter(women).map(teeOf) },
    ];
    return sets.filter(set => set.tees.length > 0);
  };

  return {
    title, sub, legend,
    trial: record.env === 'staging',
    courses: courses.map(c => ({ key: c.key, name: c.name, par: t('tnParN', { n: c.par }), groups: groupsOf(c.tees) })),
  };
}

type ShownScore = GhinScore & { pending: boolean };

/**
 * A Score Differential™ as the page writes one: to one decimal place, and one below nought — a round better
 * than its tees are rated — with a true minus before it, as the adjustment beside it has. Nought has no sign,
 * however it comes to be written «0.0». '' where GHIN® gave none.
 */
function diffText(diff: number | undefined): string {
  if (diff === undefined) return '';
  const figures = Math.abs(diff).toFixed(1);
  return `${diff < 0 && figures !== '0.0' ? '−' : ''}${figures}`;
}

function scoreRow(s: ShownScore, i: number, t: T): ScoreRow {
  const meta = [
    dotted(s.date),
    s.tee,
    s.rating !== undefined && s.slope !== undefined ? `${s.rating.toFixed(1)}/${s.slope}` : '',
    s.holes === 9 ? t('holes9') : '',
    s.type,
    s.pcc ? `PCC ${s.pcc > 0 ? '+' : '−'}${Math.abs(s.pcc)}` : '',
  ].filter(Boolean).join(' · ');
  // What marks a score out, as GHIN's own app does: new, exceptional (E), a penalty score (P).
  const tags: ScoreTag[] = [];
  if (s.pending) tags.push({ key: 'new', label: t('pfScoreNew'), said: t('pfScoreNew') });
  if (s.exceptional) tags.push({ key: 'exceptional', label: 'E', said: t('pfExceptional') });
  if (s.penalty) tags.push({ key: 'penalty', label: 'P', said: t('pfPenalty') });
  const diff = diffText(s.diff) || NONE;
  const adjust = ghinAdjustText(s) as string;
  const course = s.course || NONE;
  return {
    key: `${s.pending ? 'n' : 'r'}${i}`,
    score: String(s.score), course, meta, tags, diff, used: s.used, adjust,
    said: [
      String(s.score), s.course, meta,
      diff === NONE ? '' : `${TERM.scoreDifferential} ${diff}`,
      s.used ? t('pfCounted') : '',
      ...tags.map(tag => tag.said),
      adjust ? t('pfAdjusted', { by: adjust, raw: diffText(s.rawDiff) }) : '',
    ].filter(Boolean).join(', '),
  };
}

/** An average to one decimal place; a best or a worst score whole, as a score is. */
const averageText = (n: number) => (Math.round(n * 10) / 10).toFixed(1);
const scoreText = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

function scoresTile(ghin: GhinState, mark: Marks, t: T, open: boolean): ScoresTile {
  const record = ghin.scores;
  const tile: ScoresTile = {
    title: t('pfScoresTitle'), trial: record?.env === 'staging', state: 'empty', words: '', sub: '', stats: [],
    head: [t('pfColScore'), t('pfColWhere'), MARK.diffShort], rows: [], more: null, legend: '',
  };
  const rows = ghinScoreRows(record) as ShownScore[];
  if (!record) {
    if (ghin.scoresAsk.state === 'asking') return { ...tile, state: 'reading', words: t('pfGhinReading', { ghin: mark('ghin') }) };
    if (ghin.scoresAsk.state === 'failed') return { ...tile, state: 'failed', words: whyWords(ghin.scoresAsk.why, mark, t) };
    return { ...tile, words: t('pfScoresNone') };
  }
  if (!rows.length) {
    // In GHIN's own words where it gave any. A record whose scores the server kept back says why.
    return { ...tile, words: record.message || (record.withheld === true ? t('pfScoresUnproven', { ghin: mark('ghin') }) : t('pfScoresNone')) };
  }

  const n = ghinScoreCounts(record) as { revision: number; used: number; pending: number };
  const sub = [
    n.revision > 0 ? (n.used > 0 ? t('pfScoresSub', { n: n.revision, used: n.used }) : t('pfScoresNoneCounted', { n: n.revision })) : '',
    n.pending === 1 ? t('pfScoresWaitingOne') : n.pending > 1 ? t('pfScoresWaitingN', { n: n.pending }) : '',
  ].filter(Boolean).join(' ');
  const st = ghinScoreStats(record) as { average: number; low: number; high: number } | null;
  const shown = open ? rows : rows.slice(0, FIRST_SCORES);
  return {
    ...tile,
    state: 'list',
    sub,
    stats: st ? [
      { key: 'average', label: t('pfStatAverage'), value: averageText(st.average) },
      { key: 'best', label: t('pfStatBest'), value: scoreText(st.low) },
      { key: 'worst', label: t('pfStatWorst'), value: scoreText(st.high) },
    ] : [],
    rows: shown.map((s, i) => scoreRow(s, i, t)),
    more: rows.length > FIRST_SCORES ? { open, label: open ? t('pfScoresLess') : t('pfScoresAll', { n: rows.length }) } : null,
    legend: t('pfLegendCounted', { index: mark('handicapIndex') }),
  };
}

function historyTile(record: GhinScores | null, mark: Marks, t: T): HistoryTile | null {
  if (!record) return null;
  const points = historyPoints(record) as HistoryPoint[];
  // Fewer than two numbers, or no time between them: there is nothing to draw, and no tile.
  if (!historyLayout(points, { until: record.syncedAt })) return null;
  const m = historyMarks(points) as unknown as { low: number | null; high: number | null };
  const written = (i: number | null) => (i === null ? NONE : formatHandicapIndex(points[i].hi));
  const latest = points[points.length - 1];
  const title = t('pfHistTitle', { index: mark('handicapIndex') });
  return {
    title,
    sub: t('pfHistSub', { ghin: mark('ghin'), from: dotted(points[0].date), to: dotted(latest.date), n: points.length }),
    trial: record.env === 'staging',
    // The latest revision is what the index is now — a number, or none («NH»).
    about: t('pfHistAbout', {
      index: TERM.handicapIndex, now: formatHandicapIndex(latest.hi), low: written(m.low), high: written(m.high),
    }),
    points,
    until: record.syncedAt,
    listLabel: t('pfHistList', { n: points.length }),
    list: points.map((p, i) => ({ key: String(i), day: dotted(p.date), index: formatHandicapIndex(p.hi) })).reverse(),
  };
}

function statsOf(viewer: Viewer, games: unknown, follows: unknown, followers: unknown, t: T): StatCell[] {
  const counts = profileCounts({ viewer, games, follows, followers }) as Record<StatCell['key'], number | null>;
  const cell = (key: StatCell['key'], label: string): StatCell => {
    const n = counts[key];
    // A figure that is not known yet is not written as nought.
    return n === null ? { key, label, value: NONE, said: label } : { key, label, value: many(n), said: `${label} ${many(n)}` };
  };
  return [
    cell('games', t('pfStGames')), cell('followers', t('pfStFollowers')), cell('following', t('pfStFollowing')),
    cell('created', t('pfStCreated')), cell('invited', t('pfStInvited')), cell('circles', t('pfStCircles')),
  ];
}

/**
 * The page. `ghin` is where the reading of GHIN® stands — it is looked at
 * only for a member who is shown GHIN®. `games` is every game as the
 * database hands them over, a list, and `follows` and `followers` the
 * member's own maps of who follows whom: each null until it is read.
 * `open`: the scores are unfolded.
 */
export function profilePage({ viewer, ghin, games, follows, followers, now, t, open }: {
  viewer: Viewer; ghin: GhinState; games: unknown; follows: unknown; followers: unknown; now: number; t: T; open: boolean;
}): ProfilePage {
  const card = cardOf(viewer, now, t);
  const stats = { title: t('pfStats'), cells: statsOf(viewer, games, follows, followers, t) };
  if (!seesGhin(viewer)) return { card, ghin: null, stats };

  // From the top of the page down: a mark's first mention is where it is first asked for.
  const mark = marksOf();
  if (ghin.stored !== 'read') {
    const title = mark('handicapIndex');
    return { card, stats, ghin: ghin.stored === 'reading' ? { state: 'reading', title } : { state: 'failed', title, words: t('mbIndexFailed', { index: mark('handicapIndex') }) } };
  }
  const index = indexTile(ghin, mark, t);
  const courses = courseTile(viewer, ghin.index, mark, t);
  const scores = scoresTile(ghin, mark, t, open);
  const history = historyTile(ghin.scores, mark, t);
  return { card, stats, ghin: { state: 'read', index, courses, scores, history } };
}

// ---- The chart ----

/** How tall the chart is drawn, as the design has it. */
export const CHART_HEIGHT = 120;

export type Anchor = 'start' | 'middle' | 'end';
export type ChartLabel = { x: number; y: number; text: string; anchor: Anchor };
export type Chart = {
  width: number; height: number;
  /** The plot's frame. */
  left: number; right: number; top: number; bottom: number;
  /** The step line, broken where there was no index. */
  path: string;
  /** Round numbers down the side, each with a line across. */
  grid: { y: number; text: string }[];
  /** What is named under the chart: months — a year where one begins — or, for too short a time, its first day and its last. */
  ticks: { x: number; text: string; anchor: Anchor }[];
  /** The highest and the lowest of the year, where each is not also the index now: a dot, and what is written at it. */
  high: ChartLabel & { dotY: number } | null;
  low: ChartLabel & { dotY: number } | null;
  /** The end of the line: the index now, where there is one. */
  end: { x: number; y: number; text: string } | null;
  /** Every change's place across, and down — null for a time with no index. */
  xs: number[];
  ys: (number | null)[];
  /** What is said of a change when it is pointed at: its index and its day. */
  notes: { index: string; day: string }[];
};

type Layout = {
  width: number; height: number; left: number; right: number; top: number; bottom: number;
  xs: number[]; ys: (number | null)[]; path: string;
  marks: { now: number | null; low: number | null; high: number | null };
  end: { x: number; y: number } | null;
  yTicks: { y: number; text: string }[];
  xTicks: ({ x: number; month: number; year: number } | { x: number; day: string; anchor: Anchor })[];
};

/**
 * The chart at a width (index-history.js: historyLayout, V1's own places to
 * the tenth of a pixel), with its words: the index as the page writes one,
 * a month as the app names one. null where there is nothing to draw.
 */
export function historyChart(history: Pick<HistoryTile, 'points' | 'until'>, width: number, lang: Lang, t: T): Chart | null {
  const points = history.points;
  const L = historyLayout(points, { width, height: CHART_HEIGHT, until: history.until }) as Layout | null;
  if (!L) return null;
  const written = (i: number) => formatHandicapIndex(points[i].hi);
  // Written at a marked point — over the highest, under the lowest — and kept inside the frame.
  const anchorAt = (px: number): Anchor => (px < L.left + 40 ? 'start' : px > L.right - 40 ? 'end' : 'middle');
  const label = (i: number | null, word: string, dy: number) => {
    const y = i === null ? null : L.ys[i];
    if (i === null || y === null) return null;
    return { x: L.xs[i], y: Math.round((y + dy) * 10) / 10, dotY: y, text: `${word} ${written(i)}`, anchor: anchorAt(L.xs[i]) };
  };
  return {
    width: L.width, height: L.height, left: L.left, right: L.right, top: L.top, bottom: L.bottom,
    path: L.path,
    grid: L.yTicks,
    ticks: L.xTicks.map(k => ('day' in k
      ? { x: k.x, text: k.day, anchor: k.anchor }
      : { x: k.x, text: k.month === 1 ? String(k.year) : briefMonth(k.month, lang), anchor: 'middle' as const })),
    high: label(L.marks.high, t('pfHistHigh'), -10),
    low: label(L.marks.low, t('pfHistLow'), 17),
    end: L.end && L.marks.now !== null ? { x: L.end.x, y: L.end.y, text: written(L.marks.now) } : null,
    xs: L.xs,
    ys: L.ys,
    notes: points.map(p => ({ index: formatHandicapIndex(p.hi), day: dotted(p.date) })),
  };
}

/** The change nearest to a place across the chart: its number among the points — the earlier of two as near. */
export const chartNearest = (chart: Pick<Chart, 'xs'>, px: number): number => historyNearest(chart, px) as number;
