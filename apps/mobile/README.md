# UB Golf — V2 mobile app

Expo SDK 58 (React Native 0.88), TypeScript, Expo Router. The same Firebase
project as V1 (`golfup-app`), the same Cloud Functions, the same data: V1 and
V2 run side by side.

```bash
cd apps/mobile
npm install
npx expo start        # then scan the QR with Expo Go, or press i / a / w
npm run typecheck
npm test
npx expo lint         # the first run sets ESLint up (see «Lint» below)
```

No developer account is needed to run it in Expo Go or a simulator.

## Layout

| Folder | What is in it |
|---|---|
| `src/app/` | Routes only (Expo Router): `sign-in`, `welcome` (the screen a phone shows once, after the sign-in and before the tabs), the five tabs in `(tabs)/`, and, over the tabs with no bottom bar, `new-game` (the wizard), `edit-game/[id]` (the wizard opened on a game that is made, to edit it or delete it), `join/[id]` (the step before joining a booked tee time), `score/[id]` (score entry), `scorecard/[id]` (the card, when score entry opens it), `tournament-score/[id]` (a tournament's score entry), `tournament-flight/[id]` and `tournament-card/[id]` (a flight's card and a player's, when a tournament's score entry opens them), `match-score/[id]` (a match's score entry), `menu` and `checkout` (the restaurant's menu, and the step that sends an order), `book-lesson/[coach]/[slot]` and `move-lesson/[coach]/[slot]` (the step that books one of a coach's times, and the step that moves a lesson to another time), `join-program/[coach]/[id]` (the step that asks to join a program), `open-times` (the step a coach opens times with), and `new-program` and `edit-program/[id]` (the form a coach makes a program with, and the same form opened on a program of their own). «Тоглох» is a stack of its own (`(tabs)/play/`): the games list, a game's page over it, a game's scorecard (`scorecard/[id]`), a tournament's page (`tournament/[id]`), the page of one of its flights (`flight/[id]`), a card in it (`card/[id]`), the page of one of its matches (`match/[id]`) and its results (`results/[id]`). So is Account (`(tabs)/account/`): the member's screen, and over it their notices, their own page (`profile`) and the form for their own details (`settings`). And so is «Бусад» (`(tabs)/club/`): the hub, the member's food orders over it (`orders`), one order's own page (`orders/[id]`), coaching (`coaching`), a coach's own page over it (`coaching/c/[id]`), a program's (`coaching/p/[coach]/[id]`), a coach's own desk (`coaching/desk`) and the form for their own words (`coaching/words`), the members' list (`members`) and the ranking (`ranking`) |
| `src/data/` | Everything that talks to Firebase or the functions. Screens never import `firebase/*`. A tournament is read soundly on its way in (`tournament-read.ts`, with tests; see «How a tournament is read»), and so is a game (`game-read.ts`, with tests; see «How a game is read»), and the member's notices (`notifications.ts`; see «How the notices are read»). The phone's place in the club's list of devices is `device.ts`, and its steps — apart from the database and the phone's storage — `listed-device.ts`, with tests. A match's holes are `match-scores.ts`; the restaurant's menu, its tables and the order the checkout sends are `food.ts`; the food orders as they are read — the newest of them, the last hours' and one by its key — are `orders.ts`; coaching as it is read — the coaches and one coach by themselves, their times and one time asked after alone, the member's lessons and the request to move one, the programs and one coach's own, and one program by itself with the member's request to join it, its place on their own list and its poster — is `coaching.ts`, and what a member changes there — a lesson cancelled, a request taken back, a withdrawn lesson dropped, a time booked, a lesson moved or asked to be moved, a program asked for and that request taken back — `coaching-changes.ts`; what a coach reads of their own besides — the bookings of their times, the requests to move a lesson that wait on them, and who asked to join each of their programs — is in `coaching.ts` too, what a coach changes on their own desk — times opened, a time taken back, a lesson cancelled, a request to move one granted or turned down, their own words saved, a program made or changed with its poster, a program shown, hidden or removed, and a request to join one taken off — is `desk-changes.ts`, and what a phone keeps of the day its coach opened last `coach-form.ts`; other members as far as a screen needs them — the public list, whom the member follows and the write that follows a member or stops, the numbers of the members a coach's own desk names, and one member's bank details — are `members.ts`, and the phone's clipboard, which the app writes a line to and never reads, `clipboard.ts`; the club's ranking as it is read — the moment it was uploaded, and its rows from the first on — is `ranking.ts`; and what the server keeps of the member at GHIN® — the golfer with their index, and the scoring record — with the two askings that have the server read GHIN® again and the one that has it look a number up, is in `ghin.ts`, and the member's own record read afresh in `members.ts`; what the form for a member's own details reads and sends — both halves of their record, everybody's public record at a save that changes a username, the one write of the changed places, and the server setting the member's password — is `settings.ts`; and the member the session holds is read, kept as the phone's identity changes and read again when a screen asks by `session-watch.ts`, apart from React and from Firebase, with tests, which `session.ts` and `use-session.tsx` hand to the screens; and the phone's own mark that the welcome was shown is read and kept by `welcome.ts` |
| `src/home/` | The home screen's rules, as plain functions with tests; the tournaments it shows as rows (`home-tournaments.ts`, with tests) and their bands (`home-tournaments-view.tsx`); what its news banner and its sponsor's strip show (`banner-model.ts`, with tests) and the two themselves (`home-banner.tsx`) |
| `src/play/` | The games list's, the tournaments list's, the game page's, the join step's and the scorecard's rules: what a row, a page, the step and a card show, worked out from the data alone, with tests; what an organiser is told about a player they add, remove or invite (`manage-model.ts`, with tests); the tournaments list's screen (`tournament-list.tsx`), which is the other half of the «Тоглох» tab; a tournament's page — what it shows (`tournament-model.ts`, with tests) and its screen (`tournament-screen.tsx`); its «Флайтууд» tab and the page of one flight — what they show (`flights-model.ts`, with tests), the tab (`flights-view.tsx`) and the page (`flight-screen.tsx`); a card in a tournament — what it shows (`player-card-model.ts`, with tests) and its screen (`player-card-screen.tsx`); a match-play tournament's Match Center, its draw and the page of one match — what they show (`match-model.ts`, with tests), the two tabs (`match-view.tsx`) and the page (`match-screen.tsx`); a tournament's results — what they show (`results-model.ts`, with tests) and their screen (`results-screen.tsx`); the results as a picture to share — what stands on it (`results-picture-model.ts`, with tests), the picture itself (`results-picture.tsx`), the phone making an image of it and handing it to the share sheet, with a browser's twin that makes none (`results-picture-run.ts`, `results-picture-run.web.ts`), and the panel that shows it (`use-picture.tsx`); a game's result as that picture — what stands on it (`game-picture-model.ts`, with tests) and how wide a line of its letters is (`picture-letters.ts`, with tests); what stands under a board and under the matches alike, the partners and the wish to be told (`tournament-under.tsx`); the scorecard's screen, which two routes show, and the table of a card's holes that it and a flight's page both draw, with the marks a tournament card draws too (`card-grid.tsx`); and `use-booking-money.ts`, with which a game's page keeps its tee-time booking's money fresh |
| `src/score/` | Score entry: what the screen shows and what a tap writes (`score-model.ts`, with tests), its parts and its sheets, the flight's card under its rows (`flight-card.tsx`) with which of its two nines is in sight (`card-pages.ts`, with tests), and the six other formats' reading of the strokes under the rows with what its two presses write and a flight's teams of one ball (`format-model.ts`, with tests) and the tile and sheet that draw it (`format-panels.tsx`); a tournament's score entry — what it shows and what a tap writes (`tournament-score-model.ts`, with tests), its screen (`tournament-score-screen.tsx`), its parts and its sheets, whether the phone is on the club's list of devices (`use-device.ts`) and for how long a place that moved says so (`use-place-moves.ts`); a match's score entry — what it shows and what a tap writes (`match-score-model.ts`, with tests), its screen (`match-score-screen.tsx`), its parts and its sheets, and the rest after a hole that came in from another phone (`use-rest.ts`); and the hole's map in a frame inside the app, for all three — the row that opens it (`hole-map.tsx`), the frame (`hole-map-frame.tsx`), the map's page on a phone and in a browser (`hole-map-page.tsx`, `hole-map-page.web.tsx`), and the frame's rules (`hole-map-model.ts`, with tests) |
| `src/create/` | Making a game: the draft the three steps edit and what they show (`wizard-model.ts`, with tests), the steps, the pickers and their parts |
| `src/edit/` | Editing a game and deleting it: the draft the three steps edit, which of its fields the organiser changed, what the save will change and what a delete takes with it (`edit-model.ts`, with tests), and the steps, drawn with the wizard's parts |
| `src/club/` | The club hub's rules (`club-model.ts`, with tests): the member's food order that is on its way, and the news; the member's orders and an order's own page — what they show (`orders-model.ts`, with tests), their screens (`orders-screen.tsx`, `order-screen.tsx`) and the parts both are drawn from (`order-parts.tsx`) |
| `src/coaching/` | Coaching's first page: what it has to read and what it shows (`coaching-model.ts`, with tests), what it reads and when (`use-coaching.ts`), its screen (`coaching-screen.tsx`) and the parts it is drawn from (`coaching-parts.tsx`); a coach's own page, the step that books a time and the step that moves a lesson — what each shows (`coach-model.ts`, `book-model.ts`, `move-model.ts`, all with tests), what the three read and when (`use-coach.ts`), their screens (`coach-screen.tsx`, `book-screen.tsx`, `move-screen.tsx`), the parts they share (`coach-parts.tsx`), and the word the booking step leaves for the first page, that a lesson was just booked (`lesson-booked.ts`); a program's own page and the step that asks to join it — what each shows (`program-model.ts`, `join-program-model.ts`, both with tests), what the two read and when (`use-program.ts`), their screens (`program-screen.tsx`, `join-program-screen.tsx`), the parts they are drawn from (`program-parts.tsx`), and the word the step leaves for the page, that a request was just made (`program-joined.ts`); and a coach's own desk, the step that opens times and the form for their own words — what each shows (`desk-model.ts`, `open-times-model.ts`, `own-words-model.ts`, all with tests), what the desk and the form read and when (`use-desk.ts`, `use-own-words.ts`), their screens (`desk-screen.tsx`, `open-times-screen.tsx`, `own-words-screen.tsx`), the parts the desk is drawn from (`desk-parts.tsx`), and the word a step leaves for the page under it, what it opened or saved (`desk-news.ts`, with a test); and the form a coach makes a program with and changes one — what it holds and shows (`program-form-model.ts`, with tests), how a picture is drawn down to a poster (`poster-draw.ts`, with tests), the choosing of one from the phone's pictures (`poster-pick.ts`), what the form reads and sends, and when (`use-program-form.ts`), its screen (`program-form-screen.tsx`) and its four steps (`program-form-parts.tsx`) |
| `src/food/` | Ordering food: what the menu and the checkout show (`food-model.ts`, with tests), the cart the two screens share (`cart-store.ts`, with tests, and `use-cart.ts`), the screens (`menu-screen.tsx`, `checkout-screen.tsx`), their parts and their sheets |
| `src/members/` | The members' list: what the list, its tabs, a search and a member's panel show (`members-model.ts`, with tests), what it reads and when (`use-members.ts`), its screen (`members-screen.tsx`) and the parts it is drawn from (`members-parts.tsx`) |
| `src/ranking/` | The ranking: what its page shows (`ranking-model.ts`, with tests), what it reads and when (`use-ranking.ts`), its screen (`ranking-screen.tsx`) and the parts it is drawn from (`ranking-parts.tsx`); and a season's two tabs — what they show (`season-model.ts`, with tests), the tabs (`season-views.tsx`) and their parts (`season-parts.tsx`) |
| `src/profile/` | The member's own page: what it shows, which of two readings of a record it goes by and what the server is to be asked for (`profile-model.ts`, with tests), what it reads and when (`use-profile.ts`), its screen (`profile-screen.tsx`) and the parts it is drawn from (`profile-parts.tsx`) |
| `src/settings/` | The form a member sets their own details on: what it shows, what a field takes, and what it says of a save and of a GHIN® number looked up (`settings-model.ts`, with tests), what it reads and sends, and when (`use-settings.ts`), its screen (`settings-screen.tsx`) and the parts it is drawn from (`settings-parts.tsx`) |
| `src/welcome/` | The welcome: what the phone's kept mark says, which of the app's doors is open, and the keeping of the mark (`welcome-model.ts`, with tests), the one keeping the root and the screen read it through (`use-welcome.ts`), and its screen (`welcome-screen.tsx`) |
| `src/account/` | The Account screen's rules (`account-model.ts`, with tests): the member's card, their Handicap Index®, who sees the admin row, how a count is written on a badge |
| `src/notices/` | The notices: what the screen shows and what has had its time (`notices-model.ts`), what a row says (`notice-words.ts`), the games behind the invitations (`game-watch.ts`) — all with tests — and `use-notices.tsx`, which reads the member's notices once for every tab that shows them |
| `src/sign-in/` | The sign-in's rules: when a code runs out, the SMS link |
| `src/ui/` | Tiles, buttons, text, a line of parts that breaks only between them and sets them a space of their own size apart (`DotLine` and `spaceOf`, in `kit.tsx`), icons, a tab's header, the rows of a list that leads somewhere (`rows.tsx`), sheets and questions (`sheet.tsx`), when a wait is called slow (`use-slow.ts`), when what moves by itself keeps still (`use-still.ts`), the time to the minute for as long as a page is looked at (`use-minute.ts`), and the bottom bar: its cup and the ball that rolls in it (`tab-bar.tsx`), with the cup's shape and its motion as numbers (`tab-bar-model.ts`, with tests) |
| `src/theme/tokens.ts` | B · Tour colours, fonts, sizes. No raw colour in a screen |
| `src/i18n/` | Words (mn, en) and the language the app speaks now, how a day is written (`dates.ts`) and the handicap marks (`marks.ts`, see `docs/handicap-terms.md`) |
| `test/` | `node --test` |

Shared logic (formats, GHIN®, sign-in helpers, game times, the games
list's rules, a game's card and how a hole is entered on it, how a forecast
is read, what making a game means, who sits where in a game and what
joining or leaving one means, what an organiser may do to a game's players
and whom they may invite, what editing a game changes and what deleting it
takes with it, when a game's page asks the club about its booking's money
and what the answer changes on the game, how a score card's contests are
ranked, a QR code, where a hole's map opens, how a member's notices are
counted and folded into rows, which tournaments are being played, still to
come and over, who leads one or won it, what a tournament's own page
shows, what each of its flights is doing, whose card a key of its roster
opens and what that card holds, what a match-play tournament's Match
Center lays out, what a tournament's results are, how a tournament's
strokes and a match's holes are entered, when a phone stands in the
club's list of devices, how food is ordered from the restaurant, which
food orders are a member's own and where each of them stands, what a
member is shown of coaching and may change there, what a coach's own
page shows and how a lesson is booked and moved, what a program's own
page shows and how a member asks to join it and takes that back, what
a coach's own desk shows and what a coach changes there, what the form
for a program opens on, keeps of what was typed and writes, who
is listed among the club's members, in which circles, and how a member's
index and bank details are shown, how the club's ranking is read and
which of its rows is a member's own, what a season of the club's
tournaments counts, what the server keeps of a member at GHIN® as a page
reads it, how a year of an index is drawn, who a member is on their own
page with the figures it counts, who a phone is signed in as, and what the
form for a member's own details takes, changes and writes)
comes from `packages/core` as `@ubgolf/core/<module>`. V1 runs on the same
files, but for thirty-four the app alone uses so far: `qr.js`;
`game-create.js`, `game-join.js`, `game-manage.js`, `game-edit.js`,
`booking-money.js`, `tournament-list.js`, `tournament-page.js`,
`tournament-flights.js`, `tournament-card.js`, `tournament-match.js`,
`tournament-results.js`, `tournament-score.js`, `match-score.js`,
`device-access.js`, `food-order.js`, `member-orders.js`,
`member-coaching.js`, `lesson-booking.js`, `program-joining.js`,
`coach-desk.js`, `program-form.js`,
`member-list.js`, `club-ranking.js`, `club-seasons.js`, `ghin-record.js`,
`index-history.js`, `member-profile.js`, `member-session.js` and
`member-settings.js`, which hold
what V1's own pages and its store still do in their own lines — each with a test that checks
it against those lines; and `sound-copy.js`,
`record-kinds.js`, `tournament-record.js` and `match-record.js`, through
which the app reads a tournament's record before any rule sees it (see «How
a tournament is read»).

## What works

- Sign-in by SMS (verify.mn, 144773) and by password, through V1's functions;
  the member stays signed in. As in V1, the «SMS илгээх» button goes the
  moment the server has the SMS, and a code that has run out says not to
  send it — every SMS to the short code is charged to the member.
- 01 · Нүүр: greeting, with the weather now at its side; the club's
  news in a banner from side to side and the sponsor's strip under it
  (see «The home's banners» below); three ways out — to making a game,
  the menu and the coaches; next game (or «Оноо руу» while it is
  played), invitations, the tournaments being played, near or just over
  (the design's «ШУУД» block: see «The home's tournaments» below),
  upcoming games, the member's last played game, Handicap Index® with
  the last 20 scores. The weather, the ways out and the last game: see
  «The home's weather, ways out and last game» below.
- 02 · Мэдэгдэл (`/account/notices`, the first row of Account): the
  invitations still waiting for an answer, then everything the member was
  told, a day at a time, one row a game; what is unread, «Бүгдийг уншсан»,
  and the way from a row to its game or its tournament. **What it writes
  is real** — see «The notices» below.
- 03 · Тоглох, the games list: the six filters, the games to come by day,
  the last 7 days (a played game shows the member's own score), the
  archive. Which games a member sees, the filters and the order are V1's
  own rules, shared in `packages/core/src/game-list.js`.
- 03b · Тэмцээн, the other half of the «Тоглох» tab, read live and never
  written: the tournaments being played — who leads, a cup's score, the
  member's own place — the ones to come, and the ones that are over with
  who won, folded by year. A row opens the tournament's page — see «The
  tournaments list» below.
- 06 · Тэмцээний хуудас (`/play/tournament/[id]`), read live: a
  tournament ranked on a board — the head, the member's own place with the
  way to their card, the board read gross or net, by division, or for a
  name, with each line's movement and the cut, the partners, the way to the
  results; once a round is drawn, the flights by what they are doing — on
  the course, still to tee off, in — with how each player stands, and
  behind each the flight's own page (`/play/flight/[id]`), its card hole by
  hole; the draw of a round, a card for each flight; the facts, the
  «Удирдамж» and, for a tournament played two a side, the format's
  rulebook («Форматын дүрэм»). **«Мэдэгдэл авах» writes for real, and
  opening the page puts the phone of whoever may enter its scores on the
  club's list of devices** — see «The tournament's page», «The
  tournament's flights» and «The format's rulebook» below.
- 07 · Тоглогчийн карт (`/play/card/[id]`), read live and never written:
  behind a line of the board and a line of a flight's totals, that card —
  whose it is and where it stands on the board; the round as two nines
  with every hole marked against its par and the score running under
  them; the rounds to choose between; a team's members, and a Four-Ball
  pair's better ball with its two; the statistics of a round or of all of
  them; and sharing the result in words. See «The player's card» below.
- 08 · Тэмцээний үр дүн (`/play/results/[id]`), read live and never
  written: behind «Үр дүн» on a tournament's page — who won, or who leads
  while it is played; a board's tables with each round, the total and the
  strokes, those who missed the cut and those who are out; the field's
  statistics; a cup's two teams, their points and every session with its
  matches; a draw of singles' standings; the partners; and sharing the
  result — as a picture the app makes, or in words. See «The results» and
  «The results as a picture» below.
- 06b · M Cup матчийн төв, the same page for a match-play tournament, read
  live: a cup's two teams and their points in the head; the member's own
  record with the way to their next match's holes (11); the matches by what
  they are doing — on the course, stopped, still to tee off, decided — each a
  row, and behind each the match's own page (`/play/match/[id]`), hole by
  hole; a cup's score session by session and every player's and pair's
  record; a draw of singles' standings; the draw, session by session; the
  cups that are over; and on «Мэдээлэл» the cup's own rulebook, or a plain
  draw's primer of match play («Форматын дүрэм»). **«Мэдэгдэл авах» writes for real** here too, **and
  opening the page puts the phone of whoever may enter a match's holes on
  the club's list of devices** — see «The Match Center» and «A match's
  score entry» below.
- 04 · Тоглолтын хуудас, a game's page (`/play/[id]`), read live: tee time,
  course, format, organiser; the member's place on the waiting list; their
  green fee on a booked tee time, and for the organiser the booking code
  with the booking's total; the flights with each player's card so far; the
  waiting list; the weather at tee time; notes; on a game played two a
  side, the format's rulebook («Форматын дүрэм»); invitations. Following a
  player and the share sheet work here, and so do **joining the game and
  leaving it**. **What they change is real** — see «Joining a game and
  leaving it» below. On a booked tee time the page **asks the club what the
  booking costs and who has paid, and writes the answer on the game** — see
  «The booking's money» below. The game's organiser **puts a member into a
  flight, takes a player out and invites members** here too — see «The
  organiser's hand on the players» below. The pencil in the header opens
  the game to be edited or deleted.
- 04b · Нэгдэх ба төлбөр (`/join/[id]`): the step before joining a game
  with a tee time booked at the club — the game, what a seat costs as the
  club says it now, how it is paid, and «Нэгдэх».
- 05 · Тоглолт үүсгэх (`/new-game`, the tab bar's «+»): a game is made in
  three steps — where and when, the format and who plays, everything read
  back. At the club's own course the tee time is picked off the club's
  sheet and booked with the game; at another course, or with «Захиалгагүй
  үүсгэх», the start is set on a clock. **What it makes is real** — see
  «Making a game» below.
- 04, 05 · Тоглолт засах (`/edit-game/[id]`, the pencil on a game's page):
  the wizard's three steps opened on a game that is made. Its organiser,
  or an admin, changes the day, the time, the course, the flight size, the
  format, who sees the game, the tee and the notes there — and **deletes
  the game**. **What it changes is real, and a delete cancels the tee time
  booked at the club** — see «Editing a game and deleting it» below.
- 09 · Оноо оруулах (`/score/[id]`): a flight's strokes in a game of any
  format, a hole at a time — «−», the strokes, «+» for each player (in a
  scramble or a foursome, for each team's one ball), the
  handicap each plays the game off, the flight's card under the rows
  (nine holes a page, as V1's scorer has it: the owner's choice of
  2026-12-13; its two nines slide from one to the other under a finger,
  and the arrows step them), the hole's map, the game's standing, and ending the round; in the six other formats their
  own reading of the strokes under the rows, a match's hole set by hand
  and the flight's split into matches changed. **What it writes is real**
  — see «Score entry» and «Other formats' score entry» below.
- 10 · Оноо оруулах: тэмцээн (`/tournament-score/[id]`): a flight's
  strokes in a stroke-play tournament, a hole at a time — «−», the strokes,
  «+» for each card, with its live place on the board — or one card's, in
  a round that is not drawn; a Four-Ball's pairs, two teams read as a
  match, the strip of holes in the order the flight plays them, the
  leaders along the bottom edge with the whole board behind them, and the
  round's summary once every card is in. **What it writes is real** — see
  «A tournament's score entry» below.
- 11 · Оноо оруулах: M Cup (`/match-score/[id]`): a match's holes, entered
  by its players — which side took each, or that it was halved — with the
  two sides and how the match stands, the changes that wait for the
  consent of whoever entered a hole, the holes to step back to and
  correct, the last hole taken away, the match stopped for a while, and a
  cup's score along the bottom edge with the other matches behind it.
  **What it writes is real, and the hole that decides a match sends its
  result to the members who follow the tournament** — see «A match's score
  entry» below.
- 12, 12b · Scorecard (`/play/scorecard/[id]`), read live and never
  written: a game's card in any format as two tables a phone is wide
  enough for (holes 1–9 and 10–18), one flight at a time, each hole marked
  against its par — in a scramble or a foursome a row a team; in stroke
  play the game's net reports — the 18, the front nine, the back nine —
  switched in one table, in any other format its own reading of the flight
  (matches, skins, points); the member's own round at a glance; sharing —
  the game's result as a picture the app makes, or the link — a QR code
  drawn in the app, and the card on paper — printed, or made a PDF and
  shared, laid out by the app (every flight, A4). It opens from a game's
  page and from a played game's row — see «The scorecard», «Other formats'
  cards» and «A game's result as a picture» below.
- 13 · Клубын төв (the «Бусад» tab): food ordering with the member's own
  order while it is on its way, the ways to coaching, the members and the
  ranking, the club's news, and the four services that are not offered yet.
  The hub is the app's own, and so are the menu it opens (14), the
  member's orders (15) and coaching (16 to 16d); what its other rows
  lead to is still V1's page — see «The club hub» below.
- 14, 14b · Хоолны цэс, Сагс ба төлбөр (`/menu`, `/checkout`): the
  restaurant's menu, read live — its categories, a search through every
  dish, each dish with its picture, its names and its price, and the cart
  along the bottom edge — and the step that sends the order: the cart read
  back, who it is for, where the food is brought and when, and the order
  as it was taken. The menu opens from the club hub and from a game's
  page, which names its game. **«Захиалах» writes a real order, and the
  kitchen has it at once** — see «The food menu and the checkout» below.
- 15 · Миний захиалга (`/club/orders`, `/club/orders/{id}`, under the
  «Бусад» tab): the member's food orders — each one still on its way as a
  card with its four steps, the others as a history — and an order's own
  page. Both are read live while they are looked at, and nothing is
  written — see «The member's orders» below.
- 16 · Дасгалжуулагч (`/club/coaching`, under the «Бусад» tab): coaching
  as a member meets it, read live — the lessons they have booked that are
  still to come, the programs they asked to join, the programs on offer,
  and the coaches with the next time each has open. A lesson is cancelled
  from it, a request to move one taken back, and a lesson whose time the
  coach withdrew taken off the list. **Each of the three is real, and a
  cancel opens the time again and sends the coach a notice** — see
  «Coaching» below.
- 16b · Дасгалжуулагчийн хуудас, Хичээл захиалах, Хичээлийн цаг солих
  (`/club/coaching/c/{coach}` under the «Бусад» tab, and over the tabs
  `/book-lesson/{coach}/{time}` and `/move-lesson/{coach}/{time}`): a
  coach's own page, read live — who they are, what they say of
  themselves, their programs, and their times to come day by day, the
  taken ones on grey — the step that books one of those times, once or
  for the same hour week after week, and the step that moves a lesson
  the member has: onto one of the coach's open times at once, or to a
  time the member asks the coach for. **A booking, a move and a request
  are each real, and each sends the coach a notice** — see «A coach's
  page, booking a lesson and moving one» below.
- 16c · Сургалт, Сургалтад бүртгүүлэх (`/club/coaching/p/{coach}/{program}`
  under the «Бусад» tab, and over the tabs
  `/join-program/{coach}/{program}`): a program's own page, read live —
  its poster, what it is and for whom, whose it is, what it says of
  itself and its prices — and the step that asks to join it at one of
  those prices, with a note for the coach. A member who has asked is told
  so on the page, with the coach's number, and takes the request back
  there. **A request and taking it back are each real, and each sends
  the coach a notice** — see «A program's page, joining and leaving»
  below.
- 16d · Миний хуваарь, Цаг нээх, Миний танилцуулга (`/club/coaching/desk`
  and `/club/coaching/words` under the «Бусад» tab, and over the tabs
  `/open-times`): a coach's own desk, read live — their times to come day
  by day with who booked which and what they wrote, the requests to move
  a lesson, their programs with who asked to join each, and what the
  members read of them — the step that opens times, for one day or for
  the same weekdays week after week, with what a press would open read
  back before it is made, and the form for the coach's own words, where
  they teach and what a lesson costs. **Nine changes are real — times
  opened, a time taken back, a lesson cancelled, a request to move one
  granted or turned down, a program shown, hidden or removed, a request
  to join one taken off, and the coach's words saved — and the member
  whose lesson, request or program it was is sent a notice** — see «A
  coach's own desk» below.
- 16d · Сургалт нэмэх, Засах (`/new-program` and `/edit-program/{id}`,
  over the tabs): the form a coach makes a program with, and changes one
  of their own, in four steps — the poster, chosen from the pictures on
  the phone and made small enough to keep; the name, the level and what
  the program says of itself; its prices, and how many learn on one fee;
  and the program read back as the members will see it. **«Нийтлэх» and
  «Нууцалж хадгалах» are real: either writes the program, and its poster
  where that changes, for every member to read from then on** — see «A
  coach's program form» below.
- 17 · Гишүүд (`/club/members`, under the «Бусад» tab): everyone in the
  club by name, a tab for each of the viewer's circles with how many it
  holds, a search over every member, a member's Handicap Index® for a
  viewer who is shown GHIN®, and a panel for one member — who they are,
  and their bank details with «Хуулах». **The star is real: it follows a
  member, or stops following them** — see «The members' list» below.
- 18 · Чансаа ба статистик (`/club/ranking`, under the «Бусад» tab): the
  club's ranking — each row's place, name and points, and how it moved
  since the ranking before — twenty rows at a time, with the member's own
  place over the list when the list names them — and, in its two other
  tabs, a season of the club's tournaments: where its eagles and birdies
  fell, course by course and hole by hole («Eagle · Birdie»), and its
  figures, its lowest round and its champions («Статистик»). It only
  reads. See «The ranking» and «A season's eagles and birdies, and its
  figures» below.
- 19b · Миний статистик (`/account/stats`, under the Account tab; step 75,
  2026-12-20, in place of «Хоолны цэс» on the home: the menu is one club's,
  and the home must not hang on one club; step 78, the same day: tabs as
  GHIN®'s stats have, alike but not a copy, that slide like a carousel).
  The member's own rounds from their games (`src/stats/player-stats.ts`):
  every finished game they played in with a whole card, of any club, by
  their own card's strokes (scramble and foursome, one ball for a team, are
  left out). Year chips and «Бүгд». «Тойм»: rounds, the 18-hole average,
  the best 18 (opens its card), the par 3/4/5 means, «Нүхний дүн». «Оноо»:
  the last 20 18-hole rounds as columns and every round. «Хандикап»: the
  Handicap Index® and its 20 scores for a member shown GHIN®, and the
  handicap each game carried (none worked out). «Нүх бүрээр»: one course's
  holes, mean, best, mean to par, times played. «Талбай»: each course
  played, rounds, mean, best. It reads nothing new and writes nothing.
- 19 · Профайл ба хандикап (`/account/profile`, under the Account tab):
  the member's own page — their card; for a member who is shown GHIN® the
  Handicap Index® card, the Course Handicap™ from each tee of the club's
  courses, the scores the index is worked out from, and how the index
  moved over a year; and six figures of their time in the club. It
  writes nothing; where what the server keeps of the member at GHIN® is a
  day old, it asks the server to read GHIN® again. See «The member's own
  page» below.
- 20 · Тохиргоо (`/account/settings`, under the Account tab): the form a
  member sets their own details on — their names and gender, a new
  password, the bank account the others pay them by, the club's code,
  their GHIN® number, which a member who is shown GHIN® can look up
  before they save it, and two switches for notices. **«Хадгалах» is
  real**: it writes the member's record, and a new password is set by
  the server. With it the member every screen is handed is read soundly
  at the one place the app takes them in. See «The member's own
  details» below.
- 21b · Танилцуулга (`/welcome`, between the sign-in and the tabs): the
  screen a phone shows once — «Тавтай морил!», three lines on what the app
  is for, and «Эхлэх». It reads nothing of the club's; the one thing it
  keeps is a mark in the phone's own store. See «The welcome» below.
- 22 · Account: the member's card (with their Handicap Index® when GHIN®
  gives one), the way to the notices with how many are unread — which the
  tab itself carries in the bottom bar — the member's own page, the
  settings, the language, the admin console for an admin, and the way out,
  which asks first. See «Account» below.
- The bottom bar as the design draws it: a cup in its top edge under the
  place the member is in, a golf ball in the cup, and the ball rolling to
  the place that is chosen — see «The bottom bar» below.
- Монгол and English, switched on the Account screen and kept on the phone
  — see «The language» below.

## What a V2 screen still hands to V1

The games list, the tournaments list, a game's page, a game's scorecard in
every format, a tournament's page — one ranked on a board with its flights,
their cards and each player's own, a match-play one with its matches hole
by hole — a tournament's results and the member's notices are read in the app, a game is made in it, edited in it
and deleted in it, a member joins one and leaves it in it, its organiser
adds, removes and invites players in it, a game's scores in every format,
a stroke-play tournament's and a match's holes are entered in it, food
is ordered from the restaurant's menu in it, the member's food orders
are read in it, and so are coaching's first page, where a lesson is
cancelled, a coach's own, from where a lesson is booked and moved, a
program's, which a member asks to join there, a coach's own desk, with
the step that opens times, the form for their own words and the form a
program is made and changed with, the members'
list, the club's ranking and a season's figures, the member's own page with
their handicap, and the form a member sets their own details on. The
cards are printed by the app itself (in a browser, «Хэвлэх / PDF» opens
V1's printable page). What a tournament's page, a
flight's, a card's, a match's and the results still lead to outside the
app, a piece of the hub's news that has a link, and the admin console the
Account screen leads an admin to, until each part is rebuilt:

| On the screen | Opens in V1 |
|---|---|
| «Хэвлэх / PDF» on a game's card, in a browser only (on a phone the app prints it) | `#/scorecard/{id}` |
| A tournament's page: «Вебээр нээх», on «Мэдээлэл» | `#/tournament/{id}` |
| A flight's page and a card in a tournament: «Хэвлэх / PDF», in a browser only (on a phone the app prints it) | `#/spsheet/{id}/{round}/{flight}` |
| A card in a tournament: the link a shared card carries | `#/spcard/{id}/{player}`, for whoever opens it |
| A tournament's results: «Вебээр нээх», «Хэвлэх / PDF» in a browser only (on a phone the app prints them), and the link shared results carry — in words, or as the QR code on the shared picture | `#/tnresult/{id}`, for whoever opens it |
| A tournament's page: a partner's plaque | the partner's own address |
| Клуб: a piece of news with a link | the link itself |
| Мэдэгдэл: a notice that names a page under coaching's first other than a coach's desk — none that V1 or the app sends | that page |
| Account: «Удирдлага» (admins) | `#/admin`, in the phone's own browser |

«Миний хуваарь» — on coaching's first page, on a coach's page of their
own and on a program of their own — was in this table until 2026-12-16
too, with the notices that name the desk: a coach's own desk is the
app's now — «A coach's own desk», below.

«Сургалт нэмэх» on a coach's own desk, and «Засах» there and on a program
of the coach's own, were in this table until 2026-12-17: the form a
program is made and changed with is the app's now — «A coach's program
form», below.

«Вебээр нээх» on a tournament's «Мэдээлэл» stays in this table, but until
2026-12-17 it named what V1's page held that the app's did not — the
format's rules. The rulebooks are in the app now («The format's rulebook»,
below); the row names nothing, and leads to V1's page of the tournament
as before.

«2D» and «3D» on score entry were in this table until 2026-12-16: the hole
on the course's map (`course.ubgolf.club`, a site of its own, not V1's)
opens in a frame inside the app now — «The hole's map in a frame», below.

## Where the list and the page part from V1, on purpose

- **A day's games are cards** (the owner, 2026-12-20): a day's only game
  is a card the width of the screen; a day with more scrolls its cards
  sideways, each most of the width so the next shows at the edge, the
  shelf stopping on a card, with dots under it (a count «3/28» past
  seven). A card has the time, the tag, the course on up to two lines, the
  line under it, a dot for each seat (full for a player) and the count; a
  coloured edge on its left says the tag (live red, invited amber, full
  grey, open navy). `src/play/day-games.tsx`; `cardWidth`, `cardAt` in
  `list-model.ts`.
- **«Дүүрсэн».** V1 calls a game full when its *first* flight is full, and
  writes the count with the waiting list in it («6 / 4»). V2 counts seats:
  taken in the flights of all there are («4/4»), full when none is left
  (`gameSeats`). V1's own cards are unchanged.
- **A played game** shows «Дууссан» or the member's score, where V1's card
  still says «Нээлттэй».
- **The member's own flight comes first** on a game's page, opened; the
  others follow folded.
- **«n дагадаг»** (players in the game the member follows) is not shown on
  a game the member organises.
- **A handicap beside a player** is only the one entered by hand for that
  game. V1 falls back to its own index; V2 has none
  (`docs/handicap-terms.md`).
- **The weather** is one folded line (the sky, the temperature at tee time,
  the wind) that opens into that hour in full and six hours of the round,
  the tee-time hour first; V1 shows one open block and no hours. A warning (wind from 8 m/s,
  rain from 60 %, 0° or colder) takes the wind's place on the folded line.
  Which games get a forecast, which hour is read and what earns a warning
  are V1's rules (`packages/core/src/weather.js`). The source is named
  under the hours, which V1 does not do yet (see «Weather» below).
- **«3-р флайт»**, the number first, as the owner asked for all such
  wording on 2026-12-07 («12-р нүх», not «Нүх 12»). English keeps
  "Flight 3". A date takes the month's ending, «5-р сарын 19 · Лхагва»
  (V1: «5-р сар 19»).
- **Format names** are the Rules of Golf's, as the designs write them:
  Stroke play, Four-Ball, Foursomes, Scramble (V1: Strokeplay, Fourball,
  Foursome, «Скрэмбл»). The keys and the stored values are V1's.
- **A booking cancelled at the club** is said to be, to the organiser,
  under its code («Энэ захиалга клуб дээр цуцлагдсан.»). The club's own
  cancel is marked on the game by the server, and a deletion can get no
  further than the cancel (see «Editing a game and deleting it»). V1's
  page goes on showing the code as though the booking stood.
- **Not on the page yet**: anything in a player's «⋯» menu but taking them
  out of the game (a player's HCP for the game is entered on score entry),
  paying a seat by QPay (off in V1 too), and the design's «1-р нүхнээс
  эхэлнэ»: a game does not record the hole it starts from (the booked tee
  time's «T1» is not saved with it).

## How a tournament is read

No screen is handed a tournament as the database holds it. Where the app
takes one in — `src/data/tournaments.ts`, for the list and for a page alike,
through `src/data/tournament-read.ts` — the record is read through
`@ubgolf/core/tournament-record` first, once, and what the screens and their
rules get is the copy that comes back. The rules after it need not ask what
they were given.

The copy holds what a record is made of and nothing else
(`packages/core/src/sound-copy.js`): maps, lists, words, numbers and
yes-or-no, each map with the entries that are its own and none under a name
every object answers to, and nothing nested deeper than any record is. Then
each place the rules read is held to its kind
(`packages/core/src/tournament-record.js`; what a number, a count and a
handicap are is in `record-kinds.js`), and a place that holds something else
is read as though it were not there:

- a word where a word is read: a format, a tee, a course;
- a name — the tournament's, a player's or a team's, a saved line's, a
  match-play roster entry's, a partner's — as a word of two hundred letters
  at most (`isName`), more than any name a club writes: a name is matched
  and counted wherever a member looks for their own line or a season counts
  its people;
- a tournament's first day and its last as a short word, sixty-four
  letters at most where a day is ten: a day is read again every time
  tournaments are put in order or a season is counted (18b);
- a count where one is read, with an end to it: nine rounds at most, a cut
  and a field of 9,999 at most, a start hole among the eighteen;
- a card as strokes — whole numbers from 1 to 99 — under the holes 1 … 18
  of the rounds 1 … 9, as a map or as the list the database makes of one;
- the roster, a round's flights, a flight's players and a team's members by
  key: a key is never empty, never one of the names every object answers
  to, and no longer than the database keeps one; a team is four at most;
- a number a page shows as it stands is one such a thing can be: a handicap
  within 99 of nought, a par, a rating and a slope above nought and under
  200, a flight's number and a saved board's totals of four figures at most,
  the moment of the last change one a date can say;
- the lines of a board saved before scores were kept in the app: a list of
  records, each with its rounds as a list — or as the map of its places the
  database hands back when a line's only score is in a late round — and
  the member a line was saved for as a key (18b: the list tells a member's
  own line by it, and a season counts its people by it);
- match play as its own reader has it (`match-record.js`, see «The Match
  Center»), which now holds a roster's handicap, a session's day (366 at
  most), a match's number and a playoff's list of holes the same way.

A record that holds what it should comes back equal to what went in — every
stand-in tournament of the tests does — but for the log of who entered what
(`sp.audit`, `mp.audit`): no screen reads it, it is most of a record that
has been played, and it is left out before the copy is made.

A tournament is known by the key it is kept under, in the list as on its
page: the address its page is asked for by, whatever the record says of
itself. One that says no id of its own is no tournament — what is left of
one when a stroke is written after it was deleted — and a deleted one is not
shown; V1's list leaves out the same two.

Where this parts from V1's reading of a record, on purpose. None of it
shows on a record V1's own pages wrote:

- A hole kept under what is no hole of a course (a 19th, a word) is not
  counted, and a stroke count that is no whole number from 1 to 99 is a
  hole not played. V1's total adds up every entry of a round.
- A handicap, a par or a count that is no number — or one further than such
  a thing can be — is read as one the record does not say. V1 turns
  whatever is there into a number.
- A saved line whose rounds come back as a map of their places is read as
  the list it was. V1's board is not worked out for such a record (asked in
  `TASKS.md`).
- The list knows a tournament by its key. V1's list goes by the `id`
  written inside the record — the same word in every record V1 has made.

The tests: `scripts/test-sound-copy.mjs` and
`scripts/test-tournament-record.mjs` (place by place, and every rule of the
tournament pages handed some four thousand records with one place wrong),
`scripts/test-match-record.mjs`, and `test/tournament-read.test.ts` here
(the same through the screens' own models, a card's among them).

Games are read the same way, and so are the member's notices (below).

## How a game is read

No screen is handed a game as the database holds it either. Every read of
games/ goes through `src/data/games.ts` — the list, a game's page, the
copy a change is worked out on — and each record through
`src/data/game-read.ts` and `@ubgolf/core/game-record` (`soundGame`): the
same copy as a tournament's, then each place the rules of a game read held
to its kind, and a place that holds something else read as though it were
not there:

- a card as strokes — whole numbers from 1 to 99 — under the holes 1 … 18,
  as a map or as the list the database makes of one; a stroke written out
  in figures («5») is read as the number it says, since the rules add
  strokes up; a team's one ball the same;
- the flights and the waiting list as players, each with an id that is a
  key; a seat with no such id is read as a gap, as the database hands one
  back where a place was taken out, and a flight that is no flight as an
  empty one, so that the flights after it keep their numbers;
- the order a flight plays in and the holes set by hand by key: a hole set
  by hand holds a side's key, a half, or the blank of one set back;
- the words a page shows as they are (the course, the notes, the
  organiser's name), and the day, the time, the format and the like as
  short words, sixty-four letters at most;
- a handicap set for the game as a number within 99 of nought, a flight's
  size as a count to 99, the tee's par, rating and slope above nought and
  under 200, a moment one a date can say;
- what the club says of the booking: its ids as short words or whole
  numbers, however large (a club counts its bookings past four figures),
  its sums and seats as numbers none below nought, the lines of its log
  with the event, who and when.

A record that holds what it should comes back equal to what went in, but
for the log of who entered what (`scoreAudit`): no screen reads it, and it
is left out. A game is known by the key it is kept under; one that says no
id of its own, or is deleted, is no game.

A change to a game (joining, leaving, the organiser's hand on the players,
the list of the invited, an edit) is worked out on the game read the same
way, and writes back only what it changes: the rest of the record stays as
the database holds it. A change asked of a deleted game is not worked out.

Where this parts from V1's reading of a record, on purpose. None of it
shows on a record V1's own pages wrote:

- A stroke that is no whole number from 1 to 99, or that stands under what
  is no hole, is a hole not played; one in figures is that number. V1
  takes each as the record has it.
- A seat with no id is nobody's; a handicap that is no number is one the
  game does not set. V1 takes each as the record has it.

The tests: `scripts/test-game-record.mjs` (place by place, and the rules
of a game, its format and its booking handed 1,787 records with one
place wrong), and `test/game-read.test.ts` here (the same through every
screen's model that shows a game: the list, the home, the page, joining,
the edit form, score entry, the format's reading and the card, over four
formats and 3,726 records).

## How the notices are read

The member's notices are read the same way, where `src/data/notifications.ts`
takes them from the database (`onNotices`), through
`@ubgolf/core/notice-record` (`soundNotices`): the same copy, then each
place the notices' rules read held to its kind, and a place that holds
something else read as though it were not there:

- the words a notice shows (who, the game's place, what changed, a
  tournament's or a lesson's own title and line, the page it names) as
  words, and its type as a short word;
- the moment it was made and the moment it was read as numbers a date can
  say;
- the game it is about as a word, or a number, as the rules have always
  read one;
- the day and the time its game starts as the rules read them, as words: a
  number or a list is the word it would be written as, and what no rule
  can read as a day is no start at all.

That last is on purpose. The app removes from the database the notices
that have had their time (`noticesToClear`), so a reading that moved a
start could remove a notice the rules would keep. None does: wherever the
rules can read the records as they stand, what they clear from the sound
reading is among what they would clear from the records.

A notice is known by the key it is kept under. What is no record, and a
record kept under a name every object answers to, is left out. Marking a
notice read and removing one still write by key alone, onto the record as
the database holds it.

Where this parts from V1's reading, on purpose (none of it shows on a
notice V1 or the server wrote): a word that is no word (a number where a
name should be) is not shown, and a moment that is no number is none. V1
takes each as the record has it.

The tests: `scripts/test-notice-record.mjs` (place by place, the start read
as the rules read it, and the rules handed every odd value), and
`test/notice-read.test.ts` here (the notices screen, the home's invitations
and the Account tab's number handed a member's notices with one place after
another wrong, about 1,400 cases; and what is removed never more than the
rules would remove).

## The home's tournaments (01)

On the home, under the invitations and over «Удахгүй болох»: a navy band
for each tournament that is being played, begins within two weeks or ended
in the last three days — the block the design draws as «ШУУД», and V1's
strip over its home page. Nothing in it writes. A band opens the
tournament's own page (06, or 06b for match play) in the «Тоглох» tab, over
that tab's list, as a game on the home opens its page.

| File | What it is |
|---|---|
| `packages/core/src/tournament-list.js` | `tnFeatured`: which tournaments, in what order, how many — V1's rule (`src/app.js`: `tnFeaturedList`), shared. With tests that hold it against V1's, word for word, for every record of the zoo, alone and all together, at every moment that matters (`scripts/test-tournament-list.mjs`). |
| `src/home/home-tournaments.ts` | The bands as rows: each is the row the tournaments list (03b) draws for the same tournament (`tournamentRow`). With tests. |
| `src/home/home-tournaments-view.tsx` | The bands. |
| `src/app/(tabs)/index.tsx` | The home: it reads the list while it is in front, and lays the bands where the design has them. |

Which tournaments, as V1 has it: the ones being played, the one that began
first on top; then the ones that begin within 14 days, the soonest first;
then the ones that ended within 3 days, the latest first. Three at most.
Two that begin on the same day stand the newer made first: when it was
made is the record's `createdAt`, else the moment in its id, else none. A
tournament the admin keeps off the home (V1's `homeHidden`) is left out
here, and only here: the list and its page show it as before.

What a band shows is the list's row, drawn on navy: the mark — «ШУУД» red,
«БҮРТГЭЛ НЭЭЛТТЭЙ» white, «УДАХГҮЙ» an outline, «АЛБАН ЁСНЫ ДҮН» on a
lighter navy — and the name; the line under it of round or day, course and
field; who leads, or who won, with their score; for a cup its two teams
and their points in two cells, the side behind in grey, as the design draws
«ALTAI 3.5 2.5 WELLCOM»; and, while a board is played, the member's own
place on the yellow line the list has («ТА T5 Б. Тэмүүлэн −1 THRU 12»).

The list is read while the home is in front (`watchTournaments`, the same
reading as the list's: every tournament, soundly, `How a tournament is
read`). With another tab in front the home stops watching, and is told
again when it comes back. Until the list has come, and when none is near,
there is no block: the home does not wait for it.

The sound reading of a tournament now keeps when it was made
(`createdAt`): a moment, a number no later than the last one the app takes
(`LAST_MOMENT`). Anything else there is read as no moment.

### Where it parts from V1's strip

1. **Who leads, and the member's own place, as the list has them.** V1's
   strip lays out the first five of a board as chips with their pictures,
   the member's own chip first when they are not among them. A band names
   who leads (or the ones level in front) with the score, and the member's
   place on a line of its own, as the tournaments list does, so a
   tournament reads the same on the home and in the list.
2. **No round chip or date chip in the head.** The line under the name
   says the round, or the day of a cup, and the days of one to come.
3. **What is no record is passed over.** V1's rule stops on it.
4. **A `createdAt` that is no moment is no moment.** V1 orders by it as it
   stands.

Kept as V1 has them: which tournaments, their order and how many; the
admin's `homeHidden`, read for its truth alone (whatever is not empty keeps
a tournament off the home); the strip kept live while the home is in front.

### Where it parts from the design (01)

- **A band for each tournament**, up to three; the design draws one.
- **The name and the line on two lines.** The design puts «M CUP 2026 · 1-р
  өдөр» and «5 матч явагдаж байна» on one; a long name has no room there,
  and the line is the list's, «1 дэх өдөр · 5 матч явагдаж байна · 24
  тоглогч».
- **A board's band** is not drawn in the design; it is the list's row on
  navy.
- **A score under par is not red on navy**, where red does not read; on
  the yellow line it is.

### What it was tried on (01)

In a browser, with the club's data replaced by stand-ins: 21 states at
390, 360 and 320 points wide in Mongolian and at 390 and 320 in English —
the design's two tournaments, a cup alone, a board as the member and as
another, one to come, one open for registering and one just over, four
near at once, one kept off the home, none near, a list that never comes,
the ones level in front, long names, three cups, an odd id, the zoo's
records, the taps on a band, a list that changes, the home with another tab
in front, and the clock past midnight. No state failed, and no word ran
past the page.

The two rules were changed on purpose 42 times, and each change but one
made a test fail; the one left answers the same. Every record of the zoo,
with each of its places replaced by an odd value or taken away, was read
as the app reads tournaments/ and handed to the home beside two sound ones,
at the moments that matter: 973,760 readings, nothing thrown, nothing slow,
nothing that is no word where a word is wanted, the choice V1's every
time.

The screens around it — the home, a tournament's page tab by tab, the
lists, the Match Center, the results, the season's tabs, the hub and the
rest of the app's screens — were pictured on the build before the step and
on this one: 1,488 pairs of pictures, of which 1,352 are the same, 84 differ
by what differs from run to run (the bar's band, a few pixels), and 52 are
the home with its new block. The pages' own words, reads and writes: 740
cases, 709 the same, 29 the home's new block, 2 a run's own moment.

## The home's banners (01)

Under the greeting, since 2026-12-17: the club's news in a banner from
side to side — V1's home carousel, as large as the phone is wide — and
under it the sponsor's strip, V1's banner. Both are what an admin keeps
on the console's «Мэдээ» page (`news/` and `sponsor`). Nothing here
writes: a piece of news, or the sponsor's banner, that has an address
leads to it, in the browser inside the app.

| File | What it is |
|---|---|
| `src/home/banner-model.ts` | What the two banners show, worked out from the data alone: which news takes the banner (`bannerSlides`), how tall the banner is (`bannerHeight`), whose turn is next (`nextSlide`), a title as the banner draws it (`joined`), where a picture stands in a box that is not its own shape (`coverBox`), the sponsor's record read soundly (`sponsorStrip`) and how tall the strip is (`stripHeight`). With tests. |
| `src/home/home-banner.tsx` | `NewsBanner` and `SponsorStrip`. |
| `src/club/club-model.ts` | `newsRows`, which the hub's «Мэдээ» goes by too: it now reads an uploaded picture (`pictureAddress`) and the part of a picture the admin chose (`positionOf`), and takes no more than 200 letters of a title. With tests. |
| `src/data/club.ts` | `onLatestNews` for the home's news (the newest by key; until the step after this one the home read `onNews`, every piece), and `onSponsor` for the sponsor's record. |
| `src/app/(tabs)/index.tsx` | The home: it listens for both and lays them under the greeting. |

**The news banner** begins right under the greeting — the two are one
block, with no gap of the page's ground between them — and is 16 to 9 of
the phone's width, never lower than 160 points nor taller than 280: 219
on a phone 390 wide, 180 on one of 320, 280 on a tablet. It is that tall
with a picture or without, and before the news has been read, so nothing
under it moves as the news comes.

- **A piece of news** fills the banner: its picture, the tag «МЭДЭЭ» at
  the top left, and its title at the foot, in the large letters, on three
  lines at most. The picture covers the piece, and where it does not fit,
  the part the admin chose by dragging it shows (`posX`, `posY`, as a web
  page's «object-position» — what V1's home and the console's preview go
  by). A piece with no picture, or one whose picture will not draw,
  stands on a panel a shade lighter than the greeting's.
- **The title stands on a shade**, where there is a picture: clear at
  its top, and from 56 points down ink at 0.76 — on it white letters
  stand over seven to one against any picture, a white one too, and the
  picture still shows through. The shade is under the title alone, not
  over the whole picture.
- **A number and its ending stay on one line.** «23-нд», «5-р», «18-р»:
  left alone, a line may end at the hyphen and the next begin with the
  ending. A word joiner, which draws nothing, is set after such a
  hyphen; what a screen reader is told is the title as written.
- **The newest six** take the banner. One piece is the banner. Two or
  more take it in turn: swiped by hand, and moving on by themselves
  every five seconds, as on V1's home — but not while a finger is on
  them nor for five seconds after, not with another tab in front, and
  not at all when the phone asks for the screen to keep still («Reduce
  Motion», or a screen reader: `src/ui/use-still.ts`). Under the title a
  dot for each piece, the one in view whole and wider.
- **With no news** the banner says what V1's home says then, «UB Golf
  клубт тавтай морилно уу». Until the news has been read it is the
  greeting's own colour, empty.
- **A piece with an address** is a link, called «Мэдээ: » and its title,
  and opens the address as the hub's row does (`webAddress`: `http` and
  `https` as they stand, a path against V1's site, anything else — no
  link). A piece without one is not pressed.
- **Every piece of news**, whatever its age, is on the hub («Бусад»,
  «Мэдээ»); the home has no list of its own.

**The sponsor's strip** stands 8 points under the banner, from side to
side: the picture whole, in its own shape at the phone's width, as V1
shows it — so a flat banner makes a thin strip (one of 4 to 1 is 98
points tall on a phone 390 wide, one of 8 to 1 is 49). A picture taller
than the design's banner (358 by 100: 109 points at 390) is cut to that,
from the top and the bottom, the part the admin chose showing. With an
address it is a link called «Ивээн тэтгэгч»; without, a picture of that
name. There is no strip where no banner is kept, where the record names
no picture, and where the picture is not one a phone may draw or will
not draw: a banner is its picture.

Until the strip's picture has been read the strip takes no room: the
picture is read unseen, off the page's flow, and the same piece of the
screen then becomes the strip — the picture is asked for once, and what
stands under the strip moves once, when it comes, and never again. (The
picture's shape is what a phone says of it as it hands it over; a
browser says nothing, and the picture is asked for its size.)

**What is read.** `news/` and `sponsor`, listened to for as long as the
home is there, in front or not: a few records that change seldom, and
what a phone has read stays read. (The hub asks for the news itself
while it is looked at.) As this step left it the news was read whole,
as V1's home and the hub read it — every piece the club keeps, with
the pictures stored in them, of which the banner shows six. **Since
the step after it the home asks for the newest eight by their keys**
(see «The home's weather, ways out and last game», «What is read»).
Each is read soundly:

- a picture's address is a web address, read as a link's is, or an
  uploaded picture as the admin pages store one — the picture itself
  written out as a «data:» address — of the four kinds they store (JPEG,
  PNG, WebP, GIF) and no longer than 4,000,000 letters; any other
  «data:» address is dropped. **The hub's rows draw an uploaded picture
  now too**: until this step they showed the club's mark in its place;
- a position is a number from 0 to 100, and the middle for anything
  else;
- a title is taken to its 200th letter — the console stores none longer
  — and never to half of a sign that is written in two;
- the sponsor's record goes by what the record itself says: a list, a
  word or a number there is no banner.

**The sponsors of a tournament turn as they should on an iPhone.** An
iPhone ends every move of a track it was asked to make — the card's own
turn too — by saying its glide came to rest, and the card counted that
as a finger lifted and passed its next turn: every second turn was
missed, 7 seconds between two plaques instead of 3.5. The news banner,
written after it, had the same fault before it was sent. Where a glide
comes to rest is looked at now, and is nobody's finger
(`src/play/tournament-under.tsx`).

A window made wider or narrower, or news taken away while a later piece
is in view: the piece in view stays the piece in view — the last, where
there are now fewer — and the track is put there by the app, for an
iPhone's does not move by itself when what it holds grows shorter, and
would show nothing.

### Where the banners part from V1's home

1. **From side to side, and 16 to 9.** V1's card stands inside the
   page's margins and is as tall as its title makes it, 150 at least.
2. **The newest six.** V1's carousel has every piece.
3. **A title on three lines at most**, cut with «…». V1's runs as long
   as it is written.
4. **The shade under the title alone.** V1 darkens the whole picture.
5. **The dots are not pressed**; the banner is swiped. V1's are buttons.
6. **Still when the phone asks for stillness.** V1's moves on.
7. **A number and its ending are kept together.**
8. **The sponsor's strip is on the home only**, from side to side, and
   109 points at its tallest on a phone 390 wide. V1 shows its banner
   under the header of every page, with rounded corners inside the
   page's margins, 140 at its tallest.
9. **A piece of news with no title is left out**, as on the hub.
10. **A title is taken to its 200th letter.** V1 shows whatever is kept.

Kept as V1 has them: a turn every five seconds; the banner stopped
under a finger; the part of a picture the admin chose; the welcome line
with no news; the sponsor's banner whole in its own shape; no banner
where none is kept.

### Where the banners part from the design (01)

The design draws, under the greeting's cards, a line «Presented by», a
block «Ивээн тэтгэгч» 358 by 100 and a «Мэдээ» list with «Бүгд». By the
owner's word of 2026-12-17 the home has a large banner at its top
instead — as V1's home, and as the GHIN app's — with a thin sponsor's
banner and the news in it:

- **The news is the banner**, not a list; the list is the hub's.
- **No «Presented by» line**, and no box drawn round the sponsor's
  banner: the strip is the admin's own picture.
- **The strip is as tall as its picture makes it**, to the design's 358
  by 100 at most; the design draws every banner that tall.

### What the banners were tried on (01)

On stand-in news and banners, never the club's own: nothing was read
from or written to the real database. The model has 25 tests of its
own among the app's 1,206 — which news takes the banner, the heights at
every width, a title's joiners, a picture's place for every shape and
position, the sponsor's record in every state it can be kept in — and
the reading of a picture's address, a position and a title seven more. The
two models were changed on purpose 155 times: 143 changes fail a test,
and the 12 left make no difference (they were set beside the models
over a grid of values: nothing differs). What the home asks the
database for was run against a stand-in database: 6 tests, and 18
changes to it made on purpose, each caught.

In a browser, in Mongolian and in English: 14,472 checks in each
language, and 76 more on the turns, all met.

- **What is drawn** (8,556 checks): thirteen sets of news and banner
  on 25 screens from 320 to 768 points wide — four pieces with every
  kind of picture, one piece, no news, news not read yet, nine pieces,
  pictures flatter and taller than the banner set to their ends, titles
  of four lines and of one long word, titles longer than 200 letters,
  pictures that will not draw, records that are no records, a white
  picture; and the sponsor's banner flat, thin, square, with no
  address, with a picture no phone may draw, as a bare word, as a
  record that names no picture, and none. Every piece moved to in turn.
  Held to the model, asked apart from the app, and to plain numbers
  written by hand: where the banner, each piece, its tag, its title, its
  shade, its picture and the dots stand, to the point; the letters; what
  each is called aloud and whether it is a link; the strip's height and
  its picture's place; what stands under them; that nothing is wider
  than the phone; that the news and the sponsor's record are each asked
  for once.
- **The presses** (125 checks): every piece and the strip pressed, each
  address opened once, nothing opened where there is none, an address
  kept as a path of the club's own site opened on that site, nothing
  written.
- **Pictures that come late** (1,654 checks): pictures kept as web
  addresses, held back, handed over one at a time, and refused — the
  strip takes no room until its picture is read, a picture that is set
  off its middle is unseen until it can be placed, each picture that
  comes is asked for once, and one that will not come leaves no strip
  and no shade. And a phone's own way: the picture handed the sizes a
  phone says of it, as a phone hands them.
- **While the home is open** (4,119 checks): the news and the sponsor's
  record changed under it fifteen times — one piece, several, one and
  then fewer while a later piece is in view, more, none, news again;
  another banner, a tall one, none, one that leads nowhere, one no
  phone may draw, a record that is no record — each listened to once
  all the while; the hub and the games looked at and left; the window
  made wider and narrower with the third piece in view.
- **The turns** (76 checks, Mongolian, on a build in which a browser is
  let to slide what a phone slides): a turn every five seconds, to the
  next piece and after the last the first; told its glide came to rest
  after every turn, as an iPhone tells it, it still turns every five
  seconds — and so do a tournament's sponsors every 3.5; a finger on the
  track, lifted, dragged, taken away by the phone; a phone that asks for
  stillness; one piece, none; another tab in front; a wider window; the
  news changed; fewer pieces with a later one in view; and the dot that
  is lit, half way between two pieces and pulled past either end, with
  the turn that follows from there.
- **The shade, by its pixels** (18 checks): on a white picture, white
  letters stand over seven to one against every point of the title's
  ground and no more than 8.2 — the picture shows through — and every
  dot over three to one.

That the run can fail was tried with 163 faults planted in the app's
code one at a time — when the banner turns, what it shows, a piece, a
picture's place, the shade, the strip, how each is set, the home's own
wiring, the models and the words. As it first stood the run caught 161.
The two it let through showed what it did not try — the turn that
follows a track pulled past its last piece, and a press of an address
kept as a path of the club's own site — and with those two tried it
catches all 163; with nothing planted it is met.

The screens that were there before the step were set beside themselves
as the commit before draws them: 243 screens in each language, 3,500
checks — every word, every element with its attributes where it stands,
and the picture — the same, but for the step's own: the banner and the strip on
the 33 that show the home, and on 8 of the hub's an uploaded picture
drawn or a title cut at its 200th letter. That comparison was put to
the test too: each build beside itself is the same (54 screens, 756
checks in each language); with the step's own left in, all 41 of those
screens fail; and one dot of a picture drawn off fails each of the 17
screens it was tried on, by its picture alone.

Still to be seen on a phone, first: the banner turning by itself and
under a finger, on an iPhone above all (the turn is the part a browser
shows least of); a picture uploaded on the console, and one set off its
middle; the title's three lines and the shade on a real picture; the
sponsor's strip coming under the banner once its picture is read; the
letters made larger in the phone's settings; «Reduce Motion» on; and
what VoiceOver and TalkBack say of a piece and of the strip.

## The home's order and a tee time from the home (01)

Since 2026-12-20 (step 62), by the owner's word of that day ("Home deer
shuud booking hiideg bolgoy", with a list of what the home leads with:
banner first, then the name and the Handicap Index, then the games the
member joined or made). Nothing new is written here: a tee time is still
booked by the wizard's last button.

| File | What it is |
|---|---|
| `src/home/home-book.ts` | Worked out from the data alone: the days the row offers (`bookDays`, a week from today), the free tee times of a day (`freeTimes`: free on the club's sheet and not started, soonest first), why a day has none (`emptyWhy`), what the wizard is opened with and how it reads it back (`bookParams`, `readBookParams`), the member's part in a game (`roleIn`: made it, plays in it, waits for a place), the games after the first (`myGameRows`, three) and how many more (`moreGames`). With tests. |
| `src/home/home-book-view.tsx` | `HomeBook`: the «Слот захиалах» tile. |
| `src/app/(tabs)/index.tsx` | The home, in its new order. |
| `src/app/new-game.tsx` | Opened with a day, a round and a tee time: it looks the tee time up and goes on to its second step. |
| `src/create/steps.tsx` | `Lost.taken`: the second step's note for a tee time taken meanwhile. |

**The order** (step 74, the owner's word of 2026-12-20: banner, making a
game, the member's games, news): 1 the cover: the sponsor's banner
from side to side under the phone's status bar (the owner's word of the
same day: "tom sponsor banner, cover oor"), as tall as its picture at the
phone's width, between a quarter of the width and 16:9 (`coverHeight`),
a taller or flatter one cut, the part the admin chose showing; only with
no sponsor's banner (or one that will not draw) the news carousel stands
there; 2 on navy, right
under them, the day with the weather, the greeting and the member's
name, and under the name, as a pill, the Handicap Index® that GHIN®
gives (only for a member who sees GHIN®, as before; «…» while it is
read, «—» where GHIN® has none; a member who would see GHIN® but has
given no number gets «GHIN® дугаараа нэмэх», which opens the settings).
The name and the index open the member's page (19); 3 making a game:
four ways out — «Тоглолт үүсгэх» on navy, «Заавар», «Статистик»,
«Сургалт» — and «Слот захиалах»; 4 «Миний тоглолтууд»: the next game as
the main card was («Оноо руу» beside the time; under the place, who plays:
their initials side by side, an open seat an empty ring, their given names
on one line and the seats taken; a press opens the card to each flight's
players by name with the game's handicap and the open seats, the
member's own flight first: `home/hero-roster.tsx`, `heroRoster`), then three more, each with «Үүсгэсэн», «Нэгдсэн» or
«Хүлээлгэд», and «+N тоглолт» for the rest; «Бүгд» leads to the games
list. While the first is being played the tile is titled «Явагдаж
байна», as before. The invitations follow; 5 «Мэдээ», the club's three
newest pieces (`club/news-line.tsx`, shared with the club's hub), «Бүгд»
to the hub; then the tournaments, the last game and the handicap's
scores. The blocks stand 12 points apart (8 before).

**«Слот захиалах»**: the course first, as chips (step 72, the owner's
word of 2026-12-20), the club's own to begin with and kept while the app
runs. Another course is not booked through the app: its day and round are
chosen, «Энэ талбайн цагийг апп-аар захиалдаггүй…» says so, and «Тоглолт
үүсгэх» opens the wizard with `?course&date&holes` (`readCourseParams`) on
its first step, the time to be set there. The club's own course (the only
one with a sheet): seven days from today as chips, «18 нүх» and
«9 нүх», and the free tee times of that day in a row that slides: the
time, the tee and the seats left, one player's green fee. A tee time
that has started is not shown. The sheet is the wizard's own reader:
asked while the home is in front, once a minute at most for a day and a
round. Waiting: three grey boxes. A sheet that could not be read says
so with «Дахин оролдох». A day with none says why, in the wizard's own
words, or «Энэ өдрийн сул цагууд өнгөрчээ» when all of them have
started.

**A time pressed** opens the wizard with the day, the round (9 = the
front nine) and that tee time, at its second step; going back shows the
first step filled in. The wizard reads the day's sheet again: a tee
time taken meanwhile is said on the second step («… цагийг энэ хооронд
өөр хүн авчээ») with «Цаг дахин сонгох»; a sheet that cannot be read,
by the note it already had. The tee time is booked only by the last
button, as any other. An address typed by hand with a part missing or
malformed opens the wizard as it always opens.

**Tried on** stand-in data in a browser only, never against the club:
801 checks a language, 0 failed (the order at 320, 390 and 430 points
for three members, no gap under the banners, no page wider than the
screen; every day and round of the row against the stand-in's sheet;
the wizard opened on 18 and on 9; taken meanwhile; a sheet that fails
and is tried again; none free; the evening; addresses typed by hand;
nothing but sheets asked from the home). Twelve planted faults, all
caught. Not tried on a phone.

## The home's weather, ways out and last game (01)

Beside the banners, since 2026-12-17, by the owner's choice of that day
— all three of what was offered, from a picture of the home with them:
the weather at the greeting's side, three ways out under the sponsor's
strip, and the member's last played game before the handicap. Nothing
here writes.

| File | What it is |
|---|---|
| `src/home/home-weather.ts` | The weather, worked out from a forecast alone: where it is the weather of (`weatherPlace`), which hour is «now» on the forecast's clock (`forecastNow`), what is shown (`homeWeather`), and how far the date's row reaches out of its line (`rowReach`). With tests. |
| `src/home/last-round.ts` | `lastRound`: the member's last played game, from the games alone. With tests. |
| `src/home/home-extras.tsx` | `WeatherChip`, `WeatherFold`, `QuickLinks`, `LastRoundTile`. |
| `src/data/club.ts` | `onLatestNews`: the newest so many pieces of news by key, which the home asks for now. |
| `src/app/(tabs)/index.tsx` | The home: it asks for the forecast and lays the pieces out. |

**The weather** stands at the end of the date's line, over the
greeting: the sky as a sign, the temperature («18°»), the wind («4 м/с»)
and a small arrow, for it is pressed. Pressed, it opens under the
greeting: where it is the weather of («Sky Resort Golf Club»); the sky
in a word with what it feels like and the day's range («Үүлэрхэг ·
Мэдрэгдэх 16° · Өдөртөө ↑22° ↓9°»); the wind and the chance of rain;
and the forecast's source, «Цаг агаарын мэдээ: Open-Meteo.com», which
leads to its site in the browser inside the app — its licence asks to
be named wherever its forecast is shown (see «Weather»). Pressed again,
it folds.

- **Whose weather.** The course of the member's next game — or of the
  one being played — where the app knows that course's place
  (`COURSE_GEO` in `packages/core/src/weather.js`: five courses today);
  the club's own course otherwise, for a member with no game ahead and
  for a game at a course typed by hand.
- **Now, on the forecast's own clock**: the hour it is where the
  forecast's hours are written — the answer says what that clock is
  ahead of UTC by; Ulaanbaatar's eight hours where it does not. Which
  hour of a forecast is read and how, what a sky is called and the wind
  in metres a second are V1's rules, shared
  (`packages/core/src/weather.js`); the request is the one a game's
  page makes (`src/data/weather.ts`).
- **When it is asked for.** Once the games have been read — before
  that the next game is not known, and a member who plays elsewhere
  next would be shown the club's weather for a moment, with a request
  made for nothing; while the home is in front; and again when the
  hour turns. What a phone holds of a forecast is fresh for an hour, so
  most askings are answered by the phone itself, and when the service
  does not answer a forecast up to six hours old is used. A forecast
  is shown for the place it is of and no other: while the forecast of
  a new place is on its way there is no weather, and an answer that
  comes after its place was left is dropped.
- **No weather rather than a wrong one.** With no forecast, an hour the
  forecast does not reach, or one it has no temperature for, the home
  shows no weather and says nothing of it: the date stands alone in
  its line. What a forecast lacks for the hour is left out — the wind,
  what it feels like, the day's range, the chance of rain.
- **The greeting stands where it stood.** The date's row is as tall as
  a finger needs (44 points) and takes the room of the one line of
  words the date is: what it is taller by reaches into the room over it
  and under it (`rowReach`). The greeting's block is as tall with the
  weather folded as with none.
- **The date gives way to the weather.** The weather keeps its size at
  the row's end, 12 points from the date at the least. Where the two do
  not fit side by side — a phone under some 300 points wide with the
  date in Mongolian, or one set to very large text — the date stays on
  its one line and a phone draws its letters as much smaller as it
  takes (`adjustsFontSizeToFit`); it is told to give way
  (`flexShrink`), which React Native does not do unasked. A browser
  gives way unasked and cannot draw the letters smaller: there the
  line's end is cut.
- **What is sent** to the forecast's service is a course's place — its
  latitude and longitude — and nothing of the member: no name, no
  number, and not where the phone is (the home asks the phone for no
  location).
- A temperature has no plus sign («18°», «-12°»), as on a game's page.
- Aloud: a button, «Цаг агаар: 18°, Үүлэрхэг, Салхи 4 м/с», open or
  shut; the source is a link.

**The three ways out** stand under the sponsor's strip — under the
banner where there is no strip — and over the main card: «Тоглолт
үүсгэх», «Хоолны цэс», «Дасгалжуулагч», from side to side, a third of
the phone each with 8 points between, each a link with its sign over
its name.

- «Тоглолт үүсгэх» opens the wizard (05, `/new-game`), as the bottom
  bar's «+» does, and «Хоолны цэс» the restaurant's menu (14, `/menu`):
  from both, «back» leads to the home.
- «Дасгалжуулагч» opens the coaches' page (16) in the «Бусад» tab, over
  the hub: «back» leads to the hub, as from the hub's own row.
- A name of several words that is too long for its third goes on to a
  second line at a space, and the three stay one height (76 points at
  the least). A name of one word is never broken in two: it stays on
  its line, and a phone draws its letters smaller where it would not
  fit (`adjustsFontSizeToFit` — «Дасгалжуулагч» needs it under some 310
  points of width). No floor is set for that: React Native 0.88 takes
  `minimumFontScale` in and reads it in no layout code on either
  platform, so the letters stop only at its own 4 points. The names
  grow with the text size the phone is set to, to 1.3 times and no
  further, as the bottom bar's do: a third of a phone has no more room.

**«Сүүлийн тоглолт»** is a tile before the Handicap Index®: the strokes
on the member's card in the large figures, the course, and a line — the
day («5-р сарын 10», with its year when that is another one), the format
when it is not plain stroke play, the strokes to par where the app
holds the course's card («+14»), and «12 нүх» at the end for a card that
was not entered to its last hole. The row opens that game's card (12),
in the «Тоглох» tab over the list — «back» leads to the games list —
and «Бүгд» opens the games list, where every played game is.

- **Which game**: the newest game that is over in which the member is
  in a flight and has a hole on their card — in scramble and foursome
  their team's one ball. Not a game they only made or wait for a place
  in, and not one with nothing entered. With no such game there is no
  tile.
- **For as long as it is the last**, whatever its age.
- **Gross, and to par.** No net and no place among the players: the
  app works out no handicap of its own (see «Handicaps»). It is the
  score the games list shows on a played game's row.

**What is read.** The forecast, by the game page's own request, for the
weather's place. The games the home already listens to. And **the news
by its last keys**: the home asks for the newest eight pieces
(`onLatestNews`, `MOST_ASKED`) — the six the banner shows and two more,
for a record among them that is no news (one with no title, which
neither of the admin's pages will store). Until this step it read
every piece the club keeps, with the picture stored in each, as V1's
home does. A piece's key begins with the moment it was made — V1's
admin page and the console's both write it so — and the database hands
over the last so many by key with no index added to its rules. The hub
reads every piece, as before, while it is looked at.

- **A piece stands by its key.** One whose date was written over by
  hand to be the newest is among the home's eight only if its key is
  among the newest eight; the hub lists it by its date, as before.
- **A key the pages did not make** — a whole number, or a word that
  sorts before «n_…» — counts as older than every piece they made. No
  page writes such a key.
- **A read the rules refuse gives none**, as before, and that read is
  over: the home asks once for as long as it is there. Under the
  repository's rules the news and the sponsor's record are readable by
  everyone, so this does not arise.

### Where they part from V1's home

1. **The weather is at the greeting's side**, folded to a sign, the
   temperature and the wind, with the rest behind a press. V1 has a
   strip of its own under the greeting: the sky in a word, the
   temperature, the day's range, and the chance of rain when it is over
   20 in a hundred — no wind, and nothing of what it feels like.
2. **It names its place**, and for a course typed by hand it is the
   club's weather. V1's strip names no place, and shows the weather of
   Ulaanbaatar's centre for such a course.
3. **Of the game being played too.** V1 takes the next game that has
   not begun.
4. **The chance of rain is said whenever the forecast gives one.**
5. **The forecast's source is named**, with a link. V1's strip names
   none.
6. **Asked for again when the hour turns**, while the home is open. V1
   asks when its home is drawn.
7. **Three ways out.** V1's home has no such row.
8. **The last game stays for as long as it is the last.** V1 shows it
   for the seven days a played game stays in its history.
9. **Gross and to par only.** V1 adds the net that counts («Нет +6»),
   the two nines of Competition 9/9, and the member's place among the
   players of a stroke game.
10. **The last game opens its card**, and has «Бүгд». V1's opens the
    game's page, at its board.
11. **The last game stands after the games to come**, before the
    handicap. V1 has it right under the next game.
12. **The newest eight pieces of news are read.** V1's home reads
    every piece.

Kept as V1 has them: the weather of the member's next game's course,
the club's with none; the hour read on Ulaanbaatar's clock; the sky's
names and signs; no weather where there is no forecast; the last game
as the newest played game the member is in a flight of, with a hole on
the card; its title, «Сүүлийн тоглолт».

### Where they part from the design (01)

The design's home has none of the three: under its greeting stand the
next game, an invitation, the tournament being played, the Handicap
Index® and the games to come. They are the owner's choice of
2026-12-17, from a picture of the home with each of them drawn on it;
the last game had been moved off the home to the «Тоглох» tab when the
home was first built, and is on both now.

### What they were tried on (01)

On stand-in games, news and forecasts, never the club's own: nothing was
read from or written to the real database, and the weather service was
never asked — in a browser the run itself answers the forecast's
address. The two models have 30 tests of their own among the app's 1,237
— where the weather is of, the hour it is now on the forecast's clock,
every figure whole, what is left out when the forecast has it not, an
answer whose hours or days are no list; which game is the last one
played, whose it is, what its line says in each format and for a card
not entered to its end. The models were changed on purpose 135 times:
128 changes fail a test, and the 7 left make no difference, each for a
reason written beside it (the shared rule hands whole degrees already; a
number that is none is refused by the next test). What the home asks the
database for — the newest eight pieces of news by their keys — was run
against a stand-in database (11 tests; 31 changes made to it on purpose,
each caught) and against the real database's own emulator (10 tests: of
30 pieces kept, eight are sent to the phone; the order of keys is whole
numbers first, then words): 16 changes made on purpose, 15 caught, and
the one left is the same on the real database. The stand-in database was
then held to what the emulator had handed over, scene by scene: the same
in all 62 (and of 19 changes made to the stand-in on purpose, 18 fail
that comparison and the one left makes no difference).

In a browser, in Mongolian and in English: 67,609 checks in Mongolian
and 67,511 in English, all met.

- **The weather** (24,946 checks in Mongolian, 24,926 in English):
  folded and opened at five widths from 320 to 768 points, by a finger
  at its middle, its top and its foot, and by a keyboard; on a phone of
  280 points, where the date gives way; ten kinds of forecast — with
  nothing but the sky and the temperature, a cold one, one written on
  UTC's clock, one that does not say its clock, no chance of rain, no
  wind, a chance of rain in tenths, a chance of rain of nought, a wind
  of nought, four tenths under nought — each held to the model and, in
  Mongolian, to plain words written by hand; no forecast in seven ways
  (the service not reached, a fault, words, an empty answer, an answer
  that is nothing, a forecast with no temperature for the hour, one that
  does not reach the hour): no weather, nothing moves, and nothing is
  asked twice; an answer that comes late, and one that comes after the
  app gave up; the member's game moved from course to course — another
  course the app knows, one typed by hand, one abroad written with
  blanks round it, its neighbour at the same place on the map, and the
  game deleted — each course's forecast asked for once, by its place;
  the game moved while a forecast is on its way, and an answer that
  comes for a course that was left; seven other members, with greetings
  of two and three lines; a member whose next game is at another course,
  for whom that course's forecast alone is asked for; the games not
  read, when none is; the hours passing, six times — the next hour read
  from the forecast the phone holds, a new one asked for when the hour
  turns and not before, the old one standing when the service is not
  reached; another tab in front, for an hour; what the phone keeps of a
  forecast — fresh, three hours old, seven, renewed, and four things
  that are no forecast. The request is held word for word: a course's
  place and nothing else, no cookie, no key. The source pressed opens
  its own site, once, and is pressed on its words alone.
- **The three ways out** (2,387 checks in each language): at five widths
  and at 280 points, where the name of two words takes a second line
  whole and the name of one word stays on its one; each pressed at 390
  and at 320 — its page comes, its own way back leads where it should
  (the coaches' page lies over the hub), nothing is written; each
  reached by a keyboard.
- **The last game** (4,840 checks): at three widths; its row pressed —
  that game's card, whose way back is the games list — and «Бүгд»; a
  Stableford game, a game with no course written, a course with a long
  name at two widths; seven members, three of whom have no played game
  with a card; the next year, when its day says its year; and while the
  home is open — a stroke changed on that card from another phone, a
  game still to come with strokes on its card, a newer game over with
  nothing on the member's card, the same finished with two holes, and
  the games deleted one after another.
- **The news the home asks for** (11,696 checks): twelve pieces kept,
  ten with the two oldest dated the newest by hand, ten with two that
  are no news, keys that are whole numbers — the last eight by key are
  handed over and the newest six of them shown; the hub lists every
  piece, and stops listening when it is left; the sets changed under the
  open home.
- **The banner's and the strip's own scenes** (23,740 checks in
  Mongolian, 23,662 in English: what is drawn, the presses, pictures
  that come late, changes while the home is open, the turns, the shade)
  were run again with the weather, the ways out and the last game on the
  page, each held on every screen of them.

That the run can fail was tried with 202 faults planted in the app's
code one at a time — when the weather is asked for and of where, what it
shows folded and opened, every size, colour and distance of it, the ways
out and where they lead, the last game and what its row says, the news
asked for, the models and the words. As it first stood (186 faults) the
run caught 146. The 40 it let through showed what it did not try: an
hour that passes with another tab in front; a forecast still on its way
for the course a game was moved to, and an answer that comes for a
course that was left; a forecast with no wind, with no chance of rain,
with a chance in tenths, and with a wind, a chance of rain or a
temperature of nought; a phone of 280 points; what a phone is told of
each line of words — its lines, its fitted letters, how far it grows,
that it gives way; how far from its words the source is pressed; a
course with a long name, a game with no course, a format in the last
game's line; and a game still to come, or over with an empty card, while
the home is open. With twelve scenes and thirteen lines more, and
sixteen faults more, the run catches 201 of the 202; the one left
changes nothing on the page (the shared rule hands the home whole
degrees, so rounding them again shows the same). With nothing planted it
is met.

The screens that were there before the step were set beside themselves
as the commit before draws them: 257 screens in each language, 3,502
checks — every word, every element with its attributes where it stands,
and the picture — the same, but for the step's own on the 47 that show
the home: the weather, the ways out and the last game, taken out before
the rest is compared, after the date was held to where the commit before
draws it. That comparison was put to the test too: each build beside
itself is the same (47 screens, 611 checks in each language); with the
step's own left in, every one of those homes fails (all 47); and one dot
of a picture drawn off fails each of the 26 screens it was tried on, by
its picture alone.

What a browser cannot show, and what was held instead. The build a
browser draws is not told three things a phone is: to draw a line's
letters smaller where it does not fit (`adjustsFontSizeToFit`), how far
letters may grow with the phone's text size (`maxFontSizeMultiplier`),
and that a line of words in a row gives way only where it is told to
(`flexShrink`; a browser lets it give way unasked). For those the run
reads what the app hands to each line of words — the date, the place, a
way out's name, the last game's course — and holds it; what a phone then
draws of it is to be seen on a phone.

Still to be seen on a phone, first: the weather coming a moment after
the home, and opening under a finger; the date beside it on a narrow
phone and with the letters made larger in the phone's settings (the
date's letters are drawn smaller there, which no browser shows); the
one-word name «Дасгалжуулагч» on a narrow phone; the source's link
opening the browser inside the app; the last game's row opening its card
and the way back from it; and what VoiceOver and TalkBack say of the
weather, folded and opened, of a way out and of the last game's row.

## The tournaments list (03b)

The «Тэмцээн» half of the «Тоглох» tab: `src/play/tournament-list.tsx`
draws it, `src/play/tournaments-model.ts` works out its rows (with tests),
`src/data/tournaments.ts` reads it. Nothing on it writes. A row opens the
tournament's own page in the app: a board's (06, below), or a match-play
tournament's with its Match Center (06b, below).

From the top:

- **«Явагдаж байна»**: the tournaments on the course, the one that began
  first on top. Under a name stands the round, where the tournament has
  more than one («2-р раунд»), the course and the field («42 тоглогч»);
  for match play the day («1 дэх өдөр», or «Playoff»), how many matches
  are out («5 матч явагдаж байна», or the course when none is) and the
  field. Then who leads: «Тэргүүлж байна Б. Ганзориг −6», a score under
  par in red; for a cup its two teams and their points, the side behind in
  grey («ALTAI 3.5 – 2.5 WELLCOM»). And on a board the member's own place,
  on a yellow line: «ТА T5 Б. Тэмүүлэн −1 THRU 12» («F» once their round
  is in).
- **«Удахгүй болох»**: what is still to come, the soonest first — its
  days, its course, its field — marked «УДАХГҮЙ», or «БҮРТГЭЛ НЭЭЛТТЭЙ» on
  a record that carries V1's `registerOpen`.
- **«Өнгөрсөн тэмцээн»**: what is over, the latest first, under the year
  of its last day. The latest year stands open and the others are folded;
  a record with no day at all comes last, under «Огноогүй». Each row has
  its days, course and field, and who won: «Ялагч Д. Энхбат −5».

A tournament is being played, still to come or over by what an admin
pinned on it, else by its days — the last one counting whole — and a
tournament scored in the app is over the moment its last card is in. The
list ranks gross strokes, or Stableford points where the tournament is
played for them, and never by a reader's own gross or net switch. Those,
who leads, whose line is whose and how a cup's points are read are V1's
rules: `packages/core/src/tournament-list.js`, which
`scripts/test-tournament-list.mjs` checks against V1's own lines (kept in
the test as they stood on 2026-12-07) over 37 kinds of record. V1's pages
still run on their own lines.

What a row says beyond the plain case:

- **A tournament run in divisions** has a line for each, tagged «ЭР» and
  «ЭМ».
- **Two level in front** are both named; **more than two** are counted:
  «3 тоглогч тэнцсэн», and teams as «3 баг тэнцсэн».
- **Stableford** totals carry their word, «39 оноо»: a bare «39» beside a
  name reads as strokes.
- **A cup with nobody ahead** says «Тэнцүү» where the caption would be. One
  that ended level and was settled by a playoff names its winner and adds
  «WELLCOM playoff-оор ялав»; the points stay level, for a playoff pays
  none.
- **A draw of singles** has no result line: nobody leads a draw.
- **The member's own name** in front, or among the winners, has «ТА» before
  it, and then there is no line of their own under it: nobody is shown
  twice. The line of their own is only on a board that is being played,
  once they have a place or a status («WD») against their name.
- **The round** is told only where there is more than one, and the field
  is left out when the record holds nobody.
- **What a record does not say is left out.** A record with no name is
  «—». A row opens a page only when the record's id can be one (letters,
  digits, «_» and «-»); any other is shown and opens nothing.

How it is read. The database keeps a tournament whole in one place — its
cards, its draw and its pictures — and has no lighter list beside it, so
the list is read as V1's home screen reads it: the whole of
`tournaments/`. The app asks for it the first time the «Тэмцээн» half is
opened, and not before; from then on it goes on being told of changes for
as long as it runs, because letting go and asking again would bring the
pictures down again. What it is told is made into a list only while the
list is looked at — its half chosen, the tab in front. Put aside, the list
stays as it stood and catches up when it is looked at again; its clock
moves only then too. And a year that is folded away is counted and not
worked out, so what the list costs to make stays with what is on the
screen. A lighter place to read from would be the server's to keep, and is
asked in `TASKS.md`.

Both halves of the tab stay as they were left when the other is looked at:
the filter and the place in the games, the open years and the place in the
tournaments.

Where it parts from V1's list, on purpose:

- **Whose line is the member's** is told by their id, and by their name
  only on an entry that carries no id (a name typed in by hand, a record
  from before scores were kept in the app). V1 goes on to the name whenever
  the ids did not match, so two members whose names are made of the same
  words are each shown the other's line as their own.
- **A cup settled by a playoff** reads as level in V1's row, which compares
  the points alone.
- **The field is counted in people.** V1 counts a team event's teams with
  their members: ten teams of four read as fifty players there.
- **«Тэнцүү»**, **«оноо»** and **«3 баг тэнцсэн»** are the app's: V1 keeps
  «Тэргүүлж байна» or «Ялагч» over two level scores, prints the bare
  number, and calls teams players.
- **The member's place** on the row is the design's. V1's list marks the
  member's name where it stands in front, and has no line for them.
- **The mark of a tournament being played** is «ШУУД», as on the rest of
  the app; V1's list says «Явагдаж байна».

Where it parts from the design (03b):

- **No «+ Тэмцээн»** in the header. Making a tournament is an admin's
  wizard, which is not built.
- **A name may take two lines**, and so may the line under it; the design
  cuts each at one.
- **A result that does not fit beside its caption goes under it**, whole —
  on a narrow phone, with two long names level, with a cup's score in two
  figures — and only there is a name cut. The design draws one line.
- **Lines the design does not draw**: the divisions, the level ones
  counted, «Тэнцүү», the playoff's line, «Огноогүй», and the two empty
  lists («Тэмцээн байхгүй байна»; with only past ones, «Одоогоор явагдаж
  байгаа болон удахгүй болох тэмцээн алга.»).
- **No year beside a day** («5-р сарын 8–9»), as in V1: what is over
  stands under its year.

Not in it: registering for a tournament (the design's 06c to 06g — V1 has
no such thing, and nothing in V1 sets `registerOpen`, so the mark shows
only on a record somebody set it on by hand); and the home screen's block
for a tournament being played.

## The tournament's page (06)

`/play/tournament/[id]`, over the «Тоглох» tab's list: a row of the
tournaments list opens it, and so does a tournament's notice.
`src/play/tournament-screen.tsx` draws it, `src/play/tournament-model.ts`
works out everything on it (with tests), `src/data/tournaments.ts` reads the
one record. The ranking, each line's movement, the cut, the member's way to
their card, the draw and the facts are V1's rules:
`packages/core/src/tournament-page.js`, which
`scripts/test-tournament-page.mjs` checks against V1's own lines (kept in
the test as they stood on 2026-12-08). V1's page still runs on its own
lines.

**Two things on it are real.** There is no test system behind the app.
«Мэдэгдэл авах» writes the member's wish on the database V1 uses
(`tnSubs/{tournament}/{member}`), and the server sends a notice to whoever
is listed there when a round's draw is published. And when the page of a
tournament scored in stroke play is opened by a member who plays in it, or
by an admin or a marshal, the app puts the phone on the club's list of
devices (`mpDevices`), which the database asks of a phone before it takes
a stroke from it: asked here, while there is a connection to ask with, so
that score entry opens ready out on the course — see «A tournament's score
entry» below. Everything else on the page only reads. The page was tried
with the data layer replaced, never against the club's real tournaments.

This part is the page of a tournament that is ranked on a board: stroke
play — a field of players, of teams (Scramble), for Stableford points, in
divisions — and a record from before scores were kept in the app, whose
board was typed in. **Match play** — a cup, a draw of singles — has the
same page with a head and tabs of its own, «Match Center» the first of
them: «The Match Center», below. Where such a tournament's record holds a
typed-in board as well, «Тэргүүлэгчид» stands beside «Match Center» and
reads as it is described here.

From the top:

- **The head**, navy: the mark — «ШУУД», «БҮРТГЭЛ НЭЭЛТТЭЙ», «УДАХГҮЙ»,
  «АЛБАН ЁСНЫ ДҮН» — and beside it, while the tournament is played, the
  round where there is more than one («R2 · ЯВАГДАЖ БАЙНА»); the name; the
  course and the city; the days, the format and how long it is («5-р сарын
  14–15 · Stroke play · 36 нүх», a team event's team size with it); the
  organiser's logo.
- **The tabs**: «Тэргүүлэгчид», «Флайтууд» once a round is drawn,
  «Хуваарь», «Мэдээлэл». While their names fit they share the row's width;
  where they do not — the four of them on a phone 320 points wide — no
  name is cut short: the row slides sideways, and brings the chosen one
  into sight.

«Тэргүүлэгчид»:

- **«Таны байр»**, on yellow, for a member who plays in it: their place,
  their total and the holes they have played («T5 · НИЙТ −1 · НҮХ 12»; in
  a tournament run in divisions, «Таны байр · Эр»), and **«Оноо оруулах»**,
  the way to score entry (10) — their flight's once the round is drawn,
  their own card's before; a member of a team that plays one ball has no
  card of their own, and no button till the round is drawn. Until the
  flight's tee time the button waits and says when it opens («Оноо оруулах
  · 14:10-д нээгдэнэ»); it opens on the minute, with no reload.
- **How the board is read**: GROSS or NET, where the field has handicaps
  and is not played for points; «STABLEFORD · NET» said in their place
  where it is; a division («БҮГД», «ЭР», «ЭМ») in a tournament run in
  them; and a name looked for. With none of the first three to choose, the
  row is the search field itself.
- **The board**: the place and how it moved since the round before (a
  pointer and the places, a dash for a line that kept its place), the
  name, the total, the holes played («F» once the round is in), and the
  rounds — in columns of their own while there are two and the phone is
  360 points wide or more, under the name otherwise. Under par is red.
  The leader's name is heavier; the member's own line is on yellow with
  «ТА». In a net reading and on a Stableford board the handicap the total
  was worked out with stands under the name. A tournament run in divisions
  has a table for each. A line opens the player's card.
- **The cut**: while it is ahead, a line across the board after the last
  place inside it — «CUT ШУГАМ» at one end, «ЭХНИЙ 8» at the other; once
  it is made, «CUT-ЭЭС ХАСАГДСАН», written the same way, over those who
  missed it. A line that is out — cut, withdrawn, disqualified — is grey,
  with «–» for its place and «CUT», «WD» or «DQ» where its holes would
  be.
- **«Цааш үзэх (22)»** brings twenty more lines, to every table at once
  (V1's way), and under the last table stands «Сүүлд шинэчилсэн: 13:24» —
  the hour today, the day for an older change.
- **«Ивээн тэтгэгчид»**: the organiser's partners in the organiser's
  order, twelve at most. One is a plaque; two or more take the plaque in
  turn, as on V1's page — swiped by hand, and moving on by themselves
  every 3.5 seconds while the page is looked at, waiting 5 seconds after a
  finger was on them, and not at all when the phone asks for less motion
  or a screen reader is on (`src/ui/use-still.ts`). A partner with an
  address opens it.
- **«Үр дүн»**, once there is somebody to name: the results' own page (08,
  «The results» below).
- **«Мэдэгдэл авах»**, until the tournament is over: the switch above. It
  waits for the database to say how it stands, stays where the finger left
  it while the wish is written, and goes back, saying why, when the wish
  was not kept: no connection (nothing is tried), the database refused, or
  no answer in ten seconds — «Сүлжээ удаан байна. Түр хүлээнэ үү…», which
  goes when the answer comes after all.

«Флайтууд», once a round is drawn: the flights by what they are doing — on
the course, still to tee off, in — each a card with how its players stand,
and behind each card the flight's own page, hole by hole. It has a part of
its own: «The tournament's flights», below.

«Хуваарь»: «Оноо оруулах» again, then the draw of a round — the round of
the day, or the one chosen where more than one is drawn («R1», «R2») — a
card for each flight: its number, «ТАНЫХ» on the member's own, its
division (each player's, in a flight of both), its tee time and the hole it
starts from («10-р нүхнээс»), and its players with their handicaps. The
member's own flight, and every flight for an admin or a marshal, has
«Оноо оруулах», which opens score entry for the flight. A round that is
not drawn says «Флайт хуваарилаагүй байна.»

«Мэдээлэл»: the facts V1's tab gives — the place, the days, the format,
the course, the tee with its two ratings («Blue · 71.4/131») and, in a
tournament run in divisions, the women's, par, the holes, how it is
scored, the cut («1-р раунд · эхний 8»), the divisions, a team's size, the
field — then the description, the «Удирдамж» with its text and its picture
at the picture's own shape, the format's rulebook where the tournament has
one («Форматын дүрэм»: a Scramble's, a Four-Ball's, a Foursome's — «The
format's rulebook», below), «Вебээр нээх», and when the record last
changed. «Вебээр нээх» leads to V1's page of the tournament and names
nothing; until 2026-12-17 it named the format's rules, which the app's
page did not hold. A fact the record has
nothing for is left out. A name too long for the head (over 26 letters, which the
head sets smaller and may cut after three lines) leads the facts, whole.

How it is read. The page listens to its one record
(`tournaments/{id}`) for as long as it is open, and asks for nothing else
but the member's wish, and that only while the board is looked at. It is
drawn again only while it is looked at: with another page or another tab of
the app in front it stays as it stood and catches up on the way back, and
its clock moves only then too. Each tab is made when it is first opened
and kept from then on with what was chosen on it — the page's first one
like the rest: until step 18b the first tab, which nobody chose, was let
go of the first time the member left it, and came back as it first stood;
a tab that is not the one chosen is not drawn again. Choosing how the
board is read, or typing a name, starts the board again from its first
line. While a name
is looked for, «Таны байр» gives its room to what is found, and the list
ends where the keyboard begins.

**Nothing in a record is taken on trust.** The address names a tournament
only when it can be a key — letters, digits, «_» and «-» — and anything
else asks the database nothing and reads «Тэмцээн олдсонгүй», as a record
that is gone does, even one deleted while the page is open. A player's or a
flight's key goes into one of V1's addresses under the same rule, and a
line whose key does not pass leads nowhere. A picture is drawn only when it
is an image written out in the record itself (PNG, JPEG, WebP, GIF; an SVG,
which V1's pages draw and a phone's picture does not, gives way to the
partner's name); one the phone cannot read is left out. A partner's address
is opened only when it is plainly a site, by the stricter reading
`tournament-page.js` explains. Names and texts are plain text.

A line of the board, and a line of the totals on a flight's page, leads to
that card's own page in the app (07, «The player's card» below), read as
the board is — gross or net — «Үр дүн» to the results' own (08, «The
results» below), and «Оноо оруулах» — the board's, the draw's, a flight's
on «Флайтууд» and on its own page — to score entry in the app (10, «A
tournament's score entry» below). One link still leaves the app: «Вебээр
нээх», on «Мэдээлэл», opens `#/tournament/{id}` on V1's site, in the
in-app browser.

Where it parts from V1's page, on purpose:

- **«Флайтууд»** has a list of its own, under «The tournament's flights».
- **A line that is out** shows «–» in the place and its status where the
  holes would be, as the design draws it; V1 writes the status in the
  place. V1's order of the lines is kept.
- **The rounds** have no column while the first is played: V1's «R1»
  column there says the total again. Two rounds go under the name on a
  phone narrower than 360 points, where V1 keeps them beside it; three or
  more stand under the name, as on V1's page on a phone.
- **The handicap** stands under a name only where the total was worked out
  with it; V1 shows it whenever the field has handicaps.
- **The draw** says each flight in words on a card of its own («1-р
  флайт», «10-р нүхнээс»), as a game's flights are on its page; V1 sets
  the number, the tee time and the start hole in columns under a header
  row. «Хуваарь · R2» names the round only in a tournament of more than
  one, where V1 always does; V1's way to print the draw is not here.
- **A name is looked for in the whole field**, whichever division was
  chosen; V1 looks in the division shown.
- **«Сүүлд шинэчилсэн»** gives the hour of a change made today and the day
  of an older one; V1, and the design after it, say how long ago («2m»,
  «3h», «2d»).
- **«Үр дүн»** says how far the results have got, and that they can be
  shared: «2-р раундын байдлаар · хуваалцах»; «Явагдаж байна · хуваалцах»
  in a tournament of one round, which has no round to count; «Албан ёсны
  дүн · хуваалцах» once it is over.
- **Whose line is the member's** is told as on the tournaments list: by
  their id, by their name only on an entry that carries no id.
- **The partners keep still** for a member who asked the phone for less
  motion — as V1's do — and under a screen reader too; the dots under them
  show the place and are not buttons.
- **The field is counted in people**, as on the list.
- **A partner's address** is read more strictly than V1 reads it.
- **What a record holds that is no such thing** is left out: a number of
  rounds that is no number (V1: «NaN нүх»), a handicap that is none (V1:
  empty brackets in the draw), a cut size that is no count (V1's board
  stops on one below zero).
- **Words**: «Флайт», «Tee», «Пар» and the number first («1-р флайт»,
  «10-р нүхнээс»), as on the rest of the app; V1 says «Групп», «Тий»,
  «PAR».

Where it parts from the design (06):

- **The tab row slides sideways** on a phone too narrow for the four
  names; the design draws them on one wide enough.
- **Under «Флайтууд»** the design draws nothing: the tab's name is all it
  has. What the app shows there is in «The tournament's flights».
- **A name may take three lines**, and is set smaller when it is long; the
  design draws a short one.
- **The filter row** has what the tournament has. The design draws
  everything at once — GROSS and NET, the divisions, the search glass;
  a Stableford board names its reading where GROSS and NET would be, and a
  board with nothing to choose has the search field alone.
- **«Оноо оруулах» goes under the member's numbers**, at full width, on a
  narrow phone and while it has the tee time to say.
- **The partners** are plaques that take turns, with dots under them; the
  design draws one banner.
- **«Үр дүн»** reads «2-р раундын байдлаар» (the design: «R2-ийн дараах
  байдал»).
- **«Сүүлд шинэчилсэн»**, as above.
- **The phone's own switch**, in the brand's colours, for «Мэдэгдэл авах»;
  the design draws one of its own.
- **Lines the design does not draw**: the cut while it is still ahead,
  «WD» and «DQ», a table for each division, the handicap and the rounds
  under a name, the button that waits for the tee time, «Тохирох тоглогч
  алга», «Оноо оруулаагүй байна», the Stableford board with no pars to
  count by, «Тэмцээн олдсонгүй», and all of the «Хуваарь» and «Мэдээлэл»
  tabs.

Not in it: the flight matches of a two-team Scramble, which score entry
(10) reads for the flight being entered; printing the draw; making the
«Удирдамж» picture larger; registering (06c to 06g). (The formats'
rulebooks were in this list until 2026-12-17: «The format's rulebook»,
below.)

Checked in a browser only, with stand-in data — seventeen tournaments of
every kind, at 320 and 390 points wide, in both languages. Still to be seen
on a phone: the head, the member's place and the filter row staying in
place over a long board on a short screen; the list against the keyboard
while a name is typed; the phone's switch; the partners taking turns, and
keeping still under Reduce Motion and a screen reader; a WebP picture on an
iPhone; the «Удирдамж» picture measured from the record
(`Image.getSize`); a partner's address with Cyrillic letters in it; the
flight's tee time read by the phone's own clock («2026-08-21T08:00»);
whether a tab left for another keeps its place in its list; the tab row
sliding under a finger, and with the phone's type set larger.

## The tournament's flights (06, «Флайтууд»)

The second tab of a tournament's page, there once a round is drawn, and
behind each card on it the page of one flight: `/play/flight/[id]`, with
the round and the flight after the tournament
(`/play/flight/<tournament>?round=2&gid=<flight>`).
`src/play/flights-view.tsx` draws the tab and `src/play/flight-screen.tsx`
the page; `src/play/flights-model.ts` works out everything on both (with
tests). **Nothing on either writes.** They read the tournament's one
record, as its page does (`src/play/use-tournament.ts`), and nothing else.
They were tried with the data layer replaced, never against the club's real
tournaments.

The design gives the tab its name and nothing under it. So what the tab
does is V1's (`src/strokeplay-flights.js`), and how it looks is this app's:
the shelves as the Match Center (06b) draws its own, a flight as the
«Хуваарь» tab draws one, a card's holes as the Scorecard (12) does. Which
flights there are, what each is doing, their order, which rounds are folded
away, whose flight is the member's own and who may go on to enter a
flight's strokes are V1's rules, written out in
`packages/core/src/tournament-flights.js`;
`scripts/test-tournament-flights.mjs` runs V1's own module beside that file
and holds the two to the same answer, but for the one rule below. A
flight's card hole by hole is `packages/core/src/strokeplay.js`'s
(`spFlightGrid`), which V1's flight card and its scorers read too. V1's tab
still runs on its own lines.

**One rule is not V1's: a flight does not wait for a player who has left
the tournament** — withdrawn, disqualified and the like («WD», «DQ»;
`tournament-sheet.js`, `isRetired`). The flight is finished once every card
still being played has its eighteen holes, and the hole it is on is the
first one such a card still has empty. V1's tab waits for every card: there
a flight one player walked off stays «LIVE» for ever, on the hole where
they stopped — though V1's own reading of the whole field leaves such
players out, and calls the tournament final without them
(`strokeplay.js`, `spFieldComplete`). V1 is not changed; whether it should
follow is asked in `TASKS.md`.

The tab, from the top:

- **Three shelves**, each there only when it has flights: «ШУУД» — on the
  course: a card has a hole, and not every card is in — «УДАХГҮЙ», still
  to tee off, and «ДУУССАН», with how many flights each holds («2 флайт»).
  A shelf holds the flights of every round that are doing the same. Where
  they are one round's and stand open, the round and its day end the
  shelf's head («R2 · 5-р сарын 15»); otherwise each round has a line of
  its own. A tournament of one round names no round.
- **A flight's card**: its number, «ТАНЫХ» on the member's own, its tee
  time and the hole it starts from («10-р нүхнээс») — the head the
  «Хуваарь» tab draws — and a row for each card in it. On the course a
  row has the name, the score against par and how far that card has got
  («−1», «11 нүх»; «F» for a card that is in). A finished flight's rows
  have the score alone, and one still to tee off its names. Under par is
  red. Within a round the member's own flight comes first, then the
  draw's order.
- **Other ways of scoring.** A Stableford tournament's rows are in points
  («12 оноо»). A team event has a row for each team; where each of a pair
  plays their own ball (Four-Ball), a row for each of the two and under
  them the pair's better ball, drawn quiet: it is nobody's own card. On a
  course the app holds no par for each hole of, a row shows its strokes.
- **One who left the tournament** says so after their score («WD», «DQ»),
  in grey, whatever the flight is doing.
- **The flights still to tee off** are shown three to a round, the
  member's own leading them, with a row under them for the rest — «Бусад
  3 флайт · Хуваарь» — which opens the «Хуваарь» tab at the first round
  that has more. A flight that has not teed off has nothing to show yet
  but its names, and that tab is where a draw is read.
- **A round with every card in** stands behind one row («R1 · 5-р сарын
  14», «10 флайт»), which opens it and closes it; what the member opened
  stays open while scores come in and while another tab is looked at.
  Where such a round is all the tab has, it stands open.
- **«Оноо оруулах»** at a card's foot, for whoever may enter that flight's
  strokes — a member on their own flight, an admin and a marshal on any —
  until the flight is in. It does not wait for the tee time (V1's way on
  this tab). It opens score entry for the flight (10, «A tournament's
  score entry» below).
- **The rest of a card opens the flight's page.**

A flight's page, from the top:

- **The header**, navy: «3-Р ФЛАЙТ», and the way back.
- **The head**: the tournament's name; «ТАНЫХ» on the member's own flight,
  and what the flight is doing; then the round, its day, the tee time and
  the hole it starts from («R2 · 5-р сарын 15 · 09:20 · 10-р нүхнээс» — the
  round only in a tournament of more than one).
- **«Оноо оруулах»**, a button, for whoever may enter the flight's strokes.
- **The totals**, a line for each card: the name, the total as the board
  writes it («−1», «E»; points in a Stableford tournament), the holes
  played («11», «F»; «WD» for one who left) and the strokes. On a course
  with no par for each hole the total is the strokes, and they have no
  column of their own. The member's own line, or their team's, is on
  yellow with «ТА». A line opens that card's own page (07), on the
  flight's round — a pair's better ball too, which is the pair's card.
- **The card**: holes 1–9 and holes 10–18 as two tables — the pars, each
  row's strokes with every hole marked against its par, the nine's total.
  They are the Scorecard's tables, drawn by the one file
  (`src/play/card-grid.tsx`). While the flight is on the course, the hole
  it is on has its number underlined.
- **What the marks mean**, once a hole is in on a course with pars.
- **«Хэвлэх / PDF»**: the flight's card as a sheet to print, laid out by the app (src/play/card-print: flightSheet) and sent to the phone's print sheet or made a PDF and shared, with the marker's and the player's signature lines; in a browser, V1's page (#/spsheet).

Score entry (10) opens the same page over the tabs
(`/tournament-flight/[id]`) as its «SCORECARD»: there it has no «Оноо
оруулах» — «back» leads to the hole being entered — and a line of its
totals opens the card over the tabs as well.

A flight that is not there — the draw was made again, or the address is an
old one — reads «Флайт олдсонгүй», and a tournament that is not there
«Тэмцээн олдсонгүй», each with «Буцах». An address that cannot be a
flight's asks the database nothing. Should the draw be taken away while the
tab is looked at, the page shows the board again. The page is over the
tournament's page, and «back» leads there; opened by its address alone, it
has the «Тоглох» list under it, as a game's page has.

Where the two part from V1's tab, on purpose — beside the rule above:

- **The flights still to tee off are three to a round**, with the row to
  «Хуваарь»; V1 lists every one.
- **A round's line** ends the shelf's head where the shelf is one round's,
  and a tournament of one round has none; V1 writes one over every round's
  flights.
- **A round that is in is folded only while there is something else on
  the tab**; V1 folds it always.
- **A row says how far its own card has got** in words («12 нүх»), and
  only while its flight is on the course: a finished flight's rows have no
  «F» after them, and a flight still to tee off has names and no dashes.
  The flight has no line of its own for it; V1's card has one («Thru 13»,
  the furthest any card in the flight has got).
- **One who left the tournament** is marked; V1's card shows their score
  like anybody's.
- **On a course with no par for each hole** a row shows its strokes; V1
  writes a dash for as long as the round lasts («0 оноо» in a Stableford
  tournament).
- **A card says what its flight is doing by the shelf it is on**; V1's
  carries the word as well.
- **A flight's card is a page**, where V1 opens a window over the tab. The
  totals stand over the holes, a line for each row, which V1 has in a last
  column behind the second nine; the two nines stand one under the other,
  where V1's are side by side and swiped between; the hole the flight is
  on is marked only while it is on the course.
- **A tournament that is not stroke play has no flights**, whatever was
  left on its record, and a flight drawn in a round the tournament does
  not have is not shown.
- **Words**: «3-р флайт», «10-р нүхнээс», «ТАНЫХ», «ШУУД», as on the rest
  of the app; V1 says «Групп 3», «10-р нүх», «Миний флайт», «LIVE».

Not in them: the flight matches of a two-team Scramble, which score entry
(10) reads for the flight being entered. A flight's card on the «Хуваарь»
tab does not open the flight's page: it keeps its «Оноо оруулах» row, for
whoever may enter.

Checked in a browser only, with stand-in data: ten tournaments made for
this — two rounds with flights in, out and waiting at once; one round
being played; two rounds all in, and one; Stableford; Scramble teams;
Four-Ball pairs; a course with no pars; players withdrawn and
disqualified, long names and a flight with no number and no time; a round
being played with tomorrow's drawn — and six of the tournament page's
seventeen, at 390 and 320 points wide, in both languages, as a member in a
flight, a member who is not in the field and an admin. With them: a round opened
and closed, and kept open through a stroke coming in and a change of tab;
the row to «Хуваарь», and the round it opens; a stroke coming in on the
tab and on a flight's page, and a flight finishing there; the way back; a
flight and a tournament that are not there, and a slow answer; the draw
taken away under the tab and under the page; the ways to V1's pages; and
what a screen reader is given. Still to be seen on a phone: a card pushed
to its page and the phone's back gesture; the fold under a screen reader;
the tables on a narrow phone with four long names.

## The Match Center (06b)

The page of a match-play tournament: a cup — two teams playing sessions of
matches for points, as the club's M CUP is — or a plain draw of singles. It
is the tournament's page (`/play/tournament/[id]`) with a head and tabs of
its own, and behind each match the page of that match: `/play/match/[id]`,
with the match after the tournament
(`/play/match/<tournament>?mid=<match>`). `src/play/match-view.tsx` draws
the «Match Center» and «Хуваарь» tabs and `src/play/match-screen.tsx` a
match's page; `src/play/match-model.ts` works out everything on them (with
tests). The head — a cup's two teams and their points with it — is
`src/play/tournament-model.ts`'s (`pageHead`, `boardType`).

**One thing on it is real**, the first of the two a board's page has:
«Мэдэгдэл авах» writes the member's wish (`tnSubs/{tournament}/{member}`),
and in match play the server sends a notice to whoever is listed there each
time a match is decided. Everything else only reads: the tournament's one
record, as a board's page does (`src/play/use-tournament.ts`), and for the
cups that are over the list of every tournament. No hole is entered here.
It was tried with the data layer replaced, never against the club's real
tournaments.

The design (06b) draws the Match Center of a cup being played; the hole
strip on a match's page is the design's of screen 11, where a match's holes
are entered. What the design leaves out is V1's page
(`src/matchplay-view.js`). Which matches there are, what each is doing,
their order, which sessions are folded away, whose match is the member's
own, who may go on to enter a match's holes and when, each session's score,
every player's and every pair's record, the draw and the cups that are over
are V1's rules, written out in `packages/core/src/tournament-match.js`.
`scripts/test-tournament-match.mjs` runs V1's own page beside that file —
the module as it is today, with a stand-in for the page it writes into — and
holds the two to the same answer for every record, reader and moment in the
test, but for the five things below. The scoring itself — who is up, what a
match is worth, when a cup is over — is `packages/core/src/matchplay.js`'s,
which V1's pages and its scorer stand on too; this step does not touch it.
V1's page still runs on its own lines.

**Five things are not V1's:**

- **A match is known by the key it is kept under**, as a tournament is, and
  a row opens it by that key. V1's Match Center reads the `id` written
  inside the match: the same word in every record V1 has made, and where a
  record mended by hand says another, or none, V1's card opens nothing.
- **Only a cup has a scoreboard.** Over a draw of singles with nothing drawn
  yet V1 puts «Team A — Team B».
- **A cup that a playoff settled names its winner** among the cups that are
  over. V1's list compares the points alone, and they are level: it names
  nobody.
- **A side reads the same wherever it stands**: the names of those the
  roster has a name for. V1's «Хуваарь» prints the key of a player who has
  none.
- **What a record holds that it should not is read past**, as though it were
  not there: a side that is no list of players is nobody, a number of holes
  that is none is the eighteen of a match that does not say, a name that is
  no word is no name (`packages/core/src/match-record.js`, with its own
  test, `scripts/test-match-record.mjs`; the tournaments list reads a cup
  through it as well). The scoring both apps stand on reads three of those
  places that way itself since 2026-12-08 — a side, a number of holes, a
  session's key (`matchplay.js`: `matchSide`, `matchTotalHoles`, `isKey`) —
  and the reader takes its caps from there; the rest of V1's lines take a
  record as it is. Since the same day the app reads the whole of a
  tournament's record that way before any rule sees it (see «How a
  tournament is read»).

This step changed nothing in V1; whether it should follow is asked in
`TASKS.md`.

Kept as V1 has them, though one might expect otherwise:

- **A player waits for their match's tee time** before the way to its holes
  opens — also when the match already has holes in — and the button says the
  hour alone («08:30-д нээгдэнэ»), for a match that is tomorrow's too. An
  admin and a marshal never wait (`matchplay.js`, `matchLocked`).
- **A match that names a session which is no longer there** stands in no
  block of «Хуваарь», and counts in the cup's score and in no session's
  line. V1's admin deletes a session's matches with the session, so only a
  record mended by hand has such a match; on the Match Center it stands
  under «Session-гүй».
- **A player the roster gives no team** stands in neither table of the
  statistics.
- **The playoff counts in a player's won, lost and halved** and pays no
  point: it settles the cup, and the score stays level.

The head, navy, on every tab:

- **A cup's**: the mark — «ШУУД», «БҮРТГЭЛ НЭЭЛТТЭЙ», «УДАХГҮЙ», «АЛБАН ЁСНЫ
  ДҮН» — and beside it, while the cup is played, the session to be looking
  at («1 ДЭХ ӨДӨР — FOUR-BALL»: the one with a match out or stopped, else
  the earliest with a match still to finish, else the last), «ЯВАГДАЖ БАЙНА»
  where there is none to name, and «ОНОО ТЭНЦЛЭЭ — PLAYOFF ШИЙДНЭ» once
  every match is decided on level points; whenever a playoff has settled it,
  who took it («WELLCOM PLAYOFF-ООР ЯЛАВ»). Then the name; one line of where
  and when («Sky Resort Golf Club · 5-р сарын 15–16»); the organiser's logo;
  and **the scoreboard**: each team's mark — its own logo where the record
  holds one a phone can draw, a square of its colour otherwise — the name a
  scoreboard has room for («ALTAI»), the whole name under it where that says
  more («Altai Eagles»), and its points. The side that is behind is drawn
  quieter; level, neither is.
- **A draw of singles'** is a board's head: the mark, «ЯВАГДАЖ БАЙНА» while
  it is played, the name, the course and the city, the days, the format and
  the rounds. It has no scoreboard.
- **The tabs**: «Match Center», «Хуваарь», «Мэдээлэл» — and «Тэргүүлэгчид»
  after the first where the record holds a typed-in board as well (V1's
  rule, `tnTabs`).

The scoreboard's type is the design's (the points at 40, a name at 18) where
each half has room for its mark, its name and its points, and comes down by
steps — to 22 and 12 at the least — where it has not: a narrower phone, a
longer name, points grown to «12.5» (`boardType`, which counts the room from
the widths of the type's own letters). Both halves are set alike. The points
are never cut short. A team that was given no short name goes by its whole
one, over two lines.

«Match Center», from the top:

- **The member's own line**, on yellow, over the list and not scrolled away
  with it, for a member who is on the roster once a match is drawn: «Таны
  үзүүлэлт · ALTAI» — the team in a cup — their points, and their record
  over the matches that are decided («оноо · W-L-H 0-0-1»). Beside it
  **«Оноо оруулах»**, the way to the holes of the member's next match: the
  earliest they play in that is not decided. Until that match's tee time the
  button waits and says when it opens («Оноо оруулах · 08:30-д нээгдэнэ»);
  it opens on the minute, with no reload. It leads to the match's score
  entry (11, «A match's score entry» below).
- **Four shelves**, each there only when it has a match, with how many it
  holds («5 матч»): «ШУУД» — on the course — «ТҮР ЗОГССОН», stopped for a
  while, «УДАХГҮЙ», still to tee off, and «ДУУССАН». In a cup with sessions
  a shelf's matches stand under their session. Where the shelf is one
  session's and stands open, the session and the time it starts end the
  shelf's head («1 дэх өдөр — FOUR-BALL · 13:00»); otherwise each session
  has a line of its own over its matches, and the matches that name none
  stand under «Session-гүй».
- **A match is a row**: its two sides, a line to a player, and between them
  its number with how far it has got («№11 · THRU 2») over how it stands. A
  cup's row names the team that is up before the standing («WELLCOM 1 UP»),
  and «AS» stands alone; a draw of singles has no team to name, so the row
  points at the side that is up. A match still to tee off has «№16 · TEE
  TIME» over its tee time («08:30», or «–» with none). A decided one has its
  number over who took it and by how much — «ALTAI 4 & 3», «WELLCOM 1 UP»,
  «ТЭНЦСЭН» for a halved match — the side that took it standing out and the
  other quiet. The playoff has no number, and past its own holes it says
  «SUDDEN DEATH» under the standing. In singles played off handicap the
  strokes a side receives stand under its name («+7 цох.»). The member's own
  match is on yellow, their name heavier with «ТА» beside it, and it leads
  its group; the rest keep the order of the draw. A row opens the match's
  page.
- **The matches still to tee off** are shown two to a session, with a row
  under them for the rest — «Бусад 10 матч · Хуваарь» — which opens the
  «Хуваарь» tab.
- **A session with every match decided** stands behind one row on the last
  shelf — what it is and its score, «1 дэх өдөр — FOURSOMES», «ALTAI 3.5 –
  2.5 WELLCOM» — which opens it and closes it; what the member opened stays
  open while results come in and while another tab is looked at. Where such
  a session is all the tab has, it stands open. The playoff is never folded
  away.
- **«Session-ийн дүн»**, in a cup with sessions, once a match is drawn: a
  line for each session in the draw's order with the two teams' points, the
  side with more of them the dark figure, and a session nobody has a point
  in yet drawn quiet; one more line for the matches that name no session;
  and the playoff's line, which has no figures — it pays no point — and says
  how it stands («WELLCOM 1 UP»).
- **«Байрлал»**, in a draw of singles: a row for everybody with a decided
  match — the matches, won-lost-halved, the points — the most points first,
  then the most wins, then by name. The member's own row is on yellow.
- **«Тоглогчийн статистик»**, in a cup once a match is decided: a row that
  unfolds, where it stands, each team's players with the same three columns,
  and under them «Хосын үзүүлэлт», how each pair has done together.
- **«Үр дүн»**: the results' own page (08, «The results» below) — for a cup
  once it is being played, for a draw of singles once it is over.
- **«Ивээн тэтгэгчид»** and **«Мэдэгдэл авах»**, as on a board's page; the
  switch says what it brings here («Матч дуусах бүрд мэдэгдэл очно»).
- **«Өмнөх тэмцээнүүд»**, under a cup: the cups that are over, the latest
  first — the name, with the year after one that does not say it, and the
  score, the side that took the cup the dark one. A row opens that cup's
  page. They are read from the list of every tournament, the whole of it
  with its pictures. So they are shown at once only where the app holds that
  list already — once the «Тэмцээн» list has been opened; a page opened
  another way, from a notice, has the heading as a row, and asks for the
  list when the row is pressed («Өмнөх тэмцээн алга» where there is none).
  The list is listened to only while the tab is looked at. Where it is held
  and no other cup is over, there is nothing to show, as on V1's page.

A tournament with no match drawn says «Матч үүсгээгүй байна.»

«Хуваарь»: «Оноо оруулах» again, then the draw (V1's tab): a block for each
session in the draw's order, the ones with every match decided moved to the
end — the session («1 дэх өдөр — FOUR-BALL»), «ДУУССАН» once it is, its day
and the time it starts («5-р сарын 15 · 13:00»), a playoff's holes after
them («1, 8, 9-р нүх»), and its matches by tee time. A row is the Match
Center's row, in the draw's own order, the member's own match marked where
it stands. A decided session stands behind its count and its score («6
матч», «ALTAI 3.5 – 2.5 WELLCOM») unless it is all the draw has; the playoff
stands open. The matches that name no session have a block of their own,
«Session-гүй», and a draw with no sessions at all is one block.

«Мэдээлэл» is a board's tab: the facts — a draw's rounds among them — the
description, the «Удирдамж», the format's rulebook («Форматын дүрэм»: a
cup's own document, a plain draw's primer of match play — «The format's
rulebook», below) and «Вебээр нээх», which leads to V1's page of the
tournament.

A match's page, from the top:

- **The header**, navy: «11-Р МАТЧ» — «PLAYOFF» for the playoff, «МАТЧ» for
  one a hand left with no number — and the way back.
- **The head**: the tournament's name; «ТАНЫХ» on the member's own match,
  and what the match is doing; then its session, the session's day, its tee
  time and a playoff's holes («1 дэх өдөр — FOUR-BALL · 5-р сарын 15 ·
  13:30»).
- **The two sides, and between them how the match stands.** In a cup each
  side is its team's short name over its players; in a draw of singles the
  player is the side. Each has its mark beside the team's name, or the
  player's: a square — the first side's dark, the second's pale — which its
  holes wear below. Between the sides: the team that is up, in a cup, or
  «TEE TIME» before the off; the standing («2 UP», «AS», «4 & 3», «ТЭНЦСЭН»;
  the tee time before the off); and under it «THRU 11», and «SUDDEN DEATH»
  in a playoff past its own holes. A draw of singles has the pointer the
  rows have. Once the match is decided the side that took it stands out and
  the other is quiet.
- **«Оноо оруулах»**, for whoever may enter this match's holes — a player in
  it, a scorer it was given to, an admin and a marshal — until it is
  decided. A player and a scorer wait for the tee time, told when it opens;
  an admin and a marshal never wait. It leads to the match's score entry
  (11).
- **«Нүхнүүд»**, once a hole is played: the holes in rows of nine, each with
  the number of the hole of the course it is played on — a playoff goes
  round its own few, and a hole past the match's own has «+» before its
  number — and the mark of the side that took it: the team's letter on the
  side's own tone («A», «W»), a dash for a halved hole, nothing for one not
  played or not counted. While the match is out, or stopped, the hole it is
  on is outlined. What the marks mean stands beside the heading («A = ALTAI
  · W = WELLCOM · – = ТЭНЦСЭН»). The letters are the two teams' own first
  letters, and «A» and «B» where those would be one letter, and in a draw of
  singles.

A match that is not there — the draw was made again, or the address is an
old one — reads «Матч олдсонгүй», and a tournament that is not there
«Тэмцээн олдсонгүй», each with «Буцах». The page is over the tournament's
page, and «back» leads there; opened by its address alone, it has the
«Тоглох» list under it.

How it is read. The tabs and a match's page listen to the tournament's one
record for as long as they are open, as a board's page does, and are drawn
again only while they are looked at; a tab is made when it is first opened
and kept from then on with what was unfolded on it — «Match Center», the
first, like the rest since step 18b («The tournament's page», above). Their
clock moves by the minute, and only while the page is looked at
(`src/ui/use-minute.ts`): that is what opens a waiting button at the tee
time.

**Nothing in a record is taken on trust**, as on a board's page. The match's
part of an address is only ever compared with the keys the tournament has,
and names none where none is equal; an address that cannot be a tournament's
asks the database nothing. Score entry is opened by the match's key in the
same way (11), so a match kept under any key has its «Оноо оруулах» —
while the button led to V1's scorer, one whose key an address of V1's
could not carry had none. A team's logo
is drawn only when it is an image written out in the record itself, and one
the phone cannot draw gives way to the square of the team's colour. A
session's format the app does not know stands as the record wrote it. A
playoff's holes are read only as numbers, eighteen at most. Names are plain
text.

And what the record itself holds is read through `@ubgolf/core/match-record`
before any rule sees it. A place that holds what it should not — a side that
is no list, a match that is no record, a tee time that is no word, a
session's key that is none — is read as though it were not there, and the
rest of the page reads as before. Nothing is read without an end either: a
match over thirty-six holes at most, a playoff's sudden death with them; a
side over four players; a match's own words — its tee time, its number, its
format — up to sixty-four letters. A key is never one of the names every
object answers to. A record that holds what it should comes back equal to
what went in, so a record V1's pages wrote reads as it did.

Where the page parts from V1's, on purpose — beside the five things above:

- **The scoreboard is in the head**, on every tab; V1 has it on its Match
  Center tab alone. A cup's head says where and when in one line: its format
  and its city are on «Мэдээлэл».
- **A match is a row**, where V1 draws a card; its page is a page, where V1
  opens a window over the list.
- **The member's own match leads its group**; V1 keeps the draw's order
  throughout.
- **The matches still to tee off are two to a session**, with the row to
  «Хуваарь»; V1 lists every one.
- **A session's line** ends the shelf's head where the shelf is one
  session's, with the time the session starts.
- **The way to enter holes stands once**, over the matches, for the member's
  own next match; V1 has one under every card the reader may score, and its
  home page has this one. An official and a match's scorer find theirs on
  the match's page.
- **A decided session is folded only while there is something else on the
  tab**; V1 folds it always.
- **A draw of singles has its standings under the matches**; V1 over them.
- **The cups that are over stand under a cup only**, and wait to be asked
  for where the app does not hold the list; V1 lists them under a draw of
  singles too.
- **The records' heads** are «ТОГЛОГЧ», «МАТЧ», «W-L-H», «ОНОО», and for the
  pairs «ХОС», «МАТЧ», «W-L-H»; V1 writes «P», «W-L-H», «Pts» in both
  languages.
- **A hole is marked with the two teams' own letters**; V1 writes «A» and
  «W» whatever the teams are called. Its cell wears the side's tone as
  screen 11 draws it, dark and pale, and so does the square beside the
  side's name — the pale one with a line round it, since 11; V1 fills it
  with the team's colour, which an organiser is free to choose and white
  letters may not be read on.
- **A match still to tee off shows its tee time and no holes**; V1's card
  draws the empty cells.
- **The playoff is headed «Playoff»**; V1's card says «Match №1».
- **Words**: «11-р матч», «1 дэх өдөр», «ШУУД», «ТЭНЦСЭН», the number first
  and the formats as the Rules of Golf name them («FOUR-BALL», «FOURSOMES»),
  as on the rest of the app.

Where it parts from the design (06b):

- **No share button** beside «Оноо оруулах». Sharing is the results page's
  (08): as a picture the app makes there, or in words.
- **«ШУУД»** on the first shelf, as in the head and on the rest of the app;
  the design writes «LIVE» there.
- **«Тоглогчийн статистик» unfolds where it stands**; the design draws a row
  that leads on, and no page behind it.
- **«Өмнөх тэмцээнүүд» waits to be asked for** where the app does not hold
  the list of every tournament; the design draws it always.
- **The partners** stand over «Мэдэгдэл авах», as on a board's page; the
  design draws none. The switch is the phone's own, in the brand's colours,
  and says «Матч дуусах бүрд мэдэгдэл очно» (the design: «Match дуусах
  бүрд…»).
- **A team's colour is the record's** — V1's blue and burnt orange where the
  organiser chose none; the design draws a green square and a red one.
- **The scoreboard's type comes down by steps** where a half has no room for
  the design's, and a team's whole name may take two lines.
- **A name may take three lines**, and the row grows; the design draws short
  ones.
- **Lines the design does not draw**: a decided match's row and a halved
  one's, the playoff and «SUDDEN DEATH», the strokes a side receives, the
  pointer in a draw of singles, «Session-гүй», the playoff's line in the
  session table, «Байрлал», the button that waits for the tee time, «Матч
  үүсгээгүй байна.», and all of «Хуваарь», «Мэдээлэл» and a match's own
  page, which is drawn after 11's two sides and hole strip.

On a narrow phone, and with long names, nothing is cut short for another
line's sake, and the breaks fall between whole parts:

- **«ТА»** shares the name's line where the two fit, and goes under the name
  where they do not — on a row, in the records and on a match's page.
- **A shelf's session line** stands at the head's end where it fits beside
  the count, and under the count, whole, where it does not.
- **A row's team and its standing** share a line where they fit; where they
  do not, the standing goes under the team, whole. A long team name is cut
  short there, the standing never.
- **A line of parts with dots between them** — a match's head, a session's
  day and time — breaks only between its parts, never inside «9-р нүх»
  (`DotLine` in `src/ui/kit.tsx`).
- **«Оноо оруулах»** goes under the member's record, at full width, on a
  phone too narrow for the two side by side and while it has the tee time to
  say.
- **On a match's page** the middle is kept narrow for the sides' sake: what
  stands under the standing is a line to each part, and a standing of more
  than six letters («ТЭНЦСЭН») is set smaller. On a phone narrower than 360
  points a singles player's mark stands over the name.

What is still cut or broken at 320 points wide: in the head, a team with no
short name, and short names of ten letters beside «12.5» and «11.5», are cut
at the smallest size; on a match's page a ten-letter short name goes on to a
second line; a name may break after its initial («Л.», «Оюунбилэг»); a part
of a dotted line longer than the line breaks as any text does; and
«FOUR-BALL» may break at its hyphen in a narrow cell.

Not in it: sharing a player's result as a picture, which V1 has beside a
player's line; registering. A match's holes are entered on their own
screen since 11 («A match's score entry» below), and each format's rules
are on «Мэдээлэл» since 2026-12-17 («The format's rulebook», below).

Checked in a browser only, with stand-in data: fifteen tournaments made for
this — the design's own cup, 24 matches over three sessions with five out,
one stopped, twelve to come and six decided; the same before anybody is out,
with one session only, and over; teams with no short name, and with short
names of ten letters; a cup level and waiting for its playoff, the playoff
to come, being played, and settled past its own holes; a cup and a draw of
singles with no match drawn; a draw of singles played off handicap; a cup
that holds a typed-in board as well; and a record mended by hand — long
names, a side with nobody, a match with no number and no players, one whose
session is gone, one that names none, a three-figure number, a format the
app does not know. At 390, 360 and 320 points wide, in both languages, as a
member who plays in it, a guest and an admin. With them: every tab; a
match's page in seventeen states — on the course and the member's own, still
to tee off, decided, halved, stopped, another's, the playoff in each of its
states, singles, a match and a tournament that are not there; the statistics
unfolded; a session opened and closed; the rows to «Хуваарь» and to a match,
and the way back; the ways to score entry — V1's scorer then, the app's own
screen since 11 — and to the results, and a button that waits; the cups that
are over, held and asked for. Still to be seen on a
phone: the rows that wrap — a name and its «ТА», a shelf's head, a dotted
line — which were measured in a browser's layout only; the scoreboard with
the phone's type set larger, and with a team's logo; the member's line
staying in place over the list; a row pushed to the match's page and the
phone's back gesture; the folds under a screen reader; the tee time read by
the phone's own clock («2026-05-15T08:30»).

## The format's rulebook (04, 06, 06b)

«Форматын дүрэм»: what the club's formats are played by, in the club's own
words. V1 shows it on a tournament's «Мэдээлэл», under a team tournament's
board and on the page of a game played two a side; the app has it in two
places since 2026-12-17, and until then sent the member to V1's page for
it.

- **On a tournament's «Мэдээлэл»** (06, and 06b: the Match Center has the
  board's tab), a tile between the «Удирдамж» and «Вебээр нээх»:
  - a cup — the M Cup's own document: its opening lines, then six parts,
    each behind its title — the three formats a session is played in
    (FOURBALL, FOURSOMES, SINGLES), the PLAYOFF, «Match play-ийн чухал
    ойлголтууд» and «Гол зарчим»;
  - a plain draw of singles — a primer of match play, with no parts;
  - a tournament played two a side on a board — a Scramble, a Four-Ball, a
    Foursome — that format's one part.

  A tournament of players each on their own ball has no rulebook, in V1
  either, and no tile.
- **On the page of a game played two a side** (04: a Scramble, a
  Four-Ball, a Foursome), one row between the notes and the invitations,
  «Форматын дүрэм»: it opens V1's line on how a group plays the format,
  and the format's part under its title. Any other game has no row.

**Whose words they are.** The rulebooks are V1's:
`packages/core/src/mcup-rules.js`, HTML in Mongolian, which V1's pages
show letter for letter. That file is not touched. A new shared module,
`packages/core/src/format-rules.js`, *reads* the HTML into what a phone
can draw — opening blocks, and parts with a title; a block is a paragraph,
a line of a list, a worked example or a key line, and its words are bold
or not — and says which rulebook a tournament has (`tournamentRules`: the
choice V1's `tnInfoHTML` makes) and which a game has (`gameRules`: V1's
game page). It reads a closed set of tags and attributes and throws on
anything else, so a later edit of the rulebook that the reading does not
know fails `scripts/test-format-rules.mjs` (20 tests, in `npm run
test:mp`) instead of being drawn wrong on a phone, or not at all. V1 is
not rewired to it: the test keeps V1's own three lines beside the file,
and fails when `src/app.js` no longer has them. A rulebook is read once
and is the same document every time it is asked for, which nobody can
change.

**In the app**: `src/play/format-rules-model.ts` (the shapes, and the two
questions asked of the shared module) and `src/play/format-rules.tsx`
(`RulesTile`, `RulesShelf`); `infoTab` in `tournament-model.ts` and
`gamePage` in `game-model.ts` carry the rulebook to the screens. Nothing
is read from the database for it and nothing is written: the words come
with the app. No word of the app's is new — the heading is the one the
row to V1's page was named with.

**How it is drawn.** A paragraph as the page's text; a line of a list
behind a small dot; a worked example in V1's box, on grey with the gold
line down its left; a key line bold, and in the middle where V1 sets it
there (one line, in the last part of a cup's document); bold words bold; a line
break where the rulebook has one. On «Мэдээлэл» a part is folded behind
its title, closed at first, as V1's are, and any number may be open; a
part's row is as tall as its title needs — two lines for the long ones on
a narrow phone — and never under 48 points. What was opened stays open
while the tournament's record changes under the page and while another
tab is looked at; another rulebook — the format changed — starts folded.
On a game's page the row is 52 points and opens everything at once; made
another two-a-side format while it is open, it shows that format's.

**The words are Mongolian in both languages**, as in V1: they are the
club's text, not the app's. The heading is the app's («Форматын дүрэм»,
"Format rules").

**Where it parts from V1, on purpose:**

- **A game's rulebook folds once.** V1 folds it behind «Форматын дүрэм»
  and the format's part behind its own title inside that; a game has one
  part, and a second fold would only hide it again.
- **One copy on a tournament.** V1 repeats a team format's part under the
  board; the app has it on «Мэдээлэл» alone.
- **No «Форматын дүрэм» button under a cup's Match Center.** V1's leads to
  «Мэдээлэл»; the tab is one press away as it is.
- **«Вебээр нээх» names nothing.** It named the rules under its words; it
  still leads to V1's page of the tournament.
- **No book sign before the heading.** V1 writes «📖 Форматын дүрэм»; the
  app's headings carry no such sign.

**How it was checked.** The shared reading by its tests (20, above):
each rulebook read into the blocks and the words V1's page shows, the
choice of a rulebook the same as V1's for every kind of tournament and of
game, and a stop at markup the reading does not know. That those tests
can fail was tried with 124 faults planted in the reading one at a time:
they catch 123, and the one left makes no difference (a title gathered
piece by piece or taken at once — the reading lets nothing stand inside
a title, so a title is one piece). And with 22 edits of the rulebook
itself, made in a copy: the 17 the reading could not draw rightly — a
tag, an attribute or a sign it does not know, a tag never closed, a
paragraph whose place would be lost, the key line or the example's box
set another way, a part or a line more than the test holds, a game's
line gone — each stop the tests, and the five that read rightly — other
words, another title, a sign the reading knows, other looks — pass. The
app's two models have their cases among its 1,174 tests.

In a browser, over stand-in tournaments and games and never the club's
own, in Mongolian and in English: 13,979 checks in each language, all
met. The tile on thirteen tournaments — every kind that has a rulebook,
and four that have none — and the row on twelve games, seven of them
played two a side: what is drawn held to the shared reading, asked apart
from the app — the words, their kinds and what is bold; where the tile
and the row stand among what the page has, and what stands before and
after them; the parts opened and folded, one, two and all of them; a
row's height by its title's lines, its arrow, and that nothing of a
folded part is on the page; the page moved to its end, the last row
clear of the bar of tabs. While the page is open: a tournament's record
changed under it — its name, its course, an «Удирдамж» written, its
format made another and made stroke play — and a game's notes written
and its format changed; what was opened stays open through a change that
is not the format's, a minute on and across another tab, and another
rulebook — the format changed — starts folded. And the layout at 320,
360, 390 and 430 points and on a tablet (768 and 1,024), every part
open: every block with its lines, and nothing wider than the place the
page gives it.

That the run can fail was tried with 77 faults planted in the app's code
one at a time — in the tile, the row, a block, how each is set, where
each stands on its page, the two models and the shared reading as the
app takes it: the run catches all 77, and with nothing planted it is
met. The screens that were there before the step were set beside
themselves as the commit before draws them: 197 screens in each language
— every word, every element with its attributes where it stands, and
the picture — the same, but for the rulebook's own place on the 24 that
have one and the words that stood under «Вебээр нээх». That comparison
was put to the test too: each build beside itself is the same (54
screens, 636 checks in each language); with the step's own place left
in, all 24 of those screens fail and the 13 others set beside them do
not; and one dot of a picture changed fails every screen it was tried
on.

Still to be seen on a phone, first: a part opened and folded under a
finger, and the page keeping its place while it grows; a cup's document
with all six parts open, moved to its end over the bar of tabs; the
worked examples' line breaks and the bold words on a phone's own drawing
of the letters; the long titles on the smallest phone; the letters made
larger in the phone's settings; and what VoiceOver and TalkBack say of a
row — its title, that it is a button, and whether it is open, which a
browser does not say.

## The player's card (07)

A card in a stroke-play tournament: `/play/card/[id]`, with whose card
after the tournament (`/play/card/<tournament>?pid=<player>`), and with them
the round it opens on and the reading of the board it was opened from
(`&round=1`, `&net=1`). A line of the board opens it, and a line of the
totals on a flight's page. `src/play/player-card-screen.tsx` draws it and
`src/play/player-card-model.ts` works out everything on it (with tests).
**Nothing on it writes.** It reads the tournament's one record, as the
tournament's page does (`src/play/use-tournament.ts`), and nothing else. It
was tried with the data layer replaced, never against the club's real
tournaments.

Whose card a key of the roster opens, the round it opens on, the line the
board gives it, the round hole by hole, the flight it stands in, who may go
on to enter its strokes and what its «Статистик» tab counts are V1's rules
(`src/strokeplay-card.js`), written out in
`packages/core/src/tournament-card.js`; `scripts/test-tournament-card.mjs`
holds that file to V1's own lines as they stood on 2026-12-08, but for the
partings the file names. What a card holds hole by hole and what its numbers
come to is `packages/core/src/strokeplay.js`'s (`spPlayerCard`,
`spPlayerStats`, `fourballRound`), which V1's card reads too; the place and
the total are the board's own line (`tournament-page.js`, `pageBoards`).
V1's page still runs on its own lines.

**Three kinds of card**, drawn the same way:

- **A player's** — the design's card: the strokes of their own ball.
- **A team's that plays one ball** (a Scramble, a Foursome): the strokes are
  kept under the team, the team's members are named under the holes, and a
  member has no card of their own.
- **A Four-Ball pair's**: its better ball hole by hole, as a flight's page
  draws that row, with the two members under it — each with their own round
  and the way to their own card, where the strokes are. V1 has no card for a
  pair: there the pair's key opens an empty one under the pair's place.

The page, from the top:

- **The header**, navy: the way back and «ТОГЛОГЧИЙН КАРТ · ХАВРЫН ЦОМ
  2027» («БАГИЙН КАРТ» for a team's and a pair's); the name with its
  initials in a square; «HCP 14 · Эрэгтэй · 4-р флайт» — the handicap, the
  division where the tournament is run in them, the flight the card stands
  in that round — and «Эхлэх цаг 08:40 · 1-р нүхнээс».
- **The strip**: «БАЙР T5», «НИЙТ −1», «R2 −2», «НҮХ 12». The place and
  the total are the board's line of the card, in the reading it was opened
  from: read net the total says «NET», in a Stableford tournament «ОНОО».
  The round is the round shown, against par — its strokes on a course the
  app holds no par for each hole of. The holes are that round's («F» once
  it is in). Under par is red. A line that is out has its status where the
  place would be («WD», «CUT», «DQ»), drawn quiet, and one with nothing in
  a dash.
- **The tabs** «SCORECARD» and «СТАТИСТИК». A pair's card has no
  statistics, and no tabs: its members' cards have them.
- **The rounds**, where the tournament has more than one («R1», «R2»; on
  «Статистик» also «НИЙТ», every round together), and **the button that
  shares the card**: «Миний үр дүн» on the member's own card and their
  team's, «Хуваалцах» on anybody else's. A card opens on the latest round
  it has a stroke in — else the round the field is in — unless its address
  names one. Nine rounds do not fit beside the button on a phone: the row
  slides sideways, and brings the chosen round into sight.

«Scorecard»:

- **The two nines**, holes 1–9 and 10–18, each a table: the holes, their
  pars, their stroke indexes, the strokes — every hole marked against its
  par, as the Scorecard (12) marks one — and under them «±», how the round
  stood against par after each hole played, running on from the first nine
  into the second. The last column is the nine's: «OUT» or «IN», its par,
  its strokes, and how the round stood at its end. A Stableford
  tournament has the points hole by hole in a row of their own («STB»). On
  a course with no par for each hole the card is its holes and its strokes
  alone.
- **The sums**: «OUT 35 −1», «IN 12 −1», «НИЙТ 47 −2» — the strokes
  entered, and how they stand against par once the nine has a hole.
- **What the marks mean**, once a hole is in on a course with pars.
- **«Оноо оруулах»**, for whoever may enter the card's strokes: the player,
  whoever stands in the same flight that round, an admin and a marshal.
  Never on a pair's card: there are none to enter. It opens score entry
  for the round the card shows (10, «A tournament's score entry» below):
  the flight the card stands in, or the card on its own in a round that is
  not drawn for it.
- **«Тоглогчид»** under a team's card and a pair's: each member with their
  handicap, the member reading on yellow with «ТА». A pair's members have
  their own round's score and how far it has got, and lead to their cards.
- **The rows that lead on**: a Four-Ball player's pair («Багийн карт ·
  Байр T3 · Нийт −5»), to the pair's card; the flight («4-р флайт», «R2 ·
  08:40 · 1-р нүхнээс»), to the flight's page; and «Хэвлэх / PDF», the
  flight's card as a sheet to print, as the flight's page prints it.
- **A Stableford tournament on a course with no pars** says over the card
  that no points can be counted, and a pair's card what a better ball is.

«Статистик», over the round shown or over every round together:

- **«Тоглосон раунд»**: a row for each round — its strokes, how it stands
  against par, how far it has got. A row opens that round's card.
- **«Онооны тархалт»**: how many holes were an eagle or better, a birdie,
  a par, a bogey, a double bogey or worse, each with a bar.
- **«Пар төрлөөр»**: the par threes, fours and fives apart — the average
  strokes, the average against par, how many holes.
- **The two nines**: the strokes of each and how they stand against par.
- **«Шилдэг нүх»** and **«Хамгийн муу нүх»**: «12-р нүх · пар 4», the
  strokes and what they were («Birdie»); the round too where every round
  is counted together.
- **The averages**: «Дундаж оноо» over the finished rounds with the
  field's beside it («Талбайн дундаж»: the player's own division's, where
  the tournament is run in them), «Нүх тутам», «Gross», and «Net» with the
  handicap it was worked out with.
- Nothing played yet: «Оноо ороогүй байна.» On a course with no par for
  each hole the tab says why so little is counted.

**Sharing**, on a phone, opens the panel with the card **as a picture**
(«A card of a tournament as a picture (07)» below); where there is no
picture to make, and in a browser, it hands the phone's own share sheet a
few lines at once: whose card it is
and in which tournament; the place on the board and the total, with the
strokes of the finished rounds; the tournament's hashtags; and the link that
opens the card for anyone, on V1's site (`#/spcard/{id}/{player}`). The
hashtags are V1's rule, written out in `tournament-page.js` (`tnHashtags`)
and held to V1's line by `scripts/test-tournament-page.mjs`.

A card that is not there — nobody the roster holds, a member of a team that
plays one ball, an address with nobody named, a tournament that is not
stroke play — reads «Карт олдсонгүй», and a tournament that is not there
«Тэмцээн олдсонгүй», each with «Буцах». An address that cannot be a card's
asks the database nothing. The page is over the page it was opened from, and
«back» leads there; opened by its address alone, it has the «Тоглох» list
under it, as a game's page has. A key goes into the address as it is,
whatever a hand wrote into the roster — a space, «&», «%», «+» — and is only
ever compared with the keys the roster holds.

Where it parts from V1's card, on purpose:

- **The strip** is the design's: the place, the total, the round and the
  holes played each in a cell of its own. A total read net says so («NET»);
  V1's caption stays «Нийт». Where the tournament is one round read gross
  against par, the round has no cell: it would say the total again.
- **The initials** are two letters, the first letter or figure of a word
  each, as the design draws them («БТ»); V1 has the name's first character.
- **On a course with no par for each hole** the round's cell is its
  strokes; V1 writes a dash.
- **The stroke indexes** stand under the pars, as the design draws them.
  V1's card has no such row.
- **A nine's sums** say how it stands against par only once it has a hole,
  and a nine with no hole has no points to sum; V1 writes a dash and «0».
- **«Оноо оруулах» stands under the card**, which is what the page is
  opened for and what the design draws first; V1 has it over the holes.
- **The share button says «Миний үр дүн» on the member's own card and
  their team's**, and «Хуваалцах» on anybody else's; V1 says «Миний үр
  дүн» on every card.
- **The flight is a row** that leads to the flight's own page, where its
  strokes are entered together. V1 leads on by the pointer on the player
  alone, the flight there or not; here the flight is one the round's draw
  has.
- **A pair has a card**, and a pair's player a row that leads to it; a
  member of a team that plays one ball has none. V1 opens an empty card for
  each.
- **A card is somebody's the roster itself holds.** V1 looks the key up as
  it comes, so a name every object answers to opens a card there that is
  nobody's. A tournament that is not stroke play has no cards, whatever was
  left on its record.
- **A round asked for that the tournament does not have** is not asked for:
  the card opens on its own round.
- **Sharing has words and a link beside the picture.** V1 draws a picture
  of the result and shares that, and tells of a failure where the card has
  no line on the board; here such a card shares its name, the hashtags and
  the link.
  The line shared is the board as it is read by itself — gross, or in
  points, said as points — whatever reading the card was opened in, and one
  who is out shares their status with no place. A Four-Ball player shares
  their pair's line; a pair's card, which V1's site does not have, links to
  the tournament's page there.
- **The statistics' net** is said only where every round counted is
  finished. V1 takes a handicap off for each finished round and counts the
  strokes of an unfinished one with them (asked in `TASKS.md`).
- **The statistics tab is V1's, block for block**, drawn with this app's
  rows: the design draws the card's first tab only.
- **The legend** is the Scorecard's, with its five marks; the design lists
  three, and V1's card has none.
- **Words**: «4-р флайт», «1-р нүхнээс», «12-р нүх · пар 4», as on the rest
  of the app; the design says «4-р групп», and V1 «Групп 4», «Эхлэх нүх
  1», «НҮХ 12 · Пар 4».

Kept from V1 as it is: a line that is out has its status where the place
would be. The board of this app, after its design, has a dash there and the
status where the holes would be; on a card the holes are the shown round's
own. Who may go on to enter a card's strokes, the round a card opens on,
and the net while a round is being played — the board's own — are V1's too.

Not in it: the hole's map. (The sheet to print is the app's own since
2026-12-14, and the picture since 2026-12-18.)

Score entry (10) opens the same page over the tabs
(`/tournament-card/[id]`) — as the «SCORECARD» of a card entered on its
own, and behind a line of a flight's totals there. That one has no «Оноо
оруулах» — «back» leads to the hole being entered — and what its rows lead
to opens over the tabs as well.

Checked in a browser only, with stand-in data: three tournaments made for
this — the design's own card, twelve holes into its second round, in a
tournament run in divisions; one of nine rounds; one whose keys a hand wrote
(a space, «&=?», «%», Cyrillic letters, quotes) — and ten of the earlier
ones: Stableford, Scramble teams, Four-Ball pairs, a course with no pars,
players withdrawn, disqualified and cut, long names, a flight with no number
and no time, three rounds, a round not drawn, nothing played. At 390, 360
and 320 points wide in Mongolian and at 390 and 320 in English, as the
member whose card it is, a member who is not in the field and an admin. With
them: a card opened from the board, read gross and net, and from a flight's
page, and the way back; a round chosen, and one chosen from «Тоглосон
раунд»; every round counted together; a pair's card opened from its
player's and from the board, and a member's from the pair's; a card opened
by each hand-written key, pressed and by its address; a stroke coming in on
the card and on its statistics, with the round the member chose kept; what
the share button hands over; a card, a player and a tournament that are not
there, and a slow answer; the ways to V1's pages; and what a screen reader
is given. Still to be seen on a phone: the card pushed over the board and
the phone's back gesture; the share sheet itself; the row of nine rounds
under a finger; the tables with the phone's type set larger.

## The results (08)

A tournament's results: `/play/results/[id]`. «Үр дүн» under a board and
under a match-play tournament's matches opens it. `src/play/results-screen.tsx`
draws it and `src/play/results-model.ts` works out everything on it (with
tests). **Nothing on it writes.** It reads the tournament's one record, as
the tournament's page does (`src/play/use-tournament.ts`), and nothing else.
It was tried with the data layer replaced, never against the club's real
tournaments.

What kind of results a tournament has, who leads a board or won it, the
order a table of results stands in, the field's numbers, when a cup is over
and who took it, each session with its matches and a draw's standings with
their places are V1's rules (`src/tournament-results.js`), written out in
`packages/core/src/tournament-results.js`;
`scripts/test-tournament-results.mjs` runs V1's own model beside that file
as it stood on 2026-12-08, but for the partings the file names. The ranking
is the tournaments list's own (`tournament-list.js`, `tnBoards`), a match is
the Match Center's row (`tournament-match.js`, `mcCards`), and the points
are `matchplay.js`'s, which V1 reads too. V1's page still runs on its own
lines.

**Three kinds of results**, by what the tournament's row on the list reads:

- **A board's** — the design's page: stroke play, Stableford, the team
  formats, a board typed in before scores were kept in the app, and match
  play with nothing drawn, which has only whatever board its record holds.
- **A cup's**: the two teams and their points, and every session with its
  matches.
- **A draw of singles'**: who heads it, and the standings.

The page, from the top:

- **The header**, navy, which stays in place: the way back and «ҮР ДҮН ·
  АЛБАН ЁСНЫ ДҮН». While the tournament is played it says how far it has
  got — «ҮР ДҮН · 2-Р ТОЙРГИЙН БАЙДЛААР» on a board of more rounds than
  one, «ҮР ДҮН · ЯВАГДАЖ БАЙНА» for one round and for matches — and «ҮР
  ДҮН · УДАХГҮЙ» before it. Under it the tournament's name, «8-р сарын
  21–23 · Sky Resort Golf Club», and «Stroke play · 54 нүх · PAR 72»; a
  cup's line is its format alone. The tournament's mark stands beside them
  where the record holds one a phone can draw.
- **Who won**, or who leads — below.
- **«Хуваалцах»**: on a phone, a panel with the results as a picture and
  the two ways to share them — the picture, or a few lines and a link —
  and in a browser the lines and the link at once. «Sharing» below, and
  «The results as a picture» after this section.
- **The tables**, **the statistics**, a cup's **sessions** or a draw's
  **standings** — below.
- **«Ивээн тэтгэгчид»**, as on the tournament's page.
- **«Хэвлэх / PDF»**: the results laid out for an A4 page by the app
  (`src/play/card-print.ts`, `resultsSheet`) — the tournament and how far
  its results have got, the QR code of V1's page of them, who won or leads,
  a cup's two teams, every line of each table with a column for every round,
  the field's numbers, a cup's sessions with their matches, a draw's
  standings, the sponsors by name — printed, or saved as a PDF and handed to
  the phone's share sheet (`src/play/use-paper.tsx`). The member's own line
  is not marked on paper. In a browser it opens V1's page.
- **«Вебээр нээх»** («Story, carousel зураг»): V1's page of the same
  results, which has what this one does not — the pictures the app does
  not draw: the story and the carousel, over the tournament's cover photo.

A board's results:

- **«Аварга · эрэгтэй»**, one for each board — a tournament run in
  divisions has two — with the cup's mark, the name, the rounds («R1 −2 ·
  R2 −4 · R3 −1»), the total and under it the strokes («209 цохилт»).
  While the tournament is played the caption is «Тэргүүлж байна». Two
  level in first place are both named, with the strokes only where both
  stand on the same; more than two are counted («3 тоглогч тэнцсэн»). A
  team's members stand under its name. A total in points says «оноо»
  under it. The member's own name carries «ТА».
- **A table for each board**: its division («Эрэгтэй», «Эмэгтэй», or
  «Байрлал» where there are none) and how many stand on it («9 тоглогч»,
  «4 баг»); then «Б», «ТОГЛОГЧ», a column for each round the field has got
  to, «НИЙТ» and «ЦОХИЛТ». The lines stand in four parts, in this order:
  those with a place; those who missed the cut, under a line that says so
  («CUT-ЭЭС ХАСАГДСАН · ЭХНИЙ 8»), with the total they were cut on and no
  place; those who are out, who say so where the total would be («WD»,
  «DQ»); and those with nothing in. Under par is red; the member's own
  line is on yellow with «ТА». Twenty lines are shown, and «Цааш үзэх (n)»
  brings twenty more. A line opens that card (07), where the tournament
  has cards.
- **On a phone with no room for them**, the rounds stand under the name
  («R1 −2 · R2 −4 · R3 −1») and have no columns: a name is left a hundred
  points before they do. A tournament still in its first round has no
  round columns: they would say the total again.
- **While a round is played**, a line that is part of the way round says
  how far under its name («12 нүх»), and the strokes beside it are those
  of the rounds finished.
- **A Stableford board**: the head says «Stableford», the total's column
  «ОНОО», and under each name stands the handicap the points were worked
  out with («HCP 14»).
- **«Статистик»**: «ТОГЛОГЧ 13», «ДУУССАН 12», «EAGLE 3», «BIRDIE 58», and
  a line for each round somebody has finished — «R1», its lowest score
  with how it stands against par and who shot it («67 (−5) · Д. Энхжин»;
  two level on it are both named, more are counted) and the field's
  average («71.7»). Only finished rounds are counted. Where the app holds
  no par for each hole of the course there are no eagles and birdies to
  count, and a line says why. A Four-Ball has no statistics — its pairs
  have no card of their own — and nor has a board typed in before scores
  were kept in the app.

A cup's results:

- **The two teams** where a board's champions stand: each its colour or
  its mark, the name a scoreboard has room for, the whole name under it
  where that says more, and its points. While the cup is played the side
  with more points has «Тэргүүлж байна» over it and the other is drawn
  quieter. Once it is over, the side that took it has «Ялагч» and the
  cup's mark.
- **When a cup is over**: when the tournament is closed, or when every
  point is in — every match decided on the cup's last day with no session
  still waiting for its draw, or a playoff drawn. Every point in and the
  two level, a line under the teams says «Оноо тэнцлээ — playoff шийднэ»;
  settled by the playoff, «WELLCOM playoff-оор ялав», the points staying
  level; closed level with no playoff, «Оноо тэнцсэн». With every point in
  and nothing left to settle, the header reads «ҮР ДҮН · ДУУССАН» though
  nobody has closed the tournament yet.
- **Every session** in the draw's order: «1 дэх өдөр — FOURSOMES», the
  two teams' points in it («ALTAI 3.5 – 2.5 WELLCOM»; the playoff pays no
  point and has none), and its matches by their number — the Match
  Center's own rows, each opening the match's page. Matches that name no
  session stand last under «Session-гүй»; a cup with no sessions at all
  has «Матчууд».

A draw of singles' results:

- **Who heads it**: everybody level on the most points, named as a board's
  leaders are — «Тэргүүлж байна» while it is played, «Аварга» once the
  tournament is over.
- **«Байрлал»**: everybody with a decided match — the place («T1»), the
  name, the matches played, won-lost-halved and the points; the most
  points first, then the most wins, then by name.

**Nothing to show yet** says which: «Тэмцээн эхлээгүй байна» for a
tournament still to come, whatever was left on its record; «Оноо оруулаагүй
байна» for a board being played that nobody has a place on; that no points
can be counted, for Stableford on a course with no par for each hole; «Үр
дүн гараагүй байна» for anything else — a tournament that is over with
nothing on it, match play with nothing drawn, a draw of singles with no
match decided. A cup that is drawn has its two teams and its sessions from
the first day on, before any point. The partners still stand on a page with
nothing to show; there is nothing to share, and no row to V1's page. A
tournament that is not there reads «Тэмцээн олдсонгүй», with «Буцах»; an
address that cannot be a tournament's asks the database nothing. The page
is over the page it was opened from, and «back» leads there; opened by its
address alone, it has the «Тоглох» list under it, as a game's page has.

**Sharing.** On a phone «Хуваалцах» opens a panel: the results as a
picture, «Зураг хуваалцах» and «Холбоос хуваалцах» («The results as a
picture», after this section). In a browser there is no picture, and the
button shares the words at once. The words — «Холбоос хуваалцах» on a
phone — are what the share sheet is handed: the tournament and that these
are its results; who won or who leads — a board's first place with its total,
each division's in turn («Аварга: Эрэгтэй: Ганболд Бат −7 · Эмэгтэй: Энхжин
Сараа −4»); a cup's score and under it who took it, who is ahead or what
is still to settle it; who heads a draw of singles and on how many points;
the tournament's hashtags; and the link that opens the results for anyone,
on V1's site (`#/tnresult/{id}`).

Where it parts from V1's sheet (`src/tournament-results-page.js`), on
purpose — the first four the design's doing (08), the rest this screen's:

- **The head** says the days and the course, without the city.
- **A table's columns** are the place, the name, the rounds, the total and
  the strokes. V1's sheet has the handicap beside every name, a net column
  and, while a round is played, the holes played; here the handicap stands
  under a name only where the total was worked out with it, and how far
  round a line is stands under its name.
- **A line with no place** shows a dash where the place would be, and one
  who withdrew or was disqualified says so where the total would be; V1
  writes the status in the place.
- **The statistics** are four figures and a line for each round finished.
  V1's sheet sets the same numbers out as tiles — the players with those
  finished under them, each round's lowest score, each round's average with
  the rounds it counts, and eagles and birdies in one; the count of rounds
  behind an average is left out here. A team tournament's figures say «Баг»
  and «3 баг тэнцсэн», where V1's tiles say «тоглогч» of teams too.
- **The rounds shown** are those the field has got to, not every round the
  tournament is to have.
- **The strokes have no column** where no line holds them.
- **Two level in first place** are each named with their own members, and
  the rounds of one are not printed for both; V1 prints the first one's.
- **A board in points is headed «Stableford»**, where V1 and the
  tournament's own page name the format the record holds.
- **The strokes under a leader's total** are left out while that leader is
  part of the way round: they are the strokes of the rounds finished, not
  what the total beside them stands on.
- **A cup has a winner once it is over.** V1's sheet prints «Ялагч» over
  the side ahead from its first point, and reads a cup as finished whenever
  every match drawn so far is decided.
- **A cup's matches** are the Match Center's rows, and open a match's page.
- **Nothing is shown of a tournament still to come**; V1's sheet ranks
  whatever cards it finds on the record and names who leads.
- **Match play with nothing drawn** has the board its record holds; V1 sets
  two teams out with no point and no match.
- **The words shared are not V1's caption.** V1 shares its picture of the
  results with a caption, which names every one of those level in first
  place, where more than two are counted here; puts «Аварга» — «Тэргүүлж
  байна» while the cup is played — before a cup's score and names neither
  side; and says nothing of a draw of singles. Here the words go by
  themselves, behind «Холбоос хуваалцах», and the picture by itself. Where
  the app's picture parts from V1's is said under «The results as a
  picture».
- **A table is shown twenty lines at a time**; V1's sheet prints them all.
- **In English** a column is as wide as its heading where that is longer
  than the design's («STROKES»).

What the design does not draw, laid out here the same way: a tournament
still being played, and one still to come; two and more level in first
place; teams and their members; the line over those who missed the cut;
a board in points; an old board with no strokes; a course with no pars; all
of a cup's and a draw of singles' results; «Цааш үзэх»; under the
statistics, the partners and the row to V1's page; and the panel
«Хуваалцах» opens, with the picture in it.

Kept from V1 as it is: only a finished round is counted in the statistics,
so an eagle in a round still being played is not; the strokes are those of
the rounds finished; a draw of singles names its champion once the
tournament is over, not when its last match is decided; and a cup closed
with a match unfinished names the side with more points its winner.

Not in it: V1's other pictures of the results — the story and the
carousel, and the tournament's cover photo behind them — which are V1's
page behind «Вебээр нээх»; a net reading of the board; the tournament's
special prizes, which no record holds. (The sheet to print is the app's
own since 2026-12-14, and the results as a picture since 2026-12-16.)

Checked in a browser only, with stand-in data: forty-seven tournaments.
Twenty-nine ranked on a board — the design's own, over in two divisions, and
the same field on its last afternoon; tournaments of one round, two, three
and nine, over, being played and still to come; two, three and four level in
first place; a cut made, and one waited for; players withdrawn and
disqualified; Stableford; Scramble teams, three of them level; Four-Ball
pairs; a course with no pars; boards typed in before scores were kept; long
names, and keys a hand wrote; a tournament over with nothing on it, and a
record that says next to nothing. Fourteen cups — every match still to tee
off, one session decided, being played, over; every point in and nobody
having closed it; level and waiting for a playoff, a playoff drawn and one
being played, and one that settled it; closed by hand with matches still
out; nothing drawn; teams with no short name, and with long ones; a record a
hand has been at; a record that holds a board as well. Four draws of
singles — nothing drawn, nothing decided, being played, over. At 390, 360
and 320 points wide in Mongolian and at 390 and 320 in English, as a member
in the field, members who are not and an admin. With them: «Үр дүн» pressed
under a board, under a cup's matches and under a draw's, and the way back; a
line opening a player's card, the member's own, a team's and a pair's, and
the way back; a line of a board that has no cards; «Цааш үзэх» to the end of
a field of forty-two; what «Хуваалцах» hands over for a board, a board in
divisions, a cup and a draw, in both languages; «Вебээр нээх», and a
partner's plaque; a match opened from its session, and the way back; a
stroke coming in, the tournament closed and the tournament taken away while
the page is open; a tournament that is not there, an address that cannot be
one's, the way back of a page opened by its address alone, and a slow
answer; and what a screen reader is given. (Since 2026-12-16 the words
«Хуваалцах» handed over are behind «Холбоос хуваалцах» in its panel on a
phone; they were held to what they were.) Still to be seen on a phone: the
page pushed over the tournament's and the phone's back gesture; the share
sheet itself; the header staying in place over the tables; the tables with
the phone's type set larger.

## The results as a picture (08)

«Хуваалцах» on a tournament's results opens a panel since 2026-12-16: the
results **as a picture**, as it will be shared, over two buttons — «Зураг
хуваалцах» and «Холбоос хуваалцах». The picture goes to the phone's share
sheet as an image, 1080 pixels by 1350 — four to five, the tallest shape a
feed shows whole — for Facebook, Instagram, Messenger, Viber or the photo
library. The link is the few lines and the link the button shared before.
Until now a picture of the results was V1's alone, on its page behind
«Вебээр нээх».

| | |
|---|---|
| `src/play/results-picture-model.ts` | What stands on the picture and how much of it there is room for, worked out from the results' own model (`results-model.ts`), with tests (`test/results-picture-model.test.ts`). |
| `src/play/results-picture.tsx` | The picture, drawn with the app's own views by the same measures. |
| `src/play/results-picture-run.ts` | On a phone: an image of that view (`react-native-view-shot`), handed to the share sheet (`expo-sharing`). |
| `src/play/results-picture-run.web.ts` | In a browser: no picture is made. |
| `src/play/use-picture.tsx` | The panel, which the results' screen holds in its one overlay. |

The panel:

- **The picture**, whole, as large as the panel has room for (never wider
  than 420 points). What is shared is the picture at its full size, not
  what the panel shows of it.
- **«Зураг хуваалцах»** has the phone make the image and opens the share
  sheet with it. While that goes on the button turns, neither button
  answers and the panel cannot be closed. Once the share sheet is closed —
  shared, or given up — the panel closes too.
- **A picture that could not be made**, or a phone with nothing to share
  with, says so over the buttons («Зураг гаргаж чадсангүй. Дахин оролдоно
  уу.»), and the panel stays: the same button tries again, and the link
  can still be shared.
- **«Холбоос хуваалцах»** hands the share sheet the words and the link
  («Sharing», under «The results»), and closes the panel after it.
- **The picture and the words are those of the moment the panel was
  opened**: a stroke that comes in while it is up changes neither under the
  member's finger. A tournament that is taken away while the panel is up
  takes the page with it, and the panel.
- **A screen reader is given one picture**, said in words — the
  tournament, how far its results have got, who won or leads — and not
  what is drawn in it piece by piece.
- **In a browser there is no panel**: «Хуваалцах» shares the words and the
  link at once, as before. The package that makes an image of a view on a
  phone needs another one to do it in a browser, which the app does not
  carry.

The picture, from the top:

- **The head**: a strip in the accent; the app's name and how far the
  results have got («ҮР ДҮН · АЛБАН ЁСНЫ ДҮН»); the tournament's mark on a
  white tile, where its record holds one a phone can draw; its name, on two
  lines at the most and in smaller letters where it is long; the days and
  the course; what is played.
- **A board**: the panel of who won it («Аварга · эрэгтэй») or leads it —
  the name, a team's members, the rounds, and the total with the strokes
  under it; two who are level are both named, more than two are counted —
  framed in the accent once the tournament is over. Under it the lines
  that come after those the panel names: the place, the name, the total
  and the strokes. Nine lines fit, or eight and a line that counts the
  rest («+12 тоглогч», «+3 баг»); two fewer where the sponsors have their
  strip.
- **Two boards** — a tournament run in divisions — stand side by side,
  drawn smaller and without the strokes: a name needs the room.
- **A cup**: the two teams' panels — what each is («Ялагч», «Тэргүүлж
  байна»), its mark or its colour, the name a scoreboard has room for, its
  whole name where that says more, its points; the side that took the cup
  framed in the accent, the side behind drawn quieter. Under them what
  settled it or is still to («WELLCOM playoff-оор ялав», «Оноо тэнцлээ —
  playoff шийднэ»), and a row for each session with the two teams' points
  in it («1 дэх өдөр — FOURSOMES», «3.5 – 2.5»). The rows stand closer
  together where they would not all fit, and past that the first of them
  are shown and the rest counted («+2 session»). The playoff pays no point
  and has no row.
- **A draw of singles**: who heads it, and the standings after them — the
  place, the name, won-lost-halved and the points.
- **The sponsors**, where the tournament has any: «ИВЭЭН ТЭТГЭГЧИД» and
  the first four, each on a white tile — its mark, or its name where it has
  no mark a phone can draw.
- **The foot**: the QR code of the results' page on the web
  (`#/tnresult/{id}` on V1's site, which anyone can open), the site's name,
  «QR кодыг уншуулж бүтэн дүнг үзнэ», and the tournament's hashtags.

What keeps it the same picture on every phone:

- **It is laid out at its full size**, on a grid of 360 units by 450, a
  unit three pixels — `3 / PixelRatio.get()` points — so the image is 1080
  pixels by 1350 whatever the phone's screen. The panel shows it scaled by
  a transform; the image is of the picture's own view, which no frame and
  no scale around it changes. No size is asked of the package: a size
  means points on an iPhone and pixels on Android.
- **Nothing on it can grow.** Every block has its height, every word its
  one line — two for the tournament's name, a team's long name and what
  stands on the sponsors' strip — and what does not fit is cut short;
  lines that do not fit are counted, not squeezed in. The letters keep
  their size whatever size of letters the phone is set to: it is a
  picture, not a page to read.
- **Nothing is fetched to draw it.** The marks are held in the
  tournament's record; one the phone cannot draw is left out.
- **Nobody's line is marked as the member's own**: the picture is the same
  whoever shares it.
- The image is a file in the app's own temporary place, which the phone
  clears. Nothing is sent anywhere but where the member chooses in the
  share sheet, and nothing of the database is read again or written.

`react-native-view-shot` (6.1.1, the version Expo SDK 58 names) came with
this step; it is in Expo Go. `npm install` in `apps/mobile` again after
pulling.

Where it parts from V1's picture (`src/results-image.js`, the feed card),
on purpose:

- **One picture, in two shapes** (since 2026-12-18: «A picture as a story
  (08, 12, 07)» below). V1 draws its story anew and a carousel as well,
  and sets them over the tournament's cover photo; the carousel is on V1's
  page behind «Вебээр нээх» («Story, carousel зураг»). A player's own card
  is drawn since 2026-12-18 («A card of a tournament as a picture (07)»).
- **This app's colours and letters**; V1's picture has its own.
- **The picture goes by itself**, with no caption: the QR code on it leads
  to the results. V1 hands its picture over with a caption.
- **The lines go on after those the panel names** — the one who leads
  alone, or the two who are level. V1's lines always start from the top,
  and say the first again.
- **A line counts those the picture has no room for**; V1 stops without a
  word.
- **Two boards side by side leave the strokes out.**
- **A cup's sessions stand closer together** where they would not all
  fit, and the playoff has no row: what it settled is said under the teams.
- **Four sponsors at the most**, one with no mark by its name.

Checked in a browser only, with stand-in data — the picture drawn at its
full size by the app's own views, and the panel driven with the two packages
the phone's file calls replaced by stand-ins that make an image, fail to, or
take their time. Forty-three tournaments' pictures in both languages: boards
in one division and in two, fields of six players to sixty, one, two and
more level in first place, teams, Stableford, one round to three, with a
mark, without one and with one that does not draw; cups of up to twelve
sessions, level, settled by a playoff and waiting for one, with long team
names; draws of singles of up to twenty players; no sponsors to five, one of
them with a mark that does not draw and one with a long name alone; long
names and long titles. On each: every word on its one line and inside its
block, nothing drawn over anything else, every block as tall as the model
says, each word in its colour, and the QR code read back square by square
against the link; and the picture 1080 pixels by 1350 at pixel ratios from
1.5 to 4 (at 2.625, 2.75 and 3.5 to within a sixteenth of a pixel: a browser
keeps a length in sixty-fourths of a pixel, where a phone lays a view out on
whole ones). The panel at twelve screen sizes, from 320 by 568 points to a
tablet's; the two ways to share and what each hands over, with an iPhone's
kind of answer and with Android's; a picture that fails, and is tried again;
the panel closed and opened again; a record that changes and a tournament
taken away while the panel is up, while the image is being made and while
the share sheet is open; a browser's own build, which shares the words at
once; a tournament with nothing to share yet; and what a screen reader is
given. 5,597 checks. Faults were then planted on purpose, one at a time, to
see that the checks notice: 66 in the screen and the picture and 43 in the
model, each one caught. And the other screens — the home, the lists, a
game's and a tournament's pages, the cards, the three score entries, the
club's and the account's — were compared with the build before the step, 57
screens in each language: the same but for the words of the results' row to
V1's page.

On a 320-point-wide screen the line that says a picture could not be made
takes two lines, and the picture in the panel then scrolls by 17 points;
everywhere else it stands whole.

**Not tried on a phone.** Still to be seen there: the image itself — that
it is the picture as the panel shows it, with its letters, its marks and
the QR code, 1080 pixels by 1350, on an iPhone and on Android; the share
sheet with it, and what Facebook, Instagram and Viber make of it; the
panel on a small phone and with the phone's letters set larger. Should an
iPhone give a blank picture or a cut one, the package's other way of
drawing (`useRenderInContext`) is the first thing to try.

## The notices (02)

`/account/notices`, opened by the first row of the Account screen; the
bottom bar stays, as the design draws it. These are V1's notifications
(`notifications/{memberId}`), written by V1's pages and by the server as
before. The app sends none from this screen.

**It is real.** There is no test system behind the app. Reading a notice
writes on the member's own record in the database V1 uses, and a notice
that has had its time is removed from it. The screen was tried with the
data layer replaced, never against a member's real notices.

From the top:

- **«Хариу хүлээж буй»**, on yellow: the invitations still to be answered —
  one a game however many times the member was asked, the soonest game
  first. An invitation waits while its game is still to start and the
  member is not in it, playing or on the waiting list. The card names who
  asked (the latest to ask) and shows the game *as it stands now*: it is
  read live, so a game that was moved, or has filled, says so. Pressing the
  card's words opens the game's page. **«Нэгдэх»** writes nothing by
  itself, as V1's does not: for a game with a tee time booked it opens the
  step before joining (04b), for any other the game's page, where the
  member joins at one press — see «Joining a game and leaving it». Either
  way the invitation is marked read. Once the member is in the game the
  card goes by itself. **«Татгалзах»** removes the
  invitation at one press — nobody is told, as in V1. The home screen's
  invitations are these same cards.
- **A day at a time**, the newest first: «Өнөөдөр · Баасан 5/15», «Өчигдөр ·
  Пүрэв 5/14», then the weekday and the date. Within a day, one row a
  game: the notices about one game fold into one row, led by V1's own order
  (an invitation, a new game, a cancelled one, a changed one, who joined,
  who left — `packages/core/src/notices.js`, which V1's list now uses too),
  with «+2» for those under it. A game the member was told of on two days
  has a row on each. A tournament's notices fold by tournament and round.
- **A row** has a red dot and heavier words while any notice in it is
  unread. Pressing it marks it read — every notice about that game, on
  whatever day it came — and opens what it is about: the game's page or
  the tournament's, in the app (a match's result opens the tournament's
  Match Center); for a lesson's notice or a program's, coaching's first
  page in the app (16) where the notice names that page, a coach's own
  desk in the app (16d) where it names that, and V1's page where it
  names any other under coaching's first. A cancelled game's row leads
  nowhere.
  Read, a row stays where it is and says what it said.
- **«Бүгдийг уншсан»** marks everything on the screen read.
- **The line at the foot** says when a notice goes by itself.

**What a row says.** A game's notice is worded by the app, in the app's
language, from what the record carries: V1's own headings («Таныг тоглолтод
урьсан байна», «Шинэ тоглолт үүслээ», «Тоглолт засагдлаа», «Тоглолт
цуцлагдлаа»; who joined or left is named in the heading), then the game's
day, hour and course (`src/notices/notice-words.ts`). A tournament's notice
and a lesson's come worded by whoever sent them (`title`, `body`) and are
shown as sent — in Mongolian, whatever the app speaks. So is the list of
what an organiser changed («Цаг: 14:00 → 15:00»), which V1's edit page
writes, and the app's own edit in the same lines.

**Read** is `readAt` on the notice's record: the moment, by the database's
clock. V1 does not know the field and is not troubled by it. It is written
by a transaction that only writes onto a notice that is still there
(`markNoticesRead` in `src/data/notifications.ts`): a plain write to a
notice V1 has just removed would make a new record holding `readAt` alone,
and the server sends the phone a notification for every record made.

**When a notice goes.**

- *From the list*, when its game starts: V1's rule, by the phone's clock.
- *From the database* (`noticesToClear` in `src/notices/notices-model.ts`),
  by the database's clock, and only once the app has heard from it: a
  notice whose game started more than a day ago; a read notice that names
  no start — a match's result, a lesson — seven days after it was read; and
  an invitation with nothing left to answer, because the member is in the
  game or the game is gone. Nothing unread is removed before its game has
  started.

V1 goes on as before: it removes a notice the moment it is opened or
dismissed there, and those whose game has started whenever its home page is
drawn. So a notice read in the app may be gone the next time V1 is opened,
and V1's bell counts a notice read in the app until then.

**Nothing in a record is taken on trust.** The database rules let anyone
write under `notifications/`. So a notice is known by the key it is kept
under, whatever it says of itself; a name, a heading and a line are plain
text, and a long one is cut after a few lines; the id of a game or a
tournament is used only when it can be one; a link only when it is a page
of the app («#/coaching»); a kind the app does not know is shown as
«Мэдэгдэл» about its game, never guessed at; and a record that is not a
record is read past.

Where it parts from the design (02), and from V1:

- **A tournament's rows** read as the server words them («Хаврын цом 2027 —
  Tee time өөрчлөгдлөө», then «R2 · 09:10 → 09:20 · 1-р нүх · Флайт 3»),
  not as the design does («Tee time өөрчлөгдлөө: 09:10 → 09:20», then
  «Хаврын цом 2027 · R2 · 1-р нүх · 3-р флайт»): the record does not carry
  those parts one by one. The wording is the server's (`functions/`), and
  it is Mongolian only.
- **A long heading runs on** to a second and a third line, and a list of
  changes to four, where the design's one line would cut them: in a
  Mongolian sentence what happened comes last («… тоглолтоос гарлаа»).
- **History is kept** — V1 has none: there a notice is gone once opened.
  How long it should be kept is asked in the plan (Screen decisions, 02).
- **«Нэгдэх» on an invitation is not the join itself.** It leads to the
  game's page, or to the step before a booked tee time, and the join is
  made there — V1's leads to its game page the same way. Whether one press
  on the card should join is asked in the plan (Screen decisions, 04b).
- **An invitation is timed by the game's date as it was sent.** If the
  organiser moves the game to a later day, the invitation leaves the list
  at the old start, as in V1 — V1 tells only the players of a change. The
  game is still under «Уригдсан» in the games list.
- **The home screen's invitations** changed with this screen: one stays
  until its game starts (before: until a day after), and turning it down
  removes every invitation to that game (before: the one notice).
- **Back from a game or a tournament opened from a notice** leads to the
  «Тоглох» tab's list, as it does from the home screen: their pages live in
  «Тоглох». The notices are still open under the Account tab. Coaching
  and a coach's desk opened from a notice lead back to the club hub the
  same way: they live in «Бусад».

## Joining a game and leaving it (04, 04b)

**It is real.** There is no test system behind the app. Joining and leaving
change the roster of a game every member sees, in the database V1 uses; the
others in the game are sent a notification each time; and on a game with a
tee time booked, the club's booking system is sent the game's players — a
list that replaces the one the club holds for that booking. All of it was
tried with the data layer replaced, never against a real game and never
against the club's system, which has no test side. To try it on a phone,
make a game of your own with «Захиалгагүй үүсгэх» or at the other course,
join and leave it from a second member's account, and delete the game
afterwards (the pencil on its page, then «Тоглолтыг устгах»).

The rules are V1's, in two files of `packages/core`:

- `game-roster.js` — who sits where. A joiner takes a seat in the first
  flight with room and, with none, the end of the waiting list. When a
  player leaves, each free seat goes to whoever has waited longest, and a
  flight left with nobody is dropped (the first always stays). The roster
  closes an hour after the tee time. V1's own page now makes these two
  moves with this file (`handleJoin`, `handleLeave`, `handleAddPlayer`,
  `handleRemovePlayer`), so the two cannot seat a player differently.
- `game-join.js` — the order of things, pure: the clock, the reads, the
  writes and the club's system are passed in. `scripts/test-game-join.mjs`
  keeps V1's own lines as they stood on 2026-12-07 — the roster entry, the
  notice, who is told, the list the club is sent, the log line — and checks
  the file against them. V1's page still carries its own lines for the
  order: a rule changed there is changed in that file too.

**Joining**, in order (`joinGame`; `src/data/roster.ts` puts the database
and the club's system behind it):

1. The phone must reach the database — now, or within three seconds. With
   no connection nothing is sent and the member is told so. The database's
   client would otherwise hold the join and make it whenever the connection
   came back, with nobody looking.
2. The member's other games are read. One within two hours of this one
   refuses the join — even a place on the waiting list — and says when it
   is («Та 09:20-д өөр тоглолттой тул 2 цагийн дотор өөр тоглолтод нэгдэх
   боломжгүй.»).
3. The member is put into the game on the database's own copy of it, all or
   nothing (a transaction: `changeRoster` in `src/data/games.ts`). Where
   they sit is decided on the game as it is at that moment, not as the
   phone last saw it: if someone took the last seat a moment before, the
   member lands on the waiting list; if the game was deleted or its roster
   closed meanwhile, nothing is written and the screen says which. Nothing
   is drawn before the database has taken it.
4. Everyone else in the game, seated or waiting, is told («Б. Тэмүүлэн
   тоглолтод нэгдлээ»): the record V1 writes under their notifications,
   from which the server sends the phone's notification.
5. With a seat, the member comes off the waiting list of any other game
   within two hours of this one — they could not play both.
6. With a seat on a booked tee time, the club's booking is sent the game's
   players, and the outcome is written on the game's booking log
   (`players_sync_ok`, `players_sync_failed`), as V1 writes it. This is the
   one answer the screen waits for, 70 seconds at most.

**Leaving** asks first — «Тоглолтоос гарах уу?», with what is given up: the
seat, the name on the tee-time booking when there is one, the place on the
waiting list; and, when somebody waits, that the first of them takes the
seat. Then (`leaveGame`) the same connection check and the same kind of
write; those still in the game are told («… тоглолтоос гарлаа»); and a seat
given up on a booked tee time sends the club the players again, the one who
moved up among them. Leaving a waiting list changes no seat, so the club is
sent nothing.

**The list the club is sent** (`bookingPlayersFor`): the players in the
game's flights, one seat each, named and phoned from their own records,
which are read then and there (`loadBookingPeople` in
`src/data/members.ts`, as V1's page does; nothing read there is shown or
kept. It is one of three places the app reads from another member's
private half, each for one purpose — the others are a coach's number
(16) and the bank details of the one member whose panel is opened (17)).
The club knows a seat by its phone number; a member's price and a payment
already made hang on it. So if one of those records cannot be read, nothing
is sent at all. Once the list is sent the game is read again, and if
someone else joined or left in the meantime it is sent again, three times
at most: two lists sent at nearly the same moment can reach the club in
either order. A booking the club has cancelled is sent nothing.

**On a game's page.** «Нэгдэх» stands above the flights for a member who
is not in the game, until an hour after the tee time; on a game with no
free seat it says «Хүлээлгийн жагсаалтад орох». A game with no tee time
booked — or one whose booking the club cancelled — is joined at that one
press. A game with a booking the club still holds opens the step below
first. «Тоглолтоос гарах» is at the foot of the page. While a change is on
its way its button turns and says «Нэгдэж байна…» or «Гарч байна…», then
«Клубт мэдэгдэж байна…» once the member's place is changed and only the
club is waited for; after 8 seconds a line adds that the network is slow.
One change to a game is made at a time from a phone: a second press while
one is on its way is not a second change, and from another screen it is
answered «Өмнөх өөрчлөлт дуусаагүй байна. Түр хүлээгээд дахин оролдоно
уу.». Why a change did not happen is said beside the button that asked for
it. What became of the roster is never taken from the answer: the page
reads the game live and shows it as the database has it.

**04b · Нэгдэх ба төлбөр** (`/join/[id]`, over the tabs with no bottom
bar). It is V1's payment step. From the top: the game in three lines — the
day and the tee time, the course, the round, the format and the organiser —
with the first four seated players' initials and the seats («3/4»; «Дүүрсэн»
over them when none is free). On yellow, what one seat costs, asked of the
club when the step opens and only read (`loadSeatPrice` in
`src/data/booking.ts`, the two reads V1's step makes): «Таны green fee» and
the price; under it «Клубын гишүүн бол» and a club member's price when the
club names another; «Нийт дүн» alone for a booking from the days of one
flat price; «Үнийг клубээс асууж байна…» until the club answers; and, when
it does not or names no price, «Үнийг клубээс уншиж чадсангүй. Clubhouse
дээр лавлана уу.» — the member can still join. Then what joining does to
the booking, and (but for a flat price) that every player pays their own
green fee. Then how the seat is paid: «Clubhouse-д төлөх» is the only
choice, and «QPay» is drawn but cannot be chosen («Удахгүй»), as in the
wizard — paying a tee time by QPay is switched off in V1 too. At the bottom
edge, «Болих» and «Нэгдэх»; for a game with no free seat the yellow tile
says the member will wait and is added to the booking when a seat comes
free, and the buttons are «Хүлээлгийн жагсаалтад орох» with «Болих» under
it.

Nothing is written before «Нэгдэх» is pressed. How the seat is to be paid
is kept with the member's place in the game (`paymentMethod: 'clubhouse'`),
as V1 keeps it. Once the join is made the step goes and the game's page is
there, in «Тоглох» with the list under it. While the join is on its way the
step stays as it stood when the button was pressed and cannot be left. The
way out reads «Хаах» then, not «Болих», and can be pressed after 8 seconds,
when a line says «Хаасан ч нэгдэх хүсэлт цуцлагдахгүй.»: a join that was
sent is made. A step opened for a game the member is already in gives way
to the game's page; one opened after the roster closed says so and offers
«Хаах».

**When the club was not told.** The game is changed and the booking is not:
the member has a seat the club does not know of, or has left one the club
still holds for them. Nothing undoes the join or the leave. The failure is
on the game's booking log, where V1 writes it too, and the page reads it
from there (`bookingSyncFailed`), so it is said on any phone and survives
the app being closed: a yellow tile, «Клубын захиалга шинэчлэгдээгүй», with
«Дахин илгээх», which makes the list anew from the game as it is now and
sends it. It is shown to the organiser, to an admin, and to each member
whose own change has not reached the club — still in the game or not —
until a list arrives, sent from the app or from V1.

Where it parts from V1's page, on purpose:

- **Two members joining at once.** V1 writes back the roster its page last
  saw, so one of the two can be lost. The app changes the database's own
  copy, and neither is.
- **Leaving is asked about first.** V1 leaves at one press.
- **«Хүлээлгийн жагсаалтад орох»** on a game with no free seat. V1's button
  says «Нэгдэх» whatever happens next.
- **The club is sent real names and numbers or nothing** (above). V1 sends
  whatever names the page happens to hold; a player sent without a number
  is a guest to the club, at a guest's price.
- **Nothing is sent** for a booking the club cancelled, or after leaving a
  waiting list. V1 sends the list in both cases.
- **A failed sending is said on the page** until it is put right. V1 says
  it once, in a toast, to whoever made the change.
- **The roster is read whatever shape the database hands it back in.** A
  flight emptied while a later one has players comes back with a gap, and
  V1's lines then put a joiner on the waiting list of a game with free
  seats, or stopped with an error. Both apps seat and unseat through
  `rosterOf` now.

Where it parts from the design (04b):

- **No QPay block** — the bank buttons and the QR code — until paying a
  seat by QPay is switched on.
- **The price is the club's answer**, so the tile has states the design
  does not draw: being asked, not known, a club member's price, a flat
  total.
- **Not in the design**: the waiting-list form of the step, the question
  before leaving, the tile about the club's booking, and the lines about a
  slow network.
- **On a phone narrower than the design** (under 350 points) the words of
  «Хүлээлгийн жагсаалтад орох» are set a size smaller, and the summary's
  last line takes a second line rather than cut the organiser's name.

What is not there yet:

- **A member who gets a seat because someone left** is told only that the
  other left («… тоглолтоос гарлаа»), as in V1. A notice of their own is a
  new kind of notice, which the server would have to know.

## The booking's money (04)

**It is real.** On a game with a tee time booked, the game's page asks the
club's booking system what the booking costs and who has paid, and writes
the answer on the game, in the database V1 uses: `bookingQuote`, and with
it `bookingPaid`, `paidAt` and `paidAmount` when the club's «all paid»
changes. Every player's page shows what is written there, V1's too. There
is no test system on either side. It was tried with the data layer
replaced, never against the club's system and never on a real game. Asking
is a read at the club, but not an idle one: asked for a booking's payment
status, the club looks at its own payments again.

Why the page asks: what each player owes is the club's to say, and a game
knows it only once somebody's page has asked. Until this step that was V1's
page alone, so a member who joined in the app saw their fee on the step
before joining and then not on the page.

The rule is what V1's page does (`refreshBookingMoney` and the lines around
it in `src/app.js`), written out in `packages/core/src/booking-money.js`,
pure: the clock, the club's system and the database are passed in.
`scripts/test-booking-money.mjs` keeps V1's own lines as they stood on
2026-12-07 and checks the file against them: who asks, the half minute,
what is written for every answer the club can give, the organiser's line.
V1's page is not rewired to the file; a rule changed there is changed in
the file too.

**Who asks, and when** (`asksBookingMoney`, `bookingMoneyDue`). As in V1:
the page of the organiser, of a player in the game — seated or waiting —
and of an admin, on a game whose booking the club still holds, until the
roster closes an hour after the tee time; a game that has closed is asked
only while it has no price at all. The page asks when it is opened or come
back to, when the game changes under it, and when the app is brought back
to the front with the page open (`src/play/use-booking-money.ts`); a page
covered by another screen does not ask. From one phone the club is asked
about a game at most once in half a minute, whichever screen is looking
(`src/data/money-asks.ts` keeps the questions apart from any screen, and
has tests) — and at once, half minute or not, when the club has just been
given the game's players: a `players_sync_ok` line on the game's booking
log, which the app and V1 both write.

**What is asked** (`loadBookingMoney` in `src/data/booking.ts`): the two
reads V1's page makes, through the same function of V1's server — the
booking's payment status, which lists each seat with its price and
whether it is paid, and the booking's own record. Each is given half a
minute to answer. The club knows a seat by its phone number, so
the players' own records are read then and there (`loadBookingPeople`), as
they are when the club is sent the list.

**What is written** (`bookingMoneyUpdate`; `saveBookingMoney` in
`src/data/games.ts`). When the answers are in, the game is read once more
and the write is decided on that copy: the quote, when it says something
the game does not hold already — the club's total, a seat's price and a
club member's, the number of seats and how many are paid, and by member id
what each player owes and who has paid; no phone number is kept — stamped
with the time; and the paid flag, turned on when the club says every seat
is paid and off again when it no longer does. It is one write of those
four fields; nothing else on the game is touched. Nothing is written when
the answer says nothing new; when the club's payment status went
unanswered and the game has a price already (with none, the booking's
record alone fills in the total); when a player's record cannot be read;
for a game that is gone by then, or whose booking was cancelled or is
another one; or when a newer question about the game has been put since.

**On the page.**

- **«Таны green fee»**, for a player with a seat: what the club says the
  seat costs, and «Төлсөн» or «Төлөгдөөгүй · clubhouse дээр төлнө». Until
  the club's seats have been read since the member got theirs, the tile
  says what the question is doing: «Үнийг клубээс асууж байна…», or «Үнийг
  клубээс уншиж чадсангүй. Clubhouse дээр лавлана уу.» when the club could
  not say. Once they have been read, a seat the club names no price for —
  one the club was never told of, say — says nothing: the tile about the
  club's booking is what speaks then.
- **Under the booking code**, for the organiser alone, V1's line: «Нийт
  дүн» with the club's total, and in small what it is made of and how many
  seats are paid — «2 × 180,000₮ · төлсөн 1/2»; «3 суудал · төлсөн 0/3»
  when members and guests pay different prices; «Зочны үнэ · төлсөн 0/1»
  while the booker is the only seat. Until the club has been read, the same
  two lines as above stand in its place.
- A price on the page stays where it is while the club is asked again, and
  when it cannot be: only an answer changes it.

How the page knows the club's seats have been read since the member got
theirs (`gamePage` in `src/play/game-model.ts`). The seats were read when
the quote on the game was taken, if the club's payment status had a part
in it — one made from the booking's record alone holds no seats — or when
this phone's own last answered question was put: an answer that says
nothing new is not written, and leaves no other trace. A seat is the
member's from when they took it, and new to the club from when the club
was last given the game's players (`clubToldAt`, the booking log again):
that is when a member who moved up from the waiting list got theirs. These
times are taken on different phones' clocks, so a phone whose clock is
wrong can show «асууж байна…» once too often, or not at all; the price
itself does not depend on it.

Where it parts from V1's page, on purpose:

- **A change of players asks the club once it has them.** V1 asks again
  two and a half seconds after the number of players changed, hoping its
  list has reached the club by then. An answer about a list the club has
  not been given names nobody's new seat, and can hand a newcomer the seat
  of the player they replaced. The app asks when the line that says the
  list arrived appears. (The question put every half minute can still fall
  between a change and its list, in both apps; the next answer puts it
  right.)
- **The write is decided on the database's copy of the game** when the
  club's answer is in, not on what the page saw when it asked; and nothing
  is written for a game that is gone, or whose booking was cancelled or
  replaced meanwhile.
- **One write.** V1 makes two, the paid flag and the quote.
- **The seats are told apart by the members' own records or not at all.**
  V1 uses whatever names and numbers its page holds.
- **A newer question takes over** from one still waiting, so an old answer
  that arrives late is not written over a newer one.
- **The page says when the price could not be read.** V1's line for the
  organiser goes on saying «Үнэ шалгаж байна…», and a player is told
  nothing until there is a price.
- **«Нийт дүн»** is the label, under the code; V1 writes «MTBogd-ийн бодит
  үнэ: …» in one line. What follows it is V1's line, a single seat not
  written out as «1 × …».

Where it parts from the design (04): the design draws «Таны green fee»
with its amount. The two states before there is one, the booking code's
tile and the total under it are not in it.

What is not there yet:

- **Paying a seat by QPay** — switched off in V1 too. «Төлөгдөөгүй ·
  clubhouse дээр төлнө» is all an unpaid seat says.
- **Whose seats are paid.** The organiser is told how many, as in V1. The
  game holds who (`bookingQuote.paid`); whether the organiser should see it
  beside each player is the owner's to decide.
- **A write the database refuses** is not said: the club answered, and the
  page goes on showing what the game holds. The database's rules refuse no
  write to a game today.

## The organiser's hand on the players (04)

**It is real.** There is no test system behind the app. A member the
organiser adds is in the roster every member sees, in the database V1
uses, and comes off the waiting list of another game at that time; a
player they remove is out of it, and whoever waited longest has the seat;
on a game with a tee time booked the club's booking system is sent the
game's players — a list that replaces the one the club holds; and each
member they invite gets a notice on their own phone. All of it was tried
with the data layer replaced, never against a real game and never against
the club's system. To try it on a phone, make a game of your own with
«Захиалгагүй үүсгэх» or at the other course, use a second account of your
own as the member, and delete the game afterwards (the pencil on its page,
then «Тоглолтыг устгах»).

The rules are in `packages/core/src/game-manage.js`, pure: the clock, the
reads, the writes and the club's system are passed in.
`scripts/test-game-manage.mjs` keeps V1's own lines as they stood on
2026-12-07 (`handleAddToGroup`, `handleRemovePlayer`, `handleInvite`, and
who its page shows the buttons to) and checks the file against them. V1's
page still carries those lines: a rule changed there is changed in that
file too. `src/data/roster.ts` puts the database and the club's system
behind the rules; what the page says about a change is in
`src/play/manage-model.ts`.

**Who, and until when** — V1's rules:

- **Adding and removing**: the game's organiser, or an admin. Until the
  game tees off, and after that for as long as it is being played — not
  finished, and not a day past its tee time. That is longer than a
  member's own hour to join or leave: a player who did not turn up is
  taken out on the first tee, and a latecomer put in.
- **Inviting**: the organiser alone, not an admin, and until an hour after
  the tee time — for as long as a member could still join.

**Adding** — «Нэмэх», on each flight with a free seat: at its first free
seat when the flight is open, on its row when it is folded. It opens the
wizard's member picker, set to one choice: the members the organiser
follows, then anyone else by name. Not offered: a member on hold, the
system's own record, whoever is in the game already — seated or waiting —
and the organiser themselves, who joins as any member does. Nothing is
written until the button under the list is pressed, and that button names
who it is («Нэмэх · О. Анар»). Then, in order (`addPlayer`):

1. The phone must reach the database, now or within three seconds, as for
   a join.
2. The member's other games are read. One they play within two hours of
   this one refuses, and says when it is («О. Анар 10:00-д өөр тоглолттой
   тул 2 цагийн дотор нэмэх боломжгүй.»).
3. The member is seated on the database's own copy of the game, all or
   nothing (the transaction joining uses). The seat is in the flight the
   organiser pressed, which is found again on that copy by who sits in it —
   a flight left with nobody is dropped, so its number can have moved. If
   the flight has filled or is gone, nobody is added («Флайт дүүрсэн
   байна.»); if the member joined by themselves a moment before, the page
   says they are in the game already. What the roster keeps of them is
   what a join keeps: the id, the full name, the time.
4. The member comes off the waiting list of any other game within two
   hours of this one.
5. On a booked tee time the club is sent the game's players, as after a
   join, and the outcome goes on the game's booking log.

**Removing** — «⋯» at the end of a player's row, in a flight or on the
waiting list, on every row but the member's own. It opens that player's
short menu, which holds one thing for now, «Тоглолтоос хасах», and that
asks first: what the player gives up — the seat, the name on the tee-time
booking when there is one, the place on the waiting list — and, when
somebody waits, that the first of them takes the seat. Then
(`removePlayer`) the same connection check and the same kind of write;
each free seat goes to whoever has waited longest; and a seat that changed
hands on a booked tee time sends the club the players again. Taking a
member off the waiting list changes no seat, so the club is sent nothing.

**Nobody is told** when the organiser adds or removes a player — not the
player, not the others in the game, not the member who moves up. V1 sends
no notice for either, and neither does the app; the picker says so under
its title («Түүнд мэдэгдэл очихгүй.») and the question says it before a
player is removed, so the organiser knows it is theirs to tell them.

**Inviting** — «Урих», beside «Урилга». The same picker, with several
choices: not offered are a member on hold, the system's record, an admin,
the organiser, and whoever is invited already or in the game. The button
says how many («Урих · 2 хүн»). Then (`inviteMembers`) the game's list of
the invited is changed on the database's own copy — only that list is
written (`changeInvited` in `src/data/games.ts`) — and each member the
write newly put on it is sent the invitation: the record V1 writes under
their notifications, from which the server sends the phone's notification
and which Home and the notices show with «Нэгдэх» and «Татгалзах». A
member found on the list already — invited from another phone a moment
before — is not sent a second one. The list is also what lets a member see
a game that is kept from everyone else.

**While a change is on its way** the button that asked for it turns
(«Нэмэх» on its flight, «⋯» on the player's row, «Урих»), a line in the
shelf says «Нэмж байна…» or «Хасаж байна…», and the other buttons that
change who is in the game are dimmed until it is written; after 8 seconds
the line adds that the network is slow. **The club is told behind the
page**: once the game is written the organiser goes on to the next player,
and «Клубт мэдэгдэж байна…» stays over the flights until the club has
answered. A change made meanwhile does not spoil the one before it: the
list is made from the game as it is, and sent again when the roster moved
under it. If the club could not be told, the game is changed and the
booking is not — the yellow tile with «Дахин илгээх», as after a join.
Why a change did not happen is said in the shelf it was asked in. A
question or a picker whose subject is gone — the player left, the round
was ended — closes by itself.

Where it parts from V1's page, on purpose:

- **Two changes at once.** V1 writes back the whole game as its page last
  saw it, so a member who joined a moment before an organiser's change can
  be lost. The app changes the database's own copy.
- **Another game within two hours refuses the add.** V1's «+ Нэмэх» does
  not ask, so it can seat a member in two games at the same time; joining
  asks in both apps.
- **The flight that was pressed.** V1 adds to whatever stands at that
  number by then.
- **The organiser is not on the list to add.** V1's list has them; in the
  app they join through «Нэгдэх», which on a booked tee time shows what the
  seat costs.
- **A member's own row has no «⋯».** V1 draws its «✕» on a member's own
  row too, and pressing it takes them out without telling the others. In
  the app a member leaves through «Тоглолтоос гарах», which does.
- **What the club is sent.** As after a join: names and numbers from the
  members' own records or nothing, again if the roster moved, nothing for
  a booking the club cancelled or after a waiting-list place is removed.
  V1 sends the names its page holds, every time.
- **One invitation.** V1 pushes each chosen member onto the list and looks
  through that member's notices for an invitation from the same game; the
  app goes by the list itself, so a member on it is not invited again.

Where it parts from the design (04):

- **«⋯» only where it does something** — the rows of the players who can
  be taken out. The design draws it on every row, the member's own too.
- **What «Нэмэх», «Урих» and «⋯» open** is not drawn. They are the
  wizard's picker, a menu of one line, and a question.
- **Not in the design**: the lines about a change on its way, the club
  being told, and a slow network.

What is not there yet:

- **A notice to the player** who was added or removed, or who moved up.
  V1 sends none. Whether they should get one is the owner's to decide: it
  can be the notice V1 sends when a game is edited, with its own words, or
  a new kind of notice, which the server would have to know.
- **Several members added at one press**, and anything else in the «⋯»
  menu.
- **Taking an invitation back**, and inviting again a member who said no:
  the list only grows, as in V1.
- **A list on its way when the app is closed.** Telling the club needs the
  app open: closed before the club has answered, the list may not have
  arrived and no line says so. The next change to the game's players sends
  it again.

## Making a game (05)

**It is real.** There is no test system behind the app: it writes to the
database V1 uses and books through the function V1 books through
(`mtbogdProxy`). A game made here is a game every member sees; the invited
and the organiser's followers are notified; and a tee time picked off the
sheet is a booking at the club in the member's name, to be paid at the
clubhouse. To try the wizard, make the game at the other course or with
«Захиалгагүй үүсгэх», and delete it afterwards: the pencil on its page,
then «Тоглолтыг устгах» (deleting a booked game asks the club to cancel its
booking — see «Editing a game and deleting it» below).

The rules are V1's, written out once in `packages/core/src/game-create.js`
— pure: the clock, the reads, the booking calls and the writes are passed
in — and checked against four records V1 saved
(`scripts/test-game-create.mjs`). In V1's order: the time is not in the
past and not within two hours of another game the member plays in; the tee
time is held and confirmed for one seat, the organiser's own (whoever joins
is added to the booking later and pays their own); the game is saved with
the booking on it; each invited member gets an invitation and each follower
«a new game». V1's own create page still carries these rules inline: a rule
changed there is changed in that file too.

`/new-game` stands over the tabs, with no bottom bar; `/create` (the «+»
tab's own address) redirects to it. Once the game is made the wizard goes
and the game's page opens in «Тоглох», the list under it.

What the wizard does that V1's page does not:

- **Visibility** has three choices: «Public»; «Followers» (the owner,
  2026-11-29) — `audience: 'followers'` on the game, which is then shown
  only to members who follow the organiser (and to the invited, the
  players, admins and marshals); and «Private» (the owner, 2026-12-20) —
  V1's own «Зөвхөн урьсан», `isPrivate: true`, shown only to the invited,
  the players, admins and marshals, with no notice to the followers. V1
  hides such games from everyone else too (`canSeeGame`), and its edit
  page keeps the choice. The list's row and the game's page show a lock
  on a private game. V1's circles are not offered here.
- **No tee time at the club's course** is asked about, not assumed: when
  leaving step 1 or step 2 and at the last button — pick one, or
  «Захиалгагүй үүсгэх». The game then records why it has no booking
  (`booking: { status: 'none', reason }`), as V1's does.
- **18 ↔ 9 with a tee time picked**: its price and seats are for the round
  the sheet was read for, so the same tee time is read off the other
  round's sheet. Not sold for that round, or that sheet unread, it comes
  off the form and a notice says so.
- **No answer from the club.** A booking request is waited on for 70
  seconds at most (the tee sheet 30). With no answer — or a 5xx, which
  says only that the club's system or the function failed — at the *hold*,
  nothing is booked and the member can try again. At the *confirmation*
  nobody knows whether the club booked it: the tee time comes off the
  form, so a second press cannot book it twice, and the member is told to
  ask the club first. A refusal the club gives a reason for (4xx) is shown
  in the club's words.
- **Booked but not saved**: the form locks, the booking code is shown, and
  «Дахин хадгалах» saves the same game again with no second booking;
  leaving asks first. This is logged under `bookingAttempts` for the admin,
  as a refused booking is.
- **A slow network** is said so after 8 seconds. While the club is being
  asked the screen cannot be left; once only the save is waiting it can,
  and the game appears when the save goes through.
- **Inviting**: the members the organiser follows are listed at once.
  Anyone else is found by typing two letters of a name, and only then is
  the public members list read — whole, since the database has no index to
  search names by; it is kept ten minutes. An index needs a change to
  `database.rules.json`, which is the owner's to approve.
- **Tees** are named by colour under «Course Rating™ / Slope Rating™ ·
  эрэгтэй тоглогчид» and «… эмэгтэй тоглогчид», a Course Rating to one
  decimal (`docs/handicap-terms.md`). The three numbers go on the game
  only when all three are filled in and within V1's ranges.
- **A name on a game** is saved the way V1 saves it, made safe for a web
  page (`&amp;`, `&#39;`), so V1's pages can print it; the app reads such a
  name back as text (`storedName` in `src/play/names.ts`).

Where it parts from the design (05, 05b, 05c):

- **Payment**: «Clubhouse-д төлөх» is the only choice. «QPay» is drawn but
  cannot be chosen («Удахгүй»): paying a tee time by QPay is switched off
  in V1 too (`TEE_QPAY_ENABLED`). The «Төлбөр» tile is there only with a
  tee time picked.
- **Under the course numbers** the hint says what is true — the numbers
  are saved with the game — where the design promises a Course Handicap™:
  the app works out none.
- **Holes**: «18 нүх» and «9 нүх»; from 16:00, when V1 offers the back
  nine too, «18 нүх», «Эхний 9» and «Сүүлийн 9» — three chips, which take
  a row to themselves.
- **«1-р нүхнээс эхэлнэ»** is not shown: a game does not record the hole it
  starts from.

## Editing a game and deleting it (04, 05)

**It is real.** There is no test system behind the app. A saved edit
changes the game every member sees, in the database V1 uses, and those in
the game are sent a notice of it. A new flight size deals the players into
flights again and can seat members who waited; on a game with a tee time
booked the club's booking system is then sent the game's players — a list
that replaces the one the club holds. Deleting a game asks the club to
cancel its tee-time booking, **which cannot be taken back** — the tee time
goes to whoever books it next — takes the game from every member's list
and tells everyone in it. All of it was tried with the data layer replaced,
never against a real game and never against the club's system, which has no
test side. To try it on a phone, make a game of your own with «Захиалгагүй
үүсгэх» or at the other course, with nobody else in it, edit it, and delete
it from the same wizard.

`/edit-game/[id]` stands over the tabs with no bottom bar, as `/new-game`
does. The pencil in the header of a game's page opens it, for the game's
organiser and for an admin. It is the wizard a game is made in, opened on a
game that is made: the same three steps, with what an edit does not do
taken out and said instead.

The rules are in `packages/core/src/game-edit.js`, pure: the clock, the
reads, the writes and the club's system are passed in.
`scripts/test-game-edit.mjs` keeps V1's own lines as they stood on
2026-12-07 (the edit form's submit, `reflowGroupsBySize`,
`fillFromWaitingList`, `handleDelete`, and who its page shows the two
buttons to) and checks the file against them. V1's pages still carry those
lines: a rule changed there is changed in that file too.
`src/data/edit-game.ts` puts the database and the club's system behind the
rules; the draft the steps edit, what the save will change and what the
member is told are in `src/edit/edit-model.ts`; the steps themselves are in
`src/edit/steps.tsx`.

**Who, and until when** — V1's rules:

- **Editing**: the game's organiser, or an admin, until an hour after the
  tee time. A game is not saved with its tee time gone by: in that last
  hour a change is saved only when the game is moved to a time still to
  come with it.
- **Deleting**: the organiser or an admin, until the game tees off. After
  that it is somebody's round and stays — but for a game nobody ever
  scored, which an admin may still remove. The button is in the wizard, so
  the app offers that for as long as the wizard opens: the hour after the
  tee time.

**What the three steps hold:**

1. **Where and when** — the course (the app's list, and the game's own
   course when it is not on it), the day and the time. The time is set on
   a clock at every course: an edit books no tee time, moves none and
   cancels none, and the step says so. Under a booked game's day and time
   it says «Клубын tee time-ын захиалга хэвээр үлдэнэ…», with the booking
   code for the organiser. «Тоглолтыг устгах» is at the foot of this step,
   for whoever may delete the game, with a line on what goes with it.
2. **The format and who sees the game** — the round (18 holes or nine) is
   shown and not changed; the flight size, one to four as for a new game,
   and up to the game's own when V1 made it larger; the format, with what
   stroke play is scored as; and who sees the game, «Public»,
   «Followers» or «Private» (the invited only, since 2026-12-20). A game
   V1 made for its circles shows that audience as a fourth row, which
   stays chosen until the organiser chooses one of the three; choosing
   one clears the circles. Nobody is invited here: that is done on the game's
   page.
3. **Check and save** — first what the save will change, a row for each
   thing («09:00 → 10:30» beside «Цаг»), read off the rule's own verdict on
   the game as it stands, with what a new flight size does and how many
   others are sent a notice; then the game read back as it will be; then
   the tee with its Course Rating™, Slope Rating™ and par, and the notes.
   With nothing changed «Хадгалах» cannot be pressed.

**The game is read live while the wizard is open.** A field the organiser
has not touched follows the game — a member joins, an admin moves it — and
one they have changed keeps what they set; the third step says what the
save would change in the game as it is at that moment. A game deleted
meanwhile, or closed by the clock, is said to be.

**Saving** — «Хадгалах» on the third step. In order (`editGame`):

1. The change is checked on the game as the screen has it: the member may
   edit it, the values are ones a game can hold, the tee's three numbers
   are all filled in or all left empty, each within V1's range, and the
   tee time the game would have has not gone by.
2. On a game whose tee time the club still holds, a change of day, time or
   course is asked about first («Клубын захиалга өөрчлөгдөхгүй»): the
   booking stays where it was, and nothing is saved until the organiser
   says they know («Ойлголоо, хадгалах»).
3. The phone must reach the database, now or within three seconds, and no
   other change to this game may be on its way from this phone.
4. The game is changed on the database's own copy, all or nothing (a
   transaction). Only the fields the organiser changed are written, and
   what changed is worked out again on that copy — so a member who joined
   a moment before stays in the game, and a change somebody else has
   already made is not made twice. The flights are dealt again only when
   the flight size changed: everyone seated is dealt out from the first
   flight on, in the order they sit, and each seat still free goes to
   whoever has waited longest.
5. The wizard goes, and the game's page under it shows the game as saved.
6. Everyone else in the game — seated or waiting — is sent `game_updated`
   with what changed: a new day, time, course, flight size, notes or
   audience, in V1's own lines, which are Mongolian whatever the app
   speaks. A change of format, scoring or tee alone sends no notice, as in
   V1, and the third step says so before the save.
7. When the new flight size gave a waiting member a seat on a booked tee
   time, the club is sent the game's players, as after a join, and the
   outcome goes on the game's booking log. If the club could not be told,
   the game's page shows the yellow tile with «Дахин илгээх».

A game moved to another course does not take the first one's tee with it:
the course's numbers go unless new ones are chosen with the move. Changing
the format keeps every stroke entered, and the picker says so.

**Deleting** — «Тоглолтыг устгах», then a question that says what goes
with the game: the club's tee-time booking (with its code, for the
organiser), how many others are told, and that a cancelled booking does not
come back. Then, in order (`deleteGame`):

1. The same connection check. Then the game is read again — 30 seconds at
   most — and judged as the database has it. With no answer the club is
   asked nothing and nothing is written.
2. A tee time the club still holds is cancelled: the club is asked through
   the function V1 uses, and waited on for 70 seconds at most. Cancelled,
   the game is marked `bookingCancelled` and its booking log gets
   `cancel_ok`.
3. The game is marked deleted on the database's own copy — `status:
   'deleted'` and `deletedAt`, the time of the mark — and only a game that
   is there and not deleted already. The record stays, as in V1: an admin
   can bring the game back on V1's admin page.
4. Everyone else in the game is sent `game_deleted`.
5. The wizard goes, to the list of games: at once when there was no booking
   to cancel, and after «Тоглолт устгагдлаа» with «Клубын tee time-ын
   захиалга цуцлагдлаа.» when there was.

While it is on its way the dialog says which of the two is being waited
for — «Клубын захиалгыг цуцалж байна…», «Тоглолтыг устгаж байна…» — and
cannot be closed: neither is stopped halfway.

**What can go wrong with a delete:**

- **The club refuses, or does not answer.** The game is deleted all the
  same, as in V1: a booking the club will not cancel does not keep a game
  its organiser has called off. It is marked for the admin
  (`booking.status: 'cancel_failed'`, and `cancel_failed` on the log, which
  V1's admin page lists), and the organiser is told «Клубын захиалга
  цуцлагдсангүй», with the booking code to give the club on the phone, and
  «Дахин оролдох», which asks the club once more (`retryCancel`).
  Cancelled then, the state becomes `cancelled`. With no answer in 70
  seconds nobody knows whether the club cancelled; it is taken as not
  cancelled.
- **The club cancelled, and the game could not be marked.** The game
  stays, and its booking is gone. «Дахин оролдох» marks the game without
  asking the club a second time. The cancel is put on the game in a write
  of its own: when that went through and the organiser leaves it there,
  the game's page says «Энэ захиалга клуб дээр цуцлагдсан.» under the
  booking code.
- **A booking the app cannot cancel.** The cancel goes by the booking's
  number. A game that carries the code and not the number has nothing
  cancelled: the question says so before the delete, and tells the
  organiser to call the club. V1's question says such a booking is
  cancelled, and cancels nothing.
- **No connection, another change still on its way, a game that cannot be
  read**: the club is asked nothing and nothing is written. The dialog says
  which, with «Дахин оролдох».
- **Deleted from another phone in that moment**: the game is not marked
  twice and nobody is told twice. The screen says the game is not found.

Where it parts from V1's pages, on purpose:

- **Only what the organiser changed is written**, on the database's own
  copy. V1 writes back the whole game as its page read it, so a member who
  joined in the meantime is written out of the game again.
- **What changed is worked out against that copy**: nothing changed,
  nothing written, nobody told. V1 compares with what the record happened
  to hold, so a game that never had notes has always «changed» them, and so
  has one that never stored a flight size or who may see it.
- **The flights are dealt again only when the flight size changes.** V1
  deals them again on every save, which closes every gap an organiser left
  between them.
- **The club is given the players** when an edit seats a waiting member on
  a booked tee time. V1 tells the club nothing after an edit.
- **Another course, another tee.** V1 keeps whatever rating its form still
  shows, so a game moved to another course can keep the first one's tee and
  numbers. The app shows such a record with the numbers it holds.
- **Who sees the game** is set to one of two things, and setting it clears
  whatever said otherwise before; that it changed is said to the players
  whenever it did. V1 does not count a change of circles as a change.
- **An hour after the tee time the game is closed to an admin as well**, as
  V1's own Edit link is. V1's page, opened by its address, lets an admin
  move a game of any age to a time still to come.
- **The question about the club's booking** is asked only while the club
  still holds it. V1 asks whenever the game carries a booking code.
- **A delete reads the game again first**, asks the club to cancel only a
  booking it still holds, and marks only a game that is there and not
  deleted already. V1 goes by what its page last read, asks whenever the
  game has a booking number — cancelled before or not — and writes the mark
  whatever is there.
- **A cancel that failed can be tried again**, and a delete that could not
  be written is tried again without a second cancel. V1 says it once, in a
  toast.
- **A booking cancelled at the club is said to be**, under its code on the
  game's page. V1's page goes on showing the code as though it stood.

Where it parts from the design:

- **The design draws no edit mode.** The plan has it as the wizard opened
  on the game, with the delete in it, so the steps look as the wizard's do.
- **Not in the design**: the tile of what the save will change, the
  question about the club's booking, the delete's question and what became
  of it, and the lines about a slow network.

What is not there yet:

- **The round** — 18 holes or nine, and which nine — is not changed once a
  game is made, as in V1.
- **A flight of more than four.** V1's form goes to eight. The app offers
  more than four only on a game that already has it, so a game brought
  down from six to four in the app is not widened again there. Nor is a
  booked game's flight size held against the seats its tee time has at the
  club: what the club makes of a list with a player too many is the club's
  to answer, and a refusal is said on the game's page («Клубын захиалга
  шинэчлэгдээгүй»).
- **Nobody's other games are looked at** when a game is moved: a player can
  be left in two games within two hours, as in V1.
- **A notice of a new format, scoring or tee**: V1 sends none, and neither
  does the app.
- **An old game nobody scored** is an admin's to remove in the app only
  while the wizard opens — the hour after its tee time. After that it is
  V1's page; bringing a deleted game back is V1's admin page too.
- **V1's circles and «invited only»** are kept or replaced, never set, in
  the app.
- **The players are not told when the club cancels a booking.** Only the
  organiser sees the line under the code.
- **An organiser who does not play in their own game** is not told when an
  admin edits or deletes it: the notice goes to those in the game, as in
  V1.
- **A delete on its way when the app is closed.** Deleting needs the app
  open. Closed while the club is being asked, the game is not deleted, and
  its tee time may be cancelled at the club all the same; the page says so
  under the code if the club's own word of it reaches the server.
- **Two phones deleting the same game in the same moment** both ask the
  club. What the club answers the second is not known from here: if it
  refuses, the deleted game is on the admin's list as a booking left
  behind, though it was cancelled. V1 has the same.

## Score entry (09)

**It is real.** There is no test system behind the app. A tap writes the
stroke to the database V1 uses, and it is on V1's scorer, on its boards and
on the game's card at once, for everyone. To try the screen, make a game of
your own for it (at the other course, or with «Захиалгагүй үүсгэх») with
its tee time still to come, and delete the game before that time (the
pencil on its page, then «Тоглолтыг устгах»): once it has teed off, a game
with a stroke in it stays, in the app and in V1.

`/score/[id]?flight=n` stands over the tabs with no bottom bar, as the
wizard does. It opens from «Оноо оруулах» on a flight of a game's page and
from the home card's «Оноо руу» while the member's game is being played.
Its «Scorecard» button and the standing along the bottom edge open the
game's card over it.

The rules are V1's scorer's, written out once in
`packages/core/src/game-card.js` and held to what V1's page did by
`scripts/test-game-entry.mjs`:

- **Who marks whom**: a flight marks its own cards, as on paper; the
  organiser, admins and marshals mark anyone's.
- **The stepper**: the first «+» on an empty hole puts the hole's par (4 on
  a course the app holds no card for), each tap after that is one stroke,
  «−» at one stroke empties the hole, and nothing goes past 15.
- **The hole the screen opens on**: the first one somebody in the flight
  has not entered.
- **Who ends the round**, or opens it again: the organiser, admins and
  marshals.
- **The figure beside a name**: net with a handicap — the strokes against
  par with the whole handicap taken off up front, as the club reads a
  round — gross against par without one, and the strokes alone on a course
  with no card. In Competition 9/9 each nine is netted against its half of
  the handicap.

What the screen shows and what a tap writes is worked out in
`src/score/score-model.ts`, with tests. **Stroke play is entered here**,
and so are match play, Skins, Stableford and Four-Ball (see «Other
formats' score entry» below), and a scramble and a foursome, a row a team
(see «Scramble and foursome score entry» below).

What is written, each where V1 writes it (`src/data/scores.ts`):

| What | Where |
|---|---|
| A hole's strokes | `games/{id}/scores/{playerId}/holes/{n}` — `n` as the game numbers it, 1 to 9 on a back nine |
| A line for every change (who, when, from what to what), once the stroke is in | `games/{id}/scoreAudit` |
| The handicap a player plays this game off | `games/{id}/hcp/{playerId}` |
| The round's end | `games/{id}/finishedAt` |

And nothing else. V1's scorer also turns a full card of a member with a
GHIN® number into a record under `rounds/`, and works its own index out
again from those. This app works out no handicap (`docs/handicap-terms.md`)
and writes none of that, so **a round entered here does not move V1's
index**. The owner decided that it stays so (2026-12-07): the server does
nothing for such a round either. `test/no-own-handicap.test.ts` fails if a
source here names those records.

From the top:

- **The head**: the course and, in a game of several flights, the flight;
  which hole of the round's it is («7 / 18»); the hole between the arrows
  to the holes either side, with its par and stroke index; and «2D» and
  «3D», which open the hole on the course's map in a frame inside the app
  («The hole's map in a frame», below), for a course that has a map.
- **A row a player**: the name, the handicap for this game and the strokes
  so far («32 (+3)») — one button, which opens the handicap — then «−», the
  hole's strokes with the card's mark around them, «+», and the figure,
  labelled «НЕТ», «GROSS» or «НИЙТ».
- **The handicap sheet**: a whole number from 0 to 54, typed; «HCP арилгах»
  takes it away. Whoever may mark a player may set it. It is the game's
  alone — this is the «HCP» the scorecard's net reports are worked out
  from.
- **The flight's card**: a row a player — in a scramble or a foursome, a
  team — with every hole entered, the card's mark around each, nine holes
  a page with the nine's sum, and the hole on the screen underlined. A game
  of eighteen holes has its two nines side by side: **a finger slides the
  card from one to the other**, the arrows under it step it, and the dots
  say which nine is in sight. The card opens on the nine of the hole on the
  screen and goes with that hole when it crosses to the other nine; a nine
  slid or stepped to by hand stays in sight until then. Pressing the card
  opens the holes — a square a hole, the finished ones filled, the one on
  the screen outlined — to step to any. See «The flight's card under the
  rows», below.
- **«✓ Хадгалагдсан»**, or that the strokes are on their way; and «Тоглолт
  дуусгах» for whoever may end the round.
- **The bottom bar**: «Scorecard» and «Дараагийн нүх»; on the last hole,
  «Scorecard» alone.
- **The standing**, one line: the three leaders, with the member's own
  place in the third's stead when it is further down. Net when everyone
  with a hole in has a handicap, gross otherwise.

**With no connection** the strokes can still be entered. The phone shows
them at once and sends them when the connection is back — **for as long as
the app stays open**. The app uses the Firebase JS SDK, which keeps what is
unsent in memory, not on the phone's storage: an app closed or put away by
the phone before the connection returns loses those strokes. The screen
says so in a band over the bottom bar («Сүлжээгүй байна. Оруулсан оноо
сүлжээ ормогц илгээгдэнэ. Тэр хүртэл аппаа бүү хаагаарай.»), counts what is
unsent across the app — so it still says it when the screen is left and
opened again — and does not let the round be ended or opened again until
the connection is back. A stroke the database refuses is put back as it
was, and the band says to enter it again. Keeping unsent strokes through a
closed app needs the native Firebase SDK (see «Not yet»).

Where it parts from V1's scorer:

- **The screen never steps on by itself.** It opens on the first hole the
  flight has not finished and then stays where the member is. V1's follows
  the round until its first tap, and until then a stroke entered on another
  phone can move the hole under a finger about to tap.
- **A hole is called by its number on the course**: a back nine's first
  hole is «10-р нүх», as on its card and its map. V1's scorer counts 1 to 9
  there. What is written is the same.
- **The handicap is only the one entered for the game.** With none entered
  V1 falls back to the member's index; here the player has no net and the
  figure is gross.
- **Ending the round is asked about first**, and then the card opens in the
  screen's place. V1 ends it at one tap and opens the game's board.
- **A tap is written at once.** V1 reads the hole from the database before
  each write, to learn what it held for the audit line; here that comes
  from the game the screen already shows.
- **The standing's gross order** is by how each card stands to par, so
  cards at different holes can be compared; V1's board orders gross by the
  strokes entered. The net order is V1's.
- **A handicap is typed strictly**: digits and nothing else. V1's prompt
  takes «12abc» as 12.
- **The flight's card stays on the nine a hand put it on** until the hole
  on the screen crosses to the other nine. V1's goes back to the hole's
  nine whenever its scorer is refreshed — at the next stroke, from any
  phone. With the phone asked to keep the screen still the card here does
  not slide by itself, where V1's always does. And pressing it opens the
  holes to step to, where V1's steps to the hole whose number is pressed in
  its head.
- **The hole's map is in a frame of the app's own** (since 2026-12-16; it
  opened in the in-app browser before), which says when the map did not
  open, keeps other sites' pages out and has a way on to the browser. V1's
  is a frame over the scorer. See «The hole's map in a frame», below.

Where it parts from the design (09):

- **The course is named in full** («Sky Resort Golf Club»), as the game
  records it; a long name is cut short and the flight is always whole.
- **The figure has a label in every case** («GROSS», «НИЙТ»), since not
  every player has a handicap; the design's players all do.
- **Not in the design**: the handicap sheet, the hole picker, the question
  before the round is ended, the band about the connection, «Үргэлжлүүлэх»
  on a finished round, and one «Scorecard» button on the last hole.
- **On a phone narrower than the design** (under 390 points) the row's gaps
  close up, and under 360 the stepper's buttons go from 48 to 44 points, so
  a name keeps its room. The standing takes a second line rather than cut
  a place off.
- **The larger buttons** proposed on the canvas (row 92, buttons 58) wait
  for the owner; the sizes are constants at the top of
  `src/score/parts.tsx`.

### The flight's card under the rows

`src/score/flight-card.tsx` draws the Scorecard's own table
(`src/play/scorecard-model`, `src/play/card-grid`), so the card here and
the card over the screen cannot differ. A game of nine holes has one nine,
and nothing slides. A game of eighteen has its two nines side by side on a
track as wide as the screen, a page a nine (since 2026-12-17; before that
the arrows swapped one nine for the other, and a finger did nothing):

- **A finger slides it** from one nine to the other, and it comes to rest
  on a nine, never between two. The buttons that open the holes stand
  inside the track, a nine each, so a swipe is a swipe and a tap is a tap.
- **The arrows step it**, and the arrow to the nine in sight is off.
- **The dots, the arrows and what a screen reader reads go by the track
  itself** — by where it is, whoever moved it: the nine that fills more of
  the screen is the one in sight (`src/score/card-pages.ts`, with tests).
  The nine out of sight is not read out, and a keyboard does not stop at
  it.
- **It opens on the nine of the hole on the screen**, put there as it is
  made and never seen sliding there.
- **It goes with the hole** when the hole on the screen crosses from one
  nine to the other — by «Дараагийн нүх», by the arrows in the head, or by
  the holes — and only then: a nine slid or stepped to by hand stays in
  sight while strokes are entered and holes of the same nine are stepped
  through.
- **Nothing slides by itself on a phone asked to keep the screen still**
  (Reduce Motion, or a screen reader on): the arrows and the hole then put
  the track on a nine at once. A finger slides it all the same.
- **A window that takes another width** — a tablet's split view — has its
  card made afresh, on the nine of the hole on the screen.
- **A tap on an iPhone's status bar** still takes the screen to its top:
  the track leaves that tap to the screen's own list.

### What the flight's card was tried on

On stand-in games, never the club's own: nothing was read from or
written to the real database. The model has 7 tests of its own among the
app's 1,244 — which nine a hole is on, and the nine in sight on a track
at rest, on its way (the nearer one), pulled past either end, of more
pages than two, and with nothing to tell. It was changed on purpose 49
times: 45 changes fail a test, and the 4 left make no difference, each
for a reason written beside it (a width under one point is no screen's;
with one page the first page comes out either way; the two ends of the
track held in the other order hold the same).

In a browser, in Mongolian and in English: 1,788 checks in Mongolian
and 1,595 in English, all met.

- **As the screen opens** (584 checks in each language): eleven games
  of eighteen holes, in stroke play and in the six other formats, at
  widths from 320 to 1,024 points, opened on a hole of the front nine
  and of the back — the track as wide as the screen and two nines long,
  at rest on the hole's nine from the first moment it is in the page
  (and asked nothing since but to stand there), each nine as wide as the
  screen, the hole on the screen underlined on its own nine alone, the
  dot lit and the arrow off for the nine in sight, the other nine
  neither read out nor stopped at by a keyboard — all of it said in the
  very drawing the track comes with; four games of nine holes, with no
  track and no arrows; and a game the member may not mark, with no card.
- **The arrows** (197): to the back nine and to the front, each pressed
  again when it is off, at two widths, and from a card opened on the
  back nine.
- **The hole and its nine** (379): stepped from the 8th to the 11th and
  back — the track is asked to the other nine as the hole crosses, and
  only then; a nine stepped or slid to by hand stays while a stroke is
  entered and holes of the same nine are stepped through; strokes that
  come from another phone, on the nine in sight and on the other; a hole
  of the other nine chosen in the holes' panel, the same hole chosen
  again, and the panel only looked at; a card of one nine pressed.
- **A finger** (227): the browser's own touch — a swipe sideways takes
  the card to the other nine and presses nothing, a slow drag let go
  short of the middle comes back and one let go past it goes on, a swipe
  up begun on the card moves the screen and not the card, a tap opens
  the holes; the track slid by the browser's own scroll at two widths;
  and what a phone says of its track, handed to the card as a phone says
  it — under the middle, at it, past it, pulled past either end, and a
  glide come to rest with nothing said on its way.
- **How the track is made** (182): what the card hands a phone's track
  — sideways, a page at a time, with no bar, its place said thirty times
  a second, the status bar's tap left to the screen, and where to stand
  told once and never again; the track put on its nine once more when
  its nines have their width, and not when their height changes; made
  afresh at another width, on the hole's nine, and kept at another
  height.
- **A keyboard** (26): a whole round of the page stops at the nine in
  sight, once, and at the arrow that is on; Enter on that arrow and on
  the card.
- **Sliding by itself** (193, in Mongolian): the build a browser draws
  always keeps the screen still, as a phone does for a screen reader, so
  these were run on a copy of it in which that one switch is replaced —
  the arrows and the hole ask the track to slide; a card opened on the
  back nine is put there at once all the same; with the phone asked to
  keep still nothing slides; and the browser's own slide, left to run,
  comes to rest on the nine asked for with the dots on it.

That the run can fail was tried with 89 faults planted in the app's code
one at a time — which nine a hole is on, which is in sight, how the
track is made and where it first stands, what it is handed, when it
follows the hole and whether it slides there, the arrows and the dots,
what is read out and where a keyboard stops, what a nine shows and
opens, a card of one nine, the width the screen hands over. Writing them
down showed four things the run did not try yet, added before any was
planted: what the card says of itself in the drawing its track comes
with, a nine in sight by hand when the nines' width is said again, a
card of one nine pressed, and the browser's own touch. The run then
catches 87, each first by a check that speaks of what was planted. The 2
left are the same on the page: the nine worked out from the hole's
number on the course in place of its number in the game (the same
number, in a game of eighteen holes), and an arrow that is off not
saying so in the word a phone reads (a browser's build says it of any
button that is off; that word is held by reading the code). With nothing
planted the run is met, in both languages and on the copy that slides.

The screens that were there before the step were set beside themselves
as the commit before draws them: 122 screens in each language, 1,771
checks — every word, every element with its attributes where it stands,
and the picture — the same, but for the step's own: on the 31 screens of
score entry with a card of two nines, each compared as it opens and
again with the other nine stepped to by its arrow, the track is taken
out and its nine in sight set in its place, after that nine was held to
stand where the commit before draws the card, as large; and on the 7
with a card of one nine, a plain piece the commit before kept around the
nine, exactly as large as it, is taken out. That comparison was put to
the test too: each build beside itself is the same (74 screens of score
entry and 1,056 checks in each language, for either build); with the
step's own left in, every one of those cards fails (all 69, while the 5
screens of score entry with no such card stay the same); and one dot of
a picture drawn off fails each of the 32 screens it was tried on, by its
picture alone.

One thing a browser does and no phone does was met on the way, and is
left as it is. When the holes' panel closes, a browser hands its
keyboard's place back to the nine that was pressed and brings that nine
back into sight: in a browser, after a hole of the other nine is chosen
in the panel, the card goes to that hole's nine and then back to the
nine that was pressed. The card is of one mind all the while — its dots,
its arrows and what it lets be read out are the nine in sight's, which
one scene holds — and the hole on the screen is the one chosen. A
finger on a phone leaves no such place behind, and the build a browser
draws is the checks' own, not something a member uses; the other scenes
take that habit from the browser.

What a browser cannot show, and what was held instead. A phone's track
is the phone's own code, not a browser's: how it glides and comes to
rest on a nine, how a swipe is told from a tap, and that it stands on
the back nine from the moment it is made — a phone's track is told where
to stand as it is made, a browser's cannot be told and is put there
before it is first drawn. For those the run holds what the card hands
the track, and the code of both phones' tracks (React Native 0.88.1) was
read for what it does with each. Nor does a browser know the tap on an
iPhone's status bar, a phone's Reduce Motion, or what VoiceOver and
TalkBack say.

Still to be seen on a phone, first: a game of eighteen holes opened with
the hole on the back nine (the 10th and on) — the card standing on that
nine at once, never on the front one and never seen sliding there; a
swipe sideways on the card, one nine at a swipe, at rest on a nine, with
nothing opened by it; a tap on the card after a swipe; a swipe up and
down begun on the card, which is to move the screen; the card going with
«Дараагийн нүх» from the 9th hole to the 10th; the same with Reduce
Motion on; the tap on the status bar on an iPhone; an Android phone
whose width is no whole number of points; and what VoiceOver and
TalkBack say of the card and of its arrows.

## Other formats' score entry (09b)

**It is real**, as score entry is (above): the strokes, and the two
writes below, go to the database V1 uses, for everyone in the game.

Match play, Skins, Stableford and Four-Ball are played a card a player, so
they are entered as stroke play is: the same screen, the same rows, the
same stepper, the same strokes written in the same place. Each format only
reads those strokes its own way, and that reading stands in a tile under
the flight's card, with its one-line standing along the bottom edge in
the place of stroke play's leaders. A scramble and a foursome play one
ball a team: see 09c below. There is no design screen for these
formats: the tile is drawn from 09's own pieces and 11's holes.

The rules are V1's, written out once in `packages/core/src/game-formats.js`
(which matches a flight's order makes and how each is settled, the
allowance, skins and its carry, Stableford's points), and the same calls
V1's scorer makes are made here. What the tile shows and what its two
presses write is worked out in `src/score/format-model.ts`, with tests.

- **Match play** («Матчууд»): the flight's order makes the matches,
  (1st v 2nd), (3rd v 4th), and an odd player out has none («матчгүй
  (зөвхөн цохилт)»). A match a frame: its two sides, how it stands («AS»,
  «Ганзориг 3 UP», «Тэмүүлэн 5 & 4», «Тэнцсэн»), how far it has gone
  («Thru 7», «dormie», «Дууссан»), the allowance («Ганзориг +5 цох.»,
  «Нет», «Гросс»), and its holes, nine to a row: a side's letter on its
  colour, a dash for halved, a dot after one set by hand. A hole the match
  waits on — a later one has a result and this one has none — has a dashed
  red frame and a line under the holes («5-р нүх дутуу — дүнг гараар
  тавина уу»).
- **Four-Ball** («Багууд»): the same order makes two teams of two, and
  each hole is the better net ball of each, off the lowest handicap of the
  four («Нет · HCP 9»). Fewer than four: the team with nobody to play and
  the player with no team are named, and why.
- **Skins**: each player's skins, the holes with the winner's initial (and
  how many skins it took when more than one), an arrow where a tie carried
  the skin on, and what is still riding («Дамжсан 1»). A skin waits for
  every card of the flight.
- **Stableford**: each player's points with the strokes their handicap
  gives over the card («+14»), and the leader's points a hole; on a course
  the app holds no par for, that there are no points to give.

The two writes, each where V1's scorer writes them (`src/data/scores.ts`):

| What | Where |
|---|---|
| A match's hole set by hand — a conceded hole, or one settled without strokes: the winning side's id, `h` for halved; «Авто» takes it away and the strokes decide again | `games/{id}/holeOverrides/{pair key}/{n}`, and a line `kind: 'override'` in `games/{id}/scoreAudit` |
| «⇄ Хос солих»: the flight's next split into matches, of the three a flight of four has | `games/{id}/pairing/{flight − 1}` |

A hole is set by pressing it on its match: a sheet offers the first side,
«Тэнцсэн», the other side and «Авто», with the way it is set now ticked.
Whoever may mark every player of a match may set its holes — the flight's
players, the organiser, admins and marshals; whoever may mark anyone in
the flight may change its split. A pair whose key the database could not
keep (a «/», «.», «#», «$», «[» or «]» in a player's id) is not written.

Where it parts from V1's scorer:

- **The handicap is only the one entered for the game**, here too: with
  none, V1 falls back to the member's index; here the player plays gross,
  and a match or skins with one such player is gross for all, by V1's own
  rule. A Stableford with nobody given one reads «Гросс»: V1's rule takes
  a missing handicap as 0 there and calls it net, with the same points.
- **A hole by its number on the course** on the match's holes, in its
  sheet and in the line about a hole the match waits on: a back nine's
  first is «10-р нүх». V1's counts 1 to 9 there; what is written is the
  same.
- **The chooser is a sheet** over the screen, not a row under the match.
- **Nobody's strokes are in the tile**: V1's also draws the flight's
  whole card and, once the round is ended, a report. Both are one press
  away, on the card («Scorecard»), which for these formats is still V1's.
- **The standing along the bottom edge** is the format's own: the matches,
  the skins, or the points with places (level on points, level in place).
  Stroke play's places by strokes would say something else.

## Scramble and foursome score entry (09c)

**It is real**, as score entry is (above): a team's strokes, and the two
writes of 09b, go to the database V1 uses, for everyone in the game.

A scramble and a foursome play one ball a team, so a team has one row and
one stepper, as in V1's scorer (`teamRowHTML`): the two names joined
(«Тэмүүлэн + Ганзориг», on two lines where they need them), the team's
handicap — the average of its two players', «HCP 11.5», and «HCP —» unless
both have one — its strokes so far and the figure it walks on. A player
with no team in the flight (the odd one of three) keeps a card of their
own on a row of their own, as in stroke play. The flight's order makes the
teams, (1st + 2nd), (3rd + 4th), and «⇄ Хос солих» makes other teams; a
team's ball is kept under its two players' pair key, so a split cycled
away and back finds its ball again. The teams' match stands in the tile
under the strip, as Four-Ball's does, with each team's ball under its
names («Нийт 30 (+1) · Нет −3»).

The rules are V1's, from `packages/core/src/game-formats.js`: the teams,
the average, the allowance (the higher team receives the difference,
rounded), the ball's line and the match. What the rows show and what a tap
writes is worked out in `src/score/score-model.ts` (`tapTeamScore`), the
teams in `src/score/format-model.ts` (`oneBallTeams`), with tests.

| What | Where |
|---|---|
| A hole of a team's ball | `games/{id}/teamScores/{team key}/holes/{n}`, and a line `kind: 'team'` in `games/{id}/scoreAudit` |

Whoever may mark both players of a team may mark its ball and set either
player's handicap. Pressing the team's name opens its two players, each
with their handicap, and pressing one opens it as on a player's row. A
team whose key the database could not keep is not written, as in 09b.

Where it parts from V1's scorer:

- **The handicap is only the one entered for the game**, here too: with
  none, V1 falls back to the member's index; here the team has no average
  and its match is gross.
- **A team's players' handicaps are a press away**, in a sheet, not two
  chips under the team's name: a chip is too small for a finger.
- **The figure beside a team** is V1's: net once its match gives it
  strokes, else gross. The team that plays off the lower average receives
  none and reads gross.

## A tournament's score entry (10)

**It is real.** There is no test system behind the app. A tap writes the
stroke to the tournament in the database V1 uses, and it is on V1's scorer,
on the tournament's boards — the app's and V1's — and on the player's card
at once, for everyone who follows the tournament. **Never try the screen
on a tournament that is being played.** The app makes no tournament and
deletes none: to try the screen, an admin makes a tournament for the trial
on V1's site, with a field of test players, and deletes it there
afterwards.

`/tournament-score/[id]?round=n&gid=…` — a round and one of its flights, or
`&pid=…` for one card — stands over the tabs with no bottom bar, as a
game's score entry does. It opens from «Оноо оруулах» wherever a
stroke-play tournament's pages have it: under «Таны байр» and on
«Хуваарь», for the member's own flight once its tee time has come; on a
flight of the draw, of «Флайтууд» and on the flight's own page, for the
flight's players and the officials; and under a player's card. A card
leads to the flight it stands in that round, and is entered on its own in
a round that is not drawn for it. «SCORECARD» opens the flight's page over
the screen (`/tournament-flight/[id]`) and a line of that page's totals the
player's card (`/tournament-card/[id]`), which is also where «SCORECARD»
leads from a card entered on its own: the pages of the «Тоглох» tab, over
the tabs here, so that «back» leads to the hole being entered.

The rules are those of V1's two pages — a flight's scorer, and the page of
one card — written out once in `packages/core/src/tournament-score.js` and
held to what those pages do by `scripts/test-tournament-score.mjs`, which
runs them beside the file:

- **Who marks whom**: a player marks their own card; in a round that is
  drawn a flight marks all its cards, as on paper; an admin and a marshal
  mark anyone's. A team that plays one ball has one card, and its flight
  marks it.
- **The stepper**, the game scorer's: the first «+» on an empty hole puts
  the hole's par (4 on a course with no card), each tap after that is one
  stroke, «−» at one stroke empties the hole, and nothing goes past 15.
- **The holes in the order the flight plays them**: from the hole the draw
  starts it on, round the course to the one before it.
- **The hole the screen opens on**: the first, in that order, that a card
  still being played has empty.
- **Each card's place**, live: where the tournament's board has it this
  moment, with the board's total.
- **A Four-Ball**: each player's own ball is entered, and the pair's better
  ball is worked out from the two.
- **Two teams in a flight**, in a tournament whose teams play matches, are
  read as a match as well.

What the screen shows and what a tap writes is worked out in
`src/score/tournament-score-model.ts`, with tests.

What is written, each where V1 writes it (`src/data/tournament-scores.ts`,
`src/data/device.ts`):

| What | Where |
|---|---|
| A hole's strokes | `tournaments/{id}/sp/scores/{card}/{round}/{hole}` |
| A line for every change (when, who, the card, the round, the hole, the strokes), once the stroke is in | `tournaments/{id}/sp/audit` |
| When the tournament was last changed, from an admin's phone | `tournaments/{id}/updatedAt` |
| The phone in the club's list of devices | `mpDevices/{uid}`, the uid of the member's sign-in |

And nothing else. V1's scorer also turns a finished card into a record
under `rounds/` — for a member with a GHIN® number, where the tournament's
tee has a rating and a slope — and works its own index out again from
those. This app works out no handicap (`docs/handicap-terms.md`) and writes
none of that, so **a round entered here does not move V1's index**, as a
game's entered in the app does not (the owner's decision of 2026-12-07).
`test/no-own-handicap.test.ts` fails if a source here names those records.

**The phone in the club's list of devices.** The database takes a
tournament's strokes from a phone that list holds, so the app lists the
phone for the member who is signed in, the way V1's site lists a browser:
it reads the entry kept under the member's sign-in and, where that does
not stand, writes one — `{ role, userId, name, at }`, the role being what
the member is in the app: a player, a scorer for a marshal, an admin. When
an entry stands is V1's rule (`packages/core/src/device-access.js`, held
to V1's lines by `scripts/test-device-register.mjs`); the steps around it
are `src/data/listed-device.ts`, with tests. **This write is real too.**
V1's site lists every signed-in browser, on every page. The app lists the
phone where it is needed: when the page of a tournament scored in stroke
play is opened by a member who plays in it, or by an admin or a marshal —
so that the list has the phone before the first hole is entered, out on
the course — and when score entry opens. A good answer is kept on the
phone: a member who was listed yesterday marks a card today before the
phone finds the network.

The steppers work once the phone is known to be listed, and not before:

- **Listed** — now, or when it was last asked and there is no connection
  to ask again: the steppers work.
- **Being asked**: they wait. An asking that lasts says so («Энэ утасны
  бүртгэлийг шалгаж байна…»).
- **Refused**: «Сервер энэ төхөөрөмжийн бүртгэлийг татгалзлаа», with
  «Дахин бүртгэх».
- **Not asked, for want of a connection, on a phone that keeps no earlier
  answer**: «Сүлжээгүй байна. Энэ утаснаас тэмцээний оноо анх оруулахад
  сүлжээ хэрэгтэй. Сүлжээ ормогц дахин оролдоно уу.», with «Дахин
  оролдох». It is asked again by itself when the connection comes back.
- **A stroke the database refuses all the same** is put back as it was and
  said, as in a game's score entry. What the phone took its place in the
  list to be is dropped and asked anew; the stroke is the member's to
  enter again.

From the top:

- **The head**, navy: the tournament — a long name is cut short — then the
  round, in a tournament of more than one, and the flight, always whole
  («ХАВРЫН ЦОМ · R2 · 5-Р ФЛАЙТ»); how far round the flight's own order of
  holes it is («13 / 18»); and the hole between the arrows to the holes
  before and after it in that order, with its par and stroke index; under
  it «НҮХНИЙ ЗУРАГ · 2D · 3D», as in a game's score entry
  (`src/score/hole-map.tsx`), where the tournament's course — its `course`,
  or else its `venue` — has a map (`tnCourseMapUrl`).
- **The band**: the tee time and the hole the flight starts from («TEE TIME
  08:10 · 1-Р НҮХНЭЭС»), and for eight hours from its off how long it has
  been out («2:50»).
- **A row a card**: the name — a team's with its members under it — «ТА»
  on the member's own card or their team's ball, and the status of one who
  left («WD»); under it the card's place with the board's total («T5 −1»),
  a cup on the place that heads the board, and how far round the card is
  («12/18», «F»). Then «−», the hole's strokes with the card's mark around
  them — a dot for a hole not entered — «+», and the round so far: against
  par («R2 −2»; «НИЙТ» in a tournament of one round), in points in a
  Stableford tournament, in strokes on a course with no par for each hole.
  A place that has just moved says by how much, for four seconds («↑2»).
  The name's side of the row brings up the board.
- **«БАГИЙН САЙН БӨМБӨГ»**, in a Four-Ball, under the players' rows: each
  pair's better ball so far — gross, net and how far («−2 · Net −6 ·
  9/18») — with its place.
- **The match**, where the flight's two teams play one: who is up and by
  how much («Тэмүүлэн / Билгүүн 1 UP»; «AS» all square), then how far it
  has got and what it is played off («THRU 9 · Тэмүүлэн / Билгүүн +8
  цох.»).
- **«Нүхнүүд»**: a square a hole in the order the flight plays them, the
  finished ones filled, the one on the screen outlined, and «ДУУССАН» once
  every card is in. Pressing it opens the holes larger, to step to any.
- **«✓ Хадгалагдсан»**, or that the strokes are on their way; and beside
  it who marks («Маркер: флайтын гишүүд», «Маркер: тоглогч өөрөө») — or,
  once every card is in, **«Раундын дүн»**, which brings up the round's
  summary: each card's score, how it stands to par and its place, and the
  way to the board. It writes nothing.
- **The bottom bar**: «SCORECARD» and «Дараагийн нүх»; on the last hole of
  the flight's round, «SCORECARD» alone.
- **«САМБАР»**, along the bottom edge: the three leaders of the board the
  flight stands on. Pressing it brings up the whole board — a table a
  division, in a tournament run in divisions — with the flight's own lines
  tinted and marked «Энэ флайт». A table is drawn a hundred lines at a
  time, which is the whole of a field the course holds; one longer than
  that ends in «Цааш үзэх (n)», which brings a hundred more.

A member with nothing to mark there — a flight that is not theirs, a card
that is somebody else's — is told so («Танд энэ флайтын оноо оруулах эрх
алга.», «Танд энэ картын оноо оруулах эрх алга.») and offered the card to
read. A flight the draw no longer has, or one with no card left in it,
reads «Флайт олдсонгүй»; a key that is nobody's card «Карт олдсонгүй»; and
an address that names no tournament, no round, or neither a flight nor a
card asks the database nothing and reads «Тэмцээн олдсонгүй». A flight's
key and a card's are only ever compared with the keys the record has, so
whatever key a record keeps a card under, the card can be entered — one
that an address of V1's cannot carry as well, which had no «Оноо оруулах»
while the button led to V1's page.

**With no connection** the strokes can still be entered from a phone the
list is known to hold, as in a game's score entry: the phone shows them at
once and sends them when the connection is back — **for as long as the
app stays open** — and the same band says so. A phone that was never
listed needs a connection the first time.

Where it parts from V1's pages:

- **The screen never steps on by itself.** It opens on the hole the flight
  is on and then stays where the member is. V1's flight scorer follows the
  flight until its first tap, and until then a stroke entered on another
  phone can move the hole under a finger about to tap.
- **A hole is stepped, never typed**, on a card on its own as well. V1's
  page of one card takes a typed figure, up to 19. Nothing past 15 is
  entered from here, and a hole that holds more is only ever stepped down.
- **The holes are stepped through in the order the flight plays them**: a
  flight that starts on the 10th goes from 10 round to 9, and «5 / 18»
  counts along that. V1 steps from 1 to 18 whatever the start, and stops
  at both ends.
- **A flight does not wait for a player who has left the tournament**: the
  hole it is on, «ДУУССАН» and the round's summary are read from the cards
  still being played, as on «Флайтууд».
- **Strokes are entered only on a card that is somebody's**: a player's
  own ball, or a team's one ball. A member of a team that plays one ball
  has no card of their own, so before the round is drawn they have no
  «Оноо оруулах»: an official marks the team's card till then. V1 opens
  that member a card of their own, which no board reads.
- **The row's figure is the round so far, and the place carries the
  board's total**; V1 writes one line, «+2 · 12/18», and the place.
- **A cup marks the place that heads the board, and the first three are
  not set apart**, as V1's places are.
- **The leaders stand along the bottom edge**; V1 has a button for the
  board, and no line. The whole board comes up as V1's sheet does, but a
  hundred lines of a table at a time, and it does not move to the flight's
  own lines by itself.
- **«Раундын дүн» stands where V1 has «✓ Дуусгах»**. Both only bring up
  the round's summary; here one who left the tournament is marked in it.
- **Before a match's first hole** its second line says only what it is
  played off; V1 writes «THRU 0».
- **When the tournament was last changed is written from an admin's phone
  only.** V1 asks it of the database from every browser, and lets the
  refusal pass.
- **The steppers wait until the phone is known to be listed.** V1 lets the
  tap go, and says so if the database refuses it.

Kept from V1 as it is: who marks whom; a card is never locked — whoever
may mark it can change a hole after the round is in; and what a tap
writes, and where.

Where it parts from the design (10):

- **Names are written as the record holds them**, and a record holds full
  names and teams called by two of them. A name that does not fit beside
  the stepper takes a second line before it is cut, and so does the line
  of a team's members; «ТА» and a status stand under the name where they
  have no room beside it. The leaders along the edge are named as the
  board names them («1 Б. Ганзориг −6»); the design writes «1 Ганзориг
  −6».
- **The figure says what it is where it is not a round of several**:
  «НИЙТ», «ОНОО», «GROSS». The design's tournament has two rounds, and
  «R2».
- **Not in the design**: a card entered on its own; a team's row with its
  members; a Four-Ball's pairs and the match of two teams; the cup on the
  place that heads the board; the hole picker, the whole board and the
  round's summary; what is said of the phone's listing and of the
  connection; «ДУУССАН»; and one «SCORECARD» button on the last hole.
- **On a phone narrower than the design** (under 390 points) the row's
  gaps close up and the hole's strokes and the figure stand in less room,
  under 360 the stepper's buttons go from 48 to 44 points, and the hole's
  name is drawn smaller. The line with the place stays one line whatever
  comes: for the seconds a place's move shows, how far round the card is
  gives way where there is no room for both. The leaders take another line
  rather than cut a place off.

Not in it: a typed figure; locking a card, or a marker's
confirmation of it; turning a finished round into a record for V1's index;
the sheet to print, which opens from a flight's page and from a card (the
app's own since 2026-12-14). A match-play tournament's holes are entered on their own
screen (11, below).

Checked in a browser only, with stand-in data, the database's part played
by a stand-in that keeps what is written to it: fifteen tournaments. Seven
made for this — the design's own, its fifth flight on the 13th of the
second round; a flight off the 10th under a long name; two teams of a
Foursomes flight, and two Four-Ball pairs, that play a match; a round that
is not drawn, entered a card at a time; a flight one stroke from the end
of its round; a field of a hundred and thirty — and eight of the earlier
ones: Scramble teams, Four-Ball pairs, Stableford, a course with no pars,
players withdrawn and disqualified with a flight that has neither a number
nor a time, divisions, a tournament that is over, and cards kept under
keys a hand wrote (a space, «&=?», «%», Cyrillic letters, quotes). At 390,
360 and 320 points wide in both languages, as a player of the flight, a
member who is not in it and an admin. With them: a stroke entered, taken
back and entered twice, and what each writes; a stroke that the database
refuses, one that fails, one that is slow, and one entered with no
connection; a stroke coming in from another phone, and the place it
moves; the holes stepped forward, back and round the end of the flight's
order, and chosen from the picker; the last stroke of a round, and the
round's summary; the whole board, in divisions, and «Цааш үзэх» to the
end of the field of a hundred and thirty; the phone's listing slow,
refused, refused once and asked again, not to be had for want of a
connection, and kept from the day before; a flight, a card and a
tournament that are not there, an address that names no round, and a
database that never answers; «Оноо оруулах» pressed under «Таны байр»
before the tee time and after it, on «Хуваарь» as the member and as an
admin, on «Флайтууд», on a flight's page and under a card, for a round
being played and one that is over, and under each card kept under a
hand-written key; «SCORECARD» from a flight and from a card on its own,
what the pages it opens lead to, and the way back to the hole; whom a
tournament's page lists the phone for — a player and an admin, and not a
member outside the field, nor then a player of a match-play cup, whom the
page lists since 11; and what a
screen reader is given on the screen, the hole picker and the board. The
screens this step did not set out to change — the tournaments' pages,
flights, cards and results, the lists, a match's page, the scorecard and a
game's score entry — were pictured before and after, 602 pictures: 515 are
the same, and the 87 that differ are the rows this step changed (a
flight's link on «Хуваарь» and «Флайтууд», the sheet to print on a
flight's page, «Оноо оруулах» under a card kept under a hand-written key,
and none for a member of a one-ball team before the draw) but for one with
a few pixels of a letter's edge. With the step's last change in, score
entry was pictured again — 229 pictures, the same but for a spinner caught
at another turn in 11 — and so were 406 of the screens around it, the
same. The rule and this screen's model then went through the records with
one place wrong that the other tournament pages are handed: eleven
stand-in tournaments, each place in turn holding what it should not, read
as a player, a member outside the field and an admin — 424,215 readings,
none of which stopped or ran without an end. That pass is what found an
official's «Хуваарь» reading the whole draw again for every flight; a
flight's door reads the one flight now. Still to be seen on a phone,
first: a stroke entered on a tournament made for the trial, and that V1's
scorer and board show it; the phone taking its place in the club's list,
and the steppers waiting for it on a slow connection; strokes entered with
no signal and sent when it is back; the steppers under a thumb at 320
points, and the row with the phone's type set larger; the sheets over the
screen and the phone's back gesture on each; «SCORECARD» opening over the
screen and coming back to the same hole.

## A match's score entry (11)

**It is real.** There is no test system behind the app. A key writes the
hole to the tournament in the database V1 uses, and it is on V1's scorer,
on the Match Center — the app's and V1's — and on the match's own page at
once, for everyone who follows the tournament. **And the hole that decides
a match has its result sent out**: the server tells every member who asked
for that tournament's notices. **Never try the screen on a tournament that
is being played.** The app makes no tournament and deletes none: to try
the screen, an admin makes a cup for the trial on V1's site, with players
made for it, and deletes it there afterwards.

`/match-score/[id]?mid=…` — a tournament and one of its matches — stands
over the tabs with no bottom bar, as the other score entries do. It opens
from «Оноо оруулах» wherever a match-play tournament's pages have it: on
the member's own line over the Match Center and on «Хуваарь», for the
member's next match once its tee time has come; and on a match's own page,
for whoever may enter that match's holes. Until this step those buttons
led to V1's scorer.

The rules are those of V1's scorer (`src/matchplay-score.js`) and of the
lines of V1's store it writes through, written out once in
`packages/core/src/match-score.js`, apart from any screen. They are held
to what V1 does by `scripts/test-match-score.mjs`, which runs V1's page
and V1's store as they are — the store over a database kept in the test's
own process (`scripts/stand-in-firebase.mjs`), so that a tap goes all the
way through V1's own lines and nothing leaves the process — and compares
what the page drew and what the tap left in the record with what the
shared file says:

- **Who enters a match's holes**: its players, a scorer the match was given
  to, an admin and a marshal.
- **From when**: a player and a scorer wait for the match's tee time; an
  admin and a marshal never wait.
- **The hole the match is on** is the next one to play, and nothing past it
  is entered. A playoff goes round its own few holes, and past them grows
  by a hole at a time.
- **A tap on one of the three results** writes the hole — the side that
  took it, or that it was halved — and with it who entered it.
- **A hole somebody else entered is not written over.** A tap on it files a
  request for that member's consent, and the request waits on the hole
  until the member who entered it, an admin or a marshal approves or
  refuses it — never the one who asked. An admin and a marshal change any
  hole at once, and so does whoever may enter the match where the hole
  names nobody.
- **«Undo»** takes away the last hole counted, and only ever that one — or
  asks to, where somebody else entered it.
- **A match is stopped for a while, and taken up again**, by whoever may
  enter its holes, until it is decided.
- **A decided match is still corrected** by whoever has it open: its holes
  open as before, and the last one can be taken away.

What the screen shows and what a press writes is worked out in
`src/score/match-score-model.ts`, with tests.

What is written, each where V1 writes it (`src/data/match-scores.ts`,
`src/data/device.ts`):

| What | Where |
|---|---|
| A hole's result — `a`, `b`, or `h` for a halved one — and who entered it | `tournaments/{id}/mp/matches/{match}/holes/{hole}`, `…/holeMeta/{hole}` |
| A change asked of whoever entered a hole: what is asked, who asks, when | `tournaments/{id}/mp/matches/{match}/pending/{hole}` |
| A match stopped for a while | `tournaments/{id}/mp/matches/{match}/stateOverride` |
| A line for every step (when, who, the match, the hole, what was done), once the step is in | `tournaments/{id}/mp/audit` |
| When the tournament was last changed, from an admin's phone | `tournaments/{id}/updatedAt` |
| The phone in the club's list of devices | `mpDevices/{uid}`, the uid of the member's sign-in |

And nothing else. The places of one step go in one write — a hole with who
entered it, an approval with the request it answers — together, or not at
all. The line for the log follows it, and nothing waits on that line.

**The phone in the club's list of devices.** The database takes a match's
holes from a phone that list holds, as it does a tournament's strokes, and
the app lists the phone the same way («A tournament's score entry» above).
The page of a match-play tournament asks for it now as well, when it is
opened by a member who may come to enter a match there — a player some
match fields, a scorer some match was given to, an admin, a marshal — and
score entry asks again when it opens. The keys wait until the phone is
known to be listed, and say the same things meanwhile: that it is being
asked, that it was refused, with «Дахин бүртгэх», or that it cannot be
asked for want of a connection. A step the database refuses all the same
is put back as it was and said («Хадгалж чадсангүй. Оноогоо шалгаад дахин
оруулна уу.»); it is not sent again by itself.

**One step at a time.** Until the database has answered a step, the keys,
«undo», the stop and a band's buttons take no other. And when what they
act on changes — a hole comes in from another phone, the member's own tap
moves the match on to its next hole, a request is answered elsewhere —
they rest for eight tenths of a second (`src/score/use-rest.ts`): a finger
already on its way does not land on what has just taken their place, and a
tap that follows another at once is not taken for the next hole. Every
press names what it was made on — the hole, the request as its band showed
it, which way a stop goes — and is worked out from the tournament as the
database last gave it, so one made on what is no longer there writes
nothing.

From the top:

- **The head**, navy: the tournament — a long name is cut short — and the
  match, always whole («M CUP 2026 · 7-Р МАТЧ», «… · PLAYOFF»); how far
  through the match's own holes it is («12 / 18»), and in a decided match
  how far it got; the hole, large («12-Р НҮХ»: the hole of the course it
  is played on; «ДУУССАН» for a decided match with no hole opened); and
  under it the format, the tee time, the par and the stroke index
  («FOUR-BALL · 13:00 · ПАР 5 · SI 2»). Past a playoff's own holes the
  count gives way to «2-Р НЭМЭЛТ НҮХ» among those facts. Under them
  «НҮХНИЙ ЗУРАГ · 2D · 3D», opening the hole of the course (a playoff's
  extra hole too), where the course has a map; none in a decided match with
  no hole opened.
- **The two sides, and between them how the match stands**, drawn by the
  piece that draws them on the match's own page
  (`src/play/match-standing.tsx`): in a cup the team over its players,
  «ТА» at the member's own name, the team that is up over the standing
  («2 UP», «AS»), and under it «THRU 11», «DORMIE», «SUDDEN DEATH». In
  singles played off handicap each side's handicap stands under the name,
  with the strokes the one receives («HCP 15 · +7 цох.»).
- **A band a change that waits**, on yellow: who asks («Засварын хүсэлт ·
  Номин»; «… · Та» on the reader's own) and what for («9-р нүх: ТЭНЦСЭН →
  WELLCOM»; «… → арилгах» for a hole to take away). Whoever may answer it
  has «Зөвшөөрөх» and a cross for «Татгалзах»; where the match has moved
  on and the change can no longer be entered, «Татгалзах» alone, under
  «Матч өөрчлөгдсөн тул одоо зөвшөөрөх боломжгүй.»; the member who asked
  has «Зөвшөөрөл хүлээж байна» and «Буцааж авах»; everybody else reads
  «Хүлээгдэж байна». The words are never cut: a long name takes another
  line, and the band grows.
- **«Нүхнүүд»**: the holes nine to a row, as on the match's page — the
  number of the hole of the course, «+» before one past the match's own,
  and the mark of the side that took it: the team's letter on the side's
  own tone, a dash for a halved hole. The hole on the screen is outlined.
  A hole with a change waiting has a dashed red frame and a clock beside
  its result; in a match played off handicap a dot after the number says a
  stroke falls on that hole. What the marks mean stands beside the
  heading. Pressing the holes brings them up larger («Нүх сонгох»): a hole
  that is in is opened to correct it, the next one to play to enter it,
  and the holes after that are faint and wait their turn.
- **The keys**, held at the bottom edge: «12-р нүх · хэн хожсон бэ?» — on
  a hole stepped back to «9-р нүх · засаж байна», with «Одоогийн нүх рүү»
  to go back — and «ТҮР ЗОГССОН» beside it while the match is stopped;
  then the first side, «ТЭНЦСЭН» and the second side, a hundred points
  high. The result the hole holds is ticked. In a match played off
  handicap the key of the side a stroke falls to says so («+1 цох.»).
  Where somebody else entered the hole, a line over the keys says what a
  tap will do («Энэ нүхийг өөр гишүүн оруулсан. Таны өөрчлөлт түүний
  зөвшөөрлийг хүлээнэ.»). After a key the screen is back on the hole being
  played.
- **«Сүүлийн нүхийг буцаах»**, and **«Түр зогсоох»** or **«Үргэлжлүүлэх»**.
- **«✓ Хадгалагдсан»**, or that the step is on its way; and beside it who
  marks («Маркер: матчийн тоглогчид»).
- **«САМБАР»**, along the bottom edge: a cup's score and how many matches
  are out («ALTAI 3.5 – 2.5 WELLCOM · 5 матч шууд»); in a draw of singles
  the matches alone. Pressing it brings up the tournament's other matches,
  on the shelves the Match Center has — on the course, stopped, still to
  tee off, decided — each a row to read. Nothing there leads away from the
  hole being entered.

A member who may not enter the match is told so («Танд энэ матчийн оноо
оруулах эрх алга.»). A player or a scorer who comes before the tee time
sees the two sides with the tee time between them and when the holes open
(«Матч эхлээгүй байна. Оноо оруулах 08:00-д нээгдэнэ.», with the day where
it is another day); they open on the minute, with no reload. Once the match
is decided the keys give way to «Матч дууссан. Засах бол дээрх нүхнүүдээс
сонгоно уу.», and «Сүүлийн нүхийг буцаах» stays. A match the tournament no
longer has — the draw was made again, or the address is an old one — reads
«Матч олдсонгүй», and so does the address of a tournament that is not
match play. A tournament that is not there reads «Тэмцээн олдсонгүй», and
so does an address that names no tournament or no match, which asks the
database nothing. A match's key is only ever compared with the keys the
record has, so the screen opens for a match kept under any key the
database allows — one that an address of V1's cannot carry as well, which
had no «Оноо оруулах» while the button led to V1's page.

**With no connection** the phone shows a step at once and sends it when
the connection is back — **for as long as the app stays open** — and takes
no other step until then («Сүлжээгүй байна. Оруулсан оноо сүлжээ ормогц
илгээгдэнэ, тэр хүртэл дараагийнхыг оруулах боломжгүй. Аппаа бүү
хаагаарай.»). The phone shows the match as it last knew it, and a row of
steps made on that could write over what the others have entered
meanwhile. A phone that was never listed needs a connection the first
time.

Where it parts from V1's page. The first ten are the shared rules' own
(the head of `packages/core/src/match-score.js`), each with a test that
shows what V1 does there:

- **A tap names the hole it is for** — the one its screen showed — and is
  taken only while that hole is still one to enter. V1 works the hole out
  again when the tap lands: a tap that lands as another phone's entry
  arrives marks the hole after.
- **So do the other presses name what they were made on**: «undo» the hole
  it takes away, an answer or a taking back the request as it then stood,
  a stop or a start which of the two. V1 reads each off the match when the
  press lands: an «undo» that lands after another phone's takes a second
  hole away, and an approval meant for one request passes the one that has
  just taken its place.
- **A tap that would change nothing writes nothing**: the result the hole
  already holds, the request the member already has waiting. V1 writes it
  again — and on a hole somebody else entered it files a request that
  changes no result.
- **A hole is opened only as far as the match goes**: up to the next hole
  to play, and in a decided match up to the last hole counted. V1 keeps
  the hole a scorer stepped back to whatever becomes of the match
  meanwhile, and opens the hole after a decided match's last.
- **A request is approved only where its change could be entered now**: a
  result on a hole no further than the next to play, and a hole taken away
  only while it is the last one counted. V1 approves any — and a hole
  taken out of the middle of a match leaves every hole after it
  uncounted.
- **Whoever asked for a change can take the request back.** V1 has no way
  to.
- **A request is its member's own only where there is a member.** V1
  reads one that names nobody as the own request of a reader who is
  nobody.
- **What a record holds that it should not is read past**
  (`packages/core/src/match-record.js`): a request that asks for nothing a
  hole can hold is no request.
- **Only a match-play tournament's match is entered.** V1's page opens
  the match of any record that has one under the key in its address.
- **What a step writes goes in together.** V1 writes each place on its
  own, one after another.
- **The keys rest after what they act on has changed**, and no step is
  taken while one waits, with no connection as well. V1 takes no second
  tap while its write waits, and has no rest.
- **The head's time is the match's own tee time**, and its session's start
  only where it has none: the tee time is what the holes wait for. V1
  writes the session's start.
- **A hole with a change waiting keeps its result on the strip**, beside
  the clock. V1 writes the clock in the result's place.
- **The holes are marked with the two teams' own letters**, as on the
  match's page; V1 writes «A» and «W» whatever the teams are called.
- **The handicaps stand under the sides' names**, and a stroke on the key
  of the side it falls to; V1 has a line for each.
- **The cup's score stands along the bottom edge**, with the other matches
  behind it; V1 has the score over the page, and no list.
- **When the tournament was last changed is written from an admin's phone
  only**, as in a tournament's score entry.
- **The keys wait until the phone is known to be listed.** V1 lets the tap
  go, and says so if the database refuses it.

Kept from V1 as it is: who enters a match's holes and from when; whose
consent a change asks, and who may answer; a match that is stopped still
takes holes; a decided match is corrected by whoever has it open, and no
button leads into one; and what each step writes, and where.

Where it parts from the design (11):

- **«САМБАР» stands along the edge**, as on a tournament's score entry,
  where the design writes «M CUP»: a draw of singles has no cup. The match
  is «7-Р МАТЧ» for the design's «MATCH №7», as on the Match Center.
- **A hole with a change waiting keeps its result**; the design draws the
  clock alone.
- **«ТА» stands at the member's own name** between the two sides.
- **Names are written as the record holds them.** A side's name of more
  than nine letters is set a size down on its key and goes on to a second
  line, and the other side's with it, so that the two keys are set alike.
- **Not in the design**: a request seen by the member who asked, with
  «Буцааж авах», and by those who can only read it; one that can only be
  refused; a hole stepped back to, with the hint and the way back; a match
  stopped for a while; a decided match; the wait for the tee time; the
  handicaps and the strokes of singles; a playoff's extra holes; the hole
  picker and the other matches; what is said of the phone's listing and of
  the connection.
- **On a phone narrower than the design** (under 390 points) the hole's
  name is drawn smaller and the holes' cells narrower; under 360 the keys'
  type steps down, and in a draw of singles a side's mark stands over the
  player's name.

Not in it: a way into a decided match, which V1 has not
either; asking an admin to list a phone that could not list itself, which
V1's scorer offers («Эрх хүсэх»); giving a match to a scorer, and the
draw, which are the admin's pages.

Checked in a browser only, with stand-in data, the database's part played
by a stand-in that keeps what is written to it: thirteen tournaments. Ten
made for this — the design's own, its seventh match on the 12th with a
change waiting on the 9th; the same with nothing waiting; with three
requests at once, one of them past approving; stopped for a while;
dormie; one hole from the end and all square; two teams under short names
of ten letters, in a tournament with a long name; a draw of singles played
off handicap; singles under the longest names, on a course the app has no
card for; a playoff on the second of its extra holes — two of the Match
Center's, and a stroke-play tournament. At 390, 360 and 320 points wide in
both languages, as a player of each side, a scorer the match was given to,
an admin, a marshal and a member outside it: sixty states a width. With
them: each of the three keys, and what it writes; a hole stepped back to,
corrected as the member who entered it and asked for as another; a request
approved, refused and taken back; «undo» as the member who entered the
hole and as another; a match stopped and taken up again; the hole that
decides a match, and a decided match with one of its holes opened; the
wait for the tee time on the day and on the day before, and the holes
opening on the minute; the playoff's holes and its picker; the other
matches; the phone's listing slow, refused, refused once and asked again,
not to be had for want of a connection, and kept from the day before; a
step that the database refuses, one that fails, one that is slow, one made
with no connection, and a hole coming in from another phone; a match, a
tournament and an address that are not there, a stroke-play tournament's
address, and a database that never answers. The rest and the one step at a
time were checked by a script with the page's clock held still: a press
inside the eight tenths of a second after another phone's hole, or after
the member's own, writes nothing, and one after it writes the next hole;
with a slow database and with no connection a second press writes nothing
until the first is answered; a refused step is put back, and can be
entered again. The ways in were pressed: «Оноо оруулах» over the Match
Center, on «Хуваарь» and on a match's page — as a player, a scorer and an
admin — opens the screen, and «back» leads to the page it was pressed on;
a button that waits for the tee time does nothing, and opens on the
minute; a member outside the match has none. The screens this step did
not set out to change — the Match Center with its «Хуваарь», «Мэдээлэл»
and a match's page, the board tournaments' pages with their flights, cards
and results, the lists, the home, a game's page and its score entry, the
notices, the club hub and Account, and a tournament's score entry — were
pictured before and after, 640 pictures: 568 are the same, 68 differ by
the line round the pale side's mark on a match's page, which this step
drew, and four by a spinner caught at another turn. What those pages said
and wrote was the same but for the phone's listing, which a match-play
tournament's page asks for now — for a player of a match and an admin, and
not for a member outside the matches. With the step's last change in, the
sixty states were pictured again at 390 points: 59 the same, and one with
a spinner caught at another turn. The rule and this screen's model then
went through the records with one place wrong that the other tournament
pages are handed: eleven stand-in tournaments, each place in turn holding
what it should not, read as a player, a member outside the field and an
admin — 435,765 readings, none of which stopped or ran without an end;
the slow ones were the records made up with three thousand entries in
one place. Still to be seen on a phone,
first: a hole entered on a cup made for the trial, and that V1's scorer
and Match Center show it; two phones entering the same match; the phone
taking its place in the club's list as a match's player; the keys under a
thumb at 320 points, and with the phone's type set larger; the rest, as
it feels under a finger; a step made with no signal and sent when it is
back; the two sheets over the screen and the phone's back gesture on each.

## The game's page without «ТА», the map from the game's tee (04, 09)

Since 2026-12-20 (steps 63 and 65 of the owner's feedback of that day).

- **«ТА» is gone from a game's page** ("game dotor TA geh hereggui"): the
  member's own row, in a flight and on the waiting list, is told by its
  navy initials (and in a flight by the bolder name) alone. A screen
  reader still hears «…, Та» after the name. The flight's «ТАНЫХ» stays,
  and so does «ТА» on the tournaments' pages: only a game was named.
- **The map measures from the game's tee** ("tee ground songoson ni map
  deer sync hiigdeegvi"): «2D» and «3D» on a game's score entry add
  `&tee=<colour>` to the map's address — the tee the game was set up on
  (`game.course.tee`), as the map names its tees: black, blue, white,
  yellow, red (a women's rating of a colour and the men's Red stand on the
  same box; the list's Gold is the map's yellow, the owner's word of
  2026-12-20). A tee with no colour, or none: no `&tee`. `packages/core`
  `courseMapTee`, `withMapTee` (V1's frame does not ask for it). The map
  reads it from v33 (golfup-course-map PR #24: this visit only, the
  member's saved choice kept); until the owner publishes that version,
  the live map ignores it. A tournament's and a match's map have no tee
  of the game's to say.

## The hole's map in a frame (09, 10, 11)

«2D» and «3D» under a hole's name — on a game's score entry, a
tournament's and a match's — open the hole on the course's map **inside the
app** since 2026-12-16. Before, the map opened in the phone's in-app
browser: the member left the round's screen for it, and the browser's own
bars took part of the map's room. The map itself is not the app's: it is
the page at `course.ubgolf.club` (`docs/course-map.md`), with its own hole
picker, its 2D/3D switch, its distances and the admin's switches. The app
gives it a frame, and keeps the frame to it.

| | |
|---|---|
| `src/score/hole-map.tsx` | The row «НҮХНИЙ ЗУРАГ · 2D · 3D»: a press hands the hole's address to the screen. |
| `src/score/hole-map-frame.tsx` | The frame, in the screen's one overlay: the bar, the page, the words while it loads and when it did not. |
| `src/score/hole-map-page.tsx` | The page on a phone: a web view (`react-native-webview`), and Android's question about the position. |
| `src/score/hole-map-page.web.tsx` | The page in a browser: the browser's own frame, as V1 has it. |
| `src/score/hole-map-model.ts` | The rules, with tests (`test/hole-map.test.ts`): which pages the frame holds, where the others go, and what the frame shows after what the page says. |

From the top:

- **The bar**, navy: «НҮХНИЙ ЗУРАГ»; «Хөтчөөр нээх», which opens the same
  address in the in-app browser over the frame — for a phone on which the
  map does not work inside the app — and leaves the frame as it was; and
  «Хаах». Android's back button closes the frame too, as it closes a
  sheet.
- **The map**, in all the room under the bar, down to the phone's home bar.
  Until it is loaded the frame says «Ачаалж байна…», and after eight
  seconds that the network is slow. The page loads under those words; a
  screen reader meets it once it is there.
- **A map that did not open** — no connection, the site's refusal — says so
  («Зураг нээгдсэнгүй. Холболтоо шалгаад дахин оролдоно уу.»), with «Дахин
  оролдох» and «Хөтчөөр нээх». The web view's own notice, which is in
  English, is held back.
- **A map that stopped** says «Зураг зогслоо. Дахин оролдоно уу.» in the
  same way. A phone ends a page to have its memory back, mostly while the
  app is not looked at. So a map that was up and is gone **starts again by
  itself where the app has been out of sight since the page was started**:
  the member who takes the phone out for the next shot finds the map, not
  a notice. Gone in front of the member, or before it was ever up, it says
  so and waits — a page that keeps falling is not started over and over.

The frame is the map's alone:

- **Only the map's own site loads in it** (`https://course.ubgolf.club`,
  whatever follows the name), an empty page, and what is a part of the page
  (a frame inside it). The web view lets the page have the phone's
  position, so no other site's page is to be in it.
- **A link that leaves the map** opens in the in-app browser — an https
  page, and nothing else — and the map stays where it is. A page over plain
  http, a phone number, another app's address, a script: nowhere. A link
  that asks for a window of its own is never loaded in the frame either:
  an https page goes to the in-app browser.
- **Before the map is up nothing opens by itself**: its own page sent on to
  another site means the map did not open, and the frame says so.
- **A page of another site found in the frame after all** takes the map
  down («Зураг зогслоо…»). Android answers for a page by itself when the
  app has not answered within a quarter of a second, so the app also looks
  at what the frame has come to hold.
- **Addresses are compared as they are written**, not parsed: one written
  in a way the map's own is not — capitals, a name before the host, a
  backslash — is not the map's.
- What an earlier page says after «Дахин оролдох» is not taken for the
  page that is up.

The phone's position:

- The map draws the player and the distances from the phone's position
  (it reads it on the phone and sends it nowhere: map v32). In the in-app
  browser the browser asked for it; inside the app **the app asks, in its
  own name**.
- **On Android** the app asks before the map is started — the exact and the
  approximate position in one question, as Android 12 and later want them
  asked — and starts the map once that is answered, either way. (Left to
  itself the web view asks for the exact position alone, when the page
  first wants it; a question asked while another is up is taken as
  refused, and the page would wait for an answer that never comes.) A
  frame opened again while the question is up asks no second one. Refused,
  the map still shows the hole: only the player's dot and the distances
  from it are missing. The map has the position only where the member
  allowed the exact one.
- **On an iPhone** the phone asks by itself, when the map first wants the
  position.
- **`app.json` declares it** for a build of the app's own:
  `ACCESS_FINE_LOCATION` and `ACCESS_COARSE_LOCATION` (Android), and the
  words of the iPhone's question (`NSLocationWhenInUseUsageDescription`, in
  both languages). Expo Go asks in its own name and reads neither. **The
  stores' forms are to say that the app uses the phone's position** —
  while the app is open, to show the player on the hole's map; not kept,
  not sent.
- In a browser the browser asks, for the map's site, as it does on V1.

Where it parts from V1's overlay (`src/course-map.js`), on purpose:

- **A way on to the browser** («Хөтчөөр нээх»); V1 is in one already.
- **It says when the map did not open or stopped**, and offers to try
  again; V1's frame shows the browser's own page.
- **A link out of the map goes to the in-app browser**; in V1's frame it
  loads in the frame.
- V1 makes its overlay an entry of the browser's history, so that Back
  closes it; here it is the screen's overlay, which the phone's back
  button closes as it closes every sheet.

The frame reads and writes nothing of the database: the map's page reads
its own settings and the day's pins from its own address, as it does in a
browser. `react-native-webview` (14.0.1, the version Expo SDK 58 names)
came with this step; it is in Expo Go. It has no browser side, which is why
the map's page has two files.

## The scorecard (12)

Nothing on this screen writes. It reads the game live, so a card being
played fills in as its scorer enters the holes, on score entry here or on
V1's page.

The screen has two addresses. `/play/scorecard/[id]` is in the «Тоглох»
tab's stack, over the game's page or the list, with the bottom bar under
it. `/scorecard/[id]` stands over the whole phone: score entry opens that
one, so «back» leads to the hole being entered.

The rules are V1's, written out once in `packages/core/src/scorecard.js`:
how a stretch of holes is summed, what a hole's strokes are called against
its par, and how a contest is ranked — finished cards with a net first (the
lowest net, then the lowest gross), then finished cards with no handicap (by
gross), then cards still being played. V1's printed card
(`src/scorecard.js`, `src/scorecard-grid.js`) takes them from that file now,
and `scripts/test-scorecard.mjs` holds its printed reports to what they
were. What the screen shows is worked out in `src/play/scorecard-model.ts`,
with tests. The card's two tables and the legend of their marks are drawn
by `src/play/card-grid.tsx`, which the page of a tournament's flight draws
its card with too.

**Every format is drawn here** (12b, «Other formats' cards» below); what
follows is stroke play's card, which the others share but for the reports
and the member's own round.

From the top:

- **The game**: the course; «Дууссан» or «Шууд», by the rule the games
  list goes by; the day, the tee time, the flight shown and the format;
  then the tee, its Course Rating™, its Slope Rating™ and the par — as much
  of that as the game carries. A nine-hole game with no rating on it shows
  the par of the nine it plays.
- **The member's own round** — gross, against par, net, place — once they
  have a hole on their card. The net and the place wait for the card to be
  finished. The place is the one among the finished cards, written beside
  how many cards have a score («4 / 9»).
- **«Хуваалцах», «Хэвлэх / PDF», «QR код».** All three lead to the card's
  page in V1 (`https://ubgolf.club/#/scorecard/{id}`), which opens for
  anyone, with no app and no sign-in: sharing, on a phone, opens a panel
  with the game's result as a picture, whose QR code says that link, over
  the way to send the course, the day and the link through the phone's
  share sheet as words (see «A game's result as a picture (12)» below) —
  and sends the words at once in a browser, and where the game has nothing
  to show yet; printing, on a phone, lays the card out in the app (every
  flight, A4, the QR code on it) for the print sheet or a PDF to share, and
  in a browser opens V1's page; the QR code says the link, which is also
  written under it and can be selected there.
- **The card**, one flight at a time: holes 1–9 and holes 10–18 as two
  tables, with par, stroke index, each player's strokes and the nine's
  total. A nine-hole game has one table, numbered as the course numbers
  those holes (a back nine reads 10–18). A birdie is circled and an eagle
  circled twice, in red; a bogey is boxed, and two over or more boxed twice.
  When more than one flight has players, a row of chips switches between
  them; the member's own is the one shown first. A course the app holds no
  card for (no pars) shows the strokes and the totals alone.
- **The reports** — the 18 net, the front nine net, the back nine net — in
  one table with three tabs, the 18 first. They cover everyone in the game,
  not only the flight shown. A nine-hole game has one report and no tabs.
  A card still being played is listed after the finished ones with how far
  it has got («7/9»).

The QR code is drawn by the app itself (`packages/core/src/qr.js`, drawn
with `react-native-svg`): no QR package is installed. It writes the link in
byte mode at error-correction level M, in versions 1 to 10 (213 bytes at
most; a card's link is about fifty). `scripts/test-qr.mjs` holds it, module
for module, to the `qrcode` package V1 prints its own QR code with, for
every length it takes.

Where it parts from V1's printed card:

- **The handicap is only the one entered by hand for that game** (the
  «HCP» chip on V1's score-entry page; `game.hcp`). Where none is entered,
  V1 works one out from the member's index and the game's course numbers,
  and prints a net; this app works out none (`docs/handicap-terms.md`), so
  the same player has no net here and stands after the nets, by gross. For
  such a game the two reports can order the players differently. A line
  under the report says when this applies, and where an HCP is entered.
- **A card still being played has no place number.** V1 numbers every
  line, so an unfinished card carries a place after the finished ones, by
  the strokes entered so far; here it keeps V1's order and has no number.
- **One table for a flight.** V1 prints a wide card for each player, one
  under the other.
- **A player's name** is the given name («Тэмүүлэн»), which a narrow
  column has room for; two players with the same given name each take the
  initial of their father's name («Б. Болд», «Д. Болд»). V1 prints the
  nickname first.
- **The 18 leads the tabs**; V1 prints the nines first.

Where it parts from the design (12):

- **«Хуваалцах» stands where the design has «Линк хуулах».** Copying needs
  a clipboard module, which the app did not have when the card was built.
  It has one since the members' list (17: `src/data/clipboard.ts`, over
  `expo-clipboard`), so the design's button is a small change now; it is
  not made yet.
- **The flight chips** are not in the design, which draws one flight. A
  game has several, and the others' cards have to be reachable.
- **The reports cover the whole game**, as V1's printed reports do. The
  design lists four players under one flight's card and writes the place
  as «3 / 4»; whether the report should follow the flight chosen is asked
  in the plan (Screen decisions, 12).
- **The line under the report** about players with no HCP is not in the
  design, whose players all have one.
- **«Дууссан»** is drawn only for a finished game; a game being played
  says «Шууд», and one that has not started says neither.
- **On a phone narrower than the design** (under 380 points) the report's
  number columns close up and the tabs tighten, so a name keeps its room;
  under 350 the three buttons' words are set smaller.

## Other formats' cards (12b)

Nothing here writes either. The Scorecard (12) draws a game of any format
now, as V1's printed card (`src/scorecard.js`) does; nothing opens V1's
page for it but «Хэвлэх / PDF» in a browser.

- **The card.** Match play, Skins, Stableford and Four-Ball are entered on
  each player's own card, so theirs is stroke play's: a row a player. A
  scramble and a foursome play one ball a team: a row a team, its two
  names a line each, its ball's strokes and marks; a player in no team
  (the odd one of three) keeps a row of their own. The teams are the ones
  score entry makes (`oneBallTeams`).
- **The format's own reading** of the flight shown stands where stroke
  play's reports are: its matches hole by hole (a team's ball under its
  names in scramble and foursome), its skins and what carries, or its
  points. It is score entry's tile (`src/score/format-panels.tsx`) read by
  nobody who may mark it, so nothing on it can be pressed: no hole is set
  by hand, no pairing changed, here.
- **The member's own round**, from their own flight: gross and against par
  — in scramble and foursome their team's ball — then Skins' skins and
  place in the flight, Stableford's points and place (level values share
  the better place), or in the match formats the net, once the round is
  finished, off the handicap entered for the game (a team's ball: what it
  receives in its match, once both its players have one). The match itself
  is in the reading below.
- **A played game's row** in the games list shows the member's team's ball
  in scramble and foursome, and opens the card in every format.

Worked out in `src/play/scorecard-model.ts` (`roundOf`, the rows, the
member's figures), with tests; the readings are 09b's
(`src/score/format-model.ts`).

Where it parts from V1's printed card:

- **One flight at a time**, chosen by the chips, as the card is. V1 prints
  every group's reading, one under the other.
- **Stableford's holes** are the leader's, as in score entry's tile: V1
  prints every player's points hole by hole. Each player's strokes are on
  the card above.
- **No stroke contests in the other formats**, as V1: the 18 net and the
  nines are stroke play's.
## A game's result as a picture (12)

«Хуваалцах» on a game's Scorecard opens a panel since 2026-12-18: the
game's result **as a picture**, as it will be shared, over «Зураг
хуваалцах» and «Холбоос хуваалцах». It is the panel a tournament's results
have («The results as a picture (08)» above): the two buttons, a picture
that could not be made, the panel's sizes, what a screen reader is given
and what keeps the picture the same on every phone are all as said there.
The link is what the button shared until now — the course, the day and the
card's page in V1. V1 has such a picture behind its result board's share
button (`src/game-share.js`).

| | |
|---|---|
| `src/play/game-picture-model.ts` | What stands on a game's picture, worked out from the game alone, with tests (`test/game-picture-model.test.ts`). |
| `src/play/picture-letters.ts` | How wide a line of the picture's small letters is, worked out from the letters themselves, with tests (`test/picture-letters.test.ts`): what the line of the nines is fitted by. |
| `src/play/results-picture-model.ts` | The picture's measures; the shape of a body of matches and how tall one is. |
| `src/play/results-picture.tsx` | The picture: a game's boards are drawn as a tournament's are, and a match has a row. |
| `src/play/scorecard-screen.tsx` | Holds the panel (`src/play/use-picture.tsx`) in its one overlay, where the QR code's panel and the print's are. |

It is the picture of **the whole game, every flight** — not of the flight
the card has on the screen — and the same whoever shares it. From the top:

- **The head**: the app's name, and how far the result has got — «ҮР ДҮН ·
  ДУУССАН» for a game that is over (finished by its scorer, or a day past
  its tee time: the rule the card's own «Дууссан» goes by), «ҮР ДҮН · ШУУД»
  for one being played, from its tee time on, and «ҮР ДҮН» alone for a
  card with holes on it before the tee time; the course; the day and the
  tee time; then the format, the holes, the par of the holes played, and
  «Нет» or «Гросс» where every figure on the picture is the one or the
  other. A game has no mark, and the picture no sponsors' strip.
- **Stroke play**: one board of everyone with a hole on their card, ranked
  as score entry's own line of the flight is — net to par when everyone on
  it plays off a handicap entered for the game, else gross to par; and by
  the strokes themselves on a course whose pars the app does not hold. The
  whole handicap is taken off from the first hole, as on V1's board: a
  card one hole in, off 22, stands twenty-odd under. The panel names who
  won or leads — two who are level both, more than two counted — with the
  strokes under the figure; the lines after it have the place («T2» for
  those who share one), the name, the figure, and the strokes or how far a
  card still out has got («12/18»). Nine lines fit, or eight and a line
  that counts the rest («+31 тоглогч»).
- **The club's 9/9**, where everyone plays off a handicap: under the
  leader's name, who took each nine — «F9: Ганзориг −2 · B9: Билгүүн −1» —
  once somebody has finished it. More than two level on a nine are counted
  («3 тоглогч тэнцсэн»). Two are named, both, while the line has room for
  it. The line is one line beside the leader's total, and cut short it
  would lose its end, the back nine's figure; so where it would not fit,
  two who are level are counted as well («2 тоглогч тэнцсэн») — the nine
  whose two names take the more room first, the other too only if it must
  be. How wide the line will be is worked out before anything is drawn,
  from the letters themselves (`src/play/picture-letters.ts`: the advances
  of Inter, the face the line is set in, each read back from the font's
  file by a test; kerning is left out, which only ever draws a line a
  shade narrower); the room is by the leader's total as it is written:
  230 of the picture's 360 units beside a total of one character or two,
  225 beside three («−12», «+10»), 207 beside four. (A 9/9 has a total of
  four only on a course whose pars the app does not hold, off a handicap
  with a half — «66.5» net strokes: the nines take the handicap by whole
  halves, as V1 splits it, so against par the total is always whole. A
  sign or a point is taken for a figure, so beside such a total the room
  is counted a little short, and two may be counted where naming them
  would just have fitted.) What cannot give way is cut as any line is:
  two names of great length with nobody level («F9: Жаргалсайханбаатар −8
  · B9: Мөнх-Эрдэнэбаатар −9» beside «−12» is 241 units for a room of
  225, and ends in an ellipsis).
- **Stableford**: one board of everyone, by points, with the strokes — or
  how far the card has got — beside them.
- **Skins**: a board a flight, since the skins are a flight's own, for
  each flight where somebody has taken one. One flight's board has the
  picture's width; two stand side by side, each under its flight's number;
  a third and on are counted under them («+1 флайт»). What still rides is
  said under a board's lines («Дамжсан 2»). A board has nine lines under
  its panel, or eight and the line that counts the rest, alone or beside
  another; under the line that counts the flights, one fewer.
- **Match play, Four-Ball, scramble and foursomes**: a row a match, under
  its flight's number where the game has more flights than one. A side at
  the left and a side at the right — a team's two players one under the
  other, and under them the team's ball where it plays one («11 (−2)») —
  and between them how the match stands («2 UP», «AS», «4 & 3», «Тэнцсэн»)
  over how far it has got («THRU 6», «THRU 16 · DORMIE», «ДУУССАН»).
  Whoever is up, or has won, is in the accent; so are the result and the
  row's frame once the match is over. While they all fit, each match has a
  frame to itself (four of them in one flight; or two, one and one in
  three flights, which take the room to the unit); more of them stand
  closer, with every other row shaded (seven in one flight, or six of
  teams); past that the first are shown, flight after flight, and the rest
  counted («+3 матч») — a flight's number never over no match. In the
  framed rows every name of the picture is set in one size: the largest in
  which the longest of them has room.
- **The foot**: the QR code of the card's page on the web
  (`#/scorecard/{id}` on V1's site, which anyone can open), the site's
  name, «QR кодыг уншуулж бүтэн дүнг үзнэ» and «#UBGolf».

**With nothing to show yet** — no hole in stroke play, no hole on a course
with pars in Stableford, no skin taken, no match begun — there is no
picture and no panel: «Хуваалцах» shares the words and the link at once, as
it did before the step. So it does in a browser, always.

Every word has its one line, and a name too long for its place is cut
short with an ellipsis: on a board as on a tournament's (on one of two
side by side, a name of seventeen letters); in a match's row past
seventeen letters.

Where it parts from V1's picture, on purpose:

- **The handicap is only the one entered for the game** (`game.hcp`): the
  app works out none (`docs/handicap-terms.md`). V1 takes one from the
  member's index where none was entered, so a game V1 ranks by net can
  stand by gross here.
- **A name is the one the card writes** — the given name, with the father's
  initial where two share it — on a board and in a match alike. V1's board
  writes the nickname, its matches the given name.
- **The head says whether the figures are net or gross.** V1's does not.
  It does not name the 9/9, which V1's line under the title does: the
  nines under the leader say it.
- **A card still out says how far it has got** where a finished one says
  its strokes.
- **A nine of the 9/9 has a winner once somebody has finished it** off a
  handicap, as on the card's own reports. V1 names whoever stands best
  part of the way round.
- **Two level on a nine are counted where naming them would not fit**; V1
  names everyone level on a nine, and cuts the line short where it grows
  too long for the panel.
- **A flight where nobody has taken a skin has no board**; V1 draws one
  for every flight with a hole played. What still rides is said under the
  board it belongs to, in the words score entry's own reading has for it
  («Дамжсан 2»); V1 writes one line under all its boards, and adds that
  the skins went unclaimed once the round is over.
- **A team's players stand one under the other** in a match's row, and the
  row is taller for it; V1 writes them on one line, with a plus between.
- **Lines and matches the picture has no room for are counted**; V1 stops
  without a word.
- **One picture.** V1 offers the result as text for a chat as well; that
  is not in the app. The picture is shared as a story too, since
  2026-12-18 («A picture as a story (08, 12, 07)»).
- **With nothing scored**, V1 says that sharing failed; here the link is
  shared.

Checked in a browser only, with stand-in data — the picture drawn at its
full size by the app's own views, and the panel driven with the two packages
the phone's file calls replaced by stand-ins, as the tournament's was. The
Scorecards of 174 games in both languages, 71 of them the stand-in's own and
103 made for the run; 129 have a picture and 45 have none. Stroke play of
two players to forty: off handicaps and off none, finished, part of the way
round and a day old, with one, two and three level at the top, over the back
nine alone, on a course whose pars the app does not hold. The club's 9/9: a
nine with one name, with two level and with three, names of three letters to
eighteen, totals of two characters to four, the front nine alone finished,
handicaps with a half, and the two long names that are cut. Stableford of
four players to thirty, off handicaps, off none, and with one player alone
off one. Skins in one flight to five, of two players to twelve, with a skin
riding and with none, a flight with no skin taken beside one with, an empty
flight before the others. Match play of one match to eight in a flight and
of one flight to four — all square, up, dormie, over, halved, a match not
begun beside one that is; Four-Ball, scramble and foursomes of one match to
four in a flight and of one flight to four; names of eleven letters to
twenty-five, on one side and on both. On each picture: every word the
model's own, on its one line and whole — but for the two long names of a
line of the nines, a name of seventeen letters on one of two boards side by
side, and names of twenty-five letters in a match's row, which are cut as
said above; no two words on one another, nothing outside the picture, every
block as tall as the model counts and the body no taller than its room; each
word in its colour, and a frame, a shade and the accent where the model has
them; a frame two pixels of the picture wide, its corners and a shaded
row's, by what the page asks for (a browser draws a frame as one of its own
pixels whatever is asked); the line of the nines set in the letters the
model measures, drawn no wider than it worked out nor narrower by more than
three in a hundred, in a room no smaller than it counted on; and the QR code
read back square by square against the link. On each game with none: no
panel, and the words and the link handed over at once. Then the panel, as a
tournament's was tried: four of the pictures at twelve screen sizes, from
320 by 568 points to a tablet's, 1080 pixels by 1350 at pixel ratios from
1.5 to 4; the two ways to share and what each hands over, with an iPhone's
kind of answer and with Android's; a picture that fails, and is tried again;
the panel closed by its button, by a press beside it and by the back button,
and by none of them while an image is being made; a game that changes, is
taken away and comes back while the panel is up; the same picture whichever
flight the card has on the screen, by either address of the card and whoever
looks; the QR code's panel before the picture's and after it, in the one
overlay; a browser's own build, which shares the words at once — the very
words the build before the step shared; and what a screen reader is given.
27,595 checks, all met.

That the checks can fail was tried with faults planted on purpose, one at a
time. In the screen and the picture, 131. Of the first 125 the run noticed
119 at once, each by a check that speaks of what was planted; two stopped it
where a check should have failed, and four it did not see — a tall match's
frame made thinner, a tall match's and a close one's corners made rounder,
the line that counts the matches left out set further in. So the run was
made to read what the page asks for a frame, a corner and an indent, and to
fail a check where it had stopped; all six are noticed by name since, and so
are six more planted after that in a board's frames and shaded lines. In the
three models under their own tests, 524: 488 are noticed, and 36 make no
difference to anything a model gives out — the core, or an earlier line, has
ranked, rounded or left out the case already; two sets of measures hold the
same number of lines in every room a board can have; no line is exactly as
wide as its room, and no column of matches as tall; or the change touches a
case that cannot arise.

The builds were then set beside those of the commit before the step. A
browser's own build, 128 screens in each language — the screens the
tournament's picture was compared on, and the Scorecard of each of the
stand-in's 71 games, with «Хуваалцах» pressed on it — says the same words,
has the same elements where they stood, is the same picture to the dot and
hands the share sheet the same words, with no panel: 2,674 checks, none
failed. One screen needed a second look. In a first pass the menu in English
came out forty dots apart, one level of 255 each, at the rounded corners of
the dishes' pictures; opened afresh eighteen times — the two builds side by
side, and each beside itself — it was the same sixteen times, and the build
before the step differed from itself once. It is a browser's drawing and not
the step's: where two pictures differ the run now asks two fresh pages and
takes the same once for the same, and in the pass counted here no screen
differed. The phone's file over its stand-ins: a tournament's results with
the panel up, 23 tournaments in each language — what the panel says, where
everything in it stands, the screen, and the picture at its full size, the
same in every dot of 1080 by 1350 (506 checks). Three controls: one dot more
on a page, and each of 21 screens differs; one dot changed in a picture, and
each of the 23 differs; and the phone's file in the browser build's place on
21 of the cards, where the 9 whose game has a picture differ at «Хуваалцах»
and the 12 with none do not. And the tournament picture's own run was
repeated on the new builds: 5,597 checks, all met.

**Not tried on a phone.** Still to be seen there, beside what is said of
the tournament's picture: the image of a game played as matches — its
frames, the names against the right edge, the accent on who is up — on an
iPhone and on Android; the line of the nines, whose width was worked out
from the font's file and held against a browser's drawing, not a phone's;
and the panel opening from the Scorecard reached from score entry, over
the whole phone.

## A card of a tournament as a picture (07)

«Миний үр дүн» on a card of a tournament — «Хуваалцах» on anybody else's —
opens, on a phone, the panel the results have since 2026-12-18 («The
results as a picture (08)» above: its buttons, its sizes, a picture that
could not be made, what a screen reader is given). V1 has such a picture
(`src/results-image.js`: `drawPersonal`).

| | |
|---|---|
| `src/play/card-picture-model.ts` | What stands on a card's picture, worked out from the tournament alone, with tests (`test/card-picture-model.test.ts`). |
| `src/play/results-picture-model.ts` | The measures and the shape of a card's body, and how tall it is. |
| `src/play/results-picture.tsx` | The card's body: the panel, the tiles, the round hole by hole. |
| `src/play/player-card-screen.tsx` | Holds the panel (`src/play/use-picture.tsx`) in its one overlay, beside the print's. |

The picture is the results' own — the same head, the same sponsors (four
at most), the same foot, whose QR code is the card's page on V1's site
(`#/spcard/{id}/{player}`; a pair's, which V1 has none of, the
tournament's) — with the card between them:

- **Whose card it is**, in the panel a board's leader is named in: the
  place, the division and how many the board holds («БАЙР T6 · ЭРЭГТЭЙ · 9
  ТОГЛОГЧ»; «CUT» for one who missed the cut; nothing for one who withdrew
  or was disqualified, whose status stands where the total would); the
  name; a team's members or a player's «HCP»; the rounds once the field is
  into a second («R1 −2 · R2 −4 · R3 −1»); and at the end the total over
  the strokes of the rounds finished — or how far round the card is while
  its round is played («12 нүх»), or «оноо» in Stableford. The card that
  stands first has the cup beside its place, and once the tournament is
  over the panel's frame in the accent.
- **How its holes read**, every round together, a tile each: an eagle where
  there is one, birdies, pars, bogeys and anything worse, each tile with
  the mark a card draws round such a hole. None on a course whose pars the
  app does not hold.
- **The round the card is open on**, hole by hole in two nines: the holes'
  numbers, their pars (only where the picture has no sponsors' strip: it
  has not the room for both), the strokes, each with its mark, and each
  nine's sum; beside the round's name what it came to, where the
  tournament has more rounds than one.
- **A line of what stood out**, again only without the sponsors' strip:
  the best of the card's finished rounds once there are two, and how much
  of the field with a place stands below the card («оролцогчдын 85%-иас
  дээр»; never said of the one who leads alone, and at most 99).

The place, the total and the rounds are the board's own line, read gross —
or in points — with nobody looking, whatever reading the card was opened
in: the picture says what the results say, and what the words the same
button shares say.

**No picture, and the words at once** — as before the step — for a card
with no hole in, a tournament with no results to show yet, and a Four-Ball
pair's player, who has no line of their own (their pair's card has a
picture). In a browser, always the words.

Where it parts from V1's picture, on purpose: the round drawn is the one
the card is open on, with the holes' numbers and pars (V1: the latest, the
strokes alone); the holes are counted in five tiles that are the marks'
legend too (V1: a tile for the birdies, and badges); the share of the field
is not said of the one who leads alone (V1 says 100%); no picture is made
of a card with nothing on it (V1 draws one) nor of a pair's player (V1
fails and says so); nobody's photograph. A story of 1080 by 1920 is the
same picture since 2026-12-18 («A picture as a story (08, 12, 07)»).

A line of nine rounds is wider than the panel and is cut short, as on the
results' own picture; so is a name of great length («Christopher
Montgomery-Hamilto…», 42 letters), in the smaller letters a long name has
there.

**What it was tried on** — stand-in tournaments only, in a browser at
three pixels to the point, both languages. The model: 23 tests, and 51
faults planted in it one at a time (48 fail a test; 3 change nothing the
picture can show). The screen: «Миний үр дүн» or «Хуваалцах» pressed on
175 cards a language (118 with a picture, 45 with the words at once, 12
keys that open no card), the panel and the picture held to the model —
the words in order and each in its colour, the frame, the marks' rings
and squares, the cup, the body's height to the unit, nothing outside or
astray, nothing cut but a line of nine rounds and a name of 42 letters —
5,258 checks, all met; a browser's own build shares the words. 21 faults
planted in the views and the screen, every one caught. The commit before
beside this one: 256 screens of the browser's builds and 46 results
pictures at full size the same; a game's picture's own run 22,016 checks
on the new builds, all met.

**Not tried on a phone.**

## A picture as a story (08, 12, 07)

Since 2026-12-18 the share panel of the results (08), of a game's Scorecard
(12) and of a card of a tournament (07) has two chips over the picture:
**«Пост 4:5»**, the picture as it was, 1080 by 1350 pixels, and **"Story
9:16"** (V1's own words for the two), the same picture 1080 by 1920 — a
phone's whole screen, as a story is shown. The chip chosen is what the panel
shows and what «Зураг хуваалцах» shares.

- **The story is the picture, unchanged**, line for line, with a band of
  its own navy over it and under it, 285 pixels each. A story's app lays
  its buttons over the top and the foot of a story — V1 keeps 250 pixels
  clear at each end — so the picture stands clear of them, and with those
  bands kept clear a story has, near enough, the picture's own height to
  show: drawn anew it would hold no more.
- **The shape chosen last is kept** for the next panel while the app runs,
  on all three screens; a new start of the app begins with «Пост 4:5».
- **While the picture is being made** neither chip answers; choosing a
  shape after a picture could not be made takes the words that said so
  away.
- **The panel** keeps the room the chips take: the picture, either shape,
  stands whole under them and over the buttons, nothing scrolls.
- **A browser** makes no picture, as before: the words and the link at
  once.

| | |
|---|---|
| `src/play/results-picture-model.ts` | `PictureShape`, `STORY` (1080 by 1920, 640 units tall, a band of 95), `STORY_COVERED` (250), `shapeTall`, and `previewFit` for either shape, with tests. |
| `src/play/results-picture.tsx` | `PictureFrame`: the picture alone, or in the story's frame; the phone makes its image of that view. |
| `src/play/use-picture.tsx` | The two chips, the shape kept while the app runs. |
| `src/i18n/index.ts` | `tnPicFeed`, `tnPicStory`. |

Not as V1:

- **V1 draws its story anew**, in larger letters and with fewer lines (six
  on a board), and sets it over the tournament's cover photo where the
  admin has given one. Here a story is the picture, every line of it.
- **V1 asks for the shape among more** (the carousel, «Миний үр дүн», a
  cover photo or navy); here the two shapes alone.

What it was tried on (a browser, stand-in data, the phone's own run file
over a stand-in of the two packages): eleven pictures on the three screens
in both languages — the two chips and the one chosen, the story's view 360
by 640 points at three pixels to the point (1080 by 1920), the picture in
it 95 points down, its two bands nothing but navy, the picture taken out of
the story the feed's pixel for pixel, in the story the same but for a round
edge's anti-aliasing, which a browser draws a level or more apart inside
another view; the image asked for of the story and of the feed; twelve
screen sizes; the shape kept and a fresh start; the chips while a picture is
made and after it failed: 1,578 checks, none failed. Of seventeen faults
planted in the page, sixteen were caught; the seventeenth (the panel's own
guard against a shape chosen while a picture is made) changes nothing while
the chips cannot be pressed then. The results' pictures of the step before,
46 of them, are the same to the dot, and the runs of the three pictures'
own steps pass on the new build, the chips set aside.

Not tried on a phone: the image made by the phone of the story's view, and
the story handed to Instagram, Facebook or Messenger.

## The club hub (13)

The «Бусад» tab. The hub is drawn by the app. «Хоолны цэс» opens the app's
own menu (see «The food menu and the checkout»), «Миний захиалга» the
member's orders (see «The member's orders»), «Дасгалжуулагч» coaching
(see «Coaching»), «Гишүүд» the members' list (see «The members'
list») and «Чансаа ба статистик» the ranking (see «The ranking»): every
row of the hub opens a screen of the app now. Nothing on the hub writes.

From the top:

- **«Хоол захиалга»**, with the restaurant's name and «Хоолны цэс», which
  opens the menu (14).
- **«Миний захиалга».** While the member has an order on its way the row is
  yellow and says when it was made, how many dishes and how much
  («12:40 · 2 зүйл · 67,800₮»), with its state: «Бэлдэж байна» for an order
  the kitchen has (V1's `paid`), «Хүлээгдэж байна» for one whose QPay payment
  has not arrived (`pending`); when several are on their way it shows the
  newest. With none, the row is plain and says «Захиалгын түүх». Either
  way it opens the member's orders (15), where an order on its way is the
  card on top. It is live while the hub is looked at: served, it turns
  plain by itself.
- **«Дасгалжуулагч»**: coaching's first page, in the app (16), from
  which a coach's own page opens (16b), a program's (16c) and, for a
  coach, their own desk (16d).
- **«Гишүүд»**: the members' list, in the app (17).
- **«Чансаа ба статистик»**: the ranking, in the app (18), with a season's
  eagles and birdies and its figures on its two other tabs (18b).
- **«Мэдээ»**: the club's news (`news/`), newest first — a picture, a title
  on two lines at most, and the «leaves the app» arrow on a piece that has a
  link, which opens in the in-app browser. With no news it shows V1's own
  line for that, «UB Golf клубт тавтай морилно уу». The newest of the same
  news is the home's banner (see «The home's banners»); every piece,
  whatever its age, is listed here.
- **«Тун удахгүй»**: the four services V1's page lists the same way. They
  are named and cannot be pressed.

How the order is read. V1's «Миний захиалга» reads every order the club has
ever had and picks the member's own out in the browser. The hub does not: an
order's key is the moment it was made (`o_<ms>_…`), so it asks the database
for the keys from sixty hours back and on (`onOrdersSince` in
`src/data/orders.ts`) — a read by key, which needs no index. What comes back
is still the club's orders of those hours, and `myOrder` keeps the member's
own that are still on their way, by the rule the member's orders go by too
(«On its way», under «The member's orders» — which also says why sixty
hours); asking for one member's alone needs an index on `createdBy`, which
is a change to the database rules and waits for a yes (`TASKS.md`). The
read starts when the tab is looked at and stops when the member leaves it.

An address an admin typed for a piece of news is opened only if it is a web
address (`webAddress`): `http` and `https` as they stand; one with no scheme
is read against V1's site, the way V1's own page reads it («#/tournament/…»
is that page of V1); `javascript:`, `data:`, `tel:` and the like are
dropped, and such a piece of news has no link. A picture's address is read
the same way, or is a picture uploaded on the admin page, which is kept
written out as a «data:» address of a picture (`pictureAddress`; see «The
home's banners», «What is read»): since the home's banners were built a
row draws an uploaded picture, where it showed the club's mark before. A
title is taken to its 200th letter. A picture that does not load leaves
the club's mark in its box.

Where it parts from the design (13):

- **No «148 гишүүн»** on the members row. The count would mean reading the
  whole members list every time the hub opens; a counter the server keeps
  is asked in the plan (Screen decisions, 13).
- **The picture is the news' own**; the design draws a placeholder.
- **A second order state**, «Хүлээгдэж байна», which the design does not
  draw: V1 has it.
- **On a phone narrower than the design** the order's line and the «Тун
  удахгүй» cells wrap to a second line instead of being cut.

## The food menu and the checkout (14, 14b)

**It is real.** There is no test system behind the app, and no test
kitchen. «Захиалах» on the checkout saves the order where V1 saves one, as
paid at the clubhouse — so the kitchen has it at once: its screen sounds
for it and lists it to be cooked, and the day's count of orders and of
money takes it in. **Never press it to try the screen.** Nothing is
written before that press — the menu, the tables and the games are only
read, and the cart is kept on the phone — and the press writes one thing.
To try the screen for real the restaurant is told first, and closes the
order on its own screen afterwards.

Two screens over the tabs, with no bottom bar: the menu at `/menu`, and on
top of it the checkout at `/checkout`. Either address may name the game
the food is for (`?game=…`). The menu opens from «Хоолны цэс» on the club
hub and from «Хоол захиалах» on a game's page, which names its game (only
a game at Sky Resort, the restaurant's course, has it; only such games are
choices in the order's game field: `foodAtCourse`); the
checkout from «Захиалах» on the menu. Until this step the two buttons led
to V1's pages.

The rules are those of V1's two pages (`src/app.js`: `renderFoodOrder`,
`renderCheckout`) and of the lines of V1's store they go through
(`loadMenu`, `loadTables`, `createOrder`), written out once in
`packages/core/src/food-order.js`, apart from any screen. V1's pages are
not rewired to it. `scripts/test-food-order.mjs` keeps V1's own lines as
they stood on 2026-12-09 and holds the shared file to them, dish by dish
and order by order; its first test reads V1's two files and fails when one
of those lines is no longer there:

- **The menu's order**: what is asked for most first, then each dish by
  its place; a dish that is switched off is not on it.
- **The categories**, each once, in the order of the lowest place among
  its dishes, under V1's labels («Golfer's Fav»); the menu opens on the
  first of them.
- **A search** looks through every dish, whatever category is open: both
  names, the Korean one, and both descriptions, capitals and small letters
  alike.
- **A dish's words** by language, and that a dish for working days is not
  served on a Saturday or a Sunday, by the phone's own day.
- **The cart**: «+», «−», how many it holds and what it comes to.
- **The games an order can be for**: the member's own that have not teed
  off — played in, or waited for a seat in — the soonest first, six of
  them.
- **What an order is asked for, in V1's order**: a name, a phone number, a
  table where the food goes to one, a time where one is asked for.
- **The order's record**, field for field, and its key.

What the two screens show is worked out in `src/food/food-model.ts`, with
tests; the cart they share is `src/food/cart-store.ts`, with tests.

What is read and what is written, each where V1 keeps it
(`src/data/food.ts`):

| What | Where |
|---|---|
| The menu, read for as long as either screen is open | `menu/` |
| The restaurant's tables, read for as long as the checkout is open | `tables/` |
| The member's games, as the lists read them | `games/` |
| The order, on «Захиалах» | `orders/{id}` |

And nothing else. The order's key is V1's — the moment it is made and four
letters (`o_1796629000000_4fzz`) — and its record is V1's: who it is for
(`customerName`, `customerPhone`), who made it (`createdBy`), the game or
none (`gameId`), each dish with its Mongolian name, its price and how many
(`items`), what it comes to (`total`), where the food is brought
(`deliveryLocation`: `table`, `outdoor` or `course`; `tableId`), when it
is wanted (`pickupTime`: `asap`, or the day and the time as
«2026-05-15T13:40»), the note (`orderNotes`), and that it is paid at the
clubhouse (`paymentMethod: 'clubhouse'`, `status: 'paid'`, `paidAt`,
`notified: false` — the two the kitchen's screen and its own app go by).

### The menu

From the top:

- **The head**, navy: the way back and «ХООЛНЫ ЦЭС».
- **«Аль тоглолтод зориулах вэ?»**, where the member has a game to name:
  the field says the game («Бя 5/16 · 09:20 · Sky Resort Golf Club») or
  «Тоглолтгүй захиалах», and pressing it brings up the games to choose
  from. They are V1's list, and before them the game whose page the menu
  was opened from, whoever plays in it and whenever it tees off — chosen
  to begin with, and the member may let go of it. A game that was chosen
  stays chosen when its tee time passes. With no game to offer there is no
  field. The game is only kept on the order: nothing about the food
  depends on it.
- **«Хоол хайх…»**. While a dish is looked for — the field is being typed
  in, or holds something — the game's field steps aside, so that the room
  over the keyboard is the list's; the tab drawn as chosen is «БҮГД»,
  since a search looks through every dish.
- **The categories**, «БҮГД» first: a row that slides sideways where the
  names do not fit, and brings the chosen one into sight. A name longer
  than the narrowest phone could show whole is cut short. Pressing one
  shows its dishes from the top and lets go of what was being searched
  for.
- **The dishes** of the category that is open: a picture — the dish's own,
  or a knife and fork where it has none or it does not load — the name on
  three lines at most, a star beside one that is asked for most, the name
  in the other language where it says something else, what the dish is on
  one line, the price, and «+». Once a dish is in the cart its row has
  «−  2  +»; at 99 «+» is greyed. A dish that is not cooked today is
  named in grey, with «Зөвхөн ажлын өдөр» where the buttons would stand.
- **The cart**, held at the bottom edge once something in it can be sent:
  «Сагс · 2 ширхэг», what it comes to, and «ЗАХИАЛАХ», which leads to the
  checkout. What it comes to is never cut short: a sum too long to stand
  beside the button has the line to itself, and the button the next one.

The head, the game's field, the search and the categories stay where they
are; the dishes scroll under them.

The menu is live. A dish the restaurant switches off while the member is
reading goes from the list at once, and its price is the one the menu has
now. The cart keeps the line of a dish that has gone — it counts again if
the dish comes back — and leaves it out of the count and of the total
meanwhile. On a Saturday or a Sunday a dish for working days in the cart
is left out the same way.

A visit to the menu starts with nothing in the cart, as V1's does, and the
cart is kept on the phone, in the app's memory, for the member who filled
it: the checkout reads the same cart, «Засах» there leads back to it, and
closing the app, signing out or an order empties it.

While the menu is read the screen says so, and after eight seconds that
the network is slow. A menu that cannot be read says «Цэс уншигдсангүй.
Холболтоо шалгаад дахин оролдоно уу.», with «Дахин оролдох». A restaurant
with no dish to order reads «Цэс байхгүй байна.», and a search that finds
nothing «Хайлтын үр дүн олдсонгүй.».

### The checkout

From the top:

- **The head**: the way back — to the menu, the cart as it is — and
  «ЗАХИАЛГЫН МЭДЭЭЛЭЛ».
- **The cart, read back**: «Сагс · 2 ширхэг» with «Засах», a line for each
  dish in the order they went in («Цуйван × 1 … 37,900₮»), and «Нийт дүн».
  A dish that can no longer be had stays on its line, in grey, with why in
  the place of its price — «Цэсэнд алга», «Зөвхөн ажлын өдөр» — and out of
  the count and the total. One that has left the menu is named as the cart
  holds it, which is in Mongolian, whatever language the member reads.
- **«Нэр»** and **«Утасны дугаар»**, filled in as V1 fills them — the
  member's first name and phone number — and the member's to change.
- **«Хаана авах вэ?»**: «Ресторанд ширээ», «Гадаа ширээ», which a new
  order starts on, and «Талбай дээр (Маршал)». Choosing the first brings
  up the restaurant's tables, and the one chosen stands on a field under
  the three.
- **«Хэзээ авах вэ?»**: «Бэлэн болсон даруй», which a new order starts on,
  or «Цаг зааж авах», which brings up the picker: «Өнөөдөр» or «Маргааш»,
  the hour from 06 to 23, the minute on the ten. Only a time that has not
  gone by is there to choose, the list shortens as the minutes pass, and
  after the day's last time today cannot be chosen. The button under them
  says what it will set («Болсон · Өнөөдөр · 13:50»), and the time chosen
  stands on a field under the two.
- **«Төлбөр»**: «Clubhouse-д төлөх». «QPay» is drawn with «Удахгүй» and
  cannot be chosen: paying an order by QPay is switched off in V1 too.
- **«Тайлбар»**, for the kitchen.
- **Held at the bottom edge**: what stands in the way, if anything, in
  red; «Болих», back to the menu; and «ЗАХИАЛАХ · 67,800₮», whose sum
  takes a second line of the button before it is cut short.

While the menu and the tables are read the step says so, and after eight
seconds that the network is slow. If either cannot be read it says «Цэс,
ширээний мэдээлэл уншигдсангүй. Холболтоо шалгаад дахин оролдоно уу.»,
with «Дахин оролдох».

What stands in the way of an order is said when «Захиалах» is pressed, and
goes when the member changes something: «Нэрээ оруулна уу», «Утасны
дугаараа оруулна уу», «Ширээгээ сонгоно уу», «Цагаа оруулна уу» — V1's
four, in V1's order — and «Сонгосон цаг өнгөрсөн байна. Цагаа дахин сонгоно
уу.» for a time that went by while the step stood open. When nothing in
the cart can be sent any more the step says so without a press («Сагсан
дахь хоол одоо цэсэнд алга. Цэс рүү буцаж сонгоно уу.») and its button is
«Цэс рүү буцах».

**The press.** What is sent is what the screen would show at that moment:
the clock is asked again, and the menu and the tables are the ones last
read. Then:

- **A phone with no connection sends nothing** and says so («Интернэт
  холболтгүй байна. Холболтоо шалгаад дахин оролдоно уу.»). The database's
  client would hold the order and make it whenever the connection came
  back — food nobody is waiting for by then.
- **An order has one key**, made at the first press and kept: a press
  after a refusal is the same order, not a second one.
- **While the order is on its way** the button turns and says «Захиалж
  байна…», the fields rest, and neither the arrow nor the side button —
  which says «Хаах» now, not «Болих» — leads away. After eight seconds the
  step says «Сүлжээ удаан байна. Түр хүлээнэ үү… Хаасан ч захиалга
  цуцлагдахгүй.» and the two can be pressed: an order that was sent is
  made however long it takes, for as long as the app stays open, and
  leaving the step does not take it back. Should the database refuse it
  after the member has left the step, they are not told.
- **An order the database refuses** is said («Захиалга илгээгдсэнгүй.
  Дахин оролдоно уу.»); nothing was saved, and the step is as it was.

**Once the order is taken** the step reads it back in the place of the
form: «Захиалга амжилттай!» on yellow, with where the food is brought and
when («Ресторанд ширээ · VIP өрөө · Маргааш · 07:30») and «Төлбөрөө
Clubhouse-д төлнө.»; the dishes that were sent and what they come to;
«Миний захиалга», which opens the member's orders (15) with the order
just taken as the card on top; and «ХААХ». The
cart is empty from then on. «Хаах», the arrow and the phone's back button
all lead out of ordering altogether — to the hub, where «Миний захиалга»
now shows the order on its way, or to the game's page the menu was opened
from. «Миний захиалга» leads out of ordering too: back from the orders is
the hub, whichever tab the menu was opened from. A swipe from the edge
leads nowhere there: it would lead back to a menu with an empty cart.

Opened with nothing in the cart — by its address, or after the app was
closed — the checkout leads to the menu, as V1's does.

### Where they part from V1's pages

The first twelve are the shared rules' own (the head of
`packages/core/src/food-order.js`), each with a test that shows what V1
does there:

- **A dish and a table are known by the key they are kept under.** V1
  reads the id written inside the record.
- **A dish is read as far as it can be**, and one with no name, or with no
  price that is a whole number of tögrög above nought, is not on the menu.
  V1's own form saves no dish without the two; it does save a price with a
  fraction, and then shows and adds up the fraction.
- **A dish's second name is shown only where it says something else.** V1
  writes «Chicken Fajita» under «Chicken Fajita».
- **What is typed into the search is trimmed**: spaces alone look for
  nothing.
- **One dish is ordered 99 times at most.**
- **What can no longer be had is not sent.** At the order, a dish that has
  left the menu, was switched off or is not served today is left out of
  the order and of its total. V1 sends the first under its id at a price
  of nought, and the others as they are.
- **The name, the phone number and the note are kept to a length**: 40, 20
  and 200 letters.
- **A time is asked for today or tomorrow, on a ten minutes' mark that has
  not gone by.** V1 takes any day and any minute, gone by or not.
- **With no table on record, a table is not offered.** V1 offers one, and
  then refuses the order for want of it.
- **The member's games are put in order by the start they are chosen by.**
  V1 sorts them on a time it has not padded.
- **Every dish is asked for by naming no category.** V1 asks by the word
  `all`, so a category an admin calls «all» shows every dish.
- **The menu has sixty categories at most**, the first in its order. The
  dishes of one past them are under «БҮГД» and found by a search. V1 has a
  tab for each, however many.

And the screens' own:

- **The menu and the tables are read for as long as the screens are open.**
  V1 reads them once, when its page opens.
- **A dish that has gone is said to have gone**, on its line of the cart,
  before the order. V1 leaves the line out of what it reads back and sends
  it all the same.
- **The game the food is for is a field**, there whenever the member has
  a game to name, and also when the menu is opened from a game's page,
  with that game chosen. V1 offers the games as links on a menu opened by
  itself, and nothing on one opened from a game.
- **A dish that names no category stands under «Бусад»** («Other» in
  English). V1's tab says «Other» in both.
- **A table and a time are chosen in a panel over the step.** V1 lists the
  tables on the page and takes the time from the browser's own field.
- **A time that went by while the step stood open is asked for again.** V1
  sends it.
- **No connection, no order**, and a slow order says that it is slow. V1
  writes at once and waits; an order made with no connection is made when
  the connection is back.
- **The order is read back on the step itself**, and «Хаах» leads to where
  the menu was opened from. V1 says «Захиалга амжилттай!» in passing and
  goes to the game's page, or home.

Kept from V1 as it is: the day and the clock are the phone's own; whether
a dish is served is asked of the day the order is made on, also when the
food is wanted tomorrow; an order is paid at the clubhouse; a visit to the
menu starts with an empty cart; the kitchen is sent each dish under its
Mongolian name, whatever language the member reads.

### Where they part from the design (14, 14b)

- **«QPay» cannot be chosen**, and says «Удахгүй»; the design draws it as
  a second choice.
- **A dish's name may take a second line and a third**; the design cuts it
  at one.
- **Words too long for their place take a second line before they are cut
  short**: a choice («Бэлэн болсон даруй» on a narrow phone), and the sum
  on «Захиалах». **The cart's sum is never cut**: too long to stand beside
  the button, it has the line to itself.
- **«Ресторанд ширээ» is missing where the restaurant has no table on
  record**, and the two other places share the row.
- **The table and the time are fields under their choices**, each with its
  panel; the design draws the choices alone.
- **Not in the design**: a dish that is not cooked today; a dish that has
  left the menu while it was in the cart; the 99; a menu that is slow,
  cannot be read or is empty; a search that finds nothing; the step with
  nothing left to send; an order that is on its way, slow, refused, or
  made with no connection; and the order read back.
- **On a phone narrower than the design** (under 350 points) a dish's
  picture is smaller, and «Захиалах» stands over «Болих».

Not in them: paying by QPay; the Korean names, which are searched and not
shown — the app reads in Mongolian and in English. An order's own page and
the member's orders are the app's own since the step after this one (see
«The member's orders»).

Checked in a browser only, with stand-in data, the database's part played
by a stand-in that keeps what is written to it. The menu was the 126
dishes in sixteen categories that the repository's seed script lists —
read out of the script as text; the script itself was not run — and beside
it menus made for this: one with everything odd at once (a dish and a
category under names longer than a phone is wide, a category called «all»,
a dish that names no category, one whose two names are the same, a picture
that does not load and one kept under an address of its own kind, a dish
for working days, a dish at 1₮ and one at 99,999,999₮, and entries that
are no dish: no name, no price, a price below nought or in words); a small
one; one of a single dish; the whole menu without a picture; an empty one;
one with every dish switched off; and none. The tables: six, none, forty,
and odd ones. At 390, 360 and 320 points wide in both languages, as a
member with games to name, one who waits for a seat in a game and has no
phone number on record, and one with no game at all: ninety-five states a
width, 570 pictures. With them, on the menu: the categories and the row
that slides; a search in Mongolian and in English, with spaces and
capitals, one that finds nothing, one let go of by a press on a category,
and a dish added while one is looked for; «+» and «−» up to the 99; the
game's field — its sheet, a game chosen and let go of, the menu opened
from a game's page, from the page of one that has teed off, and from an
address that names no game; a dish that leaves the menu, is switched off
or changes its price while it is in the cart, and the whole menu going; a
Friday turning into a Saturday with a dish for working days in the cart;
and a menu that cannot be read, cannot be read at first, never answers,
and answers late. On the checkout: each of the three places and the sheet
of tables — six, forty, odd ones, none on record, a list that cannot be
read or never answers, and a table that goes while the step is open; the
time's sheet, today and tomorrow, and a time that goes by while the step
stands open; each thing that stands in the way, and one put right; an
order taken — with a table and a time, for the course, and «Миний
захиалга» pressed after it; an order the database refuses, refuses once,
and fails; one that is slow, slow and then taken, and never answered; one
made with no connection, and again when it is back; «Засах», «Болих» and
the arrow; a dish that goes, changes its price or is no longer served
while the step is open, and all of them going; the longest name and the
largest sum; the fields filled past their lengths; the step's address
opened with nothing in the cart; and the ways in and out — from the hub
and from a game's page, an order sent, and «Хаах» back to where the menu
was opened from, after a slow order as well. What a press wrote was read
back from the stand-in: one order a press; a press after a refusal writes
under the same key; with no connection nothing is written; an order made
from a game's page names the game. The screens this step did not set out
to change — the club hub, a game's page, the step before joining a booked
tee time, the wizard that makes a game and the one that edits it, Account
with its sheets, the home, the lists and the notices — were pictured
before and after at the three widths, 165 pictures: 156 are the same, and
nine differ by the hyphen of «Clubhouse-д төлөх» on the join step and on
the wizard's last step, which this step set as a word's. With the last
change in, the 570 were taken again and held against the ones looked at:
444 are the same to the pixel; 57 differ by a spinner caught at another
turn or by a few pixels of drawing (a stand-in dish's picture, a rounded
corner); and 69 by what was put right after the first look, each looked at
again — the checkout's own words for a menu or tables that cannot be read,
a dish's name on three lines, a category's name cut short, «Бэлэн болсон
даруй» on two lines on the narrowest phone, the sum on a second line of
«Захиалах», and the cart's bar with its button under the sum. The rule and
the screens' model were also given records with one place wrong: four
stand-in menus — three dishes; a dozen, ten of them the restaurant's own;
the odd one; and the whole 126 — and their tables, each place of each in
turn holding what it should not, read on a working day and on a Saturday
in both languages: 444,280 readings, none stopped and none ran without an
end. A price with a fraction, and a tab for each of any number of
categories, came out of the first such pass and are answered in the rule.
Still to be seen on a phone, first: an order sent for real, with the
restaurant told first, and that the kitchen's screen shows it as it shows
one of V1's; the keyboard over the search and over the step's fields; the
two sheets and the phone's back gesture on each, and the gesture on an
order read back; the cart's bar, a choice on two lines and a sum on two
lines on a narrow phone, and with the phone's type set larger; the dishes'
pictures on a phone's own connection; and a slow and a lost connection as
they really are.

## The member's orders (15)

Two screens of the «Бусад» tab, with the bottom bar: the member's food
orders at `/club/orders`, and one order's own page over them at
`/club/orders/{id}`. Both only read; nothing is written by either. The
orders open from «Миний захиалга» on the club hub and from the same words
on the checkout once an order is taken; an order's page from
«Дэлгэрэнгүй» on its card and from its row under «Түүх». Until this step
the hub and the checkout led to V1's pages.

The rules are those of V1's two pages (`src/app.js`: `renderMyOrders`,
`orderStatusChip`, `renderOrderDetail`) and of the lines of V1's store
they go through (`onOrdersChanged`, `onOrderChanged`), written out once in
`packages/core/src/member-orders.js`, apart from any screen. V1's pages
are not rewired to it. `scripts/test-member-orders.mjs` keeps V1's own
lines as they stood on 2026-12-09 and holds the shared file to them; its
first test reads V1's two files and fails when one of those lines is no
longer there:

- **Whose an order is**: the member's who made it (`createdBy`), and
  nobody's where it names nobody.
- **The newest first**, by the moment each was made.
- **Where an order stands**, in V1's three words — «Хүлээгдэж байна»,
  «Төлөгдсөн», «Гүйцэтгэсэн» — and that whatever is neither paid nor done
  reads as waiting.
- **The four steps** — «Захиалсан», «Төлөгдсөн», «Бэлдэж байна», «Бэлэн» —
  and which of them are reached: an order waiting to be paid for stands at
  the second, one the kitchen has at the third, and a finished one has
  reached all four.
- **Where the food is brought**: a table, the course, and the terrace for
  anything else.
- **A line of an order**: the dish, how many, and what they come to; and
  the one line of dishes a row carries («Будаатай хуурга ×2, Кока-кола
  300мл ×2»).

What the two screens show is worked out in `src/club/orders-model.ts`,
with tests.

What is read, each where V1 keeps it (`src/data/orders.ts`,
`src/data/food.ts`), and only while the screen that asks for it is looked
at:

| What | Where |
|---|---|
| The newest 500 orders, for the list — and 1,000, 2,000, 4,000 or 8,000 once earlier ones are asked for | `orders/`, by key |
| The orders made in the last sixty hours, for the hub's row | `orders/`, by key |
| One order, for its page | `orders/{id}` |
| The restaurant's tables, while an order on its way names one (the list), or the page's order does | `tables/` |

And nothing else.

### How far back the list reads

V1's page reads every order the club has ever had, each time it is opened,
and picks the member's own out in the browser. The app asks for the newest
five hundred: an order's key is the moment it was made (`o_<ms>_…`), so
the database hands over the last so many by key, with no index to add.
What comes back is the club's orders of that stretch; the rule keeps the
member's own, and nobody else's is read past the name of who made it.

- **A read that hands over fewer orders than were asked for has read every
  order there is.** The list is then all of the member's orders, as V1's
  is, and no period is named.
- **A read that comes back full** says how far back it reaches —
  «Үзүүлж буй хугацаа: 4-р сарын 16 – өнөөдөр», from the moment in its
  earliest key — and offers «Өмнөх захиалгууд», which reads twice as many.
  What is on the screen stays there while the wider read is on its way.
  Where the earliest key says no moment, or one that is still to come, the
  line is «Сүүлийн үеийн захиалгыг үзүүлж байна.» and names no day.
- **After the widest read**, of eight thousand orders, a line says that
  earlier orders are not shown here («Үүнээс өмнөх захиалгыг энд
  үзүүлэхгүй.»).
- **None of the member's own in a full read** is «Энэ хугацаанд таны
  захиалга алга.», with the period and the same button. V1's «Танд
  захиалга алга байна» is said only when every order was read and none of
  them is the member's.
- **A wider read that fails** says so («Өмнөх захиалга уншигдсангүй. Дахин
  оролдоно уу.») over the same button, which asks again. Until it comes
  back the list is as it was last read, and no longer follows the
  database.

Asking the database for one member's orders alone needs an index on
`createdBy`, which is a change to the database rules and waits for a yes
(`TASKS.md`). With it the list would read the member's own orders and no
others, and the steps above would go.

### The list

From the top:

- **An order on its way**, on yellow — a card each, the newest first:
  «Идэвхтэй захиалга» with «Дэлгэрэнгүй», which opens the order's own
  page; the four steps in a row, with a tick on what is reached, a ring
  and its number on the step the order stands at, and the steps to come
  in grey; when it was made («Өнөөдөр · 12:40»), where the food is
  brought — the table by its name where the restaurant's tables still
  have it («Ресторанд ширээ · VIP өрөө») — and when it is wanted («Бэлэн
  болсон даруй», «Маргааш · 07:30»); each dish with how many and what
  they come to; and «Нийт дүн».
- **«Түүх»**: every other order of the member's, a row each — V1's line
  of dishes, twelve of them at most and «…» after those; when it was made
  and where it stands («05/09 13:10 · Гүйцэтгэсэн», the year before it
  when that is another one); and what it came to. A row opens the order's
  page.
- **How far back this reaches**, and «Өмнөх захиалгууд»: only where the
  read came back full (above).
- **With no order at all**: V1's «Танд захиалга алга байна» and «Хоол
  захиалах», which opens the menu.

Orders that cannot be read say so («Захиалга уншигдсангүй. Холболтоо
шалгаад дахин оролдоно уу.») with «Дахин оролдох», and a read that takes
long says that the network is slow. The list is live while it is looked
at: an order the kitchen finishes leaves its card and becomes the first
row of «Түүх» by itself, and a new order — made a moment ago by the
checkout, or on another phone — comes in on yellow. Looking away stops
the read; coming back asks again, and shows what there was until the
answer is there. Back leads to the hub.

A screen reader is told the four steps as one sentence («Захиалгын явц.
Захиалсан: дууссан. …»), each fact with its label, a row as its dishes,
its time, its state and its sum, and — where several cards each carry
«Дэлгэрэнгүй» — which order's it is, by when that one was made.

### An order's page

The order's card in full — titled «Идэвхтэй захиалга» while the order is
on its way, and by where it stands after that («Гүйцэтгэсэн») — and under
it who the order is for, their phone number, how it is paid for
(«Clubhouse-д төлөх», «QPay») and what was asked, each only where the
order says it. It is read live: a step the kitchen takes shows as it is
taken.

The page is the member's own order's. A key that keeps no order, an order
somebody else made, and an address that names no key at all — a word with
a dot or a space in it, or one every object answers to — all read
«Захиалга олдсонгүй.»; for the last of the three nothing is asked of the
database. Back leads to the member's orders, wherever the page was opened
from.

### On its way

One rule says it for the hub's row and for the list alike (`isOnWay`):
the kitchen has the order (`paid`) or it waits to be paid for
(`pending`); it was made no more than five minutes ahead of the phone's
clock — another device's clock may run a little fast; and no more than
twelve hours have gone by since it was made, or since the time the food
was asked for where that is later. After that the order is history, under
the word its record still says: one that nobody closed reads «Төлөгдсөн»
in «Түүх» the next day, and its page keeps the steps as they stood. The
clock is looked at every minute, so an order turns from a card into a row
while the screen is open.

The hub reads sixty hours back for its row. The app takes a time for
today or tomorrow, so an order of its own that is still on its way was
made no more than two days and those twelve hours ago. V1 takes a time on
any day: an order made there for a day further off stays on its way in
the list, and leaves the hub's row sixty hours after it was made.

### Where they part from V1's pages

The first seven are the shared rule's own (the head of
`packages/core/src/member-orders.js`), each with a test:

- **An order is known by the key it is kept under.** V1 reads the id
  written inside the record.
- **An order is read as far as it can be.** A line with no name is still a
  line, shown as «—»; a count that is none reads as one; a price that is
  none comes to no sum; a total that is no amount is shown as «–», not as
  nought. A name and a phone number are read to 200 letters, a note to
  2,000, and an order to its first two hundred lines.
- **Of two orders made the same moment the one with the later key comes
  first.** V1 leaves them as the database hands them over.
- **A time the food was asked for is read where it is one**: a day and a
  minute that there are. Anything else written there is not said. V1
  shows what is written.
- **An order is «on its way» for twelve hours**, as above. V1 has one list
  and no such thing.
- **An order's page is the member's own order's.**
- **Orders are read from the newest back, so many at a time**, as above.
  V1 reads them all.

And the screens' own:

- **The orders on their way stand apart, as cards**, and the others are
  rows under «Түүх», as the design draws them. V1 lists them all alike,
  each under a chip.
- **The moment an order was made and the time the food is wanted are said
  in words** («Өнөөдөр · 12:40», «Маргааш · 07:30»). V1's page shows the
  time as it is kept («2026-05-16T07:30») and does not say when the order
  was made.
- **The table is named** where the restaurant's tables still have it.
  V1's page says «Ресторанд ширээ» alone.
- **How the order is paid for is said** on its page. V1's page does not
  say it.
- **Both screens are read only while they are looked at**; the list's
  back leads to the hub and the page's to the list. V1's both lead home.
- **The hub's row and the checkout's «Миний захиалга» open the list**,
  where the order on its way is the card on top. Before this step they
  opened that order's page in V1.

Kept from V1 as it is: the second step is ticked «Төлөгдсөн» as soon as
the kitchen has the order, also when it is to be paid for at the
clubhouse (V1's record says `paid` for both); an order asked for a later
time stands at «Бэлдэж байна» from the moment it is made; a state the app
does not know reads «Хүлээгдэж байна», and such an order is not on its
way; the dishes are shown under the names they were saved with — the
Mongolian ones — whatever language the member reads; the game an order
was made for is not shown; and an order cannot be cancelled, or sent
again, from the app.

### Where they part from the design (15)

- **Several orders on their way are a card each**; the design draws one.
- **An order waiting to be paid for** stands at its second step; the
  design draws the one the kitchen has.
- **«Дэлгэрэнгүй» opens the order's own page**, which the design does not
  draw: the card again, with who the order is for under it.
- **An answer too long for its line takes a second one**, and on a phone
  narrower than the design «Бэлдэж байна» stands on two.
- **Not in the design**: how far back the list reaches and «Өмнөх
  захиалгууд»; the list with no order; orders that cannot be read, or are
  slow to come; a line of an order that says no name or no price.

Checked in a browser only, with stand-in data: sixteen sets of stand-in
orders — the design's own, one waiting to be paid for, three on their way
at once, orders asked for a later time and for a table, orders that say
odd things (a line with no name, a total that is none, a name and a note
longer than the page is wide, a state the app does not know), sixty in a
row, and reads that come back full at five hundred and at eight thousand —
and reads that fail, fail once, never answer or answer late. 121 states a
width, at 390, 360 and 320 points, in both languages; the three widths
agree, state by state, on every word, every address, and on what was read
and when each read stopped. Among them: an order served, removed, paid for
and made while the list is open; the clock turning an order into history;
every way in and out — the hub's row, «Дэлгэрэнгүй», a row of «Түүх», the
bar's «Бусад», another tab and back, an order's page opened by its address
alone, and the checkout's «Миний захиалга» from the hub and from a game's
page; and the addresses that name no order. No page of V1 was opened, and
nothing was written but by the checkout's own runs. The food menu and the
checkout were pictured again on this code, and the screens around them —
the hub in each of its stand-in sets, a game's page, the two wizards, the
join step, Account, the lists, the notices, score entry — before and
after: 783 pictures, of which 705 are the same, 9 show a spinner at
another point of its turn, 63 differ by a few pixels in a dish's or a news
item's picture or at a badge's edge, and 6 are the step's own change: the
checkout's «Миний захиалга» pressed, which opens the app's list now. Lines
of the rule changed on purpose — 166 of them — each made a test fail, and
so did 149 of the model; nine more changes to the rule were shown to give
the same answers and were not run. And the rule and the model were handed
orders with one place after another replaced by what it should not hold —
a word, a number, a list, nothing, a record of the wrong kind, a name
every object answers to, nine thousand orders at once — as the member and
as another: 485,016 readings, none stopped and none ran without an end.
Still to be seen on a phone, first: the two screens under the bar, and the
bar's «Бусад» from each; the phone's back gesture on the list opened from
the hub and from the checkout, and on an order's page opened from the list
and by its address; sixty rows and more under a finger; a real order
followed step by step while the kitchen works on it, with the restaurant
told first; the list with the phone's type set larger; and a slow and a
lost connection as they really are.

## Coaching (16)

One screen of the «Бусад» tab, with the bottom bar: coaching as a member
meets it, at `/club/coaching`. It opens from «Дасгалжуулагч» on the club
hub and from a lesson's notice; until this step both led to V1's page. It
is the first of three steps. A coach's own page with the times to book,
and the step that moves a lesson to another time, are the second, and the
app's too (see «A coach's page, booking a lesson and moving one» below);
a program's own page, with asking to join it and taking that back, is the
third (see «A program's page, joining and leaving»). A coach's own desk
came after the three, and is the app's too (see «A coach's own desk»).

**Three things on it are real.** There is no test system behind the app.
A lesson cancelled here is cancelled: its booking is gone from the
database V1 uses, the time is open to every member again, and the coach
is sent a notice their phone shows. A request to move a lesson that is
taken back is gone, and so is a lesson taken off the list. The screen was
tried with the data layer replaced, never against a lesson somebody has
booked.

The rules are those of V1's page (`src/coaching-page.js`: `renderHome`),
of its row for a program (`src/coaching-program-page.js`:
`programCardHTML`), of the notice it sends a coach (`src/app.js`:
`coachNotify`) and of the coaching writes in V1's store, written out once
in `packages/core/src/member-coaching.js`, apart from any screen, over the
arithmetic V1 runs too (`coaching.js`, `coaching-programs.js`). V1's pages
are not rewired to it. `scripts/test-member-coaching.mjs` keeps V1's own
lines as they stood on 2026-12-10 and holds the shared file to them; its
first test reads V1's four files and fails when one of those lines is no
longer there:

- **Which lessons are shown**: the member's own that have not begun, the
  soonest first, and one whose time the coach withdrew told apart from
  one that stands.
- **What can be done about a lesson**: «Цаг солих», or «Хүсэлтээ буцаах»
  where a request to move it waits; «Цуцлах» until twelve hours before it
  begins, to the millisecond, and from then on the line that says it is
  too late; and for a lesson left behind, «Жагсаалтаас хасах» alone.
- **The programs the member asked to join** — hidden since or not, the
  last asked for first — and **the programs on offer**: published, of a
  coach who is listed, the newest first.
- **A program's price line**: «Эхлэх үнэ …» from the lowest of several
  prices, the one price, or «Үнийг дасгалжуулагчаас асууна».
- **Who is listed as a coach**: switched on, and with a member's record;
  the one with the soonest open time first; and the lengths of lesson
  each names a price for.
- **The next open time**: not one that has begun, nor one that lies
  across a booked lesson; and how many open times come after it.
- **The three writes**, place by place, and **the notice a coach is
  sent** after a cancel — and that nobody is told of the other two.

What the screen shows is worked out in `src/coaching/coaching-model.ts`,
with tests.

What is read, each where V1 keeps it (`src/data/coaching.ts`,
`src/data/members.ts`), and only while the screen is looked at:

| What | Where |
|---|---|
| The coaches | `coaches/` |
| The member's lessons | `playerLessons/{member}` |
| The programs, each with its small picture | `coachPrograms/` |
| The programs the member asked to join | `playerPrograms/{member}` |
| The times of each coach who is listed, or whom a lesson of the member's names, from an hour back | `coachSlots/{coach}`, by key |
| The request to move a lesson, for each lesson whose time stands | `coachChanges/{coach}/{time}` |
| The public record of each coach a row names | `users/{coach}` |
| The phone number of a coach, while a lesson of theirs is too late to cancel | `userPrivate/{coach}/phone` |

And the database's clock (`src/data/clock.ts`), by which everything the
page says by the hour goes. Nothing else. The first four are asked for at
once; what they hold tells which of the others are wanted (`hubNeeds`,
`coachingState`), and the page is drawn when all of it is there, so that
a row is not drawn one way and a moment later another.

### The page

From the top:

- **«Миний хуваарь»**, for a member who is a coach taking bookings: the
  way to their own desk (16d).
- **«Миний хичээлүүд»**: the lessons to come, the soonest first. A lesson
  names its coach as the app's lists name a member («Н. Баярсайхан», with
  «НБ» in the square before it), says how long it is and what it costs
  («60 мин · 80,000₮» — the price is its time's, and is left out where the
  time names none), and when: the hour, and the day under it («10:00»,
  «Да 5/18»), by the phone's own clock. A day more than half a year off
  takes its year («2027 · Да 1/4»). Under it stands what can be done about
  the lesson (below).
- **«Миний бүртгүүлсэн сургалт»**: the programs the member asked to join,
  the last asked for first. A row is the program's small picture, its
  title, whose it is and for whom («О. Алтангэрэл · Дунд шат») and its
  price line.
- **«Сургалтууд»**: the programs on offer, the newest first, in the same
  rows.
- **«Дасгалжуулагчид»**: the coaches taking bookings, the one with the
  soonest open time first. A row names the coach, where they teach, what
  a lesson costs («30 мин 50,000₮ · 60 мин 80,000₮», or «Үнийг
  дасгалжуулагчаас асууна») and the next open time («Ойрын сул цаг: Бя
  5/16 · 10:00») with how many more come after it («+5»), or «Одоогоор
  сул цаг алга». With no coach at all it says «Одоогоор дасгалжуулагч
  бүртгэгдээгүй байна».

A part with nothing in it is not drawn, but for the coaches', as on V1's
page. A coach's row opens that coach's own page (16b), a program's row
the program's (16c) and «Миний хуваарь» the coach's own desk (16d), all
in the app.

Coaching that cannot be read says so («Дасгалжуулагчийн мэдээлэл
уншигдсангүй. Холболтоо шалгаад дахин оролдоно уу.») with «Дахин
оролдох», which starts over; a read that takes long says that the network
is slow. A coach's number is the one read the page does not wait on for
ever: one that cannot be read, or has not come in half a minute, is none,
and the line stands without it. The page is live while it is looked at: a
time a coach opens or withdraws, a lesson booked on another phone, a
request the coach grants or turns down, a program published or hidden and
a coach switched on or off each show by themselves. Looking away stops
every read; coming back asks again, and shows what there was until the
answers are there. The clock is looked at every minute, so a lesson
passes its twelve hours, and begins, while the page is open. Nothing is
said by the hour before the app has heard from the database's clock: the
page waits for it. Back leads to the hub.

A screen reader is told a lesson as one line — its coach, its day, its
hour, its length and price — and a program's row and a coach's as their
words in order, with how many more open times there are said in full
(«өөр 5 сул цаг»). A program's picture says nothing its title does not,
and is passed by.

### A lesson, and what can be done about it

- **«Цаг солих»** opens the step that moves the lesson
  (`/move-lesson/{coach}/{time}`, 16b). Only a lesson whose time stands
  is offered it.
- **A request to move it that still waits** is said under the lesson
  («Цаг солих хүсэлт илгээсэн: Бя 5/16 · 20:00»), and **«Хүсэлтээ
  буцаах»** stands where «Цаг солих» stood. It takes the request back at
  one press. Nobody is told, as in V1.
- **«Цуцлах»**, while the lesson is twelve hours off or more. It asks
  first — «Энэ хичээлийг цуцлах уу?», which lesson it is and what
  cancelling does («Н. Баярсайхан · Да 5/18 · 10:00. Энэ цаг дахин
  нээгдэж, дасгалжуулагчид мэдэгдэл очно.») — with «Хичээлийг цуцлах» and
  «Болих». The question goes by itself when the lesson can no longer be
  cancelled as the page then stands: its twelve hours have come, the
  coach withdrew the time, or it was cancelled on another phone.
  Cancelled, the lesson leaves the list, and «Хичээл цуцлагдлаа.» stands
  at the top until the next change, or until the page is left.
- **Too late to cancel**, from twelve hours before: «Өөрөө цуцлах хугацаа
  өнгөрсөн — дасгалжуулагчтайгаа холбогдоно уу.», and under it the
  coach's number where they have one («Залгах: 88110001»). Pressing it
  opens the phone's own dialler with the number in it; the app calls
  nobody. A number is one where it is six to fifteen figures, with a plus
  before them or none; anything else kept there is not shown.
- **A lesson whose time the coach withdrew** says «Дасгалжуулагч энэ
  цагийг хаасан.», and all that can be done with it is **«Жагсаалтаас
  хасах»**. A lesson that names no coach or no time that can be found
  reads the same way.

### The three changes

Each is V1's write, place by place (`cancelWrites` and `dropChangeWrites`
in `packages/core/src/coaching.js`, `dropLessonWrites` beside the rule),
sent as one write that is made whole or not at all:

| Pressed | Written |
|---|---|
| «Хичээлийг цуцлах» | The booking (`coachBookings/{coach}/{time}`), the member's own entry (`playerLessons/{member}/{coach}_{time}`) and any request to move the lesson (`coachChanges/{coach}/{time}`) are removed, and the time is open again (`coachSlots/{coach}/{time}/status`). Then the coach is sent a notice (`notifications/{coach}`) |
| «Хүсэлтээ буцаах» | The request is removed (`coachChanges/{coach}/{time}`) |
| «Жагсаалтаас хасах» | The member's own entry is removed (`playerLessons/{member}/{key}`) |

- **A change is checked before it is sent** (the shared rule). Nothing is
  written for a lesson the page did not offer the change for; and a
  cancel is not sent once the twelve hours have come by the database's
  clock at the moment of the press — the lesson then says that it is too
  late, as it would a minute on.
- **One change at a time** from a phone, and **none with no connection**
  (`src/data/coaching-changes.ts`): a change made with no connection
  would wait and be made later, unseen, so it is refused with «Интернэт
  холболтгүй байна. Холболтоо шалгаад дахин оролдоно уу.». While a change
  is on its way its button turns and says what it is doing («Цуцалж
  байна…», «Буцааж байна…», «Хасаж байна…»), no other button of the page
  can be pressed, and after eight seconds the lesson says that the
  network is slow. A press that finds an earlier change still on its way
  — the page was left and come back to meanwhile — is told to wait
  («Өмнөх өөрчлөлт дуусаагүй байна. Түр хүлээгээд дахин оролдоно уу.»).
- **The page stands still while a change is on its way.** The database's
  client shows a change as made the moment it is sent, and takes it back
  if the database refuses it; until the answer is there the page is as it
  was, so a lesson is not seen to go and then to come back.
- **A change the database refuses is said** under the lesson it was asked
  of — «Цуцалж чадсангүй. Дасгалжуулагчтайгаа холбогдоно уу», «Хүсэлтийг
  буцааж чадсангүй. Дахин оролдоно уу.», «Жагсаалтаас хасаж чадсангүй.
  Дахин оролдоно уу.» — and at the top of the page where that lesson is
  no longer listed.
- **The notice** is V1's record under V1's heading, «Хичээл цуцлагдлаа»,
  and its line says who and which lesson: the member's whole name, and
  the day and the hour («Тэмүүлэн Бат · 5-р сарын 18 · Даваа 10:00»), in
  the language the member's app speaks. The name is read from the words
  of the member's record alone, eighty letters of it at most, and a
  member with none is «—». The notice is started and not waited for, and
  one that cannot be written undoes nothing, as in V1; a coach who
  cancels a lesson of their own is sent none. It names V1's coaching page
  (`#/coaching`), which in the app is this screen.

### Where it parts from V1's page

The first seven are the shared rule's own (the head of
`packages/core/src/member-coaching.js`), each with a test:

- **A record is read as far as it can be, and copied before a rule reads
  it.** A coach, a time, a lesson and a program are taken in only where
  each is a record kept under a key that can stand in an address; a
  moment and an amount only where each is one — V1 reads the figures of
  whatever is written, so an amount below nought reads there as above it;
  a length that is neither thirty minutes nor sixty reads as sixty; a
  place, a title and a price's name are cut to the lengths the database
  holds them to (120, 80 and 40 letters); a level that is none of the
  four is «all», which is not said (V1's row says «Бүх түвшин» for it);
  and a picture longer than a small picture may be is none.
- **A lesson that names a coach or a time that cannot stand in an
  address** is a lesson whose time cannot be found: it is shown as
  withdrawn, and can only be taken off the list.
- **So many are listed and no more**: sixty coaches (the first by key), a
  hundred lessons (the soonest) and sixty programs in each of the two
  lists (the newest); and of one coach's times the soonest two thousand
  are read, with any beyond them that a lesson of the member's names. V1
  lists all there are.
- **A time that began more than an hour ago is not read.** No lesson is
  longer than an hour, so such a time can no longer lie across one still
  to come. A time's key is the moment it begins, so the database hands
  over those from a key on, with no index to add. V1 reads every time
  every coach has ever had.
- **Where V1 leaves an order to the database it is set**: of two lessons
  at one moment the earlier key comes first; of two programs made — or
  asked for — at one moment, the earlier key; and of two coaches with the
  same next time, or none, the one whose name comes first, by the name
  the row shows (V1: by the username), then the earlier key.
- **A program the member's list names twice is listed once.**
- **A change is checked before it is sent**, as above. V1 goes by what
  its page showed when it was drawn, sends the cancel, and is refused.

And the screen's own:

- **The page is live**, and read only while it is looked at. V1's is read
  once when it is opened, and again after each change made on it.
- **Only what a row shows is read**: the records of the coaches the rows
  name, and their times from an hour back. V1 reads every member's record
  and every time each time the page is opened.
- **A coach's number is asked for by itself**, and only while a lesson of
  theirs is too late to cancel.
- **A read that is refused is said**, with a way to ask again. V1 takes
  it for nothing: with the coaches unread, its page says that there are
  none.
- **A coach is named as the app's lists name a member** — «Н.
  Баярсайхан», with two letters in the square. V1's rows show the
  nickname and the member's picture.
- **A lesson's hour and day stand apart from its other facts**, the hour
  large. V1 writes one line («Маргааш · Бямба 10:00 · 60 мин · 80,000₮»).
- **A coach's place has a line of its own, and the price line is always
  there.** V1 writes both on one line, and says that the price is to be
  asked only where neither is set.
- **The cancel is asked about with what it does**, in the app's own
  sheet. V1 asks «Энэ хичээлийг цуцлах уу?» in the browser's own box.
- **The twelve hours are counted on the database's clock**, at the press
  as on the page. V1 counts on the phone's.
- **«Хүсэлтээ буцаах» and «Жагсаалтаас хасах» that are refused say so.**
  V1 draws its page again and says nothing.
- **The notice says the day whole** («5-р сарын 18 · Даваа 10:00»), for
  the coach reads it on whatever day they open it. V1 writes the day as
  its page words it («Маргааш · Бямба 10:00»). And where a member's
  record has no name V1 writes the member's id; the app writes «—».
- **The title stands alone.** V1's page has a line under it.
- **Back leads to the hub**; V1's to its services page.
- **A notice that names coaching's first page opens this screen**
  (`#/coaching`, to the letter). One that names a coach's desk
  (`#/coaching/me`) opens the desk (16d), and one that names any other
  page under it still opens V1's.

Kept from V1 as it is: «Цаг солих» is offered while a lesson stands,
also when it is too late to cancel it; a coach with no member's record is
not listed, and their programs are not on offer; a program the member
asked to join stays in their list when it is hidden, or its coach
switched off; a member who is a coach is listed among the coaches; the
programs come with their small pictures, all of them at once; a lesson
kept under another key than its coach's and its time's own is cancelled
by V1's write, which names that key, and is then a lesson left behind, to
be taken off the list; the titles, the places and the names of prices are
shown as they were saved, whatever language the member reads; and nothing
is booked, moved or joined from this screen.

### Where it parts from the design (16)

- **The weekday is the calendar's.** The design's «Мя 5/18» and «Ня
  5/16» are a Monday and a Saturday in 2026, and read «Да 5/18» and «Бя
  5/16».
- **A program's picture is its own**; the design draws a placeholder.
  With none, with one a phone cannot draw, or one that does not load, the
  box carries the mark of coaching.
- **Not in the design**: a request that waits, with «Хүсэлтээ буцаах»; a
  lesson too late to cancel, with the coach's number; a lesson whose time
  was withdrawn, with «Жагсаалтаас хасах»; the question before a cancel,
  and «Хичээл цуцлагдлаа.» after it; a change on its way, and one that
  was refused; «Миний хуваарь»; the page with no coach, no program or no
  lesson; and coaching that cannot be read, or is slow to come.
- **A row on a narrow phone.** The design draws each line of a row
  whole, at its own width. Where a phone is too narrow for one, nothing
  that is a fact is cut short: a line with dots in it goes on to a next
  line between two of its parts, never inside one — «30 мин 50,000₮ ·»,
  and «60 мин 80,000₮» under it (`DotLine`, the part the match pages
  break their lines with); a price that is a sentence goes on as a
  sentence does, and so does the line of a request that waits; and the
  next open time goes under its first words, whole, with its «+5» beside
  it. A name, a program's title and a coach's place take a second line,
  and only one longer than two lines ends in «…». V1's rows go on for as
  many lines as their words take.

Checked in a browser only, with stand-in data: thirteen sets of stand-in
coaching — the design's own, a lesson in every state it can be in, a
member with nothing booked, a club with no coach and one with no program,
a member who is a coach, the longest names, places and amounts the
database holds, records that say odd things (a lesson that names nobody, a
picture no phone can draw, a place of a hundred and twenty letters), a
club with more coaches, lessons, programs and open times than the page
lists, lessons too late to cancel with a number to call and without, one
on the edge of its twelve hours, and three coaches free at the same moment
— and reads that fail, fail once, never answer or answer late; the
database's clock ahead of the phone's, behind it, and never heard from.
104 states a width, at 390, 360 and 320 points, in both languages; the
three widths agree, state by state, on every word, every address, on what
was read and when each read stopped, on what was written and on the notice
that was sent, and the two languages on all of it but the words. Among
them: each of the three changes made, made slowly, refused and pressed
with no connection, a cancel refused after a wait and one never answered;
the question before a cancel answered both ways, and going by itself when
the twelve hours run out, the coach withdraws the time or another phone
cancels the lesson; a cancel whose notice cannot be written; a row turning
at its twelve hours, with the page's clock held still; a time opened,
taken and withdrawn, a lesson booked, a request granted and turned down, a
program published and hidden and a coach switched on and off, all while
the page is open; every way in and out — the hub's row, a notice, the
bar's «Бусад», another tab and back, the address alone; the rows and the
button that still open V1's pages; the dialler opening, and failing to;
and the order the Tab key goes in. Nothing was written but by the three
changes' own runs, and no page of V1 was opened but from those rows.
Before and after, 1,097 pictures of the screens around it — the hub, a
game's page, the wizard, Account, the notices, the lists, the food menu,
the checkout and the member's orders — and of the match pages, whose lines
the same part draws: 981 the same; 104 with the bottom bar a shade off at
the foot of a whole-page picture, a spinner at another point of its turn
or a few pixels of a picture; and twelve the hub's row and the notice,
which open the app's page now. Lines of the rule changed on purpose — 229
of them — each made a test fail, and so did 211 of the app's model, with
the two date functions and the notice's target; twelve more changes were
shown to give the same answers and were not run. And the rule and the
model were handed coaching with one place after another replaced by what
it should not hold — a word, a number, a list, nothing, a record of the
wrong kind, a name every object answers to — in three stand-in clubs, and
then the three changes against a stand-in: 704,676 readings, none stopped
and none ran without an end. Still to be seen on a phone, first: the
screen under the bar, and the bar's «Бусад» from it; the phone's back
gesture on the page opened from the hub and from a notice; a row whose
words do not fit — on a narrow phone, and with the phone's type set larger
— and where its lines then break; the dialler opening with the coach's
number in it; a hundred lessons under a finger; a real lesson cancelled, a
request taken back and a withdrawn lesson taken off the list, with the
coach told first; and a slow and a lost connection as they really are.

## A coach's page, booking a lesson and moving one (16b)

Three screens. A coach's own page, under the «Бусад» tab with the bottom
bar, at `/club/coaching/c/{coach}`: a coach's row on coaching's first page
opens it. And two steps over the whole phone, with no bottom bar:
`/book-lesson/{coach}/{time}`, which one of the times on a coach's page
opens, and `/move-lesson/{coach}/{time}`, which «Цаг солих» on a lesson
opens. Until this step each was V1's page, opened over the app. It is the
second of coaching's three steps. A program's page, with joining a
program and leaving it, is the third, and the app's too (see «A program's
page, joining and leaving» below), and so is a coach's own desk, which
came after the three (see «A coach's own desk»).

**Three presses are real.** There is no test system behind the app.
«Захиалах» books the time: it is the member's in the database V1 uses, no
other member can take it, and the coach is sent a notice their phone shows.
«Солих» moves a lesson: the time it had is open to every member again, and
the other is taken. «Хүсэлт илгээх» leaves the coach a request, which their
desk shows them to grant or to turn down. The screens were tried with the
data layer replaced, never against a coach's own times.

The rules are those of V1's page of a coach and of its two dialogs
(`src/coaching-page.js`: `renderCoach`, `bookDialog`, `changeDialog`), of
the coaching writes in V1's store that they call (`src/store.js`:
`bookCoachSlot`, `bookCoachSlots`, `moveCoachBooking`, `askCoachChange`)
and of the notice a coach is sent (`src/app.js`: `coachNotify`), written
out once in `packages/core/src/lesson-booking.js`, apart from any screen,
over the arithmetic V1 runs too (`coaching.js`, `coaching-programs.js`) and
beside the first page's rule (`member-coaching.js`). V1's pages are not
rewired to it. `scripts/test-lesson-booking.mjs` keeps V1's own lines as
they stood on 2026-12-10 and holds the shared file to them; its first test
reads V1's three files and fails when one of those lines is no longer
there:

- **Which coach has a page**: one who is switched on and has a member's
  record. Anyone else is «Ийм дасгалжуулагч олдсонгүй».
- **Which times the page shows**, and **which of them can be taken**: all
  that are still to come, day by day on the phone's own calendar; and of
  those the open ones that do not lie across a lesson somebody has booked.
- **The weeks of a series**: the same weekday and hour on the phone's own
  calendar, for two, three, four, six, eight or twelve weeks, each week
  with the coach's open time of the same length at that moment, or none.
- **What a booking writes**, week by week, each week a write of its own
  in order, and one that is refused undoing none of the others.
- **When a lesson moves at once, and when the coach is asked**: at once
  only onto an open time, and only while the member may still cancel the
  lesson themselves — twelve hours before it; a request otherwise, which
  may name any moment to come but the lesson's own.
- **Which open times a lesson can move to**: the coach's open times with
  the lesson's own time left out first — moving frees it, so a time that
  lies across it alone is one to take.
- **The three writes**, place by place, and **the notice a coach is sent**
  after each.

What each screen shows is worked out in `src/coaching/coach-model.ts`,
`book-model.ts` and `move-model.ts`, each with tests.

What is read, each where V1 keeps it (`src/data/coaching.ts`,
`src/data/members.ts`), by one hook for the three (`use-coach.ts`), live
and only while the screen is looked at:

| What | Where | Read by |
|---|---|---|
| The coach's public record as a member | `users/{coach}` | all three |
| The coach's times, from an hour back | `coachSlots/{coach}`, by key | all three |
| The coach's profile | `coaches/{coach}` | the page, the booking step |
| The coach's programs, each with its small picture | `coachPrograms/{coach}` | the page |
| The member's lessons | `playerLessons/{member}` | the move step |
| The request to move the lesson | `coachChanges/{coach}/{time}` | the move step |
| One time by itself, once, after a booking or a move that was not let through | `coachSlots/{coach}/{time}` | the two steps |

And the database's clock (`src/data/clock.ts`), by which a time is told to
be still to come and a lesson to be twelve hours off: nothing is asked
about the times, and nothing drawn, before the app has heard from it. A
coach whose member's record cannot be read fails the screen; a request
that cannot be read is a lesson with none. An address that names no coach
— or names something that cannot be a key — is told so at once, and
nothing is asked about it.

### A coach's page

From the top:

- **Who the coach is**: the square of their initials and their name as
  the app's lists name a member («Н. Баярсайхан»), where they teach, and
  what a lesson costs for each length they name a price for («30 мин
  50,000₮ · 60 мин 80,000₮», or «Үнийг дасгалжуулагчаас асууна»).
- **«Танилцуулга»**: what the coach says of themselves, line by line as
  they wrote it; several empty lines together are drawn as one. A coach
  who says nothing has no such part.
- **«Миний хуваарь»**, on a coach's page of their own alone: the way to
  their desk (16d).
- **«Сургалтууд»**: the coach's published programs, the newest first, in
  the first page's rows. A row opens the program's own page (16c). With no
  program the part is not drawn.
- **«Цагийн хуваарь»**: the coach's times still to come, a day at a
  time. A day is titled «Өнөөдөр · Баасан», «Маргааш · Бямба», and from
  the day after tomorrow on by its date and weekday («5-р сарын 17 ·
  Ням»), with the year where it is another («2027 оны 1-р сарын 4 ·
  Даваа»). Each time is a cell: the hour («10:00»), and under it how long
  the lesson is and what it costs («60 мин · 80,000₮», the price left
  out where the time names none). A time that cannot be taken — somebody
  has it, or a booked lesson lies across it — is on grey and says
  «Захиалагдсан»; it cannot be pressed. Pressing any other opens the
  step that books it. With no time to come the part says «Одоогоор сул
  цаг алга». Under the times: «Төлбөрийг дасгалжуулагчид шууд төлнө —
  аппаар төлөхгүй.»

A coach who looks at their own page sees it as a member does, but no cell
of it can be pressed: nobody books a lesson with themselves.

The page is live while it is looked at: a time opened, taken or
withdrawn, a program published or hidden, the coach's words changed and
the coach switched off — after which the page says «Ийм дасгалжуулагч
олдсонгүй» — each show by themselves. The clock is looked at every
minute, so a time that begins while the page is open leaves it. A page
that cannot be read says so («Дасгалжуулагчийн мэдээлэл уншигдсангүй.
Холболтоо шалгаад дахин оролдоно уу.») with «Дахин оролдох»; a read that
takes long says that the network is slow. Back leads to coaching's first
page; where the page was opened by its address alone, to the hub, which
the «Бусад» tab then has under it, as under an order's page.

The times are drawn as a list that makes only the days near the screen,
so a page of two thousand times is not drawn all at once. Three cells
stand in a row, two on a phone narrower than 350 points.
A screen reader is told the head as one line, and a cell as its day, its
hour and its facts («Маргааш · Бямба, 10:00, 60 мин · 80,000₮»).

### Booking a lesson

«Хичээл захиалах». From the top: the coach; the time, said whole
(«5-р сарын 16 · Бямба 10:00»), with its length and price; **«Давтах»**;
a note for the coach; and, held at the bottom edge, «Болих» and
«Захиалах».

- **«Давтах»** opens a sheet of V1's choices: «Зөвхөн энэ удаа», or
  «Долоо хоног бүр — 2 удаа», 3, 4, 6, 8 and 12. For more than once the
  step lists every week of the series before anything is booked: its day
  and hour, and at the end of the line «сул» where the coach has an open
  time of the same length then — with its price where that is another
  than the first week's («сул · 90,000₮») — or, in grey, «боломжгүй»
  where there is none. Only the weeks that say «сул» are booked.
- **The note** («Дасгалжуулагчид үлдээх үг (заавал биш)») is sent with
  the booking, three hundred letters of it at most; the field takes no
  more. It is sent on one line: a line's end in it becomes a space.
- Under them: «Төлбөрийг дасгалжуулагчид шууд төлнө — аппаар төлөхгүй.
  Хичээлээс 12 цагийн өмнө хүртэл өөрөө цуцалж болно.»

The step reads the coach's times live, as the page does. A time that is
taken when the step opens says «Захиалагдсан» and its button cannot be
pressed; one that is taken while the member looks at it says «Энэ цагийг
дөнгөж сая өөр хүн авчихлаа»; and it can be pressed again once the time
is open again. A time the coach withdrew, or one that has begun, says
«Энэ цаг боломжгүй болсон.» in place of the form, and a coach switched off
«Ийм дасгалжуулагч олдсонгүй». A member who opens a time of their own —
by its address, since their page offers none — is told «Өөрийнхөө цагийг
захиалах боломжгүй.» «Болих» and the header's arrow lead back to the
coach's page.

**«Захиалах»** books each week that has a time, one after the other.
While it does the button turns and says «Захиалж байна…», the form is
dimmed and cannot be touched, and the step is drawn as it stood at the
press. Then the step reads back what was booked: «Хичээл захиалагдлаа»,
for a series how many lessons were booked and how many were not («3
хичээл захиалагдлаа. 9 нь боломжгүй байлаа.»), the two lines about paying
and cancelling, the coach, and every week of the series — the booked ones
each with its length and price, the others in grey with «боломжгүй».
«Хаах» leads to coaching's first page, drawn from its top, where the
lesson now stands under «Миний хичээлүүд»; back from there leads to the
hub.

Nothing booked is said under the form, and the step stays as it is:
«Энэ цагийг дөнгөж сая өөр хүн авчихлаа» where the database says the
time is taken when it is asked again, «Энэ цаг боломжгүй болсон.» where
it is no longer there, and otherwise «Захиалж чадсангүй. Дахин оролдоно
уу».

### Moving a lesson

«Хичээлийн цаг солих». From the top: the coach, and when the lesson is
now, with its length and price; **«Сул цагаас сонгох»**; **«Эсвэл өөр цаг
хүсэх»**; a note for the coach; and, held at the bottom edge, what a
press will do, «Болих», and «Солих» or «Хүсэлт илгээх».

- **«Сул цагаас сонгох»**: the coach's open times, a day at a time, in
  the page's cells; one of them can be chosen, and is then navy. With
  none it says «Одоогоор сул цаг алга.»
- **«Эсвэл өөр цаг хүсэх»**: «Өдөр», picked on the app's calendar from
  today on, and «Эхлэх», picked on its clock — the hours from 06 to 23,
  the minutes in tens. Choosing a day or an hour lets go of an open time
  that was chosen, and choosing an open time of the day and the hour, as
  on V1's page.
- **What a press will do** is said before it: «Сул цаг сонгосон тул шууд
  солигдоно.», with «Солих», for an open time while the lesson is twelve
  hours off or more; «Хүсэлт дасгалжуулагчид очно. Зөвшөөрсний дараа цаг
  солигдоно.», with «Хүсэлт илгээх», for a day and an hour of the
  member's own, and for any time once the lesson is nearer than twelve
  hours. The clock is looked at every minute: a step open while the
  twelve hours run out turns from the one to the other by itself.
- A press with nothing chosen, or with a day and no hour, says «Сул цаг
  сонгох эсвэл өөр өдөр, цаг оруулна уу»; a day and an hour that are not
  to come, or are the lesson's own, «Өдөр, цагаа зөв оруулна уу».
  Nothing is sent for either.

**«Солих»** moves the lesson, and **«Хүсэлт илгээх»** leaves the request.
While either is on its way the button turns («Сольж байна…», «Илгээж
байна…») and the step is drawn as it stood at the press. Then the step
reads back what was done: «Цаг солигдлоо», the coach, the time the lesson
had and under it the time it has now («5-р сарын 18 · Даваа 10:00 →»,
«5-р сарын 16 · Бямба 10:00»), with the new time's length and price; or
«Хүсэлт илгээгдлээ», the two moments, and «Хүсэлт дасгалжуулагчид очно.
Зөвшөөрсний дараа цаг солигдоно.» «Хаах» leads back to coaching's first
page, where the lesson stands at its new time, or with its request and
«Хүсэлтээ буцаах».

The step is live too. An open time the member chose that is taken, or
withdrawn, while they look is let go of, and the step says which («Энэ
цагийг дөнгөж сая өөр хүн авчихлаа», «Энэ цаг боломжгүй болсон.»). A
lesson that already has a request waiting is shown with it («Цаг солих
хүсэлт илгээсэн: 5-р сарын 22 · Баасан 10:00») and no form: the request
is taken back on the first page. A lesson whose time the coach withdrew
says «Дасгалжуулагч энэ цагийг хаасан.», and an address that names no
lesson of the member's still to come «Ийм хичээл олдсонгүй».

A move the database refuses says why as a booking does, or «Сольж
чадсангүй. Дахин оролдоно уу» — V1's words for a request that is refused
too.

### The three changes

Each is V1's write, place by place (`bookingWrites`, `moveWrites` and
`changeRequestWrites` in `packages/core/src/coaching.js`), sent as one
write that is made whole or not at all:

| Pressed | Written |
|---|---|
| «Захиалах» | For each week booked, one write: the time is taken (`coachSlots/{coach}/{time}/status`), the booking says who and when it was made, with the note (`coachBookings/{coach}/{time}`), and the lesson is on the member's own list (`playerLessons/{member}/{coach}_{time}`). Then, once, the coach is sent a notice (`notifications/{coach}`) |
| «Солих» | One write: the lesson's booking, the member's entry and any request for it are removed and its time is open again, and the other time is taken, with its booking and the member's entry, as for a lesson booked. Then the coach is sent a notice |
| «Хүсэлт илгээх» | The request: who asks, the moment asked for and when it was asked, with the note (`coachChanges/{coach}/{time}`). Then the coach is sent a notice |

- **A change is checked before it is sent** (the shared rule), against
  what is read at the press and by the database's clock. Nothing is
  written for a coach who is no longer listed, for a time that is no
  longer to come or no longer open, for a lesson the first page would
  not offer «Цаг солих» for, or for a member's own time.
- **What the member was shown is what is sent.** A lesson that could be
  moved at once when the step was drawn and can no longer be at the press
  is not moved, and is not turned into a request unasked: the step says
  «Өөрөө солих хугацаа өнгөрсөн. Дасгалжуулагчид хүсэлт илгээж болно.»,
  and from then on offers the request.
- **One change at a time** from a phone, and **none with no connection**
  (`src/data/coaching-changes.ts`), as on the first page. In a series the
  connection is asked after again before every week but the first, and
  once it is gone the weeks still to come are not tried: they are read
  back as not booked.
- **A slow change can be left.** After eight seconds the step says that
  the network is slow and that leaving takes nothing back («Хаасан ч
  захиалга цуцлагдахгүй.», «Хаасан ч өөрчлөлт цуцлагдахгүй.», «Хаасан ч
  хүсэлт цуцлагдахгүй.»), and «Болих» becomes «Хаах»; until then neither
  it nor the header's arrow nor the phone's back button leaves the step,
  and the swipe back is off for as long as the change is on its way. A
  change that is made, or refused, after the member left is told to
  nobody: the first page shows the lesson as it then is.
- **The notices** are V1's records under V1's headings, in the language
  the member's app speaks, each naming the member by their whole name and
  the day whole: «Шинэ хичээлийн захиалга» («Тэмүүлэн Бат · 5-р сарын 16
  · Бямба 10:00 · 60 мин», and for a series « · долоо хоног бүр, 3
  хичээл» after it), which opens V1's coaching page — in the app,
  coaching's first page; and «Хичээлийн цаг солигдлоо» and «Цаг солих
  хүсэлт» («Тэмүүлэн Бат: 5-р сарын 18 · Даваа 10:00 → 5-р сарын 16 ·
  Бямба 10:00»), which open the coach's desk — the app's own since 16d.
  A notice is
  started and not waited for, and one that cannot be written undoes
  nothing, as in V1.

### Where they part from V1's pages

The first ten are the shared rule's own (the head of
`packages/core/src/lesson-booking.js`), each with a test:

- **A coach's record, times and programs are read as the first page reads
  them**: as far as each can be, the times from an hour back and the
  soonest two thousand, sixty programs. What a coach says of themselves
  is shown to its six hundred letters.
- **An order V1 leaves to the database is set**: of two programs made at
  one moment the earlier key comes first.
- **A booking is checked before it is sent**, as above. V1 sends what its
  page showed when it was drawn.
- **A lesson is repeated only for one of V1's own choices of weeks**;
  anything else is once, and so is a series that would run past the last
  moment a calendar has.
- **The first week of a series is the time that was pressed**, whenever
  it begins. V1 looks the first week up by the minute as well, so a time
  that does not begin on a whole minute is told there as taken.
- **A note is cut between two letters**, never inside one, to its three
  hundred; V1 cuts at three hundred wherever that falls.
- **The moment a booking or a request carries is the database clock's**,
  not the phone's own.
- **When nothing was booked, why is said as far as it is known**: taken
  or withdrawn only where the database says so when it is asked again,
  and otherwise that the booking could not be made. V1 says that somebody
  took the time, whatever the reason.
- **A lesson is moved only where the first page offers it**: one whose
  time stands, still to come, with no request waiting.
- **What the member was shown is what is sent**, as above. V1 decides
  once, when its dialog opens.

And the screens' own:

- **What was booked or moved is read back on the step**; V1 says it in a
  line that goes by itself. After a booking V1 too leads to its coaching
  page; the app's is then drawn from its top, where the lesson is.
- **The steps are live.** V1's dialogs show the times as they were when
  the page was drawn; here a time taken or withdrawn meanwhile says so
  before anything is pressed.
- **A step has an address of its own**, so one can be opened for a time
  the page would not offer: a member's own says that it cannot be
  booked, and a taken one says so with its button off.
- **In a series a later week says its own price** where it is another
  than the first week's; V1 lists the weeks without one.
- **In English, how many were booked** reads "Booked: 3. Not available:
  9.", which is right for one lesson too; V1's English says "1 lessons
  booked." The Mongolian is V1's own.
- **A request's time is picked**, on a calendar from today on and a clock
  of the hours from 06 to 23 with the minutes in tens; V1 takes any day
  and minute typed. The step labels a day as the page does, «Өнөөдөр ·
  Баасан».
- **A cell in the move step says its length and its price**; V1's says
  the length alone.
- **The note's field has room for several lines**; what is written in
  it is sent on one, as V1's field of one line has it.
- **A coach's place has a line of its own, and the price line is always
  there**, as on the first page. What a coach says of themselves is
  drawn line by line as they wrote it, several empty lines as one. And a
  day is written as the app writes days («5-р сарын 17 · Ням», with its
  year where that is another); V1 writes «5-р сар 17 · Ням».
- **What is still to come, and a lesson's twelve hours, are counted on
  the database's clock**; V1 counts on the phone's.
- **A series is stopped by a lost connection**: the weeks not yet sent
  are not tried. V1 sends each week as its turn comes, connection or
  none.
- **The notices say the day whole**, as the first page's does («5-р
  сарын 16 · Бямба 10:00»); V1 writes the day as its page words it
  («Маргааш · Бямба 10:00»).

Kept as V1 has them, on purpose: a series goes by the phone's own
calendar; a request may name a moment at which the coach has another
lesson, and a day and an hour picked that happen to be those of an open
time are still a request; a coach who was switched off since can still
have a lesson moved onto their open times; the page does not say which of
the taken times is the member's own; before anything is chosen the move
step's line and button already speak of a request; and the general line
about cancelling stands under a lesson that is nearer than twelve hours
too.

### Where they part from the design (16b)

The design canvas draws coaching's first page and none of these three.
They are put together from the app's own pieces in that page's language
(`coach-parts.tsx`): the head of a person, a day's times as cells, a week
of a series as a line, and the wizard's fields, sheets and buttons for the
two steps. What V1's page holds is what they hold.

- **On a narrow phone** nothing that is a fact is cut short. A cell's
  line of facts goes on to a next line between two of them, and every
  cell of a row grows as tall as the tallest; a moment too long for its
  line goes on between its day and its hour — «2027 оны 1-р сарын 12 ·»,
  and «Мягмар 08:00» under it (`DotLine`); under 350 points a row holds
  two cells and a step's two buttons stand one over the other, the main
  one first. Only a name and a coach's place end in «…», and only past
  their second line.

Checked in a browser only, with stand-in data: the first page's sets of
stand-in coaching — the design's own, a lesson in every state it can be in,
a member who is a coach, the longest names, places and amounts the database
holds, records that say odd things, a club with more coaches, times and
programs than a page lists, a coach with one time — and with them a coach
switched off, one with no member's record and an address that names nobody;
reads that fail, fail once, never answer or answer late; the database's
clock ahead of the phone's, a third of a second behind it, and never heard
from. 230 states a width — 64 of the page, 79 of booking, 87 of moving — at
390, 360 and 320 points in both languages, 3,036 pictures; the three widths
agree, state by state, on every word, every address, on what was read and
when each read stopped, on what was written and on the notice that was
sent, and the two languages on all of it but the words. Among them: a
lesson booked once and for two, six and twelve weeks, a half-hour one, one
with a note of two lines and one with a note cut to its three hundred
letters, by another member, and with a notice that cannot be written; a
booking made slowly, left while it is slow, refused, refused once and then
let through, refused with the time asked after in vain, never answered, and
pressed with no connection; a series with its first week refused, its
second, and every one, and with the connection lost in the middle of it; a
time somebody has, one across a lesson, one begun, a coach's own and a
switched-off coach's, each opened by its address; a time taken, withdrawn
and opened again while the step is looked at, a week of a series taken
meanwhile, a time that begins under the step with the page's clock held
still, and the press that comes a moment after another member's; a lesson
moved onto an open time — made, made slowly, left while it is slow,
refused, refused after a wait, never answered and pressed with no
connection — and asked to be moved, to an open time and to a day and an
hour: made, made slowly and refused; a day and an hour that are half
chosen, gone by, or the lesson's own; the twelve hours running out under
the step, and the press in the minute the step has not yet turned; a
request answered, a lesson cancelled, its time withdrawn and a request made
from another phone, all while the step is open; every way in and out — a
coach's row, a time, «Цаг солих», the arrow, «Хаах», «Болих», the phone's
own way back, another tab and back, the address alone — and where each
leaves the member; the rows that still open V1's pages; and the order the
Tab key goes in. Nothing was written but by the three presses' own runs,
and no page of V1 was opened but from those rows. Before and after, 1,557
pictures of the screens around them — the hub, a game's page, the two
wizards with their clock sheet, the step before joining, Account, the
notices, the lists, the food menu, the checkout, the member's orders and
every state of coaching's first page: 1,429 the same; 116 with the bottom
bar a shade off at the foot of a whole-page picture, a spinner at another
point of its turn or a few pixels of a picture; and twelve a coach's row
and «Цаг солих», which open the app's own screens now — and of what the
first page read, wrote and opened in each of its states, nothing else
changed. Lines of the rule changed on purpose — 199 of them — each made a
test fail but ten, which give the same answers; and of 242 in the app's
three models, the first page's model where the new screens share it, the
date helper and the word a booking leaves, each did but two, which give the
same answers too. And the rule and the three models were handed a coach's
record, their times and programs, a member's lessons and the requests kept
for them with one place after another replaced by what it should not hold —
a word, a number, a list, nothing, a record of the wrong kind, a name every
object answers to — in three stand-in clubs, and then the three presses
against a stand-in: 521,353 readings, none stopped and none ran without an
end. That pass found three things, each set right and held by a test since:
a series from a time on the calendar's last day listed weeks that have no
day; a request for an open time kept with half a millisecond was answered
with another moment than it wrote; and an open time at the lesson's own
moment, kept under another key, could be moved to where V1 refuses it.
Still to be seen on a phone, first: the three screens under the bar and
over it, and the bar's «Бусад» from each; the phone's back gesture on the
page, on a step and after a press; the keyboard over the note, and the
button above it; the sheet of weeks, the calendar and the clock under a
finger; a long page of a coach's times; a row, a moment and a button whose
words do not fit — on a narrow phone, and with the phone's type set larger;
a real lesson booked, moved and asked to be moved, with the coach told
first; and a slow and a lost connection as they really are.

## A program's page, joining and leaving (16c)

Two screens. A program's own page, under the «Бусад» tab with the bottom
bar, at `/club/coaching/p/{coach}/{program}`: a program's row on
coaching's first page and on a coach's page opens it. And a step over the
whole phone, with no bottom bar: `/join-program/{coach}/{program}`, which
«Бүртгүүлэх» on the page opens. Until this step both were V1's page and
its dialog, opened over the app. It is the third of coaching's three
steps for a member. A coach's own desk came after them, and after it
the form that makes a program and changes one (16d, both below).

**Two presses are real.** There is no test system behind the app.
«Бүртгүүлэх» on the step asks to join: the request is kept for the coach
under the member's name, at the price chosen, in the database V1 uses,
the program is on the member's own list, and the coach is sent a notice
their phone shows. «Бүртгэлээ цуцлах» on the page takes the request back,
and the coach is told that too. The screens were tried with the data
layer replaced, never against a coach's own programs.

The rules are those of V1's page of a program and of its dialog
(`src/coaching-program-page.js`: `renderProgramPage`, `joinDialog`), of
the two writes in V1's store that they call (`src/store.js`:
`enrollInProgram`, `leaveProgram`) and of the notice a coach is sent
(`src/app.js`: `coachNotify`), written out once in
`packages/core/src/program-joining.js`, apart from any screen, over the
shapes V1 runs too (`coaching-programs.js`) and beside the first page's
rule (`member-coaching.js`). V1's pages are not rewired to it.
`scripts/test-program-joining.mjs` keeps V1's own lines as they stood on
2026-12-10 and holds the shared file to them; its first test reads V1's
files and fails when one of those lines is no longer there:

- **Who is shown a program**: anyone, while it is published and its coach
  takes bookings; and, whatever has become of it since, its coach, an
  admin, and a member who asked to join it. One with no title, or of a
  coach with no member's record, is nobody's to see: «Ийм сургалт
  олдсонгүй».
- **Its prices**, up to six, each known by the place it is kept at, with
  «Тохирно» where no amount is set.
- **Who can ask to join**: anyone but its coach, while it is on offer,
  who has not asked already — where it has a price a request can name.
- **What a request writes**, and **what taking it back writes**, place by
  place, and **the notice a coach is sent** after each.

What each screen shows is worked out in `src/coaching/program-model.ts`
and `join-program-model.ts`, each with tests.

What is read, each where V1 keeps it (`src/data/coaching.ts`,
`src/data/members.ts`), by one hook for the two (`use-program.ts`), and
only while the screen is looked at:

| What | Where | Read by |
|---|---|---|
| The coach's public record as a member, once | `users/{coach}` | both |
| The coach's profile, live | `coaches/{coach}` | both |
| The program, live | `coachPrograms/{coach}/{program}` | both |
| The member's own request to join it, live | `coachEnrollments/{coach}/{program}/{member}` | both |
| The program on the member's own list, live | `playerPrograms/{member}/{coach}_{program}` | the page |
| The poster, once, where the program says it has one | `coachPosters/{coach}/{program}` | the page |
| The coach's phone number, once each time a request of the member's comes to stand | `userPrivate/{coach}/phone` | the page |

And, for the step, the database's clock (`src/data/clock.ts`), by which a
request's moment is told: nothing is drawn, and nothing can be asked,
before the app has heard from it. A coach whose member's record cannot be
read fails the screen; a poster that cannot be read is none, and neither
it nor the coach's number is waited for. An address that names no program
— or names something that cannot be a key — is told so at once, and
nothing is asked about it.

### A program's page

«Сургалт». From the top:

- **For a member who has asked to join**, first: what they asked for («Та
  бүртгүүлсэн: 4 хичээл · 480,000₮» — the name alone where no amount is
  set, «—» for a request that names nothing), «Дасгалжуулагч тантай
  холбогдоно.», the coach's number where they have one («Залгах:
  88110001», which opens the phone's own dialler; the app calls nobody)
  and «Бүртгэлээ цуцлах».
- **The poster**, for a program that has one, in a box as wide as the
  tile's words — no wider than 420 points, as V1 draws it — and of the
  picture's own shape, the picture whole inside it: no lower than 120
  points, and no taller than one and a quarter times its width, so that
  a tall poster does not push the page away. Until the poster has been
  read and drawn, the small picture a program's row has stands in its
  place, softened while the poster is on its way; a poster that cannot
  be read or drawn leaves the small picture there, and a program with
  neither has no box. Pressing the poster shows it over the whole phone,
  as large as the phone shows it whole; a press anywhere, the cross in
  the corner and the phone's back button close it.
- **The program's name**, and under it for whom it is («Анхан шат», «Дунд
  шат», «Ахисан шат»; nothing for every level) and «Нуусан» where it is
  not on offer — which its coach, an admin and a member who asked still
  see.
- **Whose it is**: the square of initials and the coach's name as the
  app's lists name a member, a row that opens the coach's own page; for a
  coach who takes no bookings it is the name alone.
- **«Танилцуулга»**: what the program says of itself, line by line as it
  was written. A program that says nothing has no such part.
- **«Үнэ»**: each price a line, its name and what it costs («10 хичээл»,
  «1,200,000₮»; «Тохирно» where no amount is set). Where no price is
  listed, or none that a request can name, «Үнийг дасгалжуулагчаас
  асууна». For a program several learn on one fee, «Нэг төлбөрөөр 2
  хүртэл хүн хамт суралцана.» Then «Төлбөрийг дасгалжуулагчид шууд төлнө
  — аппаар төлөхгүй.», and **«Бүртгүүлэх»** where the member can ask.
- **For the program's own coach**: «Энэ бол таны сургалт.», and two rows
  — «Засах», which opens the form the program is changed with (16d, «A
  coach's program form»), and «Миний хуваарь», the coach's own desk
  (16d). Nobody asks to join their own. Back from that form with the
  program saved, the page says at its top what the save came to
  («Нийтлэгдлээ», or «Хадгалагдлаа — гишүүдэд харагдахгүй») until it is
  left.

The page is live while it is looked at: a program published or hidden,
its name, words and prices changed, its coach switched on or off, and a
request made on another phone of the member's or taken off the list by
the coach, each show by themselves. For a member who has not asked, a
program that is hidden while they look becomes «Ийм сургалт олдсонгүй».
The poster is read again when the program's small picture is another,
which a new poster brings with it. A page that cannot be read says so
(«Дасгалжуулагчийн мэдээлэл уншигдсангүй. Холболтоо шалгаад дахин
оролдоно уу.») with «Дахин оролдох»; a read that takes long says that the
network is slow. Back leads to where the page was opened from; where it
was opened by its address alone, to the hub, which the «Бусад» tab then
has under it, as under an order's page.

A screen reader is told the head as one line — the name, for whom, and
that it is hidden — a price as its name and its amount, and the poster as
«Зурагт хуудас» with what pressing it does; the small picture, which says
nothing the name does not, is passed by.

### Asking to join

«Сургалтад бүртгүүлэх». From the top: which program and whose;
**«Үнэ»**, the program's prices to choose one of — the first there is to
ask for is chosen to begin with, and a price no request can name is on
grey and cannot be chosen; «Нэг төлбөрөөр … хамт суралцана.» where it
applies; **the note** («Дасгалжуулагчид үлдээх үг (заавал биш)», up to
three hundred letters, sent on one line as V1's field has it); and how
the request is answered and how the coach is paid («Дасгалжуулагч таны
хүсэлтийг хараад тантай холбогдоно. Төлбөрийг дасгалжуулагчид шууд төлнө
— аппаар төлөхгүй.»). Held at the bottom edge: «Болих» and
**«Бүртгүүлэх»**.

After the press the step reads back what was asked: «Бүртгүүллээ», on
yellow with the same two sentences — the rest waits on the member, to
hear from the coach and to pay them — and under it the program, the price
(«4 хичээл · 480,000₮») and the coach. «Хаах» leads back to the program's
page, which begins at its top, where the request is said.

The step is live too. A price that is changed, renamed or removed while
the member looks changes in the list; where it is the one that was
chosen, none is chosen any more, the step says «Сонгосон үнэ өөрчлөгдсөн
байна. Дахин сонгоно уу.» and «Бүртгүүлэх» waits for a choice. A program
that is hidden, or whose coach is switched off, while the step is open
says «Энэ сургалтын бүртгэл хаагдсан байна.»; one that was never on
offer, «Ийм сургалт олдсонгүй». A member whose request already stands is
told what they asked for, and the program's own coach «Өөрийнхөө
сургалтад бүртгүүлэх боломжгүй.» A program with no price a request can
name says «Үнийг дасгалжуулагчаас асууна», and its «Бүртгүүлэх» cannot be
pressed.

### The two changes

Each is V1's write, place by place (`enrollWrites` and `unenrollWrites` in
`packages/core/src/coaching-programs.js`), sent as one write that is made
whole or not at all:

| Pressed | Written |
|---|---|
| «Бүртгүүлэх» | The request — the place the price is kept at, its name and its amount as they are kept there, the moment, and the note where there is one (`coachEnrollments/{coach}/{program}/{member}`) — and the program on the member's own list (`playerPrograms/{member}/{coach}_{program}`). Then the coach is sent a notice (`notifications/{coach}`) |
| «Бүртгэлээ цуцлах» | The request is removed, and the program taken off the member's own list where it stands there. Then the coach is sent a notice |

- **A request is checked before it is sent** (the shared rule), against
  the coach, the program and the member's own request as they are read at
  the press. Nothing is written for a program that is no longer on offer,
  for one's own, where a request already stands, or for a price that no
  longer reads as the member was shown it.
- **What the member was shown is what is sent**: the price by its place,
  under the name and at the amount the step showed. Where the database
  holds another by then, nothing is asked and the member chooses again.
- **Taking a request back is asked about first**: «Энэ сургалтын
  бүртгэлээ цуцлах уу?», with the program and what was asked for under it
  («Богино тоглолтын сургалт · 3 сар · 900,000₮. Дасгалжуулагчид мэдэгдэл
  очно.»), «Бүртгэлээ цуцлах» and «Болих». Once it is taken back the page
  says «Бүртгэл цуцлагдлаа» until it is left, and offers «Бүртгүүлэх»
  again while the program is on offer. A press that is turned down
  because the request was gone already — the coach took it off the list a
  moment before — is told the same way: the request no longer stands,
  which is what the member asked for.
- **One change at a time** from a phone, and **none with no connection**
  (`src/data/coaching-changes.ts`), as on the first page.
- **A slow change can be left.** While a request is on its way «Болих»
  reads «Хаах», on grey. After eight seconds the step says that the
  network is slow and that leaving takes nothing back («Хаасан ч хүсэлт
  цуцлагдахгүй.»), and «Хаах» can be pressed; until then neither it nor
  the header's arrow nor the phone's back button leaves the step, and
  the swipe back is off for as long as the request is on its way. On
  the page the button says «Цуцалж байна…», and after eight seconds the
  slow network is said under it; the page can be left at any time, and a
  request that is taken back, or not, after the member left is told to
  nobody: the page shows it as it then is.
- **Why nothing was changed is said** over the step's buttons, and under
  the page's: the program closed, a request there already («Та энэ
  сургалтад бүртгүүлсэн байна.»), the price changed, no connection, or
  that it did not go through («Бүртгүүлж чадсангүй. Дахин оролдоно уу»,
  «Бүртгэлээ цуцалж чадсангүй. Дахин оролдоно уу.»).
- **The notices** are V1's records under V1's headings, in the language
  the member's app speaks, each naming the member by their whole name:
  «Сургалтад бүртгүүллээ» («Тэмүүлэн Бат · Анхан шатны багц сургалт · 10
  хичээл») and «Сургалтын бүртгэлээ цуцаллаа» («Тэмүүлэн Бат · Анхан
  шатны багц сургалт»). Both open the coach's desk — the app's own since
  16d. A notice
  is started and not waited for, and one that cannot be written undoes
  nothing, as in V1.

### Where they part from V1's pages

The first eight are the shared rule's own (the head of
`packages/core/src/program-joining.js`), each with a test:

- **A program is read as the first page reads one**: as far as it can
  be. What it says of itself is shown to its thousand letters; how many
  learn on one fee is a whole number from two to ten, and anything else
  is one; and of a request, the price's name and amount are read as a
  program's are.
- **A price is known by the place it is kept at**, and a request names
  that place. V1 counts the prices it lists.
- **A price can be asked for only where a request for it can be kept as
  the member is shown it**: at one of the six places, under a name of at
  most forty letters, with an amount that is the whole number the page
  says. Any other is listed, as V1 lists it, and is none to choose.
- **A request is checked before it is sent**, as above. V1 sends what its
  page showed when it was drawn.
- **A note is cut between two letters**, as a lesson's is.
- **A request's moment is the database's clock's**, not the phone's.
- **A request is taken back by removing what is there of it**: the
  request, and the program on the member's list where it stands there.
  V1 always removes both.
- **When nothing was asked, why is told**, as above. V1 has one line for
  all.

And the screens' own:

- **Both are live.** V1's page is drawn once, and again after a press.
- **The price is chosen on the step.** V1's page has the choice, and its
  dialog names the price that was chosen; the app's page lists the prices
  and the step asks for one. Both begin with the first — the app with the
  first there is to ask for.
- **What was asked is read back** on the step until «Хаах». V1 says
  «Бүртгүүллээ» for a moment over its page.
- **A member who has asked is told so first on the page**, with the
  coach's number on a line of its own and the way to take the request
  back. V1 says it under the prices.
- **The question about taking a request back names the program and what
  was asked**, and says that the coach is told. V1 asks the question
  alone.
- **«Бүртгэл цуцлагдлаа» stays on the page** until it is left, and is
  said as well where the request was gone already. V1 says it for a
  moment over its page.
- **Taking a request back that could not be made says so in its own
  words**; V1 uses a lesson's line.
- **The poster's box has the picture's own shape**, within the bounds
  above.
- **The coach's row leads to the coach's page only where there is one**:
  a coach who takes no bookings has none, in V1 either, where the link
  leads to «Ийм дасгалжуулагч олдсонгүй».
- **The coach's number is asked for by itself**, and only once a request
  of the member's stands; a number is one where the first page would show
  it as one.
- **The note has room for several lines** while it is written, and is
  sent on one, as V1's.
- **A member nobody can name is «—»** in a notice; V1 writes the member's
  id.
- **Back leads to where the page was opened from**; V1's to coaching's
  first page.
- **One change at a time, none with no connection, and a slow one can be
  left**, as above.

Kept from V1 as it is: who is shown a program and who can ask to join it;
the words of the page, of the dialog and of the notices; that a program's
own coach is shown the ways to change it and to their desk; that the
prices are listed to one who cannot ask, and «Нуусан» said to one who
still sees a program that is not on offer; and that the poster comes by
itself after the page, the small picture standing in for it.

Known, and left as it is for now:

- **The poster cannot be made larger than the phone shows it whole**:
  there is no pinching it wider. V1 has no way of its own either, but a
  phone's browser lets its page be pinched wider, and an app is not
  pinched.
- **A program on a member's own list with no request of theirs behind
  it** — which neither V1's writes nor the app's leave — is still listed
  under «Миний бүртгүүлсэн сургалт» on coaching's first page, and its
  page offers «Бүртгүүлэх», which, pressed, sets both right again.
- **«Миний бүртгүүлсэн сургалт» does not say what was asked for**; the
  program's page does.
- **A page opened by its address alone** has the hub under it, not
  coaching's first page.

### Where they part from the design (16c)

The design canvas draws coaching's first page and neither of these two.
They are put together from the app's own pieces in that page's language
(`program-parts.tsx`): the poster in its box, the poster over the whole
phone, the coach as a row, a price as a line and as a choice, and the
wizard's field and buttons for the step. What V1's page and dialog hold is
what they hold.

- **On a narrow phone** nothing that is a fact is cut short. A price's
  name goes on to as many lines as it needs beside its amount, which
  stays whole; under 350 points the step's two buttons stand one over the
  other, the main one first. Only the coach's name ends in «…», and only
  past its second line.

Checked in a browser only, with stand-in data: four sets of stand-in
programs — a coach's as a club might keep them (one with a tall poster,
three prices and every word a program can say, one that is a name and a
price to agree, one with a wide poster, a hidden one, one with no price,
one that says it has a poster and has none, one with a poster and no small
picture), another coach's that the member has asked for, one of them
hidden since, a switched-off coach's, and one of a coach with no member's
record; a member who is a coach, with a program on offer and a hidden one;
the longest names, words, amounts and notes the database holds, with
posters of the two shapes the box is not made for; and records that say
odd things: prices at places a request cannot name, amounts that are no
whole number and names that are no word, a poster that is no picture a
phone draws, requests that are not what a request is, a program on the
member's list with no request behind it and a request with no entry on the
list — and with them a program and a coach there are none of, and an
address that names nobody; reads that fail, fail once, never answer or
answer late, each of the page's reads by itself; a poster that comes late,
fails, never comes and is not there; the coach's number late, odd, missing
and never heard; the database's clock an hour ahead of the phone's and
never heard from. 244 states a width — 119 of the page, 32 of taking a
request back, 93 of the step — at 390, 360 and 320 points in both
languages, 3,186 pictures; the three widths agree, state by state, on
every word, every address, on what was read and when each read stopped, on
what was written and on the notice that was sent — but that at 320 points
the step's two buttons stand one over the other, the main one first — and
the two languages on all of it but the words. Among them: a request made
at the first price, at the second, at one that costs nothing and at a
price to agree, with a note and with one cut to its three hundred letters,
by another member, by an admin and by a member who is a coach, with the
database's clock an hour ahead of the phone's, and with a notice that
cannot be written; a request made slowly, left while it is slow, refused,
refused twice, refused once and then let through, refused after a wait,
never answered, pressed twice in one moment, and pressed with no
connection; the programs nobody can ask to join, each opened by its
address — a hidden one, a switched-off coach's, one of a coach with no
member's record, the member's own, one asked for already, one with no
price a request can name and one there is none of; a price changed,
renamed, taken off and added while the step is looked at, the program
hidden, taken away and asked for from another phone meanwhile, and the
press that comes a moment after such a change; a request taken back —
made, made slowly, left while it is slow, refused, refused twice, refused
once and then let through, refused after a wait, never answered and
pressed with no connection — from a program on offer, a hidden one, one
that costs nothing, a switched-off coach's and the one with the longest
words, with a notice that cannot be written, with no entry on the member's
list behind it, and where the request is not what a request is; the
question left by «Болих», by Escape and by a press beside it, and standing
while the request is taken off or the program hidden; the poster tall,
wide, square and of the two shapes its box is not made for, shown over the
whole phone and closed by «Хаах», by a press on it or beside it and by
Escape, and taken away while it is looked at; «Залгах» pressed; a program
hidden, shown again, taken away, its coach switched off, its prices and
its words changed and its poster taken off while the page is looked at,
and a request made and taken off from another phone meanwhile; every way
in and out — a program's row on coaching's first page, on the member's own
list and on a coach's page, the coach's row, «Бүртгүүлэх», the arrow,
«Хаах», «Болих», the phone's own way back, another tab and back, the
address alone — and where each leaves the member; the rows that still open
V1's pages; and the order the Tab key goes in. Nothing was written but by
the two presses' own runs, and no page of V1 was opened but from those
rows. Before and after, 2,341 pictures of the screens around them — the
hub, a game's page, the two wizards with their clock sheet, the step
before joining, Account, the notices, the lists, the food menu, the
checkout, the member's orders, every state of coaching's first page and of
a coach's page, and the steps that book a lesson and move one: 2,164 the
same; 159 with the bottom bar a shade off at the foot of a whole-page
picture, a spinner at another point of its turn or a few pixels of a
picture; and 18 a program's row pressed, which opens the app's own page
now. What the food menu, the checkout, the member's orders, coaching's
first page, a coach's page and the steps that book a lesson and move one
read, wrote and opened was held side by side too, state by state — 886 of
them, each width and language counted by itself: the same in all but the
nine where a program's row is pressed (and but that one state began two of
its reads in the other order once, on the build before; run three times
more on each build, they began alike). Lines of the rule changed on
purpose — 195 of them — each made a test fail but four, which give the
same answers; and of 278 in the app's two models, the first page's model
where the new screens share it and the word a request leaves, each did but
two, which give the same answers too. And the rule and the two models were
handed a program, its coach's record and member's record, its poster, the
coach's number, the member's own request and the program on their own list
with one place after another replaced by what it should not hold — a word,
a number, a list, nothing, a record of the wrong kind, a name every object
answers to — from three beginnings, a program on offer, one asked for and
hidden since, and one whose records are odd already, and then the two
presses against a stand-in: 203,502 readings, none stopped, none ran
without an end, and nothing was found to set right. Still to be seen on a
phone, first: the two screens under the bar and over it, and the bar's
«Бусад» from each; the poster in its box — a tall one, a wide one, one that
comes late — and over the whole phone, with the phone's back button over
it; the phone's back gesture on the page, on the step, while a request is
on its way and after it; the keyboard over the note, and the two buttons
above it; a price's name of several lines beside its amount, and the
buttons one over the other — on a narrow phone, and with the phone's type
set larger; «Залгах» starting a call; a real request made and taken back,
with the coach told first; and a slow and a lost connection as they really
are.

## A coach's own desk (16d)

Three screens. The desk, under the «Бусад» tab with the bottom bar, at
`/club/coaching/desk`: «Миний хуваарь» on coaching's first page, on a
coach's page of their own and on a program of their own opens it, and so
does a notice that names the desk. The form for what a coach says of
themselves, under the tab too, at `/club/coaching/words`: «Засах» under
«Миний танилцуулга» on the desk opens it. And a step over the whole
phone, with no bottom bar: `/open-times`, which «Цаг нээх» on the desk
opens. Until this step the three were one page of V1's, opened over the
app. The form that makes a program and changes one — «Сургалт нэмэх» and
«Засах» on the desk, and «Засах» on a program's page — was V1's for one
step more, and is the app's since: «A coach's program form», below.

**Nine changes are real.** There is no test system behind the app. «Цаг
нээх» on the step opens times, and each can be booked by any member from
that moment on. On the desk, the ✕ of a time nobody has booked takes it
back; «Цуцлах» cancels a lesson — its booking is gone from the database
V1 uses, it is off the member's own list, and the time is open again;
«Зөвшөөрөх» moves a lesson to the moment its member asked for, and
«Татгалзах» removes the request; «Нуух» and «Нийтлэх» hide a program
from the members and show it to them; «Устгах» removes a program with
its poster and every request to join it, and none of that comes back;
and the ✕ of a request takes a member off a program. «Хадгалах» on the
form writes what every member reads on the coach's page from then on.
After a cancel, an answer to a request, a program removed and a request
taken off, each member it touches is sent a notice their phone shows.
The screens were tried with the data layer replaced, and the changes as
they are written against a local emulator that holds the database's own
rules and nothing real — never against a coach's own times, lessons or
programs.

The rules are those of V1's desk (`src/coaching-page.js`: `renderDesk`;
`src/coaching-program-page.js`: `deskProgramsHTML`, `wireDeskPrograms`),
of the writes in V1's store that it calls and of the notice a member is
sent (`src/app.js`: `coachNotify`), written out once in
`packages/core/src/coach-desk.js`, apart from any screen, over the
arithmetic and the writes V1 runs too (`coaching.js`,
`coaching-programs.js`) and beside the first page's rule
(`member-coaching.js`). V1's page is not rewired to it.
`scripts/test-coach-desk.mjs` keeps V1's own lines as they stood on
2026-12-16 and holds the shared file to them; its first test reads V1's
files and fails when one of those lines is no longer there:

- **Who has a desk**: a member who is a coach taking bookings. Anyone
  else is told «Та дасгалжуулагчаар бүртгэгдээгүй байна. Админд хандана
  уу.»
- **What the desk lists**: every time of the coach's still to come, day
  by day; of a time that says it is booked, who booked it, what they
  wrote and the request to move it — where the member who asks is the
  member who booked; how many lessons are to come and how many requests
  wait; the coach's programs, hidden ones too — those the members see
  first, and of those the newest — each with who asked to join it, the
  last to ask first; and what the coach says of themselves.
- **What a day's shape opens**: the times from the day's first hour to
  its last, each as long as a lesson is with the rest after it, and none
  across lunch; for a day repeated, on the weekdays marked, from the day
  chosen on, for as many weeks. A time that has begun, or lies across
  one the coach already has, is left out and counted. And what is wrong
  with a shape: no weekday for a day that is repeated, a day or an hour
  that is none, a day shorter than one lesson, lunch half given or
  ending before it begins, more times than are opened in one go, and a
  shape every time of which is left out.
- **Each change**: what it is checked against before it is sent, **what
  it writes**, place by place, and **the notice a member is sent** after
  it.

What each screen shows is worked out in `src/coaching/desk-model.ts`,
`open-times-model.ts` and `own-words-model.ts`, each with tests.

What is read, each where V1 keeps it (`src/data/coaching.ts`,
`src/data/members.ts`), and only while the screen is looked at:

| What | Where | Read by |
|---|---|---|
| The member's own record among the coaches, live | `coaches/{member}` | all three |
| Their times, from an hour back on, live | `coachSlots/{member}` | the desk, the step |
| The bookings of those times, live | `coachBookings/{member}` | the desk |
| The requests to move a lesson that wait on them, live | `coachChanges/{member}` | the desk |
| Their programs, live | `coachPrograms/{member}` | the desk |
| Who asked to join each, live | `coachEnrollments/{member}` | the desk |
| The public record of every member a row names, once each time the rows come to name other members | `users/{id}` | the desk |
| The number of each of them, then too | `userPrivate/{id}/phone` | the desk |
| The member's own public record, once | `users/{member}` | the step |
| What the phone kept of the day it opened last | the phone's own storage | the step |

And the database's clock (`src/data/clock.ts`), by which a time is told
to have begun, a time is made, a lesson moved and the coach's words
saved: nothing is drawn of the desk or of the step, and no change of
theirs can be asked for, before the app has heard from it. (The form
does not wait for it: the one moment it stamps, a save's, is the phone's
own until the clock has been heard from.)
Of the coach's own times none is left out, however many there are: a
time is opened, and a lesson moved, only where every time in its way is
known. The desk waits for the six places it is drawn from, and then for
the record and the number of every member it names, so that a row is not
drawn one way and a moment later another. A member's record that cannot
be read fails the desk — a lesson is not listed with nobody to name; a
number that cannot be read is none, and its row stands without.

### The desk

«Миний хуваарь». From the top:

- **What the last change came to**, once one is made: «Цуцлагдлаа»,
  «Цаг солигдлоо», «Хүсэлт татгалзагдлаа», «Устгагдлаа», «Хасагдлаа», or
  what the step opened («12 цаг нээгдлээ. 3 нь өнгөрсөн эсвэл давхцсан
  тул орхигдлоо.») — until the next change, or until the desk is left. A
  time taken back and a program shown or hidden say nothing here: the
  desk shows them by itself.
- **How many lessons are to come**, and how many requests wait («Ирэх
  хичээл: 5 · Цаг солих хүсэлт: 1»), and **«Цаг нээх»**, the way to the
  step.
- **«Миний цагууд»**: the coach's times still to come, day by day
  («Өнөөдөр · Баасан», «Маргааш · Бямба», and from then on the day said
  whole: «5-р сарын 18 · Даваа»), each by its hour on the phone's own
  clock. **A time nobody has booked** is one line — its hour, how long it
  is, what it costs and that it is open («10:00», «60 мин · 80,000₮ ·
  сул») — with the ✕ that takes it back at its end. **A lesson** is its
  hour and, beside it, who booked it by their whole name, how long it is
  and what it costs, and what they wrote for the coach; under those
  their number («Залгах: 88110001», which opens the phone's own dialler;
  the app calls nobody) and «Цуцлах»; and, where the member asked to
  move the lesson, the request on yellow — «Цаг солих хүсэлт», the
  moment asked for said whole («5-р сарын 19 · Мягмар 14:00»), what they
  wrote with it, «Зөвшөөрөх» and «Татгалзах». With no time to come:
  «Нээсэн цаг алга. Дээрээс цагаа нээнэ үү.»
- **«Миний сургалтууд»**: «Сургалт нэмэх», which opens the form a
  program is made with («A coach's program form», below); then each
  program — its small picture, its title, «Нийтлэгдсэн» or «Нуусан» and
  how many asked to join it («3 хүн бүртгүүлсэн»), a row that opens the
  program's own page (16c) — with «Засах» (the same form, opened on the
  program), «Нуух» or «Нийтлэх», and «Устгах» under it; and
  under those everybody who asked to join: their whole name, the price
  they asked for and the day they asked («10 хичээл · 1,200,000₮ · 5-р
  сарын 14»), what they wrote, their number, and the ✕ that takes the
  request off. With no program: «Сургалт, багцаа зурагт хуудастай нь
  оруулж гишүүдэд санал болгоно.»
- **«Миний танилцуулга»**: what the members read of the coach — their
  own words, line by line as they wrote them («Танилцуулга бичээгүй
  байна.» for none), where they teach, and what a lesson costs («30 мин
  50,000₮ · 60 мин 80,000₮», or «Хичээлийн үнэ оруулаагүй байна.») — and
  «Засах», the way to the form.

The desk is live while it is looked at: a time booked by a member, a
lesson cancelled or moved by one, a request made or taken back, a member
asking to join a program or leaving it, and a program added or changed
on another phone or on V1's form, each show by themselves; and a time
leaves the desk the minute it begins. Back from the form with a program
saved, the desk says so at its top («Нийтлэгдлээ», or «Хадгалагдлаа —
гишүүдэд харагдахгүй»), as it says what «Цаг нээх» opened. A member who
is switched off as a coach while they
look is told that they are not registered as one. A desk that cannot be
read says so («Дасгалжуулагчийн мэдээлэл уншигдсангүй. Холболтоо шалгаад
дахин оролдоно уу.») with «Дахин оролдох»; a read that takes long says
that the network is slow. Back leads to where the desk was opened from;
where it was opened by its address alone, or by a notice, to the hub,
which the «Бусад» tab then has under it.

A screen reader is told an open time as one line with its day («Маргааш
· Бямба, 10:00, 60 мин · 80,000₮ · сул»), and its ✕ by what it takes
back («Цагийг хаах: Маргааш · Бямба, 10:00»); a lesson as one line — the
day, the hour, who, how long and what they wrote — and its request as
another; a program as its title, whether the members see it and how many
asked; and the ✕ of a request by whose it is («Бүртгэлээс хасах:
Тэмүүлэн Бат»). A button whose change is on
its way says so («Цуцалж байна…»), and what a change came to is read out
when it is said.

### The changes on the desk

Each is V1's write, place by place (`slotWrites`, `cancelWrites`,
`approveChangeWrites`, `dropChangeWrites` in
`packages/core/src/coaching.js`; `publishWrites`, `removeProgramWrites`,
`unenrollWrites` in `coaching-programs.js`), sent as one write that is
made whole or not at all:

| Pressed | Written | Who is told |
|---|---|---|
| The ✕ of a time nobody has booked | The time is removed (`coachSlots/{coach}/{time}`) | Nobody |
| «Цуцлах» on a lesson, and «Захиалгыг цуцлах» to the question | The booking (`coachBookings/{coach}/{time}`), the lesson on the member's own list (`playerLessons/{member}/{coach}_{time}`) and any request to move it (`coachChanges/{coach}/{time}`) are removed, and the time says that it is open again. A lesson with no booking to be found is only opened again | The member: «Хичээл цуцлагдлаа» |
| «Зөвшөөрөх» on a request | The lesson leaves its time, which opens again — or goes, where the lesson would still lie across it — and takes the moment asked for: the open time that is there, or a new one of the old one's length and price. The request is removed, and so is every open time the lesson would now lie across | The member: «Хичээлийн цаг солигдлоо» |
| «Татгалзах» on a request | The request is removed; the lesson stays where it is | The member: «Цаг солих хүсэлт татгалзагдлаа» |
| «Нуух», «Нийтлэх» on a program | Whether the members see it, and the moment (`coachPrograms/{coach}/{program}`). Nothing, where it stands as the press asks already | Nobody |
| «Устгах» on a program, and «Устгах» to the question | The program, its poster (`coachPosters/{coach}/{program}`) and every request to join it (`coachEnrollments/{coach}/{program}/{member}`), each with the program on that member's own list (`playerPrograms/{member}/{coach}_{program}`) | Every member whose request went with it: «Сургалт хаагдлаа» |
| The ✕ of a request to join, and «Бүртгэлээс хасах» to the question | The request, and the program on the member's own list | The member: «Сургалтын бүртгэл хасагдлаа» |

- **A change is checked before it is sent** (the shared rule), against
  the six places as the desk reads them at the press and against the row
  as it was pressed on. Nothing is written for a member who is no longer
  a coach taking bookings; for a time that is no longer on the desk, or
  that somebody has booked since («Энэ цагийг дөнгөж сая өөр хүн
  авчихлаа»); for a lesson that is no longer the lesson the row showed —
  another member's by then, or with another moment asked for («Энэ
  захиалга өөрчлөгдсөн байна. Жагсаалтаа дахин харна уу.»); for a
  request that is no longer there; or for a program or a request to join
  that is gone.
- **A request is granted only where the lesson can go there**: not onto
  a moment that has gone by («Хүссэн цаг нь өнгөрсөн байна»), not onto
  the lesson's own («Хүссэн цаг нь хичээлийн одоогийн цагтай ижил
  байна»), and not where another lesson is at that moment or lies across
  it («Тэр цагт өөр хичээл байна»).
- **Three changes are asked about first**, for none of them comes back.
  A cancel: «Энэ захиалгыг цуцлах уу?», with the lesson under it
  («Тэмүүлэн Бат · 5-р сарын 16 · Бямба 10:00. Тоглогчид мэдэгдэл очно,
  цаг дахин сул болно.» — for a lesson with no booking to be found, «Цаг
  дахин сул болно.» alone), «Захиалгыг цуцлах» and «Болих». A program's
  removal: the program's title in quotes and «сургалтыг устгах уу?»
  after it, with «Бүртгүүлсэн 3 хүний хүсэлт хамт устана.» where somebody
  asked to join it, «Устгах» and «Болих». A request taken off: «Тэмүүлэн
  Бат-г энэ сургалтаас хасах уу?» («Энэ бүртгэлийг сургалтаас хасах уу?»
  for a member nobody can name), with the program and «Гишүүнд мэдэгдэл
  очно.», «Бүртгэлээс хасах» and «Болих». The question is about the row
  as the desk has it: where the lesson is cancelled by its member,
  becomes another member's, or the program or the request goes while it
  is asked, the question goes too, and it does not come back by itself.
  A time taken back, a program shown or hidden and a request answered
  are not asked about, as in V1.
- **One change at a time** from a phone, a member's and a coach's alike,
  and **none with no connection** (`src/data/coaching-changes.ts`,
  `desk-changes.ts`). While one is on its way its button turns, every
  other change on the desk is on grey, and the desk stands as it was:
  the database's client shows a change as made the moment it is sent and
  takes it back if the database refuses it, and a lesson is not seen to
  go and then to come back. After eight seconds the row says that the
  network is slow. The desk can be left at any time; a change that is
  made, or not, after the coach left is told to nobody: the desk shows
  it as it then is.
- **Why nothing was changed is said** under the row it was asked of —
  and at the top of the desk where that row is gone by then: the time
  taken or gone («Энэ цаг аль хэдийн хаагдсан эсвэл эхэлсэн байна.»),
  the lesson gone («Энэ хичээл аль хэдийн цуцлагдсан эсвэл эхэлсэн
  байна.») or changed, the request gone («Энэ хүсэлт хүчингүй болсон
  байна.»), the program gone («Энэ сургалт аль хэдийн устгагдсан
  байна.»), the request to join gone («Энэ бүртгэл аль хэдийн цуцлагдсан
  байна.»), no connection, a change still on its way, or that it did not
  go through («Хадгалж чадсангүй»).
- **The notices** are V1's records under V1's headings, in the language
  the coach's app speaks. A lesson's names the coach by their whole name
  and the moment whole — «Хичээл цуцлагдлаа» («Баярсайхан Нямдорж · 5-р
  сарын 16 · Бямба 10:00»), «Хичээлийн цаг солигдлоо» and «Цаг солих
  хүсэлт татгалзагдлаа» («Баярсайхан Нямдорж · 5-р сарын 16 · Бямба
  10:00 → 5-р сарын 19 · Мягмар 14:00») — and opens coaching's first
  page in the member's app. A program's — «Сургалт хаагдлаа», «Сургалтын
  бүртгэл хасагдлаа» — has the program's title under it. Nobody is sent
  a notice about what they did themselves, a notice is started and not
  waited for, and one that cannot be written undoes nothing, as in V1.

### Opening times

«Цаг нээх». From the top:

- **The day and its hours**: «Өдөр» («Маргааш · Бямба»), which opens the
  app's calendar, from today on; «Эхлэх» and «Дуусах», each the app's
  clock — the hours from six in the morning to eleven at night, the
  minutes in tens; «Нэг хичээл», «60 мин» or «30 мин»; and «Хичээл
  хоорондын завсарлага», a list from «Завсарлагагүй» to «30 мин».
- **Lunch**: «Өдрийн хоол — эхлэх» and «Өдрийн хоол — дуусах», each
  «Цаг сонгох» until an hour is given — the two clocks open on 12:00 and
  13:00 — with «Хоолны цагийг арилгах» once either is, and under them
  what a rest and lunch do to the day.
- **«Давтах»**: «Давтахгүй — зөвхөн энэ өдөр», or for one, two, three,
  four, six, eight or twelve weeks («4 долоо хоног (1 сар)»); and for a
  day that is repeated «Гаригууд», the seven weekdays from Monday, each
  in two letters. Until one of them is touched the weekday of the day
  chosen is marked, whichever day that is by then; from then on the
  marks are the coach's own.
- **«Нээгдэх цаг»**: what a press would open, read back before it is
  made — «12 цаг нээгдэнэ.», «3 нь өнгөрсөн эсвэл давхцсан тул
  орхигдоно.» where some are left out, then the first three days each
  with its times («Маргааш · Бямба», «10:00 · 11:10 · 12:20») and «ба
  өөр 9 өдөр» for the rest — or, where it would open nothing, why.
- Held at the bottom edge: how many times a press would open, or why
  none, **«Болих»** and **«Цаг нээх»**.

The step opens on tomorrow, by the database's clock, with the hours, the
length, the rest and lunch of the day this phone opened last
(`src/data/coach-form.ts`: one for the phone, kept once its times are
opened, as V1 keeps one for the browser) — or, on a phone that has
opened none, V1's day: from ten to four, an hour a lesson, ten minutes
between two and no lunch. What the phone kept is read soundly, and is
waited for two seconds at most.

The press opens the times in one write (`coachSlots/{coach}/{time}`,
each at the coach's price for its length), as the shape and the coach's
times are read at that moment, by the database's clock. Then the step
closes itself, and the desk under it begins at its top and says what was
opened («12 цаг нээгдлээ. 3 нь өнгөрсөн эсвэл давхцсан тул орхигдлоо.»).

- **A day that would open nothing is not sent.** The line over the
  button says why — «Дор хаяж нэг гариг сонгоно уу», «Өдөр, цагаа зөв
  оруулна уу», «Дуусах цаг нь эхлэхээс дор хаяж нэг хичээлийн хугацаагаар
  хойно байх ёстой», «Өдрийн хоолны эхлэх, дуусах цагаа зөв оруулна уу»,
  «Нэг дор хэт олон цаг байна. Хугацаагаа багасгана уу», «Нээх цаг
  үлдсэнгүй — өнгөрсөн эсвэл давхцсан байна» — quietly while the day is
  filled in, and as trouble once the button is pressed, until the day is
  changed.
- **A slow press can be left.** While the times are on their way the
  form is on grey and cannot be changed, the step stands as it was at
  the press, and «Болих» reads «Хаах», on grey. After eight seconds the
  step says that the network is slow and that leaving takes nothing back
  («Хаасан ч цаг нээгдэнэ.»), and «Хаах» can be pressed; until then
  neither it nor the header's arrow nor the phone's back button leaves
  the step, and the swipe back is off for as long as the times are on
  their way. Times that are opened after the coach left are kept as the
  phone's day all the same, and the desk shows them.
- **Why nothing was opened is said** over the buttons: no connection, a
  change still on its way, or that it did not go through («Хадгалж
  чадсангүй») — and the reasons above, where the day came to nothing by
  the time of the press.
- **The step is live.** A time opened or taken back on another phone, a
  day that turns at midnight and an hour that goes by change what a
  press would open while the coach looks. A member who is switched off
  as a coach meanwhile is told that they are not registered as one.
- **Opened by its address alone** — in a browser; in the app nothing
  leads to the step but the desk — the step leaves for the desk, after
  the press and by «Болих» alike, and back from that desk leads to the
  app's first tab.

### The coach's own words

«Миний танилцуулга». The fields, in V1's order: **«Танилцуулга»**, the
coach's own words, several lines of them, to six hundred letters;
**«Хаана заадаг»**, one line to a hundred and twenty («Жишээ нь: MT
Bogd, driving range»); **«60 мин (₮)»** and **«30 мин (₮)»** side by
side, what a lesson of each length costs, in whole tögrög — figures and
nothing else, eight of them at most; and «Үнэ нь шинээр нээх цагт хамаарна. Нээсэн
цагийн үнэ өөрчлөгдөхгүй.» **«Хадгалах»** is in the header, as on the
form for a member's own details (20), whose pieces these are, and can be
pressed only while a save would change something.

- **What is saved** is V1's write of the five places a coach may write
  of their own record (`coaches/{coach}`: the words, the place, the two
  prices, and the moment by the database's clock), in one write: the
  words and the place with no space around them and cut to their lengths
  between two letters, a price as a whole number, nought where the
  field is empty. Then the form says «Хадгалагдлаа» and stands on what was
  saved, with nothing in it changed.
- **The record is read live**, and its first answer opens the form. What
  the coach has typed since is never read over: every later answer only
  tells whether the member is still a coach taking bookings — who is not
  is told so, whatever the form held — and is what a save is checked
  against.
- **A pasted price is taken in whole.** A price's field lets in sixteen
  letters and keeps the figures of them, eight at most: "MNT 1,500,000"
  is 1500000. (A field's own limit cuts a paste before the app sees it:
  with a limit of eight the same paste was left 150, a smaller price
  that looks like one.) A part of a tögrög pasted with a price — the one
  or two figures after the last dot or comma — is left out first:
  "80,000.00₮" is 80000, as V1 keeps it. (Until the step after this one
  the form kept every figure, and that paste was 8000000.) Three figures
  after a dot or a comma are thousands ("1.500.000" is 1500000). Typed
  key by key, a dot or a comma never shows, and the figures typed after
  it are figures. The rule is one for every amount a coach types
  (`coach-model.ts`: `amountFigures`), a program's prices too.
- **Leaving with something unsaved is asked about** — by the arrow, the
  phone's back button, a swipe from the edge or the tab pressed again:
  «Өөрчлөлт хадгалагдаагүй байна», «Гарвал энд хийсэн өөрчлөлт
  хадгалагдахгүй.», «Үргэлжлүүлэн засах» and «Хадгалахгүй гарах».
- **A slow save can be left.** While it is on its way the fields are on
  grey and cannot be changed, and nothing leaves the form. After eight
  seconds the form says that the network is slow and where to look
  («Гарвал хадгалагдсан эсэхийг дараа нь «Миний хуваарь»-аас шалгана
  уу.»), and lets go: the save is made or not all the same.
- **Why nothing was saved is said** under the header: no connection, a
  change still on its way, or «Хадгалж чадсангүй».

### Where they part from V1's page

The first ten are the shared rule's own (the head of
`packages/core/src/coach-desk.js`), each with a test:

- **A record is read as far as it can be**, and copied before a rule
  reads it, as the first page reads one. A booking and a request are
  taken in only where each is a record kept under a key that can stand
  in an address; who booked is told only where that can stand in an
  address too — a lesson that names nobody is listed with no name, and
  has no «Цуцлах»; a request counts where it names a moment and the
  member whose lesson it is; and a note, a price's name and the coach's
  own words are cut to the lengths the database holds them to.
- **A time that began more than an hour ago is not read**, and neither
  is what is kept for it. Of the times that are read none is left out.
- **Where V1 leaves an order to the database it is set**: of two times
  at one moment, of two programs made at one and of two requests made at
  one, the earlier key comes first.
- **A change is checked before it is sent**, as above. V1 sends what its
  page showed when it was drawn.
- **The hour is the database's**: which times are still to come, which a
  shape leaves out because they have begun, and the moment a time is
  made, a lesson moved and the coach's words saved at. V1 goes by the
  phone's own clock.
- **A day is repeated for one of V1's own choices of weeks, with one of
  V1's own choices of rest**; anything else is the day once, and no
  rest.
- **A coach's words and their place are cut between two letters**, never
  inside one. V1 cuts at the length wherever that falls.
- **A program is removed with every request that is kept for it at the
  press**, and it is the members whose requests went with it who are
  told. V1 reads the requests again at the press too, and tells those
  its page listed when it was drawn.
- **A program that already stands as the press asks is left as it is**,
  and nothing is written.
- **When nothing was changed, why is told**, as above. V1 has one line
  for all.

And the screens' own:

- **The desk is live.** V1's page is drawn once, and again after a
  press.
- **Opening times is a step of its own, and the coach's words a form of
  its own.** V1 has both as cards on the desk: the first card and the
  last. The desk shows the words as the members read them.
- **What a press would open is read back before it is made**, from the
  coach's times as they are. V1 says what was opened afterwards, and
  what was wrong with a day when the button is pressed.
- **The step closes itself once the times are opened**, and the desk
  says what was opened until the next change or until it is left. V1
  says it for a moment over its page.
- **An hour is picked in tens of minutes**, from six in the morning to
  eleven at night, as everywhere in the app; V1's field takes any
  minute. An hour the phone kept that the lists do not have is still
  offered. Lunch's clocks open on 12:00 and 13:00; V1's fields open
  empty.
- **«Хадгалах» can be pressed only while a save would change
  something**, a price's field takes figures alone, and leaving with
  something unsaved is asked about. V1's button always saves what its
  card holds, and its page is left without a word; and its price's field
  takes anything, of which the figures and the dots are read at the save
  — "1.500.000" is no price there, and a part of a tögrög is counted to
  the nearest whole one, where the form leaves it out.
- **The questions name what they are about**, in the app's own dialog:
  the lesson, with who booked it and when, and what the cancel does; a
  program's requests only where there are some. V1 asks in the browser's
  own box, the cancel with no lesson named and a removal with the number
  of requests even where it is none.
- **What a change came to stays at the top of the desk** until the next
  change, or until the desk is left. V1 says it for a moment over its
  page.
- **Why nothing was changed is said beside the row it was asked of.**
- **One change at a time, none with no connection, and the desk stands
  as it was while one is on its way**, as above.
- **A member's number is a line of its own** («Залгах: 88110001»), read
  for the members the desk names and for nobody else. V1 reads every
  member's record to name a few.
- **A member nobody can name is «—»** under a program, and is asked
  about without a name; V1 writes the member's id. A lesson says
  «Захиалагдсан» where it cannot say whose it is, as in V1.
- **A read that is refused is said**, with a way to ask again.
- **The notices say the moment whole** («5-р сарын 16 · Бямба 10:00»),
  for the member reads it on whatever day they open it. V1 writes the
  day as its page words it («Маргааш · Бямба 10:00»).
- **A notice that names the desk opens this screen** (`#/coaching/me`, to
  the letter) — among them those the app's own coaching screens send a
  coach: a lesson moved or asked to be moved, a program asked for and
  that request taken back.
- **Back leads to where the desk was opened from**; V1's to coaching's
  first page.

Kept from V1 as it is: who has a desk; which times it lists and how many
lessons and requests it counts; that a time counts as a lesson where it
says it is booked, whatever is kept beside it; which times a day's shape
opens, which it leaves out and what it says is wrong with a shape; that
a day repeated needs a weekday, and that the weekday of the day chosen
is marked until one is touched; the day a form starts from, and that a
phone keeps the day it opened last; the writes themselves; that a lesson
with no booking to be found is opened again; that a request is granted
only where no other lesson is in its way, onto the open time that is
there or a new one; that taking back an open time, showing a program and
hiding one ask nothing; the words of the page; and the notices — which,
to whom, after the write and not waited for.

Known, and left as it is for now:

- **A lesson that began within the last hour is off the desk and still
  in the way of a new time**: a shape that names its hour says that one
  time is left out.
- **The phone keeps one day's shape**, whoever is signed in on it.
- **A desk opened by its address alone, or by a notice,** has the hub
  under it, not coaching's first page.

### Where they part from the design (16d)

The design canvas draws coaching's first page and none of these three.
They are put together from the app's own pieces in that page's language
(`desk-parts.tsx`): one of the coach's times with its hour at the row's
start, the ✕ at a row's end, a request on yellow as everything that
waits on somebody is, a program as a row with its buttons under it; the
wizard's fields, sheets and buttons for the step; and the pieces of the
form for a member's own details (20) for the coach's words. What V1's
page holds is what they hold.

- **On a narrow phone** nothing that is a fact is cut short. A line of
  facts goes on to a next line between two of them, and what a member
  wrote is shown whole. A lesson's number and its «Цуцлах» stand on one
  line where both fit, and the button under the number where they do
  not. Under 350 points the step's two buttons stand one over the other,
  the main one first; under 375 the seven weekdays stand in two rows,
  four and three, each as wide as a finger. Only a name and a program's
  title end in «…», and only past their second line.

Checked in a browser only, with stand-in data; no change was tried
against a real database. Six sets of a coach's own records: a busy
coach's — lessons with notes and numbers, one that began within the hour
and one before it, one booked by a member there is no record of, two
requests to move a lesson (one onto a time of the coach's own, one to a
moment no time stands at), and programs on offer and hidden, with the
members who asked to join them; a coach who has opened nothing, made no
program and said nothing of themselves; a member whose coach's record is
switched off; the longest of everything the database lets in; sixty days
of eight times each, every third one a lesson, with a dozen programs of
thirty requests each; and records that say what they should not — a
length that is none, a state that is neither open nor booked, a time kept
under another key than its start, a booking that names a number and one
that names what is no key, a lesson with no booking and an open time with
one, requests that are no request, a program that is a word, one with no
title, and requests to join a program there is none of. What a page shows
is held, line for line, against what the app's own models say of the same
records, asked outside the browser. Seven parts, 3,043 checks in each
language, all met: what the desk says, in five sets at 390, 360 and 320
points, and to a member who is no coach (187); how it is laid out —
nothing past the screen's sides, nothing cut short but a name and a
program's title, nothing too small to press, the list's end clear of the
bar (138); the changes (1,065); the step (815); the form (456); the ways
in and out (127); and what the desk reads, and when (255).

Among them — the changes: every change the full desk offers, one after
the other on one desk (a time taken back, a request granted onto a time
of the coach's own and to a moment with none, a lesson cancelled, also
one booked by nobody who can be named, a program hidden, shown and
removed, a request to join dropped); a request turned down, and a program
removed with everybody who asked for it told; the same presses refused by
the database, made with no connection, and answered after nine seconds;
what the rule itself will not do — a request for a moment that has
passed, for the lesson's own moment, and for one another lesson lies
across; a lesson whose booking is not there; a notice that cannot be
written; a press on a row that is no longer what was drawn; the
database's clock three hours ahead of the phone's; and each question left
by «Болих», by a press beside it and by the back key, gone by itself when
what it asks about is no longer there, and standing when something else
changes. The step: opened on tomorrow, and on what the phone kept; every
field's panel and pick at 390, 375, 360 and 320 points, with what a press
would open read back as the model has it; the press from the desk and
back — what is sent, what the phone keeps, what the desk then says; the
step opened by its address alone; a day that would open nothing; refused,
with no connection, slow and left while slow, and pressed twice at once;
the coach's times changing under it; today, with what has begun left out;
a day repeated past what one press may open; the database's clock ahead
of the phone's; and what the step says to a member who is no coach, of a
read that fails and of one that takes long. The form: what it opens on in
each set and width, and in a window too short for it; every field typed
and pasted into, with «Хадгалах» lit as the model says; a save — made,
refused, with no connection, slow and left, pressed twice; leaving a form
with nothing typed, one opened by its address alone, one with something
unsaved (asked about, stayed in, and discarded), one with everything
saved, and by way of another tab; the record switched off, on again and
changed elsewhere while the form is open; and a change still on its way
holding the next. The ways in and out: the row on coaching's first page
for a coach and for nobody else, on the coach's own page and their own
program; a notice that names the desk, one that names coaching's first
page and one that names another page under coaching; the desk's rows that
lead elsewhere — V1's two forms, which they opened then, a program's
page, a call, and a call on
a phone with no dialler; what the desk says was done, forgotten once it
is left; and back from each. The reads: any of the six places refused,
any of them slow, the database's hour not heard; the members' records
refused, refused once, slow and never heard, and their numbers slow,
missing, odd and never heard; the desk left for another tab and for a
page over it, and come back to; and a booking, a request, a time taken
away, a request to join, the record itself and the hour moving while the
desk is looked at.

That the checks can fail was tried with faults planted one at a time: 144
in the screens and what they are made of, of which the run catches 143 —
the one left makes no difference a built app shows (the router lifts its
own hold when a leaving is repeated, so the flag the form sets after
«Хадгалахгүй гарах» only quiets a warning of the development build); 226
in the three models, each caught by the model's own tests (five cases
were added to catch the last seven); 55 in the four data modules, each
caught by a test that runs them against a stand-in for the database's
client and the phone's store (24 cases, kept outside the repository as
the other data modules' are); and 131 in the shared rule, each caught by
its tests. And 64 of the rule's changes were put to the database's own
rules in the local emulator and to the database in memory that its tests
use, side by side: what each answered, and the tree each left, were the
same. The screens that were there before the step were set beside
themselves as the commit before draws them — 121 screens and 1,374 checks
in each language: coaching's first page in its sets and as other members,
a coach's page, the steps that book and move a lesson and ask to join a
program, a program's page, the notices in their sets, the hub and
Account, and the rest of the app a screen each — every word, every
element with every attribute where it stands, and the picture: the same,
but that the row «Миний хуваарь» was named to a screen reader as opening
in a browser and is now named by its own words (left as it is, that one
name fails the comparison on each of the eight screens it was tried on);
pressed, the row opened V1's page before and leads to the desk now, and
so does a notice that names the desk.

Still to be seen on a phone, first: the keyboard over the form's fields
and what it leaves of the form; the day's and the clocks' sheets under a
thumb; a number pressed to the dialler; the back gesture and Android's
back key on the form with something unsaved, on a question, and on the
step while it is slow; the day's shape kept from one opening of the app
to the next; sixty days of times scrolled; and VoiceOver and
TalkBack on the rows, the chips and a button that waits.

## A coach's program form (16d)

One form at two addresses, over the whole phone with no bottom bar:
`/new-program`, which «Сургалт нэмэх» on a coach's own desk opens, and
`/edit-program/{program}`, which «Засах» opens — under a program on the
desk, and on a program's own page for the coach whose it is. Until this
step the three opened V1's form over the app. With it, nothing of
coaching is V1's page any more.

It is a wizard of four steps, in V1's order and under V1's names. The
header says «Шинэ сургалт» or «Сургалт засах» and counts the steps («2 /
4»); under it four segments fill, and the step is named («2-р алхам ·
Тухай»). Along the bottom stand «Буцах», from the second step on, and
«Үргэлжлүүлэх»; on the last step «Буцах» and «Нийтлэх», with «Нууцалж
хадгалах» under them.

1. **«Зурагт хуудас»** — «Сургалтын зурагт хуудсаа оруулна. Заавал биш —
   зураггүй ч нийтэлж болно.», then the poster as the program would be
   saved with it, or in its place a dashed box that says «Зурагт
   хуудасгүй»; **«Зураг сонгох»** — «Зураг солих» where there is a
   poster — and, where there is one, «Зургийг хасах».
2. **«Тухай»** — **«Сургалтын нэр»**, which a program must have, one
   line of eighty letters at most («Жишээ нь: Анхан шатны сургалт»);
   **«Түвшин»**, one of four — «Бүх түвшин», «Анхан шат», «Дунд шат»,
   «Ахисан шат»; and **«Тайлбар»**, several lines, a thousand letters at
   most («Юу заах, хэнд зориулсан, хаана, хэдий хугацаанд…»).
3. **«Үнэ»** — «Багц бүрийг нэг мөрөнд бичнэ: 10 хичээл, 1 сар,
   туршилтын хичээл гэх мэт. Үнээ хоосон орхивол «Тохирно» гэж
   харагдана.», then a row for each price: its name («Багц (жишээ нь: 10
   хичээл)», forty letters at most), its amount («Үнэ ₮», in whole
   tögrög, nine figures at most) and the ✕ that takes the row out. Under
   the rows stand the names a press begins a row with — «+ Туршилтын
   хичээл», «+ 3 хичээл», «+ 5 хичээл», «+ 10 хичээл», «+ 1 сар» — and
   «+ Мөр нэмэх»; at six rows «Дээд тал нь 6 мөр.» stands in their
   place. Then **«Нэг төлбөрөөр хэдэн хүн»**, from one to ten, chosen
   from a list.
4. **«Нийтлэх»** — «Гишүүдэд ингэж харагдана. Бүх зүйл зөв бол нийтэлнэ
   үү.», and the program read back as a save would keep it and as its
   own page (16c) would show it: the poster, the name with its level,
   what it says of itself under «Танилцуулга», and under «Үнэ» each
   price that would be kept — «Тохирно» where no amount is set — with
   «Нэг төлбөрөөр 2 хүртэл хүн хамт суралцана.» where more than one
   learn on a fee.

**«Нийтлэх» and «Нууцалж хадгалах» are real.** There is no test system
behind the app. Either writes the program whole to
`coachPrograms/{coach}/{program}`, in the database V1 uses — its name,
its level, its words, its prices, how many learn on one fee, whether it
has a poster and the small picture of it, whether the members are shown
it, the moment it was made and the moment of the save — and, where the
poster changes, the poster to `coachPosters/{coach}/{program}`, the two
in one write. From then on that is what every member reads of the
program where it is shown, and what stood there before is not kept.
Nobody is told, as in V1. Nothing is written before the press: a picture
that was chosen stays in the form until then. The form was tried with
the data layer replaced, and the save as it is written against a local
emulator that holds the database's own rules and nothing real — never
against a coach's own programs.

The rules are those of V1's form (`src/coaching-program-page.js`:
`renderProgramWizard`, `newDraft`, `shrink`, `saveDraft`;
`src/media.js`: `readImageFile`; `src/store.js`: `saveCoachProgram`),
written out once in `packages/core/src/program-form.js`, apart from any
screen, over the shapes and the write V1 runs too
(`coaching-programs.js`: `cleanProgram`, `programWrites`) and beside the
rules of a program's page (`program-joining.js`) and of the desk
(`coach-desk.js`). V1's form is not rewired to it.
`scripts/test-program-form.mjs` keeps V1's own lines as they stood on
2026-12-16 — what its form opens on, how it tries a picture, what its
two buttons write — and holds the shared file to them; its first test
reads V1's three files and fails when one of those lines is no longer
there. The ten points where the shared rules are not V1's stand at the
head of the file, and under «Where it parts from V1's form» below.

What the form holds and shows is worked out in
`src/coaching/program-form-model.ts`, with tests; how a picture is drawn
down to a poster, in `poster-draw.ts`, with tests, by the library that
`poster-pick.ts` hands it; what is read and sent, and when, is in
`use-program-form.ts`; the readings are `src/data/coaching.ts`'s and the
save `src/data/desk-changes.ts`'s (`saveProgram`).

| What | Where | When |
|---|---|---|
| The member's own record among the coaches | `coaches/{id}` | live for as long as the form is in front. Its first answer, with the program's, opens the form; every later one tells whether the member is still a coach taking bookings, and is what a save is checked against |
| What is kept at the program's place | `coachPrograms/{id}/{program}` | live likewise. Its first answer is what the form opens on — for a new program nothing, whatever the place holds; every later one is what a save is checked against, and never read over what was typed |
| The program's poster | `coachPosters/{id}/{program}` | once, where the program the form opened on says it has one; waited for thirty seconds |
| How far the database's clock is ahead of the phone's | the database client's own word | while the form is open: a save is stamped by it |
| Whether the phone reaches the database | the database client's own word | at a press of either button; waited for three seconds |
| The program whole and, where the poster changes, the poster | one write to `coachPrograms/{id}/{program}` and `coachPosters/{id}/{program}` | at a press of «Нийтлэх» or «Нууцалж хадгалах», once the checks under «A save» let it through |

### A picture for the poster

«Зураг сонгох» opens the phone's own list of pictures
(`expo-image-picker`: `launchImageLibraryAsync`, pictures only). The
list is the phone's and not the app's: the app is handed the one picture
that was chosen, and asks for no leave to read the others. The camera is
not offered.

From the picture chosen, the poster and the small picture a program's
row shows are made on the phone (`expo-image-manipulator`), by V1's
steps: the poster with its longer side 1400 dots at most, then 1200,
1000 and 800, each written a little plainer, until it is no longer than
the 600,000 letters the database keeps a poster in; the small picture at
360, 280 and 200 dots, until it is under 60,000. Each is tried as WebP
first, which keeps what a picture lets show through, and then as JPEG; a
phone that cannot write one of the two goes on to the other. A picture
is never made larger than it is, and one the phone took on its side is
set upright. In a browser, white is put under a picture written as JPEG,
as V1 does.

- **While it is made** the button says «Зургийг бэлтгэж байна…» and
  turns, «Зургийг хасах» is not offered, and «Үргэлжлүүлэх» waits.
- **Both pictures or neither.** Where either cannot be made the form
  keeps the poster it had, and says why under the button: «Зураг хэт том
  байна. Жижигрүүлээд дахин оруулна уу» where no try came out small
  enough, «Зургийг уншиж чадсангүй. Өөр зураг сонгоно уу» where what was
  chosen is no picture the phone can read and write — in a browser any
  file can be chosen. The line goes at the next change to the form.
- **The list closed with nothing chosen** changes nothing.
- **«Зургийг хасах»** takes the poster away: a program that has one is
  saved without it, and its poster is removed by that save; a picture
  just chosen for a program that has none is dropped. Until the save
  nothing changes for the members.
- **A program's own poster is read once**, when its form opens, and
  shown. Until it has come the program's small picture stands in its
  place, softened; a poster that cannot be read leaves the small
  picture, plain; and where neither will draw, a box says «Зурагт
  хуудсыг харуулж чадсангүй». The program has its poster all the same: a
  save leaves it as it is kept unless another is chosen or it is taken
  away.
- **The poster, once drawn, is a button** («Зурагт хуудас», «Томруулж
  харах») that shows it over the whole phone, on the first step and on
  the last.

`app.json` names the picker among the plugins, for a build of the app's
own: the words an iPhone would ask with before the pictures or the
camera (`photosPermission`, `cameraPermission`, in both languages — the
list as the form opens it asks neither, and the camera is not used), no
leave for the microphone, and on Android the camera's leave kept out of
the app (`blockedPermissions`). Expo Go reads none of that.
`expo-image-picker` (58.0.10) and `expo-image-manipulator` (58.0.16),
the versions Expo SDK 58 names, came with this step, and
`expo-image-loader` with them; both are in Expo Go. `npm install` in
`apps/mobile` again after pulling.

### A step, a field, a row

- **A step is not left without what the next needs**: the second without
  a name («Сургалтын нэрээ оруулна уу»), the third without a price that
  has a name («Дор хаяж нэг багц оруулна уу»). The line stands over the
  buttons until the form is changed. The first step asks for nothing — a
  program may have no poster — but waits while a poster is being made.
- **The name and a price's name are one line**: a line's end pasted with
  them becomes a space. Each field takes no more than the database keeps
  of it — eighty letters, forty, and a thousand for «Тайлбар», which
  keeps its lines — and a letter is never cut in two.
- **An amount is figures, in whole tögrög, nine at most.** Pasted with
  its commas, its spaces or the currency's sign it is whole
  («1,200,000₮» is 1200000). A part of a tögrög pasted with it — the one
  or two figures after the last dot or comma — is left out first:
  «50,000.00₮» is 50000, as V1 keeps it, and not five million; three
  figures after a dot or a comma are thousands («1.200.000» is 1200000).
  Typed key by key, a dot or a comma never shows — an iPhone's keyboard
  for the field has neither — and the figures typed after it are
  figures. Nothing is ever put in that was not typed. The field itself
  lets in eighteen letters, so that an amount written out with its marks
  reaches the form whole. An empty amount is «Тохирно»; one above
  100,000,000 is kept as that, and the last step reads it back so.
- **A row with no name is not kept**, whatever amount it has: the last
  step does not list it, and it does not count as the price a program
  must have.
- **A name pressed under the rows** fills the first row that has nothing
  in it, or begins a new one while there is room, and the typing goes on
  in that row's amount; «+ Мөр нэмэх» adds a row, and the typing goes on
  in its name. The last row taken out leaves an empty one.
- **The last step reads back what would be kept**, not what was typed:
  the name and the words with no space around them, the prices that have
  a name, an amount with its commas.

### A save

Both buttons save the program whole, as the form holds it — «Нийтлэх»
for the members to see, «Нууцалж хадгалах» out of their sight — and
either can be pressed on a program that is shown and on one that is
hidden.

- **The connection first**, waited for three seconds, and one change of
  coaching at a time from a phone: with none, or with another still on
  its way, nothing is sent.
- **It is checked at the press**, against the coach's record and the
  program's place as they are read then: nothing is written for a member
  who is no longer a coach taking bookings, nor for a change to a
  program that is no longer there.
- **What a save keeps beside what was typed** — whether the program has
  a poster, its small picture, the moment it was made — is taken from
  the program as it is read at the press. A poster that is left alone is
  left alone in the database too; a new one is written with its small
  picture; one taken away is removed, and no small picture is kept
  without a poster.
- **A new program is given its key as the form opens.** A second press,
  after one that was not let through or whose answer never came, writes
  the same place — never a second program — and keeps the moment the
  first was made at.
- **The moment is the database's clock's**, as far as the phone has
  heard it.
- **While it is on its way** the button says «Нийтэлж байна…» — «Хадгалж
  байна…» for a hidden save — the step is on grey and nothing in it can
  be changed, and nothing leaves the form. After eight seconds the form
  says that the network is slow and where to look («Сүлжээ удаан байна.
  Түр хүлээнэ үү… Гарвал хадгалагдсан эсэхийг дараа нь «Миний
  хуваарь»-аас шалгана уу.») and lets go: the save is made or not all
  the same.
- **Once it is saved the form closes**, and the page under it — the
  desk, or the program's own page — says at its top «Нийтлэгдлээ», or
  «Хадгалагдлаа — гишүүдэд харагдахгүй», until it is left.
- **Why nothing was saved is said** over the buttons, and the form stays
  as it is: no connection, a change still on its way, the program
  removed meanwhile («Энэ сургалт аль хэдийн устгагдсан байна.»), a
  poster that cannot be kept, or that it did not go through («Хадгалж
  чадсангүй»).

### Leaving, and what the form reads

The header's arrow goes a step back, and from the first step out of the
form; the phone's own back button does the same, and a swipe from the
edge leaves only where the arrow would, on the first step. **Leaving
with anything changed is asked about first**: «Өөрчлөлт хадгалагдаагүй
байна», «Гарвал энд хийсэн өөрчлөлт хадгалагдахгүй.», «Үргэлжлүүлэн
засах» and «Хадгалахгүй гарах». A form that was left is gone: opened
again, it begins on the program as it is kept, or empty for a new one.
Out of the form is back to the page it was opened from; opened by its
address alone, to the desk.

- **The form opens once**, on the first answers of the coach's record
  and of the program's place — a program as it is kept, read as its own
  page reads it; a new one empty, with one row for a price. What the
  coach has typed since is never read over: a program changed on another
  phone while its form is open does not move the form, and the save
  writes the form over it whole.
- **A member who is no coach taking bookings**, or stops being one while
  the form is open, is told «Та дасгалжуулагчаар бүртгэгдээгүй байна.
  Админд хандана уу.», whatever the form held.
- **A program that is not there** when its form would open — removed,
  never made, or an address that names none — «Ийм сургалт олдсонгүй».
  One removed while its form is open leaves the form as it is, and the
  save says that it is gone.
- **A reading that fails** says «Дасгалжуулагчийн мэдээлэл уншигдсангүй.
  Холболтоо шалгаад дахин оролдоно уу.» with «Дахин оролдох». Where the
  form was open already, «Дахин оролдох» brings it back as it was typed.
  One that takes long says «Сүлжээ удаан байна. Түр хүлээнэ үү…» in
  place of «Ачаалж байна…».

A screen reader is told the header and the step's name as headings; the
name's field as «Сургалтын нэр, заавал бөглөнө»; the four levels as one
choice among four; a row's two fields by its number («Багц (жишээ нь: 10
хичээл), 2», «Үнэ ₮, 2») and its ✕ by what it takes out («Устгах: 10
хичээл»); how many learn on one fee as a button with its number; the
poster as a button, and the small picture that stands in for it not at
all; and the last step's head as the name and the level in one. What
stands in the way of a step, why a picture was not taken and why a save
was not made are read out when they are said, and a button whose work is
on its way says so.

### Where it parts from V1's form

The first ten are the shared rule's own (the head of
`packages/core/src/program-form.js`), each with a test:

- **The program a form opens on is read as far as it can be**, and
  copied before a rule reads it, as a program's own page reads one: its
  name, its level, its words and its prices cut to the lengths the
  database holds them to, a price with no name left out, how many learn
  on one fee held to one to ten. V1's form takes whatever is written.
- **A save is checked before it is sent**, as above. V1 sends what its
  form held when it opened, and so writes a program that was removed
  since anew.
- **What a save keeps of the program beside what was typed is taken as
  the program stands at the press**; V1 takes it as it was when the form
  opened. A small picture the database would not take again is left out,
  so that the rest can be saved.
- **A new program has one key**, given as the form opens. V1 makes the
  key at the press, so a second press there makes a second program.
- **A poster the coach took away is removed whatever the form opened
  on**, and no small picture is kept without a poster. V1 leaves the
  poster's place alone where its form opened on a program that had none.
- **Words are cut between two letters**, never inside one. V1 cuts at
  the length wherever that falls.
- **A new picture is handed on only as the steps here make one**:
  written as WebP or as JPEG, and no longer than a poster, or a small
  picture, may be. Any other is told as one that was not saved, and
  nothing is sent.
- **A phone that cannot write one kind of picture goes on to the
  other**, and what is drawn has to be of the kind asked for. V1's
  browser writes a PNG in place of a kind it cannot write, and keeps it
  where it fits.
- **A program is stamped by the database's clock**; V1 by the phone's
  own.
- **When nothing was saved, why is told**, as above. V1 has one line for
  all («Хадгалж чадсангүй»).

And the screen's own:

- **There is no «Болих».** V1 draws it on every step: it drops what was
  typed with no question, and leads to the desk. Here the arrow goes a
  step back and from the first step out, and leaving with something
  changed is asked about.
- **A form that was left is gone.** V1 keeps what was typed until
  «Болих», a save, or its form opened for another program, and shows it
  again when the same form is next opened.
- **Who has the form is read live.** V1 looks once, as its page opens.
- **The first step waits for the poster.** V1 lets the step be left
  while the picture is still being made, and a save pressed before it is
  ready is made without it.
- **What stands in the way of a step is said over the buttons** and
  stays until the form is changed; why a picture was not taken, under
  its button. V1 says each for a moment over its page.
- **Once a program is saved the form closes**, and the page it was
  opened from says so. V1 opens the program's own page.
- **One change of coaching at a time, the connection first, and a slow
  save can be left**, as everywhere in the app. V1 sends at once, and
  its buttons wait for as long as the answer does.
- **An amount's field takes figures alone.** V1's takes anything, and
  reads the figures and the dots of it at the save: «1.200.000» is no
  price there, and a part of a tögrög is counted to the nearest whole
  one («1200.50» is 1201), where the form leaves it out (1200).
- **The picture is chosen from the phone's own list of pictures.** V1
  opens the browser's box for a file, which on a phone offers the camera
  too.
- **The small picture is softened** while the poster it stands in for is
  on its way; V1 shows it as it is.
- **The poster can be looked at over the whole phone** from the form.
  V1's form draws it and no more.
- **How many learn on one fee is chosen in the app's own sheet**, and
  the four levels are the wizard's own choices; V1 has a browser's list
  and four chips.

Kept from V1 as it is: the four steps, their order, their names and
their words; who has the form; what is kept of what was typed — the
lengths, a row with no name left out, six prices at most, an empty
amount as «Тохирно», the most an amount may be; that the second step
asks for a name and the third for a price with a name, and the first for
nothing; the names that begin a row, which row takes one and where the
typing goes on; that the last row taken out leaves an empty one, and
that nothing more is offered at six; the sizes and the plainness a
picture is tried at, the poster first and its small picture after, both
or neither, and the two lines for a picture that was not taken; «Зургийг
хасах»; the write itself; that either button saves the program whole,
shown or hidden, whichever it was; and that nobody is told.

Known, and left as it is for now:

- **A poster another phone removed stays drawn in a form that was
  open.** The save goes by the program as it is read at the press: left
  alone, the program is saved with no poster, as it stood by then.
- **Where a page stands in the form's place** — a reading failed, the
  member is no coach, there is no such program — the arrow leaves with
  no question, though something was typed. After a reading that failed,
  «Дахин оролдох» brings what was typed back.
- **A paste longer than a field lets in is cut by the phone first.** An
  amount's field lets in eighteen letters: one pasted after more words
  than that leave room for is left a smaller amount, which the field and
  the last step show.
- **Typed key by key, the figures after a dot are figures**: «5000.00»
  typed is 500000 as it shows, where the same pasted is 5000.
- **«Засах» can be pressed while another change of the desk is on its
  way.** The form opens; a save made before that change has ended is
  told to wait.
- **What a choosing leaves in the app's temporary place on a phone** —
  the picture chosen, and each try at writing it out — is the phone's to
  clear.
- **On a phone, what a picture lets show through is the phone's to fill
  where it is written as JPEG**; white is put under it only in a
  browser, where the library has the means. WebP, which is tried first,
  keeps it.

### Where it parts from the design (16d)

The design canvas does not draw the form. It has the frame of the wizard
a game is made with (05): the navy header with the step counted, the
segments and the step's name under it, the steps scrolled between them
and the buttons along the bottom edge, over the whole phone with no
bottom bar. Its pieces are the app's own — the wizard's fields, choices
and buttons, a program page's poster and price lines, the sheet a list
is chosen from. On a phone narrower than 350 dots «Буцах» is drawn
narrower, so that «Нийтэлж байна…» beside it is whole.

Checked in a browser only, with stand-in data; no save was tried against
a real database. The stand-in coach has seven programs — one that says
everything a program can, with a tall poster and two members who asked
to join; one that says the least; a hidden one; one with six prices and
ten who learn on a fee; one with a wide poster; one with the longest of
everything the database lets in, and a poster that is a strip; and one
that holds what a program should not — and two records that are no
program at all. What a step shows is held, line for line, against what
the form's own model says of the same program and the same typing, asked
outside the browser; what a save sends, against what the shared rule
writes from the same readings at the same moment; and the poster made of
a picture, against what V1's own source makes of the same file in the
same page. Eight parts, 3,646 checks in each language, all met: what the
form says, step by step, for a new program and for each of the set
(440); typing (223); the poster (846); the save (324); leaving (151);
what the form reads, and when (491); the ways in and out (275); and how
it is laid out (896).

Among them — typing: the name and the words typed, pasted with their
line ends and pasted longer than they may be, a letter of two halves at
the edge; an amount typed, and pasted with its commas, its spaces, the
currency's sign and a part of a tögrög; the names that begin a row in
each state of the rows, «+ Мөр нэмэх», a name typed into the row it
adds, the ✕, six rows; and the list of one to ten. The poster: ten files
chosen through the browser's own box — a photograph larger than a
poster, a picture that lets show through, a tall one, a wide one, a tiny
one, one of a single dot, one taken on its side, one too large at every
try, a moving one and a drawing — each poster and small picture held to
V1's by kind, shape and dots; a browser that writes no WebP; a file that
is no picture; what the form says while a poster is made, a save pressed
meanwhile, and the poster that still stands looked at until the other
comes; the box closed with nothing chosen, and one that never answers; a
poster taken away, kept and replaced, each as the save then writes it,
shown and hidden; one picked and taken away again, and the form left
with no question; and every address made for a file or a picture given
back. The save: a new program from the desk and by its address alone, a
change from the desk and from the program's page; refused by the
database, with no connection, with another change on its way, slow and
left while slow; a program removed and a coach switched off since the
form opened; another phone's change under an open form; the database's
clock ahead of the phone's; two presses at once; and a press on the step
while a save is on its way. Leaving: every way out with nothing changed,
and with something unsaved — asked, stayed in, and left —, and the arrow
a step at a time. The readings: either place refused, slow and never
answered; a member who is no coach; a program that is not there, and one
that is no program; the poster slow, unread, gone and not a picture, and
a small picture that will not draw; a reading the database stops under
an open form, and «Дахин оролдох»; and that the form reads its two
places for as long as it is looked at and no longer. The ways in: the
desk's row and each program's «Засах», the row on a program's own page;
that none leads to a page of V1's; and that nothing of one program's
form is carried into the next, each new form with a key of its own. The
layout: each step, each line the form can say and each panel over it at
320, 360 and 390 points and on a tablet — nothing past the screen's
sides, nothing to press smaller than 44 points or lying over another, no
word cut short.

The runs found two faults in the form, both put right. On a phone 320
points wide «Нийтэлж байна…» was cut short beside «Буцах»: under 350
points «Буцах» is now drawn narrower. And an amount pasted with a part
of a tögrög was taken figure for figure — «50,000.00» as five million.
The same was true of the two prices of a coach's own words («Миний
танилцуулга», above), which this step puts right with it: one rule
(`coach-model.ts`: `amountFigures`) now reads a pasted amount for both.
Two cases of such an amount were added to that form's run: on the build
before this step it fails in those two and in none of its 466 others.

That the checks can fail was tried with faults planted one at a time:
186 in the screens and what they are made of, of which the run catches
181. The five left make no difference a built app shows: each is a
second guard behind one that is caught (a second press while a save is
on its way, a poster taken away while another is being made), or behind
what the router and React do themselves (the question answered with
«Хадгалахгүй гарах», an answer that comes for a form that was left), or
stands for what no page reaches (a last step with no name). Six of the
faults showed a check that was missing, and each was added — a press
where the poster stands while a save is on its way, the poster looked at
while another is made, a save pressed while a poster is being made, a
name typed into a later row, a second new form's key, and leaving once a
poster was picked and taken away again. And 219 in the form's model
(108), the shared rule (74), the drawing of a poster (22) and what is
kept of an amount (15), of which their tests catch 218 — the one left
makes no difference (a second check of a small picture's length, which
the reading has already held). The save was put to the database's own
rules in the local emulator and to the database in memory that the
rule's tests use, side by side: 35 saves as the form makes them — made,
not sent by the rule, and turned away by the database — and 78 whole
records written straight to the two places, 27 that are let through and
51 that are turned away: what each answered, and the tree each left,
were the same. The screens that were there before the step were set
beside themselves as the commit before draws them — 143 screens and
1,606 checks in each language, every word, every element with every
attribute where it stands, and the picture: the same, but that the rows
«Сургалт нэмэх» and «Засах» were named to a screen reader as opening in
a browser and are now named by their own words; pressed, they opened
V1's form before and open the app's own now. A picture is held to the
byte. One and the same build draws some screens in one of two ways from
one opening to the next, a few dots of an icon's or a poster's edge
apart — counted on two of them, 24 openings of each build: each build
drew both pictures, and a picture stayed as it was for as long as its
page was open — so a pair whose pictures differ is opened again, and the
two builds draw the same where a picture of the one is, to the byte, a
picture of the other; one dot of a page drawn five levels of 255 off
still fails it, on each of the 52 screens it was tried on. Each build
set beside itself is the same as well (1,572 checks in each language).
And the desk's whole run (above) was made again on this step's build,
with the two rows as they now are: 3,062 checks in each language, all
met.

Still to be seen on a phone, first: the phone's own list of pictures —
what it asks, what it shows, and a picture chosen from a cloud library;
how long a large photograph takes to become a poster, and the poster of
one taken on its side; a picture that lets show through written as JPEG;
the keyboard over the name, the words and a row's two fields, and the
field the typing goes on in after a name is pressed; the back gesture
and Android's back key on each step, with something unsaved and while a
save is on its way; the poster over the whole phone; the form on the
smallest phone; and VoiceOver and TalkBack on the rows, the levels and a
button that waits.

## The members' list (17)

One screen, under the «Бусад» tab with the bottom bar, at `/club/members`:
the hub's «Гишүүд» row opens it. Until this step that row opened V1's
page over the app.

**One press is real.** There is no test system behind the app. The star on
a member's row follows that member, or stops following them: the moment
it is pressed, the two places V1 keeps a follow at are written in the
database V1 uses, and the other member's followers change with it.
Nothing else on the screen writes: the list, the circles, the indexes and
a member's bank details are only read. The screen was tried with the data
layer replaced, never against the club's own members.

The rules are those of V1's page and its two dialogs (`src/app.js`:
`renderUsersList`, `showUserDetailsModal`, `showBankDetailsModal`, with
`MN_BANKS`, `bankLabel`, `communityLabel` and `followBtn`) and of what
they call in V1's store (`src/store.js`: `loadAllUsers`, `followUser`,
`unfollowUser`), written out once in `packages/core/src/member-list.js`,
apart from any screen. V1's page is not rewired to it.
`scripts/test-member-list.mjs` keeps V1's own lines as they stood on
2026-12-10 and holds the shared file to them; its first test reads V1's
two files and fails when one of those lines is no longer there:

- **Who is listed**: everyone with a record but the system's own, a
  member on hold too.
- **The circles the list is cut by**: the viewer's own where they are in
  any, and every circle where they are in none — one nobody is in too —
  each with how many of the listed members it holds.
- **A member's own circles by name**; one nobody knows reads as its id.
- **A bank's name**: in English for a viewer who reads English, where it
  is one of the thirteen V1's form offers; any other as it is kept.
- **What «Данс + IBAN хуулах» copies**: the IBAN without its «MN» and the
  account number after it; offered only where both are there.
- **What a follow writes, and an unfollow**: `true` under
  `follows/{me}/{them}` and under `followers/{them}/{me}`, and both
  places removed.
- **A member's Handicap Index®** as GHIN® gave it for the number the
  member has now: the records V1's admin page reads.

What the screen shows is worked out in `src/members/members-model.ts`,
with tests.

What is read, each where V1 keeps it (`src/data/members.ts`,
`circles.ts`, `ghin.ts`) — by one hook (`use-members.ts`), and by the
screen for the one member whose panel is open:

| What | Where | When |
|---|---|---|
| The public half of every member's record, whole | `users` | when the list is opened; kept ten minutes, and the read the wizard's picker makes too |
| The circles an admin added | `circles` | once for each start of the app |
| Whom the member follows and who follows them, live | `follows/{member}`, `followers/{member}` | while the list is looked at |
| Every member's index, whole — for a viewer who is shown GHIN®, and for nobody else | `ghin` | when the list is opened; kept ten minutes, for the member who read it |
| One member's bank: its name, the account number and the IBAN, each by itself, and nothing else of the private half | `userPrivate/{member}/bankName`, `…/bankAccount`, `…/bankIban` | when that member's panel is opened, and again at every opening; nothing of it is kept |

V1 reads the list, and with it every member's bank details, at each visit
to its page.

### The list

From the top (`members-screen.tsx`, `members-parts.tsx`):

- **The top bar**, «Гишүүд», with the arrow back to the hub.
- **The search field**, «Нэрээр хайх…». A name typed is looked for among
  every member, whatever circle is open: in any part of a member's names
  — the given name, the family name, the two in either order, the
  nickname, the old name and the whole name as the record keeps it — in
  small letters or large, a space more or less. Those whose own name
  begins with what was typed come first, then those it only turns up in,
  each in the list's order. While a name is typed the tab drawn as chosen
  is «Бүх тоглогч», and a press on a tab lets go of the search. Where
  nobody answers: «Олдсонгүй».
- **The tabs**: «Бүх тоглогч», which the list opens on, then the circles
  (the rule above), each with its count. The row slides sideways where
  the names do not fit and brings the chosen one into sight; a name
  longer than the narrowest phone shows with its count is cut with «…».
  A circle nobody is in says «Гишүүн байхгүй».
- **The head of the columns**: «ГИШҮҮН · А–Я», «H.I.™» where the viewer
  is shown it, «ДАНС», «ДАГАХ».
- **A row a member**, sixty points high or more: the initials in a
  square; the name as everywhere in the app, «Б. Тэмүүлэн» — for a member
  with no given name the nickname, else the name the record has — on two
  lines before it is cut; «ТА» on the viewer's own row, which is on
  yellow, or «ДАГАГЧ» on a member who follows the viewer; under the name,
  where it says more, the nickname, or the whole name for a member with
  no nickname; the index, for a viewer who is shown it; the card, which
  opens the member's panel as the row itself does; and the star, filled
  for a member the viewer follows. The viewer's own row has no star.
- **The order**: by given name — for a member with none by the nickname,
  then the old name, the whole name kept, the family name — as the
  phone's language orders letters, and two of one name by their keys.
- **«H.I.™»**, for a viewer who is shown GHIN® — an admin, while the
  trial switch (`GHIN_STAGE`) stands where it does: the index as the
  guide writes it — «8.7», «+1.2», «NH», and «12.3M» where the Handicap
  Committee has set it, the letter as GHIN® writes it — and «–» for a
  member GHIN® gave none. The column is empty until the indexes are read.
  Where they cannot be read a line over the list says «Handicap Index®
  уншигдсангүй», and the column stays empty for that visit. Where an
  index on the list as it is drawn comes from GHIN®'s trial copy,
  «Туршилтын өгөгдөл: өнөөдрийн тоо биш» stands over the list, as on the
  home screen. The column is as wide as its head and wider where a figure
  needs it — a figure is never cut, the name gives the room. The app
  works out no index of its own (`docs/handicap-terms.md`).
- **While the list is read** the page says «Ачаалж байна…», after a
  while «Сүлжээ удаан байна. Түр хүлээнэ үү…», and where it is not read
  within half a minute «Гишүүдийн жагсаалтыг уншиж чадсангүй.» with
  «Дахин оролдох». A list once read stays while a newer one is on its
  way, and where a newer one cannot be read.

### A member's panel

A sheet from the bottom edge, which the row and the card both open
(`MemberPanel`). Its title is the member's name, whole however long it
is. Under it, as far as the title does not say it already: «Овог нэр» —
the given name and the family name after it, as V1 writes a whole name —
«Username», and «Тойрог», the member's circles by name. Then the bank
details, read when the panel opens:

- while they are read, «Ачаалж байна…», and after a while the line for a
  slow network;
- not read within half a minute, or refused: «Дансны мэдээллийг уншиж
  чадсангүй.» with «Дахин оролдох», which reads again;
- none kept: «Данс бүртгээгүй байна.», and on the viewer's own panel «Та
  дансаа бүртгээгүй байна. Тохиргоо хэсэгт нэмнэ үү.»;
- read: «Банк», «Данс» and «IBAN», each on a line of its own, «–» where
  one is missing, and «Хуулах» at the end of the account number and of
  the IBAN. Neither is ever cut: a long one goes on to a second line.
  Under them «Данс + IBAN хуулах», where both are there.

«Хуулах» puts the very letters shown into the phone's clipboard
(`src/data/clipboard.ts`, over `expo-clipboard`), and «Хуулагдлаа» — for
the two together «IBAN + Данс хуулагдлаа» — stands under the lines for
two and a half seconds; where the phone or the browser does not take it,
«Хуулж чадсангүй», in red. The app never reads the clipboard. The cross,
«Хаах», a press beside the sheet and Escape close the panel, and what was
read of the bank is let go of.

### The one change

The star (`follow`, `unfollow` in `src/data/members.ts`). Both places are
written in one write — both or neither — and the game page's star, which
uses the same two functions, writes that way too since this step. The
database's client shows the change at once and sends it when it can; the
list's star is filled, or emptied, by what the client then reports. A
write the database refuses is told above the list, «Хадгалж чадсангүй.
Дахин оролдоно уу.», where the member is looking however far down the
row was, and the star goes back. Nothing is written for the viewer's own
row, or for a member kept under a key that cannot stand in an address.

### Where it parts from V1's page

The first nine are the shared rule's own (the head of
`packages/core/src/member-list.js`), each with a test:

- **A member's record is read as far as it can be**: the names that are
  words, each on one line and cut to sixty letters, never in the middle
  of a letter; the circles that are words, forty at most; a GHIN® number
  that is one. V1 prints whatever is there.
- **A member is listed under the key the record is kept at**, where that
  key can stand in an address: a member is followed, and their bank
  details are read, at that key. V1 goes by the id the record names.
- **A record with no name at all is nobody to list.** V1 lists it as «-».
- **Five thousand members are listed at most**, the first by key.
- **A circle is read as far as it can be**: an id and a name that are
  words, the name on one line and cut to forty letters. Among a member's
  own circles «all» is no circle, as it is none on a game; V1 writes
  «Бүх тойрог» for it.
- **A bank's name is a word**, cut to sixty letters. **An account number
  and an IBAN are shown whole or not at all**: one line of sixty-four
  letters at most, or a whole number above nought written out — a part of
  an account number is another account number. Neither is shown where it
  holds a sign that is not seen (among those, the signs that turn the
  letters beside them around), a letter of a script written from the
  right, which does the same to the figures beside it, or a letter
  written in two halves: with one of them a number could read one way and
  be copied another. V1 prints and copies whatever is there.
- **What is copied is what is shown**: no space before or after it. V1
  copies what is kept.
- **Following is one write to both places.** V1 writes the two side by
  side, and one can fail alone.
- **A Handicap Index® is read only as GHIN® writes one**: a number, or
  figures with at most one after the point, a sign before them and one
  letter after («12.3», «+1.2», «12.3M»), or two letters alone («NH»,
  «WD»); and none is beyond fifty-four either way, since no Handicap
  Index® is larger. V1's list has no such column: its admin page reads
  the same records and prints whatever word is there.

The screen's own:

- **The list is drawn from the public half of the records alone**, and a
  member's bank details are read when their panel is opened: three
  places of that one member. So what stands under a name is never the
  bank's name, as it is in V1 for a member whose two names are the same;
  and the card stands on every row, since the list does not know who has
  an account — V1 draws it only for a member with one.
- **No phone number is shown.** V1's panel has a line for it.
- **One panel**, which the row and the card both open. V1 has a dialog
  for each, and the bank's lines in both.
- **«Бүх тоглогч» comes first and is what the list opens on**, with the
  circles as tabs beside it. V1 lists each circle folded, and everyone
  after them.
- **A member is named as everywhere in the app**, «Б. Тэмүүлэн», with
  the nickname under the name. V1's row is the nickname, with the whole
  name under it.
- **The list runs by given name**, as the wizard's picker does. V1's
  runs by nickname.
- **A name is looked for as the picker looks for one**, and in the whole
  name the record keeps besides; those whose own name begins with it come
  first. V1 looks in the nickname and the whole name, in the page's order.
- **The «H.I.™» column**, for a viewer who is shown GHIN®. An index the
  committee has set is shown with its letter — on the home screen and on
  Account too, which showed «—» for one until this step; one that is
  withdrawn («WD») is shown as none.
- **A follow the database refuses is told**, and the star goes back. V1
  says nothing.
- **«Хуулагдлаа» stands in the panel**, under the lines, and a copy that
  was not taken is told. V1 shows a toast, and nothing for a copy that
  failed.
- **A name, a circle's name and a bank's name stand on one line each**:
  a line break, a tab or a run of spaces in them is one space, as a web
  page shows it.
- **In English the two buttons' columns are «BANK» and «FOLLOW»**, and
  the member's own card is «View my account»: words V1's page does not
  have.

Kept from V1 as it is: who is listed, a member on hold among them; the
circles a viewer is shown and their counts; that «ДАГАГЧ» marks a member
who follows the viewer; the banks' names in English; what «Данс + IBAN
хуулах» copies — the IBAN first, without its «MN», then the account
number — and V1's own words for the panel's lines, «Овог нэр»,
«Username», «Данс + IBAN хуулах» and «IBAN + Данс хуулагдлаа»; that a
record not yet moved keeps its bank in the public half, and the private
half wins where it has the place; and the trial switch that decides who
is shown GHIN®.

Known, and left as it is for now:

- **The star's write waits for a connection**, as every write of the
  database's client does, and is lost if the app is closed before one
  comes. The star shows the change meanwhile.
- **A read of the list that never answers** is given up on after half a
  minute, but the read itself stays the one the data module holds for
  ten minutes: «Дахин оролдох» within that time waits on the same read.
- **What stands under a name is cut with «…»** on one line, and a name
  past its second line too. The panel says both whole.
- **An index that is withdrawn («WD») is shown as none**, on the list,
  on the home screen and on Account: the guide has no way of writing one.
- **The home screen and Account show an index beyond fifty-four as it is
  kept**; the list shows none. Their own reading of a record is owed the
  pass the list has had.
- **A GHIN® number kept as a number that is not whole** reads as other
  digits than were meant; such a member gets no index, since GHIN®'s
  record is about another number.
- **V1's panel leads on to a member's GHIN® scores**, for a viewer who is
  shown GHIN®. The app's panel does not yet.
- **A member's picture is not drawn**: the row has the initials, as the
  design draws it.

### Where it parts from the design (17)

- **Under the name the design's sample has the bank's name.** The app has
  the nickname, or the whole name: the list does not read the bank
  (above).
- **The card on every row**, for the same reason; the design draws it on
  each row too, and V1 only where there is an account.
- **«H.I.™» only for a viewer who is shown GHIN®.** The design draws the
  column for everyone; while GHIN® is on trial, V1 shows an index to
  admins alone, and the app works out none of its own.
- **A member's panel is not drawn at all** on the canvas. It is put
  together from the app's own pieces: the sheet, a label and its value on
  a line, the link word «Хуулах», the outlined button.
- **The counts are the club's own**, not the canvas's 148, 42 and 18, and
  the circles are the viewer's.
- **On a phone narrower than the design** a name takes a second line
  before it is cut, «ДАГАГЧ» goes under the name where the two do not
  fit side by side, and the two columns over the buttons are a little
  wider than the buttons, so that «FOLLOW» is not cut.
- **A name is whole in the panel's title**, on as many lines as it needs:
  the shared sheet (`src/ui/sheet.tsx`) takes the number of lines its
  title may have, and every other sheet keeps its one line.

Checked in a browser only, with stand-in data: eight stand-in lists of
members — the canvas's nine among 148, with 42 of them in Club and 18 in
Eagle as the canvas counts them, a member on hold and the system's own
record among them; the viewer alone; no list, a list of nobody and a list
that is a word; 5,200 members; the longest names and nicknames, with a
space to break at and with none; and records that say odd things: a member
that is a word, a number, a list or an empty record, names that are
numbers, lists or spaces alone, names a web page would take for its own
marks, a name with a line break, one with an emoji and one of five
thousand letters, a record that names another member's id, circles that
are a word, a map, a list with other things in it and a hundred of them, a
GHIN® number that is no number, two members of one name, members with one
name of the five alone, keys in Cyrillic, with a space, and such as every
object answers to, and bank details left in the public half of a record —
with each member's bank details beside them: as V1's form saves them, an
account number kept as a number, one written with spaces, an IBAN alone, a
bank alone and none at all, and for the odd records what a web page would
take for marks, a line break in each, an account of sixty-four digits and
an IBAN of sixty-five letters, numbers, lists and records where words
should be, nought, a number below nought and one too large to write out,
an account with a sign that turns its figures around and one with a sign
that is not seen; the circles as they are built in, with two an admin
added, with 250 more, and with odd ones; whom the member follows and who
follows them as the canvas has it, as the game page's stand-in has it,
nobody, and what is no list of follows; GHIN®'s records as they are, with
two from its trial copy, refused, late, none, a word, odd ones and indexes
with a letter after them; seven viewers — a member of two circles, the
same as an admin, an admin in no circle, a member in none, one with a
GHIN® number of their own, a marshal, and a member the first one follows;
and reads that fail, fail once, never answer or answer late, the list's,
the indexes' and the bank details' each by itself. 145 states a width — 34
of the page, 28 of the tabs and the search, 14 of the star, 59 of a
member's panel and 10 of the ways in and out — at 390, 360 and 320 points
in both languages, 1,848 pictures; the three widths agree, state by state,
on every word, every address, on what was read, on what was written and on
what was copied, and the two languages on all of it but the words — but
that a picture of the hub's stand-in news that is not there was asked for
twice in two of the six runs and once in the others, as the browser
pleases (it does so on the build before this step too). Among them: the
list as each of the seven is shown it, with the indexes read, from the
trial copy, refused, late, missing, a word, odd and with letters, and with
no column at all; one member, nobody, and 5,200, of whom five thousand are
counted and listed, the rows drawn a part at a time as the list is moved
up; each circle chosen, one nobody is in, a circle's name too long for its
tab, and the last tab brought into sight and left again; a name looked for
by the given name, the family name, the nickname, the two names in either
order with spaces between, the whole name, in capitals and in Latin
letters, one nobody has, spaces alone, seventy-six letters typed into a
field that takes sixty, a search in a circle, a circle chosen during a
search, and the field cleared; the star pressed to follow and to stop,
twice on one member, on three members in a row, in a search, in a circle
and by an admin, refused, refused and then let through, refused and a
circle chosen, shown and then taken back, and answered late; the viewer's
own row, which has none; the panel opened by the row and by the card, the
viewer's own with a bank and with none, a member on hold, members with
every kind of bank details above — each line copied, and the two together
— and every odd record; the bank details read late, never, refused,
refused once and read again, refused for one member and read for the next;
a copy taken, not taken, not taken and then taken, «Хуулагдлаа» standing
its two and a half seconds and starting them over at a second copy, and a
copy that answers after its panel was closed and another opened, which
says nothing there; the panel closed by the cross, by «Хаах», by a press
beside it and by Escape, and opened again; the list read again after ten
minutes with a member renamed and one gone, a later read that fails — the
list stays while the page is still there, and a page opened anew says so
and reads again when asked — and the same list within the ten minutes, for
which nothing is read; every way in and out — the hub's row, the arrow,
the address alone, another tab and back, with the live reads stopped and
started again — and the order the Tab key goes in. Nothing was written but
by the star's own runs, nothing was copied but by a press of «Хуулах», and
no page of V1 was opened. With the browser's own clipboard in place of the
stand-in, the three copies were read back from it, in both languages: the
account number, the IBAN, and the IBAN without its «MN» followed by the
account number, as V1 copies the two. What no picture runs — the data
modules' own lines, a stand-in standing in their place — was run by itself
against a stand-in for the database's module, outside the repository: the
list read once and kept ten minutes, a read that failed not kept and not
undoing a later one, the three places of one member's bank details and
nothing else of that member's private half, every member's index kept for
the member who read it and handed to no other, and a follow or an unfollow
as one write to both places, with none sent for oneself or for an id that
cannot stand in an address. Before and after, 3,424 pictures of the
screens around it — the hub, a game's page, the two wizards with their
clock sheet, the step before joining, Account with its two sheets, the
notices, the lists, the home screen and Account with each kind of index
GHIN® can give, the food menu with its search field, the checkout, the
member's orders, and every state of coaching's first page, of a coach's
page with the steps that book a lesson and move one, and of a program's
page with the step that asks to join it: 3,129 the same; 279 with the
bottom bar a shade off — a faint band at the foot of a whole-page picture,
or a few pixels at one of its icons — a spinner at another point of its
turn, or a few pixels of a picture or of the red badge on Account's row of
notices: each a run's own, which the build before this step shows as well;
and 16 the home screen and Account with an index the Handicap Committee
has set, which is shown now, with its letter («12.3M» and «+54.0M», where
there was «—»). What the food menu, the checkout, the member's orders and
coaching's three steps read, wrote and opened was held side by side too,
state by state — 1,388 of them, each width and language counted by itself:
the same in all but three, and those a run's own — in one, three reads
sent side by side were answered in another order, once, and not again in
four more runs of that state on either build; in two, the coach's number
was read a time more or a time less, as both builds do from one run to the
next. Lines of the rule changed on purpose — 346 of them — each made a
test fail but one, which gives the same answers; and of 254 in the app's
model and the index's formatter, each did but three, which give the same
answers too. And the rule and the model were handed the list, a member's
record, the circles, who follows whom, GHIN®'s records and a member's bank
details with one place after another replaced by what it should not hold —
a word, a number, a list, nothing, a record of the wrong kind, a name
every object answers to — from three beginnings, a club as it might be
kept, a bare one and one whose records are odd already, and then each of
the rule's functions by itself: 385,356 readings in the last pass, none
stopped, none ran without an end, and nothing was found to set right. The
script that does this was held to account too: of 81 faults planted in the
rule and the model, one at a time, it noticed 79, and the other two change
no answer. Three faults came to light on the way and were set right, each
with a test: a long name could be cut in the middle of a letter written in
two halves, where its reading stops; a blank word was read as the index
«0.0», on the home screen and on Account too; and the signs no account
number is shown with did not take in every sign that is not seen. Still to
be seen on a phone, first: the list under a finger with a whole club's
members in it, and how long it takes to arrive on a phone's own
connection; the row of tabs slid by hand; the keyboard over the search
field; the panel rising over the bar, with a name of two lines in its
title, and the phone's back button and back gesture over it; a copy, and
what a bank's app is then given to paste; the star on a real connection, a
slow one and a lost one; and the page on a narrow phone and with the
phone's type set larger.

## The ranking (18)

One screen, under the «Бусад» tab with the bottom bar, at `/club/ranking`:
the hub's «Чансаа ба статистик» row opens it. Until this step that row
opened V1's statistics page over the app.

The design's screen 18 has three tabs — «Чансаа», «Eagle · Birdie» and
«Статистик». This section is the screen's frame and the first of them.
The two others — one page in V1, its statistics page — are the next
section's (18b); until that step a press on either opened V1's page over
the app.

**Nothing here writes.** The ranking is uploaded by an admin on V1's page;
the app only reads it. The screen was tried with the data layer replaced,
never against the club's own ranking.

The rules are those of V1's page and of the panel on its home page
(`src/app.js`: `renderRankingPage`, `renderHomeRanking`, `rankingRowHTML`,
`rankingDeltaHTML`, `formatRankingPoints`), written out once in
`packages/core/src/club-ranking.js`, apart from any screen. V1's pages are
not rewired to it. `scripts/test-club-ranking.mjs` keeps V1's own lines as
they stood on 2026-12-10 and holds the shared file to them — over rankings
made the way V1 makes one, an upload and another after it
(`packages/core/src/ranking.js`: `mergeRankingUpload`, which is V1's admin
page's and is not touched) — and its first test reads V1's two files and
fails when one of those lines is no longer there:

- **A row**: the place the upload gave it, the name, and the points with
  one figure after the point.
- **How a row moved**: up or down by as many places as lie between the
  place it held in the ranking before and the one it holds now; a dash for
  the same place; a mark of its own for a name the ranking before did not
  hold.
- **The order**: the rows as the upload saved them, two rows on one place
  as they are.

What the screen shows is worked out in `src/ranking/ranking-model.ts`,
with tests.

What is read, where V1 keeps it (`src/data/ranking.ts`), by one hook
(`use-ranking.ts`):

| What | Where | When |
|---|---|---|
| The moment of the upload | `ranking/updatedAt` | each time the tab comes into sight: the screen in front, and «Чансаа» the tab chosen |
| The rows, from the first on: a thousand at most, asked for by key | `ranking/entries` | the same |

Nothing else is asked for: V1 reads `ranking` whole at each visit, and with
it the whole ranking before this one, which only the next upload needs. A
row carries the place it held before.

The ranking is waited for thirty seconds. After eight the page says the
network is slow; a read that is refused, or that never answers, ends in
«Чансааг уншиж чадсангүй.» and «Дахин оролдох». A ranking that has been
read stays on the screen: a later read that says the same changes nothing,
a newer upload takes its place without closing the pages the member had
opened, and a later read that fails leaves what was read.

### The page

From the top:

- **The tabs.**
- **«Шинэчлэгдсэн: 5-р сарын 10 · Ням»**: the day of the upload on the
  phone's own calendar, with its weekday, and with its year when that is
  another one. No line where the record does not say when.
- **«Таны байр»**, a yellow band over the list: the member's own place,
  how it moved, and their points with «ОНОО» — there before their row is
  reached, and it stays while the list is drawn up under it. Only for a
  member the list names (below).
- **The list**: «БАЙР», «НЭР», «ОНОО» and how each row moved — a
  triangle up or down with the number of places, a dash, or «ШИНЭ». The
  first three places stand in a navy square, whoever shares them. The
  member's own row is yellow and carries «ТА».
- **«Цааш үзэх (130)»** under the twentieth row: twenty more, and in
  brackets how many of the list are not shown yet. No button once all are.
- **With no ranking**: «Чансаа оруулаагүй байна» — nothing uploaded yet, or
  a list with no row in it.

### Which row is the member's

An upload is a spreadsheet of names: a row names a person and holds no
member. So the name is all there is to go by, as on a tournament's board
whose line carries no id. `rankingMine` takes a row for the member's by
one of three readings, the surest first:

- both names whole, in either order, however capitals, dots and hyphens
  stand in them, in any spelling the member's record holds (the given name
  and the father's, the whole name, the old name);
- the same with one letter of one word amiss — only for a row that writes
  its words out. A row with a word of one or two letters is a shortened
  name, and a letter amiss in so short a word is another name:
  «Ат.Тэмүүлэн» is not «Бат Тэмүүлэн», and «Д.Тэмүүлэн» is not
  «Б.Тэмүүлэн»;
- the name as a list shortens one: the given name whole, and of the
  father's name its first letter or two — «Б.Тэмүүлэн», «Ба. Тэмүүлэн»,
  «Тэмүүлэн Б».

The surest reading that finds any row decides, and only where it finds
exactly one: of two rows that could both be the member's, neither is.

**A name is not a member.** Two members whose names the list writes the
same way are both shown its row as their own — the one it is not, too,
where the other is not on the list. That cannot be told from a list of
names; it ends when an upload names the member (asked in `TASKS.md`).

The member's own names are read as far as they are words, each on one line
and no longer than a name is shown: a record that holds something else
where a name should stand names nobody by it, and the page is drawn all
the same.

### Where it parts from V1's page

The first five are the shared rule's own (the head of
`packages/core/src/club-ranking.js`), each with a test:

- **The record is read as far as it can be.** The rows are the list's
  places in their order — or, where the database hands the list over as
  numbered places and not as a list, those in the order of their numbers —
  and a thousand at most. A place that holds no record is no row, and
  neither is a record with no name; a name is words on one line, cut to
  sixty letters. V1 takes the list as the record has it.
- **A place is a whole number from 1 to 9,999**, as a number or written
  out; a row with anything else there stands in the list with no place and
  no movement. V1 takes the place as the record has it.
- **Points take one figure after the point where they are a number written
  plainly** — «254», «65.66667», «65,7» — however many figures stand
  after the point: a sheet that keeps an average as a number hands
  «65.66666667» over, and V1's upload stores a cell as the sheet shows it.
  They are shown as they stand, on one line, where they are any other word
  of twelve letters at most; a longer word is not shown in part. A comma
  with three figures after it may mark a thousand — a sheet that shows its
  numbers so hands «1,234» over — so such a word is left as it stands. V1
  reads a number off the front of whatever is there: «1,234» and «1,234.5»
  both read «1.2» with it, and «12 оноо хасагдсан» reads «12.0». Points
  below nought carry a minus sign, and none where they round to nought.
- **A row is new only against a ranking before.** How a row moved is said
  against the place it held before, where the record holds one that is a
  place; a row that holds none is «ШИНЭ» in a ranking where some row holds
  one, and where no row does nothing is said. V1 marks every row of a
  first ranking as new.
- **The member's own row is found**, by name. V1 has no such row.

The screen's own:

- **The member's place stands over the list**, and their row is marked in
  it.
- **The list comes a page at a time**, twenty rows, as a tournament's
  board does. V1 draws every row at once.
- **A ranking that cannot be read is told**, with a way to try again. V1
  shows the page of a ranking that is not there.
- **The day of the upload is the phone's own**, with its weekday. V1
  writes the day it was in London at that moment.
- **A column only where some row has something to stand in it**: no
  «ОНОО» over a list of names alone, no place kept for a movement in a
  first ranking. The columns are as wide as the whole list needs from the
  first page on, so that a page brought after it does not move them.
- **A name takes a second line before it is cut.**
- **A row the ranking before did not hold says «ШИНЭ»**, as the design
  draws it. V1 marks it with a dot.
- **The ranking is read again each time its tab comes into sight**, in
  two reads that are bounded (above). V1 reads all of it at each visit.

### Where it parts from the design (18)

- **«Eagle · Birdie» and «Статистик» are not on the canvas**, which
  draws this tab alone (the next section).
- **The day is written the app's way**, «5-р сарын 10 · Ням»; the canvas
  has «5-р сар 10 · Даваа», and 10 May 2026 is a Sunday.
- **Twenty rows to a page.** The canvas draws twelve, as many as its
  picture holds, and «Цааш үзэх (138)».
- **A column the list has nothing for is left out**; the canvas draws a
  ranking that has all three.
- **The band and a row on a narrow phone**: the points go under the place
  where the two do not fit side by side, and a name takes a second line.
- **The names and counts are the club's own**, not the canvas's.


### What it was tried on

(As it was tried at this step, when the two other tabs still opened V1's
page; the next section has their own trial, and the «Чансаа» tab's again
beside it.)

It was driven in a browser with the data layer replaced, never against the
club's own ranking: twenty-four stand-in rankings — the design's, 150 rows
with the member twelfth and up two places; a first ranking, one of names
alone, and one with neither points nor a place before; nothing uploaded, and
a list with no row in it; five rows, twenty, and twenty-one; one that no
upload could have saved, with a place, a name and points of every wrong
kind; the list handed over as numbered places; a thousand rows with the
member 998th; long names, long points and places of four figures; two rows
that could both be the member's; the member's name written whole, and with a
letter amiss; the member's row with no place, as a new row, on the place it
held and nine places down; rows that share a place; an upload of last year,
and one that does not say when; and a newer upload at every other read — six
viewers — the member the design draws, the same as an admin, a member the
list does not name, one with a nickname alone, one whose given name the list
has under another father's letter, and one whose record holds no word where
its names should stand — and reads that are refused, refused once, refused
after the first, late, and never answered. 60 states a width — 31 of the
page, 5 of what is read, 8 of the pages, 8 of the tabs and 8 of the ways in
and out — at 390, 360 and 320 points in both languages, and every page of
the thousand rows at three of those six: 363 states, 762 pictures. The three
widths agree, state by state, on every word, every address and on what was
read, and the two languages on all of it but the words — but that a picture
of the hub's stand-in news that is not there was asked for once or twice, as
the browser pleases (it does so on the build before this step too). Among
them: the page as each of the six is shown it; every ranking above, on its
first page and on the page after it; «Цааш үзэх» pressed to the last row of
150, and forty-nine times down the thousand, where the member's row comes
into the list on the fiftieth page while the band has named it from the
first; a ranking refused, and read at a second try; one that answers after
fourteen seconds, with «Ачаалж байна…» and then the line about a slow
network before it; one that never answers, given up after thirty seconds and
started again; the two tabs that lead to V1, each pressed, both pressed and
«Чансаа» after them, with a ranking that failed and with none, and reached
with the Tab key; the hub's row, the arrow back, the address alone, another
tab and back — the ranking read again, a newer upload taking the old one's
place with the pages the member had opened still open, a later read that
fails leaving what was read — and a page opened anew after a failure, which
says so. Nothing was written, and V1 was opened by the two tabs alone. What
no picture runs — the data module's own lines, a stand-in standing in their
place — was run by itself against a stand-in for the database's module,
outside the repository: the moment and the rows asked for and nothing of the
ranking before, a list longer than the page lists cut to its first thousand
rows in their order, a list with a few rows taken out handed over with those
places empty and one with most of it taken out as numbered places, nothing
uploaded read as nothing, either place refused, and whatever is there handed
on as it is. Before and after, the screens around it — the hub in each set
of orders and as four other members, a game's page, the wizard that makes a
game and the one that edits it, the step before joining, Account with its
two sheets, the notices, the lists and the home screen, at three widths and
five of them in English; and the other screens under the «Бусад» tab: the
member's orders, coaching's first page in both languages, a coach's page, a
program's page, and the members' list at 390 and 320 points and in English
with its ways in and out — were pictured on the build before this step and
on the final one, 1,778 pairs: 1,604 the same; 58 with the bottom bar a
shade off, a faint band at the foot of a whole-page picture; 82 with a few
pixels of one of the bar's icons, of the red badge on Account's row of
notices or of a stand-in picture; 17 a spinner at another point of its turn;
and 17 the members' long list in a whole-page picture of another length — a
run's own: taken again, each build gave each length, and two pictures of one
length were the same picture. None is the step's own. What the pages said,
read, wrote and opened was the same on both builds in all 624 cases logged.
Lines of the rule changed on purpose — 265 of them — each made a test fail
but ten, which give the same answers; and of 128 in the app's model, each
did but one, which gives the same answers too. And the rule and the model
were handed the ranking and the member's record with one place after another
replaced by what it should not hold — a word, a number, a list, nothing, a
record of the wrong kind, a name every object answers to, a word of a
million letters — from five beginnings, a ranking as the design draws it, a
bare one, one whose rows are odd already, one whose rows stand far apart and
a thousand rows, and then each of the rule's functions by itself: 875,464
readings in the last pass, none stopped, none ran without an end, and
nothing was found to set right. The script that does this was held to
account too: of 88 faults planted in the rule and the model, one at a time,
it noticed 86, and the other two change no answer. Three faults came to
light on the way and were set right, each with a test: a word where points
stand was shown in part — up to a long run of spaces in it, or cut at its
twelfth letter; the member's own names were taken as they stood, where a
row's are read as far as they are words; and a word of any length was read
to its end before it was turned away. Still to be seen on a phone, first:
the list under a finger with the band standing over it, and how long a
ranking takes to arrive on a phone's own connection; «Цааш үзэх» down a long
list; the row of tabs on a narrow phone and with the phone's type set
larger, where it slides; and the phone's back button and back gesture on
the screen.

## A season's eagles and birdies, and its figures (18b)

The two other tabs of the ranking's screen (`/club/ranking`): «Eagle ·
Birdie» and «Статистик». Until this step a press on either opened V1's
statistics page over the app. Now all three are the app's own: each is
announced as a tab, and the one looked at as the one chosen.

Both are told of **a season** — a year in which the club has played. One
season is chosen over both tabs, in a strip of years under the tabs where
there is more than one.

**Nothing here writes.** The two tabs read the tournaments and nothing
else. They were tried with the data layer replaced, never against the
club's own tournaments.

They show what V1's statistics page shows (`src/public-home.js`:
`renderClubStatsPage`), which draws V1's own model of it
(`src/club-stats.js`: `seasonYears`, `defaultSeasonYear`, `seasonStats`,
`championsWall`, `holeStats`). The same is written out in
`packages/core/src/club-seasons.js`, apart from any screen; V1's page is
not rewired to it. `scripts/test-club-seasons.mjs` runs V1's model beside
the shared file — over seasons made of every kind of tournament the app
knows — and says, wherever the two part on purpose (below), how. Nothing
of a tournament is worked out there a second time: who won is what the
tournaments' list reads, the lowest round what a results page reads, a
card what the score entry reads. The file adds up.

What the screen shows is worked out in `src/ranking/season-model.ts`, with
tests.

What is read, and when:

| What | Where | When |
|---|---|---|
| The tournaments, as the tournaments' list has them (`src/data/tournaments.ts`) | `tournaments` | while one of the two tabs is the one chosen and the screen is in front |
| The ranking (18) | `ranking/updatedAt`, `ranking/entries` | while «Чансаа» is the one chosen and the screen is in front — until this step, whenever the screen was |

The app asks for the tournaments once and is then told of every change
for as long as it runs (`tournaments.ts`); the screen is among those it
tells only while one of the two tabs is looked at. So a stroke entered in
a tournament moves the figures under the member's eyes; and while
«Чансаа» is chosen or another page is in front, the screen has no list
made for it and draws nothing — the app itself goes on being told, as it
is for the tournaments' list. A tab is drawn when it is first opened and
then kept as the member left it — how far down it was, how many champions
had been brought; put aside, it is not drawn again until it is chosen.

While the tournaments are on their way a tab says «Ачаалж байна…», and
after eight seconds that the network is slow.

### The season

- **The seasons** are the years in which a tournament began, the latest
  first. A tournament still to come makes its year a season.
- **The tabs open on** this year where it has a tournament, else on the
  latest season there is.
- **The strip** is there where there is more than one season: a row of
  years, the chosen one filled, sliding sideways where they do not fit. A
  choice holds for both tabs for as long as that year is still a season;
  another season is another page, from its top.
- With one season, or none, there is no strip: each tab's head says the
  year.

### «Eagle · Birdie»

From the top:

- **«EAGLE 1», «BIRDIE 23»**: how many of each were made in the season.
- **«Шилдэг нүх»**: the hole with the most of the two together, over all
  the courses — «12-р нүх», and beside it «PAR 5 · Sky Resort Golf Club ·
  Birdie 6 · Eagle 1». Of holes level, the one on the course that stands
  first, and there the lowest number.
- **A table for each course** a card was kept on, the one with the most
  cards first: its name, «9 карт · Eagle 1 · Birdie 23», and two nines as
  a card has them — the holes, their pars, and how many birdies and eagles
  were made on each, with the nine's total under «OUT» and «IN». A figure
  is tinted the more the larger it is, the largest of the course's table
  the strongest; a hole nobody made one on has a dash.
- **With none made**: «Энэ улиралд eagle, birdie бүртгэгдээгүй байна».

A card is one player's round with a hole in, finished or not, in a
tournament whose strokes are kept in the app hole by hole, on a course
whose pars the app holds, that is being played or is over. A Four-Ball's
cards are its members'; a Scramble's and a Foursome's card is the team's.

### «Статистик»

From the top:

- **«Улирлын тоо баримт»** and the year.
- **«ТЭМЦЭЭН 5»**, and under it «1 явагдаж байна» while one is being
  played, else «5 дууссан»; **«ОРОЛЦОГЧ 9»**, each person once however
  many tournaments they were in; **«ТОЙРОГ 16»**, the rounds finished on
  a board, and under it «5 матч», the matches decided.
- **«Шилдэг раунд»**: the season's lowest round — «66», and beside it
  «(−6) · Ганболд / Тэмүүлэн · R1 · Scramble Day», with «өөр 2 раунд
  тэнцсэн» where other rounds are level on it. A press opens that
  tournament's results.
- **The formats** the season has, each with its count: «STROKE PLAY · 3»,
  «STABLEFORD · 1», «БАГИЙН ТЭМЦЭЭН · 2», «RYDER CUP · 1», «MATCH PLAY ·
  1».
- **«Аваргууд»** and how many: the tournaments that are over and have
  somebody to name, the latest first. A row is the tournament's mark — a
  cup where it has none a phone can draw —, its name, «8-р сарын 21–22 ·
  Sky Resort Golf Club», and the line its own row has in the tournaments'
  list: «Ялагч» with the name and the score, a line for each division, a
  cup's two sides and their points, and who took it where a playoff
  settled it; for a draw of singles, «Байрлал» and whoever stands first.
  The member's own name carries «ТА». A row opens the tournament's page.
- **«Цааш үзэх (12)»** under the twentieth champion: twenty more.
- **With nobody to name yet**: «Энэ улиралд аварга тодроогүй байна» under
  the figures. **With no tournament in the season**: «Энэ улиралд тэмцээн
  болоогүй байна».

A champion's row and the lowest round open their pages under the «Тоглох»
tab, where those pages live, as a notice opens them: back from either
leads to that tab's list, and the statistics are still open under «Бусад»,
as they were left. A row whose tournament is kept under a key no address
can hold says who won and opens nothing.

### Where they part from V1's page

Nine are the shared rule's own (the head of
`packages/core/src/club-seasons.js`), each with a test that runs V1's
model beside it:

- **A season is the year of a tournament's first day, read as the list
  reads a day.** A first day that is no day puts a tournament in no
  season: the list reads such a tournament as still to come, whatever it
  holds. V1 takes the first four letters, wherever they are a number over
  1900.
- **A tournament still to come counts as a tournament, under its format,
  and so do the people entered in it — and nothing else of it does**,
  whatever cards and matches were left on its record: it has no results on
  its own page either. V1 counts the rounds and the birdies it finds
  there, and names the lowest round.
- **Which results a tournament has is the list's choice**, so a champion's
  row names what the tournament's own row names: match play with nothing
  drawn has the board its record holds. V1 goes by the format alone, and
  names nobody for it.
- **A person is counted once.** A team's member is counted by the line the
  field holds for them. V1 counts a member of a team by their key besides,
  so a guest in a team, and a member whose line carries an id other than
  its key, are two people there.
- **Of rounds level on the lowest score the earliest is named** — in the
  tournament that began first, the earlier round, the line that stands
  first on its board. V1 names the first it meets, in whatever order it
  was handed the tournaments.
- **Eagles and birdies are counted in one place**, over every card with a
  hole in. V1 counts them a second time for its season's tiles, over the
  finished rounds of the lines that stand on a board, and the two counts
  part wherever a round is unfinished or a Four-Ball's members hold the
  cards.
- **A course is the registry's own record** — the one whose pars the cards
  were read against — under the registry's name for it, and one nobody
  has a card on is left out. V1 names it by the record's first word for
  it, and keeps a course with no card.
- **The totals over the courses and the best hole of them all** are worked
  out by the rule. V1 leaves both to its page.
- **What stands level is put in order by the letters' own numbers**, the
  same on every phone. V1 asks the browser, which orders by the language
  it is set to.

The pages' own (`src/ranking/season-model.ts`):

- **Two tabs of one screen, with one season chosen over both.** V1 has one
  page.
- **The champions are one season's, twenty at a time.** V1 lists every
  year's on one page.
- **A champion's line is the line the tournament's own row has in the
  list**, with the member's own name marked on it.
- **The lowest round stands once**, as a row that opens that tournament's
  results; V1 has it in a tile and again as a line under the tiles. How
  many other rounds are level on it is said in words — «өөр 2 раунд
  тэнцсэн» — where V1's tile writes «(+2)» after the name.
- **A course's eagles and birdies stand in a table of two nines over
  their pars**, each nine with its total, as a card has them, in place of
  V1's cells and their legend. Each figure is tinted by itself; V1 tints
  a hole once, by the two together.
- **The best hole says its par too**, and writes out what was made on
  it: «Birdie 6 · Eagle 1», where V1 writes «6 + E1».
- **«Статистик» does not say the eagles and birdies again**: they are the
  other tab's.
- **The figures follow the play**: the tournaments are watched while a tab
  is looked at. V1's page reads them once, when it is opened.
- **A count has its thousands apart** wherever it stands, and a cell of a
  table holds four letters at most: beyond 9,999 it is written in
  thousands and in millions, «12k», «3M».

And two of the reading itself (`packages/core/src/tournament-record.js`),
which hold for every tournament screen of the app. **A tournament's first
day and its last are held to a short word** — sixty-four letters at most,
where a day is ten — because a day is read again every time tournaments
are put in order or a season is counted; a longer word there is read as no
day. And **the member a line was saved for**, on a board from before
scores were kept in the app, **is held to a key**, like every other place
that names a member: a season counts its people by it.

### Where they part from the design (18)

The canvas draws the «Чансаа» tab alone. These two are made of what the
app's other screens are made of: figures under their captions as a
tournament's results have them (08), who won as the tournaments' list
says it (03b), a table as a card has one (12), the seasons as the filters
of the «Тоглох» tab. Whether they should look otherwise is asked in
`TASKS.md`.

### What they were tried on

They were driven in a browser with the data layer replaced, never against
the club's own tournaments: thirteen stand-in sets of tournaments — a season
as a club has one, fifteen tournaments of this year with three of the year
before, two of the year before that and one with no day: a cup played out,
the member's own win, a Scramble the member's team won, three level in
front, a Four-Ball with each member on a card of their own, a draw of
singles with two level on top, names too long for a line and two rounds
level on the year's lowest, a day with two eagles on one par five, a mark
the phone cannot draw, a key no address can hold, one over with nobody on
its board and one still to come; the same with twelve more champions than a
page holds; the same with a season for every year since 2014 and one whose
year was mistyped; a thousand cards on one course and a hundred and twenty
on the other; one season alone; a season of pars; one with nothing over yet;
the four that the tournaments' own screens were tried on — the design's, the
odd cases, only what is over, the cups; no tournament at all; and a database
that never answers — seven viewers — the member the design draws, whose name
three champions' rows carry: a win of their own, their team's, and a draw
they stand level on top of; the same as an admin; and five whose name no row
carries: a member who played in none of it, one with a nickname alone, one
whose record holds no word where its names should stand, and two whose given
names the season has as somebody else's — and three clocks: the middle of
May with most of the season ahead, late October with all of it over but one,
and the second day of the next year. 78 states a width — 30 of «Статистик»,
19 of «Eagle · Birdie», 6 of the season chosen, 8 of the tabs, 9 of the ways
in and out and 6 of a change while the member looks — at 390, 360 and 320
points in both languages: 468 states, 996 pictures. The three widths agree,
state by state, on every word of the two tabs, every address and on what was
read, and the two languages on all of it but the words — but that a picture
of the hub's stand-in news that is not there was asked for once or twice, as
the browser pleases, and that the tournament's page and the results a row
opens lay their rounds out under the name on the narrowest phone, as their
own steps made them. Among them: each set as each tab shows it; the seasons
of two sets chosen one by one, and the earliest and the mistyped one of
fourteen, in a strip that slides; a season chosen held over both tabs and
through «Чансаа», let go of when it stops being a season, and the strip
coming when a second season does; another season opened from its top with
its first twenty champions; «Цааш үзэх» to the twenty-fifth; the year
turned, where the tabs open on the latest season there is; tournaments that
never come, with «Ачаалж байна…» and then the line about a slow network, and
the wait said again from its start on the way back; the three tabs pressed,
and reached with the Tab key; what each tab reads only while it is the one
looked at — the ranking not read again on «Статистик» and read again on the
way back, the tournaments watched on a season tab alone and one list made of
them; a tab kept as it was left, twenty-five champions brought and still
there after each of the other tabs; the two tabs with a ranking refused and
with none uploaded; the hub's row, the arrow back, the address alone; a
champion's row and the lowest round each opening its page, back from each,
and the «Бусад» tab after each, the statistics as they were left; the row
whose key no address can hold, which is no link where the twelve others are;
another tab of the app and back, with the tournaments changed in between;
and a change while the member looks — more champions, every tournament gone,
the first one come — and while another tab is looked at, which draws nothing
until the tab is chosen. Nothing was written. Before and after, the screens
around them — the «Чансаа» tab of the same screen, with its page, what it
reads, its pages and its ways in and out, at 390 and 320 points and in
English, and its thousand rows; a tournament's page tab by tab, the
tournaments' lists, the Match Center and a match's page, the scorecard and a
flight's page of every kind of tournament, at 390 and 320 points; the
results, which the season's lowest round opens, at the same two widths; the
hub in each set of orders and as four other members; a game's page, the
wizard that makes a game and the one that edits it, the step before joining,
Account with its two sheets, the notices, the lists and the home screen, at
three widths and five of them in English — were pictured on the build before
this step and on the final one, 1,614 pairs: 1,582 the same; 29 with the
bottom bar a shade off, a faint band at the foot of a whole-page picture;
and 3 with a few pixels of the red badge on Account's row of notices or of
the corners of a stand-in picture on the hub — a run's own: taken three
times more on each build, the badge came out each way on each, and the hub's
picture the same on both every time. None is the step's own. What the pages
said, read, wrote and opened was the same on both builds in all 798 cases
logged. The presses on the two other tabs were left out of the «Чансаа»
tab's pictures: they led to V1 before, and are the app's own now. Lines of
the rule changed on purpose — 203 of them — each made a test fail but two,
which give the same answers; and of 324 in the app's model, each did but
five, which give the same answers too. And the rule and the model were
handed the tournaments and the member's record with one place after another
replaced by what it should not hold — a word, a number, a list, nothing, a
record of the wrong kind, a name every object answers to, a word of a
million letters — from five beginnings, a summer with a tournament being
played, the winter after with all of it over, thirteen seasons of one small
tournament each, one tournament nobody has entered with nobody signed in,
and a field of three hundred with a draw of sixty-four, and then each of the
rule's and the model's functions by itself: 257,886 readings in the last
pass, none stopped, none ran without an end, and nothing was found to set
right. The script that does this was held to account too: of 52 faults
planted in the rule and the model, one at a time, it noticed 51, and the
other is answered by the app's reading before the rule is handed anything.
Three things came to light on the way and were set right: a tournament's
day, which is read again every time tournaments are put in order, is held to
a short word now; the count over the champions and the one on «Цааш үзэх»
stood without their thousands apart — each of the two with a test; and a
tournament's page let go of its first tab the first time the member left it,
seen in a browser on the build before and on the final one. Still to be seen
on a phone, first: the strip of seasons and the row of tabs under a finger,
and with the phone's type set larger; a course's table on a narrow phone;
how long the tournaments take to arrive on a phone's own connection; whether
a screen reader says which tab is the one chosen, which the browser's build
does not pass on; and the phone's back button and back gesture from a
tournament's page opened here.

## The member's own page (19)

«Профайл ба хандикап» — the member's own page, at `/account/profile`, under
the Account tab with the bottom bar. Account's row of the same name opens
it. Until this step the row opened V1's profile over the app.

From the top: **the member's card**; for a member who is shown GHIN® — **the
Handicap Index® card**, **the Course Handicap™ from each tee** of the club's
courses, **the scores** the index is worked out from, and **how the index
moved** over the last year; and **six figures** of the member's time in the
club. A member who is not shown GHIN® has the card and the figures, and no
handicap at all: the app works out none (`docs/handicap-terms.md`, and
«Handicaps» below).

**Nothing here writes.** The page reads the database; and where what the
server keeps of the member at GHIN® is a day old or not there, it asks the
server to read GHIN® again — which reaches the real GHIN® service through
the real server, and makes the server store what it said. The page was tried
with the data layer replaced, never against the club's database and never
against the server: nothing was asked of GHIN® while it was built.

The pencil in the top bar opens the form for the member's own details (20)
over this page — see «The member's own details» below.

It shows what V1's profile shows (`src/app.js`: `renderProfile`,
`mountGhinScores`; `src/ghin-scores.js`; `src/ghin-history.js`) by the rules
both follow, laid out as the design draws it. Three files of
`packages/core/src` are new for it, each apart from any screen, and V1 is
not rewired to any of them:

| File | What it is |
|---|---|
| `ghin-record.js` | The two records the server keeps of what GHIN® said — the golfer with their index (`soundGhin`), and the scoring record (`soundGhinScores`) — copied for a page to read: every place the page reads is held to the kind of thing it should hold and to the length the server keeps it at, and a place that holds anything else is as though it were not there. The rules of `ghin.js` read the copy as they read the record. |
| `index-history.js` | The chart of the index over a year: V1's own places, to the tenth of a pixel (`src/ghin-history.js`: `ghinHistoryLayout`), from what the scoring record's history holds — the points (`historyPoints`), the lowest, the highest and the index now (`historyMarks`), the layout at a width (`historyLayout`), and the change nearest to a finger (`historyNearest`). |
| `member-profile.js` | Who the member is as the page reads them (`soundViewer`), and the six figures (`profileCounts`). |

`member-list.js` gives the three what they share with the members' list — a
line of words, an index as GHIN® writes one, a GHIN® number — and
`record-kinds.js` one thing more: a number nought is kept with no sign.
`scripts/test-ghin-record.mjs`, `scripts/test-index-history.mjs` and
`scripts/test-member-profile.mjs` run V1's own lines beside each file, and
say wherever one parts from V1 on purpose, how.

What the screen shows is worked out in `src/profile/profile-model.ts`, with
tests — and so are what the server is to be asked for (`ghinDue`) and how
soon it may be asked again (`mayAskAgain`); what is read, and when, is in
`src/profile/use-profile.ts`.

| What | Where | When |
|---|---|---|
| The member's own record | `users/{id}` | each time the page comes in front — so also when the member comes back from the form for their own details (20) — and when the app comes back in front of the phone with the page open |
| What the server keeps of the member at GHIN® | `ghin/{id}`, `ghinScores/{id}` | each time the page comes in front, for a member who is shown GHIN®, once their own record has answered that time — so that what is read, and what the server is asked for, goes by the GHIN® number the member has now |
| GHIN® itself, through the server | the server's functions `ghinSync` and `ghinScores`, as V1 calls them, for the member the phone is signed in as and nobody else | when a stored record is not there for the member's number or was read more than a day ago — once for each record on a visit, and again only when the member presses «Дахин оролдох», when the app comes back in front, or on a page left open when ten minutes have passed; and once in ten minutes for a scoring record that has scores and no history |
| Every game; whom the member follows; who follows them | `games`, `follows/{id}`, `followers/{id}` | live, for as long as the page is in front |

The member's record is read afresh, and not taken from the session, so that
what the member changed on the form for their own details, or in V1
meanwhile, is on the page when they come back.
Until it has answered — and where it cannot be read — the page goes by the
copy the session holds. It is waited for thirty seconds, and so are the
stored records after it; the server forty-five: it signs in at GHIN® and
asks several things in turn. For as long as either of the first two waits
lasts, a member who is shown GHIN® is told that the handicap is being read,
and after eight seconds that the network is slow. The games and the follows
are listened to, with no wait: until they are handed over the six figures
stand as dashes. What was read stays on the page while a newer reading is on
its way, and where a newer one cannot be had: an old index is better than a
page that is not there. Of a stored record and the server's answer, the page
shows the one read from GHIN® later.

A record is shown only where it is about the GHIN® number the member has
now. One read for an earlier number — the member has since corrected it or
taken it off — is not theirs any more.

### Who is shown GHIN®

GHIN® is on trial behind one switch for V1 and the app
(`packages/core/src/ghin.js`: `GHIN_STAGE`, now `'admin'`): a member with a
GHIN® number of their own, who is an admin. Everyone else has the card and
the six figures. When the switch is opened to members, this page opens with
it.

### The card

The member's initials in a square, their name as the app shortens one («Б.
Тэмүүлэн»), and under it «2026 оноос гишүүн · Эрэгтэй»: the year of the day
their record was made, as Account's card has it, and what the record says of
them — nothing where it says neither.

### The Handicap Index® card

The index as GHIN® writes it — «14.2», «+1.2», «12.3M», «NH» — large, and
under the title whose it is at GHIN® and when it was last revised: «GHIN® ·
Temuulen Bat · 2026.05.10». Where the record holds only the number behind
the index, the card shows that number — the one the strokes from each tee
are worked out from — so the page says one index throughout. Three figures
under it: **Low H.I.™**, the lowest of the last year; **the latest score**;
and how many scores count — «8 / 20».

The card is always there for a member who is shown GHIN®, and says what is
going on where there is no index: «GHIN® · уншиж байна…» while the server is
asked; that GHIN® knows no golfer under the number; that nothing is on
record; or why the asking was refused, with «Дахин оролдох» under it. A
refusal is told in the page's own words: no golfer under the number, no
number on record, sign in again, the connection not switched on yet, the
network, and for anything else that the connection to GHIN® failed.

A record read from GHIN®'s trial copy says so, by V1's rule: the index card
in a line — «Туршилтын өгөгдөл: өнөөдрийн тоо биш» — and every other tile it
feeds with the tag «Туршилт» at its head.

### Course Handicap™ from each tee

The strokes the index is worth from every rated tee of the club's courses,
course by course: the tee's colour, the strokes — «18», «+2» — and under
them its Course Rating™ and Slope Rating™, «69.4/127». Worked out by the
shared rule (`course-handicaps.js`) from the number behind the index; the
formula stands under the tile. A tee is named by its colour and never by who
plays it. A member whose record says a man or a woman is shown the tees
rated for them; one whose record says neither, both sets, each under whose
it is («эрэгтэй тоглогчид», «эмэгтэй тоглогчид»). No tile where GHIN® has no
golfer, or no number behind the index.

### The scores

«Сүүлийн 20 оноо»: over the list a line — «Сүүлийн 20 онооны шилдэг 8 нь
тооцогдсон.» — and three figures: the average, the best and the worst,
GHIN®'s own where it gives them. Then the scores, the ones posted since the
last revision first («Шинэ») and then the revision's, eight before «Бүгдийг
харах (20)»:

- the score; the course as GHIN® names it; the day, the tee, its ratings, «9
  нүх» for nine holes, the type of the score, and a playing-conditions
  adjustment («PCC −1»);
- the Score Differential™, and under it by how much GHIN® adjusted it;
- a mark for a score the index counts, and tags as GHIN®'s own app has them:
  «E» for an exceptional score, «P» for a penalty score.

Where the record has no scores the tile says why, in GHIN®'s own words where
it gave any: none on record; being read; refused, with «Дахин оролдох»; or
that the record is open to the golfer's club alone and the member's number
is not proven theirs.

### How the index moved

A step line of the index over the last year, as V1 draws it: round numbers
down the side, months under it — a year where one begins, and for too short
a time its first day and its last — a dot on the highest and the lowest with
what each was, and the index now at the end of the line. The line breaks
where the member had no index. A finger on the chart shows the change
nearest to it: its index and its day. Under the chart «Жагсаалтаар харах ·
9» unfolds every change, the latest first; a screen reader is told the chart
in a sentence — the index now, the lowest and the highest.

No tile where there are fewer than two changes with a number, or no time
between them.

### The six figures

«Статистик»: the games the member is in — ones they made, play in or wait
for a place in — who follows them, whom they follow, the games they made,
the games they were invited to, and the circles they are in. Each is «—»
until it is read, never nought. Counted by the shared rule
(`member-profile.js`: `profileCounts`) from every game and the member's own
two lists.

### The form for the member's own details

The pencil opens the form for the member's own details (20) over this
page. The page reads the member's record again each time it comes in
front, so what the member changed there — a name, a GHIN® number — is on
the page when they are back. Until that form was built the pencil opened
V1's form in the browser inside the app, and «What it was tried on (19)»
below speaks of that time.

### Where it parts from V1's page

1. **The layout is the design's**: one card for the index with the lowest
   of the year, the latest score and how many scores count; the six
   figures in one tile. V1's tile for an index of its own and its list of
   the member's games are not here — the app works out no index of its
   own, and the games are the «Тоглох» tab's.
2. **The index card is always there** for a member who is shown GHIN®, and
   says what is going on where there is no index — that GHIN® is being
   read, or why it could not be — and a refusal can be asked again. V1
   hides its tile until there is something to show.
3. **Each record is read as far as it can be**: the member's own
   (`member-profile.js`) and the two of GHIN® (`ghin-record.js`). A place
   that holds what it should not is as though it were not there, and the
   rest is shown. V1 takes each as the record has it.
4. **The member's record is read afresh** when the page comes in front,
   and not taken from the session.
5. **The server is asked once for each record on a visit**, and again only
   when the member asks, when the app comes back in front, or on a page
   left open when ten minutes have passed.
6. **A tee is named by its colour** and never by who plays it; a member
   whose record does not say which ratings are theirs is shown both sets,
   each under whose it is (V1: «Blue (L)»).
7. **A Course Rating™ is written to one decimal place** («67.0»).
8. **Eight scores** are shown before «Бүгдийг харах» (V1: five).
9. **The line over the scores does not say «the best 0 of 2»**: where no
   score counts yet it says so, and where every score is still waiting for
   a revision it says only that. The card says «0 / 2» there.
10. **Figures**: an average to one decimal place; a playing-conditions
    adjustment and a Score Differential™ below nought with a minus sign
    and never a hyphen; a differential that is nought to the tenth with no
    sign; and a figure that is not known is «—», never nought.
11. **Each mark is written with its symbol where the page first names
    it**, and bare after that, whatever the page happens to hold. The
    words are the app's own: a mark is never given an ending, so V1's
    «GHIN-ээс» and «GHIN-д» are not said here.
12. **A day is written «2026.05.10»**, the same in both languages.
13. **The card shows the number behind the index** where GHIN®'s word for
    it is not there, so the page says one index throughout.
14. **The six figures**: 'all' is no circle of a member's own; a game's
    invited members are a list, or the map a database makes of one; who
    follows whom is counted as the members' list reads it; and nothing but
    a list or a map is gone through, no further than a thousand places.
15. **The chart's last day** is the day the record was read only where
    that is a day a record can be of; else the line ends at the last
    change.

Kept as V1 has them: who is shown GHIN®, and the one switch; what «a day
old» is, and the ten minutes for a history; which of two readings of a
record is the later; a record with no word on whether the golfer was found
is a golfer found; GHIN®'s own words before the app's for a record that
was kept back; a stored record whose scores were kept back is, to an
admin, a reason to ask the server, which answers an admin in full; the
mark on trial data; every place of the chart, the year
named where one begins; which games are a member's — ones they made, play
in or wait for a place in — a deleted game no game, a game they made
counted among those they made whether they play in it or not, and one they
were invited to among those whether they joined it or not.

### Where it parts from the design (19)

- **A Course Rating™ to one decimal place**: «67.0/121», where the design
  draws «67/121» (`docs/handicap-terms.md`, rule 6).
- **Under the chart a year is named where one begins** — «2026» — where
  the design draws «1 сар»: V1's rule, and it says which year the line has
  come to.
- **The card with no index**, the tiles with no scores, the page for a
  member who is not shown GHIN®, the words while something is read and
  when it could not be: the design draws the full page alone.
- **Both sets of tees** for a member whose record does not say which are
  theirs: the design draws one.
- **What GHIN® says of a score** besides its day and tee — nine holes, its
  type, a playing-conditions adjustment, «Шинэ», «E», «P», an adjusted
  differential: the design's rows have none of them.
- **«Туршилт»** at the head of a tile fed from GHIN®'s trial copy.
- **The chart can be pointed at**, and its list unfolds where it stands.

### What it was tried on (19)

It was driven in a browser with the data layer replaced, never against the
club's database and never against the server — nothing was asked of GHIN®:
twenty-two stand-in records of what the server keeps of a member — the
design's, twenty scores of which eight count, with an exceptional score, a
penalty score, a nine-hole score, two days with a playing-conditions
adjustment and nine changes of the index over a year; the same from the
trial copy; a plus index, with differentials below nought and one of nought;
a number GHIN® knows no golfer by; no record at all; a record a day old; a
record of another number; scores kept back, in GHIN®'s own words and with
none; two scores posted since the index was last worked out; five scores,
and two with none counted yet; a history a week long, one that ends on a day
with no index, one with such a day in its middle, one that never moved, one
of a hundred and fifty changes, and a record with scores and no history;
places that hold what they should not, with a tee's and a course's name too
long for their lines; and records that never come, that are refused, and
that come late — every answer of the server: a fresh record, none, a golfer
not found, scores kept back, the ten refusals it has a name for and one it
has none for, a connection that fails, an answer that is late and one that
never comes — ten viewers: six who are not shown GHIN® (the member the
design draws; a member with a GHIN® number, while only admins are shown it;
an admin with no number; one with no date on record; one with a nickname
alone; one whose record holds no word where its family name and its whole
name should stand) and four admins with a number: a man, a woman, and two
whose record says neither — the member's own record read afresh as the
session has it, with another name and gender, with no GHIN® number any more,
with places that hold what they should not, not there, refused, twelve
seconds in coming and not coming at all; the games and the follows not
handed over; and V1's form closed with a change, closed with none, and not
opening. 95 states a width — 10 of who is shown what, 19 of what the
database holds, 27 of what the server answers, 14 of how the index moved, 13
of the member's own record and the six figures, 5 of V1's form and 7 of the
ways in and out — at 390, 360 and 320 points in both languages: 570 states,
1,218 pictures. The three widths agree, state by state, on every word, every
address and on what was read and asked, but for the months under the chart —
fewer at 320 points, by V1's rule — and the change a finger falls on among a
hundred and fifty; and the two languages on everything but the words. Among
them: the page as each of the ten is shown it — no handicap at all for the
six, and nothing of GHIN® read for them; both sets of tees, each under its
own heading, for a member whose record says neither man nor woman; a plus
index down the page, «+1.2» on the card, the strokes from each tee with
their sign, a differential of «−2.4» and one of «0.0», and a chart whose
side figures run from «0» up to «+2»; the trial copy named on the card and
at the head of each tile; all twenty scores opened and shut again, and the
two that are new; «3 / 5», and «0 / 2» with its sentence; each history as a
chart and as a list, the list opened and shut; the chart pointed at near its
left, its middle and its right, on a time with no index, twice, and among a
hundred and fifty changes; records that never come, with «Ачаалж байна…»,
then the line about a slow network, then «Handicap Index уншигдсангүй» and
«Дахин оролдох», which reads them again; the server asked once for each
record on a visit — both where nothing is stored, the scoring record alone
where it has no history, neither where both were read within the day — and
what was read left on the page while a newer reading is on its way and where
the server refuses one; each refusal in the page's own words on the tile it
concerns, with «Дахин оролдох» there, one press asking for both again and no
more; scores kept back said in GHIN®'s words, and in the app's where it gave
none; the member's own record long in coming, with the card drawn from what
the session holds and nothing of GHIN® read until it has answered, and not
coming, where after thirty seconds the page goes on by the session's copy;
the six figures as dashes while the games and the follows are not handed
over; the app gone behind another and back, with everything read again and
the server asked once more where it had refused; a page left open and come
back to from another tab — two minutes on, where the records are read again
and the server is not asked, and eleven minutes on, where it is asked once
more; the pencil, V1's form over the app, and the page with the changed
name, gender and tees when it closes; and the ways in and out — Account's
row and the arrow back, the address alone, another tab and back, and the
page's end clear of the bottom bar. Nothing was written, and nothing asked
of the server but by the stand-in. Before and after, the screens around it —
Account with its two sheets, the hub, a game's page, the wizard that makes a
game and the one that edits it, the step before joining, the notices, the
lists, the home screen and score entry, at three widths and five of them in
English; the hub in each set of orders and as four other members; Account as
an admin with each kind of index, at 390 and 320 points; and every screen
that draws the top bar this page shares — the menu and the checkout,
coaching's first page and the ranking, each in both languages, the member's
orders, a coach's page, a program's page and a season's figures, and the
members' list at 390 and 320 points and in English — were pictured on the
build before this step and on the final one, 2,360 pairs: 2,193 the same; 18
the step's own — Account's row to this page, whose second line for a member
who is not shown GHIN® says «Статистик» now, on Account at three widths,
alone and under each of its sheets; and 149 a run's own: 41 with the bottom
bar a shade off, a faint band at the foot of a whole-page picture; 61 with
the Account tab's mark in the bar, which comes out as one of two drawings a
shade apart; 26 with a few pixels at the rounded corners of a stand-in
picture or a card, one level off; 10 with a few pixels of the red badge on
Account's row of notices; 5 with the turning mark of a write on its way
caught at another angle; and 6 with the members' list, a long one, at
another length. Twenty-five of those states, some of each kind, were taken
three times more on each build: each kind came out either way on either
build, and in every state a picture of the one build was met pixel for pixel
on the other. What the pages said, read, wrote and opened was the same on
both builds in 1,113 of the 1,127 cases logged; the other 14 — Account's
nine, and five that go to the Account tab and come back — differ by that
line alone. Lines of the three shared files changed on purpose — 481 of them
— each made a test fail but four, which give the same answers; of 479 in the
app's model, each did but two, which give the same answers too; and of 63 in
the new lines of the app's data modules, run by themselves against a
stand-in database, every one. And the rules and the model were handed the
two records of GHIN®, the member's own record, the games, who follows whom
and the server's answers with one place after another replaced by what it
should not hold — a word, a number, a list, nothing, a record of the wrong
kind, a name every object answers to, a word of a million letters — from ten
beginnings: a member with everything; the server's answers newer than what
is stored, a plus index from the trial copy among them; nothing stored and
the server refusing; no golfer under the number and the scores kept back; an
index and no scoring record; the stored records on their way, and not to be
read; a member the trial is not open to; an admin with no GHIN® number; and
as much as the server keeps of anybody with a club's worth of games —
fifteen hundred of them — and then each of the rules' and the model's
functions by itself: 684,791 readings in the last pass, none stopped, none
ran without an end, and nothing was found to set right. The script that does
this was held to account too: of 250 faults planted in the rules and the
model, one at a time, it noticed 172 in the samples it was run on — an
eighth of one beginning, then two whole beginnings, then a quarter of eight
more, each in its short form. The 78 it let by stop nothing in those samples
— a wrong word or a wrong figure at the most: 74 of them make a test of the
rules or the model fail, and the other four change no answer. Six things
came to light on the way and were set right: a refusal's code, message and
wait are taken only where they are a word, a word and a number, and an index
that reaches a page as «-0» is nought, here and on the members' list — each
with a test; the chart's side figures stand on one line each, and the head
of the scores' first column, cut short on the English page, has its room —
both seen in the pictures; and, from what the pages said they had read: on a
page come back to, the records of GHIN® were read before the member's own
record had answered, and are read after it now; and a page left open never
asked the server again, and does when ten minutes have passed — a rule of
the model's, with a test. Still to be seen on a phone, first: the chart
under a finger, and whether the page still scrolls when a finger comes down
on it; the page with the phone's type set larger; that the page reads the
member again when they come back from the form for their own details (20);
how long the server takes to read GHIN® on a phone's own connection; and what a screen
reader says of the chart and of a score's row. And with the real server, by
the owner alone: that an admin's page reads their own record from GHIN®'s
trial copy as V1's profile does.

## The member's own details (20)

«Тохиргоо» — the form a member sets their own details on, at
`/account/settings`, under the Account tab with the bottom bar. Account's
row of the same name opens it, and so does the pencil of the member's own
page (19). Until this step both opened V1's form over the app.

From the top: **«Профайл»** — the username, the first and the last name,
the gender, and the circles an admin put the member in, which are theirs to
see and not to set; **«Нэвтрэлт»** — the phone number they sign in with,
shown and not set here, and a new password; **«Дансны мэдээлэл»** — the
bank, the account number and the IBAN the others pay them by; **«Клубын
гишүүнчлэл»** — the club's code for them and their GHIN® number, with a
button that looks the number up for a member who is shown GHIN®; and
**«Мэдэгдэл тохиргоо»**, two switches. «Хадгалах» stands in the header, and
under the header a band says why a save did not go ahead, or that it was
made.

**«Хадгалах» is REAL.** It writes the member's record — `users/{id}` and
`userPrivate/{id}` — for every screen and for V1, the club's booking is
given the code it sets, and with a new password the server sets the one the
member signs in with from then on. The button that looks a GHIN® number up,
and a save that gives the member another number, reach the real GHIN®
service through the real server. The form was tried with the data layer
replaced, never against the club's database and never against the server:
no record was written, no password set and nothing asked of GHIN® while it
was built.

It does what V1's form does (`src/app.js`: `profileFormInner`,
`wireProfileForm`, `setPasswordFor`; `src/store.js`: `adminUpdateUser`,
`saveUser`, `writeMember`, `setMemberPassword`, `ghinCheck`, `ghinSync`),
by rules that part from V1's in the points listed below. Two files of
`packages/core/src` are new for it, each apart from any screen, and V1 is
not rewired to either:

| File | What it is |
|---|---|
| `member-session.js` | The member a phone is signed in as, as far as the app reads them (`soundMember`); the one the session holds, of the two halves of their record (`sessionMember`); and whether two readings are the same member (`sameMember`). |
| `member-settings.js` | The form's rules: the record as the form reads it (`soundSettings`), the form as it opens (`settingsForm`), what was typed as it would be kept (`typedSettings`), what stands in the way of a save (`settingsProblem`), what a save changes and the one write that makes it (`settingsChanges`, `settingsWrites`), whether a username is somebody else's (`usernameTaken`), whether GHIN® is asked afterwards (`ghinAskedAfter`), and the steps of saving (`saveSettings`). |

`ghin-record.js` has one thing more: what the server answers when it is
asked who GHIN® has under a number, as far as a page shows it
(`soundGolfer`). `member-list.js` hands out what the form shares with the
members' list — a number or a code that is kept whole or not at all
(`wholeOf`, `accountOf`), the banks and the longest each thing is — and two
of its rules are tighter: **a line read again is the same line** (half a
letter is taken off only where the reading itself stopped in the middle of
one; until now a name that ended in half a letter and a space was read
without the half, and read again without the space), and a word of more
than sixty-four letters is no GHIN® number, and is not read to find that
out. `scripts/test-member-session.mjs` and `scripts/test-member-settings.mjs`
run V1's own lines beside each new file, and say wherever one parts from V1
on purpose, how.

What the screen shows is worked out in `src/settings/settings-model.ts`,
with tests; what is read and sent, and when, is in
`src/settings/use-settings.ts`; the reading and the writing themselves are
`src/data/settings.ts`.

| What | Where | When |
|---|---|---|
| Both halves of the member's record | `users/{id}`, `userPrivate/{id}` | once, when the form opens — not the session's copy; again only where that failed and the member presses «Дахин оролдох». What the member has typed is never read over |
| The club's circles | `circles` | as the app has them (read once for an app start), to name the member's own |
| Whether the phone reaches the database | the database client's own word | at a save that has anything to send; waited for three seconds |
| Every member's public record | `users` | at a save that changes the username, read then and not taken from the list the app keeps |
| The server sets the member's own password | the server's function `setPassword`, as V1 calls it, for the member the phone is signed in as and nobody else | at a save with a new password; waited for forty-five seconds |
| The changed places of the record | one write to `users/{id}/…` and `userPrivate/{id}/…`, both halves at once | at a save that changes a place |
| The member, for every screen | `users/{id}`, `userPrivate/{id}`, by the session | after the write; waited for four seconds, and goes on by itself after that |
| GHIN® itself, through the server | the server's function `ghinSync`, as V1 calls it | after a save that gave a member who is shown GHIN® another number; not waited for |
| Who GHIN® has under a number | the server's function `ghinGolfer`, as V1 calls it; nothing is stored | at a press of the button, for a number of seven or eight figures that is not on the page already; waited for forty-five seconds |

Each reading that is waited for is given up after half a minute, and the
page then says that it could not be read, with «Дахин оролдох». A wait that
has lasted is said («Сүлжээ удаан байна. Түр хүлээнэ үү…»).

### The member the session holds

Every screen is handed the member the phone is signed in as. Until this
step that was the record as the database has it, both halves put together.
It is now read at the one place the app takes it in
(`src/data/session-watch.ts`, `src/data/session.ts`), by
`member-session.js`: each place a screen reads is held to the kind of thing
it should hold — a name is words on one line, a role a word, a phone number
a number that is whole — a place that holds anything else is as though it
were empty, and a place no screen reads is not carried at all. So what a
screen is handed is the same kind of thing whatever the record holds: the
home, Account, the games, the tournaments, the food order and the booking
all read the member from there.

- The member's id is the key the record is kept at, and never what the
  record says of itself.
- A phone number and a club's code are the whole of what is kept, or
  nothing: one line, thirty-two letters at the most for a phone number and
  sixty-four for a code, with no sign that is not seen.
- A member on hold is not let in, as in V1: only the word «hold» is a hold.
- The session can be asked to read the member again without a new sign-in
  (`refresh`), which the form does after a save. Where every place reads as
  it did, the screens keep the member they have and none is drawn again.
  A reading that fails leaves them the member they have.
- The private half is asked for once more, half a second later, where the
  database refuses it: right after a sign-in the connection may still be
  presenting the identity it had before (V1 does the same). Where it still
  cannot be read, the member has no phone number and no club's code until
  they are read again.

The work is in `session-watch.ts`, apart from React and from Firebase, with
tests (`test/session-watch.test.ts`); `use-session.tsx` is what hands it to
the screens.

### What a field takes

A field takes no more than can be kept, as it is typed or pasted: a name
sixty letters; an IBAN and a club's code sixty-four letters. A sign written
in two halves — a picture sign in a name — is never left as one half where
a field ends (the field itself counts such a sign for two, so a name made of
them alone is thirty long). V1 cuts and strips when it saves.

A new password is the one field that shows nothing of what is in it. The
server takes one of four to a hundred and twenty-eight letters, as it counts
them, and the field keeps twice that: a longer one pasted into it is all
there, a save sends nothing and says how long a password is — as V1 does,
where the server refuses it. Cut where the server stops, it would be set,
and would not be the password the member keeps.

An account number and a GHIN® number are kept in their figures alone,
whatever is typed or pasted around them, and the field lets in twice what
it keeps (`TYPED_MOST` beside `FIELD_MOST` in `settings-model.ts`). A number
pasted with spaces or dashes in it, or with a space before it, is so taken
whole: cut short by the phone's own limit first, an eight-figure number
would lose its last figure and be left a shorter number that looks right —
another golfer's. An account number keeps sixty-four figures. A GHIN® number
keeps sixteen, twice the eight of the longest one, so that figures beyond a
number — a phone number pasted there, a figure typed twice — stay in sight
and are refused in words by the button and by a save, as V1 refuses them,
instead of being cut to a number that looks right.

The bank is chosen from the thirteen V1's form offers, each named in the
viewer's language. A bank the list has not got stays the member's until
they choose another, and can be chosen back until they save.

### A save

By V1's steps, in V1's order (`member-settings.js`: `saveSettings`):

1. What stands in the way is said, and nothing is sent: no username of two
   letters, no first or no last name; a password shorter than four or
   longer than a hundred and twenty-eight; an account number longer than
   any is; an IBAN or a club's code that would not be read back whole; a
   GHIN® number that is not seven or eight figures.
2. With nothing changed there is nothing to do: «Хадгалах» is off.
3. A phone that does not reach the database sends nothing.
4. A new username is held against everybody else's, read then.
5. A new password is set by the server — the last thing that can be
   refused before the record changes.
6. The changed places of the record are written, both halves at once.
7. The session reads the member again for every screen, and the server is
   asked to read GHIN® where the member's number is another one now.
   Neither is anything a save fails by.

After a save the page stays, says «Хадгалагдлаа», and the form opens anew
on the record as it now is — worked out from what was written, and read as
a new reading of the record would read it — with nothing changed and no
password in it. What the app keeps of the member's own record elsewhere is
let go of, so that the member's own page and the members' list show the
name they have now.

Where a save did not go ahead the page says why, over the form, and the
form stays as the member has it: what stands in the way; that there is no
connection; that the usernames could not be read; that the username is
somebody else's; why the server refused the password, and that nothing was
saved — or, where the server did not answer, that it is not known whether
the password was changed; and where the password was set and the record
then could not be written, that the password did change and the rest did
not. The password then leaves the form: it is the member's already, and
the next try has only the record left to write.

While a save is on its way the form takes nothing, and every way out of
the page is held; once it has lasted, the page says so and lets go — the
save is made or not all the same, and the member is told to open the form
again to see.

### Leaving with something unsaved

Every way out — the arrow, the phone's back, a swipe from the edge, the tab
pressed again — is held while the form holds a change, and the member is
asked: «Үргэлжлүүлэн засах» or «Хадгалахгүй гарах».

### Looking a GHIN® number up

For a member who is shown GHIN® (the one switch, `GHIN_STAGE`), a button
beside the field asks the server who GHIN® has under the number in it, so
that they see it is theirs before they save it: the golfer's name, their
club and their Handicap Index®, marked where it comes from GHIN®'s trial
copy. A number that is not seven or eight figures is not sent, and the page
says so. A number that was found is not asked about again while its answer
stands on the page, and an answer is shown only for as long as the field
holds the number it is about. An answer that is about another number than
the one asked is no answer. A refusal is said in the words of the member's
own page (19); that a number is not seven or eight figures, and that the
member has asked too often (the server answers each member so many times an
hour), in the form's own.

A member who is not shown GHIN® can set their number all the same, as in
V1; they have no button, and under the field it says only what a number
looks like.

Once a save has given a member who is shown GHIN® another number, the
server is asked to read GHIN® for it, as in V1, without the page waiting
for it. A member who then opens their own page (19) before the server has
stored what it read is the reason for a second asking there, by that
page's own rule: two askings for one number, a moment apart. It was left
so: that page cannot tell that an asking is on its way.

### Where it parts from V1's form

1. **The record is read as far as it can be**, and the form starts from
   that: a place that holds anything but what it should is an empty field.
   V1 fills its form with whatever is there.
2. **A save writes the places the member changed, and no others.** What
   somebody else changed meanwhile — an admin, the member on another
   phone — stays as they left it, and so does every place the form does
   not show. V1 writes the whole public half back at every save, the
   form's fields over the record as it reads it at that moment.
3. **Both halves are written at once**, both or neither. V1 writes the
   private half and then the public one, of which the second can fail
   alone.
4. **A name is kept as it is shown**: on one line, a run of spaces in it
   one space, sixty letters at the most. A username has two letters at the
   least, of what is kept.
5. **A username is somebody else's where it reads the same as theirs** —
   the same words on a line, capitals aside. V1 holds what was typed
   against what is kept, space for space. And it is held against the
   others' only where the member changed it: V1 holds it against them at
   every save, so that a member whose username somebody else has come to
   share can save nothing until they take another.
6. **A bank V1's form does not list stays the member's bank** until they
   choose another. V1's form shows no bank for it, and the next save of
   anything clears it.
7. **An IBAN and a club's code are kept only where they would be read back
   whole**: one line with no sign that is not seen. V1 keeps what was
   typed.
8. **A password is refused on the phone where the server would refuse it
   for its length**, before anything is sent.
9. **With a new password and other changes**, the password goes first, as
   in V1 — and where the record then cannot be written, the member is told
   that the password did change. V1 says only that nothing was saved.
10. **Nothing is sent from a phone that does not reach the database**: a
    write made with no connection would be kept and made later, when the
    member has long been told it failed.
11. **The server is asked to read GHIN® after a save only where the save
    changed the member's number to another one.** V1 asks after every save
    of a member who has a number.
12. **The SMS switch is on only where the record says yes.** V1 takes
    anything that is not nothing for a yes.
13. **The page stays after a save** and says that it was made; V1 goes
    back to the profile.
14. **A form with something unsaved asks before it is left.** V1's does
    not.
15. **A member who is not shown GHIN® is told what a GHIN® number looks
    like**, and nothing of what it is used for: for them it is used for
    nothing yet. V1's line under the field speaks of an index worked out
    from rounds, which the app never does (`docs/handicap-terms.md`).
16. **The first switch is called «Push мэдэгдэл»**, as the design has it,
    and says under it what it is today: V1's «Веб мэдэгдэл», the notices a
    browser shows. The app itself is sent none yet. Under the second it
    says that no SMS notice is sent yet, which is so in V1 as well.
17. **Each mark is written with its symbol where the page first names
    it**, and bare after that, whatever the page happens to hold.
18. **The picture and the sixteen emoji of V1's form are not here**: the
    app shows a member by the letters of their name everywhere.

Kept as V1 has them: the form asks for a username, a first name and a last
name before it saves anything; the field for the username shows the name
the member goes by where they have no username; a new username is the
member's name as well, and the two names written together, first name
first, their whole name; an account number is its figures; a GHIN® number
is seven or eight figures, or none; the bank details and the club's code
go to the private half, an empty field as an empty word; web notices are
on unless the record says no; a password is four to a hundred and
twenty-eight letters, and a new one is set by the server before the record
is written; a username is held against every other record's — its
username, or its name where it has none; the phone number and the circles
are shown and not set; who is shown GHIN®.

### Where it parts from the design (20)

- **«Зураг оруулах»** is not built: the app shows no picture of a member
  anywhere yet — a member is the letters of their name — and V1 keeps its
  small picture inside the member's record, which is no place for one the
  size a phone takes. Asked in the plan (Screen decisions, 20).
- **«Харагдац»** — light or dark — is not built: the app has one set of
  colours. Asked in the plan.
- **«Бүртгэл устгах»** is not built: the server has nothing that deletes a
  member, and what a deletion takes with it — games, scores, bookings — is
  the owner's to decide. Apple asks an app in which an account can be made
  to offer its deletion there as well (App Review Guidelines, 5.1.1(v), as
  read in December 2026); here a member's record is made by an admin and
  not in the app, so whether that holds for this app is a question for the
  store submission. Asked in the plan.
- **Under «Push мэдэгдэл»** the design says what it will carry («Урилга,
  tee time, тэмцээний дүн, хичээл»); the app says what the switch does
  today.
- **The band under the header**, the question on leaving, the page while
  the record is read and where it could not be, a button that is busy, a
  number that was not found: the design draws the full form alone.
- **The button under the field** on a phone narrower than 350 points,
  where it does not fit beside it.
- **A member who is not shown GHIN®** has no button and another line under
  the field; the design draws the member who is.

### An initial is one letter

The square beside a name holds two letters, and one stands before the full
stop in «Б. Тэмүүлэн» (`src/play/names.ts`, on every screen that names a
member). A few letters have a capital that is written as two or three —
«ß» is «SS» — and a name that began with one put three letters in the
square. An initial is now the first letter of what its capital is written
as, and every other name reads as it did. It came to light in this step,
where the member the session holds was handed to Account's card with every
kind of name.

### What it was tried on (20)

It was driven in a browser with the data layer replaced, never against the
club's database and never against the server — no record was written, no
password set, and nothing asked of GHIN®. The stand-in keeps both halves of
the member's record and everybody's public record, takes the one write and a
new password as the database and the server would, and answers for GHIN® as
it is told. Thirteen viewers: the member the design draws; an admin and a
member with every place of the record set, the one shown GHIN® and the other
not; a member whose bank V1's form does not list, who goes by a name, has no
username, and whose whole name is an old one written family name first; a
record whose every place holds what it should not, its own word for who it
is among them; the longest of everything a record may hold, in thirteen
circles; and seven of the members the earlier screens were tried as — one
with nothing but their names, one with a nickname alone, an admin with a
GHIN® number and one with none, a woman who is an admin, a member with a
GHIN® number, and one whose record holds no word where its family name and
its whole name should stand. The record slow in coming, not coming, refused,
refused once, not there, with no private half, and changed since the session
read it. Every answer of the server about a number: a golfer; one with no
index yet; a plus index from the trial copy; the longest names GHIN® keeps;
a golfer with no name; nobody; that the member has asked too often, the
eight other refusals the server has a name for, two it has none for and one
in a word the app does not know; a connection that fails; an answer that is
late, one that never comes, one about another number, one that holds what it
should not, and none. Everybody's usernames read, slow in coming, not there,
refused and never coming; the server setting the password, slow, refusing in
each of eight ways, cut off and never answering; the write taken, slow,
refused, and sent as the connection goes; and the session's reading of the
member again done, failing, slow and never ending. 163 states a width — 17
of who is shown what, 8 of the reading of the record, 16 of what a field
takes, 33 of a number looked up, 34 of what a save does, 31 of what stands
in its way, 13 of leaving and 11 of the ways in and out — at 390, 360 and
320 points in both languages: 978 states, 2,334 pictures. The three widths
agree, state by state, on every word, every address and on what was read,
written and asked, but for the months under the chart of the member's own
page (19) — fewer at 320 points, by V1's rule; and the two languages on
everything but the words. Among them: the form as each of the thirteen is
shown it — the record whose every place holds what it should not opened with
those fields empty, and written at the key it is kept at; the longest of
everything, each field with its whole value, the thirteen circles named —
the same where the club's list has two circles more, and entries that hold
what they should not — and the page's end clear of the bottom bar; a reading
that never comes, with «Мэдээллээ уншиж чадсангүй.» after thirty seconds and
«Дахин оролдох», which reads again; a record with no private half, opened
with those places empty and saved; a record changed since the session read
it, opened as the database has it, where a save writes what the member
changed on the form and nothing else; a name of sixty letters and not one
more, and of thirty picture signs; a password of a hundred and thirty
letters, all of it in the field, and of three hundred, of which the field
keeps two hundred and fifty-six; an account number typed among letters and
dashes, in its figures alone, and one of sixty-four figures pasted with a
space after each, whole; a GHIN® number pasted with a space before it and
one in its middle, whole, where the phone's own limit of eight had left
seven figures of it; one with a figure too many, kept as it is, and forty
figures, of which sixteen stay; each answer about a number on the page, the
longest name and club a reading keeps each run on to a second line; a number
that was found not asked about again while its answer stands, and one that
was not found asked about again; a number of three figures, and no number,
not sent; each refusal in its words; an asking that never ends, given up
after forty-five seconds; an answer about another number, shown as none; the
number changed while the server is asked, where the answer is not shown
under another number and is there again, with nothing asked, once the number
is put back; the page left while the server is asked; a member who is not
shown GHIN®, with no button and nothing asked. Each save wrote the places
the member changed and no others — a name with the whole name; a username
with the name the member goes by, once everybody's usernames were read; the
bank with its account and IBAN; the club's code; the two switches; the
gender; everything at once, in one write, after the password; two saves one
after the other; a name with spaces run together inside it; and a change put
back, which is nothing to save. A password alone wrote nothing, and one of a
hundred and twenty-eight letters went to the server whole. The server was
asked to read GHIN® once after a save that gave a member who is shown GHIN®
another number — typed, looked up first, or pasted with spaces in it — and
not where the number was taken out, nor for a member who is not shown GHIN®.
The session's reading of the member again failed, was slow and never ended,
and the page said «Хадгалагдлаа» each time. What stood in the way was said
and nothing sent: a username somebody else has — the same but for its
capitals, or the name another member goes by — and one saved once another
was chosen; the usernames not read; a password of three letters and one of a
hundred and twenty-nine; a GHIN® number of three figures, a phone number
where the GHIN® number goes, and a number with a figure typed twice — each
refused in words by the button and by the save; an IBAN and a club's code
with a sign that cannot be kept; no first name, and a username of one letter
or of spaces. Each refusal of a new password was said in its own words with
«Юу ч хадгалагдаагүй.», and where the server did not answer, that it is not
known whether the password was changed. Where the password was set and the
write refused, the page said so, the password left the form, and the next
try wrote the record alone. A write that was refused was made at the next
try; one sent as the connection went was made when it came back; and with no
connection nothing was sent. Leaving: with nothing changed, straight out;
with a change, the question — at the arrow, at the browser's back and at the
tab pressed again — where «Үргэлжлүүлэн засах», or a press beside the
question, stays and «Хадгалахгүй гарах» leaves; a password typed, or a
switch moved, is a change; another tab and back keeps the form as it was;
after a save the way out is free; and while a save is on its way every way
out is held, until after eight seconds the page says that the network is
slow and lets go. The ways in and out: Account's row and the arrow back; the
pencil of the member's own page (19), where a member with another name is
back on a page that shows it, and an admin with another GHIN® number is back
on a page that reads their record again and asks the server for the scores
of the new number — and for its index too, where they are back before the
save's own asking has been answered: two askings for one number, and nothing
of the old number shown meanwhile; the address alone; the members' list, the
home screen's greeting and Account's card with the new name after a save; a
save after the record was put on hold, which signs the phone out; and the
form opened a second time, which reads the record a second time. The
session's own part — the provider the app runs, over a stand-in of the one
module that reads the phone's identity and the two halves of the record —
was driven the same way at 390 points, 23 states: one identity told and both
halves read once; the form reached by its address before any other screen;
the record whose places hold what they should not, read at its key; a phone
that is not signed in, with nothing read; an identity told late, with the
loading screen until then; no record, and a member on hold, each signed out
once; a first reading that fails, with the sign-in screen and, five seconds
on, the reading again with no new sign-in; the private half refused once,
asked for again half a second later, and the member with their phone number
and their club's code; refused both times, asked for twice and no more, and
mended by the reading after the next save; refused in another way, asked for
once; a save's reading of the member again, which brings a changed member
for a name or the club's code and the same member for a bank account, twice
for two saves; a save after the record was put on hold or taken away, which
signs the phone out; a reading again that cannot read, which leaves the
screens the member they have until the next one; and Account's «Гарах», and
an identity changed from outside, each followed. Before and after, the
screens around it — Account with its two sheets, the hub, a game's page, the
wizard that makes a game and the one that edits it, the step before joining,
the notices, the lists, the home screen and score entry, at three widths and
five of them in English; the hub in each set of orders and as four other
members; Account as an admin with each kind of index, at 390 and 320 points;
every screen that draws the top bar this form shares — the menu and the
checkout, coaching's first page and the ranking, each in both languages, the
member's orders, a coach's page, a program's page and a season's figures,
and the members' list at 390 and 320 points and in English; and the member's
own page (19) in every state of its own, at 390 and 320 points and in
English — were pictured on the build before this step and on the final one,
2,969 pairs: 2,652 the same; 30 the step's own — the pencil of the member's
own page, which opens this form now where it opened V1's, in its five states
at each of those three, as shown and as a whole page; and 287 a run's own:
164 with nothing but a faint band of the bottom bar at the foot of a
whole-page picture; 54 with the Account tab's mark in the bar, which comes
out as one of two drawings a shade apart; 29 with a few pixels at the
rounded corners of a stand-in picture, a card or the bar's first mark, one
level off; 10 with a few pixels of the red badge on Account's row of
notices; 11 with the turning mark of a write on its way caught at another
angle; and 19 with the members' list, a long one, at another length.
Thirty-three of those states, some of each kind, were taken three times more
on each build: each kind came out either way on either build, and in every
state a picture of the one build was met pixel for pixel on the other. What
the pages said, read, wrote and opened was the same on both builds in 1,396
of the 1,412 cases logged; fifteen are the step's own, the pencil's five
states again, with the form's address where V1's form was opened; and in
one, three askings sent together were logged in another order, once, on the
build before, and in the usual order in all six takes more. Lines of the
four shared files changed on purpose — 399 of them — each made a test fail
but three, which give the same answers; of 328 in the app's own rules — the
form's model, the session's part, and the lines of three other files this
step changed — each did but two, which give the same answers too; and of 91
in the app's data modules, run by themselves against a stand-in database,
each did but two, which give the same answers as well. And the rules and the
model were handed the two halves of the member's record, everybody's public
record, the club's circles and what the server answers about a number with
one place after another replaced by what it should not hold — a word, a
number, a list, nothing, a record of the wrong kind, a name every object
answers to, a word of a million letters — from five beginnings: an admin
with everything; a member who is not shown GHIN®, a woman with a name and no
username, a bank the list has not got and a plus index in the answer; a
record with nothing in it, no private half and nobody else in the club; a
record whose private places still stand in its public half, as an older V1
left it; and a club of five thousand in two hundred circles, the member in
forty of them — each read as the session and the form read it, the form put
through fifty-seven edits and a save of each followed to what is read after
it — and then each of the rules' and the model's functions by itself:
151,984 readings in the last pass, none stopped, none ran without an end,
and nothing was found to set right. The script that does this was held to
account too: of 216 faults planted in the rules and the model, one at a
time, it noticed 183 in the samples it was run on — the functions by
themselves and a quarter of four of the beginnings, each in its short form.
The 33 it let by stop nothing in those samples — a wrong word or a wrong
figure at the most: 32 of them make a test of the rules or the model fail,
and the other one changes no answer. Seven things came to light on the way
and were set right. Four with a test of their own: a line of the members'
list read a second time is the same line — half a letter is taken off only
where the reading itself stopped in the middle of one; a word of more than
sixty-four letters is no GHIN® number, and is not read to find that out; an
initial is one letter; and the session asks for the private half once more,
half a second later, where the database refuses it right after a sign-in, as
V1 does. And three from the pictures and from what the pages said they held:
a switch that is on has a white knob in a browser too; a GHIN® number pasted
with a space in it lost its last figure to the field's own limit, and is
taken whole now; and a new password longer than the server takes was cut to
one it takes, and is refused in words now — the last two each with a test of
the model. Still to be seen on a phone, first: the keyboard over the lower
fields, and the page scrolling under it; a paste into the GHIN® number's
field and into the password's — whether the phone's own limit takes a pasted
text as the browser's does; the phone's back and a swipe from the edge, held
by the question; the bank's sheet; the page with the phone's type set
larger; what a password manager offers at the new password's field; and what
a screen reader says of the band and of the line under the GHIN® number. And
with the real server, by the owner alone: one save of a harmless change, a
new password, and a GHIN® number looked up.
## The welcome (21b)

«Танилцуулга» — the screen a phone shows once, between the sign-in and the
tabs: the navy band with the app's name and «Тавтай морил!», three numbered
lines that say what the app is for — finding a game and joining it, making
one, ordering food — and «Эхлэх» at the foot. It is at `/welcome`, with no
bottom bar and no way back but out of the app. Since step 68 it is the
first of three steps, and «Цааш» stands at its foot (see «The first-run
setup, a member's country, the phone's country code (step 68)»).

It reads nothing of the club's and writes nothing to it. The one thing it
keeps is a mark in the phone's own store (`ubgolf_welcomed`) that says the
welcome was shown.

V1 tells the same three things one at a time, in a card laid over its home
page, the first time a member is signed in on a browser (`src/app.js`:
`maybeShowOnboarding`, `showOnboarding`; the browser's own mark is
`golfup_onboarded`). The design makes one screen of them. The words are
V1's, letter for letter, in both languages: `test/welcome-model.test.ts`
holds each against V1's dictionary (`src/i18n.js`).

| File | What it is |
|---|---|
| `src/welcome/welcome-model.ts` | The rules, apart from any screen and from the phone: what the phone's kept mark says (`seenOf`), which of the app's doors is open (`doorOf`), the three lines (`WELCOME_POINTS`), and the keeping of the mark for one run of the app (`makeWelcome`). With tests. |
| `src/welcome/use-welcome.ts` | The one keeping of the mark, tied to the phone's store, and what the root and the screen read it through (`useWelcomed`, `finishWelcome`). |
| `src/welcome/welcome-screen.tsx` | The screen. |
| `src/data/welcome.ts` | The phone's store: the mark read, and kept. |
| `src/app/welcome.tsx` | The route. |

### The three doors

The root (`src/app/_layout.tsx`) opens one door at a time, and `doorOf`
says which, from the session's state and what is known of the mark:

| Door | For whom |
|---|---|
| the sign-in | a phone nobody is signed in on |
| the welcome | a member signed in on a phone that has not shown it |
| the app — the tabs and every screen over them | a member signed in on a phone that has |

Each is a guard of its own in the root's stack. So no screen of the app is
drawn behind the welcome and nothing is read for one: the games, the
notices and the rest are first asked for when the member has gone on.

The phone is asked for its mark once, as the app starts, beside the fonts
and the language, and the splash stays until a door can be opened. The
sign-in does not wait for the mark: whoever is signed out needs none.

«Эхлэх» opens the app at once, and the mark is kept behind it — once,
however often the button is pressed. From then on that phone goes from the
sign-in straight to the app, whoever signs in on it: the mark is the
phone's, not the member's. A member who signs out while the welcome is
shown, or closes the app on it, is shown it again: nothing was kept.

An address of the app opened on a phone that has not shown the welcome — a
link to a game, to the settings — leads to the welcome, and from there to
the home screen, not on to the address. The welcome's own address, on a
phone that has shown it, leads to the app.

### Where it parts from V1's card

1. **A screen of its own, before the tabs.** V1 lays its card over a home
   page that is already there, and already read.
2. **One screen, one button.** V1's card has three steps, «Цааш» between
   them and «Алгасах» on each; one screen has nothing to pass over.
3. **A phone that cannot say whether it has shown the welcome is taken as
   one that has** — its store cannot be read, or does not answer in two
   seconds (`READ_WITHIN_MS`). The app opens rather than wait, and a phone
   that keeps nothing does not show the welcome at every start. The reason
   goes to the log.
4. **A mark that cannot be kept is warned of in the log, and nothing
   else.** The app is open; the welcome is shown once more at the next
   start.
5. **The welcome waits for nothing.** V1 holds its card back while a
   member's own details are still to be filled in: a member with no
   username, or with no name, is first made to fill V1's form in
   (`src/app.js`: `needsProfileCompletion`). The app has no such step: it
   shows the welcome to every member, and a member with no name is not
   asked for one. Whether it should is asked of the owner (`TASKS.md`).

Kept as V1 has them: the words; once for a phone — for V1 a browser —
whoever signs in on it afterwards; anything kept under the mark says the
welcome was shown; and the mark is kept when the member goes on, not when
the welcome is shown.

V1's mark and the app's do not know of each other: a member who saw V1's
card is shown the app's welcome once, on each phone.

### Where it parts from the design (21b)

- **The band carries the app's name in letters**, as the sign-in screen
  does, where the design draws the club's logo: the app has no logo file
  yet.
- **The three lines scroll under the band where they do not fit** — a short
  phone, large letters — and the button stays at the foot. The design draws
  one size of phone.
- **The words are the design's, which are V1's.** The first line says a
  game is joined «нэг товшилтоор» from the home screen; in the app the home
  screen lists the member's own next games and their invitations, and a
  game is found under «Тоглох» and joined on its own page. Whether the
  words are to be written anew for the app's menu is the owner's to say
  (`TASKS.md`; the plan's row 21b asks).

### What it was tried on (21b)

It was driven in a browser with the phone's store replaced by a stand-in
that says what it is told to — that the phone keeps nothing, that it keeps
the mark, that it cannot be read, that it throws, that it never answers,
that it answers after a second and a half or after two and a half — and
that takes the mark, refuses it, throws or never answers when it is told to
keep it. The rest of the data layer was the stand-in the other screens are
tried on: nothing of the club's was read. 31 states a width — 6 of the
first look, 6 of going on, 6 of the ways in, 8 of a phone that cannot say
or cannot keep, 5 of who is signed in — at 390, 360 and 320 points in
Mongolian and at 390 and 320 in English: 155 states, 315 pictures, none
failed. The widths agree, state by state, on every word, every address and
on what the phone was asked and told to keep, and the two languages on all
but the words.

Among them: the first look, the design's at 390 points — the band 200
points high, the three lines in the middle of what is left, the button at
the foot. On a screen 568 points high, and on one of 480, the three lines
scroll under the band — 410 points of them in 295 and in 207, and 434 at
320 points wide, where two titles run on to a second line — and the button
stays at the foot; on one of 932 nothing scrolls. What a reader of the
screen is told: «Тавтай морил!» as the heading, the three titles as
headings under it, one button, and the figures 1, 2 and 3 kept from it.
Behind the welcome no notice was listened for and nothing was asked for
the screens of the app; after «Эхлэх» the home screen, the mark kept once,
and the notices listened for.
«Эхлэх» by the keyboard, with Enter and with Space; pressed twice at once,
the mark kept once; the page loaded again after going on, the app and not
the welcome; the browser's back after going on, out of the app and not to
the welcome. The welcome's own address on a phone that has shown it leads
to the home screen. An address of the app on a phone that has not — the
settings', «Тоглох», the hub's, the wizard's, the sign-in's — leads to the
welcome and from there to the home screen; an address the app has not got
is the router's own page, as it was before. A store that cannot be read,
one that throws, one that never answers and one that answers after two and
a half seconds: the app, and no welcome; one that answers after a second
and a half: the welcome. A mark that cannot be kept: the app, and the
welcome again when the page is loaded anew; a keeping that throws, and one
that never ends: the app. As a guest, as a member with a nickname alone, as
an admin, as a member whose record holds what it should not and as one with
the longest of everything: the same welcome.

The session's own part — the provider the app runs, over a stand-in of the
one module that reads the phone's identity and the member's record — in 13
states of its own, 29 pictures, none failed: a phone nobody is signed in on
is shown the sign-in, and is asked for its mark as the app starts; a
sign-in leads to the welcome, «Эхлэх» to the home screen, signing out to
the sign-in, and signing in again to the home screen with no welcome;
another member who signs in on the phone afterwards is not shown it; a
member who is signed out while the welcome is shown comes to it again at
the next sign-in; a member on hold, and a phone whose member has no record,
are shown the sign-in and no welcome; an identity that is told late leaves
the splash until it is known; a member who could not be read at first is
shown the welcome once they are; and a phone nobody is signed in on, whose
store never answers or cannot be read, is shown the sign-in at once and the
app after a sign-in.

Lines of the model, the store, the two hooks, the screen, the route, the
root's doors and the words were changed on purpose, one at a time, 88
changes: the tests caught every one. The model was handed whatever a
phone's store may hand over — nothing, a word, an empty one, a word of four
million letters, a number, a list, a thing that throws when it is read —
bare, in a promise, in one that refuses, in a thing that only looks like a
promise, and thrown; and each with a keeping that goes through, refuses and
throws: 4,669 readings. None stopped, none left the app waiting, and a
reading ended as «seen» only for a word that is not empty or for a store
that could not say. Of 53 faults planted in the model for that run it saw
24; the tests catch the other 29.

Before and after, 3,379 pairs of pictures of the screens around it, taken on
the build before the step and on this one — Account with its two sheets, the
hub in each set of orders and as four other members, a game's page, the two
wizards, the step before joining, the notices, the lists, the home screen
and score entry, Account as an admin with each kind of index, every screen
that draws the shared top bar, and the member's own page (19) and the form
for their details (20) in every state of their own: 3,102 the same, pixel
for pixel; none the step's own; and 277 a run's own — 157 with a faint band
of the bottom bar at the foot of a whole-page picture, 47 with the Account
tab's mark in the bar in the other of its two drawings, 39 with a few pixels
at a rounded corner one level off, 14 with a few pixels of the red badge on
Account's row of notices, 14 with the turning mark of a write on its way at
another angle and 6 with the members' long list at another length.
Twenty-seven such states were taken three times more on each build, and each
kind came out either way on either. Of the 1,582 cases logged, 1,580 are the
same on both builds; in one, three askings sent together were logged in
another order, once, on the build before; in one, the stand-in's clock stood
a fraction of a second further on. And the sign-in screen — on a
phone nobody is signed in on, for a member on hold and for a phone whose
member has no record — and the home screen, as the app's own session draws
them, are pixel for pixel what the build before draws.

Not tried on a phone.

## The first-run setup, a member's country, the phone's country code (step 68)

The owner's ask of 2026-12-20: a setup the first time an account is
opened, and the app ready for players from other countries (a country and
a phone's country code to pick).

- **The setup** (`/welcome`, `src/welcome/welcome-screen.tsx`,
  `setup-model.ts`): the welcome (21b) is now the first of three steps,
  «1/3» in the band. Step 2 picks the language, taken up at once (the
  phone's own, as Account keeps it). Step 3 picks the member's country,
  Mongolia to begin with; «Эхлэх» writes it to `users/{id}/country`
  (REAL, the same write as «Хадгалах» of the settings form), and opens the
  app. «Буцах» on steps 2 and 3; «Алгасах» on steps 2 and 3 opens the app
  and writes nothing. A write refused, or with no answer in 15 seconds, is
  said under the field and the button becomes «Үргэлжлүүлэх»: the member
  goes on, the country can be set in «Тохиргоо». A new language draws the
  whole app again (the root's key), so the step and the country picked are
  kept outside the screen while the app runs. A phone that has shown the
  welcome before does not show the setup.
- **The country** (`packages/core/src/countries.js`): 44 countries chosen
  by the builder (Mongolia, its neighbours, where golfers come from, the
  big golfing countries), each with its code (ISO 3166-1), calling code and
  name in both languages. The picker (`src/ui/country-sheet.tsx`) puts
  Mongolia first and the rest by name, with a search by name in either
  language, code or calling code. `users/{id}/country` is V2's own place:
  `member-settings.js` reads it soundly (a code of the list, or none) and
  writes it when changed; V1's form neither shows nor sets it.
- **«Тохиргоо»**: «Улс» under the gender, the same picker without calling
  codes.
- **The sign-in**: the phone number has its country code before it,
  «🇲🇳 +976» unless the member picks another. The SMS (verify.mn) works
  with Mongolian numbers alone, so another country's number signs in with
  the password: the page says so, and offers no SMS. The number is sent as
  `+<code><figures>` (a leading 0 dropped), which the server reads as the
  same phone it keeps however it is written (`toE164`).

## Account (22)

The «Account» tab. Like the hub, the screen is the app's own. Its first
three rows lead to screens of the app — the notices, the member's own page
and the form for their own details; the admin console alone is V1's still
(`ACCOUNT_PAGES` in `src/account/account-model.ts`).

- **The member's card**: initials, the name as the app writes it
  («Б. Тэмүүлэн»), and «2026 оноос гишүүн» — the year the member's record
  was made (`createdAt`, the year V1's profile shows as «Гишүүн болсон»;
  for a record with no date, the moment in the member's id; nothing when
  neither says). On the right, the **Handicap Index®** — only as GHIN®
  gives it, for a member who is shown GHIN® (see «Handicaps»); trial data
  is marked as such. Everyone else has no number there: the app works out
  no handicap.
- **«Мэдэгдэл»**, with how many are unread, opens the notices (02) over
  this screen — see «The notices». The same number is the red badge on the
  Account tab of the bottom bar: the invitations and rows not read yet, none
  for a game that has started, so it drops by itself when a game begins.
  Past 99 it reads «99+».
- **«Профайл ба хандикап»** opens the member's own page (19) over this
  screen — see «The member's own page». Its second line says what the
  member will find there: «Course Handicap™ · сүүлийн 20 оноо · статистик»
  for a member who is shown GHIN®, «Статистик» for anyone else — the page
  has no handicap for them.
- **«Тохиргоо»** opens the form for the member's own details (20) over
  this screen — see «The member's own details»: their names, a new
  password, the bank account the others pay them by, the club's code,
  their GHIN® number and two switches for notices.
- **«Хэл»** — see «The language» below.
- **«Удирдлага»**, for an admin only, under «Зөвхөн админд харагдана»: V1's
  admin console, opened in the phone's own browser and not the one inside
  the app — an admin works there for a while. If the phone will not open a
  browser, it opens inside the app.
- **«Гарах»** asks first, with V1's own question («Та системээс гарах
  уу?»). Signing out leads to the sign-in screen.
- **The version** is the app's real one (`version` in `app.json`), and
  under it the trademark notice the USGA® guide asks for wherever its marks
  are used.

Where it parts from the design (22):

- **«Монгол · English»**, without «한국어»: the app has no Korean
  dictionary (V1 has one). Asked in the plan (Screen decisions, 22).
- **The profile row's second line** changes with the member, as above; the
  design draws the GHIN® member's.
- **The version** reads 0.1.0 until it is raised for a release; the design
  writes 2.0.0.

## «Заавар», how the app is used (22)

The owner's ask of 2026-12-20 ("how it works zaavar app deerh"): a row
«Заавар» under «Тохиргоо» on the Account screen opens `/account/guide`.
Nine topics, each a tile with its name and one line on what it is for:
«Слот захиалах», «Тоглолт үүсгэх», «Тоглолтод нэгдэх», «Оноо оруулах»,
«Тэмцээн», «Хоол захиалах», «Дасгалжуулагч», «Гандикап ба GHIN®»,
«Мэдэгдэл». Pressed, a tile shows its steps, numbered, and «Нээх» where
the app does it in one place (Home, «Тоглох», the wizard, the menu,
coaching, «Тохиргоо», «Мэдэгдэл»); «Оноо оруулах» has none, since it
needs a game of the member's own. One topic is open at a time; a second
press closes it. `?topic=<id>` opens the page on a topic (for the
first-run setup to point at); an id that is not a topic opens it all
closed. Nothing is read or written.

- **The words** are in `src/guide/guide-content.ts`, Mongolian and
  English side by side. A step names a button or a row by the words on
  the screen, in «»; `test/guide.test.ts` holds every quoted word to the
  i18n key that puts it there, in the same language (the bottom bar's
  «+» and the map's «2D», «3D» are the only words that are not keys), and
  every «Нээх» to a screen that exists.
- **Not V1's**: V1 has no guide; its three-card onboarding is the
  welcome's (21b).

## The bottom bar

`src/ui/tab-bar.tsx`, which the tabs are given as their bar
(`(tabs)/_layout.tsx`): Нүүр, Тоглох, the «+», Клуб, Account, as the design
draws them («UB Golf Prototype»). The bar's top edge has a round cup under
the place the member is in, and a golf ball sits in the cup with that
place's drawing on it. The page shows through the cup.

**Choosing another place rolls the ball there.** The cup flows along the
edge with its trailing side drawn out. The ball turns as a ball rolling
that far would, lands the right way up, and goes once round at the least.
It passes behind the «+», which dips as the cup goes under it. A place's
drawing in the bar ducks away as the cup comes, and the ball's own drawing
fades from the place it left into the one it goes to. The count of unread
notices rides up onto the ball when it comes to Account. On arrival the cup
sloshes once and the ball settles. A move takes about a second — 0.85 s to
the next place, 1.1 s from one end of a phone's bar to the other. A second
place chosen while the ball is on its way turns it round from where it is,
at the speed it has.

**The numbers are the prototype's**, kept one for one in
`src/ui/tab-bar-model.ts`: the cup's shape (a ball of 20 points in a scoop
of 25, met by fillets of 12), the spring that carries it, how far each side
is drawn out, the turn, the slosh, when a drawing is hidden, how far the
«+» dips and the count rides. `test/tab-bar-model.test.ts` holds a move to
what the prototype's own lines give for it, frame for frame.

**How a move is played.** Redrawing the cup sixty times a second from the
app's own thread would make the ball stutter whenever a tab is slow to
open. So a move is worked out whole when it starts — a list of frames,
sixty to the second — and handed to the phone's animation thread, which
plays it by itself (React Native's `Animated` on the native driver; no
library was added for it). For that the bar is cut into pieces that only
slide, stretch, turn or fade: the plain band, the flat edge at either side
of the cup, the cup's two halves, the ball and the two drawings on it, each
place's drawing, the «+», the count.

**Under the bar.** A tab's screen reaches 24 points under the bar's top
edge, so that it is the page that shows through the cup and not a colour.
Every screen under the tabs therefore leaves that much more room at the
foot of what it scrolls (`UNDER_BAR`), and its last line stops just clear
of the ball; a new screen under the tabs has to do the same. The ball
stands 22 points over the edge and takes no press: what is behind it does.

**Pressing a place** does what the tabs' own bar did: it opens the place,
with the screen that was last open in it; pressed while the member is in
it, it leads back to the place's first screen. The «+» opens the wizard
over the tabs (see «Making a game»); the cup stays where it was, and the
tab is still there on the way back. The «+» is white in a navy ring, as
the design draws it; the plain bar the app had until now drew it red.

**Kept still.** With «Reduce Motion» on, or a screen reader, the cup is in
its new place at once (`src/ui/use-still.ts`). To a screen reader the bar
is four tabs — the one in front said to be selected, Account with its
count of unread notices — and a button, «Тоглолт үүсгэх»; the cup and the
ball are decoration and are not read.

Where it parts from the prototype:

- **The fourth place** is «Бусад» («More» in English), drawn as three
  dots, as the prototype's bar has it: the owner's choice of 2026-12-14
  (it was «Клуб», drawn as a house, until then).
- **A screen reader keeps the bar still**, as well as «Reduce Motion»,
  which is all the prototype asks the phone about.
- **A move is a list of frames** worked out beforehand, as above; the
  prototype moves the cup a frame at a time. The frames are the same.
- **The bar's navy runs on** under the phone's own bottom edge — the home
  indicator, or Android's gesture bar — which the prototype's phone does
  not have.

Checked in a browser only, with stand-in data. The app's bar was set
beside the prototype's a frame at a time at 390 points wide — a move from
one end to the other, and a second place chosen on its way — and looked at
by itself at 320 and at 768 points. Also: the cup put in place at once when
stillness is asked for; the «+» and the way back from the wizard; a tab
opened by its address; a place pressed while the member is in it; a place
chosen from a keyboard; no unread notices; the window changing its width;
every screen under the tabs scrolled to its foot; both languages. In a
browser the real `use-still.ts` keeps the bar still — react-native-web says
a screen reader is always on — so the moves were looked at with a stand-in
for that file. Still to be seen on a phone: all of it, and above all that a
move plays evenly on an iPhone and on Android, also while a heavy tab
opens; that no hairline shows between the bar's pieces on any screen; a
second place chosen on the way (the turn-round asks the phone how far the
move had got); a press on the upper part of the «+», a press on a row
behind the ball, and a page dragged from just over the bar; the navy under
the home indicator; VoiceOver and TalkBack.

## The language

The app speaks Mongolian until told otherwise. «Хэл» on the Account screen
opens a sheet with the languages it has a dictionary for (`LANGS` in
`src/i18n/index.ts`), each named in its own words. The choice is kept on the
phone (`ubgolf_lang`, `src/data/lang.ts`) and read again before the first
screen is drawn the next time, so the app does not open in one language and
turn into another. V1 keeps its own choice in the browser; the two do not
know of each other.

A screen reads its words when it is drawn (`t()`), so a change of language
is a new drawing of every screen: the root layout gives its navigator the
language as its `key` (`src/app/_layout.tsx`). Where the member is — the
tab, a game open in «Тоглох» — is kept, because the router holds that
outside the screens; what a screen itself was holding (a chosen filter, how
far a list was scrolled) starts again. The sheet closes first and the
language is taken up a moment after, so the panel is gone before the screens
under it are drawn again. `test/lang.test.ts` fails if the root layout
loses the key.

A new language is a dictionary in `src/i18n/index.ts` and a line in `LANGS`.

## Handicaps

The app works out no handicap of its own (decided 2026-12-07,
`docs/handicap-terms.md`). A Handicap Index® is the one GHIN® gives, shown
to whoever V1 shows GHIN® to (`GHIN_STAGE` in `packages/core/src/ghin.js`:
admins only while it is on trial, and marked as trial data). A member with
no GHIN® number will have an «HCP» an admin enters — that comes with the
admin console. V1's calculation is still in `packages/core` for V1; a test
(`test/no-own-handicap.test.ts`) fails if this app reaches for it.

## Not yet, and where this differs from the plan

- **Not tried on a real phone yet.** It type-checks, its tests pass, it
  bundles for Android and the web, and the screens were looked at in a
  browser. Signing in with a real number and reading real data needs Expo
  Go on a phone.
- **Nobody has made a real game with it yet.** The wizard was driven in a
  browser with the data layer replaced — the tee sheet, the booking, the
  saves and the notifications answered by stand-ins — through twenty
  cases, the failures among them. The club's booking system was not
  called: it has no test side, and a call is a booking.
- **A game's result as a picture was not tried on a phone.** The panel
  and the picture were driven in a browser, the two packages that make
  the image and hand it to the share sheet replaced by stand-ins; what a
  phone still has to show is at the end of «A game's result as a picture
  (12)».
- **The scorecard's three buttons were not tried on a phone.** The screen
  was driven in a browser with the data layer replaced, at 390, 360 and
  320 points wide, in both languages. There the QR code drawn on the screen
  was read back from its pixels and is the code the `qrcode` package makes
  for the same link — but no camera has scanned it, the phone's own share
  sheet has not been opened, and printing from the in-app browser (V1's
  page calls the browser's print) has not been tried on iOS or Android.
- **Score entry was not tried on a phone, and has written no real stroke.**
  The screen was driven in a browser with the data layer replaced, at 430,
  390, 375, 360 and 320 points wide, in both languages: taps and what they
  write, a second phone entering at the same time, a refused write, no
  connection and its return, the handicap sheet, ending and opening a
  round, and the ways in and out. The number pad over the handicap sheet
  and the phone's back gesture were not; the map has its own entry, next.
- **The hole's map in its frame was not tried on a phone, and the real map
  was not opened.** The frame was driven in a browser with the map's site
  answered by a stand-in page: on the three score entries, at 390 and 320
  points wide (a game's at 360 too), in both languages, with the browser's
  own frame — the hole's address, the position reaching the page, the
  waiting words, closing, the way on to the browser, the next hole. The
  phone's page file was driven over a web view that loads nothing and was
  told what a phone's web view says, as an iPhone and as Android: every kind
  of address a page may ask for, windows, a failure in either order with
  «finished», a page gone with the app in front and after it was out of
  sight, another site's page, Android's question about the position. What
  only a phone shows has not been seen: the web view itself with the real
  map in it (the 3D view's memory, the map's own hole picker and its touch),
  the phone's questions about the position — on an iPhone whether it asks
  again each time the map is opened — the frame under the status bar and
  over the home bar, the in-app browser coming up over the frame, and
  Android's back button.
- **The club hub and the Account screen were not tried on a phone.** Both
  were driven in a browser with the data layer replaced, at 430, 390 and
  320 points wide, in both languages: an order on its way, paid and unpaid,
  being served, two at once, an old one and someone else's; news with and
  without a link, with a picture that does not load and with addresses that
  are not web addresses; members with and without a Handicap Index®, with
  trial data, with a nickname only; no notices, three, more than 99, and
  one whose game starts; every row, the admin row and its fallback, the
  question before signing out. Changing the language was tried there too —
  from the Account tab with a game open in «Тоглох» — and the member stayed
  where they were. On a phone the screens are drawn by other code: how the
  change of language looks there, the in-app browser and the phone's own
  browser have not been tried.
- **The notices were not tried on a phone, and have marked or removed no
  real notice.** The screen was driven in a browser with the data layer
  replaced, at 430, 390, 360 and 320 points wide, in both languages: the
  design's own list; invitations in every state (open, asked twice, joined
  meanwhile, the game deleted, full, finished, started, to nothing that can
  be opened, declined and asked again); a notice arriving and one going
  while the screen is open; a write that is refused; a database clock that
  is never heard from, and one three days behind the phone's; records that
  are not notices; long names and a long list of changes; more than 99
  unread. The phone's back gesture was not.
- **Joining and leaving were not tried on a phone, and have changed no
  real game.** The game's page, the step before a booked tee time and the
  invitations were driven in a browser with the data layer replaced, at
  390 and 360 points wide (the step and a full game's page at 320 too), in
  both languages: a join at one press and one through the step; every
  price the club can answer with, and no answer; a full game and its
  waiting list; another game within two hours; no connection; a slow
  database and a slow club; a write the database refuses; a game deleted,
  and a roster that closes, between opening and pressing; the last seat
  taken a moment before; the club refusing the list, and sending it again;
  members' records that cannot be read; leaving a seat with somebody
  waiting, leaving a waiting list, leaving as the last player and as the
  organiser; three presses at once. The club's booking system was not
  called. The phone's back gesture and back button on the step were not
  tried.
- **The booking's money has been asked of no real club and written on no
  real game.** The game's page was driven in a browser with the data layer
  replaced — a stand-in club that holds each booking's players and their
  payments — at 390 and 320 points wide, in both languages: a seat taken in
  the app getting its price; the organiser's total; another member's seat,
  before and after the club is given the list; the half minute; a seat
  marked paid at the clubhouse, every seat paid, and one unpaid again; the
  page under the score-entry screen, and come back to; a slow club; no
  answer, half an answer, an answer with no seat prices and one with no
  price at all; a write the database refuses; members' records, and a game,
  that cannot be read; a list that never reached the club; a member moved
  up from the waiting list; a game that has closed; an admin. The app
  brought back to the front was tried only as a browser tab hidden and
  shown again; on a phone that is told by other code.
- **The organiser's adding, removing and inviting were not tried on a
  phone, and have changed no real game.** The game's page was driven in a
  browser with the data layer replaced, at 390 and 320 points wide, in both
  languages: a member added from the followed and one found by name; a
  slow database; a slow club, and a second member added while it was being
  told; another game within two hours; the flight filled while the picker
  was open, and between the press and the write; the member joining by
  themselves meanwhile; the round ended meanwhile; the club refusing the
  list; no connection; an admin adding to somebody else's booked game; a
  seated player removed with somebody waiting, one removed from the waiting
  list, and one in a game being played; the database refusing; the game
  deleted, and the player leaving, between the question and the answer;
  several members invited at once; a slow database, one that refuses, and
  another phone inviting the same member first; what an organiser, an admin
  and a member see before the tee time, while the game is played, an hour
  and a half into it and after it. The club's booking system was not
  called, and no notice was sent to anyone. The keyboard over the picker
  and the phone's back gesture were not tried.
- **Editing and deleting were not tried on a phone, and have changed no
  real game and cancelled no real booking.** The wizard was driven in a
  browser with the data layer replaced, at 390 and 320 points wide, in both
  languages: a plain game and a booked one edited, with the question about
  the club's booking; nothing changed; the tee's numbers half filled, out
  of range and chosen from the sheet; a game V1 made — six to a flight,
  for a circle, on the back nine, its tee time off the ten, a booking with
  the code alone — and one at a course off the app's list, for the invited
  only; the game changed, deleted and closed from outside while the wizard
  stood open, and changed a moment before the write; a slow database, one
  that refuses, no connection, another change still on its way; a tee time
  that goes by while the wizard is open; a game that has teed off, for its
  organiser and for an admin, and one closed to both; an admin and a
  member on somebody else's game; a waiting member seated by a new flight
  size, the club taking the list and refusing it; a delete with the club
  cancelling, refusing, refusing and then cancelling, silent for 70
  seconds, and slow; the mark refused once, and always; a game that cannot
  be read before a delete; and the way in from the list and back out to
  it. The club's booking system was not called, and no notice was sent to
  anyone. The keyboard over the notes and the numbers, and the phone's back
  gesture and back button, were not tried.
- **The tournaments list has read no real tournament, and was not tried on
  a phone.** It was driven in a browser with the data layer replaced, at
  390 and 320 points wide, in both languages: the design's own list; a
  board led by the member, by two level, by three; the member withdrawn,
  not out yet, and in a team; Stableford and divisions; a draw of singles;
  a cup level, in its playoff and settled by one; long names of
  tournaments, courses, players and teams; records with no name, no day,
  nobody in them, and an id that is not one; no tournament at all, only
  past ones, and a database that does not answer; a year folded and
  opened; a row pressed; the other half and another tab looked at while
  the list changed; and midnight passing with the list open. The club's
  real tournaments were not read from here. How long the first read takes
  on a phone's connection — every tournament comes with its pictures — is
  not known yet.
- **The tournament's page has read no real tournament and set no real
  switch, and was not tried on a phone.** It was driven in a browser with
  the data layer replaced, at 390 and 320 points wide, in both languages,
  on seventeen tournaments: the design's own; one with a cut and the lines
  that are out; a round that is not drawn yet, and one of three rounds; a
  tee time that comes while the page is open; divisions; Stableford;
  Scramble teams; names too long for the head and for a line; a record
  with next to nothing in it, and one with nobody; tournaments that are
  over, to come, and kept from a sheet. With them: a page that loads slowly, one that is not found, an
  address that is not a tournament's, a tournament deleted while it is
  open; a stroke coming in while the board is looked at, and while another
  tab is; the partners taking turns, and a picture that does not load; the
  switch kept, refused, with no connection, slow and never answered; an
  admin, and a member who is not in the field; the way in from the list
  and from a notice, and back. The club's real tournaments were not read
  from here, and nobody was put on or taken off a real tournament's
  notices. What a phone still has to show is listed at the end of «The
  tournament's page».
- **The «Флайтууд» tab and a flight's page have read no real tournament,
  and were not tried on a phone.** They were driven in a browser with the
  data layer replaced; what they were tried on, and what a phone still has
  to show, is listed at the end of «The tournament's flights». The club's
  real tournaments were not read from here.
- **The Match Center and a match's page have read no real tournament, and
  were not tried on a phone.** They were driven in a browser with the data
  layer replaced; what they were tried on, and what a phone still has to
  show, is listed at the end of «The Match Center». The club's real
  tournaments were not read from here, and nobody was put on or taken off
  a real tournament's notices.
- **A card in a tournament has read no real tournament, and was not tried
  on a phone.** It was driven in a browser with the data layer replaced;
  what it was tried on, and what a phone still has to show, is listed at
  the end of «The player's card». The club's real tournaments were not read
  from here, and the phone's own share sheet has not been opened from it.
- **The results have read no real tournament, and were not tried on a
  phone.** They were driven in a browser with the data layer replaced;
  what they were tried on, and what a phone still has to show, is listed
  at the end of «The results». The club's real tournaments were not read
  from here, and the phone's own share sheet has not been opened from
  them.
- **The format's rulebook was not tried on a phone.** The tile on a
  tournament's «Мэдээлэл» and the row on a game's page were driven in a
  browser with the data layer replaced; what they were tried on, and what
  a phone still has to show, is listed at the end of «The format's
  rulebook». Nothing is read from the database for it, and nothing
  written.
- **A tournament's score entry has written no real stroke and put no real
  phone on the club's list of devices, and was not tried on a phone.** It
  was driven in a browser with the data layer replaced — a stand-in that
  keeps the strokes, the lines of the log and the list of devices written
  to it; what it was tried on, and what a phone still has to show first,
  is listed at the end of «A tournament's score entry». The club's real
  tournaments were not read from here, no stroke was written to one, and
  the club's list of devices was neither read nor written.
- **A match's score entry has written no real hole, sent no real notice
  and put no real phone on the club's list of devices, and was not tried
  on a phone.** It was driven in a browser with the data layer replaced —
  a stand-in that keeps the matches, the lines of the log and the list of
  devices written to it; what it was tried on, and what a phone still has
  to show first, is listed at the end of «A match's score entry». The
  club's real tournaments were not read from here, and no hole was written
  to one.
- **The food menu and the checkout have sent no real order, and were not
  tried on a phone.** They were driven in a browser with the data layer
  replaced — a stand-in menu, stand-in tables, and a stand-in that keeps
  the orders written to it; what they were tried on, and what a phone
  still has to show first, is listed at the end of «The food menu and the
  checkout». The restaurant's real menu, its tables and its orders were
  neither read nor written from here.
- **The member's orders have read no real order, and were not tried on a
  phone.** The list and an order's page were driven in a browser with the
  data layer replaced — stand-in orders and stand-in tables; what they
  were tried on, and what a phone still has to show first, is listed at
  the end of «The member's orders». The restaurant's real orders and
  tables were not read from here.
- **Coaching's first page has read no real lesson and cancelled none, and
  was not tried on a phone.** It was driven in a browser with the data
  layer replaced — a stand-in that keeps the coaches, their times, the
  lessons, the requests and the programs, takes a write as the database's
  client does and refuses what the club's rules would; what it was tried
  on, and what a phone still has to show first, is listed at the end of
  «Coaching». The club's real coaching was neither read nor written from
  here, and no coach was sent a notice.
- **A coach's page, the step that books a lesson and the step that moves
  one have read no real time, booked and moved none, and were not tried
  on a phone.** They were driven in a browser with the data layer
  replaced — the same stand-in, which takes a booking, a move and a
  request as the database's client does and refuses what the club's rules
  would; what they were tried on, and what a phone still has to show
  first, is listed at the end of «A coach's page, booking a lesson and
  moving one». The club's real coaching was neither read nor written from
  here, and no coach was sent a notice.
- **A program's page and the step that asks to join it have read no real
  program, asked to join none and taken no request back, and were not
  tried on a phone.** They were driven in a browser with the data layer
  replaced — the same stand-in, which takes a request and its taking back
  as the database's client does and refuses what the club's rules would;
  what they were tried on, and what a phone still has to show first, is
  listed at the end of «A program's page, joining and leaving». The
  club's real coaching was neither read nor written from here, and no
  coach was sent a notice.
- **A coach's own desk, the step that opens times and the form for a
  coach's own words have read no real coach's times, lessons or
  programs, changed none, and were not tried on a phone.** They were
  driven in a browser with the data layer replaced — the same stand-in,
  which takes each of the nine changes as the database's client does and
  refuses what the club's rules would; what they were tried on, and what
  a phone still has to show first, is listed at the end of «A coach's
  own desk». The club's real coaching was neither read nor written from
  here, and no member was sent a notice.
- **A coach's program form has read no real program, saved none, and was
  not tried on a phone.** It was driven in a browser with the data layer
  replaced — the same stand-in, which takes a save as the database's
  client does and refuses what the club's rules would — and with the
  browser's box for a file in place of a phone's list of pictures; what
  it was tried on, and what a phone still has to show first, is listed
  at the end of «A coach's program form». The club's real coaching was
  neither read nor written from here.
- **The members' list has read no real member, followed and unfollowed
  none, and was not tried on a phone.** It was driven in a browser with
  the data layer replaced — a stand-in that keeps the members, the
  circles, GHIN®'s records, who follows whom and each member's bank
  details, and takes a follow as the database's client does or refuses
  it; what it was tried on, and what a phone still has to show first, is
  listed at the end of «The members' list». The club's real members,
  their bank details and their follows were neither read nor written
  from here.
- **The ranking has read no real ranking, and was not tried on a phone.**
  It was driven in a browser with the data layer replaced — a stand-in
  that keeps the moment of an upload and its rows, and answers, refuses
  or keeps silent as it is told; what it was tried on, and what a phone
  still has to show first, is listed at the end of «The ranking». The
  club's real ranking was not read from here.
- **A season's two tabs have read no real tournament, and were not tried
  on a phone.** They were driven in a browser with the data layer
  replaced — stand-in lists of tournaments, told to the screen as the
  database would tell them; what they were tried on, and what a phone
  still has to show first, is listed at the end of «A season's eagles and
  birdies, and its figures». The club's real tournaments were not read
  from here.
- **The member's own page has read no real record and asked nothing of
  the real server, and was not tried on a phone.** It was driven in a
  browser with the data layer replaced — a stand-in that keeps the
  member's own record, the two records of GHIN®, the games and who
  follows whom, answers for the server as it is told, and refuses or
  keeps silent; what it was tried on, and what a phone still has to show
  first, is listed at the end of «The member's own page». Neither the
  club's database nor the server was touched from here, and nothing was
  asked of GHIN®.
- **The form for the member's own details has written no real record, set
  no real password and asked nothing of the real server, and was not tried
  on a phone.** It was driven in a browser with the data layer replaced — a
  stand-in that keeps both halves of the member's record and everybody's
  public record, takes the write and the new password as the database and
  the server would, answers for GHIN® as it is told, and refuses, drops or
  keeps silent; what it was tried on, and what a phone still has to show
  first, is listed at the end of «The member's own details». Neither the
  club's database nor the server was touched from here, and nothing was
  asked of GHIN®.
- **The welcome was not tried on a phone.** It was driven in a browser
  with the phone's store replaced, at 390, 360 and 320 points wide and on
  short screens, in both languages. On a phone the store is the phone's
  own, the band stands under its status bar and the button over its home
  bar, and its back gesture on the welcome was not tried.
- **Firebase JS SDK, not the native one.** The plan names the native SDK,
  for scoring with no signal. The JS SDK is what runs in Expo Go with no
  developer account, and it holds unsent strokes only while the app is open
  (see «Score entry»). The native SDK keeps them on the phone; it needs a
  development build, so it comes with the developer accounts. Only
  `src/data/` knows which SDK it is.
- **`data`, `ui` and `i18n` are folders of this app**, not packages yet.
  The plan's `packages/data`, `packages/ui` and `packages/i18n` come when
  the admin console needs them.
- **No network, no data.** The member's record is read again every few
  seconds until it can be, but nothing is kept on the phone yet.
- **What opens V1** does so in the phone's in-app browser, which keeps its
  own sign-in: the member signs in there once more.
- **A game's page shows any game by its address**, as V1's does: a game for
  the invited or for a circle is left out of the *list*, not locked. The
  database rules are what would lock it, and they do not yet.
- **A server that cannot mint the sign-in token** lets a member into V1 with
  the public half of their record; this app needs the identity for every
  read, so it says so instead (`svErrNoIdentity`).

## Weather

The forecast comes from Open-Meteo (`src/data/weather.ts`), as V1's does:
one request per course per hour, the answer kept on the phone, an answer up
to six hours old used when the network fails, and no weather shown rather
than an error. Two things about the source, read on its site on 2026-12-07:

- **The free service is for non-commercial use** (no subscriptions, no
  advertising; under 10,000 calls a day). An app a company publishes in the
  stores, with sponsors and payments, is probably not that, so a paid plan
  is a decision for the owner before the store release. With one, only the
  address and the key change: `forecastUrl` in
  `packages/core/src/weather.js`.
- **The data is CC BY 4.0** and asks for a link beside it wherever it is
  shown. V2 has it under the hours («Цаг агаарын мэдээ: Open-Meteo.com»)
  on a game's page, and in the home's weather once that is opened.
  V1's home strip and game page have none; `TASKS.md` has a line for it.

The home shows the weather too, since 2026-12-17 (see «The home's
weather, ways out and last game»): a phone with the home open asks for
its course's forecast up to once an hour, where until then a forecast
was asked for only on a game's page. That counts toward the free
service's calls.

## Lint

`npx expo lint` installs ESLint and `eslint-config-expo` on its first run
and writes `eslint.config.js`. That first run has not been made in this
repository: the place the app was built in could not reach Expo's servers
for it. The code was linted with `eslint-config-expo` 58 from a scratch
copy instead and is clean (no errors, no warnings); run `npx expo lint`
once on your own machine and commit what it adds.
