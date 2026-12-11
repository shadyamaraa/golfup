// What a coach's own page and the two steps opened from coaching (16b)
// read, and when. All three read the coach's member's record and the
// coach's times; the page and the booking step the coach's own record among
// the coaches; the page that coach's programs; the step that moves a
// lesson the member's own lessons and the request kept for the lesson. All
// of it is read live, only while the screen is looked at, and handed on as
// the database gave it: the models read it soundly (coach-model.ts,
// book-model.ts, move-model.ts).
import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { isAddress } from '@ubgolf/core/member-coaching';
import { onServerClock } from '../data/clock';
import { onCoach, onCoachSlots, onLessonRequest, onLessons, onProgramsOf } from '../data/coaching';
import { loadMembersSurely, type PublicMember } from '../data/members';
import { useMinute } from '../ui/use-minute';

const MINUTE = 60_000;

/** What a screen reads besides the coach's member's record and times, which all three do. */
export type Wants = {
  /** The coach's own record among the coaches. */
  coach?: boolean;
  /** The coach's programs. */
  programs?: boolean;
  /** The member's own lessons. */
  lessons?: boolean;
  /** The request kept for the lesson the address names. */
  change?: boolean;
};

/**
 * What has been read so far, each as the database handed it over. What has
 * not answered yet — or is not asked for — is undefined; what answered with
 * nothing is null.
 */
export type Reads = {
  coach?: unknown;
  member?: PublicMember | null;
  slots?: unknown;
  programs?: unknown;
  lessons?: unknown;
  change?: unknown;
};

const NOTHING_READ: Reads = {};

/**
 * The readings of one screen, live, for as long as it is looked at.
 *
 * `coachId`, and `slotId` where the address names a time, are as the
 * address gives them: one that is no key is asked nothing about, and the
 * model says there is no such coach, or no such lesson.
 *
 * `read` fills in as the answers come, and keeps what it has while the
 * screen is away and asked again on coming back. `failed`: a read the
 * screen cannot be drawn without was refused or gave up — `again` starts
 * over. `ahead` is how far the database's clock is ahead of the phone's,
 * null until the app has heard from the database; `now` is the minute the
 * screen is drawn at, by the database's clock.
 */
export function useCoachReads(asked: { memberId: string; coachId: string; slotId?: string }, wants: Wants) {
  const { memberId } = asked;
  const coachId = isAddress(asked.coachId) ? asked.coachId : '';
  const slotId = asked.slotId !== undefined && isAddress(asked.slotId) ? asked.slotId : '';
  const wantsCoach = !!wants.coach;
  const wantsPrograms = !!wants.programs;
  const wantsLessons = !!wants.lessons;
  const wantsChange = !!wants.change;

  const minute = useMinute();
  // Null until the app has heard from the database: nothing is told by the hour before that.
  const [ahead, setAhead] = useState<number | null>(null);
  useEffect(() => onServerClock(setAhead), []);

  // Each start-over is a run. What is read belongs to the run, the member,
  // the coach and the time it was read for: another of any of them begins
  // with nothing read, and a failure is the failure of that one alone.
  const [run, setRun] = useState(0);
  const of = `${run}|${memberId}|${coachId}|${slotId}`;
  const [got, setGot] = useState<{ of: string; read: Reads }>({ of, read: NOTHING_READ });
  const [failedOf, setFailedOf] = useState<string | null>(null);
  const read = got.of === of ? got.read : NOTHING_READ;

  // The coach's own record, the coach's programs, the member's lessons, the
  // lesson's request: each for as long as the screen is looked at. Coming
  // back asks again, and shows what it had until the answers are there.
  useFocusEffect(useCallback(() => {
    if (!memberId || !coachId) return undefined;
    const put = (key: keyof Reads) => (value: unknown) => setGot(g => ({ of, read: { ...(g.of === of ? g.read : NOTHING_READ), [key]: value ?? null } }));
    const failed = () => setFailedOf(of);
    const offs: (() => void)[] = [];
    if (wantsCoach) offs.push(onCoach(coachId, put('coach'), failed));
    if (wantsPrograms) offs.push(onProgramsOf(coachId, put('programs'), failed));
    if (wantsLessons) offs.push(onLessons(memberId, put('lessons'), failed));
    if (wantsChange && slotId) offs.push(onLessonRequest(coachId, slotId, put('change')));
    return () => { for (const off of offs) off(); };
  }, [of, memberId, coachId, slotId, wantsCoach, wantsPrograms, wantsLessons, wantsChange]));

  // The coach's member's record. One that cannot be read fails the screen: a coach is not shown unnamed.
  useFocusEffect(useCallback(() => {
    if (!memberId || !coachId) return undefined;
    let on = true;
    loadMembersSurely([coachId]).then(
      (members) => { if (on) setGot(g => ({ of, read: { ...(g.of === of ? g.read : NOTHING_READ), member: members[coachId] ?? null } })); },
      () => { if (on) setFailedOf(of); },
    );
    return () => { on = false; };
  }, [of, memberId, coachId]));

  // The coach's times, from an hour back by the database's clock — as
  // nearly as the phone can tell it, to the minute: the clock's estimate
  // moves by a few milliseconds now and then, and that is no reason to read
  // the times again.
  const aheadMin = ahead === null ? null : Math.round(ahead / MINUTE);
  useFocusEffect(useCallback(() => {
    if (!memberId || !coachId || aheadMin === null) return undefined;
    return onCoachSlots(
      coachId, Date.now() + aheadMin * MINUTE,
      value => setGot(g => ({ of, read: { ...(g.of === of ? g.read : NOTHING_READ), slots: value ?? null } })),
      () => setFailedOf(of),
    );
  }, [of, memberId, coachId, aheadMin]));

  const again = useCallback(() => setRun(r => r + 1), []);

  return { read, failed: failedOf === of, again, run, ahead, now: minute + (ahead ?? 0) };
}
