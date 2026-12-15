// The console's home: what is ready in the console, and what still opens
// V1's pages, for the member's role.
import { t } from '../i18n';
import { ROUTES, consoleMenu, type ConsoleRole } from '../model/menu';

export function HomePage({ role, caddie }: { role: ConsoleRole; caddie: boolean }) {
  const items = consoleMenu(role, caddie).flatMap(g => g.items);
  const here = items.filter(i => i.kind === 'page' && i.route !== 'home');
  const v1 = items.filter(i => i.kind === 'v1');
  return (
    <>
      <h1 className="title">{t('homeTitle')}</h1>
      <p className="muted">{t('homeLead')}</p>
      <div className="split">
        <section className="card">
          <h2>{t('homeHere')}</h2>
          <ul className="links">
            {here.map(i => (i.kind === 'page' ? <li key={i.key}><a href={ROUTES[i.route]}>{t(i.key)}</a></li> : null))}
          </ul>
        </section>
        {v1.length ? (
          <section className="card">
            <h2>{t('homeV1')}</h2>
            <ul className="links">
              {v1.map(i => (i.kind === 'v1' ? <li key={i.key}><a href={i.href} target="_blank" rel="noreferrer">{t(i.key)} ↗</a></li> : null))}
            </ul>
          </section>
        ) : null}
      </div>
    </>
  );
}
