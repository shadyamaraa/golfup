# @ubgolf/core

The logic the V1 web app and the V2 mobile app share. Every file here is
plain JavaScript with no DOM, no `localStorage` and no Firebase import, so it
runs the same in the browser, in React Native and in `node --test`.

- V1 keeps importing these through one-line files in `src/` (for example
  `src/handicap.js` re-exports `packages/core/src/handicap.js`), so no V1
  view changed when they moved.
- The mobile app imports them as `@ubgolf/core/handicap` and so on.
- The tests stay in `scripts/` and run with `npm run test:mp` at the root.

A module that needs the database, the screen or the browser does not belong
here: it stays in `src/` (V1) or `apps/mobile/src` (V2).
