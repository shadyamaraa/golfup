import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROUTES, consoleMenu, consoleRole, routeOf } from '../src/model/menu.ts';

test('who has the console: an admin and a marshal; anybody else, and a record that says nothing, has none', () => {
  assert.equal(consoleRole({ role: 'admin' }), 'admin');
  assert.equal(consoleRole({ role: 'marshal' }), 'marshal');
  for (const role of ['user', '', 'Admin', ' admin', undefined, null, 1, { toString: () => 'admin' }]) assert.equal(consoleRole({ role }), null, String(role));
  assert.equal(consoleRole(null), null);
});

test('an admin’s menu: home, the clubhouse, the caddies, the tournaments and UBGolf admin; what the console has not yet opens V1', () => {
  const menu = consoleMenu('admin');
  assert.deepEqual(menu.map(g => g.key), ['navHome', 'groupClubhouse', 'groupCaddie', 'groupTournaments', 'groupAdmin']);
  const pages = menu.flatMap(g => g.items).filter(i => i.kind === 'page').map(i => i.key);
  assert.deepEqual(pages, ['navHome', 'navCaddieBoard', 'navCaddieRoster', 'navMembers', 'navStats', 'navSchedule', 'navCourseMap']);
  assert.deepEqual(menu.flatMap(g => g.items).filter(i => i.kind === 'v1').map(i => i.key),
    ['navMenu', 'navKitchen', 'navTournaments', 'navNews', 'navRanking', 'navMtbogd'], 'what is V1’s still');
  for (const item of menu.flatMap(g => g.items)) {
    if (item.kind === 'v1') assert.match(item.href, /^https:\/\/ubgolf\.club\/#\//);
  }
});

test('a marshal’s menu: home and the tournaments, nothing of UBGolf admin', () => {
  const menu = consoleMenu('marshal');
  assert.deepEqual(menu.map(g => g.key), ['navHome', 'groupTournaments']);
  assert.ok(!menu.flatMap(g => g.items).some(i => i.key === 'navMembers' || i.key === 'navStats' || i.key === 'navSchedule' || i.key === 'navCourseMap'));
  assert.ok(!menu.some(g => g.key === 'groupCaddie'), 'nor the caddies');
});

test('the page an address names, where the role has it; anything else is home', () => {
  assert.equal(routeOf('#/members', 'admin'), 'members');
  assert.equal(routeOf('#/members/', 'admin'), 'members');
  assert.equal(routeOf(ROUTES.home, 'admin'), 'home');
  assert.equal(routeOf('', 'admin'), 'home');
  assert.equal(routeOf('#/nowhere', 'admin'), 'home');
  // A marshal who is sent the members' address is shown home.
  assert.equal(routeOf('#/members', 'marshal'), 'home');
  assert.equal(routeOf('#/caddie', 'admin'), 'caddieBoard');
  assert.equal(routeOf('#/caddie/roster', 'admin'), 'caddieRoster');
  assert.equal(routeOf('#/caddie', 'marshal'), 'home');
  assert.equal(routeOf('#/stats', 'admin'), 'stats');
  assert.equal(routeOf('#/stats', 'marshal'), 'home');
  assert.equal(routeOf('#/schedule', 'admin'), 'schedule');
  assert.equal(routeOf('#/schedule', 'marshal'), 'home');
  assert.equal(routeOf('#/course-map', 'admin'), 'courseMap');
  assert.equal(routeOf('#/course-map/', 'admin'), 'courseMap');
  // The switches change the map for everybody: a marshal who is sent their address is shown home.
  assert.equal(routeOf('#/course-map', 'marshal'), 'home');
});
