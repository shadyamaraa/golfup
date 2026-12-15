// What the two caddie pages share: the club they work on, a day's weekday
// letters, and the word for a refusal by the database.
import { useState } from 'react';
import { t, type Key } from '../i18n';
import type { Club } from '../model/staff';

const KEPT = 'ubgolf.console.club';

/**
 * The club the caddie pages are on, of the clubs the member works at
 * (src/model/staff.ts: caddieClubs): the one chosen last in this browser,
 * else the first. A club taken away from the member while a page is open
 * gives way to the first of those left.
 */
export function useClub(clubs: readonly Club[]): [string, (c: string) => void] {
  const [chosen, setChosen] = useState(() => {
    try { return localStorage.getItem(KEPT) ?? ''; } catch { return ''; }
  });
  const club = clubs.some(c => c.key === chosen) ? chosen : (clubs[0]?.key ?? '');
  return [club, (c: string) => { setChosen(c); try { localStorage.setItem(KEPT, c); } catch { /* not kept */ } }];
}

/** The club to work on: a choice where there are more than one, the club's name where there is one. */
export function ClubPicker({ club, clubs, onChange }: { club: string; clubs: readonly Club[]; onChange: (c: string) => void }) {
  if (clubs.length === 1) {
    return <span className="inline club-one"><span>{t('club')}</span><strong>{clubs[0].name}</strong></span>;
  }
  return (
    <label className="inline">
      <span>{t('club')}</span>
      <select value={club} onChange={e => onChange(e.target.value)}>
        {clubs.map(c => <option key={c.key} value={c.key}>{c.name}</option>)}
      </select>
    </label>
  );
}

export const weekdayKey = (i: number) => `wd${i}` as Key;

/** The page's word for a failed read or write: the rules' refusal is told apart. */
export function failWord(e: unknown): string {
  const code = (e as { code?: unknown })?.code;
  const msg = String((e as { message?: unknown })?.message ?? '');
  return code === 'PERMISSION_DENIED' || /permission/i.test(msg) ? t('caddieNoRules') : t('caddieWriteFailed');
}
