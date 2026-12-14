// The console's words, in Mongolian and in English. The language is the
// browser's choice, kept by the console (localStorage 'ubgolf.console.lang');
// Mongolian where nothing is kept.
const mn = {
  consoleTitle: 'UB Golf · Консол',
  menuLabel: 'Консолын цэс',
  groupTournaments: 'Тэмцээн',
  groupClubhouse: 'Клубхаус',
  groupAdmin: 'UBGolf админ',
  navHome: 'Нүүр',
  navMembers: 'Гишүүд, эрх',
  navTournaments: 'Тэмцээнүүд',
  navMenu: 'Меню',
  navKitchen: 'Гал тогооны дэлгэц',
  navNews: 'Мэдээ',
  navRanking: 'Ranking',
  navSchedule: 'Хуваарь',
  navMtbogd: 'MTBogd',
  navCourseMap: 'Газрын зураг',
  navStats: 'Статистик',
  onV1: 'V1-д',
  roleAdmin: 'UBGolf админ',
  roleMarshal: 'Маршал',
  roleUser: 'Гишүүн',
  signOut: 'Гарах',
  langSwitch: 'English',
  loading: 'Ачаалж байна…',
  // Sign-in
  signInTitle: 'Консолд нэвтрэх',
  signInLead: 'Гишүүний бүртгэлээрээ нэвтэрнэ: апп болон ubgolf.club-д ашигладаг утас, нууц үг.',
  phone: 'Утасны дугаар',
  password: 'Нууц үг',
  signIn: 'Нэвтрэх',
  signingIn: 'Нэвтэрч байна…',
  pwErrWrong: 'Нууц үг буруу байна.',
  pwErrNone: 'Энэ дугаарт нууц үг тохируулаагүй байна. Апп-аар SMS-ээр нэвтэрч, Тохиргоонд нууц үг үүсгэнэ үү.',
  pwErrLocked: 'Олон удаа буруу оруулсан тул түр хаагдлаа. Хэсэг хүлээгээд дахин оролдоно уу.',
  userNotFound: 'Энэ дугаартай гишүүн олдсонгүй.',
  svErrHeld: 'Энэ бүртгэл түр хаагдсан байна.',
  svErrNetwork: 'Сүлжээ алга. Холболтоо шалгаад дахин оролдоно уу.',
  svErrGeneric: 'Нэвтэрч чадсангүй. Дахин оролдоно уу.',
  pwErrUnavailable: 'Нэвтрэх үйлчилгээ одоогоор ажиллахгүй байна.',
  pwNeedsSignIn: 'Дахин нэвтэрнэ үү.',
  pwForbidden: 'Энэ үйлдэл хийх эрх алга.',
  pwWeak: 'Нууц үг хэт энгийн байна.',
  // No access
  noAccessTitle: 'Консолд эрх алга',
  noAccessLead: '{name}, таны бүртгэлд консолын эрх алга. Эрх хэрэгтэй бол UBGolf-ийн админд хандана уу.',
  // Home
  homeTitle: 'Нүүр',
  homeLead: 'Консол шинээр бүтэж байна. Энд бэлэн болсон хэсгүүд нээгдэнэ, бусад нь V1-ийн админ хуудсанд хэвээр.',
  homeHere: 'Консолд бэлэн',
  homeV1: 'Одоохондоо V1-д',
  // Members
  membersTitle: 'Гишүүд, эрх',
  membersCount: '{n} гишүүн',
  search: 'Хайх: нэр, GHIN, id',
  filterRole: 'Эрх',
  filterStatus: 'Төлөв',
  all: 'Бүгд',
  statusActive: 'Идэвхтэй',
  statusHold: 'Түр хаасан',
  colName: 'Нэр',
  colRole: 'Эрх',
  colStatus: 'Төлөв',
  colGhin: 'GHIN',
  colJoined: 'Бүртгүүлсэн',
  colId: 'ID',
  noneFound: 'Тохирох гишүүн алга.',
  readFailed: 'Гишүүдийг уншиж чадсангүй. Хуудсаа дахин ачаална уу.',
  membersReadOnly: 'Одоохондоо зөвхөн харна: эрх, төлөв өөрчлөх нь V1-ийн админд хэвээр.',
};

type Words = typeof mn;
export type Key = keyof Words;

const en: Words = {
  consoleTitle: 'UB Golf · Console',
  menuLabel: 'Console menu',
  groupTournaments: 'Tournaments',
  groupClubhouse: 'Clubhouse',
  groupAdmin: 'UBGolf admin',
  navHome: 'Home',
  navMembers: 'Members and roles',
  navTournaments: 'Tournaments',
  navMenu: 'Menu',
  navKitchen: 'Kitchen display',
  navNews: 'News',
  navRanking: 'Ranking',
  navSchedule: 'Schedule',
  navMtbogd: 'MTBogd',
  navCourseMap: 'Course map',
  navStats: 'Statistics',
  onV1: 'on V1',
  roleAdmin: 'UBGolf admin',
  roleMarshal: 'Marshal',
  roleUser: 'Member',
  signOut: 'Sign out',
  langSwitch: 'Монгол',
  loading: 'Loading…',
  signInTitle: 'Sign in to the console',
  signInLead: 'Sign in with your member account: the phone and password you use in the app and on ubgolf.club.',
  phone: 'Phone number',
  password: 'Password',
  signIn: 'Sign in',
  signingIn: 'Signing in…',
  pwErrWrong: 'Wrong password.',
  pwErrNone: 'No password is set for this number. Sign in with SMS in the app and create one in Settings.',
  pwErrLocked: 'Too many wrong tries, so it is locked for a while. Please try again later.',
  userNotFound: 'No member has this number.',
  svErrHeld: 'This account is on hold.',
  svErrNetwork: 'No connection. Check it and try again.',
  svErrGeneric: "Couldn't sign in. Please try again.",
  pwErrUnavailable: 'Signing in is not available right now.',
  pwNeedsSignIn: 'Please sign in again.',
  pwForbidden: "You can't do that.",
  pwWeak: 'The password is too simple.',
  noAccessTitle: 'No access to the console',
  noAccessLead: '{name}, your account has no console role. Ask a UBGolf admin if you need one.',
  homeTitle: 'Home',
  homeLead: 'The console is being built. Parts that are ready open here; the rest are still on V1’s admin page.',
  homeHere: 'Ready in the console',
  homeV1: 'Still on V1 for now',
  membersTitle: 'Members and roles',
  membersCount: '{n} members',
  search: 'Search: name, GHIN, id',
  filterRole: 'Role',
  filterStatus: 'Status',
  all: 'All',
  statusActive: 'Active',
  statusHold: 'On hold',
  colName: 'Name',
  colRole: 'Role',
  colStatus: 'Status',
  colGhin: 'GHIN',
  colJoined: 'Joined',
  colId: 'ID',
  noneFound: 'No member matches.',
  readFailed: "Couldn't read the members. Please reload the page.",
  membersReadOnly: 'Read only for now: roles and status are still changed on V1’s admin page.',
};

export type Lang = 'mn' | 'en';
const WORDS: Record<Lang, Words> = { mn, en };
const KEPT = 'ubgolf.console.lang';

let lang: Lang = 'mn';
try {
  if (typeof localStorage !== 'undefined' && localStorage.getItem(KEPT) === 'en') lang = 'en';
} catch { /* no storage: Mongolian */ }

export const getLang = (): Lang => lang;
export function setLang(next: Lang) {
  lang = next;
  try { localStorage.setItem(KEPT, next); } catch { /* not kept */ }
}

/** The words for `key` in the language chosen, `{name}`-style places filled in. */
export function t(key: Key, vars: Record<string, string | number> = {}): string {
  return WORDS[lang][key].replace(/\{(\w+)\}/g, (all, k: string) => (k in vars ? String(vars[k]) : all));
}
export type T = typeof t;
export const wordsOf = (l: Lang) => WORDS[l];
