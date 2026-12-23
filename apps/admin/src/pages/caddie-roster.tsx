// «Кэддигийн жагсаалт» (canvas W24f, W24g): the club's caddies, searched and
// cut by status; «Засах» or «+ Кэдди нэмэх» opens the form on the right.
import { useEffect, useMemo, useState } from 'react';
import { addCaddie, onRoster, removeCaddie, saveCaddie } from '../data/caddies';
import { getLang, t, type Key } from '../i18n';
import { sortedBy } from '../model/list';
import {
  ALL_DAYS, caddieDraft, numberWord, phoneShown, rosterTable, soundRoster,
  type Caddie, type CaddieForm, type FormError, type RosterFilter,
} from '../model/caddies';
import type { Club } from '../model/staff';
import { Dialog } from '../ui/dialog';
import { SortTh, useSort } from '../ui/list';
import { ClubPicker, failWord, useClub, weekdayKey } from './caddie-common';

const ERR: Record<FormError, Key> = {
  number: 'errNumber', 'number-taken': 'errNumberTaken', name: 'errName', phone: 'errPhone', days: 'errDays', note: 'errNote',
};

export function CaddieRosterPage({ clubs }: { clubs: readonly Club[] }) {
  const [club, setClub] = useClub(clubs);
  const [roster, setRoster] = useState<Caddie[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<RosterFilter>('all');
  const [editing, setEditing] = useState<string | 'new' | null>(null);

  useEffect(() => { setRoster(null); setFailed(null); setEditing(null); return onRoster(club, raw => setRoster(soundRoster(raw)), e => setFailed(failWord(e))); }, [club]);
  const table = useMemo(() => (roster ? rosterTable(roster, { query, filter }) : null), [roster, query, filter]);
  const { sort, onSort } = useSort<'number' | 'name' | 'working'>();
  const one = editing && editing !== 'new' ? roster?.find(c => c.id === editing) ?? null : null;

  return (
    <div className="with-aside">
      <div className="page-body">
        <div className="head">
          <h1 className="title">{t('rosterTitle')}</h1>
          {table ? <span className="count">{t('rosterCount', { n: table.counts.all })}</span> : null}
          <span className="spacer" />
          <ClubPicker club={club} clubs={clubs} onChange={setClub} />
          <button type="button" onClick={() => setEditing('new')} disabled={!roster}>{t('rosterAdd')}</button>
        </div>
        {failed ? <p className="error" role="alert">{failed}</p> : null}
        {!table ? (failed ? null : <p className="muted">{t('loading')}</p>) : (
          <section className="card">
            <div className="filters">
              <input type="search" aria-label={t('rosterSearch')} placeholder={t('rosterSearch')} value={query} onChange={e => setQuery(e.target.value)} maxLength={60} />
              <div className="pills" role="group" aria-label={t('fStatus')}>
                {([['all', `${t('all')} ${table.counts.all}`], ['working', `${t('rosterWorking')} ${table.counts.working}`], ['off', `${t('rosterOff')} ${table.counts.off}`]] as [RosterFilter, string][]).map(([v, w]) => (
                  <button key={v} type="button" aria-pressed={v === filter} onClick={() => setFilter(v)}>{w}</button>
                ))}
              </div>
            </div>
            <div className="scroll">
              <table>
                <thead><tr>
                  <SortTh by="number" sort={sort} onSort={onSort}>{t('colNumber')}</SortTh><SortTh by="name" sort={sort} onSort={onSort}>{t('colName')}</SortTh><th scope="col">{t('colPhone')}</th>
                  <SortTh by="working" sort={sort} onSort={onSort}>{t('colStatus')}</SortTh><th scope="col">{t('colDays')}</th><th scope="col"><span className="sr">{t('edit')}</span></th>
                </tr></thead>
                <tbody>
                  {sortedBy(table.rows, sort, (c, by) => (by === 'working' ? (c.working ? 0 : 1) : c[by]), getLang()).map(c => (
                    <tr key={c.id} className={editing === c.id ? 'on' : undefined}>
                      <td className="time">{numberWord(c.number)}</td>
                      <td className="strong">{c.name}</td>
                      <td className="num">{phoneShown(c.phone)}</td>
                      <td><span className={`badge ${c.working ? 'ok' : ''}`}>{c.working ? t('badgeWorking') : t('badgeOff')}</span></td>
                      <td className="num">{[...c.days].map((d, i) => (d === '1' ? t(weekdayKey(i)) : null)).filter(Boolean).join(' ')}</td>
                      <td className="act"><button type="button" className="secondary" aria-label={`${c.number}-р кэдди ${c.name}: ${t('edit')}`} onClick={() => setEditing(c.id)}>{t('edit')}</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {table.rows.length === 0 ? <p className="muted pad">{table.counts.all ? t('rosterNone') : t('rosterEmpty')}</p> : null}
            </div>
          </section>
        )}
      </div>
      {editing && roster ? (
        <Dialog label={one ? t('editTitle') : t('addTitle')} onClose={() => setEditing(null)}>
          <CaddiePanel
            key={`${club}/${editing}`} caddie={one} roster={roster}
            onClose={() => setEditing(null)}
            onSave={async f => { if (one) await saveCaddie(club, one.id, f); else await addCaddie(club, f); }}
            onRemove={one ? () => removeCaddie(club, one.id) : null}
          />
        </Dialog>
      ) : null}
    </div>
  );
}

function CaddiePanel({ caddie, roster, onClose, onSave, onRemove }: {
  caddie: Caddie | null; roster: Caddie[]; onClose: () => void;
  onSave: (f: { number: number; name: string; phone: string; working: boolean; days: string; note: string }) => Promise<void>;
  onRemove: (() => Promise<void>) | null;
}) {
  const [form, setForm] = useState<CaddieForm>(() => ({
    number: caddie ? String(caddie.number) : String(Math.max(0, ...roster.filter(c => !c.removed).map(c => c.number)) + 1),
    name: caddie?.name ?? '', phone: caddie?.phone ?? '', working: caddie?.working ?? true, days: caddie?.days ?? ALL_DAYS, note: caddie?.note ?? '',
  }));
  const [shown, setShown] = useState<FormError[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const set = <K extends keyof CaddieForm>(k: K, v: CaddieForm[K]) => setForm(f => ({ ...f, [k]: v }));
  const errs = (k: FormError[]) => shown.filter(e => k.includes(e)).map(e => <span key={e} className="error">{t(ERR[e])}</span>);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setError(null);
    try { await fn(); onClose(); } catch (e) { setError(failWord(e)); } finally { setBusy(false); }
  };
  const submit = () => {
    const d = caddieDraft(form, roster, caddie?.id ?? null);
    if (!d.ok) { setShown(d.errors); return; }
    setShown([]);
    run(() => onSave(d.value));
  };

  return (
    <aside className="aside" aria-label={caddie ? t('editTitle') : t('addTitle')}>
      <div className="aside-head">
        <h2>{caddie ? t('editTitle') : t('addTitle')}</h2>
        <button type="button" className="icon" aria-label={t('close')} onClick={onClose}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <form className="form" onSubmit={e => { e.preventDefault(); submit(); }}>
        <label>{t('fName')}<input value={form.name} onChange={e => set('name', e.target.value)} maxLength={60} autoComplete="off" />{errs(['name'])}</label>
        <div className="row">
          <label className="narrow">{t('fNumber')}<input value={form.number} onChange={e => set('number', e.target.value)} inputMode="numeric" maxLength={3} />{errs(['number', 'number-taken'])}</label>
          <label>{t('fPhone')}<input value={form.phone} onChange={e => set('phone', e.target.value)} inputMode="tel" maxLength={16} autoComplete="off" />{errs(['phone'])}</label>
        </div>
        <div className="field">
          <span className="field-label">{t('fStatus')}</span>
          <div className="pills" role="group" aria-label={t('fStatus')}>
            <button type="button" aria-pressed={form.working} onClick={() => set('working', true)}>{t('rosterWorking')}</button>
            <button type="button" aria-pressed={!form.working} onClick={() => set('working', false)}>{t('rosterOff')}</button>
          </div>
        </div>
        <div className="field">
          <span className="field-label">{t('fDays')}</span>
          <div className="weekdays" role="group" aria-label={t('fDays')}>
            {[...form.days].map((d, i) => (
              <button key={i} type="button" aria-pressed={d === '1'}
                onClick={() => set('days', form.days.slice(0, i) + (d === '1' ? '0' : '1') + form.days.slice(i + 1))}>{t(weekdayKey(i))}</button>
            ))}
          </div>
          {errs(['days'])}
        </div>
        <label>{t('fNote')}<textarea rows={3} value={form.note} onChange={e => set('note', e.target.value)} maxLength={500} />{errs(['note'])}</label>
        <div className="aside-foot">
          {error ? <p className="error" role="alert">{error}</p> : null}
          <button type="submit" disabled={busy}>{busy ? t('saving') : t('save')}</button>
          {onRemove ? (asking ? (
            <>
              <p className="muted">{t('removeAsk', { name: caddie?.name ?? '' })}</p>
              <button type="button" className="danger" disabled={busy} onClick={() => run(onRemove)}>{t('removeConfirm')}</button>
            </>
          ) : <button type="button" className="danger-outline" disabled={busy} onClick={() => setAsking(true)}>{t('removeCaddie')}</button>) : null}
        </div>
      </form>
    </aside>
  );
}
