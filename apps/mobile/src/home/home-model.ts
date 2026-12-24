// What the home screen (01 · Нүүр) shows, worked out from the data alone so
// it can be tested without a phone. The blocks and their order follow the
// screen decisions in the V2 plan: main card, invitations, upcoming games,
// Handicap Index with the last 20 scores. The invitations are the notices
// screen's own (src/notices/notices-model.ts): one rule for both places.
import { myComingGames, isGameLive } from '@ubgolf/core/game-time';
import { groupsOf } from '@ubgolf/core/game-card';
import { gameSeats } from '@ubgolf/core/game-list';
import { GHIN_STAGE, ghinDigits, ghinDiffText, ghinScoreRows, ghinVisibleTo } from '@ubgolf/core/ghin';
import { WEEKDAY_SHORT } from '../i18n/dates.ts';
import { formatHandicapIndex } from '../i18n/marks.ts';
import { givenName, initials, shortName } from '../play/names.ts';

type AnyGame = { id: string; date?: string; time?: string; location?: string; groupSize?: number; [k: string]: any };

/** The phone's own calendar day, 'YYYY-MM-DD' (not UTC's). */
export function localDay(now: Date) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

export function greetingKey(now: Date): 'goodMorning' | 'goodDay' | 'goodEvening' {
  const h = now.getHours();
  if (h >= 4 && h < 12) return 'goodMorning';
  if (h >= 18 || h < 4) return 'goodEvening';
  return 'goodDay';
}

/** «Маргааш · Ня 5/16», «Өнөөдөр · Бя 5/15», «Да 5/18». */
export function dayLabel(date: string, now: Date, words: { today: string; tomorrow: string }, lang: 'mn' | 'en' | 'ko' = 'mn') {
  const d = new Date(`${date}T00:00:00`);
  if (isNaN(d.getTime())) return date;
  const today = new Date(now); today.setHours(0, 0, 0, 0);
  const days = Math.round((d.getTime() - today.getTime()) / 86400000);
  const short = `${WEEKDAY_SHORT[lang][d.getDay()]} ${d.getMonth() + 1}/${d.getDate()}`;
  if (days === 0) return `${words.today} · ${short}`;
  if (days === 1) return `${words.tomorrow} · ${short}`;
  return short;
}

export type MainCard = { game: AnyGame; live: boolean; players: number; slots: number };

export function mainCard(games: AnyGame[], memberId: string, now = Date.now()): MainCard | null {
  const first = myComingGames(games, memberId, now)[0];
  if (!first) return null;
  const g = first.g;
  // Seats as the games list counts them: taken in the flights, of all there are.
  const seats = gameSeats(g);
  return { game: g, live: isGameLive(g, now), players: seats.taken, slots: seats.slots };
}

export type HeroPlayer = { id: string; name: string; given: string; initials: string; you: boolean; hcp: number | null };
export type HeroFlight = { n: number; players: HeroPlayer[]; free: number };
/**
 * Who plays in the next game, as its card on the home shows them (the
 * owner's word of 2026-12-20: the names, as V1 shows them, and the card
 * opens to the list). Names as the game carries them: the home reads no
 * member records. The member's own flight leads; `waiting` is the waiting
 * list's length.
 */
export function heroRoster(game: AnyGame, memberId: string): { flights: HeroFlight[]; waiting: number } {
  const size = Number(game.groupSize) || 4;
  const flights = (groupsOf(game) as { id?: string; name?: string }[][]).map((players, i) => ({
    n: i + 1,
    players: players.map(p => {
      const id = String(p.id || '');
      const hcp = typeof game.hcp?.[id] === 'number' && isFinite(game.hcp[id]) ? game.hcp[id] : null;
      return { id, name: shortName(null, p.name), given: givenName(null, p.name), initials: initials(null, p.name), you: !!memberId && id === memberId, hcp };
    }),
    free: Math.max(0, size - players.length),
  }));
  const mine = flights.filter(f => f.players.some(p => p.you));
  const list = [...mine, ...flights.filter(f => !mine.includes(f))];
  const waiting = Array.isArray(game.waitingList) ? game.waitingList.filter(Boolean).length
    : game.waitingList && typeof game.waitingList === 'object' ? Object.values(game.waitingList).filter(Boolean).length : 0;
  return { flights: list, waiting };
}

/**
 * Where «Оноо руу» goes: the scores of the member's own flight (09), the
 * flight's number from 1. null for a member who is in no flight (the
 * organiser of a game they do not play in, someone on the waiting list).
 */
export function scoreTarget(game: AnyGame, memberId: string): number | null {
  const i = (groupsOf(game) as { id?: string }[][]).findIndex(players => players.some(p => p.id === memberId));
  return i < 0 ? null : i + 1;
}

/** Coming games after the main card's, soonest first (the home shows two). */
export function upcoming(games: AnyGame[], memberId: string, now = Date.now()): AnyGame[] {
  return myComingGames(games, memberId, now).slice(1).map((x: { g: AnyGame }) => x.g);
}

export type ScoreCell = { score: string; diff: string; used: boolean };

/**
 * Whether the home shows this member the Handicap Index® block: GHIN® is on
 * trial behind one switch for V1 and V2 (GHIN_STAGE), and the member has a
 * GHIN® number of their own. The app works out no handicap itself, so a
 * member with no GHIN® number has no such block (docs/handicap-terms.md).
 */
export function seesHandicapIndex(member: { role?: string; ghinNumber?: unknown } | null | undefined): boolean {
  return !!member && ghinVisibleTo(GHIN_STAGE, member) && !!ghinDigits(member.ghinNumber);
}

/**
 * The Handicap Index® (as the USGA guide writes it) and the scores it is
 * worked out from, oldest last, at most 20. `trial`: read from GHIN's staging
 * copy, which is not today's data — shown marked, as V1 marks it.
 */
export function handicapBlock(hi: unknown, scores: unknown) {
  const cells: ScoreCell[] = ghinScoreRows(scores)
    .filter((s: any) => !s.pending)
    .slice(0, 20)
    .map((s: any) => ({ score: String(s.score ?? '—'), diff: ghinDiffText(s.diff) || '—', used: !!s.used }));
  const rec = hi as { hi?: unknown; found?: boolean; env?: string } | null;
  const index = !rec || rec.found === false ? '—' : formatHandicapIndex(rec.hi);
  const trial = (rec?.env || (scores as { env?: string } | null)?.env) === 'staging';
  return { index, cells, trial };
}
