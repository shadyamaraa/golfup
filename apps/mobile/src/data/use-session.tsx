// The signed-in member for every screen. `state` is 'loading' until Firebase
// has said whether this phone carries a member's identity.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User } from 'firebase/auth';
import { loadMember, memberIdOf, onIdentityChanged, signOutMember, type Member } from './session';

type Session =
  | { state: 'loading'; member: null }
  | { state: 'signed-out'; member: null }
  | { state: 'signed-in'; member: Member };

type Ctx = Session & { signOut: () => Promise<void> };

const SessionContext = createContext<Ctx>({ state: 'loading', member: null, signOut: async () => {} });

export function SessionProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<Session>({ state: 'loading', member: null });

  useEffect(() => {
    let alive = true;
    let current: User | null = null;
    let again: ReturnType<typeof setTimeout> | undefined;

    const read = async (user: User | null) => {
      try {
        const id = await memberIdOf(user);
        const member = id ? await loadMember(id) : null;
        if (!alive || current !== user) return;   // another identity took over while this was read
        // A member on hold is not let in, as in V1.
        if (member && member.status !== 'hold') { setS({ state: 'signed-in', member }); return; }
        setS({ state: 'signed-out', member: null });
        // An identity whose member is gone or on hold does not stay on the phone.
        if (user) await signOutMember().catch(() => {});
      } catch (e) {
        if (!alive || current !== user) return;
        console.warn('session:', (e as any)?.code || e);
        setS({ state: 'signed-out', member: null });
        // The record could not be read just now (no network, most likely): the
        // identity is kept, and read again until it can be — with no new sign-in.
        if (user) again = setTimeout(() => read(user), 5000);
      }
    };

    const off = onIdentityChanged((user) => {
      current = user;
      clearTimeout(again);
      read(user);
    });
    return () => { alive = false; clearTimeout(again); off(); };
  }, []);

  return (
    <SessionContext.Provider value={{ ...s, signOut: () => signOutMember() }}>
      {children}
    </SessionContext.Provider>
  );
}

export const useSession = () => useContext(SessionContext);
