// packages/core/src/ghin-record.js — what GHIN said of a member, as far as
// it can be read: ghin/{memberId} (the golfer and their Handicap Index),
// ghinScores/{memberId} (the scoring record), and what the server answers
// when it is asked who GHIN has under a number. The server writes both
// (functions/ghin.js), so the records here are made by the server's own
// code from GHIN's example answers. The reading is held to give such a
// record back, in the places a page reads, as it was — so that the rules
// of ghin.js answer the same of the copy as of the record — and to hold
// every place to its kind and its length whatever stands there instead.
//
// Nothing here touches a database or GHIN: a GHIN that answers from memory
// stands in for it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import {
  ghinAdjustText, ghinDiffText, ghinFor, ghinHiText, ghinHistoryDue, ghinScoreCounts, ghinScoreRows, ghinScoreStats, ghinStale,
} from '../packages/core/src/ghin.js';
import {
  MOST_COURSE, MOST_DIFFERENTIAL, MOST_GOLFER_CLUB, MOST_GOLFER_NAME, MOST_HISTORY, MOST_MESSAGE, MOST_PCC, MOST_RECENT, MOST_REVISION, MOST_SCORE, MOST_TEE, MOST_TYPE,
  dayAt, dayOf, soundGhin, soundGhinScores, soundGolfer,
} from '../packages/core/src/ghin-record.js';
import { LARGEST_INDEX } from '../packages/core/src/member-list.js';

const server = createRequire(import.meta.url)('../functions/ghin.js');

const NOW = Date.UTC(2026, 10, 16, 10);
const NUMBER = '12345678';

// ---- GHIN's own example answers (as scripts/test-ghin.mjs has them) ----

const golferRow = (over = {}) => ({
  first_name: 'Bat', last_name: 'Bold', player_name: 'Bat Bold', gender: 'M', status: 'Active', ghin: Number(NUMBER),
  handicap_index: '12.3', hi_value: 12.3, hi_display: '12.3', low_hi: '10.1', low_hi_value: 10.1, low_hi_display: '10.1',
  rev_date: '2026-11-10', association_name: 'Mongolian Golf Association', club_name: 'UB Golf Club',
  is_home_club: true, hi_withdrawn: false,
  ...over,
});
// (What a differential was before GHIN adjusted it is the differential itself, unless a test says otherwise.)
const scoreRow = (played, over = {}) => {
  const row = {
    id: 601, number_of_holes: 18, number_of_played_holes: 18, golfer_id: NUMBER, course_name: 'Championship',
    facility_name: 'Chinggis Khaan Golf Club', played_at: played, adjusted_gross_score: 88, differential: 15.4,
    score_type: 'H', tee_name: 'Blue', course_rating: 71.2, slope_rating: 128, penalty: false, score_type_display_short: 'H',
    course_display_value: 'Chinggis Khaan Golf Club - Championship', used: false, revision: true, pcc: 0, exceptional: false,
    ...over,
  };
  return 'unadjusted_differential' in row ? row : { ...row, unadjusted_differential: row.differential };
};
const revisionRow = (day, display, over = {}) => ({
  RevDate: `${day}T00:00:00`, Display: display, Value: typeof display === 'number' ? display : Number(display), Hidden: false, ...over,
});

// Two scores of the revision, one posted since; the latest revision first, as GHIN lists them.
const SCORING = {
  scoring_record_visibility: 'everyone', scoring_record_visibility_message: '',
  revision_scores: { scores: [scoreRow('2026-11-01', { id: 3, used: true }), scoreRow('2026-10-20', { id: 2, adjusted_gross_score: 94, differential: 20.7 })] },
  recent_scores: { scores: [scoreRow('2026-11-14', { id: 4, adjusted_gross_score: 85, differential: 12.8, revision: false })] },
  score_history_stats: { total_count: 3, lowest_score: 85, highest_score: 94, average: 89 },
};
const REVISIONS = [revisionRow('2026-11-11', 10.8), revisionRow('2026-10-30', 11.9), revisionRow('2026-10-14', 11.9), revisionRow('2026-09-21', 12.4)];

/** What the database hands back of what was stored: it keeps no nulls and no empty lists. */
function handedBack(v) {
  if (Array.isArray(v)) {
    const list = v.map(handedBack).filter(x => x !== undefined);
    return list.length ? list : undefined;
  }
  if (v && typeof v === 'object') {
    const out = {};
    for (const [key, x] of Object.entries(v)) {
      const y = handedBack(x);
      if (y !== undefined) out[key] = y;
    }
    return Object.keys(out).length ? out : undefined;
  }
  return v === null ? undefined : v;
}

/**
 * The server's two functions run against a GHIN that answers from memory:
 * what each stored, as the database hands it back, and what the scores
 * function answered its caller.
 *   golfer     GHIN's row for the number, or null where it has none
 *   scoring    GHIN's answer to golfers/{number}/scores
 *   revisions  GHIN's answer to …/handicap_history_last_year
 *   proven     the server tied the member to this golfer itself
 *   admin      the member who asks is one
 */
async function stored({ golfer = golferRow(), scoring = SCORING, revisions = REVISIONS, proven = false, admin = false } = {}) {
  const saved = {};
  const client = {
    env: 'staging',
    get: async (path) => {
      if (path === 'golfers/search') return { golfers: golfer ? [golfer] : [] };
      if (path === `golfers/${NUMBER}/scores`) return scoring;
      if (path === `golfers/${NUMBER}/handicap_history_last_year`) return { handicap_revisions: revisions };
      throw new Error(`not asked for here: ${path}`);
    },
  };
  const deps = {
    client,
    now: () => NOW,
    verifyIdToken: async () => ({ memberId: 'u_a' }),
    loadUser: async (id) => (id === 'u_a' ? { id, role: admin ? 'admin' : 'user', ghinNumber: NUMBER } : null),
    loadLink: async () => (proven ? { number: NUMBER, by: 'phone' } : null),
    loadScores: async () => null,
    saveGhin: async (id, record) => { saved.ghin = record; },
    saveScores: async (id, record) => { saved.scores = record; },
  };
  const index = await server.sync(deps, { idToken: 't' });
  const scores = await server.scores(deps, { idToken: 't' });
  assert.deepEqual([index.status, scores.status], [200, 200]);
  return { ghin: handedBack(saved.ghin), scores: handedBack(saved.scores), answered: scores.body.scores };
}

// ---- What each place may hold ----

const INDEX_WORD = /^(?:[+-]?\d{1,2}(?:\.\d)?[A-Za-z]?|[A-Za-z]{2})$/;
const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);
const isIndex = (v) => (typeof v === 'number' ? isNumber(v) && Math.abs(v) <= LARGEST_INDEX : typeof v === 'string' && INDEX_WORD.test(v));
const isDay = (v) => typeof v === 'string' && /^(?:19|20|21)\d\d-\d\d-\d\d$/.test(v) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
const isKey = (v) => typeof v === 'string' && v !== '' && v.length <= 64;
const isLine = (most) => (v) => typeof v === 'string' && v !== '' && Array.from(v).length <= most && v === v.trim() && !/\s{2}|[^\S ]/.test(v);
const isYes = (v) => v === true;
const isYesNo = (v) => v === true || v === false;
const isWithin = (most) => (v) => isNumber(v) && Math.abs(v) <= most;
const isAbove = (most) => (v) => isNumber(v) && v > 0 && v <= most;
const isMoment = (v) => isNumber(v) && v > 0;
const isWhole = (from, to) => (v) => Number.isInteger(v) && v >= from && v <= to;

const GOLFER = { number: isKey, found: isYesNo, name: isLine(60), hi: isIndex, hiValue: isWithin(54), lowHi: isIndex, revDate: isDay, env: isKey, syncedAt: isMoment };
const SCORE = {
  date: isDay, score: isWhole(1, 999), used: isYesNo, id: isKey, diff: isWithin(199), rawDiff: isWithin(199), holes: (v) => v === 9 || v === 18,
  course: isLine(120), tee: isLine(60), rating: isAbove(199), slope: isAbove(199), type: isLine(4),
  pcc: (v) => Number.isInteger(v) && v !== 0 && Math.abs(v) <= 9, exceptional: isYes, penalty: isYes,
};
const STATS = { count: isWhole(1, 99999), low: isAbove(999), high: isAbove(999), average: isAbove(999) };
const CHANGE = { date: isDay, hi: (v) => typeof v === 'string' && INDEX_WORD.test(v), value: isWithin(54) };
const isMap = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const show = (v) => { try { return JSON.stringify(v) ?? String(v); } catch { return typeof v; } };

/** Every place of `out` is one a page reads, and holds what such a place may. */
function assertKinds(out, kinds, where) {
  assert.ok(isMap(out), `${where}: ${show(out)}`);
  for (const [key, v] of Object.entries(out)) {
    assert.ok(Object.hasOwn(kinds, key), `${where}: a place no page reads, ${key}`);
    assert.ok(kinds[key](v), `${where}: ${key} = ${show(v)}`);
  }
}
const listOf = (kinds, most, must) => (v) => Array.isArray(v) && v.length <= most && v.every((item, i) => {
  assertKinds(item, kinds, `[${i}]`);
  for (const key of must) assert.ok(Object.hasOwn(item, key), `[${i}] has no ${key}`);
  return true;
});
const RECORD = {
  number: isKey, env: isKey, syncedAt: isMoment, visibility: (v) => v === 'everyone' || v === 'club',
  revision: listOf(SCORE, 25, ['date', 'score', 'used']), recent: listOf(SCORE, 20, ['date', 'score', 'used']),
  stats: (v) => { assertKinds(v, STATS, 'stats'); return Object.keys(v).length > 0; },
  history: (v) => v.length > 0 && listOf(CHANGE, 150, ['date'])(v) && v.every(c => c.hi !== undefined || c.value !== undefined),
  message: isLine(200), withheld: isYes,
};
function assertSoundScores(out, where) {
  assertKinds(out, RECORD, where);
  assert.ok(Array.isArray(out.revision) && Array.isArray(out.recent), `${where}: both lists are always there`);
  for (const s of [...out.revision, ...out.recent]) if (s.rawDiff !== undefined) assert.ok(s.diff !== undefined, `${where}: a differential before, and none after`);
}

// A letter written in two halves.
const TWO_HALVES = String.fromCodePoint(0x1F3CC);

// What a place can hold that it should not: every kind of thing a record can be made of, and a few it cannot.
const cannot = Object.create(null);     // nothing can make a word or a number of these two
const refuses = { toString() { throw new Error('no word'); }, valueOf() { throw new Error('no number'); } };
const WRONG = [
  undefined, null, true, false, 0, -1, 1, 1.5, 9, 18, 55, 200, 1000, 1e21, -1e21, NaN, Infinity, -Infinity,
  '', ' ', 'x', 'NH', '12.3', '+54.0', '54.1', '1e1', '12345678', '2026-11-10', '2026-13-45', '2026-02-30', '1899-12-31', '2200-01-01', '9999-12-31T00:00:00',
  'x'.repeat(70000), ' \n\t ', 'a\n b\t\tc', TWO_HALVES.repeat(300), 'everyone', 'club',
  [], [[]], [1, 2], ['x'], {}, { a: 1 }, { 0: 'x' }, { date: '2026-11-10', score: 80 }, cannot, refuses, () => 1, Symbol('s'), 10n,
];

/** Frozen all the way down: a reading that changed what it was given would throw. */
function frozen(v) {
  if (v && typeof v === 'object' && !Object.isFrozen(v)) {
    Object.freeze(v);
    for (const key of Object.keys(v)) frozen(v[key]);
  }
  return v;
}

// ---- A day ----

test('dayOf, dayAt: a day of the calendar as GHIN writes one, with or without a time after it', () => {
  assert.deepEqual(['2026-11-10', '2026-11-10T05:00:00', '2026-11-10 05:00', '2024-02-29', '1900-01-01', '2199-12-31'].map(dayOf),
    ['2026-11-10', '2026-11-10', '2026-11-10', '2024-02-29', '1900-01-01', '2199-12-31']);
  assert.equal(dayAt('2026-01-01'), Date.UTC(2026, 0, 1));
  assert.equal(dayAt('2026-11-10T23:59:59'), Date.UTC(2026, 10, 10));
  // No day of the calendar, a year no record is of, no word at all, or a word too long to be one.
  const none = ['', 'soon', '2026-13-45', '2026-02-30', '2025-02-29', '2026-00-10', '2026-11-00', '2026-1-1', '2026-1-10', '2026-11-1', '2026-11-32', '2026-12-32', '2026-99-99', '26-11-10', ' 2026-11-10',
    '1899-12-31', '2200-01-01', '9999-12-31', `2026-11-10${'T'.repeat(55)}`, 20261110, null, undefined, true, [], ['2026-11-10'], {}, cannot, refuses];
  for (const v of none) {
    assert.equal(dayOf(v), '', show(v));
    assert.ok(Number.isNaN(dayAt(v)), show(v));
  }
  // Sixty-four letters are still a word; one more is not read.
  assert.equal(dayOf(`2026-11-10${'T'.repeat(54)}`), '2026-11-10');
});

test('dayOf, dayAt: a day is the same day whatever clock the machine keeps', () => {
  // A day of a record is a day of the calendar, not a moment: the time zone of the phone has no say in it. Where
  // this test's clock can be moved, it is moved west and east of every member; where it cannot, the lines below
  // hold all the same.
  const was = process.env.TZ;
  try {
    for (const zone of ['Pacific/Pago_Pago', 'America/New_York', 'UTC', 'Asia/Ulaanbaatar', 'Pacific/Kiritimati']) {
      process.env.TZ = zone;
      const days = ['2026-11-01', '2026-01-01', '2026-12-31', '2024-02-29'];
      assert.deepEqual(days.map(dayOf), days, zone);
      assert.deepEqual(['2026-11-31', '2025-02-29', '2026-11-00'].map(dayOf), ['', '', ''], zone);
      assert.deepEqual([dayAt('2026-11-01'), dayAt('2026-01-01')], [Date.UTC(2026, 10, 1), Date.UTC(2026, 0, 1)], zone);
    }
  } finally {
    if (was === undefined) delete process.env.TZ; else process.env.TZ = was;
  }
});

// ---- ghin/{memberId} ----

test('the server keeps of a golfer what this file expects it to', async () => {
  const { ghin } = await stored();
  assert.deepEqual(ghin, {
    number: NUMBER, name: 'Bat Bold', club: 'UB Golf Club', association: 'Mongolian Golf Association', status: 'Active',
    hi: '12.3', hiValue: 12.3, lowHi: '10.1', revDate: '2026-11-10', withdrawn: false, found: true, env: 'staging', syncedAt: NOW,
  });
  assert.deepEqual((await stored({ golfer: null })).ghin, { number: NUMBER, found: false, env: 'staging', syncedAt: NOW });
});

test('soundGhin: what the server keeps of a golfer comes back, in the places a page reads, as it was', async () => {
  const { ghin } = await stored();
  const copy = soundGhin(frozen(ghin));
  assert.deepEqual(copy, { number: NUMBER, found: true, name: 'Bat Bold', hi: '12.3', hiValue: 12.3, lowHi: '10.1', revDate: '2026-11-10', env: 'staging', syncedAt: NOW });
  for (const key of Object.keys(copy)) assert.deepEqual(copy[key], ghin[key], key);
  // Their club, their association, their standing there: no page reads them, and they are not copied.
  for (const key of ['club', 'association', 'status', 'withdrawn']) assert.equal(key in copy, false, key);
  assertKinds(copy, GOLFER, 'a golfer');

  // No golfer under the number: the record says so, and so does the copy.
  const none = (await stored({ golfer: null })).ghin;
  assert.deepEqual(soundGhin(none), none);

  // A plus handicap, an index the committee changed, no index yet (GHIN's 999 is no number to keep), scratch.
  const cases = [
    [{ hi_display: '+1.2', hi_value: -1.2, low_hi_display: '+2.0' }, { hi: '+1.2', hiValue: -1.2, lowHi: '+2.0' }],
    [{ hi_display: '12.3M', hi_value: 12.3 }, { hi: '12.3M', hiValue: 12.3, lowHi: '10.1' }],
    [{ hi_display: 'NH', hi_value: 999, low_hi_display: null, low_hi: null }, { hi: 'NH' }],
    [{ hi_display: '0.0', hi_value: 0, low_hi_display: '0.0' }, { hi: '0.0', hiValue: 0, lowHi: '0.0' }],
    [{ hi_display: '54.0', hi_value: 54 }, { hi: '54.0', hiValue: 54, lowHi: '10.1' }],
  ];
  for (const [over, want] of cases) {
    const record = (await stored({ golfer: golferRow(over) })).ghin;
    const got = soundGhin(record);
    assert.deepEqual({ hi: got.hi, hiValue: got.hiValue, lowHi: got.lowHi }, { hi: want.hi, hiValue: want.hiValue, lowHi: want.lowHi }, show(over));
    for (const key of Object.keys(got)) assert.deepEqual(got[key], record[key], `${show(over)}: ${key}`);
    assert.equal(ghinHiText(got), ghinHiText(record));
  }
});

test('soundGhin: a day with its time is the day; a name is one line of sixty letters; a number is a word', async () => {
  const long = (await stored({ golfer: golferRow({ rev_date: '2026-11-10T00:00:00', player_name: `  Bat \n\t Bold ${'x'.repeat(5000)}` }) })).ghin;
  assert.ok(long.name.length > 5000, 'the server keeps a name whole');
  const copy = soundGhin(long);
  assert.equal(copy.revDate, '2026-11-10');
  assert.equal(copy.name, `Bat Bold ${'x'.repeat(51)}`);
  assert.equal(copy.name.length, MOST_GOLFER_NAME);
  // A letter written in two halves is not cut in two.
  const golfers = soundGhin({ name: TWO_HALVES.repeat(70) });
  assert.equal(golfers.name, TWO_HALVES.repeat(60));
  // The number, were it kept as a number.
  assert.deepEqual(soundGhin({ number: 1234567 }), { number: '1234567' });
  assert.deepEqual(soundGhin({ number: '0123456' }), { number: '0123456' }, 'a word stays as it is written');
});

test('soundGhin: nothing is a record but a map; a place that holds anything else is not there', async () => {
  for (const none of [undefined, null, '', 'x', 0, 1, true, [], [{}], () => ({})]) assert.equal(soundGhin(none), null, show(none));
  assert.deepEqual(soundGhin({}), {});
  assert.deepEqual(soundGhin(cannot), {});
  const { ghin } = await stored();
  const whole = soundGhin(ghin);
  let runs = 0;
  for (const place of Object.keys(GOLFER)) {
    for (const wrong of WRONG) {
      const got = soundGhin(frozen({ ...ghin, [place]: wrong }));
      assertKinds(got, GOLFER, `${place} = ${show(wrong)}`);
      // The other places are read as they were, whatever this one holds.
      for (const other of Object.keys(GOLFER)) if (other !== place) assert.deepEqual(got[other], whole[other], `${place} = ${show(wrong)}: ${other}`);
      // … and the rules read the copy without a word of complaint.
      assert.equal(typeof ghinHiText(got), 'string');
      assert.equal(typeof ghinStale(got, NOW), 'boolean');
      ghinFor({ ghinNumber: NUMBER }, got);
      runs += 1;
    }
  }
  assert.equal(runs, Object.keys(GOLFER).length * WRONG.length);
  // What each place does with a few of them, said outright.
  const one = (place, v) => soundGhin({ ...ghin, [place]: v })[place];
  assert.deepEqual([one('hi', 12.3), one('hi', 54), one('hi', 54.1), one('hi', '54.1'), one('hi', ' 12.3 '), one('hi', '1e1'), one('hi', 'NH'), one('hi', 'none')],
    [12.3, 54, undefined, undefined, '12.3', undefined, 'NH', undefined]);
  assert.deepEqual([one('hiValue', -54), one('hiValue', 54.1), one('hiValue', '12.3'), one('hiValue', 999)], [-54, undefined, undefined, undefined]);
  assert.deepEqual([one('found', 1), one('found', 'true'), one('found', false)], [undefined, undefined, false]);
  assert.deepEqual([one('syncedAt', 0), one('syncedAt', -5), one('syncedAt', String(NOW)), one('syncedAt', 5)], [undefined, undefined, undefined, 5]);
  assert.deepEqual([one('env', 'production'), one('env', 'x'.repeat(64)), one('env', 'x'.repeat(65)), one('env', 7)], ['production', 'x'.repeat(64), undefined, undefined]);
  assert.deepEqual([one('number', 'x'.repeat(65)), one('number', NaN), one('number', [NUMBER])], [undefined, undefined, undefined]);
});

// ---- A number looked up ----

/**
 * The server's lookup run against a GHIN that answers from memory: what it
 * answers whoever asked ({ status, body }).
 *   golfer  GHIN's row for the number, or null where it has none
 *   ghin    the number as it was asked
 *   env     the environment GHIN is read from
 */
async function lookedUp({ golfer = golferRow(), ghin = NUMBER, env = 'staging' } = {}) {
  const secret = {};
  const deps = {
    client: {
      env,
      get: async (path) => {
        if (path === 'golfers/search') return { golfers: golfer ? [golfer] : [] };
        throw new Error(`not asked for here: ${path}`);
      },
    },
    now: () => NOW,
    verifyIdToken: async () => ({ memberId: 'u_a' }),
    getSecret: async () => secret,
    patchSecret: async (id, patch) => { Object.assign(secret, patch); },
  };
  return server.lookup(deps, { idToken: 't', ghin });
}

const LOOKED_UP = { number: (v) => /^\d{7,8}$/.test(v), name: (v) => v === '' || isLine(60)(v), club: (v) => v === '' || isLine(60)(v), hi: isIndex, hiValue: isWithin(54), trial: isYesNo };

test('the server answers of a number looked up what this file expects it to', async () => {
  assert.deepEqual(await lookedUp(), {
    status: 200,
    body: {
      ok: true, env: 'staging',
      golfer: {
        number: NUMBER, name: 'Bat Bold', club: 'UB Golf Club', association: 'Mongolian Golf Association', status: 'Active',
        hi: '12.3', hiValue: 12.3, lowHi: '10.1', revDate: '2026-11-10', withdrawn: false,
      },
    },
  });
  const none = await lookedUp({ golfer: null });
  assert.deepEqual([none.status, none.body.error.code, 'golfer' in none.body], [404, 'NOT_FOUND', false]);
});

test('soundGolfer: who GHIN has under a number, as a page shows it', async () => {
  const { body } = await lookedUp();
  const golfer = soundGolfer(frozen(body), NUMBER);
  assert.deepEqual(golfer, { number: NUMBER, name: 'Bat Bold', club: 'UB Golf Club', hi: '12.3', hiValue: 12.3, trial: true });
  assertKinds(golfer, LOOKED_UP, 'a golfer looked up');
  // What a page shows of the index is what it shows of a stored record's.
  assert.equal(ghinHiText(golfer), ghinHiText((await stored()).ghin));
  // GHIN's own environment is no trial.
  assert.equal(soundGolfer((await lookedUp({ env: 'production' })).body, NUMBER).trial, false);
  // The number as it was typed: its figures are the number asked.
  assert.deepEqual([' 12-345-678 ', '12345678', 12345678].map(asked => soundGolfer(body, asked)?.number), [NUMBER, NUMBER, NUMBER]);
  // A plus handicap, an index the committee changed, no index yet (GHIN's 999 is no number to keep), scratch.
  const cases = [
    [{ hi_display: '+1.2', hi_value: -1.2 }, { hi: '+1.2', hiValue: -1.2 }],
    [{ hi_display: '12.3M', hi_value: 12.3 }, { hi: '12.3M', hiValue: 12.3 }],
    [{ hi_display: 'NH', hi_value: 999 }, { hi: 'NH', hiValue: undefined }],
    [{ hi_display: '0.0', hi_value: 0 }, { hi: '0.0', hiValue: 0 }],
    // The largest index there is, and one beyond it.
    [{ hi_display: '54.0', hi_value: 54 }, { hi: '54.0', hiValue: 54 }],
    [{ hi_display: '54.1', hi_value: 54.1 }, { hi: undefined, hiValue: undefined }],
    [{ hi_display: null, handicap_index: null, hi_value: 999 }, { hi: undefined, hiValue: undefined }],
  ];
  for (const [over, want] of cases) {
    const got = soundGolfer((await lookedUp({ golfer: golferRow(over) })).body, NUMBER);
    assert.deepEqual({ hi: got.hi, hiValue: got.hiValue }, want, show(over));
    assertKinds(got, LOOKED_UP, show(over));
  }
  // A golfer GHIN has no name or no club for is still the golfer under that number.
  const bare = soundGolfer((await lookedUp({ golfer: golferRow({ player_name: '', first_name: '', last_name: '', club_name: '' }) })).body, NUMBER);
  assert.deepEqual([bare.number, bare.name, bare.club], [NUMBER, '', '']);
  // A name and a club are each one line of sixty letters.
  const long = soundGolfer((await lookedUp({ golfer: golferRow({ player_name: `  Bat \n\t Bold ${'x'.repeat(5000)}`, club_name: `UB  Golf\nClub ${'y'.repeat(5000)}` }) })).body, NUMBER);
  assert.deepEqual([long.name, long.club], [`Bat Bold ${'x'.repeat(51)}`, `UB Golf Club ${'y'.repeat(47)}`]);
  assert.deepEqual([long.name.length, long.club.length], [MOST_GOLFER_NAME, MOST_GOLFER_CLUB]);
});

test('soundGolfer: an answer that names no golfer under the number asked is no answer', async () => {
  const { body } = await lookedUp();
  // No golfer: the server's refusal, or nothing a golfer is.
  assert.equal(soundGolfer((await lookedUp({ golfer: null })).body, NUMBER), null);
  for (const none of [undefined, null, '', 'x', 0, 1, true, [], [body], () => body, { ok: true }, { golfer: null }, { golfer: 'Bat Bold' }, { golfer: [body.golfer] }, { golfer: Object.assign([], body.golfer) }]) assert.equal(soundGolfer(none, NUMBER), null, show(none));
  // Another number than the one asked: a page would say of the number in its form what GHIN said of another.
  assert.equal(soundGolfer(body, '87654321'), null);
  assert.equal(soundGolfer({ ...body, golfer: { ...body.golfer, number: '87654321' } }, NUMBER), null);
  for (const wrong of WRONG) {
    if (wrong === '12345678') continue;
    assert.equal(soundGolfer({ ...body, golfer: { ...body.golfer, number: wrong } }, NUMBER), null, show(wrong));
  }
  // A number kept as a number, or with a nought before it, is the same number.
  assert.equal(soundGolfer({ golfer: { number: 1234567 } }, '01234567')?.number, '01234567');
  assert.equal(soundGolfer({ golfer: { number: '01234567' } }, '1234567')?.number, '1234567');
  // No number asked, no answer.
  for (const asked of [undefined, null, '', '123456', '123456789', 'abc', [NUMBER], { n: NUMBER }, 'x'.repeat(70000)]) assert.equal(soundGolfer(body, asked), null, show(asked));
});

test('soundGolfer: a place that holds anything else is not there, and the rest stands', async () => {
  const { body } = await lookedUp();
  const whole = soundGolfer(body, NUMBER);
  for (const place of ['name', 'club', 'hi', 'hiValue', 'lowHi', 'association', 'status', 'withdrawn']) {
    for (const wrong of WRONG) {
      const got = soundGolfer(frozen({ ...body, golfer: { ...body.golfer, [place]: wrong } }), NUMBER);
      assertKinds(got, LOOKED_UP, `${place} = ${show(wrong)}`);
      for (const other of ['number', 'name', 'club', 'hi', 'hiValue', 'trial']) if (other !== place) assert.deepEqual(got[other], whole[other], `${place} = ${show(wrong)}: ${other}`);
      assert.equal(typeof ghinHiText(got), 'string');
    }
  }
  // The environment is a trial only where the server says «staging».
  for (const wrong of WRONG) assert.equal(soundGolfer({ ...body, env: wrong }, NUMBER).trial, false, show(wrong));
  // A very long answer is read in the time a short one takes.
  const long = 'x'.repeat(4_000_000);
  const big = { golfer: { number: NUMBER, name: long, club: ` ${long}`, hi: long, hiValue: 12.3 }, env: long };
  const started = Date.now();
  for (let i = 0; i < 200; i += 1) soundGolfer(big, NUMBER);
  assert.ok(Date.now() - started < 1000, `${Date.now() - started} ms`);
});

// ---- ghinScores/{memberId} ----

test('the server keeps of a scoring record what this file expects it to', async () => {
  const { scores, answered } = await stored();
  const score = (date, id, sc, diff, used) => ({ date, score: sc, used, id: String(id), diff, holes: 18, course: 'Chinggis Khaan Golf Club - Championship', tee: 'Blue', rating: 71.2, slope: 128, type: 'H' });
  assert.deepEqual(scores, {
    number: NUMBER, env: 'staging', syncedAt: NOW, visibility: 'everyone',
    revision: [score('2026-11-01', 3, 88, 15.4, true), score('2026-10-20', 2, 94, 20.7, false)],
    recent: [score('2026-11-14', 4, 85, 12.8, false)],
    stats: { count: 3, low: 85, high: 94, average: 89 },
    history: [{ date: '2026-09-21', hi: '12.4', value: 12.4 }, { date: '2026-10-14', hi: '11.9', value: 11.9 }, { date: '2026-11-11', hi: '10.8', value: 10.8 }],
  });
  assert.deepEqual(answered, scores);
});

test('soundGhinScores: what the server keeps of a scoring record comes back as it was', async () => {
  const { scores } = await stored();
  assert.deepEqual(soundGhinScores(frozen(scores)), scores);
  assertSoundScores(soundGhinScores(scores), 'the record');

  // Every mark a score can carry: nine holes scaled up, an adjustment, the day's conditions, an exceptional score, a penalty.
  const marked = [
    scoreRow('2026-11-09', { id: 9, number_of_holes: 9, number_of_played_holes: 9, adjusted_gross_score: 44, scaled_up_differential: 13.9, adjusted_scaled_up_differential: 12.9, used: true }),
    scoreRow('2026-11-08', { id: 8, differential: 7.4, unadjusted_differential: 8.4, exceptional: true, pcc: 1 }),
    scoreRow('2026-11-07', { id: 7, differential: -1.2, unadjusted_differential: -1.2, pcc: -1, penalty: true, score_type_display_short: 'C' }),
    scoreRow('2026-11-06', { id: 6, differential: null, unadjusted_differential: null, course_display_value: null, tee_name: '', course_rating: null, slope_rating: null }),
  ];
  const full = (await stored({ scoring: { ...SCORING, revision_scores: { scores: marked }, recent_scores: { scores: [] }, scoring_record_visibility_message: '  Not  shown\n to others ' }, proven: true })).scores;
  assert.deepEqual(full.revision.map(s => [s.date, s.score, s.diff, s.rawDiff, s.holes, s.pcc, s.exceptional, s.penalty, s.type, s.course]), [
    ['2026-11-09', 44, 12.9, 13.9, 9, undefined, undefined, undefined, 'H', 'Chinggis Khaan Golf Club - Championship'],
    ['2026-11-08', 88, 7.4, 8.4, 18, 1, true, undefined, 'H', 'Chinggis Khaan Golf Club - Championship'],
    ['2026-11-07', 88, -1.2, undefined, 18, -1, undefined, true, 'C', 'Chinggis Khaan Golf Club - Championship'],
    ['2026-11-06', 88, undefined, undefined, 18, undefined, undefined, undefined, 'H', 'Chinggis Khaan Golf Club - Championship'],
  ]);
  assert.equal(full.message, 'Not shown to others');
  assert.equal('recent' in full, false, 'the database keeps no empty list');
  // The list the database did not keep is there again, empty; nothing else differs.
  assert.deepEqual(soundGhinScores(frozen(full)), { ...full, recent: [] });
});

test('soundGhinScores: a record kept back from the member says so and holds no score; an admin is still answered in full', async () => {
  const club = { ...SCORING, scoring_record_visibility: 'club_only', scoring_record_visibility_message: 'This scoring record is visible to club members only.' };
  const held = await stored({ scoring: club });
  assert.deepEqual(held.scores, { number: NUMBER, env: 'staging', syncedAt: NOW, visibility: 'club', message: 'This scoring record is visible to club members only.', withheld: true });
  assert.deepEqual(soundGhinScores(frozen(held.scores)), { ...held.scores, revision: [], recent: [] });
  // What the function answered the member is the same record, its two lists still in it.
  assert.deepEqual(soundGhinScores(held.answered), { ...held.scores, revision: [], recent: [] });

  // The same golfer, asked for by an admin: stored without the scores, answered with them.
  const asked = await stored({ scoring: club, admin: true });
  assert.deepEqual(asked.scores, held.scores);
  assert.equal(asked.answered.withheld, undefined);
  assert.deepEqual(soundGhinScores(frozen(asked.answered)), asked.answered);
  assert.equal(soundGhinScores(asked.answered).revision.length, 2);

  // Proven theirs by the server: the whole record, for the club only.
  const proven = (await stored({ scoring: club, proven: true })).scores;
  assert.deepEqual([proven.visibility, proven.withheld, proven.revision.length], ['club', undefined, 2]);
  assert.deepEqual(soundGhinScores(proven), proven);
});

test('the rules of ghin.js read the copy as they read the record itself', async () => {
  const member = { ghinNumber: NUMBER };
  const nine = scoreRow('2026-11-09', { id: 9, number_of_holes: 9, number_of_played_holes: 9, adjusted_gross_score: 44, scaled_up_differential: 13.9, adjusted_scaled_up_differential: 12.9 });
  const worlds = [
    {},
    { revisions: [] },                                                     // no index over the year: the history is due
    { scoring: { ...SCORING, score_history_stats: null } },               // no figures of GHIN's own: worked out from the scores
    { scoring: { ...SCORING, revision_scores: { scores: [nine, ...SCORING.revision_scores.scores] }, score_history_stats: null } },
    { scoring: { ...SCORING, revision_scores: { scores: [] }, recent_scores: { scores: [] }, score_history_stats: null }, revisions: [] },
    { scoring: { ...SCORING, scoring_record_visibility: 'club_only' } },    // kept back
    { scoring: { ...SCORING, scoring_record_visibility: 'club_only' }, proven: true },
    { golfer: null },
    { golfer: golferRow({ hi_display: 'NH', hi_value: 999 }) },
  ];
  for (const world of worlds) {
    const { ghin, scores } = await stored(world);
    const [g, s] = [soundGhin(ghin), soundGhinScores(scores)];
    const where = show(Object.keys(world));
    assert.deepEqual(ghinScoreRows(s), ghinScoreRows(scores), where);
    assert.deepEqual(ghinScoreCounts(s), ghinScoreCounts(scores), where);
    assert.deepEqual(ghinScoreStats(s), ghinScoreStats(scores), where);
    assert.deepEqual(ghinScoreRows(s).map(r => [ghinDiffText(r.diff), ghinAdjustText(r)]), ghinScoreRows(scores).map(r => [ghinDiffText(r.diff), ghinAdjustText(r)]), where);
    for (const now of [NOW, NOW + 86400000, NOW + 86400001, NOW + 7 * 86400000]) {
      assert.equal(ghinStale(s, now), ghinStale(scores, now), where);
      assert.equal(ghinStale(g, now), ghinStale(ghin, now), where);
      for (const askedAt of [0, now - 600000, now - 599999, now]) assert.equal(ghinHistoryDue(s, askedAt, now), ghinHistoryDue(scores, askedAt, now), where);
    }
    assert.equal(ghinHiText(g), ghinHiText(ghin), where);
    // Theirs while their number is the one the record is about, and not after they changed it.
    assert.equal(ghinFor(member, g), g, where);
    assert.equal(ghinFor({ ghinNumber: '7654321' }, g), null, where);
    assert.equal(ghinFor(member, s), s, where);
  }
  // … and the two worlds the list above was written for do what it says.
  const noHistory = soundGhinScores((await stored({ revisions: [] })).scores);
  assert.deepEqual([noHistory.history, ghinHistoryDue(noHistory, 0, NOW)], [undefined, true]);
  const nineHoles = soundGhinScores((await stored(worlds[3])).scores);
  assert.deepEqual(ghinScoreStats(nineHoles), { average: 91, low: 88, high: 94, count: 2 }, 'nine holes are not held against eighteen');
});

// ---- Every place to its kind and its length ----

/** A sound scoring record with every place filled, to put wrong things into. */
const fullRecord = () => ({
  number: NUMBER, env: 'staging', syncedAt: NOW, visibility: 'club', message: 'For the club only.', withheld: true,
  revision: [
    { date: '2026-11-08', score: 88, used: true, id: '8', diff: 7.4, rawDiff: 8.4, holes: 18, course: 'Sky Resort', tee: 'White', rating: 69.4, slope: 127, type: 'H', pcc: 1, exceptional: true, penalty: true },
    { date: '2026-11-01', score: 91, used: false, id: '7', diff: 16.4, holes: 9, course: 'Sky Resort', tee: 'Blue', rating: 35.1, slope: 121, type: 'C' },
  ],
  recent: [{ date: '2026-11-14', score: 85, used: false, id: '9', diff: 12.8, holes: 18, course: 'Mt Bogd', tee: 'Blue', rating: 71.2, slope: 128, type: 'A' }],
  stats: { count: 3, low: 85, high: 91, average: 88 },
  history: [{ date: '2026-09-21', hi: '12.4', value: 12.4 }, { date: '2026-10-14', hi: 'NH' }, { date: '2026-11-11', value: 10.8 }],
});

test('soundGhinScores: a sound record with every place filled comes back whole', () => {
  const record = fullRecord();
  assert.deepEqual(soundGhinScores(frozen(fullRecord())), record);
  assertSoundScores(soundGhinScores(record), 'the full record');
});

// The days of the full record's second and third change of the index.
const LATER_CHANGES = ['2026-10-14', '2026-11-11'];

test('soundGhinScores: nothing is a record but a map; a place that holds anything else is not there, and the rest stands', () => {
  for (const none of [undefined, null, '', 'x', 0, 1, true, [], [{}], () => ({})]) assert.equal(soundGhinScores(none), null, show(none));
  assert.deepEqual(soundGhinScores({}), { revision: [], recent: [] });
  assert.deepEqual(soundGhinScores(cannot), { revision: [], recent: [] });
  const whole = soundGhinScores(fullRecord());
  // Where a wrong thing can stand: a place of the record, of a score, of GHIN's figures, of a change of the index.
  const places = [
    ...Object.keys(RECORD).map(place => ({ where: place, put: (r, v) => { r[place] = v; }, rest: (r) => ({ ...r, [place]: undefined }) })),
    // (A row a wrong thing stands in may be no row any more: the rows beside it are told by what they are.)
    ...Object.keys(SCORE).map(place => ({ where: `revision[0].${place}`, put: (r, v) => { r.revision[0][place] = v; }, rest: (r) => ({ ...r, revision: r.revision.filter(s => s.id === '7') }) })),
    ...Object.keys(SCORE).map(place => ({ where: `recent[0].${place}`, put: (r, v) => { r.recent[0][place] = v; }, rest: (r) => ({ ...r, recent: [] }) })),
    ...Object.keys(STATS).map(place => ({ where: `stats.${place}`, put: (r, v) => { r.stats[place] = v; }, rest: (r) => ({ ...r, stats: undefined }) })),
    ...Object.keys(CHANGE).map(place => ({ where: `history[0].${place}`, put: (r, v) => { r.history[0][place] = v; }, rest: (r) => ({ ...r, history: r.history.filter(c => LATER_CHANGES.includes(c.date)) }) })),
    { where: 'revision[1]', put: (r, v) => { r.revision[1] = v; }, rest: (r) => ({ ...r, revision: r.revision.filter(s => s.id === '8') }) },
    { where: 'history[1]', put: (r, v) => { r.history[1] = v; }, rest: (r) => ({ ...r, history: r.history.filter(c => c.date !== '2026-10-14') }) },
  ];
  let runs = 0;
  for (const { where, put, rest } of places) {
    for (const wrong of WRONG) {
      const record = fullRecord();
      put(record, wrong);
      const got = soundGhinScores(frozen(record));
      const said = `${where} = ${show(wrong)}`;
      assertSoundScores(got, said);
      // Whatever is not that place — or the row it stands in — is read as it was.
      assert.deepEqual(rest(got), rest(whole), said);
      // … and the rules read the copy without a word of complaint.
      const rows = ghinScoreRows(got);
      assert.ok(rows.length <= MOST_REVISION + MOST_RECENT, said);
      for (const r of rows) assert.deepEqual([typeof ghinDiffText(r.diff), typeof ghinAdjustText(r)], ['string', 'string'], said);
      ghinScoreCounts(got);
      ghinScoreStats(got);
      assert.equal(typeof ghinHistoryDue(got, 0, NOW), 'boolean', said);
      assert.equal(typeof ghinStale(got, NOW), 'boolean', said);
      runs += 1;
    }
  }
  assert.equal(runs, places.length * WRONG.length);
});

test('soundGhinScores: what a place of a score does with what it holds, said outright', () => {
  const one = (place, v) => {
    const record = fullRecord();
    record.revision[0][place] = v;
    return soundGhinScores(record).revision.find(s => s.id !== '7');
  };
  // A row with no day of the calendar, or no whole number of strokes, is not a score.
  for (const [place, v] of [['date', '2026-02-30'], ['date', 20261108], ['date', ''], ['score', 0], ['score', 88.5], ['score', '88'], ['score', MOST_SCORE + 1], ['score', -3]]) {
    assert.equal(one(place, v), undefined, `${place} = ${show(v)}`);
  }
  assert.deepEqual([one('score', MOST_SCORE).score, one('score', 1).score], [999, 1]);
  assert.equal(one('date', '2026-11-08T10:00:00').date, '2026-11-08');
  // Counted is a yes and nothing else.
  assert.deepEqual([one('used', 1).used, one('used', 'true').used, one('used', undefined).used], [false, false, false]);
  // A differential is a number, to a hundred and ninety-nine either way; what it was before means nothing without it.
  assert.deepEqual([one('diff', -MOST_DIFFERENTIAL).diff, one('diff', 199.1).diff, one('diff', '7.4').diff], [-199, undefined, undefined]);
  assert.deepEqual([one('diff', '7.4').rawDiff, one('rawDiff', 1e9).rawDiff, one('rawDiff', 0).rawDiff], [undefined, undefined, 0]);
  assert.deepEqual([one('holes', 9).holes, one('holes', 18).holes, one('holes', 12).holes, one('holes', '18').holes], [9, 18, undefined, undefined]);
  // A course and a tee are a line of words, as long as the server keeps each.
  assert.equal(one('course', `  Sky \n Resort ${'x'.repeat(500)}`).course, `Sky Resort ${'x'.repeat(MOST_COURSE - 11)}`);
  assert.equal(one('tee', 'y'.repeat(500)).tee.length, MOST_TEE);
  assert.deepEqual([MOST_COURSE, MOST_TEE], [120, 60]);
  assert.deepEqual([one('type', 'Home').type, one('type', 'Tournament').type, one('type', 5).type], ['Home', 'Tour', undefined]);
  assert.equal(MOST_TYPE, 4);
  // A rating and a slope are above nought.
  assert.deepEqual([one('rating', 0).rating, one('rating', -70).rating, one('rating', 199).rating, one('rating', 199.5).rating, one('slope', '127').slope], [undefined, undefined, 199, undefined, undefined]);
  assert.deepEqual([one('slope', 199).slope, one('slope', 199.5).slope, one('slope', 0).slope, one('slope', -127).slope], [199, undefined, undefined, undefined]);
  // The day's conditions move a differential by a few whole strokes, or not at all.
  assert.deepEqual([one('pcc', 0).pcc, one('pcc', -MOST_PCC).pcc, one('pcc', 10).pcc, one('pcc', 0.5).pcc, one('pcc', '1').pcc], [undefined, -9, undefined, undefined, undefined]);
  assert.deepEqual([one('exceptional', 1).exceptional, one('penalty', 'yes').penalty, one('exceptional', false).exceptional], [undefined, undefined, undefined]);
  assert.deepEqual([one('id', 8).id, one('id', 'x'.repeat(65)).id, one('id', 'x'.repeat(64)).id], [undefined, undefined, 'x'.repeat(64)]);
});

test('soundGhinScores: the rest of the record, said outright', () => {
  const one = (place, v) => soundGhinScores({ ...fullRecord(), [place]: v })[place];
  assert.deepEqual([one('visibility', 'everyone'), one('visibility', 'club'), one('visibility', 'club_only'), one('visibility', true)], ['everyone', 'club', undefined, undefined]);
  assert.deepEqual([one('withheld', true), one('withheld', false), one('withheld', 1), one('withheld', 'true')], [true, undefined, undefined, undefined]);
  assert.equal(one('message', `  For \n\n the\tclub ${'x'.repeat(900)}`), `For the club ${'x'.repeat(MOST_MESSAGE - 13)}`);
  // GHIN's own figures: each a number a score can be; none of them, no figures.
  assert.deepEqual(one('stats', { count: '3', low: 0, high: 1000, average: 88.7, more: 1 }), { average: 88.7 });
  assert.deepEqual(one('stats', { count: 100000, low: -1, high: null }), undefined);
  assert.deepEqual(one('stats', { count: 99999, low: 60, high: 999, average: 0.5 }), { count: 99999, low: 60, high: 999, average: 0.5 });
  // A change of the index: a day, and an index written or the number of one.
  assert.deepEqual(one('history', [
    { date: '2026-09-21', hi: ' 12.4 ', value: 12.4 }, { date: '2026-09-22', hi: 12.4 }, { date: '2026-09-23', hi: '12.45', value: 12.45 },
    { date: '2026-09-24', hi: 'NH', value: 999 }, { date: '2026-09-25', hi: '', value: '11' }, { date: 'soon', hi: '11.0', value: 11 },
    { date: '2026-09-26T00:00:00', hi: '+1.2', value: -1.2 }, null, 'x', [], { date: '2026-09-27', value: 54.1 }, { date: '2026-09-28', hi: 'WD' },
    { date: '2026-09-29', value: 54 }, { date: '2026-09-30', value: -54 }, { date: '2026-10-01', value: -54.1 },
  ]), [
    { date: '2026-09-21', hi: '12.4', value: 12.4 }, { date: '2026-09-23', value: 12.45 }, { date: '2026-09-24', hi: 'NH' },
    { date: '2026-09-26', hi: '+1.2', value: -1.2 }, { date: '2026-09-28', hi: 'WD' }, { date: '2026-09-29', value: 54 }, { date: '2026-09-30', value: -54 },
  ]);
  assert.equal(one('history', [{ date: 'soon' }, { hi: '12.4' }]), undefined, 'a history of nothing is none');
});

test('soundGhinScores: a list is a list, or the map a database makes of one; no longer than the server keeps it', () => {
  const score = (i, over = {}) => ({ date: `2026-${String(1 + Math.floor(i / 28)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`, score: 70 + (i % 30), used: false, id: String(i), ...over });
  const ids = (list) => list.map(s => s.id);
  // A list with gaps comes back as a map of its places: read in the order of their numbers, whatever order they are kept in.
  const gaps = { 10: score(10), 2: score(2), 0: score(0), x: score(99), '-1': score(98), '01': score(97), 1.5: score(96), 3: null };
  assert.deepEqual(ids(soundGhinScores({ revision: gaps, recent: [score(5), null, undefined, 'x', 7, [], score(6)] }).revision), ['0', '2', '10']);
  assert.deepEqual(ids(soundGhinScores({ recent: [score(5), null, undefined, 'x', 7, [], score(6)] }).recent), ['5', '6']);
  // The first twenty-five of a revision and the first twenty posted since: the newest, as the server lists them.
  const many = Array.from({ length: 60 }, (_, i) => score(i));
  const cut = soundGhinScores({ revision: many, recent: many });
  assert.deepEqual([ids(cut.revision), ids(cut.recent)], [many.slice(0, MOST_REVISION).map(s => s.id), many.slice(0, MOST_RECENT).map(s => s.id)]);
  assert.deepEqual([MOST_REVISION, MOST_RECENT], [25, 20]);
  // Rows that are no scores do not use the room up — and are not looked for without end.
  const mixed = Array.from({ length: 50 }, (_, i) => (i % 2 ? score(i) : { date: 'soon', score: 80 }));
  assert.equal(soundGhinScores({ revision: mixed }).revision.length, 25);
  const late = [...Array.from({ length: 50 }, () => ({ score: 80 })), score(1)];
  assert.deepEqual(soundGhinScores({ revision: late }).revision, [], 'the fifty-first place of a revision is not read');
  const far = Array.from({ length: 3000 }, () => 'x');
  far.push(score(1));
  assert.deepEqual(soundGhinScores({ revision: far, recent: Object.fromEntries(far.map((v, i) => [i, v])) }), { revision: [], recent: [] });
  // A map's fifty-first place is not read either.
  assert.deepEqual(soundGhinScores({ revision: Object.fromEntries(late.map((v, i) => [i, v])) }).revision, []);
  // A place that holds nothing is no place, and uses no room up. (A database keeps no such place; a list put together by hand might.)
  const holes = [...Array.from({ length: 60 }, (_, i) => (i % 2 ? null : undefined)), ...many.slice(0, 30)];
  const first = many.slice(0, MOST_REVISION).map(s => s.id);
  assert.deepEqual(ids(soundGhinScores({ revision: holes }).revision), first);
  assert.deepEqual(ids(soundGhinScores({ revision: Object.fromEntries(holes.map((v, i) => [i, v ?? null])) }).revision), first);
  assert.deepEqual(ids(soundGhinScores({ revision: Object.fromEntries(holes.map((v, i) => [i, v])) }).revision), first);
  // … but the thousand-and-first place is not read, whatever the thousand before it hold.
  const empty = Array.from({ length: 1000 }, () => null);
  const past = [...empty, score(1)];
  assert.deepEqual(soundGhinScores({ revision: past, recent: Object.fromEntries(past.map((v, i) => [i, v])) }), { revision: [], recent: [] });
  const last = soundGhinScores({ revision: past.slice(1), recent: Object.fromEntries(past.slice(1).map((v, i) => [i, v])) });
  assert.deepEqual([ids(last.revision), ids(last.recent)], [['1'], ['1']]);
  // A place is named by its number as a number is written: «1», not «01».
  assert.deepEqual(ids(soundGhinScores({ revision: { 1: score(1), '01': score(97), '001': score(96) } }).revision), ['1']);
  // … and of nine figures at the most: no list reaches further.
  assert.deepEqual(ids(soundGhinScores({ revision: { 999999999: score(2), 1000000000: score(95), 4294967295: score(94), 99999999999: score(93) } }).revision), ['2']);
  // A row is a map: a list is none, whatever it is given to hold.
  assert.deepEqual(soundGhinScores({ revision: [Object.assign([], score(1))], history: [Object.assign([], { date: '2026-01-01', hi: '12.0', value: 12 })] }), { revision: [], recent: [] });

  // The changes of the index: the last hundred and fifty of a longer list, as the server keeps the latest.
  const change = (i) => ({ date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), hi: (10 + (i % 2)).toFixed(1), value: 10 + (i % 2) });
  const changes = Array.from({ length: 200 }, (_, i) => change(i));
  const kept = soundGhinScores({ history: changes }).history;
  assert.deepEqual([kept.length, kept[0], kept.at(-1)], [MOST_HISTORY, changes[50], changes[199]]);
  assert.equal(MOST_HISTORY, 150);
  assert.deepEqual(soundGhinScores({ history: Object.fromEntries(changes.slice(0, 3).map((c, i) => [i * 2, c])) }).history, changes.slice(0, 3));
  // No further than a thousand places, however long the list says it is.
  const endless = Array.from({ length: 1200 }, (_, i) => change(i % 300));
  assert.deepEqual(soundGhinScores({ history: endless }).history.at(-1), change(999 % 300));
  // The server's own list is never longer than it keeps, and comes back whole.
  const whole = server.historyList({ handicap_revisions: Array.from({ length: 200 }, (_, i) => revisionRow(change(i).date, 20 + (i % 2))) });
  assert.equal(whole.length, 150);
  assert.deepEqual(soundGhinScores({ history: whole }).history, whole);
});

test('soundGhinScores: a very long record is read in the time a short one takes', () => {
  const row = { date: '2026-11-08', score: 88, used: true, course: 'x'.repeat(1e6), tee: ' '.repeat(1e6), id: 'x'.repeat(1e6) };
  const big = { revision: Array.from({ length: 20000 }, () => row), recent: Object.fromEntries(Array.from({ length: 20000 }, (_, i) => [i, row])), history: Array.from({ length: 20000 }, () => ({ date: '2026-11-08', hi: 'x'.repeat(1e6) })), message: 'yz '.repeat(1e6) };
  const started = process.hrtime.bigint();
  const got = soundGhinScores(big);
  const ms = Number(process.hrtime.bigint() - started) / 1e6;
  assertSoundScores(got, 'the long record');
  assert.deepEqual([got.revision.length, got.recent.length, got.history, got.message.length], [25, 20, undefined, 200]);
  assert.deepEqual([got.revision[0].course.length, got.revision[0].tee, got.revision[0].id], [120, undefined, undefined]);
  assert.ok(ms < 500, `${ms} ms`);
});

test('nought is kept with no sign, wherever a record holds a number', () => {
  const golfer = soundGhin({ number: NUMBER, hi: -0, hiValue: -0, lowHi: -0 });
  for (const place of ['hi', 'hiValue', 'lowHi']) assert.ok(Object.is(golfer[place], 0), place);
  const scores = soundGhinScores({ number: NUMBER, revision: [{ date: '2026-11-10', score: 72, used: true, diff: -0, rawDiff: -0 }], history: [{ date: '2026-11-10', value: -0 }] });
  for (const [place, kept] of [['diff', scores.revision[0].diff], ['rawDiff', scores.revision[0].rawDiff], ['value', scores.history[0].value]]) assert.ok(Object.is(kept, 0), place);
  // What is below nought stays there.
  const under = soundGhinScores({ revision: [{ date: '2026-11-10', score: 68, used: true, diff: -1.2, rawDiff: -0.2 }], history: [{ date: '2026-11-10', value: -1.2 }] });
  assert.deepEqual([soundGhin({ hi: -1.2, hiValue: -1.2, lowHi: -2 }), under.revision[0].diff, under.revision[0].rawDiff, under.history[0].value], [{ hi: -1.2, hiValue: -1.2, lowHi: -2 }, -1.2, -0.2, -1.2]);
});
