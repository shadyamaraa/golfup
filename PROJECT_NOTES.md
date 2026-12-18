# PROJECT_NOTES.md

## Project Purpose

UB Golf helps golfers create, join, organize, and manage golf games. It supports player circles, invitations, notifications, admin user management, and Firebase push notifications.

## Current Stack

- Frontend: Vanilla JavaScript + Vite
- Styling: plain CSS in `src/style.css`
- Data: Firebase Realtime Database with localStorage fallback
- Hosting: Firebase Hosting
- Functions: Firebase Cloud Functions, Node.js 22, 1st Gen trigger using `firebase-functions/v1`
- Push notifications: Firebase Cloud Messaging
- Food ordering: menu/tables/orders in RTDB; web kitchen display at `#/kitchen`
- Tournaments: stroke play reads a linked Google Sheet; team match play (M Cup)
  stores hole winners in RTDB and derives everything else — see
  `docs/mcup-match-play.md`
- Kitchen tray app: `tauri-kitchen/` (Tauri v2 desktop app, listens to RTDB `orders`)

## Current Production

- Firebase project: `golfup-app`
- Hosting URL: `https://golfup-app.web.app`
- Custom app URL used in functions/service worker: `https://ubgolf.club`
- GitHub repo: `https://github.com/shadyamaraa/golfup`
- Main branch: `main`

## Important Product Concepts

### Users

Users have `username`, `fullName`, `phone`, `role`, `status`, bank details, notification preferences, and `communities`.

A member's record is in two places: `users/{id}` is the public half, which
anyone can read; `userPrivate/{id}` holds `phone`, `bankName`,
`bankAccount`, `bankIban` and `mtbogdCode`, and the database rules open it
only to a signed-in member. `src/store.js` merges the halves on read and
splits them on write (`src/member-record.js`), so views work with one
record. Never write a private field to `users/{id}` — the rules refuse it.
`role` and `status` are changed by admins only. `npm run test:rules` runs
the rules against the database emulator.

Roles:

- `admin`: full admin access
- `marshal`: operational access, can see all games
- `user`: normal player

Sign-in: a member is found by `phone` and signs in by SMS through
verify.mn — they send one SMS from their own phone to 144773. A password
is the fallback, one link away on the sign-in page; it is a hash under
`userSecrets/{memberId}` that only the functions read, never a field on the
member record. `PHONE_LOGIN_DEFAULT` in `src/app.js` decides which is the
default. Functions: `phoneVerifyStart` / `phoneVerifyCheck` (secret
`VERIFY_MN_API_KEY`), `passwordLogin`, `setPassword`, `migratePasswords`,
`migratePrivateFields`. The sign-in page does not look a phone up itself —
the member list a visitor reads has no phone numbers; the server does.
See `docs/phone-login.md`.

GHIN: a member's official Handicap Index is read from GHIN (the USGA's
handicap service, through the Mongolian Golf Association's login) by the
server only — `functions/ghin.js`, secrets `GHIN_EMAIL` / `GHIN_PASSWORD`,
functions `ghinGolfer`, `ghinSync`, `ghinSyncAll`, `ghinPhoneReport`,
`ghinLinkByPhone`, and `ghinNightly` (a schedule, 02:30: ties new members
found by phone whose name agrees, then reads every index and every
scoring record) — and stored
under `ghin/{memberId}`, which members read
and no client writes. `ghinScores` reads a member's scoring record — the
twenty or so scores the index is worked out from, and the ones posted since
— into `ghinScores/{memberId}`; the profile shows it as «Сүүлийн 20 оноо»
(`src/ghin-scores.js`), and the index over the last year that rides with it
as a chart, «Индексийн өөрчлөлт» (`src/ghin-history.js`). How a member was tied to their golfer (on the proof
of the phone they sign in with) is under `ghinLink/{memberId}`, likewise. It is a trial
on GHIN's staging environment: only admins see it (`GHIN_STAGE` in
`packages/core/src/ghin.js`, one switch for V1 and the V2 app), and it does not feed a playing handicap — games still use
the app's own `hcpIndex`. Never call GHIN from the browser or put its login
in the app. See `docs/ghin.md`.

The members hub: MT Bogd membership (a member's club code,
`userPrivate/{id}/mtbogdCode`) is filled in by a separate project,
`golf-members-hub`, which ties UB Golf's members to MT Bogd's and — once its
admin turns that on — writes the code here through a service account. It
reads and writes both halves of a member record and keeps its own mark
under `hubSync/{id}`, which no rule opens and no browser may read (the mark
is made from the phone). See `docs/members-hub.md`.

### Circles

Circle membership is assigned by admin when creating or editing users.

Club circles:

- Club
- Eagle
- Khan Bogd
- Soyombo
- Star
- JCI
- Vista
- Zaan Terelj

Interest circles:

- Эмэгтэйчүүд
- Сениор
- Булаа

When creating games, users may target only their own assigned circles.

### Games

Game visibility:

- Everyone
- My circles
- Selected circles
- Invited only

Private/invited games remain visible to creator, invited users, joined users, admin, and marshal.

A game's and a tournament's record reaches a page through
`src/store-records.js`: the store reads it as far as it holds what it should
(`src/sound-copy.js`, `src/tournament-record.js`, `src/match-record.js`), so
read tournaments and games through `src/store.js` only. A new place a
tournament rule reads is added to `tournament-record.js` with its kind, and
to `scripts/test-tournament-record.mjs`.

### Notifications

Notifications are stored at `/notifications/{userId}/{notifId}`.

Duplicate protection exists in `saveNotification()` for the same `gameId + type + from`.

FCM push notifications are sent from `functions/index.js`.

### Coaching

Services → «Дасгалжуулагч» (`#/coaching`). An admin makes a member a coach
(Users → «Засах» → the «Дасгалжуулагч» box); the coach opens 30- or
60-minute times and sets prices on `#/coaching/me`; a member books an open
time at once and can cancel until 12 hours before. Payment is outside the
app for now — the next phase is the club's own QPay with the club paying the
coaches. Reminders (a day and two hours before) come from the scheduled
function `coachReminders`, deployed by hand like the other functions.
Times are flexible: the coach opens the same hours for weeks at once
(weekdays × 1–12 weeks), a player books the same hour week after week in
one go, and «Цаг солих» moves a booked lesson — at once onto an open time,
or by a request the coach grants for any other time.

A coach also offers **programs** («Сургалт»): a course or a package with a
poster, a description and prices («10 хичээл», «1 сар», a trial lesson),
made in four steps on `#/coaching/new`. A member opens one and presses
«Бүртгүүлэх» — a request the coach sees with the member's name and phone;
not a booking and not a payment. The poster is an image data URI kept in
its own node (`coachPosters`), not in a storage bucket.
Everything is in `docs/coaching.md`.

### Course map

On the casual game scorer, «Нүхний зураг» **2D / 3D** under the hole title
opens the map of that hole — Mt. Bogd's drone photograph with distances —
over the whole screen (`src/course-map.js`). The map is **not part of this
repository**: it has its own repository and is served from its own Hosting
site in the same Firebase project, `https://course.ubgolf.club/`, published
by hand from the PC that holds the survey data. The app only opens
`?hole=<1..18>&view=<2d|3d>` in a frame. Shown to every member who is
scoring (`COURSE_MAP_STAGE = 'all'` in `packages/core/src/course-map.js`,
which V1 and the V2 app both ask; `'admin'` / `'off'` take it back).
The V2 app opens the same address in a frame of its own inside the app
(`apps/mobile/src/score/hole-map-frame.tsx`, since 2026-12-16).
Everything is in `docs/course-map.md`.

## V2 (mobile app) — started 2026-12-07

- `packages/core/` — logic shared by V1 and V2 (no DOM, no Firebase). V1
  imports it through one-line files in `src/`; do not put a view or a store
  call there. The games feed's rules are there too (`game-list.js`: who
  sees a game, the filters, the shelves), a game's card (`game-card.js`)
  and how a forecast is read (`weather.js`: which games get one, which
  hour, what earns a warning, the request itself): change them in one
  place and both apps follow. Each app keeps its own fetch and cache. The
  course list is there as well (`courses.js`; where a course is, in
  `weather.js`): a course is added in `packages/core/src/`, `src/courses.js`
  only hands it on, and the V2 app's forms offer what the list holds.
- `apps/mobile/` — the Expo app (SDK 58). Its own `package.json`; see
  `apps/mobile/README.md`. Same Firebase project and functions as V1.
- `apps/admin/` — the staff's web console (Vite + React + TypeScript). Its
  own `package.json`; see `apps/admin/README.md`. Same Firebase project and
  functions as V1. Served from `https://admin.ubgolf.club`, a Hosting site
  of its own (`ubgolf-admin`, made once by hand by the owner) with its own
  `apps/admin/firebase.json`; the production workflow's `console` job
  deploys it after the member site and the database rules.
- Handicap wording follows the USGA marks guide: `docs/handicap-terms.md`.
- V2 works out no handicap of its own (the owner, 2026-12-07): a Handicap
  Index® is GHIN®'s, and a member with no GHIN® number gets an «HCP» an
  admin enters. `apps/mobile` must not load V1's calculation
  (`packages/core/src/handicap.js`), directly or through another shared
  module, or touch `users/{id}/hcpIndex`; a test there checks it. What a
  round is played off once a handicap is known is in `strokes.js`.
- V2 screens so far: sign-in, Нүүр, Тоглох (games list, the tournaments list
  in the tab's other half, a game's page — where a member joins the game and
  leaves it, and its organiser adds, removes and invites players — and the
  step before joining a booked tee time, `/join/[id]`), making a game in
  three steps (`/new-game`) and editing or deleting one in the same three
  (`/edit-game/[id]`), a stroke-play game's score entry (`/score/[id]`) and
  its scorecard (`/play/scorecard/[id]`, read only), the page of a
  tournament (`/play/tournament/[id]`) — one ranked on a board, with its
  flights, the page of one flight (`/play/flight/[id]`, read only) and a
  card in it (`/play/card/[id]`, read only), and a match-play one, the
  Match Center, with the page of one match (`/play/match/[id]`, read only)
  — a tournament's results (`/play/results/[id]`, read only), a
  stroke-play tournament's score entry (`/tournament-score/[id]`, with the
  flight's page and a card over it, `/tournament-flight/[id]` and
  `/tournament-card/[id]`), a match's score entry (`/match-score/[id]`),
  the club hub (the «Клуб» tab), the restaurant's menu and the step that
  sends an order (`/menu`, `/checkout`), the member's food orders and an
  order's own page (`/club/orders`, `/club/orders/[id]`, read only),
  coaching's first page (`/club/coaching`), a coach's own page
  (`/club/coaching/c/[id]`) and the steps that book a lesson and move one
  (`/book-lesson/[coach]/[slot]`, `/move-lesson/[coach]/[slot]`), a
  program's own page (`/club/coaching/p/[coach]/[id]`) and the step that
  asks to join it (`/join-program/[coach]/[id]`), a coach's own desk
  (`/club/coaching/desk`) with the step that opens times (`/open-times`)
  and the form for a coach's own words (`/club/coaching/words`), the
  form a coach makes a program with and changes one with
  (`/new-program`, `/edit-program/[id]`), the members' list
  (`/club/members`), the club's ranking, with a season's eagles and
  birdies and its figures on the same screen's two other tabs
  (`/club/ranking`, read only), Account, the member's notices
  (`/account/notices`), the member's own page with their handicap
  (`/account/profile`), the form for the member's own details
  (`/account/settings`), and the welcome a phone shows once, between the
  sign-in and the tabs (`/welcome`). The cards and sheets to print in a
  browser (a phone prints them itself), the results' story and carousel
  pictures (the app makes one picture of the results itself), what
  a coach's desk leads on to (the form that makes a program and changes
  one — it goes in the app, the owner's decision of 2026-12-16; not
  built yet), and the admin console that Account leads an admin to still
  open V1's page — the table is in `apps/mobile/README.md`.
- Who is in a game is one set of rules, `packages/core/src/game-roster.js`:
  a joiner takes the first flight with room, else the end of the waiting
  list; when a player leaves, a free seat goes to whoever has waited
  longest and an empty flight is dropped; the roster closes an hour after
  the tee time. V1's page makes those two moves with it (`handleJoin`,
  `handleLeave`, `handleAddPlayer`, `handleRemovePlayer`), and it reads a
  roster whatever shape the database hands it back in (`rosterOf`).
  `scripts/test-game-roster.mjs` holds it to what V1's lines did.
- Joining a game and leaving it in V2 go by
  `packages/core/src/game-join.js`, V1's steps written out apart from any
  screen: the member's other games are checked, the roster is changed, the
  others in the game are told, and a seat taken or given up on a booked tee
  time sends the club the game's players. V1's page still carries its own
  lines for that order: change one, change the other —
  `scripts/test-game-join.mjs` holds V1's lines. V2 is stricter on purpose
  (`apps/mobile/README.md`, «Joining a game and leaving it»): the roster is
  changed in a transaction, the club is sent names and numbers read from
  the members' own records or nothing at all, and a sending that failed
  stays on the game's page — read from `games/{id}/bookingLog`, where V1
  writes it too — until a list arrives. **These change real rosters, send
  real notifications and replace the list of players on the club's real
  booking**: never try them against a game someone is in.
- What a game's organiser does to its players in V2 — a member put into a
  flight, a player taken out, members invited — goes by
  `packages/core/src/game-manage.js`, V1's steps (`handleAddToGroup`,
  `handleRemovePlayer`, `handleInvite`) written out apart from any screen.
  V1's page still carries its own lines: change one, change the other —
  `scripts/test-game-manage.mjs` holds V1's lines. V2 is stricter on
  purpose (`apps/mobile/README.md`, «The organiser's hand on the
  players»): the roster and the list of the invited are changed on the
  database's own copy, a member who plays another game within two hours is
  not added, the flight is found again by who sits in it, and an
  invitation goes only to a member the write newly put on the list. As in
  V1, nobody is told of an add or a removal. **These change real rosters,
  put real notices on members' phones and replace the list of players on
  the club's real booking**: never try them against a game someone is in.
- Editing a game and deleting it in V2 go by
  `packages/core/src/game-edit.js`, V1's steps (the edit form's submit,
  `reflowGroupsBySize`, `fillFromWaitingList`, `handleDelete`) written out
  apart from any screen. V1's pages still carry their own lines: change
  one, change the other — `scripts/test-game-edit.mjs` holds V1's lines.
  V2 is stricter on purpose (`apps/mobile/README.md`, «Editing a game and
  deleting it»): only what the organiser changed is written, on the
  database's own copy; the flights are dealt again only when the flight
  size changes; when that seats a waiting member on a booked tee time the
  club is sent the game's players; a delete reads the game again first,
  asks the club to cancel only a booking it still holds, and can be tried
  again from where it stopped. As in V1, an edit never books, moves
  or cancels a tee time, and a delete goes through even when the club
  would not cancel — the game is then on the admin's list of bookings left
  behind. **An edit changes a real game and puts real notices on members'
  phones; a delete cancels the club's real tee-time booking, which cannot
  be taken back**: never try them against a game someone is in.
- `bookingCancelled` on a game is written in three places: by V1 and by
  V2 after a cancel of their own went through, and by the server when the
  club says it has cancelled the booking (the webhook's `cancelled`
  event). So a game that still stands can carry a cancelled booking. V2's
  game page says so under the booking code, to the organiser; V1's page
  does not.
- What a tee-time booking costs and who has paid is the club's to say, and
  a game holds the last answer (`bookingQuote`; `bookingPaid` follows the
  club both ways). A game's page asks and writes it — V1's with its own
  lines (`refreshBookingMoney`), V2's by `packages/core/src/booking-money.js`,
  the same rule written out apart from any screen: change one, change the
  other — `scripts/test-booking-money.mjs` holds V1's lines. V2 parts from
  them on purpose (`apps/mobile/README.md`, «The booking's money»): it
  asks when the club has been given the players (a `players_sync_ok` line
  on the booking log) and not a moment after the count changed, decides
  the write on the database's copy of the game, and makes one write.
  **Asking is real — the club's system has no test side — and the answer
  is written on a real game**: never try it against a game someone is in.
- V2's tournaments list goes by `packages/core/src/tournament-list.js`:
  which tournaments are being played, still to come and over, who leads
  one and who won it, a cup's score, and which line on a board is the
  member's own — V1's steps (`src/app.js`: `tnStatus`, `tnBrowseBuckets`,
  `tnBrowseBoards`, `tnBrowseResultHTML`, `tnIsMe`;
  `src/matchplay-view.js`: `stripSummary`, `currentSession`) written out
  apart from any screen. V1's home strip and its list still carry their
  own lines: change one, change the other —
  `scripts/test-tournament-list.mjs` holds V1's lines. V2 parts from them
  on purpose in three places (`apps/mobile/README.md`, «The tournaments
  list»): a member's line is told by their id, and by their name only on
  an entry with no id; a cup settled by a playoff names the playoff's
  winner; a team event's field is counted in people. The list only reads.
  It reads `tournaments/` whole, as V1's home does — a tournament's
  pictures are kept in its record — once, the first time the list is
  opened, and stays listening while the app runs.
- V2's page of a tournament goes by `packages/core/src/tournament-page.js`:
  the tabs a tournament has, the board with each line's movement since the
  round before, where the cut falls, the member's way to their card, the
  draw of a round, the facts of «Мэдээлэл», and the pictures and the
  address a record may carry — V1's steps (`src/app.js`: `tnTabsFor`,
  `paintTournamentPage`, `tnForBoard`, `tnBoards`, `tnWithDeltas`,
  `tnThruText`, `renderTnBoard`, `renderTnList`, `tnInfoHTML`,
  `tnResultsCardHTML`; `src/tournament-media.js`: `tnLogo`, `tnSponsors`,
  `tnGuide`; `src/media.js`: `validImageData`, `safeLink`) written out
  apart from any screen. V1's page still carries its own lines: change
  one, change the other — `scripts/test-tournament-page.mjs` holds V1's
  lines, over the stand-in tournaments of `scripts/tournament-zoo.mjs`,
  which the list's test reads too. V2 parts from them on purpose in four
  places (`apps/mobile/README.md`, «The tournament's page»): a format, a
  number of rounds or a handicap that is no such thing is left out; a cut
  size that is no count draws no line; the field is counted in people; a
  partner's address is read by its letters, without the browser's parser,
  and more strictly. The page is for a tournament ranked on a board — a
  match-play tournament's is the Match Center, below — and reads its one
  record (`tournaments/{id}`) for as long as it is open. **Two
  things on it are real**: «Мэдэгдэл авах» writes the member's wish at
  `tnSubs/{tournament}/{member}`, where V1's bell writes it, and the
  server sends its notices to whoever is listed there — never try it
  against a real tournament; and opening the page of a stroke-play
  tournament lists the phone of whoever may enter its scores in the
  club's list of devices (below).
- V2's «Флайтууд» tab and the page of a flight go by
  `packages/core/src/tournament-flights.js`: the flights sorted by what
  they are doing, the rounds in order with the member's own flight first,
  which rounds are folded away, and who may go on to enter a flight's
  strokes — V1's steps (`src/strokeplay-flights.js`: `renderSpFlights`,
  `detailHTML`, `viewerPid`, `canEnter`) written out apart from any
  screen. V1's tab still carries its own lines: change one, change the
  other — `scripts/test-tournament-flights.mjs` runs V1's module beside
  the file. V2 parts from them on purpose in three places
  (`apps/mobile/README.md`, «The tournament's flights»): a flight does not
  wait for a player who has left the tournament (withdrawn, disqualified);
  a tournament that is not stroke play has no flights; a flight is read
  only in a round the tournament has. What a flight's card holds hole by
  hole is `strokeplay.js`'s (`spFlightCards`, `spFlightGrid`), which V1's
  tab and its scorers read too: a change there changes both apps. One
  flight's card (`tnFlight`) is read from that flight alone, not found
  among the cards of the whole draw: score entry asks for it at every
  stroke, and «Хуваарь» for every flight an official may enter — keep it
  so (the tests count how often the other flights are read). The tab and
  the page only read; «Оноо оруулах» on a flight opens the app's score
  entry (below).
- V2's card in a tournament — a player's, a team's that plays one ball, a
  Four-Ball pair's — goes by `packages/core/src/tournament-card.js`: whose
  card a key of the roster opens, the round it opens on, the line the board
  gives it, the flight it stands in that round, who may go on to enter its
  strokes, and what its «Статистик» tab counts — V1's steps
  (`src/strokeplay-card.js`: `renderSpPlayerCard`, `headerHTML`) written
  out apart from any screen. V1's card still carries its own lines: change
  one, change the other — `scripts/test-tournament-card.mjs` holds V1's
  lines. V2 parts from them on purpose in seven places
  (`apps/mobile/README.md`, «The player's card»): a card is somebody's the
  roster itself holds; a tournament that is not stroke play has no cards;
  a Four-Ball pair has a card, its better ball; a member of a team that
  plays one ball has none; a card has been played in a round once the
  round holds a stroke; the flight is one the round's draw has; a round the
  tournament does not have is not asked for. What a card holds hole by hole
  and what its numbers come to is `strokeplay.js`'s (`spPlayerCard`,
  `spPlayerStats`, `fourballRound`), which V1's card reads too: a change
  there changes both apps. The hashtags a shared card carries are V1's rule
  (`src/tournament-results-page.js`: `hashtagOf`), written out in
  `tournament-page.js` (`tnHashtags`) and held to V1's line by
  `scripts/test-tournament-page.mjs`. The card only reads; «Оноо оруулах»
  under it opens the app's score entry (below).
- V2's Match Center — the page of a match-play tournament, a cup of two
  teams or a plain draw of singles — and the page of one match go by
  `packages/core/src/tournament-match.js`: the two teams' score and what
  settles a level cup, the matches sorted by what they are doing and laid
  out session by session, whose match is the member's own, who may go on to
  enter a match's holes and when, one match hole by hole, each session's
  score, every player's and every pair's record, the draw as «Хуваарь» reads
  it, and the cups that are over — V1's steps (`src/matchplay-view.js`:
  `scoreboardHTML`, `meBannerHTML`, `groupsHTML`, `cardHTML`, `detailHTML`,
  `standingsHTML`, `summaryHTML`, `statsHTML`, `historyHTML`;
  `src/matchplay-score.js`: `isFielded`, `canScore`; `src/app.js`:
  `mpScheduleTabHTML`) written out apart from any screen. V1's pages still
  carry their own lines: change one, change the other —
  `scripts/test-tournament-match.mjs` runs V1's module beside the file. V2
  parts from them on purpose in five places (`apps/mobile/README.md`, «The
  Match Center»): a match is known by the key it is kept under, not by the
  `id` written inside it; only a cup has a scoreboard; a cup that a playoff
  settled names its winner among the cups that are over; a side reads
  everywhere as the names the roster has; and what a record holds that it
  should not is read past, as though it were not there. That last is
  `packages/core/src/match-record.js` (`soundMp`, with
  `scripts/test-match-record.mjs`), through which the app's rules read a
  match-play record — the tournaments list reads a cup through it too — and
  a record that holds what it should comes back equal to what went in. The
  scoring itself — who is up, what a match is worth, when a cup is over — is
  `matchplay.js`'s, which V1's pages and its scorer stand on too: a change
  there changes both apps, and this step made none. (One made on `main` the
  same day did: the scoring reads a side, a number of holes and a session's
  key soundly itself — `matchSide`, `matchTotalHoles`, `isKey` — and
  `match-record.js` takes its caps from it. The file lives in
  `packages/core/src/`; `src/matchplay.js` only hands it on, so a change to
  the scoring is made in `packages/core`.) The pages only read, but
  for «Мэдэгдэл авах», the board page's switch: in match play the server
  sends a notice to whoever is listed each time a match is decided. A
  match's holes are still entered in V1's scorer.
- V2's results of a tournament go by
  `packages/core/src/tournament-results.js`: what kind of results a
  tournament has (a board's, a cup's, a draw of singles'); a board's lines
  in the order a table of results stands in — those with a place, those
  who missed the cut, those who are out, those with nothing in — who leads
  it or won it, and the field's numbers; a cup's two teams, when it is over
  and who took it, and every session with its matches; a draw's standings
  and who heads them — V1's model (`src/tournament-results.js`:
  `tnResultModel`, which `src/tournament-results-page.js` draws) written
  out apart from any screen. V1's sheet still runs on its own model:
  change one, change the other — `scripts/test-tournament-results.mjs`
  runs V1's model beside the file. V2 parts from it on purpose in seven
  places, which the head of the file names (`apps/mobile/README.md`, «The
  results», has them with the screen's own): which results a tournament
  has is the tournaments list's choice, so match play with nothing drawn
  has the board its record holds; a tournament still to come has none; a
  cup has a winner once it is over, and until then a side is ahead; a cup
  is over when the tournament is closed or every point is in — its last
  day, every ordinary match decided and no session waiting for its draw,
  or a playoff drawn; the playoff's session has no score; a session nobody
  is drawn in is left out; and what a record holds that it should not is
  read past. The ranking is the list's own (`tournament-list.js`:
  `tnBoards`), a match is the Match Center's card (`tournament-match.js`:
  `mcCards`), and the points are `matchplay.js`'s, which V1 reads too: a
  change there changes both apps. The page only reads. It prints the
  results itself and shares them as a picture it makes; V1's page, which
  the app's page links to and a shared result's link or QR code opens,
  still has the story and the carousel.
- V2's score entry of a tournament goes by
  `packages/core/src/tournament-score.js`: which flight or card an ask
  leads to, who may mark which card, the holes in the order the flight
  plays them and the hole it is on, what «+» and «−» make of a hole, each
  card's live place on the board, a Four-Ball pair's better ball, and two
  teams in a flight read as a match — V1's two pages
  (`src/strokeplay-score.js`: `renderSpGroupScorer`, `renderSpScorer`)
  written out apart from any screen. V1's pages still run on their own
  lines: change one, change the other —
  `scripts/test-tournament-score.mjs` runs V1's two pages beside the file.
  V2 parts from them on purpose in seven places, which the head of the
  file names (`apps/mobile/README.md`, «A tournament's score entry», has
  them with the screen's own): a hole is stepped, never typed, and never
  past 15; the holes are stepped through in the order the flight plays
  them, 18 leading on to 1; a flight does not wait for a player who has
  left; strokes are entered on a card that is somebody's — a player's own
  ball, or a team's one ball; a team's members are the ones the roster
  holds; only a flight the «Флайтууд» tab shows is entered, in a round the
  tournament has; and a flight no card stands in has nothing to enter.
  Who may mark a card, a flight's cards, the board and the match are
  `strokeplay.js`'s, and the stepper is `game-card.js`'s, which V1 reads
  too: a change there changes both apps. **The screen writes for real**,
  each thing where V1's store writes it (`src/store.js`: `saveTnSpScore`):
  a hole's strokes, a line of the log of who entered what, and from an
  admin's phone when the tournament was last changed
  (`apps/mobile/src/data/tournament-scores.ts`). It keeps no round among
  a member's own and moves no handicap — V1's scorer does both for a
  finished card (`finalizeSpRoundIfComplete`), the app neither
  (`TASKS.md`, «V2, a tournament's score entry»). The sheet to print is
  still V1's page.
- V2's score entry of a match goes by `packages/core/src/match-score.js`:
  who may enter a match's holes and from when, the hole the match is on
  and the holes that may be opened to correct, what a tap on one of the
  three results writes, what «undo» takes away, the changes that wait for
  the consent of whoever entered a hole and who may answer them, a match
  stopped for a while, and the places each step takes in the database —
  V1's scorer (`src/matchplay-score.js`: `renderScorerPage`) and the lines
  of V1's store it writes through (`src/store.js`: `saveTnMatchHole`,
  `proposeTnHoleChange`, `resolveTnHoleChange`, `setTnMatchSuspended`),
  written out apart from any screen. V1's page and store still run on
  their own lines: change one, change the other —
  `scripts/test-match-score.mjs` runs both beside the file. To do that it
  starts V1's store over a database kept in the test's own process
  (`scripts/stand-in-firebase.mjs`, put in the place of the three Firebase
  packages by `scripts/stand-in-firebase-hooks.mjs`): V1's store is built
  with the club's real settings, so the test starts it only once it has
  seen that the stand-in is what answers, and stops otherwise. V2 parts
  from V1 on purpose in ten places, which the head of the file names
  (`apps/mobile/README.md`, «A match's score entry», has them with the
  screen's own): every press names what it was made on — a tap its hole,
  «undo» the hole it takes away, an answer the request as it stood, a stop
  which way it goes — and is taken only while that holds; a tap that would
  change nothing writes nothing; a hole is opened only as far as the match
  goes; a request is approved only where its change could be entered now;
  whoever asked can take a request back; a request is its member's own
  only where there is a member; what a record should not hold is read
  past; only a match-play tournament's match is entered; and the places of
  a step go in together. Who is up, when a match is over, the wait for a
  tee time and whose consent a change asks are `matchplay.js`'s, and a
  match as a card is `tournament-match.js`'s, which V1 reads too: a change
  there changes both apps. **The screen writes for real**, each thing
  where V1's store writes it (`apps/mobile/src/data/match-scores.ts`): a
  hole's result with who entered it, a request and its answer, a match
  stopped, a line of the log of who entered what, and from an admin's
  phone when the tournament was last changed. **And the server sends the
  result of a match that a hole decides to every member who asked for the
  tournament's notices** (`functions/index.js`: `mcupMatchFinished`): the
  screen is never tried on a tournament that is being played.
- The database takes a tournament's strokes from a device in the club's
  list of devices (`mpDevices`), so V2 lists the phone for the member who
  is signed in, as V1's store lists a browser (`src/store.js`:
  `ensureDeviceAccess`). `packages/core/src/device-access.js` holds the
  rule — the role a member's device is listed with, when the entry that
  is there stands and what is written where it does not, and how a write
  the database refused is told from one that only failed — and
  `scripts/test-device-register.mjs` holds it to V1's lines. V1's store is
  not rewired to the file: change one, change the other. It parts from
  V1 in one place: a role the ladder does not have ranks under every one
  it has. The steps around the rule are the app's
  (`apps/mobile/src/data/listed-device.ts`, with tests; `device.ts` gives
  them the database and the phone's storage): the list is asked once
  while the app is open, a good answer is kept on the phone, and with no
  connection the kept one answers. **The entry is real**, and is written
  when the page of a stroke-play tournament is opened by a member who
  plays in it, by an admin or by a marshal; when the page of a match-play
  tournament is opened by one who may come to enter a match there — a
  player some match fields, a scorer some match was given to, an admin, a
  marshal (`match-score.js`: `scoresMatches`); and when either score entry
  opens — V1 writes it for every signed-in browser, on every page.
- V2 reads a tournament's record soundly before any of its rules sees it,
  once, where the app takes it from the database
  (`apps/mobile/src/data/tournament-read.ts`):
  `packages/core/src/tournament-record.js` (`soundTournament`) makes a copy
  that holds only what a record is made of (`sound-copy.js`) and in which
  each place the rules read holds the kind of thing it should, or is not
  there (`record-kinds.js`; match play through `match-record.js`). A record
  that holds what it should comes back equal, but for the log of who
  entered what, which no screen reads. A new place a rule comes to read is
  added there with its kind, and to `scripts/test-tournament-record.mjs`.
  V1's pages read the record as it is. `apps/mobile/README.md`, «How a
  tournament is read».
- V2 reads a game's record the same way, where the app takes it from the
  database (`apps/mobile/src/data/game-read.ts`, used by every read in
  `games.ts`, and handed to each change a transaction works out):
  `packages/core/src/game-record.js` (`soundGame`). The log of who entered
  what (`scoreAudit`) is left out; a stroke in figures is read as its
  number. A new place a game's rule comes to read is added there with its
  kind, and to `scripts/test-game-record.mjs`. `apps/mobile/README.md`,
  «How a game is read».
- V2 reads a member's notices the same way, where `onNotices` takes them
  (`apps/mobile/src/data/notifications.ts`): `packages/core/src/notice-record.js`
  (`soundNotices`). A game's day and time are read as the rules read them,
  so the notices the app removes are never more than the rules would
  remove from the records as they stand. A new place a notice's rule comes
  to read is added there, and to `scripts/test-notice-record.mjs`.
  `apps/mobile/README.md`, «How the notices are read».
- A member's notices go by one set of rules,
  `packages/core/src/notices.js`: a notice about a game is over when the
  game starts; several about one game are one row, led by the one that
  matters most (`noticeGroups`, `leadOrder`); a tournament's and a lesson's
  carry their own words; a link is taken only when it is a page of the app.
  V1's header bell and home list use them (`activeNotifCount`,
  `renderNotifications`), and V2's notices screen is built on the same
  ones. `scripts/test-notices.mjs` holds them to what V1 did.
- V2 keeps a notice after it is read, which V1 does not: it writes
  `readAt` (the database's clock) on the member's own record under
  `notifications/`, by a transaction that never makes a record — the
  server sends a phone notification for every record made there. V1 does
  not read the field; its bell still counts such a notice until V1 removes
  it. V2 removes what has had its time itself (a game started more than a
  day ago, a read notice with no start after seven days, an answered
  invitation): `apps/mobile/README.md`, «The notices».
- V2 speaks Mongolian and English (V1 also Korean). The choice is made on
  its Account screen and kept on the phone; V1's choice in the browser is a
  separate one. A V2 screen reads its words when it is drawn, so the root
  layout draws every screen again when the language changes
  (`apps/mobile/README.md`, «The language»).
- V2's club hub reads the member's food order by key, from sixty hours
  back (`orders/` keys are `o_<ms>_…`), and only while the hub is looked
  at — never the whole `orders/` list, which V1's «Миний захиалга» reads.
  One member's orders alone would need an index on `createdBy`: a rules
  change, not made.
- Coaching's first page in V2 goes by
  `packages/core/src/member-coaching.js`: the lessons a member has booked
  that are still to come and what can be done about each, the programs
  they asked to join and those on offer, the coaches and the order they
  come in, and the three changes a member makes there — a lesson
  cancelled, a request to move one taken back, a lesson whose time the
  coach withdrew taken off the list — V1's page (`src/coaching-page.js`:
  `renderHome`), its row for a program (`src/coaching-program-page.js`:
  `programCardHTML`), its notice to a coach (`src/app.js`: `coachNotify`)
  and the coaching writes of V1's store, written out apart from any
  screen, over the arithmetic both run (`coaching.js`,
  `coaching-programs.js`). V1's page still runs on its own lines: change
  one, change the other — `scripts/test-member-coaching.mjs` keeps V1's
  lines beside the file, and fails when V1's four files no longer have
  them. V2 parts from V1 on purpose in seven places, which the head of
  the file names (`apps/mobile/README.md`, «Coaching», has them with the
  screen's own): a record is read as far as it can be, and only under a
  key that can stand in an address; a lesson that names no coach or no
  time that can be found is shown as withdrawn; so many are listed and no
  more (sixty coaches, a hundred lessons, sixty programs in each list,
  two thousand times of one coach); a time that began more than an hour
  ago is not read (`apps/mobile/src/data/coaching.ts` reads a coach's
  times by key, from an hour back); every order V1 leaves to the database
  is set; a program asked for twice is listed once; and a change is
  checked before it is sent — nothing is written for a lesson the page
  did not offer the change for, and a cancel is not sent once the twelve
  hours have come by the database's clock. **The three changes are real**
  — a cancel opens the time again and sends the coach a notice — and the
  club's real coaching was neither read nor written while the page was
  built.
- A coach's own page, a lesson booked from it and a lesson moved to
  another time go, in V2, by `packages/core/src/lesson-booking.js`: which
  coach has a page, which of their times it shows and which can be taken,
  the weeks of a lesson that is repeated, when a lesson moves at once and
  when the coach is asked, and the three changes — a time booked, a
  lesson moved, a request left for the coach — with the notice each
  sends: V1's page of a coach and its two dialogs (`src/coaching-page.js`:
  `renderCoach`, `bookDialog`, `changeDialog`), the coaching writes of
  V1's store that they call and its notice to a coach, written out apart
  from any screen over the arithmetic both run, beside
  `member-coaching.js`. V1's page still runs on its own lines: change
  one, change the other — `scripts/test-lesson-booking.mjs` keeps V1's
  lines beside the file, and fails when V1's three files no longer have
  them. V2 parts from V1 on purpose in ten places, which the head of the
  file names (`apps/mobile/README.md`, «A coach's page, booking a lesson
  and moving one», has them with the screens' own): among them, a booking
  is checked before it is sent, against the coach and the times as they
  are read at the press and by the database's clock; when nothing was
  booked, why is said only as far as the database says when it is asked
  again; and what the member was shown is what is sent — a move that has
  become too late is told so, and is not turned into a request unasked.
  **The three changes are real**, each sends a coach a notice, and the
  club's real coaching was neither read nor written while they were
  built.
- A program's own page, a request to join it and that request taken back
  go, in V2, by `packages/core/src/program-joining.js`: who is shown a
  program, its prices each by the place it is kept at, who can ask to
  join, and the two changes — a request left for the coach at one of the
  prices, and that request taken back — with the notice each sends: V1's
  page of a program and its dialog (`src/coaching-program-page.js`:
  `renderProgramPage`, `joinDialog`), the two writes of V1's store that
  they call and its notice to a coach, written out apart from any screen
  over the shapes both run (`coaching-programs.js`), beside
  `member-coaching.js`. V1's page still runs on its own lines: change
  one, change the other — `scripts/test-program-joining.mjs` keeps V1's
  lines beside the file, and fails when V1's three files no longer have
  them. V2 parts from V1 on purpose in eight places, which the head of
  the file names (`apps/mobile/README.md`, «A program's page, joining and
  leaving», has them with the screens' own): among them, a price is known
  by the place it is kept at, and can be asked for only where a request
  for it can be kept as the member is shown it; a request is checked
  before it is sent, against the coach, the program and the member's own
  request as they are read at the press; and a request is taken back by
  removing what is there of it. **The two changes are real** — each sends
  the coach a notice — and the club's real coaching was neither read nor
  written while the screens were built.
- A coach's own desk goes, in V2, by `packages/core/src/coach-desk.js`:
  who has a desk, what it lists — the coach's times to come day by day
  with who booked which, the requests to move a lesson, the coach's
  programs with who asked to join each, and the coach's own words —
  which times a day's shape opens, and the nine changes a coach makes
  there — times opened, a time taken back, a lesson cancelled, a request
  to move one granted or turned down, the coach's words saved, a program
  shown, hidden or removed, and a request to join one taken off — with
  the notice a member is sent: V1's desk (`src/coaching-page.js`:
  `renderDesk`; `src/coaching-program-page.js`: `deskProgramsHTML`,
  `wireDeskPrograms`), the coaching writes of V1's store that it calls
  and its notice, written out apart from any screen over the arithmetic
  and the writes both run (`coaching.js`, `coaching-programs.js`), beside
  `member-coaching.js`. V1's page still runs on its own lines: change
  one, change the other — `scripts/test-coach-desk.mjs` keeps V1's lines
  beside the file, and fails when V1's four files no longer have them.
  V2 parts from V1 on purpose in ten places, which the head of the file
  names (`apps/mobile/README.md`, «A coach's own desk», has them with
  the screens' own): among them, a change is checked before it is sent,
  against the desk as it is read at the press and the row as it was
  pressed on; the hour is the database's, not the phone's; and a program
  is removed with every request that is kept for it at the press. **The
  nine changes are real** — a time opened can be booked at once, and a
  cancel, an answer to a request, a program removed and a request taken
  off each send a member a notice — and the club's real coaching was
  neither read nor written while the screens were built.
- A coach's program form goes, in V2, by
  `packages/core/src/program-form.js`: who has the form, what it opens
  on — a program as it is kept, read as far as it can be, or an empty
  one — what is kept of what was typed, what a step still lacks, the
  sizes and the plainness a picture is tried at for the poster and its
  small picture, and the save, checked at the press: V1's form
  (`src/coaching-program-page.js`: `renderProgramWizard`, `newDraft`,
  `shrink`, `saveDraft`), the picture it reads (`src/media.js`:
  `readImageFile`) and the write of V1's store it calls
  (`saveCoachProgram`), written out apart from any screen over the
  shapes and the write both run (`coaching-programs.js`), beside
  `program-joining.js` and `coach-desk.js`. V1's form still runs on its
  own lines: change one, change the other —
  `scripts/test-program-form.mjs` keeps V1's lines beside the file, and
  fails when V1's three files no longer have them. V2 parts from V1 on
  purpose in ten places, which the head of the file names
  (`apps/mobile/README.md`, «A coach's program form», has them with the
  screen's own): among them, a save is checked before it is sent,
  against the coach's record and the program's place as they are read
  at the press; a new program has one key, given as the form opens, so
  that a second press never makes a second program; and a program is
  stamped by the database's clock. **The two saves are real** — a
  program that is shown is what every member reads from that moment —
  and the club's real coaching was neither read nor written while the
  form was built. With it nothing of coaching opens V1's page from the
  app.
- The formats' rulebooks go, in V2, by
  `packages/core/src/format-rules.js`. The words stay where V1 has them:
  `packages/core/src/mcup-rules.js`, HTML, which V1 shows letter for
  letter and which is not to be reshaped for the app. The new file
  *reads* that HTML into a document a screen without HTML draws —
  opening blocks and folded parts; a paragraph, a line of a list, a
  worked example, a key line; bold words and line breaks — and names
  which rulebook a tournament has (V1's `tnInfoHTML`,
  `tnTeamRulesHTML`) and which a game has (V1's game page,
  `casualTeamRulesHTML`). It reads a closed set of tags and attributes
  and throws on anything else. **After an edit of `mcup-rules.js`, run
  `npm run test:mp`**: `scripts/test-format-rules.mjs` fails where the
  app would show the edit wrongly, holds every word of every rulebook
  to the HTML, and keeps V1's three choosing lines beside the file,
  failing when `src/app.js` no longer has them. V1 is not rewired to
  it. In the app: `src/play/format-rules-model.ts` and
  `format-rules.tsx` — a tile on a tournament's «Мэдээлэл», a row on
  the page of a game played two a side (`apps/mobile/README.md`, «The
  format's rulebook»). Nothing is read from or written to the database
  for it.
- The home's banners go, in V2, by `apps/mobile/src/home/banner-model.ts`
  (with `newsRows` of `src/club/club-model.ts`, which the hub's «Мэдээ»
  goes by too): which news takes the banner — the newest six with a
  title — how tall the banner is (16 to 9 of the phone's width, 160 to
  280 points), whose turn is next, where a picture stands in a box that
  is not its own shape (the part the admin chose: `posX`, `posY`, as a
  web page's «object-position»), and the sponsor's record read soundly,
  with the strip's height (the picture's own shape, to 358 by 100 at
  most). The screen's part is `src/home/home-banner.tsx`. They show
  what the console's «Мэдээ» page keeps — `news/` and `sponsor` — by
  the owner's word of 2026-12-17: a large banner at the top of the
  home, a thin sponsor's banner, and the news. A picture is a web
  address, or an upload kept as a «data:» address of a JPEG, PNG, WebP
  or GIF; any other «data:» address is dropped. Nothing is written.
  **A track the app moves by itself must not take the end of a glide
  for a finger**: an iPhone ends the app's own move that way too — the
  fault that made a tournament's sponsors miss every second turn — and
  an iPhone's track does not move back by itself when what it holds
  grows shorter, so the app puts it there (`apps/mobile/README.md`,
  «The home's banners»).
- The home's weather, its three ways out and the last game go, in V2,
  by `apps/mobile/src/home/home-weather.ts` and
  `apps/mobile/src/home/last-round.ts` (the screen's part is
  `src/home/home-extras.tsx`) — the owner's choice of 2026-12-17. The
  weather is the next game's course's — the club's own with none, and
  for a course typed by hand — read for the hour it is now on the
  forecast's clock, by V1's shared rules
  (`packages/core/src/weather.js`) and the game page's request; it is
  asked for once the games are read, while the home is in front, and
  when the hour turns; with no forecast there is no weather. The last
  game is the newest played game the member is in a flight of with a
  hole on the card, for as long as it is the last (V1: seven days),
  gross and to par — no net: V2 works out no handicap. **The home asks
  for the newest eight pieces of news by key**
  (`src/data/club.ts`: `onLatestNews`), which needs no index in the
  rules: a piece's key begins with the moment it was made, on both
  admin pages. **A page that writes news must keep its keys so**, or
  its pieces will not reach the home's banner
  (`apps/mobile/README.md`, «The home's weather, ways out and last
  game»).
- The club's members as a list shows them go, in V2, by
  `packages/core/src/member-list.js`: who is listed, the circles the list
  is cut by and how many members each holds, a member's own circles by
  name, a member's Handicap Index® as GHIN® gave it, a member's bank
  details as they are shown and copied, and the write that follows a
  member or stops following — V1's page and its two dialogs
  (`src/app.js`: `renderUsersList`, `showUserDetailsModal`,
  `showBankDetailsModal`) and the lines of V1's store they call
  (`src/store.js`: `loadAllUsers`, `followUser`, `unfollowUser`), written
  out apart from any screen. V1's page still runs on its own lines:
  change one, change the other — `scripts/test-member-list.mjs` keeps
  V1's lines beside the file, and fails when V1's two files no longer
  have them. V2 parts from V1 on purpose in nine places, which the head
  of the file names (`apps/mobile/README.md`, «The members' list», has
  them with the screen's own): among them, a record is read as far as it
  can be; a member is listed under the key the record is kept at; an
  account number and an IBAN are shown whole or not at all, and what is
  copied is what is shown; following is one write to both places; and a
  Handicap Index® is read only as GHIN® writes one. **The star is
  real** — it writes whom the member follows — and the club's real
  members were neither read nor written while the screen was built. The
  app has one more module for it, `expo-clipboard`, through which a
  number is copied.
- The club's ranking as a page shows it goes, in V2, by
  `packages/core/src/club-ranking.js`: the rows in their order, a row's
  place, its name, its points with one figure after the point, how it
  moved since the ranking before, and which row is a member's own —
  V1's page and the panel on its home page (`src/app.js`:
  `renderRankingPage`, `renderHomeRanking`, `rankingRowHTML`,
  `rankingDeltaHTML`, `formatRankingPoints`), written out apart from any
  screen. V1's pages still run on their own lines: change one, change the
  other — `scripts/test-club-ranking.mjs` keeps V1's lines beside the
  file, and fails when V1's two files no longer have them. How an upload
  becomes a ranking is V1's still, untouched
  (`packages/core/src/ranking.js`, `mergeRankingUpload`), and the test
  makes its rankings with it. V2 parts from V1 on purpose in five places,
  which the head of the file names (`apps/mobile/README.md`, «The
  ranking», has them with the screen's own): the record is read as far
  as it can be, a thousand rows at most; a place is a whole number from 1
  to 9,999; points take one figure after the point only where they are a
  number written plainly, and any other word is shown as it stands or not
  at all; a row is new only against a ranking before; and the member's
  own row is found, by name — a name is not a member, and an upload that
  names the member is asked for in `TASKS.md`. The screen only reads, at
  each visit; the club's real ranking was not read while it was built.
  Its two other tabs, «Eagle · Birdie» and «Статистик», are the next
  entry's.
- A season of the club in numbers goes, in V2, by
  `packages/core/src/club-seasons.js`: which years the club has played
  tournaments in and which of them a page opens on; one season's
  tournaments, the people in them, the rounds finished and the matches
  decided, its lowest round, its formats and who won what in it; and
  where its eagles and birdies fell, course by course and hole by hole —
  V1's model of its statistics page (`src/club-stats.js`: `seasonYears`,
  `defaultSeasonYear`, `seasonStats`, `championsWall`, `holeStats`, which
  `src/public-home.js` draws), written out apart from any screen. V1's
  page still runs on its own model: change one, change the other —
  `scripts/test-club-seasons.mjs` runs V1's model beside the file. The
  file works nothing out of a tournament a second time: who won is the
  tournaments' list's reading, the lowest round a results page's, a card
  the score entry's; it adds up. V2 parts from V1 on purpose in nine
  places, which the head of the file names (`apps/mobile/README.md`, «A
  season's eagles and birdies, and its figures», has them with the
  screens' own): among them, a season is the year of a tournament's
  first day as the list reads a day; of a tournament still to come only
  itself, its format and its people are counted; a person is counted
  once; of rounds level on the lowest the earliest is named; eagles and
  birdies are counted in one place, over every card with a hole in; and
  what stands level is ordered the same on every phone. The two tabs of
  the ranking's screen that show it only read, and are told of every
  change while one of them is looked at; the club's real tournaments
  were not read while they were built. With this step V2's reading of a
  tournament holds its first day and its last to a short word, and the
  member a saved line names to a key (`tournament-record.js`).
- A member's own page goes, in V2, by three files of
  `packages/core/src`, each apart from any screen. `ghin-record.js`: the
  two records the server keeps of what GHIN® said of a member — the
  golfer with their index, and the scoring record — copied for a page to
  read, every place held to the kind of thing it should hold and to the
  length the server keeps it at; the rules of `ghin.js` read the copy as
  they read the record. `index-history.js`: the chart of the index over a
  year, V1's own places to the tenth of a pixel (`src/ghin-history.js`).
  `member-profile.js`: who the member is as the page reads them, and the
  six figures it counts — the games they are in, the ones they made and
  the ones they were invited to, who follows them, whom they follow, the
  circles they are in — which V1's page carries inline (`src/app.js`:
  `renderProfile`, `mountGhinScores`). V1's page still runs on its own
  lines: change one, change the other — `scripts/test-ghin-record.mjs`,
  `scripts/test-index-history.mjs` and `scripts/test-member-profile.mjs`
  run V1's lines beside each file. V2 parts from V1 on purpose where the
  heads of the files say (`apps/mobile/README.md`, «The member's own page
  (19)», has them with the screen's own): each record is read as far as
  it can be; the day a record was read counts for the chart only where it
  is a day a record can be of; 'all' is no circle of a member's own; a
  game's invited members are a list, or the map a database makes of one;
  who follows whom is counted as the members' list reads it; and a number
  nought is kept with no sign (`record-kinds.js`: `plainNumber`), on the
  members' list too. The page shows a handicap only as GHIN® gave it, to
  a member who is shown GHIN® (`ghin.js`: `GHIN_STAGE`): the app works
  out no index of its own. **The page writes nothing**; where what the
  server keeps is a day old or not there it asks the server to read GHIN®
  again, as V1's page does — the one thing on it that reaches the real
  GHIN® service — and neither the club's database nor the server was
  touched while it was built.
- The member a phone is signed in as, and the form they set their own
  details on, go in V2 by two files of `packages/core/src`, each apart
  from any screen. `member-session.js`: the member as far as the app
  reads them — each place a screen reads held to the kind of thing it
  should hold, a place that holds anything else as though it were empty,
  a place no screen reads not carried at all, and the member's id the key
  the record is kept at, never what the record says of itself. The app
  takes the member in at one place, its session
  (`apps/mobile/src/data/session-watch.ts`), and reads them there by this
  file: when the phone's identity changes, and when a screen asks
  (`refresh`, after a save of the form) — not while the app runs, so what
  an admin changes reaches a phone at its next sign-in or start.
  `member-settings.js`: the form's rules — the record as the form reads
  it, what was typed as it would be kept, what stands in the way of a
  save, what a save changes and the one write that makes it, whether a
  username is somebody else's, and the steps of saving in V1's order —
  which V1's page carries inline (`src/app.js`: `profileFormInner`,
  `wireProfileForm`, `setPasswordFor`; `src/store.js`: `adminUpdateUser`,
  `saveUser`, `writeMember`, `setMemberPassword`). V1's form still runs
  on its own lines, and V1 keeps the record as it stands for its session:
  change one, change the other — `scripts/test-member-session.mjs` and
  `scripts/test-member-settings.mjs` run V1's lines beside each file. V2
  parts from V1 on purpose where the heads of the files say
  (`apps/mobile/README.md`, «The member's own details (20)», has them
  with the screen's own): a save writes the places the member changed and
  no others, both halves of the record at once; a name is kept as it is
  shown; a username is somebody else's where it reads the same, capitals
  aside, and is held against the others' only where the member changed
  it; nothing is sent from a phone that does not reach the database; and
  the server is asked to read GHIN® after a save only where the member's
  number is another one. **A save is REAL**: it writes `users/{id}` and
  `userPrivate/{id}`, with a new password the server sets the one the
  member signs in with, and looking a GHIN® number up reaches the real
  GHIN® service through the server — neither the club's database nor the
  server was touched while it was built.
- The welcome in V2 (`/welcome`, 21b) says V1's own words: the eight a
  member reads there are those of V1's card (`src/i18n.js`:
  `onboardWelcome`, `onboardStep1Title` to `onboardStep3Body`,
  `onboardDone`; `src/app.js`: `maybeShowOnboarding`, `showOnboarding`),
  copied into the app's dictionary, and
  `apps/mobile/test/welcome-model.test.ts` fails when the two no longer
  agree: change one, change the other. Nothing else is shared, and there
  is no file of `packages/core` for it. V1's card is laid over its home
  page and marks a browser (`golfup_onboarded`); the app's is a screen
  between the sign-in and the tabs and marks a phone (`ubgolf_welcomed`);
  neither knows of the other's mark. V1 holds its card back until a
  member with no username or no name has filled V1's form in
  (`needsProfileCompletion`); the app has no such step (`TASKS.md`, «V2,
  the welcome»).
- The tournaments on V2's home (01) go by V1's own rule, shared:
  `packages/core/src/tournament-list.js` `tnFeatured` is V1's
  `tnFeaturedList` (`src/app.js`), and `scripts/test-tournament-list.mjs`
  holds the two against each other word for word — change one, change the
  other. V1's page is not rewired to it. The admin's `homeHidden` keeps a
  tournament off the home in both, and nowhere else. A band is the
  tournaments list's row (03b) drawn on navy.
- V2's score entry (09) enters match play, Skins, Stableford and Four-Ball
  as it enters stroke play — the same strokes in the same place — and
  reads them with the calls V1's scorer makes
  (`packages/core/src/game-formats.js`); the two other writes are V1's own
  places, `games/{id}/holeOverrides/{pair key}/{n}` with its audit line,
  and `games/{id}/pairing/{flight − 1}`. A pair key is two sides' ids
  sorted and joined by «+» (a Four-Ball team's id is itself such a key),
  so a key the database cannot hold is never written. Scramble and
  foursome play one ball a team: a team has a row, its ball written to
  `games/{id}/teamScores/{team key}/holes/{n}` with an audit line
  `kind: 'team'`, V1's place; a team's key is its two players' pair key,
  a player with no team keeps a card of their own, and a player in a team
  takes no strokes of their own.
- A member's food orders in V2 go by
  `packages/core/src/member-orders.js`: whose an order is and the order
  they come in, an order as far as it can be read, where it stands and
  its four steps, whether it is still on its way, and how far back a read
  of `orders/` reaches — V1's two pages (`src/app.js`: `renderMyOrders`,
  `orderStatusChip`, `renderOrderDetail`) and the lines of V1's store
  they go through (`src/store.js`: `onOrdersChanged`, `onOrderChanged`),
  written out apart from any screen. V1's pages still run on their own
  lines: change one, change the other — `scripts/test-member-orders.mjs`
  keeps V1's lines beside the file, and fails when V1's two files no
  longer have them. V2 parts from V1 on purpose in seven places, which
  the head of the file names (`apps/mobile/README.md`, «The member's
  orders», has them with the screens' own): an order is known by the key
  it is kept under; it is read as far as it can be; of two made the same
  moment the later key comes first; a time asked for is read only where
  it is one; an order is «on its way» — with the kitchen, or waiting to
  be paid for — for twelve hours after it was made or after the time it
  was asked for, and history after that; an order's page is the member's
  own order's; and the orders are read from the newest back, five hundred
  at first and twice as many each time earlier ones are asked for, to
  eight thousand (`apps/mobile/src/data/orders.ts`). The hub's row and
  the list go by the one rule for «on its way» (`isOnWay`). Both screens
  only read, and only while they are looked at; the restaurant's real
  orders were not read while they were built.
- Ordering food in V2 goes by `packages/core/src/food-order.js`: the
  menu's order and its categories, what a search looks through, a dish's
  words by language, what a cart holds and comes to, the games an order
  can be for, the times that can be asked for, what an order is asked for
  before it is sent, and the order as it is saved — V1's two pages
  (`src/app.js`: `renderFoodOrder`, `renderCheckout`) and the lines of
  V1's store they go through (`src/store.js`: `loadMenu`, `loadTables`,
  `createOrder`), written out apart from any screen. V1's pages still run
  on their own lines: change one, change the other —
  `scripts/test-food-order.mjs` keeps V1's lines beside the file, and
  fails when V1's two files no longer have them. V2 parts from V1 on
  purpose in twelve places, which the head of the file names
  (`apps/mobile/README.md`, «The food menu and the checkout», has them
  with the screens' own): a dish and a table are known by the key they are
  kept under; a dish with no name, or with no price that is a whole number
  above nought, is not on the menu; a second name is shown only where it
  says something else; a search is trimmed; one dish is ordered 99 times
  at most; what can no longer be had is not sent; what is typed is kept to
  a length; a time is asked for today or tomorrow, on the ten minutes, and
  not gone by; with no table on record a table is not offered; the
  member's games stand in the order of their start; every dish is asked
  for by naming no category; and a menu has sixty categories at most. The
  menu and the tables are read through the same file, which reads past
  what a record should not hold. **«Захиалах» writes for real**
  (`apps/mobile/src/data/food.ts`): one record at `orders/{id}`, V1's
  field for field and paid at the clubhouse — so the kitchen's screen
  (`#/kitchen`) and the kitchen's tray app have it at once, and the day's
  count takes it in. There is no test kitchen: the screen is never tried
  against the restaurant.
- Entering a casual game's card is one set of rules,
  `packages/core/src/game-card.js`: who marks whom, what «+» and «−» make
  of a hole, the hole a group opens on, who ends the round, the figure
  beside a name. V1's scorer (`src/game-score.js`) and V2's score entry
  both follow them; `scripts/test-game-entry.mjs` holds them to what V1's
  page did. V2 writes a stroke where V1's store does
  (`apps/mobile/src/data/scores.ts`) — **real strokes, on real games** —
  and writes no `rounds/` record: a round entered in V2 does not move V1's
  own index (the owner's decision, 2026-12-07: it stays so, and the server
  does nothing for such a round either). V2 holds unsent strokes only
  while the app is open (Firebase JS SDK); its README says so.
- A score card's rules are shared: `packages/core/src/scorecard.js` (a
  stretch summed, a hole called against par, how the front nine, back nine
  and 18 net are ranked). V1's printed card (`src/scorecard.js`) and V2's
  screen both use it; each passes the handicap a player plays off — V1's
  `gamePlayingHcp`, V2 only the one entered by hand for the game — so for
  a player with no hand-entered HCP the two cards can differ.
  `scripts/test-scorecard.mjs` holds V1's printed reports.
- `packages/core/src/qr.js` draws a QR code with no package (V2's
  scorecard); V1 still uses the `qrcode` package, which
  `scripts/test-qr.mjs` holds the shared one to.
- Making a game is one set of rules, `packages/core/src/game-create.js`
  (the checks, the tee-time hold and confirmation, the record, who is
  told), which the V2 wizard runs. V1's create page (`renderCreateGame`)
  still carries the same rules inline: change one, change the other —
  `scripts/test-game-create.mjs` holds the records V1 saved.
- **V2 has no test system behind it.** It writes to V1's database and books
  through V1's functions: a game made in the app is real, a tee time
  picked in it is a booking at the club, a join or a leave on a booked
  tee time — and a player the organiser adds or removes — changes the
  players on that booking, an invitation is a notice on a member's phone,
  a booked game's page asks the club about the booking's money, an edit
  changes the game for everyone in it, and deleting a booked game cancels
  its tee time at the club. Never try the booking against the club's
  system; `apps/mobile/README.md` («Making a game», «Editing a game and
  deleting it», «Joining a game and leaving it», «The organiser's hand on
  the players», «The booking's money») says how they were checked instead.
- A game can be for its organiser's followers only: `audience: 'followers'`
  (the owner, 2026-11-29). Only V2 offers the choice; `canSeeGame` hides
  such a game from the others in both apps, and V1's edit page keeps it.
  V2's edit sets a game to one of the two — everyone, or the followers —
  and clears V1's circles and «invited only» when it does; left alone,
  they stay as they are.
- Mongolian wording puts the number first, as it is said (the owner,
  2026-12-07): «3-р флайт», «12-р нүх», «1-р алхам» — not «Флайт 3». A
  numbered day is «1 дэх өдөр», «2 дахь өдөр» (дэх after 1, 4, 9; the
  owner's correction the same day), and a date is «5-р сарын 19». A label
  with its value stays as it is («HCP 14», «Салхи 4 м/с»). V2 names formats
  as the Rules of Golf do (Stroke play, Four-Ball, Foursomes). V1's own
  words are unchanged.
- The hole's map opens inside the V2 app, in a frame that is the map's
  alone (2026-12-16; `apps/mobile/README.md`, «The hole's map in a frame»):
  only `course.ubgolf.club` loads in it, a link that leaves the map goes to
  the in-app browser, and the frame's rules are plain functions
  (`apps/mobile/src/score/hole-map-model.ts`). The web view gives the page
  the phone's position, so **no other site is ever to be let into that
  frame, and the web view is not to be used for another page as it
  stands**. The app itself asks for the position since then: `app.json`
  declares it, and the stores' forms have to say so.
- A tournament's results are shared from the V2 app as a picture the phone
  makes of a view (2026-12-16; `apps/mobile/README.md`, «The results as a
  picture»). The view is laid out at its full size — 1080 pixels by 1350
  on every phone, in units of three pixels — and shown scaled; the
  capture is asked for no size, which would mean points on an iPhone and
  pixels on Android. What stands on it is a plain function of the
  results' own model (`apps/mobile/src/play/results-picture-model.ts`),
  and nothing on it grows: what does not fit is cut short or counted. A
  browser's build makes no picture (`results-picture-run.web.ts`): no
  file the web build reaches may import the capture package.
- While V2 is built, V1 gets bug fixes only.

## Known Cautions

- `src/app.js` is large and contains most UI logic. Keep edits focused.
- PowerShell may display Mongolian text as mojibake, but files can still be UTF-8.
- Do not rename Firebase project IDs or localStorage keys casually; it may break live data/session behavior.
- Functions are currently 1st Gen. Do not migrate to 2nd Gen without planning because Firebase does not upgrade 1st Gen functions directly.

## Useful Checks

```bash
npm run build
git diff --check
git status --short
```

For hosting deploy:

```bash
firebase deploy --only hosting
```

For functions deploy:

```bash
firebase deploy --only functions
```
