import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tnWizardDraft, tnWizardRecord } from '@ubgolf/core/tournament-setup';
import {
  addGuest, addMatch, addMember, addPlayoff, addSession, again, changed, draftOf, draws, flightList, flightOf, hasScores, makeTeam, matchesOf, merge, movePlayer, patchOf,
  pickCourse, pickFormat, pickRounds, pickTee, problemsOf, removeFlight, removePlayer, removeSession, scoredRemovals, sessionList, setFormat, setHoles, setMatchTime, setSide, setTeeTime,
  stillClashing, yielded, type Draft,
  wrongHcp,
} from '../src/model/tournament-draft.ts';

const strokeRecord = () => ({
  id: 'tn_1', name: 'Open', format: 'stroke', startDate: '2026-07-01', endDate: '2026-07-02', venue: 'Sky', city: 'UB', course: 'sky', tee: 'blue', rating: 70, slope: 120, par: 72, rounds: 2, currentRound: 1,
  entries: [], createdAt: 5, updatedAt: 6, spScoring: 'strokes',
  sp: {
    players: {
      m1: { name: 'A', userId: 'm1', hcp: 10, addedAt: 1, groups: { 1: 'g_1_1' } }, m2: { name: 'B', userId: 'm2', addedAt: 2, groups: { 1: 'g_1_1' } }, m3: { name: 'C', userId: 'm3', addedAt: 3, groups: { 1: 'g_1_2' } },
    },
    groups: { 1: { g_1_1: { number: 1, teeTime: '08:00', players: { m1: true, m2: true } }, g_1_2: { number: 2, teeTime: '08:10', players: { m3: true } } } },
    scores: { m1: { 1: { 1: 4, 2: 5 } } },
    audit: { x: { by: 'm1' } },
  },
});
const cupRecord = () => ({
  id: 'tn_2', name: 'Cup', format: 'ryder', startDate: '2026-07-01', endDate: '2026-07-02',
  mp: {
    teams: { a: { name: 'Altai', short: 'ALT', color: '#112233' }, b: { name: 'Diesels', short: 'WEL', color: '#445566' } },
    roster: { m1: { name: 'A', userId: 'm1', teamId: 'a' }, m2: { name: 'B', userId: 'm2', teamId: 'a' }, m3: { name: 'C', userId: 'm3', teamId: 'b' }, m4: { name: 'D', userId: 'm4', teamId: 'b' } },
    sessions: { s1: { id: 's1', day: 1, number: 1, format: 'FOURSOMES', startTime: '09:00' } },
    matches: {
      k1: { id: 'k1', sessionId: 's1', number: 1, teeTime: '09:00', format: 'FOURSOMES', players: { a: ['m1', 'm2'], b: ['m3', 'm4'] }, holes: { 1: { winner: 'a' } }, stateOverride: 'SUSPENDED' },
      k2: { id: 'k2', sessionId: 's1', number: 2, teeTime: '', format: 'FOURSOMES' },
    },
  },
});
const start = (raw: unknown) => { const base = draftOf(raw)!; return { raw, base, mine: again(base) }; };
const saved = ({ raw, base, mine }: { raw: unknown; base: Draft; mine: Draft }) => patchOf(base, mine, raw);

/** The record after a save, as the database would have it: what V1 and the app read. */
function after(raw: any, patch: Record<string, unknown>) {
  const out = structuredClone(raw);
  for (const [path, value] of Object.entries(patch)) {
    const keys = path.split('/');
    let at = out;
    for (const k of keys.slice(0, -1)) at = at[k] ??= {};
    if (value === null) delete at[keys.at(-1)!]; else at[keys.at(-1)!] = structuredClone(value);
  }
  return out;
}

test('a tournament opened and not touched saves nothing, whatever is in it', () => {
  for (const raw of [strokeRecord(), cupRecord(), ...['stroke', 'scramble', 'fourball', 'foursome', 'match', 'ryder'].map(format => ({ id: 'x', ...tnWizardRecord(tnWizardDraft({ name: 'N', format, teamAName: 'A', teamBName: 'B', mpSingles: '3' })) as object }))]) {
    const x = start(raw);
    assert.deepEqual(saved(x), {});
    assert.equal(changed(x.base, x.mine), false);
  }
  assert.equal(draftOf(null), null);
  assert.equal(draftOf({ sp: { scores: {} } }), null, 'what is left of a deleted one');
});

test('only what was changed is written, field by field', () => {
  const x = start(strokeRecord());
  x.mine.top.name = '  Open 2026 ';
  x.mine.players.m1.hcp = 12;
  x.mine.players.m2.status = 'WD';
  assert.deepEqual(saved(x), { name: 'Open 2026', 'sp/players/m1/hcp': 12, 'sp/players/m2/status': 'WD' });
  x.mine.players.m1.hcp = null;
  assert.equal(saved(x)['sp/players/m1/hcp'], null);
  x.mine.top.city = ' ';
  assert.equal(saved(x).city, null);
});

test('nothing a scorer enters is ever named by a save', () => {
  const x = start(strokeRecord());
  for (const p of Object.values(x.mine.players)) p.hcp = 1;
  removeFlight(x.mine, 1, 'g_1_1');
  assert.ok(Object.keys(saved(x)).every(p => !/scores|audit/.test(p)));
  const y = start(cupRecord());
  setMatchTime(y.mine, 'k1', '10:00');
  setFormat(y.mine, 's1', 'SINGLES');
  assert.ok(Object.keys(saved(y)).every(p => !/holes|stateOverride|holeMeta|pending|audit/.test(p)));
  assert.deepEqual(after(cupRecord(), saved(y)).mp.matches.k1.holes, { 1: { winner: 'a' } });
});

test('a player moved: both flights, and the player’s own word of where they stand', () => {
  const x = start(strokeRecord());
  movePlayer(x.mine, 1, 'm2', 'g_1_2');
  assert.deepEqual(saved(x), { 'sp/groups/1/g_1_1/players': { m1: true }, 'sp/groups/1/g_1_2/players': { m2: true, m3: true }, 'sp/players/m2/groups': { 1: 'g_1_2' } });
  movePlayer(x.mine, 1, 'm2', '');
  assert.equal(saved(x)['sp/players/m2/groups'], null);
});

test('a player’s word that was wrong already is put right when the draw or the roster is saved, and not for a new name of the tournament', () => {
  const raw = strokeRecord();
  raw.sp.players.m3.groups = { 1: 'g_9_9' };
  const x = start(raw);
  x.mine.top.name = 'New';
  assert.deepEqual(saved(x), { name: 'New' });
  x.mine.players.m1.hcp = 3;
  assert.deepEqual(saved(x), { name: 'New', 'sp/players/m1/hcp': 3, 'sp/players/m3/groups': { 1: 'g_1_2' } });
});

test('somebody added and drawn is written whole; somebody taken off leaves their flight with it', () => {
  const x = start(strokeRecord());
  addMember(x.mine, { id: 'm4', name: 'D', gender: 'female' }, 99);
  movePlayer(x.mine, 1, 'm4', 'g_1_2');
  const guest = addGuest(x.mine, ' Guest ', 100);
  assert.match(guest, /^p_/);
  removePlayer(x.mine, 'm1');
  const patch = saved(x);
  assert.deepEqual(patch['sp/players/m4'], { name: 'D', userId: 'm4', addedAt: 99, groups: { 1: 'g_1_2' } }, 'no division where the tournament has none');
  assert.deepEqual(patch[`sp/players/${guest}`], { name: 'Guest', addedAt: 100 });
  assert.equal(patch['sp/players/m1'], null);
  assert.deepEqual(patch['sp/groups/1/g_1_1/players'], { m2: true });
  assert.deepEqual(scoredRemovals(x.base, x.mine, x.raw), [{ name: 'A', holes: 2 }]);
  // No path of the patch stands inside another: the database refuses such a write whole.
  const paths = Object.keys(patch);
  assert.ok(paths.every(a => paths.every(b => a === b || !b.startsWith(`${a}/`))), paths.join(' '));
  x.mine.top.spDivisions = 'gender';
  addMember(x.mine, { id: 'm5', name: 'E', gender: 'female' }, 101);
  assert.equal(x.mine.players.m5.division, 'female');
});

test('teams: made of members, their flight written on each of them, taken apart with a member who goes', () => {
  const raw = { ...strokeRecord(), format: 'foursome', spTeamSize: 2, sp: { players: { m1: { name: 'Ann Lee', userId: 'm1' }, m2: { name: 'Bo Kim', userId: 'm2' }, m3: { name: 'C' } } } };
  const x = start(raw);
  const key = makeTeam(x.mine, ['m2', 'm1'], '', 7);
  assert.equal(key, 'm1+m2');
  assert.equal(x.mine.players[key].name, 'Bo / Ann');
  assert.equal(makeTeam(x.mine, ['m1', 'm2'], 'Again', 8), '', 'the same two are one team already');
  assert.equal(draws(x.mine, x.mine.players[key]), true);
  assert.equal(draws(x.mine, x.mine.players.m1), false);
  x.mine.flights[1] = { g_1_1: { number: 1, teeTime: '08:00', players: { [key]: true } } };
  const patch = saved(x);
  assert.deepEqual(patch[`sp/players/${key}`], { kind: 'team', name: 'Bo / Ann', members: { m1: true, m2: true }, addedAt: 7, groups: { 1: 'g_1_1' } });
  assert.deepEqual(patch['sp/players/m1/groups'], { 1: 'g_1_1' });
  assert.deepEqual(patch['sp/players/m2/groups'], { 1: 'g_1_1' });
  removePlayer(x.mine, 'm2');
  assert.equal(x.mine.players[key], undefined);
  assert.deepEqual(x.mine.flights[1].g_1_1.players, {});
});

test('tee times: those behind follow ten minutes apart, a shotgun’s do not; a flight taken away closes the gap in the numbers', () => {
  const x = start(strokeRecord());
  setTeeTime(x.mine, 1, 'g_1_1', '09:30');
  assert.deepEqual(flightList(x.mine, 1).map(g => g.teeTime), ['09:30', '09:40']);
  x.mine.flights[1].g_1_1.startHole = 4;
  setTeeTime(x.mine, 1, 'g_1_1', '10:00');
  assert.deepEqual(flightList(x.mine, 1).map(g => g.teeTime), ['10:00', '09:40']);
  removeFlight(x.mine, 1, 'g_1_1');
  assert.deepEqual(flightList(x.mine, 1).map(g => g.number), [1]);
  assert.equal(flightOf(x.mine, 1, 'm3')?.number, 1);
  removeFlight(x.mine, 1, 'g_1_2');
  assert.deepEqual(x.mine.flights, {});
  assert.equal(saved(x)['sp/groups/1/g_1_1'], null);
});

test('the course: its par, its name where none was written; a tee’s numbers stay in a tournament that has begun', () => {
  const x = start({ ...strokeRecord(), venue: '', city: '' });
  pickTee(x.mine, x.base, 'tee', 'blue', true);
  assert.deepEqual([x.mine.top.rating, x.mine.top.slope], [70, 120], 'as it is being played off');
  pickCourse(x.mine, 'sky');
  assert.equal(x.mine.top.tee, '');
  assert.ok(x.mine.top.venue !== '');
  assert.equal(x.mine.top.rating, null);
  pickCourse(x.mine, '');
  assert.equal(x.mine.top.course, '');
});

test('the rounds and the type: a cut with no round after it goes; pairs are pairs; people’s flights are emptied for teams', () => {
  const x = start({ ...strokeRecord(), rounds: 3, cutAfterRound: 2, cutSize: 40, currentRound: 3 });
  pickRounds(x.mine, 2);
  assert.deepEqual([x.mine.top.cutAfterRound, x.mine.top.cutSize, x.mine.top.currentRound], [null, null, 2]);
  pickFormat(x.mine, 'fourball');
  assert.equal(x.mine.top.spTeamSize, 2);
  assert.deepEqual(flightList(x.mine, 1).map(g => Object.keys(g.players).length), [0, 0]);
  pickFormat(x.mine, 'stroke');
  assert.equal(x.mine.top.spTeamSize, null);
  pickFormat(x.mine, 'scramble');
  assert.equal(x.mine.top.spTeamSize, 4);
});

test('a cup: a place filled, a format’s size, a match’s clock, a playoff’s holes; a session goes with its matches', () => {
  const x = start(cupRecord());
  setSide(x.mine, 'k2', 'a', 1, 'm2');
  assert.deepEqual(saved(x), { 'mp/matches/k2/players': { a: ['m2'] } }, 'an empty place is not stored');
  setFormat(x.mine, 's1', 'SINGLES');
  assert.deepEqual(x.mine.matches.k1.players, { a: ['m1'], b: ['m3'] });
  assert.equal(x.mine.matches.k2.format, 'SINGLES');
  const added = addMatch(x.mine, 's1');
  assert.deepEqual([x.mine.matches[added].number, x.mine.matches[added].teeTime], [3, '09:00'], 'the last one has no time: the session’s start');
  x.mine.matches[added].teeTime = '';
  setMatchTime(x.mine, 'k1', '09:20');
  assert.deepEqual(matchesOf(x.mine, 's1').map(m => m.teeTime), ['09:20', '09:30', '09:40']);
  const extra = addPlayoff(x.mine);
  setHoles(x.mine, extra, '1, 9 18 19');
  const [playoff] = matchesOf(x.mine, extra);
  assert.deepEqual([playoff.holeList, playoff.totalHoles, playoff.playoff], [[1, 9, 18], 3, true]);
  const next = addSession(x.mine);
  assert.equal(x.mine.sessions[next].format, 'FOURSOMES');
  removeSession(x.mine, 's1');
  assert.deepEqual(sessionList(x.mine).map(s => s.id), [extra, next]);
  assert.equal(saved(x)['mp/matches/k1'], null);
  assert.deepEqual(scoredRemovals(x.base, x.mine, x.raw).map(s => s.holes), [1]);
});

test('a singles draw never writes teams or sessions: they would make a cup of it', () => {
  const raw = { id: 'x', ...tnWizardRecord(tnWizardDraft({ name: 'N', format: 'match', mpSingles: '2', mpSinglesStart: '10:00' })) as Record<string, any> };
  const x = start(raw);
  assert.equal(x.base.kind, 'match');
  addMember(x.mine, { id: 'm1', name: 'A', gender: null }, 1);
  const [first] = matchesOf(x.mine, '');
  setSide(x.mine, first.id, 'a', 0, 'm1');
  const more = addMatch(x.mine, '');
  assert.equal(x.mine.matches[more].teeTime, '10:20');
  assert.equal('sessionId' in x.mine.matches[more], false);
  assert.ok(Object.keys(saved(x)).every(p => p.startsWith('mp/roster/') || p.startsWith('mp/matches/')));
});

test('what comes in meanwhile goes into the draft; the admin’s own changes stay', () => {
  const raw = strokeRecord();
  const x = start(raw);
  x.mine.players.m1.hcp = 12;
  x.mine.top.name = 'Open ';
  const next = strokeRecord();
  next.venue = 'Mt Bogd';
  (next.sp.players.m1 as any).status = 'WD';
  (next.sp.players as any).m9 = { name: 'New', userId: 'm9' };
  delete (next.sp.players as any).m2;
  const live = draftOf(next)!;
  const { draft, clashes } = merge(x.base, x.mine, live);
  assert.deepEqual(clashes, []);
  assert.equal(draft.top.venue, 'Mt Bogd');
  assert.equal(draft.top.name, 'Open ', 'as it is being typed');
  assert.deepEqual([draft.players.m1.hcp, draft.players.m1.status], [12, 'WD']);
  assert.equal(draft.players.m9.name, 'New');
  assert.equal(draft.players.m2, undefined);
  assert.equal(patchOf(live, draft, next)['sp/players/m1/hcp'], 12);
  assert.equal(x.mine.players.m1.status, undefined, 'the draft before is left as it was');
});

test('a stroke entered on the course changes nothing of the draft', () => {
  const x = start(strokeRecord());
  x.mine.top.sponsors.push({ name: '', logo: null, link: '' });
  const next = strokeRecord();
  (next.sp.scores as any).m2 = { 1: { 1: 5 } };
  const { draft, clashes } = merge(x.base, x.mine, draftOf(next)!);
  assert.deepEqual(clashes, []);
  assert.deepEqual(draft, x.mine, 'a row still empty stands too');
});

test('both changed the same: a clash, the admin’s in the draft until they take the other’s', () => {
  const x = start(strokeRecord());
  x.mine.players.m1.hcp = 12;
  x.mine.players.m2.name = 'Bee';
  removePlayer(x.mine, 'm3');
  const next = strokeRecord();
  next.sp.players.m1.hcp = 9;
  (next.sp.players.m2 as any).name = 'Bee';
  (next.sp.players.m3 as any).hcp = 20;
  const live = draftOf(next)!;
  const { draft, clashes } = merge(x.base, x.mine, live);
  assert.deepEqual(clashes, [{ path: 'sp/players/m1', field: 'hcp' }, { path: 'sp/players/m3', field: '' }], 'the same change by both is none');
  assert.equal(draft.players.m1.hcp, 12);
  assert.equal(draft.players.m3, undefined);
  const theirs = yielded(draft, live, clashes);
  assert.equal(theirs.players.m1.hcp, 9);
  assert.equal(theirs.players.m3.hcp, 20);
  draft.players.m1.hcp = 9;
  assert.deepEqual(stillClashing(clashes, live, draft), [{ path: 'sp/players/m3', field: '' }]);
});

test('what stops a save: only what was changed is looked at', () => {
  const x = start({ ...strokeRecord(), par: 200, startDate: '2026-07-05' });
  assert.deepEqual(problemsOf(x.base, x.mine), [], 'an old record’s own oddities do not');
  x.mine.top.name = ' ';
  x.mine.top.endDate = '2026-07-01';
  x.mine.top.par = 12;
  x.mine.players.m1.hcp = 55;
  x.mine.players.m2.hcp = 54;
  x.mine.top.rounds = 2;
  x.mine.top.cutAfterRound = 1;
  x.mine.top.sponsors = [{ name: 'S', logo: null, link: 'javascript:alert(1)' }];
  assert.deepEqual(problemsOf(x.base, x.mine).map(p => p.what), ['name', 'dates', 'par', 'cut', 'hcp', 'link']);
});

test('whether anything has been scored', () => {
  assert.equal(hasScores(strokeRecord()), true);
  assert.equal(hasScores(cupRecord()), true);
  assert.equal(hasScores({ ...strokeRecord(), sp: { players: {} } }), false);
  assert.equal(hasScores(null), false);
});

test('an HCP there can be: 0 to 54, a team’s to 72, and none at all', () => {
  assert.deepEqual([null, undefined, 0, 54, -1, 54.1, 99, 999, NaN].map(n => wrongHcp(n)), [false, false, false, false, true, true, true, true, true]);
  assert.deepEqual([54.1, 72, 72.1].map(n => wrongHcp(n, true)), [false, false, true]);
});
