// A tournament's own page, apart from any screen: which tabs it has, the
// board with each line's movement since the round before, where the cut
// falls, the member's own way to their card, the draw of a round, the facts
// of the «Мэдээлэл» tab, and the pictures and the address a record may
// carry. V1's page still has its own lines for all of it (src/app.js:
// tnTabsFor, paintTournamentPage, tnForBoard, tnBoards, tnWithDeltas,
// tnThruText, renderTnBoard, renderTnList, tnInfoHTML, tnResultsCardHTML;
// src/tournament-media.js: tnLogo, tnHashtag, tnSponsors, tnGuide;
// src/tournament-results-page.js: hashtagOf; src/media.js: validImageData,
// safeLink); the V2 mobile app's page reads it from here,
// and scripts/test-tournament-page.mjs checks this file against V1's lines
// as they stood on 2026-12-08. Pure: the clock and the viewer are passed in,
// and nothing here words anything — a screen does that.
//
// Where it parts from V1's lines, on purpose (each is said again where it
// happens):
//   - a format, a round count or a handicap that is no such thing is left
//     out, where V1 prints it as it came (tnFacts, tnSchedule);
//   - a cut size that is no count draws no line, where V1's list stops on
//     one below zero (cutEdge);
//   - the field is counted in people (tournament-list.js: tnPlayerCount);
//   - an address is read without the browser's own parser, which a phone
//     does not have whole, and one that is not plainly a site is refused
//     (safeLink).

import {
  SP_HOLES, courseByKey, tnScoring, tnHigherWins, tnIsTeam, tnTeamSize, tnHasDivisions, entryDivision,
  spActive, spHasHcp, spEntries, spMetricFor, spGroupList, spPlayerGroup, spTodayRound, spTeeOffMs, spLocalDate,
} from './strokeplay.js';
import { courseTees } from './courses.js';
import { rankByDivision, activeRound, isRetired } from './tournament-sheet.js';
import { tnKind } from './matchplay.js';
import { tnResult, tnRound, tnPlayerCount } from './tournament-list.js';

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const blank = (v) => v === null || v === undefined || v === '';

// ---- The page ----

/** How many rows of a board are shown before «Цааш үзэх» (V1: TN_PAGE_SIZE). */
export const TN_PAGE_SIZE = 20;

/**
 * The tabs a tournament's page has, in order (V1: tnTabsFor): 'match' for
 * match play; 'board' for everything else, and for match play that carries
 * a board of its own; 'flights' for stroke play once any round is drawn;
 * then 'schedule' and 'info', which every tournament has.
 */
export function tnTabs(tn) {
  const match = tnKind(tn) !== 'stroke';
  const tabs = [];
  if (match) tabs.push('match');
  if (!match || (tn?.entries || []).length) tabs.push('board');
  if (!match && Object.values(tn?.sp?.groups || {}).some(r => r && Object.keys(r).length)) tabs.push('flights');
  tabs.push('schedule', 'info');
  return tabs;
}

/** The key each format is worded by (V1: tnFormatText). */
export const TN_FORMAT_KEYS = {
  stroke: 'fmtStroke', match: 'fmtMatch', ryder: 'fmtRyder',
  scramble: 'fmtScramble', fourball: 'fmtFourball', foursome: 'fmtFoursome',
};

/** A count a record holds, or null where it holds none: nothing, zero, or no number. */
const countOf = (v) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
};

/**
 * What the line under a tournament's name is made of, beside its days (V1:
 * paintTournamentPage). The format by the key it is worded with — or as the
 * record wrote it, when it is none the app knows; a team event's team size;
 * and how long it is: stroke play in holes, the way golfers count it (two
 * rounds are «36 нүх»), anything else in rounds.
 *
 * V1 multiplies whatever the record holds, so rounds that are no number
 * read «NaN нүх» there; here they are left out.
 */
export function tnFacts(tn) {
  const format = typeof tn?.format === 'string' ? tn.format : '';
  const stroke = tnKind(tn) === 'stroke';
  const rounds = countOf(tn?.rounds);
  return {
    format,
    formatKey: own(TN_FORMAT_KEYS, format) ? TN_FORMAT_KEYS[format] : null,
    teamSize: tnIsTeam(tn) ? tnTeamSize(tn) : null,
    holes: stroke && rounds ? rounds * SP_HOLES : null,
    rounds: !stroke && rounds ? rounds : null,
  };
}

// ---- The board ----

/** Whether the board can be read net as well as gross (V1: the «Net» button): somebody in the roster has a handicap — so it is scored in the app — and it is not Stableford, which is played off handicap already. */
export const canNet = (tn) => spHasHcp(tn) && tnScoring(tn) !== 'stableford';

/**
 * The entries the page ranks (V1: tnForBoard): worked out from the strokes
 * each time for a tournament scored in the app — net when the reader asked
 * for it and anybody has a handicap, points where the tournament is played
 * for them — and the saved lines of a record from before that.
 */
export function pageEntries(tn, net = false) {
  if (!spActive(tn)) return tn?.entries;
  return spEntries(tn, spMetricFor(tn, net && spHasHcp(tn) ? 'net' : 'gross'));
}

/**
 * Movement since the round before (V1: tnWithDeltas). Every line carries a
 * score for each round, so ranking the field on the rounds finished before
 * the one being played gives where everybody stood then, with nothing
 * stored: `prevRank`, and `delta`, the places gained. Nothing is added until
 * a second round has a score in it, nor to a line that held no place then or
 * holds none now.
 */
export function withMoves(ranked, higherWins = false) {
  let current = 0;
  ranked.forEach(e => (e.rounds || []).forEach((v, i) => {
    if (!blank(v)) current = Math.max(current, i + 1);
  }));
  if (current < 2) return ranked;

  const prevTotal = (e) => {
    const parts = (e.rounds || []).slice(0, current - 1)
      .filter(v => !blank(v))
      .map(Number).filter(v => !isNaN(v));
    return parts.length ? parts.reduce((a, b) => a + b, 0) : null;
  };
  const prior = ranked.map(e => ({ e, v: prevTotal(e) }))
    .filter(x => x.v !== null && x.e.rank !== Infinity)
    .sort((a, b) => (higherWins ? b.v - a.v : a.v - b.v));

  const prevRank = new Map();
  let pos = 0;
  prior.forEach((x, i) => {
    if (i === 0 || prior[i - 1].v !== x.v) pos = i + 1;
    prevRank.set(x.e, pos);
  });

  return ranked.map(e => {
    const p = prevRank.get(e);
    return p ? { ...e, prevRank: p, delta: p - e.rank } : e;
  });
}

/**
 * The board, or one for each division, each ranked on its own and with its
 * own movement (V1: tnBoards): [{ division, ranked }]. `division` is null on
 * the one board of a tournament that has none.
 */
export function pageBoards(tn, net = false) {
  const higherWins = tnHigherWins(tn);
  return rankByDivision(pageEntries(tn, net), {
    cutAfterRound: tn?.cutAfterRound,
    cutSize: tn?.cutSize,
    higherWins,
  }).map(board => ({ division: board.division, ranked: withMoves(board.entries, higherWins) }));
}

/**
 * How far round a line is, as a board writes it (V1: tnThruText). A line
 * that withdrew or was disqualified says so. Otherwise it only means
 * something while a round is being played: a tournament that is over is all
 * «F», and one still to come has nothing to show.
 */
export function thruText(entry, state) {
  if (isRetired(entry?.status)) return String(entry.status).toUpperCase();
  if (state === 'final') return 'F';
  if (state === 'live') return entry?.thru || '–';
  return '–';
}

/**
 * Where the cut falls while it is still ahead (V1: renderTnList, cutBubble):
 * the last line that would make it as the board stands — everybody level
 * with the one holding the last place makes it too — so the line can be
 * drawn under it on the day it matters. null once the cut has been made (the
 * lines that missed it say so themselves), on a tournament with no cut, and
 * while no more are in play than the cut lets through.
 *
 * Each board has its own cut and its own idea of the round it is in: the men
 * can be into round two with their cut made while the women finish round one.
 *
 * A cut size that is no count — nothing, a word, zero or less — draws no
 * line, and a part of a place is not a place («2.9» is two). For a size
 * below zero V1's list goes on to read a line that is not there, and stops.
 */
export function cutEdge(board, tn) {
  const size = Math.floor(Number(tn?.cutSize)) || 0;
  const ranked = board?.ranked || [];
  const round = activeRound(ranked, tn?.currentRound);
  if (size <= 0 || !(Number(tn?.cutAfterRound) >= round)) return null;
  const inPlay = ranked.filter(e => e.rank !== Infinity);
  if (inPlay.length <= size) return null;
  const edge = Number(inPlay[size - 1].total);
  let last = size - 1;
  while (last + 1 < inPlay.length && Number(inPlay[last + 1].total) === edge) last++;
  return inPlay[last];
}

/**
 * Whether the page has results to lead to (V1: tnResultsCardHTML): once
 * there is somebody to name — a leader, a winner — or once the tournament is
 * over; never for one still to come, which names nobody (tnResult).
 */
export const hasResults = (tn, state) => state === 'final' || !!tnResult(tn, state);

/** Whether a member can ask to be told of a tournament's news (V1: the bell): not once it is over, which has nothing left to announce. */
export const canSubscribe = (state) => state !== 'final';

// ---- The member's own card ----

/**
 * The roster entry that is this member, in a tournament scored in the app
 * (V1: renderTnBoard, myPid): the one kept under their id, or an older one
 * that carries it. null for anybody else, and for a record with no roster.
 */
export function playerId(tn, userId) {
  if (!userId || !spActive(tn)) return null;
  const players = tn.sp.players;
  return Object.keys(players).find(pid => pid === userId || players[pid]?.userId === userId) || null;
}

/**
 * The member's way to their card (V1: renderTnBoard, myCardHref and
 * myTeeWait): the round whose day it is, their flight in it when the round
 * is drawn — the card is the flight's then, otherwise their own — and
 * `opensAt`: the moment the flight tees off, while that is still ahead. Until
 * then the way waits, and shows the tee time. A flight with no tee time, and
 * a tournament with no first day, wait for nothing.
 *
 * null for a member who is not playing.
 */
export function scoreDoor(tn, userId, now = Date.now()) {
  const pid = playerId(tn, userId);
  if (!pid) return null;
  const round = spTodayRound(tn, tnRound(tn), spLocalDate(now));
  const gid = spPlayerGroup(tn.sp.players, pid, round);
  const teeTime = gid ? tn.sp?.groups?.[round]?.[gid]?.teeTime : null;
  const tee = teeTime ? spTeeOffMs(tn, round, teeTime) : null;
  const waits = tee !== null && now < tee;
  return { pid, round, gid: gid || null, teeTime: waits ? teeTime : null, opensAt: waits ? tee : null };
}

// ---- The draw ----

/** How many rounds a page counts (V1: renderTnBoard, roundCount): the tournament's own for one scored in the app, one for any other. */
const roundCount = (tn) => (spActive(tn) ? Math.max(1, Number(tn?.rounds) || 1) : 1);

/** The rounds that have flights drawn, in order (V1: renderTnBoard, drawnRounds). */
export function drawnRounds(tn) {
  return Array.from({ length: roundCount(tn) }, (_, i) => i + 1).filter(r => spGroupList(tn, r).length);
}

/**
 * The round the «Хуваарь» tab shows (V1: schedRound): the one the reader
 * chose, while the tournament has that many; otherwise the round whose day
 * it is.
 */
export function scheduleRound(tn, chosen, now = Date.now()) {
  if (!spActive(tn)) return 1;
  const want = Number(chosen);
  if (want >= 1 && want <= roundCount(tn)) return want;
  return spTodayRound(tn, tnRound(tn), spLocalDate(now));
}

/**
 * A round's draw as the «Хуваарь» tab reads it (V1: renderTnBoard): every
 * flight in the draw's own order with its number, tee time and start hole,
 * who is in it, whether it is the member's own, and whether this reader may
 * open its card — the flight's own players, and the officials the rules let
 * in. `hasHole`: some flight names a start hole (a shotgun), so the column
 * is worth having.
 *
 * A flight is one division as a rule — the draw keeps them apart — and then
 * carries the one `division`; a flight mixed by hand names each player's
 * instead.
 *
 * `hcp` is the handicap the roster holds, when it holds a number. V1 prints
 * the brackets for an empty one as well.
 *
 * @param {{ id?: string, role?: string }|null|undefined} viewer
 */
export function tnSchedule(tn, round, viewer) {
  const groups = spActive(tn) ? spGroupList(tn, round) : [];
  const players = tn?.sp?.players || {};
  const me = playerId(tn, viewer?.id);
  const myGid = me ? spPlayerGroup(players, me, round) : null;
  const official = !!viewer && (viewer.role === 'admin' || viewer.role === 'marshal');
  const divided = tnHasDivisions(tn);
  return {
    hasHole: groups.some(g => g.startHole),
    groups: groups.map((g) => {
      const pids = Object.keys(g.players || {});
      const divisions = divided ? [...new Set(pids.map(pid => entryDivision(players, pid)))] : [];
      return {
        gid: g.gid,
        number: g.number ?? null,
        teeTime: g.teeTime || '',
        startHole: g.startHole || null,
        mine: g.gid === myGid,
        canOpen: !!viewer && (official || !!(me && g.players?.[me])),
        division: divisions.length === 1 ? divisions[0] : null,
        players: pids.map((pid) => {
          const p = players[pid] || {};
          return {
            pid,
            name: p.name || pid,
            hcp: !blank(p.hcp) && Number.isFinite(Number(p.hcp)) ? Number(p.hcp) : null,
            division: divisions.length > 1 ? entryDivision(players, pid) : null,
          };
        }),
      };
    }),
  };
}

// ---- The facts ----

/**
 * What the «Мэдээлэл» tab says, as facts for a screen to word (V1:
 * tnInfoHTML). The same for every kind: where, when, the course and its tee,
 * PAR, then what the kind adds — holes, the scoring and the cut for stroke
 * play, the team's size for a team event — and how many play.
 *
 * A tee is its name from the course list and its numbers — the tournament's
 * own where it has them, the ones it is played off whatever the list says
 * now. `womenTee` is null unless the field is divided; divided with no tee of
 * their own, the women play the main one: `{ same: true }`.
 *
 * The field is counted in people (tournament-list.js: tnPlayerCount); V1
 * counts a team as one more player.
 */
export function tnInfo(tn) {
  const stroke = tnKind(tn) === 'stroke';
  const tees = courseTees(tn?.course);
  const teeOf = (key, rating, slope) => {
    const listed = tees.find(x => x.key === key) || null;
    const itsOwn = !!(rating && slope);
    const out = {
      label: listed?.label || '',
      rating: itsOwn ? rating : listed ? listed.rating : null,
      slope: itsOwn ? slope : listed ? listed.slope : null,
    };
    return out.label || (out.rating && out.slope) ? out : null;
  };
  const womenListed = tees.find(x => x.key === tn?.womenTee) || null;
  return {
    venue: tn?.venue || '',
    city: tn?.city || '',
    startDate: tn?.startDate || '',
    endDate: tn?.endDate || '',
    ...tnFacts(tn),
    course: courseByKey(tn?.course)?.name || '',
    tee: teeOf(tn?.tee, tn?.rating, tn?.slope),
    womenTee: !tnHasDivisions(tn) ? null
      : (womenListed && teeOf(tn?.womenTee, tn?.womenRating, tn?.womenSlope)) || { same: true },
    par: blank(tn?.par) ? null : tn.par,
    scoring: stroke ? tnScoring(tn) : null,
    cut: tn?.cutAfterRound ? { round: tn.cutAfterRound, size: tn.cutSize || null } : null,
    divided: tnHasDivisions(tn),
    players: tnPlayerCount(tn) || countOf(tn?.maxPlayers),
    description: typeof tn?.description === 'string' ? tn.description : '',
    updatedAt: countOf(tn?.updatedAt),
  };
}

// ---- Pictures and addresses a record carries ----

/**
 * A picture a screen will draw: an image written out as a data URI, and
 * nothing else (V1: media.js, validImageData). The records are an admin's to
 * edit by hand, so what is read is tested as well as what is saved.
 */
export const validImageData = (v) =>
  typeof v === 'string'
  && /^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(v);

/**
 * An address an admin typed for a partner, as one that can be opened: http
 * or https, or null (V1: media.js, safeLink). One typed without the scheme
 * («golf.mn/open») is read as https.
 *
 * V1 hands the text to the browser's own parser; a phone does not have that
 * whole, so this reads it by its letters, and hands it back as it was typed:
 * the scheme in small letters, and a space or a letter that is not Latin
 * after the site's name written the way a browser sends it. It is the
 * stricter of the two. Where V1 takes «mailto:a@b.mn» for a site called
 * b.mn, here an address is refused that names another scheme, carries a name
 * and a password, has a backslash in it (one parser takes it for a slash,
 * another for a letter of the name), or whose site is not a name with a dot
 * in it: letters, digits, «-» and «_», the last part with a letter and no
 * number in any writing («0x1f»), since a site given in numbers is not one
 * an organiser types. What comes out is an address to try, not one that is
 * known to answer.
 */
const SITE = /^(?:[\p{L}\p{N}_-]+\.)+(?=[^.:]*\p{L})(?!0x[0-9a-f]*\.?(?::|$))[\p{L}\p{N}_-]+\.?(?::(\d{1,5}))?$/iu;

export function safeLink(v) {
  // A space inside an address is written as a browser would send it; any other gap (a line break) is no address.
  const s = String(v || '').trim().replace(/ /g, '%20');
  if (!s || /[\s\\\u0000-\u001f\u007f]/.test(s)) return null;
  const typed = /^(https?):\/\/(.*)$/i.exec(s);
  // A «://» behind anything else is another scheme's, or a second address inside one typed without its own.
  if (!typed && s.includes('://')) return null;
  // What stands before the first «/», «?» or «#» is the site. A colon in it is a port's («golf.mn:8080»), so
  // «mailto:…», «tel:…» and «javascript:…» are no site: what follows their colon is no port.
  const [, site, rest] = /^([^/?#]*)(.*)$/.exec(typed ? typed[2] : s);
  const named = SITE.exec(site);
  if (!named || Number(named[1] || 0) > 65535) return null;
  try {
    return `${typed ? typed[1].toLowerCase() : 'https'}://${site}${rest.replace(/[^\u0000-\u007f]+/g, encodeURIComponent)}`;
  } catch (_) {
    return null;   // half a letter (a surrogate with no pair) is no address
  }
}

/** The most partners a page shows (V1: tournament-media.js, MAX_SPONSORS). */
export const MAX_SPONSORS = 12;

/** The tournament's own mark, or null (V1: tnLogo). */
export const tnLogo = (tn) => (validImageData(tn?.logo) ? tn.logo : null);

/**
 * The hashtags a shared result carries (V1: tnHashtag, and hashtagOf on the
 * page of results): the organiser's own line where the tournament has one,
 * and otherwise «#UBGolf» with one made of the letters and the figures of
 * its name — «#UBGolf #MCup2026».
 */
export function tnHashtags(tn) {
  const line = String(tn?.hashtag || '').trim();
  if (line) return line;
  const slug = String(tn?.name || '').replace(/[^\p{L}\p{N}]+/gu, '');
  return `#UBGolf${slug ? ` #${slug}` : ''}`;
}

/**
 * The partner organisations, in the organiser's order (V1: tnSponsors): each
 * its name, its mark when that is a picture, and its address when that can
 * be opened. One with neither a name nor a mark is left out. The database
 * hands a list back as a list while nothing was taken out of it, and as an
 * object after: both are read.
 */
export function tnSponsors(tn) {
  const raw = Array.isArray(tn?.sponsors) ? tn.sponsors : Object.values(tn?.sponsors || {});
  return raw
    .filter(Boolean)
    .map(s => ({
      name: String(s.name || '').trim(),
      logo: validImageData(s.logo) ? s.logo : null,
      link: safeLink(s.link),
    }))
    .filter(s => s.logo || s.name)
    .slice(0, MAX_SPONSORS);
}

/** The tournament's «Удирдамж»: its text, a picture of it, or both; null when it has neither (V1: tnGuide). */
export function tnGuide(tn) {
  const g = tn?.guide || {};
  const text = String(g.text || '').trim();
  const image = validImageData(g.image) ? g.image : null;
  return text || image ? { text, image } : null;
}
