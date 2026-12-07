// How a member is named on a game: «Б. Тэмүүлэн» — the father's name as an
// initial, then the given name — when the member's record has them, and
// otherwise the name the game itself carries for that player.
export type Named = { firstName?: string; lastName?: string; username?: string; name?: string } | null | undefined;

const clean = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const first = (v: string) => [...v][0] || '';

/**
 * A name as a game or a notification carries it. V1 saves those made safe for
 * a web page («&amp;», «&#39;») and the app saves them the same way, so V1's
 * pages can print them; on a phone they are plain text again.
 */
export function storedName(v: unknown): string {
  return clean(v).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}

export function shortName(member: Named, fallback?: string): string {
  const given = clean(member?.firstName);
  if (given) {
    const family = clean(member?.lastName);
    return family ? `${first(family).toUpperCase()}. ${given}` : given;
  }
  return clean(member?.username) || clean(member?.name) || storedName(fallback) || '—';
}

/** Two letters for the square beside a name: «БТ»; one when there is one word to go by. */
export function initials(member: Named, fallback?: string): string {
  const given = clean(member?.firstName);
  const family = clean(member?.lastName);
  if (given && family) return (first(family) + first(given)).toUpperCase();
  const words = (given || clean(member?.username) || clean(member?.name) || storedName(fallback)).split(/[\s.]+/).filter(Boolean);
  if (!words.length) return '?';
  return words.slice(0, 2).map(first).join('').toUpperCase();
}
