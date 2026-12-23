// «Цаг захиалга»: one game as the database holds it now, in the panel beside
// the day's list («Харах» on a game; src/model/game-view.ts). Who organises
// it, each flight's players and the waiting list, its round, format, tee and
// who sees it, and at the club's own course the booking and its history.
// Read only: it follows the game as it changes, and writes nothing.
import { useMemo, useState } from 'react';
import { t, type Key } from '../i18n';
import type { RosterOffer } from '../model/game-changes';
import type { MemberRow } from '../model/members';
import { memberChoices } from '../model/staff';
import { momentWords, type GameView, type LogLine, type ViewPlayer } from '../model/game-view';
import { V1_URL } from '../model/menu';
import type { BookingWord } from '../model/tee-times';
import { weekday } from '../model/tee-times';
import { weekdayKey } from './caddie-common';

export const HOLES_WORD: Record<string, Key> = { full18: 'ttFull18', front9: 'ttFront9', back9: 'ttBack9' };
export const BOOKING_WORD: Record<BookingWord, Key | null> = {
  na: null, none: 'ttBkNone', unverified: 'ttBkBooked', synced: 'ttBkSynced', mismatch: 'ttBkMismatch',
  cancelled_remote: 'ttBkRemote', cancel_failed: 'ttBkCancelFailed',
};
export const BOOKING_TONE: Record<BookingWord, string> = {
  na: '', none: 'warn', unverified: 'ok', synced: 'ok', mismatch: 'warn', cancelled_remote: 'hold', cancel_failed: 'hold',
};
const FORMAT_WORD: Record<string, Key> = {
  stroke: 'gvFmtStroke', match: 'gvFmtMatch', skins: 'gvFmtSkins', stableford: 'gvFmtStableford',
  scramble: 'gvFmtScramble', fourball: 'gvFmtFourball', foursome: 'gvFmtFoursome',
};
/** The events a booking's log is written with (V1, @ubgolf/core: logEntry); another is shown as it is kept. */
const EVENT_WORD: Record<string, Key> = {
  no_slot: 'gvEvNoSlot', hold_ok: 'gvEvHoldOk', hold_failed: 'gvEvHoldFailed', confirm_ok: 'gvEvConfirmOk',
  confirm_failed: 'gvEvConfirmFailed', save_failed: 'gvEvSaveFailed', cancel_ok: 'gvEvCancelOk', cancel_failed: 'gvEvCancelFailed',
  verified: 'gvEvVerified', verify_failed: 'gvEvVerifyFailed', players_sync_ok: 'gvEvSyncOk', players_sync_failed: 'gvEvSyncFailed',
  booked_later: 'gvEvBookedLater', book_later_failed: 'gvEvBookLaterFailed', attached: 'gvEvAttached', attach_failed: 'gvEvAttachFailed',
};

/** How a booking checked at the club differs (@ubgolf/core/booking-sync: compareBooking); another is shown as it is kept. */
const ISSUE_WORD: Record<string, Key> = {
  status_cancelled: 'gvIssueCancelled', date_differs: 'gvIssueDate', time_differs: 'gvIssueTime', slot_differs: 'gvIssueSlot',
  players_differ: 'gvIssuePlayers', not_found: 'gvIssueNotFound',
};
const issueWords = (issues: string[]) => issues.map(i => (ISSUE_WORD[i] ? t(ISSUE_WORD[i]) : i)).join(', ');
const REASON_WORD: Record<string, Key> = { slot_lost: 'gvReasonSlotLost', skipped: 'gvReasonSkipped' };

/** What a log line's `detail` says, in words where it is one the log is known to keep. */
function detailWords(l: LogLine): string {
  // Made with no booking: the event says so; a tee time a changed date dropped is said too.
  if (l.event === 'no_slot' && REASON_WORD[l.detail]) return l.detail === 'skipped' ? '' : t(REASON_WORD[l.detail]);
  if (l.event === 'players_sync_ok' && /^\d+$/.test(l.detail)) return t('ttPlayersN', { n: Number(l.detail) });
  // A check at the club: the same as the game, or how it differs (the issues follow, or the one the detail names).
  if (l.event === 'verified' && l.detail === 'confirmed') return t('gvVerifiedSame');
  if (l.event === 'verified' && l.detail === 'mismatch') return '';
  if (l.event === 'verified' && ISSUE_WORD[l.detail]) return t(ISSUE_WORD[l.detail]);
  return l.detail;
}

/** «12/20 (Бя)»: a day as the page names it. */
export const dayWord = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d)
  ? `${Number(d.slice(5, 7))}/${Number(d.slice(8))} (${t(weekdayKey(weekday(d)))})` : d || '—');

/**
 * What lets the panel change a game's players (src/model/game-changes.ts:
 * rosterOffer; the page does the changes). Without it the panel is read only.
 */
export type RosterTools = {
  offer: RosterOffer;
  members: readonly MemberRow[];
  /** A change is on its way: nothing else is offered until it ends. */
  busy: boolean;
  said: { error: boolean; text: string } | null;
  /** `flight` counts from 1. */
  onAdd: (memberId: string, flight: number) => void;
  onMove: (playerId: string, flight: number) => void;
  onRemove: (playerId: string) => void;
  onFlights: (what: 'add' | 'drop') => void;
};

function Player({ p, at, tools }: { p: ViewPlayer; at?: number | 'waiting'; tools?: RosterTools | null }) {
  const [asking, setAsking] = useState(false);
  const tags = [p.organiser ? t('gvTagOrganiser') : '', p.scored ? t('gvTagScored') : '', p.member ? '' : t('gvTagGuest')].filter(Boolean);
  // The flights with a free seat, but the player's own.
  const to = tools ? tools.offer.flights.map((f, i) => ({ n: i + 1, free: f.free })).filter(f => f.free && f.n !== at) : [];
  return (
    <li>
      <span>
        <span className="strong">{p.name}</span>
        {tags.length ? <span className="quiet"> · {tags.join(' · ')}</span> : null}
      </span>
      {tools ? (
        <span className="gv-tools">
          {to.length ? (
            <select aria-label={`${p.name}: ${t('geMove')}`} value="" disabled={tools.busy} onChange={(e) => { if (e.target.value) tools.onMove(p.id, Number(e.target.value)); }}>
              <option value="">{t('geMove')}</option>
              {to.map(f => <option key={f.n} value={f.n}>{t('gvFlight', { n: f.n })}</option>)}
            </select>
          ) : null}
          {asking ? (
            <>
              <button type="button" className="danger" disabled={tools.busy} onClick={() => { setAsking(false); tools.onRemove(p.id); }}>{t('geRemoveYes')}</button>
              <button type="button" className="secondary" onClick={() => setAsking(false)}>{t('cancel')}</button>
            </>
          ) : <button type="button" className="secondary" disabled={tools.busy} aria-label={`${p.name}: ${t('geRemove')}`} onClick={() => setAsking(true)}>{t('geRemove')}</button>}
        </span>
      ) : null}
      {tools && asking && tools.offer.booked && at !== 'waiting' ? <span className="quiet">{t('geRemoveBooked')}</span> : null}
    </li>
  );
}

/** A member chosen for a flight's free seat: a search, then the choices that are not in the game. */
function AddPlayer({ flight, inGame, tools }: { flight: number; inGame: ReadonlySet<string>; tools: RosterTools }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const choices = useMemo(
    () => (open ? memberChoices(tools.members.filter(m => !inGame.has(m.id) && m.status !== 'hold'), query).slice(0, 8) : []),
    [open, query, tools.members, inGame],
  );
  if (!open) return <p className="gv-add"><button type="button" className="link" disabled={tools.busy} onClick={() => setOpen(true)}>+ {t('geAdd')}</button></p>;
  return (
    <div className="gv-add">
      <input type="search" autoFocus aria-label={t('geAddSearch')} placeholder={t('geAddSearch')} value={query} maxLength={60} onChange={e => setQuery(e.target.value)} />
      <ul className="gv-list gv-choices">
        {choices.map(m => (
          <li key={m.id}>
            <button type="button" className="link" disabled={tools.busy} onClick={() => { setOpen(false); setQuery(''); tools.onAdd(m.id, flight); }}>{m.name}</button>
          </li>
        ))}
        {query.trim() && !choices.length ? <li className="quiet">{t('geAddNone')}</li> : null}
      </ul>
      <button type="button" className="link" onClick={() => { setOpen(false); setQuery(''); }}>{t('cancel')}</button>
    </div>
  );
}

function LogItem({ l }: { l: LogLine }) {
  const more = [detailWords(l), issueWords(l.issues), l.error, l.status !== null ? String(l.status) : ''].filter(Boolean).join(' · ');
  return (
    <li>
      <span className="quiet">{momentWords(l.at) || '—'}</span>
      <span>
        <span className="strong">{EVENT_WORD[l.event] ? t(EVENT_WORD[l.event]) : l.event || '—'}</span>
        {l.by ? ` · ${l.by}` : ''}
      </span>
      {more ? <span className="quiet">{more}</span> : null}
    </li>
  );
}

export function GamePanel({ view, onClose, tools = null }: { view: GameView | null; onClose: () => void; tools?: RosterTools | null }) {
  const b = view?.booking ?? null;
  // The tools are offered while the app's rule lets an admin change the players.
  const edit = tools && view && !view.deleted && tools.offer.open ? tools : null;
  const inGame = new Set(view ? [...view.flights.flat(), ...view.waiting].map(p => p.id) : []);
  const facts: [Key, string][] = view ? [
    ['ttCourse', view.course || '—'],
    ['ttHoles', HOLES_WORD[view.holes] ? t(HOLES_WORD[view.holes]) : view.holes || '—'],
    ['gvFormat', FORMAT_WORD[view.format] ? t(FORMAT_WORD[view.format]) : view.format],
    ...(view.tee ? [['ttTee', view.tee.label] as [Key, string]] : []),
    ['ttAudience', t(view.audience === 'private' ? 'gvPrivate' : view.audience === 'followers' ? 'ttFollowers' : 'ttPublic')],
    ['colOrganiser', view.organiser.name],
    ...(view.createdAt ? [['gvMade', momentWords(view.createdAt)] as [Key, string]] : []),
  ] : [];
  return (
    <aside className="aside game-view" aria-label={t('gvTitle')}>
      <div className="aside-head">
        <h2>{t('gvTitle')}</h2>
        <button type="button" className="icon" aria-label={t('close')} onClick={onClose}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      {!view ? <p className="muted">{t('gvGone')}</p> : (
        <>
          <p className="gv-when">
            <span>{dayWord(view.date)} · {view.time || '—'}</span>
            {view.deleted ? <span className="badge hold">{t('gvDeleted')}</span> : null}
          </p>
          <dl className="gv-facts">
            {facts.map(([k, v]) => <div key={k}><dt>{t(k)}</dt><dd>{v}</dd></div>)}
            {view.note ? <div className="gv-note"><dt>{t('ttNote')}</dt><dd>{view.note}</dd></div> : null}
          </dl>
          {view.flights.map((f, i) => (
            <section key={i} className="gv-part" aria-label={t('gvFlight', { n: i + 1 })}>
              <h3>{t('gvFlight', { n: i + 1 })} <span className="count">{f.length}/{view.size || '—'}</span></h3>
              {f.length ? <ul className="gv-list">{f.map(p => <Player key={p.id} p={p} at={i + 1} tools={edit} />)}</ul> : <p className="muted">{t('gvEmptyFlight')}</p>}
              {edit && edit.offer.flights[i]?.free ? <AddPlayer flight={i + 1} inGame={inGame} tools={edit} /> : null}
            </section>
          ))}
          {edit && !edit.offer.fixed ? (
            <p className="gv-flights">
              <button type="button" className="secondary" disabled={edit.busy} onClick={() => edit.onFlights('add')}>+ {t('geFlightAdd')}</button>
              {edit.offer.droppable ? <button type="button" className="secondary" disabled={edit.busy} onClick={() => edit.onFlights('drop')}>{t('geFlightDrop')}</button> : null}
            </p>
          ) : null}
          {tools?.said ? <p className={tools.said.error ? 'error' : 'done'} role={tools.said.error ? 'alert' : 'status'}>{tools.said.text}</p> : null}
          {tools && view && !view.deleted && !tools.offer.open ? <p className="muted">{t('geClosed')}</p> : null}
          {view.waiting.length ? (
            <section className="gv-part" aria-label={t('gvWaiting')}>
              <h3>{t('gvWaiting')} <span className="count">{view.waiting.length}</span></h3>
              <ol className="gv-list">{view.waiting.map(p => <Player key={p.id} p={p} at="waiting" tools={edit} />)}</ol>
            </section>
          ) : null}
          {b ? (
            <section className="gv-part" aria-label={t('gvBooking')}>
              <h3>{t('gvBooking')}</h3>
              <p className="gv-booking">
                {b.code ? <span className="code">{b.code}</span> : null}
                {BOOKING_WORD[b.word] ? <span className={`badge ${BOOKING_TONE[b.word]}`}>{t(BOOKING_WORD[b.word]!)}</span> : null}
                {b.source ? <span className="quiet">{t(b.source === 'console' ? 'gvFromConsole' : 'gvFromApp')}</span> : null}
                {b.reason ? <span className="quiet">{t(REASON_WORD[b.reason])}</span> : null}
                {b.issues.length ? <span className="quiet">{issueWords(b.issues)}</span> : null}
              </p>
              <h4>{t('gvLog')} <span className="count">{view.log.length}</span></h4>
              {view.log.length ? <ul className="gv-list gv-log">{view.log.map((l, i) => <LogItem key={i} l={l} />)}</ul> : <p className="muted">{t('gvLogNone')}</p>}
            </section>
          ) : null}
          <p className="gv-site">
            <a className="button secondary" href={`${V1_URL}/#/game/${encodeURIComponent(view.id)}`} target="_blank" rel="noreferrer">{t('gvOnSite')} ↗</a>
          </p>
        </>
      )}
    </aside>
  );
}
