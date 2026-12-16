// «Гишүүд, эрх» (#/members, an admin's): every member, their role and
// status, searched and cut by role and by status (src/model/members.ts).
// The list is users/ as it stands, kept up to date while the page is open.
// «Солих» in a row opens that member's panel on the right: the role and
// the status, each changed by itself and asked about once before it is
// stored.
//
// This page WRITES (src/data/members.ts): a role opens or shuts the console
// and V1's admin page to a member, and a member on hold cannot sign in; the
// console closes on them at once. A change is stored only where the word is
// still what the panel showed when it was chosen; where another admin
// changed it meanwhile nothing is stored, and the list shows what stands
// there now. Nobody changes their own role or status here.
//
// With no connection the database neither answers nor refuses: a change
// waits for it (src/data/change.ts), and the panel says so once it has
// waited a while.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { changeMember, onMembers, type MemberChanged } from '../data/members';
import type { Member } from '../data/session';
import { getLang, t, type Key } from '../i18n';
import {
  ROLES, STATUSES, memberChange, memberRows, membersTable, roleWord, statusWord,
  type MemberChange, type MemberField, type MemberRow, type Role, type RoleFilter, type Status, type StatusFilter,
} from '../model/members';
import { sortedBy } from '../model/list';
import { ifSeen } from '../model/news';
import { SortTh, useSort } from '../ui/list';
import { SLOW_MS, held, keyboardAt, useFocusOn } from '../ui/write';

/** The member in the panel: who, under what name when it was opened, and the button that opened it. */
type Open = { id: string; name: string; from: string };
/** What the last change came to: stored, left alone because the word had been changed meanwhile, the member gone, lost on its way, or refused by the database's rules. */
type Said = { id: string; name: string; field: MemberField; came: MemberChanged | 'failed' | 'denied' };

const ROLE_NOTE: Record<Role, Key> = { user: 'mbRoleUserNote', marshal: 'mbRoleMarshalNote', admin: 'mbRoleAdminNote' };
const STATUS_NOTE: Record<Status, Key> = { active: 'mbStatusActiveNote', hold: 'mbStatusHoldNote' };

/** Was a change refused by the database's rules, rather than lost on its way. */
const denied = (e: unknown) => /permission/i.test(`${String((e as { code?: unknown } | null)?.code ?? '')} ${String((e as { message?: unknown } | null)?.message ?? '')}`);

/** What an answer says, by itself: in the panel of the member it is about. */
function answerWords(came: Said['came']): string {
  return came === 'stored' ? t('saved') : came === 'changed' ? t('recordChanged') : came === 'denied' ? t('mbNoRight') : t('saveFailed');
}

export function MembersPage({ member }: { member: Member }) {
  const [rows, setRows] = useState<MemberRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<RoleFilter>('all');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [open, setOpen] = useState<Open | null>(null);
  // The change the panel asks about, and the one that is on its way.
  const [asking, setAsking] = useState<MemberChange | null>(null);
  const [writing, setWriting] = useState<MemberChange | null>(null);
  const [said, setSaid] = useState<Said | null>(null);
  // An answer that comes after the page has closed is nobody's.
  const alive = useRef(true);
  // The list as it was last told: an answer looks there for whom it is about.
  const listed = useRef<MemberRow[]>([]);
  const id = useId();
  const titleId = `${id}-title`;
  const panelId = `${id}-panel`;
  const changeIdOf = (key: string) => `${id}-change-${key}`;
  const pillIdOf = (field: MemberField, word: string) => `${id}-${field}-${word}`;
  const focusOn = useFocusOn();

  useEffect(() => onMembers((raw) => {
    const now = memberRows(raw);
    listed.current = now;
    setRows(now);
    setFailed(false);
  }, () => setFailed(true)), []);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const table = useMemo(() => (rows ? membersTable(rows, { query, role, status, t }) : null), [rows, query, role, status]);
  const { sort, onSort } = useSort<'name' | 'role' | 'status' | 'ghin' | 'joined' | 'id'>();

  // The member in the panel, as the list has them now.
  const one = open && rows ? rows.find(r => r.id === open.id) ?? null : null;
  // No longer listed: the panel closes over them, and the page says so.
  useEffect(() => {
    if (!open || !rows || one) return;
    setOpen(null);
    setAsking(null);
    setSaid(s => ({ id: open.id, name: open.name, field: s?.id === open.id ? s.field : 'role', came: 'gone' }));
    // The keyboard stood in the panel that is gone.
    if (document.activeElement === null || document.activeElement === document.body) focusOn(titleId);
  }, [open, rows, one]);

  // One change at a time, and none on a list that could not be read.
  const locked = writing !== null || failed;
  // No answer for a while: there is most likely no connection.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (!writing) return undefined;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, [writing]);

  const show = (r: MemberRow) => { setOpen({ id: r.id, name: r.name, from: changeIdOf(r.id) }); setAsking(null); setSaid(null); };
  const close = () => { if (open) focusOn(open.from); setOpen(null); setAsking(null); };
  /** A word chosen in the panel: the question about it, or none where it is what the member reads as already. */
  const choose = (field: MemberField, to: Role | Status) => {
    if (!one || locked) return;
    const d = memberChange(one, member.id, field, to);
    setSaid(null);
    setAsking(d.ok ? d.change : null);
  };
  const cancel = () => { if (asking) focusOn(pillIdOf(asking.field, asking.next)); setAsking(null); };
  /**
   * The question answered with yes: the change is asked of the database, on
   * the word the panel showed when it was chosen. A refusal changes nothing:
   * the question stays open.
   */
  const confirm = () => {
    if (!asking || !one || one.id !== asking.id || locked) return;
    const doing = asking;
    const name = one.name;
    const still = keyboardAt();
    setWriting(doing);
    setSaid(null);
    // Whatever the answer, a member who is no longer listed is gone: the list may tell of it before the answer or after.
    const isListed = () => listed.current.some(r => r.id === doing.id);
    changeMember(member.id, doing.id, doing.field, ifSeen(doing.seen, doing.next)).then(
      (answer) => {
        if (!alive.current) return;
        const came = isListed() ? answer : 'gone';
        setWriting(null);
        setAsking(a => (a === doing ? null : a));
        setSaid({ id: doing.id, name, field: doing.field, came });
        if (came === 'gone') setOpen(o => (o?.id === doing.id ? null : o));
        // The question is gone from the page, and the keyboard with it, unless somebody has moved it meanwhile.
        if (still()) focusOn(came === 'stored' ? pillIdOf(doing.field, doing.next) : came === 'gone' ? titleId : panelId);
      },
      (e) => {
        if (!alive.current) return;
        setWriting(null);
        setSaid({ id: doing.id, name, field: doing.field, came: !isListed() ? 'gone' : denied(e) ? 'denied' : 'failed' });
      },
    );
  };

  const panel = failed ? null : one;
  // An answer about the member in the panel is said there; any other, here.
  const here = said !== null && (said.came === 'gone' || panel?.id !== said.id) ? said : null;

  return (
    <div className="with-aside">
      <div className="page-body">
        <div className="head">
          <h1 className="title" id={titleId} tabIndex={-1}>{t('membersTitle')}</h1>
          {table ? <span className="count">{t('membersCount', { n: table.counts.all })}</span> : null}
        </div>
        <div className="lead">
          <p className="muted">{t('membersLead')}</p>
          <p className="said" role="status">{here?.came === 'stored' ? `${here.name}: ${t('saved')}` : ''}</p>
        </div>
        {failed ? <p className="error" role="alert">{t('readFailed')}</p> : null}
        {here && here.came !== 'stored' ? <p className="error" role="alert">{here.came === 'gone' ? t('mbGone', { name: here.name }) : `${here.name}: ${answerWords(here.came)}`}</p> : null}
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
              <table className="members">
                <thead><tr>
                  <SortTh by="name" sort={sort} onSort={onSort}>{t('colName')}</SortTh><SortTh by="role" sort={sort} onSort={onSort}>{t('colRole')}</SortTh>
                  <SortTh by="status" sort={sort} onSort={onSort}>{t('colStatus')}</SortTh><SortTh by="ghin" sort={sort} onSort={onSort}>{t('colGhin')}</SortTh>
                  <SortTh by="joined" sort={sort} onSort={onSort}>{t('colJoined')}</SortTh><SortTh by="id" sort={sort} onSort={onSort}>{t('colId')}</SortTh>
                  <th scope="col"><span className="sr">{t('change')}</span></th>
                </tr></thead>
                <tbody>
                  {sortedBy(table.rows, sort, (r, by) => r[by], getLang()).map(r => (
                    <tr key={r.id} className={[panel?.id === r.id ? 'on' : '', r.status === 'hold' ? 'held' : ''].filter(Boolean).join(' ') || undefined}>
                      <td className="strong">{r.name}{r.id === member.id ? <span className="badge">{t('mbYou')}</span> : null}</td>
                      <td>{r.role === 'user' ? roleWord(r.role, t) : <span className={`badge ${r.role}`}>{roleWord(r.role, t)}</span>}</td>
                      <td>{r.status === 'hold' ? <span className="badge hold">{t('statusHold')}</span> : t('statusActive')}</td>
                      <td className="num">{r.ghin}</td>
                      <td className="num">{r.joined}</td>
                      <td className="quiet">{r.id}</td>
                      <td className="act">
                        {/* While a change is on its way the button does nothing, but is not disabled: the keyboard comes back to it when the panel is closed meanwhile. */}
                        <button id={changeIdOf(r.id)} type="button" className="secondary" disabled={failed} aria-disabled={writing !== null || undefined} aria-label={t('mbChangeLabel', { name: r.name })} onClick={() => { if (!locked) show(r); }}>{t('change')}</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {table.rows.length === 0 ? <p className="muted pad">{t('noneFound')}</p> : null}
            </div>
          </section>
        )}
      </div>
      {panel ? (
        <MemberPanel
          key={panel.id} row={panel} self={panel.id === member.id} locked={locked} asking={asking?.id === panel.id ? asking : null} writing={writing}
          said={said !== null && here === null ? said : null} slow={slow} headingId={panelId} pillIdOf={pillIdOf}
          onChoose={choose} onConfirm={confirm} onCancel={cancel} onClose={close}
        />
      ) : null}
    </div>
  );
}

/**
 * A member's panel: who it is, and the two words that are changed here,
 * each with its choices. The one the member reads as is marked; another one
 * pressed asks first, with what that word means, and is stored at «Тийм,
 * солих». The signed-in admin's own panel changes nothing.
 */
function MemberPanel({ row, self, locked, asking, writing, said, slow, headingId, pillIdOf, onChoose, onConfirm, onCancel, onClose }: {
  row: MemberRow; self: boolean; locked: boolean; asking: MemberChange | null; writing: MemberChange | null; said: Said | null; slow: boolean;
  headingId: string; pillIdOf: (field: MemberField, word: string) => string;
  onChoose: (field: MemberField, to: Role | Status) => void; onConfirm: () => void; onCancel: () => void; onClose: () => void;
}) {
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  // The panel takes the keyboard as it opens: on a narrow screen it stands under the list, and is brought into view so.
  useEffect(() => { heading.current?.focus(); }, []);
  const about = [row.ghin ? `GHIN ${row.ghin}` : '', row.id].filter(Boolean).join(' · ');
  const busy = writing !== null && writing === asking;

  const field = (name: MemberField, label: string, choices: [Role | Status, string][], now: Role | Status) => {
    const mine = asking?.field === name ? asking : null;
    const answer = said?.field === name ? said : null;
    return (
      <div className="field">
        <div className="field-head">
          <span className="field-label" id={`${id}-${name}`}>{label}</span>
          <span className="said" role="status">{answer?.came === 'stored' ? t('saved') : ''}</span>
        </div>
        <div className="pills" role="group" aria-labelledby={`${id}-${name}`} aria-describedby={self ? `${id}-self` : undefined}>
          {choices.map(([word, words]) => (
            <button key={word} id={pillIdOf(name, word)} type="button" aria-pressed={word === now} disabled={self || locked} onClick={() => onChoose(name, word)}>{words}</button>
          ))}
        </div>
        {mine ? (
          <div className="note question">
            <span className="strong">{t(mine.field === 'role' ? 'mbAskRole' : 'mbAskStatus', { name: row.name, to: mine.field === 'role' ? roleWord(mine.next, t) : statusWord(mine.next, t) })}</span>
            <span>{t(mine.field === 'role' ? ROLE_NOTE[mine.next] : STATUS_NOTE[mine.next])}</span>
            {mine.field === 'status' && mine.next === 'hold' && row.role !== 'user' ? <span>{t('mbHoldKeepsRole', { role: roleWord(row.role, t), user: t('roleUser') })}</span> : null}
            <span className="ask">
              <button type="button" {...held(locked, busy)} onClick={onConfirm}>{busy ? t('saving') : t('mbYes')}</button>
              <button type="button" className="secondary" autoFocus disabled={busy} onClick={onCancel}>{t('cancel')}</button>
            </span>
            <span className="quiet" role="status">{busy && slow ? t('slowSave') : ''}</span>
          </div>
        ) : null}
        {answer && answer.came !== 'stored' ? <p className="error" role="alert">{answerWords(answer.came)}</p> : null}
      </div>
    );
  };

  return (
    <aside className="aside member" aria-label={`${t('mbPanelTitle')}: ${row.name}`}>
      <div className="aside-head">
        <h2 id={headingId} ref={heading} tabIndex={-1}>{t('mbPanelTitle')}</h2>
        <button type="button" className="icon" aria-label={t('close')} onClick={onClose}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <div className="picked">
        <span className="two"><span className="strong">{row.name}</span><span className="quiet">{about}</span></span>
      </div>
      {self ? <p id={`${id}-self`} className="note">{t('mbSelf')}</p> : null}
      {field('role', t('colRole'), ROLES.map(r => [r, roleWord(r, t)]), row.role)}
      {field('status', t('colStatus'), STATUSES.map(s => [s, statusWord(s, t)]), row.status)}
    </aside>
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
