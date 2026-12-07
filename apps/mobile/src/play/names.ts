// How a member is named on a game: «Б. Тэмүүлэн» — the father's name as an
// initial, then the given name — when the member's record has them, and
// otherwise the name the game itself carries for that player.
export type Named = { firstName?: string; lastName?: string; username?: string; name?: string } | null | undefined;

const clean = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const first = (v: string) => [...v][0] || '';

export function shortName(member: Named, fallback?: string): string {
  const given = clean(member?.firstName);
  if (given) {
    const family = clean(member?.lastName);
    return family ? `${first(family).toUpperCase()}. ${given}` : given;
  }
  return clean(member?.username) || clean(member?.name) || clean(fallback) || '—';
}

/** Two letters for the square beside a name: «БТ»; one when there is one word to go by. */
export function initials(member: Named, fallback?: string): string {
  const given = clean(member?.firstName);
  const family = clean(member?.lastName);
  if (given && family) return (first(family) + first(given)).toUpperCase();
  const words = (given || clean(member?.username) || clean(member?.name) || clean(fallback)).split(/[\s.]+/).filter(Boolean);
  if (!words.length) return '?';
  return words.slice(0, 2).map(first).join('').toUpperCase();
}
