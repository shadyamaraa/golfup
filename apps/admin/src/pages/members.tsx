// «Гишүүд, эрх»: every member, their role and status, searched and cut by
// role and by status (src/model/members.ts). Read only for now: a role or a
// status is still changed on V1's admin page.
import { useEffect, useMemo, useState } from 'react';
import { onMembers } from '../data/members';
import { t } from '../i18n';
import { memberRows, membersTable, roleWord, type MemberRow, type RoleFilter, type StatusFilter } from '../model/members';

export function MembersPage() {
  const [rows, setRows] = useState<MemberRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<RoleFilter>('all');
  const [status, setStatus] = useState<StatusFilter>('all');

  useEffect(() => onMembers(raw => { setRows(memberRows(raw)); setFailed(false); }, () => setFailed(true)), []);
  const table = useMemo(() => (rows ? membersTable(rows, { query, role, status, t }) : null), [rows, query, role, status]);

  return (
    <>
      <div className="head">
        <h1 className="title">{t('membersTitle')}</h1>
        {table ? <span className="count">{t('membersCount', { n: table.counts.all })}</span> : null}
      </div>
      <p className="muted">{t('membersReadOnly')}</p>
      {failed ? <p className="error" role="alert">{t('readFailed')}</p> : null}
      {!table ? (failed ? null : <p className="muted">{t('loading')}</p>) : (
        <section className="card">
          <div className="filters">
            <input type="search" aria-label={t('search')} placeholder={t('search')} value={query} onChange={e => setQuery(e.target.value)} maxLength={80} />
            <Pills
              label={t('filterRole')} value={role} onChange={setRole}
              options={[
                ['all', `${t('all')} ${table.counts.all}`], ['admin', `${t('roleAdmin')} ${table.counts.admin}`],
                ['marshal', `${t('roleMarshal')} ${table.counts.marshal}`], ['user', `${t('roleUser')} ${table.counts.user}`],
              ]}
            />
            <Pills
              label={t('filterStatus')} value={status} onChange={setStatus}
              options={[['all', t('all')], ['active', `${t('statusActive')} ${table.counts.active}`], ['hold', `${t('statusHold')} ${table.counts.hold}`]]}
            />
          </div>
          <div className="scroll">
            <table>
              <thead><tr>
                <th scope="col">{t('colName')}</th><th scope="col">{t('colRole')}</th><th scope="col">{t('colStatus')}</th>
                <th scope="col">{t('colGhin')}</th><th scope="col">{t('colJoined')}</th><th scope="col">{t('colId')}</th>
              </tr></thead>
              <tbody>
                {table.rows.map(r => (
                  <tr key={r.id} className={r.status === 'hold' ? 'held' : undefined}>
                    <td className="strong">{r.name}</td>
                    <td>{r.role === 'user' ? roleWord(r.role, t) : <span className={`badge ${r.role}`}>{roleWord(r.role, t)}</span>}</td>
                    <td>{r.status === 'hold' ? <span className="badge hold">{t('statusHold')}</span> : t('statusActive')}</td>
                    <td className="num">{r.ghin}</td>
                    <td className="num">{r.joined}</td>
                    <td className="quiet">{r.id}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {table.rows.length === 0 ? <p className="muted pad">{t('noneFound')}</p> : null}
          </div>
        </section>
      )}
    </>
  );
}

function Pills<V extends string>({ label, value, options, onChange }: {
  label: string; value: V; options: [V, string][]; onChange: (v: V) => void;
}) {
  return (
    <div className="pills" role="group" aria-label={label}>
      {options.map(([v, words]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{words}</button>
      ))}
    </div>
  );
}
