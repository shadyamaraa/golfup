// The signed-in member for every screen. `state` is 'loading' until Firebase
// has said whether this phone carries a member's identity.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { loadMember, memberIdOf, onIdentityChanged, signOutMember, type Member } from './session';

type Session =
  | { state: 'loading'; member: null }
  | { state: 'signed-out'; member: null }
  | { state: 'signed-in'; member: Member };

type Ctx = Session & { signOut: () => Promise<void> };

const SessionContext = createContext<Ctx>({ state: 'loading', member: null, signOut: async () => {} });

export function SessionProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<Session>({ state: 'loading', member: null });

  useEffect(() => onIdentityChanged(async (user) => {
    try {
      const id = await memberIdOf(user);
      const member = id ? await loadMember(id) : null;
      // A member on hold is not let in, as in V1.
      if (member && member.status !== 'hold') setS({ state: 'signed-in', member });
      else setS({ state: 'signed-out', member: null });
    } catch (e) {
      console.warn('session:', (e as any)?.code || e);
      setS({ state: 'signed-out', member: null });
    }
  }), []);

  return (
    <SessionContext.Provider value={{ ...s, signOut: () => signOutMember() }}>
      {children}
    </SessionContext.Provider>
  );
}

export const useSession = () => useContext(SessionContext);
