// «Өдрийн самбар» (canvas W24d, W24e): a club's games of one day with the
// caddies each wants and has, those short first; «Оноох» opens the panel on
// the right to pick caddies for one game (src/model/caddies.ts picksFor).
import { useEffect, useMemo, useState } from 'react';
import { onDay, onGames, onRoster, saveAssignment } from '../data/caddies';
import type { Member } from '../data/session';
import { t } from '../i18n';
import {
  MOST_PER_GAME, addDays, assignmentDraft, dayBoard, numberWord, picksFor, soundDay, soundRoster, todayUB, weekday,
  type BoardGame, type Caddie, type Pick,
} from '../model/caddies';
import { ClubPicker, failWord, useClub, weekdayKey } from './caddie-common';

export function CaddieBoardPage({ member }: { member: Member }) {
  const [club, setClub] = useClub();
  const today = todayUB();
  const [day, setDay] = useState(today);
  const [roster, setRoster] = useState<Caddie[] | null>(null);
  // The day's assignments with the club and day they are of: the board waits for the ones it shows.
  const [assign, setAssign] = useState<{ of: string; day: ReturnType<typeof soundDay> } | null>(null);
  const [games, setGames] = useState<unknown>(undefined);
  const [failed, setFailed] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => { setRoster(null); return onRoster(club, raw => setRoster(soundRoster(raw)), e => setFailed(failWord(e))); }, [club]);
  useEffect(() => onDay(club, day, raw => setAssign({ of: `${club}/${day}`, day: soundDay(raw) }), e => setFailed(failWord(e))), [club, day]);
  useEffect(() => onGames(setGames, e => setFailed(failWord(e))), []);
  useEffect(() => setOpen(null), [club, day]);

  const ready = roster && games !== undefined && assign?.of === `${club}/${day}`;
  const board = useMemo(() => (ready ? dayBoard({ games, assign: assign!.day, roster: roster!, club, day }) : null), [ready, games, assign, roster, club, day]);
  const game = board?.games.find(g => g.id === open) ?? null;
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 1));

  return (
    <div className="with-aside">
      <div className="page-body">
        <div className="head">
          <h1 className="title">{t('boardTitle')}</h1>
          <span className="spacer" />
          <ClubPicker club={club} onChange={setClub} />
          <button type="button" className="secondary" onClick={() => window.print()}>{t('print')}</button>
        </div>
        <div className="days" role="group" aria-label={t('colTime')}>
          {days.map(d => (
            <button key={d} type="button" aria-pressed={d === day} onClick={() => setDay(d)}>
              <span className="wd">{t(weekdayKey(weekday(d)))}</span>
              <span className="dt">{Number(d.slice(5, 7))}/{Number(d.slice(8))}</span>
            </button>
          ))}
        </div>
        {failed ? <p className="error" role="alert">{failed}</p> : null}
        {!board ? (failed ? null : <p className="muted">{t('loading')}</p>) : (
          <>
            <section className="card stats">
              <Stat n={board.open} words={t('boardOpen')} />
              <Stat n={`${board.assigned} / ${board.wanted}`} words={t('boardAssigned')} />
              <Stat n={board.free} words={t('boardFree')} />
              <Stat n={board.resting} words={t('boardResting')} />
            </section>
            <section className="card">
              <div className="head"><h2>{t('boardGames')}</h2><span className="count">{board.games.length}</span></div>
              {board.games.length === 0 ? <p className="muted pad">{t('boardNone')}</p> : (
                <div className="scroll">
                  <table>
                    <thead><tr>
                      <th scope="col">{t('colTime')}</th><th scope="col">{t('colOrganiser')}</th><th scope="col">{t('colWant')}</th>
                      <th scope="col">{t('colAsked')}</th><th scope="col">{t('colAssigned')}</th><th scope="col"><span className="sr">{t('assign')}</span></th>
                    </tr></thead>
                    <tbody>
                      {board.games.map(g => <Row key={g.id} g={g} on={g.id === open} onOpen={() => setOpen(g.id)} />)}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
      {game && board && roster ? (
        <AssignPanel
          key={`${club}/${day}/${game.id}/${game.want}/${game.caddies.map(c => c.id).join(',')}`}
          game={game} picks={picksFor(board, game.id, roster, day)} day={day}
          onClose={() => setOpen(null)}
          onSave={value => saveAssignment(club, day, game.id, value, member.id)}
        />
      ) : null}
    </div>
  );
}

function Stat({ n, words }: { n: number | string; words: string }) {
  return <div className="stat"><span className="n">{n}</span><span className="w">{words}</span></div>;
}

function Row({ g, on, onOpen }: { g: BoardGame; on: boolean; onOpen: () => void }) {
  const has = g.caddies.map(c => `${numberWord(c.number)}`).join(', ');
  return (
    <tr className={on ? 'on' : undefined}>
      <td className="time">{g.time || '—'}</td>
      <td><span className="two"><span className="strong">{g.organiser}</span><span className="quiet">{t('players', { n: g.players })}</span></span></td>
      <td className="num">{g.want || '—'}</td>
      <td>{g.asked ? t('askedNumber', { n: g.asked }) : g.want ? t('askedAny') : ''}</td>
      <td>
        {g.open
          ? <span className="badge warn">{g.caddies.length ? t('badgeOpen', { a: g.caddies.length, w: g.want }) : t('badgeNone')}</span>
          : g.want ? has : <span className="quiet">{t('noCaddie')}</span>}
      </td>
      <td className="act">
        {(() => {
          const word = g.caddies.length && !g.open ? t('change') : t('assign');
          return (
            <button type="button" className={g.open ? undefined : 'secondary'} aria-label={`${g.time} ${g.organiser}: ${word}`} onClick={onOpen}>{word}</button>
          );
        })()}
      </td>
    </tr>
  );
}

function AssignPanel({ game, picks, day, onClose, onSave }: {
  game: BoardGame; picks: Pick[]; day: string; onClose: () => void;
  onSave: (v: { count: number; caddies: Record<string, true> }) => Promise<void>;
}) {
  const [count, setCount] = useState(Math.max(game.want, 1));
  const [chosen, setChosen] = useState<string[]>(game.caddies.map(c => c.id));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const free = picks.filter(p => p.state === 'free');
  const busyOnes = picks.filter(p => p.state === 'busy');
  const resting = picks.filter(p => p.state === 'resting');
  const draft = assignmentDraft(picks, chosen, count);

  const toggle = (id: string) => setChosen(cs => (cs.includes(id) ? cs.filter(x => x !== id) : [...cs, id]));
  const save = async (value: { count: number; caddies: Record<string, true> }) => {
    setBusy(true); setError(null);
    try { await onSave(value); onClose(); } catch (e) { setError(failWord(e)); } finally { setBusy(false); }
  };

  return (
    <aside className="aside" aria-label={t('assignTitle')}>
      <div className="aside-head">
        <h2>{t('assignTitle')}</h2>
        <span className="tally">{chosen.length} / {count}</span>
        <button type="button" className="icon" aria-label={t('close')} onClick={onClose}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <div className="note">
        <span className="strong">{t(weekdayKey(weekday(day)))} {Number(day.slice(5, 7))}/{Number(day.slice(8))} · {game.time} · {game.organiser}</span>
        <span className="quiet">{t('players', { n: game.players })}{game.asked ? ` · ${t('askedNumber', { n: game.asked })}` : ''}</span>
      </div>
      <label className="inline">
        <span>{t('wantCount')}</span>
        <select value={count} onChange={e => setCount(Number(e.target.value))}>
          {Array.from({ length: MOST_PER_GAME }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
      <PickList title={t('pickFree')} hint={`${free.length} · ${t('pickFreeHint')}`}>
        {free.map(p => {
          const on = chosen.includes(p.caddie.id);
          return (
            <button key={p.caddie.id} type="button" className="pick" aria-pressed={on} onClick={() => toggle(p.caddie.id)} disabled={p.caddie.removed && !on}
              aria-label={`${p.caddie.number}-р кэдди ${p.caddie.name}`}>
              <span className="no">{numberWord(p.caddie.number)}</span>
              <span className="two"><span className="strong">{p.caddie.name}</span><span className="quiet">{t('roundsToday', { n: p.state === 'free' ? p.rounds : 0 })}</span></span>
              <span className="box" aria-hidden="true">{on ? <svg viewBox="0 0 24 24" width="16" height="16"><path d="M5 12l5 5 9-10" /></svg> : null}</span>
            </button>
          );
        })}
      </PickList>
      {busyOnes.length ? (
        <PickList title={t('pickBusy')} hint={String(busyOnes.length)}>
          {busyOnes.map(p => (
            <div key={p.caddie.id} className="pick off">
              <span className="no">{numberWord(p.caddie.number)}</span>
              <span className="two"><span className="strong">{p.caddie.name}</span><span className="quiet">{p.state === 'busy' ? t('busyWith', { t: p.with, b: p.back }) : ''}</span></span>
              <span className="badge">{t('tagOut')}</span>
            </div>
          ))}
        </PickList>
      ) : null}
      {resting.length ? (
        <PickList title={t('pickResting')} hint={String(resting.length)}>
          {resting.map(p => (
            <div key={p.caddie.id} className="pick off">
              <span className="no">{numberWord(p.caddie.number)}</span>
              <span className="two"><span className="strong">{p.caddie.name}</span><span className="quiet">{t('restingToday')}</span></span>
              <span className="badge">{t('tagRest')}</span>
            </div>
          ))}
        </PickList>
      ) : null}
      <div className="aside-foot">
        {!draft.ok ? <p className="error" role="alert">{draft.why === 'too-many' ? t('assignTooMany') : t('assignNotFree')}</p> : null}
        {error ? <p className="error" role="alert">{error}</p> : null}
        <button type="button" disabled={busy || !draft.ok} onClick={() => draft.ok && save(draft.value)}>
          {busy ? t('saving') : t('assignSave', { n: chosen.length })}
        </button>
        {game.caddies.length || game.want ? (
          <button type="button" className="secondary" disabled={busy} onClick={() => save({ count: 0, caddies: {} })}>{t('assignClear')}</button>
        ) : null}
        <span className="quiet centre-text">{t('assignNoNotice')}</span>
      </div>
    </aside>
  );
}

function PickList({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="picks">
      <div className="picks-head"><h3>{title}</h3><span className="quiet">{hint}</span></div>
      {children}
    </div>
  );
}
