// clubStaff/ for «Клубын ажилтан»: read whole while the page is open (an
// admin's to read), a role written and taken away one at a time. REAL
// writes: they open or shut a club's caddies to a member at once. Never read
// or write the real clubStaff from a dev container: try the page with a
// stand-in for this module. The rules (database.rules.json: clubStaff) let
// an admin alone write here, `by` being that admin.
import { onValue, ref, remove, serverTimestamp, set } from 'firebase/database';
import { isClubKey, isMemberKey, isStaffRole, type StaffRole } from '../model/staff';
import { db } from './firebase';

/** Hands over clubStaff/ as the database has it, at once and at every change; `failed` when it cannot be read. Hands back the way to stop. */
export function onStaff(cb: (raw: unknown) => void, failed: (e: unknown) => void): () => void {
  return onValue(ref(db, 'clubStaff'), snap => cb(snap.val()), failed);
}

function pathOf(member: string, club: string, role: StaffRole): string {
  if (!isMemberKey(member) || !isClubKey(club) || !isStaffRole(role)) throw new Error('not a staff path');
  return `clubStaff/${member}/${club}/${role}`;
}

/** Names `member` to `role` at `club`, by the admin `by`. */
export function addStaff(member: string, club: string, role: StaffRole, by: string): Promise<void> {
  return set(ref(db, pathOf(member, club, role)), { by, at: serverTimestamp() });
}

/** Takes `role` at `club` away from `member`. */
export function removeStaff(member: string, club: string, role: StaffRole): Promise<void> {
  return remove(ref(db, pathOf(member, club, role)));
}
