// The console: who is signed in decides what stands here — the sign-in, a
// word for a member with no console role, or the console with the menu of
// their role (src/model/menu.ts) and the page the address names.
import { useEffect, useState } from 'react';
import { watchSession, type Session } from './data/session';
import { getLang, setLang, t } from './i18n';
import { consoleRole, routeOf } from './model/menu';
import { HomePage } from './pages/home';
import { CaddieBoardPage } from './pages/caddie-board';
import { CaddieRosterPage } from './pages/caddie-roster';
import { CourseMapPage } from './pages/course-map';
import { MembersPage } from './pages/members';
import { NoAccess } from './pages/no-access';
import { SchedulePage } from './pages/schedule';
import { SignIn } from './pages/sign-in';
import { StatsPage } from './pages/stats';
import { Shell } from './ui/shell';

function useHash() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const on = () => setHash(window.location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return hash;
}

export function App() {
  const [session, setSession] = useState<Session>({ state: 'loading' });
  const [, setLangShown] = useState(getLang());
  const hash = useHash();
  useEffect(() => watchSession(setSession), []);
  useEffect(() => { document.documentElement.lang = getLang(); });

  const switchLang = () => {
    const next = getLang() === 'mn' ? 'en' : 'mn';
    setLang(next);
    setLangShown(next);
  };

  if (session.state === 'loading') return <p className="loading">{t('loading')}</p>;
  if (session.state === 'signed-out') return <SignIn onLang={switchLang} />;
  const role = consoleRole(session.member);
  if (!role) return <NoAccess member={session.member} />;
  const route = routeOf(hash, role);
  return (
    <Shell member={session.member} role={role} route={route} onLang={switchLang}>
      {route === 'members' ? <MembersPage />
        : route === 'stats' ? <StatsPage />
        : route === 'schedule' ? <SchedulePage />
        : route === 'courseMap' ? <CourseMapPage member={session.member} />
        : route === 'caddieBoard' ? <CaddieBoardPage member={session.member} />
        : route === 'caddieRoster' ? <CaddieRosterPage />
        : <HomePage role={role} />}
    </Shell>
  );
}
