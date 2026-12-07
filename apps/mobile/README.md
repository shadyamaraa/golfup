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
```

No developer account is needed to run it in Expo Go or a simulator.

## Layout

| Folder | What is in it |
|---|---|
| `src/app/` | Routes only (Expo Router): `sign-in`, and the five tabs in `(tabs)/` |
| `src/data/` | Everything that talks to Firebase or the functions. Screens never import `firebase/*` |
| `src/home/` | The home screen's rules, as plain functions with tests |
| `src/sign-in/` | The sign-in's rules: when a code runs out, the SMS link |
| `src/ui/` | Tiles, buttons, text, icons |
| `src/theme/tokens.ts` | B · Tour colours, fonts, sizes. No raw colour in a screen |
| `src/i18n/` | Words (mn, en) and the handicap marks (`marks.ts`, see `docs/handicap-terms.md`) |
| `test/` | `node --test` |

Shared logic (handicap, formats, GHIN®, sign-in helpers, game times) comes
from `packages/core` as `@ubgolf/core/<module>`; V1 uses the same files.

## What works

- Sign-in by SMS (verify.mn, 144773) and by password, through V1's functions;
  the member stays signed in. As in V1, the «SMS илгээх» button goes the
  moment the server has the SMS, and a code that has run out says not to
  send it — every SMS to the short code is charged to the member.
- 01 · Нүүр: greeting, next game (or «Оноо руу» while it is played),
  invitations, upcoming games, Handicap Index® with the last 20 scores.
- Тоглох, +, Клуб, Account open the V1 page for now.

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
- **The other four tabs open V1** in the phone's in-app browser, which
  keeps its own sign-in: the member signs in there once more.
- **A server that cannot mint the sign-in token** lets a member into V1 with
  the public half of their record; this app needs the identity for every
  read, so it says so instead (`svErrNoIdentity`).
