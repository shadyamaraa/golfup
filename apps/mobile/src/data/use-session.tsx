// The signed-in member for every screen. `state` is 'loading' until Firebase
// has said whether this phone carries a member's identity. The work itself —
// reading the member, keeping up with the identity, reading again — is in
// session-watch.ts, apart from React.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { User } from 'firebase/auth';
import { loadMember, memberIdOf, onIdentityChanged, signOutMember } from './session';
import { watchSession, type Refreshed, type Session } from './session-watch';

type Ctx = Session & {
  signOut: () => Promise<void>;
  /** Read the member again — after a save of their own details — for every screen. Never rejects. */
  refresh: () => Promise<Refreshed>;
};

const SessionContext = createContext<Ctx>({ state: 'loading', member: null, signOut: async () => {}, refresh: async () => 'unread' });

export function SessionProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<Session>({ state: 'loading', member: null });
  const watch = useRef<ReturnType<typeof watchSession<User>> | null>(null);

  useEffect(() => {
    const watching = watchSession<User>({
      onIdentity: onIdentityChanged,
      memberIdOf,
      loadMember,
      signOut: signOutMember,
      later: (work, ms) => setTimeout(work, ms),
      cancel: (timer) => clearTimeout(timer as ReturnType<typeof setTimeout> | undefined),
      warn: (e) => console.warn('session:', (e as { code?: unknown } | null)?.code || e),
    }, setS);
    watch.current = watching;
    return () => {
      watch.current = null;
      watching.stop();
    };
  }, []);

  const signOut = useCallback(() => signOutMember(), []);
  const refresh = useCallback((): Promise<Refreshed> => watch.current?.refresh() ?? Promise.resolve('unread'), []);
  const value = useMemo<Ctx>(() => ({ ...s, signOut, refresh }), [s, signOut, refresh]);

  return (
    <SessionContext.Provider value={value}>
      {children}
    </SessionContext.Provider>
  );
}

export const useSession = () => useContext(SessionContext);
