// Setting a tournament up, apart from any screen: what the create wizard
// asks and the record its answers become, and how a round's flights are
// drawn, added to, numbered and read out of a table. An admin does this in
// two places, V1's admin page (src/tournament-wizard.js,
// src/strokeplay-admin.js) and the V2 console (apps/admin: «Тэмцээнүүд»),
// and both have to write the same record: these lines were V1's own and
// moved here so that there is one of each. Nothing here reads or writes the
// database; scripts/test-wizard.mjs and scripts/test-strokeplay.mjs hold it.

import { courseTees } from './courses.js';
import {
  TN_TEAM_FORMATS, courseByKey, drawGroups, shotgunSlots, tnIsTeam, tnPars, tnTeamSize,
} from './strokeplay.js';
import { TEAM_COLORS, addMinutesHHMM, mpTemplate } from './matchplay.js';
import { nameKey, nameMatches } from './tournament-sheet.js';
import { validImageData } from './tournament-page.js';

// ---- The create wizard ----

/** The types a tournament can be made as, in the order they are offered. */
export const TN_TYPES = ['stroke', 'scramble', 'fourball', 'foursome', 'match', 'ryder'];

/** The wizard's steps: the name, the type, when and where, the type's own settings, who plays, and all of it once more. */
export const TN_WIZARD_STEPS = 6;

// The cup's draw as the club plays it — M Cup 2026's own layout. A row per
// session: the day, the format, how many matches, when the first tees off.
// The admin edits the rows in step 4; mpTemplate() turns them into sessions
// and matches on create.
const M_CUP_PLAN = () => [
  { day: 1, format: 'FOURSOMES', matches: 6, startTime: '09:30' },
  { day: 1, format: 'FOURBALL', matches: 6, startTime: '14:00' },
  { day: 2, format: 'SINGLES', matches: 12, startTime: '10:00' }
];

const blank = () => ({
  step: 1,
  name: '', format: '', logo: null,
  startDate: '', endDate: '', venue: '', city: '',
  course: '', tee: '', par: '72',
  rounds: '1', spScoring: 'strokes', cutAfterRound: '', cutSize: '',
  spDivisions: '', womenTee: '',
  spTeamSize: '4', spTeamRank: 'board',
  teamAName: '', teamAShort: '', teamAColor: TEAM_COLORS.a,
  teamBName: '', teamBShort: '', teamBColor: TEAM_COLORS.b,
  mpPlan: M_CUP_PLAN(),
  // A singles draw: how many matches to lay out, and when the first goes.
  mpSingles: '8', mpSinglesStart: '',
  // Who is in — optional here, the editor has the same list. Entries in the
  // one roster shape; a cup's carry the team they were filed under.
  roster: {}, teamPick: 'a'
});

// A draft with the wizard's defaults under it — what a test hands to
// tnWizardRecord to read one type's record.
export const tnWizardDraft = (d = {}) => ({ ...blank(), ...d });

const validColor = (c, fallback) => (/^#[0-9a-fA-F]{6}$/.test(String(c || '')) ? c : fallback);

// A step's gate: what must be filled before Үргэлжлүүлэх works.
export function tnWizardReady(d, step = d.step) {
  if (step === 1) return !!d.name.trim();
  if (step === 2) return TN_TYPES.includes(d.format);
  if (step === 4 && d.format === 'ryder') {
    // Two named teams and a draw with something in it — a cup with neither
    // would open as an empty Match Center.
    return !!d.teamAName.trim() && !!d.teamBName.trim()
      && d.mpPlan.some(r => Math.floor(Number(r.matches)) >= 1);
  }
  if (step === 4 && d.format === 'match') return Math.floor(Number(d.mpSingles)) >= 1;
  return true;
}

// Picking a course fills PAR, venue and city in one go (typed values are
// respected — only blanks are filled), and lets go of the tees: a tee
// belongs to its course. What changes, for the caller to put on its draft.
export function tnWizardCourse(d, key) {
  const out = { course: key, tee: '', womenTee: '' };
  const c = courseByKey(key);
  if (c) {
    out.par = String(c.par);
    if (!d.venue.trim()) out.venue = c.name;
    if (!d.city.trim()) out.city = c.city;
  }
  return out;
}

// Picking the number of rounds: a cut after a round that is no longer
// followed by another is no cut.
export const tnWizardRounds = (d, rounds) => ({
  rounds, ...(Number(d.cutAfterRound) >= Number(rounds || 1) ? { cutAfterRound: '' } : {})
});

// The record a draft becomes — pure, so a test can read what each type
// writes without a store.
export function tnWizardRecord(d) {
  const num = (v) => { const n = parseInt(v, 10); return isNaN(n) ? null : n; };
  const teeInfo = courseTees(d.course).find(x => x.key === d.tee) || null;
  const data = {
    name: d.name.trim(),
    format: d.format,
    startDate: d.startDate, endDate: d.endDate,
    venue: d.venue.trim(), city: d.city.trim(),
    ...(validImageData(d.logo) ? { logo: d.logo } : {}),
    // The course and its tee, for every type: rating and slope are what a
    // stroke play card posts against; a cup only names them.
    course: d.course,
    tee: teeInfo ? d.tee : null,
    rating: teeInfo?.rating ?? null,
    slope: teeInfo?.slope ?? null,
    par: num(d.par) || 72,
    entries: [],
    createdAt: Date.now()
  };
  if (d.format === 'ryder') {
    // The two teams as the editor's boxes hold them, and the draw laid out
    // from the plan — the editor reads both as if it had built them. The
    // roster and the lineups are the admin's, in the editor.
    const { sessions, matches } = mpTemplate(d.mpPlan);
    data.mp = {
      teams: {
        a: { name: d.teamAName.trim(), short: d.teamAShort.trim(), color: validColor(d.teamAColor, TEAM_COLORS.a) },
        b: { name: d.teamBName.trim(), short: d.teamBShort.trim(), color: validColor(d.teamBColor, TEAM_COLORS.b) }
      },
      sessions, matches
    };
  } else if (d.format === 'match') {
    // A flat singles list and nothing else: no teams, no sessions — an
    // empty teams node would make tnKind read the draw as a cup.
    const { matches } = mpTemplate(
      [{ matches: Math.max(1, num(d.mpSingles) || 1), startTime: d.mpSinglesStart }],
      { singles: true });
    data.mp = { matches };
  } else {
    // Scores are entered in the app (sp node); the round being played starts
    // at 1 and the admin advances it from the editor. A scramble is the same
    // stroke play pipeline with teams as its entries, plus the two choices
    // that shape those teams.
    const womenTeeInfo = courseTees(d.course).find(x => x.key === d.womenTee) || null;
    Object.assign(data, {
      // Gender divisions, and the tee the women's one plays: nulls mean the
      // main tee, exactly as the edit form stores them.
      spDivisions: d.spDivisions === 'gender' ? 'gender' : '',
      womenTee: womenTeeInfo ? d.womenTee : null,
      womenRating: womenTeeInfo?.rating ?? null,
      womenSlope: womenTeeInfo?.slope ?? null,
      rounds: num(d.rounds) || 1, currentRound: 1,
      spScoring: d.spScoring === 'stableford' ? 'stableford' : 'strokes',
      cutAfterRound: num(d.cutAfterRound), cutSize: num(d.cutSize)
    });
    if (TN_TEAM_FORMATS.includes(d.format)) {
      // Fourball and foursome are pairs by definition; only a scramble asks.
      data.spTeamSize = d.format === 'scramble' && d.spTeamSize !== '2' ? 4 : 2;
      data.spTeamRank = data.spTeamSize === 2 && d.spTeamRank === 'match' ? 'match' : 'board';
    }
  }
  // The roster, where the kind keeps it — only when somebody was picked, so
  // a stroke event with nobody yet does not grow an empty sp node.
  if (Object.keys(d.roster || {}).length) {
    if (data.mp) data.mp.roster = d.roster;
    else data.sp = { players: d.roster };
  }
  return data;
}

// ---- A round's flights ----

// How many teams fit a flight of four: one four-player team, two of two.
export const teamsPerFlight = (tn) => Math.max(1, Math.floor(4 / tnTeamSize(tn)));

// After a flight is deleted the rest close the gap: Group 1, 3, 4 read as
// 1, 2, 3 again, in the order they stood. Only the label moves — tee times
// and start holes stay where the admin put them, and the tee-time notice
// reads neither the number, so nobody is told anything.
// Whether the round's numbers have a gap or a double — what a flight
// deleted before the gap closed itself leaves behind (Group 1, 3, 4). The
// editor offers «Дахин дугаарлах» only then; a round in order shows nothing.
export function groupsNeedRenumber(groups) {
  const list = Object.values(groups || {}).filter(Boolean)
    .sort((a, b) => (Number(a.number) || 0) - (Number(b.number) || 0));
  return list.some((g, i) => Number(g.number) !== i + 1);
}

export function renumberGroups(groups) {
  Object.entries(groups || {})
    .filter(([, g]) => g)
    .sort((a, b) => (Number(a[1].number) || 0) - (Number(b[1].number) || 0))
    .forEach(([, g], i) => { g.number = i + 1; });
  return groups;
}

// Appends `count` empty flights to a round — the map of the round's
// flights, mutated — numbered after the last one, on the next slots, for
// the admin who fills a flight by hand on top of a draw: the four a deleted
// flight held, a late entry. A shotgun round — the control says so, or the
// round's flights already carry start holes (the control forgets after a
// reload; the round does not) — takes the shotgunSlots after the ones
// drawn, timed from the earliest tee time on the round, so a flight added
// to a 10:00 shotgun reads 10:10 and not the control's default. A
// sequential round follows the last flight ten minutes on. The flights
// already there are not touched. Returns the new gids; the gid carries the
// clock, and that is the only thing here that is not pure.
export function appendGroups(groups, { round = 1, count = 1, shotgun = false, firstTee = '', pars = null } = {}) {
  const list = Object.values(groups || {}).filter(Boolean)
    .sort((a, b) => (Number(a.number) || 0) - (Number(b.number) || 0));
  const n = Math.min(40, Math.max(1, Number(count) || 1));
  let number = list.reduce((m, g) => Math.max(m, Number(g.number) || 0), 0);
  const shot = shotgun || list.some(g => g.startHole);
  const base = list.map(g => g.teeTime).filter(Boolean).sort()[0] || firstTee || '';
  const slots = shot ? shotgunSlots(pars, list.length + n, { firstTee: base }).slice(list.length) : [];
  let clock = list.length ? (list.at(-1).teeTime || '') : (firstTee || '');
  const gids = [];
  for (let i = 0; i < n; i++) {
    number += 1;
    if (!shot && clock && (list.length || i > 0)) clock = addMinutesHHMM(clock, 10);
    const gid = `g_${round}_${Date.now().toString(36)}${number}`;
    groups[gid] = {
      number,
      teeTime: (shot ? slots[i]?.teeTime : clock) || '',
      ...(shot && slots[i] ? { startHole: slots[i].startHole } : {}),
      players: {}
    };
    gids.push(gid);
  }
  return gids;
}

// Re-time the procession: every flight after `fromGid` in the round goes off
// `step` minutes behind the one before it. The map is mutated.
export function rechainTees(groups, fromGid, step = 10) {
  const list = Object.values(groups || {}).filter(Boolean)
    .sort((a, b) => (Number(a.number) || 0) - (Number(b.number) || 0));
  const at = list.indexOf(groups?.[fromGid]);
  if (at < 0) return groups;
  let clock = list[at].teeTime;
  if (!/^\d{1,2}:\d{2}$/.test(String(clock || ''))) return groups;
  for (let i = at + 1; i < list.length; i++) {
    clock = addMinutesHHMM(clock, step);
    list[i].teeTime = clock;
  }
  return groups;
}

// A round's draw: method + size + first tee → flights numbered in order, a
// map by gid that takes the round's place. `tn` carries the roster and the
// scores the draw is to read; `size` is people to a flight, or teams in a
// team event, never more of them than fit a flight of four. Shotgun: the
// slots skip the par 3s and double up the par 5s ten minutes apart once the
// course is full. Sequential: the 10-minute procession off the 1st.
export function drawnFlights(tn, { round = 1, method = 'random', size = 4, firstTee = '', shotgun = false, genderOf = null, rnd } = {}) {
  const most = teamsPerFlight(tn);
  const seats = tnIsTeam(tn) ? Math.max(1, Math.min(Number(size) || most, most)) : (Number(size) || 4);
  const draw = drawGroups(tn, { method, size: seats, round, genderOf, ...(rnd ? { rnd } : {}) });
  const slots = shotgun ? shotgunSlots(tnPars(tn), draw.length, { firstTee }) : [];
  const groups = {};
  let clock = firstTee;
  draw.forEach((pids, i) => {
    groups[`g_${round}_${i + 1}`] = {
      number: i + 1,
      teeTime: shotgun ? (slots[i]?.teeTime || '') : (clock || ''),
      ...(shotgun && slots[i] ? { startHole: slots[i].startHole } : {}),
      players: Object.fromEntries(pids.map(pid => [pid, true]))
    };
    if (!shotgun && clock) clock = addMinutesHHMM(clock, 10);
  });
  return groups;
}

// Read a draw out of pasted table rows. Understood shapes, per row:
//   [group №, player name, tee time?]  — the common export;
//   [player name] under a "Групп 1" / "Group 1"-style heading row.
// Rows whose name matches nothing on the roster are reported, not guessed.
export function groupsFromRows(rows, players) {
  const roster = Object.entries(players || {})
    .filter(([, p]) => p)
    .map(([pid, p]) => ({ pid, key: nameKey(p.name || '') }));
  const findPid = (name) => {
    const k = nameKey(name);
    if (!k) return null;
    return roster.find(r => r.key && nameMatches(k, [r.key]))?.pid || null;
  };
  const timeIn = (cells) => {
    const hit = cells.map(c => /^(\d{1,2}):(\d{2})$/.exec(c)).find(Boolean);
    return hit ? `${hit[1].padStart(2, '0')}:${hit[2]}` : '';
  };

  const byNumber = new Map();
  let heading = 0;
  (rows || []).forEach(cells => {
    if (!Array.isArray(cells)) return;
    const text = cells.filter(Boolean);
    if (!text.length) return;
    // A "Group 3" heading row switches the bucket the bare names below fill.
    const head = /(?:групп|group|flight)\s*№?\s*(\d+)/i.exec(text.join(' '));
    const numCell = text.find(c => /^\d{1,2}$/.test(c));
    if (head && !text.some(c => findPid(c))) { heading = Number(head[1]); return; }
    const names = text.map(c => ({ c, pid: findPid(c) })).filter(x => x.pid);
    if (!names.length) return;
    const n = numCell ? Number(numCell) : (heading || 1);
    const g = byNumber.get(n) || { pids: [], teeTime: '' };
    names.forEach(x => { if (!g.pids.includes(x.pid)) g.pids.push(x.pid); });
    g.teeTime = g.teeTime || timeIn(text);
    byNumber.set(n, g);
  });

  const groups = [...byNumber.entries()].sort((a, b) => a[0] - b[0]).map(([, g]) => g);
  const matchedSet = new Set(groups.flatMap(g => g.pids));
  const unmatched = (rows || []).flatMap(cells => (Array.isArray(cells) ? cells : []))
    .filter(c => c && /[^\d:.\s]/.test(c) && nameKey(c) && !findPid(c)
      && !/групп|group|flight|нэр|name|tee|цаг/i.test(c));
  return { groups, matched: matchedSet.size, unmatched: [...new Set(unmatched)].slice(0, 8) };
}

// The flights groupsFromRows read, as a round's map: numbered in their order.
export const importedFlights = (list, round = 1) => Object.fromEntries((list || []).map((g, i) => [`g_${round}_${i + 1}`, {
  number: i + 1,
  teeTime: g.teeTime || '',
  players: Object.fromEntries(g.pids.map(pid => [pid, true]))
}]));
