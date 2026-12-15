// What the console's menu holds for whoever is signed in (owner's decision,
// 2026-12-08: one console, its menu by role and club). Worked out from the
// member alone, so it can be tested without a browser.
//
// Today a member's role is one word on their record, for every club alike
// (V1: 'admin', 'marshal', 'user'); a club's own staff — the clubhouse, the
// caddie master — have no role yet, and that needs the server (database
// rules and functions: the owner's to say yes to). So for now:
//   admin    every group: the console's own pages, and V1's admin page for
//            what the console does not have yet; the caddie pages too,
//            until a club's caddie master has a role of their own;
//   marshal  the console's home and the tournaments, on V1;
//   anybody else  no console at all.
// What the console does not have yet opens V1, marked so.
import type { Key } from '../i18n.ts';

export const V1_URL = 'https://ubgolf.club';

/** A page of the console's own, by the hash it stands at. */
export type Route = 'home' | 'members' | 'stats' | 'schedule' | 'courseMap' | 'caddieBoard' | 'caddieRoster';
export const ROUTES: Record<Route, string> = {
  home: '#/', members: '#/members', stats: '#/stats', schedule: '#/schedule', courseMap: '#/course-map',
  caddieBoard: '#/caddie', caddieRoster: '#/caddie/roster',
};

export type MenuItem =
  | { kind: 'page'; key: Key; route: Route }
  | { kind: 'v1'; key: Key; href: string };
export type MenuGroup = { key: Key; items: MenuItem[] };
export type ConsoleRole = 'admin' | 'marshal';

/** The role the console goes by, of the word on a member's record; null: no console. */
export function consoleRole(member: { role?: unknown } | null | undefined): ConsoleRole | null {
  const role = member?.role;
  return role === 'admin' || role === 'marshal' ? role : null;
}

const v1 = (key: Key, hash: string): MenuItem => ({ kind: 'v1', key, href: `${V1_URL}/${hash}` });

/** The menu's groups, in order, for a role. */
export function consoleMenu(role: ConsoleRole): MenuGroup[] {
  const home: MenuGroup = { key: 'navHome', items: [{ kind: 'page', key: 'navHome', route: 'home' }] };
  const tournaments: MenuGroup = { key: 'groupTournaments', items: [v1('navTournaments', '#/tournaments')] };
  if (role === 'marshal') return [home, tournaments];
  return [
    home,
    { key: 'groupClubhouse', items: [v1('navMenu', '#/admin'), v1('navKitchen', '#/kitchen')] },
    {
      key: 'groupCaddie',
      items: [
        { kind: 'page', key: 'navCaddieBoard', route: 'caddieBoard' },
        { kind: 'page', key: 'navCaddieRoster', route: 'caddieRoster' },
      ],
    },
    tournaments,
    {
      key: 'groupAdmin',
      items: [
        { kind: 'page', key: 'navMembers', route: 'members' },
        { kind: 'page', key: 'navStats', route: 'stats' },
        { kind: 'page', key: 'navSchedule', route: 'schedule' },
        { kind: 'page', key: 'navCourseMap', route: 'courseMap' },
        v1('navNews', '#/admin'),
        v1('navRanking', '#/admin'),
        v1('navMtbogd', '#/admin'),
      ],
    },
  ];
}

const pathOf = (hash: string) => hash.replace(/^#/, '').replace(/\/+$/, '') || '/';

/** The console's page a hash names, where the role has it; any other hash is the home page. */
export function routeOf(hash: string, role: ConsoleRole): Route {
  const want = pathOf(hash);
  const page = consoleMenu(role).flatMap(g => g.items).find(i => i.kind === 'page' && pathOf(ROUTES[i.route]) === want);
  return page?.kind === 'page' ? page.route : 'home';
}
