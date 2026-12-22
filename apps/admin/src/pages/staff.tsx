// «Клубын ажилтан» (#/staff, an admin's): who is a club's own staff. So far
// that is a club's caddie master, who signs in to the console with the phone
// and password they use for UBGolf and works on that club's caddies alone.
// The list is clubStaff/ with each member's name and the admin who named
// them; «+ Ажилтан нэмэх» opens the form on the right: find the member,
// choose the club and the role. REAL writes (src/data/staff.ts): a role
// given or taken away opens or shuts the club's caddies to that member at
// once.
import { useEffect, useMemo, useState } from 'react';
import { onMembers } from '../data/members';
import type { Member } from '../data/session';
import { addStaff, onStaff, removeStaff } from '../data/staff';
import { getLang, t, type Key } from '../i18n';
import { sortedBy } from '../model/list';
import { Dialog } from '../ui/dialog';
import { SortTh, useSort } from '../ui/list';
import { memberRows, type MemberRow } from '../model/members';
import {
  CLUBS, STAFF_ROLES, memberChoices, staffDraft, staffRows,
  type StaffProblem, type StaffRole, type StaffRow,
} from '../model/staff';

const PROBLEM: Record<StaffProblem, Key> = {
  member: 'staffErrMember', held: 'staffErrHeld', club: 'staffErrClub', role: 'staffErrRole', taken: 'staffErrTaken',
};
const ROLE_WORD: Record<StaffRole, Key> = { caddieMaster: 'roleCaddieMaster' };

/** The page's word for a failed read or write: the rules' refusal is told apart. */
function failWord(e: unknown): string {
  const code = (e as { code?: unknown })?.code;
  const msg = String((e as { message?: unknown })?.message ?? '');
  return code === 'PERMISSION_DENIED' || /permission/i.test(msg) ? t('staffNoRules') : t('saveFailed');
}

const rowKey = (r: StaffRow) => `${r.member}/${r.club}/${r.role}`;

export function StaffPage({ member }: { member: Member }) {
  const [raw, setRaw] = useState<unknown>(undefined);
  const [members, setMembers] = useState<MemberRow[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [asking, setAsking] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => onStaff(setRaw, e => setFailed(failWord(e))), []);
  useEffect(() => onMembers(r => setMembers(memberRows(r)), () => setFailed(t('staffMembersFailed'))), []);
  const rows = useMemo(() => (raw !== undefined && members ? staffRows(raw, members) : null), [raw, members]);
  const { sort, onSort } = useSort<'name' | 'clubName' | 'role' | 'since'>();

  const takeAway = async (r: StaffRow) => {
    const key = rowKey(r);
    setBusy(key); setError(null);
    try { await removeStaff(r.member, r.club, r.role); setAsking(null); } catch (e) { setError(failWord(e)); } finally { setBusy(null); }
  };

  return (
    <div className="with-aside">
      <div className="page-body">
        <div className="head">
          <h1 className="title">{t('staffTitle')}</h1>
          {rows ? <span className="count">{t('staffCount', { n: rows.length })}</span> : null}
          <span className="spacer" />
          <button type="button" onClick={() => setAdding(true)} disabled={!rows}>{t('staffAdd')}</button>
        </div>
        <p className="muted">{t('staffLead')}</p>
        {failed ? <p className="error" role="alert">{failed}</p> : null}
        {error ? <p className="error" role="alert">{error}</p> : null}
        {!rows ? (failed ? null : <p className="muted">{t('loading')}</p>) : (
          <section className="card">
            <div className="scroll">
              <table className="staff">
                <thead><tr>
                  <SortTh by="name" sort={sort} onSort={onSort}>{t('colMember')}</SortTh><SortTh by="clubName" sort={sort} onSort={onSort}>{t('club')}</SortTh>
                  <SortTh by="role" sort={sort} onSort={onSort}>{t('colRole')}</SortTh><SortTh by="since" sort={sort} onSort={onSort}>{t('colSince')}</SortTh><th scope="col"><span className="sr">{t('staffRemove')}</span></th>
                </tr></thead>
                <tbody>
                  {sortedBy(rows, sort, (r, by) => r[by], getLang()).map(r => {
                    const key = rowKey(r);
                    return (
                      <tr key={key} className={r.missing || r.held ? 'held' : undefined}>
                        <td className="strong">
                          {r.name}
                          {r.missing ? <span className="badge hold">{t('staffMissing')}</span> : r.held ? <span className="badge hold">{t('statusHold')}</span> : null}
                        </td>
                        <td>{r.clubName}</td>
                        <td className="num">{t(ROLE_WORD[r.role])}</td>
                        <td className="num">{r.since}{r.by ? <span className="quiet"> · {r.by}</span> : null}</td>
                        <td className="act">
                          {asking === key ? (
                            <span className="ask">
                              <button type="button" className="danger" disabled={busy === key} onClick={() => takeAway(r)}>{t('removeConfirm')}</button>
                              <button type="button" className="secondary" disabled={busy === key} onClick={() => setAsking(null)}>{t('staffKeep')}</button>
                            </span>
                          ) : (
                            <button type="button" className="secondary" aria-label={t('staffRemoveLabel', { name: r.name, club: r.clubName })}
                              onClick={() => { setAsking(key); setError(null); }}>{t('staffRemove')}</button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {rows.length === 0 ? <p className="muted pad">{t('staffEmpty')}</p> : null}
            </div>
          </section>
        )}
      </div>
      {adding && rows && members ? (
        <Dialog label={t('staffAddTitle')} onClose={() => setAdding(false)}>
          <StaffPanel rows={rows} members={members} by={member.id} onClose={() => setAdding(false)} />
        </Dialog>
      ) : null}
    </div>
  );
}

function StaffPanel({ rows, members, by, onClose }: {
  rows: StaffRow[]; members: MemberRow[]; by: string; onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<MemberRow | null>(null);
  const [club, setClub] = useState(CLUBS[0]?.key ?? '');
  const [role, setRole] = useState<StaffRole>(STAFF_ROLES[0]);
  const [problem, setProblem] = useState<StaffProblem | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const choices = useMemo(() => memberChoices(members, query), [members, query]);

  const submit = async () => {
    const d = staffDraft({ member: picked?.id ?? '', club, role }, rows, members);
    if (!d.ok) { setProblem(d.problem); return; }
    setProblem(null); setBusy(true); setError(null);
    try { await addStaff(d.value.member, d.value.club, d.value.role, by); onClose(); } catch (e) { setError(failWord(e)); } finally { setBusy(false); }
  };
  const about = (m: MemberRow) => [m.ghin ? `GHIN ${m.ghin}` : '', m.joined ? t('staffJoined', { d: m.joined }) : ''].filter(Boolean).join(' · ');

  return (
    <aside className="aside" aria-label={t('staffAddTitle')}>
      <div className="aside-head">
        <h2>{t('staffAddTitle')}</h2>
        <button type="button" className="icon" aria-label={t('close')} onClick={onClose}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <form className="form" onSubmit={e => { e.preventDefault(); submit(); }}>
        {picked ? (
          <div className="field">
            <span className="field-label">{t('colMember')}</span>
            <div className="picked">
              <span className="two"><span className="strong">{picked.name}</span>{about(picked) ? <span className="quiet">{about(picked)}</span> : null}</span>
              <button type="button" className="link" onClick={() => { setPicked(null); setProblem(null); }}>{t('change')}</button>
            </div>
          </div>
        ) : (
          <div className="field">
            <label>{t('staffFind')}
              <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={t('staffFindHint')} maxLength={60} autoComplete="off" />
            </label>
            {choices.length ? (
              <div className="choices">
                {choices.map(m => (
                  <button key={m.id} type="button" className="pick" onClick={() => { setPicked(m); setProblem(null); }}>
                    <span className="two"><span className="strong">{m.name}</span>{about(m) ? <span className="quiet">{about(m)}</span> : null}</span>
                  </button>
                ))}
              </div>
            ) : query.trim() ? <p className="muted">{t('staffNoMatch')}</p> : null}
          </div>
        )}
        {problem === 'member' || problem === 'held' ? <span className="error">{t(PROBLEM[problem])}</span> : null}
        <label>{t('club')}
          <select value={club} onChange={e => { setClub(e.target.value); setProblem(null); }}>
            {CLUBS.map(c => <option key={c.key} value={c.key}>{c.name}</option>)}
          </select>
        </label>
        <label>{t('colRole')}
          <select value={role} onChange={e => { setRole(e.target.value as StaffRole); setProblem(null); }}>
            {STAFF_ROLES.map(r => <option key={r} value={r}>{t(ROLE_WORD[r])}</option>)}
          </select>
        </label>
        <div className="note"><span className="strong">{t(ROLE_WORD[role])}</span><span>{t('staffCaddieMasterNote')}</span></div>
        <div className="aside-foot">
          {problem && problem !== 'member' && problem !== 'held' ? <p className="error" role="alert">{t(PROBLEM[problem])}</p> : null}
          {error ? <p className="error" role="alert">{error}</p> : null}
          <button type="submit" disabled={busy}>{busy ? t('saving') : t('staffAddSave')}</button>
        </div>
      </form>
    </aside>
  );
}
