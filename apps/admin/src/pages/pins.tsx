// «Pin»: the day's hole locations, taken where the hole is
// (src/model/pins.ts says what is kept and why nothing is refused). An
// admin stands at the hole with a phone, picks the hole and presses
// «Энд pin тавих»: the phone's most exact position is measured for ten
// seconds and stored at once. This page WRITES: a pin stored for today
// moves the flag, and the distance to it, on the real map for every player
// who opens the map after it (src/data/pins.ts).
//
// The day can be another than today: a pin put for a past day is kept for
// that day (a past tournament's pin sheet), and the map does not show it.
import { useEffect, useId, useRef, useState } from 'react';
import { askPosition, canLocate, readPins, removePin, setPin, watchPosition, type Position } from '../data/pins';
import type { Member } from '../data/session';
import { t } from '../i18n';
import { HOLES, PIN_COURSES, SAMPLE_MS, averageFixes, dayUB, fixOf, mapUrl, metres, pinDay, pinRecord, pinsOf, type Fix } from '../model/pins';
import { clockUB } from '../model/stats';

type Read = { raw: unknown; at: number; day: string };
/** How long the database may take to answer before the page says that it is waiting. */
const SLOW_MS = 8000;
/** How long the second press of «Арилгах» is waited for. */
const ASK_MS = 4000;
const COURSE = PIN_COURSES[0].key;
const acc = (a: number | null) => (a === null ? '?' : a < 10 ? a.toFixed(1) : String(Math.round(a)));

export function PinsPage({ member }: { member: Member }) {
  const [day, setDay] = useState(() => dayUB(Date.now()));
  const [hole, setHole] = useState(1);
  const [read, setRead] = useState<Read | null>(null);
  const [reading, setReading] = useState(true);
  const [failed, setFailed] = useState(false);
  // The phone's last position, and why it gives none (1: not allowed).
  const [pos, setPos] = useState<Position | null>(null);
  const [geoError, setGeoError] = useState<number | null>(canLocate() ? null : 0);
  // A measurement under way: its hole and day, and the seconds left.
  const [left, setLeft] = useState<number | null>(null);
  const run = useRef<{ hole: number; day: string; until: number; fixes: Fix[]; last: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [said, setSaid] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [asking, setAsking] = useState(false);
  const asked = useRef(0);
  const id = useId();

  const load = (of: string) => {
    const mine = ++asked.current;
    setReading(true);
    setFailed(false);
    readPins(COURSE, of).then(
      (raw) => { if (mine === asked.current) { setRead({ raw, at: Date.now(), day: of }); setReading(false); } },
      () => { if (mine === asked.current) { setFailed(true); setReading(false); } },
    );
  };
  useEffect(() => { load(day); return () => { asked.current += 1; }; }, [day]);

  // The phone's position for as long as the page is open: a fix that arrives while a pin is measured counts for it.
  useEffect(() => {
    const got = (p: Position) => {
      setGeoError(null);
      setPos(p);
      const r = run.current;
      const fix = fixOf(p.lat, p.lon, p.acc);
      if (r && fix && p.stamp !== r.last) { r.fixes.push(fix); r.last = p.stamp; }
    };
    const stop = watchPosition(got, code => setGeoError(code));
    // A phone that stands still may say nothing new by itself: ask while measuring, and now and then besides.
    const timer = setInterval(() => { askPosition(got); }, 1500);
    return () => { stop(); clearInterval(timer); run.current = null; };
  }, []);

  const taken = reading || saving || left !== null;
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (!reading && !saving) return undefined;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, [reading, saving]);
  useEffect(() => {
    if (!asking) return undefined;
    const timer = setTimeout(() => setAsking(false), ASK_MS);
    return () => clearTimeout(timer);
  }, [asking]);

  const finish = () => {
    const r = run.current;
    run.current = null;
    setLeft(null);
    if (!r) return;
    const mean = averageFixes(r.fixes);
    if (!mean) { setSaid({ kind: 'error', text: t('pinNoFix') }); return; }
    const mine = ++asked.current;
    setSaving(true);
    setPin(COURSE, r.day, r.hole, pinRecord(mean, member.id, Date.now())).then(
      () => {
        if (mine !== asked.current) return;
        setSaving(false);
        setSaid({ kind: 'ok', text: t('pinStored', { n: r.hole, a: acc(mean.acc), k: mean.n }) });
        load(r.day);
      },
      () => { if (mine === asked.current) { setSaving(false); setSaid({ kind: 'error', text: t('saveFailed') }); } },
    );
  };
  // The measurement's clock: the seconds left, then the store.
  useEffect(() => {
    if (left === null) return undefined;
    const timer = setInterval(() => {
      const r = run.current;
      if (!r) return;
      const ms = r.until - Date.now();
      if (ms <= 0) finish(); else setLeft(Math.ceil(ms / 1000));
    }, 250);
    return () => clearInterval(timer);
  }, [left !== null]);

  const start = () => {
    if (taken || geoError !== null) return;
    setSaid(null);
    setAsking(false);
    // Only what arrives from now on counts: the last position may be from the walk to the hole.
    run.current = { hole, day, until: Date.now() + SAMPLE_MS, fixes: [], last: pos?.stamp ?? -1 };
    setLeft(Math.ceil(SAMPLE_MS / 1000));
  };
  const drop = () => {
    if (taken) return;
    if (!asking) { setAsking(true); return; }
    setAsking(false);
    setSaid(null);
    const mine = ++asked.current;
    setSaving(true);
    const of = day, which = hole;
    removePin(COURSE, of, which).then(
      () => { if (mine === asked.current) { setSaving(false); setSaid({ kind: 'ok', text: t('pinRemoved', { n: which }) }); load(of); } },
      () => { if (mine === asked.current) { setSaving(false); setSaid({ kind: 'error', text: t('saveFailed') }); } },
    );
  };

  const today = dayUB(Date.now());
  const pins = read && read.day === day ? pinsOf(read.raw) : null;
  const pin = pins?.get(hole) ?? null;
  const here = pos && pin ? metres(pos, pin) : null;
  const gpsWords = geoError === 1 ? t('pinGpsDenied') : geoError === 0 ? t('pinGpsNone') : geoError !== null && !pos ? t('pinGpsFailed')
    : !pos ? t('pinGpsWait') : t('pinGps', { a: acc(pos.acc) }) + (here !== null ? ` · ${t('pinFromPin', { m: Math.round(here) })}` : '');
  const url = mapUrl(COURSE, hole);

  return (
    <>
      <div className="head tools">
        <h1 className="title">{t('navPins')}</h1>
        {read ? <span className="count">{t('readAt', { t: clockUB(read.at) })}</span> : null}
        <span className="spacer" />
        <button type="button" className="secondary" disabled={taken} onClick={() => load(day)}>{t('refresh')}</button>
      </div>
      <p className="muted">{t('pinLead')}</p>
      <section className="card pins">
        <div className="head">
          <label className="field">
            <span className="field-label">{t('pinDay')}</span>
            <input
              type="date" value={day} disabled={taken} max="2099-12-31"
              onChange={(e) => { const d = pinDay(e.target.value); if (d) { setSaid(null); setAsking(false); setRead(null); setDay(d); } }}
            />
          </label>
          <span className="quiet">{PIN_COURSES[0].name} · {day === today ? t('pinDayToday') : t('pinDayOther')}</span>
        </div>
        <div className="holes" role="group" aria-label={t('pinHoles')}>
          {HOLES.map(n => (
            <button
              key={n} type="button" className={pins?.has(n) ? 'hole set' : 'hole'} aria-pressed={n === hole} disabled={left !== null || saving}
              aria-label={t(pins?.has(n) ? 'pinHoleSet' : 'pinHole', { n })}
              onClick={() => { setHole(n); setSaid(null); setAsking(false); }}
            >{n}</button>
          ))}
        </div>
        <p className={geoError !== null && !pos ? 'error' : 'gps'} role="status" id={`${id}-gps`}>{gpsWords}</p>
        <button type="button" className="big" disabled={taken || failed || !pins || geoError === 0 || geoError === 1} aria-describedby={`${id}-gps`} onClick={start}>
          {left !== null ? t('pinMeasuring', { s: left }) : t(pin ? 'pinSetAgain' : 'pinSet', { n: hole })}
        </button>
        <p className="strong" id={`${id}-now`}>
          {!pins ? (failed ? '' : t(slow ? 'pinSlow' : 'loading'))
            : pin ? t('pinNow', { n: hole, lat: pin.lat.toFixed(6), lon: pin.lon.toFixed(6), a: acc(pin.acc) })
              : t('pinNoneYet', { n: hole })}
        </p>
        <div className="head">
          <button type="button" className="secondary" disabled={taken || !pin} onClick={drop}>{t(asking ? 'pinRemoveAsk' : 'pinRemove')}</button>
          {url && day === today ? <a href={url} target="_blank" rel="noreferrer">{t('pinOnMap')}</a> : null}
          <span className="spacer" />
          <span role="status" className={said?.kind === 'ok' ? 'said' : 'quiet'}>{saving ? t(slow ? 'pinSlow' : 'saving') : said?.kind === 'ok' ? said.text : ''}</span>
        </div>
        {said?.kind === 'error' ? <p className="error" role="alert">{said.text}</p> : null}
        {failed ? <p className="error" role="alert">{t('pinReadFailed')}</p> : null}
      </section>
      {pins && pins.size ? (
        <div className="scroll">
          <table className="tight">
            <thead><tr><th>{t('pinColHole')}</th><th>{t('pinColPos')}</th><th className="r">{t('pinColAcc')}</th><th className="r">{t('pinColWhen')}</th><th>{t('pinColBy')}</th></tr></thead>
            <tbody>
              {[...pins].map(([n, p]) => (
                <tr key={n}>
                  <td className="strong">{n}</td>
                  <td>{p.lat.toFixed(6)}, {p.lon.toFixed(6)}</td>
                  <td className="r">{p.acc === null ? '' : `±${acc(p.acc)} ${t('pinMetre')}`}</td>
                  <td className="r">{p.at ? `${dayUB(p.at) === day ? '' : `${dayUB(p.at)} `}${clockUB(p.at)}` : ''}</td>
                  <td className="quiet">{p.by === member.id ? member.name : p.by}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </>
  );
}
