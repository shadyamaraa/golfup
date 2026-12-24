// Who is signed in. The member signs in the way V1 does (docs/phone-login.md):
// an SMS to 144773 through verify.mn, or the password as the fallback. Either
// way the server sends a Firebase custom token whose `memberId` claim names
// the member; that identity is what the database rules read, and it is kept
// on the phone, so the member stays signed in.
import { signInWithCustomToken, signOut, onAuthStateChanged, type User } from 'firebase/auth';
import { get, ref } from 'firebase/database';
import { isAddress } from '@ubgolf/core/member-coaching';
import { sessionMember } from '@ubgolf/core/member-session';
import { auth, db } from './firebase';
import { callAsMember, callFunction } from './functions';
import { privateHalf, type Member } from './session-watch';
import type { VerifySession } from '../sign-in/model';

export type { Member, VerifySession };

/** The member a Firebase identity speaks for, or null (signed out). */
export async function memberIdOf(user: User | null): Promise<string | null> {
  if (!user || user.isAnonymous) return null;
  const claims = (await user.getIdTokenResult()).claims;
  return (claims.memberId as string) || null;
}

const pause = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

/**
 * The member kept under `id`, both halves of their record put together the
 * way V1's store does and read as far as the app reads them
 * (member-session.js: the same kind of thing whatever the record holds, and
 * the member's id the key they are kept at). null where there is no record.
 * Rejects where the public half cannot be read; the private half not read
 * leaves the member without a phone number and a club's code.
 */
export async function loadMember(id: string): Promise<Member | null> {
  // Nothing but a key goes into the address of a read.
  if (!isAddress(id)) return null;
  const [pub, priv] = await Promise.all([
    get(ref(db, `users/${id}`)),
    privateHalf(async () => {
      const snap = await get(ref(db, `userPrivate/${id}`));
      return snap.exists() ? snap.val() : null;
    }, pause),
  ]);
  return sessionMember(pub.exists() ? pub.val() : null, priv, id) as Member | null;
}

export function onIdentityChanged(cb: (user: User | null) => void) {
  return onAuthStateChanged(auth, cb);
}

/**
 * Make this phone the member the server's token names. No token — the server
 * could not mint one — is a refusal that will not change by asking again:
 * every part of the app reads the database as that identity.
 */
export async function takeIdentity(token?: string | null) {
  if (!token) throw Object.assign(new Error('no token'), { code: 'NO_TOKEN' });
  await signInWithCustomToken(auth, token);
}

export function startPhoneVerify(phone: string) {
  return callFunction<VerifySession>('phoneVerifyStart', { phone });
}

export type VerifyAnswer = { status: 'PENDING' | 'EXPIRED' } | { status: 'VERIFIED'; token: string | null };

/**
 * Ask whether the SMS has arrived. VERIFIED comes with the token to take up
 * (takeIdentity); the two are apart so the screen can stop offering the SMS
 * the moment the server says it has arrived, whatever happens next.
 */
export async function checkPhoneVerify(s: VerifySession): Promise<VerifyAnswer> {
  // expiresAt goes back as the server wrote it: the ticket signs that text.
  const { sessionId, memberId, phone, expiresAt, ticket } = s;
  const out = await callFunction<{ status: string; token?: string | null }>('phoneVerifyCheck', { sessionId, memberId, phone, expiresAt, ticket });
  if (out.status === 'VERIFIED') return { status: 'VERIFIED', token: out.token || null };
  return { status: out.status === 'EXPIRED' ? 'EXPIRED' : 'PENDING' };
}

/**
 * Open a sign-up (functions/sign-up.js): a new person's name and Mongolian
 * number. The SMS step that follows is sign-in's own; the server writes the
 * member once the SMS has arrived.
 */
export function startSignUp(phone: string, firstName: string, lastName: string) {
  return callFunction<VerifySession>('signUpStart', { phone, firstName, lastName });
}

/** Ask whether a sign-up's SMS has arrived: VERIFIED comes with the new member's token. */
export async function checkSignUp(s: VerifySession): Promise<VerifyAnswer> {
  const { sessionId, memberId, phone, expiresAt, ticket, firstName, lastName } = s;
  const out = await callFunction<{ status: string; token?: string | null }>('signUpCheck', { sessionId, memberId, phone, expiresAt, ticket, firstName, lastName });
  if (out.status === 'VERIFIED') return { status: 'VERIFIED', token: out.token || null };
  return { status: out.status === 'EXPIRED' ? 'EXPIRED' : 'PENDING' };
}

/**
 * Delete the signed-in member's own account (functions/sign-up.js). The
 * server refuses while they are in a game still to come, and for staff.
 */
export async function deleteOwnAccount() {
  await callAsMember('deleteAccount');
  await signOut(auth).catch(() => {});
}

export async function passwordSignIn(phone: string, password: string) {
  const out = await callFunction<{ memberId: string; token?: string | null }>('passwordLogin', { phone, password });
  await takeIdentity(out.token);
  return out.memberId;
}

export function signOutMember() {
  return signOut(auth);
}
