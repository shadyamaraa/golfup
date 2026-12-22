// «Захиалгын тайлан»: who plays on which day over a range of days
// (src/model/bookings.ts says what is counted): a line per person, a column
// per day, totals per person and per day; a person's name opens the list of
// their games in the range. The table goes out as an Excel file, or onto the
// clipboard to be pasted into a sheet that is laid out already. The games
// are watched: a booking made, changed or cancelled is on the page as it is
// stored, with no «Шинэчлэх» («Шинэчлэх» reads the members' names again
// too). Nothing is written.
import { useEffect, useMemo, useRef, useState } from 'react';
import { watchBookings } from '../data/bookings';
import { getLang, t, type Lang } from '../i18n';
import {
  bookingGrid, cellsText, dayAfter, gridCells, rangeFault, shownRows, MOST_DAYS, type BookingGrid, type GridRow, type Sort,
} from '../model/bookings';
import { todayUB } from '../model/caddies';
import { memberRows, type MemberRow } from '../model/members';
import { V1_URL } from '../model/menu';
import { clockUB } from '../model/stats';

type Read = { games: unknown; members: MemberRow[]; at: number };

/** Monday first. */
const WEEKDAY: Record<Lang, string[]> = {
  mn: ['Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя', 'Ня'],
  en: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
};
/** A day as a column heads it: «12.24». */
const short = (day: string) => `${Number(day.slice(5, 7))}.${day.slice(8, 10)}`;

export function BookingsPage() {
  const [read, setRead] = useState<Read | null>(null);
  const [state, setState] = useState<'reading' | 'ready' | 'failed'>('reading');
  const [from, setFrom] = useState(() => todayUB());
  const [to, setTo] = useState(() => dayAfter(todayUB(), 13));
  const [course, setCourse] = useState('');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('name');
  const [picked, setPicked] = useState('');
  const [said, setSaid] = useState('');
  // The members' list is worked out once a watch: the games come again at every change.
  const [watch, setWatch] = useState(0);
  useEffect(() => {
    setState('reading');
    let members: MemberRow[] | null = null;
    return watchBookings(
      (raw) => {
        members ??= memberRows(raw.users);
        setRead({ games: raw.games, members, at: Date.now() });
        setState('ready');
      },
      () => setState('failed'),
    );
  }, [watch]);
  const load = () => setWatch(n => n + 1);

  const fault = rangeFault(from, to);
  const grid = useMemo(() => (read && !fault ? bookingGrid(read.games, read.members, { from, to, course }) : null), [read, fault, from, to, course]);
  const rows = useMemo(() => (grid ? shownRows(grid.rows, query, sort) : []), [grid, query, sort]);
  const person = rows.find(r => r.id === picked) ?? null;
  const lang = getLang();
  // What is said of a copy or a file is of the table as it stood then.
  useEffect(() => { setSaid(''); }, [grid, query, sort]);

  const cells = () => gridCells(grid!, rows, { no: t('bkNo'), name: t('bkName'), total: t('bkTotal'), dayTotal: t('bkDayTotal') });
  const copy = () => {
    navigator.clipboard.writeText(cellsText(cells())).then(() => setSaid(t('bkCopied')), () => setSaid(t('bkCopyFailed')));
  };
  const download = () => {
    // The spreadsheet library is fetched when a file is first asked for.
    import('xlsx').then(({ utils, writeFile }) => {
      const sheet = utils.aoa_to_sheet(cells());
      sheet['!cols'] = [{ wch: 5 }, { wch: 24 }, ...grid!.days.map(() => ({ wch: 11 })), { wch: 8 }];
      const book = utils.book_new();
      utils.book_append_sheet(book, sheet, 'Bookings');
      writeFile(book, `ubgolf-bookings-${from}-${to}.xlsx`);
      setSaid(t('bkDownloaded'));
    }).catch(() => setSaid(t('bkDownloadFailed')));
  };

  return (
    <>
      <div className="head tools">
        <h1 className="title">{t('navBookings')}</h1>
        {read ? <span className="count">{state === 'ready' ? t('bkLive', { t: clockUB(read.at) }) : t('readAt', { t: clockUB(read.at) })}</span> : null}
        <span className="spacer" />
        <button type="button" className="secondary" disabled={state === 'reading'} onClick={load}>{t('refresh')}</button>
      </div>
      <p className="muted">{t('bkLead')}</p>
      {state === 'failed' ? <p className="error" role="alert">{t('bkReadFailed')}</p> : null}

      <section className="card bk">
        <div className="bk-ask">
          <label><span>{t('bkFrom')}</span><input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label>
          <label><span>{t('bkTo')}</span><input type="date" value={to} min={from} onChange={e => setTo(e.target.value)} /></label>
          <label>
            <span>{t('colPlace')}</span>
            <select value={course} onChange={e => setCourse(e.target.value)}>
              <option value="">{t('all')}</option>
              {/* A course chosen stays a choice though the range now has no game there. */}
              {[...new Set([...(grid?.courses ?? []), ...(course ? [course] : [])])].map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label>
            <span>{t('bkSort')}</span>
            <select value={sort} onChange={e => setSort(e.target.value as Sort)}>
              <option value="name">{t('bkSortName')}</option>
              <option value="total">{t('bkSortTotal')}</option>
            </select>
          </label>
          <label className="grow">
            <span>{t('bkName')}</span>
            <input type="search" placeholder={t('bkSearch')} value={query} onChange={e => setQuery(e.target.value)} maxLength={60} />
          </label>
        </div>
        {fault ? <p className="error" role="alert">{t(fault === 'long' ? 'bkRangeLong' : fault === 'order' ? 'bkRangeOrder' : 'bkRangeDay', { n: MOST_DAYS })}</p> : null}

        {!read ? (state === 'failed' ? null : <p className="muted">{t('loading')}</p>) : !grid ? null : (
          <>
            <div className="head tools">
              <span className="count">{t('bkCounts', { people: rows.length, games: grid.games, seats: rows.reduce((n, r) => n + r.total, 0) })}</span>
              <span className="spacer" />
              <span className="quiet" role="status">{said}</span>
              <button type="button" className="secondary" disabled={!rows.length} onClick={copy}>{t('bkCopy')}</button>
              <button type="button" disabled={!rows.length} onClick={download}>{t('bkDownload')}</button>
            </div>
            {rows.length === 0 ? <p className="muted pad">{t('bkNone')}</p>
              : <Grid grid={grid} rows={rows} picked={picked} onPick={id => setPicked(id === picked ? '' : id)} lang={lang} today={todayUB(read.at)} />}
          </>
        )}
      </section>

      {person ? <Person row={person} lang={lang} onClose={() => setPicked('')} /> : null}
    </>
  );
}

function Grid({ grid, rows, picked, onPick, lang, today }: {
  grid: BookingGrid; rows: GridRow[]; picked: string; onPick: (id: string) => void; lang: Lang; today: string;
}) {
  const dayClass = (i: number) => `${grid.days[i].weekend ? 'we' : 'wd'}${grid.days[i].day === today ? ' today' : ''}`;
  return (
    <div className="scroll">
      <table className="bk-grid">
        <thead><tr>
          <th scope="col" className="r">{t('bkNo')}</th>
          <th scope="col" className="name">{t('bkName')}</th>
          {grid.days.map((d, i) => (
            <th scope="col" key={d.day} className={dayClass(i)} title={d.day}>
              <span>{short(d.day)}</span><small>{WEEKDAY[lang][d.weekday]}</small>
            </th>
          ))}
          <th scope="col" className="r">{t('bkTotal')}</th>
        </tr></thead>
        <tbody>
          {rows.map((r, n) => (
            <tr key={r.id} className={r.id === picked ? 'on' : undefined}>
              <td className="r num">{n + 1}</td>
              <th scope="row" className="name">
                <button type="button" className="link" aria-expanded={r.id === picked} onClick={() => onPick(r.id)}>{r.name}</button>
                {r.member ? null : <span className="badge">{t('bkGuest')}</span>}
              </th>
              {r.cells.map((c, i) => <td key={grid.days[i].day} className={`${dayClass(i)}${c ? ' has' : ''}`}>{c || ''}</td>)}
              <td className="r strong num">{r.total}</td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr>
          <td />
          <th scope="row" className="name">{t('bkDayTotal')}</th>
          {grid.days.map((d, i) => <td key={d.day} className={dayClass(i)}>{rows.reduce((s, r) => s + r.cells[i], 0)}</td>)}
          <td className="r strong num">{rows.reduce((s, r) => s + r.total, 0)}</td>
        </tr></tfoot>
      </table>
    </div>
  );
}

function Person({ row, lang, onClose }: { row: GridRow; lang: Lang; onClose: () => void }) {
  const at = useRef<HTMLHeadingElement>(null);
  useEffect(() => { at.current?.scrollIntoView({ block: 'nearest' }); }, [row.id]);
  return (
    <section className="card">
      <div className="head">
        <h2 ref={at}>{row.name}</h2>
        <span className="count">{row.total}</span>
        <span className="spacer" />
        <button type="button" className="link" onClick={onClose}>{t('bkClose')}</button>
      </div>
      <div className="scroll">
        <table className="sched">
          <thead><tr>
            <th scope="col">{t('bkDay')}</th><th scope="col">{t('colTime')}</th><th scope="col">{t('colPlace')}</th>
            <th scope="col" className="r">{t('colPlayers')}</th><th scope="col">{t('bkCode')}</th><th scope="col"><span className="sr">{t('bkOpen')}</span></th>
          </tr></thead>
          <tbody>
            {row.games.map(g => (
              <tr key={g.id}>
                <td className="num">{g.day} · {WEEKDAY[lang][(new Date(`${g.day}T00:00:00Z`).getUTCDay() + 6) % 7]}</td>
                <td className="time">{g.time || '—'}</td>
                <td className="strong"><span className="words">{g.course || '—'}</span>{g.organiser ? <span className="badge">{t('bkOrganiser')}</span> : null}</td>
                <td className="r">{g.players}</td>
                <td className="num">{g.code || '—'}</td>
                <td className="act"><a className="btn" href={`${V1_URL}/#/game/${encodeURIComponent(g.id)}`} target="_blank" rel="noreferrer">{t('bkOpen')} ↗</a></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
