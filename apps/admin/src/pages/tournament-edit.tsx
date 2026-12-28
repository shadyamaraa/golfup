// One tournament (#/tournaments/{id}): what V1's «Засах» opens, in four
// parts: its own words and settings, its players and teams, its flights or
// matches (tournament-flights.tsx, tournament-matches.tsx), and its pictures
// and regulations. All four are one draft with one «Хадгалах»: what is
// changed in one part is seen in the others before it is stored.
//
// The tournament is WATCHED while its page is open, and the draft follows it
// (src/model/tournament-draft.ts: merge): what somebody else changes comes
// in wherever the admin has not changed the same, and where they have the
// page asks which is to stand. A save writes what the admin changed and
// nothing else, never a stroke, a hole or who entered them.
//
// Unsaved work is kept while the console is open: another page and back is
// no loss, the list marks the tournament, and the browser asks before it
// closes over it.
import { useEffect, useRef, useState } from 'react';
import { tnState } from '@ubgolf/core/tournament-list';
import { soundTournament } from '@ubgolf/core/tournament-record';
import { changeTournament, watchTournament } from '../data/tournaments';
import type { Member } from '../data/session';
import { t, type Key } from '../i18n';
import {
  again, changed, draftOf, hasScores, merge, patchOf, problemsOf, scoredRemovals, stillClashing, yielded,
  type Clash, type Draft, type Problem, type Scored, type Top,
} from '../model/tournament-draft';
import { hasDraw, tournamentLinks } from '../model/schedule';
import { BAND_WORDS, TABS, TYPE_WORDS, addressOf, typeOf, type Band, type Tab } from '../model/tournaments';
import { Dialog } from '../ui/dialog';
import { SLOW_MS } from '../ui/write';
import { FlightsTab } from './tournament-flights';
import { InfoTab } from './tournament-info';
import { MatchesTab } from './tournament-matches';
import { MediaTab } from './tournament-media';
import { PlayersTab } from './tournament-players';
import { usePeople, type People } from './tournament-parts';

/** A draft and what it was made from: `raw` is the record as the database had it then. */
type Edit = { base: Draft; raw: unknown; mine: Draft; clashes: Clash[] };
/** What each part of the page is given. `change` alters the draft; `begun` and `scored`: the tournament has started, somebody has a score in it. */
export type Part = { d: Draft; base: Draft; raw: unknown; begun: boolean; scored: boolean; people: People; locked: boolean; change: (f: (d: Draft) => void) => void };

// What has been changed and not saved, by the tournament's key.
const edits = new Map<string, Edit>();
const askFirst = (e: BeforeUnloadEvent) => { e.preventDefault(); };
/** Whether a tournament has changes that are not saved. */
export const unsaved = (id: string) => edits.has(id);
function keepEdit(id: string, edit: Edit | null) {
  const had = edits.size > 0;
  if (edit && changed(edit.base, edit.mine)) edits.set(id, edit); else edits.delete(id);
  if (edits.size > 0 && !had) window.addEventListener('beforeunload', askFirst);
  if (edits.size === 0 && had) window.removeEventListener('beforeunload', askFirst);
}

const TAB_WORDS: Record<Tab, Key> = { info: 'tnTabInfo', players: 'tnTabPlayers', draw: 'tnTabFlights', media: 'tnTabMedia' };
const PROBLEM_WORDS: Record<Problem['what'], Key> = {
  name: 'tnWrongName', dates: 'tnWrongDates', par: 'tnWrongPar', cut: 'tnWrongCut', hcp: 'tnWrongHcp', link: 'tnWrongLink', startHole: 'tnWrongHole',
};
const TOP_WORDS: Partial<Record<keyof Top, Key>> = {
  name: 'tnName', startDate: 'tnStart', endDate: 'tnEnd', venue: 'tnVenue', city: 'tnCity', course: 'tnCourse', tee: 'tnTee', rating: 'tnTee', slope: 'tnTee', par: 'tnPar', format: 'tnType',
  spScoring: 'tnScoring', rounds: 'tnRounds', currentRound: 'tnFirstRound', cutAfterRound: 'tnCut', cutSize: 'tnCutSize', spDivisions: 'tnDivisions', womenTee: 'tnWomenTee', womenRating: 'tnWomenTee',
  womenSlope: 'tnWomenTee', spTeamSize: 'tnTeamSize', spTeamRank: 'tnTeamRank', status: 'tnStatus', homeHidden: 'tnHome', logo: 'tnLogo', cover: 'tnCover', hashtag: 'tnHashtag', sponsors: 'tnSponsors', guide: 'tnGuide',
};
/** A place both changed, as the page names it: a setting, or whose record it is. */
function clashWord({ path, field }: Clash, d: Draft, base: Draft): string {
  if (path === '') { const word = TOP_WORDS[field as keyof Top]; return word ? t(word) : field; }
  const [, part, a, b] = path.split('/');
  if (part === 'players') return (d.players[a] ?? base.players[a])?.name || a;
  if (part === 'roster') return (d.roster[a] ?? base.roster[a])?.name || a;
  if (part === 'groups') return `R${a} · ${t('tnFlightN', { n: (d.flights[a]?.[b] ?? base.flights[a]?.[b])?.number ?? '?' })}`;
  if (part === 'teams') return d.teams[a as 'a' | 'b']?.name || a.toUpperCase();
  if (part === 'sessions') return t('tnSessionN', { n: (d.sessions[a] ?? base.sessions[a])?.number ?? '?' });
  return t('tnMatchN', { n: (d.matches[a] ?? base.matches[a])?.number ?? '?' });
}

export function TournamentEdit({ member, id, tab }: { member: Member; id: string; tab: Tab }) {
  const [edit, setEdit] = useState<Edit | null>(() => edits.get(id) ?? null);
  const [here, setHere] = useState<'reading' | 'here' | 'gone' | 'failed'>('reading');
  const [writing, setWriting] = useState(false);
  const [slow, setSlow] = useState(false);
  const [said, setSaid] = useState<'stored' | 'refused' | null>(null);
  const [pressed, setPressed] = useState(false);
  const [losing, setLosing] = useState<Scored[] | null>(null);
  const [dropping, setDropping] = useState(false);
  const people = usePeople();
  // The draft as the next event finds it: an event can come before the page is drawn again.
  const at = useRef<Edit | null>(edit);
  const saving = useRef(false);
  // What the database said last while a save was on its way: taken when the save has ended.
  const waited = useRef<{ raw: unknown } | null>(null);
  const open = useRef(true);

  const put = (next: Edit | null) => { at.current = next; keepEdit(id, next); setEdit(next); };
  const take = (raw: unknown) => {
    const live = draftOf(raw);
    if (!live || live.top.status === 'deleted') { setHere('gone'); return; }
    setHere('here');
    const now = at.current;
    if (!now) { put({ base: live, raw, mine: again(live), clashes: [] }); return; }
    const { draft, clashes } = merge(now.base, now.mine, live);
    const told = stillClashing(now.clashes, live, draft).filter(o => !clashes.some(c => c.path === o.path && c.field === o.field));
    put({ base: live, raw, mine: draft, clashes: [...told, ...clashes] });
  };
  const [tries, setTries] = useState(0);
  useEffect(() => {
    open.current = true;
    setHere('reading');
    const stop = watchTournament(id, (raw) => { if (saving.current) waited.current = { raw }; else take(raw); }, () => setHere('failed'));
    return () => { open.current = false; stop(); };
  }, [id, tries]);
  useEffect(() => {
    setSlow(false);
    if (!writing && here !== 'reading') return undefined;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, [writing, here]);

  const change = (f: (d: Draft) => void) => {
    const now = at.current;
    if (!now || saving.current) return;
    const mine = again(now.mine);
    f(mine);
    setSaid(null);
    put({ ...now, mine, clashes: stillClashing(now.clashes, now.base, mine) });
  };

  const save = (sure = false) => {
    const now = at.current;
    if (!now || saving.current) return;
    setPressed(true);
    setLosing(null);
    if (now.clashes.length || problemsOf(now.base, now.mine).length) return;
    const lost = scoredRemovals(now.base, now.mine, now.raw);
    if (lost.length && !sure) { setLosing(lost); return; }
    const patch = patchOf(now.base, now.mine, now.raw);
    if (!Object.keys(patch).length) return;
    saving.current = true;
    waited.current = null;
    setWriting(true); setSaid(null); setDropping(false);
    const end = (stored: boolean) => {
      saving.current = false;
      const next: Edit = stored ? { base: now.mine, raw: now.raw, mine: now.mine, clashes: [] } : now;
      // The page was left meanwhile: what is kept of it is all there is to put right.
      if (!open.current) { if (stored && edits.get(id)?.mine === now.mine) keepEdit(id, null); return; }
      put(next);
      if (waited.current) take(waited.current.raw);
      setWriting(false); setSaid(stored ? 'stored' : 'refused');
      if (stored) setPressed(false);
    };
    changeTournament(member, id, patch).then(() => end(true), () => end(false));
  };
  // Back to the tournament as it is stored.
  const drop = () => { const now = at.current; if (now) put({ ...now, mine: again(now.base), clashes: [] }); setDropping(false); setSaid(null); setPressed(false); };

  const back = <a className="btn" href="#/tournaments">← {t('navTournaments')}</a>;
  if (here !== 'here' || !edit) {
    return (
      <>
        <div className="head tools">{back}<h1 className="title">{t('navTournaments')}</h1></div>
        {here === 'failed' ? <p className="error" role="alert">{t('tnReadFailed')} <button type="button" className="link" onClick={() => setTries(n => n + 1)}>{t('tnRetry')}</button></p>
          : here === 'gone' ? <p className="muted" role="status">{t('tnGone')}</p>
          : <p className="muted" role="status">{t(slow ? 'slowRead' : 'loading')}</p>}
      </>
    );
  }

  const { mine, base, raw, clashes } = edit;
  const live = soundTournament(raw) as Record<string, any>;
  const state = tnState(live) as Band;
  const dirty = changed(base, mine);
  const problems = problemsOf(base, mine);
  const links = tournamentLinks(id);
  const part: Part = { d: mine, base, raw, begun: state !== 'upcoming', scored: hasScores(raw), people, locked: writing, change };
  return (
    <>
      <div className="head tools">
        {back}
        <h1 className="title tn-title">{base.top.name || t('tnNoName')}</h1>
        <span className={state === 'live' ? 'badge ok' : 'badge'}>{t(BAND_WORDS[state])}</span>
        <span className="count">{t(TYPE_WORDS[typeOf(live)])}</span>
        <span className="spacer" />
        {hasDraw(live) ? <a className="btn" href={links.startList} target="_blank" rel="noreferrer">{t('schedStartList')} ↗</a> : null}
        <a className="btn" href={links.details} target="_blank" rel="noreferrer">{t('tnView')} ↗</a>
      </div>
      <nav className="tn-tabs" aria-label={t('tnParts')}>
        {TABS.map((x) => {
          const wrong = pressed && problems.some(p => p.tab === x);
          return <a key={x} href={addressOf(id, x)} aria-current={x === tab ? 'page' : undefined} className={wrong ? 'wrong' : undefined}>{t(x === 'draw' && mine.kind !== 'stroke' ? 'tnTabMatches' : TAB_WORDS[x])}</a>;
        })}
      </nav>
      {clashes.length ? (
        <div className="card tn-clash" role="alert">
          <p className="strong">{t('tnClash')}</p>
          <p className="muted">{[...new Set(clashes.map(c => clashWord(c, mine, base)))].join(', ')}</p>
          <div className="ask">
            <button type="button" onClick={() => put({ ...edit, clashes: [] })}>{t('tnClashMine')}</button>
            <button type="button" className="secondary" onClick={() => put({ ...edit, mine: yielded(mine, base, clashes), clashes: [] })}>{t('tnClashTheirs')}</button>
          </div>
        </div>
      ) : null}
      <fieldset className="tn-part" disabled={writing}>
        {tab === 'players' ? <PlayersTab {...part} />
          : tab === 'draw' ? (mine.kind === 'stroke' ? <FlightsTab {...part} /> : <MatchesTab {...part} />)
          : tab === 'media' ? <MediaTab {...part} />
          : <InfoTab {...part} />}
      </fieldset>
      <div className={dirty || writing || said ? 'tn-bar on' : 'tn-bar'}>
        <div className="words" role="status">
          {writing ? t(slow ? 'slowSave' : 'tnSaving') : said === 'stored' && !dirty ? <span className="said">{t('saved')}</span> : dirty ? t('tnUnsavedLead') : ''}
        </div>
        {said === 'refused' ? <span className="error" role="alert">{t('saveFailed')}</span> : null}
        {pressed && problems.length ? <ul className="errors" role="alert">{problems.slice(0, 5).map((p, i) => <li key={i}><a href={addressOf(id, p.tab)}>{p.who ? `${p.who}: ` : ''}{t(PROBLEM_WORDS[p.what])}</a></li>)}</ul> : null}
        {dirty || writing ? (dropping ? (
          <span className="ask">
            <button type="button" className="danger" onClick={drop}>{t('tnDropYes')}</button>
            <button type="button" className="secondary" autoFocus onClick={() => setDropping(false)}>{t('tnDropNo')}</button>
          </span>
        ) : (
          <span className="ask">
            <button type="button" className="secondary" disabled={writing} onClick={() => setDropping(true)}>{t('tnDrop')}</button>
            <button type="button" disabled={!writing && clashes.length > 0} aria-disabled={writing || undefined} onClick={() => save()}>{t(writing ? 'tnSaving' : 'save')}</button>
          </span>
        )) : null}
      </div>
      {losing ? (
        <Dialog label={t('tnLosing')} onClose={() => setLosing(null)}>
          <aside className="aside">
            <div className="aside-head"><h2>{t('tnLosing')}</h2></div>
            <p className="muted">{t('tnLosingLead')}</p>
            <ul className="gv-list">{losing.map((l, i) => <li key={i}><span className="strong">{l.name}</span> · {t('tnHoles', { n: l.holes })}</li>)}</ul>
            <div className="aside-foot">
              <button type="button" className="danger" onClick={() => save(true)}>{t('tnLosingYes')}</button>
              <button type="button" className="secondary" autoFocus onClick={() => setLosing(null)}>{t('cancel')}</button>
            </div>
          </aside>
        </Dialog>
      ) : null}
    </>
  );
}
