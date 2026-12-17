// «Статистик»: V1's admin statistics tab in the console (src/model/stats.ts
// says what each number is): how many games there are, who makes and joins
// them and where they are played, for every game or for one month. Read
// once when the page opens and again at «Шинэчлэх»; nothing is written.
import { useEffect, useMemo, useRef, useState } from 'react';
import { readStats } from '../data/stats';
import { getLang, t } from '../i18n';
import { sortedBy } from '../model/list';
import { memberRows, type MemberRow } from '../model/members';
import { ALL, clockUB, gameStats, monthWord, statGames, type StatGame } from '../model/stats';
import { SortTh, useSort } from '../ui/list';
import { Stat } from '../ui/stat';

/** What was read, and when: the thirty days are counted back from then. */
type Read = { games: StatGame[]; members: MemberRow[]; at: number };

export function StatsPage() {
  const { sort, onSort } = useSort<'name' | 'made' | 'joined' | 'total'>();
  const [read, setRead] = useState<Read | null>(null);
  const [state, setState] = useState<'reading' | 'ready' | 'failed'>('reading');
  const [month, setMonth] = useState(ALL);
  // The answer that counts is the last one asked for.
  const asked = useRef(0);

  const load = () => {
    const mine = ++asked.current;
    setState('reading');
    readStats().then(
      (raw) => {
        if (mine !== asked.current) return;
        setRead({ games: statGames(raw.games), members: memberRows(raw.users), at: Date.now() });
        setState('ready');
      },
      () => { if (mine === asked.current) setState('failed'); },
    );
  };
  useEffect(() => { load(); return () => { asked.current += 1; }; }, []);

  const stats = useMemo(() => (read ? gameStats(read.games, read.members, { month, now: read.at }) : null), [read, month]);

  return (
    <>
      <div className="head tools">
        <h1 className="title">{t('navStats')}</h1>
        {/* The month is said here too: the choice beside it is not printed. */}
        {read ? (
          <span className="count">
            {stats && stats.month !== ALL ? `${monthWord(stats.month)} · ` : ''}{t('readAt', { t: clockUB(read.at) })}
          </span>
        ) : null}
        <span className="spacer" />
        {stats ? (
          <label className="inline">
            <span>{t('statsMonth')}</span>
            <select value={stats.month} onChange={e => setMonth(e.target.value)}>
              <option value={ALL}>{t('all')}</option>
              {stats.months.map(m => <option key={m} value={m}>{monthWord(m)}</option>)}
            </select>
          </label>
        ) : null}
        <button type="button" className="secondary" disabled={state === 'reading'} onClick={load}>{t('refresh')}</button>
      </div>
      {state === 'failed' ? <p className="error" role="alert">{t('statsReadFailed')}</p> : null}
      {!stats ? (state === 'failed' ? null : <p className="muted">{t('loading')}</p>) : (
        <>
          <section className="card stats">
            <Stat n={stats.games} words={t('statsGames')} />
            {stats.month === ALL
              ? <Stat n={stats.thisMonth} words={t('statsThisMonth')} />
              : <Stat n={stats.rows.length} words={t('statsPlayers')} />}
            <Stat n={stats.active30} words={t('statsActive30')} />
            <Stat n={stats.booked} words={t('statsBooked')} />
          </section>
          <div className="wide-cols">
          {stats.places.length ? (
            <section className="card">
              <h2>{t('statsPlaces')}</h2>
              <div className="chips">
                {stats.places.map(p => <span key={p.name} className="badge">{p.name} · {p.games}</span>)}
              </div>
            </section>
          ) : null}
          <section className="card">
            <div className="head"><h2>{t('statsByPlayer')}</h2><span className="count">{stats.rows.length}</span></div>
            <p className="muted">{t('statsSums', { c: stats.sums.made, j: stats.sums.joined, n: stats.sums.total })}</p>
            {stats.rows.length === 0 ? <p className="muted pad">{t('statsNoRows')}</p> : (
              <div className="scroll">
                <table className="tight">
                  <thead><tr>
                    <th scope="col" className="r">#</th><SortTh by="name" sort={sort} onSort={onSort}>{t('colPlayer')}</SortTh>
                    <SortTh by="made" sort={sort} onSort={onSort} className="r">{t('colMade')}</SortTh><SortTh by="joined" sort={sort} onSort={onSort} className="r">{t('colTookPart')}</SortTh>
                    <SortTh by="total" sort={sort} onSort={onSort} className="r">{t('colTotal')}</SortTh>
                  </tr></thead>
                  <tbody>
                    {sortedBy(stats.rows, sort, (r, by) => r[by], getLang()).map((r, i) => (
                      <tr key={r.id} className={r.held ? 'held' : undefined}>
                        <td className="r quiet">{i + 1}</td>
                        <td className="strong">{r.name}</td>
                        <td className="r">{r.made}</td>
                        <td className="r">{r.joined}</td>
                        <td className="r sum">{r.total}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {stats.deleted ? <p className="muted pad">{t('statsDeleted', { n: stats.deleted })}</p> : null}
          </section>
          </div>
        </>
      )}
    </>
  );
}
