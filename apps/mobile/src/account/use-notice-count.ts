// How many notices stand for the signed-in member, kept current: the count
// on the Account tab of the bottom bar and on that screen's «Мэдэгдэл» row.
// It is V1's own count (its header bell), by the shared rule.
import { useEffect, useState } from 'react';
import { onNotices, type Notice } from '../data/notifications';
import { useSession } from '../data/use-session';
import { noticeCount } from './account-model';

export function useNoticeCount(): number {
  const { member } = useSession();
  const id = member?.id || '';
  // What was read is kept with whose it is, so one member's count is never shown to the next.
  const [read, setRead] = useState<{ of: string; notices: Notice[] }>({ of: '', notices: [] });
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => (id ? onNotices(id, (notices) => setRead({ of: id, notices })) : undefined), [id]);
  // A notice stops counting when its game has started: that happens with no word from the database.
  useEffect(() => { const tick = setInterval(() => setNow(Date.now()), 60_000); return () => clearInterval(tick); }, []);

  return read.of === id ? noticeCount(read.notices, now) : 0;
}
