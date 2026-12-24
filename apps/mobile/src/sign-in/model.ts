// Signing in by SMS — the parts that need no phone to check: what the server
// answers when a verification is opened, when its code runs out, and the link
// that opens the SMS app. V1 does all three the same way (src/app.js,
// showSmsSend), so one member's code behaves the same in both apps.

/** What phoneVerifyStart answers (functions/phone-verify.js). */
export type VerifySession = {
  sessionId: string;
  memberId: string;
  phone: string;
  /**
   * When the code runs out, as the server wrote it: an ISO date. It is one of
   * the things the ticket signs, so it goes back in the check exactly as it
   * came — read it with expiryMs, never rewrite it.
   */
  expiresAt: string;
  ticket: string;
  shortcode?: string;
  text?: string;
  smsUri?: string;
  displayInstruction?: string;
  /** A sign-up's name (functions/sign-up.js): the ticket signs it, so it goes back as it came. */
  firstName?: string;
  lastName?: string;
};

/** The server's own length of a verification, for a date that cannot be read. */
export const SESSION_TTL_MS = 5 * 60 * 1000;

/** When a code stops being worth sending, in ms since 1970. */
export function expiryMs(session: Pick<VerifySession, 'expiresAt'>, now = Date.now()): number {
  return Date.parse(String(session.expiresAt ?? '')) || now + SESSION_TTL_MS;
}

/** The link that opens the SMS app with the short code and the text filled in. */
export function smsLink(session: Pick<VerifySession, 'smsUri' | 'shortcode' | 'text'>): string {
  return session.smsUri || `sms:${session.shortcode || '144773'}?body=${encodeURIComponent(session.text || '')}`;
}

/** The words for a sign-up the server refused (functions/sign-up.js). */
export function signUpErrorKey(err: any): string {
  switch (String(err?.code ?? '')) {
    case 'ALREADY_MEMBER': return 'suErrMember';
    case 'BAD_NAME': return 'suErrName';
    case 'UNSUPPORTED_PHONE': return 'suErrForeign';
    case 'NOT_CONFIGURED': return 'suErrNotEnabled';
    default:
  }
  // A function not deployed yet answers 404 with a page.
  if (err?.status === 404) return 'suErrNotEnabled';
  if (err instanceof TypeError || err?.name === 'TypeError') return 'svErrNetwork';
  return 'suErrGeneric';
}

/** The words for a refused account delete (functions/sign-up.js deleteAccount). */
export function deleteErrorKey(err: any): string {
  switch (String(err?.code ?? '')) {
    case 'IN_GAME': return 'delErrInGame';
    case 'IN_LESSON': return 'delErrInLesson';
    case 'STAFF': return 'delErrStaff';
    case 'BAD_TOKEN': case 'UNAUTHENTICATED': return 'delErrSignIn';
    default:
  }
  if (err?.status === 404) return 'delErrNotEnabled';
  if (err instanceof TypeError || err?.name === 'TypeError') return 'svErrNetwork';
  return 'delErrGeneric';
}
