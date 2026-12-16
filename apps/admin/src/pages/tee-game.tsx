// «Цаг захиалга»: one game as the database holds it now, in the panel beside
// the day's list («Харах» on a game; src/model/game-view.ts). Who organises
// it, each flight's players and the waiting list, its round, format, tee and
// who sees it, and at the club's own course the booking and its history.
// Read only: it follows the game as it changes, and writes nothing.
import { t, type Key } from '../i18n';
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

function Player({ p }: { p: ViewPlayer }) {
  const tags = [p.organiser ? t('gvTagOrganiser') : '', p.scored ? t('gvTagScored') : '', p.member ? '' : t('gvTagGuest')].filter(Boolean);
  return (
    <li>
      <span className="strong">{p.name}</span>
      {tags.length ? <span className="quiet"> · {tags.join(' · ')}</span> : null}
    </li>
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

export function GamePanel({ view, onClose }: { view: GameView | null; onClose: () => void }) {
  const b = view?.booking ?? null;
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
              {f.length ? <ul className="gv-list">{f.map(p => <Player key={p.id} p={p} />)}</ul> : <p className="muted">{t('gvEmptyFlight')}</p>}
            </section>
          ))}
          {view.waiting.length ? (
            <section className="gv-part" aria-label={t('gvWaiting')}>
              <h3>{t('gvWaiting')} <span className="count">{view.waiting.length}</span></h3>
              <ol className="gv-list">{view.waiting.map(p => <Player key={p.id} p={p} />)}</ol>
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
