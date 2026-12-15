// «Гишүүд, эрх»: users/ as the console's table shows it, apart from any
// screen. Read soundly, as the app reads a member (@ubgolf/core:
// member-list.js soundMembers decides who is listed — a record under a key
// that can stand in an address, with some name, not the system's own, five
// thousand at most — and member-session.js soundMember how each is read).
// Read only: roles and status are still changed on V1's admin page.
import { soundMembers } from '@ubgolf/core/member-list';
import { soundMember } from '@ubgolf/core/member-session';
import { memberName } from '@ubgolf/core/member-record';
import type { T } from '../i18n.ts';

export type RoleFilter = 'all' | 'admin' | 'marshal' | 'user';
export type StatusFilter = 'all' | 'active' | 'hold';

export type MemberRow = {
  id: string;
  name: string;
  /** 'admin', 'marshal', or 'user' for any other word and for none. */
  role: 'admin' | 'marshal' | 'user';
  /** 'hold' for a member on hold; 'active' otherwise. */
  status: 'active' | 'hold';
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
export function roleWord(role: MemberRow['role'], t: T): string {
  return t(role === 'admin' ? 'roleAdmin' : role === 'marshal' ? 'roleMarshal' : 'roleUser');
}
