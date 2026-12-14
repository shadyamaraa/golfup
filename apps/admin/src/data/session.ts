// Who is signed in to the console. A member signs in as they do in V1 and in
// the app (docs/phone-login.md), with their phone and password: the server
// (V1's passwordLogin function, unchanged) sends a Firebase custom token
// whose `memberId` claim names the member, and that identity is what the
// database rules read. The browser keeps it, so the member stays signed in.
//
// The member's record is read soundly (@ubgolf/core: member-session.js), and
// read again as it changes: a role taken away closes the console at once.
// Nothing here decides what the member may do; the database rules do that,
// and the menu (src/model/menu.ts) only shows what their role is for.
import { onAuthStateChanged, signInWithCustomToken, signOut } from 'firebase/auth';
import { onValue, ref } from 'firebase/database';
import { isAddress } from '@ubgolf/core/member-coaching';
import { soundMember } from '@ubgolf/core/member-session';
import { auth, db, FUNCTIONS_URL } from './firebase';

export type Member = { id: string; name: string; role: string; status: string };
export type Session =
  | { state: 'loading' }
  | { state: 'signed-out' }
  | { state: 'signed-in'; member: Member };

export type FnError = Error & { status?: number; code?: string | null };

async function callFunction<T>(name: string, body: unknown): Promise<T> {
  const r = await fetch(`${FUNCTIONS_URL}/${name}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  let data: any = null;
  try { data = await r.json(); } catch { /* not JSON */ }
  if (!r.ok) {
    const said = data?.error;
    const word = (v: unknown) => (typeof v === 'string' && v !== '' ? v : null);
    throw Object.assign(new Error(word(said?.message) ?? String(r.status)), { status: r.status, code: word(said?.code) }) as FnError;
  }
  return (data || {}) as T;
}

/** Sign in with the phone and the password; rejects with the server's refusal (phone-auth.js: passwordErrorKey words it). */
export async function passwordSignIn(phone: string, password: string): Promise<void> {
  const out = await callFunction<{ token?: string | null }>('passwordLogin', { phone: phone.trim(), password });
  if (!out.token) throw Object.assign(new Error('no token'), { code: 'NO_TOKEN' }) as FnError;
  await signInWithCustomToken(auth, out.token);
}

export const signOutMember = () => signOut(auth);

/**
 * Tells of the session at once and at every change: the identity the browser
 * carries, and that member's record as it changes. A member on hold, or with
 * no record, is signed out. Hands back the way to stop.
 */
export function watchSession(cb: (s: Session) => void): () => void {
  let stopRecord: (() => void) | null = null;
  const stopIdentity = onAuthStateChanged(auth, async (user) => {
    stopRecord?.();
    stopRecord = null;
    if (!user || user.isAnonymous) { cb({ state: 'signed-out' }); return; }
    cb({ state: 'loading' });
    let id: string | null = null;
    try { id = ((await user.getIdTokenResult()).claims.memberId as string) || null; } catch { id = null; }
    if (!id || !isAddress(id)) { cb({ state: 'signed-out' }); return; }
    stopRecord = onValue(ref(db, `users/${id}`), (snap) => {
      if (!snap.exists()) { signOutMember().catch(() => {}); return; }
      const m = soundMember(snap.val(), id) as { firstName: string; lastName: string; fullName: string; name: string; username: string; role: string; status: string };
      if (m.status === 'hold') { signOutMember().catch(() => {}); return; }
      const name = [m.firstName, m.lastName].filter(Boolean).join(' ') || m.fullName || m.name || m.username || id;
      cb({ state: 'signed-in', member: { id: id as string, name, role: m.role, status: m.status } });
    }, () => cb({ state: 'signed-out' }));
  });
  return () => { stopRecord?.(); stopIdentity(); };
}
