// «Цаг захиалга» (#/tee-times, an admin's): the games of one day at every
// course, or at the one it is narrowed to, and a tee time made for a member
// from here (src/model/tee-times.ts): its course is chosen in the form. The
// club's own free tee times are listed too; «Захиалах» on
// one, or «+ Цаг захиалах», opens the form on the right: find the member,
// choose the time, the round and the flight. The game is the member's own,
// booked at the club in their name. «Харах» on a game shows it in the panel
// instead (src/pages/tee-game.tsx): its flights, its waiting list, its
// booking and what was done with it. «Цуцлах» on a game cancels its booking
// at the club and deletes it, as V1's delete does. REAL: every one of these
// books, saves, tells or cancels for real (src/data/tee-times.ts); what must
// outlive the page while it does is kept in src/data/tee-making.ts.
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { onMembers } from '../data/members';
import type { Member } from '../data/session';
import { cancelResume, keepCancelResume, makingNow, makingTeeTime, watchMaking } from '../data/tee-making';
import { cancelTeeTime, loadTeeSheet, makeTeeTime, onGames, retryClubCancel, type Made, type Resume } from '../data/tee-times';
import { t, type Key } from '../i18n';
import { gameView } from '../model/game-view';
import { memberRows, type MemberRow } from '../model/members';
import { memberChoices } from '../model/staff';
import {
  COURSES, NOTE_MAX, addDays, clearSlot, courseOf, formOf, freeSlots, gameAt, holesOffered, isDay, newTeeDraft, pickCourse, pickDate,
  pickHoles, pickSize, pickSlot, pickTime, setNoBooking, sheetHoles, sizesOffered, slotLine, slotNow, slotParts, teeChoices, teeDay,
  teeProblems, todayUB, weekday,
  type Holes, type TeeDraft, type TeeProblem, type TeeRow, type TeeSlot, EVERY_MINUTE,
} from '../model/tee-times';
import { SLOW_MS } from '../ui/write';
import { weekdayKey } from './caddie-common';
import { BOOKING_TONE, BOOKING_WORD, GamePanel, HOLES_WORD, dayWord } from './tee-game';
import { CREATE_HOURS, noSlotsWhy } from '@ubgolf/core/game-create';

/** The club's own course: the one whose tee sheet the page reads, and the one a form opens on. */
const CLUB = COURSES.find(x => x.bookable) ?? COURSES[0];
const PROBLEM: Record<Exclude<TeeProblem, 'conflict'>, Key> = {
  member: 'ttErrMember', held: 'ttErrHeld', course: 'ttErrCourse', date: 'ttErrDate', needSlot: 'ttErrNeedSlot',
  time: 'ttErrTime', past: 'ttErrPast', size: 'ttErrSize', note: 'ttErrNote',
};

/** Whether the database refused: its rules, not the connection. */
function refused(e: unknown): boolean {
  const code = (e as { code?: unknown })?.code;
  const msg = String((e as { message?: unknown })?.message ?? '');
  return code === 'PERMISSION_DENIED' || /permission/i.test(msg);
}
/** The page's word for a failed read or write: the rules' refusal is told apart. */
const failWord = (e: unknown) => (refused(e) ? t('ttNoRules') : t('saveFailed'));

type Sheet = { of: string; times: TeeSlot[] | null; failed: boolean };

/** The club's tee sheet for a day and a round, read when asked for (`date` null: none), and again when `again` moves. */
function useSheet(date: string | null, holes: 18 | 9, again: number): Sheet | null {
  const [sheet, setSheet] = useState<Sheet | null>(null);
  useEffect(() => {
    if (!date) { setSheet(null); return; }
    const of = `${date}|${holes}|${again}`;
    let live = true;
    setSheet({ of, times: null, failed: false });
    loadTeeSheet(date, holes).then(
      times => { if (live) setSheet({ of, times, failed: false }); },
      () => { if (live) setSheet({ of, times: null, failed: true }); },
    );
    return () => { live = false; };
  }, [date, holes, again]);
  return sheet;
}

/** What the sheet says where it has no free tee time. */
function sheetEmptyWord(times: TeeSlot[]): string {
  const why = noSlotsWhy(times);
  return why === 'tooSoon' ? t('ttSheetTooSoon') : why === 'holesRestricted' ? t('ttSheetHolesRestricted') : t('ttSheetNone');
}

type Told = { error: boolean; text: string };
/** The form, opened on a tee time of the sheet or on none; `n` tells one opening from the next. */
type Opening = { slot: TeeSlot | null; holes: 18 | 9; n: number };

export function TeeTimesPage({ member }: { member: Member }) {
  // The course the day is narrowed to; null: every course. Not kept: the page always opens on them all.
  const [course, setCourse] = useState<string | null>(null);
  const today = todayUB();
  const [day, setDay] = useState(today);
  const [games, setGames] = useState<unknown>(undefined);
  const [members, setMembers] = useState<MemberRow[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  // A tee time the club booked and no game saved for it yet: the form opens on it, on coming back to the page too.
  const [opening, setOpening] = useState<Opening | null>(() => (makingNow().unsaved ? { slot: null, holes: 18, n: 1 } : null));
  const [viewing, setViewing] = useState<string | null>(null);
  const [told, setTold] = useState<Told | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [holes, setHoles] = useState<18 | 9>(18);
  const [again, setAgain] = useState(0);
  // A tee time is being made, here or before the page was left, or one is booked and not saved:
  // no other form is opened meanwhile, and the form open is not replaced or closed.
  const tee = useSyncExternalStore(watchMaking, makingNow);
  const making = tee.flying > 0 || tee.unsaved !== null;
  // The form open is the one making it, or holds it: a game is not seen in its place meanwhile.
  const formHeld = making && opening !== null;

  useEffect(() => onGames(setGames, e => setFailed(failWord(e))), []);
  useEffect(() => onMembers(r => setMembers(memberRows(r)), () => setFailed(t('ttMembersFailed'))), []);
  useEffect(() => { setAsking(null); }, [course, day]);
  useEffect(() => {
    if (!tee.unsaved) return;
    setViewing(null);
    setOpening(o => o ?? { slot: null, holes: 18, n: 1 });
  }, [tee.unsaved]);

  const only = course === null ? null : courseOf(course);
  // The course the form opens on, and whose tee sheet is shown.
  const c = only ?? CLUB;
  const admin = useMemo(() => ({ id: member.id, role: member.role }), [member.id, member.role]);
  const board = useMemo(() => (games !== undefined ? teeDay({ games, course: only?.key ?? null, day, admin }) : null), [games, only, day, admin]);
  const ahead = day >= today;
  const sheet = useSheet(c.bookable && ahead ? day : null, holes, again);
  const slots = sheet?.times ? freeSlots(sheet.times) : null;
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));

  const cancel = async (r: TeeRow) => {
    setBusy(r.id); setTold(null);
    const name = `${r.time} · ${r.organiser}`;
    try {
      const res = await cancelTeeTime({ adminId: member.id, game: r.game, resume: cancelResume(r.id) as { cancel: 'ok' } | null });
      if (res.ok) {
        setTold(res.cancel === 'failed' ? { error: true, text: t('ttCancelledFailed', { what: name }) }
          : { error: false, text: t(res.cancel === 'ok' ? 'ttCancelledOk' : 'ttCancelledNone', { what: name }) });
        keepCancelResume(r.id, null);
      } else if (res.why === 'save') {
        keepCancelResume(r.id, res.resume);
        setTold({ error: true, text: t('ttCancelSave') });
      } else {
        setTold({ error: true, text: t(res.why === 'gone' ? 'ttCancelGone' : res.why === 'played' ? 'ttCancelPlayed' : 'ttCancelDenied') });
      }
    } catch (e) {
      setTold({ error: true, text: failWord(e) });
    } finally {
      setBusy(null); setAsking(null); setAgain(n => n + 1);
    }
  };

  const retry = async (r: TeeRow) => {
    setBusy(r.id); setTold(null);
    try {
      const res = await retryClubCancel({ adminId: member.id, game: r.game });
      setTold(res === 'failed' ? { error: true, text: t('ttRetryFailed') } : { error: false, text: t(res === 'ok' ? 'ttRetryOk' : 'ttRetryNone') });
    } catch (e) {
      setTold({ error: true, text: failWord(e) });
    } finally {
      setBusy(null); setAgain(n => n + 1);
    }
  };

  const open = (slot: TeeSlot | null) => {
    if (making) return;
    setViewing(null);
    setOpening(o => ({ slot, holes, n: (o?.n ?? 0) + 1 }));
    setTold(null);
  };
  /** «Харах»: the game in the panel, in place of a form that is not busy. */
  const view = (id: string) => {
    if (formHeld) return;
    setOpening(null);
    setViewing(id);
  };
  const viewed = useMemo(
    () => (viewing ? gameView(gameAt(viewing, (games as Record<string, unknown> | null | undefined)?.[viewing]), members ?? []) : null),
    [viewing, games, members],
  );

  return (
    <div className="with-aside">
      <div className="page-body">
        <div className="head">
          <h1 className="title">{t('ttTitle')}</h1>
          {board ? <span className="count">{t('ttCount', { n: board.rows.length })}</span> : null}
          <span className="spacer" />
          <label className="inline">
            <span>{t('ttCourse')}</span>
            <select value={only?.key ?? ''} onChange={e => setCourse(e.target.value || null)}>
              <option value="">{t('ttAllCourses')}</option>
              {COURSES.map(x => <option key={x.key} value={x.key}>{x.name}</option>)}
            </select>
          </label>
          <button type="button" onClick={() => open(null)} disabled={!board || !members || making}>{t('ttAdd')}</button>
        </div>
        <p className="muted">{t('ttLead')}</p>
        <div className="daybar">
        <div className="days" role="group" aria-label={t('ttDay')}>
          {days.map(d => (
            <button key={d} type="button" aria-pressed={d === day} onClick={() => setDay(d)}>
              <span className="wd">{d === today ? t('today') : t(weekdayKey(weekday(d)))}</span>
              <span className="dt">{Number(d.slice(5, 7))}/{Number(d.slice(8))}</span>
            </button>
          ))}
        </div>
        <label className="inline other-day">
          <span>{t('ttOtherDay')}</span>
          <input type="date" value={day} onChange={e => { if (isDay(e.target.value)) setDay(e.target.value); }} />
        </label>
        </div>
        {failed ? <p className="error" role="alert">{failed}</p> : null}
        {told ? <p className={told.error ? 'error' : 'done'} role={told.error ? 'alert' : 'status'}>{told.text}</p> : null}
        {tee.flying > 0 && !opening ? <p className="muted" role="status">{t('ttStillMaking')}</p> : null}
        {!board ? (failed ? null : <p className="muted">{t('loading')}</p>) : (
          <div className="wide-cols lead">
            <section className="card">
              <div className="head">
                <h2>{dayWord(day)}</h2>
                <span className="count">{t('ttPlayersN', { n: board.players })}</span>
              </div>
              {board.rows.length === 0 ? <p className="muted pad">{t(only ? 'ttNone' : 'ttNoneAll')}</p> : (
                <div className="scroll">
                  <table className="tee">
                    <thead><tr>
                      <th scope="col">{t('colTime')}</th><th scope="col">{t('colOrganiser')}</th>
                      {only ? null : <th scope="col">{t('ttCourse')}</th>}
                      <th scope="col">{t('ttHoles')}</th>
                      {c.bookable ? <th scope="col">{t('ttColBooking')}</th> : null}
                      <th scope="col"><span className="sr">{t('ttCancel')}</span></th>
                    </tr></thead>
                    <tbody>
                      {board.rows.map(r => (
                        <tr key={r.id} className={viewing === r.id ? 'on' : undefined}>
                          <td className="time">{r.time || '—'}</td>
                          <td>
                            <span className="two">
                              <span className="strong">{r.organiser}</span>
                              <span className="quiet">
                                {t('ttFill', { n: r.players, of: r.size || '—' })}{r.waiting ? ` · ${t('ttWaiting', { n: r.waiting })}` : ''}
                              </span>
                            </span>
                          </td>
                          {only ? null : <td className="course">{r.course}</td>}
                          <td className="num">{HOLES_WORD[r.holes] ? t(HOLES_WORD[r.holes]) : r.holes || '—'}</td>
                          {c.bookable ? (
                            <td className="num">
                              {r.code ? <><span className="code">{r.code}</span>{' '}</> : null}
                              {r.bookable && BOOKING_WORD[r.booking] ? <span className={`badge ${BOOKING_TONE[r.booking]}`}>{t(BOOKING_WORD[r.booking]!)}</span> : null}
                            </td>
                          ) : null}
                          <td className="act">
                            {asking === r.id ? (
                              <span className="ask">
                                <button type="button" className="danger" disabled={busy === r.id} onClick={() => cancel(r)}>
                                  {busy === r.id ? t('ttCancelling') : t('ttCancelConfirm')}
                                </button>
                                <button type="button" className="secondary" disabled={busy === r.id} onClick={() => setAsking(null)}>{t('cancel')}</button>
                              </span>
                            ) : (
                              <span className="ask">
                                <button type="button" className="secondary" disabled={formHeld} aria-pressed={viewing === r.id}
                                  aria-label={t('gvOpenLabel', { what: `${r.time} ${r.organiser}` })} onClick={() => view(r.id)}>{t('gvOpen')}</button>
                                {r.cancellable ? (
                                  <button type="button" className="secondary" disabled={busy !== null}
                                    aria-label={t('ttCancelLabel', { what: `${r.time} ${r.organiser}` })}
                                    onClick={() => { setAsking(r.id); setTold(null); }}>{t('ttCancel')}</button>
                                ) : null}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {asking ? (
                <p className="muted pad">{t(board.rows.find(r => r.id === asking)?.clubCancel === false ? 'ttCancelAskNoClub' : 'ttCancelAsk')}</p>
              ) : null}
            </section>
            {board.left.length ? (
              // Its rows end in the buttons that retry a cancel: it keeps the page's whole width, so that they are in sight.
              <section className="card full">
                <div className="head"><h2>{t('ttLeft')}</h2><span className="count">{board.left.length}</span></div>
                <p className="muted pad">{t('ttLeftLead')}</p>
                <div className="scroll">
                  <table className="tee">
                    <tbody>
                      {board.left.map(r => (
                        <tr key={r.id} className={viewing === r.id ? 'gone on' : 'gone'}>
                          <td className="time">{r.time || '—'}</td>
                          <td className="strong">{r.organiser}</td>
                          {only ? null : <td className="course">{r.course}</td>}
                          <td className="num">{r.code ? <span className="code">{r.code}</span> : null}</td>
                          <td className="act">
                            <span className="ask">
                              <button type="button" className="secondary" disabled={formHeld} aria-pressed={viewing === r.id}
                                aria-label={t('gvOpenLabel', { what: `${r.time} ${r.organiser}` })} onClick={() => view(r.id)}>{t('gvOpen')}</button>
                              <button type="button" className="secondary" disabled={busy !== null} onClick={() => retry(r)}
                                aria-label={t('ttRetryLabel', { what: `${r.time} ${r.organiser}` })}>
                                {busy === r.id ? t('ttCancelling') : t('ttRetryCancel')}
                              </button>
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : null}
            {c.bookable && ahead ? (
              <section className="card">
                <div className="head">
                  <h2>{only ? t('ttSheet') : `${t('ttSheet')} · ${c.name}`}</h2>
                  {slots ? <span className="count">{slots.length}</span> : null}
                  <span className="spacer" />
                  <div className="pills" role="group" aria-label={t('ttHoles')}>
                    {([18, 9] as const).map(h => (
                      <button key={h} type="button" aria-pressed={holes === h} onClick={() => setHoles(h)}>{t(h === 18 ? 'ttFull18' : 'ttNine')}</button>
                    ))}
                  </div>
                </div>
                {!sheet || (!sheet.times && !sheet.failed) ? <p className="muted pad">{t('ttSheetLoading')}</p>
                  : sheet.failed ? (
                    <p className="error pad" role="alert">
                      {t('ttSheetFailed')} <button type="button" className="link" onClick={() => setAgain(n => n + 1)}>{t('ttRetry')}</button>
                    </p>
                  ) : slots && slots.length === 0 ? <p className="muted pad">{sheetEmptyWord(sheet.times ?? [])}</p> : (
                    <div className="slots">
                      {slots!.map(s => (
                        <button key={String(s.slotId)} type="button" className="slot" disabled={!members || making}
                          aria-label={t('ttBookSlotLabel', { what: slotLine(s, n => t('ttSeats', { n })) })}
                          onClick={() => open(s)}>
                          {(() => {
                            const p = slotParts(s, n => t('ttSeats', { n }));
                            return (
                              <>
                                <span className="strong">{s.time}{p.tee ? <span className="quiet"> {p.tee}</span> : null}</span>
                                <span className="quiet">{[p.price, p.seats].filter(Boolean).join(' · ') || '—'}</span>
                              </>
                            );
                          })()}
                        </button>
                      ))}
                    </div>
                  )}
              </section>
            ) : null}
          </div>
        )}
      </div>
      {opening && board && members ? (
        <TeePanel
          key={opening.n}
          course={c.key} day={day} opening={opening} members={members} games={games} adminId={member.id}
          onClose={() => setOpening(null)}
          onDone={(text) => { setOpening(null); setTold({ error: false, text }); setAgain(n => n + 1); }}
        />
      ) : viewing ? <GamePanel view={viewed} onClose={() => setViewing(null)} /> : null}
    </div>
  );
}

type Stage = 'idle' | 'booking' | 'saving';

/**
 * The form. It opens on the page's course and day and keeps its own after:
 * the page can show another day meanwhile. A tee time the club booked whose
 * game could not be saved is kept outside the page (src/data/tee-making.ts),
 * and the form opens on it again, to be saved.
 */
function TeePanel({ course, day, opening, members, games, adminId, onClose, onDone }: {
  course: string; day: string; opening: Opening; members: MemberRow[]; games: unknown; adminId: string;
  onClose: () => void; onDone: (text: string) => void;
}) {
  const [kept] = useState(() => makingNow().unsaved);
  const [draft, setDraft] = useState<TeeDraft>(() => {
    if (kept) return kept.form as TeeDraft;
    const d = { ...newTeeDraft(course, day), holes: (opening.holes === 9 ? 'front9' : 'full18') as Holes };
    return opening.slot ? pickSlot(d, opening.slot, opening.holes) : d;
  });
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState<TeeProblem[]>([]);
  const [conflict, setConflict] = useState<Record<string, any> | null>(null);
  const [stage, setStage] = useState<Stage>('idle');
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState<string | null>(() => (kept ? t('ttFailSave', { code: kept.code ?? '—' }) : null));
  const [resume, setResume] = useState<Resume | null>(() => (kept ? kept.resume as Resume : null));
  const [sheetAgain, setSheetAgain] = useState(0);
  const choices = useMemo(() => memberChoices(members, query), [members, query]);
  const picked = draft.member ? members.find(m => m.id === draft.member) ?? null : null;
  const c = courseOf(draft.course) ?? COURSES[0];
  // A tee time booked already (`resume`: only a booked one is held) is the form's whatever the sheet says now: it is not read meanwhile.
  const sheet = useSheet(c.bookable && !draft.noBooking && !resume && isDay(draft.date) ? draft.date : null, sheetHoles(draft), sheetAgain);
  const slots = sheet?.times ? freeSlots(sheet.times) : null;
  const tees = teeChoices(draft.course);
  // Booking, saving, or holding a tee time the club booked: the form is not changed or closed meanwhile.
  const locked = stage !== 'idle' || resume !== null;

  // The tee time picked, as the sheet read since has it: one no longer free goes from the form.
  useEffect(() => {
    if (!sheet?.times || !draft.slot) return;
    const now = slotNow(sheet.times, draft.slot);
    if (!now) setDraft(d => (d.slot ? clearSlot(d) : d));
  }, [sheet, draft.slot]);

  useEffect(() => {
    if (stage === 'idle') { setSlow(false); return; }
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, [stage]);

  const edit = (next: TeeDraft) => { setDraft(next); setShown([]); setConflict(null); setError(null); };
  const errs = (k: TeeProblem[]) => shown.filter(e => k.includes(e) && e !== 'conflict').map(e => (
    <span key={e} className="error">{t(PROBLEM[e as Exclude<TeeProblem, 'conflict'>], { n: NOTE_MAX })}</span>
  ));
  const conflictWord = (g: Record<string, any> | null) => (g ? t('ttErrConflict', { when: `${g.date ?? ''} ${g.time ?? ''}`.trim() }) : '');

  const said = (made: Made, name: string): string | null => {
    if (made.ok) {
      const g = made.game as Record<string, any>;
      const what = `${name} · ${g.date} ${g.time}`;
      const base = made.bookingCode ? t('ttMade', { what, code: made.bookingCode }) : t('ttMadeNoBooking', { what });
      const notices = made.noticesFailed > 0 ? ` ${t('ttMadeNotices', { n: made.noticesFailed })}` : made.noticesFailed < 0 ? ` ${t('ttMadeNoticesAll')}` : '';
      onDone(base + notices);
      return null;
    }
    if (made.why === 'past') return t('ttErrPast');
    if (made.why === 'conflict') return conflictWord(made.game as Record<string, any>);
    if (made.why === 'needSlot') return t('ttErrNeedSlot');
    if (made.why === 'booking') {
      const unknown = made.step === 'confirm' && (made.status === null || made.status >= 500);
      if (unknown) {
        // Booked or not, nobody can say: the tee time goes from the form, so it is not booked twice.
        setDraft(d => clearSlot(d));
        return t('ttFailUnknown');
      }
      return t(made.step === 'hold' ? 'ttFailHold' : 'ttFailConfirm', { message: made.message });
    }
    // Not saved with nothing booked: nothing is held, and the next press is a new one, checked again whole.
    if (made.resume.booked == null) return /permission/i.test(made.message) ? t('ttNoRules') : t('ttFailSaveNone');
    setResume(made.resume);
    return t('ttFailSave', { code: made.bookingCode ?? '—' });
  };

  const submit = async () => {
    if (stage !== 'idle') return;
    if (!resume) {
      const { problems, conflict: other } = teeProblems(draft, { members, games });
      if (problems.length) { setShown(problems); setConflict(other); return; }
    }
    setShown([]); setConflict(null); setError(null);
    setStage(draft.slot && !resume ? 'booking' : 'saving');
    try {
      const made = await makingTeeTime(draft, () => makeTeeTime({
        adminId, memberId: draft.member!, form: formOf(draft), slot: draft.slot, allowNoSlot: draft.noBooking,
        resume, onSaving: () => setStage('saving'),
      }));
      if (made.ok) setResume(null);
      setError(said(made, picked?.name ?? ''));
    } catch (e) {
      // Nothing was booked: what throws is a read before the club is asked (the member, the games).
      setError(refused(e) ? t('ttNoRules') : t('ttFailRead'));
    } finally {
      setStage('idle');
      setSheetAgain(n => n + 1);
    }
  };

  const about = (m: MemberRow) => [m.ghin ? `GHIN ${m.ghin}` : '', m.joined ? t('staffJoined', { d: m.joined }) : ''].filter(Boolean).join(' · ');
  const [hour, minute] = draft.time.split(':');

  return (
    <aside className="aside" aria-label={t('ttAddTitle')}>
      <div className="aside-head">
        <h2>{t('ttAddTitle')}</h2>
        <button type="button" className="icon" aria-label={t('close')} onClick={onClose} disabled={locked}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <form className="form" onSubmit={e => { e.preventDefault(); submit(); }}>
        <fieldset disabled={locked} className="plain">
          {picked ? (
            <div className="field">
              <span className="field-label">{t('colMember')}</span>
              <div className="picked">
                <span className="two"><span className="strong">{picked.name}</span>{about(picked) ? <span className="quiet">{about(picked)}</span> : null}</span>
                <button type="button" className="link" onClick={() => edit({ ...draft, member: null })}>{t('change')}</button>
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
                    <button key={m.id} type="button" className="pick" onClick={() => edit({ ...draft, member: m.id })}>
                      <span className="two"><span className="strong">{m.name}</span>{about(m) ? <span className="quiet">{about(m)}</span> : null}</span>
                    </button>
                  ))}
                </div>
              ) : query.trim() ? <p className="muted">{t('staffNoMatch')}</p> : null}
            </div>
          )}
          {errs(['member', 'held'])}
          <div className="row">
            <label>{t('ttCourse')}
              <select value={draft.course} onChange={e => edit(pickCourse(draft, e.target.value))}>
                {COURSES.map(x => <option key={x.key} value={x.key}>{x.name}</option>)}
              </select>
            </label>
            <label className="tee-day">{t('ttDay')}
              <input type="date" value={draft.date} onChange={e => { if (isDay(e.target.value)) edit(pickDate(draft, e.target.value)); }} />
            </label>
          </div>
          {errs(['course', 'date'])}
          {c.bookable ? (
            <div className="field">
              <span className="field-label">{t('ttSlot')}</span>
              {resume && draft.slot ? <p className="strong">{slotLine(draft.slot, n => t('ttSeats', { n }))}</p>
                : draft.noBooking ? null : !sheet || (!sheet.times && !sheet.failed) ? <p className="muted">{t('ttSheetLoading')}</p>
                : sheet.failed ? (
                  <p className="error">{t('ttSheetFailed')} <button type="button" className="link" onClick={() => setSheetAgain(n => n + 1)}>{t('ttRetry')}</button></p>
                ) : slots && slots.length ? (
                  <select aria-label={t('ttSlot')} value={draft.slot ? String(draft.slot.slotId) : ''}
                    onChange={e => {
                      const s = slots.find(x => String(x.slotId) === e.target.value);
                      edit(s ? pickSlot(draft, s, sheetHoles(draft)) : clearSlot(draft));
                    }}>
                    <option value="">{t('ttPickSlot')}</option>
                    {slots.map(s => <option key={String(s.slotId)} value={String(s.slotId)}>{slotLine(s, n => t('ttSeats', { n }))}</option>)}
                  </select>
                ) : <p className="muted">{sheetEmptyWord(sheet.times ?? [])}</p>}
              <label className="check">
                <input type="checkbox" checked={draft.noBooking} onChange={e => edit(setNoBooking(draft, e.target.checked))} />
                <span>{t('ttNoBooking')}</span>
              </label>
            </div>
          ) : null}
          {!c.bookable || draft.noBooking ? (
            <div className="row">
              <label className="narrow">{t('ttHour')}
                <select value={hour} onChange={e => edit(pickTime(draft, `${e.target.value}:${EVERY_MINUTE.includes(minute) ? minute : '00'}`))}>
                  {!CREATE_HOURS.includes(hour) ? <option value={hour}>{hour}</option> : null}
                  {CREATE_HOURS.map(h => <option key={h} value={h}>{h}</option>)}
                </select>
              </label>
              <label className="narrow">{t('ttMinute')}
                <select value={minute} onChange={e => edit(pickTime(draft, `${CREATE_HOURS.includes(hour) ? hour : '08'}:${e.target.value}`))}>
                  {!EVERY_MINUTE.includes(minute) ? <option value={minute}>{minute}</option> : null}
                  {EVERY_MINUTE.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </label>
            </div>
          ) : null}
          {errs(['needSlot', 'time', 'past'])}
          <div className="field">
            <span className="field-label">{t('ttHoles')}</span>
            <div className="pills" role="group" aria-label={t('ttHoles')}>
              {holesOffered(draft).map(h => (
                <button key={h} type="button" aria-pressed={draft.holes === h} onClick={() => edit(pickHoles(draft, h))}>{t(HOLES_WORD[h])}</button>
              ))}
            </div>
          </div>
          <div className="field">
            <span className="field-label">{t('ttSize')}</span>
            <div className="pills" role="group" aria-label={t('ttSize')}>
              {sizesOffered(draft).map(n => (
                <button key={n} type="button" aria-pressed={draft.groupSize === n} onClick={() => edit(pickSize(draft, n))}>{n}</button>
              ))}
            </div>
            {errs(['size'])}
          </div>
          {tees.length ? (
            <label>{t('ttTee')}
              <select value={draft.tee ?? ''} onChange={e => edit({ ...draft, tee: e.target.value || null })}>
                <option value="">{t('ttTeeNone')}</option>
                <optgroup label={t('ttTeeMen')}>
                  {tees.filter(x => !x.women).map(x => <option key={x.key} value={x.key}>{x.label}</option>)}
                </optgroup>
                {tees.some(x => x.women) ? (
                  <optgroup label={t('ttTeeWomen')}>
                    {tees.filter(x => x.women).map(x => <option key={x.key} value={x.key}>{x.label}</option>)}
                  </optgroup>
                ) : null}
              </select>
            </label>
          ) : null}
          <div className="field">
            <span className="field-label">{t('ttAudience')}</span>
            <div className="pills" role="group" aria-label={t('ttAudience')}>
              {(['public', 'followers'] as const).map(a => (
                <button key={a} type="button" aria-pressed={draft.audience === a} onClick={() => edit({ ...draft, audience: a })}>
                  {t(a === 'public' ? 'ttPublic' : 'ttFollowers')}
                </button>
              ))}
            </div>
          </div>
          <label>{t('ttNote')}
            <textarea rows={3} value={draft.description} onChange={e => edit({ ...draft, description: e.target.value })} maxLength={NOTE_MAX + 50} />
            {errs(['note'])}
          </label>
          <div className="note"><span>{t('ttHow')}</span></div>
        </fieldset>
        <div className="aside-foot">
          {conflict ? <p className="error" role="alert">{conflictWord(conflict)}</p> : null}
          {error ? <p className="error" role="alert">{error}</p> : null}
          {stage !== 'idle' ? <p className="muted" role="status">{t(stage === 'booking' ? 'ttBooking' : 'ttSavingGame')}{slow ? ` ${t('slowSave')}` : ''}</p> : null}
          <button type="submit" aria-disabled={stage !== 'idle' || undefined}>
            {resume ? t('ttSaveAgain') : draft.slot ? t('ttSave') : t('ttSaveNoBooking')}
          </button>
        </div>
      </form>
    </aside>
  );
}
