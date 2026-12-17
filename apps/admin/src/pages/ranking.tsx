// «Чансаа» (#/ranking, an admin's): V1's admin ranking tab in the console
// (src/model/ranking.ts says what the place holds and what an upload
// stores; src/model/ranking-file.ts how a file is read). The ranking as it
// stands is listed as the app lists it; «Файл сонгох» reads a spreadsheet or
// a text file, and the ranking it comes to is shown above the one that
// stands, with how the file was read, before anything is stored. The place
// is read once when the page opens and again at «Шинэчлэх».
//
// This page WRITES: what is stored here is the ranking members see, on the
// member site and in the app. An upload is stored only where the ranking is
// still as the page read it; where somebody changed it meanwhile nothing is
// stored, and the upload is shown again, folded into what stands there now.
//
// With no connection the database neither answers nor refuses: a read and a
// write wait for it (src/data/ranking.ts), and the page says so once it has
// waited a while.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { changeRanking, readRanking } from '../data/ranking';
import { getLang, t, type Key } from '../i18n';
import { momentWords } from '../model/course-map';
import { found } from '../model/list';
import { ifSeen } from '../model/news';
import { MOST_NAME, MOST_PLACE, MOST_POINTS_WORD, MOST_RANKED, namedTwice, rankingOf, uploadErrors, uploadOf, type Move, type Moves, type Ranking, type Row, type Upload, type UploadError } from '../model/ranking';
import { MOST_COLUMNS, MOST_FILE, MOST_ROWS, columnName, entriesOf, type Parsed } from '../model/ranking-file';
import { shown } from '../model/schedule';
import { clockUB } from '../model/stats';
import { READ_LIMIT_MS, readSheet, type Reading, type SheetRead } from '../ui/sheet';
import { SLOW_MS, held, keyboardAt, useFocusOn } from '../ui/write';

/** The most letters of a file's name, or of a name or points a refusal quotes. */
const MOST_QUOTED = 60;

/** The place as the database had it, and when it was read. */
type Read = { raw: unknown; at: number };
/** What the last save came to: stored, refused, or left alone because the ranking had been changed meanwhile. */
type Said = 'stored' | 'refused' | 'changed';
type Unread = Extract<SheetRead, { ok: false }>['why'];
/** The file that was chosen: being read, not read and why, or what was read of it and when. */
type Picked =
  | { name: string; state: 'reading' }
  | { name: string; state: 'unread'; why: Unread }
  | { name: string; state: 'read'; parsed: Parsed; sheet: string; sheets: number; at: number };
/** What a file's rows come to: what they are refused for, and, where there are rows, the ranking they would be stored as. */
type Folded = { errors: UploadError[]; upload: Upload | null; twice: number };

const UNREAD: Record<Unread, Key> = {
  kind: 'rkFileKind', size: 'rkFileSize', text: 'rkFileText', large: 'rkFileLarge', read: 'rkFileRead', library: 'rkFileLibrary', time: 'rkFileTime',
};
const KIND: Record<Upload['kind'], Key> = { first: 'rkKindFirst', correction: 'rkKindCorrection', new: 'rkKindNew', unlike: 'rkKindUnlike' };
/** Did any row move, stay or come in: where none did there is nothing to count. */
const anyMove = (m: Moves) => m.up + m.down + m.same + m.fresh > 0;

export function RankingPage() {
  const [read, setRead] = useState<Read | null>(null);
  const [reading, setReading] = useState(true);
  // What is typed to find a name in the ranking.
  const [query, setQuery] = useState('');
  // Could not be read the last time it was asked for: nothing can be stored until it is asked for again.
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [said, setSaid] = useState<Said | null>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  // The answer that counts is the last one asked for, while the page is open: of the database, and of a file.
  const asked = useRef(0);
  const fileAsked = useRef(0);
  const fileReading = useRef<Reading | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const chooseId = `${id}-choose`;
  const panelId = `${id}-upload`;
  const focusOn = useFocusOn();

  const load = () => {
    const mine = ++asked.current;
    setReading(true);
    setFailed(false);
    setSaid(null);
    readRanking().then(
      (raw) => {
        if (mine !== asked.current) return;
        setRead({ raw, at: Date.now() });
        setReading(false);
      },
      () => {
        if (mine !== asked.current) return;
        setFailed(true);
        setReading(false);
      },
    );
  };
  useEffect(() => {
    load();
    return () => { asked.current += 1; fileAsked.current += 1; fileReading.current?.stop(); };
  }, []);

  // One thing at a time: no save while the place is being read or another save is on its way.
  const taken = reading || saving;
  const locked = taken || failed;
  // No answer for a while: there is most likely no connection.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (!taken) return undefined;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, [taken]);

  /** Read a file that was chosen. A file chosen before it, still being read, is let go. */
  const take = (file: File) => {
    if (locked || !read) return;
    fileReading.current?.stop();
    const mine = ++fileAsked.current;
    const one = readSheet(file);
    fileReading.current = one;
    setSaid(null);
    setPicked({ name: file.name, state: 'reading' });
    focusOn(panelId);
    void one.answer.then((answer) => {
      if (mine !== fileAsked.current) return;
      fileReading.current = null;
      setPicked(answer.ok
        ? { name: file.name, state: 'read', parsed: entriesOf(answer.rows), sheet: answer.sheet, sheets: answer.sheets, at: Date.now() }
        : { name: file.name, state: 'unread', why: answer.why });
    });
  };
  const close = () => {
    if (saving) return;
    fileAsked.current += 1;
    fileReading.current?.stop();
    fileReading.current = null;
    setPicked(null);
    setSaid(null);
    focusOn(chooseId);
  };

  // What the file comes to, folded into the ranking as the page holds it now.
  const folded = useMemo((): Folded | null => {
    if (!read || picked?.state !== 'read') return null;
    const { entries } = picked.parsed;
    return { errors: uploadErrors(entries), upload: entries.length ? uploadOf(read.raw, entries, picked.at) : null, twice: namedTwice(entries) };
  }, [read, picked]);

  const save = () => {
    if (locked || !read || picked?.state !== 'read' || !folded || folded.errors.length) return;
    const mine = ++asked.current;
    const still = keyboardAt();
    const seen = read.raw;
    const next = uploadOf(seen, picked.parsed.entries, Date.now()).record;
    setSaving(true);
    setSaid(null);
    changeRanking(ifSeen(seen, next)).then(
      (answer) => {
        if (mine !== asked.current) return;
        // Stored or not, what the server holds now is what the page shows.
        setRead({ raw: answer.value, at: Date.now() });
        setSaving(false);
        setSaid(answer.stored ? 'stored' : 'changed');
        if (!answer.stored) return;
        setPicked(null);
        if (still()) focusOn(chooseId);
      },
      () => {
        if (mine !== asked.current) return;
        setSaving(false);
        setSaid('refused');
      },
    );
  };

  const ranking = read ? rankingOf(read.raw) : null;
  const choose = () => { if (!locked) input.current?.click(); };

  return (
    <>
      <div className="head tools">
        <h1 className="title">{t('navRanking')}</h1>
        {read ? <span className="count">{t('readAt', { t: clockUB(read.at) })}</span> : null}
        <span className="spacer" />
        {/* Reading again starts an upload again: not while a file is open. */}
        <button type="button" className="secondary" {...held(taken || picked !== null, reading)} onClick={() => { if (!taken && picked === null) load(); }}>{t('refresh')}</button>
      </div>
      <div className="lead">
        <p className="muted">{t('rkLead')}</p>
        <p className="quiet" role="status">{read && slow ? t(saving ? 'slowSave' : 'slowRead') : ''}</p>
      </div>
      {failed ? <p className="error" role="alert">{t('rkReadFailed')}</p> : null}
      {!read || !ranking ? (failed ? null : <p className="muted" role="status">{t(slow ? 'slowRead' : 'loading')}</p>) : (
        <div className="wide-cols">
          {picked ? (
            <UploadCard headId={panelId} picked={picked} folded={folded} locked={locked} saving={saving} said={said} onSave={save} onChoose={choose} onClose={close} />
          ) : null}
          <section className="card" aria-labelledby={`${id}-now`}>
            <div className="head">
              <h2 id={`${id}-now`}>{t('rkCurrent')}</h2>
              <span className="count">{t('rkCount', { n: ranking.rows.length })}</span>
              <span className="spacer" />
              <span role="status" className="said">{said === 'stored' ? t('saved') : ''}</span>
              <button id={chooseId} type="button" disabled={locked} onClick={choose}>{t('rkChoose')}</button>
              <input
                ref={input} type="file" accept=".xlsx,.xls,.csv" hidden
                onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) take(file); }}
              />
            </div>
            <Facts ranking={ranking} now={read.at} />
            {ranking.more ? <p className="quiet">{t('rkMore', { n: MOST_RANKED })}</p> : null}
            {ranking.rows.length === 0 ? <p className="muted pad">{t('rkEmpty')}</p> : (
              <>
                <div className="filters">
                  <input type="search" aria-label={t('findInList')} placeholder={t('findInList')} value={query} onChange={e => setQuery(e.target.value)} maxLength={80} />
                </div>
                <div className="scroll">
                  <RankingTable rows={ranking.rows.filter(r => found(query, r.name))} label={t('rkCurrent')} />
                  {ranking.rows.some(r => found(query, r.name)) ? null : <p className="muted pad">{t('nothingFound')}</p>}
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
}

/** When a ranking was uploaded, and what its rows' moves are told against. */
function Facts({ ranking, now }: { ranking: Ranking; now: number }) {
  const lang = getLang();
  const { against, moves } = ranking;
  if (ranking.updatedAt === null && against === null && ranking.rows.length === 0) return null;
  return (
    <p className="quiet facts">
      {ranking.updatedAt !== null ? <span>{t('rkUpdated', { t: momentWords(ranking.updatedAt, now, lang) })}</span> : null}
      {against === null ? (ranking.rows.length ? <span>{t('rkAgainstNone')}</span> : null) : (
        <>
          <span>{against === 'undated' ? t('rkAgainstUndated') : t('rkAgainst', { t: momentWords(against, now, lang) })}</span>
          {anyMove(moves) ? <span>{t('rkMoves', moves)}</span> : null}
        </>
      )}
    </p>
  );
}

/** How a row moved, as a mark with its words for a reader that does not see it. */
function MoveMark({ move }: { move: Move | null }) {
  if (!move) return null;
  if (move.dir === 'new') return <span className="badge warn">{t('rkNew')}</span>;
  if (move.dir === 'same') return <span className="move same"><span aria-hidden="true">–</span><span className="sr">{t('rkSame')}</span></span>;
  return (
    <span className={`move ${move.dir}`}>
      <span aria-hidden="true">{move.dir === 'up' ? '▲' : '▼'}{move.by}</span>
      <span className="sr">{t(move.dir === 'up' ? 'rkUp' : 'rkDown', { n: move.by })}</span>
    </span>
  );
}

function RankingTable({ rows, label }: { rows: Row[]; label: string }) {
  return (
    <table className="rank" aria-label={label}>
      <thead><tr>
        <th scope="col" className="r">{t('rkColPlace')}</th><th scope="col">{t('rkColName')}</th>
        <th scope="col" className="r">{t('rkColPoints')}</th><th scope="col">{t('rkColMove')}</th>
      </tr></thead>
      <tbody>
        {rows.map((r, i) => (
          // A list has no key of its own for a row: two rows may hold one place and one name.
          <tr key={i}>
            <td className="r strong">{r.place ?? '—'}</td>
            <td><span className="words">{r.name}</span></td>
            <td className="r">{r.points}</td>
            <td className="move">{<MoveMark move={r.move} />}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** What an upload is refused for, in words. */
function refusal(e: UploadError): string {
  switch (e.kind) {
    case 'empty': return t('rkErrEmpty');
    case 'many': return t('rkErrMany', { n: e.n, most: MOST_RANKED });
    case 'name-figures': return t('rkErrNameFigures', { n: e.n, name: shown(e.name, MOST_QUOTED) });
    case 'name-long': return t('rkErrNameLong', { n: e.n, name: shown(e.name, MOST_QUOTED), most: MOST_NAME });
    case 'place': return t('rkErrPlace', { n: e.n, name: shown(e.name, MOST_QUOTED), place: e.place, most: MOST_PLACE });
    case 'points': return t('rkErrPoints', { n: e.n, name: shown(e.name, MOST_QUOTED), points: shown(e.points, MOST_QUOTED), most: MOST_POINTS_WORD });
  }
}

/** How a file's columns were told, in words. */
function columnsWords(p: Parsed): string {
  const column = (at: number) => (at < 0 ? t('rkNoColumn') : t('rkColumn', { c: columnName(at) }));
  return t('rkColumns', { rank: column(p.columns.rank), name: column(p.columns.name), points: column(p.columns.points) });
}

/**
 * The file that was chosen, above the ranking that stands: while it is
 * read, why it could not be, or what was read of it: how its columns were
 * told, what the upload is to the ranking that stands, and the ranking it
 * would be stored as. It is stored from here, where nothing in it is
 * refused.
 */
function UploadCard({ headId, picked, folded, locked, saving, said, onSave, onChoose, onClose }: {
  headId: string; picked: Picked; folded: Folded | null; locked: boolean; saving: boolean; said: Said | null;
  onSave: () => void; onChoose: () => void; onClose: () => void;
}) {
  const parsed = picked.state === 'read' ? picked.parsed : null;
  const upload = folded?.upload ?? null;
  const errors = folded?.errors ?? [];
  const storable = upload !== null && errors.length === 0;
  return (
    <section className="card upload" aria-labelledby={headId}>
      <div className="head">
        <h2 id={headId} tabIndex={-1}>{t('rkUploadTitle')}</h2>
        <span className="count words">{shown(picked.name, MOST_QUOTED)}</span>
      </div>
      <p className="quiet" role="status">
        {picked.state === 'reading' ? t('rkReading') : parsed ? t('rkReadCount', { n: parsed.entries.length }) : ''}
      </p>
      {picked.state === 'unread' ? (
        <p className="error" role="alert">
          {t(UNREAD[picked.why], { mb: MOST_FILE / (1024 * 1024), rows: MOST_ROWS, cols: MOST_COLUMNS, s: READ_LIMIT_MS / 1000 })}
        </p>
      ) : null}
      {picked.state === 'read' && parsed ? (
        <>
          {parsed.columns.name >= 0 ? (
            <p className="quiet how">
              {picked.sheets > 1 ? <span>{t('rkSheet', { n: picked.sheets, name: shown(picked.sheet, MOST_QUOTED) })}</span> : null}
              <span>{t(parsed.headed ? 'rkHeaded' : 'rkUnheaded')}</span>
              <span>{columnsWords(parsed)}</span>
              {parsed.columns.rank < 0 ? <span>{t(parsed.byPoints ? 'rkByPoints' : 'rkByRows')}</span> : null}
            </p>
          ) : null}
          {errors.length ? (
            <div role="alert">
              <ul className="errors">{errors.map(e => <li key={e.kind}>{refusal(e)}</li>)}</ul>
              <p className="error">{t('rkFix')}</p>
            </div>
          ) : null}
          {upload && storable ? (
            <p className="quiet how">
              <span className="kind">{t(KIND[upload.kind])}</span>
              {upload.ranking.against !== null && anyMove(upload.ranking.moves) ? <span>{t('rkMoves', upload.ranking.moves)}</span> : null}
              {folded && folded.twice > 0 ? <span>{t('rkTwice', { n: folded.twice })}</span> : null}
            </p>
          ) : null}
          {upload && upload.ranking.rows.length ? (
            <div className="rank-box" role="region" aria-label={t('rkUploadTitle')} tabIndex={0}>
              <RankingTable rows={upload.ranking.rows} label={t('rkUploadTitle')} />
            </div>
          ) : null}
        </>
      ) : null}
      <div className="head foot">
        {storable ? <button type="button" {...held(locked, saving)} onClick={onSave}>{saving ? t('saving') : t('save')}</button> : null}
        <button type="button" className="secondary" disabled={locked} onClick={onChoose}>{t('rkChooseOther')}</button>
        <button type="button" className="secondary" disabled={saving} onClick={onClose}>{t('cancel')}</button>
      </div>
      {said === 'changed' ? <p className="error" role="alert">{t('rkChanged')}</p> : null}
      {said === 'refused' ? <p className="error" role="alert">{t('saveFailed')}</p> : null}
    </section>
  );
}
