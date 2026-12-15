// What a program's own page and the step that asks to join it (16c) read,
// and when. Both read the program, its coach's own record among the
// coaches, the coach's member's record and the member's own request to
// join it — the first, the second and the last live, only while the screen
// is looked at. The page reads besides: the program on the member's own
// list, live; the poster, once and by itself, where the program says it
// has one; and the coach's number, once a request of the member's stands.
// All of it is handed on as the database gave it: the models read it
// soundly (program-model.ts, join-program-model.ts).
import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { enrollKey } from '@ubgolf/core/coaching-programs';
import { isAddress } from '@ubgolf/core/member-coaching';
import { onServerClock } from '../data/clock';
import { loadPoster, onCoach, onListedProgram, onProgram, onProgramRequest } from '../data/coaching';
import { loadCoachPhone, loadMembersSurely, type PublicMember } from '../data/members';

/** What a screen reads besides the program, its coach and the member's own request, which both do. */
export type Wants = {
  /** The program on the member's own list. */
  entry?: boolean;
  /** The poster, where the program says it has one. */
  poster?: boolean;
  /** The coach's number, where a request of the member's stands. */
  phone?: boolean;
};

/**
 * What has been read so far, each as the database handed it over. What has
 * not answered yet — or is not asked for — is undefined; what answered with
 * nothing is null.
 */
export type Reads = {
  coach?: unknown;
  member?: PublicMember | null;
  program?: unknown;
  request?: unknown;
  entry?: unknown;
  poster?: unknown;
  phone?: unknown;
};

const NOTHING_READ: Reads = {};

/**
 * The readings of one screen, live, for as long as it is looked at.
 *
 * `coachId` and `programId` are as the address gives them: one that is no
 * key is asked nothing about, and the model says there is no such program.
 *
 * `read` fills in as the answers come, and keeps what it has while the
 * screen is away and asked again on coming back. `failed`: a read the
 * screen cannot be drawn without was refused or gave up — `again` starts
 * over. A poster or a coach's number that cannot be read fails nothing:
 * the page stands without it. `ahead` is how far the database's clock is
 * ahead of the phone's, null until the app has heard from the database.
 */
export function useProgramReads(asked: { memberId: string; coachId: string; programId: string }, wants: Wants) {
  const { memberId } = asked;
  const coachId = isAddress(asked.coachId) ? asked.coachId : '';
  const programId = isAddress(asked.programId) ? asked.programId : '';
  const wantsEntry = !!wants.entry;
  const wantsPoster = !!wants.poster;
  const wantsPhone = !!wants.phone;

  // Null until the app has heard from the database: a request is made at no moment before that.
  const [ahead, setAhead] = useState<number | null>(null);
  useEffect(() => onServerClock(setAhead), []);

  // Each start-over is a run. What is read belongs to the run, the member,
  // the coach and the program it was read for: another of any of them
  // begins with nothing read, and a failure is the failure of that one alone.
  const [run, setRun] = useState(0);
  const of = `${run}|${memberId}|${coachId}|${programId}`;
  const [got, setGot] = useState<{ of: string; read: Reads }>({ of, read: NOTHING_READ });
  const [failedOf, setFailedOf] = useState<string | null>(null);
  const read = got.of === of ? got.read : NOTHING_READ;
  const whole = !!memberId && !!coachId && !!programId;

  // The coach's own record, the program, the member's request and the
  // program on their list: each for as long as the screen is looked at.
  // Coming back asks again, and shows what it had until the answers are there.
  useFocusEffect(useCallback(() => {
    if (!whole) return undefined;
    const put = (key: keyof Reads) => (value: unknown) => setGot(g => ({ of, read: { ...(g.of === of ? g.read : NOTHING_READ), [key]: value ?? null } }));
    const failed = () => setFailedOf(of);
    const offs = [
      onCoach(coachId, put('coach'), failed),
      onProgram(coachId, programId, put('program'), failed),
      onProgramRequest(coachId, programId, memberId, put('request'), failed),
    ];
    if (wantsEntry) offs.push(onListedProgram(memberId, enrollKey(coachId, programId), put('entry'), failed));
    return () => { for (const off of offs) off(); };
  }, [of, whole, memberId, coachId, programId, wantsEntry]));

  // The coach's member's record. One that cannot be read fails the screen: a program is not shown with its coach unnamed.
  useFocusEffect(useCallback(() => {
    if (!whole) return undefined;
    let on = true;
    loadMembersSurely([coachId]).then(
      (members) => { if (on) setGot(g => ({ of, read: { ...(g.of === of ? g.read : NOTHING_READ), member: members[coachId] ?? null } })); },
      () => { if (on) setFailedOf(of); },
    );
    return () => { on = false; };
  }, [of, whole, coachId]));

  // The poster: once for the program as it stands — and again when its
  // small picture is another, which a new poster brings with it. One that
  // cannot be read is none, and the small picture stands in its place.
  const raw = read.program as { hasPoster?: unknown; thumb?: unknown } | null | undefined;
  const hasPoster = wantsPoster && !!raw && typeof raw === 'object' && raw.hasPoster === true;
  const thumb = hasPoster && typeof raw.thumb === 'string' ? raw.thumb : '';
  useEffect(() => {
    if (!whole || !hasPoster) return undefined;
    let on = true;
    const put = (poster: unknown) => { if (on) setGot(g => ({ of, read: { ...(g.of === of ? g.read : NOTHING_READ), poster: poster ?? null } })); };
    loadPoster(coachId, programId).then(put, () => put(null));
    return () => { on = false; };
  }, [of, whole, coachId, programId, hasPoster, thumb]);

  // The coach's number: asked for once a request of the member's stands, and not before.
  const standing = wantsPhone && read.request !== undefined && read.request !== null;
  useEffect(() => {
    if (!whole || !standing) return undefined;
    let on = true;
    loadCoachPhone(coachId).then((phone) => { if (on) setGot(g => ({ of, read: { ...(g.of === of ? g.read : NOTHING_READ), phone } })); });
    return () => { on = false; };
  }, [of, whole, coachId, standing]);

  const again = useCallback(() => setRun(r => r + 1), []);

  return { read, failed: failedOf === of, again, run, ahead };
}
