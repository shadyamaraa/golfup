// A tournament's page, «Тоглогчид»: a stroke event's players with their
// handicaps, divisions and whether they are out, and the teams made of them
// where it is played by teams; a cup's two teams with theirs; a singles
// draw's players (V1: src/roster-admin.js, strokeplay-admin.js,
// matchplay-admin.js).
//
// A handicap is entered by hand, or left out: the console works none out.
// What GHIN last gave as a member's index stands beside the name to go by.
import { useState } from 'react';
import { TEAM_COLORS } from '@ubgolf/core/matchplay';
import { isTeamEntry, tnHasDivisions, tnIsTeam, tnOneBall, tnTeamSize } from '@ubgolf/core/strokeplay';
import { isGender } from '@ubgolf/core/gender';
import { getLang, t } from '../i18n';
import { found, sortedBy } from '../model/list';
import {
  addGuest, addMember, flightOf, makeTeam, peopleOf, removePlayer, teamName, type Player, type Side,
} from '../model/tournament-draft';
import type { Person } from '../model/tournaments';
import { SortTh, useSort } from '../ui/list';
import type { Part } from './tournament-edit';
import { HcpField, Labelled, MemberFind, PictureField, TEAM_LOGO, indexWord } from './tournament-parts';

const STATUSES = ['', 'WD', 'DQ'];
/** How long a list is before it is worth searching. */
const LONG = 12;

export function PlayersTab(part: Part) {
  const { d } = part;
  if (d.kind === 'ryder') return <div className="wide-cols"><CupTeam {...part} side="a" /><CupTeam {...part} side="b" /><Teamless {...part} /></div>;
  return (
    <>
      <Roster {...part} />
      {d.kind === 'stroke' && tnIsTeam(d.top) ? <Teams {...part} /> : null}
    </>
  );
}

function StatusSelect({ of, value, onChange }: { of: string; value: string | undefined; onChange: (v: string) => void }) {
  const now = value ?? '';
  return (
    <select aria-label={`${of}: ${t('tnPlayerStatus')}`} value={now} onChange={e => onChange(e.target.value)}>
      {[...new Set([...STATUSES, now])].map(s => <option key={s} value={s}>{s || '—'}</option>)}
    </select>
  );
}
function DivisionSelect({ of, value, none, onChange }: { of: string; value: string | undefined; none: string; onChange: (v: string | undefined) => void }) {
  return (
    <select aria-label={`${of}: ${t('tnDivisions')}`} value={value ?? ''} onChange={e => onChange(e.target.value || undefined)}>
      <option value="">{none}</option><option value="male">{t('tnMale')}</option><option value="female">{t('tnFemale')}</option>
    </select>
  );
}

/** Everybody a stroke event or a singles draw has. */
function Roster({ d, people, change, locked }: Part) {
  const [query, setQuery] = useState('');
  const [asking, setAsking] = useState(false);
  const { sort, onSort } = useSort<'name' | 'hcp' | 'division' | 'added'>();
  const stroke = d.kind === 'stroke';
  const divided = stroke && tnHasDivisions(d.top);
  const teams = stroke && tnIsTeam(d.top);
  const all = Object.entries(peopleOf(d)).filter(([, p]) => !isTeamEntry(p)).map(([pid, p]) => ({ pid, p }));
  const rows = sortedBy(
    all.filter(({ p }) => found(query, p.name)), sort ?? { by: 'name', dir: 'asc' },
    ({ p }, by) => (by === 'name' ? p.name : by === 'hcp' ? p.hcp : by === 'division' ? p.division : p.addedAt), getLang(),
  );
  const taken = (id: string) => !!peopleOf(d)[id] || all.some(({ p }) => p.userId === id);
  const rest = (people.list ?? []).filter(p => p.status === 'active' && !taken(p.id));
  const undivided = divided ? all.filter(({ p }) => !isGender(p.division) && isGender(people.byId.get(p.userId ?? '')?.gender)) : [];
  const set = (pid: string, patch: Partial<Player>) => change((x) => { Object.assign(peopleOf(x)[pid], patch); });
  const teamOf = new Map(teams ? Object.values(d.players).filter(isTeamEntry).flatMap(tm => Object.keys(tm.members ?? {}).map(m => [m, tm.name] as const)) : []);
  const rounds = Array.from({ length: stroke ? d.top.rounds : 0 }, (_, i) => i + 1).filter(r => d.flights[r]);
  return (
    <section className="card" aria-labelledby="tn-roster">
      <div className="head tools">
        <h2 id="tn-roster">{t('tnTabPlayers')}</h2><span className="count">{all.length}</span>
        <span className="spacer" />
        {undivided.length ? <button type="button" className="secondary" onClick={() => change((x) => { for (const { pid, p } of undivided) x.players[pid].division = people.byId.get(p.userId!)!.gender!; })}>{t('tnDivisionsFill', { n: undivided.length })}</button> : null}
        {stroke && rest.length ? (asking ? (
          <span className="ask">
            <button type="button" onClick={() => { const now = Date.now(); change((x) => { for (const p of rest) addMember(x, p, now); }); setAsking(false); }}>{t('tnAddAllYes', { n: rest.length })}</button>
            <button type="button" className="secondary" autoFocus onClick={() => setAsking(false)}>{t('cancel')}</button>
          </span>
        ) : <button type="button" className="secondary" onClick={() => setAsking(true)}>{t('tnAddAll')}</button>) : null}
      </div>
      <div className="filters">
        <MemberFind people={people} taken={taken} label={t('tnAddPlayer')} disabled={locked}
          onPick={(p: Person) => change(x => addMember(x, p, Date.now()))} onGuest={stroke ? name => change((x) => { addGuest(x, name, Date.now()); }) : undefined} />
        {all.length > LONG ? <input type="search" aria-label={t('findInList')} placeholder={t('findInList')} value={query} maxLength={80} onChange={e => setQuery(e.target.value)} /> : null}
      </div>
      {all.length === 0 ? <p className="muted pad">{t('tnNoPlayers')}</p> : (
        <div className="scroll">
          <table className="tn-roster">
            <thead><tr>
              <th scope="col" className="r">№</th>
              <SortTh by="name" sort={sort} onSort={onSort}>{t('tnPlayerName')}</SortTh>
              <SortTh by="hcp" sort={sort} onSort={onSort}>HCP</SortTh>
              {divided ? <SortTh by="division" sort={sort} onSort={onSort}>{t('tnDivisions')}</SortTh> : null}
              {teams ? <th scope="col">{t('tnTeam')}</th> : null}
              {!teams ? rounds.map(r => <th key={r} scope="col">R{r}</th>) : null}
              {stroke ? <th scope="col">{t('tnPlayerStatus')}</th> : null}
              <SortTh by="added" sort={sort} onSort={onSort}>{t('colAdded')}</SortTh>
              <th scope="col"><span className="sr">{t('tnTakeOff')}</span></th>
            </tr></thead>
            <tbody>
              {rows.map(({ pid, p }, i) => (
                <tr key={pid} className={p.status ? 'held' : undefined}>
                  <td className="r quiet">{i + 1}</td>
                  <td className="strong"><span className="words">{p.name}</span>{p.userId ? <span className="quiet tn-index">{indexWord(people.byId.get(p.userId))}</span> : <span className="badge">{t('tnGuest')}</span>}</td>
                  <td><HcpField label={`${p.name}: HCP`} value={p.hcp} onChange={hcp => set(pid, { hcp })} /></td>
                  {divided ? <td><DivisionSelect of={p.name} value={p.division} none={t('tnDivisionUnset')} onChange={division => set(pid, { division })} /></td> : null}
                  {teams ? <td>{teamOf.get(pid) ?? <span className="quiet">—</span>}</td> : null}
                  {!teams ? rounds.map(r => { const f = flightOf(d, r, pid); return <td key={r} className="num">{f ? t('tnFlightN', { n: f.number }) : <span className="quiet">—</span>}</td>; }) : null}
                  {stroke ? <td><StatusSelect of={p.name} value={p.status} onChange={status => set(pid, { status })} /></td> : null}
                  <td className="num quiet">{addedWord(p.addedAt)}</td>
                  <td className="act"><button type="button" className="secondary" aria-label={`${p.name}: ${t('tnTakeOff')}`} onClick={() => change(x => removePlayer(x, pid))}>✕</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 ? <p className="muted pad">{t('nothingFound')}</p> : null}
        </div>
      )}
    </section>
  );
}
/** When somebody was put on the roster, in Ulaanbaatar's time: «12.24 19:30». */
function addedWord(at: number | undefined): string {
  if (!at || !(at > 0 && at < 8.64e15)) return '—';
  const s = new Date(at + 8 * 3600_000).toISOString();
  return `${s.slice(5, 7)}.${s.slice(8, 10)} ${s.slice(11, 16)}`;
}

/** The teams of a scramble, four-ball or foursomes: made of the players above. */
function Teams({ d, change }: Part) {
  const [picked, setPicked] = useState<string[]>([]);
  const [name, setName] = useState('');
  const size = tnTeamSize(d.top) as number;
  const oneBall = tnOneBall(d.top);
  const divided = tnHasDivisions(d.top);
  const teams = Object.entries(d.players).filter(([, p]) => isTeamEntry(p)).map(([key, p]) => ({ key, p, members: Object.keys(p.members ?? {}) }));
  const on = new Set(teams.flatMap(x => x.members));
  const free = Object.entries(d.players).filter(([pid, p]) => !isTeamEntry(p) && !on.has(pid)).sort((a, b) => a[1].name.localeCompare(b[1].name, 'mn'));
  // Somebody picked who has been put on a team or taken off since is not picked any more.
  const chosen = picked.filter(pid => free.some(([f]) => f === pid));
  const set = (key: string, patch: Partial<Player>) => change((x) => { Object.assign(x.players[key], patch); });
  const make = () => { change((x) => { makeTeam(x, chosen, name, Date.now()); }); setPicked([]); setName(''); };
  return (
    <section className="card" aria-labelledby="tn-teams">
      <div className="head"><h2 id="tn-teams">{t('tnTeams')}</h2><span className="count">{teams.length}</span></div>
      {free.length ? (
        <div className="tn-make">
          <p className="muted">{t('tnTeamPick', { n: size })}</p>
          <div className="chips" role="group" aria-label={t('tnTeamless')}>
            {free.map(([pid, p]) => {
              const is = chosen.includes(pid);
              return <button key={pid} type="button" className="tn-chip" aria-pressed={is} disabled={!is && chosen.length >= size} onClick={() => setPicked(is ? chosen.filter(x => x !== pid) : [...chosen, pid])}>{p.name}</button>;
            })}
          </div>
          <div className="row form-row">
            <Labelled word={t('tnTeamName')}><input value={name} maxLength={60} placeholder={chosen.length ? teamName(d, chosen) : ''} onChange={e => setName(e.target.value)} /></Labelled>
            <button type="button" disabled={chosen.length !== size} onClick={make}>{t('tnTeamMake')} {chosen.length}/{size}</button>
          </div>
        </div>
      ) : null}
      {teams.length === 0 ? <p className="muted pad">{t('tnNoTeams')}</p> : (
        <div className="scroll">
          <table className="tn-roster">
            <thead><tr>
              <th scope="col">{t('tnTeamName')}</th><th scope="col">{t('tnTabPlayers')}</th>{oneBall ? <th scope="col">{t('tnTeamHcp')}</th> : null}
              {divided ? <th scope="col">{t('tnDivisions')}</th> : null}<th scope="col">{t('tnPlayerStatus')}</th><th scope="col"><span className="sr">{t('tnTeamPart')}</span></th>
            </tr></thead>
            <tbody>
              {sortedBy(teams, { by: 'name', dir: 'asc' }, x => x.p.name).map(({ key, p, members }) => (
                <tr key={key} className={p.status ? 'held' : undefined}>
                  <td><input aria-label={`${p.name}: ${t('tnTeamName')}`} value={p.name} maxLength={60} onChange={e => set(key, { name: e.target.value })} /></td>
                  <td><span className="words">{members.map(m => d.players[m]?.name ?? m).join(', ')}</span>{members.length !== size ? <span className="badge warn">{t('tnTeamWrong', { n: size })}</span> : null}</td>
                  {oneBall ? <td><HcpField team label={`${p.name}: ${t('tnTeamHcp')}`} value={p.hcp} onChange={hcp => set(key, { hcp })} /></td> : null}
                  {divided ? <td><DivisionSelect of={p.name} value={p.division} none={t('tnDivisionAuto')} onChange={division => set(key, { division })} /></td> : null}
                  <td><StatusSelect of={p.name} value={p.status} onChange={status => set(key, { status })} /></td>
                  <td className="act"><button type="button" className="secondary" aria-label={`${p.name}: ${t('tnTeamPart')}`} onClick={() => change(x => removePlayer(x, key))}>{t('tnTeamPart')}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/** One of a cup's two teams: its name and colours, and who plays for it. */
function CupTeam({ d, people, change, locked, side }: Part & { side: Side }) {
  const team = d.teams[side] ?? { name: '', short: '', color: '', logo: null };
  const set = (patch: Partial<typeof team>) => change((x) => { x.teams[side] = { ...(x.teams[side] ?? team), ...patch }; });
  const list = Object.entries(d.roster).filter(([, p]) => p.teamId === side).sort((a, b) => a[1].name.localeCompare(b[1].name, 'mn'));
  const other: Side = side === 'a' ? 'b' : 'a';
  const color = /^#[0-9a-fA-F]{6}$/.test(team.color) ? team.color : (TEAM_COLORS as Record<Side, string>)[side];
  return (
    <section className="card form" aria-labelledby={`tn-team-${side}`} style={{ borderTop: `4px solid ${color}` }}>
      <div className="head"><h2 id={`tn-team-${side}`}>{t('tnTeamN', { n: side.toUpperCase() })}</h2><span className="count">{list.length}</span></div>
      <div className="row">
        <Labelled word={t('tnTeamName')}><input value={team.name} maxLength={60} onChange={e => set({ name: e.target.value })} /></Labelled>
        <Labelled word={t('tnShort')} className="price"><input value={team.short} maxLength={10} onChange={e => set({ short: e.target.value })} /></Labelled>
        <Labelled word={t('tnColor')} className="color"><input type="color" value={color} onChange={e => set({ color: e.target.value })} /></Labelled>
      </div>
      <PictureField word={t('tnLogo')} value={team.logo} bounds={TEAM_LOGO} onChange={logo => set({ logo })} />
      <MemberFind people={people} taken={id => !!d.roster[id]} label={t('tnAddPlayer')} disabled={locked} onPick={p => change(x => addMember(x, p, Date.now(), side))} />
      {list.length === 0 ? <p className="muted">{t('tnNoPlayers')}</p> : (
        <table className="tight tn-roster"><tbody>
          {list.map(([pid, p], i) => (
            <tr key={pid}>
              <td className="r quiet">{i + 1}</td>
              <td className="strong"><span className="words">{p.name}</span><span className="quiet tn-index">{indexWord(people.byId.get(p.userId ?? ''))}</span></td>
              <td className="act"><span className="ask">
                <button type="button" className="secondary" aria-label={`${p.name}: ${t('tnToOther')}`} title={t('tnToOther')} onClick={() => change((x) => { x.roster[pid].teamId = other; })}>⇄</button>
                <button type="button" className="secondary" aria-label={`${p.name}: ${t('tnTakeOff')}`} onClick={() => change(x => removePlayer(x, pid))}>✕</button>
              </span></td>
            </tr>
          ))}
        </tbody></table>
      )}
    </section>
  );
}

/** Whoever a cup's roster has under no team: a record made by hand. */
function Teamless({ d, change }: Part) {
  const list = Object.entries(d.roster).filter(([, p]) => p.teamId !== 'a' && p.teamId !== 'b');
  if (!list.length) return null;
  return (
    <section className="card" aria-labelledby="tn-teamless">
      <h2 id="tn-teamless">{t('tnTeamless')} · {list.length}</h2>
      <table className="tight"><tbody>
        {list.map(([pid, p]) => (
          <tr key={pid}><td className="strong">{p.name}</td><td className="act"><span className="ask">
            {(['a', 'b'] as Side[]).map(k => <button key={k} type="button" className="secondary" onClick={() => change((x) => { x.roster[pid].teamId = k; })}>{d.teams[k]?.short || d.teams[k]?.name || k.toUpperCase()}</button>)}
            <button type="button" className="secondary" aria-label={`${p.name}: ${t('tnTakeOff')}`} onClick={() => change(x => removePlayer(x, pid))}>✕</button>
          </span></td></tr>
        ))}
      </tbody></table>
    </section>
  );
}
