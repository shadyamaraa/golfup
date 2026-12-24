import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { leftText } from '@ubgolf/core/phone-auth';
import { deleteErrorKey, expiryMs, signUpErrorKey, smsLink, SESSION_TTL_MS } from '../src/sign-in/model.ts';

// The server's half of the sign-in, as deployed (functions/phone-verify.js).
const server = createRequire(import.meta.url)('../../../functions/phone-verify.js');

test('a code runs out when the server says: its date, read as a time', () => {
  const s = { expiresAt: '2026-12-07T02:10:00.000Z' };
  assert.equal(expiryMs(s), Date.UTC(2026, 11, 7, 2, 10, 0));
  // The countdown and «has it run out» are sums on that number.
  const now = Date.UTC(2026, 11, 7, 2, 7, 30);
  assert.equal(leftText(expiryMs(s) - now), '2:30');
  assert.equal(now > expiryMs(s), false);
  assert.equal(now + 3 * 60_000 > expiryMs(s), true);
});

test('a date that cannot be read gives the server\'s own five minutes, as in V1', () => {
  const now = 1_800_000_000_000;
  assert.equal(expiryMs({ expiresAt: '' }, now), now + SESSION_TTL_MS);
  assert.equal(expiryMs({ expiresAt: 'soon' }, now), now + SESSION_TTL_MS);
  assert.equal(expiryMs({ expiresAt: undefined as unknown as string }, now), now + SESSION_TTL_MS);
});

test('the SMS link is the server\'s, or V1\'s own form of it', () => {
  assert.equal(smsLink({ smsUri: 'sms:144773?body=123456' }), 'sms:144773?body=123456');
  assert.equal(smsLink({ text: '12 34' }), 'sms:144773?body=12%2034');
  assert.equal(smsLink({ shortcode: '144000', text: '654321' }), 'sms:144000?body=654321');
});

test('in step with the server: its answer is read, and goes back unchanged', async () => {
  const answer = (body: object) => async () => ({ ok: true, status: 200, json: async () => body });
  const deps = {
    apiKey: 'test-key',
    now: () => Date.UTC(2026, 11, 7, 2, 5, 0),
    code: () => '123456',
    loadUsers: async () => ({ m1: { phone: '99112233' } }),
    mintToken: async () => ({ token: 'token', uid: 'uid' }),
    fetch: answer({ sessionId: 's1', expiresAt: '2026-12-07T02:10:00.000Z' }),
  };
  const started = await server.startVerify(deps, { phone: '99112233' });
  assert.equal(started.status, 200);
  const session = started.body;
  // A date as text — not a number of milliseconds.
  assert.equal(typeof session.expiresAt, 'string');
  assert.equal(expiryMs(session), Date.UTC(2026, 11, 7, 2, 10, 0));
  assert.equal(smsLink(session), 'sms:144773?body=123456');

  // The check sends back what came, as it came: the ticket signs that text.
  const { sessionId, memberId, phone, expiresAt, ticket } = session;
  const asking = { ...deps, fetch: answer({ sessionStatus: 'PENDING' }) };
  const pending = await server.checkVerify(asking, { sessionId, memberId, phone, expiresAt, ticket });
  assert.equal(pending.body.status, 'PENDING');
  // A date rewritten on the way — as a number, say — is no longer that session.
  const rewritten = await server.checkVerify(asking, { sessionId, memberId, phone, expiresAt: expiryMs(session), ticket });
  assert.equal(rewritten.body.error.code, 'BAD_TICKET');

  // Arrived: the token comes with it, or null when the server could not mint one.
  const arrived = { ...deps, fetch: answer({ sessionStatus: 'VERIFIED' }) };
  assert.equal((await server.checkVerify(arrived, { sessionId, memberId, phone, expiresAt, ticket })).body.token, 'token');
  const noToken = { ...arrived, mintToken: async () => { throw new Error('iam'); } };
  const out = await server.checkVerify(noToken, { sessionId, memberId, phone, expiresAt, ticket });
  assert.equal(out.body.status, 'VERIFIED');
  assert.equal(out.body.token, null);
});

test('a refusal of the server is said in the member\'s words', () => {
  assert.equal(signUpErrorKey({ code: 'ALREADY_MEMBER' }), 'suErrMember');
  assert.equal(deleteErrorKey({ code: 'IN_GAME' }), 'delErrInGame');
  assert.equal(deleteErrorKey({ code: 'IN_LESSON' }), 'delErrInLesson');
  assert.equal(deleteErrorKey({ code: 'STAFF' }), 'delErrStaff');
  assert.equal(deleteErrorKey({ status: 404 }), 'delErrNotEnabled');
  assert.equal(deleteErrorKey({ code: 'X' }), 'delErrGeneric');
});
