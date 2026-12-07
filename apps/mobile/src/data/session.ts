// Who is signed in. The member signs in the way V1 does (docs/phone-login.md):
// an SMS to 144773 through verify.mn, or the password as the fallback. Either
// way the server sends a Firebase custom token whose `memberId` claim names
// the member; that identity is what the database rules read, and it is kept
// on the phone, so the member stays signed in.
import { signInWithCustomToken, signOut, onAuthStateChanged, type User } from 'firebase/auth';
import { get, ref } from 'firebase/database';
import { mergeMember } from '@ubgolf/core/member-record';
import { auth, db } from './firebase';
import { callFunction } from './functions';

export type Member = {
  id: string;
  username?: string;
  firstName?: string;
  lastName?: string;
  fullName?: string;
  name?: string;
  role?: string;
  status?: string;
  phone?: string;
  ghinNumber?: string;
  avatar?: string;
  [k: string]: unknown;
};

export type VerifySession = {
  sessionId: string;
  memberId: string;
  phone: string;
  expiresAt: number;
  ticket: string;
  shortcode?: string;
  text?: string;
  smsUri?: string;
  displayInstruction?: string;
};

/** The member a Firebase identity speaks for, or null (signed out). */
export async function memberIdOf(user: User | null): Promise<string | null> {
  if (!user || user.isAnonymous) return null;
  const claims = (await user.getIdTokenResult()).claims;
  return (claims.memberId as string) || null;
}

/** Both halves of a member's record, merged the way V1's store does. */
export async function loadMember(id: string): Promise<Member | null> {
  const [pub, priv] = await Promise.all([
    get(ref(db, `users/${id}`)),
    get(ref(db, `userPrivate/${id}`)).catch(() => null),
  ]);
  if (!pub.exists()) return null;
  return mergeMember(pub.val(), priv && priv.exists() ? priv.val() : null) as Member;
}

export function onIdentityChanged(cb: (user: User | null) => void) {
  return onAuthStateChanged(auth, cb);
}

async function takeToken(token?: string) {
  if (!token) throw Object.assign(new Error('no token'), { code: 'NO_TOKEN' });
  await signInWithCustomToken(auth, token);
}

export function startPhoneVerify(phone: string) {
  return callFunction<VerifySession>('phoneVerifyStart', { phone });
}

/** PENDING, EXPIRED, or VERIFIED, in which case this phone is now that member. */
export async function checkPhoneVerify(s: VerifySession): Promise<'PENDING' | 'EXPIRED' | 'VERIFIED'> {
  const { sessionId, memberId, phone, expiresAt, ticket } = s;
  const out = await callFunction<{ status: string; token?: string }>('phoneVerifyCheck', { sessionId, memberId, phone, expiresAt, ticket });
  if (out.status === 'VERIFIED') { await takeToken(out.token); return 'VERIFIED'; }
  return out.status === 'EXPIRED' ? 'EXPIRED' : 'PENDING';
}

export async function passwordSignIn(phone: string, password: string) {
  const out = await callFunction<{ memberId: string; token?: string }>('passwordLogin', { phone, password });
  await takeToken(out.token);
  return out.memberId;
}

export function signOutMember() {
  return signOut(auth);
}
