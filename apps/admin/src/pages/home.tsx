// The console's home. For an admin it is a control panel (owner,
// 2026-12-22): the numbers of today and the week ahead, the ways to what is
// done most, today's games, the week by day, and the members on hold — read
// as «Захиалгын тайлан» reads (src/data/bookings.ts: the games now and at
// every change, the members once), so a booking made is on the panel as it
// is stored. Nothing is written. A marshal and a club's staff, who may not
// read all of that, have their pages as tiles to press.
import { useEffect, useState } from 'react';
import { watchBookings } from '../data/bookings';
import { getLang, t, type Key } from '../i18n';
import { dayHeading } from '../model/days';
import { MOST_HELD, homeBoard, type Board } from '../model/home';
import { ROUTES, consoleMenu, type ConsoleRole, type Route } from '../model/menu';
import { clockUB } from '../model/stats';
import { MenuIcon } from '../ui/shell';

export function HomePage({ role, caddie }: { role: ConsoleRole; caddie: boolean }) {
  return role === 'admin' ? <Panel /> : <Tiles role={role} caddie={caddie} />;
}

/** What is done most, each a way to the page that does it. */
const QUICK: { key: Key; icon: Key; route: Route; sub?: string }[] = [
  { key: 'hbBook', icon: 'navTeeTimes', route: 'teeTimes' },
  { key: 'tnCreate', icon: 'navTournaments', route: 'tournaments', sub: '/new' },
  { key: 'hbFindMember', icon: 'navMembers', route: 'members' },
  { key: 'hbReport', icon: 'navBookings', route: 'bookings' },
  { key: 'hbAddNews', icon: 'navNews', route: 'news' },
  { key: 'hbSetPins', icon: 'navPins', route: 'pins' },
];

function Panel() {
  const [board, setBoard] = useState<Board | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => watchBookings(
    ({ games, users }) => { setBoard(homeBoard(games, users, Date.now())); setFailed(false); },
    () => setFailed(true),
  ), []);
  const lang = getLang();
  const words = { today: t('today'), tomorrow: t('tomorrow') };
  const n = (v: number | undefined) => (v === undefined ? '–' : v);

  return (
    <>
      <div className="head tools">
        <h1 className="title">{t('hbTitle')}</h1>
        {board ? <span className="count">{dayHeading(board.today, board.today, words, lang)} · {t('hbLive')}</span> : null}
      </div>
      {failed ? <p className="error" role="alert">{t('hbFailed')}</p> : null}

      <div className="hb-kpis">
        <a className="hb-kpi" href={ROUTES.schedule}>
          <span className="w">{t('hbTodayGames')}</span><span className="n">{n(board?.todayGames.length)}</span>
          <span className="s">{board ? t('hbWeekPlayers', { n: board.todayPlayers }) : ' '}</span>
        </a>
        <a className="hb-kpi" href={ROUTES.schedule}>
          <span className="w">{t('hbWeekGames')}</span><span className="n">{n(board?.weekGames)}</span>
          <span className="s">{board ? t('hbWeekPlayers', { n: board.weekPlayers }) : ' '}</span>
        </a>
        <a className="hb-kpi" href={ROUTES.members}>
          <span className="w">{t('hbMembers')}</span><span className="n">{n(board?.members)}</span>
          <span className="s">{board ? t('hbJoinedLately', { n: board.joinedLately }) : ' '}</span>
        </a>
        <a className={`hb-kpi${board && board.held.length ? ' warn' : ''}`} href={ROUTES.members}>
          <span className="w">{t('hbHeld')}</span><span className="n">{n(board?.held.length)}</span>
          <span className="s">{t('hbToMembers')}</span>
        </a>
      </div>

      <nav className="hb-quick" aria-label={t('hbQuick')}>
        {QUICK.map((q, i) => (
          <a key={q.key} className={`hb-act${i ? '' : ' main'}`} href={`${ROUTES[q.route]}${q.sub ?? ''}`}><MenuIcon name={q.icon} />{t(q.key)}</a>
        ))}
      </nav>

      <div className="wide-cols lead">
        <section className="card" aria-labelledby="hb-today">
          <div className="head">
            <h2 id="hb-today">{t('hbToday')}</h2>
            {board ? <span className="count">{board.todayGames.length}</span> : null}
            <span className="spacer" />
            <a className="more" href={ROUTES.schedule}>{t('hbAllGames')} →</a>
          </div>
          {!board ? (failed ? null : <p className="muted">{t('loading')}</p>)
            : board.todayGames.length === 0 ? <p className="muted pad">{t('hbNoGamesToday')}</p>
            : (
              <div className="scroll">
                <table>
                  <thead><tr><th>{t('hbTime')}</th><th>{t('hbCourse')}</th><th className="r">{t('hbPlayers')}</th></tr></thead>
                  <tbody>
                    {board.todayGames.map(g => (
                      <tr key={g.id}>
                        <td className="num">{g.timed ? clockUB(g.start) : <span className="quiet">{t('hbNoTime')}</span>}</td>
                        <td>{g.location}</td>
                        <td className="r num">{g.players}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </section>

        <section className="card" aria-labelledby="hb-week">
          <div className="head"><h2 id="hb-week">{t('hbWeek')}</h2></div>
          {!board ? (failed ? null : <p className="muted">{t('loading')}</p>) : (
            <ul className="hb-week">
              {board.week.map(d => (
                <li key={d.day} className={d.games ? undefined : 'none'}>
                  <span className="d">{dayHeading(d.day, board.today, words, lang)}</span>
                  <span className="bar" aria-hidden="true"><i style={{ width: `${board.weekMost ? Math.round((d.games / board.weekMost) * 100) : 0}%` }} /></span>
                  <span className="g">{t('hbGamesN', { n: d.games })}</span>
                  <span className="p">{t('hbWeekPlayers', { n: d.players })}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {board && board.held.length ? (
          <section className="card" aria-labelledby="hb-held">
            <div className="head">
              <h2 id="hb-held">{t('hbHeld')}</h2>
              <span className="count">{board.held.length}</span>
              <span className="spacer" />
              <a className="more" href={ROUTES.members}>{t('hbToMembers')} →</a>
            </div>
            <ul className="hb-held">
              {board.held.slice(0, MOST_HELD).map(m => <li key={m.id}>{m.name}</li>)}
              {board.held.length > MOST_HELD ? <li className="quiet">{t('hbMoreHeld', { n: board.held.length - MOST_HELD })}</li> : null}
            </ul>
          </section>
        ) : null}
      </div>
    </>
  );
}

function Tiles({ role, caddie }: { role: ConsoleRole; caddie: boolean }) {
  // The home page itself is not a tile, and a group it leaves empty is not shown.
  const groups = consoleMenu(role, caddie)
    .map(g => ({ ...g, items: g.items.filter(i => !(i.kind === 'page' && i.route === 'home')) }))
    .filter(g => g.items.length > 0);
  return (
    <>
      <h1 className="title">{t('homeTitle')}</h1>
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
