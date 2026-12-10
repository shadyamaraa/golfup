# Handicap terms and marks (WHS / USGA)

How the V2 app names anything to do with handicaps. The source is the
USGA's «World Handicap System™, USGA® and USGA Centralized Computation
Service Terminology and Marks Usage Guide» (7/19/2021), which the owner
received with the GHIN® access and shared on 2026-12-07. That guide is the
authority; this page is how the app follows it. It does not grant any
authorization — that is between the club and the USGA.

In code the marks live in one place: `apps/mobile/src/i18n/marks.ts`
(`MARK`, `TERM`, `formatHandicapIndex`, `formatWholeHandicap`). A screen
never types a mark by hand.

## The marks, exactly as written

| Term | First mention on a screen | Short form allowed |
|---|---|---|
| Handicap Index | Handicap Index® | H.I.™ |
| Low Handicap Index | Low Handicap Index™ | Low H.I.™ |
| Score Differential | Score Differential™ | Diff.™ |
| Course Handicap | Course Handicap™ | CH™ |
| Playing Handicap | Playing Handicap™ | — |
| Course Rating | Course Rating™ | C.R.™ |
| Slope Rating | Slope Rating™ | SLOPE® |
| GHIN | GHIN® | — |
| GHIN number | GHIN® number («GHIN® дугаар») | GHIN® # |
| World Handicap System | World Handicap System™ | WHS™ |
| USGA | USGA® (never «U.S. Golf Association») | — |

## Rules the app follows

1. **Symbol on the first mention on each screen** (the most prominent one,
   usually the tile's title); later mentions on the same screen may drop it.
   Every screen counts as its own «page», and so does every image the app
   makes for sharing (a scorecard, a results picture).
2. **Marks stay in English and are never altered**: not translated, not
   pluralized, not made possessive, not joined to another word or a suffix
   with a hyphen. In Mongolian the mark stands on its own and the sentence
   is built around it: «Handicap Index® · өөрчлөлт», not «Индексийн
   өөрчлөлт» or «Handicap Index-ийн».
3. **GHIN® is a product, not a handicap**. Never «GHIN handicap», «GHIN HI»
   or «GHIN индекс»: it is «Handicap Index® 14.2». GHIN® is named only as
   where a record comes from («GHIN® · 2027.05.10») and in «GHIN® дугаар».
4. **No «USGA» in front of Handicap Index**.
5. **Only a Handicap Index® is called an index, and the app works out
   none.** A Handicap Index® is the number GHIN® gives: the app shows it and
   never changes it. A member with no GHIN® number has an «HCP» that an
   admin enters — the club's own number, never «индекс», «Handicap Index»
   or «Tournament Index», and never shown with a WHS mark (see «The app's
   own handicap number» below).
6. **Numbers**: Handicap Index® to one decimal, «+» when better than
   scratch (`+1.2`) — and where GHIN® writes a letter after one, for an
   index the Handicap Committee has set (`12.3M`), the letter stays where
   GHIN® put it; a word that is no index, a blank one among them, is
   shown as none; Course Handicap™ and Playing Handicap™ whole numbers,
   «+» when better than zero; Course Rating™ to one decimal; Slope Rating™
   a whole number, 55–155; holes written «9-hole» / «18-hole».
7. **Tees are not named by gender.** A tee is named by its colour or name,
   and the Course Rating™ and Slope Rating™ shown with it are the ones for
   the player's gender. No «ladies tee» / «эмэгтэй tee».
8. **Trademark notice** on the Account screen (and in the store listing),
   naming every WHS mark the app uses, in the guide's own words («owned or
   licensed by the USGA and/or The R&A; all rights reserved»): «World
   Handicap System™, Handicap Index®, Low Handicap Index™, Score
   Differential™, Course Handicap™, Playing Handicap™, Course Rating™, Slope
   Rating™ болон GHIN® нь USGA® ба/эсвэл The R&A-ийн эзэмшлийн буюу
   лицензтэй барааны болон үйлчилгээний тэмдэг. Бүх эрх хуулиар
   хамгаалагдсан.» Where a superscript symbol cannot be set, the guide
   allows (R) and (TM).
9. **Never part of our own name or logo**: no app name, icon, feature name
   or domain built from a WHS mark, and no USGA, GHIN or WHS logo in the
   app unless the USGA gives written permission for that logo.
10. Words that are not marks stay ordinary words: «handicap», «HCP»,
    «гандикап», «par», «stroke index», «net double bogey», «scoring record»
    — lower case inside a sentence.

## What changed in the V2 design (2026-12-07)

Applied to the design canvas and both prototypes:

| Screen | Was | Now |
|---|---|---|
| 01 Нүүр, 19 Профайл, 22 Account | Handicap Index | Handicap Index® |
| 19 Профайл | Low H.I | Low H.I.™ |
| 19 Профайл | GHIN H.I 14.2-ээр, tee бүрээс авах цохилт | Handicap Index 14.2 · tee бүрээс авах цохилт |
| 19 Профайл | Course Handicap = H.I × Slope ÷ 113 + (Rating − Par) | Course Handicap = H.I.™ × Slope Rating™ ÷ 113 + (Course Rating™ − par) |
| 19 Профайл | GHIN · 20 онооны шилдэг 8 нь индекст тооцогдсон. | Сүүлийн 20 онооны шилдэг 8 нь тооцогдсон. |
| 19 Профайл | ДИФФ / Индекст тооцогдсон оноо / Индексийн өөрчлөлт | Diff.™ / Handicap Index: тооцогдсон оноо / Handicap Index · өөрчлөлт |
| 19 Профайл, 22 Account | Course Handicap | Course Handicap™ |
| 17 Гишүүд | HI | H.I.™ |
| 20 Тохиргоо | GHIN дугаар / GHIN шалгах / GHIN HI 14.2 | GHIN® дугаар / GHIN® дугаар шалгах / Handicap Index® 14.2 |
| 12 Scorecard | Tees: White · Rating 69.4 · Slope 127 | White · Course Rating™ 69.4 · Slope Rating™ 127 |
| 05 Тоглолт үүсгэх | Rating / Slope | Course Rating™ / Slope Rating™ |
| 22 Account | — | the trademark notice under the version |

And with the decision below (the app works out no handicap):

| Screen | Was | Now |
|---|---|---|
| 05 Тоглолт үүсгэх | Rating/Slope/Par бөглөвөл оноо орж дуусмагц handicap автоматаар бодогдоно. | Course Rating, Slope Rating, пар бөглөвөл тоглогчийн Course Handicap™ автоматаар гарна. |
| 12 Scorecard | Handicap-д тооцогдсон · differential 13.9 | gone: the app works out no differential |
| 17 Гишүүд | a number for every member under H.I.™ | a member with no GHIN® number shows the admin's number with «HCP» under it |
| 20 Тохиргоо | Раундын түүх GHIN дугаараар хадгалагдаж, handicap индекс бодогдоно. | Handicap Index болон онооны бүртгэлийг энэ дугаараар уншина. |

«HCP 14» beside a player in a game is left as it is: «HCP» is the ordinary
word, and the number is the handicap that game is played off.

## The app's own handicap number — decided 2026-12-07

V1 works out a «HCP индекс» for a member from the rounds entered in the app
(`packages/core/src/handicap.js`: the WHS method, with Course Rating™ and
Slope Rating™). The guide says the Handicap Index® is issued only through
the USGA and the associations and clubs it has authorized, that it must be
the single number of its kind («no use of a Tournament Index, etc.»), and
that no part of the WHS may be used without authorization. Asked how V2
should name the app's own number, the owner decided to drop it:

- **V2 works out no handicap.** No index and no Score Differential™ from
  the rounds entered in the app. Nothing `apps/mobile` loads reaches V1's
  calculation (`packages/core/src/handicap.js`: `handicapIndex`,
  `scoreDifferential`, `roundFromGame`, `roundFromTournament`) — not
  directly and not through another shared module — and it neither reads
  nor writes `users/{id}/hcpIndex` (what V1 stores from them).
  `apps/mobile/test/no-own-handicap.test.ts` follows the imports and fails
  if it ever does. What a round is played off once a handicap is known
  (`courseHandicap`, `strokesReceived`) lives apart, in
  `packages/core/src/strokes.js`, so the format modules the app needs do
  not bring the calculation along.
- **A member with a GHIN® number** has the Handicap Index® GHIN® gives
  (`ghin/{id}`), with the scores it is worked out from (`ghinScores/{id}`).
  While GHIN® is on trial the app shows it to whoever V1 does (`GHIN_STAGE`,
  one switch for both), marked as trial data.
- **A member with no GHIN® number** has an «HCP» that an admin enters. It is
  the club's number: not an index, no WHS mark beside it, and no line about
  how it was worked out, because it is not worked out. It needs its own
  field — not `hcpIndex`, which V1 goes on writing while V1 is in use — and
  a database rule that lets only an admin write it. Neither exists yet: the
  field is planned with the score-entry screens rather than the admin
  console (proposed 2026-12-07), and the rule change waits for the owner's
  go-ahead. Until then V2 shows such a member no handicap of their own.
- **In a game**, «HCP 14» beside a player stays what it is in V1: the
  strokes that game is played off. For a player with no GHIN® number the
  order was agreed with the owner on 2026-12-07:
  1. the number entered by hand for that game (0–54, `game.hcp[playerId]`);
  2. else the admin's HCP, as entered — not put through Course Rating™ and
     Slope Rating™, and not called a Course Handicap™;
  3. else none: the game is counted on the gross score alone, with no net.

  Built so far (the game page, 04): the first step — the hand-entered
  number is shown as «HCP 14», and a player without one shows no handicap.
  The second step comes with the admin's field. Still only a proposal: a
  player with a Handicap Index® starts from their Course Handicap™ for the
  tee played.
- **Gone from the design**: the scorecard's «counted for handicap ·
  differential» line, and the create-game hint that said the app would work
  a handicap out.
- **V1 is unchanged.** It still works out and shows its «HCP индекс».
  Changing V1 is a separate decision (TASKS.md).

## Open

- **V1's wording** («GHIN HI», «HCP индекс», «GHIN H.I {hi}-ээр», «GHIN
  Handicap Index» in `src/i18n.js`) has not been changed.
- **Posting a score to GHIN®** from the app needs the USGA's approval first
  (`docs/ghin.md`); until then a round played in the app reaches a member's
  Handicap Index® only when it is posted through GHIN® itself.
- **Logos**: none are used. Ask the USGA before any is.
