// What a row of the notices screen says, in the app's language. A notice
// about a game is worded here from what it carries — who, which day, where —
// in V1's own words for each kind. A tournament's notice and a lesson's come
// worded by whoever sent them and are shown as sent (in Mongolian, whatever
// the app speaks); so is the list of what an organiser changed.
import { briefDay, type Lang } from '../i18n/dates.ts';
import type { T } from '../play/list-model.ts';
import type { InviteCard, NoticeRow } from './notices-model.ts';

const line = (parts: (string | null | undefined)[]) => parts.filter(Boolean).join(' · ');

/** The game under a notice: «Ня 5/16 · 09:20 · Sky Resort Golf Club». */
const gameParts = (row: Pick<NoticeRow, 'date' | 'time' | 'place'>, lang: Lang) => [row.date ? briefDay(row.date, lang) : '', row.time, row.place];

export function noticeWords(row: NoticeRow, t: T, lang: Lang): { title: string; sub: string } {
  const game = gameParts(row, lang);
  switch (row.kind) {
    case 'invite': return { title: t('inviteNotif'), sub: line([row.name, ...game]) };
    case 'new_game': return { title: t('newGameNotif'), sub: line([row.name, ...game]) };
    case 'joined': return { title: t('noticeJoined', { name: row.name || t('aPlayer') }), sub: line(game) };
    case 'left': return { title: t('noticeLeft', { name: row.name || t('aPlayer') }), sub: line(game) };
    case 'changed': return { title: t('gameUpdatedNotif'), sub: line([row.changes, ...game]) };
    case 'cancelled': return { title: t('gameDeletedNotif'), sub: line(game) };
    case 'words': return { title: row.title || t('notices'), sub: row.body };
    // A kind the app does not know: a notice about its game, and no guess at what it says.
    default: return { title: t('notices'), sub: line(game) };
  }
}

/** A row as a screen reader says it, in one breath: unread first, the clock last. */
export function noticeSaid(row: NoticeRow, t: T, lang: Lang): string {
  const { title, sub } = noticeWords(row, t, lang);
  return [row.unread ? t('unread') : '', title, row.more > 0 ? t('andMore', { n: row.more }) : '', sub, row.clock].filter(Boolean).join(', ');
}

/**
 * An invitation's two lines, each in two parts: who and when («Ганзориг» ·
 * «Ня 5/16 · 10:40»), then where and how full («Chinggis Khaan Golf Course» ·
 * «3/4 тоглогч»). On a narrow phone the first part of a line gives way and
 * the second stays whole: the day and the hour, and the seats, are what the
 * answer hangs on.
 */
export function inviteWords(card: InviteCard, t: T, lang: Lang): { who: string; when: string; place: string; seats: string } {
  return {
    who: card.name,
    when: line([card.date ? briefDay(card.date, lang) : '', card.time]),
    place: card.place,
    seats: `${card.taken}/${card.slots} ${t('players')}`,
  };
}

/** An invitation as a screen reader says it. `asked` is when they asked, as the card writes it. */
export function inviteSaid(card: InviteCard, t: T, lang: Lang, asked: string): string {
  const { who, when, place, seats } = inviteWords(card, t, lang);
  return [card.unread ? t('unread') : '', t('inviteNotif'), line([who, when]), line([place, seats]), asked].filter(Boolean).join(', ');
}
