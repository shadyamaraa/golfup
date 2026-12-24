// A tournament's page, «Мэдээлэл»: its name and days, whether the home page
// shows it, the course with its tees, and how it is played. V1's form
// (src/app.js: tnEditFormHTML) leaves the course out for a cup and a singles
// draw; here it stands for every type, as in the wizard.
import { TN_TEAM_FORMATS } from '@ubgolf/core/strokeplay';
import { t, type Key } from '../i18n';
import { pickCourse, pickFormat, pickRounds, pickTee, type Top } from '../model/tournament-draft';
import { TYPE_WORDS, type Pin, type TnType } from '../model/tournaments';
import type { Part } from './tournament-edit';
import { Choose, CourseSelect, Labelled, NumberField, TeeSelect, teesOf } from './tournament-parts';

const PINS: { value: Pin; word: Key }[] = [{ value: '', word: 'tnByDates' }, { value: 'upcoming', word: 'tnUpcoming' }, { value: 'live', word: 'tnLive' }, { value: 'final', word: 'tnFinal' }];

export function InfoTab({ d, base, begun, scored, change }: Part) {
  const { top } = d;
  const set = (patch: Partial<Top>) => change((x) => { Object.assign(x.top, patch); });
  const stroke = d.kind === 'stroke';
  const teams = (TN_TEAM_FORMATS as string[]).includes(top.format);
  const backwards = top.endDate !== '' && (top.startDate === '' || top.endDate < top.startDate);
  // The numbers a chosen tee is played off, as the tournament keeps them: they can differ from the course list's of today once it has begun.
  const numbers = (rating: number | null, slope: number | null) => (rating && slope ? t('tnTeeNumbers', { r: rating, s: slope }) : null);
  return (
    <div className="wide-cols">
      <section className="card form" aria-labelledby="tn-main">
        <h2 id="tn-main">{t('tnTabInfo')}</h2>
        <Labelled word={t('tnName')} error={top.name.trim() ? null : t('tnWrongName')}><input value={top.name} maxLength={120} onChange={e => set({ name: e.target.value })} /></Labelled>
        <div className="row">
          <Labelled word={t('tnStart')}><input type="date" value={top.startDate} onChange={e => set({ startDate: e.target.value })} /></Labelled>
          <Labelled word={t('tnEnd')} error={backwards ? t('tnWrongDates') : null}><input type="date" min={top.startDate || undefined} value={top.endDate} onChange={e => set({ endDate: e.target.value })} /></Labelled>
        </div>
        <Choose word={t('tnStatus')} value={(PINS.some(p => p.value === top.status) ? top.status : '') as Pin} options={PINS.map(p => ({ value: p.value, label: t(p.word) }))} onChange={status => set({ status })} />
        <label className="check"><input type="checkbox" role="switch" className="switch" checked={!top.homeHidden} onChange={e => set({ homeHidden: !e.target.checked })} />{t('tnHomeShow')}</label>
        <div className="row">
          <Labelled word={t('tnCourse')} hint={begun ? t('tnBegunTee') : null}><CourseSelect value={top.course} onChange={key => change(x => pickCourse(x, key))} /></Labelled>
          {teesOf(top.course).length ? <Labelled word={t('tnTee')} hint={numbers(top.rating, top.slope)}><TeeSelect course={top.course} value={top.tee} none="—" onChange={key => change(x => pickTee(x, base, 'tee', key, begun))} /></Labelled> : null}
        </div>
        <div className="row">
          <Labelled word={t('tnVenue')}><input value={top.venue} maxLength={120} onChange={e => set({ venue: e.target.value })} /></Labelled>
          <Labelled word={t('tnCity')}><input value={top.city} maxLength={80} onChange={e => set({ city: e.target.value })} /></Labelled>
          <Labelled word={t('tnPar')} className="price"><NumberField value={top.par} most={2} onChange={par => set({ par })} /></Labelled>
        </div>
      </section>
      <section className="card form" aria-labelledby="tn-how">
        <h2 id="tn-how">{t('tnStepSettings')}</h2>
        {stroke ? (
          <>
            <Labelled word={t('tnType')} hint={scored ? t('tnTypeHeld') : null}>
              <select value={top.format} disabled={scored} onChange={e => change(x => pickFormat(x, e.target.value))}>
                {(['stroke', 'scramble', 'fourball', 'foursome'] as TnType[]).map(f => <option key={f} value={f}>{t(TYPE_WORDS[f])}</option>)}
                {['stroke', 'scramble', 'fourball', 'foursome'].includes(top.format) ? null : <option value={top.format}>{top.format || t('tnTypeNone')}</option>}
              </select>
            </Labelled>
            {top.format === 'scramble' ? <Choose word={t('tnTeamSize')} value={top.spTeamSize === 2 ? '2' : '4'} disabled={scored} options={[{ value: '4', label: t('tnPeople', { n: 4 }) }, { value: '2', label: t('tnPeople', { n: 2 }) }]} onChange={n => set({ spTeamSize: Number(n), ...(n === '4' ? { spTeamRank: 'board' } : {}) })} /> : null}
            {teams && top.spTeamSize === 2 ? <Choose word={t('tnTeamRank')} value={top.spTeamRank as 'board' | 'match'} options={[{ value: 'board', label: t('tnRankBoard') }, { value: 'match', label: t('tnRankMatch') }]} onChange={spTeamRank => set({ spTeamRank })} /> : null}
            <Choose word={t('tnScoring')} value={top.spScoring as 'strokes' | 'stableford'} options={[{ value: 'strokes', label: t('tnStrokes') }, { value: 'stableford', label: 'Stableford' }]} onChange={spScoring => set({ spScoring })} />
            <div className="row">
              <Labelled word={t('tnRounds')}>
                <select value={top.rounds} onChange={e => change(x => pickRounds(x, Number(e.target.value)))}>
                  {[...new Set([1, 2, 3, 4, top.rounds])].map(n => <option key={n} value={n}>{n}</option>)}
                </select>
              </Labelled>
              <Labelled word={t('tnFirstRound')} hint={t('tnFirstRoundHint')}>
                <select value={top.currentRound} onChange={e => set({ currentRound: Number(e.target.value) })}>
                  {[...new Set([...Array.from({ length: top.rounds }, (_, i) => i + 1), top.currentRound])].map(n => <option key={n} value={n}>{t('tnRoundN', { n })}</option>)}
                </select>
              </Labelled>
            </div>
            {top.rounds > 1 ? (
              <div className="row">
                <Labelled word={t('tnCut')}>
                  <select value={top.cutAfterRound ?? ''} onChange={e => set(e.target.value === '' ? { cutAfterRound: null, cutSize: null } : { cutAfterRound: Number(e.target.value) })}>
                    <option value="">{t('tnNoCut')}</option>
                    {Array.from({ length: top.rounds - 1 }, (_, i) => i + 1).map(n => <option key={n} value={n}>{t('tnCutAfter', { n })}</option>)}
                  </select>
                </Labelled>
                {top.cutAfterRound !== null ? <Labelled word={t('tnCutSize')}><NumberField value={top.cutSize} onChange={cutSize => set({ cutSize })} /></Labelled> : null}
              </div>
            ) : null}
            <Choose word={t('tnDivisions')} value={top.spDivisions as '' | 'gender'} options={[{ value: '', label: t('tnNoDivisions') }, { value: 'gender', label: t('tnByGender') }]} onChange={spDivisions => set({ spDivisions })} />
            {top.spDivisions === 'gender' && teesOf(top.course).length ? (
              <Labelled word={t('tnWomenTee')} hint={numbers(top.womenRating, top.womenSlope)}><TeeSelect course={top.course} value={top.womenTee} none={t('tnSameTee')} onChange={key => change(x => pickTee(x, base, 'womenTee', key, begun))} /></Labelled>
            ) : null}
          </>
        ) : (
          <>
            <p className="note"><span className="strong">{t(d.kind === 'ryder' ? 'tnTypeRyder' : 'tnTypeMatch')}</span><span className="quiet">{t('tnTypeFixed')}</span></p>
            <p className="muted">{t(d.kind === 'ryder' ? 'tnCupWhere' : 'tnMatchWhere')}</p>
          </>
        )}
      </section>
    </div>
  );
}
