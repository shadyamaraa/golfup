# UB Golf · Консол (V2 web console)

The staff side of V2, on the web (owner's decision, 2026-12-08: one
console, its menu by role and club). Planned in the plan doc's «Вэб консол»
section and drawn on the canvas's «Вэб консол» page (W00, W24d–W24g).

Vite + React + TypeScript, its own `package.json` and lockfile (not an npm
workspace, like `apps/mobile`). Shared logic comes from `@ubgolf/core`
(`packages/core`), installed from the repository. Same Firebase project as V1
and the app: what the console writes, V1 and the app read.

```sh
cd apps/admin
npm install
npm run dev        # http://localhost:5180
npm test           # the models, with node's own test runner
npm run build      # type check, then dist/
```

Served from `https://admin.ubgolf.club` (the owner's choice, 2026-12-15):
see «Where it is served» below.

## What it has (step 1, 2026-12-14)

- **Sign-in** with the member's phone and password, as on V1 and in the
  app: V1's `passwordLogin` function, unchanged, sends a Firebase custom
  token naming the member (`src/data/session.ts`). The SMS way in, and making
  a password, stay in the app and on V1. The member's record is watched: a
  role taken away or a member put on hold closes the console at once.
- **The menu by role** (`src/model/menu.ts`). A role is one word on the
  member's record for every club alike (`admin`, `marshal`, `user`); a
  club's own staff are named per club (step 6 below).
  - `admin`: home, «Клубхаус», «Кэдди», «Тэмцээн», «UBGolf админ»;
  - `marshal`: home and «Тэмцээн» (and «Кэдди» for a caddie master);
  - `staff`, a club's caddie master with no console role of their own:
    home and «Кэдди», their own clubs only;
  - anybody else: «Консолд эрх алга».
  What the console does not have yet opens V1's page in a new tab, marked
  «V1-д ↗».
- **«Гишүүд, эрх»** (`src/pages/members.tsx`, `src/model/members.ts`): every
  member with their role, status, GHIN number, the day they joined and
  their key; searched by name, GHIN number or key, and cut by role and by
  status, with the count of each. Read soundly, as the app reads a member
  (`member-list.js` soundMembers, `member-session.js` soundMember). A role
  or a status is changed in the member's panel (step 10 below); the rest
  of a member's record is still changed on V1's admin page.

The menu only shows what a role is for; what a member may read or write is
the database rules' to decide, as for V1 and the app. Eleven parts write:
the caddie pages (`caddies/`), «Газрын зураг» (`settings/courseMap`),
«Pin» (`coursePins/`), «Клубын ажилтан» (`clubStaff/`), «Мэдээ» (`news/`,
`sponsor`), «Меню» (`menu/`, `tables/`), «Чансаа» (`ranking`), «Цаг
захиалга» (`games/`, `notifications/`, `bookingAttempts/`, and the club's
booking), «Гишүүд, эрх» (a member's `role` and `status`), «Захиалгын
тайлан» (a game's players: `games/{id}` roster, and the club's booking's
list of players) and «Тэмцээнүүд» (`tournaments/`, and this browser's own
line in `mpDevices/`). Every other page only reads.

## Caddies (step 2, 2026-12-14)

The club side of caddie management, as the canvas draws it (W24d–W24g),
for an admin and for a club's caddie master (step 6). The club is picked
at the top (every club in the course registry for an admin, their own for
a caddie master; one club is named instead) and kept in the browser.

- **«Өдрийн самбар»** (`src/pages/caddie-board.tsx`): one club's games of a
  day, those short of caddies first; «Оноох» opens the panel on the right:
  how many the game wants, the caddies free at its tee time (the one the
  members asked for, then the fewest rounds that day, first), those out with
  another game (back five hours after its tee time) and those resting.
- **«Кэддигийн жагсаалт»** (`src/pages/caddie-roster.tsx`): the club's
  caddies, searched and cut by status; add, edit, take off the list.
- How they are kept: `src/model/caddies.ts` (the top says it all), saved by
  `src/data/caddies.ts` under `caddies/{club}/`. The database rules for that
  node (owner's yes, 2026-12-14) let an admin alone read and write it, to
  the shape the model keeps; `npm run test:rules` at the root checks them.
  Until those rules are deployed the pages say the database refuses.
- Not yet: the organiser is not told of an assignment; the members' request
  (how many, which caddie) is read from `game.caddie` (`count`, `preferred`)
  where the app writes it, which it does not yet; fees and rules; a caddie's
  own login.

## Statistics (step 3, 2026-12-15)

V1's admin statistics tab, in the console, for an admin: **«Статистик»**
(`src/pages/stats.tsx`, `src/model/stats.ts`).

- Four numbers: the games there are; the games of this month (with a month
  chosen: the members who have a game in it); the players seated in a game
  that teed off in the last thirty days; the games booked with MT Bogd.
  Then the five places with the most games, and every member with a game:
  how many they made, how many of somebody else's they joined, the two
  together, the most first.
- For every game, or for one month of those that have a game.
- The numbers are V1's, one for one (`src/app.js`: renderAdminStatsTab);
  the top of the model says what each is. One thing is not V1's, the
  clock: a tee time, «this month» and the thirty days are Ulaanbaatar's
  here, wherever the browser is. V1 goes by the browser's own clock for a
  tee time and by UTC for the month.
- `games/` and `users/` are read whole and once (`src/data/stats.ts`), as
  V1 reads them, when the page opens and again at «Шинэчлэх»; the time
  they were read stands beside the title. Every game is read soundly, the
  members as «Гишүүд, эрх» lists them. **Read only.**

## Schedule (step 4, 2026-12-15)

V1's admin schedule tab, in the console, for an admin: **«Хуваарь»**
(`src/pages/schedule.tsx`, `src/model/schedule.ts`, `src/model/days.ts`).

- The games from a week ago on, under their days, in the order they tee
  off: the time, the place, the players seated, and the ways to V1's pages
  for the game: its scorecard to print («Онооны хуудас») and the game
  itself. Today's day is marked; with the week gone by standing above it,
  «Өнөөдрөөс хойш» goes to the first day from today on.
- The tournaments that have a draw (matches drawn, or a round with flights
  where the scores are kept in the app), each with the way to V1's start
  list to print («Хуваарь») and to its page.
- The list is V1's, one for one (`src/app.js`: renderAdminScheduleTab);
  the top of the model says what is not: the clock is Ulaanbaatar's, the
  tournaments stand the latest first, a game or a tournament is known by
  the key it is kept under, and a place or a name longer than a hundred
  letters is listed by its beginning.
- The sheets themselves are V1's pages still, and open beside the console.
- `games/` and `tournaments/` are read whole and once
  (`src/data/schedule.ts`), each by itself, when the page opens and again
  at «Шинэчлэх»: if one cannot be read the other is shown, and what was
  read before stays, with the time it was read. Every game and every
  tournament is read soundly. **Read only.**

## Course map switches (step 5, 2026-12-15)

V1's admin course map tab, in the console, for an admin: **«Газрын зураг»**
(`src/pages/course-map.tsx`, `src/model/course-map.ts`). **This page
writes.**

- The four switches of `settings/courseMap`, which the course map reads
  each time it opens (`docs/course-map.md`, «The admin's switches»): the
  ball view, the «plays» distances, the picture of a green's slope, the
  zoom lock. Each row says what the switch is and whether its state is
  within the Rules in a round, as V1's tab does and in V1's words.
- A flip is saved at once, with no second question, as on V1: one
  transaction that changes that switch of the node as the server holds it
  (`src/data/course-map.ts`), so two admins, or the console and V1's tab,
  do not undo each other. The record is V1's, one for one: the four
  switches, when, and by whom (the member's key). The page then shows what
  is stored; a refused flip shows the switch back where it was.
- Read once when the page opens and again at «Шинэчлэх». If the node
  cannot be read the switches are locked until it is.
- With no connection the database neither answers nor refuses: a read and
  a flip wait for it, and the page says so after eight seconds. A flip that
  waits is stored when the connection is back, for as long as the console
  stays open, and the browser asks before the console is closed over one.
- Not V1's: the time of the last change is by Ulaanbaatar's clock, and a
  time the node gives that is no moment is not shown.
- A switch that V1 adds has to be added to the model here as well: a flip
  writes the four it knows and nothing else.

## Club staff (step 6, 2026-12-15)

A club's own staff, named per club by an admin (the owner's card of
2026-12-15, «Club ajiltnii erh»). The only role so far is the caddie
master.

- **Kept** in `clubStaff/{member}/{club}/{role}` = `{ by, at }` (the top of
  `src/model/staff.ts`): `club` a course key, `by` the admin who named
  them. The session reads the member's own entry beside their record
  (`src/data/session.ts`), and a role given or taken away changes the menu
  at once. A caddie master signs in as every member does, with the phone
  and password they use for UBGolf.
- **«Клубын ажилтан»** (`#/staff`, an admin's, in «UBGolf админ»,
  `src/pages/staff.tsx`): the roles there are, by club, with the member,
  when and by whom (a member since removed, or on hold, is marked);
  «+ Ажилтан нэмэх» finds an active member by name, GHIN number or key,
  then the club and the role; «Эрх хасах» asks first. REAL writes
  (`src/data/staff.ts`).
- **The database rules** for it go to main on their own, after the owner's
  yes, as the `caddies/` rules did (PR #181): an admin alone writes
  `clubStaff/` (`by` that admin, a member who exists, this shape only), an
  admin reads all of it and a member their own entry, and `caddies/{club}`
  opens to that club's caddie master whose record exists and is not on
  hold. Until they are deployed the database refuses `clubStaff/`: the
  session counts that as no club (an admin and a marshal come in as
  before), and «Клубын ажилтан» says the rules are not open yet.
- Not yet: the clubhouse's own role and pages; the organiser told of an
  assignment.

## News and the sponsor banner (step 7, 2026-12-15)

V1's admin news tab, in the console, for an admin: **«Мэдээ»**
(`src/pages/news.tsx`, `src/model/news.ts`). **This page writes**, and
what it saves shows to members at once: the member site watches both
places.

- **The sponsor banner** (`sponsor`), which every page of the member site
  shows: a picture, by its address or uploaded, and a link if it has one.
  The preview draws it as the member site does: a picture taller than the
  banner at its widest is cut from top and bottom, and dragging it, or the
  slider, says which part shows. «Баннер устгах» asks first.
- **The news** (`news/`), the newest first, as the home page has them.
  «Мэдээ нэмэх» and «Засах» open an item's form on the right: a title, a
  picture or none, a link or none, and the card as the home page draws it,
  its picture dragged or slid into place. «Устгах» asks first. Every child
  of the node is listed, whatever it is, so that what does not belong
  there is seen and can be deleted; of more than two hundred the newest
  two hundred are listed.
- The records are V1's, field for field (`src/store.js`: saveNewsItem,
  saveSponsor): V1's pages and the app go on reading them, and an item made
  on V1 is edited here with its key, its `id` and its moment kept. An
  uploaded picture is stored inside its record, as on V1: made no wider
  than 1,200 pixels, a JPEG (`src/ui/picture.ts`).
- What is the console's own (the top of the model says each):
  - an address is looked at before it is stored. A picture's is a web
    address in full or a path of the member site; a link's is one of
    those or a page of the member site (`#/…`); an uploaded picture is a
    JPEG, PNG, WebP or GIF of at most 1.5 million letters as it is stored
    (about 1.1 MB). What is stored already comes into the form as it is,
    to be put right there;
  - a change is stored only where the record is still as the page read
    it: one transaction on that one record (`src/data/change.ts`, the
    model's `ifSeen`). Where somebody changed or deleted it meanwhile
    nothing is stored, the page says so and shows what stands there now.
    V1's tab writes over what is there;
  - an item is known by the key it stands at, and its `id` is written as
    that key; an edit writes V1's seven fields and no other;
  - an item is changed only at a key such as V1 and the console make:
    letters and figures, `_` and `-` (the model's `plainKey`). One under
    any other key is listed with «Устгах» alone, and the page says that
    it is to be deleted and added again;
  - what is stored comes into a one-line field as that field shows it,
    without line breaks (the model's `oneLine`), so a save stores what
    the form shows and nothing else;
  - the banner is not stored without a picture;
  - the list says when each item was added, which V1's does not, by
    Ulaanbaatar's clock.
- Both places are read whole and once, when the page opens and again at
  «Шинэчлэх», as V1's tab reads them. `news/` can be heavy, for an
  uploaded picture stands inside its item. A change sends its own item
  alone and is sent that item back two or three times (the record is
  watched while the transaction runs), never the whole of `news/`.
- With no connection the page does as «Газрын зураг» does: a read and a
  change wait, the page says so after eight seconds, a change that waits
  is stored when the connection is back, and the browser asks before the
  console is closed over one.
- A change that was on its way when the connection dropped is made again
  when it is back (`src/data/transact.ts`): the SDK gives such a
  transaction up as failed, whether the server stored it or not. Tried
  again, it finds its change made already or not, so the page says
  «Хадгаллаа» for what is stored and stores nothing twice: a new item
  keeps the key and the moment of its first save however often it is
  saved. «Газрын зураг» flips through the same.
- A child of `news/` at the key `__proto__` is not listed: no page shows
  it, and the SDK cannot change a record at that key.
- Not yet: the app shows an item's picture by a web address, so one
  uploaded into an item does not show there
  (`apps/mobile/src/club/club-model.ts`). A picture with see-through
  parts is uploaded with them black, as on V1.

## The menu and the tables (step 8, 2026-12-15)

V1's admin menu tab, in the console, for an admin: **«Меню»** (`#/menu`,
in «Клубхаус»; `src/pages/food-menu.tsx`, `src/model/food-menu.ts`).
**This page writes**, and members see what it saves when they next open
the menu: the member site and the app read both places then.

- **The tables** (`tables/`), which a member chooses from where the food
  is brought to a table, in the order they are offered. «+ Ширээ нэмэх»
  adds one by its name; «Устгах» asks first.
- **The dishes** (`menu/`), listed as the members' menu has them: under
  their categories, what is asked for most first and then by place, with
  each category's count. A category whose dishes are all switched off
  stands last: members do not see it. A row has the dish's picture, its
  names, its price and its marks («АЛДАРТАЙ», «ИДЭВХГҮЙ», «АЖЛЫН ӨДӨР»).
  «+ Зүйл нэмэх» and «Засах» open a dish's form on the right: the two
  names, the price, the category (those there are, are offered), the
  picture's address with the picture under it, the description, and the
  two switches «Алдартай» and «Идэвхтэй». «Устгах» asks first.
- The records are V1's, field for field (`src/app.js`:
  renderAdminMenuTab; `src/store.js`: saveMenuItem, saveTable): V1's
  pages, the app and the kitchen go on reading them. A new dish and a new
  table stand at a key in V1's form and last in the order, as on V1. What
  the form does not hold stays in a dish's record as it was: the Korean
  name, the other descriptions, the working-days mark (the form says so
  on such a dish).
- What is the console's own (the top of the model says each):
  - a dish and a table are known by the key they stand at, and the
    record's `id` is written as that key;
  - every child of the two places is listed, whatever it is. One the
    pages cannot show rightly (no name, no price, an `id` that is not its
    key) is marked «ДУТУУ»: a dish is put right by a save at «Засах», or
    deleted; a table is deleted and added again;
  - a dish is changed only at a key such as V1 and the console make, as
    a news item is (step 7); one under any other key has «Устгах» alone;
  - a price is a whole number of tögrög from 1 to 99,999,999, typed in
    figures alone;
  - a picture is an address, looked at before it is stored as a news
    picture's is, and never an uploaded picture: the menu is read whole
    by everyone who opens it;
  - a name and a category are 200 letters at most and a description
    2,000, the app's own; a table's name 40. What is stored already comes
    into the form as it is, cut to what its field takes and, in a
    one-line field, without line breaks;
  - an edit leaves a dish where it stands in the order;
  - no two tables read the same, capitals aside. A name is looked at
    against the tables the page has read: two consoles that add one name
    at one moment both store it;
  - a change is stored only where the record is still as the page read
    it, as for the news (`src/data/change.ts`, the model's `ifSeen`):
    where somebody changed or deleted it meanwhile nothing is stored, and
    the page says so and shows what stands there now;
  - nothing is added to a place that holds as many records as the app
    reads, 2,000 dishes or 300 tables: one more would be stored and not
    be seen. Of more than that the first are listed, and the page says
    how many there are.
- Both places are read whole and once, when the page opens and again at
  «Шинэчлэх», as V1's tab reads them. If they cannot be read nothing can
  be changed until they are. A change sends its own record alone, never
  the whole of a place.
- With no connection, and for a change that was on its way when the
  connection dropped, the page does as «Мэдээ» does (step 7): both pages
  write through `src/data/change.ts`, and share the parts of a page that
  writes (`src/ui/write.tsx`).
- A child at the key `__proto__` is not listed, as in `news/`.
- Not here: the kitchen's page and the orders, which stay on V1 («Гал
  тогоо» opens it); the fields the form does not hold; moving a dish
  within its category, which V1 has not either.

## The ranking (step 9, 2026-12-16)

V1's admin ranking tab, in the console, for an admin: **«Чансаа»**
(`#/ranking`, in «UBGolf админ»; `src/pages/ranking.tsx`,
`src/model/ranking.ts`, `src/model/ranking-file.ts`). **This page
writes**: what it stores is the ranking members see, on the member site
and in the app, the next time they open it.

- **The ranking as it stands** (`ranking`), listed as the app lists it
  (`@ubgolf/core/club-ranking`): a place, a name, points with one figure
  after the point and how each row moved (▲, ▼, «–», «ШИНЭ»), with when
  it was uploaded and which ranking the moves are told against. A
  thousand rows are listed; where the record holds more the page says so.
- **«Файл сонгох»** reads a spreadsheet (`.xlsx`, `.xls`) or a text file
  (`.csv`) and shows what it comes to above the ranking that stands,
  before anything is stored: how many rows were read; how the columns
  were told (which is the place, the name, the points; whether the first
  row was read as headings; of a book with more sheets than one, which
  sheet was read); what the upload is to the ranking that stands (the
  first there is, a correction, a new ranking, or a new ranking that
  names nobody the standing one names); and the ranking it would be
  stored as, each row with how it will have moved. «Хадгалах» stores
  it. «Өөр файл сонгох» and «Болих» store nothing.
- The record is V1's, field for field. A file's rows are read by V1's
  rule (`entriesOf` is `src/app.js` parseRankingFile line for line; the
  unit tests keep V1's lines beside it) and folded into the ranking by
  the shared rule V1's page runs (`@ubgolf/core/ranking`
  mergeRankingUpload): a correction keeps the ranking the arrows are told
  against, and any other upload makes the ranking it replaces that one.
- What is the console's own (the tops of the two models say each):
  - nothing is stored before it is seen. V1 asks with the count of rows
    alone;
  - an upload is refused where it holds what the app would not show as
    it is written: no row, more than a thousand rows, a name of more
    than sixty letters or with no letter in it (a column of figures read
    as the names), a place past 9,999, points that are neither a number
    nor a word of twelve letters at most. Each kind is said with its
    count and its first row. V1 stores whatever its rule reads;
  - an upload is stored only where the ranking is still as the page read
    it (`src/data/change.ts`, the news model's `ifSeen`), for what it is
    folded into decides which ranking the arrows are told against. Where
    somebody changed it meanwhile nothing is stored, the page says so,
    and the upload is shown again against what stands there now. V1
    writes over what is there;
  - a text file is read as text is written: as UTF-8, or as UTF-16 where
    the file says so at its start, and a file in another writing of its
    letters is refused, not guessed at. Its cells are told apart by one
    mark, the one of tab, semicolon and comma that its first twenty lines
    hold most of, and a cell in double quotes is one cell. V1 breaks
    every line at every comma, semicolon and tab, so «65,5» in a file
    told apart by semicolons is two cells with it: the console stores
    «65,5» from such a file where V1 would store «65»;
  - what is stored is read as far as it can be. A row with no name or no
    place is no row of the ranking before; a list that came back as
    numbered places is read in their order; only what a record holds of
    its own is read. V1's upload stops on a record that is not whole;
  - a first ranking, and one that names nobody of the ranking before,
    mark no row «ШИНЭ» (the app's rule: a row is new only against a
    ranking before). The page says before such a one is stored that no
    row of it will show how it moved;
  - rows named alike are counted before they are stored: the shared rule
    tells a player by the name.
- A spreadsheet is read by the library V1 reads one with, at V1's
  version (`xlsx` 0.18.5, written into `package.json` as that version and
  no other), asked as V1 asks it: the first sheet, each cell as the sheet
  shows it. The console keeps the library apart from its pages. It runs
  in a worker of its own (`src/ui/sheet.worker.ts`), started for the one
  file and ended with its answer, or after thirty seconds; it is fetched
  when the first spreadsheet is chosen, not with the console; and what
  it hands back is looked at before it is used (`bookOf`). Two
  advisories are published for this version of the package
  (GHSA-4r6h-8v6p-xvw6, GHSA-5pgg-2g8v-p4x9), and npm has no later
  version: the worker, and the time it is given, are how the console
  reads a file with it all the same. A file is 5 MB at most, a table
  5,000 rows and 300 columns.
- The place is read whole and once, when the page opens and again at
  «Шинэчлэх» (not while a file is open). If it cannot be read nothing
  can be stored until it is. A save sends the whole record, as V1's
  does.
- With no connection, and for a save that was on its way when the
  connection dropped, the page does as «Мэдээ» does (step 7).
- The app's reading of the points was put right with this page
  (`packages/core/src/club-ranking.js`): a number is a number however
  many figures stand after its point. A sheet that keeps an average as a
  number hands «65.66666667» over, which the app showed as it stood and
  now shows as «65.7».
- Coupling: the words the first row is read by are V1's. One added to
  V1's `parseRankingFile` must be added to `src/model/ranking-file.ts`
  and to the copy of V1's lines in `test/ranking-file.test.ts`.

## A member's role and status (step 10, 2026-12-16)

The role and the status of V1's admin member form, in the console, for an
admin: **«Гишүүд, эрх»** (`#/members`; `src/pages/members.tsx`,
`src/model/members.ts`, `src/data/members.ts`). **This page writes now**:
a role opens or shuts the console and V1's admin page to a member, and a
member on hold cannot sign in. The console closes at once on a member
whose role is taken away or who is put on hold (step 1).

- **«Солих»** in a member's row opens their panel beside the list (under
  it on a narrow screen): the name, the GHIN number and the key, and the
  two words, each with its choices (`user`, `marshal`, `admin`; `active`,
  `hold`: V1's words), the one the member reads as marked.
- **A choice asks first**, with what the word means for the member, and
  under a hold for a marshal or an admin, that the role stays on the
  record. «Тийм, солих» stores it, «Болих» nothing. One question at a
  time: another choice, another member's panel or closing the panel takes
  it away.
- **One word is written, at its own place** (`users/{id}/role` or
  `users/{id}/status`), through `src/data/change.ts`, and only where it is
  still the word the panel showed when the choice was made (the news
  model's `ifSeen`). Where another admin changed it meanwhile nothing is
  stored, the panel says so, and it shows what stands there now. V1's
  form saves the other fields of its form with a role or a status; the
  console writes the one word, so what was changed elsewhere meanwhile (a
  name, a GHIN number, the other word) is not written over.
- **Read as V1's form reads it**: a role that is none of the three, or
  none at all, is «Гишүүн»; a status that is not `hold` is «Идэвхтэй». A
  choice that is what the member reads as already asks nothing and writes
  nothing, so such a word stays as it is until another is chosen.
- **Nobody changes their own** role or status here: the panel says so, and
  `changeMember` refuses it. Another admin does. Who may change a word at
  all is the database rules' to decide, and they are as they were: where
  they refuse, the panel says that only an admin changes these, and the
  question stays open.
- **The list is live** (the watch on `users/`), so another admin's change
  shows in the list and in an open panel as it is stored. The page's own
  change does not show before the server has it: `change()` and
  `transact()` take the SDK's transaction options now, and this page asks
  for `applyLocally: false` (the other pages ask as before).
- **A member deleted meanwhile.** With the panel open, the panel closes
  and the page says that the member is no longer listed. A moment before
  a change: where one word is written the rest of the record cannot be
  asked about, so the record is looked at after the change, and a word
  left standing by itself is taken out again. Whatever the answer to a
  change, a member who is no longer listed is said to be gone.
- **One change at a time.** While one is on its way every other choice
  and every row's «Солих» is held; «Тийм, солих» keeps the keyboard and
  says «Хадгалж байна…». With the answer the keyboard goes to the word now
  marked, to the panel's heading where the word had been changed
  meanwhile, or to the page's title where the member is gone, unless
  somebody has moved it meanwhile. A change refused or lost leaves the
  question open, with the keyboard on it. An answer for a panel that was
  closed meanwhile is said at the top of the page, with the member's
  name.
- With no connection, and for a change that was on its way when the
  connection dropped, the page does as «Мэдээ» does (step 7): the change
  waits, the panel says so after eight seconds, closing the console asks
  first, and a change the dropped connection cut off is asked again.
- Still V1's admin page's: the rest of a member's record (the names, the
  phone, the GHIN number, the bank, a password and what else its form
  holds) and deleting a member.
- Coupling: the three roles and the two statuses are V1's words
  (`src/app.js` showAdminEditUserModal, `database.rules.json`). One added
  there must be added to `ROLES` or `STATUSES` in `src/model/members.ts`,
  with its words in `src/i18n.ts`.

## The day's pins (2026-12-16)

**«Pin (нүхний байрлал)»** (`#/pins`), for an admin: the day's hole
locations, taken where the hole is. Stand at the hole with a phone, pick
the hole, press «Энд pin тавих». The page asks the phone for its most exact
position (`enableHighAccuracy`, never a kept one), averages the fixes that
arrive in ten seconds by their accuracy and stores the result at once.
Nothing is refused for being coarse or far from the green (the owner's
decision): what was stored is shown with its accuracy, so a poor one is
seen and taken again. Only fixes that arrive after the press count; with
none in the ten seconds nothing is stored.

This page WRITES `coursePins/{course}/{day}/{hole}` =
`{ lat, lon, at, by, acc?, n? }` (`src/model/pins.ts`,
`src/data/pins.ts`). Anyone may read the node, because the map has no
sign-in; an admin alone may write it, one hole at a time
(`database.rules.json`). The map reads today's pins (Ulaanbaatar's day)
each time it opens and draws the flag and a «Pin» distance there. A pin put
for another day is kept for that day and is not shown on the map. «Арилгах»
takes two presses.

`course` is the course's key in `packages/core/src/courses.js`; only a
course with a map has pins (`PIN_COURSES`: `sky`).

## Tee times for a member (2026-12-16)

**«Цаг захиалга»** (`#/tee-times`, an admin's, first in «Захиалга»): the
games of one day at every course, and a tee time made for a member from here (the
owner's ask of 2026-12-16: a member's tee time made and managed for them
from the console). `src/model/tee-times.ts`, `src/data/tee-times.ts`,
`src/pages/tee-times.tsx`; the game in the panel `src/model/game-view.ts`,
`src/pages/tee-game.tsx`; what outlives the page `src/data/tee-making.ts`.

- **The day** (today and the six after it, or any other): the games of every
  course together, each naming its course (the owner's ask of 2026-12-22: the
  course is chosen when a tee time is made, not to see the day). «Талбай»
  narrows the page to one course; it is not kept, so the page always opens on
  them all. Each game in tee order, with its organiser, how
  full it is and its round; at the club's own course (Sky) its booking code
  and how the booking stands, in V1's admin words. A game deleted whose
  booking the club did not cancel is listed apart («Клубт үлдсэн захиалга»)
  with «Дахин цуцлах».
- **«Харах»** on a game (the owner's ask of 2026-12-16: a game seen in the
  console, not only on V1) shows it in the panel on the right, as the
  database holds it now and following it as it changes: when, the course,
  the round, the format, the tee, who sees it, the organiser, when it was
  made, the note; each flight's players (their full names from the members'
  list, the organiser and who has strokes marked) and the waiting list; at
  Sky the booking (its code, how it stands, from the app or the console, why
  there is none, how a check at the club found it different) and its
  history, latest first, each line in words with who did it and what the
  club answered. Read only. «Сайтад харах ↗» opens the game on the site. A
  deleted game stays in the panel, marked «Устгагдсан».
- **The club's free tee times** that day at Sky, for 18 holes or 9, each
  with its tee, green fee and seats left, read from the club when the day
  is opened (once a minute at most for the same day and round). Pressing
  one opens the form on it.
- **«+ Цаг захиалах»**: the member (an active one, by name, GHIN number or
  key), the course and the day, the club's tee time (at Sky; or «Клубт
  захиалахгүй» for one the member booked by phone) or the clock elsewhere,
  the round, how many to a flight, the tee, who sees it, a note. It is
  checked as the app's wizard checks it: not gone by, and not within two
  hours of another game of the member's (V1's rule).
- **It is the member's own game, made by V1's steps** through the code the
  app's wizard runs (`@ubgolf/core/game-create`: `createGame`): at Sky the
  tee time is held and confirmed at the club in the member's name and phone
  (one seat, theirs); the game is saved with the member as its organiser,
  alone in its first flight; their followers are told as when they make
  one; and the member gets «Шинэ тоглолт үүслээ» from the admin. They then
  have it in the app and on the site as any game of theirs. The booking
  says `source: 'console'`, and its log, and a failed attempt with no game
  to log it on (`bookingAttempts/`), name the admin (`by`).
- **What the club says is said.** A tee time or a confirmation it refuses
  makes nothing. A confirmation with no answer, or a failure of the club's
  own system, leaves it unknown whether the tee time was booked: it goes
  from the form, and the page says to ask the club before trying again. A
  game that cannot be saved after the club booked it holds the form as it
  was booked, and «Дахин хадгалах» saves that game without booking twice.
  One that cannot be saved with nothing booked at the club holds nothing:
  the form says so and can be changed, and the next press is a new one,
  checked again whole.
  While the form books or saves, or holds a booking to save again, it stays
  open (the page can show another day meanwhile), and closing the console
  asks first. That booking is kept outside the page (`src/data/tee-making.ts`):
  the page left by the menu and come back to opens the form on it again,
  and one left while the club is asked or the game saved says so and opens
  no other form until it ends. A cancel the club did whose delete was not
  saved is kept there too, so a second «Цуцлах» does not ask the club again.
- **«Цуцлах»** (asked first) is V1's delete by an admin
  (`@ubgolf/core/game-edit`: `deleteGame`): the club's booking is cancelled,
  the game is marked deleted, and everyone in it is told, the organiser and
  the waiting list too. Before it tees off, and after that only a game
  nobody scored (V1's rule). Where the club does not cancel, the game goes
  all the same and is listed under «Клубт үлдсэн захиалга».
- **REAL**: each of these books, saves, tells or cancels for real, in the
  production database and at the club. No rules change: it writes where V1
  and the app write, and reads the member as the app's own session does.
- Not yet: adding other players to the game from here, or moving it to
  another time (the member does both in the app).

## Bookings report (2026-12-22)

For an admin: **«Захиалгын тайлан»** (`#/bookings`, in «Клубхаус»;
`src/pages/bookings.tsx`, `src/model/bookings.ts`, `src/data/bookings.ts`).
The owner's sheet of 2026-12-22: over a range of days (92 at most) a line per
person, a column per day, in each cell how many games that person has a seat
in that day, a total per person and per day. Saturdays and Sundays are
tinted apart from weekdays.

- A game counts when it is not deleted and its day is in the range; a person
  counts when they sit in a flight (the waiting list does not). A guest the
  members' list does not have is listed by the name the game keeps.
- A course can be chosen, a name searched, the lines ordered by name or by
  total. A name opens that person's games of the range (day, time, course,
  players, the club's booking code, the way to the game on the site).
- A game in a person's list opens in the panel beside the page
  («Дэлгэрэнгүй»): «Цаг захиалга»'s read-only game panel
  (`src/pages/tee-game.tsx`, `src/model/game-view.ts`), which follows the
  game as it changes.
- In that panel an admin changes the game's players (2026-12-22, REAL
  writes; `src/data/game-changes.ts`, `src/model/game-changes.ts`,
  `RosterTools` in `src/pages/tee-game.tsx`): a member put into a flight
  with a free seat, a player removed (asked first), a player moved to
  another flight or off the waiting list, a flight added or its empty last
  one dropped. The rules are the app organiser's (`@ubgolf/core/game-manage`:
  an admin manages any game, until it has teed off and is no longer live; a
  member with another game near that time is refused; no flight is added at
  the club's own course). The roster alone is written, in a transaction on
  the database's copy; where the club holds a tee time for the game its list
  of players is sent again and the panel says whether that arrived. Day,
  time and course are not changed here yet. Never call these against the
  real database from a dev container: the emulator, with the club stood in.
- «Excel татах» writes `.xlsx` (the `xlsx` package, fetched when first asked
  for; it writes no colours): the table on one sheet (`gridCells`) and every
  seat a line on a second (`listCells`). «Хүн бүрээр Excel» writes one file
  with a sheet a person (`personCells`); «Excel татах» on a person's list
  writes that person's file. «Хуулах» puts the table on the clipboard as
  tab-separated text, to paste into a sheet laid out already. The cells are
  plain, apart from any format, so a sheet kept elsewhere can take them too.
- Read only. games/ is watched whole (`watchBookings`): a booking made,
  changed or cancelled is in the table as it is stored. users/ is read once
  a watch, for the names; «Шинэчлэх» starts the watch again. Never read the
  real ones from a dev container: swap `src/data/bookings.ts` for a stand-in.

## Tournaments (2026-12-24)

For an admin: **«Тэмцээнүүд»** (`#/tournaments`, in «Клубхаус»), V1's admin
tab of the same name in the console. REAL writes to `tournaments/`: the site
and the app show what is saved at once, and the server tells the players
whose tee time or first hole changed. Never read or write the real ones from
a dev container: the emulator (below).

- **The list** (`src/pages/tournaments.tsx`, `src/model/tournaments.ts`): the
  live, the upcoming, the finished and the deleted, searched, sorted and cut
  by band. In a row: the status (by its dates, or pinned), whether the home
  page shows it, delete (asked first) and bring back. It is read once; what a
  row changes is read again first, and nothing is stored where somebody has
  changed it meanwhile.
- **«Тэмцээн үүсгэх»** (`#/tournaments/new`, `tournament-new.tsx`): V1's six
  steps (name and logo, type, dates and course, settings, players, a look
  over it). The defaults, each step's gate and the record made are V1's own:
  `@ubgolf/core/tournament-setup`, which V1's wizard now imports too. A half
  filled draft is kept while the console is open.
- **A tournament's page** (`#/tournaments/{id}`, `tournament-edit.tsx`), four
  tabs over one draft and one «Хадгалах»:
  - «Мэдээлэл»: name, days, status, course and tee, rounds, cut, divisions;
    the type is held once there is a score;
  - «Тоглогчид»: members found by name, guests, the HCP, WD/DQ, the two's or
    four's teams; a cup's two teams and their rosters;
  - «Флайт»: a draw at random, by HCP or by the standings, 10 minutes apart
    or a shotgun start (`tournament-setup.js`, V1's own), from an Excel or
    CSV file (`tournament-sheet.js`), players moved by a press or dragged;
    «Матч» for a cup or match play: sessions, pairings, scorers, a playoff;
  - «Зураг, удирдамж»: the logo, the cover, sponsors, the regulations.
- **What a save writes** (`src/model/tournament-draft.ts`): the places the
  admin changed and nothing else, so a stroke entered on the course is never
  written over. The tournament is watched while it is open: another admin's
  change comes into the draft; where both changed the same thing the page
  asks whose stays, and saves nothing until told. Taking out a player, a
  flight's round or a match that has a score is asked about by name first.
- The HCP is typed in by hand; the member's GHIN index stands beside the name
  as a hint and is not copied. V1's «HCP — WHS индексээс» button was not
  brought over.
- The database takes a tournament from a listed device alone, so the console
  lists its own browser under the signed-in admin (`mpDevices/`), as V1 does.
  No rule was changed.

## Where it is served

`https://admin.ubgolf.club`: a Hosting site of its own in the same Firebase
project, as the course map's is, so the member site at `ubgolf.club` and
the console never share a release.

- `firebase.json` here is the console's own: the deploy target `admin`,
  which `.firebaserc` here ties to the site `ubgolf-admin`. The
  repository's root `firebase.json` is the member site's and names no site.
- It goes out with the member site: the `console` job of
  `.github/workflows/production-deploy.yml`, on a merge to `main` with
  `[deploy]` or a manual run, after the member site and the database rules,
  so the rules a page stands on are live before the page is. The job
  installs, tests and builds here, then runs
  `firebase deploy --only hosting:admin`. If it fails, the member site is
  as the job before it left it.
- No page is offered to a search engine or shown in a frame, and the page
  itself is asked for afresh at every load, so a deploy is seen at once;
  the built files under `assets/` have their content in their names and
  are kept.
- Pages are told apart after the `#`, so there is one page to serve and no
  rewrite.

Once, by hand, in the Firebase console (the owner's; the same two steps the
course map's site took):

1. Hosting → «Add another site» → `ubgolf-admin`. (Or, from a PC that is
   signed in: `npx firebase-tools@13 hosting:sites:create ubgolf-admin
   --project golfup-app`.) A site's name has to be free in all of
   Firebase: if it is taken, pick another and put it in `.firebaserc`
   here, the one place it is written.
2. On that site, «Add custom domain» → `admin.ubgolf.club`, and add the
   DNS records it shows where `ubgolf.club`'s DNS is kept.

Until the site is there the `console` job fails, and nothing else does.
Until the address is connected the console is at
`https://ubgolf-admin.web.app`.

## Checking a page without the real data

Never sign in, or read `users/`, `games/` or `tournaments/`, or read or
change `settings/courseMap`, against the real database from a dev
container, nor read or change `clubStaff/`, `coursePins/`, `news/`,
`sponsor`, `menu/`, `tables/`, `ranking`, `notifications/` or
`bookingAttempts/`, and never call the club's booking functions from
there: a tee time asked for is a real one. Build with stand-ins for the
files under `src/data/` a page reads through (`session.ts`, `members.ts`,
`stats.ts`, `schedule.ts`, `caddies.ts`, `course-map.ts`, `pins.ts`,
`staff.ts`, `news.ts`, `food-menu.ts`, `ranking.ts`, `tee-times.ts`,
`tournaments.ts`: a Vite plugin that swaps them) and look at the pages with Playwright.

A page that writes can be run whole, its own data file with it, on the
database emulator and the repository's rules: at the root,
`npx firebase-tools@13 emulators:start --only database --project
demo-golfup`, and a stand-in for `firebase.ts` alone that connects to it
(`connectDatabaseEmulator` with a `mockUserToken` naming the member). A
`demo-` project reaches nothing real. For «Цаг захиалга» that stand-in also
points `FUNCTIONS_URL` at the page's own address, and the browser's run
answers those requests as a made-up club (Playwright's `route`).

## Next

V1's admin tabs, one at a time (MTBogd); a tournament's open registration
(new rules and app screens with it); the rest of a
member's record; the clubhouse's own role, then the rest of the clubhouse
pages (the kitchen, the orders).
