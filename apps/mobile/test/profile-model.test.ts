import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COURSE_DATA } from '@ubgolf/core/courses';
import { GHIN_STAGE } from '@ubgolf/core/ghin';
import { setLang, t } from '../src/i18n/index.ts';
import {
  ASK_AGAIN_MS, CHART_HEIGHT, FIRST_SCORES, chartNearest, ghinDue, ghinKnown, historyChart, mayAskAgain, profilePage, readViewer, seesGhin,
  type Ask, type GhinPart, type GhinRead, type GhinState, type ProfilePage, type Viewer,
} from '../src/profile/profile-model.ts';

/** In English for as long as `run` takes, and Mongolian again after it. */
function inEnglish(run: () => void) {
  setLang('en');
  try { run(); } finally { setLang('mn'); }
}

// ---- A member, and what the server keeps of them at GHIN (stand-ins: nobody's real record) ----

const HOUR = 3600000;
const DAY = 24 * HOUR;
// The morning of 11 May 2027 in Ulaanbaatar.
const NOW = Date.UTC(2027, 4, 11, 3, 0);
const ME = 'u_1767225600000_ab12';   // made on 1 January 2026, by its own word

const RECORD = {
  id: 'u_someone_else', firstName: 'Тэмүүлэн', lastName: 'Бат', username: 'temka', gender: 'male', ghinNumber: '1234567', role: 'admin',
  createdAt: Date.UTC(2026, 2, 1), communities: ['all', 'c_seniors', 'c_friends'],
};
const viewerOf = (more: Record<string, unknown> = {}): Viewer => readViewer({ ...RECORD, ...more }, ME);
const ADMIN = viewerOf();

/** ghin/{id} as the server keeps it (functions/ghin.js: recordOf). */
const INDEX = {
  number: '1234567', found: true, name: 'Temuulen Bat', club: 'UB Golf Club', association: 'MGA', status: 'Active',
  hi: '14.2', hiValue: 14.2, lowHi: '12.9', revDate: '2027-05-10', withdrawn: false, env: 'production', syncedAt: NOW - HOUR,
};

/** Twenty scores, a week apart, the newest first: eight of them counted. */
const USED = new Set([1, 3, 5, 6, 9, 12, 14, 17]);
const REVISION = Array.from({ length: 20 }, (_, i) => ({
  date: new Date(Date.UTC(2027, 4, 9) - i * 7 * DAY).toISOString().slice(0, 10),
  score: 84 + ((i * 7) % 12), used: USED.has(i), id: `s${i}`, diff: 12 + ((i * 3) % 8) + 0.4,
  holes: 18, course: 'Sky Resort Golf Club', tee: 'White', rating: 69.4, slope: 127, type: 'H',
}));
const HISTORY = [
  { date: '2026-05-20', hi: '16.8', value: 16.8 }, { date: '2026-07-01', hi: '16.1', value: 16.1 }, { date: '2026-08-15', hi: '15.2', value: 15.2 },
  { date: '2026-09-20', hi: '14.0', value: 14 }, { date: '2026-10-24', hi: '12.9', value: 12.9 }, { date: '2027-04-11', hi: '13.5', value: 13.5 },
  { date: '2027-04-25', hi: '14.6', value: 14.6 }, { date: '2027-05-02', hi: '13.9', value: 13.9 }, { date: '2027-05-10', hi: '14.2', value: 14.2 },
];
/** ghinScores/{id} as the server keeps it (functions/ghin.js: scoresByNumber). */
const SCORES = {
  number: '1234567', env: 'production', syncedAt: NOW - HOUR, visibility: 'everyone',
  revision: REVISION, recent: [] as unknown[], stats: { count: 20, low: 83, high: 95, average: 88.7 }, history: HISTORY,
};
const NEW_SCORE = { date: '2027-05-10', score: 88, used: false, id: 'n1', diff: 16.4, holes: 18, course: 'Chinggis Khaan Golf Course', tee: 'White', rating: 69.2, slope: 119 };

const IDLE: Ask = { state: 'idle' };
const ASKING: Ask = { state: 'asking' };
const refused = (code: string, status = 502): Ask => ({ state: 'failed', why: Object.assign(new Error(code), { code, status }) });

/** Where the reading stands when the two stored records are these, read a moment ago. */
function stateOf(viewer: Viewer, read: GhinRead, more: Partial<GhinState> = {}): GhinState {
  return { stored: 'read', ...ghinKnown(viewer, read), indexAsk: IDLE, scoresAsk: IDLE, ...more };
}
type PageOpts = { viewer?: Viewer; index?: unknown; scores?: unknown; more?: Partial<GhinState>; open?: boolean; games?: unknown; follows?: unknown; followers?: unknown };
function pageOf(o: PageOpts = {}): ProfilePage {
  const viewer = o.viewer ?? ADMIN;
  const read: GhinRead = { stored: { index: o.index === undefined ? INDEX : o.index, scores: o.scores === undefined ? SCORES : o.scores } };
  return profilePage({
    viewer, ghin: stateOf(viewer, read, o.more), now: NOW, t, open: o.open ?? false,
    games: o.games === undefined ? [] : o.games, follows: o.follows === undefined ? {} : o.follows, followers: o.followers === undefined ? {} : o.followers,
  });
}
type ReadPart = Extract<GhinPart, { state: 'read' }>;
/** The GHIN part of a page on which it is drawn in full. */
function ghinOf(page: ProfilePage): ReadPart {
  assert.ok(page.ghin && page.ghin.state === 'read', 'the GHIN part is drawn');
  return page.ghin as ReadPart;
}

/** Every word a page shows, in the order it is put together; what is only read out aloud is left aside. */
function shownWords(node: unknown, out: string[] = []): string[] {
  if (typeof node === 'string') { out.push(node); return out; }
  if (Array.isArray(node)) { for (const item of node) shownWords(item, out); return out; }
  if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      if (['said', 'about', 'key', 'state', 'points', 'anchor'].includes(key)) continue;
      shownWords(value, out);
    }
  }
  return out;
}

// ---- Who the page is of ----

test('the member is read from their record, and is who the phone is signed in as', () => {
  assert.deepEqual(ADMIN, {
    id: ME, firstName: 'Тэмүүлэн', lastName: 'Бат', username: 'temka', name: '', fullName: '', gender: 'male', ghinNumber: '1234567', role: 'admin',
    createdAt: Date.UTC(2026, 2, 1), communities: ['c_seniors', 'c_friends'],
  });
  // What is no record reads as a member with nothing to their name.
  for (const none of [null, undefined, 'x', 5, true, [], [RECORD]]) {
    assert.deepEqual(readViewer(none, ME), {
      id: ME, firstName: '', lastName: '', username: '', name: '', fullName: '', gender: '', ghinNumber: '', role: '', createdAt: null, communities: [],
    });
  }
  assert.equal(readViewer(RECORD, 'no/such').id, '');
});

test('GHIN is shown to a member the trial is open to who has a GHIN number of their own', () => {
  assert.equal(GHIN_STAGE, 'admin', 'the trial switch: this file is written for the trial');
  assert.equal(seesGhin(ADMIN), true);
  assert.equal(seesGhin(viewerOf({ ghinNumber: '12345678' })), true);
  assert.equal(seesGhin(viewerOf({ ghinNumber: 1234567 })), true);
  assert.equal(seesGhin(viewerOf({ ghinNumber: ' 123-4567 ' })), true);
  for (const role of ['', 'member', 'marshal', 'coach', 'Admin', undefined]) assert.equal(seesGhin(viewerOf({ role })), false, String(role));
  for (const ghinNumber of ['', undefined, null, '123456', '123456789', 'abc', {}, [], true]) assert.equal(seesGhin(viewerOf({ ghinNumber })), false, JSON.stringify(ghinNumber));
  assert.equal(seesGhin(readViewer(null, ME)), false);
});

// ---- The card ----

test('the card: initials, the name, since when, and whether a man or a woman', () => {
  assert.deepEqual(pageOf().card, { initials: 'БТ', name: 'Б. Тэмүүлэн', line: '2026 оноос гишүүн · Эрэгтэй' });
  assert.deepEqual(pageOf({ viewer: viewerOf({ gender: 'female' }) }).card.line, '2026 оноос гишүүн · Эмэгтэй');
  // A record that does not say which is shown neither.
  for (const gender of ['', undefined, 'Male', 'other', 1]) assert.equal(pageOf({ viewer: viewerOf({ gender }) }).card.line, '2026 оноос гишүүн', String(gender));
  // No day in the record: the day the member's id was made of.
  assert.equal(pageOf({ viewer: viewerOf({ createdAt: undefined }) }).card.line, '2026 оноос гишүүн · Эрэгтэй');
  // Neither says when: the line is what is left, or nothing.
  const undated = (more: Record<string, unknown>) => profilePage({
    viewer: readViewer({ ...RECORD, createdAt: 'long ago', ...more }, 'u_x'), ghin: stateOf(ADMIN, {}), games: [], follows: {}, followers: {}, now: NOW, t, open: false,
  }).card;
  assert.equal(undated({}).line, 'Эрэгтэй');
  assert.equal(undated({ gender: '' }).line, '');
  // A day that has not been yet is no day.
  assert.equal(pageOf({ viewer: viewerOf({ createdAt: NOW + 3 * DAY }) }).card.line, '2026 оноос гишүүн · Эрэгтэй');
  // The name as Account writes it: the given name alone, the nickname, the name, and a dash for nobody.
  assert.deepEqual(pageOf({ viewer: viewerOf({ lastName: '' }) }).card, { initials: 'Т', name: 'Тэмүүлэн', line: '2026 оноос гишүүн · Эрэгтэй' });
  assert.equal(pageOf({ viewer: viewerOf({ firstName: '', lastName: '' }) }).card.name, 'temka');
  assert.deepEqual(pageOf({ viewer: readViewer({ name: 'Bat Temuulen' }, ME) }).card, { initials: 'BT', name: 'Bat Temuulen', line: '2026 оноос гишүүн' });
  assert.deepEqual(pageOf({ viewer: readViewer(null, ME) }).card, { initials: '?', name: '—', line: '2026 оноос гишүүн' });
  inEnglish(() => {
    assert.equal(pageOf().card.line, 'Member since 2026 · Male');
    assert.equal(pageOf({ viewer: viewerOf({ gender: 'female' }) }).card.line, 'Member since 2026 · Female');
  });
});

// ---- Who is shown what ----

test('a member who is not shown GHIN has the card and the six figures, and no handicap of any kind', () => {
  for (const viewer of [viewerOf({ role: 'member' }), viewerOf({ ghinNumber: '' }), readViewer(null, ME)]) {
    const page = pageOf({ viewer });
    assert.equal(page.ghin, null);
    assert.equal(page.stats.cells.length, 6);
    assert.equal(shownWords(page).some(w => /handicap|ghin|h\.i\.|diff/i.test(w)), false);
  }
});

test('until the stored records are read the GHIN part is one tile that says so, and one that says they could not be', () => {
  const page = (stored: GhinState['stored']) => profilePage({
    viewer: ADMIN, ghin: { stored, index: null, scores: null, indexAsk: IDLE, scoresAsk: IDLE }, games: null, follows: null, followers: null, now: NOW, t, open: false,
  }).ghin;
  assert.deepEqual(page('reading'), { state: 'reading', title: 'Handicap Index®' });
  // The mark has its symbol in the title, and is bare where the words name it again.
  assert.deepEqual(page('failed'), { state: 'failed', title: 'Handicap Index®', words: 'Handicap Index уншигдсангүй' });
  inEnglish(() => assert.deepEqual(page('failed'), { state: 'failed', title: 'Handicap Index®', words: 'Handicap Index could not be read' }));
});

// ---- What is read, and what is asked for ----

test('of the stored record and the server\'s answer, the page shows the one read from GHIN later', () => {
  const older = { ...INDEX, hi: '15.0', syncedAt: NOW - 30 * HOUR };
  const newer = { ...INDEX, hi: '14.2', syncedAt: NOW - HOUR };
  assert.equal(ghinKnown(ADMIN, { stored: { index: older, scores: null } }).index?.hi, '15.0');
  assert.equal(ghinKnown(ADMIN, { askedIndex: newer }).index?.hi, '14.2');
  assert.equal(ghinKnown(ADMIN, { stored: { index: older, scores: null }, askedIndex: newer }).index?.hi, '14.2');
  // The stored one read again after the answer — the server's nightly reading — is the later one.
  assert.equal(ghinKnown(ADMIN, { stored: { index: newer, scores: null }, askedIndex: older }).index?.hi, '14.2');
  // As old as each other: the answer.
  assert.equal(ghinKnown(ADMIN, { stored: { index: { ...newer, hi: '1.0' }, scores: null }, askedIndex: { ...newer, hi: '2.0' } }).index?.hi, '2.0');
  // The same of the scoring record.
  const then = { ...SCORES, message: 'then', syncedAt: NOW - 30 * HOUR };
  const since = { ...SCORES, message: 'since', syncedAt: NOW - HOUR };
  assert.equal(ghinKnown(ADMIN, { stored: { index: null, scores: then }, askedScores: since }).scores?.message, 'since');
  assert.equal(ghinKnown(ADMIN, { stored: { index: null, scores: since }, askedScores: then }).scores?.message, 'since');
  assert.equal(ghinKnown(ADMIN, { stored: { index: null, scores: { ...since, message: 'stored' } }, askedScores: { ...since, message: 'answered' } }).scores?.message, 'answered');
  assert.deepEqual(ghinKnown(ADMIN, {}), { index: null, scores: null });
});

test('a record about another GHIN number is not the member\'s, and what is no record is none', () => {
  const other = { ...INDEX, number: '7654321' };
  assert.deepEqual(ghinKnown(ADMIN, { stored: { index: other, scores: { ...SCORES, number: '7654321' } }, askedIndex: other, askedScores: { ...SCORES, number: 7654321 } }), { index: null, scores: null });
  // One number in two spellings is one number.
  assert.equal(ghinKnown(ADMIN, { stored: { index: { ...INDEX, number: 1234567 }, scores: { ...SCORES, number: '01234567' } } }).index?.hi, '14.2');
  assert.equal(ghinKnown(ADMIN, { stored: { index: null, scores: { ...SCORES, number: '01234567' } } }).scores?.revision.length, 20);
  for (const none of [null, undefined, '', 'x', 0, 14.2, true, [], [INDEX], { number: { toString: 1, valueOf: 1 } }, { number: ['1234567'] }]) {
    assert.deepEqual(ghinKnown(ADMIN, { stored: { index: none, scores: none }, askedIndex: none, askedScores: none }), { index: null, scores: null }, JSON.stringify(none));
  }
});

test('a scoring record whose scores were kept back is none to an admin until the server answers them in full', () => {
  const withheld = { number: '1234567', env: 'production', syncedAt: NOW - HOUR, visibility: 'club', withheld: true };
  assert.equal(ghinKnown(ADMIN, { stored: { index: INDEX, scores: withheld } }).scores, null);
  assert.equal(ghinKnown(ADMIN, { stored: { index: INDEX, scores: withheld }, askedScores: { ...SCORES, visibility: 'club' } }).scores?.revision.length, 20);
  // Anyone else is shown that it was kept back.
  const member = viewerOf({ role: 'member' });
  assert.equal(ghinKnown(member, { stored: { index: INDEX, scores: withheld } }).scores?.withheld, true);
  // «Kept back» is a yes and nothing else.
  assert.equal(ghinKnown(ADMIN, { stored: { index: INDEX, scores: { ...SCORES, withheld: 'true' } } }).scores?.revision.length, 20);
  // What the server answers an admin is shown as it answered: kept back too, should it ever answer so.
  assert.equal(ghinKnown(ADMIN, { stored: { index: INDEX, scores: null }, askedScores: withheld }).scores?.withheld, true);
  assert.equal(ghinKnown(ADMIN, { stored: { index: INDEX, scores: withheld }, askedScores: withheld }).scores?.withheld, true);
});

test('the server is asked for what is not stored, what is a day old, and a history that is missing', () => {
  const due = (index: unknown, scores: unknown, askedAt?: number, viewer = ADMIN) => ghinDue(viewer, { index, scores }, NOW, askedAt);
  const fresh = { index: false, scores: false, forHistory: false };
  assert.deepEqual(due(INDEX, SCORES), fresh);
  assert.deepEqual(due(null, null), { index: true, scores: true, forHistory: false });
  // A day, and no less.
  assert.deepEqual(due({ ...INDEX, syncedAt: NOW - DAY }, { ...SCORES, syncedAt: NOW - DAY }), fresh);
  assert.deepEqual(due({ ...INDEX, syncedAt: NOW - DAY - 1 }, SCORES), { index: true, scores: false, forHistory: false });
  assert.deepEqual(due(INDEX, { ...SCORES, syncedAt: NOW - DAY - 1 }), { index: false, scores: true, forHistory: false });
  // A record that does not say when it was read, or says it in words, is as good as none.
  assert.deepEqual(due({ ...INDEX, syncedAt: undefined }, { ...SCORES, syncedAt: 'today' }), { index: true, scores: true, forHistory: false });
  // One about another number is none.
  assert.deepEqual(due({ ...INDEX, number: '7654321' }, { ...SCORES, number: '7654321' }), { index: true, scores: true, forHistory: false });
  // A young record with scores and no history is asked for again, for the history — but not within ten minutes of the last asking.
  const noHistory = { ...SCORES, history: undefined };
  assert.deepEqual(due(INDEX, noHistory), { index: false, scores: true, forHistory: true });
  assert.deepEqual(due(INDEX, noHistory, NOW - 9 * 60000), fresh);
  assert.deepEqual(due(INDEX, noHistory, NOW - 10 * 60000), { index: false, scores: true, forHistory: true });
  // Not one with no scores to have a history of, and not one that is due anyway.
  assert.deepEqual(due(INDEX, { ...noHistory, revision: [] }), fresh);
  assert.deepEqual(due(INDEX, { ...noHistory, syncedAt: NOW - 2 * DAY }), { index: false, scores: true, forHistory: false });
  // Kept back: an admin asks at once, anyone else when it is a day old — and never for a history, which is kept back with the scores.
  const withheld = { number: '1234567', env: 'production', syncedAt: NOW - HOUR, visibility: 'club', withheld: true };
  assert.deepEqual(due(INDEX, withheld), { index: false, scores: true, forHistory: false });
  assert.deepEqual(due(INDEX, withheld, 0, viewerOf({ role: 'member' })), fresh);
  assert.deepEqual(due(INDEX, { ...withheld, syncedAt: NOW - 2 * DAY }, 0, viewerOf({ role: 'member' })), { index: false, scores: true, forHistory: false });
});

test('on a page left open the server is asked again only ten minutes on', () => {
  assert.equal(ASK_AGAIN_MS, 10 * 60000);
  // Not asked yet on this visit: whatever the clock says.
  assert.equal(mayAskAgain(0, NOW), true);
  assert.equal(mayAskAgain(0, 1000), true);
  // Asked: not again in the same moment, nor a moment short of ten minutes.
  assert.equal(mayAskAgain(NOW, NOW), false);
  assert.equal(mayAskAgain(NOW - 2 * 60000, NOW), false);
  assert.equal(mayAskAgain(NOW - 10 * 60000 + 1, NOW), false);
  // Ten minutes on, and later.
  assert.equal(mayAskAgain(NOW - 10 * 60000, NOW), true);
  assert.equal(mayAskAgain(NOW - 11 * 60000, NOW), true);
  assert.equal(mayAskAgain(NOW - DAY, NOW), true);
  // A clock that was set back: what counts is how far apart the two moments are.
  assert.equal(mayAskAgain(NOW + 60000, NOW), false);
  assert.equal(mayAskAgain(NOW + 10 * 60000 - 1, NOW), false);
  assert.equal(mayAskAgain(NOW + 10 * 60000, NOW), true);
});

// ---- The Handicap Index card ----

test('the index card: whose index it is at GHIN and when it was revised, the index, and three figures under it', () => {
  assert.deepEqual(ghinOf(pageOf()).index, {
    title: 'Handicap Index®',
    sub: 'GHIN® · Temuulen Bat · 2027.05.10',
    failed: false,
    index: '14.2',
    cells: [
      { key: 'low', label: 'Low H.I.™', value: '12.9' },
      { key: 'last', label: 'Сүүлийн оноо', value: '84' },
      { key: 'counted', label: 'Тооцогдсон', value: '8 / 20' },
    ],
    trial: '',
    said: 'Handicap Index®: 14.2',
  });
  inEnglish(() => assert.deepEqual(ghinOf(pageOf()).index.cells.map(c => c.label), ['Low H.I.™', 'Latest score', 'Counted']));
  // The latest score is the newest there is: one posted since the revision.
  assert.equal(ghinOf(pageOf({ scores: { ...SCORES, recent: [NEW_SCORE] } })).index.cells[1].value, '88');
});

test('the index is written as the guide writes one, and what GHIN does not say is a dash', () => {
  const index = (more: Record<string, unknown>) => ghinOf(pageOf({ index: { ...INDEX, ...more } })).index;
  assert.deepEqual(['14.2', '+1.2', 'NH', '12.3M', '7', 7, -0.4, ' 9.9 '].map(hi => index({ hi }).index), ['14.2', '+1.2', 'NH', '12.3M', '7.0', '7.0', '+0.4', '9.9']);
  // What is no index where the index is written: the number behind it, as the guide writes one — the page says one
  // index throughout, and the strokes from each tee are worked out from that number. With no number either, a dash.
  for (const hi of [undefined, null, '', 'twelve', 99, '99.9', {}, []]) {
    assert.equal(index({ hi }).index, '14.2', JSON.stringify(hi));
    assert.equal(index({ hi, hiValue: -1.2 }).said, 'Handicap Index®: +1.2', JSON.stringify(hi));
    assert.equal(index({ hi, hiValue: undefined }).index, '—', JSON.stringify(hi));
  }
  // A record that does not say whether a golfer was found has one (as V1 reads it); one that says no shows no index,
  // whatever else stands in it.
  assert.deepEqual([index({ found: undefined }).index, index({ found: undefined }).cells.length], ['14.2', 3]);
  assert.deepEqual([index({ found: false }).index, index({ found: false }).cells, index({ found: false }).said], ['—', [], 'Handicap Index®: —']);
  assert.deepEqual(['12.9', '+2.0', 12, undefined, 'low'].map(lowHi => index({ lowHi }).cells[0].value), ['12.9', '+2.0', '12.0', '—', '—']);
  // The line under the title holds what there is to say.
  assert.equal(index({ name: undefined }).sub, 'GHIN® · 2027.05.10');
  assert.equal(index({ revDate: undefined }).sub, 'GHIN® · Temuulen Bat');
  assert.equal(index({ name: 5, revDate: '2027-02-30' }).sub, 'GHIN®');
  assert.equal(index({ revDate: '2027-05-10T07:00:00Z' }).sub, 'GHIN® · Temuulen Bat · 2027.05.10');
  // No scoring record: the two figures that come from it are not known.
  assert.deepEqual(ghinOf(pageOf({ scores: null })).index.cells.map(c => c.value), ['12.9', '—', '—']);
  assert.deepEqual(ghinOf(pageOf({ scores: { ...SCORES, revision: [], recent: [NEW_SCORE] } })).index.cells.map(c => c.value), ['12.9', '88', '—']);
  // A revision none of whose scores counts yet: nought of them, not a dash.
  const uncounted = [{ ...REVISION[0], used: false }, { ...REVISION[2], used: false }];
  assert.deepEqual(ghinOf(pageOf({ scores: { ...SCORES, revision: uncounted } })).index.cells.map(c => c.value), ['12.9', '84', '0 / 2']);
});

test('data from the trial copy of GHIN is marked so on every tile it stands in', () => {
  const live = ghinOf(pageOf());
  assert.deepEqual([live.index.trial, live.courses?.trial, live.scores.trial, live.history?.trial], ['', false, false, false]);
  const trial = ghinOf(pageOf({ index: { ...INDEX, env: 'staging' }, scores: { ...SCORES, env: 'staging' } }));
  assert.deepEqual([trial.index.trial, trial.courses?.trial, trial.scores.trial, trial.history?.trial], ['Туршилтын өгөгдөл: өнөөдрийн тоо биш', true, true, true]);
  // Each tile by the record it is drawn from. The card is the index's: by the index's record, and by the scores'
  // only where there is no index record to go by (as V1's tile has it).
  const mixed = ghinOf(pageOf({ scores: { ...SCORES, env: 'staging' } }));
  assert.deepEqual([mixed.index.trial !== '', mixed.courses?.trial, mixed.scores.trial, mixed.history?.trial], [false, false, true, true]);
  const other = ghinOf(pageOf({ index: { ...INDEX, env: 'staging' } }));
  assert.deepEqual([other.index.trial !== '', other.courses?.trial, other.scores.trial, other.history?.trial], [true, true, false, false]);
  const scoresOnly = ghinOf(pageOf({ index: null, scores: { ...SCORES, env: 'staging' } }));
  assert.deepEqual([scoresOnly.index.trial !== '', scoresOnly.courses, scoresOnly.scores.trial, scoresOnly.history?.trial], [true, null, true, true]);
  inEnglish(() => assert.equal(ghinOf(pageOf({ index: { ...INDEX, env: 'staging' } })).index.trial, 'Trial data: not today\'s figures'));
  // Only the trial copy is marked: a record that does not say where it was read from is not.
  const unsaid = ghinOf(pageOf({ index: { ...INDEX, env: undefined }, scores: { ...SCORES, env: undefined } }));
  assert.deepEqual([unsaid.index.trial, unsaid.courses?.trial, unsaid.scores.trial, unsaid.history?.trial], ['', false, false, false]);
});

test('where there is no index the card says what is going on, and a refusal can be asked again', () => {
  const card = (more: Partial<GhinState>, index: unknown = null) => ghinOf(pageOf({ index, more })).index;
  // GHIN has no golfer under the number: an answer, not a failure.
  assert.deepEqual(card({}, { number: '1234567', found: false, env: 'production', syncedAt: NOW - HOUR }), {
    title: 'Handicap Index®', sub: 'Энэ GHIN® дугаартай тоглогч олдсонгүй.', failed: false, index: '—', cells: [], trial: '', said: 'Handicap Index®: —',
  });
  assert.equal(card({ indexAsk: ASKING }).sub, 'GHIN® · уншиж байна…');
  assert.equal(card({ indexAsk: ASKING }).failed, false);
  assert.equal(card({}).sub, 'GHIN® · мэдээлэл алга');
  const why = (ask: Ask) => { const c = card({ indexAsk: ask }); assert.equal(c.failed, true); assert.equal(c.index, '—'); assert.deepEqual(c.cells, []); return c.sub; };
  assert.equal(why(refused('NOT_FOUND', 404)), 'Энэ GHIN® дугаартай тоглогч олдсонгүй.');
  assert.equal(why(refused('NO_GHIN', 400)), 'GHIN® дугаар бүртгэгдээгүй байна.');
  assert.equal(why(refused('UNAUTHENTICATED', 401)), 'Үүнийг уншихын тулд аппаас гараад дахин нэвтэрнэ үү.');
  assert.equal(why(refused('NOT_CONFIGURED', 500)), 'GHIN® холболт хараахан идэвхжээгүй байна.');
  assert.equal(why(refused('LOGIN_REFUSED')), 'GHIN® холболт хараахан идэвхжээгүй байна.');
  assert.equal(why({ state: 'failed', why: Object.assign(new Error('404'), { status: 404, code: null }) }), 'GHIN® холболт хараахан идэвхжээгүй байна.');
  assert.equal(why({ state: 'failed', why: new TypeError('Network request failed') }), 'Сүлжээний алдаа. Холболтоо шалгаад дахин оролдоно уу.');
  for (const ask of [refused('GHIN_UNREACHABLE'), refused('GHIN_ERROR'), refused('TOO_MANY', 429), refused('FORBIDDEN', 403), refused('BAD_GHIN', 400), refused('WHATEVER'),
    { state: 'failed', why: new Error('timeout') } as Ask, { state: 'failed', why: undefined } as Ask, { state: 'failed', why: 'no' } as Ask]) {
    assert.equal(why(ask), 'GHIN® холболт амжилтгүй боллоо. Дараа дахин оролдоно уу.');
  }
  // A refusal that holds something else where its name should stand has no name, and is told by the rest of it.
  const odd = (code: unknown, more: Record<string, unknown>) => why({ state: 'failed', why: { code, ...more } });
  for (const code of [7, true, {}, ['NOT_FOUND'], { toString: 1, valueOf: 1 }]) {
    assert.equal(odd(code, { status: 502 }), 'GHIN® холболт амжилтгүй боллоо. Дараа дахин оролдоно уу.');
    assert.equal(odd(code, { status: 404 }), 'GHIN® холболт хараахан идэвхжээгүй байна.');
    assert.equal(odd(code, { name: 'TypeError' }), 'Сүлжээний алдаа. Холболтоо шалгаад дахин оролдоно уу.');
  }
  inEnglish(() => {
    assert.equal(card({}, { number: '1234567', found: false }).sub, 'No golfer was found under this GHIN® number.');
    assert.equal(card({ indexAsk: ASKING }).sub, 'GHIN® · reading…');
    assert.equal(card({}).sub, 'GHIN® · nothing on record');
    assert.equal(why(refused('NO_GHIN', 400)), 'No GHIN® number is on record.');
    assert.equal(why(refused('UNAUTHENTICATED', 401)), 'To read this, sign out of the app and sign in again.');
    assert.equal(why(refused('NOT_CONFIGURED', 500)), 'The GHIN® connection is not switched on yet.');
    assert.equal(why(refused('GHIN_ERROR')), 'The GHIN® connection failed. Try again later.');
  });
  // An index that is shown stays as it is when a newer one cannot be had.
  const kept = ghinOf(pageOf({ more: { indexAsk: refused('GHIN_UNREACHABLE') } })).index;
  assert.deepEqual([kept.sub, kept.failed, kept.index], ['GHIN® · Temuulen Bat · 2027.05.10', false, '14.2']);
});

// ---- The strokes from each tee ----

const teesOf = (page: ProfilePage) => (ghinOf(page).courses?.courses ?? []).map(c => [c.name, c.par, ...c.groups.map(g => [g.key, g.head, g.tees.map(tee => `${tee.name} ${tee.strokes} ${tee.ratings}`).join(', ')].filter(Boolean).join(': '))]);

test('the strokes the index is worth from every tee that is rated for the member', () => {
  const tile = ghinOf(pageOf()).courses!;
  assert.equal(tile.title, 'Course Handicap™');
  assert.equal(tile.sub, 'Handicap Index 14.2 · tee бүрээс авах цохилт');
  assert.equal(tile.legend, 'Course Handicap = H.I.™ × Slope Rating™ ÷ 113 + (Course Rating™ − par)');
  assert.deepEqual(teesOf(pageOf()), [
    ['Sky Resort Golf Club', 'PAR 72', 'own: Black 18 73.8/132, Blue 16 71.4/131, White 13 69.4/127, Gold 10 67.0/121, Red 6 64.3/111'],
    ['Chinggis Khaan Golf Course', 'PAR 72', 'own: White 12 69.2/119, Red 8 66.1/108'],
    ['Horizon Hills Golf & Country Club', 'PAR 72', 'own: Gold 19 73.6/136, Blue 17 71.9/134, White 13 69.2/128'],
    ['Forest City Classic Golf Course', 'PAR 72', 'own: Black 20 74.0/140, Blue 16 71.5/135, White 13 69.0/131'],
    ['Forest City Legacy Golf Course', 'PAR 72', 'own: Black 19 74.8/130, Blue 15 72.0/123, White 12 69.2/117'],
  ]);
  assert.deepEqual(teesOf(pageOf({ viewer: viewerOf({ gender: 'female' }) })), [
    ['Sky Resort Golf Club', 'PAR 72', 'own: Blue 25 78.6/143, White 21 75.8/138, Gold 18 72.8/134, Red 12 69.1/122'],
    ['Chinggis Khaan Golf Course', 'PAR 72', 'own: White 20 75.2/133, Red 15 71.2/127'],
    ['Horizon Hills Golf & Country Club', 'PAR 72', 'own: White 21 76.3/132, Red 17 73.4/126'],
    ['Forest City Classic Golf Course', 'PAR 72', 'own: Red 15 70.8/127'],
    ['Forest City Legacy Golf Course', 'PAR 72', 'own: Red 12 69.8/115'],
  ]);
  assert.equal(tile.courses[0].groups[0].tees[3].said, 'Gold: Course Handicap 10, Course Rating 67.0, Slope Rating 121');
  // A tee is known by the registry's own word for it, which the page does not show.
  assert.deepEqual(tile.courses[1].groups[0].tees.map(tee => [tee.key, tee.name]), [['white', 'White'], ['redMen', 'Red']]);
  inEnglish(() => assert.equal(ghinOf(pageOf()).courses!.sub, 'Handicap Index 14.2 · strokes from each tee'));
});

test('a course rated for one set of players only shows that set, and no heading with nothing under it', () => {
  // A stand-in course, in the registry for as long as this test takes: one tee, rated for men.
  const registry = COURSE_DATA as Record<string, unknown>;
  registry['Stand-in Links'] = { key: 'standin', par: 72, tees: { white: { rating: 70.1, slope: 120 } } };
  try {
    const last = (gender: string) => teesOf(pageOf({ viewer: viewerOf({ gender }) })).at(-1);
    assert.deepEqual(last(''), ['Stand-in Links', 'PAR 72', 'men: эрэгтэй тоглогчид: White 13 70.1/120']);
    assert.deepEqual(last('male'), ['Stand-in Links', 'PAR 72', 'own: White 13 70.1/120']);
    // A member the course has no tee rated for is not shown it.
    assert.equal(last('female')?.[0], 'Forest City Legacy Golf Course');
  } finally {
    delete registry['Stand-in Links'];
  }
  assert.equal(teesOf(pageOf()).length, 5);
});

test('a member whose record does not say which ratings are theirs is shown both sets, each under whose it is', () => {
  assert.deepEqual(teesOf(pageOf({ viewer: viewerOf({ gender: '' }) })), [
    ['Sky Resort Golf Club', 'PAR 72', 'men: эрэгтэй тоглогчид: Black 18 73.8/132, Blue 16 71.4/131, White 13 69.4/127, Gold 10 67.0/121, Red 6 64.3/111',
      'women: эмэгтэй тоглогчид: Blue 25 78.6/143, White 21 75.8/138, Gold 18 72.8/134, Red 12 69.1/122'],
    ['Chinggis Khaan Golf Course', 'PAR 72', 'men: эрэгтэй тоглогчид: White 12 69.2/119, Red 8 66.1/108', 'women: эмэгтэй тоглогчид: White 20 75.2/133, Red 15 71.2/127'],
    ['Horizon Hills Golf & Country Club', 'PAR 72', 'men: эрэгтэй тоглогчид: Gold 19 73.6/136, Blue 17 71.9/134, White 13 69.2/128', 'women: эмэгтэй тоглогчид: White 21 76.3/132, Red 17 73.4/126'],
    ['Forest City Classic Golf Course', 'PAR 72', 'men: эрэгтэй тоглогчид: Black 20 74.0/140, Blue 16 71.5/135, White 13 69.0/131', 'women: эмэгтэй тоглогчид: Red 15 70.8/127'],
    ['Forest City Legacy Golf Course', 'PAR 72', 'men: эрэгтэй тоглогчид: Black 19 74.8/130, Blue 15 72.0/123, White 12 69.2/117', 'women: эмэгтэй тоглогчид: Red 12 69.8/115'],
  ]);
  inEnglish(() => assert.deepEqual(ghinOf(pageOf({ viewer: viewerOf({ gender: '' }) })).courses!.courses[0].groups.map(g => g.head), ['for men', 'for women']));
});

test('a tee is named by its colour, never by who plays it', () => {
  for (const gender of ['male', 'female', '']) {
    for (const course of ghinOf(pageOf({ viewer: viewerOf({ gender }) })).courses!.courses) {
      for (const tee of course.groups.flatMap(g => g.tees)) {
        assert.match(tee.name, /^(Black|Blue|White|Gold|Red)$/, `${course.name}: ${tee.name}`);
        assert.match(tee.ratings, /^\d{2}\.\d\/\d{2,3}$/, 'a Course Rating to one decimal place, a Slope Rating whole');
        assert.equal(/\(L\)|ladies|lady|women|men/i.test(`${tee.name} ${tee.said}`), false);
      }
    }
  }
});

test('an index better than scratch gives strokes back, and where there is no number to work from there is no tile', () => {
  const plus = pageOf({ index: { ...INDEX, hi: '+1.2', hiValue: -1.2 } });
  assert.equal(ghinOf(plus).courses!.sub, 'Handicap Index +1.2 · tee бүрээс авах цохилт');
  assert.deepEqual(teesOf(plus)[0], ['Sky Resort Golf Club', 'PAR 72', 'own: Black 0 73.8/132, Blue +2 71.4/131, White +4 69.4/127, Gold +6 67.0/121, Red +9 64.3/111']);
  // An index the committee set keeps its letter in the line; the strokes are worked from the number behind it.
  assert.equal(ghinOf(pageOf({ index: { ...INDEX, hi: '14.2M' } })).courses!.sub, 'Handicap Index 14.2M · tee бүрээс авах цохилт');
  // Where the record holds only the number, or writes the index as a number, the line says it as the guide writes one.
  assert.equal(ghinOf(pageOf({ index: { ...INDEX, hi: undefined, hiValue: -1.2 } })).courses!.sub, 'Handicap Index +1.2 · tee бүрээс авах цохилт');
  assert.equal(ghinOf(pageOf({ index: { ...INDEX, hi: 14, hiValue: 14 } })).courses!.sub, 'Handicap Index 14.0 · tee бүрээс авах цохилт');
  for (const index of [null, { ...INDEX, found: false }, { ...INDEX, hi: 'NH', hiValue: undefined }, { ...INDEX, hiValue: '14.2' }, { ...INDEX, hiValue: 99 }]) {
    assert.equal(ghinOf(pageOf({ index })).courses, null);
  }
});

// ---- The scores ----

test('the scores: a line that counts them, three figures, eight rows and the rest behind «Бүгдийг харах»', () => {
  const tile = ghinOf(pageOf()).scores;
  assert.equal(FIRST_SCORES, 8);
  assert.deepEqual({ ...tile, rows: tile.rows.length }, {
    title: 'Сүүлийн 20 оноо', trial: false, state: 'list', words: '',
    sub: 'Сүүлийн 20 онооны шилдэг 8 нь тооцогдсон.',
    stats: [{ key: 'average', label: 'Дундаж', value: '88.7' }, { key: 'best', label: 'Шилдэг', value: '83' }, { key: 'worst', label: 'Муу', value: '95' }],
    head: ['Оноо', 'Огноо · талбай', 'Diff.™'],
    rows: 8,
    more: { open: false, label: 'Бүгдийг харах (20)' },
    legend: 'Handicap Index: тооцогдсон оноо',
  });
  assert.deepEqual(tile.rows[0], {
    key: 'r0', score: '84', course: 'Sky Resort Golf Club', meta: '2027.05.09 · White · 69.4/127 · H', tags: [], diff: '12.4', used: false, adjust: '',
    said: '84, Sky Resort Golf Club, 2027.05.09 · White · 69.4/127 · H, Score Differential 12.4',
  });
  assert.deepEqual(tile.rows[1], {
    key: 'r1', score: '91', course: 'Sky Resort Golf Club', meta: '2027.05.02 · White · 69.4/127 · H', tags: [], diff: '15.4', used: true, adjust: '',
    said: '91, Sky Resort Golf Club, 2027.05.02 · White · 69.4/127 · H, Score Differential 15.4, Тооцогдсон',
  });
  assert.deepEqual(tile.rows.map(r => r.used), [0, 1, 2, 3, 4, 5, 6, 7].map(i => USED.has(i)));
  const open = ghinOf(pageOf({ open: true })).scores;
  assert.equal(open.rows.length, 20);
  assert.deepEqual(open.more, { open: true, label: 'Хураах' });
  assert.deepEqual(open.rows.slice(0, 8), tile.rows, 'the first eight are the same rows either way');
  inEnglish(() => {
    const en = ghinOf(pageOf()).scores;
    assert.deepEqual([en.title, en.sub, en.head, en.more?.label, en.legend, en.stats.map(x => x.label)], [
      'Last 20 scores', 'Counted: the best 8 of the last 20 scores.', ['Score', 'Date · course', 'Diff.™'], 'Show all (20)', 'Handicap Index: counted score', ['Average', 'Best', 'Worst'],
    ]);
    assert.equal(ghinOf(pageOf({ open: true })).scores.more?.label, 'Show less');
    assert.equal(en.rows[1].said, '91, Sky Resort Golf Club, 2027.05.02 · White · 69.4/127 · H, Score Differential 15.4, Counted');
  });
});

test('eight scores need no «Бүгдийг харах», nine do', () => {
  const some = (n: number) => ghinOf(pageOf({ scores: { ...SCORES, revision: REVISION.slice(0, n) } })).scores;
  assert.deepEqual([some(8).rows.length, some(8).more], [8, null]);
  assert.deepEqual([some(9).rows.length, some(9).more], [8, { open: false, label: 'Бүгдийг харах (9)' }]);
  assert.deepEqual([some(1).rows.length, some(1).more], [1, null]);
});

test('a score posted since the revision stands first, marked new, and the line says that it waits', () => {
  const tile = ghinOf(pageOf({ scores: { ...SCORES, recent: [NEW_SCORE, { ...NEW_SCORE, id: 'n2', date: '2027-05-09', score: 90 }] } })).scores;
  assert.equal(tile.sub, 'Сүүлийн 20 онооны шилдэг 8 нь тооцогдсон. 2 шинэ оноо дараагийн шинэчлэлтээр орно.');
  assert.deepEqual(tile.rows.slice(0, 3).map(r => [r.key, r.score, r.tags.map(tag => tag.label).join(), r.used]), [['n0', '88', 'Шинэ', false], ['n1', '90', 'Шинэ', false], ['r2', '84', '', false]]);
  assert.equal(tile.more?.label, 'Бүгдийг харах (22)');
  assert.equal(tile.rows[0].said, '88, Chinggis Khaan Golf Course, 2027.05.10 · White · 69.2/119, Score Differential 16.4, Шинэ');
  const one = ghinOf(pageOf({ scores: { ...SCORES, recent: [NEW_SCORE] } })).scores;
  assert.equal(one.sub, 'Сүүлийн 20 онооны шилдэг 8 нь тооцогдсон. 1 шинэ оноо дараагийн шинэчлэлтээр орно.');
  inEnglish(() => {
    assert.equal(ghinOf(pageOf({ scores: { ...SCORES, recent: [NEW_SCORE] } })).scores.sub, 'Counted: the best 8 of the last 20 scores. 1 new score joins at the next revision.');
    assert.equal(ghinOf(pageOf({ scores: { ...SCORES, recent: [NEW_SCORE, NEW_SCORE] } })).scores.sub, 'Counted: the best 8 of the last 20 scores. 2 new scores join at the next revision.');
    assert.deepEqual(ghinOf(pageOf({ scores: { ...SCORES, recent: [NEW_SCORE] } })).scores.rows[0].tags, [{ key: 'new', label: 'New', said: 'New' }]);
  });
});

test('the line over the scores does not count a best of none', () => {
  const sub = (revision: unknown[], recent: unknown[] = []) => ghinOf(pageOf({ scores: { ...SCORES, revision, recent, stats: undefined } })).scores.sub;
  const uncounted = REVISION.slice(0, 2).map(s => ({ ...s, used: false }));
  assert.equal(sub(uncounted), 'Бүртгэгдсэн оноо: 2. Тооцогдсон оноо хараахан алга.');
  assert.equal(sub(uncounted, [NEW_SCORE]), 'Бүртгэгдсэн оноо: 2. Тооцогдсон оноо хараахан алга. 1 шинэ оноо дараагийн шинэчлэлтээр орно.');
  assert.equal(sub([], [NEW_SCORE, NEW_SCORE]), '2 шинэ оноо дараагийн шинэчлэлтээр орно.');
  assert.equal(sub(REVISION.slice(0, 3).map((s, i) => ({ ...s, used: i === 0 }))), 'Сүүлийн 3 онооны шилдэг 1 нь тооцогдсон.');
  inEnglish(() => {
    assert.equal(sub(uncounted), 'Scores on record: 2. None is counted yet.');
    assert.equal(sub(REVISION.slice(0, 3).map((s, i) => ({ ...s, used: i === 0 }))), 'Counted: the best 1 of the last 3 scores.');
  });
});

test('a score\'s row says what GHIN says of it, and no more', () => {
  const row = (score: Record<string, unknown>) => ghinOf(pageOf({ scores: { ...SCORES, revision: [{ date: '2027-05-09', score: 88, used: false, ...score }] } })).scores.rows[0];
  assert.deepEqual(row({}), { key: 'r0', score: '88', course: '—', meta: '2027.05.09', tags: [], diff: '—', used: false, adjust: '', said: '88, 2027.05.09' });
  // The rating to one decimal place, and only beside its slope.
  assert.equal(row({ tee: 'Gold', rating: 67, slope: 121 }).meta, '2027.05.09 · Gold · 67.0/121');
  assert.equal(row({ rating: 67 }).meta, '2027.05.09');
  assert.equal(row({ slope: 121 }).meta, '2027.05.09');
  assert.equal(row({ holes: 9, type: 'A' }).meta, '2027.05.09 · 9 нүх · A');
  assert.equal(row({ holes: 18 }).meta, '2027.05.09');
  // A playing-conditions adjustment with its sign: a minus, not a hyphen.
  assert.equal(row({ pcc: 1 }).meta, '2027.05.09 · PCC +1');
  assert.equal(row({ pcc: -2 }).meta, '2027.05.09 · PCC −2');
  assert.equal(row({ pcc: 0 }).meta, '2027.05.09');
  assert.equal(row({ tee: 'White', rating: 69.4, slope: 127, holes: 9, type: 'C', pcc: -1 }).meta, '2027.05.09 · White · 69.4/127 · 9 нүх · C · PCC −1');
  // Exceptional, a penalty score, and a differential that was adjusted: by how much, under it.
  assert.deepEqual(row({ exceptional: true, penalty: true }).tags, [
    { key: 'exceptional', label: 'E', said: 'Онцгой сайн оноо (Exceptional)' }, { key: 'penalty', label: 'P', said: 'Торгуулийн оноо' },
  ]);
  const adjusted = row({ diff: 16.4, rawDiff: 17.4, used: true, exceptional: true, course: 'Sky Resort Golf Club' });
  assert.deepEqual([adjusted.diff, adjusted.adjust, adjusted.used], ['16.4', '−1.0', true]);
  assert.equal(adjusted.said, '88, Sky Resort Golf Club, 2027.05.09, Score Differential 16.4, Тооцогдсон, Онцгой сайн оноо (Exceptional), Тохируулсан −1.0, анх 17.4');
  assert.equal(row({ diff: 16.4, rawDiff: 15.4 }).adjust, '+1.0');
  assert.equal(row({ diff: 16.4, rawDiff: 16.4 }).adjust, '');
  assert.equal(row({ rawDiff: 15.4 }).adjust, '');
  // A differential to one decimal place. One below nought — a round better than its tees are rated — with a minus,
  // not a hyphen, as the adjustment beside it has; and nought with no sign, however it comes to be written «0.0».
  assert.deepEqual([row({ diff: 0 }).diff, row({ diff: -1.25 }).diff, row({ diff: 7 }).diff], ['0.0', '−1.3', '7.0']);
  assert.deepEqual([row({ diff: -0.04 }).diff, row({ diff: 0.04 }).diff, row({ diff: -0.06 }).diff, row({ diff: -199 }).diff], ['0.0', '0.0', '−0.1', '−199.0']);
  const under = row({ diff: -2.4, rawDiff: -1.4, used: true });
  assert.deepEqual([under.diff, under.adjust], ['−2.4', '−1.0']);
  assert.equal(under.said, '88, 2027.05.09, Score Differential −2.4, Тооцогдсон, Тохируулсан −1.0, анх −1.4');
  // What it was before the adjustment, nought to the tenth: no sign there either.
  assert.equal(row({ diff: -1, rawDiff: -0.04 }).said, '88, 2027.05.09, Score Differential −1.0, Тохируулсан −1.0, анх 0.0');
  inEnglish(() => {
    assert.equal(row({ holes: 9 }).meta, '2027.05.09 · 9 holes');
    assert.equal(row({ diff: 16.4, rawDiff: 17.4, penalty: true }).said, '88, 2027.05.09, Score Differential 16.4, Penalty score, Adjusted −1.0, was 17.4');
  });
});

test('the three figures are GHIN\'s own, else worked out from the full rounds; an average to one decimal place', () => {
  const stats = (more: Record<string, unknown>) => ghinOf(pageOf({ scores: { ...SCORES, ...more } })).scores.stats.map(x => x.value);
  assert.deepEqual(stats({}), ['88.7', '83', '95']);
  assert.deepEqual(stats({ stats: { count: 20, low: 80, high: 100, average: 88 } }), ['88.0', '80', '100']);
  assert.deepEqual(stats({ stats: { count: 20, low: 80, high: 100, average: 88.65 } }), ['88.7', '80', '100']);
  // The best and the worst as a score is written: whole, and to one decimal place only where GHIN's figure is not whole.
  assert.deepEqual(stats({ stats: { count: 20, low: 79, high: 97.5, average: 88.44 } }), ['88.4', '79', '97.5']);
  assert.deepEqual(stats({ stats: { count: 20, low: 79.25, high: 97.96, average: 88 } }), ['88.0', '79.3', '98.0']);
  // GHIN sent none, or not all three: from the revision's eighteen-hole scores.
  const three = [{ ...REVISION[0], score: 90 }, { ...REVISION[1], score: 85 }, { ...REVISION[2], score: 40, holes: 9 }];
  assert.deepEqual(stats({ stats: undefined, revision: three }), ['87.5', '85', '90']);
  assert.deepEqual(stats({ stats: { low: 80 }, revision: three }), ['87.5', '85', '90']);
  // Nothing to say: no figures.
  assert.deepEqual(stats({ stats: undefined, revision: [three[2]] }), []);
});

test('where there are no scores to show, the tile says why', () => {
  const tile = (o: PageOpts) => { const x = ghinOf(pageOf(o)).scores; return [x.state, x.words, x.rows.length, x.more, x.sub, x.legend]; };
  const none = { ...SCORES, revision: [], recent: [], stats: undefined, history: undefined };
  assert.deepEqual(tile({ scores: none }), ['empty', 'Оноо бүртгэгдээгүй байна.', 0, null, '', '']);
  // In GHIN's own words where it gave any.
  assert.deepEqual(tile({ scores: { ...none, message: 'No scores have been posted.' } }), ['empty', 'No scores have been posted.', 0, null, '', '']);
  // Kept back: the member's number is not proven theirs. (An admin is asked in full: shown here as anyone else would see it.)
  const withheld = { ...none, visibility: 'club', withheld: true };
  const unproven = 'дугаар баталгаажаагүй байна. Энэ онооны бүртгэл зөвхөн клубийн гишүүдэд нээлттэй тул харуулах боломжгүй. Админд хандана уу.';
  const shownTo = (more: Partial<GhinState>, index: unknown = INDEX, scores: unknown = withheld) => {
    const state: GhinState = { stored: 'read', index: ghinKnown(ADMIN, { stored: { index, scores: null } }).index, scores: scores as never, indexAsk: IDLE, scoresAsk: IDLE, ...more };
    return (profilePage({ viewer: ADMIN, ghin: state, games: [], follows: {}, followers: {}, now: NOW, t, open: false }).ghin as ReadPart).scores;
  };
  // GHIN was named with its symbol on the card over it: bare here.
  assert.deepEqual([shownTo({}).state, shownTo({}).words], ['empty', `Таны GHIN ${unproven}`]);
  // In GHIN's own words where it gave any, of a record kept back too.
  assert.equal(shownTo({}, INDEX, { ...withheld, message: 'Scores are visible to club members only.' }).words, 'Scores are visible to club members only.');
  // …and with its symbol where the card did not name it.
  assert.equal(shownTo({ indexAsk: { state: 'failed', why: new TypeError('Network request failed') } }, null).words, `Таны GHIN® ${unproven}`);
  // No record: being read, refused, or simply none.
  assert.deepEqual(tile({ scores: null, more: { scoresAsk: ASKING } }), ['reading', 'GHIN · уншиж байна…', 0, null, '', '']);
  assert.deepEqual(tile({ scores: null, more: { scoresAsk: refused('GHIN_UNREACHABLE') } }), ['failed', 'GHIN холболт амжилтгүй боллоо. Дараа дахин оролдоно уу.', 0, null, '', '']);
  assert.deepEqual(tile({ scores: null, more: { scoresAsk: refused('UNAUTHENTICATED', 401) } }), ['failed', 'Үүнийг уншихын тулд аппаас гараад дахин нэвтэрнэ үү.', 0, null, '', '']);
  assert.deepEqual(tile({ scores: null }), ['empty', 'Оноо бүртгэгдээгүй байна.', 0, null, '', '']);
  // Scores that are shown stay when a newer record cannot be had.
  assert.equal(ghinOf(pageOf({ more: { scoresAsk: refused('GHIN_UNREACHABLE') } })).scores.state, 'list');
  inEnglish(() => {
    assert.equal(tile({ scores: none })[1], 'No scores are on record.');
    assert.equal(shownTo({}).words, 'Your GHIN number has not been verified. This scoring record is open to the golfer\'s club only, so it cannot be shown. Ask an admin.');
    assert.equal(tile({ scores: null, more: { scoresAsk: ASKING } })[1], 'GHIN · reading…');
  });
});

// ---- The index over the year ----

test('the index over the year: what time it covers, the chart in words, and every change as a list', () => {
  const tile = ghinOf(pageOf()).history!;
  assert.deepEqual({ ...tile, points: tile.points.length, list: tile.list.length }, {
    title: 'Handicap Index · өөрчлөлт',
    sub: 'GHIN · 2026.05.20 – 2027.05.10 · 9 өөрчлөлт',
    trial: false,
    about: 'Handicap Index сүүлийн жилд: одоо 14.2, доод 12.9, дээд 16.8',
    points: 9,
    until: NOW - HOUR,
    listLabel: 'Жагсаалтаар харах · 9',
    list: 9,
  });
  // The latest first, each index as the page writes one.
  assert.deepEqual(tile.list.slice(0, 3), [{ key: '8', day: '2027.05.10', index: '14.2' }, { key: '7', day: '2027.05.02', index: '13.9' }, { key: '6', day: '2027.04.25', index: '14.6' }]);
  assert.deepEqual(tile.list[8], { key: '0', day: '2026.05.20', index: '16.8' });
  inEnglish(() => {
    const en = ghinOf(pageOf()).history!;
    assert.deepEqual([en.title, en.sub, en.about, en.listLabel], [
      'Handicap Index · history', 'GHIN · 2026.05.20 – 2027.05.10 · 9 changes', 'Handicap Index over the last year: now 14.2, lowest 12.9, highest 16.8', 'Show as a list · 9',
    ]);
  });
});

test('an index is written whole in the list and in words: one decimal place, a plus, «NH» as it is', () => {
  const history = [
    { date: '2026-06-01', value: 12 }, { date: '2026-08-01', hi: '+1.2', value: -1.2 }, { date: '2026-10-01', hi: '12.3M', value: 12.3 },
    { date: '2027-01-05', hi: 'NH' }, { date: '2027-03-01', hi: '9.0', value: 9 }, { date: '2027-05-01', hi: 'NH' },
  ];
  const tile = ghinOf(pageOf({ scores: { ...SCORES, history } })).history!;
  assert.deepEqual(tile.list.map(x => x.index), ['NH', '9.0', 'NH', '12.3M', '+1.2', '12.0']);
  // It ends with no index: that is what the index is now.
  assert.equal(tile.about, 'Handicap Index сүүлийн жилд: одоо NH, доод +1.2, дээд 12.3M');
  assert.equal(tile.sub, 'GHIN · 2026.06.01 – 2027.05.01 · 6 өөрчлөлт');
});

test('fewer than two numbers, or no time between them, is nothing to draw: no tile', () => {
  const none = (history: unknown) => ghinOf(pageOf({ scores: { ...SCORES, history } })).history;
  assert.equal(none(undefined), null);
  assert.equal(none([]), null);
  assert.equal(none([HISTORY[0]]), null);
  assert.equal(none([{ date: '2027-05-01', hi: 'NH' }, HISTORY[8], { date: '2027-05-11', hi: 'NH' }]), null);
  assert.equal(none('a year of it'), null);
  assert.equal(ghinOf(pageOf({ scores: null })).history, null);
  // Two numbers on days that are not one day are enough.
  assert.equal(none([HISTORY[7], HISTORY[8]])?.list.length, 2);
  // Two numbers on one day, and the record read on a later one: the line runs on to that day, and there is a tile.
  const oneDay = [{ date: '2027-05-01', hi: '14.6', value: 14.6 }, { date: '2027-05-01', hi: '13.9', value: 13.9 }];
  assert.equal(none(oneDay)?.list.length, 2);
  assert.equal(ghinOf(pageOf({ scores: { ...SCORES, history: oneDay, syncedAt: undefined } })).history, null);
});

test('an index is written the page\'s way wherever the history is put into words, however GHIN spelled it', () => {
  const history = [
    { date: '2026-06-01', hi: '12', value: 12 }, { date: '2026-08-01', hi: '-1.2', value: -1.2 }, { date: '2026-10-01', hi: '12.3m', value: 12.3 },
    { date: '2027-03-01', hi: '9', value: 9 },
  ];
  const tile = ghinOf(pageOf({ scores: { ...SCORES, history } })).history!;
  assert.deepEqual(tile.list.map(x => x.index), ['9.0', '12.3M', '+1.2', '12.0']);
  assert.equal(tile.about, 'Handicap Index сүүлийн жилд: одоо 9.0, доод +1.2, дээд 12.3M');
  const chart = historyChart(tile, 358, 'mn', t)!;
  assert.deepEqual([chart.high?.text, chart.low?.text, chart.end?.text], ['Дээд 12.3M', 'Доод +1.2', '9.0']);
  assert.deepEqual(chart.notes.map(n => n.index), ['12.0', '+1.2', '12.3M', '9.0']);
});

test('what is written at a marked point keeps inside the frame: from the point near the left end, up to it near the right, over it between', () => {
  // Thirty days across 288 px at a width of 358: 9.6 px to a day, the first of April at 30.
  const april = (list: [number, number][]) => list.map(([day, value]) => ({ date: `2027-04-${String(day).padStart(2, '0')}`, hi: value.toFixed(1), value }));
  const chartOf = (list: [number, number][]) => historyChart(ghinOf(pageOf({ scores: { ...SCORES, syncedAt: Date.UTC(2027, 4, 1, 5), history: april(list) } })).history!, 358, 'mn', t)!;
  const at = (c: NonNullable<ReturnType<typeof historyChart>>) => [c.high?.x, c.high?.anchor, c.low?.x, c.low?.anchor];
  // Forty pixels in from either end is far enough to be written over the point.
  const inside = chartOf([[1, 14], [6, 16], [26, 12], [30, 14]]);
  assert.deepEqual([inside.left, inside.right], [30, 318]);
  assert.deepEqual(at(inside), [78, 'middle', 270, 'middle']);
  const near = chartOf([[1, 14], [5, 16], [27, 12], [30, 14]]);
  assert.deepEqual(at(near), [68.4, 'start', 279.6, 'end']);
  // Each stands at its own point across.
  assert.deepEqual([inside.high?.x, inside.low?.x, near.high?.x, near.low?.x], [inside.xs[1], inside.xs[2], near.xs[1], near.xs[2]]);
});

test('GHIN is named with its symbol at the first place down the page that names it: the scores before the index over the year', () => {
  // The card does not name GHIN here (the refusal's words do not), and with no golfer's record there is no tile of
  // strokes: the scores tile, saying that the record was kept back, is the first to name it, the history the second.
  const keptBack = { number: '1234567', env: 'production', syncedAt: NOW - HOUR, visibility: 'club', withheld: true, revision: [], recent: [], history: HISTORY };
  const state: GhinState = { stored: 'read', index: null, scores: keptBack as never, indexAsk: refused('UNAUTHENTICATED', 401), scoresAsk: IDLE };
  const part = profilePage({ viewer: ADMIN, ghin: state, games: [], follows: {}, followers: {}, now: NOW, t, open: false }).ghin as ReadPart;
  assert.equal(part.index.sub.includes('GHIN'), false);
  assert.equal(part.courses, null);
  assert.equal(part.scores.words.startsWith('Таны GHIN® '), true);
  assert.equal(part.history?.sub, 'GHIN · 2026.05.20 – 2027.05.10 · 9 өөрчлөлт');
});

test('the chart at a width: the frame, the round numbers, the months, and what is written at the marked points', () => {
  const tile = ghinOf(pageOf()).history!;
  const chart = historyChart(tile, 358, 'mn', t)!;
  assert.equal(CHART_HEIGHT, 120);
  assert.deepEqual([chart.width, chart.height, chart.left, chart.right, chart.top, chart.bottom], [358, 120, 30, 318, 6, 98]);
  assert.deepEqual(chart.grid.map(k => k.text), ['12', '14', '16', '18']);
  // Every second month has room; a year is named where it begins.
  assert.deepEqual(chart.ticks.map(k => [k.text, k.anchor]), [['7 сар', 'middle'], ['9 сар', 'middle'], ['11 сар', 'middle'], ['2027', 'middle'], ['3 сар', 'middle'], ['5 сар', 'middle']]);
  // The highest stands at the left end of the frame: written from it, not across it.
  assert.deepEqual(chart.high, { x: 30, y: 18, dotY: 28, text: 'Дээд 16.8', anchor: 'start' });
  assert.deepEqual([chart.low?.text, chart.low?.anchor, chart.low && chart.low.y - chart.low.dotY], ['Доод 12.9', 'middle', 17]);
  // The record was read a day after the last change: the line runs on to the frame's right end.
  assert.deepEqual(chart.end, { x: 318, y: chart.ys[8], text: '14.2' });
  assert.equal(chart.path.startsWith('M30,28H'), true);
  assert.equal(chart.path.endsWith('H318'), true);
  assert.deepEqual(chart.notes[4], { index: '12.9', day: '2026.10.24' });
  assert.equal(chart.xs.length, 9);
  inEnglish(() => {
    const en = historyChart(tile, 358, 'en', t)!;
    assert.deepEqual(en.ticks.map(k => k.text), ['Jul', 'Sep', 'Nov', '2027', 'Mar', 'May']);
    assert.deepEqual([en.high?.text, en.low?.text], ['High 16.8', 'Low 12.9']);
  });
  // A narrower phone: the same chart with fewer months named; never narrower than there is room to draw one.
  const narrow = historyChart(tile, 288, 'mn', t)!;
  assert.deepEqual([narrow.width, narrow.right], [288, 248]);
  assert.deepEqual(narrow.ticks.map(k => k.text), ['7 сар', '10 сар', '2027', '4 сар']);
  assert.equal(historyChart(tile, 100, 'mn', t)!.width, 240);
});

test('the chart of a short time names its first day and its last; one that ends with no index has no end mark', () => {
  const short = ghinOf(pageOf({ scores: { ...SCORES, syncedAt: Date.UTC(2027, 4, 9, 5), history: [{ date: '2027-05-02', hi: '13.9', value: 13.9 }, { date: '2027-05-08', hi: '14.2', value: 14.2 }] } })).history!;
  const chart = historyChart(short, 358, 'mn', t)!;
  assert.deepEqual(chart.ticks, [{ x: 30, text: '05.02', anchor: 'start' }, { x: 318, text: '05.09', anchor: 'end' }]);
  // The index now is the highest too: it is marked once, as the end of the line.
  assert.deepEqual([chart.high, chart.low?.text, chart.end?.text], [null, 'Доод 13.9', '14.2']);
  const ended = ghinOf(pageOf({ scores: { ...SCORES, history: [...HISTORY, { date: '2027-05-10', hi: 'NH' }] } })).history!;
  const gone = historyChart(ended, 358, 'mn', t)!;
  assert.equal(gone.end, null);
  assert.equal(gone.ys[9], null);
  assert.deepEqual(gone.notes[9], { index: 'NH', day: '2027.05.10' });
  assert.equal(historyChart({ points: [], until: NOW }, 358, 'mn', t), null);
});

test('a touch across the chart finds the change nearest to it', () => {
  const chart = historyChart(ghinOf(pageOf()).history!, 358, 'mn', t)!;
  assert.equal(chartNearest(chart, -50), 0);
  assert.equal(chartNearest(chart, 30), 0);
  assert.equal(chartNearest(chart, chart.xs[4] + 1), 4);
  assert.equal(chartNearest(chart, 9999), 8);
  // Half-way between two: the earlier.
  assert.equal(chartNearest(chart, (chart.xs[0] + chart.xs[1]) / 2), 0);
});

// ---- The six figures ----

test('the six figures, three to a row as the design orders them; one that is not known yet is a dash', () => {
  const games = [
    { id: 'g1', createdBy: ME, groups: [[{ id: ME }]], invitedIds: ['u_x'] },
    { id: 'g2', createdBy: 'u_x', groups: [[{ id: 'u_x' }, { id: ME }]], invitedIds: [ME] },
    { id: 'g3', createdBy: 'u_x', groups: [[{ id: 'u_x' }]], invitedIds: [ME] },
    { id: 'g4', createdBy: ME, status: 'deleted', groups: [[{ id: ME }]] },
  ];
  const page = pageOf({ games, follows: { u_a: true, u_b: true, u_c: true }, followers: { u_a: true } });
  assert.equal(page.stats.title, 'Статистик');
  assert.deepEqual(page.stats.cells.map(c => [c.key, c.label, c.value, c.said]), [
    ['games', 'Тоглолт', '2', 'Тоглолт 2'], ['followers', 'Дагагч', '1', 'Дагагч 1'], ['following', 'Дагаж буй', '3', 'Дагаж буй 3'],
    ['created', 'Үүсгэсэн', '1', 'Үүсгэсэн 1'], ['invited', 'Уригдсан', '2', 'Уригдсан 2'], ['circles', 'Тойрог', '2', 'Тойрог 2'],
  ]);
  // Not read yet: not nought.
  const waiting = pageOf({ games: null, follows: null, followers: null });
  assert.deepEqual(waiting.stats.cells.map(c => [c.value, c.said]), [['—', 'Тоглолт'], ['—', 'Дагагч'], ['—', 'Дагаж буй'], ['—', 'Үүсгэсэн'], ['—', 'Уригдсан'], ['2', 'Тойрог 2']]);
  // Read, and none.
  assert.deepEqual(pageOf({ viewer: viewerOf({ communities: [] }) }).stats.cells.map(c => c.value), ['0', '0', '0', '0', '0', '0']);
  // A long time in the club.
  const many = Array.from({ length: 1204 }, (_, i) => ({ id: `g${i}`, createdBy: ME }));
  assert.deepEqual(pageOf({ games: many }).stats.cells.slice(0, 1).map(c => [c.value, c.said]), [['1,204', 'Тоглолт 1,204']]);
  inEnglish(() => {
    const en = pageOf({ games, follows: {}, followers: {} });
    assert.equal(en.stats.title, 'Statistics');
    assert.deepEqual(en.stats.cells.map(c => c.label), ['Games', 'Followers', 'Following', 'Created', 'Invited', 'Circles']);
  });
});

// ---- The marks ----

/** Each state the GHIN part of the page can stand in, by what is known and what was refused. */
function everyPage(): { name: string; page: ProfilePage }[] {
  const out: { name: string; page: ProfilePage }[] = [];
  const indexes: [string, unknown, Ask][] = [
    ['found', INDEX, IDLE], ['plus', { ...INDEX, hi: '+1.2', hiValue: -1.2 }, IDLE], ['no index', { ...INDEX, hi: 'NH', hiValue: undefined }, IDLE],
    ['no golfer', { number: '1234567', found: false }, IDLE], ['asking', null, ASKING], ['nothing', null, IDLE],
    ['unreachable', null, refused('GHIN_UNREACHABLE')], ['no network', null, { state: 'failed', why: new TypeError('Network request failed') }],
    ['sign in again', null, refused('UNAUTHENTICATED', 401)], ['not enabled', null, refused('NOT_CONFIGURED', 500)], ['no number', null, refused('NO_GHIN', 400)],
  ];
  const none = { ...SCORES, revision: [], recent: [], stats: undefined, history: undefined };
  const records: [string, unknown, Ask][] = [
    ['scores', SCORES, IDLE], ['new scores', { ...SCORES, recent: [NEW_SCORE] }, IDLE], ['no history', { ...SCORES, history: undefined }, IDLE],
    ['none', none, IDLE], ['in GHIN\'s words', { ...none, message: 'Scoring record unavailable.' }, IDLE], ['none counted', { ...SCORES, revision: REVISION.slice(0, 2).map(s => ({ ...s, used: false })), stats: undefined }, IDLE],
    ['asking', null, ASKING], ['nothing', null, IDLE], ['unreachable', null, refused('GHIN_ERROR')], ['no network', null, { state: 'failed', why: new TypeError('Network request failed') }],
  ];
  for (const gender of ['male', 'female', '']) {
    for (const [iName, index, indexAsk] of indexes) {
      for (const [sName, scores, scoresAsk] of records) {
        for (const open of [false, true]) {
          out.push({ name: `${gender || 'no gender'} / ${iName} / ${sName}${open ? ' / open' : ''}`, page: pageOf({ viewer: viewerOf({ gender }), index, scores, open, more: { indexAsk, scoresAsk } }) });
        }
      }
    }
  }
  // Kept back, as a member who is no admin would be shown it.
  for (const [iName, index, indexAsk] of indexes) {
    const withheld = { ...none, visibility: 'club', withheld: true } as never;
    const state: GhinState = { stored: 'read', index: ghinKnown(ADMIN, { stored: { index, scores: null } }).index, scores: withheld, indexAsk, scoresAsk: IDLE };
    out.push({ name: `kept back / ${iName}`, page: profilePage({ viewer: ADMIN, ghin: state, games: [], follows: {}, followers: {}, now: NOW, t, open: false }) });
  }
  for (const stored of ['reading', 'failed'] as const) {
    out.push({ name: stored, page: profilePage({ viewer: ADMIN, ghin: { stored, index: null, scores: null, indexAsk: IDLE, scoresAsk: IDLE }, games: null, follows: null, followers: null, now: NOW, t, open: false }) });
  }
  return out;
}

// A mark as it is written bare, and the symbol it carries in full.
const MARKS: [string, string][] = [['Handicap Index', '®'], ['GHIN', '®'], ['Course Handicap', '™'], ['Course Rating', '™'], ['Slope Rating', '™']];

test('on every page each mark has its symbol where the page first names it, and is bare after that', () => {
  for (const lang of ['mn', 'en'] as const) {
    setLang(lang);
    try {
      const pages = everyPage();
      assert.ok(pages.length > 600, 'the states were made');
      for (const { name, page } of pages) {
        const words = shownWords(page.ghin).join('\n');
        for (const [bare, symbol] of MARKS) {
          const mentions = [...words.matchAll(new RegExp(`${bare}(.)?`, 'g'))].map(m => m[1] === symbol);
          if (!mentions.length) continue;
          assert.equal(mentions[0], true, `${lang} / ${name}: «${bare}» is first written without its symbol`);
          assert.equal(mentions.slice(1).some(Boolean), false, `${lang} / ${name}: «${bare}» is written with its symbol more than once`);
        }
        // The short forms are written one way only, symbol and all.
        for (const short of ['H.I.', 'Diff.']) {
          for (const m of words.matchAll(new RegExp(`${short.replace(/\./g, '\\.')}(.)?`, 'g'))) assert.equal(m[1], '™', `${lang} / ${name}: «${short}» without its symbol`);
        }
      }
    } finally { setLang('mn'); }
  }
});

test('no mark is given an ending, no word is left unfilled, and nothing is written that is no word', () => {
  for (const lang of ['mn', 'en'] as const) {
    setLang(lang);
    try {
      for (const { name, page } of everyPage()) {
        for (const word of [...shownWords(page), ...page.stats.cells.map(c => c.said)]) {
          assert.equal(/(?:Handicap Index|GHIN|Course Handicap|Course Rating|Slope Rating|Score Differential|H\.I\.|Diff\.)[®™]?-/.test(word), false, `${lang} / ${name}: an ending on a mark in «${word}»`);
          assert.equal(/[{}]|undefined|NaN|\[object|null|Infinity/.test(word), false, `${lang} / ${name}: «${word}»`);
        }
      }
    } finally { setLang('mn'); }
  }
});

// ---- Records that are not as they should be ----

test('a record with one place wrong makes a page all the same, and nothing wrong is written on it', () => {
  const wrong: unknown[] = [null, undefined, '', ' ', 'x', '14.2', 0, -1, 1.5, 1e21, NaN, Infinity, true, false, [], [1], ['a', 'b'], {}, { a: 1 }, { toString: 1, valueOf: 1 }, { length: 3 }, '2027-13-45', 'x'.repeat(5000)];
  const check = (name: string, page: ProfilePage, chartOf = true) => {
    for (const word of [...shownWords(page), ...page.stats.cells.map(c => c.said)]) {
      assert.equal(/undefined|NaN|\[object|null|Infinity|[{}]/.test(word), false, `${name}: «${word.slice(0, 80)}»`);
      assert.ok(word.length <= 400, `${name}: a word of ${word.length} letters`);
    }
    const history = page.ghin?.state === 'read' ? page.ghin.history : null;
    if (history && chartOf) {
      const chart = historyChart(history, 358, 'mn', t);
      assert.ok(chart, `${name}: a tile with nothing to draw`);
      for (const n of [chart.left, chart.right, ...chart.xs, ...chart.ys.filter(y => y !== null), ...chart.grid.map(k => k.y)]) assert.ok(Number.isFinite(n), `${name}: a place that is no number`);
    }
  };
  let pages = 0;
  for (const value of wrong) {
    const label = (place: string) => `${place} = ${typeof value === 'string' ? JSON.stringify(value.slice(0, 20)) : JSON.stringify(value) ?? String(value)}`;
    for (const place of Object.keys(RECORD)) { check(label(`member.${place}`), pageOf({ viewer: viewerOf({ [place]: value }) })); pages += 1; }
    for (const place of Object.keys(INDEX)) { check(label(`index.${place}`), pageOf({ index: { ...INDEX, [place]: value } })); pages += 1; }
    for (const place of Object.keys(SCORES)) { check(label(`scores.${place}`), pageOf({ scores: { ...SCORES, [place]: value }, open: true })); pages += 1; }
    for (const place of Object.keys({ ...REVISION[0], rawDiff: 1, pcc: 1, exceptional: true, penalty: true })) {
      check(label(`score.${place}`), pageOf({ scores: { ...SCORES, revision: [{ ...REVISION[0], [place]: value }, ...REVISION.slice(1)], recent: [{ ...NEW_SCORE, [place]: value }] }, open: true }));
      pages += 1;
    }
    for (const place of ['date', 'hi', 'value']) { check(label(`change.${place}`), pageOf({ scores: { ...SCORES, history: [...HISTORY.slice(0, 4), { ...HISTORY[4], [place]: value }, ...HISTORY.slice(5)] } })); pages += 1; }
    for (const place of ['count', 'low', 'high', 'average']) { check(label(`stats.${place}`), pageOf({ scores: { ...SCORES, stats: { ...SCORES.stats, [place]: value } } })); pages += 1; }
    check(label('the records'), pageOf({ index: value ?? null, scores: value ?? null }));
    check(label('the figures'), pageOf({ games: value, follows: value, followers: value }));
    check(label('a game'), pageOf({ games: [value, { id: 'g', createdBy: ME, groups: value, waitingList: value, invitedIds: value }] }));
    pages += 3;
  }
  assert.ok(pages > 1000, `${pages} pages were made`);
});
