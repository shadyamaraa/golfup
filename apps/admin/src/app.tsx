// The console: who is signed in decides what stands here — the sign-in, a
// word for a member with no console role, or the console with the menu of
// their role (src/model/menu.ts) and the page the address names. A club's
// caddie master works on their own clubs' caddies only (src/model/staff.ts).
import { useEffect, useState } from 'react';
import { watchSession, type Session } from './data/session';
import { getLang, setLang, t } from './i18n';
import { consoleRole, routeOf } from './model/menu';
import { caddieClubs } from './model/staff';
import { HomePage } from './pages/home';
import { BookingsPage } from './pages/bookings';
import { CaddieBoardPage } from './pages/caddie-board';
import { CaddieRosterPage } from './pages/caddie-roster';
import { CourseMapPage } from './pages/course-map';
import { FoodMenuPage } from './pages/food-menu';
import { MembersPage } from './pages/members';
import { NewsPage } from './pages/news';
import { NoAccess } from './pages/no-access';
import { PinsPage } from './pages/pins';
import { RankingPage } from './pages/ranking';
import { SchedulePage } from './pages/schedule';
import { SignIn } from './pages/sign-in';
import { StaffPage } from './pages/staff';
import { StatsPage } from './pages/stats';
import { TeeTimesPage } from './pages/tee-times';
import { TournamentsPage } from './pages/tournaments';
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
  const clubs = caddieClubs(role, session.member.staff);
  const caddie = session.member.staff.caddieMaster.length > 0;
  const route = routeOf(hash, role, caddie);
  return (
    <Shell member={session.member} role={role} caddie={caddie} route={route} onLang={switchLang}>
      {route === 'members' ? <MembersPage member={session.member} />
        : route === 'staff' ? <StaffPage member={session.member} />
        : route === 'stats' ? <StatsPage />
        : route === 'schedule' ? <SchedulePage />
        : route === 'courseMap' ? <CourseMapPage member={session.member} />
        : route === 'pins' ? <PinsPage member={session.member} />
        : route === 'news' ? <NewsPage />
        : route === 'ranking' ? <RankingPage />
        : route === 'foodMenu' ? <FoodMenuPage />
        : route === 'teeTimes' ? <TeeTimesPage member={session.member} />
        : route === 'bookings' ? <BookingsPage member={session.member} />
        : route === 'tournaments' ? <TournamentsPage member={session.member} hash={hash} />
        : route === 'caddieBoard' && clubs.length ? <CaddieBoardPage member={session.member} clubs={clubs} />
        : route === 'caddieRoster' && clubs.length ? <CaddieRosterPage clubs={clubs} />
        : <HomePage role={role} caddie={caddie} />}
    </Shell>
  );
}
