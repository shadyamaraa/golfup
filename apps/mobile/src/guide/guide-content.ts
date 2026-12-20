// «Заавар» — how the app is used, a topic at a time (the owner's ask of
// 2026-12-20: an in-app "how it works"). Each topic: its name, a line on what
// it is for, the steps in the order they are done, and where the app does it.
//
// The steps name the app's own buttons and rows by the words they carry on
// the screen (the i18n keys beside them): a button renamed there is renamed
// here too. test/guide.test.ts holds the two together.
//
// Pure: nothing here reads a clock, a phone or the database.
import { MARK } from '../i18n/marks.ts';

export type GuideLang = 'mn' | 'en';
type Words = Record<GuideLang, string>;

export type GuideTopicId =
  | 'book' | 'create' | 'join' | 'score' | 'tournaments' | 'food' | 'coach' | 'handicap' | 'notices';

export type GuideTopic = {
  id: GuideTopicId;
  title: Words;
  lead: Words;
  steps: Words[];
  /** Where the app does it, when it is one place a member can open as it is; none for what needs a game of their own first. */
  go: string | null;
};

export const GUIDE: readonly GuideTopic[] = [
  {
    id: 'book',
    title: { mn: 'Слот захиалах', en: 'Book a tee time' },
    lead: {
      mn: 'Клубын сул слотыг Нүүрээс шууд сонгоод тоглолтоо үүсгэнэ.',
      en: 'Pick a free time at the club straight from Home and make your game.',
    },
    steps: [
      { mn: '«Нүүр»-ийн «Слот захиалах» хэсгээс талбай, өдөр, 18 эсвэл 9 нүхээ сонгоно.', en: 'In «Book a tee time» on «Home», choose the course, the day and 18 or 9 holes.' },
      { mn: 'Сул слотоо дарна. Тоглолт үүсгэх хуудас тэр слоттойгоо нээгдэнэ.', en: 'Tap a free time. Making a game opens with that time in it.' },
      { mn: 'Хэлбэр, тоглогчдоо сонгоод «Үргэлжлүүлэх».', en: 'Choose the format and players, then «Continue».' },
      { mn: '«Тоглолт үүсгэх» дарахад слот клубт захиалагдана. Төлбөрөө clubhouse дээр төлнө.', en: '«Create game» books the time at the club. You pay at the clubhouse.' },
    ],
    go: '/',
  },
  {
    id: 'create',
    title: { mn: 'Тоглолт үүсгэх', en: 'Make a game' },
    lead: {
      mn: 'Гурван алхамтай: хаана, хэзээ; хэлбэр, тоглогчид; шалгаад үүсгэх.',
      en: 'Three steps: where and when; format and players; check and create.',
    },
    steps: [
      { mn: 'Доод цэсний «+» товчийг дарна.', en: 'Tap «+» in the bottom bar.' },
      { mn: '1-р алхам «Хаана, хэзээ»: байршил, огноо, цагаа сонгоно. Апп-аар захиалдаг талбайд tee time-аа энд сонгоно.', en: 'Step 1 «Where and when»: the place, date and time. Where the club books by the app, pick the tee time here.' },
      { mn: '2-р алхам «Хэлбэр, тоглогчид»: Stroke play, Match play гэх мэт хэлбэр, тоглогчдын тоо, хэнд харагдахыг сонгоно.', en: 'Step 2 «Format and players»: Stroke play, Match play and the rest, how many play, and who sees the game.' },
      { mn: '3-р алхам «Шалгаад үүсгэх»: бүгдийг шалгаад «Тоглолт үүсгэх».', en: 'Step 3 «Check and create»: check it all, then «Create game».' },
    ],
    go: '/new-game',
  },
  {
    id: 'join',
    title: { mn: 'Тоглолтод нэгдэх', en: 'Join a game' },
    lead: {
      mn: 'Бусдын үүсгэсэн тоглолтод нэгдэж, урилгад хариулна.',
      en: 'Join a game someone else made, or answer an invitation.',
    },
    steps: [
      { mn: '«Тоглох» табаас тоглолтоо олоод нээнэ.', en: 'Find the game in the «Play» tab and open it.' },
      { mn: '«Нэгдэх» дарна. Дүүрсэн тоглолтод хүлээлгийн жагсаалтад орно.', en: 'Tap «Join». A full game puts you on its waiting list.' },
      { mn: 'Tee time захиалсан тоглолтод нэгдэхэд өөрийн суудлын үнийг харж баталгаажуулна.', en: 'For a game with a booked tee time, you see what your seat costs and confirm.' },
      { mn: 'Урилга «Нүүр» болон «Мэдэгдэл»-д ирнэ: «Нэгдэх» эсвэл «Татгалзах».', en: 'Invitations come to «Home» and «Notifications»: «Join» or «Decline».' },
    ],
    go: '/play',
  },
  {
    id: 'score',
    title: { mn: 'Оноо оруулах', en: 'Enter scores' },
    lead: {
      mn: 'Тоглолтын өдөр нүх бүрийн цохилтоо утсаараа оруулна.',
      en: 'On the day, enter each hole\'s strokes on your phone.',
    },
    steps: [
      { mn: 'Тоглолтынхоо хуудсыг нээгээд флайтынхаа «Оноо оруулах»-ыг дарна.', en: 'Open your game and tap «Enter score» on your flight.' },
      { mn: 'Нүх бүрт цохилтын тоог сонгоно. Флайтын бусад тоглогчийнхыг ч оруулж болно.', en: 'Choose the strokes for each hole. You can enter your flight\'s other players too.' },
      { mn: 'Нүхний нэрийн доорх «2D», «3D» нь тухайн нүхийг газрын зураг дээр, тоглолтын tee-ээс хэмжиж харуулна.', en: '«2D» and «3D» under the hole\'s name show it on the course map, measured from the game\'s tee.' },
      { mn: 'Дууссаны дараа «Хуваалцах», «Зураг хуваалцах»-аар дүнгээ зураг болгон хуваалцана.', en: 'When it is over, «Share» and «Share the picture» send the result as a picture.' },
    ],
    go: null,
  },
  {
    id: 'tournaments',
    title: { mn: 'Тэмцээн', en: 'Tournaments' },
    lead: {
      mn: 'Тэмцээний самбар, флайт, тоглогчийн картыг шууд харна.',
      en: 'Follow a tournament\'s board, flights and players\' cards live.',
    },
    steps: [
      { mn: '«Тоглох» табын «Тэмцээн» хэсгийг нээнэ.', en: 'Open «Tournaments» in the «Play» tab.' },
      { mn: 'Тэмцээнээ сонгоод самбар, флайтууд, тоглогчийн картыг үзнэ.', en: 'Pick the tournament to see its board, flights and players\' cards.' },
      { mn: '«Мэдэгдэл авах» дарвал шинэ дүн гарахад мэдэгдэл ирнэ.', en: '«Get notifications» sends you a notice when new results are in.' },
      { mn: 'Дүнг «Хуваалцах», «Зураг хуваалцах»-аар зураг болгон хуваалцана.', en: '«Share» and «Share the picture» send the results as a picture.' },
    ],
    go: '/play',
  },
  {
    id: 'food',
    title: { mn: 'Хоол захиалах', en: 'Order food' },
    lead: {
      mn: 'Ресторанаас хоол захиалж, ширээ эсвэл талбай руугаа авахуулна.',
      en: 'Order from the restaurant to your table or out on the course.',
    },
    steps: [
      { mn: '«Бусад» табын «Хоолны цэс»-ийг нээнэ.', en: 'Open «Menu» in the «More» tab.' },
      { mn: 'Хоолоо сагсанд нэмээд сагсаа нээнэ.', en: 'Add dishes to the basket, then open it.' },
      { mn: 'Хаана авахаа сонгоод «Захиалах» дарна.', en: 'Choose where it should come, then tap «Place order».' },
      { mn: 'Явцыг «Миний захиалга»-аас харна.', en: 'Follow it in «My Orders».' },
    ],
    go: '/menu',
  },
  {
    id: 'coach',
    title: { mn: 'Дасгалжуулагч', en: 'Coaching' },
    lead: {
      mn: 'Багшид хичээл захиалж, сургалтад бүртгүүлнэ.',
      en: 'Book a lesson with a coach, or sign up for a program.',
    },
    steps: [
      { mn: '«Бусад» табын «Дасгалжуулагч»-ийг нээнэ.', en: 'Open «Coaching» in the «More» tab.' },
      { mn: 'Багшаа сонгоод «Хичээл захиалах»: өдөр, цагаа сонгоно.', en: 'Pick a coach and «Book a lesson»: choose the day and time.' },
      { mn: 'Сургалт сонгоод «Сургалтад бүртгүүлэх».', en: 'Or pick a program and «Sign up for the program».' },
      { mn: 'Багш баталгаажуулахад мэдэгдэл ирнэ.', en: 'You get a notice when the coach confirms.' },
    ],
    go: '/club/coaching',
  },
  {
    id: 'handicap',
    title: { mn: `Хандикап ба ${MARK.ghin}`, en: `Handicap and ${MARK.ghin}` },
    lead: {
      mn: `Таны ${MARK.handicapIndex}-ийг ${MARK.ghin}-ээс уншина; апп өөрөө тооцдоггүй.`,
      en: `Your ${MARK.handicapIndex} is read from ${MARK.ghin}; the app does not work one out itself.`,
    },
    steps: [
      { mn: '«Account» табын «Тохиргоо»-г нээнэ.', en: 'Open «Settings» in the «Account» tab.' },
      { mn: `${MARK.ghin} дугаараа оруулаад «Хадгалах».`, en: `Enter your ${MARK.ghin} number and «Save».` },
      { mn: `«Профайл ба хандикап»-аас ${MARK.handicapIndex} болон сүүлийн оноонуудаа харна.`, en: `See your ${MARK.handicapIndex} and latest scores in «Profile and handicap».` },
    ],
    go: '/account/settings',
  },
  {
    id: 'notices',
    title: { mn: 'Мэдэгдэл', en: 'Notices' },
    lead: {
      mn: 'Урилга, tee time, тэмцээний дүн, хичээлийн мэдэгдэл нэг дор.',
      en: 'Invitations, tee times, tournament results and lessons in one place.',
    },
    steps: [
      { mn: '«Account» табын «Мэдэгдэл»-ийг нээнэ. Улаан тоо нь уншаагүй мэдэгдэл.', en: 'Open «Notifications» in the «Account» tab. The red count is how many are unread.' },
      { mn: 'Мэдэгдлийг дарвал түүний тухай хуудас нээгдэнэ.', en: 'Tap a notice to open what it is about.' },
      { mn: 'Уншсан мэдэгдэл хэд хоногийн дараа өөрөө арилна.', en: 'A read notice goes away by itself after a few days.' },
    ],
    go: '/account/notices',
  },
];

export const guideTopic = (id: unknown): GuideTopic | null => GUIDE.find(g => g.id === id) ?? null;
