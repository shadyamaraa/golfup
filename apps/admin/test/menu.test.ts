import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROUTES, consoleMenu, consoleRole, routeOf } from '../src/model/menu.ts';

test('who has the console: an admin and a marshal; anybody else, and a record that says nothing, has none', () => {
  assert.equal(consoleRole({ role: 'admin' }), 'admin');
  assert.equal(consoleRole({ role: 'marshal' }), 'marshal');
  for (const role of ['user', '', 'Admin', ' admin', undefined, null, 1, { toString: () => 'admin' }]) assert.equal(consoleRole({ role }), null, String(role));
  assert.equal(consoleRole(null), null);
});

test('a club\'s caddie master with no console role of their own comes in as club staff', () => {
  assert.equal(consoleRole({ role: 'user', staff: { caddieMaster: ['sky'] } }), 'staff');
  assert.equal(consoleRole({ role: 'user', staff: { caddieMaster: [] } }), null, 'no club, no console');
  assert.equal(consoleRole({ role: 'user', staff: null }), null);
  assert.equal(consoleRole({ role: 'user' }), null);
  // An admin or a marshal stays what their record says.
  assert.equal(consoleRole({ role: 'admin', staff: { caddieMaster: ['sky'] } }), 'admin');
  assert.equal(consoleRole({ role: 'marshal', staff: { caddieMaster: ['sky'] } }), 'marshal');
  // Something odd in place of the clubs is no club.
  assert.equal(consoleRole({ role: 'user', staff: { caddieMaster: 'sky' } as never }), null);
});

test('an admin’s menu: home, bookings, people, the caddies, the course, content; the rest folded away last; what the console has not yet opens V1', () => {
  const menu = consoleMenu('admin');
  assert.deepEqual(menu.map(g => g.key), ['navHome', 'groupBookings', 'groupPeople', 'groupCaddie', 'groupCourse', 'groupContent', 'groupMore']);
  const pages = menu.flatMap(g => g.items).filter(i => i.kind === 'page').map(i => i.key);
  assert.deepEqual(pages, ['navHome', 'navTeeTimes', 'navSchedule', 'navBookings', 'navTournaments', 'navMembers', 'navStaff', 'navCaddieBoard', 'navCaddieRoster', 'navCourseMap', 'navPins', 'navNews', 'navRanking', 'navStats', 'navMenu']);
  assert.deepEqual(menu.flatMap(g => g.items).filter(i => i.kind === 'v1').map(i => i.key),
    ['navKitchen', 'navMtbogd'], 'what is V1’s still');
  assert.deepEqual(menu.filter(g => g.fold).map(g => g.key), ['groupMore'], 'one group is folded away: the last');
  assert.deepEqual(menu[menu.length - 1].items.map(i => i.key), ['navStats', 'navMenu', 'navKitchen', 'navMtbogd'], 'the food menu and the kitchen’s screen are in it');
  for (const item of menu.flatMap(g => g.items)) {
    if (item.kind === 'v1') assert.match(item.href, /^https:\/\/ubgolf\.club\/#\//);
  }
});

test('a marshal’s menu: home and the tournaments, nothing of UBGolf admin', () => {
  const menu = consoleMenu('marshal');
  assert.deepEqual(menu.map(g => g.key), ['navHome', 'groupTournaments']);
  assert.ok(!menu.flatMap(g => g.items).some(i => i.key === 'navMembers' || i.key === 'navStats' || i.key === 'navSchedule' || i.key === 'navCourseMap' || i.key === 'navNews' || i.key === 'navRanking' || i.key === 'navMenu' || i.key === 'navTeeTimes' || i.key === 'navBookings'));
  assert.ok(!menu.some(g => g.key === 'groupCaddie'), 'nor the caddies');
});

test('a caddie master\'s menu: home and the caddies; a marshal who is one has the tournaments too', () => {
  const staff = consoleMenu('staff', true);
  assert.deepEqual(staff.map(g => g.key), ['navHome', 'groupCaddie']);
  assert.deepEqual(staff.flatMap(g => g.items).map(i => i.key), ['navHome', 'navCaddieBoard', 'navCaddieRoster']);
  assert.ok(!staff.flatMap(g => g.items).some(i => i.kind === 'v1'), 'nothing of V1');
  assert.deepEqual(consoleMenu('staff').map(g => g.key), ['navHome'], 'club staff of no caddie role: home alone');
  assert.deepEqual(consoleMenu('marshal', true).map(g => g.key), ['navHome', 'groupCaddie', 'groupTournaments']);
  assert.deepEqual(consoleMenu('admin', true), consoleMenu('admin'), 'an admin\'s menu is the same either way');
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
  assert.equal(routeOf('#/news', 'admin'), 'news');
  assert.equal(routeOf('#/news/', 'admin'), 'news');
  // The news shows on every member's home page: a marshal or a club's staff who is sent its address is shown home.
  assert.equal(routeOf('#/news', 'marshal'), 'home');
  assert.equal(routeOf('#/news', 'marshal', true), 'home');
  assert.equal(routeOf('#/news', 'staff', true), 'home');
  assert.equal(routeOf('#/ranking', 'admin'), 'ranking');
  assert.equal(routeOf('#/ranking/', 'admin'), 'ranking');
  // The ranking is the one every member sees: a marshal or a club's staff who is sent its address is shown home.
  assert.equal(routeOf('#/ranking', 'marshal'), 'home');
  assert.equal(routeOf('#/ranking', 'marshal', true), 'home');
  assert.equal(routeOf('#/ranking', 'staff', true), 'home');
  assert.equal(routeOf('#/tee-times', 'admin'), 'teeTimes');
  assert.equal(routeOf('#/tee-times', 'marshal'), 'home', 'a marshal has no tee times');
  assert.equal(routeOf('#/bookings', 'admin'), 'bookings');
  assert.equal(routeOf('#/bookings', 'marshal'), 'home', 'nor the bookings report');
  assert.equal(routeOf('#/tee-times', 'staff', true), 'home', 'nor has a caddie master');
  // The tournaments have pages of their own under them; no other page does.
  assert.equal(routeOf('#/tournaments', 'admin'), 'tournaments');
  assert.equal(routeOf('#/tournaments/new', 'admin'), 'tournaments');
  assert.equal(routeOf('#/tournaments/tn_1_ab/players', 'admin'), 'tournaments');
  assert.equal(routeOf('#/tournamentsx', 'admin'), 'home');
  assert.equal(routeOf('#/members/m1', 'admin'), 'home');
  // A marshal keeps V1's tournaments, and is shown home at the console's address.
  assert.equal(routeOf('#/tournaments', 'marshal'), 'home');
  assert.equal(routeOf('#/tournaments/tn_1_ab', 'marshal'), 'home');
  assert.ok(consoleMenu('marshal').flatMap(g => g.items).some(i => i.kind === 'v1' && i.key === 'navTournaments'));
  assert.equal(routeOf('#/menu', 'admin'), 'foodMenu');
  assert.equal(routeOf('#/menu/', 'admin'), 'foodMenu');
  // The menu is what members order from: a marshal or a club's staff who is sent its address is shown home.
  assert.equal(routeOf('#/menu', 'marshal'), 'home');
  assert.equal(routeOf('#/menu', 'marshal', true), 'home');
  assert.equal(routeOf('#/menu', 'staff', true), 'home');
  assert.equal(routeOf('#/staff', 'admin'), 'staff');
  assert.equal(routeOf('#/staff', 'marshal'), 'home');
  assert.equal(routeOf('#/staff', 'staff', true), 'home', 'a caddie master does not name club staff');
  assert.equal(routeOf('#/caddie', 'staff', true), 'caddieBoard');
  assert.equal(routeOf('#/caddie/roster', 'staff', true), 'caddieRoster');
  assert.equal(routeOf('#/caddie', 'staff'), 'home');
  assert.equal(routeOf('#/caddie', 'marshal', true), 'caddieBoard');
  assert.equal(routeOf('#/members', 'staff', true), 'home');
  assert.equal(routeOf('#/stats', 'staff', true), 'home');
});
