// «Газрын зураг»: V1's admin course map tab in the console
// (src/model/course-map.ts says what the switches are and what a flip
// writes). The switches are read once when the page opens and again at
// «Шинэчлэх». This page WRITES: a flip is saved at once, as on V1, with no
// second question, and changes how the real map behaves for everybody the
// next time it is opened. The page then shows what is stored.
//
// With no connection the database neither answers nor refuses: a read and
// a flip wait for it, and a flip that waits is stored when it is back, for
// as long as the console stays open (src/data/course-map.ts). The page says
// so once it has waited a while.
import { useEffect, useId, useRef, useState } from 'react';
import { changeCourseMap, readCourseMap } from '../data/course-map';
import type { Member } from '../data/session';
import { getLang, t, type Key } from '../i18n';
import { SWITCHES, changedAt, momentWords, switchRecord, switchesOf, withinRules, type SwitchKey } from '../model/course-map';
import { clockUB } from '../model/stats';

const WORDS: Record<SwitchKey, { name: Key; hint: Key }> = {
  ballView: { name: 'cmBallView', hint: 'cmBallViewHint' },
  plays: { name: 'cmPlays', hint: 'cmPlaysHint' },
  greenSlope: { name: 'cmGreen', hint: 'cmGreenHint' },
  zoomLock: { name: 'cmZoomLock', hint: 'cmZoomLockHint' },
};

/** The node as the database had it, and when: read, or stored by a flip. */
type Read = { raw: unknown; at: number };
/** How long the database may take to answer before the page says that it is waiting. */
const SLOW_MS = 8000;

export function CourseMapPage({ member }: { member: Member }) {
  const [read, setRead] = useState<Read | null>(null);
  const [reading, setReading] = useState(true);
  // Could not be read the last time it was asked for: the switches are locked until it is asked for again.
  const [failed, setFailed] = useState(false);
  // The flip that is being saved: its switch stands as asked until the database answers.
  const [saving, setSaving] = useState<{ key: SwitchKey; value: boolean } | null>(null);
  const [said, setSaid] = useState<'saved' | 'not-saved' | null>(null);
  // The answer that counts is the last one asked for, while the page is open.
  const asked = useRef(0);
  const id = useId();

  const load = () => {
    const mine = ++asked.current;
    setReading(true);
    setFailed(false);
    setSaid(null);
    readCourseMap().then(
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
  useEffect(() => { load(); return () => { asked.current += 1; }; }, []);

  // One thing at a time: no flip while the node is being read or another flip saved.
  const taken = reading || saving !== null;
  // No answer for a while: there is most likely no connection.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (!taken) return undefined;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, [taken]);
  const flip = (key: SwitchKey, value: boolean) => {
    if (taken || failed || !read) return;
    const mine = ++asked.current;
    setSaving({ key, value });
    setSaid(null);
    // Only this switch, merged with what the server holds now: the page's copy may be older than another admin's flip.
    changeCourseMap(current => switchRecord(current, key, value, member.id, Date.now())).then(
      (stored) => {
        if (mine !== asked.current) return;
        setRead({ raw: stored, at: Date.now() });
        setSaving(null);
        setSaid('saved');
      },
      () => {
        // Refused: the switch stands back as it is stored.
        if (mine !== asked.current) return;
        setSaving(null);
        setSaid('not-saved');
      },
    );
  };

  const switches = read ? switchesOf(read.raw) : null;
  const changed = read ? changedAt(read.raw) : null;

  return (
    <>
      <div className="head tools">
        <h1 className="title">{t('navCourseMap')}</h1>
        {read ? <span className="count">{t('readAt', { t: clockUB(read.at) })}</span> : null}
        <span className="spacer" />
        <button type="button" className="secondary" disabled={taken} onClick={load}>{t('refresh')}</button>
      </div>
      <p className="muted">{t('cmLead')}</p>
      {failed ? <p className="error" role="alert">{t('cmReadFailed')}</p> : null}
      {!read || !switches ? (failed ? null : <p className="muted" role="status">{t(slow ? 'cmSlowRead' : 'loading')}</p>) : (
        <section className="card">
          <ul className="switches">
            {SWITCHES.map((key) => {
              const mine = saving?.key === key;
              const ok = withinRules(key, switches);
              return (
                <li key={key}>
                  <label>
                    <input
                      type="checkbox" role="switch" className="switch"
                      checked={mine ? saving.value : switches[key]}
                      disabled={failed} aria-disabled={taken || undefined}
                      aria-describedby={`${id}-${key}-hint ${id}-${key}-state`}
                      onChange={e => flip(key, e.target.checked)}
                    />
                    <span className="strong">{t(WORDS[key].name)}</span>
                  </label>
                  <span id={`${id}-${key}-state`} className={mine ? 'badge' : ok ? 'badge ok' : 'badge warn'}>
                    {t(mine ? 'saving' : ok ? 'cmOk' : 'cmWarn')}
                  </span>
                  <p id={`${id}-${key}-hint`} className="quiet">{t(WORDS[key].hint)}</p>
                </li>
              );
            })}
          </ul>
          <div className="head foot">
            {changed !== null ? <span className="quiet">{t('cmChanged', { t: momentWords(changed, read.at, getLang()) })}</span> : null}
            <span className="spacer" />
            <span role="status" className={slow ? 'quiet' : 'said'}>
              {slow ? t(saving ? 'cmSlowSave' : 'cmSlowRead') : said === 'saved' ? t('saved') : ''}
            </span>
          </div>
          {said === 'not-saved' ? <p className="error" role="alert">{t('saveFailed')}</p> : null}
        </section>
      )}
    </>
  );
}
