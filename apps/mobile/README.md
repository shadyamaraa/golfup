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
| `src/app/` | Routes only (Expo Router): `sign-in`, the five tabs in `(tabs)/`, and `new-game` — the wizard, over the tabs. «Тоглох» is a stack of its own (`(tabs)/play/`): the games list, a game's page over it, and a game's scorecard (`scorecard/[id]`) |
| `src/data/` | Everything that talks to Firebase or the functions. Screens never import `firebase/*` |
| `src/home/` | The home screen's rules, as plain functions with tests |
| `src/play/` | The games list's, the game page's and the scorecard's rules: what a row, a page and a card show, worked out from the data alone, with tests |
| `src/create/` | Making a game: the draft the three steps edit and what they show (`wizard-model.ts`, with tests), the steps, the pickers and their parts |
| `src/sign-in/` | The sign-in's rules: when a code runs out, the SMS link |
| `src/ui/` | Tiles, buttons, text, icons |
| `src/theme/tokens.ts` | B · Tour colours, fonts, sizes. No raw colour in a screen |
| `src/i18n/` | Words (mn, en), how a day is written (`dates.ts`) and the handicap marks (`marks.ts`, see `docs/handicap-terms.md`) |
| `test/` | `node --test` |

Shared logic (formats, GHIN®, sign-in helpers, game times, the games
list's rules, a game's card, how a forecast is read, what making a game
means, how a score card's contests are ranked, a QR code) comes from
`packages/core` as `@ubgolf/core/<module>`; V1 uses the same files.

## What works

- Sign-in by SMS (verify.mn, 144773) and by password, through V1's functions;
  the member stays signed in. As in V1, the «SMS илгээх» button goes the
  moment the server has the SMS, and a code that has run out says not to
  send it — every SMS to the short code is charged to the member.
- 01 · Нүүр: greeting, next game (or «Оноо руу» while it is played),
  invitations, upcoming games, Handicap Index® with the last 20 scores.
- 03 · Тоглох, the games list: the six filters, the games to come by day,
  the last 7 days (a played game shows the member's own score), the
  archive. Which games a member sees, the filters and the order are V1's
  own rules, shared in `packages/core/src/game-list.js`.
- 04 · Тоглолтын хуудас, a game's page (`/play/[id]`), read live: tee time,
  course, format, organiser; the member's place on the waiting list; their
  green fee on a booked tee time and the organiser's booking code; the
  flights with each player's card so far; the waiting list; the weather at
  tee time; notes; invitations. Following a player and the share sheet
  work here.
- 05 · Тоглолт үүсгэх (`/new-game`, the tab bar's «+»): a game is made in
  three steps — where and when, the format and who plays, everything read
  back. At the club's own course the tee time is picked off the club's
  sheet and booked with the game; at another course, or with «Захиалгагүй
  үүсгэх», the start is set on a clock. **What it makes is real** — see
  «Making a game» below.
- 12 · Scorecard (`/play/scorecard/[id]`), read live and never written: a
  stroke-play game's card as two tables a phone is wide enough for (holes
  1–9 and 10–18), one flight at a time, each hole marked against its par;
  the game's net reports — the 18, the front nine, the back nine — switched
  in one table; the member's own round at a glance; sharing, a QR code
  drawn in the app, and V1's printable page. It opens from a game's page
  and from a played game's row — see «The scorecard» below.
- Клуб, Account, and the «Тэмцээн» half of Тоглох, open the V1 page for
  now.

## What a V2 screen still hands to V1

The games list, a game's page and a stroke-play game's scorecard are read
in the app, and a game is made in it. What changes a game that exists still
opens V1's page in the in-app browser, because in V1 each of these writes
the roster, the MTBogd tee-time booking and other members' notifications
together. The cards of the other formats and the printable card open
there too:

| On the screen | Opens in V1 |
|---|---|
| «Нэгдэх» | `#/join-pay/{id}` for a booked tee time, else `#/game/{id}` |
| «Тоглолтоос гарах», «Урих», «Нэмэх» | `#/game/{id}` |
| The pencil in the header | `#/edit/{id}` |
| «Оноо оруулах», and the home card's «Оноо руу» | `#/gscore/{id}/{flight}` |
| «Scorecard» and a played game's row with a score, when the game is not stroke play; «Хэвлэх / PDF» on any card | `#/scorecard/{id}` |
| «Хоол захиалах» | `#/order/{id}` |
| «Тэмцээн» | `#/tournaments` |

## Where the list and the page part from V1, on purpose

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
- **Not on the page yet**: the «⋯» menu on a player's row (V1's remove,
  move and HCP entry are on its own page), paying a seat by QPay (off in V1
  too), and the design's «1-р нүхнээс эхэлнэ»: a game does not record the
  hole it starts from (the booked tee time's «T1» is not saved with it).

## Making a game (05)

**It is real.** There is no test system behind the app: it writes to the
database V1 uses and books through the function V1 books through
(`mtbogdProxy`). A game made here is a game every member sees; the invited
and the organiser's followers are notified; and a tee time picked off the
sheet is a booking at the club in the member's name, to be paid at the
clubhouse. To try the wizard, make the game at the other course or with
«Захиалгагүй үүсгэх», and delete it in V1 afterwards (`#/game/{id}`;
deleting a booked game there asks the club to cancel its booking too).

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

- **Visibility** has two choices (the owner, 2026-11-29): «Public», or
  «Followers» — `audience: 'followers'` on the game, which is then shown
  only to members who follow the organiser (and to the invited, the
  players, admins and marshals). V1 hides such a game from everyone else
  too (`canSeeGame`), and its edit page keeps the choice. The list's row
  and the game's page say «Дагагчдад» on it. V1's circles and «invited
  only» are not offered here.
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

## The scorecard (12)

Nothing on this screen writes. It reads the game live, so a card being
played fills in as its scorer enters the holes — on V1's page, until score
entry (09) is built here.

The rules are V1's, written out once in `packages/core/src/scorecard.js`:
how a stretch of holes is summed, what a hole's strokes are called against
its par, and how a contest is ranked — finished cards with a net first (the
lowest net, then the lowest gross), then finished cards with no handicap (by
gross), then cards still being played. V1's printed card
(`src/scorecard.js`, `src/scorecard-grid.js`) takes them from that file now,
and `scripts/test-scorecard.mjs` holds its printed reports to what they
were. What the screen shows is worked out in `src/play/scorecard-model.ts`,
with tests.

**Stroke play is drawn here.** The card of any other format — match play,
Skins, Stableford, the team formats — is still V1's page: «Scorecard» on
such a game's page and its played row open it there, and the screen itself,
reached by its address, says so and offers «Вебээр нээх».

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
  anyone, with no app and no sign-in: sharing sends the course, the day and
  that link through the phone's share sheet; printing opens the page in the
  in-app browser, where V1 lays the card out for paper; the QR code says the
  link, which is also written under it and can be selected there.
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
  a clipboard module, which the app does not have, and a new module is
  added with `npx expo install` — which the place this was built in could
  not run (see «Lint»). With `npx expo install expo-clipboard` run on your
  own machine, the design's button is a small change.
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
- **The scorecard's three buttons were not tried on a phone.** The screen
  was driven in a browser with the data layer replaced, at 390, 360 and
  320 points wide, in both languages. There the QR code drawn on the screen
  was read back from its pixels and is the code the `qrcode` package makes
  for the same link — but no camera has scanned it, the phone's own share
  sheet has not been opened, and printing from the in-app browser (V1's
  page calls the browser's print) has not been tried on iOS or Android.
- **Firebase JS SDK, not the native one.** The plan names the native SDK,
  for scoring with no signal. The JS SDK is what runs in Expo Go with no
  developer account; the switch belongs with the score-entry screens, and
  only `src/data/` knows which SDK it is.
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
  shown. V2 has it under the hours («Цаг агаарын мэдээ: Open-Meteo.com»).
  V1's home strip and game page have none; `TASKS.md` has a line for it.

## Lint

`npx expo lint` installs ESLint and `eslint-config-expo` on its first run
and writes `eslint.config.js`. That first run has not been made in this
repository: the place the app was built in could not reach Expo's servers
for it. The code was linted with `eslint-config-expo` 58 from a scratch
copy instead and is clean (no errors, no warnings); run `npx expo lint`
once on your own machine and commit what it adds.
