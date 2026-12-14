// The console's frame, as the design draws it (canvas «Вэб консол», W00):
// the navy menu down the left — its groups for the member's role, the page
// that is open marked, what opens V1 marked so — the member at its foot, and
// the page beside it.
import type { ReactNode } from 'react';
import { signOutMember, type Member } from '../data/session';
import { t } from '../i18n';
import { ROUTES, consoleMenu, type ConsoleRole, type Route } from '../model/menu';

export function roleName(role: ConsoleRole) {
  return t(role === 'admin' ? 'roleAdmin' : 'roleMarshal');
}

export function Shell({ member, role, route, onLang, children }: {
  member: Member; role: ConsoleRole; route: Route; onLang: () => void; children: ReactNode;
}) {
  return (
    <div className="shell">
      <nav className="menu" aria-label={t('menuLabel')}>
        <a className="brand" href={ROUTES.home}>{t('consoleTitle')}</a>
        {consoleMenu(role).map(group => (
          <div className="group" key={group.key}>
            {group.items.length > 1 || group.key !== group.items[0]?.key ? <span className="group-title">{t(group.key)}</span> : null}
            {group.items.map(item => (item.kind === 'page' ? (
              <a key={item.key} href={ROUTES[item.route]} aria-current={item.route === route ? 'page' : undefined}>{t(item.key)}</a>
            ) : (
              <a key={item.key} href={item.href} target="_blank" rel="noreferrer" className="out">
                <span>{t(item.key)}</span><span className="tag">{t('onV1')} ↗</span>
              </a>
            )))}
          </div>
        ))}
        <div className="me">
          <span className="me-name">{member.name}</span>
          <span className="me-role">{roleName(role)}</span>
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
