// A tournament being edited in the console, apart from any screen: the
// record read into a draft, what the admin does to it, what a save writes,
// and what becomes of the draft where the record changes meanwhile.
//
// The record is V1's (src/strokeplay.js, src/matchplay.js say what it
// holds) and the draft holds the parts V1's admin page edits: the
// tournament's own words, its pictures and its regulations; a stroke
// event's players, teams and flights (sp/players, sp/groups); a cup's or a
// singles draw's teams, roster, sessions and matches (mp/…). What is
// entered on the course is no part of it: strokes, a match's holes, the log
// of who entered what. A save never names those places.
//
// The draft is taken as a set of records by path («sp/players/m1»), each a
// set of fields. Three copies meet: what the draft was made from (`base`),
// the draft (`mine`) and what the database holds now (`live`).
//   - A save writes the fields where `mine` differs from `base`, and
//     nothing else (patchOf). V1 writes every player, every flight and
//     every match again with each save.
//   - A change that arrives while the draft is open goes into it wherever
//     the admin has not changed the same field (merge). Where they have, it
//     is a clash: the admin's stands in the draft, and the page asks before
//     it is saved over the other.
//
// Which flight a player stands in is kept twice: in the flight, and on the
// player, where the database rules read it. The draft has the first alone;
// a save writes the second from it (as V1's does), a team's members with
// their team.
import { validImageData, safeLink, tnSponsors, MAX_SPONSORS } from '@ubgolf/core/tournament-page';
import { courseTees } from '@ubgolf/core/courses';
import {
  FORMATS, FORMAT_TEAM_SIZE, PLAYOFF_HOLES, TEAM_KEYS, addMinutesHHMM, cascadeTeeTimes, mpScoredRemovals, newPlayoffSession, tnKind,
} from '@ubgolf/core/matchplay';
import {
  courseByKey, isTeamEntry, keepTnTees, spScoredRemovals, teamKeyOf, teamMemberIds, tnIsTeam,
} from '@ubgolf/core/strokeplay';
import { isGender } from '@ubgolf/core/gender';
import { soundTournament } from '@ubgolf/core/tournament-record';
import { rechainTees, renumberGroups } from '@ubgolf/core/tournament-setup';
import { sameValue } from './news.ts';

export type Fields = Record<string, unknown>;
export type Side = 'a' | 'b';
export type Sponsor = { name: string; logo: string | null; link: string };
/** The tournament's own fields: a word is '' and a number null where it says none. */
export type Top = {
  name: string; startDate: string; endDate: string; venue: string; city: string;
  course: string; tee: string; rating: number | null; slope: number | null; par: number | null;
  format: string; spScoring: string; rounds: number; currentRound: number; cutAfterRound: number | null; cutSize: number | null;
  spDivisions: string; womenTee: string; womenRating: number | null; womenSlope: number | null;
  spTeamSize: number | null; spTeamRank: string;
  status: string; homeHidden: boolean;
  logo: string | null; cover: string | null; hashtag: string; sponsors: Sponsor[]; guide: { text: string; image: string | null };
};
export type Player = {
  name: string; userId?: string; kind?: string; members?: Record<string, true>; hcp?: number | null; status?: string; division?: string;
  addedAt?: number; teamId?: string | null;
};
export type Flight = { number: number; teeTime: string; startHole?: number | null; players: Record<string, true> };
export type Team = { name: string; short: string; color: string; logo?: string | null };
export type Session = { id: string; day: number; number: number; format: string; startTime: string; playoff?: boolean; holeList?: number[] };
export type Match = {
  id: string; sessionId?: string; number: number; teeTime: string; format: string; players: Record<Side, string[]>;
  scorerIds?: Record<string, true>; playoff?: boolean; holeList?: number[]; totalHoles?: number;
};
export type Draft = {
  /** 'stroke' (teams of one ball too), 'match' (a list of singles) or 'ryder' (a cup): the parts it has. */
  kind: 'stroke' | 'match' | 'ryder';
  top: Top;
  players: Record<string, Player>;
  flights: Record<string, Record<string, Flight>>;
  teams: Partial<Record<Side, Team>>;
  roster: Record<string, Player>;
  sessions: Record<string, Session>;
  matches: Record<string, Match>;
};

const word = (v: unknown) => (typeof v === 'string' ? v : '');
/** A number a record says, as a number or written out; null for none. */
const numberOf = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '' || typeof v === 'boolean') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const trues = (v: unknown): Record<string, true> => (
  v !== null && typeof v === 'object' ? Object.fromEntries(Object.keys(v).filter(k => (v as Fields)[k]).map(k => [k, true as const])) : {}
);
/** The database hands a list back as a list, or as a map once something was taken out of it. */
const listOf = (v: unknown): unknown[] => (v !== null && typeof v === 'object' ? Object.values(v) : []);
const each = <T, U>(map: Record<string, T> | null | undefined, to: (v: T, key: string) => U): Record<string, U> => (
  Object.fromEntries(Object.entries(map ?? {}).filter(([, v]) => v).map(([k, v]) => [k, to(v, k)]))
);
const picture = (v: unknown): string | null => (validImageData(v) ? v as string : null);

function playerOf(p: Fields): Player {
  const out: Player = { name: word(p.name), hcp: numberOf(p.hcp) };
  if (word(p.userId)) out.userId = word(p.userId);
  if (isTeamEntry(p)) { out.kind = 'team'; out.members = trues(p.members); }
  if (word(p.status)) out.status = word(p.status);
  if (isGender(p.division)) out.division = p.division as string;
  if (numberOf(p.addedAt)) out.addedAt = numberOf(p.addedAt)!;
  if (word(p.teamId)) out.teamId = word(p.teamId);
  return out;
}

/** The draft of a tournament as the database holds it; null for what is no tournament. */
export function draftOf(raw: unknown): Draft | null {
  const tn = soundTournament(raw) as Record<string, any> | null;
  if (!tn || !tn.id) return null;
  const kind = tnKind(tn) as Draft['kind'];
  const guide = tn.guide ?? {};
  const top: Top = {
    name: word(tn.name), startDate: word(tn.startDate), endDate: word(tn.endDate), venue: word(tn.venue), city: word(tn.city),
    course: word(tn.course), tee: word(tn.tee), rating: numberOf(tn.rating), slope: numberOf(tn.slope), par: numberOf(tn.par),
    format: word(tn.format), spScoring: tn.spScoring === 'stableford' ? 'stableford' : 'strokes',
    rounds: numberOf(tn.rounds) ?? 1, currentRound: numberOf(tn.currentRound) ?? 1, cutAfterRound: numberOf(tn.cutAfterRound), cutSize: numberOf(tn.cutSize),
    spDivisions: tn.spDivisions === 'gender' ? 'gender' : '', womenTee: word(tn.womenTee), womenRating: numberOf(tn.womenRating), womenSlope: numberOf(tn.womenSlope),
    spTeamSize: numberOf(tn.spTeamSize), spTeamRank: tn.spTeamRank === 'match' ? 'match' : 'board',
    status: word(tn.status), homeHidden: !!tn.homeHidden,
    logo: picture(tn.logo), cover: picture(tn.cover), hashtag: word(tn.hashtag),
    sponsors: (tnSponsors(tn) as { name: string; logo: string | null; link: string | null }[]).map(s => ({ ...s, link: s.link ?? '' })),
    guide: { text: word(guide.text), image: picture(guide.image) },
  };
  const stroke = kind === 'stroke';
  const cup = kind === 'ryder';
  const mp = stroke ? {} : tn.mp ?? {};
  return {
    kind, top,
    players: stroke ? each(tn.sp?.players as Record<string, Fields>, playerOf) : {},
    flights: stroke ? roundsOf(tn.sp?.groups) : {},
    teams: cup ? Object.fromEntries(TEAM_KEYS.map((k: string) => {
      const t = mp.teams?.[k] ?? {};
      return [k, { name: word(t.name), short: word(t.short), color: word(t.color), logo: picture(t.logo) }];
    })) : {},
    roster: each(mp.roster as Record<string, Fields>, playerOf),
    sessions: cup ? each(mp.sessions as Record<string, Fields>, (s, id): Session => ({
      id, day: numberOf(s.day) ?? 1, number: numberOf(s.number) ?? 1, format: word(s.format), startTime: word(s.startTime),
      ...(s.playoff ? { playoff: true, holeList: listOf(s.holeList).map(Number) } : {}),
    })) : {},
    matches: each(mp.matches as Record<string, Fields>, (m, id): Match => ({
      id, number: numberOf(m.number) ?? 0, teeTime: word(m.teeTime), format: word(m.format),
      players: { a: sideOf(m, 'a'), b: sideOf(m, 'b') },
      ...(word(m.sessionId) ? { sessionId: word(m.sessionId) } : {}),
      ...(m.scorerIds ? { scorerIds: trues(m.scorerIds) } : {}),
      ...(m.playoff ? { playoff: true, holeList: listOf(m.holeList).map(Number), totalHoles: numberOf(m.totalHoles) ?? 0 } : {}),
    })),
  };
}
const sideOf = (m: Fields, k: Side) => listOf((m.players as Fields | undefined)?.[k]).map(word).filter(Boolean);
/** A stroke event's flights by round; a round is kept as a list where its number starts one. */
const roundsOf = (groups: unknown): Draft['flights'] => each(groups as Record<string, Record<string, Fields>>, flights => each(flights, (g): Flight => ({
  number: numberOf(g.number) ?? 0, teeTime: word(g.teeTime), startHole: numberOf(g.startHole), players: trues(g.players),
})));

/** A stroke event as the rules read one, with the draft's settings, roster and flights in place of the stored ones: what a draw is made from. */
export function asTournament(draft: Draft, live: unknown): Record<string, any> {
  const tn = (soundTournament(live) ?? {}) as Record<string, any>;
  return { ...tn, ...draft.top, sp: { ...(tn.sp ?? {}), players: draft.players, groups: draft.flights } };
}

// ---- What is stored ----

type Records = Map<string, Fields>;
/** A place that holds nothing is not there: an empty word, an empty map or list, a no. */
const kept = (v: unknown): unknown => {
  if (v === undefined || v === null || v === '' || v === false) return null;
  if (typeof v === 'object' && Object.keys(v).length === 0) return null;
  return v;
};
const fieldsOf = (fields: Fields): Fields => Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, kept(v)]).filter(([, v]) => v !== null));

function topFields(top: Top): Fields {
  const text = top.guide.text.trim();
  const sponsors = top.sponsors.filter(s => s.logo || s.name.trim()).slice(0, MAX_SPONSORS).map(s => fieldsOf({ name: s.name.trim(), logo: s.logo, link: safeLink(s.link) }));
  return fieldsOf({
    ...top, name: top.name.trim(), venue: top.venue.trim(), city: top.city.trim(), hashtag: top.hashtag.trim(), sponsors,
    guide: fieldsOf({ text, image: top.guide.image }),
  });
}
const playerFields = (p: Player): Fields => fieldsOf({ ...p, name: p.name.trim() });

/** The draft as records by path, in the words the database keeps. */
function recordsOf(d: Draft): Records {
  const out: Records = new Map([['', topFields(d.top)]]);
  for (const [pid, p] of Object.entries(d.players)) out.set(`sp/players/${pid}`, playerFields(p));
  for (const [round, flights] of Object.entries(d.flights)) {
    for (const [gid, g] of Object.entries(flights)) {
      // Nobody stands in a flight who is not on the roster.
      const players = Object.fromEntries(Object.keys(g.players).filter(pid => d.players[pid]).map(pid => [pid, true]));
      out.set(`sp/groups/${round}/${gid}`, fieldsOf({ ...g, players }));
    }
  }
  for (const [k, team] of Object.entries(d.teams)) out.set(`mp/teams/${k}`, fieldsOf({ ...team, name: team.name.trim(), short: team.short.trim() }));
  for (const [pid, p] of Object.entries(d.roster)) out.set(`mp/roster/${pid}`, playerFields(p));
  for (const [id, s] of Object.entries(d.sessions)) out.set(`mp/sessions/${id}`, fieldsOf(s as unknown as Fields));
  for (const [id, m] of Object.entries(d.matches)) {
    const players = fieldsOf({ a: m.players.a.filter(Boolean), b: m.players.b.filter(Boolean) });
    out.set(`mp/matches/${id}`, fieldsOf({ ...m, players }));
  }
  return out;
}

/** The flight each player stands in, by round, as the database is to have it on the player: a team's members stand where their team does. */
function pointersOf(d: Draft): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  for (const [round, flights] of Object.entries(d.flights)) {
    for (const [gid, g] of Object.entries(flights)) {
      for (const pid of Object.keys(g.players)) {
        for (const p of [pid, ...teamMemberIds(d.players[pid])]) if (d.players[p]) (out[p] ??= {})[round] = gid;
      }
    }
  }
  return out;
}
/** The same as the database has it. */
function storedPointers(raw: unknown): Record<string, Record<string, unknown>> {
  const players = ((soundTournament(raw) as Record<string, any> | null)?.sp?.players ?? {}) as Record<string, Fields>;
  return each(players, p => fieldsOf(Object.fromEntries(Object.entries((p.groups ?? {}) as Fields))));
}

const keysOf = (...maps: (Record<string, unknown> | undefined)[]) => new Set(maps.flatMap(m => Object.keys(m ?? {})));
const at = (path: string, field: string) => (path === '' ? field : `${path}/${field}`);

/** What a save writes, by place: null takes one away. Empty where nothing is to be saved. `raw` is the record `base` was read from. */
export function patchOf(base: Draft, mine: Draft, raw: unknown): Record<string, unknown> {
  const was = recordsOf(base);
  const is = recordsOf(mine);
  const patch: Record<string, unknown> = {};
  for (const path of new Set([...was.keys(), ...is.keys()])) {
    const a = was.get(path);
    const b = is.get(path);
    if (!b) { patch[path] = null; continue; }
    if (!a) { patch[path] = b; continue; }
    for (const field of keysOf(a, b)) if (!sameValue(a[field] ?? null, b[field] ?? null)) patch[at(path, field)] = b[field] ?? null;
  }
  if (mine.kind !== 'stroke' || !Object.keys(patch).some(p => p.startsWith('sp/'))) return patch;
  // With anything of the roster or the draw saved, every player's own word of where they stand is put right.
  const stand = pointersOf(mine);
  const stood = storedPointers(raw);
  for (const pid of Object.keys(mine.players)) {
    const now = stand[pid] ?? null;
    const path = `sp/players/${pid}`;
    if (path in patch) patch[path] = { ...(patch[path] as Fields), ...(now ? { groups: now } : {}) };
    else if (!sameValue(stood[pid] ?? {}, now ?? {})) patch[`${path}/groups`] = now;
  }
  return patch;
}

/** Whether there is anything to save. */
export function changed(base: Draft, mine: Draft): boolean {
  const was = recordsOf(base);
  const is = recordsOf(mine);
  return was.size !== is.size || [...is].some(([path, b]) => { const a = was.get(path); return !a || !sameValue(a, b); });
}

// ---- A record that changes while it is edited ----

/** A place the admin and somebody else both changed: a record, and its field ('' where one of the two took the record away or both made it). */
export type Clash = { path: string; field: string };

type Shelf = { get: (d: Draft, key: string[]) => Fields | undefined; put: (d: Draft, key: string[], v: Fields | undefined) => void };
const shelf = (name: 'players' | 'teams' | 'roster' | 'sessions' | 'matches'): Shelf => ({
  get: (d, [key]) => (d[name] as Record<string, Fields>)[key],
  put: (d, [key], v) => { const map = d[name] as Record<string, Fields>; if (v) map[key] = v; else delete map[key]; },
});
const SHELVES: Record<string, Shelf> = {
  'sp/players': shelf('players'), 'mp/teams': shelf('teams'), 'mp/roster': shelf('roster'), 'mp/sessions': shelf('sessions'), 'mp/matches': shelf('matches'),
  'sp/groups': {
    get: (d, [round, gid]) => d.flights[round]?.[gid],
    put: (d, [round, gid], v) => {
      if (v) (d.flights[round] ??= {})[gid] = v as unknown as Flight;
      else if (d.flights[round]) { delete d.flights[round][gid]; if (!Object.keys(d.flights[round]).length) delete d.flights[round]; }
    },
  },
};
function place(path: string): { shelf: Shelf; key: string[] } | null {
  if (path === '') return null;
  const [a, b, ...key] = path.split('/');
  return { shelf: SHELVES[`${a}/${b}`], key };
}
const read = (d: Draft, path: string): Fields | undefined => { const p = place(path); return p ? p.shelf.get(d, p.key) : d.top as unknown as Fields; };
const copy = <V>(v: V): V => (v !== null && typeof v === 'object' ? (Array.isArray(v) ? v.map(copy) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, copy(x)]))) as V : v);

/** The draft again, a copy to be changed. */
export const again = (d: Draft): Draft => copy(d);

/**
 * The draft after the record changed under it: what the admin has not
 * touched is as the database has it now, what they have stays theirs. What
 * both changed, and not to the same, is told in `clashes`.
 */
export function merge(base: Draft, mine: Draft, live: Draft): { draft: Draft; clashes: Clash[] } {
  if (live.kind !== mine.kind) return { draft: again(live), clashes: changed(base, mine) ? [{ path: '', field: 'format' }] : [] };
  const [was, is, now] = [recordsOf(base), recordsOf(mine), recordsOf(live)];
  // The admin's draft as it is typed, a name half written and a row still empty with it; into it goes what is new.
  const draft = again(mine);
  const clashes: Clash[] = [];
  for (const path of new Set([...was.keys(), ...is.keys(), ...now.keys()])) {
    const [a, b, c] = [was.get(path), is.get(path), now.get(path)];
    if (sameValue(b ?? null, c ?? null)) continue;
    if (!a || !b || !c) {
      // A record made or taken away, by the admin or meanwhile by somebody else.
      if (sameValue(a ?? null, b ?? null)) { const p = place(path); if (p) p.shelf.put(draft, p.key, copy(read(live, path))); }
      else if (!sameValue(a ?? null, c ?? null)) clashes.push({ path, field: '' });
      continue;
    }
    const to = read(draft, path)!;
    const theirs = read(live, path)!;
    for (const field of keysOf(a, b, c)) {
      const [x, y, z] = [a[field] ?? null, b[field] ?? null, c[field] ?? null];
      if (sameValue(y, z)) continue;
      if (sameValue(x, y)) to[field] = copy(theirs[field]);
      else if (!sameValue(x, z)) clashes.push({ path, field });
    }
  }
  return { draft, clashes };
}

/** The draft with the other's word taken at the places both changed. */
export function yielded(mine: Draft, live: Draft, clashes: Clash[]): Draft {
  if (live.kind !== mine.kind) return again(live);
  const draft = again(mine);
  for (const { path, field } of clashes) {
    const theirs = read(live, path);
    const p = place(path);
    if (field === '' && p) p.shelf.put(draft, p.key, copy(theirs));
    else if (theirs) { const to = read(draft, path); if (to) to[field] = copy(theirs[field]); }
  }
  return draft;
}

/** The clashes that still are: a place where the admin's word has since become the other's is none. `live`: what the draft now starts from. */
export function stillClashing(clashes: Clash[], live: Draft, mine: Draft): Clash[] {
  if (!clashes.length) return clashes;
  const [now, is] = [recordsOf(live), recordsOf(mine)];
  return clashes.filter(({ path, field }) => {
    const [a, b] = [now.get(path), is.get(path)];
    return field === '' ? !sameValue(a ?? null, b ?? null) : !sameValue(a?.[field] ?? null, b?.[field] ?? null);
  });
}

// ---- What is taken away with strokes on it ----

export type Scored = { name: string; holes: number };
/** The players, teams and matches a save would take away that have been scored on, as the database has them now. */
export function scoredRemovals(base: Draft, mine: Draft, live: unknown): Scored[] {
  const tn = soundTournament(live) as Record<string, any> | null;
  const gone = (a: Record<string, unknown>, b: Record<string, unknown>) => Object.keys(a).filter(k => !b[k]);
  return [
    ...(spScoredRemovals(tn, gone(base.players, mine.players)) as Scored[]),
    ...(mpScoredRemovals(tn?.mp, gone(base.matches, mine.matches)) as { label: string; holes: number }[]).map(m => ({ name: m.label, holes: m.holes })),
  ].map(({ name, holes }) => ({ name, holes }));
}
/** Whether anything has been scored yet: a stroke, or a hole of a match. */
export function hasScores(live: unknown): boolean {
  const tn = soundTournament(live) as Record<string, any> | null;
  return spScoredRemovals(tn, Object.keys(tn?.sp?.scores ?? {})).length > 0 || mpScoredRemovals(tn?.mp, Object.keys(tn?.mp?.matches ?? {})).length > 0;
}

// ---- What is wrong ----

export type Problem = { tab: 'info' | 'players' | 'draw' | 'media'; what: 'name' | 'dates' | 'par' | 'cut' | 'hcp' | 'link' | 'startHole'; who?: string };
/** The most a handicap entered by hand can be: a player's, and a team's (V1's fields: 54 and 72). */
export const MOST_HCP = 54;
export const MOST_TEAM_HCP = 72;
/** An HCP nobody has: below 0, or over the most there is. None at all is right. */
export const wrongHcp = (hcp: number | null | undefined, team = false) => hcp !== null && hcp !== undefined && !(hcp >= 0 && hcp <= (team ? MOST_TEAM_HCP : MOST_HCP));
const whole = (n: number, from: number, to: number) => Number.isInteger(n) && n >= from && n <= to;

/** What keeps the draft from being saved: only what the admin changed is looked at, so that an old record that says something odd elsewhere can still be mended. */
export function problemsOf(base: Draft, mine: Draft): Problem[] {
  const out: Problem[] = [];
  const { top } = mine;
  const touched = (field: keyof Top) => !sameValue(kept(base.top[field]), kept(top[field]));
  if (!top.name.trim()) out.push({ tab: 'info', what: 'name' });
  if ((touched('startDate') || touched('endDate')) && top.endDate && (!top.startDate || top.endDate < top.startDate)) out.push({ tab: 'info', what: 'dates' });
  if (touched('par') && (top.par === null || !whole(top.par, 27, 90))) out.push({ tab: 'info', what: 'par' });
  if ((touched('cutSize') || touched('cutAfterRound')) && top.cutAfterRound !== null && (top.cutSize === null || !whole(top.cutSize, 1, 500))) out.push({ tab: 'info', what: 'cut' });
  for (const [was, is] of [[base.players, mine.players], [base.roster, mine.roster]]) {
    for (const [pid, p] of Object.entries(is)) {
      const hcp = p.hcp ?? null;
      if (hcp === null || sameValue(was[pid]?.hcp ?? null, hcp)) continue;
      if (wrongHcp(hcp, isTeamEntry(p))) out.push({ tab: 'players', what: 'hcp', who: p.name });
    }
  }
  for (const flights of Object.values(mine.flights)) {
    for (const g of Object.values(flights)) if (g.startHole !== null && g.startHole !== undefined && !whole(g.startHole, 1, 18)) out.push({ tab: 'draw', what: 'startHole', who: String(g.number) });
  }
  if (touched('sponsors')) for (const s of top.sponsors) if (s.link.trim() && !safeLink(s.link)) out.push({ tab: 'media', what: 'link', who: s.name });
  return out;
}

// ---- What the admin does: each changes the draft it is given ----

/** Pick the course: its par, and its name and city where none were written. A tee belongs to its course, so the tees start again. */
export function pickCourse(d: Draft, key: string) {
  const c = courseByKey(key);
  Object.assign(d.top, { course: key, tee: '', rating: null, slope: null, womenTee: '', womenRating: null, womenSlope: null });
  if (!c) return;
  d.top.par = c.par;
  if (!d.top.venue.trim()) d.top.venue = c.name;
  if (!d.top.city.trim()) d.top.city = c.city;
}

/** Pick a tee, the tournament's or the women's. `begun`: the tournament has started, and keeps the numbers it is played off (strokeplay.js: keepTnTees). */
export function pickTee(d: Draft, base: Draft, whose: 'tee' | 'womenTee', key: string, begun: boolean) {
  const tee = (courseTees(d.top.course) as { key: string; rating: number; slope: number }[]).find(x => x.key === key);
  const [rating, slope] = whose === 'tee' ? ['rating', 'slope'] as const : ['womenRating', 'womenSlope'] as const;
  Object.assign(d.top, keepTnTees(base.top, { ...d.top, [whose]: tee ? key : '', [rating]: tee?.rating ?? null, [slope]: tee?.slope ?? null }, begun));
}

/** Fewer rounds: a cut with no round after it is no cut, and the round it starts at is one there is. */
export function pickRounds(d: Draft, rounds: number) {
  d.top.rounds = rounds;
  if ((d.top.cutAfterRound ?? 0) >= rounds) { d.top.cutAfterRound = null; d.top.cutSize = null; }
  d.top.currentRound = Math.min(d.top.currentRound, rounds);
}

/** Another way of scoring by strokes. Pairs are pairs by definition; a scramble asks how many. The flights of people are no flights of teams, nor the other way round: they are emptied. */
export function pickFormat(d: Draft, format: string) {
  const teams = tnIsTeam(d.top);
  d.top.format = format;
  const now = tnIsTeam(d.top);
  d.top.spTeamSize = !now ? null : format !== 'scramble' ? 2 : d.top.spTeamSize ?? 4;
  if (!now || d.top.spTeamSize !== 2) d.top.spTeamRank = 'board';
  if (teams !== now) for (const flights of Object.values(d.flights)) for (const g of Object.values(flights)) g.players = {};
}

/** The people a tournament has: a stroke event's players, or a match event's roster. */
export const peopleOf = (d: Draft): Record<string, Player> => (d.kind === 'stroke' ? d.players : d.roster);

/** Put a member on the roster: a cup's into a team, and the division their profile names where the tournament has divisions. */
export function addMember(d: Draft, who: { id: string; name: string; gender: string | null }, at: number, teamId?: Side) {
  peopleOf(d)[who.id] = {
    name: who.name, userId: who.id, addedAt: at, hcp: null, ...(teamId ? { teamId } : {}), ...(d.top.spDivisions === 'gender' && isGender(who.gender) ? { division: who.gender! } : {}),
  };
}
/** Put somebody who is no member on a stroke event's roster, by name (V1: the key says «p_»). */
export function addGuest(d: Draft, name: string, at: number): string {
  const pid = `p_${at.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  d.players[pid] = { name: name.trim(), addedAt: at, hcp: null };
  return pid;
}

/** Take somebody off: out of every flight or match, and a team of theirs apart. */
export function removePlayer(d: Draft, pid: string) {
  delete peopleOf(d)[pid];
  for (const flights of Object.values(d.flights)) for (const g of Object.values(flights)) delete g.players[pid];
  for (const m of Object.values(d.matches)) for (const k of TEAM_KEYS as Side[]) m.players[k] = m.players[k].filter(p => p !== pid);
  for (const [key, p] of Object.entries(d.players)) if (isTeamEntry(p) && p.members?.[pid]) removePlayer(d, key);
}

/** Make a team of these players; '' where they are one already. The name is theirs where none is given. */
export function makeTeam(d: Draft, members: string[], name: string, at: number): string {
  const key = teamKeyOf(members);
  if (d.players[key]) return '';
  d.players[key] = {
    kind: 'team', name: name.trim() || teamName(d, members), members: Object.fromEntries(members.map(p => [p, true as const])), addedAt: at, hcp: null,
  };
  return key;
}
/** A team's name by its members': their first names. */
export const teamName = (d: Draft, members: string[]) => members.map(p => (d.players[p]?.name || p).split(' ')[0]).join(' / ');

/** Whether an entry goes into flights: a team in a team event, a person otherwise. */
export const draws = (d: Draft, p: Player | undefined): boolean => !!p && isTeamEntry(p) === tnIsTeam(d.top);
/** Whether somebody has retired or was disqualified: nobody to draw. */
export const isOut = (p: Player | undefined): boolean => ['WD', 'DQ'].includes((p?.status ?? '').toUpperCase());

/** A round's flights in their order. */
export const flightList = (d: Draft, round: number): (Flight & { gid: string })[] => (
  Object.entries(d.flights[round] ?? {}).map(([gid, g]) => ({ gid, ...g })).sort((a, b) => a.number - b.number || (a.teeTime < b.teeTime ? -1 : 1))
);
/** The flight somebody stands in that round. */
export const flightOf = (d: Draft, round: number, pid: string): Flight | undefined => Object.values(d.flights[round] ?? {}).find(g => g.players[pid]);
/** Put somebody in a flight of the round, out of the one they stand in; `gid` '' takes them out alone. */
export function movePlayer(d: Draft, round: number, pid: string, gid: string) {
  for (const g of Object.values(d.flights[round] ?? {})) delete g.players[pid];
  const to = d.flights[round]?.[gid];
  if (to) to.players[pid] = true;
}
export function removeFlight(d: Draft, round: number, gid: string) {
  delete d.flights[round]?.[gid];
  if (d.flights[round] && !Object.keys(d.flights[round]).length) delete d.flights[round];
  renumberGroups(d.flights[round]);
}
/** A flight's tee time: the flights behind it follow ten minutes apart, but for a shotgun's, which go by their holes. */
export function setTeeTime(d: Draft, round: number, gid: string, time: string) {
  const g = d.flights[round]?.[gid];
  if (!g) return;
  g.teeTime = time;
  if (!g.startHole) rechainTees(d.flights[round], gid);
}

// A cup's sessions and matches.

/** A key of its own for a new session or match. */
export const newKey = (p: 's' | 'm') => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const sessionList = (d: Draft): Session[] => Object.values(d.sessions).sort((a, b) => a.day - b.day || a.number - b.number);
/** A session's matches in their order; '' for a singles draw's, which has no sessions. */
export const matchesOf = (d: Draft, sessionId: string): Match[] => (
  Object.values(d.matches).filter(m => (d.kind === 'match' ? true : m.sessionId === sessionId)).sort((a, b) => a.number - b.number)
);
/** How many of a side a match of this format has. */
export const sideSize = (format: string): number => (FORMAT_TEAM_SIZE as Record<string, number>)[format] ?? 2;

export function addSession(d: Draft): string {
  const last = sessionList(d).at(-1);
  const id = newKey('s');
  d.sessions[id] = { id, day: last?.day ?? 1, number: (last?.number ?? 0) + 1, format: last?.format && !last.playoff ? last.format : FORMATS[0], startTime: '' };
  return id;
}
/** The extra session a cup that ends level is settled by, with its one match. */
export function addPlayoff(d: Draft): string {
  const [sessionId, matchId] = [newKey('s'), newKey('m')];
  const { session, match } = (newPlayoffSession as (mp: unknown, keys: { sessionId: string; matchId: string }) => unknown)({ sessions: d.sessions }, { sessionId, matchId }) as { session: Session; match: Match };
  d.sessions[sessionId] = session;
  d.matches[matchId] = match;
  return sessionId;
}
export function removeSession(d: Draft, id: string) {
  for (const m of Object.values(d.matches)) if (m.sessionId === id) delete d.matches[m.id];
  delete d.sessions[id];
}
/** A session's format is its matches' too; a smaller one leaves a side's first players. */
export function setFormat(d: Draft, id: string, format: string) {
  d.sessions[id].format = format;
  for (const m of matchesOf(d, id)) {
    m.format = format;
    for (const k of TEAM_KEYS as Side[]) m.players[k] = m.players[k].slice(0, sideSize(format));
  }
}
/** The holes a playoff goes round, written «1, 8, 9»; the club's own where none is a hole. */
export function setHoles(d: Draft, id: string, written: string) {
  const holes = written.split(/\D+/).map(Number).filter(n => n > 0 && n <= 18);
  const list = holes.length ? holes : [...PLAYOFF_HOLES];
  d.sessions[id].holeList = list;
  for (const m of matchesOf(d, id)) Object.assign(m, { playoff: true, holeList: [...list], totalHoles: list.length });
}
/** One more match: numbered after the last, ten minutes behind it, or at the session's start. */
export function addMatch(d: Draft, sessionId: string): string {
  const pool = matchesOf(d, sessionId);
  const last = pool.at(-1);
  const session = d.sessions[sessionId];
  const id = newKey('m');
  d.matches[id] = {
    id, ...(session ? { sessionId } : {}), number: (last?.number ?? 0) + 1,
    teeTime: last?.teeTime ? addMinutesHHMM(last.teeTime, 10) : session?.startTime ?? '',
    format: session?.format ?? 'SINGLES', players: { a: [], b: [] },
    ...(session?.playoff ? { playoff: true, holeList: [...(session.holeList ?? PLAYOFF_HOLES)], totalHoles: (session.holeList ?? PLAYOFF_HOLES).length } : {}),
  };
  return id;
}
/** A match's tee time: the matches after it that have none yet follow ten minutes apart. */
export function setMatchTime(d: Draft, id: string, time: string) {
  const m = d.matches[id];
  m.teeTime = time;
  if (!time) return;
  for (const c of cascadeTeeTimes(matchesOf(d, m.sessionId ?? ''), id) as { id: string; teeTime: string }[]) d.matches[c.id].teeTime = c.teeTime;
}
/** Who plays at a side's place; '' for nobody yet. */
export function setSide(d: Draft, id: string, side: Side, slot: number, pid: string) {
  const list = [...d.matches[id].players[side]];
  while (list.length < slot) list.push('');
  list[slot] = pid;
  d.matches[id].players[side] = list;
}
