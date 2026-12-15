// What a match's score entry (11) shows, worked out from the data alone so it
// can be tested without a phone. Who may enter a match's holes and from when,
// the hole the match is on and the holes that may be opened to correct, what
// a tap on one of the three results writes, what «undo» takes away, the
// changes waiting for the consent of whoever entered a hole and who may
// answer them, and stopping a match for a while are the shared rules
// (@ubgolf/core/match-score), held to V1's page there
// (src/matchplay-score.js). The two sides and how the match stands, the
// letters its holes are marked with and the rows of the other matches are the
// Match Center's (src/play/match-model.ts). This file turns them into what
// the screen draws: the navy head, the standing, a band a change that
// waits, the holes, the three keys, and the cup's score along the bottom edge
// with the matches behind it.
//
// It is worked out in two steps, as a tournament's score entry is (10):
// first the reading (matchReading), then the page (matchScorePage). A press
// (pressOf) is worked out from the tournament as the database last gave it,
// and names what it was made on — the hole, the request, which way a stop
// goes — so that one made on a screen that has just changed does nothing.
//
// What is this screen's own, where V1's page differs, beside what the shared
// rules say of themselves:
//   - the head's time is the match's own tee time, and its session's start
//     only where it has none: V1 writes the session's start, over a match
//     whose own tee time is what its holes wait for;
//   - a hole with a change waiting keeps its result on the strip, beside the
//     mark that says one waits: V1 writes the mark in the result's place;
//   - in a match played off handicap the two handicaps stand under the
//     sides' names, with the strokes the one receives, and a stroke that
//     falls on the hole is on the key of the side it falls to: V1 has a line
//     for each;
//   - the holes are marked with the two teams' own letters, as on the
//     match's page: V1 writes «A» and «W» whatever the teams are called;
//   - the cup's score stands along the bottom edge, where V1 has it over the
//     page, and behind it are the other matches, to read: V1's page has no
//     list of them.
import { answerRequest, matchScoreEntry, matchWrites, pauseMatch, tapHole, undoHole, withdrawRequest } from '@ubgolf/core/match-score';
import { mcScoreboard, mcShelves } from '@ubgolf/core/tournament-match';
import type { Tournament } from '../data/tournaments.ts';
import { dayRange, daysAway, type Lang } from '../i18n/dates.ts';
import type { T } from '../play/list-model.ts';
import {
  MARK_KEY, ctxOf, formatName, legendOf, lettersOf, matchesN, rowOf, scoreLine, scoreOf, sessionLabel, sideName, titleOf,
  type Card, type MatchRow, type MatchScore, type MatchState, type Session, type Side,
} from '../play/match-model.ts';
import type { PageViewer } from '../play/tournament-model.ts';
import { holeMap, type HoleMap } from './tournament-score-model.ts';

// ---- What the shared rules hand over ----

/** What a hole holds: the side that took it, or «h» for a halved one. */
export type Result = Side | 'h';
type CoreHole = { hole: number; no: number; extra: boolean; result: Result | null; status: string; pending: boolean; stroke: boolean; opens: boolean };
type CoreRequest = {
  hole: number; no: number; from: Result | null; to: Result | 'clear'; by: string | null; byName: string;
  mine: boolean; canAnswer: boolean; canApprove: boolean; canWithdraw: boolean;
};
type CoreShelf = { state: MatchState; count: number; chunks: { sid: string; session: Session | null; split: boolean; matches: Card[] }[] };

/** A match's holes as the shared rules read them for whoever enters them: what the page is made from. */
export type Reading = {
  matchId: string; kind: 'cup' | 'singles'; card: Card;
  mayScore: boolean; lock: { ms: number; date: string; time: string } | null;
  holes: number; total: number; done: boolean; dormie: boolean;
  follow: number | null; hole: number | null; stepped: boolean; no: number | null; extra: number;
  par: number | null; si: number | null; current: Result | null; action: 'direct' | 'propose' | null;
  allowance: { hcp: Record<Side, number>; side: Side | null; n: number } | null;
  strokes: Record<Side, number>;
  timeline: CoreHole[]; requests: CoreRequest[];
  can: { enter: boolean; undo: boolean; pause: 'suspend' | 'resume' | null };
};

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const say = (...parts: (string | number | null | undefined | false)[]) => parts.filter(Boolean).join(' · ');

/**
 * The reading: null for a tournament that is not match play, and for a key
 * it has no match under. `hole`: the hole the member stepped back to; left
 * out, the one the match is on.
 */
export function matchReading(tn: Tournament, { viewer, matchId, hole = null, now = Date.now() }: {
  viewer: PageViewer; matchId: string; hole?: number | null; now?: number;
}): Reading | null {
  return matchScoreEntry(tn, { matchId, hole, viewer, now }) as Reading | null;
}

// ---- A press ----

/** A request as its band showed it: what it asks for, and who asks. */
export type Seen = { value: string; by: string | null };

/**
 * A press on the screen, with what it was made on:
 *   result    one of the three keys, and the hole they stood under;
 *   undo      «Сүүлийн нүхийг буцаах», and the hole that was the last;
 *   answer    «Зөвшөөрөх» or «Татгалзах», and the request as its band showed it;
 *   withdraw  «Буцааж авах», the same;
 *   pause     «Түр зогсоох» (suspend) or «Үргэлжлүүлэх».
 */
export type Press =
  | { kind: 'result'; hole: number; value: Result }
  | { kind: 'undo'; hole: number }
  | { kind: 'answer'; hole: number; approve: boolean; seen: Seen }
  | { kind: 'withdraw'; hole: number; seen: Seen }
  | { kind: 'pause'; suspend: boolean };

/** What a press comes to in the database: the places under the match's own, and the line for the log of who entered what (@ubgolf/core/match-score: matchWrites). */
export type Step = { paths: Record<string, unknown>; line: Record<string, unknown> };

/**
 * What a press writes. null where it changes nothing; where the reader
 * enters nothing; and where what it was made on no longer holds — the hole
 * is not one to enter, another hole is the last, the request has gone or
 * another has taken its place, the match is already stopped. Worked out
 * from the tournament as the database last gave it, not from what is drawn.
 */
export function pressOf(tn: Tournament, viewer: PageViewer, matchId: string, press: Press, now = Date.now()): Step | null {
  const at = { matchId, now };
  const write = press.kind === 'result' ? tapHole(tn, viewer, { ...at, hole: press.hole, value: press.value })
    : press.kind === 'undo' ? undoHole(tn, viewer, { ...at, hole: press.hole })
      : press.kind === 'answer' ? answerRequest(tn, viewer, { ...at, hole: press.hole, approve: press.approve, seen: press.seen })
        : press.kind === 'withdraw' ? withdrawRequest(tn, viewer, { ...at, hole: press.hole, seen: press.seen })
          : pauseMatch(tn, viewer, { ...at, suspend: press.suspend });
  return write ? matchWrites(write, at) as Step : null;
}

// ---- The page ----

export type RequestBand = {
  key: string;
  hole: number;
  /** «Засварын хүсэлт · Номин»; «… · Та» over the reader's own. */
  title: string;
  /** «9-р нүх: ТЭНЦСЭН → WELLCOM»; «… → арилгах» for a hole to take away. */
  line: string;
  /**
   * What the reader may do with it: 'answer' approves or refuses; 'refuse'
   * only refuses — the match has moved on, and the change can no longer be
   * entered; 'withdraw' takes their own back; null reads.
   */
  can: 'answer' | 'refuse' | 'withdraw' | null;
  /** Under the line: why it cannot be approved, or that it waits. */
  note: string | null;
  /** The request as shown: what a press on the band names. */
  seen: Seen;
  spoken: string;
};

export type StripCell = {
  key: string;
  /** The place the hole's result is kept under: what a pick steps to. */
  hole: number;
  /** The hole of the course it is played on; «+1» for one past the match's own holes. */
  label: string;
  /** The side that took it, by its letter; «–» for a halved hole; '' for one not played. */
  mark: string;
  won: Result | null;
  /** The hole on the screen. */
  on: boolean;
  /** A change is waiting on it. */
  pending: boolean;
  /** A stroke falls on it. */
  stroke: boolean;
  /** It may be opened: to enter it, or to correct it. */
  opens: boolean;
  spoken: string;
};

export type ResultKey = {
  value: Result;
  /** «ALTAI», «ТЭНЦСЭН»; a player's name in a draw of singles. */
  label: string;
  /** «+1 цох.»: the stroke this side receives on the hole. */
  strokes: string | null;
  /** The result the hole holds. */
  held: boolean;
  spoken: string;
};

/** The other matches, behind the bottom edge: a shelf for what each is doing, as the Match Center lays them out. */
export type MatchesSheet = {
  /** A cup's score, under the title: «ALTAI 3.5 – 2.5 WELLCOM». null in a draw of singles. */
  hint: string | null;
  shelves: {
    key: MatchState;
    /** «Шууд», «Түр зогссон», «Удахгүй», «Дууссан» */
    mark: string;
    /** «5 матч» */
    count: string;
    /** `label`: the session over its matches, in a cup laid out by session. */
    groups: { key: string; label: string | null; matches: MatchRow[] }[];
  }[];
};

type Head = {
  /** The tournament's name; cut short where it is long. */
  name: string;
  /** «7-р матч», «Playoff»: always said whole. */
  where: string;
  /** The two sides and how the match stands; in a match played off handicap, each side's handicap under its name. */
  score: MatchScore;
};

/** Not one of those who may enter this match's holes. */
export type RefusedPage = { state: 'refused' };
/** The match has not teed off: «Матч эхлээгүй байна. Оноо оруулах 13:10-д нээгдэнэ.» */
export type LockedPage = Head & { state: 'locked'; words: string };
export type OpenPage = Head & {
  state: 'open';
  /**
   * «12 / 18»: the hole on the screen of the match's own count; in a decided match, how far it got. null past the
   * match's own holes — a playoff's sudden death has no count to be a part of: «2-р нэмэлт нүх» says where it is.
   */
  count: string | null;
  /** «12-р нүх», the hole of the course; «Дууссан» in a decided match with no hole opened. */
  title: string;
  /** «FOUR-BALL · 13:10 · Пар 5 · SI 2»; «2-р нэмэлт нүх» among them past the match's own holes. */
  facts: string;
  /** The hole on the screen, as the record keeps it: what a key's press names. null in a decided match with none opened. */
  hole: number | null;
  /** The hole of the course on its map, flat and as terrain; null for a course with no map, and in a decided match with no hole opened. */
  map: HoleMap | null;
  /** The last hole counted: what «undo» names. */
  thru: number;
  /** The hole on the screen is one stepped back to. */
  stepped: boolean;
  /** Stopped for a while. */
  suspended: boolean;
  requests: RequestBand[];
  /** The holes in rows of nine. */
  strip: StripCell[][];
  /** The holes that are in, as a screen reader says them: «1 ALTAI, 2 Тэнцсэн». */
  stripSpoken: string;
  /** «A = ALTAI · W = WELLCOM · – = ТЭНЦСЭН»; « · • = нэмэлт цохилттой» where a stroke falls on some hole. */
  legend: string;
  /** The three results for the hole on the screen. null in a decided match with no hole opened. */
  keys: {
    /** «12-р нүх · хэн хожсон бэ?»; «9-р нүх · засаж байна» */
    title: string;
    /** Somebody else entered the hole: a tap asks for their consent, and says so beforehand. */
    hint: string | null;
    list: ResultKey[];
  } | null;
  /** In the keys' place once the match is decided: «Матч дууссан. Засах бол дээрх нүхнүүдээс сонгоно уу.» */
  done: string | null;
  can: { undo: boolean; pause: 'suspend' | 'resume' | null };
  /** «Маркер: матчийн тоглогчид» */
  marker: string;
  /** Along the bottom edge: «САМБАР», «ALTAI 3.5 – 2.5 WELLCOM · 5 матч шууд»; in a draw of singles the matches alone. */
  edge: { title: string; text: string };
  matches: MatchesSheet;
  /**
   * What the keys and a band's buttons act on, each as one word: when it
   * changes — a result came in from another phone, a request was answered —
   * the screen lets them rest a moment, so that a finger already on its way
   * does not land on what has just taken their place.
   */
  rest: { keys: string; requests: string };
};
export type MatchScorePage = RefusedPage | LockedPage | OpenPage;

type PageAsk = { viewer: PageViewer; now?: number; t: T; lang?: Lang };

/** The page of a reading (matchReading). */
export function matchScorePage(tn: Tournament, reading: Reading, { viewer, now = Date.now(), t, lang = 'mn' }: PageAsk): MatchScorePage {
  if (!reading.mayScore) return { state: 'refused' };
  const c = ctxOf(tn, viewer, { t, lang });
  const { card } = reading;

  // The two sides as the match's own page draws them; a match played off handicap says what each side plays off as well.
  const base = scoreOf(card, c);
  const al = reading.allowance;
  const given = (k: Side) => say(al && t('hcpN', { n: al.hcp[k] }), base[k].strokes) || null;
  const dormie = reading.dormie ? t('mpDormie') : null;
  const head: Head = {
    name: text(tn.name) || '—',
    where: titleOf(card, t),
    score: {
      ...base,
      a: { ...base.a, strokes: given('a') },
      b: { ...base.b, strokes: given('b') },
      under: say(base.under, dormie) || null,
      spoken: [base.spoken, dormie].filter(Boolean).join(', '),
    },
  };

  const lock = reading.lock;
  if (lock) {
    // The time alone on the day itself, the day before it on any other (V1: lockedHTML).
    const when = daysAway(lock.date, new Date(now)) === 0 ? lock.time : say(dayRange(lock.date, undefined, lang), lock.time);
    return { ...head, state: 'locked', words: t('mpScoreLocked', { when }) };
  }

  const letters = lettersOf(c);
  const who = (k: Side) => sideName(card, k, c);
  const halved = t('mpHalved');
  const resultWord = (v: Result) => (v === 'h' ? halved.toUpperCase() : who(v));
  /** «9-р нүх»; «8-р нүх (2-р нэмэлт нүх)» past the match's own holes, which go round the same few again. */
  const holeWord = (no: number, hole: number) => {
    const name = t('holeN', { n: no });
    return hole > reading.holes ? `${name} (${t('msExtraN', { n: hole - reading.holes })})` : name;
  };

  const requests = reading.requests.map((q): RequestBand => {
    const can = q.canAnswer ? (q.canApprove ? 'answer' : 'refuse') : q.canWithdraw ? 'withdraw' : null;
    const asker = q.mine ? t('you') : text(q.byName);
    const title = asker ? t('msRequestBy', { name: asker }) : t('msRequest');
    const line = `${holeWord(q.no, q.hole)}: ${q.from ? resultWord(q.from) : '—'} → ${q.to === 'clear' ? t('mpPendingClear') : resultWord(q.to)}`;
    const note = can === 'answer' ? null : can === 'refuse' ? t('msChanged') : q.mine ? t('mpProposeSent') : t('mpPendingWaiting');
    return {
      key: `${q.hole}:${q.to}:${q.by ?? ''}`, hole: q.hole, title, line, can, note,
      seen: { value: q.to, by: q.by },
      spoken: [title, line, note].filter(Boolean).join(', '),
    };
  });

  const cells = reading.timeline.map((row): StripCell => ({
    key: String(row.hole),
    hole: row.hole,
    label: `${row.extra ? '+' : ''}${row.no}`,
    mark: row.result === 'a' || row.result === 'b' ? letters[row.result] : row.result === 'h' ? '–' : '',
    won: row.result,
    on: row.hole === reading.hole,
    pending: row.pending,
    stroke: row.stroke,
    opens: row.opens,
    spoken: [
      holeWord(row.no, row.hole), row.result && (row.result === 'h' ? halved : who(row.result)),
      row.pending && t('msHolePending'), row.stroke && t('msStrokeHole'),
    ].filter(Boolean).join(', '),
  }));
  const strip: StripCell[][] = [];
  for (let i = 0; i < cells.length; i += 9) strip.push(cells.slice(i, i + 9));

  const no = reading.no;
  const keys = reading.can.enter && no !== null ? {
    title: `${t('holeN', { n: no })} · ${t(reading.stepped ? 'mpEditing' : 'msWhoWon')}`,
    hint: reading.action === 'propose' ? t('msAsksConsent') : null,
    list: (['a', 'h', 'b'] as const).map((value): ResultKey => {
      const label = resultWord(value);
      const n = value === 'h' ? 0 : reading.strokes[value];
      const strokes = n > 0 ? t('mpStrokesN', { n }) : null;
      return { value, label, strokes, held: reading.current === value, spoken: [label, strokes].filter(Boolean).join(', ') };
    }),
  } : null;

  // The other matches, and with them what the bottom edge says: a cup's score, and how many matches are out.
  const shelves = mcShelves(tn, viewer, now) as CoreShelf[];
  const live = shelves.find(shelf => shelf.state === 'LIVE')?.count ?? 0;
  const board = mcScoreboard(tn) as { a: { points: number }; b: { points: number } } | null;
  const cup = board ? scoreLine(c.shorts, { a: board.a.points, b: board.b.points }) : null;
  const out = live === 1 ? t('msLiveOne') : live > 1 ? t('msLiveN', { n: live }) : null;

  // The hole on the screen, or how far a decided match got, of the match's own count.
  const at = reading.hole ?? card.thru;

  return {
    ...head,
    state: 'open',
    count: at <= reading.holes ? `${at} / ${reading.holes}` : null,
    title: no !== null ? t('holeN', { n: no }) : t('tagFinished'),
    facts: say(
      formatName(card.format, t), card.teeTime || text(card.session?.startTime),
      reading.extra > 0 && t('msExtraN', { n: reading.extra }),
      reading.par && `${t('par')} ${reading.par}`, reading.si && `SI ${reading.si}`,
    ),
    hole: reading.hole,
    map: holeMap(tn, viewer, no),
    thru: card.thru,
    stepped: reading.stepped,
    suspended: card.state === 'SUSPENDED',
    requests,
    strip,
    stripSpoken: cells.filter(cell => cell.won).map(cell => `${cell.label} ${cell.won === 'h' ? halved : who(cell.won as Side)}`).join(', '),
    legend: cells.some(cell => cell.stroke) ? `${legendOf(card, c)} · • = ${t('msStrokeHole')}` : legendOf(card, c),
    keys,
    done: keys ? null : t('msMatchDone'),
    can: { undo: reading.can.undo, pause: reading.can.pause },
    marker: t('msMarker'),
    edge: { title: t('board'), text: say(cup, out) || matchesN(shelves.reduce((n, shelf) => n + shelf.count, 0), t) },
    matches: {
      hint: cup,
      shelves: shelves.map(shelf => ({
        key: shelf.state,
        mark: t(MARK_KEY[shelf.state]),
        count: matchesN(shelf.count, t),
        groups: shelf.chunks.map((chunk, i) => ({
          key: `${i}:${chunk.sid}`,
          // In a cup laid out by session, the matches that name none — or one that is no longer there — say so.
          label: !chunk.split ? null : chunk.session ? sessionLabel(chunk.session, c) || null : t('mpUngrouped'),
          matches: chunk.matches.map(match => rowOf(match, c)),
        })),
      })),
    },
    rest: {
      keys: [reading.hole, reading.current, reading.action, card.thru, card.state].join('|'),
      requests: requests.map(q => `${q.key}:${q.can ?? 'read'}`).join(','),
    },
  };
}
