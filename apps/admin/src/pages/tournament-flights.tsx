// A tournament's page, «Флайт»: a stroke event's flights, round by round.
// They are drawn (@ubgolf/core: tournament-setup.js, V1's own way), read
// from a table, or added empty; then changed by hand: a player is picked and
// put into another flight, or dragged there. A tee time given to one flight
// moves those behind it, ten minutes apart.
//
// Once saved, the server tells the players whose tee time or first hole has
// changed (functions: spScheduleChanged). The page says so.
import { useRef, useState, type DragEvent } from 'react';
import { coursePars } from '@ubgolf/core/courses';
import { isTeamEntry, tnIsTeam, tnPars, tnTeamSize } from '@ubgolf/core/strokeplay';
import { appendGroups, drawnFlights, groupsFromRows, groupsNeedRenumber, importedFlights, renumberGroups, teamsPerFlight } from '@ubgolf/core/tournament-setup';
import { t, type Key } from '../i18n';
import { asTournament, draws, flightList, isOut, movePlayer, removeFlight, setTeeTime, type Draft, type Flight, type Player } from '../model/tournament-draft';
import { MOST_FILE } from '../model/ranking-file';
import { readSheet } from '../ui/sheet';
import type { Part } from './tournament-edit';
import { Choose, Labelled, NumberField } from './tournament-parts';

const METHODS: { value: string; word: Key }[] = [
  { value: 'random', word: 'tnDrawRandom' }, { value: 'hcp', word: 'tnDrawHcp' }, { value: 'standings', word: 'tnDrawStandings' }, { value: 'standingsFirst', word: 'tnDrawStandingsFirst' },
];
type Read = { matched: number; flights: number; unmatched: string[] };

export function FlightsTab(part: Part) {
  const { d, raw, people, change } = part;
  const count = Math.max(1, d.top.rounds);
  // The round the page opens at: the one that is on.
  const [chosen, setRound] = useState(Math.min(d.top.currentRound || 1, count));
  const round = Math.min(chosen, count);
  const [way, setWay] = useState<{ method: string | null; size: string | null; first: string; shotgun: boolean }>({ method: null, size: null, first: '08:00', shotgun: false });
  const [empties, setEmpties] = useState<number | null>(1);
  // What waits for a yes, for the round has flights with players in them: a draw, or the flights of a file.
  const [asking, setAsking] = useState<{ put: (x: Draft) => void } | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [read, setRead] = useState<Read | null>(null);
  const [wrong, setWrong] = useState<Key | null>(null);
  const [reading, setReading] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const teams = tnIsTeam(d.top);
  const most = teamsPerFlight(d.top) as number;
  const size = way.size ?? (teams ? String(most) : '4');
  // V1's way: the first round by lot; a later one by how they stand, the leaders last, or first off a shotgun.
  const method = way.method ?? (round === 1 ? 'random' : way.shotgun ? 'standingsFirst' : 'standings');
  const flights = flightList(d, round);
  const inFlight = new Set(flights.flatMap(g => Object.keys(g.players)));
  const field = Object.entries(d.players).filter(([, p]) => draws(d, p) && !isOut(p));
  const free = field.filter(([pid]) => !inFlight.has(pid)).sort((a, b) => a[1].name.localeCompare(b[1].name, 'mn'));
  const moving = picked !== null && d.players[picked] ? picked : null;
  const full = flights.some(g => Object.keys(g.players).length > 0);
  // Whoever does not draw: with no course the par 3s are not known, and a shotgun starts them all.
  const parsKnown = !!coursePars(d.top.course) || !!coursePars(d.top.venue);

  const put = (f: (x: Draft) => void) => { setRead(null); if (full) setAsking({ put: f }); else change(f); };
  const draw = () => {
    const genderOf = (pid: string) => people.byId.get(d.players[pid]?.userId ?? pid)?.gender ?? null;
    put((x) => { x.flights[round] = (drawnFlights as (tn: unknown, how: object) => Record<string, Flight>)(asTournament(x, raw), { round, method, size: Number(size), firstTee: way.first, shotgun: way.shotgun, genderOf }); });
  };
  const add = () => change((x) => { appendGroups((x.flights[round] ??= {}), { round, count: empties ?? 1, shotgun: way.shotgun, firstTee: way.first, pars: tnPars(x.top) }); });
  const take = async (picked: File | undefined) => {
    if (!picked) return;
    setWrong(null); setRead(null); setReading(true);
    const answer = await readSheet(picked).answer;
    setReading(false);
    if (!answer.ok) { setWrong(answer.why === 'kind' ? 'tnFileKind' : answer.why === 'size' ? 'tnFileSize' : 'tnFileBad'); return; }
    const who = Object.fromEntries(Object.entries(d.players).filter(([, p]) => draws(d, p)));
    const { groups, matched, unmatched } = groupsFromRows(answer.rows, who) as { groups: { pids: string[]; teeTime: string }[]; matched: number; unmatched: string[] };
    if (!groups.length) { setWrong('tnFileNone'); return; }
    put((x) => { x.flights[round] = importedFlights(groups, round) as Record<string, Flight>; });
    setRead({ matched, flights: groups.length, unmatched });
  };
  const drop = (gid: string) => ({
    onDragOver: (e: DragEvent) => { if (e.dataTransfer.types.includes(DRAGGED)) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; } },
    onDrop: (e: DragEvent) => { const pid = e.dataTransfer.getData(DRAGGED); if (!pid) return; e.preventDefault(); setPicked(null); change(x => movePlayer(x, round, pid, gid)); },
  });
  const moveTo = (gid: string) => { if (moving) change(x => movePlayer(x, round, moving, gid)); setPicked(null); };
  const chip = (pid: string, p: Player | undefined) => <Chip key={pid} pid={pid} p={p} d={d} on={moving === pid} onPick={() => setPicked(moving === pid ? null : pid)} />;

  return (
    <>
      <div className="pills" role="group" aria-label={t('tnRounds')}>
        {Array.from({ length: count }, (_, i) => i + 1).map(r => (
          <button key={r} type="button" aria-pressed={r === round} onClick={() => { setRound(r); setPicked(null); setAsking(null); setRead(null); setWrong(null); }}>{t('tnRoundN', { n: r })} · {flightList(d, r).length}</button>
        ))}
      </div>
      <section className="card" aria-labelledby="tn-draw">
        <h2 id="tn-draw">{t('tnDraw')}</h2>
        {field.length === 0 ? <p className="muted">{t(teams ? 'tnDrawNoTeams' : 'tnDrawNobody')}</p> : (
          <>
            <div className="tn-draw">
              <Labelled word={t('tnDrawBy')}><select value={method} onChange={e => setWay({ ...way, method: e.target.value })}>{METHODS.map(m => <option key={m.value} value={m.value}>{t(m.word)}</option>)}</select></Labelled>
              <Labelled word={t(teams ? 'tnTeamsAFlight' : 'tnPeopleAFlight')}>
                <select value={size} onChange={e => setWay({ ...way, size: e.target.value })}>{(teams ? Array.from({ length: most }, (_, i) => String(most - i)) : ['4', '3', '2']).map(n => <option key={n} value={n}>{n}</option>)}</select>
              </Labelled>
              <Labelled word={t('tnFirstTee')}><input type="time" value={way.first} onChange={e => setWay({ ...way, first: e.target.value })} /></Labelled>
              <Choose word={t('tnStartWay')} value={way.shotgun ? 'shotgun' : 'one'} options={[{ value: 'one', label: t('tnInTurn') }, { value: 'shotgun', label: 'Shotgun' }]} onChange={v => setWay({ ...way, shotgun: v === 'shotgun' })} />
              <button type="button" disabled={!people.list && !people.failed} onClick={draw}>{t('tnDrawDo')}</button>
              <button type="button" className="secondary" disabled={reading} onClick={() => file.current?.click()}>{t(reading ? 'tnFileReading' : 'tnFile')}</button>
              <input ref={file} type="file" accept=".xlsx,.xls,.csv,.tsv,.txt" hidden aria-hidden="true" tabIndex={-1} onChange={(e) => { void take(e.target.files?.[0]); e.target.value = ''; }} />
            </div>
            <p className="quiet">{t(way.shotgun ? (parsKnown ? 'tnShotgunHint' : 'tnShotgunNoPars') : 'tnDrawHint')}</p>
          </>
        )}
        {asking ? (
          <div className="note" role="alert">
            <span className="strong">{t('tnRedraw', { n: round })}</span>
            <span className="ask"><button type="button" className="danger" onClick={() => { change(asking.put); setAsking(null); setPicked(null); }}>{t('tnRedrawYes')}</button><button type="button" className="secondary" autoFocus onClick={() => { setAsking(null); setRead(null); }}>{t('cancel')}</button></span>
          </div>
        ) : null}
        {wrong ? <p className="error" role="alert">{t(wrong, { mb: MOST_FILE / (1024 * 1024) })}</p> : null}
        {read && !asking ? <p className="quiet" role="status">{t('tnFileRead', { n: read.matched, f: read.flights })}{read.unmatched.length ? ` ${t('tnFileUnmatched', { names: read.unmatched.join(', ') })}` : ''}</p> : null}
      </section>

      {free.length && flights.length ? (
        <section className="card" aria-labelledby="tn-free" {...drop('')}>
          <div className="head"><h2 id="tn-free">{t('tnUnplaced')}</h2><span className="count">{free.length}</span></div>
          <div className="chips">{free.map(([pid, p]) => chip(pid, p))}</div>
        </section>
      ) : null}

      <section className="card" aria-labelledby="tn-flights">
        <div className="head tools">
          <h2 id="tn-flights">{t('tnTabFlights')}</h2><span className="count">{flights.length}</span>
          <span className="spacer" />
          {moving ? <span className="quiet" role="status">{t('tnMoving', { name: d.players[moving].name })}</span> : null}
          {moving && inFlight.has(moving) ? <button type="button" className="secondary" onClick={() => moveTo('')}>{t('tnUnplace')}</button> : null}
          {groupsNeedRenumber(d.flights[round]) ? <button type="button" className="secondary" onClick={() => change((x) => { renumberGroups(x.flights[round]); })}>{t('tnRenumber')}</button> : null}
          <span className="tn-empties"><NumberField label={t('tnEmpties')} value={empties} most={2} onChange={setEmpties} /><button type="button" className="secondary" onClick={add}>+ {t('tnAddFlight')}</button></span>
        </div>
        {flights.length === 0 ? <p className="muted pad">{t('tnNoFlights')}</p> : (
          <div className="scroll">
            <table className="tn-flights">
              <thead><tr><th scope="col" className="r">№</th><th scope="col">{t('colTime')}</th><th scope="col">{t('tnStartHole')}</th><th scope="col">{t('tnTabPlayers')}</th><th scope="col"><span className="sr">{t('delete')}</span></th></tr></thead>
              <tbody>
                {flights.map((g) => {
                  const who = Object.keys(g.players).filter(pid => d.players[pid]);
                  const seats = who.reduce((n, pid) => n + (isTeamEntry(d.players[pid]) ? Object.keys(d.players[pid].members ?? {}).length || (tnTeamSize(d.top) as number) : 1), 0);
                  const of = t('tnFlightN', { n: g.number });
                  return (
                    <tr key={g.gid} {...drop(g.gid)}>
                      <td className="r strong">{g.number}</td>
                      <td><input type="time" aria-label={`${of}: ${t('colTime')}`} value={g.teeTime} onChange={e => change(x => setTeeTime(x, round, g.gid, e.target.value))} /></td>
                      <td>
                        <select aria-label={`${of}: ${t('tnStartHole')}`} value={g.startHole ?? ''} onChange={e => change((x) => { x.flights[round][g.gid].startHole = e.target.value === '' ? null : Number(e.target.value); })}>
                          <option value="">—</option>
                          {Array.from({ length: 18 }, (_, i) => i + 1).map(n => <option key={n} value={n}>{t('tnHoleN', { n })}</option>)}
                        </select>
                      </td>
                      <td>
                        <div className="chips">
                          {who.map(pid => chip(pid, d.players[pid]))}
                          {moving && !g.players[moving] ? <button type="button" className="tn-here" aria-label={`${of}: ${t('tnHere')}`} onClick={() => moveTo(g.gid)}>{t('tnHere')}</button> : null}
                          {who.length === 0 && !moving ? <span className="quiet">{t('tnEmptyFlight')}</span> : null}
                          {seats > 4 ? <span className="badge warn">{t('tnSeats', { n: seats })}</span> : null}
                        </div>
                      </td>
                      <td className="act"><button type="button" className="secondary" aria-label={`${of}: ${t('delete')}`} onClick={() => change(x => removeFlight(x, round, g.gid))}>✕</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="quiet">{t('tnFlightsHint')}</p>
      </section>
    </>
  );
}

const DRAGGED = 'text/x-ubgolf-player';
/** Somebody in a flight, or without one: pressed, they wait to be put somewhere; or they are dragged there. */
function Chip({ pid, p, d, on, onPick }: { pid: string; p: Player | undefined; d: Draft; on: boolean; onPick: () => void }) {
  const members = isTeamEntry(p) ? Object.keys(p?.members ?? {}).map(m => d.players[m]?.name ?? m).join(', ') : '';
  return (
    <button type="button" className={isOut(p) ? 'tn-chip out' : 'tn-chip'} aria-pressed={on} title={members || undefined} draggable onClick={onPick}
      onDragStart={(e) => { e.dataTransfer.setData(DRAGGED, pid); e.dataTransfer.effectAllowed = 'move'; }}>
      {p?.name ?? pid}{p?.hcp !== null && p?.hcp !== undefined ? <span className="h">{p.hcp}</span> : null}{isOut(p) ? <span className="h">{p?.status}</span> : null}
    </button>
  );
}
