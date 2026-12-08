// scripts/test-matchplay-render.mjs
// Smoke tests for the Live Match Center's rendering: a full M Cup-shaped
// tournament goes in, and the HTML is checked for the facts a spectator has
// to be able to read. Catches template crashes and silently empty sections
// that the pure engine tests cannot see.
//
// A four-method host stub stands in for the DOM — enough for innerHTML and
// the click wiring the module does, and nothing more.

globalThis.localStorage = {
  _v: { golfup_lang: 'en' },
  getItem(k) { return this._v[k] ?? null; },
  setItem(k, v) { this._v[k] = String(v); }
};

const { renderMatchCenter, viewerPid, historyHTML } = await import('../src/matchplay-view.js');

import test from 'node:test';
import assert from 'node:assert/strict';

const HALVED = 'h';
const holes = (...r) => Object.fromEntries(r.map((v, i) => [i + 1, v]));

function hostStub() {
  return {
    innerHTML: '',
    // The module only ever wires the match-card buttons, and the stub does
    // not parse HTML — returning nothing is honest, and the render path is
    // what these tests are about.
    querySelectorAll: () => []
  };
}

// An M Cup shaped like the real one: two teams, two sessions, matches in
// every state.
const TN = {
  id: 'mcup',
  format: 'match',
  mp: {
    teams: {
      a: { name: 'Altai Eagles', short: 'ALTAI', color: '#1f6f43' },
      b: { name: 'Wellcom Diesels', short: 'WELLCOM', color: '#b3382c' }
    },
    roster: {
      p1: { teamId: 'a', name: 'Margad Jambaldorj' },
      p2: { teamId: 'a', name: 'Bat-Amgalan Chinbat' },
      p3: { teamId: 'a', name: 'Ganbat Dorj' },
      q1: { teamId: 'b', name: 'Samadi Batbold' },
      q2: { teamId: 'b', name: 'Solongobat Otgonbaatar' },
      q3: { teamId: 'b', name: 'Enkhjin Tur' }
    },
    sessions: {
      s1: { id: 's1', day: 1, number: 1, format: 'FOURSOMES', startTime: '08:00' },
      s2: { id: 's2', day: 1, number: 2, format: 'FOURBALL', startTime: '13:00' }
    },
    matches: {
      // Completed: ALTAI closes out 3 & 2.
      m1: {
        id: 'm1', sessionId: 's1', number: 1, teeTime: '08:00',
        players: { a: ['p1', 'p2'], b: ['q1', 'q2'] },
        holes: holes('a', 'a', HALVED, 'a', HALVED, HALVED, HALVED, HALVED,
          HALVED, HALVED, HALVED, HALVED, HALVED, HALVED, HALVED, HALVED)
      },
      // Halved over 18.
      m2: {
        id: 'm2', sessionId: 's1', number: 2, teeTime: '08:10',
        players: { a: ['p3'], b: ['q3'] },
        holes: holes(...Array(18).fill(HALVED))
      },
      // Live: ALTAI 2 UP thru 11. Carries an assigned scorer who is not a
      // player — the enter-score tests below depend on that.
      m3: {
        id: 'm3', sessionId: 's2', number: 3, teeTime: '13:00',
        players: { a: ['p1', 'p2'], b: ['q1', 'q2'] },
        scorerIds: { scorekeeper: true },
        holes: holes('a', HALVED, 'a', HALVED, HALVED, 'b', 'a', HALVED, HALVED, HALVED, HALVED)
      },
      // Upcoming.
      m4: {
        id: 'm4', sessionId: 's2', number: 4, teeTime: '13:10',
        players: { a: ['p3'], b: ['q3'] },
        holes: {}
      }
    }
  }
};

test('the scoreboard shows both team names and their derived points', () => {
  const host = hostStub();
  renderMatchCenter(host, TN);
  // m1 → ALTAI 1, m2 → ½ each. m3/m4 unfinished, so nothing yet.
  assert.match(host.innerHTML, /Altai Eagles/);
  assert.match(host.innerHTML, /Wellcom Diesels/);
  assert.match(host.innerHTML, />1\.5</);
  assert.match(host.innerHTML, />0\.5</);
});

test('the running session is named on the scoreboard', () => {
  const host = hostStub();
  renderMatchCenter(host, TN);
  assert.match(host.innerHTML, /DAY 1 — FOURBALL/);
});

test('every card names its day and session, not just the format', () => {
  const host = hostStub();
  renderMatchCenter(host, TN);
  assert.match(host.innerHTML, /Day 1 — FOURSOMES/);
  assert.match(host.innerHTML, /Day 1 — FOURBALL/);
});

test('every match state gets a card, with players named', () => {
  const host = hostStub();
  renderMatchCenter(host, TN);
  ['Margad Jambaldorj', 'Samadi Batbold', 'Ganbat Dorj', 'Enkhjin Tur']
    .forEach(name => assert.match(host.innerHTML, new RegExp(name)));
  assert.equal((host.innerHTML.match(/data-mpv="open"/g) || []).length, 4);
});

test('a live card reads the lead with the team named, and THRU', () => {
  const host = hostStub();
  renderMatchCenter(host, TN);
  assert.match(host.innerHTML, /ALTAI 2 UP/);
  assert.match(host.innerHTML, /Thru 11/);
});

test('a finished card carries its result, not a running status', () => {
  const host = hostStub();
  renderMatchCenter(host, TN);
  assert.match(host.innerHTML, /ALTAI 3 &amp; 2/);
  assert.match(host.innerHTML, /TIED/); // the halved match
});

test('an upcoming card shows its tee time instead of THRU', () => {
  const host = hostStub();
  renderMatchCenter(host, TN);
  assert.match(host.innerHTML, /Tee time 13:10/);
});

test('a fielded member gets their record banner with a share button', () => {
  const host = hostStub();
  renderMatchCenter(host, TN, { userId: 'p1' });
  assert.match(host.innerHTML, /tn-me-banner/);
  assert.match(host.innerHTML, /Your record/);
  assert.match(host.innerHTML, /ALTAI · Margad Jambaldorj/);
  // m1 won 3 & 2, m3 still live: one played, one won, one point.
  assert.match(host.innerHTML, /1 · 1-0-0/);
  assert.match(host.innerHTML, /data-mpv-share="p1"/);
});

test('an older roster that carries the userId in the record is matched too', () => {
  const tn = { ...TN, mp: { ...TN.mp, roster: { ...TN.mp.roster, p3: { ...TN.mp.roster.p3, userId: 'u42' } } } };
  assert.equal(viewerPid(tn.mp, { id: 'u42' }), 'p3');
  assert.equal(viewerPid(TN.mp, { id: 'p2' }), 'p2');
  assert.equal(viewerPid(TN.mp, { id: 'nobody' }), null);
  assert.equal(viewerPid(TN.mp, null), null);
  const host = hostStub();
  renderMatchCenter(host, tn, { user: { id: 'u42' } });
  // Halved over 18: one played, one halved, half a point.
  assert.match(host.innerHTML, /1 · 0-0-1/);
  assert.match(host.innerHTML, />0\.5<\/span>/);
});

test('a spectator gets no banner, but every scored player can be shared from the stats', () => {
  const host = hostStub();
  renderMatchCenter(host, TN);
  assert.doesNotMatch(host.innerHTML, /tn-me-banner/);
  // m1 (p1, p2, q1, q2) and m2 (p3, q3) are complete; m3 and m4 are not.
  const shared = [...host.innerHTML.matchAll(/data-mpv-share="(\w+)"/g)].map(m => m[1]).sort();
  assert.deepEqual(shared, ['p1', 'p2', 'p3', 'q1', 'q2', 'q3']);
});

test('LIVE comes before UPCOMING, and FINAL sits at the bottom, each list split by session', () => {
  const host = hostStub();
  renderMatchCenter(host, TN);
  const at = (s) => host.innerHTML.indexOf(s);
  assert.ok(at('>LIVE ') < at('>UPCOMING '), 'live group precedes upcoming');
  assert.ok(at('>UPCOMING ') < at('>Final '), 'upcoming group precedes final');
  // A session line heads the matches in every list, one session or many.
  assert.ok(host.innerHTML.includes('class="mpv-day"'), 'session lines present');
  assert.ok(at('class="mpv-day"') < at('data-mpv="open"'), 'the first card sits under a session line');
});

test('a session whose every match is decided folds shut in the results list, with its score', () => {
  const host = hostStub();
  renderMatchCenter(host, TN);
  const html = host.innerHTML;
  const at = html.indexOf('data-mpv-fold="s1"');
  assert.ok(at > 0, 'the finished FOURSOMES session is a fold');
  assert.ok(html.indexOf('>Final ') < at, 'the fold sits in the Final list');
  const tag = html.slice(html.lastIndexOf('<details', at), html.indexOf('>', at));
  assert.ok(!/\sopen\b/.test(tag), 'closed by default');
  assert.ok(html.includes('ALTAI 1.5 – 0.5 WELLCOM'), 'the session score is on the summary line');
  assert.ok(!html.includes('data-mpv-fold="s2"'), 'a session still in play is not folded');
});

test('a session with a live match keeps its finished matches unfolded', () => {
  const tn = structuredClone(TN);
  tn.mp.matches.m4.holes = holes(...Array(18).fill(HALVED));
  const host = hostStub();
  renderMatchCenter(host, tn);
  const html = host.innerHTML;
  assert.ok(html.includes('data-mpv-fold="s1"'), 'the finished session still folds');
  assert.ok(!html.includes('data-mpv-fold="s2"'), 'the FOURBALL session, one match live, does not');
  const final = html.slice(html.indexOf('>Final '));
  assert.ok(final.includes('class="mpv-day"'), 'its finished match sits under a plain session line');
});

test('a fold the viewer opened stays open across a repaint', () => {
  const fake = { attrs: { 'data-mpv-fold': 's1' }, open: false, getAttribute(k) { return this.attrs[k]; } };
  const host = {
    innerHTML: '',
    querySelector: () => null,
    // The [open] selector only matches while the fake is open, as the DOM would.
    querySelectorAll: (sel) => !sel.includes('data-mpv-fold') ? [] : sel.includes('[open]') ? (fake.open ? [fake] : []) : [fake]
  };
  renderMatchCenter(host, TN);
  assert.equal(fake.open, false, 'nothing was open before the first paint');
  fake.open = true;
  renderMatchCenter(host, TN);
  assert.equal(fake.open, true, 'restored after the repaint');
});

test('the session breakdown lists every session', () => {
  const host = hostStub();
  renderMatchCenter(host, TN);
  assert.match(host.innerHTML, /Session results/);
  assert.match(host.innerHTML, /Day 1 — FOURSOMES/);
  assert.match(host.innerHTML, /1\.5 — 0\.5/); // session 1 settled
});

test('a tournament with no matches still renders, without crashing', () => {
  const host = hostStub();
  renderMatchCenter(host, { id: 'x', format: 'match', mp: { teams: {}, matches: {} } });
  assert.match(host.innerHTML, /No matches set up yet/);
});

test('a tournament with no mp block renders an empty state', () => {
  const host = hostStub();
  renderMatchCenter(host, { id: 'x', format: 'match' });
  assert.match(host.innerHTML, /No matches set up yet/);
});

test('rendering escapes player names rather than trusting them', () => {
  const host = hostStub();
  const evil = JSON.parse(JSON.stringify(TN));
  evil.mp.roster.p1.name = '<img src=x onerror=alert(1)>';
  renderMatchCenter(host, evil);
  assert.ok(!host.innerHTML.includes('<img src=x'), 'raw tag must not reach the DOM');
  assert.match(host.innerHTML, /&lt;img src=x/);
});

// ---- The shipped sample tournament ----
// The demo is what anyone reviewing this feature looks at first, so it has to
// stay internally consistent: no lineup warnings, everyone plays, and every
// match state represented. A careless edit to it should fail here, not on a
// reviewer's screen.

const { MP_DEMO } = await import('../src/matchplay-demo.js');
const { teamTotals, matchState, participation, lineupIssues } =
  await import('../src/matchplay.js');

test('the sample M Cup passes its own lineup rules', () => {
  const mp = MP_DEMO.mp;
  const matches = Object.values(mp.matches);
  Object.keys(mp.sessions).forEach(sid => {
    const issues = lineupIssues(matches.filter(m => m.sessionId === sid), mp.roster);
    assert.deepEqual(issues, [], `session ${sid} must have no lineup issues`);
  });
});

test('every sample player gets a match, 14 per team', () => {
  const part = participation(MP_DEMO.mp.roster, Object.values(MP_DEMO.mp.matches));
  assert.deepEqual(part.a, { used: 14, total: 14, unused: [] });
  assert.deepEqual(part.b, { used: 14, total: 14, unused: [] });
});

test('the sample covers all four match states', () => {
  const states = new Set(Object.values(MP_DEMO.mp.matches).map(matchState));
  ['LIVE', 'COMPLETED', 'UPCOMING', 'SUSPENDED']
    .forEach(s => assert.ok(states.has(s), `sample must include a ${s} match`));
});

// ---- The score-entry shortcut ----
// Shown to exactly who the scorer screen would let in: fielded players,
// assigned scorers, and admin/marshal members — never to a spectator, and
// never on a completed match.

test('a fielded player sees enter-score on their unfinished match only', () => {
  const host = hostStub();
  renderMatchCenter(host, TN, { user: { id: 'p3' } });
  // p3 plays m2 (completed) and m4 (upcoming) — only m4 gets the button.
  assert.equal((host.innerHTML.match(/data-mpv-go/g) || []).length, 1);
  assert.match(host.innerHTML, new RegExp(`#/score/${TN.id}/m4`));
});

test('an admin sees enter-score on every unfinished match', () => {
  const host = hostStub();
  renderMatchCenter(host, TN, { user: { id: 'boss', role: 'admin' } });
  // m3 live + m4 upcoming; m1/m2 are completed.
  assert.equal((host.innerHTML.match(/data-mpv-go/g) || []).length, 2);
});

test('an assigned scorer sees enter-score on their match only', () => {
  const host = hostStub();
  renderMatchCenter(host, TN, { user: { id: 'scorekeeper' } });
  assert.equal((host.innerHTML.match(/data-mpv-go/g) || []).length, 1);
  assert.match(host.innerHTML, new RegExp(`#/score/${TN.id}/m3`));
});

test('a spectator sees no enter-score buttons', () => {
  const host = hostStub();
  renderMatchCenter(host, TN, { user: { id: 'stranger' } });
  assert.equal((host.innerHTML.match(/data-mpv-go/g) || []).length, 0);
});

// ---- Plain match play (1v1 singles, no teams) ----
// The Match format reuses the whole engine but must never show team chrome:
// the board is a standings table plus the match cards, and every side is a
// player's name.

const SINGLES_TN = {
  id: 'sgl',
  format: 'match',
  mp: {
    roster: {
      p1: { name: 'Bat', userId: 'p1' },
      p2: { name: 'Dorj', userId: 'p2' },
      p3: { name: 'Saruul', userId: 'p3' },
      p4: { name: 'Tulga', userId: 'p4' }
    },
    matches: {
      // Bat closes out Dorj 3 & 2.
      m1: {
        id: 'm1', number: 1, format: 'SINGLES', teeTime: '09:00',
        players: { a: ['p1'], b: ['p2'] },
        holes: holes('a', 'a', HALVED, 'a', HALVED, HALVED, HALVED, HALVED,
          HALVED, HALVED, HALVED, HALVED, HALVED, HALVED, HALVED, HALVED)
      },
      // Saruul 1 UP on Tulga thru 3, live.
      m2: {
        id: 'm2', number: 2, format: 'SINGLES', teeTime: '09:10',
        players: { a: ['p3'], b: ['p4'] },
        holes: holes('a', HALVED, HALVED)
      }
    }
  }
};

test('a singles board shows standings, not a team scoreboard', () => {
  const host = hostStub();
  renderMatchCenter(host, SINGLES_TN);
  assert.match(host.innerHTML, /Standings/);
  ['Bat', 'Dorj', 'Saruul', 'Tulga'].forEach(n =>
    assert.match(host.innerHTML, new RegExp(n)));
  assert.ok(!/Session results/.test(host.innerHTML), 'no session breakdown');
  assert.ok(!/Team A|Team B/.test(host.innerHTML), 'no team fallback labels');
});

test('singles cards lead with the player, not a team short', () => {
  const host = hostStub();
  renderMatchCenter(host, SINGLES_TN);
  assert.match(host.innerHTML, /Bat 3 &amp; 2/);
  assert.match(host.innerHTML, /Saruul 1 UP/);
  assert.equal((host.innerHTML.match(/data-mpv="open"/g) || []).length, 2);
});

test('the sample renders the whole board', () => {
  const host = hostStub();
  renderMatchCenter(host, MP_DEMO);
  assert.deepEqual(teamTotals(Object.values(MP_DEMO.mp.matches)), { a: 3.5, b: 2.5 });
  assert.match(host.innerHTML, />3\.5</);
  assert.match(host.innerHTML, /ALTAI 2 UP/);   // the spec's own example card
  assert.match(host.innerHTML, /ALTAI 3 &amp; 2/);
  assert.equal((host.innerHTML.match(/data-mpv="open"/g) || []).length, 24);
});

// ---- the rulebook ----

const rules = await import('../src/mcup-rules.js');

test('the M Cup rulebook still composes its blocks in order, playoff included', () => {
  // The per-format blocks are exported one by one so a casual scramble,
  // fourball or foursome game can show just its own. The club's document must
  // not have moved as a result — same blocks, same numbers, same order.
  const html = rules.ryderRulesHTML();
  const at = (needle) => html.indexOf(needle);
  const marks = ['1. FOURBALL', '2. FOURSOMES', '3. SINGLES', '4. PLAYOFF',
    'Match play-ийн чухал ойлголтууд', 'Гол зарчим'].map(at);
  assert.ok(marks.every(i => i > 0), 'every section is present');
  assert.deepEqual(marks, [...marks].sort((x, y) => x - y), 'and in the document order');
  // Numbering belongs to the M Cup document, not to the blocks themselves.
  assert.ok(rules.fourballRulesHTML().includes('>FOURBALL'));
  assert.ok(rules.foursomesRulesHTML().includes('>FOURSOMES'));
  assert.ok(rules.singlesRulesHTML().includes('>SINGLES'));
  // The tie-break names its three holes, sudden death, and that it pays nothing.
  const po = rules.playoffRulesHTML();
  assert.ok(po.includes('>PLAYOFF'));
  assert.ok(po.includes('1, 8, 9'));
  assert.ok(po.includes('sudden death'));
  assert.ok(/тэнцсэн хэвээр/.test(po), 'the scoreboard is not moved by it');
  // A casual team game's blurb must not drag the cup's tie-break in.
  assert.ok(!rules.casualTeamRulesHTML('foursome').includes('PLAYOFF'));
});

test('a casual team game gets its own format blurb, and nothing else does', () => {
  for (const [fmt, needle] of [['scramble', 'SCRAMBLE'], ['fourball', 'FOURBALL'], ['foursome', 'FOURSOMES']]) {
    const html = rules.casualTeamRulesHTML(fmt);
    assert.ok(html.includes(needle), fmt);
    assert.ok(html.includes('Группын дотор 2 v 2'), `${fmt} is framed for one tee group`);
    // One format's blurb never carries another's.
    assert.ok(!html.includes('SINGLES'), fmt);
  }
  // Scramble is new text, so pin the two facts a player has to read off it.
  const sc = rules.scrambleRulesHTML();
  assert.ok(sc.includes('дундаж'), 'the team handicap is the average');
  assert.ok(sc.includes('WHS'), 'and it says the round does not post');
  assert.equal(rules.casualTeamRulesHTML('match'), '');
  assert.equal(rules.casualTeamRulesHTML(undefined), '');
});

// ---- The playoff ----

// Two matches, one each way: level at 1 – 1 with everything decided.
const TIED = {
  id: 'mcup',
  format: 'match',
  mp: {
    teams: {
      a: { name: 'Altai Eagles', short: 'ALTAI', color: '#3D5A99' },
      b: { name: 'Wellcom Diesels', short: 'WELLCOM', color: '#B45A1B' }
    },
    roster: {
      p1: { teamId: 'a', name: 'Margad' }, p2: { teamId: 'a', name: 'Bat-Amgalan' },
      q1: { teamId: 'b', name: 'Samadi' }, q2: { teamId: 'b', name: 'Solongobat' }
    },
    sessions: { s1: { id: 's1', day: 1, number: 1, format: 'SINGLES', startTime: '08:00' } },
    matches: {
      m1: { id: 'm1', sessionId: 's1', number: 1, players: { a: ['p1'], b: ['q1'] }, holes: holes(...Array(10).fill('a')) },
      m2: { id: 'm2', sessionId: 's1', number: 2, players: { a: ['p2'], b: ['q2'] }, holes: holes(...Array(10).fill('b')) }
    }
  }
};

// The same cup with the playoff drawn, and whatever holes are handed in.
const withPlayoff = (...results) => ({
  ...TIED,
  mp: {
    ...TIED.mp,
    sessions: {
      ...TIED.mp.sessions,
      sPo: { id: 'sPo', day: 1, number: 2, format: 'FOURSOMES', startTime: '', playoff: true, holeList: [1, 8, 9] }
    },
    matches: {
      ...TIED.mp.matches,
      po: {
        id: 'po', sessionId: 'sPo', number: 1, format: 'FOURSOMES',
        playoff: true, holeList: [1, 8, 9], totalHoles: 3,
        players: { a: ['p1', 'p2'], b: ['q1', 'q2'] },
        holes: holes(...results)
      }
    }
  }
});

test('a cup that finishes level says so on the scoreboard instead of showing two equal numbers', () => {
  const host = hostStub();
  renderMatchCenter(host, TIED);
  assert.match(host.innerHTML, /Level — a playoff decides it/);
  // Both totals still read 1, and neither is claimed as a win.
  assert.equal((host.innerHTML.match(/>1</g) || []).length >= 2, true);
  assert.ok(!host.innerHTML.includes('🏆'));
});

test('the playoff card names itself and never hides in the finished fold', () => {
  const host = hostStub();
  renderMatchCenter(host, withPlayoff('h', 'h', 'h', 'a'));
  const html = host.innerHTML;
  assert.match(html, /Playoff/);
  // The two ordinary matches fold away under their session; the playoff does not.
  assert.ok(html.includes('data-mpv-fold="s1"'), 'the singles session folds');
  assert.ok(!html.includes('data-mpv-fold="sPo"'), 'the playoff stays open');
  assert.match(html, /Sudden death/);
});

test('winning the playoff takes the cup without touching the score', () => {
  const host = hostStub();
  renderMatchCenter(host, withPlayoff('h', 'h', 'h', 'a'));
  const html = host.innerHTML;
  assert.match(html, /🏆 ALTAI — won the playoff/);
  // The session breakdown keeps the playoff out of its rows and states the
  // verdict instead; the overall is still 1 — 1.
  assert.match(html, /Session results/);
  assert.ok(!/Playoff[^<]*<\/span>\s*<span[^>]*>0/.test(html), 'no 0 — 0 row for it');
  assert.equal((html.match(/ALTAI <b>1<\/b>/) || []).length, 1, 'the score is untouched');
});

test('a playoff still being played is not a verdict', () => {
  const host = hostStub();
  renderMatchCenter(host, withPlayoff('h', 'h', 'h'));
  const html = host.innerHTML;
  assert.ok(!html.includes('🏆'), 'nobody has won yet');
  assert.match(html, /Level — a playoff decides it/);
  // All square through three and still live: the card says so, not HALVED.
  assert.ok(!/Playoff[\s\S]{0,400}HALVED/.test(html));
});

// ---- historyHTML: past cups are picked by kind ----

test('historyHTML lists a finished ryder cup and leaves a singles draw out', () => {
  const done = (id, format, extra = {}) => ({
    id, format, name: id, startDate: '2025-09-01',
    mp: {
      teams: { a: { name: 'Altai', short: 'ALTAI' }, b: { name: 'Wellcom', short: 'WELLCOM' } },
      matches: { m1: { id: 'm1', holes: holes('a', 'a', 'a', 'a', 'a', 'a', 'a', 'a', 'a', 'a') } },
      ...extra
    }
  });
  const ryder = done('cup-2025', 'ryder');
  // A singles draw: no teams, no sessions — tnKind reads it as 'match'.
  const singles = { id: 'draw-2025', format: 'match', name: 'draw', startDate: '2025-08-01',
    mp: { matches: { m1: { id: 'm1', format: 'SINGLES', holes: holes('a', 'a', 'a', 'a', 'a', 'a', 'a', 'a', 'a', 'a') } } } };
  const html = historyHTML([ryder, singles], 'current');
  assert.ok(html.includes('cup-2025'), 'the ryder cup is listed');
  assert.ok(!html.includes('draw-2025'), 'the singles draw is not');
  assert.equal(historyHTML([ryder], 'cup-2025'), '', 'the cup on screen is not its own history');
});

// A record with a place that holds what it should not: the page still
// renders, and the matches beside it read as they did.
test('the page renders past a match that holds what it should not', async () => {
  const { tnResultModel } = await import('../src/tournament-results.js');
  const long = {};
  for (let h = 1; h <= 3000; h++) long[h] = HALVED;
  const wrong = [
    { players: 'p1' },
    { players: { a: 'p1', b: 7 } },
    { players: { a: { x: 'p1' }, b: [null, 5, {}] } },
    { players: { a: ['constructor'], b: ['__proto__'] }, sessionId: 'constructor' },
    { sessionId: '__proto__' },
    { totalHoles: 1e9 },
    { totalHoles: 'many', holes: 'aaaa' },
    { playoff: true, totalHoles: 3, holeList: Array(500).fill(1), holes: long },
    { playoff: true, totalHoles: 1e9, holes: long }
  ];
  for (const over of wrong) {
    const tn = structuredClone(TN);
    Object.assign(tn.mp.matches.m1, over);
    const host = hostStub();
    renderMatchCenter(host, tn);
    assert.ok(host.innerHTML.includes('ALTAI'), JSON.stringify(over).slice(0, 60));
    assert.ok(host.innerHTML.includes('Samadi Batbold') || host.innerHTML.includes('Solongobat'));
    tnResultModel(tn);
  }
  assert.deepEqual(Object.keys(Object.prototype), []);
});
