// What the console's menu holds for whoever is signed in (owner's decision,
// 2026-12-08: one console, its menu by role and club). Worked out from the
// member alone, so it can be tested without a browser.
//
// A member's role is one word on their record, for every club alike (V1:
// 'admin', 'marshal', 'user'). A club's own staff are named per club in
// clubStaff/ (src/model/staff.ts); the only such role so far is the caddie
// master. So:
//   admin    every group: the console's own pages, and V1's admin page for
//            what the console does not have yet; every club's caddies;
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
export type Route = 'home' | 'members' | 'stats' | 'schedule' | 'courseMap' | 'news' | 'ranking' | 'foodMenu' | 'caddieBoard' | 'caddieRoster' | 'staff' | 'pins' | 'teeTimes' | 'bookings';
export const ROUTES: Record<Route, string> = {
  home: '#/', members: '#/members', stats: '#/stats', schedule: '#/schedule', courseMap: '#/course-map', news: '#/news', ranking: '#/ranking',
  foodMenu: '#/menu',
  caddieBoard: '#/caddie', caddieRoster: '#/caddie/roster', staff: '#/staff', pins: '#/pins',
  teeTimes: '#/tee-times', bookings: '#/bookings',
};

export type MenuItem =
  | { kind: 'page'; key: Key; route: Route }
  | { kind: 'v1'; key: Key; href: string };
export type MenuGroup = { key: Key; items: MenuItem[] };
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
  return [
    home,
    {
      key: 'groupClubhouse',
      items: [{ kind: 'page', key: 'navTeeTimes', route: 'teeTimes' }, { kind: 'page', key: 'navBookings', route: 'bookings' }, { kind: 'page', key: 'navMenu', route: 'foodMenu' }, v1('navKitchen', '#/kitchen')],
    },
    caddies,
    tournaments,
    {
      key: 'groupAdmin',
      items: [
        { kind: 'page', key: 'navMembers', route: 'members' },
        { kind: 'page', key: 'navStaff', route: 'staff' },
        { kind: 'page', key: 'navStats', route: 'stats' },
        { kind: 'page', key: 'navSchedule', route: 'schedule' },
        { kind: 'page', key: 'navCourseMap', route: 'courseMap' },
        { kind: 'page', key: 'navPins', route: 'pins' },
        { kind: 'page', key: 'navNews', route: 'news' },
        { kind: 'page', key: 'navRanking', route: 'ranking' },
        v1('navMtbogd', '#/admin'),
      ],
    },
  ];
}

const pathOf = (hash: string) => hash.replace(/^#/, '').replace(/\/+$/, '') || '/';

/** The console's page a hash names, where the role has it; any other hash is the home page. */
export function routeOf(hash: string, role: ConsoleRole, caddie = false): Route {
  const want = pathOf(hash);
  const page = consoleMenu(role, caddie).flatMap(g => g.items).find(i => i.kind === 'page' && pathOf(ROUTES[i.route]) === want);
  return page?.kind === 'page' ? page.route : 'home';
}
