// The HTTP functions V1 calls for signing in (functions/index.js). Same
// addresses, same bodies: V2 adds nothing on the server.
import { FUNCTIONS_URL } from './firebase';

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
    throw Object.assign(new Error(data?.error?.message || String(r.status)), {
      status: r.status, code: data?.error?.code || null, retryAfter: data?.error?.retryAfter ?? null,
    }) as FnError;
  }
  return (data || {}) as T;
}
