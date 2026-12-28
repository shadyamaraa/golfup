// What the console's menu holds for whoever is signed in (owner's decision,
// 2026-12-08: one console, its menu by role and club). Worked out from the
// member alone, so it can be tested without a browser.
//
// A member's role is one word on their record, for every club alike (V1:
// 'admin', 'marshal', 'user'). A club's own staff are named per club in
// clubStaff/ (src/model/staff.ts); the only such role so far is the caddie
// master. So:
//   admin    every group: the console's own pages by what they are about,
//            the most used first, the least folded away; every club's caddies;
//   marshal  the console's home and the tournaments, on V1;
//   staff    a member with no console role of their own who is a club's
//            caddie master: the console's home and the caddie pages, for
//            their own clubs only (src/model/staff.ts: caddieClubs);
//   anybody else  no console at all.
// A marshal who is a caddie master has the caddie pages too. What the
// console does not have yet opens V1, marked so.
import type { Key } from '../i18n.ts';
import { hasStaff, type Staff } from './staff.ts';

export const V1_URL = 'https://ubgolf.club';

/** A page of the console's own, by the hash it stands at. */
export type Route = 'home' | 'members' | 'stats' | 'schedule' | 'courseMap' | 'news' | 'ranking' | 'foodMenu' | 'caddieBoard' | 'caddieRoster' | 'staff' | 'pins' | 'teeTimes' | 'bookings' | 'tournaments';
export const ROUTES: Record<Route, string> = {
  home: '#/', members: '#/members', stats: '#/stats', schedule: '#/schedule', courseMap: '#/course-map', news: '#/news', ranking: '#/ranking',
  foodMenu: '#/menu',
  caddieBoard: '#/caddie', caddieRoster: '#/caddie/roster', staff: '#/staff', pins: '#/pins',
  teeTimes: '#/tee-times', bookings: '#/bookings', tournaments: '#/tournaments',
};

export type MenuItem =
  | { kind: 'page'; key: Key; route: Route }
  | { kind: 'v1'; key: Key; href: string };
/** `fold`: the group is of less use than the rest, and the menu keeps it shut until it is asked for or a page of it is open. */
export type MenuGroup = { key: Key; items: MenuItem[]; fold?: boolean };
export type ConsoleRole = 'admin' | 'marshal' | 'staff';

/** The role the console goes by: the word on a member's record, else 'staff' for a club's staff; null: no console. */
export function consoleRole(member: { role?: unknown; staff?: Staff | null } | null | undefined): ConsoleRole | null {
  const role = member?.role;
  if (role === 'admin' || role === 'marshal') return role;
  return hasStaff(member?.staff) ? 'staff' : null;
}

const v1 = (key: Key, hash: string): MenuItem => ({ kind: 'v1', key, href: `${V1_URL}/${hash}` });

/** The menu's groups, in order, for a role; `caddie`: the member is a club's caddie master. */
export function consoleMenu(role: ConsoleRole, caddie = false): MenuGroup[] {
  const home: MenuGroup = { key: 'navHome', items: [{ kind: 'page', key: 'navHome', route: 'home' }] };
  const tournaments: MenuGroup = { key: 'groupTournaments', items: [v1('navTournaments', '#/tournaments')] };
  const caddies: MenuGroup = {
    key: 'groupCaddie',
    items: [
      { kind: 'page', key: 'navCaddieBoard', route: 'caddieBoard' },
      { kind: 'page', key: 'navCaddieRoster', route: 'caddieRoster' },
    ],
  };
  if (role === 'marshal') return caddie ? [home, caddies, tournaments] : [home, tournaments];
  if (role === 'staff') return caddie ? [home, caddies] : [home];
  // An admin's menu goes by what the work is about, the most used first
  // (owner, 2026-12-22: a tidier menu, sorted by priority; the food menu and
  // the kitchen's screen are not what an admin opens the console for):
  // bookings, people, caddies, the course, what members read; and last,
  // folded away until asked for, the rest.
  const page = (key: Key, route: Route): MenuItem => ({ kind: 'page', key, route });
  return [
    home,
    { key: 'groupBookings', items: [page('navTeeTimes', 'teeTimes'), page('navSchedule', 'schedule'), page('navBookings', 'bookings'), page('navTournaments', 'tournaments')] },
    { key: 'groupPeople', items: [page('navMembers', 'members'), page('navStaff', 'staff')] },
    caddies,
    { key: 'groupCourse', items: [page('navCourseMap', 'courseMap'), page('navPins', 'pins')] },
    { key: 'groupContent', items: [page('navNews', 'news'), page('navRanking', 'ranking')] },
    { key: 'groupMore', fold: true, items: [page('navStats', 'stats'), page('navMenu', 'foodMenu'), v1('navKitchen', '#/kitchen'), v1('navMtbogd', '#/admin')] },
  ];
}

const pathOf = (hash: string) => hash.replace(/^#/, '').replace(/\/+$/, '') || '/';

// A page with pages of its own under it: a tournament's stands under the tournaments' (src/model/tournaments.ts: placeOf).
const UNDER: readonly Route[] = ['tournaments'];

/** The console's page a hash names, where the role has it; any other hash is the home page. */
export function routeOf(hash: string, role: ConsoleRole, caddie = false): Route {
  const want = pathOf(hash);
  const page = consoleMenu(role, caddie).flatMap(g => g.items).find((i) => {
    if (i.kind !== 'page') return false;
    const path = pathOf(ROUTES[i.route]);
    return path === want || (UNDER.includes(i.route) && want.startsWith(`${path}/`));
  });
  return page?.kind === 'page' ? page.route : 'home';
}
