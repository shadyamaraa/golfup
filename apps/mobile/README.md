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
| `src/app/` | Routes only (Expo Router): `sign-in`, and the five tabs in `(tabs)/`. «Тоглох» is a stack of its own (`(tabs)/play/`): the games list, and a game's page over it |
| `src/data/` | Everything that talks to Firebase or the functions. Screens never import `firebase/*` |
| `src/home/` | The home screen's rules, as plain functions with tests |
| `src/play/` | The games list's and the game page's rules: what a row and a page show, worked out from the data alone, with tests |
| `src/sign-in/` | The sign-in's rules: when a code runs out, the SMS link |
| `src/ui/` | Tiles, buttons, text, icons |
| `src/theme/tokens.ts` | B · Tour colours, fonts, sizes. No raw colour in a screen |
| `src/i18n/` | Words (mn, en), how a day is written (`dates.ts`) and the handicap marks (`marks.ts`, see `docs/handicap-terms.md`) |
| `test/` | `node --test` |

Shared logic (formats, GHIN®, sign-in helpers, game times, the games
list's rules, a game's card, how a forecast is read) comes from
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
- +, Клуб, Account, and the «Тэмцээн» half of Тоглох, open the V1 page for
  now.

## What a V2 screen still hands to V1

The games list and a game's page are read in the app; what changes a game
still opens V1's page in the in-app browser, because in V1 each of these
writes the roster, the MTBogd tee-time booking and other members'
notifications together:

| On the screen | Opens in V1 |
|---|---|
| «Нэгдэх» | `#/join-pay/{id}` for a booked tee time, else `#/game/{id}` |
| «Тоглолтоос гарах», «Урих», «Нэмэх» | `#/game/{id}` |
| The pencil in the header | `#/edit/{id}` |
| «Оноо оруулах», and the home card's «Оноо руу» | `#/gscore/{id}/{flight}` |
| «Онооны хуудас», and a played game's row with a score | `#/scorecard/{id}` |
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
  bundles for Android and the web, and the sign-in and home screens were
  looked at in a browser. Signing in with a real number and reading real
  data needs Expo Go on a phone.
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
