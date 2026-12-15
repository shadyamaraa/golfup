// How a member is named on a game: «Б. Тэмүүлэн» — the father's name as an
// initial, then the given name — when the member's record has them, and
// otherwise the name the game itself carries for that player.
export type Named = { firstName?: string; lastName?: string; username?: string; name?: string } | null | undefined;

const clean = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const first = (v: string) => [...v][0] || '';
// A word's first letter as a capital, and one letter still: a few capitals are written as two or three letters
// («ß» is «SS»), and an initial is one.
const capital = (v: string) => first(first(v).toUpperCase());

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
    return family ? `${capital(family)}. ${given}` : given;
  }
  return clean(member?.username) || clean(member?.name) || storedName(fallback) || '—';
}

/**
 * A name for a narrow column — a score card's row, a report's line: the given
 * name alone («Тэмүүлэн»), else the nickname, else the name the game carries.
 */
export function givenName(member: Named, fallback?: string): string {
  return clean(member?.firstName) || clean(member?.username) || clean(member?.name) || storedName(fallback) || '—';
}

/**
 * The names of the players in one list, each short enough for a narrow
 * column and still told apart: two «Болд» in one game each take the initial
 * of their father's name («Б. Болд», «Д. Болд»), since marking the other
 * one's line by mistake is what a score card has to prevent.
 */
export function columnNames(players: { id: string; member: Named; fallback?: string }[]): Map<string, string> {
  const given = players.map(p => givenName(p.member, p.fallback));
  const times = new Map<string, number>();
  for (const name of given) times.set(name, (times.get(name) || 0) + 1);
  return new Map(players.map((p, i) => [p.id, (times.get(given[i]) || 0) > 1 ? shortName(p.member, p.fallback) : given[i]]));
}

/** Two letters for the square beside a name: «БТ»; one when there is one word to go by. */
export function initials(member: Named, fallback?: string): string {
  const given = clean(member?.firstName);
  const family = clean(member?.lastName);
  if (given && family) return capital(family) + capital(given);
  const words = (given || clean(member?.username) || clean(member?.name) || storedName(fallback)).split(/[\s.]+/).filter(Boolean);
  if (!words.length) return '?';
  return words.slice(0, 2).map(capital).join('');
}
