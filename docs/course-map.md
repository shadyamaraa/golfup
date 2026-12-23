# Course map — the hole on the scorer, in 2D and 3D

What the «Нүхний зураг» buttons on the game scorer open, where the map
lives, and how either side is changed.

## What it is

While a group is scoring a casual game (`#/gscore/:gameId/:groupIdx`), two
buttons sit under the hole title: **2D** and **3D**. Either opens the map of
the hole on screen — the drone photograph of Mt. Bogd with the distances to
the front, centre and back of the green, to the bunkers and the water, the
slope of the green — over the whole screen. «✕ Хаах», the phone's Back or
Esc closes it, and the scorecard is where it was: same hole, nothing
reloaded.

- 2D is the hole from straight above; 3D is the terrain, tilted.
- The hole asked for is the hole **on the ground**: on a back-nine game the
  scorer's hole 1 opens hole 10 (`physicalHole`).
- A course without a map shows no buttons. Today Sky Resort / Mt. Bogd and
  Forest City's two courses, Legacy and Classic, have one. It is one page with one look for every
  course (the owner's word of 2026-12-22): the tees, the distances, the
  target and the marking of shots are the same; only what lies under them
  differs — Mt. Bogd's drone photograph and terrain, or a course's shapes
  painted as a plan. A course whose ground has not been measured is 2D only
  (the owner's word, the same day): no 3D button in either app or on the map,
  no slope and no «plays». `terrain` in `COURSE_MAPS` says which.

Every member who is scoring sees the buttons (`COURSE_MAP_STAGE = 'all'` in
`packages/core/src/course-map.js`, since 2026-11-30 on the owner's word; it
was the admins' trial before). `'admin'` shows them to admins only, `'off'` to no
one — either is a one-word change back. What was listed to do first and is
not done is under «Open to everyone — what is still open».

## Two parts, two repositories

| | The app (this repository) | The map |
|---|---|---|
| What | the buttons and the full-screen frame | the map page itself and its data |
| Code | `packages/core/src/course-map.js` (which courses, who, the address), `src/course-map.js`, a few lines in `src/game-score.js`; in the V2 app, score entry | its own repository (the club's map working folder: `index.html`, `tv.js`, build scripts) |
| Served from | `ubgolf.club` (Hosting site `golfup-app`) | `https://course.ubgolf.club/` — a **second Hosting site** in the same Firebase project |
| Deployed by | GitHub Actions, on a merge to `main` with `[deploy]` | `publish.bat` on the PC that holds the survey data |

The map is not built or deployed from here, and must not be: a Hosting
release replaces the whole site, and the map's tiles are some 250 MB of
files made from the drone survey on one PC. This repository's
`firebase.json` has no site or target, so its deploys keep going to the
project's default site and never touch the map's. (The staff console has a
`firebase.json` of its own, `apps/admin/firebase.json`, with a target of its
own: a third site, `ubgolf-admin`.)

The only contract between the two is the address:

```
https://course.ubgolf.club/?hole=<1..18>&view=<2d|3d>
```

with `course=<key>` before them for any course but Mt. Bogd (the key in
`courses.js`). **A map page older than that ignores `course` and opens
Mt. Bogd's hole**, so a course's line in `COURSE_MAPS` is merged only after
the map's site has been published with that course's data.

`hole` selects the hole (an unknown one falls back to the first), `view`
picks the mode for this visit without changing the mode the player last
chose on the map itself. The map's own guide (`README.md` in its repository)
covers everything on that side — redrawing polygons, a new drone flight,
publishing, rolling back.

## In the code

`packages/core/src/course-map.js` — what V1 and the V2 mobile app both ask
(since 2026-12-07; it was in `src/course-map.js`, which still exports the
same names):

- `COURSE_MAP_STAGE` and `courseMapVisibleTo(stage, user)` — the trial
  switch, the shape GHIN's has.
- `COURSE_MAPS` — course key (`courses.js`) → the address of its map.
  Adding a course's map is its data on the map's site (`courses/<key>/`,
  README 3.14 of the map's repository) and one line here, and both apps have
  it.
- `courseMapUrl(game, hole, view)` — the address for one hole, or `null`
  (no map for the course, a hole outside 1–18). `view` is forced to `2d` or
  `3d`; nothing else reaches the address.

`src/course-map.js` — V1's page around it:

- `courseMapUrl(game, hole, view)` — the same address, from a developer's
  own map on localhost (see «Trying both sides on one PC»).
- `courseMapButtonsHTML(game, user)` — the two buttons, or `''`.
- `openCourseMap(url, title, score)` — the overlay: a bar with the title and
  the close button over an `<iframe allow="geolocation">`, and with `score`
  the hole's strokes entered on the map (below).

`src/game-score.js` puts the buttons under the hole header and handles
`data-gs="map"` in `wire()`, reading the hole at click time like every other
button there. Only the casual game scorer has them; the tournament scorers
can use the same three functions when wanted.

The V2 mobile app's score entry has the same two buttons for the same
members (`apps/mobile/src/score/hole-map.tsx`): a game's
(`src/app/score/[id].tsx`), and since 2026-12-14 a tournament's and a
match's too, at the hole of the course (`tnCourseMapUrl(tn, hole, view)` in
`packages/core/src/course-map.js`: the tournament's `course`, or else its
`venue`). Since 2026-12-16 they open the same address in a frame of the
app's own (`apps/mobile/src/score/hole-map-frame.tsx`; in the phone's
in-app browser before): a web view on a phone, an
`<iframe allow="geolocation">` in a browser. That frame holds the map's
own site and nothing else, sends a link that leaves the map to the in-app
browser, says when the map did not open, and on Android asks for the
phone's position itself before the map is started. It is not V1's overlay,
below: `apps/mobile/README.md` («The hole's map in a frame») has it whole.

### Scoring on the map (since 2026-12-23)

The owner's word of 2026-12-23: whoever is scoring picks the hole and the
player on the map, enters the strokes there in a small row, and marks the
shots. So the casual scorer opens the map with a bar of its own over it:
‹ hole ›, a chip for each player (or a one-ball team) the viewer may mark,
the − n + stepper for the one picked, and «📍 Цохилт», which turns the
marking of that player's shots on and off.

- The scorer behind it does all the reading and writing (`openMap` in
  `src/game-score.js`): the same writes as its own rows, with who may mark
  whom asked again at each tap. The two share the hole on screen.
- Shots are kept at `games/{id}/shots/{playerId}/{hole}`, as the V2 app
  keeps them (`packages/core/src/game-shots.js`). Each is kept as it is
  marked, and the map names the next one («3-р цохилт»); «⛳ Holed», the
  owner's word of 2026-12-23, says the ball is in: the hole's strokes are
  then as many as there are shots, and the recap plays. Until then, and with
  every shot taken off, the strokes stay as they were.
  The two go in one write (`saveGameShotsHole`), so a round with no
  connection never keeps one without the other.
- **«Зөвхөн өөрийн оноо»** (the owner's word of 2026-12-23): whoever enters
  their own score alone marks no one else's shots, so the map shows no other
  player's name. It is the V2 app's choice, on the game
  (`games/{id}/ownScore/{playerId}`, `ownScoreOf`), and V1's scorer offers it
  under the map buttons (`ownScoreHTML`): nobody else changes that player's
  score while it is on. The others' totals are still entered on the rows
  below the map button.
- The map is opened with `host=1` and the two pages talk in messages
  (JSON text), so a change of hole does not load the map again:

  | From | Message |
  |---|---|
  | map | `{ type: 'ubgolf-ready', v: 1 }` — it can listen |
  | map | `{ type: 'ubgolf-hole', v: 1, hole }` — the player picked a hole there |
  | map | `{ type: 'ubgolf-shots', v: 1, hole, shots, holed }` — after each shot with `holed: false`, and with `true` at «Holed». The V2 app's page sends the second only |
  | app | `{ type: 'ubgolf-show', v: 1, hole, mark, shots, live, holed }` — show this hole; `mark` with `shots` as «lon,lat;…»; `live`: each shot can be kept at once; `holed`: the strokes are these shots already |

  Each side reads only its own counterpart (the frame's window and the map
  site's origin; the parent window). Holes and spots are all that crosses:
  no name and no score goes to the map's site.
- A map page that never says `ready` (an older one still published) is
  opened anew at each hole; the strokes are still entered, the marking
  button is not shown. Either side can be published first.
- After «Holed» the map plays the hole's shots back in order (its
  `recap.js`), and again with «▶ Recap».

How the overlay behaves, and why:

- It is its own **history entry** (`pushState`, same hash, the app's
  `ugDepth` carried over), so the phone's Back closes the map instead of
  leaving the scorer. The close button and Esc step back onto the scorer's
  entry; a route change under the map takes it down too.
- `#app` is `inert` while it is up — nothing behind takes a tap or the
  keyboard — and focus returns to the button that opened it.
- It carries `.modal-overlay` so pull-to-refresh stands down, and swallows a
  click on its own backdrop so the app's «close any modal on a backdrop
  click» handler can never remove it and leave the page inert.
- Esc only reaches the app while focus is on the bar; once the player has
  touched the map, focus is inside the frame. The button and Back always
  work.

## The admin's switches

Four things on the map are restricted during a round by the Rules of Golf
(Rule 4.3, use of equipment), and an admin can switch each of them:
**Admin → «Газрын зураг»**.

| Switch | What it is | As shipped | Within the Rules when |
|---|---|---|---|
| `ballView` | the view opened by a tap on a green — distance, height difference, the «Caddie» distance | on | off |
| `plays` | the elevation-adjusted «plays …» distances and the shot's elevation profile | on | off |
| `greenSlope` | the «Green» button — the coloured slope picture of the green — and the slope arrows on greens (also those «Рельеф» shows) | on | off, or on under the zoom lock; off when the Committee forbids green-reading materials (Model Local Rule G-12) |
| `zoomLock` | the map cannot be enlarged past 1:550 (an image of a green may be 1:480 at most; the margin is for screens larger than the 6.1-inch phone the map assumes) | off | on |

As shipped the map behaves as it did before the switches: nothing changes
until an admin flips one. The idea is to bring them all to «Дүрэмд нийцнэ»
before a competition, or a round that counts for handicap, and back after.
They are one setting for everyone, not per game.

- Stored at `settings/courseMap` — `{ ballView, plays, zoomLock, greenSlope,
  updatedAt, updatedBy }` (`greenSlope` came second, 2026-12-04, and is
  optional in the rules so that what was saved before it still stands; a
  node without it means the slope is on). Anyone may read it; only an admin may write it, and only
  that shape (`database.rules.json`).
- **The map reads the node itself** (`…/settings/courseMap.json`, no
  sign-in) each time it opens — this app passes it nothing. So a map opened
  at its own address follows the switches as well, and a change reaches a
  player the next time they open the map. Offline, the map uses the state it
  read last on that phone.
- `courseMapSettings(raw)` gives the three booleans with the default for
  anything missing or odd; `courseMapSwitchRecord(current, key, value, …)`
  is what a flip of one switch makes of the node; `courseMapAdminHTML()` is
  the tab's body, which also says for each switch whether its state is
  allowed in a round. `renderAdminCourseMapTab()` in `src/app.js` wires it.
- **A flip changes one switch, in a transaction**
  (`store.updateCourseMapSettings`): it is merged with what the server holds
  at that moment, not written from the tab's own copy, so two admins with
  the tab open do not undo each other. The tab is then redrawn from what is
  stored — a refused write shows the switch back where it was, and another
  admin's flips show too. If the saved switches cannot be read the tab shows them locked with
  a «read again» button — a flip writes all three, and from an unread state
  that would put the defaults over the two it did not see.
- The same switches are in the V2 console (`apps/admin`, «Газрын зураг»):
  the same node, the same record, the same transaction. Its copy of the
  rules above is `apps/admin/src/model/course-map.ts`; a switch added here
  has to be added there too, because a flip from either writes the
  switches it knows and nothing else.
- The map's side — what each switch turns off, and the scale arithmetic — is
  in the map repository's README («Админы унтраалга»).
- Whether the map's fixed elevation labels and contours are «information
  gathered before the round» as a printed yardage book is has not been
  confirmed with the R&A or the national association; they are not switched.

## The day's pins

The flag on the map stands at the centre of the green unless the day has a
pin for that hole. An admin puts the pins on the console's «Pin» page
(`apps/admin`, `#/pins`), standing at the hole with a phone: the page
stores the phone's position at `coursePins/{course}/{day}/{hole}` =
`{ lat, lon, at, by, acc?, n? }`. Anyone may read the node; an admin alone
may write it (`database.rules.json`).

**The map reads the node itself**, as it reads the switches: today's pins
(Ulaanbaatar's day) each time it opens, no sign-in, and this app passes it
nothing. Where a hole has a pin the flag stands there and the map shows the
distance to it beside front, centre and back. The location of the hole is
information the Rules allow in a round (a pin sheet).

## Trying both sides on one PC

The published build always opens the published map. On `localhost` only, the
app can be pointed at a map served beside it:

```js
// in the browser console of the app (npm run dev), once:
localStorage.courseMapUrl = 'http://localhost:8000/'   // the map folder's serve.bat
// back to the published map:
localStorage.removeItem('courseMapUrl')
```

## Open to everyone — what is still open

These were to be settled before `'all'`. It was opened with them known; all
three are on the map's side or to be seen on a phone, none in this
repository:

1. **Imagery licence — settled 2026-12-01.** The imagery around the drone
   photograph is Esri's World Imagery, now asked with the club's own ArcGIS
   Location Platform key (map v27), with Esri's attribution on the map. The
   key is restricted to the map's address and expires on 2027-11-01; it
   lives on the owner's PC and the published map, not in either repository.
2. **GPS inside the frame on iPhone.** The map shows the player's own
   position; inside a cross-origin frame that needs the `allow="geolocation"`
   the frame has, and has to be seen working on an iPhone in Safari and in
   the installed app. If it does not, the fallback is opening the map as a
   page of its own instead of a frame. Without it the map still opens and
   shows the hole; only the player's own dot is missing. The V2 app's
   frame is a web view, not a frame of another site's page: there the
   position is the app's own to ask for (`apps/mobile/README.md`, «The
   hole's map in a frame»), and that too is still to be seen on a phone.
3. **Mobile data.** The first open on a phone downloads roughly 15 MB (the
   terrain is 10 MB of it); after that the data is revalidated, not
   downloaded again.

## Not done

- V1's tournament scorers (stroke play, match play) have no buttons yet;
  the V2 app's have them.
- The map does not know the game: no player or score is passed to it.
- Everything was verified in a headless test browser (the scorer in local
  mode against a local copy of the map), not yet on a phone on the course.

## Tests

`scripts/test-course-map.mjs` (in `npm run test:mp`): who sees the buttons,
which courses have a map, the address for a hole — the back nine, bad holes,
a bad view — and that the localhost override is ignored by a published
build; that the shared half (`packages/core/src/course-map.js`) gives the
same addresses with no page around it; the switches' defaults, that only
booleans under the three known keys count, the record a flip writes, and
the admin tab's rows.

`scripts/test-rules.mjs` (`npm run test:rules`, the database emulator):
`settings/courseMap` is read by anyone, written by an admin only, and only
in the shape the map understands.
