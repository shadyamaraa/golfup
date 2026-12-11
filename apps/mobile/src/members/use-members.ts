// What the members' list (17) reads, and when:
//   · the public list, whole, and the circles it is cut by — no page is
//     drawn without the two. The data module keeps the list ten minutes
//     (the picker reads the same one), so coming back within that time
//     reads nothing;
//   · who the member follows and who follows them, live, for as long as
//     the list is looked at;
//   · every member's Handicap Index®, for a viewer who is shown GHIN® and
//     for nobody else (members-model.ts: seesIndexes).
// Nothing of the private half is read here: a member's bank details are
// read by the screen, for the one member whose panel is opened.
import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { loadCircles, type Circle } from '../data/circles';
import { loadGhinIndexes } from '../data/ghin';
import { loadDirectoryRaw, onFollowers, onFollows } from '../data/members';
import type { Member } from '../data/session';
import { within } from '../data/within';
import { useSlow } from '../ui/use-slow';
import { listEntries, listIndexes, seesIndexes } from './members-model';

// How long the list is waited for before the page says it could not be read.
const WAIT_MS = 30 * 1000;

/** users/ as the database handed it over, and the circles there are. */
type Read = { raw: unknown; circles: Circle[] };

/**
 * The list for this member.
 *
 * `entries` is null until the list is read; after that the last one read
 * stays while a newer one is on its way, and where a newer one cannot be
 * read: an old name is better than a page that is not there. `failed`:
 * there is nothing to show and the read was refused or gave up — `again`
 * starts over.
 *
 * `follows` and `followers` are as the database hands them over, null until
 * it has answered. `indexes` is undefined for a viewer who is not shown
 * them, while they are not read, and where they cannot be: the column then
 * stands empty, and `indexesFailed` says that it will stay so on this
 * visit. Indexes read on an earlier visit stay where a later read fails.
 */
export function useMembers(member: Member | null) {
  const memberId = member?.id || '';
  // Each start-over is a run: a failure belongs to the run it happened in.
  const [run, setRun] = useState(0);
  const [failedRun, setFailedRun] = useState(-1);
  const [read, setRead] = useState<Read | null>(null);
  const [follows, setFollows] = useState<unknown>(null);
  const [followers, setFollowers] = useState<unknown>(null);
  const [ghin, setGhin] = useState<{ of: string; raw: unknown } | null>(null);
  const [ghinFailedFor, setGhinFailedFor] = useState('');

  useFocusEffect(useCallback(() => {
    if (!memberId) return undefined;
    let on = true;
    within(WAIT_MS, Promise.all([loadDirectoryRaw(), loadCircles()])).then(
      // The same list again (the ten minutes are not over) changes nothing on the screen.
      ([raw, circles]) => { if (on) setRead(was => (was && was.raw === raw && was.circles === circles ? was : { raw, circles })); },
      () => { if (on) setFailedRun(run); },
    );
    return () => { on = false; };
  }, [memberId, run]));

  useFocusEffect(useCallback(() => {
    if (!memberId) return undefined;
    const offs = [onFollows(memberId, setFollows), onFollowers(memberId, setFollowers)];
    return () => { for (const off of offs) off(); };
  }, [memberId]));

  const sees = seesIndexes(member);
  useFocusEffect(useCallback(() => {
    if (!memberId || !sees) return undefined;
    let on = true;
    within(WAIT_MS, loadGhinIndexes(memberId)).then(
      (raw) => {
        if (!on) return;
        setGhin(was => (was && was.of === memberId && was.raw === raw ? was : { of: memberId, raw }));
        setGhinFailedFor('');
      },
      // Not read: the column stands empty and the page says why; the next visit asks again.
      () => { if (on) setGhinFailedFor(memberId); },
    );
    return () => { on = false; };
  }, [memberId, sees]));

  const entries = useMemo(() => (read ? listEntries(read.raw) : null), [read]);
  const indexes = useMemo(
    () => (entries && sees && ghin && ghin.of === memberId ? listIndexes(entries, ghin.raw) : undefined),
    [entries, sees, ghin, memberId],
  );

  const indexesFailed = sees && !indexes && !!memberId && ghinFailedFor === memberId;

  const failed = failedRun === run && !read;
  const slow = useSlow(!failed && !read, run);
  const again = useCallback(() => setRun(r => r + 1), []);

  return { raw: read ? read.raw : null, entries, circles: read ? read.circles : null, follows, followers, indexes, indexesFailed, failed, slow, again };
}
