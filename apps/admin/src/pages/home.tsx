// The console's home: every page the member's role has, under the menu's
// own groups, as tiles to press. What is ready in the console opens here;
// what still stands on V1 opens there, marked so.
import { t } from '../i18n';
import { ROUTES, consoleMenu, type ConsoleRole } from '../model/menu';
import { MenuIcon } from '../ui/shell';

export function HomePage({ role, caddie }: { role: ConsoleRole; caddie: boolean }) {
  // The home page itself is not a tile, and a group it leaves empty is not shown.
  const groups = consoleMenu(role, caddie)
    .map(g => ({ ...g, items: g.items.filter(i => !(i.kind === 'page' && i.route === 'home')) }))
    .filter(g => g.items.length > 0);
  return (
    <>
      <h1 className="title">{t('homeTitle')}</h1>
      <p className="muted">{t('homeLead')}</p>
      {groups.map(g => (
        <section key={g.key} className="card" aria-labelledby={`home-${g.key}`}>
          <h2 id={`home-${g.key}`}>{t(g.key)}</h2>
          <ul className="tiles">
            {g.items.map(i => (
              <li key={i.key}>
                {i.kind === 'page' ? (
                  <a className="tile" href={ROUTES[i.route]}><MenuIcon name={i.key} size={20} /><span className="lbl">{t(i.key)}</span></a>
                ) : (
                  <a className="tile out" href={i.href} target="_blank" rel="noreferrer">
                    <MenuIcon name={i.key} size={20} /><span className="lbl">{t(i.key)}</span><span className="tag">{t('onV1')} ↗</span>
                  </a>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
