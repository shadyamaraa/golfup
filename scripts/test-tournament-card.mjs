// packages/core/src/tournament-card.js — a card in a stroke-play tournament,
// apart from any screen: whose card a key of the roster opens, the round it
// opens on, the line the board gives it, the flight it stands in, who may go
// on to enter its strokes, and what its «Статистик» tab counts. V1's page is
// src/strokeplay-card.js, which reads the database as it is loaded and so
// cannot be run here. This file keeps the lines of that page that work a
// card out, as they stood on 2026-12-08, word for word, and holds the shared
// rules to them for every record and every reader here — then says where the
// shared file parts from V1 on purpose: above all, that a fourball pair's
// card is its better ball. Nothing here reads a database.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cardKind, tnCard, tnCardStats } from '../packages/core/src/tournament-card.js';
import { pageBoards } from '../packages/core/src/tournament-page.js';
import {
  SP_HOLES, spActive, spEntries, spMetricFor, spPlayerGroup, spGroupList, canScoreSp, spPlayerCard, spPlayerStats,
  spFlightGrid, fourballRound, tnHigherWins, teamMemberIds,
} from '../packages/core/src/strokeplay.js';
import { rankByDivision, activeRound } from '../packages/core/src/tournament-sheet.js';
import {
  GAN, TEM, ENKH, SMITH, NOBODY, PARS, card, FIELD, ALL_IN, OPEN, SCRAMBLE, FOURBALL, SHEET, CUP_LIVE, ZOO,
} from './tournament-zoo.mjs';

// ---- V1's own lines, as src/strokeplay-card.js had them on 2026-12-08 ----
// Word for word, from renderSpPlayerCard's `paint` and from headerHTML. What
// they read from the page around them is handed in: the signed-in member
// (`ctx.user`), the reader's gross or net switch (`ctx.metric`), and the
// round — or «all» — the reader chose on the card (`stored`; V1 keeps it in
// `viewRound`). Where V1 writes its answer straight into the page, the lines
// that work the answer out are kept and handed back as they are.

function v1Paint(tn, pid, ctx = {}, stored = undefined) {
  if (!tn) return 'tnNotFound';
  if (!spActive(tn) || !tn.sp.players[pid]) return 'spNoPlayers';

  const roundCount = Math.max(1, Number(tn.rounds) || 1);
  const entries = spEntries(tn, spMetricFor(tn, ctx.metric === 'net' ? 'net' : 'gross'));
  // The round this player is actually on: their latest with a score, else
  // whatever round the field is playing.
  let live = 0;
  for (let r = roundCount; r >= 1 && !live; r--) {
    if (Object.keys(tn.sp.scores?.[pid]?.[r] || {}).length) live = r;
  }
  if (!live) live = Math.min(roundCount, activeRound(entries, tn.currentRound) || 1);
  const round = Math.min(roundCount, Math.max(1, Number(stored === 'all' ? live : stored) || live));
  const scope = stored === 'all' ? null : round;

  const card = spPlayerCard(tn, pid, round);
  // The position is the player's on their OWN board: a divided tournament
  // ranks each division on its own, and so does this.
  const entry = rankByDivision(entries, {
    cutAfterRound: tn.cutAfterRound, cutSize: tn.cutSize, higherWins: tnHigherWins(tn)
  }).flatMap(b => b.entries).find(e => e.pid === pid) || null;
  const may = canScoreSp(ctx.user, pid, tn.sp.players, round);
  const gid = spPlayerGroup(tn.sp.players, pid, round);
  // headerHTML: the flight's line is written only for a flight the round has.
  const group = gid ? spGroupList(tn, round).find(g => g.gid === gid) : null;
  // The «Статистик» tab.
  const stats = spPlayerStats(tn, pid, scope);
  return { live, round, scope, card, entry, may, gid, group, stats };
}

// ---- The tournaments, and who reads them ----

// Put a draw on a record the way V1's save does (src/strokeplay-admin.js:
// spDraftPatch): the flights of each round, and on every player who stands in
// one — a team's members with their team — the pointer to it.
function drawn(tn, groups) {
  const players = { ...tn.sp.players };
  for (const [round, list] of Object.entries(groups)) {
    for (const [gid, g] of Object.entries(list)) {
      for (const pid of Object.keys(g?.players || {})) {
        for (const who of [pid, ...teamMemberIds(players[pid])]) {
          if (players[who]) players[who] = { ...players[who], groups: { ...players[who].groups, [round]: gid } };
        }
      }
    }
  }
  return { ...tn, sp: { ...tn.sp, players, groups } };
}

// Two rounds, two flights a round; the second round goes off two tees.
const TWO = () => ({
  1: {
    g_1_a: { number: 1, teeTime: '08:00', players: { u_gan: true, u_tem: true } },
    g_1_b: { number: 2, teeTime: '08:10', players: { u_enkh: true, p_guest: true } }
  },
  2: {
    g_2_b: { number: 2, teeTime: '09:10', startHole: 1, players: { u_gan: true, u_tem: true } },
    g_2_a: { number: 1, teeTime: '09:00', startHole: 10, players: { u_enkh: true, p_guest: true } }
  }
});
// The same first round; in the second Ганболд goes out with the guest, and Тэмүүлэн with Энхжин.
const APART = () => ({
  1: TWO()[1],
  2: {
    g_2_a: { number: 1, teeTime: '09:00', players: { u_gan: true, p_guest: true } },
    g_2_b: { number: 2, teeTime: '09:10', players: { u_tem: true, u_enkh: true } }
  }
});
const TEAMS = () => ({ 1: { g1: { number: 1, teeTime: '08:00', startHole: 1, players: { 'u_gan+u_tem': true, 'u_enkh+u_smith': true } } } });

const PAIR = 'u_gan+u_tem';
const OTHER_PAIR = 'u_enkh+u_smith';
const FOURBALL_DRAWN = () => drawn(FOURBALL(), TEAMS());
const SCRAMBLE_DRAWN = () => drawn(SCRAMBLE(), TEAMS());
// A fourball over two days: Ганболд is five holes into the second, the other pair has not gone out in it.
const FOURBALL_TWO = () => {
  const tn = FOURBALL();
  return { ...tn, rounds: 2, sp: { ...tn.sp, scores: { ...tn.sp.scores, u_gan: { 1: card(-1), 2: card(-2, 5) } } } };
};

const RECORDS = [
  ...ZOO,
  ['both rounds drawn', drawn(OPEN(), TWO())],
  ['both rounds drawn, the second in other flights', drawn(OPEN(), APART())],
  ['both rounds drawn, every card in', drawn(OPEN({ scores: ALL_IN() }), TWO())],
  ['in divisions, with a cut, drawn', drawn(OPEN({ spDivisions: 'gender', cutAfterRound: 1, cutSize: 1 }), TWO())],
  ['Stableford, drawn', drawn(OPEN({ spScoring: 'stableford' }), TWO())],
  ['three rounds, the third not begun', OPEN({ rounds: 3, endDate: '2026-08-23', scores: ALL_IN() })],
  ['nobody has a score, and the record names the second round', OPEN({ scores: {}, currentRound: 2 })],
  ['nobody has a score, and the record names a round it does not have', OPEN({ scores: {}, currentRound: 5 })],
  ['a course with no card, every card in, drawn', drawn(OPEN({ course: '', venue: 'Somewhere Else', scores: ALL_IN() }), TWO())],
  ['nobody has a handicap', OPEN({ players: { u_gan: { name: 'Ганболд Бат', userId: 'u_gan' }, u_tem: { name: 'Тэмүүлэн Дорж' }, u_enkh: { name: 'Энхжин Сараа' } } })],
  ['a scramble, drawn', SCRAMBLE_DRAWN()],
  ['a foursome, drawn', { ...SCRAMBLE_DRAWN(), format: 'foursome' }],
  ['a fourball, drawn', FOURBALL_DRAWN()],
  ['a fourball over two days', FOURBALL_TWO()],
  ['a Stableford fourball, drawn', { ...FOURBALL_DRAWN(), spScoring: 'stableford' }],
  ['team entries left on plain stroke play', { ...SCRAMBLE_DRAWN(), format: 'stroke' }],
  ['a draw mended by hand', drawn(OPEN(), {
    1: {
      g_zero: { number: 0, teeTime: '07:50', players: { u_gan: true, u_gone: true } },
      g_bare: { players: { u_tem: true } },
      g_word: { number: 'A', teeTime: '08:30', startHole: 10, players: { u_enkh: true } }
    }
  })],
];

const ADMIN = { id: 'u_adm', role: 'admin' };
const MARSHAL = { id: 'u_msh', role: 'marshal' };
const READERS = [null, GAN, TEM, ENKH, SMITH, NOBODY, ADMIN, MARSHAL];
const who = (reader) => reader?.role || reader?.id || 'a visitor';

const pidsOf = (tn) => (tn?.sp?.players && typeof tn.sp.players === 'object' ? Object.keys(tn.sp.players) : []);
/** What a reader can choose on V1's card: nothing yet, each round, «all». */
const choicesOf = (tn) => [undefined, 'all', ...Array.from({ length: Math.max(1, Number(tn.rounds) || 1) }, (_, i) => i + 1)];
/** The flight's line as V1 writes it (headerHTML), for the flight this file hands back. */
const flightLine = (g) => (g ? { gid: g.gid, number: g.number ?? null, teeTime: g.teeTime || '', startHole: g.startHole || null } : null);
const sum = (list) => list.reduce((a, b) => a + b, 0);

// ---- A player's card, and a team's that plays one ball: V1's ----

test('a player’s card, and a team’s that plays one ball, is V1’s: the round it opens on, the round shown, the card, the board’s line, who may enter, the flight, the numbers', () => {
  let cards = 0;
  const kinds = new Set();
  for (const [name, tn] of RECORDS) {
    const before = JSON.stringify(tn);
    for (const pid of pidsOf(tn)) {
      const kind = cardKind(tn, pid);
      if (kind !== 'player' && kind !== 'team') continue;
      kinds.add(kind);
      for (const reader of READERS) {
        for (const metric of ['gross', 'net']) {
          for (const stored of choicesOf(tn)) {
            const at = `${name}: ${pid}, read by ${who(reader)}, ${metric}, ${stored ?? 'as it opens'}`;
            const theirs = v1Paint(tn, pid, { user: reader, metric }, stored);
            const ours = tnCard(tn, pid, { round: typeof stored === 'number' ? stored : null, net: metric === 'net', viewer: reader });
            assert.equal(ours.kind, kind, at);
            assert.equal(ours.pid, pid, at);
            assert.equal(ours.rounds, Math.max(1, Number(tn.rounds) || 1), at);
            assert.equal(ours.live, theirs.live, `${at}: the round it opens on`);
            assert.equal(ours.round, theirs.round, `${at}: the round shown`);
            assert.deepEqual(ours.card, theirs.card, `${at}: the card`);
            // The board's line: V1's, with the movement the board itself adds to a line (tournament-page.js: withMoves).
            if (theirs.entry === null) assert.equal(ours.entry, null, `${at}: no line of its own`);
            else {
              const { prevRank, delta, ...line } = ours.entry;
              assert.deepEqual(line, theirs.entry, `${at}: the board’s line`);
              assert.equal(prevRank === undefined, delta === undefined, at);
            }
            assert.deepEqual(ours.entry, pageBoards(tn, metric === 'net').flatMap(b => b.ranked).find(e => e.pid === pid) || null, `${at}: the line is the board’s own row`);
            assert.equal(ours.may, theirs.may, `${at}: who may enter`);
            assert.deepEqual(ours.flight, flightLine(theirs.group), `${at}: the flight`);
            assert.deepEqual(tnCardStats(tn, pid, theirs.scope), theirs.stats, `${at}: the numbers`);
            cards += 1;
          }
        }
      }
    }
    assert.equal(JSON.stringify(tn), before, `${name}: the record handed in is as it was`);
  }
  assert.deepEqual([...kinds].sort(), ['player', 'team']);
  assert.ok(cards > 5000, `${cards} cards were read both ways`);
});

// ---- Whose card ----

test('a card is somebody’s the roster itself holds: no key every object answers to, nothing that is no word, nobody the roster does not have', () => {
  const tn = drawn(OPEN(), TWO());
  for (const key of ['constructor', 'toString', 'valueOf', 'hasOwnProperty', '__proto__', 'isPrototypeOf']) {
    assert.equal(cardKind(tn, key), null, key);
    assert.equal(tnCard(tn, key, { viewer: ADMIN }), null, key);
    assert.equal(tnCardStats(tn, key), null, key);
  }
  // V1 looks the key up as it comes, and opens a card that is nobody's.
  assert.equal(v1Paint(tn, 'constructor', { user: ADMIN }).card.name, 'Object');

  for (const key of [null, undefined, '', 7, 0, true, {}, [], ['u_gan'], { toString: () => 'u_gan' }]) {
    assert.equal(cardKind(tn, key), null, String(JSON.stringify(key)));
    assert.equal(tnCard(tn, key), null);
    assert.equal(tnCardStats(tn, key), null);
  }
  assert.equal(cardKind(tn, 'u_nobody'), null);
  assert.equal(tnCard(tn, 'u_nobody', { viewer: ADMIN }), null);
  assert.equal(cardKind(tn, 'u_gan'), 'player');

  // An entry that is no record is nobody.
  const odd = OPEN({ players: { u_word: 'Ганболд', u_yes: true, u_none: null, u_n: 7 } });
  for (const key of ['u_word', 'u_yes', 'u_none', 'u_n']) assert.equal(tnCard(odd, key), null, key);
  assert.equal(tnCard(odd, 'u_tem').kind, 'player');
  // A roster that is no map holds nobody: a word answers to its letters by number.
  assert.equal(tnCard({ ...OPEN(), sp: { players: 'Ганболд' } }, '0'), null);
  // Nobody is kept under no key at all.
  assert.equal(tnCard(OPEN({ players: { '': { name: 'Нэргүй' } } }), ''), null);
});

test('only stroke play has cards: not a cup that stroke play cards were left on, not a record from before scores were kept in the app, not what is no record', () => {
  const left = { ...CUP_LIVE(), sp: drawn(OPEN(), TWO()).sp };
  for (const pid of pidsOf(left)) {
    assert.equal(cardKind(left, pid), null, pid);
    assert.equal(tnCard(left, pid, { viewer: ADMIN }), null, pid);
    assert.equal(tnCardStats(left, pid), null, pid);
    // V1's lines would open it, though V1's page of a cup never leads there.
    assert.equal(v1Paint(left, pid).card.pid, pid);
  }
  for (const tn of [SHEET(), null, undefined, {}, { sp: {} }, { sp: { players: null } }, 'tn', 7]) {
    assert.equal(cardKind(tn, 'u_gan'), null);
    assert.equal(tnCard(tn, 'u_gan'), null);
    assert.equal(tnCardStats(tn, 'u_gan'), null);
  }
  // Every record here: a key nobody is kept under opens nothing.
  for (const [name, tn] of RECORDS) assert.equal(tnCard(tn, 'u_nobody', { viewer: ADMIN }), null, name);
});

// ---- The round ----

test('a card opens on the latest round it has a stroke in, else on the round the field is in; a round asked for is shown where the tournament has it', () => {
  // The second round is on the course: Ганболд is out in it, Энхжин is not out yet.
  const tn = OPEN();
  assert.equal(tnCard(tn, 'u_gan').live, 2);
  assert.equal(tnCard(tn, 'u_gan').round, 2);
  assert.equal(tnCard(tn, 'u_enkh').live, 1, 'her latest round with a stroke, though the field is in the second');
  assert.equal(tnCard(tn, 'u_enkh').card.thru, 'F');

  // No stroke on the card at all: the round the field is in.
  const late = OPEN({ players: { u_new: { name: 'Шинэ Тоглогч' } } });
  assert.equal(tnCard(late, 'u_new').live, 2);
  assert.equal(tnCard(late, 'u_new').card.total.holesIn, 0);
  // Nobody has a stroke: the round the record names, and no round the tournament does not have.
  assert.equal(tnCard(OPEN({ scores: {} }), 'u_gan').live, 1);
  assert.equal(tnCard(OPEN({ scores: {}, currentRound: 2 }), 'u_gan').live, 2);
  assert.equal(tnCard(OPEN({ scores: {}, currentRound: 5 }), 'u_gan').live, 2);
  for (const named of [0, -3, 0.5, 1.5, '2', 'x', null]) {
    const opened = tnCard(OPEN({ scores: {}, currentRound: named }), 'u_gan');
    assert.equal(Number.isInteger(opened.live) && opened.live >= 1 && opened.live <= 2, true, `currentRound ${named}: round ${opened.live}`);
    assert.equal(opened.round, opened.live);
  }
  assert.equal(tnCard(OPEN({ scores: {}, currentRound: 1.5 }), 'u_gan').live, 1);
  assert.equal(tnCard(OPEN({ scores: {}, currentRound: '2' }), 'u_gan').live, 2);

  // A round asked for.
  assert.equal(tnCard(tn, 'u_gan', { round: 1 }).round, 1);
  assert.equal(tnCard(tn, 'u_gan', { round: 1 }).live, 2, 'the round it would open on is still said');
  assert.equal(tnCard(tn, 'u_gan', { round: 1 }).card.round, 1);
  assert.equal(tnCard(tn, 'u_gan', { round: 1 }).card.thru, 'F');
  assert.equal(tnCard(tn, 'u_gan', { round: 2 }).card.thru, '12');
  assert.equal(tnCard(tn, 'u_enkh', { round: 2 }).round, 2);
  assert.equal(tnCard(tn, 'u_enkh', { round: 2 }).card.thru, '');
  // One the tournament does not have, or that is no round, is not asked for.
  for (const asked of [0, 3, -1, 1.5, '1', 'all', NaN, Infinity, null, undefined, true, [1]]) {
    assert.equal(tnCard(tn, 'u_gan', { round: asked }).round, 2, `asked for ${String(asked)}`);
    assert.equal(tnCard(tn, 'u_enkh', { round: asked }).round, 1, `asked for ${String(asked)}`);
  }
  // Three rounds: the third is asked for and shown, empty.
  const three = OPEN({ rounds: 3, scores: ALL_IN() });
  assert.equal(tnCard(three, 'u_gan').rounds, 3);
  assert.equal(tnCard(three, 'u_gan').live, 2);
  assert.equal(tnCard(three, 'u_gan', { round: 3 }).round, 3);
  assert.equal(tnCard(three, 'u_gan', { round: 4 }).round, 2);
  // A number of rounds that is not whole is read as the whole rounds in it.
  assert.equal(tnCard(OPEN({ rounds: 2.9 }), 'u_gan').rounds, 2);
  assert.equal(tnCard(OPEN({ rounds: 2.9 }), 'u_gan', { round: 2 }).round, 2);
});

test('a card has been played in a round once the round holds a stroke, not once it holds anything', () => {
  // Under the second round: a hole with no stroke, and a note. (A record mended by hand.)
  for (const second of [{ 1: 0 }, { 1: '' }, { note: 'x' }, { 19: 4 }, { 1: -4 }]) {
    const tn = OPEN({ scores: { u_gan: { 1: card(-2), 2: second }, u_tem: { 1: card(0) } } });
    assert.equal(tnCard(tn, 'u_gan').live, 1, JSON.stringify(second));
    // V1 takes whatever is kept under the round for one.
    assert.equal(v1Paint(tn, 'u_gan').live, 2, JSON.stringify(second));
  }
});

// ---- The board's line ----

test('the line is the board’s: gross, or net where the reader asked and the board can be read net; with its place, its movement and its division', () => {
  const tn = OPEN({ scores: ALL_IN() });
  // Ганболд, −2 and −3, off 8: −5 gross and first; net −21.
  const gross = tnCard(tn, 'u_gan');
  assert.equal(gross.entry.total, -5);
  assert.equal(gross.entry.posLabel, '1');
  assert.deepEqual(gross.entry.rounds, [-2, -3]);
  assert.equal(gross.entry.thru, 'F');
  assert.equal(gross.points, false);
  assert.equal(gross.division, null);
  const net = tnCard(tn, 'u_gan', { net: true });
  assert.equal(net.entry.total, -21);
  assert.deepEqual(net.entry.rounds, [-10, -11]);
  // What is on the card itself is the strokes, whichever way the board is read.
  assert.deepEqual(net.card, gross.card);
  assert.equal(net.card.total.toPar, -3);
  // The movement since the round before, as the board's row has it: third after one round (−3, −3, −2), first now.
  assert.equal(gross.entry.prevRank, 3);
  assert.equal(gross.entry.delta, 2);
  // A net that is not a plain yes is a no.
  for (const asked of [false, null, undefined, 0, '']) assert.equal(tnCard(tn, 'u_gan', { net: asked }).entry.total, -5, String(asked));

  // Nobody has a handicap: there is no net board, and asking for one changes nothing.
  const scratch = OPEN({ scores: ALL_IN(), players: { u_gan: { name: 'Ганболд Бат' }, u_tem: { name: 'Тэмүүлэн Дорж' }, u_enkh: { name: 'Энхжин Сараа' } } });
  assert.deepEqual(tnCard(scratch, 'u_gan', { net: true }), tnCard(scratch, 'u_gan'));
  // Stableford is played off handicap already: points either way.
  const stb = OPEN({ spScoring: 'stableford', scores: ALL_IN() });
  assert.equal(tnCard(stb, 'u_gan').points, true);
  assert.deepEqual(tnCard(stb, 'u_gan', { net: true }), tnCard(stb, 'u_gan'));
  assert.equal(tnCard(stb, 'u_gan').entry.total, sum(tnCard(stb, 'u_gan', { round: 1 }).card.holes.map(h => h.points))
    + sum(tnCard(stb, 'u_gan', { round: 2 }).card.holes.map(h => h.points)), 'the board’s points are the card’s, hole by hole');

  // In divisions each card stands on its own board.
  const divided = OPEN({ spDivisions: 'gender', scores: ALL_IN() });
  assert.equal(tnCard(divided, 'u_gan').division, 'male');
  assert.equal(tnCard(divided, 'u_enkh').division, 'female');
  assert.equal(tnCard(divided, 'u_enkh').entry.posLabel, '1', 'first of the women, at +6');
  assert.equal(tnCard(divided, 'p_guest').division, 'male', 'one the roster gives no division stands with the men');
  assert.equal(tnCard(tn, 'u_enkh').entry.posLabel, '4');

  // A cut after the first round, two to go through: the line says who missed it.
  const cut = OPEN({ cutAfterRound: 1, cutSize: 2 });
  assert.equal(tnCard(cut, 'u_enkh').entry.status, 'CUT');
  assert.equal(tnCard(cut, 'u_enkh').entry.posLabel, 'CUT');
  assert.equal(tnCard(cut, 'u_enkh').card.status, '', 'the card’s own status is the roster’s');
  // One who withdrew.
  const wd = OPEN({ players: { u_tem: { ...FIELD().u_tem, status: 'WD' } } });
  assert.equal(tnCard(wd, 'u_tem').entry.posLabel, 'WD');
  assert.equal(tnCard(wd, 'u_tem').card.status, 'WD');
});

// ---- The flight ----

test('the flight is the one the card stands in that round, as the draw has it; a pointer to a flight the draw does not have leads nowhere', () => {
  const tn = drawn(OPEN(), TWO());
  assert.deepEqual(tnCard(tn, 'u_gan').flight, { gid: 'g_2_b', number: 2, teeTime: '09:10', startHole: 1 });
  assert.deepEqual(tnCard(tn, 'u_gan', { round: 1 }).flight, { gid: 'g_1_a', number: 1, teeTime: '08:00', startHole: null });
  assert.deepEqual(tnCard(tn, 'u_enkh', { round: 2 }).flight, { gid: 'g_2_a', number: 1, teeTime: '09:00', startHole: 10 });
  assert.equal(tnCard(OPEN(), 'u_gan').flight, null, 'no round is drawn');
  // Only the first round is drawn.
  const first = drawn(OPEN(), { 1: TWO()[1] });
  assert.equal(tnCard(first, 'u_gan').flight, null);
  assert.equal(tnCard(first, 'u_gan', { round: 1 }).flight.gid, 'g_1_a');
  // A flight with nothing said of it.
  const bare = drawn(OPEN(), { 2: { g_bare: { players: { u_gan: true } } } });
  assert.deepEqual(tnCard(bare, 'u_gan').flight, { gid: 'g_bare', number: null, teeTime: '', startHole: null });

  // The flight was taken out of the draw and the pointer left on the player.
  const gone = drawn(OPEN(), TWO());
  delete gone.sp.groups[2].g_2_b;
  assert.equal(tnCard(gone, 'u_gan').flight, null);
  assert.equal(v1Paint(gone, 'u_gan').gid, 'g_2_b', 'V1 leads on by the pointer alone');
  assert.equal(v1Paint(gone, 'u_gan').group, undefined);
  // The whole round's draw is gone; the draw is no map; the pointer is a name every object answers to, or no word.
  const none = drawn(OPEN(), TWO());
  delete none.sp.groups[2];
  assert.equal(tnCard(none, 'u_gan').flight, null);
  assert.equal(tnCard({ ...none, sp: { ...none.sp, groups: 'x' } }, 'u_gan').flight, null);
  for (const pointer of ['constructor', 'toString', '__proto__', 7, true, { g_2_b: true }, '']) {
    const odd = drawn(OPEN(), TWO());
    odd.sp.players.u_gan = { ...odd.sp.players.u_gan, groups: { 1: 'g_1_a', 2: pointer } };
    assert.equal(tnCard(odd, 'u_gan').flight, null, JSON.stringify(pointer));
    assert.equal(tnCard(odd, 'u_gan', { round: 1 }).flight.gid, 'g_1_a');
  }
  // A flight that is no record.
  const word = drawn(OPEN(), TWO());
  word.sp.groups[2].g_2_b = 'the second flight';
  assert.equal(tnCard(word, 'u_gan').flight, null);
  // A pointer is a word: a number is not the flight kept under its figures. (V1 does not find that one either.)
  const figures = drawn(OPEN(), { 2: { 7: { number: 7, players: { u_gan: true } } } });
  assert.equal(tnCard(figures, 'u_gan').flight.gid, '7');
  figures.sp.players.u_gan = { ...figures.sp.players.u_gan, groups: { 2: 7 } };
  assert.equal(tnCard(figures, 'u_gan').flight, null);
  assert.equal(v1Paint(figures, 'u_gan').group, undefined);
  // A start hole that is none is not said.
  const nought = drawn(OPEN(), { 2: { g_x: { number: 3, teeTime: '', startHole: 0, players: { u_gan: true } } } });
  assert.deepEqual(tnCard(nought, 'u_gan').flight, { gid: 'g_x', number: 3, teeTime: '', startHole: null });
});

// ---- Who may enter ----

test('the strokes of a card may be entered by an official, by the player, and by whoever stands in the same flight that round', () => {
  const tn = drawn(OPEN(), APART());
  const may = (pid, reader, round) => tnCard(tn, pid, { viewer: reader, round }).may;
  assert.equal(may('u_gan', null, 1), false, 'a visitor');
  assert.equal(may('u_gan', GAN, 1), true, 'the player');
  assert.equal(may('u_gan', GAN, 2), true);
  assert.equal(may('u_gan', TEM, 1), true, 'in the same flight in the first round');
  assert.equal(may('u_gan', TEM, 2), false, 'and in another in the second');
  assert.equal(may('u_gan', ENKH, 1), false);
  assert.equal(may('p_guest', GAN, 2), true, 'a guest’s card, by one who plays with them');
  assert.equal(may('p_guest', GAN, 1), false);
  assert.equal(may('u_gan', NOBODY, 1), false, 'a member who is not playing');
  assert.equal(may('u_gan', ADMIN, 1), true);
  assert.equal(may('u_gan', MARSHAL, 2), true);
  // Not drawn: the player, and the officials.
  assert.equal(tnCard(OPEN(), 'u_gan', { viewer: TEM }).may, false);
  assert.equal(tnCard(OPEN(), 'u_gan', { viewer: GAN }).may, true);
  // An older entry is kept under another key and carries the member's id.
  const older = OPEN({ players: { p_old: { name: 'Цэнд Болд', userId: 'u_none' } } });
  assert.equal(tnCard(older, 'p_old', { viewer: NOBODY }).may, true);
  assert.equal(tnCard(older, 'p_old', { viewer: GAN }).may, false);

  // A reader with no id is nobody, whatever else is said of them — and a guest's entry carries no id either.
  for (const reader of [{}, { id: '' }, { id: undefined }, { id: null }, { id: 7 }, { role: 'member' }, { name: 'Ганболд' }, 'u_gan', 7, true, []]) {
    assert.equal(tnCard(tn, 'p_guest', { viewer: reader, round: 1 }).may, false, JSON.stringify(reader));
    assert.equal(tnCard(tn, 'u_gan', { viewer: reader, round: 1 }).may, false, JSON.stringify(reader));
  }
  const blank = OPEN({ players: { p_blank: { name: 'Хоосон', userId: '' } } });
  assert.equal(tnCard(blank, 'p_blank', { viewer: { id: '' } }).may, false, 'an empty word is nobody’s id');
  // An official is one by their role.
  assert.equal(tnCard(tn, 'u_gan', { viewer: { role: 'admin' } }).may, true);
  assert.equal(tnCard(tn, 'u_gan', { viewer: { role: 'marshal' } }).may, true);
  assert.equal(tnCard(tn, 'u_gan', { viewer: { id: 'u_x', role: 'scorer' } }).may, false);
});

// ---- A team that plays one ball ----

test('where a team plays one ball the card is the team’s, with its members named; a member has none', () => {
  for (const format of ['scramble', 'foursome']) {
    const tn = { ...SCRAMBLE_DRAWN(), format };
    assert.equal(cardKind(tn, PAIR), 'team', format);
    const team = tnCard(tn, PAIR, { viewer: GAN });
    assert.equal(team.card.name, 'Ганболд / Тэмүүлэн');
    assert.equal(team.card.hcp, 9, 'the team’s own handicap');
    assert.equal(team.card.total.toPar, -6);
    assert.equal(team.entry.posLabel, '1');
    assert.equal(team.entry.total, -6);
    assert.deepEqual(team.members, [
      { pid: 'u_gan', name: 'Ганболд Бат', hcp: 8, total: null, thru: null },
      { pid: 'u_tem', name: 'Тэмүүлэн Дорж', hcp: 12, total: null, thru: null },
    ]);
    assert.equal(team.team, null);
    assert.deepEqual(team.flight, { gid: 'g1', number: 1, teeTime: '08:00', startHole: 1 });
    // A member enters the team's strokes: they stand in its flight.
    assert.equal(team.may, true);
    assert.equal(tnCard(tn, OTHER_PAIR, { viewer: GAN }).may, true, 'and those of the other team in it');
    assert.equal(tnCard({ ...SCRAMBLE(), format }, PAIR, { viewer: GAN }).may, false, 'not before the round is drawn');
    assert.equal(tnCard(tn, PAIR, { viewer: NOBODY }).may, false);
    assert.equal(tnCardStats(tn, PAIR).gross, sum(Object.values(card(-6))));

    for (const pid of ['u_gan', 'u_tem', 'u_enkh', 'u_smith']) {
      assert.equal(cardKind(tn, pid), null, `${format}: ${pid}`);
      assert.equal(tnCard(tn, pid, { viewer: ADMIN }), null, `${format}: ${pid}`);
      assert.equal(tnCardStats(tn, pid), null, `${format}: ${pid}`);
      // V1 opens one that holds nothing, and has no line.
      const theirs = v1Paint(tn, pid, { user: ADMIN });
      assert.equal(theirs.card.total.holesIn, 0);
      assert.equal(theirs.entry, null);
    }
  }
  // A member the roster no longer holds, and a member that is itself a team, are not named.
  const odd = SCRAMBLE();
  odd.sp.players[PAIR] = { ...odd.sp.players[PAIR], members: { u_gan: true, u_gone: true, [OTHER_PAIR]: true, constructor: true } };
  assert.deepEqual(tnCard(odd, PAIR).members.map(m => m.pid), ['u_gan']);
  // A member with no name, and one with a handicap that is none.
  const bare = SCRAMBLE();
  bare.sp.players.u_gan = { userId: 'u_gan', hcp: 'x' };
  assert.deepEqual(tnCard(bare, PAIR).members[0], { pid: 'u_gan', name: 'u_gan', hcp: null, total: null, thru: null });
  // A team with no members said.
  const empty = SCRAMBLE();
  delete empty.sp.players[PAIR].members;
  assert.deepEqual(tnCard(empty, PAIR).members, []);
});

// ---- A fourball pair ----

test('a fourball pair’s card is its better ball, hole by hole, as a flight’s grid shows it — and agrees with the line the board gives the pair', () => {
  const tn = FOURBALL_DRAWN();
  assert.equal(cardKind(tn, PAIR), 'pair');
  const pair = tnCard(tn, PAIR, { viewer: ADMIN });
  const row = spFlightGrid(tn, 1, 'g1').rows.find(r => r.kind === 'pair' && r.pid === PAIR);
  assert.deepEqual(pair.card.holes.map(({ hole, par, strokes, cls, points }) => ({ hole, par, strokes, cls, points })), row.holes);
  assert.deepEqual([pair.card.front, pair.card.back, pair.card.total, pair.card.thru], [row.front, row.back, row.total, row.thru]);
  assert.equal(pair.card.name, row.name);

  // Ганболд is one under on the first, Тэмүүлэн one over on the first two: the better ball is −1.
  assert.equal(pair.card.holes[0].strokes, PARS[1] - 1);
  assert.equal(pair.card.holes[0].cls, 'birdie');
  assert.equal(pair.card.holes[1].strokes, PARS[2]);
  assert.deepEqual(pair.card.holes.map(h => h.running), Array(SP_HOLES).fill(-1), 'the score running through the round');
  assert.deepEqual(pair.card.holes.map(h => h.diff), [-1, ...Array(SP_HOLES - 1).fill(0)]);
  assert.equal(pair.card.total.toPar, -1);
  assert.equal(pair.card.total.gross, sum(Object.values(PARS)) - 1);
  assert.equal(pair.card.thru, 'F');
  assert.equal(pair.card.hasPars, true);
  assert.equal(pair.card.round, 1);
  assert.equal(pair.card.pid, PAIR);
  assert.equal(pair.card.hcp, null, 'a pair has no handicap of its own');
  assert.equal(pair.card.status, '');
  assert.deepEqual(pair.card.holes.map(h => h.given), Array(SP_HOLES).fill(0));
  assert.deepEqual(pair.card.holes.map(h => h.si), spPlayerCard(tn, 'u_gan', 1).holes.map(h => h.si));
  // The other pair is nine holes out, level.
  const other = tnCard(tn, OTHER_PAIR);
  assert.equal(other.card.thru, '9');
  assert.equal(other.card.total.toPar, 0);
  assert.equal(other.card.holes[9].strokes, null);
  assert.equal(other.card.holes[9].running, null);
  assert.equal(other.card.holes[9].points, null);
  assert.equal(other.card.back.holesIn, 0);

  // The card and the board's line say the same of the pair.
  assert.equal(pair.entry.total, pair.card.total.toPar);
  assert.equal(pair.entry.posLabel, '1');
  assert.equal(other.entry.posLabel, '2');
  assert.equal(pair.live, 1);
  assert.deepEqual(pair.flight, { gid: 'g1', number: 1, teeTime: '08:00', startHole: 1 });
  assert.equal(pair.team, null);
  // V1 opens the pair's own card, which holds nothing, under that line.
  const theirs = v1Paint(tn, PAIR, { user: ADMIN });
  assert.equal(theirs.card.total.holesIn, 0);
  assert.equal(theirs.entry.total, -1);

  // Its members, each with how their own card stands.
  assert.deepEqual(pair.members, [
    { pid: 'u_gan', name: 'Ганболд Бат', hcp: 8, total: spPlayerCard(tn, 'u_gan', 1).total, thru: 'F' },
    { pid: 'u_tem', name: 'Тэмүүлэн Дорж', hcp: 12, total: spPlayerCard(tn, 'u_tem', 1).total, thru: 'F' },
  ]);
  assert.equal(pair.members[0].total.toPar, -1);
  assert.equal(pair.members[1].total.toPar, 2);
  assert.deepEqual(other.members.map(m => m.thru), ['9', '9']);

  // Nobody enters strokes on a pair's card, and it has no numbers of its own. V1's lines offer the way to both.
  for (const reader of [ADMIN, MARSHAL, GAN, TEM, null]) assert.equal(tnCard(tn, PAIR, { viewer: reader }).may, false, who(reader));
  assert.equal(theirs.may, true);
  assert.equal(tnCardStats(tn, PAIR), null);
  assert.equal(tnCardStats(tn, PAIR, 1), null);
  assert.equal(theirs.stats.holesPlayed, 0);
});

test('a pair’s card over two rounds, in points, and with a member the roster does not hold', () => {
  // Ганболд is five holes into the second round, two under; the other pair has not gone out in it.
  const two = FOURBALL_TWO();
  const pair = tnCard(two, PAIR);
  assert.equal(pair.rounds, 2);
  assert.equal(pair.live, 2, 'the latest round its better ball has a hole in');
  assert.equal(pair.card.round, 2);
  assert.equal(pair.card.thru, '5');
  assert.equal(pair.card.total.toPar, -2);
  assert.deepEqual(pair.card.holes.slice(0, 6).map(h => h.running), [-1, -2, -2, -2, -2, null]);
  assert.deepEqual(pair.members.map(m => m.thru), ['5', '']);
  assert.deepEqual(pair.entry.rounds, [-1, -2]);
  assert.equal(tnCard(two, PAIR, { round: 1 }).card.thru, 'F');
  assert.deepEqual(tnCard(two, PAIR, { round: 1 }).members.map(m => m.thru), ['F', 'F']);
  assert.equal(tnCard(two, OTHER_PAIR).live, 1, 'its own latest round, though the field is in the second');
  // A pair with no stroke at all opens on the round the field is in.
  const idle = FOURBALL_TWO();
  delete idle.sp.scores.u_enkh;
  delete idle.sp.scores.u_smith;
  assert.equal(tnCard(idle, OTHER_PAIR).live, 2);
  assert.equal(tnCard(idle, OTHER_PAIR).card.thru, '');
  assert.equal(tnCard(idle, OTHER_PAIR).entry.total, null);

  // Played for points: on every hole the most either member made, and the board's total is their sum.
  const stb = { ...FOURBALL_DRAWN(), spScoring: 'stableford' };
  const inPoints = tnCard(stb, PAIR);
  assert.equal(inPoints.points, true);
  const gan = spPlayerCard(stb, 'u_gan', 1).holes;
  const tem = spPlayerCard(stb, 'u_tem', 1).holes;
  assert.deepEqual(inPoints.card.holes.map(h => h.points), gan.map((h, i) => Math.max(h.points, tem[i].points)));
  assert.equal(inPoints.entry.total, sum(inPoints.card.holes.map(h => h.points)));
  assert.equal(inPoints.entry.total, fourballRound(stb, stb.sp.players[PAIR], 1).pointsRound.points);
  assert.ok(inPoints.card.holes.some((h, i) => tem[i].points > gan[i].points), 'on some hole the better points are the higher handicap’s');
  // One ball is enough: a hole only one of them has.
  const half = { ...stb, sp: { ...stb.sp, scores: { u_gan: { 1: card(0, 3) }, u_tem: { 1: card(0, 6) } } } };
  assert.equal(tnCard(half, PAIR).card.thru, '6');
  assert.equal(tnCard(half, PAIR).card.holes[4].points, tem[4].points);

  // A member the roster no longer holds is not named, and the card still opens; one that is a team is no member.
  const odd = FOURBALL_DRAWN();
  odd.sp.players[PAIR] = { ...odd.sp.players[PAIR], members: { u_gan: true, u_gone: true, [OTHER_PAIR]: true } };
  assert.deepEqual(tnCard(odd, PAIR).members.map(m => m.pid), ['u_gan']);
  assert.equal(tnCard(odd, PAIR).card.total.toPar, -1);
  // A course with no card: the strokes stand, and nothing is read against par.
  const bare = { ...FOURBALL_DRAWN(), course: '', venue: 'Somewhere Else' };
  const plain = tnCard(bare, PAIR).card;
  assert.equal(plain.hasPars, false);
  assert.equal(plain.total.gross, sum(Object.values(PARS)) - 1);
  assert.equal(plain.total.toPar, null);
  assert.deepEqual(plain.holes.map(h => [h.par, h.si, h.diff, h.cls, h.running, h.points]), Array(SP_HOLES).fill([null, null, null, null, null, null]));
  // A pair with no name goes by its key.
  const unnamed = FOURBALL_DRAWN();
  unnamed.sp.players[PAIR] = { kind: 'team', members: { u_gan: true, u_tem: true }, status: 'WD' };
  assert.equal(tnCard(unnamed, PAIR).card.name, PAIR);
  assert.equal(tnCard(unnamed, PAIR).card.status, 'WD');
});

test('a pair’s member has a card of their own, which is V1’s, and is told the pair they play in', () => {
  const tn = FOURBALL_DRAWN();
  const gan = tnCard(tn, 'u_gan', { viewer: TEM });
  assert.equal(gan.kind, 'player');
  assert.equal(gan.entry, null, 'the board ranks pairs: a member has no line of their own');
  assert.equal(gan.team.pid, PAIR);
  assert.equal(gan.team.name, 'Ганболд / Тэмүүлэн');
  assert.deepEqual(gan.team.entry, tnCard(tn, PAIR).entry);
  assert.equal(gan.team.entry.posLabel, '1');
  assert.deepEqual(gan.members, []);
  assert.equal(gan.card.total.toPar, -1);
  assert.equal(gan.may, true, 'a partner enters it: they stand in one flight');
  assert.deepEqual(gan.flight, { gid: 'g1', number: 1, teeTime: '08:00', startHole: 1 });
  assert.equal(tnCardStats(tn, 'u_gan').gross, sum(Object.values(PARS)) - 1);
  assert.equal(tnCard(tn, 'u_smith').team.pid, OTHER_PAIR);

  // One who plays in no pair: a card, no line, no pair.
  const free = FOURBALL();
  free.sp.players.u_free = { name: 'Ганц Тоглогч', userId: 'u_free' };
  assert.equal(tnCard(free, 'u_free').kind, 'player');
  assert.equal(tnCard(free, 'u_free').team, null);
  assert.equal(tnCard(free, 'u_free').entry, null);
  // Members are a team's to have: a player's entry that was left some is nobody's pair, and its card names none.
  const left = FOURBALL();
  left.sp.players = { u_odd: { name: 'Сондгой', members: { u_gan: true, u_tem: true } }, ...left.sp.players };
  assert.equal(tnCard(left, 'u_gan').team.pid, PAIR);
  assert.equal(tnCard(left, 'u_odd').kind, 'player');
  assert.deepEqual(tnCard(left, 'u_odd').members, []);
  // A pair with no name goes by its key; only a pair's member is told of one, and only in a fourball.
  const unnamed = FOURBALL();
  delete unnamed.sp.players[PAIR].name;
  assert.equal(tnCard(unnamed, 'u_gan').team.name, PAIR);
  assert.equal(tnCard(tn, PAIR).team, null);
  assert.equal(tnCard({ ...SCRAMBLE(), format: 'stroke' }, 'u_gan').team, null, 'team entries left on plain stroke play are nobody’s pair');
  assert.equal(tnCard(OPEN(), 'u_gan').team, null);
});

// ---- The numbers ----

test('the numbers are counted over one round the tournament has, or over all of them', () => {
  const tn = OPEN({ scores: ALL_IN() });
  assert.equal(tnCardStats(tn, 'u_gan', 1).scope, 1);
  assert.equal(tnCardStats(tn, 'u_gan', 2).scope, 2);
  assert.deepEqual(tnCardStats(tn, 'u_gan', 2), spPlayerStats(tn, 'u_gan', 2));
  assert.equal(tnCardStats(tn, 'u_gan', 1).gross, sum(Object.values(PARS)) - 2);
  for (const scope of [undefined, null, 'all', 0, 3, 1.5, '1', NaN, true]) {
    assert.equal(tnCardStats(tn, 'u_gan', scope).scope, 'all', String(scope));
    assert.equal(tnCardStats(tn, 'u_gan', scope).roundsPlayed, 2);
  }
  assert.deepEqual(tnCardStats(tn, 'u_gan'), spPlayerStats(tn, 'u_gan', null));
  assert.equal(tnCardStats(tn, 'u_gan').gross, 2 * sum(Object.values(PARS)) - 5);
  assert.equal(tnCardStats(OPEN({ rounds: 2.9, scores: ALL_IN() }), 'u_gan', 2).scope, 2);
});
