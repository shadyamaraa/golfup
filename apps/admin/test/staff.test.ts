import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memberRows } from '../src/model/members.ts';
import {
  CLUBS, MOST_CHOICES, caddieClubs, hasStaff, memberChoices, noStaff, soundStaff, staffDraft, staffRows,
} from '../src/model/staff.ts';

const DEC_15 = Date.UTC(2026, 11, 14, 17, 30); // 01:30 on 15 December in Ulaanbaatar
const USERS = {
  admin1: { firstName: 'Амараа', role: 'admin', status: 'active' },
  u_bat: { firstName: 'Батболд', lastName: 'Д', role: 'user', status: 'active', ghinNumber: '7654321', createdAt: DEC_15 },
  u_dul: { firstName: 'Дулмаа', role: 'user', status: 'active' },
  u_held: { firstName: 'Болд', role: 'user', status: 'hold' },
  u_bat2: { firstName: 'Батболд', lastName: 'Э', role: 'marshal' },
};
const MEMBERS = memberRows(USERS);

test('the clubs the console knows are the course list\'s', () => {
  assert.ok(CLUBS.length >= 3);
  assert.deepEqual(CLUBS.slice(0, 3).map(c => c.key), ['sky', 'chinggis', 'horizon']);
  for (const c of CLUBS) assert.match(c.key, /^[a-z0-9_-]{1,32}$/, 'a key the rules let stand for a club');
});

test('a member\'s own entry: the clubs they are caddie master at, known clubs only, in the course list\'s order', () => {
  assert.deepEqual(soundStaff({ horizon: { caddieMaster: { by: 'admin1', at: 1 } }, sky: { caddieMaster: { by: 'admin1', at: 2 } } }), { caddieMaster: ['sky', 'horizon'] });
  // Anything stored under a role is the role, as the rules see it (they ask only whether it exists).
  assert.deepEqual(soundStaff({ sky: { caddieMaster: true } }), { caddieMaster: ['sky'] });
  assert.deepEqual(soundStaff({ sky: { caddieMaster: null } }), noStaff());
  assert.deepEqual(soundStaff({ mars: { caddieMaster: { by: 'a', at: 1 } }, sky: { clubhouse: { by: 'a', at: 1 } } }), noStaff(), 'an unknown club, an unknown role');
  assert.deepEqual(soundStaff({ sky: 'caddieMaster' }), noStaff());
  for (const [i, raw] of [null, undefined, 'sky', 1, [], [{ caddieMaster: true }], { toString: 1 }].entries()) assert.deepEqual(soundStaff(raw), noStaff(), `case ${i}`);
  // A key from the prototype is no club.
  const odd = Object.create({ sky: { caddieMaster: { by: 'a', at: 1 } } });
  assert.deepEqual(soundStaff(odd), noStaff());
  assert.equal(hasStaff(noStaff()), false);
  assert.equal(hasStaff({ caddieMaster: ['sky'] }), true);
  assert.equal(hasStaff(null), false);
});

test('the caddie pages\' clubs: every club to an admin, a caddie master\'s own to anyone else', () => {
  assert.deepEqual(caddieClubs('admin', noStaff()).map(c => c.key), CLUBS.map(c => c.key));
  assert.deepEqual(caddieClubs('user', { caddieMaster: ['horizon', 'sky'] }).map(c => c.key), ['sky', 'horizon'], 'in the course list\'s order');
  assert.deepEqual(caddieClubs('marshal', { caddieMaster: ['chinggis'] }).map(c => c.key), ['chinggis']);
  assert.deepEqual(caddieClubs('user', noStaff()), []);
  assert.deepEqual(caddieClubs('user', { caddieMaster: ['mars'] }), [], 'a club the console does not know');
  assert.deepEqual(caddieClubs('user', null), []);
});

test('«Клубын ажилтан»: every role there is, by club and then by name, with who named them and when', () => {
  const raw = {
    u_dul: { sky: { caddieMaster: { by: 'admin1', at: DEC_15 } } },
    u_bat: { horizon: { caddieMaster: { by: 'admin1', at: DEC_15 } }, sky: { caddieMaster: { by: 'gone_admin', at: 'x' } } },
    u_held: { chinggis: { caddieMaster: { by: 'admin1', at: DEC_15 } } },
    u_gone: { sky: { caddieMaster: { by: 'admin1', at: DEC_15 } } },
    u_old: { oldclub: { caddieMaster: { by: 'admin1', at: DEC_15 } } },
    'bad key': { sky: { caddieMaster: { by: 'admin1', at: 1 } } },
    u_junk: { sky: { clubhouse: { by: 'admin1', at: 1 }, caddieMaster: null }, 'Sky Resort': { caddieMaster: { by: 'admin1', at: 1 } } },
  };
  const rows = staffRows(raw, MEMBERS);
  assert.deepEqual(rows.map(r => [r.member, r.name, r.club, r.clubName, r.role, r.since, r.by, r.missing, r.held]), [
    ['u_bat', 'Батболд Д', 'sky', 'Sky Resort Golf Club', 'caddieMaster', '', 'gone_admin', false, false],
    ['u_dul', 'Дулмаа', 'sky', 'Sky Resort Golf Club', 'caddieMaster', '2026.12.15', 'Амараа', false, false],
    ['u_gone', 'u_gone', 'sky', 'Sky Resort Golf Club', 'caddieMaster', '2026.12.15', 'Амараа', true, false],
    ['u_held', 'Болд', 'chinggis', CLUBS[1].name, 'caddieMaster', '2026.12.15', 'Амараа', false, true],
    ['u_bat', 'Батболд Д', 'horizon', CLUBS[2].name, 'caddieMaster', '2026.12.15', 'Амараа', false, false],
    // A club the console no longer knows is still listed, by its key, so it can be taken away.
    ['u_old', 'u_old', 'oldclub', 'oldclub', 'caddieMaster', '2026.12.15', 'Амараа', true, false],
  ]);
  assert.equal(rows.find(r => r.club === 'oldclub')?.known, false);
  for (const raw2 of [null, undefined, 'x', 1, [], { toString: 1 }]) assert.deepEqual(staffRows(raw2, MEMBERS), []);
});

test('finding a member to name: active members whose names, GHIN number or key hold every word', () => {
  assert.deepEqual(memberChoices(MEMBERS, 'батболд').map(m => m.id), ['u_bat', 'u_bat2']);
  assert.deepEqual(memberChoices(MEMBERS, 'батболд э').map(m => m.id), ['u_bat2']);
  assert.deepEqual(memberChoices(MEMBERS, '7654321').map(m => m.id), ['u_bat']);
  assert.deepEqual(memberChoices(MEMBERS, 'болд').map(m => m.id), ['u_bat', 'u_bat2'], 'one on hold is not offered');
  assert.deepEqual(memberChoices(MEMBERS, '   '), [], 'nothing searched, nothing offered');
  const many = memberRows(Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`m${i}`, { firstName: `Гишүүн ${i}` }])));
  assert.equal(memberChoices(many, 'гишүүн').length, MOST_CHOICES);
});

test('an admin\'s choice is written only for a member there is, not on hold, a known club and role, not held already', () => {
  const rows = staffRows({ u_dul: { sky: { caddieMaster: { by: 'admin1', at: 1 } } } }, MEMBERS);
  assert.deepEqual(staffDraft({ member: 'u_bat', club: 'sky', role: 'caddieMaster' }, rows, MEMBERS), { ok: true, value: { member: 'u_bat', club: 'sky', role: 'caddieMaster' } });
  assert.deepEqual(staffDraft({ member: '', club: 'sky', role: 'caddieMaster' }, rows, MEMBERS), { ok: false, problem: 'member' });
  assert.deepEqual(staffDraft({ member: 'u_nobody', club: 'sky', role: 'caddieMaster' }, rows, MEMBERS), { ok: false, problem: 'member' });
  assert.deepEqual(staffDraft({ member: 'toString', club: 'sky', role: 'caddieMaster' }, rows, MEMBERS), { ok: false, problem: 'member' });
  assert.deepEqual(staffDraft({ member: 'u_held', club: 'sky', role: 'caddieMaster' }, rows, MEMBERS), { ok: false, problem: 'held' });
  assert.deepEqual(staffDraft({ member: 'u_bat', club: 'mars', role: 'caddieMaster' }, rows, MEMBERS), { ok: false, problem: 'club' });
  assert.deepEqual(staffDraft({ member: 'u_bat', club: 'sky', role: 'clubhouse' }, rows, MEMBERS), { ok: false, problem: 'role' });
  assert.deepEqual(staffDraft({ member: 'u_dul', club: 'sky', role: 'caddieMaster' }, rows, MEMBERS), { ok: false, problem: 'taken' });
  assert.equal(staffDraft({ member: 'u_dul', club: 'chinggis', role: 'caddieMaster' }, rows, MEMBERS).ok, true, 'the same member at another club');
});
