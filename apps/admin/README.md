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
  (`member-list.js` soundMembers, `member-session.js` soundMember). **Read
  only**: a role or a status is still changed on V1's admin page.

The menu only shows what a role is for; what a member may read or write is
the database rules' to decide, as for V1 and the app. Three parts write:
the caddie pages (`caddies/`), «Газрын зураг» (`settings/courseMap`) and
«Клубын ажилтан» (`clubStaff/`). Every other page only reads.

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
container, nor read or change `clubStaff/`. Build with stand-ins for the
files under `src/data/` a page reads through (`session.ts`, `members.ts`,
`stats.ts`, `schedule.ts`, `caddies.ts`, `course-map.ts`, `staff.ts`: a
Vite plugin that swaps them) and look at the pages with Playwright.

A page that writes can be run whole, its own data file with it, on the
database emulator and the repository's rules: at the root,
`npx firebase-tools@13 emulators:start --only database --project
demo-golfup`, and a stand-in for `firebase.ts` alone that connects to it
(`connectDatabaseEmulator` with a `mockUserToken` naming the member). A
`demo-` project reaches nothing real.

## Next

V1's admin tabs, one at a time (news, ranking, MTBogd, menu);
changing a member's role and status here; the clubhouse's own role, then
the clubhouse pages.
