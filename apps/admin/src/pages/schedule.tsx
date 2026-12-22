// «Хуваарь»: V1's admin schedule tab in the console (src/model/schedule.ts
// says what is listed): the games from a week ago on under their days, and
// the tournaments that have a draw, each with the way to V1's sheets — a
// game's scorecard, a tournament's start list. Read once when the page
// opens and again at «Шинэчлэх»; nothing is written.
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { readSchedule } from '../data/schedule';
import { getLang, t, type Lang } from '../i18n';
import { todayUB } from '../model/caddies';
import { dayHeading, dayRange } from '../model/days';
import {
  byDay, dayAhead, gameLinks, schedGames, schedTournaments, tournamentLinks, type SchedDay, type SchedGame, type SchedTournament,
} from '../model/schedule';
import { clockUB } from '../model/stats';

/** A list as it was read, and when: «a week ago» and «today» are counted from then. */
type Read<Row> = { rows: Row[]; at: number };

export function SchedulePage() {
  const [games, setGames] = useState<Read<SchedGame> | null>(null);
  const [tournaments, setTournaments] = useState<Read<SchedTournament> | null>(null);
  // A list that could not be read the last time it was asked for: what was read before stays.
  const [failed, setFailed] = useState({ games: false, tournaments: false });
  const [reading, setReading] = useState(true);
  // The answer that counts is the last one asked for.
  const asked = useRef(0);

  const load = () => {
    const mine = ++asked.current;
    setReading(true);
    readSchedule().then(
      (told) => {
        if (mine !== asked.current) return;
        const at = Date.now();
        if (told.games.ok) setGames({ rows: schedGames(told.games.value, at), at });
        if (told.tournaments.ok) setTournaments({ rows: schedTournaments(told.tournaments.value), at });
        setFailed({ games: !told.games.ok, tournaments: !told.tournaments.ok });
        setReading(false);
      },
      () => {
        if (mine !== asked.current) return;
        setFailed({ games: true, tournaments: true });
        setReading(false);
      },
    );
  };
  useEffect(() => { load(); return () => { asked.current += 1; }; }, []);

  const days = useMemo(() => (games ? byDay(games.rows) : []), [games]);
  const today = games ? todayUB(games.at) : '';
  // With the week gone by standing above today, the list offers the way past it.
  const ahead = dayAhead(days, today);
  const aheadAt = useRef<HTMLTableCellElement>(null);
  const toAhead = () => {
    const heading = aheadAt.current;
    if (!heading) return;
    heading.scrollIntoView({ block: 'start' });
    // The keys go on from there, not from the button left above.
    heading.focus({ preventScroll: true });
  };
  // The page says one time of reading: the later of the two. A list read before that says its own.
  const readAt = Math.max(games?.at ?? 0, tournaments?.at ?? 0);
  const lang = getLang();

  return (
    <>
      <div className="head tools">
        <h1 className="title">{t('navSchedule')}</h1>
        {readAt ? <span className="count">{t('readAt', { t: clockUB(readAt) })}</span> : null}
        <span className="spacer" />
        <button type="button" className="secondary" disabled={reading} onClick={load}>{t('refresh')}</button>
      </div>
      <p className="muted">{t('schedLead')}</p>

      <div className="wide-cols lead">
      <section className="card">
        <div className="head">
          <h2>{t('schedGames')}</h2>
          {games ? <span className="count">{games.rows.length}</span> : null}
          {games && games.at < readAt ? <span className="quiet">{t('schedOlder', { t: clockUB(games.at) })}</span> : null}
          {ahead ? (
            <>
              <span className="spacer" />
              <button type="button" className="link" onClick={toAhead}>{t('schedFromToday')} ↓</button>
            </>
          ) : null}
        </div>
        {failed.games ? <p className="error" role="alert">{t('schedGamesFailed')}</p> : null}
        {!games ? (failed.games ? null : <p className="muted">{t('loading')}</p>)
          : games.rows.length === 0 ? <p className="muted pad">{t('schedNoGames')}</p>
          : <GamesTable days={days} today={today} ahead={ahead} aheadAt={aheadAt} lang={lang} />}
      </section>

      <section className="card">
        <div className="head">
          <h2>{t('schedTournaments')}</h2>
          {tournaments ? <span className="count">{tournaments.rows.length}</span> : null}
          {tournaments && tournaments.at < readAt ? <span className="quiet">{t('schedOlder', { t: clockUB(tournaments.at) })}</span> : null}
        </div>
        {failed.tournaments ? <p className="error" role="alert">{t('schedTournamentsFailed')}</p> : null}
        {!tournaments ? (failed.tournaments ? null : <p className="muted">{t('loading')}</p>)
          : tournaments.rows.length === 0 ? <p className="muted pad">{t('schedNoTournaments')}</p>
          : <TournamentsTable rows={tournaments.rows} year={Number(todayUB(tournaments.at).slice(0, 4))} lang={lang} />}
      </section>
      </div>
    </>
  );
}

/** A way to one of V1's pages: it opens beside the console, and says so. */
function Out({ href, words, of }: { href: string; words: string; of: string }) {
  return <a className="btn" href={href} target="_blank" rel="noreferrer" aria-label={`${of}: ${words}, ${t('onV1')}`}>{words} ↗</a>;
}

function GamesTable({ days, today, ahead, aheadAt, lang }: {
  days: SchedDay[]; today: string; ahead: string; aheadAt: RefObject<HTMLTableCellElement | null>; lang: Lang;
}) {
  const words = { today: t('today'), tomorrow: t('tomorrow') };
  return (
    <div className="scroll">
      <table className="sched">
        <thead><tr>
          <th scope="col">{t('colTime')}</th><th scope="col">{t('colPlace')}</th>
          <th scope="col" className="r">{t('colPlayers')}</th><th scope="col"><span className="sr">{t('schedSheets')}</span></th>
        </tr></thead>
        {days.map((d) => {
          const heading = dayHeading(d.day, today, words, lang);
          return (
            <tbody key={d.day}>
              <tr className={d.day === today ? 'day today' : d.day < today ? 'day past' : 'day'}>
                <th scope="rowgroup" colSpan={4} ref={d.day === ahead ? aheadAt : undefined} tabIndex={d.day === ahead ? -1 : undefined}>
                  {heading}<span className="count">{d.games.length}</span>
                </th>
              </tr>
              {d.games.map((g) => {
                const links = gameLinks(g.id);
                const time = g.timed ? clockUB(g.start) : '';
                const of = [heading, time, g.location].filter(Boolean).join(' ');
                return (
                  <tr key={g.id}>
                    <td className="time">{time || '—'}</td>
                    <td className="strong"><span className="words">{g.location || '—'}</span></td>
                    <td className="r">{g.players}</td>
                    <td className="act">
                      <Out href={links.scorecard} words={t('schedScorecard')} of={of} />
                      <Out href={links.details} words={t('schedDetails')} of={of} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          );
        })}
      </table>
    </div>
  );
}

function TournamentsTable({ rows, year, lang }: { rows: SchedTournament[]; year: number; lang: Lang }) {
  return (
    <div className="scroll">
      <table className="sched">
        <thead><tr>
          <th scope="col">{t('colTournament')}</th><th scope="col">{t('colDates')}</th>
          <th scope="col">{t('colVenue')}</th><th scope="col"><span className="sr">{t('schedSheets')}</span></th>
        </tr></thead>
        <tbody>
          {rows.map((tn) => {
            const links = tournamentLinks(tn.id);
            const name = tn.name || '—';
            return (
              <tr key={tn.id}>
                <td className="strong"><span className="words">{name}</span></td>
                <td className="num">{dayRange(tn.start, tn.end, year, lang) || '—'}</td>
                <td><span className="words">{tn.venue || '—'}</span></td>
                <td className="act">
                  <Out href={links.startList} words={t('schedStartList')} of={name} />
                  <Out href={links.details} words={t('schedDetails')} of={name} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
