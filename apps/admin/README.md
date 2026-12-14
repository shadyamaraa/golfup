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

Not deployed anywhere yet: where it is served (admin.ubgolf.club is a
placeholder) is the owner's to say.

## What it has (step 1, 2026-12-14)

- **Sign-in** with the member's phone and password, as on V1 and in the
  app: V1's `passwordLogin` function, unchanged, sends a Firebase custom
  token naming the member (`src/data/session.ts`). The SMS way in, and making
  a password, stay in the app and on V1. The member's record is watched: a
  role taken away or a member put on hold closes the console at once.
- **The menu by role** (`src/model/menu.ts`). A role today is one word on the
  member's record for every club alike (`admin`, `marshal`, `user`); a
  club's own staff (clubhouse, caddie master) have no role yet, which needs
  the server (database rules and functions, the owner's to say yes to).
  - `admin`: home, «Клубхаус», «Тэмцээн», «UBGolf админ»;
  - `marshal`: home and «Тэмцээн»;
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
the database rules' to decide, as for V1 and the app. Nothing here writes
yet.

## Checking a page without the real data

Never sign in, or read `users/`, against the real database from a dev
container. Build with stand-ins for `src/data/session.ts` and
`src/data/members.ts` (a Vite plugin that swaps the two files) and look at
the pages with Playwright.

## Next

V1's admin tabs, one at a time (news, ranking, schedule, MTBogd, course map,
statistics, menu); changing a member's role and status here; then the
club-side pages (clubhouse, caddie) once clubs have staff roles on the
server.
