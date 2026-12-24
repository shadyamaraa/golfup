// «Тэмцээнүүд» (#/tournaments, an admin's): V1's admin tab of the same name
// in the console. This file is the list: every tournament under its band,
// with what V1's rows change (src/model/tournaments.ts: the status, the home
// page, deleted and brought back). «Тэмцээн үүсгэх» opens the wizard
// (tournament-new.tsx), a name its own page (tournament-edit.tsx).
//
// This page WRITES to real tournaments, which the member site and the app
// show at once. The list is read once when it opens and again at
// «Шинэчлэх»; what a row changes is read again first, and nothing is stored
// where somebody has changed it meanwhile.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { changeRow, readTournaments, type RowChanged } from '../data/tournaments';
import type { Member } from '../data/session';
import { getLang, t } from '../i18n';
import { todayUB } from '../model/caddies';
import { dayRange } from '../model/days';
import { found, sortedBy } from '../model/list';
import { clockUB } from '../model/stats';
import {
  BANDS, BAND_WORDS, PINS, TYPE_WORDS, addressOf, placeOf, tnRows, withRow, type Band, type Pin, type RowChange, type TnRow,
} from '../model/tournaments';
import { SortTh, useSort } from '../ui/list';
import { SLOW_MS, held, keyboardAt, useFocusOn } from '../ui/write';
import { TournamentEdit, unsaved } from './tournament-edit';
import { TournamentNew } from './tournament-new';

export function TournamentsPage({ member, hash }: { member: Member; hash: string }) {
  const place = placeOf(hash);
  if (place.at === 'new') return <TournamentNew member={member} />;
  if (place.at === 'one') return <TournamentEdit key={place.id} member={member} id={place.id} tab={place.tab} />;
  return <TournamentList member={member} />;
}

/** What the last change of a row came to, and whose it was. */
type Said = { id: string; name: string; came: RowChanged | 'refused'; what: RowChange['what'] };
const SAID = { status: 'saved', home: 'saved', delete: 'deleted', restore: 'tnRestored' } as const;
const PIN_WORDS = { '': 'tnByDates', upcoming: 'tnUpcoming', live: 'tnLive', final: 'tnFinal' } as const;

function TournamentList({ member }: { member: Member }) {
  const [read, setRead] = useState<{ raw: unknown; at: number } | null>(null);
  const [reading, setReading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [writing, setWriting] = useState<{ id: string; what: RowChange['what'] } | null>(null);
  const [said, setSaid] = useState<Said | null>(null);
  // The one it asks about before deleting it.
  const [asking, setAsking] = useState<string | null>(null);
  const [band, setBand] = useState<Band | 'all'>('all');
  const [query, setQuery] = useState('');
  const { sort, onSort } = useSort<'name' | 'date' | 'venue' | 'type' | 'players'>();
  const asked = useRef(0);
  const id = useId();
  const focusOn = useFocusOn();
  const lang = getLang();

  const load = () => {
    const mine = ++asked.current;
    setReading(true); setFailed(false); setSaid(null); setAsking(null);
    readTournaments().then(
      (raw) => { if (mine === asked.current) { setRead({ raw, at: Date.now() }); setReading(false); } },
      () => { if (mine === asked.current) { setFailed(true); setReading(false); } },
    );
  };
  useEffect(() => { load(); return () => { asked.current += 1; }; }, []);

  const taken = reading || writing !== null;
  const locked = taken || failed;
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (!taken) return undefined;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, [taken]);

  const write = (row: TnRow, change: RowChange) => {
    if (locked) return;
    const mine = ++asked.current;
    const still = keyboardAt();
    setWriting({ id: row.id, what: change.what });
    setSaid(null);
    const end = (came: Said['came']) => { setWriting(null); setSaid({ id: row.id, name: row.name, came, what: change.what }); };
    changeRow(member, row.id, row.seen, change).then(
      ({ came, now }) => {
        if (mine !== asked.current) return;
        // Stored or not, what the database holds now is what the row shows.
        setRead(r => (r ? { ...r, raw: withRow(r.raw, row.id, now) } : r));
        setAsking(null);
        end(came);
        if (still() && (change.what === 'delete' || change.what === 'restore')) focusOn(`${id}-find`);
      },
      () => { if (mine === asked.current) end('refused'); },
    );
  };

  const rows = useMemo(() => (read ? tnRows(read.raw, read.at) : []), [read]);
  const year = read ? Number(todayUB(read.at).slice(0, 4)) : 0;
  const counts = Object.fromEntries(BANDS.map(b => [b, rows.filter(r => r.band === b).length])) as Record<Band, number>;
  const shown = rows.filter(r => (band === 'all' ? r.band !== 'deleted' : r.band === band) && found(query, r.name, r.venue, t(TYPE_WORDS[r.type]), r.start));
  const listed = (of: Band) => sortedBy(shown.filter(r => r.band === of), sort, (r, by) => (
    by === 'name' ? r.name : by === 'date' ? r.start : by === 'venue' ? r.venue : by === 'type' ? t(TYPE_WORDS[r.type]) : r.players
  ), lang);

  return (
    <>
      <div className="head tools">
        <h1 className="title">{t('navTournaments')}</h1>
        {read ? <span className="count">{t('readAt', { t: clockUB(read.at) })}</span> : null}
        <span className="spacer" />
        <button type="button" className="secondary" {...held(taken, reading)} onClick={() => { if (!taken) load(); }}>{t('refresh')}</button>
        <a className="btn main" href="#/tournaments/new">{t('tnCreate')}</a>
      </div>
      <p className="muted">{t('tnLead')}</p>
      <p className="quiet" role="status">{read && slow ? t(writing ? 'slowSave' : 'slowRead') : ''}</p>
      {failed ? <p className="error" role="alert">{t('tnReadFailed')}</p> : null}
      {!read ? (failed ? null : <p className="muted" role="status">{t(slow ? 'slowRead' : 'loading')}</p>) : (
        <section className="card" aria-label={t('navTournaments')}>
          <div className="filters">
            <input id={`${id}-find`} type="search" aria-label={t('tnFind')} placeholder={t('tnFind')} value={query} onChange={e => setQuery(e.target.value)} maxLength={80} />
            <div className="pills" role="group" aria-label={t('tnStatus')}>
              <button type="button" aria-pressed={band === 'all'} onClick={() => setBand('all')}>{t('all')} {rows.length - counts.deleted}</button>
              {BANDS.map(b => <button key={b} type="button" aria-pressed={band === b} onClick={() => setBand(b)}>{t(BAND_WORDS[b])} {counts[b]}</button>)}
            </div>
            <span className="spacer" />
            <span className="said" role="status">{said?.came === 'stored' ? `${said.name}: ${t(SAID[said.what])}` : ''}</span>
          </div>
          {said && said.came !== 'stored' ? <p className="error pad" role="alert">{said.name}: {t(said.came === 'refused' ? 'saveFailed' : said.came === 'gone' ? 'tnGone' : 'recordChanged')}</p> : null}
          {rows.length === 0 ? <p className="muted pad">{t('tnNone')}</p> : shown.length === 0 ? <p className="muted pad">{t('nothingFound')}</p> : (
            <div className="scroll">
              <table className="tns">
                <thead><tr>
                  <SortTh by="name" sort={sort} onSort={onSort}>{t('tnName')}</SortTh>
                  <SortTh by="date" sort={sort} onSort={onSort}>{t('tnDates')}</SortTh>
                  <SortTh by="venue" sort={sort} onSort={onSort}>{t('colPlace')}</SortTh>
                  <SortTh by="type" sort={sort} onSort={onSort}>{t('tnType')}</SortTh>
                  <SortTh by="players" sort={sort} onSort={onSort} className="r">{t('colPlayers')}</SortTh>
                  <th scope="col">{t('tnStatus')}</th><th scope="col">{t('tnHome')}</th><th scope="col"><span className="sr">{t('edit')}</span></th>
                </tr></thead>
                {BANDS.map((b) => {
                  const of = listed(b);
                  return of.length === 0 ? null : (
                    <tbody key={b}>
                      <tr className="band"><th scope="rowgroup" colSpan={8}>{t(BAND_WORDS[b])}<span className="count">{of.length}</span></th></tr>
                      {of.map(r => (
                        <Row key={r.id} row={r} year={year} locked={locked} writing={writing?.id === r.id ? writing.what : null} asking={asking === r.id}
                          onChange={c => write(r, c)} onAsk={(on) => { setAsking(on ? r.id : null); setSaid(null); if (!on) focusOn(`del-${r.id}`); }} />
                      ))}
                    </tbody>
                  );
                })}
              </table>
            </div>
          )}
        </section>
      )}
    </>
  );
}

function Row({ row, year, locked, writing, asking, onChange, onAsk }: {
  row: TnRow; year: number; locked: boolean; writing: RowChange['what'] | null; asking: boolean; onChange: (c: RowChange) => void; onAsk: (on: boolean) => void;
}) {
  const name = row.name || t('tnNoName');
  const gone = row.band === 'deleted';
  return (
    <tr>
      <td className="strong">
        {gone ? <span className="words">{name}</span> : <a className="words" href={addressOf(row.id)}>{name}</a>}
        {unsaved(row.id) ? <span className="badge warn">{t('tnUnsaved')}</span> : null}
      </td>
      <td className="when">{dayRange(row.start, row.end, year, getLang()) || '—'}</td>
      <td><span className="words">{row.venue || '—'}</span></td>
      <td className="num">{t(TYPE_WORDS[row.type])}</td>
      <td className="r">{row.players}</td>
      <td>
        {gone ? <span className="quiet">—</span> : (
          <select aria-label={`${name}: ${t('tnStatus')}`} value={row.pin} {...held(locked, writing === 'status')} onChange={e => onChange({ what: 'status', to: e.target.value as Pin })}>
            {PINS.map(p => <option key={p} value={p}>{t(PIN_WORDS[p])}</option>)}
          </select>
        )}
      </td>
      <td>
        {gone ? <span className="quiet">—</span> : (
          <input type="checkbox" role="switch" className="switch" aria-label={`${name}: ${t('tnHome')}`} checked={row.onHome} {...held(locked, writing === 'home')}
            onChange={() => onChange({ what: 'home', shown: !row.onHome })} />
        )}
      </td>
      <td className="act">
        {asking ? (
          <span className="ask">
            <button type="button" className="danger" {...held(locked, writing === 'delete')} aria-label={`${name}: ${t('deleteConfirm')}`} onClick={() => onChange({ what: 'delete' })}>{t(writing === 'delete' ? 'deleting' : 'deleteConfirm')}</button>
            <button type="button" className="secondary" autoFocus disabled={writing !== null} onClick={() => onAsk(false)}>{t('cancel')}</button>
          </span>
        ) : gone ? (
          <button type="button" className="secondary" {...held(locked, writing === 'restore')} aria-label={`${name}: ${t('tnRestore')}`} onClick={() => onChange({ what: 'restore' })}>{t('tnRestore')}</button>
        ) : (
          <span className="ask">
            <a className="btn" href={addressOf(row.id)} aria-label={`${name}: ${t('edit')}`}>{t('edit')}</a>
            <button id={`del-${row.id}`} type="button" className="danger-outline" disabled={locked} aria-label={`${name}: ${t('delete')}`} onClick={() => onAsk(true)}>{t('delete')}</button>
          </span>
        )}
      </td>
    </tr>
  );
}
