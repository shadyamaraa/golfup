// scripts/test-course-map.mjs
// The course map on the scorer (src/course-map.js): who is shown the 2D/3D
// buttons, which courses have a map, and the address a hole opens at — the
// hole on the ground, not the scorer's count of it.
// Run with: npm run test:mp

globalThis.localStorage = {
  _v: { golfup_lang: 'en' },
  getItem(k) { return this._v[k] ?? null; },
  setItem(k, v) { this._v[k] = String(v); },
  removeItem(k) { delete this._v[k]; }
};

const {
  COURSE_MAP_STAGE, courseMapVisibleTo, courseMapUrl, courseMapButtonsHTML,
  COURSE_MAP_DEFAULTS, courseMapSettings, courseMapSwitchRecord, courseMapAdminHTML,
  hostedMapUrl, mapScoreHTML, refreshCourseMap,
} = await import('../src/course-map.js');

import test from 'node:test';
import assert from 'node:assert/strict';

const ADMIN = { id: 'a', role: 'admin' };
const MEMBER = { id: 'm', role: 'member' };
const SKY = { id: 'g1', location: 'Sky Resort Golf Club' };
const MAP = 'https://course.ubgolf.club/';

test('the stage is one of the three the switch knows', () => {
  assert.ok(['admin', 'all', 'off'].includes(COURSE_MAP_STAGE));
});

test('as shipped: every member who is scoring is shown the buttons, not the admins alone', () => {
  assert.equal(COURSE_MAP_STAGE, 'all');
  assert.match(courseMapButtonsHTML(SKY, MEMBER), /data-gs="map" data-view="2d"[\s\S]*data-gs="map" data-view="3d"/);
  assert.match(courseMapButtonsHTML(SKY, ADMIN), /data-view="3d"/);
  assert.equal(courseMapButtonsHTML(SKY, null), '', 'no one signed in');
  assert.equal(courseMapButtonsHTML({ location: 'Somewhere Else GC' }, MEMBER), '', 'a course without a map');
});

test('courseMapVisibleTo: off → no one, admin → admins, all → anyone signed in', () => {
  assert.equal(courseMapVisibleTo('off', ADMIN), false);
  assert.equal(courseMapVisibleTo('admin', ADMIN), true);
  assert.equal(courseMapVisibleTo('admin', MEMBER), false);
  assert.equal(courseMapVisibleTo('all', MEMBER), true);
  assert.equal(courseMapVisibleTo('all', null), false);
  assert.equal(courseMapVisibleTo('nonsense', ADMIN), false, 'an unknown stage shows nothing');
});

test('courseMapUrl: the hole and the view, on the course\'s own map', () => {
  assert.equal(courseMapUrl(SKY, 7, '2d'), `${MAP}?hole=7&view=2d`);
  assert.equal(courseMapUrl(SKY, 7, '3d'), `${MAP}?hole=7&view=3d`);
  assert.equal(courseMapUrl(SKY, '12', '3d'), `${MAP}?hole=12&view=3d`, 'a hole read off a data- attribute');
  assert.equal(courseMapUrl({ location: 'sky' }, 1, '2d'), `${MAP}?hole=1&view=2d`, 'the course by its key');
});

test('courseMapUrl: a back nine opens the hole on the ground', () => {
  const back = { ...SKY, holes: 'back9' };
  assert.equal(courseMapUrl(back, 1, '2d'), `${MAP}?hole=10&view=2d`);
  assert.equal(courseMapUrl(back, 9, '3d'), `${MAP}?hole=18&view=3d`);
  assert.equal(courseMapUrl(back, 10, '2d'), null, 'there is no 19th');
});

test('courseMapUrl: a course other than Mt. Bogd is named to the same map by its key', async () => {
  const FOREST = { id: 'g2', location: 'Forest City Legacy Golf Course', course: { tee: 'blue' } };
  assert.equal(courseMapUrl(FOREST, 7, '2d'), `${MAP}?course=forestlegacy&hole=7&view=2d&tee=blue`, 'with the tee the game was set up on');
  assert.equal(courseMapUrl({ ...FOREST, holes: 'back9', course: {} }, 1, '2d'), `${MAP}?course=forestlegacy&hole=10&view=2d`);
  assert.equal(courseMapUrl(FOREST, 7, '3d'), null, 'its ground is not measured: 2D only');
  assert.match(courseMapButtonsHTML(FOREST, MEMBER), /data-view="2d"/);
  assert.doesNotMatch(courseMapButtonsHTML(FOREST, MEMBER), /3d/i, 'no 3D button');
  const CLASSIC = { id: 'g3', location: 'Forest City Classic Golf Course', course: { tee: 'red' } };
  assert.equal(courseMapUrl(CLASSIC, 6, '2d'), `${MAP}?course=forestclassic&hole=6&view=2d&tee=red`, 'the resort\'s other course by its own key');
  assert.equal(courseMapUrl(CLASSIC, 6, '3d'), null);
  assert.match(courseMapButtonsHTML(CLASSIC, MEMBER), /data-view="2d"/);
  assert.equal(courseMapButtonsHTML({ location: 'Horizon Hills Golf & Country Club' }, MEMBER), '', 'a course with no map has no button');
  const core = await import('../packages/core/src/course-map.js');
  assert.equal(core.withMapTee(core.courseMapUrl(FOREST, 7, '2d'), core.courseMapTee(FOREST)), `${MAP}?course=forestlegacy&hole=7&view=2d&tee=blue`, 'the V2 app\'s way to the same address');
  assert.equal(core.tnCourseMapUrl({ course: 'forestlegacy' }, 18, '2d'), `${MAP}?course=forestlegacy&hole=18&view=2d`);
  assert.equal(core.tnCourseMapUrl({ venue: 'Forest City Legacy Golf Course' }, 1, '2d'), `${MAP}?course=forestlegacy&hole=1&view=2d`);
  assert.equal(core.tnCourseMapUrl({ course: 'forestlegacy' }, 18, '3d'), null);
  assert.equal(core.courseMapHas3d(FOREST), false);
  assert.equal(core.courseMapHas3d({ location: 'Sky Resort Golf Club' }), true);
  assert.equal(core.courseMapHas3d({ location: 'Somewhere Else GC' }), false);
});

test('courseMapUrl: every tee of a mapped course has a colour the map knows', async () => {
  const { COURSE_DATA } = await import('../packages/core/src/courses.js');
  const { courseMapBase, courseMapTee } = await import('../packages/core/src/course-map.js');
  for (const [name, c] of Object.entries(COURSE_DATA)) {
    if (!courseMapBase({ location: name })) continue;
    for (const tee of Object.keys(c.tees)) assert.ok(courseMapTee({ course: { tee } }), `${name}: ${tee}`);
  }
});

test('courseMapUrl: nothing to open → null, never a half-built address', () => {
  assert.equal(courseMapUrl({ location: 'Somewhere Else GC' }, 3, '2d'), null, 'a course without a map');
  assert.equal(courseMapUrl({}, 3, '2d'), null);
  assert.equal(courseMapUrl(null, 3, '2d'), null);
  for (const hole of [0, 19, -1, 2.5, 'x', null, undefined]) assert.equal(courseMapUrl(SKY, hole, '2d'), null, String(hole));
  assert.equal(courseMapUrl(SKY, 3, '2d', 'not a url'), null);
});

test('courseMapUrl: the view is 2d or 3d and nothing else reaches the address', () => {
  assert.equal(courseMapUrl(SKY, 3, 'x&evil=1'), `${MAP}?hole=3&view=2d`);
  assert.equal(courseMapUrl(SKY, 3, undefined), `${MAP}?hole=3&view=2d`);
});

test('courseMapButtonsHTML: two buttons for a course with a map, to those the stage lets in', () => {
  const html = courseMapButtonsHTML(SKY, ADMIN, 'admin');
  assert.match(html, /data-gs="map" data-view="2d"/);
  assert.match(html, /data-gs="map" data-view="3d"/);
  assert.match(html, /role="group" aria-label="Hole map"/);
  assert.equal(courseMapButtonsHTML(SKY, MEMBER, 'admin'), '');
  assert.match(courseMapButtonsHTML(SKY, MEMBER, 'all'), /data-view="3d"/);
  assert.equal(courseMapButtonsHTML(SKY, ADMIN, 'off'), '');
  assert.equal(courseMapButtonsHTML({ location: 'Somewhere Else GC' }, ADMIN, 'all'), '', 'no map, no buttons');
  assert.equal(courseMapButtonsHTML(SKY, null, 'all'), '');
});

test('a developer\'s own map is used on localhost only', () => {
  localStorage.setItem('courseMapUrl', 'http://localhost:8000/');
  try {
    globalThis.location = { hostname: 'ubgolf.club' };
    assert.equal(courseMapUrl(SKY, 4, '2d'), `${MAP}?hole=4&view=2d`, 'a published build ignores the override');
    globalThis.location = { hostname: 'localhost' };
    assert.equal(courseMapUrl(SKY, 4, '2d'), 'http://localhost:8000/?hole=4&view=2d');
    assert.equal(courseMapUrl({ location: 'forestlegacy' }, 4, '2d'), 'http://localhost:8000/?course=forestlegacy&hole=4&view=2d', 'the course is kept on it');
    assert.equal(courseMapUrl({ location: 'Somewhere Else GC' }, 4, '2d'), null, 'the override gives no map to a course without one');
    localStorage.removeItem('courseMapUrl');
    assert.equal(courseMapUrl(SKY, 4, '2d'), `${MAP}?hole=4&view=2d`, 'localhost with nothing set: the published map');
  } finally {
    localStorage.removeItem('courseMapUrl');
    delete globalThis.location;
  }
});

test('the shared half (packages/core): the same addresses, with no page around it', async () => {
  // What the V2 app asks: which courses have a map, and where a hole opens.
  const core = await import('../packages/core/src/course-map.js');
  assert.equal(core.COURSE_MAP_STAGE, COURSE_MAP_STAGE);
  assert.equal(core.courseMapVisibleTo, courseMapVisibleTo);
  assert.equal(core.courseMapBase(SKY), MAP);
  assert.equal(core.courseMapBase({ location: 'sky' }), MAP, 'the course by its key');
  assert.equal(core.courseMapBase({ location: 'Somewhere Else GC' }), null);
  assert.equal(core.courseMapBase(null), null);
  for (const game of [SKY, { ...SKY, holes: 'back9' }, { location: 'sky' }, { location: 'Somewhere Else GC' }, null]) {
    for (const hole of [0, 1, 7, 9, 10, 18, 19, '12', 2.5, null]) {
      for (const view of ['2d', '3d', 'x', undefined]) {
        assert.equal(core.courseMapUrl(game, hole, view), courseMapUrl(game, hole, view), `${game?.location} ${game?.holes} ${hole} ${view}`);
      }
    }
  }
  assert.equal(core.courseMapUrl(SKY, 7, '3d'), `${MAP}?hole=7&view=3d`);
  assert.equal(core.courseMapUrl({ ...SKY, holes: 'back9' }, 1, '2d'), `${MAP}?hole=10&view=2d`);
});

// ---- The admin's switches (settings/courseMap) ----

test('switches: the defaults are how the map behaved before there were any', () => {
  assert.deepEqual({ ...COURSE_MAP_DEFAULTS }, { ballView: true, plays: true, greenSlope: true, zoomLock: false });
  assert.deepEqual(courseMapSettings(null), { ballView: true, plays: true, greenSlope: true, zoomLock: false });
  assert.deepEqual(courseMapSettings(undefined), courseMapSettings({}));
});

test('switches: only the known keys, only true or false', () => {
  assert.deepEqual(courseMapSettings({ ballView: false, plays: false, greenSlope: false, zoomLock: true, updatedAt: 5, junk: 1 }),
    { ballView: false, plays: false, greenSlope: false, zoomLock: true });
  assert.deepEqual(courseMapSettings({ ballView: 'false', plays: 0, greenSlope: null, zoomLock: 'yes' }), { ballView: true, plays: true, greenSlope: true, zoomLock: false },
    'anything that is not a boolean is the default');
  assert.deepEqual(courseMapSettings({ plays: false }), { ballView: true, plays: false, greenSlope: true, zoomLock: false }, 'a missing key is its default');
  assert.deepEqual(courseMapSettings({ ballView: false, plays: false, zoomLock: true }), { ballView: false, plays: false, greenSlope: true, zoomLock: true },
    'a node saved before the green switch existed: the slope stays on');
  assert.deepEqual(courseMapSettings('nonsense'), { ballView: true, plays: true, greenSlope: true, zoomLock: false });
});

test('switches: a flip changes one switch of what the server holds — the shape the database rule asks for', () => {
  assert.deepEqual(courseMapSwitchRecord(null, 'ballView', false, 'admin1', 1700000000000),
    { ballView: false, plays: true, greenSlope: true, zoomLock: false, updatedAt: 1700000000000, updatedBy: 'admin1' }, 'a new node: the others at their defaults');
  const held = { ballView: false, plays: false, greenSlope: false, zoomLock: false, updatedAt: 5, updatedBy: 'other' };
  assert.deepEqual(courseMapSwitchRecord(held, 'zoomLock', true, 'admin1', 9),
    { ballView: false, plays: false, greenSlope: false, zoomLock: true, updatedAt: 9, updatedBy: 'admin1' }, 'what another admin saved meanwhile is kept');
  assert.deepEqual(courseMapSwitchRecord(held, 'nonsense', true, 'a', 9), { ballView: false, plays: false, greenSlope: false, zoomLock: false, updatedAt: 9, updatedBy: 'a' }, 'an unknown key changes nothing');
  assert.equal(courseMapSwitchRecord(null, 'greenSlope', false, 'a', 9).greenSlope, false);
  assert.equal(courseMapSwitchRecord(held, 'plays', 'yes', 'a', 9).plays, false, 'only true switches a thing on');
  assert.equal(courseMapSwitchRecord(null, 'plays', true, 'x'.repeat(200), 1).updatedBy.length, 64);
  assert.equal(courseMapSwitchRecord(null, 'plays', true, null, 1).updatedBy, '');
});

test('admin tab: a row per switch, checked as saved, and whether that state is allowed in a round', () => {
  const html = courseMapAdminHTML(null);
  assert.equal((html.match(/data-cm-switch=/g) || []).length, 4);
  assert.match(html, /data-cm-switch="ballView" checked/);
  assert.match(html, /data-cm-switch="plays" checked/);
  assert.match(html, /data-cm-switch="greenSlope" checked/);
  assert.match(html, /data-cm-switch="zoomLock"  ?>/, 'the lock is off by default');
  assert.equal((html.match(/data-cm-state="warn"/g) || []).length, 4, 'as shipped none of them is within the Rules');
  const safe = courseMapAdminHTML({ ballView: false, plays: false, zoomLock: true, updatedAt: 1700000000000 });
  assert.equal((safe.match(/data-cm-state="ok"/g) || []).length, 4, 'the slope picture is on, and within the Rules under the lock');
  assert.doesNotMatch(safe, /data-cm-switch="ballView" checked/);
  assert.match(safe, /data-cm-switch="zoomLock" checked/);
  assert.match(safe, /Last changed:/);
  assert.doesNotMatch(html, /Last changed:/, 'nothing saved yet');
});

test('admin tab: the green slope is within the Rules when it is off, or shown under the zoom lock', () => {
  const state = (s) => courseMapAdminHTML(s).match(/data-cm-switch="greenSlope"[\s\S]*?data-cm-state="(\w+)"/)[1];
  assert.equal(state({ greenSlope: true, zoomLock: false }), 'warn', 'on, and it can be enlarged past 1:480');
  assert.equal(state({ greenSlope: true, zoomLock: true }), 'ok');
  assert.equal(state({ greenSlope: false, zoomLock: false }), 'ok');
  assert.doesNotMatch(courseMapAdminHTML({ greenSlope: false }), /data-cm-switch="greenSlope" checked/);
});

test('admin tab: a failed read says so and locks the switches — a flip would write the defaults over what was not read', () => {
  const html = courseMapAdminHTML(null, { failed: true });
  assert.match(html, /Could not read the settings/);
  assert.equal((html.match(/ disabled>/g) || []).length, 4, 'all of them locked');
  assert.match(html, /data-cm-retry[^>]*>Read again</);
  const fine = courseMapAdminHTML(null);
  assert.doesNotMatch(fine, / disabled>/, 'read fine: editable');
  assert.doesNotMatch(fine, /data-cm-retry/);
  assert.equal((courseMapAdminHTML(null, { busy: true }).match(/ disabled>/g) || []).length, 4, 'a save in flight locks them too');
});

// ---- Scoring on the map (the owner's word of 2026-12-23) ----

test('the map measures from the game\'s tee, and is asked to listen only where it is scored on', () => {
  const blue = { ...SKY, course: { tee: 'blue' } };
  assert.equal(new URL(courseMapUrl(blue, 7, '2d')).searchParams.get('tee'), 'blue');
  assert.equal(new URL(courseMapUrl(SKY, 7, '2d')).searchParams.get('tee'), null, 'no tee named: the map\'s own choice');
  assert.equal(new URL(courseMapUrl(blue, 7, '2d')).searchParams.get('host'), null);
  const forest = new URL(hostedMapUrl(courseMapUrl({ location: 'Forest City Legacy Golf Course' }, 5, '2d')));
  assert.equal(forest.searchParams.get('host'), '1');
  assert.equal(forest.searchParams.get('course'), 'forestlegacy', 'the course and the hole stay');
  assert.equal(forest.searchParams.get('hole'), '5');
});

const ROW = [
  { key: 'a', name: 'Amaraa', strokes: 4, atMost: false, shots: 3 },
  { key: 'b', name: '<b>"Bold"</b>', strokes: null, atMost: false, shots: 0 },
];

test('the row over the map: a chip each, the stepper for the one picked, and the shots switch', () => {
  const html = mapScoreHTML(ROW, 'a', { canMark: true });
  assert.equal((html.match(/data-cm="who"/g) || []).length, 2);
  assert.match(html, /data-key="a" aria-pressed="true"/);
  assert.match(html, /data-key="b" aria-pressed="false"/);
  assert.match(html, /data-cm="mark" aria-pressed="false">📍 Shots 3</);
  assert.doesNotMatch(html, /disabled/);
  assert.doesNotMatch(html, /<b>"Bold"/, 'a name is text, never markup');
  assert.match(mapScoreHTML(ROW, 'b', { canMark: true }), /data-cm="minus"[^>]*disabled/, 'nothing to take off an empty hole');
  assert.match(mapScoreHTML([{ ...ROW[0], atMost: true }], 'a'), /data-cm="plus"[^>]*disabled/);
  assert.match(mapScoreHTML(ROW, 'gone'), /data-key="a" aria-pressed="true"/, 'someone who left the flight: the first one');
  assert.match(mapScoreHTML(ROW, 'a', { canMark: true, marking: true }), /data-cm="mark" aria-pressed="true"/);
});

test('one entry alone — a member who enters their own score only — is a name, with no one to pick', () => {
  const html = mapScoreHTML(ROW.slice(1), 'b', { canMark: true });
  assert.doesNotMatch(html, /data-cm="who"/);
  assert.match(html, /class="cm-one">&lt;b&gt;&quot;Bold&quot;&lt;\/b&gt;<\/span>/);
  assert.match(html, /data-cm="plus"/);
  assert.match(html, /data-cm="mark"/);
});

test('no shots switch before the map can listen, nor for a team\'s one ball; no row for no one', () => {
  assert.doesNotMatch(mapScoreHTML(ROW, 'a'), /data-cm="mark"/);
  assert.doesNotMatch(mapScoreHTML([{ key: 'a+b', name: 'A + B', strokes: 4, atMost: false, shots: null }], 'a+b', { canMark: true }), /data-cm="mark"/);
  assert.equal(mapScoreHTML([], 'a'), '');
  assert.doesNotThrow(refreshCourseMap, 'no map open');
});

test('own score only: offered to a player of the flight where the course has a map, and wherever it is on', async () => {
  const { ownScoreHTML } = await import('../src/game-score.js');
  const two = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }];
  const sky = { id: 'g', location: 'Sky Resort Golf Club', groups: [two] };
  const a = { id: 'a', role: 'user' };
  assert.match(ownScoreHTML(sky, two, a), /data-own="1" aria-pressed="false"[\s\S]*data-own="0" aria-pressed="true"/);
  const on = { ...sky, ownScore: { a: 1 } };
  assert.match(ownScoreHTML(on, two, a), /data-own="1" aria-pressed="true"[\s\S]*gs-own-note/);
  assert.equal(ownScoreHTML(sky, two, { id: 'z', role: 'admin' }), '', 'not in the flight');
  assert.equal(ownScoreHTML(sky, two.slice(0, 1), a), '', 'alone: nobody to leave out');
  assert.equal(ownScoreHTML({ ...on, format: 'scramble' }, two, a), '', 'one ball a team');
  assert.equal(ownScoreHTML({ ...sky, location: 'Somewhere Else GC' }, two, a), '', 'no map');
  assert.match(ownScoreHTML({ ...on, location: 'Somewhere Else GC' }, two, a), /data-own="0"/, 'on already: it can be taken off');
});
