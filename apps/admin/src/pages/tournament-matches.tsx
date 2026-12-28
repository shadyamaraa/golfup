// A tournament's page, «Матч»: a cup's sessions with their matches, or a
// singles draw's list (V1: src/matchplay-admin.js). A session says when and
// how it is played; a match who meets whom, when, and who may enter it. A
// place in a match is chosen from the side's own team, without whoever plays
// in that session already.
//
// What is entered in a match, hole by hole, is the scorer's: this page shows
// that there is some, and never writes it.
import { useState } from 'react';
import {
  FORMATS, PLAYOFF_HOLES, SESSION_PLAYERS_REQUIRED, TEAM_KEYS, lineupIssues, matchState, mpOutcome, mpScoredRemovals, participation,
} from '@ubgolf/core/matchplay';
import { soundTournament } from '@ubgolf/core/tournament-record';
import { t, type Key } from '../i18n';
import {
  addMatch, addPlayoff, addSession, matchesOf, removeSession, sessionList, setFormat, setHoles, setMatchTime, setSide, sideSize,
  type Draft, type Match, type Session, type Side,
} from '../model/tournament-draft';
import type { Part } from './tournament-edit';
import { FORMAT_WORDS, MemberFind, NumberField } from './tournament-parts';

/** «1 дэх өдөр», «2 дахь өдөр»: the ending goes by the number as it is said. */
const dayWord = (n: number) => t([1, 4, 9].includes(n % 10) ? 'tnDayNFront' : 'tnDayN', { n });
type Issue = { kind: string; playerId?: string; matchId?: string; matches?: string[]; teamId?: Side; count?: number; required?: number };
const SIDES = TEAM_KEYS as Side[];
const teamWord = (d: Draft, k: Side) => d.teams[k]?.short || d.teams[k]?.name || k.toUpperCase();
const playerWord = (d: Draft, pid: string | undefined) => (pid ? d.roster[pid]?.name ?? pid : '');
/** The draft's matches with their empty places left out, as the rules read them. */
const played = (list: Match[]) => list.map(m => ({ ...m, players: { a: m.players.a.filter(Boolean), b: m.players.b.filter(Boolean) } }));

export function MatchesTab(part: Part) {
  const { d, raw, change } = part;
  const [asking, setAsking] = useState<string | null>(null);
  const live = (soundTournament(raw) as Record<string, any>).mp;
  // The matches somebody has entered a hole of.
  const scored = new Set((mpScoredRemovals(live, Object.keys(live?.matches ?? {})) as { id: string }[]).map(m => m.id));
  if (d.kind === 'match') {
    const list = matchesOf(d, '');
    return (
      <section className="card" aria-labelledby="tn-matches">
        <div className="head tools">
          <h2 id="tn-matches">{t('tnTabMatches')}</h2><span className="count">{list.length}</span><span className="spacer" />
          <button type="button" className="secondary" onClick={() => change((x) => { addMatch(x, ''); })}>+ {t('tnAddMatch')}</button>
        </div>
        {Object.keys(d.roster).length === 0 ? <p className="muted">{t('tnMatchNobody')}</p> : null}
        <MatchTable {...part} list={list} scored={scored} />
      </section>
    );
  }
  const sessions = sessionList(d);
  const drawn = sessions.some(s => s.playoff);
  const level = !drawn && (mpOutcome(live) as { needsPlayoff: boolean }).needsPlayoff;
  const took = participation(d.roster, played(Object.values(d.matches))) as Record<Side, { used: number; total: number; unused: string[] }>;
  return (
    <>
      {level ? (
        <div className="card tn-clash">
          <p className="strong">{t('tnLevel')}</p><p className="muted">{t('tnPlayoffHint', { holes: (PLAYOFF_HOLES as number[]).join(', ') })}</p>
          <div className="ask"><button type="button" onClick={() => change((x) => { addPlayoff(x); })}>{t('tnAddPlayoff')}</button></div>
        </div>
      ) : null}
      {sessions.length === 0 ? <p className="muted pad">{t('tnNoSessions')}</p> : null}
      {sessions.map((s) => {
        const list = matchesOf(d, s.id);
        const issues = lineupIssues(played(list), d.roster, { required: s.playoff ? 0 : SESSION_PLAYERS_REQUIRED }) as Issue[];
        const title = s.playoff ? t('tnPlayoff') : `${dayWord(s.day)} · ${t('tnSessionN', { n: s.number })}`;
        const set = (patch: Partial<Session>) => change((x) => { Object.assign(x.sessions[s.id], patch); });
        return (
          <section className="card" key={s.id} aria-label={title}>
            <div className="head tools">
              <h2>{title}</h2><span className="count">{t('tnMatchesN', { n: list.length })}</span>
              <span className="spacer" />
              {asking === s.id ? (
                <span className="ask">
                  <button type="button" className="danger" onClick={() => { change(x => removeSession(x, s.id)); setAsking(null); }}>{t('tnSessionYes', { n: list.length })}</button>
                  <button type="button" className="secondary" autoFocus onClick={() => setAsking(null)}>{t('cancel')}</button>
                </span>
              ) : <button type="button" className="danger-outline" aria-label={`${title}: ${t('delete')}`} onClick={() => { if (list.length) setAsking(s.id); else change(x => removeSession(x, s.id)); }}>{t('delete')}</button>}
            </div>
            <div className="tn-draw">
              <label className="small">{t('tnDay')}<NumberField value={s.day} most={1} onChange={n => set({ day: n || 1 })} /></label>
              <label className="small">{t('tnNumber')}<NumberField value={s.number} most={2} onChange={n => set({ number: n || 1 })} /></label>
              <label>{t('tnFormat')}<select value={s.format} onChange={e => change(x => setFormat(x, s.id, e.target.value))}>{(FORMATS as string[]).map(f => <option key={f} value={f}>{t(FORMAT_WORDS[f])}</option>)}{(FORMATS as string[]).includes(s.format) ? null : <option value={s.format}>{s.format || '—'}</option>}</select></label>
              <label>{t('tnFirstTee')}<input type="time" value={s.startTime} onChange={e => set({ startTime: e.target.value })} /></label>
              {s.playoff ? <label>{t('tnHolesPlayed')}<HolesField key={s.id} value={s.holeList ?? []} onChange={w => change(x => setHoles(x, s.id, w))} /></label> : null}
              <button type="button" className="secondary" onClick={() => change((x) => { addMatch(x, s.id); })}>+ {t('tnAddMatch')}</button>
            </div>
            <MatchTable {...part} list={list} scored={scored} />
            {list.length === 0 ? null : issues.length === 0 ? <p className="said">✓ {t('tnLineupOk')}</p> : (
              <details className="tn-issues" open={issues.length <= 6}><summary>{t('tnLineupWrong', { n: issues.length })}</summary><ul>{issues.map((i, n) => <li key={n}>{issueWord(i, d)}</li>)}</ul></details>
            )}
          </section>
        );
      })}
      <div><button type="button" className="secondary" onClick={() => change((x) => { addSession(x); })}>+ {t('tnAddSession')}</button></div>
      {sessions.length ? (
        <section className="card" aria-labelledby="tn-took">
          <h2 id="tn-took">{t('tnTook')}</h2>
          {SIDES.map(k => (
            <p key={k} className="muted"><span className="strong">{teamWord(d, k)}</span> {took[k].used}/{took[k].total}{took[k].total > 0 && took[k].used === took[k].total ? ' ✓' : ''}{took[k].unused.length ? ` · ${t('tnUnused')}: ${took[k].unused.map(pid => playerWord(d, pid)).join(', ')}` : ''}</p>
          ))}
        </section>
      ) : null}
    </>
  );
}

const ISSUE_WORDS: Record<string, Key> = {
  'duplicate-player': 'tnIssueTwice', 'duplicate-in-match': 'tnIssueTwiceIn', 'wrong-team': 'tnIssueTeam', 'unknown-player': 'tnIssueUnknown', 'player-count': 'tnIssueCount', 'match-size': 'tnIssueSize',
};
function issueWord(i: Issue, d: Draft): string {
  const word = ISSUE_WORDS[i.kind];
  if (!word) return i.kind;
  return t(word, {
    name: playerWord(d, i.playerId), n: d.matches[i.matchId ?? i.matches?.[0] ?? '']?.number ?? '?', team: i.teamId ? teamWord(d, i.teamId) : '', count: i.count ?? 0, required: i.required ?? 0,
  });
}

/** A playoff's holes, «1, 8, 9»: read when the field is left, so that a comma can be typed. */
function HolesField({ value, onChange }: { value: number[]; onChange: (written: string) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  return <input inputMode="numeric" value={typed ?? value.join(', ')} maxLength={40} onChange={e => setTyped(e.target.value)} onBlur={() => { if (typed !== null) onChange(typed); setTyped(null); }} />;
}

function MatchTable({ d, raw, people, change, locked, list, scored }: Omit<Part, 'scored'> & { list: Match[]; scored: Set<string> }) {
  // The match whose scorers are being added to.
  const [naming, setNaming] = useState<string | null>(null);
  const singles = d.kind === 'match';
  if (!list.length) return singles ? <p className="muted pad">{t('tnNoMatches')}</p> : null;
  const live = (soundTournament(raw) as Record<string, any>).mp?.matches ?? {};
  // Who may stand at a side's places: its team's, or anybody of a singles draw; not whoever plays in this session already.
  const pool = Object.entries(d.roster).sort((a, b) => a[1].name.localeCompare(b[1].name, 'mn'));
  const busy = new Set(singles ? [] : list.flatMap(m => [...m.players.a, ...m.players.b]).filter(Boolean));
  const side = (m: Match, k: Side) => (
    <div className="tn-side">
      {Array.from({ length: singles ? 1 : sideSize(m.format) }, (_, i) => {
        const at = m.players[k][i] ?? '';
        const other = singles ? m.players[k === 'a' ? 'b' : 'a'][0] : '';
        const offers = pool.filter(([pid, p]) => pid === at || ((singles || p.teamId === k) && !busy.has(pid) && pid !== other));
        return (
          <select key={i} aria-label={`${t('tnMatchN', { n: m.number })}: ${singles ? t('tnSideN', { n: k.toUpperCase() }) : teamWord(d, k)} ${i + 1}`} value={at} onChange={e => change(x => setSide(x, m.id, k, i, e.target.value))}>
            <option value="">{t('tnPickPlayer')}</option>
            {offers.map(([pid, p]) => <option key={pid} value={pid}>{p.name}</option>)}
            {at && !d.roster[at] ? <option value={at}>{at}</option> : null}
          </select>
        );
      })}
    </div>
  );
  return (
    <div className="scroll">
      <table className="tn-matches">
        <thead><tr>
          <th scope="col" className="r">№</th><th scope="col">{t('colTime')}</th>
          <th scope="col">{singles ? t('tnSideN', { n: 'A' }) : teamWord(d, 'a')}</th><th scope="col">{singles ? t('tnSideN', { n: 'B' }) : teamWord(d, 'b')}</th>
          <th scope="col">{t('tnScorers')}</th><th scope="col"><span className="sr">{t('delete')}</span></th>
        </tr></thead>
        <tbody>
          {list.map((m) => {
            const of = t('tnMatchN', { n: m.number });
            const scorers = Object.keys(m.scorerIds ?? {});
            const over = live[m.id] && matchState(live[m.id]) === 'COMPLETED';
            return (
              <tr key={m.id}>
                <td className="r strong">{m.number}</td>
                <td><input type="time" aria-label={`${of}: ${t('colTime')}`} value={m.teeTime} onChange={e => change(x => setMatchTime(x, m.id, e.target.value))} /></td>
                <td>{side(m, 'a')}</td><td>{side(m, 'b')}</td>
                <td>
                  <div className="chips">
                    {scorers.map(uid => (
                      <span key={uid} className="tn-chip still">{people.byId.get(uid)?.name ?? d.roster[uid]?.name ?? uid}
                        <button type="button" aria-label={`${of}, ${people.byId.get(uid)?.name ?? uid}: ${t('tnTakeOff')}`} onClick={() => change((x) => { delete x.matches[m.id].scorerIds?.[uid]; })}>✕</button>
                      </span>
                    ))}
                    {naming === m.id ? (
                      <MemberFind people={people} taken={id => scorers.includes(id)} label={t('tnAddScorer')} disabled={locked}
                        onPick={(p) => { change((x) => { (x.matches[m.id].scorerIds ??= {})[p.id] = true; }); setNaming(null); }} />
                    ) : <button type="button" className="secondary tn-plus" aria-label={`${of}: ${t('tnAddScorer')}`} title={t('tnAddScorer')} onClick={() => setNaming(m.id)}>+</button>}
                  </div>
                </td>
                <td className="act">
                  {scored.has(m.id) ? <span className={over ? 'badge ok' : 'badge'}>{t(over ? 'tnMatchOver' : 'tnHasScore')}</span> : null}{' '}
                  <button type="button" className="secondary" aria-label={`${of}: ${t('delete')}`} onClick={() => change((x) => { delete x.matches[m.id]; })}>✕</button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
