// The signed-in member's notices, read once for every screen that shows
// them: the number on the Account tab, the home's invitations, and the
// notices screen itself (02). The tabs are drawn inside this.
//
// It also keeps the list tidy, the way V1's home page does on every visit:
// notices that have had their time are removed from the database
// (notices-model.ts, noticesToClear). That goes by the database's clock, and
// nothing is removed until the app has heard from it.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { onServerClock } from '../data/clock';
import { onGame } from '../data/games';
import { markNoticesRead, onNotices, removeNotices, type Notice } from '../data/notifications';
import { useSession } from '../data/use-session';
import { createGameWatch } from './game-watch';
import { invitedGameIds, noticeList, noticesToClear, unreadOfFold, NO_NOTICES, type NoticeList } from './notices-model';

type Notices = {
  /** False until the member's notices have been read for the first time. */
  loaded: boolean;
  list: NoticeList;
  /** Reads a row or a card: every notice about its game (or its tournament round) is marked read. */
  readFold: (fold: string) => void;
  /** «Бүгдийг уншсан»: marks every notice on the screen read. */
  readAll: () => void;
  /** Turns an invitation down: its notices are removed. Nobody is told, as in V1. */
  decline: (ids: string[]) => void;
};

const nothing = () => {};
const NoticesContext = createContext<Notices>({ loaded: false, list: NO_NOTICES, readFold: nothing, readAll: nothing, decline: nothing });

export const useNotices = () => useContext(NoticesContext);

export function NoticesProvider({ children }: { children: ReactNode }) {
  const { member } = useSession();
  const id = member?.id || '';
  // What was read is kept with whose it is, so one member's notices are never shown to the next.
  const [read, setRead] = useState<{ of: string; notices: Notice[] } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  // How far the database's clock is ahead of the phone's; null until the app has heard from it.
  const [ahead, setAhead] = useState<number | null>(null);

  useEffect(() => (id ? onNotices(id, (notices) => setRead({ of: id, notices })) : undefined), [id]);
  useEffect(() => onServerClock(setAhead), []);
  // A game starts, and a day turns, with no word from the database.
  useEffect(() => { const tick = setInterval(() => setNow(Date.now()), 60_000); return () => clearInterval(tick); }, []);

  const loaded = !!id && read?.of === id;
  const notices = useMemo(() => (loaded ? read!.notices : []), [loaded, read]);

  // The games the member is invited to are read one by one, each for as long
  // as an invitation to it stands (game-watch.ts): who is in it by now, and
  // whether it is still there, decide what becomes of the invitation.
  const [watch] = useState(() => createGameWatch(onGame));
  const games = useSyncExternalStore(watch.subscribe, watch.read, watch.read);
  const invited = useMemo(() => invitedGameIds(notices, now).join(','), [notices, now]);
  useEffect(() => { watch.want(invited ? invited.split(',') : []); }, [watch, invited]);
  useEffect(() => () => watch.want([]), [watch]);

  const list = useMemo(() => (loaded ? noticeList(notices, { games, memberId: id, now }) : NO_NOTICES), [loaded, notices, games, id, now]);

  // Tidying. A notice being removed is not asked for again while the first asking is on its way.
  const clearing = useRef(new Set<string>());
  useEffect(() => {
    if (!loaded || ahead === null) return;
    const ids = noticesToClear(notices, { games, memberId: id, now: now + ahead }).filter(n => !clearing.current.has(n));
    if (!ids.length) return;
    ids.forEach(n => clearing.current.add(n));
    const done = () => ids.forEach(n => clearing.current.delete(n));
    removeNotices(id, ids).then(done, done);
  }, [loaded, ahead, notices, games, id, now]);

  const readFold = useCallback((fold: string) => {
    const ids = unreadOfFold(notices, fold);
    if (id && ids.length) markNoticesRead(id, ids).catch(nothing);
  }, [id, notices]);
  const readAll = useCallback(() => {
    if (id && list.unreadIds.length) markNoticesRead(id, list.unreadIds).catch(nothing);
  }, [id, list]);
  const decline = useCallback((ids: string[]) => {
    if (id && ids.length) removeNotices(id, ids).catch(nothing);
  }, [id]);

  const value = useMemo(() => ({ loaded, list, readFold, readAll, decline }), [loaded, list, readFold, readAll, decline]);
  return <NoticesContext.Provider value={value}>{children}</NoticesContext.Provider>;
}
