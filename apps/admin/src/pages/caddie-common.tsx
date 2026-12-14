// What the two caddie pages share: the club they work on, a day's weekday
// letters, and the word for a refusal by the database.
import { useState } from 'react';
import { courseList } from '@ubgolf/core/courses';
import { t, type Key } from '../i18n';

const KEPT = 'ubgolf.console.club';
export const CLUBS = courseList() as { key: string; name: string }[];

/** The club the caddie pages are on: the one chosen last in this browser, else the first. */
export function useClub(): [string, (c: string) => void] {
  const [club, setClub] = useState(() => {
    try {
      const kept = localStorage.getItem(KEPT);
      if (kept && CLUBS.some(c => c.key === kept)) return kept;
    } catch { /* not kept */ }
    return CLUBS[0]?.key ?? 'sky';
  });
  return [club, (c: string) => { setClub(c); try { localStorage.setItem(KEPT, c); } catch { /* not kept */ } }];
}

export function ClubPicker({ club, onChange }: { club: string; onChange: (c: string) => void }) {
  return (
    <label className="inline">
      <span>{t('club')}</span>
      <select value={club} onChange={e => onChange(e.target.value)}>
        {CLUBS.map(c => <option key={c.key} value={c.key}>{c.name}</option>)}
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
