// What the coaching page (16) reads, and when. It starts from four lists —
// the coaches, the member's lessons, the programs, those the member asked to
// join — and they tell what else is wanted: the record of each coach a row
// names, a coach's times, a lesson's request to move it, the number of a
// coach whose lesson is too late to cancel (coaching-model.ts:
// coachingState). All of it is read only while the page is looked at, and
// handed on as one page once the whole of it is there.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect, useIsFocused } from 'expo-router';
import { onServerClock } from '../data/clock';
import { onCoachPrograms, onCoachSlots, onCoaches, onJoinedPrograms, onLessonRequest, onLessons } from '../data/coaching';
import { loadCoachPhone, loadMembersSurely } from '../data/members';
import { getLang, t } from '../i18n';
import { useMinute } from '../ui/use-minute';
import { useSlow } from '../ui/use-slow';
import { NOTHING_READ, coachingState, prune, type List, type Page, type Read } from './coaching-model';

const MINUTE = 60_000;
const NOT_YET = { needs: null, page: null };

/**
 * One reading for each key in `keys` — a line of them, «|» between — kept
 * for as long as its key is asked for and the page is looked at. When the
 * line changes, a key that stays keeps its reading: only what is new is
 * started, and what is no longer asked for stopped. When `start` is another
 * function, every reading starts over.
 */
function useReadings(keys: string, start: (key: string) => () => void) {
  const live = useRef(new Map<string, () => void>());
  const focused = useIsFocused();
  useEffect(() => {
    const held = live.current;
    const want = new Set(focused && keys ? keys.split('|') : []);
    for (const [key, stop] of held) if (!want.has(key)) { stop(); held.delete(key); }
    for (const key of want) if (!held.has(key)) held.set(key, start(key));
  }, [focused, keys, start]);
  // Declared after the effect above, so that on another `start` the old
  // readings are stopped here before the new ones are started there; and
  // every reading ends with the page.
  useEffect(() => {
    const held = live.current;
    return () => { for (const stop of held.values()) stop(); held.clear(); };
  }, [start]);
}

/**
 * The page for this member, live.
 *
 * `hold`: a change the member made is on its way. The database's client
 * shows a change as made the moment it is sent, and takes it back if the
 * database refuses it; so until the answer is there the page stands as it
 * was, and a lesson is not seen to go and then to come back.
 *
 * `page` is null until the first whole page is read; after that the last
 * whole one stays while something new is on its way. `failed`: a read the
 * page cannot be drawn without was refused or gave up — `again` starts
 * over. `ahead` is how far the database's clock is ahead of the phone's,
 * which what the page says by the hour goes by.
 */
export function useCoaching(memberId: string, hold: boolean) {
  const lang = getLang();
  const minute = useMinute();
  // Null until the app has heard from the database: nothing is told by the hour before that.
  const [ahead, setAhead] = useState<number | null>(null);
  useEffect(() => onServerClock(setAhead), []);

  // Each start-over is a run: a failure belongs to the run it happened in.
  const [run, setRun] = useState(0);
  const [failedRun, setFailedRun] = useState(-1);
  const [read, setRead] = useState<Read>(NOTHING_READ);
  const [shown, setShown] = useState<Page | null>(null);

  // The four lists, for as long as the page is looked at. Coming back asks
  // again, and shows what it had until the answers are there.
  useFocusEffect(useCallback(() => {
    if (!memberId) return undefined;
    const failed = () => setFailedRun(run);
    const put = (list: List) => (value: unknown) => setRead(r => ({ ...r, [list]: value ?? null }));
    const offs = [
      onCoaches(put('coaches'), failed),
      onLessons(memberId, put('lessons'), failed),
      onCoachPrograms(put('programs'), failed),
      onJoinedPrograms(memberId, put('joined'), failed),
    ];
    return () => { for (const off of offs) off(); };
  }, [memberId, run]));

  const now = minute + (ahead ?? 0);
  const state = useMemo(
    () => (ahead === null ? NOT_YET : coachingState(read, { memberId, now, lang, t })),
    [ahead, read, memberId, now, lang],
  );

  // What a whole page no longer asks for is let go of, so that it is asked
  // for afresh if it is wanted again.
  if (state.page && state.needs) {
    const pruned = prune(read, state.needs);
    if (pruned !== read) setRead(pruned);
  }
  if (!hold && state.page && state.page !== shown) setShown(state.page);

  // What the lists ask for, each as a line of text: a list that comes to the
  // same thing again does not start its reads over.
  const { needs } = state;
  const memberIds = needs ? needs.members.join(' ') : '';
  const slotIds = needs ? needs.slots.join('|') : '';
  const asks = needs ? needs.changes.map(c => `${c.key} ${c.coachId} ${c.slotId}`).join('|') : '';
  const phoneIds = needs ? needs.phones.join('|') : '';

  // The members the rows name. One that cannot be read fails the page: a coach is not listed unnamed.
  useFocusEffect(useCallback(() => {
    if (!memberIds) return undefined;
    let on = true;
    loadMembersSurely(memberIds.split(' ')).then(
      (members) => { if (on) setRead(r => ({ ...r, members: { ...r.members, ...members } })); },
      () => { if (on) setFailedRun(run); },
    );
    return () => { on = false; };
  }, [memberIds, run]));

  // Each coach's times, from an hour back by the database's clock — as
  // nearly as the phone can tell it, to the minute: the clock's estimate
  // moves by a few milliseconds now and then, and that is no reason to read
  // the times again. A coach who stays on the page keeps their reading when
  // another comes or goes.
  const aheadMin = ahead === null ? null : Math.round(ahead / MINUTE);
  const startTimes = useCallback((id: string) => onCoachSlots(
    id, Date.now() + (aheadMin ?? 0) * MINUTE,
    value => setRead(r => ({ ...r, slots: { ...r.slots, [id]: value ?? null } })),
    () => setFailedRun(run),
  ), [aheadMin, run]);
  useReadings(aheadMin === null ? '' : slotIds, startTimes);

  // A lesson's request to move it: each lesson's own reading, kept while the
  // lesson stands — the requests come to be asked after coach by coach, as
  // the times come in.
  const startAsk = useCallback((ask: string) => {
    const [key, coachId, slotId] = ask.split(' ');
    return onLessonRequest(coachId, slotId, value => setRead(r => ({ ...r, changes: { ...r.changes, [key]: value ?? null } })));
  }, []);
  useReadings(asks, startAsk);

  // The number of a coach whose lesson is too late to cancel here: asked
  // for once, for as long as it is wanted.
  const startPhone = useCallback((id: string) => {
    let on = true;
    loadCoachPhone(id).then((phone) => { if (on) setRead(r => ({ ...r, phones: { ...r.phones, [id]: phone } })); });
    return () => { on = false; };
  }, []);
  useReadings(phoneIds, startPhone);

  const failed = failedRun === run;
  const page = failed ? null : hold ? shown : (state.page ?? shown);
  const slow = useSlow(!failed && !page, run);
  const again = useCallback(() => {
    setRead(NOTHING_READ);
    setShown(null);
    setRun(r => r + 1);
  }, []);

  return { page, failed, slow, again, ahead };
}
