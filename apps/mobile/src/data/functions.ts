// The HTTP functions V1 calls (functions/index.js): the ones for signing in,
// and the ones that act for the member who is signed in. Same addresses,
// same bodies: V2 adds nothing on the server.
import { FUNCTIONS_URL, auth } from './firebase';

export type FnError = Error & { status?: number; code?: string | null; retryAfter?: number | null };

export async function callFunction<T = any>(name: string, body: unknown): Promise<T> {
  const r = await fetch(`${FUNCTIONS_URL}/${name}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  let data: any = null;
  try { data = await r.json(); } catch { /* not JSON: a missing function answers with a page */ }
  if (!r.ok) {
    // A refusal as the server words it: its code and its message are words and its wait a number of seconds.
    // What stands there as anything else is not taken.
    const said = data?.error;
    const word = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);
    const wait = said?.retryAfter;
    throw Object.assign(new Error(word(said?.message) ?? String(r.status)), {
      status: r.status, code: word(said?.code), retryAfter: typeof wait === 'number' && Number.isFinite(wait) ? wait : null,
    }) as FnError;
  }
  return (data || {}) as T;
}

/**
 * A function that acts for the member signed in on this phone: it is sent
 * their Firebase ID token, which the server checks before it does anything
 * (V1's store.js: callAsMember). With no member's identity on the phone
 * nothing is sent, and the refusal is the one the server would give.
 */
export async function callAsMember<T = any>(name: string, body: Record<string, unknown> = {}): Promise<T> {
  const user = auth.currentUser;
  let idToken: string | null = null;
  if (user && !user.isAnonymous) {
    try { idToken = await user.getIdToken(); } catch { /* no token just now: refused below, as the server would */ }
  }
  if (!idToken) throw Object.assign(new Error('no member identity on this phone'), { status: 401, code: 'UNAUTHENTICATED' }) as FnError;
  return callFunction<T>(name, { ...body, idToken });
}
