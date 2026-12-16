// «Гишүүд, эрх»: users/ as the console's table shows it, apart from any
// screen. Read soundly, as the app reads a member (@ubgolf/core:
// member-list.js soundMembers decides who is listed — a record under a key
// that can stand in an address, with some name, not the system's own, five
// thousand at most — and member-session.js soundMember how each is read).
//
// A member's role and status are changed here as V1's admin page changes
// them (src/app.js: showAdminEditUserModal, the fields «Эрх» and «Статус»;
// src/store.js: adminUpdateUser). Each is one word on the member's record,
// which V1's pages, the app, the server and the database rules go on
// reading:
//   role    'user', 'marshal' or 'admin'
//   status  'active' or 'hold'
// What is the console's own:
//   - one of the two is changed at a time, and that one word is all that is
//     written (V1 saves its whole form with it);
//   - a change is stored only where the word is still what the page showed
//     when the change was asked for (`seen`; src/model/news.ts: ifSeen), so
//     a page that has been open a while does not write over what another
//     admin chose meanwhile;
//   - nobody changes their own role or status here: another admin does.
//     No slip of one's own shuts one out of the console, and whoever made
//     the last change is still an admin after it;
//   - nothing is written where the member reads as the choice already: a
//     word the pages do not know reads as 'user', or as 'active', and
//     stands as it is until another is chosen.
import { soundMembers } from '@ubgolf/core/member-list';
import { soundMember } from '@ubgolf/core/member-session';
import { memberName } from '@ubgolf/core/member-record';
import type { T } from '../i18n.ts';

/** A role as it is stored: V1's own words, in the order of V1's form. */
export const ROLES = ['user', 'marshal', 'admin'] as const;
/** A status as it is stored: V1's own words, in the order of V1's form. */
export const STATUSES = ['active', 'hold'] as const;
export type Role = (typeof ROLES)[number];
export type Status = (typeof STATUSES)[number];
/** What of a member is changed here. */
export type MemberField = 'role' | 'status';

export type RoleFilter = 'all' | Role;
export type StatusFilter = 'all' | Status;

export type MemberRow = {
  id: string;
  name: string;
  /** 'admin', 'marshal', or 'user' for any other word and for none. */
  role: Role;
  /** 'hold' for a member on hold; 'active' otherwise. */
  status: Status;
  /** The role and the status as the database had them, whatever they are; null for none. A change is stored only while its place still holds this. */
  stored: Record<MemberField, unknown>;
  ghin: string;
  /** «2026.05.14», or '' where the record does not say. */
  joined: string;
  /** What the search looks in: the names, the GHIN number and the key, in lower case. */
  haystack: string;
};

export type MembersTable = {
  rows: MemberRow[];
  /** How many there are of each, before the search and the filters. */
  counts: { all: number; admin: number; marshal: number; user: number; active: number; hold: number };
};

type Ask = { query?: string; role?: RoleFilter; status?: StatusFilter; t: T };

const pad = (n: number) => String(n).padStart(2, '0');
/** What a record holds under a name of its own; null for none, and for what is no record. */
const own = (record: unknown, key: string): unknown =>
  (record !== null && typeof record === 'object' && Object.hasOwn(record, key) ? (record as Record<string, unknown>)[key] ?? null : null);
/** A moment as the console writes a day, in Ulaanbaatar's time: «2026.05.14». */
export function dayOf(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '';
  const d = new Date(ms + 8 * 3600_000);
  return `${d.getUTCFullYear()}.${pad(d.getUTCMonth() + 1)}.${pad(d.getUTCDate())}`;
}

/** Every member there is to list, read soundly, in name order (Mongolian's). */
export function memberRows(raw: unknown): MemberRow[] {
  const listed = soundMembers(raw) as { id: string }[];
  const map = raw as Record<string, unknown>;
  return listed.map(({ id }) => {
    const m = soundMember(map[id], id) as {
      id: string; firstName: string; lastName: string; username: string; name: string; fullName: string;
      ghinNumber: string; role: string; status: string; createdAt: number | null;
    };
    const name = memberName({ ...m, id: '' }) || id;
    const role = m.role === 'admin' || m.role === 'marshal' ? m.role : 'user';
    return {
      id,
      name,
      role,
      status: m.status === 'hold' ? 'hold' : 'active',
      stored: { role: own(map[id], 'role'), status: own(map[id], 'status') },
      ghin: m.ghinNumber,
      joined: dayOf(m.createdAt),
      haystack: [m.firstName, m.lastName, m.username, m.name, m.fullName, m.ghinNumber, id].join(' ').toLowerCase(),
    } satisfies MemberRow;
  }).sort((a, b) => a.name.localeCompare(b.name, 'mn') || (a.id < b.id ? -1 : 1));
}

/** The table: the rows that match the search and the filters, and how many there are of each. */
export function membersTable(rows: MemberRow[], { query = '', role = 'all', status = 'all' }: Ask): MembersTable {
  const counts = { all: rows.length, admin: 0, marshal: 0, user: 0, active: 0, hold: 0 };
  for (const r of rows) { counts[r.role] += 1; counts[r.status] += 1; }
  // Every word of the search is somewhere in the member's names, GHIN number or key.
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = rows.filter(r => (role === 'all' || r.role === role)
    && (status === 'all' || r.status === status)
    && words.every(w => r.haystack.includes(w)));
  return { rows: shown, counts };
}

/** A role as the console names it. */
export function roleWord(role: Role, t: T): string {
  return t(role === 'admin' ? 'roleAdmin' : role === 'marshal' ? 'roleMarshal' : 'roleUser');
}

/** A status as the console names it. */
export function statusWord(status: Status, t: T): string {
  return t(status === 'hold' ? 'statusHold' : 'statusActive');
}

// ---- A change of a role or a status ----

/** One member's role or status to be: `next` in place of `seen`, the word as the database had it when the page read the member (null: none). */
export type MemberChange = { id: string; seen: unknown } & ({ field: 'role'; next: Role } | { field: 'status'; next: Status });
/** Why nothing is asked: no word of the field's own, the signed-in admin's own record, or what the member reads as already. */
export type MemberProblem = 'value' | 'self' | 'same';

const isRole = (v: unknown): v is Role => (ROLES as readonly unknown[]).includes(v);
const isStatus = (v: unknown): v is Status => (STATUSES as readonly unknown[]).includes(v);

/**
 * A change of `row`'s role or status to `to`, before anything is asked or
 * stored. `me` is the signed-in admin, who changes nobody's but others'.
 * The change carries the word the place held when the page read it: it is
 * stored only where that still stands (src/model/news.ts: ifSeen).
 */
export function memberChange(row: MemberRow, me: string, field: MemberField, to: unknown): { ok: true; change: MemberChange } | { ok: false; problem: MemberProblem } {
  const next = field === 'role' && isRole(to) ? { field, next: to } as const
    : field === 'status' && isStatus(to) ? { field, next: to } as const
      : null;
  if (!next) return { ok: false, problem: 'value' };
  if (row.id === me) return { ok: false, problem: 'self' };
  if (row[next.field] === next.next) return { ok: false, problem: 'same' };
  return { ok: true, change: { id: row.id, seen: row.stored[next.field], ...next } };
}

/**
 * Is this what stands where a member's record was deleted and a role or a
 * status written after: a record that holds a role or a status and nothing
 * else. A change is one word written into the member's record, and the
 * database makes the record again around a word written where none is
 * (src/data/members.ts takes such a word out again).
 */
export function leftover(record: unknown): boolean {
  if (record === null || typeof record !== 'object' || Array.isArray(record)) return false;
  const keys = Object.keys(record);
  return keys.length > 0 && keys.every(k => k === 'role' || k === 'status');
}
