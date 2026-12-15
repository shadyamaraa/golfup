// A club's own staff (owner's card, 2026-12-15: «Club ajiltnii erh»). A
// member is named to a role at a club by an admin, in clubStaff/:
//
//   clubStaff/{memberId}/{club}/{role} = { by, at }
//
// `club` is a course's key in the course list (@ubgolf/core: courses.js),
// `by` the admin who named them, `at` when. The only role so far is the
// caddie master, who reads and writes that club's caddies/ and no other
// club's. The database rules decide that (database.rules.json: clubStaff,
// caddies); this file only reads what is there for the menu and the
// «Клубын ажилтан» page, and checks an admin's choice before it is written.
import { courseList } from '@ubgolf/core/courses';
import { dayOf, type MemberRow } from './members.ts';

export type StaffRole = 'caddieMaster';
export const STAFF_ROLES: readonly StaffRole[] = ['caddieMaster'];

export type Club = { key: string; name: string };
/** Every club the console knows: the course list's, in its order. */
export const CLUBS: Club[] = (courseList() as Club[]).map(({ key, name }) => ({ key, name }));

/** The clubs a member is staff at, by role; known clubs only, in the course list's order. */
export type Staff = Record<StaffRole, string[]>;
export const noStaff = (): Staff => ({ caddieMaster: [] });

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const own = (o: Record<string, unknown>, k: string) => Object.prototype.hasOwnProperty.call(o, k);
/** A key the rules let stand for a member (as @ubgolf/core's isAddress). */
export const isMemberKey = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(v) && !(v in Object.prototype);
/** A key the rules let stand for a club. */
export const isClubKey = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9_-]{1,32}$/.test(v) && !(v in Object.prototype);
export const isStaffRole = (v: unknown): v is StaffRole => typeof v === 'string' && (STAFF_ROLES as readonly string[]).includes(v);

/**
 * A member's own clubStaff/{memberId}, as the session reads it. A role is
 * held where anything is stored under it, as the rules see it (they ask
 * only whether it exists); a club the console does not know is left out.
 */
export function soundStaff(raw: unknown, clubs: readonly Club[] = CLUBS): Staff {
  const out = noStaff();
  if (!isRecord(raw)) return out;
  for (const { key } of clubs) {
    const roles = own(raw, key) ? raw[key] : undefined;
    if (!isRecord(roles)) continue;
    for (const role of STAFF_ROLES) {
      if (own(roles, role) && roles[role] !== null && roles[role] !== undefined) out[role].push(key);
    }
  }
  return out;
}

/** Whether a member holds any club's role. */
export const hasStaff = (staff: Staff | null | undefined): boolean =>
  !!staff && STAFF_ROLES.some(r => Array.isArray(staff[r]) && staff[r].length > 0);

/** The clubs the caddie pages offer: every club to an admin; to anyone else, the clubs they are caddie master at. */
export function caddieClubs(role: string, staff: Staff | null | undefined, clubs: readonly Club[] = CLUBS): Club[] {
  if (role === 'admin') return [...clubs];
  const mine = staff?.caddieMaster ?? [];
  return clubs.filter(c => mine.includes(c.key));
}

// ---- «Клубын ажилтан»: the whole of clubStaff/, for an admin ----

export type StaffRow = {
  member: string;
  /** The member's name; the key where no record is left. */
  name: string;
  /** No member record under the key (the member was removed). */
  missing: boolean;
  /** The member is on hold: the rules shut them out until the hold is lifted. */
  held: boolean;
  club: string;
  /** The club's name; the key for a club the console does not know. */
  clubName: string;
  known: boolean;
  role: StaffRole;
  /** «2026.12.15», or '' where the record does not say. */
  since: string;
  /** The admin who named them: a name, the key, or ''. */
  by: string;
};

/** Rows of the page at most: clubStaff/ is an admin's short list; anything past this is not shown. */
export const MOST_ROWS = 2000;

/** Every role clubStaff/ holds, by club (the course list's order, unknown clubs after) and then by name. */
export function staffRows(raw: unknown, members: readonly MemberRow[], clubs: readonly Club[] = CLUBS): StaffRow[] {
  if (!isRecord(raw)) return [];
  const byId = new Map(members.map(m => [m.id, m]));
  const order = new Map(clubs.map((c, i) => [c.key, i]));
  const rows: StaffRow[] = [];
  for (const member of Object.keys(raw)) {
    if (!isMemberKey(member) || !isRecord(raw[member])) continue;
    const held = raw[member] as Record<string, unknown>;
    for (const club of Object.keys(held)) {
      if (!isClubKey(club) || !isRecord(held[club])) continue;
      const roles = held[club] as Record<string, unknown>;
      for (const role of STAFF_ROLES) {
        if (!own(roles, role) || roles[role] === null || roles[role] === undefined) continue;
        if (rows.length >= MOST_ROWS) break;
        const rec = isRecord(roles[role]) ? roles[role] as Record<string, unknown> : {};
        const m = byId.get(member);
        const byKey = isMemberKey(rec.by) ? rec.by : '';
        const at = typeof rec.at === 'number' && Number.isFinite(rec.at) ? rec.at : null;
        const known = order.has(club);
        rows.push({
          member,
          name: m?.name ?? member,
          missing: !m,
          held: m?.status === 'hold',
          club,
          clubName: known ? clubs[order.get(club)!].name : club,
          known,
          role,
          since: dayOf(at),
          by: byKey ? (byId.get(byKey)?.name ?? byKey) : '',
        });
      }
    }
  }
  const rank = (r: StaffRow) => order.get(r.club) ?? clubs.length;
  return rows.sort((a, b) => rank(a) - rank(b) || (a.club < b.club ? -1 : a.club > b.club ? 1 : 0)
    || a.name.localeCompare(b.name, 'mn') || (a.member < b.member ? -1 : a.member > b.member ? 1 : 0));
}

/** How many to offer under the search at once. */
export const MOST_CHOICES = 8;

/** The members an admin may name, for the words searched: active ones only, every word somewhere in their names, GHIN number or key. */
export function memberChoices(members: readonly MemberRow[], query: string): MemberRow[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return members.filter(m => m.status === 'active' && words.every(w => m.haystack.includes(w))).slice(0, MOST_CHOICES);
}

export type StaffAsk = { member: string; club: string; role: string };
export type StaffProblem = 'member' | 'held' | 'club' | 'role' | 'taken';

/** Whether an admin's choice can be written: a member there is, not on hold; a club the console knows; a role there is; not held already. */
export function staffDraft(ask: StaffAsk, rows: readonly StaffRow[], members: readonly MemberRow[], clubs: readonly Club[] = CLUBS):
  { ok: true; value: { member: string; club: string; role: StaffRole } } | { ok: false; problem: StaffProblem } {
  const m = isMemberKey(ask.member) ? members.find(x => x.id === ask.member) : undefined;
  if (!m) return { ok: false, problem: 'member' };
  if (m.status === 'hold') return { ok: false, problem: 'held' };
  if (!clubs.some(c => c.key === ask.club)) return { ok: false, problem: 'club' };
  if (!isStaffRole(ask.role)) return { ok: false, problem: 'role' };
  if (rows.some(r => r.member === m.id && r.club === ask.club && r.role === ask.role)) return { ok: false, problem: 'taken' };
  return { ok: true, value: { member: m.id, club: ask.club, role: ask.role } };
}
