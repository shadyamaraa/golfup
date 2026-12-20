// What the three steps of editing a game hold and show (04, 05), worked out
// from the game and the draft alone so it can be tested without a phone.
//
// The rules are the shared ones (@ubgolf/core/game-edit): who may edit and
// delete, what a change writes, who is told, what becomes of the club's
// booking. This file keeps the draft the steps edit, says which of its
// fields the organiser has changed — only those are sent — and turns the
// rule's verdict on the game as it stands into the lines the screens draw.
//
// The game is read live while the wizard is open. A field the organiser has
// not touched follows the game; one they have keeps what they set.
import { groupSizeMax, isBookableCourse, startsInPast } from '@ubgolf/core/game-create';
import { EDIT_SIZE_MAX, deleteVerdict, editVerdict, heldBooking, visibilityOf } from '@ubgolf/core/game-edit';
import { gameFormat } from '@ubgolf/core/game-formats';
import { hasLiveBooking } from '@ubgolf/core/game-join';
import { communityName, gameCommunityIds } from '@ubgolf/core/game-list';
import { flightSize, othersIn } from '@ubgolf/core/game-roster';
import {
  COURSES, formatName, holesLong, scoreMode, scoreModeName, teeChoices, type CourseFields, type FormatFields, type Holes,
  type ReviewRow, type T,
} from '../create/wizard-model.ts';
import type { EditPatch } from '../data/edit-game.ts';
import type { Game } from '../data/games.ts';
import { briefDay, type Lang } from '../i18n/dates.ts';
import type { Circle } from '../play/list-model.ts';

/**
 * Who may see the game, as the wizard offers it: everyone, the organiser's
 * followers — or 'keep', for a game V1 made for its circles or for the
 * invited only: it stays as it is unless one of the two is chosen.
 */
export type Visibility = 'public' | 'followers' | 'private' | 'keep';

export type EditDraft = FormatFields & CourseFields & {
  date: string;              // 'YYYY-MM-DD'
  time: string;              // 'HH:MM'
  groupSize: number;
  visibility: Visibility;
  description: string;
};

type Viewer = { id: string; role?: string };
type Verdict = ReturnType<typeof editVerdict>;
export type Allowed = Extract<Verdict, { ok: true }>;
type CourseRecord = { name?: string; tee?: string | null; rating?: number; slope?: number; par?: number };

const text = (v: unknown) => (typeof v === 'string' ? v : '');
/** A Course Rating™ is written to one decimal place, a Slope Rating™ and a par whole (docs/handicap-terms.md, rule 6). */
const ratingText = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v.toFixed(1) : text(v));
const wholeText = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? String(v) : text(v));
const courseOf = (game: Game): CourseRecord | null => (game.course && typeof game.course === 'object' ? game.course : null);

/** The game as the steps show it when the wizard opens on it. */
export function draftOf(game: Game): EditDraft {
  const course = courseOf(game);
  const kind = visibilityOf(game);
  return {
    location: text(game.location),
    date: text(game.date),
    time: text(game.time),
    groupSize: flightSize(game),
    format: gameFormat(game),
    // What stroke play is scored as: the game's own, which V1's edit form goes by too.
    strokeMode: game.scoreMode === 'comp' ? 'comp' : 'normal',
    visibility: kind === 'circles' ? 'keep' : kind,
    tee: course && typeof course.tee === 'string' && course.tee ? course.tee : null,
    rating: course ? ratingText(course.rating) : '',
    slope: course ? wholeText(course.slope) : '',
    par: course ? wholeText(course.par) : '',
    description: text(game.description),
  };
}

const COURSE_KEYS = ['tee', 'rating', 'slope', 'par'] as const;
const courseFields = (d: EditDraft) => ({ tee: d.tee, rating: d.rating, slope: d.slope, par: d.par });
const sameNumbers = (a: EditDraft, b: EditDraft) => COURSE_KEYS.every(key => a[key] === b[key]);

/**
 * The draft when the game has changed under it: `base` is the game the draft
 * was made from (or last brought up to), `fresh` the game as it is now. A
 * field still as the game had it follows the game; a field the organiser
 * changed keeps their value. The tee's numbers go together, and belong to
 * the course they were chosen for.
 */
export function rebase(draft: EditDraft, base: Game, fresh: Game): EditDraft {
  const was = draftOf(base);
  const now = draftOf(fresh);
  const follow = <K extends keyof EditDraft>(key: K): EditDraft[K] => (draft[key] === was[key] ? now[key] : draft[key]);
  const moved = draft.location !== was.location;
  // The organiser's own numbers stay — unless the game went to another course under them, which they were not chosen for.
  const ownNumbers = (moved || !sameNumbers(draft, was)) && (moved || now.location === was.location);
  return {
    location: follow('location'),
    date: follow('date'),
    time: follow('time'),
    groupSize: follow('groupSize'),
    format: follow('format'),
    strokeMode: follow('strokeMode'),
    visibility: follow('visibility'),
    description: follow('description'),
    ...courseFields(ownNumbers ? draft : now),
  };
}

/**
 * What the organiser changed, as the shared rule takes it — and nothing
 * they did not: a field still as the game had it is left out, so it is left
 * as the database has it, whatever happened to it meanwhile.
 */
export function patchOf(base: Game, draft: EditDraft): EditPatch {
  const was = draftOf(base);
  const patch: EditPatch = {};
  if (draft.date !== was.date) patch.date = draft.date;
  if (draft.time !== was.time) patch.time = draft.time;
  if (draft.location !== was.location) patch.location = draft.location;
  if (draft.groupSize !== was.groupSize) patch.groupSize = draft.groupSize;
  if (draft.description.trim() !== was.description.trim()) patch.description = draft.description;
  if (draft.visibility !== 'keep' && draft.visibility !== was.visibility) patch.visibility = draft.visibility;
  if (draft.format !== was.format) patch.format = draft.format;
  // How stroke play is scored is said when it is chosen, and when the game becomes stroke play.
  if (draft.format === 'stroke' && (draft.strokeMode !== was.strokeMode || was.format !== 'stroke')) patch.scoreMode = draft.strokeMode;
  // The tee is said anew when its numbers were touched, and when the game moves: another course's tee is not this one's.
  if (draft.location !== was.location || !sameNumbers(draft, was)) patch.course = courseFields(draft);
  return patch;
}

// ---- Step 1: where and when ----

/**
 * The courses to choose from: the app's own list, and the game's own course
 * when that is not on it — by its name exactly as the record has it, so the
 * row it adds is the one the draft has chosen.
 */
export function coursesFor(game: Game): { name: string }[] {
  const own = text(game.location);
  return !own.trim() || COURSES.some(c => c.name === own) ? COURSES : [...COURSES, { name: own }];
}

/**
 * Another course: its own tees and ratings, so the tee chosen for the first
 * one goes. Back at the course the game is played on, the game's own tee is
 * back as well — going there and back changes nothing.
 */
export function pickCourse(d: EditDraft, location: string, base: Game): EditDraft {
  if (location === d.location) return d;
  const was = draftOf(base);
  return { ...d, location, ...(location === was.location ? courseFields(was) : { tee: null, rating: '', slope: '', par: '' }) };
}

/**
 * What stops the first step: a game is not saved with its tee time gone
 * (V1's rule). 'past' — the organiser set a time that has gone by; 'started'
 * — the game itself has teed off, and nothing is saved unless it is moved to
 * a time still to come.
 */
export function whenProblem(base: Game, draft: EditDraft, now: number): 'past' | 'started' | null {
  if (!startsInPast({ date: draft.date, time: draft.time }, now)) return null;
  const was = draftOf(base);
  return draft.date === was.date && draft.time === was.time ? 'started' : 'past';
}

/**
 * What is said under the day and the time, and over the clock — what a
 * change made here does not do. 'held': the club holds a tee time for the
 * game, and it stays as it is wherever the game is moved; 'unbooked': the
 * club's own course with no tee time held, where an edit books none;
 * 'noSheet': a course whose times the app does not book.
 */
export function bookingNote(game: Game, draft: Pick<EditDraft, 'location'>): 'held' | 'unbooked' | 'noSheet' {
  if (heldBooking(game)) return 'held';
  return isBookableCourse(draft.location) ? 'unbooked' : 'noSheet';
}

/** The booking's code, which is the organiser's alone to see, as on the game's page: '' for anyone else, and for a game with none. */
export const ownCode = (game: Game, viewer: Viewer): string => (game.createdBy === viewer.id && game.bookingCode ? String(game.bookingCode) : '');

// ---- Step 2: the format, the flights, who sees it ----

/** The flight sizes offered: one to four as for a new game, and up to the game's own when V1 made it larger. */
export function sizesFor(game: Game): number[] {
  const most = Math.min(EDIT_SIZE_MAX, Math.max(groupSizeMax(null), flightSize(game)));
  return Array.from({ length: most }, (_, i) => i + 1);
}
export const pickSize = (d: EditDraft, n: number, game: Game): EditDraft => (sizesFor(game).includes(n) ? { ...d, groupSize: n } : d);

/** The round, which an edit does not change: «18 нүх», «9 нүх · Эхний 9». */
export function roundLabel(game: Game, t: T): string {
  const holes = game.holes === 'front9' || game.holes === 'back9' ? game.holes : 'full18';
  return holesLong(holes as Holes, t);
}

/** Who the game is shown to now, when that is none of the wizard's three: V1's circles, «Eagle, Star-ийн гишүүдэд». */
function ownAudience(game: Game, circles: Circle[] | undefined, t: T): string | null {
  if (visibilityOf(game) !== 'circles') return null;
  return t('audienceOf', { names: (gameCommunityIds(game) as string[]).map(id => communityName(id, circles)).join(', ') });
}

export type VisibilityChoice = { key: Visibility; title: string; sub: string };
/**
 * Who may see the game: everyone, the organiser's followers (the owner's
 * decision, 2026-11-29), or the invited only (the owner's word of
 * 2026-12-20) — and, for a game V1 made for its circles, that audience as
 * a fourth row, which is the one chosen until the organiser chooses another.
 */
export function visibilityChoices(game: Game, { viewer, circles, t }: { viewer: Viewer; circles?: Circle[]; t: T }): VisibilityChoice[] {
  const own = ownAudience(game, circles, t);
  return [
    { key: 'public', title: t('visPublic'), sub: t('visPublicSub') },
    // An admin edits another member's game: the followers are the organiser's, not theirs.
    { key: 'followers', title: t('visFollowers'), sub: t(game.createdBy === viewer.id ? 'visFollowersSub' : 'visFollowersSubOrg') },
    { key: 'private', title: t('visPrivate'), sub: t('visPrivateSub') },
    ...(own ? [{ key: 'keep' as const, title: own, sub: t('visKeepSub') }] : []),
  ];
}

const WORD = { public: 'visPublic', followers: 'visFollowers', private: 'visPrivate' } as const;
const audienceName = (game: Game, circles: Circle[] | undefined, t: T) =>
  ownAudience(game, circles, t) || t(WORD[visibilityOf(game) as keyof typeof WORD] ?? 'visPublic');

// ---- Step 3: what changes, and the game read back ----

/** The game as it will be, read back in three groups, as the last step of making one reads it. */
export function review(game: Game, draft: EditDraft, { circles, t, lang }: { circles?: Circle[]; t: T; lang: Lang }): {
  where: ReviewRow[]; format: ReviewRow[]; who: ReviewRow[];
} {
  const audience = draft.visibility === 'keep' ? audienceName(game, circles, t) : t(WORD[draft.visibility]);
  return {
    where: [
      { label: t('location'), value: draft.location },
      { label: t('dateTime'), value: `${briefDay(draft.date, lang)} · ${draft.time}` },
    ],
    format: [
      { label: t('numHoles'), value: roundLabel(game, t) },
      { label: t('groupSize'), value: String(draft.groupSize) },
      { label: t('gameFormat'), value: formatName(draft.format, t) },
      ...(draft.format === 'stroke' ? [{ label: t('gsMode'), value: scoreModeName(scoreMode(draft), t) }] : []),
    ],
    who: [{ label: t('gameVisibility'), value: audience }],
  };
}

/**
 * A course record in a line: a tee of the course by its name with the
 * record's own numbers («White · 69.4 / 127» — the card's, unless the game
 * has kept others), or numbers typed by hand; «Tee сонгоогүй» for none.
 */
function courseLine(course: CourseRecord | null | undefined, location: string, t: T): string {
  if (!course) return t('teeNone');
  const numbers = `${ratingText(course.rating)} / ${wholeText(course.slope)}`;
  const { men, women } = teeChoices(location);
  const onCard = [...men, ...women].find(x => x.key === course.tee);
  return onCard ? `${onCard.name} · ${numbers}` : `${numbers} · ${t('par')} ${wholeText(course.par)}`;
}

/**
 * What the save will change, a row for each thing — read off the rule's own
 * verdict on the game as it stands, so the screen promises what the save
 * does and nothing else. In the order of the steps.
 */
export function changeRows(game: Game, verdict: Allowed, { circles, t, lang }: { circles?: Circle[]; t: T; lang: Lang }): ReviewRow[] {
  const to = verdict.fields;
  const after = { ...game, ...to } as Game;
  const arrow = (from: string, next: string) => `${from} → ${next}`;
  const modeName = (g: Game) => scoreModeName(g.scoreMode === 'comp' ? 'comp' : 'normal', t);
  const rows: Partial<Record<Allowed['changed'][number], ReviewRow>> = {
    location: { label: t('location'), value: arrow(text(game.location), text(to.location)) },
    date: { label: t('date'), value: arrow(briefDay(game.date, lang), briefDay(text(to.date), lang)) },
    time: { label: t('time'), value: arrow(text(game.time), text(to.time)) },
    groupSize: { label: t('groupSize'), value: arrow(String(flightSize(game)), String(to.groupSize)) },
    format: { label: t('gameFormat'), value: arrow(formatName(gameFormat(game), t), formatName(text(to.format), t)) },
    scoreMode: { label: t('gsMode'), value: arrow(modeName(game), modeName(after)) },
    visibility: { label: t('gameVisibility'), value: arrow(audienceName(game, circles, t), audienceName(after, circles, t)) },
    course: { label: t('tee'), value: arrow(courseLine(courseOf(game), text(game.location), t), courseLine(courseOf(after), text(after.location), t)) },
    description: { label: t('description'), value: t('changedWord') },
  };
  const order = ['location', 'date', 'time', 'groupSize', 'format', 'scoreMode', 'visibility', 'course', 'description'] as const;
  return order.filter(key => verdict.changed.includes(key)).map(key => rows[key] as ReviewRow);
}

/**
 * What a new flight size does, in a line each: the flights dealt again, who
 * comes off the waiting list, and the club being given the players of a
 * booked tee time. Said where the size is chosen, and again before saving.
 */
export function resizeNotes(game: Game, verdict: Allowed, t: T): string[] {
  if (!verdict.changed.includes('groupSize')) return [];
  return [
    t('editReflow', { size: Number(verdict.fields.groupSize) }),
    verdict.promoted.length ? t('editPromotesN', { n: verdict.promoted.length }) : null,
    verdict.promoted.length && hasLiveBooking(game) ? t('editPromotesClub') : null,
  ].filter((line): line is string => !!line);
}

/** What else the save does, in a line each: what a new flight size does, and who is sent a notice of the change. */
export function changeNotes(game: Game, verdict: Allowed, viewer: Viewer, t: T): string[] {
  if (verdict.nothing) return [];
  const others = (othersIn(game, viewer.id) as string[]).length;
  // Those in the game are told of a new day, time, course, flight size, notes and audience — not of the format, the scoring or the tee.
  const told = verdict.changes.length === 0 ? t('editTellsNone') : others > 0 ? t('othersToldN', { n: others }) : null;
  return [...resizeNotes(game, verdict, t), ...(told ? [told] : [])];
}

// ---- What the member is told when it could not be done ----

/** Why an edit was not saved, as the data layer says it (data/edit-game.ts). 'askBooking' is a question, asked in its own dialog. */
export type EditRefusal = 'gone' | 'denied' | 'locked' | 'invalid' | 'past' | 'offline' | 'busy';
export function editRefusalText(why: EditRefusal, started: boolean, t: T): string {
  switch (why) {
    case 'gone': return t('gameNotFound');
    case 'denied': return t('editDenied');
    case 'locked': return t('editClosed');
    case 'past': return t(started ? 'editStartedError' : 'editPastError');
    case 'offline': return t('offlineError');
    // Another change to this game from this phone is still on its way — the club is slow to answer, as a rule.
    case 'busy': return t('changePending');
    default: return t('editFailed');
  }
}

/**
 * A booking the delete leaves at the club: the game has its code and not
 * its number, which the cancel goes by (a game from before the number was
 * kept, or one the club answered without it). V1's question says such a
 * booking is cancelled too, and then cancels nothing.
 */
const leavesBooking = (game: Game): boolean => heldBooking(game) && !hasLiveBooking(game);

/**
 * What deleting the game takes with it, said before it is done: the tee
 * time the club holds — or that the app cannot cancel it —, everyone else
 * in the game being told, and that a cancelled booking does not come back.
 * The booking's code is the organiser's alone, as on the game's page. null:
 * the member may not delete it (deleteRefusalText says why).
 */
export function deleteAskText(game: Game, viewer: Viewer, now: number, t: T): string | null {
  const verdict = deleteVerdict(game, viewer, now);
  if (!verdict.ok) return null;
  const code = ownCode(game, viewer);
  return [
    verdict.past ? t('deleteAskPast') : null,
    verdict.cancels ? (code ? t('deleteAskBooked', { code }) : t('deleteAskBookedPlain')) : null,
    leavesBooking(game) ? (code ? t('deleteAskKept', { code }) : t('deleteAskKeptPlain')) : null,
    verdict.tells.length ? t('othersToldN', { n: verdict.tells.length }) : null,
    verdict.cancels ? t('cancelFinal') : null,
  ].filter(Boolean).join(' ');
}

/** The line over the delete button: what goes with the game. */
export const deleteHint = (game: Game, t: T): string =>
  t(hasLiveBooking(game) ? 'deleteHintBooked' : leavesBooking(game) ? 'deleteHintKept' : 'deleteHint');

/** Why a delete did not happen. `cancelled`: the club had cancelled the booking by then, and the next try does not ask it again. */
export type DeleteRefusal = 'gone' | 'denied' | 'played' | 'save' | 'offline' | 'busy';
export function deleteRefusalText(why: DeleteRefusal, cancelled: boolean, t: T): string {
  switch (why) {
    case 'gone': return t('gameNotFound');
    case 'denied': return t('deleteDenied');
    case 'played': return t('cannotDeletePlayed');
    case 'offline': return t('offlineError');
    case 'busy': return t('changePending');
    default: return t(cancelled ? 'deleteNotSavedCancelled' : 'deleteFailed');
  }
}
