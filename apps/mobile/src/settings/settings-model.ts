// What 20 · Тохиргоо shows and takes, worked out from the data alone so
// that it can be tested without a phone: the form a member's own details
// are set on — their names and gender, a new password, their bank account,
// the club's code for them, their GHIN® number and the two switches for
// notices — what a field takes as it is typed, what the page says when a
// save cannot go ahead, and what came of looking a GHIN® number up.
//
// What a record holds, what stands in the way of a save and what a save
// writes are the shared rules' (@ubgolf/core/member-settings, which lists
// where they part from V1's form and keeps V1's own lines beside them in
// its test). This file is the page: the words, and the order they stand in.
//
// The page's own, which V1's form (#/profile/edit) does not have:
//   · it is laid out as the design draws it, in sections. The picture and
//     the sixteen emoji of V1's form are not here, nor the design's
//     «Харагдац» and «Бүртгэл устгах»: the app has none of the three yet
//     (README, «The member's own details (20)»);
//   · a field takes no more than can be kept: a name sixty letters, an
//     account number and a GHIN® number figures alone. V1 cuts and strips
//     when it saves;
//   · a number that GHIN® has been asked about is not asked about again
//     while its answer stands on the page, a number that is not seven or
//     eight figures is not sent at all, and an answer is shown only for as
//     long as the field holds the number it is about;
//   · a member who is not shown GHIN® is told what a GHIN® number looks
//     like, and nothing of what it is used for: for them it is used for
//     nothing yet. V1's line under the field speaks of an index worked out
//     from rounds, which the app never does (docs/handicap-terms.md);
//   · where a new password was refused the page says that nothing was
//     saved; where the server did not answer, that it is not known whether
//     the password was changed; and where the password was set and the
//     record then was not, that too (V1: «could not save»);
//   · the first switch is called «Push мэдэгдэл», as the design has it,
//     and says under it what it is today: V1's «Веб мэдэгдэл», the notices
//     a browser shows. The app itself is sent none yet. Under the second
//     it says that no SMS notice is sent yet, which is so in V1 as well;
//   · each mark is written with its symbol where the page first names it,
//     and bare after that, whatever the page happens to hold.
import { isCountry } from '@ubgolf/core/countries';
import { GHIN_STAGE, ghinDigits, ghinErrorKey, ghinVisibleTo } from '@ubgolf/core/ghin';
import { soundGolfer } from '@ubgolf/core/ghin-record';
import { BANKS, MOST_ACCOUNT, MOST_NAME, bankLabel, circleNames, soundCircles } from '@ubgolf/core/member-list';
import { MOST_CLUB_CODE } from '@ubgolf/core/member-session';
import { MOST_PASSWORD, settingsChanged, settingsChanges, settingsForm, soundSettings } from '@ubgolf/core/member-settings';
import { passwordErrorKey } from '@ubgolf/core/phone-auth';
import type { Member } from '../data/session-watch.ts';
import type { Lang } from '../i18n/dates.ts';
import type { Key } from '../i18n/index.ts';
import { formatHandicapIndex, marksOf, type Marks } from '../i18n/marks.ts';
import type { T } from '../play/list-model.ts';
import { namedRefusal, whyWords } from '../profile/profile-model.ts';

// ---- The record, and the form on it ----

export type Gender = '' | 'male' | 'female';

/** A member's record as their form reads it (member-settings.js: soundSettings). */
export type Settings = Member & { bankName: string; bankAccount: string; bankIban: string; notifyWeb: boolean; notifySms: boolean; country: string };

/** The form: every field as it stands on the page. */
export type Form = {
  username: string; firstName: string; lastName: string; gender: Gender;
  /** A new password, '' for none. */
  password: string;
  /** The bank as it is kept: one of the list's by its Mongolian name, or the one the record had. */
  bankName: string;
  bankAccount: string; bankIban: string; mtbogdCode: string; ghinNumber: string;
  notifyWeb: boolean; notifySms: boolean;
  /** A country of @ubgolf/core/countries by its code, '' for none (step 68). */
  country: string;
};

/**
 * The record from its two halves as the database hands them over; `id` is
 * who the phone is signed in as. null where there is no record to set.
 */
export const readSettings = (pub: unknown, priv: unknown, id: string): Settings | null => soundSettings(pub, priv, id) as Settings | null;

/** The form as it opens on a record. */
export const openForm = (settings: Settings): Form => settingsForm(settings) as Form;

/** Whether the form would change anything: a place of the record, or the password. */
export const isChanged = (base: Settings, form: Form): boolean => settingsChanged(base, form) as boolean;

/**
 * The record as it stands once the form is saved on it: each place the save
 * writes holds what was written, and the rest is as it was — read the way a
 * new reading of the record would read it (a whole name is written whole,
 * as V1 writes it, and read to its sixtieth letter). The page goes on from
 * this: the form opens on it again, with nothing changed.
 */
export function savedSettings(base: Settings, form: Form): Settings {
  const { pub, priv } = settingsChanges(base, form) as { pub: Partial<Settings>; priv: Partial<Settings> };
  return soundSettings({ ...base, ...pub, ...priv }, null, base.id) as Settings;
}

// ---- What a field takes ----

/** The fields that are typed into. */
export type TextPlace = 'username' | 'firstName' | 'lastName' | 'password' | 'bankAccount' | 'bankIban' | 'mtbogdCode' | 'ghinNumber';

/**
 * The most each keeps: what can be kept of it (member-list.js,
 * member-session.js, member-settings.js). Two keep twice that, so that what
 * goes beyond it is refused in words (member-settings.js: settingsProblem)
 * and is not cut to something that looks right. A GHIN® number keeps twice
 * the eight figures of the longest one: figures typed or pasted beyond a
 * number stay in sight. A new password keeps twice what the server takes:
 * its field shows nothing of what was pasted into it, and cut where the
 * server stops, a longer one would be set as a password that is not the one
 * the member keeps.
 */
export const FIELD_MOST: Record<TextPlace, number> = {
  username: MOST_NAME, firstName: MOST_NAME, lastName: MOST_NAME, password: MOST_PASSWORD * 2,
  bankAccount: MOST_ACCOUNT, bankIban: MOST_ACCOUNT, mtbogdCode: MOST_CLUB_CODE, ghinNumber: 16,
};

/**
 * The most each lets in as it is typed or pasted, before anything is dropped
 * from it: the field's own limit, which the phone keeps. A field kept in its
 * figures alone lets in twice what it keeps. A number pasted with spaces or
 * dashes in it, or with a space before it, has to reach `fieldText` whole:
 * cut short by the phone first, it would lose its last figures and be left a
 * shorter number that looks right.
 */
export const TYPED_MOST: Record<TextPlace, number> = {
  ...FIELD_MOST, bankAccount: FIELD_MOST.bankAccount * 2, ghinNumber: FIELD_MOST.ghinNumber * 2,
};

const NAMES: ReadonlySet<TextPlace> = new Set<TextPlace>(['username', 'firstName', 'lastName']);
const FIGURES: ReadonlySet<TextPlace> = new Set<TextPlace>(['bankAccount', 'ghinNumber']);
const figuresOf = (text: string) => text.replace(/\D/g, '');

/**
 * What a field holds once `text` is typed or pasted into it: an account
 * number and a GHIN® number their figures alone, and nothing longer than
 * the field keeps (FIELD_MOST) — a name counted in letters, as it is kept;
 * the rest as the server and the record count them. A letter written in two
 * halves is not left as one half where the field ends.
 */
export function fieldText(place: TextPlace, text: string): string {
  const typed = FIGURES.has(place) ? figuresOf(text) : text;
  const most = FIELD_MOST[place];
  if (typed.length <= most) return typed;
  if (NAMES.has(place)) return Array.from(typed.slice(0, most * 2)).slice(0, most).join('');
  return typed.slice(0, most).replace(/[\ud800-\udbff]$/, '');
}

/** The form with some of its fields changed, each as its field takes it. Anything that is no field of it is left out. */
export function withChange(form: Form, part: Partial<Form>): Form {
  const next = { ...form };
  for (const place of Object.keys(FIELD_MOST) as TextPlace[]) {
    const typed = part[place];
    if (typeof typed === 'string') next[place] = fieldText(place, typed);
  }
  if (part.gender === 'male' || part.gender === 'female' || part.gender === '') next.gender = part.gender;
  if (typeof part.bankName === 'string') next.bankName = part.bankName;
  if (typeof part.notifyWeb === 'boolean') next.notifyWeb = part.notifyWeb;
  if (typeof part.notifySms === 'boolean') next.notifySms = part.notifySms;
  if (part.country === '' || isCountry(part.country)) next.country = part.country as string;
  return next;
}

// ---- Looking a GHIN® number up ----

/** Who GHIN® has under a number (ghin-record.js: soundGolfer). */
export type Golfer = { number: string; name: string; club: string; hi?: string | number; hiValue?: number; trial: boolean };

/**
 * Where the looking up stands. `of` is the number it is about, in figures:
 * what came of it is shown only while the field holds that number.
 */
export type Check =
  | { state: 'idle' }
  | { state: 'asking'; of: string }
  | { state: 'found'; of: string; golfer: Golfer }
  | { state: 'failed'; of: string; why: unknown };

// What the server says of a number that is none (functions/ghin.js): said here of one that is not sent.
const NO_NUMBER = { status: 400, code: 'BAD_GHIN' };
// An answer that says nothing of the number asked about: GHIN® answered, and not with a golfer.
const NO_ANSWER = { status: 502, code: 'GHIN_ERROR' };

/**
 * What a press of the button does, the field holding `typed`:
 *
 *   null        nothing — a number is being looked up, or this one was
 *               found and its answer stands on the page;
 *   { check }   nothing is sent: the number is not seven or eight figures,
 *               and the page says so;
 *   { ask }     the server is asked about this number.
 */
export function checkStart(check: Check, typed: string): { ask: string } | { check: Check } | null {
  const number = figuresOf(typed);
  if (check.state === 'asking' || (check.state === 'found' && check.of === number)) return null;
  return ghinDigits(number) ? { ask: number } : { check: { state: 'failed', of: number, why: NO_NUMBER } };
}

/** What the server answered about `number`: the golfer it found, or a failure where the answer is not about that number. */
export function checkAnswer(number: string, answer: unknown): Check {
  const golfer = soundGolfer(answer, number) as Golfer | null;
  return golfer ? { state: 'found', of: number, golfer } : { state: 'failed', of: number, why: NO_ANSWER };
}

/** The server's refusal, or no answer at all. */
export const checkRefused = (number: string, why: unknown): Check => ({ state: 'failed', of: number, why });

// The form's own words for two refusals V1 names (ghin.js: ghinErrorKey); both name GHIN®. The rest are said as the
// member's own page says them (profile-model.ts: whyWords).
const CHECK_WHY: Partial<Record<string, Key>> = { gsGhinInvalid: 'stGhinFigures', ghinErrTooMany: 'stGhinTooMany' };

function checkWords(why: unknown, mark: Marks, t: T): string {
  const own = CHECK_WHY[ghinErrorKey(namedRefusal(why)) as string];
  return own ? t(own, { ghin: mark('ghin') }) : whyWords(why, mark, t);
}

// ---- A save that did not go ahead ----

export type Problem = 'names' | 'password' | 'account' | 'iban' | 'code' | 'ghin';

/** What came of a save that changed nothing, or not everything (member-settings.js: saveSettings). */
export type Refused =
  | { ok: false; why: 'problem'; problem: Problem }
  | { ok: false; why: 'offline' | 'names' | 'taken' }
  | { ok: false; why: 'password'; error: unknown }
  | { ok: false; why: 'write'; passwordSet: boolean; error: unknown };
export type Saved = { ok: true; nothing: boolean; passwordSet: boolean; wrote: boolean; askedGhin: boolean };
export type Outcome = Saved | Refused;

const PROBLEM: Record<Exclude<Problem, 'ghin'>, Key> = {
  names: 'stNeedNames', password: 'pwWeak', account: 'stAccountBad', iban: 'stIbanBad', code: 'stCodeBad',
};
// The server's refusals of a new password that say what to do about it (phone-auth.js: passwordErrorKey).
const PASSWORD_WHY: ReadonlySet<string> = new Set(['pwNeedsSignIn', 'pwForbidden', 'pwWeak', 'userNotFound']);

/**
 * Why a new password was not set. Where the server answered, nothing was
 * changed, and the page says so; where it did not — the wait ran out, the
 * connection broke — the password may have been set all the same, and the
 * page says that it is not known.
 */
function passwordWords(error: unknown, t: T): string {
  const refusal = namedRefusal(error);
  if (typeof (refusal as { status?: unknown } | null)?.status !== 'number') return t('stPasswordUnsure');
  const key = passwordErrorKey(refusal) as string;
  return `${t(PASSWORD_WHY.has(key) ? key as Key : 'stPasswordFailed')} ${t('stNothingSaved')}`;
}

function refusedWords(refused: Refused, mark: Marks, t: T): string {
  switch (refused.why) {
    case 'problem': return refused.problem === 'ghin' ? t('stGhinFigures', { ghin: mark('ghin') }) : t(PROBLEM[refused.problem] ?? 'memberSaveRefused');
    case 'offline': return t('offlineError');
    case 'names': return t('stNamesUnread');
    case 'taken': return t('stUsernameTaken');
    case 'password': return passwordWords(refused.error, t);
    default: return t(refused.passwordSet ? 'stPasswordSetRestNot' : 'memberSaveRefused');
  }
}

// ---- The page ----

/** A bank of the picker: as it is kept ('' for none), as it is shown, and whether it is the one chosen. */
export type BankRow = { name: string; label: string; on: boolean };

export type GhinBlock = {
  /** The field's name: «GHIN® дугаар». */
  label: string;
  /** The button that looks the number up, for a member who is shown GHIN®; null for anyone else. */
  check: { label: string; busy: boolean; off: boolean } | null;
  /** What came of looking up the number the field holds now; null where nothing has. */
  result: { found: boolean; words: string } | null;
  /** The line under the field. */
  hint: string;
};

export type SettingsPage = {
  /** Why the last save did not go ahead, said over the form; null for nothing. */
  trouble: string | null;
  /** Whether there is anything to save. */
  changed: boolean;
  /** The member's circles by name — theirs to see, an admin's to set — or the words for none. */
  circles: string;
  bank: { value: string; rows: BankRow[] };
  ghin: GhinBlock;
};

function bankRows(base: Settings, form: Form, lang: Lang, t: T): BankRow[] {
  const listed = (BANKS as { mn: string }[]).map(bank => bank.mn);
  // A bank the list does not have stays the member's until they choose another, and can be chosen back until they save.
  const names = ['', ...(base.bankName && !listed.includes(base.bankName) ? [base.bankName] : []), ...listed];
  return names.map(name => ({ name, label: name ? bankLabel(name, lang === 'mn' ? 'mn' : 'en') as string : t('selectBank'), on: name === form.bankName }));
}

function ghinBlock(base: Settings, form: Form, check: Check, stage: string, mark: Marks, t: T): GhinBlock {
  const label = t('stGhinNumber', { ghin: mark('ghin') });
  if (!ghinVisibleTo(stage, base)) return { label, check: null, result: null, hint: t('stGhinHintPlain') };
  const asking = check.state === 'asking';
  const button = { label: asking ? t('stGhinChecking') : t('stGhinCheck', { ghin: mark('ghin') }), busy: asking, off: checkStart(check, form.ghinNumber) === null };
  const about = check.state !== 'idle' && check.of === figuresOf(form.ghinNumber);
  const result = !about ? null
    : check.state === 'found' ? {
      found: true,
      words: [
        check.golfer.name || check.golfer.number, check.golfer.club,
        `${mark('handicapIndex')} ${formatHandicapIndex(check.golfer.hi ?? check.golfer.hiValue)}`,
        check.golfer.trial ? t('ghinTrialShort') : '',
      ].filter(Boolean).join(' · '),
    }
      : check.state === 'failed' ? { found: false, words: checkWords(check.why, mark, t) }
        : null;
  return { label, check: button, result, hint: t('stGhinHintStage', { handicapIndex: mark('handicapIndex') }) };
}

/**
 * The page for a record and the form on it. `circles` is the club's circles
 * as the app has them (data/circles.ts), `check` where looking the GHIN®
 * number up stands, `refused` what came of the last save where it did not
 * go ahead, and `stage` who is shown GHIN® (@ubgolf/core/ghin: GHIN_STAGE).
 * The page is put together from its top down, so that each mark has its
 * symbol where it is first named.
 */
export function settingsPage({ base, form, circles, check, refused, lang, t, stage = GHIN_STAGE }: {
  base: Settings; form: Form; circles: unknown; check: Check; refused: Refused | null; lang: Lang; t: T; stage?: string;
}): SettingsPage {
  const mark = marksOf();
  const trouble = refused ? refusedWords(refused, mark, t) : null;
  const names = circleNames(base, soundCircles(circles)) as string[];
  const chosen = form.bankName;
  return {
    trouble,
    changed: isChanged(base, form),
    circles: names.length ? names.join(', ') : t('noCommunitiesAssigned'),
    bank: { value: chosen ? bankLabel(chosen, lang === 'mn' ? 'mn' : 'en') as string : t('selectBank'), rows: bankRows(base, form, lang, t) },
    ghin: ghinBlock(base, form, check, stage, mark, t),
  };
}
