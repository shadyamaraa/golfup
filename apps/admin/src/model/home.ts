// The home page's control panel, worked out apart from any screen: what an
// admin wants to see on opening the console — today's games, the week
// ahead, the members and who of them is on hold. It stands on what the
// other pages already read and count: the games as «Хуваарь» lists them
// (src/model/schedule.ts: a game marked deleted is left out, a day and a tee
// time are Ulaanbaatar's) and the members as «Гишүүд, эрх» lists them
// (src/model/members.ts). Read only.
import { dayOf, memberRows, type MemberRow } from './members.ts';
import { schedGames, type SchedGame } from './schedule.ts';
import { addDays, todayUB } from './tee-times.ts';

/** How many days the week ahead shows, today among them. */
export const WEEK_DAYS = 7;
/** The most members on hold the panel names; the rest are counted. */
export const MOST_HELD = 5;

export type BoardDay = { day: string; games: number; players: number };

export type Board = {
  /** Today by Ulaanbaatar's clock: «2026-12-22». */
  today: string;
  /** Today's games in the order they tee off. */
  todayGames: SchedGame[];
  /** The seats taken in today's games. */
  todayPlayers: number;
  /** Today and the six days after it, each with its games and their seats; a day with none is there with 0. */
  week: BoardDay[];
  weekGames: number;
  weekPlayers: number;
  /** The most games any day of the week has: what the days' bars are measured by. 0 for an empty week. */
  weekMost: number;
  members: number;
  /** The members whose record says they joined in the last seven days. */
  joinedLately: number;
  /** The members on hold, by name; the first MOST_HELD of them are shown. */
  held: MemberRow[];
};

/** The panel from games/ and users/ as they were read, at the moment `now`. */
export function homeBoard(rawGames: unknown, rawUsers: unknown, now: number): Board {
  const today = todayUB(now);
  const last = addDays(today, WEEK_DAYS - 1);
  const games = schedGames(rawGames, now).filter(g => g.day >= today && g.day <= last);
  const week: BoardDay[] = Array.from({ length: WEEK_DAYS }, (_, i) => ({ day: addDays(today, i), games: 0, players: 0 }));
  for (const g of games) {
    const d = week.find(w => w.day === g.day);
    if (!d) continue;
    d.games += 1;
    d.players += g.players;
  }
  const todayGames = games.filter(g => g.day === today);
  const members = memberRows(rawUsers);
  const since = dayOf(now - 7 * 24 * 3600_000);
  return {
    today,
    todayGames,
    todayPlayers: week[0].players,
    week,
    weekGames: games.length,
    weekPlayers: week.reduce((n, d) => n + d.players, 0),
    weekMost: Math.max(0, ...week.map(d => d.games)),
    members: members.length,
    joinedLately: members.filter(m => m.joined !== '' && m.joined > since).length,
    held: members.filter(m => m.status === 'hold'),
  };
}
