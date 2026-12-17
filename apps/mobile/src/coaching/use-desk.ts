// What a coach's own desk (16d · Миний хуваарь) reads, and when. It starts
// from six places — the member's own record among the coaches, their times,
// the bookings of those times, the requests to move a lesson that wait on
// them, their programs, and who asked to join each — and those tell whose
// name and number the rows say (desk-model.ts: deskState). All of it is
// read live, only while the desk is looked at, and handed on as one page
// once the whole of it is there.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { onServerClock } from '../data/clock';
import { onCoach, onCoachAsked, onCoachBookings, onCoachRequests, onCoachSlots, onProgramsOf } from '../data/coaching';
import { loadMembersSurely, loadPlayerPhones } from '../data/members';
import { getLang, t } from '../i18n';
import { useMinute } from '../ui/use-minute';
import { useSlow } from '../ui/use-slow';
import { NOTHING_READ, deskState, type DeskPage, type DeskRead, type DeskState, type List } from './desk-model';

const MINUTE = 60_000;
const NOT_YET: DeskState = { state: 'reading', people: null };

/**
 * The desk of this member, live.
 *
 * `hold`: a change the coach made is on its way. The database's client
 * shows a change as made the moment it is sent, and takes it back if the
 * database refuses it; so until the answer is there the desk stands as it
 * was, and a lesson is not seen to go and then to come back.
 *
 * `page` is null until the first whole page is read; after that the last
 * whole one stays while something new is on its way. `none`: the member is
 * not a coach taking bookings, so there is no desk to show. `failed`: a
 * read the desk cannot be drawn without was refused or gave up — `again`
 * starts over. `ahead` is how far the database's clock is ahead of the
 * phone's, which the desk tells the hour by. `read` is what the six places
 * hold just now, each as the database handed it over: a change is checked
 * against it at the press.
 */
export function useDesk(memberId: string, hold: boolean) {
  const lang = getLang();
  const minute = useMinute();
  // Null until the app has heard from the database: nothing is told by the hour before that.
  const [ahead, setAhead] = useState<number | null>(null);
  useEffect(() => onServerClock(setAhead), []);

  // Each start-over is a run: a failure belongs to the run it happened in.
  const [run, setRun] = useState(0);
  const [failedRun, setFailedRun] = useState(-1);
  const [read, setRead] = useState<DeskRead>(NOTHING_READ);
  const [shown, setShown] = useState<DeskPage | null>(null);

  // The coach's own record, their programs and who asked to join each, for
  // as long as the desk is looked at. Coming back asks again, and shows
  // what it had until the answers are there.
  useFocusEffect(useCallback(() => {
    if (!memberId) return undefined;
    const failed = () => setFailedRun(run);
    const put = (list: List) => (value: unknown) => setRead(r => ({ ...r, [list]: value ?? null }));
    const offs = [
      onCoach(memberId, put('coach'), failed),
      onProgramsOf(memberId, put('programs'), failed),
      onCoachAsked(memberId, put('enrollments'), failed),
    ];
    return () => { for (const off of offs) off(); };
  }, [memberId, run]));

  // Their times, the bookings of those and the requests that wait on them,
  // each from an hour back by the database's clock — as nearly as the phone
  // can tell it, to the minute: the clock's estimate moves by a few
  // milliseconds now and then, and that is no reason to read them again.
  const aheadMin = ahead === null ? null : Math.round(ahead / MINUTE);
  useFocusEffect(useCallback(() => {
    if (!memberId || aheadMin === null) return undefined;
    const failed = () => setFailedRun(run);
    const put = (list: List) => (value: unknown) => setRead(r => ({ ...r, [list]: value ?? null }));
    const from = Date.now() + aheadMin * MINUTE;
    const offs = [
      onCoachSlots(memberId, from, put('slots'), failed),
      onCoachBookings(memberId, from, put('bookings'), failed),
      onCoachRequests(memberId, from, put('changes'), failed),
    ];
    return () => { for (const off of offs) off(); };
  }, [memberId, aheadMin, run]));

  const now = minute + (ahead ?? 0);
  const state = useMemo(
    () => (ahead === null ? NOT_YET : deskState(read, { memberId, now, lang, t })),
    [ahead, read, memberId, now, lang],
  );
  if (!hold && state.state === 'page' && state.page !== shown) setShown(state.page);
  // No desk: the page that stood is not what comes back if there is a desk again.
  if (!hold && state.state === 'none' && shown !== null) setShown(null);

  // The members the rows name, as a line of text: a list that comes to the
  // same members again does not ask after them again.
  const people = state.state === 'none' || !state.people ? '' : state.people.join(' ');

  // Their public records and their numbers, in one answer. A record that
  // cannot be read fails the desk: a lesson is not listed with nobody to
  // name. A number that cannot be read is none, and its row stands without.
  useFocusEffect(useCallback(() => {
    if (!people) return undefined;
    let on = true;
    const ids = people.split(' ');
    Promise.all([loadMembersSurely(ids), loadPlayerPhones(ids)]).then(
      ([members, phones]) => {
        if (!on) return;
        const numbers = Object.fromEntries(ids.map(id => [id, phones[id] ?? '']));
        setRead(r => ({ ...r, members: { ...r.members, ...members }, phones: { ...r.phones, ...numbers } }));
      },
      () => { if (on) setFailedRun(run); },
    );
    return () => { on = false; };
  }, [people, run]));

  const failed = failedRun === run;
  const none = !failed && !hold && state.state === 'none';
  const page = failed || none ? null : hold ? shown : state.state === 'page' ? state.page : shown;
  const slow = useSlow(!failed && !none && !page, run);
  const again = useCallback(() => {
    setRead(NOTHING_READ);
    setShown(null);
    setRun(r => r + 1);
  }, []);

  return { page, none, failed, slow, again, ahead, read };
}
