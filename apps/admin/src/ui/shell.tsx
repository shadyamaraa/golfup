// The console's frame, as the design draws it (canvas «Вэб консол», W00):
// the navy menu down the left — its groups for the member's role, the page
// that is open marked, what opens V1 marked so — the member at its foot, and
// the page beside it.
import type { ReactNode } from 'react';
import type { Key } from '../i18n';
import { signOutMember, type Member } from '../data/session';
import { t } from '../i18n';
import { ROUTES, consoleMenu, type ConsoleRole, type Route } from '../model/menu';

/** A menu row's small picture, by the row's word: lines of one weight on a 24 grid, drawn here so that the console asks no icon set of the network. */
const ICONS: Partial<Record<Key, string>> = {
  navHome: 'M4 11l8-7 8 7M6 10v9h12v-9M10 19v-5h4v5',
  navTeeTimes: 'M5 5h14v15H5zM5 9h14M9 3v4M15 3v4M9 14l2 2 4-4',
  navMenu: 'M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 2-2 7 0 9v9',
  navKitchen: 'M4 5h16v11H4zM9 20h6M12 16v4M8 9h8M8 12h5',
  navCaddieBoard: 'M4 5h16v14H4zM4 10h16M10 10v9',
  navCaddieRoster: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3 3-5 6-5s6 2 6 5M16 5a3 3 0 0 1 0 6M18 15c2 1 3 3 3 5',
  navTournaments: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5c0 3 1 4 3 4M16 6h3c0 3-1 4-3 4M12 13v4M9 20h6',
  navMembers: 'M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5 20c0-3.5 3-6 7-6s7 2.5 7 6',
  navStaff: 'M9 7V5h6v2M4 7h16v12H4zM4 12h16M12 11v2',
  navStats: 'M5 20V11M10 20V5M15 20v-7M20 20V8',
  navSchedule: 'M5 5h14v15H5zM5 9h14M9 3v4M15 3v4M8 13h3M13 13h3M8 16h3',
  navCourseMap: 'M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14',
  navPins: 'M8 21V4M8 4l9 3-9 4M5 21h6',
  navNews: 'M5 5h11v14H7a2 2 0 0 1-2-2zM16 9h3v8a2 2 0 0 1-2 2M8 9h5M8 12h5M8 15h3',
  navRanking: 'M4 20h16M6 20v-6h4v6M10 20V8h4v12M14 20v-9h4v9',
  navMtbogd: 'M3 19l6-10 4 6 2-3 6 7z',
  navBookings: 'M4 5h16v14H4zM4 10h16M9 5v14M14 5v14M4 15h16',
};
export function MenuIcon({ name, size = 16 }: { name: Key; size?: number }) {
  const d = ICONS[name];
  return <svg className="ico" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">{d ? <path d={d} /> : null}</svg>;
}

/** The role under the member's name; `caddie`: they are a club's caddie master too. */
export function roleName(role: ConsoleRole, caddie = false) {
  if (role === 'admin') return t('roleAdmin');
  if (role === 'marshal') return caddie ? `${t('roleMarshal')} · ${t('roleCaddieMaster')}` : t('roleMarshal');
  return caddie ? t('roleCaddieMaster') : t('roleStaff');
}

export function Shell({ member, role, caddie, route, onLang, children }: {
  member: Member; role: ConsoleRole; caddie: boolean; route: Route; onLang: () => void; children: ReactNode;
}) {
  return (
    <div className="shell">
      <nav className="menu" aria-label={t('menuLabel')}>
        <a className="brand" href={ROUTES.home}>{t('consoleTitle')}</a>
        {consoleMenu(role, caddie).map((group) => {
          const rows = group.items.map(item => (item.kind === 'page' ? (
            <a key={item.key} href={ROUTES[item.route]} aria-current={item.route === route ? 'page' : undefined}><MenuIcon name={item.key} /><span className="lbl">{t(item.key)}</span></a>
          ) : (
            <a key={item.key} href={item.href} target="_blank" rel="noreferrer" className="out">
              <MenuIcon name={item.key} /><span className="lbl">{t(item.key)}</span><span className="tag">{t('onV1')} ↗</span>
            </a>
          )));
          // What is of less use stays shut until it is asked for; with one of its pages open it stands open.
          if (group.fold) {
            const here = group.items.some(i => i.kind === 'page' && i.route === route);
            return (
              <details className="group fold" key={`${group.key}-${here}`} open={here || undefined}>
                <summary className="group-title">{t(group.key)}</summary>
                {rows}
              </details>
            );
          }
          return (
            <div className="group" key={group.key}>
              {group.items.length > 1 || group.key !== group.items[0]?.key ? <span className="group-title">{t(group.key)}</span> : null}
              {rows}
            </div>
          );
        })}
        <div className="me">
          <span className="me-name">{member.name}</span>
          <span className="me-role">{roleName(role, caddie)}</span>
          <span className="me-actions">
            <button type="button" onClick={() => { signOutMember().catch(() => {}); }}>{t('signOut')}</button>
            <button type="button" onClick={onLang}>{t('langSwitch')}</button>
          </span>
        </div>
      </nav>
      <main className="page">{children}</main>
    </div>
  );
}
