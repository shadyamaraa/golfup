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
| `src/ui/` | Tiles, buttons, text, icons |
| `src/theme/tokens.ts` | B · Tour colours, fonts, sizes. No raw colour in a screen |
| `src/i18n/` | Words (mn, en) and the handicap marks (`marks.ts`, see `docs/handicap-terms.md`) |
| `test/` | `node --test` |

Shared logic (handicap, formats, GHIN®, sign-in helpers, game times) comes
from `packages/core` as `@ubgolf/core/<module>`; V1 uses the same files.

## What works

- Sign-in by SMS (verify.mn, 144773) and by password, through V1's functions;
  the member stays signed in.
- 01 · Нүүр: greeting, next game (or «Оноо руу» while it is played),
  invitations, upcoming games, Handicap Index® with the last 20 scores.
- Тоглох, +, Клуб, Account open the V1 page for now.
