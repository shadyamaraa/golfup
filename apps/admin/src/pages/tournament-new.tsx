// «Тэмцээн үүсгэх» (#/tournaments/new): the create wizard, V1's six steps
// (src/tournament-wizard.js) with the owner's: the name and the logo; the
// type; when, where and off which tee; what the type itself asks; who
// plays; and all of it once more with a way back to each step. What each
// step asks for and the record the answers become are V1's own, shared
// (@ubgolf/core: tournament-setup.js).
//
// Nothing is stored before the last button, which stores the tournament
// whole and opens its page. What was typed is kept while the console is
// open: another page and back is no loss.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FORMATS } from '@ubgolf/core/matchplay';
import { tournamentRules } from '@ubgolf/core/format-rules';
import { TN_WIZARD_STEPS, tnWizardCourse, tnWizardDraft, tnWizardReady, tnWizardRecord, tnWizardRounds } from '@ubgolf/core/tournament-setup';
import { courseByKey } from '@ubgolf/core/strokeplay';
import { isGender } from '@ubgolf/core/gender';
import { createTournament, newTournamentId } from '../data/tournaments';
import type { Member } from '../data/session';
import { getLang, t, type Key } from '../i18n';
import { todayUB } from '../model/caddies';
import { dayRange } from '../model/days';
import { wrongHcp } from '../model/tournament-draft';
import { addressOf, type Person } from '../model/tournaments';
import { SLOW_MS } from '../ui/write';
import { Choose, CourseSelect, FORMAT_WORDS, HcpField, LOGO, Labelled, MemberFind, NumberField, PictureField, TeeSelect, indexWord, teeWord, teesOf, usePeople, type People } from './tournament-parts';

type Entry = { name: string; userId?: string; hcp?: number; addedAt: number; division?: string; teamId?: 'a' | 'b' };
type Plan = { day: number | string; format: string; matches: number | string; startTime: string };
/** The wizard's draft as @ubgolf/core has it: what is typed, as it is typed. */
type Wiz = Record<string, any> & {
  step: number; name: string; format: string; logo: string | null; startDate: string; endDate: string; venue: string; city: string; course: string; tee: string; par: string;
  rounds: string; spScoring: string; cutAfterRound: string; cutSize: string; spDivisions: string; womenTee: string; spTeamSize: string; spTeamRank: string;
  teamAName: string; teamAShort: string; teamAColor: string; teamBName: string; teamBShort: string; teamBColor: string;
  mpPlan: Plan[]; mpSingles: string; mpSinglesStart: string; roster: Record<string, Entry>; teamPick: 'a' | 'b';
};

// What has been typed, the key it will be kept under (asked twice, the same
// tournament is stored, not a second), and the save on its way, if there is
// one: the page can be left and come back to before it has ended.
type Kept = { d: Wiz; id: string; making: Promise<void> | null };
const blank = (): Kept => ({ d: tnWizardDraft() as Wiz, id: newTournamentId(), making: null });
let kept: Kept = blank();

const STEP_WORDS: Key[] = ['tnStepName', 'tnType', 'tnStepWhen', 'tnStepSettings', 'tnTabPlayers', 'tnStepReview'];
const TYPES: { value: string; word: Key; hint: Key }[] = [
  { value: 'stroke', word: 'tnTypeStroke', hint: 'tnTypeStrokeHint' }, { value: 'scramble', word: 'tnTypeScramble', hint: 'tnTypeScrambleHint' },
  { value: 'fourball', word: 'tnTypeFourball', hint: 'tnTypeFourballHint' }, { value: 'foursome', word: 'tnTypeFoursome', hint: 'tnTypeFoursomeHint' },
  { value: 'match', word: 'tnTypeMatch', hint: 'tnTypeMatchHint' }, { value: 'ryder', word: 'tnTypeRyder', hint: 'tnTypeRyderHint' },
];
const stroke = (d: Wiz) => d.format !== '' && d.format !== 'match' && d.format !== 'ryder';
/** The last day stands before the first. */
const backwards = (d: Wiz) => d.endDate !== '' && (d.startDate === '' || d.endDate < d.startDate);
/** Somebody's HCP is none there can be. A cup's roster has none. */
const badHcp = (d: Wiz) => d.format !== 'ryder' && Object.values(d.roster).some(p => wrongHcp(p.hcp));
/** What is stored for a draft: V1's record. An HCP typed before the type became a cup is not on its page, and does not go with it. */
const recordOf = (d: Wiz) => tnWizardRecord(d.format === 'ryder' ? { ...d, roster: Object.fromEntries(Object.entries(d.roster).map(([pid, { hcp: _, ...rest }]) => [pid, rest])) } : d) as Record<string, unknown>;
/** Whether a step says all it must. V1's rule, and the dates the right way round, a cut that says how many, a par and an HCP there can be. */
const ready = (d: Wiz, step: number) => tnWizardReady(d, step) && !(step === 5 && badHcp(d)) && !(step === 3 && (backwards(d) || !(Number(d.par) >= 27 && Number(d.par) <= 90)))
  && !(step === 4 && stroke(d) && d.cutAfterRound !== '' && !(Number(d.cutSize) >= 1));

export function TournamentNew({ member }: { member: Member }) {
  const [d, setD] = useState<Wiz>(kept.d);
  const [writing, setWriting] = useState(kept.making !== null);
  const [slow, setSlow] = useState(false);
  const [refused, setRefused] = useState(false);
  const people = usePeople();
  const heading = useRef<HTMLHeadingElement>(null);
  const open = useRef(true);
  useEffect(() => { open.current = true; return () => { open.current = false; }; }, []);
  const set = (patch: Partial<Wiz>) => setD((now) => { const next = { ...now, ...patch } as Wiz; kept = { ...kept, d: next }; return next; });
  // Each step starts at its top, the keyboard with it.
  const go = (step: number) => { set({ step }); setRefused(false); window.scrollTo({ top: 0 }); requestAnimationFrame(() => heading.current?.focus()); };
  // As far as every step before it is answered.
  const reach = (step: number) => Array.from({ length: step - 1 }, (_, i) => i + 1).every(n => ready(d, n));
  const last = d.step === TN_WIZARD_STEPS;

  useEffect(() => {
    setSlow(false);
    if (!writing) return undefined;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, [writing]);
  // What the page does when the save has ended, whether it was begun here or before the page was left.
  const follow = (making: Promise<void>, id: string) => {
    setWriting(true); setRefused(false);
    making.then(
      () => { if (open.current) window.location.hash = addressOf(id); },
      () => { if (open.current) { setWriting(false); setRefused(true); } },
    );
  };
  useEffect(() => { if (kept.making) follow(kept.making, kept.id); }, []);
  const create = () => {
    if (kept.making || !reach(TN_WIZARD_STEPS)) return;
    const { id } = kept;
    const making = createTournament(member, id, recordOf(d));
    kept = { ...kept, making };
    // The draft is let go of once it is stored, with the page here or not.
    making.then(() => { if (kept.id === id) kept = blank(); }, () => { if (kept.id === id) kept = { ...kept, making: null }; });
    follow(making, id);
  };
  const drop = () => { kept = blank(); setD(kept.d); };

  return (
    <>
      <div className="head tools">
        <a className="btn" href="#/tournaments">← {t('navTournaments')}</a>
        <h1 className="title">{t('tnCreate')}</h1>
        <span className="spacer" />
        {d.name || d.format ? <button type="button" className="secondary" disabled={writing} onClick={drop}>{t('tnStartAgain')}</button> : null}
      </div>
      <div className="tn-wizard">
        <ol className="tn-steps" aria-label={t('tnSteps')}>
          {STEP_WORDS.map((word, i) => {
            const step = i + 1;
            return (
              <li key={word}>
                <button type="button" aria-current={d.step === step ? 'step' : undefined} className={d.step > step ? 'done' : undefined} disabled={writing || !reach(step)} onClick={() => go(step)}>
                  <span className="no" aria-hidden="true">{d.step > step ? '✓' : step}</span>{t(word)}
                </button>
              </li>
            );
          })}
        </ol>
        <section className="card" aria-labelledby="tn-step">
          <h2 id="tn-step" ref={heading} tabIndex={-1}>{t('tnStepN', { n: d.step })} · {t(STEP_WORDS[d.step - 1])}</h2>
          <form className="form" onSubmit={(e) => { e.preventDefault(); if (last) create(); else if (ready(d, d.step)) go(d.step + 1); }}>
            <fieldset className="plain" disabled={writing}>
              {d.step === 1 ? <NameStep d={d} set={set} />
                : d.step === 2 ? <TypeStep d={d} set={set} />
                : d.step === 3 ? <WhenStep d={d} set={set} />
                : d.step === 4 ? <SettingsStep d={d} set={set} />
                : d.step === 5 ? <PlayersStep d={d} set={set} people={people} />
                : <Review d={d} go={go} />}
            </fieldset>
            {refused ? <p className="error" role="alert">{t('saveFailed')}</p> : null}
            <p className="quiet" role="status">{slow ? t('slowSave') : ''}</p>
            <div className="head foot">
              {d.step > 1 ? <button type="button" className="secondary" disabled={writing} onClick={() => go(d.step - 1)}>{t('tnBack')}</button> : null}
              <span className="spacer" />
              <button type="submit" disabled={!writing && !(last ? reach(d.step) : ready(d, d.step))} aria-disabled={writing || undefined}>
                {t(last ? (writing ? 'tnCreating' : 'tnCreate') : 'tnNext')}
              </button>
            </div>
          </form>
        </section>
      </div>
    </>
  );
}

type Step = { d: Wiz; set: (patch: Partial<Wiz>) => void };

function NameStep({ d, set }: Step) {
  return (
    <>
      <Labelled word={t('tnName')}><input autoFocus value={d.name} maxLength={120} onChange={e => set({ name: e.target.value })} /></Labelled>
      <PictureField word={t('tnLogo')} value={d.logo} bounds={LOGO} onChange={logo => set({ logo })} hint={t('tnLogoHint')} />
    </>
  );
}

function TypeStep({ d, set }: Step) {
  return (
    <>
      <div className="tn-types" role="radiogroup" aria-label={t('tnType')}>
        {TYPES.map(x => (
          <label key={x.value} className={d.format === x.value ? 'on' : undefined}>
            <input type="radio" name="tn-type" value={x.value} checked={d.format === x.value} onChange={() => set({ format: x.value })} />
            <span className="strong">{t(x.word)}</span><span className="quiet">{t(x.hint)}</span>
          </label>
        ))}
      </div>
      {d.format ? <Rules format={d.format} /> : null}
    </>
  );
}

type Block = { kind: string; center?: boolean; runs: { text: string; bold: boolean }[] };
/** The rulebook of a type, V1's own words; nothing for one that has none (stroke play). */
export function Rules({ format }: { format: string }) {
  const doc = tournamentRules({ format, ...(format === 'ryder' ? { mp: { teams: { a: { name: 'A' } } } } : {}) }) as { lead: Block[]; sections: { title: string; blocks: Block[] }[] } | null;
  if (!doc) return null;
  const lines = (blocks: Block[]) => blocks.map((b, i) => <p key={i} className={b.kind}>{b.kind === 'item' ? '• ' : ''}{b.runs.map((r, j) => (r.text === '\n' ? <br key={j} /> : r.bold ? <b key={j}>{r.text}</b> : <span key={j}>{r.text}</span>))}</p>);
  return (
    <details className="tn-rules">
      <summary>{t('tnRules')}</summary>
      {lines(doc.lead)}
      {doc.sections.map(s => <details key={s.title}><summary>{s.title}</summary>{lines(s.blocks)}</details>)}
    </details>
  );
}

function WhenStep({ d, set }: Step) {
  return (
    <>
      <div className="row">
        <Labelled word={t('tnStart')}><input type="date" value={d.startDate} onChange={e => set({ startDate: e.target.value, ...(d.endDate === '' || d.endDate === d.startDate ? { endDate: e.target.value } : {}) })} /></Labelled>
        <Labelled word={t('tnEnd')} error={backwards(d) ? t('tnWrongDates') : null}><input type="date" min={d.startDate || undefined} value={d.endDate} onChange={e => set({ endDate: e.target.value })} /></Labelled>
      </div>
      <div className="row">
        <Labelled word={t('tnCourse')} hint={t('tnCourseHint')}><CourseSelect value={d.course} onChange={key => set(tnWizardCourse(d, key) as Partial<Wiz>)} /></Labelled>
        {teesOf(d.course).length ? <Labelled word={t('tnTee')}><TeeSelect course={d.course} value={d.tee} none="—" onChange={tee => set({ tee })} /></Labelled> : null}
      </div>
      <div className="row">
        <Labelled word={t('tnVenue')}><input value={d.venue} maxLength={120} onChange={e => set({ venue: e.target.value })} /></Labelled>
        <Labelled word={t('tnCity')}><input value={d.city} maxLength={80} onChange={e => set({ city: e.target.value })} /></Labelled>
        <Labelled word={t('tnPar')} className="price" error={Number(d.par) >= 27 && Number(d.par) <= 90 ? null : t('tnWrongPar')}>
          <NumberField value={d.par === '' ? null : Number(d.par)} most={2} onChange={n => set({ par: n === null ? '' : String(n) })} />
        </Labelled>
      </div>
    </>
  );
}

function SettingsStep({ d, set }: Step) {
  if (d.format === 'ryder') return <CupSettings d={d} set={set} />;
  if (d.format === 'match') {
    return (
      <>
        <div className="row">
          <Labelled word={t('tnMatchCount')}><NumberField value={d.mpSingles === '' ? null : Number(d.mpSingles)} most={2} onChange={n => set({ mpSingles: n === null ? '' : String(n) })} /></Labelled>
          <Labelled word={t('tnFirstTee')}><input type="time" value={d.mpSinglesStart} onChange={e => set({ mpSinglesStart: e.target.value })} /></Labelled>
        </div>
        <p className="quiet">{t('tnSinglesHint')}</p>
      </>
    );
  }
  const teams = d.format !== 'stroke';
  const rounds = Number(d.rounds) || 1;
  const pairs = d.format !== 'scramble' || d.spTeamSize === '2';
  return (
    <>
      {d.format === 'scramble' ? <Choose word={t('tnTeamSize')} value={d.spTeamSize} options={[{ value: '4', label: t('tnPeople', { n: 4 }) }, { value: '2', label: t('tnPeople', { n: 2 }) }]} onChange={spTeamSize => set({ spTeamSize })} /> : null}
      {teams && pairs ? <Choose word={t('tnTeamRank')} value={d.spTeamRank} options={[{ value: 'board', label: t('tnRankBoard') }, { value: 'match', label: t('tnRankMatch') }]} onChange={spTeamRank => set({ spTeamRank })} /> : null}
      <Choose word={t('tnScoring')} value={d.spScoring} options={[{ value: 'strokes', label: t('tnStrokes') }, { value: 'stableford', label: 'Stableford' }]} onChange={spScoring => set({ spScoring })} />
      <Choose word={t('tnRounds')} value={d.rounds} options={['1', '2', '3', '4'].map(n => ({ value: n, label: n }))} onChange={n => set(tnWizardRounds(d, n) as Partial<Wiz>)} />
      {rounds > 1 ? (
        <div className="row">
          <Labelled word={t('tnCut')}>
            <select value={d.cutAfterRound} onChange={e => set({ cutAfterRound: e.target.value, ...(e.target.value === '' ? { cutSize: '' } : {}) })}>
              <option value="">{t('tnNoCut')}</option>
              {Array.from({ length: rounds - 1 }, (_, i) => String(i + 1)).map(n => <option key={n} value={n}>{t('tnCutAfter', { n })}</option>)}
            </select>
          </Labelled>
          {d.cutAfterRound ? <Labelled word={t('tnCutSize')}><NumberField value={d.cutSize === '' ? null : Number(d.cutSize)} onChange={n => set({ cutSize: n === null ? '' : String(n) })} /></Labelled> : null}
        </div>
      ) : null}
      <Choose word={t('tnDivisions')} value={d.spDivisions} options={[{ value: '', label: t('tnNoDivisions') }, { value: 'gender', label: t('tnByGender') }]} onChange={spDivisions => set({ spDivisions })} />
      {d.spDivisions === 'gender' && teesOf(d.course).length ? (
        <Labelled word={t('tnWomenTee')}><TeeSelect course={d.course} value={d.womenTee} none={t('tnSameTee')} onChange={womenTee => set({ womenTee })} /></Labelled>
      ) : null}
    </>
  );
}

function CupSettings({ d, set }: Step) {
  const plan = (i: number, patch: Partial<Plan>) => set({ mpPlan: d.mpPlan.map((r, n) => (n === i ? { ...r, ...patch } : r)) });
  const team = (side: 'A' | 'B', like: [string, string]) => {
    const [name, short, color] = [`team${side}Name`, `team${side}Short`, `team${side}Color`];
    return (
      <div className="row" key={side}>
        <Labelled word={t('tnTeamN', { n: side })}><input value={d[name]} placeholder={like[0]} maxLength={60} onChange={e => set({ [name]: e.target.value })} /></Labelled>
        <Labelled word={t('tnShort')} className="price"><input value={d[short]} placeholder={like[1]} maxLength={10} onChange={e => set({ [short]: e.target.value })} /></Labelled>
        <Labelled word={t('tnColor')} className="color"><input type="color" value={d[color]} onChange={e => set({ [color]: e.target.value })} /></Labelled>
      </div>
    );
  };
  return (
    <>
      {team('A', ['Altai Eagles', 'ALTAI'])}
      {team('B', ['Wellcom Diesels', 'WELLCOM'])}
      <div className="field">
        <span className="field-label">{t('tnPlan')}</span>
        <table className="tight tn-plan">
          <thead><tr><th scope="col">{t('tnDay')}</th><th scope="col">{t('tnFormat')}</th><th scope="col">{t('tnMatchCount')}</th><th scope="col">{t('colTime')}</th><th scope="col"><span className="sr">{t('delete')}</span></th></tr></thead>
          <tbody>
            {d.mpPlan.map((r, i) => (
              <tr key={i}>
                <td><NumberField label={t('tnDay')} value={Number(r.day) || null} most={1} onChange={n => plan(i, { day: n ?? '' })} /></td>
                <td><select aria-label={t('tnFormat')} value={r.format} onChange={e => plan(i, { format: e.target.value })}>{(FORMATS as string[]).map(f => <option key={f} value={f}>{t(FORMAT_WORDS[f])}</option>)}</select></td>
                <td><NumberField label={t('tnMatchCount')} value={r.matches === '' ? null : Number(r.matches)} most={2} onChange={n => plan(i, { matches: n ?? '' })} /></td>
                <td><input type="time" aria-label={t('colTime')} value={r.startTime} onChange={e => plan(i, { startTime: e.target.value })} /></td>
                <td className="act"><button type="button" className="secondary" aria-label={`${t('tnSessionN', { n: i + 1 })}: ${t('delete')}`} onClick={() => set({ mpPlan: d.mpPlan.filter((_, n) => n !== i) })}>✕</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <div><button type="button" className="secondary" onClick={() => set({ mpPlan: [...d.mpPlan, { day: d.mpPlan.at(-1)?.day ?? 1, format: 'SINGLES', matches: 6, startTime: '' }] })}>+ {t('tnAddSession')}</button></div>
        <span className="quiet">{t('tnPlanHint')}</span>
      </div>
    </>
  );
}

const teamWord = (d: Wiz, side: 'a' | 'b') => (side === 'a' ? d.teamAShort.trim() || d.teamAName.trim() || 'A' : d.teamBShort.trim() || d.teamBName.trim() || 'B');

function PlayersStep({ d, set, people }: Step & { people: People }) {
  const cup = d.format === 'ryder';
  const list = Object.entries(d.roster).sort((a, b) => a[1].name.localeCompare(b[1].name, 'mn'));
  const change = (pid: string, patch: Partial<Entry>) => set({ roster: { ...d.roster, [pid]: { ...d.roster[pid], ...patch } } });
  const add = (pid: string, entry: Entry) => set({ roster: { ...d.roster, [pid]: { ...entry, ...(cup ? { teamId: d.teamPick } : {}) } } });
  const addMember = (p: Person) => add(p.id, { name: p.name, userId: p.id, addedAt: Date.now(), ...(d.spDivisions === 'gender' && isGender(p.gender) ? { division: p.gender! } : {}) });
  const addGuest = (name: string) => { const now = Date.now(); add(`p_${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`, { name, addedAt: now }); };
  // A cup's roster is its teams' own numbers; strokes are given elsewhere by handicap.
  const hcp = !cup;
  return (
    <>
      <p className="muted">{t('tnPlayersHint')}</p>
      {cup ? <Choose word={t('tnInto')} value={d.teamPick} options={(['a', 'b'] as const).map(k => ({ value: k, label: `${teamWord(d, k)} · ${list.filter(([, p]) => p.teamId === k).length}` }))} onChange={teamPick => set({ teamPick })} /> : null}
      <MemberFind people={people} taken={id => !!d.roster[id]} label={t('tnAddPlayer')} onPick={addMember} onGuest={stroke(d) ? addGuest : undefined} />
      {badHcp(d) ? <p className="error" role="alert">{t('tnWrongHcp')}</p> : null}
      {list.length === 0 ? <p className="muted">{t('tnNoPlayers')}</p> : (
        <div className="scroll">
          <table className="tight tn-roster">
            <thead><tr><th scope="col">{t('tnTabPlayers')} · {list.length}</th>{cup ? <th scope="col">{t('tnTeam')}</th> : null}{hcp ? <th scope="col">HCP</th> : null}<th scope="col"><span className="sr">{t('tnTakeOff')}</span></th></tr></thead>
            <tbody>
              {list.map(([pid, p]) => (
                <tr key={pid}>
                  <td className="strong"><span className="words">{p.name}</span>{p.userId ? <span className="quiet">{indexWord(people.byId.get(p.userId))}</span> : <span className="badge">{t('tnGuest')}</span>}</td>
                  {cup ? <td><select aria-label={`${p.name}: ${t('tnTeam')}`} value={p.teamId} onChange={e => change(pid, { teamId: e.target.value as 'a' | 'b' })}><option value="a">{teamWord(d, 'a')}</option><option value="b">{teamWord(d, 'b')}</option></select></td> : null}
                  {hcp ? <td><HcpField label={`${p.name}: HCP`} value={p.hcp} onChange={(n) => { const { hcp: _, ...rest } = d.roster[pid]; set({ roster: { ...d.roster, [pid]: n === null ? rest : { ...rest, hcp: n } } }); }} /></td> : null}
                  <td className="act"><button type="button" className="secondary" aria-label={`${p.name}: ${t('tnTakeOff')}`} onClick={() => { const { [pid]: _, ...rest } = d.roster; set({ roster: rest }); }}>✕</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function Review({ d, go }: { d: Wiz; go: (step: number) => void }) {
  const type = TYPES.find(x => x.value === d.format)!;
  const tee = teesOf(d.course).find(x => x.key === d.tee);
  const women = teesOf(d.course).find(x => x.key === d.womenTee);
  const settings = d.format === 'match' ? [t('tnMatchesN', { n: d.mpSingles }), d.mpSinglesStart]
    : d.format === 'ryder' ? [`${d.teamAName.trim()} – ${d.teamBName.trim()}`, ...d.mpPlan.filter(r => Number(r.matches) >= 1).map(r => `${t(FORMAT_WORDS[r.format] ?? 'tnSingles')} ×${r.matches}${r.startTime ? ` ${r.startTime}` : ''}`)]
    : [
      d.spScoring === 'stableford' ? 'Stableford' : t('tnStrokes'), t('tnRoundsN', { n: d.rounds }), d.cutAfterRound ? t('tnCutWord', { n: d.cutAfterRound, k: d.cutSize }) : '',
      d.format === 'stroke' ? '' : t('tnPeople', { n: d.format === 'scramble' ? d.spTeamSize : 2 }), d.spDivisions === 'gender' ? `${t('tnByGender')}${women ? ` (${t('tnWomenTee')}: ${women.label})` : ''}` : '',
    ];
  const names = Object.values(d.roster).map(p => p.name).sort((a, b) => a.localeCompare(b, 'mn'));
  const rows: { step: number; word: Key; value: ReactNode }[] = [
    { step: 1, word: 'tnName', value: <>{d.logo ? <img className="tn-mark" src={d.logo} alt="" /> : null}{d.name.trim()}</> },
    { step: 2, word: 'tnType', value: t(type.word) },
    { step: 3, word: 'tnStepWhen', value: [dayRange(d.startDate, d.endDate, Number(todayUB().slice(0, 4)), getLang()) || t('tnNoDates'), d.venue.trim() || (courseByKey(d.course)?.name ?? ''), d.city.trim(), tee ? teeWord(tee) : '', `PAR ${d.par}`].filter(Boolean).join(' · ') },
    { step: 4, word: 'tnStepSettings', value: settings.filter(Boolean).join(' · ') },
    { step: 5, word: 'tnTabPlayers', value: names.length ? `${names.length}: ${names.join(', ')}` : t('tnPlayersLater') },
  ];
  return (
    <>
      <dl className="tn-review">
        {rows.map(r => (
          <div key={r.step}><dt>{t(r.word)}</dt><dd>{r.value}</dd><dd className="act"><button type="button" className="secondary" aria-label={`${t(r.word)}: ${t('edit')}`} onClick={() => go(r.step)}>{t('edit')}</button></dd></div>
        ))}
      </dl>
      <p className="muted">{t('tnReviewHint')}</p>
    </>
  );
}
