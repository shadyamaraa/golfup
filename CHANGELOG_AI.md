# CHANGELOG_AI.md

## 2026-12-24 (console: tournaments made and managed there)

- The owner's word of 2026-12-24: do the tournament management on the admin
  console. **«Тэмцээнүүд»** (`#/tournaments`) is V1's admin tab in the
  console: the list with status, home page, delete and bring back; the
  six-step wizard; a tournament's own page (details, players and teams,
  flights or matches, pictures and regulations). See apps/admin/README.md,
  «Tournaments». **REAL writes to `tournaments/`** by an admin.
- A save writes only what the admin changed, never a score. Another admin's
  change made meanwhile comes into the open page; where both changed the same
  thing the page asks whose stays.
- packages/core/src/tournament-setup.js (new): the wizard's defaults, gates
  and record, and the draw, moved out of src/tournament-wizard.js and
  src/strokeplay-admin.js, which import them. V1's admin tab stays as it was:
  built from main and from this branch and walked side by side on the
  emulator, five of the six types made and every kind of draw, the stored
  records are equal.
- The menu's «Тэмцээнүүд» opens the page in place of V1's tab; the home
  page's «Тэмцээн үүсгэх» opens the wizard.
- No database rule, function, workflow or package changed. Tests:
  scripts/test-tournament-setup.mjs, apps/admin/test/tournaments.test.ts,
  tournament-draft.test.ts.
- Not brought over: V1's «HCP — WHS индексээс» button (an HCP is typed in).

## 2026-12-24 (V2 app: the dark look — step 97)

- The owner's word of 2026-12-24 (the profile and language rest). The app
  follows the phone's light or dark setting (app.json userInterfaceStyle
  automatic; expo-system-ui ~58.0.7 so Android passes it on). The setting
  is read when the app opens: styles are made once, so a change shows the
  next time the app is opened.
- src/theme/tokens.ts: lightColor (the brand's, as before) and a dark set
  with the same names; new `navyInk` (navy as words, icons and outlines on
  a tile: the same navy in the light look, light blue in the dark). Screens
  now use `tile` for a surface where they wrote `white`, and `navyInk` for
  navy that is not a ground; white chips and navy words on the navy header
  stay. Nothing changes in the light look. The results picture (and the
  pictures made from it) keeps the light colours. `touch` moved to
  theme/sizes.ts so a model tested outside the phone needs no React Native.
- test/dark-look.test.ts.

## 2026-12-24 (V2 app: Korean — step 96)

- The owner's word of 2026-12-24 ("hel zergiig ehlvvl"). Account → «Хэл»
  has 한국어 beside Монгол and English (code 'ko'; V1 calls its Korean
  'kr', and the two keep their choices apart). apps/mobile
  src/i18n/ko.ts has every word of the app: where V1 says the same English
  words its Korean is taken as it is (567), the rest is new (755). A Korean
  speaker should read it over. Trademarks are kept as written.
- Dates in Korean (5월 19일 · 수요일, 일 5/16, 5월 8–9일, 2026년 5월 14일,
  2일차). What the app keeps in two languages only (the guide, countries'
  names, dishes' English names, banks) shows in English (contentLang()).
- test/lang.test.ts: every Korean word is there and has the English one's
  blanks; t() and the dates in Korean.

## 2026-12-24 (V2 app: the member's picture — step 95)

- The owner's word of 2026-12-24 ("vldsen profile ... ehlvvl"). Account:
  the member's square opens «Профайл зураг»: choose a picture on the phone
  (cut to its middle square, 256 px JPEG, as V1's fileToAvatarDataURL) or
  remove it. Kept at users/{id}/avatar, where V1 keeps it and reads it. The
  picture shows on Account and on the member's own profile page.
- packages/core avatar.js (avatarOf reads a picture soundly: an image data
  address of JPEG, PNG or WebP up to 200 000 characters, or https; an emoji
  is no picture; squareCrop). The session's member carries `avatar`.
  apps/mobile data/avatar.ts (pickAvatar, saveAvatar), ui/avatar.tsx.

## 2026-12-24 (V2 app: sign up from the app, delete one's own account — step 94)

- The owner's word of 2026-12-24 ("bvrtgeliig bas ehlvvl"; their card of
  2026-12-20: anyone may sign up and use the app at once). The sign-in
  screen has «Шинээр бүртгүүлэх»: first name, last name and a Mongolian
  number, then the same SMS to 144773 as signing in. Once it has arrived
  the server writes the member (users/{id} and userPrivate/{id}, as V1's
  «add member» does; role user, signedUpFrom app) and signs them in to the
  welcome steps. A number that is already a member's is told to sign in; a
  sign-in with a number no one has is pointed at sign-up.
- Account: «Бүртгэлээ устгах» (the App Store asks it of an app one can sign
  up in). Refused while the member is in, waits for or made a game still to
  come, and for staff. Deletes users, userPrivate, userSecrets, ghin,
  ghinScores, follows, followers, notifications and the sign-in identity;
  games and tournaments already played keep the name.
- Review fixes: two sign-ups of one phone verified at once make one member
  (signUpPhones/{phone}, claimed in a transaction before the member is
  written; server only, no rule names it; a claim that made no member ten
  minutes ago gives way). Deleting is also refused while a lesson is to come
  or a program request stands (IN_LESSON), so no coach's slot is left booked
  for no one.
- functions/sign-up.js (signUpStart, signUpCheck, deleteAccount; the ticket
  signs the session, the new id, the phone and the name; a second poll makes
  no second member). New functions: the owner deploys functions. No rules
  change (the Admin SDK writes).
- Tests: scripts/test-sign-up.mjs (12), in test:mp.

## 2026-12-23 (the hole's map on Forest City Classic)

- The owner's word of 2026-12-23 («the same on the other Forest»):
  `COURSE_MAPS` in packages/core/src/course-map.js names Forest City Classic,
  `?course=forestclassic` on the same map page, as Legacy: the tees, the
  distances, the marking of shots, «Holed» and the recap, in V1 and the V2
  app; 2D only. Tests in scripts/test-course-map.mjs, docs/course-map.md.
  **To be merged only after the map's site is published with
  golfup-course-map PR #29**: before it the site has no data for the course.

## 2026-12-23 (V1: a shot at a time on the map, and «Holed»)

- The owner's word of 2026-12-23: it was not clear how to keep one shot and
  then the next, and a «Holed» button was wanted. On the map each shot is now
  kept as it is marked, the panel names the next one, and «⛳ Holed» makes
  the shots the hole's strokes and plays the recap (golfup-course-map v37).
- Before «Holed» the hole has no strokes of its own from the map, so a hole
  half played is not on the board as a 1 or a 2.
- packages/core game-shots.js: `shotsHoled`; src/game-score.js `writeShots`;
  src/course-map.js sends `live` and `holed`. Either side can go live first.

## 2026-12-23 (V1: «Зөвхөн өөрийн оноо», and no other names on the map)

- The owner's word of 2026-12-23: with their own score alone chosen, a member
  need not record the others' shots, so the others' names go from the map.
- V1's casual scorer has the V2 app's choice under the map buttons, on a
  course with a map: «Зөвхөн өөрийн оноо» / «Бүх тоглогчийн оноо»
  (games/{id}/ownScore, `store.saveGameOwnScore`, `ownScoreHTML`). On the
  map only the member is left; the others' totals are still entered below.
- A hole's shots and the strokes they make are saved in one write (Codex's
  finding on #226): offline, neither waits for the other.
- i18n: smAsk, smOwn, smAll, smOwnNote. Tests: scripts/test-course-map.mjs.

## 2026-12-23 (V1: strokes and shots entered on the hole's map)

- The owner's word of 2026-12-23: on the map, pick the hole and the player,
  enter the hole's strokes there in small, mark and keep the shots, and see
  them played back. V1's casual scorer now opens the map with a row over it:
  ‹ hole ›, the players the viewer may mark, − n +, and «📍 Цохилт».
- src/course-map.js: `openCourseMap(url, title, score)`, `mapScoreHTML`,
  `hostedMapUrl`, `refreshCourseMap`; the map is told the hole by message
  (docs/course-map.md, «Scoring on the map»). src/game-score.js: `openMap`,
  `writeShots`. src/store.js: `saveGameShotsHole` (games/{id}/shots, the
  path the V2 app writes). The map opens measuring from the game's tee.
- Works with the map page published today too: strokes and holes, without
  the marking button until golfup-course-map v35 is published.
- Tests: scripts/test-course-map.mjs (+3).

## 2026-12-22 (Sky Resort: a flight on a tee time of its own — step 93)

- The owner's word of 2026-12-22 ("za 2uulang ni hii"): at the club's own
  course the organiser adds a flight on a free tee time of the same day for
  players from the waiting list («+ Флайт нэмэх»). That flight is booked
  with the club on its own (game.flightBookings, keyed «f2»…) and each
  player pays their own seat on it. A booking the club refuses adds no
  flight. The last player leaving such a flight gives its tee time back.
- packages/core flight-booking.js; syncBooking per flight; deleteGame
  cancels every booking; addBookedFlight. functions: optional `flight` for
  syncBookingPlayers and cancelGameBooking (owner deploys functions).
- Review fixes: an emptied flight comes off the game in one write that
  finds it still empty, its booking kept aside (releasedBookings, «r…»)
  until the club has cancelled it, so nobody is seated on a tee time being
  given back. V1's edit lays flights out again only when their size
  changed, and refuses a new size while flights hold tee times of their
  own (i18n flightSizeLocked). V1's seat line and QPay read the player's
  own flight's booking (store saveBookingQuote / markBookingPaid /
  markBookingUnpaid take a flight).
- Tests: scripts/test-flight-booking.mjs (27).

## 2026-12-22 (own score, shots marked on the map — step 92)

- The owner's word of 2026-12-22: when score entry opens, a player chooses
  «Зөвхөн өөрийн оноо» or «Бүх тоглогчийн оноо» (asked once a phone, only
  where others in the flight could mark them). Own score locks the player's
  row: `games/{id}/ownScore/{playerId}` (ms), read by core
  `ownScoreOf`; `canScoreGamePlayer` then lets only the player mark it — V1's
  scorer reads the same rule once deployed. The player takes it off by
  choosing again; the game's creator or an official may unlock it
  (`canReleaseOwnScore`, «Түгжээ нээх»). Strokes entered before stay. Not in
  scramble or foursome (one ball a team). The player still enters the
  others' totals with +/− (owner's card).
- Where the course has a map, «Цохилт тэмдэглэх» opens it at `?mark`
  (golfup-course-map mark.js): each shot's spot by a tap or the phone's
  position; «Хадгалах» sends `{ type: 'ubgolf-shots', v: 1, hole, shots }`
  to the app (WebView onMessage; a browser frame's message, its own site
  only), read by core `readShotsMessage`, kept at
  `games/{id}/shots/{playerId}/{hole}` and setting the hole's strokes to
  the number of shots (an empty list leaves the strokes alone).
- V1 `store.saveGame` leaves `shots` and `ownScore` alone; `soundGame` tidies
  both. Tests: scripts/test-game-shots.mjs, app score-model tests.

## 2026-12-22 (V2 console: «Цаг захиалга» shows every course's day together)

- **`apps/admin`: the tee times of a day, all courses in one list.** The page
  opened on one course and the others had to be picked one by one. Now the
  day's games at every course stand together in tee order, each with its
  course, a course the app's list does not know included; «Талбай» narrows
  the page to one. The course of a new tee time is chosen in the form, which
  opens on the course the page is narrowed to, or on the club's own. The
  club's free tee times (Sky's alone) show with all courses and with Sky.
- The page no longer remembers a course between visits.
- No write, rule, function or shared package changed.
- Checked: `npm run build` (root and `apps/admin`) and `npm test` in
  `apps/admin` (243 pass); in a browser on the database emulator with
  made-up data at 1440, 1100 and 390 px: 12 checks (the joint list, the
  narrowing, the form's course, a cancel that touches its own game alone).

### Risk
Low. What is booked, saved and cancelled is as it was.

## 2026-12-22 (V2 console: the home page as a control panel, the menu by priority)

- **`apps/admin`: an admin's home is a control panel.** Four numbers
  (today's games, the games of the seven days from today, the members, the
  members on hold), the ways to what is done most (book a tee time, find a
  member, the bookings report, add news, set pins), today's games in the
  order they tee off, the week by day, and the members on hold by name.
  Worked out in `src/model/home.ts` from what «Хуваарь» and «Гишүүд, эрх»
  already count; read through `src/data/bookings.ts` (the games at every
  change, the members once). Nothing is written. A marshal and a club's
  staff keep their pages as tiles.
- **The admin's menu goes by what the work is about, the most used first:**
  «Захиалга» (tee times, schedule, bookings report, tournaments on V1),
  «Гишүүд», «Кэдди», «Талбай», «Контент» (news, ranking), and last «Бусад»,
  folded until pressed or until one of its pages is open: statistics, the
  food menu (its menu word is now «Хоолны меню»), the kitchen's screen and
  MTBogd on V1. No page, address or right changed; a marshal's and a caddie
  master's menus are as they were.
- Checked: `npm run build` and `npm test` in `apps/admin` (238 pass, 3 new
  in `test/home.test.ts`, the admin menu test rewritten); in a browser on
  the database emulator with made-up data at 1440, 1100 and 390 px: the
  numbers against the seed, the fold opening on its own page and shutting
  elsewhere, the quick action's address, no table cut.

### Risk
Low. The home page now reads games/ and users/ whole for an admin, as
«Захиалгын тайлан» does. Not looked at on a real tablet or phone.

## 2026-12-16 (V2 console: desk-sized controls on every page; «Мэдээ», the banner beside its fields)

### Tool
Claude Code

### Branch
claude/project-thread-ewf3ta

### Changed Files
- `apps/admin/src/styles.css`
- `apps/admin/src/pages/news.tsx`
- `apps/admin/src/model/list.ts`, `src/ui/list.tsx`, `src/ui/dialog.tsx`, `test/list.test.ts` (new)
- `apps/admin/src/ui/shell.tsx`, `src/i18n.ts`, and the pages `food-menu`, `members`, `stats`, `staff`, `caddie-roster`, `ranking`
- `CHANGELOG_AI.md`

### Summary
The owner found the console phone-like. The shared styles now size every page for a mouse and a keyboard: three sizes in `:root` (`--ctl` 36px for a control, `--ctl-sm` 30px for a button in a row or a chip, `--cell` 7px for a table cell) replace the 44 to 56px touch targets, and `@media (pointer: coarse)` puts the touch sizes back for a finger, so a phone or tablet keeps its targets. Tables have a shaded header and a hover on a row; the menu is 224px; a side panel 400px. «Pin» keeps its own large targets (it is used outdoors). On «Мэдээ» the sponsor banner stands beside its fields instead of in one narrow column, and a picture's address or uploaded file shares a line with the upload button (also in an item's form). No behaviour, data module, rule or word changed.

Second part, at the owner's word. Lists: a column head orders its list when pressed (up, down, the page's own order; `model/list.ts`: `sortedBy`, `nextSort`; `ui/list.tsx`: `SortTh`, `useSort`) on «Мэдээ», «Гишүүд, эрх», «Статистик», «Клубын ажилтан», «Кэддигийн жагсаалт»; a search field (`found`) on «Мэдээ», «Меню» and «Чансаа». Neither changes what is stored. Forms that add or edit one record open in a window at the middle of the page (`ui/dialog.tsx`: the page behind is dimmed and cannot be pressed, Escape closes it unless a save is on its way, Tab stays inside, a press outside does not close it): a news item (fields beside the preview), a dish, a club's staff, a caddie. The panels that work with the list beside them stay at the side: a member's role, a tee time's form and game, a caddie's assignment. The menu's rows have small pictures drawn in `ui/shell.tsx`. Two new words in both languages: `findInList`, `nothingFound`.

Third part: the home page lists every page of the member's role as tiles under the menu's groups (`pages/home.tsx`), in place of two bulleted lists of links; main merged in (step 51 of the app).

Fourth part, the owner's choice by card («Desktop zagvaryg güitseekh»): cards stand beside each other where the page has room (`.wide-cols`; `.lead` gives a list the larger share): on «Цаг захиалга» the day's games and the club's free tee times, on «Хуваарь» the games and the tournaments, on «Статистик» the places and the players, on «Чансаа» a chosen file and the present ranking. With a panel open or a narrow window they stand one under the other as before. On «Цаг захиалга» the day's buttons and «Өөр өдөр» share a line (`.daybar`). Markup wrappers only in `tee-times.tsx`, `schedule.tsx`, `stats.tsx`, `ranking.tsx`.

### Verification
`npm run build` and `npm test` in `apps/admin` (224 pass, 5 new in `test/list.test.ts`). The second part in a browser on the same emulator: search and sort on «Мэдээ», Tab kept inside the window, Escape closing it with the keyboard back on «Мэдээ нэмэх», the four windows, the phone. Every page pictured before and after at 1440px on a local database emulator with made-up data; side panels of «Мэдээ», «Гишүүд, эрх», «Цаг захиалга», «Меню»; «Мэдээ» at 1100px and on an emulated phone.

### Risk
Low to medium. Styles only, but they touch every console page; not looked at on a real tablet.

## 2026-12-22 (console: a game's players changed from the bookings report; any minute in «Цаг захиалга»)

- The owner's word of 2026-12-22 ("zaswariig bas endee hiimeer baina"): the
  game panel of «Захиалгын тайлан» lets an admin add a member to a flight,
  remove a player, move one between flights or off the waiting list, add a
  flight or drop the empty last one. REAL writes, by the app organiser's
  rules (packages/core game-manage, unchanged): apps/admin
  src/data/game-changes.ts, src/model/game-changes.ts, RosterTools in
  src/pages/tee-game.tsx (the panel stays read only in «Цаг захиалга»),
  i18n ge…, styles .gv-tools…; test/game-changes.test.ts. A booked tee time
  at the club is sent the players again. Day, time and course: not yet.
- The owner's "za 2uulang ni hii" (project chat): the console's «Цаг
  захиалга» form offers every minute 00–59 (model/tee-times.ts EVERY_MINUTE,
  isClockTime), as V1 and the app do; core's CREATE_MINUTES is untouched.

## 2026-12-22 (green fee as information: Forest City, Horizon Hills)

- The owner's word of 2026-12-22 («info only»): Forest City (both courses)
  400 RM weekday, 500 RM weekend; Horizon Hills 290 RM weekday (no weekend
  price given, none shown). `fees` on the course in packages/core
  `courses.js`, read by `courseFees` / `courseFeeText`. Shown as one line of
  text and nothing else (no payment, total or booking): V1's create form
  under the course picker and a game's page; the app's create wizard step 1
  and a game's page. i18n: feeInfo, feeWeekday, feeWeekend (V1 mn/en/ko, app
  mn/en). Test in scripts/test-course-handicaps.mjs.

## 2026-12-22 (console: «Захиалгын тайлан» follows bookings live)

- The owner's word of 2026-12-22 ("auto sync hiideg bolgoyoo"): the bookings
  report watches games/ (src/data/bookings.ts: watchBookings, onValue) where
  it read it once; the table changes as a booking is made, changed or
  cancelled. users/ is read once a watch; «Шинэчлэх» starts it again. i18n
  bkLive. Read only still.
- The owner's words of the same day: Excel by person («Хүн бүрээр Excel»: a
  sheet a person; a person's own file from their list; the whole file gets a
  second sheet, every seat a line: personCells, listCells, fileWord), and a
  game's details in the console where the list opened the site
  («Дэлгэрэнгүй» opens «Цаг захиалга»'s read-only GamePanel beside the page).

## 2026-12-22 (console: «Захиалгын тайлан», bookings by person and day)

- The owner's word of 2026-12-22 (a sheet: a row per person, a column per
  day, totals): a new admin page in apps/admin, `#/bookings` in «Клубхаус».
  A range of days (92 at most), a course, a name search; a cell is the games
  a person has a seat in that day; weekends tinted; a name opens that
  person's games. «Excel татах» (.xlsx) and «Хуулах» (tab-separated, for a
  sheet laid out already). Read only (games/, users/). Files:
  src/model/bookings.ts, src/data/bookings.ts, src/pages/bookings.tsx,
  test/bookings.test.ts; plain additions to menu.ts, app.tsx, i18n.ts (bk…),
  styles.css (.bk…), test/menu.test.ts, README. No rules, functions or
  workflow change.

## 2026-12-22 (the hole's map on Forest City Legacy)

- The owner's word of 2026-12-22 (one template and one theme; the player's
  tee and shots are to work the same, courses are only added on top):
  `COURSE_MAPS` in packages/core/src/course-map.js names Forest City Legacy,
  `?course=forestlegacy` on the same map page, so the hole's map, the game's
  tee and the marking of shots are there as on Mt. Bogd, in V1 and the V2 app.
  2D only: a course whose ground has not been measured has no «3D» button
  (`terrain` in `COURSE_MAPS`, `courseMapHas3d`; the owner's word, same day).
  A developer's own map on localhost keeps the course. Tests in
  scripts/test-course-map.mjs, docs/course-map.md. **To be merged only after
  the map's site is published with golfup-course-map PR #26**: the page
  before it ignores `course` and would show Mt. Bogd's hole.

## 2026-12-21 (V1 web: any minute in the clock — step 91)

- The owner's word of 2026-12-21 ("minute 1-60"): V1's create and edit forms
  offer every minute 00–59, not the tens only. Then ("zugeer scroll hiideg
  eswel garaar bichdeg"): the clock window (create and edit) is a typed field
  («0907», «9:07», «7:5»; a time the form does not offer is refused in red)
  over two columns that scroll, hours and minutes, kept in step; «Болсон ·
  09:07» takes it, Enter too. i18n clockType, clockScroll, clockBad, clockDone.
  The app's own clock is PR #215; the console's tee-times list is unchanged.

## 2026-12-21 (V1 web: flights like the V2 app — step 90)

- The owner's word of 2026-12-21: the flight features of the V2 app on the
  web too. Create form: «Флайтын тоо» 1–8 (`flightCountChoices`; hidden at
  the club's own course, where a tee time is one flight), written as
  `flightCount` (`flightsAsked`). Game page, for the organiser or an admin
  while the roster is open (`canManageRoster`): a ⇅ button on each seated and
  waiting player opens «Шилжүүлэх»: a flight with a free seat takes them, a
  full one offers «Солих: {name}» (`moveVerdict`, swapId); «+ Флайт нэмэх» and
  «Сүүлийн хоосон флайтыг хасах» under the flights (`flightsVerdict`, never at
  the club's course). «+ Нэмэх» on a flight picks as many members as it has
  free seats and saves once. Flight cards read «{n}-р флайт». Rules are
  packages/core/src/game-manage.js, shared with the app. i18n flight*, addN,
  addedN, addPickMany, addToFlight (mn, en; kr in part).

## 2026-12-21 (V1 notices: mark all read, delete all)

- The owner's word of 2026-12-21: V1's home «Мэдэгдлүүд» list gets two buttons
  above the rows: «Бүгдийг уншсан» writes `readAt` on every unread notice (the
  field the mobile app writes; a transaction that never makes a record, so no
  push is sent), and «Бүгдийг устгах» removes the member's whole
  notifications/{id} after a confirm. A read row stays, dimmed; the bell and
  the list's badge count unread rows only. store.js markNotificationsRead,
  deleteAllNotifications; i18n markAllRead, deleteAllNotifs,
  confirmDeleteAllNotifs, notifBulkFailed (mn, en, ko).

## 2026-12-21 (V2 game page: add several players at once — step 89)

- The owner's word of 2026-12-21: «Нэмэх» on a flight lets the organiser tick
  as many members as the flight has free seats, and adds them in one press
  («{n} хүн нэмэх»). They are added one after another, each to the game as the
  last left it (`addToFlight`, the same rule and club sync as one add); should
  one not be seated, those before stay and the message names who was not.
  `PlayersSheet` takes `most`. i18n addHintMany, addN.

## 2026-12-21 (V2 «Тоглох» › «Тэмцээн»: each tournament its own card — step 87)

- The owner's word of 2026-12-21: the tournaments did not look like the new
  design. The list now looks like the games half: a block's title on the
  ground, each tournament its own lifted card with its mark's colour down the
  edge (red live, accent sign-up open, navy soon, grey final), the name in
  the display face, a press pressed in; a year's button is a white chip.
  What a row says is unchanged.

## 2026-12-21 (V2 Home: the weather where the member is — step 86)

- The owner's word of 2026-12-21: Home's weather is of the place the phone is
  at. `data/where.ts` (new package `expo-location`) asks the phone's leave once
  per phone, reads the place coarsely and keeps it half an hour; the forecast
  is asked there (`getForecastAt`, the place's own clock, `timezone=auto`).
  The place is named by a course within 3 km (the next game's course first,
  where two share one ground), else the town the phone names, else «Таны
  байршил». No leave, or no answer: the weather of the next game's course or
  the club's, as before. iOS's location text now names the weather too.
- Tests: home-weather (herePlace), app 1,359.

## 2026-12-21 (V2 «Тоглох»: a game card names who plays — step 85)

- The owner's word of 2026-12-21: the game cards on the «Тоглох» tab show the
  players as Home's next-game card does: initials, given names and the seats
  taken; a press on that line opens each flight's players with their HCP and
  the open seats (a press elsewhere on the card still opens the game).
  `HeroRoster` takes `tone="light"` for a white card (5 rings, not 8);
  `gameRow` carries `roster` (home-model `heroRoster`). The seat dots go.
- Tests: list-model (roster, own flight first), app 1,358.

## 2026-12-21 (sponsor logo keeps its transparency — step 84)

- The console stored every upload as JPEG, so a logo's see-through corners
  came out black on the «Presented by» bar. Logo uploads are now PNG (at most
  600 px wide, `pictureFromFile(file, widest, see)`), drawn straight on the
  navy bar; a new `sponsor/brand.onWhite` («Цагаан дэвсгэр дээр харуулах»)
  puts a dark logo on a white chip, in the app's bar and loading page and in
  the console's preview. Commit 08a1d9f; console 221, app 1,357 tests.
- A logo uploaded before this must be uploaded again.

## 2026-12-21 (V2 Home: the Handicap Index® once, under the name — step 83)

- The owner's word of 2026-12-21: the Handicap Index® tile (the index and the
  scores it is worked out from) moves from the bottom of Home to right under
  the member's name, above «Тоглолт үүсгэх»; the small HI line under the name
  goes, so it shows once. «…» while GHIN® is read. Same rule for who sees it
  (`seesHandicapIndex`, GHIN_STAGE).

## 2026-12-21 (flights: V1's web reads the flights set, a player swaps flights — step 82)

- **V1 web** (`src/app.js`): the empty flights a V2 organiser set
  (`flightCount`) are drawn on the game page and the edit page, counted in
  the seat totals of Home, the next game and the list, and can be added to
  («+ Нэмэх» on an empty flight no longer says the group is full). Reaches
  ubgolf.club only with a `[deploy]` merge.
- **Swap** (`packages/core/src/game-manage.js`, `moveVerdict` / `movePlayer`
  `swapId`): a seated player goes to a full flight in exchange for one of its
  players; both keep their seats, so a booked tee time is told nothing. The
  app's «Өөр флайт руу шилжүүлэх» lists a full flight's players as «Солих: …».
- Tests: `apps/mobile/test/flights.test.ts` (swap), app 1,356, root 1,772.

## 2026-12-21 (V2 app: brand bar, loading page, thin banners — step 81)

- **What** (the owner's word of 2026-12-21, after GHIN's app): UB Golf's logo
  at the top left of every signed-in page and «Presented by» with the
  sponsor's logo at the top right; the same on a loading page; thin sponsor
  banners between a page's blocks, rounded like every card.
- **Record**: `sponsor/brand: { name, logoUrl }`. The console's banner save
  and delete keep it (`sponsorRecord(d, seen)`, `sponsorCleared`); V1 never
  reads it. The `sponsor` node's rules are open already: no rules change.
- **Console**: «Мэдээ» gets a «Presented by» card (name + logo, preview).
- **App**: `ui/brand-bar.tsx` (`BrandBar`, `WithBrandBar`, `LoadingScreen`),
  `data/use-sponsor.ts` (one live read for the app), `brandOf` in
  `home/banner-model.ts`, `PageBanner` in `home/home-banner.tsx` on Play,
  Club and Account. The bar takes the status bar room; pages under it get a
  top inset of 0. Logos: V1's `public/logo-cream.svg` / `logo-v-cream.svg`
  copied into `ui/logo-svg.ts`.
- **Tests**: mobile banner-model +2, admin news +2.

## 2026-12-21 (V2 app: several flights in one game off Sky Resort — step 80)

- **What** (the owner's word of 2026-12-21): on a course whose tee times are
  synced through the club's API (Sky Resort) the slot's rules stand — one tee
  time is one flight, each player pays for their own seat. Elsewhere the
  organiser says how many flights a game has, and moves players between
  them, adds and removes them.
- **Record**: `flightCount` on the game (only when above one, never at Sky
  Resort). The database keeps no empty list, so the count is what keeps an
  empty flight. `rosterOf` pads to it, `unseatPlayer` keeps those flights,
  `gameSeats` counts their seats, `soundGame` reads it. V1 ignores the field:
  a game it touches keeps only its non-empty flights.
- **Wizard** (step 2): «Флайтын тоо» 1–8 off Sky Resort; at Sky Resort a line
  says one tee time is one flight and each player pays their own seat.
- **Game page**: empty flights show with «Нэмэх»; a player's «⋯» has «Өөр
  флайт руу шилжүүлэх» (also off the waiting list); «+ Флайт нэмэх» and
  «Сүүлийн хоосон флайтыг хасах» under the flights (`moveVerdict`,
  `flightsVerdict`, `movePlayer`, `changeFlights` in game-manage.js).
- Editing a game onto Sky Resort drops its `flightCount`.
- Tests: `apps/mobile/test/flights.test.ts`.

## 2026-12-20 (V2 app: booking asked where then when, stats tabs, food only at Sky Resort — steps 77–79)

- **Booking on the home** (step 77, the owner's word: ask "where" and
  "when" apart, our own way): «Хаана тоглох вэ?», «Хэзээ тоглох вэ?», then
  the club's tee times or «Тоглолт үүсгэх». `src/home/home-book-view.tsx`.
- **Stats tabs** (step 78, the owner's word: like GHIN®'s stats, not a
  copy): «Тойм», «Оноо», «Хандикап», «Нүх бүрээр», «Талбай», sliding.
  `courseRows`, `holeRows`, `parAverages` in `src/stats/player-stats.ts`.
- **Food** (step 79, the owner's word): «Хоол захиалах» on a game's page
  and the order's game choice only for games at Sky Resort
  (`foodAtCourse` in `src/food/food-model.ts`).

## 2026-12-20 (V2 app: the member's stats in place of the menu on the home — step 75)

- **What**: the owner said the restaurant's menu is one club's and the home
  must not hang on one club; they chose a «Статистик» link and page. The
  home's third quick link is now «Статистик», opening «Миний статистик»
  (`/account/stats`): rounds, the 18-hole average, the best round, the
  holes' results and the last five rounds, from the member's own games.
  The menu stays in the club's hub.
- **Files**: `apps/mobile/src/stats/player-stats.ts` (new, with
  `test/player-stats.test.ts`), `src/app/(tabs)/account/stats.tsx` (new),
  `src/home/home-extras.tsx`, `src/app/(tabs)/index.tsx`, i18n `stats*`.
- **Players on the next game's card** (the owner's comment the same day:
  show the names as V1 does; a press on the seats opens the card to who
  has joined): initials, given names and seats on one line; a press opens
  each flight's players with the game's handicap and the open seats.
  `src/home/hero-roster.tsx` (new), `heroRoster` in `home-model.ts` (with
  its test), i18n `hero*`.

## 2026-12-20 (V2 app: the home's new order, the card look on every page — step 74)

- **What**: the owner asked (2026-12-20) for the home in this order:
  banners, making a game, the member's games, news; «Заавар» on the home;
  the Handicap Index® beside or under the name; and the new card look,
  which they liked, on the tournament pages and every page it fits. The
  quick links are four (making a game first, on navy; «Заавар»; the menu;
  «Сургалт») and stand with «Слот захиалах» right under the name; the
  member's games and invitations follow; then «Мэдээ», the three newest
  pieces. The index is a pill under the name. Every full-width white
  block with lines over and under it is now a card (`cardBox` in
  `theme/tokens.ts`): the tournaments list, a tournament's page, results,
  flights, a match, a player's card, a scorecard, the ranking and season
  tabs, the profile, the menu's summary, checkout, joining, the guide, a
  game's page, the wizard's review, notices, an order, the club's hub, the
  home's tournaments. What is measured by the phone's width inside a card
  is measured by the card's (`cardWidth`). Score entry, tab bars, bottom
  button bars and long lists stay edge to edge.
- **Cover**: the owner then said (same day) the top is for the sponsor's
  big banner as a cover, not the news. The sponsor's banner is now the
  home's cover (`SponsorCover`, `coverHeight` in `banner-model.ts`); the
  news carousel stands there only when there is no sponsor's banner, and
  the news is listed in «Мэдээ» further down.
- **Files**: `apps/mobile/src/theme/tokens.ts`, `src/app/(tabs)/index.tsx`,
  `src/home/home-extras.tsx`, `src/home/home-tournaments-view.tsx`,
  `src/club/news-line.tsx` (new), `src/app/(tabs)/club/index.tsx`,
  `src/ui/icons.tsx` (`GuideIcon`), i18n `quickCoach`, `hiAddGhin`, and
  the style blocks of the pages named above.

## 2026-12-20 (V2 app: tiles as lifted cards, the next game as a navy card — step 73)

- **What**: the owner said (2026-12-20) the app is "neg l tegsh
  durwuljin" (all the same flat boxes). Every `Tile` is now a card inset
  12 from the edges, 16 round, with a soft shadow; chips and buttons are
  rounder (10); the home's next game is a navy card of its own (big time,
  the course, a dot per seat, a white round button); the quick links have
  round icons; on «Тоглох» a day's game cards stand on the ground, each
  lifted. Shown to the owner as before/after pictures first.
- **Files**: `apps/mobile/src/theme/tokens.ts` (`space.inset`,
  `radius.card`, `radius.chip`, `shadow`), `src/ui/kit.tsx`,
  `src/app/(tabs)/index.tsx`, `src/home/home-extras.tsx`,
  `src/home/home-book-view.tsx`, `src/play/day-games.tsx`,
  `src/app/(tabs)/play/index.tsx`.

## 2026-12-20 (V2 app: the home's booking chooses its course — step 72)

- **What**: the owner asked (2026-12-20) that the home's booking choose
  its course. «Слот захиалах» starts with the courses as chips. The club's
  course works as before (its free tee times, booked by the wizard).
  Another course is not booked through the app: the day and holes are
  chosen and «Тоглолт үүсгэх» opens the wizard on that course and day,
  the time set there.
- **Files**: `apps/mobile/src/home/home-book.ts` (`courseParams`,
  `readCourseParams`), `home-book-view.tsx`, `src/app/new-game.tsx`, i18n
  `homeBookOther`, `test/home-book.test.ts`.

## 2026-12-20 (V2 app: a day's games as a carousel — step 71)

- **What**: the owner asked (2026-12-20) that a day with more than one
  game scroll sideways. On «Тоглох» each game is now a card; a day with
  more than one scrolls its cards sideways and stops on each, with dots
  (or «3/28») under it. Seats are drawn as dots.
- **Files**: `apps/mobile/src/play/day-games.tsx` (new),
  `src/play/list-model.ts` (`seats`, `cardWidth`, `cardAt`),
  `src/app/(tabs)/play/index.tsx`, i18n `cardOf`, `test/list-model.test.ts`.

## 2026-12-20 (V2 app: a private game, invited only — step 70)

- **What**: the owner asked (2026-12-20) for a private game. The create
  wizard (05) and the edit wizard offer a third audience, «Private»: V1's
  own «Зөвхөн урьсан» (`isPrivate: true`), seen only by the invited, the
  players, admins and marshals; the followers get no notice. V1 already
  honours the field, so nothing on the server changes.
- **Files**: `packages/core/src/game-edit.js` (`visibility: 'private'`),
  `apps/mobile/src/create/wizard-model.ts`, `create/steps.tsx`,
  `edit/edit-model.ts`, i18n `visPrivate`, `visPrivateSub`; tests in
  `scripts/test-game-edit.mjs`, `test/edit-model.test.ts`,
  `test/wizard-model.test.ts`.

## 2026-12-20 (V2 app: «слот», «раунд», «хандикап» in Mongolian)

- **What**: the owner asked (2026-12-20) that slot, round and handicap be
  written as golfers say them, not translated: «слот» where the app said
  «цаг» for a club tee-time slot (Home's «Слот захиалах», the wizard's
  picker and its messages), «раунд» where it said «тойрог» for a round
  («2-р раунд», «Шилдэг раунд», «Раундын дүн»), «хандикап» for
  «гандикап». «Тойрог» for a member's circles, «цаг» for a clock time
  and the coach's lesson times are unchanged. English is unchanged.
- **Files**: `apps/mobile/src/i18n/index.ts` (28 Mongolian values),
  `apps/mobile/src/guide/guide-content.ts`, the tests that read those
  words, `apps/mobile/README.md` (quoted words).
- **Checks**: app tests, tsc, lint, Android export.

## 2026-12-20 (V2 app: the first-run setup, a member's country, the phone's country code — step 68)

- **What**: the welcome (21b) is the first of three steps (language,
  country; «Алгасах» on both); the country is written to
  `users/{id}/country` on «Эхлэх». «Улс» in «Тохиргоо». The sign-in has a
  country code before the number; another country's number signs in with
  the password, sent as `+<code><figures>`.
- **Files**: `packages/core/src/countries.js` (new),
  `packages/core/src/member-settings.js` (`country`, rule 5),
  `scripts/test-member-settings.mjs`; `apps/mobile/src/welcome/`
  (`setup-model.ts` new, `welcome-screen.tsx`, `welcome-model.ts`
  comment), `src/ui/country-sheet.tsx` (new), `src/app/sign-in.tsx`,
  `src/settings/settings-model.ts`, `settings-screen.tsx`, i18n, tests
  `countries.test.ts`, `setup-model.test.ts`, `settings-model.test.ts`;
  README, TASKS.md.

## 2026-12-20 (V2 app: «Заавар», how the app is used — step 67)

- **What**: a row «Заавар» on the Account screen (22) opens a guide of
  nine topics (booking, making and joining a game, scores, tournaments,
  food, coaching, handicap, notices): steps in order and «Нээх» to the
  screen that does it. `?topic=<id>` opens one topic.
- **Files**: `apps/mobile/src/guide/guide-content.ts`,
  `apps/mobile/src/app/(tabs)/account/guide.tsx`, the Account screen and
  its stack's comment, i18n (`guide`, `guideDesc`, `guideLead`,
  `guideOpen`), `apps/mobile/test/guide.test.ts`; README, TASKS.md.

## 2026-12-20 (V2 app: no «ТА» on a game's page; the map from the game's tee)

- **What**: a game's page (04) no longer tags the member's own row «ТА»
  (the navy initials say it). The hole's map on a game's score entry (09)
  is asked for the tee the game was set up on (`&tee=<colour>`), which
  the course map reads from v33 (golfup-course-map PR #24). The course
  list's Gold is asked as `yellow`, the map's name of that box (the
  owner's word of 2026-12-20).
- **Files**: `apps/mobile/src/app/(tabs)/play/[id].tsx`,
  `apps/mobile/src/score/score-model.ts`, `packages/core/src/course-map.js`
  (`courseMapTee`, `withMapTee`; V1 does not call them), tests
  `apps/mobile/test/map-tee.test.ts`, `score-model.test.ts`; README, TASKS.md.

## 2026-12-20 (V2 app: the home's order, a tee time from the home)

- **What**: the home (01) leads with the banners, then the member's name
  with the Handicap Index® at its side, then «Миний тоглолтууд» (the next
  game and three more, each marked «Үүсгэсэн», «Нэгдсэн» or «Хүлээлгэд»),
  then a new «Цаг захиалах» tile: seven days, 18 or 9 holes, the club's
  free tee times in a row that slides. A time pressed opens the wizard
  (05) at its second step with the day, the round and that tee time; a
  tee time taken meanwhile is said there. Booking is still the wizard's
  last button.
- **Files**: `apps/mobile/src/home/home-book.ts` (new, with
  `test/home-book.test.ts`), `src/home/home-book-view.tsx` (new),
  `src/app/(tabs)/index.tsx`, `src/app/new-game.tsx`,
  `src/create/steps.tsx`, `src/i18n/index.ts`; README and TASKS.md.
- **Checked**: app tests, tsc, lint; a browser run on stand-in data (801
  checks a language, 0 failed; 12 planted faults caught). Not on a phone.

## 2026-12-18 (V2 app: a picture shared as a story)

- **What**: the share panel of the results (08), of a game's Scorecard (12)
  and of a card of a tournament (07) has two chips over the picture,
  «Пост 4:5» and "Story 9:16". A story is the same picture, 1080 by 1920,
  between two bands of navy that keep it clear of a story's own buttons.
  The shape chosen last is kept while the app runs.
- **Files**: `apps/mobile/src/play/results-picture-model.ts` (`STORY`,
  `PictureShape`, `shapeTall`, `previewFit` for either shape),
  `results-picture.tsx` (`PictureFrame`), `use-picture.tsx` (the chips),
  `src/i18n/index.ts` (`tnPicFeed`, `tnPicStory`), tests in
  `test/results-picture-model.test.ts`; `apps/mobile/README.md` («A picture
  as a story (08, 12, 07)»), `TASKS.md`.
- **Checked**: app tests, type check, lint, the Android export; a browser
  run of the panel on the three screens in both languages over stand-in
  data and the phone's own run file; planted faults; the screens of the
  step before compared. Not tried on a phone.

## 2026-12-18 (V2 app: a player's tournament card as a picture)

- **`apps/mobile`: «Миний үр дүн» (or «Хуваалцах») on a card of a
  tournament shares the card as a picture** — the next of the results'
  pictures named to the owner on 2026-12-17. On a phone the button opens
  the panel the results have: the results' own picture (head, sponsors,
  foot with the card's QR code) with the card in its body — the place,
  the name, the rounds and the total in a leader's panel; how the holes
  read against par in five tiles; the round the card is open on, hole by
  hole; and, where the sponsors leave the room, the pars and a line with
  the best round and how much of the field stands below. Until now the
  button shared words and the card's link, which «Холбоос хуваалцах»
  still does, and the button does at once where there is no picture to
  make (no hole in, no results yet, a Four-Ball pair's player) and in a
  browser.
- **New**: `src/play/card-picture-model.ts` with 23 tests; the picture's
  measures and views gained a body of kind `card`; one new word in both
  languages (`tnPicBeat`). Nothing new is read, nothing is written; no
  file of V1, the console, `packages/core` or the rules changes.
## 2026-12-19 (V2 app: smooth motion, step 1)

- **`apps/mobile`: the app moves like the phone's own apps** — the
  owner's ask of 2026-12-18 (not colours: layout, transitions, gestures).
  Three libraries from Expo SDK 58's own set, all in Expo Go:
  `react-native-reanimated` 4.7, `react-native-worklets`,
  `react-native-gesture-handler` 3.3, and `expo-haptics`.
- **Panels** (`src/ui/sheet.tsx`, every picker and question in the app):
  a panel slides up on a spring with the screen behind dimming, slides
  down when it closes (the overlay keeps what it held until it is out of
  sight), has a grabber, and is pulled down by its top to close. A
  question grows in. The API is unchanged, so no screen changed for it.
- **Presses** (`src/ui/press.tsx`, used by `Button`, `Chip`,
  `IconButton`, `NavRow`): give a little under the finger and spring
  back, in place of the fade; buttons and chips tap the phone.
- **Loading** (`src/ui/skeleton.tsx`): the games list and the game's
  pages (game, score entry, card, join, edit) show grey rows that
  breathe in place of «Ачаалж байна…», and the list fades in.
- Nothing read or written changed. Checks: typecheck, 1286 tests, web
  and iOS bundles, and a browser run of a scratch page (open, drag to
  close, question, fade in).

## 2026-12-18 (V2 app: a game's result as a picture)

- **`apps/mobile`: «Хуваалцах» on a game's Scorecard shares the result
  as a picture** — the next of the results' pictures named to the owner
  on 2026-12-17, after the tournament's own (2026-12-16). On a phone
  the button now opens the panel a tournament's results have: the
  picture, 1080 pixels by 1350, over «Зураг хуваалцах» and «Холбоос
  хуваалцах». It is of the whole game: stroke play and Stableford as
  one board of everyone, skins as a board a flight, match play and the
  team formats as a row a match. Until now the button shared the
  course, the day and the card's link — which is what «Холбоос
  хуваалцах» still does, and what the button does at once where the
  game has nothing to show yet, and in a browser.
- **What it goes by**: only the handicap entered for the game (the app
  works out none); the names the card writes; «Дууссан» by the card's
  own rule. Nothing new is read, nothing is written.
- **The line of the nines is fitted before it is drawn.** In the club's
  9/9 the leader's panel says who took each nine; two who are level on
  one are named while the line has room and counted where it has not,
  so that the line never loses its end. For that the app works out a
  line's width from its letters (`src/play/picture-letters.ts`: Inter's
  own advances, held to the font's file by a test).
- **New in the app**: `src/play/game-picture-model.ts` (what stands on
  the picture, apart from any screen) and `src/play/picture-letters.ts`,
  with 41 tests between them. The picture's measures and views
  (`results-picture-model.ts`, `results-picture.tsx`) gained a body of
  matches and a line that counts the flights left out; a tournament's
  picture is as it was. Three things the app's own models already
  worked out are handed on, not changed (`src/score/format-model.ts`: a
  side's players and a flight's matches; `src/play/scorecard-model.ts`:
  the par of the holes played). No new word, no new package.
- What it shows is in `apps/mobile/README.md`, «A game's result as a
  picture (12)», with what it was tried on and what is still to be
  seen on a phone.
- Nothing of V1 or the console changes — no file of `src/`,
  `functions/`, `apps/admin`, `packages/core` or `database.rules.json`.
- For the owner: `TASKS.md`, «V2, a game's result as a picture».

## 2026-12-17 (V2 app: the score card's nines slide under a finger)

- **`apps/mobile`: score entry's card slides from one nine to the
  other under a finger**, as V1's scorer's does — the owner's word from
  the phone, 2026-12-17: the eighteen holes still looked as they had, and
  the two nines ought to slide sideways. In a game of eighteen holes the
  flight's card under the rows now has its two nines side by side on a
  track as wide as the screen: a finger slides it, it comes to rest on a
  nine, the arrows under it step it as before, and the dots say which
  nine is in sight. Until now the arrows swapped one nine for the other,
  and a finger did nothing.
- **What stays as it was**: the card opens on the nine of the hole on
  the screen and goes with that hole when it crosses to the other nine; a
  nine put in sight by hand stays until then; pressing the card opens the
  holes to step to; a game of nine holes has one nine and nothing slides.
  Nothing new is read or written.
- **For a phone asked to keep the screen still** (Reduce Motion, or a
  screen reader on) the arrows and the hole put the card on a nine at
  once, with no slide. The nine out of sight is not read out, and a
  keyboard does not stop at it.
- **New in the app**: `src/score/card-pages.ts` (which nine a hole is
  on, and which nine is in sight on a track slid so far — apart from any
  screen, with 7 tests). `src/score/flight-card.tsx` is written anew
  around the track, and the score screen hands it the screen's width. No
  new word, no new package.
- What it does is in `apps/mobile/README.md`, «The flight's card under
  the rows»; what it was tried on, and what is still to be seen on a
  phone, in «What the flight's card was tried on» after it.
- Nothing of V1 or the console changes — no file of `src/`,
  `functions/`, `apps/admin`, `packages/core` or `database.rules.json`.
- For the owner: `TASKS.md`, «V2, the score card's nines under a
  finger».

## 2026-12-17 (V2 app: the home's weather, ways out and last game)

- **`apps/mobile`: the home has the weather, three ways out and the
  last game** — the owner's choice of 2026-12-17, all three of what was
  offered beside the banners. The weather now stands at the end of the
  date's line, over the greeting — the sky, the temperature and the
  wind — and opens under the greeting when pressed: where it is the
  weather of, what it feels like, the day's range, the wind, the chance
  of rain, and the forecast's source with a link. It is the weather of
  the member's next game's course, the club's own with none. Under the
  sponsor's strip, three ways out: «Тоглолт үүсгэх», «Хоолны цэс»,
  «Дасгалжуулагч». Before the handicap, «Сүүлийн тоглолт»: the strokes
  on the member's card in their last played game, the course, the day
  and the strokes to par; it opens that game's card, and «Бүгд» the
  games list.
- **What is read**: the forecast, by the game page's own request
  (`src/data/weather.ts`), once the games have been read, while the
  home is in front, and again when the hour turns — a course's place is
  all that is sent. And **the home asks for the newest eight pieces of
  news by their keys** (`src/data/club.ts`: `onLatestNews`), no longer
  every piece the club keeps with the picture stored in each; the hub
  reads every piece, as before. Nothing is written.
- **New in the app**: `src/home/home-weather.ts` and
  `src/home/last-round.ts` (what the weather and the last game show,
  apart from any screen, with 30 tests) and `src/home/home-extras.tsx`
  (`WeatherChip`, `WeatherFold`, `QuickLinks`, `LastRoundTile`); one
  new word, `lastRound`. No new package.
- Where they part from V1's home and from the design, and what they
  were tried on, is in `apps/mobile/README.md`, «The home's weather,
  ways out and last game».
- Nothing of V1 or the console changes — no file of `src/`,
  `functions/`, `apps/admin`, `packages/core` or `database.rules.json`.
- For the owner: `TASKS.md`, «V2, the home's weather, ways out and last
  game».

## 2026-12-17 (V2 app: the home's banners)

- **`apps/mobile`: the home has the club's news in a banner and the
  sponsor's strip** — the owner's word of 2026-12-17: a large banner at
  the top, as V1's home and the GHIN app have, a thin sponsor's banner,
  and the news. Under the greeting, one block with it: the newest six
  pieces of news with a title, each over the whole width of the phone,
  16 to 9 — its picture, the tag «МЭДЭЭ», its title on three lines at
  most, on a shade that keeps white letters readable on any picture.
  Several take the banner in turn every five seconds, as on V1's home,
  and are swiped by hand; they keep still under a finger, with another
  tab in front, and on a phone that asks for stillness. Under it the
  sponsor's banner from side to side, in its own shape, to the design's
  358 by 100 at most. A piece of news, or the banner, that has an
  address opens it in the browser inside the app. Until this step the
  home showed neither.
- **What is read**: `news/` and `sponsor` — what the console's «Мэдээ»
  page keeps — by the home, for as long as it is there
  (`src/data/club.ts`: `onNews`, and the new `onSponsor`). Nothing is
  written.
- **New in the app**: `src/home/banner-model.ts` (what the two show,
  apart from any screen, with 25 tests) and `src/home/home-banner.tsx`
  (`NewsBanner`, `SponsorStrip`); one new word, `sponsorLabel`. No new
  package.
- **`newsRows` reads more** (`src/club/club-model.ts`), for the hub's
  «Мэдээ» too: a picture uploaded on the admin page — kept as a
  «data:» address of a JPEG, PNG, WebP or GIF — is a picture now, so
  **the hub's rows draw an uploaded picture** where they showed the
  club's mark; the part of a picture the admin chose (`posX`, `posY`)
  is read; and a title is taken to its 200th letter.
- **A fault on an iPhone, found and fixed: a tournament's sponsors
  missed every second turn** (`src/play/tournament-under.tsx`). An
  iPhone ends every move of a track it was asked to make by saying its
  glide came to rest, and the card took that for a finger lifted: 7
  seconds between two plaques instead of 3.5. Where a glide comes to
  rest is only looked at now. (Read in React Native's own iPhone code;
  not yet seen on a phone.)
- Where the banner parts from V1's home and from the design, and what
  it was tried on, is in `apps/mobile/README.md`, «The home's banners».
- Nothing of V1 or the console changes — no file of `src/`,
  `functions/`, `apps/admin`, `packages/core` or `database.rules.json`.
- For the owner: `TASKS.md`, «V2, the home's banners».

## 2026-12-17 (V2 app: the formats' rulebooks)

- **`apps/mobile`: «Форматын дүрэм» is in the app.** On a tournament's
  «Мэдээлэл» (06, 06b), a tile under the «Удирдамж»: a cup has the M
  Cup's own document — its opening lines and six parts, each folded
  behind its title — a plain draw of singles the primer of match play,
  and a Scramble, a Four-Ball and a Foursome their format's part. On the
  page of a game played two a side (04), one row after the notes that
  opens the format's rulebook. Until this step the app sent the member
  to V1's page for them.
- **The words are V1's, kept once.** `packages/core/src/mcup-rules.js` —
  the HTML V1 shows letter for letter — is not touched. **New in
  `packages/core`: `src/format-rules.js`**, which reads that HTML into
  what a screen without HTML draws (opening blocks and folded parts; a
  paragraph, a line of a list, a worked example, a key line; bold words
  and line breaks) and says which rulebook a tournament has and which a
  game has, by V1's own choice. It reads a closed set of tags and
  attributes and throws on anything else, so an edit of the rulebook
  that the app would show wrongly fails `scripts/test-format-rules.mjs`
  (20 tests, in `npm run test:mp`) instead. V1 is not rewired to it: the
  test keeps V1's three lines beside the file, and fails when
  `src/app.js` no longer has them.
- **New in the app**: `src/play/format-rules-model.ts` and
  `src/play/format-rules.tsx` (`RulesTile`, `RulesShelf`); `infoTab` and
  `gamePage` carry the rulebook to the screens. No new word, no new
  package, and nothing read from or written to the database.
- **«Вебээр нээх» on «Мэдээлэл» names nothing now.** It named the
  format's rules, as what V1's page held that the app's did not; it
  leads to V1's page of the tournament as before.
- The rulebook is Mongolian in both languages, as in V1. Where the app
  parts from V1 on purpose — a game's rulebook folds once, a team
  tournament has one copy of it, no button to it under a cup's Match
  Center, no book sign before the heading — is in
  `apps/mobile/README.md`, «The format's rulebook».
- Nothing of V1 changes — no file of `src/`, `functions/` or
  `database.rules.json`. The root `package.json` names the new test file
  in `test:mp`.
- For the owner: `TASKS.md`, «V2, the format's rulebook».

## 2026-12-17 (V2 app: a coach's program form)

- **`apps/mobile`: the form a coach makes a program with, and changes
  one with (16d), is the app's own.** One form in V1's four steps —
  «Зурагт хуудас», «Тухай», «Үнэ», «Нийтлэх» — over the whole phone, at
  `/new-program` and `/edit-program/{program}`. «Сургалт нэмэх» and
  «Засах» on a coach's desk, and «Засах» on a program's own page for the
  coach whose it is, open it; until this step each opened V1's form over
  the app. With it nothing of coaching opens V1's page from the app.
- **Its two buttons are real**: «Нийтлэх» and «Нууцалж хадгалах» write
  the program whole to `coachPrograms/{coach}/{program}` and, where the
  poster changes, the poster to `coachPosters/{coach}/{program}`, the
  two in one write. Nobody is told. The form was tried with the data
  layer replaced, and the save against the database's rules in the
  local emulator: no real coach's program was read or written.
- **New in `packages/core`: `src/program-form.js`**, the form's rules
  apart from any screen — who has the form, what it opens on, what is
  kept of what was typed, what a step still lacks, how a picture is
  tried for the poster and its small picture, and the save with what it
  is checked against at the press — over the shapes and the write V1
  runs too (`coaching-programs.js`). V1's form is not rewired to it:
  `scripts/test-program-form.mjs` (36 tests, in `npm run test:mp`) keeps
  V1's own lines beside it, and fails when V1's files no longer have
  them. Where it parts from V1 on purpose — ten places — is at the head
  of the file.
- **New in the app**: `src/coaching/program-form-model.ts` and
  `poster-draw.ts` (what the form holds and shows, and how a picture is
  drawn down to a poster, with tests), `program-form-screen.tsx`,
  `program-form-parts.tsx`, `use-program-form.ts` and `poster-pick.ts`;
  `saveProgram` in `src/data/desk-changes.ts`; the routes
  `src/app/new-program.tsx` and `src/app/edit-program/[id].tsx`. The
  desk and a program's own page say once what was saved
  (`desk-news.ts`). Two words are new, in both languages — «Зургийг
  бэлтгэж байна…» and «Зурагт хуудсыг харуулж чадсангүй»; the others are
  V1's.
- **Two packages are new**, both in Expo Go and at the versions Expo SDK
  58 names: `expo-image-picker` (the phone's own list of pictures) and
  `expo-image-manipulator` (the poster made on the phone, at V1's
  sizes), with `expo-image-loader`. `app.json` names the picker among
  the plugins: the sentences an iPhone would ask with, no leave for the
  microphone, the camera's leave kept out on Android. **`npm install`
  in `apps/mobile` after pulling.**
- **What the form adds to V1's**: a save is checked at the press,
  against the coach's record and the program's place as they are read
  then; a new program has one key, so a second press never makes a
  second program; leaving with something changed is asked about first;
  the first step waits for the poster; and why nothing was saved is
  said. The whole list is in `apps/mobile/README.md`, «A coach's program
  form».
- **An amount pasted with its möngö is whole tögrög** — in the form's
  prices, and in a coach's own two prices on «Миний танилцуулга», the
  step before this one's, which kept every figure: «80,000.00₮» was
  eight million there. The one or two figures after the last dot or
  comma are left out before the marks are, as V1 keeps such an amount
  (`src/coaching/coach-model.ts`: `amountFigures`, with tests).
- Nothing of V1 changes — no file of `src/`, `functions/` or
  `database.rules.json`.
- For the owner: `TASKS.md`, «V2, a coach's program form».

## 2026-12-16 (V2 app: a coach's own desk)

- **`apps/mobile`: «Миний хуваарь», a coach's own desk (16d), is the
  app's own.** Three screens: the desk (`/club/coaching/desk`) and the
  form for what a coach says of themselves (`/club/coaching/words`), both
  under the «Бусад» tab, and the step that opens times (`/open-times`),
  over the tabs. «Миний хуваарь» on coaching's first page, on a coach's
  page of their own and on a program of their own opens the desk now, and
  so does a notice that names it (`#/coaching/me`); until this step each
  opened V1's page over the app. «Сургалт нэмэх» and «Засах» still open
  V1's form: the form that makes a program is the next step.
- **Nine changes are real**: times opened; a time nobody has booked
  taken back; a lesson cancelled; a request to move one granted, or
  turned down; a program shown or hidden, and one removed; a request to
  join one taken off; and the coach's own words saved. A cancel, an
  answer to a request, a program removed and a request taken off send
  the member a notice. Each was tried with the data layer replaced, and
  the writes against the database's rules in the local emulator: no real
  coach's times, lessons or programs were read or written, and no member
  was sent a notice.
- **New in `packages/core`: `src/coach-desk.js`**, the desk's rules apart
  from any screen — what the desk lists, which times a day's shape
  opens, the nine changes with what each is checked against before it is
  sent, and the notices — over the arithmetic and the writes V1 runs too
  (`coaching.js`, `coaching-programs.js`). V1's page is not rewired to
  it: `scripts/test-coach-desk.mjs` (49 tests, in `npm run test:mp`)
  keeps V1's own lines beside it, and fails when V1's files no longer
  have them. Where it parts from V1 on purpose — ten places — is at the
  head of the file.
- **New in the app**: `src/coaching/desk-model.ts`,
  `open-times-model.ts` and `own-words-model.ts` (what each screen
  shows, with tests), `desk-screen.tsx`, `desk-parts.tsx`, `use-desk.ts`,
  `open-times-screen.tsx`, `own-words-screen.tsx`, `use-own-words.ts` and
  `desk-news.ts`; `src/data/desk-changes.ts` (the nine changes, one at a
  time from a phone) and `coach-form.ts` (the hours of the day a phone
  opened last); the routes `src/app/(tabs)/club/coaching/desk.tsx`,
  `words.tsx` and `src/app/open-times.tsx`. `src/data/coaching.ts` reads
  the bookings of a coach's own times, the requests to move a lesson and
  who asked to join each program; `src/data/members.ts` the numbers of
  the members a desk names. The words are in both languages; a notice
  that names the desk leads to it (`src/notices/notices-model.ts`).
- **What the screens add to V1's page**: the desk is live; a change is
  checked before it is sent, against the desk as it is read at the press
  and the row as it was pressed on, and why nothing was changed is said
  beside that row; the hour is the database's, not the phone's; opening
  times is a step of its own, which reads back what a press would open
  before it is made; the coach's own words are a form of its own, whose
  «Хадгалах» is lit only while something would change. The whole list is
  in `apps/mobile/README.md`, «A coach's own desk».
- Nothing of V1 changes — no file of `src/`, `functions/` or
  `database.rules.json` — and no package is added.
- For the owner: `TASKS.md`, «V2, a coach's own desk».

## 2026-12-16 (V2 app: a tournament's results shared as a picture)

- **`apps/mobile`: «Хуваалцах» on a tournament's results (08) shares a
  picture.** On a phone the button opens a panel in the screen's one
  overlay: the results as a picture, as it will be shared, and under it
  «Зураг хуваалцах» — the phone makes an image of the picture and hands it
  to its share sheet — and «Холбоос хуваалцах», the words and the link the
  button shared before. In a browser the button shares the words at once,
  as before. New: `src/play/results-picture-model.ts` (what stands on the
  picture and how much fits, with `test/results-picture-model.test.ts`),
  `src/play/results-picture.tsx` (the picture, drawn with the app's own
  views), `src/play/results-picture-run.ts` (the image and the share
  sheet, on a phone) with `results-picture-run.web.ts` (a browser makes
  none), and `src/play/use-picture.tsx` (the panel).
  `src/play/results-screen.tsx` opens it; `src/play/results-model.ts`
  gives a cup's session its two figures apart (`points`). Words:
  `tnPicShare`, `tnPicLink`, `tnPicFailed`, `tnPicScan`, `tnPicSessionsN`
  and `tnMorePictures` (which takes `tnAsPicture`'s place), in both
  languages.
- **One picture: 1080 pixels by 1350** (four to five), for a board, two
  boards side by side, a cup and a draw of singles — the tournament, who
  won or leads, the lines after them with a line that counts those there
  is no room for, a cup's teams and its sessions' points, the first four
  sponsors, and the QR code of the results' page on the web with the
  hashtags. V1's poster in the app's colours and letters. It is laid out
  at its full size on every phone and shown scaled in the panel; nothing
  on it grows, and the letters keep their size whatever the phone's are
  set to. The picture and the words are those of the moment the panel was
  opened.
- **A new package: `react-native-view-shot` 6.1.1** (the version Expo SDK
  58 names; it is in Expo Go), added with `npx expo install`. `npm
  install` in `apps/mobile` again after pulling.
- **The row to V1's page says «Story, carousel зураг»** now («зураг болгож
  хуваалцах» before): what V1's page of the results has that the app does
  not draw — the story, the carousel, the tournament's cover photo behind
  them. A player's own result as a picture is V1's too.
- Nothing of the database is read or written by it, and nothing of V1's or
  of `packages/core` changes.
- Docs: `apps/mobile/README.md` («The results as a picture»; and what the
  results' section and three lists said of sharing and of V1's page),
  `PROJECT_NOTES.md`, `TASKS.md` — where the owner's decision of 2026-12-16
  that a coach's desk and the program form go in the app is written down
  too.
- Not tried on a phone: the picture was drawn at its full size in a
  browser by the app's own views, and the panel driven with the two
  packages the phone's file calls replaced by stand-ins. Whether the
  phone's image is that picture, and what the share sheet does with it, is
  still to be seen on an iPhone and on Android; `apps/mobile/README.md`
  lists what to look at.

## 2026-12-16 (V2 app: the hole's map opens in a frame inside the app)

- **`apps/mobile`: «2D» and «3D» open the hole's map inside the app**, on a
  game's score entry (09), a tournament's (10) and a match's (11): a frame
  in the screen's one overlay — a navy bar («НҮХНИЙ ЗУРАГ», «Хөтчөөр нээх»,
  «Хаах») over the map's own page (`course.ubgolf.club`). Before, the
  address opened in the phone's in-app browser; that is still one press
  away. New: `src/score/hole-map-frame.tsx` (the frame),
  `src/score/hole-map-page.tsx` (the page on a phone: a web view) and
  `hole-map-page.web.tsx` (in a browser: the browser's own frame, as V1
  has it), `src/score/hole-map-model.ts` (the rules) with
  `test/hole-map.test.ts`. `src/score/hole-map.tsx` hands the address to
  the screen, and the three screens open the frame. Words: `cmFailed`,
  `cmStopped`, `cmInBrowser`, in both languages.
- **A new package: `react-native-webview` 14.0.1** (the version Expo SDK 58
  names; it is in Expo Go), added with `npx expo install`.
- **The frame is the map's alone.** Only the map's own site loads in it; a
  link that leaves the map opens in the in-app browser (an https page;
  anything else nowhere); a page of another site found in the frame takes
  the map down. A map that did not open, or stopped, says so with «Дахин
  оролдох»; one that the phone ended while the app was out of sight starts
  again by itself.
- **The app asks for the phone's position now** — the map draws the player
  and the distances with it; the in-app browser asked before. On Android
  the app asks before the map is started (the exact and the approximate
  position in one question); an iPhone asks when the map first wants it.
  `apps/mobile/app.json` declares it for a build of the app's own: the two
  Android permissions and `NSLocationWhenInUseUsageDescription`. The
  stores' forms will have to say so.
- `packages/core/src/course-map.js`: its head comment says where the V2 app
  opens the map now. No code changes there, and nothing of V1's.
- Docs: `apps/mobile/README.md` («The hole's map in a frame»; and the two
  lists that still said the map was not on a tournament's and a match's
  score entry, where it has been since 2026-12-14), `docs/course-map.md`,
  `PROJECT_NOTES.md`, `TASKS.md`.
- Not tried on a phone, and the real map was not opened: the frame was
  driven in a browser with the map's site answered by a stand-in page, and
  the phone's page file over a web view that loads nothing, told what a
  phone's web view says. `apps/mobile/README.md` lists what is still to be
  seen on a phone.

## 2026-12-16 (V2 console: «Гишүүд, эрх», a member's role and status changed)

- **`apps/admin`: «Гишүүд, эрх» changes a member's role and status**
  (`#/members`, an admin's). «Солих» in a member's row opens their panel
  beside the list: the two words of V1's admin member form (`user`,
  `marshal`, `admin`; `active`, `hold`), each with its choices, the one the
  member reads as marked. A choice asks first, with what the word means
  for the member, and «Тийм, солих» stores it. **The page writes now**:
  `users/{id}/role` and `users/{id}/status`, one word at its own place. A
  role opens or shuts the console and V1's admin page to a member, and a
  member on hold cannot sign in. `src/model/members.ts` (the words, what a
  choice comes to, a word left by itself), `src/data/members.ts`
  (`changeMember`), `src/pages/members.tsx` (the panel); the words (`mb…`)
  and the styles are additions.
- A word is stored only where it is still what the panel showed when the
  choice was made; where another admin changed it meanwhile nothing is
  stored, the panel says so and shows what stands there now. V1's form
  saves the other fields of its form with a role or a status; the console
  writes the one word. Nobody changes their own role or status here. The
  list is live, and the page's own change shows once the server has it:
  `src/data/change.ts` and `src/data/transact.ts` take the SDK's
  transaction options now (the other pages ask as before). A member
  deleted meanwhile is said to be gone, and a word that would be left
  standing by itself is taken out again. With no connection the page does
  as «Мэдээ» does.
- Nothing under `src/`, `packages/`, `functions/` or the database rules
  changes: V1's form is as it was, and the rest of a member's record, and
  deleting a member, stay there.
- Checked on made-up members only, never the real ones:
  - the console's 219 unit tests (9 new in `test/members.test.ts`: the
    words and their order against V1's form and the rules, what a choice
    comes to, a change that goes in only where the word still stands, a
    word left by itself), type check and build;
  - the page clicked through on stand-in data in a browser (36 tests, 335
    checks: every answer a change can get, another admin's change
    meanwhile, a member deleted before, during and after a change, the
    panel closed meanwhile, the keyboard alone, one's own record, words
    that are not the pages' own, six widths, English, five thousand
    members);
  - beside V1's own lines, cut out of `src/app.js` and `src/store.js` as
    they stand and run in a browser on 20,000 made-up records: both read a
    member alike, and where both store, they store the same word;
  - the real data module on the database emulator under the repository's
    rules (56 checks: an admin's word stored and the record around it as
    it was; a marshal, a member and nobody signed in refused; another
    admin's change meanwhile, from another console, from V1's store and
    from outside; a member deleted; a held, a lost and a cut-off request;
    two consoles at once);
  - planted faults, each built and run: 23 in the model (21 caught by the
    unit tests; the other 2 change nothing for any record the database
    can hold), 63 in the page (all caught on the stand-ins; 8 of them
    only after the run got four tests and four checks more), 14 in the
    data modules (all caught on the emulator);
  - every other page of the console and its panels before and after, at
    seven widths (322 pairs): no element's place, words or styles
    differ. Where two pictures differ by a few pixels, two takes of one
    build differ the same way.

## 2026-12-16 (V2 console: «Цаг захиалга», a game seen in the panel; a booked tee time kept when the page is left)

- **`apps/admin`: «Харах»** on a game of «Цаг захиалга» (in place of the
  row's «V1-д ↗») shows it in the panel on the right, read only and
  following the database: when, course, round, format, tee, who sees it,
  the organiser, when it was made, the note; each flight's players by
  their full names (organiser and strokes marked) and the waiting list; at
  Sky the booking (code, state, from the app or the console, why there is
  none, how a check at the club differs) and its history, latest first,
  each line in words with who did it and what the club answered.
  «Сайтад харах ↗» opens the game on the site. `src/model/game-view.ts`,
  `src/pages/tee-game.tsx` (the page's booking and round words moved
  there); the words and the styles get additions only.
- **A tee time the club booked whose game could not be saved is no longer
  lost when the page is left** (a review note on PR #187): it is kept
  outside the page (`src/data/tee-making.ts`) with its form, the page
  opens the form on it again when it is shown, and until it is saved
  closing the console asks first. A page left while the club is asked or
  the game saved says so on return and opens no other form until it ends;
  a cancel the club did whose delete was not saved is kept the same way.
  While a booking is held, its tee time is shown as booked and the club's
  sheet is not read for it.
- **A game not saved with nothing booked at the club holds nothing** (a
  review note on PR #188): the form says the game was not saved and
  nothing was booked, it can be changed, and the next press is a new one,
  checked again whole. It was held as a booked one, with «Клубт
  захиалагдсан (код —)».
- Nothing under `packages/`, `functions/` or the database rules changes;
  nothing new is written.
- Checked: console tests 210 (18 new: the game's view, the kept booking);
  the page clicked through on stand-in data with a made-up club (172
  checks, 64 new: the panel on every kind of game, its history in words,
  the panel following a cancel, the form and the panel taking turns, the
  page left and come back to with a booking unsaved and with one still
  being saved, a save failed with nothing booked, narrow screens,
  English); the real data module on the
  database emulator under the repository's rules (65 checks, 7 new: the
  panel's lines as the database has them after a booking, a failed cancel
  and its retry). The real club and the real database were never called.

## 2026-12-16 (V2 console: «Цаг захиалга», tee times made for a member)

- **`apps/admin`: «Цаг захиалга»** (`#/tee-times`, an admin's, first in
  «Клубхаус»): a course's games of one day in tee order (organiser, how
  full, round, and at Sky the booking code and how it stands with the
  club), the club's free tee times that day at Sky for 18 or 9 holes, and
  «+ Цаг захиалах»: an admin makes a tee time for a member. Games deleted
  whose booking the club did not cancel are listed apart, with «Дахин
  цуцлах». `src/model/tee-times.ts`, `src/data/tee-times.ts`,
  `src/pages/tee-times.tsx`; the menu, the words, `app.tsx` and the styles
  get additions only.
- **The page writes, for real.** A tee time made here is the member's own
  game, made by V1's steps through the code the app's wizard runs
  (`@ubgolf/core/game-create`: `createGame`): at Sky the tee time is held
  and confirmed at the club in the member's name and phone; the game is
  saved with the member as its organiser; the member's followers are told
  as when they make one, and the member gets «Шинэ тоглолт үүслээ» from the
  admin. Its booking says `source: 'console'`; the booking's log and a
  failed attempt (`bookingAttempts/`) name the admin (`by`). «Цуцлах» is
  V1's delete by an admin (`@ubgolf/core/game-edit`: `deleteGame`): the
  club cancels, the game is marked deleted, everyone in it is told. The
  club is reached through the functions V1's site calls for it, at their
  own addresses, as the app reaches them.
- Nothing under `src/`, `packages/`, `functions/` or the database rules
  changes: the page writes `games/`, `notifications/` and
  `bookingAttempts/` as V1 and the app write them.
- Checked: console tests 192 (12 new: the day's list, the sheet, the form
  and what stops it, the game's form as the shared code takes it, a game
  made through the shared code with a made-up club, the delete's mark run
  twice); the page clicked through on stand-in data with a made-up club
  (108 checks, among them every refusal of the club, a confirmation with
  no answer, a save that fails after the booking, a cancel the club
  refuses and its retry, narrow screens and English); the real data module
  on the database emulator under the repository's rules with a made-up
  club (58 checks: each record written, the club's requests, the notices).
  The real club and the real database were never called.

## 2026-12-16 (V2 console: «Чансаа», the ranking upload)

- **`apps/admin`: «Чансаа»** (`#/ranking`, an admin's, in «UBGolf админ»
  after «Мэдээ»): V1's admin ranking tab in the console. The ranking as
  it stands, listed as the app lists it (a place, a name, points, how
  each row moved, when it was uploaded and which ranking the moves are
  told against), and «Файл сонгох»: a spreadsheet (`.xlsx`, `.xls`) or a
  text file (`.csv`) is read and shown above the ranking that stands,
  with how its columns were told and what the upload is to that ranking,
  before anything is stored. **The page writes** `ranking`, which the
  member site and the app read when a member opens the ranking.
  `src/model/ranking-file.ts` is how a file is read,
  `src/model/ranking.ts` the record and the rules, `src/data/ranking.ts`
  the read and the change, `src/ui/sheet.ts` and
  `src/ui/sheet.worker.ts` the reading of a spreadsheet,
  `src/pages/ranking.tsx` the page. V1's own tab is as it was: nothing
  under `src/`, the database rules or the functions is changed.
- The record is V1's, field for field: a file's rows are read by V1's
  rule, line for line, and folded into the ranking by the shared rule
  V1's page runs (`@ubgolf/core/ranking`). The console's own: nothing is
  stored before it is seen; an upload is refused where it holds what the
  app would not show as it is written (no row, more than a thousand
  rows, a name of more than sixty letters or with no letter in it, a
  place past 9,999, points that are neither a number nor a short word);
  it is stored only where the ranking is still as the page read it, and
  where somebody changed it meanwhile the upload is shown again against
  what stands now; a text file is read as UTF-8, or as UTF-16 where it
  says so, its cells told apart by one mark and a quoted cell kept whole
  («65,5» in a file told apart by semicolons is stored whole, where V1
  stores «65»); a first ranking, and one that names nobody of the
  ranking before, mark no row «ШИНЭ», and the page says so before it is
  stored; rows named alike are counted.
- **A new dependency of `apps/admin`: `xlsx` 0.18.5**, the library and
  the version V1 reads a spreadsheet with, so that the two read a file
  alike. The console keeps it apart from its pages: it runs in a worker
  started for the one file and ended with its answer or after thirty
  seconds, it is fetched when the first spreadsheet is chosen and not
  with the console (the console's own script grows by 27 kB, 8 kB as it
  is sent; the worker's file is 329 kB, 110 kB as it is sent), and what
  it hands back is looked at before it is used. Two advisories are
  published for this version and npm has no later one: the README says
  how the console reads a file with it all the same. A file is 5 MB at
  most, a table 5,000 rows and 300 columns.
- **`packages/core/src/club-ranking.js`: the points the app shows.** A
  number is a number however many figures stand after its point: a sheet
  that keeps an average as a number hands «65.66666667» over, which the
  app's ranking showed as it stood and now shows as «65.7». A comma with
  exactly three figures after it still reads as a word («1,234»).
  `scripts/test-club-ranking.mjs` holds it, and `apps/mobile/README.md`
  says it.
- The menu: «Чансаа» is the console's own page now, under V1's own word
  for it (the row read "Ranking" and opened V1's admin page before); the
  home page lists it with the console's own pages. Words: the page's own
  (`rk…`), in both languages. `src/styles.css`: the ranking's list, the
  upload's card, and its list in a box that scrolls by itself.
- Checked on made-up records only, never the real node:
  - the console's 172 unit tests (44 new: 23 in
    `test/ranking-file.test.ts`, 21 in `test/ranking.test.ts`), type
    check and build; `scripts/test-club-ranking.mjs` with the root's
    tests and build; the app's tests, type check and lint;
  - beside V1's own lines, cut out of `src/app.js` as they stand and run
    with V1's copy of the library: 160,000 rounds of made-up files and
    records. A file read by V1's lines and by the console's gives the
    same rows, and what the console stores is what V1's page stores
    wherever the console does not refuse the file; every other
    difference is one of those named above;
  - the page in a browser on a stand-in for its data file, with the real
    worker and the real library: 48 tests, 570 checks (every kind of
    file, each refusal, the waits, a reading that is let go, seven
    widths, both languages, the keyboard);
  - the page with its own data file and the real SDK on the database
    emulator under the repository's rules, V1's own store functions and
    page lines beside it: 71 checks (what an upload stores beside V1's
    and beside the app's reading of it, a ranking changed between the
    page's read and its write, two pages at once, a write and a read the
    rules refuse, no connection, an answer or a request lost on its way,
    a place that is not whole or was laid with priorities, a full list);
  - every other page of the console before (step 48) and after, at seven
    widths, 280 pairs of pictures: nothing differs but the menu's
    «Чансаа» row and the home page's two lists. Held pixel for pixel and
    element by element (where each stands, its size, its words, its
    style);
  - planted faults, each built and run: 322 in the two models (315
    caught by the unit tests, the 7 left give the same result), 240 in
    the page (219 caught in the browser, the 21 left change nothing a
    user can meet), 30 in the data files (all caught on the emulator).
    Where one was not caught at first and could be met, a check was
    added: 33 for the page, 2 for the data files. The run found one flaw
    in the model, put right and held by a test: a ranking whose only row
    with a place before has no place now was said to have no ranking
    before, while a row of it was marked new;
  - the member site built from main and from this branch at one build
    moment: the same 82 files, byte for byte.

## 2026-12-15 (V2 console: «Меню», the restaurant's menu and its tables)

- **`apps/admin`: «Меню»** (`#/menu`, an admin's, the first of
  «Клубхаус»): V1's admin menu tab in the console. The restaurant's tables
  (add one by its name, delete) and its dishes as the members' menu has
  them, under their categories and in the menu's order: add, edit, delete,
  each dish its two names, a price, a category, a picture by its address,
  a description, «Алдартай» and «Идэвхтэй». **The page writes** `menu/`
  and `tables/`, which the member site and the app read when a member
  opens the menu. `src/model/food-menu.ts` is the rules and the records,
  `src/data/food-menu.ts` the read and the changes,
  `src/pages/food-menu.tsx` the page. V1's own tab is as it was: nothing
  under `src/`, `packages/core`, the database rules or the functions is
  changed.
- The records are V1's, field for field: V1's pages, the app and the
  kitchen go on reading them, and what the form does not hold (the Korean
  name, the other descriptions, the working-days mark) stays in a dish's
  record. The console's own: a dish and a table are known by the key they
  stand at; every child of the two places is listed, and one the pages
  cannot show rightly is marked; a price is a whole number of tögrög from
  1 to 99,999,999; a picture is an address, looked at before it is stored,
  never an uploaded picture; a name, a category and a description have the
  app's most letters; an edit leaves a dish where it stands in the order;
  no two tables read the same; a change is stored only where the record is
  still as the page read it; nothing is added to a place that holds as
  many records as the app reads (2,000 dishes, 300 tables).
- **What «Мэдээ» and «Меню» share is moved out of the news page's files**:
  `src/data/change.ts` (the change of one record, and a place read child
  by child) and `src/ui/write.tsx` (a button that is taken and keeps the
  keyboard, a typed address that has stood still, a small picture in a
  list, where the keyboard goes after an answer).
- **«Мэдээ», three changes that come with it**:
  - an item is changed only at a key such as V1 and the console make
    (letters and figures, `_` and `-`; the model's `plainKey`); one under
    any other key is listed with «Устгах» alone, and the page says so. The
    same holds for a dish;
  - what is stored comes into a one-line field without line breaks (the
    model's `oneLine`). Such a field drops them from what it shows, and
    the form held them still: a save could store words other than those
    shown;
  - an answer that comes late no longer takes the keyboard from where
    somebody has gone on to type (`keyboardAt`).
- Words: `recordChanged` (it was `newsChanged`), `imageUrl` (it was
  `newsImageUrl`), `cannotEdit`, and the menu's own, V1's where V1 has
  them. `src/styles.css`: the menu's list and form; a band across a table
  for a group's name; a scrolling list that sizes its own columns.
- The menu: «Меню» is the console's own page now; it opened V1's admin
  page before.
- Checked on made-up records only, never the real nodes:
  - the menu's model beside V1's own lines, cut out of `src/store.js` and
    `src/app.js` as they stand, and beside the app's own reading of what
    it stores (160,000 rounds: what a careful admin types is stored
    exactly as V1 stores it and listed in V1's order, and every
    difference on anything else is one of the named ones); the news'
    model the same way once more (64,000 rounds);
  - the two pages in a browser on stand-ins («Меню» 74 tests, 698 checks;
    «Мэдээ» 73 tests, 586 checks: every form, refusal, wait, width, both
    languages, the keyboard);
  - the two pages with their own data files and the real SDK on the
    database emulator, V1's own store functions reading and writing
    beside them («Меню» 143 checks, «Мэдээ» 98, the course map page 48):
    the records, two pages changing one record at once, refusals by the
    rules, no connection, a connection dropped under a change, an answer
    or a request lost on its way, full and heavy places, keys of odd
    names;
  - planted faults: 177 in the models (174 caught by the unit tests, the
    3 left give the same result), 243 in the pages (230 caught in the
    browser, the 13 left change nothing a user can meet), 39 in the data
    files (33 caught on the emulator, the 6 left hand the page the same:
    the model reads a place's own children, a list as an object, and
    lists nothing for a place that holds nothing or one value, which the
    unit tests hold it to). Where a fault was not caught at first and
    could be met, a check was added: the first passes found gaps in the
    checks and none in the pages;
  - every other page of the console before and after, at seven widths
    (196 pairs of pictures, «Мэдээ»'s own among them): nothing differs
    but the menu's «Меню» row, which no longer says «V1-д», the home
    page's two lists, and «Мэдээ» where it lists an item under a key it
    does not change.
- Console tests: 128 (40 new: 38 in `test/food-menu.test.ts`, 2 in
  `test/news.test.ts`).

## 2026-12-15 (V2 console: «Мэдээ», the news and the sponsor banner; a change that the connection drops under)

- **`apps/admin`: «Мэдээ»** (`#/news`, an admin's): V1's admin news tab in
  the console. The sponsor banner that every page of the member site shows
  (a picture by its address or uploaded, a link, which part of the picture
  shows), and the home page's news, the newest first: add, edit, delete,
  each item a title, a picture or none, a link or none, with the card as
  the home page draws it. **The page writes**, and the member site watches
  both places: what is saved shows to members at once.
  `src/model/news.ts` is the rules and the records, `src/data/news.ts` the
  read and the transactions, `src/pages/news.tsx` the page,
  `src/ui/picture.ts` an uploaded picture made ready as V1 makes it. V1's
  own tab is as it was.
- The records are V1's, field for field: V1's pages and the app go on
  reading them. The console's own: an address is looked at before it is
  stored (a web address in full, a path or a page of the member site, an
  uploaded picture of a kind and a size the pages take); a change is
  stored only where the record is still as the page read it, one
  transaction on that one record, so a page left open does not write over
  what somebody saved meanwhile nor bring back what was deleted; an item is
  known by the key it stands at; the banner is not stored without a
  picture; the list says when each item was added.
- **A change that the connection drops under** (`src/data/transact.ts`,
  new). The SDK gives a transaction up as failed when the connection drops
  while its change is on its way, whether the server stored it or not: on
  the emulator a new item was stored while the page said «Хадгалж
  чадсангүй». Such a transaction is now run again when the connection is
  back, on what the server holds then, and finds its change made already
  or not. `src/data/course-map.ts` flips through the same: that page is
  live, and the change reaches it with the next deploy.
  `src/data/pending.ts` (the browser asks before the console is closed
  over a write that waits) is the course map's own lines moved out, for
  both pages.
- Shared words: `slowRead` and `slowSave` (they were `cmSlowRead`,
  `cmSlowSave`), `cancel`, `delete`, `deleteConfirm`, `deleting`,
  `deleted`, `deleteFailed`. `src/styles.css`: a button that is taken but
  keeps the keyboard (`aria-disabled`), and the side panel no wider than
  the screen. `shown()` of the schedule's model takes how many letters.
- The menu: «Мэдээ» is the console's own page now, after «Газрын зураг».
- Checked on made-up records only, never the real nodes:
  - the model beside V1's own lines, cut out of `src/store.js` and
    `src/app.js` as they stand (64,000 rounds: what a careful admin types
    is stored exactly as V1 stores it, and every difference on anything
    else is one of the named ones);
  - what the console stores, drawn by V1's own home page lines in a
    browser (33,000 records: each address comes out as the one address it
    is, in the one place it is meant for);
  - the page in a browser on stand-ins (67 tests, 541 checks: every
    form, refusal, wait, width, both languages, the keyboard);
  - the page with its own data files and the real SDK on the database
    emulator, V1's own store functions reading and writing beside it
    (97 checks): the records, two pages changing one record at once,
    refusals by the rules, no connection, a connection dropped under a
    change, an answer or a request lost on its way, heavy pictures, keys
    of odd names; and the course map page the same way (48 checks);
  - planted faults: 148 in the model (147 caught by the unit tests,
    the one left gives the same result), 148 in the page (140 caught in
    the browser, the 8 left change nothing a user can meet), 30 in the
    data files (27 caught on the emulator, the 3 left change nothing a
    user can meet).
- Tests: the console's 88 (30 new: `test/news.test.ts`).

## 2026-12-16 (V2 console: the day's pins — «Pin», and a database rule)

- **Database rule, new node `coursePins/{course}/{day}/{hole}`** =
  `{ lat, lon, at, by, acc?, n? }`: anyone may read it (the course map has
  no sign-in), an admin alone may write it, one hole at a time, in that
  shape only (`database.rules.json`). Deployed by a merge with `[deploy]`.
- **`apps/admin`: «Pin (нүхний байрлал)»** (`#/pins`, admin only). An
  admin stands at the hole with a phone and presses «Энд pin тавих»: the
  phone's most exact position is averaged for ten seconds and stored. No
  accuracy or distance limit, on the owner's word; the stored accuracy is
  shown. Any day can be chosen; the map shows today's only. New:
  `src/model/pins.ts`, `src/data/pins.ts`, `src/pages/pins.tsx`,
  `test/pins.test.ts`; plain additions to `model/menu.ts`, `app.tsx`,
  `i18n.ts`, `styles.css`.
- The map side (flag and «Pin» distance from today's pins) is in the
  course map's own repository.
- Risk: a new node that everyone can read and admins can write; no
  existing node or page changes. Checked on the database emulator under
  the repository's rules (27 checks) and in a browser on a stand-in store
  (23 checks); console tests 66.

## 2026-12-15 (Courses: Forest City Golf Resort — Classic and Legacy)

The owner asked for Forest City Golf Resort (Johor, Malaysia) on the course
list and sent a card for its two 18-hole courses.

- `packages/core/src/courses.js`: two entries, one per course, since a game
  is played on one of them: **Forest City Classic Golf Course**
  (`forestclassic`, LGK Classic) and **Forest City Legacy Golf Course**
  (`forestlegacy`, JN Legacy). Each par 72 (out 36, in 36) with per-hole par
  and stroke index; Black, Blue and White rated for men, Red for women
  (Classic 74.0/140, 71.5/135, 69.0/131, Red 70.8/127; Legacy 74.8/130,
  72.0/123, 69.2/117, Red 69.8/115). The short names («Forest City
  Classic», «LGK Classic», «Forest City Legacy», «JN Legacy») resolve to
  them. The keys are lower case because a course's key stands for a club in
  the console's records, where the rules take `[a-z0-9_-]` only.
- The card is not the club's own: it names TheGrint for the holes and
  Golferroka for the ratings and asks to be checked against the official
  card. Nothing is read from GHIN yet, so neither entry has a
  `ghinCourseId` or tee-set ids (as Horizon Hills);
  `scripts/ghin-courses.mjs` looks for «Forest City».
- `packages/core/src/weather.js`: the resort's place for the forecast
  (approximate, the same for both courses).
- V1 and V2 both read the list from `packages/core`, so the create forms,
  the Course Handicap table and the console's club list show the two
  courses with no other change. Tests updated: `scripts/test-strokeplay.mjs`,
  `scripts/test-course-handicaps.mjs`, and the V2 tests that name the whole
  list (`apps/mobile/test/{edit,wizard,profile}-model.test.ts`).

## 2026-12-15 (V2 console: a club's caddie master — club staff roles)

- **`apps/admin`: club staff.** A club's own staff are named per club by
  an admin in `clubStaff/{member}/{club}/{role}` = `{ by, at }`
  (`src/model/staff.ts`); the only role so far is the caddie master, who
  signs in with the phone and password they use for UBGolf and works on
  that club's caddies alone.
- The session reads the member's own `clubStaff/` entry beside their
  record. A member with no console role of their own who is a club's
  caddie master comes in as club staff: home and «Кэдди» only, the caddie
  pages offering only their clubs (one club is named instead of a
  choice). A marshal who is one has both. Where the database refuses the
  entry (its rules not deployed yet) the member is no club's staff, so an
  admin and a marshal come in as before.
- **«Клубын ажилтан»** (`#/staff`, an admin's, in «UBGolf админ»): the roles
  there are, by club, with the member, when and by whom (a member since
  removed or on hold is marked); «+ Ажилтан нэмэх» finds an active member
  and gives a club's role; «Эрх хасах» asks first. REAL writes
  (`src/data/staff.ts`).
- Home shows the V1 card only where there is something on V1.
- **The database rules are not in this branch**: `clubStaff/` (written by
  an admin alone, `by` that admin, only for a member who exists; read by an
  admin, and by each member for their own entry) and `caddies/{club}`
  opened to that club's caddie master whose record exists and is not on
  hold. They go to main on their own after the owner's yes, as the
  `caddies/` rules did (PR #181), with emulator tests in
  `scripts/test-rules.mjs` (68 pass; 9 planted faults in the new rules,
  each caught).
- Checked on stand-ins in a browser: an admin gives and takes away a role,
  a role held already and a member on hold are refused before anything is
  written, a refused read or write says the rules are not open yet; a
  caddie master of one club, of two clubs, a marshal who is one, and a
  member with no role, each see what is theirs and nothing else (45
  checks, no page errors).
- Tests: the console's 58 (8 new: `test/staff.test.ts`, `test/menu.test.ts`).

## 2026-12-15 (V2 console: «Газрын зураг», the first of V1's admin tabs that writes)

- **`apps/admin`: «Газрын зураг»** (`#/course-map`, an admin's): V1's admin
  course map tab in the console. The four switches of `settings/courseMap`
  that the course map reads each time it opens (the ball view, the «plays»
  distances, the picture of a green's slope, the zoom lock), each with
  what it is and whether its state is within the Rules in a round, in V1's
  words. **The page writes**: a flip is saved at once, as on V1, in one
  transaction that changes that switch of the node as the server holds it,
  so two admins, or the console and V1's tab, do not undo each other.
  `src/model/course-map.ts` is the rules and the record,
  `src/data/course-map.ts` the read and the transaction,
  `src/pages/course-map.tsx` the page. V1's own tab is as it was.
- The record is V1's, one for one. Checked three ways: the model beside
  V1's own functions (`src/course-map.js`) on made-up nodes (120,000 reads
  and flips, no difference); the page in a browser on stand-in nodes, each
  stored record beside V1's; and the page with its own data file on the
  database emulator and the repository's rules: an admin's flips are let
  in and stored as V1 stores them, a member's, a marshal's and a visitor's
  are refused and the page says so, the console and V1's own code flipping
  at once keep each other's, and nothing else of the database changes.
- With no connection the database neither answers nor refuses (a read
  does not give up either: the SDK waits). The page says that it is
  waiting after eight seconds; a flip that waits is stored when the
  connection is back while the console stays open, and the browser asks
  before the console is closed over one.
- Not V1's: the time of the last change is by Ulaanbaatar's clock, and a
  time that is no moment is not shown.
- The menu: «Газрын зураг» is the console's own page now, after «Хуваарь».
  `caddieWriteFailed` is `saveFailed`, with `saved` beside it: every
  page's words for a save.
- `docs/course-map.md`: the console has the switches too, and a switch
  added to V1 has to be added to its model.
- Tests: the console's 50 (9 new: `test/course-map.test.ts`).

## 2026-12-15 (V2 console: «Хуваарь»)

- **`apps/admin`: «Хуваарь»** (`#/schedule`, an admin's): V1's admin
  schedule tab in the console. The games from a week ago on under their
  days, in the order they tee off (the time, the place, the players
  seated), each with the way to V1's scorecard to print and to the game's
  page; the tournaments that have a draw, each with the way to V1's start
  list to print and to its page. `src/model/schedule.ts` works the list
  out, `src/model/days.ts` words a day and a span of days,
  `src/pages/schedule.tsx` shows them, `src/data/schedule.ts` reads
  `games/` and `tournaments/` whole and once, each by itself, again at
  «Шинэчлэх». Read only; the sheets themselves are V1's pages still.
- The list is V1's, one for one. Checked by running V1's own lines, cut
  out of `src/app.js` as they stand, beside the model on made-up records
  (4,800 lists, no difference), and beside the rows the page shows in a
  browser. Not V1's: the clock is Ulaanbaatar's wherever the browser is,
  and a tee time is a day and a time as the forms write them; the
  tournaments stand the latest first; a game and a tournament are known by
  the key they are kept under; a place or a name longer than a hundred
  letters is listed by its beginning. Today's day is marked, and
  «Өнөөдрөөс хойш» goes to it past the week gone by.
- The menu: «Хуваарь» is the console's own page now, after «Статистик».
  «Шинэчлэх» and «…-д уншсан» are one pair of words for both pages.
- `src/styles.css`: a table's box that scrolls sideways holds what is
  hidden in it too (at a phone's width the page was wider than the screen
  by a heading nobody sees), and the caddie pages keep to a phone's
  margin.
- Tests: the console's 41 (17 new: `test/days.test.ts`,
  `test/schedule.test.ts`).

## 2026-12-15 (V2 console: «Статистик»; a booking's number of any size)

- **`apps/admin`: «Статистик»** (`#/stats`, an admin's): V1's admin
  statistics tab in the console. Four numbers (the games; this month's, or
  with a month chosen the members who have a game in it; the players of
  the last thirty days; the games booked with MT Bogd), the five places
  with the most games, and every member with a game: made, joined, both.
  For every game or for one month. `src/model/stats.ts` works the numbers
  out, `src/pages/stats.tsx` shows them, `src/data/stats.ts` reads
  `games/` and `users/` whole and once, again at «Шинэчлэх». Read only.
- The numbers are V1's, one for one. Checked by running V1's own lines,
  cut out of `src/app.js` as they stand, beside the model on made-up
  games: about thirty thousand readings, no difference, and each of twelve
  faults planted in the model shows. One thing is not V1's: a tee time,
  «this month» and the thirty days go by Ulaanbaatar's clock wherever the
  browser is (V1: the browser's clock, and UTC for the month).
- The menu: «Статистик» is the console's own page now, after «Гишүүд,
  эрх»; V1's other admin tabs still open V1. `src/ui/stat.tsx` is the
  number tile the caddie board had, now shared.
- **`packages/core/src/game-record.js`**: what the club knows a booking by
  (its id, code and slot) is read as a short word or a whole number of any
  size. Held to four figures before, a booking the club numbered 10000 or
  more was read as no booking, in the app and in the console. V1 does not
  read a game through this file and is as it was.
- Tests: the console's 24 (8 new: `test/stats.test.ts`); the root's 1667
  (the booking's numbers, inside `scripts/test-game-record.mjs`).

## 2026-12-15 (V2 console: where it is served — admin.ubgolf.club)

- The owner chose the console's address: `admin.ubgolf.club`, a Hosting
  site of its own (`ubgolf-admin`) in the same Firebase project, as the
  course map's is.
- **`apps/admin/firebase.json`, `apps/admin/.firebaserc`** (new): the
  console's own Hosting config, deploy target `admin`. No page is offered
  to a search engine or shown in a frame, the page itself is never cached,
  the built files under `assets/` are. The root `firebase.json` (the member
  site) is unchanged.
- **`.github/workflows/production-deploy.yml`**: a second job, `console`,
  after the member site and the database rules: installs, tests and builds
  `apps/admin`, then `firebase deploy --only hosting:admin`. A failure
  there leaves the member site as deployed.
- Checked: the job's steps on a clean copy of the repository (no root
  `node_modules`): 16 tests and the build; the built console behind the
  Hosting emulator with this config (the headers of each path, the sign-in
  page opening). The deploy itself cannot be tried before the merge.
- By hand, once, before the first `[deploy]`: the owner makes the site
  `ubgolf-admin` and connects `admin.ubgolf.club` (`apps/admin/README.md`,
  «Where it is served»).

## 2026-12-14 (V2 branch: main merged in, with V1's sound reading of tournaments and games)

- Main's `src/sound-copy.js`, `record-kinds.js`, `tournament-record.js`,
  `match-record.js` are re-exports of `packages/core/src/` again, so V1 and
  the app read a tournament the same way. Main's one addition is carried
  into the core: `soundTournament(tn, { log: true })` keeps `sp.audit` and
  `mp.audit` (V1's store asks for it, `src/store-records.js`).
- With that, V1 reads a tournament as the core does now, which is a little
  further than main's copy: a name is held to 200 letters, a first and last
  day to a short word, a saved line's member to a key.
- Main's V1 test of the reading is kept beside the core's, as
  `scripts/test-tournament-record-v1.mjs` (V1's own rules handed every
  wrong record), its expectations brought in line with the core.

## 2026-12-14 (V2 console: caddies — the day board and the list)

- **`apps/admin`**: a «Кэдди» menu group (admin, for now) with «Өдрийн
  самбар» (a club's games of a day, short of caddies first; a panel on the
  right assigns the caddies free at the tee time) and «Кэддигийн жагсаалт»
  (add, edit, take off the list). Canvas W24d–W24g. Model
  `src/model/caddies.ts`, data `src/data/caddies.ts`, tests
  `test/caddies.test.ts`.
- **`database.rules.json`**: a new `caddies/{club}` node (roster, assign),
  read and written by an admin only, to the model's shape (owner's yes,
  2026-12-14). Not deployed. Tests in `scripts/test-rules.mjs`.

## 2026-12-14 (V2: the web console begins — apps/admin)

- **`apps/admin`** (new; Vite + React + TypeScript, own lockfile): the staff
  web console (owner's decision 2026-12-08: one console, menu by role).
  Sign-in with the member's phone and password (V1's `passwordLogin`,
  unchanged); the menu by the role on the member's record (admin, marshal;
  anybody else has no console); what is not built yet opens V1's page.
- First page: «Гишүүд, эрх», every member with role, status, GHIN, joined,
  searched and filtered; read only. Nothing in the console writes yet.
- Docs: `apps/admin/README.md`. Tests: `apps/admin/test/*.test.ts`.

## 2026-12-14 (V2: the hole's map on a tournament's and a match's score entry)

- **`packages/core/src/course-map.js`** — `tnCourseMapUrl(tn, hole, view)`:
  the map's address for a hole of a tournament's course (its `course`, or
  else its `venue`). V1 does not call it.
- **`apps/mobile/src/score/hole-map.tsx`** (new) — «Нүхний зураг · 2D · 3D»,
  taken out of the game's score entry and shared with the tournament's (10)
  and the match's (11); `tournament-score-model.ts` `holeMap` and the pages'
  `map`. Docs: `apps/mobile/README.md`, `docs/course-map.md`. Tests:
  `tournament-score-model.test.ts`, `match-score-model.test.ts`.

## 2026-12-14 (V2: a tournament's results printed or made a PDF in the app)

- **`apps/mobile/src/play/card-print.ts`** — `resultsSheet`: a tournament's
  results on paper (champions, a cup's teams, every line of each table with
  a column for every round, the field's numbers, a cup's sessions, a draw's
  standings, sponsors by name; the QR code of V1's page of them).
- **`results-screen.tsx`**: «Хэвлэх / PDF» under the results (the app's
  sheet on a phone, V1's page in a browser); `results-model.ts`: «Вебээр
  нээх» now says only what V1's page still has (the picture to share).
- Docs: `apps/mobile/README.md`. Tests: `apps/mobile/test/results-model.test.ts`.

## 2026-12-14 (V2: a tournament's flight printed or made a PDF in the app)

- **`apps/mobile/src/play/card-print.ts`** — `flightSheet`: a flight's page
  on paper (its totals, its two nines, the legend, and the marker's and the
  player's signature lines under each card that is somebody's; the QR code
  of V1's sheet).
- **`apps/mobile/src/play/use-paper.tsx`** (new) — «Хэвлэх / PDF» on a
  phone (the print sheet, or a PDF to share) and in a browser (V1's page),
  shared by the Scorecard, a flight's page and a player's card.
- **`flight-screen.tsx`, `player-card-screen.tsx`** print the flight in the
  app; `player-card-model.ts` gives the card's `sheet` (round and flight).
- i18n: `spSignMarker`, `spSignPlayer`. Docs: `apps/mobile/README.md`.
  Tests: `apps/mobile/test/card-print.test.ts`.

## 2026-12-14 (V2: a game's card printed or made a PDF in the app)

- **`apps/mobile/src/play/card-print.ts`** (new) — the card on paper, as
  one HTML page for A4: the game, the QR code of its page on the web, every
  flight's two nines with the mark of each hole, the legend, and the game's
  contests or, in any other format, each flight's matches, skins or points.
  Worked out by the Scorecard's own model; every word from a record escaped.
- **`apps/mobile/src/play/card-print-run.ts`** (new) — the page sent to the
  phone's print sheet, or made a PDF and handed to the share sheet
  (`expo-print`, `expo-sharing`, added with `npx expo install`).
- **`apps/mobile/src/play/scorecard-screen.tsx`** — «Хэвлэх / PDF» asks
  which of the two on a phone; in a browser it opens V1's page, as before.
- i18n: `scPrintPaper`, `scSavePdf`, `scPrintFailed` (mn, en).
- Docs: `apps/mobile/README.md`. Tests: `apps/mobile/test/card-print.test.ts`.

## 2026-12-14 (V2: the fourth tab is «Бусад» / «More»)

- **`apps/mobile/src/i18n/index.ts`** — the tab once named «Клуб» / «Club»
  is «Бусад» / «More» (the owner's choice); its route stays `(tabs)/club`.
- **`apps/mobile/src/ui/tab-bar.tsx`** — its drawing is three dots.
- Docs: `apps/mobile/README.md`. Tests: `apps/mobile/test/lang.test.ts`.

## 2026-12-13 (V2: the flight's card under score entry)

- **`apps/mobile/src/score/flight-card.tsx`** (new) — the flight's card
  under the rows of score entry (09), nine holes a page with «‹ · · ›»
  between the nines, the hole on the screen underlined, as V1's scorer
  lays it out; it draws the Scorecard's own table (`play/card-grid`).
  Pressing it opens the holes to step to, as the strip did.
- **`apps/mobile/src/app/score/[id].tsx`** — the strip of holes gives way
  to that card (the owner's choice).
- Docs: `apps/mobile/README.md` (09).

## 2026-12-11 (V2: a tournament's names read as names)

- **`packages/core/src/record-kinds.js`** — `MOST_NAME_LETTERS` (200) and
  `isName`.
- **`packages/core/src/tournament-record.js`** — the tournament's name, a
  player's or a team's, a saved line's, a match-play roster entry's and a
  partner's are read as names: a longer word is read as no name, as one
  that is no word already is. `match-record.js`, which V1's pages read by
  too, is not changed.
- Docs: `apps/mobile/README.md` «How a tournament is read».
- Tests: `scripts/test-tournament-record.mjs`.

## 2026-12-11 (V2: the notices read soundly)

The V2 app reads the member's notices the way it reads tournaments and
games: a copy in which each place the notices' rules read holds what it
should, or is not there.

- **`packages/core/src/notice-record.js`** (`soundNotice`, `soundNotices`)
  — the copy (`sound-copy.js`) with a notice's words, type, moments and
  game held to their kind; the game's day and time read as the rules read
  them, so that what the app removes from the database is never more than
  the rules would remove from the records as they stand.
- **`apps/mobile/src/data/notifications.ts`** — `onNotices` reads through
  it. Marking read and removing are as they were.
- Docs: `apps/mobile/README.md` «How the notices are read»;
  `PROJECT_NOTES.md`; `TASKS.md` (one choice for the owner).
- Tests: `scripts/test-notice-record.mjs` (root), `test/notice-read.test.ts`
  (app).

## 2026-12-11 (V2: a game read soundly)

The V2 app reads every game the way it reads a tournament: a copy in which
each place the rules of a game read holds what it should, or is not there.

- **`packages/core/src/game-record.js`** (`soundGame`) — the copy
  (`sound-copy.js`) with a game's places held to their kind: the cards and
  the team balls (a stroke in figures read as its number), the flights and
  the waiting list, the order of play and the holes set by hand, the
  handicaps, the tee, and what the club says of the booking. The log of
  who entered what is left out.
- **`apps/mobile/src/data/game-read.ts`** (`gameOf`, `gamesOf`) — a game
  known by its key; no own id, or deleted, is no game. **`games.ts`** reads
  through it everywhere, and a change (joining, leaving, the organiser's
  hand, the invited, an edit, a delete) is worked out on the sound reading
  and hands back the game as saved, read the same way.
- Docs: `apps/mobile/README.md` «How a game is read»; `PROJECT_NOTES.md`;
  `TASKS.md` (the notices' pass still owed; two choices for the owner).
- Tests: `scripts/test-game-record.mjs` (root, 1633 in all), `test/game-read.test.ts`
  (app, 1056 in all).

## 2026-12-11 (V2: other formats' cards, 12b)

The V2 app's Scorecard draws a game of every format now, as V1's printed
card does; only «Хэвлэх / PDF» still opens V1's page.

- **`apps/mobile/src/play/scorecard-model.ts`** — the card in every
  format: in scramble and foursome a row a team (its ball, its two names a
  line each) and a row for a player in none; in place of the stroke
  contests, the format's own reading of the flight shown (09b's panel,
  read by nobody who may mark it); the member's own figures by format
  (`MyStat`); `roundOf`, a member's round as the game keeps it (a team's
  ball in scramble and foursome). `scorecardIn` is gone.
- **The games list and a game's page** (`list-model.ts`, `game-model.ts`,
  their screens) open the card in the app in every format; a played row
  shows the member's team's ball in scramble and foursome.
- **The screen** (`scorecard-screen.tsx`, `card-grid.tsx`,
  `format-panels.tsx`) — the member's figures as the format gives them, a
  team's row with a name a line, the reading under the card.
- Docs: `apps/mobile/README.md` «Other formats' cards (12b)»; `TASKS.md`
  «V2, other formats' cards».
- Tests: app 1048.

## 2026-12-11 (V2: scramble and foursome score entry, 09c)

Score entry in the V2 app takes the last two formats, scramble and
foursome, where a team plays one ball: a row a team, its strokes written
where V1's scorer writes them. Every format's scores are now entered in
the app, and nothing in it opens V1's scorer any more.

- **`apps/mobile/src/score/score-model.ts`** — in a format of one ball a
  team, the flight's rows are its teams (the two names, the average
  handicap, the ball's strokes and figure, its two players) and every
  player in none; a hole is done when every team's ball and every lone
  card is in; `tapTeamScore` says what a tap on a team writes, and
  `tapScore` refuses a player who is in a team. A player is read by an id
  that can be a key, and a handicap only when it is a finite number.
  `scoreEntryIn` and `scoreEntryPath` are gone, with the game page's and
  the home's way to V1's scorer.
- **`apps/mobile/src/score/format-model.ts`** — the panel for scramble and
  foursome (the teams' match, each team's ball under its names) and
  `oneBallTeams`, the flight's teams and what each receives.
- **`apps/mobile/src/data/scores.ts`** — `saveTeamScoreHole`
  (`games/{id}/teamScores/{team key}/holes/{n}`, and an audit line
  `kind: 'team'`), where V1's store writes it. **It is real.**
- **The screen** (`apps/mobile/src/app/score/[id].tsx`, `score/sheets.tsx`)
  — a team's row; pressing its name opens its two players, each to set
  their handicap; the tile names the players as their rows do.
- **Where it parts from V1's scorer** (`apps/mobile/README.md`,
  «Scramble and foursome score entry (09c)»): the handicap is only the
  game's own; a team's players' handicaps are in a sheet, not chips.
- Tests: app 1040; the format tests now hold every format to the app's
  own screen.

## 2026-12-11 (V2: other formats' score entry, 09b)

Score entry in the V2 app takes match play, Skins, Stableford and Four-Ball
as well as stroke play. They are entered as stroke play is, a card a
player, on the same rows; under them a tile reads the strokes the format's
way, by V1's own rules, and two presses there write what V1's scorer
writes. A scramble and a foursome, one ball a team, are still V1's page.

- **`apps/mobile/src/score/format-model.ts`** — what the tile shows, worked
  out from the game alone with the calls V1's scorer makes
  (`@ubgolf/core/game-formats`): the matches a flight's order makes, each
  with how it stands, how far it has gone, its allowance and its holes,
  the one it waits on and a hole set by hand; Four-Ball's teams; the
  skins, what each hole took and what carries; Stableford's points and
  the leader's card; and a line of the standing for the bottom edge. And
  what its two presses write: a match's hole set by hand
  (`handSetWrite`) and the flight's next split (`swapWrite`). 16 tests.
- **`apps/mobile/src/score/format-panels.tsx`** — the tile and the sheet a
  hole is set by hand with.
- **`apps/mobile/src/data/scores.ts`** — `saveHoleOverride`
  (`games/{id}/holeOverrides/{pair key}/{n}`, and an audit line
  `kind: 'override'`) and `saveGamePairing` (`games/{id}/pairing/{flight −
  1}`), where V1's store writes them. **Both are real.**
- **`apps/mobile/src/score/score-model.ts`** — the four formats are entered
  in the app (`scoreEntryIn`), a stroke may be tapped in them, and the
  leaders along the bottom edge are stroke play's alone; the game's page
  and the home's «Оноо руу» follow.
- **Where it parts from V1's scorer**, on purpose (`apps/mobile/README.md`,
  «Other formats' score entry (09b)», has the five): the handicap is only
  the one entered for the game; a hole by its number on the course; the
  chooser is a sheet; the flight's card and the report are on the card,
  not in the tile; the bottom edge has the format's own standing.

## 2026-12-11 (V2: the home's tournaments, 01)

The home screen of the V2 app shows the tournaments, as V1's home page
does: under the invitations, a navy band for each one being played, each
one that begins within two weeks and each one that ended in the last three
days, three at most — the block the design draws as «ШУУД». Nothing in it
writes. Which tournaments, in what order and how many is V1's own rule,
now shared; V1's page is as it was.

- **`packages/core/src/tournament-list.js`** — `tnFeatured`, V1's
  `tnFeaturedList` (`src/app.js`) taken into the shared code, with the
  moment it is asked about handed in: what is being played, the one that
  began first on top; then what begins within 14 days, the soonest first;
  then what ended within 3 days, the latest first; two that begin on the
  same day the newer made first; three at most; none the admin keeps off
  the home (`homeHidden`). `scripts/test-tournament-list.mjs` holds it
  against V1's, word for word, for every record of the zoo alone and all
  together, at every moment that matters, a millisecond either side of
  each edge (5 tests).
- **`packages/core/src/tournament-record.js`** — the sound reading of a
  tournament keeps when it was made (`createdAt`), a moment no later than
  the last the app takes, and nothing else there
  (`scripts/test-tournament-record.mjs`).
- **`apps/mobile/src/home/`** — `home-tournaments.ts`: the bands as rows,
  each the row the tournaments list (03b) draws for the same tournament,
  with 5 tests; `home-tournaments-view.tsx`: the bands. The home
  (`src/app/(tabs)/index.tsx`) reads the list while it is in front, and
  a band opens the tournament's page in the «Тоглох» tab.
- **Where it parts from V1's strip**, on purpose (`apps/mobile/README.md`,
  «The home's tournaments (01)», has the four): who leads and the member's
  own place stand as the list has them, where V1 lays the first five out
  as chips with their pictures; the line under the name says the round or
  the day, where V1 has a chip; what is no record is passed over, where
  V1's rule stops; a `createdAt` that is no moment is no moment.

## 2026-12-11 (V2: the welcome, 21b)

«Танилцуулга» (`/welcome`) is in the V2 app: the screen a phone shows once,
between the sign-in and the tabs — «Тавтай морил!», three numbered lines on
what the app is for, and «Эхлэх». The words are V1's own, those of the card
V1 lays over its home page at a first sign-in. It reads nothing of the
club's and writes nothing to it: the one thing it keeps is a mark in the
phone's own store. No shared rule came with it, and V1 is as it was.

- **`apps/mobile/src/welcome/`, new** — `welcome-model.ts`: what the phone's
  kept mark says (`seenOf`), which of the app's doors is open (`doorOf`),
  the three lines (`WELCOME_POINTS`), and the keeping of the mark for one
  run of the app (`makeWelcome`), with 19 tests; `use-welcome.ts`: the one
  keeping, tied to the phone's store, and what the root and the screen read
  it through; `welcome-screen.tsx`: the screen. `src/data/welcome.ts`, new —
  the phone's store: the mark read, and kept. `src/app/welcome.tsx`, the
  route. `src/app/_layout.tsx`: three doors where there were two. Eight
  words in each language, V1's.
- **The three doors**: the root opens the sign-in to a phone nobody is
  signed in on, the welcome to a member on a phone that has not shown it,
  and the app — the tabs and every screen over them — to a member on a
  phone that has. Each is a guard of its own, so nothing of the app is
  drawn or read behind the welcome. The phone is asked for its mark once,
  as the app starts; the sign-in does not wait for it. «Эхлэх» opens the
  app at once and the mark is kept behind it, once. The mark is the
  phone's, not the member's.
- **Where it parts from V1's card**, on purpose (`apps/mobile/README.md`,
  «The welcome (21b)», has the five): it is a screen of its own before the
  tabs, where V1's card lies over a home page already read; one screen and
  one button, with no «Алгасах»; a phone that cannot say whether it has
  shown the welcome — its store cannot be read, or does not answer in two
  seconds — is taken as one that has; a mark that cannot be kept is warned
  of in the log and nothing else; and it waits for nothing.
- **Not built**: V1's step that makes a member with no username or no name
  fill their details in before anything else — asked in `TASKS.md` and in
  the plan, with whether the welcome is the phone's or the member's and
  whether the words are to be written anew for the app's menu.
- **Set right on the way**: «Эхлэх» pressed twice at once told the phone to
  keep the mark twice; it is kept once now, with a test — seen in what the
  pages said they kept.
- **Checked**: `npm run test:mp` (1618 tests) and the app's `npm test`
  (1015), `tsc`, lint, V1's build and the Android bundle. Lines of the
  model, the store, the two hooks, the screen, the route, the root's doors
  and the words changed on purpose, one at a time, 88 changes: the tests
  caught every one. The model handed whatever a phone's store may hand over,
  4,669 readings: none stopped and none left the app waiting; of 53 faults
  planted in the model for that run it saw 24, and the tests catch the other
  29. Driven in a browser with the phone's store replaced, and nothing of
  the club's read: 31 states a width at 390, 360 and 320 points in Mongolian
  and at 390 and 320 in English, 155 states, 315 pictures, the widths
  agreeing state by state on every word, every address and on what the phone
  was asked and told to keep, and the two languages on all but the words;
  and the session's own part — the provider the app runs, over a stand-in of
  the one module that reads the phone's identity and the record — in 13
  states of its own. Before and after, 3,379 pairs of pictures of the
  screens around it — Account with its two sheets, the hub, a game's page,
  the two wizards, the step before joining, the notices, the lists, the home
  screen and score entry, Account as an admin with each kind of index, every
  screen that draws the shared top bar, and the member's own page and the
  form for their details in every state of their own: 3,102 the same; none
  the step's own; and 277 a run's own — 157 with a faint band of the bottom
  bar at the foot of a whole-page picture, 47 with the Account tab's mark in
  the bar in the other of its two drawings, 39 with a few pixels at a
  rounded corner one level off, 14 with a few pixels of the red badge, 14
  with the turning mark at another angle and 6 with the members' long list
  at another length — each kind seen either way on either build when 27 of
  the states were taken three times more on each. Of the 1,582 cases logged,
  1,580 are the same; in one, three askings sent together were logged in
  another order, and in one the stand-in's clock stood a fraction of
  a second further on. The sign-in screen and the home screen, as the app's
  own session draws them, are pixel for pixel what the build before draws.
  Not tried on a phone.

## 2026-12-11 (V2: the member's own details, 20)

«Тохиргоо» (`/account/settings`, under the Account tab) is the V2 app's own
now: the form a member sets their own details on — their names and gender, a
new password, the bank account the others pay them by, the club's code,
their GHIN® number, which a member who is shown GHIN® can look up before
they save it, and two switches for notices. Account's row opens it, and so
does the pencil of the member's own page (19); until now both opened V1's
form over the app. **«Хадгалах» is REAL**: it writes the member's record —
`users/{id}` and `userPrivate/{id}` — and with a new password the server
sets the one the member signs in with; the button that looks a GHIN® number
up, and a save that gives the member another number, reach the real GHIN®
service through the real server. The form was built with the data layer
replaced: no record was written, no password set, and nothing asked of the
server or of GHIN®. With this step the member every screen is handed is read
soundly at the one place the app takes them in.

- **`packages/core/src/member-session.js`, new** — the member a phone is
  signed in as, as far as the app reads them (`soundMember`): each place a
  screen reads is held to the kind of thing it should hold, a place that
  holds anything else is as though it were empty, and a place no screen
  reads is not carried at all; the one the session holds, of the two halves
  of their record (`sessionMember`), whose id is the key the record is kept
  at and never what the record says of itself; and whether two readings are
  the same member (`sameMember`).
- **`packages/core/src/member-settings.js`, new** — the form's rules, apart
  from any screen: the record as the form reads it (`soundSettings`), the
  form as it opens (`settingsForm`), what was typed as it would be kept
  (`typedSettings`), what stands in the way of a save (`settingsProblem`),
  what a save changes and the one write that makes it (`settingsChanges`,
  `settingsWrites`), whether a username is somebody else's
  (`usernameTaken`), whether GHIN® is asked afterwards (`ghinAskedAfter`),
  and the steps of saving, in V1's order (`saveSettings`): the connection,
  the usernames where the member takes another, the server for a new
  password, the write, then the session's reading of the member again and
  the server's reading of GHIN®. The head of the file names the twelve rules
  that are not V1's.
- **`packages/core/src/ghin-record.js`, `member-list.js`** — what the
  server answers when it is asked who GHIN® has under a number, as far as a
  page shows it (`soundGolfer`); a number or a code that is kept whole or
  not at all (`wholeOf`); and two rules of the members' list are tighter: a
  line read again is the same line — half a letter is taken off only where
  the reading itself stopped in the middle of one — and a word of more than
  sixty-four letters is no GHIN® number, and is not read to find that out.
- **Tests, in `test:mp`**: `scripts/test-member-session.mjs` (11) and
  `scripts/test-member-settings.mjs` (24), new, and
  `scripts/test-ghin-record.mjs` (21), `scripts/test-member-list.mjs` (27):
  each runs V1's own lines beside the file, and says wherever it parts from
  V1 on purpose, how. **V1 is not rewired** to either new file and behaves
  as before.
- **In the app** (`apps/mobile`): `src/settings/settings-model.ts`, new —
  what the page shows, what a field takes as it is typed, what the page says
  where a save did not go ahead, and what came of looking a GHIN® number up,
  worked out from the data alone; 25 tests. `use-settings.ts`, new — what is
  read and sent, and when: both halves of the record once, when the form
  opens; a save by the shared steps; who GHIN® has under the number in the
  field, when the member asks. `settings-parts.tsx` and
  `settings-screen.tsx`, new — the fields, the switches, the word in the
  header that saves, the band under it, the question on leaving, and the
  screen they stand on. `src/app/(tabs)/account/settings.tsx`, the route.
  `src/data/settings.ts`, new — the reading of the two halves, of
  everybody's public record at a save, the one write, and the server setting
  the member's own password. `src/data/session-watch.ts`, new — the
  session's work apart from React and from Firebase, with 20 tests: the
  member read soundly, kept as the phone's identity changes, and read again
  when a screen asks (`refresh`); `session.ts` and `use-session.tsx` hand it
  to the screens. `data/ghin.ts`: `askGhinGolfer`; `data/members.ts`:
  `forgetOwnRecord`; `data/web.ts`: `openV1Form` is gone;
  `i18n/marks.ts`: the marks of one page (`marksOf`), which the member's own
  page shares; 47 words in each language.
- **The session**: every screen is handed the same kind of thing whatever
  the record holds; a member on hold is not let in, as in V1; where every
  place reads as it did the screens keep the member they have, and none is
  drawn again; a reading that fails leaves them the member they have; and
  the private half is asked for once more, half a second later, where the
  database refuses it right after a sign-in, as V1 does.
- **Where the form parts from V1's**, on purpose (`apps/mobile/README.md`,
  «The member's own details (20)», has the eighteen): the record is read as
  far as it can be; a save writes the places the member changed and no
  others, both halves at once; a name is kept as it is shown; a username is
  somebody else's where it reads the same as theirs, capitals aside, and is
  held against the others' only where the member changed it; a bank V1's
  form does not list stays the member's bank; an IBAN and a club's code are
  kept only where they would be read back whole; a password is refused on
  the phone where the server would refuse it for its length; where the
  password was set and the record then could not be written, the member is
  told so; nothing is sent from a phone that does not reach the database;
  the server is asked to read GHIN® after a save only where the save changed
  the member's number; the page stays after a save, and a form with
  something unsaved asks before it is left.
- **Not built, of the design**: «Зураг оруулах», «Харагдац» (light or
  dark) and «Бүртгэл устгах» — asked in `TASKS.md` and in the plan.
- **Set right on the way**: a line of the members' list read a second time
  is the same line, a word of more than sixty-four letters is no GHIN®
  number, an initial is one letter («ß» in capitals is «SS», and an avatar's
  square held three), and the session asks for the private half once more
  where the database refuses it right after a sign-in — each with a test; a
  switch that is on has a white knob in a browser too — seen in the
  pictures; and, from what the pages said they held: a GHIN® number pasted
  with a space in it lost its last figure to the field's own limit, and is
  taken whole now, and a new password longer than the server takes was cut
  to one it takes and would have been set, and is refused in words now —
  each a rule of the model's, with a test.
- **Checked**: `npm run test:mp` (1618 tests) and the app's `npm test`
  (996), `tsc`, lint, V1's build and the Android bundle. Lines of the four
  shared files changed on purpose, one at a time: the tests caught 396 of
  399, and the other three give the same answers; of the app's own rules —
  the form's model, the session's part and the lines of three other files
  this step changed — 326 of 328, the other two the same; of the app's data
  modules, run by themselves against a stand-in database, 89 of 91, the
  other two the same. Driven in a browser with stand-in data only, never
  against the club's database or the server, with no record written, no
  password set and nothing asked of GHIN®: as thirteen viewers, through the
  record in each way it may come, every answer and refusal of the server
  about a number and about a password, the usernames, the write and the
  reading of the member again in each way they may go; 978 states at 390,
  360 and 320 points wide, in Mongolian and English, 2,334 pictures, the
  three widths agreeing state by state on every word, every address and on
  what was read, written and asked — but for the months under the chart of
  the member's own page (19), fewer at 320 points by V1's rule — and the two
  languages on all but the words; and the session's own part — the provider
  the app runs, over a stand-in of the one module that reads the phone's
  identity and the record — in 23 states of its own. Before and after, 2,969
  pairs of pictures of the screens around it — Account with its two sheets,
  the hub in each set of orders and as four other members, a game's page,
  the two wizards, the step before joining, the notices, the lists, the home
  screen and score entry, Account as an admin with each kind of index, every
  screen that draws the top bar this form shares, and the member's own page
  in every state of its own: 2,652 the same; 30 the step's own — the pencil
  of the member's own page, which opens this form where it opened V1's; and
  287 a run's own — 164 with a faint band of the bottom bar at the foot of a
  whole-page picture, 54 with the Account tab's mark in the bar in the other
  of its two drawings, 29 with a few pixels at a rounded corner one level
  off, 10 with a few pixels of the red badge, 11 with the turning mark at
  another angle and 19 with the members' long list at another length — each
  kind seen either way on either build when 33 of the states were taken
  three times more on each. Of the 1,412 cases logged, 1,396 are the same,
  15 the pencil's, and in one three askings sent together were logged in
  another order, once, on the build before. And the rules and the model went
  through the two halves of the member's record, everybody's public record,
  the club's circles and the server's answers about a number with one place
  wrong — from five beginnings, then function by function — 151,984 readings
  in the last pass: none stopped, none ran without an end, and nothing was
  found to set right; of 216 faults planted in the rules and the model, the
  script that does this noticed 183 in the samples it was run on, and of the
  33 it let by — a wrong word or figure at the most — 32 make a test fail
  and the other one changes no answer.
- **Not done**: seen on a phone; a real record written, a real password
  set, or the real server asked; the three parts of the design named above;
  the questions in `TASKS.md` («V2, the member's own details») — among them
  whether an account is to be deleted from the app, what the two switches
  are to do once the app is sent notices of its own, and whether the page
  should go back after a save, as V1's does.

## 2026-12-11 (V2: the member's own page, 19)

«Профайл ба гандикап» (`/account/profile`, under the Account tab) is the V2
app's own now: the member's card; for a member who is shown GHIN® the
Handicap Index® card, the Course Handicap™ from each tee of the club's
courses, the scores the index is worked out from, and how the index moved
over a year; and six figures of the member's time in the club. Until now
Account's row opened V1's profile over the app. **The page writes nothing.**
It reads the database, and where what the server keeps of the member at
GHIN® is a day old or not there it asks the server to read GHIN® again, as
V1's page does — which reaches the real GHIN® service through the real
server, and makes the server store what it said. The page was built with the
data layer replaced: the club's database was not read, and nothing was asked
of the server or of GHIN®.

- **`packages/core/src/ghin-record.js`, new** — the two records the server
  keeps of what GHIN® said of a member, the golfer with their index
  (`soundGhin`) and the scoring record (`soundGhinScores`), copied for a
  page to read: every place a page reads is held to the kind of thing it
  should hold — a day is a day of the calendar, a score a whole number of
  strokes, a name words on one line — and to the length the server keeps it
  at; a place that holds anything else is as though it were not there. The
  rules of `ghin.js` read the copy as they read the record, and a record
  made of what GHIN® ordinarily says comes back, in those places, as it was.
- **`packages/core/src/index-history.js`, new** — the chart of the index
  over a year, apart from any screen: V1's own places, to the tenth of a
  pixel (`src/ghin-history.js`: `ghinHistoryLayout`, `ghinHistoryNearest`) —
  the points, the lowest, the highest and the index now, the layout at a
  width, and the change nearest to a finger. It parts from V1 in two places,
  which the head of the file names: the history is read from a record read
  soundly, and the day the record was read counts only where it is a day a
  record can be of.
- **`packages/core/src/member-profile.js`, new** — who the member is as the
  page reads them (`soundViewer`) and the six figures the page counts
  (`profileCounts`), which V1's page carries inline (`src/app.js`:
  `renderProfile`). Five partings, named in the head of the file: the
  member's record is read as far as it can be; 'all' is no circle of a
  member's own; a game's invited members are a list, or the map a database
  makes of one; who follows whom is counted as the members' list reads it;
  and nothing but a list or a map is gone through, no further than a
  thousand places.
- **`packages/core/src/member-list.js`, `record-kinds.js`** — what the three
  share with the members' list is the list's own (a line of words, an index
  as GHIN® writes one, a GHIN® number, a member's circles); and a number
  nought is kept with no sign (`plainNumber`), so that an index which
  reaches a page as «-0» is nought there and on the members' list.
- **Tests, in `test:mp`**: `scripts/test-ghin-record.mjs` (17),
  `scripts/test-index-history.mjs` (9) and `scripts/test-member-profile.mjs`
  (13), new, and `scripts/test-member-list.mjs` (25): each runs V1's own
  lines beside the file, over records of every kind the server keeps, and
  says wherever the file parts from V1 on purpose, how. **V1 is not
  rewired** to any of the three and behaves as before.
- **In the app** (`apps/mobile`): `src/profile/profile-model.ts`, new — who
  is shown GHIN®, which of two readings of a record the page goes by, what
  the server is to be asked for and how soon it may be asked again, and
  every word, figure, row and mark of the page and its chart, worked out
  from the records, the member and the clock alone; 39 tests.
  `use-profile.ts`, new — what is read and when: the member's own record at
  every visit, the two stored records once it has answered, the server once
  for each record on a visit and again only ten minutes on, the games and
  the two lists of followers for as long as the page is in front.
  `profile-parts.tsx` and `profile-screen.tsx`, new — the card, the index
  card, the tees, the scores, the chart and the figures, and the screen they
  stand on. `src/app/(tabs)/account/profile.tsx`, the route; the Account
  tab's stack holds the member's screen, the notices and this page.
  `src/data/ghin.ts`: `loadGhinRecords`, `askGhinIndex`, `askGhinScores`;
  `data/members.ts`: `loadOwnRecord`; `data/web.ts`: `openV1Form`;
  `data/functions.ts`: `callAsMember`, and a refusal's code, message and
  wait are taken only where they are a word, a word and a number. The top
  bar shared with the food, coaching, members' and ranking screens can carry
  a button at its right (`TopBar`: `aside`); `i18n/dates.ts` names a month
  in brief (`briefMonth`); `i18n/marks.ts` has «Low H.I.™»; 44 words in each
  language.
- **Account's row «Профайл ба гандикап» opens the app's own page.** The
  pencil on that page opens V1's form for the member's own details over the
  app until the app has its own (20); what was changed there is on the page
  when the member is back.
- **Where the page parts from V1's**, on purpose (`apps/mobile/README.md`,
  «The member's own page (19)», has the fifteen): the layout is the
  design's; the index card is always there for a member who is shown GHIN®,
  and says what is going on where there is no index; each record is read as
  far as it can be; the member's record is read afresh; the server is asked
  once for each record on a visit; a tee is named by its colour; a Course
  Rating™ is written to one decimal place; eight scores before «Бүгдийг
  харах»; a figure that is not known is «—» and never nought; a Score
  Differential™ below nought is written with a minus sign and never a
  hyphen; each mark carries its symbol where the page first names it; a day
  is written «2026.05.10».
- **Set right on the way**: a refusal's code, message and wait are taken
  only where they are a word, a word and a number, and an index that reaches
  a page as «-0» is nought, here and on the members' list — each with a
  test; the chart's side figures stand on one line each, and the head of the
  scores' first column has its room on the English page — both seen in the
  pictures; on a page come back to, the records of GHIN® are read once the
  member's own record has answered, where they were read before it; and a
  page left open asks the server again when ten minutes have passed, where
  it never did — a rule of the model's, with a test. The last two came from
  reading what the pages said they had read and asked.
- **Checked**: `npm run test:mp` (1577 tests) and the app's `npm test`
  (950), `tsc`, lint, V1's build and the Android bundle. Lines of the three
  shared files changed on purpose, one at a time: the tests caught 477 of
  481, and the other four give the same answers; of the app's model, 477 of
  479, the other two the same; of the new lines of the app's data modules,
  run by themselves against a stand-in database, all 63. Driven in a browser
  with stand-in data only, never against the club's database or the server,
  and nothing asked of GHIN®: twenty-two records of what the server keeps of
  a member and every answer and refusal of the server, as ten viewers; 570
  states at 390, 360 and 320 points wide, in Mongolian and English, 1,218
  pictures, the three widths agreeing state by state on every word, every
  address and on what was read and asked — but for the months under the
  chart, fewer at 320 points by V1's rule, and the change a finger falls on
  among a hundred and fifty — and the two languages on all but the words.
  Before and after, 2,360 pairs of pictures of the screens around it —
  Account with its two sheets, the hub in each set of orders and as four
  other members, a game's page, the two wizards, the step before joining,
  the notices, the lists, the home screen and score entry, Account as an
  admin with each kind of index, and every screen that draws the top bar
  this page shares: the menu and the checkout, the member's orders,
  coaching's first page, a coach's page and a program's page, the members'
  list, the ranking and a season's figures: 2,193 the same; 18 the step's
  own — Account's row to this page, whose second line for a member who is
  not shown GHIN® says «Статистик» now; and 149 a run's own — 41 with the
  bottom bar a shade off, 61 with the Account tab's mark in the bar in the
  other of its two drawings, 26 with a few pixels at the rounded corners of
  a stand-in picture or a card, 10 with a few pixels of the red badge on
  Account's row of notices, 5 with the turning mark of a write on its way at
  another angle and 6 with the members' long list at another length:
  twenty-five such states, some of each kind, were taken three times more on
  each build, and each kind came out either way on either. What the pages
  said, read, wrote and opened was the same on both builds in 1,113 of the
  1,127 cases logged, and differed by that line alone in the other 14. And
  the rules and the model went through the two records of GHIN®, the
  member's own record, the games, who follows whom and the server's answers
  with one place wrong — from ten beginnings, then function by function —
  684,791 readings in the last pass: none stopped, none ran without an end,
  and nothing was found to set right; of 250 faults planted in the rules and
  the model, the script that does this noticed 172 in the samples it was run
  on, and of the 78 it let by — a wrong word or figure at the most — 74 make
  a test fail and the other four change no answer.
- **Not done**: seen on a phone; a real record of GHIN® read, or the real
  server asked; the app's own form for the member's details (20), which the
  pencil stands in for with V1's; the questions in `TASKS.md` («V2, the
  member's own page») — among them that a member who is not shown GHIN® sees
  no handicap at all until the switch is opened to members, both sets of
  tees for a member whose record says neither a man nor a woman, and whether
  the home screen's index block should lead here.

## 2026-12-10 (V2: a season's eagles and birdies and its figures, 18b)

The two other tabs of the ranking's screen (`/club/ranking`, under the
«Клуб» tab) are the V2 app's own now. «Eagle · Birdie»: how many of each
were made in a season, the hole with the most, and a table for every
course they fell on, hole by hole. «Статистик»: a season's tournaments,
its people, its rounds and matches, its lowest round, its formats and its
champions, twenty at a time. One season is chosen over both, in a strip of
years. Until now a press on either tab opened V1's statistics page over
the app. **The two tabs only read** — the tournaments, and nothing else —
and the figures follow the play while a tab is looked at. The club's real
tournaments were not read while they were built.

- **`packages/core/src/club-seasons.js`, new** — what V1's model of its
  statistics page does (`src/club-stats.js`: `seasonYears`,
  `defaultSeasonYear`, `seasonStats`, `championsWall`, `holeStats`, which
  `src/public-home.js` draws), apart from any screen: the seasons there
  are (`seasons`), the one a page opens on (`seasonNow`), the season a
  tournament belongs to (`seasonOf`), one season in numbers with its
  champions (`season`), and where its eagles and birdies fell
  (`seasonHoles`). It works nothing out of a tournament a second time —
  who won is the tournaments' list's reading, the lowest round a results
  page's, a card the score entry's — and adds up. **V1's page is not
  rewired** and behaves as before.
- **`scripts/test-club-seasons.mjs`, new**, 30 tests, in `test:mp`: it
  runs V1's model beside the shared file, over seasons made of every kind
  of tournament the app knows, and shows each place where the file parts
  from V1.
- **Where the shared rule parts from V1's model, on purpose** (the head of
  the file names the nine): a season is the year of a tournament's first
  day as the tournaments' list reads a day, and a first day that is no day
  puts a tournament in no season; of a tournament still to come, itself,
  its format and the people entered are counted and nothing else; which
  results a tournament has is the list's choice, so a champion's row names
  what the tournament's own row names; a person is counted once; of rounds
  level on the lowest the earliest is named; eagles and birdies are
  counted in one place, over every card with a hole in; a course is the
  registry's own record, and one nobody has a card on is left out; the
  totals over the courses and the best hole of them all are the rule's;
  and what stands level is ordered by the letters' own numbers, the same
  on every phone.
- **`packages/core/src/tournament-record.js`** (V2's reading of a
  tournament; V1 does not go through it): a tournament's first day and its
  last are held to a short word, sixty-four letters at most where a day is
  ten — a day is read again every time tournaments are put in order or a
  season is counted — and the member a line was saved for, on a board from
  before scores were kept in the app, is held to a key.
  `scripts/test-tournament-record.mjs` says both, and hands each of its
  records with one place wrong to the season's rule besides.
- **In the app** (`apps/mobile`): `src/ranking/season-model.ts`, new —
  which season is shown, the two pages' figures, rows, tables and tints,
  and what a screen reader is told, worked out from the tournaments, the
  viewer and the clock alone; 24 tests. `season-views.tsx` and
  `season-parts.tsx`, new — the two tabs, and the strip of years, the
  figures, the lowest round, the champions' rows and the courses' tables
  that they are drawn from. `ranking-screen.tsx`: three tabs of one
  screen, each drawn when it is first opened and then kept as the member
  left it; the tournaments are watched only while one of the season's two
  is the tab chosen and the screen is in front. `use-ranking.ts`: the
  ranking is read while «Чансаа» is the tab chosen, where it was read
  whenever the screen was in front. `ranking-model.ts`,
  `ranking-parts.tsx`: every tab is a tab (`STATS_PAGE` is gone).
  `src/play/tournaments-model.ts`, `tournament-list.tsx`: the lines that
  say who leads or who won (`resultLines`, `ResultLine`) are handed out,
  so a champion's row says it as the tournament's own row does; the list
  itself is as it was. `src/i18n/index.ts`: the two tabs' words, in
  Mongolian and English — five of V1's keys with V1's words, and nine of
  the app's own.
- **`src/play/tournament-screen.tsx`, set right on the way**: a
  tournament's page let go of its first tab the first time the member
  left it, and drew it anew when they came back, while every tab they had
  chosen was kept as it was left. The first is kept like the rest now.
- **Checked**: `npm run test:mp` (1537 tests) and the app's `npm test`
  (910), `tsc`, lint, V1's build and the Android bundle. Lines of the rule
  changed on purpose, one at a time: the tests caught 201 of 203, and the
  other two give the same answers; of the app's model, 319 of 324, the other
  five the same. Driven in a browser with stand-in data only, never against
  the club's tournaments: thirteen sets of tournaments as seven viewers, at
  three clocks; 468 states at 390, 360 and 320 points wide, in Mongolian and
  English, 996 pictures, the three widths agreeing state by state on every
  word of the two tabs, every address and every read, and the two languages
  on all but the words. Before and after, 1,614 pairs of pictures of the
  screens around them — the «Чансаа» tab of the same screen, a tournament's
  page tab by tab, the tournaments' lists, the Match Center and a match's
  page, the scorecard, the flights and the results, the hub in each set of
  orders and as four other members, a game's page, the two wizards, the step
  before joining, Account with its two sheets, the notices, the lists and
  the home screen: 1,582 the same; 29 with the bottom bar a shade off; and 3
  with a few pixels of the red badge on Account's row of notices or of a
  stand-in picture's corners, which are a run's own — taken three times more
  on each build, the badge came out each way on each, and the hub's picture
  the same on both every time. None is the step's own, and what the pages
  said, read, wrote and opened was the same on both builds in all 798 cases
  logged. And the rule and the model went through the tournaments and the
  member's record with one place wrong — from five beginnings, then function
  by function — 257,886 readings in the last pass: none stopped, none ran
  without an end, and nothing was found to set right; of 52 faults planted
  in the rule and the model, the script that does this noticed 51, and the
  other is answered by the app's reading before the rule is handed anything.
  Three things that came to light on the way were set right: a tournament's
  day is held to a short word, and a count has its thousands apart, each
  with a test; and a tournament's page keeps its first tab, seen in a
  browser on the build before and on the final one.
- **A count set right**: the ranking's entry below, and the README with it,
  said that step's pages were the same on both builds in 636 cases logged.
  There were 624 — nine of the count held nothing, and three were a run's
  own lines, not a page's.
- **Not done**: seen on a phone; a real tournament read; the season's
  eagles and birdies on the home screen, which V1's has; the questions in
  `TASKS.md` — among them whether a team's round should stand beside a
  single player's as the lowest of a season, and what a season before
  scores were kept should say where it cannot know.

## 2026-12-10 (V2: the ranking, 18)

The hub's «Чансаа ба статистик» row opens the V2 app's own screen now
(`/club/ranking`, under the «Клуб» tab): the club's ranking — each row's
place, name and points, and how it moved since the ranking before — twenty
rows at a time, with the member's own place over the list where the list
names them. Until now the row opened V1's statistics page over the app.
**The screen only reads**: a ranking is still uploaded on V1's admin page.
It is the first of two steps — the screen's two other tabs, «Eagle ·
Birdie» and «Статистик», open V1's statistics page until the next (18b).
The club's real ranking was not read while it was built.

- **`packages/core/src/club-ranking.js`, new** — what V1's page and the
  panel on its home page do (`src/app.js`: `renderRankingPage`,
  `renderHomeRanking`, `rankingRowHTML`, `rankingDeltaHTML`,
  `formatRankingPoints`), apart from any screen: the ranking as far as it
  can be read (`soundRanking`), points as they are shown (`pointsText`),
  the words of a name (`nameWords`) and which row is a member's own
  (`rankingMine`). **V1's pages are not rewired** and behave as before;
  how an upload becomes a ranking (`packages/core/src/ranking.js`) is not
  touched.
- **`scripts/test-club-ranking.mjs`, new**, 19 tests, in `test:mp`: it
  keeps V1's own lines as they stood on 2026-12-10 and holds the shared
  file to them, row for row, over rankings made the way V1 makes one — an
  upload, and another after it — and then shows each place where the file
  parts from V1. Its first test reads V1's two files and fails when one of
  those lines is no longer in them.
- **Where the shared rule parts from V1's page, on purpose** (the head of
  the file names the five): the record is read as far as it can be — a
  thousand rows at most, a place of the list that holds no record or no
  name is no row, a name is words on one line of sixty letters at most; a
  place is a whole number from 1 to 9,999, and anything else is none;
  points take one figure after the point only where they are a number
  written plainly, a comma with three figures after it is left as it
  stands, and any other word is shown as it stands where it has twelve
  letters at most; a row is new only in a ranking where some row holds a
  place from before; and the member's own row is found, by name.
- **`packages/core/src/member-list.js`**: `lineOf` — words on one line,
  cut to so many letters and never in the middle of one — is exported;
  the ranking reads its names with it. Nothing else there changed.
- **In the app** (`apps/mobile`): `src/ranking/ranking-model.ts`, new —
  the page's rows, the member's own place, which columns the list needs
  and how wide, the day of the upload and what a screen reader is told,
  worked out from what was read and the viewer alone; 14 tests.
  `use-ranking.ts`, new — what the screen reads and when.
  `ranking-screen.tsx` and `ranking-parts.tsx`, new — the screen, and
  the tabs, the line of the upload's day, the member's band and the list
  that it is drawn from. One route, `src/app/(tabs)/club/ranking.tsx`.
  `src/data/ranking.ts`, new — the moment of the upload, and the rows
  from the first on, a thousand at most, asked for by key.
  `src/club/club-model.ts` and the hub: «Чансаа ба статистик» is the
  app's (`CLUB_PAGES` is gone: every row of the hub opens a screen of the
  app). `src/i18n/index.ts`: the screen's words, in Mongolian and English
  — V1's keys with V1's words, and three of the app's own.
- **Checked**: `npm run test:mp` (1507 tests) and the app's `npm test`
  (886), `tsc`, lint, V1's build and the Android bundle. Lines of the rule
  changed on purpose, one at a time: the tests caught 255 of 265, and the
  other ten give the same answers; of the app's model, 127 of 128, the other
  the same. Driven in a browser with stand-in data only, never against the
  club's ranking: twenty-four rankings as six viewers, and reads that are
  refused, late or never answered; 363 states at 390, 360 and 320 points
  wide, in Mongolian and English, 762 pictures, the three widths agreeing
  state by state on every word, every address and every read, and the two
  languages on all but the words. The data module's two reads, which no
  picture runs, were run against a stand-in for the database's module.
  Before and after, 1,778 pictures of the screens around it — the hub in
  each set of orders and as four other members, a game's page, the two
  wizards, the step before joining, Account with its two sheets, the
  notices, the lists and the home screen, and under the «Клуб» tab the
  member's orders, coaching's first page, a coach's page, a program's page
  and the members' list: 1,604 the same; 58 with the bottom bar a shade off;
  82 with a few pixels of one of the bar's icons, of the red badge on
  Account's row of notices or of a stand-in picture; 17 a spinner at another
  point of its turn; and 17 the members' long list in a whole-page picture
  of another length, which is a run's own — taken again, each build gave
  each length, and two pictures of one length were the same picture. None is
  the step's own, and what the pages said, read, wrote and opened was the
  same on both builds in all 624 cases logged. And the rule and the model
  went through the ranking and the member's record with one place wrong —
  from five beginnings, then function by function — 875,464 readings in the
  last pass: none stopped, none ran without an end, and nothing was found to
  set right; of 88 faults planted in the rule and the model, the script that
  does this noticed 86, and the other two change no answer. Three faults
  that came to light on the way were set right, each with a test: a word
  where points stand was shown in part; the member's own names were taken as
  they stood, where a row's are read as far as they are words; and a word of
  any length was read to its end before it was turned away.
- **Not done**: seen on a phone; a real ranking read; the «Eagle ·
  Birdie» and «Статистик» tabs (18b: the entry above); an upload that
  names the member, so
  that a row is a member's and not a name's; the first ten of the ranking
  on the home screen, which V1's has; a pull to read the ranking again.

## 2026-12-10 (V2: the members' list, 17)

The hub's «Гишүүд» row opens the V2 app's own list now (`/club/members`,
under the «Клуб» tab): everyone in the club by name, a tab for each
circle with how many it holds, a search over every member, the star that
follows a member, and a panel for one member — who they are, and their
bank details with «Хуулах». Until now the row opened V1's page over the
app. **One press writes, and it is real**: the star follows a member, or
stops, in the database V1 uses. No real member was read, followed or
unfollowed while it was built.

- **`packages/core/src/member-list.js`, new** — what V1's page and its two
  dialogs do (`src/app.js`: `renderUsersList`, `showUserDetailsModal`,
  `showBankDetailsModal`, `MN_BANKS`, `bankLabel`, `communityLabel`,
  `followBtn`; `src/store.js`: `loadAllUsers`, `followUser`,
  `unfollowUser`), apart from any screen: who is listed (`soundMembers`),
  the circles (`soundCircles`, `circleTabs`, `membersIn`, `circleNames`),
  a member's Handicap Index® as GHIN® gave it (`memberIndexes`), a bank's
  name and a member's bank details as they are shown and copied (`BANKS`,
  `bankLabel`, `soundBank`, `noBank`, `bothText`), and what a follow
  writes (`followWrites`). **V1's page and store are not rewired** and
  behave as before.
- **`scripts/test-member-list.mjs`, new**, 24 tests, in `test:mp`: it
  keeps V1's own lines as they stood on 2026-12-10 and holds the shared
  file to them — who is listed, the circles a viewer is shown and their
  counts, a circle's name, the banks' names in both languages, what is
  copied, and the two places a follow writes — and then shows each place
  where the file parts from V1. Its first test reads V1's two files and
  fails when one of those lines is no longer in them.
- **Where the shared rule parts from V1's page, on purpose** (the head of
  the file names the nine): a record is read as far as it can be, each
  name on one line of sixty letters at most and never cut in the middle
  of a letter; a member is listed under the key the record is kept at; a
  record with no name is nobody to list; five thousand members at most; a
  circle is read as far as it can be; an account number and an IBAN are
  shown whole or not at all, and not where one holds a sign that is not
  seen, a letter of a script written from the right or a letter written
  in two halves; what is copied is what is shown; following is one write
  to both places; and a Handicap Index® is read only as GHIN® writes one,
  none beyond fifty-four.
- **In the app** (`apps/mobile`): `src/members/members-model.ts`, new —
  the list's rows, their order, the tabs, what a search finds and a
  member's panel, worked out from what was read and the viewer alone; 21
  tests. `use-members.ts`, new — what the list reads and when.
  `members-screen.tsx` and `members-parts.tsx`, new — the screen, and the
  tabs, the head of the columns, a member's row and the panel that it is
  drawn from. One route: `src/app/(tabs)/club/members.tsx`.
  `src/data/members.ts`: the public list as the database hands it over,
  kept ten minutes (`loadDirectoryRaw`; the picker's `loadDirectory` is
  the same read), one member's bank details, three places read by
  themselves and nothing kept (`loadBank`), and a follow as one write to
  both places (`follow`, `unfollow` — **the game page's star writes that
  way too now**). `src/data/ghin.ts`: every member's index, for a viewer
  who is shown GHIN® (`loadGhinIndexes`). `src/data/clipboard.ts`, new —
  a line of text put into the phone's clipboard, never read from it.
  `src/club/club-model.ts` and the hub: «Гишүүд» is the app's
  (`CLUB_PAGES.members` is gone). `src/i18n/index.ts`: the list's words,
  in Mongolian and English — V1's keys with V1's words, and the app's
  own.
- **Shared parts changed with it.** `src/ui/sheet.tsx`: a sheet says how
  many lines its title may take (`titleLines`; every sheet there was
  keeps its one). `src/food/food-parts.tsx`: the search field takes its
  own words (`placeholder`, `label`; the menu's are as they were).
  `src/ui/icons.tsx`: a card. `src/i18n/marks.ts`, `formatHandicapIndex`
  — **the index on the home screen and on Account goes by it too**: an
  index the Handicap Committee has set is shown, with the letter GHIN®
  writes after it («12.3M»; it was «—» on both until now);
  only a word or a number is read, and a word as a number only where it
  is written as one — a blank word was «0.0» and is none now, as are
  «0x10», «1e1» and «.5»; and nought has no sign however it comes to be
  written.
- **A new module: `expo-clipboard`** (~58.0.4, the version Expo SDK 58
  names for it in `bundledNativeModules.json`), added with npm since
  `npx expo install` cannot run where this was built. Without it nothing
  can be copied on a phone.
- **Checked**: `npm run test:mp` (1488 tests) and the app's `npm test`
  (873), `tsc`, lint, V1's build and the Android bundle. Lines of the rule
  changed on purpose, one at a time: the tests caught 345 of 346, and the
  other gives the same answers; of the app's model and the index's
  formatter, 251 of 254, the other three the same. Driven in a browser
  with stand-in data only, never against the club's: eight lists of
  members and reads that fail, never answer or answer late; 145 states at
  390, 360 and 320 points wide, in Mongolian and English, 1,848 pictures,
  the three widths agreeing state by state on every word, every address,
  every read, every write and every copy; each copy read back from the
  browser's own clipboard. The data modules' reads and their one write,
  which no picture runs, were run against a stand-in for the database's
  module. Before and after, 3,424 pictures of the screens around it — the
  hub, a game's page, the two wizards with their clock sheet, the step
  before joining, Account with its two sheets, the notices, the lists, the
  home screen and Account with each kind of index GHIN® can give, the food
  menu with its search field, the checkout, the member's orders, and every
  state of coaching's first page, of a coach's page with the steps that
  book a lesson and move one, and of a program's page with the step that
  asks to join it: 3,129 the same; 279 with the bottom bar a shade off — a
  faint band at the foot of a whole-page picture, or a few pixels at one
  of its icons — a spinner at another point of its turn, or a few pixels
  of a picture or of the red badge on Account's row of notices: each a
  run's own, which the build before this step shows as well; and 16 the
  home screen and Account with an index the Handicap Committee has set,
  which is shown now, with its letter («12.3M» and «+54.0M», where there
  was «—»). And the rule and the model went through the list, a member's
  record, the circles, who follows whom, GHIN®'s records and a member's
  bank details with one place wrong — from three beginnings, then function
  by function — 385,356 readings in the last pass: none stopped, none ran
  without an end, and nothing was found to set right. Three faults that
  came to light on the way were set right, each with a test: a long name
  could be cut in the middle of a letter written in two halves; a blank
  word was read as the index «0.0», on the home screen and on Account too;
  and the signs no account number is shown with did not take in every sign
  that is not seen.
- **Not done**: seen on a phone; a real member followed or unfollowed, a
  real account copied; a member's phone number, which V1's panel shows
  and the app's does not until it is decided who may see one; the way
  from the panel to a member's GHIN® scores; a member's picture; the
  count on the hub's row.

## 2026-12-10 (V2: a program's page, joining and leaving, 16c)

A program's row on coaching's first page and on a coach's page opens the
program's own page in the V2 app now (`/club/coaching/p/{coach}/{program}`,
under the «Клуб» tab): its poster, what it is and for whom, whose it is,
what it says of itself and its prices. «Бүртгүүлэх» on it opens the step
that asks to join at one of those prices (`/join-program/{coach}/{program}`),
with a note for the coach, and a member who has asked is told so on the
page, with the coach's number, and takes the request back there. Until
now both were V1's page and its dialog. **Two presses write, and each is
real**: «Бүртгүүлэх» on the step leaves the coach a request, «Бүртгэлээ
цуцлах» on the page takes it back — and each sends the coach a notice. No
real program was read, asked for or left while they were built. It is the
third of coaching's three steps: a coach's desk, with the form that makes
a program, still opens V1's pages.

- **`packages/core/src/program-joining.js`, new** — what V1's page of a
  program and its dialog do around the shapes of `coaching-programs.js`
  (`src/coaching-program-page.js`: `renderProgramPage`, `joinDialog`;
  `src/store.js`: `enrollInProgram`, `leaveProgram`; `src/app.js`:
  `coachNotify`), apart from any screen: a program's page
  (`programPage`), a poster as it is kept (`soundPoster`), and the two
  changes (`joinProgram`, `leaveProgram`). **V1's pages and store are not
  rewired** and behave as before. `member-coaching.js` hands it one more
  of its own helpers (`amountOf`); nothing else in it changed.
- **`scripts/test-program-joining.mjs`, new**, 25 tests, in `test:mp`: it
  keeps V1's own lines as they stood on 2026-12-10 and holds the shared
  file to them — who is shown a program and what the page offers each,
  the prices, what a request writes for every price of every program
  V1's form makes, what taking it back writes, and the notices — and then
  shows each place where the file parts from V1. Its first test reads
  V1's three files and fails when one of those lines is no longer in
  them.
- **Where the shared rule parts from V1's page, on purpose** (the head of
  the file names the eight): a program is read as the first page reads
  one, as far as it can be; a price is known by the place it is kept at,
  and a request names that place; a price can be asked for only where a
  request for it can be kept as the member is shown it; a request is
  checked before it is sent, against the coach, the program and the
  member's own request as they are read at the press; a note is cut
  between two letters; a request's moment is the clock's that was handed
  in; a request is taken back by removing what is there of it; and when
  nothing was asked, why is told.
- **In the app** (`apps/mobile`): `src/coaching/program-model.ts` and
  `join-program-model.ts`, new — the page's and the step's rows and
  words, the notices' lines, the poster's box and what is read back,
  worked out from what was read and the member alone; 46 tests.
  `use-program.ts`, new — what the two read, live and only while they are
  looked at, the poster once and by itself, the coach's number only once
  a request stands. `program-screen.tsx`, `join-program-screen.tsx` and
  `program-parts.tsx`, new — the screens, and the poster in its box and
  over the whole phone, the coach as a row, and a price as a line and as
  a choice that they are drawn from. `program-joined.ts`, new — the word
  a request leaves for the page, which is then drawn from its top.
  `src/data/coaching.ts`: one program, the member's request to join it,
  the program on their own list and its poster (`onProgram`,
  `onProgramRequest`, `onListedProgram`, `loadPoster`);
  `src/data/coaching-changes.ts`: a request and its taking back (`join`,
  `leave`), one at a time and none with no connection.
  `src/coaching/coaching-model.ts`: the two new addresses
  (`COACHING_ROUTES.program`, `.join`), V1's form for a program among the
  pages still V1's (`COACHING_PAGES.edit`, in place of the program's
  page), and for whom a program is, as a word the page shares with the
  rows (`levelWord`). `coaching-screen.tsx` and `coach-screen.tsx`: a
  program's row opens the app's page. Two routes:
  `src/app/(tabs)/club/coaching/p/[coach]/[id].tsx` and
  `src/app/join-program/[coach]/[id].tsx`. `src/i18n/index.ts`: the
  page's and the step's words, in Mongolian and English — V1's keys with
  V1's words, and twelve of the app's own.
- **Checked**: `npm run test:mp` (1464 tests) and the app's `npm test`
  (851), `tsc`, lint, V1's build and the Android bundle. Lines of the rule
  changed on purpose, one at a time: the tests caught 191 of 195, and the
  other four give the same answers; of the app's two models, with the
  first page's model where the new screens share it and the word a request
  leaves, 276 of 278, the other two the same. Driven in a browser with
  stand-in data only, never against the club's: four sets of stand-in
  programs and reads that fail, never answer or answer late; 244 states at
  390, 360 and 320 points wide, in Mongolian and English, 3,186 pictures,
  the three widths agreeing state by state on every word, every address,
  every read, every write and every notice, but that the step's two
  buttons stand one over the other at 320. Before and after, 2,341
  pictures of the screens around them — the hub, a game's page, the two
  wizards with their clock sheet, the step before joining, Account, the
  notices, the lists, the food menu, the checkout, the member's orders,
  every state of coaching's first page and of a coach's page, and the
  steps that book a lesson and move one: 2,164 the same; 159 with the
  bottom bar a shade off at the foot of a whole-page picture, a spinner at
  another point of its turn or a few pixels of a picture; and 18 a
  program's row pressed, which opens the app's own page now. And the rule
  and the two models went through a program, its coach's record and
  member's record, its poster, the coach's number, the member's own
  request and the program on their own list with one place wrong — from
  three beginnings, then the two presses against a stand-in — 203,502
  readings: none stopped, none ran without an end, and nothing was found
  to set right.
- **Not done**: seen on a phone; a real request made or taken back; a
  coach's desk and the form that makes a program, which stay V1's; the
  poster made larger than the phone shows it whole.

## 2026-12-10 (V2: a coach's page, booking a lesson and moving one, 16b)

A coach's row on coaching's first page opens that coach's own page in the
V2 app now (`/club/coaching/c/{coach}`, under the «Клуб» tab): who they
are, what they say of themselves, their programs and their times to come
day by day. A time on it opens the step that books it
(`/book-lesson/{coach}/{time}`), once or for the same hour week after
week, and «Цаг солих» on a lesson opens the step that moves it
(`/move-lesson/{coach}/{time}`): onto one of the coach's open times at
once, or to a day and an hour the member asks the coach for. Until now
all three were V1's page. **Three presses write, and each is real**:
«Захиалах» books the time, «Солих» moves the lesson, «Хүсэлт илгээх»
leaves the coach a request — and each sends the coach a notice. No real
time was read, booked or moved while they were built. It is the second of
coaching's three steps: a program's page and a coach's desk still open
V1's pages.

- **`packages/core/src/lesson-booking.js`, new** — what V1's page of a
  coach and its two dialogs do around the arithmetic of `coaching.js` and
  `coaching-programs.js` (`src/coaching-page.js`: `renderCoach`,
  `bookDialog`, `changeDialog`; `src/store.js`: `bookCoachSlot`,
  `bookCoachSlots`, `moveCoachBooking`, `askCoachChange`; `src/app.js`:
  `coachNotify`), apart from any screen: a coach's page (`coachPage`),
  what booking a time offers and the weeks of a series (`bookingOffer`),
  a note as it is sent (`lessonNote`), the lesson a move is about
  (`lessonToMove`), what moving it offers (`moveOffer`), why a time that
  was chosen can no longer be taken (`lostTime`), and the two changes
  (`bookLessons`, `moveLesson`). **V1's pages and store are not rewired**
  and behave as before. `member-coaching.js` hands it four of its own
  helpers (`wordOf`, `byKey`, `programRow`, `standing`); nothing else in
  it changed.
- **`scripts/test-lesson-booking.mjs`, new**, 38 tests, in `test:mp`: it
  keeps V1's own lines as they stood on 2026-12-10 and holds the shared
  file to them — which coach has a page, which times are shown and which
  can be taken, the weeks of a series and what is sent for them, what a
  refusal is told as, when a lesson moves at once and when the coach is
  asked, and the notices — and then shows each place where the file parts
  from V1. Its first test reads V1's three files and fails when one of
  those lines is no longer in them.
- **Where the shared rule parts from V1's page, on purpose** (the head of
  the file names the ten): a coach's record, times and programs are read
  as the first page reads them; an order V1 leaves to the database is
  set; a booking is checked before it is sent, against the coach and the
  times as they are read at the press and by the clock handed in; a
  lesson is repeated only for one of V1's own choices of weeks; the first
  week of a series is the time that was pressed, whenever it begins; a
  note is cut between two letters; the moment a booking or a request
  carries is the clock's that was handed in; when nothing was booked, why
  is told only as far as the database says when it is asked again; a
  lesson is moved only where the first page offers it; and what the
  member was shown is what is sent — a move that has become too late is
  told so, and is not turned into a request unasked.
- **In the app** (`apps/mobile`): `src/coaching/coach-model.ts`,
  `book-model.ts` and `move-model.ts`, new — each screen's rows and
  words, the notices' lines and what is read back, worked out from what
  was read, the member and the clock alone; 64 tests. `use-coach.ts`, new
  — what the three read, live and only while they are looked at, with
  the times asked for only once the database's clock is known.
  `coach-screen.tsx`, `book-screen.tsx`, `move-screen.tsx` and
  `coach-parts.tsx`, new — the screens, and the head of a person, a day's
  times as cells and a week of a series that they are drawn from.
  `lesson-booked.ts`, new — the word a booking leaves for the first page,
  which is then drawn from its top. `src/data/coaching.ts`: one coach's
  record and programs (`onCoach`, `onProgramsOf`) and one time asked
  after by itself (`loadCoachSlot`); `src/data/coaching-changes.ts`: a
  booking and a move (`book`, `move`), one at a time and none with no
  connection, a series asking after the connection again before every
  week but its first. `src/coaching/coaching-model.ts`: the app's own
  addresses of coaching (`COACHING_ROUTES`), and the words the new
  screens share with the first page (`clock`, `lengthAndPrice`,
  `programLine`, `wholeName`). `src/i18n/dates.ts`: a day said whole
  (`wholeDay`). `src/create/sheets.tsx`: the clock sheet can offer other
  hours than a game's (`among`, `per`). Three routes:
  `src/app/(tabs)/club/coaching/c/[id].tsx`,
  `src/app/book-lesson/[coach]/[slot].tsx`,
  `src/app/move-lesson/[coach]/[slot].tsx`. Fifty-one new words in both
  languages: thirty-nine of V1's under V1's keys, twelve the app's own.
- **The ways to them**: a coach's row and «Цаг солих» on coaching's first
  page (`coaching-screen.tsx`; `COACHING_PAGES` in `coaching-model.ts` no
  longer names V1's page of a coach nor V1's page for a move).
- **The app's own choices** (each is in `apps/mobile/README.md`, «A
  coach's page, booking a lesson and moving one (16b)», with the rest):
  what was booked or moved is read back on the step, and after a booking
  the first page is drawn from its top; the steps read the coach's times
  live, and a time taken or withdrawn meanwhile says so before anything
  is pressed; a series lists every week before it is booked, a later
  week with its own price where that is another; a request's day and
  hour are picked on the app's calendar and clock, the hours from 06 to
  23 and the minutes in tens; a change that is slow can be left after
  eight seconds, and takes nothing back; a series is stopped by a lost
  connection; the notices say the day whole; in English, how many were
  booked reads "Booked: 3. Not available: 9.", which is right for one
  lesson too; and on a narrow phone nothing that is a fact is cut short — a moment too long for its line
  goes on between its day and its hour, and under 350 points a row holds
  two times and a step's two buttons stand one over the other.
- **Not in it**: a program's page with joining and leaving (16c), a
  coach's desk — V1's pages still. The design canvas draws none of the
  three screens: they are put together from the app's own pieces. The
  questions for the owner are in `TASKS.md` («V2, a coach's page,
  booking a lesson and moving one»), and what was found in V1's page on
  the way under «V1 coaching, found while V2's first page was built».
- **Checked**: `npm run test:mp` (1439 tests) and the app's `npm test`
  (805), `tsc`, lint, V1's build and the Android bundle. Lines of the rule
  changed on purpose, one at a time: the tests caught 189 of 199, and the
  other ten give the same answers; of the app's three models, with the
  first page's model where the new screens share it, the date helper and
  the word a booking leaves, 240 of 242, the other two the same. Driven in
  a browser with stand-in data only: the first page's sets of coaching and
  reads that fail, never answer or answer late; 230 states at 390, 360 and
  320 points wide, in Mongolian and English, 3,036 pictures, the three
  widths agreeing state by state on every word, every address, every read,
  every write and every notice. Before and after, 1,557 pictures of the
  screens around them — the hub, a game's page, the two wizards with their
  clock sheet, the step before joining, Account, the notices, the lists,
  the food menu, the checkout, the member's orders and every state of
  coaching's first page: 1,429 the same; 116 with the bottom bar a shade
  off at the foot of a whole-page picture, a spinner at another point of
  its turn or a few pixels of a picture; and twelve a coach's row and «Цаг
  солих», which open the app's own screens now. And the rule and the three
  models went through a coach's record, their times and programs, a
  member's lessons and the requests kept for them with one place wrong —
  three stand-in clubs, then the three presses against a stand-in —
  521,353 readings: none stopped, none ran without an end. That pass found
  three things in the new rule, each set right and held by a test since: a
  series from a time on the calendar's last day listed weeks that have no
  day; a request for an open time kept with half a millisecond was
  answered with another moment than it wrote; and an open time at the
  lesson's own moment, kept under another key, could be moved to where V1
  refuses it. **Not seen on a phone; no real time was read, and no lesson
  booked or moved.**

## 2026-12-10 (V2: coaching's first page, 16)

«Дасгалжуулагч» on the club hub, and a lesson's notice, open coaching in
the V2 app now (`/club/coaching`, under the «Клуб» tab): the lessons the
member has booked that are still to come, the programs they asked to
join, the programs on offer, and the coaches with the next time each has
open — read live, and only while the screen is looked at. Until now both
led to V1's page. **Three things on it write, and each is real**:
«Цуцлах» cancels a lesson — the time opens again and the coach is sent a
notice — «Хүсэлтээ буцаах» takes back a request to move a lesson, and
«Жагсаалтаас хасах» takes a lesson whose time the coach withdrew off the
member's list. No real lesson was read or cancelled while it was built.
It is the first of three steps: a coach's own page with the times to
book, «Цаг солих» and a program's page still open V1's pages.

- **`packages/core/src/member-coaching.js`, new** — what V1's page does
  around the arithmetic of `coaching.js` and `coaching-programs.js`
  (`src/coaching-page.js`: `renderHome`; `src/coaching-program-page.js`:
  `programCardHTML`; `src/app.js`: `coachNotify`; the coaching writes of
  `src/store.js`), apart from any screen: the coaches, a coach's times, a
  member's lessons and programs as far as each can be read
  (`soundCoaches`, `soundSlots`, `soundLessons`, `soundPrograms`,
  `wantedStart`), what a page has to read once it has the four lists
  (`hubNeeds`), the page itself (`coachingHub`), a program's price line
  (`programPrice`), the key a read of a coach's times starts from
  (`slotsFrom`), the notice a coach is sent (`coachNotice`) and the three
  changes (`cancelLesson`, `takeBackRequest`, `dropLesson`). **V1's pages
  and store are not rewired** and behave as before.
- **`scripts/test-member-coaching.mjs`, new**, 36 tests, in `test:mp`: it
  keeps V1's own lines as they stood on 2026-12-10 and holds the shared
  file to them — which lessons a member is shown and what can be done
  about each, the programs asked for and on offer, the coaches and the
  order they come in, a program's price line, a coach's prices, the three
  writes and the notice — and then shows each place where the file parts
  from V1. Its first test reads V1's four files and fails when one of
  those lines is no longer in them; another holds the lengths the file
  cuts a word to against those `database.rules.json` names.
- **Where the shared rule parts from V1's page, on purpose** (the head of
  the file names the seven): a record is read as far as it can be, and
  taken in only under a key that can stand in an address; a lesson that
  names no coach or no time that can be found is shown as withdrawn, to
  be taken off the list; so many are listed and no more — sixty coaches,
  a hundred lessons, sixty programs in each list, two thousand times of
  one coach; a time that began more than an hour ago is not read; every
  order V1 leaves to the database is set; a program the member's list
  names twice is listed once; and a change is checked before it is sent —
  nothing is written for a lesson the page did not offer the change for,
  and a cancel is not sent once the twelve hours have come by the clock
  handed in.
- **In the app** (`apps/mobile`): `src/coaching/coaching-model.ts`, new —
  what the page still has to read, its rows and its words, the question
  before a cancel and the notice's line, worked out from what was read,
  the member and the clock alone; 27 tests. `use-coaching.ts`, new — the
  four lists, then a reading of its own for each coach's times, each
  lesson's request and each number wanted, kept while it is asked for and
  the screen is looked at. `coaching-screen.tsx` and `coaching-parts.tsx`,
  new — the screen, a lesson's card, a program's row and a coach's.
  `src/data/coaching.ts`, new — the reads, and the one write;
  `src/data/coaching-changes.ts`, new — the three changes, one at a time
  and none with no connection. `src/data/members.ts`: the records a page
  cannot be drawn without (`loadMembersSurely`) and a coach's number, read
  by itself (`loadCoachPhone`). `src/data/web.ts`: the phone's own dialler
  (`openDialler`). `src/i18n/dates.ts`: a moment said whole
  (`dayAndHour`) and a day in the fewest letters, with its year when it
  is more than half a year off (`briefMoment`).
  `src/app/(tabs)/club/coaching/index.tsx`, new — the route.
  `src/ui/kit.tsx`: the line of parts that breaks only between them
  (`DotLine`) can stand in a row that is read out as one piece (`quiet`),
  and sets its parts a space of their own size apart (`spaceOf`) — 3.5 px
  at the match pages' size, as before. Thirty-seven new words in both
  languages.
- **The ways to it**: the hub's «Дасгалжуулагч» row
  (`src/app/(tabs)/club/index.tsx`; `CLUB_PAGES` in
  `src/club/club-model.ts` no longer names V1's coaching), and a notice
  that names coaching's first page, to the letter
  (`src/notices/notices-model.ts`: a row's target `coaching`;
  `src/app/(tabs)/account/notices.tsx`). A notice that names a page under
  it — a coach's desk — still opens V1's.
- **The app's own choices** (each is in `apps/mobile/README.md`,
  «Coaching (16)», with the rest): the page is drawn when everything it
  needs is there, and a read that is refused is said, with a way to ask
  again; a coach's times are read from an hour back, by the database's
  clock; a coach is named as the app's lists name a member; a coach's
  place has a line of its own and the price line is always there; a
  coach's number is asked for by itself, only while a lesson of theirs is
  too late to cancel, and pressing it opens the phone's dialler; the
  cancel is asked about with which lesson it is and what cancelling does;
  the twelve hours are counted on the database's clock, at the press too;
  one change at a time, none with no connection, and the page stands
  still while one is on its way; a refusal is said under the lesson it
  was asked of; the notice a coach is sent says the day whole
  («Тэмүүлэн Бат · 5-р сарын 18 · Даваа 10:00»), where V1 writes
  «Маргааш»; and on a narrow phone no fact of a row is cut short — a
  line of facts goes on to a next line between two of them, the next
  open time goes under its first words with its «+5» — while a name, a
  program's title and a coach's place end in «…» past their second line.
- **Not in it**: booking a time, moving a lesson, a coach's own page, a
  program's page with joining and leaving, a coach's desk — V1's pages
  still. The questions for the owner are in `TASKS.md` («V2, coaching's
  first page»), and what was found in V1's page on the way in «V1
  coaching, found while V2's first page was built».
- **Checked**: `npm run test:mp` (1401 tests) and the app's `npm test`
  (739), `tsc`, lint, V1's build and the Android bundle. Lines of the
  rule changed on purpose, one at a time: the tests caught 229 of 229,
  and eleven more changes were shown to give the same answers; of the
  app's model, with the two date functions and the notice's target, 211
  of 211, and one more the same. Driven in a browser with stand-in data
  only: thirteen sets of coaching and reads that fail, never answer or
  answer late; 104 states at 390, 360 and 320 points wide, in Mongolian
  and English, 1,392 pictures, the three widths agreeing state by state
  on every word, every address, every read and every write. Before and
  after, 1,097 pictures of the screens around it — the hub, a game's
  page, the wizard, Account, the notices, the lists, the food menu, the
  checkout and the member's orders — and of the match pages, whose lines
  the same part draws: 981 the same; 104 with the bottom bar a shade off
  at the foot of a whole-page picture, a spinner at another point of its
  turn or a few pixels of a picture; and twelve the hub's row and the
  notice, which open the app's page now. And the rule and the screen's
  model went through coaching with one place wrong — three stand-in
  clubs, each place of a coach, a time, a lesson, a request, a program
  and a member replaced by what it should not hold, then the three
  changes against a stand-in — 704,676 readings: none stopped, none ran
  without an end. **Not seen on a phone; no real lesson was read, and
  none cancelled.**

## 2026-12-09 (V2: the member's orders, 15)

«Миний захиалга» on the club hub, and on the checkout once an order is
taken, opens the member's food orders in the V2 app now (`/club/orders`,
under the «Клуб» tab): each order still on its way as a card on yellow —
its four steps, when it was made, where the food is brought and when it is
wanted, its dishes and what they come to — and the others as rows under
«Түүх»; and «Дэлгэрэнгүй» or a row opens an order's own page
(`/club/orders/[id]`). Until now both led to V1's pages. **Nothing is
written by either screen**: the orders, and the restaurant's tables where
an order names one, are only read, and only while a screen is looked at.
No real order or table was read while it was built.

- **`packages/core/src/member-orders.js`, new** — what V1's two pages do
  (`src/app.js`: `renderMyOrders`, `orderStatusChip`, `renderOrderDetail`),
  with the lines of V1's store they go through (`onOrdersChanged`,
  `onOrderChanged`), apart from any screen: an order as far as it can be
  read (`soundOrder`), the member's own among what was read and their
  order (`memberOrders`, `memberOrder`), where an order stands and its
  four steps (`orderStage`, `orderTrack`), how many dishes it is
  (`orderPieces`), whether it is still on its way (`isOnWay`,
  `splitOrders`), the moment a key and a kept time name (`keyMoment`,
  `orderKeyFrom`, `pickupMoment`), and how far back a read reaches
  (`ORDER_READS`, `widerRead`, `readReach`). **V1's pages and store are
  not rewired** and behave as before.
- **`scripts/test-member-orders.mjs`, new**, 37 tests, in `test:mp`: it
  keeps V1's own lines as they stood on 2026-12-09 and holds the shared
  file to them — whose an order is, the newest first, the three words for
  where an order stands, the four steps, where the food is brought, a
  line and the list's one line of dishes — and then shows each place
  where the file parts from V1. Its first test reads V1's two files and
  fails when one of those lines is no longer in them.
- **Where the shared rule parts from V1's pages, on purpose** (the head of
  the file names the seven): an order is known by the key it is kept
  under; an order is read as far as it can be — a line with no name is
  still a line, a count that is none reads as one, a total that is no
  amount is not shown as nought; of two orders made the same moment the
  later key comes first; a time the food was asked for is read only where
  it is one; an order is «on its way» — with the kitchen, or waiting to be
  paid for — for twelve hours after it was made, or after the time it was
  asked for where that is later, and history after that; an order's page
  is the member's own order's; and the orders are read from the newest
  back, five hundred at first and twice as many each time earlier ones
  are asked for, to eight thousand.
- **In the app** (`apps/mobile`): `src/club/orders-model.ts`, new —
  everything the two screens show, worked out from what was read, the
  member, the tables and the clock alone; 22 tests.
  `src/club/orders-screen.tsx`, new — the list; `order-screen.tsx`, new —
  an order's page; `order-parts.tsx`, new — an order's card and a row of
  the history. `src/data/orders.ts`, new — the three reads of `orders/`:
  the newest so many, the last hours' (moved here from `data/club.ts`),
  and one by its key. `src/app/(tabs)/club/`: the tab is a stack of its
  own now — `_layout.tsx`, new; `index.tsx`, the hub (`club.tsx` until
  now); `orders/index.tsx` and `orders/[id].tsx`, new. `src/i18n/dates.ts`:
  the day of a moment in words (`plainDay`), which `clockOrDay` now goes
  through. Twenty-one new words in both languages.
- **The pages that lead to it**: the hub's «Миний захиалга» row and the
  checkout's «Миний захиалга» (`src/food/checkout-screen.tsx`) open the
  list — where the order on its way is the card on top — instead of that
  order's page in V1 (`CLUB_PAGES` in `src/club/club-model.ts` no longer
  names V1's orders).
- **The hub's order row goes by the same rule** (`myOrder` in
  `src/club/club-model.ts`, on `memberOrders` and `splitOrders`): what is
  «on its way» is said once, for the row and the list alike. The hub now
  reads sixty hours back, where it read twelve — as far back as an order
  made in the app can still be on its way, since one asked for tomorrow
  evening is on its way until the morning after — and an order asked for
  a later time stays on the row until twelve hours after that time.
- **The app's own choices** (each is in `apps/mobile/README.md`, «The
  member's orders (15)», with the rest): the orders on their way stand
  apart as cards, as the design draws them, and several are a card each;
  a read that comes back full says from which day it shows and offers
  «Өмнөх захиалгууд»; «Танд захиалга алга байна» is said only when every
  order was read; the moment an order was made and the time the food is
  wanted are said in words («Өнөөдөр · 12:40», «Маргааш · 07:30»); the
  table is named where the restaurant's tables still have it; an order's
  page says how it is paid for; an address that names no key, a key that
  keeps no order and an order somebody else made all read «Захиалга
  олдсонгүй.»; back from an order's page leads to the list, and from the
  list to the hub.
- **Not in it**: cancelling an order and ordering the same again (neither
  is in V1); the game an order was made for; paying a waiting order by
  QPay. The questions for the owner are in `TASKS.md` («V2, the member's
  orders»), and what was found in V1's pages on the way in «V1 food
  orders, found while V2's were built».
- **Checked**: `npm run test:mp` (1365 tests) and the app's `npm test`
  (709), `tsc`, lint, V1's build and the Android bundle. Lines of the rule
  changed on purpose, one at a time: the tests caught 166 of 166, and nine
  more changes were shown to give the same answers; of the app's model,
  149 of 149. In a browser with stand-in data: sixteen sets of stand-in
  orders and reads that fail, never answer or answer late, 121 states at
  390, 360 and 320 points wide in both languages, 726 pictures; the three
  widths agree state by state on every word, every address and every read;
  no page of V1 was opened and nothing was written but by the checkout's
  own runs. Before and after, 783 pictures of the food menu, the checkout
  and the screens around them: 705 the same, 72 a spinner's turn or a few
  pixels of a picture, and six the step's own change — the checkout's
  «Миний захиалга», which opens the app's list now. And the rule and the
  screens' model went through orders with one place wrong, as the member
  and as another: 485,016 readings: none stopped, none ran without an end.
  **Not seen on a phone; no real order was read.**

## 2026-12-09 (V2: the food menu and the checkout, 14, 14b)

«Хоолны цэс» on the club hub and «Хоол захиалах» on a game's page open
the restaurant's menu in the V2 app now (`/menu`), and «Захиалах» there
the step that sends the order (`/checkout`): the menu read live — its
categories, a search through every dish, each dish with its picture, its
names and its price, the cart along the bottom edge, and the game the food
is for — and then the cart read back, who the order is for, where the food
is brought and when, and the order as it was taken. Until now the two
buttons led to V1's pages. **«Захиалах» writes a real order**: one record
where V1's store saves one, paid at the clubhouse, so the kitchen's screen
and its tray app have it at once and the day's count takes it in. Nothing
else is written, and nothing before that press. No real menu, table or
order was read or written while it was built.

- **`packages/core/src/food-order.js`, new** — what V1's two pages do
  (`src/app.js`: `renderFoodOrder`, `renderCheckout`), with the lines of
  V1's store they go through (`loadMenu`, `loadTables`, `createOrder`),
  apart from any screen: the menu and the tables as far as they can be
  read (`soundMenu`, `soundTables`), the menu's order and its categories
  (`menuDishes`, `menuCategories`), what a list shows and what a search
  finds (`menuList`), a dish's words by language and whether it is served
  today (`dishWords`, `servedOn`), the cart (`cartAdd`, `cartTake`,
  `cartQty`, `cartLines`), the games an order can be for (`orderGames`),
  the times that can be asked for (`pickupDays`, `pickupStamp`), who the
  order is for and what stands in its way (`customerOf`, `orderProblem`),
  and the order's key and its record (`newOrderId`, `newOrder`). **V1's
  pages and store are not rewired** and behave as before.
- **`scripts/test-food-order.mjs`, new**, 33 tests, in `test:mp`: it keeps
  V1's own lines as they stood on 2026-12-09 and holds the shared file to
  them — the menu's order, the categories, the search, a dish's words,
  the cart's count and total, the checks before an order, the order's
  record and its key — and then shows each place where the file parts
  from V1, with what V1 does there. Its first test reads V1's two files
  and fails when one of those lines is no longer in them.
- **Where the shared rule parts from V1's pages, on purpose** (the head of
  the file names the twelve): a dish and a table are known by the key
  they are kept under; a dish with no name, or with no price that is a
  whole number of tögrög above nought, is not on the menu; a dish's second
  name is shown only where it says something else; what is typed into the
  search is trimmed; one dish is ordered 99 times at most; a dish that
  can no longer be had is left out of the order and of its total; the
  name, the phone number and the note are kept to a length; a time is
  asked for today or tomorrow, on a ten minutes' mark that has not gone
  by; with no table on record a table is not offered; the member's games
  stand in the order of their start; every dish is asked for by naming no
  category; and a menu has sixty categories at most.
- **In the app** (`apps/mobile`): `src/food/food-model.ts`, new —
  everything the two screens show, worked out from the menu, the tables,
  the cart, the form and the time alone; 29 tests. `src/food/cart-store.ts`,
  new — the cart the two screens share, one member's, kept in the app's
  memory; 13 tests; `use-cart.ts`, new. `src/food/menu-screen.tsx`, new —
  the menu; `checkout-screen.tsx`, new — the step that sends the order
  and reads it back; `food-parts.tsx`, new — the head, the row of
  categories, a dish's row, the cart's bar and the cart read back;
  `food-sheets.tsx`, new — the table to choose and the time to choose.
  `src/data/food.ts`, new — the menu and the tables, read for as long as
  a screen is open, and the order's one write. `src/app/menu.tsx`,
  `src/app/checkout.tsx`, new — the routes, over the tabs.
  `src/create/parts.tsx`: a choice that says words takes a second line
  before it is cut short, and is set as words are (`Choice` with
  `words`); the main button's sum takes a second line too (`MainButton`
  with `sum`); and the side button can be given its width (`SideButton`
  with `width`). Forty-four new words in both languages.
- **The pages that lead to it**: `src/app/(tabs)/club.tsx` — «Хоолны цэс»
  opens the app's menu (`CLUB_PAGES` in `src/club/club-model.ts` no longer
  names V1's); `src/app/(tabs)/play/[id].tsx` — «Хоол захиалах» opens it
  with the game named. `src/app/_layout.tsx`: the two routes.
- **«Clubhouse-д төлөх» on two screens built earlier**: the payment
  choice on the step before joining a booked tee time
  (`src/app/join/[id].tsx`) and on the wizard's last step
  (`src/create/steps.tsx`) is a choice that says words now. A choice's
  label was set with figures of one width, which draws a hyphen as wide
  as a figure — «Clubhouse - д»; it reads as one word now, there as on
  the checkout. Nothing else on the two screens changed.
- **The app's own choices** (each is in `apps/mobile/README.md`, «The
  food menu and the checkout (14, 14b)», with the rest): the menu and the
  tables are read for as long as the screens are open, so a dish switched
  off goes from the list at once, and stays on its line of the cart, in
  grey, out of the count and the total; the game the food is for is a
  field, with the game whose page the menu was opened from chosen first;
  a dish that names no category stands under «Бусад»; a table and a time
  are chosen in a panel over the step; a time that went by while the step
  stood open is asked for again; a phone with no connection sends
  nothing, and says so; an order has one key, made at the first press and
  kept; a slow order says that it is slow, and that leaving does not take
  it back; the order is read back on the step itself, and «Хаах» leads to
  where the menu was opened from; «QPay» is drawn and cannot be chosen,
  as it is switched off in V1; the checkout says in its own words that
  the menu and the tables could not be read; a dish's name takes up to
  three lines, and a category's is cut short where it is longer than a
  narrow phone shows whole; and what the cart comes to is never cut
  short.
- **Not in it**: paying by QPay; an order's own page and the member's
  orders, which are still V1's (15); the Korean names, which are searched
  and not shown. The questions for the owner are in `TASKS.md` («V2, the
  food menu and the checkout»), and what was found in V1's pages on the
  way in «V1 food ordering, found while V2's was built».
- **Checked**: `npm run test:mp` (1328 tests) and the app's `npm test`
  (683), `tsc`, lint, V1's build and the Android bundle. Lines of the rule
  changed on purpose, one at a time: the tests caught 286 of 286; of the
  app's model and the cart's store 194 of 194. In a browser with stand-in
  data: the 126 dishes the repository's seed script lists (read out of it
  as text; the script was not run) and menus made for this, ninety-five
  states at 390, 360 and 320 points wide in both languages, 570 pictures,
  looked at one by one; what each press wrote was read back from the
  stand-in (one order a press; the same key after a refusal; nothing with
  no connection; the game named when the menu was opened from a game's
  page). The screens this step did not set out to change were pictured
  before and after, 165 pictures: 156 the same, nine with the hyphen of
  «Clubhouse-д төлөх» on the join step and on the wizard's last step. With
  the step's last change in, the 570 were pictured again: 444 the same, 57
  with a spinner caught at another turn or a few pixels of drawing, 69
  where something was put right after the first look; and the rule and the
  screens' model went through records with one place wrong: four stand-in
  menus and their tables, read on a working day and on a Saturday in both
  languages, 444,280 readings: none stopped, none ran without an end.
  **Not seen on a phone; no real order was sent.**

## 2026-12-09 (V2: a match's score entry, 11)

«Оноо оруулах» on the pages of a match-play tournament opens score entry
in the V2 app now (`/match-score/[id]`): a match's holes, entered by its
players — which side took each, or that it was halved — with the two sides
and how the match stands, the changes that wait for the consent of whoever
entered a hole, the holes to step back to and correct, the last hole taken
away, the match stopped for a while, and a cup's score along the bottom
edge with the other matches behind it. Until now the button led to V1's
scorer. **What the screen writes is real**: a hole's result with who
entered it, a request and its answer, a match stopped, a line of the log
of who entered what and — from an admin's phone — when the tournament was
last changed, each where V1's store writes it; and the phone's entry in
the club's list of devices. **The hole that decides a match has its result
sent by the server to every member who asked for the tournament's
notices.** No real tournament was read or written while it was built, and
no real phone was listed.

- **`packages/core/src/match-score.js`, new** — what V1's scorer does
  (`src/matchplay-score.js`: `renderScorerPage`), with the lines of V1's
  store it writes through, apart from any screen: who may come to enter a
  match in a tournament at all (`scoresMatches`); everything the screen
  reads (`matchScoreEntry`: who may enter the match and from when, the
  hole it is on and the holes that may be opened, the strokes a side
  receives, the requests that wait and what the reader may do with each);
  what a tap on one of the three results writes (`tapHole`), what «undo»
  takes away (`undoHole`), an answer to a request (`answerRequest`), a
  request taken back (`withdrawRequest`), a match stopped or taken up
  again (`pauseMatch`); and the places a step takes in the database, with
  its line for the log (`matchWrites`). Who is up, when a match is over,
  the wait for a tee time and whose consent a change asks stay
  `matchplay.js`'s, which V1 reads too. **V1's page and store are not
  rewired** and behave as before.
- **`scripts/test-match-score.mjs`, new**, 23 tests, in `test:mp`: it runs
  V1's page and V1's store as they are, reads back what the page drew and
  what a tap left in the record, and holds the shared file to both — for
  every stand-in tournament, every reader and several moments — and then
  shows each place where the file parts from V1, with what V1 does there.
  For that it has **`scripts/stand-in-firebase.mjs`, new** — a database
  kept in the test's own process, answering what V1's store asks of the
  three Firebase packages as the database and the SDK answer it (what a
  null takes away, a list handed back as a list, the order of keys, a
  listener told before a promise settles, what the SDK throws on) — and
  **`scripts/stand-in-firebase-hooks.mjs`, new**, which puts it in their
  place and lets no other part of Firebase be loaded in that process.
  V1's store is built with the club's real settings: the test starts it
  only once it has seen that the stand-in is what answers, and stops
  otherwise. Nothing leaves the process.
- **Where the shared rule parts from V1's page, on purpose** (the head of
  the file names each): a tap names the hole it is for, and is taken only
  while that hole is still one to enter; «undo», an answer, a taking back
  and a stop name what they were made on in the same way; a tap that
  would change nothing writes nothing; a hole is opened only as far as
  the match goes; a request is approved only where its change could be
  entered now; whoever asked for a change can take the request back; a
  request is its member's own only where there is a member; what a record
  should not hold is read past; only a match-play tournament's match is
  entered; and the places of a step go in together.
- **`packages/core/src/match-record.js`**: who entered each hole and the
  changes that wait are read soundly too (`holeMeta`, `pending`) — an
  entry that names nobody says nothing, and a request that asks for none
  of the four things one can ask (`REQUESTS`) is no request.
  `scripts/test-match-record.mjs`, 14 tests now.
  `packages/core/src/tournament-match.js` hands on the tournament as it is
  read (`mcRead`) and a match out of that reading (`mcMatchIn`), so that
  score entry reads the record once.
- **In the app** (`apps/mobile`): `src/score/match-score-model.ts`, new —
  everything the screen shows and what a press writes, worked out from
  the record, the member and the time alone; 25 tests.
  `src/score/match-score-screen.tsx`, new — the screen;
  `match-parts.tsx`, new — the band of a request, the strip of holes, the
  three keys, «undo» and the stop; `match-sheets.tsx`, new — the hole
  picker and the other matches; `use-rest.ts`, new — the keys' rest after
  what they act on has changed. `src/data/match-scores.ts`, new — the
  writes: the places of a step in one write, then the line for the log.
  `src/app/match-score/[id].tsx`, new — the route, over the tabs.
  `src/play/match-standing.tsx`, new — the two sides and the standing
  between them, taken out of the match's page so that both screens draw
  them with one piece (`Standing`, `SideMark`); the pale side's mark has a
  line round it now, as the design draws it, on the match's page as well.
  `src/play/match-model.ts` hands on what both screens read (`scoreOf`,
  `MatchScore`, `lettersOf`, `sideName`, `legendOf`, `titleOf`, `MARK_KEY`,
  `matchesN`); a match's way to score entry is the app's own route
  (`matchScoreRoute`; `matchScorePath`, the way to V1's scorer, is gone).
  `src/score/parts.tsx`: the band about what is not sent yet takes a
  screen's own words (`SaveNote`). `src/ui/icons.tsx`: five marks
  (`EvenIcon`, `UndoIcon`, `PauseIcon`, `ResumeIcon`, `WaitIcon`).
  Twenty-seven new words in both languages.
- **The pages that lead to it**: `src/play/match-view.tsx`,
  `match-screen.tsx` — «Оноо оруулах» over the Match Center, on «Хуваарь»
  and on a match's page opens the app's screen; a row of the other
  matches can be drawn to read only (`MatchLine` with no `onOpen`).
  `src/play/tournament-model.ts`, `tournament-screen.tsx` — opening a
  match-play tournament's page lists the phone for whoever may come to
  enter a match there (`mayScore`, by `scoresMatches`), as a stroke-play
  tournament's does for its players.
- **A match kept under any key has its «Оноо оруулах».** A match's key is
  only compared with the keys the record has; while the button led to
  V1's scorer, a match whose key an address of V1's could not carry had
  none.
- **The app's own choices** (each is in `apps/mobile/README.md`, «A
  match's score entry (11)», with the rest): one step at a time, with no
  connection as well; the keys rest for eight tenths of a second after
  what they act on has changed; the head says the match's own tee time; a
  hole with a change waiting keeps its result on the strip; the holes
  wear the two teams' own letters; the handicaps stand under the sides'
  names; «САМБАР» stands along the bottom edge with the other matches
  behind it; a playoff past its own holes has no count in the head; a
  side's long name is set a size down on its key, and the other side's
  with it; when the tournament was last changed is asked of the database
  from an admin's phone only; and the keys wait until the phone is known
  to be listed.
- **Not in it**: the hole's map; a way into a decided match, which V1 has
  not either; V1's «Эрх хүсэх» for a phone that could not list itself.
  The questions for the owner are in `TASKS.md` («V2, a match's score
  entry»), and what was found in V1's scorer on the way in «V1 match
  scorer, found while V2's was built».
- **Checked**: `npm run test:mp` (1295 tests) and the app's `npm test`
  (641), `tsc`, lint, V1's build and the Android bundle. Lines of the
  rule changed on purpose, one at a time: the tests caught 193 of 193; of
  the record's reading 27 of 27; of the app's model 189 of 192, the three
  left changing nothing that can be seen (a request is never both the
  reader's to answer and to take back; on an open page a hole on the
  screen and keys to enter it are one condition; a list's key). In a
  browser with stand-in data: thirteen tournaments, sixty states at 390,
  360 and 320 points wide in both languages, 360 pictures; the rest and
  the one step at a time by a script with the page's clock held still;
  the ways in pressed on the Match Center, on «Хуваарь» and on a match's
  page. The screens this step did not set out to change were pictured
  before and after, 640 pictures: 568 the same, 68 with the line round the
  pale side's mark on a match's page, four with a spinner caught at
  another turn; what those pages said and wrote was the same but for the
  phone's listing on a match-play tournament's page. With the step's last
  change in, the sixty states were pictured again at 390 points (59 the
  same, one with a spinner caught at another turn), and the rule and the
  screen's model went through the records with one place wrong: eleven
  stand-in tournaments, each read as a player, a member outside the field
  and an admin, 435,765 readings: none stopped, none ran without an end.
  **Not seen on a phone.**

## 2026-12-09 (V2: a tournament's score entry, 10)

«Оноо оруулах» on the pages of a stroke-play tournament opens score entry
in the V2 app now (`/tournament-score/[id]`): a flight's cards a hole at a
time — «−», the strokes, «+» for each, with the card's live place on the
board — or one card's, in a round that is not drawn for it; a Four-Ball's
pairs, two teams read as a match, the strip of holes in the order the
flight plays them, the leaders along the bottom edge with the whole board
behind them, and the round's summary once every card is in. Until now the
button led to V1's page. **What the screen writes is real**: a hole's
strokes, a line of the log of who entered what and — from an admin's phone
— when the tournament was last changed, each where V1's store writes it;
and the phone's entry in the club's list of devices, which V1's site
writes for a browser. No real tournament was read or written while it was
built, and no real phone was listed.

- **`packages/core/src/tournament-score.js`, new** — what V1's two pages
  do (`src/strokeplay-score.js`: `renderSpGroupScorer`, `renderSpScorer`),
  apart from any screen: where an ask for score entry leads — a flight, or
  a card on its own (`tnScoreTarget`); everything the screen reads
  (`tnScoreEntry`: who may mark which card, the holes in the order the
  flight plays them and the hole it is on, each card's strokes, its live
  place and the board's total, a Four-Ball pair's better ball, two teams
  read as a match, the leaders and the whole board); what «+» and «−» make
  of a hole (`tapStroke`); how long a flight has been out (`paceClock`);
  and which places moved between two readings (`placeMoves`). Who may
  mark a card, a flight's cards, the board and the match stay
  `strokeplay.js`'s, and the stepper `game-card.js`'s, which V1 reads too.
  `scripts/test-tournament-score.mjs`, new, 23 tests, runs V1's two pages
  beside the file and holds the two to the same answer but for the
  partings; it is in `test:mp`. **V1's pages are not rewired** and behave
  as before.
- **Where the shared rule parts from V1's pages, on purpose** (the head of
  the file names each): a hole is stepped, never typed — on a card on its
  own as well — and nothing past 15 is entered; the holes are stepped
  through in the order the flight plays them, 18 leading on to 1; a flight
  does not wait for a player who has left the tournament; strokes are
  entered only on a card that is somebody's — a player's own ball, or a
  team's one ball; a team's members are the ones the roster holds; only a
  flight the «Флайтууд» tab shows is entered, in a round the tournament
  has; and a flight no card stands in has nothing to enter.
- **`packages/core/src/device-access.js`, new** — when a device's entry in
  the club's list stands and what is written where it does not, the role
  a member's device is listed with, and how a write the database refused
  is told from one that only failed: the rule of V1's store
  (`src/store.js`: `deviceRoleFor`, `ensureDeviceAccess`,
  `isPermissionDenied`), which is not rewired to it.
  `scripts/test-device-register.mjs`, new, 7 tests, holds the file to V1's
  lines; it is in `test:mp`. It parts from them in one place: a role the
  ladder does not have ranks under every one it has.
  `packages/core/src/tournament-card.js` hands on a team's members
  (`membersOf`, as it was).
- **In the app** (`apps/mobile`): `src/score/tournament-score-model.ts`,
  new — everything the screen shows and what a tap writes, worked out
  from the record, the member, the time and the screen's width alone; 22
  tests. `src/score/tournament-score-screen.tsx`, new — the screen;
  `tournament-parts.tsx` and `tournament-sheets.tsx`, new — the band with
  the tee time, a card's row with its place, the pairs, the match, what is
  said of the phone's listing, and the sheets for the whole board and the
  round's summary (the strip of holes, the hole picker, the lines about
  saving and the strip along the edge are a game's score entry's:
  `parts.tsx` hands the strip on as `EdgeStrip`); `use-place-moves.ts`,
  new — for how long a place that moved says so; `use-device.ts`, new —
  whether the phone is known to be listed.
  `src/data/tournament-scores.ts`, new — the writes;
  `src/data/listed-device.ts`, new — the steps that get a phone into the
  list, apart from the database and the phone's storage, with 18 tests,
  and `src/data/device.ts`, new, which gives them both.
  `src/app/tournament-score/[id].tsx`, new — the route, over the tabs, and
  with it `tournament-flight/[id].tsx` and `tournament-card/[id].tsx`: a
  flight's page and a card as score entry opens them, so that «back» leads
  to the hole being entered. `src/play/use-tournament.ts` gives a page
  that writes the record as the database last gave it
  (`useLiveTournament`), so that a tap is counted on from a stroke another
  phone entered a moment ago.
- **The pages that lead to it**: `src/play/tournament-model.ts` — the
  member's «Оноо оруулах» and a flight's on «Хуваарь» carry the way to the
  app's screen (`scoreRoute`, `scoreAsk`; `flightPath` and `scorePath`,
  the ways to V1's two pages, are gone), and `mayScore` says for whom
  opening the page lists the phone; `flights-model.ts`,
  `player-card-model.ts` — a flight's button and a card's lead there too,
  and a flight's page has «Хэвлэх / PDF» now, V1's sheet to print;
  `tournament-screen.tsx`, `flights-view.tsx`,
  `flight-screen.tsx`, `player-card-screen.tsx` — the buttons, and the two
  pages drawn over the tabs as well; `match-model.ts`, `match-view.tsx` —
  a match's way to V1's scorer keeps its own type (`MatchDoor`).
  `src/play/results-model.ts`: a line of parts keeps the dot with the part
  before it (`unbroken`), so no line begins with the dot — the results'
  lines, and the strip under a game's score entry (`src/score/parts.tsx`),
  which goes by the same rule now. `src/play/flight-card.tsx`: the row at
  a flight card's foot that leads to score entry is a row of the app's,
  with a chevron (`FlightLink`); it was drawn as a link that leaves the
  app. Fourteen new words in both languages.
- **A card kept under any key can be entered.** A flight's key and a
  card's are only compared with the keys the record has, so a card kept
  under a key an address of V1's cannot carry has «Оноо оруулах» now; it
  had none while the button led to V1's page.
- **The whole board comes a hundred lines of a table at a time**
  (`BOARD_LINES`), with «Цааш үзэх (n)» for the rest: V1's sheet draws
  every line of the field at once.
- **A flight's card is read from its own flight**
  (`packages/core/src/tournament-flights.js`: `tnFlight`, `flightCard`).
  It was looked for among the cards of every flight of every round each
  time it was asked for. A flight's page could afford that; «Хуваарь»
  could not once each flight on it asks for its way in: for an admin or a
  marshal, on a field of 130, the tab took some 60 ms to work out on a
  desktop where there is one round and 180 where there are three, at
  every stroke that came in. It takes 5 now, and score entry's own
  reading 1 ms where it took 2.7 (1.4 where it took 6.4, over three
  rounds). The card is the same card — the tests
  that hold it to the tab's and to V1's stand as they were — and three
  new ones hold the reading to the flight asked for (`test-tournament-
  flights.mjs`, 21 tests now; `test-tournament-score.mjs`; the app's
  `tournament-model.test.ts`: twice the flights, twice the reading).
- **The app's own choices** (each is in `apps/mobile/README.md`, «A
  tournament's score entry (10)», with the rest): the screen never steps
  on by itself; the row's figure is the round so far and the place carries
  the board's total; a cup marks the place that heads the board; the
  leaders stand along the bottom edge; «Тойргийн дүн» stands where V1 has
  «✓ Дуусгах»; when the tournament was last changed is asked of the
  database from an admin's phone only; the steppers wait until the phone
  is known to be listed; a member of a team that plays one ball has no
  «Оноо оруулах» before the round is drawn; a name takes a second line
  before it is cut; and the phone is listed when a stroke-play
  tournament's page is opened by a member who plays in it, an admin or a
  marshal, and when score entry opens — V1 lists every signed-in browser
  on every page.
- **Not in it**: a match's score entry (11), which is still V1's page; the
  hole's map; a typed figure; locking a card or a marker's confirmation;
  the sheet to print. **A round entered here does not move V1's handicap
  index**: V1's scorer turns a finished card into a record of the
  member's rounds and works its index out again, and the app does neither
  — the owner's decision of 2026-12-07 for a game's round, put to the
  owner again for a tournament's. The questions for the owner are in
  `TASKS.md` («V2, a tournament's score entry», «V1 tournament score
  entry, found while V2's was built»).
- **The tests held to account**: each rule and model was changed a line
  at a time and the tests run against the change. The shared rule: 160
  changes, every one caught. The device's rule: 35, every one caught. The
  screen's model: 185, every one caught. The steps that list a phone: 48
  of 49 caught, the doors on the tournament's pages 52 of 54, a flight's
  own card 5 of 7 — the five left change nothing that can be seen.
- **Checked**: `npm run test:mp` (1270 pass) and `npm run build` at the
  root; in `apps/mobile` `npm test` (616 pass), `npx tsc --noEmit`, the
  lint and the Android bundle. Driven in a browser with stand-in data
  only, the database's part played by a stand-in that keeps what is
  written to it: fifteen tournaments, 38 states at 390, 360 and 320
  points wide in both languages, 228 pictures, beside the design; and the
  screens this step did not set out to change pictured before and after,
  602 pictures: 515 the same, 87 the rows this step changed but for one
  with a few pixels of a letter's edge. With the step's last change in,
  score entry was pictured again, 229 pictures — the same, but for a
  spinner caught at another turn in 11 — and so were 406 of the screens
  around it, the same. The rule and the screen's model then went through
  the records with one place wrong as the rest do — eleven stand-in
  tournaments, each read as a player, a member outside the field and an
  admin, 424,215 readings: none stopped, none ran without an end. That
  pass is what found an official's «Хуваарь» reading the whole draw again
  for every flight, mended in this step. Not tried on a phone, and nothing
  real was read or written: what a phone has to show first is at the end
  of the README's section.
- V1's pages are not touched; `package.json` gains the two new tests in
  `test:mp`.

## 2026-12-08 (V2: a tournament's results, 08)

«Үр дүн» on a tournament's page opens the results in the V2 app now
(`/play/results/[id]`): who won, or who leads while it is played; a
board's tables with each round, the total and the strokes; the field's
statistics; a cup's two teams and every session with its matches; a draw
of singles' standings; the partners; and a button that shares the result
in words. Until now the row led to V1's page, which the app's page still
links to for the sheet to print, its QR code and the picture. The page
only reads — the tournament's one record, which its page reads already.
The club's real tournaments were not read while it was built.

- **`packages/core/src/tournament-results.js`, new** — what V1's model
  works out (`src/tournament-results.js`: `tnResultModel`), apart from any
  screen: what kind of results a tournament has (`resultsKind`); a team
  line's members (`lineMembers`); and the results themselves
  (`tnResults`) — a board's lines in the order a table of results stands
  in (those with a place, those who missed the cut, those who are out,
  those with nothing in), who leads it or won it, and the field's
  numbers; a cup's two teams, when it is over and who took it, and every
  session with its matches; a draw's standings and who heads them. The
  ranking stays the tournaments list's (`tnBoards`), a match the Match
  Center's card, the points `matchplay.js`'s, which V1 reads too.
  `scripts/test-tournament-results.mjs`, new, 29 tests, runs V1's model
  beside the file and holds the two to the same answer but for the
  partings; it is in `test:mp`. **V1's sheet is not rewired** and behaves
  as before.
- **Where the shared rule parts from V1's model, on purpose** (the head
  of the file names each): which results a tournament has is the
  tournaments list's choice, so match play with nothing drawn has the
  board its record holds; a tournament still to come has no results; a
  cup has a winner once it is over — the tournament closed, or every
  point in — and until then a side is ahead; every point is in on the
  cup's last day, with every ordinary match decided and no session
  waiting for its draw, or once a playoff is drawn; the playoff's session
  has no score; a session nobody is drawn in is left out; and a record is
  read past what it should not hold.
- **`packages/core/src/tournament-match.js`**: `mcCards`, every match as
  the Match Center's card, for the results to lay out session by session;
  one more test in `scripts/test-tournament-match.mjs` (36).
  `scripts/test-tournament-record.mjs` hands the results' rules the
  records with one place wrong that the other rules of the tournament
  pages are handed.
- **In the app** (`apps/mobile`): `src/play/results-model.ts`, new —
  everything the page shows, worked out from the record, the member and
  the screen's width alone: the header and the head, who won, each table
  with its columns and how wide they are, the statistics, a cup's teams
  and sessions, a draw's standings, what a page with nothing yet says,
  and the words the results are shared by; 22 tests.
  `src/play/results-screen.tsx`, new — the page;
  `src/app/(tabs)/play/results/[id].tsx`, new — its route.
  `src/play/tournament-model.ts`: the «Үр дүн» row carries the way to
  the app's page (`resultsRoute`), says how far the results have got
  (`resultsStage`: «2-р тойргийн байдлаар», and «Явагдаж байна» where
  there is no round to count) and that they can be shared, where it said
  «зураг болгож хуваалцах»; the sponsors are worked out by themselves
  (`sponsorsOf`), for both pages; one more test.
  `src/play/match-model.ts` hands the results a match's row and a
  player's record (`rowOf`, `recordLine`, as they were).
  `src/play/tournament-screen.tsx`, `src/play/match-view.tsx`: the row
  opens the app's page, and no longer carries the mark of a link that
  leaves the app. `src/ui/icons.tsx`: the cup beside who won.
  `test/tournament-read.test.ts` hands the results' model the records
  with one place wrong that it hands the other screens' models. Thirteen
  new words in both languages.
- **The app's own choices** (each is in `apps/mobile/README.md`, «The
  results (08)», with the rest). The design's doing: the head without the
  city; a table of the place, the name, the rounds, the total and the
  strokes, with no handicap beside a name, no net column and no column
  for the holes played; a dash for a line with no place, and «WD» or «DQ»
  where its total would be; the statistics as four figures and a line for
  each round finished. The screen's own: the rounds have columns while a
  name keeps a hundred points beside them, and stand under the name
  otherwise; only the rounds the field has got to are shown; how far
  round a line is stands under its name; the strokes under a leader's
  total wait until the leader is home; two level in first place are each
  named with their own members; a board in points is headed
  «Stableford»; a cup's and a draw of singles' results, which the design
  does not draw, are laid out the same way; a cup with every point in
  reads «Дууссан» before anybody closes the tournament; a table is shown
  twenty lines at a time; the results are shared as a few lines and a
  link, where V1 shares a picture.
- **Not in it**: the results as a picture, the sheet to print and its QR
  code, which are V1's page behind «Вебээр нээх»; a net reading of the
  board; special prizes, which no record holds. The questions for the
  owner are in `TASKS.md` («V2, a tournament's results», «V1 results
  page, found while V2's was built» — V1's sheet names a cup's winner
  from its first point, and calls a cup complete between two sessions).
- **The tests held to account**: the shared rule was changed on purpose
  in 133 places, one at a time, and a test failed for 132; the one left
  looks for eagles and birdies on a course with no pars, where no hole is
  marked as either. Of 213 such changes to the page's model every one made
  a test fail, and of 29 to the changed parts of the tournament's model 28
  — the one left cannot be told apart, a draw of singles having its row
  only once it is over.
- **Checked**: V1's suite (1239 tests) and build; the app's tests (571),
  type check, lint from a scratch copy, the Android bundle; and the page
  driven in a browser with the data layer replaced, beside the design, at
  390, 360 and 320 points wide in Mongolian and at 390 and 320 in English,
  as a member in the field, members who are not and an admin, on
  forty-seven stand-in tournaments — twenty-nine ranked on a board,
  fourteen cups, four draws of singles (`apps/mobile/README.md`, «The
  results (08)», names them and what was pressed). The screens this step
  left alone — the tournaments list, a board's page, the flights, a
  flight's page, the Match Center, a match's page, the Scorecard — were
  shot from the commit before and from this one, 328 pictures of each: the
  same, but for the «Үр дүн» row (92 pictures: its second line, its mark,
  and at 320 points what stands under it, twelve points higher where the
  line no longer turns). The player's card, 96 pictures of each: the same.
  (The bottom bar's edge comes out some ninety pixels different from one
  shot to the next of the same build, and was not counted.) The results'
  rules and the page's model went through the records with one place
  wrong as the rest do, 141,405 of them: none stopped, none ran without an
  end. Not tried on a phone.
- V1's pages are not touched; `package.json` gains the new test in
  `test:mp`.

## 2026-12-08 (V2: a player's card in a tournament, 07)

A line of a tournament's board, and a line of the totals on a flight's
page, open a card in the V2 app now (`/play/card/[id]`): whose it is and
where it stands, the round hole by hole as two tables of nine with the
score running under them, the rounds to choose between, the card's
statistics, and a button that shares it. Until now both lines led to V1's
page. The card only reads — the tournament's one record, which its page
reads already. The club's real tournaments were not read while it was
built.

- **`packages/core/src/tournament-card.js`, new** — what V1's page works
  out in its own lines (`src/strokeplay-card.js`: `renderSpPlayerCard`,
  `headerHTML`), apart from any screen: what kind of card a key of the
  roster opens (`cardKind`); the card — the round it opens on, the line
  the board gives it, the round hole by hole, the flight it stands in and
  who may go on to enter its strokes (`tnCard`); and what its «Статистик»
  tab counts (`tnCardStats`). What a card holds hole by hole and what its
  numbers come to stays `strokeplay.js`'s (`spPlayerCard`,
  `spPlayerStats`, `fourballRound`), which V1's card reads too.
  `scripts/test-tournament-card.mjs`, new, 13 tests, runs V1's own lines
  beside the file and holds the two to the same answer; it is in
  `test:mp`. **V1's page is not rewired** and behaves as before.
- **Where the shared rule parts from V1's lines, on purpose** (the head of
  the file names each): a card is somebody's the roster itself holds; a
  tournament that is not stroke play has no cards; a Four-Ball pair has a
  card — its better ball hole by hole, with its two members, on whose own
  cards the strokes are — where V1 opens an empty one under the pair's
  place; a member of a team that plays one ball has none, the card being
  the team's; a card has been played in a round once the round holds a
  stroke; the flight a card leads on to is one the round's draw has; and
  a round asked for that the tournament does not have is not asked for.
- **`packages/core/src/tournament-page.js`**: `tnHashtags`, the hashtags a
  shared result carries — V1's rule (`tnHashtag`, and `hashtagOf` on the
  page of results), held to V1's line by one more test in
  `scripts/test-tournament-page.mjs` (55). `scripts/test-tournament-record.mjs`
  hands the card's rules and the hashtags the records with one place wrong
  that the other rules of the tournament pages are handed.
- **In the app** (`apps/mobile`): `src/play/player-card-model.ts`, new —
  everything the card shows, worked out from the record and the member
  alone: the head, the strip, the two nines, the sums, the members, the
  rows that lead on, the statistics and the words it is shared by; 26
  tests. `src/play/player-card-screen.tsx`, new — the page;
  `src/app/(tabs)/play/card/[id].tsx`, new — its route.
  `src/play/tournament-model.ts`: a line of the board carries the way to
  its card, in the reading the board is in (`cardRoute`, `cardAsk`,
  `cardPath`; `sheetPath` for the sheet to print); the row of «Мэдээлэл»
  that leads to the website no longer names the players' cards — it names
  a format's rules («Форматын дүрэм») where V1's page has them: a cup,
  match play, a Scramble, a Four-Ball, a Foursome — and nothing for a
  tournament of players each on their own ball, where V1's page holds no
  more than the app's; three more tests.
  `src/play/flights-model.ts`: a line of a flight's totals carries the
  way to its card on the flight's round, a pair's better ball too.
  `src/play/tournament-screen.tsx`, `src/play/flight-screen.tsx`: the
  lines open the app's page. `src/play/card-grid.tsx`: a hole's mark is
  handed on for the card's own tables. `test/tournament-read.test.ts`
  hands the card's model the records with one place wrong that it hands
  the other screens' models, and fails on a screen that says «null» as
  well. Twenty new words in both languages; one that is no longer said
  is gone.
- **The app's own choices** (each is in `apps/mobile/README.md`, «The
  player's card (07)», with the rest): the design's strip — the place, the
  total, the round, the holes — with «NET» over a total read net, and no
  cell for the round where a one-round tournament read gross would say the
  total twice; two initials, a word's first letter or figure each; the
  stroke indexes under the pars; «Оноо оруулах» under the card, which
  opens V1's page until screen 10; the flight as a row that leads to the
  flight's own page; «Миний үр дүн» on the member's own card and their
  team's, «Хуваалцах» on anybody else's; a card shared as a few lines and
  a link, where V1 shares a picture; the statistics' «Net» said only
  where every round counted is finished; the statistics tab V1's, block
  for block; «4-р флайт» where the design says «4-р групп». Kept from V1:
  one who is out has their status where the place would be.
- **Not in it**: entering strokes (10), the sheet to print and the results
  (08), which are still V1's pages; the picture V1 shares; the hole's map.
  The questions for the owner are in `TASKS.md` («V2, a player's card»,
  «V1 player card, found while V2's was built» — its statistics' «Net»
  counts the strokes of an unfinished round with the finished ones).
- **`TASKS.md`**, also: what the web build tells a screen reader of a
  control's state («V2 in a browser»). A phone is told through
  `accessibilityState`; the web build carries `aria-selected` and the
  like only, which a phone reads as well. The card's two tabs say it that
  way; the earlier screens are as they were.
- **The tests held to account**: the card's rule was changed on purpose in
  105 places and the hashtags' in 12, one at a time, and a test failed
  each time. Of 233 such changes to the card's model 232 made a test
  fail; the one left shows the row of stroke indexes wherever a course has
  pars, and each course the app holds has both. Ten more to the rule of
  that row of «Мэдээлэл»: each made a test fail.
- **Checked**: V1's suite (1209 tests) and build; the app's tests (548),
  type check, lint from a scratch copy, the Android bundle; and the card
  driven in a browser with the data layer replaced, beside the design, at
  390, 360 and 320 points wide in Mongolian and at 390 and 320 in English,
  as the member whose card it is, a member who is not in the field and an
  admin, on three stand-in tournaments made for it and ten of the earlier
  ones (`apps/mobile/README.md`, «The player's card (07)», names what was
  pressed). The screens this step left alone — the tournaments list, a
  board's page, the flights, a flight's page, the Match Center, a match's
  page, the Scorecard — were shot from the commit before and from this
  one, 328 pictures of each: the same, but for that row of «Мэдээлэл» (26
  pictures). (The bottom bar's edge comes out some ninety pixels
  different from one shot to the next of the same build, and was not
  counted.) The card's rules and its model went through the records with
  one place wrong as the rest do: none stopped, none ran without an end.
  Not tried on a phone.
- V1's pages are not touched; `package.json` gains the new test in
  `test:mp`.

## 2026-12-08 (V2 branch: Horizon Hills on main, carried into packages/core)

`main` added a course the same day (the entry «Courses: Horizon Hills Golf
& Country Club» below). On the V2 branch the course list lives in
`packages/core/src/courses.js` and where a course is in
`packages/core/src/weather.js`; `src/courses.js` and `src/weather.js` hand
them on. So the course, its three spellings and its coordinates were
carried over line for line when `main` was merged in: where that entry says
`src/courses.js` or `src/weather.js`, read the file in `packages/core`.

- The V2 app's forms offer what the list holds, so the course is on the
  list when a game is made or edited there too, with its five tees; its
  start time is agreed with the course, as Chinggis Khaan's is.
  `apps/mobile/test/wizard-model.test.ts` and `test/edit-model.test.ts`
  name the three courses.
- `PROJECT_NOTES.md`: a course is added in `packages/core/src/`.
- Checks: `npm run test:mp` 1195 pass; `npm run build` passes; in
  `apps/mobile` `npm test` 519 pass, `tsc --noEmit` clean; the first and
  the last step of making a game and the first of editing one looked at in
  the browser with the three courses, at 320 and 390 wide.

## 2026-12-08 (V2: a tournament is read soundly where the app takes it in)

V2's rules for a tournament took its record as they found it. The app now
reads every tournament in one place before any of its screens or rules sees
it: a copy that holds only what a record is made of, with each place a rule
reads held to its kind, and a place that holds something else read as
though it were not there. A record that holds what it should comes back
equal to what went in, but for the log of who entered what (`sp.audit`,
`mp.audit`), which no screen reads and which is left out. V1 is not
touched.

- `packages/core/src/sound-copy.js` (new): `soundCopy(v)` — maps, lists,
  words, finite numbers, yes-or-no and blanks; of a map its own entries
  only, none under a name every object answers to; nothing nested deeper
  than `MOST_DEEP` (40).
- `packages/core/src/record-kinds.js` (new): what a number, a count, a
  handicap and a label are (`numberOf`, `isCount`, `isWithin`, `isUpTo`,
  `isHcp`, `isLabel`, `keep`), for the two readers below.
- `packages/core/src/tournament-record.js` (new): `soundTournament(tn)` —
  the copy, then the places the rules read: words as words; rounds, the
  current round and the cut's round as counts up to `MOST_ROUNDS` (9); the
  cut and the field up to `MOST_FIELD` (9,999); a par, a rating and a slope
  above nought up to `MOST_RATING` (199); a card as strokes 1 …
  `MOST_STROKES` (99) under the holes 1 … 18 of the rounds 1 … 9, as a map
  or as the list the database makes of one; the roster, a round's flights,
  a flight's players and a team's members (four at most) by key; a handicap
  within `MOST_HCP` (99) of nought; a flight's number and a saved board's
  totals within `MOST_NUMBER` (9,999); a saved line's rounds as a list, or
  as the map of its places the database hands back when its only score is
  in a late round; the partners and the guide as records of words; match
  play through `soundMp`.
- `packages/core/src/match-record.js`: takes its kinds from
  `record-kinds.js`, and also holds a roster's handicap (within 99 of
  nought), a session's day (a count up to `MOST_DAYS`, 366), a match's
  number (a label) and a list of holes (each one of the eighteen) to their
  kinds.
- `apps/mobile/src/data/tournament-read.ts` (new): `tournamentOf(key,
  record)` and `tournamentsOf(data)`; `src/data/tournaments.ts` reads the
  list and a page through them. A tournament is known by the key it is kept
  under. One that says no id of its own, or is deleted, is no tournament —
  on its page too now, which showed a record with no id before.
- `apps/mobile/src/play/tournament-model.ts`: how far round a saved line
  is, is a word on the page whether the sheet says it with a word or with a
  number.
- Where this parts from V1's reading, none of which shows on a record V1's
  own pages wrote: a hole kept under what is no hole of a course is not
  counted; a stroke count that is no whole number from 1 to 99 is a hole
  not played; a handicap, a par or a count that is no number, or further
  than such a thing can be, is one the record does not say; the list knows
  a tournament by its key. (`apps/mobile/README.md`, «How a tournament is
  read».)
- Tests: `scripts/test-sound-copy.mjs` (10), `scripts/test-tournament-record.mjs`
  (20: place by place, a sound record equal to itself, and every rule of
  the tournament pages handed some four thousand records with one place
  wrong), `scripts/test-match-record.mjs` (12, the new kinds in it), all in
  `npm run test:mp`; `apps/mobile/test/tournament-read.test.ts` (7, the
  same through the screens' own models) and one more in
  `test/tournament-model.test.ts`. Each line of the three core files was
  changed in turn to see a test fail (212 changes).
- `TASKS.md`: the owed pass now names the pages on games and the notices
  only; a V1 item — a board saved from a sheet is not worked out when the
  only score of one of its lines stands in the third round or later.
- `apps/mobile/README.md` («How a tournament is read»), `PROJECT_NOTES.md`:
  a new place a rule reads is added to `tournament-record.js` with its
  kind, and to its test.
- Checks: `npm run test:mp` 1195 pass; `npm run build` passes; in
  `apps/mobile` `npm test` 519 pass, `tsc --noEmit` clean, lint clean, the
  Android bundle builds; every screen of the tournaments list, a
  tournament's page, the flights and the Match Center pictured before and
  after in the browser with stand-in data (256 pictures), none changed.
## 2026-12-08 (Tournaments and games: the store hands a record on as far as it can be read)

The pages took a tournament's and a game's record as the database handed it
over. The store now reads a record before a page sees it: a place that
holds what it should not is read as though it were not there, and the rest
reads as before. A record that is as it should be reads exactly as it did.

- `src/sound-copy.js` (`soundCopy`): the copy every record gets — maps,
  lists, words, finite numbers and yes-or-no, each map with the entries that
  are its own and none under a name every object answers to, nothing deeper
  than 40.
- `src/record-kinds.js`, `src/tournament-record.js` (`soundTournament`),
  `src/match-record.js` (`soundMp`): the places the rules read are held to
  their kind. A word where a word is read; rounds 1 to 9; strokes 1 to 99
  under the holes 1 to 18; a handicap within 99; par, rating and slope above
  0 and up to 199; a cut and a field up to 9999; a roster, a draw and its
  flights kept by key; a saved line's rounds a list (a list the database
  hands back as a map of its places is read as the list it was). Match play
  is read as the engine's own caps say (36 holes, four a side).
- `src/store-records.js` (`tournamentOf`, `tournamentsOf`, `gameOf`,
  `gamesOf`) and `src/store.js`: every read of `tournaments/` and `games/`
  goes through it — `loadTournaments`, `loadTournamentsAdmin`,
  `loadTournament`, `onTournamentsChanged`, `onTournamentChanged`,
  `loadGame`, `loadAllGames`, `loadAllGamesAdmin`, `onAllGamesChanged`,
  `onGameChanged`. A tournament gets the whole reading and keeps its log
  (`sp.audit`, `mp.audit`); a game gets the copy only — its places are not
  held to their kinds. What is kept under `tournaments/` or `games/` and is
  no record is left out of the lists.
- Differences from before, all on records the app's own forms do not write:
  a handicap, a par or a count that is no number (an empty word too) is
  absent rather than nought; a hole outside 1 to 18 is not counted; a
  tournament says at most nine rounds. An admin page that saves a part of a
  record it has read saves it as read.
- Tests (`npm run test:mp`): `scripts/test-sound-copy.mjs`,
  `test-match-record.mjs`, `test-tournament-record.mjs`,
  `test-store-records.mjs`, with the stand-in tournaments of
  `scripts/tournament-zoo.mjs`. The tournament test hands the rules the
  pages stand on (`strokeplay.js`, `tournament-sheet.js`, `matchplay.js`,
  `tournament-results.js`) and the two pages that draw without a browser
  (Флайтууд, Match Center) over 4,800 records with one place wrong: none
  stops. The pages drawn by `app.js` itself cannot be run there and were not.
- No change to `database.rules.json`, `functions/` or any stored data. Not
  deployed.

## 2026-12-08 (Courses: Horizon Hills Golf & Country Club)

The owner asked for Horizon Hills (Johor, Malaysia) on the course list, as
Chinggis Khaan was added.

- `src/courses.js`: **Horizon Hills Golf & Country Club** (`horizon`) from
  the club's own scorecard (hhgcc.com.my/scorecard): par 72, out 36, in 36,
  per-hole par and stroke index. It is offered wherever a course is picked
  (create and edit a game, the tournament forms), and every feature keyed on
  the course works there: hole header, to-par, strokes by stroke index, the
  par + 5 cap. Three spellings resolve to it.
- **Tees**: the card gives lengths for Gold, Blue, White and Red but no
  course rating or slope. The owner gave them (2026-12-08): men Gold
  73.6/136, Blue 71.9/134, White 69.2/128; women White 76.3/132, Red
  73.4/126. They have not been read from GHIN, so the entry names no GHIN
  course and no tee-set ids; `scripts/ghin-courses.mjs` now searches GHIN
  for «Horizon Hills», and GHIN's numbers replace these when read. The
  profile's course handicaps show the course.
- `src/weather.js`: the course's coordinates, so its games show Johor's
  forecast and not Ulaanbaatar's (the two share a clock, UTC+8).
- Tests: `scripts/test-strokeplay.mjs` checks the card and the tees; in
  `scripts/test-ghin-course.mjs` a course that names no GHIN course is not
  held against GHIN and may name no tee-set id.
- No change to `database.rules.json`, `functions/` or any stored data.

## 2026-12-08 (V2 branch: the match-play change on main, carried into packages/core)

`main` changed the match-play scoring the same day (the entry below). On
the V2 branch that file lives in `packages/core/src/matchplay.js`, and
`src/matchplay.js` only hands it on, so the change was carried over line
for line when `main` was merged in: where the entry below says
`src/matchplay.js`, read `packages/core/src/matchplay.js`.

- `packages/core/src/match-record.js` (V2's reader of a match-play record)
  no longer states the caps a second time: `MOST_HOLES`, `MOST_A_SIDE`,
  `MOST_LETTERS` and what makes a key are the scoring's own, taken from
  `matchplay.js` and handed on under the same names. Nothing reads
  differently.
- `scripts/test-tournament-match.mjs`: a playoff halved on every hole is
  thirty-six rows on a match's page, not thirty-seven — the scoring no
  longer waits for a hole past the last one it reads.
- `apps/mobile/README.md`, `PROJECT_NOTES.md`: say that the scoring reads a
  side, a number of holes and a session's key soundly itself now, and that
  a change to the scoring is made in `packages/core`.
- Checks: `npm run test:mp` 1165 pass; `npm run build` passes; in
  `apps/mobile` `npm test` 511 pass, `tsc --noEmit` clean.

## 2026-12-08 (Match play: the engine reads past what a record should not hold)

The match-play engine took a match's record as it found it. It now reads a
record as far as it holds what it should: a place that holds anything else
is read as though it were empty, and the rest reads as before. A record
that is as it should be reads exactly as it did.

- `src/matchplay.js`: `matchSide(match, k)` — a side is always a list of
  player keys (at most `MOST_A_SIDE`, 4); `matchTotalHoles(v)` — a whole
  number of holes up to `MOST_HOLES` (36), else eighteen; a playoff's
  sudden death is read up to hole 36; a hole list longer than that is read
  as none; `isKey` — a key is a word of at most `MOST_LETTERS` (64) that is
  not a name every object answers to; a session is looked up only under
  such a key. The same caps as V2's reader.
- The pages that read a side themselves now ask `matchSide`:
  `matchplay-view.js`, `matchplay-score.js`, `tournament-results.js`,
  `schedule.js`, `app.js`. The admin editor is not changed.
- No change to `database.rules.json`, `functions/` or any stored data.
- Tests: `scripts/test-matchplay.mjs` (+7), `scripts/test-matchplay-render.mjs`
  (+1). `npm run test:mp`: 747 pass. `npm run build` passes.

## 2026-12-08 (V2: the Match Center — a match-play tournament's page, and a match's own)

A match-play tournament — the club's M CUP, or a draw of singles — has its
page in the V2 app: the two teams and their points in the head; the «Match
Center» tab with the member's own record, the matches by what they are
doing, each session's score, the players' records and the cups that are
over; the «Хуваарь» tab with the draw, session by session; and behind each
match its own page (`/play/match/[id]`), hole by hole. Until now a row of
the tournaments list opened V1's page for such a tournament, and the app's
page was its head with «Вебээр нээх». Everything on it only reads, but for
«Мэдэгдэл авах», the switch a board's page has. No hole is entered: that is
still V1's scorer. The club's real tournaments were not read while it was
built.

- **`packages/core/src/tournament-match.js`, new** — what V1's page works
  out in its own lines (`src/matchplay-view.js`, `src/matchplay-score.js`,
  the «Хуваарь» tab in `src/app.js`), apart from any screen: the two teams'
  score and what settles a level cup (`mcScoreboard`), the member's own
  record (`mcRecord`), the matches sorted by what they are doing and laid
  out session by session (`mcShelves`), one match hole by hole (`mcMatch`),
  the member's way to their next match's holes (`mcDoor`), who may enter a
  match's holes (`isFielded`, `canScoreMatch`), each session's score
  (`mcSummary`), every player's and every pair's record (`mcStats`,
  `mcStandings`), the draw (`mcSchedule`) and the cups that are over
  (`mcHistory`). `scripts/test-tournament-match.mjs`, new, 35 tests, runs
  V1's own page beside the file — the module as it is today, drawing into a
  stand-in — and holds the two to the same answer; it is in `test:mp` (V1's
  suite: 1157). **V1's page is not rewired** and behaves as before, and
  `packages/core/src/matchplay.js`, the scoring that V1 and the new file
  both stand on, is not changed.
- **`packages/core/src/match-record.js`, new** — a match-play tournament's
  record as far as it can be read (`soundMp`). The scoring trusts what it is
  handed, because V1's own pages write a record that way; a record mended by
  hand is held to nothing. So the app's rules read a record through this
  file first: what is not what it should be — a side that is no list of
  players, a match that is no record, a number of holes that is none, a name
  or a tee time that is no word — is read as though it were not there, and
  the rest reads as before. Nothing is read without an end: a match over
  thirty-six holes at most, a playoff's sudden death with them; a side over
  four players; a match's own words up to sixty-four letters; and a key is
  never a name every object answers to. A record that holds what it should
  comes back equal to what went in. `scripts/test-match-record.mjs`, new, 12
  tests, in `test:mp`. `packages/core/src/tournament-list.js` reads a cup
  through it as well — the tournaments list's row took a record as it was —
  and a team's name that is no word is no name (`teamName`, `teamShort`);
  its test has one more for it.
- **Where the shared rule parts from V1's lines, on purpose**: a match is
  known by the key it is kept under, where V1 reads the `id` written inside
  it; only a cup has a scoreboard, where V1 puts «Team A — Team B» over a
  draw of singles with nothing drawn; a cup that a playoff settled names
  its winner among the cups that are over, where V1 compares the points
  alone and names nobody; and a side reads the same wherever it stands —
  the names of those who have one — where V1's «Хуваарь» prints the key of
  a player who has none; and what a record holds that it should not is read
  past, where V1's lines take a record as it is.
- **In the app** (`apps/mobile`): `src/play/match-model.ts`, new — what the
  two tabs and a match's page show, worked out from the record, the member
  and the clock alone, with 27 tests (the app's tests: 511).
  `src/play/match-view.tsx`, new — the «Match Center» tab and a match-play
  tournament's «Хуваарь». `src/play/match-screen.tsx`, new — a match's
  page; `src/app/(tabs)/play/match/[id].tsx`, new — its route.
  `src/play/tournament-under.tsx`, new — the partners and the «Мэдэгдэл
  авах» switch, moved out of the tournament's screen so that a board and
  the matches have the same ones under them. `src/ui/use-minute.ts`, new —
  the time to the minute while a page is looked at, moved out of the same
  screen for a match's page to use too. `src/ui/kit.tsx`: `DotLine`, a line
  of parts with dots between them that breaks only between its parts.
  `src/play/tournament-model.ts`: the head of every kind of tournament — a
  cup's two teams and their points, the session to be looking at, what
  settles a level cup — and the sizes the scoreboard's type is set in
  (`boardType`); the tabs are V1's rule for match play too (`tnTabs`).
  `src/play/tournament-screen.tsx`: the scoreboard in the head, the «Match
  Center» tab, the draw by session; the line that sent a cup to the web is
  gone. `src/play/tournaments-model.ts`, `src/play/tournament-list.tsx`:
  every row of the tournaments list opens the app's page.
  `src/data/tournaments.ts`: `tournamentsHeld`, whether the app holds the
  list of every tournament already. New words in both languages; on a
  match-play tournament's «Мэдээлэл», «Вебээр нээх» names what V1's page
  still has that the app's does not: each format's rules.
- **The app's own choices** (each is in `apps/mobile/README.md`, «The
  Match Center», with the rest): a match is a row, and its card a page; the
  member's own match leads its group; of a session's matches still to tee
  off two are shown, with a row that opens «Хуваарь» for the others; the
  way to enter holes stands once, over the matches, for the member's own
  next match, and on a match's page for whoever else may; a decided session
  is folded only while something else is on the tab; every player's record
  unfolds where it stands; the cups that are over stand under a cup only,
  and are asked for where the app does not hold the list of every
  tournament; a hole is marked with the two teams' own letters, on the two
  tones screen 11 draws and not on the teams' colours; the scoreboard's
  type comes down by steps where a half has no room; and on a narrow phone
  a line breaks between whole parts — «ТА» under a name, a session's line
  under a shelf's count, «9-р нүх» never in two.
- **Kept as V1 has them**: a player waits for their match's tee time before
  the way to its holes opens, also when the match already has holes in,
  and the button says the hour alone; a match that names a session which is
  no longer there stands in no block of «Хуваарь» and in no session's line;
  the playoff counts in a player's won, lost and halved and pays no point.
- **Not in it**: entering a match's holes (11) and the results (08), which
  are still V1's pages; sharing a player's result as a picture; each
  format's rules; registering. The questions for the owner are in
  `TASKS.md` («V2, the Match Center», «V1 Match Center, found while V2's
  was built»).
- **Checked**: V1's suite (1157 tests) and build; the app's tests (511),
  type check, lint from a scratch copy, the Android bundle; and the tabs and
  a match's page driven in a browser with the data layer replaced, at 390,
  360 and 320 points wide, in both languages, on fifteen stand-in
  tournaments made for match play, as a member who plays, a guest and an
  admin (`apps/mobile/README.md`, «The Match Center»). The screens this step
  leaves alone — a board tournament's tabs, its flights, the tournaments
  list, the games list and the home — were pictured from the commit before
  and from this one, 146 pictures at 390 and 320 points wide: the same. The
  rules and the pages' models were also handed a record with one place
  after another replaced by something it should not hold — some 164,000
  records, by a script that is not kept here: nothing stopped, nothing ran
  on, and nowhere was a page handed an object where it shows a word. What
  the same script met in the pages built before this one is a step of its
  own (`TASKS.md`, «V2: the pages built before the Match Center…»). **Not
  seen on a phone**, and no real tournament was read.

## 2026-12-08 (V2: a tournament's «Флайтууд» tab and a flight's page)

A tournament's page in the V2 app has its fourth tab, «Флайтууд», once a
round is drawn: the flights on the course, those still to tee off and those
that are in, each a card that says how its players stand. A card opens the
flight's own page (`/play/flight/[id]`): its card hole by hole, as two
tables of nine. Until now «Вебээр нээх» led to V1's tab for them. Both only
read — the tournament's one record, which its page reads already. The
club's real tournaments were not read while they were built.

- **`packages/core/src/tournament-flights.js`, new** — what V1's tab
  works out in its own lines (`src/strokeplay-flights.js`:
  `renderSpFlights`, `detailHTML`, `viewerPid`, `canEnter`), apart from any
  screen: the flights sorted by what they are doing, the rounds in order
  with the member's own flight first, which rounds are folded away, and
  who may go on to enter a flight's strokes (`tnFlights`); and one
  flight's card to read (`tnFlight`). `scripts/test-tournament-flights.mjs`,
  new, 20 tests, runs V1's own module beside the file and holds the two to
  the same answer; it is in `test:mp` (V1's suite: 1109). **V1's tab is
  not rewired** and behaves as before.
- **Where the shared rule parts from V1's lines, on purpose**: a flight
  does not wait for a player who has left the tournament — withdrawn,
  disqualified and the like. It is finished once every card still being
  played is in, and the hole it is on is the first one such a card has
  empty. V1's tab waits for every card, so there a flight one player
  walked off never finishes, though V1's own reading of the whole field
  (`spFieldComplete`) leaves such players out. Also: a tournament that is
  not stroke play has no flights, and a flight is read only in a round
  the tournament has.
- **In the app** (`apps/mobile`): `src/play/flights-model.ts`, new — what
  the tab and a flight's page show, worked out from the record and the
  member alone, with 36 tests (the app's tests: 477).
  `src/play/flights-view.tsx`, new — the tab. `src/play/flight-screen.tsx`,
  new — the flight's page; `src/app/(tabs)/play/flight/[id].tsx`, new — its
  route. `src/play/card-grid.tsx`, new — the table of a card's holes and
  the legend of its marks, moved out of the Scorecard's screen so that the
  Scorecard (12) and a flight's page draw the one grid.
  `src/play/flight-card.tsx`, new — the frame, the head and the foot of a
  flight's card, which «Хуваарь» and «Флайтууд» share.
  `src/play/use-tournament.ts`, new — the one record, live, moved out of
  the tournament's screen for the flight's page to use too.
  `src/play/tournament-model.ts`: which tabs a tournament has is V1's
  rule (`tnTabs`), «Флайтууд» among them. `src/play/tournament-screen.tsx`:
  the fourth tab; a row of tabs that slides sideways where the names do
  not fit, so that none is cut; and the round «Хуваарь» shows kept by the
  page, so that «Флайтууд» can open it at a round. New words in both
  languages; «Вебээр нээх» on «Мэдээлэл» no longer names the flights'
  scores.
- **The app's own choices** (each is in `apps/mobile/README.md`, «The
  tournament's flights», with the rest): of a round's flights still to tee
  off three are shown, the member's own first, with a row that opens
  «Хуваарь» for the others; a round that is in is folded only while
  something else is on the tab; a row says how far its own card has got
  («11 нүх») and the flight has no line for it; one who left says «WD» or
  «DQ» after their score; a course with no par for each hole shows
  strokes; «Оноо оруулах» on a card does not wait for the tee time, as
  V1's link on this tab does not; on a flight's page the totals stand over
  the holes, each line leading to that player's card, and the hole the
  flight is on is underlined while it is on the course.
- **Not in it**: entering a flight's strokes (10) and a player's card
  (07), which are still V1's pages; the flight matches of a two-team
  Scramble; the Match Center (06b). The questions for the owner are in
  `TASKS.md` («V2, a tournament's flights», «V1 flights tab, found while
  V2's was built»).
- **Checked**: V1's suite (1109 tests) and build; the app's tests (477),
  type check, lint from a scratch copy, the Android bundle; and the tab
  and the page driven in a browser with the data layer replaced, at 390
  and 320 points wide, in both languages, on ten stand-in tournaments
  made for the flights and six of the earlier ones
  (`apps/mobile/README.md`, «The tournament's flights»). The Scorecard and
  the «Хуваарь» tab were shot from the commit before and from this one,
  52 pictures of each: the Scorecard is the same, and «Хуваарь» but for
  the row of tabs. (Some ninety pixels on the bottom bar's edge come out
  differently from one shot to the next of the same build, and were not
  counted.) Not tried on a phone.
- V1's pages are not touched; `package.json` gains the new test in
  `test:mp`.

## 2026-12-08 (V2: the bottom bar's cup and the rolling ball)

The V2 app's bottom bar is now the design's: a round cup in the bar's top
edge under the place the member is in, a golf ball in the cup with that
place's drawing on it, and — when another place is chosen — the cup
flowing there with the ball rolling in it, behind the «+», the count of
unread notices riding up onto the ball at Account. Until now the app had a
plain navy bar. The shape and the motion are the prototype's own numbers.
The bar reads nothing and writes nothing.

- **`apps/mobile/src/ui/tab-bar-model.ts`, new** — the cup's shape and a
  move as numbers. `flight` works a whole move out, sixty frames to the
  second, with the prototype's spring, stretch, turn and slosh; `partWay`
  says where the cup is when another place is chosen on the way, and the
  next move starts from there at the speed it has; `tracks` turns a move
  into what the screen plays. `test/tab-bar-model.test.ts`, new, 19
  tests, holds a move to what the prototype's own lines give for it,
  frame for frame (the app's tests: 440).
- **`apps/mobile/src/ui/tab-bar.tsx`, new** — the bar itself, given to
  the tabs in `(tabs)/_layout.tsx` in place of the plain one. It is cut
  into pieces that only slide, stretch, turn or fade, and a move is
  handed whole to the phone's animation thread (React Native's
  `Animated` on the native driver; no new dependency), so that a tab that
  is slow to open cannot make the ball stutter. With «Reduce Motion» on,
  or a screen reader, the cup is in its new place at once.
- **Every screen under the tabs** — Нүүр, the two lists of «Тоглох», a
  game's page, its scorecard, a tournament's page, Клуб, Account, the
  notices — now runs 24 points under the bar, so that the page shows
  through the cup, and leaves that much more room at its foot
  (`UNDER_BAR`).
- **What changes for the member besides the motion**: the «+» is white in
  a navy ring, as the design draws it (it was red). Pressing a place does
  what it did.
- `src/ui/icons.tsx`: the three icons that only the plain bar used are
  gone.
- Checked in a browser only, beside the prototype's bar a frame at a
  time; not seen on a phone yet. `apps/mobile/README.md` («The bottom
  bar») says what was looked at and what a phone still has to show;
  `TASKS.md` has the points for the owner.
- V1 is not touched.

## 2026-12-08 (V2: a tournament's page is the app's own)

A tournament's own page (06) in the V2 app — `/play/tournament/[id]`, over
the «Тоглох» tab's list — is now drawn by the app for a tournament that is
ranked on a board: stroke play with a field of players or of Scramble
teams, Stableford, divisions, and a record whose board was typed in. Until
now a row of the «Тэмцээн» list and a tournament's notice opened V1's
page. It has the head, three tabs («Тэргүүлэгчид», «Хуваарь»,
«Мэдээлэл»), the member's own place with the way to their card, the board
read GROSS or NET with each line's movement and the cut, the organiser's
partners, the way to the results, and «Мэдэгдэл авах». **One thing on it
is real**: that switch writes the member's wish on the database V1 uses
(`tnSubs/`), and the server sends a notice to whoever is listed there when
a round's draw is published. Everything else only reads. The club's real
tournaments were not read, and no real wish was written, while it was
built. Match play is not in it yet: for a cup or a draw of singles the
page says so and leads to V1's.

- **`packages/core/src/tournament-page.js`, new** — what V1's page works
  out (`src/app.js`: `tnTabsFor`, `paintTournamentPage`, `tnForBoard`,
  `tnBoards`, `tnWithDeltas`, `tnThruText`, `renderTnBoard`,
  `renderTnList`, `tnInfoHTML`, `tnResultsCardHTML`;
  `src/tournament-media.js`: `tnLogo`, `tnSponsors`, `tnGuide`;
  `src/media.js`: `validImageData`, `safeLink`), apart from any screen:
  the tabs a tournament has, the board with each line's movement since
  the round before, where the cut falls, the member's way to their card,
  the draw of a round, the facts of «Мэдээлэл», and the pictures and the
  address a record may carry. `scripts/test-tournament-page.mjs`, new, 54
  tests, keeps V1's own lines as they stood today and checks the file
  against them. `scripts/tournament-zoo.mjs`, new: the stand-in
  tournaments the list's test was written with, moved to a file both
  tests read (`scripts/test-tournament-list.mjs` takes them from there;
  its 28 tests are as they were). **V1's pages are not rewired** and
  behave as before.
- **Where the shared rule parts from V1's lines, on purpose**: a format,
  a number of rounds or a handicap that is no such thing is left out,
  where V1 prints it as it came («NaN нүх», empty brackets); a cut size
  that is no count draws no line, where V1's list stops on one below
  zero; the field is counted in people, as on the list; an address a
  partner carries is read by its letters, without the browser's own
  parser, which a phone does not have whole, and one that is not plainly
  a site is refused (V1 takes «mailto:a@b.mn» for a site called b.mn).
- **In the app** (`apps/mobile`): `src/data/tournaments.ts` —
  `watchTournament` (the one record, for as long as its page is open),
  `watchSubscribed` and `setSubscribed` (the member's wish: nothing is
  tried with no connection; a write that is not answered in ten seconds
  is reported as slow, and its answer too if that comes after all).
  `src/play/tournament-model.ts`, new — everything the page shows,
  worked out from the record, the member and the clock alone, with 58
  tests. `src/play/tournament-screen.tsx`, new — the screen;
  `src/app/(tabs)/play/tournament/[id].tsx`, new — its route.
  `src/ui/use-still.ts`, new — whether the phone asks for less motion or a
  screen reader is on; what slides on a timer asks it first.
  `src/play/tournaments-model.ts`, `tournament-list.tsx`: a row opens the
  app's page for a tournament ranked on a board, V1's for match play.
  `src/notices/notices-model.ts`, `src/app/(tabs)/account/notices.tsx`: a
  tournament's notice opens the app's page. `src/i18n/dates.ts`:
  `clockOrDay` (the hour of a change made today, the day of an older one,
  the year when it is another). New words in both languages; those V1 has
  too keep V1's key and text.
- **Nothing in a record is taken on trust**: an address that cannot be a
  tournament's key asks the database nothing; a player's or a flight's key
  goes into one of V1's addresses under the same rule; a picture is drawn
  only when it is an image written out in the record; names and texts are
  plain text.
- **The app's own choices on the page** (each is in
  `apps/mobile/README.md`, «The tournament's page», with the rest): three
  tabs until «Флайтууд» is built; a line that is out has «–» for its place
  and «CUT», «WD» or «DQ» where its holes would be; no round column while
  the first round is played, and two rounds under the name on a narrow
  phone; the handicap under a name only where the total was worked out
  with it; each flight of the draw said in words on a card of its own; a
  name looked for in the whole field; «Сүүлд шинэчилсэн» as a time of day,
  where V1 and the design say how long ago; the head, the member's place
  and the filter row staying in place over the board, with the member's
  place giving its room to what is found while a name is typed; a name of
  more than 26 letters set smaller in the head and given whole on
  «Мэдээлэл»; the partners keeping still under a screen reader as well as
  under Reduce Motion. «Оноо оруулах» waits for the flight's tee time, as
  V1's does, and opens on the minute with no reload.
- **Not in it**: the «Флайтууд» tab, the flight matches of a two-team
  Scramble, the Match Center (06b), the player's card (07), the results
  (08) and a tournament's score entry (10) as the app's own, the formats'
  rulebooks, printing the draw, registering (06c to 06g), and the bottom
  bar's rolling ball, which is the next step. The questions for the owner
  are in `TASKS.md` («V2, a tournament's page», «V1 tournament page, found
  while V2's was built»).
- **Checked**: V1's suite (1089 tests) and build; the app's tests (421),
  type check, lint from a scratch copy, the Android bundle; and the screen
  driven in a browser with the data layer replaced, at 390 and 320 points
  wide, in both languages, on seventeen stand-in tournaments
  (`apps/mobile/README.md`, «Not yet»). Not tried on a phone.

## 2026-12-07 (V2: the tournaments list is the app's own)

The «Тэмцээн» half of the V2 app's «Тоглох» tab (03b) is now a list the
app draws itself — until now it opened V1's page. It shows the
tournaments being played (who leads, a cup's score, the member's own
place), the ones to come, and the ones that are over with who won, folded
by year. It only reads: nothing here writes anywhere, and a row opens the
tournament's page, which is still V1's. The club's real tournaments were
not read while it was built.

- **`packages/core/src/tournament-list.js`, new** — what V1's list and
  home strip work out (`src/app.js`: `tnStatus`, `tnBrowseBuckets`,
  `tnBrowseEntries`, `tnBrowseBoards`, `tnBrowseResultHTML`, `tnIsMe`,
  `tnScoreText`, `tnScoreClass`; `src/matchplay-view.js`: `stripSummary`,
  `currentSession`), apart from any screen: which tournaments are being
  played, still to come and over, the boards a list ranks, who leads and
  who won, a cup's points and the session being played, the member's own
  line, how a total is written. `scripts/test-tournament-list.mjs`, new,
  28 tests, keeps V1's own lines as they stood today and checks the file
  against them over 37 kinds of record. **V1's pages are not rewired** and
  behave as before.
- **Where the shared rule parts from V1's lines, on purpose** (three
  places): a member's line is told by their id, and by their name only on
  an entry that carries no id — V1 goes on to the name whenever the ids
  did not match, so two members with names made of the same words see
  each other's line as their own; a cup settled by a playoff names the
  playoff's winner — V1's row reads it as level; a team event's field is
  counted in people — V1 counts the teams with their members.
- **In the app** (`apps/mobile`): `src/data/tournaments.ts`, new — reads
  `tournaments/` whole, as V1's home does, the first time the list is
  opened; goes on listening while the app runs; makes a list of what it
  is told only while a screen is watching. `src/play/tournaments-model.ts`,
  new (a tournament turned into the row the screen draws, the three
  shelves, the past folded by year, a folded year counted and not worked
  out; with tests). `src/play/tournament-list.tsx`, new — the screen.
  `src/app/(tabs)/play/index.tsx`: «Тоглолт» and «Тэмцээн» are two real
  halves now; each stays as it was left while the other is looked at.
  `src/i18n/dates.ts`: `dayRange` («5-р сарын 8–9», «5-р сарын 30 – 6-р
  сарын 1») and `nthDay` («1 дэх өдөр», «2 дахь өдөр»). New words in both
  languages; those V1 has too keep V1's key and text.
- **The app's own choices on the row**: Stableford totals carry «оноо»;
  more than two level are counted, teams as teams; a cup with nobody
  ahead says «Тэнцүү», and one a playoff settled says who took it; the
  member's own name in front has «ТА» before it, and their own line stands
  only on a board being played; a name and the line under it may take two
  lines; a result that does not fit beside its caption goes under it.
- **Not in it**: the admin's «+ Тэмцээн», registering for a tournament,
  a tournament's own page. The questions for the owner are in `TASKS.md`
  («V2, the tournaments list», «V1 tournaments, found while V2's list was
  built»).
- **Checked**: V1's suite (1035 tests) and build; the app's tests (358),
  type check, lint from a scratch copy, the Android bundle; and the screen
  driven in a browser with the data layer replaced, at 390 and 320 points
  wide, in both languages (`apps/mobile/README.md`, «Not yet»). Not tried
  on a phone.

## 2026-12-07 (V2: a game is edited and deleted in the app)

The pencil on the V2 app's game page (04) now opens the game in the
wizard's three steps (`/edit-game/[id]`), where its organiser or an admin
changes it and deletes it — until now the pencil opened V1's page. **It is
real**: a save changes the game in the database V1 uses and puts a notice
on the phones of those in it; a delete asks the club to cancel the game's
tee-time booking, which cannot be taken back, marks the game deleted and
tells everyone in it. Nothing here was tried against a real game or the
club's system.

- **`packages/core/src/game-edit.js`, new** — what V1's edit page and game
  page do between the button and the database (`src/app.js`:
  `renderEditGame`'s submit, `reflowGroupsBySize`, `fillFromWaitingList`,
  `handleDelete`, and who `renderGameView` shows the two buttons to),
  apart from any screen: who may edit and delete and until when, what a
  change writes, the lines the players are sent, the flights dealt again,
  the cancel and what is written down of it. `scripts/test-game-edit.mjs`,
  new, 49 tests, keeps V1's own lines as they stood today and checks the
  file against them. **V1's pages are not rewired** and behave as before.
- **Where the app parts from V1's pages, on purpose.** Only what the
  organiser changed is written, on the database's own copy of the game,
  and what changed is worked out against that copy; V1 writes back the
  whole game as its page read it, and tells the players of «changes» to
  fields an old record never held. The flights are dealt again only when
  the flight size changes. When an edit seats a waiting member on a booked
  tee time, the club is sent the game's players. A game moved to another
  course does not keep the first one's tee. Who sees the game is set to
  one of two things — everyone, or the organiser's followers — and setting
  it clears V1's circles and «invited only»; left alone, they stay. An
  hour after the tee time the game is closed to an admin as well. A delete
  reads the game again first, asks the club to cancel only a booking it
  still holds, and marks only a game that is there; a cancel the club did
  not make can be asked again, and a delete that could not be written is
  tried again without a second cancel.
- **Left as V1 has it**: an edit never books a tee time, moves one or
  cancels one — the organiser of a booked game is asked whether they know
  that, before its day, time or course changes; a game is not saved with
  its tee time gone; the round is not changed; the players are told of a
  new day, time, course, flight size, notes and audience, and of nothing
  else; a booking the club would not cancel does not keep the game, which
  is deleted and put on the admin's list; a deleted game's record stays.
- **In the app** (`apps/mobile`): `src/data/edit-game.ts`, new (`saveEdit`,
  `removeGame`, `cancelAgain`: one change to a game at a time from a
  phone, and nothing with no connection); `src/data/games.ts` `changeGame`
  and `markDeleted` (transactions), `markBookingCancelled`,
  `saveBookingState`; `src/data/booking.ts` `cancelTeeTime` (waited on for
  70 seconds at most); `src/edit/edit-model.ts`, new (the draft, which of
  its fields the organiser changed, the live game brought under an open
  draft, and in words what the save will change and what a delete takes
  with it; with tests); `src/edit/steps.tsx`, new; the screen,
  `src/app/edit-game/[id].tsx`, new. The steps are drawn with the create
  wizard's parts (`create/steps.tsx` now gives out `ReviewGroups` and
  `MoreSettings`; in `create/sheets.tsx` the clock can take a game's own
  minute and the format picker a hint of the caller's), and the create
  wizard looks and behaves as it did.
- **On the game's page**: the pencil is shown by the rule an edit itself
  goes by; the foot line no longer names editing; and a booking cancelled
  at the club is said to be, under its code, to the organiser — V1's page
  shows the code as though it stood. Fifty-three words are new in both
  languages, and the two that sent an organiser to the web to edit are
  gone.
- **Not in this change**: changing the round; a flight of more than four
  on a game that does not have one; a check of the players' other games
  when a game is moved; a notice of a new format, scoring or tee.
- **For the owner** (`TASKS.md`, «V2, editing a game and deleting it» and
  «V1 edit and delete»): whether the round can be changed; flights of more
  than four; a notice for a new format, scoring or tee; the players' other
  games when a game is moved; what may be edited in the hour after the tee
  time; where an admin removes an old game nobody scored; whether an admin
  sees the booking code; whether the players are told when the club
  cancels a booking; a booking known by its code alone; an organiser who
  does not play in their own game; the colour of the confirming button;
  and twelve places where V1 could follow the app.
- **Checked**: `tsc`, ESLint with Expo's config (from a scratch copy, as
  before), the app's 328 tests (22 new), V1's 1007 (49 new) and its build,
  an Android bundle. The shared rule and the wizard's model were also
  broken on purpose, one small fault at a time (341 of them), to see that
  a test notices: all but one were caught, and that one no record the apps
  write can tell apart. The wizard was driven in a browser with the data
  layer replaced — a stand-in database, club and notices — at 390 and 320
  points wide, in both languages, through every case the README lists.
  **Not tried on a phone; no real game was edited or deleted, the club was
  not called and nobody was sent a notice.**

## 2026-12-07 (V2: the organiser adds, removes and invites on a game's page)

On the V2 app's game page (04) the game's organiser now puts a member into
a flight («Нэмэх»), takes a player out (the row's «⋯», «Тоглолтоос хасах»)
and invites members («Урих») — until now each of these opened V1's page.
**It is real**: the roster is changed in the database V1 uses, a booked tee
time's players are sent to the club's booking system, and an invitation is
a notice on a member's phone. Nothing here was tried against a real game
or the club's system.

- **`packages/core/src/game-manage.js`, new** — what V1's page does between
  the button and the database (`src/app.js`: `handleAddToGroup`,
  `handleRemovePlayer`, `handleInvite`, and who `renderGroupCard` and
  `renderGameView` show the buttons to), apart from any screen: who may
  and until when (the organiser or an admin, until the tee time and while
  the game is played; inviting, the organiser alone, until an hour after
  it), the members to choose from, the three changes.
  `scripts/test-game-manage.mjs`, new, 37 tests, keeps V1's own lines as
  they stood today and checks the file against them. **V1's page is not
  rewired** and behaves as before. `game-join.js` lends it `syncBooking`
  and `quietly`, unchanged.
- **Where the app parts from V1's page, on purpose.** The roster and the
  list of the invited are changed on the database's own copy of the game,
  at the moment of writing; V1 writes back the whole game as its page last
  saw it. A member who plays another game within two hours is not added
  (V1's «+ Нэмэх» does not ask). The flight is the one that was pressed,
  found again by who sits in it. The organiser is not on the list to add,
  and a member's own row has no «⋯»: they join and leave as members do,
  which tells the others. The club is sent the players as after a join —
  from the members' own records, and not at all when no seat changed
  hands. An invitation goes only to a member the write newly put on the
  list.
- **Left as V1 has it**: nobody is told when the organiser adds or removes
  a player, and an invitation cannot be taken back. The app says the first
  before either is done.
- **In the app** (`apps/mobile`): `src/data/roster.ts` `addToFlight`,
  `removeFromGame`, `invite` (one change to a game at a time from a phone,
  let go once the game is written: the club is told after that);
  `src/data/games.ts` `changeInvited` (a transaction; only the list is
  written); `src/play/game-model.ts` (which rows and flights carry the
  buttons, `removal`); `src/play/manage-model.ts`, new (why a change did
  not happen, and the question before a removal, in words; with tests);
  `src/create/sheets.tsx` (the wizard's member picker takes a title, a
  hint, its own list, one choice or several — the wizard's use is as it
  was); `src/ui/kit.tsx` (a button can be `off` while something else is on
  its way); the page, `src/app/(tabs)/play/[id].tsx`.
- **On the page**: «Нэмэх» on each flight with a free seat opens the
  picker for one member, and nothing is written until «Нэмэх · О. Анар»
  under it is pressed. «⋯» opens the player's menu, and «Тоглолтоос хасах»
  asks first, saying what is given up and who moves up. «Урих» opens the
  picker for several («Урих · 2 хүн»). While a change is written its
  button turns and the others wait; then the organiser goes on, and «Клубт
  мэдэгдэж байна…» stays over the flights until the club has answered.
  Twenty-two words are new in both languages. The page's foot line now
  names only what still opens on the web — editing a game, the other
  formats' score entry — and the picker's hint under the followed members
  reads «…хайж олно», not «…хайж урина», now that it also adds.
- **Not in this change**: editing a game and deleting it (the pencil still
  opens V1); a notice to an added or removed player.
- **For the owner** (`TASKS.md`, «V2, the organiser's adding, removing and
  inviting» and «V1 add, remove and invite»): whether an added or removed
  player is sent a notice; several members at one press; taking an
  invitation back; what an admin may do, and whether an admin is invited
  as a member is; whether V1 follows the app on the two-hour rule, the
  write and its own-row «✕».
- **Checked**: `tsc`, ESLint with Expo's config (from a scratch copy, as
  before), the app's 306 tests (8 new), V1's 958 (37 new) and its build,
  an Android bundle. The page was driven in a browser with the data layer
  replaced — a stand-in database, club and notices — at 390 and 320 points
  wide, in both languages, through every case the README lists. **Not
  tried on a phone; no real game was changed, the club was not called and
  nobody was sent a notice.**

## 2026-12-07 (V2: the booking's money on a game's page)

On a game with a tee time booked, the V2 app's game page (04) now asks the
club itself what the booking costs and who has paid, and keeps the answer
on the game — what V1's page does. So «Таны green fee» stands on the page
after a seat is taken in the app; until now it appeared only once somebody
had opened the game in V1. **It is real**: the questions go to the club's
booking system, and the answer is written on the game in the database V1
uses (`bookingQuote`, and `bookingPaid` with `paidAt` and `paidAmount`
when the club's «all paid» changes). Nothing here was tried against the
club's system or a real game.

- **`packages/core/src/booking-money.js`, new** — the rule of V1's page
  (`src/app.js`: `refreshBookingMoney`, `bookingPriceDue`, the condition in
  front of it, `bookingMoneyHTML`), apart from any screen: who asks (the
  organiser, a player seated or waiting, an admin; until the roster
  closes, and after that only while there is no price), when, what an
  answer changes on the game, and the organiser's line.
  `scripts/test-booking-money.mjs`, new, 28 tests, keeps V1's own lines as
  they stood today and checks the file against them, over every answer the
  club can give. **V1's page is not rewired** and behaves as before.
- **Where the app parts from V1's page, on purpose.** A change of players
  asks the club when the booking log says the list has arrived
  (`players_sync_ok`), not two and a half seconds after the count changed.
  What is written is decided on the database's copy of the game when the
  answer is in, in one write, and not at all for a game that is gone or a
  booking cancelled or replaced meanwhile. The seats are told apart by the
  members' own records, read then, or nothing is written. A newer question
  takes over from one still waiting.
- **In the app** (`apps/mobile`): `src/data/booking.ts` `loadBookingMoney`
  (the two reads V1 makes), `src/data/games.ts` `saveBookingMoney` (the
  four fields, one write), `src/data/money-asks.ts` (this phone's
  questions, kept apart from any screen: once in half a minute a game, and
  at once when the club has just been given the players; with tests),
  `src/data/booking-money.ts` (the rule bound to the club and the
  database), `src/play/use-booking-money.ts` (the page asks while it is
  looked at: opened, come back to, changed under it, the app brought back
  to the front — not from under another screen).
- **On the page**: «Таны green fee» says «Үнийг клубээс асууж байна…» until
  the club's seats have been read since the member got theirs, and «Үнийг
  клубээс уншиж чадсангүй. Clubhouse дээр лавлана уу.» when the club could
  not say; then the amount with «Төлсөн» or «Төлөгдөөгүй · clubhouse дээр
  төлнө». Under the booking code the organiser has V1's line: «Нийт дүн»,
  the total, and in small «2 × 180,000₮ · төлсөн 1/2» (or «3 суудал ·
  төлсөн 0/3», «Зочны үнэ · төлсөн 0/1»). Four words for it are new in
  both languages (V1's keys and words).
- **Not in this change**: paying a seat by QPay (off in V1 too); showing
  the organiser whose seats are paid, which waits for the owner.
- **For the owner** (`TASKS.md`, «V2, the booking's money on a game's
  page» and «V1 booking money»): whether the organiser sees «Төлсөн»
  beside each player; «Нийт дүн» or V1's «MTBogd-ийн бодит үнэ»; the
  function the club is read through (`/api/mtbogd`) answers anyone, and a
  booking's payment status lists names and phone numbers; whether V1
  follows the app on when it asks and how it writes.
- **Checked**: `tsc`, ESLint with Expo's config (from a scratch copy, as
  before), the app's 298 tests (18 new), V1's 921 (28 new) and its build,
  an Android bundle. The page was driven in a browser with the data layer
  replaced — a stand-in club holding each booking's players and payments —
  at 390 and 320 points wide, in both languages, through every case the
  README lists. **Not tried on a phone; the club was not asked and no real
  game was written to.**

## 2026-12-07 (V2: joining a game and leaving it)

In the V2 app a member joins a game and leaves it on the game's own page
(04), and a game with a tee time booked at the club is joined through the
step that shows what the seat costs first (04b · Нэгдэх ба төлбөр). Until
now both opened V1's pages. **What they change is real**: the roster of a
game every member sees, a notification to each of the others in it, and —
on a booked tee time — the list of players the club holds for the booking,
which the list sent replaces. Nothing here was tried against a real game or
the club's system.

- **`packages/core/src/game-roster.js`, new** — who sits where: a joiner
  takes the first flight with room, else the end of the waiting list; when
  a player leaves, each free seat goes to whoever has waited longest and a
  flight left empty is dropped; the roster closes an hour after the tee
  time. **V1's page is rewired to the two moves** (`src/app.js`:
  `handleJoin`, `handleLeave`, `handleAddPlayer`, `handleRemovePlayer`;
  `cleanEmptyGroups` is gone) **and seats as it seated**, with three
  differences, each for a roster V1 rarely meets: a roster the database
  hands back with a gap in it (a flight emptied while a later one has
  players) is read whole, where the old lines put a joiner on the waiting
  list of a game with free seats or stopped with an error; a game that
  names no flight size counts four, where the old lines found it full; and
  a member a roster names twice leaves it altogether, not one place of the
  two. `scripts/test-game-roster.mjs`, new, 23 tests, runs V1's old lines
  beside the new ones over every roster V1 can make.
- **`packages/core/src/game-join.js`, new** — joining and leaving as V1
  does them, apart from any screen: the member's other games are checked
  (one within two hours refuses), the roster is changed, the others are
  told (`player_joined`, `player_left`), a member who gets a seat comes off
  other games' waiting lists at that time, and a seat taken or given up on
  a booked tee time sends the club the game's players, with the outcome on
  the game's booking log. `scripts/test-game-join.mjs`, new, 30 tests,
  keeps V1's own lines and checks the file against them. V1's page keeps
  its own lines for this order and is not rewired to it.
- **Stricter than V1's page, on purpose.** The roster is changed on the
  database's own copy, in a transaction (`changeRoster` in
  `apps/mobile/src/data/games.ts`): two members joining at once are both
  seated. The club is sent names and phone numbers read from the members'
  own records at that moment, or nothing at all if one cannot be read. The
  list is sent again when the roster moved while it was on its way. Nothing
  is sent for a booking the club cancelled, or after leaving a waiting
  list. Nothing is written with no connection: the app checks first and
  says so (`src/data/connection.ts`).
- **On a game's page**: «Нэгдэх» — «Хүлээлгийн жагсаалтад орох» when no seat
  is free — and «Тоглолтоос гарах», which asks first and says what is given
  up. While a change is on its way the button says so, and says «Клубт
  мэдэгдэж байна…» while only the club is waited for.
- **04b · Нэгдэх ба төлбөр** (`apps/mobile/src/app/join/[id].tsx`, rules in
  `src/play/join-model.ts`): the game in three lines with who is in it; on
  yellow, what a seat costs as the club says it now — and a club member's
  price, a flat total, «being asked» or «not known»; how it is paid
  («Clubhouse-д төлөх»; «QPay» drawn as «Удахгүй», as in V1); «Болих» and
  «Нэгдэх». An invitation's «Нэгдэх», on the home screen and among the
  notices, opens this step for a booked tee time and the game's page for
  any other.
- **When the club could not be told**, the join or the leave stands and
  the game's page says so on yellow, with «Дахин илгээх», to the organiser,
  an admin and the member whose change it was — read from the game's
  booking log, where V1 writes the same lines, until a list arrives.
- **Small things with it**: a button can show that it is waiting
  (`Button`, `busy`); when a wait is called slow is one hook
  (`src/ui/use-slow.ts`); whether the phone reaches the database is asked
  in one place (`src/data/connection.ts`, with `connected-soon.ts` tested
  apart).
- **Not in this change**: «Таны green fee» on the game's page still comes
  from what V1's page asked the club, so after a join made in the app it
  shows once somebody has opened the game in V1 — the app asking the club
  itself is next. Inviting, adding, removing and moving a player, editing
  and deleting a game are still V1's pages.
- **For the owner** (`TASKS.md`, «V2, joining a game and leaving it» and
  «V1 join and leave»): pay first or the seat first once QPay is on; what
  becomes of a booking when its last player or its organiser leaves; a
  notice of their own for a member who moves up from the waiting list; the
  function that sends the club its players passes on any list from anyone;
  V1's unused agreement dialog; whether V1 follows the app on the points
  above.
- **Checked**: `tsc`, ESLint with Expo's config (from a scratch copy, as
  before), the app's 280 tests (24 new), V1's 893 (53 new) and its build,
  an Android bundle. The page, the step and the invitations were driven in
  a browser with the data layer replaced, at 390, 360 and 320 points wide,
  in both languages, through every refusal and failure the code names.
  **Not tried on a phone; no real game was joined or left, and the club's
  booking system was not called**: the README lists what that leaves open.

## 2026-12-07 (V2: the notices)

The V2 app shows a member's notices itself (screen 02): the invitations
still waiting for an answer, then everything they were told, a day at a
time. Account's «Мэдэгдэл» row opens it; before, the row opened V1's home.
**What it writes is real**: reading a notice writes `readAt` on the
member's own record in the database V1 uses, and a notice that has had its
time is removed from it.

- **`packages/core/src/notices.js`** gains the rest of V1's list:
  `noticeGroups` and `leadOrder` (one row a game, led by the notice that
  matters most), `noticeStartMs`, `noticeHasOwnWords`, `noticePage`.
  **V1's list is rewired to them and shows what it showed**
  (`src/app.js`, `renderNotifications`): the grouping, the kinds that carry
  their own words, the link a notice may open. One difference, for a notice
  nobody writes: a kind named like a word every object answers to
  («constructor») now ranks last, where the old table read it as a
  function. `scripts/test-notices.mjs` goes from 8 tests to 16 and holds
  the grouping and the link to V1's old lines.
- **02 · Мэдэгдэл** (`apps/mobile/src/app/(tabs)/account/notices.tsx`):
  «Хариу хүлээж буй» on yellow, with the game as it stands now, «Нэгдэх»
  and «Татгалзах»; then the days, the newest first, one row a game with
  «+2» for what is folded under it; a red dot on what is unread;
  «Бүгдийг уншсан»; the line that says when a notice goes. A row opens its
  game in the app, or — a tournament's notice, a lesson's — V1's page.
  Its rules are in `src/notices/` (`notices-model.ts`, `notice-words.ts`,
  `game-watch.ts`; 45 tests).
- **A notice that was read stays**, which V1 has none of: `readAt`, the
  moment by the database's clock. It is written by a transaction that only
  writes onto a notice that is still there (`src/data/notifications.ts`),
  so that marking one V1 has just removed never makes a new record — the
  server sends a phone notification for every record made.
- **What has had its time is removed from the database** by the app, by
  the database's clock (`src/data/clock.ts`) and only once it has been
  heard from: a notice whose game started more than a day ago, a read
  notice with no start after seven days, an invitation with nothing left to
  answer. Nothing unread is removed before its game has started. V1's own
  removing is unchanged.
- **The number on the Account tab is the unread now** (before: V1's count
  of all that stand). The notices are read once for every tab
  (`src/notices/use-notices.tsx`); `src/account/use-notice-count.ts` is
  gone, and Account is a stack of its own (`(tabs)/account/`).
- **The home screen's invitations are the notices' cards**: one stays
  until its game starts (before: until a day after), and turning it down
  removes every invitation to that game (before: the one notice).
- **Nothing in a record is taken on trust**: anyone can write under
  `notifications/`. A notice is known by its key; names, headings and lines
  are plain text; an id or a link is used only when it can be one; a kind
  the app does not know is not guessed at. `t()` now puts a name in as it
  is, whatever signs it holds («$&»).
- **«Нэгдэх» still opens V1's page**, as everywhere in the app; a
  tournament's notices read as the server words them, in Mongolian. Both,
  and how long a notice is kept, are for the owner (`TASKS.md`, «V2, the
  notices»).
- **Decided by the owner today, recorded here**: a round entered in V2
  does not move V1's own index, and that stays (`TASKS.md`,
  `PROJECT_NOTES.md`, `apps/mobile/README.md`). No code changed for it.
- **Checked**: `tsc`, ESLint with Expo's config (from a scratch copy, as
  before), the app's 256 tests, V1's 840 and its build, an Android bundle.
  The screen was driven in a browser with the data layer replaced, at 430,
  390, 360 and 320 points wide, in both languages. **Not tried on a phone,
  and no real notice was marked or removed**: the README lists what that
  leaves open.

## 2026-12-07 (V2: the club hub and Account)

The V2 app's «Клуб» and «Account» tabs are its own screens now (13 and 22)
and no longer a line that says «not yet». Both lead on to V1's pages for
what is not rebuilt: nothing in this change writes anything but the
language chosen, which is kept on the phone.

- **`packages/core/src/notices.js`, new** — how a member's notices are
  counted (`activeNoticeCount`) and which have passed (`noticeExpired`).
  **V1's bell is rewired to it and counts what it counted**
  (`src/app.js`: `activeNotifCount`, `renderNotifications`).
  `scripts/test-notices.mjs`, new, 8 tests, in `npm run test:mp`, holds the
  two to V1's old lines.
- **13 · Клубын төв** (`apps/mobile/src/app/(tabs)/club.tsx`): food
  ordering with the member's own order while it is on its way — when it was
  made, how many dishes, how much, and «Бэлдэж байна» or «Хүлээгдэж байна»;
  the ways to coaching, the members and the statistics; the club's news;
  and the four services under «Тун удахгүй». Its rules are in
  `src/club/club-model.ts` (20 tests).
- **The member's order is read by key**, from twelve hours back, and only
  while the hub is looked at (`src/data/club.ts`): V1's «Миний захиалга»
  reads every order there has ever been. No index is added; one member's
  orders alone would need one (`TASKS.md`).
- **A news link is opened only if it is a web address** (`webAddress`):
  `javascript:`, `data:`, `tel:` and the like are dropped, and an address
  with no scheme is read against V1's site, as V1's page reads it.
- **22 · Account** (`src/app/(tabs)/account.tsx`): the member's card with
  «2026 оноос гишүүн» and — only as GHIN® gives it — their Handicap Index®;
  the notices with their count; the profile; the settings; the language;
  for an admin, V1's console in the phone's own browser; the way out, which
  asks first; the app's version and the trademark notice. Its rules are in
  `src/account/account-model.ts` (13 tests).
- **The Account tab carries the count of notices** in the bottom bar: V1's
  bell, moved. It drops by itself when a game starts
  (`src/account/use-notice-count.ts`).
- **The language can be changed**: Монгол or English, on the Account
  screen, kept on the phone (`src/data/lang.ts`) and read before the first
  screen is drawn. The root layout draws every screen again in the new
  language and the member stays where they were
  (`src/app/_layout.tsx`; `test/lang.test.ts`, 5 tests).
- **Shared parts**: `TabHeader` in `src/ui/kit.tsx` (the games list uses it
  too, and looks as it did), the rows of a list that leads somewhere in
  `src/ui/rows.tsx`, five icons. `src/ui/not-yet.tsx` is gone.
- **Where the screens part from the designs**, all in
  `apps/mobile/README.md` («The club hub», «Account»): no «148 гишүүн» (it
  would mean reading the whole members list); «Монгол · English» without
  Korean; the profile row says what V1's page really holds for that member;
  the version is the app's real one; the bottom bar has no rolling ball
  yet.
- **Checked**: `tsc`, ESLint with Expo's config (from a scratch copy, as
  before), the app's 212 tests, V1's 832 and its build. Both screens were
  driven in a browser with the data layer replaced, at 430, 390 and 320
  points wide, in both languages. **Not tried on a phone**: the README
  lists what that leaves open.

## 2026-12-07 (V2: score entry)

The V2 app enters a stroke-play game's scores itself (screen 09): a flight
a hole at a time, with «−» and «+» for each player, the handicap each plays
the game off, the strip of holes, the hole's map, the game's standing, and
ending the round. **What it writes is real**: a tap puts the stroke where
V1's scorer puts it, on a real game. Any other format's score entry is
still V1's page.

- **`packages/core/src/game-card.js`** gains the rules of entering a card:
  `stepStrokes` (what «+» and «−» make of a hole), `firstOpenHole` (the
  hole a group opens on), `canFinishGame`, `runningFigure` (the figure
  beside a name), `MAX_STROKES`, `DEFAULT_STROKES`, `GAME_HCP_MAX`.
- **V1's scorer is rewired to them and does what it did**
  (`src/game-score.js`): the two steppers, the hole it follows, who may
  end the round, the running figure, the HCP range.
  `scripts/test-game-entry.mjs`, new, 13 tests, in `npm run test:mp`: the
  stepper held to V1's old lines for every stroke count and par.
- **`packages/core/src/course-map.js`, new** — which courses have a map,
  who is shown its buttons and the address a hole opens at, moved out of
  `src/course-map.js`, which keeps its exports and its localhost override.
  `scripts/test-course-map.mjs` gains a test that the two give the same
  addresses. `docs/course-map.md` says where each part is now.
- **`apps/mobile`, the screen** — `src/app/score/[id].tsx` (`/score/[id]`,
  an optional `flight`), over the tabs with no bottom bar. What it shows
  and what a tap writes is worked out in `src/score/score-model.ts` (28
  tests); its parts and sheets are in `src/score/`. «Оноо оруулах» on a
  game's page and the home card's «Оноо руу» open it for a stroke-play
  game, and V1's page for any other format (`scoreEntryIn`).
- **`apps/mobile/src/data/scores.ts`, new** — a hole, a player's handicap
  for the game and the round's end, each written where V1's store writes
  it, with V1's audit line for every changed hole. `src/data/open-writes.ts`
  (3 tests) counts the writes the database has not answered, so the screen
  can say «on their way» and «not sent yet», and still says it when it is
  opened again.
- **The scorecard's screen has a second address**, `/scorecard/[id]`, over
  the whole phone: score entry opens that one, so «back» leads to the hole
  being entered. The screen moved to `src/play/scorecard-screen.tsx`; both
  routes show it.
- **It writes no `rounds/` record.** V1's scorer turns a full card of a
  member with a GHIN® number into one and works its own index out again;
  V2 works out no handicap, so a round entered in V2 does not move V1's
  index. Asked of the owner on a decision card, and in `TASKS.md`;
  `apps/mobile/test/no-own-handicap.test.ts` now fails if a source there
  names those records.
- **With no connection** strokes can be entered and are sent when it
  returns, for as long as the app stays open: the Firebase JS SDK holds
  them in memory only. The screen says so and does not let the round be
  ended meanwhile; holding them through a closed app needs the native SDK.
- **Where the screen parts from V1's scorer**, all in
  `apps/mobile/README.md` («Score entry»): it never changes the hole by
  itself; a back nine's holes are called 10 to 18; the handicap is only
  the one entered for the game; ending the round is asked about first; a
  handicap is typed as digits only; the standing orders gross scores by
  how they stand to par.
- **Where it parts from the design**: the course's full name; a label on
  the figure in every case; a handicap sheet, a hole picker and a question
  before the round is ended, none of which the design draws; tighter rows
  on a phone narrower than the design. The larger buttons proposed on the
  canvas are not built.
- **For the owner** (`TASKS.md`): V1's index and rounds entered in V2; the
  native SDK for unsent strokes; `npx expo install react-native-webview`
  for the map as a page of the app; the larger buttons; and four things
  found in V1's scorer and board and left alone.
- Checks: `npm run test:mp` 824 pass; `npm run build` passes. In
  `apps/mobile`: `tsc --noEmit` clean; `npm test` 174 pass; ESLint with
  `eslint-config-expo` clean (from a scratch copy, as before). The screen
  was driven in a headless browser with the data layer replaced by
  stand-ins — no real stroke was written: beside the design; taps and
  what each writes; a second phone entering the same hole; a slow write, a
  refused one, no connection and its return, also after leaving the screen
  and opening it again; the handicap sheet with a number out of range;
  the hole picker; ending a round and opening one again; the card and
  back; a back nine; a course with no card; Competition 9/9 on the last
  hole; a match-play game; a game the member may not mark; a game that is
  not there; an admin who is not playing; the links from a game's page and
  from the home card; 430, 390, 375, 360 and 320 points wide; in English.
  Not tried on a phone.

## 2026-12-07 (V2: the scorecard)

The V2 app draws a stroke-play game's score card itself (screen 12): the
card as two tables a phone is wide enough for, the game's three net
reports in one table, the member's own round at a glance, and sharing, a
QR code and V1's printable page. It reads and never writes. Any other
format's card is still V1's page.

- **`packages/core/src/scorecard.js`, new** — how a stretch of holes is
  summed, what a hole's strokes are called against par, and how a contest
  is ranked (`segSum`, `holeResult`, `reportEntry`, `rankReport`,
  `strokeReports`). Moved out of V1's printed card, so the two cards read a
  round alike; which handicap a player plays off is not in it — each app
  passes its own.
- **V1's printed card is rewired to it and prints what it printed**
  (`src/scorecard.js`, `src/scorecard-grid.js`). `scripts/test-scorecard.mjs`,
  new, 10 tests: the printed reports of an 18-hole game, a nine-hole game
  and a game with no card held to what the page printed before the move,
  and the shared ranking held to V1's old code over 400 games made at
  random.
- **`packages/core/src/qr.js`, new** — a QR code with no package: byte
  mode, error-correction level M, versions 1 to 10 (213 bytes at most),
  the mask chosen by the standard's rules; `qrCode(text)` gives the modules
  and `qrPath(code)` one SVG path. `scripts/test-qr.mjs`, new, 9 tests:
  the same modules as the `qrcode` package V1 prints with, for every
  length from 1 to 213 bytes, each of the eight masks at every version,
  and UTF-8 texts. V1 does not use it.
- **`apps/mobile`, the screen** — `src/app/(tabs)/play/scorecard/[id].tsx`
  (`/play/scorecard/[id]`, an optional `flight`), and everything it shows
  worked out in `src/play/scorecard-model.ts` (28 tests). «Scorecard» on a
  game's page and a played game's row open it for a stroke-play game, and
  V1's page for any other format (`scorecardIn`). `src/play/names.ts`
  gains the name for a narrow column: the given name, with the father's
  initial where two players share it. The words are in both dictionaries.
- **A handicap is only the one entered by hand for that game.** V1's card
  works one out from the member's index where none is entered; V2 works
  out none (the owner, 2026-12-07), so such a player has no net here and
  stands after the nets, by gross — the two cards can order such a game
  differently, and a line under V2's report says when it applies.
- **Where the screen parts from the design**, all in
  `apps/mobile/README.md` («The scorecard»): «Хуваалцах» where the design
  has «Линк хуулах» (no clipboard module, and none could be installed
  here); a row of flight chips; the reports cover the whole game, as V1's
  do, where the design lists one flight; a card still being played has no
  place number.
- **For the owner** (`TASKS.md`): whether the reports follow the flight
  chosen; `npx expo install expo-clipboard` for «Линк хуулах»; and one
  thing found in V1 and left alone — it numbers a card that is still being
  played.
- Checks: `npm run test:mp` 810 pass; `npm run build` passes. In
  `apps/mobile`: `tsc --noEmit` clean; `npm test` 140 pass; ESLint with
  `eslint-config-expo` clean (from a scratch copy, as before). The screen
  was driven in a headless browser with the data layer replaced by
  stand-ins: beside the design at twice its size; a round with an eagle,
  birdies and a card still being played; three flights; a back nine being
  played; a course with no card; a match-play game; a game with no score;
  a game that is not there; the links from a game's page and from the
  played rows; 390, 360 and 320 points wide; in English. The QR code on
  the screen was read back from its pixels and is the code the `qrcode`
  package makes for the same link. Not tried on a real phone: the share
  sheet, printing from the in-app browser, and a camera reading the code.

## 2026-12-07 (V2: making a game — the three-step wizard)

The V2 app's «+» now opens a wizard in place of V1's page, as the owner
asked («creation pages are wizards», 2026-12-07): where and when, the
format and who plays, everything read back. **What it makes is real.** The
app has no test system behind it: a game made in it is saved for every
member, the invited and the followers are notified, and a tee time picked
in it is booked at the club in the member's name.

- **`packages/core/src/game-create.js`, new** — what making a game means,
  apart from any screen: the checks (not in the past; not within two hours
  of another game the member plays in), the tee-time hold and confirmation
  for one seat, the record that is saved, who is told, and what a failure
  leaves behind (`createGame`). Written from V1's create page and checked
  against four records V1 saved: `scripts/test-game-create.mjs`, 27 tests.
  V1's page is not rewired to it — V1 is frozen for bug fixes — and still
  carries the same rules inline.
- **A game for the organiser's followers** — `audience: 'followers'` on a
  game, the second of V2's two audiences (the owner, 2026-11-29).
  `canSeeGame(game, viewer, follows)` in `packages/core/src/game-list.js`
  hides it from a member who does not follow the organiser; a game without
  the field is shown as it always was. V1's feed passes the member's
  follows, and V1's edit page shows the choice on a game that has it and
  keeps or clears it (it is offered on no other game). 2 new tests in
  `scripts/test-game-list.mjs`.
- **V1, otherwise unchanged for a member.** `memberName` moved to
  `packages/core/src/member-record.js` (`src/store.js` exports it as
  before). `packages/core/src/booking.js` takes the functions' addresses
  from `setBookingApi` for an app not served from the site; V1 sets
  nothing and calls what it called. Compared in a headless browser on this
  branch and on `main`: V1's create page made the same booking calls and
  saved the same record in four cases, and a feed of games made before
  today is the same.
- **`apps/mobile`, the wizard** — `src/app/new-game.tsx`, a screen over the
  tabs that the tab bar's «+» opens; `src/create/` (the draft and
  everything the steps show in `wizard-model.ts`, the three steps, six
  pickers: the day, the club's tee sheet, a clock, the format, the
  course's tees, the members to invite); `src/ui/sheet.tsx` (one panel or
  question at a time over the screen); `src/data/` (`booking.ts`,
  `create-game.ts`, `within.ts`, and what `games.ts`, `members.ts` and
  `notifications.ts` needed to save a game and tell people). The words
  are in both dictionaries.
- **Where a booking can go wrong**, the wizard is stricter than V1's page:
  a request is waited on for 70 seconds at most; with no answer or a 5xx
  at the confirmation — when nobody knows whether the club booked — the
  tee time comes off the form, so a second press cannot book it twice,
  and the member is told to ask the club first; a tee time booked for a
  game that could not be saved is saved again with no second booking. All
  of it is in `apps/mobile/README.md` («Making a game»), with where the
  screens part from the design (QPay drawn but off, as in V1; no Course
  Handicap™ promised; no «1-р нүхнээс эхэлнэ»).
- **The games list and a game's page** say «Дагагчдад» on a followers'
  game, and read the name a game carries as text again (`storedName`): V1
  saves a name made safe for a web page, so one with «'» or «&» in it read
  «&#39;» in the app.
- **For the owner** (`TASKS.md`): tee-time QPay; a database index for
  finding members and games (a rules change); the starting hole; whether
  a tee must be chosen; and two things found in V1 and left alone — its
  create page can book twice after a failed confirmation, and it prints a
  game's organiser escaped twice.
- Checks: `npm run test:mp` 791 pass; `npm run build` passes. In
  `apps/mobile`: `tsc --noEmit` clean; `npm test` 107 pass; ESLint with
  `eslint-config-expo` clean (from a scratch copy, as before). The wizard
  was driven in a headless browser with the data layer replaced by
  stand-ins — the tee sheet, the booking, the saves, the notifications —
  beside the three design screens, in English, and through twenty cases:
  a booked game, another course, no booking, the club refusing the hold
  and the confirmation, no answer at each, a save refused after booking
  and saved again, 18 ↔ 9 with a tee time picked, a clash with another
  game, a slow club and a slow save, an empty and an unread tee sheet, an
  unread members list. The club's booking system was not called. Not
  tried on a real phone.

## 2026-12-07 (V2: dates and format names as the designs now write them)

The owner's wording pass («12-р НҮХ») went over every design; the V2 code
says the same words. Nothing in V1 changes.

- **Dates** — a day's heading in the games list is «5-р сарын 19 · Лхагва»
  (was «5-р сар 19»); the opened weather block starts «Ня 5/16 · 09:20»
  with the two-letter weekday the home screen already uses (`briefDay`,
  one `WEEKDAY_SHORT` list in `src/i18n/dates.ts` for both).
- **Format names** — Stroke play, Four-Ball, Foursomes, and «Scramble» in
  Mongolian too (were Strokeplay, Fourball, Foursome, «Скрэмбл»). Only the
  words: the keys and the stored `format` values are V1's.
- A game's page: the folded flight's label column is 74 wide, as drawn.
  The design's «1-р нүхнээс эхэлнэ» is not shown: a game does not record
  its starting hole (noted in `apps/mobile/README.md`).
- Checks, `apps/mobile`: `tsc --noEmit` clean; `npm test` 81 pass; ESLint
  with `eslint-config-expo` clean (from a scratch copy, as before).

## 2026-12-07 (V2: the weather on a game's page; «3-р флайт»)

A game's page in the V2 app now has the weather the design draws: one
folded line under the flights that opens into the hours of the round. The
owner also asked for Mongolian wording with the number first.

- **`packages/core/src/weather.js`, new** — how a forecast is read, moved
  out of `src/weather.js` and `src/app.js` so both apps share it: where a
  course is (`geoForLocation`), the request (`forecastUrl`), which games
  get a forecast (`inForecastRange`: not once the tee time has passed, not
  beyond 16 days), the tee-time hour and the day (`pickHour`, `pickDay`),
  what earns a warning (`weatherWarnings`: wind from 8 m/s, rain from 60 %,
  0° or colder) and the sky's icon and name (`wmoInfo`). New beside them:
  `pickHours` (the hours of a round) and `WEATHER_SOURCE` (the credit).
  `scripts/test-weather.mjs`, 9 tests.
- **V1 is unchanged for a member.** `src/weather.js` keeps its fetch and
  its cache and imports the rest back; `renderGameWeather` asks the shared
  rules which games and which warnings. Compared in a headless browser on
  this branch and on `main`, same games, same clock, same forecast: ten
  game pages (calm, each warning exactly on its line and just under it, a
  night tee time, the forecast's last day and past it, teeing off now,
  started, yesterday) and the home strip gave the same HTML, byte for byte.
- **`apps/mobile`** — `src/data/weather.ts` (the forecast, kept the way V1
  keeps it: an hour fresh, six hours when the network fails, `null` rather
  than an error), `src/play/weather-model.ts` (the block's words, 6 tests)
  and the block itself on `(tabs)/play/[id].tsx`. Folded: the sky, the
  temperature at tee time and the wind, or the first warning in the wind's
  place, in red. Opened: the hour in full, the warnings, six hours from
  the tee-time hour, and the source's name as a link.
- **The source, for the owner** (`apps/mobile/README.md`, «Weather»;
  `TASKS.md`): Open-Meteo's free service is for non-commercial use, and its
  data is CC BY 4.0 and asks for a link beside it. V2 shows the link; V1
  shows none yet. Nothing was changed in V1 for this.
- **Wording**: «{n}-р флайт» where the app said «Флайт {n}» (a game's page
  and the list's rows), after the owner's «12-р НҮХ» on 2026-12-07. English
  keeps "Flight 3".
- Checks: `npm run test:mp` 762 pass; `npm run build` passes. In
  `apps/mobile`: `tsc --noEmit` clean; `npm test` 80 pass; ESLint with
  `eslint-config-expo` clean (from a scratch copy, as before); the page
  driven in a headless browser with the forecast request answered by the
  test — a calm morning against the design, a storm with all three
  warnings, a failed request (no block, no error), a live and a played
  game (no request at all), the second course, the credit link.

## 2026-12-07 (V2: the games list and a game's page)

The «Тоглох» tab of the V2 app is no longer a link to V1: the games list
(03) and a game's page (04) are built from the agreed design. The owner
also decided that creation pages are step-by-step wizards in V2; the game
wizard (05) is next, the tournament wizard is drawn in its own thread.

- **`packages/core`, three new modules** — V1 imports them, so its feed and
  cards run the same code as before:
  - `game-list.js`: the feed's rules, moved out of `src/app.js` — circles,
    who sees a game (`canSeeGame`), the six filters, the three shelves
    (`gameBuckets`: by day, the last 7 days, the archive), the suggestion
    score. New beside them: `gameSeats` (seats taken of all there are) and
    `followedInGame`. `scripts/test-game-list.mjs`, 9 tests.
  - `game-card.js`: a game's card read without a screen, moved out of
    `src/game-score.js` — `groupsOf`, `canScoreGamePlayer`, `gameScoreLine`,
    `fmtToPar`, `isCompMode`, `splitHcp`. Which handicap a player plays off
    stays out of it (`gamePlayingHcp` is V1's).
  - `strokes.js`: `courseHandicap`, `strokesReceived`, `gameHoleCount`,
    split from `handicap.js`, so the format modules no longer import the
    file that works a handicap out. `handicap.js` re-exports them.
- **V1 is unchanged for a member.** `src/app.js` calls the shared rules
  (`renderGamesHome` → `gameBuckets`); the feed was compared in a headless
  browser on this branch and on `main`, same data, same clock: six
  filters, three shelves, the home page and three game pages gave the same
  text, byte for byte.
- **`apps/mobile`, the screens** (`src/app/(tabs)/play/`): «Тоглох» is a
  stack inside the tab, so a game's page keeps the bottom bar; the list is
  its anchor, so a game opened from the home screen goes back to the list.
  - 03: two sections (Тэмцээн still opens V1), six filter chips, a tile
    per day, the history shelf with the member's own score on a played
    game, the archive folded and drawn 30 rows at a time.
  - 04: header with share and edit; the member's place on the waiting
    list; their green fee and, for the organiser, the booking code; the
    flights — the member's own first and opened — with each player's
    hand-entered HCP, card so far and a follow star; waiting list; notes;
    the organiser's invitations; links to the scorecard and the food order.
  - What changes a game (join, leave, invite, add a player, edit, score
    entry) opens V1's page: in V1 each writes the roster, the tee-time
    booking and notifications together. Following a player is written by
    the app (`follows/`, `followers/`, as V1 does).
  - The home screen's game links open the V2 page; «Оноо руу» goes straight
    to the member's own flight's card; the seat count on the main card is
    the list's (`gameSeats`).
- **Where V2 parts from V1 on purpose** (`apps/mobile/README.md`): a game
  is «Дүүрсэн» when no seat is left in any flight (V1: when the first
  flight is full, and it counts the waiting list into «6 / 4»); a played
  game says «Дууссан» or shows the score (V1: «Нээлттэй»).
- **Handicaps** (`docs/handicap-terms.md`): the order a game's HCP is taken
  in for a player with no GHIN® number, as agreed with the owner — entered
  by hand for the game, else the admin's HCP, else gross only. The page
  shows the first; the admin's field is not built (it needs a database
  rule, which waits for the owner's go-ahead). The guard test now follows
  imports: nothing the app loads reaches `handicap.js`, through any shared
  module.
- Nothing in `functions/`, `database.rules.json`, `firebase.json` or the
  workflows changed. No new dependency.
- Checks: `npm run test:mp` 753 pass; `npm run build` passes; no undefined
  name in `src/` or `packages/core/src/` (ESLint `no-undef` on a copy). In
  `apps/mobile`: `tsc --noEmit` clean; `npm test` 74 pass; ESLint with
  `eslint-config-expo` clean, run from a scratch copy because `npx expo
  lint` could not reach Expo's servers to set itself up here; `expo export`
  for web and Android; both screens driven in a headless browser on sample
  data — the list with its filters and archive, eight states of a game's
  page, follow and unfollow, the flights opening and folding, the way in
  from the home screen and back. Still not tried on a phone.

## 2026-12-07 (V2: no handicap of its own; the sign-in screen after review)

The owner decided that V2 drops the app's own handicap number: a member
with no GHIN® number gets an «HCP» that an admin enters. The review of the
V2 pull request found the SMS countdown reading the server's date as a
number.

- **No calculation in V2** (`docs/handicap-terms.md`, «The app's own
  handicap number»): `apps/mobile` imports none of V1's `handicapIndex`,
  `scoreDifferential`, `roundFromGame`, `roundFromTournament` and never
  touches `users/{id}/hcpIndex`; `apps/mobile/test/no-own-handicap.test.ts`
  fails if it does. The admin's «HCP» field and its database rule come with
  the admin console — nothing is stored yet. V1 still works out and shows
  its «HCP индекс».
- **Sign-in by SMS** (`apps/mobile/src/app/sign-in.tsx`,
  `src/sign-in/model.ts`): `expiresAt` is the ISO date the server writes —
  read with `Date.parse` for the countdown and for «run out», and sent back
  untouched, because the ticket signs that text. The rest now follows V1's
  `showSmsSend`: the server's own `smsUri`; a check at once when the app
  comes back to the front; the SMS button and the text go the moment the
  server has the SMS, and when the code runs out (one last check first, so
  an SMS sent in its final seconds is still collected); a verified number
  with no token ends the wait with its own message (`svErrNoIdentity`)
  instead of asking until the code runs out.
- **The session** (`src/data/use-session.tsx`): a member's record that
  cannot be read just now is read again every 5 seconds with the identity
  kept; an identity whose member is gone or on hold is signed out.
- **GHIN®'s trial switch is one for both apps**: `GHIN_STAGE` moved from
  `src/app.js` to `packages/core/src/ghin.js` (still `'admin'`; V1 imports
  it). The V2 home shows the Handicap Index® block to whoever V1 shows GHIN®
  to, and marks data from GHIN®'s staging copy «Туршилтын өгөгдөл» — before
  this it showed the block to every member with a GHIN® number.
- **Trademark notice** in the guide's words: «owned or licensed by the
  USGA® and/or The R&A; all rights reserved», with Low Handicap Index™
  among the marks named.
- Design canvas and both prototypes: the create-game hint, the scorecard's
  «counted for handicap» line, the members list and the settings hint were
  brought in line with the decision (the table is in the doc).
- Checks: `npm run test:mp` 744 pass; `npm run build` passes; V1 opened in
  a headless browser in local mode on this branch and on `main` — ten
  routes, the same text on each, no errors. In `apps/mobile`: `tsc
  --noEmit` clean; `npm test` 18 pass, one of them against the real
  `functions/phone-verify.js`; `expo export` for web and Android; the
  sign-in screen driven in a headless browser with the two functions
  answered locally (countdown, run out, new code, arrived, no token, bad
  ticket, back to the app) — 23 checks pass. Still not tried on a phone.

## 2026-12-07 (V2 step 1: monorepo, shared core, the Expo app's first screens)

The owner said to start V2 on Expo, and shared the USGA's terminology and
marks guide to be followed from the start.

- **`packages/core`** (`@ubgolf/core`): 21 modules with no DOM and no
  Firebase moved out of `src/` — handicap, game formats, match play, stroke
  play, stableford, GHIN, courses, coaching, sign-in helpers, the member
  record, config. `src/<name>.js` is now a one-line re-export, so no V1 view
  or test import changed. New `game-time.js` holds the game-time rules that
  were inside `src/app.js` (start, live, past, whose game), with
  `scripts/test-game-time.mjs`.
- **`apps/mobile`**: Expo SDK 58, React Native 0.88, TypeScript, Expo Router.
  Not an npm workspace — it has its own `package.json` and lockfile, links
  the core as a `file:` dependency, and the root `npm ci` / `npm run build`
  (and both deploy workflows) do not touch it.
  - Sign-in the V1 way: `phoneVerifyStart` / `phoneVerifyCheck` (SMS to
    144773) and `passwordLogin`; the custom token's `memberId` claim is the
    session, kept in AsyncStorage.
  - 01 · Нүүр from the agreed design (B · Tour): next game, invitations,
    upcoming, Handicap Index® with the last 20 scores. The other four tabs
    open the V1 page.
  - Data only through `src/data/*`; tokens in `src/theme/tokens.ts`.
- **Handicap terms**: `docs/handicap-terms.md` and
  `apps/mobile/src/i18n/marks.ts` — the marks with their symbols, never
  translated or suffixed; a Handicap Index® to one decimal with «+»; the
  trademark notice on Account. The design canvas and both prototypes were
  brought in line (the table is in the doc).
- Nothing in `functions/`, `database.rules.json`, `firebase.json` or the
  workflows changed. V1's own wording is unchanged.
- Checks: `npm run test:mp` 744 pass; `npm run build` passes; in
  `apps/mobile` `tsc --noEmit` clean, `npm test` 9 pass, `expo export` for
  web and Android bundles; the sign-in screen and the home (with sample
  data) seen in a headless browser at 390 px.

## 2026-12-04 (Course map: the green slope is a switch too)

The owner asked for the «Green» slope view to be switched from the admin
panel as well.

- Admin → «Газрын зураг»: a fourth row, **Green-ий налуу (Green товч)** —
  `greenSlope`, on as shipped. Off: the map offers no Green button and
  shows no slope arrows on greens. Its state reads «Дүрэмд нийцнэ» when it
  is off, or on with the zoom lock on (a slope picture may not be larger
  than 1:480); the hint says to switch it off when the Committee forbids
  green-reading materials.
- `src/course-map.js`: `COURSE_MAP_DEFAULTS.greenSlope`; each row's state is
  now worked out from all the switches (`ok(s)`), not from its own alone.
- `database.rules.json`: `greenSlope` is a boolean, optional — a node saved
  before the switch existed (three keys) is still valid, and the map reads a
  missing key as «on».
- The map's half is map v30 in the map's repository; until it is published
  the row is saved but changes nothing.
- i18n: `cmSwGreen`, `cmSwGreenHint`; `cmSwIntro` no longer says «three»
  (mn, en, ko). `docs/course-map.md` updated.
- Tests: `scripts/test-course-map.mjs` (15), `scripts/test-rules.mjs` (63 on
  the emulator). `npm run test:mp`: 739 pass. The tab opened in a headless
  browser in local mode: four rows, the slope's state with and without the
  lock.

## 2026-12-04 (Course map: an admin switches what the Rules do not allow in a round)

The owner asked for the map's features that the Rules of Golf forbid during
a round (Rule 4.3) to be switched from the admin panel, the ball view among
them.

- **Admin → «Газрын зураг»** (new tab): three switches, saved at once —
  the ball view on a green, the elevation-adjusted «plays» distances with
  the shot's elevation profile, and a zoom lock at 1:550. Each row says
  whether its state is allowed in a round. As shipped everything is as it
  was (both features on, the lock off).
- `settings/courseMap` (new database node): read by anyone — the map is a
  separate site and reads it itself, without sign-in — written by an admin
  only, three booleans plus `updatedAt` / `updatedBy` and nothing else.
  **`database.rules.json` changed** for it, with the owner's go-ahead; the
  production deploy publishes the rules.
- `src/course-map.js`: `COURSE_MAP_DEFAULTS`, `courseMapSettings()`,
  `courseMapSwitchRecord()`, `courseMapAdminHTML()`. `src/store.js`:
  `loadCourseMapSettings()`, `updateCourseMapSettings()`. `src/app.js`: the
  tab and `renderAdminCourseMapTab()`. i18n: `cmAdminTab`, `cmSw*` (mn, en,
  ko).
- The map's half (it reads the node and applies it; the «Стиль» button is
  gone from the player's map) is map v29 in the map's own repository. Until
  that is published the switches are saved but change nothing on the map;
  until this is deployed the map finds no node and keeps its defaults.
- `docs/course-map.md`: «The admin's switches»; the imagery-licence item is
  marked settled (the map has used the club's own Esri key since v27).
- Tests: `scripts/test-course-map.mjs` (14, 5 new), `scripts/test-rules.mjs`
  (61, 3 new — run on the emulator). `npm run test:mp`: 738 pass. The tab
  was opened in a headless browser in local mode (mn, en): flips, toast,
  state labels; a member is not let into the admin panel.
- If the saved switches cannot be read the tab shows them locked with
  «Дахин унших»: a flip writes all three, and from an unread state that
  would have put the defaults over the two it did not see (review finding).
- A flip changes one switch inside a transaction, merged with what the
  server holds — not written whole from the tab's copy, which may be older
  than another admin's flip (review finding).

## 2026-11-30 (Course map: 2D / 3D for every member who is scoring)

The owner asked for the map to be shown to everyone, not the admins alone.

- `src/course-map.js`: `COURSE_MAP_STAGE` `'admin'` → `'all'`. The «Нүхний
  зураг» 2D / 3D buttons under the hole title of the casual game scorer are
  now shown to any signed-in member scoring a game at a course that has a
  map (Sky Resort / Mt. Bogd today). Nothing else changes; `'admin'` or
  `'off'` takes it back.
- Opened with three things known and not done — none of them in this
  repository (`docs/course-map.md`, «Open to everyone — what is still
  open»): the map's surrounding imagery is Esri's keyless World Imagery,
  which is not licensed for a commercial product (checked on the published
  page today: still so); the player's own position inside the frame has
  not been seen working on an iPhone; the first open is some 15 MB of
  mobile data.
- Tests: `scripts/test-course-map.mjs` (9) — what ships is pinned: a
  member is shown the buttons.

## 2026-11-27 (Course map: the hole on the scorer, in 2D and 3D)

The club's map of Mt. Bogd — the drone photograph with the distances to the
green, the bunkers and the water — can now be opened from the scorecard, at
the hole being played. The map stays what it was, a site of its own; the app
only opens it.

- `src/course-map.js` (new): `COURSE_MAP_STAGE` (`'admin'` — a trial, the
  way GHIN was), `COURSE_MAPS` (course key → the map's address; only `sky`
  today), `courseMapUrl(game, hole, view)`, `courseMapButtonsHTML(game,
  user)` and `openCourseMap(url, title)`.
- `src/game-score.js`: «Нүхний зураг» **2D / 3D** under the hole title, and
  `data-gs="map"` in `wire()`. The hole is read at click time and sent as
  the hole on the ground — a back nine's first hole opens the 10th.
- The map opens over the whole screen in a frame
  (`https://course.ubgolf.club/?hole=N&view=2d|3d`) with a bar to close it.
  It is its own history entry, so the phone's Back closes the map and the
  scorecard is where it was; `#app` is inert under it; focus returns to the
  button. It is a `.modal-overlay`, so pull-to-refresh stands down.
- `src/i18n.js`: `cmTitle` in Mongolian, English and Korean.
  `src/style.css`: `.gs-map`, `.cm-overlay`, `.cm-bar`, `.cm-frame`.
- No change to Firebase config, rules, functions or deployment. The map is
  a second Hosting site of the same project, published from the PC that
  holds the survey data, never from this repository — **until that site
  and the `course.ubgolf.club` domain exist, the buttons open an empty
  frame**, which only admins can meet.
- On `localhost` only, `localStorage.courseMapUrl` points the app at a map
  served beside it, so both can be tried before either is published.
- Not opened to members yet: the map's surrounding imagery needs a licence
  and GPS inside the frame has to be seen on an iPhone first
  (`docs/course-map.md`). Verified in a headless browser only — the scorer
  in local mode against a local copy of the map.
- Tests: `scripts/test-course-map.mjs` (8), added to `npm run test:mp`.

## 2026-11-20 (GHIN: every member's scoring record is read each night)

So far a scoring record was read when its member — or an admin — opened
it. The night's round now reads them all, which is what opening the GHIN
parts to every member needs: the home screen and the profile show last
night's record without asking GHIN.

- `functions/ghin.js` `nightly`, a third step (`scoresAllNow`): after the
  ties and the indexes, the scoring record — scores, the ones posted since,
  the index over the last year — of every member with a number GHIN has a
  golfer under. Stored by the rule `ghinScores` stores by (`storeScores`,
  now shared): whole where GHIN shows the record to everyone or the server
  tied the member to that golfer, without its scores otherwise.
- Gentle on GHIN and on the function's nine minutes: two requests a golfer,
  three golfers at a time, the first alone; the longest unread first; no one
  more is taken after seven and a half minutes (`GHIN_NIGHT_MS`), and who is
  left is first the next night. A golfer GHIN refuses is passed over and
  what was stored stays; five refusals in a row, a refused login, GHIN out
  of reach, or no one read at all ends the step and is named in the log.
- `functions/index.js` `ghinNightly`: the reads and writes the step needs
  (`ghin`, `ghinScores`, `ghinLink`), and `scores: { members, read,
  withheld, noHistory, failed, left }` in its log line — counts only.
- Same schedule, same timeout, same secrets, same rules; no new function.
  **`ghinNightly` is to be deployed again** for it to take effect.
- Nothing in the app changes, and the GHIN parts are still the admins'
  (`GHIN_STAGE`).
- Tests: `scripts/test-ghin.mjs` (94).
## 2026-11-20 (Profile: the index chart no longer waits a day for its history)

The chart shipped, the function was deployed — and the chart still did not
show: the member's record had been read within the day, so the app did not
ask GHIN again, and the record it held was stored before the server read a
history.

- `src/ghin.js` `ghinHistoryDue`: a stored scoring record with scores and no
  index history is due a fresh read however young it is — not one whose
  scores were kept back, and not one asked for in the last ten minutes (the
  server would answer with the same record).
- `src/app.js` `mountGhinScores` asks on that account too, and remembers
  when (per member, for the visit to the app).
- App only: no function, rule or config changed. The chart still needs
  `ghinScores` deployed with the history reading (the entry below).
- Tests: `scripts/test-ghin-app.mjs` (28).

## 2026-11-20 (Profile: the Handicap Index over the last year, as a chart)

The second half: what the server already reads is now drawn.

- **«Индексийн өөрчлөлт»** on the profile, under the GHIN tile and above
  Course Handicap (`src/ghin-history.js`, `mountGhinHistory`): the whole
  year at once, no period to choose. The line is a step — the index holds
  from one revision to the next, so it is flat until the day it was revised
  (the winter is one long flat) and runs on to the day the record was read.
  Marked: the index now at the end of the line, the lowest («Доод») and the
  highest («Дээд»). Touching, pointing or the arrow keys show the nearest
  revision's index and day; «Жагсаалтаар харах» under the chart lists every
  change, the latest first.
- A time with no index («NH») is a break in the line, not passed over: the
  line stops at its day and starts again at the next index, and a history
  that ends with one marks nothing as the index now (review of PR #169).
- Plain SVG built in the app — no new dependency. One line colour in both
  themes (`#C5780C`, checked against the light and the dark card); drawn at
  the width it finds, and again when that changes.
- Shown to whoever sees the GHIN parts (`GHIN_STAGE`: the admins, for now),
  for their own record; nothing with fewer than two changes or when the
  scores were kept back.
- `renderProfile` reads the stored scoring record with the page (one read
  more, alongside the index's), so the chart is there from the first paint
  and pushes nothing down; `mountGhinScores` takes that record
  (`opts.stored`) and tells of each record it draws (`opts.onRecord`).
- i18n: `ghinHist*` in mn / en / kr.
- No change to the rules, the function's code or any config since the entry
  below — but **`ghinScores` must be deployed again** for `history` to be
  read: until then the chart simply does not appear.
- Tests: `scripts/test-ghin-history.mjs` (22), in `npm run test:mp`.

## 2026-11-20 (GHIN: the Handicap Index over the last year — read, not shown yet)

The first half of a chart of how a member's index moved.

- `functions/ghin.js`: the scoring record now carries `history` — the index
  over the last year, oldest first, one entry each time it changed
  (`trimRevision`, `historyList`, `historyByNumber`;
  `golfers/{n}/handicap_history_last_year`). One more request when the
  record is read, optional (the scores stand without it where GHIN refuses
  it), and kept back with the scores when they are. Same function
  (`ghinScores`), same node, same rules — **the function is to be deployed
  again** before the app can show it.
- `scripts/ghin-smoke.mjs` reads it and says whether GHIN answered. Written
  from GHIN's spec; untried with the association's login.
- Nothing in the app shows it yet: where and how is to be agreed first.
- Tests: `scripts/test-ghin.mjs` (82).

## 2026-11-20 (Profile: Course Handicap from each tee; the average, best and worst score)

Two of the things GHIN's own app does that needed nothing new from GHIN.

- **Course Handicap** (`src/course-handicaps.js`): under the profile's
  tiles, the strokes the member's GHIN index is worth from each tee of the
  app's courses — the tees rated for their gender, every tee when it is not
  known. Worked out in the app from the index and the course list's rating
  and slope, which agree with GHIN's. A plus handicap reads «+2».
- **Statistics**: over the list of scores, the average, the best and the
  worst — GHIN's own figures where it sent them, else from the revision's
  eighteen-hole scores (`ghinScoreStats`). Also in a player's «GHIN оноо».
- For whoever sees the GHIN parts (admins today). No function, no rules
  change.
- Note: the Course Handicap is off the GHIN index; games still play off the
  app's own index until production (see the decision below), so the two can
  differ for a member today.
- Tests: `scripts/test-course-handicaps.mjs` (7), `scripts/test-ghin-app.mjs` (27).

## 2026-11-20 (GHIN: which index is played off — a decision, recorded)

The profile shows two indexes — the app's own «HCP индекс» and «GHIN HI» —
and they differ. The owner's decision: leave both as they are until the app
reads GHIN's production; then games and tournaments play off the GHIN
index, and the app's own stays only for members with no GHIN number. No
code changes now. `docs/ghin.md` («Not done yet»), `TASKS.md`.

## 2026-11-20 (Home: the Handicap Index as one line, the board above «Eagle · Birdie»)

The whole «Handicap Index» block stood first on the home screen and pushed
the day's play down; the owner wanted it beside «Eagle · Birdie», with the
index still seen at a glance.

- Under the greeting, one line: the index, the low index, the latest score
  (`ghinHomeStripHTML`). Tapping it scrolls down to the board.
- Above «Eagle · Birdie», «Сүүлийн 20 оноо»: the board as before, headed by
  the index it is the making of and by how many scores count
  (`ghinHomeBoardHTML`). The three tiles are gone.
- `ghinHomeHTML` is replaced by the two; `renderHomeGhin` draws both.
- Tests: `scripts/test-ghin-app.mjs` (25).

## 2026-11-20 (Courses: Mt. Bogd's ratings are GHIN's; GHIN's ids on the course list)

The owner ran `scripts/ghin-courses.mjs` against GHIN (staging). Chinggis
Khaan agreed. Three of Mt. Bogd's tees did not.

- `src/courses.js`: Mt. Bogd Blue 71.5 / 130 → 71.4 / 131, White 69.4 / 128
  → 69.4 / 127, Gold 67.1 / 121 → 67 / 121. Each course has `ghinCourseId`,
  each tee `ghinTeeSetId` — what a posted score names. `courseTees()` still
  gives a tee as key, label, rating, slope.
- **Nothing already made moves**: games and tournaments store their own
  rating and slope. The admin's tournament form re-read a tee's numbers
  from the list on every save — a tournament that has begun now keeps the
  ones it is played off unless another course or tee is chosen
  (`keepTnTees`, `src/strokeplay.js`), and its information rows show its
  own numbers rather than the list's.
- What it moves, for games and tournaments made from now on: a course
  handicap by one stroke for some indexes, a differential by a tenth or two.
- `scripts/test-ghin-course.mjs` holds what GHIN had and fails when the
  list parts from it; the script reads a course by the id on the list.
- **Five tee sets GHIN rates were not offered and are now**: Mt. Bogd Red
  for men 64.3 / 111, Blue for women 78.6 / 143, White for women 75.8 / 138;
  Chinggis Khaan White for women 75.2 / 133, Red for men 66.1 / 108 (keys
  `redMen`, `blueLadies`, `whiteLadies`). A colour rated for both stands
  twice: the plain name is the men's, «(L)» the women's — so the key `red`,
  always the women's Red, now reads «Red (L)» and «Red» is the men's.

## 2026-11-20 (GHIN: the Handicap Index and the last twenty scores on the home screen)

The index and its scores were two taps away, on the profile. GHIN's own app
opens on them.

- Home, first thing under the greeting, for whoever sees the GHIN parts and
  has a GHIN number: «Handicap Index» — tiles for the index, the low index
  and the latest score, then the revision's scores as a board of cells (day,
  score, differential), two rows of ten, the counted ones filled in — in
  the manner of the «Eagle · Birdie» block (`ghinHomeHTML` in
  `src/ghin-scores.js`, `renderHomeGhin` in `src/app.js`).
- A score posted since the last revision is the latest-score tile and is
  counted in the board's heading; it is not on the board.
- «Бүгд» and the board lead to the full list on the profile, which is
  brought into view.
- What the server stored is shown at once and read again in the background
  when a day old, as on the profile. No new function, no rules change.
- Tests: `scripts/test-ghin-app.mjs` (24).

## 2026-11-20 (GHIN: the app's courses against GHIN's — a comparison to run)

A differential agrees with GHIN's only when it is worked out from GHIN's
rating and slope, and a score is posted under GHIN's course and tee-set
ids. The app's course list is typed from the clubs' scorecards and differs
from GHIN's in places (Mt. Bogd Blue and White, by screens of GHIN's app).

- `functions/ghin.js`: `findCourses`, `courseById`, `trimCourse`,
  `trimTeeSet` — a course as GHIN keeps it: tee sets with their ids, gender,
  ratings (eighteen and each nine), par and stroke allocation by hole. No
  new function is deployed.
- `src/ghin-course.js` (pure): `courseDiff` — each app tee against the GHIN
  tee set of its colour and gender, tees GHIN lacks, holes whose par or
  stroke index differ.
- `scripts/ghin-courses.mjs`: run from the owner's terminal, prints the
  comparison and GHIN's ids. `scripts/ghin-login.mjs` is the login prompt it
  shares with `scripts/ghin-smoke.mjs`.
- Nothing in the app changes yet: `src/courses.js` is untouched until the
  comparison has been read. Written from GHIN's spec — the course requests
  are untried with the association's login.
- Tests: `scripts/test-ghin.mjs` (77), `scripts/test-ghin-course.mjs` (6).

## 2026-11-20 (GHIN: a member's last twenty scores)

The profile showed a Handicap Index from GHIN and nothing of what it is made
of. Now it shows the scoring record GHIN keeps: the scores of the current
revision (usually twenty), the ones the index counts marked, and the scores
posted since.

- **Server**: `ghinScores` (`functions/ghin.js` `scores`, `scoresByNumber`,
  `trimScore`; exported in `functions/index.js`) — a member for themselves,
  an admin for anyone; `GET golfers/{n}/scores`, falling back to
  `revision_scores` + `recent_scores`; stored under `ghinScores/{memberId}`;
  an answer under ten minutes old is not asked for again. Nothing personal
  and no hole-by-hole is kept. `sync` and `scores` share `memberAsked`.
  **A new function — deploy it by hand.** `scripts/ghin-smoke.mjs` now reads
  a scoring record too and says which request answered; run by the owner
  against staging (2026-11-20), the one request answers. A nine-hole score
  shows the eighteen-hole differential GHIN makes of it, where it sends one.
- **Database rules**: `ghinScores/{memberId}` — read by the member, by an
  admin, and by another member only when GHIN shows the record to everyone;
  no client writes; not readable as a whole.
- **Whose record** (found in review): the GHIN number on a member's record
  is theirs to type, so a member could have typed another golfer's and read
  a scoring record GHIN keeps to that golfer's club. Such a record is now
  stored and given to the member only where the server tied them to that
  golfer (`ghinLink`); otherwise it is kept back (`withheld`, no scores, no
  stats). An admin is still answered in full, with nothing of it stored.
- **App**: «Сүүлийн 20 оноо» on the profile and «GHIN оноо» in a player's
  details (`src/ghin-scores.js`, `mountGhinScores` in `src/app.js`,
  `loadGhinScores` / `ghinScoresSync` in `src/store.js`), for whoever sees
  the GHIN parts — admins only while `GHIN_STAGE = 'admin'`.
- The list marks what GHIN's own app marks (checked against screens of the
  GHIN app): a bar and a star on the scores the index counts, «E» on an
  exceptional score, «P» on a penalty score, and under a differential GHIN
  adjusted, by how much («−1.0» — `rawDiff`, `ghinAdjustText`).
- `docs/ghin.md`: the scoring record, and why a number in the app is not the
  number in the GHIN app (the app's own index; GHIN's staging copy).
- Tests: `scripts/test-ghin.mjs` (73), `scripts/test-ghin-app.mjs` (19),
  `scripts/test-rules.mjs` (58).

## 2026-11-18 (Coaching: a granted change of time cannot put a coach in two places)

Found in review of the pull request. Granting a request made a slot for the
lesson and left the open slots it ran into as they were; another member
could book one, or the coach could grant a second request onto one, and two
lessons overlapped.

- `changeTarget` (`src/coaching.js`): an open slot at the time asked for is
  taken only when no other lesson runs across it, by that slot's own length.
- `approveChangeWrites`: given the coach's slots, it withdraws the open ones
  the moved lesson runs into, in the same write; the old slot is removed
  instead of opened when the lesson moves onto part of it.
- `openSlots`: an open slot across a booked lesson is not offered — the
  coach's page shows it as taken; «Цаг солих» and the weekly series
  (`weeklySeries`) leave it out. A member moving their own lesson is not
  blocked by that lesson.
- Tests: `scripts/test-coaching.mjs` (37), `scripts/test-rules.mjs` (57 —
  the rules already let the wider write through; no rules change).

## 2026-11-18 (Coaching: weeks at a time, and another time for a lesson)

A coach opened one day at a time, a player booked one lesson at a time, and
a time could only be changed by cancelling and booking again.

- **The coach opens weeks at once**: «Давтах» on the desk — the weekdays
  and 1–12 weeks («4 долоо хоног (1 сар)»). `newSlotsRepeat` in
  `src/coaching.js`; up to 400 slots in one go.
- **A rest between lessons, and lunch**: when opening times the coach
  picks the rest after each lesson (10 minutes to begin with) and may enter
  lunch; no lesson is opened across lunch and the day goes on from its end.
  The day's shape is remembered on the coach's device.
- **A player books a weekly series**: «Давтах» in the booking dialog lists
  the same weekday and hour for the weeks that follow, open or not, and
  books the open ones — each its own write, so one taken meanwhile does not
  undo the rest. `weeklySeries`, `store.bookCoachSlots`.
- **«Цаг солих»** on each of a player's lessons: an open time of the
  coach's is taken at once (while the lesson may still be cancelled); any
  other time is a request with a note. The coach sees it on the lesson's
  row and grants it — the lesson moves onto the open slot there or one made
  for it, the old time opens again — or turns it down. Not granted into
  another lesson. Both sides are told.
- **`database.rules.json`**: a new node `coachChanges` (only the player of
  a booked lesson asks; the coach and they read it), and two changes to the
  coaching rules of yesterday: a booking is not removed while a request to
  move it stands (the cancelling write takes both — `cancelWrites` now
  does), and the coach may place a booking for a player in one case only —
  granting that player's request, for exactly the time asked, with the old
  booking gone in the same write.
- Tests: 13 more in `scripts/test-coaching.mjs` (33), 6 more rules tests
  (56 in `npm run test:rules`); the new rules and logic broken on purpose
  to see the tests fail.
- `docs/coaching.md` («Weeks at a time», «Another time for a lesson»),
  `AGENTS.md`, `PROJECT_NOTES.md`, `TASKS.md`, mn / en / kr strings.

No functions change: reminders follow the lesson to its new time by
themselves. Not in this version: several players in one slot, a coach
moving a lesson without a request.

## 2026-11-18 (Coaching: programs — a coach posts a course with a poster, members ask to join)

Coaches had times to book but no way to say what they offer. A coach can
now post a program — «Анхан шатны сургалт», «1 сарын хичээл» — with its
poster and prices, and members ask to join it.

- **The coach**, on «Миний хуваарь» → «+ Сургалт нэмэх», in four steps:
  the poster → name, level, description → prices, one row per package
  («10 хичээл», «1 сар», «Туршилтын хичээл»; up to six) and for how many
  people one fee is → a review, then «Нийтлэх» or «Нууцалж хадгалах».
  Typing survives going back and forth; nothing is written until the end.
  The same steps edit a program. Under each program on the desk: who asked
  to join (name, phone, which price, note), hide/show, delete.
- **Members**: «Сургалтууд» on `#/coaching` and on a coach's page; a
  program's own page (`#/coaching/p/{coachId}/{id}`) with the poster (tap
  for full size), the prices and «Бүртгүүлэх» — a request, not a booking
  or a payment. «Миний бүртгүүлсэн сургалт» lists theirs; it can be taken
  back. Each side is told of the other's move.
- **The poster** is shrunk in the browser (WebP, then JPEG, until under
  600,000 characters) and stored as a data URI in its own node, read one
  program at a time; the program carries a small thumbnail. No storage
  bucket, as with the tournament pictures.
- `src/coaching-programs.js` (new, pure), `src/coaching-program-page.js`
  (new), `src/coaching-page.js`, `src/store.js`, `src/i18n.js` (mn / en /
  kr), `src/app.js` (a notice can name which page it opens).
- **`database.rules.json` — new rules** for four new nodes:
  `coachPrograms`, `coachPosters`, `coachEnrollments`, `playerPrograms`.
  Only an active coach (or an admin) writes programs; a program and its
  poster are written and removed together; a member asks only for
  themselves, only for a published program, and only at one of the
  program's own prices; a request and the member's list entry stand and
  fall together, whoever removes them; posters cannot be read in bulk.
  Nothing existing is changed.
- Tests: `scripts/test-coaching-programs.mjs` (14, in `npm run test:mp`),
  10 program tests in `scripts/test-rules.mjs`; each rule and each piece of
  the logic broken on purpose to see a test fail.
- `docs/coaching.md` («Programs»), `AGENTS.md`, `PROJECT_NOTES.md`,
  `TASKS.md`.

No functions change. Not in this version: payment, counting lessons used
against a package, a class with a fixed timetable.

## 2026-11-17 (Coaching: coaches open their times, members book a lesson)

The «Дасгалжуулагч» tile on Services said «Тун удахгүй». It now opens the
first version of coaching: the booking, not the money — coaches are
independent and are paid directly for now.

- **Coaches**: an admin ticks «Дасгалжуулагч» on a member (Users → «Засах»).
  The coach's desk, `#/coaching/me`: about, where they teach, a price for
  30 and for 60 minutes; opening a range of times as slots (ones already
  begun or overlapping are left out and counted); who booked — name, phone,
  note — with cancel.
- **Members**: `#/coaching` lists «Миний хичээлүүд» and the coaches with
  their next open time (by username, as every member list; the full name
  is on the coach's own page); `#/coaching/c/{id}` shows a coach's times by
  day — taken ones without the name of who took them. Tap, optional note,
  «Захиалах»: booked at once. Cancel until 12 hours before; after that the
  coach's phone is shown instead.
- **Notices**: the coach is told of a booking and of a cancellation, the
  player of a coach's cancellation — in the bell, which now opens a
  notice's own page (`link`), and as a push. A day before and two hours
  before, both are reminded by a new scheduled function.
- `src/coaching.js` (new, pure): slot arithmetic, the booking and
  cancelling writes. `src/coaching-page.js` (new): the three pages.
  `src/store.js`: the «Coaching» section. `src/app.js`: routes, the tile,
  the bell's link, the admin's box. `src/i18n.js`: mn / en / kr.
- **`database.rules.json` — new rules** for four new nodes: `coaches`,
  `coachSlots`, `coachBookings`, `playerLessons`. A booking is one write to
  three places and is refused unless whole and from the right person: only
  an open slot still to come, only for oneself, never the coach's own; of
  two people after one slot the first wins; only the player (12 hours
  before), the coach or an admin undoes it — and the undoing is whole too,
  whoever does it: a slot is `booked` exactly when it has a booking, and a
  booking stands exactly when the lesson is on that player's list. Nobody
  makes themselves a coach. Nothing existing is changed.
- **`functions/` — needs a manual deploy**: `functions/coaching.js` (new)
  and `coachReminders` in `functions/index.js`, every 30 minutes; and a
  push now opens the page a notice names. Until deployed, only the
  reminders are missing. No runtime or dependency change.
  `firebase deploy --only functions:coachReminders,functions:sendPushOnNotification`
- Tests: `scripts/test-coaching.mjs` (20), `scripts/test-coach-reminders.mjs`
  (12), both in `npm run test:mp`; 16 coaching tests in
  `scripts/test-rules.mjs` (`npm run test:rules`).
- `docs/coaching.md` (new), `AGENTS.md`, `PROJECT_NOTES.md`, `TASKS.md`.

Not in this version: payment through the app (next: the club's QPay, the
club pays the coaches), group lessons, packages, lesson notes.

## 2026-11-17 (GHIN: the night's round — new members tied by phone on their own, every index read daily)

A new member was tied to their GHIN golfer only when an admin opened the
phone list and pressed the button; a Handicap Index was read when the
member opened their profile or an admin read all. Both now happen by
themselves, every night.

- `functions/ghin.js`: `nightly(deps)` — (1) members with no GHIN number
  are looked for by the phone they sign in with, as the admin's report
  does, and tied when one golfer holds the phone, the golfer is not another
  member's, and GHIN's name for the golfer agrees with the member's
  (`nameAgrees`: one shared word, Cyrillic or Latin, loosely spelled); the
  phone is read again before each tie, which is marked `auto: true` under
  `ghinLink/{id}`; (2) every member's Handicap Index is read afresh. What
  GHIN refuses is named and the rest is done. The admin checks of
  `syncAll`, `phoneReport` and `linkByPhone` are unchanged; their work is
  now shared with the night's round (`syncAllNow`, `phoneReportNow`,
  `linkNow`).
- `functions/index.js`: `ghinNightly`, a scheduled function — 02:30
  Asia/Ulaanbaatar, an hour before the members hub rebuilds its list. Counts
  only go to the log.
- Left for an admin, on the Users tab as before: a golfer whose name has
  nothing in common with the member's (a placeholder golfer can hold a real
  phone), a golfer who is another member's, a phone two golfers share.
- `docs/ghin.md` («The night's round», deploy command), `docs/members-hub.md`
  (the order of a night), `PROJECT_NOTES.md`.

Still GHIN's staging environment. No app change, no rules change.

**To take effect the functions must be deployed** (they are not deployed by
CI):

```bash
git checkout main && git pull origin main
firebase deploy --only functions:ghinNightly,functions:ghinSyncAll,functions:ghinPhoneReport,functions:ghinLinkByPhone --project golfup-app
```

Tests: `scripts/test-ghin.mjs` 60 (12 more): the name check, the tie and
its mark, what is left for an admin, the reading that follows, nothing
personal in the answer, a second night, GHIN down, the login refused, the
rosters unlisted, no one to tie. `functions/index.js` loaded with
firebase-functions 7.2.5: `ghinNightly` is a 1st-gen schedule with the GHIN
secrets.

## 2026-11-17 (GHIN stays in UB Golf; the members hub reads it from here)

UB Golf showed «All three 112» and the hub «Гурвуулаа 106»: the two counted
"has GHIN" from different sources — UB Golf from the number on the member
record, the hub from a pasted GHIN list matched by name; the hub never read
UB Golf's numbers. The question was where GHIN should live now that one
person develops all three systems (UB Golf, the hub, MT Bogd's Sky ONE).

Decided: GHIN is spoken to in one place, this app's server, as now. The
hub gets no GHIN login; at Rebuild it reads `users/{id}/ghinNumber`,
`ghin/{id}` and `ghinLink/{id}` from this database and uses a number as
evidence of identity (hub repository, branch `ai/claude-hub-ubgolf-ghin`):
the same number on both sides ties a UB Golf account to an MT Bogd member;
a proven different number keeps two same-named people apart; a member the
hub had no GHIN for takes the proven number from here and the hub's
duplicate «GHIN only» row is merged away.

In this repository, documentation only: `docs/members-hub.md` — what the
hub now reads here, the rules, why GHIN was not moved, and that an
unchecked typed number does nothing in the hub. No app, function or rules
change.

## 2026-11-17 (MT Bogd membership: through the members hub — the hub side, and what it may write here)

A member who is in UB Golf and at MT Bogd showed as «GHIN» only: UB Golf
knows MT Bogd membership by the club code a member typed on their profile,
and theirs was empty. The question was where that should come from — the
members hub, or a new API from MT Bogd. The hub: it already holds both
member lists and ties them by phone with a person deciding the doubtful
ones; an API would wait on someone else and repeat the matching.

The work is in the hub's repository (`shadyamaraa/golf-members-hub`, branch
`ai/claude-ubgolf-two-halves`), which was still written for the member
record as it was before phones moved to the private half: its Rebuild read
`users` only (every UB Golf member looked phoneless, so none was tied by
phone), and its writer would have put phones, bank details and club codes
back onto the public record. There: both halves are read; each field is
written to its own half; a phone already here is never replaced; the club
code goes only to members tied by phone or by a person's decision; a new
setting writes the club code and nothing else.

In this repository — no app change, no rules change:

- `scripts/test-rules.mjs` (24, was 23): `hubSync/{id}`, the hub's mark, is
  closed to every browser — visitor, member, admin. The mark holds a hash
  made from the member's phone; no rule names the path, and the test pins
  that it stays shut.
- `docs/members-hub.md`: what the hub reads here, what it writes under each
  of its settings, the rules it keeps, why the mark is not on the public
  record. `PROJECT_NOTES.md` points to it.

Nothing is written to UB Golf until the hub's admin turns the push on.

## 2026-11-17 (Admin's member list: by system — GHIN, MT Bogd, all three, UB Golf only)

After tying the members found by phone, 130 of 150 members have a GHIN
number. The admin asked to see the members by which systems they are in.

- **Admin → Тоглогчид**: filter buttons over the list, each with its count —
  «Бүгд», «GHIN» (has a GHIN number), «MT Bogd» (has a club code),
  «Гурвуулаа» (both, so all three systems) and «Зөвхөн UB Golf» (neither);
  an order — newest first (as before), by name, by GHIN Handicap Index
  (lowest first, members without one last). Each row shows small «GHIN
  12.3» and «MT Bogd» marks. The filter works together with the search, the
  heading counts what is shown (`36 / 150`), and both the filter and the
  order are kept while the panel is drawn again.
- `src/member-systems.js` (pure): which systems a member is in by their own
  record, the filters, their counts, the orders.

This is a view of UB Golf's own members by what is on their records — no
new data, nothing stored. Who is on GHIN or at MT Bogd and **not** in UB
Golf is not something this app knows; that stays the members' hub's
question (`golf-members-hub`).

The MT Bogd mark comes from the private half of the record, so an admin
signed in without a member identity sees it for no one.

Tests: `scripts/test-member-systems.mjs` (7). Browser, local mode: each
filter with its count, the three orders, filter with search, the marks,
the filter kept over a redraw.

## 2026-11-17 (GHIN: tie the members found by phone)

The phone trial now answers: of 52 members without a GHIN number, 36 were
found on GHIN by the phone they sign in with (one golfer each), 16 were
not; of the 95 who have a number, for 77 the phone GHIN holds is their own.
So the phone is proof enough for most, and the admin can act on it.

- **Server** (`functions/ghin.js`, `ghinLinkByPhone` in
  `functions/index.js`): admins only. Takes `{ memberId, number }` pairs and
  does not take the screen on trust — it reads those golfers from GHIN
  again and ties a member only when the phone GHIN holds for that number is
  the phone on the member's record. Each tie stands or falls on its own,
  with a reason (the member has another number, the number is another
  member's or asked for twice, no phone, not on GHIN, the phone differs).
  A tie writes, in one update: the GHIN number on the member's record, the
  golfer's reading under `ghin/{id}`, and how it was made under
  `ghinLink/{id}` — `{ number, by: 'phone', at, admin }`.
- **Rules** (`database.rules.json` — changed): a new path `ghinLink`, read
  by signed-in members and written by no client.
- **App**: the candidates have a tick each (a number another member has
  cannot be ticked) and «Сонгосныг холбох»; what was tied, and who was not
  and why, is shown in the card once the panel is drawn again.

**Needs the owner**: deploy `ghinLinkByPhone`, press «Утсаар хайх», untick
any row that is not a person, and press «Сонгосныг холбох».

Not changed: a member can still type any GHIN number on their profile, and
the number sits on the public half of the record. Making the tie the
server's alone — a typed number checked against the phone, an admin
approving the rest — is the next step.

Tests: `scripts/test-ghin.mjs` now 48, `scripts/test-ghin-app.mjs` 10, one
more case in `npm run test:rules` (23). Browser, local mode, the functions
stubbed: the ticks, the count on the button, a failure staying on the
page, the result after the redraw. Not run against the real GHIN.

## 2026-11-17 (GHIN phone trial: the roster for the numbers, a search for the phones)

The second press gave the first real answer — and showed what GHIN allows.
Of 95 linked members, for 77 the phone GHIN holds is their own, 14 another,
4 none. But no member without a GHIN number was found: the club's roster
came back (Mongolian Golf Club, 342 golfers) with no phones in it, the
wildcard listing of the association was refused (a last name needs three
letters), and seven rosters of another association's test clubs — where
some golfers on staging also have a row — were asked for and denied.

- **Server** (`functions/ghin.js`): the roster is now read for the GHIN
  numbers only, and those golfers are searched by number, fifty at a time,
  which does return phones. The clubs are the ones of the association most
  linked members are in, by their home club's row — listed from
  `associations/{id}/clubs`, or failing that the clubs the linked members
  are in; another association's clubs are no longer asked for. The
  wildcard listing is gone. The report also names the linked members for
  whom GHIN holds another phone, or none (`linkedLists`).
- **App**: those members are named under the first count — a number that
  is somebody else's shows up there.
- `docs/ghin.md`: what each request to GHIN answered.

**Needs the owner**: deploy `ghinPhoneReport` again and press «Утсаар
хайх».

Tests: `scripts/test-ghin.mjs` now 41 — a roster without phones, the
association's clubs listed and refused, another association's club left
alone, the phones' search failing on its own, a long roster. Browser, local
mode, the function stubbed. Not run against the real GHIN: whether
`associations/{id}/clubs` is allowed to this login is not known; if it is
not, the members' own club is still read.

## 2026-11-17 (GHIN phone trial: list the rosters, not search by phone)

The first press of «Утсаар хайх» answered «Could not reach GHIN». GHIN's
`golfers/search` does not take a phone alone — its spec names the accepted
searches (a GHIN number, or a last name with a state, country, association
or club) — and one refused request sank the whole report. The message also
said nothing of why.

- **Server** (`functions/ghin.js`): the phone search is gone. The report
  lists the rosters of the clubs the linked members belong to
  (`clubs/{id}/golfers`) and, if GHIN allows it, everyone in their
  association (`last_name=%` with the association's id), and compares
  phones itself. Each listing stands on its own: one GHIN refuses is passed
  over and named in `refused` with GHIN's status and its own words, and
  `sources` says which lists were read and how many of their golfers have
  a phone. The linked half of the answer no longer depends on the rest.
  A refused GHIN request now carries the start of what GHIN said; the
  admins' functions pass it on, a member's lookup does not.
- **App**: the card shows the lists read and the ones refused, and a
  failure stays on the page with its code, GHIN's status and words — a
  toast was gone before it could be read.

**Needs the owner**: deploy `ghinPhoneReport` again and press «Утсаар
хайх».

Tests: `scripts/test-ghin.mjs` now 40 — the roster and the association
listing, each refused in turn, a long roster to its last page, a masked
golfer not counted, nothing personal in the answer. Browser, local mode,
the function stubbed. Not run against the real GHIN: whether the roster
and the association listing are allowed to this login is what the next
press shows.

## 2026-11-17 (GHIN: can a member be found by their phone? — a trial)

The first read (2026-11-16) went through against the real staging GHIN: 95
of 95 members with a GHIN number found, names and indexes right. Those were
found because a number had been typed for each. The question now is how a
member should be tied to their golfer at all — a typed number is not proof,
and once scores are posted a wrong one sends them to somebody else's
record. The one proven thing the app has is the phone a member signs in
with.

- **Server** (`functions/ghin.js`, `ghinPhoneReport` in
  `functions/index.js`): admins only, reads only. For members who have a
  GHIN number — is the phone GHIN holds for that golfer the member's own
  (same / another / none / golfer not found). For members who have none —
  GHIN is searched by their phone (`golfers/search?phone_number=`, as eight
  digits and with 976); exactly one golfer is a candidate, several are
  listed apart, and a candidate whose number another member already has is
  marked. Only a row whose own phone is that very number counts. The
  answer carries no phone number and nothing is stored.
- **App**: «Утсаар хайх» in the admin's GHIN card shows the two counts and
  the candidates with the name GHIN has. Nothing is tied by it.
- `docs/ghin.md`: the trial, and where the connection is going — a proven
  tie, production, playing off the index (revised daily, not on a refresh),
  posting scores (GHIN course and tee ids, acceptable formats, once, with
  its own permission).

**Needs the owner**: deploy `ghinPhoneReport` (no new secret), then press
«Утсаар хайх» as an admin.

Tests: `scripts/test-ghin.mjs` now 37 — the phone as GHIN may hold it, the
search with both spellings, a loose match and a masked golfer refused, the
report's counts, a taken number, nothing personal in the answer. Browser,
local mode, the function stubbed: the button, each refusal, an empty and a
full result. Not run against the real GHIN: how its phone search matches,
and how phones were typed there, are exactly what the trial is to show.

## 2026-11-16 (GHIN: the official Handicap Index, a trial on staging)

The first step of the GHIN connection: reading a member's Handicap Index.
Read-only, on GHIN's staging environment, and shown to admins only until it
has been tried against real numbers.

- **Server** (`functions/ghin.js`, wired in `functions/index.js`): the
  association's login (`GHIN_EMAIL` / `GHIN_PASSWORD` in Secret Manager)
  never reaches the browser. The client logs in, keeps the twelve-hour
  token for ten and logs in again on a 401. `ghinGolfer` answers who GHIN
  has under a number — thirty lookups an hour for each member, nothing
  stored. `ghinSync` reads the Handicap Index for the number on a member's
  record and stores it under `ghin/{memberId}`: one's own, or anyone's for
  an admin. `ghinSyncAll`, admins only, does it for every member with a
  number, fifty numbers a request. What leaves the server is a name, a
  club and a Handicap Index — never the email, phone or date of birth GHIN
  sends with them. All three take the caller's Firebase ID token.
- **Rules** (`database.rules.json` — changed): a new path `ghin`, read by
  signed-in members and written by no client, so what it holds is what
  GHIN said.
- **App**: «GHIN шалгах» beside the GHIN number on the profile form; a
  GHIN tile on the profile (the index as GHIN displays it, the name GHIN
  has, the revision date), read again in the background when it is more
  than a day old; a card in Admin → Тоглогчид with the totals, «GHIN-ээс
  татах» and the list — a number GHIN does not know, or one under
  somebody else's name, is a number typed wrong. Everything from staging
  is marked «туршилт». `GHIN_STAGE` in `src/app.js` is `'admin'`.
- **Not changed**: playing handicaps. Games and tournaments still use the
  app's own index; staging holds a copy of the real data, not today's.
- `src/ghin.js` no longer has a place for a token in the browser's code
  (it was never filled in); it now holds the app's side of the reading and
  the score-posting shape kept for later.

This replaces the unmerged `claude/trusting-wright-dbk8w2` (an earlier
`ghinGolfer` open to anyone, through a hosting rewrite).

**Needs the owner** (`docs/ghin.md`): set the two secrets, deploy
`ghinGolfer`, `ghinSync`, `ghinSyncAll`, and try it as an admin.
`node scripts/ghin-smoke.mjs <GHIN number>` checks the real login from the
owner's own terminal first — it asks for the password without showing it
and prints no one's personal details.

**Not done**: a playing handicap from GHIN, a daily refresh
(`hi_changed_golfers`), course data, posting scores, production.

Tests: `scripts/test-ghin.mjs` (27) — the client and the three functions
against a fake GHIN; `scripts/test-ghin-app.mjs` (9); one more case in
`npm run test:rules` (22). Browser, local mode, functions stubbed: the tile
never read, fresh, stale, not found and for an earlier number; the check
with each refusal; a non-admin member seeing none of it; the admin's card,
list and button. **Not run: anything against the real GHIN** — the field
names are from GHIN's published spec, not from a live answer.

## 2026-11-16 (Phone numbers and bank details: signed-in members only)

A member's phone number, bank details and MT Bogd club code sat on the
member record (`users/{id}`), which anyone can read without signing in.
They are now a private half of the record, `userPrivate/{id}`, that only a
signed-in member reads. The owner's two choices: members see each other's
(so settling up after a game still works), and a session that cannot read
the private half is signed out once.

- **Two halves, one record** (`src/member-record.js`, `src/store.js`): the
  store merges `users/{id}` and `userPrivate/{id}` when it reads and splits
  them when it writes, so no screen changed. A visitor's copy has no private
  fields. A save sends only the private fields that were changed, and
  `role`/`status` only when they were changed — a stale session or a stale
  admin list cannot put an old phone or role back, and a browser that may
  not write the private half is not refused for a save that never touched
  it.
- **Rules** (`database.rules.json` — changed, as asked): `userPrivate` is
  read by a browser whose token names a member who exists and is not on
  hold; written by that member for their own record or by an admin; a phone
  number, once there, is an admin's to change. On `users/{id}` the five
  private fields can no longer be written at all, `role` and `status` only
  by an admin, and `id` must be the record's own key — without those a
  member could make themselves an admin, change anyone's phone, and sign in
  as them.
- **Sign-in** no longer looks a phone up in the browser (a visitor's member
  list has no phones): the SMS and the password views ask the server with
  what was typed, and the member's record is read once they are in. The
  phone-blur lookup and the old in-browser password check are gone.
- **Server** (`functions/member-private.js`, `functions/index.js`): the
  functions read the members merged, so sign-in finds a phone before, during
  and after the move. The member a token names is the record's key, not the
  `id` written inside the record. `adminLogin` now also returns a Firebase
  token (`memberId: admin_uid`), so the system admin reads and writes the
  private half like any admin. New `migratePrivateFields`, admins only:
  copies each private field to `userPrivate`, then removes it from the
  public record; safe to run again; refuses (`FUNCTIONS_OUTDATED`) while
  `phoneVerifyStart` or `passwordLogin` is still the older version, because
  moving the phones out from under those would leave no one able to sign in.
- **Sessions from before** (`store.settleSession`): on the first start, a
  browser that already carries the member's Firebase identity is marked
  current and asked nothing; any other is signed out once and told why on
  the sign-in page.
- **The move**: Admin → Тоглогчид shows how many records still carry a
  private field, with «Утас, дансыг нууцлах»; the notice is gone when none
  do. Refused saves (a phone or a role changed without an admin's identity)
  now say so instead of failing silently.

**Needs the owner** (`docs/phone-login.md`): after the site deploy, pull
main and deploy the functions in one command (`phoneVerifyStart`,
`phoneVerifyCheck`, `passwordLogin`, `setPassword`, `migratePasswords`,
`migratePrivateFields`, `adminLogin`), then run the move once, signed in by
SMS as an admin. Until the move the phone numbers and bank details are
still readable by anyone; the rules only stop new ones being written to
the public record. Between the site deploy and the functions deploy, a
member an admin creates, or a phone an admin changes, is not seen by
sign-in yet.

**Not done**: the rest of the database is still open to any client — food
orders with the customer's phone among it — and the public half of a member
record can still be written or deleted by anyone, except role, status, id.

Tests: `scripts/test-member-record.mjs` (15) and
`scripts/test-member-private.mjs` (14) in `npm run test:mp`. New
`npm run test:rules` — `scripts/test-rules.mjs` (21) against the Realtime
Database emulator with the real rules: who reads and writes what, and the
app's own saves (a member's profile before and after the move, a stale
copy, an admin's edit, a browser with no identity). Browser, local mode,
functions stubbed: an old session ended once with the notice, a current one
kept, a visitor untouched, SMS and password sign-in with each refusal, the
system admin, the admin's notice and move with each refusal. Not run: the
real functions; the app against the real database with the new rules; a
refused save in the admin's edit form.

## 2026-11-16 (Passwords off the member record)

Every member's password sat in plain text on `users/{id}`, a path any
client — anyone with the database URL — can read. The password stays as
the fallback sign-in, but it is now the server's alone.

- **Server** (`functions/passwords.js`, wired in `functions/index.js`): a
  password is a scrypt hash under `userSecrets/{memberId}`.
  `passwordLogin` checks phone + password, locks after five wrong in a row
  for fifteen minutes, and mints the same Firebase token an SMS sign-in
  does. `setPassword` takes the caller's Firebase ID token — a member
  changes their own, an admin anyone's — and 4 to 128 characters.
  `migratePasswords`, admins only, hashes every plain-text password into
  `userSecrets` and removes it from the record: hash first, then removal,
  safe to run again.
- **Rules** (`database.rules.json`): `userSecrets` is closed to every
  client, and `users/$uid/password` is `.validate: false` — no client, an
  old open tab included, can put a password on a member record again.
- **App**: the password view asks the server; a record that still carries
  its password (not moved yet) is checked the old way, so the order of the
  site's deploy, the functions' deploy and the move does not matter. The
  profile, the admin's edit and the admin's new-member form send a new
  password to `setPassword` and never store it; a new member needs none.
  Member records are now written with `update` instead of `set`, password
  stripped — a write neither carries one nor wipes one that is not moved
  yet (`ghin`, the one field that was cleared by leaving it out, is cleared
  with null). A session saved earlier, which held the member's own password
  in the browser's storage, is cleaned the first time it is read.
- **The move**: Admin → Тоглогчид shows how many records still carry a
  password, with «Нууц үгсийг нууцлах»; the notice is gone when none do.

**Needs the owner**: deploy `passwordLogin`, `setPassword`,
`migratePasswords`, then run the move once, signed in by SMS as an admin
(`docs/phone-login.md`). Until then nothing changes for members and the
passwords are still readable.

Tests: `scripts/test-passwords.mjs` (15) — the hash, sign-in and its lock,
who may set whose, the move and its re-run, against a fake database; the
server and the app read a phone number alike. Browser, local mode,
functions stubbed: both kinds of record at the password view and each
refusal, the stored session cleaned, the profile, the admin's notice and
move, creating a member with and without a password, the admin's edit. Not
run: the real functions, the rules against a real database.

## 2026-11-16 (Sign-in by SMS: no price on the screen)

The send step of the SMS sign-in carried a line «SMS-ийн төлбөр 150₮
(операторын тариф)». The owner does not want the price shown while signing
in: the line and its `svCost` strings are gone (`src/app.js`, `src/i18n.js`).
The rest of the step is unchanged — the send button still goes once the
sign-in is through, and an expired code still says not to send the old text.

## 2026-11-16 (Sign-in by SMS is the default)

The owner signed in by SMS on a real phone, end to end: the functions, the
verify.mn key, the SMS, and the Firebase token (the member got both
`phoneVerifiedAt` and `authUid`). `PHONE_LOGIN_DEFAULT` is now `true`
(`src/app.js`): the sign-in page opens on the SMS flow for every member,
with «Нууц үгээр нэвтрэх» one link away as the fallback — for a foreign
number, or a member with no SMS to spend. Members already signed in are
not signed out. Setting the flag back to `false` returns the page to the
password.

## 2026-11-16 (Sign-in by SMS: verify.mn in place of Firebase Phone)

The SMS sign-in built earlier today used Firebase Phone Auth as a stand-in
for a domestic provider. The provider is now verify.mn, and it works the
other way round: nothing is sent to the member — **the member sends one
SMS**, a six-digit text, from their own phone to 144773, and verify.mn
tells the server that phone sent it. The member pays the operator 150₮;
the club pays nothing.

- **Server** (`functions/phone-verify.js`, wired in `functions/index.js` as
  `phoneVerifyStart` / `phoneVerifyCheck`): `start` takes a phone that must
  be a member's and Mongolian, opens a session at verify.mn with a fresh
  code, and hands the browser what to show plus a ticket (an HMAC over the
  session, member and phone — nothing is stored between calls). `check`
  refuses any ticket it did not sign, asks verify.mn's own record, and on
  VERIFIED mints a Firebase custom token for the Firebase Auth user of
  that phone number, with `memberId` as a claim. Minting needs an IAM role
  the project may not have; without it the sign-in still goes through and
  the response says what was missing. The API key is the
  `VERIFY_MN_API_KEY` secret and never reaches the browser.
- **Screens** (`renderAuth`): step 2 is no longer «type the code» but
  «send the SMS» — verify.mn's own instruction, the short code and the
  text, a button that opens the SMS app filled in, the time left, and the
  150₮ note. The page asks the server every three seconds and at once when
  the member returns to it. The send button goes the moment the sign-in is
  through, and an expired code says not to send the old text, since every
  SMS to the short code is charged. A foreign number is told to use the
  password before anything is asked of the server.
- **Removed**: the Firebase Phone calls, the invisible reCAPTCHA, the
  code-entry strings and the local dev code. `ensureAnonAuth` keeping a
  signed-in member, sign-out returning to an anonymous identity, and local
  mode's `golfup_users` stay.
- The functions are called at their own address, not through a hosting
  rewrite, so `firebase.json` is unchanged and the site deploys whether or
  not they exist; until they do the SMS screen says it is not switched on.

Still behind `PHONE_LOGIN_DEFAULT = false`: `#/login` asks for the password
as before, and the SMS flow opens only at `#/login-sms`.

**Needs the owner**: a verify.mn API key set as the secret, and the two
functions deployed (`docs/phone-login.md`, Setup). Tests: the server logic
against a fake verify.mn — who may start, the ticket and its tampering, each
state of a check (`scripts/test-phone-verify.mjs`, 13); the pure helpers
(`scripts/test-phone-auth.mjs`). Verified in a browser with the two
functions stubbed: refusals before any call, the wait, a dropped request,
VERIFIED, both kinds of expiry and a new code, functions not deployed. Not
run: the real functions, verify.mn itself, a real SMS.

## 2026-11-16 (Sign-in by SMS code — built, on trial)

Members sign in with a phone number and a password kept in plain text.
Sign-in by a code sent to the phone (Firebase Phone Auth) is now built,
and waits behind `PHONE_LOGIN_DEFAULT = false` (`src/app.js`): the sign-in
page is unchanged for members, and the code flow opens only at
`#/login-sms`, so it can be tried on real phones first — whether
Firebase's SMS reaches every Mongolian operator is not known yet. Once it
is the default, the password stays one link away as the fallback.

- **The flow** (`renderAuth`): the number must be a member's before
  anything is sent (an SMS costs money); a held member is refused; then
  the six digits, a minute's wait before another code, «Дугаар солих»,
  and «Нууц үгээр нэвтрэх». On success the member gets `authUid` and
  `phoneVerifiedAt`. Both ways in end in one `completeLogin`.
- **Numbers** (`src/phone-auth.js`, pure): a number as typed or stored
  becomes E.164 — eight digits are +976, `010…` is a Korean mobile (one
  member has one). `findUserByPhone` now also finds the same phone written
  another way.
- **The provider** (`src/store.js`): `requestPhoneCode` /
  `confirmPhoneCode` with an invisible reCAPTCHA. They are the only two
  calls a domestic SMS provider has to replace later: a function sends and
  checks the code and mints a custom token for the same Firebase Auth
  user, so uids carry over.
- **The device identity**: a member signed in by code takes the place of
  the browser's anonymous Firebase user, and `mpDevices` registers that
  uid the same way. `ensureAnonAuth` waits for the restored identity and
  no longer asks for an anonymous one over a signed-in member — it would
  have signed them out at every start. Signing out returns the browser to
  an anonymous identity.
- Local mode reads members from `golfup_users` and takes one fixed dev
  code, so the screens can be tried without Firebase.

Needs, in the Firebase console, before the trial: the Phone provider
enabled, `ubgolf.club` added to the authorized domains (it is not there),
the SMS region policy limited to MN and KR. `docs/phone-login.md` has the
steps, the trial, the cost ($0.16 per SMS to Mongolia, ten a day free) and
the provider swap. Database rules and the stored passwords are unchanged.

Verified in a browser in local mode (no SMS): both ways in, an unknown and
a held number, a wrong code, a Korean number, sign-out. The Firebase path
itself — reCAPTCHA and a real SMS — cannot be run from here.

## 2026-11-16 (Edit game: the same time picker)

The edit page still chose its time with two full-width dropdowns. Its date
and time are now the create page's «Огноо ба цаг» row (`renderEditGame`,
`src/app.js`): a Date card and a Time card that opens the clock window —
morning / afternoon, the hours, the ten-minute starts under the hour
tapped, opening on the game's time. Editing never books or moves a booking,
so it is the clock for every course; for Sky Resort the window says so
(`editTimeMtHint`), and the existing warning before saving a booked game is
unchanged. The window's shell and the clock (`openTimePickerShell`,
`openClockPicker`) moved to module level and serve both pages.

A game whose time sits outside the usual grid (an hour before 06, a start
at :08) used to be shown as 06:00 / :00 by the dropdowns and saved that way
on the next edit; its own hour and minute are now offered, so opening the
form no longer moves a time nobody touched.

The Date/Time row could not shrink: where the browser's date field is wide
(Android Chrome), the Time card ran 23–75 px past the card on the create
page at 360–412 px. `.dt-row` now wraps (`src/tokens-redesign.css`), so
Time drops to its own line where the two do not fit and stays beside Date
where they do.

## 2026-11-16 (Create game: one time picker for every course)

On «Тоглолт үүсгэх» the time was picked two ways. Sky Resort opened a
window of tee times to tap; Chinggis Khaan left two small native dropdowns
(hour, minute) inside the Time card, which read as a different form. The
Time card now behaves the same for every course (`renderCreateGame`,
`src/app.js`): it shows the time, carries the chevron, and opens a window.
For a course the app cannot book the window is the clock in the same
layout — «Үдээс өмнө / Үдээс хойш», the hours as buttons, and under the
hour tapped its ten-minute starts — opening on the time the form holds. A
line says the course's tee time is not booked through the app
(`bookNoSheetHint`), since the window now looks like the one that does
book. Both windows share one shell (`openTimePickerShell`); the hour and
minute selects stay in the form, hidden, as the value both write and the
submit reads. No booking call is made for such a course, as before.

## 2026-11-16 (Join sheet: a card with room in it)

The «Төлбөрийн мэдээлэл» sheet a player sees before joining a booked game
sat in a card with no padding: the title, the price and the buttons ran to
the card's edge. `renderJoinPay` (`src/app.js`) now pads the card, puts the
price in the same tinted panel the game page uses for its booking block —
«Таны суудал» with the amount set large, the member's price and the note
under it — and labels the payment chips «Төлбөрийн арга» in the form's
label style (new key `joinPayMethod`). Checked at 360, 390 and 620 px, in
light and dark, and for a flat-price booking (total alone).

## 2026-11-16 (Sky ONE: every player pays their own seat)

Sky ONE (MTBogd) changed the rule the same day the two booking modes
shipped: a booker pays only their own seat, each player who joins pays
theirs, and nobody buys a flight whole. The API follows — `players[]` with
each seat's `amount` and `paid` on qpay-status, an invoice per player
(`qpay-invoice { playerPhone }`), a `payment_updated` webhook event.

- **One way to book.** The «Бүтэн flight / Зөвхөн өөрийгөө» choice is gone.
  A new game holds one seat, the booker's, sent as `{ name, phone }`;
  booking a tee time for a game that already has players holds one seat
  each. No name is repeated to fill seats, and the player sync sends the
  roster as it stands (`bookingMode` / `bookingSeats` are no longer written
  or read). Names and phones go out the same way at creation and in every
  sync, so a seat — and a payment on it — stays its player's.
- **Whose seat is whose.** `seatsByPlayer` (`src/booking-sync.js`) matches
  MTBogd's seats to the game's players by phone, then name, and pairs the
  rest in order only when the counts agree. `bookingQuoteOf` turns the
  booking and its status into the game's `bookingQuote`: total, unit and
  member unit, seats, seats paid, balance, and per player what they owe and
  whether they paid — no phone numbers, the record is world-readable.
- **What members see.** Every player in the game sees «Таны суудал:
  380,000₮ · Төлөгдөөгүй — clubhouse дээр төлнө» or «✓ Төлсөн». The
  organiser's line reads «680,000₮ (2 суудал) · төлсөн 1/2» (the «N × unit»
  sum only when every seat costs the same). The join sheet shows the seat
  price and the member's. Any player's visit refreshes the quote (throttled,
  written only when changed); `bookingPaid` now follows MTBogd both ways —
  a booking paid in full goes back to unpaid when someone joins
  (`store.markBookingUnpaid`).
- **Paying by QPay — built, switched off.** `TEE_QPAY_ENABLED = false` in
  `src/app.js` keeps the QPay chip on «Удахгүй». Behind it: a «QPay-ээр
  төлөх» button on the player's seat, and QPay as a choice when creating or
  joining; the invoice is for that player's seat (`playerPhone`, else
  `playerName`), `PLAYER_NOT_FOUND` syncs the roster and asks again,
  `SEAT_ALREADY_PAID` counts as paid, and the wait ends when that seat is
  paid rather than the whole booking. The restaurant's `QPAY_ENABLED` is a
  separate flag and unchanged.

No Cloud Function changed: the proxy forwards the invoice body as it is, and
the webhook already acknowledges events it does not know. Verified in a
browser against stubbed MTBogd endpoints, with the QPay switch off and (for
the payment paths only, locally) on; not yet against a real payment.

## 2026-11-16 (MTBogd per-player billing: book the flight, or just yourself)

MTBogd now bills a booking per player: tee-times quote `price` per person
and `totalPrice` for the party, and a booking carries `greenFeeUnitPrice`
× `playerCount` = `greenFeePrice`. Holding a 4-ball for one organiser used
to cost one flat fee; now it costs four seats. The booker therefore picks
how many seats to take:

- **Бүтэн flight** — hold and pay for the whole group size up front
  (`bookingMode: 'flight'`, `bookingSeats` = group size). Players who join
  later take a seat that is already paid for; the player sync pads the
  roster with the organiser's name up to `bookingSeats`, so it never shrinks
  the booking (and the bill) below what was held.
- **Зөвхөн өөрийгөө** — hold only the seats of who is in now (`'self'`).
  Each joiner is added to the booking by the existing sync and pays their
  own seat.

The chips sit in the create page's tee-time popup and in the game page's
«book a tee time» sheet (there labelled «Нэгдсэн хүмүүс», the players
already in); switching mode reloads the tee times for that many players.
The chosen slot reads «Бүтэн flight · 4 суудал · 1,520,000₮ (4 × 380,000₮)».
Slots show the per-person price. The join/pay sheet shows the per-person
price and the booking total, and says whether the joiner's seat is already
in the booking or will be added. The game page's price line refreshes from
both qpay-status and the booking (unit × seats) and keeps `bookingQuote`
`{ amount, unit, seats, customerType }`.

Games booked before this (no `bookingMode`) behave as before — the sync
sends the roster — and flat-price bookings with no unit price show their
total alone. The pure parts (`seatsToBook`, `bookingRoster`,
`bookingPrice`, `bookModeOf`) live in `src/booking-sync.js` with tests in
`scripts/test-booking-sync.mjs`. Verified in a browser against stubbed
MTBogd endpoints: flight create → hold/confirm with 4 players, self create →
1, flight sync → 4 names, self sync → the roster only.

## 2026-11-11 (Casual scorer: the SI on the small line)

On a phone the casual scorer's hole header «11-р Нүх · Пар 5 · SI 16» did
not fit between «‹ Өмнөх» and «Дараах ›», and the «16» wrapped onto a line
of its own as a large number that read like a score. `holeHeaderHTML`
(`src/game-score.js`) now puts the SI on the small line, «SI 16 · 11 / 18»,
the way the tournament scorer already does; the title scales to the room
(`clamp(0.95rem, 4.4vw, 1.15rem)`) so it stays on one line down to 360 px,
and on narrower screens it breaks between the hole and its par, never
inside either.

## 2026-10-13 (Chinggis Khaan: the course's own card)

The pars and stroke indexes held for Chinggis Khaan Golf Course came from
another card and matched no hole on the course (the totals agreed at 72,
the holes did not). `src/courses.js` now carries the course's own MGA
scorecard: pars 4 4 4 4 5 3 4 4 3 (out 35) · 4 5 4 5 3 4 3 5 4 (in 37),
stroke indexes 9 1 11 7 15 13 3 5 17 · 6 16 8 12 14 4 10 18 2, and the
card's two rated tees — White 69.2 / 119 (men), Red 71.2 / 127 (ladies) —
in place of the four tees from that other card.

Pars are read from the registry at render time, so the game in play today
(`g_1791859306785_geiy`, 6 players, holes 1–4 in) takes the correct card
the moment this deploys, with no database write: its strokes stay as
entered, only the to-par read off them follows the right pars (identical
after hole 4, since both cards sum to 16 there). Records that stored a tee
snapshot keep their own rating/slope numbers. `scripts/test-strokeplay.mjs`
checks the card: nines 35 / 37, SI 1–18 once each, odd out and even in.

## 2026-10-06 (Last-round card: the gross, then the net)

A member pointed out that the home card's «92 +20» says one thing twice —
92 on a par 72 is +20 — while the figure that counts is the net after the
handicap. The card's line (`renderLastRoundFeature`, `src/app.js`) now
reads «92 · Нет +6», and in Competition 9/9 «92 · Нет +6 · F +6 · B E»:
the gross to-par is gone, and so is the «18» that only repeated the net.
Without a handicap it shows the gross alone. The place and the board are
unchanged.

## 2026-10-05 (A finished round in reach: the board on 🏁, a last-round card, Back that goes back)

Members said that once a round was scored, seeing the card and the result
meant Home → Games → the history fold → the game: finishing takes a game
out of every home list at once.

- **🏁 lands on the board.** The casual scorer's «Тоглолт дуусгах»
  (`src/game-score.js`, a new `ctx.onFinished`) now says «Тоглолт дууслаа»
  and opens the game page on its «Онооны нэгтгэл», the whole field on one
  screen. When the scorer was opened from that game page it steps back onto
  that entry rather than stacking a second copy. Reopening a round
  («Үргэлжлүүлэх») stays on the scorer.
- **«Сүүлийн тоглолт» on the member home** (`renderLastRoundFeature` in
  `src/app.js`): the newest past game you played in, for the history's
  seven days — your gross and to-par, net (F / B / 18 in Competition 9/9),
  your place on the board in stroke play, and two buttons: «Онооны хуудас»
  (the printable card) and «Онооны нэгтгэл» (the game page, opened on its
  board). The place comes from `strokeBoardRows`, now shared with the game
  page's board so the two can't disagree; handicaps come from the game's
  players' own records, fetched per player once per game (not the whole
  users list).
- **«← Буцах» goes back.** Every back link used to point at a fixed page,
  mostly Home, whatever the member had come from. Each routed history
  entry is now stamped with its depth in this tab (`stampNav`), and a back
  link with an app page under it calls `history.back()`; the first page of
  a tab (a shared link, a fresh open) still follows its own href.
  Redirects now replace their entry instead of adding one (`navReplace`):
  sign-in bounces, the create form after saving, the join pages, a deleted
  game, the guards, an empty checkout, and the order/payment completions. So Back
  never lands on a form already sent or a page that only bounces on.
  Saving a game or profile edit, cancelling a join payment or a checkout,
  and finishing a round step back onto the page they were opened from when
  it is the entry underneath (`navReturn`).

## 2026-10-05 (Create a casual game: Competition 9/9 is the default)

The club plays its casual rounds as the competition format — front 9,
back 9 and the 18 counted as three contests — but the create page opened
on «Энгийн 18» and somebody had to remember the second tap. The scoring
mode now starts on «Competition 9/9» (`src/app.js`, the create page's
own state and its chip row); the normal reading is one tap away,
choosing a non-stroke format still drops the mode as it did, and games
already created keep whatever mode they were given.

## 2026-09-22 (Guest home: the news leads the page)

On the signed-out home the news carousel sat at the very bottom, under
the ranking, where a visitor reached it only by scrolling the whole
page. It now opens the page, above the hero banner, so whatever the club
is announcing is the first thing a visitor reads
(`src/public-home.js`). Nothing else moves: the hero, tournaments,
results, holes, champions and ranking keep their order, the member home
is untouched, and a club with no news still shows its welcome card.

## 2026-09-22 (Casual games: an admin can close or delete a past game nobody scored)

A game whose tee time has gone by was frozen for everyone — the delete
button was hidden and `handleDelete` refused — so a game that never
happened sat in the list until the archive swallowed it. An admin now
gets two buttons on such a game, on the game page and on every row of
the admin panel's game list: «🏁 Хаах», which stamps the same
`finishedAt` the scorer's 🏁 does (the scorer can still reopen it), and
«Устгах», the existing soft delete, restorable from the admin panel.
Both appear only where nothing at all was entered: `gameUntouched(game)`
in `src/game-formats.js` reads no strokes, no team ball and no hole set
by hand, so a game with a single hole in it stays frozen for the admin
too, and the creator's own past games are unchanged. The confirms say
what happens and that it can be undone. Tests in
`scripts/test-game-formats.mjs`.

## 2026-09-20 (M Cup editor: the save button reads «Хадгалах» too)

The match play editor's save button still read «Match play хадгалах» /
«Save match play setup» after the stroke play and media editors went to
the plain `save` key on 09-19; it now uses the same key, and the
`mpSave` label, used nowhere else, is gone from `src/i18n.js`.

## 2026-09-20 (Match play: a handicap on the roster, and the strokes it gives shown hole by hole)

A singles match play tournament (the President's Cup, two players) had
nowhere to enter a handicap. The M Cup editor's roster now carries an HCP
cell per player, seeded from the member's WHS index on the tournament's
course and tee when the record knows them (`whsHcp`, shared with the
stroke play roster) and typed over freely; it is saved with the roster.
`matchAllowance(mp, match)` in `src/matchplay.js` gives the higher
handicap the difference — the WHS singles allowance — when each side is
one player with a handicap, and nothing otherwise, so the M Cup's team
sessions stay level; `matchHoleStrokes` places those strokes by the
course's stroke index, a playoff hole read through its real number. The
scorer shows the allowance under the names, says on each hole who
receives a stroke there (with its SI), badges that side's button and
dots the stroke holes on the strip; the Match Center card carries the
allowance beside the tee time. Holes are still recorded as won, halved
or lost — the marker weighs the stroke. Tests in
`scripts/test-matchplay.mjs`.

## 2026-09-20 (Scorers: «✓ Дуусгах» with the round's summary, «Өмнөх / Дараах», and a tournament over when the last card is in)

Three asks from a member. The hole buttons on the flight scorer and the
casual scorer read «‹ Өмнөх» and «Дараах ›» instead of bare arrows. Once
every card of the flight is in (or the single card is), a «✓ Дуусгах»
button appears under the rows and opens the round's summary as a sheet
(`openRoundSummary` in `src/live-board.js`, on the live board's own
overlay): each card's gross with its to-par — Stableford points where
the tournament is played that way — and its live place, then «Самбар
үзэх →» to the board; nothing is written and nothing is locked, the
cards stay correctable and the WHS posting happens on the 18th hole as
before. And a tournament is over the moment the last card lands:
`spFieldComplete(tn)` in `src/strokeplay.js` — every entry still standing
(WD, DQ and the cut left out) with every round's card complete, a
fourball through its members' cards — makes `tnStatus` read `final`
whatever the calendar says, so the header pill, the board's THRU, the
strip, the browse cards and the admin's folds all turn; a score cleared
brings it back, and the admin's stored status still wins. Tests in
`scripts/test-strokeplay.mjs`.

## 2026-09-20 (Scorers: the live board — a place beside every row, and the leaderboard as a sheet)

The flight scorer and the single card show each player's live place on the
board beside their row — «T5 · +3», the top three in gold, 🏆 for the
leader — refilled in place from one ranking of the whole field on every
score, this screen's or anyone's; a place that just changed pulses green
or red with its ▲2 / ▼1 for a few seconds, so a marker sees what a stroke
did the moment it is entered. The chip, and a «🏆 Тэргүүлэгчид» button on
both scorers, open the leaderboard as a sheet over the card
(`src/live-board.js`): every division with its own positions, the
flight's rows marked «⛳ Энэ флайт» and scrolled into view, a live dot,
and «Бүтэн самбар →» to the board page. The sheet stays live while open:
rows slide to their new places (measure, repaint, invert, play) and flash
when their line changed. `spLiveStandings(tn, pids)` in
`src/strokeplay.js` is the one model — gross strokes or Stableford
points, the cut applied, a fourball's teams as the entries — so the chips,
the sheet and the board page cannot disagree. Tests in
`scripts/test-strokeplay.mjs`.

## 2026-09-19 (Tournament page and home card: the round whose day it is)

The schedule tab's default round, the «Оноо оруулах» shortcut and the
home «Tee time» card read the round the field is in — the highest with a
score posted — so the morning after R1, until somebody posted a stroke in
R2, they still showed R1's flights. `spTodayRound(tn, active, today)` in
`src/strokeplay.js` moves on from a round whose day has gone to the next
round on the calendar, as long as that round has a draw (an undrawn R2
keeps R1 in view, and the R1 | R2 picker is there either way); it never
goes back, and a record without a start date keeps the active round. The
board, the flights tab and the print pages are untouched. Tests in
`scripts/test-strokeplay.mjs`.

## 2026-09-19 (Stroke play and media editors: the save button reads «Хадгалах»)

The stroke play editor's save button (roster, flights) and the media
fold's read «Match play хадгалах» — the M Cup editor's `mpSave` label,
borrowed when those editors were built. Both now use the app's plain
`save` key («Хадгалах» / «Save» / «저장», `src/strokeplay-admin.js`,
`src/tournament-media.js`); the M Cup editor keeps its own label.

## 2026-09-19 (Flights editor: «+ Групп нэмэх» — one more flight on top of the draw)

A button under the round's flights appends one empty flight after the
last, on the next slot, to fill by hand through the flight's finder — the
four a deleted flight held, a late entry. `appendGroups` in
`src/strokeplay-admin.js` is the one rule, now shared with the «Хоосон
групп» method: a shotgun round — the control says so, or the round's
flights already carry start holes, since the control forgets after a
reload — takes the `shotgunSlots` after the ones drawn, timed from the
round's own earliest tee time (a flight added to a 10:00 shotgun reads
10:10, not the control's 08:00); a sequential round follows the last
flight ten minutes on. The flights already there are untouched, and the
round is saved as before, so a tee-time notice goes only to the players
the new flight seats. Tests in `scripts/test-strokeplay.mjs`.

## 2026-09-19 (The draw: shotgun off the par 4s and 5s, the cut and the women respected, the standings by default)

Four rules the auto draw now follows. A shotgun start puts no group on a
par 3 — the first wave takes every other hole in order — and once the
course is full the par 5s take a second group ten minutes behind, a third
another ten after that (`shotgunSlots` in `src/strokeplay.js`; a course
without known pars keeps the plain 1..18, wave by wave). A draw for a
round past the cut leaves out everyone the cut took — per division, ties
at the edge kept — before anyone has teed off in it (`cutSet` with
`applied`), alongside the withdrawn and disqualified as before. Women and
men are never drawn into one flight, whether or not the tournament ranks
them apart: the roster's division, a team's from its members, a person's
from their profile when the roster says nothing; men's flights first,
then the women's, numbered on. And the standings draw comes in two
directions — «тэргүүлэгчид сүүлд», the procession with the leaders off
last, and «тэргүүлэгчид эхэнд», the shotgun with the leaders off the 1st
to finish on 18 — with a player without a score counted as the worst in
both. Until the admin picks a method, the first round goes out at random
and every later round by the standings, leaders last in sequence and
first in a shotgun. `src/strokeplay-admin.js`, `src/i18n.js`.

## 2026-09-18 (Flights editor: a «Дахин дугаарлах» button for a round already out of order)

A round whose flight was deleted before renumbering became automatic
stands at Group 1, 3, 4 — and a live tournament is no place to delete
and re-add flights to fix that. The flights editor now shows
«↻ Дахин дугаарлах» beside the Excel button whenever the round's numbers
have a gap or a double (`groupsNeedRenumber`), and the tap closes the gap
in the order the flights stand (`renumberGroups`); tee times and start
holes stay, the save is the admin's, and the tee-time notice reads no
number, so nobody is told. A round in order shows no button.
`src/strokeplay-admin.js`, `src/i18n.js`.

## 2026-09-18 (Flights editor: deleting a flight renumbers the rest)

Deleting Group 2 in the flights editor left Group 1, 3, 4 standing, and
the numbers stayed that way on the schedule, the flights tab and the
scorecards. The remaining flights of the round now close the gap in the
order they stood — 1, 2, 3 — as the ✕ is pressed (`renumberGroups` in
`src/strokeplay-admin.js`). Only the label moves: tee times and start
holes stay where the admin put them, and the tee-time notice reads
neither the number, so nobody is notified by a renumbering.

## 2026-09-18 (Admin name pickers: a finger can scroll the list)

The three type-to-search dropdowns of the admin editors — the flight
editor's player finder, the roster editor's member picker (stroke play,
the M Cup, the wizard) and the M Cup's match player and scorer pickers —
picked a row on `pointerdown` and closed on the input's blur after 150 ms.
A finger that lands on the list to scroll it lands on a row first, so the
touch picked whoever was under it and the editor repainted, and the
keyboard going away closed the list under the finger; on a phone the list
could not be scrolled at all. One wiring for all of them now, in
`src/name-picker.js` (`wireNamePicker`): a row is picked on click — a
completed tap, which a scroll never produces; the list closes on a pick,
on a tap outside the input and the list, on Escape, and on blur only when
the list was not touched a moment ago; a touch inside the list stops
there instead of reaching the page's pull-to-refresh. The M Cup's clear
button taps too. Markup, search and repaint are as they were.
`scripts/test-name-picker.mjs` drives the wiring through fake elements.

## 2026-09-18 (Tournament board: the handicap under every name)

The leaderboard list on the tournament page showed no handicap at all —
the Net toggle applied it, the schedule tab, the card, the results sheet
and the print card printed it, but the board itself did not. Each row
now carries «HCP n» on the sub-line under the name, beside «Та» on your
own row, the way the casual game's board reads («HCP 14 · Thru 12»): a
column would not fit a phone beside the round chips, the sub-line costs
no width. A player with no handicap on the roster, and a fourball pair
(each member plays off their own), show nothing there. `src/app.js`
`renderTnList`; the entry's `hcp` was already emitted by `spEntries`.

## 2026-09-18 (Admin saves refused: the device identity heals itself and says so)

The owner pressed Save on the EAGLE CUP roster and got «PERMISSION_DENIED:
Permission denied». The rules were fine (unchanged since Sep 3, deployed by
CI with every build) and so were the admin accounts; what the rules look
up is this browser's anonymous-auth uid in `mpDevices`, and that identity
was gone or unregistered. The app asked for anonymous sign-in exactly once,
at startup, and never again: a network hiccup at that moment, or the SDK
signing the browser out later when the anonymous user was deleted
server-side (a token refresh answers USER_NOT_FOUND and the SDK calls
signOut), left every tournament write refused until a full reload — and
the registration's failure was a console warning, while the toast blamed
the rules («deploy хийгдээгүй») or printed the raw code.

`src/store.js`: `ensureAnonAuth` is the one place sign-in is asked for —
it backs off and retries (2 s … a minute, eight attempts, again on
`online`), and the auth observer signs in again when a uid that existed
drops to null. `ensureDeviceAccess` returns its outcome and keeps it
(`deviceAccessState`), its memo is keyed by the uid so a new identity
registers afresh, and `repairDeviceAccess` puts identity and registration
back on demand. A refused tournament write (`updateTournament`,
`saveTournament`, `deleteTournament`, `restoreTournament`) runs the repair
and is tried once more before its error reaches the caller.

`src/tn-errors.js` (new): `tnWriteError` — the words for a refused write,
«this browser is not registered as an admin device, reload and retry»,
used by every tournament save (`app.js`, `strokeplay-admin.js`,
`matchplay-admin.js`, `tournament-media.js`, `tournament-wizard.js`) —
and `tnAccessBannerHTML`. The admin tournaments tab shows that banner at
the top whenever this device cannot write (no identity, registration
refused, or failed), with «Дахин бүртгэх»; the device card, which used to
render nothing without a uid, now says so and offers the reconnect. Pure
pieces (`isPermissionDenied`, `nextAuthRetryMs`, `deviceAccessProblem`,
the two text builders) are tested in `scripts/test-device-access.mjs`.
No rules, Firebase config or function change.

## 2026-09-17 (Stroke play: a «Флайтууд» tab — the Match Center's cards for the flights, a tap opening the 18-hole grid)

The M Cup page opens on its Match Center: every match as a card under LIVE,
Удахгүй and Дууссан, the viewer's own match marked, a tap opening the
hole-by-hole story. A stroke play tournament had nothing like it — the
board ranks people, the schedule lists the draw, and who is on the course
right now and how far they are was nowhere. A drawn stroke event now has a
«Флайтууд» tab beside the board (only once a round has flights; the tab
strip shares a phone's width when it reaches four tabs): each flight as a
card under the same three headings, per round under the round's own day
line, the viewer's flight first in its round with the «Миний флайт» pill,
each row's score against par (Stableford points under that scoring) and
holes in, «Thru n» while it is out, a finished round folded shut with its
open state kept across the live repaints, and the «Оноо оруулах» link for
whoever the scorer would let in — admins and marshals on every unfinished
flight, a member on their own. A tap opens the flight's grid, the one under
the scorers (`src/flight-grid.js`): HOLE and PAR rows, rings and boxes, OUT
/ IN / TOT, opened on the page of the hole being played, with the pager,
the «Тойрог дууссан» pill and the scorer link; a grid left open follows
the scores, the way an open match does. Reading only — the steppers stay
the one way to write.

The model is pure: `spFlightCards(tn)` in `src/strokeplay.js` reads every
round's flights through `spFlightGrid` into `{ round, gid, number,
teeTime, startHole, state, thru, rows }`; the view is the new
`src/strokeplay-flights.js`, in the shape of `matchplay-view.js`, with
`app.js` owning the modal and the live feed as it does for the cup. Tests:
`scripts/test-flights-render.mjs` (new) and a `spFlightCards` case in
`scripts/test-strokeplay.mjs`.

## 2026-09-17 (One roster: the same editor, the same rows, for every kind — and a roster step in the wizard)

Stroke play and the M Cup each had their own way of putting people in: one
a list with a search box, a guest field and «every member»; the other two
team boxes of chips with a picker each, and a singles draw a third. Adding,
listing and removing people is the same work, so it lives once now in
`src/roster-admin.js` — the type-to-search picker, the guest field where a
guest can score (stroke play only: a match is scored by its players' own
accounts), «every member», one row per person with the date they were
added and a ✕ — and each editor hands in what its kind reads off an entry:
handicap, WD/DQ, division and the card for stroke play; the team for a cup,
as a select on every row and a toggle on the picker, with the unplaced
counted. The stroke roster behaves as it did; the cup's 28 chips became one
list, and its entries carry `addedAt` from here on.

The entry shape is one superset across kinds — `{ name, userId?, teamId?,
hcp?, status?, division?, groups?, kind?, members?, addedAt? }` — and
`tnRoster(tn)` / `tnRosterCount(tn)` in `src/matchplay.js` read it
wherever the kind keeps it (`sp.players`, `mp.roster`), for everything that
only asks who is in: the browse cards, the admin rows, the info tab, the
club statistics. The storage paths stay as they are — the database rules
name `sp/players` for stroke play scoring and the twenty-odd match play
readers name `mp.roster` — so nothing stored changes.

The wizard gained an «Оролцогчид» step for every type, the same editor over
the draft: pick now, or leave it to the editor, it is the same list. A cup's
picks file under the team the toggle shows; a stroke event's arrive with
their WHS handicap on the chosen tee and their profile's division.
`src/strokeplay-admin.js`, `src/matchplay-admin.js`,
`src/tournament-wizard.js`, `src/club-stats.js`, `src/app.js`.

## 2026-09-17 (Stroke play: a push when your tee time is set or changed; the draw announced to subscribers)

A stroke play tournament sent no notifications at all. A new Cloud
Function, `spScheduleChanged`, fires on each round of a draw the admin
saves, waits a minute for the saves to settle, reads the round back fresh
and tells every rostered member whose tee time or start hole is new or
changed — «EAGLE CUP 2026 — Таны tee time · R1 · 08:40 · Флайт 3», or
«08:20 → 08:40» when it moved. What each player was last told is kept
under `sp/notified/{round}`, so a retry, a redraw that keeps someone's time
or a renumbering sends them nothing; on a round already published before
the function existed, the record's previous state stands in for the
ledger, so the first edit tells only the people it moved. Subscribers
(the 🔔) hear «R1-ийн хуваарь зарлагдлаа» once per round, on its first
publish. Guests added by hand have no account to reach; withdrawn players,
finished tournaments and rounds already played are skipped; more than 300
recipients is refused as a data accident. The rules that read the draw
live in `src/strokeplay.js` (`spTeeSlots`, `spTeeSig`, `spTeeAnnounce`,
tested in `scripts/test-tee-notify.mjs`) and are copied into the function
between marked lines — a test keeps the copies identical.

The push function now treats the three tournament kinds alike, with a
stable tag so a corrected time replaces the earlier notification instead
of stacking, and the bell lists them under a clock icon; a tee-time row
expires by itself once the flight has gone off. Also fixed on the way: the
M Cup result fan-out never stored the record's `id`, so those rows could
not be dismissed from the bell.

**Nothing of this runs until the owner deploys the functions**:
`firebase deploy --only functions` (the earlier playoff and push changes
are still waiting too — one deploy covers them all). `functions/index.js`,
`src/strokeplay.js`, `src/app.js`.

## 2026-09-17 (Tournament page: the same tabs for every kind, the schedule by round, the round's own day)

A tournament's page read its kind off whether it had matches: a cup with
none yet opened as an empty stroke play leaderboard with no tabs. It reads
the kind alone now (`isMatchPlay`), and every kind gets the same tab set —
the Match Center or the leaderboard, then Хуваарь and Мэдээлэл always. The
schedule tab shows its empty state until a round is drawn, and the info tab
carries what every type now records: the course, its tee (and the women's
tee), PAR, the cut, the divisions, the size of the field — plus the
rulebook, as before. The 🔔 notification toggle sits under the stroke play
leaderboard as it does under the Match Center (its toast says the draw
being published is what it will announce; the Cloud Function that sends it
is the next change).

Stroke play's schedule tab gained the M Cup's two courtesies: every drawn
round is a tab (R1 | R2), and the member's own flight in the round showing
is marked «Миний флайт» on a tinted card. And a real bug: the home
dashboard's Tee time card and the scorer's «Оноо оруулах — 08:40» lock
dated every round with the tournament's first day, so round two showed
day one's date and its lock never engaged. `spRoundDate` and `spTeeOffMs`
in `src/strokeplay.js` are now the one reckoning of a round's day — the
pace clock on the flight scorer uses them too. `src/app.js`,
`src/strokeplay-score.js`; `spSubOn`, `spMyFlight` in `src/i18n.js`.
Nothing stored changes.

## 2026-09-17 (One wizard: a cup leaves it with its draw laid out; every type names its course)

The wizard offered all six types, but a Ryder Cup came out of it with two
team names and nothing else — no sessions, no matches — and since the page
only reads a tournament as match play once it has a match, a new M Cup opened
as an empty stroke play leaderboard with no tabs at all: no Match Center, no
schedule, no rulebook, until the admin had built three sessions and
twenty-four matches by hand. The wizard now lays the draw out itself: the
cup step asks for the two teams (name, short, colour) and a session plan
that starts as M Cup 2026's own — Day 1 Foursomes 6 and Fourball 6, Day 2
Singles 12 — editable row by row, and `mpTemplate` in `src/matchplay.js`
turns it into sessions and matches in the editor's own shape, tee times ten
minutes apart from each session's start. A singles draw asks for its match
count and writes a flat SINGLES list, never a teams node, so the kind test
keeps reading it as plain match play.

Step three is the same for every type now: dates, the course (venue, city
and PAR fill themselves), its tee, the crest. A cup never scores against
PAR, but it is played on a course too, and its print pages and share cards
name it. Stroke play's own settings — rounds, cut, scoring, divisions,
team shape — keep their step and write exactly what they did.

Also fixed: the Match Center's list of past cups filtered on the literal
format `'match'`, and a real M Cup is stored as `'ryder'`, so M Cup 2026
never appeared in it. It filters by kind now. `src/tournament-wizard.js`
(the record builder is exported as `tnWizardRecord` and pinned by
`scripts/test-wizard.mjs`), `src/matchplay-view.js`. Nothing already
stored changes shape.

## 2026-09-17 (Tournament roster: the date a player was added, for the admin's eyes)

There was no record anywhere of when a player joined a tournament's roster:
the entry carries a name, a userId, a handicap and a division, `sp/audit`
logs hole scores only, and Firebase orders keys alphabetically so even the
order they arrived in was lost. Every roster-creation path — «Бүх гишүүнийг
нэмэх», the non-member field, the name picker and team creation — now stamps
`addedAt`, and the admin's roster row prints it under the name as «Нэмсэн:
2026-09-17 19:08» in the browser's own clock. Nothing else shows it: the
board, the results page, the scorecard and the printed sheets build their
entries field by field and never carry it.

The stamp is only ever carried through a save, never invented, so the 72
players already on EAGLE CUP 2026 stay dateless rather than being marked
with the date of whatever save comes next — the date cannot be backfilled,
it starts from here. `src/strokeplay-admin.js`, `spAddedAt` in
`src/i18n.js`. The M Cup's own roster (`mp/roster`) is untouched.

## 2026-09-17 (Tournament roster: adding a player comes before the list, not after it)

The admin's «Тоглогчид» fold put the search box, the non-member field and
the three bulk buttons (add every member, HCP from WHS, divisions from
profiles) *below* every player already on the roster. On EAGLE CUP 2026,
72 players deep, adding one more meant scrolling a full screen past
everyone first. The controls now open the fold and the roster follows them
under a divider; the «N ангилалгүй» warning sits with the button that fixes
it. The name picker still drops downward and now overlays the list, which
is where there is room for it. `src/strokeplay-admin.js`.

## 2026-09-14 (M Cup: a level cup is decided by a playoff over 1, 8 and 9)

When every match is decided and the two teams are level, the cup now goes to
a playoff: two players a side over holes 1, 8 and 9 in foursomes, and if
that is halved, sudden death round the same three holes until one is won.
The scoreboard says «Оноо тэнцлээ — playoff шийднэ» as soon as the tie is
final, the admin's setup offers «Playoff үүсгэх» and the four players are
picked there, and the scorer's screen names the course hole it is on
(«НҮХ 8», not «НҮХ 2»), growing one hole at a time once sudden death starts.

The playoff decides the cup only: it carries no point, so the score stays
12 – 12 and every total, session row and player record reads as it did.
Match Center, the schedule tab, the results page, the printed start list and
the rulebook all name it, and the playoff never folds away with the finished
sessions. `matchPoints` and the new `mpOutcome` in `src/matchplay.js` are the
one place the rule lives; `settleMatch` gained a `suddenDeath` option and
`holeTimeline` now carries each hole's course number. Ordinary matches are
untouched — the flag is absent, so every path settles exactly as before,
checked against the finished M Cup 2026's own data. The push notification's
copy of the rule moved with it (`functions/index.js`), which takes effect on
the next `firebase deploy --only functions`.

`src/matchplay.js`, `src/matchplay-admin.js`, `src/matchplay-score.js`,
`src/matchplay-view.js`, `src/tournament-results.js`,
`src/tournament-results-page.js`, `src/schedule.js`, `src/mcup-rules.js`,
`src/app.js`, `src/i18n.js`, `functions/index.js`,
`scripts/test-matchplay.mjs`, `scripts/test-matchplay-render.mjs`.

## 2026-09-12 (Admin M Cup editor: session boxes fold shut)

In the admin's match play setup each session box is now a closed fold
whose summary line reads the session — «Өдөр 1 · №1 · FOURSOMES · 09:30 ·
6 match», with «Дууссан» once every match is decided; a tap opens the
editable row (day, number, format, start, delete) and the match cards. A
fold the admin opened stays open across the section's repaints (every
player pick, tee time and format change repaints it), a session just
added opens by itself, and the summary follows the draft's values. Same
`.mpv-fold` styling as the Match Center and schedule folds.
`src/matchplay-admin.js`.

## 2026-09-12 (M Cup: a finished session folds shut)

On the Match Center's «Дууссан» list and on the schedule tab, a session
whose every match is decided now folds under one line — day, format and
start, plus the session score on the Match Center (`ALTAI 3.5 – 2.5
WELLCOM`) — closed by default; a tap opens it, and a fold the viewer
opened stays open across the live repaints (the Match Center restores it
from the DOM, the schedule tab keeps the open ids in a set). A session
with a match still on the course is left unfolded, as are the LIVE and
upcoming lists; the print page and the results page are untouched.
`src/matchplay-view.js`, `src/app.js`, `src/tokens-redesign.css`,
`scripts/test-matchplay-render.mjs`.

## 2026-09-12 (M Cup: the winner in bold, the loser in a plain weight)

On the results page's session table and on the Match Center's cards the
losing side of a decided match now reads in a plain weight and a quieter
ink, so the bold winner stands alone; a halved match leaves both sides
as they are. On the results page the winner's bold weight had in fact never
applied — the table's own name rule outranked it — so the two marks now
carry the same weight of selector. `src/tournament-results-page.js`,
`src/matchplay-view.js`.

## 2026-09-12 (M Cup: the teams wear their crest colours, and the admin can pick them)

Both teams' colour fields were empty, so every screen fell back to a
generic green and red written in four places. The defaults are now the
crests' own — Altai Eagles blue `#3D5A99`, Wellcom Diesels burnt orange
`#B45A1B` — in one place (`TEAM_COLORS` / `teamColorOf` in
`src/matchplay.js`), used by the Match Center, the scorer, the schedule
tab, the results page and the share cards; and the admin's team box gains
a colour picker, so the next cup sets its own. The demo and casual match
play are untouched.

## 2026-09-12 (Results page: an M Cup match says who won)

The results page's session table printed «6 & 5» between the two pairs
with the winner only a shade bolder, so nobody could tell which way a
match went. The winning side — or the leading one while play is on — now
carries its team colour on the names with a tick and a soft tint, the
other side reads grey, and the score carries an arrow pointing the
winner's way; a halved match says «ТЭНЦСЭН» instead of the raw HALVED.
The tint prints. `sessionsHTML` in `src/tournament-results-page.js`.

## 2026-09-12 (M Cup schedule tab: a finished session drops to the bottom)

On the Хуваарь tab a session whose every match is decided now moves below
the ones still to play, in its own day order, with a «Дууссан» pill on
its heading — what is on the course and what is to come stays on top, and
the session drops only when its last live match is decided. The printable
start list keeps the draw's order. `mpSchedule(mp, { doneLast })` in
`src/matchplay.js`, each block now carrying `finished`; tested.

## 2026-09-12 (Eagle · Birdie: the tile reads «Best Hole»)

The Eagle · Birdie block's tile was titled «Шилдэг нүх» in Mongolian; a
member said it reads wrong and the club says «Best Hole», so the
Mongolian label (and the English one's capitalisation) are now «Best
Hole». The player card's own «Шилдэг нүх / Хамгийн муу нүх» pair is
untouched.

## 2026-09-11 (Match Center: the finished matches at the bottom, a session line in every list)

The finished matches now sit at the very bottom of the Match Center —
LIVE, then suspended, then upcoming, then Дууссан — so what is on the
course and what is about to be stays in view and the results are read
below. Every list carries a line per session («Өдөр 1 — FOURSOMES ·
09:30»), one session or many, so a result is found by its session. The
order within a list is unchanged: session day and number, then the tee
time. `groupsHTML` in `src/matchplay-view.js`; the render test follows.

## 2026-09-11 (Match Center: the matches keep to their days)

The Match Center ordered the matches of a state by the clock alone, so day
2's 09:30 match sat between day 1's 09:30 and 09:40 and the two days'
draws read as one list. Within a state the sessions now keep their day
and number, then the clock — timed matches by their tee time, a match
nobody has timed yet after them by number, on the schedule tab and the
start list too; and when a list spans more than one session
each session gets its own line — «Өдөр 1 — FOURSOMES · 09:30» — the way
the schedule tab and the start list read. `sortMatchesForDisplay` in
`src/matchplay.js` takes the sessions, tested; `groupsHTML` in
`src/matchplay-view.js`.

## 2026-09-11 (M Cup: scoring opens at the tee time)

Players were entering M Cup scores before their match had teed off. The
scorer screen now waits until the match's tee time — its own, else its
session's start, on the session's calendar day — showing when it opens
and opening itself on the minute; a tap on a screen opened early is
refused the same way. The match center's and the schedule tab's «Оноо
оруулах» buttons read «🔒 09:40-д нээгдэнэ» until then. Players and their
designated scorers wait with the group; an admin or marshal is never held.
An undated draw, or a match with neither a tee time nor a session start,
is never locked. `matchOpensAt` / `matchLocked` in `src/matchplay.js`,
tested. Two small things alongside: a match with no tee time of its own
reads «–» on the schedule tab (the session's start stays in the heading)
instead of borrowing the session start, and sorts at that start rather than
ahead of every timed match; and a new match added to a session
in the admin editor takes the session's start time when it is the first —
so a draw runs 09:30, 09:40, 09:50 … with nothing typed by hand.

## 2026-09-11 (Member home: the three stat tiles are gone)

The «Тоглолт · Дагаж буй · Дагагч» tiles under the home's feature cards
are removed at the owner's word; the same figures stay on the member's
profile page, and the members list keeps its header icon. `renderHomeStats`
in `src/app.js` and its two calls go.

## 2026-09-11 (Public pages: the «Клубын тоглолт» block is gone)

The casual-game activity block — total games, this month, active players,
top courses, the six-month bars — is removed from the public landing and
from the statistics page, at the owner's word. With it goes the one read
of the `games` node the public pages made, so the landing no longer needs
that node readable by visitors. `casualActivity` in `src/club-stats.js`,
its tests, the `.pub-bars` styles and the `pubCasual` / `statByMonth`
keys are removed; the admin's own statistics fold is untouched.

## 2026-09-10 (Tournament sponsors: a carousel that slides by itself)

The tournament page stacked every partner as its own plaque, with the mark
capped at 72px tall and stored at 240px, so a wide banner sat small in the
middle of a white card. Two or more partners are now a carousel: one
plaque at a time, sliding on every 3.5 seconds and wrapping, swipeable by
hand, with dots that follow; a finger on it pauses the slide, a hidden tab
pauses it, and it never runs under prefers-reduced-motion. Each mark may
now fill the card's width (up to 120px tall), and a new upload is stored
at 640px with a byte cap, so a banner re-uploaded today fills the card; a
mark stored small keeps its size, never upscaled. `tnSponsorsHTML` and
`mountSponsorCarousel` in `src/tournament-media.js`; the page mounts it
per paint and stops it on navigation (`src/app.js`); markup tested in
`scripts/test-tn-media.mjs`.

## 2026-09-10 (M Cup: the schedule, as stroke play and the casual games have it)

A Ryder-style tournament had its draw only on the printable start list
(`#/tnschedule/:id`), with no way to reach it from its page, and the home
dashboard's tee-time card knew only stroke-play flights. Now the M Cup
page carries a «Хуваарь» tab beside the Match Center: each session with
its day, calendar date, format and start, then its matches by tee time
with both lineups in team colours, the member's own match marked, and the
scorer link on the matches the rules would let the viewer score; the tab
links to the printable start list, whose session headings now carry the
calendar date too. The home tee-time card shows the member's next M Cup
match — date, tee time, match number, format, day, the two lineups — and
picks the earlier of that and any stroke-play flight. One pure model in
`src/matchplay.js` (`mpSchedule`, `sessionDate`, `rosterPid`,
`mpNextMatch`, tested) feeds the tab, the print page and the card, so they
cannot disagree; `viewerPid` in the match center now reads `rosterPid`.

## 2026-09-10 (Home notifications: an M Cup result clears when it is opened)

An M Cup result in the home notification list stayed there after
«Дэлгэрэнгүй» was tapped — the link only navigated — and it carried a
«Татгалзах» button that made no sense for a result. The row is now one
action: tapping the card or its button clears the row (the whole «+N»
group) and opens the tournament, the way a game row's join button already
clears itself. Game rows are unchanged. `renderNotifications` in
`src/app.js`.
## 2026-09-10 (Push notifications: one message, one notification)

Every push — M Cup results, a member joining, an invitation — arrived
twice, on every phone, since pushes first shipped. `sendPushOnNotification`
sent each message with both a `data` block and a `webpush.notification`
block; the FCM service worker displays a `notification` block itself and
then calls `onBackgroundMessage` in `public/firebase-messaging-sw.js`, which
displayed it again. The two copies also differed: the SDK's opened the
tournament or game page and carried the long-deleted `/icon.svg`, ours
opened the home page for an M Cup push.

- `public/firebase-messaging-sw.js`: a message carrying a `notification`
  block is left to the SDK; a data-only message is shown once with the brand
  icon and badge, the notification's tag, and the link a tap opens (the
  display promise is returned so Safari sees the push handled). The tap
  handler only acts on the worker's own notifications, steering an open
  window or opening one. Ships with hosting — this alone ends the double.
- `functions/index.js`: `sendPushOnNotification` sends data-only messages
  (`title`, `body`, `link`, `gameId`, `tag` = the notification id, `Urgency:
  high`). **Needs `firebase deploy --only functions:sendPushOnNotification`**;
  until then the old payload still arrives once, displayed by the SDK.
- `src/app.js`: `initFCM` wires the foreground `onMessage` toast once —
  saving the profile's notification toggle used to add a second listener.
- `scripts/test-messaging-sw.mjs` runs the worker in a vm sandbox.

## 2026-09-10 (Casual scoring: the figure beside the name is the net score)

On the casual scoring screen (`#/gscore`) the score beside each name was
gross to-par (`Darkhaa +8`); the club reads a round by the net figure —
strokes minus the pars minus the handicap — so a member with HCP 14 twelve
holes in at +8 now reads `Нет −6`, which is also the `F−3 · B−3` the totals
line under it already showed. Without a handicap the figure stays gross,
without a course card it stays the stroke total, and the small `Нет` cue in
front marks which reading it is. `runningScore` in `src/game-score.js` is
now a pure function of the score line, used by the player rows, the
scramble/foursome team rows and both in-place patches, and tested in
`scripts/test-game-running.mjs`. The totals line, the HCP chip, the report
table and the tournament scorer are unchanged.

## 2026-09-09 (Casual scoring and scorecard: nickname, else first name — and two Margads told apart)

The casual scoring screen (`#/gscore`) and the printable scorecard
(`#/scorecard/:id`) name each player by their nickname and, when they have
none, by their first name — the stored join-time name only as the last
resort. On the scoring screen two players in one group who would read the
same get their last-name initial (Margad Ж. / Margad Б.), and the full
name when even that matches: two Margads marking each other's ball by
mistake is what prompted this. `groupNameLabels` in `src/game-score.js` is
pure and tested; every row, panel, result table and grid on the screen
reads the same label. `cardName` in `src/scorecard.js` applies the
nickname rule on paper. So the mark is never cut off, a scoring row's name
may now wrap to a second line and the HCP chip sits under it instead of
beside it — a phone showed "Марга…" with the initial gone.

## 2026-09-09 (Members' home: the eagles and birdies, above the ranking)

The «Eagle · Birdie» block the visitor sees — the season's totals, the
best hole, the eighteen cells of where they fell — now sits on the
signed-in member's home too, above the ranking. It reads the tournament
list the boot strip already loaded and hides itself when the season has
nothing recorded. `holesSectionHTML` in `src/public-home.js` serves both
homes.

## 2026-09-09 (Light theme: the navy surfaces turn champagne/sand)

On the light theme the big navy surfaces — the feature cards (the visitor
hero, the news card, the next-game card, the services hero), the navy stat
tiles, the icon tiles, the profile banner and the sign-in splash — are now
champagne/sand `#F1E7D5` with navy ink and gold-dark accents; the visitor
hero shows the navy logo. Small navy marks (avatars, the round chip,
toasts, the FAB) stay navy as ink, and the dark theme is untouched. One
scoped block at the end of `src/tokens-redesign.css`; delete it to return
to navy. Tried on a preview first, chosen by the owner.

## 2026-09-09 (Link previews: no logo picture, as before)

A game invitation pasted into Viber had started showing a big logo card:
yesterday's landing change pointed the shell's Open Graph image at
`UBGolf_main_logo.png`, a leftover of the earlier purple brand. The owner
wants the invitation as it was — the text and the link, no picture — so
`og:image` is back on the blank `no-preview.png`; the title and
description («UB Golf Club», the club line) stay. Messengers cache
previews per link, so an already-shared link may keep the picture for a
while; new links come clean.

## 2026-09-09 (Landing: the season block and the partner logos come off the home; where the eagles and birdies fell)

The visitor's home loses two blocks the owner did not want there: the
«Улирлын тоо баримт» tiles and the tournament partner-logo strip at the
bottom (which also printed its heading twice). The season numbers stay on
`#/stats`, where the champions' view-all still leads; the partner logos
stay on each tournament's own page.

What stays, and grows, is the eagles and birdies: an «Eagle · Birdie»
block on the home and on `#/stats` with the season's totals, the best hole,
and — new — where they fell: per course played, the eighteen holes with
their par and how many birdies (and eagles, as an E badge) the field made
on each, the cells warmer the more a hole gave. The home shows the course
with the most cards; the statistics page shows every course for the chosen
year. `holeStats` in `src/club-stats.js` is pure and tested (from
`spPlayerCard`'s hole classes over every card with a hole on it).

## 2026-09-09 (ubgolf.club opens to visitors: a public home, tournaments and statistics)

A visitor who opens ubgolf.club no longer meets the sign-in card. The root
route is a public home for anyone signed out: the club's hero (with the
live tournament called out when there is one), the tournaments on and
coming up with their leaders, the latest results with their winners, the
season in numbers, the champions wall, the ranking's top ten, how busy the
club's games are, the news carousel and the sponsors. Sign-in is a header
button and its own `#/login`; a visitor who taps a members-only link is
sent there and brought back to that page after signing in. A visitor's
bottom nav — Нүүр · Тэмцээн · Ранк · Нэвтрэх — is its own element, so the
member's nav and the member's home are untouched. New public pages:
`#/tournaments` (the browser on its own), `#/ranking` opened up, and
`#/stats` — every season by year, the whole champions wall by year, the
games month by month as bars, a link to the ranking. The global sponsor
banner now shows to visitors too.

The numbers live in `src/club-stats.js`, pure and tested: `seasonStats`
(tournaments, distinct players across every roster shape, complete rounds,
matches, the season's low round, eagles and birdies where pars are known,
the format mix), `championsWall` (finished tournaments newest first —
stroke winners per division, a cup's two teams and winner, a draw's
standings leader) and `casualActivity` (games, this month, players active
in thirty days, the busiest courses, six months of counts — counts only,
never a name). The landing (`src/public-home.js`) reuses the browse cards,
the news carousel and the ranking teaser as they are. `index.html` gains a
real title, description and Open Graph image; no rules, hosting or
manifest change, and the public pages never read `users`.

## 2026-09-08 (Casual games: the result shared from the board)

The share kit reaches the casual game. Every result board on the game page
— the stroke play table, the match and 2 v 2 cards, the skins and Stableford
tables — carries a share button in its header once anyone has scored; the
«Viber-ээр хуваалцах» button above stays what it was, the invitation that
gets people to join. The board's sheet offers the poster (4:5), the story
(9:16) and the result as **text** for the chat: positions, scores, handicaps,
thru, the matches with the winner marked, the skins carry — with Viber's own
forward, the phone's share sheet or the clipboard as the way out. The
picture is the tournament card fed from the game: winner panel (with the
competition's F9 · B9 leaders on their own line), the ranked rows, or the
matches side by side with the result between them, the lead and the hole
while one still runs; the QR opens the printable scorecard, which anyone can
read. `gameResultModel` (`src/game-share.js`) is pure and tested across the
formats — net-to-par ranking with ties, the competition nines, Stableford
points across groups, skins per group with the carry, match play with a
halved and a live match, a scramble's two-name sides with the ball.

## 2026-09-08 (M Cup: a player's own card from the match center)

The share kit's «Миний үр дүн» card reaches the M Cup. A fielded member
opening the match center sees their own line above the matches — team,
played, W-L-H, points, in the shape of the stroke board's «Таны байр» banner
— with the share button that opens the personal sheet (feed + story, cover
or navy). The player statistics table and plain match play's standings carry
a small share button on every scored player's row, so anyone can share
anyone's card, as the stroke play card page already allows. The viewer is
found on the roster by the pid a modern roster keys by their userId, or by
the older entry that carries it (`viewerPid`, tested). The card itself grew
up for the cup: under the points, W-L-H and the team score it lists the
player's own matches — session, format, partner, opponents, the result in
gold when it went their way, the lead and the hole while one still runs
(`playerShareModel` carries `matches`, tested). The caption reads
`ALTAI · 1 оноо · 1-0-0`.

## 2026-09-08 (The share kit: posters, stories, every player's own card)

Sharing a tournament result grows from one picture into a kit, and every
picture is drawn on the phone that shares it, at the moment the sheet opens
— nothing rendered ahead of time, nothing stored. The Хуваалцах button (on
the results page and on the tournament page's result card) opens a sheet
with a live preview and three formats: the **poster** (feed 4:5, redesigned
— the tournament's cover photo behind a navy veil when it has one, the
champion on a gold panel, the winner's row highlighted, the sponsors' logos
along the bottom, the QR to the live board), the **story** (9:16, laid out
inside Instagram's safe zones, headed *Аварга* when final and *R2-ийн дараах
байдал* while play is on), and the **carousel** (the poster, then the board
ten rows a page per division, the statistics, the sponsors — shared as one
set of images, which Instagram takes as a carousel and Facebook as an album).
A caption is prefilled — name, result line, hashtag, link — and the sheet
hands the files to the phone's share sheet, where Facebook, Instagram,
Messenger and Viber live; where there is none (a desktop) it offers the
download.

**«Миний үр дүн».** Every player can share their own card: from the
«Таны байр» banner on the board and from the player card page. Position,
division and field size, to-par and strokes, "талбайн 92%-иас дээр", each
round, birdies and eagles, the latest round hole by hole in the card's own
ring-and-box notation, the badges the model awards — Аварга, Шилдэг тойрог,
Cut давлаа, Eagle — and their picture when the card is their own. A
*Цохилт нуух* chip drops the stroke counts for those who would rather not.
An M Cup player's card carries their team, their W-L-H and points.

**Organiser side.** The media fold gains a *Cover зураг* (960px jpeg) and a
*Hashtag* line; both optional, both used only by the cards. Without a
hashtag the cards carry `#UBGolf #<Name>`.

**Model first.** `playerShareModel` (percentile, rounds with holes, badges)
and `carouselPlan` (which pages a field yields) are pure and tested in
`scripts/test-results.mjs`; `src/results-image.js` only draws what they say,
and `src/share-sheet.js` only shows a picture and hands it over. The link
preview for a pasted URL (a Cloud Function and a hosting rewrite) is a
separate change and is not in this one.

Also in this change: the feature inventory and roadmap PDF under `docs/`.

## 2026-09-08 (Tournament results: the sheet, the print, the share)

A tournament now has a results page — `#/tnresult/:id` — that reads the way
a tour's does: the champion (or the leader while play is on, headed *R2-ийн
дараах байдал*), the full table with positions and ties, R1..Rn, the total
to par and the strokes (net beside them where handicaps exist), the cut line
with the missed-cut rows below it, withdrawals last; then the field's numbers
— low round per round with everyone level on it, the scoring average, the
eagles and birdies where the course's pars are known, how many finished — and
the tournament's sponsors. A divided tournament gets one champion and one
table per division; a team event lists the teams with their members; an M Cup
shows the two teams' points face to face with the winner marked, then every
session's matches with their results; a draw of singles shows the standings.
It is public like the board, prints on A4 through the shared print module
with the QR link the flight cards carry, and names the PDF after the event.

**Share is an image.** A 1080×1350 card — the club's logo, the crest, the
name and dates, the champion(s) with score and strokes, the top ten (two
columns by division), and a QR that opens the full sheet — is drawn on a
canvas in the app (`src/results-image.js`) and handed to the phone's share
sheet, which is where Facebook, Messenger, Instagram and Viber live. A bare
link would only show the site's generic preview, since hash routes carry no
Open Graph, so the picture is the post and the link rides in the text and
the QR. Where there is no share sheet (a desktop) the card is shown with a
download button. The share button sits on the results page and on a result
card at the top of the tournament page's board (and under the M Cup's match
center), which names the winner or the leader the way the Games browse row
does.

**One model for all three.** `src/tournament-results.js` is pure: it reads
the leaderboard's own ranking (`rankByDivision`), the entries
(`spEntries`, gross — the tournament's own reading), and the match points
(`teamTotals`, `sessionTotals`, `playerStats`), and hands back boards with
leaders, in-play, cut, retired and idle rows, the statistics, or the teams
and sessions. The page, the print and the image all read it, so they cannot
disagree with each other or with the board. Tested under node
(`scripts/test-results.mjs`, 14 cases: positions and ties, the cut, WD, live
vs final, divisions, Stableford, a team event, the M Cup's points, sessions
and stray matches, a tie, singles standings, the readings).

## 2026-09-08 (The game page's result board no longer breaks on a phone)

The *Онооны нэгтгэл* card on a casual game's page laid each row out as a flex
line: position, name with the HCP pill, then four fixed-width figure cells —
thru, F, B and the total in Competition mode, thru, net, gross and ± in
Normal — 196–200px of them. A phone's row has about 280px inside its padding,
so the name was left 40–70px: it wrapped at every space, the HCP pill broke
over two lines, an unbreakable name pushed the figures to a different x in
every row, and a total could land outside the card.

The row is now the same shape as the tournament leaderboard's: a CSS grid
(`.gb-row` in `tokens-redesign.css`) whose figure columns are fixed so they
line up from row to row, a `minmax(0, 1fr)` name that truncates with an
ellipsis rather than wrapping, and the handicap and thru on a small sub-line
under the name — `HCP 14 · F`, `HCP 5 · Thru 12`. Moving thru off the figure
line is what makes the width: four cells and a name fit a 390px phone with
100px for the name, five never did. The figures themselves, their colours, the
🏆 line, the mode toggle and the sort are unchanged; the skins, Stableford and
match boards keep their own rows.

## 2026-09-07 (A PGA Tour-style group scorecard under both scorers)

The flight scorer and the casual game scorer both gain the group card the way
a tour app lays a group out: HOLE and PAR rows, one row per competitor, nine
holes a page with OUT on the front and IN + TOT on the back (one page with TOT
for a nine-hole game), birdies ringed, eagles double-ringed, bogeys boxed and
doubles double-boxed in the card page's own `.spc-n.is-*` notation, the hole
being scored picked out as a column, a ‹ · · › pager and a swipe between the
pages, and — on the tournament side — a *Тойрог дууссан* pill once every card
is in and the time since the flight teed off while it is within the day.

**Its header row is the old hole strip.** Same taps to jump the scorer, same
gold once the whole group has the hole in, same ring on the hole on screen —
so nothing a marker's thumb knows has moved; the strip just grew the rows
under it. Every cell carries a hook and a score landing anywhere in the group
is patched in place, never rebuilt, under the repaint discipline both scorers
already keep. The casual scorer patches a hole change too, so the highlighted
column and the page follow the hole without touching the steppers.

**One grid, two callers.** The markup, the patcher and the pager live in
`src/flight-grid.js`, which takes a grid MODEL and never a record — exactly
the way `scorecard-grid.js` serves the two printed cards — so the two screens
cannot drift apart. Everything that differs comes in through options: the
header buttons' attributes (each scorer has its own jump contract), the hole
label (a back-nine casual game numbers its card 1..9 while playing 10..18),
the name link (a tournament row opens the player's card; a casual game has no
such page), and the TOT cell's sub-line (Stableford points where a tournament
is played that way). No i18n inside it, so it is tested under node.

**The models are pure and tested.** `spFlightGrid(tn, round, gid)` in
`strokeplay.js` — a player per row, a scramble's teams, a fourball's members
plus the pair's best ball as a derived row — with `spFollowHole` moved beside
it so the scorer and the model agree on which hole a shotgun flight is on.
`gameGroupGrid(game, groupIdx, players)` in `game-formats.js` — players, or
teams then the unpaired in a one-ball format — on card-hole indexes with
`holePar` doing the back-nine translation. A casual fourball shows its members
only; the pair's reading stays in the format panel, as before.

Verified in the browser at phone width on both sides: rows and notation, the
segments, a shotgun flight opening on the back nine with the right column,
header taps jumping the scorer, the pager and a swipe, scramble pairs, fourball
members with the best-ball row, a back-nine game reading 10..18 on one page
with no pager, and a score landing in its cell with the stepper's DOM node
untouched. 15 new tests.

## 2026-09-07 (Tournament backup, layer A: stop the loss, bring back the deleted)

The first of the backup layers, shipped on its own because it turns the most
likely way to lose a round from "recoverable" into "impossible". Realtime
Database backups are daily with no point-in-time recovery, so a card wiped at
11:00 is not in yesterday's copy — protection has to live in the app.

**Removing a player never deletes their card.** The roster save used to write
`sp/scores/{pid} = null` beside `sp/players/{pid} = null` — one line, and a
disbanded team went the same way. Now a removal takes the entry off the roster
and out of every draw, and that is all: the score node stays where it is,
invisible, because nothing reads `sp/scores` except by a pid on the roster or
in a flight. A member re-added later (their pid is their userId) finds the card
waiting. The patch builder is now the exported, pure `spDraftPatch`, so what a
save writes — and never writes — is unit-tested.

**The destructive confirms read live data.** The ✕ buttons confirmed off the
snapshot the editor opened with, and on a tournament day an editor can sit open
for hours. Both `saveDraft`s now re-read the record immediately before writing
and re-check the removals against the fresh copy — one confirm naming who and
how many holes (`spScoredRemovals` / `mpScoredRemovals`, pure and tested);
cancel aborts the save with the draft still dirty. Match play is different by
design — a match *is* its holes — so deleting one keeps deleting them, and this
honest confirm is what protects it.

**`saveTournament` is create-only.** A bare whole-record `set()` whose one
caller, the wizard, passes no id; an id now throws. The loaded gun beside a
guarded `saveGame` is unloaded.

**A deleted tournament can come back.** The soft delete already kept the data;
`loadTournaments` merely hid it with nowhere to go. The admin tab now reads
`loadTournamentsAdmin` and shows a fourth fold, *Устсан* — a reduced row with
the deletion date and one `↩ Сэргээх` button — while every member surface keeps
the filtering loaders. `restoreTournament` clears `status` to null rather than
to a literal: a stored status pins the state against the calendar, and whatever
was pinned before the delete is not known, so the tournament reads off its
dates again and the row's status select re-pins it if wanted. The fold is
bucketed before `tnStatus` is asked, which knows nothing of `'deleted'`.

No rules change (top-level fields were already admin-device only), nothing a
member sees, no new dependencies. Five new tests in `scripts/test-backup.mjs`.

## 2026-09-06 (Gender divisions inside one tournament)

The club has been running a women's division as a **separate tournament** —
this morning's Han Bogd Cup was two records, *(Men)* 59 players and *(Ladies)*
16, and JCI was the same. A tournament can now carry **Эрэгтэй / Эмэгтэй
divisions** itself, on the principle those two records already embody: same
course, same par, each division on its own board, its own flights in the draw,
and the women's division playing **its own tee** (rating and slope — pars and
stroke indexes are per course, so a tee is exactly those two numbers).

**The record.** `spDivisions: 'gender'` turns it on — absent means the single
board it always was, so no existing tournament changes. `womenTee` /
`womenRating` / `womenSlope` sit beside the main `tee` / `rating` / `slope`;
nulls mean "same as the main tee". Each `sp.players` entry may carry
`division`: a person's is copied from their profile when they are added (the
gender field shipped this afternoon), editable on the roster row; a team's is
absent by default and **derived** from its members — all women → Эмэгтэй,
otherwise Эрэгтэй — with the admin's override stored only when they set one,
so the blank option reads `Авто: Эмэгтэй` and says what it would give back.
An entry with nothing to go on stands with the men, and the roster flags it.

**The boards.** `rankByDivision` in `tournament-sheet.js` ranks each division
on its own: positions start again at 1 and **the cut is taken per board, when
that board's next round starts** — the men can be into round two with their
cut made while the women are still finishing round one, and a merged cut of
"the best 30" would have eliminated the women wholesale. The leaderboard gets
**Бүгд | Эрэгтэй | Эмэгтэй** tabs; Бүгд stacks the two boards under headings,
each with its own count and cut line. The choice is remembered across a trip
to a player's card and back. The home strip and the scorer ticker lead each
board's run with a division tag; the Games-page row names each division's
winner (`ЯЛАГЧ Эр Б. Ганбат −3 · Эм Х. Хулан +1`); the player card ranks
within its own division and scopes its field average to it; the printed score
sheet and the marshal's time table say which division a flight is and print
the women's tee on a women's flight; the draw never mixes the two.

**WHS posting** reads the division's tee: a woman in a fourball pair posts
against `goldLadies` even though the pair sits on the men's board.

**The admin form** gains a divisions select and, with it on, the women's tee
select; both are read by the select's *presence*, so a blank women's tee
writes its nulls. The three selects that reshape the form — type, divisions,
course — are re-armed after every rebuild, which fixes a latent bug: the course
handler used to be lost the moment the type was changed. The roster gets a
division select on every player and team row, a `↻ Ангилал — профайлаас` bulk
fill for blanks, and a `⚠ N ангилалгүй` line naming who is unplaced.

**Untouched, by construction.** An undivided tournament renders byte-identical
DOM on every surface the change passes through (board, strip, ticker, browse
row, card, sheet, marshal table — captured on `main` and on the branch and
diffed). Match play is not involved. No rules change: `sp/players/*` has no
per-field constraint. 14 new tests in `scripts/test-divisions.mjs`.

Also: the admin tournament row counts an M Cup's field from `mp.roster`
instead of printing `0 тоглогч`.

## 2026-09-06 (Tournaments on the Games page, and an inline status control)

Two asks, one change.

**Tournaments are browsable.** Until now the only member-facing surfaces were
the sticky home strip — capped at three rows, and dropping anything an admin
marked `homeHidden` — and `#/tournament/:id`, which you could only reach with a
link you already had. A finished tournament and its result were, in practice,
unreachable. The Games page now carries a **Тоглолт / Тэмцээн** switch beside
its title, and the tournament side folds live / past / archive exactly like the
games beside it: active is live and upcoming, history is anything final within
the same seven days the games use, archive is older. `homeHidden` is *not*
filtered here — its whole promise is that the tournament stays reachable away
from home, and this list is that reachability.

`gamesBrowserHTML` was left untouched: it is shared, so the tournament side has
its own ids and its own two fold flags rather than growing a second mode.

**Each row says who won**, or who is leading while it runs — the part that was
never computed anywhere before. One name for a clear winner, both names for a
tie of two, and a count beyond that ("4 тоглогч тэнцсэн"), with the score in
the board's own vocabulary. An M Cup reads `ALTAI 3.5 – 2.5 WELLCOM`; a plain
1v1 match play draw shows no line at all, because a bracket of singles has no
aggregate result to name. The deciding is the pure `winners(entries)` in
`src/tournament-sheet.js`, unit tested against a clear winner, a tie, a points
contest, an empty field and a field that is entirely WD/DQ.

One deliberate deviation from the leaderboard: the row builds its entries from
`spEntries(tn, spMetricFor(tn, 'gross'))` rather than `tnRanked`, which reads
the viewer's global gross/net toggle. A browse list must not change because
somebody left that on net on another screen.

**An admin can set a tournament's status from its row** — the same four values
the edit form offers (огноогоор / Удахгүй / Явагдаж байна / Албан ёсны дүн),
without unfolding the form, changing a select and pressing Save. A one-key
`updateTournament`, so nothing a scorer wrote under `sp/` or `mp/` is at risk.
Two things it respects: `status` also carries the soft delete (`'deleted'`), so
this control can never write or clear that; and setting a status **pins** it —
`tnStatus` prefers a stored value over the dates for ever after — which is why
*огноогоор* stays in the list as the way back to the calendar.

## 2026-09-06 (Gender on the member profile)

The club needs each member's gender recorded. The profile now carries it, the
admin's create-user form requires it, and a one-off script fills it in for the
140 members who registered before the field existed.

**Where it appears.** Two chips on the member's own profile form — the same
one-of-N row the theme and language settings use — and a select in both admin
forms, where the create form makes it **required**: a new profile cannot be
made without it, which is what "from now on" asks for. The value reads back on
the member's own profile beside the year they joined, and **nowhere else** —
not on another member's page, not on a board, not on a printed card.

There is no sign-up screen in this app (`renderAuth` is login only; an unknown
phone is refused), so "required at creation" lives on the admin form. Existing
members are *not* pushed through the forced profile modal — 140 people would
meet it on their next login, and the backfill fills them in anyway.

**The backfill** (`scripts/backfill-gender.mjs`, in the shape of
`import-ghin.mjs`: plain REST, dry run by default, one `PATCH` carrying one
key). Female by two independent signals — membership of the women's circle, or
having played a tournament the club named for women — and male otherwise. The
second signal exists so a woman who never joined the circle is not written down
as a man; on today's data the two sets happen to coincide, but it costs nothing
and guards the next intake. A gender that is already set is never overwritten,
so the script is idempotent and safe to re-run after members correct
themselves. The rule itself lives in the pure `src/gender.js` and is unit
tested; the script only gathers the signals.

**A hazard the new field walked into, now closed.** Saving a profile writes the
*whole* user record from the session copy, so any key the copy did not have was
erased on save — the scorer's `hcpIndex` has been exposed to this all along,
and a backfilled `gender` would have been next. The edit page now renders from
a fresh read of the record, and the save lays the form's fields over that fresh
record rather than over the cached one. Driven both ways in a browser: with the
record changed behind the form's back, saving an unrelated field keeps both
`hcpIndex` and `gender`.

## 2026-09-06 (The print scope buttons were hiding)

The *Флайт бүхэлдээ / Зөвхөн миний* pair rendered only when the reader had a
card in that flight, so the organiser — the person most likely to be standing
at the printer — saw no control at all, and a player who opened a flight other
than their own watched it disappear. A control that comes and goes reads as a
control that is not there.

Both buttons are now always on the page. When the reader has no card in the
flight, *Зөвхөн миний* is disabled and says why (*Та энэ флайтад тоглоогүй
байна*, mn/en/kr), which is honest rather than invisible. *Флайт бүхэлдээ*
starts selected in every case — it used to be left unstyled when the pair was
hidden, so even the default state was unmarked.

Driven for four readers: a player in the flight (both live), the same player on
another flight, an organiser who is not playing, and a signed-out visitor — the
last three see the pair with *Зөвхөн миний* disabled and the whole flight shown.

## 2026-09-06 (Tournament cards on paper)

The casual game has printed a proper score card since June — one per player in
the club's Best Approach layout, `Hole / Score / Par / HCP` across
`1..9 | F | 10..18 | B | TOT`, eagle gold, birdie red, par white, bogey blue,
worse black. A tournament printed nothing. Now it prints the same card.

**`#/spsheet/:tnId/:round/:gid`** — one flight, from the 🖨 button on the flight
scorer and on a player's card. The reader's own card leads, their team's is
next, and a *Флайт бүхэлдээ / Зөвхөн миний* toggle decides which of them go to
the printer. Hiding is `el.hidden` rather than a print rule, so the page prints
exactly what is on screen and nobody discovers at the printer that they asked
for one card and got four.

Which cards a format produces follows the scorer's own rule: stroke and
Stableford print one per player; a scramble or foursome prints one per **team**,
because no member has strokes of their own; a fourball prints the members' cards
and the pair's derived best ball. A pair's cards stay together on the sheet — a
marker reads a flight pair by pair.

Each card carries HCP and Net, a marker and player signature line, and the sheet
ends with the colour legend and the QR that opens the same page. The route is
guest-reachable, like the casual card and the start list, so scanning the paper
works without an account.

The grid itself moved to **`src/scorecard-grid.js`**, imported by both pages, so
"the same format" is enforced rather than promised. It needed no rewriting: it
already took the hole map and the heading as arguments, and the only thing it
reads off the record is the course — and `resolveCourse` accepts a tournament's
course key as readily as a game's location name, so a three-field stand-in is
enough. `fourballRound` now also returns the best ball hole by hole, which is
what a printed card has to show; the tallies it already returned are the sums of
exactly those strokes.

Proved by capturing the casual card page's DOM before the extraction and again
after: byte-identical. Then driven for a stroke flight, a scramble flight, a
fourball flight, the toggle, an A4 print, both entry points, and a signed-out
visitor.

## 2026-09-06 (The scorer screens stop redrawing themselves)

Scorers reported the card jumping while they entered scores, and it looked
unprofessional. It was.

All three tournament scoring screens subscribe to the WHOLE tournament record,
so the listener fires on every hole of every flight — a dozen groups scoring at
once is a event every few seconds. Each of those rebuilt the entire screen with
`host.innerHTML`, and the container carries `fade-in`, which is
`opacity 0 → 1` plus `translateY(16px) → 0`. So a marker on the ninth tee
watched their card slide up and fade **every time anybody anywhere in the
tournament wrote a number**, and the stepper buttons were destroyed and rebuilt
underneath the finger that was tapping them.

The casual game scorer solved this in June with `paintedKey` and
`updateInPlace`, and the comment there says exactly why. The tournament scorers
never got it.

- **The flight card** (`#/spgroup`) now keeps a structure key — the hole on
  screen, who is in the flight, their names and handicaps, and who may score
  them. While it holds, a paint patches the rows through the `updateRow` that
  score taps already use, and never touches the buttons. A score from another
  flight now changes nothing but the ticker.
- **The single card** (`#/spscore`) and **the M Cup match card** (`#/score`)
  compare what they are about to render with what is on screen and skip
  identical repaints.
- **The fade belongs to arriving on a screen**, not to every repaint. All three
  now animate once, on the first paint of a mount.
- **The leaderboard ticker is refreshed in place** (`tnTickerPatch`), rows
  swapped inside the track that is already running, so it stays live without
  forcing a rebuild and without snapping back to the left edge.

The ticker also gained a fix of its own: the track is the rows repeated, and it
slides by exactly one repeat per lap, which only looks seamless while the track
is wider than its window. A two-team scramble's rows were not, so the loop
could visibly snap back. The rows are now repeated as many times as it takes
(two normally, up to eight for a one-line board), with the slide distance set
per track.

Measured in a browser at phone size, with a stand-in listener firing every
1.2 s: five scores from other flights produce **zero** fade-ins, leave the
stepper buttons and the ticker track untouched, and a tap after all of them
still lands. A flight-mate's score updates the number in place, also without a
rebuild. A real structural change — stepping to the next hole — still rebuilds,
and no longer fades. On the M Cup card three result taps moved the match from
2 UP to 3 UP and back with zero fade-ins.

## 2026-09-06 (Your own team, marked)

The ticker that shipped this morning marks your own row with a **ТА** badge and
a gold name — in a single player tournament. In a team event it marked nothing,
so a scramble player watched their own team go past looking like everyone
else's.

The cause was deliberate and had to stay: a team entry carries no `userId`,
because that null is what keeps the home tee card and the WHS posting — both of
which read a userId — from ever mistaking a team for a person. Restoring it
would have put somebody's handicap at risk.

So the members ride along instead. `spEntries` now puts a `memberIds` list on a
team entry, and `tnIsMe` counts you as belonging to a row when you are one of
them. That is display only, and it corrects four places at once: the ticker's
badge, the home strip (your team's line leads the row), the board's highlighted
row with its Та tag, and the board's ТАНЫ БАЙР banner, which now reads your
team's position and name.

Verified in a browser on the scramble: the ticker marks your team and not the
other; the board banner reads `2 · Маргад / Энхжин`; exactly one row is marked
on each board, team or individual; the home strip marks the person in the
stroke event and the team in the scramble. The two things the null protects
were re-checked — the home tee card still finds the flight through the member,
and completing a one-ball team's eighteenth hole still posts nothing to
`golfup_rounds`.

## 2026-09-06 (The leaderboard, flowing, on the scorer)

A player standing on the tee with the card open had no way to see where the
tournament stood. The board is one screen away, but leaving the card mid-round
to look and coming back is exactly what nobody does.

So the board comes to them. Above the card on every tournament scoring screen
there is now a ticker carrying the same rows the home strip carries — position,
avatar, name, total, thru — running past on their own. The signed-in player's
own row keeps its **ТА** badge and gold highlight as it goes by, and a finger
held on the strip stops it long enough to read a row.

- **Stroke play** (`#/spgroup`, `#/spscore`): the ranked field, up to
  twenty-four rows, flowing. A team event shows its teams, the same as its
  board does.
- **M Cup** (`#/score`): a match play tournament has no leaderboard of players
  — its team score IS the standing, so that block sits still and wraps rather
  than scrolling two numbers past.

Three details worth naming. The scorers repaint on every remote score, which
would have restarted the run from the left edge each time; the animation is
phased off one fixed instant with a negative delay, so a repaint is invisible.
The track carries the rows twice and slides exactly half its width, which is
what makes the loop seamless. And the pause-on-pointer rule is gated behind
`@media (hover: hover)` — on a phone `:hover` latches after a tap and would
have left the ticker frozen for good.

`tnPlayerChipHTML`, `tnTeamScoreRowHTML` and `tnStateHeadHTML` were lifted out
of the home strip so both places render byte-identical markup, and the strip
itself is unchanged. The scorer modules take the builder through their ctx
(`ticker`), which is what keeps `app.js` the only place that knows how a
leaderboard row looks.

Driven in a browser, phone-sized and touch: the track measurably moves, holds
its phase across a full repaint and across a score tap, keeps running after a
tap, pauses under a held finger, and stands still with all rows readable under
`prefers-reduced-motion`.

## 2026-09-04 (A round ends when the group says so)

A game left the active feed four hours after its tee time, whatever the group
was doing. A slow fourball on the back nine watched its own round turn into
history while it was still being played, and the 🏁 **Тоглолт дуусгах** button
on the scorer changed nothing about where the game sat.

Now the button is what ends the round. A game stays in the active feed — and
keeps its **Live** pill — from its tee time until someone presses 🏁, and it
moves to Тоглолтын түүх the moment they do, instead of lingering four hours.
Pressing 🏁 Үргэлжлүүлэх brings it back.

The clock survives only as a safety net: a game nobody ever finishes drops out
a day after its tee time (`ABANDON_AFTER_MS`), so the feed cannot silt up with
rounds from June. `isGameFinished` / `isGamePast` sit beside `isGameLive` in
`app.js` and are the single place that decides, used by the games browser's
active/history/archive split, the admin panel's per-user game lists, the home
feature card and the home Удахгүй list.

Two smaller things follow from it. The home feature card no longer disappears
at tee time — the round being played stays on the home screen with its eyebrow
reading **Live** instead of Дараагийн тоглолт, which is how a player reaches
the scorecard mid-round. And the read-only notice on the game page stops
calling a live round a past game: while the group is playing it reads
*Тоглолт явагдаж байна (Засах боломжгүй)* (new `liveGameNotice`, mn/en/kr).
The one-hour roster lock itself is unchanged.

Driven in the browser off localStorage: a game teed five hours ago and never
finished sits in the active feed with its Live pill; pressing 🏁 moves it to
history at once and takes the pill and the home card with it; Үргэлжлүүлэх puts
it back; a finished game and a game 30 hours old both sit in history.

## 2026-09-04 (Tournament crest, sponsors and удирдамж)

Three things a tournament can now carry of its own, all inside its record.

- **A crest.** Picked in the wizard when the tournament is created, so it has a
  face from the moment it exists, and changeable later in the editor. It fills
  the hero's `.tn-crest` beside the name; without one the generic icon stays.
- **Partner organisations.** Name, logo and an optional website, in order, up
  to twelve. They render as a section of their own under the hero — headed
  *Хамтрагч байгууллагууд* in the board's own section type rather than boxed in
  a card, and **one organisation to a row** so no mark reads as smaller than
  another. Each sits centred on a white plaque, because most logos are
  dark-on-transparent and would vanish on the app's navy page. The plaque's
  height and padding set the ceiling on the mark (104 − 2×16 = 72px), so a
  square crest fills its row as fully as a wordmark does. A link opens in a new
  tab, `rel="noopener"`.
- **The удирдамж.** Free text plus an optional picture of the document. A
  📋 Удирдамж button appears on the tournament page only when there is one, and
  opens a popup that keeps the organiser's own line and paragraph breaks
  (`white-space: pre-wrap`) with the picture underneath.

New `src/media.js` holds the shrinking and the caps — the crest at 192px and a
sponsor mark at 240px as webp (which keeps a logo's transparency), the guide
picture at 1000px as jpeg on a white ground. `matchplay-admin.js` dropped its
private copy of the same code and now uses it, so the M Cup team logos and
these shrink identically. Everything is capped and an oversized file is refused
with a toast rather than quietly bloating a record `loadTournaments()` reads in
full — a real crest, two sponsors and a guide came to 4 KB in testing.

`media.js` also validates on the way OUT as well as in: `validImageData` and
`safeLink` mean a hand-edited record cannot put anything but an image into an
`<img src>` or anything but http(s) into an `href`. Driven in the browser,
including a record hand-edited to carry `javascript:` and a `data:text/html`
payload — both refused, neither rendered.

The editor grew a 🖼 fold beside the ⚙ form with its own draft and Save, so a
half-built sponsor list survives the tab's re-render.

## 2026-09-04 (Admin tournaments tab folded by state)

The admin's tournament list is now three folds — **Явагдаж байна** (live),
**Ноорог (удахгүй)** (draft / upcoming), **Өнгөрсөн** (past) — each with its
count, in that order. Draft reads soonest first, past most recent first. Past
starts **closed**: it is the long tail nobody scrolls past, and one tap on its
title opens it. Each fold remembers what the admin did with it, because the tab
re-renders on every edit, and a fold holding the tournament whose editor is
open is forced open so the editor cannot vanish under it. Driven in the
browser: the state survives opening and closing an editor either side of it.

## 2026-09-04 (Fourball and Foursome tournaments)

The two remaining 2 v 2 types, on the rails the scramble tournament laid: a
team is an `sp.players` entry, its members carry the flight pointer, and the
board, the cut, the draw and the database rules are untouched.

- **Foursome** is a scramble for pairs with the club's FOURSOMES rulebook: one
  ball under the team key, the team handicap typed by the organiser, board or
  flight match, no WHS posting. `tnTeamSize` is 2 whatever the size field says.
- **Fourball** is the different one. Each member plays their own ball on their
  own ordinary card, and the pair's round is *derived* — `fourballRound()` takes
  the best ball on every hole: best gross for the gross reading, best net with
  every member off their **full** playing handicap by stroke index (the
  allowance a Stableford tournament gives), best points for Stableford. It
  returns the shapes `roundGross()`/`roundPoints()` return, so `spEntries` only
  chooses which to rank on. A pair has no team handicap: the editor hides that
  field and the roster's per-player HCPs do the work. One ball is enough, as in
  real fourball. The flight scorer shows the four members' rows with each pair's
  best ball underneath; a flight match settles off the lowest of the four, the
  casual game's and the M Cup's reading.
- **WHS**: the guard became `tnOneBall()`. A foursome team ball never posts; a
  fourball member's complete card posts exactly as stroke play does — both
  driven in the browser, with the whole fourball organiser flow (wizard → pairs
  → draw → flight scorer → board) alongside.
- `tnFormatText`, the wizard's cards and summary, the admin form's selects
  (team size only for a scramble, the rank select for every team type) and the
  rulebook fold under the board all learned the two names; the i18n format
  labels already existed.

Tests: `npm run test:mp` is 215 (was 206).

## 2026-09-03 (Scramble tournaments — the fourth tournament type)

Teams of two or four play one ball, and the field is ranked by team total on
the ordinary leaderboard. The organiser types each team's handicap, chooses the
team size, and — for two-player teams — whether a flight is read as a board or
as a 2 v 2 match settled hole by hole.

- **The whole thing rests on one idea: a team is an `sp.players` entry.** Its
  one ball lives at the existing `sp.scores[teamKey]` path, so `spEntries`,
  `rankEntries`, the cut, the ▲/▼ arrows, the board, the schedule, the draw and
  the same-flight database rule all work untouched — **no new data node and no
  rules change**. The members stay in `sp.players` too, because their flight
  pointer is what the rules read; they are simply left off the board. This was
  estimated at two-plus weeks with a new `teamScores` node and a rules change
  before the rule was read closely.
- `strokeplay.js` gained `tnIsTeam`, `tnTeamSize` (4 by default — a flight of
  four already is a team), `tnTeamRank`, `teamKeyOf`, `isTeamEntry`,
  `teamMemberIds`, `spTeams` and `spFlightMatch`; `spEntries` and `drawGroups`
  read teams in a team event and people otherwise.
- **The admin editor** has a Багууд fold: tick the players, name the team,
  create; type the team handicap; disband to free the members. `saveDraft`
  writes `kind`/`members` and stamps every member with their team's flight
  pointer in the same save. The draw offers *teams per flight* instead of
  *players per flight*.
- **The flight scorer** shows one row and one stepper per team with its
  members named underneath, and in a match event a live status line — *2 UP ·
  Thru 9*, the M Cup reading — recomputed as scores land.
- **The tournament page** ranks the teams on the ordinary board (column head
  Баг), and in a match event a *Flight matches* card above it settles each
  two-team flight hole by hole. The team size sits on the facts line under the
  title and the scramble rulebook in a fold under the board — a stroke-kind
  tournament has no info tab (the members asked for it to go), so the rows the
  first cut of this added there were unreachable. Driven end to end in the
  browser: wizard → team builder → draw → flight scorer → board, with every
  member stamped with their team's flight pointer, which is what the database
  rule reads.
- **WHS**: `finalizeSpRoundIfComplete` gained the format guard the casual scorer
  already had. It was a latent bug — the tournament scorer posted any complete
  18-hole card with no format check, so the first one-ball tournament would
  have posted shared shots as individual rounds.
- **Two facts checked against production before building**: no live tournament
  carries `format: 'scramble'` (17 records — 7 stroke, 5 ryder, 5 match), so
  the value was free to take; and one of the five Ryder Cup tournaments is
  literally named "Scramble" — someone wanted this and had no type for it.
- Also fixed: `tnFormatText` omitted `ryder`, so every M Cup tournament printed
  the raw string on its info tab; Korean gained `fmtRyder`.

Tests: `npm run test:mp` is 206 (was 193).

## 2026-09-03 (Casual formats phase 2 — scramble, fourball, foursome)

The 2 v 2 team formats, and the first thing this app stores that is not a
player's own card. Teams come from the same playing order the ⇄ already cycles:
`order[0]+order[1]` against `order[2]+order[3]`. All three settle **hole by
hole** through the match engine that already shipped, so dormie, close-outs
(`3 & 2`) and the conceded-hole chooser came free — and a scramble crowd still
reads its team total, because that is a line on the card, not a second contest.

- **One rule, applied twice.** `groupPairs` pairs consecutive players; the new
  `groupTeams` reuses it and `teamContests` pairs consecutive *teams*. That is
  the whole of the group-size story: 4 players are one contest, 8 are two, 6 are
  one contest and a team with nobody to play, and anyone left over keeps their
  own ball. `matchHoles` was factored into a shared `walkHoles` so the override
  precedence and the "stop at the first gap" rule are literally the same code
  for a 1 v 1 and a 2 v 2 — the existing match play tests are the guard.
- **Handicaps.** A team plays off the **average** of its two players, and the
  higher team receives the **difference**, rounded to a whole stroke by stroke
  index — "off the low man", one level up. Fourball is the exception: every
  player still plays their own ball, so it uses the individual allowance off the
  lowest of the four, exactly as match play and skins do, and a side's score on
  a hole is its **best net ball** (one ball is enough — a partner who picked up
  leaves a blank, which is ordinary fourball).
- **The one new path**, `games/{id}/teamScores/{teamKey}/holes/{hole}`, keyed by
  the team and **not** by the group index. `reflowGroupsBySize()` renumbers every
  group on an Edit save; a pairing survives that because it self-heals to join
  order, but scores are input, not a reading, and would simply be orphaned.
  `saveGame`'s strip list gained `teamScores` in the same commit.
- **The scorer** replaces the four player rows with two team rows in the
  one-ball formats — one stepper per team, and each partner's HCP chip
  underneath, which is load-bearing: with no individual rows that is the only
  place a marker can set a handicap. Fourball's rows and write path are
  untouched. Three places counted "has everybody done this hole?" by counting
  players and now count scoring units instead, so the hole strip goes gold and
  the scorer stops opening on hole 1 forever.
- **`structureKey` gained the playing order**, so a ⇄ forces a full repaint;
  without it the team rows, which live outside `#gs-format`, went stale.
- **WHS.** Scramble and foursome never post — one ball a team means no player
  has a card, and a "complete" round would be partly somebody else's shots.
  Fourball still posts. The check sits in `finalizeRoundIfComplete`, not in
  `handicap.js`, because `game-formats.js` imports `handicap.js`.
- **The rulebook split.** `src/mcup-rules.js` now exports its FOURBALL,
  FOURSOMES, SINGLES and concepts blocks one at a time, with a new Mongolian
  SCRAMBLE block written for this, and a `casualTeamRulesHTML()` that frames one
  for a single tee group. `ryderRulesHTML()` composes the same blocks and its
  output is **byte-identical** to before — the club's own document has not
  moved, and a test now pins that.
- Two blind spots fixed on the way: the printable-scorecard button and the
  printed card both asked whether any *player* had scored, so a finished
  scramble read as unplayed; both now ask `gameHasAnyScore()`. The printed card
  also prints one card per team rather than four blanks, and takes the real
  group index rather than the index after empty groups are filtered out.
- The create form's format chips were the last hardcoded enumeration and now map
  `FORMATS`; both chip rows wrap, so seven chips fit a 390px phone.

Tests: `npm run test:mp` is 193 (was 173).

## 2026-09-03 (Stableford — casual games and stroke play tournaments)

Points scoring, on both surfaces. Each hole is scored against par after the
player's full handicap by stroke index: par 2, birdie 3, bogey 1, double bogey
or worse 0. A level-par round is 36 points gross, and a round played to
handicap is 36 net — the two benchmarks the tests pin. Higher is better, which
is the one thing the stroke play stack had never had to do.

- New pure module `src/stableford.js` — `holePoints`, `roundPoints`,
  `strokesOverHoles`. It takes plain hole/par/SI maps rather than a game or a
  tournament, which is what lets one engine serve both surfaces without a
  cycle (`stableford.js` → `handicap.js` → `courses.js`).
- **Casual games**: a fourth format beside Strokeplay / Match play / Skins.
  `stablefordResult()` in `src/game-formats.js`, a scorer panel with the
  standings chips and the leader's per-hole points, a game-page board, a
  printed report, and the format chips on create and edit. Unlike match/skins
  it is per player — no pairing, no overrides, nothing new stored. Also fixed
  a latent bug: `scorecard.js` chose its printed report with a binary ternary,
  so any third non-stroke format would have printed the skins table; it is a
  map now. The edit form's hardcoded format list is `FORMATS`.
- **Tournaments**: the organiser chooses it and it is stored as
  `tournaments/{id}.spScoring` (`'strokes'` | `'stableford'`, missing reads as
  strokes, never backfilled) — on the creation wizard's stroke step and in the
  admin editor. `spEntries(tn, 'stableford')` puts points in `rounds[]` and
  `total` while `gross`/`netTotal`/`thru` keep their stroke meanings.
- **The ranking flips without a second sorting path.** `rankEntries` and
  `cutSet` take a `higherWins` flag and negate the sort key once, so the
  ascending sort, the `Infinity` "no score sorts last" sentinel, the tie
  counting and the `T1` labels all keep reading as they do for strokes.
  `tnWithDeltas` negates the same way, so the ▲/▼ arrows point the right way,
  and the standings draw reads points so "leaders last" still means leaders.
- **Display**: `tnScoreText`/`tnScoreClass` gained a points mode — plain
  integers, no `E`/`+`/`−` and no red (which here means under par). The TOT
  column is headed ОНОО, the Net toggle is replaced by a `Stableford · Net`
  label since the contest is already net, the player card header shows points
  with an extra STB row per nine, and both scorers carry the running points
  beside the gross. A venue with no course card cannot be scored in points at
  all and says so rather than showing zeros.
- WHS posting untouched: it reads strokes and never looks at the format. A
  player who picks up leaves the card incomplete, which correctly does not post.
- i18n mn/en/kr for the format name and the `gs*` strings; mn/en for the `sp*`
  tournament strings (Korean has never carried `sp*` and falls back).
- New `docs/stableford.md`; `docs/casual-formats.md` extended. No database
  rules change and no store change — `saveTournament` has no field whitelist.

Verified: `npm run test:mp` 144 → **173**, `npm run build`, and a localStorage
walk-through of both surfaces — a Stableford casual game scoring 46 / 36 / 10
for handicaps 10 / 0 / none, and a two-round Stableford tournament ranking
74 · 68 · 64 · 52 with the cut on the two lowest, the arrows correct and the
Net toggle gone.

## 2026-09-03 (Casual games: Match play and Skins formats)

A casual game now carries a **format**. Stroke play is what every game was
and stays the default — a record without the field reads as stroke play and
is never backfilled. The match play family reads the same scorecard
differently; see `docs/casual-formats.md`.

- `games/{id}.format`: `'stroke' | 'match' | 'skins'`, chosen with a chip row
  on the create form (between holes and scoring mode) and editable on the
  edit form. Competition 9/9 is a stroke play idea, so its row hides for the
  other formats and `scoreMode` is forced to `normal`.
- New pure module `src/game-formats.js`: pairing by group order (a four
  splits three ways, `pairing/{groupIdx}` stores the order and is honoured
  only while it names the group's current players), the "off the low man"
  allowance by stroke index, `matchResult()` on top of `settleMatch()`, and
  `skinsResult()` with carry-over. 24 tests in `scripts/test-game-formats.mjs`
  (120 → 144).
- Scorer (`src/game-score.js`): the strokes stepper is unchanged; a format
  panel appears under it. Match play shows one card per pair with the status,
  the allowance and an A / B / – strip; **tapping a hole sets it by hand** (A /
  ТЭНЦСЭН / B / Авто) — how a conceded hole is recorded without strokes; a
  gap in the walk is named. **Хос солих ⇄** cycles a four's three splits.
  Skins shows standings chips and a pot strip. `isCompMode()` now requires
  stroke play, which retires comp mode everywhere at once for the others.
- Game page: a format pill in the title; the scoreboard becomes the matches
  (name · status · name) or the skins standings. Home cards carry the pill.
  The printed `#/scorecard/` replaces the F9/B9/18 net reports with a match
  table (hand-set holes starred) or a skins table.
- `src/store.js`: `saveGamePairing`, `saveGameHoleOverride` (path-scoped,
  audited, localStorage fallback), and — the data-safety point —
  `saveGame()` now also strips `pairing` and `holeOverrides` so an Edit,
  join or leave never wipes what the scorer wrote.
- i18n mn/en/kr: `fmtSkins/fmtFourball/fmtFoursome` and the `gs*` strings the
  panels use; `mpHalved` gains its Korean.
- WHS posting unchanged: a conceded hole with no strokes leaves the card
  incomplete, so nothing posts. No database-rules change.

Verified: `npm run test:mp` 144/144, `npm run build`, and a localStorage
walk-through (Firebase off) of create → score → hand-set hole → re-pair →
finish → game page → printed card for both formats, plus edit back to stroke
play with nothing lost. Phase 2 (scramble / fourball / foursome) is outlined
in the doc and on the backlog.

## 2026-09-03 (MTBogd booking: no more silent unbooked games; every step logged; attach and check)

A member's game for 2026-09-03 13:40 at Sky Resort was created with no MTBogd
booking and no trace of why. The live data explained it: the create form's
default time is 08:00 and the manual time selects are hidden on the MTBogd
course, so 13:40 could only have come from `selectSlot()`. The member picked
the 13:40 slot, then a date change (or the clear button, or a location toggle)
silently reset `selectedTeeSlot` while the hidden hour/minute selects kept
13:40, and the submit handler had no branch for "MTBogd course but no slot" —
so the game saved at the stale time with no booking, no error and no log.
Since 28 June, 24 of 197 MTBogd-course games had no booking (10 by real
members); 36 of 95 deleted-with-booking games never had their cancellation
confirmed. MTBogd itself exposes `GET /bookings/{id|code}` (verified live)
but no way to list bookings by date.

**The soft guard.** On the MTBogd course with no slot selected, submit now
opens a dialog: pick a time (opens the picker, submit stays enabled) or
create without booking. The dialog knows whether a choice was lost or never
made (`slotEverSelected`) and says so. Either way the game records why
(`booking.status = 'none'`, `reason = 'slot_lost' | 'user_skipped'`). With a
slot selected, or on any other course, the submit path is byte-for-byte what
it was.

**The trail.** New `src/booking-sync.js` (pure, 12 tests) derives a game's
booking state from its fields and compares it with MTBogd's record. Every
step appends to `games/{id}/bookingLog` (hold, confirm, booked later, player
sync, check, attach, cancel — each with the HTTP status on failure); a hold or
confirm that fails before a game exists lands in the new `bookingAttempts`
node (one additive line in `database.rules.json`). `saveGame` strips
`bookingLog` from full-record writes so a stale copy can never overwrite it.
`booking.js` now returns the HTTP status on errors and normalises MTBogd's
`{ booking, matchedBy }` wrapper.

**Two-way, by hand.** On the game page (creator or admin): **MTBogd шалгах**
fetches MTBogd's record and stores the verdict (`confirmed` or `mismatch`
with named issues: cancelled, date, time, slot, player count, not found);
**Кодоор холбох** attaches a booking made by phone or in MTBogd's app by its
code, refusing a different date, a cancelled booking or a deleted game. A
successful cancel now marks `bookingCancelled` itself (previously only the
webhook did; nothing in the client read it); a failed cancel records
`cancel_failed`. Admin → **MTBogd** tab groups every recent MTBogd game by
state (no booking / cancel failed / cancelled on MTBogd / mismatch /
unchecked / linked) with check-all, per-row check/attach/open, and the
failed attempts underneath. Legacy games read neutrally ("not checked"),
never as a problem.

Verified in a browser with a fixture MTBogd: the regression cases first (slot
selected → no dialog, identical fields saved; other course → untouched), then
every branch above, and a negative run with the guard removed that
reproduces the original silent save. Build clean, tests 120 → 132.

Automatic discovery in the MTBogd → UBGolf direction is not possible without
a list endpoint or a `created` webhook (Functions); attach-by-code covers it
by hand. Cloud Functions were not touched.

## 2026-09-04 (User manuals refreshed, and a team-format section)

Both manuals re-shot against today's build — every screenshot in them now
matches what a member actually sees. The stroke play manual gained a **Багийн
форматууд** section covering the three team tournament types that have shipped
since it was written: one row and one + / − per team in a scramble or foursome,
per-player rows in a fourball with the pair's best ball derived, the flight
match line, the ТОГЛОГЧ → БАГ column head, and the fact that a scramble or
foursome round does not post to WHS while a fourball one does.

The demo the shots are taken against is seeded into localStorage rather than
patched into `TN_DEMO`, so the capture writes nothing to any database and the
app source is untouched by it.

## 2026-09-03 (User manuals: score entry for stroke play and M Cup)

Two step-by-step user manuals (Mongolian, A4 PDF, screenshots with dummy
data) added under `docs/manuals/`:

- `ubgolf-strokeplay-onoo-oruulah-garin-avlaga.pdf` (5 pages) — entering
  stroke play tournament scores: sign-in, finding the tournament, the Оноо
  оруулах button, the flight scorecard's − / + steppers (the first + seeds
  the hole's par), the hole strip and follow mode, the personal card, the
  Хуваарь tab, the player card with its Scorecard/Статистик tabs,
  corrections, and the live leaderboard.
- `ubgolf-mcup-onoo-oruulah-garin-avlaga.pdf` (4 pages) — entering M Cup
  match play scores: Match Center, the three-button scorer screen,
  auto-advance, undo/corrections, the correction-consent flow,
  suspend/close-out, and what else lives on the Match Center.

Documentation only — no code changes. Screenshots were captured against
the localhost demo tournaments with Firebase disabled locally, so no
production data was touched or written. They reflect the group scorecard
steppers (PR #60) and the player card (PR #61) as they stand on `main`.


## 2026-09-02 (Ranking ▲/▼: the baseline advances only when the ranking really changes)

Members reported that updating the ranking showed no up/down arrows — nothing
compared with the previous standings. The live record confirmed it: 97 entries,
every one with `prevRank` equal to its `rank` (up 0, down 0, same 97), saved
this morning.

The arrows compared each player with *whatever was saved last*. Uploading the
same standings twice — to fix a name, correct a points cell, or simply
re-export — overwrote every `prevRank` with the current rank and erased all
movement, with no history to fall back on.

- New pure module `src/ranking.js` (`rankingKey`, `isRankingCorrection`,
  `mergeRankingUpload`, `rankingMovement`), tested in
  `scripts/test-ranking.mjs` (109 → 120 tests). The stored ranking now carries
  a `previous` block — the standings before the last real change — and each
  entry's `prevRank` is derived from it. An upload where every player present
  in both rankings sits at the same rank is a *correction*: the baseline and
  the arrows stay. Any one player having moved makes it a new ranking and the
  baseline advances. Data saved before `previous` existed keeps the `prevRank`
  it already carries on a correction, so nothing regresses on deploy.
- Names are matched on a whitespace-collapsed, case-folded, NFC key, and
  `parseRankingFile` collapses internal runs of spaces — five live names carry
  double spaces today and would otherwise have come back as "new".
- Admin → Чансаа shows what the arrows compare against ("Харьцуулалт: <date>",
  or "no previous ranking") plus the field's movement (▲n ▼n –n ●n), so an
  all-"–" screen is explained rather than mysterious. i18n mn/en/kr.
- Home top-10, `#/ranking` and `rankingDeltaHTML` are untouched — they read
  the same `prevRank` as before.

Verified in a browser: upload A → all ●, "no baseline"; upload B → ▲2 ▼2 with
the baseline dated; upload B again → ▲2 ▼2 unchanged, baseline unchanged;
home and `#/ranking` agree; stored object has `previous` and no undefined.
Negative test with the old computation restored: the re-upload collapses to
up 0 / down 0 / same 4 — the live symptom exactly.

Today's lost arrows cannot be recovered by code (no history existed). After
deploy the admin can upload the *previous* standings file and then the current
one: the second upload is a real change, so the baseline advances and the
arrows return. From then on a re-upload no longer wipes them.

## 2026-08-30 (Audit follow-up: every listener and timer now dies with its screen)

The teardown audit that produced today's two fixes confirmed 25 findings. Once
deduplicated they were four real defects, all fixed here.

**The header bell badge stopped updating after the first navigation.**
`onNotificationsChanged` returned `() => off(notifRef)` with no callback, which
detaches *every* listener on `notifications/{uid}`. The header bell subscribes
once per user and keeps its listener across routes; renderHome subscribes to the
same path and registers its unsubscribe in `activeUnsubs`. So the first route
change after home tore down the bell listener as collateral, and nothing ever
re-armed it — `bellSubFor` is set once and was never reset. The badge froze at
its last value (it is static markup, so it never blanked to give the game away).
Signing out made it worse: the previous account's listener kept writing its
unread count into the shared badge.
Fixed on both sides — the helper returns `onValue`'s own unsubscribe, and the
bell's handle is now held in `bellUnsub` and released when the account changes
or signs out.

**The remaining four subscription helpers had the same over-broad teardown.**
`onAllGamesChanged`, `onGameChanged`, `onOrdersChanged` and `onOrderChanged` all
returned `off(ref)`. Latent today, because their subscribers share the per-route
`activeUnsubs` lifetime — but it is the exact class that produced the bug members
reported this morning, so all four now return the real unsubscribe. `off` is no
longer imported anywhere in `store.js`.

**The router silently discarded any navigation that arrived mid-render.**
`if (isRouting) return;` fires inside the hashchange handler, and `router()` is
async, so a tap landing during an awaited load was dropped with nothing queued:
the requested screen never appeared and the URL and the view disagreed from then
on. `finally` now compares the hash it rendered against the current one and
renders again when they differ — each pass paints the hash current at its start,
so it converges. The kiosk branch no longer clears `isRouting` by hand; `finally`
owns it.

**Timers and modals that outlived their screen.** The news carousel's 5s interval
kept firing forever after leaving home (its pause handlers die with the DOM), so
`stop` is registered for teardown. Both QPay modals could be dismissed by tapping
the backdrop, where the global overlay handler removed the node and stranded the
listener, the 3s poll and — for the order modal — an unpaid record; a backdrop tap
is now a real dismissal, and route changes detach the poll and listener without
cancelling a payment that already succeeded. The group scorecard's step handler
skips its post-await DOM touch-up when the screen is gone, while still posting a
round completed on that tap to the member's handicap. `main.js` also checks for a
new bundle at boot, not only five minutes in, so fixes reach phones that stay open.

Verified in a browser, each fix with its own negative test: with the fix reverted
the assertion fails, reproducing the defect. Bell listener survives leaving home
(2 → 1, not 0) and the badge still updates; sign-out drops it to 0 and clears the
badge; a navigation fired mid-render lands on the requested screen; the carousel
timer count goes 1 → 0 on leaving home. Build clean, 109/109 tests.
The QPay modal changes were code-reviewed but not browser-driven — reaching that
modal needs a live cart and invoice.

## 2026-08-30 (Fix, part two: the scorers repaint over the next page too)

An independent audit of every teardown path found a second route to the
symptom fixed earlier today, one the listener fix does not cover.

Every scorer awaits its write and then calls `paint()`:
`renderSpScorer`'s hole `onchange` (strokeplay-score.js), the group card's
step tap, the casual game scorer's `write()` (game-score.js) and the match
play scorer's hole entry. `paint()` writes to the cached `host`, which is
the one shared `#main-content`. A member who enters a score and leaves
before the write lands — ordinary on a phone with weak signal on the
course — had the scorer painted over whatever page they moved to. No
listener involved, so the earlier fix could not have caught it.

The `alive()` guard moves from the listener callback to the top of each
`paint()`, which covers both paths at once, and the casual game scorer now
receives `alive` from the router as well.

Reproduced in a browser with a 1.5s write: enter a hole, navigate home,
let the write land. With the guard removed the scorecard's inputs appear
on the home screen; with it in place home is byte-identical and no
`data-sps-hole` input exists on the page.

Still open from the same audit, not touched here: the header bell badge
stops updating after the first navigation away from home
(`onNotificationsChanged` returns a path-wide `off(ref)` that also detaches
the persistent badge listener), the same over-broad form on the order and
game helpers, the router's `isRouting` guard discarding rather than
queueing a navigation that arrives mid-render, and the news carousel
interval outliving the home route.

## 2026-08-30 (Fix: a screen you left could repaint itself over the one you are on)

Members sitting on the home screen during a live tournament were being
thrown onto a scorecard they had visited earlier. The URL, the bottom nav
and the tournament strip all still said home — only the content had been
overwritten.

**Root cause.** Every tournament subscription in `store.js` was built as
`const handler = onValue(r, cb); return () => off(r, 'value', handler)`.
But `onValue` returns an *unsubscribe function*, while `off()` matches
registrations by the identity of the *snapshot callback*. The two never
match, so `off()` removed nothing and **no tournament listener ever
detached**. The router dutifully called the unsubscribe on every route
change and it did nothing. Each visited scorecard, player card, scorer or
tournament page left a live listener behind, and because `main()` is one
shared element, the next write to the tournament record — constant during
a live event — had the abandoned screen paint straight over whatever page
the member was actually reading. Verified against the installed
firebase 11.10.0 with an offline probe: the old form still fired after
"unsubscribing", the returned unsubscribe fired zero times.

- `onTournamentChanged`, `onTournamentsChanged`, `onNewsChanged` and
  `onSponsorChanged` now return `onValue`'s own unsubscribe. (The helpers
  that call `off(ref)` with no callback were always correct — that form
  removes every listener at the path — and are left alone.)
- Defence in depth: `clearActiveListeners()` bumps a `viewEpoch`, and the
  router hands each live screen an `alive()` closure over the epoch it
  mounted on. A listener that somehow outlives its screen again — in the
  stroke scorer, the group card, the player card, the match play scorer or
  the tournament page — now declines to repaint instead of covering the
  page. Both layers were reproduced and verified in a browser: with the
  guard removed the leaked listener paints the scorecard over home again;
  with it in place home is byte-identical after the update.

## 2026-08-30 (Player card: what they shot on every hole, broadcast-style)

Tapping a player on a stroke leaderboard opens their card at
`#/spcard/:tnId/:pid` — the read-only view the club asked for, laid out
the way a golf broadcast lays it out.

- **Scorecard tab**: HOLE / PAR / SCORE with the score running underneath,
  two nines stacked (no sideways scrolling on a phone), OUT and IN segment
  columns and an OUT · IN · TOT strip. Birdies are ringed, eagles
  double-ringed, bogeys boxed and doubles double-boxed — shapes carry what
  the club's red-under/ink-over colouring cannot, drawn from theme tokens
  so dark mode follows.
- **Статистик tab**: round-by-round list (tap a round to jump to its card),
  scoring spread with bars, average by par 3/4/5, front vs back nine, best
  and worst hole, scoring average against the field's, and net when the
  player carries an HCP. Scope chips pick one round or all.
- **Header**: position from the live ranking, TOT, the round's to-par, HCP,
  flight and tee time, plus the enter-score and group-card shortcuts —
  shown only to whoever `canScoreSp` already allows, so no new permission
  surface opens. Guests can read a card, exactly as they can read the board.
- Engine (`strokeplay.js`, pure and tested): `holeDiffClass`, `spSegment`,
  `spPlayerCard`, `spPlayerStats`. Everything needing per-hole pars degrades
  to null on a course the registry doesn't carry, and the card then hides
  its PAR and ± rows rather than inventing them from the course total.

Two deliberate departures from the PGA app's screen: both nines show at
once instead of paging with dots, and there are no Odds/Highlights tabs or
putts/GIR/fairway stats — the app tracks no such data. Tests 97 → 109.

## 2026-08-30 (Group scorecard scores like the game scorer: − par + steppers)

The tournament flight card drops its typed number inputs for the same
−/+ steppers the casual game scorer taps all day: + on an empty hole
seeds the hole's par (fallback 4), then ±1 per tap up to 15; − at 1
clears the hole. Every flight member's stepper is live at once, so the
marker moves straight down the card with no keyboard. The card follows
the round to the flight's first open hole (start-hole wrap intact) until
a score tap or navigation pins it — the last player's seeded score stays
correctable — and a fresh visit unpins. New 18-hole strip below the
rows: par per cell, gold fill once the whole flight is in, tap to jump.
Taps write per hole with a single-flight gate and update the row in
place, so rapid taps never fight the live listener.

## 2026-08-30 (Venue name resolves the course: Mt. Bogd counts to-par too)

The JCI Mongolia Open showed no running totals while the Ladies event
(same course) did: its record never had a course key picked, so no
per-hole pars resolved. Course resolution now falls back to the typed
venue name, and the registry gains aliases — Mt. Bogd (all spellings) →
Sky Resort, Riverside → Chinggis Khaan — plus whitespace-tolerant
lookups. `tnPars`/`tnSIs` in strokeplay.js carry the course-then-venue
chain for the engine, both scorecards and `roundFromTournament`.

## 2026-08-29 (Leaderboard: started players above the scoreless)

On a course without per-hole pars a mid-round player has no honest
total, so they ranked alongside players who had not hit a ball — the
whole board read as one alphabetical list. `rankEntries` gains a tier
between score and name: among equal totals, a player whose thru is set
(they have holes in) sits above one with no score at all, so the truly
scoreless always sink to the very bottom. On registry courses nothing
changes (started players already carry a running to-par).

## 2026-08-29 (Retire the casual-game start list)

The per-game start list (`#/schedule/:gameId` — auto tee intervals with
manual overrides) turned out not to match how game days actually run, so
it is removed: the route, its guest-gate entry, the game-detail Хуваарь
button, the admin tab's per-game link, and `saveGameSchedule()`. The
tournament time table (`#/tnschedule/`) and the printable scorecard stay.
`saveGame()` still spares the retired `games/{id}/schedule` field so any
already-saved record is left untouched. Unused `scStartTime`/`scInterval`/
`scStartTee` i18n keys dropped ×3 languages.

## 2026-08-29 (Saved PDFs are named after the event)

Print → Save as PDF suggests the browser tab's title as the file name,
which was always "UB Golf V2". The three print pages now set
document.title to the event while mounted — "JCI Mongolia Open
Championship — Хуваарь", "Sky Resort Golf Club 2026-08-30 — Онооны
хуудас" — via `setPageTitle()` in `src/print-common.js`, restored through
the router's listener teardown when navigating away.

## 2026-08-29 (Print pages no longer pan sideways on phones)

On iOS Safari the QR caption's URL — one long token Safari refuses to
wrap — stretched the whole scorecard/schedule page wider than the screen,
so the page itself scrolled sideways and the layout looked broken. The
caption now breaks anywhere (`.sc-url`), the page container clips stray
horizontal overflow (`.sc-clip`), and the sheet is capped at 100% width;
tables keep scrolling inside their own `.sc-scroll` strip as designed.
Files: `src/print-common.js`, `src/scorecard.js`, `src/schedule.js`.

## 2026-08-29 (Print pagination: tables break between rows, no more near-empty pages)

A printed draw came out as 3 pages with pages 1 and 3 nearly blank: the
whole flight table sat in a `break-inside: avoid` block, so a table taller
than the space left under the sheet header jumped wholesale to page 2, and
the footer line spilled onto page 3 alone. Long tables (tournament draws,
game start lists, scorecard reports) now use `<thead>`/`<tbody>` and break
BETWEEN rows — the header row repeats on every printed page
(`thead { display: table-header-group }`), only individual rows carry
`break-inside: avoid`, and the whole-block avoid stays only on the small
per-player scorecards. The JCI-sized 15-flight draw now prints as 2 full
pages (verified by printing to PDF headlessly and inspecting the pages).
Files: `src/print-common.js`, `src/schedule.js`, `src/scorecard.js`.

## 2026-08-29 (Tournament time table for marshals: stroke play flights print too)

`#/tnschedule/:tnId` now lays out an in-app stroke play tournament's draw
as the marshal's time table — one section per round that has flights, each
a `№ | Эхлэх цаг | Эхлэх нүх | Тоглогчид (HCP) | Гарын үсэг` table (the
start-hole column appears only on shotgun draws), sharing the print/QR
sheet the M Cup draw already used (`src/schedule.js`:
`strokeScheduleBlocksHTML`, shell extracted as `renderTnScheduleShell`).
Reached from three places (`src/app.js`): a 🖨 print link on the
tournament page's Хуваарь tab, the admin «Хуваарь» tab (now lists every
tournament with a printable draw via `tnHasPrintableDraw`), and the admin
Tournaments row. Verified by the Playwright smoke run (38 checks green:
R1/R2 sections, shotgun start holes, HCPs, signature column, guest
access) plus `npm run build` and `npm run test:mp` 95/95.

## 2026-08-29 (Printable scorecard + marshal start lists: QR, print/PDF, F9/B9/18 net reports)

Three new guest-reachable, print-ready routes plus an admin tab, so a
finished round becomes a paper artifact and a competition day gets its
marshal sheets straight from the app.

- **`#/scorecard/:gameId`** (`src/scorecard.js`, new): Best Approach-style
  card per player — Hole/Score/Par/HCP rows, `1..9 | F | 10..18 | B | TOT`
  columns, result colors (eagle gold, birdie red, par white, bogey blue,
  worse black) with a printed legend; per-player to-par badge and
  HCP · Net line; then the club's three contests as ranked reports:
  Front 9 Net, Back 9 Net, Overall 18 Net (splitHcp halves per nine, so
  normal-mode games report too; 9-hole games get one Net table). Blank
  cells for unentered holes; locations without `COURSE_DATA` drop the
  Par/HCP rows but keep scores.
- **`#/schedule/:gameId`** (`src/schedule.js`, new): the game's start list —
  group #, tee time, players (+playing HCP), signature column. First group
  at a start time, +interval per group (default 10 min), per-group manual
  overrides; admin/marshal/creator edit and Save, everyone else (guests
  included) sees the read-only sheet. Persists at `games/{id}/schedule`
  via `saveGameSchedule()` (store.js); `saveGame()` now spares the
  `schedule` branch like scores/hcp.
- **`#/tnschedule/:tnId`** (also `src/schedule.js`): the M Cup draw —
  sessions by day/number with format and start time, each match's number,
  tee time and both lineups from `tn.mp`. Read-only; times stay edited in
  the match-play admin editor.
- **Print/PDF**: every sheet is a white "paper" card even on screen, with a
  page-scoped `@media print` block (app chrome hidden, A4 portrait,
  `print-color-adjust`, cards kept whole, reports on their own page) —
  the browser's Print → Save as PDF covers the PDF ask, no jsPDF.
- **QR**: each page renders its own URL as a QR (canvas) with the URL
  printed under it. New dependency `qrcode` ^1.5 — the only one added —
  loaded via dynamic import so it is a separate lazy chunk.
- **Wiring** (`src/app.js`): the three routes join the guest gate (like
  tournament boards) and the guest-login header check; game detail gets a
  Scorecard button (once anyone scored, or the game is past) and a
  Хуваарь button (admin/marshal/creator); admin panel gets a «Хуваарь»
  tab listing the week's games and match-play draws with one-tap sheet
  links; match-format tournament rows link their draw.
- Shared helpers in `src/print-common.js` (esc/pageUrl/mountQr/copyUrl/
  print CSS); `groupsOf()` exported from game-score.js; ~13 `sc*` i18n
  keys ×3 languages.
- Privacy note: anyone with a scorecard/schedule link sees that game's
  player names, scores and times — the same exposure as the existing
  `#/join/` share link (and RTDB `games` is world-readable already).
  Sheet-driven stroke tournaments and M Cup have no per-hole strokes, so
  they get no scorecard page (M Cup gets the draw sheet).
- Verified: `npm run build` (qrcode splits into its own chunk),
  `npm run test:mp` 54/54, and a Playwright smoke run over dev build in
  localStorage mode — scorecard colors/totals/reports/QR, schedule
  edit+save+revisit, admin tab, M Cup draw, guest access, print-media
  chrome hiding (31 checks green).

## 2026-08-29 (Home dashboard: your tournament tee time card)

A member drawn into a stroke tournament now sees their start right on
the home dashboard, in the same hero-card style as "Дараагийн тоглолт":
a **Tee time** card with the date and their flight's tee time, the
tournament name and venue, chips for Групп № / Эхлэх нүх / round, and
their flight-mates — tapping opens the tournament page. Shows the
nearest not-yet-final tournament where the member has a flight; nothing
renders otherwise.

## 2026-08-29 (Tournament tabs: Тэргүүлэгчид / Хуваарь, Net as a toggle)

A stroke tournament's page now has exactly the two tabs the members
asked for: **Тэргүүлэгчид** (the leaderboard — «Хүснэгт» read as
nothing) and **Хуваарь** (the flight schedule, promoted from a fold
inside the board to its own tab, replacing the info tab they called
useless). The schedule tab appears once a round has flights; with no
flights the single-tab bar hides itself. The Gross/Net seg-row is gone —
the leaderboard shows gross, and a small **Net** toggle on the list's
header re-sorts by net (press again for gross). Match play pages keep
their Match Center / info tabs (the rulebook lives there).

## 2026-08-29 (Member feedback: golf terms untranslated, HCP on schedule, tee-time gate)

Five fixes straight from the members' group chat:

- **"Scorecard"** — the group-card button drops its translation
  (was «Группын карт»).
- **"Strokeplay"** — the format label everywhere (hero facts, info tab,
  admin select, wizard); «Цохилт» read as nothing to the members.
- **(HCP n)** after each player's name on the schedule's flight cards.
- **Holes, not rounds** — a stroke tournament's hero and info show
  «18 нүх» / «36 нүх» (rounds × 18) instead of «1 тойрог».
- **No more ⛳ prefixes** — the golf-flag emoji is gone from the
  tournament UI labels (schedule pills, Scorecard buttons, enter-score
  CTAs, scorecard headers, admin scored-marker); intentional icons like
  avatars and the wizard's type card keep theirs.
- **The enter-score shortcut waits for the tee time**: before the
  flight's tee time on the opening day the button renders disabled with
  the time on it («⛳ Оноо оруулах — 09:00»). Only the shortcut — the
  scorecards stay reachable through the schedule for officials, and no
  database rule changed.

## 2026-08-29 (Schedule readable at a glance: column headers)

The board's Хуваарь section is now a two-tier flight card: the top row
carries №, the tee-time pill, the start-hole pill (shotgun draws only)
and the group-card button, aligned under a single-line header (№, Эхлэх
цаг, Эхлэх нүх); the players list below it at full width, one name per
line. On a phone the old five-column row squeezed the names against the
button and broke them mid-word — now names never wrap and the card's
height is just the player count.

## 2026-08-29 (One course registry: games and tournaments share pars, tees and WHS)

The two parallel course/handicap systems are now one. `src/courses.js` is
the single registry — per-hole pars and stroke indexes plus rating/slope
per tee — and both sides read it: games by location name (as before),
tournaments by short key. `resolveCourse()` accepts key, name, and the
legacy "Chinggis Khaan Golf Club" spelling, so no stored record on either
side needed migrating (the tournament pick lists now show the registry's
correct "…Golf Course" name).

What the tournament side gains from it:

- **Tee on the tournament** (wizard + editor): picking a tee stores
  `tee/rating/slope` next to `par` — the inputs the WHS math needs.
- **Real scorecards**: the individual card shows each hole's par (label
  and placeholder) with birdie-red / par-muted coloring, and the group
  card's hole header reads "Пар 5 · SI 7"; both were bare number grids.
- **Honest mid-round to-par**: with per-hole pars a started round posts
  its running to-par to the leaderboard from the first hole (net keeps
  the club's flat reading — full HCP off from hole 1, same as the casual
  game's netToPar). Custom courses keep the old complete-rounds-only
  behavior; stroke totals (`gross`/`netTotal`) still speak only for
  finished rounds.
- **HCP seeds itself**: adding a member (picker or "бүгдийг нэмэх") fills
  their HCP from `courseHandicap(hcpIndex, slope, rating, par)` on the
  tournament's tee; a "↻ HCP — WHS индексээс" button fills any blanks
  later. A typed value is never overwritten.
- **Tournament rounds count toward the handicap**: once a member's 18
  holes of a round are in (and the tournament has rating/slope), the
  round posts to `rounds/{ghin}/{tnId}_rN` (`roundFromTournament` in
  handicap.js — same record shape and par+5 AGS cap as `roundFromGame`)
  and the WHS index recomputes, exactly mirroring the casual game's
  finalize hook. Corrections re-post the same key.

The game create/edit course pickers also now render from the registry
instead of hardcoded pairs. Tests: 95 (registry aliasing, running to-par,
`roundFromTournament`, `courseHandicap` seeding).

## 2026-08-29 (Editor folds: tournament details and players collapse)

Opening a tournament's editor now lands on the working sections, not the
name-and-dates form: the meta fields (with their Save button) fold under
"⚙ Тэмцээний мэдээлэл", collapsed by default, and the stroke editor's
Тоглогчид section folds too — opening itself only while the roster is
empty. Both folds remember their state across the tab's re-renders, the
same pattern as the scoring-devices card.

## 2026-08-29 (Manual flights: empty groups by count, type-to-search adds)

The draw isn't the only way to build flights any more: "Хоосон групп" —
give a count and that many empty groups appear, numbered after the last
and continuing the 10-minute tee procession (from the first-tee field
when the round is empty). Each group's add control is now the same
type-to-search picker as everywhere else — focus lists every unassigned
player, typing filters, a tap moves the player in (and out of their old
group); players already in a flight never show in another's search.

## 2026-08-29 (Stroke play flights: auto draw, tee-time procession, group card)

Stroke tournaments get per-round groups, following the real draw
conventions: groups of 3–4, tee times 10 minutes apart, and a fresh draw
each round. Stored as `sp/groups/{round}` plus a `groups[round]` pointer
on each player — the pointer is what the database rules read to allow
"anyone in my flight may enter my strokes" for exactly that round.

- **Draw** (`drawGroups` in strokeplay.js, pure + tested): Random /
  Balance by HCP (snake seeding, every group mixes strong and weak) /
  By standings with the leaders off last (the professional R2+ draw;
  WD/DQ are left out). `chunkGroups` spreads leftovers so nobody plays
  alone (10 at size 4 → 4/3/3).
- **Editor**: a Groups section with round tabs, method/size/first-tee
  controls, one-tap draw, manual add/move/remove per group, and tee
  times that re-chain 10 minutes apart when one is edited. An
  **Excel/CSV import** reads (group, name[, tee]) rows or "Group N"
  heading blocks and matches names to the roster with the sheet-era
  tolerant matcher (`groupsFromRows`, tested); unmatched names are
  reported, never guessed.
- **Group card** (`#/spgroup/{tn}/{round}/{gid}`): the marker practice —
  one screen, one hole at a time, a stroke input per flight member with
  running totals; opens on the first unfinished hole. Writes hit the
  same per-hole paths as the individual card.
- **Board**: a Schedule fold listing every flight with its tee time and
  players; a player's "Оноо оруулах" shortcut goes to their flight's
  group card once a draw exists. Individual cards now also accept a
  flight-mate's edits for the shared round (client and rules alike).
  Tests 85.

Deploy needs `firebase deploy --only database,hosting` (group rule).

## 2026-08-28 (Scoring devices card folds away)

Registration went automatic, so the "Оноо бичих төхөөрөмжүүд" card is a
diagnostic now, not a daily stop: it renders collapsed (a `<details>`
showing just the title, this device's tier and the registry count),
remembers being opened across the admin tab's re-renders, and springs
open on its own only when something actually needs the admin — an empty
registry to bootstrap, or a pending manual request. The registry itself
stays: it is the invisible device↔member link the database rules read to
enforce "only this match's players, its assigned markers, and officials
may write".

## 2026-08-28 (Stroke play scores live in the app — sheets are gone)

The stroke play tournament stops reading a Google Sheet and stops
importing Excel; everything happens in the app:

- **Engine** (`src/strokeplay.js`, new, pure, tested): per-hole strokes
  under `tournaments/{id}/sp` are the only stored fact; `spEntries()`
  recomputes the leaderboard entries the existing pure ranking
  (`rankEntries`/`cutSet` in tournament-sheet.js) already consumes. A
  round posts to-par once complete; a running round shows its thru.
  **Net = Gross − HCP** per completed round.
- **Wizard**: the stroke step is picks, not typing — a course dropdown
  (`COURSES`: Sky Resort, Chinggis Khaan; picking one fills venue, city
  and PAR), rounds 1–4, the cut as a dropdown; currentRound starts at 1;
  no sheet fields. The editor's stroke fields match (course/rounds/
  currentRound/cut dropdowns) and picking a course fills PAR there too.
- **Players** (`src/strokeplay-admin.js`, new): picked from the members
  with the same type-to-search picker as match play (entries keyed by
  the member's id — `tnIsMe` stops needing name matching), non-members
  added by typing a name (generated pid, no self-scoring), each player
  with an HCP number and a WD/DQ status. Draft + per-field save, never
  touching `sp/scores`.
- **Scorecard** (`src/strokeplay-score.js`, new; route
  `#/spscore/{tnId}/{pid}`): 18 numeric hole inputs per round with a
  live total, per-hole writes (`store.saveTnSpScore`) that queue
  offline, an audit trail, and the same access ladder as match play
  (the player themself + admin/marshal — enforced client-side by
  `canScoreSp` and server-side by new `sp` rules in
  database.rules.json).
- **Board**: computes entries from `sp` on every paint (one
  `onTournamentChanged` listener is the whole live feed), a Gross/Net
  toggle appears once anyone has an HCP, and a player sees an
  "Оноо оруулах" shortcut to their own card. Legacy records that carry
  sheet-era entries keep displaying them as a static snapshot.
- **Removed**: sheet fetch/cache/polling, Sync/Excel buttons, the file
  importer and analysis panel, the wizard/editor sheet fields. The club
  ranking Excel importer is untouched (xlsx stays). Tests: 76.

Deploy needs `firebase deploy --only database,hosting` (new sp rules).

## 2026-08-27 (Tee times pace themselves at 10-minute intervals)

The admin gives the first match its tee time by hand and the rest of the
draw follows: setting any match's time fills every later match in that
session (singles: in the flat list) whose time is still empty, 10
minutes apart, and "+ Match нэмэх" creates the new match 10 minutes
behind the previous one. A hand-set time is never overwritten — the
chain adopts it as its new base. Pure engine functions
`addMinutesHHMM` / `cascadeTeeTimes` in `src/matchplay.js` (midnight
wraps handled), applied from the editor's teeTime edit and add-match
paths; committing a tee time now repaints the section so the filled
times show at once. Tests 65.

## 2026-08-27 (Cards name their day and session)

Match cards on the board and the detail modal header showed only the
format (FOURSOMES / FOURBALL / SINGLES), so with several sessions set up
nothing said which day a match belongs to. Both now carry the session's
full label ("Өдөр 1 — FOURSOMES") via the existing `sessionLabel`;
sessionless singles matches fall back to their own format text.

## 2026-08-27 (Score entry reachable straight from the Match Center)

Entering scores from the Match Center only worked for fielded players —
tapping a match card opened the detail with no way in, and admins had to
go through the admin editor's own link. The "⛳ Оноо оруулах" shortcut is
now gated by the same `canScore` the scorer screen enforces (fielded
players, assigned scorers, admin/marshal), appears both under the card
and inside the match detail modal, and the modal closes itself when the
link navigates to the scorer. `renderMatchCenter` receives the full
viewer (`ctx.user`) so the role is known; a bare `userId` still works.
Render tests cover player/admin/spectator visibility (59 total).

## 2026-08-27 (Legacy names still showed Овог first — one memberName helper)

Flipping the display composition wasn't enough: rosters, pickers and the
scorer chips were built straight from stored `fullName` strings, which
predate the rename and read "Овог Нэр". A single `store.memberName(u)`
now defines how a member is named — split firstName/lastName fields win
(first name first), stored `fullName` is only the legacy fallback — and
every label site uses it: the match play pickers, roster entries, scorer
chips, `displayFullName`, the editor's member sort, booking names, and
the audit `byName`. The editor also refreshes stale roster snapshots
from the live member records on paint (on both `tn.mp` and the draft —
a clean draft re-clones from `tn.mp`, so the source must carry the fix),
and the next save persists them. Members with only a single `fullName`
string and no split fields keep it unchanged — the order of a plain
string can't be known.

## 2026-08-27 (Session pickers only offer the remaining players)

Within a session, once a match's players are placed the next match's
player picker no longer lists them — only whoever remains unfielded in
that session (a player fields once per session; `lineupIssues` already
flagged the duplicates, now the picker prevents them). The slot's own
pick stays visible so it can be re-chosen, and singles is untouched
except that a match's picker hides that same match's own picks (nobody
plays themselves).

## 2026-08-27 (Type-to-search player pickers; names read Нэр Овог)

The four `<select>` pickers in the match play editor — team roster add,
singles participants add, match player slots, scorer assignment — are now
type-to-search comboboxes (`pickerHTML`/`wirePickers` in
`src/matchplay-admin.js`, the same look as the app's player-search modal).
Focus shows the full candidate list so tap-only picking still works;
typing filters by name/username; a pick goes through the exact same
mutation paths the selects used, and a filled player slot clears with ✕.
Candidates are resolved on focus so they always reflect the current
draft (members already rostered, scorers already assigned are excluded).

Name order flipped everywhere a surname+name pair is composed:
`displayFullName` and the stored `fullName` on admin create/edit and
profile save now read **firstName lastName** (Нэр Овог), and the three
forms put the Нэр input first. Sheet-name matching is unaffected
(`nameKey` sorts tokens, so order never mattered there).

## 2026-08-27 (Device access is automatic, tiered by member role)

An admin hit PERMISSION_DENIED creating a tournament because their device
was not in the `mpDevices` allowlist. Requests and approvals are gone:
a logged-in member's browser now registers itself
(`store.ensureDeviceAccess`, called from the router and on login), and
`database.rules.json` verifies the claimed member's role in `users/`
server-side. Three tiers: member `admin` → full tournament write; member
`marshal` → only `tournaments/$id/mp/**` ("Marshal / Marker": scores and
everything inside a tournament, but no creating/deleting tournaments);
plain member → only matches they play in or are assigned to score
(`scorerIds` map / `players` slots, checked in the rules). Hand-approved
devices are never downgraded; the request flow stays as a fallback; the
empty-registry bootstrap is unchanged. Scorer-screen banner now only
appears when self-registration could not cover the device. Tests 56.
Deploy needs `firebase deploy --only database,hosting`.
## 2026-08-28 (fix green pull-to-refresh strip)

The pull-to-refresh indicator still used the pre-redesign hardcoded
dark-green background (`rgba(15,36,26,0.9)` in style.css). Added a
re-skin override in tokens-redesign.css (same glass-chrome pattern as
the header/bottom-nav) so it now follows the theme: cream in light,
navy in dark, gold text.

## 2026-08-28 (Scorecard: par/SI from the Mt. Bogd card, to-par, manual handicap & net)

- **Course data** (`src/courses.js`, new): per-hole par and stroke index for
  Sky Resort (= Mt. Bogd Golf Club, from the club's official scorecard) plus
  the six tee rating/slope pairs. `physicalHole()` maps a back9 game's card
  holes 1–9 onto physical holes 10–18.
- **Scorer** (`src/game-score.js`): hole header now reads
  "3-р Нүх · Пар 4 · SI 9" (per-language phrasing) with a small "3 / 18"
  under it where the course card is known; a hole's score colors by golf
  reading (under par red, par muted); each player's line shows to-par
  ("Нийт 17 (+4)") and net.
- **Manual handicap until GHIN** : `games/{id}/hcp/{playerId}` (0–54),
  entered via an HCP chip on the scorer row by anyone who may score that
  player; falls back to the profile WHS index → course handicap. Net
  allocates strokes per hole by SI (`strokesReceived`), evenly where SI is
  unknown, so partial rounds net correctly. `saveGame()` now also spares
  the `hcp` branch; `saveGamePlayerHcp()` in store.js.
- **Standings** (`gameScoreboardHTML`): to-par column; when every player has
  a net the board ranks by net (the game is "played on handicap"), else by
  gross.
- **Handicap math** (`src/handicap.js`): AGS for the differential caps each
  hole at par + 5 where par is known (stored strokes stay real).
- i18n: mn `gsPar` → "Пар", kr → "파", new `gsHcpPrompt` ×3.
- **Chinggis Khaan** (= Riverside Golf Club, Terelj) added to `COURSE_DATA`
  from its official scorecard: per-hole par/SI (par 72) and four tee
  rating/slope pairs — every location-keyed feature (hole header, to-par,
  SI net allocation, AGS cap) works there with no further code.

## 2026-08-27 (GHIN roster import: merge GHIN numbers into user profiles)

Matched the club's GHIN roster export (golfers_20260730, 332 golfers)
against the app's users and stored each match on
`users/{id}.ghinNumber` — the field `rounds/{ghinNumber}` and the WHS
handicap machinery key on. 88 of 105 profiles received their number
(87 automatic name matches + 1 manually confirmed transliteration
variant); ambiguous or roster-missing users were left untouched and
reported for admin follow-up.

- **Importer** (`scripts/import-ghin.mjs`, new): repeatable CLI. Reads a
  roster CSV (name + GHIN columns), fetches `users` over the RTDB REST
  API, matches firstName/lastName against given/surname in either order
  with Mongolian-Latin spelling folds (kh/h, double vowels, ...) and
  Cyrillic transliteration. Dry run by default; `--apply` PATCHes only
  the `ghinNumber` key; `--set userId=GHIN` applies a manual decision;
  ambiguous matches (two roster rows or two users competing for one
  number, duplicate roster names) are never auto-applied. Existing
  different values are skipped unless `--force`.
- **Admin forms** (`src/app.js`): the admin create-user and edit-user
  forms now read and write `ghinNumber` instead of the parallel legacy
  `ghin` field (which the scoring code never read), with the same 7-8
  digit validation as the profile settings page; a user's legacy `ghin`
  key is dropped on the next admin save.

## 2026-08-27 (Casual games: group scorecards, WHS handicap, GHIN-ready rounds)

Players in a casual game's group can now enter stroke scores in the app —
their own and their group-mates' (marker practice) — and a completed card
feeds a WHS handicap index, stored in a shape ready for a future USGA GHIN
API connection (GHIN is a closed API requiring USGA authorisation, so only
the adapter stub ships now).

- **Scorer** (`src/game-score.js`, new): `#/gscore/:gameId/:groupIdx` —
  per-hole stroke stepper for every player in the group, hole strip with
  per-hole entry counts, auto-advance to the group's first open hole.
  Follows the M Cup scorer's construction: no local scoring state, every
  tap is a path-scoped write (`games/{id}/scores/{playerId}/holes/{n}`,
  keyed by member id so regrouping never detaches a card) and the
  `onGameChanged` listener repaints. Permission: admin/marshal, the game's
  creator, yourself, or a member of the same group.
- **Store** (`src/store.js`): `saveGameScoreHole()` (+ `scoreAudit` push),
  `upsertRound`/`loadRounds` under `rounds/{ghinNumber}/{gameId}`,
  `saveUserHcp()`, `loadUserById()`. `saveGame()` now writes with a
  scores-sparing `update()` instead of a whole-record `set()`, so
  join/leave edits can no longer clobber a concurrent score tap.
- **Handicap** (`src/handicap.js`, new): WHS score differential
  `(113/slope) × (AGS − rating)`, best-8-of-20 index with the small-sample
  table (3–19 rounds), course handicap, and `roundFromGame()` building a
  GHIN-shaped round record. Computed fire-and-forget when a player's card
  completes; index cached on `users/{id}.hcpIndex`.
- **GHIN prep** (`src/ghin.js`, new): payload mapper + config stub only —
  wired to nothing until USGA credentials exist. Profile gains a validated
  7-8 digit GHIN number field (rounds are keyed by it) and an HCP tile.
- **Game page** (`src/app.js`): "⛳ Оноо оруулах" button on group cards
  (visible to anyone who may score in that group, not gated on start
  time), live gross/net standings card, optional course rating/slope/par
  fields on the create and edit forms.
- i18n: `gs*` keys in mn/en/kr; `database.rules.json` opens the new
  `rounds` path (games/users were already open).

## 2026-08-27 (Three formats: Stroke / Match play (1v1) / Ryder Cup)

The team M Cup system is now the **Ryder Cup** format (`format: 'ryder'`),
and a new plain **Match play** format (`format: 'match'`) joins it: 1v1
singles under Rule 3, no teams, no sessions, no 12/14 rules. All branching
goes through a new pure helper `tnKind(tn)` in `src/matchplay.js`
(`'stroke' | 'match' | 'ryder'`; legacy `'match'` records carrying
`mp.teams`/`mp.sessions` are recognised as Ryder Cup, so nothing saved
before the rename changes behaviour).

- **Wizard** (`src/tournament-wizard.js`): three type cards — ⛳ Цохилтын
  тоглолт / 🎯 Match play / 🏆 Ryder Cup — each match play card with a
  "Дүрэм харах" fold-out; Ryder asks the two team names, Match asks nothing
  (participants and pairs are built in the editor).
- **Rulebooks** (`src/mcup-rules.js`, new): the club's full M Cup document
  (Fourball, Foursomes odd/even tee, Singles, dormie / 4&3 / gimme,
  Score → Hole → Match → TEAM) for Ryder Cup, and a Rule 3 primer for
  Match play. Shown on the wizard's type step and the tournament's
  Мэдээлэл tab; a "📖 Форматын дүрэм" button under the Match Center jumps
  there.
- **Editor** (`src/matchplay-admin.js`): singles mode — one Оролцогчид
  member picker instead of team boxes, a flat sessionless match list with
  one player per side (format `SINGLES` automatic), and a warning when both
  sides are the same player. Saving never writes `mp/teams` or
  `mp/sessions` for singles, so a Match tournament can't drift into
  looking like a team one.
- **Board** (`src/matchplay-view.js`): singles shows a player standings
  table (P / W-L-H / Pts) instead of the team scoreboard and session
  breakdown; cards and the detail legend lead with player names ("Бат
  2 UP"). The scorer keypad and its legend do the same
  (`src/matchplay-score.js`).
- **Push** (`functions/index.js`): a finished singles match is announced by
  the winner's name instead of a team short.
- i18n: `fmtMatch` → 'Match play', new `fmtRyder`; the demo tournament is
  `format: 'ryder'` now. Tests grew to 54 (tnKind table + singles render).

## 2026-08-27 (M Cup — players score their own matches, corrections need consent, and creation grows a wizard)

Four connected changes, modelled on how Squabbit runs its tournaments and on
what match play actually needs.

**Creation is a wizard now** (`src/tournament-wizard.js`): name → type (two
cards, Цохилтын тоглолт / Багийн тулаан — Scramble left the picker, legacy
records still display) → dates & venue → the chosen type's own settings →
summary and create. Match play is never asked for PAR, rounds, a cut or a
scoring sheet — those are stroke play concepts; it asks for the two team
names instead and opens straight into its editor. The row editor got the
same discipline: a match tournament's editor hides the stroke fields, its
row hides Sync/Excel and the sheet-analysis panel, and switching type in the
editor swaps the visible fields without losing what was typed.

**Rosters are members, not names.** The team roster is picked from the app's
member list (same picker pattern as scorer assignment); a roster entry is
keyed by the member's userId, which is what makes the next change possible.
Legacy name-only entries keep working. Removing a fielded player warns
before it empties their match pick.

**Players score their own match.** `canScore` now recognises a fielded
member, and their own match's card on the Match Center grows an "Оноо
оруулах" button. Officials and per-match assigned scorers keep their access.

**Corrections need the enterer's consent.** Every hole write records who
entered it (`holeMeta/{n}`). Changing a hole somebody else entered files a
proposal (`pending/{n}`, ⏳ on the strip) instead of overwriting; the
original enterer sees it at the top of their scoring screen with
Зөвшөөрөх / Татгалзах, and only their approval (or an official's) applies
it — ownership then passes to the proposer. Your own entries, unowned legacy
holes and officials write straight through. The decision lives in the engine
as pure `holeChangeAction` / `canResolveHoleChange` with tests (51 total).
`holes` stays canonical, so nothing downstream — settling, points, the
board — changed at all.

## 2026-08-27 (M Cup — team logos instead of the colour picker)

The team editor's colour picker gave way to a logo upload. Any picked image
is shrunk in the browser to a 96px badge and stored as a data URI inside the
tournament record — a few KB, so no storage bucket, no storage rules, no
second fetch; the existing per-field team save carries it. Wherever a team
mark is drawn — the scoreboard, match cards, the detail modal, the stats
panel, pair records, the scorer screen header — the logo now renders, with
the old colour dot as the fallback for teams that have none. Colours
themselves stay stored and keep painting the accent bars, hole cells and
scorer keypad, so nothing built on them regressed.

A logo is only ever accepted as an image data URI (checked by the same
regex at every render site — that is the XSS boundary), and the demo teams
carry tiny inline SVG monograms so the rendering can be reviewed on a
preview build without uploading anything.

## 2026-08-27 (M Cup phase 2 — pushes when matches finish, player stats, the archive)

**Pushes.** A member taps "Мэдэгдэл авах" on the Match Center (subscription
in `tnSubs/{tnId}/{userId}`, open like the rest of the member data). A new
Cloud Function, `mcupMatchFinished`, watches hole writes, re-settles the
match server-side (a compact copy of settleMatch — the client bundle cannot
be imported into functions, so the comment marks the twin), and writes one
record per subscriber into the existing `/notifications` pipeline, whose
sender gained an `mcup` branch: ready-made title/body, link to the
tournament. The title carries the result ("Match №7 — ALTAI 4 & 3"); when
that was the last undecided match, the body carries the tournament's final
score instead of burying it. What was last announced is recorded in
`mp/notified/{matchId}` — a correction that CHANGES a final result announces
again, a same-result recompletion stays silent. The bell list renders `mcup`
entries with their own text and a tournament link, grouped per tournament so
24 finishes don't stack 24 rows. Needs `firebase deploy --only
functions,database` once.

**Player statistics (spec §25).** `playerStats()` and `pairStats()` in the
engine — completed matches only, each player carrying their side's match
points — with three regression tests, including slot order not splitting a
pair. The Match Center shows them in a collapsed panel (score and matches
stay the headline per §22): per team Played / W-L-H / Pts sorted by points,
pair records under. A live repaint no longer snaps the panel shut if the
viewer had it open.

**The archive.** Below the board, finished match play tournaments list with
their derived final scores, newest first, each linking to its own Match
Center. `tournamentComplete()` (never vacuously true on an empty setup) is
the gate, so the archive grows by itself as tournaments finish.

## 2026-08-27 (M Cup match play — the scoreboard stops taking writes from strangers)

Until now the database accepted a tournament write from anyone who could
reach it — the role checks lived in the UI alone, which is the app's general
model but a poor fit for a public live scoreboard. Now every browser signs in
to Firebase anonymously (the app's own member sign-in is untouched) and the
rules only accept writes under `tournaments/` from device uids allowlisted in
`mpDevices`. The registry is managed from a card at the top of Admin →
Тэмцээн: the first claim on an empty registry bootstraps that device as
admin; scorers request access from the banner the scoring screen shows an
unapproved device — before the first tap on the course, not as a failed write
at hole one — and the admin approves, promotes, or revokes each device. The
last admin device cannot be revoked, so the registry cannot lock itself out.
Requests can only be filed by a device for itself, and only admin devices
touch the registry (server-enforced both).

Two console steps turn it on: enable the Anonymous sign-in provider, then
`firebase deploy --only database`. Until both happen, nothing is gated — the
card and banner stay hidden and the app behaves exactly as before, so this
ships safely ahead of the console work. Approval is per device and coarse
(any approved device may write any tournament); per-match scorer enforcement
remains UI-level until the full Firebase Auth migration. All spelled out in
docs/mcup-match-play.md.

## 2026-08-27 (a tournament board needs no account, and deploys stop hiding for an hour)

A tournament board is a public scoreboard — spec §1's viewer "opens UB Golf
and just sees it" — but the router sent every signed-out visitor to the login
card, so a shared M Cup link demanded an account before showing a score. Now
`#/tournament/…` renders for guests: the board, the match cards, the detail
modal, all read-only. Guests get a Нэвтрэх button in the header on those
pages, and the home route shows the sign-in card with the tournament strip
above it, so a visitor landing on the site sees the live team score first and
the way in second. Everything else — games, orders, member lists, admin, and
the scorer screen — still requires signing in, and the strip rebuilds when
identity changes, guests counting as an identity of their own. Verified in a
browser with no stored user: board and detail render, the scorer route
bounces to the sign-in card, the strip links to the board.

Separately, the reason "deploy went out, phones still show the old app" kept
happening: firebase.json gave `no-cache` to `/index.html`, but hash routing
means browsers request `/` — which matched no header rule and got the CDN
default of an hour. `/` now carries the same `no-cache, must-revalidate`, so
the next visit after any deploy picks up the new version at once.

The whole flow was driven end to end in a real browser against a local
preview build: the Match Center (dark and light, mobile and desktop), the
match detail modal, the home strip, and the scorer screen — where tapping
ALTAI took the demo fourball 2 UP → 3 UP → 4 UP → 5 & 4 with the keypad
withdrawing itself, Undo brought it back to 4 UP, and correcting hole 6
re-settled the match to 6 & 5. One gap found: the scorer screen was the only
piece of the feature the sample tournament did not reach — it read straight
from the database, so a reviewer on a preview channel had nothing to try.

`renderScorerPage` now takes the demo the same way the tournament page does
(localhost and preview hosts only): taps land on a local copy, nothing is
written anywhere, the screen carries the same "sample data" note, and a
reload resets it.

## 2026-08-27 (M Cup match play — what an adversarial read of the branch found)

An independent review of the whole feature turned up three ways it could lose
or misreport a result. Each is fixed with a regression test (46 total).

**A finished match with a stale suspension scored nothing.** `matchState()`
checked the suspension flag before asking whether the holes had already
decided the match, and `matchPoints()` only pays a COMPLETED match. Suspend at
dusk, resume next morning, keep tapping without pressing Resume — the match
closes out, sits under LIVE forever, and its point never reaches the
scoreboard. The holes now settle the state first; a suspension only holds a
match that is genuinely unfinished.

**Saving the setup could resurrect deleted scores.** The merge took the
scorer's fields from the live record only when the live record *had* them, so
absence never propagated: a hole the scorer had just undone, or a suspension
they had just cleared, came back from the draft's snapshot — the second of
those combining with the bug above to silently delete a match's point.
Scorer-owned fields (`holes`, `stateOverride`) are now never written by this
editor at all. Two more in the same code: `mp/matches` and `mp/sessions` were
replaced wholesale, deleting anything another admin had created since the
draft was cloned, and deletions were inferred from absence rather than
recorded — both now write one key per record, from an explicit record of what
this editor removed. Drafts are also dropped when the editor closes, so an
hour-old snapshot cannot come back to overwrite newer work.

**Undo could void a whole match.** The handler settled from the match as it
was when the buttons were wired, so with a second scorer on the same match it
could clear a hole that was no longer the last one — and since the engine
treats a gap as the end of play, every hole after it stopped counting. Taps
now read the match as it stands at that moment.

Also fixed: the scorer screen told you to pick a hole to correct on a
completed match and then did nothing (the keypad was gated on the match being
unfinished); the screen gave up with "tournament not found" when opened
offline, where it should wait for the listener; a session switched to a
smaller format stranded players in slots nothing rendered; `lineupIssues()`
waved through an unrecognized format entirely, mis-attributed a wrong-team
player's place, and described two slots of one match as "plays twice in one
session"; `settleMatch()` never finished if `totalHoles` arrived as a string;
upcoming cards read "AS" before anyone had teed off; suspended matches were
counted under the LIVE heading; a match with no session held points that no
row showed; the Match Center tab needed a reload to appear when the first
match arrived; and an open match detail was a frozen snapshot.

The review found no XSS or escaping gaps, no missing i18n keys, and no arity
or runtime-throw problems.

## 2026-08-27 (M Cup match play — a sample tournament to review it against)

`src/matchplay-demo.js` (new) is an M Cup shaped like the real one: both teams
at 14, three sessions (foursomes finished, fourball running, singles still to
tee off), 24 matches covering every state the tournament can produce — a
3 & 2 close-out, a 1 UP decided on the last green, a halved match, a dormie,
a suspension, and one just teed off. `#/tournament/mcup-demo` opens it, and
with no real tournament to feature it also takes the home strip so the
team-score row can be reviewed; the stroke play sample is unchanged at
`#/tournament/demo`. Confined to localhost and preview channels by the same
`tnDemoAllowed()` gate as the existing sample.

It doubles as a fixture: four more tests (38 total) assert the sample passes
its own lineup rules in every session, fields all 14 players per team, covers
all four states, and renders the board — including the spec's own example
card, ALTAI 2 UP thru 11. A careless edit to the sample fails there rather
than on a reviewer's screen.

Also fixed: correcting an earlier hole left the scorer's screen on that hole,
because `viewHole` was cleared after the database listener had already
repainted with it still set.

## 2026-08-27 (M Cup match play — suspension, render tests, docs, phase 5 of 5)

`SUSPENDED` was readable but unreachable: `matchState()` honoured it and
nothing could ever set it. The scorer screen now has a suspend/resume button
(weather and darkness being the usual reasons) writing through
`setTnMatchSuspended()`, audited like a hole entry. It is the one match state
a human sets rather than the holes deriving, so resuming simply clears it.

Render smoke tests (`scripts/test-matchplay-render.mjs`, 11 cases, 34 total)
push a full M Cup-shaped tournament — two teams, two sessions, a match in
every state — through the Match Center and check the HTML for what a
spectator must be able to read: both team names and their derived points, the
running session, a card per match, `ALTAI 2 UP` with `Thru 11` on the live
one, `3 & 2` on the closed-out one, a tee time on the upcoming one, group
order, the session breakdown, and that a player name containing a tag is
escaped rather than rendered. They catch template crashes and silently empty
sections the pure engine tests cannot see.

`docs/mcup-match-play.md` documents the feature for whoever runs the
tournament and whoever maintains it next — setup, the scorer flow, the data
model, why halved holes store `'h'` rather than null, and the scorer-access
limitation, which is now also a backlog item. Dropped `mpScorerHint`, an i18n
key nothing used.

## 2026-08-27 (M Cup match play — the public Live Match Center, phase 4 of 5)

`src/matchplay-view.js` (new) is what a spectator opens: the team scoreboard
(ALTAI 8.5 — 7.5 WELLCOM) with the running session under it, then match cards
grouped LIVE → FINAL → UPCOMING, then the session-by-session breakdown. Each
card answers the spec's two-second question on one line — who leads and by how
much, and how far the match has got: THRU before the off becomes the tee time
instead. Tapping a card opens the hole-by-hole detail (A / W / – across 18,
with the running status behind it). Every status line names its team, so
nothing depends on colour alone.

The tournament page grows a Match Center tab, first and selected by default
when the tournament's format is 'match' and it has matches; a match play
tournament with no stroke entries drops the leaderboard tab entirely rather
than showing an empty board. On the home strip a match play tournament shows
the team score, the live match count and the session in place of the player
list — the strip's job there is "who is winning", not "where am I".

Live updates need no new machinery: the page's existing RTDB listener already
repaints the board on every change, so a scorer's tap reaches every spectator
without the polling the spec allowed as a fallback (§20).

Tests: 8 more cases (23 total) covering which session a viewer is shown —
including a suspended match holding its session — and what the strip
summarizes.

## 2026-08-27 (M Cup match play — the scorer screen, phase 3 of 5)

`#/score/:tnId/:matchId` (`src/matchplay-score.js`, new) is the on-course
screen: three big buttons — team A, HALVED, team B — under the match's current
status, sized for a thumb and labelled with team names rather than colour
alone (spec §23). The hole advances by itself after each tap, UNDO clears the
last hole entered, and the 18-hole strip below doubles as the correction
affordance: tapping a played hole edits it, and the engine re-settles
everything after it (spec §13).

The screen holds no scoring state of its own — every tap writes the hole and
the RTDB listener paints what came back. Two scorers on the same match
therefore cannot diverge, and offline it still feels instant because RTDB
answers its own listener from the pending write before the network sees it.
`saveTnMatchHole()` no longer lets the audit read block the write for the same
reason. Admins assign scorers per match from a member picker in the setup
section (spec §14), and each match row links straight to its scorer screen.

Access is currently enforced in the UI only: admins and marshals score any
match, others only where assigned. Server-side enforcement is not possible as
things stand — the app authenticates through a localStorage session rather
than Firebase Auth, so a database rule has no identity to check. Worth
deciding separately before the tournament; the assignment data the rule would
need is already stored.

## 2026-08-27 (M Cup match play — admin setup, phase 2 of 5)

The admin side of a match play tournament: `src/matchplay-admin.js` (new)
renders a setup section inside the existing tournament editor whenever the
tournament's format is 'match' — teams (name, short name, color), a roster
textarea per team (one name per line, reconciled by name so an unchanged
player keeps their id and their match assignments), sessions (day, number,
FOURSOMES/FOURBALL/SINGLES, start time) and matches (number, tee time, player
selects sized by the session's format). The lineup panel runs the engine's
validation live — duplicate players, 12-per-team-per-session, wrong-team and
off-roster picks — and the participation indicator shows n/14 per team with
the unplayed names.

Editing happens on a local draft, so the admin tab re-rendering never loses
keystrokes; the save button writes only the mp/* subtrees and merges hole
results, scorer assignments and suspensions from a fresh read first, so
saving the setup can never erase what a scorer entered meanwhile. For the
same reason the base tournament form's save switched from a whole-record set
to a partial update. Creating a match-format tournament now opens straight
into its editor. Deleting a session or match that already carries scores
asks twice as loudly.

## 2026-08-27 (M Cup match play — the scoring engine, phase 1 of 5)

Groundwork for the M Cup Live Match Center (Ryder Cup-style team match play),
integrated into the existing tournament model rather than built beside it: the
`format` field a tournament already carries becomes the switch, and a
match-play tournament keeps everything else — dates, status, the strip — as is.

`src/matchplay.js` (new) is the whole rulebook as pure functions, mirroring how
`tournament-sheet.js` keeps the stroke play ranking testable without a browser.
Hole results are the ONLY stored scoring fact (`'a' | 'b' | 'h'` per hole —
halved needs a real sentinel because RTDB deletes nulls); status lines
(AS / 2 UP), dormie, close-outs (4 & 3), match states, points (1 / ½ / 0), team
and session totals, the hole-by-hole timeline, lineup validation (12 unique
players per team per session, no double-booking, roster/side checks) and the
14-player participation indicator are all derived, so a correction to any hole
re-settles everything downstream by itself. The replay walks holes strictly in
order, stops at a gap or a close-out — a stray entry past either can never
change a result, and undoing the hole that caused a close-out brings later
entries back into play.

`src/store.js` gains `updateTournament()` (partial update — `saveTournament()`
sets the whole record, which would clobber a scorer's concurrent write) and
`saveTnMatchHole()`: one scorer tap or its undo, with an audit entry (who,
when, what it replaced) pushed alongside every write. RTDB queues writes while
offline, which is what the on-course dead spots need.

Tests: `npm run test:mp` (node's built-in runner, no new dependency) — 15
cases walking the spec's own examples. Nothing is wired into the UI yet; the
admin setup screens, scorer interface and the public Live Match Center are the
next phases.

The organisers asked whether the app's cut updates their sheet. It does not —
the data only travels `Sheet → App`, so their Position column and the PDF they
print from it go on numbering cut players 51, 52, 53. The cut can be computed in
the sheet instead, and the app already honours a `CUT` in the Status column, but
the two did not compose: `cutSet()` skipped withdrawals when it ranked the field
and not sheet-supplied cuts, so such a player still held a place and one extra
player was dropped. Measured on six players cutting to three, with one marked
`CUT` in the sheet: two made it instead of three. Anyone the sheet has already
taken out now frees their place, exactly as a withdrawal does.

The guidance also lost its helper columns. The scorers ran the three formulas
against their own workbook and did not want the extra columns, which was fair —
they were never needed. The doc now leads with the true answer, that nothing has
to be added to the sheet at all because the app derives the cut itself, and
offers a single-cell alternative for anyone who wants the printed PDF to say CUT
too: a wrapper around their existing `Position` formula, no new columns, the
rank folded into one `SUMPRODUCT`. Simulated against the real 76-player field it
cuts exactly the same 17 players the app does, and marking the leader `WD` drops
that to 16 with the 51st promoted.

`docs/tournament-cut.md` writes the whole thing down for the scorers: what has to
be typed (WD and DQ, always — no formula can tell "withdrew" from "not entered
yet") and what never does (CUT), the app's two settings, and the three
spreadsheet formulas that make the sheet agree with the app. Also why a filter on
the sheet cannot do this: the app reads the gviz CSV, which returns cells rather
than anybody's view, and a filter cannot express "promote the 51st when a top-50
player withdraws" — that is a re-rank.

Checked against the organisers' Day-2 sheet again: 76 players, 0 mismatches,
every earlier cut/tie/promotion case still passing, and the spreadsheet formula
cuts exactly the same 17 players the app does.

## 2026-08-21 (the cut, and what WD/DQ do to it)

A four-day tournament cuts the field after Day 2, and the board had no notion of
it. That was about to break the standings outright: a player cut on two rounds
keeps a two-round total, so the moment Day 3 scores landed a missed-cut +58 would
have sorted above a +75 who actually played.

Three tiers now, not two. Players with a standing rank as before; **CUT** keeps
the total and the round scores it was cut on but holds no position; **WD/DQ**
keep nothing. Each sorts below the one before it, and positions are numbered over
the players still in the tournament only — so a cut player who happens to share a
total can no longer turn somebody's position into a tie.

The cut is derived, never stored: `cutSet()` ranks the field on the rounds before
the cut, skips anyone withdrawn or disqualified, and drops everyone past the cut
size except those level with the last player inside it ("top 50 and ties").
Because the retired are skipped every time it runs, a player who makes the cut
and then withdraws frees their place and the next player is pulled in on the
spot — the organisers' promotion rule, with no history to keep. The cut only
bites once the following round is under way, so the day's own standings still
show the whole field, with a marked line where the cut currently falls.

Two admin fields drive it, both optional: the round the cut follows, and how many
advance. Blank means no cut.

The ranking moved to `tournament-sheet.js` (`activeRound`, `cutSet`,
`rankEntries`) so it is pure and can be checked without a browser; `app.js` keeps
the movement arrows, which need the rendered list.

Sheets also carry the status in the day the player stopped — "Day 2: WD" — as
often as in a Status column, and only the column was read. Either now works.

Checked against the organisers' hand-made Day-2 result sheet, 76 players: the
standings reproduce it exactly, ties and all nine WD/DQ rows included, with
nobody cut while Day 3 is empty. With Day 3 opened for the qualifiers, the 17
players from 51 down read CUT, sort below every ranked player and keep their
totals; a player level with 50th survives; and marking a qualifier WD — or DQ —
promotes the player who was 51st.

## 2026-08-21 (the round chips ride on the player's own line)

The R1..R4 chips sat on a second line under the name, which doubled the row
height and broke the table's scan. They now sit between the name and the total,
on the player's own line, in a track that sizes itself to however many rounds
have been played. On a phone the other columns give width back to make room —
position, total and thru tighten and the chips drop a size.

Four chips plus a name still do not fit a 390px phone, so past two rounds the
chips fall back to a second line on narrow screens only; every wider screen
stays single-line at four rounds. A withdrawn player keeps an empty chip cell
rather than none, or the total and thru columns would slide left on that row.

Measured at 390px and 700px, both themes: two rounds are single-line at both
widths (row height 61px, was 61/91); four rounds are single-line at 700px and
wrap only on the phone; nothing overflows horizontally; the withdrawn row's
total and thru land on the same pixel column as every other row.

## 2026-08-21 (a link with a gid names its own tab; the tab field steps aside)

The R1–R4 change shipped and the board still showed one round. The code was
live; the record was not. `sheetTab` on the live tournament read `"Scoring"`
again — the 2-day tab, where Day 2 is empty — a few minutes after being
cleared. Clearing it by hand cannot stick: any page still holding the old
record writes the old value back on its next sync.

So the rule is now in the code rather than in the data. A link carrying a gid
already names its tab and is the most recent thing the admin pointed at, so it
wins outright: the tab field is only read when the link has no gid, on the live
read and on sync alike, and a sync against a gid link clears any stored name.
A stale name is now ignored rather than obeyed, which makes the record
self-healing. The admin field says when it applies.

Measured against the live workbook, all four combinations: stale name + gid
link → 4 rounds, 2 played (was 2 rounds, 1 played — the reported bug); no name
+ gid link → the same; name + link without a gid → that named tab, so a
gid-less link can still be steered; neither → the probe's default.

## 2026-08-21 (every played round on the board, not just the current one)

The leaderboard had a single round column, so a four-day tournament showed R4
and hid R1–R3 — a player could not see how the days added up to the total.

Every round anybody has posted a score in now gets its own R1..R4 value. Four
score columns plus a name do not fit a 390px phone (measured: the columns alone
want 470px), so from the second round on the rounds move to their own line
under the name as chips and the R column drops out; the round being played
carries the gold outline. A one-round tournament is untouched — same table,
same single R1 column. A withdrawn player, who has no round scores, gets no
chip line rather than a row of dashes.

Checked in the browser at 390px in both themes: R1 R2 R3 R4 on one line, no
horizontal overflow, the own-position row still highlighted.

## 2026-08-21 (a saved tab name no longer outranks a freshly pasted link)

Pointing the tournament at the 4-day tab did nothing: the board kept showing
R1. The link had been updated to the right tab's gid, but `sheetTab` still held
`"Scoring"` — written automatically by an earlier sync — and a named tab is
tried before the link's gid, so the app kept reading the 2-day tab where Day 2
is empty.

Sync now persists the tab that answered only when the admin actually named one
(so a typo still self-corrects) or when the link carries no gid to steer by.
A name saved on an earlier sync can no longer silently override a link the
admin has just changed.

Measured on the live workbook: `sheetTab="Scoring"` → 2 rounds, shows R1;
`sheetTab` blank with the link's gid → 4 rounds, shows R2.

Existing records still carry the stale name, so it has to be cleared once in
the admin form.

## 2026-08-21 (round follows the scores; strip paints before the sheet answers)

**The displayed round is now derived from the data.** `currentRound` had to be
bumped by hand each morning or the board kept saying "R1" while round three was
on the course — it drove the strip's round chip and which round the
leaderboard's last column showed. `tnActiveRound()` takes the highest round
anybody has posted a score in, and falls back to `currentRound` only before
play starts. Verified against the live 4-day tab: shows R2 today, and R3/R4 as
those days land, with `currentRound` left at 1. The admin field is relabelled
"Эхлэх тойрог (оноогоор автоматаар)" since it is now a starting value.

**The strip no longer waits for the linked sheet before painting.**
`renderTournamentStrip()` awaited `tnWithLiveEntries()` before writing any
markup, so on a slow or unreachable connection the top of home sat blank for as
long as the fetch took to fail — through every probed tab. It now paints the
stored snapshot immediately and repaints when the live read lands. Measured
with Google unreachable: previously blank after 12s, now populated in 2.5s.

Both verified in a browser against the built app; the leaderboard, own-position
banner and movement arrows are unchanged.

## 2026-08-21 (read a 4-day scoring tab; accept a Drive link)

Two blockers found on the new MNAOC workbook, both in the parser.

**A merged title cost us the player column.** gviz folds a spreadsheet's title
row into the first column's label, so that cell is a sentence, not a column
name. The 4-day sheet's title reads *"Enter Day 2–4 strokes only in yellow
cells"* — `classify()` matched "Day 2" in it and filed the **player** column as
a round-2 score column, leaving no name column at all (`no-player-column`, zero
entries). A long cell that names the player column is now taken as the player
column before the round/hole patterns are tried. The old workbook's title had
no "Day N" in it, which is why this only surfaced now.

**A sheet opened from Drive gives a `/file/d/<id>/view` URL**, not a
`/spreadsheets/` one, and `parseSheetUrl()` returned null for it — the second
tournament could not sync at all. `/file/d/<id>`, `?id=<id>` and a bare id are
all accepted now; the id works against the same endpoints either way.

Verified against the live file: `Scoring 4 Days` reads 76 players over **4
rounds** with every round's gross, to-par and hole columns mapped; the original
workbook still reads 2 rounds with Day 2 in progress; wrong-tab recovery, the
Mongolian-header cases and the 50/76 member matching all unchanged.

Note for operators: the tab auto-probe tries `Scoring` before `Scoring 4 Days`,
so a 4-day tournament must name its tab explicitly in the admin form.

## 2026-08-21 (fix: an uploaded file was ignored; show which column fed which field)

### Uploading an Excel file appeared to do nothing

A tournament with a `sheetUrl` had its board overlaid from the linked Google
Sheet on **every** render, so an uploaded file was written to RTDB and then
immediately painted over. The upload looked like it had failed.

The active source is now explicit. `entriesSource` is set to `'file'` on
upload and `'sheet'` on sync, and `tnWithLiveEntries()` skips the sheet overlay
while a file is active. The admin row says which source is feeding the board
and, when a file overrides a still-linked sheet, spells out that pressing Sync
switches back. The cached sheet read is dropped on upload so nothing stale
survives.

### "Which column did this come from?"

The import summary reported categories ("player, total, thru") but not the
column each one was actually read from, so there was no way to check a mapping
before it reached the leaderboard. `analyzeSheet()` now returns the matched
header text per field instead of a boolean, and the admin panel renders it as a
mapping:

```
Тоглогч  ← Player        R1 Нийт   ← D1 To Par
Нийт     ← To Par        R1 Цохилт ← Day 1
Цохилт   ← Total         R2 Цохилт ← Day 2
Нүх      ← Thru
Байр     ← Position
Төлөв    ← Status
```

Records written before this stored booleans; the renderer treats only strings
as column names, so old entries degrade to no mapping rather than breaking.

Long labels keep their **tail**, not their head: gviz merges a spreadsheet's
title row into the header cell, which puts the real column name at the end — a
head-first cap dropped the word "Player" entirely from the MNAOC sheet.

Verified by uploading the real MNAOC workbook through the admin button in a
browser: source flips to Файл with the override note, and the mapping lists all
nine columns.

## 2026-08-21 (make tournament editing findable)

Editing a tournament already worked, but the only way in was clicking the
tournament's **name** — the action row offered Дэлгэрэнгүй / Sync / Excel /
Устгах and nothing that said "edit", so the feature read as missing.

- The row now leads with a **Засах** button (pencil icon) that opens the same
  inline editor and flips to **Хаах** while it is open. Clicking the name still
  works; both share one handler.
- Opening the editor scrolls it into view. The form renders below the row's
  actions, so on a list of several tournaments it could land off screen — and a
  button that appears to scroll nothing reads as a dead button.
- New `tnEdit` / `tnClose` keys in MN/EN/KR rather than reusing the
  menu-specific `editMenuItem`.

Verified in a browser against the built app: the action row reads Засах ·
Дэлгэрэнгүй · Sync · Excel · Устгах; opening prefills every field from the
record; changing the name, format and current round and pressing Хадгалах
saves and re-renders the row with the new title.

## 2026-08-21 (drop circles from the leaderboard; match players to members by name)

### Circles removed

The "Миний тойрог" filter, the club sub-label on each row and the club column
detection are gone end to end — parser, entry shape, UI, i18n and the chip-row
CSS. The MNAOC sheet has no such column and the filter had nothing to filter
on. `.tn-club` became `.tn-sub` since it now only carries the "Та" tag.

### A leaderboard name now finds its member

Scoring sheets write **"Given Surname"** while the app stores **"Surname
Given"**, so the old exact-string check in `tnIsMe()` never matched anybody —
the own-position banner and the highlighted row were dead code for every real
tournament. Matching now compares **sorted token sets** after normalizing case,
dots, hyphens and accents, which makes the name order irrelevant.

- One token may differ by a single character (Biligsaikhan / Bilegsaikhan);
  every other token must be exact. Two slips are rejected: handing a member
  somebody else's score is worse than showing them nothing.
- A single-token name never matches — too weak to identify anyone.
- Measured against the live data: **50 of 76** sheet entries resolve to a UB
  Golf member, **0 ambiguous** (no entry matches two different members). The
  26 that don't match are competitors who aren't app members — MNAOC is a
  national championship, not a club event.
- The comparison lives in `tournament-sheet.js` (pure, no DOM, no Firebase) as
  `nameKey` / `userNameKeys` / `nameMatches`, so it can be tested directly
  against real data; `app.js` keeps only the current-user glue.

### Your own line on the home strip

A member playing in the tournament now gets their own line **first** in the
strip — gold "ТА" chip, position, total, thru — with the leaders behind it.
It is the one thing horizontal scrolling could hide, and it is what a
competitor opens the app for. Members already inside the top five are
highlighted in place rather than shown twice.

**Fixed while doing this:** the strip is built once during `initApp()`, before
the router has resolved who is signed in, so `currentUser` was still null and
the member's line could never have appeared — for the demo or for real data.
`updateTournamentStripVisibility()` now rebuilds the strip when the signed-in
identity changes, reusing the cached tournament list rather than re-reading it.

## 2026-08-21 (fix: silent failures in the tournament admin, wrong-tab recovery)

Creating a tournament appeared to do nothing. Two causes, both fixed here; the
third is operational and is on the deploy side.

- **Failures were silent.** `/tournaments` writes are rejected because that
  rule sits in `database.rules.json` but was never deployed, and the rejected
  promise was not caught — which looks exactly like a dead button. Create,
  save, delete, sync and Excel import now route errors through
  `tnAdminError()`: a permission denial names the missing rules deploy and the
  command that fixes it, anything else shows its own message.
- **A denied READ read as "no tournaments yet."** The admin tab now shows a
  red banner with the same explanation instead of an empty-state.
- **A wrong tab name is no longer fatal.** `fetchSheet` used to give up when an
  explicitly named tab failed; it now tries that name first and falls back to
  the full probe. The tab that actually answered is written back, so a typo
  ("MTBogd" in the tab field) corrects itself on the first sync.

Still required to make this work against real data — nothing in the app can do
it, it needs the project owner's credentials:

```bash
firebase deploy --only database
```

Verified: `/tournaments.json` currently answers `Permission denied` while
`/news.json` and `/ranking.json` answer normally, which is the root rule having
expired (2026-06-03) and leaving un-ruled paths closed.

## 2026-08-21 (tournaments managed in-app: Google Sheet source, Excel import, movement arrows)

### The tournament is created and fed from the admin panel, not from the code

- **Admin → Тэмцээн** (new tab): create a tournament (name, venue, city, dates,
  rounds, current round, course par, format, status), edit it inline, delete
  it, and feed its leaderboard one of two ways —
  - **Google Sheet link** + optional tab name, with a **Sync** button, or
  - **Excel/CSV upload** (.xlsx/.xls/.csv), reusing the lazily-imported SheetJS
    chunk the ranking upload already pulls in.
  Status left blank means "derive from the dates".
- **What the importer understood is shown before it ships**: after a sync or an
  upload the row reports how many players and rounds were read, which columns
  were recognized (player, club, to-par, strokes, thru, position, status), and
  warns about what was missing — a sheet with no club column says so, because
  the "my circles" filter silently depends on it.

### Reading the sheet (option A: the sheet stays the source of truth)

New `src/tournament-sheet.js` — no DOM, no Firebase, unit-testable:

- Accepts any Sheets URL (or a bare id) and reads the **gviz CSV** endpoint,
  which Google serves with permissive CORS while the document is link-shared.
  Deliberately sent without a `headers` parameter: gviz's own header detection
  merges a title row into the column labels, which is what makes a column like
  "Day 1" resolvable at all.
- **Probes tabs**: the link a scorer has open usually points at a setup tab, so
  the URL's gid is tried first, then Scoring / Leaderboard / Live / Results /
  Хүснэгт / Оноо / Дүн, then the default sheet.
- **Column detection works in Cyrillic.** `\b` is defined over ASCII word
  characters and never fires next to a Cyrillic letter, so the matchers use
  Unicode letter/number boundaries — "Тойрог 1" resolves as round 1, a bare
  "Тойрог" as a circle.
- **Gross vs to-par is decided from the values, not the header**, per column and
  by median: an 18-hole gross sits far above anything to-par reaches. A round
  column holding 74 is strokes; one holding −2 is to-par.
- **Withdrawals hold no position**: WD/DQ/DNS/DNF/NC/RTD keep their strokes but
  their to-par is nulled, so a blanked cell can't be back-derived into a
  standing the scorer deliberately removed. They sort last and show the status
  where a position would be.
- Live reads are cached ~45s so the strip and the leaderboard share one
  request, refresh every 60s while a tournament is live, and fall back to the
  stored snapshot on any failure (sharing revoked, offline, Google down).

### Movement arrows

▲/▼ in the leaderboard, same vocabulary as the ranking page. **No stored
history**: each entry carries a per-round score, so ranking the field on the
rounds completed *before* the current one gives the "before" position. Arrows
appear by themselves once round two starts landing and reset when a new round
opens.

### Verified / not verified

Parser checked against the real MNAOC 2026 workbook (76 players, 2 rounds, 3
WD, top of the board and every column mapping); arrows, WD handling and the
admin tab checked in a browser against the built app. **The browser-side fetch
to Google could not be exercised here** — the build sandbox has no route to
docs.google.com at all — so the CORS headers were confirmed with curl instead.
The preview channel is where that last hop gets proven.

## 2026-08-21 (tournament strip on home + leaderboard page)

### A live tournament reads from the top of home, one tap from the full board

Two levels, modelled on how the tour apps do it but built from the existing
vocabulary — no new tokens, no new dependency.

- **Home strip** (`#tn-strip` in index.html, rendered by
  `renderTournamentStrip()`): a ~100px band on the card surface, full-bleed,
  **sticky directly under the header** — round chip + state (a pulsing dot
  while live), the tournament name, then the **top 5** players in a
  horizontally scrolling row (`T1 · avatar · name · НИЙТ −6 · ЯВЦ F`) with a
  fade at the right edge. Home route only; hidden in kiosk, when signed out,
  and when no tournament qualifies. Its sticky offset (`--tn-top`) is measured
  from the header rather than hard-coded, and re-measured on resize.
- **Leaderboard page** (`#/tournament/:id`): hero card (crest, state, name,
  venue, dates/format/rounds), Хүснэгт / Мэдээлэл tabs, player search, an
  "all players / my circles" filter, an own-position banner, and the full
  table — POS · player (+ club) · TOT · THRU · round — paged 20 at a time.
  Live-updates over `onTournamentChanged`, repainting the list alone while a
  search is in progress so the caret is never stolen.
- **Which tournament gets the strip**: live first, else the nearest upcoming
  within 14 days, else one that finished in the last 3 days (`tnFeatured()`).
  Status is an explicit field when set, otherwise derived from the dates.
- **Score colours follow golf reading, not app semantics**: under par is
  `--red`, level is muted, over par is ink. Positions are tie-aware (T1, T1, 3).
- Instead of a country flag the strip and table carry the player's **club /
  circle**, which is what this app actually knows about people.
- `src/store.js`: `loadTournaments`, `loadTournament`, `saveTournament`,
  `deleteTournament`, `onTournamentsChanged`, `onTournamentChanged` over
  RTDB `/tournaments/{id}`. Entries are denormalized onto the record (same
  shape `ranking` uses), so strip and page each need one read.
- `database.rules.json`: `tournaments` read/write, matching the sibling
  collections. **Not deployed** — run `firebase deploy --only database` before
  real tournament data can be read.
- **Demo data**: `TN_DEMO` renders only on localhost and Firebase preview
  channels (`tnDemoAllowed()` — preview hosts carry a `--` segment), so the UI
  can be reviewed before any record exists. It never renders on
  ubgolf.club or golfup-app.web.app, where no data simply means no strip.
- i18n keys in MN/EN/KR; component CSS in tokens-redesign.css (dark theme
  follows the tokens).

Not built yet, deliberately: admin CRUD for tournaments and score entry, tee
times / flights tabs, favouriting a player. The page reads; nothing writes.

## 2026-08-17 (weather forecast on home + game detail)

### Show course weather with zero friction for players

New `src/weather.js` module backed by Open-Meteo (no API key, no signup,
CORS-open) — players see weather with no permission prompts, no login, no
taps. One request per course per hour, cached in localStorage + memory;
cached data up to 6h old is served silently when offline, and every failure
path just hides the weather UI (no toasts/errors).

- Home: compact `.wx-strip` under the greeting — current temp, condition,
  day high/low, rain chance pill (only when > 20%). Coordinates come from
  the user's next game's course, else the default course. A same-height
  skeleton prevents layout shift while loading.
- Game detail: `.wx-game` block (styled like the description callout) under
  the date/time meta — forecast for the game's date at tee-time hour: temp,
  feels-like, condition, day high/low, wind (m/s), rain %. Advisory pills
  appear only past thresholds: wind ≥ 8 m/s, rain ≥ 60%, temp ≤ 0°.
  Hidden entirely for past games and games beyond the 16-day forecast range.
- 10 new stroke icons (`wx-*`) in the existing icon style; weather i18n keys
  in MN/EN/KR; component CSS in tokens-redesign.css (dark theme via tokens).
- Course coordinates live in `COURSE_GEO` (src/weather.js). Sky Resort is
  exact (47.880971, 107.042176); Chinggis Khaan is still approximate —
  swap in the exact Google Maps value there when available.
- index.html: preconnect to api.open-meteo.com.

## 2026-07-01 (news image upload)

### Admin news images can now be uploaded, not just linked by URL

Mirrors the sponsor banner upload: an "Зураг оруулах" button + file input
next to the news image URL field in the admin news add/edit form. Reuses
the existing `fileToWideImageDataURL` helper (proportional resize, no crop
— matches how news cards already render via `background-size:cover`) and
the existing URL/preview/save flow unchanged; the uploaded file just
becomes the value of the `news-image` field.

## 2026-07-01 (show MTBogd's real member/guest price on the booking)

### Surface the actual price MTBogd charges, not just the pre-match slot listing

`GET /tee-times` (used while picking a slot in the create form) has no
phone/member parameter — it shows one generic price for every slot, before
any member match happens. So the "300K₮" shown at slot-selection time can be
wrong: if the creator doesn't actually match a club membership, MTBogd may
charge the guest rate instead (e.g. 380K₮) once the booking is confirmed
with their phone. There's no way to preview the correct rate *before*
booking (the API doesn't support a phone-aware quote) — but the real number
becomes knowable immediately *after* `confirmBooking` sends the phone.

- Game detail (creator view only) now shows "MTBogd-ийн бодит үнэ" under the
  booking code, sourced live from `mtbogd.getQpayStatus(bookingId).amount` —
  the same call already used to detect payment — labeled "(гишүүний үнэ)" /
  "(зочны үнэ)" from `customerType`. Shows a loading state until it resolves;
  if already paid, reads the stored `game.paidAmount` instead of re-fetching.
  New i18n keys (bookRealPrice/bookPriceChecking/bookPriceMember/
  bookPriceGuest, MN/EN/KR).

## 2026-07-01 (remaining green notification accents)

### Replace leftover pre-redesign green on toasts/alert banners with navy/gold

A few notification-style elements still used the old bright green from
before the redesign — either through the shared `--green-bright` token
(`.toast-success`) or literal hex colors that bypassed the token system
entirely (tee-time confirmation banners, the order-completed banner, the
kitchen new-order alert). Fixed all of them to the brand's navy/gold
language; left alone `.status-open`/`.order-chip.done` (already
deliberately tuned green per theme) and the persistent invite/delivery
status badges, since those are categorical labels, not notifications.

- `.toast-success` (tokens-redesign.css): navy background + bold gold text
  (was `--green-bright`) — now distinct from `.toast-info` (navy + cream)
  and `.toast-warning` (gold + navy).
- Tee-time slot-selected confirmation banners (create form + book-teetime
  modal): green rgba/border → `rgba(var(--primary-rgb),0.12)` + gold border.
- Order-detail "completed" banner: green rgba tint → same `--primary-rgb`
  based gold tint (border/text were already gold, so the background now
  matches instead of clashing).
- Kitchen new-order alert banner: solid green → gold background + navy
  text/close button, matching the toast-warning treatment.
- `.food-cart-pill`'s dead `--primary-rgb` fallback (style.css) updated
  from an old green default to the current gold rgb (cosmetic, inert).

## 2026-07-01 (MTBogd member match for later joiners)

### Send joining players' phone numbers to MTBogd so they can be matched to club membership

MTBogd's member-match only ever ran once, against the original booker's
phone at booking creation. Players who joined a game afterwards via
UBGolf's "Нэгдэх" flow were synced to MTBogd (`PATCH .../bookings/:id/players`)
by name only — no phone was ever sent, so they could never be matched to
a club membership (always stayed "guest"). MTBogd has now added optional
per-player `phone` support to that endpoint (backward-compatible with the
old name-only array).

- `syncBookingPlayers(game)` now includes each player's phone (from
  `allUsersMap`) when known: `{ name, phone }`; players with no phone on
  file keep the old `{ name }` shape (per MTBogd's spec, not an empty
  string). No change needed to `functions/index.js` — the Cloud Function
  proxy already forwards the `players` array as-is.

## 2026-07-01 (sponsor banner upload)

### Admin sponsor banner can now be uploaded, not just linked by URL

Mirrors the profile avatar upload added earlier: an "Зураг оруулах" button +
file input next to the sponsor image URL field in the admin news/sponsor
tab. Reuses the existing URL field, preview, drag-to-position and save flow
unchanged — the uploaded file just becomes the value of that field.

- New `fileToWideImageDataURL(file, maxWidth=1200)` helper — scales an image
  down to fit `maxWidth` (aspect ratio preserved, no cropping, unlike the
  square avatar helper) and returns a JPEG data-URL.
- On upload, `sp-image`'s value is set to the data-URL, drag position resets
  to center, and the existing preview/drag-to-position code picks it up
  exactly as if a URL had been pasted in.

## 2026-07-01 (join payment page fix)

### Drop the invented per-player price estimate on the join-pay page

MTBogd bills a flat rate per booked slot — it isn't split per player — so
dividing the total by `groupSize` and labeling it an "estimate" was made-up
math, not a real number from MTBogd. The join-pay page (`#/join-pay/:gameId`)
now shows only `Нийт дүн` (the real total from `mtbogd.getQpayStatus`);
removed the per-player row and the now-unused `joinPayPerPlayer` i18n key.

## 2026-07-01 (join payment page)

### Joining a paid tee-time game now shows a payment step first

Previously "Нэгдэх" (join) added the player immediately for every game.
Games booked with MTBogd (have a `bookingId`) now route through a payment
page first; casual games with no booking still join with one click
(unchanged).

- New `#/join-pay/:gameId` page (`renderJoinPay`): shows the game's
  location/time, the live total + estimated per-player price (fetched via
  `mtbogd.getQpayStatus(bookingId).amount` — not stored on the game, so it
  stays accurate for older bookings too), and a Clubhouse/QPay `seg-chip`
  payment-method choice (QPay shows "Удахгүй" while `QPAY_ENABLED` is false).
  If the price can't be fetched, the price block is simply omitted.
- `join-btn` now branches: `game.bookingId` → `#/join-pay/:id`; otherwise the
  existing one-click join.
- `handleJoin(game, paymentMethod)` gained an optional second param; the
  chosen method is tagged onto the player record (`paymentMethod`) for the
  creator/marshal's reference. No tag when joining without this page.
- New i18n keys (joinPayTitle, joinPayPerPlayer, MN/EN/KR).

## 2026-07-01 (avatar photo upload)

### Profile avatar can now be an uploaded photo (not just an emoji)

The profile edit form gained a photo upload alongside the emoji picker, and
every avatar slot in the app now renders an image when the avatar is a photo.

- `fileToAvatarDataURL()` reads the chosen image and produces a small square
  JPEG data-URL (cover-cropped, max 256px, ~15-30KB) stored in `user.avatar`.
- New avatar preview circle + "Зураг оруулах" button + file input in
  `profileFormInner`; `wireProfileForm` handles upload → preview → save.
- `isImageAvatar()` / `avatarInner()` helpers make every avatar slot (header,
  profile, player rows/dots, invite chips, feature-card avatars, modal titles,
  follow list) show an `<img>` for photo avatars and the emoji/initial
  otherwise. `.avatar-img` fills the circular container (containers clip).
- New i18n keys (avatarUpload / avatarUploadHint / avatarUploadFail, MN/EN/KR);
  the "Аватар" label no longer says "(Emoji)".

## 2026-07-01 (news carousel)

### Home news becomes a real side-scrolling carousel with multiple items

When more than one admin news item exists, the home news block now behaves as
a proper swipeable carousel instead of a silent scroll area.

- Added dot indicators under the cards; the active dot elongates (gold).
- Auto-advances every 5s, looping; pauses while the user hovers/touches and
  resumes after. Tapping a dot scrolls to that card; manual swipe updates the
  active dot (snap scroll retained).
- Single-item / welcome-fallback behaviour unchanged (no dots, no timer).

## 2026-07-01 (checkout as a page + chips)

### Restaurant checkout converted from popup modal to a full page

The food-order checkout ("Захиалгын мэдээлэл") was a body-appended overlay
modal; it's now a proper routed page at `#/checkout` (and `#/checkout/:gameId`)
with the app header/nav, so it behaves like every other screen.

- New `renderCheckout(gameId)` renders into `main()` with a back link;
  `showCheckoutModal` removed. Cart-pill navigates to `#/checkout` instead of
  opening a modal. A `preserveCartOnce` flag keeps the cart if the user backs
  out of checkout to the menu.
- The three radio groups are now `seg-chip`/`chip-row` chips (matching the rest
  of the app): delivery location (Хаана авах вэ?), pickup time (Хэзээ авах вэ?),
  and payment (Төлбөр). Selecting "table" still reveals the floor plan and
  "scheduled" still reveals the datetime input; values read from the active
  chip's `data-*` attribute.

## 2026-06-30 (payment method chips)

### Tee-time "Төлбөрийн арга" switched from radio buttons to chips

The payment-method selector shown after picking a tee-time slot used boxed
radio buttons; converted it to the same `seg-chip`/`chip-row` pattern used for
holes/size/visibility in the create form, for visual consistency.

- Clubhouse / QPay are now `seg-chip` toggle buttons (gold active state);
  disabled QPay uses `chip-disabled`.
- Selected value now read from `#create-payment-chips .seg-chip.active`
  (`data-pay`) instead of a checked radio input.

## 2026-06-30 (favicon + app icons)

### Favicon and push-notification icons switched to the new brand mark

The browser favicon and FCM push icons still used the old green "UB" logo
while the home-screen/app icons were already the navy/gold golfer-shield. Made
them consistent with the new brand.

- Generated `favicon.ico` (16/32/48) + `favicon-16/32/48/64.png` from
  `icon-512.png` and pointed the `index.html` `<link rel="icon">` set at them.
- Push notifications (`public/firebase-messaging-sw.js`) now use
  `/icon-192.png` (icon) and `/favicon-48.png` (badge) instead of the old
  `/icon.svg`.
- Removed the stale old-brand assets `public/UBGolf_web_favicon.png` and
  `public/icon.svg` (no longer referenced anywhere).
- App icons (`icon-192/512`, `apple-touch-icon`) and the manifest were already
  on the new mark and are unchanged.

## 2026-06-30 (icon sweep)

### Replaced remaining emoji glyphs with the line-icon set

Swept the app for leftover emoji used as UI icons and replaced them with the
inline SVG line icons from `src/icons.js` so the interface is visually
consistent everywhere (no old emoji in chrome).

- Added icons: `star`, `card`, `phone`, `table`, `trash`, `close`.
- Food/menu: title, category filter, popular-item badge, image placeholder,
  search field, admin menu list (placeholder, popular badge, edit/delete).
- Orders: status chips/banners, cart pill, checkout pay options, kitchen
  table/area badges, kitchen title.
- Game detail/admin: remove-player and copy-bank buttons, edit-game/edit-user
  titles, Admin link, news/table delete, waiting-list & group headers,
  followed-group label, success checkmarks, empty states, users-list role.
- Left in place intentionally: avatar-picker emoji, onboarding illustrations,
  transient toast/share-text glyphs, and the dev styleguide preview.

## 2026-06-30 (home dashboard)

### Home rebuilt as the prototype dashboard

Home is now a dashboard (the full games browser lives on `#/games`):
greeting → news carousel → enriched next-game card → sponsor slot → 3 stat
tiles → "Upcoming" list. Presentation only.

- News carousel: branded welcome card (no announcements backend yet — a single
  honest placeholder, carousel-ready for real news later).
- Next-game card enriched: group-size + slots chips and a player avatar stack
  with `+N` overflow (real players), gold "details" CTA.
- Sponsor slot: neutral placeholder banner (replaceable with a real sponsor).
- 3 stat tiles from REAL data — games joined/created, following, followers
  (the prototype's handicap/ranking aren't in the app's data model, so real
  social stats are used instead of fabricated numbers).
- "Upcoming" list: nearest games as surface list rows + "All" → `#/games`.
- New i18n keys (upcoming/viewAllShort/news/sponsor/stat*, MN/EN/KR); CSS for
  carousel, sponsor slot, stat row, next-game chips + avatar stack.

### Risk
Low. Markup/CSS only; verified the dashboard renders (forced-localStorage build,
reverted). Games browser/history/archive intact on `#/games`.

## 2026-06-30 (structure)

### Prototype information architecture — 5-tab nav, Games + Services routes, course picker

Follow-up to the markup pass: matched the prototype's structure, not just the
look. Presentation/navigation only — no data model, store, or business logic
changed.

- Bottom nav rebuilt to the prototype's 5-tab layout with a center gold FAB:
  Нүүр (home) · Тоглолт (`#/games`) · ➕ (create) · Үйлчилгээ (`#/services`) ·
  Захиалга (`#/orders`). Profile moved to the home avatar (as in the prototype).
- New `#/games` route: the full games browser (segmented tabs + day carousel)
  with a serif title + create FAB. Extracted shared `gamesBrowserHTML()` /
  `wireGamesBrowser()` so Home and Games reuse one implementation.
- New `#/services` hub: navy feature card (Food → `#/menu`) + 2×2 service grid
  (tee time, equipment, coaching, pro shop) + events row; non-built services
  show a "coming soon" toast.
- Create: course `<select>` replaced with selectable rows (navy flag tile +
  gold check). A hidden `<select id="game-location">` preserves every existing
  `.value` read and the `change` listener (mtbogd tee-time section intact).
- New i18n keys (nav + services + gamesTitle + comingSoon, MN/EN/KR).
- New CSS: 5-tab nav + FAB, services hub, course picker.

### Risk
Low–moderate. Verified locally (forced-localStorage build) that Home, Games,
Services and Create render correctly with the new nav; reverted the temp patch.
All ids/handlers/routes-to-existing-views preserved; `#/menu` still works.

## 2026-06-30 (later)

### Full prototype redesign — page markup to the approved design

Building on the token foundation, the page markup was rebuilt to match the
approved prototype layout (design handoff), not just the palette. Presentation
only — no data flow, routing, handlers, or i18n logic changed.

- Home: greeting header (name + bell + avatar) instead of the hero block; navy
  "next game" feature card computed from the user's nearest upcoming game;
  segmented gold filter tabs; line-icon section headers.
- Games card: surface card with a navy leading tile, serif course title, clock
  meta, status pill, lock icon, footer dots + slot progress + chevron.
- Auth: navy splash with gold rings + cream card + vertical crest logo.
- Members: prototype page header (serif title + count pill) + icon search field.
- Orders: order rows as surface list-rows with an order tile; icon headers.
- Game detail: line icons for location/time/actions; community pill.
- Admin: 2×2 stat overview tiles + icon section tabs.
- Create: line-icon back link + invite button.
- Reusable component classes added to `tokens-redesign.css` (feature card,
  surface card, segmented tabs, list row + tile icon, stat tile/grid, page
  head, search field, soft-gold pill) plus prototype→app var aliases so the
  handoff markup ports faithfully and stays theme-aware.
- New i18n keys (greetingHi/nextGame/viewDetails/notifications/adminTitle,
  MN/EN/KR).

### Risk
Low–moderate. Markup/CSS only; all ids, `data-*`, event bindings, routes and
`t()` keys preserved. Verified build + auth/styleguide render with no JS errors.

## 2026-06-30

### Visual redesign — navy · gold · cream (append-only token override)

Re-skins the whole app by re-pointing the design tokens `style.css` already
exposes (the documented "a redesign re-points these, the whole app follows"
playbook). Forest-green ➜ navy, antique gold ➜ brighter brand gold, Inter ➜
Manrope (body) + Merriweather (display headings). No JS changes — the app's
existing white-alpha surfaces read correctly on navy.

- `src/redesign.css` (new): append-only override loaded after `style.css`.
  Re-points `--bg-*`, `--gold*`, `--text-*`, `--emerald*` (reused as the navy
  feature tone) and `--font`; semantic `--color-*` follow. Switches active/
  primary states (primary button, active filter tab, date badge, order tracker,
  nav) to gold. Also defines `--primary-color`, `--border-color`, `--bg-color`,
  `--danger-color`, `--primary-rgb` — referenced in code but never defined, so
  the notif badge, order tracker and food cart pill were silently colorless;
  now they render.
- `index.html`: load `redesign.css` after `style.css`; `theme-color` → `#08203A`.
- Preview on `#/styleguide`. A light-cream variant is possible but needs ~5
  find/replace in `app.js` for inline white-alpha surfaces, so the safe drop-in
  is the navy theme.

### Risk
Low. Additive CSS override + two `index.html` lines; no JS or data changes.

## 2026-07-02

### Tee-time QPay moves to MTBogd (MTBogd owns the QPay lifecycle)

UBGolf no longer creates QPay invoices for tee-time itself. MTBogd owns the QPay
merchant + payment lifecycle; UBGolf calls MTBogd's API and shows the QR.

- `functions/index.js`: `MTBOGD_BASE` → `https://api-sci3zq7dca-df.a.run.app/external/v1`
  (all MTBogd calls migrate to the new base + new `mbg_live_` key). New
  `mtbogdWebhook` (`/api/mtbogd-webhook`): HMAC-SHA256 signature verify
  (`MTBOGD_WEBHOOK_SECRET`), delivery dedup, reflects `paid`/`cancelled` onto the
  game (found by `bookingId`).
- `src/booking.js`: `createQpayInvoice(bookingId)`, `getQpayStatus(bookingId)`.
- `src/app.js`: tee-time QPay now confirms the booking up front (like clubhouse),
  saves the game, then shows `showMtbogdQpayModal` (MTBogd QR + status polling).
  The game always exists regardless of payment. Removed the bookingPayments /
  server-confirm tee-time flow.
- `firebase.json`: `/api/mtbogd-webhook` rewrite.
- `database.rules.json`: `games` `.indexOn ["bookingId"]`; `mtbogdDeliveries`.
- Food-order QPay (UBGolf's own) is unchanged.
- New secret `MTBOGD_WEBHOOK_SECRET`; `MTBOGD_API_KEY` re-set to the new key.
- Docs: `functions/MTBOGD_QPAY.md`.

## 2026-06-28 (3)

### Design system foundation (for upcoming UI redesign)

- `src/style.css` `:root`: added a **semantic token layer** (`--color-*`,
  `--space-*`, `--text-*`, font weights) that aliases the existing primitives —
  a redesign re-points these centrally without touching component code. Existing
  primitives untouched (non-breaking).
- `src/app.js` `renderStyleGuide()` + `#/styleguide` route (no login required):
  a **living style guide** that renders the real tokens and component classes —
  colors, type, spacing, radius, buttons, chips, cards, tracker, skeleton — so
  it never drifts from the app.
- `docs/design-system.md`: documents the 3-layer structure (primitive →
  semantic → component), token reference, component class list, and a
  step-by-step UI-redesign playbook. Stays vanilla JS (no React/Storybook).

## 2026-06-28 (2)

### UX improvements — remaining items (#1,6,7,9,10,12)

- **Bottom navigation** (`index.html`, `updateBottomNav`): fixed mobile nav
  (🏠 Нүүр / ➕ Тоглолт / 🍽️ Хоол / 👤 Профайл) with active-route highlight;
  hidden in kiosk, auth and kitchen. Profile opens the existing profile modal.
- **Onboarding** (`showOnboarding`/`maybeShowOnboarding`): one-time 3-step intro
  after first login (localStorage `golfup_onboarded`), gated behind profile
  completion.
- **Skeleton loader** (`skeletonCards`): shimmer placeholders replace the home
  feed spinner.
- **Pull-to-refresh** (`initPullToRefresh`): pull down at the top to re-run the
  router (mobile only; skipped when a modal is open).
- **Food → Game link** (`renderFoodOrder`): entering #/menu with no game context
  shows a picker of the user's upcoming games to attach the order to.
- **Tee-time picker** (#12): single-tee times select in one tap; multi-tee
  times show a count badge.
- i18n: nav/onboarding/ptr/food-picker keys (mn/en/kr). CSS: bottom nav,
  skeleton, pull-to-refresh, onboarding.

## 2026-06-28

### UX improvements batch (high-impact quick wins from docs/ux-improvements.md)

- **Waiting-list position** (`src/app.js` `renderGameView`): when the current
  user is on a game's waiting list, a banner shows their spot ("Та хүлээлгийн
  жагсаалтын N-р байранд") via `waitlistBannerText` (mn/en/kr).
- **Order tracking** (`renderOrderDetail`): 2-step tracker → 4-step
  Захиалсан → Төлсөн → Бэлдэж байна → Бэлэн, with a pulsing "current" step.
  New `#/orders` "Миний захиалга" view (`renderMyOrders`) listing the user's
  orders with status chips, plus a shortcut button on the home hero.
- **Game cards** (`renderGamesCards`): slot progress bar + "N дагадаг" social
  proof for players the user follows.
- **Join friction** (`renderGameView`): one-click join — the confirm modal is
  dropped since the description already shows on the detail page.
- **Empty state** (home): added a "Тоглолт үүсгэх" CTA under the empty message.
- **Kitchen bump** (`renderKitchenDisplay`): tapping "Дууссан ✓" smooth-scrolls
  to and flashes the next active order.
- `src/i18n.js`: keys myOrders, noOrdersYet, trackOrdered/Preparing/Ready,
  followingHere, createFirstGame (mn/en/kr).
- `src/style.css`: slot progress, status chips, waitlist banner, current-step
  pulse, kitchen-bump flash.

## 2026-06-19 (3)

### Rename desktop app to "UB Golf Club" + new icon + robust popup position

- `tauri-kitchen/src-tauri/tauri.conf.json`: `productName` "UB Golf Kitchen" →
  "UB Golf Club"; main window title → "UB Golf Club".
- `tauri-kitchen/src-tauri/src/lib.rs`: tray tooltip → "UB Golf Club"; popup
  now positions against `current_monitor()` (falling back to `primary_monitor`)
  and accounts for the monitor origin, so it lands top-right of the active
  display instead of drifting to 0,0.
- `tauri-kitchen/src-tauri/icons/*`: regenerated the full icon set from
  `public/UBGolf_app_icon.png` (the UB Golf Club logo).

## 2026-06-19 (2)

### Kitchen floating popup now uses a locally bundled page

- `popup.html` (new, repo root): standalone always-on-top toast for the Tauri
  kitchen app. Reads injected `window.__ORDER_TITLE__`/`__ORDER_BODY__`, plays a
  double beep, and on click invokes the `open_main` command.
- `vite.config.js`: added `popup.html` as a second rollup input so it ships in
  `dist/` and is served from `tauri://localhost/popup.html`.
- `tauri-kitchen/src-tauri/src/lib.rs`: `show_order_popup` now loads
  `WebviewUrl::App("popup.html")` (instead of the flaky `data:` URL that
  WebView2 sometimes refused to render) and passes order text via
  `initialization_script`. Added `open_main` command; removed the 800ms
  `Focused(true)` click hack — the popup now opens the main window via a real
  IPC call on click.
- `tauri-kitchen/src-tauri/capabilities/default.json`: added `popup-*` to
  `windows` so popup windows can invoke `open_main`.
- Net effect: the green popup reliably floats above the ERP/cashier window
  without stealing keyboard focus, and clicking it opens the kitchen window.

## 2026-06-19

### Food menu image fixes + orderNotes + preview deploy workflow

- `scripts/seed-asem-menu.js`: imageUrl paths changed from `/food/<slug>.jpg` to
  `https://raw.githubusercontent.com/shadyamaraa/golfup/main/public/food/<slug>.jpg`
  so images load without a hosting deploy.
- 22 items with dark (CMYK-inverted) or mismatched photos had `imageUrl` reset to `''`
  (🍽️ placeholder shown instead).
- `src/app.js` + `src/i18n.js`: Added `orderNotes` textarea to food order checkout modal.
  Value is persisted to RTDB, shown in `#/orders/:id` detail view, and shown as
  💬 note in the kitchen display card.
- `.github/workflows/preview-deploy.yml`: New workflow that auto-deploys to a Firebase
  Hosting preview channel on every push to `claude/**` branches. Requires
  `FIREBASE_SERVICE_ACCOUNT` GitHub secret.

## 2026-06-18 (2)

### Add food photos from QR menu PDF

- Extracted 59 JPEG food images from `QR_May_23_2025.pdf` using `pdfimages -j`.
- Placed them in `public/food/<slug>.jpg` with kebab-case slug names matching menu items.
- Added `imageUrl` field to every item in `scripts/seed-asem-menu.js`:
  - 59 items get `/food/<slug>.jpg` (visually matched to QR PDF photos).
  - Remaining items get `imageUrl: ''` (no QR photo available — 🍽️ placeholder shown).
- Seed record object updated to persist `imageUrl: item.imageUrl || ''`.
- **Action required**: run `node scripts/seed-asem-menu.js` to push imageUrl values to Firebase.

## 2026-06-18

### Food menu — image-rich item cards + admin image/description fields

- Menu items gained two optional fields: `imageUrl` (photo) and `description`
  (ingredients/notes). `saveMenuItem` already persists the whole object, so no
  store change was needed.
- Customer menu (`renderFoodOrder`) redesigned from a plain list into modern
  food-delivery-style cards: 84px photo (or 🍽️ gradient placeholder when no
  image), name + EN name, 2-line clamped description, gold price, and a +/−
  stepper. New `.food-card*` styles in `src/style.css`.
- Admin menu tab (`renderAdminMenuTab`): added Image URL input with live
  preview and a Description textarea; item rows now show a 44px thumbnail and an
  "(идэвхгүй)" flag. Wired up the previously-dead ✏️ Edit button — it now loads
  the item into the form and saves in place (preserves `id`/`sortOrder`).
- Image URLs accept any source (external host or local `/menu/...` path);
  broken images fall back to the placeholder via `onerror`. No Firebase config
  or new dependencies.
- New i18n keys (mn/en/kr): `itemImageUrl`, `itemDescription`,
  `itemDescPlaceholder`.

## 2026-06-17

### Food ordering Phase 2 — Kitchen tray app (Tauri v2)

New `tauri-kitchen/` desktop app (Tauri v2 + vanilla JS, buildless frontend).
- Listens to RTDB `orders` via the Firebase JS SDK (same `golfup-app` project).
- New paid order (`status === "paid" && notified === false`) → two-tone WebAudio
  beep + native OS notification (sent from Rust via `tauri-plugin-notification`),
  then marks `notified: true` so it alerts once. Startup catch-up orders show in
  the list but do not beep.
- System tray icon with Show/Quit menu; closing the window hides to tray and
  keeps listening; `tauri-plugin-single-instance` focuses the existing window.
- "Дууссан ✓" sets order `status: "completed"` (mirrors the web kitchen display).
- Rust deps resolved: tauri 2.11, notification 2.3, single-instance 2.4.
- Build instructions in `tauri-kitchen/README.md` (final binary built on the
  target OS — Linux CI lacks webkit so it is not compiled here).

### Food ordering Phase 1 — switch orders to RTDB, permission + login fixes

**Fixes (post-testing):**
- `src/store.js`: Moved `orders` from Firestore to RTDB — Firestore API was never enabled on the project. `createOrder`, `updateOrderStatus`, `loadOrder`, `onOrdersChanged` now use RTDB; removed all `firebase/firestore` imports and the `isFirestoreReady` helper.
- `src/app.js`: Kitchen display reads numeric `createdAt` (was Firestore `Timestamp.toDate()`); removed the dead Firestore-not-ready guard screen.
- `database.rules.json` (new) + `firebase.json`: `menu`/`tables` rules used `auth != null`, but the app has no Firebase Auth login so reads were always denied — set to `true` and added `orders` node. Wired RTDB rules into deploy config.
- `KITCHEN_PASSWORD` secret had a trailing newline (login always failed); re-set without newline and redeployed `kitchenLogin`.

### Food ordering Phase 1 — menu, ordering, kitchen display

**New features:**
- `src/store.js`: Added Firestore (`getFirestore`) for `orders` collection. New functions: `loadMenu`, `saveMenuItem`, `deleteMenuItem`, `loadTables`, `saveTable`, `deleteTable`, `createOrder`, `updateOrderStatus`, `loadOrder`, `onOrdersChanged`. Menu and tables stored in RTDB; orders in Firestore.
- `src/app.js`: New routes `#/menu`, `#/order/:gameId`, `#/orders/:id`, `#/kitchen`. Food order button added to game detail view. `renderFoodOrder()` — popular items shown first, others collapsible; cart with stepper. `showCheckoutModal()` — delivery location (restaurant table with floor plan, outdoor, course/marshal), pickup time (ASAP or scheduled datetime), customer name/phone auto-filled from current user. `renderOrderDetail()` — deeplink target for Tauri. `renderKitchenDisplay()` — password-protected real-time orders list; beep on new order; mark done button. `renderAdminMenuTab()` — add/delete menu items (popular flag, available toggle, category, EN name), add/delete tables.
- `src/app.js`: Admin panel gets new "🍽️ Цэс" tab.
- `src/i18n.js`: Added food ordering keys in mn/en/kr.
- `functions/index.js`: Added `kitchenLogin` function (KITCHEN_PASSWORD secret).
- `firebase.json`: Added `/api/kitchen-login` → `kitchenLogin` rewrite.

**Fixes:**
- Removed bookingId diagnostic text from game detail view.

## 2026-06-12

### MTBogd player sync fixes — `src/app.js`, `src/booking.js`

- Fixed proxy body forwarding: PATCH/PUT requests were arriving with empty body at MTBogd. Now `functions/index.js` forwards body for all non-GET methods.
- Fixed player names: `handleJoin` and `handleAddPlayer` were storing `displayUsername` (username) instead of `displayFullName` (full name) in player objects and sync calls.
- Fixed `handleAddPlayer`: MTBogd sync was missing entirely from the creator's direct "add player" flow. Now syncs on all join/leave/kick/add paths.
- All sync calls now resolve player names via `allUsersMap[p.id]` lookup so existing records with stale usernames still send correct full names.

### MTBogd booking edit warning — `src/app.js`, `src/i18n.js`

When editing a game that has an MTBogd booking, changing date/time/location now shows a confirmation dialog warning that the MTBogd booking will NOT be automatically updated. User must confirm before saving.

## 2026-06-09

### Sync MTBogd booking player list on join/leave/kick — `src/booking.js`, `src/app.js`

Added `updateBookingPlayers(bookingId, players)` to `src/booking.js` which calls
`PATCH /api/mtbogd/bookings/:bookingId/players` (proxied to MTBogd external API).
Called from `handleJoin` (only when player lands in a group, not waiting list),
`handleLeave`, and `handleRemovePlayer` whenever `game.bookingId` is set.
Errors are non-fatal — game is always saved to Firebase first; a warning toast
shows if the MTBogd sync fails.

## 2026-06-07

### Tee-time slots → popup picker; remove cart selector — `src/app.js`

In game creation, the available tee-times no longer render as a long inline
list inside the form. The "Боломжит цаг харах" button now opens a popup
(reusing the `.popup-overlay` + `.glass-card` pattern); picking a time fills the
manual hour/minute picker and closes the popup. The Нүх (9/18) control stays
inline. The Тэрэг (cart) selector was removed from both the create form and the
game-detail booking popup (`handleBookTeeTime`); `createHold` now uses its
default `cartCount = 0`.

### Secured MTBogd API behind a server-side proxy — `functions/index.js`, `firebase.json`, `src/booking.js`

The MTBogd external API now requires an `x-api-key`. To avoid exposing the
live key in the client bundle, all booking calls go through a Firebase
Function proxy (`mtbogdProxy`) reachable at `/api/mtbogd/*` via a hosting
rewrite. The proxy injects the key (stored in Cloud Secret Manager as
`MTBOGD_API_KEY`) and forwards to the MTBogd `external/v1/*` endpoints.
`src/booking.js` calls the same-origin proxy; no key in frontend code.
`getPublicSettings()` still hits the public `settings/public` endpoint
directly (no key needed).

### Added `handleBookTeeTime(game)` — `src/app.js`

Added the missing function body for the "⛳ Book Tee Time" button that already existed in the game detail view. The modal lets the creator select holes (9/18), cart count, fetch available tee time slots from the MTBogd API, pick a slot, and confirm the booking. On success, `bookingCode`, `bookingId`, and `bookingSlotId` are saved to the game via `store.saveGame` and the view re-renders.

## 2026-06-05

### Tool
Claude Code

### Branch
feature/mtbogd-booking

### Changed Files
- `src/config.js`
- `src/booking.js` (new)
- `src/app.js`
- `src/i18n.js`

### Summary
MTBogd Golf Course booking integration (preview channel only — not yet merged to main). Three parts:
1. **`src/booking.js`** — API helpers for MTBogd public guest endpoints: `getPublicSettings()`, `getTeeTimes(date, players, holes)`, `createHold(slotId, players, holes, cartCount)`, `confirmBooking(holdId, customer, players, notes)`.
2. **Game creation tee-time picker** — when "Sky Resort Golf Club" is selected, a section appears with holes (9/18), cart count, and "Боломжит цаг харах" button. Slots load from MTBogd API; selecting one auto-fills the time. On game submit: hold is created → booking confirmed → `bookingCode`/`bookingId`/`bookingSlotId` stored in the game. Booking code shown in game detail for creator.
3. **Standalone booking view** (`#/booking`) — date / players / holes / cart pickers, slot grid, customer name+phone+notes form, booking confirmation with code display. Linked from home screen hero button.

### Risk
Medium. New external API dependency (MTBogd Cloud Functions). No changes to Firebase data model for existing games. Booking fields (`bookingCode` etc.) are additive. Preview channel URL: https://golfup-app--mtbogd-preview-v3mu79tt.web.app

Track meaningful AI-assisted changes here so work done across two PCs and multiple tools stays understandable.

## 2026-06-02

### Tool
Claude Code

### Branch
claude/beldey-nguk4

### Changed Files
- `src/app.js`
- `src/i18n.js`

### Summary
Game history/archive lifecycle. Past games now stay in the "History" section for 7 days, then move to a new collapsible "Archive" section on the home screen (computed by date — no data model or background job changes). Past and archived games can no longer be deleted: the delete button is hidden on past games and `handleDelete` guards against deleting any game whose start time has passed. Added `gameArchive` / `noArchive` / `cannotDeletePast` i18n keys (MN/EN/KR).

### Risk
Low. Additive UI section + delete guard; no data model change.

## 2026-05-21

### Tool
Codex

### Branch
main

### Changed Files
- `AGENTS.md`
- `CODEX.md`
- `CLAUDE.md`
- `GEMINI.md`
- `PROJECT_NOTES.md`
- `TASKS.md`
- `CHANGELOG_AI.md`

### Summary
Added shared AI workflow notes and separate tool-specific instructions for Codex, Claude Code, and Gemini/Antigravity. Documented Git workflow, architecture, product concepts, and backlog.

### Risk
Low. Documentation-only change.
